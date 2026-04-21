// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./PatientIdentityAndConsent.sol";

/**
 * @title MedicalRecords
 * @dev Stores encrypted medical record CIDs on-chain; actual file lives on IPFS
 */
contract MedicalRecords {

    // ─── Structs ───────────────────────────────────────────────────────────────

    struct MedicalRecord {
        uint256 id;
        address patient;
        address uploadedBy;      // could be patient or doctor
        string ipfsCID;          // encrypted file CID on IPFS
        string recordType;       // "Lab Report", "Prescription", "Scan", etc.
        string description;
        uint256 timestamp;
        bool isActive;
    }

    // ─── State Variables ───────────────────────────────────────────────────────

    PatientIdentityAndConsent public identityContract;
    uint256 private recordCounter;

    // patient address → array of record IDs
    mapping(address => uint256[]) public patientRecordIds;

    // record ID → MedicalRecord
    mapping(uint256 => MedicalRecord) public records;

    // ─── Events ────────────────────────────────────────────────────────────────

    event RecordUploaded(
        uint256 indexed recordId,
        address indexed patient,
        address indexed uploadedBy,
        string ipfsCID,
        string recordType,
        uint256 timestamp
    );

    event RecordDeactivated(uint256 indexed recordId, address indexed patient);

    // ─── Constructor ───────────────────────────────────────────────────────────

    constructor(address _identityContract) {
        identityContract = PatientIdentityAndConsent(_identityContract);
        recordCounter = 0;
    }

    // ─── Modifiers ─────────────────────────────────────────────────────────────

    modifier onlyPatientOrAuthorizedDoctor(address _patient) {
        bool isPatient = msg.sender == _patient;
        bool isDoctorWithAccess = identityContract.isDoctor(msg.sender) &&
                                  identityContract.checkAccess(_patient, msg.sender);
        require(isPatient || isDoctorWithAccess, "Not authorized");
        _;
    }

    // ─── Functions ─────────────────────────────────────────────────────────────

    /**
     * @dev Upload a new encrypted medical record CID for a patient
     * @param _patient     Patient wallet address
     * @param _ipfsCID     IPFS CID of the encrypted file
     * @param _recordType  Type of medical record
     * @param _description Short description
     */
    function uploadRecord(
        address _patient,
        string memory _ipfsCID,
        string memory _recordType,
        string memory _description
    ) external onlyPatientOrAuthorizedDoctor(_patient) returns (uint256) {

        require(identityContract.isPatient(_patient), "Patient not registered");
        require(bytes(_ipfsCID).length > 0, "CID cannot be empty");

        recordCounter++;
        uint256 newId = recordCounter;

        records[newId] = MedicalRecord({
            id: newId,
            patient: _patient,
            uploadedBy: msg.sender,
            ipfsCID: _ipfsCID,
            recordType: _recordType,
            description: _description,
            timestamp: block.timestamp,
            isActive: true
        });

        patientRecordIds[_patient].push(newId);

        emit RecordUploaded(newId, _patient, msg.sender, _ipfsCID, _recordType, block.timestamp);

        return newId;
    }

    /**
     * @dev Deactivate (soft-delete) a record; only patient can do this
     */
    function deactivateRecord(uint256 _recordId) external {
        MedicalRecord storage rec = records[_recordId];
        require(rec.patient == msg.sender, "Only patient can deactivate their records");
        require(rec.isActive, "Record already inactive");

        rec.isActive = false;
        emit RecordDeactivated(_recordId, msg.sender);
    }

    /**
     * @dev Retrieve all active record IDs for a patient
     */
    function getPatientRecordIds(address _patient) external view returns (uint256[] memory) {
        // Only patient or authorized doctor can view
        bool isPatient = msg.sender == _patient;
        bool isDoctorWithAccess = identityContract.isDoctor(msg.sender) &&
                                  identityContract.checkAccess(_patient, msg.sender);
        require(isPatient || isDoctorWithAccess, "Not authorized to view records");

        return patientRecordIds[_patient];
    }

    /**
     * @dev Get a specific record (caller must be patient or authorized doctor)
     */
    function getRecord(uint256 _recordId) external view returns (MedicalRecord memory) {
        MedicalRecord memory rec = records[_recordId];
        require(rec.patient != address(0), "Record not found");

        bool isPatient = msg.sender == rec.patient;
        bool isDoctorWithAccess = identityContract.isDoctor(msg.sender) &&
                                  identityContract.checkAccess(rec.patient, msg.sender);
        require(isPatient || isDoctorWithAccess, "Not authorized");

        return rec;
    }

    /**
     * @dev Total records in system
     */
    function getTotalRecords() external view returns (uint256) {
        return recordCounter;
    }
}
