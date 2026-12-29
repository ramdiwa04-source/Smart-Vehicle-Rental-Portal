package drive.controller;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.service.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Fleet {

  @Autowired
  JdbcTemplate db;

  String select =
    "select v.*, c.name category,(select url from vehicle_images where vehicle_id=v.id order by id limit 1) image,(select round(avg(rating),1) from reviews where vehicle_id=v.id) rating from vehicles v join vehicle_categories c on c.id=v.category_id ";

  @GetMapping("/categories")
  public Object categories() {
    return db.queryForList("select id,name from vehicle_categories");
  }

  @GetMapping("/vehicles")
  public Object list(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "") String location,
    @RequestParam(defaultValue = "0") long category,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "name") String sort,
    @RequestParam(defaultValue = "false") boolean all,
    HttpServletRequest req
  ) {
    String order = switch (sort) {
      case "low" -> "daily";
      case "high" -> "daily desc";
      case "rating" -> "rating desc";
      default -> "v.name";
    };
    return db.queryForList(
      select +
        "where (available or ?) and concat_ws(' ',v.name,brand,model) like ? and location like ? and (?=0 or category_id=?) order by " +
        order +
        ",v.id limit 7 offset ?",
      all && req.isUserInRole("ADMIN"),
      "%" + q + "%",
      "%" + location + "%",
      category,
      category,
      6L * Math.max(0, page)
    );
  }

  @GetMapping("/vehicles/{id}")
  public Object detail(@PathVariable long id) {
    var rows = db.queryForList(select + "where v.id=?", id);
    check(!rows.isEmpty(), "Vehicle not found");
    var v = rows.getFirst();
    v.put(
      "images",
      db.queryForList(
        "select url from vehicle_images where vehicle_id=? order by id",
        String.class,
        id
      )
    );
    v.put(
      "calendar",
      db.queryForList(
        "select date_format(pickup,'%Y-%m-%dT%H:%i:%s') pickup,date_format(dropoff,'%Y-%m-%dT%H:%i:%s') dropoff from bookings where vehicle_id=? and status in ('Pending','Confirmed','Active') order by pickup",
        id
      )
    );
    return v;
  }

  @Transactional
  @RequestMapping(
    value = { "/admin/vehicles", "/admin/vehicles/{id}" },
    method = { RequestMethod.POST, RequestMethod.PUT }
  )
  public Object save(
    @PathVariable(required = false) Long id,
    @Valid @RequestBody Vehicle v,
    HttpServletRequest request
  ) {
    check((id == null) == request.getMethod().equals("POST"), "Invalid path");
    String fields =
      "name=?,brand=?,model=?,registration=?,category_id=?,fuel=?,transmission=?,seats=?,hourly=?,daily=?,location=?,description=?,available=?";
    var args = new ArrayList<Object>(
      List.of(
        v.name(),
        v.brand(),
        v.model(),
        v.registration(),
        v.category_id(),
        v.fuel(),
        v.transmission(),
        v.seats(),
        v.hourly(),
        v.daily(),
        v.location(),
        v.description(),
        v.available()
      )
    );
    if (id == null) {
      db.update("insert into vehicles set " + fields, args.toArray());
      id = db.queryForObject("select last_insert_id()", Long.class);
    } else {
      args.add(id);
      check(
        db.update(
          "update vehicles set " + fields + " where id=?",
          args.toArray()
        ) == 1,
        "Unknown vehicle"
      );
      db.update("delete from vehicle_images where vehicle_id=?", id);
    }
    for (String url : v.images())
      db.update(
        "insert into vehicle_images(vehicle_id,url) values (?,?)",
        id,
        url
      );
    return detail(id);
  }

  @DeleteMapping("/admin/vehicles/{id}")
  public void delete(@PathVariable long id) {
    db.update("delete from vehicles where id=?", id);
  }

  @PostMapping("/admin/categories")
  public void add(@Valid @RequestBody Message m) {
    db.update("insert into vehicle_categories(name) values (?)", m.message());
  }

  @PutMapping("/admin/categories/{id}")
  public void edit(@PathVariable long id, @Valid @RequestBody Message m) {
    db.update(
      "update vehicle_categories set name=? where id=?",
      m.message(),
      id
    );
  }

  @DeleteMapping("/admin/categories/{id}")
  public void remove(@PathVariable long id) {
    db.update("delete from vehicle_categories where id=?", id);
  }
}
