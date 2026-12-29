package javiz;

import java.nio.file.*;
import java.util.*;
import java.util.stream.Collectors;
import static javiz.Model.*;

public class Inspect {
    public static void main(String[] args) throws Exception {
        long start = System.nanoTime();
        Index index = new Analyzer().analyze(Path.of(args[0]),false).index();
        System.out.printf(Locale.ROOT, "%s · Boot %s · %d files · %d types · %d links · %d warnings · %.2fs%n",
                index.name(), index.boot(), index.files().size(), index.types().size(), index.links().size(),
                index.warnings().size(), (System.nanoTime()-start) / 1e9);
        System.out.println(index.types().stream().collect(Collectors.groupingBy(Type::role,Collectors.counting())));
        System.out.println(index.links().stream().collect(Collectors.groupingBy(Link::kind,Collectors.counting())));
        System.out.println(index.types().stream().flatMap(t -> t.patterns().stream()).collect(Collectors.groupingBy(Finding::kind,Collectors.counting())));
        System.out.println(index.types().stream().flatMap(t -> t.methods().stream()).flatMap(m -> m.features().stream()).collect(Collectors.groupingBy(Feature::kind,Collectors.counting())));
        System.out.println("Index " + Model.json(index).length() + " chars");
    }
}
