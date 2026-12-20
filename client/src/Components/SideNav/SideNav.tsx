import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Inbox,
  ArrowLeftRight,
  Truck,
  Tags,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../Contexts/useAuth";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/stock", label: "Stock & Articles", icon: Package },
  { to: "/flux", label: "Entries & Exits", icon: ArrowLeftRight },
  { to: "/Supplier", label: "Suppliers", icon: Truck },
  { to: "/category", label: "Categories", icon: Tags },
  { to: "/inbox", label: "Inbox", icon: Inbox },
];

const SideNav = () => {
  const location = useLocation();
  const { logout, userName, roles } = useAuth();

  return (
    <aside
      id="separator-sidebar"
      className="fixed top-0 left-0 z-40 w-64 h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-colors duration-200"
      aria-label="Sidebar"
    >
      <div>
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center text-white font-bold shadow-sm">
            IT
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-cyan-500 to-emerald-400 bg-clip-text text-transparent">
              InvenTrack
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Smart Inventory
            </p>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        {userName && (
          <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate text-slate-800 dark:text-slate-200">
                {userName}
              </p>
              <p className="text-[11px] text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                {roles[0] || "USER"}
              </p>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
};

export default SideNav;
