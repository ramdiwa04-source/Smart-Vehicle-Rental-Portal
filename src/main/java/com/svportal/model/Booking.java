package com.svportal.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "bookings")
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_reference", unique = true, length = 40)
    private String bookingReference;

    private Long customerId;
    @Column(name = "shop_id")
    private Long shopId;
    private Long vehicleId;
    private LocalDate pickupDate;
    private LocalDate returnDate;

    @Column(name = "pickup_time", length = 10)
    private String pickupTime = "10:00";

    @Column(name = "return_time", length = 10)
    private String returnTime = "10:00";

    private String pickupLocation;

    @Column(name = "return_location", length = 180)
    private String returnLocation;

    @Column(name = "customer_phone", length = 25)
    private String customerPhone;

    @Column(length = 500)
    private String notes;

    @Column(name = "rental_days")
    private Integer rentalDays = 1;

    @Column(name = "daily_rate", precision = 10, scale = 2)
    private BigDecimal dailyRate;

    @Column(name = "subtotal_amount", precision = 10, scale = 2)
    private BigDecimal subtotalAmount;

    @Column(name = "tax_amount", precision = 10, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "platform_fee", precision = 10, scale = 2)
    private BigDecimal platformFee;

    private BigDecimal totalAmount;

    @Column(name = "payment_method", length = 20)
    private String paymentMethod = "CASH";

    @Column(length = 32)
    private String status = "PENDING_OWNER_APPROVAL";

    @Column(name = "payment_status", length = 24)
    private String paymentStatus = "UNPAID";

    @Column(name = "rejection_reason", length = 300)
    private String rejectionReason;

    @Column(name = "created_at", updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at")
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long v) { id = v; }
    public String getBookingReference() { return bookingReference; }
    public void setBookingReference(String v) { bookingReference = v; }
    public Long getCustomerId() { return customerId; }
    public void setCustomerId(Long v) { customerId = v; }
    public Long getShopId() { return shopId; }
    public void setShopId(Long v) { shopId = v; }
    public Long getVehicleId() { return vehicleId; }
    public void setVehicleId(Long v) { vehicleId = v; }
    public LocalDate getPickupDate() { return pickupDate; }
    public void setPickupDate(LocalDate v) { pickupDate = v; }
    public LocalDate getReturnDate() { return returnDate; }
    public void setReturnDate(LocalDate v) { returnDate = v; }
    public String getPickupTime() { return pickupTime == null || pickupTime.isBlank() ? "10:00" : pickupTime; }
    public void setPickupTime(String v) { pickupTime = v; }
    public String getReturnTime() { return returnTime == null || returnTime.isBlank() ? "10:00" : returnTime; }
    public void setReturnTime(String v) { returnTime = v; }
    public String getPickupLocation() { return pickupLocation; }
    public void setPickupLocation(String v) { pickupLocation = v; }
    public String getReturnLocation() { return returnLocation; }
    public void setReturnLocation(String v) { returnLocation = v; }
    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String v) { customerPhone = v; }
    public String getNotes() { return notes; }
    public void setNotes(String v) { notes = v; }
    public Integer getRentalDays() { return rentalDays == null ? 1 : rentalDays; }
    public void setRentalDays(Integer v) { rentalDays = v; }
    public BigDecimal getDailyRate() { return dailyRate; }
    public void setDailyRate(BigDecimal v) { dailyRate = v; }
    public BigDecimal getSubtotalAmount() { return subtotalAmount; }
    public void setSubtotalAmount(BigDecimal v) { subtotalAmount = v; }
    public BigDecimal getTaxAmount() { return taxAmount; }
    public void setTaxAmount(BigDecimal v) { taxAmount = v; }
    public BigDecimal getPlatformFee() { return platformFee; }
    public void setPlatformFee(BigDecimal v) { platformFee = v; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal v) { totalAmount = v; }
    public String getPaymentMethod() { return paymentMethod == null || paymentMethod.isBlank() ? "CASH" : paymentMethod; }
    public void setPaymentMethod(String v) { paymentMethod = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public String getPaymentStatus() { return paymentStatus == null || paymentStatus.isBlank() ? "UNPAID" : paymentStatus; }
    public void setPaymentStatus(String v) { paymentStatus = v; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String v) { rejectionReason = v; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant v) { createdAt = v; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant v) { updatedAt = v; }
}
