package com.example.orders.service;

import com.example.orders.model.Order;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Async;

@Service
@Slf4j
public class NotificationService {
    @Async
    public void sendConfirmation(Order order) {
        log.info("Confirmation for order {}", order.getId());
    }

    @Async
    public void sendCancellation(Order order) {
        log.info("Cancellation for order {}", order.getId());
    }

    @Async
    public void sendReminder(Order order) {
        log.info("Reminder for order {}", order.getId());
    }
}
