package javiz;

import java.nio.file.Path;
import java.util.*;
import static javiz.Model.*;

public class PatternTest {
    private static final Map<String,String> expected=Map.ofEntries(
        Map.entry("Chain of Responsibility","Rule"),
        Map.entry("Command","Save"),
        Map.entry("Iterator","Cursor"),
        Map.entry("Mediator","ChatRoom"),
        Map.entry("Memento","Notebook"),
        Map.entry("Observer","Channel"),
        Map.entry("State","Session"),
        Map.entry("Strategy","Rate"),
        Map.entry("Template Method","ImportJob"),
        Map.entry("Visitor","Paragraph"),
        Map.entry("Adapter","SmsAdapter"),
        Map.entry("Bridge","Remote"),
        Map.entry("Composite","Group"),
        Map.entry("Decorator","Framed"),
        Map.entry("Facade","ShopFacade"),
        Map.entry("Flyweight","Palette"),
        Map.entry("Proxy","Restricted"),
        Map.entry("Abstract Factory","Theme"),
        Map.entry("Factory Method","Dialog Theme"),
        Map.entry("Builder","Form"),
        Map.entry("Prototype","Address"),
        Map.entry("Singleton","Settings Registry Options")
    );

    public static void main(String[] args) throws Exception {
        Index index=new Analyzer().analyze(Path.of("pattern-catalog"),false).index();
        assert index.warnings().isEmpty();
        for (var entry:expected.entrySet()) {
            Set<String> found=new TreeSet<>();
            for (Type t:index.types()) for (Finding f:t.patterns()) {
                if (!f.kind().equals(entry.getKey())) continue;
                found.add(t.name());
                if (f.roles().isEmpty()) continue;
                assert f.roles().size()==3 : f;
                for (List<Evidence> role:f.roles()) {
                    assert !role.isEmpty() : t.name()+" / "+f;
                    for (Evidence e:role) {
                        Type part=index.types().get(e.type());
                        assert e.line()>=part.line() && e.line()<=part.end() : e;
                        if(e.method()>=0) {
                            Method m=part.methods().get(e.method());
                            assert e.line()>=m.line() && e.line()<=m.end() : e;
                        }
                    }
                }
            }
            assert found.equals(Set.of(entry.getValue().split(" "))) : entry+" wykryto "+found;
        }
        Index cinema=new Analyzer().analyze(Path.of("kino-orbita"),true).index();
        assert cinema.warnings().isEmpty();
        Set<String> kinds=new HashSet<>(expected.keySet());
        kinds.addAll(List.of("Porty i adaptery","Architektura warstwowa","Warstwa aplikacyjna","Repository"));
        for(Type t:cinema.types())for(Finding f:t.patterns())kinds.remove(f.kind());
        assert kinds.isEmpty() : "Kino Orbita, brakuje " + kinds;
        for(Type t:cinema.types())if(t.name().equals("Koszyk"))
            assert t.patterns().stream().noneMatch(f->f.kind().equals("Observer"));
        Index audit=new Analyzer().analyze(Path.of("test/fixtures/audit"),false).index();
        Map<String,String> cases=Map.of("Orders","Warstwa aplikacyjna","ReadOrders","Architektura warstwowa,Proxy",
            "Ledger","Repository","DisplayAdapter","Adapter","OrderListener","Observer","LabelCreator","Factory Method");
        for(Type t:audit.types()){
            Set<String> kindsFound=new TreeSet<>();
            for(Finding f:t.patterns())kindsFound.add(f.kind());
            Set<String> wanted=cases.containsKey(t.name())?Set.of(cases.get(t.name()).split(",")):Set.of();
            assert kindsFound.equals(wanted):t.name()+" / "+kindsFound;
        }
        Index negative=new Analyzer().analyze(Path.of("test/fixtures/patterns"),false).index();
        assert negative.warnings().isEmpty();
        for (Type t:negative.types()) assert t.patterns().isEmpty() : t.name()+t.patterns();
        Index variants=new Analyzer().analyze(Path.of("test/fixtures/pattern-variants"),false).index();
        assert variants.warnings().isEmpty();
        Map<String,String> extra=Map.of("Invoice","Memento","InvoiceBuilder","Builder","Results","Iterator",
            "Clock","Singleton","Store","Singleton","ReaderProxy","Proxy","SizeAdapter","Adapter","Clear","Command","Tag","Visitor");
        for (var entry:extra.entrySet()) {
            Type t=variants.types().stream().filter(c->c.name().equals(entry.getKey())).findFirst().orElseThrow();
            assert t.patterns().stream().anyMatch(f->f.kind().equals(entry.getValue())) : entry+" / "+t.patterns();
        }
        System.out.println("Katalog OK · "+expected.size()+" wzorców, role, źródła i przykłady negatywne");
    }
}
