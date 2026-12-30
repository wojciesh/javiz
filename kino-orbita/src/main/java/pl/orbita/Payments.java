package pl.orbita;

import java.util.UUID;

public interface Payments {
    boolean charge(UUID order, int grosze, boolean approved);
}
