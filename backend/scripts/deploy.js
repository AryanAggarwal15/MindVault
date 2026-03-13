import hardhat from "hardhat";
const { ethers } = hardhat;
import fs from "fs";
import path from "path";

async function main() {
  const signer = (await ethers.getSigners())[0];
  console.log("Deploying contracts with account:", signer.address);

  // Deploy MindVaultNFT
  const MindVaultNFT = await ethers.getContractFactory("MindVaultNFT");
  const nftContract = await MindVaultNFT.deploy();
  await nftContract.deployed(); // ✅ ethers v5
  const nftAddress = nftContract.address; // ✅ ethers v5
  console.log("✅ MindVaultNFT deployed to:", nftAddress);

  // Deploy MindVaultMarketplace
  const MindVaultMarketplace = await ethers.getContractFactory("MindVaultMarketplace");
  const marketplaceContract = await MindVaultMarketplace.deploy(nftAddress);
  await marketplaceContract.deployed(); // ✅ ethers v5
  const marketplaceAddress = marketplaceContract.address; // ✅ ethers v5
  console.log("✅ MindVaultMarketplace deployed to:", marketplaceAddress);

  // Save addresses to JSON file
  const addresses = {
    MindVaultNFT: nftAddress,
    MindVaultMarketplace: marketplaceAddress
  };

  fs.writeFileSync(
    path.join(process.cwd(), "contract-addresses.json"),
    JSON.stringify(addresses, null, 2)
  );
  console.log("Contract addresses saved to contract-addresses.json");

  // Copy ABIs to frontend
  const frontendContractsDir = path.join(process.cwd(), "../frontend/proofmind-frontend/src/contracts");
  if (!fs.existsSync(frontendContractsDir)) {
    fs.mkdirSync(frontendContractsDir, { recursive: true });
  }

  // Copy NFT ABI
  const nftArtifact = JSON.parse(fs.readFileSync(
    path.join(process.cwd(), "artifacts/contracts/MindVaultNFT.sol/MindVaultNFT.json"),
    "utf8"
  ));
  fs.writeFileSync(
    path.join(frontendContractsDir, "MindVaultNFT.json"),
    JSON.stringify(nftArtifact, null, 2)
  );

  // Copy Marketplace ABI
  const marketplaceArtifact = JSON.parse(fs.readFileSync(
    path.join(process.cwd(), "artifacts/contracts/MindVaultMarketplace.sol/MindVaultMarketplace.json"),
    "utf8"
  ));
  fs.writeFileSync(
    path.join(frontendContractsDir, "MindVaultMarketplace.json"),
    JSON.stringify(marketplaceArtifact, null, 2)
  );

  // Copy addresses
  fs.writeFileSync(
    path.join(frontendContractsDir, "addresses.json"),
    JSON.stringify(addresses, null, 2)
  );

  console.log("ABIs and addresses copied to frontend");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
