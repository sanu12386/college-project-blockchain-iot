# 🏥 Blockchain-Enabled IoT Framework for Secure and Intelligent Smart Healthcare Systems

A fully decentralized healthcare platform where patients control their medical data using Blockchain, IPFS, and IoT simulation.

## 🏗️ Architecture

```
healthcare-dapp/
├── blockchain/          # Solidity Smart Contracts + Hardhat
├── backend/             # Node.js + Express.js APIs
├── frontend/            # React.js + Tailwind CSS
└── README.md
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js + Tailwind CSS + Ethers.js |
| Backend | Node.js + Express.js + MongoDB |
| Blockchain | Solidity + Hardhat + Ethers.js |
| Storage | IPFS via Pinata |
| Auth | JWT + MetaMask |

## ⚙️ Prerequisites

- Node.js >= 18
- MongoDB (local or Atlas)
- MetaMask browser extension
- Pinata account (for IPFS)
- Git

## 🚀 Setup Instructions

### 1. Clone & Install Dependencies

```bash
# Install blockchain dependencies
cd blockchain
npm install

# Install backend dependencies
cd ../backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment Variables

**Backend** (`backend/.env`):
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/healthcaredb
JWT_SECRET=your_jwt_secret_key
PINATA_API_KEY=your_pinata_api_key
PINATA_SECRET_KEY=your_pinata_secret_key
ENCRYPTION_KEY=your_32_char_encryption_key
```

**Frontend** (`frontend/.env`):
```
REACT_APP_BACKEND_URL=http://localhost:5000
REACT_APP_PATIENT_CONTRACT=<deployed_address>
REACT_APP_MEDICAL_RECORDS_CONTRACT=<deployed_address>
REACT_APP_PRESCRIPTION_CONTRACT=<deployed_address>
REACT_APP_INSURANCE_CONTRACT=<deployed_address>
REACT_APP_DRUG_CONTRACT=<deployed_address>
```

### 3. Start Local Blockchain

```bash
cd blockchain
npx hardhat node
```

### 4. Deploy Smart Contracts

```bash
cd blockchain
npx hardhat run scripts/deploy.js --network localhost
```

Copy the deployed contract addresses to `frontend/.env`.

### 5. Start Backend

```bash
cd backend
npm run dev
```

### 6. Start Frontend

```bash
cd frontend
npm start
```

### 7. Connect MetaMask

- Open MetaMask → Add Network → Localhost 8545
- Import one of the test accounts from Hardhat node output

## 📋 User Roles

| Role | Capabilities |
|------|-------------|
| Patient | Register, upload records, grant/revoke access |
| Doctor | Request access, view records, add prescriptions |
| Insurance | Submit/approve claims |
| Pharmacy | Register drugs, track supply chain |

## 🔐 Security Features

- Files encrypted before IPFS upload (AES-256)
- Only IPFS CID stored on blockchain
- Smart contract role-based access control
- MetaMask wallet authentication

## 🌐 Testnet Deployment

```bash
cd blockchain
npx hardhat run scripts/deploy.js --network sepolia
```

Add Sepolia network config in `hardhat.config.js` with your RPC URL and private key.

## 📁 Smart Contracts

| Contract | Purpose |
|----------|---------|
| `PatientIdentityAndConsent.sol` | Patient registration + access control |
| `MedicalRecords.sol` | IPFS CID storage + retrieval |
| `PrescriptionAndDiagnosis.sol` | Doctor prescriptions |
| `InsuranceClaims.sol` | Insurance claim management |
| `DrugAuthenticity.sol` | Drug supply chain tracking |
