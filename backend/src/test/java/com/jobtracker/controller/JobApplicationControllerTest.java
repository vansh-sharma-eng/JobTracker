package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.RegisterRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Core job CRUD plus the guarantees that matter most: users are isolated and tokens are not interchangeable. */
@SpringBootTest
@AutoConfigureMockMvc
class JobApplicationControllerTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    private JsonNode userA;
    private JsonNode userB;

    @BeforeEach
    void setUp() throws Exception {
        userA = register("a");
        userB = register("b");
    }

    private JsonNode register(String prefix) throws Exception {
        RegisterRequest r = new RegisterRequest();
        r.setName("User " + prefix);
        r.setEmail(prefix + "_" + System.nanoTime() + "@example.com");
        r.setPassword("SecurePass123");
        r.setPrivacyAccepted(true);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(r)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    private static String bearer(JsonNode user) {
        return "Bearer " + user.get("accessToken").asText();
    }

    private long createJob(JsonNode user, String company) throws Exception {
        String body = """
                {"companyName":"%s","role":"Backend Engineer","locationType":"REMOTE",
                 "appliedDate":"2026-01-15","status":"APPLIED"}""".formatted(company);
        MvcResult res = mockMvc.perform(post("/api/v1/jobs").header("Authorization", bearer(user))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    @Test
    void createReadUpdateStatusDelete_roundTrip() throws Exception {
        long id = createJob(userA, "Acme");

        mockMvc.perform(get("/api/v1/jobs/" + id).header("Authorization", bearer(userA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Acme"))
                .andExpect(jsonPath("$.status").value("APPLIED"));

        mockMvc.perform(patch("/api/v1/jobs/" + id + "/status").header("Authorization", bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INTERVIEW\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INTERVIEW"));

        mockMvc.perform(delete("/api/v1/jobs/" + id).header("Authorization", bearer(userA)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/jobs/" + id).header("Authorization", bearer(userA)))
                .andExpect(status().isNotFound());
    }

    @Test
    void create_withMissingCompany_isRejected() throws Exception {
        mockMvc.perform(post("/api/v1/jobs").header("Authorization", bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"Dev\",\"locationType\":\"REMOTE\",\"appliedDate\":\"2026-01-15\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anotherUser_cannotReadUpdateOrDeleteMyJob() throws Exception {
        long id = createJob(userA, "PrivateCo");

        mockMvc.perform(get("/api/v1/jobs/" + id).header("Authorization", bearer(userB)))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/jobs/" + id + "/status").header("Authorization", bearer(userB))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"OFFER\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/jobs/" + id).header("Authorization", bearer(userB)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/jobs/" + id + "/attachments").header("Authorization", bearer(userB)))
                .andExpect(status().isNotFound());

        // still intact for the owner
        mockMvc.perform(get("/api/v1/jobs/" + id).header("Authorization", bearer(userA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPLIED"));
    }

    @Test
    void list_onlyReturnsOwnJobs() throws Exception {
        createJob(userA, "OnlyAJob");
        mockMvc.perform(get("/api/v1/jobs").header("Authorization", bearer(userB)))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("OnlyAJob"))));
    }

    @Test
    void noToken_isUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/jobs")).andExpect(status().isUnauthorized());
    }

    @Test
    void refreshToken_cannotBeUsedAsAccessToken() throws Exception {
        String refresh = userA.get("refreshToken").asText();
        mockMvc.perform(get("/api/v1/jobs").header("Authorization", "Bearer " + refresh))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refresh_rotatesTokenAndOldOneStopsWorking() throws Exception {
        String refresh = userA.get("refreshToken").asText();
        String body = "{\"refreshToken\":\"" + refresh + "\"}";

        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logout_withoutAccessToken_revokesThatRefreshToken() throws Exception {
        String refresh = userA.get("refreshToken").asText();
        String body = "{\"refreshToken\":\"" + refresh + "\"}";

        // no Authorization header: the access token may already have expired
        mockMvc.perform(post("/api/v1/auth/logout").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refreshReplayRightAfterRotation_doesNotKillTheNewSession() throws Exception {
        String refresh = userA.get("refreshToken").asText();
        String body = "{\"refreshToken\":\"" + refresh + "\"}";

        MvcResult first = mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn();
        String newRefresh = objectMapper.readTree(first.getResponse().getContentAsString()).get("refreshToken").asText();

        // a parallel tab replays the old token inside the grace window: rejected, but not treated as theft
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + newRefresh + "\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void create_withJavascriptJobUrl_isRejected() throws Exception {
        String body = """
                {"companyName":"Evil","role":"Dev","locationType":"REMOTE","appliedDate":"2026-01-15",
                 "jobUrl":"javascript:alert(1)"}""";
        mockMvc.perform(post("/api/v1/jobs").header("Authorization", bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void malformedJson_returns400Not500() throws Exception {
        mockMvc.perform(post("/api/v1/jobs").header("Authorization", bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void dashboardStats_countsOnlyOwnJobs() throws Exception {
        createJob(userA, "StatsCo");
        mockMvc.perform(get("/api/v1/jobs/stats").header("Authorization", bearer(userA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalApplied").value(1));
        mockMvc.perform(get("/api/v1/jobs/stats").header("Authorization", bearer(userB)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalApplied").value(0));
    }
}
