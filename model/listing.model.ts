import mongoose from "mongoose";
import { ListingRecord } from "./ticket.types";

const listingSchema = new mongoose.Schema<ListingRecord>(
  {
    ticket_id: { type: mongoose.Schema.Types.ObjectId, ref: "TicketNFT", required: true, index: true },
    token_id: { type: String, required: true, trim: true, index: true },
    seller_wallet: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "ETH", trim: true },
    status: { type: String, enum: ["Active", "Cancelled"], default: "Active", index: true },
    listed_at: { type: Date, default: Date.now },
    cancelled_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "listings" }
);

export const ListingModel =
  (mongoose.models.Listing as mongoose.Model<ListingRecord>) ||
  mongoose.model<ListingRecord>("Listing", listingSchema);

export default ListingModel;
