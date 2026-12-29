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
        for (Type t:types) {
            creation(t);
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

    private void creation(Type t) {
        PatternFacts f=info(t);
        singleton(t,f);
        List<Operation> factories=new ArrayList<>();
        for (Operation op:f.methods) {
            if (op.method.returns().isEmpty()) continue;
            if (!op.isStatic && (op.name().matches("clone|copy|duplicate|deepCopy|shallowCopy")||op.copyConstructor)
                    && (op.invokes("super","clone")||op.created.contains(t.name()))
                    && (op.result().equals(t.name())||f.parents.contains(op.result())||op.result().equals("Object"))) {
                String how=op.invokes("super","clone")?"Klonowanie przez super.clone()":"Utworzenie nowego obiektu tego samego typu";
                add(t,"Prototype",op.name()+"() tworzy kopię bieżącego obiektu.",op.method.line(),
                    List.of(type(t,"Typ kopiowanego obiektu")),List.of(op.named("Operacja kopiowania")),
                    List.of(new Evidence(t.id(),op.index,op.method.line(),how,op.result())));
            }
            if (op.name().equals("build") && !op.isStatic && !op.created.isEmpty() &&
                    t.patterns().stream().noneMatch(p->p.kind().equals("Builder"))) {
                Type product=resultType(op);
                List<Evidence> setters=f.methods.stream().filter(m->m.result().equals(t.name())&&m.returned.contains("this"))
                    .map(m->m.at("Konfiguracja obiektu")).toList();
                if (product!=null && (!setters.isEmpty()||t.name().endsWith("Builder"))) {
                    List<Evidence> builder=new ArrayList<>(setters);
                    builder.add(op.at("Budowanie produktu"));
                    List<Evidence> callers=in(t).stream().filter(l->l.kind().equals("new")||l.kind().equals("call"))
                        .map(l->usage(l,"Użycie budowniczego")).toList();
                    add(t,"Builder","Metoda build() tworzy produkt po skonfigurowaniu budowniczego.",op.method.line(),
                        callers,builder,List.of(type(product,"Produkt zwracany przez build()")));
                }
            }
            if (op.abstractMethod && resultType(op)!=null) factories.add(op);
            if (t.name().endsWith("Factory") && !op.abstractMethod && !op.result().equals("void") &&
                    (op.created.contains(op.result()) || !op.created.isEmpty() && op.name().matches("(create|make|build|new).*")))
                t.patterns().add(new Finding("Metoda wytwórcza",op.name()+"() tworzy obiekt typu "+op.method.returns()+".",op.method.line()));
        }
        if (factories.isEmpty()) return;
        List<Evidence> creators=new ArrayList<>(), products=new ArrayList<>(), variants=new ArrayList<>();
        for (Operation factory:factories) {
            Type product=resultType(factory);
            List<Operation> impl=children(t).stream().flatMap(c->ops(c).stream()).filter(m->m.overrides(factory)
                && !m.abstractMethod && !m.created.isEmpty() && out(m.type).stream().anyMatch(l->l.kind().equals("new")
                && l.method()==m.index && (l.to()==product.id()||out(types.get(l.to())).stream()
                    .anyMatch(p->inheritance(p)&&p.to()==product.id())))).toList();
            if (impl.isEmpty()) continue;
            creators.add(factory.at("Deklaracja operacji tworzącej"));
            products.add(type(product,"Typ produktu"));
            List<Evidence> overrides=impl.stream().map(m->m.at("Utworzenie konkretnego produktu")).toList();
            variants.addAll(overrides);
            add(t,"Metoda wytwórcza",
                factory.name()+"() pozostawia wybór produktu implementacji.",factory.method.line(),
                overrides,List.of(factory.named("Metoda wytwórcza")),List.of(type(product,"Zwracany kontrakt")));
        }
        if (products.stream().map(Evidence::type).distinct().count()>=2 &&
                variants.stream().anyMatch(v->variants.stream().filter(o->o.type()==v.type()).count()>=2))
            add(t,"Abstract Factory","Implementacja wytwarza co najmniej dwa różne rodzaje produktów wspólnej rodziny.",
                t.line(),variants,creators,products);
    }

    private void singleton(Type t,PatternFacts f) {
        if (f.constants.size()==1) {
            Field one=f.constants.getFirst();
            add(t,"Singleton","Typ wyliczeniowy ma jedną stałą.",t.line(),List.of(type(t,"Konstrukcja ograniczona przez enum")),
                List.of(field(t,one,"Jedyna stała enum")),List.of(field(t,one,"Dostęp do stałej przez typ")));
            return;
        }
        List<Operation> constructors=f.methods.stream().filter(m->m.method.returns().isEmpty()).toList();
        if (constructors.isEmpty()||constructors.stream().anyMatch(m->!m.method.access().equals("private"))) return;
        List<Evidence> locked=constructors.stream().map(m->m.at("Prywatny konstruktor")).toList();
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
}
