import { Outlet } from "react-router-dom";
import Navbar from "../../components/common/Navbar";

const LINKS = [
  { to: "/worker/tasks", label: "My Tasks", icon: "📋" },
];

export default function WorkerLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar links={LINKS} />
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
