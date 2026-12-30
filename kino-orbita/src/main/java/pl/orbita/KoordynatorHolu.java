package pl.orbita;

import java.util.*;

class KoordynatorHolu implements ObserwatorSprzedazy {
    private final BramkaBiletowa bramka = new BramkaBiletowa(this);
    private final TablicaWHolu tablica = new TablicaWHolu(new EkranKinowy());
    private final DziennikBramki dziennik = new UnikalneWpisy(new DziennikZeZnacznikiemCzasu(new DziennikLokalny()));

    public void poSprzedazy(Sprzedaz sprzedaz) { bramka.zarejestruj(sprzedaz.bilet()); }
    void poRejestracji(Bilet bilet) {
        dziennik.zapisz(bilet);
        tablica.pokaz(bilet);
    }
}
class BramkaBiletowa {
    private final KoordynatorHolu koordynator;
    private final Set<UUID> aktywne = new HashSet<>();
    BramkaBiletowa(KoordynatorHolu koordynator) { this.koordynator = koordynator; }
    void zarejestruj(Bilet bilet) {
        if (aktywne.add(bilet.kod())) koordynator.poRejestracji(bilet);
    }
}

interface Wyswietlacz { void wyswietl(String komunikat); }
class EkranKinowy implements Wyswietlacz {
    public void wyswietl(String komunikat) { System.out.println(komunikat); }
}
class EkranObslugi implements Wyswietlacz {
    public void wyswietl(String komunikat) { System.out.println("Obsługa · " + komunikat); }
}
abstract class TablicaInformacyjna {
    private final Wyswietlacz wyswietlacz;
    TablicaInformacyjna(Wyswietlacz wyswietlacz) { this.wyswietlacz = wyswietlacz; }
    final void pokaz(Bilet bilet) { wyswietlacz.wyswietl(komunikat(bilet)); }
    abstract String komunikat(Bilet bilet);
}
class TablicaWHolu extends TablicaInformacyjna {
    TablicaWHolu(Wyswietlacz wyswietlacz) { super(wyswietlacz); }
    String komunikat(Bilet bilet) { return bilet.tytul() + " · " + bilet.wejscie(); }
}
class TablicaPrzyWejsciu extends TablicaInformacyjna {
    TablicaPrzyWejsciu(Wyswietlacz wyswietlacz) { super(wyswietlacz); }
    String komunikat(Bilet bilet) { return "Miejsca · " + bilet.miejsca(); }
}

enum ZegarSeansu {
    INSTANCJA;
    java.time.Instant teraz() { return java.time.Instant.now(); }
}

interface DziennikBramki { void zapisz(Bilet bilet); }
class DziennikLokalny implements DziennikBramki {
    public void zapisz(Bilet bilet) { System.out.println("Zarejestrowano " + bilet.miejsca().size() + " miejsc"); }
}
class DziennikZeZnacznikiemCzasu implements DziennikBramki {
    private final DziennikBramki dziennik;
    DziennikZeZnacznikiemCzasu(DziennikBramki dziennik) { this.dziennik = dziennik; }
    public void zapisz(Bilet bilet) {
        System.out.print(ZegarSeansu.INSTANCJA.teraz() + " · ");
        dziennik.zapisz(bilet);
    }
}
class UnikalneWpisy implements DziennikBramki {
    private final DziennikBramki dziennik;
    private final Set<UUID> zarejestrowane = new HashSet<>();
    UnikalneWpisy(DziennikBramki dziennik) { this.dziennik = dziennik; }
    public void zapisz(Bilet bilet) {
        if (zarejestrowane.add(bilet.kod())) dziennik.zapisz(bilet);
    }
}
