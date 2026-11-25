// only allow http/https urls
export const safeHttpUrl = (value) => {
  if (!value || typeof value !== "string") return undefined;
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
};
