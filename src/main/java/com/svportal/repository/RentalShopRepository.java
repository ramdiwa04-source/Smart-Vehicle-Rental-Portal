package com.svportal.repository;

import com.svportal.model.RentalShop;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RentalShopRepository extends JpaRepository<RentalShop, Long> {
    Optional<RentalShop> findFirstByOwnerId(Long ownerId);
    List<RentalShop> findByOwnerId(Long ownerId);
    List<RentalShop> findByStatusOrderByIdDesc(String status);
    List<RentalShop> findByStatusIgnoreCase(String status);
    long countByStatus(String status);
}
