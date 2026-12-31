package com.svportal.service;

import com.svportal.model.Customer;
import com.svportal.model.LoginOtp;
import com.svportal.repository.LoginOtpRepository;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LoginOtpService {

    public static final Duration OTP_EXPIRY = Duration.ofMinutes(5);
    public static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    public static final int MAX_ATTEMPTS = 5;

    private static final SecureRandom RNG = new SecureRandom();

    private final LoginOtpRepository otpRepo;
    private final OtpEmailService emailService;
    private final PasswordEncoder passwordEncoder;

    public LoginOtpService(
        LoginOtpRepository otpRepo,
        OtpEmailService emailService,
        PasswordEncoder passwordEncoder
    ) {
        this.otpRepo = otpRepo;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
    }

    public record ChallengeResult(
        String challengeId,
        String maskedEmail,
        long expiresInSeconds,
        long resendInSeconds,
        String role
    ) {}

    public static class OtpException extends RuntimeException {
        private final int status;
        private final Long retryAfterSeconds;

        public OtpException(int status, String message) {
            this(status, message, null);
        }

        public OtpException(int status, String message, Long retryAfterSeconds) {
            super(message);
            this.status = status;
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public int getStatus() { return status; }
        public Long getRetryAfterSeconds() { return retryAfterSeconds; }
    }

    private String generateSixDigitOtp() {
        return String.format("%06d", RNG.nextInt(1_000_000));
    }

    public static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String domain = email.substring(at);
        if (local.length() <= 2) return local.charAt(0) + "***" + domain;
        return local.substring(0, 2) + "***" + local.substring(local.length() - 1) + domain;
    }

    @Transactional
    public ChallengeResult initiateChallenge(Customer user, boolean requireAdmin) {
        if (!emailService.isConfigured()) {
            throw new OtpException(
                503,
                "Gmail OTP service is not configured on this server. Set MAIL_USERNAME and MAIL_APP_PASSWORD."
            );
        }

        // Invalidate any prior unused OTP challenges for this user
        List<LoginOtp> prior = otpRepo.findByUserIdAndUsedFalse(user.getId());
        for (LoginOtp p : prior) {
            p.setUsed(true);
        }
        if (!prior.isEmpty()) otpRepo.saveAll(prior);

        Instant now = Instant.now();
        String otp = generateSixDigitOtp();

        // Deliver email BEFORE persisting/returning challenge so failed SMTP never locks out user
        emailService.sendLoginOtp(user.getEmail(), user.getFullName(), user.getRole(), otp);

        LoginOtp challenge = new LoginOtp();
        challenge.setChallengeId(UUID.randomUUID().toString());
        challenge.setUserId(user.getId());
        challenge.setEmail(user.getEmail());
        challenge.setRole(user.getRole().toUpperCase());
        challenge.setOtpHash(passwordEncoder.encode(otp));
        challenge.setExpiresAt(now.plus(OTP_EXPIRY));
        challenge.setResendAvailableAt(now.plus(RESEND_COOLDOWN));
        challenge.setAttempts(0);
        challenge.setMaxAttempts(MAX_ATTEMPTS);
        challenge.setUsed(false);
        challenge.setRequireAdmin(requireAdmin);
        challenge.setCreatedAt(now);
        challenge.setLastSentAt(now);

        otpRepo.save(challenge);
        return new ChallengeResult(
            challenge.getChallengeId(),
            maskEmail(user.getEmail()),
            OTP_EXPIRY.getSeconds(),
            RESEND_COOLDOWN.getSeconds(),
            challenge.getRole()
        );
    }

    @Transactional(noRollbackFor = OtpException.class)
    public Long verifyChallenge(String challengeId, String otp) {
        if (challengeId == null || challengeId.isBlank()) {
            throw new OtpException(400, "OTP challenge is missing. Please sign in again.");
        }
        String normalizedOtp = otp == null ? "" : otp.trim();
        if (!normalizedOtp.matches("^\\d{6}$")) {
            throw new OtpException(400, "Please enter a valid 6-digit OTP.");
        }

        LoginOtp challenge = otpRepo.findByChallengeId(challengeId.trim())
            .orElseThrow(() -> new OtpException(400, "Invalid or expired OTP session. Please sign in again."));

        if (challenge.isUsed()) {
            throw new OtpException(400, "This OTP has already been used. Please sign in again.");
        }

        Instant now = Instant.now();
        if (now.isAfter(challenge.getExpiresAt())) {
            challenge.setUsed(true);
            otpRepo.save(challenge);
            throw new OtpException(400, "OTP has expired. Please resend a new code or sign in again.");
        }

        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            challenge.setUsed(true);
            otpRepo.save(challenge);
            throw new OtpException(429, "Maximum OTP attempts exceeded. Please sign in again.");
        }

        if (!passwordEncoder.matches(normalizedOtp, challenge.getOtpHash())) {
            int nextAttempts = challenge.getAttempts() + 1;
            challenge.setAttempts(nextAttempts);
            if (nextAttempts >= challenge.getMaxAttempts()) {
                challenge.setUsed(true);
                otpRepo.save(challenge);
                throw new OtpException(429, "Too many incorrect attempts. This OTP is locked. Please sign in again.");
            }
            otpRepo.save(challenge);
            int remaining = challenge.getMaxAttempts() - nextAttempts;
            throw new OtpException(401, "Incorrect OTP. " + remaining + " attempt(s) remaining.");
        }

        // Single-use: mark consumed immediately upon success
        challenge.setUsed(true);
        otpRepo.save(challenge);
        return challenge.getUserId();
    }

    @Transactional
    public ChallengeResult resendChallenge(String challengeId, String fullName) {
        if (challengeId == null || challengeId.isBlank()) {
            throw new OtpException(400, "OTP challenge is missing. Please sign in again.");
        }
        LoginOtp challenge = otpRepo.findByChallengeId(challengeId.trim())
            .orElseThrow(() -> new OtpException(400, "Invalid OTP session. Please sign in again."));

        if (challenge.isUsed()) {
            throw new OtpException(400, "This OTP session is no longer active. Please sign in again.");
        }

        Instant now = Instant.now();
        if (now.isBefore(challenge.getResendAvailableAt())) {
            long wait = Math.max(1L, Duration.between(now, challenge.getResendAvailableAt()).getSeconds());
            throw new OtpException(429, "Please wait " + wait + " seconds before requesting a new OTP.", wait);
        }

        if (!emailService.isConfigured()) {
            throw new OtpException(
                503,
                "Gmail OTP service is not configured on this server. Set MAIL_USERNAME and MAIL_APP_PASSWORD."
            );
        }

        String otp = generateSixDigitOtp();
        emailService.sendLoginOtp(challenge.getEmail(), fullName, challenge.getRole(), otp);

        challenge.setOtpHash(passwordEncoder.encode(otp));
        challenge.setExpiresAt(now.plus(OTP_EXPIRY));
        challenge.setResendAvailableAt(now.plus(RESEND_COOLDOWN));
        challenge.setAttempts(0);
        challenge.setLastSentAt(now);
        otpRepo.save(challenge);

        return new ChallengeResult(
            challenge.getChallengeId(),
            maskEmail(challenge.getEmail()),
            OTP_EXPIRY.getSeconds(),
            RESEND_COOLDOWN.getSeconds(),
            challenge.getRole()
        );
    }
}
