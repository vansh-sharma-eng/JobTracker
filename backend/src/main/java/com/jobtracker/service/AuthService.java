package com.jobtracker.service;

import com.jobtracker.dto.request.LoginRequest;
import com.jobtracker.dto.request.RegisterRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.RefreshToken;
import com.jobtracker.entity.User;
import com.jobtracker.exception.DuplicateResourceException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.security.JwtService;
import com.jobtracker.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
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
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;

    /** Seconds during which a just-rotated refresh token is rejected without killing every session. */
    private static final long REUSE_GRACE_SECONDS = 30;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = User.builder()
                .name(request.getName().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(User.Role.USER)
                .build();

        user = userRepository.save(user);

        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail().toLowerCase().trim();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.getPassword()));

        // UserPrincipal doesn't carry name/role, so load the full user for the response
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return issueTokens(user);
    }

    @Transactional
    public AuthResponse googleLogin(com.jobtracker.dto.request.GoogleLoginRequest request) {
        GoogleTokenVerifier.GoogleIdentity identity = googleTokenVerifier.verify(request.getIdToken());
        String normalizedEmail = identity.email().toLowerCase().trim();
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseGet(() -> userRepository.save(User.builder()
                        .name(identity.name().trim())
                        .email(normalizedEmail)
                        .passwordHash(passwordEncoder.encode(java.util.UUID.randomUUID().toString()))
                        .role(User.Role.USER)
                        .build()));
        return issueTokens(user);
    }

    // noRollbackFor: when a revoked token is replayed we revoke every session, and that must stick
    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse refresh(String refreshToken) {
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(refreshToken))
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        // A rotated (revoked) token showing up again may mean it was copied. But a second browser tab or
        // the extension legitimately races with the first, so inside a short grace window we only reject.
        if (stored.isRevoked()) {
            LocalDateTime revokedAt = stored.getRevokedAt();
            boolean withinGrace = revokedAt != null
                    && revokedAt.isAfter(LocalDateTime.now().minusSeconds(REUSE_GRACE_SECONDS));
            if (!withinGrace) {
                refreshTokenRepository.revokeAllForUser(stored.getUser().getId(), LocalDateTime.now());
            }
            throw new BadCredentialsException("Invalid refresh token");
        }

        if (stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadCredentialsException("Refresh token expired");
        }

        // If a parallel request already rotated this token, the update touches 0 rows
        if (refreshTokenRepository.revokeIfActive(stored.getId(), LocalDateTime.now()) == 0) {
            throw new BadCredentialsException("Invalid refresh token");
        }

        return issueTokens(stored.getUser());
    }

    /** Expired refresh tokens are useless, so drop them once a day. */
    @Scheduled(cron = "0 30 3 * * ?")
    @Transactional
    public void deleteExpiredRefreshTokens() {
        refreshTokenRepository.deleteByExpiresAtBefore(LocalDateTime.now());
    }

    /** Ends only the session that owns this refresh token (idempotent; unknown tokens are ignored). */
    @Transactional
    public void logoutSession(String refreshToken) {
        refreshTokenRepository.findByTokenHash(hash(refreshToken)).ifPresent(refreshTokenRepository::delete);
    }

    @Transactional
    public void logout(Long userId) {
        refreshTokenRepository.deleteByUserId(userId);
    }

    private AuthResponse issueTokens(User user) {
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
                .user(UserResponse.builder()
                        .id(user.getId())
                        .name(user.getName())
                        .email(user.getEmail())
                        .role(user.getRole().name())
                        .build())
                .build();
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
