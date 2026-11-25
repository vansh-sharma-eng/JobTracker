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

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.trust-proxy:false}")
    private boolean trustProxy = false;

    private static final long WINDOW_MILLIS = 60_000L; // 1 minute window

    private final ConcurrentMap<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                     @NonNull HttpServletResponse response,
                                     @NonNull FilterChain filterChain) throws ServletException, IOException {

        String uri = request.getRequestURI();
        String bucket = null;
        int limit = 0;

        if (uri.startsWith("/api/v1/auth/")) {
            bucket = "auth:" + uri;
            limit = maxRequests;
        } else if (uri.startsWith("/api/v1/ai/")) {
            bucket = "ai";
            limit = aiMaxRequests;
        }

        if (enabled && bucket != null) {
            evictExpired();
            Window window = windows.computeIfAbsent(bucket + ":" + clientIp(request), k -> new Window());

            if (!window.tryConsume(limit)) {
                response.setStatus(429);
                response.setHeader("Retry-After", "60");
                response.setContentType("application/json");
                response.getWriter().write(
                        "{\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded, please try again later\"}");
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

    // Helper to get client IP address (handles reverse proxies if enabled)
    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (trustProxy && forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    // Simple window counter helper
    private static final class Window {
        private volatile long windowStart = Instant.now().toEpochMilli();
        private final AtomicInteger count = new AtomicInteger(0);

        synchronized boolean tryConsume(int limit) {
            long now = Instant.now().toEpochMilli();
            // Reset counter if one minute has passed
            if (now - windowStart > WINDOW_MILLIS) {
                windowStart = now;
                count.set(0);
            }
            return count.incrementAndGet() <= limit;
        }
    }
}
