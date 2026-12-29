package demo.billing;

@SpringBootApplication class Billing {}

@RestController
class BillingController {
    @Value("${stock.url}")
    String stock;
    private RestTemplate http;

    @GetMapping("/v1/invoices/{id}")
    String invoice(String id) {
        return http.postForObject(stock + "/reserve", id, String.class);
    }
}
