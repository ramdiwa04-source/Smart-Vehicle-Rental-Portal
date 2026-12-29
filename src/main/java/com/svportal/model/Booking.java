package com.svportal.model;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
@Entity @Table(name="bookings")
public class Booking {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long customerId; private Long vehicleId;
 private LocalDate pickupDate; private LocalDate returnDate;
 private String pickupLocation; private BigDecimal totalAmount;
 private String status="PENDING";
 public Long getId(){return id;} public void setId(Long v){id=v;}
 public Long getCustomerId(){return customerId;} public void setCustomerId(Long v){customerId=v;}
 public Long getVehicleId(){return vehicleId;} public void setVehicleId(Long v){vehicleId=v;}
 public LocalDate getPickupDate(){return pickupDate;} public void setPickupDate(LocalDate v){pickupDate=v;}
 public LocalDate getReturnDate(){return returnDate;} public void setReturnDate(LocalDate v){returnDate=v;}
 public String getPickupLocation(){return pickupLocation;} public void setPickupLocation(String v){pickupLocation=v;}
 public BigDecimal getTotalAmount(){return totalAmount;} public void setTotalAmount(BigDecimal v){totalAmount=v;}
 public String getStatus(){return status;} public void setStatus(String v){status=v;}
}
