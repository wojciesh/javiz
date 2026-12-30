package samples;

import java.util.*;

interface Button {}
interface Input {}
class NightButton implements Button {}
class NightInput implements Input {}
interface Theme {
    Button button();
    Input input();
}
class Night implements Theme {
    public Button button() { return new NightButton(); }
    public Input input() { return new NightInput(); }
}

abstract class Dialog { abstract Button make(); }
class Prompt extends Dialog {
    Button make() { return new NightButton(); }
}

class Address {
    String street;
    Address(String street) { this.street=street; }
    Address copy() { return new Address(street); }
}
class Form {
    String street;
    Form street(String value) { street=value; return this; }
    Address build() { return new Address(street); }
}
class Checkout {
    Address address() { return new Form().street("Main").build(); }
}

class Settings {
    private Settings() {}
    private static final Settings ONE=new Settings();
    static Settings current() { return ONE; }
}
enum Registry { INSTANCE }
class Options {
    private Options() {}
    private static class Holder { static final Options VALUE=new Options(); }
    static Options get() { return Holder.VALUE; }
}
class FakeSingleton {
    private FakeSingleton() {}
    static FakeSingleton get() { return new FakeSingleton(); }
}
class FakePrototype { FakePrototype copy() { return this; } }
interface FakeAbstractFactory { String name(); String label(); }

interface Notifier { void notifyUser(); }
class SmsGateway { void send() {} }
class SmsAdapter implements Notifier {
    SmsGateway sms;
    public void notifyUser() { sms.send(); }
}
class ShopFacade {
    SmsGateway sms;
    Checkout shop;
    void finish() { shop.address(); sms.send(); }
}
class Screen { void finish(ShopFacade shop) { shop.finish(); } }

interface Device { void switchOn(); }
class Radio implements Device { public void switchOn() {} }
class Tv implements Device { public void switchOn() {} }
abstract class Remote {
    Device output;
    void start() { output.switchOn(); }
}
class Handset extends Remote {}
class WallControl extends Remote {}

interface Shape { void paint(); }
class Dot implements Shape { public void paint() {} }
class Group implements Shape {
    List<Shape> elements=new ArrayList<>();
    public void paint() { for (Shape element:elements) element.paint(); }
}

interface Picture { void display(); }
class Photo implements Picture { public void display() {} }
class Framed implements Picture {
    Picture original;
    public void display() { original.display(); border(); }
    void border() {}
}
class Restricted implements Picture {
    Picture original;
    boolean allowed;
    public void display() { if (allowed) original.display(); }
}

record Shade(String color) {}
class Palette {
    Map<String,Shade> colors=new HashMap<>();
    Shade obtain(String key) { return colors.computeIfAbsent(key,Shade::new); }
}
class FakeFlyweight {
    Map<String,Shade> colors=new HashMap<>();
    Shade obtain(String key) { return new Shade(key); }
}
class FakeProxy implements Picture {
    Picture original;
    public void display() {}
}
class FakeComposite { List<Shape> items; }
class FakeBridge { Device device; }

abstract class Rule {
    Rule next;
    void handle() { if (next != null) next.handle(); }
}
class First extends Rule {}
class Last extends Rule {}

interface Task { void execute(); }
class Save implements Task {
    Disk disk;
    public void execute() { disk.write(); }
}
class Disk { void write() {} }
class Shortcut { void press(Task task) { task.execute(); } }

class Range implements Iterable<Integer> {
    public Iterator<Integer> iterator() { return new Cursor(); }
}
class Cursor implements Iterator<Integer> {
    int pos;
    public boolean hasNext() { return pos<4; }
    public Integer next() { return pos++; }
}

class ChatRoom {
    Editor editor;
    Inbox inbox;
    void send(String msg) { inbox.receive(msg); editor.clear(); }
    void reset() { editor.clear(); }
}
class Editor {
    ChatRoom room;
    void submit(String msg) { room.send(msg); }
    void clear() {}
}
class Inbox {
    ChatRoom room;
    void receive(String msg) {}
    void close() { room.reset(); }
}
record Snapshot(String text) {}
class Notebook {
    String value;
    Snapshot save() { return new Snapshot(value); }
    void restore(Snapshot s) { value=s.text(); }
}

record Price(int cents) {}
interface Subscriber { void update(Price value); }
class Ticker implements Subscriber { public void update(Price value) {} }
class Channel {
    List<Subscriber> clients=new ArrayList<>();
    void join(Subscriber listener) { clients.add(listener); }
    void publish(Price p) { for (Subscriber s:clients) s.update(p); }
}

interface Phase { void handle(Session ctx); }
class Session {
    Phase phase=new Open();
    void switchTo(Phase value) { phase=value; }
    void act() { phase.handle(this); }
}
class Open implements Phase { public void handle(Session ctx) { ctx.switchTo(new Closed()); } }
class Closed implements Phase { public void handle(Session ctx) {} }

interface Rate { int quote(); }
class Free implements Rate { public int quote() { return 0; } }
class Paid implements Rate { public int quote() { return 20; } }
class Basket {
    Rate rate;
    int total() { return rate.quote(); }
}
abstract class ImportJob {
    final void run() { fetch(); parse(); }
    void fetch() {}
    abstract void parse();
}
class ReadCsv extends ImportJob { void parse() {} }

interface Layout {
    void visit(Paragraph item);
    void visit(Heading item);
}
class Paragraph { void accept(Layout render) { render.visit(this); } }
class Heading {}
class Pdf implements Layout {
    public void visit(Paragraph item) {}
    public void visit(Heading item) {}
}
class FakeVisitor { void visit(Paragraph item) {} }
class FakeIterator { boolean hasNext() { return false; } }
class FakeCommand { void execute() {} }
class FakeMediator { Editor editor; Inbox inbox; }
class FakeMemento { Snapshot save() { return new Snapshot(""); } }
class FakeState { Phase phase; void act() {} }
class FakeChain { FakeChain next; void handle() {} }
abstract class FakeTemplate { abstract void parse(); void run() {} }
enum FakeErrorCode { INVALID_INPUT }
interface TransactionScope { void execute(Runnable job); }
class FakeTransaction implements TransactionScope {
    Disk disk;
    public void execute(Runnable job) { job.run(); disk.write(); }
}
class Service { void flush(TransactionScope tx) { tx.execute(() -> {}); } }
