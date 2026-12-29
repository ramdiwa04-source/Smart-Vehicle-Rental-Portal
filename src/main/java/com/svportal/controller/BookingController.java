package com.svportal.controller;
import com.svportal.model.*;
import com.svportal.repository.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
@RestController @RequestMapping("/api/bookings")
public class BookingController {
 private final BookingRepository bookings; private final VehicleRepository vehicles;
 public BookingController(BookingRepository b,VehicleRepository v){bookings=b;vehicles=v;}
 @PostMapping public ResponseEntity<?> create(@RequestBody Booking b){
  Vehicle v=vehicles.findById(b.getVehicleId()).orElse(null);
  if(v==null||!v.isAvailable()) return ResponseEntity.badRequest().body(Map.of("message","Vehicle is not available"));
  if(b.getPickupDate()==null||b.getReturnDate()==null||!b.getReturnDate().isAfter(b.getPickupDate()))
   return ResponseEntity.badRequest().body(Map.of("message","Choose valid pickup and return dates"));
  long days=ChronoUnit.DAYS.between(b.getPickupDate(),b.getReturnDate());
  b.setTotalAmount(v.getPricePerDay().multiply(java.math.BigDecimal.valueOf(days)));
  b.setStatus("PENDING"); return ResponseEntity.ok(bookings.save(b));
 }
 @GetMapping("/customer/{id}") public List<Booking> byCustomer(@PathVariable Long id){return bookings.findByCustomerIdOrderByIdDesc(id);}
 @GetMapping public List<Booking> all(){return bookings.findAll();}
 @PatchMapping("/{id}/status") public Booking status(@PathVariable Long id,@RequestParam String value){
  Booking b=bookings.findById(id).orElseThrow(); b.setStatus(value.toUpperCase()); return bookings.save(b);
 }
}
