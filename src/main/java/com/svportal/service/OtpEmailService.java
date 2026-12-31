package com.svportal.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class OtpEmailService {

    private final JavaMailSender mailSender;
    private final String username;
    private final String password;
    private final String fromAddress;

    public OtpEmailService(
        JavaMailSender mailSender,
        @Value("${spring.mail.username:}") String username,
        @Value("${spring.mail.password:}") String password,
        @Value("${app.mail.from:}") String fromAddress
    ) {
        this.mailSender = mailSender;
        this.username = username == null ? "" : username.trim();
        this.password = password == null ? "" : password.trim();
        this.fromAddress = fromAddress == null ? "" : fromAddress.trim();
    }

    public boolean isConfigured() {
        return !username.isBlank() && !password.isBlank();
    }

    /**
     * Sends the 6-digit login OTP via Gmail SMTP (STARTTLS on port 587).
     * Never logs or exposes the OTP value.
     */
    public void sendLoginOtp(String toEmail, String fullName, String role, String otp) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                "Gmail OTP service is not configured on this server. Set MAIL_USERNAME and MAIL_APP_PASSWORD."
            );
        }

        String displayName = (fullName == null || fullName.isBlank()) ? "there" : fullName.trim();
        String roleLabel = role == null ? "Account" : role.replace('_', ' ');

        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(fromAddress.isBlank() ? username : fromAddress);
        msg.setTo(toEmail);
        msg.setSubject("VELORENT Verification Code (" + roleLabel + ")");
        msg.setText(
            "Hello " + displayName + ",\n\n" +
            "Your VELORENT " + roleLabel + " login verification code is:\n\n" +
            "    " + otp + "\n\n" +
            "This code expires in 5 minutes and can be used only once.\n" +
            "Never share this code with anyone.\n\n" +
            "If you did not try to sign in, you can safely ignore this email.\n\n" +
            "— VELORENT Security Team"
        );
        mailSender.send(msg);
    }
}
