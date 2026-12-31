package com.svportal.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

@Entity
@Table(name = "vehicles")
public class Vehicle {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "shop_id")
    private Long shopId;

    @Column(name = "vehicle_type", length = 20)
    private String vehicleType = "CAR";

    @NotBlank private String brand;
    @NotBlank private String model;
    @NotBlank private String category;
    @NotBlank private String fuelType;
    @NotBlank private String transmission;
    @Min(1) private int seats;
    @NotNull @DecimalMin("0.0") private BigDecimal pricePerDay;
    private String imageUrl;
    private String location;
    private boolean available = true;

    public Long getId() { return id; }
    public void setId(Long v) { id = v; }
    public Long getShopId() { return shopId; }
    public void setShopId(Long v) { shopId = v; }
    public String getVehicleType() { return vehicleType == null || vehicleType.isBlank() ? "CAR" : vehicleType; }
    public void setVehicleType(String v) { vehicleType = v; }
    public String getBrand() { return brand; }
    public void setBrand(String v) { brand = v; }
    public String getModel() { return model; }
    public void setModel(String v) { model = v; }
    public String getCategory() { return category; }
    public void setCategory(String v) { category = v; }
    public String getFuelType() { return fuelType; }
    public void setFuelType(String v) { fuelType = v; }
    public String getTransmission() { return transmission; }
    public void setTransmission(String v) { transmission = v; }
    public int getSeats() { return seats; }
    public void setSeats(int v) { seats = v; }
    public BigDecimal getPricePerDay() { return pricePerDay; }
    public void setPricePerDay(BigDecimal v) { pricePerDay = v; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String v) { imageUrl = v; }
    public String getLocation() { return location; }
    public void setLocation(String v) { location = v; }
    public boolean isAvailable() { return available; }
    public void setAvailable(boolean v) { available = v; }
}
