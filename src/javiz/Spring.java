package javiz;

import com.sun.source.tree.*;
import java.util.*;
import java.util.regex.*;
import static javiz.Model.*;

final class Spring {
    private static final Pattern QUOTED = Pattern.compile("\"([^\"]*)\"");
    static String simple(String text) {
        return text.substring(text.lastIndexOf('.') + 1);
    }
    static List<String> annotations(ModifiersTree mods) {
        return mods.getAnnotations().stream().map(a -> simple(a.getAnnotationType().toString())).toList();
    }
    static String role(ClassTree c, List<String> annotations) {
        String parents = c.getImplementsClause().toString();
        String name = c.getSimpleName().toString();
        if (annotations.contains("SpringBootApplication")) return "application";
        if (annotations.contains("RestController") || annotations.contains("Controller")) return "controller";
        if (annotations.contains("Service")) return "service";
        if (annotations.contains("Repository") || parents.matches(".*\\b\\w*Repository\\b.*")) return "repository";
        if (annotations.contains("Entity") || annotations.contains("Document")) return "entity";
        if (annotations.contains("FeignClient") || annotations.contains("HttpExchange")) return "client";
        if (annotations.contains("Configuration") || annotations.contains("ConfigurationProperties")) return "config";
        if (annotations.contains("Mapper")) return "mapper";
        if (annotations.contains("RestControllerAdvice") || annotations.contains("ControllerAdvice")) return "advice";
        for (Tree t : c.getMembers()) {
            if (!(t instanceof MethodTree m)) continue;
            List<String> a = annotations(m.getModifiers());
            if (a.contains("Scheduled") || a.contains("Schedules")) return "scheduler";
            if (a.stream().anyMatch(x -> x.endsWith("Listener"))) return "listener";
            if (a.stream().anyMatch(x -> x.endsWith("Exchange"))) return "client";
        }
        if (name.endsWith("Client")) return "client";
        if (annotations.contains("Component")) return "component";
        if (name.matches(".*(DTO|Dto|Response|Request)$")) return "dto";
        return c.getKind().name().toLowerCase(Locale.ROOT);
    }

    static String path(AnnotationTree annotation) {
        for (ExpressionTree arg : annotation.getArguments()) {
            if (arg instanceof AssignmentTree a && !Set.of("path","value").contains(a.getVariable().toString())) continue;
            Matcher match = QUOTED.matcher(arg.toString());
            return match.find() ? match.group(1) : arg.toString();
        }
        return "";
    }
    static String base(ModifiersTree mods) {
        for (AnnotationTree a : mods.getAnnotations())
            if (simple(a.getAnnotationType().toString()).equals("RequestMapping")) return path(a);
        return "";
    }

    static List<Feature> features(ModifiersTree mods, String base, int line) {
        List<Feature> features = new ArrayList<>();
        for (AnnotationTree annotation : mods.getAnnotations()) {
            String name = simple(annotation.getAnnotationType().toString());
            String args = annotation.getArguments().toString().replace("\"", "");
            String kind = switch (name) {
                case "GetMapping","PostMapping","PutMapping","PatchMapping","DeleteMapping","RequestMapping" -> "http";
                case "GetExchange","PostExchange","PutExchange","PatchExchange","DeleteExchange","HttpExchange","FeignClient" -> "client";
                case "Scheduled","Schedules","EnableScheduling" -> "schedule";
                case "Async","EnableAsync" -> "async";
                case "EventListener","TransactionalEventListener","JmsListener","KafkaListener","RabbitListener","SqsListener" -> "event";
                case "Transactional" -> "transaction";
                case "Bean" -> "bean";
                case "Cacheable","CachePut","CacheEvict" -> "cache";
                case "ExceptionHandler" -> "exception";
                default -> "";
            };
            if (kind.isEmpty()) continue;
            String detail = "@" + name + (args.isEmpty() ? "" : " " + args);
            if (kind.equals("http")) {
                String verb = name.replace("Mapping","").toUpperCase(Locale.ROOT);
                if (verb.equals("REQUEST")) {
                    Matcher matcher = Pattern.compile("RequestMethod\\.(\\w+)").matcher(args);
                    verb = matcher.find() ? matcher.group(1) : "HTTP";
                }
                String route = ("/" + base + "/" + path(annotation)).replaceAll("/+", "/").replaceAll("(?<=.)/$", "");
                detail = verb + " " + route;
            }
            features.add(new Feature(kind, detail, line));
        }
        return features;
    }

