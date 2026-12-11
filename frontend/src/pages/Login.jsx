import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { useRetryCountdown } from "../hooks/useRetryCountdown";
import GoogleSignIn from "../components/GoogleSignIn";
import BrandLogo from "../components/BrandLogo";
import { GOOGLE_ENABLED } from "../components/googleConfig";

const Login = () => {
  const { login, googleLogin, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [slowWait, setSlowWait] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState(null);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const { retrySeconds, handleRateLimitError } = useRetryCountdown();

  useEffect(() => {
    if (!loading) {
      setSlowWait(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlowWait(true), 3000);
    return () => clearTimeout(timer);
  }, [loading]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await login(form.email, form.password);
      toast.success("Welcome back");
      navigate("/");
    } catch (err) {
      if (!handleRateLimitError(err)) {
        setError(err?.response?.data?.message || "Invalid email or password");
      }
    }
  };

  const handleGoogleToken = async (idToken) => {
    if (loading) return;
    setError("");
    try {
      await googleLogin({ idToken });
      toast.success("Signed in with Google!");
      navigate("/", { replace: true });
    } catch (err) {
      const msg = err?.response?.data?.message || "Google sign-in failed";
      if (msg.toLowerCase().includes("privacy")) {
        setPendingGoogleToken(idToken);
        setPrivacyAccepted(false);
      } else {
        setError(msg);
      }
    }
  };

  const handleCompleteGoogleSignup = async () => {
    if (!pendingGoogleToken || !privacyAccepted || loading) return;
    setError("");
    try {
      await googleLogin({ idToken: pendingGoogleToken, privacyAccepted: true });
      setPendingGoogleToken(null);
      toast.success("Signed up with Google!");
      navigate("/", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || "Google sign-up failed");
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

          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] mb-4">
            <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--surface)] text-[var(--text)] shadow-sm">
              Sign in
            </span>
            <Link
              to="/register"
              className="px-3 py-1 rounded-lg text-xs font-semibold text-[var(--text-3)] hover:text-[var(--text)] transition-colors"
            >
              Create account
            </Link>
          </div>

          <div className="mb-4">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text)]">
              Welcome back
            </h1>
            <p className="text-xs text-[var(--text-2)] mt-0.5">
              Sign in to open your job applications.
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
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[var(--text-2)] mb-1"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="input h-9.5 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-[var(--text-2)]"
                >
                  Password
                </label>
                <div className="flex items-center gap-3">
                  <Link
                    to="/forgot-password"
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Forgot password?
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="text-[11px] text-[var(--text-3)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                className="input h-9.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading || retrySeconds > 0}
              className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? "Signing in..."
                : retrySeconds > 0
                  ? `Try again in ${retrySeconds}s`
                  : "Sign in"}
            </button>
            {loading && slowWait && (
              <p className="text-[11px] text-center text-[var(--text-3)]">
                Signing in... this can take up to a minute on free hosting
              </p>
            )}
          </form>

          {pendingGoogleToken && (
            <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2.5">
              <p className="text-xs font-medium text-[var(--text)]">
                Finish creating your account with Google:
              </p>
              <label className="flex items-start gap-2 text-xs text-[var(--text-2)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded accent-emerald-500 cursor-pointer"
                />
                <span>
                  I agree to the{" "}
                  <Link to="/privacy" className="text-emerald-400 hover:underline">
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link to="/terms" className="text-emerald-400 hover:underline">
                    Terms &amp; Conditions
                  </Link>
                </span>
              </label>
              <button
                type="button"
                disabled={!privacyAccepted || loading}
                onClick={handleCompleteGoogleSignup}
                className="btn btn-primary w-full h-9 text-xs font-semibold disabled:opacity-50"
              >
                {loading ? "Creating account..." : "Continue with Google"}
              </button>
            </div>
          )}

          {GOOGLE_ENABLED && !pendingGoogleToken && (
            <div className="flex items-center gap-3 my-3.5">
              <span className="h-px bg-[var(--border)] flex-1" />
              <span className="text-[11px] text-[var(--text-3)]">or</span>
              <span className="h-px bg-[var(--border)] flex-1" />
            </div>
          )}

          {!pendingGoogleToken && (
            <GoogleSignIn
              onToken={handleGoogleToken}
              onError={setError}
              text="signin_with"
              variant="clean"
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default Login;
