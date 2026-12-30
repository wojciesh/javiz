package javiz;

import com.sun.source.tree.ClassTree;
import java.util.*;
import java.util.function.ToIntFunction;
import static javiz.Model.*;
import static javiz.PatternFacts.*;

final class DesignPatterns {
    private final List<Type> types;
    private final Collection<Link> links;
    private final List<FileInfo> files;
    private final Map<Integer,PatternFacts> facts=new HashMap<>();
    private final Map<Integer,List<Link>> incoming=new HashMap<>(), outgoing=new HashMap<>();

    DesignPatterns(List<Type> types,Collection<Link> links,List<FileInfo> files) {
        this.types=types;
        this.links=links;
        this.files=files;
    }
    void collect(Type t,ClassTree tree,ToIntFunction<com.sun.source.tree.Tree> line) {
        facts.put(t.id(),new PatternFacts(t,tree,line));
    }
    void detect() {
        for (Link l:links) {
            outgoing.computeIfAbsent(l.from(),k->new ArrayList<>()).add(l);
            if (!files.get(types.get(l.from()).file()).test() || files.get(types.get(l.to()).file()).test())
                incoming.computeIfAbsent(l.to(),k->new ArrayList<>()).add(l);
        }
        Map<String,Type> caching=new HashMap<>();
        for(Type t:types)if(t.annotations().contains("EnableCaching")&&!files.get(t.file()).test())
            caching.put(files.get(t.file()).module(),t);
        for (Type t:types) {
            framework(t,caching.get(files.get(t.file()).module()));
            creation(t);
            structure(t);
            behavior(t);
        }
        for(Type t:types)if(!specialized.contains(t.id())){
            listener(t);
            strategy(t);
        }
    }

    private PatternFacts info(Type t) { return facts.get(t.id()); }
    private List<Operation> ops(Type t) { return info(t).methods; }
    private List<Link> out(Type t) { return outgoing.getOrDefault(t.id(),List.of()); }
    private List<Link> in(Type t) { return incoming.getOrDefault(t.id(),List.of()); }
    private static boolean inheritance(Link l) { return l.kind().equals("implements")||l.kind().equals("extends"); }
    private List<Type> children(Type t) {
        return in(t).stream().filter(DesignPatterns::inheritance).map(Link::from).distinct().map(types::get).toList();
    }
    private Type resultType(Operation op) {
        return out(op.type).stream().filter(l->l.method()==op.index&&l.kind().equals("signature"))
            .map(l->types.get(l.to())).filter(t->t.name().equals(op.result())).findFirst().orElse(null);
    }
    private static Evidence type(Type t,String why) { return new Evidence(t.id(),-1,t.line(),why,""); }
    private static Evidence field(Type t,Field f,String why) { return new Evidence(t.id(),-1,f.line(),why,f.name()); }
    private Evidence usage(Link l,String why) { return new Evidence(l.from(),l.method(),l.line(),why,""); }
    private static void add(Type t,String kind,String detail,int line,
                            List<Evidence> left,List<Evidence> center,List<Evidence> right) {
        if (t.patterns().stream().anyMatch(f->f.kind().equals(kind)&&f.line()==line)) return;
        t.patterns().add(new Finding(kind,detail,line,List.of(left,center,right)));
    }

    private void framework(Type t,Type caching){
        if(t.role().equals("controller"))layers(t);
        if(caching!=null&&Set.of("service","component","repository").contains(t.role())){
            for(Operation op:ops(t))if(op.method.annotations().contains("Cacheable")&&
                    op.method.access().equals("public")&&!op.isStatic){
                add(t,"Proxy",op.name()+"() ma @Cacheable, a moduł włącza @EnableCaching. Pośrednik może powstać podczas uruchomienia Springa.",
                    op.method.line(),List.of(op.named("Operacja objęta buforowaniem")),
                    List.of(type(caching,"Konfiguracja @EnableCaching, klasa pośrednika jest generowana")),
                    List.of(op.at("Kod wykonywany przy braku wpisu w pamięci podręcznej")));
            }
        }
        if((t.name().endsWith("Facade")||t.name().startsWith("Fasada"))&&t.fields().stream().filter(f->!delegates(t,f).isEmpty()).count()>=2)
            t.patterns().add(new Finding("Facade","Fasada deleguje operacje do co najmniej dwóch zależności.",t.line()));
        if((t.name().endsWith("Adapter")||t.name().startsWith("Adapter"))&&bases(t).isEmpty()&&!info(t).parents.isEmpty()){
            List<Operation> mapped=ops(t).stream().filter(op->op.method.annotations().contains("Override")&&
                !op.params.isEmpty()&&!op.calls.isEmpty()&&!op.created.isEmpty()).toList();
            if(!mapped.isEmpty()){
                Operation op=mapped.getFirst();
                List<Evidence> inputs=out(t).stream().filter(l->l.method()==op.index&&l.kind().equals("signature")&&
                    op.params.contains(types.get(l.to()).name())).map(l->type(types.get(l.to()),"Typ tłumaczonych danych")).toList();
                String parent=info(t).parents.stream().sorted().findFirst().orElseThrow();
                add(t,"Adapter","Klasa tłumaczy dane w metodzie @Override. Kontrakt "+parent+" pochodzi spoza indeksu.",
                    t.line(),List.of(new Evidence(t.id(),-1,t.line(),"Nazwa z deklaracji typu, brak źródła kontraktu",parent)),
                    methods(mapped,"Tłumaczenie danych"),inputs);
            }
        }
    }

