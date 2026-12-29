package javiz;

import com.sun.source.tree.*;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.regex.*;
import static javiz.Model.*;

/** Indeks połączeń poza granicami JVM. Konfiguracja pozostaje po stronie analizatora. */
final class SystemIndex {
    record Service(String module, String name, int application) {}
    record Endpoint(int type, int method, String verb, String path) {}
    record Transfer(int from, int method, int line, int to, int target, String protocol,
                    String route, String evidence, boolean inferred) {}
    record Network(List<Service> services, List<Endpoint> endpoints, Collection<Transfer> transfers) {}
    record Address(int type, int method, int line, String verb, String url, String hint, String protocol) {}
    record Handler(int type, int method, String protocol, String topic) {}
    private record Candidate(Type type, int method, String verb, String path) {}
    private final List<FileInfo> files;
    private final List<Type> types;
    private final Collection<Link> links;
    private final Map<String,Map<String,String>> settings = new HashMap<>();
    private final Map<String,Service> services = new TreeMap<>();
    private final Map<Integer,List<Link>> implementations = new HashMap<>();
    private final Map<Integer,List<String>> base = new HashMap<>();
    private final Map<String,String> constants = new HashMap<>();
    private final List<Candidate> mappings = new ArrayList<>();
    private final List<Address> requests = new ArrayList<>();
    private final Set<Handler> handlers = new LinkedHashSet<>();
    private final Set<Endpoint> routes = new LinkedHashSet<>();
    private final Set<Transfer> transfers = new LinkedHashSet<>();
    private static final Pattern PLACEHOLDER = Pattern.compile("\\$\\{([^}:]+)(?::([^}]*))?}");
    private static final Pattern HTTP = Pattern.compile("(?i)^(?:https?://|lb://)([^/]+)(/.*)?$");
    private static final Pattern SLOT = Pattern.compile("\\{[^{}]+}|\\*");

