package com.jobtracker.security;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtServiceTest {

    private static JwtService withSecret(String secret) {
        JwtService s = new JwtService();
        ReflectionTestUtils.setField(s, "secret", secret);
        return s;
    }

    @Test
    void placeholderMissingOrShortSecrets_areRejectedAtStartup() {
        assertThrows(IllegalStateException.class, () -> withSecret("").validateSecret());
        assertThrows(IllegalStateException.class, () -> withSecret(null).validateSecret());
        assertThrows(IllegalStateException.class, () -> withSecret("short").validateSecret());
        assertThrows(IllegalStateException.class,
                () -> withSecret("CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_AT_LEAST_256_BITS_LONG").validateSecret());
    }

    @Test
    void realLookingSecret_isAccepted() {
        assertDoesNotThrow(() -> withSecret("k9Zp3vQ7xLm2Rt8WcY1uBn6HsDf4GjAe5TqXoVi0Pw=").validateSecret());
    }
}
