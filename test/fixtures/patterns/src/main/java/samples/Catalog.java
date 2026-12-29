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
