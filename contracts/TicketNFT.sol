// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TicketNFT is ERC721URIStorage, Ownable {
    uint256 private nextTokenId;

    event TicketMinted(uint256 indexed tokenId, address indexed owner, string tokenURI);

    constructor() ERC721("TicketNFT", "TICKET") Ownable(msg.sender) {}

    function mintTicket(address to, string calldata uri) external onlyOwner returns (uint256) {
        uint256 tokenId = nextTokenId;
        nextTokenId += 1;

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);

        emit TicketMinted(tokenId, to, uri);
        return tokenId;
    }
}
