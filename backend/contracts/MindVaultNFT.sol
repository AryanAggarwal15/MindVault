// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MindVaultNFT is ERC721, Ownable {
    struct ContentMetadata {
        string ipfsHash;
        string metadataHash;
        uint256 originalityScore;
        address creator;
        uint256 createdAt;
    }

    mapping(uint256 => ContentMetadata) public contentMetadata;
    mapping(string => bool) public contentMinted; // Prevent duplicate minting
    uint256 public nextTokenId;

    event ContentMinted(uint256 indexed tokenId, address indexed creator, string ipfsHash);

    constructor() ERC721("MindVaultNFT", "MVNFT") Ownable(msg.sender) {}

    function mintContent(
        string memory _ipfsHash,
        string memory _metadataHash,
        uint256 _originalityScore,
        address _creator
    ) external returns (uint256) {
        require(_originalityScore >= 10, "Originality score too low");
        require(!contentMinted[_ipfsHash], "Content already minted");

        uint256 tokenId = nextTokenId++;
        _mint(_creator, tokenId);

        contentMetadata[tokenId] = ContentMetadata({
            ipfsHash: _ipfsHash,
            metadataHash: _metadataHash,
            originalityScore: _originalityScore,
            creator: _creator,
            createdAt: block.timestamp
        });

        contentMinted[_ipfsHash] = true;

        emit ContentMinted(tokenId, _creator, _ipfsHash);
        return tokenId;
    }

    function getContentMetadata(uint256 _tokenId) external view returns (ContentMetadata memory) {
        require(_ownerOf(_tokenId) != address(0), "Token does not exist");
        return contentMetadata[_tokenId];
    }

    function totalSupply() external view returns (uint256) {
        return nextTokenId;
    }
}