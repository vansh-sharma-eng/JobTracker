package com.jobtracker.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.DeleteAccountRequest;
import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.request.UpdateProfileRequest;
import com.jobtracker.repository.UserAvatarRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserAvatarRepository userAvatarRepository;

    private String registerAndGetToken(String email) throws Exception {
        RegisterRequest register = new RegisterRequest();
        register.setName("Original Name");
        register.setEmail(email);
        register.setPassword("InitialPass123");
        register.setPrivacyAccepted(true);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(register)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void updateProfileName_updatesUserAndPersists() throws Exception {
        String token = registerAndGetToken("settings-name@example.com");

        UpdateProfileRequest req = new UpdateProfileRequest();
        req.setName("Updated Candidate");

        mockMvc.perform(patch("/api/v1/users/me/profile")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Candidate"))
                .andExpect(jsonPath("$.email").value("settings-name@example.com"));

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Candidate"));
    }

    @Test
    void changePassword_validatesCurrentAndAllowsLoginWithNewPassword() throws Exception {
        String email = "settings-pass@example.com";
        String token = registerAndGetToken(email);

        ChangePasswordRequest wrongReq = new ChangePasswordRequest();
        wrongReq.setCurrentPassword("WrongPass123");
        wrongReq.setNewPassword("NewSecurePass123");

        mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongReq)))
                .andExpect(status().isBadRequest());

        ChangePasswordRequest validReq = new ChangePasswordRequest();
        validReq.setCurrentPassword("InitialPass123");
        validReq.setNewPassword("NewSecurePass123");

        mockMvc.perform(put("/api/v1/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists())
                .andExpect(jsonPath("$.refreshToken").exists());

        LoginRequest login = new LoginRequest();
        login.setEmail(email);
        login.setPassword("NewSecurePass123");

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists());
    }

    @Test
    void uploadFetchAndDeleteAvatar_scalesTo256Jpeg_enforcesValidation_andIsolatesUsers() throws Exception {
        String emailA = "avatar-a-" + System.nanoTime() + "@example.com";
        String tokenA = registerAndGetToken(emailA);
        String tokenB = registerAndGetToken("avatar-b-" + System.nanoTime() + "@example.com");

        // Non-image with .png extension is rejected
        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "evil.png", "image/png", "not-an-image".getBytes());
        mockMvc.perform(multipart("/api/v1/users/me/avatar")
                        .file(fakePng)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());

        // Oversized file (> 5 MB) is rejected
        byte[] over5Mb = new byte[(5 * 1024 * 1024) + 10];
        over5Mb[0] = (byte) 0xFF;
        over5Mb[1] = (byte) 0xD8;
        over5Mb[2] = (byte) 0xFF;
        MockMultipartFile tooBig = new MockMultipartFile("file", "big.jpg", "image/jpeg", over5Mb);
        mockMvc.perform(multipart("/api/v1/users/me/avatar")
                        .file(tooBig)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());

        // Valid 400x300 PNG is cropped and scaled to 256x256 JPEG
        BufferedImage img = new BufferedImage(400, 300, BufferedImage.TYPE_INT_ARGB);
        var g = img.createGraphics();
        g.setColor(Color.BLUE);
        g.fillRect(0, 0, 400, 300);
        g.dispose();
        ByteArrayOutputStream pngBytes = new ByteArrayOutputStream();
        ImageIO.write(img, "png", pngBytes);

        MockMultipartFile validPng = new MockMultipartFile(
                "file", "avatar.png", "image/png", pngBytes.toByteArray());

        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/users/me/avatar")
                        .file(validPng)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasAvatar").value(true))
                .andExpect(jsonPath("$.avatarVersion").isNumber())
                .andReturn();

        long userAId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult getRes = mockMvc.perform(get("/api/v1/users/me/avatar")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(header().exists("ETag"))
                .andReturn();

        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(getRes.getResponse().getContentAsByteArray()));
        assertEquals(256, decoded.getWidth());
        assertEquals(256, decoded.getHeight());

        String etag = getRes.getResponse().getHeader("ETag");
        mockMvc.perform(get("/api/v1/users/me/avatar")
                        .header("Authorization", "Bearer " + tokenA)
                        .header("If-None-Match", etag))
                .andExpect(status().isNotModified());

        // User B only ever sees their own avatar (404 since B has none)
        mockMvc.perform(get("/api/v1/users/me/avatar")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Delete works
        mockMvc.perform(delete("/api/v1/users/me/avatar")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasAvatar").value(false));

        mockMvc.perform(get("/api/v1/users/me/avatar")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // Re-upload and verify account deletion removes the avatar row
        mockMvc.perform(multipart("/api/v1/users/me/avatar")
                        .file(validPng)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        DeleteAccountRequest del = new DeleteAccountRequest();
        del.setConfirm("DELETE");
        del.setPassword("InitialPass123");
        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(del)))
                .andExpect(status().isNoContent());

        assertFalse(userAvatarRepository.existsById(userAId));
    }
}
