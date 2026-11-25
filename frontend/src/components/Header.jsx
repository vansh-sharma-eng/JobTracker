import { useState, useEffect, useContext } from "react";
import { 
  Search, 
  Plus, 
  Download, 
  Mail, 
  Bell, 
  Menu, 
  CalendarClock,
  Sparkles
} from "lucide-react";
import { getReminders } from "../api/integrations";
import GmailSyncModal from "./GmailSyncModal";
import { MenuContext } from "./menuContext";

const Header = ({
  onAddClick,
  search,
  onSearchChange,
  onExport,
  title = "Applications",
  subtitle = "",
  onSyncSuccess,
}) => {
  const [showGmailModal, setShowGmailModal] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [showRemindersDropdown, setShowRemindersDropdown] = useState(false);
  const { toggleSidebar } = useContext(MenuContext);

  const loadReminders = async () => {
    try {
      const data = await getReminders();
      setReminders(data || []);
    } catch {
      setReminders([]);
    }
  };

  useEffect(() => {
    loadReminders();
    const id = setInterval(loadReminders, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 h-[66px] backdrop-blur-xl border-b transition-colors"
        style={{ 
          background: "rgba(8, 12, 18, 0.88)", 
          borderColor: "var(--border)" 
        }}
      >
        {/* Left: Mobile Drawer Trigger + Titles */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={toggleSidebar}
            className="md:hidden p-2 rounded-lg text-[var(--text-2)] hover:text-white hover:bg-white/[0.05] shrink-0"
            aria-label="Toggle navigation menu"
          >
            <Menu size={18} />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate leading-tight">
                {title}
              </h1>
              {reminders.length > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <CalendarClock size={11} /> {reminders.length} due
                </span>
              )}
            </div>
            {subtitle && (
              <p className="caption text-[11px] truncate text-[var(--text-3)] hidden sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: Search, Integrations & Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Global / Contextual Search */}
          {onSearchChange && (
            <div className="relative hidden md:block">
              <label className="search w-[190px] lg:w-[260px] focus-within:!w-[290px] transition-all">
                <Search size={15} aria-hidden="true" className="shrink-0 text-[var(--text-3)]" />
                <input
                  type="search"
                  value={search ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter company or role…"
                  aria-label="Search applications"
                  className="text-xs"
                />
              </label>
            </div>
          )}

          {/* Gmail Auto Sync Button */}
          <button
            type="button"
            onClick={() => setShowGmailModal(true)}
            className="btn btn-ghost btn-sm hover:!bg-red-500/10 hover:!border-red-500/20 hover:!text-red-400 text-[var(--text-2)] gap-1.5"
            title="Gmail auto-status sync"
            aria-label="Open Gmail Auto-Sync"
          >
            <Mail size={15} className="text-red-400 shrink-0" />
            <span className="hidden lg:inline text-xs font-semibold">Gmail Sync</span>
          </button>

          {/* Follow-up Reminders Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowRemindersDropdown((v) => !v)}
              className="btn btn-ghost btn-icon btn-sm relative text-[var(--text-2)] hover:text-white"
              aria-label={`Follow-up reminders (${reminders.length})`}
              title="View follow-up reminders"
            >
              <Bell size={16} />
              {reminders.length > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                </span>
              )}
            </button>

            {/* Reminders Popover */}
            {showRemindersDropdown && (
              <div 
                className="modal-in absolute right-0 mt-2 w-72 sm:w-80 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-3 shadow-2xl z-50 text-xs"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border)] font-semibold text-white">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock size={14} className="text-amber-400" />
                    Due Follow-ups ({reminders.length})
                  </span>
                  <span className="caption text-[10px] text-[var(--text-3)]">Next 7 days</span>
                </div>

                {reminders.length === 0 ? (
                  <div className="py-6 text-center text-[var(--text-3)]">
                    <Sparkles size={20} className="mx-auto mb-1.5 opacity-40 text-indigo-400" />
                    <p className="font-medium text-xs text-[var(--text-2)]">You're all caught up!</p>
                    <p className="text-[11px] mt-0.5">No overdue or pending follow-ups.</p>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {reminders.map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border)] hover:border-[var(--accent-border)] transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-white truncate text-xs">
                            {r.companyName}
                          </p>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                            {r.followUpDate}
                          </span>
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
              className="btn btn-ghost btn-sm text-[var(--text-2)] hover:text-white" 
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
              className="btn btn-primary btn-sm shadow-md shadow-indigo-600/25"
            >
              <Plus size={15} strokeWidth={2.5} /> 
              <span className="font-semibold text-xs">Add Job</span>
            </button>
          )}
        </div>
      </header>

      {/* Gmail Auto-Sync Modal Dialog */}
      {showGmailModal && (
        <GmailSyncModal
          onClose={() => setShowGmailModal(false)}
          onSyncSuccess={() => {
            if (onSyncSuccess) onSyncSuccess();
            loadReminders();
          }}
        />
      )}
    </>
  );
};

export default Header;
