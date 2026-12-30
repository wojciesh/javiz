package javiz;

import java.nio.file.*;
import java.util.Comparator;
import static javiz.Configuration.*;

public final class ConfigurationTest {
    public static void main(String[] args) throws Exception {
        var snapshot = new Analyzer().analyze(Path.of("test/fixtures/config"), false);
        var index = snapshot.index();
        var config = index.configuration();
        assert index.warnings().isEmpty() : index.warnings();
        assert index.network().services().getFirst().name().equals("sample");
        assert config.files().size()==4;
        assert config.files().stream().filter(Source::test).count()==1;
        assert config.files().stream().filter(f->f.kind().equals("Consul")).count()==1;
        var entries = config.files().stream().flatMap(f->f.entries().stream()).toList();
        assert entries.stream().filter(Entry::masked).count()==3;
        assert !Model.json(index).contains("HIDDEN_");
        assert entries.stream().anyMatch(e->e.key().equals("app.es.indices[1]") && e.line()==11 && e.value().equals("two"));
        assert entries.stream().anyMatch(e->e.key().equals("app.es.host") && e.line()==9 && e.value().endsWith("#api"));
        assert entries.stream().anyMatch(e->e.key().equals("app.es.host") && e.line()==19 && e.profile().equals("dev"));
        assert entries.stream().anyMatch(e->e.key().equals("app.es.alias") && e.line()==2 && e.value().equals("onetwo"));
        assert entries.stream().anyMatch(e->e.key().equals("app.es.a b") && e.profile().equals("local-dev"));
        assert entries.stream().anyMatch(e->e.key().equals("other") && e.profile().contains("extra"));
        assert entries.stream().anyMatch(e->e.key().equals("app.message") && e.value().contains("pierwszy\ndrugi"));
        var refs = config.bindings();
        assert refs.size()==8 : refs;
        assert refs.stream().anyMatch(b->b.key().equals("app.es") && index.types().get(b.type()).name().equals("Settings"));
        assert refs.stream().filter(b->b.key().equals("app.es.host")).count()==2;
        assert refs.stream().anyMatch(b->b.key().equals("spring.cloud.consul.host") && b.line()==5);
        assert refs.stream().anyMatch(b->b.key().equals("app.job.delay") && b.kind().equals("@Scheduled"));
        Path tmp = Files.createTempDirectory("javiz-config");
        try {
            Files.writeString(tmp.resolve("Demo.java"),"class Demo {}");
            Files.writeString(tmp.resolve(".env"),"export SERVICE_ID=HIDDEN_ENV");
            Files.writeString(tmp.resolve("application.yml"),"password: [HIDDEN_MALFORMED");
            Files.writeString(tmp.resolve("other.yml"),"a: &a [*a]");
            Files.writeString(tmp.resolve("compose.yml"),"services: {db: {environment: [DB_PASSWORD=HIDDEN_DB]}}");
            Files.writeString(tmp.resolve("private.properties"),"auth.password=HIDDEN_PASSWORD\nkey=HIDDEN_KEY\nclient.api-key=HIDDEN_API");
            var result = new Analyzer().analyze(tmp,false).index();
            String json = Model.json(result);
            assert json.contains("SERVICE_ID") && !json.contains("HIDDEN_");
            assert result.warnings().size()==1 : result.warnings();
            assert json.contains("alias YAML");
        } finally {
            try (var files=Files.walk(tmp)) {
                for (Path f:files.sorted(Comparator.reverseOrder()).toList()) Files.delete(f);
            }
        }
        System.out.println("Konfiguracja OK · źródła, profile, maskowanie i odwołania w Javie");
    }
}
