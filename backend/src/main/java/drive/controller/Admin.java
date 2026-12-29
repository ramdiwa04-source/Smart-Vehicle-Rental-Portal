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
@RequestMapping("/api/admin")
public class Admin {

  @Autowired
  JdbcTemplate db;

  @GetMapping("/users")
  public Object users() {
    return db.queryForList(
      "select u.id,u.email,u.name,u.enabled,r.name role from users u join roles r on r.id=u.role_id order by u.id desc"
    );
  }

  @PutMapping("/users/{id}")
  public void toggle(@PathVariable long id) {
    check(
      db.update(
        "update users set enabled=not enabled,version=version+1 where id=? and role_id=(select id from roles where name='USER')",
        id
      ) == 1,
      "Only customer accounts can be suspended"
    );
  }

  @GetMapping("/settings")
  public Object settings() {
    return db.queryForMap(
      "select content from system_settings where name='booking'"
    );
  }

  @PutMapping("/settings")
  public void settings(@RequestParam boolean booking) {
    db.update(
      "update system_settings set content=? where name='booking'",
      String.valueOf(booking)
    );
  }

  @GetMapping({ "/analytics", "/dashboard" })
  public Object analytics() {
    var totals = db.queryForMap(
      """
      select (select count(*) from users) users,(select count(*) from vehicles) vehicles,
      count(*) bookings,count(case when b.status='Active' then 1 end) active,
      count(case when b.status='Completed' then 1 end) completed,
      coalesce(sum(case when p.status='Paid' then b.amount else 0 end),0) revenue
      from bookings b join payments p on p.booking_id=b.id
      """
    );
    return Map.of(
      "totals",
      totals,
      "revenue",
      db.queryForList(
        "select date_format(paid_at,'%Y-%m') label,sum(amount) total from payments p join bookings b on p.booking_id=b.id where p.status='Paid' group by label order by label"
      ),
      "bookings",
      db.queryForList(
        "select date_format(created_at,'%Y-%m') label,count(*) total from bookings group by label order by label"
      ),
      "availability",
      db.queryForList(
        "select if(available and not exists(select 1 from bookings where vehicle_id=v.id and status in ('Pending','Active','Confirmed') and pickup<=now() and dropoff>now()),'Available','Unavailable') label,count(*) total from vehicles v group by label"
      )
    );
  }
}
