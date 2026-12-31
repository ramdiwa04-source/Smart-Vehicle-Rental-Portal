package com.svportal.config;

import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final List<String> allowedOrigins;

    public SecurityConfig(@Value("${app.cors.allowed-origins}") String allowedOriginsCsv) {
        this.allowedOrigins = Arrays.stream(allowedOriginsCsv.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(allowedOrigins);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("*"));
        cors.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cors);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        csrfHandler.setCsrfRequestAttributeName(null);

        return http
            .cors(c -> c.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf
                .csrfTokenRepository(new HttpSessionCsrfTokenRepository())
                .csrfTokenRequestHandler(csrfHandler)
                .ignoringRequestMatchers("/api/payments/razorpay/webhook", "/api/bookings/quote")
            )
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable())
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, authEx) -> {
                    res.setStatus(401);
                    res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    res.getWriter().write("{\"message\":\"Authentication required\"}");
                })
                .accessDeniedHandler((req, res, deniedEx) -> {
                    res.setStatus(403);
                    res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    res.getWriter().write("{\"message\":\"Access denied\"}");
                })
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(
                    "/", "/*.html", "/*.css", "/*.js", "/favicon.ico", "/error",
                    "/static/**", "/assets/**"
                ).permitAll()
                .requestMatchers(
                    "/api/auth/register",
                    "/api/auth/owner/register",
                    "/api/auth/login",
                    "/api/auth/admin/login",
                    "/api/auth/otp/verify",
                    "/api/auth/otp/resend",
                    "/api/auth/logout",
                    "/api/auth/me",
                    "/api/auth/csrf"
                ).permitAll()
                .requestMatchers(HttpMethod.GET, "/api/vehicles", "/api/vehicles/**", "/api/shops", "/api/shops/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/bookings/quote", "/api/payments/razorpay/webhook").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/bookings/vehicle/*/booked-dates").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/owner/**").hasRole("SHOP_OWNER")
                .requestMatchers("/api/payments/**").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/bookings", "/api/bookings/*/cancel").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/bookings/customer/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/bookings").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/bookings/*/status").hasAnyRole("SHOP_OWNER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/vehicles/**").hasAnyRole("SHOP_OWNER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/vehicles/**").hasAnyRole("SHOP_OWNER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/vehicles/**").hasAnyRole("SHOP_OWNER", "ADMIN")
                .anyRequest().authenticated()
            )
            .build();
    }
}
