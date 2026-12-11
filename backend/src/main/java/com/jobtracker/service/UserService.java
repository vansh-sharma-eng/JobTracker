package com.jobtracker.service;

import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.DeleteAccountRequest;
import com.jobtracker.dto.request.SetPasswordRequest;
import com.jobtracker.dto.request.UpdateProfileRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.Attachment;
import com.jobtracker.entity.User;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.AttachmentRepository;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.security.PasswordPolicy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AttachmentRepository attachmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;
    private final GmailService gmailService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final AuthService authService;

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        return UserResponse.from(findUser(userId));
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = findUser(userId);
        user.setName(request.getName().trim());
        user = userRepository.save(user);
        return UserResponse.from(user);
    }

    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = findUser(userId);
        if (!user.isPasswordSet()) {
            throw new BadRequestException("No password is set yet. Use the set-password endpoint with Google verification.");
        }
        if (request.getCurrentPassword() == null || request.getCurrentPassword().isBlank()
                || !passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new BadRequestException("New password must be different from your current password");
        }
        PasswordPolicy.validate(request.getNewPassword(), user.getEmail(), user.getName());
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setPasswordSet(true);
        user = userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(userId, LocalDateTime.now());
        return authService.issueTokens(user);
    }

    @Transactional
    public void setPassword(Long userId, SetPasswordRequest request) {
        User user = findUser(userId);
        if (user.isPasswordSet()) {
            throw new BadRequestException("Password is already set. Use the change-password endpoint instead.");
        }
        GoogleTokenVerifier.GoogleIdentity identity = googleTokenVerifier.verify(request.getGoogleIdToken());
        String verifiedEmail = identity.email().toLowerCase().trim();
        if (!verifiedEmail.equals(user.getEmail().toLowerCase().trim())) {
            throw new BadRequestException("Google account does not match your signed-in email");
        }
        PasswordPolicy.validate(request.getNewPassword(), user.getEmail(), user.getName());
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setPasswordSet(true);
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(userId, LocalDateTime.now());
    }

    @Transactional
    public void deleteAccount(Long userId, DeleteAccountRequest request) {
        if (!"DELETE".equals(request.getConfirm())) {
            throw new BadRequestException("Please type DELETE to confirm account deletion");
        }
        User user = findUser(userId);
        if (user.isPasswordSet()) {
            if (request.getPassword() == null || request.getPassword().isBlank()
                    || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
                throw new BadRequestException("Password is incorrect");
            }
        }

        List<String> filesToDelete = new ArrayList<>();
        for (Attachment att : attachmentRepository.findByJobApplicationUserId(userId)) {
            if (att.getFilePath() != null && !att.getFilePath().isBlank()) {
                filesToDelete.add(att.getFilePath());
            }
        }
        if (user.getProfileImagePath() != null && !user.getProfileImagePath().isBlank()) {
            filesToDelete.add(user.getProfileImagePath());
        }

        gmailService.revokeAndDisconnect(userId);
        userRepository.delete(user);
        userRepository.flush();

        for (String path : filesToDelete) {
            try {
                fileStorageService.delete(path);
            } catch (Exception e) {
                log.warn("Could not delete file {} during account cleanup: {}", path, e.getMessage());
            }
        }
    }

    @Transactional
    public UserResponse updateProfileImage(Long userId, MultipartFile file) {
        User user = findUser(userId);
        String oldPath = user.getProfileImagePath();

        String newPath = fileStorageService.storeProfileImage(file);
        user.setProfileImagePath(newPath);
        user = userRepository.save(user);

        if (oldPath != null && !oldPath.isBlank()) {
            fileStorageService.delete(oldPath);
        }
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse deleteProfileImage(Long userId) {
        User user = findUser(userId);
        String oldPath = user.getProfileImagePath();
        if (oldPath != null && !oldPath.isBlank()) {
            fileStorageService.delete(oldPath);
            user.setProfileImagePath(null);
            user = userRepository.save(user);
        }
        return UserResponse.from(user);
    }

    public Resource loadProfileImage(String fileName) {
        if (fileName == null || !fileName.matches("^[a-zA-Z0-9._-]+$") || fileName.contains("..")) {
            throw new BadRequestException("Invalid profile image filename");
        }
        return fileStorageService.loadAsResource("avatars/" + fileName);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
