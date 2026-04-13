import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm]   = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      if (user.role === "admin")  navigate("/admin/dashboard");
      else if (user.role === "worker") navigate("/worker/tasks");
      else navigate("/citizen/map");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-sky-700 via-sky-600 to-cyan-500 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="absolute rounded-full border border-white"
              style={{ width: 200 + i * 100, height: 200 + i * 100, top: "50%", left: "50%", transform: "translate(-50%,-50%)" }} />
          ))}
        </div>
        <div className="relative">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🏙️</span>
            <span className="text-white font-display text-2xl font-bold">FixMyCity</span>
          </div>
          <p className="text-sky-200 text-sm">Civic Issue Tracker</p>
        </div>
        <div className="relative space-y-6">
          <h2 className="text-white font-display text-4xl leading-tight">
            Making cities<br />better, together.
          </h2>
          <p className="text-sky-100 text-sm leading-relaxed max-w-sm">
            Report potholes, broken streetlights, garbage issues and more.
            Your voice drives real change in your community.
          </p>
          <div className="grid grid-cols-3 gap-4">
            {[["🕳️","Potholes"],["💡","Streetlights"],["🗑️","Garbage"]].map(([icon, label]) => (
              <div key={label} className="bg-white/10 backdrop-blur rounded-xl p-3 text-center">
                <div className="text-2xl mb-1">{icon}</div>
                <div className="text-white text-xs font-medium">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sky-200/60 text-xs relative">© 2024 FixMyCity Platform</p>
      </div>

      {/* Right panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-slate-50">
        <div className="w-full max-w-sm fade-in">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <span className="text-2xl">🏙️</span>
            <span className="font-display text-xl text-sky-700">FixMyCity</span>
          </div>

          <h1 className="font-display text-3xl text-slate-800 mb-1">Welcome back</h1>
          <p className="text-slate-500 text-sm mb-8">Sign in to your account</p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="you@example.com"
                value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="••••••••"
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            </div>
            <button type="submit" disabled={loading}
              className="btn-primary w-full mt-2 flex items-center justify-center gap-2">
              {loading ? (
                <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Signing in…</>
              ) : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Don't have an account?{" "}
            <Link to="/register" className="text-sky-600 font-semibold hover:underline">Register</Link>
          </p>

          {/* Demo credentials */}
          <div className="mt-8 p-4 bg-white rounded-xl border border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Demo Accounts</p>
            {[
              ["Admin",   "admin@fixmycity.com",  "admin123"],
              ["Worker",  "ravi@fixmycity.com",   "worker123"],
              ["Citizen", "ananya@gmail.com",     "citizen123"],
            ].map(([role, email, pw]) => (
              <button key={role} onClick={() => setForm({ email, password: pw })}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 transition mb-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">{role}</span>
                <span className="text-xs text-slate-400 font-mono">{email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
