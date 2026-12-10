package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.DeleteAccountRequest;
import com.jobtracker.dto.request.GoogleLoginRequest;
import com.jobtracker.dto.request.JobApplicationRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.entity.JobApplication;
import com.jobtracker.repository.JobApplicationRepository;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.service.GoogleTokenVerifier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AccountDeletionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JobApplicationRepository jobRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @MockBean
    private GoogleTokenVerifier googleTokenVerifier;

    @Test
    void deleteAccount_validatesConfirmAndPassword_andRemovesUserAndData() throws Exception {
        String email = "delete-me-" + System.nanoTime() + "@example.com";
        RegisterRequest register = new RegisterRequest();
        register.setName("Delete Candidate");
        register.setEmail(email);
        register.setPassword("DeletePass123");
        register.setPrivacyAccepted(true);

        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(register)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.get("accessToken").asText();
        long userId = regJson.get("user").get("id").asLong();

        // Create a job application and upload an attachment
        JobApplicationRequest jobReq = new JobApplicationRequest();
        jobReq.setCompanyName("Acme Corp");
        jobReq.setRole("Backend Engineer");
        jobReq.setLocationType(JobApplication.LocationType.REMOTE);
        jobReq.setAppliedDate(java.time.LocalDate.now());

        MvcResult jobRes = mockMvc.perform(post("/api/v1/jobs")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();

        long jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).get("id").asLong();

        MockMultipartFile pdf = new MockMultipartFile(
                "file", "resume.pdf", "application/pdf", "%PDF-1.4 sample".getBytes());
        mockMvc.perform(multipart("/api/v1/jobs/" + jobId + "/attachments")
                        .file(pdf)
                        .param("type", "RESUME")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated());

        // JSON export works before deletion
        mockMvc.perform(get("/api/v1/export/json")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON));

        // Wrong confirm rejected
        DeleteAccountRequest badConfirm = new DeleteAccountRequest();
        badConfirm.setConfirm("NOPE");
        badConfirm.setPassword("DeletePass123");

        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badConfirm)))
                .andExpect(status().isBadRequest());

        // Wrong password rejected
        DeleteAccountRequest badPw = new DeleteAccountRequest();
        badPw.setConfirm("DELETE");
        badPw.setPassword("WrongPass123");

        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badPw)))
                .andExpect(status().isBadRequest());

        // Valid deletion returns 204 and cascades
        DeleteAccountRequest valid = new DeleteAccountRequest();
        valid.setConfirm("DELETE");
        valid.setPassword("DeletePass123");

        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isNoContent());

        assertTrue(userRepository.findById(userId).isEmpty());
        assertEquals(0, jobRepository.countByUserId(userId));
        assertEquals(0, refreshTokenRepository.findAll().stream().filter(t -> t.getUser().getId().equals(userId)).count());
    }

    @Test
    void deleteAccount_forGoogleUserWithoutPassword_succeedsWithConfirmOnly() throws Exception {
        String email = "google-delete-" + System.nanoTime() + "@example.com";
        when(googleTokenVerifier.verify("del-google-token"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Google Delete"));

        GoogleLoginRequest gReq = GoogleLoginRequest.builder()
                .idToken("del-google-token")
                .privacyAccepted(true)
                .build();

        MvcResult res = mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(gReq)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        String token = json.get("accessToken").asText();
        long userId = json.get("user").get("id").asLong();

        DeleteAccountRequest del = new DeleteAccountRequest();
        del.setConfirm("DELETE");

        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(del)))
                .andExpect(status().isNoContent());

        assertTrue(userRepository.findById(userId).isEmpty());
    }
}
