import { useNavigate, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Kanban, 
  ChartLine, 
  Zap, 
  LogOut, 
  Sparkles, 
  ChevronsLeft, 
  ChevronsRight, 
  Tag as TagIcon 
} from "lucide-react";
import { useAuth } from "../context/useAuth";

const NAV = [
  { to: "/", label: "Applications", icon: LayoutDashboard, end: true },
  { to: "/kanban", label: "Kanban Board", icon: Kanban },
  { to: "/ai-suite", label: "AI Career Copilot", icon: Sparkles, isAi: true },
  { to: "/analytics", label: "Analytics", icon: ChartLine },
  { to: "/tags", label: "Tags", icon: TagIcon },
];

const Sidebar = ({ open, onToggle, mobileOpen, onMobileClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initials = user?.name
    ? user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()
    : "JT";

  const goTo = (to) => {
    navigate(to);
    onMobileClose?.();
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* Desktop & Mobile Drawer Rail */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col justify-between p-3 backdrop-blur-xl border-r transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          mobileOpen ? "translate-x-0 !w-[230px] shadow-2xl" : "max-md:-translate-x-full"
        }`}
        style={{
          width: open ? 220 : 74,
          background: "var(--sidebar)",
          borderColor: "var(--border)",
        }}
      >
        <div>
          {/* Brand Heading */}
          <div className="h-12 flex items-center px-2 mb-5">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-gradient-to-tr from-indigo-600 to-violet-500 shadow-md shadow-indigo-600/30 shrink-0 text-white">
                <Zap size={20} fill="currentColor" strokeWidth={0} />
              </div>
              {(open || mobileOpen) && (
                <div className="flex flex-col">
                  <span className="font-extrabold text-[0.98rem] tracking-tight text-white leading-none">
                    Job<span className="text-indigo-400">Tracker</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-3)] mt-0.5">
                    Workspace
                  </span>
                </div>
              )}
            </div>
          </div>

          {(open || mobileOpen) && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-3)] px-3 mb-2">
              Menu
            </p>
          )}

          {/* Nav Items */}
          <nav className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon, end, isAi }) => {
              const isActive = end ? location.pathname === to : location.pathname.startsWith(to);
              const collapsed = !open && !mobileOpen;
              return (
                <div key={to} className="relative group w-full">
                  <button
                    type="button"
                    onClick={() => goTo(to)}
                    className={`nav-link w-full text-left ${isActive ? "active" : ""} ${collapsed ? "nav-link-collapsed" : ""}`}
                  >
                    <Icon size={18} className="shrink-0" />
                    {(open || mobileOpen) && (
                      <span className="flex-1 truncate text-[0.84rem]">{label}</span>
                    )}
                    {(open || mobileOpen) && isAi && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-500 text-white leading-none shadow-sm">
                        AI
                      </span>
                    )}
                  </button>

                  {/* Custom soft tooltip — only in collapsed mode */}
                  {collapsed && (
                    <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
                      {label}
                    </span>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Collapse toggle button on border (Desktop only) */}
        <button
          onClick={onToggle}
          aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
          title={open ? "Collapse sidebar" : "Expand sidebar"}
          className="hidden md:flex absolute top-1/2 -right-3.5 -translate-y-1/2 w-7 h-7 rounded-full items-center justify-center bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--text-2)] hover:text-white hover:border-[var(--accent)] cursor-pointer shadow-md transition-all duration-150 z-50"
        >
          {open ? <ChevronsLeft size={14} /> : <ChevronsRight size={14} />}
        </button>

        {/* User Profile Card */}
        <div className="pt-3 border-t border-[var(--border)]">
          {/* Collapsed: avatar only, logout pops to the right on hover */}
          {!open && !mobileOpen ? (
            <div className="group relative flex justify-center py-1">
              <div
                className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold bg-indigo-600/15 text-indigo-400 border border-indigo-500/30 cursor-pointer"
                title={user?.name || "User Profile"}
              >
                {initials}
              </div>
              {/* Hover bridge (pl-2) keeps group-hover active while moving cursor to the button */}
              <div className="absolute left-full top-1/2 -translate-y-1/2 pl-2 opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 z-50">
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  title="Log out"
                  className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-3)] hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10 shadow-md cursor-pointer transition-colors"
                >
                  <LogOut size={14} />
                </button>
              </div>
            </div>
          ) : (
            /* Expanded: avatar + name/email + logout button */
            <div className="sidebar-user-card bg-[var(--surface)] border border-[var(--border)] p-2">
              <div
                className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 bg-indigo-600/15 text-indigo-400 border border-indigo-500/30"
                title={user?.name || "User Profile"}
              >
                {initials}
              </div>

              <div className="min-w-0 flex-1 ml-1.5">
                <p className="text-xs font-semibold text-white truncate leading-tight">
                  {user?.name || "Candidate"}
                </p>
                <p className="caption text-[11px] truncate text-[var(--text-3)]">
                  {user?.email || "active session"}
                </p>
              </div>

              <button
                onClick={logout}
                aria-label="Log out"
                title="Log out"
                className="btn btn-ghost btn-icon btn-sm hover:!text-red-400 shrink-0 ml-auto"
              >
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
