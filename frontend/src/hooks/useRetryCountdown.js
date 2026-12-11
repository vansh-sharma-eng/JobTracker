import { useCallback, useEffect, useState } from "react";

export function useRetryCountdown() {
  const [retrySeconds, setRetrySeconds] = useState(0);

  useEffect(() => {
    if (retrySeconds <= 0) return undefined;
    const id = setTimeout(() => setRetrySeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [retrySeconds]);

  const handleRateLimitError = useCallback((err) => {
    if (err?.response?.status !== 429) return false;
    const raw =
      err.response.data?.retryAfterSeconds ??
      err.response.headers?.["retry-after"] ??
      60;
    const seconds = Math.max(1, Math.ceil(Number(raw) || 60));
    setRetrySeconds(seconds);
    return true;
  }, []);

  return { retrySeconds, handleRateLimitError };
}
