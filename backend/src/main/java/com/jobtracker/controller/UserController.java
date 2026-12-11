package com.jobtracker.controller;

import com.jobtracker.dto.request.ChangePasswordRequest;
import com.jobtracker.dto.request.DeleteAccountRequest;
import com.jobtracker.dto.request.SetPasswordRequest;
import com.jobtracker.dto.request.UpdateProfileRequest;
import com.jobtracker.dto.response.AuthResponse;
import com.jobtracker.dto.response.UserResponse;
import com.jobtracker.entity.UserAvatar;
import com.jobtracker.security.CurrentUser;
import com.jobtracker.service.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "User profile, password, and avatar settings")
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMe() {
        return ResponseEntity.ok(userService.getProfile(CurrentUser.id()));
    }

    @PatchMapping("/me/profile")
    public ResponseEntity<UserResponse> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(userService.updateProfile(CurrentUser.id(), request));
    }

    @PutMapping("/me/password")
    public ResponseEntity<AuthResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        return ResponseEntity.ok(userService.changePassword(CurrentUser.id(), request));
    }

    @PostMapping("/me/set-password")
    public ResponseEntity<Void> setPassword(@Valid @RequestBody SetPasswordRequest request) {
        userService.setPassword(CurrentUser.id(), request);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
        userService.deleteAccount(CurrentUser.id(), request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/me/avatar", consumes = "multipart/form-data")
    public ResponseEntity<UserResponse> uploadAvatar(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(userService.uploadAvatar(CurrentUser.id(), file));
    }

    @GetMapping("/me/avatar")
    public ResponseEntity<byte[]> getAvatar(@RequestHeader(value = "If-None-Match", required = false) String ifNoneMatch) {
        UserAvatar avatar = userService.getAvatar(CurrentUser.id());
        String etag = "\"" + avatar.getUpdatedAt().toEpochMilli() + "\"";
        if (ifNoneMatch != null && ifNoneMatch.trim().equals(etag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED)
                    .cacheControl(CacheControl.noCache().cachePrivate())
                    .eTag(etag)
                    .build();
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .eTag(etag)
                .contentType(MediaType.parseMediaType(avatar.getContentType()))
                .body(avatar.getData());
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<UserResponse> deleteAvatar() {
        return ResponseEntity.ok(userService.deleteAvatar(CurrentUser.id()));
    }
}
