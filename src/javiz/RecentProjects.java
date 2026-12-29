package javiz;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

final class RecentProjects {
    private static final int LIMIT = 8;
    private final Path file;
    record Entry(String id, String path, String name, boolean active) {}

    RecentProjects(boolean headless) {
        String home = System.getenv("JAVIZ_HOME");
        file = home != null ? Path.of(home,"recent-projects") :
            headless ? null : Path.of(System.getProperty("user.home"),".javiz","recent-projects");
    }

    private Set<Path> read() {
        Set<Path> paths = new LinkedHashSet<>();
        if (file == null || !Files.isRegularFile(file)) return paths;
        try (var lines = Files.lines(file)) {
            for (String line : lines.limit(LIMIT).toList()) {
                try {
                    Path path = Path.of(line);
                    if (path.isAbsolute()) paths.add(path.normalize());
                } catch (InvalidPathException ignored) {}
            }
        } catch (IOException | java.io.UncheckedIOException ignored) {}
        return paths;
    }

    synchronized void remember(Path path) {
        if (file == null) return;
        Set<Path> paths = new LinkedHashSet<>();
        paths.add(path);
        paths.addAll(read());
        try {
            Files.createDirectories(file.getParent());
            Path tmp = Files.createTempFile(file.getParent(),"recent-",".tmp");
            try {
                Files.write(tmp, paths.stream().limit(LIMIT).map(Path::toString).toList());
                try { Files.move(tmp,file,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING); }
                catch (AtomicMoveNotSupportedException e) { Files.move(tmp,file,StandardCopyOption.REPLACE_EXISTING); }
            } finally { Files.deleteIfExists(tmp); }
        } catch (IOException ignored) {
            // Brak prawa zapisu historii nie może zablokować analizy projektu.
        }
    }

    private static String key(Path path) {
        return UUID.nameUUIDFromBytes(path.toString().getBytes(StandardCharsets.UTF_8)).toString();
    }

    synchronized List<Entry> list(Path active) {
        return read().stream().map(p -> new Entry(key(p),p.toString(),
            Objects.toString(p.getFileName(),p.toString()),p.equals(active))).toList();
    }

    synchronized Path resolve(String id) {
        return read().stream().filter(p -> key(p).equals(id)).findFirst().orElse(null);
    }
}
