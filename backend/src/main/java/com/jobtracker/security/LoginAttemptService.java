package com.jobtracker.security;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Per-account login throttling: 5 failed attempts within 15 minutes locks the account for 15 minutes.
 */
@Component
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 5;
    public static final long WINDOW_MILLIS = 15 * 60 * 1000L;

    private final ConcurrentMap<String, AttemptState> attempts = new ConcurrentHashMap<>();

    public boolean isLocked(String email) {
        if (email == null) return false;
        AttemptState state = attempts.get(email.toLowerCase().trim());
        if (state == null) return false;
        return state.isLocked(Instant.now().toEpochMilli());
    }

    public void recordFailure(String email) {
        if (email == null) return;
        evictOldEntries();
        String key = email.toLowerCase().trim();
        attempts.computeIfAbsent(key, k -> new AttemptState())
                .recordFailure(Instant.now().toEpochMilli());
    }

    public void reset(String email) {
        if (email == null) return;
        attempts.remove(email.toLowerCase().trim());
    }

    private void evictOldEntries() {
        if (attempts.size() < 2_000) return;
        long now = Instant.now().toEpochMilli();
        attempts.entrySet().removeIf(e -> e.getValue().isExpired(now));
    }

    private static final class AttemptState {
        private int count = 0;
        private long windowStart = Instant.now().toEpochMilli();
        private long lockedUntil = 0L;

        synchronized boolean isLocked(long now) {
            if (lockedUntil > now) {
                return true;
            }
            if (lockedUntil > 0L && now >= lockedUntil) {
                count = 0;
                lockedUntil = 0L;
                windowStart = now;
            }
            return false;
        }

        synchronized void recordFailure(long now) {
            if (now - windowStart > WINDOW_MILLIS) {
                count = 0;
                windowStart = now;
                lockedUntil = 0L;
            }
            count++;
            if (count >= MAX_ATTEMPTS) {
                lockedUntil = now + WINDOW_MILLIS;
            }
        }

        synchronized boolean isExpired(long now) {
            return lockedUntil <= now && (now - windowStart > WINDOW_MILLIS);
        }
    }
}
