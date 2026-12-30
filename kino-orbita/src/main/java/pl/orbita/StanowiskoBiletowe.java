package pl.orbita;

import java.util.*;

record Bilet(UUID kod, String tytul, String wejscie, List<Integer> miejsca) {}

class StanowiskoBiletowe {
    private final SzablonBiletu szablon = new SzablonBiletu().tytul("Orbita · Noc meteorów");
    private final ZestawWejsciowy zestaw = new SeansWieczorny();
    private final Queue<ZadanieKasy> kolejka = new ArrayDeque<>();

    Bilet wystaw(Rezerwacja rezerwacja) {
        KodWejscia kod = zestaw.kod();
        Wskazowki wskazowki = zestaw.wskazowki();
        return szablon.skopiuj().kod(kod.dlaZamowienia(rezerwacja.blokada.id()))
            .wejscie(wskazowki.opisz()).miejsca(rezerwacja.blokada.miejsca()).zbuduj();
    }

    void zlec(ZadanieKasy zadanie) {
        kolejka.add(zadanie);
        while (!kolejka.isEmpty()) {
            ZadanieKasy nastepne = kolejka.remove();
            nastepne.wykonaj();
        }
    }
}

class SzablonBiletu {
    private UUID kod;
    private String tytul;
    private String wejscie;
    private List<Integer> miejsca;
    SzablonBiletu tytul(String wartosc) { tytul = wartosc; return this; }
    SzablonBiletu wejscie(String wartosc) { wejscie = wartosc; return this; }
    SzablonBiletu kod(UUID wartosc) { kod = wartosc; return this; }
    SzablonBiletu miejsca(List<Integer> wartosc) { miejsca = List.copyOf(wartosc); return this; }
    SzablonBiletu skopiuj() {
        SzablonBiletu szkic = new SzablonBiletu().tytul(tytul).wejscie(wejscie).kod(kod);
        if (miejsca != null) szkic.miejsca(miejsca);
        return szkic;
    }
    Bilet zbuduj() { return new Bilet(kod, tytul, wejscie, miejsca); }
}

interface KodWejscia { UUID dlaZamowienia(UUID zamowienie); }
interface Wskazowki { String opisz(); }
interface ZestawWejsciowy {
    KodWejscia kod();
    Wskazowki wskazowki();
}
class SeansWieczorny implements ZestawWejsciowy {
    public KodWejscia kod() { return new PrzepustkaNocna(); }
    public Wskazowki wskazowki() { return new WejscieNocne(); }
}
class PrzepustkaNocna implements KodWejscia {
    public UUID dlaZamowienia(UUID zamowienie) { return zamowienie; }
}
class WejscieNocne implements Wskazowki {
    public String opisz() { return "Wejście B · sala 1"; }
}

record Sprzedaz(Bilet bilet) {}
interface ObserwatorSprzedazy { void poSprzedazy(Sprzedaz sprzedaz); }
class PowiadomieniaOSprzedazy {
    private final List<ObserwatorSprzedazy> obserwatorzy = new ArrayList<>();
    void dodajObserwatora(ObserwatorSprzedazy obserwator) { obserwatorzy.add(obserwator); }
    void powiadom(Sprzedaz sprzedaz) {
        for (ObserwatorSprzedazy odbiorca : obserwatorzy) odbiorca.poSprzedazy(sprzedaz);
    }
}
