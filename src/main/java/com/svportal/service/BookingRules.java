package com.svportal.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Centralized, documented booking pricing, reference generation, and state-transition rules.
 */
public final class BookingRules {

    public static final BigDecimal GST_RATE = new BigDecimal("0.18");
    public static final BigDecimal PLATFORM_FEE = new BigDecimal("99.00");

    public static final List<String> BLOCKING_STATUSES = List.of("CONFIRMED", "ONGOING");

    private static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
        "PENDING_OWNER_APPROVAL", Set.of("CONFIRMED", "REJECTED", "CANCELLED"),
        "PENDING", Set.of("CONFIRMED", "REJECTED", "CANCELLED"),
        "CONFIRMED", Set.of("ONGOING", "CANCELLED"),
        "ONGOING", Set.of("COMPLETED"),
        "REJECTED", Set.of(),
        "CANCELLED", Set.of(),
        "COMPLETED", Set.of()
    );

    private static final SecureRandom RNG = new SecureRandom();
    private static final String ALPHANUM = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private BookingRules() {}

    /**
     * Rental duration rule:
     * Whole calendar days between pickupDate and returnDate (minimum 1 day).
     * returnDate must be strictly after pickupDate.
     */
    public static int calculateDays(LocalDate pickupDate, LocalDate returnDate) {
        if (pickupDate == null || returnDate == null || !returnDate.isAfter(pickupDate)) {
            throw new IllegalArgumentException("Return date must be after pickup date");
        }
        return (int) Math.max(1L, ChronoUnit.DAYS.between(pickupDate, returnDate));
    }

    public record PriceBreakdown(
        int rentalDays,
        BigDecimal dailyRate,
        BigDecimal subtotalAmount,
        BigDecimal taxAmount,
        BigDecimal platformFee,
        BigDecimal totalAmount
    ) {}

    public static PriceBreakdown calculatePrice(BigDecimal dailyRate, LocalDate pickupDate, LocalDate returnDate) {
        if (dailyRate == null || dailyRate.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Vehicle daily rate is invalid");
        }
        int days = calculateDays(pickupDate, returnDate);
        BigDecimal rate = dailyRate.setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotal = rate.multiply(BigDecimal.valueOf(days)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal tax = subtotal.multiply(GST_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal fee = PLATFORM_FEE.setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.add(tax).add(fee).setScale(2, RoundingMode.HALF_UP);
        return new PriceBreakdown(days, rate, subtotal, tax, fee, total);
    }

    public static boolean canTransition(String currentStatus, String nextStatus) {
        if (currentStatus == null || nextStatus == null) return false;
        Set<String> allowed = ALLOWED_TRANSITIONS.getOrDefault(currentStatus.toUpperCase(), Set.of());
        return allowed.contains(nextStatus.toUpperCase());
    }

    public static String generateBookingRef() {
        String datePart = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        return "VL-" + datePart + "-" + randomCode(6);
    }

    public static String generatePaymentRef() {
        return "PAY-" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE) + "-" + randomCode(6);
    }

    private static String randomCode(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(ALPHANUM.charAt(RNG.nextInt(ALPHANUM.length())));
        }
        return sb.toString();
    }
}
