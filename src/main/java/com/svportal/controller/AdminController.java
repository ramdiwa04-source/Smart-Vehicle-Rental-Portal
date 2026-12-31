package com.svportal.controller;

import com.svportal.model.Booking;
import com.svportal.model.Customer;
import com.svportal.model.RentalShop;
import com.svportal.model.Vehicle;
import com.svportal.repository.BookingRepository;
import com.svportal.repository.CustomerRepository;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private static final Set<String> VALID_SHOP_STATUSES = Set.of("PENDING", "APPROVED", "REJECTED");
    private static final Set<String> VALID_BOOKING_STATUSES = Set.of("PENDING", "PENDING_OWNER_APPROVAL", "APPROVED", "CONFIRMED", "ONGOING", "REJECTED", "CANCELLED", "COMPLETED");

    private final CustomerRepository customers;
    private final RentalShopRepository shops;
    private final VehicleRepository vehicles;
    private final BookingRepository bookings;

    public AdminController(
        CustomerRepository customers,
        RentalShopRepository shops,
        VehicleRepository vehicles,
        BookingRepository bookings
    ) {
        this.customers = customers;
        this.shops = shops;
        this.vehicles = vehicles;
        this.bookings = bookings;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        List<Booking> allBookings = bookings.findAllByOrderByIdDesc();
        BigDecimal totalRevenue = allBookings.stream()
            .filter(b -> "APPROVED".equalsIgnoreCase(b.getStatus()) || "COMPLETED".equalsIgnoreCase(b.getStatus()) || "PAID".equalsIgnoreCase(b.getPaymentStatus()))
            .map(b -> b.getTotalAmount() == null ? BigDecimal.ZERO : b.getTotalAmount())
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        return Map.of(
            "totalUsers", customers.count(),
            "totalCustomers", customers.countByRole("CUSTOMER"),
            "totalOwners", customers.countByRole("SHOP_OWNER"),
            "pendingShops", shops.countByStatus("PENDING"),
            "approvedShops", shops.countByStatus("APPROVED"),
            "rejectedShops", shops.countByStatus("REJECTED"),
            "totalVehicles", vehicles.count(),
            "totalBookings", allBookings.size(),
            "totalRevenue", totalRevenue
        );
    }

    @GetMapping("/shops")
    public List<RentalShop> allShops(@RequestParam(required = false) String status) {
        if (status != null && !status.isBlank()) {
            return shops.findByStatusOrderByIdDesc(status.trim().toUpperCase());
        }
        return shops.findAll();
    }

    @PatchMapping("/shops/{id}/status")
    public ResponseEntity<?> updateShopStatus(
        @PathVariable Long id,
        @RequestParam String value,
        @RequestParam(required = false) String reason
    ) {
        String normalized = value == null ? "" : value.trim().toUpperCase();
        if (!VALID_SHOP_STATUSES.contains(normalized)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid shop status"));
        }
        RentalShop shop = shops.findById(id).orElse(null);
        if (shop == null) return ResponseEntity.notFound().build();
        shop.setStatus(normalized);
        shop.setRejectionReason("REJECTED".equals(normalized) ? (reason == null ? "" : reason.trim()) : null);
        return ResponseEntity.ok(shops.save(shop));
    }

    @GetMapping("/users")
    public List<Customer> allUsers(@RequestParam(required = false) String role) {
        if (role != null && !role.isBlank()) {
            return customers.findByRoleOrderByIdDesc(role.trim().toUpperCase());
        }
        return customers.findAll();
    }

    @PatchMapping("/users/{id}/active")
    public ResponseEntity<?> toggleUserActive(@PathVariable Long id, @RequestParam boolean active, Authentication auth) {
        Long adminId = Long.parseLong(auth.getName());
        if (adminId.equals(id) && !active) {
            return ResponseEntity.badRequest().body(Map.of("message", "Admin cannot deactivate own account"));
        }
        Customer u = customers.findById(id).orElse(null);
        if (u == null) return ResponseEntity.notFound().build();
        u.setActive(active);
        return ResponseEntity.ok(customers.save(u));
    }

    @GetMapping("/vehicles")
    public List<Vehicle> allVehicles() {
        return vehicles.findAll();
    }

    @PatchMapping("/vehicles/{id}/availability")
    public ResponseEntity<?> toggleVehicleAvailability(@PathVariable Long id, @RequestParam boolean available) {
        Vehicle v = vehicles.findById(id).orElse(null);
        if (v == null) return ResponseEntity.notFound().build();
        v.setAvailable(available);
        return ResponseEntity.ok(vehicles.save(v));
    }

    @DeleteMapping("/vehicles/{id}")
    public ResponseEntity<?> deleteVehicle(@PathVariable Long id) {
        if (!vehicles.existsById(id)) return ResponseEntity.notFound().build();
        vehicles.deleteById(id);
        return ResponseEntity.ok(Map.of("deleted", id));
    }

    @GetMapping("/bookings")
    public List<Booking> allBookings() {
        return bookings.findAllByOrderByIdDesc();
    }

    @PatchMapping("/bookings/{id}/status")
    public ResponseEntity<?> updateBookingStatus(@PathVariable Long id, @RequestParam String value) {
        String normalized = value == null ? "" : value.trim().toUpperCase();
        if (!VALID_BOOKING_STATUSES.contains(normalized)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid booking status"));
        }
        Booking b = bookings.findById(id).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();
        b.setStatus("APPROVED".equals(normalized) ? "CONFIRMED" : normalized);
        // Never fabricate PAID on approval or REFUNDED without gateway confirmation
        if (("REJECTED".equals(normalized) || "CANCELLED".equals(normalized))
            && "ONLINE".equalsIgnoreCase(b.getPaymentMethod())
            && "PAID".equalsIgnoreCase(b.getPaymentStatus())) {
            b.setPaymentStatus("REFUND_PENDING");
        }
        return ResponseEntity.ok(bookings.save(b));
    }
}
