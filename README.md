# Blockchain-Based NFT Ticketing System Using ERC-721

Demo NFT ticketing system cho hoc phan Blockchain.

He thong trien khai ERC-721 `TicketNFT` de phat hanh va chuyen quyen so huu ve NFT that tren Sepolia. IPFS/Pinata luu anh va metadata. MongoDB luu du lieu nghiep vu de hien thi web: event, price, listing status va transaction history.

## Scope

- On-chain: `TicketNFT.sol` quan ly mint NFT, tokenId, tokenURI, `ownerOf`, `safeTransferFrom`.
- Off-chain: MongoDB quan ly event, ticket info, price, listing status va transaction history.
- Web: Express + Pug + JS goi MetaMask va ethers.js de mint/transfer NFT.

List/Unlist la off-chain trong MongoDB. Mint/Transfer la on-chain qua MetaMask. Chua co `TicketMarketplace.sol`, chua xu ly thanh toan ETH tu dong, escrow hoac royalty.

## Contract Config

Contract address duoc doc tu `.env`:

```env
TICKET_CONTRACT_ADDRESS=0x5b682Aa5596ad39B16789001b9A55a51151a112B
```

Server inject address nay vao layout. `public/contract.js` co fallback cung dia chi tren de tranh contract address rong khi demo.

## Routes

- `/admin/dashboard`
- `/client/marketplace`
- `/client/tickets`
- `/client/tickets/:tokenId`
- `/client/my-tickets`

## Transactions

- `Mint`: on-chain, co txHash.
- `List`: off-chain, khong bat buoc txHash.
- `Unlist`: off-chain, khong bat buoc txHash.
- `Transfer`: on-chain, co txHash.

## Future Work

Them `TicketMarketplace.sol` de buyer thanh toan ETH, contract chuyen NFT va chuyen tien cho seller.

## Run

```bash
npm install
npm run dev
```

Default port: `4000`.
