import express from "express";
const router = express.Router();
import { uploadContent, uploadMiddleware, updateNFT, updateNFTListing, purchaseNFT, getPurchasedNFTs, reviewContent, deleteContent } from "./content.controller.js";
import authMiddleware from "../auth/auth.middleware.js";
import Content from "./content.model.js";

// temporary without auth for testing
router.post("/upload", uploadMiddleware, uploadContent);

// ✅ List all uploaded contents (for dashboard)
router.get("/list", async (req, res) => {
  try {
    const contents = await Content.find().sort({ createdAt: -1 });
    res.json(contents);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching contents" });
  }
});

// ✅ Update content with NFT details after minting
router.post("/update-nft", updateNFT);

// ✅ Update content after listing NFT for sale
router.post("/list-nft", updateNFTListing);

// ✅ Record NFT purchase
router.post("/purchase", authMiddleware, purchaseNFT);

// ✅ Get purchased NFTs for current user
router.get("/purchased", authMiddleware, getPurchasedNFTs);

// ✅ Manually review pending content (admin)
router.post("/review", reviewContent);

// ✅ Delete content
router.delete("/:contentId", deleteContent);

export default router;
