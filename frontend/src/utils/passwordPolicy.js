export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_BYTES = 72;

export function validatePassword(password, { email, name } = {}) {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return `Password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  const normalized = password.trim().toLowerCase();
  if (email && normalized === email.trim().toLowerCase()) {
    return "Password must not be the same as your email";
  }
  if (name && normalized === name.trim().toLowerCase()) {
    return "Password must not be the same as your name";
  }
  return null;
}
