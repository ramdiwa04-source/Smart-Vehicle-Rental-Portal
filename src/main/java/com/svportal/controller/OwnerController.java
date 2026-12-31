package com.svportal.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.svportal.model.Booking;
import com.svportal.model.Payment;
import com.svportal.model.Refund;
import com.svportal.model.RentalShop;
import com.svportal.model.Vehicle;
import com.svportal.repository.BookingRepository;
import com.svportal.repository.PaymentRepository;
import com.svportal.repository.RefundRepository;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import com.svportal.service.BookingRules;
import com.svportal.service.RazorpayService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/owner")
@PreAuthorize("hasRole('SHOP_OWNER')")
public class OwnerController {

    private final RentalShopRepository shops;
    private final VehicleRepository vehicles;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final RefundRepository refunds;
    private final RazorpayService razorpay;

    public OwnerController(
        RentalShopRepository shops,
        VehicleRepository vehicles,
        BookingRepository bookings,
        PaymentRepository payments,
        RefundRepository refunds,
        RazorpayService razorpay
    ) {
        this.shops = shops;
        this.vehicles = vehicles;
        this.bookings = bookings;
        this.payments = payments;
        this.refunds = refunds;
        this.razorpay = razorpay;
    }

    private Long currentOwnerId(Authentication auth) {
        return Long.parseLong(auth.getName());
    }

    private Optional<RentalShop> myShop(Authentication auth) {
        return shops.findFirstByOwnerId(currentOwnerId(auth));
    }

