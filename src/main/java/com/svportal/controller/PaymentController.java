package com.svportal.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.svportal.model.Booking;
import com.svportal.model.Payment;
import com.svportal.repository.BookingRepository;
import com.svportal.repository.PaymentRepository;
import com.svportal.service.BookingRules;
import com.svportal.service.RazorpayService;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final RazorpayService razorpay;
    private final ObjectMapper mapper;

    public PaymentController(
        BookingRepository bookings,
        PaymentRepository payments,
        RazorpayService razorpay,
        ObjectMapper mapper
    ) {
        this.bookings = bookings;
        this.payments = payments;
        this.razorpay = razorpay;
        this.mapper = mapper;
    }

    @PostMapping("/razorpay/order")
    public ResponseEntity<?> createOrder(@RequestBody Map<String, Object> body, Authentication auth) {
        Long bookingId = Long.valueOf(String.valueOf(body.get("bookingId")));
        Long userId = Long.parseLong(auth.getName());

        Booking b = bookings.findById(bookingId).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();
        if (!userId.equals(b.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
        }
        if (!"ONLINE".equalsIgnoreCase(b.getPaymentMethod())) {
            return ResponseEntity.badRequest().body(Map.of("message", "This booking uses Cash on Pickup"));
        }
        if ("PAID".equalsIgnoreCase(b.getPaymentStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Booking is already paid"));
        }
        if ("REJECTED".equalsIgnoreCase(b.getStatus()) || "CANCELLED".equalsIgnoreCase(b.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Cannot pay for a rejected or cancelled booking"));
        }
        if (!razorpay.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", "Online payment gateway is not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or choose Cash on Pickup."));
        }

        Payment payment = payments.findFirstByBookingIdOrderByIdDesc(bookingId).orElseGet(() -> {
            Payment p = new Payment();
            p.setBookingId(b.getId());
            p.setPaymentReference(BookingRules.generatePaymentRef());
            p.setMethod("ONLINE");
            p.setStatus("PENDING");
            p.setAmount(b.getTotalAmount());
            p.setCurrency("INR");
            return payments.save(p);
        });

        String orderId = payment.getGatewayOrderId();
        if (orderId == null || orderId.isBlank()) {
            orderId = razorpay.createOrder(b.getTotalAmount(), b.getBookingReference());
            payment.setGatewayOrderId(orderId);
            payments.save(payment);
        }

        return ResponseEntity.ok(Map.of(
            "keyId", razorpay.getPublicKeyId(),
            "orderId", orderId,
            "amount", RazorpayService.toPaise(b.getTotalAmount()),
            "currency", "INR",
            "bookingReference", b.getBookingReference()
        ));
    }

    @PostMapping("/razorpay/verify")
    public ResponseEntity<?> verifyPayment(@RequestBody Map<String, Object> body, Authentication auth) {
        Long bookingId = Long.valueOf(String.valueOf(body.get("bookingId")));
        String orderId = String.valueOf(body.getOrDefault("razorpay_order_id", ""));
        String paymentId = String.valueOf(body.getOrDefault("razorpay_payment_id", ""));
        String signature = String.valueOf(body.getOrDefault("razorpay_signature", ""));
        Long userId = Long.parseLong(auth.getName());

        Booking b = bookings.findById(bookingId).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();
        if (!userId.equals(b.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
        }

        Payment p = payments.findFirstByBookingIdOrderByIdDesc(bookingId).orElse(null);
        if (p == null || !orderId.equals(p.getGatewayOrderId())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Order mismatch"));
        }

        // Idempotency: prevent duplicate payment processing
        if ("PAID".equalsIgnoreCase(p.getStatus()) && paymentId.equals(p.getGatewayPaymentId())) {
            return ResponseEntity.ok(Map.of("status", "PAID", "duplicate", true, "bookingStatus", b.getStatus()));
        }

        if (!razorpay.verifyPaymentSignature(orderId, paymentId, signature)) {
            p.setStatus("FAILED");
            payments.save(p);
            b.setPaymentStatus("FAILED");
            bookings.save(b);
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid payment signature"));
        }

        // Verify payment amount & currency with Razorpay when gateway is configured
        if (razorpay.isConfigured()) {
            JsonNode remote = razorpay.fetchPayment(paymentId);
            long expectedPaise = RazorpayService.toPaise(b.getTotalAmount());
            if (remote == null
                || !orderId.equals(remote.path("order_id").asText())
                || remote.path("amount").asLong() != expectedPaise
                || !"INR".equals(remote.path("currency").asText())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Payment amount or currency verification failed"));
            }
        }

        p.setGatewayPaymentId(paymentId);
        p.setGatewaySignature(signature);
        p.setStatus("PAID");
        p.setPaidAt(Instant.now());
        payments.save(p);

        // Payment success does NOT auto-approve the booking — owner approval is still required!
        b.setPaymentStatus("PAID");
        bookings.save(b);

        return ResponseEntity.ok(Map.of(
            "status", "PAID",
            "paymentReference", p.getPaymentReference(),
            "bookingStatus", b.getStatus(),
            "message", "Payment verified! Awaiting shop owner booking approval."
        ));
    }

    @PostMapping("/razorpay/webhook")
    public ResponseEntity<?> handleWebhook(
        @RequestBody String rawPayload,
        @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature
    ) {
        if (!razorpay.verifyWebhookSignature(rawPayload, signature)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid webhook signature"));
        }
        try {
            JsonNode root = mapper.readTree(rawPayload);
            String event = root.path("event").asText("");
            JsonNode entity = root.path("payload").path("payment").path("entity");
            String orderId = entity.path("order_id").asText("");
            String paymentId = entity.path("id").asText("");

            if (!orderId.isBlank()) {
                payments.findByGatewayOrderId(orderId).ifPresent(p -> {
                    // Idempotency guard
                    if ("payment.captured".equals(event) && !"PAID".equalsIgnoreCase(p.getStatus())) {
                        p.setGatewayPaymentId(paymentId);
                        p.setStatus("PAID");
                        p.setPaidAt(Instant.now());
                        payments.save(p);
                        bookings.findById(p.getBookingId()).ifPresent(b -> {
                            b.setPaymentStatus("PAID");
                            bookings.save(b);
                        });
                    } else if ("payment.failed".equals(event) && !"PAID".equalsIgnoreCase(p.getStatus())) {
                        p.setStatus("FAILED");
                        payments.save(p);
                        bookings.findById(p.getBookingId()).ifPresent(b -> {
                            b.setPaymentStatus("FAILED");
                            bookings.save(b);
                        });
                    }
                });
            }
            return ResponseEntity.ok(Map.of("received", true));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("message", "Malformed webhook payload"));
        }
    }

    @GetMapping("/booking/{bookingId}")
    public ResponseEntity<?> getByBooking(@PathVariable Long bookingId, Authentication auth) {
        Long userId = Long.parseLong(auth.getName());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        Booking b = bookings.findById(bookingId).orElse(null);
        if (b == null) return ResponseEntity.notFound().build();
        if (!isAdmin && !userId.equals(b.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Access denied"));
        }
        return ResponseEntity.ok(payments.findByBookingIdOrderByIdDesc(bookingId));
    }
}