    static void patterns(List<Type> types, Collection<Link> links) {
        Map<Integer, Set<Integer>> implementations = new HashMap<>();
        Set<Integer> withService = new HashSet<>(), withRepository = new HashSet<>();
        Map<Integer, Set<Type>> ports = new HashMap<>();
        Map<Integer, Type> webServices = new HashMap<>();
        for (Link link : links) {
            Type from = types.get(link.from()), to = types.get(link.to());
            if (link.kind().equals("implements") && from.kind().equals("class"))
                implementations.computeIfAbsent(to.id(), k -> new HashSet<>()).add(from.id());
            if (from.role().equals("controller") && to.role().equals("service")) {
                withService.add(to.id());
                if (link.kind().equals("call")) webServices.putIfAbsent(from.id(),to);
            }
            if (from.role().equals("service") && to.kind().equals("interface") &&
                    !to.role().equals("repository") && Set.of("field","inject").contains(link.kind()))
                ports.computeIfAbsent(to.id(), k -> new LinkedHashSet<>()).add(from);
            if (from.role().equals("service") && to.role().equals("repository")) withRepository.add(from.id());
        }
        for (Type type : types) {
            List<Feature> found = type.patterns();
            String name = type.name();
            Type webService = webServices.get(type.id());
            if (webService != null && type.methods().stream().flatMap(m->m.features().stream()).anyMatch(f->f.kind().equals("http")))
                found.add(new Feature("Warstwa aplikacyjna", "Kontroler HTTP deleguje operacje do serwisu " + webService.name() + ".", type.line()));
            if (withService.contains(type.id()) && withRepository.contains(type.id()))
                found.add(new Feature("Architektura warstwowa", "Kontroler korzysta z serwisu, który zależy od repozytorium.", type.line()));
            if (type.role().equals("repository"))
                found.add(new Feature("Repository", "Adnotacja @Repository lub rozszerzenie interfejsu repozytorium.", type.line()));
            if (type.annotations().contains("Builder") || type.annotations().contains("SuperBuilder"))
                found.add(new Feature("Builder", "Adnotacja generatora budowniczego Lombok.", type.line()));
            if (name.endsWith("Adapter") && links.stream().anyMatch(l -> l.from() == type.id() && l.kind().equals("implements")))
                found.add(new Feature("Adapter", "Nazwa kończy się na Adapter, klasa implementuje lokalny interfejs.", type.line()));
            if (name.endsWith("Facade") && type.fields().size() > 1)
                found.add(new Feature("Facade", "Fasada z kilkoma zależnościami rozpoznana po nazwie i polach.", type.line()));
            Set<Integer> variants = implementations.getOrDefault(type.id(), Set.of());
            for (Type consumer : ports.getOrDefault(type.id(),Set.of())) {
                Optional<Type> adapter = variants.stream().sorted().map(types::get)
                    .filter(t -> !t.pkg().equals(consumer.pkg()) &&
                        (t.name().endsWith("Adapter") || t.pkg().matches(".*\\b(adapter[s]?|infrastructure|infra)\\b.*")))
                    .findFirst();
                if (adapter.isPresent())
                    found.add(new Feature("Porty i adaptery", consumer.name() + " zależy od interfejsu " + name +
                            ", którego implementacja " + adapter.get().name() + " leży w osobnym pakiecie infrastruktury lub ma nazwę adaptera.", type.line()));
            }
            if (variants.size() > 1)
                found.add(new Feature("Strategy", "Interfejs ma " + variants.size() + " implementacje. Mogą reprezentować wymienne strategie.", type.line()));
            for (Method method : type.methods()) {
                if (method.annotations().contains("Bean") ||
                        (name.endsWith("Factory") && !method.returns().isEmpty() && !method.returns().equals("void")))
                    found.add(new Feature("Metoda wytwórcza", method.name() + "() tworzy lub dostarcza " + method.returns() + ".", method.line()));
                if (method.annotations().stream().anyMatch(a -> a.endsWith("EventListener")))
                    found.add(new Feature("Observer", method.name() + "() nasłuchuje zdarzeń Spring.", method.line()));
            }
        }
    }
}
