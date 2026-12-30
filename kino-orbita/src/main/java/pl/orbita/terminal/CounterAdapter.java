package pl.orbita.terminal;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.stereotype.Component;
import pl.orbita.Payments;

@Component
class CounterAdapter implements Payments {
    private final LocalTerminal terminal = new LocalTerminal();

    public boolean charge(UUID order, int grosze, boolean approved) {
        return terminal.authorize(order.toString(), BigDecimal.valueOf(grosze, 2), approved) == 0;
    }
}

// Symulator kasy nie wykonuje transakcji zewnętrznych.
class LocalTerminal {
    int authorize(String reference, BigDecimal amount, boolean approved) {
        return !reference.isBlank() && amount.signum() > 0 && approved ? 0 : 51;
    }
}
