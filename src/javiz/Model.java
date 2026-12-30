package javiz;

import java.lang.reflect.RecordComponent;
import java.util.*;

final class Model {
    record FileInfo(String path, String module, boolean test, int lines) {}
    record Feature(String kind, String detail, int line) {}
    record Evidence(int type, int method, int line, String why, String label) {}
    record Finding(String kind, String detail, int line, List<List<Evidence>> roles) {
        Finding(String kind, String detail, int line) { this(kind,detail,line,List.of()); }
    }
    record Field(String name, String type, int line, boolean boiler) {}
    record Method(String name, String returns, String params, int line, int end,
                  List<String> annotations, List<Feature> features, boolean boiler, String access) {}
    record Type(int id, int file, String pkg, String name, String qualified, String kind, String role,
                int line, int end, int outer, List<String> annotations,
                List<Field> fields, List<Method> methods, List<Feature> features, List<Finding> patterns) {}
    record Link(int from, int to, String kind, String label, int line, int method, int target) {}
    record Index(String name, boolean demo, String boot, List<FileInfo> files,
                 List<Type> types, Collection<Link> links, List<String> warnings, SystemIndex.Network network,
                 FlowPlan.Program program, Configuration.Index configuration) {}
    record Snapshot(Index index, List<String> sources) {}

    static String json(Object object) {
        StringBuilder buffer = new StringBuilder();
        append(buffer, object);
        return buffer.toString();
    }

    private static void append(StringBuilder out, Object value) {
        switch (value) {
            case null -> out.append("null");
            case Boolean b -> out.append(b);
            case Number n -> out.append(n);
            case String str -> {
                out.append('"');
                for (int i = 0; i < str.length(); i++) {
                    char c = str.charAt(i);
                    switch (c) {
                        case '"' -> out.append("\\\"");
                        case '\\' -> out.append("\\\\");
                        case '\n' -> out.append("\\n");
                        case '\r' -> out.append("\\r");
                        case '\t' -> out.append("\\t");
                        default -> {
                            if (c < 32) out.append(String.format("\\u%04x", (int)c));
                            else out.append(c);
                        }
                    }
                }
                out.append('"');
            }
            case Collection<?> collection -> {
                out.append('[');
                boolean comma = false;
                for (Object item : collection) {
                    if (comma) out.append(',');
                    append(out, item);
                    comma = true;
                }
                out.append(']');
            }
            case Record record -> {
                out.append('{');
                boolean comma = false;
                for (RecordComponent component : record.getClass().getRecordComponents()) {
                    if (comma) out.append(',');
                    out.append('"').append(component.getName()).append("\":");
                    try {
                        append(out, component.getAccessor().invoke(record));
                    } catch (ReflectiveOperationException e) {
                        throw new IllegalStateException(e);
                    }
                    comma = true;
                }
                out.append('}');
            }
            default -> throw new IllegalArgumentException(value.getClass().getName());
        }
    }
}
