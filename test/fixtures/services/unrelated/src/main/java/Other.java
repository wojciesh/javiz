package demo.other;

@SpringBootApplication class Other {}
@RestController
class OtherController {
    private RestClient client;
    @GetMapping("/v1/invoices/{invoiceId}")
    String unrelated(String invoiceId) { return ""; }

    @GetMapping("/ambiguous")
    void invoke() {
        client.get().uri("/v1/invoices/{id}", 12).retrieve();
    }
}

@RestController
class BookingController {
    private BookingService booking;

    @PostMapping("/booking")
    ResponseEntity<String> book(@RequestBody String input) {
        if (input.isBlank()) return ResponseEntity.badRequest().build();
        if (booking.exists()) return ResponseEntity.noContent().build();
        try {
            booking.save(booking.validate(input), booking.price());
            booking.reserve(); booking.reserve();
            for (String item : input.split(",")) booking.process(item);
            booking.notifyUser();
            return ResponseEntity.status(HttpStatus.CREATED).body(input);
        } catch (Exception ex) {
            booking.cancel();
            throw ex;
        } finally {
            booking.release();
        }
    }

    @DeleteMapping("/booking")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove() { booking.cancel(); }

    @PostMapping("/dispatch")
    void dispatch(String kind, boolean insured) {
        switch (kind) {
            case "error" -> throw new IllegalArgumentException(kind);
            case "express" -> booking.reserve();
            case "manual" -> {
                if (insured) booking.validate(kind);
                else booking.process(kind);
            }
            default -> booking.cancel();
        }
        booking.release();
    }
}

@Service
class BookingService {
    boolean exists() { return false; }
    String validate(String input) { return input.trim(); }
    int price() { return 100; }
    void save(String value, int price) {}
    void reserve() {}
    void process(String item) {}
    @Async void notifyUser() { email(); }
    void email() {}
    void release() {}
    void cancel() {}
}
