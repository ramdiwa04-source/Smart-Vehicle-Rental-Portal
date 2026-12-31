package com.svportal.repository;

import com.svportal.model.LoginOtp;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoginOtpRepository extends JpaRepository<LoginOtp, Long> {
    Optional<LoginOtp> findByChallengeId(String challengeId);
    List<LoginOtp> findByUserIdAndUsedFalse(Long userId);
}
