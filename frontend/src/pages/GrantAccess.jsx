import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import { shortenAddr, tsToDate } from "../utils/contracts";
import {
  Shield, ShieldCheck, ShieldOff, UserCheck, UserX,
  Search, RefreshCw, Plus
} from "lucide-react";
import toast from "react-hot-toast";

export default function GrantAccess() {
  const { user }    = useAuth();
  const { address, patientContract } = useWeb3();

  const [doctors,        setDoctors]        = useState([]);
  const [grantedDoctors, setGrantedDoctors] = useState([]);
  const [search,         setSearch]         = useState("");
  const [busy,           setBusy]           = useState({});
  const [requests,       setRequests]       = useState([]);

  const load = useCallback(async () => {
    try {
      const [doctorsRes] = await Promise.allSettled([api.get("/users/doctors")]);
      if (doctorsRes.status === "fulfilled") setDoctors(doctorsRes.value.data);

      if (patientContract && address) {
        const granted = await patientContract.getPatientDoctors(address);
        setGrantedDoctors(granted.map(a => a.toLowerCase()));
      }
    } catch {}
  }, [address, patientContract]);

  useEffect(() => { load(); }, [load]);

  const toggleAccess = async (doctorWallet, currentlyGranted) => {
    if (!patientContract) return toast.error("Connect wallet first");
    setBusy(b => ({ ...b, [doctorWallet]: true }));
    try {
      let tx;
      if (currentlyGranted) {
        tx = await patientContract.revokeAccess(doctorWallet);
        await tx.wait();
        toast.success("Access revoked");
        setGrantedDoctors(p => p.filter(a => a !== doctorWallet.toLowerCase()));
      } else {
        tx = await patientContract.grantAccess(doctorWallet);
        await tx.wait();
        toast.success("Access granted!");
        setGrantedDoctors(p => [...p, doctorWallet.toLowerCase()]);
      }
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(b => ({ ...b, [doctorWallet]: false })); }
  };

  const filtered = doctors.filter(d =>
    d.name?.toLowerCase().includes(search.toLowerCase()) ||
    d.specialization?.toLowerCase().includes(search.toLowerCase()) ||
    d.walletAddress?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="page-title">Access Control</h1>
            <p className="text-slate-400 text-sm mt-1">Control which doctors can view your medical records. Changes are instant and immutable on-chain.</p>
          </div>
          <button onClick={load} className="btn-secondary flex items-center gap-2 self-start">
            <RefreshCw size={15} />Refresh
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="stat-card">
            <ShieldCheck size={22} className="text-emerald-400" />
            <div className="text-2xl font-bold text-white">{grantedDoctors.length}</div>
            <div className="text-slate-400 text-xs">Authorized Doctors</div>
          </div>
          <div className="stat-card">
            <Shield size={22} className="text-slate-400" />
            <div className="text-2xl font-bold text-white">{doctors.length - grantedDoctors.length}</div>
            <div className="text-slate-400 text-xs">No Access</div>
          </div>
        </div>

        {/* Active grants */}
        {grantedDoctors.length > 0 && (
          <div className="glass-card p-5">
            <h2 className="section-title mb-4 flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-400" />Authorized Doctors
            </h2>
            <div className="space-y-2">
              {doctors.filter(d => grantedDoctors.includes(d.walletAddress?.toLowerCase())).map(d => (
                <div key={d._id} className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 flex items-center justify-center text-sm font-bold text-emerald-400">
                    {d.name?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-white text-sm font-medium">{d.name}</div>
                    <div className="text-slate-500 text-xs">{d.specialization} · {shortenAddr(d.walletAddress)}</div>
                  </div>
                  <span className="badge badge-green">Access Granted</span>
                  <button id={`btn-revoke-${d.walletAddress?.slice(2,8)}`}
                    onClick={() => toggleAccess(d.walletAddress, true)}
                    disabled={busy[d.walletAddress]}
                    className="btn-danger py-1.5 px-3 text-xs flex items-center gap-1">
                    {busy[d.walletAddress] ? <div className="spinner" style={{width:14,height:14}} /> : <ShieldOff size={13} />}Revoke
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All doctors */}
        <div className="glass-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <h2 className="section-title flex-1">All Registered Doctors</h2>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input className="input-field pl-8 py-2 text-sm w-52" placeholder="Search doctors..."
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <UserX size={32} className="mx-auto mb-3 opacity-40" />
              <p>No doctors found</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {filtered.map(d => {
                const hasAccess = grantedDoctors.includes(d.walletAddress?.toLowerCase());
                return (
                  <div key={d._id} className={`glass-card-hover p-4 flex flex-col gap-3 ${hasAccess ? "border-emerald-500/20" : ""}`}>
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary-600/20 flex items-center justify-center text-primary-400 font-bold text-sm flex-shrink-0">
                        {d.name?.[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-white font-semibold text-sm">{d.name}</div>
                        <div className="text-slate-400 text-xs">{d.specialization || "General"}</div>
                        {d.hospitalName && <div className="text-slate-500 text-xs">{d.hospitalName}</div>}
                        <div className="font-mono text-xs text-slate-600 mt-1">{shortenAddr(d.walletAddress)}</div>
                      </div>
                      {hasAccess && <span className="badge badge-green text-xs">Granted</span>}
                    </div>
                    <button
                      id={`btn-toggle-${d.walletAddress?.slice(2,8)}`}
                      onClick={() => toggleAccess(d.walletAddress, hasAccess)}
                      disabled={busy[d.walletAddress]}
                      className={`w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
                        hasAccess
                          ? "bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                          : "bg-primary-600/20 text-primary-400 border border-primary-500/20 hover:bg-primary-600/30"
                      }`}
                    >
                      {busy[d.walletAddress]
                        ? <div className="spinner" style={{width:14,height:14}} />
                        : hasAccess ? <><UserX size={14} />Revoke Access</> : <><UserCheck size={14} />Grant Access</>
                      }
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  );
}
