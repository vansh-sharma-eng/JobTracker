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

export const uploadAvatar = (file) => {
  const formData = new FormData();
  formData.append("file", file, "avatar.jpg");
  return client.post("/users/me/avatar", formData).then((res) => res.data);
};

export const fetchAvatarBlob = () =>
  client.get("/users/me/avatar", { responseType: "blob" }).then((res) => res.data);

export const deleteAvatar = () =>
  client.delete("/users/me/avatar").then((res) => res.data);
