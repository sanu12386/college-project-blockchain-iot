// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title PatientIdentityAndConsent
 * @dev Manages patient registration, identity on chain, and access control to medical records
 */
contract PatientIdentityAndConsent {
    // ─── Structs ───────────────────────────────────────────────────────────────

    struct Patient {
        address walletAddress;  // MetaMask wallet
        string name;
        uint256 age;
        string bloodGroup;
        string ipfsCID;         // Profile data CID on IPFS
        bool isRegistered;
        uint256 registeredAt;
    }

    struct Doctor {
        address walletAddress;
        string name;
        string specialization;
        string licenseNumber;
        bool isVerified;
        uint256 registeredAt;
    }

    struct AccessRequest {
        address doctor;
        address patient;
        bool isApproved;
        uint256 requestedAt;
        uint256 approvedAt;
    }

    // ─── State Variables ───────────────────────────────────────────────────────

    address public owner;                                 // Contract deployer (admin)

    mapping(address => Patient) public patients;          // wallet → Patient
    mapping(address => Doctor)  public doctors;           // wallet → Doctor
    mapping(address => address[]) public patientDoctors;  // patient → list of approved doctors

    // patient → doctor → access granted?
    mapping(address => mapping(address => bool)) public accessGranted;

    // patient → doctor → AccessRequest
    mapping(address => mapping(address => AccessRequest)) public accessRequests;

    address[] public allPatients;
    address[] public allDoctors;

    // ─── Events ────────────────────────────────────────────────────────────────

    event PatientRegistered(address indexed patient, string name, uint256 timestamp);
    event DoctorRegistered(address indexed doctor, string name, uint256 timestamp);
    event AccessRequested(address indexed doctor, address indexed patient, uint256 timestamp);
    event AccessGranted(address indexed patient, address indexed doctor, uint256 timestamp);
    event AccessRevoked(address indexed patient, address indexed doctor, uint256 timestamp);

    // ─── Modifiers ─────────────────────────────────────────────────────────────

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this");
        _;
    }

    modifier onlyRegisteredPatient() {
        require(patients[msg.sender].isRegistered, "Not a registered patient");
        _;
    }

    modifier onlyRegisteredDoctor() {
        require(doctors[msg.sender].isVerified, "Not a registered doctor");
        _;
    }

    // ─── Constructor ───────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
    }

    // ─── Patient Functions ─────────────────────────────────────────────────────

    /**
     * @dev Register a new patient; each wallet can register once
     */
    function registerPatient(
        string memory _name,
        uint256 _age,
        string memory _bloodGroup,
        string memory _ipfsCID
    ) external {
        require(!patients[msg.sender].isRegistered, "Patient already registered");

        patients[msg.sender] = Patient({
            walletAddress: msg.sender,
            name: _name,
            age: _age,
            bloodGroup: _bloodGroup,
            ipfsCID: _ipfsCID,
            isRegistered: true,
            registeredAt: block.timestamp
        });

        allPatients.push(msg.sender);
        emit PatientRegistered(msg.sender, _name, block.timestamp);
    }

    /**
     * @dev Update patient profile CID after re-upload
     */
    function updatePatientCID(string memory _newCID) external onlyRegisteredPatient {
        patients[msg.sender].ipfsCID = _newCID;
    }

    // ─── Doctor Functions ──────────────────────────────────────────────────────

    /**
     * @dev Register a new doctor (admin verifies after)
     */
    function registerDoctor(
        string memory _name,
        string memory _specialization,
        string memory _licenseNumber
    ) external {
        require(!doctors[msg.sender].isVerified, "Doctor already registered");
        // Simplified: auto-verify for demo; in production admin calls verifyDoctor()
        doctors[msg.sender] = Doctor({
            walletAddress: msg.sender,
            name: _name,
            specialization: _specialization,
            licenseNumber: _licenseNumber,
            isVerified: true,
            registeredAt: block.timestamp
        });

        allDoctors.push(msg.sender);
        emit DoctorRegistered(msg.sender, _name, block.timestamp);
    }

    /**
     * @dev Admin verifies a doctor (can be called separately)
     */
    function verifyDoctor(address _doctor) external onlyOwner {
        require(doctors[_doctor].walletAddress != address(0), "Doctor not found");
        doctors[_doctor].isVerified = true;
    }

    // ─── Access Control ────────────────────────────────────────────────────────

    /**
     * @dev Doctor requests access to a patient's records
     */
    function requestAccess(address _patient) external onlyRegisteredDoctor {
        require(patients[_patient].isRegistered, "Patient not found");
        require(!accessGranted[_patient][msg.sender], "Access already granted");

        accessRequests[_patient][msg.sender] = AccessRequest({
            doctor: msg.sender,
            patient: _patient,
            isApproved: false,
            requestedAt: block.timestamp,
            approvedAt: 0
        });

        emit AccessRequested(msg.sender, _patient, block.timestamp);
    }

    /**
     * @dev Patient grants access to a specific doctor
     */
    function grantAccess(address _doctor) external onlyRegisteredPatient {
        require(doctors[_doctor].isVerified, "Doctor not registered");
        require(!accessGranted[msg.sender][_doctor], "Access already granted");

        accessGranted[msg.sender][_doctor] = true;
        patientDoctors[msg.sender].push(_doctor);

        // Update request status if exists
        if (accessRequests[msg.sender][_doctor].requestedAt > 0) {
            accessRequests[msg.sender][_doctor].isApproved = true;
            accessRequests[msg.sender][_doctor].approvedAt = block.timestamp;
        }

        emit AccessGranted(msg.sender, _doctor, block.timestamp);
    }

    /**
     * @dev Patient revokes doctor's access
     */
    function revokeAccess(address _doctor) external onlyRegisteredPatient {
        require(accessGranted[msg.sender][_doctor], "No access to revoke");

        accessGranted[msg.sender][_doctor] = false;
        accessRequests[msg.sender][_doctor].isApproved = false;

        // Remove from patientDoctors array
        address[] storage docs = patientDoctors[msg.sender];
        for (uint i = 0; i < docs.length; i++) {
            if (docs[i] == _doctor) {
                docs[i] = docs[docs.length - 1];
                docs.pop();
                break;
            }
        }

        emit AccessRevoked(msg.sender, _doctor, block.timestamp);
    }

    // ─── View Functions ────────────────────────────────────────────────────────

    function checkAccess(address _patient, address _doctor) external view returns (bool) {
        return accessGranted[_patient][_doctor];
    }

    function getPatientDoctors(address _patient) external view returns (address[] memory) {
        return patientDoctors[_patient];
    }

    function getAllPatients() external view returns (address[] memory) {
        return allPatients;
    }

    function getAllDoctors() external view returns (address[] memory) {
        return allDoctors;
    }

    function isPatient(address _addr) external view returns (bool) {
        return patients[_addr].isRegistered;
    }

    function isDoctor(address _addr) external view returns (bool) {
        return doctors[_addr].isVerified;
    }
}
