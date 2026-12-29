package drive.controller;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.service.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class Auth {

  @Autowired
  JdbcTemplate db;

  @Autowired
  BCryptPasswordEncoder encoder;

  @Autowired
  Inbox inbox;

  @Value("${app.origin}")
  String origin;

  @Value("${spring.mail.host}")
  String host;

  @GetMapping("/csrf")
  public Object csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  @GetMapping("/me")
  public Object me(Principal p) {
    return p == null
      ? Map.of()
      : db.queryForMap(
          "select u.id,u.name,u.email,r.name role from users u join roles r on r.id=u.role_id where u.id=?",
          p.getName()
        );
  }

  String hash(String password) {
    check(
      password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72,
      "Maximum 72 password bytes"
    );
    return encoder.encode(password);
  }

  @PostMapping("/register")
  public void register(@Valid @RequestBody Signup s) {
    db.update(
      "insert into users(name,email,password,role_id) select ?,?,?,id from roles where name='USER'",
      s.name(),
      s.email(),
      hash(s.password())
    );
  }

  @PostMapping("/login")
  public Object login(
    @Valid @RequestBody Login l,
    HttpServletRequest request,
    HttpServletResponse response
  ) {
    var rows = db.queryForList(
      "select u.*,r.name role from users u join roles r on r.id=u.role_id where email=? and enabled",
      l.email()
    );
    check(
      !rows.isEmpty() &&
        encoder.matches(l.password(), (String) rows.getFirst().get("password")),
      "Invalid credentials"
    );
    var u = rows.getFirst();
    if (request.getSession(false) != null) request.getSession().invalidate();
    request.getSession().setAttribute("version", u.get("version"));
    var auth = UsernamePasswordAuthenticationToken.authenticated(
      u.get("id").toString(),
      null,
      List.of(new SimpleGrantedAuthority("ROLE_" + u.get("role")))
    );
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(auth);
    new HttpSessionSecurityContextRepository().saveContext(
      context,
      request,
      response
    );
    return me(auth);
  }

  public record Address(@Email @NotBlank String email) {}

  @PostMapping("/forgot")
  public void forgot(@Valid @RequestBody Address a) {
    check(!host.isBlank(), "Email recovery requires SMTP setup");
    String token = UUID.randomUUID().toString();
    if (
      db.update(
        "update users set reset_hash=sha2(?,256),expires=date_add(now(),interval 20 minute) where email=? and enabled",
        token,
        a.email()
      ) == 1
    ) inbox.email(
      a.email(),
      "Reset within 20 minutes: " + origin + "/reset#" + token
    );
  }

  public record Reset(
    @NotBlank String token,
    @NotBlank @Size(min = 8, max = 72) String password
  ) {}

  @PostMapping("/reset")
  public void reset(@Valid @RequestBody Reset r) {
    check(
      db.update(
        "update users set password=?,reset_hash=null,expires=null,version=version+1 where reset_hash=sha2(?,256) and expires>now()",
        hash(r.password()),
        r.token()
      ) == 1,
      "Invalid or expired link"
    );
  }
}
