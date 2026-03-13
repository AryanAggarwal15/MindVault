import mongoose from "mongoose";
import multer from "multer";
import Content from "./content.model.js";
import { GridFSBucket } from "mongodb";
import fs from "fs";
import axios from "axios";
import { create } from "ipfs-http-client";

// Temporary upload folder
const upload = multer({ dest: "uploads/" });

// IPFS client setup (using Pinata)
let ipfsClient;
try {
  ipfsClient = create({
    host: 'api.pinata.cloud',
    port: 443,
    protocol: 'https',
    headers: {
      pinata_api_key: process.env.PINATA_API_KEY,
      pinata_secret_api_key: process.env.PINATA_SECRET_API_KEY,
    },
  });
} catch (error) {
  console.warn("IPFS client initialization failed:", error.message);
}

// Upload file to IPFS using Pinata
async function uploadToIPFS(filePath, fileName) {
  try {
    if (!process.env.PINATA_API_KEY || !process.env.PINATA_SECRET_API_KEY) {
      throw new Error("Pinata API keys not configured");
    }

    const fileContent = fs.readFileSync(filePath);
    const FormData = (await import('form-data')).default;
    const formData = new FormData();

    formData.append('file', fileContent, {
      filename: fileName,
      contentType: 'application/octet-stream'
    });

    const response = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', formData, {
      headers: {
        ...formData.getHeaders(),
        pinata_api_key: process.env.PINATA_API_KEY,
        pinata_secret_api_key: process.env.PINATA_SECRET_API_KEY,
      },
    });

    console.log(`✅ Uploaded to IPFS: ${response.data.IpfsHash}`);
    return response.data.IpfsHash;
  } catch (error) {
    console.error("❌ IPFS upload failed:", error.response?.data || error.message);
    throw error;
  }
}

