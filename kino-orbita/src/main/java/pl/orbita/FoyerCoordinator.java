package pl.orbita;

import java.util.*;

class FoyerCoordinator implements SalesListener {
    private final TicketGate gate = new TicketGate(this);
    private final LobbyBoard board = new LobbyBoard(new CinemaScreen());
    private final GateLog journal = new UniqueEntries(new TimestampedLog(new LocalJournal()));

    public void onSale(Sale sale) { gate.register(sale.ticket()); }
    void registered(Ticket ticket) {
        journal.record(ticket);
        board.show(ticket);
    }
}
class TicketGate {
    private final FoyerCoordinator coordinator;
    private final Set<UUID> active = new HashSet<>();
    TicketGate(FoyerCoordinator coordinator) { this.coordinator = coordinator; }
    void register(Ticket ticket) {
        if (active.add(ticket.code())) coordinator.registered(ticket);
    }
}

interface Display { void draw(String message); }
class CinemaScreen implements Display {
    public void draw(String message) { System.out.println(message); }
}
class StaffScreen implements Display {
    public void draw(String message) { System.out.println("Obsługa · " + message); }
}
abstract class NoticeBoard {
    private final Display display;
    NoticeBoard(Display display) { this.display = display; }
    final void show(Ticket ticket) { display.draw(message(ticket)); }
    abstract String message(Ticket ticket);
}
class LobbyBoard extends NoticeBoard {
    LobbyBoard(Display display) { super(display); }
    String message(Ticket ticket) { return ticket.title() + " · " + ticket.entry(); }
}
class DoorsBoard extends NoticeBoard {
    DoorsBoard(Display display) { super(display); }
    String message(Ticket ticket) { return "Miejsca · " + ticket.seats(); }
}

enum ShowClock {
    INSTANCE;
    java.time.Instant now() { return java.time.Instant.now(); }
}

interface GateLog { void record(Ticket ticket); }
class LocalJournal implements GateLog {
    public void record(Ticket ticket) { System.out.println("Zarejestrowano " + ticket.seats().size() + " miejsc"); }
}
class TimestampedLog implements GateLog {
    private final GateLog journal;
    TimestampedLog(GateLog journal) { this.journal = journal; }
    public void record(Ticket ticket) {
        System.out.print(ShowClock.INSTANCE.now() + " · ");
        journal.record(ticket);
    }
}
class UniqueEntries implements GateLog {
    private final GateLog journal;
    private final Set<UUID> recorded = new HashSet<>();
    UniqueEntries(GateLog journal) { this.journal = journal; }
    public void record(Ticket ticket) {
        if (recorded.add(ticket.code())) journal.record(ticket);
    }
}
