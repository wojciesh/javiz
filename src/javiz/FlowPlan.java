package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.TreeScanner;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.regex.*;
import static javiz.Model.*;

/** Uporządkowany zapis instrukcji. Pojedyncze wystąpienia wywołania zachowują własne miejsce w programie. */
final class FlowPlan {
    record Program(List<Procedure> methods,List<Target> targets,List<Trigger> triggers) {}
    record Trigger(int type,int method,String group,String label,String detail,int line,List<Op> body) {}
    private final List<Trigger> triggers=new ArrayList<>();
    record Target(int type,int method) {}
    record Procedure(int type,int method,int line,String summary,String input,String status,List<Op> body) {}
    record Op(String kind,int line,String text,int site,List<Arm> arms) {}
    record Arm(String label,List<Op> body) {}

    private final List<Procedure> methods=new ArrayList<>();
    private final Map<Integer,Integer> references=new HashMap<>();
    private final List<Target> targets=new ArrayList<>();
    private static final Pattern CODE=Pattern.compile("(?:HttpStatus\\.|\\.status\\(|ResponseEntity\\.)([a-zA-Z_0-9]+)");
    private static final Pattern REMOTE=Pattern.compile("uri|retrieve|exchange|exchangeToMono|exchangeToFlux|getForObject|getForEntity|postForEntity|postForObject|patchForObject|send|convertAndSend|sendAsync|get|put|post|patch|delete");
    private static final Pattern RECEIVER=Pattern.compile("(?i).*(Client|Gateway|Service|Facade|Manager|Validator|Repository|Dao|Port|Publisher|Producer|Sender|Store|Adapter|Template|Operations|Resolver|Processor|Handler|Storage|Enricher|UseCase|Patcher|Policy|Calculator|Registry|Provider|Factory|Executor)(<.*>)?");

