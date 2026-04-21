import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import { tsToDate, shortenAddr } from "../utils/contracts";
import {
  Activity, FileText, Shield, Users, Heart, TrendingUp,
  AlertCircle, CheckCircle, Clock, Zap
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";

export default function PatientDashboard() {
  const { user }    = useAuth();
  const { address, patientContract } = useWeb3();

  const [stats,       setStats]       = useState({ records: 0, doctors: 0, claims: 0 });
  const [iotData,     setIotData]     = useState([]);
  const [latestIoT,   setLatestIoT]   = useState(null);
  const [recentFiles, setRecentFiles] = useState([]);
  const [loading,     setLoading]     = useState(true);

  const load = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    try {
      const [filesRes, iotRes, latestRes] = await Promise.allSettled([
        api.get(`/upload/files/${address}`),
        api.get(`/iot/metrics/${address}?limit=15`),
        api.get(`/iot/latest/${address}`),
      ]);

      const files = filesRes.status === "fulfilled" ? filesRes.value.data : [];
      setRecentFiles(files.slice(0, 5));
      setStats(s => ({ ...s, records: files.length }));

      if (iotRes.status === "fulfilled") {
        const metrics = iotRes.value.data.reverse();
        setIotData(metrics.map((m, i) => ({
          name: `T-${metrics.length - i}`,
          hr: m.heartRate,
          spo2: m.oxygenLevel,
          glucose: m.glucose,
        })));
      }
      if (latestRes.status === "fulfilled") setLatestIoT(latestRes.value.data);

      if (patientContract) {
        try {
          const docs = await patientContract.getPatientDoctors(address);
          setStats(s => ({ ...s, doctors: docs.length }));
        } catch {}
      }
    } finally { setLoading(false); }
  }, [address, patientContract]);

  useEffect(() => { load(); }, [load]);

  // Simulate a new IoT reading
  const simulateIoT = async () => {
    try {
      const res = await api.post("/iot/simulate", { patientWallet: address });
      setLatestIoT(res.data.reading);
      await load();
    } catch {}
  };

  const vitals = latestIoT ? [
    { label: "Heart Rate",    value: `${latestIoT.heartRate} bpm`,   icon: Heart,     color: "text-red-400",     ok: latestIoT.heartRate >= 60 && latestIoT.heartRate <= 100 },
    { label: "Blood Pressure",value: `${latestIoT.bloodPressureSys}/${latestIoT.bloodPressureDia}`, icon: Activity, color: "text-blue-400", ok: latestIoT.bloodPressureSys <= 130 },
    { label: "SpO₂",          value: `${latestIoT.oxygenLevel}%`,    icon: TrendingUp, color: "text-emerald-400", ok: latestIoT.oxygenLevel >= 95 },
    { label: "Glucose",       value: `${latestIoT.glucose} mg/dL`,   icon: Zap,        color: "text-yellow-400",  ok: latestIoT.glucose >= 70 && latestIoT.glucose <= 140 },
    { label: "Temperature",   value: `${latestIoT.temperature}°C`,   icon: AlertCircle,color: "text-orange-400",  ok: latestIoT.temperature <= 37.5 },
  ] : [];

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="page-title">Patient Dashboard</h1>
            <p className="text-slate-400 text-sm mt-1">Welcome back, <span className="text-white font-medium">{user?.name}</span> · <span className="font-mono text-primary-400 text-xs">{shortenAddr(address)}</span></p>
          </div>
          <button id="btn-simulate-iot" onClick={simulateIoT} className="btn-secondary flex items-center gap-2 self-start">
            <Activity size={16} />Simulate IoT Reading
          </button>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Medical Records", value: stats.records,  icon: FileText, color: "text-primary-400",  bg: "bg-primary-500/10" },
            { label: "Authorized Docs", value: stats.doctors,  icon: Users,    color: "text-emerald-400",  bg: "bg-emerald-500/10" },
            { label: "Claims Filed",    value: stats.claims,   icon: Shield,   color: "text-yellow-400",   bg: "bg-yellow-500/10"  },
            { label: "Health Score",    value: "Good",         icon: Heart,    color: "text-red-400",      bg: "bg-red-500/10"     },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="stat-card">
              <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                <Icon size={20} className={color} />
              </div>
              <div className="text-2xl font-bold text-white">{loading ? "–" : value}</div>
              <div className="text-slate-400 text-xs">{label}</div>
            </div>
          ))}
        </div>

        {/* IoT vitals */}
        {latestIoT && (
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Live Vitals</h2>
              <span className="badge badge-green"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />Live</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {vitals.map(({ label, value, icon: Icon, color, ok }) => (
                <div key={label} className="metric-card hover:border-white/20 transition-colors">
                  <Icon size={22} className={color} />
                  <div className="text-white font-bold text-lg">{value}</div>
                  <div className="text-slate-500 text-xs">{label}</div>
                  {ok
                    ? <span className="badge badge-green text-[10px]">Normal</span>
                    : <span className="badge badge-red text-[10px]">Check</span>
                  }
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Heart rate chart */}
        {iotData.length > 0 && (
          <div className="glass-card p-6">
            <h2 className="section-title mb-4">Heart Rate Trend</h2>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={iotData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#475569" tick={{ fontSize: 11 }} />
                <YAxis domain={[50, 120]} stroke="#475569" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: "#1e1e4a", border: "1px solid rgba(99,102,241,0.3)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "#94a3b8" }}
                />
                <Line type="monotone" dataKey="hr" stroke="#6366f1" strokeWidth={2} dot={false} name="Heart Rate" />
                <Line type="monotone" dataKey="spo2" stroke="#10b981" strokeWidth={2} dot={false} name="SpO₂" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Recent records */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Recent Records</h2>
            <a href="/records" className="text-primary-400 hover:text-primary-300 text-sm">View all →</a>
          </div>
          {recentFiles.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <FileText size={32} className="mx-auto mb-3 opacity-40" />
              <p>No records uploaded yet.</p>
              <a href="/upload" className="text-primary-400 hover:underline text-sm">Upload your first record →</a>
            </div>
          ) : (
            <table className="data-table">
              <thead><tr>
                <th>File Name</th><th>Type</th><th>IPFS CID</th><th>Date</th>
              </tr></thead>
              <tbody>
                {recentFiles.map(f => (
                  <tr key={f._id}>
                    <td className="text-white">{f.fileName || "Unnamed"}</td>
                    <td><span className="badge badge-blue">{f.recordType}</span></td>
                    <td className="font-mono text-xs text-slate-400">{f.ipfsCID?.slice(0, 20)}…</td>
                    <td>{tsToDate(String(new Date(f.createdAt).getTime() / 1000))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Sidebar>
  );
}
