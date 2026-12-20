package com.example.demo.controllers;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.config.JwtConfig;
import com.example.demo.dtos.auth.AuthResponseDto;
import com.example.demo.dtos.auth.LoginDto;
import com.example.demo.dtos.auth.RegisterDto;
import com.example.demo.models.Role;
import com.example.demo.models.User;
import com.example.demo.repositories.RoleRepository;
import com.example.demo.repositories.UserRepository;

@RestController
@RequestMapping("/Api/Auth/")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtConfig jwtConfig;

    public AuthController(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            JwtConfig jwtConfig) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtConfig = jwtConfig;
    }

    @PostMapping("Register")
    public ResponseEntity<AuthResponseDto> register(@RequestBody RegisterDto registerDto) {
        if (registerDto.getUserName() == null || registerDto.getUserName().isBlank()
                || registerDto.getPassword() == null || registerDto.getPassword().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(AuthResponseDto.error("Username and password are required"));
        }

        if (userRepository.existsByName(registerDto.getUserName())) {
            return ResponseEntity.badRequest()
                    .body(AuthResponseDto.error("Username is already taken"));
        }

        // Public signup always assigns the standard USER role (create if missing as safety fallback)
        Role userRole = roleRepository.findByName("USER")
                .orElseGet(() -> roleRepository.save(new Role(null, "USER")));

        User user = new User();
        user.setName(registerDto.getUserName().trim());
        user.setPassword(passwordEncoder.encode(registerDto.getPassword()));
        user.setEmail(registerDto.getEmail());
        user.setRole("USER");
        user.setRoles(new ArrayList<>(List.of(userRole)));

        userRepository.save(user);

        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(user.getName(), registerDto.getPassword()));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        String token = jwtConfig.generateToken(authentication);
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        return ResponseEntity.ok(new AuthResponseDto(token, user.getName(), roles));
    }

    @PostMapping("Login")
    public ResponseEntity<AuthResponseDto> login(@RequestBody LoginDto loginDto) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(loginDto.getUserName(), loginDto.getPassword()));
            SecurityContextHolder.getContext().setAuthentication(authentication);
            String token = jwtConfig.generateToken(authentication);
            List<String> roles = authentication.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .toList();
            return ResponseEntity.ok(new AuthResponseDto(token, loginDto.getUserName(), roles));
        } catch (BadCredentialsException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponseDto.error("Invalid username or password"));
        }
    }

    @GetMapping("Users")
    public ResponseEntity<List<Map<String, Object>>> listUsers() {
        List<Map<String, Object>> users = userRepository.findAll().stream()
                .map(u -> Map.<String, Object>of(
                        "id", u.getId(),
                        "userName", u.getName(),
                        "email", u.getEmail() != null ? u.getEmail() : "",
                        "role", u.getRole() != null ? u.getRole() : "USER"))
                .toList();
        return ResponseEntity.ok(users);
    }

    @PutMapping("Users/{id}/Role")
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        String requestedRole = body.getOrDefault("role", "USER").toUpperCase();
        if (!List.of("ADMIN", "MANAGER", "USER").contains(requestedRole)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid role: " + requestedRole));
        }

        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));

        Role role = roleRepository.findByName(requestedRole)
                .orElseGet(() -> roleRepository.save(new Role(null, requestedRole)));

        user.setRole(requestedRole);
        user.setRoles(new ArrayList<>(List.of(role)));
        userRepository.save(user);

        return ResponseEntity.ok(Map.of(
                "id", user.getId(),
                "userName", user.getName(),
                "role", user.getRole()));
    }
}
