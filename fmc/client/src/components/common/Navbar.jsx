import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { notifAPI } from "../../services/api";

export default function Navbar({ links }) {
  const { user, logout } = useAuth();
  const { unread, notifications, clearUnread } = useSocket();
  const [showNotif, setShowNotif] = useState(false);
  const [showMenu, setShowMenu]   = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const toggleNotif = async () => {
    setShowNotif((v) => !v);
    if (!showNotif && unread > 0) {
      clearUnread();
      await notifAPI.markAllRead().catch(() => {});
    }
  };

  const handleLogout = () => { logout(); navigate("/login"); };

  const roleColors = { citizen: "bg-emerald-500", admin: "bg-violet-500", worker: "bg-amber-500" };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-xl">🏙️</span>
            <span className="font-display text-lg text-sky-700 hidden sm:block">FixMyCity</span>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {links.map(({ to, label, icon }) => (
              <Link key={to} to={to}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                  ${location.pathname === to
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-800"}`}>
                <span>{icon}</span>{label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <div className="relative">
            <button onClick={toggleNotif}
              className="relative p-2 rounded-xl hover:bg-slate-100 transition text-slate-600">
              <span className="text-xl">🔔</span>
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
            {showNotif && (
              <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="font-semibold text-slate-800 text-sm">Notifications</span>
                  <button onClick={() => setShowNotif(false)} className="text-slate-400 hover:text-slate-600 text-xs">Close</button>
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-sm">No notifications yet</div>
                  ) : notifications.map((n) => (
                    <div key={n._id} className={`px-4 py-3 border-b border-slate-50 text-sm ${!n.isRead ? "bg-sky-50" : ""}`}>
                      <p className="text-slate-700">{n.message}</p>
                      <p className="text-xs text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User menu */}
          <div className="relative">
            <button onClick={() => setShowMenu((v) => !v)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition">
              <div className={`w-7 h-7 rounded-full ${roleColors[user?.role]} text-white flex items-center justify-center text-xs font-bold`}>
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-sm font-medium text-slate-700 hidden sm:block">{user?.name?.split(" ")[0]}</span>
              <span className="text-slate-400 text-xs">▾</span>
            </button>
            {showMenu && (
              <div className="absolute right-0 top-12 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100">
                  <p className="font-semibold text-sm text-slate-800">{user?.name}</p>
                  <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
                </div>
                {/* Public dashboard link */}
                <a href="/public" target="_blank"
                  className="w-full text-left px-4 py-3 text-sm text-slate-600 hover:bg-slate-50 transition flex items-center gap-2">
                  🌐 Public Dashboard
                </a>
                <button onClick={handleLogout}
                  className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition">
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden flex border-t border-slate-100 overflow-x-auto">
        {links.map(({ to, label, icon }) => (
          <Link key={to} to={to}
            className={`flex-1 flex flex-col items-center py-2 text-xs font-medium transition-colors min-w-0
              ${location.pathname === to ? "text-sky-600 border-t-2 border-sky-600" : "text-slate-500"}`}>
            <span className="text-base">{icon}</span>
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </div>
    </header>
  );
}
