package pl.orbita;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class FasadaSeansu {
    private final Sala sala = new Sala(60);
    private final RegulaRezerwacji reguly = new WielkoscGrupy(new WolneMiejsca());
    private final StrefyCenowe strefy = new StrefyCenowe();

    List<Integer> przydziel(int liczbaMiejsc, Set<Integer> zajeteMiejsca) {
        reguly.sprawdz(liczbaMiejsc, sala.pojemnosc() - zajeteMiejsca.size());
        List<Integer> wynik = new ArrayList<>();
        for (int miejsce : sala) {
            if (!zajeteMiejsca.contains(miejsce)) wynik.add(miejsce);
            if (wynik.size() == liczbaMiejsc) break;
        }
        return List.copyOf(wynik);
    }

    int cena(List<Integer> miejsca, boolean student, boolean popcorn) {
        Koszyk koszyk = new Koszyk();
        Taryfa taryfa = student ? new TaryfaStudencka() : new TaryfaStandardowa();
        for (int miejsce : miejsca) {
            StrefaCenowa strefa = strefy.pobierz(miejsce > 48 ? "Balkon" : "Parter");
            koszyk.dodaj(new Wstep(taryfa.zastosuj(strefa.grosze())));
        }
        if (popcorn) koszyk.dodaj(new Przekaska(1200));
        Paragon paragon = new Paragon();
        koszyk.przyjmij(paragon);
        return paragon.suma;
    }
}

abstract class RegulaRezerwacji {
    private final RegulaRezerwacji nastepna;
    RegulaRezerwacji(RegulaRezerwacji nastepna) { this.nastepna = nastepna; }
    final void sprawdz(int liczbaMiejsc, int dostepne) {
        zweryfikuj(liczbaMiejsc, dostepne);
        if (nastepna != null) nastepna.sprawdz(liczbaMiejsc, dostepne);
    }
    abstract void zweryfikuj(int liczbaMiejsc, int dostepne);
}
class WielkoscGrupy extends RegulaRezerwacji {
    WielkoscGrupy(RegulaRezerwacji nastepna) { super(nastepna); }
    void zweryfikuj(int liczbaMiejsc, int dostepne) {
        if (liczbaMiejsc < 1 || liczbaMiejsc > 8) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
}
class WolneMiejsca extends RegulaRezerwacji {
    WolneMiejsca() { super(null); }
    void zweryfikuj(int liczbaMiejsc, int dostepne) {
        if (liczbaMiejsc > dostepne) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
}

record Sala(int pojemnosc) implements Iterable<Integer> {
    public Iterator<Integer> iterator() { return new NumeryMiejsc(pojemnosc); }
}
class NumeryMiejsc implements Iterator<Integer> {
    private final int ostatni;
    private int aktualny = 1;
    NumeryMiejsc(int ostatni) { this.ostatni = ostatni; }
    public boolean hasNext() { return aktualny <= ostatni; }
    public Integer next() {
        if (!hasNext()) throw new NoSuchElementException();
        return aktualny++;
    }
}

record StrefaCenowa(String nazwa, int grosze) {}
class StrefyCenowe {
    private final Map<String, StrefaCenowa> ceny = new HashMap<>();
    StrefaCenowa pobierz(String obszar) {
        return ceny.computeIfAbsent(obszar, klucz -> new StrefaCenowa(klucz, klucz.equals("Balkon") ? 3500 : 2800));
    }
}

interface Taryfa { int zastosuj(int cena); }
class TaryfaStandardowa implements Taryfa { public int zastosuj(int cena) { return cena; } }
class TaryfaStudencka implements Taryfa { public int zastosuj(int cena) { return cena * 3 / 4; } }

interface PozycjaZakupu { void przyjmij(Rozliczenie rozliczenie); }
record Wstep(int grosze) implements PozycjaZakupu {
    public void przyjmij(Rozliczenie rozliczenie) { rozliczenie.odwiedz(this); }
}
record Przekaska(int grosze) implements PozycjaZakupu {
    public void przyjmij(Rozliczenie rozliczenie) { rozliczenie.odwiedz(this); }
}
class Koszyk implements PozycjaZakupu {
    private final List<PozycjaZakupu> pozycje = new ArrayList<>();
    void dodaj(PozycjaZakupu pozycja) { pozycje.add(pozycja); }
    public void przyjmij(Rozliczenie rozliczenie) {
        for (PozycjaZakupu pozycja : pozycje) pozycja.przyjmij(rozliczenie);
    }
}
interface Rozliczenie {
    void odwiedz(Wstep bilet);
    void odwiedz(Przekaska przekaska);
}
class Paragon implements Rozliczenie {
    int suma;
    public void odwiedz(Wstep bilet) { suma += bilet.grosze(); }
    public void odwiedz(Przekaska przekaska) { suma += przekaska.grosze(); }
}
