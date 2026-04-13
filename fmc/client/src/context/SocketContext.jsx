import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  // Fix #3: use useState so consumers re-render when socket is ready
  const [socket, setSocket]       = useState(null);
  const [unreadCount, setUnread]  = useState(0);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      setUnread(0);
      setNotifications([]);
      return;
    }

    const token = localStorage.getItem("fmc_token");
    const s = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000", {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    s.on("connect", () => console.log("Socket connected:", s.id));
    s.on("disconnect", () => console.log("Socket disconnected"));
    s.on("connect_error", (err) => console.warn("Socket error:", err.message));

    s.on("notification:new", (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 50));
      setUnread((n) => n + 1);
    });

    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [user]);

  const clearUnread = () => setUnread(0);

  return (
    <SocketContext.Provider value={{ socket, unreadCount, notifications, clearUnread }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