    private boolean repository(Type target){
        return target.role().equals("repository")||target.name().endsWith("Repository")&&children(target).stream()
            .anyMatch(c->c.role().equals("repository"));
    }

    private void layers(Type controller){
        List<Evidence> routes=new ArrayList<>(),calls=new ArrayList<>(),services=new ArrayList<>();
        for(Link l:out(controller)){
            if(!l.kind().equals("call")||l.method()<0)continue;
            Method m=controller.methods().get(l.method());
            if(m.features().stream().noneMatch(f->f.kind().equals("http")))continue;
            Type target=types.get(l.to());
            List<Type> choices=info(target).abstractType?children(target):List.of(target);
            for(Type service:choices){
                if(!service.role().equals("service"))continue;
                for(Operation op:ops(service)){
                    if(!op.name().equals(l.label())||l.target()>=0&&!op.overrides(ops(target).get(l.target())))continue;
                    routes.add(ops(controller).get(l.method()).at("Obsługa żądania HTTP"));
                    calls.add(usage(l,"Delegowanie do "+target.name()+"."+l.label()+"()"));
                    services.add(op.at("Realizacja w serwisie"));
                    List<Evidence> repositories=out(service).stream().filter(r->Set.of("field","inject","call").contains(r.kind()))
                        .map(r->types.get(r.to())).distinct().filter(this::repository)
                        .map(r->type(r,"Repozytorium serwisu")).toList();
                    if(!repositories.isEmpty())add(service,"Architektura warstwowa","Kontroler korzysta z serwisu, który zależy od repozytorium.",
                        service.line(),List.of(usage(l,"Wywołanie serwisu")),List.of(op.at("Operacja serwisu")),repositories);
                }
            }
        }
        if(!services.isEmpty())add(controller,"Warstwa aplikacyjna","Kontroler HTTP wywołuje operacje serwisu bezpośrednio lub przez kontrakt.",
            controller.line(),routes,calls,services);
    }

    private void strategy(Type t){
        if(!info(t).abstractType||t.name().matches(".*(Observer|Listener|Factory|State|Command)")||
                ops(t).stream().noneMatch(op->op.abstractMethod))return;
        Set<Type> candidates=new LinkedHashSet<>(children(t));
        for(Type child:new ArrayList<>(candidates))if(info(child).abstractType)candidates.addAll(children(child));
        List<Type> choices=candidates.stream().filter(c->!info(c).abstractType&&c.kind().equals("class")
            &&!c.name().matches("^(DemoOffline|Offline|Mock|Stub|Fake|NoOp).*")
            &&ops(c).stream().anyMatch(m->ops(t).stream().anyMatch(m::overrides)||
                bases(c).stream().anyMatch(b->ops(b).stream().anyMatch(m::overrides)))).toList();
        if(choices.size()<2||choices.size()==2&&choices.stream().anyMatch(c->c.name().startsWith("Demo")))return;
        List<Link> clients=in(t).stream().filter(l->l.from()!=t.id()&&Set.of("field","inject","call").contains(l.kind())).toList();
        if(clients.isEmpty())return;
        boolean direct=choices.stream().allMatch(c->bases(c).contains(t));
        String why="Klient korzysta ze wspólnego kontraktu. Wykryto "+choices.size()+" wymiennych implementacji.";
        List<Evidence> impl=new ArrayList<>();
        for(Type c:choices)for(Operation op:ops(c))
            if(!op.abstractMethod&&(ops(t).stream().anyMatch(op::overrides)||!direct&&bases(c).stream().anyMatch(b->ops(b).stream().anyMatch(op::overrides))))
                impl.add(op.at("Metoda implementacji"));
        if(impl.stream().map(Evidence::type).distinct().count()<2)return;
        add(t,"Strategy",why,t.line(),clients.stream().map(l->usage(l,"Użycie strategii")).toList(),
            methods(ops(t).stream().filter(m->m.abstractMethod).toList(),"Operacja kontraktu"),impl);
    }

