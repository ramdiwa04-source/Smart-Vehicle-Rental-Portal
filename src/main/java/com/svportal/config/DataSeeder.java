package com.svportal.config;

import com.svportal.model.Customer;
import com.svportal.model.RentalShop;
import com.svportal.model.Vehicle;
import com.svportal.repository.CustomerRepository;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seed(
        CustomerRepository customers,
        RentalShopRepository shops,
        VehicleRepository vehicles,
        PasswordEncoder encoder,
        @Value("${app.admin.name}") String adminName,
        @Value("${app.admin.email}") String adminEmail,
        @Value("${app.admin.password}") String adminPassword
    ) {
        return args -> {
            // 1. Migrate any legacy plaintext passwords to BCrypt safely
            for (Customer c : customers.findAll()) {
                String pw = c.getPassword();
                if (pw != null && !pw.startsWith("$2a$") && !pw.startsWith("$2b$") && !pw.startsWith("$2y$")) {
                    c.setPassword(encoder.encode(pw));
                    customers.save(c);
                }
                if (c.getRole() == null || c.getRole().isBlank()) {
                    c.setRole("CUSTOMER");
                    customers.save(c);
                }
            }

            // 2. Ensure one private backend-controlled initial ADMIN account exists
            Customer admin = customers.findByEmailIgnoreCase(adminEmail).orElseGet(() -> {
                Customer a = new Customer();
                a.setFullName(adminName);
                a.setEmail(adminEmail.toLowerCase());
                a.setPassword(encoder.encode(adminPassword));
                a.setRole("ADMIN");
                a.setActive(true);
                return customers.save(a);
            });

            // 3. Ensure at least one APPROVED flagship shop exists for seeded cars & bikes
            RentalShop flagship = shops.findFirstByOwnerId(admin.getId()).orElseGet(() -> {
                RentalShop s = new RentalShop();
                s.setOwnerId(admin.getId());
                s.setName("VELORENT Flagship Hub");
                s.setCity("Chennai");
                s.setAddress("Mount Road, Anna Salai, Chennai");
                s.setPhone("+91 90000 10000");
                s.setDescription("Verified flagship fleet offering curated cars and performance bikes.");
                s.setLicenseNumber("TN-VR-FLAGSHIP-001");
                s.setDocumentUrl("https://velorent.local/docs/flagship-verified.pdf");
                s.setStatus("APPROVED");
                return shops.save(s);
            });

            // 4. Seed initial cars if empty
            if (vehicles.count() == 0) {
                vehicles.save(vehicle(flagship.getId(), "CAR", "Hyundai", "Creta", "SUV", "Petrol", "Automatic", 5, "1800", "Chennai",
                    "https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=900"));
                vehicles.save(vehicle(flagship.getId(), "CAR", "Maruti Suzuki", "Swift", "Hatchback", "Petrol", "Manual", 5, "1100", "Chennai",
                    "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=900"));
                vehicles.save(vehicle(flagship.getId(), "CAR", "Honda", "City", "Sedan", "Petrol", "Automatic", 5, "1600", "Chennai",
                    "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=900"));
            } else {
                // Attach legacy vehicles without shop_id / vehicle_type to the approved flagship shop
                List<Vehicle> existing = vehicles.findAll();
                for (Vehicle v : existing) {
                    boolean changed = false;
                    if (v.getShopId() == null) {
                        v.setShopId(flagship.getId());
                        changed = true;
                    }
                    if (v.getVehicleType() == null || v.getVehicleType().isBlank()) {
                        v.setVehicleType("CAR");
                        changed = true;
                    }
                    if (changed) vehicles.save(v);
                }
            }

            // 5. Seed sample bikes so Cars & Bikes marketplace works out of the box
            boolean hasBike = vehicles.findAll().stream()
                .anyMatch(v -> "BIKE".equalsIgnoreCase(v.getVehicleType()));
            if (!hasBike) {
                vehicles.save(vehicle(flagship.getId(), "BIKE", "Royal Enfield", "Classic 350", "Cruiser", "Petrol", "Manual", 2, "850", "Chennai",
                    "https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=900"));
                vehicles.save(vehicle(flagship.getId(), "BIKE", "Yamaha", "R15 V4", "Sport Bike", "Petrol", "Manual", 2, "950", "Chennai",
                    "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=900"));
            }
        };
    }

    private Vehicle vehicle(Long shopId, String type, String brand, String model, String cat, String fuel, String trans, int seats, String price, String loc, String img) {
        Vehicle v = new Vehicle();
        v.setShopId(shopId);
        v.setVehicleType(type);
        v.setBrand(brand);
        v.setModel(model);
        v.setCategory(cat);
        v.setFuelType(fuel);
        v.setTransmission(trans);
        v.setSeats(seats);
        v.setPricePerDay(new BigDecimal(price));
        v.setLocation(loc);
        v.setImageUrl(img);
        v.setAvailable(true);
        return v;
    }
}
