import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import L from "leaflet";
import { issueAPI } from "../../services/api";
import { useNavigate } from "react-router-dom";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const STATUS_COLORS = { pending:"#EF4444", assigned:"#F59E0B", in_progress:"#3B82F6", resolved:"#10B981" };
const CAT_ICONS = { pothole:"🕳️", streetlight:"💡", garbage:"🗑️", water_leakage:"💧", fallen_tree:"🌳", illegal_construction:"🏚️", other:"📌" };

export default function PublicDashboard() {
  const navigate  = useNavigate();
  const [issues,  setIssues]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState("all");
  const [stats,   setStats]   = useState(null);

  useEffect(() => {
    issueAPI.getPublic()
      .then((r) => {
        const data = r.data;
        setIssues(data);
        const total = data.length;
        const resolved = data.filter((i) => i.status === "resolved").length;
        const pending  = data.filter((i) => i.status === "pending").length;
        setStats({ total, resolved, pending, rate: total ? ((resolved/total)*100).toFixed(0) : 0 });
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = filter === "all" ? issues : issues.filter((i) => i.status === filter);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-sky-700 to-sky-500 text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏙️</span>
          <div>
            <h1 className="text-lg font-bold">FixMyCity</h1>
            <p className="text-sky-200 text-xs">Live Public Issue Tracker — Coimbatore</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate("/login")} className="border border-white/40 text-white text-sm px-3 py-1.5 rounded-lg hover:bg-white/10">Login</button>
          <button onClick={() => navigate("/register")} className="bg-white text-sky-700 font-semibold text-sm px-4 py-1.5 rounded-lg hover:bg-sky-50">Report Issue →</button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="bg-white border-b border-slate-100 px-6 py-3 flex-shrink-0">
          <div className="max-w-4xl mx-auto grid grid-cols-4 gap-4 text-center">
            {[
              { label:"Total Issues",    value:stats.total,      icon:"🚨" },
              { label:"Resolved",        value:stats.resolved,   icon:"✅" },
              { label:"Pending",         value:stats.pending,    icon:"⏳" },
              { label:"Resolution Rate", value:`${stats.rate}%`, icon:"📊" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-xl font-bold text-slate-800">{s.icon} {s.value}</p>
                <p className="text-xs text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Map */}
        <div className="flex-1 flex flex-col">
          <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto flex-shrink-0">
            {["all","pending","assigned","in_progress","resolved"].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-all
                  ${filter === f ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
                {f === "all" ? `All (${issues.length})` : f.replace("_"," ")}
              </button>
            ))}
          </div>
          <div className="flex-1">
            <MapContainer center={[11.0168, 76.9558]} zoom={13} style={{ height:"100%", width:"100%" }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap' />
              {filtered.map((issue) => (
                <CircleMarker key={issue._id}
                  center={[issue.location.coordinates[1], issue.location.coordinates[0]]}
                  radius={8}
                  pathOptions={{ color:"white", weight:2, fillColor:STATUS_COLORS[issue.status]||"#6B7280", fillOpacity:0.9 }}>
                  <Popup maxWidth={220}>
                    <div className="text-sm">
                      <p className="font-bold text-slate-800 mb-1">{CAT_ICONS[issue.category]} {issue.title}</p>
                      <p className="text-xs text-slate-500 mb-1">📍 {issue.address}</p>
                      <span style={{background:STATUS_COLORS[issue.status]}} className="text-xs text-white px-2 py-0.5 rounded-full">
                        {issue.status.replace("_"," ")}
                      </span>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-72 bg-white border-l border-slate-100 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex-shrink-0">
            <h2 className="font-semibold text-slate-700 text-sm">Recent Issues</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {loading ? (
              [...Array(6)].map((_,i) => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)
            ) : filtered.slice(0,25).map((issue) => (
              <div key={issue._id} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div className="flex items-start gap-2">
                  <span>{CAT_ICONS[issue.category]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-800 line-clamp-1">{issue.title}</p>
                    <p className="text-xs text-slate-400 truncate">📍 {issue.address}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span style={{background:STATUS_COLORS[issue.status]}} className="text-xs text-white px-1.5 py-0.5 rounded-full capitalize text-[10px]">
                        {issue.status.replace("_"," ")}
                      </span>
                      <span className="text-[10px] text-slate-300">👍 {issue.upvoteCount}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="p-4 border-t border-slate-100 flex-shrink-0 bg-sky-50">
            <p className="text-xs font-semibold text-sky-800 mb-1">Spotted a problem?</p>
            <p className="text-xs text-sky-600 mb-2">Sign up to report civic issues in your area.</p>
            <button onClick={() => navigate("/register")}
              className="w-full bg-sky-600 text-white text-xs font-semibold py-2 rounded-xl hover:bg-sky-700">
              Report an Issue →
            </button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="fixed bottom-4 left-4 bg-white rounded-xl shadow-lg border border-slate-100 px-3 py-2 z-[1000]">
        <p className="text-[10px] font-semibold text-slate-400 uppercase mb-1">Status Legend</p>
        {Object.entries(STATUS_COLORS).map(([s,c]) => (
          <div key={s} className="flex items-center gap-1.5 mb-0.5">
            <div style={{background:c}} className="w-2.5 h-2.5 rounded-full flex-shrink-0" />
            <span className="text-xs text-slate-500 capitalize">{s.replace("_"," ")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
