import { Outlet } from "react-router-dom";
import Navbar from "../../components/common/Navbar";

const LINKS = [
  { to: "/citizen/map",    label: "Map",       icon: "🗺️" },
  { to: "/citizen/report", label: "Report",    icon: "📝" },
  { to: "/citizen/issues", label: "My Issues", icon: "📋" },
];

export default function CitizenLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar links={LINKS} />
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
