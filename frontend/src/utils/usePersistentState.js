import { useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";

/**
 * useState that survives switching tabs (and reloads of the same browser tab) but is
 * scoped to the logged-in user, so one login never sees another login's text.
 * Starts empty for every new user - no sample data.
 */
export default function usePersistentState(key, initial = "") {
  const { user } = useAuth();
  const storageKey = `jt-ai:${user?.id ?? user?.email ?? "anon"}:${key}`;

  const [value, setValue] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved !== null ? JSON.parse(saved) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* storage unavailable - ignore */
    }
  }, [storageKey, value]);

  return [value, setValue];
}
