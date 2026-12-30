package samples;

import java.util.*;

// Chain of Responsibility
abstract class Rule {
    Rule next;
    void handle() { if (next != null) next.handle(); }
}
class First extends Rule {}
class Last extends Rule {}

// Command
interface Task { void execute(); }
class Save implements Task {
    Disk disk;
    public void execute() { disk.write(); }
}
class Disk { void write() {} }
class Shortcut { void press(Task task) { task.execute(); } }

// Iterator
class Range implements Iterable<Integer> {
    public Iterator<Integer> iterator() { return new Cursor(); }
}
class Cursor implements Iterator<Integer> {
    int pos;
    public boolean hasNext() { return pos<4; }
    public Integer next() { return pos++; }
}

// Mediator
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
// Memento
record Snapshot(String text) {}
class Notebook {
    String value;
    Snapshot save() { return new Snapshot(value); }
    void restore(Snapshot s) { value=s.text(); }
}

// Observer
record Price(int cents) {}
interface Subscriber { void update(Price value); }
class Ticker implements Subscriber { public void update(Price value) {} }
class Channel {
    List<Subscriber> clients=new ArrayList<>();
    void join(Subscriber listener) { clients.add(listener); }
    void publish(Price p) { for (Subscriber s:clients) s.update(p); }
}

// State
interface Phase { void handle(Session ctx); }
class Session {
    Phase phase=new Open();
    void switchTo(Phase value) { phase=value; }
    void act() { phase.handle(this); }
}
class Open implements Phase { public void handle(Session ctx) { ctx.switchTo(new Closed()); } }
class Closed implements Phase { public void handle(Session ctx) {} }

// Strategy
interface Rate { int quote(); }
class Free implements Rate { public int quote() { return 0; } }
class Paid implements Rate { public int quote() { return 20; } }
class Basket {
    Rate rate;
    int total() { return rate.quote(); }
}
// Template Method
abstract class ImportJob {
    final void run() { fetch(); parse(); }
    void fetch() {}
    abstract void parse();
}
class ReadCsv extends ImportJob { void parse() {} }

// Visitor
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
