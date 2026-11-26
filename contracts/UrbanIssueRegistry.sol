// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract UrbanIssueRegistry {
    enum Status { Reported, Assigned, InProgress, Resolved, Closed }

    struct Issue {
        string issueId;
        string issueType;
        string location;
        string description;
        string reportDate;
        string priority;
        string reportedBy;
        string assignedTo;
        Status status;
        address reporter;
        uint256 createdAt;
        bool exists;
    }

    struct HistoryEntry {
        uint256 timestamp;
        Status status;
        string assignedTo;
        string comment;
        address actor;
    }

    address public municipality;
    string[] private issueIds;
    mapping(string => Issue) private issues;
    mapping(string => HistoryEntry[]) private histories;

    event IssueReported(string issueId, address indexed reporter);
    event IssueAssigned(string issueId, string team, address indexed actor);
    event IssueStatusChanged(string issueId, Status status, address indexed actor);

    modifier onlyMunicipality() {
        require(msg.sender == municipality, "Reserve a la municipalite");
        _;
    }

    constructor() {
        municipality = msg.sender;
    }

    function createIssue(
        string calldata issueId,
        string calldata issueType,
        string calldata location,
        string calldata description,
        string calldata reportDate,
        string calldata priority,
        string calldata reportedBy
    ) external {
        require(bytes(issueId).length > 0, "Identifiant obligatoire");
        require(!issues[issueId].exists, "Signalement deja existant");
        require(bytes(issueType).length > 0, "Type obligatoire");
        require(bytes(location).length > 0, "Localisation obligatoire");
        require(bytes(description).length > 0, "Description obligatoire");
        require(bytes(reportDate).length > 0, "Date obligatoire");
        require(bytes(reportedBy).length > 0, "Declarant obligatoire");
        require(
            keccak256(bytes(priority)) == keccak256(bytes("Low")) ||
            keccak256(bytes(priority)) == keccak256(bytes("Medium")) ||
            keccak256(bytes(priority)) == keccak256(bytes("High")),
            "Priorite invalide"
        );

        issues[issueId] = Issue({
            issueId: issueId,
            issueType: issueType,
            location: location,
            description: description,
            reportDate: reportDate,
            priority: priority,
            reportedBy: reportedBy,
            assignedTo: "",
            status: Status.Reported,
            reporter: msg.sender,
            createdAt: block.timestamp,
            exists: true
        });
        issueIds.push(issueId);
        _addHistory(issueId, Status.Reported, "", "Signalement cree");
        emit IssueReported(issueId, msg.sender);
    }

    function assignIssue(
        string calldata issueId,
        string calldata team,
        string calldata comment
    ) external onlyMunicipality {
        Issue storage issue = _requireIssue(issueId);
        require(issue.status == Status.Reported, "Signalement deja affecte");
        require(bytes(team).length > 0, "Equipe obligatoire");
        issue.assignedTo = team;
        issue.status = Status.Assigned;
        _addHistory(issueId, Status.Assigned, team, comment);
        emit IssueAssigned(issueId, team, msg.sender);
    }

    function updateStatus(
        string calldata issueId,
        Status newStatus,
        string calldata comment
    ) external onlyMunicipality {
        Issue storage issue = _requireIssue(issueId);
        require(issue.status >= Status.Assigned, "Affectation requise");
        require(
            uint8(newStatus) == uint8(issue.status) + 1 && newStatus <= Status.Closed,
            "Transition de statut invalide"
        );
        issue.status = newStatus;
        _addHistory(issueId, newStatus, issue.assignedTo, comment);
        emit IssueStatusChanged(issueId, newStatus, msg.sender);
    }

    function getIssue(string calldata issueId) external view returns (Issue memory) {
        require(issues[issueId].exists, "Signalement introuvable");
        return issues[issueId];
    }

    function getHistory(string calldata issueId) external view returns (HistoryEntry[] memory) {
        require(issues[issueId].exists, "Signalement introuvable");
        return histories[issueId];
    }

    function getIssueIds() external view returns (string[] memory) {
        return issueIds;
    }

    function _requireIssue(string memory issueId) internal view returns (Issue storage) {
        require(issues[issueId].exists, "Signalement introuvable");
        return issues[issueId];
    }

    function _addHistory(
        string memory issueId,
        Status status,
        string memory team,
        string memory comment
    ) internal {
        histories[issueId].push(HistoryEntry({
            timestamp: block.timestamp,
            status: status,
            assignedTo: team,
            comment: comment,
            actor: msg.sender
        }));
    }
}