// Create and upload NFT metadata to IPFS using Pinata
async function uploadMetadataToIPFS(contentData) {
  try {
    if (!process.env.PINATA_API_KEY || !process.env.PINATA_SECRET_API_KEY) {
      throw new Error("Pinata API keys not configured");
    }

    const metadata = {
      name: contentData.title,
      description: `Original content with ${contentData.originalityScore}% originality score`,
      originalityScore: contentData.originalityScore,
      createdAt: contentData.createdAt,
      creator: contentData.author,
      attributes: [
        {
          trait_type: "Originality Score",
          value: contentData.originalityScore
        },
        {
          trait_type: "Status",
          value: contentData.status
        }
      ]
    };

    const response = await axios.post('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      pinataContent: metadata,
      pinataMetadata: {
        name: `${contentData.title}-metadata.json`
      }
    }, {
      headers: {
        pinata_api_key: process.env.PINATA_API_KEY,
        pinata_secret_api_key: process.env.PINATA_SECRET_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    console.log(`✅ Metadata uploaded to IPFS: ${response.data.IpfsHash}`);
    return response.data.IpfsHash;
  } catch (error) {
    console.error("❌ Metadata upload failed:", error.response?.data || error.message);
    throw error;
  }
}

// Upload file + AI Detection (Copyleaks v2)
export const uploadContent = async (req, res) => {
  try {
    const file = req.file;
    const title = req.body.title || (file ? file.originalname : "Untitled");

    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const conn = mongoose.connection;
    if (!conn.db) return res.status(500).json({ message: "Database not connected" });

    const bucket = new GridFSBucket(conn.db, { bucketName: "uploads" });
    const filename = `${Date.now()}-${file.originalname}`;
    const uploadStream = bucket.openUploadStream(filename);
    const readStream = fs.createReadStream(file.path);
    readStream.pipe(uploadStream);

    uploadStream.on("finish", async () => {
      try {
        // Extract text (support txt / pdf)
        let extractedText = "";
        if (file.mimetype === "application/pdf") {
          const pdf = (await import("pdf-parse")).default;
          const dataBuffer = fs.readFileSync(file.path);
          const pdfData = await pdf(dataBuffer);
          extractedText = pdfData.text;
        } else {
          extractedText = fs.readFileSync(file.path, "utf8");
        }

        console.log(`📄 Extracted text length: ${extractedText.length} characters`);
        console.log(`📄 File type: ${file.mimetype}`);

        // Upload content to IPFS
        let contentCID;
        try {
          contentCID = await uploadToIPFS(file.path, file.originalname);
        } catch (ipfsError) {
          console.warn("⚠️ IPFS upload failed, proceeding without IPFS:", ipfsError.message);
          contentCID = filename; // Fallback to GridFS filename
        }

        // Step 1-3: AI Detection with error handling
        let originalityScore = null;
        let status = "Pending";

        try {
          // Validate text length (API requires minimum 40 characters)
          if (extractedText.length < 40) {
            console.warn(`⚠️ Text too short (${extractedText.length} chars), minimum 40 required. Proceeding with manual review.`);
            originalityScore = null;
            status = "Pending";
          } else if (!process.env.PINATA_API_KEY || !process.env.PINATA_SECRET_API_KEY ||
                     process.env.PINATA_API_KEY === 'your-pinata-api-key' ||
                     process.env.PINATA_SECRET_API_KEY === 'your-pinata-secret-api-key') {
            console.warn("⚠️ Pinata API keys not configured, proceeding with manual review.");
            originalityScore = null;
            status = "Pending";
          } else {
            // Truncate text to API limit (8,000 characters to be safe)
            const textToCheck = extractedText.length > 8000
              ? extractedText.substring(0, 8000)
              : extractedText;

            console.log(`📝 Original text length: ${extractedText.length}, Sending ${textToCheck.length} characters for plagiarism check`);
            console.log(`📝 Text preview: ${textToCheck.substring(0, 100)}...`);

            // Use RapidAPI plagiarism checker
            const plagiarismRes = await axios.post(
              'https://plagiarism-checker-and-auto-citation-generator-multi-lingual.p.rapidapi.com/plagiarism',
              {
                text: textToCheck,
                language: 'en',
                includeCitations: false,
                scrapeSources: false
              },
              {
                headers: {
                  'x-rapidapi-host': 'plagiarism-checker-and-auto-citation-generator-multi-lingual.p.rapidapi.com',
                  'x-rapidapi-key': process.env.RAPIDAPI_KEY,
                  'Content-Type': 'application/json'
                },
              }
            );

            // Interpret result - percentPlagiarism is the plagiarism percentage
            const plagiarismData = plagiarismRes.data;
            const plagiarismPercent = plagiarismData.percentPlagiarism || 0;

            // Originality score = 100 - plagiarism percentage
            originalityScore = Math.max(0, Math.min(100, 100 - plagiarismPercent));

            status = originalityScore > 10 ? "Approved" : "Rejected";

            console.log(`📊 Plagiarism: ${plagiarismPercent}%, Originality: ${originalityScore}%`);
          }
        } catch (aiError) {
          console.warn("⚠️ Plagiarism detection failed, proceeding with manual review:", aiError.message);
          if (aiError.response) {
            console.warn("API Response Status:", aiError.response.status);
            console.warn("API Response Data:", aiError.response.data);
          }
          // Fallback: Set as pending for manual review
          originalityScore = null;
          status = "Pending";
        }

        // Create metadata for IPFS
        let metadataCID = "placeholder_metadata_hash";
        if (contentCID && contentCID !== filename) {
          try {
            const contentData = {
              title,
              originalityScore,
              status,
              createdAt: new Date(),
              author: req.user?._id || null,
              contentCID
            };
            metadataCID = await uploadMetadataToIPFS(contentData);
          } catch (metadataError) {
            console.warn("⚠️ Metadata upload failed:", metadataError.message);
          }
        }

        // Save in DB
        const newContent = new Content({
          title,
          cid: contentCID || filename, // Use IPFS CID if available, otherwise GridFS filename
          ipfsHash: contentCID, // Store IPFS content hash
          metadataHash: metadataCID, // Store IPFS metadata hash
          author: req.user?._id || null,
          originalityScore,
          status,
        });
        await newContent.save();

        fs.unlinkSync(file.path);

        res.json({
          message: "✅ Content uploaded & analyzed successfully",
          filename,
          originalityScore,
          status,
        });
      } catch (err) {
        console.error("⚠️ AI detection failed:", err.response?.data || err.message);
        res.status(500).json({
          message: "Error analyzing AI content",
          error: err.response?.data || err.message,
        });
      }
    });
  } catch (error) {
    console.error("❌ Upload failed:", error.message);
    res.status(500).json({ message: "Error uploading content", error: error.message });
  }
};

// Update content with NFT details after minting
export const updateNFT = async (req, res) => {
  try {
    const { contentId, tokenId, transactionHash } = req.body;

    if (!contentId || !tokenId || !transactionHash) {
      return res.status(400).json({ message: "contentId, tokenId, and transactionHash are required" });
    }

    // Parse tokenId (comes as string from frontend)
    const parsedTokenId = parseInt(tokenId, 10);
    if (isNaN(parsedTokenId)) {
      return res.status(400).json({ message: "Invalid tokenId format" });
    }

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Update the content
    content.tokenId = parsedTokenId;
    content.transactionHash = transactionHash;
    content.status = "Minted";
    await content.save();

    res.json({ message: "Content updated with NFT details successfully" });
  } catch (error) {
    console.error("Error updating NFT details:", error.message);
    res.status(500).json({ message: "Error updating NFT details", error: error.message });
  }
};

// Update content after listing NFT for sale
export const updateNFTListing = async (req, res) => {
  try {
    const { contentId, price, transactionHash } = req.body;

    if (!contentId || !price || !transactionHash) {
      return res.status(400).json({ message: "contentId, price, and transactionHash are required" });
    }

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Update content with listing info
    content.listingPrice = price;
    content.listingTransactionHash = transactionHash;
    content.status = "Listed";
    await content.save();

    res.json({ message: "Content listing updated successfully" });
  } catch (error) {
    console.error("Error updating NFT listing:", error.message);
    res.status(500).json({ message: "Error updating NFT listing", error: error.message });
  }
};

// Update content after NFT purchase
export const purchaseNFT = async (req, res) => {
  try {
    const { contentId, tokenId, buyer, transactionHash } = req.body;
    const userId = req.user._id; // Get user ID from authenticated request

    if (!contentId || !tokenId || !buyer || !transactionHash) {
      return res.status(400).json({ message: "contentId, tokenId, buyer, and transactionHash are required" });
    }

    // Parse tokenId (comes as string from frontend)
    const parsedTokenId = parseInt(tokenId, 10);
    if (isNaN(parsedTokenId)) {
      return res.status(400).json({ message: "Invalid tokenId format" });
    }

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Update content with purchase info
    content.buyer = userId; // Store user ID, not wallet address
    content.purchaseTransactionHash = transactionHash;
    content.status = "Sold";
    await content.save();

    res.json({ message: "Purchase recorded successfully" });
  } catch (error) {
    console.error("Error recording purchase:", error.message);
    res.status(500).json({ message: "Error recording purchase", error: error.message });
  }
};

// Manually approve or reject pending content (admin function)
export const reviewContent = async (req, res) => {
  try {
    const { contentId, action, originalityScore } = req.body; // action: 'approve' or 'reject'

    if (!contentId || !action) {
      return res.status(400).json({ message: "contentId and action are required" });
    }

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    if (action === 'approve') {
      content.status = "Approved";
      content.originalityScore = originalityScore || 95; // Default high score for manual approval
    } else if (action === 'reject') {
      content.status = "Rejected";
      content.originalityScore = originalityScore || 0;
    } else {
      return res.status(400).json({ message: "Invalid action. Use 'approve' or 'reject'" });
    }

    await content.save();

    res.json({
      message: `Content ${action}d successfully`,
      content: {
        _id: content._id,
        title: content.title,
        status: content.status,
        originalityScore: content.originalityScore
      }
    });
  } catch (error) {
    console.error("Error reviewing content:", error.message);
    res.status(500).json({ message: "Error reviewing content", error: error.message });
  }
};

// Delete content
export const deleteContent = async (req, res) => {
  try {
    const { contentId } = req.params;

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Check if user owns this content
    if (content.author && content.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only delete your own content" });
    }

    // If content is minted, we can still delete from database but NFT remains on blockchain
    if (content.status === "Minted") {
      console.warn(`Deleting minted content ${contentId} - NFT will remain on blockchain`);
    }

    // Delete from database
    await Content.findByIdAndDelete(contentId);

    res.json({ message: "Content deleted successfully" });
  } catch (error) {
    console.error("Error deleting content:", error.message);
    res.status(500).json({ message: "Error deleting content", error: error.message });
  }
};

// Get purchased NFTs for current user
export const getPurchasedNFTs = async (req, res) => {
  try {
    const userId = req.user._id; // From auth middleware

    const purchasedNFTs = await Content.find({
      buyer: userId,
      status: "Sold"
    }).sort({ createdAt: -1 });

    res.json(purchasedNFTs);
  } catch (error) {
    console.error("Error fetching purchased NFTs:", error.message);
    res.status(500).json({ message: "Error fetching purchased NFTs", error: error.message });
  }
};

// Export multer middleware
export const uploadMiddleware = upload.single("file");
