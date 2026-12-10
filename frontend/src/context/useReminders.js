import { useContext } from "react";
import { RemindersContext } from "./remindersContextInstance";

export const useReminders = () => useContext(RemindersContext);
