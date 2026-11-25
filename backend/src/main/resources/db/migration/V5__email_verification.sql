-- Email verification at sign-up.
ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Everyone who already has an account stays able to log in.
UPDATE users SET email_verified = TRUE WHERE email_verified = FALSE;

CREATE TABLE email_verification_codes (
    id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id               BIGINT       NOT NULL,
    code_hash             VARCHAR(64)  NOT NULL,
    pending_password_hash VARCHAR(255) NULL,
    expires_at            TIMESTAMP    NOT NULL,
    attempts              INT          NOT NULL DEFAULT 0,
    used                  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at            TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_email_verification_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_email_verification_user ON email_verification_codes (user_id);