    private void creation(Type t) {
        PatternFacts f=info(t);
        singleton(t,f);
        List<Operation> factories=new ArrayList<>();
        for (Operation op:f.methods) {
            if (op.method.returns().isEmpty()) continue;
            if (!op.isStatic && (op.name().matches("clone|copy|duplicate|deepCopy|shallowCopy|skopiuj")||op.copyConstructor)
                    && (op.invokes("super","clone")||op.created.contains(t.name()))
                    && (op.result().equals(t.name())||f.parents.contains(op.result())||op.result().equals("Object"))) {
                String how=op.invokes("super","clone")?"Klonowanie przez super.clone()":"Utworzenie nowego obiektu tego samego typu";
                add(t,"Prototype",op.name()+"() tworzy kopię bieżącego obiektu.",op.method.line(),
                    List.of(type(t,"Typ kopiowanego obiektu")),List.of(op.named("Operacja kopiowania")),
                    List.of(new Evidence(t.id(),op.index,op.method.line(),how,op.result())));
            }
            if (op.name().matches("build|zbuduj|getResult|getProduct") && !op.isStatic && !op.abstractMethod &&
                    t.patterns().stream().noneMatch(p->p.kind().equals("Builder"))) {
                Type product=resultType(op);
                boolean builderName=t.name().endsWith("Builder")||f.parents.stream().anyMatch(p->p.endsWith("Builder"));
                List<Evidence> setters=f.methods.stream().filter(m->m.result().equals(t.name())&&m.returned.contains("this")||
                    builderName&&!m.params.isEmpty()&&m.name().matches("(set|with|add)[A-Z].*"))
                    .map(m->m.at("Konfiguracja obiektu")).toList();
                boolean stored=t.fields().stream().anyMatch(a->op.returned.contains(a.name())&&raw(a.type()).equals(op.result()));
                if (product!=null && (!op.created.isEmpty()||stored) && (!setters.isEmpty()||builderName)) {
                    List<Evidence> builder=new ArrayList<>(setters);
                    builder.add(op.at("Budowanie produktu"));
                    List<Evidence> callers=in(t).stream().filter(l->l.kind().equals("new")||l.kind().equals("call"))
                        .map(l->usage(l,"Użycie budowniczego")).toList();
                    add(t,"Builder",op.name()+"() dostarcza produkt po skonfigurowaniu budowniczego.",op.method.line(),
                        callers,builder,List.of(type(product,"Produkt zwracany przez "+op.name()+"()")));
                }
            }
            if(!op.abstractMethod||op.result().equals("void")||op.method.annotations().contains("Bean"))continue;
            Type product=resultType(op);
            boolean named=op.name().matches("(create|make|build|new)([A-Z].*)?")&&t.name().matches(".*(Factory|Creator)");
            if(product!=null&&(info(product).abstractType||named))factories.add(op);
            if(product==null&&named){
                List<Operation> providers=children(t).stream().flatMap(c->ops(c).stream())
                    .filter(m->m.overrides(op)&&!m.products.isEmpty()).toList();
                if(providers.size()<2)continue;
                add(t,"Factory Method",op.name()+"() pozostawia wybór produktu implementacjom. Typ wyniku pochodzi spoza indeksu.",
                    op.method.line(),methods(providers,"Utworzenie i zwrot produktu"),List.of(op.named("Metoda wytwórcza")),
                    providers.stream().map(m->new Evidence(m.type.id(),m.index,m.method.line(),"Produkt widoczny w ciele metody",
                        String.join(", ",new TreeSet<>(m.products)))).toList());
                specialized.add(t.id());
            }
        }
        if (factories.isEmpty()) return;
        List<Evidence> creators=new ArrayList<>(), products=new ArrayList<>(), variants=new ArrayList<>();
        for (Operation factory:factories) {
            Type product=resultType(factory);
            List<Operation> impl=children(t).stream().flatMap(c->ops(c).stream()).filter(m->m.overrides(factory)
                && !m.abstractMethod && !m.products.isEmpty() && out(m.type).stream().anyMatch(l->l.kind().equals("new")
                && l.method()==m.index && m.products.contains(types.get(l.to()).name()) && (l.to()==product.id()||out(types.get(l.to())).stream()
                    .anyMatch(p->inheritance(p)&&p.to()==product.id())))).toList();
            if (impl.isEmpty()) continue;
            creators.add(factory.at("Deklaracja operacji tworzącej"));
            products.add(type(product,"Typ produktu"));
            List<Evidence> overrides=impl.stream().map(m->m.at("Utworzenie konkretnego produktu")).toList();
            variants.addAll(overrides);
            add(t,"Factory Method",
                factory.name()+"() pozostawia wybór produktu implementacji.",factory.method.line(),
                overrides,List.of(factory.named("Metoda wytwórcza")),List.of(type(product,"Zwracany kontrakt")));
        }
        if (products.stream().map(Evidence::type).distinct().count()>=2 &&
                variants.stream().anyMatch(v->variants.stream().filter(o->o.type()==v.type()).count()>=2)) {
            add(t,"Abstract Factory","Implementacja wytwarza co najmniej dwa różne rodzaje produktów wspólnej rodziny.",
                t.line(),variants,creators,products);
            specialized.add(t.id());
        }
    }

