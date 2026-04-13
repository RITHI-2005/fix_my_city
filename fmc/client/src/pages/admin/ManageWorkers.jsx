import { useEffect, useState } from "react";
import { userAPI } from "../../services/api";

const ZONES = ["Ward 1","Ward 2","Ward 3","Ward 4","Ward 5"];

const EMPTY_FORM = { name: "", email: "", password: "", phone: "", zone: "", role: "worker" };

export default function ManageWorkers() {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState(false);
  const [form, setForm]       = useState(EMPTY_FORM);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState("");

  const fetch = () => {
    setLoading(true);
    userAPI.getWorkers()
      .then((r) => setWorkers(r.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async () => {
    setError("");
    if (!form.name || !form.email || !form.password)
      return setError("Name, email and password are required");
    setSaving(true);
    try {
      await userAPI.create(form);
      setModal(false);
      setForm(EMPTY_FORM);
      fetch();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create account");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id) => {
    await userAPI.toggle(id);
    setWorkers((prev) => prev.map((w) => w._id === id ? { ...w, isActive: !w.isActive } : w));
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl text-slate-800">Manage Workers</h1>
          <p className="text-slate-500 text-sm mt-1">{workers.length} field workers</p>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setError(""); setModal(true); }}
          className="btn-primary">+ Create Account</button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="card h-36 animate-pulse bg-slate-100" />)}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((w) => (
            <div key={w._id} className={`card p-5 ${!w.isActive ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold">
                  {w.name[0]}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${w.isActive ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span className="text-xs text-slate-500">{w.isActive ? "Active" : "Inactive"}</span>
                </div>
              </div>
              <h3 className="font-semibold text-slate-800 text-sm">{w.name}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{w.email}</p>
              <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                <span>📍 {w.zone || "—"}</span>
                {w.phone && <span>📞 {w.phone}</span>}
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${w.activeCount > 3 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}>
                  {w.activeCount} active task{w.activeCount !== 1 ? "s" : ""}
                </span>
                <button onClick={() => handleToggle(w._id)}
                  className="text-xs px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600">
                  {w.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Account Modal — #19 supports worker, admin, citizen */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="font-display text-xl text-slate-800 mb-5">Create Account</h3>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-4">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="label">Role *</label>
                <div className="flex gap-2">
                  {["worker","admin","citizen"].map((r) => (
                    <button key={r} onClick={() => set("role", r)}
                      className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-all capitalize
                        ${form.role === r ? "border-sky-600 bg-sky-50 text-sky-700" : "border-slate-200 text-slate-600 hover:border-sky-200"}`}>
                      {r === "worker" ? "👷" : r === "admin" ? "🏛️" : "🧑"} {r}
                    </button>
                  ))}
                </div>
              </div>

              {[
                { key: "name",     label: "Full Name *",     type: "text",     ph: "e.g. Ravi Kumar" },
                { key: "email",    label: "Email *",         type: "email",    ph: "user@example.com" },
                { key: "password", label: "Password *",      type: "password", ph: "Min 6 characters" },
                { key: "phone",    label: "Phone",           type: "tel",      ph: "9876543210" },
              ].map(({ key, label, type, ph }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input className="input" type={type} placeholder={ph}
                    value={form[key]} onChange={(e) => set(key, e.target.value)} />
                </div>
              ))}

              {form.role !== "citizen" && (
                <div>
                  <label className="label">Zone / Ward</label>
                  <select className="input" value={form.zone} onChange={(e) => set("zone", e.target.value)}>
                    <option value="">Select zone</option>
                    {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setModal(false)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleCreate} disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
                {saving ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Creating…</> : "Create Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
