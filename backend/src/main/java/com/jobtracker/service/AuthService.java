package com.jobtracker.service;

import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.RefreshToken;
import com.jobtracker.entity.User;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.exception.DuplicateResourceException;
import com.jobtracker.exception.RateLimitException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserAvatarRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.security.JwtService;
import com.jobtracker.security.LoginAttemptService;
import com.jobtracker.security.PasswordPolicy;
import com.jobtracker.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final UserAvatarRepository userAvatarRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final LoginAttemptService loginAttemptService;

    private static final long REUSE_GRACE_SECONDS = 30;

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
}
