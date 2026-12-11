package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.GoogleLoginRequest;
import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RefreshTokenRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.request.SetPasswordRequest;
import com.jobtracker.service.GoogleTokenVerifier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthSecurityAndGoogleTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private GoogleTokenVerifier googleTokenVerifier;

    @Test
    void register_requiresPrivacyAcceptedAndStrongPassword() throws Exception {
        RegisterRequest noPrivacy = new RegisterRequest();
        noPrivacy.setName("Alice");
        noPrivacy.setEmail("alice-priv@example.com");
        noPrivacy.setPassword("StrongPass123");
        noPrivacy.setPrivacyAccepted(false);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(noPrivacy)))
                .andExpect(status().isBadRequest());

        RegisterRequest shortPw = new RegisterRequest();
        shortPw.setName("Alice");
        shortPw.setEmail("alice-short@example.com");
        shortPw.setPassword("Short1234"); // 9 chars
        shortPw.setPrivacyAccepted(true);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(shortPw)))
                .andExpect(status().isBadRequest());

        RegisterRequest sameAsEmail = new RegisterRequest();
        sameAsEmail.setName("Alice");
        sameAsEmail.setEmail("alice-same@example.com");
        sameAsEmail.setPassword("alice-same@example.com");
        sameAsEmail.setPrivacyAccepted(true);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sameAsEmail)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void login_locksAccountAfterFiveFailedAttempts_withGenericError() throws Exception {
        String email = "throttle-" + System.nanoTime() + "@example.com";
        RegisterRequest register = new RegisterRequest();
        register.setName("Throttle User");
        register.setEmail(email);
        register.setPassword("ValidPassword123");
        register.setPrivacyAccepted(true);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(register)))
                .andExpect(status().isCreated());

        LoginRequest wrong = new LoginRequest();
        wrong.setEmail(email);
        wrong.setPassword("WrongPassword123");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(wrong)))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.message").value("Invalid email or password"));
        }

        // Even with the right password, the 6th attempt from the same IP is locked with 429
        LoginRequest valid = new LoginRequest();
        valid.setEmail(email);
        valid.setPassword("ValidPassword123");

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isTooManyRequests())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().exists("Retry-After"))
                .andExpect(jsonPath("$.retryAfterSeconds").isNumber());
    }

    @Test
    void googleUser_hasNoPasswordInitially_requiresPrivacyOnSignup_andCanSetPassword() throws Exception {
        String email = "google-user-" + System.nanoTime() + "@example.com";
        when(googleTokenVerifier.verify("valid-id-token"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Google User"));

        // New Google user without privacyAccepted is rejected
        GoogleLoginRequest withoutPrivacy = GoogleLoginRequest.builder()
                .idToken("valid-id-token")
                .privacyAccepted(false)
                .build();

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(withoutPrivacy)))
                .andExpect(status().isBadRequest());

        // First sign-up with privacyAccepted succeeds and exposes hasPassword=false
        GoogleLoginRequest withPrivacy = GoogleLoginRequest.builder()
                .idToken("valid-id-token")
                .privacyAccepted(true)
                .build();

        MvcResult res = mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(withPrivacy)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.hasPassword").value(false))
                .andReturn();

        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        String token = json.get("accessToken").asText();
        String refreshToken = json.get("refreshToken").asText();

        // Existing Google user can log in again without re-sending privacyAccepted
        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(withoutPrivacy)))
                .andExpect(status().isOk());

        // Google user cannot bypass verification via PUT /api/v1/users/me/password
        ChangePasswordRequest changeReq = new ChangePasswordRequest();
        changeReq.setNewPassword("MyNewPassword123");
        mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(changeReq)))
                .andExpect(status().isBadRequest());

        // Wrong-email Google token is rejected
        when(googleTokenVerifier.verify("other-user-token"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("someone-else@example.com", "Other User"));

        SetPasswordRequest wrongEmailReq = new SetPasswordRequest();
        wrongEmailReq.setNewPassword("MyNewPassword123");
        wrongEmailReq.setGoogleIdToken("other-user-token");

        mockMvc.perform(post("/api/v1/users/me/set-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongEmailReq)))
                .andExpect(status().isBadRequest());

        // Valid Google token for the same email succeeds (204) and revokes refresh tokens
        SetPasswordRequest validSetReq = new SetPasswordRequest();
        validSetReq.setNewPassword("MyNewPassword123");
        validSetReq.setGoogleIdToken("valid-id-token");

        mockMvc.perform(post("/api/v1/users/me/set-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validSetReq)))
                .andExpect(status().isNoContent());

        // Prior refresh token was revoked when password was set
        RefreshTokenRequest refreshReq = new RefreshTokenRequest();
        refreshReq.setRefreshToken(refreshToken);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(refreshReq)))
                .andExpect(status().isUnauthorized());

        // Now email + password login works and reports hasPassword=true
        LoginRequest login = new LoginRequest();
        login.setEmail(email);
        login.setPassword("MyNewPassword123");

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.hasPassword").value(true));
    }

    @Test
    void emailUser_cannotUseSetPasswordEndpoint_andChangePasswordStillWorks() throws Exception {
        String email = "email-user-" + System.nanoTime() + "@example.com";
        RegisterRequest register = new RegisterRequest();
        register.setName("Email User");
        register.setEmail(email);
        register.setPassword("InitialPass123");
        register.setPrivacyAccepted(true);

        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(register)))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .get("accessToken").asText();

        when(googleTokenVerifier.verify("valid-id-token"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Email User"));

        SetPasswordRequest setReq = new SetPasswordRequest();
        setReq.setNewPassword("AnotherPass123");
        setReq.setGoogleIdToken("valid-id-token");

        mockMvc.perform(post("/api/v1/users/me/set-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(setReq)))
                .andExpect(status().isBadRequest());

        ChangePasswordRequest changeReq = new ChangePasswordRequest();
        changeReq.setCurrentPassword("InitialPass123");
        changeReq.setNewPassword("UpdatedPass123");

        mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(changeReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists());
    }
}
