package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.*;
import javax.tools.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.*;
import java.util.regex.*;
import java.util.stream.Collectors;
import static javiz.Model.*;
import static javiz.Spring.*;

final class Analyzer {
    static final Set<String> IGNORED = Set.of(".git",".gradle",".idea",".svn","target","build","out","node_modules",".serena",".venv");
    private static final Pattern TYPE = Pattern.compile("\\b(?:[a-z_$][\\w$]*\\.)*[A-Z_$][\\w$]*(?:\\.[A-Z_$][\\w$]*)*");
    private static final Pattern BOOT = Pattern.compile(
        "(?:<artifactId>spring-boot-(?:starter-parent|dependencies)</artifactId>\\s*<version>|<spring[-.]boot[-.]version>|org\\.springframework\\.boot['\"]\\s*\\)?\\s*version\\s*\\(?['\"])([34]\\.\\d+[\\w.\\-+]*)");
    private final List<FileInfo> files = new ArrayList<>();
    private final List<String> sources = new ArrayList<>(), warnings = new ArrayList<>();
    private final List<Type> types = new ArrayList<>();
    private final Set<Link> links = new LinkedHashSet<>();
    private final Map<String,List<Type>> byName = new HashMap<>();
    private final List<List<String>> imports = new ArrayList<>();
    private final List<Reference> references = new ArrayList<>();
    private final Map<Integer,List<Integer>> arities = new HashMap<>();
    private final Set<String> versions = new TreeSet<>();
    private final SystemIndex system = new SystemIndex(files, types, links);
    private final Configuration configuration = new Configuration();
    private final DesignPatterns patterns = new DesignPatterns(types,links,files);
    private final FlowPlan flow = new FlowPlan();
    private record Reference(int from, String type, String kind, String label, int line, int method, int argc) {}

