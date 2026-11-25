-- Real Gmail integration: one OAuth connection per user (refresh token stored encrypted)
CREATE TABLE gmail_connections (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id            BIGINT        NOT NULL,
    gmail_email        VARCHAR(150)  NOT NULL,
    refresh_token_enc  VARCHAR(1000) NOT NULL,
    last_sync_at       TIMESTAMP     NULL,
    total_scanned      INT           NOT NULL DEFAULT 0,
    total_updates      INT           NOT NULL DEFAULT 0,
    created_at         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_gmail_user UNIQUE (user_id),
    CONSTRAINT fk_gmail_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gmail message IDs already classified, so a rescan never re-applies the same email
CREATE TABLE gmail_processed_messages (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT       NOT NULL,
    message_id    VARCHAR(64)  NOT NULL,
    processed_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_gmail_msg UNIQUE (user_id, message_id),
    CONSTRAINT fk_gmailmsg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
