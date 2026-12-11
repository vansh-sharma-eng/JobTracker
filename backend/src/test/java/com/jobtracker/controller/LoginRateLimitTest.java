package com.jobtracker.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.config.RateLimitFilter;
import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.rate-limit.enabled=true",
        "app.rate-limit.max-requests=30",
        "app.rate-limit.login-max-attempts=5",
        "app.rate-limit.login-ip-max-failures=20",
        "app.rate-limit.login-email-soft-threshold=10",
        "app.rate-limit.login-soft-delay-ms=0"
})
@AutoConfigureMockMvc
class LoginRateLimitTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerUser(String email) throws Exception {
        RegisterRequest reg = new RegisterRequest();
        reg.setName("Rate User");
        reg.setEmail(email);
        reg.setPassword("ValidPassword123");
        reg.setPrivacyAccepted(true);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());
        return email;
    }

    @Test
    void login_lockoutsApplyPerEmailAndIp_andAttackerIpCannotLockVictim() throws Exception {
        String email = registerUser("victim-" + System.nanoTime() + "@example.com");

        LoginRequest wrong = new LoginRequest();
        wrong.setEmail(email);
        wrong.setPassword("WrongPass123");

        // Attacker on 10.0.0.10 fails 5 times -> locked on 10.0.0.10
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .with(req -> { req.setRemoteAddr("10.0.0.10"); return req; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(wrong)))
                    .andExpect(status().isUnauthorized());
        }

        MvcResult lockedRes = mockMvc.perform(post("/api/v1/auth/login")
                        .with(req -> { req.setRemoteAddr("10.0.0.10"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrong)))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.retryAfterSeconds").isNumber())
                .andReturn();

        long firstRetry = objectMapper.readTree(lockedRes.getResponse().getContentAsString())
                .get("retryAfterSeconds").asLong();
        assertTrue(firstRetry >= 1 && firstRetry <= 60);

        // Victim on 10.0.0.20 can still log in with the right password
        LoginRequest valid = new LoginRequest();
        valid.setEmail(email);
        valid.setPassword("ValidPassword123");

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(req -> { req.setRemoteAddr("10.0.0.20"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists());
    }

    @Test
    void login_unknownEmailBehavesIdenticallyToKnownEmail() throws Exception {
        LoginRequest unknown = new LoginRequest();
        unknown.setEmail("unknown-" + System.nanoTime() + "@example.com");
        unknown.setPassword("WrongPass123");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .with(req -> { req.setRemoteAddr("10.0.0.30"); return req; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(unknown)))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(req -> { req.setRemoteAddr("10.0.0.30"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(unknown)))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.retryAfterSeconds").isNumber());
    }

    @Test
    void spoofedXForwardedFor_isIgnoredWhenTrustProxyIsFalse_andTrustedProxyCountPicksRightHop() {
        RateLimitFilter filter = new RateLimitFilter();

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("198.51.100.10");
        req.addHeader("X-Forwarded-For", "1.2.3.4, 203.0.113.5, 10.0.0.2");

        // trustProxy=false ignores X-Forwarded-For completely
        ReflectionTestUtils.setField(filter, "trustProxy", false);
        assertEquals("198.51.100.10", filter.resolveClientIp(req));

        // trustProxy=true, trustedProxyCount=1 picks rightmost
        ReflectionTestUtils.setField(filter, "trustProxy", true);
        ReflectionTestUtils.setField(filter, "trustedProxyCount", 1);
        assertEquals("10.0.0.2", filter.resolveClientIp(req));

        // trustedProxyCount=2 skips 1 internal proxy hop and picks the client IP before it
        ReflectionTestUtils.setField(filter, "trustedProxyCount", 2);
        assertEquals("203.0.113.5", filter.resolveClientIp(req));
    }
}
