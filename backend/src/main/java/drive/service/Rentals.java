package drive.service;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.entity.Booking;
import drive.repository.Bookings;
import drive.service.*;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@org.springframework.stereotype.Service
@Transactional(
  isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED
)
public class Rentals {

  @Autowired
  JdbcTemplate db;

  @Autowired
  Inbox inbox;

  @Autowired
  Bookings bookings;

  @Value("${app.key}")
  String key;

  @Value("${app.secret}")
  String secret;

  public static BigDecimal fare(
    Duration duration,
    BigDecimal hourly,
    BigDecimal daily
  ) {
    check(
      duration.isPositive() && duration.compareTo(Duration.ofDays(365)) <= 0,
      "Choose a positive rental of up to 365 days"
    );
    long hours =
      (duration.toSeconds() + 3599 + (duration.getNano() > 0 ? 1 : 0)) / 3600;
    return daily
      .multiply(BigDecimal.valueOf(hours / 24))
      .add(hourly.multiply(BigDecimal.valueOf(hours % 24)).min(daily));
  }

  public Booking reserve(long uid, Rent r) {
    check(
      r.method().equals("CASH") ||
        (key.startsWith("rzp_test_") && !secret.isBlank()),
      "Online payment unavailable. Choose cash."
    );
    var rows = db.queryForList(
      "select * from vehicles where id=? and available and location=? for update",
      r.vehicleId(),
      r.location()
    );
    check(
      !rows.isEmpty() &&
        "true".equals(
          db.queryForObject(
            "select content from system_settings where name='booking'",
            String.class
          )
        ),
      "Booking unavailable"
    );
    var v = rows.getFirst();
    Booking b = new Booking();
    b.vehicleId = r.vehicleId();
    b.userId = uid;
    b.pickup = r.pickup();
    b.dropoff = r.dropoff();
    b.location = (String) v.get("location");
    b.status = "Pending";
    b.amount = fare(
      Duration.between(b.pickup, b.dropoff),
      (BigDecimal) v.get("hourly"),
      (BigDecimal) v.get("daily")
    );
    check(
      !bookings.existsByVehicleIdAndPickupLessThanAndDropoffGreaterThanAndStatusIn(
        b.vehicleId,
        b.dropoff,
        b.pickup,
        List.of("Pending", "Confirmed", "Active")
      ),
      "Already booked for that time"
    );
    bookings.saveAndFlush(b);
    db.update(
      "insert into payments(booking_id,method,status) values (?,?,'Due')",
      b.id,
      r.method()
    );
    inbox.send(uid, "Booking #" + b.id + " received for " + v.get("name"));
    return b;
  }

  public void transition(long id, Long owner, String next) {
    var rows = db.queryForList(
      "select * from bookings where id=? for update",
      id
    );
    check(!rows.isEmpty(), "Unknown booking");
    var b = rows.getFirst();
    long uid = (long) b.get("user_id");
    check(owner == null || owner == uid, "Unknown booking");
    var allowed = switch (b.get("status").toString()) {
      case "Pending" -> List.of("Confirmed", "Rejected", "Cancelled");
      case "Confirmed" -> List.of("Active", "Cancelled");
      case "Active" -> List.of("Completed");
      default -> List.<String>of();
    };
    check(allowed.contains(next), "Invalid status change");
    var payment = db.queryForMap(
      "select * from payments where booking_id=? for update",
      id
    );
    if (List.of("Rejected", "Cancelled").contains(next)) voidPayment(payment);
    else if (
      !next.equals("Confirmed") || payment.get("method").equals("ONLINE")
    ) check(payment.get("status").equals("Paid"), "Payment required first");
    db.update("update bookings set status=? where id=?", next, id);
    inbox.send(uid, "Booking #" + id + ": " + next);
  }

  void voidPayment(Map<String, Object> payment) {
    if (payment.get("status").equals("Paid")) db.update(
      "insert into refunds(payment_id,status) values (?,'Pending')",
      payment.get("id")
    );
    else db.update(
      "update payments set status='Void' where id=?",
      payment.get("id")
    );
  }

  public static final String LIST =
    "select b.id,b.user_id,b.vehicle_id,b.location,b.amount,b.status,date_format(b.pickup,'%Y-%m-%dT%H:%i:%s') pickup,date_format(b.dropoff,'%Y-%m-%dT%H:%i:%s') dropoff,v.name,p.id payment_id,p.method,p.status payment,p.transaction_id,p.paid_at,r.status refund,r.reference_id from bookings b join vehicles v on v.id=b.vehicle_id join payments p on p.booking_id=b.id left join refunds r on r.payment_id=p.id ";

  public Map<String, Object> owned(long id, String uid) {
    var rows = db.queryForList(LIST + "where b.id=? and b.user_id=?", id, uid);
    check(!rows.isEmpty(), "Unknown booking");
    return rows.getFirst();
  }
}
