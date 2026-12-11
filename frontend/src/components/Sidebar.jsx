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

const Sidebar = () => {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const goTo = (to) => {
    navigate(to);
  };

  return (
    <>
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
            className="h-10 w-10 rounded-xl flex items-center justify-center hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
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
                        ? "bg-[var(--accent-bg)] text-[var(--accent)]"
                        : "text-[var(--text-3)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)]"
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
              className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--text-3)] hover:text-amber-500 hover:bg-[var(--hover-bg)] transition-all duration-200 cursor-pointer"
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
              className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--text-3)] hover:text-red-400 hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
            >
              <LogOut size={19} />
            </button>
            <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
              Log out
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
