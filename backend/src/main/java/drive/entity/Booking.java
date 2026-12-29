package drive.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "bookings")
public class Booking {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public long userId, vehicleId;
  public LocalDateTime pickup, dropoff;
  public String location, status;

  @Column(precision = 14, scale = 2)
  public BigDecimal amount;
}
