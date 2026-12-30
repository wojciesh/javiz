package samples;

import java.util.*;

// Same nazwy, deklaracje pól i metody bez współpracy obiektów nie wystarczą.
record Shade(String color) {}
interface Picture { void display(); }
interface Shape {}
interface Device {}
class Paragraph {}
class Editor {}
class Inbox {}
class Phase {}
record Snapshot(String text) {}
class Disk { void write() {} }

class FakeSingleton {
    private FakeSingleton() {}
    static FakeSingleton get() { return new FakeSingleton(); }
}
class FakePrototype { FakePrototype copy() { return this; } }
interface FakeAbstractFactory { String name(); String label(); }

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
