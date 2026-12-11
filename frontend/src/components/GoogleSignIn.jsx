import { useEffect, useRef } from "react";
import { GOOGLE_CLIENT_ID, GOOGLE_ENABLED } from "./googleConfig";

const GSI_SRC = "https://accounts.google.com/gsi/client";

function loadGsi() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    let el = document.querySelector(`script[src="${GSI_SRC}"]`);
    if (!el) {
      el = document.createElement("script");
      el.src = GSI_SRC;
      el.async = true;
      document.head.appendChild(el);
    }
    el.addEventListener("load", () => resolve());
    el.addEventListener("error", () => reject(new Error("Could not load Google sign-in")));
  });
}

export default function GoogleSignIn({ onToken, onError, text = "signin_with", variant = "default", label: customLabel }) {
  const ref = useRef(null);

  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    if (!GOOGLE_ENABLED) return undefined;
    let cancelled = false;
    loadGsi()
      .then(() => {
        if (cancelled || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (resp) => resp?.credential && onTokenRef.current(resp.credential),
        });
        window.google.accounts.id.renderButton(ref.current, {
          theme: "filled_black",
          size: "large",
          text,
          width: 380,
        });
      })
      .catch((e) => onErrorRef.current?.(e.message));
    return () => {
      cancelled = true;
    };
  }, [text]);

  const label = customLabel || (text === "signup_with" ? "Sign up with Google" : "Sign in with Google");

  if (!GOOGLE_ENABLED) return null;

  const handleManualClick = () => {
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    }
  };

  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={handleManualClick}
        className={variant === "clean" ? "btn-google-clean" : "btn-google"}
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span>{label}</span>
      </button>

      {GOOGLE_ENABLED && (
        <div
          ref={ref}
          className="absolute inset-0 opacity-[0.001] overflow-hidden flex items-center justify-center cursor-pointer pointer-events-auto"
        />
      )}
    </div>
  );
}
