package drive.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class Forms {

  public record Login(
    @NotBlank @Email @Size(max = 180) String email,
    @NotBlank @Size(max = 72) String password
  ) {}

  public record Signup(
    @NotBlank @Size(max = 100) String name,
    @NotBlank @Email @Size(max = 180) String email,
    @NotBlank @Size(min = 8, max = 72) String password
  ) {}

  public record Contact(
    @NotBlank @Email @Size(max = 180) String email,
    @NotBlank @Size(max = 3000) String message
  ) {}

  public record Message(@NotBlank @Size(max = 3000) String message) {}

  public record Review(
    long vehicleId,
    @Min(1) @Max(5) int rating,
    @NotBlank @Size(max = 1500) String message
  ) {}

  public record Rent(
    long vehicleId,
    @NotNull @Future LocalDateTime pickup,
    @NotNull @Future LocalDateTime dropoff,
    @NotBlank String location,
    @NotNull @Pattern(regexp = "CASH|ONLINE") String method
  ) {}

  public record Vehicle(
    @NotBlank String name,
    @NotBlank String brand,
    @NotBlank String model,
    @NotBlank String registration,
    @Positive long category_id,
    @NotBlank String fuel,
    @NotBlank String transmission,
    @Positive int seats,
    @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal hourly,
    @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal daily,
    @NotBlank String location,
    @NotBlank String description,
    boolean available,
    @NotNull
    @Size(max = 10)
    List<@NotBlank @Pattern(regexp = "https://.+") String> images
  ) {}
}
