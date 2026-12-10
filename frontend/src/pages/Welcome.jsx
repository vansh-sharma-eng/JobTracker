import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  CalendarClock,
  Lock,
  MessageSquare,
  Moon,
  Send,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import GoogleSignIn from "../components/GoogleSignIn";
import { GOOGLE_ENABLED } from "../components/googleConfig";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { MIN_PASSWORD_LENGTH, validatePassword } from "../utils/passwordPolicy";

const HERO_WORDS = ["Stop", "losing", "track", "of", "where", "you", "applied."];

const PREVIEW_COLUMNS = [
  {
    key: "APPLIED",
    label: "Applied",
    color: "#38bdf8",
    icon: Send,
    items: [
      { company: "Stripe", role: "Backend Engineer", meta: "Remote · Applied 2d ago" },
      { company: "Figma", role: "Product Engineer", meta: "Hybrid · Applied 5d ago" },
    ],
  },
  {
    key: "INTERVIEW",
    label: "Interview",
    color: "#fbbf24",
    icon: MessageSquare,
    items: [
      { company: "Linear", role: "Frontend Engineer", meta: "System design · Thu 2:00 PM" },
      { company: "Raycast", role: "Full Stack Engineer", meta: "Tech screen · Mon 11:00 AM" },
    ],
  },
  {
    key: "OFFER",
    label: "Offer",
    color: "#34d399",
    icon: Trophy,
    items: [
      { company: "Vercel", role: "Design Engineer", meta: "Reviewing compensation" },
    ],
  },
];

