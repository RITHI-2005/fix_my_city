import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import L from "leaflet";
import { issueAPI } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { friendlyError } from "../../utils/errors";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CAT_ICONS = { pothole:"🕳️", streetlight:"💡", garbage:"🗑️", water_leakage:"💧", fallen_tree:"🌳", illegal_construction:"🏚️", other:"📌" };
const ROLE_COLORS = { admin:"bg-purple-100 text-purple-700", worker:"bg-sky-100 text-sky-700", citizen:"bg-slate-100 text-slate-600" };

const ACTION_ICONS = {
  created:"📋", assigned:"👷", reassigned:"🔄", status_changed:"🔧",
  commented:"💬", photo_uploaded:"📷", deleted:"🗑️",
};

function getSlaStatus(issue) {
  if (!issue.slaDeadline || ["resolved","rejected"].includes(issue.status)) return null;
  const diff = new Date(issue.slaDeadline) - Date.now();
  if (diff < 0)          return { label:"SLA Overdue", cls:"bg-red-100 text-red-700 border-red-200" };
  if (diff < 6*3600000)  return { label:`SLA Critical — ${Math.floor(diff/3600000)}h left`, cls:"bg-orange-100 text-orange-700 border-orange-200" };
  if (diff < 24*3600000) return { label:`SLA Warning — ${Math.floor(diff/3600000)}h left`, cls:"bg-amber-100 text-amber-700 border-amber-200" };
  return { label:"SLA On Track", cls:"bg-emerald-100 text-emerald-700 border-emerald-200" };
}

