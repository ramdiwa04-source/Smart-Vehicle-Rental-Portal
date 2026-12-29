package drive.service;

import static drive.exception.Errors.check;

import drive.dto.Forms.*;
import drive.service.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.bind.annotation.*;

@org.springframework.stereotype.Service
public class Inbox {

  @Autowired
  JdbcTemplate db;

  @Autowired
  JavaMailSender sender;

  @Autowired
  ApplicationEventPublisher events;

  @Value("${spring.mail.username}")
  String from;

  @Value("${spring.mail.host}")
  String host;

  record Mail(String address, String text) {}

  public void send(long uid, String text) {
    db.update(
      "insert into notifications(user_id,message) values (?,?)",
      uid,
      text
    );
    events.publishEvent(
      new Mail(
        db.queryForObject(
          "select email from users where id=?",
          String.class,
          uid
        ),
        text
      )
    );
  }

  @TransactionalEventListener
  void deliver(Mail mail) {
    if (!host.isBlank()) try {
      email(mail.address, mail.text);
    } catch (MailException e) {
      org.slf4j.LoggerFactory.getLogger(Inbox.class).warn(
        "Email delivery failed"
      );
    }
  }

  public void email(String address, String text) {
    SimpleMailMessage m = new SimpleMailMessage();
    m.setTo(address);
    m.setFrom(from);
    m.setSubject("Velora Rentals");
    m.setText(text);
    sender.send(m);
  }
}
