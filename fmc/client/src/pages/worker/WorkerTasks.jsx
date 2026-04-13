import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { issueAPI } from "../../services/api";
import { useSocket } from "../../context/SocketContext";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CAT_ICONS = { pothole:"🕳️", streetlight:"💡", garbage:"🗑️", water_leakage:"💧", fallen_tree:"🌳", illegal_construction:"🏚️", other:"📌" };
const STATUS_FILTER = ["all","assigned","in_progress","resolved"];

export default function WorkerTasks() {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [tasks,   setTasks]   = useState([]);
  const [filter,  setFilter]  = useState("all");
  const [loading, setLoading] = useState(true);
  const [view,    setView]    = useState("list"); // list | map
  const [selected, setSelected] = useState(null);

  const fetchTasks = async () => {
    setLoading(true);
    const { data } = await issueAPI.getAll({ limit: 100 });
    setTasks(data.issues);
    setLoading(false);
  };

  useEffect(() => { fetchTasks(); }, []);

  useEffect(() => {
    if (!socket) return;
    socket.on("issue:assigned", fetchTasks);
    const onStatus = ({ issueId, status }) =>
      setTasks((prev) => prev.map((t) => t._id === issueId ? { ...t, status } : t));
    socket.on("issue:statusUpdate", onStatus);
    return () => { socket.off("issue:assigned", fetchTasks); socket.off("issue:statusUpdate", onStatus); };
  }, [socket]);

  const filtered       = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);
  const completedCount = tasks.filter((t) => t.status === "resolved").length;
  const activeCount    = tasks.filter((t) => ["assigned","in_progress"].includes(t.status)).length;

  const openGoogleMaps = (issue) => {
    const [lng, lat] = issue.location.coordinates;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, "_blank");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="font-display text-3xl text-slate-800">My Tasks</h1>
          <div className="flex items-center gap-4 mt-1">
            <span className="text-sm text-slate-500">{activeCount} active</span>
            <span className="text-slate-200">|</span>
            <span className="text-sm text-emerald-600 font-medium">{completedCount} completed</span>
          </div>
        </div>
        {/* View toggle */}
        <div className="flex border border-slate-200 rounded-xl overflow-hidden">
          {["list","map"].map((v) => (
            <button key={v} onClick={() => setView(v)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${view === v ? "bg-sky-600 text-white" : "bg-white text-slate-500 hover:bg-slate-50"}`}>
              {v === "list" ? "☰ List" : "🗺️ Map"}
            </button>
          ))}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {STATUS_FILTER.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all whitespace-nowrap
              ${filter === f ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
            {f === "all" ? `All (${tasks.length})` : `${f.replace("_"," ")} (${tasks.filter((t) => t.status === f).length})`}
          </button>
        ))}
      </div>

      {/* Map view */}
      {view === "map" && (
        <div className="card overflow-hidden mb-5" style={{ height: 380 }}>
          <MapContainer center={[11.0168, 76.9558]} zoom={13} style={{ height:"100%", width:"100%" }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {filtered.filter((t) => t.location).map((task) => (
              <Marker key={task._id}
                position={[task.location.coordinates[1], task.location.coordinates[0]]}>
                <Popup maxWidth={220}>
                  <div className="text-sm">
                    <p className="font-bold mb-1">{CAT_ICONS[task.category]} {task.title}</p>
                    <p className="text-xs text-slate-500 mb-2">📍 {task.address}</p>
                    <div className="flex gap-2">
                      <button onClick={() => openGoogleMaps(task)}
                        className="text-xs bg-blue-600 text-white px-2 py-1 rounded-lg hover:bg-blue-700">
                        🗺️ Navigate
                      </button>
                      {task.status !== "resolved" && (
                        <button onClick={() => navigate(`/worker/update/${task._id}`)}
                          className="text-xs bg-sky-600 text-white px-2 py-1 rounded-lg hover:bg-sky-700">
                          Update →
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}

      {/* List view */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="card h-28 animate-pulse bg-slate-100" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-4xl mb-3">✅</p>
          <p>No tasks in this category</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => (
            <div key={task._id} className="card p-4 hover:shadow-md transition-shadow fade-in">
              <div className="flex items-start gap-4">
                {task.photos?.[0] ? (
                  <img src={task.photos[0]} loading="lazy" className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-slate-100 flex items-center justify-center text-3xl flex-shrink-0">
                    {CAT_ICONS[task.category]}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="font-semibold text-slate-800 text-sm line-clamp-1">{task.title}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap status-${task.status}`}>
                      {task.status.replace("_"," ")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">📍 {task.address}</p>
                  <p className="text-xs text-slate-400 line-clamp-1">{task.description}</p>
                  <div className="flex items-center justify-between mt-2 flex-wrap gap-2">
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span>⚡ Severity {task.severity}/5</span>
                      <span>📅 {new Date(task.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* #10 Google Maps navigation link */}
                      <button onClick={() => openGoogleMaps(task)}
                        className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1.5 rounded-lg hover:bg-blue-100 font-medium">
                        🗺️ Navigate
                      </button>
                      {task.status !== "resolved" && (
                        <button onClick={() => navigate(`/worker/update/${task._id}`)}
                          className="text-xs bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 rounded-lg transition-colors">
                          Update →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
