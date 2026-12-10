package com.jobtracker.controller;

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

@SpringBootTest
@AutoConfigureMockMvc
class GmailAndTagsTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    private String jwt;

    @BeforeEach
    void setUp() throws Exception {
        RegisterRequest r = new RegisterRequest();
        r.setName("Tester");
        r.setEmail("gt_" + System.nanoTime() + "@example.com");
        r.setPassword("SecurePass123");
        r.setPrivacyAccepted(true);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(r)))
                .andExpect(status().isCreated()).andReturn();
        jwt = objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void gmailStatus_notConnectedByDefault() throws Exception {
        mockMvc.perform(get("/api/v1/integrations/gmail/status").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.connected").value(false));
    }

    @Test
    void gmailScan_withoutConnection_isRejected() throws Exception {
        mockMvc.perform(post("/api/v1/integrations/gmail/scan").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isBadRequest());
    }

    @Test
    void gmailAuthUrl_withoutServerCredentials_isRejected() throws Exception {
        mockMvc.perform(get("/api/v1/integrations/gmail/auth-url").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isBadRequest());
    }

    @Test
    void gmailCallback_withBadState_redirectsToErrorWithoutAuth() throws Exception {
        mockMvc.perform(get("/api/v1/integrations/gmail/callback?code=x&state=bogus"))
                .andExpect(status().isFound());
    }

    @Test
    void tag_createUpdateDelete() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/tags").header("Authorization", "Bearer " + jwt)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"dream\",\"color\":\"#111111\"}"))
                .andExpect(status().isCreated()).andReturn();
        long id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/tags/" + id).header("Authorization", "Bearer " + jwt)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"dream\",\"color\":\"#222222\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.color").value("#222222"));

        mockMvc.perform(delete("/api/v1/tags/" + id).header("Authorization", "Bearer " + jwt))
                .andExpect(status().isNoContent());
    }
}
