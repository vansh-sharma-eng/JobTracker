import { useState, useEffect, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import { Clock, LogOut, ShieldCheck } from "lucide-react";
import { loginUser, registerUser, logoutUser, googleLoginUser } from "../api/auth";
import { AuthContext } from "./authContextInstance";

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_BEFORE_MS = 2 * 60 * 1000;   // Ask user 2 minutes before auto-logout

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("user");
      const lastActive = Number(localStorage.getItem("lastActivityAt") || 0);
      if (stored && lastActive && Date.now() - lastActive >= INACTIVITY_LIMIT_MS) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        localStorage.removeItem("lastActivityAt");
        return null;
      }
      return stored ? JSON.parse(stored) : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(WARNING_BEFORE_MS / 1000));
  const lastActivityRef = useRef(0);

  useEffect(() => {
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    } else {
      localStorage.removeItem("user");
    }
  }, [user]);

  const markActive = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    localStorage.setItem("lastActivityAt", String(now));
  }, []);

  const persistSession = useCallback((data) => {
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    markActive();
    setShowIdleWarning(false);
    setUser(data.user);
  }, [markActive]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const data = await loginUser({ email, password });
      persistSession(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password, privacyAccepted = true) => {
    setLoading(true);
    try {
      const data = await registerUser({ name, email, password, privacyAccepted });
      persistSession(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = async (googlePayload) => {
    setLoading(true);
    try {
      const data = await googleLoginUser(googlePayload);
      persistSession(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const logout = useCallback(async (reason) => {
    const refreshToken = localStorage.getItem("refreshToken");
    setShowIdleWarning(false);
    try {
      await logoutUser(refreshToken);
    } catch {
      // ignore network errors on logout
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      localStorage.removeItem("lastActivityAt");
      setUser(null);
      if (typeof reason === "string" && reason) {
        toast.error(reason, { duration: 5000 });
      }
    }
  }, []);

  const clearLocalSession = useCallback(() => {
    setShowIdleWarning(false);
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    localStorage.removeItem("lastActivityAt");
    setUser(null);
  }, []);

  const updateUser = (updatedUser) => {
    setUser((prev) => (prev ? { ...prev, ...updatedUser } : updatedUser));
  };

  const applyAuthResponse = useCallback((data) => {
    if (data?.accessToken && data?.refreshToken) {
      persistSession(data);
    }
  }, [persistSession]);

  // 30-minute inactivity monitor with 2-minute confirmation prompt
  useEffect(() => {
    if (!user) return;

    if (!localStorage.getItem("lastActivityAt")) {
      markActive();
    } else {
      lastActivityRef.current = Number(localStorage.getItem("lastActivityAt")) || Date.now();
    }

    let lastRecorded = 0;
    const handleActivity = () => {
      if (showIdleWarning) return; // require explicit click on "Stay Signed In" once prompt is open
      const now = Date.now();
      if (now - lastRecorded > 15000) {
        lastRecorded = now;
        markActive();
      } else {
        lastActivityRef.current = now;
      }
    };

    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll", "click"];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const interval = setInterval(() => {
      const storedAt = Number(localStorage.getItem("lastActivityAt") || lastActivityRef.current);
      const last = Math.max(lastActivityRef.current, storedAt);
      const idleMs = Date.now() - last;

      if (idleMs >= INACTIVITY_LIMIT_MS) {
        logout("Logged out due to 30 minutes of inactivity.");
      } else if (idleMs >= INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS) {
        const remaining = Math.max(1, Math.ceil((INACTIVITY_LIMIT_MS - idleMs) / 1000));
        setSecondsLeft(remaining);
        setShowIdleWarning(true);
      } else if (showIdleWarning) {
        setShowIdleWarning(false);
      }
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const storedAt = Number(localStorage.getItem("lastActivityAt") || lastActivityRef.current);
        if (Date.now() - storedAt >= INACTIVITY_LIMIT_MS) {
          logout("Logged out due to 30 minutes of inactivity.");
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(interval);
    };
  }, [user, showIdleWarning, markActive, logout]);

  const staySignedIn = () => {
    markActive();
    setShowIdleWarning(false);
  };

  const formatCountdown = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        googleLogin,
        logout: () => logout(),
        clearLocalSession,
        updateUser,
        applyAuthResponse,
        isAuthenticated: !!user,
      }}
    >
      {children}

      {showIdleWarning && user && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="idle-warning-title"
            className="w-full max-w-md rounded-2xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <h3 id="idle-warning-title" className="text-base font-semibold text-white">
                  Are you still there?
                </h3>
                <p className="text-sm text-[var(--text-2)] mt-1 leading-relaxed">
                  For your security, you will be automatically logged out in{" "}
                  <span className="font-mono font-semibold text-amber-400">
                    {formatCountdown(secondsLeft)}
                  </span>{" "}
                  due to inactivity.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => logout()}
                className="btn btn-ghost btn-sm text-xs font-semibold text-red-400 hover:bg-red-500/10"
              >
                <LogOut size={14} /> Log Out
              </button>
              <button
                type="button"
                onClick={staySignedIn}
                className="btn btn-primary btn-sm text-xs font-semibold"
              >
                <ShieldCheck size={14} /> Stay Signed In
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
