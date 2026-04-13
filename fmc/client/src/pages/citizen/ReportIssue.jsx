import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import { issueAPI } from "../../services/api";

const CATEGORIES = [
  { value: "pothole",              label: "🕳️  Pothole / Road Damage" },
  { value: "streetlight",          label: "💡  Streetlight Failure" },
  { value: "garbage",              label: "🗑️  Garbage / Sanitation" },
  { value: "water_leakage",        label: "💧  Water Leakage / Flooding" },
  { value: "fallen_tree",          label: "🌳  Fallen Tree / Hazard" },
  { value: "illegal_construction", label: "🏚️  Illegal Construction" },
  { value: "other",                label: "📌  Other" },
];

// #11 Pin-drop component
function PinDrop({ onPin }) {
  useMapEvents({
    click(e) { onPin(e.latlng.lat, e.latlng.lng); },
  });
  return null;
}

export default function ReportIssue() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    title: "", description: "", category: "", otherType: "",
    address: "", zone: "", severity: 3,
    lat: searchParams.get("lat") || "",
    lng: searchParams.get("lng") || "",
  });
  const [photos, setPhotos]     = useState([]);
  const [previews, setPreviews] = useState([]);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [duplicate, setDuplicate] = useState(null); // #18
  const [checkingDup, setCheckingDup] = useState(false);
  const dupTimeout = useRef(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // #18 Check for duplicates when lat/lng/category all set
  useEffect(() => {
    if (!form.lat || !form.lng || !form.category) { setDuplicate(null); return; }
    clearTimeout(dupTimeout.current);
    dupTimeout.current = setTimeout(async () => {
      setCheckingDup(true);
      try {
        const { data } = await issueAPI.checkDuplicate({ lat: form.lat, lng: form.lng, category: form.category });
        setDuplicate(data.duplicate);
      } catch { setDuplicate(null); }
      finally { setCheckingDup(false); }
    }, 600);
  }, [form.lat, form.lng, form.category]);

  const detectLocation = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        set("lat", coords.latitude.toFixed(6));
        set("lng", coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => { setError("Could not detect location. Click on the map or enter manually."); setLocating(false); }
    );
  };

  // #11 Map pin-drop handler
  const handlePin = (lat, lng) => {
    set("lat", lat.toFixed(6));
    set("lng", lng.toFixed(6));
  };

  const handlePhotos = (e) => {
    const files = Array.from(e.target.files).slice(0, 5);
    setPhotos(files);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
  };

  const handleSubmit = async () => {
    setError("");
    if (!form.title)          return setError("Title is required");
    if (!form.category)       return setError("Category is required");
    if (!form.description)    return setError("Description is required");
    if (!form.address)        return setError("Address is required");
    if (!form.lat || !form.lng) return setError("Please set your location");
    if (duplicate)            return setError("A similar issue already exists nearby. Please upvote it instead.");

    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      photos.forEach((p) => fd.append("photos", p));
      await issueAPI.create(fd);
      navigate("/citizen/issues");
    } catch (err) {
      setError(err.response?.data?.message || "Submission failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const mapCenter = form.lat && form.lng
    ? [parseFloat(form.lat), parseFloat(form.lng)]
    : [11.0168, 76.9558];

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl text-slate-800">Report an Issue</h1>
        <p className="text-slate-500 text-sm mt-1">Help improve your city by reporting civic problems.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-5 flex items-center gap-2">
          <span>⚠️</span> {error}
        </div>
      )}

      {/* #18 Duplicate warning */}
      {duplicate && (
        <div className="bg-amber-50 border border-amber-300 text-amber-800 text-sm rounded-xl p-4 mb-5">
          <p className="font-semibold mb-1">⚠️ Similar issue already reported nearby!</p>
          <p className="text-amber-700">"{duplicate.title}" — {duplicate.upvoteCount} upvotes</p>
          <button
            onClick={() => navigate(`/citizen/issue/${duplicate._id}`)}
            className="mt-2 text-xs font-semibold underline text-amber-900"
          >
            View & upvote that issue instead →
          </button>
        </div>
      )}

      <div className="card p-6 space-y-5">
        {/* Title */}
        <div>
          <label className="label">Issue Title *</label>
          <input className="input" placeholder="e.g. Large pothole on Ring Road"
            value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
          <p className="text-xs text-slate-400 mt-1 text-right">{form.title.length}/200</p>
        </div>

        {/* Category */}
        <div>
          <label className="label">Category *</label>
          <select className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">Select a category</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        {/* #9 "Other" conditional field */}
        {form.category === "other" && (
          <div>
            <label className="label">Please describe the issue type *</label>
            <input className="input" placeholder="e.g. Broken public bench, damaged road divider..."
              value={form.otherType} onChange={(e) => set("otherType", e.target.value)} maxLength={100} />
          </div>
        )}

        {/* Description */}
        <div>
          <label className="label">Description *</label>
          <textarea className="input resize-none" rows={3}
            placeholder="Describe the issue in detail — size, duration, impact on public..."
            value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
          <p className="text-xs text-slate-400 mt-1 text-right">{form.description.length}/2000</p>
        </div>

        {/* Address + Zone */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Address / Landmark *</label>
            <input className="input" placeholder="Street name or landmark"
              value={form.address} onChange={(e) => set("address", e.target.value)} />
          </div>
          <div>
            <label className="label">Zone / Ward</label>
            <input className="input" placeholder="e.g. Ward 12"
              value={form.zone} onChange={(e) => set("zone", e.target.value)} />
          </div>
        </div>

        {/* Severity */}
        <div>
          <label className="label">
            Severity: {["","Low","Moderate","Medium","High","Critical"][form.severity]} ({form.severity}/5)
          </label>
          <input type="range" min={1} max={5} value={form.severity}
            onChange={(e) => set("severity", e.target.value)}
            className="w-full accent-sky-600" />
          <div className="flex justify-between text-xs text-slate-400 mt-1">
            <span>Low</span><span>Critical</span>
          </div>
        </div>

        {/* Location — GPS + #11 Pin-drop map */}
        <div>
          <label className="label">Location *</label>
          <div className="flex items-center gap-3 mb-3">
            <button onClick={detectLocation} disabled={locating}
              className="btn-secondary text-sm flex items-center gap-2">
              {locating
                ? <><div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />Detecting…</>
                : <>📍 Auto-detect GPS</>}
            </button>
            {checkingDup && <span className="text-xs text-slate-400 animate-pulse">Checking for nearby issues…</span>}
            {form.lat && form.lng && !checkingDup && !duplicate && (
              <span className="text-xs text-emerald-600 font-medium">✅ Location set</span>
            )}
          </div>

          {/* #11 Click-on-map to set pin */}
          <div className="rounded-xl overflow-hidden border border-slate-200 mb-3" style={{ height: 220 }}>
            <MapContainer center={mapCenter} zoom={form.lat ? 15 : 12} style={{ height: "100%", width: "100%" }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <PinDrop onPin={handlePin} />
              {form.lat && form.lng && (
                <Marker position={[parseFloat(form.lat), parseFloat(form.lng)]} />
              )}
            </MapContainer>
          </div>
          <p className="text-xs text-slate-400 mb-2">💡 Click on the map to drop a pin, or enter coordinates manually below.</p>

          <div className="grid grid-cols-2 gap-3">
            <input className="input text-sm" placeholder="Latitude" value={form.lat}
              onChange={(e) => set("lat", e.target.value)} />
            <input className="input text-sm" placeholder="Longitude" value={form.lng}
              onChange={(e) => set("lng", e.target.value)} />
          </div>
        </div>

        {/* Photos */}
        <div>
          <label className="label">Photos (up to 5)</label>
          <label className="flex items-center gap-3 p-3 border-2 border-dashed border-slate-200 rounded-xl hover:border-sky-300 cursor-pointer transition-colors">
            <span className="text-2xl">📷</span>
            <div>
              <p className="text-sm font-medium text-slate-700">Click to upload photos</p>
              <p className="text-xs text-slate-400">JPG, PNG up to 5MB each</p>
            </div>
            <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotos} />
          </label>
          {previews.length > 0 && (
            <div className="flex gap-2 mt-3 flex-wrap">
              {previews.map((src, i) => (
                <div key={i} className="relative">
                  <img src={src} className="w-20 h-20 rounded-xl object-cover border border-slate-200" loading="lazy" />
                  <button onClick={() => {
                    setPhotos((p) => p.filter((_,j) => j !== i));
                    setPreviews((p) => p.filter((_,j) => j !== i));
                  }} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">×</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button onClick={handleSubmit} disabled={loading || !!duplicate}
          className="btn-primary w-full flex items-center justify-center gap-2 mt-2 disabled:opacity-50">
          {loading
            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Submitting…</>
            : <>📤 Submit Issue</>}
        </button>
      </div>
    </div>
  );
}
