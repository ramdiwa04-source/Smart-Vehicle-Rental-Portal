package com.svportal.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.svportal.model.Customer;
import com.svportal.model.LoginOtp;
import com.svportal.repository.LoginOtpRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class LoginOtpServiceTest {

    private LoginOtpRepository otpRepo;
    private OtpEmailService emailService;
    private PasswordEncoder encoder;
    private LoginOtpService service;

    @BeforeEach
    void setUp() {
        otpRepo = mock(LoginOtpRepository.class);
        emailService = mock(OtpEmailService.class);
        encoder = new BCryptPasswordEncoder();
        service = new LoginOtpService(otpRepo, emailService, encoder);
        when(emailService.isConfigured()).thenReturn(true);
        when(otpRepo.findByUserIdAndUsedFalse(any())).thenReturn(List.of());
    }

    private Customer user(long id, String email, String role) {
        Customer c = new Customer();
        c.setId(id);
        c.setFullName("Test " + role);
        c.setEmail(email);
        c.setRole(role);
        c.setActive(true);
        return c;
    }

    @Test
    void customerOwnerAndAdminCanCompleteOtpLoginAndOtpIsStoredHashed() {
        for (String role : List.of("CUSTOMER", "SHOP_OWNER", "ADMIN")) {
            AtomicReference<LoginOtp> saved = new AtomicReference<>();
            when(otpRepo.save(any(LoginOtp.class))).thenAnswer(inv -> {
                LoginOtp row = inv.getArgument(0);
                saved.set(row);
                return row;
            });

            Customer u = user(1L, role.toLowerCase() + "@gmail.com", role);
            LoginOtpService.ChallengeResult ch = service.initiateChallenge(u, "ADMIN".equals(role));

            ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
            verify(emailService, atLeastOnce()).sendLoginOtp(eq(u.getEmail()), eq(u.getFullName()), eq(role), otpCaptor.capture());
            String sentOtp = otpCaptor.getValue();

            assertTrue(sentOtp.matches("^\\d{6}$"));
            assertNotEquals(sentOtp, saved.get().getOtpHash());
            assertTrue(encoder.matches(sentOtp, saved.get().getOtpHash()));
            assertEquals(300, ch.expiresInSeconds());
            assertEquals(60, ch.resendInSeconds());

            when(otpRepo.findByChallengeId(ch.challengeId())).thenReturn(Optional.of(saved.get()));
            Long verifiedUserId = service.verifyChallenge(ch.challengeId(), sentOtp);
            assertEquals(1L, verifiedUserId);
            assertTrue(saved.get().isUsed());
        }
    }

    @Test
    void rejectsWrongOtpAndLocksAfterFiveAttempts() {
        LoginOtp challenge = new LoginOtp();
        challenge.setChallengeId("ch-lock");
        challenge.setUserId(42L);
        challenge.setOtpHash(encoder.encode("123456"));
        challenge.setExpiresAt(Instant.now().plusSeconds(300));
        challenge.setResendAvailableAt(Instant.now().plusSeconds(60));
        challenge.setMaxAttempts(5);
        when(otpRepo.findByChallengeId("ch-lock")).thenReturn(Optional.of(challenge));

        for (int i = 1; i <= 4; i++) {
            LoginOtpService.OtpException ex = assertThrows(
                LoginOtpService.OtpException.class,
                () -> service.verifyChallenge("ch-lock", "000000")
            );
            assertEquals(401, ex.getStatus());
            assertEquals(i, challenge.getAttempts());
            assertFalse(challenge.isUsed());
        }

        LoginOtpService.OtpException lockEx = assertThrows(
            LoginOtpService.OtpException.class,
            () -> service.verifyChallenge("ch-lock", "000000")
        );
        assertEquals(429, lockEx.getStatus());
        assertTrue(challenge.isUsed());
    }

    @Test
    void rejectsExpiredAndReusedOtp() {
        LoginOtp expired = new LoginOtp();
        expired.setChallengeId("ch-exp");
        expired.setUserId(1L);
        expired.setOtpHash(encoder.encode("654321"));
        expired.setExpiresAt(Instant.now().minusSeconds(1));
        expired.setMaxAttempts(5);
        when(otpRepo.findByChallengeId("ch-exp")).thenReturn(Optional.of(expired));

        LoginOtpService.OtpException expEx = assertThrows(
            LoginOtpService.OtpException.class,
            () -> service.verifyChallenge("ch-exp", "654321")
        );
        assertEquals(400, expEx.getStatus());
        assertTrue(expired.isUsed());

        LoginOtp reused = new LoginOtp();
        reused.setChallengeId("ch-used");
        reused.setUserId(1L);
        reused.setOtpHash(encoder.encode("654321"));
        reused.setExpiresAt(Instant.now().plusSeconds(300));
        reused.setUsed(true);
        when(otpRepo.findByChallengeId("ch-used")).thenReturn(Optional.of(reused));

        LoginOtpService.OtpException usedEx = assertThrows(
            LoginOtpService.OtpException.class,
            () -> service.verifyChallenge("ch-used", "654321")
        );
        assertEquals(400, usedEx.getStatus());
    }

    @Test
    void enforcesResendCooldownAndResetsAttemptsAfterCooldown() {
        LoginOtp challenge = new LoginOtp();
        challenge.setChallengeId("ch-resend");
        challenge.setUserId(7L);
        challenge.setEmail("owner@gmail.com");
        challenge.setRole("SHOP_OWNER");
        challenge.setOtpHash(encoder.encode("111111"));
        challenge.setAttempts(3);
        challenge.setExpiresAt(Instant.now().plusSeconds(200));
        challenge.setResendAvailableAt(Instant.now().plusSeconds(45));
        when(otpRepo.findByChallengeId("ch-resend")).thenReturn(Optional.of(challenge));

        LoginOtpService.OtpException coolEx = assertThrows(
            LoginOtpService.OtpException.class,
            () -> service.resendChallenge("ch-resend", "Owner")
        );
        assertEquals(429, coolEx.getStatus());
        assertNotNull(coolEx.getRetryAfterSeconds());

        // Advance past cooldown
        challenge.setResendAvailableAt(Instant.now().minusSeconds(2));
        LoginOtpService.ChallengeResult ch = service.resendChallenge("ch-resend", "Owner");
        assertEquals("ch-resend", ch.challengeId());
        assertEquals(0, challenge.getAttempts());
        verify(emailService, times(1)).sendLoginOtp(eq("owner@gmail.com"), eq("Owner"), eq("SHOP_OWNER"), any());
    }

    @Test
    void returns503WhenGmailIsNotConfigured() {
        when(emailService.isConfigured()).thenReturn(false);
        LoginOtpService.OtpException ex = assertThrows(
            LoginOtpService.OtpException.class,
            () -> service.initiateChallenge(user(2L, "user@gmail.com", "CUSTOMER"), false)
        );
        assertEquals(503, ex.getStatus());
    }

    @Test
    void masksEmailSafely() {
        assertEquals("ra***4@gmail.com", LoginOtpService.maskEmail("ramdiwa.04@gmail.com"));
        assertEquals("a***@gmail.com", LoginOtpService.maskEmail("ab@gmail.com"));
    }
}
