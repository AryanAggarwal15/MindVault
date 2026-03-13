import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ethers } from "ethers";
import toast, { Toaster } from "react-hot-toast";
import MindVaultNFT from "../contracts/MindVaultNFT.json";
import MindVaultMarketplace from "../contracts/MindVaultMarketplace.json";
import addresses from "../contracts/addresses.json";

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [showWalletPopup, setShowWalletPopup] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [file, setFile] = useState(null);
  const [contents, setContents] = useState([]);
  const [minting, setMinting] = useState({});
  const [listing, setListing] = useState({});
  const [showListModal, setShowListModal] = useState(false);
  const [selectedContent, setSelectedContent] = useState(null);
  const [listPrice, setListPrice] = useState("");
  const [deleting, setDeleting] = useState({});
  const [purchasedNFTs, setPurchasedNFTs] = useState([]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      navigate("/auth", { state: { mode: "login" } });
    } else {
      setUser(JSON.parse(storedUser));
      fetchContent();
      fetchPurchasedNFTs();
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setWalletAddress(null);
    navigate("/");
  };

  // ✅ Fixed connectWallet function for ethers v6+
  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum);

        // ✅ Request MetaMask connection explicitly
        await provider.send("eth_requestAccounts", []);

        const signer = await provider.getSigner();
        const address = await signer.getAddress();

        setWalletAddress(address);
        setShowWalletPopup(false);
        console.log("✅ Wallet connected:", address);
      } catch (error) {
        console.error("❌ Wallet connection failed:", error);
        alert("Failed to connect wallet. Please try again.");
      }
    } else {
      alert("MetaMask not detected! Please install it to continue.");
    }
  };

  // ✅ Upload file and trigger backend AI detection
  const handleUpload = async () => {
    if (!file) return alert("Please select a file first");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", file.name);

      const token = localStorage.getItem("token");

      const res = await fetch("http://localhost:5000/api/content/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        const statusMessage = data.status === "Pending"
          ? "File uploaded successfully and is under review!"
          : "File uploaded & analyzed successfully!";
        alert(`✅ ${statusMessage}`);
        fetchContent();
      } else {
        alert(`Upload failed: ${data.message}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error uploading content");
    }
  };

  // ✅ Fetch uploaded content list
  const fetchContent = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/content/list", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setContents(data);
    } catch (err) {
      console.error(err);
    }
  };

  // ✅ Fetch purchased NFTs
  const fetchPurchasedNFTs = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/content/purchased", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setPurchasedNFTs(data);
    } catch (err) {
      console.error(err);
    }
  };

  // ✅ Mint NFT from approved content
  const mintNFT = async (content) => {
    if (!walletAddress) {
      toast.error("Please connect your wallet first");
      return;
    }

    // Check if already minted
    if (content.tokenId) {
      toast.error("This content has already been minted");
      return;
    }

    // Check if contract is deployed (not placeholder address)
    if (addresses.MindVaultNFT.startsWith("0x123456")) {
      toast.error("Smart contracts not deployed yet. Please deploy contracts first.");
      return;
    }

    setMinting(prev => ({ ...prev, [content._id]: true }));

    try {
      toast.loading("Waiting for wallet approval...");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const nftContract = new ethers.Contract(
        addresses.MindVaultNFT,
        MindVaultNFT.abi,
        signer
      );

      // Use real IPFS hashes from the database
      const ipfsHash = content.ipfsHash || content.cid; // Fallback to cid if IPFS failed
      const metadataHash = content.metadataHash || "placeholder_metadata_hash";

      const tx = await nftContract.mintContent(
        ipfsHash,
        metadataHash,
        content.originalityScore || 0,
        walletAddress
      );

      toast.loading("Minting NFT on blockchain...");

      const receipt = await tx.wait();

      // Extract tokenId from Transfer event logs
      // Transfer(address indexed from, address indexed to, uint256 indexed tokenId)
      const tokenId = BigInt(receipt.logs[0].topics[3]).toString(); // topics[3] is the tokenId

      toast.success("NFT Minted Successfully!");

      // Update backend with tokenId
      const token = localStorage.getItem("token");
      await fetch("http://localhost:5000/api/content/update-nft", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contentId: content._id,
          tokenId: tokenId,
          transactionHash: receipt.hash
        })
      });

      fetchContent(); // Refresh content list

    } catch (error) {
      console.error("Minting failed:", error);
      toast.error("Minting failed: " + error.message);
    } finally {
      setMinting(prev => ({ ...prev, [content._id]: false }));
      toast.dismiss();
    }
  };

  // List NFT for sale on marketplace
  const listForSale = async (content) => {
    if (!walletAddress) {
      toast.error("Please connect your wallet first");
      return;
    }

    if (!listPrice || parseFloat(listPrice) <= 0) {
      toast.error("Please enter a valid price");
      return;
    }

    setListing(prev => ({ ...prev, [content._id]: true }));

    try {
      toast.loading("Preparing to list NFT...");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const nftContract = new ethers.Contract(
        addresses.MindVaultNFT,
        MindVaultNFT.abi,
        signer
      );
      const marketplaceContract = new ethers.Contract(
        addresses.MindVaultMarketplace,
        MindVaultMarketplace.abi,
        signer
      );

      // Check if marketplace is approved to transfer NFT
      const isApproved = await nftContract.isApprovedForAll(walletAddress, addresses.MindVaultMarketplace);
      
      if (!isApproved) {
        toast.loading("Approving marketplace...");
        const approveTx = await nftContract.setApprovalForAll(addresses.MindVaultMarketplace, true);
        await approveTx.wait();
      }

      // List the NFT
      const priceInWei = ethers.parseEther(listPrice);
      toast.loading("Listing NFT on marketplace...");
      
      const tx = await marketplaceContract.listItem(content.tokenId, priceInWei);
      const receipt = await tx.wait();

      toast.success("NFT listed successfully! 🎉");

      // Update backend
      const token = localStorage.getItem("token");
      if (token) {
        await fetch("http://localhost:5000/api/content/list-nft", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contentId: content._id,
            price: listPrice,
            transactionHash: receipt.hash
          })
        });
      }

      setShowListModal(false);
      setListPrice("");
      setSelectedContent(null);
      fetchContent();

    } catch (error) {
      console.error("Listing failed:", error);
      toast.error("Listing failed: " + (error.reason || error.message));
    } finally {
      setListing(prev => ({ ...prev, [content._id]: false }));
      toast.dismiss();
    }
  };

  const openListModal = (content) => {
    setSelectedContent(content);
    setShowListModal(true);
  };

  const deleteContent = async (content) => {
    if (!confirm(`Are you sure you want to delete "${content.title}"? ${content.status === 'Minted' ? 'Note: The NFT will remain on the blockchain.' : ''}`)) {
      return;
    }

    setDeleting(prev => ({ ...prev, [content._id]: true }));

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:5000/api/content/${content._id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        toast.success("Content deleted successfully");
        fetchContent(); // Refresh the content list
      } else {
        const error = await response.json();
        toast.error(`Delete failed: ${error.message}`);
      }
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Error deleting content");
    } finally {
      setDeleting(prev => ({ ...prev, [content._id]: false }));
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 relative overflow-hidden">
      {/* Animated Background Orbs */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-cyan-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse animation-delay-2000"></div>
        <div className="absolute top-40 left-1/2 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse animation-delay-4000"></div>
      </div>

      <div className="relative z-10">
        {/* Header */}
        <nav className="w-full flex items-center justify-between px-8 py-6 backdrop-blur-sm bg-slate-900/80 border-b border-slate-700">
          <Link to="/" className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-cyan-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xl">M</span>
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
              MindVault
            </h1>
          </Link>

          <div className="flex items-center gap-6">
            <Link
              to="/dashboard"
              className="text-slate-300 hover:text-cyan-400 transition-colors font-medium"
            >
              Dashboard
            </Link>
            <Link
              to="/marketplace"
              className="text-slate-300 hover:text-cyan-400 transition-colors font-medium"
            >
              Marketplace
            </Link>

            <div className="flex items-center gap-4 ml-6">
              <div className="text-right">
                <p className="text-slate-300 text-sm font-medium">{user?.name || "User"}</p>
                <p className="text-slate-400 text-xs">
                  {walletAddress
                    ? `${walletAddress.substring(0, 6)}...${walletAddress.substring(walletAddress.length - 4)}`
                    : "Wallet not connected"}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
              >
                Logout
              </button>
            </div>
          </div>
        </nav>

        <div className="max-w-7xl mx-auto px-8 py-8">
          {/* Welcome Section */}
          <div className="text-center mb-12">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-400 via-cyan-400 to-blue-400 bg-clip-text text-transparent mb-4">
              MindVault Dashboard
            </h1>
            <p className="text-slate-400 text-xl max-w-2xl mx-auto">
              Manage your digital content, mint NFTs, and track your collection in the decentralized knowledge marketplace
            </p>
          </div>

          {/* Wallet Connection CTA or Metrics Cards */}
          {!walletAddress ? (
            <div className="col-span-full bg-gradient-to-r from-purple-600/20 to-cyan-600/20 backdrop-blur-sm border border-purple-500/30 rounded-xl p-8 mb-12 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-cyan-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-white text-2xl font-bold mb-2">Connect Your Wallet</h3>
              <p className="text-slate-300 mb-6 max-w-md mx-auto">
                Connect your MetaMask wallet to start minting NFTs, listing content for sale, and participating in the marketplace.
              </p>
              <button
                onClick={() => setShowWalletPopup(true)}
                className="px-8 py-4 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
              >
                Connect MetaMask
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <div className="w-3 h-3 rounded-full bg-green-400"></div>
                </div>
                <h3 className="text-slate-300 text-sm font-medium mb-1">Wallet Status</h3>
                <p className="text-white text-2xl font-bold">Connected</p>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-cyan-500 to-cyan-600 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                </div>
                <h3 className="text-slate-300 text-sm font-medium mb-1">Welcome</h3>
                <p className="text-white text-2xl font-bold">{user?.name || "User"}</p>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                </div>
                <h3 className="text-slate-300 text-sm font-medium mb-1">Total Content</h3>
                <p className="text-white text-2xl font-bold">{contents.length}</p>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-colors">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  </div>
                </div>
                <h3 className="text-slate-300 text-sm font-medium mb-1">NFTs Owned</h3>
                <p className="text-white text-2xl font-bold">{purchasedNFTs.length}</p>
              </div>
            </div>
          )}

          {/* About Section */}
          <div className="bg-slate-800/30 backdrop-blur-sm border border-slate-700 rounded-xl p-8 mb-8">
            <div className="flex flex-col md:flex-row items-center justify-between">
              <div className="mb-6 md:mb-0">
                <h2 className="text-2xl font-bold text-white mb-2">Your Creative Hub</h2>
                <p className="text-slate-400 max-w-lg">
                  Upload your knowledge, get AI-powered originality verification, mint NFTs, and participate in the decentralized marketplace.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="px-4 py-2 bg-purple-600/20 border border-purple-500/30 rounded-full text-purple-300 text-sm font-medium">
                  AI-Powered
                </span>
                <span className="px-4 py-2 bg-cyan-600/20 border border-cyan-500/30 rounded-full text-cyan-300 text-sm font-medium">
                  Web3 Native
                </span>
                <span className="px-4 py-2 bg-blue-600/20 border border-blue-500/30 rounded-full text-blue-300 text-sm font-medium">
                  Decentralized
                </span>
              </div>
            </div>
          </div>

          {/* Upload Section */}
          <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-8 mb-8">
            <h3 className="text-xl font-bold text-white mb-6">Upload New Content</h3>
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-cyan-600 file:text-white hover:file:bg-cyan-700"
                />
              </div>
              <button
                onClick={handleUpload}
                className="px-8 py-3 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
              >
                Upload & Analyze
              </button>
            </div>
            <p className="text-slate-400 text-sm mt-3">
              Supported formats: PDF, TXT. Files will be analyzed for originality using AI.
            </p>
          </div>

          {/* Content Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* My Content Table */}
            <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6">
              <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                <svg className="w-6 h-6 mr-3 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                My Content
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left py-3 px-2 text-slate-300 font-medium">Title</th>
                      <th className="text-center py-3 px-2 text-slate-300 font-medium">Score</th>
                      <th className="text-center py-3 px-2 text-slate-300 font-medium">Status</th>
                      <th className="text-center py-3 px-2 text-slate-300 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contents.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center py-8 text-slate-400">
                          No content uploaded yet
                        </td>
                      </tr>
                    ) : (
                      contents.map((c) => {
                        console.log(`Content ${c.title}: status=${c.status}, tokenId=${c.tokenId}`);
                        return (
                          <tr key={c._id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                            <td className="py-4 px-2">
                              <span className="text-slate-300 font-medium truncate block max-w-xs">
                                {c.title}
                              </span>
                            </td>
                            <td className="py-4 px-2 text-center">
                              <span className="text-cyan-400 font-semibold">
                                {c.originalityScore ? `${c.originalityScore}%` : "-"}
                              </span>
                            </td>
                            <td className="py-4 px-2 text-center">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                c.status === "Approved"
                                  ? "bg-green-600/20 text-green-400"
                                  : c.status === "Rejected"
                                  ? "bg-red-600/20 text-red-400"
                                  : c.status === "Minted"
                                  ? "bg-purple-600/20 text-purple-400"
                                  : c.status === "Pending"
                                  ? "bg-yellow-600/20 text-yellow-400"
                                  : "bg-slate-600/20 text-slate-400"
                              }`}>
                                {c.status}
                              </span>
                            </td>
                            <td className="py-4 px-2">
                              <div className="flex flex-col gap-2">
                                {c.status === "Approved" && !c.tokenId && (
                                  <button
                                    onClick={() => mintNFT(c)}
                                    disabled={minting[c._id]}
                                    className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs rounded-lg transition-colors disabled:opacity-50"
                                  >
                                    {minting[c._id] ? "Minting..." : "Mint NFT"}
                                  </button>
                                )}
                                {c.status === "Minted" && (c.tokenId || c.tokenId === 0) && (
                                  <div className="flex flex-col gap-1">
                                    <span className="text-purple-400 text-xs font-medium">
                                      Token #{c.tokenId}
                                    </span>
                                    <button
                                      onClick={() => openListModal(c)}
                                      disabled={listing[c._id]}
                                      className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {listing[c._id] ? "Listing..." : "List for Sale"}
                                    </button>
                                  </div>
                                )}
                                <button
                                  onClick={() => deleteContent(c)}
                                  disabled={deleting[c._id]}
                                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded-lg transition-colors disabled:opacity-50"
                                >
                                  {deleting[c._id] ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Purchased NFTs Grid */}
            <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6">
              <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                <svg className="w-6 h-6 mr-3 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                Purchased NFTs
              </h3>

              {purchasedNFTs.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="w-16 h-16 mx-auto text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  <p className="text-slate-400 text-lg">No NFTs purchased yet</p>
                  <p className="text-slate-500 text-sm mt-2">Visit the marketplace to discover and buy unique content</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {purchasedNFTs.map((nft) => (
                    <div
                      key={nft._id}
                      className="bg-gradient-to-r from-slate-700/50 to-slate-600/50 border border-slate-600 rounded-lg p-4 hover:border-cyan-500/50 transition-colors"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h4 className="text-white font-semibold truncate flex-1 mr-4">
                          {nft.title}
                        </h4>
                        <span className="bg-green-600/20 border border-green-500/30 text-green-400 text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                          NFT #{nft.tokenId}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-3">
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Originality Score</p>
                          <p className="text-cyan-400 font-semibold">{nft.originalityScore}%</p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-xs mb-1">Purchased</p>
                          <p className="text-white font-semibold text-sm">
                            {new Date(nft.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-center">
                        <span className="bg-gradient-to-r from-green-600 to-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-full">
                          ✓ Owned
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Wallet Connection Modal */}
      {showWalletPopup && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-8 w-96 relative text-center">
            <h2 className="text-2xl font-bold mb-4 text-white">
              Connect Your Wallet
            </h2>
            <p className="text-slate-400 mb-6">
              Choose your wallet provider to connect with MindVault.
            </p>
            <button
              className="bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white py-3 w-full rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
              onClick={connectWallet}
            >
              MetaMask
            </button>
            <button
              onClick={() => setShowWalletPopup(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* List for Sale Modal */}
      {showListModal && selectedContent && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-8 w-96 relative">
            <h2 className="text-2xl font-bold mb-4 text-white">
              List NFT for Sale
            </h2>
            <p className="text-slate-400 mb-4">
              List <span className="font-semibold text-cyan-400">{selectedContent.title}</span> on the marketplace
            </p>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Price (ETH)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="0.1"
                value={listPrice}
                onChange={(e) => setListPrice(e.target.value)}
                className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
              />
              <p className="text-xs text-slate-500 mt-1">
                Platform fee: 2.5% • You'll receive: {listPrice ? (parseFloat(listPrice) * 0.975).toFixed(4) : "0"} ETH
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => listForSale(selectedContent)}
                disabled={listing[selectedContent._id] || !listPrice}
                className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white py-3 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {listing[selectedContent._id] ? "Listing..." : "List Now"}
              </button>
              <button
                onClick={() => {
                  setShowListModal(false);
                  setListPrice("");
                  setSelectedContent(null);
                }}
                className="flex-1 bg-slate-600 hover:bg-slate-700 text-slate-300 py-3 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
            </div>

            <button
              onClick={() => {
                setShowListModal(false);
                setListPrice("");
                setSelectedContent(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1e293b',
            color: '#f1f5f9',
            border: '1px solid #334155',
          },
        }}
      />
    </div>
  );
};

export default Dashboard;
