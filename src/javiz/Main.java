package javiz;

import com.sun.net.httpserver.*;
import javax.swing.*;
import java.awt.Desktop;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static javiz.Model.*;

public final class Main {
    private static final String TOKEN = UUID.randomUUID().toString();
    private static final Map<String,String> ASSETS = Map.ofEntries(
        Map.entry("index.html","text/html"), Map.entry("style.css","text/css"),
        Map.entry("app.js","text/javascript"), Map.entry("graph.js","text/javascript"),
        Map.entry("system.js","text/javascript"), Map.entry("network.js","text/javascript"),
        Map.entry("starts.js","text/javascript"),
        Map.entry("scenes.js","text/javascript"), Map.entry("scenes.css","text/css"),
        Map.entry("team.js","text/javascript"),
        Map.entry("city.js","text/javascript"),
        Map.entry("comparison.js","text/javascript"), Map.entry("machine.js","text/javascript"),
        Map.entry("assembly.js","text/javascript"), Map.entry("machine.css","text/css"),
        Map.entry("journey.js","text/javascript"), Map.entry("scenario.js","text/javascript"),
        Map.entry("patterns.js","text/javascript"),
        Map.entry("technology.js","text/javascript"),
        Map.entry("configuration.js","text/javascript"), Map.entry("configuration.css","text/css"),
        Map.entry("business.js","text/javascript"),
        Map.entry("pattern-view.js","text/javascript"), Map.entry("patterns.css","text/css"),
        Map.entry("ui.js","text/javascript"), Map.entry("icons.svg","image/svg+xml"),
        Map.entry("inter.woff2","font/woff2"), Map.entry("inter-ext.woff2","font/woff2"),
        Map.entry("logo.svg","image/svg+xml"));
    private final Path demo, catalog, cinema;
    private final RecentProjects recent = new RecentProjects();
    private final AtomicBoolean busy = new AtomicBoolean();
    private final AtomicLong lastActive = new AtomicLong(System.currentTimeMillis());
    private volatile Session current;
    private record Session(Path path, Snapshot data, String revision, byte[] json) {}

    private Main() throws Exception {
        Path location = Path.of(Main.class.getProtectionDomain().getCodeSource().getLocation().toURI()).getParent();
        demo = location.resolve("order-service");
        catalog = location.resolve("pattern-catalog");
        cinema = location.resolve("kino-orbita");
    }

    public static void main(String[] args) throws Exception {
        List<String> options = Arrays.asList(args);
        Main app = new Main();
        int project = options.indexOf("--project");
        app.load(project >= 0 ? Path.of(args[project+1]) : app.demo);
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/",app::request);
        server.start();
        URI uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/#" + TOKEN);
        if (options.contains("--headless")) System.out.println(uri);
        else {
            try { Desktop.getDesktop().browse(uri); }
            catch (Exception ex) { System.out.println("Otwórz " + uri); }
        }
        while (app.busy.get() || System.currentTimeMillis()-app.lastActive.get() < 180_000) Thread.sleep(10000);
        server.stop(0);
    }

    private Session load(Path dir) throws IOException {
        dir = dir.toRealPath();
        boolean isDemo = dir.equals(demo) || dir.equals(catalog) || dir.equals(cinema);
        Snapshot data = new Analyzer().analyze(dir,isDemo);
        String revision = UUID.randomUUID().toString();
        byte[] response = ("{\"rev\":\""+revision+"\",\"data\":"+Model.json(data.index())+"}").getBytes(StandardCharsets.UTF_8);
        if (!isDemo) recent.remember(dir);
        return current = new Session(dir,data,revision,response);
    }

