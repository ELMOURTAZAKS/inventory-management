import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Moon, Sun, ShieldCheck } from "lucide-react";
import { useAuth } from "../../Contexts/useAuth";
import { useTheme } from "../../Contexts/ThemeContext";
import { GetLowStockAlerts } from "../../Services/ChartService";

const NavBar = () => {
  const { isLoggedIn, logout, userName, roles } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [alertCount, setAlertCount] = useState<number>(0);

  useEffect(() => {
    if (isLoggedIn()) {
      GetLowStockAlerts(10).then((alerts) => setAlertCount(alerts.length));
    }
  }, [isLoggedIn]);

  return (
    <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          {!isLoggedIn() && (
            <Link
              to="/"
              className="text-2xl font-bold bg-gradient-to-r from-cyan-500 to-emerald-400 bg-clip-text text-transparent"
            >
              InvenTrack
            </Link>
          )}
          {isLoggedIn() && (
            <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Inventory Control Center
            </h1>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isLoggedIn() && (
            <Link
              to="/"
              title={`${alertCount} low-stock alerts`}
              className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {alertCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {alertCount}
                </span>
              )}
            </Link>
          )}

          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {!isLoggedIn() ? (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-xl text-sm font-medium bg-cyan-500 hover:bg-cyan-600 text-white shadow-sm"
              >
                Sign up
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-500" />
                {userName || "User"} ({roles[0] || "USER"})
              </span>
              <button
                onClick={logout}
                className="sm:hidden px-3 py-1.5 rounded-xl text-xs font-medium bg-rose-500/10 text-rose-500"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default NavBar;
