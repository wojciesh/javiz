package pl.orbita.terminal;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.stereotype.Component;
import pl.orbita.Platnosci;

@Component
class AdapterTerminala implements Platnosci {
    private final TerminalLokalny terminal = new TerminalLokalny();

    public boolean pobierzOplate(UUID zamowienie, int grosze, boolean zatwierdzono) {
        return terminal.autoryzuj(zamowienie.toString(), BigDecimal.valueOf(grosze, 2), zatwierdzono) == 0;
    }
}

// Symulator kasy nie wykonuje transakcji zewnętrznych.
class TerminalLokalny {
    int autoryzuj(String identyfikator, BigDecimal kwota, boolean zatwierdzono) {
        return !identyfikator.isBlank() && kwota.signum() > 0 && zatwierdzono ? 0 : 51;
    }
}