    private void request(HttpExchange req) throws IOException {
        try (req) {
            Headers h = req.getResponseHeaders();
            h.set("Cache-Control", "no-store");
            h.set("X-Content-Type-Options", "nosniff");
            h.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
            h.set("Referrer-Policy","no-referrer");
            String path = req.getRequestURI().getPath().substring(1);
            if (path.isEmpty()) path = "index.html";
            if (!("127.0.0.1:"+req.getLocalAddress().getPort()).equals(req.getRequestHeaders().getFirst("Host"))) {
                respond(req,403,"Brak dostępu.");
                return;
            }
            if (ASSETS.containsKey(path) && req.getRequestMethod().equals("GET")) {
                h.set("Cache-Control", "private, max-age=3600");
                try (InputStream in = Main.class.getResourceAsStream("/web/"+path)) {
                    if (in == null) respond(req,404,"Brak zasobu.");
                    else send(req,200,ASSETS.get(path),in.readAllBytes());
                }
                return;
            }
            if (!req.getRequestMethod().equals("POST") || !TOKEN.equals(req.getRequestHeaders().getFirst("X-Javiz"))) {
                respond(req,403,"Sesja wygasła. Uruchom Javiz ponownie.");
                return;
            }
            lastActive.set(System.currentTimeMillis());
            Session snapshot = current;
            if (path.equals("ping")) respond(req,200,snapshot.revision());
            else if (path.equals("index")) send(req,200,"application/json",snapshot.json());
            else if (path.equals("recent")) send(req,200,"application/json",
                Model.json(recent.list(snapshot.path())).getBytes(StandardCharsets.UTF_8));
            else if (path.equals("search/"+snapshot.revision())) {
                String query = new String(req.getRequestBody().readNBytes(1024), StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
                record Hit(int file, int line, String text) {}
                List<Hit> hits = new ArrayList<>();
                for (int i=0; i<snapshot.data.sources().size() && hits.size()<150; i++) {
                    int line=0;
                    for (String value : snapshot.data.sources().get(i).split("\n")) {
                        line++;
                        if (!query.isBlank() && value.toLowerCase(Locale.ROOT).contains(query)) {
                            hits.add(new Hit(i,line,value.strip().substring(0,Math.min(200,value.strip().length()))));
                            if (hits.size()==150) break;
                        }
                    }
                }
                send(req,200,"application/json",Model.json(hits).getBytes(StandardCharsets.UTF_8));
            } else if (path.startsWith("source/")) {
                String[] parts = path.split("/");
                if (parts.length!=3 || !snapshot.revision().equals(parts[1])) {
                    respond(req,409,"Zmieniono projekt. Odśwież kartę.");
                    return;
                }
                try { respond(req,200,snapshot.data.sources().get(Integer.parseInt(parts[2]))); }
                catch (IndexOutOfBoundsException | NumberFormatException e) { respond(req,404,"Nieznany plik."); }
            } else if (Set.of("open","demo","catalog","cinema","cinema-folder","refresh").contains(path) || path.startsWith("recent/")) {
                if (!busy.compareAndSet(false,true)) { respond(req,409,"Trwa już otwieranie projektu."); return; }
                try {
                    Path folder = switch (path) {
                        case "demo" -> demo;
                        case "catalog" -> catalog;
                        case "cinema" -> cinema;
                        case "refresh" -> snapshot.path();
                        case "open","cinema-folder" -> selectDirectory(snapshot,path.equals("cinema-folder"));
                        default -> recent.resolve(path.substring("recent/".length()));
                    };
                    if (folder == null && path.startsWith("recent/")) {
                        respond(req,404,"Projektu nie ma już w historii.");
                        return;
                    }
                    if (folder == null) req.sendResponseHeaders(204,-1);
                    else {
                        Session next;
                        try { next = load(folder); }
                        catch (IOException | RuntimeException e) {
                            respond(req,422,"Nie można otworzyć projektu. " + e.getMessage());
                            return;
                        }
                        send(req,200,"application/json",next.json());
                    }
                } catch (Exception ex) {
                    respond(req,500,"Wybór folderu nie powiódł się. " + ex.getMessage());
                } finally {
                    busy.set(false);
                    lastActive.set(System.currentTimeMillis());
                }
            } else respond(req,404,"Nieznane żądanie.");
        }
    }

    private Path selectDirectory(Session session,boolean startInDemo) throws Exception {
        Path start = startInDemo ? cinema : session.data.index().demo() ? Path.of(System.getProperty("user.home"),"Documents") : session.path().getParent();
        if (System.getProperty("os.name").startsWith("Windows")) {
            Path folderPicker = demo.resolveSibling("FolderPicker.exe");
            if (!Files.isRegularFile(folderPicker)) folderPicker = demo.resolveSibling("out").resolve("FolderPicker.exe");
            if (Files.isRegularFile(folderPicker)) {
                Process process = new ProcessBuilder(folderPicker.toString(),cinema.toString(),startInDemo?"demo":"project").start();
                String output = new String(process.getInputStream().readAllBytes(),StandardCharsets.UTF_8).trim();
                if (process.waitFor()==0) return output.isBlank() ? null : Path.of(output);
            }
        }
        AtomicReference<Path> selected = new AtomicReference<>();
        SwingUtilities.invokeAndWait(() -> {
            try { UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName()); }
            catch (Exception ignored) {}
            JFileChooser chooser = new JFileChooser(start == null ? null : start.toFile());
            chooser.setDialogTitle("Wybierz katalog projektu Java");
            chooser.setFileSelectionMode(JFileChooser.DIRECTORIES_ONLY);
            chooser.setAcceptAllFileFilterUsed(false);
            if(Files.isDirectory(cinema)){
                JButton shortcut=new JButton("Demo · Kino Orbita");
                shortcut.addActionListener(e->chooser.setSelectedFile(cinema.toFile()));
                chooser.setAccessory(shortcut);
            }
            if (chooser.showOpenDialog(null)==JFileChooser.APPROVE_OPTION) selected.set(chooser.getSelectedFile().toPath());
        });
        return selected.get();
    }

    private static void respond(HttpExchange req, int status, String text) throws IOException {
        send(req,status,"text/plain; charset=utf-8",text.getBytes(StandardCharsets.UTF_8));
    }
    private static void send(HttpExchange req, int status, String type, byte[] bytes) throws IOException {
        req.getResponseHeaders().set("Content-Type",type);
        req.sendResponseHeaders(status,bytes.length);
        req.getResponseBody().write(bytes);
    }
}
