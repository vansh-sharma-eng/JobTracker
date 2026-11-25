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

/**
 * Simple in-memory fixed-window rate limiter for sensitive auth endpoints
 * (register/login/refresh/logout) and the paid AI endpoints. Limits each client IP to a fixed number
 * of requests per rolling window.
 *
 * Intentionally dependency-free. For a multi-instance deployment, replace
 * the in-memory map with a shared store (e.g. Redis) so limits are enforced
 * consistently across instances.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.enabled:true}")
    private boolean enabled = true;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.max-requests:30}")
    private int maxRequests = 30;

    /** AI calls cost real money (LLM tokens), so they get a much tighter per-IP limit. */
    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.ai-max-requests:10}")
    private int aiMaxRequests = 10;

    @org.springframework.beans.factory.annotation.Value("${app.rate-limit.trust-proxy:false}")
    private boolean trustProxy = false;

    private static final long WINDOW_MILLIS = 60_000L; // 1 minute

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

    /** Drops idle windows so the map cannot grow without bound (one entry per client IP). */
    private void evictExpired() {
        if (windows.size() < 1_000) return;
        long now = Instant.now().toEpochMilli();
        windows.entrySet().removeIf(e -> now - e.getValue().windowStart > WINDOW_MILLIS);
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        // X-Forwarded-For is client-controlled; only honour it behind a trusted reverse proxy.
        if (trustProxy && forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    /** Fixed-window counter that resets itself once the window elapses. */
    private static final class Window {
        private volatile long windowStart = Instant.now().toEpochMilli();
        private final AtomicInteger count = new AtomicInteger(0);

        synchronized boolean tryConsume(int limit) {
            long now = Instant.now().toEpochMilli();
            if (now - windowStart > WINDOW_MILLIS) {
                windowStart = now;
                count.set(0);
            }
            return count.incrementAndGet() <= limit;
        }
    }
}
