package com.jobtracker.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class SetPasswordRequest {

    @NotBlank(message = "New password is required")
    @Size(min = 10, max = 72, message = "New password must be 10 to 72 characters")
    private String newPassword;

    @NotBlank(message = "Google ID token is required")
    private String googleIdToken;
}
