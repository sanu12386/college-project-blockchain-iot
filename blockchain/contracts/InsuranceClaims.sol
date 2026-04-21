// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./PatientIdentityAndConsent.sol";

/**
 * @title InsuranceClaims
 * @dev Manages healthcare insurance claims on blockchain
 */
contract InsuranceClaims {

    // ─── Enums ─────────────────────────────────────────────────────────────────

    enum ClaimStatus { Pending, UnderReview, Approved, Rejected }

    // ─── Structs ───────────────────────────────────────────────────────────────

    struct InsuranceClaim {
        uint256 id;
        address patient;
        address insuranceProvider;
        string claimType;           // "Hospitalization", "Surgery", "Medication"
        uint256 claimAmount;        // in wei (or can be represented as fixed-point)
        string supportingDocCID;    // IPFS CID of supporting documents
        ClaimStatus status;
        string rejectionReason;
        uint256 submittedAt;
        uint256 resolvedAt;
    }

    // ─── State Variables ───────────────────────────────────────────────────────

    PatientIdentityAndConsent public identityContract;
    uint256 private claimCounter;

    mapping(uint256 => InsuranceClaim) public claims;
    mapping(address => uint256[]) public patientClaims;         // patient → claim IDs
    mapping(address => uint256[]) public providerClaims;        // provider → claim IDs
    mapping(address => bool) public insuranceProviders;          // registered providers

    address public owner;

    // ─── Events ────────────────────────────────────────────────────────────────

    event ClaimSubmitted(
        uint256 indexed claimId,
        address indexed patient,
        address indexed provider,
        string claimType,
        uint256 amount,
        uint256 timestamp
    );

    event ClaimStatusUpdated(
        uint256 indexed claimId,
        ClaimStatus newStatus,
        string reason,
        uint256 timestamp
    );

    event ProviderRegistered(address indexed provider, uint256 timestamp);

    // ─── Modifiers ─────────────────────────────────────────────────────────────

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyProvider() {
        require(insuranceProviders[msg.sender], "Not a registered insurance provider");
        _;
    }

    modifier onlyPatient() {
        require(identityContract.isPatient(msg.sender), "Not a registered patient");
        _;
    }

    // ─── Constructor ───────────────────────────────────────────────────────────

    constructor(address _identityContract) {
        identityContract = PatientIdentityAndConsent(_identityContract);
        owner = msg.sender;
    }

    // ─── Provider Management ───────────────────────────────────────────────────

    /**
     * @dev Register an insurance provider (admin only)
     */
    function registerProvider(address _provider) external onlyOwner {
        insuranceProviders[_provider] = true;
        emit ProviderRegistered(_provider, block.timestamp);
    }

    // ─── Claim Functions ───────────────────────────────────────────────────────

    /**
     * @dev Patient submits an insurance claim
     */
    function submitClaim(
        address _provider,
        string memory _claimType,
        uint256 _claimAmount,
        string memory _supportingDocCID
    ) external onlyPatient returns (uint256) {

        require(insuranceProviders[_provider], "Invalid insurance provider");

        claimCounter++;
        uint256 newId = claimCounter;

        claims[newId] = InsuranceClaim({
            id: newId,
            patient: msg.sender,
            insuranceProvider: _provider,
            claimType: _claimType,
            claimAmount: _claimAmount,
            supportingDocCID: _supportingDocCID,
            status: ClaimStatus.Pending,
            rejectionReason: "",
            submittedAt: block.timestamp,
            resolvedAt: 0
        });

        patientClaims[msg.sender].push(newId);
        providerClaims[_provider].push(newId);

        emit ClaimSubmitted(newId, msg.sender, _provider, _claimType, _claimAmount, block.timestamp);
        return newId;
    }

    /**
     * @dev Insurance provider updates claim status
     */
    function updateClaimStatus(
        uint256 _claimId,
        ClaimStatus _newStatus,
        string memory _reason
    ) external onlyProvider {

        InsuranceClaim storage claim = claims[_claimId];
        require(claim.insuranceProvider == msg.sender, "Not your claim to review");
        require(claim.status == ClaimStatus.Pending || claim.status == ClaimStatus.UnderReview,
                "Claim already resolved");
        require(_newStatus != ClaimStatus.Pending, "Cannot set back to Pending");

        claim.status = _newStatus;
        if (_newStatus == ClaimStatus.Rejected) {
            claim.rejectionReason = _reason;
        }
        claim.resolvedAt = (_newStatus == ClaimStatus.Approved || _newStatus == ClaimStatus.Rejected)
                            ? block.timestamp : 0;

        emit ClaimStatusUpdated(_claimId, _newStatus, _reason, block.timestamp);
    }

    // ─── View Functions ────────────────────────────────────────────────────────

    function getPatientClaims(address _patient) external view returns (uint256[] memory) {
        return patientClaims[_patient];
    }

    function getProviderClaims(address _provider) external view returns (uint256[] memory) {
        return providerClaims[_provider];
    }

    function getTotalClaims() external view returns (uint256) {
        return claimCounter;
    }
}
