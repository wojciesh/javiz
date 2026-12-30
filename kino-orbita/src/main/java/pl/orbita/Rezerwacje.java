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
@RequestMapping("/rezerwacje")
class Rezerwacje {
    private final KasaBiletowa kasa;
    Rezerwacje(KasaBiletowa kasa) { this.kasa = kasa; }

    /** Blokuje miejsca na dziesięć minut i podaje kwotę w groszach. */
    @PostMapping
    Blokada zarezerwuj(@RequestParam(defaultValue="2") int liczbaMiejsc,
                 @RequestParam(defaultValue="false") boolean student,
                 @RequestParam(defaultValue="false") boolean popcorn) {
        return kasa.zarezerwuj(liczbaMiejsc, student, popcorn);
    }

    /** Potwierdza płatność w terminalu demonstracyjnym i wydaje bilet. */
    @PostMapping("/{id}/platnosc")
    Bilet zaplac(@PathVariable UUID id, @RequestParam(defaultValue="true") boolean zatwierdzono) {
        return kasa.zaplac(id, zatwierdzono);
    }
}

record Blokada(UUID id, List<Integer> miejsca, int grosze, Instant wygasaO) {}

@Service
class KasaBiletowa {
    private final RejestrRezerwacji rejestr;
    private final Platnosci terminal;
    private final FasadaSeansu seans = new FasadaSeansu();
    private final StanowiskoBiletowe stanowisko = new StanowiskoBiletowe();
    private final PowiadomieniaOSprzedazy powiadomienia = new PowiadomieniaOSprzedazy();

    KasaBiletowa(RejestrRezerwacji rejestr, Platnosci terminal) {
        this.rejestr = rejestr;
        this.terminal = terminal;
        powiadomienia.dodajObserwatora(new KoordynatorHolu());
    }

    /** Przydziela wolne miejsca i wycenia koszyk. */
    synchronized Blokada zarezerwuj(int liczbaMiejsc, boolean student, boolean popcorn) {
        List<Integer> dostepne = seans.przydziel(liczbaMiejsc, rejestr.zajete());
        int kwota = seans.cena(dostepne, student, popcorn);
        Blokada blokada = new Blokada(UUID.randomUUID(), dostepne, kwota, Instant.now().plusSeconds(600));
        rejestr.zapisz(new Rezerwacja(blokada));
        return blokada;
    }

    /** W razie odmowy terminala odtwarza stan sprzed próby zapłaty. */
    synchronized Bilet zaplac(UUID id, boolean zatwierdzono) {
        Rezerwacja rezerwacja = rejestr.znajdz(id);
        Migawka stanPoczatkowy = rezerwacja.zapiszStan();
        rezerwacja.potwierdz();
        if (!terminal.pobierzOplate(id, rezerwacja.blokada.grosze(), zatwierdzono)) {
            rezerwacja.przywrocStan(stanPoczatkowy);
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED);
        }
        Bilet bilet = stanowisko.wystaw(rezerwacja);
        powiadomienia.powiadom(new Sprzedaz(bilet));
        return bilet;
    }

    /** Zwalnia nieopłacone miejsca po upływie terminu. */
    @Scheduled(fixedDelay = 60000)
    synchronized void zwolnijWygasleBlokady() {
        for (Rezerwacja rezerwacja : rejestr.wygasle(Instant.now())) {
            stanowisko.zlec(new ZwolnijMiejsca(rejestr, rezerwacja.blokada.id()));
        }
    }
}

@Repository
class RejestrRezerwacji {
    private final Map<UUID, Rezerwacja> wpisy = new LinkedHashMap<>();
    void zapisz(Rezerwacja rezerwacja) { wpisy.put(rezerwacja.blokada.id(), rezerwacja); }
    Rezerwacja znajdz(UUID id) {
        Rezerwacja rezerwacja = wpisy.get(id);
        if (rezerwacja == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return rezerwacja;
    }
    void usun(UUID id) { wpisy.remove(id); }
    List<Rezerwacja> wygasle(Instant teraz) {
        return wpisy.values().stream().filter(rezerwacja -> rezerwacja.wygasla(teraz)).toList();
    }
    Set<Integer> zajete() {
        Set<Integer> zajeteMiejsca = new HashSet<>();
        for (Rezerwacja rezerwacja : wpisy.values()) zajeteMiejsca.addAll(rezerwacja.blokada.miejsca());
        return zajeteMiejsca;
    }
}

interface ZadanieKasy { void wykonaj(); }
class ZwolnijMiejsca implements ZadanieKasy {
    private final RejestrRezerwacji rejestr;
    private final UUID id;
    ZwolnijMiejsca(RejestrRezerwacji rejestr, UUID id) { this.rejestr = rejestr; this.id = id; }
    public void wykonaj() { rejestr.usun(id); }
}

record Migawka(StanRezerwacji stan) {}
interface StanRezerwacji {
    void potwierdz(Rezerwacja rezerwacja);
    boolean oplacona();
}
class OczekujacaNaPlatnosc implements StanRezerwacji {
    public void potwierdz(Rezerwacja rezerwacja) {
        if (rezerwacja.wygasla(Instant.now())) throw new ResponseStatusException(HttpStatus.GONE);
        rezerwacja.zmienStan(new Oplacona());
    }
    public boolean oplacona() { return false; }
}
class Oplacona implements StanRezerwacji {
    public void potwierdz(Rezerwacja rezerwacja) { throw new ResponseStatusException(HttpStatus.CONFLICT); }
    public boolean oplacona() { return true; }
}
class Rezerwacja {
    final Blokada blokada;
    private StanRezerwacji stan = new OczekujacaNaPlatnosc();
    Rezerwacja(Blokada blokada) { this.blokada = blokada; }
    void potwierdz() { stan.potwierdz(this); }
    boolean wygasla(Instant teraz) { return !stan.oplacona() && !teraz.isBefore(blokada.wygasaO()); }
    void zmienStan(StanRezerwacji wartosc) { stan = wartosc; }
    Migawka zapiszStan() { return new Migawka(stan); }
    void przywrocStan(Migawka poprzednia) { stan = poprzednia.stan(); }
}