    SystemIndex(List<FileInfo> files, List<Type> types, Collection<Link> links) {
        this.files=files;
        this.types=types;
        this.links=links;
    }
    private String module(Type t) { return files.get(t.file()).module(); }
    private String module(int id) { return module(types.get(id)); }
    static String key(String s) { return s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]",""); }
    private String prop(String module, String name) {
        return settings.getOrDefault(module,Map.of()).getOrDefault(key(name),"");
    }
    // Prosty podzbiór YAML/properties. Bez wykonania Springa i rozwijania zmiennych środowiska.
    void configuration(Path root, Path path) {
        String rel=root.relativize(path).toString().replace('\\','/');
        if (rel.contains("/test/")||rel.startsWith("src/test/"))return;
        int idx=rel.indexOf("src/main/resources/");
        if (idx<0 && rel.contains("/") && !rel.startsWith("config/")) return;
        String m=idx>0?rel.substring(0,idx-1):root.getFileName().toString();
        String file=path.getFileName().toString();
        boolean profile=file.contains("-")||file.startsWith("bootstrap");
        Map<String,String> props=settings.computeIfAbsent(m,k->new HashMap<>());
        TreeMap<Integer,String> stack=new TreeMap<>();
        try {
            for(String raw:Files.readAllLines(path)) {
                String s=raw.strip().replaceFirst("\\s+#.*$","").strip();
                if (s.isEmpty()||s.startsWith("#")||s.startsWith("!"))continue;
                int split=file.endsWith(".properties")?s.indexOf('='):s.indexOf(':');
                if(split<=0)continue;
                int indent=raw.length()-raw.stripLeading().length();
                stack.tailMap(indent).clear();
                String k=s.substring(0,split).trim(), val=s.substring(split+1).strip();
                if(val.isEmpty()){stack.put(indent,k);continue;}
                k=key(String.join(".",stack.values())+"."+k);
                if (k.contains("secret")||k.contains("password")||k.contains("token"))continue;
                if(val.length()>1 && ((val.startsWith("\"")&&val.endsWith("\""))||(val.startsWith("'")&&val.endsWith("'"))))
                    val=val.substring(1,val.length()-1);
                if(profile)props.putIfAbsent(k,val);
                else props.put(k,val);
            }
        } catch(IOException ignored) { /* Opcjonalne źródło wskazówek. */ }
    }
    private String substitute(String module,String value) {
        for(int i=0;i<5;i++){
            String expanded=PLACEHOLDER.matcher(value).replaceAll(match->{
                String name=match.group(1);
                String v=prop(module,name);
                if(name.startsWith("@")) {
                    String suffix=key(name.substring(1).replaceFirst("(?i)(Properties|Props|Config|Settings)(View)?\\.","."));
                    List<String> options=settings.getOrDefault(module,Map.of()).entrySet().stream()
                            .filter(e->e.getKey().endsWith(suffix)).map(Map.Entry::getValue).distinct().toList();
                    if(options.size()==1)v=options.getFirst();
                }
                if(v.isEmpty())v=match.group(2)==null?"":match.group(2);
                return Matcher.quoteReplacement(v);
            });
            if (value.equals(expanded))break;
            value=expanded;
        }
        return value;
    }
    static String join(String first,String second) {
        return ("/"+first+"/"+second).replaceAll("/+","/").replaceAll("(?<=.)/$","");
    }
    static String value(AnnotationTree a, String... names) {
        return values(a,names).getFirst();
    }
    static List<String> values(AnnotationTree a, String... names) {
        Set<String> keys=Set.of(names);
        for(ExpressionTree e:a.getArguments()) {
            if(e instanceof AssignmentTree as) {
                if(!keys.contains(as.getVariable().toString()))continue;
                e=as.getExpression();
            } else if(!keys.contains("value"))continue;
            if(e instanceof NewArrayTree ar&&ar.getInitializers()!=null&&!ar.getInitializers().isEmpty())
                return ar.getInitializers().stream().map(SystemIndex::literal).toList();
            return List.of(literal(e));
        }
        return List.of("");
    }
    private static String literal(ExpressionTree e) {
        return e instanceof LiteralTree lit?String.valueOf(lit.getValue()):e.toString();
    }
    static String ann(AnnotationTree a) { return Spring.simple(a.getAnnotationType().toString()); }
    static List<String> verbs(AnnotationTree a) {
        String name=ann(a).replaceFirst("(Mapping|Exchange)$","").toUpperCase(Locale.ROOT);
        if (!Set.of("REQUEST","HTTP").contains(name))return List.of(name);
        return values(a,"method").stream().map(s->s.isBlank()?"HTTP":Spring.simple(s)).toList();
    }
    static String topicProtocol(String name) {
        if(name.contains("Kafka")) return "Kafka";
        if(name.contains("Rabbit")||name.contains("Amqp"))return "AMQP";
        if(name.contains("Jms"))return "JMS";
        if(name.contains("Sqs"))return "SQS";
        return "";
    }
    void collect(Type t,ClassTree tree,ToIntFunction<Tree> line) {
        String client="",prefix="";
        for(AnnotationTree a:tree.getModifiers().getAnnotations()) {
            switch(ann(a)) {
                case "RequestMapping" -> base.put(t.id(),values(a,"path","value"));
                case "FeignClient" -> {
                    client=value(a,"name","value","contextId");
                    prefix=value(a,"url");
                    if(prefix.isEmpty()&&!client.isEmpty())prefix="http://"+client;
                    prefix+=value(a,"path");
                }
                case "HttpExchange" -> prefix=value(a,"url","value");
            }
        }
        boolean proxy=t.annotations().contains("FeignClient")||t.annotations().contains("HttpExchange");
        int mi=0;
        for(Tree member:tree.getMembers()) {
            if(member instanceof VariableTree v && v.getInitializer() instanceof LiteralTree lit && lit.getValue() instanceof String s)
                constants.put(module(t)+":"+t.name()+"."+v.getName(),s);
            if(!(member instanceof MethodTree method))continue;
            for(AnnotationTree a:method.getModifiers().getAnnotations()) {
                String name=ann(a);
                if(name.matches("(Get|Post|Put|Patch|Delete|Request|Http)(Mapping|Exchange)")){
                    for(String path:values(a,"path","value","url"))for(String verb:verbs(a)){
                        if(proxy||name.endsWith("Exchange")) {
                            for(String root:base.getOrDefault(t.id(),List.of("")))
                                requests.add(new Address(t.id(),mi,line.applyAsInt(a),verb,prefix+join(root,path),client,"HTTP"));
                            t.methods().get(mi).features().removeIf(f->f.kind().equals("http"));
                        } else mappings.add(new Candidate(t,mi,verb,path));
                    }
                }
                if(name.endsWith("Listener")&&!topicProtocol(name).isEmpty()) {
                    for(String topic:values(a,"topics","queues","destination","value","queueNames"))
                        if(!topic.isEmpty())handlers.add(new Handler(t.id(),mi,topicProtocol(name),topic));
                }
            }
            mi++;
        }
        RemoteCalls.collect(t,tree,line,requests);
    }
    private String resolveConstant(Type t, String s) {
        StringBuilder result=new StringBuilder();
        for(String part:s.split("\\s*\\+\\s*")){
            String token=part.replace("\"","");
            String key=token.contains(".")?token:t.name()+"."+token;
            result.append(constants.getOrDefault(module(t)+":"+key,token));
        }
        return substitute(module(t),result.toString());
    }
    private void endpoint(Candidate c,Type owner,int mi) {
        Type declared=c.type();
        String context=prop(module(owner),"server.servlet.context-path");
        if(context.isEmpty())context=prop(module(owner),"spring.webflux.base-path");
        for(String prefix:base.getOrDefault(owner.id(),base.getOrDefault(declared.id(),List.of("")))) {
            String path=join(resolveConstant(owner,prefix),resolveConstant(declared,c.path()));
            path=join(substitute(module(owner),context),path);
            if(!routes.add(new Endpoint(owner.id(),mi,c.verb(),path)))continue;
            Method method=owner.methods().get(mi);
            method.features().add(new Feature("http",c.verb()+" "+path,method.line()));
        }
        services.computeIfAbsent(module(owner),m->service(m,-1));
    }
    private Service service(String m,int app) {
        String name=substitute(m,prop(m,"spring.application.name"));
        if(name.isBlank())name=m.substring(m.lastIndexOf('/')+1);
        return new Service(m,name,app);
    }
    Network build() {
        for(Type t:types)if(t.role().equals("application")&&!files.get(t.file()).test())
            services.put(module(t),service(module(t),t.id()));
        for(Link l:links)if(Set.of("implements","extends").contains(l.kind())&&!files.get(types.get(l.from()).file()).test())
            implementations.computeIfAbsent(l.to(),k->new ArrayList<>()).add(l);
        for(Candidate c:mappings)c.type().methods().get(c.method()).features().removeIf(f->f.kind().equals("http"));
        for(Candidate c:mappings) {
            Type t=c.type();
            if(t.kind().equals("interface")){
                Method declaration=t.methods().get(c.method());
                boolean found=false;
                for(Link l:implementations.getOrDefault(t.id(),List.of())){
                    Type controller=types.get(l.from());
                    if(!controller.role().equals("controller"))continue;
                    for(int i=0;i<controller.methods().size();i++) {
                        Method m=controller.methods().get(i);
                        if(m.name().equals(declaration.name()) && signature(m).equals(signature(declaration))){
                            endpoint(c,controller,i);
                            found=true;
                        }
                    }
                }
                if(found)continue;
            }
            endpoint(c,t,c.method());
        }
        for(Handler h:handlers)services.computeIfAbsent(module(h.type()),m->service(m,-1));
        for(Address a:requests){
            if(a.protocol().equals("HTTP"))connectHttp(a);
            else connectMessage(a);
        }
        return new Network(List.copyOf(services.values()),List.copyOf(routes),transfers);
    }
    private static String signature(Method m) {
        return m.params().replaceAll("\\s+\\w+(?=,|$)","").replace(" ","");
    }
    private void connectMessage(Address a) {
        String topic=resolveConstant(types.get(a.type()),a.url());
        if(topic.isBlank()||topic.contains("?"))return;
        for(Handler h:handlers)if(a.protocol().equals(h.protocol())&&topic.equals(resolveConstant(types.get(h.type()),h.topic()))) {
            transfers.add(new Transfer(a.type(),a.method(),a.line(),h.type(),h.method(),h.protocol(),topic,
                "Wspólna nazwa kanału wiadomości",true));
        }
    }
    private boolean matches(String actual, String declared) {
        String[] parts=actual.split("/"), template=declared.split("/");
        if(parts.length!=template.length)return false;
        for(int i=0;i<parts.length;i++){
            if(!parts[i].equals(template[i])&&!SLOT.matcher(template[i]).matches()&&!SLOT.matcher(parts[i]).matches())return false;
        }
        return true;
    }
    private void connectHttp(Address a) {
        Type caller=types.get(a.type());
        String m=module(caller);
        String url=resolveConstant(caller,a.url());
        String hint=key(a.hint()+" "+a.url());
        String host="",port="";
        Matcher uri=HTTP.matcher(url);
        if(uri.matches()){
            String[] authority=uri.group(1).split(":",2);
            host=authority[0].toLowerCase(Locale.ROOT);
            if(authority.length==2)port=authority[1];
            url=uri.group(2)==null?"/":uri.group(2);
        }
        String path=join("",url.split("[?#]",2)[0]);
        Set<String> named=new HashSet<>();
        for(Service service:services.values()){
            String sn=service.name().toLowerCase(Locale.ROOT);
            if (host.equals(sn)||host.startsWith(sn+".")||host.equals(service.module())||
                    (!port.isEmpty()&&port.equals(substitute(service.module(),prop(service.module(),"server.port")))))
                named.add(service.module());
        }
        if(named.isEmpty())for(Service service:services.values()){
            if(!service.module().equals(m)&&key(service.name()).length()>3&&hint.contains(key(service.name())))named.add(service.module());
        }
        List<Endpoint> candidates=new ArrayList<>();
        if(!url.isEmpty()&&!url.equals("{arg}")&&url.startsWith("/"))for(Endpoint endpoint:routes){
            String dest=module(endpoint.type());
            if(!named.isEmpty()&&!named.contains(dest))continue;
            if(named.isEmpty()&&!host.isEmpty())continue;
            if(!a.verb().equals("HTTP")&&!endpoint.verb().equals("HTTP")&&!a.verb().equals(endpoint.verb()))continue;
            if(matches(path,endpoint.path()))candidates.add(endpoint);
        }
        if(!SLOT.matcher(path).find() && candidates.stream().anyMatch(e->e.path().equals(path)))
            candidates.removeIf(e->!e.path().equals(path));
        if(candidates.size()==1){
            Endpoint e=candidates.getFirst();
            boolean inferred=named.isEmpty()||a.verb().equals("HTTP");
            transfers.add(new Transfer(a.type(),a.method(),a.line(),e.type(),e.method(),"HTTP",e.verb()+" "+e.path(),
                inferred?"Dopasowanie po unikalnej trasie":"Zgodny serwis, metoda HTTP i ścieżka",inferred));
        } else {
            int target=named.size()==1?services.get(named.iterator().next()).application():-1;
            String detail=candidates.size()>1?"Kilka zgodnych endpointów":"Nie ustalono docelowej metody";
            transfers.add(new Transfer(a.type(),a.method(),a.line(),target,-1,"HTTP",a.verb()+" "+(url.startsWith("/")?path:"…"),detail,true));
        }
    }
}
