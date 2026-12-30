package pl.orbita;

import java.util.UUID;

public interface Platnosci {
    boolean pobierzOplate(UUID zamowienie, int grosze, boolean zatwierdzono);
}
