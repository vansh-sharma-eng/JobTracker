package com.jobtracker.service;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;

/**
 * Thin client for the Anthropic Messages API (no extra dependencies - uses the JDK HttpClient).
 *
 * Disabled automatically when ANTHROPIC_API_KEY is not set; callers then fall back
 * to the built-in rule-based logic. Any failure (network, HTTP error, bad JSON)
 * returns Optional.empty() so the app never breaks because the AI is unavailable.
 */
@Component
@Slf4j
public class LlmClient {

    private static final int MAX_INPUT_CHARS = 12_000;

    /** anthropic | groq | gemini | openai (any OpenAI-compatible endpoint; set base-url). */
    @Value("${app.ai.provider:anthropic}")
    private String provider;

    @Value("${app.ai.api-key:}")
    private String apiKey;

    @Value("${app.ai.model:}")
    private String model;

    @Value("${app.ai.base-url:}")
    private String baseUrl;

    @Value("${app.ai.timeout-seconds:45}")
    private int timeoutSeconds;

    @Value("${app.ai.max-output-tokens:2000}")
    private int maxOutputTokens;

    private final ObjectMapper mapper = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private String p() {
        return provider == null ? "anthropic" : provider.trim().toLowerCase();
    }

    private String effectiveModel() {
        if (model != null && !model.isBlank()) return model;
        return switch (p()) {
            case "groq" -> "llama-3.3-70b-versatile";
            case "gemini" -> "gemini-2.0-flash";
            case "openai" -> "gpt-4o-mini";
            default -> "claude-sonnet-5-5";
        };
    }

    private String effectiveBaseUrl() {
        if (baseUrl != null && !baseUrl.isBlank()) return baseUrl.replaceAll("/+$", "");
        return switch (p()) {
            case "groq" -> "https://api.groq.com/openai/v1";
            case "gemini" -> "https://generativelanguage.googleapis.com/v1beta/openai";
            case "openai" -> "https://api.openai.com/v1";
            default -> "https://api.anthropic.com";
        };
    }

    public boolean isEnabled() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Startup diagnostic: says whether a key was loaded, never prints the key itself. */
    @jakarta.annotation.PostConstruct
    void logAiConfiguration() {
        if (isEnabled()) {
            String k = apiKey.trim();
            log.info("AI: provider={} key loaded (length={}, starts with '{}'), model={}",
                    p(), k.length(), k.substring(0, Math.min(4, k.length())), effectiveModel());
        } else {
            log.warn("AI: NO API KEY loaded (provider={}). AI features will use the built-in fallback. "
                    + "Set app.ai.api-key in application.yml or the AI_API_KEY environment variable.", p());
        }
    }

    /** Caps untrusted text so one request cannot send (and bill) a huge prompt. */
    public static String clip(String text) {
        if (text == null) return "";
        return text.length() <= MAX_INPUT_CHARS ? text : text.substring(0, MAX_INPUT_CHARS);
    }

    /**
     * Asks the model for a JSON object and maps it onto {@code type}.
     *
     * @param system     instructions (trusted)
     * @param userPrompt task + user data (user data must already be wrapped in tags by the caller)
     */
    public <T> Optional<T> generate(String system, String userPrompt, Class<T> type) {
        if (!isEnabled()) {
            log.warn("AI call skipped: no API key is configured, using the built-in fallback");
            return Optional.empty();
        }
        try {
            boolean anthropic = p().equals("anthropic");
            HttpRequest request;
            if (anthropic) {
                Map<String, Object> body = Map.of(
                        "model", effectiveModel(),
                        "max_tokens", maxOutputTokens,
                        "system", system,
                        "messages", java.util.List.of(Map.of("role", "user", "content", userPrompt))
                );
                request = HttpRequest.newBuilder()
                        .uri(URI.create(effectiveBaseUrl() + "/v1/messages"))
                        .timeout(Duration.ofSeconds(timeoutSeconds))
                        .header("content-type", "application/json")
                        .header("x-api-key", apiKey)
                        .header("anthropic-version", "2023-06-01")
                        .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                        .build();
            } else {
                // OpenAI-compatible chat completions (Groq, Gemini, OpenAI, OpenRouter...)
                Map<String, Object> body = Map.of(
                        "model", effectiveModel(),
                        "max_tokens", maxOutputTokens,
                        "messages", java.util.List.of(
                                Map.of("role", "system", "content", system),
                                Map.of("role", "user", "content", userPrompt))
                );
                request = HttpRequest.newBuilder()
                        .uri(URI.create(effectiveBaseUrl() + "/chat/completions"))
                        .timeout(Duration.ofSeconds(timeoutSeconds))
                        .header("content-type", "application/json")
                        .header("Authorization", "Bearer " + apiKey)
                        .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                        .build();
            }

            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                String snippet = response.body() == null ? "" : response.body().replaceAll("\\s+", " ");
                if (snippet.length() > 300) snippet = snippet.substring(0, 300);
                // Status + provider error text only - never the key or the prompt.
                log.warn("LLM call to {} failed with HTTP {}: {}", p(), response.statusCode(), snippet);
                return Optional.empty();
            }

            JsonNode root = mapper.readTree(response.body());
            String text = anthropic
                    ? root.path("content").path(0).path("text").asText("")
                    : root.path("choices").path(0).path("message").path("content").asText("");
            return Optional.ofNullable(mapper.readValue(extractJson(text), type));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("LLM call interrupted");
            return Optional.empty();
        } catch (Exception e) {
            log.warn("LLM call failed: {} {}", e.getClass().getSimpleName(), e.getMessage());
            return Optional.empty();
        }
    }

    /** Models sometimes wrap JSON in ```json fences or add a sentence around it. */
    static String extractJson(String text) {
        int start = text.indexOf('{');
        int end = text.lastIndexOf('}');
        if (start < 0 || end <= start) {
            throw new IllegalArgumentException("No JSON object in model output");
        }
        return text.substring(start, end + 1);
    }
}