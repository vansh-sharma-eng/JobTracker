import { useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import {
  LayoutDashboard,
  Kanban,
  Sparkles,
  ChartLine,
  Tag as TagIcon,
  Settings as SettingsIcon,
} from "lucide-react";
import Sidebar from "./Sidebar";
import { MenuContext } from "./menuContext";

const MOBILE_NAV = [
  { to: "/", label: "Jobs", icon: LayoutDashboard, end: true },
  { to: "/kanban", label: "Board", icon: Kanban },
  { to: "/ai-suite", label: "AI Tools", icon: Sparkles },
  { to: "/analytics", label: "Stats", icon: ChartLine },
  { to: "/tags", label: "Tags", icon: TagIcon },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const Layout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleSidebar = () => {
    setMobileMenuOpen((prev) => !prev);
  };

  return (
    <MenuContext.Provider
      value={{
        sidebarOpen: false,
        toggleSidebar,
        mobileMenuOpen,
        setMobileMenuOpen,
      }}
    >
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col antialiased">
        {/* Desktop & Mobile Navigation */}
        <Sidebar
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />

        {/* Content Wrapper */}
        <div className="min-h-screen flex flex-col flex-1 md:pl-[72px] pb-16 md:pb-0">
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: "var(--surface-2)",
                color: "var(--text)",
                border: "1px solid var(--border-strong)",
                borderRadius: "12px",
                boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
                fontSize: "0.8125rem",
                fontWeight: 500,
              },
              success: {
                iconTheme: {
                  primary: "#34d399",
                  secondary: "#0b0d12",
                },
              },
              error: {
                iconTheme: {
                  primary: "#ef4444",
                  secondary: "#ffffff",
                },
              },
            }}
          />

          {/* Subview Outlet */}
          <Outlet />
        </div>

        {/* Bottom Navigation Dock for Mobile (Screen < 768px) */}
        <nav
          aria-label="Mobile Navigation Dock"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--sidebar)]/95 backdrop-blur-xl border-t border-[var(--border)] flex items-center justify-around px-2"
        >
          {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 flex-1 py-1 text-[10px] font-semibold transition-all ${isActive ? "text-emerald-400" : "text-[var(--text-3)] hover:text-[var(--text-2)]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`p-1 rounded-lg transition-all ${isActive ? "bg-emerald-500/[0.12]" : ""}`}>
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                  </div>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </MenuContext.Provider>
  );
};

export default Layout;
