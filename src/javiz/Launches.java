package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.TreeScanner;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.stream.Collectors;
import static javiz.Spring.simple;
import static javiz.SystemIndex.ann;

/** Deklaracje punktów wejścia i miejsca rejestracji pracy poza bieżącym przebiegiem. */
final class Launches {
    record Launch(String group,String label,String detail,Tree body,String target) {}
    private static final Set<String> EXECUTORS=Set.of("Executor","ExecutorService","ThreadPoolExecutor",
        "ScheduledExecutorService","ScheduledThreadPoolExecutor","ForkJoinPool","TaskExecutor","AsyncTaskExecutor",
        "ThreadPoolTaskExecutor","SimpleAsyncTaskExecutor","VirtualThreadTaskExecutor","ExecutorCompletionService","CompletionService");
    private static final Set<String> TIMERS=Set.of("Timer","ScheduledExecutorService","ScheduledThreadPoolExecutor",
        "TaskScheduler","ThreadPoolTaskScheduler","SimpleAsyncTaskScheduler","ConcurrentTaskScheduler");
    private final Map<String,String> types;
    private final Map<String,ExpressionTree> locals=new HashMap<>();
    private final Set<String> parents=new HashSet<>();

    Launches(ClassTree owner,Map<String,String> types){
        this.types=types;
        for(Tree t:owner.getImplementsClause())parents.add(simple(t.toString().split("<",2)[0]));
        if(owner.getExtendsClause()!=null)parents.add(simple(owner.getExtendsClause().toString()));
    }

    interface Entry { void add(String group,String label,String detail,int line); }
    void declarations(MethodTree m,Model.Type owner,ToIntFunction<Tree> line,Entry add){
        String name=m.getName().toString();
        int at=line.applyAsInt(m);
        if(m.getBody()==null)return;
        var annotations=m.getModifiers().getAnnotations();
        String params=m.getParameters().stream().map(p->p.getType().toString()).collect(Collectors.joining(", "));
        boolean standalone=true,async=owner.annotations().contains("Async");
        for(var a:annotations){
            String key=ann(a);
            String args=a.getArguments().stream().map(Object::toString).collect(Collectors.joining(", "));
            if(key.equals("Async")){async=true;continue;}
            if(key.equals("Schedules")||key.equals("Scheduled")){
                new TreeScanner<Void,Void>(){
                    @Override public Void visitAnnotation(AnnotationTree item,Void v){
                        if(ann(item).equals("Scheduled")){
                            String schedule=item.getArguments().stream().map(Object::toString).collect(Collectors.joining(", "));
                            add.add("schedule","@Scheduled",schedule,line.applyAsInt(item));
                            return null;
                        }
                        return super.visitAnnotation(item,v);
                    }
                }.scan(a,null);
            } else if(Set.of("EventListener","TransactionalEventListener","KafkaListener","RabbitListener",
                    "JmsListener","SqsListener","PulsarListener","StreamListener").contains(key)){
                add.add("event","@"+key,args.isEmpty()?params:args,line.applyAsInt(a));
            } else if(key.equals("PostConstruct")){
                add.add("startup","@PostConstruct","Po wstrzyknięciu zależności",line.applyAsInt(a));
            } else continue;
            standalone=false;
        }
        if(!standalone)return;
        if(name.equals("run")&&parents.contains("Thread")&&params.isEmpty())
            add.add("thread","Thread.run","Po uruchomieniu instancji wątku przez start()",at);
        else if(name.equals("run")&&(parents.contains("CommandLineRunner")||parents.contains("ApplicationRunner")))
            add.add("startup",parents.contains("CommandLineRunner")?"CommandLineRunner":"ApplicationRunner","Po uruchomieniu aplikacji",at);
        else if(name.equals("afterPropertiesSet")&&parents.contains("InitializingBean"))
            add.add("startup","InitializingBean","Inicjalizacja komponentu",at);
        else if(name.equals("onApplicationEvent")&&parents.contains("ApplicationListener"))
            add.add("event","ApplicationListener",params,at);
        else if(name.equals("execute")&&parents.contains("Job")&&params.endsWith("JobExecutionContext"))
            add.add("schedule","Quartz","Wyzwalacz konfigurowany poza metodą",at);
        else if(name.equals("executeInternal")&&parents.contains("QuartzJobBean"))
            add.add("schedule","QuartzJobBean","Wyzwalacz konfigurowany poza metodą",at);
        else if(async&&m.getReturnType()!=null&&!m.getModifiers().getFlags().contains(javax.lang.model.element.Modifier.PRIVATE))
            add.add("thread","@Async","Po wywołaniu przez komponent Springa",at);
        else if(name.equals("main")&&m.getModifiers().getFlags().contains(javax.lang.model.element.Modifier.STATIC)
                &&params.matches("(java\\.lang\\.)?String\\[\\]"))
            add.add("startup","main","Uruchomienie programu",at);
    }

