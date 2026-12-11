package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.ForgotPasswordRequest;
import com.jobtracker.dto.request.GoogleLoginRequest;
import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RefreshTokenRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.request.ResetPasswordRequest;
import com.jobtracker.entity.PasswordResetCode;
import com.jobtracker.entity.User;
import com.jobtracker.repository.PasswordResetCodeRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.service.EmailService;
import com.jobtracker.service.GoogleTokenVerifier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PasswordResetTest {

    @TestConfiguration
    static class TestEmailConfig {
        @Bean
        @Primary
        CapturingEmailService capturingEmailService() {
            return new CapturingEmailService();
        }
    }

    static class CapturingEmailService implements EmailService {
        String lastTo;
        String lastSubject;
        String lastBody;

        @Override
        public void send(String to, String subject, String body) {
            this.lastTo = to;
            this.lastSubject = subject;
            this.lastBody = body;
        }

        void clear() {
            lastTo = null;
            lastSubject = null;
            lastBody = null;
        }

        String extractCode() {
            if (lastBody == null) return null;
            Matcher m = Pattern.compile("(\\d{6})").matcher(lastBody);
            return m.find() ? m.group(1) : null;
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CapturingEmailService emailService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordResetCodeRepository resetCodeRepository;

    @MockBean
    private GoogleTokenVerifier googleTokenVerifier;

    @BeforeEach
    void clearCapturedEmail() {
        emailService.clear();
    }

    private JsonNode registerUser(String email) throws Exception {
        RegisterRequest req = new RegisterRequest();
        req.setName("Reset User");
        req.setEmail(email);
        req.setPassword("InitialPass123");
        req.setPrivacyAccepted(true);

        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    @Test
    void forgotPassword_unknownEmail_returnsGenericMessageAndSendsNothing() throws Exception {
        ForgotPasswordRequest req = new ForgotPasswordRequest();
        req.setEmail("nobody-" + System.nanoTime() + "@example.com");

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("If an account exists, we sent a code"));

        assertNull(emailService.lastTo);
    }

    @Test
    void forgotAndResetPassword_succeeds_revokesSessions_andPreventsReuse() throws Exception {
        String email = "reset-ok-" + System.nanoTime() + "@example.com";
        JsonNode auth = registerUser(email);
        String oldRefresh = auth.get("refreshToken").asText();

        ForgotPasswordRequest forgot = new ForgotPasswordRequest();
        forgot.setEmail(email);

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forgot)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("If an account exists, we sent a code"));

        String code = emailService.extractCode();
        assertNotNull(code);
        assertEquals(email, emailService.lastTo);

        ResetPasswordRequest reset = new ResetPasswordRequest();
        reset.setEmail(email);
        reset.setCode(code);
        reset.setNewPassword("BrandNewPass123");

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reset)))
                .andExpect(status().isNoContent());

        // Old refresh token is revoked
        RefreshTokenRequest refreshReq = new RefreshTokenRequest();
        refreshReq.setRefreshToken(oldRefresh);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(refreshReq)))
                .andExpect(status().isUnauthorized());

        // Reusing the same code fails
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reset)))
                .andExpect(status().isBadRequest());

        // Login with new password succeeds
        LoginRequest login = new LoginRequest();
        login.setEmail(email);
        login.setPassword("BrandNewPass123");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists());
    }

    @Test
    void resetPassword_locksCodeAfterFiveWrongAttempts_andRejectsExpiredCode() throws Exception {
        String email = "reset-attempts-" + System.nanoTime() + "@example.com";
        registerUser(email);

        ForgotPasswordRequest forgot = new ForgotPasswordRequest();
        forgot.setEmail(email);
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forgot)))
                .andExpect(status().isOk());

        String realCode = emailService.extractCode();
        String wrongCode = realCode.equals("000000") ? "111111" : "000000";

        ResetPasswordRequest attempt = new ResetPasswordRequest();
        attempt.setEmail(email);
        attempt.setCode(wrongCode);
        attempt.setNewPassword("AnotherNewPass123");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/reset-password")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(attempt)))
                    .andExpect(status().isBadRequest());
        }

        // Real code is now dead after 5 wrong attempts
        attempt.setCode(realCode);
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attempt)))
                .andExpect(status().isBadRequest());

        // Request a new code and force it expired
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forgot)))
                .andExpect(status().isOk());
        String secondCode = emailService.extractCode();

        User user = userRepository.findByEmail(email).orElseThrow();
        PasswordResetCode latest = resetCodeRepository
                .findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElseThrow();
        latest.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        resetCodeRepository.save(latest);

        attempt.setCode(secondCode);
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attempt)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void googleOnlyAccount_canSetPasswordViaResetFlow() throws Exception {
        String email = "google-reset-" + System.nanoTime() + "@example.com";
        when(googleTokenVerifier.verify("g-reset-tok"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Google Reset"));

        GoogleLoginRequest gReq = GoogleLoginRequest.builder()
                .idToken("g-reset-tok")
                .privacyAccepted(true)
                .build();

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(gReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.hasPassword").value(false));

        ForgotPasswordRequest forgot = new ForgotPasswordRequest();
        forgot.setEmail(email);
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forgot)))
                .andExpect(status().isOk());

        String code = emailService.extractCode();
        ResetPasswordRequest reset = new ResetPasswordRequest();
        reset.setEmail(email);
        reset.setCode(code);
        reset.setNewPassword("GoogleAccountPass123");

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reset)))
                .andExpect(status().isNoContent());

        LoginRequest login = new LoginRequest();
        login.setEmail(email);
        login.setPassword("GoogleAccountPass123");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.hasPassword").value(true));
    }

    @Test
    void changePassword_rejectsSamePassword_andKeepsCurrentSessionAlive() throws Exception {
        String email = "changepw-session-" + System.nanoTime() + "@example.com";
        JsonNode auth = registerUser(email);
        String accessToken = auth.get("accessToken").asText();
        String oldRefresh = auth.get("refreshToken").asText();

        ChangePasswordRequest same = new ChangePasswordRequest();
        same.setCurrentPassword("InitialPass123");
        same.setNewPassword("InitialPass123");

        mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(same)))
                .andExpect(status().isBadRequest());

        ChangePasswordRequest valid = new ChangePasswordRequest();
        valid.setCurrentPassword("InitialPass123");
        valid.setNewPassword("UpdatedPass456");

        MvcResult changeRes = mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists())
                .andExpect(jsonPath("$.refreshToken").exists())
                .andReturn();

        JsonNode newAuth = objectMapper.readTree(changeRes.getResponse().getContentAsString());
        String newAccess = newAuth.get("accessToken").asText();
        String newRefresh = newAuth.get("refreshToken").asText();

        // Old refresh token was revoked
        RefreshTokenRequest oldRefreshReq = new RefreshTokenRequest();
        oldRefreshReq.setRefreshToken(oldRefresh);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(oldRefreshReq)))
                .andExpect(status().isUnauthorized());

        // New refresh token and access token work for the current session
        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + newAccess))
                .andExpect(status().isOk());

        RefreshTokenRequest newRefreshReq = new RefreshTokenRequest();
        newRefreshReq.setRefreshToken(newRefresh);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newRefreshReq)))
                .andExpect(status().isOk());
    }
}
