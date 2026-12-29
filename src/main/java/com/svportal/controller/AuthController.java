package com.svportal.controller;
import com.svportal.model.Customer;
import com.svportal.repository.CustomerRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import java.util.Map;
@RestController @RequestMapping("/api/auth")
public class AuthController {
 private final CustomerRepository repo;
 public AuthController(CustomerRepository repo){this.repo=repo;}
 @PostMapping("/register") public ResponseEntity<?> register(@RequestBody Customer c){
  if(repo.findByEmail(c.getEmail()).isPresent()) return ResponseEntity.badRequest().body(Map.of("message","Email already registered"));
  c.setRole("CUSTOMER"); return ResponseEntity.ok(repo.save(c));
 }
 @PostMapping("/login") public ResponseEntity<?> login(@RequestBody Map<String,String> body){
  return repo.findByEmail(body.get("email")).filter(c->c.getPassword().equals(body.get("password")))
   .<ResponseEntity<?>>map(c->ResponseEntity.ok(Map.of("id",c.getId(),"name",c.getFullName(),"email",c.getEmail(),"role",c.getRole())))
   .orElseGet(()->ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message","Invalid email or password")));
 }
}