    Program program(){return new Program(methods,targets,triggers);}
    void bind(int reference,int type,int method) {
        Integer site=references.get(reference);
        if(site!=null)targets.set(site,new Target(type,method));
    }
    private int site(Integer ref){
        if(ref==null)return -1;
        return references.computeIfAbsent(ref,k->{targets.add(null);return targets.size()-1;});
    }
    private static String shortText(String s,int max) {
        String one=s.replaceAll("\\s+"," ").strip();
        return one.length()<=max?one:one.substring(0,max-1)+"…";
    }
    private static String code(String value) {
        String v=Spring.simple(value).replace("_","").toLowerCase(Locale.ROOT);
        if(v.matches("[1-5]\\d\\d"))return v;
        return switch(v){
            case "ok" -> "200";
            case "created" -> "201";
            case "accepted" -> "202";
            case "nocontent" -> "204";
            case "partialcontent" -> "206";
            case "badrequest" -> "400";
            case "unauthorized" -> "401";
            case "paymentrequired" -> "402";
            case "forbidden" -> "403";
            case "notfound" -> "404";
            case "conflict" -> "409";
            case "gone" -> "410";
            case "unprocessableentity","unprocessablecontent" -> "422";
            case "internalservererror" -> "500";
            case "serviceunavailable" -> "503";
            default -> "";
        };
    }
    private static String status(Tree tree) {
        if(tree==null)return "";
        String text=tree.toString();
        if(text.contains("ResponseEntity::ok"))return "200";
        Matcher variable=Pattern.compile("ResponseEntity\\.status\\((\\w+)\\)").matcher(text);
        if(variable.find()&&!variable.group(1).matches("[0-9]+"))return "@"+variable.group(1);
        Matcher match=CODE.matcher(text);
        while(match.find()){
            String value=code(match.group(1));
            if(!value.isEmpty())return value;
        }
        return "";
    }
    private static String summary(MethodTree method,String src,int start) {
        for(AnnotationTree a:method.getModifiers().getAnnotations())if(SystemIndex.ann(a).equals("Operation")){
            String s=SystemIndex.value(a,"summary");
            if(s.contains(" ")&&!s.contains("\""))return shortText(s,155);
        }
        if(start<1)return "";
        String head=src.substring(Math.max(0,start-3500),start).stripTrailing();
        if(!head.endsWith("*/"))return "";
        int at=head.lastIndexOf("/**");
        if(at<0||head.indexOf("*/",at)!=head.length()-2)return "";
        String sentence=head.substring(at+3,head.length()-2).replaceAll("(?m)^\\s*\\*\\s?"," ")
                .replaceAll("\\{@(?:link|code|literal)\\s+([^}]+)}","$1").replaceAll("<[^>]+>"," ")
                .split("(?<=\\.)\\s+|\\s+@|\\n\\s*\\n",2)[0].strip();
        if(sentence.startsWith("@")||!sentence.contains(" ")||sentence.length()>180)return "";
        return shortText(sentence,150);
    }
    void read(Type type,int mi,MethodTree method,ToIntFunction<Tree> line,Map<Tree,Integer> sites,
              Map<String,String> fields,String src,int start,ClassTree owner,java.util.function.BiFunction<String,Integer,Integer> reference){
        String status="",input="";
        for(AnnotationTree a:method.getModifiers().getAnnotations())
            if(SystemIndex.ann(a).equals("ResponseStatus"))status=code(SystemIndex.value(a,"value","code"));
        for(VariableTree p:method.getParameters()){
            List<String> annotations=Spring.annotations(p.getModifiers());
            if(annotations.contains("RequestBody")||annotations.contains("RequestPart")||annotations.contains("ModelAttribute"))
                input+=(input.isEmpty()?"":", ")+p.getType();
        }
        int declaration=line.applyAsInt(method.getReturnType()==null?method:method.getReturnType());
        List<Op> body=new ArrayList<>();
        Launches launches=new Launches(owner,fields);
        launches.declarations(method,type,line,(group,label,detail,at)->
            triggers.add(new Trigger(type.id(),mi,group,label,detail,at,null)));
        Scan scan=new Scan(line,sites,fields,launches,(launch,at,steps)->{
            if(!launch.target().isEmpty()){
                int ref=reference.apply(launch.target(),at);
                steps.add(new Op("invoke",at,"run",site(ref),List.of()));
            }
            triggers.add(new Trigger(type.id(),mi,launch.group(),shortText(launch.label(),90),shortText(launch.detail(),220),at,steps));
        });
        scan.scan(method.getBody(),body);
        methods.add(new Procedure(type.id(),mi,declaration,summary(method,src,start),input,status,body));
    }

