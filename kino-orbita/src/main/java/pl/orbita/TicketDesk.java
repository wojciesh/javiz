package pl.orbita;

import java.util.*;

record Ticket(UUID code, String title, String entry, List<Integer> seats) {}

class TicketDesk {
    private final TicketLayout layout = new TicketLayout().title("Orbita · Noc meteorów");
    private final AdmissionKit kit = new EveningShow();
    private final Queue<OfficeTask> pending = new ArrayDeque<>();

    Ticket issue(Reservation reservation) {
        EntryCode code = kit.code();
        Directions directions = kit.directions();
        return layout.copy().code(code.forOrder(reservation.hold.id()))
            .entry(directions.describe()).seats(reservation.hold.seats()).build();
    }

    void submit(OfficeTask task) {
        pending.add(task);
        while (!pending.isEmpty()) {
            OfficeTask next = pending.remove();
            next.execute();
        }
    }
}

class TicketLayout {
    private UUID code;
    private String title;
    private String entry;
    private List<Integer> seats;
    TicketLayout title(String value) { title = value; return this; }
    TicketLayout entry(String value) { entry = value; return this; }
    TicketLayout code(UUID value) { code = value; return this; }
    TicketLayout seats(List<Integer> value) { seats = List.copyOf(value); return this; }
    TicketLayout copy() {
        TicketLayout draft = new TicketLayout().title(title).entry(entry).code(code);
        if (seats != null) draft.seats(seats);
        return draft;
    }
    Ticket build() { return new Ticket(code, title, entry, seats); }
}

interface EntryCode { UUID forOrder(UUID order); }
interface Directions { String describe(); }
interface AdmissionKit {
    EntryCode code();
    Directions directions();
}
class EveningShow implements AdmissionKit {
    public EntryCode code() { return new NightPass(); }
    public Directions directions() { return new NightEntrance(); }
}
class NightPass implements EntryCode {
    public UUID forOrder(UUID order) { return order; }
}
class NightEntrance implements Directions {
    public String describe() { return "Wejście B · sala 1"; }
}

record Sale(Ticket ticket) {}
interface SalesListener { void onSale(Sale sale); }
class Sales {
    private final List<SalesListener> subscribers = new ArrayList<>();
    void subscribe(SalesListener listener) { subscribers.add(listener); }
    void publish(Sale sale) {
        for (SalesListener subscriber : subscribers) subscriber.onSale(sale);
    }
}
