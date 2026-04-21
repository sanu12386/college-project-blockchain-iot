const { expect } = require("chai");
const { ethers }  = require("hardhat");

describe("HealthCare DApp Contracts", function () {
  let patientIdentity, medicalRecords, prescription, insurance, drugAuth;
  let owner, patient1, doctor1, insurer1, pharmacy1;

  beforeEach(async function () {
    [owner, patient1, doctor1, insurer1, pharmacy1] = await ethers.getSigners();

    // Deploy all contracts
    const PatientIdentity = await ethers.getContractFactory("PatientIdentityAndConsent");
    patientIdentity = await PatientIdentity.deploy();

    const MedicalRecords = await ethers.getContractFactory("MedicalRecords");
    medicalRecords = await MedicalRecords.deploy(await patientIdentity.getAddress());

    const Prescription = await ethers.getContractFactory("PrescriptionAndDiagnosis");
    prescription = await Prescription.deploy(await patientIdentity.getAddress());

    const Insurance = await ethers.getContractFactory("InsuranceClaims");
    insurance = await Insurance.deploy(await patientIdentity.getAddress());

    const DrugAuth = await ethers.getContractFactory("DrugAuthenticity");
    drugAuth = await DrugAuth.deploy();
  });

  // ── PatientIdentityAndConsent ───────────────────────────────────────────────
  describe("PatientIdentityAndConsent", function () {
    it("Should register a patient", async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "QmTestCID");
      const p = await patientIdentity.patients(patient1.address);
      expect(p.name).to.equal("Alice");
      expect(p.isRegistered).to.equal(true);
    });

    it("Should not register patient twice", async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "Qm");
      await expect(
        patientIdentity.connect(patient1).registerPatient("Alice2", 31, "B+", "Qm2")
      ).to.be.revertedWith("Patient already registered");
    });

    it("Should register a doctor", async function () {
      await patientIdentity.connect(doctor1).registerDoctor("Dr. Bob", "Cardiology", "LIC123");
      const d = await patientIdentity.doctors(doctor1.address);
      expect(d.name).to.equal("Dr. Bob");
      expect(d.isVerified).to.equal(true);
    });

    it("Should grant and revoke access", async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "Qm");
      await patientIdentity.connect(doctor1).registerDoctor("Dr. Bob", "Cardiology", "LIC123");

      // Grant
      await patientIdentity.connect(patient1).grantAccess(doctor1.address);
      expect(await patientIdentity.checkAccess(patient1.address, doctor1.address)).to.equal(true);

      // Revoke
      await patientIdentity.connect(patient1).revokeAccess(doctor1.address);
      expect(await patientIdentity.checkAccess(patient1.address, doctor1.address)).to.equal(false);
    });
  });

  // ── MedicalRecords ─────────────────────────────────────────────────────────
  describe("MedicalRecords", function () {
    beforeEach(async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "Qm");
    });

    it("Patient can upload their own record", async function () {
      const tx = await medicalRecords.connect(patient1).uploadRecord(
        patient1.address, "QmFileCID", "Lab Report", "Blood test"
      );
      const receipt = await tx.wait();
      expect(receipt.status).to.equal(1);
      const total = await medicalRecords.getTotalRecords();
      expect(total).to.equal(1n);
    });

    it("Unauthorized doctor cannot upload", async function () {
      await patientIdentity.connect(doctor1).registerDoctor("Dr. Bob", "Cardiology", "LIC");
      await expect(
        medicalRecords.connect(doctor1).uploadRecord(patient1.address, "QmCID", "Scan", "")
      ).to.be.revertedWith("Not authorized");
    });

    it("Authorized doctor can upload", async function () {
      await patientIdentity.connect(doctor1).registerDoctor("Dr. Bob", "Cardiology", "LIC");
      await patientIdentity.connect(patient1).grantAccess(doctor1.address);
      const tx = await medicalRecords.connect(doctor1).uploadRecord(patient1.address, "QmCID", "Scan", "MRI");
      const receipt = await tx.wait();
      expect(receipt.status).to.equal(1);
    });
  });

  // ── PrescriptionAndDiagnosis ───────────────────────────────────────────────
  describe("PrescriptionAndDiagnosis", function () {
    beforeEach(async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "Qm");
      await patientIdentity.connect(doctor1).registerDoctor("Dr. Bob", "Cardiology", "LIC");
      await patientIdentity.connect(patient1).grantAccess(doctor1.address);
    });

    it("Doctor can add prescription", async function () {
      await prescription.connect(doctor1).addPrescription(
        patient1.address, "Amoxicillin", "500mg", "7 days", "Take with food", ""
      );
      const ids = await prescription.getPatientPrescriptions(patient1.address);
      expect(ids.length).to.equal(1);
    });

    it("Doctor can add diagnosis", async function () {
      await prescription.connect(doctor1).addDiagnosis(
        patient1.address, "Hypertension", "Moderate", "Stage 1", ""
      );
      const ids = await prescription.getPatientDiagnoses(patient1.address);
      expect(ids.length).to.equal(1);
    });
  });

  // ── InsuranceClaims ────────────────────────────────────────────────────────
  describe("InsuranceClaims", function () {
    beforeEach(async function () {
      await patientIdentity.connect(patient1).registerPatient("Alice", 30, "A+", "Qm");
      await insurance.connect(owner).registerProvider(insurer1.address);
    });

    it("Patient can submit a claim", async function () {
      await insurance.connect(patient1).submitClaim(
        insurer1.address, "Hospitalization", ethers.parseEther("0.5"), "QmDoc"
      );
      const ids = await insurance.getPatientClaims(patient1.address);
      expect(ids.length).to.equal(1);
    });

    it("Provider can approve claim", async function () {
      await insurance.connect(patient1).submitClaim(insurer1.address, "Surgery", 1000n, "Qm");
      await insurance.connect(insurer1).updateClaimStatus(1, 2, "");  // 2 = Approved
      const claim = await insurance.claims(1);
      expect(Number(claim.status)).to.equal(2);
    });
  });

  // ── DrugAuthenticity ───────────────────────────────────────────────────────
  describe("DrugAuthenticity", function () {
    beforeEach(async function () {
      await drugAuth.connect(pharmacy1).selfRegister("Pharmacy");
    });

    it("Pharmacy can register a drug batch", async function () {
      const now    = Math.floor(Date.now() / 1000);
      const expiry = now + 365 * 86400;
      const tx = await drugAuth.connect(pharmacy1).registerDrugBatch(
        "Paracetamol", "PharmaCo", 1000, now, expiry, ""
      );
      const receipt = await tx.wait();
      expect(receipt.status).to.equal(1);
    });

    it("Anyone can verify a drug batch", async function () {
      const now = Math.floor(Date.now() / 1000);
      await drugAuth.connect(pharmacy1).registerDrugBatch("Aspirin", "Co", 500, now, now+86400*365, "");
      const result = await drugAuth.verifyDrug(1);
      expect(result.isAuthentic).to.equal(true);
      expect(result.drugName).to.equal("Aspirin");
    });

    it("Supply chain can be updated", async function () {
      const now = Math.floor(Date.now() / 1000);
      await drugAuth.connect(pharmacy1).registerDrugBatch("Drug", "Co", 100, now, now+86400*365, "");
      await drugAuth.connect(pharmacy1).updateSupplyChain(1, "Distributor X", 2, "Warehouse A", "In transit");
      const chain = await drugAuth.getSupplyChain(1);
      expect(chain.length).to.equal(2); // manufactured + update
    });
  });
});
