import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, AreaChart, Area
} from "recharts";
import { Activity, Heart, Zap, TrendingUp, Thermometer, Footprints, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";

export default function IoTMonitor() {
  const { user }    = useAuth();
  const { address } = useWeb3();

  const [metrics,   setMetrics]   = useState([]);
  const [latest,    setLatest]    = useState(null);
  const [patientWal,setPatientWal]= useState("");
  const [loading,   setLoading]   = useState(true);
  const [simulating,setSimulating]= useState(false);

  const isDoctor  = user?.role === "doctor";
  const targetWal = isDoctor ? patientWal : address;

  const load = useCallback(async (wal) => {
    if (!wal) return;
    setLoading(true);
    try {
      const [metricsRes, latestRes] = await Promise.all([
        api.get(`/iot/metrics/${wal}?limit=20`),
        api.get(`/iot/latest/${wal}`),
      ]);
      setMetrics(metricsRes.data.reverse());
      setLatest(latestRes.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!isDoctor && address) load(address);
  }, [address, isDoctor, load]);

  const simulate = async () => {
    if (!targetWal) return toast.error((isDoctor ? "Enter patient wallet" : "Connect wallet"));
    setSimulating(true);
    try {
      const res = await api.post("/iot/simulate", { patientWallet: targetWal });
      setLatest(res.data.reading);
      toast.success("New IoT reading generated");
      load(targetWal);
    } catch (err) {
      toast.error("Simulation failed");
    } finally { setSimulating(false); }
  };

  const chartData = metrics.map((m, i) => ({
    t: `T${i + 1}`,
    heartRate: m.heartRate,
    spo2: m.oxygenLevel,
    glucose: m.glucose,
    bpSys: m.bloodPressureSys,
    bpDia: m.bloodPressureDia,
    temp: m.temperature,
  }));

  const vitalCards = latest ? [
    { label:"Heart Rate",    icon:Heart,        value:`${latest.heartRate} bpm`,  color:"red",      ok: latest.heartRate>=60&&latest.heartRate<=100 },
    { label:"SpO₂",          icon:TrendingUp,   value:`${latest.oxygenLevel}%`,   color:"emerald",  ok: latest.oxygenLevel>=95 },
    { label:"Blood Pressure",icon:Activity,     value:`${latest.bloodPressureSys}/${latest.bloodPressureDia} mmHg`, color:"blue", ok:latest.bloodPressureSys<=130 },
    { label:"Glucose",       icon:Zap,          value:`${latest.glucose} mg/dL`,  color:"yellow",   ok: latest.glucose>=70&&latest.glucose<=140 },
    { label:"Temperature",   icon:Thermometer,  value:`${latest.temperature}°C`,  color:"orange",   ok: latest.temperature<=37.5 },
    { label:"Steps Today",   icon:Footprints,   value:`${latest.stepCount || 0}`, color:"purple",   ok: true },
  ] : [];

  const colorMap = { red:"text-red-400 bg-red-500/10", emerald:"text-emerald-400 bg-emerald-500/10", blue:"text-blue-400 bg-blue-500/10", yellow:"text-yellow-400 bg-yellow-500/10", orange:"text-orange-400 bg-orange-500/10", purple:"text-purple-400 bg-purple-500/10" };

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="page-title">IoT Health Monitor</h1>
            <p className="text-slate-400 text-sm mt-1">Real-time simulated health metrics from connected IoT devices.</p>
          </div>
          <div className="flex gap-3">
            <button id="btn-refresh-iot" onClick={() => load(targetWal)} className="btn-secondary flex items-center gap-2"><RefreshCw size={15} />Refresh</button>
            <button id="btn-simulate-iot" onClick={simulate} disabled={simulating} className="btn-primary flex items-center gap-2">
              {simulating ? <div className="spinner" /> : <Activity size={16} />}Generate Reading
            </button>
          </div>
        </div>

        {/* Doctor patient input */}
        {isDoctor && (
          <div className="glass-card p-4 flex gap-3">
            <input id="input-patient-iot" className="input-field font-mono flex-1" placeholder="Patient wallet address (0x...)"
              value={patientWal} onChange={e => setPatientWal(e.target.value)} />
            <button id="btn-load-iot" onClick={() => load(patientWal)} className="btn-primary flex items-center gap-2"><Activity size={16} />Load</button>
          </div>
        )}

        {/* Vitals grid */}
        {latest && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {vitalCards.map(({ label, icon: Icon, value, color, ok }) => {
              const [textColor, bgColor] = colorMap[color].split(" ");
              return (
                <div key={label} className="glass-card-hover p-4 flex flex-col items-center gap-2 text-center">
                  <div className={`w-10 h-10 rounded-xl ${bgColor} flex items-center justify-center`}>
                    <Icon size={20} className={textColor} />
                  </div>
                  <div className="text-white font-bold text-base leading-tight">{value}</div>
                  <div className="text-slate-500 text-xs">{label}</div>
                  <span className={`badge text-[10px] ${ok ? "badge-green" : "badge-red"}`}>{ok?"Normal":"Alert"}</span>
                </div>
              );
            })}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-16"><div className="spinner" style={{width:36,height:36}} /></div>
        )}

        {!loading && chartData.length > 0 && (
          <>
            {/* Heart rate + SpO2 chart */}
            <div className="glass-card p-6">
              <h2 className="section-title mb-4">Heart Rate & SpO₂ Trend</h2>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="hrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="spo2Grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="t" stroke="#475569" tick={{fontSize:11}} />
                  <YAxis stroke="#475569" tick={{fontSize:11}} />
                  <Tooltip contentStyle={{ background:"#1e1e4a", border:"1px solid rgba(99,102,241,0.3)", borderRadius:8, fontSize:12 }} />
                  <Area type="monotone" dataKey="heartRate" name="Heart Rate (bpm)" stroke="#ef4444" fill="url(#hrGrad)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="spo2"      name="SpO₂ (%)"         stroke="#10b981" fill="url(#spo2Grad)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Blood pressure + Glucose */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="glass-card p-6">
                <h2 className="section-title mb-4">Blood Pressure</h2>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="t" stroke="#475569" tick={{fontSize:10}} />
                    <YAxis stroke="#475569" tick={{fontSize:10}} domain={[60,160]} />
                    <Tooltip contentStyle={{ background:"#1e1e4a", border:"1px solid rgba(99,102,241,0.3)", borderRadius:8, fontSize:12 }} />
                    <Line type="monotone" dataKey="bpSys" name="Systolic"  stroke="#6366f1" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="bpDia" name="Diastolic" stroke="#a78bfa" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="glass-card p-6">
                <h2 className="section-title mb-4">Blood Glucose (mg/dL)</h2>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="glucGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#eab308" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#eab308" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="t" stroke="#475569" tick={{fontSize:10}} />
                    <YAxis stroke="#475569" tick={{fontSize:10}} />
                    <Tooltip contentStyle={{ background:"#1e1e4a", border:"1px solid rgba(99,102,241,0.3)", borderRadius:8, fontSize:12 }} />
                    <Area type="monotone" dataKey="glucose" name="Glucose" stroke="#eab308" fill="url(#glucGrad)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Data table */}
            <div className="glass-card p-6">
              <h2 className="section-title mb-4">Recent Readings</h2>
              <div className="overflow-x-auto">
                <table className="data-table min-w-full">
                  <thead><tr>
                    <th>Time</th><th>HR (bpm)</th><th>BP (sys/dia)</th><th>SpO₂ %</th><th>Glucose</th><th>Temp °C</th>
                  </tr></thead>
                  <tbody>
                    {[...metrics].reverse().slice(0,10).map((m, i) => (
                      <tr key={i}>
                        <td className="text-xs">{new Date(m.timestamp).toLocaleTimeString()}</td>
                        <td className={m.heartRate<60||m.heartRate>100?"text-red-400":"text-emerald-400"}>{m.heartRate}</td>
                        <td>{m.bloodPressureSys}/{m.bloodPressureDia}</td>
                        <td className={m.oxygenLevel<95?"text-red-400":"text-emerald-400"}>{m.oxygenLevel}</td>
                        <td className={m.glucose<70||m.glucose>140?"text-yellow-400":""}>{m.glucose}</td>
                        <td className={m.temperature>37.5?"text-orange-400":""}>{m.temperature}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {!loading && chartData.length === 0 && (
          <div className="glass-card p-12 text-center">
            <Activity size={48} className="mx-auto mb-4 text-slate-600" />
            <h3 className="text-white font-semibold mb-2">No IoT Data Yet</h3>
            <p className="text-slate-500 text-sm mb-4">Generate a simulated reading to see your health metrics.</p>
            <button id="btn-first-simulate" onClick={simulate} className="btn-primary inline-flex items-center gap-2">
              <Activity size={16} />Generate First Reading
            </button>
          </div>
        )}
      </div>
    </Sidebar>
  );
}
