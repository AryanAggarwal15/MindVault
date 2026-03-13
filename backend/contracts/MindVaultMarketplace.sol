// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract MindVaultMarketplace is ReentrancyGuard {
    struct Listing {
        uint256 tokenId;
        address seller;
        uint256 price;
        bool active;
    }

    IERC721 public nftContract;
    mapping(uint256 => Listing) public listings;
    mapping(address => uint256) public earnings;

    uint256 public constant PLATFORM_FEE = 25; // 2.5% = 25/1000
    uint256 public constant FEE_DENOMINATOR = 1000;

    event ItemListed(uint256 indexed tokenId, address indexed seller, uint256 price);
    event ItemSold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price);
    event ItemDelisted(uint256 indexed tokenId, address indexed seller);
    event EarningsWithdrawn(address indexed seller, uint256 amount);

    constructor(address _nftContract) {
        nftContract = IERC721(_nftContract);
    }

    function listItem(uint256 _tokenId, uint256 _price) external {
        require(nftContract.ownerOf(_tokenId) == msg.sender, "Not the owner");
        require(_price > 0, "Price must be greater than 0");
        require(!listings[_tokenId].active, "Already listed");

        // Transfer NFT to marketplace
        nftContract.transferFrom(msg.sender, address(this), _tokenId);

        listings[_tokenId] = Listing({
            tokenId: _tokenId,
            seller: msg.sender,
            price: _price,
            active: true
        });

        emit ItemListed(_tokenId, msg.sender, _price);
    }

    function buyItem(uint256 _tokenId) external payable nonReentrant {
        Listing memory listing = listings[_tokenId];
        require(listing.active, "Item not listed");
        require(msg.value == listing.price, "Incorrect price");

        // Calculate fees
        uint256 platformFee = (msg.value * PLATFORM_FEE) / FEE_DENOMINATOR;
        uint256 sellerAmount = msg.value - platformFee;

        // Update earnings
        earnings[listing.seller] += sellerAmount;
        earnings[address(this)] += platformFee; // Platform earnings

        // Transfer NFT to buyer
        nftContract.transferFrom(address(this), msg.sender, _tokenId);

        // Mark as sold
        listings[_tokenId].active = false;

        emit ItemSold(_tokenId, listing.seller, msg.sender, msg.value);
    }

    function delistItem(uint256 _tokenId) external {
        Listing memory listing = listings[_tokenId];
        require(listing.active, "Item not listed");
        require(listing.seller == msg.sender, "Not the seller");

        // Return NFT to seller
        nftContract.transferFrom(address(this), msg.sender, _tokenId);

        listings[_tokenId].active = false;

        emit ItemDelisted(_tokenId, msg.sender);
    }

    function withdrawEarnings() external nonReentrant {
        uint256 amount = earnings[msg.sender];
        require(amount > 0, "No earnings to withdraw");

        earnings[msg.sender] = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Transfer failed");

        emit EarningsWithdrawn(msg.sender, amount);
    }

    function getListing(uint256 _tokenId) external view returns (Listing memory) {
        return listings[_tokenId];
    }
}