import { useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Kanban,
  ChartLine,
  LogOut,
  Sparkles,
  Tag as TagIcon,
  Settings as SettingsIcon,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import BrandLogo from "./BrandLogo";

const NAV = [
  { to: "/", label: "Applications", icon: LayoutDashboard, end: true },
  { to: "/kanban", label: "Kanban Board", icon: Kanban },
  { to: "/ai-suite", label: "AI Tools", icon: Sparkles },
  { to: "/analytics", label: "Analytics", icon: ChartLine },
  { to: "/tags", label: "Tags", icon: TagIcon },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const Sidebar = ({ mobileOpen, onMobileClose }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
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

      {/* Desktop: Slim Full-Height Left Rail (matching reference layout with present colors & fonts) */}
      <aside
        aria-label="Primary Navigation"
        className="hidden md:flex fixed top-0 bottom-0 left-0 z-50 w-[72px] flex-col items-center justify-between py-5 border-r backdrop-blur-xl"
        style={{
          background: "var(--sidebar)",
          borderColor: "var(--border)",
        }}
      >
        {/* Top Group: Brand Logo + Navigation Icons directly below */}
        <div className="w-full flex flex-col items-center gap-8">
          <button
            type="button"
            onClick={() => goTo("/")}
            className="h-10 w-10 rounded-xl flex items-center justify-center hover:bg-white/[0.04] transition-colors cursor-pointer"
            title="JobTracker"
          >
            <BrandLogo size={28} />
          </button>

          <nav className="w-full flex flex-col items-center gap-3">
            {NAV.map(({ to, label, icon: Icon, end }) => {
              const isActive = end
                ? location.pathname === to
                : location.pathname.startsWith(to);

              return (
                <div key={to} className="relative group w-full flex justify-center">
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[4px] h-4 rounded-r-full bg-emerald-400"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => goTo(to)}
                    aria-label={label}
                    className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? "text-white"
                        : "text-[var(--text-3)] hover:text-white"
                    }`}
                  >
                    <Icon
                      size={20}
                      className={isActive ? "text-emerald-400" : ""}
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
                  </button>

                  <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
                    {label}
                  </span>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Theme Toggle & Logout */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative group">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--text-3)] hover:text-amber-400 hover:bg-white/[0.04] transition-all duration-200 cursor-pointer"
            >
              <span className="transition-transform duration-300 group-hover:rotate-12">
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </span>
            </button>
            <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </span>
          </div>

          <div className="relative group">
            <button
              type="button"
              onClick={logout}
              aria-label="Log out"
              className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--text-3)] hover:text-red-400 transition-colors cursor-pointer"
            >
              <LogOut size={19} />
            </button>
            <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
              Log out
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-out Drawer */}
      <aside
        aria-label="Mobile Navigation"
        className={`md:hidden fixed top-0 bottom-0 left-0 z-50 w-[230px] flex flex-col justify-between p-3 backdrop-blur-xl border-r transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-2xl ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{
          background: "var(--sidebar)",
          borderColor: "var(--border)",
        }}
      >
        <div>
          <div className="h-12 flex items-center px-2 mb-5">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={30} />
              <span className="text-[17px] font-semibold tracking-tight text-[#f4f5f7] leading-none">
                JobTracker
              </span>
            </div>
          </div>

          <nav className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon, end }) => {
              const isActive = end
                ? location.pathname === to
                : location.pathname.startsWith(to);
              return (
                <button
                  key={to}
                  type="button"
                  onClick={() => goTo(to)}
                  className={`nav-link w-full text-left ${isActive ? "active" : ""}`}
                >
                  <Icon size={18} className="shrink-0" />
                  <span className="flex-1 truncate text-[13.5px]">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-[var(--border)] space-y-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="nav-link w-full text-left"
          >
            {theme === "dark" ? <Sun size={17} className="shrink-0 text-amber-400" /> : <Moon size={17} className="shrink-0 text-emerald-500" />}
            <span className="flex-1 truncate text-[13.5px]">
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </span>
          </button>

          <div className="sidebar-user-card bg-[var(--surface)] border border-[var(--border)] p-2">
            <button
              type="button"
              onClick={() => goTo("/settings")}
              className="flex items-center min-w-0 flex-1 text-left cursor-pointer"
            >
              <div className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 overflow-hidden">
                {user?.profileImageUrl ? (
                  <img
                    src={user.profileImageUrl}
                    alt={user?.name || "User"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0 flex-1 ml-1.5">
                <p className="text-xs font-semibold text-white truncate leading-tight">
                  {user?.name || "Candidate"}
                </p>
                <p className="caption text-[11px] truncate text-[var(--text-3)]">
                  {user?.email || "active session"}
                </p>
              </div>
            </button>
            <button
              onClick={logout}
              aria-label="Log out"
              title="Log out"
              className="btn btn-ghost btn-icon btn-sm hover:!text-red-400 shrink-0 ml-auto"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
