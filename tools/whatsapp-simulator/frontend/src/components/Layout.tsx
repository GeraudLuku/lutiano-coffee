import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Button, SimulatedBanner } from "./ui";
import { useAuth } from "../lib/auth";

const nav = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/projects", label: "Projects" },
  { to: "/conversations", label: "Conversations" },
  { to: "/api-inspector", label: "API Inspector" },
  { to: "/webhook-events", label: "Webhook Events" },
  { to: "/templates", label: "Templates" },
  { to: "/media", label: "Media" },
  { to: "/settings", label: "Settings" },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      <SimulatedBanner />
      <div className="flex flex-1">
        <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
          <div className="px-5 py-5">
            <div className="text-sm font-semibold text-slate-900">WhatsApp Simulator</div>
            <div className="text-xs text-slate-500">Developer tool · API profile v21.0</div>
          </div>
          <nav className="flex-1 space-y-0.5 px-3" aria-label="Main">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `block rounded-md px-3 py-2 text-sm ${isActive ? "bg-emerald-50 font-medium text-emerald-800" : "text-slate-600 hover:bg-slate-100"}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="space-y-2 border-t border-slate-200 p-4 text-xs text-slate-500">
            <div className="truncate" title={user?.email}>{user?.email}</div>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
            >
              Sign out
            </Button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
