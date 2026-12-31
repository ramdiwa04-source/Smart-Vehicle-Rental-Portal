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
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final RentalShopRepository shops;
    private final PaymentRepository payments;
    private final RefundRepository refunds;
    private final RazorpayService razorpay;

    public BookingController(
        BookingRepository bookings,
        VehicleRepository vehicles,
        RentalShopRepository shops,
        PaymentRepository payments,
        RefundRepository refunds,
        RazorpayService razorpay
    ) {
        this.bookings = bookings;
        this.vehicles = vehicles;
        this.shops = shops;
        this.payments = payments;
        this.refunds = refunds;
        this.razorpay = razorpay;
    }

    /** Public quote endpoint: authoritative server-side price breakdown. */
    @PostMapping("/quote")
    public ResponseEntity<?> quote(@RequestBody Map<String, Object> body) {
        try {
            Long vehicleId = Long.valueOf(String.valueOf(body.get("vehicleId")));
            LocalDate pickup = LocalDate.parse(String.valueOf(body.get("pickupDate")));
            LocalDate dropoff = LocalDate.parse(String.valueOf(body.get("returnDate")));

            Vehicle v = vehicles.findById(vehicleId).orElse(null);
            if (v == null || !v.isAvailable()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Vehicle is not available"));
            }
            if (pickup.isBefore(LocalDate.now())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Pickup date cannot be in the past"));
            }
            BookingRules.PriceBreakdown p = BookingRules.calculatePrice(v.getPricePerDay(), pickup, dropoff);
            boolean overlap = bookings.existsByVehicleIdAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
                vehicleId, BookingRules.BLOCKING_STATUSES, dropoff, pickup
            );
            return ResponseEntity.ok(Map.of(
                "vehicleId", vehicleId,
                "rentalDays", p.rentalDays(),
                "dailyRate", p.dailyRate(),
                "subtotalAmount", p.subtotalAmount(),
                "taxAmount", p.taxAmount(),
                "platformFee", p.platformFee(),
                "totalAmount", p.totalAmount(),
                "available", !overlap
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage() == null ? "Invalid quote request" : ex.getMessage()));
        }
    }

    /** Public blocked dates endpoint for a vehicle (confirmed & ongoing bookings). */
    @GetMapping("/vehicle/{vehicleId}/booked-dates")
    public List<Map<String, String>> bookedDates(@PathVariable Long vehicleId) {
        return bookings.findByVehicleIdAndStatusIn(vehicleId, BookingRules.BLOCKING_STATUSES).stream()
            .map(b -> Map.of(
                "pickupDate", b.getPickupDate().toString(),
                "returnDate", b.getReturnDate().toString(),
                "status", b.getStatus()
            ))
            .collect(Collectors.toList());
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Booking b, Authentication auth) {
        Long sessionUserId = Long.parseLong(auth.getName());
        Vehicle v = vehicles.findById(b.getVehicleId()).orElse(null);
        if (v == null || !v.isAvailable()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vehicle is not available"));
        }
        if (v.getShopId() != null) {
            RentalShop shop = shops.findById(v.getShopId()).orElse(null);
            if (shop == null || !"APPROVED".equalsIgnoreCase(shop.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("message", "This rental shop is not currently approved"));
            }
        }
        if (b.getPickupDate() == null || b.getReturnDate() == null || !b.getReturnDate().isAfter(b.getPickupDate())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Return date must be after pickup date"));
        }
        if (b.getPickupDate().isBefore(LocalDate.now())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Pickup date cannot be in the past"));
        }
        if (bookings.existsByVehicleIdAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
            v.getId(), BookingRules.BLOCKING_STATUSES, b.getReturnDate(), b.getPickupDate()
        )) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "This vehicle is already booked for the selected dates"));
        }

        String method = "ONLINE".equalsIgnoreCase(b.getPaymentMethod()) ? "ONLINE" : "CASH";
        BookingRules.PriceBreakdown price = BookingRules.calculatePrice(v.getPricePerDay(), b.getPickupDate(), b.getReturnDate());

        Booking created = new Booking();
        created.setBookingReference(BookingRules.generateBookingRef());
        // Always derive customer ownership, shop ID, and pricing server-side
        created.setCustomerId(sessionUserId);
        created.setShopId(v.getShopId());
        created.setVehicleId(v.getId());
        created.setPickupDate(b.getPickupDate());
        created.setReturnDate(b.getReturnDate());
        created.setPickupTime(b.getPickupTime());
        created.setReturnTime(b.getReturnTime());
        created.setPickupLocation(b.getPickupLocation());
        created.setReturnLocation(b.getReturnLocation() == null || b.getReturnLocation().isBlank() ? b.getPickupLocation() : b.getReturnLocation());
        created.setCustomerPhone(b.getCustomerPhone());
        created.setNotes(b.getNotes());
        created.setRentalDays(price.rentalDays());
        created.setDailyRate(price.dailyRate());
        created.setSubtotalAmount(price.subtotalAmount());
        created.setTaxAmount(price.taxAmount());
        created.setPlatformFee(price.platformFee());
        created.setTotalAmount(price.totalAmount());
        created.setPaymentMethod(method);
        // Never mark confirmed before owner approval
        created.setStatus("PENDING_OWNER_APPROVAL");
        created.setPaymentStatus("ONLINE".equals(method) ? "PENDING" : "UNPAID");

        Booking saved = bookings.save(created);

        // Create corresponding payment record
        Payment payment = new Payment();
        payment.setBookingId(saved.getId());
        payment.setPaymentReference(BookingRules.generatePaymentRef());
        payment.setMethod(method);
        payment.setStatus(saved.getPaymentStatus());
        payment.setAmount(saved.getTotalAmount());
        payment.setCurrency("INR");
        payments.save(payment);

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/customer/{id}")
    public ResponseEntity<?> byCustomer(@PathVariable Long id, Authentication auth) {
        Long sessionUserId = Long.parseLong(auth.getName());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (!isAdmin && !sessionUserId.equals(id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
        }
        return ResponseEntity.ok(bookings.findByCustomerIdOrderByIdDesc(id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(@PathVariable Long id, Authentication auth) {
        Long sessionUserId = Long.parseLong(auth.getName());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        Booking b = bookings.findById(id).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();
        if (!isAdmin && !sessionUserId.equals(b.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
        }
        if (!BookingRules.canTransition(b.getStatus(), "CANCELLED")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Booking cannot be cancelled in status " + b.getStatus()));
        }

        b.setStatus("CANCELLED");
        handleRefundIfPaid(b, "Cancelled by customer");
        return ResponseEntity.ok(bookings.save(b));
    }

    @GetMapping
    public List<Booking> all() {
        return bookings.findAllByOrderByIdDesc();
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> status(
        @PathVariable Long id,
        @RequestParam String value,
        @RequestParam(required = false) String reason,
        Authentication auth
    ) {
        String normalized = value == null ? "" : value.trim().toUpperCase();
        if ("APPROVED".equals(normalized)) normalized = "CONFIRMED";

        Booking b = bookings.findById(id).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();

        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (!isAdmin) {
            Long ownerId = Long.parseLong(auth.getName());
            RentalShop shop = b.getShopId() == null ? null : shops.findById(b.getShopId()).orElse(null);
            if (shop == null || !ownerId.equals(shop.getOwnerId())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
            }
        }

        if (!BookingRules.canTransition(b.getStatus(), normalized)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid status transition from " + b.getStatus() + " to " + normalized));
        }

        if ("CONFIRMED".equals(normalized)) {
            boolean overlap = bookings.existsByVehicleIdAndIdNotAndStatusInAndPickupDateLessThanAndReturnDateGreaterThan(
                b.getVehicleId(), b.getId(), BookingRules.BLOCKING_STATUSES, b.getReturnDate(), b.getPickupDate()
            );
            if (overlap) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Cannot confirm: overlapping confirmed/ongoing booking exists for this vehicle"));
            }
        }

        b.setStatus(normalized);
        if ("REJECTED".equals(normalized)) {
            b.setRejectionReason(reason == null ? "" : reason.trim());
            handleRefundIfPaid(b, reason == null || reason.isBlank() ? "Rejected by shop owner" : reason.trim());
        }
        return ResponseEntity.ok(bookings.save(b));
    }

    private void handleRefundIfPaid(Booking b, String reason) {
        if (!"ONLINE".equalsIgnoreCase(b.getPaymentMethod()) || !"PAID".equalsIgnoreCase(b.getPaymentStatus())) {
            return;
        }
        payments.findFirstByBookingIdOrderByIdDesc(b.getId()).ifPresent(p -> {
            Refund r = new Refund();
            r.setPaymentId(p.getId());
            r.setBookingId(b.getId());
            r.setAmount(p.getAmount());
            r.setReason(reason);
            r.setStatus("REFUND_PENDING");
            if (razorpay.isConfigured() && p.getGatewayPaymentId() != null) {
                try {
                    JsonNode gw = razorpay.initiateRefund(p.getGatewayPaymentId(), p.getAmount(), "vl-refund-" + b.getId());
                    if (gw != null && gw.hasNonNull("id")) {
                        r.setGatewayRefundId(gw.get("id").asText());
                        String st = gw.path("status").asText("");
                        if ("processed".equalsIgnoreCase(st)) {
                            r.setStatus("PROCESSED");
                            p.setStatus("REFUNDED");
                            b.setPaymentStatus("REFUNDED");
                            refunds.save(r);
                            payments.save(p);
                            return;
                        }
                    }
                } catch (Exception ignored) {
                    // Stay REFUND_PENDING for reconciliation; never falsely claim REFUNDED
                }
            }
            p.setStatus("REFUND_PENDING");
            b.setPaymentStatus("REFUND_PENDING");
            refunds.save(r);
            payments.save(p);
        });
    }
}
