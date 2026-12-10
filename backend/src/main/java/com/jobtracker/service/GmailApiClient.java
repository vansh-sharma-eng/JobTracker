package com.jobtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Minimal Google OAuth2 + Gmail REST client built on the JDK HttpClient (no extra dependencies). */
@Component
public class GmailApiClient {

    /** Thrown when Google rejects the refresh token (user revoked access). */
    public static class InvalidGrantException extends RuntimeException {
        public InvalidGrantException(String m) { super(m); }
    }

    public record Tokens(String accessToken, String refreshToken) {}

    public record GmailMessage(String id, String from, String subject, String body) {}

    @Value("${app.google.client-id:}")
    private String clientId;

    @Value("${app.google.client-secret:}")
    private String clientSecret;

    @Value("${app.gmail.redirect-uri:http://localhost:8080/api/v1/integrations/gmail/callback}")
    private String redirectUri;

    @Value("${app.gmail.api-base:https://gmail.googleapis.com/gmail/v1}")
    private String apiBase;

    @Value("${app.gmail.token-url:https://oauth2.googleapis.com/token}")
    private String tokenUrl;

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
    }

    public String buildAuthUrl(String state) {
        return "https://accounts.google.com/o/oauth2/v2/auth"
                + "?client_id=" + enc(clientId)
                + "&redirect_uri=" + enc(redirectUri)
                + "&response_type=code"
                + "&scope=" + enc("https://www.googleapis.com/auth/gmail.readonly")
                + "&access_type=offline"
                + "&prompt=consent"
                + "&state=" + enc(state);
    }

    public Tokens exchangeCode(String code) {
        JsonNode n = postForm(Map.of(
                "code", code,
                "client_id", clientId,
                "client_secret", clientSecret,
                "redirect_uri", redirectUri,
                "grant_type", "authorization_code"));
        return new Tokens(n.path("access_token").asText(""), n.path("refresh_token").asText(""));
    }

    public String refreshAccessToken(String refreshToken) {
        JsonNode n = postForm(Map.of(
                "refresh_token", refreshToken,
                "client_id", clientId,
                "client_secret", clientSecret,
                "grant_type", "refresh_token"));
        return n.path("access_token").asText("");
    }

    public String profileEmail(String accessToken) {
        return get(accessToken, apiBase + "/users/me/profile").path("emailAddress").asText("");
    }

    public List<String> listMessageIds(String accessToken, String query, int max) {
        JsonNode n = get(accessToken, apiBase + "/users/me/messages?maxResults=" + max + "&q=" + enc(query));
        List<String> ids = new ArrayList<>();
        for (JsonNode m : n.path("messages")) ids.add(m.path("id").asText());
        return ids;
    }

    public GmailMessage getMessage(String accessToken, String id) {
        JsonNode n = get(accessToken, apiBase + "/users/me/messages/" + id + "?format=full");
        String from = "", subject = "";
        for (JsonNode h : n.path("payload").path("headers")) {
            String name = h.path("name").asText("");
            if (name.equalsIgnoreCase("From")) from = h.path("value").asText("");
            else if (name.equalsIgnoreCase("Subject")) subject = h.path("value").asText("");
        }
        String body = extractText(n.path("payload"), "text/plain");
        if (body.isBlank()) {
            body = extractText(n.path("payload"), "text/html").replaceAll("(?s)<[^>]*>", " ");
        }
        if (body.isBlank()) body = n.path("snippet").asText("");
        if (body.length() > 8000) body = body.substring(0, 8000);
        return new GmailMessage(id, from, subject, body);
    }

    private String extractText(JsonNode part, String mime) {
        if (mime.equalsIgnoreCase(part.path("mimeType").asText("")) && part.path("body").hasNonNull("data")) {
            try {
                return new String(Base64.getUrlDecoder().decode(part.path("body").path("data").asText()), StandardCharsets.UTF_8);
            } catch (IllegalArgumentException e) {
                return "";
            }
        }
        for (JsonNode child : part.path("parts")) {
            String t = extractText(child, mime);
            if (!t.isBlank()) return t;
        }
        return "";
    }

    // ---------------- HTTP helpers ----------------

    private JsonNode postForm(Map<String, String> form) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : new LinkedHashMap<>(form).entrySet()) {
            if (sb.length() > 0) sb.append('&');
            sb.append(enc(e.getKey())).append('=').append(enc(e.getValue()));
        }
        try {
            HttpRequest req = HttpRequest.newBuilder().uri(URI.create(tokenUrl))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(sb.toString())).build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            JsonNode body = mapper.readTree(res.body());
            if (res.statusCode() / 100 != 2) {
                if ("invalid_grant".equals(body.path("error").asText())) {
                    throw new InvalidGrantException("Google access was revoked or expired");
                }
                throw new IllegalStateException("Google token endpoint returned HTTP " + res.statusCode());
            }
            return body;
        } catch (InvalidGrantException | IllegalStateException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while calling Google");
        } catch (Exception e) {
            throw new IllegalStateException("Could not reach Google: " + e.getClass().getSimpleName());
        }
    }

    private JsonNode get(String accessToken, String url) {
        try {
            HttpRequest req = HttpRequest.newBuilder().uri(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET().build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() / 100 != 2) {
                throw new IllegalStateException("Gmail API returned HTTP " + res.statusCode());
            }
            return mapper.readTree(res.body());
        } catch (IllegalStateException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while calling Gmail");
        } catch (Exception e) {
            throw new IllegalStateException("Could not reach Gmail: " + e.getClass().getSimpleName());
        }
    }

    public void revokeToken(String token) {
        if (token == null || token.isBlank()) return;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://oauth2.googleapis.com/revoke?token=" + enc(token)))
                    .timeout(Duration.ofSeconds(5))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();
            http.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception ignored) {
            // Best-effort revocation during account deletion
        }
    }

    private static String enc(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }
}
