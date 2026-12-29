package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.TreeScanner;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.regex.*;
import static javiz.Model.*;
import static javiz.SystemIndex.*;

/** Wyrażenia adresowe z klientów Spring. Nie wysyła żądań ani nie ładuje klas projektu. */
final class RemoteCalls extends TreeScanner<Void,Void> {
    private static final Pattern VERB=Pattern.compile("\\.(get|put|post|patch|delete|head|options)\\(|HttpMethod\\.(GET|PUT|POST|DELETE|PATCH|HEAD|OPTIONS)");
    private final Type type;
    private final List<Address> addresses;
    private final ToIntFunction<Tree> line;
    private final Map<String,String> declared=new HashMap<>(), fields=new HashMap<>(), vars=new HashMap<>();
    private final Map<String,List<String>> arguments=new HashMap<>();
    private int index;
    private boolean collecting;

    private RemoteCalls(Type t,ToIntFunction<Tree> line,List<Address> out) {
        this.type=t;
        this.line=line;
        addresses=out;
    }

    static void collect(Type t,ClassTree tree,ToIntFunction<Tree> line,List<Address> out) {
        RemoteCalls scanner=new RemoteCalls(t,line,out);
        for(Tree member:tree.getMembers())if(member instanceof VariableTree v){
            String name=v.getName().toString();
            scanner.declared.put(name,String.valueOf(v.getType()));
            String val=scanner.eval(v.getInitializer());
            for(AnnotationTree a:v.getModifiers().getAnnotations())if(ann(a).equals("Value"))val=value(a,"value");
            if(!val.isEmpty()&&!val.equals("{?}"))scanner.fields.put(name,val);
        }
        // Drugi przebieg wiąże np. buildRequest(url) z parametrem pomocniczej metody.
        for(int pass=0;pass<2;pass++){
            scanner.collecting=pass==0;
            scanner.index=0;
            for(Tree member:tree.getMembers())if(member instanceof MethodTree method){
                scanner.vars.clear();
                scanner.vars.putAll(scanner.fields);
                List<String> supplied=scanner.arguments.getOrDefault(method.getName().toString(),List.of());
                for(int i=0;i<method.getParameters().size();i++) {
                    var p=method.getParameters().get(i);
                    String name=p.getName().toString();
                    scanner.declared.putIfAbsent(name,String.valueOf(p.getType()));
                    if(i<supplied.size())scanner.vars.put(name,supplied.get(i));
                    for(AnnotationTree a:p.getModifiers().getAnnotations())if(ann(a).equals("Value"))
                        scanner.vars.put(name,value(a,"value"));
                }
                scanner.scan(method.getBody(),null);
                scanner.index++;
            }
        }
    }
    private String eval(ExpressionTree tree) {
        if(tree==null)return "";
        if(tree instanceof LiteralTree lit)return lit.getValue() instanceof String s?s:"{?}";
        if(tree instanceof ParenthesizedTree p)return eval(p.getExpression());
        if(tree instanceof BinaryTree b&&tree.getKind()==Tree.Kind.PLUS)return eval(b.getLeftOperand())+eval(b.getRightOperand());
        if(tree instanceof IdentifierTree id){
            String name=id.getName().toString();
            return vars.getOrDefault(name,fields.getOrDefault(name,name.matches("[A-Z][A-Z_0-9]+")?name:"{?}"));
        }
        if(tree instanceof MemberSelectTree m){
            if(m.getExpression().toString().equals("this"))return fields.getOrDefault(m.getIdentifier().toString(),"{?}");
            return m.toString();
        }
        if(tree instanceof MethodInvocationTree c && c.getMethodSelect() instanceof MemberSelectTree m){
            String method=m.getIdentifier().toString();
            String recv=m.getExpression().toString().replaceFirst("^this\\.","");
            if(!c.getArguments().isEmpty()){
                if(Set.of("create","fromUriString","fromHttpUrl","baseUrl","of","format").contains(method))
                    return eval(c.getArguments().getFirst());
                if(method.equals("path"))return eval(m.getExpression())+eval(c.getArguments().getFirst());
            }
            if(Set.of("build","encode","toUri","toUriString","toString","buildAndExpand").contains(method))return eval(m.getExpression());
            if(c.getArguments().isEmpty()&&recv.matches("\\w+")&&method.matches("(?i).*(Url|Uri|Path|Host|Endpoint|Topic|Queue)$"))
                return "${@"+recv+"."+method.replaceFirst("^get","")+"}";
        }
        return "{?}";
    }
    @Override public Void visitClass(ClassTree c, Void p) {return null;}
    @Override public Void visitVariable(VariableTree v,Void p){
        String name=v.getName().toString();
        vars.put(name,eval(v.getInitializer()));
        declared.put(name,String.valueOf(v.getType()));
        return super.visitVariable(v,p);
    }
    private void emit(MethodInvocationTree c,String verb,String url,String hint,String protocol){
        addresses.add(new Address(type.id(),index,line.applyAsInt(c),verb,url.replace("{?}","{arg}"),hint,protocol));
    }
    private static String verbFor(String text){
        Matcher match=VERB.matcher(text);
        if(!match.find())return "HTTP";
        return (match.group(1)==null?match.group(2):match.group(1)).toUpperCase(Locale.ROOT);
    }
    @Override public Void visitMethodInvocation(MethodInvocationTree c,Void p){
        var args=c.getArguments();
        if (collecting) {
            if(c.getMethodSelect() instanceof IdentifierTree id&&!args.isEmpty()){
                List<String> supplied=args.stream().map(this::eval).toList();
                arguments.merge(id.getName().toString(),supplied,(a,b)->a.equals(b)?a:List.of());
            }
        } else if(c.getMethodSelect() instanceof MemberSelectTree select&&!args.isEmpty()){
            String method=select.getIdentifier().toString();
            if(Set.of("uri","get","post","put","delete","patch","exchange","getForObject","getForEntity","postForEntity","postForObject",
                    "patchForObject","send","convertAndSend","sendAsync").contains(method)){
                String recv=select.getExpression().toString().replaceFirst("^this\\.","");
                String root=recv.split("[.(]",2)[0];
                String receiver=declared.getOrDefault(root,root);
                String hint=root+" "+receiver;
                String first=eval(args.getFirst());
                if(method.equals("uri")&&(VERB.matcher(recv).find()||recv.contains(".method(")||receiver.contains("Request"))){
                    String base=vars.getOrDefault(root,"");
                    if(!base.startsWith("http")&&!base.contains("$"))base="";
                    emit(c,verbFor(recv),first.startsWith("http")?first:base+first,hint,"HTTP");
                }else if(Set.of("send","convertAndSend","sendAsync").contains(method)){
                    String protocol=topicProtocol(receiver);
                    if(!protocol.isEmpty()&&args.size()>1)emit(c,"",first,hint,protocol);
                }else if(method.equals("exchange")||method.contains("For")||hint.matches("(?i).*(?:client|resttemplate|restoperations|httpoperations)\\b.*")){
                    String verb=method.equals("exchange")?verbFor(c.toString()):method.split("For")[0].toUpperCase(Locale.ROOT);
                    if(!Set.of("GET","POST","PUT","PATCH","DELETE","HTTP").contains(verb))return super.visitMethodInvocation(c,p);
                    if(args.size()>1&&first.toLowerCase(Locale.ROOT).matches(".*(url|uri|host).*|https?://[^/]+/?")){
                        String path=eval(args.get(1));
                        if(path.startsWith("/")||path.matches("[A-Z_]+")||path.startsWith("$"))first+=path;
                    }
                    if(!first.equals("{?}")&&(first.startsWith("/")||first.startsWith("http")||first.contains("$")||first.matches("[A-Z_]+")))
                        emit(c,verb,first,hint,"HTTP");
                }
            }
        }
        return super.visitMethodInvocation(c,p);
    }
}
