import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ethers } from "ethers";
import toast, { Toaster } from "react-hot-toast";
import MindVaultNFT from "../contracts/MindVaultNFT.json";
import MindVaultMarketplace from "../contracts/MindVaultMarketplace.json";
import addresses from "../contracts/addresses.json";

const Marketplace = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [walletAddress, setWalletAddress] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filterScore, setFilterScore] = useState(0);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    fetchListings();
    checkWalletConnection();
  }, []);

  const checkWalletConnection = async () => {
    if (window.ethereum) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.listAccounts();
        if (accounts.length > 0) {
          setWalletAddress(accounts[0].address);
        }
      } catch (error) {
        console.error("Error checking wallet:", error);
      }
    }
  };

  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        await provider.send("eth_requestAccounts", []);
        const signer = await provider.getSigner();
        const address = await signer.getAddress();
        setWalletAddress(address);
        toast.success("Wallet connected!");
      } catch (error) {
        console.error("Wallet connection failed:", error);
        toast.error("Failed to connect wallet");
      }
    } else {
      toast.error("MetaMask not detected!");
    }
  };

  const fetchListings = async () => {
    try {
      setLoading(true);
      
      // Fetch all minted content from backend
      const token = localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      const res = await fetch("http://localhost:5000/api/content/list", {
        headers
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch content: ${res.status} ${res.statusText}`);
      }

      const allContent = await res.json();
      console.log(`Fetched ${allContent.length} total content items from database`);
      
      // Filter content that has been minted (has tokenId)
      const mintedContent = allContent.filter(c => c.tokenId !== null && c.tokenId !== undefined);
      
      // Fetch blockchain listing data for each minted NFT
      if (window.ethereum && mintedContent.length > 0) {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const marketplaceContract = new ethers.Contract(
          addresses.MindVaultMarketplace,
          MindVaultMarketplace.abi,
          provider
        );
        
        const listingsWithDetails = await Promise.all(
          mintedContent.map(async (content) => {
            try {
              const listing = await marketplaceContract.getListing(content.tokenId);
              console.log(`Token ${content.tokenId} (${content.title}): active=${listing.active}, price=${listing.price.toString()}`);
              return {
                ...content,
                isListed: listing.active,
                price: listing.price,
                seller: listing.seller
              };
            } catch (error) {
              console.log(`Token ${content.tokenId} (${content.title}): ERROR - ${error.message}`);
              return {
                ...content,
                isListed: false,
                price: ethers.parseEther("0"),
                seller: ethers.ZeroAddress
              };
            }
          })
        );

        // Only show actively listed items (like OpenSea)
        const activeListings = listingsWithDetails.filter(l => l.isListed);
        console.log(`Total minted: ${mintedContent.length}, Active listings: ${activeListings.length}`);
        setListings(activeListings);
      } else {
        setListings([]);
      }
      
      setLoading(false);
    } catch (error) {
      console.error("Error fetching listings:", error);
      toast.error("Failed to load marketplace");
      setLoading(false);
    }
  };

  const purchaseNFT = async (listing) => {
    if (!walletAddress) {
      toast.error("Please connect your wallet first");
      return;
    }

    setPurchasing(prev => ({ ...prev, [listing._id]: true }));

    try {
      toast.loading("Preparing transaction...");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const marketplaceContract = new ethers.Contract(
        addresses.MindVaultMarketplace,
        MindVaultMarketplace.abi,
        signer
      );

      const tx = await marketplaceContract.buyItem(listing.tokenId, {
        value: listing.price
      });

      toast.loading("Processing purchase...");
      const receipt = await tx.wait();

      toast.success("Purchase successful! 🎉");

      // Update backend
      const token = localStorage.getItem("token");
      if (token) {
        await fetch("http://localhost:5000/api/content/purchase", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contentId: listing._id,
            tokenId: listing.tokenId,
            buyer: walletAddress,
            transactionHash: receipt.hash
          })
        });
      }

      // Refresh listings
      fetchListings();

    } catch (error) {
      console.error("Purchase failed:", error);
      toast.error("Purchase failed: " + (error.reason || error.message));
    } finally {
      setPurchasing(prev => ({ ...prev, [listing._id]: false }));
      toast.dismiss();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/");
  };

  // Filter listings based on search and score
  const filteredListings = listings.filter(listing => {
    const matchesSearch = listing.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesScore = listing.originalityScore >= filterScore;
    return matchesSearch && matchesScore;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" />

      {/* Header */}
      <nav className="bg-white shadow-md px-8 py-4 flex justify-between items-center">
        <Link to="/">
          <h1 className="text-3xl font-extrabold text-blue-900">MindVault</h1>
        </Link>
        
        <div className="flex items-center gap-6">
          <Link to="/dashboard" className="text-blue-600 font-semibold hover:underline">
            Dashboard
          </Link>
          <Link to="/marketplace" className="text-blue-600 font-semibold hover:underline">
            Marketplace
          </Link>
          
          {user ? (
            <>
              <span className="text-gray-700">Welcome, {user.name}</span>
              <button
                onClick={handleLogout}
                className="text-red-600 font-semibold hover:underline"
              >
                Logout
              </button>
            </>
          ) : (
            <button
              onClick={() => navigate("/auth")}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Login
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h2 className="text-4xl font-bold text-gray-900 mb-2">Knowledge Marketplace</h2>
          <p className="text-gray-600">Explore all minted content from the community and purchase original knowledge as NFTs</p>
        </div>

        {/* Wallet Connection Banner */}
        {!walletAddress && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 flex justify-between items-center">
            <div>
              <p className="text-yellow-800 font-semibold">Connect your wallet to purchase content</p>
              <p className="text-yellow-600 text-sm">You'll need MetaMask and Sepolia testnet ETH</p>
            </div>
            <button
              onClick={connectWallet}
              className="bg-yellow-600 text-white px-6 py-2 rounded-lg hover:bg-yellow-700"
            >
              Connect Wallet
            </button>
          </div>
        )}

        {/* Search and Filter */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search Content
              </label>
              <input
                type="text"
                placeholder="Search by title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Originality Score: {filterScore}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={filterScore}
                onChange={(e) => setFilterScore(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <p className="mt-4 text-gray-600">Loading marketplace...</p>
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-lg shadow-md">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <h3 className="mt-4 text-xl font-semibold text-gray-900">No content found</h3>
            <p className="mt-2 text-gray-600">
              {searchQuery || filterScore > 0
                ? "Try adjusting your filters"
                : "No minted content available yet. Be the first to upload and mint!"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredListings.map((listing) => (
              <div
                key={listing._id}
                className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow duration-300"
              >
                {/* Card Header */}
                <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-6">
                  <div className="flex justify-between items-start mb-2">
                    <span className="bg-white text-blue-600 text-xs font-bold px-3 py-1 rounded-full">
                      NFT #{listing.tokenId}
                    </span>
                    <span className="bg-green-400 text-white text-xs font-bold px-3 py-1 rounded-full">
                      {listing.originalityScore}% Original
                    </span>
                  </div>
                  <h3 className="text-white font-bold text-xl mt-4 line-clamp-2">
                    {listing.title}
                  </h3>
                </div>

                {/* Card Body */}
                <div className="p-6">
                  <div className="space-y-3 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Seller:</span>
                      <span className="text-gray-900 font-mono text-xs">
                        {listing.seller.substring(0, 6)}...{listing.seller.substring(38)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Created:</span>
                      <span className="text-gray-900">
                        {new Date(listing.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Price or Status */}
                  <div className="border-t pt-4 mb-4">
                    {listing.isListed ? (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600 text-sm">Price</span>
                        <span className="text-2xl font-bold text-blue-600">
                          {ethers.formatEther(listing.price)} ETH
                        </span>
                      </div>
                    ) : (
                      <div className="text-center">
                        <span className="bg-gray-100 text-gray-600 text-sm font-semibold px-3 py-1 rounded-full">
                          Not Listed for Sale
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Button */}
                  {listing.isListed ? (
                    <button
                      onClick={() => purchaseNFT(listing)}
                      disabled={!walletAddress || purchasing[listing._id] || listing.seller.toLowerCase() === walletAddress?.toLowerCase()}
                      className={`w-full py-3 rounded-lg font-semibold transition-colors ${
                        !walletAddress
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : listing.seller.toLowerCase() === walletAddress?.toLowerCase()
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : purchasing[listing._id]
                          ? "bg-blue-400 text-white cursor-wait"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {!walletAddress
                        ? "Connect Wallet"
                        : listing.seller.toLowerCase() === walletAddress?.toLowerCase()
                        ? "Your Listing"
                        : purchasing[listing._id]
                        ? "Processing..."
                        : "Purchase Now"}
                    </button>
                  ) : (
                    <div className="text-center">
                      <span className="text-gray-500 text-sm">Owned by creator</span>
                      <div className="mt-2 bg-green-100 text-green-700 text-xs font-semibold px-3 py-1 rounded-full inline-block">
                        Digital Ownership Verified ✓
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Marketplace;