    @GetMapping("/shop")
    public ResponseEntity<?> getShop(Authentication auth) {
        return myShop(auth)
            .<ResponseEntity<?>>map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.ok(Map.of("registered", false)));
    }

    @PostMapping("/shop")
    public ResponseEntity<?> registerShop(@RequestBody RentalShop incoming, Authentication auth) {
        Long ownerId = currentOwnerId(auth);
        if (shops.findFirstByOwnerId(ownerId).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "You already have a registered rental shop"));
        }
        if (incoming.getName() == null || incoming.getName().isBlank() || incoming.getCity() == null || incoming.getCity().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Shop name and city are required"));
        }
        RentalShop shop = new RentalShop();
        shop.setOwnerId(ownerId);
        shop.setName(incoming.getName().trim());
        shop.setCity(incoming.getCity().trim());
        shop.setAddress(incoming.getAddress());
        shop.setPhone(incoming.getPhone());
        shop.setDescription(incoming.getDescription());
        shop.setLicenseNumber(incoming.getLicenseNumber());
        shop.setDocumentUrl(incoming.getDocumentUrl());
        shop.setStatus("PENDING");
        shop.setRejectionReason(null);
        return ResponseEntity.ok(shops.save(shop));
    }

    @PutMapping("/shop")
    public ResponseEntity<?> updateShop(@RequestBody RentalShop incoming, Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        if (shop == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Register your shop first"));
        }
        if (incoming.getName() != null && !incoming.getName().isBlank()) shop.setName(incoming.getName().trim());
        if (incoming.getCity() != null && !incoming.getCity().isBlank()) shop.setCity(incoming.getCity().trim());
        shop.setAddress(incoming.getAddress());
        shop.setPhone(incoming.getPhone());
        shop.setDescription(incoming.getDescription());
        shop.setLicenseNumber(incoming.getLicenseNumber());
        shop.setDocumentUrl(incoming.getDocumentUrl());
        if ("REJECTED".equalsIgnoreCase(shop.getStatus())) {
            shop.setStatus("PENDING");
            shop.setRejectionReason(null);
        }
        return ResponseEntity.ok(shops.save(shop));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard(Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        if (shop == null) {
            return ResponseEntity.ok(Map.ofEntries(
                Map.entry("shopRegistered", false),
                Map.entry("shopStatus", "NOT_REGISTERED"),
                Map.entry("vehicleCount", 0),
                Map.entry("totalBookings", 0),
                Map.entry("bookingCount", 0),
                Map.entry("pendingApproval", 0),
                Map.entry("confirmedBookings", 0),
                Map.entry("ongoingRentals", 0),
                Map.entry("completedRentals", 0),
                Map.entry("rejectedBookings", 0),
                Map.entry("totalEarnings", BigDecimal.ZERO),
                Map.entry("pendingCashCollection", BigDecimal.ZERO)
            ));
        }
        List<Booking> all = bookings.findByShopIdOrderByIdDesc(shop.getId());
        long pending = all.stream().filter(b -> "PENDING_OWNER_APPROVAL".equalsIgnoreCase(b.getStatus()) || "PENDING".equalsIgnoreCase(b.getStatus())).count();
        long confirmed = all.stream().filter(b -> "CONFIRMED".equalsIgnoreCase(b.getStatus()) || "APPROVED".equalsIgnoreCase(b.getStatus())).count();
        long ongoing = all.stream().filter(b -> "ONGOING".equalsIgnoreCase(b.getStatus())).count();
        long completed = all.stream().filter(b -> "COMPLETED".equalsIgnoreCase(b.getStatus())).count();
        long rejected = all.stream().filter(b -> "REJECTED".equalsIgnoreCase(b.getStatus())).count();

        BigDecimal earnings = all.stream()
            .filter(b -> "PAID".equalsIgnoreCase(b.getPaymentStatus()))
            .map(b -> b.getTotalAmount() == null ? BigDecimal.ZERO : b.getTotalAmount())
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal pendingCash = all.stream()
            .filter(b -> "CASH".equalsIgnoreCase(b.getPaymentMethod())
                && ("UNPAID".equalsIgnoreCase(b.getPaymentStatus()) || "PENDING".equalsIgnoreCase(b.getPaymentStatus()))
                && ("CONFIRMED".equalsIgnoreCase(b.getStatus()) || "ONGOING".equalsIgnoreCase(b.getStatus()) || "COMPLETED".equalsIgnoreCase(b.getStatus())))
            .map(b -> b.getTotalAmount() == null ? BigDecimal.ZERO : b.getTotalAmount())
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        return ResponseEntity.ok(Map.ofEntries(
            Map.entry("shopRegistered", true),
            Map.entry("shopName", shop.getName()),
            Map.entry("shopStatus", shop.getStatus()),
            Map.entry("rejectionReason", shop.getRejectionReason() == null ? "" : shop.getRejectionReason()),
            Map.entry("vehicleCount", vehicles.countByShopId(shop.getId())),
            Map.entry("totalBookings", all.size()),
            Map.entry("bookingCount", all.size()),
            Map.entry("pendingApproval", pending),
            Map.entry("confirmedBookings", confirmed),
            Map.entry("ongoingRentals", ongoing),
            Map.entry("completedRentals", completed),
            Map.entry("rejectedBookings", rejected),
            Map.entry("totalEarnings", earnings),
            Map.entry("pendingCashCollection", pendingCash)
        ));
    }

    @GetMapping("/vehicles")
    public ResponseEntity<?> myVehicles(Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        if (shop == null) return ResponseEntity.ok(List.of());
        return ResponseEntity.ok(vehicles.findByShopIdOrderByIdDesc(shop.getId()));
    }

    @PostMapping("/vehicles")
    public ResponseEntity<?> addVehicle(@RequestBody Vehicle incoming, Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        if (shop == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Register your rental shop before adding vehicles"));
        }
        Vehicle v = new Vehicle();
        v.setShopId(shop.getId());
        v.setVehicleType("BIKE".equalsIgnoreCase(incoming.getVehicleType()) ? "BIKE" : "CAR");
        v.setBrand(incoming.getBrand());
        v.setModel(incoming.getModel());
        v.setCategory(incoming.getCategory());
        v.setFuelType(incoming.getFuelType());
        v.setTransmission(incoming.getTransmission());
        v.setSeats(Math.max(1, incoming.getSeats()));
        v.setPricePerDay(incoming.getPricePerDay());
        v.setImageUrl(incoming.getImageUrl());
        v.setLocation(incoming.getLocation() == null || incoming.getLocation().isBlank() ? shop.getCity() : incoming.getLocation());
        v.setAvailable(incoming.isAvailable());
        return ResponseEntity.ok(vehicles.save(v));
    }

    @PutMapping("/vehicles/{id}")
    public ResponseEntity<?> updateVehicle(@PathVariable Long id, @RequestBody Vehicle incoming, Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        Vehicle v = vehicles.findById(id).orElse(null);
        if (shop == null || v == null || !shop.getId().equals(v.getShopId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Vehicle not found in your shop"));
        }
        v.setVehicleType("BIKE".equalsIgnoreCase(incoming.getVehicleType()) ? "BIKE" : "CAR");
        v.setBrand(incoming.getBrand());
        v.setModel(incoming.getModel());
        v.setCategory(incoming.getCategory());
        v.setFuelType(incoming.getFuelType());
        v.setTransmission(incoming.getTransmission());
        v.setSeats(Math.max(1, incoming.getSeats()));
        v.setPricePerDay(incoming.getPricePerDay());
        v.setImageUrl(incoming.getImageUrl());
        v.setLocation(incoming.getLocation());
        v.setAvailable(incoming.isAvailable());
        return ResponseEntity.ok(vehicles.save(v));
    }

    @DeleteMapping("/vehicles/{id}")
    public ResponseEntity<?> deleteVehicle(@PathVariable Long id, Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        Vehicle v = vehicles.findById(id).orElse(null);
        if (shop == null || v == null || !shop.getId().equals(v.getShopId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Vehicle not found in your shop"));
        }
        vehicles.deleteById(id);
        return ResponseEntity.ok(Map.of("deleted", id));
    }

    @GetMapping("/bookings")
    public ResponseEntity<?> myBookings(Authentication auth) {
        RentalShop shop = myShop(auth).orElse(null);
        if (shop == null) return ResponseEntity.ok(List.of());
        return ResponseEntity.ok(bookings.findByShopIdOrderByIdDesc(shop.getId()));
    }

    @PatchMapping("/bookings/{id}/status")
    public ResponseEntity<?> updateBookingStatus(
        @PathVariable Long id,
        @RequestParam String value,
        @RequestParam(required = false) String reason,
        Authentication auth
    ) {
        RentalShop shop = myShop(auth).orElse(null);
        Booking b = bookings.findById(id).orElse(null);
        if (shop == null || b == null || !shop.getId().equals(b.getShopId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Booking not found in your shop"));
        }

        String next = value == null ? "" : value.trim().toUpperCase();
        if ("APPROVED".equals(next)) next = "CONFIRMED";

        if (!BookingRules.canTransition(b.getStatus(), next)) {
            return ResponseEntity.badRequest().body(Map.of(
                "message", "Invalid transition from " + b.getStatus() + " to " + next
            ));
        }

        if ("CONFIRMED".equals(next)) {
            boolean overlap = bookings.existsByVehicleIdAndIdNotAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
                b.getVehicleId(), b.getId(), BookingRules.BLOCKING_STATUSES, b.getReturnDate(), b.getPickupDate()
            );
            if (overlap) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Overlapping confirmed/ongoing booking exists for this vehicle"));
            }
        }

        b.setStatus(next);
        if ("REJECTED".equals(next)) {
            b.setRejectionReason(reason == null ? "" : reason.trim());
            // Initiate refund separately if customer already paid online
            if ("ONLINE".equalsIgnoreCase(b.getPaymentMethod()) && "PAID".equalsIgnoreCase(b.getPaymentStatus())) {
                payments.findFirstByBookingIdOrderByIdDesc(b.getId()).ifPresent(p -> {
                    Refund r = new Refund();
                    r.setPaymentId(p.getId());
                    r.setBookingId(b.getId());
                    r.setAmount(p.getAmount());
                    r.setReason(reason == null || reason.isBlank() ? "Rejected by shop owner" : reason.trim());
                    r.setStatus("REFUND_PENDING");
                    if (razorpay.isConfigured() && p.getGatewayPaymentId() != null) {
                        try {
                            JsonNode gw = razorpay.initiateRefund(p.getGatewayPaymentId(), p.getAmount(), "vl-refund-" + b.getId());
                            if (gw != null && gw.hasNonNull("id")) {
                                r.setGatewayRefundId(gw.get("id").asText());
                                if ("processed".equalsIgnoreCase(gw.path("status").asText(""))) {
                                    r.setStatus("PROCESSED");
                                    p.setStatus("REFUNDED");
                                    b.setPaymentStatus("REFUNDED");
                                    refunds.save(r);
                                    payments.save(p);
                                    return;
                                }
                            }
                        } catch (Exception ignored) {
                            // Keep REFUND_PENDING until gateway confirms
                        }
                    }
                    p.setStatus("REFUND_PENDING");
                    b.setPaymentStatus("REFUND_PENDING");
                    refunds.save(r);
                    payments.save(p);
                });
            }
        }
        return ResponseEntity.ok(bookings.save(b));
    }

    /** Record actual cash collection for a CASH booking. */
    @PostMapping("/bookings/{id}/cash-payment")
    public ResponseEntity<?> recordCashPayment(
        @PathVariable Long id,
        @RequestBody(required = false) Map<String, Object> body,
        Authentication auth
    ) {
        RentalShop shop = myShop(auth).orElse(null);
        Booking b = bookings.findById(id).orElse(null);
        if (shop == null || b == null || !shop.getId().equals(b.getShopId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Booking not found in your shop"));
        }
        if (!"CASH".equalsIgnoreCase(b.getPaymentMethod())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Only Cash on Pickup bookings can be recorded here"));
        }
        if ("PAID".equalsIgnoreCase(b.getPaymentStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Cash payment is already recorded"));
        }
        if ("REJECTED".equalsIgnoreCase(b.getStatus()) || "CANCELLED".equalsIgnoreCase(b.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Cannot collect cash on a rejected or cancelled booking"));
        }

        String ref = body != null && body.get("paymentReference") != null && !String.valueOf(body.get("paymentReference")).isBlank()
            ? String.valueOf(body.get("paymentReference")).trim()
            : BookingRules.generatePaymentRef();

        Payment payment = payments.findFirstByBookingIdOrderByIdDesc(b.getId()).orElseGet(() -> {
            Payment np = new Payment();
            np.setBookingId(b.getId());
            np.setMethod("CASH");
            np.setAmount(b.getTotalAmount());
            np.setCurrency("INR");
            return np;
        });

        payment.setPaymentReference(ref);
        payment.setAmount(b.getTotalAmount());
        payment.setStatus("PAID");
        payment.setRecordedBy("OWNER#" + currentOwnerId(auth));
        payment.setPaidAt(Instant.now());
        payments.save(payment);

        b.setPaymentStatus("PAID");
        bookings.save(b);

        return ResponseEntity.ok(Map.of(
            "bookingId", b.getId(),
            "paymentReference", payment.getPaymentReference(),
            "amount", payment.getAmount(),
            "recordedBy", payment.getRecordedBy(),
            "paidAt", payment.getPaidAt().toString(),
            "paymentStatus", "PAID"
        ));
    }
}
