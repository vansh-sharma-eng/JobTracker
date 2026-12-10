import { useCallback, useEffect, useState } from "react";
import { getReminders } from "../api/integrations";
import { RemindersContext } from "./remindersContextInstance";

export function RemindersProvider({ children }) {
  const [reminders, setReminders] = useState([]);

  const refreshReminders = useCallback(async () => {
    try {
      const data = await getReminders();
      setReminders(data || []);
    } catch {
      setReminders([]);
    }
  }, []);

  useEffect(() => {
    refreshReminders();
    const id = setInterval(refreshReminders, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [refreshReminders]);

  const dismissReminder = useCallback((id) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setReminders([]);
  }, []);

  return (
    <RemindersContext.Provider
      value={{ reminders, refreshReminders, dismissReminder, dismissAll }}
    >
      {children}
    </RemindersContext.Provider>
  );
}
