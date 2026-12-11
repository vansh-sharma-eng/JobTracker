CREATE TABLE user_avatars (
    user_id      BIGINT       PRIMARY KEY,
    content_type VARCHAR(30)  NOT NULL,
    data         MEDIUMBLOB   NOT NULL,
    updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_avatar_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
