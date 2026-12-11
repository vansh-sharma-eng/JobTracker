import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Download,
  Mail,
  Bell,
  CalendarClock,
  Sparkles,
  X,
  CheckCheck,
  Settings as SettingsIcon,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import GmailSyncModal from "./GmailSyncModal";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { useReminders } from "../context/useReminders";
import { useAvatarUrl } from "../hooks/useAvatarUrl";

const Header = ({
  onAddClick,
  onExport,
  title = "Applications",
  subtitle = "",
  onSyncSuccess,
}) => {
  const [showGmailModal, setShowGmailModal] = useState(false);
  const [showRemindersDropdown, setShowRemindersDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const prevCountRef = useRef(0);
  const mobileMenuRef = useRef(null);

  const { reminders, refreshReminders, dismissReminder, dismissAll } = useReminders();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const avatarUrl = useAvatarUrl(user?.hasAvatar, user?.avatarVersion);
  const navigate = useNavigate();

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "JT";

  // Ring the bell whenever new reminders arrive
  useEffect(() => {
    if (reminders.length > prevCountRef.current) {
      setBellRinging(true);
      setTimeout(() => setBellRinging(false), 800);
    }
    prevCountRef.current = reminders.length;
  }, [reminders.length]);

  useEffect(() => {
    if (!showMobileMenu) return undefined;
    const handleOutside = (e) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setShowMobileMenu(false);
      }
    };
    window.addEventListener("click", handleOutside);
    return () => window.removeEventListener("click", handleOutside);
  }, [showMobileMenu]);

  return (
    <>
      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 h-[66px] backdrop-blur-xl border-b transition-colors"
        style={{
          background: "color-mix(in srgb, var(--bg) 88%, transparent)",
          borderColor: "var(--border)",
        }}
      >
        {/* Left: Titles */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[17px] sm:text-[19px] font-semibold tracking-tight text-[var(--text)] truncate leading-tight">
                {title}
              </h1>
              {reminders.length > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <CalendarClock size={11} /> {reminders.length} due
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs truncate text-[var(--text-3)] hidden sm:block mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: Integrations & Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Gmail Auto Sync Button */}
          <button
            type="button"
            onClick={() => setShowGmailModal(true)}
            className="btn btn-ghost btn-sm text-[var(--text-2)] hover:text-[var(--hover-text)] hover:!bg-[var(--hover-bg)] hover:!border-[var(--border-strong)] gap-1.5 transition-all"
            aria-label="Open Gmail Auto-Sync"
          >
            <Mail size={15} className="text-emerald-400 shrink-0" />
            <span className="hidden lg:inline text-xs font-semibold">Gmail Sync</span>
          </button>

          {/* Follow-up Reminders Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowRemindersDropdown((v) => !v)}
              className="btn btn-ghost btn-icon btn-sm relative text-[var(--text-2)] hover:text-[var(--hover-text)]"
              aria-label={`Follow-up reminders (${reminders.length})`}
            >
              <Bell
                size={16}
                className={`transition-colors ${reminders.length > 0 ? "text-amber-400 bell-glow" : ""} ${bellRinging ? "bell-ring" : ""}`}
              />
              {reminders.length > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                </span>
              )}
            </button>

            {/* Reminders Popover */}
            {showRemindersDropdown && (
              <div className="notif-drop-in absolute right-0 mt-2 w-72 sm:w-80 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-3 shadow-2xl z-50 text-xs overflow-hidden">
                <div className="absolute top-0 left-4 right-4 h-px bg-[var(--border)]" />

                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border)] font-semibold text-white">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock size={14} className="text-amber-400" />
                    Due Follow-ups ({reminders.length})
                  </span>
                  {reminders.length > 0 && (
                    <button
                      type="button"
                      onClick={dismissAll}
                      className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-3)] hover:text-green-400 transition-colors"
                      title="Mark all as seen"
                    >
                      <CheckCheck size={12} /> Mark all seen
                    </button>
                  )}
                </div>

                {reminders.length === 0 ? (
                  <div className="py-6 text-center text-[var(--text-3)]">
                    <Sparkles size={20} className="mx-auto mb-1.5 opacity-40 text-emerald-400" />
                    <p className="font-medium text-xs text-[var(--text-2)]">You&apos;re all caught up!</p>
                    <p className="text-[11px] mt-0.5">No overdue or pending follow-ups.</p>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {reminders.map((r, i) => (
                      <div
                        key={r.id}
                        className="notif-card-in p-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border)] hover:border-amber-500/30 transition-colors"
                        style={{ animationDelay: `${i * 55}ms` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-white truncate text-xs">
                            {r.companyName}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                              {r.followUpDate}
                            </span>
                            <button
                              type="button"
                              onClick={() => dismissReminder(r.id)}
                              className="p-0.5 rounded text-[var(--text-3)] hover:text-[var(--hover-text)] hover:bg-white/10 transition-colors"
                              title="Dismiss"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-[var(--text-2)] truncate mt-0.5">
                          {r.role}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Export CSV action */}
          {onExport && (
            <button
              onClick={onExport}
              className="btn btn-ghost btn-sm text-[var(--text-2)] hover:text-[var(--hover-text)]"
              aria-label="Export as CSV"
              title="Export all applications to CSV"
            >
              <Download size={14} />
              <span className="hidden sm:inline text-xs font-semibold">Export</span>
            </button>
          )}

          {/* Add Job CTA */}
          {onAddClick && (
            <button
              onClick={onAddClick}
              className="btn btn-primary btn-sm"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span className="font-semibold text-xs">Add Job</span>
            </button>
          )}

          {/* Mobile Avatar Dropdown (Settings, Theme Toggle, Log out) */}
          <div className="relative md:hidden" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => setShowMobileMenu((v) => !v)}
              aria-label="Account menu"
              aria-expanded={showMobileMenu}
              className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 overflow-hidden cursor-pointer hover:border-emerald-400/50 transition-colors shrink-0"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.name || "User"}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </button>

            {showMobileMenu && (
              <div className="notif-drop-in absolute right-0 mt-2 w-48 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-1.5 shadow-2xl z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    navigate("/settings");
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[var(--text-2)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)] text-left cursor-pointer"
                >
                  <SettingsIcon size={14} />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setShowMobileMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[var(--text-2)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)] text-left cursor-pointer"
                >
                  {theme === "dark" ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} className="text-emerald-400" />}
                  <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
                </button>
                <div className="my-1 h-px bg-[var(--border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-red-400 hover:bg-red-500/10 text-left cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop User Avatar -> Settings */}
          <button
            type="button"
            onClick={() => navigate("/settings")}
            title={user?.name || "Profile Settings"}
            aria-label="Open profile settings"
            className="hidden md:flex h-8 w-8 rounded-full items-center justify-center text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 overflow-hidden cursor-pointer hover:border-emerald-400/50 transition-colors shrink-0"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.name || "User"}
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </button>
        </div>
      </header>

      {/* Gmail Auto-Sync Modal Dialog */}
      {showGmailModal && (
        <GmailSyncModal
          onClose={() => setShowGmailModal(false)}
          onSyncSuccess={() => {
            if (onSyncSuccess) onSyncSuccess();
            refreshReminders();
          }}
        />
      )}
    </>
  );
};

export default Header;
