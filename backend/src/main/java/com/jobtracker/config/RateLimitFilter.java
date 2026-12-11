package com.jobtracker.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.enabled:true}")
    private boolean enabled = true;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.max-requests:30}")
    private int maxRequests = 30;

    // tighter limit for AI calls
    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.ai-max-requests:10}")
    private int aiMaxRequests = 10;

    // general API ceiling per IP to prevent scraping / DoS
    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.api-max-requests:120}")
    private int apiMaxRequests = 120;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.forgot-password-ip-per-hour:5}")
    private int forgotPasswordIpPerHour = 5;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.reset-password-ip-per-hour:10}")
    private int resetPasswordIpPerHour = 10;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.trust-proxy:false}")
    private boolean trustProxy = false;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.trusted-proxy-count:1}")
    private int trustedProxyCount = 1;

    private static final long WINDOW_MILLIS = 60_000L; // 1 minute window
    private static final long HOUR_MILLIS = 3_600_000L; // 1 hour window

    private final ConcurrentMap<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                     @NonNull HttpServletResponse response,
                                     @NonNull FilterChain filterChain) throws ServletException, IOException {

        String uri = request.getRequestURI();
        String bucket = null;
        int limit = 0;
        long windowMillis = WINDOW_MILLIS;

        if (uri.equals("/api/v1/auth/forgot-password")) {
            bucket = "auth:forgot-password";
            limit = forgotPasswordIpPerHour;
            windowMillis = HOUR_MILLIS;
        } else if (uri.equals("/api/v1/auth/reset-password")) {
            bucket = "auth:reset-password";
            limit = resetPasswordIpPerHour;
            windowMillis = HOUR_MILLIS;
        } else if (uri.startsWith("/api/v1/auth/") || uri.equals("/api/v1/users/me/set-password")) {
            bucket = "auth:" + uri;
            limit = maxRequests;
        } else if (uri.startsWith("/api/v1/ai/")) {
            bucket = "ai";
            limit = aiMaxRequests;
        } else if (uri.equals("/api/v1/users/me/password") || uri.equals("/api/v1/users/me")) {
            bucket = "sensitive:" + request.getMethod() + ":" + uri;
            limit = aiMaxRequests;
        } else if (uri.startsWith("/api/v1/")) {
            bucket = "api";
            limit = apiMaxRequests;
        }

        if (enabled && bucket != null) {
            evictExpired();
            Window window = windows.computeIfAbsent(bucket + ":" + clientIp(request), k -> new Window());

            long retryAfterSeconds = window.tryConsume(limit, windowMillis);
            if (retryAfterSeconds > 0) {
                response.setStatus(429);
                response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
                response.setContentType("application/json");
                response.getWriter().write(
                        "{\"error\":\"Too Many Requests\",\"message\":\"Too many attempts. Try again in "
                                + retryAfterSeconds + " seconds\",\"retryAfterSeconds\":" + retryAfterSeconds + "}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    // Clean up old window entries so the hash map doesn't grow indefinitely
    private void evictExpired() {
        if (windows.size() < 1_000) return;
        long now = Instant.now().toEpochMilli();
        windows.entrySet().removeIf(e -> now - e.getValue().windowStart > WINDOW_MILLIS);
    }

    /**
     * Reads the client IP. When trustProxy=true (behind a single trusted proxy like Render/nginx),
     * the rightmost X-Forwarded-For entry is the IP appended by the proxy—reading index 0 would
     * let a client spoof arbitrary IPs by sending a fake X-Forwarded-For header.
     */
    public String resolveClientIp(HttpServletRequest request) {
        return clientIp(request);
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (trustProxy && forwarded != null && !forwarded.isBlank()) {
            java.util.List<String> valid = new java.util.ArrayList<>();
            for (String part : forwarded.split(",")) {
                String candidate = part.trim();
                if (!candidate.isEmpty() && isValidIpLiteral(candidate)) {
                    valid.add(candidate);
                }
            }
            if (!valid.isEmpty()) {
                int hops = Math.max(1, trustedProxyCount);
                int idx = Math.max(0, valid.size() - hops);
                return valid.get(idx);
            }
        }
        return request.getRemoteAddr();
    }

    private boolean isValidIpLiteral(String ip) {
        return ip.matches("^[0-9a-fA-F:.]+$") && ip.length() <= 45;
    }

    // Simple window counter helper
    private static final class Window {
        private volatile long windowStart = Instant.now().toEpochMilli();
        private final AtomicInteger count = new AtomicInteger(0);

        synchronized long tryConsume(int limit, long windowMillis) {
            long now = Instant.now().toEpochMilli();
            if (now - windowStart > windowMillis) {
                windowStart = now;
                count.set(0);
            }
            if (count.incrementAndGet() <= limit) {
                return 0L;
            }
            long remainingMs = windowMillis - (now - windowStart);
            return Math.max(1L, (remainingMs + 999L) / 1000L);
        }
    }
}
