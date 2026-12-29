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
