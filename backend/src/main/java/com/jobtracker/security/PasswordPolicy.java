package com.jobtracker.security;

import com.jobtracker.exception.BadRequestException;

import java.nio.charset.StandardCharsets;

public final class PasswordPolicy {

    public static final int MIN_LENGTH = 10;
    public static final int MAX_BYTES = 72;

    private PasswordPolicy() {}

    public static void validate(String password, String email, String name) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new BadRequestException("Password must be at least 10 characters");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw new BadRequestException("Password must be at most 72 bytes");
        }
        String normalized = password.trim().toLowerCase();
        if (email != null && !email.isBlank() && normalized.equals(email.trim().toLowerCase())) {
            throw new BadRequestException("Password must not be the same as your email");
        }
        if (name != null && !name.isBlank() && normalized.equals(name.trim().toLowerCase())) {
            throw new BadRequestException("Password must not be the same as your name");
        }
    }
}
