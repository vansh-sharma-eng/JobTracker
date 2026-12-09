-- Add optional profile image path to users table
ALTER TABLE users ADD COLUMN profile_image_path VARCHAR(500) NULL;