export default function IssueDetail() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { user }   = useAuth();
  const { socket } = useSocket();

  const [issue,    setIssue]    = useState(null);
  const [comments, setComments] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [comment,  setComment]  = useState("");
  const [posting,  setPosting]  = useState(false);
  const [rating,   setRating]   = useState(0);
  const [ratingNote, setRatingNote] = useState("");
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState("comments"); // comments | timeline

  useEffect(() => {
    issueAPI.getById(id)
      .then((r) => {
        setIssue(r.data);
        setComments(r.data.comments || []);
        setAuditLog(r.data.auditLogs || []);
        if (r.data.satisfactionRating) setRatingSubmitted(true);
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!socket) return;
    const onComment = ({ issueId, comment: c }) => {
      if (issueId === id) setComments((prev) => [...prev, c]);
    };
    socket.on("issue:comment", onComment);
    return () => socket.off("issue:comment", onComment);
  }, [socket, id]);

  const submitComment = async () => {
    if (!comment.trim()) return;
    setPosting(true);
    try {
      const { data } = await issueAPI.addComment(id, comment);
      setComments((prev) => [...prev, data]);
      setComment("");
    } catch (err) {
      alert(friendlyError(err));
    } finally { setPosting(false); }
  };

  const submitRating = async () => {
    if (!rating) return;
    try {
      await issueAPI.rateIssue(id, { rating, note: ratingNote });
      setRatingSubmitted(true);
    } catch (err) {
      alert(friendlyError(err));
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!issue) return (
    <div className="text-center py-16">
      <p className="text-slate-500">Issue not found</p>
      <button onClick={() => navigate(-1)} className="btn-secondary mt-4">Go Back</button>
    </div>
  );

  const sla        = getSlaStatus(issue);
  const [lng, lat] = issue.location?.coordinates || [];
  const isOwner    = user?._id === issue.reportedBy?._id ||
                     (typeof issue.reportedBy === "object" && user?._id === issue.reportedBy?._id);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 fade-in">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 text-sm">
        ← Back
      </button>

      <div className="card overflow-hidden mb-5">
        {/* Photos */}
        {issue.photos?.length > 0 && (
          <div className="flex gap-1 overflow-x-auto max-h-56">
            {issue.photos.map((src, i) => (
              <img key={i} src={src} loading="lazy" className="h-52 object-cover flex-shrink-0 first:flex-1" />
            ))}
          </div>
        )}

        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{CAT_ICONS[issue.category]}</span>
              <h1 className="font-display text-2xl text-slate-800">{issue.title}</h1>
            </div>
            <span className={`status-${issue.status} text-sm font-medium px-3 py-1.5 rounded-full whitespace-nowrap`}>
              {issue.status.replace("_"," ")}
            </span>
          </div>

          {/* #14 SLA badge */}
          {sla && (
            <div className={`text-xs px-3 py-1.5 rounded-lg border font-medium inline-flex items-center gap-1.5 mb-3 ${sla.cls}`}>
              ⏱ {sla.label}
            </div>
          )}

          <p className="text-slate-600 text-sm leading-relaxed mb-5">{issue.description}</p>
          {issue.otherType && (
            <p className="text-xs text-slate-500 mb-3 bg-slate-50 rounded-lg px-3 py-2">
              <strong>Issue type:</strong> {issue.otherType}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              ["📍 Address",  issue.address],
              ["🏷️ Category", issue.category.replace("_"," ")],
              ["⚡ Severity",  `${issue.severity}/5`],
              ["🎯 Priority",  issue.priority],
              ["👍 Upvotes",   issue.upvoteCount],
              ["📅 Reported",  new Date(issue.createdAt).toLocaleDateString()],
            ].map(([label, val]) => (
              <div key={label} className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-0.5">{label}</p>
                <p className="text-sm font-semibold text-slate-700 capitalize">{val}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Reported by</span>
              <span className="font-medium text-slate-700">{issue.reportedBy?.name}</span>
            </div>
            {issue.assignedTo && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Assigned to</span>
                <span className="font-medium text-slate-700">👷 {issue.assignedTo.name}</span>
              </div>
            )}
            {issue.remarks && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 mt-2">
                <p className="text-xs text-emerald-600 font-semibold mb-1">Resolution Note</p>
                <p className="text-sm text-emerald-800">{issue.remarks}</p>
              </div>
            )}
            {issue.resolutionPhoto && (
              <div className="mt-2">
                <p className="text-xs text-slate-400 mb-1">Proof of Resolution</p>
                <img src={issue.resolutionPhoto} loading="lazy" className="rounded-xl w-full max-h-48 object-cover" />
              </div>
            )}
          </div>

          {/* #10 Mini map on issue detail */}
          {lat && lng && (
            <div className="mt-4 rounded-xl overflow-hidden border border-slate-200" style={{ height: 160 }}>
              <MapContainer center={[lat, lng]} zoom={15} style={{ height:"100%", width:"100%" }} zoomControl={false}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Marker position={[lat, lng]} />
              </MapContainer>
            </div>
          )}
          {lat && lng && (
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
              target="_blank" rel="noopener noreferrer"
              className="mt-2 flex items-center gap-2 text-xs text-blue-600 hover:underline">
              🗺️ Open in Google Maps →
            </a>
          )}

          {user?.role === "worker" && !["resolved","rejected"].includes(issue.status) && (
            <button onClick={() => navigate(`/worker/update/${issue._id}`)} className="btn-primary w-full mt-5">
              Update Status
            </button>
          )}
        </div>
      </div>

      {/* #15 Satisfaction rating for resolved issues (citizen only) */}
      {issue.status === "resolved" && user?.role === "citizen" && (
        <div className="card p-5 mb-5">
          <h3 className="font-semibold text-slate-700 mb-3">⭐ Rate this Resolution</h3>
          {ratingSubmitted ? (
            <div className="text-center py-3">
              <p className="text-2xl mb-1">🙏</p>
              <p className="text-sm text-emerald-600 font-medium">Thank you for your feedback!</p>
            </div>
          ) : (
            <>
              <div className="flex gap-2 mb-3">
                {[1,2,3,4,5].map((s) => (
                  <button key={s} onClick={() => setRating(s)}
                    className={`text-2xl transition-transform hover:scale-110 ${s <= rating ? "text-amber-400" : "text-slate-200"}`}>
                    ★
                  </button>
                ))}
                {rating > 0 && (
                  <span className="text-sm text-slate-500 self-center ml-1">
                    {["","Poor","Fair","Good","Very Good","Excellent"][rating]}
                  </span>
                )}
              </div>
              <textarea className="input resize-none text-sm" rows={2}
                placeholder="Optional: any comments on how the issue was handled?"
                value={ratingNote} onChange={(e) => setRatingNote(e.target.value)} />
              <button onClick={submitRating} disabled={!rating}
                className="btn-primary w-full mt-3 text-sm disabled:opacity-50">
                Submit Rating
              </button>
            </>
          )}
        </div>
      )}

      {/* Comments + Audit Log tabs */}
      <div className="card overflow-hidden">
        <div className="flex border-b border-slate-100">
          {[
            { id:"comments", label:`💬 Comments (${comments.length})` },
            { id:"timeline", label:`📋 Activity Log (${auditLog.length})` },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors
                ${activeTab === tab.id ? "border-b-2 border-sky-600 text-sky-700" : "text-slate-500 hover:text-slate-700"}`}>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {/* Comments tab */}
          {activeTab === "comments" && (
            <>
              {comments.length === 0 ? (
                <p className="text-sm text-slate-400 mb-4">No comments yet.</p>
              ) : (
                <div className="space-y-3 mb-5">
                  {comments.map((c) => (
                    <div key={c._id} className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold text-xs flex-shrink-0">
                        {c.author?.name?.[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-slate-700">{c.author?.name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[c.author?.role] || ""}`}>
                            {c.author?.role}
                          </span>
                          <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2">{c.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-3">
                <textarea className="input resize-none flex-1 text-sm" rows={2}
                  placeholder="Add a comment…" value={comment}
                  onChange={(e) => setComment(e.target.value)} maxLength={1000} />
                <button onClick={submitComment} disabled={posting || !comment.trim()}
                  className="btn-primary text-sm px-4 self-end disabled:opacity-50">
                  {posting ? "…" : "Post"}
                </button>
              </div>
            </>
          )}

          {/* Audit log timeline */}
          {activeTab === "timeline" && (
            <div className="space-y-3">
              {auditLog.length === 0 ? (
                <p className="text-sm text-slate-400">No activity recorded.</p>
              ) : (
                auditLog.map((log, i) => (
                  <div key={log._id || i} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm flex-shrink-0">
                        {ACTION_ICONS[log.action] || "📌"}
                      </div>
                      {i < auditLog.length - 1 && <div className="w-0.5 bg-slate-100 flex-1 mt-1" />}
                    </div>
                    <div className="flex-1 pb-3">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-medium text-slate-700">{log.actorName || log.actor?.name}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${ROLE_COLORS[log.actorRole || log.actor?.role] || ""}`}>
                          {log.actorRole || log.actor?.role}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 capitalize">
                        {log.action.replace("_"," ")}
                        {log.from && log.to && <span className="text-slate-400"> · {log.from} → {log.to}</span>}
                      </p>
                      {log.remarks && <p className="text-xs text-slate-400 mt-0.5 italic">"{log.remarks}"</p>}
                      <p className="text-xs text-slate-300 mt-0.5">{new Date(log.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
