import { Types } from "mongoose";
import EventModel from "../model/event.model";
import ListingModel from "../model/listing.model";
import TicketModel from "../model/ticketNft.model";
import TransactionModel from "../model/transaction.model";
import UserModel from "../model/user.model";
import {
  MintTicketInput,
  TicketListQuery,
  TicketNFT,
  TicketStatus,
  TransactionHistory,
  TransactionType,
  UserRole,
} from "../model/ticket.types";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const normalizeWallet = (wallet?: string) => (wallet || "").trim();
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const objectId = (value: unknown) => String(value);
const createdAt = (doc: any) => doc.created_at || doc.createdAt;
const updatedAt = (doc: any) => doc.updated_at || doc.updatedAt || doc.created_at || doc.createdAt;
const ticketContractAddress = () => process.env.TICKET_CONTRACT_ADDRESS || process.env.CONTRACT_ADDRESS || "";
const ipfsGatewayURL = (value?: string) => {
  const uri = (value || "").trim();
  if (!uri.startsWith("ipfs://")) return uri;

  const cid = uri.replace("ipfs://", "").replace(/^ipfs\//, "");
  return cid ? `https://gateway.pinata.cloud/ipfs/${cid}` : "";
};

const createUser = async (wallet: string, role: UserRole, displayName?: string) => {
  const normalizedWallet = normalizeWallet(wallet);
  if (!normalizedWallet) throw new Error("Missing wallet address");

  return UserModel.findOneAndUpdate(
    { wallet_address: normalizedWallet },
    {
      $setOnInsert: {
        user_id: normalizedWallet,
        username: normalizedWallet,
        wallet_address: normalizedWallet,
        display_name: displayName || shortWallet(normalizedWallet),
        avatar: "",
        role,
      },
    },
    { new: true, upsert: true }
  );
};

const normalizeLegacyUsers = async () => {
  const users = await UserModel.collection.find({}).toArray();

  for (const user of users) {
    const fallback = objectId(user._id);
    const wallet = user.wallet_address || user.user_id || user.username || fallback;
    const role = ["admin", "organizer", "client"].includes(user.role) ? user.role : "client";

    await UserModel.collection.updateOne(
      { _id: user._id },
      {
        $set: {
          user_id: user.user_id || wallet,
          username: user.username || wallet,
          wallet_address: wallet,
          display_name: user.display_name || user.fullname || user.username || shortWallet(wallet),
          avatar: user.avatar || "",
          role,
          created_at: user.created_at || user.createdAt || new Date(),
          updated_at: user.updated_at || user.updatedAt || new Date(),
        },
      }
    );
  }
};

const normalizeLegacyTimestamps = async () => {
  const collections = [
    { name: "events", hasUpdatedAt: true },
    { name: "ticket_nfts", hasUpdatedAt: true },
    { name: "listings", hasUpdatedAt: true },
    { name: "transactions", hasUpdatedAt: false },
  ];

  for (const collectionInfo of collections) {
    const collection = EventModel.db.collection(collectionInfo.name);
    const docs = await collection
      .find({ $or: [{ createdAt: { $exists: true } }, { updatedAt: { $exists: true } }] })
      .toArray();

    for (const doc of docs) {
      await collection.updateOne(
        { _id: doc._id },
        {
          $set: {
            created_at: doc.created_at || doc.createdAt || new Date(),
            ...(collectionInfo.hasUpdatedAt
              ? { updated_at: doc.updated_at || doc.updatedAt || doc.created_at || doc.createdAt || new Date() }
              : {}),
          },
          $unset: { createdAt: "", updatedAt: "" },
        }
      );
    }
  }
};

const createTransaction = async (
  ticketId: Types.ObjectId,
  tokenId: string,
  type: TransactionType,
  fromWallet: string,
  toWallet: string,
  price: number,
  currency = "ETH",
  txHash: string | null = null
) =>
  TransactionModel.create({
    ticket_id: ticketId,
    token_id: tokenId,
    from_wallet: normalizeWallet(fromWallet),
    to_wallet: normalizeWallet(toWallet),
    price,
    currency,
    tx_type: type,
    tx_hash: txHash,
  });

const transactionToView = (tx: any, ticket?: any): TransactionHistory => ({
  id: objectId(tx._id),
  ticketId: objectId(tx.ticket_id),
  ticketName: ticket?.name,
  tokenId: tx.token_id || ticket?.token_id,
  type: tx.tx_type,
  from: tx.from_wallet,
  to: tx.to_wallet,
  price: tx.price,
  currency: tx.currency,
  txHash: tx.tx_hash || null,
  createdAt: createdAt(tx),
});

const loadTicketViews = async (docs: any[]): Promise<TicketNFT[]> => {
  const eventIds = [...new Set(docs.map((ticket) => objectId(ticket.event_id)))];
  const ticketIds = docs.map((ticket) => ticket._id);
  const [events, listings] = await Promise.all([
    EventModel.find({ _id: { $in: eventIds } }).lean(),
    ListingModel.find({ ticket_id: { $in: ticketIds }, status: "Active" }).lean(),
  ]);

  const eventById = new Map(events.map((event: any) => [objectId(event._id), event]));
  const listingByTicketId = new Map(listings.map((listing: any) => [objectId(listing.ticket_id), listing]));

  return docs.map((ticket: any) => {
    const event = eventById.get(objectId(ticket.event_id));
    const listing = listingByTicketId.get(objectId(ticket._id));
    const listingActive = ticket.listing_status ? ticket.listing_status === "Active" : Boolean(ticket.is_listed);
    const isListed = Boolean(ticket.is_listed && listingActive && listing);

    return {
      id: objectId(ticket._id),
      eventId: objectId(ticket.event_id),
      tokenId: ticket.token_id,
      contractAddress: ticket.contract_address || ticketContractAddress(),
      name: ticket.name || event?.name || "",
      description: ticket.description || event?.description || "",
      image: ipfsGatewayURL(ticket.image || event?.image || ""),
      category: event?.category || "",
      location: event?.location || "",
      eventDate: event?.event_date || "",
      ticketType: ticket.ticket_type,
      price: listing?.price ?? ticket.price,
      currency: listing?.currency ?? ticket.currency,
      owner: ticket.owner_wallet,
      creator: ticket.creator_wallet,
      isListed,
      listingStatus: ticket.listing_status || "",
      status: isListed ? "Listed" : ticket.status,
      metadataURI: ticket.metadata_uri,
      attributes: ticket.attributes || [],
      createdAt: createdAt(ticket),
      updatedAt: updatedAt(ticket),
    };
  });
};

const ticketToView = async (doc: any) => (await loadTicketViews([doc]))[0] || null;

export const prepareTicketingData = async () => {
  await normalizeLegacyUsers();
  await normalizeLegacyTimestamps();
};

export const statusLabel = (status: TicketStatus | string) =>
  ({
    Available: "Available",
    Listed: "Listed",
    Owned: "Owned",
    Transferred: "Transferred",
    Used: "Used",
    AVAILABLE: "Available",
    LISTED: "Listed",
    OWNED: "Owned",
    TRANSFERRED: "Transferred",
    USED: "Used",
  })[status] || status;

export const transactionLabel = (type: TransactionType | string) =>
  ({
    Mint: "Mint",
    List: "List",
    Unlist: "Unlist",
    Transfer: "Transfer",
    MINT: "Mint",
    LIST: "List",
    UNLIST: "Unlist",
    TRANSFER: "Transfer",
  })[type] || type;

export const shortWallet = (wallet?: string) => {
  if (!wallet) return "No wallet";
  return `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
};

export const formatDateTime = (value: string | Date) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const ticketCategories = async () => {
  const categories = await EventModel.distinct("category");
  return categories.filter(Boolean).sort();
};

export const ticketingStats = async () => {
  const [totalEvents, totalTickets, totalListed, totalTransactions] = await Promise.all([
    EventModel.countDocuments(),
    TicketModel.countDocuments(),
    ListingModel.countDocuments({ status: "Active" }),
    TransactionModel.countDocuments(),
  ]);

  return { totalEvents, totalTickets, totalListed, totalTransactions };
};

export const listTickets = async (query: TicketListQuery = {}) => {
  const search = (query.search || "").trim();
  const eventFilter: Record<string, any> = {};
  const ticketFilter: Record<string, any> = {};

  if (search) eventFilter.name = { $regex: search, $options: "i" };
  if (query.category) eventFilter.category = query.category;
  if (query.status) {
    if (query.status === "LISTED") {
      ticketFilter.is_listed = true;
      ticketFilter.$or = [{ listing_status: "Active" }, { listing_status: { $exists: false } }];
    } else {
      ticketFilter.status = statusLabel(query.status);
    }
  }
  if (query.price === "under-01") ticketFilter.price = { $lt: 0.1 };
  if (query.price === "01-02") ticketFilter.price = { $gte: 0.1, $lte: 0.2 };
  if (query.price === "over-02") ticketFilter.price = { $gt: 0.2 };

  if (Object.keys(eventFilter).length) {
    const eventIds = await EventModel.find(eventFilter, { _id: 1 }).lean();
    ticketFilter.event_id = { $in: eventIds.map((event) => event._id) };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { created_at: -1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
  };

  const docs = await TicketModel.find(ticketFilter).sort(sortMap[query.sort || "newest"] || sortMap.newest).lean();
  return loadTicketViews(docs);
};

export const mintTicketNFT = async (metadata: MintTicketInput): Promise<TicketNFT> => {
  const owner = normalizeWallet(metadata.creator);
  const creator = await createUser(owner, "organizer", shortWallet(owner));
  const blockchainTokenId = String(metadata.blockchainTokenId || "").trim();
  if (metadata.blockchainMintRequested && !/^\d+$/.test(blockchainTokenId)) {
    throw new Error("Khong nhan duoc tokenId on-chain dang so sau khi mint.");
  }
  if (metadata.blockchainMintRequested && !metadata.blockchainTxHash) {
    throw new Error("Can txHash mint on-chain truoc khi luu ve NFT.");
  }

  const tokenId = blockchainTokenId || `TICKET-${Date.now()}`;
  const currency = metadata.currency || "ETH";
  const image = metadata.image || "";

  const event = await EventModel.create({
    name: metadata.name.trim(),
    description: metadata.description?.trim() || "",
    category: metadata.category || "",
    location: metadata.location || "",
    event_date: metadata.eventDate,
    image,
    organizer: creator.display_name || owner,
    created_by: creator._id,
  });

  const ticket = await TicketModel.create({
    token_id: tokenId,
    contract_address: ticketContractAddress(),
    event_id: event._id,
    name: metadata.name.trim(),
    description: metadata.description?.trim() || "",
    image,
    ticket_type: metadata.ticketType || "",
    price: Number(metadata.price || 0),
    currency,
    owner_wallet: owner,
    creator_wallet: owner,
    metadata_uri: metadata.metadataURI || "",
    attributes: metadata.attributes || [],
    status: metadata.listNow ? "Listed" : "Owned",
    is_listed: Boolean(metadata.listNow),
    listing_status: metadata.listNow ? "Active" : "",
  });

  await createTransaction(ticket._id, tokenId, "Mint", ZERO_ADDRESS, owner, 0, currency, metadata.blockchainTxHash || null);

  if (metadata.listNow) {
    await ListingModel.create({
      ticket_id: ticket._id,
      token_id: tokenId,
      seller_wallet: owner,
      price: Number(metadata.price || 0),
      currency,
      status: "Active",
    });
    await createTransaction(ticket._id, tokenId, "List", owner, owner, Number(metadata.price || 0), currency);
  }

  return ticketToView(ticket);
};

export const listTicketForSale = async (tokenId: string, ownerWallet: string, price: number) => {
  const owner = normalizeWallet(ownerWallet);
  const ticket = await TicketModel.findOne({ token_id: tokenId });
  if (!ticket || price <= 0 || ticket.owner_wallet.toLowerCase() !== owner.toLowerCase()) return null;

  await ListingModel.updateMany(
    { ticket_id: ticket._id, status: "Active" },
    { status: "Cancelled", cancelled_at: new Date() }
  );
  await ListingModel.create({
    ticket_id: ticket._id,
    token_id: ticket.token_id,
    seller_wallet: ticket.owner_wallet,
    price,
    currency: ticket.currency,
    status: "Active",
  });

  ticket.price = price;
  ticket.is_listed = true;
  ticket.listing_status = "Active";
  ticket.status = "Listed";
  await ticket.save();
  await createTransaction(ticket._id, ticket.token_id, "List", ticket.owner_wallet, ticket.owner_wallet, price, ticket.currency);

  return ticketToView(ticket);
};

export const unlistTicket = async (tokenId: string, ownerWallet: string) => {
  const owner = normalizeWallet(ownerWallet);
  const ticket = await TicketModel.findOne({ token_id: tokenId });
  if (!ticket || ticket.owner_wallet.toLowerCase() !== owner.toLowerCase()) return null;

  await ListingModel.updateMany(
    { ticket_id: ticket._id, status: "Active" },
    { status: "Cancelled", cancelled_at: new Date() }
  );
  ticket.is_listed = false;
  ticket.listing_status = "Cancelled";
  ticket.status = "Owned";
  await ticket.save();
  await createTransaction(ticket._id, ticket.token_id, "Unlist", ticket.owner_wallet, ticket.owner_wallet, 0, ticket.currency);

  return ticketToView(ticket);
};

export const transferTicketNFT = async (tokenId: string, fromWallet: string, toWallet: string, txHash?: string) => {
  const from = normalizeWallet(fromWallet);
  const to = normalizeWallet(toWallet);
  if (!from || !to || !txHash) return null;

  const ticket = await TicketModel.findOne({ token_id: tokenId });
  if (!ticket || ticket.owner_wallet.toLowerCase() !== from.toLowerCase()) return null;

  await ListingModel.updateMany(
    { ticket_id: ticket._id, status: "Active" },
    { status: "Cancelled", cancelled_at: new Date() }
  );

  ticket.owner_wallet = to;
  ticket.is_listed = false;
  ticket.listing_status = "";
  ticket.status = "Transferred";
  await ticket.save();

  await createUser(to, "client", shortWallet(to));
  await createTransaction(ticket._id, ticket.token_id, "Transfer", from, to, ticket.price, ticket.currency, txHash);

  return ticketToView(ticket);
};

export const getMyTickets = async (walletAddress: string) => {
  const wallet = normalizeWallet(walletAddress);
  if (!wallet) return [];

  const escapedWallet = escapeRegExp(wallet);
  const docs = await TicketModel.find({ owner_wallet: new RegExp(`^${escapedWallet}$`, "i") }).sort({ updated_at: -1 }).lean();
  return loadTicketViews(docs);
};

export const getListedTickets = async () => {
  const listings = await ListingModel.find({ status: "Active" }).sort({ updated_at: -1 }).lean();
  const docs = await TicketModel.find({ _id: { $in: listings.map((listing) => listing.ticket_id) } }).lean();
  return loadTicketViews(docs);
};

export const getTicketDetail = async (tokenId: string) => {
  const doc = await TicketModel.findOne({ token_id: tokenId }).lean();
  return doc ? ticketToView(doc) : null;
};

export const getTransactionHistory = async (tokenId: string) => {
  const ticket = await TicketModel.findOne({ token_id: tokenId }).lean();
  if (!ticket) return [];

  const transactions = await TransactionModel.find({ ticket_id: ticket._id }).sort({ created_at: 1 }).lean();
  return transactions.map((tx) => transactionToView(tx, ticket));
};

export const getAllTransactions = async () => {
  const transactions = await TransactionModel.find().sort({ created_at: -1 }).lean();
  const tickets = await TicketModel.find({ _id: { $in: transactions.map((tx) => tx.ticket_id) } }).lean();
  const ticketById = new Map(tickets.map((ticket: any) => [objectId(ticket._id), ticket]));

  return transactions.map((tx) => transactionToView(tx, ticketById.get(objectId(tx.ticket_id))));
};

export const getTicketingState = async (walletAddress = "") => {
  const address = normalizeWallet(walletAddress);
  const [tickets, listedTickets, myTickets, transactions] = await Promise.all([
    listTickets(),
    getListedTickets(),
    getMyTickets(address),
    getAllTransactions(),
  ]);

  return {
    tickets,
    listedTickets,
    myTickets,
    transactions,
    wallet: {
      isConnected: Boolean(address),
      address,
    },
  };
};

export const canManageTicket = (ticket: TicketNFT, walletAddress?: string) => {
  const wallet = normalizeWallet(walletAddress);
  return Boolean(wallet && ticket.owner.toLowerCase() === wallet.toLowerCase());
};
