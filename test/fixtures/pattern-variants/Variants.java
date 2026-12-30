package variants;

class Invoice {
    int lines;
    void change(int count) { lines=count; }
    int count() { return lines; }
    History snapshot() { return new History(this,lines); }
}
class History {
    private Invoice owner;
    private int count;
    History(Invoice owner,int count) { this.owner=owner; this.count=count; }
    void restore() { owner.change(count); }
}

class InvoiceBuilder {
    private final Invoice value=new Invoice();
    void setLines(int n) { value.change(n); }
    Invoice getResult() { return value; }
}

interface RowIterator {
    boolean hasNext();
    String getNext();
}
class Results implements RowIterator {
    public boolean hasNext() { return false; }
    public String getNext() { return ""; }
}

class Clock {
    public static final Clock INSTANCE=new Clock();
    private Clock() {}
}
class Store {
    private static volatile Store instance;
    private Store() {}
    public static Store getInstance() {
        Store local=instance;
        if(local==null) synchronized(Store.class) {
            local=instance;
            if(local==null) instance=local=new Store();
        }
        return local;
    }
}

interface Reader { int lines(); }
class FileReader implements Reader { public int lines() { return 1; } }
class ReaderProxy implements Reader {
    FileReader reader;
    public int lines() {
        if(reader==null) reader=new FileReader();
        return reader.lines();
    }
}

class Size { int measure() { return 0; } }
class SizeAdapter extends Size {
    Invoice invoice;
    int measure() { return invoice.count(); }
}

abstract class EditCommand {
    Invoice invoice;
    abstract void execute();
}
class Clear extends EditCommand {
    void execute() { invoice.change(0); }
}

interface Render {
    void visit(Invoice invoice);
    void visit(Tag tag);
}
class Tag {
    void accept(Render renderer) { renderer.visit(this); }
}
class Print implements Render {
    public void visit(Invoice invoice) {}
    public void visit(Tag tag) {}
}
