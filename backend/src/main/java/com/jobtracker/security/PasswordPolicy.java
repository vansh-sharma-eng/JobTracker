package com.jobtracker.security;

import com.jobtracker.exception.BadRequestException;

public final class PasswordPolicy {

    public static final int MIN_LENGTH = 10;

    private PasswordPolicy() {}

    public static void validate(String password, String email, String name) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new BadRequestException("Password must be at least 10 characters");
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
