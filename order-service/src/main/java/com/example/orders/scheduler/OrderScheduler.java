package com.example.orders.scheduler;

import com.example.orders.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class OrderScheduler {
    private final OrderService orderService;

    @Scheduled(cron = "0 */15 * * * *")
    public void expireOrders() {
        orderService.expireOrders();
    }

    @Scheduled(cron = "0 0 9 * * MON-FRI")
    public void sendReminders() {
        orderService.sendReminders();
    }
}
