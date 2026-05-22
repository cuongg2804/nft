import { Types } from "mongoose";

export type UserRole = "admin" | "organizer" | "client";
export type TicketStatus = "Available" | "Listed" | "Owned" | "Transferred" | "Used";
export type ListingStatus = "Active" | "Cancelled";
export type TransactionType = "Mint" | "List" | "Unlist" | "Transfer";

export interface TicketAttribute {
  trait_type: string;
  value: string;
}

export interface UserRecord {
  user_id: string;
  username: string;
  wallet_address: string;
  display_name: string;
  avatar: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface EventRecord {
  name: string;
  description: string;
  category: string;
  location: string;
  event_date: string;
  image: string;
  organizer: string;
  created_by: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

export interface TicketRecord {
  token_id: string;
  contract_address: string;
  event_id: Types.ObjectId;
  name: string;
  description: string;
  image: string;
  ticket_type: string;
  price: number;
  currency: string;
  owner_wallet: string;
  creator_wallet: string;
  metadata_uri: string;
  attributes: TicketAttribute[];
  status: TicketStatus;
  is_listed: boolean;
  listing_status: ListingStatus | "";
  created_at: Date;
  updated_at: Date;
}

export interface ListingRecord {
  ticket_id: Types.ObjectId;
  token_id: string;
  seller_wallet: string;
  price: number;
  currency: string;
  status: ListingStatus;
  listed_at: Date;
  cancelled_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface TransactionRecord {
  ticket_id: Types.ObjectId;
  token_id: string;
  from_wallet: string;
  to_wallet: string;
  price: number;
  currency: string;
  tx_type: TransactionType;
  tx_hash: string | null;
  created_at: Date;
}

export interface TransactionHistory {
  id: string;
  ticketId: string;
  ticketName?: string;
  tokenId?: string;
  type: TransactionType;
  from: string;
  to: string;
  price: number;
  currency: string;
  txHash: string | null;
  createdAt: Date;
}

export interface TicketNFT {
  id: string;
  eventId: string;
  tokenId: string;
  contractAddress: string;
  name: string;
  description: string;
  image: string;
  category: string;
  location: string;
  eventDate: string;
  ticketType: string;
  price: number;
  currency: string;
  owner: string;
  creator: string;
  isListed: boolean;
  listingStatus: ListingStatus | "";
  status: TicketStatus;
  metadataURI: string;
  attributes: TicketAttribute[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MintTicketInput {
  name: string;
  description?: string;
  image: string;
  category?: string;
  location?: string;
  eventDate: string;
  ticketType?: string;
  price?: number;
  metadataURI?: string;
  attributes?: TicketAttribute[];
  creator: string;
  currency?: string;
  listNow?: boolean;
  blockchainMintRequested?: boolean;
  blockchainTokenId?: string;
  blockchainTxHash?: string;
}

export interface TicketListQuery {
  search?: string;
  category?: string;
  status?: string;
  price?: string;
  sort?: string;
}
