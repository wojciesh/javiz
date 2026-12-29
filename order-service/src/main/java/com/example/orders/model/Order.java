package com.example.orders.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.math.BigDecimal;

@Entity
@Table(name = "orders")
@Getter @Setter @Builder
@NoArgsConstructor @AllArgsConstructor
public class Order {
    @Id @GeneratedValue
    private Long id;
    private Instant createdAt;
    private BigDecimal total;
    @Enumerated(EnumType.STRING)
    private OrderStatus status;

    public BigDecimal getTotal() {
        return total;
    }
}
