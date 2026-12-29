
package drive.config;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
public class Security {

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain filter(
    HttpSecurity http,
    @Value("${app.cors.allowed-origins}") List<String> allowedOrigins
  ) throws Exception {

    var cors = new CorsConfiguration();

    cors.setAllowedOrigins(allowedOrigins);
    cors.setAllowCredentials(true);
    cors.setAllowedMethods(
      List.of("GET", "POST", "PUT", "DELETE", "OPTIONS")
    );
    cors.setAllowedHeaders(
      List.of("Content-Type", "X-CSRF-TOKEN")
    );

    return http
      .cors(c -> c.configurationSource(r -> cors))
      .authorizeHttpRequests(a ->
        a
          .requestMatchers(
            "/error",
            "/api/auth/**",
            "/api/vehicles",
            "/api/vehicles/**",
            "/api/categories",
            "/api/contact"
          )
          .permitAll()
          .requestMatchers("/api/admin/**")
          .hasRole("ADMIN")
          .anyRequest()
          .authenticated()
      )
      .exceptionHandling(e ->
        e.authenticationEntryPoint((r, s, x) -> s.setStatus(401))
      )
      .logout(l ->
        l
          .logoutUrl("/api/auth/logout")
          .logoutSuccessHandler((r, s, a) -> s.setStatus(204))
      )
      .build();
  }
}
