package sales;

@EnableCaching
class Sales {
    @Bean Ledger ledger() { return new Ledger(); }
}

record Receipt(int value) {}
interface Pricing { Receipt quote(); }
class Retail implements Pricing {
    public Receipt quote() { return new Receipt(10); }
}
class Diary {
    Pricing pricing;
    Receipt log() { return pricing.quote(); }
}
interface Cycle { boolean run(); }
class Check implements Cycle {
    Ledger ledger;
    public boolean run() { return ledger.available(); }
}
class Clock {
    Cycle tick;
    void refresh() { tick.run(); }
}

@RestController
class Orders {
    OrdersPort orders;
    @GetMapping("/orders")
    Receipt get() { return orders.read(); }
}
interface OrdersPort { Receipt read(); }
@Service
class ReadOrders implements OrdersPort {
    Ledger ledger;
    @Cacheable("orders")
    public Receipt read() { return ledger.find(); }
}
@Repository
class Ledger {
    boolean available() { return true; }
    Receipt find() { return new Receipt(20); }
}

class DisplayAdapter implements ExternalView<Receipt> {
    @Override public Money amount(Receipt receipt) { return new Money(receipt.value()); }
}
interface OrderListener { void onPayment(int value); }
class PaymentLog implements OrderListener {
    public void onPayment(int value) { System.out.println(value); }
}
class Clearing {
    void notify(OrderListener listener) { listener.onPayment(10); }
}

interface LabelCreator { ExternalLabel create(); }
class PrintLabel implements LabelCreator {
    public ExternalLabel create() { return new PaperLabel(); }
}
class DigitalLabel implements LabelCreator {
    public ExternalLabel create() {
        var label = new MobileLabel();
        return label;
    }
}
