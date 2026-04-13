import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { issueAPI } from "../../services/api";
import { useNavigate } from "react-router-dom";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const STATUS_COLORS = { pending:"#EF4444", assigned:"#F59E0B", in_progress:"#3B82F6", resolved:"#10B981", rejected:"#6B7280" };
const CAT_ICONS = { pothole:"🕳️", streetlight:"💡", garbage:"🗑️", water_leakage:"💧", fallen_tree:"🌳", illegal_construction:"🏚️", other:"📌" };

const SLA_BADGE = { overdue:"bg-red-500", critical:"bg-orange-500", warning:"bg-amber-400", ok:"bg-emerald-500", none:"bg-slate-300" };

function getSlaStatus(issue) {
  if (!issue.slaDeadline || ["resolved","rejected"].includes(issue.status)) return "none";
  const diff = new Date(issue.slaDeadline) - Date.now();
  if (diff < 0)              return "overdue";
  if (diff < 6*3600000)     return "critical";
  if (diff < 24*3600000)    return "warning";
  return "ok";
}

export default function AdminMap() {
  const navigate  = useNavigate();
  const [issues,  setIssues]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState("all");
  const [selected, setSelected] = useState(null);
  const [zoneCounts, setZoneCounts] = useState([]);

  useEffect(() => {
    Promise.all([
      issueAPI.getAll({ limit: 500 }),
      issueAPI.getAnalytics(),
    ]).then(([issRes, analRes]) => {
      setIssues(issRes.data.issues);
      setZoneCounts(analRes.data.zoneCounts || []);
    }).finally(() => setLoading(false));
  }, []);

  const filtered = filter === "all" ? issues : issues.filter((i) => i.status === filter);

  const maxZoneCount = Math.max(...zoneCounts.map((z) => z.count), 1);

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <div className="w-72 bg-white border-r border-slate-100 flex flex-col overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-slate-100">
          <h2 className="font-display text-lg text-slate-800">Issue Heatmap</h2>
          <p className="text-xs text-slate-400 mt-0.5">{filtered.length} issues shown</p>
        </div>

        {/* Status filter */}
        <div className="p-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Filter by Status</p>
          <div className="flex flex-wrap gap-1.5">
            {["all","pending","assigned","in_progress","resolved"].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all
                  ${filter === f ? "bg-sky-600 text-white border-sky-600" : "bg-slate-50 text-slate-600 border-slate-200 hover:border-sky-300"}`}>
                {f === "all" ? "All" : f.replace("_"," ")}
              </button>
            ))}
          </div>
        </div>

        {/* Zone heatmap bars */}
        <div className="p-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Issues by Zone</p>
          <div className="space-y-2">
            {zoneCounts.slice(0,6).map((z) => (
              <div key={z._id}>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="text-slate-600 font-medium">{z._id || "Unknown"}</span>
                  <span className="text-slate-400">{z.count}</span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full transition-all"
                    style={{ width: `${(z.count / maxZoneCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Selected issue detail */}
        {selected ? (
          <div className="p-3 flex-1 overflow-y-auto">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Selected Issue</p>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="font-medium text-slate-800 text-sm mb-1">{CAT_ICONS[selected.category]} {selected.title}</p>
              <p className="text-xs text-slate-500 mb-2">📍 {selected.address}</p>
              <div className="flex items-center gap-2 mb-2">
                <span className={`status-${selected.status} text-xs px-2 py-0.5 rounded-full`}>
                  {selected.status.replace("_"," ")}
                </span>
                {getSlaStatus(selected) !== "none" && (
                  <span className={`${SLA_BADGE[getSlaStatus(selected)]} text-white text-xs px-2 py-0.5 rounded-full`}>
                    SLA: {getSlaStatus(selected)}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mb-1">👍 {selected.upvoteCount} upvotes · ⚡ Severity {selected.severity}/5</p>
              {selected.assignedTo && (
                <p className="text-xs text-slate-500">👷 {selected.assignedTo.name}</p>
              )}
              <button onClick={() => navigate(`/admin/issue/${selected._id}`)}
                className="mt-2 w-full text-xs bg-sky-600 text-white py-1.5 rounded-lg hover:bg-sky-700">
                View Full Detail →
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 flex-1">
            <p className="text-xs text-slate-400 text-center mt-4">Click a marker to see issue details</p>
          </div>
        )}

        {/* Legend */}
        <div className="p-3 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Status Colors</p>
          {Object.entries(STATUS_COLORS).map(([s,c]) => (
            <div key={s} className="flex items-center gap-2 mb-1">
              <div style={{background:c}} className="w-3 h-3 rounded-full flex-shrink-0" />
              <span className="text-xs text-slate-500 capitalize">{s.replace("_"," ")}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-50">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-sm text-slate-500">Loading map data…</p>
            </div>
          </div>
        )}
        <MapContainer center={[11.0168, 76.9558]} zoom={13} style={{ height:"100%", width:"100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='© <a href="https://osm.org">OpenStreetMap</a>' />

          {filtered.map((issue) => {
            const sla = getSlaStatus(issue);
            const radius = 6 + (issue.severity * 2) + (issue.upvoteCount * 0.3);
            return (
              <CircleMarker
                key={issue._id}
                center={[issue.location.coordinates[1], issue.location.coordinates[0]]}
                radius={Math.min(radius, 20)}
                pathOptions={{
                  color: sla === "overdue" ? "#FF0000" : sla === "critical" ? "#F97316" : "white",
                  weight: sla === "overdue" ? 3 : 2,
                  fillColor: STATUS_COLORS[issue.status] || "#6B7280",
                  fillOpacity: 0.85,
                }}
                eventHandlers={{ click: () => setSelected(issue) }}
              >
                <Popup maxWidth={200}>
                  <div className="text-sm">
                    <p className="font-bold text-slate-800 mb-1">{CAT_ICONS[issue.category]} {issue.title}</p>
                    <p className="text-xs text-slate-500">📍 {issue.address}</p>
                    <p className="text-xs text-slate-400 mt-1">👍 {issue.upvoteCount} · ⚡ {issue.severity}/5</p>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        {/* Map info tooltip */}
        <div className="absolute top-3 right-3 z-[1000] bg-white/90 backdrop-blur rounded-xl shadow-md px-3 py-2 text-xs text-slate-500">
          <p>💡 Circle <strong>size</strong> = severity + upvotes</p>
          <p>🔴 Red border = SLA overdue</p>
        </div>
      </div>
    </div>
  );
}
