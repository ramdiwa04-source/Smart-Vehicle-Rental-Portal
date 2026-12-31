package com.svportal.controller;

import com.svportal.model.RentalShop;
import com.svportal.model.Vehicle;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/shops")
public class ShopController {

    private final RentalShopRepository shops;
    private final VehicleRepository vehicles;

    public ShopController(RentalShopRepository shops, VehicleRepository vehicles) {
        this.shops = shops;
        this.vehicles = vehicles;
    }

    /** Public listing: only ADMIN-approved shops are visible. */
    @GetMapping
    public List<Map<String, Object>> approvedShops(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String city
    ) {
        String qNorm = q == null ? "" : q.trim().toLowerCase();
        String cityNorm = city == null ? "" : city.trim().toLowerCase();
        return shops.findByStatusOrderByIdDesc("APPROVED").stream()
            .filter(s -> qNorm.isBlank()
                || s.getName().toLowerCase().contains(qNorm)
                || (s.getCity() != null && s.getCity().toLowerCase().contains(qNorm))
                || (s.getDescription() != null && s.getDescription().toLowerCase().contains(qNorm)))
            .filter(s -> cityNorm.isBlank()
                || (s.getCity() != null && s.getCity().toLowerCase().contains(cityNorm)))
            .map(s -> Map.<String, Object>of(
                "id", s.getId(),
                "name", s.getName(),
                "city", s.getCity(),
                "address", s.getAddress() == null ? "" : s.getAddress(),
                "phone", s.getPhone() == null ? "" : s.getPhone(),
                "description", s.getDescription() == null ? "" : s.getDescription(),
                "status", s.getStatus(),
                "vehicleCount", vehicles.countByShopId(s.getId())
            ))
            .collect(Collectors.toList());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> shopDetail(@PathVariable Long id) {
        RentalShop shop = shops.findById(id).orElse(null);
        if (shop == null || !"APPROVED".equalsIgnoreCase(shop.getStatus())) {
            return ResponseEntity.notFound().build();
        }
        List<Vehicle> fleet = vehicles.findByShopIdAndAvailableTrue(shop.getId());
        return ResponseEntity.ok(Map.of(
            "shop", shop,
            "vehicles", fleet
        ));
    }
}
