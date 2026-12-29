package com.example.orders.client;

import java.math.BigDecimal;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class PaymentClient {
    private final RestClient client = RestClient.create("http://localhost:9001");

    public void charge(Long id, BigDecimal amount) {
        client.post().uri("/charges/{id}", id).body(amount).retrieve().toBodilessEntity();
    }

    public void refund(Long id) {
        client.post().uri("/refunds/{id}", id).retrieve().toBodilessEntity();
    }
}
