import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import api from "../utils/api";
import toast from "react-hot-toast";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);   // { walletAddress, role, name }
  const [token,   setToken]   = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("hc_token");
    const savedUser = localStorage.getItem("hc_user");
    if (saved && savedUser) {
      setToken(saved);
      setUser(JSON.parse(savedUser));
      api.defaults.headers.common["Authorization"] = `Bearer ${saved}`;
    }
    setLoading(false);
  }, []);

  /**
   * Connect MetaMask and sign a nonce to authenticate
   */
  const login = useCallback(async () => {
    try {
      if (!window.ethereum) throw new Error("MetaMask not installed. Please install MetaMask.");

      // 1. Request accounts
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer  = await provider.getSigner();
      const address = await signer.getAddress();

      // 2. Get nonce from backend
      const { data } = await api.post("/auth/nonce", { walletAddress: address });

      // 3. Sign the message
      const signature = await signer.signMessage(data.message);

      // 4. Verify signature → get JWT
      const verifyRes = await api.post("/auth/verify", { walletAddress: address, signature });
      const { token: jwt, user: userData } = verifyRes.data;

      // 5. Persist
      localStorage.setItem("hc_token", jwt);
      localStorage.setItem("hc_user", JSON.stringify(userData));
      api.defaults.headers.common["Authorization"] = `Bearer ${jwt}`;

      setToken(jwt);
      setUser(userData);
      toast.success(`Welcome back, ${userData.name || address.slice(0, 6)}...`);
      return userData;
    } catch (err) {
      toast.error(err.message || "Login failed");
      throw err;
    }
  }, []);

  /**
   * Update user profile (role, name, etc.)
   */
  const register = useCallback(async (profileData) => {
    try {
      const { data } = await api.post("/auth/register", profileData);
      const updated = { ...user, ...data.user };
      localStorage.setItem("hc_user", JSON.stringify(updated));
      setUser(updated);
      toast.success("Profile registered successfully!");
      return data.user;
    } catch (err) {
      toast.error(err.response?.data?.error || "Registration failed");
      throw err;
    }
  }, [user]);

  const logout = useCallback(() => {
    localStorage.removeItem("hc_token");
    localStorage.removeItem("hc_user");
    delete api.defaults.headers.common["Authorization"];
    setToken(null);
    setUser(null);
    toast("Logged out", { icon: "👋" });
  }, []);

  const isAuthenticated = !!token && !!user;

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated, login, logout, register, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
