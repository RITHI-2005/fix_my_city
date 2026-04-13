import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import { issueAPI, userAPI } from "../../services/api";
import { useSocket } from "../../context/SocketContext";
import IssueCard from "../../components/common/IssueCard";

// Fix leaflet default icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const STATUS_TABS = ["all","pending","assigned","in_progress","resolved"];
const CATEGORIES  = ["all","pothole","streetlight","garbage","water_leakage","fallen_tree","illegal_construction"];
const STATUS_COLORS = { pending:"#EF4444", assigned:"#F59E0B", in_progress:"#3B82F6", resolved:"#10B981" };

// #14 SLA badge
const SlaBadge = ({ issue }) => {
  if (!issue.slaDeadline || ["resolved","rejected"].includes(issue.status)) return null;
  const now  = Date.now();
  const dead = new Date(issue.slaDeadline).getTime();
  const diff = dead - now;
  const hrs  = Math.round(diff / 3600000);

  if (diff < 0)              return <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">🔴 SLA Overdue</span>;
  if (diff < 6*3600000)      return <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-semibold">⚠️ {hrs}h left</span>;
  if (diff < 24*3600000)     return <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 font-semibold">⏱ {hrs}h left</span>;
  return <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">✅ On track</span>;
};

export default function AdminDashboard() {
  const { socket }  = useSocket();
  const navigate    = useNavigate();
  const [issues,  setIssues]  = useState([]);
  const [allIssues, setAllIssues] = useState([]); // for map
  const [workers, setWorkers] = useState([]);
  const [stats,   setStats]   = useState(null);
  const [filter,  setFilter]  = useState({ status: "all", category: "all" });
  const [search,  setSearch]  = useState("");
  const [page,    setPage]    = useState(1);
  const [total,   setTotal]   = useState(0);
  const [loading, setLoading] = useState(true);
  const [assignModal, setAssignModal]   = useState(null);
  const [confirmAssign, setConfirmAssign] = useState(null);
  const [view, setView] = useState("cards"); // cards | table | map

  const fetchIssues = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 12 };
      if (filter.status   !== "all") params.status   = filter.status;
      if (filter.category !== "all") params.category = filter.category;
      if (search.trim()) params.search = search.trim();
      const { data } = await issueAPI.getAll(params);
      setIssues(data.issues);
      setTotal(data.total);
    } finally { setLoading(false); }
  }, [filter, page, search]);

  // Fetch all issues for map (no pagination)
  const fetchAllForMap = useCallback(async () => {
    const { data } = await issueAPI.getAll({ limit: 500 });
    setAllIssues(data.issues);
  }, []);

  useEffect(() => { setPage(1); fetchIssues(1); }, [filter, search]);
  useEffect(() => { fetchIssues(page); }, [page]);
  useEffect(() => {
    userAPI.getWorkers().then((r) => setWorkers(r.data));
    userAPI.getStats().then((r)   => setStats(r.data));
    fetchAllForMap();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (issue) => {
      setIssues((prev) => [issue, ...prev]);
      setAllIssues((prev) => [issue, ...prev]);
      setTotal((t) => t + 1);
      setStats((s) => s ? { ...s, pendingIssues: s.pendingIssues + 1, totalIssues: s.totalIssues + 1 } : s);
    };
    const onStatus = ({ issueId, status }) => {
      setIssues((prev) => prev.map((i) => i._id === issueId ? { ...i, status } : i));
      setAllIssues((prev) => prev.map((i) => i._id === issueId ? { ...i, status } : i));
    };
    socket.on("issue:new", onNew);
    socket.on("issue:statusUpdate", onStatus);
    socket.on("issue:assigned", onStatus);
    return () => {
      socket.off("issue:new", onNew);
      socket.off("issue:statusUpdate", onStatus);
      socket.off("issue:assigned", onStatus);
    };
  }, [socket]);

  const initiateAssign = (issueId, workerId) => {
    const worker = workers.find((w) => w._id === workerId);
    const issue  = issues.find((i) => i._id === issueId) || allIssues.find((i) => i._id === issueId);
    setConfirmAssign({ issueId, workerId, workerName: worker?.name, isReassign: !!issue?.assignedTo });
  };

  const confirmAndAssign = async () => {
    if (!confirmAssign) return;
    try {
      await issueAPI.assign(confirmAssign.issueId, confirmAssign.workerId);
      setAssignModal(null);
      setConfirmAssign(null);
      fetchIssues(page);
      fetchAllForMap();
    } catch (err) {
      alert(err.response?.data?.message || "Assignment failed");
    }
  };

  const pages = Math.ceil(total / 12);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total Issues",  value: stats.totalIssues,   icon: "🚨", color: "sky"     },
            { label: "Pending",       value: stats.pendingIssues, icon: "⏳", color: "red"     },
            { label: "Field Workers", value: stats.totalWorkers,  icon: "👷", color: "amber"   },
            { label: "Citizens",      value: stats.totalCitizens, icon: "👥", color: "emerald" },
          ].map((k) => (
            <div key={k.label} className="card p-4 flex items-center gap-3">
              <div className={`w-12 h-12 rounded-xl bg-${k.color}-50 flex items-center justify-center text-xl flex-shrink-0`}>
                {k.icon}
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-800">{k.value}</p>
                <p className="text-xs text-slate-500">{k.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 mb-5 space-y-3">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
          <input className="input pl-8 text-sm" placeholder="Search by title or address…"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {STATUS_TABS.map((s) => (
              <button key={s} onClick={() => setFilter((f) => ({ ...f, status: s }))}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all
                  ${filter.status === s ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
                {s === "all" ? "All Status" : s.replace("_"," ")}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <select className="input text-sm py-1.5 w-auto" value={filter.category}
              onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c === "all" ? "All Categories" : c.replace("_"," ")}</option>)}
            </select>
            {/* View toggle — #2 Map view added */}
            <div className="flex border border-slate-200 rounded-lg overflow-hidden">
              {[["cards","⊞"],["table","☰"],["map","🗺"]].map(([v, icon]) => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === v ? "bg-sky-600 text-white" : "bg-white text-slate-500"}`}>
                  {icon}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-400">{total} issues found</p>
      </div>

      {/* #2 Admin Heatmap / Map View */}
      {view === "map" ? (
        <div className="card overflow-hidden mb-6" style={{ height: 520 }}>
          <MapContainer center={[11.0168, 76.9558]} zoom={12} style={{ height: "100%", width: "100%" }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='© <a href="https://osm.org">OpenStreetMap</a>' />
            {allIssues.map((issue) => {
              if (!issue.location?.coordinates) return null;
              const [lng, lat] = issue.location.coordinates;
              const color = STATUS_COLORS[issue.status] || "#94A3B8";
              return (
                <CircleMarker key={issue._id}
                  center={[lat, lng]}
                  radius={issue.severity * 3 + 4}
                  pathOptions={{ fillColor: color, color: "#fff", weight: 1.5, fillOpacity: 0.8 }}>
                  <Popup maxWidth={220}>
                    <div className="text-sm">
                      <p className="font-bold text-slate-800 mb-1">{issue.title}</p>
                      <p className="text-xs text-slate-500 mb-1">📍 {issue.address}</p>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full status-${issue.status}`}>
                          {issue.status.replace("_"," ")}
                        </span>
                        <SlaBadge issue={issue} />
                      </div>
                      <p className="text-xs text-slate-500">👍 {issue.upvoteCount} · ⚡ {issue.priority}</p>
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => navigate(`/admin/issue/${issue._id}`)}
                          className="text-xs bg-sky-50 text-sky-700 px-2 py-1 rounded font-medium">
                          View
                        </button>
                        {issue.status !== "resolved" && (
                          <button onClick={() => setAssignModal(issue)}
                            className="text-xs bg-amber-50 text-amber-700 px-2 py-1 rounded font-medium">
                            Assign
                          </button>
                        )}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
          {/* Map legend */}
          <div className="absolute bottom-12 left-4 bg-white rounded-xl shadow-lg p-3 z-50 text-xs">
            <p className="font-semibold text-slate-600 mb-2">Status</p>
            {Object.entries(STATUS_COLORS).map(([s, c]) => (
              <div key={s} className="flex items-center gap-2 mb-1">
                <div style={{ background: c }} className="w-3 h-3 rounded-full" />
                <span className="capitalize text-slate-500">{s.replace("_"," ")}</span>
              </div>
            ))}
            <p className="text-slate-400 mt-2">Circle size = severity</p>
          </div>
        </div>
      ) : loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="card h-48 animate-pulse bg-slate-100" />)}
        </div>
      ) : issues.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-4xl mb-3">🔎</p>
          <p className="text-slate-500">No issues match your filters</p>
        </div>
      ) : view === "cards" ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {issues.map((issue) => (
            <div key={issue._id} className="relative">
              <IssueCard issue={issue} basePath="/admin" onAssign={() => setAssignModal(issue)} />
              {/* #14 SLA indicator on card */}
              <div className="absolute top-3 right-3">
                <SlaBadge issue={issue} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {["Title","Category","Status","SLA","Priority","Reported By","Assigned To","Actions"].map((h) => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-500 px-4 py-3 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {issues.map((issue) => (
                <tr key={issue._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <button onClick={() => navigate(`/admin/issue/${issue._id}`)}
                      className="font-medium text-sky-600 hover:underline text-left max-w-xs truncate block">
                      {issue.title}
                    </button>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">{issue.category.replace("_"," ")}</td>
                  <td className="px-4 py-3">
                    <span className={`status-${issue.status} text-xs px-2 py-1 rounded-full`}>
                      {issue.status.replace("_"," ")}
                    </span>
                  </td>
                  <td className="px-4 py-3"><SlaBadge issue={issue} /></td>
                  <td className="px-4 py-3 font-mono text-slate-600">{issue.priority}</td>
                  <td className="px-4 py-3 text-slate-600">{issue.reportedBy?.name}</td>
                  <td className="px-4 py-3 text-slate-600">{issue.assignedTo?.name || "—"}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setAssignModal(issue)}
                      className="text-xs px-3 py-1.5 bg-sky-50 text-sky-700 rounded-lg hover:bg-sky-100 font-medium">
                      {issue.assignedTo ? "Re-assign" : "Assign"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {view !== "map" && pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
            ← Prev
          </button>
          <span className="text-sm text-slate-500">Page {page} of {pages}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page === pages}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
            Next →
          </button>
        </div>
      )}

      {/* Assign Modal */}
      {assignModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="font-display text-xl text-slate-800 mb-1">
              {assignModal.assignedTo ? "Re-assign Issue" : "Assign Issue"}
            </h3>
            <p className="text-sm text-slate-500 mb-1 truncate">"{assignModal.title}"</p>
            {assignModal.assignedTo && (
              <p className="text-xs text-amber-600 mb-4 bg-amber-50 rounded-lg px-3 py-2">
                ⚠️ Currently: <strong>{assignModal.assignedTo.name}</strong>
              </p>
            )}
            <div className="space-y-2 max-h-72 overflow-y-auto mb-5">
              {workers.map((w) => (
                <button key={w._id} onClick={() => initiateAssign(assignModal._id, w._id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-all hover:border-sky-300 hover:bg-sky-50
                    ${assignModal.assignedTo?._id === w._id ? "border-sky-300 bg-sky-50" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-700 text-sm">{w.name}</p>
                      <p className="text-xs text-slate-400">{w.zone} · {w.phone}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${w.activeCount > 3 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}>
                      {w.activeCount} active
                    </span>
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => setAssignModal(null)} className="btn-secondary w-full">Cancel</button>
          </div>
        </div>
      )}

      {/* Confirm dialog */}
      {confirmAssign && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="text-4xl mb-3">{confirmAssign.isReassign ? "🔄" : "👷"}</div>
            <h3 className="font-display text-lg text-slate-800 mb-2">
              {confirmAssign.isReassign ? "Confirm Re-assignment" : "Confirm Assignment"}
            </h3>
            <p className="text-sm text-slate-500 mb-6">
              {confirmAssign.isReassign
                ? `Re-assign to ${confirmAssign.workerName}? The previous worker will be notified.`
                : `Assign this issue to ${confirmAssign.workerName}?`}
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmAssign(null)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={confirmAndAssign} className="btn-primary flex-1">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
