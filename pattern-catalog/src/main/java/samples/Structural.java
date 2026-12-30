package samples;

import java.util.*;

// Adapter
interface Notifier { void notifyUser(); }
class SmsGateway { void send() {} }
class SmsAdapter implements Notifier {
    SmsGateway sms;
    public void notifyUser() { sms.send(); }
}
// Facade
class ShopFacade {
    SmsGateway sms;
    Checkout shop;
    void finish() { shop.address(); sms.send(); }
}
class Screen { void finish(ShopFacade shop) { shop.finish(); } }

// Bridge
interface Device { void switchOn(); }
class Radio implements Device { public void switchOn() {} }
class Tv implements Device { public void switchOn() {} }
abstract class Remote {
    Device output;
    void start() { output.switchOn(); }
}
class Handset extends Remote {}
class WallControl extends Remote {}

// Composite
interface Shape { void paint(); }
class Dot implements Shape { public void paint() {} }
class Group implements Shape {
    List<Shape> elements=new ArrayList<>();
    public void paint() { for (Shape element:elements) element.paint(); }
}

// Decorator i Proxy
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

// Flyweight
record Shade(String color) {}
class Palette {
    Map<String,Shade> colors=new HashMap<>();
    Shade obtain(String key) { return colors.computeIfAbsent(key,Shade::new); }
}
