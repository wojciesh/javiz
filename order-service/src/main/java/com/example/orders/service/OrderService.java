package com.example.orders.service;

import com.example.orders.client.PaymentClient;
import com.example.orders.model.*;
import com.example.orders.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class OrderService {
    private final OrderRepository orderRepository;
    private final PaymentClient paymentClient;
    private final NotificationService notificationService;

    @Transactional
    public Order createOrder(Order order) {
        BigDecimal total = order.getTotal();
        if (total == null || total.signum() < 0) {
            throw new IllegalArgumentException("Nieprawidłowa kwota zamówienia");
        }
        order.setStatus(OrderStatus.PENDING);
        order.setCreatedAt(Instant.now());
        Order saved = orderRepository.save(order);
        if (total.signum() > 0) {
            paymentClient.charge(saved.getId(), total);
        }
        notificationService.sendConfirmation(saved);
        return saved;
    }

    public Order getOrder(Long id) {
        return orderRepository.findById(id).orElseThrow();
    }

    @Transactional
    public void cancelOrder(Long id) {
        Order order = getOrder(id);
        paymentClient.refund(id);
        order.setStatus(OrderStatus.CANCELLED);
        notificationService.sendCancellation(order);
    }

    @Transactional
    public void expireOrders() {
        Instant limit = Instant.now().minusSeconds(3600);
        orderRepository.findPending(limit).forEach(order -> order.setStatus(OrderStatus.EXPIRED));
    }

    public void sendReminders() {
        orderRepository.findPending(Instant.now()).forEach(notificationService::sendReminder);
    }
}
