package drive.controller;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.service.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Trips {

  @Autowired
  JdbcTemplate db;

  @Autowired
  Rentals rentals;

  @PostMapping("/bookings")
  public Object reserve(Principal p, @Valid @RequestBody Rent r) {
    return rentals.reserve(Long.parseLong(p.getName()), r);
  }

  @GetMapping({ "/bookings/my", "/payments/my" })
  public Object mine(Principal p) {
    return db.queryForList(
      Rentals.LIST + "where b.user_id=? order by b.id desc",
      p.getName()
    );
  }

  @GetMapping("/bookings/{id}")
  public Object one(@PathVariable long id, Principal p) {
    return rentals.owned(id, p.getName());
  }

  @PutMapping("/bookings/{id}/cancel")
  public void cancel(@PathVariable long id, Principal p) {
    rentals.transition(id, Long.valueOf(p.getName()), "Cancelled");
  }

  @GetMapping({ "/admin/bookings", "/admin/payments" })
  public Object all() {
    return db.queryForList(Rentals.LIST + "order by b.id desc");
  }

  @PutMapping("/admin/bookings/{id}")
  public void change(@PathVariable long id, @Valid @RequestBody Message m) {
    rentals.transition(id, null, m.message());
  }

  @GetMapping(value = "/bookings/{id}/invoice", produces = "application/pdf")
  public byte[] invoice(
    @PathVariable long id,
    Principal p
  ) throws java.io.IOException {
    return Invoice.render(rentals.owned(id, p.getName()));
  }
}
