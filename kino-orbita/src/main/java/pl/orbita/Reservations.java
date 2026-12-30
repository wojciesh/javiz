package pl.orbita;

import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/reservations")
class Reservations {
    private final TicketOffice office;
    Reservations(TicketOffice office) { this.office = office; }

    /** Blokuje miejsca na dziesięć minut i podaje kwotę w groszach. */
    @PostMapping
    Hold reserve(@RequestParam(defaultValue="2") int seats,
                 @RequestParam(defaultValue="false") boolean student,
                 @RequestParam(defaultValue="false") boolean popcorn) {
        return office.reserve(seats, student, popcorn);
    }

    /** Potwierdza płatność w terminalu demonstracyjnym i wydaje bilet. */
    @PostMapping("/{id}/payment")
    Ticket pay(@PathVariable UUID id, @RequestParam(defaultValue="true") boolean approved) {
        return office.pay(id, approved);
    }
}

record Hold(UUID id, List<Integer> seats, int grosze, Instant expiresAt) {}

@Service
class TicketOffice {
    private final ReservationsBook book;
    private final Payments terminal;
    private final ScreeningFacade screening = new ScreeningFacade();
    private final TicketDesk desk = new TicketDesk();
    private final Sales sales = new Sales();

    TicketOffice(ReservationsBook book, Payments terminal) {
        this.book = book;
        this.terminal = terminal;
        sales.subscribe(new FoyerCoordinator());
    }

    /** Przydziela wolne miejsca i wycenia koszyk. */
    synchronized Hold reserve(int seats, boolean student, boolean popcorn) {
        List<Integer> available = screening.allocate(seats, book.occupied());
        int amount = screening.price(available, student, popcorn);
        Hold hold = new Hold(UUID.randomUUID(), available, amount, Instant.now().plusSeconds(600));
        book.save(new Reservation(hold));
        return hold;
    }

    /** W razie odmowy terminala odtwarza stan sprzed próby zapłaty. */
    synchronized Ticket pay(UUID id, boolean approved) {
        Reservation reservation = book.find(id);
        Checkpoint before = reservation.snapshot();
        reservation.confirm();
        if (!terminal.charge(id, reservation.hold.grosze(), approved)) {
            reservation.restore(before);
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED);
        }
        Ticket ticket = desk.issue(reservation);
        sales.publish(new Sale(ticket));
        return ticket;
    }

    /** Zwalnia nieopłacone miejsca po upływie terminu. */
    @Scheduled(fixedDelay = 60000)
    synchronized void releaseExpired() {
        for (Reservation item : book.expired(Instant.now())) {
            desk.submit(new ReleaseSeats(book, item.hold.id()));
        }
    }
}

@Repository
class ReservationsBook {
    private final Map<UUID, Reservation> records = new LinkedHashMap<>();
    void save(Reservation item) { records.put(item.hold.id(), item); }
    Reservation find(UUID id) {
        Reservation item = records.get(id);
        if (item == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return item;
    }
    void remove(UUID id) { records.remove(id); }
    List<Reservation> expired(Instant now) {
        return records.values().stream().filter(r -> r.expired(now)).toList();
    }
    Set<Integer> occupied() {
        Set<Integer> taken = new HashSet<>();
        for (Reservation item : records.values()) taken.addAll(item.hold.seats());
        return taken;
    }
}

interface OfficeTask { void execute(); }
class ReleaseSeats implements OfficeTask {
    private final ReservationsBook book;
    private final UUID id;
    ReleaseSeats(ReservationsBook book, UUID id) { this.book = book; this.id = id; }
    public void execute() { book.remove(id); }
}

record Checkpoint(Phase phase) {}
interface Phase {
    void confirm(Reservation item);
    boolean paid();
}
class Pending implements Phase {
    public void confirm(Reservation item) {
        if (item.expired(Instant.now())) throw new ResponseStatusException(HttpStatus.GONE);
        item.changeTo(new Paid());
    }
    public boolean paid() { return false; }
}
class Paid implements Phase {
    public void confirm(Reservation item) { throw new ResponseStatusException(HttpStatus.CONFLICT); }
    public boolean paid() { return true; }
}
class Reservation {
    final Hold hold;
    private Phase phase = new Pending();
    Reservation(Hold hold) { this.hold = hold; }
    void confirm() { phase.confirm(this); }
    boolean expired(Instant now) { return !phase.paid() && !now.isBefore(hold.expiresAt()); }
    void changeTo(Phase value) { phase = value; }
    Checkpoint snapshot() { return new Checkpoint(phase); }
    void restore(Checkpoint previous) { phase = previous.phase(); }
}
