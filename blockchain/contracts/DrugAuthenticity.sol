// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title DrugAuthenticity
 * @dev Tracks drug supply chain from manufacturer to patient; each step on blockchain
 */
contract DrugAuthenticity {

    // ─── Enums ─────────────────────────────────────────────────────────────────

    enum DrugStatus {
        Manufactured,
        InTransit,
        AtDistributor,
        AtPharmacy,
        Dispensed,
        Recalled
    }

    // ─── Structs ───────────────────────────────────────────────────────────────

    struct DrugBatch {
        uint256 batchId;
        string drugName;
        string manufacturer;
        address manufacturerAddress;
        uint256 quantity;
        uint256 manufacturedDate;
        uint256 expiryDate;
        string batchCID;            // IPFS CID for detailed batch info
        DrugStatus currentStatus;
        bool isAuthentic;
    }

    struct SupplyChainStep {
        uint256 batchId;
        address actor;              // who performed this step
        string actorName;
        string actorRole;           // "Manufacturer", "Distributor", "Pharmacy", "Patient"
        DrugStatus status;
        string location;
        string notes;
        uint256 timestamp;
    }

    // ─── State Variables ───────────────────────────────────────────────────────

    address public owner;
    uint256 private batchCounter;

    mapping(uint256 => DrugBatch) public drugBatches;           // batchId → DrugBatch
    mapping(uint256 => SupplyChainStep[]) public supplyChain;   // batchId → steps[]
    mapping(address => bool) public authorizedActors;            // registered supply chain actors
    mapping(address => string) public actorRoles;               // address → role name

    address[] public allActors;

    // ─── Events ────────────────────────────────────────────────────────────────

    event BatchRegistered(
        uint256 indexed batchId,
        string drugName,
        address indexed manufacturer,
        uint256 quantity,
        uint256 timestamp
    );

    event SupplyChainUpdated(
        uint256 indexed batchId,
        address indexed actor,
        DrugStatus newStatus,
        string location,
        uint256 timestamp
    );

    event DrugRecalled(uint256 indexed batchId, string reason, uint256 timestamp);

    event ActorRegistered(address indexed actor, string role, uint256 timestamp);

    // ─── Modifiers ─────────────────────────────────────────────────────────────

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedActors[msg.sender], "Not an authorized supply chain actor");
        _;
    }

    // ─── Constructor ───────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
        // Auto-register owner as manufacturer
        authorizedActors[msg.sender] = true;
        actorRoles[msg.sender] = "Admin";
        allActors.push(msg.sender);
    }

    // ─── Actor Management ──────────────────────────────────────────────────────

    /**
     * @dev Register a supply chain actor (manufacturer, distributor, pharmacy)
     */
    function registerActor(address _actor, string memory _role) external onlyOwner {
        require(!authorizedActors[_actor], "Actor already registered");
        authorizedActors[_actor] = true;
        actorRoles[_actor] = _role;
        allActors.push(_actor);
        emit ActorRegistered(_actor, _role, block.timestamp);
    }

    /**
     * @dev Self-register as a supply chain actor (simplified for demo)
     */
    function selfRegister(string memory _role) external {
        require(!authorizedActors[msg.sender], "Already registered");
        authorizedActors[msg.sender] = true;
        actorRoles[msg.sender] = _role;
        allActors.push(msg.sender);
        emit ActorRegistered(msg.sender, _role, block.timestamp);
    }

    // ─── Drug Batch Functions ──────────────────────────────────────────────────

    /**
     * @dev Manufacturer registers a new drug batch
     */
    function registerDrugBatch(
        string memory _drugName,
        string memory _manufacturer,
        uint256 _quantity,
        uint256 _manufacturedDate,
        uint256 _expiryDate,
        string memory _batchCID
    ) external onlyAuthorized returns (uint256) {

        batchCounter++;
        uint256 newId = batchCounter;

        drugBatches[newId] = DrugBatch({
            batchId: newId,
            drugName: _drugName,
            manufacturer: _manufacturer,
            manufacturerAddress: msg.sender,
            quantity: _quantity,
            manufacturedDate: _manufacturedDate,
            expiryDate: _expiryDate,
            batchCID: _batchCID,
            currentStatus: DrugStatus.Manufactured,
            isAuthentic: true
        });

        // Record first supply chain step
        supplyChain[newId].push(SupplyChainStep({
            batchId: newId,
            actor: msg.sender,
            actorName: _manufacturer,
            actorRole: "Manufacturer",
            status: DrugStatus.Manufactured,
            location: "Manufacturing Plant",
            notes: "Drug batch manufactured and registered",
            timestamp: block.timestamp
        }));

        emit BatchRegistered(newId, _drugName, msg.sender, _quantity, block.timestamp);
        return newId;
    }

    /**
     * @dev Update supply chain step (transfer, delivery, etc.)
     */
    function updateSupplyChain(
        uint256 _batchId,
        string memory _actorName,
        DrugStatus _newStatus,
        string memory _location,
        string memory _notes
    ) external onlyAuthorized {

        require(drugBatches[_batchId].batchId > 0, "Batch not found");
        require(drugBatches[_batchId].currentStatus != DrugStatus.Recalled,
                "Cannot update recalled batch");

        drugBatches[_batchId].currentStatus = _newStatus;

        supplyChain[_batchId].push(SupplyChainStep({
            batchId: _batchId,
            actor: msg.sender,
            actorName: _actorName,
            actorRole: actorRoles[msg.sender],
            status: _newStatus,
            location: _location,
            notes: _notes,
            timestamp: block.timestamp
        }));

        emit SupplyChainUpdated(_batchId, msg.sender, _newStatus, _location, block.timestamp);
    }

    /**
     * @dev Recall a drug batch (manufacturer or admin)
     */
    function recallBatch(uint256 _batchId, string memory _reason) external onlyAuthorized {
        require(drugBatches[_batchId].batchId > 0, "Batch not found");
        drugBatches[_batchId].currentStatus = DrugStatus.Recalled;
        drugBatches[_batchId].isAuthentic = false;

        emit DrugRecalled(_batchId, _reason, block.timestamp);
    }

    // ─── View Functions ────────────────────────────────────────────────────────

    /**
     * @dev Anyone can verify drug authenticity
     */
    function verifyDrug(uint256 _batchId) external view returns (
        bool isAuthentic,
        string memory drugName,
        DrugStatus status,
        uint256 expiryDate
    ) {
        DrugBatch memory batch = drugBatches[_batchId];
        require(batch.batchId > 0, "Batch not found");

        bool notExpired = block.timestamp < batch.expiryDate;
        return (
            batch.isAuthentic && notExpired,
            batch.drugName,
            batch.currentStatus,
            batch.expiryDate
        );
    }

    /**
     * @dev Get full supply chain history for a batch
     */
    function getSupplyChain(uint256 _batchId) external view returns (SupplyChainStep[] memory) {
        return supplyChain[_batchId];
    }

    function getTotalBatches() external view returns (uint256) {
        return batchCounter;
    }
}
