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
public class Community {

  @Autowired
  JdbcTemplate db;

  @Autowired
  Inbox inbox;

  @PutMapping("/profile")
  public void profile(Principal p, @Valid @RequestBody Message m) {
    db.update("update users set name=? where id=?", m.message(), p.getName());
  }

  @GetMapping("/wishlist")
  public Object wishlist(Principal p) {
    return db.queryForList(
      "select v.id,v.name,v.brand,v.location,v.available,v.daily,(select url from vehicle_images where vehicle_id=v.id order by id limit 1) image from wishlists w join vehicles v on w.vehicle_id=v.id where user_id=?",
      p.getName()
    );
  }

  @PostMapping("/wishlist/{id}")
  public void add(Principal p, @PathVariable long id) {
    db.update(
      "insert into wishlists(user_id,vehicle_id) values (?,?)",
      p.getName(),
      id
    );
  }

  @DeleteMapping("/wishlist/{id}")
  public void remove(Principal p, @PathVariable long id) {
    db.update(
      "delete from wishlists where user_id=? and vehicle_id=?",
      p.getName(),
      id
    );
  }

  @GetMapping("/history")
  public Object history(Principal p) {
    return db.queryForList(
      "select query,max(id) id from search_history where user_id=? group by query order by id desc limit 8",
      p.getName()
    );
  }

  @PostMapping("/history")
  public void search(Principal p, @Valid @RequestBody Message m) {
    db.update(
      "insert into search_history(user_id,query) values (?,?)",
      p.getName(),
      m.message()
    );
  }

  @DeleteMapping("/history")
  public void clear(Principal p) {
    db.update("delete from search_history where user_id=?", p.getName());
  }

  String reviews =
    "select r.*,u.name author,v.name vehicle from reviews r join users u on u.id=r.user_id join vehicles v on v.id=r.vehicle_id ";

  @GetMapping("/reviews")
  public Object mine(Principal p) {
    return db.queryForList(reviews + "where user_id=?", p.getName());
  }

  @GetMapping("/vehicles/{id}/reviews")
  public Object ratings(@PathVariable long id) {
    return db.queryForList(reviews + "where vehicle_id=?", id);
  }

  @GetMapping("/admin/reviews")
  public Object moderation() {
    return db.queryForList(reviews);
  }

  @PostMapping("/reviews")
  public void review(Principal p, @Valid @RequestBody Review r) {
    check(
      db.queryForObject(
        "select count(*) from bookings where user_id=? and vehicle_id=? and status='Completed'",
        Integer.class,
        p.getName(),
        r.vehicleId()
      ) > 0,
      "Complete a rental first"
    );
    db.update(
      "insert into reviews(user_id,vehicle_id,rating,message) values (?,?,?,?) on duplicate key update rating=?,message=?",
      p.getName(),
      r.vehicleId(),
      r.rating(),
      r.message(),
      r.rating(),
      r.message()
    );
  }

  @DeleteMapping("/reviews/{id}")
  public void delete(Principal p, @PathVariable long id) {
    db.update("delete from reviews where user_id=? and id=?", p.getName(), id);
  }

  @DeleteMapping("/admin/reviews/{id}")
  public void moderate(@PathVariable long id) {
    db.update("delete from reviews where id=?", id);
  }

  @PostMapping("/contact")
  public void contact(@Valid @RequestBody Contact c) {
    db.update(
      "insert into support_tickets(email,message) values (?,?)",
      c.email(),
      c.message()
    );
  }

  @PostMapping("/tickets")
  public void ticket(Principal p, @Valid @RequestBody Message m) {
    db.update(
      "insert into support_tickets(user_id,email,message) select id,email,? from users where id=?",
      m.message(),
      p.getName()
    );
  }

  @GetMapping("/tickets")
  public Object tickets(Principal p) {
    return db.queryForList(
      "select * from support_tickets where user_id=? order by id desc",
      p.getName()
    );
  }

  @GetMapping("/admin/tickets")
  public Object issues() {
    return db.queryForList("select * from support_tickets order by id desc");
  }

  @Transactional
  @PutMapping("/admin/tickets/{id}")
  public void reply(@PathVariable long id, @Valid @RequestBody Message m) {
    var row = db.queryForMap("select * from support_tickets where id=?", id);
    db.update("update support_tickets set reply=? where id=?", m.message(), id);
    if (row.get("user_id") != null) inbox.send(
      (long) row.get("user_id"),
      "Support #" + id + ": " + m.message()
    );
    else inbox.email((String) row.get("email"), m.message());
  }

  @GetMapping("/notifications")
  public Object notifications(Principal p) {
    return db.queryForList(
      "select * from notifications where user_id=? order by id desc",
      p.getName()
    );
  }

  @PutMapping("/notifications")
  public void seen(Principal p) {
    db.update(
      "update notifications set seen=true where user_id=?",
      p.getName()
    );
  }

  @PostMapping("/admin/announcements")
  public void announce(@Valid @RequestBody Message m) {
    db.update(
      "insert into notifications(user_id,message) select id,? from users where enabled",
      m.message()
    );
  }
}
