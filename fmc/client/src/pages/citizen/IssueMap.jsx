import { useEffect, useState, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { issueAPI } from "../../services/api";
import { useSocket } from "../../context/SocketContext";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CAT_COLORS = {
  pothole: "#ef4444", streetlight: "#f59e0b", garbage: "#10b981",
  water_leakage: "#3b82f6", fallen_tree: "#84cc16",
  illegal_construction: "#8b5cf6", other: "#6b7280",
};
const CAT_ICONS = {
  pothole: "🕳️", streetlight: "💡", garbage: "🗑️",
  water_leakage: "💧", fallen_tree: "🌳",
  illegal_construction: "🏚️", other: "📌",
};
const CATEGORIES = Object.keys(CAT_COLORS);

const makeMarker = (color) => L.divIcon({
  html: `<div style="background:${color};width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35)"></div>`,
  className: "", iconSize: [16, 16], iconAnchor: [8, 8],
});

function FlyTo({ pos }) {
  const map = useMap();
  useEffect(() => { if (pos) map.flyTo(pos, 14, { duration: 1.5 }); }, [pos]);
  return null;
}

export default function IssueMap() {
  const { socket } = useSocket();
  const [issues, setIssues]   = useState([]);
  const [userPos, setUserPos] = useState(null);
  const [filter, setFilter]   = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pos = [coords.latitude, coords.longitude];
        setUserPos(pos);
        issueAPI.getNearby({ lat: coords.latitude, lng: coords.longitude, radius: 15000 })
          .then((r) => setIssues(r.data))
          .finally(() => setLoading(false));
      },
      () => {
        issueAPI.getAll({ limit: 200 }).then((r) => setIssues(r.data.issues)).finally(() => setLoading(false));
      }
    );
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handler = (issue) => setIssues((prev) => [issue, ...prev]);
    socket.on("issue:new", handler);
    return () => socket.off("issue:new", handler);
  }, [socket]);

  const filtered = filter === "all" ? issues : issues.filter((i) => i.category === filter);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Filter bar */}
      <div className="bg-white border-b border-slate-100 px-4 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0">
        <button onClick={() => setFilter("all")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap
            ${filter === "all" ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
          All ({issues.length})
        </button>
        {CATEGORIES.map((cat) => {
          const count = issues.filter((i) => i.category === cat).length;
          if (!count) return null;
          return (
            <button key={cat} onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap
                ${filter === cat ? "bg-sky-600 text-white border-sky-600" : "bg-white text-slate-600 border-slate-200 hover:border-sky-300"}`}>
              {CAT_ICONS[cat]} {cat.replace("_", " ")} ({count})
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 bg-white shadow-lg rounded-full px-4 py-2 text-sm text-slate-600">
          Loading issues…
        </div>
      )}

      <MapContainer center={userPos || [20.5937, 78.9629]} zoom={userPos ? 13 : 5}
        className="flex-1 z-0">
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='© <a href="https://osm.org">OpenStreetMap</a>' />
        {userPos && <FlyTo pos={userPos} />}

        {/* User location */}
        {userPos && (
          <Marker position={userPos}
            icon={L.divIcon({
              html: `<div style="background:#0ea5e9;width:14px;height:14px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 4px rgba(14,165,233,0.3)"></div>`,
              className: "", iconSize: [14, 14], iconAnchor: [7, 7],
            })}>
            <Popup><b>📍 Your Location</b></Popup>
          </Marker>
        )}

        {filtered.map((issue) => (
          <Marker key={issue._id}
            position={[issue.location.coordinates[1], issue.location.coordinates[0]]}
            icon={makeMarker(CAT_COLORS[issue.category] || "#6b7280")}>
            <Popup maxWidth={250}>
              <div className="text-sm">
                <p className="font-bold text-slate-800 mb-1">{CAT_ICONS[issue.category]} {issue.title}</p>
                <p className="text-xs text-slate-500 mb-1">📍 {issue.address}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full status-${issue.status} inline-block mb-2`}>
                  {issue.status.replace("_", " ")}
                </span>
                <p className="text-xs text-slate-500">👍 {issue.upvoteCount} votes · ⚡ Priority {issue.priority}</p>
                {issue.photos?.[0] && (
                  <img src={issue.photos[0]} className="mt-2 rounded-lg w-full" style={{ maxHeight: 120, objectFit: "cover" }} />
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Legend */}
      <div className="bg-white border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto shrink-0">
        {Object.entries(CAT_COLORS).map(([cat, color]) => (
          <div key={cat} className="flex items-center gap-1.5 whitespace-nowrap">
            <div style={{ background: color }} className="w-3 h-3 rounded-full border-2 border-white shadow" />
            <span className="text-xs text-slate-500 capitalize">{cat.replace("_", " ")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
