package demo.gateway;

@SpringBootApplication class Gateway {}

@RestController
@RequestMapping("/api")
class GatewayController {
    private BillingClient client;
    @GetMapping("/checkout/{id}")
    void checkout(String id) { client.invoice(id); }

    @GetMapping("/local")
    void local() { work(); }

    void work() { work(); }

    @PostMapping("/done")
    void callback() { checkout("retry"); }
}

@FeignClient(name = "billing", path = "/v1")
interface BillingClient {
    @GetMapping("/invoices/{invoiceId}")
    String invoice(String invoiceId);
}
