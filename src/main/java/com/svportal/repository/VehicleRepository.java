package com.svportal.repository;

import com.svportal.model.Vehicle;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VehicleRepository extends JpaRepository<Vehicle, Long> {
    List<Vehicle> findByAvailableTrue();
    List<Vehicle> findByCategoryContainingIgnoreCaseAndAvailableTrue(String category);
    List<Vehicle> findByShopIdOrderByIdDesc(Long shopId);
    List<Vehicle> findByShopIdAndAvailableTrue(Long shopId);
    long countByShopId(Long shopId);
}
