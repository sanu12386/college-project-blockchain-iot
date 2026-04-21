import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import {
  getPatientContract,
  getMedicalRecordsContract,
  getPrescriptionContract,
  getInsuranceContract,
  getDrugContract,
} from "../utils/contracts";

const Web3Context = createContext(null);

export function Web3Provider({ children }) {
  const [provider,   setProvider]   = useState(null);
  const [signer,     setSigner]     = useState(null);
  const [address,    setAddress]    = useState(null);
  const [chainId,    setChainId]    = useState(null);
  const [connected,  setConnected]  = useState(false);

  // Contracts (signer-connected)
  const [patientContract,    setPatientContract]    = useState(null);
  const [medRecordsContract, setMedRecordsContract] = useState(null);
  const [prescContract,      setPrescContract]      = useState(null);
  const [insuranceContract,  setInsuranceContract]  = useState(null);
  const [drugContract,       setDrugContract]       = useState(null);

  const connect = useCallback(async () => {
    if (!window.ethereum) return;
    const _provider = new ethers.BrowserProvider(window.ethereum);
    const _signer   = await _provider.getSigner();
    const _address  = await _signer.getAddress();
    const network   = await _provider.getNetwork();

    setProvider(_provider);
    setSigner(_signer);
    setAddress(_address);
    setChainId(Number(network.chainId));
    setConnected(true);

    // Wire contracts
    setPatientContract(getPatientContract(_signer));
    setMedRecordsContract(getMedicalRecordsContract(_signer));
    setPrescContract(getPrescriptionContract(_signer));
    setInsuranceContract(getInsuranceContract(_signer));
    setDrugContract(getDrugContract(_signer));
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    // Auto-connect if already authorized
    window.ethereum.request({ method: "eth_accounts" }).then(accounts => {
      if (accounts.length > 0) connect();
    });

    // Listen for account / chain changes
    window.ethereum.on("accountsChanged", (accounts) => {
      if (accounts.length > 0) connect(); else setConnected(false);
    });
    window.ethereum.on("chainChanged", () => connect());

    return () => {
      window.ethereum?.removeAllListeners?.("accountsChanged");
      window.ethereum?.removeAllListeners?.("chainChanged");
    };
  }, [connect]);

  return (
    <Web3Context.Provider value={{
      provider, signer, address, chainId, connected,
      patientContract, medRecordsContract, prescContract, insuranceContract, drugContract,
      connect,
    }}>
      {children}
    </Web3Context.Provider>
  );
}

export const useWeb3 = () => {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used within Web3Provider");
  return ctx;
};
