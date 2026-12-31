package com.svportal.service;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class BookingRulesTest {

    @Test
    void calculatesDaysAndPriceBreakdownCorrectly() {
        LocalDate pickup = LocalDate.of(2027, 1, 10);
        LocalDate ret = LocalDate.of(2027, 1, 13);

        BookingRules.PriceBreakdown p = BookingRules.calculatePrice(new BigDecimal("1000"), pickup, ret);
        assertEquals(3, p.rentalDays());
        assertEquals(new BigDecimal("1000.00"), p.dailyRate());
        assertEquals(new BigDecimal("3000.00"), p.subtotalAmount());
        assertEquals(new BigDecimal("540.00"), p.taxAmount()); // 18% GST
        assertEquals(new BigDecimal("99.00"), p.platformFee());
        assertEquals(new BigDecimal("3639.00"), p.totalAmount());
    }

    @Test
    void rejectsInvalidDateRangeAndZeroRate() {
        LocalDate today = LocalDate.of(2027, 1, 10);
        assertThrows(IllegalArgumentException.class, () -> BookingRules.calculateDays(today, today));
        assertThrows(IllegalArgumentException.class, () -> BookingRules.calculateDays(today, today.minusDays(1)));
        assertThrows(IllegalArgumentException.class, () -> BookingRules.calculatePrice(BigDecimal.ZERO, today, today.plusDays(1)));
    }

    @Test
    void validatesBookingStatusTransitions() {
        assertTrue(BookingRules.canTransition("PENDING_OWNER_APPROVAL", "CONFIRMED"));
        assertTrue(BookingRules.canTransition("PENDING_OWNER_APPROVAL", "REJECTED"));
        assertTrue(BookingRules.canTransition("PENDING_OWNER_APPROVAL", "CANCELLED"));
        assertFalse(BookingRules.canTransition("PENDING_OWNER_APPROVAL", "COMPLETED"));
        assertFalse(BookingRules.canTransition("PENDING_OWNER_APPROVAL", "ONGOING"));

        assertTrue(BookingRules.canTransition("CONFIRMED", "ONGOING"));
        assertTrue(BookingRules.canTransition("CONFIRMED", "CANCELLED"));
        assertFalse(BookingRules.canTransition("CONFIRMED", "REJECTED"));

        assertTrue(BookingRules.canTransition("ONGOING", "COMPLETED"));
        assertFalse(BookingRules.canTransition("ONGOING", "CANCELLED"));

        assertFalse(BookingRules.canTransition("REJECTED", "CONFIRMED"));
        assertFalse(BookingRules.canTransition("CANCELLED", "CONFIRMED"));
        assertFalse(BookingRules.canTransition("COMPLETED", "ONGOING"));
    }

    @Test
    void generatesStructuredBookingAndPaymentReferences() {
        assertTrue(BookingRules.generateBookingRef().matches("^VL-\\d{8}-[A-Z2-9]{6}$"));
        assertTrue(BookingRules.generatePaymentRef().matches("^PAY-\\d{8}-[A-Z2-9]{6}$"));
    }

    @Test
    void verifiesRazorpayHmacSha256SignatureAndPaiseConversion() throws Exception {
        assertEquals(363900L, RazorpayService.toPaise(new BigDecimal("3639.00")));

        String secret = "test_secret_key";
        String payload = "order_ABC123|pay_XYZ789";
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256"));
        String sig = HexFormat.of().formatHex(mac.doFinal(payload.getBytes(UTF_8)));

        assertTrue(RazorpayService.verifyHmacSha256(secret, payload, sig));
        assertFalse(RazorpayService.verifyHmacSha256(secret, payload, "deadbeef"));
        assertFalse(RazorpayService.verifyHmacSha256("", payload, sig));
        assertFalse(RazorpayService.verifyHmacSha256(secret, payload + "x", sig));
    }
}
