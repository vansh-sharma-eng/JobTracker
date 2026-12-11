import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, Camera, Download, Eye, EyeOff, Lock, LogOut, Save, Trash2, Upload, User as UserIcon } from "lucide-react";
import Header from "../components/Header";
import GoogleSignIn from "../components/GoogleSignIn";
import { useAuth } from "../context/useAuth";
import { useAvatarUrl } from "../hooks/useAvatarUrl";
import {
  changePassword,
  deleteAccount,
  deleteAvatar,
  getProfile,
  setPassword,
  updateProfileName,
  uploadAvatar,
} from "../api/users";
import { exportJson } from "../api/jobs";
import { MIN_PASSWORD_LENGTH, validatePassword } from "../utils/passwordPolicy";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 256;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function toSquareJpeg(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
      ctx.drawImage(img, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        "image/jpeg",
        0.9
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function Settings() {
  const { user, updateUser, applyAuthResponse, logout, clearLocalSession } = useAuth();
  const navigate = useNavigate();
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

  const [exportingJson, setExportingJson] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const hasPassword = user?.hasPassword !== false;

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

  const storedAvatarUrl = useAvatarUrl(user?.hasAvatar, user?.avatarVersion);
  const avatarSrc = previewUrl || storedAvatarUrl || null;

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
      const prepared = await toSquareJpeg(selectedFile);
      const updated = await uploadAvatar(prepared);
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
      const updated = await deleteAvatar();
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
    const pwError = validatePassword(newPassword, { email: user?.email, name: user?.name });
    if (pwError) {
      toast.error(pwError);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      const data = await changePassword(currentPassword, newPassword);
      applyAuthResponse(data);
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

  const handleSetPasswordWithGoogle = async (googleIdToken) => {
    const pwError = validatePassword(newPassword, { email: user?.email, name: user?.name });
    if (pwError) {
      toast.error(pwError);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await setPassword(newPassword, googleIdToken);
      const profile = await getProfile();
      updateUser(profile);
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password set");
    } catch (err) {
      const details = err?.response?.data?.details;
      toast.error(details?.[0] || err?.response?.data?.message || "Could not set password");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportJson = async () => {
    setExportingJson(true);
    try {
      const blob = await exportJson();
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `job-applications-${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("JSON exported successfully");
    } catch {
      toast.error("Could not export JSON");
    } finally {
      setExportingJson(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (deleteConfirmText !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }
    if (hasPassword && !deletePassword) {
      toast.error("Please enter your password");
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteAccount({
        confirm: deleteConfirmText,
        password: hasPassword ? deletePassword : null,
      });
      clearLocalSession();
      toast.success("Account deleted");
      navigate("/login");
    } catch (err) {
      const details = err?.response?.data?.details;
      toast.error(details?.[0] || err?.response?.data?.message || "Could not delete account");
    } finally {
      setDeletingAccount(false);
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
                  className="btn btn-ghost btn-sm text-xs font-semibold border border-[var(--border-strong)] hover:text-[var(--hover-text)]"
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

                {(user?.hasAvatar || selectedFile) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedFile && !user?.hasAvatar) {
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

        {/* Change / Set Password Section */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-5 border-b border-[var(--border)]">
            <Lock size={16} className="text-emerald-400" />
            <h2 className="card-title text-sm font-semibold">
              {hasPassword ? "Change Password" : "Set a password"}
            </h2>
          </div>

          {!hasPassword && (
            <p className="text-xs text-[var(--text-2)] mb-4">
              You signed up with Google. Set a password to also log in with your email.
            </p>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            {hasPassword && (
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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-[var(--hover-text)] cursor-pointer"
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                >
                  {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            )}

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
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={72}
                    required
                    className="input text-xs sm:text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-[var(--hover-text)] cursor-pointer"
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
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={72}
                    required
                    className="input text-xs sm:text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-[var(--hover-text)] cursor-pointer"
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              {hasPassword ? (
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="btn btn-primary h-10 px-5 text-xs font-semibold"
                >
                  <Lock size={14} /> {savingPassword ? "Saving..." : "Update Password"}
                </button>
              ) : (
                <div className="w-full sm:w-auto sm:min-w-64">
                  <GoogleSignIn
                    onToken={handleSetPasswordWithGoogle}
                    onError={(msg) => toast.error(msg || "Could not load Google sign-in")}
                    label={savingPassword ? "Saving..." : "Verify with Google and save"}
                  />
                </div>
              )}
            </div>
          </form>
        </section>

        {/* Session & Data */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="card-title text-sm font-semibold">Data &amp; Session</h2>
              <p className="text-xs text-[var(--text-3)] mt-0.5">
                Export your applications as JSON or sign out of this browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                disabled={exportingJson}
                className="btn btn-ghost btn-sm text-xs font-semibold border border-[var(--border-strong)]"
              >
                <Download size={14} /> {exportingJson ? "Exporting..." : "Export my data (JSON)"}
              </button>
              <button
                type="button"
                onClick={() => logout()}
                className="btn btn-ghost btn-sm text-xs font-semibold border border-[var(--border-strong)] hover:text-red-400"
              >
                <LogOut size={14} /> Log out
              </button>
            </div>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border border-red-500/30 shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-red-500/20">
            <AlertTriangle size={16} className="text-red-400" />
            <h2 className="card-title text-sm font-semibold text-red-400">Danger zone</h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">Delete my account</p>
              <p className="text-xs text-[var(--text-3)] mt-0.5">
                Permanently deletes your account, jobs, tags, attachments, and Gmail connection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText("");
                setDeletePassword("");
                setShowDeleteModal(true);
              }}
              className="btn btn-sm bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-[var(--hover-text)] font-semibold text-xs shrink-0"
            >
              <Trash2 size={14} /> Delete my account
            </button>
          </div>
        </section>

        <div className="flex items-center justify-center gap-4 text-xs text-[var(--text-3)] pb-4">
          <Link to="/privacy" className="hover:text-[var(--text)] transition-colors">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link to="/terms" className="hover:text-[var(--text)] transition-colors">
            Terms of Service
          </Link>
        </div>
        </>
        )}
      </main>

      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !deletingAccount && setShowDeleteModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--surface-2)] border border-red-500/30 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 id="delete-account-title" className="text-base font-semibold text-white">
                  Delete account permanently?
                </h3>
                <p className="text-xs text-[var(--text-2)] mt-1">
                  This cannot be undone. All your applications, attachments, and Gmail connection will be erased.
                </p>
              </div>
            </div>

            <form onSubmit={handleDeleteAccount} className="space-y-3">
              {hasPassword && (
                <div>
                  <label htmlFor="delete-password" className="block text-xs font-medium text-[var(--text-2)] mb-1">
                    Current Password
                  </label>
                  <input
                    id="delete-password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="input text-xs sm:text-sm"
                  />
                </div>
              )}

              <div>
                <label htmlFor="delete-confirm" className="block text-xs font-medium text-[var(--text-2)] mb-1">
                  Type <span className="font-mono font-bold text-red-400">DELETE</span> to confirm
                </label>
                <input
                  id="delete-confirm"
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  required
                  className="input text-xs sm:text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                  className="btn btn-ghost btn-sm text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmText !== "DELETE"}
                  className="btn btn-sm bg-red-600 hover:bg-red-500 text-white font-semibold text-xs disabled:opacity-50"
                >
                  {deletingAccount ? "Deleting..." : "Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
