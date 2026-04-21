// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./PatientIdentityAndConsent.sol";

/**
 * @title PrescriptionAndDiagnosis
 * @dev Allows verified doctors to store prescriptions and diagnoses on-chain
 */
contract PrescriptionAndDiagnosis {

    // ─── Structs ───────────────────────────────────────────────────────────────

    struct Prescription {
        uint256 id;
        address patient;
        address doctor;
        string medicineName;
        string dosage;          // e.g., "500mg twice daily"
        string duration;        // e.g., "7 days"
        string notes;
        string ipfsCID;         // Optional: detailed prescription PDF on IPFS
        uint256 issuedAt;
        bool isValid;           // doctor can invalidate if needed
    }

    struct Diagnosis {
        uint256 id;
        address patient;
        address doctor;
        string condition;       // Disease / condition name
        string severity;        // "Mild", "Moderate", "Severe"
        string description;
        string ipfsCID;         // Detailed report on IPFS
        uint256 diagnosedAt;
    }

    // ─── State Variables ───────────────────────────────────────────────────────

    PatientIdentityAndConsent public identityContract;

    uint256 private prescriptionCounter;
    uint256 private diagnosisCounter;

    mapping(uint256 => Prescription) public prescriptions;
    mapping(uint256 => Diagnosis) public diagnoses;

    // patient → list of prescription IDs
    mapping(address => uint256[]) public patientPrescriptions;
    // patient → list of diagnosis IDs
    mapping(address => uint256[]) public patientDiagnoses;

    // ─── Events ────────────────────────────────────────────────────────────────

    event PrescriptionAdded(
        uint256 indexed prescriptionId,
        address indexed patient,
        address indexed doctor,
        string medicineName,
        uint256 timestamp
    );

    event DiagnosisAdded(
        uint256 indexed diagnosisId,
        address indexed patient,
        address indexed doctor,
        string condition,
        uint256 timestamp
    );

    event PrescriptionInvalidated(uint256 indexed prescriptionId, address indexed doctor);

    // ─── Modifiers ─────────────────────────────────────────────────────────────

    modifier onlyAuthorizedDoctor(address _patient) {
        require(identityContract.isDoctor(msg.sender), "Not a registered doctor");
        require(
            identityContract.checkAccess(_patient, msg.sender),
            "No access to this patient's records"
        );
        _;
    }

    // ─── Constructor ───────────────────────────────────────────────────────────

    constructor(address _identityContract) {
        identityContract = PatientIdentityAndConsent(_identityContract);
    }

    // ─── Prescription Functions ────────────────────────────────────────────────

    /**
     * @dev Doctor adds a prescription for a patient
     */
    function addPrescription(
        address _patient,
        string memory _medicineName,
        string memory _dosage,
        string memory _duration,
        string memory _notes,
        string memory _ipfsCID
    ) external onlyAuthorizedDoctor(_patient) returns (uint256) {

        require(identityContract.isPatient(_patient), "Patient not registered");

        prescriptionCounter++;
        uint256 newId = prescriptionCounter;

        prescriptions[newId] = Prescription({
            id: newId,
            patient: _patient,
            doctor: msg.sender,
            medicineName: _medicineName,
            dosage: _dosage,
            duration: _duration,
            notes: _notes,
            ipfsCID: _ipfsCID,
            issuedAt: block.timestamp,
            isValid: true
        });

        patientPrescriptions[_patient].push(newId);

        emit PrescriptionAdded(newId, _patient, msg.sender, _medicineName, block.timestamp);
        return newId;
    }

    /**
     * @dev Invalidate a prescription (e.g., medicine changed)
     */
    function invalidatePrescription(uint256 _id) external {
        Prescription storage p = prescriptions[_id];
        require(p.doctor == msg.sender, "Only issuing doctor can invalidate");
        p.isValid = false;
        emit PrescriptionInvalidated(_id, msg.sender);
    }

    // ─── Diagnosis Functions ───────────────────────────────────────────────────

    /**
     * @dev Doctor records a diagnosis for a patient
     */
    function addDiagnosis(
        address _patient,
        string memory _condition,
        string memory _severity,
        string memory _description,
        string memory _ipfsCID
    ) external onlyAuthorizedDoctor(_patient) returns (uint256) {

        require(identityContract.isPatient(_patient), "Patient not registered");

        diagnosisCounter++;
        uint256 newId = diagnosisCounter;

        diagnoses[newId] = Diagnosis({
            id: newId,
            patient: _patient,
            doctor: msg.sender,
            condition: _condition,
            severity: _severity,
            description: _description,
            ipfsCID: _ipfsCID,
            diagnosedAt: block.timestamp
        });

        patientDiagnoses[_patient].push(newId);

        emit DiagnosisAdded(newId, _patient, msg.sender, _condition, block.timestamp);
        return newId;
    }

    // ─── View Functions ────────────────────────────────────────────────────────

    function getPatientPrescriptions(address _patient) external view returns (uint256[] memory) {
        bool isPatient = msg.sender == _patient;
        bool isDoctorWithAccess = identityContract.isDoctor(msg.sender) &&
                                  identityContract.checkAccess(_patient, msg.sender);
        require(isPatient || isDoctorWithAccess, "Not authorized");
        return patientPrescriptions[_patient];
    }

    function getPatientDiagnoses(address _patient) external view returns (uint256[] memory) {
        bool isPatient = msg.sender == _patient;
        bool isDoctorWithAccess = identityContract.isDoctor(msg.sender) &&
                                  identityContract.checkAccess(_patient, msg.sender);
        require(isPatient || isDoctorWithAccess, "Not authorized");
        return patientDiagnoses[_patient];
    }
}
