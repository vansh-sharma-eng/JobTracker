import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import GoogleSignIn from "../components/GoogleSignIn";
import BrandLogo from "../components/BrandLogo";
import { GOOGLE_ENABLED } from "../components/googleConfig";
import { MIN_PASSWORD_LENGTH, validatePassword } from "../utils/passwordPolicy";

const Register = () => {
  const { register, googleLogin, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [slowWait, setSlowWait] = useState(false);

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

    const pwError = validatePassword(form.password, { email: form.email, name: form.name });
    if (pwError) {
      setError(pwError);
      return;
    }

    if (!privacyAccepted) {
      setError("You must agree to the Privacy Policy and Terms");
      return;
    }

    try {
      await register(form.name, form.email, form.password, privacyAccepted);
      toast.success("Account created successfully!");
      navigate("/");
    } catch (err) {
      const details = err?.response?.data?.details;
      setError(details?.[0] || err?.response?.data?.message || "Could not create account");
    }
  };

  const handleGoogleToken = async (idToken) => {
    if (loading || !privacyAccepted) return;
    setError("");
    try {
      await googleLogin({ idToken, privacyAccepted });
      toast.success("Signed up with Google!");
      navigate("/");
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
            <Link
              to="/login"
              className="px-3 py-1 rounded-lg text-xs font-semibold text-[var(--text-3)] hover:text-[var(--text)] transition-colors"
            >
              Sign in
            </Link>
            <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--surface)] text-[var(--text)] shadow-sm">
              Create account
            </span>
          </div>

          <div className="mb-4">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text)]">
              Create your account
            </h1>
            <p className="text-xs text-[var(--text-2)] mt-0.5">
              Keep your job search organized in one place.
            </p>
          </div>

          {error && (
            <div
              className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="name"
                className="block text-xs font-medium text-[var(--text-2)] mb-1"
              >
                Name
              </label>
              <input
                id="name"
                type="text"
                name="name"
                autoComplete="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="Your name"
                className="input h-9.5 text-sm"
              />
            </div>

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
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={72}
                required
                value={form.password}
                onChange={handleChange}
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                className="input h-9.5 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-[var(--text-2)] cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => {
                  setPrivacyAccepted(e.target.checked);
                  setError("");
                }}
                required
                className="mt-0.5 h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-emerald-500 cursor-pointer"
              />
              <span>
                I agree to the{" "}
                <Link to="/privacy" className="text-emerald-400 hover:underline">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link to="/terms" className="text-emerald-400 hover:underline">
                  Terms &amp; Conditions
                </Link>{" "}
                <span className="block text-[11px] text-[var(--text-3)] mt-0.5">
                  Explains why we collect your password (hashed for login) and Google account info (identity &amp; optional read-only Gmail sync).
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || !privacyAccepted}
              className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>

            {loading && slowWait && (
              <p className="text-[11px] text-center text-[var(--text-3)]">
                Creating your account... this can take up to a minute on free hosting
              </p>
            )}
          </form>

          {GOOGLE_ENABLED && (
            <>
              <div className="flex items-center gap-3 my-3.5">
                <span className="h-px bg-[var(--border)] flex-1" />
                <span className="text-[11px] text-[var(--text-3)]">or</span>
                <span className="h-px bg-[var(--border)] flex-1" />
              </div>

              <div className={!privacyAccepted ? "opacity-50 pointer-events-none" : ""}>
                <GoogleSignIn
                  onToken={handleGoogleToken}
                  onError={setError}
                  text="signup_with"
                  variant="clean"
                />
              </div>
              {!privacyAccepted && (
                <p className="text-[11px] text-center text-[var(--text-3)] mt-1.5">
                  Accept the Privacy Policy and Terms to enable Google sign-up
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Register;
