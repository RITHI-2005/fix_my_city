import { useNavigate } from "react-router-dom";

const CAT_ICONS = {
  pothole:"🕳️", streetlight:"💡", garbage:"🗑️",
  water_leakage:"💧", fallen_tree:"🌳",
  illegal_construction:"🏚️", other:"📌",
};

const SEV_COLORS = ["","bg-green-100 text-green-700","bg-lime-100 text-lime-700",
  "bg-yellow-100 text-yellow-700","bg-orange-100 text-orange-700","bg-red-100 text-red-700"];

// #14 SLA status helper
function getSlaStatus(issue) {
  if (!issue.slaDeadline || ["resolved","rejected"].includes(issue.status)) return null;
  const diff = new Date(issue.slaDeadline) - Date.now();
  if (diff < 0)           return { label:"SLA Overdue", cls:"bg-red-500 text-white" };
  if (diff < 6*3600000)   return { label:"SLA Critical", cls:"bg-orange-500 text-white" };
  if (diff < 24*3600000)  return { label:"SLA Warning", cls:"bg-amber-400 text-white" };
  return null; // ok — don't show badge if all good
}

export default function IssueCard({ issue, onUpvote, basePath = "/citizen", onAssign }) {
  const navigate = useNavigate();
  const sla      = getSlaStatus(issue);

  return (
    <div className="card overflow-hidden hover:shadow-md transition-shadow cursor-pointer fade-in"
      onClick={() => navigate(`${basePath}/issue/${issue._id}`)}>

      {/* Photo */}
      {issue.photos?.[0] ? (
        <div className="relative">
          <img src={issue.photos[0]} loading="lazy"
            className="w-full h-36 object-cover" />
          {/* #14 SLA badge on photo */}
          {sla && (
            <span className={`absolute top-2 right-2 text-xs px-2 py-0.5 rounded-full font-semibold ${sla.cls}`}>
              ⏱ {sla.label}
            </span>
          )}
        </div>
      ) : (
        <div className="relative w-full h-20 bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center text-4xl">
          {CAT_ICONS[issue.category]}
          {sla && (
            <span className={`absolute top-2 right-2 text-xs px-2 py-0.5 rounded-full font-semibold ${sla.cls}`}>
              ⏱ {sla.label}
            </span>
          )}
        </div>
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-slate-800 text-sm line-clamp-1 flex-1">{issue.title}</h3>
          <span className={`status-${issue.status} text-xs px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0`}>
            {issue.status.replace("_"," ")}
          </span>
        </div>

        <p className="text-xs text-slate-500 mb-1 line-clamp-1">📍 {issue.address}</p>
        <p className="text-xs text-slate-400 line-clamp-2 mb-3">{issue.description}</p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SEV_COLORS[issue.severity] || ""}`}>
              ⚡ {issue.severity}/5
            </span>
            <span className="text-xs text-slate-400">📅 {new Date(issue.createdAt).toLocaleDateString()}</span>
          </div>

          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {onUpvote && (
              <button onClick={() => onUpvote(issue._id)}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-sky-600 transition-colors px-2 py-1 rounded-lg hover:bg-sky-50">
                👍 {issue.upvoteCount}
              </button>
            )}
            {onAssign && (
              <button onClick={() => onAssign(issue)}
                className="text-xs px-2.5 py-1 bg-sky-50 text-sky-700 rounded-lg hover:bg-sky-100 font-medium">
                {issue.assignedTo ? "Re-assign" : "Assign"}
              </button>
            )}
          </div>
        </div>

        {issue.assignedTo && (
          <p className="text-xs text-slate-400 mt-2 pt-2 border-t border-slate-50">
            👷 {issue.assignedTo.name}
          </p>
        )}

        {/* Satisfaction rating if resolved */}
        {issue.satisfactionRating && (
          <div className="mt-2 pt-2 border-t border-slate-50 flex items-center gap-1">
            {[1,2,3,4,5].map((s) => (
              <span key={s} className={`text-xs ${s <= issue.satisfactionRating ? "text-amber-400" : "text-slate-200"}`}>★</span>
            ))}
            <span className="text-xs text-slate-400 ml-1">Citizen rating</span>
          </div>
        )}
      </div>
    </div>
  );
}
