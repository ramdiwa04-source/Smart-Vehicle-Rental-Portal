package drive.controller;

import static drive.exception.Errors.check;
import static java.nio.charset.StandardCharsets.UTF_8;

import com.fasterxml.jackson.databind.JsonNode;
import drive.dto.Forms.*;
import drive.service.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.security.Principal;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

@RestController
@Transactional
@RequestMapping("/api")
public class Payments {

  @Autowired
  JdbcTemplate db;

  @Autowired
  Inbox inbox;

  @Value("${app.key}")
  String key;

  @Value("${app.secret}")
  String secret;

  RestClient gateway() {
    check(
      key.startsWith("rzp_test_") && !secret.isBlank(),
      "Test gateway not configured"
    );
    return RestClient.builder()
      .baseUrl("https://api.razorpay.com/v1")
      .defaultHeaders(h -> h.setBasicAuth(key, secret))
      .build();
  }

  public record Order(long bookingId) {}

  public record Proof(
    long bookingId,
    @NotNull @Pattern(regexp = "pay_[a-zA-Z0-9]+") String razorpay_payment_id,
    @NotBlank String razorpay_order_id,
    @NotBlank String razorpay_signature
  ) {}

  Map<String, Object> lock(long id, Principal owner) {
    var rows = db.queryForList(
      "select b.user_id,b.amount,p.* from bookings b join payments p on b.id=p.booking_id where b.id=? for update",
      id
    );
    check(
      !rows.isEmpty() &&
        (owner == null ||
          owner.getName().equals(rows.getFirst().get("user_id").toString())),
      "Unknown payment"
    );
    return rows.getFirst();
  }

  long amount(Map<String, Object> row) {
    return ((BigDecimal) row.get("amount")).movePointRight(2).longValueExact();
  }

  @PostMapping("/payments/create-order")
  public Object create(Principal user, @RequestBody Order order) {
    var p = lock(order.bookingId, user);
    check(
      "Due".equals(p.get("status")) && "ONLINE".equals(p.get("method")),
      "Payment unavailable"
    );
    String ref = (String) p.get("order_id");
    if (ref == null) {
      ref = gateway()
        .post()
        .uri("/orders")
        .body(
          Map.of(
            "amount",
            amount(p),
            "currency",
            "INR",
            "receipt",
            "booking-" + order.bookingId
          )
        )
        .retrieve()
        .body(JsonNode.class)
        .get("id")
        .asText();
      db.update("update payments set order_id=? where id=?", ref, p.get("id"));
    }
    return Map.of(
      "key",
      key,
      "amount",
      amount(p),
      "currency",
      "INR",
      "order_id",
      ref
    );
  }

  public static boolean valid(
    String secret,
    String order,
    String payment,
    String signature
  ) throws java.security.GeneralSecurityException {
    var mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256"));
    var expected = HexFormat.of().formatHex(
      mac.doFinal((order + "|" + payment).getBytes(UTF_8))
    );
    return MessageDigest.isEqual(
      expected.getBytes(UTF_8),
      signature.getBytes(UTF_8)
    );
  }

  @PostMapping("/payments/verify")
  public void verify(
    Principal user,
    @Valid @RequestBody Proof proof
  ) throws java.security.GeneralSecurityException {
    var p = lock(proof.bookingId, user);
    String ref = (String) p.get("order_id"),
      tx = proof.razorpay_payment_id;
    check(
      proof.razorpay_order_id.equals(ref) &&
        valid(secret, ref, tx, proof.razorpay_signature),
      "Invalid payment proof"
    );
    if (tx.equals(p.get("transaction_id"))) return;
    var result = gateway()
      .get()
      .uri("/payments/{id}", tx)
      .retrieve()
      .body(JsonNode.class);
    check(
      ref.equals(result.path("order_id").asText()) &&
        result.path("amount").asLong() == amount(p) &&
        "INR".equals(result.path("currency").asText()) &&
        "captured".equals(result.path("status").asText()),
      "Capture not confirmed"
    );
    paid(p, tx);
    if ("Void".equals(p.get("status"))) db.update(
      "insert into refunds(payment_id,status) values (?,'Pending')",
      p.get("id")
    );
  }

  void paid(Map<String, Object> p, String tx) {
    check(
      db.update(
        "update payments set status='Paid',transaction_id=?,paid_at=now() where id=? and transaction_id is null",
        tx,
        p.get("id")
      ) == 1,
      "Already paid"
    );
    inbox.send((long) p.get("user_id"), "Payment received: " + tx);
  }

  @PutMapping("/admin/payments/{id}/cash")
  public void cash(@PathVariable long id) {
    var p = lock(id, null);
    check(
      "CASH".equals(p.get("method")) && "Due".equals(p.get("status")),
      "Cash not due"
    );
    paid(p, "CASH-" + id);
  }

  @PutMapping("/admin/payments/{id}/refund")
  public void refund(@PathVariable long id) {
    var p = lock(id, null);
    var rows = db.queryForList(
      "select * from refunds where payment_id=? for update",
      p.get("id")
    );
    check(
      !rows.isEmpty() && "Paid".equals(p.get("status")),
      "No pending refund"
    );
    String ref = "CASH-RETURN-" + id,
      status = "processed";
    if ("ONLINE".equals(p.get("method"))) {
      Object existing = rows.getFirst().get("reference_id");
      JsonNode r =
        existing == null
          ? gateway()
              .post()
              .uri("/payments/{id}/refund", p.get("transaction_id"))
              .header("X-Refund-Idempotency", "velora-refund-" + id)
              .body(Map.of("amount", amount(p)))
              .retrieve()
              .body(JsonNode.class)
          : gateway()
              .get()
              .uri("/refunds/{id}", existing)
              .retrieve()
              .body(JsonNode.class);
      ref = r.get("id").asText();
      status = r.get("status").asText();
    }
    db.update(
      "update refunds set reference_id=?,status=? where payment_id=?",
      ref,
      status,
      p.get("id")
    );
    if (status.equals("processed")) db.update(
      "update payments set status='Refunded' where id=?",
      p.get("id")
    );
    inbox.send((long) p.get("user_id"), "Refund #" + id + ": " + status);
  }
}