    private void singleton(Type t,PatternFacts f) {
        if (f.constants.size()==1 && f.constants.getFirst().name().matches("(?i)instance|singleton|instancja")) {
            Field one=f.constants.getFirst();
            add(t,"Singleton","Typ wyliczeniowy udostępnia pojedynczą instancję przez "+one.name()+".",t.line(),List.of(type(t,"Konstrukcja ograniczona przez enum")),
                List.of(field(t,one,"Jedyna stała enum")),List.of(field(t,one,"Dostęp do stałej przez typ")));
            return;
        }
        List<Operation> constructors=f.methods.stream().filter(m->m.method.returns().isEmpty()).toList();
        if (constructors.isEmpty()||constructors.stream().anyMatch(m->!m.method.access().equals("private"))) return;
        List<Evidence> locked=constructors.stream().map(m->m.at("Prywatny konstruktor")).toList();
        if (f.publicInstances.size()==1) {
            Field one=f.publicInstances.getFirst();
            add(t,"Singleton","Prywatna konstrukcja i publiczna stała typu "+t.name()+".",one.line(),locked,
                List.of(field(t,one,"Wspólna instancja")),List.of(field(t,one,"Dostęp do stałej przez typ")));
            return;
        }
        for (Operation op:f.methods) {
            if (!op.isStatic||!op.result().equals(t.name())||op.method.access().equals("private")) continue;
            List<Type> holders=new ArrayList<>(List.of(t));
            out(t).stream().filter(l->l.kind().equals("nested")).map(l->types.get(l.to())).forEach(holders::add);
            for (Type holder:holders) for (Field instance:info(holder).shared) {
                if (!raw(instance.type()).equals(t.name())) continue;
                String name=holder.name()+"."+instance.name();
                if (!op.returned.contains(name)&&!(t==holder&&op.returned.contains(instance.name()))) continue;
                add(t,"Singleton","Prywatna konstrukcja i statyczny dostęp do wspólnej instancji.",op.method.line(),
                    locked,List.of(field(holder,instance,"Statyczne pole instancji")),List.of(op.named("Dostęp do instancji")));
                return;
            }
        }
    }

    private List<Type> bases(Type t) {
        return out(t).stream().filter(DesignPatterns::inheritance).map(l->types.get(l.to())).toList();
    }
    private List<Type> fieldTypes(Type t,Field field) {
        return out(t).stream().filter(l->l.kind().equals("field")&&l.label().equals(field.name()))
            .map(Link::to).distinct().map(types::get).toList();
    }
    private Type target(Type t,Field f) {
        return fieldTypes(t,f).stream().filter(d->d.name().equals(raw(f.type()))).findFirst().orElse(null);
    }
    private List<Operation> delegates(Type t,Field f) {
        return ops(t).stream().filter(op->op.calls.stream().anyMatch(c->c.receiver().equals(f.name()))).toList();
    }
    private static List<Evidence> methods(List<Operation> methods,String why) {
        return methods.stream().map(m->m.at(why)).toList();
    }
    private static List<Evidence> declarations(List<Type> types,String why) {
        return types.stream().map(t->type(t,why)).toList();
    }
    private static boolean many(Field f) {
        return raw(f.type()).matches("(?:\\w*List|Set|\\w*Set|Collection|Iterable|Queue|Deque)")||f.type().endsWith("[]");
    }
    private static boolean chainField(Type t,Field f) {
        return f.name().matches("(?i).*(next|nastepna|successor|chain|following).*") ||
            t.methods().stream().anyMatch(m->m.name().matches("(?i)(setNext|next|linkWith|setSuccessor)"));
    }
    private final Set<Integer> specialized=new HashSet<>();