export default function Welcome() {
  const { theme, toggleTheme } = useTheme();
  const { login, register, googleLogin, loading } = useAuth();
  const navigate = useNavigate();

  const [selectedCol, setSelectedCol] = useState("INTERVIEW");
  const [userInteracted, setUserInteracted] = useState(false);
  const [authMode, setAuthMode] = useState(null); // null | "login" | "register"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (userInteracted || authMode) return;
    const keys = PREVIEW_COLUMNS.map((c) => c.key);
    const timer = window.setInterval(() => {
      setSelectedCol((prev) => keys[(keys.indexOf(prev) + 1) % keys.length]);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [userInteracted, authMode]);

  useEffect(() => {
    if (!authMode) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setAuthMode(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authMode]);

  const openAuthModal = (mode) => {
    setError("");
    setShowPassword(false);
    setAuthMode(mode);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (authMode === "register") {
      const pwError = validatePassword(form.password, { email: form.email, name: form.name });
      if (pwError) {
        setError(pwError);
        return;
      }
      if (!privacyAccepted) {
        setError("You must agree to the Privacy Policy and Terms");
        return;
      }
    }

    try {
      if (authMode === "register") {
        await register(form.name, form.email, form.password, privacyAccepted);
        toast.success("Account created successfully!");
      } else {
        await login(form.email, form.password);
        toast.success("Welcome back");
      }
      setAuthMode(null);
      navigate("/");
    } catch (err) {
      const details = err?.response?.data?.details;
      setError(
        details?.[0] ||
        err?.response?.data?.message ||
        (authMode === "register" ? "Could not create account" : "Invalid email or password")
      );
    }
  };

  const handleGoogleToken = async (idToken) => {
    if (loading || (authMode === "register" && !privacyAccepted)) return;
    setError("");
    try {
      await googleLogin({
        idToken,
        privacyAccepted: authMode === "register" ? privacyAccepted : false,
      });
      toast.success(authMode === "register" ? "Signed up with Google!" : "Signed in with Google!");
      setAuthMode(null);
      navigate("/", { replace: true });
    } catch (err) {
      const msg = err?.response?.data?.message || "Google sign-in failed";
      if (authMode === "login" && msg.toLowerCase().includes("privacy")) {
        setAuthMode("register");
        setError("New Google account: please accept the Privacy Policy and Terms, then click Google sign-up.");
      } else {
        setError(msg);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Top Bar (stays visible and interactive above modal blur) */}
      <header className="relative z-[60] w-full max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandLogo size={28} />
          <span className="text-[17px] font-semibold tracking-tight text-[var(--text)]">
            JobTracker
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="h-9 w-9 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-14 flex flex-col justify-center">
        {/* Centered Hero */}
        <div className="max-w-2xl mx-auto text-center space-y-5">
          <p
            className="welcome-enter text-xs font-mono uppercase tracking-[0.16em] text-[var(--accent)]"
            style={{ animationDelay: "40ms" }}
          >
            Personal Job Search Log
          </p>

          <h1
            className="welcome-enter text-4xl sm:text-5xl font-semibold leading-[1.1] tracking-tight text-[var(--text)]"
            style={{ animationDelay: "100ms" }}
          >
            {HERO_WORDS.map((word, idx) => (
              <span
                key={word + idx}
                className="inline-block mr-[0.26em] last:mr-0 cursor-pointer transition-colors duration-200 hover:text-[var(--accent)]"
              >
                {word}
              </span>
            ))}
          </h1>

          <p
            className="welcome-enter text-base text-[var(--text-2)] leading-relaxed max-w-xl mx-auto"
            style={{ animationDelay: "160ms" }}
          >
            A focused workspace for your applications, interview dates, follow-up reminders, and
            prep notes — without bloated spreadsheets.
          </p>

          <div
            className="welcome-enter flex flex-wrap items-center justify-center gap-3 pt-1"
            style={{ animationDelay: "220ms" }}
          >
            <button
              type="button"
              onClick={() => openAuthModal("register")}
              className="btn btn-primary h-11 px-6 text-sm font-semibold gap-2 cursor-pointer"
            >
              Start tracking <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="btn btn-ghost h-11 px-6 text-sm font-semibold border border-[var(--border-strong)] cursor-pointer"
            >
              Sign in to your account
            </button>
          </div>
        </div>

        {/* Interactive Mini Board Preview */}
        <section
          aria-label="Workspace preview"
          className="welcome-enter mt-12 rounded-2xl bg-[var(--surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
          style={{ animationDelay: "290ms" }}
        >
          <div className="px-5 py-3 border-b border-[var(--border)] bg-[var(--sidebar)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-2)]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>Pipeline Board</span>
            </div>
            <div className="flex items-center gap-4 text-xs text-[var(--text-3)]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock size={13} className="text-amber-400" />
                Follow-up reminders
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock size={13} className="text-emerald-400" />
                30-min idle lock
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {PREVIEW_COLUMNS.map((col) => {
              const Icon = col.icon;
              const isSelected = selectedCol === col.key;
              return (
                <div
                  key={col.key}
                  onMouseEnter={() => {
                    setUserInteracted(true);
                    setSelectedCol(col.key);
                  }}
                  onClick={() => {
                    setUserInteracted(true);
                    setSelectedCol(col.key);
                  }}
                  className={`rounded-xl p-3.5 border transition-all duration-300 cursor-default ${
                    isSelected
                      ? "bg-[var(--surface-2)] border-[var(--border-strong)] -translate-y-0.5 shadow-md"
                      : "bg-[var(--bg)]/40 border-[var(--border)] opacity-85"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Icon size={14} style={{ color: col.color }} />
                      <span className="text-xs font-semibold text-[var(--text)]">
                        {col.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-3)]">
                      {col.items.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {col.items.map((item) => (
                      <div
                        key={item.company}
                        className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                      >
                        <p className="text-sm font-semibold text-[var(--text)] leading-tight">
                          {item.company}
                        </p>
                        <p className="text-xs text-[var(--text-2)] mt-0.5">
                          {item.role}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-3)] mt-2">
                          {item.meta}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-3)]">
        <span>JobTracker</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-[var(--text)] transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[var(--text)] transition-colors">
            Terms of Service
          </Link>
        </div>
      </footer>

      {/* Blurred Auth Modal Overlay (header stays visible above it) */}
      {authMode && (
        <div
          className="welcome-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[3px] p-4 pt-20"
          onClick={() => setAuthMode(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-auth-title"
            onClick={(e) => e.stopPropagation()}
            className="welcome-modal-enter relative w-full max-w-[360px] rounded-2xl bg-[var(--surface)] border border-[var(--border-strong)] p-5 sm:p-6 shadow-2xl overflow-hidden"
          >
            {/* Subtle top accent hairline */}
            <div className="absolute top-0 inset-x-6 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />

            <button
              type="button"
              onClick={() => setAuthMode(null)}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>

            {/* Segmented Mode Switcher */}
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] mb-4">
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${authMode === "login"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-3)] hover:text-[var(--text)]"
                  }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("register")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${authMode === "register"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-3)] hover:text-[var(--text)]"
                  }`}
              >
                Create account
              </button>
            </div>

            <div className="mb-4">
              <h2 id="welcome-auth-title" className="text-lg font-semibold tracking-tight text-[var(--text)]">
                {authMode === "register" ? "Create your account" : "Welcome back"}
              </h2>
              <p className="text-xs text-[var(--text-2)] mt-0.5">
                {authMode === "register"
                  ? "Keep your job search organized in one place."
                  : "Sign in to open your job applications."}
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
              {authMode === "register" && (
                <div>
                  <label
                    htmlFor="welcome-name"
                    className="block text-xs font-medium text-[var(--text-2)] mb-1"
                  >
                    Name
                  </label>
                  <input
                    id="welcome-name"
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
              )}

              <div>
                <label
                  htmlFor="welcome-email"
                  className="block text-xs font-medium text-[var(--text-2)] mb-1"
                >
                  Email
                </label>
                <input
                  id="welcome-email"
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
                    htmlFor="welcome-password"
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
                  id="welcome-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete={authMode === "register" ? "new-password" : "current-password"}
                  required
                  value={form.password}
                  onChange={handleChange}
                  placeholder={authMode === "register" ? `At least ${MIN_PASSWORD_LENGTH} characters` : "Enter your password"}
                  className="input h-9.5 text-sm"
                />
              </div>

              {authMode === "register" && (
                <label className="flex items-start gap-2 text-xs text-[var(--text-2)] cursor-pointer select-none">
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
                      Explains why we collect your password (hashed) and Google info (sign-in &amp; optional read-only Gmail sync).
                    </span>
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={loading || (authMode === "register" && !privacyAccepted)}
                className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading
                  ? authMode === "register"
                    ? "Creating account..."
                    : "Signing in..."
                  : authMode === "register"
                    ? "Create account"
                    : "Sign in"}
              </button>
            </form>

            {GOOGLE_ENABLED && (
              <div className="flex items-center gap-3 my-3.5">
                <span className="h-px bg-[var(--border)] flex-1" />
                <span className="text-[11px] text-[var(--text-3)]">or</span>
                <span className="h-px bg-[var(--border)] flex-1" />
              </div>
            )}

            <GoogleSignIn
              onToken={handleGoogleToken}
              onError={setError}
              text={authMode === "register" ? "signup_with" : "signin_with"}
              variant="clean"
            />
          </div>
        </div>
      )}
    </div>
  );
}
