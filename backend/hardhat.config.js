import "@nomicfoundation/hardhat-toolbox";
import dotenv from 'dotenv';
dotenv.config();

export default {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: { enabled: true, runs: 200 }
    }
  },
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 11155111,
      type: "http",
      timeout: 20000
    }
  },
  paths: {
    sources: "./contracts",
    artifacts: "./artifacts"
  }
};