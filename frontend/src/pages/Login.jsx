import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { Heart, Shield, Activity, Zap, Lock, ChevronRight } from "lucide-react";
import toast from "react-hot-toast";

const FEATURES = [
  { icon: Shield,   title: "Decentralized Identity",   desc: "Patient data controlled by you, stored on blockchain" },
  { icon: Lock,     title: "End-to-End Encryption",    desc: "AES-256 encryption before IPFS upload" },
  { icon: Activity, title: "IoT Health Monitoring",    desc: "Real-time health metrics from connected devices" },
  { icon: Zap,      title: "Instant Access Control",   desc: "Grant or revoke doctor access instantly via smart contract" },
];

export default function Login() {
  const [connecting, setConnecting] = useState(false);
  const { login, isAuthenticated }  = useAuth();
  const { connect }                 = useWeb3();
  const navigate                    = useNavigate();

  if (isAuthenticated) { navigate("/dashboard"); return null; }

  const handleLogin = async () => {
    setConnecting(true);
    try {
      await connect();
      await login();
      navigate("/dashboard");
    } catch (err) {
      // toast already shown in context
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-hero-gradient flex overflow-hidden relative">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute top-1/3 -right-20 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl animate-pulse-slow" style={{animationDelay:"1s"}} />
        <div className="absolute -bottom-20 left-1/3 w-72 h-72 bg-primary-800/20 rounded-full blur-3xl animate-pulse-slow" style={{animationDelay:"2s"}} />
      </div>

      {/* Left panel — hero */}
      <div className="hidden lg:flex w-1/2 flex-col justify-center px-16 relative z-10">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-primary-500/30">
            <Heart size={28} className="text-white" />
          </div>
          <div>
            <div className="text-2xl font-bold text-white">HealthChain</div>
            <div className="text-slate-400 text-sm">Decentralized Healthcare Platform</div>
          </div>
        </div>

        <h1 className="text-5xl font-extrabold leading-tight mb-6">
          <span className="bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            Your Health Data,
          </span>
          <br />
          <span className="bg-gradient-to-r from-primary-400 to-emerald-400 bg-clip-text text-transparent">
            Your Control.
          </span>
        </h1>

        <p className="text-slate-400 text-lg mb-10 leading-relaxed">
          A blockchain-powered healthcare ecosystem where patients control their medical data,
          doctors access records with permission, and every action is transparent and immutable.
        </p>

        <div className="grid grid-cols-2 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass-card p-4 hover:border-primary-500/30 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-primary-600/20 flex items-center justify-center mb-3">
                <Icon size={18} className="text-primary-400" />
              </div>
              <div className="text-white text-sm font-semibold mb-1">{title}</div>
              <div className="text-slate-500 text-xs leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — login card */}
      <div className="flex-1 flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 justify-center mb-8">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-600 to-emerald-500 flex items-center justify-center">
              <Heart size={24} className="text-white" />
            </div>
            <span className="text-2xl font-bold text-white">HealthChain</span>
          </div>

          <div className="glass-card p-8 glow-border">
            <h2 className="text-2xl font-bold text-white mb-2">Welcome Back</h2>
            <p className="text-slate-400 text-sm mb-8">
              Connect your MetaMask wallet to access your secure health dashboard.
            </p>

            {/* MetaMask button */}
            <button
              id="btn-metamask-login"
              onClick={handleLogin}
              disabled={connecting}
              className="btn-primary w-full flex items-center justify-center gap-3 py-4 text-base mb-6"
            >
              {connecting ? (
                <><div className="spinner" /><span>Connecting...</span></>
              ) : (
                <>
                  <img src="https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg"
                    alt="MetaMask" className="w-7 h-7" onError={(e)=>{e.target.style.display="none"}} />
                  <span>Connect MetaMask</span>
                  <ChevronRight size={18} />
                </>
              )}
            </button>

            {/* Info pills */}
            <div className="space-y-3">
              {[
                { icon: Shield, text: "Signature-based authentication — no password needed" },
                { icon: Lock,   text: "Your private key never leaves your device" },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                  <Icon size={15} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-400 text-xs leading-relaxed">{text}</span>
                </div>
              ))}
            </div>

            <div className="divider" />

            <p className="text-center text-slate-500 text-xs">
              New user?{" "}
              <a href="/register" className="text-primary-400 hover:text-primary-300 font-medium underline-offset-2 hover:underline">
                Register your profile
              </a>
              {" "}after connecting.
            </p>
          </div>

          {/* Role cards */}
          <div className="mt-8 grid grid-cols-2 gap-3">
            {[
              { role: "Patient",   color: "from-primary-600 to-primary-800", emoji: "🏥" },
              { role: "Doctor",    color: "from-emerald-600 to-emerald-800",  emoji: "👨‍⚕️" },
              { role: "Insurance", color: "from-yellow-600 to-yellow-800",    emoji: "📋" },
              { role: "Pharmacy",  color: "from-pink-600 to-pink-800",        emoji: "💊" },
            ].map(({ role, color, emoji }) => (
              <div key={role} className={`glass-card p-3 text-center transition-all hover:scale-105 cursor-default`}>
                <div className="text-2xl mb-1">{emoji}</div>
                <div className="text-white text-xs font-semibold">{role}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
