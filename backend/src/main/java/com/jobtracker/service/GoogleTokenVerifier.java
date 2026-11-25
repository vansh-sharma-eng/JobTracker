package com.jobtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Verifies a Google ID token using Google's tokeninfo endpoint (signature, expiry and issuer
 * are checked by Google) and then checks the audience against our own client ID.
 */
@Component
public class GoogleTokenVerifier {

    public record GoogleIdentity(String email, String name) {}

    @Value("${app.google.client-id:}")
    private String clientId;

    @Value("${app.google.tokeninfo-url:https://oauth2.googleapis.com/tokeninfo}")
    private String tokenInfoUrl;

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank();
    }

    public GoogleIdentity verify(String idToken) {
        if (!isConfigured()) {
            throw new BadRequestException("Google sign-in is not configured on this server");
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(tokenInfoUrl + "?id_token=" + URLEncoder.encode(idToken, StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(8))
                    .GET().build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                throw new BadRequestException("Invalid Google token");
            }
            JsonNode n = mapper.readTree(res.body());
            String iss = n.path("iss").asText("");
            boolean issOk = iss.equals("accounts.google.com") || iss.equals("https://accounts.google.com");
            boolean audOk = clientId.equals(n.path("aud").asText(""));
            boolean verified = "true".equalsIgnoreCase(n.path("email_verified").asText("false"));
            String email = n.path("email").asText("");
            if (!issOk || !audOk || !verified || email.isBlank()) {
                throw new BadRequestException("Invalid Google token");
            }
            String name = n.path("name").asText("");
            return new GoogleIdentity(email, name.isBlank() ? email.substring(0, email.indexOf('@')) : name);
        } catch (BadRequestException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BadRequestException("Could not verify Google token");
        } catch (Exception e) {
            throw new BadRequestException("Could not verify Google token");
        }
    }
}
