import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { BarChart2, Search, RefreshCw, Shield, Upload, LogIn, UserPlus, FileText } from "lucide-react";

const ACTION_ICONS = {
  USER_LOGIN:       LogIn,
  USER_REGISTERED:  UserPlus,
  FILE_UPLOADED:    Upload,
  DEFAULT:          Shield,
};

const ACTION_COLORS = {
  USER_LOGIN:       "badge-blue",
  USER_REGISTERED:  "badge-green",
  FILE_UPLOADED:    "badge-yellow",
  DEFAULT:          "badge-gray",
};

export default function AuditLog() {
  const { user }    = useAuth();
  const [logs,      setLogs]      = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");
  const [page,      setPage]      = useState(1);
  const PER_PAGE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/audit?limit=100");
      setLogs(res.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = logs.filter(l =>
    l.action?.toLowerCase().includes(search.toLowerCase()) ||
    l.performedBy?.toLowerCase().includes(search.toLowerCase()) ||
    l.targetUser?.toLowerCase().includes(search.toLowerCase())
  );

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages = Math.ceil(filtered.length / PER_PAGE);

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="page-title">Audit Trail</h1>
            <p className="text-slate-400 text-sm mt-1">Complete activity log for your account and authorized actions.</p>
          </div>
          <button onClick={load} className="btn-secondary flex items-center gap-2"><RefreshCw size={15} />Refresh</button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label:"Total Events", value: logs.length,                  color:"text-primary-400" },
            { label:"Logins",       value: logs.filter(l=>l.action==="USER_LOGIN").length,     color:"text-blue-400" },
            { label:"Uploads",      value: logs.filter(l=>l.action==="FILE_UPLOADED").length,  color:"text-yellow-400" },
            { label:"Registrations",value: logs.filter(l=>l.action==="USER_REGISTERED").length,color:"text-emerald-400" },
          ].map(({ label, value, color }) => (
            <div key={label} className="stat-card">
              <BarChart2 size={20} className={color} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-slate-400 text-xs">{label}</div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input id="input-audit-search" className="input-field pl-9"
            placeholder="Search by action, wallet address..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>

        {/* Log table */}
        <div className="glass-card p-5">
          {loading ? (
            <div className="flex justify-center py-10"><div className="spinner" style={{width:32,height:32}} /></div>
          ) : paginated.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              <BarChart2 size={32} className="mx-auto mb-3 opacity-40" />
              <p>No audit logs found.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="data-table min-w-full">
                  <thead><tr>
                    <th>Action</th><th>Performed By</th><th>Target</th><th>Details</th><th>Timestamp</th>
                  </tr></thead>
                  <tbody>
                    {paginated.map(log => {
                      const Icon = ACTION_ICONS[log.action] || ACTION_ICONS.DEFAULT;
                      const badgeClass = ACTION_COLORS[log.action] || ACTION_COLORS.DEFAULT;
                      return (
                        <tr key={log._id}>
                          <td>
                            <span className={`badge ${badgeClass} flex items-center gap-1 w-fit`}>
                              <Icon size={11} />{log.action?.replace(/_/g," ")}
                            </span>
                          </td>
                          <td className="font-mono text-xs text-slate-400">{log.performedBy?.slice(0,10)}…</td>
                          <td className="font-mono text-xs text-slate-600">{log.targetUser ? `${log.targetUser?.slice(0,10)}…` : "–"}</td>
                          <td className="text-xs text-slate-400 max-w-48 truncate">
                            {log.details ? JSON.stringify(log.details).slice(0,60) : "–"}
                          </td>
                          <td className="text-xs text-slate-500 whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t border-white/10">
                  <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}
                    className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">← Prev</button>
                  <span className="text-slate-400 text-sm">{page} / {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page===totalPages}
                    className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">Next →</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Sidebar>
  );
}
