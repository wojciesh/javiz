package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.TreeScanner;
import org.yaml.snakeyaml.*;
import org.yaml.snakeyaml.nodes.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.function.ToIntFunction;
import java.util.regex.*;
import static javiz.SystemIndex.*;

/** Lokalne deklaracje. Bez uruchamiania Springa, rozwiązywania importów i odczytu środowiska. */
final class Configuration {
    record Index(List<Source> files, Set<Binding> bindings) {}
    record Source(String path, String module, String kind, boolean test, List<Entry> entries, String error) {}
    record Entry(String key, String value, int line, String profile, boolean masked) {}
    record Binding(String key, String kind, int type, int line) {}
    private record Raw(String key, String value, int line) {}

    private final Index index = new Index(new ArrayList<>(), new LinkedHashSet<>());
    private static final Pattern SPRING = Pattern.compile("(?:application|bootstrap)(?:-(.+))?\\.(?:ya?ml|properties)");
    private static final Pattern ENV = Pattern.compile("(?:\\.env(?:\\..+)?|.+\\.env)");
    private static final Pattern SENSITIVE = Pattern.compile(
        "(?i)pass(?:word|phrase|wd)|user[._-]?name|(?:^|[.\\-_])(?:pwd|pass|pin|key|user|auth|credentials?|authorization|cookie|signature|sas)(?:[.\\[]|$)"
        + "|secret|token|(?:access|api|private|signing|encryption|master|public|client|auth|ssh)[._-]?key|keystore|truststore|certificate|client[._-]?id");
    private static final Pattern CREDENTIAL = Pattern.compile(
        "(?i)://[^\\s/]*@|(?:^|[\\s?;&{])(?:password|passwd|secret|token|sig|api[-_]?key|authorization|access[-_]?token)\\s*[:=]"
        + "|-----BEGIN |\\b(?:Bearer|Basic)\\s+\\S+|eyJ[\\w-]+\\.eyJ|\\$\\{[^}]*?(?:secret|token|password|api[-_]?key)");
    private static final Pattern PLACEHOLDER = Pattern.compile("\\$\\{([\\w.\\[\\]-]+)(?=[:}])");
    private static final int MAX_BYTES = 2_000_000;
    private static final int MAX_ENTRIES = 50_000;

    Index index() { return index; }
    static boolean accepts(String name) {
        return name.endsWith(".yml") || name.endsWith(".yaml") || name.endsWith(".properties") || ENV.matcher(name).matches();
    }

    Source read(Path root, Path path, String module, List<String> warnings) {
        String rel = root.relativize(path).toString().replace('\\','/');
        String name = path.getFileName().toString();
        Matcher spring = SPRING.matcher(name);
        String kind = ("/"+rel).contains("/consul-config/") ? "Consul"
            : ENV.matcher(name).matches() ? ".env"
            : name.matches("(?:docker-)?compose[.-].*") ? "Compose"
            : name.startsWith(".gitlab-ci") || rel.contains(".github/workflows/") ? "CI"
            : spring.matches() ? "Spring" : "Inne";
        String profile = kind.equals("Spring") ? Objects.toString(spring.group(1),"") : "";
        List<Entry> rows = new ArrayList<>();
        String error = "";
        try {
            if (Files.size(path) > MAX_BYTES) throw new IllegalArgumentException();
            String text = Files.readString(path).replaceFirst("^\uFEFF","");
            if (kind.equals(".env") || name.endsWith(".properties")) properties(text, kind, profile, rows);
            else yaml(text, kind, profile, rows);
        } catch (IOException | RuntimeException ex) {
            // Komunikat parsera może zawierać fragment źródła z hasłem.
            rows.clear();
            error = "Nie odczytano pliku. Sprawdź składnię, kodowanie UTF-8 i limity rozmiaru.";
            warnings.add(rel + " · " + error);
        }
        Source source = new Source(rel, module, kind, Analyzer.testPath(rel), rows, error);
        index.files().add(source);
        return source;
    }

    private static void document(List<Raw> values, String kind, String fileProfile, List<Entry> rows) {
        String profile = fileProfile;
        if (kind.equals("Spring")) {
            for (Raw item : values) {
                if (Set.of("spring.config.activate.on-profile","spring.profiles").contains(item.key())) {
                    profile = profile.isEmpty() ? item.value() : profile + " ∧ (" + item.value() + ")";
                    break;
                }
            }
        }
        for (Raw item : values) {
            if (rows.size() >= MAX_ENTRIES) throw new IllegalArgumentException();
            String value = item.value();
            boolean mask = kind.equals("CI") || kind.equals(".env") || SENSITIVE.matcher(item.key()).find()
                || value.matches("(?is).*\\b(?:api[_-]?key|password|token|secret)\\s*['\"]?\\s*[:=].*")
                || CREDENTIAL.matcher(value).find() || value.length() > 4096
                || (kind.equals("Compose") && item.key().matches(".*\\.(?:command|entrypoint|environment\\[\\d+]).*"));
            rows.add(new Entry(item.key(), mask ? "" : value, item.line(), profile, mask));
        }
    }

