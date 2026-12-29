package com.svportal.repository;
import com.svportal.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface BookingRepository extends JpaRepository<Booking,Long> {
 List<Booking> findByCustomerIdOrderByIdDesc(Long customerId);
}
