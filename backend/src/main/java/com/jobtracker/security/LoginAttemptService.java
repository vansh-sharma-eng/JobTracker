package com.jobtracker.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Component
public class LoginAttemptService {

    public static final long WINDOW_MILLIS = 15 * 60 * 1000L;
    private static final long[] BACKOFF_SECONDS = {60L, 120L, 240L, 480L, 900L};

    @Value("${app.rate-limit.login-max-attempts:5}")
    private int maxAttempts = 5;

    @Value("${app.rate-limit.login-ip-max-failures:20}")
    private int ipMaxFailures = 20;

    @Value("${app.rate-limit.login-ip-lock-seconds:300}")
    private long ipLockSeconds = 300L;

    @Value("${app.rate-limit.login-email-soft-threshold:10}")
    private int emailSoftThreshold = 10;

    @Value("${app.rate-limit.login-soft-delay-ms:500}")
    private long softDelayMs = 500L;

    private final ConcurrentMap<String, AttemptState> emailIpAttempts = new ConcurrentHashMap<>();
    private final ConcurrentMap<String, AttemptState> ipAttempts = new ConcurrentHashMap<>();
    private final ConcurrentMap<String, AttemptState> emailSoftAttempts = new ConcurrentHashMap<>();

    public long checkLockSeconds(String email, String ip) {
        long now = Instant.now().toEpochMilli();
        long emailIpRetry = getRetrySeconds(emailIpAttempts.get(emailIpKey(email, ip)), now);
        long ipRetry = getRetrySeconds(ipAttempts.get(normalize(ip)), now);
        return Math.max(emailIpRetry, ipRetry);
    }

    public long getSoftDelayMs(String email) {
        if (email == null || softDelayMs <= 0) return 0L;
        AttemptState state = emailSoftAttempts.get(normalize(email));
        if (state == null) return 0L;
        return state.getCount(Instant.now().toEpochMilli()) >= emailSoftThreshold ? softDelayMs : 0L;
    }

    public void recordFailure(String email, String ip) {
        long now = Instant.now().toEpochMilli();
        evictOldEntries(now);

        if (email != null) {
            emailIpAttempts.computeIfAbsent(emailIpKey(email, ip), k -> new AttemptState())
                    .recordFailure(now, maxAttempts, true, 0L);
            emailSoftAttempts.computeIfAbsent(normalize(email), k -> new AttemptState())
                    .recordFailure(now, Integer.MAX_VALUE, false, 0L);
        }
        if (ip != null && !ip.isBlank()) {
            ipAttempts.computeIfAbsent(normalize(ip), k -> new AttemptState())
                    .recordFailure(now, ipMaxFailures, false, ipLockSeconds);
        }
    }

    public void reset(String email, String ip) {
        if (email == null) return;
        emailIpAttempts.remove(emailIpKey(email, ip));
        emailSoftAttempts.remove(normalize(email));
    }

    public void reset(String email) {
        if (email == null) return;
        String prefix = normalize(email) + "|";
        emailIpAttempts.keySet().removeIf(k -> k.startsWith(prefix));
        emailSoftAttempts.remove(normalize(email));
    }

    private long getRetrySeconds(AttemptState state, long now) {
        return state == null ? 0L : state.retryAfterSeconds(now);
    }

    private String emailIpKey(String email, String ip) {
        return normalize(email) + "|" + normalize(ip);
    }

    private String normalize(String v) {
        return v == null ? "" : v.toLowerCase().trim();
    }

    private void evictOldEntries(long now) {
        if (emailIpAttempts.size() >= 2_000) {
            emailIpAttempts.entrySet().removeIf(e -> e.getValue().isExpired(now));
        }
        if (ipAttempts.size() >= 2_000) {
            ipAttempts.entrySet().removeIf(e -> e.getValue().isExpired(now));
        }
        if (emailSoftAttempts.size() >= 2_000) {
            emailSoftAttempts.entrySet().removeIf(e -> e.getValue().isExpired(now));
        }
    }

    private static final class AttemptState {
        private int count = 0;
        private int lockTier = 0;
        private long windowStart = Instant.now().toEpochMilli();
        private long lockedUntil = 0L;

        synchronized long retryAfterSeconds(long now) {
            if (lockedUntil > now) {
                return Math.max(1L, (lockedUntil - now + 999L) / 1000L);
            }
            if (lockedUntil > 0L && now >= lockedUntil) {
                count = 0;
                lockedUntil = 0L;
                windowStart = now;
            }
            return 0L;
        }

        synchronized int getCount(long now) {
            if (now - windowStart > WINDOW_MILLIS) {
                count = 0;
                windowStart = now;
            }
            return count;
        }

        synchronized void recordFailure(long now, int threshold, boolean exponentialBackoff, long fixedLockSeconds) {
            if (now - windowStart > WINDOW_MILLIS) {
                count = 0;
                windowStart = now;
                lockedUntil = 0L;
            }
            count++;
            if (count >= threshold) {
                long lockSec;
                if (exponentialBackoff) {
                    int idx = Math.min(lockTier, BACKOFF_SECONDS.length - 1);
                    lockSec = BACKOFF_SECONDS[idx];
                    lockTier++;
                } else {
                    lockSec = fixedLockSeconds;
                }
                lockedUntil = now + (lockSec * 1000L);
            }
        }

        synchronized boolean isExpired(long now) {
            return lockedUntil <= now && (now - windowStart > WINDOW_MILLIS);
        }
    }
}
