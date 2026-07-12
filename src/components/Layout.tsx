import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { resetDemoData } from "@/lib/store";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/campaigns", label: "Campaigns" },
  { to: "/campaigns/new", label: "New campaign" },
  { to: "/reports", label: "Analyze report" },
];

export default function Layout() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("adpilot.theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <div className="flex min-h-full">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-edge bg-surface px-4 py-6 sm:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-bold text-white">A</span>
          <span className="text-lg font-semibold tracking-tight">AdPilot</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/" || item.to === "/campaigns"}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? "bg-accent/10 text-accent" : "text-ink-2 hover:bg-ink/5"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 px-2">
          <button
            onClick={() => setDark((d) => !d)}
            className="rounded-lg border border-edge px-3 py-2 text-left text-sm text-ink-2 hover:bg-ink/5"
          >
            {dark ? "Switch to light mode" : "Switch to dark mode"}
          </button>
          <button
            onClick={() => {
              if (confirm("Reset all campaigns and metrics to the demo dataset?")) resetDemoData();
            }}
            className="rounded-lg px-3 py-2 text-left text-xs text-ink-3 hover:text-ink-2"
          >
            Reset demo data
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-edge bg-surface px-4 py-3 sm:hidden">
          <span className="font-semibold">AdPilot</span>
          <nav className="flex gap-3 text-sm">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/" || item.to === "/campaigns"}
                className={({ isActive }) => (isActive ? "text-accent" : "text-ink-2")}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
