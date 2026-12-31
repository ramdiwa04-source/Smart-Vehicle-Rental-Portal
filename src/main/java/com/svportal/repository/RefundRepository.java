package com.svportal.repository;

import com.svportal.model.Refund;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefundRepository extends JpaRepository<Refund, Long> {
    List<Refund> findByBookingIdOrderByIdDesc(Long bookingId);
    List<Refund> findByPaymentIdOrderByIdDesc(Long paymentId);
}
