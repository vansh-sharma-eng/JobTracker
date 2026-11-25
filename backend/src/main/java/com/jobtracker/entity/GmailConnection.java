package com.jobtracker.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "gmail_connections")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GmailConnection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "gmail_email", nullable = false, length = 150)
    private String gmailEmail;

    /** AES-GCM encrypted OAuth refresh token. */
    @Column(name = "refresh_token_enc", nullable = false, length = 1000)
    private String refreshTokenEnc;

    @Column(name = "last_sync_at")
    private LocalDateTime lastSyncAt;

    @Column(name = "total_scanned", nullable = false)
    @Builder.Default
    private int totalScanned = 0;

    @Column(name = "total_updates", nullable = false)
    @Builder.Default
    private int totalUpdates = 0;

    @org.hibernate.annotations.CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