    private void structure(Type t) {
        List<Type> parents=bases(t);
        for (Field f:t.fields()) {
            List<Operation> uses=delegates(t,f);
            if (raw(f.type()).endsWith("Map")) flyweight(t,f,uses);
            if (many(f)) {
                for (Type parent:parents) {
                    if (!fieldTypes(t,f).contains(parent)) continue;
                    List<Type> leaves=children(parent).stream().filter(c->c!=t&&!info(c).abstractType &&
                        c.fields().stream().noneMatch(a->many(a)&&fieldTypes(c,a).contains(parent))).toList();
                    List<Operation> same=ops(t).stream().filter(m->ops(parent).stream().anyMatch(m::overrides)).toList();
                    if (leaves.isEmpty()||same.isEmpty()) continue;
                    add(t,"Composite","Kontener i liście realizują wspólny kontrakt. Pole "+f.name()+" zawiera elementy tego kontraktu.",
                        f.line(),methods(same,"Operacja kontenera"),List.of(type(parent,"Wspólny typ elementu")),
                        declarations(leaves,"Element bez kolekcji dzieci"));
                    specialized.add(parent.id());
                }
                continue;
            }
            Type dependency=target(t,f);
            if (dependency==null||uses.isEmpty()) continue;
            Type contract=parents.stream().filter(p->p==dependency||bases(dependency).contains(p)).findFirst().orElse(null);
            if ((t.name().endsWith("Adapter")||t.name().startsWith("Adapter")) && contract==null && !parents.isEmpty() &&
                    t.patterns().stream().noneMatch(p->p.kind().equals("Adapter"))) {
                List<Operation> translated=uses.stream().filter(m->parents.stream().anyMatch(p->ops(p).stream().anyMatch(m::overrides))).toList();
                if (!translated.isEmpty()) add(t,"Adapter","Podklasa przekłada odziedziczoną operację na wywołanie przez pole "+f.name()+".",
                    f.line(),declarations(parents,"Dostosowywany kontrakt"),methods(translated,"Przekład operacji"),
                    List.of(type(dependency,"Dostosowywana zależność")));
            }
            if (contract!=null && !chainField(t,f)) {
                List<Operation> forwarded=uses.stream().filter(m->m.invokes(f.name(),m.name()) &&
                    ops(contract).stream().anyMatch(m::overrides)).toList();
                if (forwarded.isEmpty()) continue;
                boolean proxy=t.name().endsWith("Proxy")||!t.name().endsWith("Decorator")&&
                    forwarded.stream().anyMatch(m->m.assigned.contains(f.name())||m.guarded&&
                        m.calls.stream().filter(c->c.receiver().equals(f.name())&&c.name().equals(m.name())).count()==1);
                List<Type> targets=contract!=dependency?List.of(dependency):children(dependency).stream().filter(c->c!=t&&!info(c).abstractType&&
                    c.fields().stream().noneMatch(a->raw(a.type()).equals(dependency.name()))).toList();
                List<Evidence> wrapped=targets.isEmpty()?List.of(field(t,f,"Pole obiektu docelowego")):
                    declarations(targets,"Możliwa implementacja obiektu docelowego");
                add(t,proxy?"Proxy":"Decorator",proxy?
                    "Pośrednik kontroluje dostęp i przekazuje operację przez pole "+f.name()+".":
                    "Klasa opakowuje obiekt tego samego kontraktu i deleguje do niego operację.",
                    f.line(),List.of(type(contract,"Wspólny kontrakt")),methods(forwarded,"Przekazanie do "+f.name()),wrapped);
                specialized.add(contract.id());
            } else if (info(dependency).abstractType && !children(dependency).isEmpty() && !children(t).isEmpty()
                    && contract==null) {
                List<Type> refinements=children(t).stream().filter(c->!info(c).abstractType).toList();
                if (refinements.isEmpty()||(!info(t).abstractType&&refinements.size()<2&&children(dependency).size()<2)) continue;
                List<Evidence> implementations=new ArrayList<>(List.of(type(dependency,"Kontrakt wykonawcy")));
                implementations.addAll(declarations(children(dependency),"Wariant wykonawcy"));
                add(t,"Bridge","Hierarchia abstrakcji deleguje przez pole "+f.name()+" do niezależnej hierarchii implementacji.",
                    f.line(),declarations(refinements,"Wariant abstrakcji"),methods(uses,"Delegowanie do wykonawcy"),implementations);
                specialized.add(dependency.id());
            }
        }
    }

    private void flyweight(Type t,Field pool,List<Operation> uses) {
        for (Operation op:uses) {
            Type value=resultType(op);
            if (value==null||!fieldTypes(t,pool).contains(value)) continue;
            String name=pool.name();
            boolean reuse=op.invokes(name,"computeIfAbsent")||op.invokes(name,"get")&&
                (op.invokes(name,"put")||op.invokes(name,"putIfAbsent"));
            if (reuse && (op.created.contains(value.name())||t.name().contains("Flyweight"))) {
                add(t,"Flyweight",op.name()+"() współdzieli obiekty typu "+value.name()+" pod kluczem w puli "+name+".",
                    op.method.line(),List.of(field(t,pool,"Pula obiektów")),List.of(op.named("Wyszukanie lub utworzenie obiektu")),
                    List.of(type(value,"Współdzielony obiekt")));
            }
        }
    }

    private void behavior(Type t) {
        chain(t);
        command(t);
        iterator(t);
        mediator(t);
        memento(t);
        observer(t);
        state(t);
        template(t);
        visitor(t);
    }

