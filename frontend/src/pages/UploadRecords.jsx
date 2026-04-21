import React, { useState, useRef } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import toast from "react-hot-toast";
import { Upload, File, CheckCircle, AlertCircle, Link } from "lucide-react";

const RECORD_TYPES = ["Lab Report", "Prescription", "Scan / X-Ray", "Discharge Summary", "Vaccination", "Other"];

export default function UploadRecords() {
  const { user }    = useAuth();
  const { address, medRecordsContract } = useWeb3();

  const [file,        setFile]        = useState(null);
  const [recordType,  setRecordType]  = useState("Lab Report");
  const [description, setDescription] = useState("");
  const [patientWallet,setPatientWallet] = useState("");
  const [uploading,   setUploading]   = useState(false);
  const [result,      setResult]      = useState(null); // { cid, txHash }
  const [drag,        setDrag]        = useState(false);
  const fileRef = useRef();

  const isDoctor = user?.role === "doctor";

  const handleDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) setFile(dropped);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please select a file");
    const target = isDoctor ? patientWallet : address;
    if (!target) return toast.error("Patient wallet address required");

    setUploading(true);
    setResult(null);
    try {
      // 1. Upload to backend → encrypt → IPFS
      const formData = new FormData();
      formData.append("file", file);
      formData.append("patientWallet", target);
      formData.append("recordType", recordType);
      formData.append("description", description);

      const uploadRes = await api.post("/upload/medical-record", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      const { cid } = uploadRes.data;
      toast.success("File encrypted & uploaded to IPFS!");

      // 2. Store CID on blockchain
      let txHash = "";
      if (medRecordsContract) {
        try {
          const tx = await medRecordsContract.uploadRecord(target, cid, recordType, description);
          const receipt = await tx.wait();
          txHash = receipt.hash;
          toast.success("CID stored on blockchain!");
        } catch (err) {
          toast.error("Blockchain tx failed: " + (err.reason || err.message));
        }
      }

      setResult({ cid, txHash });
      setFile(null);
      setDescription("");
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || "Upload failed");
    } finally { setUploading(false); }
  };

  return (
    <Sidebar>
      <div className="animate-fade-in max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="page-title">Upload Medical Record</h1>
          <p className="text-slate-400 text-sm mt-1">Files are AES-256 encrypted before upload to IPFS. Only the CID is stored on-chain.</p>
        </div>

        {/* Security info banner */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <CheckCircle size={18} className="text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-300">
            <span className="font-semibold">End-to-End Encrypted.</span> Your file is encrypted on our server before being uploaded to IPFS. Decryption requires our backend key.
          </div>
        </div>

        <form onSubmit={handleUpload} className="glass-card p-6 space-y-5">
          {/* Patient wallet (doctor only) */}
          {isDoctor && (
            <div>
              <label className="label">Patient Wallet Address *</label>
              <input id="input-patient-wallet" className="input-field font-mono"
                placeholder="0x..." value={patientWallet}
                onChange={e => setPatientWallet(e.target.value)} required />
            </div>
          )}

          {/* Drop zone */}
          <div
            id="drop-zone"
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current.click()}
            className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
              drag ? "border-primary-400 bg-primary-500/10" : file ? "border-emerald-500/50 bg-emerald-500/5" : "border-white/10 hover:border-primary-500/40 hover:bg-white/5"
            }`}
          >
            <input ref={fileRef} type="file" className="hidden" onChange={e => setFile(e.target.files[0])} />
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <CheckCircle size={40} className="text-emerald-400" />
                <div className="text-white font-semibold">{file.name}</div>
                <div className="text-slate-400 text-xs">{(file.size / 1024).toFixed(1)} KB</div>
                <button type="button" className="text-slate-400 hover:text-red-400 text-xs underline mt-1" onClick={e => { e.stopPropagation(); setFile(null); }}>Remove</button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-slate-400">
                <Upload size={40} className="opacity-50" />
                <div><span className="text-primary-400 font-medium">Click to browse</span> or drag & drop</div>
                <div className="text-xs">PDF, JPG, PNG, DICOM up to 50 MB</div>
              </div>
            )}
          </div>

          {/* Record type */}
          <div>
            <label className="label">Record Type</label>
            <select id="select-record-type" className="input-field" value={recordType} onChange={e => setRecordType(e.target.value)}>
              {RECORD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="label">Description</label>
            <textarea id="input-description" className="input-field" rows={3}
              placeholder="Brief description of this record..."
              value={description} onChange={e => setDescription(e.target.value)} />
          </div>

          <button id="btn-upload" type="submit" disabled={uploading || !file} className="btn-primary w-full flex items-center justify-center gap-2">
            {uploading ? <><div className="spinner" />Encrypting & Uploading...</> : <><Upload size={18} />Upload & Store on Blockchain</>}
          </button>
        </form>

        {/* Result */}
        {result && (
          <div className="glass-card p-6 border-emerald-500/30 animate-slide-up">
            <div className="flex items-center gap-2 mb-4">
              <CheckCircle size={20} className="text-emerald-400" />
              <h2 className="section-title text-emerald-400">Upload Successful</h2>
            </div>
            <div className="space-y-3">
              <div>
                <div className="label mb-1">IPFS CID</div>
                <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl border border-white/10">
                  <span className="font-mono text-sm text-slate-300 break-all flex-1">{result.cid}</span>
                  <a href={`${process.env.REACT_APP_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs"}/${result.cid}`}
                    target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:text-primary-300 flex-shrink-0">
                    <Link size={16} />
                  </a>
                </div>
              </div>
              {result.txHash && (
                <div>
                  <div className="label mb-1">Blockchain Tx Hash</div>
                  <div className="p-3 bg-white/5 rounded-xl border border-white/10 font-mono text-xs text-slate-400 break-all">{result.txHash}</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Sidebar>
  );
}
