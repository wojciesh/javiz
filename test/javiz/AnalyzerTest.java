package javiz;

import java.nio.file.*;
import java.util.*;
import static javiz.Model.*;

public final class AnalyzerTest {
    private static Type type(Index index, String qualified) {
        return index.types().stream().filter(t -> t.qualified().equals(qualified)).findFirst().orElseThrow();
    }
    private static boolean link(Index index, String from, String to, String kind) {
        return index.links().stream().anyMatch(l->l.from()==type(index,from).id()&&l.to()==type(index,to).id()&&l.kind().equals(kind));
    }
    public static void main(String[] args) throws Exception {
        Index demo = new Analyzer().analyze(Path.of("order-service"),true).index();
        assert demo.boot().equals("3.4.3");
        assert demo.types().size()==10;
        Type controller = type(demo,"com.example.orders.controller.OrderController");
        assert controller.methods().get(1).features().getFirst().detail().equals("GET /api/orders/{id}");
        assert type(demo,"com.example.orders.model.Order").methods().stream().anyMatch(m->m.name().equals("getTotal")&&m.boiler());
        assert type(demo,"com.example.orders.service.OrderService").patterns().stream().anyMatch(f->f.kind().equals("Architektura warstwowa"));
        var tasks=new Analyzer().analyze(Path.of("test/fixtures/tasks"),false).index().program();
        var starts=tasks.triggers();
        assert starts.size()==13 : starts;
        assert starts.stream().anyMatch(x->x.label().equals("Thread.run"));
        assert starts.stream().noneMatch(x->x.label().contains("RetryExecutor"));
        assert starts.stream().filter(x->x.group().equals("schedule")).count()==5;
        assert starts.stream().anyMatch(x->x.detail().contains("expiry.delay"));
        var callbacks=starts.stream().filter(x->x.body()!=null).toList();
        assert callbacks.size()==7;
        for(var start:callbacks){
            assert start.body().size()==1 : start;
            var op=start.body().getFirst();
            assert !op.text().equals("ignore")&&tasks.targets().get(op.site()).method()>=0 : start;
        }
        assert tasks.methods().stream().filter(p->p.method()==4).findFirst().orElseThrow().body()
                .stream().filter(o->o.kind().equals("async")).count()==7;
        Path dir=Files.createTempDirectory("javiz-test-");
        try {
            Map<String,String> fixture=Map.of(
                "build.gradle.kts","plugins { id(\"org.springframework.boot\") version \"4.0.1\" }",
                "a/src/main/java/a/Client.java","package a; public class Client { public void run(){} public void run(int n){} }",
                "a/src/main/java/a/Port.java","package a; public interface Port { void work(); }",
                "b/src/main/java/b/Client.java","package b; public class Client {}",
                "b/src/main/java/b/Job.java","""
                    package b;
                    import a.Client;
                    import a.Port;
                    @Component class Job implements Port {
                        private final Client client;
                        Job(Client client){this.client=client;}
                        @Scheduled(cron="0 15 * * * *")
                        public void work(){client.run(2); Thread.startVirtualThread(() -> client.run());}
                        void signal(Settings settings){bus.publishEvent(settings); bus.publishEvent(new Settings("ready"));}
                        void integrate(StringRedisTemplate redis, ElasticsearchClient elastic, Executor pool, IndexOperations index) {
                            redis.opsForValue().get("key");
                            elastic.search(request);
                            index.execute(() -> elastic.index(doc));
                            pool.execute(() -> elastic.delete(doc));
                        }
                        record Settings(String url) {}
                        static class Inner extends Client { Settings data; }
                    }
                    class Second implements Port { public void work() {} }
                    """,
                "b/src/main/java/b/Bad.java","package b; public class Bad { String broken = ; }",
                "b/src/test/java/b/JobTest.java","package b; class JobTest {}",
                "b/target/Job.java","package b; class Job {}",
                "b/build.gradle","",
                "a/pom.xml","<project/>");
            for (var entry:fixture.entrySet()) {
                Path file=dir.resolve(entry.getKey());
                Files.createDirectories(file.getParent());
                Files.writeString(file,entry.getValue());
            }
            Snapshot snapshot=new Analyzer().analyze(dir,false);
            Index index=snapshot.index();
            assert index.boot().equals("4.0.1");
            assert index.files().size()==6;
            assert index.files().stream().filter(FileInfo::test).count()==1;
            assert index.warnings().size()==1;
            assert link(index,"b.Job","a.Client","field") && !link(index,"b.Job","b.Client","field");
            assert link(index,"b.Job","a.Client","inject");
            assert link(index,"b.Job","a.Port","implements");
            assert link(index,"b.Job","b.Job.Settings","nested");
            assert link(index,"b.Job.Inner","a.Client","extends");
            assert link(index,"b.Job.Inner","b.Job.Settings","field");
            List<Link> calls=index.links().stream().filter(l->l.kind().equals("call")).toList();
            assert calls.size()==2;
            assert calls.get(0).target()==1 && calls.get(1).target()==0;
            assert type(index,"a.Port").patterns().stream().noneMatch(f->f.kind().equals("Strategy"));
            Type job=type(index,"b.Job");
            assert job.methods().get(2).features().stream().filter(f->f.detail().equals("publishEvent(Settings)")).count()==2;
            var ops=index.program().methods().stream().filter(p->p.type()==job.id()&&p.method()==3).findFirst().orElseThrow().body();
            assert ops.stream().anyMatch(o->o.text().equals("StringRedisTemplate.get")&&o.kind().equals("external"));
            assert ops.stream().anyMatch(o->o.text().equals("ElasticsearchClient.search")&&o.kind().equals("external"));
            assert ops.stream().filter(o->o.kind().equals("async")).count()==1;
            assert ops.stream().filter(o->o.kind().equals("callback")).count()==1;
            assert job.role().equals("scheduler") && job.methods().getFirst().boiler();
            var features=job.methods().get(1).features();
            assert features.stream().anyMatch(f->f.kind().equals("schedule")&&f.detail().contains("0 15"));
            assert features.stream().anyMatch(f->f.kind().equals("thread"));
            for(var entry:fixture.entrySet())assert Files.readString(dir.resolve(entry.getKey())).equals(entry.getValue());
            assert snapshot.sources().get(job.file()).contains("Thread.startVirtualThread");
            System.out.println("Analyzer OK · Boot 3/4, Gradle, Maven, AST, symbols, cron, threads, Lombok, read only");
        } finally {
            try (var files=Files.walk(dir)) {
                for(Path f:files.sorted(Comparator.reverseOrder()).toList())Files.delete(f);
            }
        }
    }
}
