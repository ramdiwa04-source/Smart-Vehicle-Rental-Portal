package com.svportal.config;
import com.svportal.model.Vehicle;
import com.svportal.repository.VehicleRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.math.BigDecimal;
@Configuration
public class DataSeeder {
 @Bean CommandLineRunner seed(VehicleRepository repo){return args->{
  if(repo.count()==0){
   repo.save(vehicle("Hyundai","Creta","SUV","Petrol","Automatic",5,"1800","Chennai","https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=900"));
   repo.save(vehicle("Maruti Suzuki","Swift","Hatchback","Petrol","Manual",5,"1100","Chennai","https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=900"));
   repo.save(vehicle("Honda","City","Sedan","Petrol","Automatic",5,"1600","Chennai","https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=900"));
  }
 };}
 private Vehicle vehicle(String brand,String model,String cat,String fuel,String trans,int seats,String price,String loc,String img){
  Vehicle v=new Vehicle();v.setBrand(brand);v.setModel(model);v.setCategory(cat);v.setFuelType(fuel);v.setTransmission(trans);v.setSeats(seats);v.setPricePerDay(new BigDecimal(price));v.setLocation(loc);v.setImageUrl(img);return v;
 }
}