    private void chain(Type t) {
        for (Field f:t.fields()) {
            Type link=raw(f.type()).equals(t.name())?t:target(t,f);
            if (link==null||!(link==t||bases(t).contains(link))||!chainField(t,f)) continue;
            List<Operation> pass=ops(t).stream().filter(m->m.calls.stream().anyMatch(c->c.receiver().equals(f.name())
                && (c.name().equals(m.name())||c.name().matches("handle|process|check|filter|doFilter")))).toList();
            if (pass.isEmpty()) continue;
            List<Type> handlers=children(link).stream().filter(h->h!=t).toList();
            List<Evidence> successors=handlers.isEmpty()?List.of(field(t,f,"Odwołanie do następnego ogniwa")):
                declarations(handlers,"Możliwe ogniwo w łańcuchu");
            add(t,"Chain of Responsibility","Ogniwo przekazuje żądanie przez pole "+f.name()+" do kolejnego obiektu wspólnego typu.",
                f.line(),List.of(type(link,"Wspólny typ obsługi")),methods(pass,"Przekazanie do następnego ogniwa"),successors);
            specialized.add(link.id());
        }
    }

    private void command(Type t) {
        for (Type contract:bases(t)) for (Operation action:ops(t)) {
            if (!action.name().matches("execute|wykonaj|run|perform|invoke|apply|undo")||action.abstractMethod||
                ops(contract).stream().noneMatch(action::overrides)) continue;
            boolean named=contract.name().endsWith("Command")||t.name().endsWith("Command");
            // Samo execute(callback) to również popularna sygnatura usług i strategii.
            if (!named && (!action.params.isEmpty() || !action.result().equals("void") || contract.name().endsWith("Strategy") ||
                t.patterns().stream().anyMatch(p->p.kind().equals("Decorator")||p.kind().equals("Proxy")))) continue;
            List<Evidence> recipients=new ArrayList<>();
            for (Type owner:List.of(t,contract)) for (Field f:owner.fields()) {
                Type receiver=target(owner,f);
                if (receiver==null||receiver==contract||info(receiver).abstractType&&receiver.name().endsWith("Command")) continue;
                for (Call c:action.calls) if(c.receiver().equals(f.name())) {
                    Operation handler=ops(receiver).stream().filter(m->m.name().equals(c.name())).findFirst().orElse(null);
                    if (handler!=null) recipients.add(handler.at("Operacja odbiorcy polecenia"));
                }
            }
            if (recipients.isEmpty()) continue;
            List<Evidence> invokers=new ArrayList<>();
            for (Type key:List.of(contract,t)) for(Link l:in(key)) {
                if (l.kind().equals("call")&&l.label().equals(action.name())&&l.from()!=t.id())
                    invokers.add(usage(l,"Zlecenie wykonania polecenia"));
            }
            if (invokers.isEmpty()&&!named) continue;
            add(t,"Command",action.name()+"() przekłada polecenie na operację odbiorcy.",action.method.line(),
                invokers,List.of(action.at("Wykonanie polecenia")),recipients);
            specialized.add(contract.id());
            break;
        }
    }

    private void iterator(Type t) {
        if (info(t).abstractType) return;
        List<Operation> advance=ops(t).stream().filter(m->m.name().matches("next|getNext")&&m.params.isEmpty()).toList();
        List<Operation> check=ops(t).stream().filter(m->m.name().equals("hasNext")&&m.params.isEmpty()).toList();
        if (advance.isEmpty()||check.isEmpty()) return;
        List<Evidence> creators=new ArrayList<>();
        for (Link l:in(t)) if (l.kind().equals("new")&&l.method()>=0) {
            Operation op=ops(types.get(l.from())).get(l.method());
            if (op.name().toLowerCase(Locale.ROOT).contains("iterator")||op.result().endsWith("Iterator")||op.result().equals(t.name()))
                creators.add(usage(l,"Utworzenie iteratora kolekcji"));
        }
        if (creators.isEmpty()&&info(t).parents.stream().noneMatch(p->p.endsWith("Iterator"))) return;
        if (creators.isEmpty()&&t.outer()>=0) creators.add(type(types.get(t.outer()),"Klasa zawierająca iterator"));
        add(t,"Iterator","Obiekt udostępnia hasNext() i "+advance.getFirst().name()+"() do przejścia po elementach.",
            advance.getFirst().method.line(),creators,methods(check,"Sprawdzenie kolejnego elementu"),methods(advance,"Pobranie elementu i przesunięcie pozycji"));
    }

