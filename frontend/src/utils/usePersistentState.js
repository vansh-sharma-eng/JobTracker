import { useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";

// keeps input in session storage so drafts aren't lost when switching tabs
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
      // ignore storage error
    }
  }, [storageKey, value]);

  return [value, setValue];
}
