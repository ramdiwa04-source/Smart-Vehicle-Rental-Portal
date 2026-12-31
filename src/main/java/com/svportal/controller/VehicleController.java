package com.svportal.controller;

import com.svportal.model.RentalShop;
import com.svportal.model.Vehicle;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleRepository repo;
    private final RentalShopRepository shops;

    public VehicleController(VehicleRepository repo, RentalShopRepository shops) {
        this.repo = repo;
        this.shops = shops;
    }

    /** Public listing: only available vehicles belonging to ADMIN-approved shops (or legacy unassigned rows). */
    @GetMapping
    public List<Vehicle> all(
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String vehicleType,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) Long shopId
    ) {
        Set<Long> approvedShopIds = shops.findByStatusIgnoreCase("APPROVED").stream()
            .map(RentalShop::getId)
            .collect(Collectors.toSet());

        String catNorm = category == null ? "" : category.trim().toLowerCase();
        String typeNorm = vehicleType == null ? "" : vehicleType.trim().toUpperCase();
        String qNorm = q == null ? "" : q.trim().toLowerCase();

        return repo.findByAvailableTrue().stream()
            .filter(v -> v.getShopId() == null || approvedShopIds.contains(v.getShopId()))
            .filter(v -> shopId == null || shopId.equals(v.getShopId()))
            .filter(v -> typeNorm.isBlank() || typeNorm.equals(v.getVehicleType().toUpperCase()))
            .filter(v -> catNorm.isBlank()
                || (v.getCategory() != null && v.getCategory().toLowerCase().contains(catNorm)))
            .filter(v -> qNorm.isBlank()
                || (v.getBrand() != null && v.getBrand().toLowerCase().contains(qNorm))
                || (v.getModel() != null && v.getModel().toLowerCase().contains(qNorm))
                || (v.getCategory() != null && v.getCategory().toLowerCase().contains(qNorm))
                || (v.getLocation() != null && v.getLocation().toLowerCase().contains(qNorm)))
            .collect(Collectors.toList());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Vehicle> one(@PathVariable Long id) {
        return repo.findById(id).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public Vehicle create(@RequestBody Vehicle v) {
        if (v.getVehicleType() == null || v.getVehicleType().isBlank()) v.setVehicleType("CAR");
        return repo.save(v);
    }

    @PutMapping("/{id}")
    public Vehicle update(@PathVariable Long id, @RequestBody Vehicle v) {
        v.setId(id);
        if (v.getVehicleType() == null || v.getVehicleType().isBlank()) v.setVehicleType("CAR");
        return repo.save(v);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        repo.deleteById(id);
    }
}
