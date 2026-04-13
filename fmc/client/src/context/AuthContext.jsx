import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authAPI } from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false); // #11

  // Listen for 401 session expiry events dispatched from api.js
  useEffect(() => {
    const handler = () => {
      setSessionExpired(true);
      setUser(null);
      setTimeout(() => setSessionExpired(false), 5000);
    };
    window.addEventListener("auth:expired", handler);
    return () => window.removeEventListener("auth:expired", handler);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("fmc_token");
    if (token) {
      authAPI.getMe()
        .then((r) => setUser(r.data))
        .catch(() => localStorage.removeItem("fmc_token"))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    localStorage.setItem("fmc_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (form) => {
    const { data } = await authAPI.register(form);
    localStorage.setItem("fmc_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("fmc_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {/* #11 Session expiry toast */}
      {sessionExpired && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-amber-500 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-bounce-in">
          <span>⏱️</span>
          <span className="text-sm font-medium">Your session expired. Please log in again.</span>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
