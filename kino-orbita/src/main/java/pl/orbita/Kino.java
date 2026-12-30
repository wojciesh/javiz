package pl.orbita;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class Kino {
    public static void main(String[] argumenty) {
        SpringApplication.run(Kino.class, argumenty);
    }
}
