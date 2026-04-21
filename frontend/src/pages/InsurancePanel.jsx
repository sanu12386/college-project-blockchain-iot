import React, { useEffect, useState, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import {
  CLAIM_STATUS_LABELS, CLAIM_STATUS_COLORS, tsToFull, shortenAddr
} from "../utils/contracts";
import toast from "react-hot-toast";
import { ClipboardList, Plus, CheckCircle, XCircle, Clock, RefreshCw } from "lucide-react";

const CLAIM_TYPES = ["Hospitalization", "Surgery", "Medication", "Lab Tests", "Dental", "Other"];

export default function InsurancePanel() {
  const { user }    = useAuth();
  const { address, insuranceContract } = useWeb3();

  const [claims,       setClaims]       = useState([]);
  const [providers,    setProviders]    = useState([]);
  const [showForm,     setShowForm]     = useState(false);
  const [form,         setForm]         = useState({ provider:"", claimType:"Hospitalization", claimAmount:"", supportingDocCID:"" });
  const [busy,         setBusy]         = useState(false);
  const [updatingId,   setUpdatingId]   = useState(null);

  const isInsurance = user?.role === "insurance";
  const isPatient   = user?.role === "patient";

  const loadClaims = useCallback(async () => {
    if (!insuranceContract || !address) return;
    try {
      let ids = [];
      if (isPatient)   ids = await insuranceContract.getPatientClaims(address);
      if (isInsurance) ids = await insuranceContract.getProviderClaims(address);
      const loaded = await Promise.all(
        ids.map(async (id) => {
          const c = await insuranceContract.claims(id);
          return {
            id: id.toString(), patient: c.patient, provider: c.insuranceProvider,
            claimType: c.claimType, claimAmount: c.claimAmount.toString(),
            supportingDocCID: c.supportingDocCID, status: Number(c.status),
            rejectionReason: c.rejectionReason,
            submittedAt: c.submittedAt.toString(), resolvedAt: c.resolvedAt.toString(),
          };
        })
      );
      setClaims(loaded.reverse());
    } catch (err) {
      console.warn("Load claims error:", err.message);
    }
  }, [address, insuranceContract, isInsurance, isPatient]);

  useEffect(() => { loadClaims(); }, [loadClaims]);

  const submitClaim = async (e) => {
    e.preventDefault();
    if (!insuranceContract) return toast.error("Connect wallet");
    if (!form.provider)     return toast.error("Select provider address");
    setBusy(true);
    try {
      const amountWei = BigInt(Math.floor(parseFloat(form.claimAmount) * 1e18));
      const tx = await insuranceContract.submitClaim(
        form.provider, form.claimType, amountWei, form.supportingDocCID || "N/A"
      );
      await tx.wait();
      toast.success("Claim submitted on blockchain!");
      setShowForm(false);
      setForm({ provider:"", claimType:"Hospitalization", claimAmount:"", supportingDocCID:"" });
      loadClaims();
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setBusy(false); }
  };

  const updateStatus = async (claimId, newStatus) => {
    if (!insuranceContract) return;
    setUpdatingId(claimId);
    try {
      const tx = await insuranceContract.updateClaimStatus(
        claimId, newStatus, newStatus === 3 ? "Claim does not meet criteria" : ""
      );
      await tx.wait();
      toast.success(`Claim ${CLAIM_STATUS_LABELS[newStatus]}`);
      loadClaims();
    } catch (err) {
      toast.error(err.reason || err.message || "Transaction failed");
    } finally { setUpdatingId(null); }
  };

  const statusIcons = [Clock, Clock, CheckCircle, XCircle];
  const statusColors = ["text-yellow-400", "text-blue-400", "text-emerald-400", "text-red-400"];

  return (
    <Sidebar>
      <div className="animate-fade-in space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="page-title">Insurance Panel</h1>
            <p className="text-slate-400 text-sm mt-1">
              {isInsurance ? "Review and process patient insurance claims" : "Submit and track your insurance claims"}
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={loadClaims} className="btn-secondary flex items-center gap-2"><RefreshCw size={15} />Refresh</button>
            {isPatient && <button id="btn-new-claim" onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-2"><Plus size={16} />Submit Claim</button>}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {CLAIM_STATUS_LABELS.map((label, i) => {
            const Icon = statusIcons[i];
            const count = claims.filter(c => c.status === i).length;
            return (
              <div key={label} className="stat-card">
                <Icon size={20} className={statusColors[i]} />
                <div className="text-2xl font-bold text-white">{count}</div>
                <div className="text-slate-400 text-xs">{label}</div>
              </div>
            );
          })}
        </div>

        {/* Submit claim form */}
        {showForm && (
          <div className="glass-card p-6 animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title">Submit Insurance Claim</h2>
              <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-white">✕</button>
            </div>
            <form onSubmit={submitClaim} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Insurance Provider Address *</label>
                  <input id="input-provider" className="input-field font-mono" placeholder="0x..." value={form.provider}
                    onChange={e => setForm(p => ({ ...p, provider: e.target.value }))} required />
                </div>
                <div>
                  <label className="label">Claim Type</label>
                  <select id="select-claim-type" className="input-field" value={form.claimType}
                    onChange={e => setForm(p => ({ ...p, claimType: e.target.value }))}>
                    {CLAIM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Claim Amount (ETH) *</label>
                  <input id="input-amount" type="number" step="0.001" min="0" className="input-field"
                    placeholder="0.5" value={form.claimAmount}
                    onChange={e => setForm(p => ({ ...p, claimAmount: e.target.value }))} required />
                </div>
                <div>
                  <label className="label">Supporting Document CID (optional)</label>
                  <input id="input-cid" className="input-field font-mono" placeholder="IPFS CID from uploaded file"
                    value={form.supportingDocCID}
                    onChange={e => setForm(p => ({ ...p, supportingDocCID: e.target.value }))} />
                </div>
              </div>
              <div className="flex gap-3">
                <button id="btn-submit-claim" type="submit" disabled={busy} className="btn-primary flex items-center gap-2">
                  {busy ? <><div className="spinner" />Submitting…</> : "Submit Claim"}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Claims list */}
        <div className="glass-card p-6">
          <h2 className="section-title mb-4">{claims.length} Claims</h2>
          {claims.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              <ClipboardList size={36} className="mx-auto mb-3 opacity-40" />
              <p>{isPatient ? "No claims submitted yet." : "No claims to review."}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {claims.map(claim => {
                const StatusIcon = statusIcons[claim.status];
                return (
                  <div key={claim.id} className="glass-card p-5 flex flex-col sm:flex-row sm:items-start gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        claim.status === 2 ? "bg-emerald-500/20" : claim.status === 3 ? "bg-red-500/20" : "bg-yellow-500/20"
                      }`}>
                        <StatusIcon size={20} className={statusColors[claim.status]} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-white font-semibold text-sm">Claim #{claim.id}</span>
                          <span className={`badge ${CLAIM_STATUS_COLORS[claim.status]}`}>{CLAIM_STATUS_LABELS[claim.status]}</span>
                        </div>
                        <div className="text-slate-400 text-xs mt-1">{claim.claimType} · {(parseFloat(claim.claimAmount) / 1e18).toFixed(4)} ETH</div>
                        <div className="text-slate-600 text-xs font-mono mt-1">
                          {isInsurance ? `Patient: ${shortenAddr(claim.patient)}` : `Provider: ${shortenAddr(claim.provider)}`}
                        </div>
                        {claim.rejectionReason && <div className="text-red-400 text-xs mt-1">Reason: {claim.rejectionReason}</div>}
                        {claim.supportingDocCID && claim.supportingDocCID !== "N/A" && (
                          <div className="font-mono text-xs text-slate-600">Doc: {claim.supportingDocCID?.slice(0,20)}…</div>
                        )}
                        <div className="text-slate-600 text-xs">{tsToFull(claim.submittedAt)}</div>
                      </div>
                    </div>

                    {/* Insurance actions */}
                    {isInsurance && claim.status < 2 && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button id={`btn-approve-${claim.id}`}
                          onClick={() => updateStatus(claim.id, 2)}
                          disabled={updatingId === claim.id}
                          className="btn-success py-1.5 px-3 text-xs flex items-center gap-1">
                          {updatingId === claim.id ? <div className="spinner" style={{width:12,height:12}} /> : <CheckCircle size={12} />}Approve
                        </button>
                        <button id={`btn-reject-${claim.id}`}
                          onClick={() => updateStatus(claim.id, 3)}
                          disabled={updatingId === claim.id}
                          className="btn-danger py-1.5 px-3 text-xs flex items-center gap-1">
                          <XCircle size={12} />Reject
                        </button>
                        <button id={`btn-review-${claim.id}`}
                          onClick={() => updateStatus(claim.id, 1)}
                          disabled={updatingId === claim.id}
                          className="btn-secondary py-1.5 px-3 text-xs">Under Review</button>
                      </div>
                    )}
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
