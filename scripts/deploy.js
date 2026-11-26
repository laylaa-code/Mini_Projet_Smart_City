const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [municipality] = await hre.ethers.getSigners();
  const Factory = await hre.ethers.getContractFactory("UrbanIssueRegistry");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const artifact = await hre.artifacts.readArtifact("UrbanIssueRegistry");
  const file = path.join(__dirname, "../frontend/src/contract.json");
  fs.writeFileSync(file, JSON.stringify({ address, abi: artifact.abi }, null, 2));

  console.log("Reseau : Hardhat Local (31337)");
  console.log("Compte municipal :", municipality.address);
  console.log("Adresse du contrat :", address);
  console.log("Adresse et ABI enregistrees dans frontend/src/contract.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
