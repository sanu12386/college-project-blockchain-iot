import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import { shortenAddr, tsToFull } from "../utils/contracts";
import { Users, FileText, PlusCircle, Activity, Search } from "lucide-react";
import toast from "react-hot-toast";

export default function DoctorDashboard() {
  const { user }    = useAuth();
  const { address, patientContract, prescContract } = useWeb3();

  const [patients,       setPatients]       = useState([]);
  const [selectedPatient,setSelectedPatient]= useState(null);
  const [records,        setRecords]        = useState([]);
  const [prescForm,      setPrescForm]      = useState({ medicine:"", dosage:"", duration:"", notes:"" });
  const [diagForm,       setDiagForm]       = useState({ condition:"", severity:"Mild", description:"" });
  const [tab,            setTab]            = useState("records"); // records | prescribe | diagnose
  const [busy,           setBusy]           = useState(false);
  const [search,         setSearch]         = useState("");

  const loadPatients = useCallback(async () => {
    try {
      const res = await api.get("/users/patients");
      // Filter only patients who have granted access
      if (patientContract && address) {
        const filtered = [];
        for (const p of res.data) {
          try {
            const hasAccess = await patientContract.checkAccess(p.walletAddress, address);
            if (hasAccess) filtered.push(p);
          } catch {}
        }
        setPatients(filtered);
      } else {
        setPatients(res.data);
      }
    } catch (err) { toast.error("Failed to load patients"); }
  }, [address, patientContract]);

  useEffect(() => { loadPatients(); }, [loadPatients]);

  const selectPatient = async (patient) => {
    setSelectedPatient(patient);
    setTab("records");
    try {
      const res = await api.get(`/upload/files/${patient.walletAddress}`);
      setRecords(res.data);
    } catch {}
  };

  const addPrescription = async (e) => {
    e.preventDefault();
    if (!selectedPatient || !prescContract) return;
    setBusy(true);
    try {
      const tx = await prescContract.addPrescription(
        selectedPatient.walletAddress,
        prescForm.medicine, prescForm.dosage, prescForm.duration, prescForm.notes, ""
      );
      await tx.wait();
      toast.success("Prescription added on blockchain!");
      setPrescForm({ medicine:"", dosage:"", duration:"", notes:"" });
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(false); }
  };

  const addDiagnosis = async (e) => {
    e.preventDefault();
    if (!selectedPatient || !prescContract) return;
    setBusy(true);
    try {
      const tx = await prescContract.addDiagnosis(
        selectedPatient.walletAddress,
        diagForm.condition, diagForm.severity, diagForm.description, ""
      );
      await tx.wait();
      toast.success("Diagnosis recorded on blockchain!");
      setDiagForm({ condition:"", severity:"Mild", description:"" });
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(false); }
  };

  const filtered = patients.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.walletAddress?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="page-title">Doctor Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">Dr. <span className="text-white font-medium">{user?.name}</span> — {user?.specialization || "General"}</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Accessible Patients", value: patients.length, icon: Users    },
            { label: "Records Reviewed",    value: records.length,  icon: FileText },
            { label: "On-chain Actions",    value: "–",             icon: Activity },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="stat-card">
              <Icon size={20} className="text-emerald-400" />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-slate-400 text-xs">{label}</div>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Patient list */}
          <div className="glass-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="section-title flex-1">My Patients</h2>
              <span className="badge badge-green">{patients.length}</span>
            </div>
            <div className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input className="input-field pl-8 text-sm py-2" placeholder="Search patients..."
                value={search} onChange={e=>setSearch(e.target.value)} />
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {filtered.length === 0 && <p className="text-slate-500 text-sm text-center py-6">No patients with access granted.</p>}
              {filtered.map(p => (
                <button key={p._id} onClick={() => selectPatient(p)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${selectedPatient?._id===p._id?"border-primary-500 bg-primary-500/10":"border-white/10 bg-white/5 hover:border-white/20"}`}>
                  <div className="text-white text-sm font-medium">{p.name}</div>
                  <div className="text-slate-500 text-xs font-mono">{shortenAddr(p.walletAddress)}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Patient details */}
          <div className="lg:col-span-2 glass-card p-5">
            {!selectedPatient ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500">
                <Users size={36} className="mb-3 opacity-40" />
                <p>Select a patient to view details</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="section-title">{selectedPatient.name}</h2>
                    <p className="text-slate-500 text-xs font-mono">{selectedPatient.walletAddress}</p>
                  </div>
                  <div className="flex gap-2">
                    {["records","prescribe","diagnose"].map(t => (
                      <button key={t} onClick={() => setTab(t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${tab===t?"bg-primary-600 text-white":"bg-white/5 text-slate-400 hover:bg-white/10"}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {tab === "records" && (
                  <div className="space-y-2">
                    {records.length === 0
                      ? <p className="text-slate-500 text-sm text-center py-8">No records found.</p>
                      : records.map(r => (
                        <div key={r._id} className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                          <FileText size={16} className="text-primary-400 flex-shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="text-white text-sm font-medium truncate">{r.fileName}</div>
                            <div className="text-slate-500 text-xs">{r.recordType} · {new Date(r.createdAt).toLocaleDateString()}</div>
                            <div className="font-mono text-xs text-slate-600 truncate">{r.ipfsCID}</div>
                          </div>
                          <span className="badge badge-blue text-xs">{r.recordType}</span>
                        </div>
                      ))
                    }
                  </div>
                )}

                {tab === "prescribe" && (
                  <form onSubmit={addPrescription} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><label className="label">Medicine Name *</label><input className="input-field" required value={prescForm.medicine} onChange={e=>setPrescForm(p=>({...p,medicine:e.target.value}))} placeholder="e.g. Amoxicillin" /></div>
                      <div><label className="label">Dosage *</label><input className="input-field" required value={prescForm.dosage} onChange={e=>setPrescForm(p=>({...p,dosage:e.target.value}))} placeholder="500mg twice daily" /></div>
                      <div><label className="label">Duration *</label><input className="input-field" required value={prescForm.duration} onChange={e=>setPrescForm(p=>({...p,duration:e.target.value}))} placeholder="7 days" /></div>
                      <div><label className="label">Notes</label><input className="input-field" value={prescForm.notes} onChange={e=>setPrescForm(p=>({...p,notes:e.target.value}))} placeholder="Optional notes" /></div>
                    </div>
                    <button id="btn-add-prescription" type="submit" disabled={busy} className="btn-success flex items-center gap-2">
                      {busy ? <div className="spinner" /> : <PlusCircle size={16} />}Add Prescription
                    </button>
                  </form>
                )}

                {tab === "diagnose" && (
                  <form onSubmit={addDiagnosis} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><label className="label">Condition *</label><input className="input-field" required value={diagForm.condition} onChange={e=>setDiagForm(p=>({...p,condition:e.target.value}))} placeholder="e.g. Hypertension" /></div>
                      <div>
                        <label className="label">Severity</label>
                        <select className="input-field" value={diagForm.severity} onChange={e=>setDiagForm(p=>({...p,severity:e.target.value}))}>
                          {["Mild","Moderate","Severe"].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    <div><label className="label">Description</label><textarea className="input-field" rows={3} value={diagForm.description} onChange={e=>setDiagForm(p=>({...p,description:e.target.value}))} placeholder="Clinical description..." /></div>
                    <button id="btn-add-diagnosis" type="submit" disabled={busy} className="btn-primary flex items-center gap-2">
                      {busy ? <div className="spinner" /> : <PlusCircle size={16} />}Record Diagnosis
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
