package demo.stock;

@SpringBootApplication class Stock {}
@RestController
class StockController {
    private KafkaTemplate<String, String> kafkaTemplate;
    @PostMapping("/reserve")
    void reserve() {
        kafkaTemplate.send("reserved", "done");
    }

    @GetMapping("/reserve")
    void read() {}
}
