package com.jobtracker.service;

import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.DeleteAccountRequest;
import com.jobtracker.dto.request.SetPasswordRequest;
import com.jobtracker.dto.request.UpdateProfileRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.Attachment;
import com.jobtracker.entity.User;
import com.jobtracker.entity.UserAvatar;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.AttachmentRepository;
import com.jobtracker.repository.RefreshTokenRepository;
import com.jobtracker.repository.UserAvatarRepository;
import com.jobtracker.repository.UserRepository;
import com.jobtracker.security.PasswordPolicy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private static final long MAX_AVATAR_BYTES = 5L * 1024 * 1024;
    private static final int MAX_AVATAR_DIMENSION = 6000;
    private static final int AVATAR_SIZE = 256;

    private final UserRepository userRepository;
    private final UserAvatarRepository userAvatarRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AttachmentRepository attachmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;
    private final GmailService gmailService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final AuthService authService;

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        User user = findUser(userId);
        return UserResponse.from(user, userAvatarRepository.findById(userId).orElse(null));
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = findUser(userId);
        user.setName(request.getName().trim());
        user = userRepository.save(user);
        return UserResponse.from(user, userAvatarRepository.findById(userId).orElse(null));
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

        userAvatarRepository.deleteById(userId);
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
    public UserResponse uploadAvatar(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded image is empty");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new BadRequestException("Image must be 5 MB or smaller");
        }
        byte[] rawBytes;
        try {
            rawBytes = file.getBytes();
        } catch (IOException e) {
            throw new BadRequestException("Could not read uploaded image");
        }
        if (!hasValidImageMagicBytes(rawBytes)) {
            throw new BadRequestException("Please upload a valid PNG, JPEG, or GIF image");
        }

        byte[] processedJpeg = normalizeAvatarToJpeg(rawBytes);
        User user = findUser(userId);
        UserAvatar avatar = userAvatarRepository.findById(userId).orElseGet(UserAvatar::new);
        avatar.setUserId(userId);
        avatar.setContentType("image/jpeg");
        avatar.setData(processedJpeg);
        avatar.setUpdatedAt(Instant.now());
        avatar = userAvatarRepository.save(avatar);
        return UserResponse.from(user, avatar);
    }

    @Transactional(readOnly = true)
    public UserAvatar getAvatar(Long userId) {
        return userAvatarRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Avatar not found"));
    }

    @Transactional
    public UserResponse deleteAvatar(Long userId) {
        User user = findUser(userId);
        if (userAvatarRepository.existsById(userId)) {
            userAvatarRepository.deleteById(userId);
        }
        return UserResponse.from(user, null);
    }

    private byte[] normalizeAvatarToJpeg(byte[] rawBytes) {
        try (ImageInputStream iis = ImageIO.createImageInputStream(new ByteArrayInputStream(rawBytes))) {
            if (iis == null) {
                throw new BadRequestException("Unreadable image file");
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(iis);
            if (!readers.hasNext()) {
                throw new BadRequestException("Unsupported image format");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(iis, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || width > MAX_AVATAR_DIMENSION || height > MAX_AVATAR_DIMENSION) {
                    throw new BadRequestException("Image dimensions are invalid or too large");
                }
                BufferedImage decoded = reader.read(0);
                if (decoded == null) {
                    throw new BadRequestException("Could not decode image");
                }

                int cropSize = Math.min(decoded.getWidth(), decoded.getHeight());
                int cropX = (decoded.getWidth() - cropSize) / 2;
                int cropY = (decoded.getHeight() - cropSize) / 2;
                BufferedImage cropped = decoded.getSubimage(cropX, cropY, cropSize, cropSize);

                BufferedImage output = new BufferedImage(AVATAR_SIZE, AVATAR_SIZE, BufferedImage.TYPE_INT_RGB);
                Graphics2D g = output.createGraphics();
                try {
                    g.setColor(Color.WHITE);
                    g.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
                    g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    g.drawImage(cropped, 0, 0, AVATAR_SIZE, AVATAR_SIZE, null);
                } finally {
                    g.dispose();
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                if (!ImageIO.write(output, "jpg", baos)) {
                    throw new BadRequestException("Could not encode avatar image");
                }
                return baos.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (IOException e) {
            throw new BadRequestException("Could not process image");
        }
    }

    private boolean hasValidImageMagicBytes(byte[] bytes) {
        if (bytes == null || bytes.length < 3) return false;
        boolean isJpeg = (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
        boolean isPng = bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G'
                && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A;
        boolean isGif = bytes.length >= 6
                && new String(bytes, 0, 6, StandardCharsets.US_ASCII).matches("GIF8[79]a");
        return isJpeg || isPng || isGif;
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
