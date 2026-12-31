package com.svportal.controller;

import com.svportal.model.Customer;
import com.svportal.repository.CustomerRepository;
import com.svportal.service.LoginOtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final CustomerRepository repo;
    private final PasswordEncoder encoder;
    private final LoginOtpService otpService;
    private final HttpSessionSecurityContextRepository contextRepo = new HttpSessionSecurityContextRepository();

    public AuthController(CustomerRepository repo, PasswordEncoder encoder, LoginOtpService otpService) {
        this.repo = repo;
        this.encoder = encoder;
        this.otpService = otpService;
    }

    private ResponseEntity<?> registerWithRole(Customer incoming, String forcedRole) {
        String email = incoming.getEmail() == null ? "" : incoming.getEmail().trim().toLowerCase();
        String fullName = incoming.getFullName() == null ? "" : incoming.getFullName().trim();
        String password = incoming.getPassword() == null ? "" : incoming.getPassword();

        if (fullName.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Full name is required"));
        }
        if (email.isBlank() || !email.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid email is required"));
        }
        if (password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password must be at least 6 characters"));
        }
        if (repo.findByEmailIgnoreCase(email).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email already registered"));
        }

        Customer user = new Customer();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone(incoming.getPhone() == null ? null : incoming.getPhone().trim());
        user.setPassword(encoder.encode(password));
        // Role is ALWAYS enforced server-side; client-supplied role values are ignored
        user.setRole(forcedRole);
        user.setActive(true);

        Customer saved = repo.save(user);
        return ResponseEntity.ok(Map.of(
            "id", saved.getId(),
            "name", saved.getFullName(),
            "email", saved.getEmail(),
            "role", saved.getRole()
        ));
    }

    /** Public CSRF token endpoint for SPA / cross-origin Live Server fetch requests. */
    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of(
            "token", token.getToken(),
            "headerName", token.getHeaderName(),
            "parameterName", token.getParameterName()
        );
    }

    /** Public CUSTOMER registration only. */
    @PostMapping("/register")
    public ResponseEntity<?> registerCustomer(@RequestBody Customer c) {
        return registerWithRole(c, "CUSTOMER");
    }

    /** Public SHOP_OWNER registration only. */
    @PostMapping("/owner/register")
    public ResponseEntity<?> registerOwner(@RequestBody Customer c) {
        return registerWithRole(c, "SHOP_OWNER");
    }

    private void createAuthenticatedSession(Customer user, HttpServletRequest request, HttpServletResponse response) {
        HttpSession oldSession = request.getSession(false);
        if (oldSession != null) oldSession.invalidate();

        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
            user.getId().toString(),
            null,
            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().toUpperCase()))
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contextRepo.saveContext(context, request, response);
    }

    /**
     * Step 1 of login for CUSTOMER, SHOP_OWNER, and ADMIN:
     * Validates password & role, sends 6-digit OTP to registered Gmail,
     * and returns an opaque challengeId WITHOUT creating an authenticated session.
     */
    private ResponseEntity<?> startOtpLogin(Map<String, String> body, boolean requireAdmin) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        Optional<Customer> opt = repo.findByEmailIgnoreCase(email);
        if (opt.isEmpty() || !encoder.matches(password, opt.get().getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Invalid email or password"));
        }

        Customer user = opt.get();
        if (!user.isActive()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Your account has been suspended. Contact support."));
        }
        if (requireAdmin && !"ADMIN".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Administrator access only"));
        }

        try {
            LoginOtpService.ChallengeResult ch = otpService.initiateChallenge(user, requireAdmin);
            return ResponseEntity.ok(Map.of(
                "otpRequired", true,
                "challengeId", ch.challengeId(),
                "maskedEmail", ch.maskedEmail(),
                "expiresInSeconds", ch.expiresInSeconds(),
                "resendInSeconds", ch.resendInSeconds(),
                "role", ch.role(),
                "message", "Verification code sent to " + ch.maskedEmail()
            ));
        } catch (LoginOtpService.OtpException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", "Unable to send OTP email right now. Please try again later."));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        return startOtpLogin(body, false);
    }

    /** Private admin-only login endpoint (no public admin registration exists). */
    @PostMapping("/admin/login")
    public ResponseEntity<?> adminLogin(@RequestBody Map<String, String> body) {
        return startOtpLogin(body, true);
    }

    /** Step 2 of login: verify 6-digit OTP and create the authenticated HttpSession. */
    @PostMapping("/otp/verify")
    public ResponseEntity<?> verifyOtp(
        @RequestBody Map<String, String> body,
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        String challengeId = body.getOrDefault("challengeId", "");
        String otp = body.getOrDefault("otp", "");
        try {
            Long userId = otpService.verifyChallenge(challengeId, otp);
            Customer user = repo.findById(userId).orElse(null);
            if (user == null || !user.isActive()) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Account is unavailable or suspended."));
            }

            createAuthenticatedSession(user, request, response);
            return ResponseEntity.ok(Map.of(
                "id", user.getId(),
                "name", user.getFullName(),
                "email", user.getEmail(),
                "role", user.getRole().toUpperCase()
            ));
        } catch (LoginOtpService.OtpException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        }
    }

    /** Resend OTP with 60-second cooldown enforcement. */
    @PostMapping("/otp/resend")
    public ResponseEntity<?> resendOtp(@RequestBody Map<String, String> body) {
        String challengeId = body.getOrDefault("challengeId", "");
        try {
            LoginOtpService.ChallengeResult ch = otpService.resendChallenge(challengeId, "VELORENT User");
            return ResponseEntity.ok(Map.of(
                "otpRequired", true,
                "challengeId", ch.challengeId(),
                "maskedEmail", ch.maskedEmail(),
                "expiresInSeconds", ch.expiresInSeconds(),
                "resendInSeconds", ch.resendInSeconds(),
                "role", ch.role(),
                "message", "A new verification code has been sent to " + ch.maskedEmail()
            ));
        } catch (LoginOtpService.OtpException ex) {
            if (ex.getRetryAfterSeconds() != null) {
                return ResponseEntity.status(ex.getStatus()).body(Map.of(
                    "message", ex.getMessage(),
                    "retryAfterSeconds", ex.getRetryAfterSeconds()
                ));
            }
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", "Unable to resend OTP email right now. Please try again later."));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not signed in"));
        }
        Long id;
        try {
            id = Long.parseLong(auth.getName());
        } catch (NumberFormatException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid session"));
        }
        return repo.findById(id)
            .filter(Customer::isActive)
            .<ResponseEntity<?>>map(u -> ResponseEntity.ok(Map.of(
                "id", u.getId(),
                "name", u.getFullName(),
                "email", u.getEmail(),
                "role", u.getRole().toUpperCase()
            )))
            .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not signed in")));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
        return ResponseEntity.ok(Map.of("message", "Signed out"));
    }
}