    private static void yaml(String text, String kind, String profile, List<Entry> rows) {
        LoaderOptions options = new LoaderOptions();
        options.setNestingDepthLimit(60);
        options.setCodePointLimit(MAX_BYTES);
        // Wyłącznie węzły z numerami wierszy. Tagi YAML nie tworzą obiektów Javy.
        for (Node root : new Yaml(options).composeAll(new StringReader(text))) {
            List<Raw> values = new ArrayList<>();
            flatten(root, "", 1, values, Collections.newSetFromMap(new IdentityHashMap<>()));
            document(values, kind, profile, rows);
        }
    }

    private static void flatten(Node node, String path, int line, List<Raw> values, Set<Node> seen) {
        if (path.length() > 2048 || values.size() >= MAX_ENTRIES) throw new IllegalArgumentException();
        if (!seen.add(node)) {
            values.add(new Raw(path, "↪ alias YAML", line));
        } else if (node instanceof MappingNode map) {
            for (NodeTuple pair : map.getValue()) {
                if (!(pair.getKeyNode() instanceof ScalarNode key)) throw new IllegalArgumentException();
                String name = path.isEmpty() ? key.getValue() : path + "." + key.getValue();
                flatten(pair.getValueNode(), name, key.getStartMark().getLine()+1, values, seen);
            }
            if (map.getValue().isEmpty()) values.add(new Raw(path, "{}", line));
        } else if (node instanceof SequenceNode list) {
            int i = 0;
            for (Node child : list.getValue())
                flatten(child, path + "[" + i++ + "]", child.getStartMark().getLine()+1, values, seen);
            if (list.getValue().isEmpty()) values.add(new Raw(path, "[]", line));
        } else if (node instanceof ScalarNode scalar && !path.isEmpty()) {
            values.add(new Raw(path, scalar.getValue(), line));
        }
    }

    private static void properties(String text, String kind, String profile, List<Entry> rows) throws IOException {
        List<Raw> values = new ArrayList<>();
        String[] lines = text.split("\\R", -1);
        for (int i=0; i<lines.length; i++) {
            String s = lines[i].stripLeading();
            int number = i+1;
            if (s.isBlank()) continue;
            if (kind.equals(".env")) {
                s = s.replaceFirst("^export\\s+", "");
                int eq = s.indexOf('=');
                if (eq > 0 && s.substring(0,eq).strip().matches("[\\w.-]+"))
                    values.add(new Raw(s.substring(0,eq).strip(), "", number));
                continue;
            }
            if (s.equals("#---") || s.equals("!---")) {
                document(values,kind,profile,rows);
                values.clear();
            }
            if (s.startsWith("#") || s.startsWith("!")) continue;
            StringBuilder logical = new StringBuilder(s);
            while (i+1 < lines.length) {
                int j = logical.length();
                while (j > 0 && logical.charAt(j-1) == '\\') j--;
                if ((logical.length()-j)%2 == 0) break;
                logical.append('\n').append(lines[++i]);
            }
            Properties props = new Properties();
            props.load(new StringReader(logical.toString()));
            for (String key : props.stringPropertyNames()) values.add(new Raw(key, props.getProperty(key), number));
        }
        document(values,kind,profile,rows);
    }

    void collect(Model.Type type, ClassTree tree, ToIntFunction<Tree> line) {
        new TreeScanner<Void,Void>() {
            @Override public Void visitClass(ClassTree node, Void p) {
                // Każdy typ zagnieżdżony jest analizowany osobno.
                return node == tree ? super.visitClass(node,p) : null;
            }

            private void bind(String key, String kind, Tree node) {
                if (!key.isBlank() && key.matches("[\\w.\\[\\]-]+"))
                    index.bindings().add(new Binding(key,kind,type.id(),line.applyAsInt(node)));
            }

            @Override public Void visitAnnotation(AnnotationTree a, Void p) {
                String kind = "@" + ann(a);
                switch (kind) {
                    case "@ConfigurationProperties" -> bind(value(a,"prefix","value"),kind,a);
                    case "@ConditionalOnProperty", "@ConditionalOnBooleanProperty" -> {
                        String prefix = value(a,"prefix").replaceFirst("\\.$","");
                        for (String name : values(a,"name","value"))
                            bind(prefix.isEmpty() ? name : prefix+"."+name, kind, a);
                    }
                    case "@Profile" -> {
                        for (String profile : values(a,"value"))
                            index.bindings().add(new Binding(profile,kind,type.id(),line.applyAsInt(a)));
                    }
                }
                for (ExpressionTree argument : a.getArguments()) {
                    Matcher matcher = PLACEHOLDER.matcher(argument.toString());
                    while (matcher.find()) bind(matcher.group(1),kind,a);
                }
                return super.visitAnnotation(a,p);
            }

            @Override public Void visitMethodInvocation(MethodInvocationTree call, Void p) {
                String target = call.getMethodSelect().toString();
                if (!call.getArguments().isEmpty() && call.getArguments().getFirst() instanceof LiteralTree literal
                        && literal.getValue() instanceof String name) {
                    if (target.equals("System.getenv") || target.equals("System.getProperty"))
                        bind(name,target,call);
                    else if (target.matches("(?i).*(?:env|environment)\\.(?:getProperty|getRequiredProperty|containsProperty)"))
                        bind(name,"Environment",call);
                }
                return super.visitMethodInvocation(call,p);
            }
        }.scan(tree,null);
    }
}
