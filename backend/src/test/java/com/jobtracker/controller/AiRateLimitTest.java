package com.jobtracker.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "app.rate-limit.enabled=true",
        "app.rate-limit.max-requests=1000",
        "app.rate-limit.ai-max-requests=3"
})
class AiRateLimitTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @Test
    void aiEndpoints_areRateLimited() throws Exception {
        RegisterRequest r = new RegisterRequest();
        r.setName("Limited");
        r.setEmail("rl_" + System.nanoTime() + "@example.com");
        r.setPassword("SecurePass123");
        r.setPrivacyAccepted(true);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(r)))
                .andExpect(status().isCreated()).andReturn();
        String jwt = objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();

        String body = "{\"jobDescription\":\"Java Spring Boot developer\",\"resumeText\":\"I know Java and Spring Boot\"}";
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/ai/match-resume").header("Authorization", "Bearer " + jwt)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(post("/api/v1/ai/match-resume").header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests());
    }
}
