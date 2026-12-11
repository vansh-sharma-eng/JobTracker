import client from "./client";

export const getProfile = () =>
  client.get("/users/me").then((res) => res.data);

export const updateProfileName = (name) =>
  client.patch("/users/me/profile", { name }).then((res) => res.data);

export const changePassword = (currentPassword, newPassword) =>
  client.put("/users/me/password", { currentPassword, newPassword }).then((res) => res.data);

export const setPassword = (newPassword, googleIdToken) =>
  client.post("/users/me/set-password", { newPassword, googleIdToken }).then((res) => res.data);

export const deleteAccount = (payload) =>
  client.delete("/users/me", { data: payload }).then((res) => res.data);

export const uploadProfileImage = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return client.post("/users/me/profile-image", formData).then((res) => res.data);
};

export const deleteProfileImage = () =>
  client.delete("/users/me/profile-image").then((res) => res.data);
