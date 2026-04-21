import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import {
  Activity, FileText, Shield, Pill, Heart,
  LogOut, ChevronLeft, ChevronRight, Home,
  Upload, Users, ClipboardList, BarChart2, Menu
} from "lucide-react";
import { shortenAddr } from "../utils/contracts";

const navConfig = {
  patient: [
    { label: "Dashboard",    path: "/dashboard", icon: Home        },
    { label: "Upload Record",path: "/upload",    icon: Upload      },
    { label: "My Records",   path: "/records",   icon: FileText    },
    { label: "Grant Access", path: "/access",    icon: Shield      },
    { label: "Insurance",    path: "/insurance", icon: ClipboardList},
    { label: "IoT Monitor",  path: "/iot",       icon: Activity    },
    { label: "Audit Log",    path: "/audit",     icon: BarChart2   },
    { label: "Drug Check",   path: "/drugs",     icon: Pill        },
  ],
  doctor: [
    { label: "Dashboard",    path: "/dashboard", icon: Home        },
    { label: "My Patients",  path: "/records",   icon: Users       },
    { label: "Add Record",   path: "/upload",    icon: Upload      },
    { label: "IoT Monitor",  path: "/iot",       icon: Activity    },
    { label: "Audit Log",    path: "/audit",     icon: BarChart2   },
  ],
  insurance: [
    { label: "Dashboard",    path: "/dashboard", icon: Home        },
    { label: "Claims",       path: "/insurance", icon: ClipboardList},
    { label: "Audit Log",    path: "/audit",     icon: BarChart2   },
  ],
  pharmacy: [
    { label: "Dashboard",    path: "/dashboard", icon: Home        },
    { label: "Drug Chain",   path: "/drugs",     icon: Pill        },
    { label: "Audit Log",    path: "/audit",     icon: BarChart2   },
  ],
};

const roleColors = {
  patient: "text-primary-400",
  doctor:  "text-emerald-400",
  insurance: "text-yellow-400",
  pharmacy:  "text-pink-400",
};

const roleBg = {
  patient: "bg-primary-500/20 border-primary-500/30",
  doctor:  "bg-emerald-500/20 border-emerald-500/30",
  insurance: "bg-yellow-500/20 border-yellow-500/30",
  pharmacy:  "bg-pink-500/20 border-pink-500/30",
};

export default function Sidebar({ children }) {
  const [collapsed,   setCollapsed]   = useState(false);
  const [mobileOpen,  setMobileOpen]  = useState(false);
  const { user, logout }  = useAuth();
  const { address }       = useWeb3();
  const navigate          = useNavigate();
  const location          = useLocation();

  const navItems = navConfig[user?.role] || navConfig.patient;

  const handleNav = (path) => {
    navigate(path);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className={`h-full flex flex-col bg-dark-800 border-r border-white/10 transition-all duration-300 ${collapsed ? "w-20" : "w-64"}`}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-emerald-500 flex items-center justify-center flex-shrink-0">
          <Heart size={20} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <div className="text-white font-bold text-sm leading-tight">HealthChain</div>
            <div className="text-slate-500 text-xs">Decentralized Care</div>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="ml-auto p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors hidden lg:flex"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Role badge */}
      {!collapsed && user && (
        <div className={`mx-4 my-3 px-3 py-2 rounded-xl border text-xs font-semibold uppercase tracking-wider ${roleBg[user.role]} ${roleColors[user.role]}`}>
          {user.role} · {user.name}
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map(({ label, path, icon: Icon }) => {
          const active = location.pathname === path;
          return (
            <button
              key={path}
              onClick={() => handleNav(path)}
              className={`nav-item w-full ${active ? "active" : ""} ${collapsed ? "justify-center px-2" : ""}`}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span className="text-sm">{label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Wallet + Logout */}
      <div className="px-3 pb-4 space-y-2 border-t border-white/10 pt-3">
        {!collapsed && address && (
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="text-xs text-slate-500 mb-0.5">Connected Wallet</div>
            <div className="text-xs font-mono text-slate-300">{shortenAddr(address)}</div>
          </div>
        )}
        <button
          onClick={logout}
          className={`nav-item w-full text-red-400 hover:bg-red-500/10 hover:text-red-300 ${collapsed ? "justify-center px-2" : ""}`}
          title={collapsed ? "Logout" : undefined}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span className="text-sm">Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-dark-900">
      {/* Desktop sidebar */}
      <div className="hidden lg:block h-full flex-shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar */}
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-dark-800">
          <button onClick={() => setMobileOpen(true)} className="p-2 rounded-lg hover:bg-white/10 text-slate-400">
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary-600 to-emerald-500 flex items-center justify-center">
              <Heart size={14} className="text-white" />
            </div>
            <span className="text-white font-semibold text-sm">HealthChain</span>
          </div>
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
