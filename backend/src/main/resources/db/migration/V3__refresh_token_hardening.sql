-- Grace window for refresh-token reuse detection, and a unique token hash.
ALTER TABLE refresh_tokens ADD COLUMN revoked_at TIMESTAMP NULL;
CREATE UNIQUE INDEX uq_refresh_token_hash ON refresh_tokens(token_hash);
