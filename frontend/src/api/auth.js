import client from "./client";

export const registerUser = (payload) =>
  client.post("/auth/register", payload).then((res) => res.data);

export const loginUser = (payload) =>
  client.post("/auth/login", payload).then((res) => res.data);

export const googleLoginUser = (payload) =>
  client.post("/auth/google", payload).then((res) => res.data);

export const logoutUser = (refreshToken) =>
  client.post("/auth/logout", refreshToken ? { refreshToken } : undefined).then((res) => res.data);

export const forgotPassword = (email) =>
  client.post("/auth/forgot-password", { email }).then((res) => res.data);

export const resetPassword = (payload) =>
  client.post("/auth/reset-password", payload).then((res) => res.data);
