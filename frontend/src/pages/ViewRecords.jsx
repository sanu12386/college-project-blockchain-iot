import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import { FileText, Download, Eye, Search, Filter, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";

const RECORD_TYPES = ["All", "Lab Report", "Prescription", "Scan / X-Ray", "Discharge Summary", "Vaccination", "Other"];

export default function ViewRecords() {
  const { user }    = useAuth();
  const { address } = useWeb3();

  const [records,   setRecords]   = useState([]);
  const [filtered,  setFiltered]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");
  const [typeFilter,setTypeFilter]= useState("All");
  const [decrypting,setDecrypting]= useState({});

  // For doctor: allow specifying a patient wallet
  const [patientInput, setPatientInput] = useState("");
  const targetWallet = user?.role === "doctor" ? patientInput : address;

  const load = useCallback(async () => {
    if (!targetWallet) return;
    setLoading(true);
    try {
      const res = await api.get(`/upload/files/${targetWallet}`);
      setRecords(res.data);
      setFiltered(res.data);
    } catch (err) {
      toast.error("Failed to load records");
    } finally { setLoading(false); }
  }, [targetWallet]);

  useEffect(() => { if (user?.role !== "doctor") load(); }, [load, user]);

  useEffect(() => {
    let data = records;
    if (search)          data = data.filter(r => r.fileName?.toLowerCase().includes(search.toLowerCase()) || r.description?.toLowerCase().includes(search.toLowerCase()));
    if (typeFilter !== "All") data = data.filter(r => r.recordType === typeFilter);
    setFiltered(data);
  }, [records, search, typeFilter]);

  const handleDecrypt = async (record) => {
    setDecrypting(p => ({ ...p, [record._id]: true }));
    try {
      const res = await api.post("/upload/decrypt", { cid: record.ipfsCID }, { responseType: "blob" });
      const url  = URL.createObjectURL(res.data);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = record.fileName || "decrypted-file";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("File decrypted & downloaded");
    } catch (err) {
      toast.error("Failed to decrypt: " + (err.response?.data?.error || err.message));
    } finally { setDecrypting(p => ({ ...p, [record._id]: false })); }
  };

  const openIPFS = (cid) => {
    const gateway = process.env.REACT_APP_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs";
    window.open(`${gateway}/${cid}`, "_blank");
  };

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="page-title">Medical Records</h1>
          <p className="text-slate-400 text-sm mt-1">
            {user?.role === "doctor" ? "View records of authorized patients" : "Your encrypted medical records stored on IPFS"}
          </p>
        </div>

        {/* Doctor patient search */}
        {user?.role === "doctor" && (
          <div className="glass-card p-4 flex gap-3">
            <input id="input-patient-search" className="input-field font-mono flex-1"
              placeholder="Enter patient wallet address (0x...)"
              value={patientInput} onChange={e => setPatientInput(e.target.value)} />
            <button id="btn-load-records" onClick={load} className="btn-primary flex items-center gap-2">
              <Search size={16} />Load Records
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input className="input-field pl-8 py-2 text-sm" placeholder="Search records..."
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={14} className="text-slate-500" />
            {RECORD_TYPES.map(t => (
              <button key={t} onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  typeFilter===t ? "bg-primary-600 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10"
                }`}>{t}</button>
            ))}
          </div>
        </div>

        {/* Records grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="spinner" style={{width:36,height:36}} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <FileText size={48} className="mx-auto mb-4 text-slate-600" />
            <h3 className="text-white font-semibold mb-2">No Records Found</h3>
            <p className="text-slate-500 text-sm">
              {records.length === 0 ? "Upload your first medical record to get started." : "No records match your search."}
            </p>
            {user?.role === "patient" && <a href="/upload" className="btn-primary inline-flex items-center gap-2 mt-4"><FileText size={16} />Upload Record</a>}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(record => (
              <div key={record._id} className="glass-card-hover p-5 flex flex-col gap-3">
                {/* Header */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-600/20 flex items-center justify-center text-primary-400 flex-shrink-0">
                    <FileText size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-white font-semibold text-sm truncate">{record.fileName || "Unnamed File"}</div>
                    <div className="text-slate-500 text-xs">{record.fileType || "application/octet-stream"}</div>
                  </div>
                  <span className="badge badge-blue text-xs flex-shrink-0">{record.recordType}</span>
                </div>

                {/* Description */}
                {record.description && (
                  <p className="text-slate-400 text-xs line-clamp-2">{record.description}</p>
                )}

                {/* CID */}
                <div className="flex items-center gap-2 p-2.5 bg-white/5 rounded-xl border border-white/10">
                  <span className="font-mono text-xs text-slate-500 flex-1 truncate">CID: {record.ipfsCID?.slice(0,24)}…</span>
                  <button onClick={() => openIPFS(record.ipfsCID)} className="text-primary-400 hover:text-primary-300 flex-shrink-0">
                    <ExternalLink size={13} />
                  </button>
                </div>

                {/* Meta */}
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{(record.fileSize / 1024).toFixed(1)} KB</span>
                  <span>{new Date(record.createdAt).toLocaleDateString()}</span>
                  <span className="badge badge-green text-[10px]">Encrypted</span>
                </div>

                {/* Actions */}
                <button id={`btn-decrypt-${record._id}`}
                  onClick={() => handleDecrypt(record)}
                  disabled={decrypting[record._id]}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-2">
                  {decrypting[record._id] ? <><div className="spinner" />Decrypting…</> : <><Download size={15} />Decrypt & Download</>}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sidebar>
  );
}
