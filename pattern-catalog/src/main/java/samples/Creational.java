package samples;

// Abstract Factory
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

// Factory Method
abstract class Dialog { abstract Button make(); }
class Prompt extends Dialog {
    Button make() { return new NightButton(); }
}

// Prototype
class Address {
    String street;
    Address(String street) { this.street=street; }
    Address copy() { return new Address(street); }
}

// Builder
class Form {
    String street;
    Form street(String value) { street=value; return this; }
    Address build() { return new Address(street); }
}
class Checkout {
    Address address() { return new Form().street("Main").build(); }
}

// Singleton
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
