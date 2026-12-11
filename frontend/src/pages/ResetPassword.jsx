import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../context/useTheme";
import { useRetryCountdown } from "../hooks/useRetryCountdown";
import { forgotPassword, resetPassword } from "../api/auth";
import { MIN_PASSWORD_LENGTH, validatePassword } from "../utils/passwordPolicy";
import BrandLogo from "../components/BrandLogo";

export default function ResetPassword() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(location.state?.email ? 30 : 0);
  const [error, setError] = useState("");
  const { retrySeconds, handleRateLimitError } = useRetryCountdown();

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const id = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const trimmedEmail = email.trim();
    const pwError = validatePassword(newPassword, { email: trimmedEmail });
    if (pwError) {
      setError(pwError);
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ email: trimmedEmail, code: code.trim(), newPassword });
      toast.success("Password reset. Please sign in.");
      navigate("/login", { replace: true });
    } catch (err) {
      if (!handleRateLimitError(err)) {
        const details = err?.response?.data?.details;
        setError(details?.[0] || err?.response?.data?.message || "Invalid or expired reset code");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || resendCooldown > 0 || resending) return;
    setError("");
    setResending(true);
    try {
      const res = await forgotPassword(email.trim());
      toast.success(res?.message || "If an account exists, we sent a code");
      setResendCooldown(60);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not resend code");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandLogo size={28} />
          <span className="text-[17px] font-semibold tracking-tight text-[var(--text)]">
            JobTracker
          </span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          className="h-9 w-9 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:text-[var(--text)] transition-colors cursor-pointer"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="relative w-full max-w-[360px] rounded-2xl bg-[var(--surface)] border border-[var(--border-strong)] p-5 sm:p-6 shadow-2xl overflow-hidden">
          <div className="absolute top-0 inset-x-6 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />

          <div className="mb-4">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text)]">
              Reset password
            </h1>
            <p className="text-xs text-[var(--text-2)] mt-0.5">
              Enter the 6-digit code from your email and choose a new password.
            </p>
          </div>

          {(retrySeconds > 0 || error) && (
            <div
              className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400"
              role="alert"
            >
              {retrySeconds > 0
                ? `Too many attempts. Try again in ${retrySeconds} seconds`
                : error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-[var(--text-2)] mb-1">
                Email
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="you@example.com"
                className="input h-9.5 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="reset-code" className="block text-xs font-medium text-[var(--text-2)]">
                  6-digit code
                </label>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={!email.trim() || resendCooldown > 0 || resending}
                  className="text-[11px] text-emerald-400 hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  {resending
                    ? "Sending..."
                    : resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend code"}
                </button>
              </div>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setError("");
                }}
                placeholder="123456"
                className="input h-9.5 text-sm tracking-widest"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="reset-password" className="block text-xs font-medium text-[var(--text-2)]">
                  New password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-[11px] text-[var(--text-3)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={72}
                required
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError("");
                }}
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                className="input h-9.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading || retrySeconds > 0}
              className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? "Resetting..."
                : retrySeconds > 0
                  ? `Try again in ${retrySeconds}s`
                  : "Reset password"}
            </button>
          </form>

          <div className="mt-4 text-xs text-[var(--text-3)]">
            <Link to="/login" className="hover:text-[var(--text)] transition-colors">
              Back to sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
