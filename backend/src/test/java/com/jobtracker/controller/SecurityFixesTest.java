package com.jobtracker.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityFixesTest {

    @Autowired
    private MockMvc mockMvc;

    /** The old endpoint trusted a bare email and issued a session. It must now refuse. */
    @Test
    void googleLogin_withBareEmail_isRejected() throws Exception {
        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"name\":\"Victim\"}"))
                .andExpect(status().isBadRequest());
    }

    /** With no Google client configured, even a well-formed token request must not log anyone in. */
    @Test
    void googleLogin_withTokenButNotConfigured_isRejected() throws Exception {
        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"fake.token.value\"}"))
                .andExpect(status().isBadRequest());
    }
}
