import mongoose from "mongoose";
import { TransactionRecord } from "./ticket.types";

const transactionSchema = new mongoose.Schema<TransactionRecord>(
  {
    ticket_id: { type: mongoose.Schema.Types.ObjectId, ref: "TicketNFT", required: true, index: true },
    token_id: { type: String, default: "", trim: true, index: true },
    from_wallet: { type: String, required: true, trim: true, index: true },
    to_wallet: { type: String, required: true, trim: true, index: true },
    price: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "ETH", trim: true },
    tx_type: { type: String, enum: ["Mint", "List", "Unlist", "Transfer"], required: true, index: true },
    tx_hash: { type: String, default: null, trim: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: false }, collection: "transactions" }
);

export const TransactionModel =
  (mongoose.models.Transaction as mongoose.Model<TransactionRecord>) ||
  mongoose.model<TransactionRecord>("Transaction", transactionSchema);

export default TransactionModel;
