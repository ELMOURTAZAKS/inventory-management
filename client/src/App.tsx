import React from "react";
import "./App.css";
import SideNav from "./Components/SideNav/SideNav";
import { Outlet } from "react-router";
import { UserProvider, useAuth } from "./Contexts/useAuth";
import { ThemeProvider } from "./Contexts/ThemeContext";

function AppShell() {
  const { isLoggedIn } = useAuth();
  const loggedIn = isLoggedIn();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {loggedIn && (
        <div className="hidden sm:block w-64 shrink-0">
          <SideNav />
        </div>
      )}
      <main className="flex-1 min-w-0 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <UserProvider>
        <AppShell />
      </UserProvider>
    </ThemeProvider>
  );
}

export default App;
