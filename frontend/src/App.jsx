import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Web3Provider } from "./context/Web3Context";

import Login            from "./pages/Login";
import Register         from "./pages/Register";
import PatientDashboard from "./pages/PatientDashboard";
import DoctorDashboard  from "./pages/DoctorDashboard";
import UploadRecords    from "./pages/UploadRecords";
import GrantAccess      from "./pages/GrantAccess";
import ViewRecords      from "./pages/ViewRecords";
import InsurancePanel   from "./pages/InsurancePanel";
import DrugVerification from "./pages/DrugVerification";
import IoTMonitor       from "./pages/IoTMonitor";
import AuditLog         from "./pages/AuditLog";

// ── Protected Route ───────────────────────────────────────────────────────────
function Protected({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="spinner" /></div>;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

// ── Dashboard router by role ──────────────────────────────────────────────────
function DashboardRouter() {
  const { user } = useAuth();
  if (user?.role === "patient")   return <PatientDashboard />;
  if (user?.role === "doctor")    return <DoctorDashboard  />;
  if (user?.role === "insurance") return <InsurancePanel   />;
  if (user?.role === "pharmacy")  return <DrugVerification />;
  return <PatientDashboard />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Web3Provider>
          <Routes>
            {/* Public */}
            <Route path="/"        element={<Login    />} />
            <Route path="/register" element={<Register />} />

            {/* Protected — all roles */}
            <Route path="/dashboard" element={<Protected><DashboardRouter /></Protected>} />
            <Route path="/upload"    element={<Protected roles={["patient","doctor"]}><UploadRecords /></Protected>} />
            <Route path="/records"   element={<Protected><ViewRecords /></Protected>} />
            <Route path="/access"    element={<Protected roles={["patient"]}><GrantAccess /></Protected>} />
            <Route path="/insurance" element={<Protected><InsurancePanel /></Protected>} />
            <Route path="/drugs"     element={<Protected><DrugVerification /></Protected>} />
            <Route path="/iot"       element={<Protected roles={["patient","doctor"]}><IoTMonitor /></Protected>} />
            <Route path="/audit"     element={<Protected><AuditLog /></Protected>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Web3Provider>
      </AuthProvider>
    </BrowserRouter>
  );
}
