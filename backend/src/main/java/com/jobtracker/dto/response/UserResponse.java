package com.jobtracker.dto.response;

import com.jobtracker.entity.User;
import com.jobtracker.entity.UserAvatar;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private Long id;
    private String name;
    private String email;
    private String role;
    private boolean hasAvatar;
    private Long avatarVersion;
    private boolean hasPassword;

    public static UserResponse from(User user) {
        return from(user, null);
    }

    public static UserResponse from(User user, UserAvatar avatar) {
        return UserResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole().name())
                .hasAvatar(avatar != null)
                .avatarVersion(avatar != null && avatar.getUpdatedAt() != null ? avatar.getUpdatedAt().toEpochMilli() : null)
                .hasPassword(user.isPasswordSet())
                .build();
    }
}
