package com.jobtracker.service;

import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.request.ResetPasswordRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.PasswordResetCode;
import com.jobtracker.entity.RefreshToken;
import com.jobtracker.entity.User;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.exception.DuplicateResourceException;
import com.jobtracker.exception.RateLimitException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.PasswordResetCodeRepository;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserAvatarRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.security.JwtService;
import com.jobtracker.security.LoginAttemptService;
import com.jobtracker.security.PasswordPolicy;
import com.jobtracker.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.atomic.AtomicInteger;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final UserAvatarRepository userAvatarRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetCodeRepository passwordResetCodeRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final LoginAttemptService loginAttemptService;
    private final EmailService emailService;
    private final Environment environment;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.rate-limit.enabled:true}")
    private boolean rateLimitEnabled;

    @Value("${app.rate-limit.forgot-password-email-per-hour:3}")
    private int forgotPasswordEmailPerHour;

    private static final long REUSE_GRACE_SECONDS = 30;
    private static final int RESET_CODE_TTL_MINUTES = 10;
    private static final int MAX_RESET_ATTEMPTS = 5;
    private static final long HOUR_MILLIS = 3_600_000L;
    private static final String GENERIC_RESET_ERROR = "Invalid or expired reset code";

    private final SecureRandom secureRandom = new SecureRandom();
    private final ConcurrentMap<String, EmailWindow> forgotEmailWindows = new ConcurrentHashMap<>();

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        String name = request.getName().trim();

        PasswordPolicy.validate(request.getPassword(), email, name);

        if (userRepository.existsByEmail(email)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = User.builder()
                .name(name)
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .passwordSet(true)
                .privacyAcceptedAt(LocalDateTime.now())
                .role(User.Role.USER)
                .build();

        user = userRepository.save(user);
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String clientIp) {
        String email = request.getEmail().toLowerCase().trim();

        long retryAfter = loginAttemptService.checkLockSeconds(email, clientIp);
        if (retryAfter > 0) {
            throw new RateLimitException("Too many attempts. Try again in " + retryAfter + " seconds", retryAfter);
        }

        long softDelayMs = loginAttemptService.getSoftDelayMs(email);
        if (softDelayMs > 0) {
            try {
                Thread.sleep(softDelayMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.getPassword()));
        } catch (BadCredentialsException e) {
            loginAttemptService.recordFailure(email, clientIp);
            throw e;
        }

        loginAttemptService.reset(email, clientIp);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return issueTokens(user);
    }

    @Transactional
    public AuthResponse googleLogin(com.jobtracker.dto.request.GoogleLoginRequest request) {
        GoogleTokenVerifier.GoogleIdentity identity = googleTokenVerifier.verify(request.getIdToken());
        String normalizedEmail = identity.email().toLowerCase().trim();

        User user = userRepository.findByEmail(normalizedEmail).orElse(null);
        if (user == null) {
            if (!request.isPrivacyAccepted()) {
                throw new BadRequestException("You must agree to the Privacy Policy and Terms");
            }
            // auto-create user on first google login with a random non-usable password hash
            user = userRepository.save(User.builder()
                    .name(identity.name().trim())
                    .email(normalizedEmail)
                    .passwordHash(passwordEncoder.encode(java.util.UUID.randomUUID().toString()))
                    .passwordSet(false)
                    .privacyAcceptedAt(LocalDateTime.now())
                    .role(User.Role.USER)
                    .build());
        }

        return issueTokens(user);
    }

    // Rotate refresh token and issue a fresh access token
    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse refresh(String refreshToken) {
        // Look up token hash in DB
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(refreshToken))
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        // Check if token was already revoked
        if (stored.isRevoked()) {
            LocalDateTime revokedAt = stored.getRevokedAt();
            boolean withinGrace = revokedAt != null
                    && revokedAt.isAfter(LocalDateTime.now().minusSeconds(REUSE_GRACE_SECONDS));
            if (!withinGrace) {
                refreshTokenRepository.revokeAllForUser(stored.getUser().getId(), LocalDateTime.now());
            }
            throw new BadCredentialsException("Invalid refresh token");
        }

        // Check token expiration date
        if (stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadCredentialsException("Refresh token expired");
        }

        // Atomically revoke current token to prevent reuse
        if (refreshTokenRepository.revokeIfActive(stored.getId(), LocalDateTime.now()) == 0) {
            throw new BadCredentialsException("Invalid refresh token");
        }

        return issueTokens(stored.getUser());
    }

    // Daily background cron job to clean up expired tokens from database
    @Scheduled(cron = "0 30 3 * * ?")
    @Transactional
    public void deleteExpiredRefreshTokens() {
        refreshTokenRepository.deleteByExpiresAtBefore(LocalDateTime.now());
    }

    // Log out specific device session by deleting its refresh token
    @Transactional
    public void logoutSession(String refreshToken) {
        refreshTokenRepository.findByTokenHash(hash(refreshToken)).ifPresent(refreshTokenRepository::delete);
    }

    // Log out from all devices by deleting all user's refresh tokens
    @Transactional
    public void logout(Long userId) {
        refreshTokenRepository.deleteByUserId(userId);
    }

    @Transactional
    public String forgotPassword(String rawEmail) {
        String email = rawEmail.toLowerCase().trim();
        if (rateLimitEnabled) {
            long retryAfter = checkEmailRateLimit(email);
            if (retryAfter > 0) {
                throw new RateLimitException("Too many attempts. Try again in " + retryAfter + " seconds", retryAfter);
            }
        }

        userRepository.findByEmail(email).ifPresent(user -> {
            passwordResetCodeRepository.invalidateUnusedForUser(user.getId());
            String code = String.format("%06d", secureRandom.nextInt(1_000_000));
            PasswordResetCode entity = PasswordResetCode.builder()
                    .user(user)
                    .codeHash(hmacSha256Hex(user.getId(), code))
                    .expiresAt(LocalDateTime.now().plusMinutes(RESET_CODE_TTL_MINUTES))
                    .attempts(0)
                    .used(false)
                    .build();
            passwordResetCodeRepository.save(entity);

            if (environment.acceptsProfiles(Profiles.of("dev"))) {
                log.info("Dev password reset code generated for user {}: {}", user.getId(), code);
            }
            emailService.send(
                    user.getEmail(),
                    "JobTracker password reset code",
                    "Your JobTracker password reset code is: " + code
                            + "\n\nThis code expires in " + RESET_CODE_TTL_MINUTES + " minutes."
                            + "\nIf you did not request this, you can ignore this email.");
        });

        return "If an account exists, we sent a code";
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public void resetPassword(ResetPasswordRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException(GENERIC_RESET_ERROR));

        PasswordResetCode resetCode = passwordResetCodeRepository
                .findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new BadRequestException(GENERIC_RESET_ERROR));

        if (resetCode.getExpiresAt().isBefore(LocalDateTime.now()) || resetCode.getAttempts() >= MAX_RESET_ATTEMPTS) {
            resetCode.setUsed(true);
            passwordResetCodeRepository.save(resetCode);
            throw new BadRequestException(GENERIC_RESET_ERROR);
        }

        String expectedHash = hmacSha256Hex(user.getId(), request.getCode().trim());
        boolean matches = MessageDigest.isEqual(
                expectedHash.getBytes(StandardCharsets.UTF_8),
                resetCode.getCodeHash().getBytes(StandardCharsets.UTF_8));
        if (!matches) {
            int nextAttempts = resetCode.getAttempts() + 1;
            resetCode.setAttempts(nextAttempts);
            if (nextAttempts >= MAX_RESET_ATTEMPTS) {
                resetCode.setUsed(true);
            }
            passwordResetCodeRepository.save(resetCode);
            throw new BadRequestException(GENERIC_RESET_ERROR);
        }

        PasswordPolicy.validate(request.getNewPassword(), user.getEmail(), user.getName());

        resetCode.setUsed(true);
        passwordResetCodeRepository.save(resetCode);

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setPasswordSet(true);
        userRepository.save(user);

        refreshTokenRepository.revokeAllForUser(user.getId(), LocalDateTime.now());
        loginAttemptService.reset(email);
    }

    // Helper: generate access token + refresh token and persist refresh token in DB
    public AuthResponse issueTokens(User user) {
        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtService.generateAccessToken(principal, user.getId());
        String refreshToken = jwtService.generateRefreshToken(principal, user.getId());

        RefreshToken tokenEntity = RefreshToken.builder()
                .user(user)
                .tokenHash(hash(refreshToken))
                .expiresAt(LocalDateTime.now().plus(jwtService.getRefreshTokenExpirationMs(), ChronoUnit.MILLIS))
                .revoked(false)
                .build();
        refreshTokenRepository.save(tokenEntity);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .user(UserResponse.from(user, userAvatarRepository.findById(user.getId()).orElse(null)))
                .build();
    }

    // Helper: compute SHA-256 hash of a string
    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private String hmacSha256Hex(Long userId, String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            byte[] keyBytes = (jwtSecret + ":" + userId).getBytes(StandardCharsets.UTF_8);
            mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"));
            byte[] digest = mac.doFinal(code.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Could not compute reset code hash", e);
        }
    }

    private long checkEmailRateLimit(String email) {
        if (forgotEmailWindows.size() > 1_000) {
            long now = Instant.now().toEpochMilli();
            forgotEmailWindows.entrySet().removeIf(e -> now - e.getValue().windowStart > HOUR_MILLIS);
        }
        EmailWindow w = forgotEmailWindows.computeIfAbsent(email, k -> new EmailWindow());
        return w.tryConsume(forgotPasswordEmailPerHour);
    }

    private static final class EmailWindow {
        private volatile long windowStart = Instant.now().toEpochMilli();
        private final AtomicInteger count = new AtomicInteger(0);

        synchronized long tryConsume(int limit) {
            long now = Instant.now().toEpochMilli();
            if (now - windowStart > HOUR_MILLIS) {
                windowStart = now;
                count.set(0);
            }
            if (count.incrementAndGet() <= limit) {
                return 0L;
            }
            long remainingMs = HOUR_MILLIS - (now - windowStart);
            return Math.max(1L, (remainingMs + 999L) / 1000L);
        }
    }
}