    private void mediator(Type t) {
        List<Evidence> participants=new ArrayList<>(), coordination=new ArrayList<>(), recipients=new ArrayList<>();
        Set<Integer> peers=new HashSet<>();
        List<Type> ports=new ArrayList<>(bases(t));
        ports.add(t);
        for (Field f:t.fields()) {
            Type peer=target(t,f);
            if(peer==null||ports.contains(peer))continue;
            List<Operation> sends=delegates(t,f);
            if (sends.isEmpty()) continue;
            peers.add(peer.id());
            coordination.addAll(methods(sends,"Przekazanie informacji do "+peer.name()));
            recipients.add(type(peer,"Uczestnik wywoływany przez mediatora"));
            for (Type port:ports) for (Link l:in(port)) {
                if (l.kind().equals("call") && (l.from()==peer.id()||bases(types.get(l.from())).contains(peer)))
                    participants.add(usage(l,"Powiadomienie mediatora"));
            }
        }
        if(peers.size()<2||participants.isEmpty())return;
        if (!t.name().matches(".*(Mediator|Coordinator|Koordynator|Hub).*")&&ports.stream().noneMatch(p->p.name().endsWith("Mediator"))
                &&participants.stream().map(Evidence::type).distinct().count()<2) return;
        add(t,"Mediator","Uczestnicy zgłaszają zdarzenia do obiektu, który koordynuje komunikację z innymi uczestnikami.",
            t.line(),participants,coordination,recipients);
    }

    private void memento(Type t) {
        for (Operation save:ops(t)) {
            if (!save.name().matches("(?i)(save|zapiszStan|snapshot|checkpoint|backup|createMemento|createSnapshot|getState|saveState|saveToMemento).*")) continue;
            Type snapshot=resultType(save);
            if (snapshot==null||!save.created.contains(snapshot.name())) continue;
            // Migawka może sama przechowywać referencję do obiektu, który odtwarza.
            for (Field owner:snapshot.fields()) if (target(snapshot,owner)==t) {
                for (Operation restore:delegates(snapshot,owner)) {
                    if (!restore.name().matches("restore|restoreState|undo|rollback")) continue;
                    add(t,"Memento","Migawka "+snapshot.name()+" przywraca stan obiektu przez "+restore.name()+"().",
                        save.method.line(),List.of(save.named("Zapis stanu")),List.of(type(snapshot,"Typ migawki")),
                        List.of(restore.named("Odtworzenie przez migawkę")));
                }
            }
            for (Operation restore:ops(t)) {
                if (!restore.name().matches("(?i)(restore|przywrocStan|recover|rollback|undo|setState|loadState|revert).*")||
                    !restore.params.contains(snapshot.name()))continue;
                add(t,"Memento","Metody "+save.name()+"() i "+restore.name()+"() zapisują i przywracają stan przez "+snapshot.name()+".",
                    save.method.line(),List.of(save.named("Zapis stanu")),List.of(type(snapshot,"Typ migawki")),
                    List.of(restore.named("Odtworzenie stanu")));
                break;
            }
        }
    }

    private void listener(Type t){
        if(t.kind().equals("interface")&&t.name().matches(".*(Listener|Observer)")){
            List<Operation> callbacks=ops(t).stream().filter(op->op.result().equals("void")).toList();
            List<Evidence> sources=in(t).stream().filter(l->l.kind().equals("call")&&callbacks.stream()
                .anyMatch(m->m.name().equals(l.label()))).map(l->usage(l,"Powiadomienie odbiorcy")).toList();
            List<Evidence> handlers=children(t).stream().flatMap(c->ops(c).stream()).filter(m->callbacks.stream().anyMatch(m::overrides))
                .map(m->m.at("Reakcja na powiadomienie")).toList();
            if(!sources.isEmpty()&&!handlers.isEmpty())add(t,"Observer","Nadawca przekazuje powiadomienie przez kontrakt odbiorcy. Indeks zawiera jego implementację.",
                t.line(),sources,callbacks.stream().map(op->op.named("Sygnał odbiorcy")).toList(),handlers);
        }
    }
    private void observer(Type t) {
        for (Field f:t.fields()) {
            if (!many(f)||bases(t).stream().anyMatch(p->fieldTypes(t,f).contains(p)))continue;
            boolean registration=ops(t).stream().anyMatch(m->m.invokes(f.name(),"add")||m.invokes(f.name(),"addIfAbsent"));
            if(!registration)continue;
            for (Type listener:fieldTypes(t,f)) {
                for (Operation callback:ops(listener)) {
                    if (!callback.name().matches("(on|po)[A-Z].*|update|accept|changed|receive|handle|notify")) continue;
                    List<Operation> sends=ops(t).stream().filter(op->op.calls.stream().anyMatch(c->c.name().equals(callback.name())
                        && !c.receiver().equals("this")) && (op.invokes(f.name(),"forEach") || op.iterated.contains(f.name()))).toList();
                    if (sends.isEmpty()) continue;
                    List<Evidence> payload=new ArrayList<>();
                    for (Link l:out(listener)) if(l.kind().equals("signature")&&l.method()==callback.index&&
                        callback.params.contains(types.get(l.to()).name())) payload.add(type(types.get(l.to()),"Argument powiadomienia"));
                    if(payload.isEmpty())payload.add(callback.named("Sygnał przekazywany przez wywołanie"));
                    List<Evidence> receivers=new ArrayList<>(List.of(callback.at("Obsługa powiadomienia")));
                    for(Type child:children(listener)) for(Operation m:ops(child)) if(m.overrides(callback))
                        receivers.add(m.at("Reakcja obserwatora"));
                    add(t,"Observer","Nadawca rejestruje odbiorców w "+f.name()+" i wywołuje "+callback.name()+"() podczas iteracji.",
                        f.line(),methods(sends,"Rozesłanie powiadomienia"),payload,receivers);
                    specialized.add(listener.id());
                }
            }
        }
    }

