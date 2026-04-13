import { useEffect, useState } from "react";
import { issueAPI } from "../../services/api";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
} from "recharts";

const STATUS_COLORS = { pending:"#EF4444", assigned:"#F59E0B", in_progress:"#3B82F6", resolved:"#10B981", rejected:"#6B7280" };
const CAT_COLORS    = ["#0EA5E9","#8B5CF6","#F59E0B","#10B981","#EF4444","#EC4899","#64748B"];

// #17 Export helpers
function exportCSV(data, filename) {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const rows    = data.map((row) => headers.map((h) => `"${row[h] ?? ""}"`).join(","));
  const csv     = [headers.join(","), ...rows].join("\n");
  const blob    = new Blob([csv], { type: "text/csv" });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement("a");
  a.href = url; a.download = `${filename}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function exportJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = `${filename}.json`; a.click();
  URL.revokeObjectURL(url);
}

export default function AdminAnalytics() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    issueAPI.getAnalytics()
      .then((r) => setData(r.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!data) return null;

  const pieData = data.statusCounts.map((s) => ({ name: s._id, value: s.count }));
  const barData = data.categoryCounts.map((c) => ({ name: c._id.replace("_"," "), count: c.count }));

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      // Get all issues for export
      const { data: issData } = await issueAPI.getAll({ limit: 1000 });
      const rows = issData.issues.map((i) => ({
        ID:          i._id,
        Title:       i.title,
        Category:    i.category,
        Status:      i.status,
        Priority:    i.priority,
        Severity:    i.severity,
        Address:     i.address,
        Zone:        i.zone || "",
        Upvotes:     i.upvoteCount,
        ReportedBy:  i.reportedBy?.name || "",
        AssignedTo:  i.assignedTo?.name || "",
        ReportedOn:  new Date(i.createdAt).toLocaleDateString(),
        ResolvedOn:  i.resolvedAt ? new Date(i.resolvedAt).toLocaleDateString() : "",
        Remarks:     i.remarks || "",
        Rating:      i.satisfactionRating || "",
      }));
      exportCSV(rows, `fixmycity_issues_${new Date().toISOString().slice(0,10)}`);
    } finally { setExporting(false); }
  };

  const handleExportSummary = () => {
    const summary = {
      exported:         new Date().toISOString(),
      totalIssues:      data.totalIssues,
      totalResolved:    data.totalResolved,
      resolutionRate:   `${data.resolutionRate}%`,
      avgResolutionDays: data.avgResolutionDays,
      byStatus:         Object.fromEntries(data.statusCounts.map((s) => [s._id, s.count])),
      byCategory:       Object.fromEntries(data.categoryCounts.map((c) => [c._id, c.count])),
      workerPerformance: data.workerPerformance,
      zoneBreakdown:    data.zoneCounts,
    };
    exportJSON(summary, `fixmycity_summary_${new Date().toISOString().slice(0,10)}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-800">Analytics</h1>
          <p className="text-slate-500 text-sm mt-1">Platform performance overview</p>
        </div>
        {/* #17 Export buttons */}
        <div className="flex gap-2">
          <button onClick={handleExportCSV} disabled={exporting}
            className="btn-secondary text-sm flex items-center gap-2">
            {exporting ? <div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" /> : "📊"}
            Export CSV
          </button>
          <button onClick={handleExportSummary} className="btn-secondary text-sm">
            📋 Export Summary
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label:"Total Issues",    value:data.totalIssues,         icon:"🚨" },
          { label:"Resolved",        value:data.totalResolved,       icon:"✅" },
          { label:"Resolution Rate", value:`${data.resolutionRate}%`, icon:"📊" },
          { label:"Avg Resolution",  value:`${data.avgResolutionDays}d`, icon:"⏱️" },
        ].map((k) => (
          <div key={k.label} className="card p-4 text-center">
            <div className="text-3xl mb-1">{k.icon}</div>
            <p className="text-2xl font-bold text-slate-800">{k.value}</p>
            <p className="text-xs text-slate-500">{k.label}</p>
          </div>
        ))}
      </div>

      {/* 14-day trend */}
      <div className="card p-6">
        <h2 className="font-semibold text-slate-700 mb-4">Issues Reported — Last 14 Days</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data.recentTrend}>
            <XAxis dataKey="_id" tick={{ fontSize:11 }} tickFormatter={(v) => v.slice(5)} />
            <YAxis tick={{ fontSize:11 }} />
            <Tooltip />
            <Line type="monotone" dataKey="count" stroke="#0EA5E9" strokeWidth={2} dot={{ r:4 }} name="Issues" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Status + Category */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="font-semibold text-slate-700 mb-4">Issues by Status</h2>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" outerRadius={90} dataKey="value"
                label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}>
                {pieData.map((entry) => <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#94A3B8"} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-slate-700 mb-4">Issues by Category</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={barData} layout="vertical">
              <XAxis type="number" tick={{ fontSize:11 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize:10 }} width={110} />
              <Tooltip />
              <Bar dataKey="count" radius={[0,4,4,0]}>
                {barData.map((_,i) => <Cell key={i} fill={CAT_COLORS[i % CAT_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Zone breakdown */}
      {data.zoneCounts?.length > 0 && (
        <div className="card p-6">
          <h2 className="font-semibold text-slate-700 mb-4">📍 Issues by Zone / Ward</h2>
          <div className="space-y-3">
            {data.zoneCounts.map((z) => (
              <div key={z._id} className="flex items-center gap-4">
                <span className="text-sm text-slate-600 w-20 font-medium">{z._id || "Unknown"}</span>
                <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full transition-all"
                    style={{ width: `${(z.count / data.totalIssues) * 100}%` }} />
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 w-32">
                  <span>{z.count} total</span>
                  <span className="text-emerald-600">{z.resolved} ✓</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* #20 Worker Performance */}
      {data.workerPerformance?.length > 0 && (
        <div className="card p-6">
          <h2 className="font-semibold text-slate-700 mb-4">👷 Worker Performance</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100">
                <tr>
                  {["Rank","Worker","Assigned","Resolved","Rate","Avg Days"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold text-slate-500 pb-3 pr-4 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.workerPerformance.map((w, i) => (
                  <tr key={w._id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <span className={`font-bold ${i===0?"text-amber-500":i===1?"text-slate-400":i===2?"text-amber-700":"text-slate-300"}`}>
                        {i===0?"🥇":i===1?"🥈":i===2?"🥉":`#${i+1}`}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-700">{w.name}</td>
                    <td className="py-3 pr-4 text-slate-600">{w.total}</td>
                    <td className="py-3 pr-4 text-emerald-600 font-medium">{w.resolved}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-slate-100 rounded-full h-1.5">
                          <div className="bg-emerald-500 h-1.5 rounded-full"
                            style={{ width:`${w.total?(w.resolved/w.total*100):0}%` }} />
                        </div>
                        <span className="text-xs text-slate-500">{w.total?(w.resolved/w.total*100).toFixed(0):0}%</span>
                      </div>
                    </td>
                    <td className="py-3 text-slate-600">{w.avgResolutionDays ?? "—"}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
