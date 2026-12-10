import { createContext } from "react";

export const RemindersContext = createContext({
  reminders: [],
  refreshReminders: () => {},
  dismissReminder: () => {},
  dismissAll: () => {},
});
