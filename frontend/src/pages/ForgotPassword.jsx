import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../context/useTheme";
import { useRetryCountdown } from "../hooks/useRetryCountdown";
import { forgotPassword } from "../api/auth";
import BrandLogo from "../components/BrandLogo";

export default function ForgotPassword() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { retrySeconds, handleRateLimitError } = useRetryCountdown();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await forgotPassword(email.trim());
      toast.success(res?.message || "If an account exists, we sent a code");
      navigate("/reset-password", { state: { email: email.trim() } });
    } catch (err) {
      if (!handleRateLimitError(err)) {
        setError(err?.response?.data?.message || "Could not send reset code");
      }
    } finally {
      setLoading(false);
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
              Forgot password
            </h1>
            <p className="text-xs text-[var(--text-2)] mt-0.5">
              Enter your email and we will send a 6-digit code.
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
              <label htmlFor="forgot-email" className="block text-xs font-medium text-[var(--text-2)] mb-1">
                Email
              </label>
              <input
                id="forgot-email"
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

            <button
              type="submit"
              disabled={loading || retrySeconds > 0}
              className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? "Sending code..."
                : retrySeconds > 0
                  ? `Try again in ${retrySeconds}s`
                  : "Send reset code"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-3)]">
            <Link to="/login" className="hover:text-[var(--text)] transition-colors">
              Back to sign in
            </Link>
            <Link to="/reset-password" className="text-emerald-400 hover:underline">
              Have a code?
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
