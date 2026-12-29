package demo.delivery;

@SpringBootApplication class Delivery {}

@Component
class DeliveryListener {
    private RestClient restClient;

    @KafkaListener(topics="reserved")
    void accept(String message) {
        restClient.post().uri("http://gateway/api/done").retrieve();
    }
}
