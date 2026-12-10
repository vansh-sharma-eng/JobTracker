package com.jobtracker.dto.response;

import com.jobtracker.entity.User;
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
    private String profileImageUrl;
    private boolean hasPassword;

    public static UserResponse from(User user) {
        String imageUrl = null;
        if (user.getProfileImagePath() != null && !user.getProfileImagePath().isBlank()) {
            String path = user.getProfileImagePath();
            int slash = path.lastIndexOf('/');
            String fileName = slash >= 0 ? path.substring(slash + 1) : path;
            imageUrl = "/api/v1/users/profile-images/" + fileName;
        }
        return UserResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole().name())
                .profileImageUrl(imageUrl)
                .hasPassword(user.isPasswordSet())
                .build();
    }
}
