package com.jobtracker.service;

import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.UpdateProfileRequest;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.User;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;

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
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = findUser(userId);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(userId, LocalDateTime.now());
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
