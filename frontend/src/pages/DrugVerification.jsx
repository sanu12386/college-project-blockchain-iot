import React, { useState } from "react";
import Sidebar from "../components/Sidebar";
import { useWeb3 } from "../context/Web3Context";
import { useAuth } from "../context/AuthContext";
import { DRUG_STATUS_LABELS, tsToDate } from "../utils/contracts";
import { Pill, Search, Plus, TrendingUp, CheckCircle, AlertTriangle, Package } from "lucide-react";
import toast from "react-hot-toast";

const STATUS_COLORS = ["badge-green","badge-blue","badge-blue","badge-yellow","badge-green","badge-red"];

export default function DrugVerification() {
  const { user }   = useAuth();
  const { address, drugContract } = useWeb3();

  // Verify tab
  const [batchIdVerify, setBatchIdVerify] = useState("");
  const [verifyResult,  setVerifyResult]  = useState(null);
  const [supplyChain,   setSupplyChain]   = useState([]);
  const [verifying,     setVerifying]     = useState(false);

  // Register tab
  const [tab, setTab] = useState("verify"); // verify | register | update
  const [registerForm, setRegisterForm] = useState({
    drugName:"", manufacturer:"", quantity:"", expiryDays:"365", batchCID:""
  });
  const [updateForm, setUpdateForm] = useState({
    batchId:"", actorName:"", newStatus:"1", location:"", notes:""
  });
  const [busy, setBusy] = useState(false);

  const isPharmacy = user?.role === "pharmacy";

  const verifyDrug = async (e) => {
    e.preventDefault();
    if (!batchIdVerify) return toast.error("Enter a batch ID");
    if (!drugContract)  return toast.error("Connect wallet");
    setVerifying(true); setVerifyResult(null); setSupplyChain([]);
    try {
      const result = await drugContract.verifyDrug(batchIdVerify);
      setVerifyResult({
        isAuthentic: result.isAuthentic,
        drugName:    result.drugName,
        status:      Number(result.status),
        expiryDate:  result.expiryDate.toString(),
      });
      const chain = await drugContract.getSupplyChain(batchIdVerify);
      setSupplyChain(chain.map(s => ({
        actor: s.actor, actorName: s.actorName, actorRole: s.actorRole,
        status: Number(s.status), location: s.location, notes: s.notes,
        timestamp: s.timestamp.toString(),
      })));
    } catch (err) {
      toast.error(err.reason || "Batch not found");
    } finally { setVerifying(false); }
  };

  const registerBatch = async (e) => {
    e.preventDefault();
    if (!drugContract) return toast.error("Connect wallet");
    setBusy(true);
    try {
      const now       = Math.floor(Date.now() / 1000);
      const expiryTs  = now + parseInt(registerForm.expiryDays) * 86400;
      const tx = await drugContract.registerDrugBatch(
        registerForm.drugName, registerForm.manufacturer,
        parseInt(registerForm.quantity), now, expiryTs,
        registerForm.batchCID || "N/A"
      );
      const receipt = await tx.wait();
      toast.success("Drug batch registered on blockchain!");
      // Extract batch ID from event
      const event = receipt.logs?.find(l => l.fragment?.name === "BatchRegistered");
      if (event) toast(`Batch ID: ${event.args[0].toString()}`, { icon: "🆔" });
      setRegisterForm({ drugName:"", manufacturer:"", quantity:"", expiryDays:"365", batchCID:"" });
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(false); }
  };

  const updateSupply = async (e) => {
    e.preventDefault();
    if (!drugContract) return toast.error("Connect wallet");
    setBusy(true);
    try {
      const tx = await drugContract.updateSupplyChain(
        updateForm.batchId, updateForm.actorName,
        parseInt(updateForm.newStatus), updateForm.location, updateForm.notes
      );
      await tx.wait();
      toast.success("Supply chain updated on blockchain!");
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(false); }
  };

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="page-title">Drug Authenticity</h1>
          <p className="text-slate-400 text-sm mt-1">Verify drug supply chain integrity and track batch movements on blockchain.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { id:"verify",   label:"Verify Drug",   icon: Search   },
            ...(isPharmacy ? [
              { id:"register", label:"Register Batch", icon: Plus     },
              { id:"update",   label:"Update Chain",   icon: TrendingUp },
            ] : []),
          ].map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                tab===id ? "bg-primary-600 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10"
              }`}>
              <Icon size={15} />{label}
            </button>
          ))}
        </div>

        {/* ── Verify tab ── */}
        {tab === "verify" && (
          <>
            <form onSubmit={verifyDrug} className="glass-card p-6">
              <h2 className="section-title mb-4">Verify Drug Batch</h2>
              <div className="flex gap-3">
                <input id="input-batch-id" className="input-field flex-1" placeholder="Enter Batch ID (e.g. 1)"
                  value={batchIdVerify} onChange={e => setBatchIdVerify(e.target.value)} />
                <button id="btn-verify" type="submit" disabled={verifying} className="btn-primary flex items-center gap-2">
                  {verifying ? <div className="spinner" /> : <Search size={16} />}Verify
                </button>
              </div>
            </form>

            {verifyResult && (
              <div className={`glass-card p-6 border ${verifyResult.isAuthentic ? "border-emerald-500/30" : "border-red-500/30"} animate-slide-up`}>
                <div className="flex items-center gap-3 mb-4">
                  {verifyResult.isAuthentic
                    ? <><CheckCircle size={24} className="text-emerald-400" /><h2 className="section-title text-emerald-400">✅ Authentic Drug</h2></>
                    : <><AlertTriangle size={24} className="text-red-400" /><h2 className="section-title text-red-400">⚠️ Not Authentic / Expired / Recalled</h2></>
                  }
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  {[
                    { label: "Drug Name", value: verifyResult.drugName },
                    { label: "Status",    value: DRUG_STATUS_LABELS[verifyResult.status] },
                    { label: "Expiry",    value: tsToDate(verifyResult.expiryDate) },
                  ].map(({ label, value }) => (
                    <div key={label} className="p-3 bg-white/5 rounded-xl">
                      <div className="text-slate-400 text-xs mb-1">{label}</div>
                      <div className="text-white font-semibold text-sm">{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Supply chain timeline */}
            {supplyChain.length > 0 && (
              <div className="glass-card p-6 animate-slide-up">
                <h2 className="section-title mb-4">Supply Chain History</h2>
                <div className="relative pl-8">
                  {/* Timeline line */}
                  <div className="absolute left-3 top-0 bottom-0 w-px bg-white/10" />
                  <div className="space-y-5">
                    {supplyChain.map((step, i) => (
                      <div key={i} className="relative">
                        <div className="absolute -left-5 w-4 h-4 rounded-full bg-primary-600 border-2 border-dark-800 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        </div>
                        <div className="glass-card p-4">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                              <span className="text-white font-semibold text-sm">{step.actorRole}</span>
                              <span className="text-slate-500 text-xs ml-2">— {step.actorName}</span>
                            </div>
                            <span className={`badge ${STATUS_COLORS[step.status]} text-xs flex-shrink-0`}>
                              {DRUG_STATUS_LABELS[step.status]}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-slate-400">
                            <span>📍 {step.location}</span>
                            <span>🕐 {tsToDate(step.timestamp)}</span>
                          </div>
                          {step.notes && <p className="text-slate-500 text-xs mt-1">{step.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── Register Batch tab (pharmacy) ── */}
        {tab === "register" && isPharmacy && (
          <form onSubmit={registerBatch} className="glass-card p-6 space-y-4">
            <h2 className="section-title">Register New Drug Batch</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {field:"drugName", label:"Drug Name *", placeholder:"e.g. Paracetamol 500mg"},
                {field:"manufacturer", label:"Manufacturer Name *", placeholder:"Company name"},
                {field:"quantity", label:"Quantity (units) *", placeholder:"1000", type:"number"},
                {field:"expiryDays", label:"Expires in (days)", placeholder:"365", type:"number"},
                {field:"batchCID", label:"Batch Data CID (IPFS, optional)", placeholder:"Qm..."},
              ].map(({ field, label, placeholder, type="text" }) => (
                <div key={field} className={field==="batchCID" ? "sm:col-span-2" : ""}>
                  <label className="label">{label}</label>
                  <input id={`input-${field}`} type={type} className="input-field" placeholder={placeholder}
                    value={registerForm[field]}
                    onChange={e => setRegisterForm(p => ({ ...p, [field]: e.target.value }))}
                    required={label.includes("*")} />
                </div>
              ))}
            </div>
            <button id="btn-register-batch" type="submit" disabled={busy} className="btn-primary flex items-center gap-2">
              {busy ? <><div className="spinner" />Registering…</> : <><Package size={16} />Register Batch</>}
            </button>
          </form>
        )}

        {/* ── Update Supply Chain tab ── */}
        {tab === "update" && isPharmacy && (
          <form onSubmit={updateSupply} className="glass-card p-6 space-y-4">
            <h2 className="section-title">Update Supply Chain Step</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className="label">Batch ID *</label><input id="input-update-batchid" className="input-field" placeholder="e.g. 1" value={updateForm.batchId} onChange={e=>setUpdateForm(p=>({...p,batchId:e.target.value}))} required /></div>
              <div><label className="label">Your Name / Company *</label><input id="input-actor-name" className="input-field" placeholder="Actor name" value={updateForm.actorName} onChange={e=>setUpdateForm(p=>({...p,actorName:e.target.value}))} required /></div>
              <div>
                <label className="label">New Status *</label>
                <select id="select-status" className="input-field" value={updateForm.newStatus} onChange={e=>setUpdateForm(p=>({...p,newStatus:e.target.value}))}>
                  {DRUG_STATUS_LABELS.map((l,i) => <option key={i} value={i}>{l}</option>)}
                </select>
              </div>
              <div><label className="label">Location *</label><input id="input-location" className="input-field" placeholder="Warehouse / City" value={updateForm.location} onChange={e=>setUpdateForm(p=>({...p,location:e.target.value}))} required /></div>
              <div className="sm:col-span-2"><label className="label">Notes</label><textarea id="input-notes" className="input-field" rows={2} value={updateForm.notes} onChange={e=>setUpdateForm(p=>({...p,notes:e.target.value}))} /></div>
            </div>
            <button id="btn-update-chain" type="submit" disabled={busy} className="btn-primary flex items-center gap-2">
              {busy ? <><div className="spinner" />Updating…</> : <><TrendingUp size={16} />Update Chain</>}
            </button>
          </form>
        )}
      </div>
    </Sidebar>
  );
}
