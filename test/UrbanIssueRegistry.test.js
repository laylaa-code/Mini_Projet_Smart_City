const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("UrbanIssueRegistry", function () {
  let registry, mairie, citoyen, autre;
  const id = "CITY-2026-001";
  const data = [id, "StreetLight", "Avenue Mohammed V", "Lampadaire en panne", "2026-11-19", "High", "Citizen01"];

  beforeEach(async function () {
    [mairie, citoyen, autre] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("UrbanIssueRegistry");
    registry = await Factory.deploy();
    await registry.waitForDeployment();
  });

  async function creer() {
    return registry.connect(citoyen).createIssue(...data);
  }

  it("permet a un citoyen de creer et consulter un signalement", async function () {
    await expect(creer()).to.emit(registry, "IssueReported").withArgs(id, citoyen.address);
    const issue = await registry.getIssue(id);
    expect(issue.issueId).to.equal(id);
    expect(issue.status).to.equal(0n);
    expect(issue.reporter).to.equal(citoyen.address);
    expect(issue.assignedTo).to.equal("");
  });

  it("refuse un identifiant en double et les champs invalides", async function () {
    await creer();
    await expect(creer()).to.be.revertedWith("Signalement deja existant");
    await expect(registry.createIssue("", ...data.slice(1))).to.be.revertedWith("Identifiant obligatoire");
    await expect(registry.createIssue(id + "-2", data[1], data[2], data[3], data[4], "Urgent", data[6]))
      .to.be.revertedWith("Priorite invalide");
  });

  it("permet a la mairie d'affecter une equipe", async function () {
    await creer();
    await expect(registry.assignIssue(id, "UrbanTeam01", "Equipe envoyee"))
      .to.emit(registry, "IssueAssigned").withArgs(id, "UrbanTeam01", mairie.address);
    const issue = await registry.getIssue(id);
    expect(issue.assignedTo).to.equal("UrbanTeam01");
    expect(issue.status).to.equal(1n);
  });

  it("interdit au citoyen d'affecter ou de changer le statut", async function () {
    await creer();
    await expect(registry.connect(citoyen).assignIssue(id, "Equipe", "Test"))
      .to.be.revertedWith("Reserve a la municipalite");
    await registry.assignIssue(id, "UrbanTeam01", "");
    await expect(registry.connect(autre).updateStatus(id, 2, "Test"))
      .to.be.revertedWith("Reserve a la municipalite");
  });

  it("respecte l'ordre des statuts jusqu'a Closed", async function () {
    await creer();
    await registry.assignIssue(id, "UrbanTeam01", "Affectation");
    for (let status = 2; status <= 4; status++) {
      await expect(registry.updateStatus(id, status, "Intervention"))
        .to.emit(registry, "IssueStatusChanged").withArgs(id, BigInt(status), mairie.address);
    }
    expect((await registry.getIssue(id)).status).to.equal(4n);
  });

  it("refuse une transition incorrecte", async function () {
    await creer();
    await expect(registry.updateStatus(id, 2, "Trop tot"))
      .to.be.revertedWith("Affectation requise");
    await registry.assignIssue(id, "UrbanTeam01", "");
    await expect(registry.updateStatus(id, 4, "Saut"))
      .to.be.revertedWith("Transition de statut invalide");
    await expect(registry.assignIssue(id, "UrbanTeam02", "")).to.be.revertedWith("Signalement deja affecte");
  });

  it("conserve l'historique des interventions et les adresses", async function () {
    await creer();
    await registry.assignIssue(id, "UrbanTeam01", "Equipe choisie");
    await registry.updateStatus(id, 2, "Travail commence");
    const history = await registry.getHistory(id);
    expect(history.length).to.equal(3);
    expect(history[0].actor).to.equal(citoyen.address);
    expect(history[1].assignedTo).to.equal("UrbanTeam01");
    expect(history[1].comment).to.equal("Equipe choisie");
    expect(history[2].status).to.equal(2n);
    expect(history[2].actor).to.equal(mairie.address);
    expect(history[2].timestamp).to.be.greaterThan(0n);
  });

  it("liste les signalements et refuse les identifiants inconnus", async function () {
    await creer();
    await registry.connect(autre).createIssue("CITY-2026-002", "Road", "Rue Exemple", "Nid de poule", "2026-11-19", "Low", "Citizen02");
    expect(await registry.getIssueIds()).to.deep.equal([id, "CITY-2026-002"]);
    await expect(registry.getIssue("CITY-INCONNU")).to.be.revertedWith("Signalement introuvable");
    await expect(registry.getHistory("CITY-INCONNU")).to.be.revertedWith("Signalement introuvable");
  });
});
