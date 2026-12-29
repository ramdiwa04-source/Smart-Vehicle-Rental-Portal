package drive.repository;

import drive.entity.Booking;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;

public interface Bookings extends JpaRepository<Booking, Long> {
  boolean existsByVehicleIdAndPickupLessThanAndDropoffGreaterThanAndStatusIn(
    long vehicle,
    LocalDateTime end,
    LocalDateTime start,
    java.util.Collection<String> states
  );
}
