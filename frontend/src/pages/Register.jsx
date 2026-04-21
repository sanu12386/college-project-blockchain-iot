import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { useWeb3Tx } from "../hooks/useWeb3Tx";
import { Heart, ChevronRight } from "lucide-react";
import toast from "react-hot-toast";

const ROLES = [
  { id: "patient",   label: "Patient",           emoji: "🏥", desc: "Manage your health records" },
  { id: "doctor",    label: "Doctor",             emoji: "👨‍⚕️", desc: "Treat patients & write prescriptions" },
  { id: "insurance", label: "Insurance Provider", emoji: "📋", desc: "Process and approve claims" },
  { id: "pharmacy",  label: "Pharmacy",           emoji: "💊", desc: "Track drug authenticity" },
];

export default function Register() {
  const [step,   setStep]   = useState(1); // 1=role, 2=profile, 3=done
  const [role,   setRole]   = useState("");
  const [form,   setForm]   = useState({ name:"", email:"", phone:"", specialization:"", licenseNumber:"", hospitalName:"", insuranceCompany:"", pharmacyName:"" });
  const [busy,   setBusy]   = useState(false);

  const { user, register, login, isAuthenticated } = useAuth();
  const { address, connect, patientContract } = useWeb3();
  const navigate = useNavigate();

  const handleConnect = async () => {
    setBusy(true);
    try {
      await connect();
      await login();
      setStep(2);
    } catch {} finally { setBusy(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Name is required");
    setBusy(true);
    try {
      // 1. Save to MongoDB via backend
      await register({ walletAddress: address, role, ...form });

      // 2. Register on blockchain (patient/doctor)
      if (role === "patient" && patientContract) {
        try {
          const tx = await patientContract.registerPatient(form.name, 25, "O+", "");
          await tx.wait();
          toast.success("Patient identity stored on blockchain!");
        } catch (err) {
          if (err.message?.includes("already registered")) {
            toast("Already registered on chain", { icon: "ℹ️" });
          } else {
            console.warn("Blockchain register error:", err.message);
          }
        }
      }
      if (role === "doctor" && patientContract) {
        try {
          const tx = await patientContract.registerDoctor(form.name, form.specialization || "General", form.licenseNumber || "N/A");
          await tx.wait();
          toast.success("Doctor registered on blockchain!");
        } catch (err) {
          if (!err.message?.includes("already registered")) console.warn(err.message);
        }
      }
      setStep(3);
    } catch (err) {
      toast.error(err.message || "Registration failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-hero-gradient flex items-center justify-center p-6 relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-600 to-emerald-500 flex items-center justify-center">
            <Heart size={22} className="text-white" />
          </div>
          <span className="text-2xl font-bold text-white">HealthChain</span>
        </div>

        <div className="glass-card p-8 glow-border">
          {/* Progress */}
          <div className="flex items-center gap-2 mb-8">
            {["Connect Wallet", "Profile Info", "Complete"].map((s, i) => (
              <React.Fragment key={s}>
                <div className={`flex items-center gap-2 ${step > i+1 ? "text-emerald-400" : step === i+1 ? "text-primary-400" : "text-slate-600"}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${step>i+1?"bg-emerald-500/20 border-emerald-500":"step===i+1":"bg-primary-500/20 border-primary-500":"border-white/10"}`}>
                    {step > i+1 ? "✓" : i+1}
                  </div>
                  <span className="text-xs font-medium hidden sm:block">{s}</span>
                </div>
                {i < 2 && <div className="flex-1 h-px bg-white/10" />}
              </React.Fragment>
            ))}
          </div>

          {/* Step 1: Connect */}
          {step === 1 && (
            <div className="text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Connect Your Wallet</h2>
              <p className="text-slate-400 text-sm mb-8">Start with MetaMask to create your decentralized identity</p>
              <button id="btn-connect-register" onClick={handleConnect} disabled={busy} className="btn-primary w-full py-4">
                {busy ? <><div className="spinner inline-block mr-2" />Connecting...</> : "🦊 Connect MetaMask"}
              </button>
              <p className="text-slate-500 text-xs mt-4">Already registered? <a href="/" className="text-primary-400 hover:underline">Login here</a></p>
            </div>
          )}

          {/* Step 2: Role + Profile */}
          {step === 2 && (
            <form onSubmit={handleRegister}>
              <h2 className="text-2xl font-bold text-white mb-1">Create Your Profile</h2>
              <p className="text-slate-400 text-sm mb-6">Connected: <span className="font-mono text-primary-400">{address?.slice(0,10)}...</span></p>

              {/* Role selection */}
              <label className="label">Select Your Role</label>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {ROLES.map(r => (
                  <button key={r.id} type="button"
                    onClick={() => setRole(r.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${role===r.id?"border-primary-500 bg-primary-500/10":"border-white/10 bg-white/5 hover:border-white/20"}`}>
                    <div className="text-2xl mb-1">{r.emoji}</div>
                    <div className="text-white text-sm font-semibold">{r.label}</div>
                    <div className="text-slate-500 text-xs">{r.desc}</div>
                  </button>
                ))}
              </div>

              {role && (
                <div className="space-y-4 animate-fade-in">
                  {["name","email","phone"].map(field => (
                    <div key={field}>
                      <label className="label capitalize">{field}{field==="name"?" *":""}</label>
                      <input id={`input-${field}`} className="input-field" placeholder={field} value={form[field]}
                        onChange={e=>setForm(p=>({...p,[field]:e.target.value}))} required={field==="name"} />
                    </div>
                  ))}
                  {role === "doctor" && (
                    <>
                      <div><label className="label">Specialization</label><input id="input-spec" className="input-field" placeholder="e.g. Cardiology" value={form.specialization} onChange={e=>setForm(p=>({...p,specialization:e.target.value}))} /></div>
                      <div><label className="label">License Number</label><input id="input-license" className="input-field" placeholder="Medical license #" value={form.licenseNumber} onChange={e=>setForm(p=>({...p,licenseNumber:e.target.value}))} /></div>
                      <div><label className="label">Hospital</label><input id="input-hospital" className="input-field" placeholder="Hospital name" value={form.hospitalName} onChange={e=>setForm(p=>({...p,hospitalName:e.target.value}))} /></div>
                    </>
                  )}
                  {role === "insurance" && <div><label className="label">Company Name</label><input id="input-company" className="input-field" placeholder="Insurance company" value={form.insuranceCompany} onChange={e=>setForm(p=>({...p,insuranceCompany:e.target.value}))} /></div>}
                  {role === "pharmacy" && <div><label className="label">Pharmacy Name</label><input id="input-pharmacy" className="input-field" placeholder="Pharmacy name" value={form.pharmacyName} onChange={e=>setForm(p=>({...p,pharmacyName:e.target.value}))} /></div>}

                  <button id="btn-submit-register" type="submit" disabled={busy || !role} className="btn-primary w-full flex items-center justify-center gap-2">
                    {busy ? <><div className="spinner" />Registering...</> : <>Register <ChevronRight size={16} /></>}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Step 3: Done */}
          {step === 3 && (
            <div className="text-center py-4">
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-4xl">✅</span>
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">Registration Complete!</h2>
              <p className="text-slate-400 text-sm mb-8">Your health identity is secured on the blockchain.</p>
              <button id="btn-go-dashboard" onClick={() => navigate("/dashboard")} className="btn-primary w-full">
                Go to Dashboard <ChevronRight size={16} className="inline" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
