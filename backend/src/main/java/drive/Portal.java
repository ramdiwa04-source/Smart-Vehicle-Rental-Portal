package drive;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Portal {

  public static void main(String[] args) {
    java.util.TimeZone.setDefault(
      java.util.TimeZone.getTimeZone("Asia/Kolkata")
    );
    SpringApplication.run(Portal.class, args);
  }
}
