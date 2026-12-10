package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.JobApplicationRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.entity.JobApplication;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class CrossUserIsolationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerUser(String prefix) throws Exception {
        RegisterRequest req = new RegisterRequest();
        req.setName("User " + prefix);
        req.setEmail(prefix + "_" + System.nanoTime() + "@example.com");
        req.setPassword("StrongPass123!");
        req.setPrivacyAccepted(true);

        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void userB_cannotReadUpdateDeleteOrDownload_userA_data() throws Exception {
        String tokenA = registerUser("ownerA");
        String tokenB = registerUser("attackerB");

        // User A creates a job application
        JobApplicationRequest jobReq = new JobApplicationRequest();
        jobReq.setCompanyName("SecretCorpA");
        jobReq.setRole("Staff Engineer");
        jobReq.setLocationType(JobApplication.LocationType.REMOTE);
        jobReq.setAppliedDate(LocalDate.now());
        jobReq.setTags(java.util.List.of("SecretTagA"));

        MvcResult jobRes = mockMvc.perform(post("/api/v1/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();

        long jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).get("id").asLong();

        // User A uploads an attachment
        MockMultipartFile pdf = new MockMultipartFile(
                "file", "secret-resume.pdf", "application/pdf", "%PDF-1.4 secret".getBytes());
        MvcResult attRes = mockMvc.perform(multipart("/api/v1/jobs/" + jobId + "/attachments")
                        .file(pdf)
                        .param("type", "RESUME")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isCreated())
                .andReturn();

        long attId = objectMapper.readTree(attRes.getResponse().getContentAsString()).get("id").asLong();

        // User A creates a tag
        MvcResult tagsRes = mockMvc.perform(get("/api/v1/tags")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tagsJson = objectMapper.readTree(tagsRes.getResponse().getContentAsString());
        long tagId = tagsJson.get(0).get("id").asLong();

        // User B attempts to read/modify/delete User A's job, attachment, and tag -> must all be denied
        mockMvc.perform(get("/api/v1/jobs/" + jobId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/v1/jobs/" + jobId)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/jobs/" + jobId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/jobs/" + jobId + "/attachments").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/jobs/" + jobId + "/attachments/" + attId + "/download")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/jobs/" + jobId + "/attachments/" + attId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/tags/" + tagId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // User B's list, stats, and exports must never contain User A's company
        mockMvc.perform(get("/api/v1/jobs").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("SecretCorpA"))));

        mockMvc.perform(get("/api/v1/export/json").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("SecretCorpA"))));

        // Unauthenticated access to protected endpoints must be 401
        mockMvc.perform(get("/api/v1/jobs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/users/me")).andExpect(status().isUnauthorized());
    }
}
