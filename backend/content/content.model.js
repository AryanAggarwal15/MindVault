// backend/content/content.model.js
import mongoose from "mongoose";

const ContentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  cid: { type: String, required: true }, // stores GridFS filename or IPFS CID
  ipfsHash: { type: String, default: null }, // IPFS content hash
  metadataHash: { type: String, default: null }, // IPFS metadata hash
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
  originalityScore: { type: Number, default: null },
  status: { type: String, enum: ["Pending", "Approved", "Rejected", "Minted", "Listed", "Sold"], default: "Pending" },
  tokenId: { type: Number, default: null },
  transactionHash: { type: String, default: null },
  listingPrice: { type: Number, default: null },
  listingTransactionHash: { type: String, default: null },
  buyer: { type: String, default: null },
  purchaseTransactionHash: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Content", ContentSchema);
