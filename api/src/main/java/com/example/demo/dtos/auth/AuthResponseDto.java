package com.example.demo.dtos.auth;

import java.util.List;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class AuthResponseDto {
    private String accessToken;
    private String tokenType = "Bearer ";
    private String userName;
    private List<String> roles;
    private String message;

    public AuthResponseDto(String accessToken) {
        this.accessToken = accessToken;
    }

    public AuthResponseDto(String accessToken, String userName, List<String> roles) {
        this.accessToken = accessToken;
        this.userName = userName;
        this.roles = roles;
    }

    public static AuthResponseDto error(String message) {
        AuthResponseDto dto = new AuthResponseDto();
        dto.setMessage(message);
        return dto;
    }
}
