package com.svportal.repository;

import com.svportal.model.Booking;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByCustomerIdOrderByIdDesc(Long customerId);
    List<Booking> findByShopIdOrderByIdDesc(Long shopId);
    List<Booking> findAllByOrderByIdDesc();
    long countByShopId(Long shopId);

    List<Booking> findByVehicleIdAndStatusIn(Long vehicleId, Collection<String> statuses);

    boolean existsByVehicleIdAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
        Long vehicleId,
        Collection<String> statuses,
        LocalDate returnDate,
        LocalDate pickupDate
    );

    boolean existsByVehicleIdAndIdNotAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
        Long vehicleId,
        Long excludedId,
        Collection<String> statuses,
        LocalDate returnDate,
        LocalDate pickupDate
    );
}
