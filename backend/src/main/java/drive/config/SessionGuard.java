package drive.config;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.service.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.*;
import org.springframework.web.servlet.config.annotation.*;

@org.springframework.context.annotation.Configuration
public class SessionGuard implements WebMvcConfigurer, HandlerInterceptor {

  @Autowired
  JdbcTemplate db;

  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(this).addPathPatterns("/api/**");
  }

  public boolean preHandle(
    HttpServletRequest req,
    HttpServletResponse res,
    Object handler
  ) {
    var user = req.getUserPrincipal();
    if (
      user != null &&
      db.queryForObject(
        "select count(*) from users u join roles r on r.id=u.role_id where u.id=? and enabled and version=? and r.name=?",
        Integer.class,
        user.getName(),
        req.getSession().getAttribute("version"),
        req.isUserInRole("ADMIN") ? "ADMIN" : "USER"
      ) == 0
    ) {
      req.getSession().invalidate();
      res.setStatus(401);
      return false;
    }
    return true;
  }
}
