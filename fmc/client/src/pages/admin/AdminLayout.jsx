import { Outlet } from "react-router-dom";
import Navbar from "../../components/common/Navbar";

const LINKS = [
  { to: "/admin/dashboard", label: "Dashboard", icon: "🗂️" },
  { to: "/admin/map",       label: "Map View",  icon: "🗺️" },
  { to: "/admin/analytics", label: "Analytics", icon: "📊" },
  { to: "/admin/workers",   label: "Workers",   icon: "👷" },
];

export default function AdminLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar links={LINKS} />
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
