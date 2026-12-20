package com.example.demo;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.example.demo.controllers.AuthController;
import com.example.demo.dtos.auth.AuthResponseDto;
import com.example.demo.dtos.auth.LoginDto;
import com.example.demo.dtos.auth.RegisterDto;
import com.example.demo.repositories.RoleRepository;

@SpringBootTest
class AuthControllerTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private RoleRepository roleRepository;

    @Test
    void rolesAreSeededOnStartup() {
        assertThat(roleRepository.findByName("ADMIN")).isPresent();
        assertThat(roleRepository.findByName("MANAGER")).isPresent();
        assertThat(roleRepository.findByName("USER")).isPresent();
    }

    @Test
    void registerAssignsUserRoleAndReturnsToken() {
        RegisterDto dto = new RegisterDto();
        dto.setUserName("test_engineer");
        dto.setEmail("engineer@test.local");
        dto.setPassword("secret123");
        dto.setRole("Engineer");

        ResponseEntity<AuthResponseDto> response = authController.register(dto);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getAccessToken()).isNotBlank();
        assertThat(response.getBody().getRoles()).contains("USER");
    }

    @Test
    void loginRejectsBadPassword() {
        LoginDto login = new LoginDto();
        login.setUserName("admin");
        login.setPassword("wrong-password");

        ResponseEntity<AuthResponseDto> response = authController.login(login);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
