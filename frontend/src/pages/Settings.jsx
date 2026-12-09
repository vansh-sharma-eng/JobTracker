import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Camera, Eye, EyeOff, Lock, Save, Trash2, Upload, User as UserIcon } from "lucide-react";
import Header from "../components/Header";
import { useAuth } from "../context/useAuth";
import {
  changePassword,
  deleteProfileImage,
  getProfile,
  updateProfileName,
  uploadProfileImage,
} from "../api/users";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export default function Settings() {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);

  const [name, setName] = useState(user?.name || "");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingName, setSavingName] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [removingImage, setRemovingImage] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    getProfile()
      .then((profile) => {
        if (!active) return;
        updateUser(profile);
        setName(profile.name || "");
      })
      .catch(() => {
        // Keep existing cached user if offline/transient error
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "JT";

  const avatarSrc = previewUrl || user?.profileImageUrl || null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error("Please choose a PNG, JPG, WEBP, or GIF image");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 5 MB or smaller");
      e.target.value = "";
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadImage = async () => {
    if (!selectedFile) return;
    setUploadingImage(true);
    try {
      const updated = await uploadProfileImage(selectedFile);
      updateUser(updated);
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Profile image updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not upload profile image");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = async () => {
    setRemovingImage(true);
    try {
      const updated = await deleteProfileImage();
      updateUser(updated);
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Profile image removed");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not remove profile image");
    } finally {
      setRemovingImage(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name cannot be empty");
      return;
    }
    setSavingName(true);
    try {
      const updated = await updateProfileName(trimmed);
      updateUser(updated);
      setName(updated.name);
      toast.success("Name updated successfully");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update name");
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully");
    } catch (err) {
      const details = err?.response?.data?.details;
      toast.error(details?.[0] || err?.response?.data?.message || "Could not update password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <Header
        title="Settings"
        subtitle="Manage your profile, password, and avatar"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-3xl mx-auto w-full">
        {loadingProfile && !user ? (
          <div className="space-y-6">
            <div className="card p-6 space-y-4 bg-[var(--surface)] border-[var(--border)]">
              <div className="skeleton h-5 w-32 rounded-md" />
              <div className="flex items-center gap-4">
                <div className="skeleton h-20 w-20 rounded-full" />
                <div className="space-y-2 flex-1">
                  <div className="skeleton h-4 w-48 rounded-md" />
                  <div className="skeleton h-9 w-32 rounded-lg" />
                </div>
              </div>
            </div>
            <div className="card p-6 space-y-4 bg-[var(--surface)] border-[var(--border)]">
              <div className="skeleton h-5 w-32 rounded-md" />
              <div className="skeleton h-10 w-full rounded-lg" />
            </div>
          </div>
        ) : (
        <>
        {/* Profile Image Section */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-5 border-b border-[var(--border)]">
            <Camera size={16} className="text-emerald-400" />
            <h2 className="card-title text-sm font-semibold">Profile Image</h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 self-start">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user?.name || "Profile"}
                  className="h-20 w-20 rounded-full object-cover border-2 border-emerald-500/30 shadow-md"
                />
              ) : (
                <div className="h-20 w-20 rounded-full flex items-center justify-center text-xl font-semibold bg-emerald-500/10 text-emerald-300 border-2 border-emerald-500/25">
                  {initials}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-3">
              <p className="text-xs text-[var(--text-2)]">
                Upload a PNG, JPG, WEBP, or GIF image (max 5 MB).
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Choose profile image"
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-ghost btn-sm text-xs font-semibold border border-[var(--border-strong)] hover:text-white"
                >
                  <Upload size={14} /> Choose Image
                </button>

                {selectedFile && (
                  <button
                    type="button"
                    onClick={handleUploadImage}
                    disabled={uploadingImage}
                    className="btn btn-primary btn-sm text-xs font-semibold"
                  >
                    <Save size={14} /> {uploadingImage ? "Uploading..." : "Save Photo"}
                  </button>
                )}

                {(user?.profileImageUrl || selectedFile) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedFile && !user?.profileImageUrl) {
                        setSelectedFile(null);
                        if (previewUrl) {
                          URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(null);
                        }
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      } else {
                        handleRemoveImage();
                      }
                    }}
                    disabled={removingImage}
                    className="btn btn-ghost btn-sm text-xs font-semibold text-red-400 hover:bg-red-500/10 hover:border-red-500/30"
                  >
                    <Trash2 size={14} /> {removingImage ? "Removing..." : "Remove"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Edit Name Section */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-5 border-b border-[var(--border)]">
            <UserIcon size={16} className="text-emerald-400" />
            <h2 className="card-title text-sm font-semibold">Profile Details</h2>
          </div>

          <form onSubmit={handleSaveName} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-name" className="block text-xs font-medium text-[var(--text-2)] mb-1.5">
                  Full Name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  maxLength={100}
                  required
                  className="input text-xs sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="settings-email" className="block text-xs font-medium text-[var(--text-2)] mb-1.5">
                  Email Address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="input text-xs sm:text-sm opacity-60 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingName}
                className="btn btn-primary h-10 px-5 text-xs font-semibold"
              >
                <Save size={14} /> {savingName ? "Saving..." : "Save Name"}
              </button>
            </div>
          </form>
        </section>

        {/* Change Password Section */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-5 border-b border-[var(--border)]">
            <Lock size={16} className="text-emerald-400" />
            <h2 className="card-title text-sm font-semibold">Change Password</h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-xs font-medium text-[var(--text-2)] mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <input
                  id="current-password"
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="input text-xs sm:text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white cursor-pointer"
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                >
                  {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-password" className="block text-xs font-medium text-[var(--text-2)] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    minLength={8}
                    maxLength={72}
                    required
                    className="input text-xs sm:text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white cursor-pointer"
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                  >
                    {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className="block text-xs font-medium text-[var(--text-2)] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    minLength={8}
                    maxLength={72}
                    required
                    className="input text-xs sm:text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white cursor-pointer"
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPassword}
                className="btn btn-primary h-10 px-5 text-xs font-semibold"
              >
                <Lock size={14} /> {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>
        </>
        )}
      </main>
    </>
  );
}
