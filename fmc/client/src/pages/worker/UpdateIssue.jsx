import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { issueAPI } from "../../services/api";

export default function UpdateIssue() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [issue, setIssue]   = useState(null);
  const [form, setForm]     = useState({ status: "", remarks: "" });
  const [photo, setPhoto]   = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState("");

  useEffect(() => {
    issueAPI.getById(id).then((r) => {
      setIssue(r.data);
      setForm({ status: r.data.status, remarks: r.data.remarks || "" });
    }).finally(() => setLoading(false));
  }, [id]);

  const handlePhoto = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhoto(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async () => {
    setError("");
    if (!form.status) return setError("Please select a status");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("status", form.status);
      fd.append("remarks", form.remarks);
      if (photo) fd.append("resolutionPhoto", photo);
      await issueAPI.updateStatus(id, fd);
      navigate("/worker/tasks");
    } catch (err) {
      setError(err.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 text-sm">
        ← Back to Tasks
      </button>

      <h1 className="font-display text-2xl text-slate-800 mb-1">Update Issue</h1>
      <p className="text-slate-500 text-sm mb-6 line-clamp-1">{issue?.title}</p>

      {issue?.photos?.[0] && (
        <img src={issue.photos[0]} className="w-full h-48 object-cover rounded-2xl mb-5" />
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-4">
          ⚠️ {error}
        </div>
      )}

      <div className="card p-6 space-y-5">
        {/* Issue summary */}
        <div className="bg-slate-50 rounded-xl p-4 space-y-1">
          <p className="text-xs text-slate-400">Address</p>
          <p className="text-sm text-slate-700 font-medium">📍 {issue?.address}</p>
          <p className="text-sm text-slate-600 mt-2 text-xs">{issue?.description}</p>
        </div>

        {/* Status */}
        <div>
          <label className="label">Update Status *</label>
          <div className="grid grid-cols-2 gap-3">
            {[
              { val: "assigned",    label: "📋 Assigned",    desc: "Acknowledged" },
              { val: "in_progress", label: "🔧 In Progress", desc: "Work started" },
              { val: "resolved",    label: "✅ Resolved",    desc: "Work done" },
              { val: "rejected",    label: "❌ Rejected",    desc: "Invalid issue" },
            ].map((opt) => (
              <button key={opt.val} onClick={() => setForm(f => ({ ...f, status: opt.val }))}
                className={`p-3 rounded-xl border-2 text-left transition-all
                  ${form.status === opt.val
                    ? "border-sky-500 bg-sky-50"
                    : "border-slate-200 hover:border-sky-200"}`}>
                <p className="text-sm font-semibold text-slate-800">{opt.label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Remarks */}
        <div>
          <label className="label">Remarks / Notes</label>
          <textarea className="input resize-none" rows={3}
            placeholder="Describe work done, materials used, or reason for rejection..."
            value={form.remarks} onChange={(e) => setForm(f => ({ ...f, remarks: e.target.value }))} />
        </div>

        {/* Proof photo */}
        {form.status === "resolved" && (
          <div>
            <label className="label">Proof of Resolution (required for resolved)</label>
            <label className="flex items-center gap-3 p-3 border-2 border-dashed border-slate-200 rounded-xl hover:border-sky-300 cursor-pointer transition-colors">
              <span className="text-2xl">📷</span>
              <div>
                <p className="text-sm font-medium text-slate-700">Upload proof photo</p>
                <p className="text-xs text-slate-400">Photo of the fixed issue</p>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
            </label>
            {preview && (
              <img src={preview} className="mt-3 w-full h-36 object-cover rounded-xl" />
            )}
          </div>
        )}

        <button onClick={handleSave} disabled={saving}
          className="btn-primary w-full flex items-center justify-center gap-2">
          {saving
            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Saving…</>
            : "💾 Save Update"}
        </button>
      </div>
    </div>
  );
}
