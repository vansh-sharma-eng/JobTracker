package com.jobtracker.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "gmail_processed_messages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GmailProcessedMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "message_id", nullable = false, length = 64)
    private String messageId;
}