    private interface Register {void accept(Launches.Launch launch,int at,List<Op> steps);}
    private final class Scan extends TreeScanner<Void,List<Op>> {
        private final ToIntFunction<Tree> position;
        private final Map<Tree,Integer> sites;
        private final Map<String,String> fields;
        private final Launches launches;
        private final Register register;
        Scan(ToIntFunction<Tree> line,Map<Tree,Integer> sites,Map<String,String> fields,Launches launches,Register register){
            this.launches=launches;
            this.register=register;
            this.position=line;
            this.sites=sites;
            this.fields=fields;
        }
        private int line(Tree t){return position.applyAsInt(t);}
        private Op step(String kind,Tree t,String text,Arm... arms){
            return new Op(kind,line(t),text,-1,List.of(arms));
        }
        private List<Op> collect(Tree tree){
            List<Op> ops=new ArrayList<>();
            scan(tree,ops);
            return ops;
        }
        private boolean fails(List<Op> ops) {
            if(ops.isEmpty())return false;
            Op end=ops.getLast();
            return end.kind().equals("fail")||end.kind().equals("skip")||
                    end.kind().equals("return")&&end.text().matches("[45]..");
        }
        private boolean exits(List<Op> ops) {
            return !ops.isEmpty()&&ops.getLast().kind().equals("return");
        }
        private List<Op> arm(Tree t) {
            List<Op> body=collect(t);
            if(t!=null && body.isEmpty() && !(t instanceof BlockTree b && b.getStatements().isEmpty()))
                body.add(step("statement",t,shortText(t.toString(),180)));
            return body;
        }
        private void choice(Tree condition,List<Op> yes,List<Op> no,List<Op> ops){
            String test=shortText(condition.toString(),320);
            if(fails(yes)||fails(no)){
                ops.add(new Op("guard",line(condition),test,fails(yes)?1:0,List.of(new Arm("Tak",yes),new Arm("Nie",no))));
                return;
            }
            if(yes.isEmpty()&&no.isEmpty())return;
            boolean preferNo=exits(yes)&&!exits(no)||test.matches("(?i).*(isEmpty\\(|isNull\\(|== null|\\.isBlank\\(|invalid|fallback|failed|failure|error|rejection).*")&& !test.contains("!");
            if(test.matches("(?i).*(ALLOWED|isValid\\(|isSuccess\\(|authorized).*")&&!test.contains("!"))preferNo=false;
            ops.add(new Op("if",line(condition),test,preferNo?1:0,List.of(new Arm("Tak",yes),new Arm("Nie",no))));
        }
        @Override public Void visitClass(ClassTree t,List<Op> ops){return null;}
        @Override public Void visitBlock(BlockTree t,List<Op> ops) {
            int start=ops.size();
            scan(t.getStatements(),ops);
            // Jeżeli ciąg dalszy zawsze kończy się błędem, wybierz wcześniejszy poprawny zwrot.
            if(ops.size()>start&&fails(ops)){
                for(int i=ops.size()-2;i>=start;i--){
                    Op condition=ops.get(i);
                    if(!condition.kind().equals("if"))continue;
                    int arm=exits(condition.arms().getFirst().body())?0:exits(condition.arms().getLast().body())?1:-1;
                    if(arm>=0){
                        ops.set(i,new Op("if",condition.line(),condition.text(),arm,condition.arms()));
                        break;
                    }
                }
            }
            return null;
        }
        @Override public Void visitVariable(VariableTree t,List<Op> ops){
            launches.variable(t);
            if(t.getInitializer() instanceof LambdaExpressionTree||t.getInitializer() instanceof MemberReferenceTree)return null;
            if(t.getInitializer() instanceof ConditionalExpressionTree ternary){
                String yes=status(ternary.getTrueExpression()),no=status(ternary.getFalseExpression());
                if(!yes.isEmpty()&&!no.isEmpty()){
                    scan(ternary.getCondition(),ops);
                    String variable=t.getName().toString();
                    ops.add(new Op("if",line(t),shortText(ternary.getCondition().toString(),110),yes.matches("[45]..")?1:0,List.of(
                        new Arm("Tak · "+yes,List.of(step("status",t,variable+"="+yes))),
                        new Arm("Nie · "+no,List.of(step("status",t,variable+"="+no))))));
                    return null;
                }
            }
            return super.visitVariable(t,ops);
        }
        @Override public Void visitIf(IfTree t,List<Op> ops) {
            List<Op> yes=arm(t.getThenStatement()),no=arm(t.getElseStatement());
            // Jeżeli dowolny człon alternatywy odrzuca element, na ścieżce sukcesu
            // sprawdzamy wszystkie człony. Analogicznie dla wymaganej koniunkcji.
            if(fails(yes)||fails(no))required(t.getCondition(),fails(no),ops);
            else scan(t.getCondition(),ops);
            choice(t.getCondition(),yes,no,ops);
            return null;
        }
        private void required(ExpressionTree expression,boolean expected,List<Op> ops){
            if(expression instanceof ParenthesizedTree group)required(group.getExpression(),expected,ops);
            else if(expression instanceof UnaryTree unary && unary.getKind()==Tree.Kind.LOGICAL_COMPLEMENT)
                required(unary.getExpression(),!expected,ops);
            else if(expression instanceof BinaryTree binary && expression.getKind()==
                    (expected?Tree.Kind.CONDITIONAL_AND:Tree.Kind.CONDITIONAL_OR)){
                required(binary.getLeftOperand(),expected,ops);
                required(binary.getRightOperand(),expected,ops);
            } else scan(expression,ops);
        }
        @Override public Void visitConditionalExpression(ConditionalExpressionTree t,List<Op> ops){
            scan(t.getCondition(),ops);
            choice(t.getCondition(),arm(t.getTrueExpression()),arm(t.getFalseExpression()),ops);
            return null;
        }
        @Override public Void visitBinary(BinaryTree t,List<Op> ops) {
            if(t.getKind()!=Tree.Kind.CONDITIONAL_AND&&t.getKind()!=Tree.Kind.CONDITIONAL_OR)return super.visitBinary(t,ops);
            scan(t.getLeftOperand(),ops);
            List<Op> right=collect(t.getRightOperand());
            if(!right.isEmpty()){
                boolean and=t.getKind()==Tree.Kind.CONDITIONAL_AND;
                ops.add(new Op("logic",line(t),shortText(t.getLeftOperand().toString(),140),and?0:1,
                    List.of(new Arm("Tak",and?right:List.of()),new Arm("Nie",and?List.of():right))));
            }
            return null;
        }
        private void branches(ExpressionTree expr,List<? extends CaseTree> cases,List<Op> ops,boolean returning){
            scan(expr,ops);
            List<Arm> arms=new ArrayList<>();
            for(int i=0;i<cases.size();i++){
                CaseTree part=cases.get(i);
                List<Op> body=new ArrayList<>();
                if(returning && part.getBody() instanceof ExpressionTree value)returning(value,value,body);
                else if(part.getBody()!=null)body.addAll(arm(part.getBody()));
                else {
                    // Składnia z dwukropkiem pozwala przejść do następnego przypadku.
                    for(int j=i;j<cases.size();j++){
                        scan(cases.get(j).getStatements(),body);
                        if(fails(body)||exits(body)||!body.isEmpty()&&body.getLast().kind().equals("break"))break;
                    }
                }
                arms.add(new Arm(part.getExpressions().isEmpty()?"default":shortText(part.getExpressions().toString(),60),body));
            }
            if(arms.size()==1)ops.addAll(arms.getFirst().body());
            else if(!arms.isEmpty()){
                int preferred=0;
                while(preferred+1<arms.size() && fails(arms.get(preferred).body()))preferred++;
                ops.add(new Op("switch",line(expr),shortText(expr.toString(),90),preferred,arms));
            }
        }
        @Override public Void visitSwitch(SwitchTree t,List<Op> ops){branches(t.getExpression(),t.getCases(),ops,false);return null;}
        @Override public Void visitSwitchExpression(SwitchExpressionTree t,List<Op> ops){branches(t.getExpression(),t.getCases(),ops,false);return null;}
        @Override public Void visitTry(TryTree t,List<Op> ops){
            scan(t.getResources(),ops);
            List<Op> body=collect(t.getBlock());
            if(!t.getCatches().isEmpty()){
                List<Arm> arms=new ArrayList<>();
                arms.add(new Arm("Bez wyjątku",body));
                for(CatchTree handler:t.getCatches())
                    arms.add(new Arm(handler.getParameter().getType().toString(),arm(handler.getBlock())));
                body=List.of(new Op("catch",line(t),"Obsługa wyjątków",0,arms));
            }
            if(t.getFinallyBlock()!=null)ops.add(step("try",t,"",new Arm("try",body),new Arm("finally",collect(t.getFinallyBlock()))));
            else ops.addAll(body);
            return null;
        }
        @Override public Void visitThrow(ThrowTree t,List<Op> ops){
            ExpressionTree e=t.getExpression();
            if(e instanceof NewClassTree n)scan(n.getArguments(),ops);
            else scan(e,ops);
            // Tylko jawny kod w pierwszym argumencie. Treść komunikatu nie określa statusu.
            String http="";
            if(e instanceof NewClassTree n && Spring.simple(n.getIdentifier().toString()).equals("ResponseStatusException")
                    && !n.getArguments().isEmpty()){
                String argument=n.getArguments().getFirst().toString();
                if(argument.matches("(?:[\\w.]+\\.)?HttpStatus\\.\\w+|[1-5]\\d\\d"))http=code(argument);
            }
            ops.add(new Op("fail",line(t),shortText(e.toString(),170),http.isEmpty()?-1:Integer.parseInt(http),List.of()));
            return null;
        }
        @Override public Void visitContinue(ContinueTree t,List<Op> ops){ops.add(step("skip",t,""));return null;}
        @Override public Void visitBreak(BreakTree t,List<Op> ops){ops.add(step("break",t,""));return null;}
        @Override public Void visitReturn(ReturnTree t,List<Op> ops) {
            returning(t.getExpression(),t,ops);
            return null;
        }
        private void returning(ExpressionTree expression,Tree t,List<Op> ops) {
            if(expression instanceof SwitchExpressionTree dispatch) {
                branches(dispatch.getExpression(),dispatch.getCases(),ops,true);
            } else if(expression instanceof ConditionalExpressionTree ternary) {
                scan(ternary.getCondition(),ops);
                List<Op> yes=new ArrayList<>(),no=new ArrayList<>();
                returning(ternary.getTrueExpression(),ternary.getTrueExpression(),yes);
                returning(ternary.getFalseExpression(),ternary.getFalseExpression(),no);
                choice(ternary.getCondition(),yes,no,ops);
            } else if(expression instanceof MethodInvocationTree invocation
                    && invocation.getMethodSelect() instanceof MemberSelectTree select
                    && select.getIdentifier().contentEquals("orElseGet")
                    && select.getExpression() instanceof MethodInvocationTree mapped
                    && mapped.getMethodSelect() instanceof MemberSelectTree map
                    && map.getIdentifier().contentEquals("map") && mapped.getArguments().size()==1
                    && invocation.getArguments().size()==1 && invocation.getArguments().getFirst() instanceof LambdaExpressionTree fallback){
                scan(map.getExpression(),ops);
                ExpressionTree mapper=mapped.getArguments().getFirst();
                List<Op> yes=new ArrayList<>(),no=new ArrayList<>();
                if(mapper instanceof LambdaExpressionTree lambda)lambdaResult(lambda,yes);
                else {
                    scan(mapper,yes);
                    yes.add(step("return",mapper,status(mapper)));
                }
                lambdaResult(fallback,no);
                if(fails(no)||fails(yes))choice(map.getExpression(),yes,no,ops);
                else ops.add(new Op("if",line(mapped),"Wartość jest dostępna",0,
                        List.of(new Arm("Tak",yes),new Arm("Nie",no))));
            } else {
                scan(expression,ops);
                if(expression!=null)ops.add(step("value",t,shortText(expression.toString(),160)));
                ops.add(step("return",t,status(expression)));
            }
        }
        private void lambdaResult(LambdaExpressionTree lambda,List<Op> ops){
            if(lambda.getBody() instanceof ExpressionTree value)returning(value,value,ops);
            else scan(lambda.getBody(),ops);
        }
        private void iteration(Tree t,Tree condition,List<Op> body,List<Op> ops){
            if(!body.isEmpty())ops.add(step("loop",t,condition==null?"":shortText(condition.toString(),80),new Arm("Iteracja",body)));
        }
        @Override public Void visitEnhancedForLoop(EnhancedForLoopTree t,List<Op> ops){
            scan(t.getExpression(),ops);iteration(t,t.getExpression(),collect(t.getStatement()),ops);return null;
        }
        @Override public Void visitForLoop(ForLoopTree t,List<Op> ops){
            scan(t.getInitializer(),ops);scan(t.getCondition(),ops);
            List<Op> body=collect(t.getStatement());scan(t.getUpdate(),body);
            iteration(t,t.getCondition(),body,ops);return null;
        }
        @Override public Void visitWhileLoop(WhileLoopTree t,List<Op> ops){
            scan(t.getCondition(),ops);iteration(t,t.getCondition(),collect(t.getStatement()),ops);return null;
        }
        @Override public Void visitDoWhileLoop(DoWhileLoopTree t,List<Op> ops){
            List<Op> body=collect(t.getStatement());scan(t.getCondition(),body);
            iteration(t,t.getCondition(),body,ops);return null;
        }
        @Override public Void visitNewClass(NewClassTree t,List<Op> ops){
            if(Spring.simple(t.getIdentifier().toString()).equals("Thread"))return null;
            scan(t.getEnclosingExpression(),ops);scan(t.getArguments(),ops);
            if(sites.containsKey(t))ops.add(new Op("new",line(t),t.getIdentifier().toString(),site(sites.get(t)),List.of()));
            return null;
        }
        @Override public Void visitMemberReference(MemberReferenceTree t,List<Op> ops) {
            if(sites.containsKey(t))ops.add(new Op("invoke",line(t),t.getName().toString(),site(sites.get(t)),List.of()));
            return null;
        }
        @Override public Void visitLambdaExpression(LambdaExpressionTree t,List<Op> ops){
            ops.add(step("callback",t,"lambda",new Arm("Funkcja",collect(t.getBody()))));
            return null;
        }
        @Override public Void visitMethodInvocation(MethodInvocationTree t,List<Op> ops){
            String receiver="",method;
            if(t.getMethodSelect() instanceof MemberSelectTree select){
                receiver=select.getExpression().toString().replaceFirst("^this\\.","");
                method=select.getIdentifier().toString();
                if(Set.of("log","logger","LOGGER","LOG").contains(receiver))return null;
                Launches.Launch launch=launches.registration(t,select);
                if(launch!=null){
                    register.accept(launch,line(t),collect(launch.body()));
                    ops.add(step("async",t,launch.label()));
                    return null;
                }
                // W Javie najpierw obliczany jest odbiorca i argumenty od lewej do prawej.
                scan(select.getExpression(),ops);
            } else method=t.getMethodSelect().toString();
            List<Op> callbacks=new ArrayList<>();
            for(ExpressionTree arg:t.getArguments()){
                if(arg instanceof LambdaExpressionTree lambda)scan(lambda.getBody(),callbacks);
                else if(arg instanceof MemberReferenceTree)scan(arg,callbacks);
                else scan(arg,ops);
            }
            String field=fields.getOrDefault(receiver,"");
            if (selectRedisOperations(receiver)) field=fields.get(receiver.substring(0,receiver.indexOf('.')));
            String kind=RECEIVER.matcher(field).matches() || Set.of("EntityManager","Cache","ObjectMapper","JdbcClient").contains(field)
                ? "external" : "invoke";
            String text=kind.equals("external")?field.split("<",2)[0]+"."+method:method;
            if(sites.containsKey(t)||REMOTE.matcher(method).matches()||kind.equals("external"))
                ops.add(new Op(kind,line(t),text,site(sites.get(t)),List.of()));
            if(method.equals("orElseThrow")){
                String error=t.getArguments().isEmpty()?"NoSuchElementException":shortText(t.getArguments().getFirst().toString(),160);
                callbacks.add(step("fail",t,error));
                ops.add(new Op("guard",line(t),"Wartość jest dostępna",0,
                        List.of(new Arm("Tak",List.of()),new Arm("Nie",callbacks))));
            } else if(!callbacks.isEmpty()&&!Set.of("exceptionally","onErrorResume","onErrorMap","doOnError","onStatus").contains(method)) {
                if(Set.of("orElseGet","or","switchIfEmpty").contains(method)){
                    ops.add(new Op("if",line(t),"Wartość jest dostępna",0,List.of(new Arm("Tak",List.of()),new Arm("Nie",callbacks))));
                } else {
                    String k=method.endsWith("Async")||Set.of("subscribe","startVirtualThread").contains(method)?"async":
                            Set.of("forEach","forEachOrdered").contains(method)?"loop":"callback";
                    ops.add(step(k,t,method,new Arm("Funkcja",callbacks)));
                }
            }
            return null;
        }

        private boolean selectRedisOperations(String receiver) {
            int dot=receiver.indexOf(".opsFor");
            return dot>0 && fields.getOrDefault(receiver.substring(0,dot),"").contains("Redis")
                && receiver.substring(dot).matches("\\.opsFor\\w+\\(\\)");
        }
    }
}
