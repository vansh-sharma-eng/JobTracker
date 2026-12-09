import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import GoogleSignIn from "../components/GoogleSignIn";
import BrandLogo from "../components/BrandLogo";
import { GOOGLE_ENABLED } from "../components/googleConfig";

const Register = () => {
  const { register, googleLogin, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    try {
      await register(form.name, form.email, form.password);
      toast.success("Account created successfully!");
      navigate("/");
    } catch (err) {
      setError(err?.response?.data?.message || "Could not create account");
    }
  };

  const handleGoogleToken = async (idToken) => {
    if (loading) return;
    setError("");
    try {
      await googleLogin({ idToken });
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
                required
                value={form.password}
                onChange={handleChange}
                placeholder="At least 8 characters"
                className="input h-9.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full h-9.5 text-sm font-semibold mt-1 cursor-pointer"
            >
              {loading ? "Creating account..." : "Create account"}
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
            text="signup_with"
            variant="clean"
          />
        </div>
      </main>
    </div>
  );
};

export default Register;