    Snapshot analyze(Path dir, boolean demo) throws IOException {
        Path root = dir.toRealPath();
        if (!Files.isDirectory(root)) throw new IOException("Wybierz katalog projektu.");
        List<Path> paths = new ArrayList<>(), configs = new ArrayList<>();
        Set<Path> modules = new HashSet<>();
        Files.walkFileTree(root, new SimpleFileVisitor<>() {
            @Override public FileVisitResult preVisitDirectory(Path path, BasicFileAttributes attrs) {
                if (!path.equals(root) && (IGNORED.contains(path.getFileName().toString()) || attrs.isOther()))
                    return FileVisitResult.SKIP_SUBTREE;
                return FileVisitResult.CONTINUE;
            }
            @Override public FileVisitResult visitFile(Path path, BasicFileAttributes attrs) {
                if (!attrs.isRegularFile()) return FileVisitResult.CONTINUE;
                String name = path.getFileName().toString();
                if (name.endsWith(".java")) paths.add(path);
                if (Configuration.accepts(name)) configs.add(path);
                if (Set.of("pom.xml","build.gradle","build.gradle.kts").contains(name)) {
                    modules.add(path.getParent());
                    try {
                        if (attrs.size() < 2_000_000) {
                            Matcher version = BOOT.matcher(Files.readString(path));
                            while (version.find()) versions.add(version.group(1));
                        }
                    } catch (IOException e) { warnings.add("Nie odczytano " + root.relativize(path)); }
                }
                return FileVisitResult.CONTINUE;
            }
            @Override public FileVisitResult visitFileFailed(Path file, IOException error) {
                warnings.add("Brak dostępu do " + root.relativize(file));
                return FileVisitResult.CONTINUE;
            }
        });
        if (paths.isEmpty()) throw new IOException("Brak plików .java w wybranym katalogu. Wybierz inny projekt.");
        Collections.sort(paths);
        Collections.sort(configs);
        for (Path path : configs) {
            var source = configuration.read(root, path, moduleName(root, path, modules), warnings);
            system.configuration(source);
        }
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) throw new IOException("Do analizy wymagany jest pełny JDK.");
        List<Source> batch = new ArrayList<>();
        try (StandardJavaFileManager fm = compiler.getStandardFileManager(null, Locale.ROOT, StandardCharsets.UTF_8)) {
            for (Path path : paths) {
                String relative = root.relativize(path).toString().replace('\\','/');
                String moduleName = moduleName(root, path, modules);
                String source;
                try {
                    source = Files.readString(path).replaceFirst("^\uFEFF","").replace("\r\n","\n").replace('\r','\n');
                } catch (IOException error) {
                    warnings.add("Nie odczytano pliku UTF-8 " + relative);
                    continue;
                }
                batch.add(new Source(path, files.size(), source));
                sources.add(source);
                files.add(new FileInfo(relative, moduleName, testPath(relative),
                        (int)source.lines().count()));
                imports.add(new ArrayList<>());
                if (batch.size() == 100) {
                    parse(compiler, fm, batch);
                    batch.clear();
                }
            }
            if (!batch.isEmpty()) parse(compiler, fm, batch);
        }
        if (files.isEmpty()) throw new IOException("Nie odczytano żadnego pliku Java w UTF-8.");
        resolveLinks();
        var network = system.build();
        Spring.patterns(types, links, files);
        patterns.detect();
        return new Snapshot(new Index(root.getFileName().toString(), demo, String.join(", ", versions),
                files, types, links, warnings, network, flow.program(), configuration.index()), sources);
    }

    static boolean testPath(String relative) {
        return relative.matches("(.*/)?(test|integrationTest|testFixtures|it)/.*");
    }

    private static String moduleName(Path root, Path path, Set<Path> modules) {
        Path module = path.getParent();
        while (!root.equals(module) && !modules.contains(module)) module = module.getParent();
        if (!root.equals(module)) return root.relativize(module).toString().replace('\\','/');
        String relative = root.relativize(path).toString().replace('\\','/');
        int src = relative.indexOf("/src/");
        return src > 0 ? relative.substring(0,src) : root.getFileName().toString();
    }

    private static final class Source extends SimpleJavaFileObject {
        final int index;
        final String text;
        Source(Path path, int index, String text) {
            super(path.toUri(), Kind.SOURCE);
            this.index = index;
            this.text = text;
        }
        @Override public CharSequence getCharContent(boolean ignore) { return text; }
    }

    private void parse(JavaCompiler compiler, StandardJavaFileManager fm, List<Source> batch) throws IOException {
        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        JavacTask task = (JavacTask) compiler.getTask(null, fm, diagnostics, List.of("-proc:none"), null, batch);
        SourcePositions positions = Trees.instance(task).getSourcePositions();
        Map<java.net.URI,Integer> ids = new HashMap<>();
        for (Source source : batch) ids.put(source.toUri(), source.index);
        for (CompilationUnitTree unit : task.parse()) {
            int id = ids.get(unit.getSourceFile().toUri());
            for (ImportTree imp : unit.getImports()) imports.get(id).add(imp.getQualifiedIdentifier().toString());
            new Reader(unit, positions, id).scan(unit, -1);
        }
        for (var d : diagnostics.getDiagnostics()) {
            if (d.getKind() == Diagnostic.Kind.ERROR && d.getSource() != null)
                warnings.add(files.get(ids.get(d.getSource().toUri())).path() + " · wiersz " + d.getLineNumber() + " · " + d.getMessage(Locale.ROOT));
        }
    }

    private class Reader extends TreeScanner<Void,Integer> {
        final CompilationUnitTree unit;
        final SourcePositions positions;
        final int file;
        final String pkg;
        Reader(CompilationUnitTree unit, SourcePositions positions, int file) {
            this.unit = unit;
            this.positions = positions;
            this.file = file;
            pkg = unit.getPackageName() == null ? "" : unit.getPackageName().toString();
        }
        int line(Tree tree) { return (int)unit.getLineMap().getLineNumber(Math.max(0,positions.getStartPosition(unit, tree))); }
        int end(Tree tree) {
            long pos = positions.getEndPosition(unit, tree);
            return pos < 1 ? line(tree) : (int)unit.getLineMap().getLineNumber(pos - 1);
        }
        void ref(int from, Tree tree, String kind, String label, int method) {
            if (tree == null) return;
            Matcher matcher = TYPE.matcher(tree.toString());
            while (matcher.find())
                references.add(new Reference(from, matcher.group(), kind, label, line(tree), method, -1));
        }
        @Override public Void visitClass(ClassTree tree, Integer outer) {
            String name = tree.getSimpleName().toString();
            if (name.isBlank()) return super.visitClass(tree,outer);
            List<String> ann = annotations(tree.getModifiers());
            String prefix = outer < 0 ? pkg : types.get(outer).qualified();
            int id = types.size();
            Type type = new Type(id, file, pkg, name, (prefix.isEmpty() ? "" : prefix + ".") + name,
                    tree.getKind().name().toLowerCase(Locale.ROOT), role(tree, ann), line(tree), end(tree), outer, ann,
                    new ArrayList<>(), new ArrayList<>(), features(tree.getModifiers(), "", line(tree)), new ArrayList<>());
            types.add(type);
            byName.computeIfAbsent(name, k -> new ArrayList<>()).add(type);
            arities.put(id, new ArrayList<>());
            if (outer >= 0) links.add(new Link(outer,id,"nested",name,line(tree),-1,-1));
            if (tree.getExtendsClause() != null) parent(type, tree.getExtendsClause(), "extends");
            for (Tree t : tree.getImplementsClause()) parent(type,t,tree.getKind() == Tree.Kind.INTERFACE ? "extends" : "implements");
            for (Tree t : tree.getPermitsClause()) ref(id,t,"permits",t.toString(),-1);
            Map<String,String> fields = new HashMap<>();
            for (Tree member : tree.getMembers()) {
                if (member instanceof VariableTree v && v.getType() != null) {
                    String field = v.getName().toString();
                    String declared = v.getType().toString();
                    type.fields().add(new Field(field, declared, line(v), field.equals("serialVersionUID") || declared.endsWith("Logger")));
                    fields.put(field,declared);
                    ref(id,v.getType(),"field",field,-1);
                    threads(type.features(),declared,line(v));
                }
            }
            for (Tree member : tree.getMembers()) {
                if (member instanceof MethodTree m) {
                    boolean constructor = m.getReturnType() == null;
                    String methodName = constructor ? name : m.getName().toString();
                    String returns = constructor ? "" : m.getReturnType().toString();
                    String params = m.getParameters().stream().map(p -> p.getType() + " " + p.getName()).collect(Collectors.joining(", "));
                    var mods = m.getModifiers();
                    String access = mods.getFlags().stream().map(Object::toString).filter(s -> Set.of("private","public","protected").contains(s)).findFirst().orElse("package");
                    int mi = type.methods().size();
                    var feats = features(mods,base(tree.getModifiers()),line(m));
                    boolean boiler = boilerplate(m,fields.keySet()) && feats.isEmpty();
                    type.methods().add(new Method(methodName, returns, params, line(m), end(m), annotations(mods), feats, boiler, access));
                    arities.get(id).add(m.getParameters().size());
                    ref(id,m.getReturnType(),"signature",methodName,mi);
                    threads(feats,returns,line(m));
                    Map<String,String> vars = new HashMap<>(fields);
                    for (VariableTree p : m.getParameters()) {
                        vars.put(p.getName().toString(),String.valueOf(p.getType()));
                        ref(id,p.getType(),constructor ? "inject" : "signature",methodName,mi);
                    }
                    Body body=new Body(type,mi,vars,feats);
                    body.scan(m.getBody(),null);
                    if(!files.get(file).test())
                        flow.read(type,mi,m,this::line,body.sites,vars,sources.get(file),(int)positions.getStartPosition(unit,m),
                                tree,(target,at)->{
                                    references.add(new Reference(id,target.equals("this")?type.qualified():target,"call","run",at,mi,0));
                                    return references.size()-1;
                                });
                } else if (member instanceof VariableTree v) {
                    new Body(type,-1,new HashMap<>(fields),type.features()).scan(v.getInitializer(),null);
                } else if (member instanceof BlockTree) {
                    new Body(type,-1,new HashMap<>(fields),type.features()).scan(member,null);
                }
            }
            patterns.collect(type,tree,this::line);
            configuration.collect(type,tree,this::line);
            if (!files.get(file).test()) system.collect(type, tree, this::line);
            return super.visitClass(tree,id);
        }
        void parent(Type type, Tree tree, String kind) {
            if (tree instanceof ParameterizedTypeTree p) {
                for (Tree arg : p.getTypeArguments()) ref(type.id(),arg,"signature",tree.toString(),-1);
                tree = p.getType();
            }
            ref(type.id(),tree,kind,tree.toString(),-1);
            threads(type.features(),tree.toString(),line(tree));
        }
        void threads(List<Feature> list, String text, int line) {
            if (text.matches(".*\\b(\\w*Executor(Service)?|Thread|ThreadPool\\w*|CompletableFuture|Callable|Runnable|ForkJoinPool|\\w*TaskScheduler|TimerTask)\\b.*"))
                list.add(new Feature("thread", text, line));
        }

        final class Body extends TreeScanner<Void,Void> {
            final Map<Tree,Integer> sites=new IdentityHashMap<>();
            final Type type;
            final int mi;
            final Map<String,String> vars;
            final List<Feature> feats;
            Body(Type type, int mi, Map<String,String> vars, List<Feature> feats) {
                this.type=type;
                this.mi=mi;
                this.vars=vars;
                this.feats=feats;
            }
            @Override public Void visitClass(ClassTree t, Void p) { return null; }
            @Override public Void visitVariable(VariableTree v, Void p) {
                if (v.getType() != null) {
                    vars.put(v.getName().toString(),v.getType().toString());
                    ref(type.id(),v.getType(),"uses",v.getName().toString(),mi);
                    threads(feats,v.getType().toString(),line(v));
                } else if (v.getInitializer() instanceof NewClassTree init)
                    vars.put(v.getName().toString(),init.getIdentifier().toString());
                return super.visitVariable(v,p);
            }
            @Override public Void visitNewClass(NewClassTree n, Void p) {
                sites.put(n,references.size());
                ref(type.id(),n.getIdentifier(),"new",n.getIdentifier().toString(),mi);
                if(sites.get(n)==references.size())sites.remove(n);
                threads(feats,n.getIdentifier().toString(),line(n));
                MethodTree task=Launches.anonymousTask(n);
                if(task!=null)scan(task.getBody(),p);
                return super.visitNewClass(n,p);
            }
            @Override public Void visitMethodInvocation(MethodInvocationTree call, Void p) {
                String receiver = "this", name;
                if (call.getMethodSelect() instanceof MemberSelectTree select) {
                    receiver = select.getExpression().toString();
                    name = select.getIdentifier().toString();
                } else name = call.getMethodSelect().toString();
                call(call, receiver, name, line(call), call.getArguments().size());
                return super.visitMethodInvocation(call,p);
            }
            @Override public Void visitMemberReference(MemberReferenceTree r, Void p) {
                call(r,r.getQualifierExpression().toString(),r.getName().toString(),line(r),-1);
                return super.visitMemberReference(r,p);
            }
            void call(Tree node, String receiver, String name, int at, int argc) {
                String key = receiver.replaceFirst("^this\\.","");
                String target = receiver.equals("this") ? type.qualified() : vars.getOrDefault(key,key);
                target = target.split("<",2)[0];
                if (target.matches("[\\w$.]+")) {
                    sites.put(node,references.size());
                    references.add(new Reference(type.id(),target,"call",name,at,mi,argc));
                }
                if (Set.of("Thread","Executors","CompletableFuture","ForkJoinPool").contains(simple(target)) ||
                        Set.of("parallelStream","startVirtualThread","ofVirtual","runAsync","supplyAsync").contains(name))
                    feats.add(new Feature("thread",key + "." + name + "()",at));
                if (name.equals("publishEvent")) {
                    String event = "";
                    if (node instanceof MethodInvocationTree invocation && argc == 1) {
                        ExpressionTree arg = invocation.getArguments().getFirst();
                        event = arg instanceof NewClassTree value ? value.getIdentifier().toString()
                                : vars.getOrDefault(arg.toString().replaceFirst("^this\\.",""),"");
                    }
                    feats.add(new Feature("event","publishEvent(" + event + ")",at));
                }
                if (name.startsWith("schedule") && target.contains("Scheduler")) feats.add(new Feature("schedule",key + "." + name + "()",at));
            }
        }
    }

    static boolean boilerplate(MethodTree m, Set<String> fields) {
        if (m.getBody() == null) return false;
        String name = m.getName().toString();
        var body = m.getBody().getStatements();
        if (name.equals("<init>"))
            return body.stream().allMatch(s -> s.toString().matches("(this\\.)?\\w+ = \\w+;|super\\(\\);"));
        if (body.size() != 1) return false;
        String code = body.getFirst().toString();
        if (Set.of("hashCode","equals","toString").contains(name))
            return code.matches("return (Objects\\.(hash|equals)|super\\." + name + ")\\(.*\\);");
        for (String f : fields) {
            String suffix = Character.toUpperCase(f.charAt(0)) + f.substring(1);
            if ((name.equals("get"+suffix) || name.equals("is"+suffix)) &&
                    (code.equals("return "+f+";") || code.equals("return this."+f+";"))) return true;
            if (name.equals("set"+suffix) && m.getParameters().size()==1 &&
                    code.equals("this."+f+" = "+m.getParameters().getFirst().getName()+";")) return true;
        }
        return false;
    }

    private Type resolve(Type from, String name) {
        List<Type> candidates = byName.get(simple(name));
        if (candidates == null) return null;
        if (name.equals(from.qualified())) return from;
        List<String> importsForFile = imports.get(from.file());
        String exact = null;
        String head = name.split("\\.",2)[0];
        for (String item : importsForFile)
            if (item.endsWith("."+head)) exact = item + name.substring(head.length());
        Type best = null;
        int score = 0;
        for (Type candidate : candidates) {
            String full = candidate.qualified();
            int rank = full.equals(name) ? 12 : exact != null ? (exact.equals(full) ? 10 : 0)
                    : full.equals(from.qualified()+"."+name) ? 9
                    : full.equals(from.pkg()+"."+name) ? 8
                    : candidate.file()==from.file() ? 7
                    : importsForFile.contains(candidate.pkg()+".*") ? 6 : 0;
            if (rank == 0) continue;
            FileInfo src = files.get(from.file()), dest = files.get(candidate.file());
            if (!src.test() && dest.test()) continue;
            if (src.module().equals(dest.module())) rank++;
            if (rank > score) { best = candidate; score = rank; }
            else if (rank == score) best = null;
        }
        return best;
    }
    private void resolveLinks() {
        for (int site=0;site<references.size();site++) {
            Reference r=references.get(site);
            Type from = types.get(r.from()), to = resolve(from,r.type());
            if (to == null) continue;
            int target = -1;
            if (r.kind().equals("call")) {
                for (int i=0; i<to.methods().size(); i++) {
                    if (to.methods().get(i).name().equals(r.label()) && (r.argc()<0 || arities.get(to.id()).get(i)==r.argc())) {
                        if (target >= 0) { target = -1; break; }
                        target = i;
                    }
                }
                if (target < 0 && to == from) continue;
            } else if (from == to) continue;
            if(r.kind().equals("call")||r.kind().equals("new"))flow.bind(site,to.id(),target);
            links.add(new Link(r.from(),to.id(),r.kind(),r.label(),r.line(),r.method(),target));
        }
    }
}
