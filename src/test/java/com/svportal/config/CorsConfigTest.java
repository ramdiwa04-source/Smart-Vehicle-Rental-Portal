package com.svportal.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.svportal.controller.AuthController;
import com.svportal.controller.BookingController;
import com.svportal.controller.VehicleController;
import com.svportal.repository.BookingRepository;
import com.svportal.repository.CustomerRepository;
import com.svportal.repository.PaymentRepository;
import com.svportal.repository.RefundRepository;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import com.svportal.service.LoginOtpService;
import com.svportal.service.RazorpayService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {AuthController.class, BookingController.class, VehicleController.class})
@Import({CorsConfig.class, SecurityConfig.class})
class CorsConfigTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomerRepository customerRepository;

    @MockitoBean
    private RentalShopRepository rentalShopRepository;

    @MockitoBean
    private BookingRepository bookingRepository;

    @MockitoBean
    private VehicleRepository vehicleRepository;

    @MockitoBean
    private PaymentRepository paymentRepository;

    @MockitoBean
    private RefundRepository refundRepository;

    @MockitoBean
    private RazorpayService razorpayService;

    @MockitoBean
    private LoginOtpService otpService;

    @ParameterizedTest
    @ValueSource(strings = {
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:8081",
        "http://127.0.0.1:8081"
    })
    void allowsConfiguredLocalOriginsWithCredentials(String origin) throws Exception {
        for (String path : List.of("/api/auth/login", "/api/bookings", "/api/vehicles")) {
            mockMvc.perform(options(path)
                    .header("Origin", origin)
                    .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", origin))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
        }

        mockMvc.perform(get("/api/vehicles").header("Origin", origin))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", origin))
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "http://localhost:3000",
        "http://localhost:5173",
        "https://evil.example.com"
    })
    void rejectsUnlistedOrigins(String origin) throws Exception {
        for (String path : List.of("/api/auth/login", "/api/bookings", "/api/vehicles")) {
            mockMvc.perform(options(path)
                    .header("Origin", origin)
                    .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
        }
    }

    @Test
    void allowsPatchForBookingStatusUpdate() throws Exception {
        mockMvc.perform(options("/api/bookings/1/status")
                .header("Origin", "http://localhost:5500")
                .header("Access-Control-Request-Method", "PATCH"))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5500"))
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }
}
