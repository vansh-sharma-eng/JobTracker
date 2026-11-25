import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Zap } from "lucide-react";
import { useAuth } from "../context/useAuth";
import GoogleSignIn from "../components/GoogleSignIn";
import { GOOGLE_ENABLED } from "../components/googleConfig";

const Login = () => {
  const { login, googleLogin, loading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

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
      const message = err?.response?.data?.message || "Invalid email or password";
      setError(message);
    }
  };

  const handleGoogleToken = async (idToken) => {
    if (loading) return;
    setError("");
    try {
      await googleLogin({ idToken });
      toast.success("Signed in with Google!");
      navigate("/");
    } catch (err) {
      setError(err?.response?.data?.message || "Google sign-in failed");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-3 sm:p-4 selection:bg-indigo-500/30 selection:text-white">
      <div className="w-full max-w-[390px] my-auto">
        {/* Brand Header */}
        <div className="flex items-center gap-2.5 justify-center mb-3 sm:mb-4">
          <div className="h-8 w-8 rounded-xl flex items-center justify-center bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-md shadow-indigo-600/30">
            <Zap size={18} fill="currentColor" strokeWidth={0} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            Job<span className="text-indigo-400">Tracker</span>
          </h1>
        </div>

        {/* Card Form */}
        <form onSubmit={handleSubmit} className="card p-5 sm:p-6 shadow-2xl border border-[var(--border)] bg-[#10121b]/95 backdrop-blur-md">
          <h2 className="text-white text-lg font-bold tracking-tight mb-0.5">Welcome back</h2>
          <p className="text-[var(--text-2)] text-xs mb-3.5">Log in to keep tracking your applications</p>

          {error && (
            <div className="alert-error mb-3 text-xs py-2 px-3" role="alert">
              {error}
            </div>
          )}

          <GoogleSignIn onToken={handleGoogleToken} onError={setError} text="signin_with" />

          {GOOGLE_ENABLED && (
            <div className="flex items-center gap-3 my-2.5">
              <span className="h-px bg-[var(--border)] flex-1" />
              <span className="caption text-[10px] font-semibold uppercase tracking-wider text-[var(--text-3)]">or with email</span>
              <span className="h-px bg-[var(--border)] flex-1" />
            </div>
          )}

          <div className="space-y-2.5">
            <div>
              <label htmlFor="email" className="label text-xs !mb-1 font-medium">Email</label>
              <input
                id="email"
                type="email"
                name="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="input !h-9 text-xs"
              />
            </div>

            <div>
              <label htmlFor="password" className="label text-xs !mb-1 font-medium">Password</label>
              <input
                id="password"
                type="password"
                name="password"
                required
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="input !h-9 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full !h-10 mt-3 text-xs font-semibold"
          >
            {loading ? "Logging in..." : "Log in"}
          </button>

          <p className="text-[var(--text-2)] text-xs text-center mt-3.5">
            Don't have an account?{" "}
            <Link to="/register" className="text-indigo-400 font-semibold hover:underline">
              Sign up
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Login;
