package com.svportal.service;

import static java.nio.charset.StandardCharsets.UTF_8;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class RazorpayService {

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;

    public RazorpayService(
        @Value("${app.razorpay.key-id:}") String keyId,
        @Value("${app.razorpay.key-secret:}") String keySecret,
        @Value("${app.razorpay.webhook-secret:}") String webhookSecret
    ) {
        this.keyId = keyId == null ? "" : keyId.trim();
        this.keySecret = keySecret == null ? "" : keySecret.trim();
        this.webhookSecret = webhookSecret == null ? "" : webhookSecret.trim();
    }

    public boolean isConfigured() {
        return !keyId.isBlank() && !keySecret.isBlank();
    }

    public String getPublicKeyId() {
        return keyId;
    }

    private RestClient client() {
        if (!isConfigured()) {
            throw new IllegalStateException("Razorpay gateway is not configured on the server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET)");
        }
        return RestClient.builder()
            .baseUrl("https://api.razorpay.com/v1")
            .defaultHeaders(h -> h.setBasicAuth(keyId, keySecret))
            .build();
    }

    public static long toPaise(BigDecimal inrAmount) {
        return inrAmount.movePointRight(2).longValueExact();
    }

    public String createOrder(BigDecimal amountInr, String receipt) {
        JsonNode res = client().post()
            .uri("/orders")
            .body(Map.of(
                "amount", toPaise(amountInr),
                "currency", "INR",
                "receipt", receipt
            ))
            .retrieve()
            .body(JsonNode.class);
        if (res == null || !res.hasNonNull("id")) {
            throw new IllegalStateException("Unable to create Razorpay order");
        }
        return res.get("id").asText();
    }

    public JsonNode fetchPayment(String paymentId) {
        return client().get()
            .uri("/payments/{id}", paymentId)
            .retrieve()
            .body(JsonNode.class);
    }

    public JsonNode initiateRefund(String paymentId, BigDecimal amountInr, String idempotencyKey) {
        return client().post()
            .uri("/payments/{id}/refund", paymentId)
            .header("X-Refund-Idempotency", idempotencyKey)
            .body(Map.of("amount", toPaise(amountInr)))
            .retrieve()
            .body(JsonNode.class);
    }

    public static boolean verifyHmacSha256(String secret, String payload, String signature) {
        if (secret == null || secret.isBlank() || signature == null || signature.isBlank()) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal(payload.getBytes(UTF_8)));
            return MessageDigest.isEqual(expected.getBytes(UTF_8), signature.getBytes(UTF_8));
        } catch (GeneralSecurityException ex) {
            return false;
        }
    }

    public boolean verifyPaymentSignature(String orderId, String paymentId, String signature) {
        return verifyHmacSha256(keySecret, orderId + "|" + paymentId, signature);
    }

    public boolean verifyWebhookSignature(String rawBody, String signatureHeader) {
        return verifyHmacSha256(webhookSecret, rawBody, signatureHeader);
    }
}
