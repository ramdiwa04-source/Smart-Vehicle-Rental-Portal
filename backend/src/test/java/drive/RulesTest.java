package drive;

import static org.junit.jupiter.api.Assertions.*;

import drive.controller.Payments;
import drive.service.Rentals;
import java.math.BigDecimal;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class RulesTest {

  @Test
  void prices() {
    var h = BigDecimal.valueOf(120);
    var d = BigDecimal.valueOf(900);
    assertEquals(
      BigDecimal.valueOf(1140),
      Rentals.fare(Duration.ofMinutes(1501), h, d)
    );
    assertEquals(d, Rentals.fare(Duration.ofHours(10), h, d));
    assertThrows(IllegalArgumentException.class, () ->
      Rentals.fare(Duration.ZERO, h, d)
    );
  }

  @Test
  void proof() throws Exception {
    String sig =
      "0d99be2c759bafc28e445016b48e9fb33ddca3e3053c1441e299813bd2821389";
    assertTrue(Payments.valid("sample", "order_demo", "pay_demo", sig));
    assertFalse(Payments.valid("sample", "order_other", "pay_demo", sig));
  }
}
