package com.jobtracker.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class DeleteAccountRequest {

    private String password;

    @NotBlank(message = "Confirmation is required")
    private String confirm;
}
