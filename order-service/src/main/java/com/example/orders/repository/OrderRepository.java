package com.example.orders.repository;

import com.example.orders.model.Order;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import java.time.Instant;

public interface OrderRepository extends JpaRepository<Order, Long> {
    Order save(Order order);
    Optional<Order> findById(Long id);

    @Query("select o from Order o where o.status = 'PENDING' and o.createdAt < :before")
    List<Order> findPending(Instant before);
}
