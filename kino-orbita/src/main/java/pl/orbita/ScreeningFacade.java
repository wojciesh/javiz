package pl.orbita;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class ScreeningFacade {
    private final Auditorium hall = new Auditorium(60);
    private final AdmissionRule rules = new GroupSize(new FreeSeats());
    private final SeatBands bands = new SeatBands();

    List<Integer> allocate(int count, Set<Integer> taken) {
        rules.check(count, hall.capacity() - taken.size());
        List<Integer> result = new ArrayList<>();
        for (int seat : hall) {
            if (!taken.contains(seat)) result.add(seat);
            if (result.size() == count) break;
        }
        return List.copyOf(result);
    }

    int price(List<Integer> seats, boolean student, boolean popcorn) {
        Basket basket = new Basket();
        Fare fare = student ? new StudentFare() : new StandardFare();
        for (int seat : seats) {
            Band band = bands.get(seat > 48 ? "Balkon" : "Parter");
            basket.add(new Admission(fare.apply(band.grosze())));
        }
        if (popcorn) basket.add(new Snack(1200));
        Receipt receipt = new Receipt();
        basket.accept(receipt);
        return receipt.total;
    }
}

abstract class AdmissionRule {
    private final AdmissionRule next;
    AdmissionRule(AdmissionRule next) { this.next = next; }
    final void check(int count, int available) {
        verify(count, available);
        if (next != null) next.check(count, available);
    }
    abstract void verify(int count, int available);
}
class GroupSize extends AdmissionRule {
    GroupSize(AdmissionRule next) { super(next); }
    void verify(int count, int available) {
        if (count < 1 || count > 8) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
}
class FreeSeats extends AdmissionRule {
    FreeSeats() { super(null); }
    void verify(int count, int available) {
        if (count > available) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
}

record Auditorium(int capacity) implements Iterable<Integer> {
    public Iterator<Integer> iterator() { return new SeatNumbers(capacity); }
}
class SeatNumbers implements Iterator<Integer> {
    private final int last;
    private int current = 1;
    SeatNumbers(int last) { this.last = last; }
    public boolean hasNext() { return current <= last; }
    public Integer next() {
        if (!hasNext()) throw new NoSuchElementException();
        return current++;
    }
}

record Band(String name, int grosze) {}
class SeatBands {
    private final Map<String, Band> prices = new HashMap<>();
    Band get(String area) {
        return prices.computeIfAbsent(area, key -> new Band(key, key.equals("Balkon") ? 3500 : 2800));
    }
}

interface Fare { int apply(int price); }
class StandardFare implements Fare { public int apply(int price) { return price; } }
class StudentFare implements Fare { public int apply(int price) { return price * 3 / 4; } }

interface Purchase { void accept(Checkout checkout); }
record Admission(int grosze) implements Purchase {
    public void accept(Checkout checkout) { checkout.visit(this); }
}
record Snack(int grosze) implements Purchase {
    public void accept(Checkout checkout) { checkout.visit(this); }
}
class Basket implements Purchase {
    private final List<Purchase> items = new ArrayList<>();
    void add(Purchase item) { items.add(item); }
    public void accept(Checkout checkout) {
        for (Purchase item : items) item.accept(checkout);
    }
}
interface Checkout {
    void visit(Admission ticket);
    void visit(Snack snack);
}
class Receipt implements Checkout {
    int total;
    public void visit(Admission ticket) { total += ticket.grosze(); }
    public void visit(Snack snack) { total += snack.grosze(); }
}
