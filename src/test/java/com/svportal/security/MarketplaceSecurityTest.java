package com.svportal.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.svportal.config.SecurityConfig;
import com.svportal.controller.AdminController;
import com.svportal.controller.AuthController;
import com.svportal.controller.OwnerController;
import com.svportal.model.Customer;
import com.svportal.repository.BookingRepository;
import com.svportal.repository.CustomerRepository;
import com.svportal.repository.PaymentRepository;
import com.svportal.repository.RefundRepository;
import com.svportal.repository.RentalShopRepository;
import com.svportal.repository.VehicleRepository;
import com.svportal.service.LoginOtpService;
import com.svportal.service.RazorpayService;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {AuthController.class, AdminController.class, OwnerController.class})
@Import(SecurityConfig.class)
class MarketplaceSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PasswordEncoder encoder;

    @MockitoBean
    private CustomerRepository customers;

    @MockitoBean
    private RentalShopRepository shops;

    @MockitoBean
    private VehicleRepository vehicles;

    @MockitoBean
    private BookingRepository bookings;

    @MockitoBean
    private PaymentRepository payments;

    @MockitoBean
    private RefundRepository refunds;

    @MockitoBean
    private RazorpayService razorpayService;

    @MockitoBean
    private LoginOtpService otpService;

    @Test
    void customerRegistrationIgnoresClientRoleAndHashesPassword() throws Exception {
        AtomicReference<Customer> captured = new AtomicReference<>();
        when(customers.findByEmailIgnoreCase("cust@example.com")).thenReturn(Optional.empty());
        when(customers.save(any(Customer.class))).thenAnswer(inv -> {
            Customer c = inv.getArgument(0);
            c.setId(10L);
            captured.set(c);
            return c;
        });

        mockMvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"fullName":"Alice","email":"cust@example.com","password":"Password@1","role":"ADMIN"}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("CUSTOMER"))
            .andExpect(jsonPath("$.password").doesNotExist());

        assertNotNull(captured.get());
        assertEquals("CUSTOMER", captured.get().getRole());
        assertNotEquals("Password@1", captured.get().getPassword());
        assertTrue(encoder.matches("Password@1", captured.get().getPassword()));
    }

    @Test
    void ownerRegistrationForcesShopOwnerRole() throws Exception {
        AtomicReference<Customer> captured = new AtomicReference<>();
        when(customers.findByEmailIgnoreCase("owner@example.com")).thenReturn(Optional.empty());
        when(customers.save(any(Customer.class))).thenAnswer(inv -> {
            Customer c = inv.getArgument(0);
            c.setId(11L);
            captured.set(c);
            return c;
        });

        mockMvc.perform(post("/api/auth/owner/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"fullName":"Bob Owner","email":"owner@example.com","password":"Password@1","role":"ADMIN"}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("SHOP_OWNER"));

        assertEquals("SHOP_OWNER", captured.get().getRole());
    }

    @Test
    void adminLoginRejectsNonAdminAccounts() throws Exception {
        Customer cust = new Customer();
        cust.setId(12L);
        cust.setEmail("user@example.com");
        cust.setFullName("Regular User");
        cust.setPassword(encoder.encode("Secret@123"));
        cust.setRole("CUSTOMER");
        cust.setActive(true);
        when(customers.findByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(cust));

        mockMvc.perform(post("/api/auth/admin/login").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"user@example.com","password":"Secret@123"}
                """))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value("Administrator access only"));
    }

    @Test
    void enforcesRoleBasedAccessOnAdminAndOwnerRoutes() throws Exception {
        when(bookings.findAllByOrderByIdDesc()).thenReturn(List.of());
        when(shops.findFirstByOwnerId(2L)).thenReturn(Optional.empty());

        // Unauthenticated
        mockMvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/owner/dashboard")).andExpect(status().isUnauthorized());

        // CUSTOMER forbidden on both
        mockMvc.perform(get("/api/admin/dashboard").with(user("1").roles("CUSTOMER")))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/owner/dashboard").with(user("1").roles("CUSTOMER")))
            .andExpect(status().isForbidden());

        // SHOP_OWNER allowed on /api/owner, forbidden on /api/admin
        mockMvc.perform(get("/api/owner/dashboard").with(user("2").roles("SHOP_OWNER")))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/dashboard").with(user("2").roles("SHOP_OWNER")))
            .andExpect(status().isForbidden());

        // ADMIN allowed on /api/admin
        mockMvc.perform(get("/api/admin/dashboard").with(user("3").roles("ADMIN")))
            .andExpect(status().isOk());
    }

    @Test
    void exposesCsrfTokenAndRejectsPostWithoutCsrf() throws Exception {
        mockMvc.perform(get("/api/auth/csrf"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").isNotEmpty())
            .andExpect(jsonPath("$.headerName").value("X-CSRF-TOKEN"));

        // State-changing request WITHOUT CSRF token must be rejected with 403
        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"fullName":"NoCsrf","email":"nocsrf@example.com","password":"Password@1"}
                """))
            .andExpect(status().isForbidden());
    }
}