    private void state(Type t) {
        for (Field f:t.fields()) {
            Type contract=target(t,f);
            if(contract==null||!info(contract).abstractType)continue;
            List<Type> choices=children(contract).stream().filter(c->!info(c).abstractType).toList();
            if(choices.size()<2)continue;
            List<Operation> requests=delegates(t,f);
            if(requests.isEmpty())continue;
            List<Operation> changes=ops(t).stream().filter(m->!m.method.returns().isEmpty()&&m.assigned.contains(f.name())).toList();
            boolean switches=changes.stream().anyMatch(m->m.name().matches("(?i).*(state|zmienStan|transition|phase|stage|changeTo|switchTo).*")
                ||choices.stream().anyMatch(c->m.created.contains(c.name())));
            boolean fromState=choices.stream().flatMap(c->ops(c).stream()).anyMatch(m->m.calls.stream().anyMatch(c->
                changes.stream().anyMatch(change->change.name().equals(c.name()))));
            if (changes.isEmpty()||!switches&&!fromState&&!contract.name().endsWith("State")) continue;
            List<Evidence> context=new ArrayList<>(methods(requests,"Delegowanie do bieżącego stanu"));
            context.addAll(methods(changes,"Zmiana aktywnego stanu"));
            List<Evidence> variants=new ArrayList<>();
            for(Type c:choices)for(Operation op:ops(c))if(ops(contract).stream().anyMatch(op::overrides))
                variants.add(op.at("Zachowanie zależne od stanu"));
            add(t,"State","Kontekst przekazuje operacje do "+f.name()+" i zmienia ten obiekt w trakcie działania.",
                f.line(),context,List.of(type(contract,"Kontrakt stanu")),variants);
            specialized.add(contract.id());
        }
    }

    private void template(Type t) {
        if (!info(t).abstractType||children(t).isEmpty())return;
        for(Operation plan:ops(t)) {
            if (plan.abstractMethod||plan.isStatic||plan.method.returns().isEmpty()||plan.calls.size()<2&&!plan.guarded) continue;
            List<Evidence> hooks=new ArrayList<>(), overrides=new ArrayList<>();
            for(Operation hook:ops(t)) {
                if(!hook.abstractMethod||!plan.invokes("this",hook.name()))continue;
                hooks.add(hook.named("Krok wymagany przez szablon"));
                for(Type child:children(t))for(Operation m:ops(child))
                    if(!m.abstractMethod&&m.overrides(hook))overrides.add(m.at("Własna realizacja kroku "+hook.name()+"()"));
            }
            if(!overrides.isEmpty())add(t,"Template Method",plan.name()+"() ustala przebieg i wywołuje kroki zdefiniowane przez podklasy.",
                plan.method.line(),List.of(plan.named("Szkielet algorytmu")),hooks,overrides);
        }
    }

    private void visitor(Type t) {
        for(Operation accept:ops(t)) {
            if (!Set.of("accept","przyjmij").contains(accept.name())||accept.params.isEmpty())continue;
            for (Link l:out(t)) {
                if(l.method()!=accept.index||!l.kind().equals("call")||!(l.label().startsWith("visit")||l.label().startsWith("odwiedz")))continue;
                Type visitor=types.get(l.to());
                if(!accept.params.contains(visitor.name())||accept.calls.stream().noneMatch(c->c.name().equals(l.label())&&c.passesThis()))continue;
                List<Operation> visits=ops(visitor).stream().filter(m->m.name().equals(l.label())&&m.params.contains(t.name())).toList();
                if(visits.isEmpty())continue;
                List<Operation> concrete=new ArrayList<>();
                for(Type child:children(visitor))for(Operation m:ops(child))
                    if(m.name().equals(l.label())&&m.params.contains(t.name())&&!m.abstractMethod)concrete.add(m);
                if (concrete.isEmpty()) concrete.addAll(visits.stream().filter(m->!m.abstractMethod).toList());
                add(t,"Visitor","Element przekazuje siebie do "+visitor.name()+"."+l.label()+"(this). Typ elementu wybiera przeciążenie.",
                    l.line(),List.of(usage(l,"Przekazanie bieżącego elementu")),methods(visits,"Wizyta dla typu "+t.name()),
                    methods(concrete,"Implementacja wizyty"));
                specialized.add(visitor.id());
            }
        }
    }
}