    void variable(VariableTree v){
        if(v.getInitializer()!=null)locals.put(v.getName().toString(),v.getInitializer());
    }
    private ExpressionTree actual(ExpressionTree arg){
        return arg instanceof IdentifierTree?locals.getOrDefault(arg.toString(),arg):arg;
    }
    static MethodTree anonymousTask(NewClassTree n){
        if(n.getClassBody()==null||!simple(n.getIdentifier().toString().split("<",2)[0]).matches("TimerTask|Runnable|Thread|Callable"))return null;
        for(Tree member:n.getClassBody().getMembers())
            if(member instanceof MethodTree m&&m.getParameters().isEmpty()&&Set.of("run","call").contains(m.getName().toString()))return m;
        return null;
    }
    private Launch callback(String group,String label,String detail,ExpressionTree task){
        ExpressionTree arg=actual(task);
        if(arg instanceof LambdaExpressionTree lambda)return new Launch(group,label,detail,lambda.getBody(),"");
        if(arg instanceof MemberReferenceTree)return new Launch(group,label,detail,arg,"");
        String target=types.getOrDefault(task.toString().replaceFirst("^this\\.",""),"");
        if(arg instanceof NewClassTree n){
            MethodTree m=anonymousTask(n);
            if(m!=null)return new Launch(group,label,detail,m.getBody(),"");
            target=n.getIdentifier().toString();
        }
        return new Launch(group,label,detail,null,target.split("<",2)[0]);
    }

    Launch registration(MethodInvocationTree call,MemberSelectTree select){
        String method=select.getIdentifier().toString();
        if(!method.matches("schedule|scheduleAtFixedRate|scheduleWithFixedDelay|execute|submit|start|startVirtualThread|runAsync|supplyAsync"))return null;
        var args=call.getArguments();
        var receiver=actual(select.getExpression());
        String key=select.getExpression().toString().replaceFirst("^this\\.","");
        String type=types.getOrDefault(key,key);
        if(receiver instanceof NewClassTree n)type=n.getIdentifier().toString();
        else if(receiver instanceof MethodInvocationTree c&&c.getMethodSelect().toString().matches("(java\\.util\\.concurrent\\.)?Executors\\.new.*"))
            type=c.getMethodSelect().toString().contains("Scheduled")?"ScheduledExecutorService":"ExecutorService";
        type=simple(type.split("<",2)[0]);
        if(method.equals("start")&&args.isEmpty()){
            if(receiver instanceof NewClassTree n&&type.equals("Thread")){
                if(anonymousTask(n)!=null)return callback("thread","Thread.start","Nowy wątek",n);
                var a=n.getArguments();
                if(a.isEmpty())return null;
                int index=a.size()>1&&(a.get(1) instanceof LambdaExpressionTree||a.get(1) instanceof MemberReferenceTree)?1:0;
                if(a.get(index) instanceof LiteralTree)return null;
                return callback("thread","Thread.start","Nowy wątek",a.get(index));
            }
        }
        if(args.isEmpty())return null;
        if(method.startsWith("schedule")&&args.size()>1&&TIMERS.contains(type)){
            String timing=args.stream().skip(1).map(Object::toString).collect(Collectors.joining(", "));
            return callback("schedule",type+"."+method,timing,args.getFirst());
        }
        if((method.equals("startVirtualThread")&&type.equals("Thread"))||
                (method.equals("start")&&key.matches("(java\\.lang\\.)?Thread\\.of(Virtual|Platform)\\(\\).*")))
            return callback("thread",key+"."+method,"Nowy wątek",args.getFirst());
        if((method.equals("execute")||method.equals("submit"))&&EXECUTORS.contains(type)
                ||method.matches("runAsync|supplyAsync")&&type.equals("CompletableFuture"))
            return callback("thread",type+"."+method,"Wykonanie asynchroniczne",args.getFirst());
        return null;
    }
}
