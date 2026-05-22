import mongoose from "mongoose";
import { ticketAttributeSchema } from "./ticketAttribute.schema";
import { TicketRecord } from "./ticket.types";

const ticketSchema = new mongoose.Schema<TicketRecord>(
  {
    token_id: { type: String, required: true, unique: true, trim: true },
    contract_address: { type: String, default: "", trim: true },
    event_id: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    image: { type: String, required: true, trim: true },
    ticket_type: { type: String, default: "Standard", trim: true },
    price: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "ETH", trim: true },
    owner_wallet: { type: String, required: true, trim: true, index: true },
    creator_wallet: { type: String, required: true, trim: true, index: true },
    metadata_uri: { type: String, default: "", trim: true },
    attributes: { type: [ticketAttributeSchema], default: [] },
    status: {
      type: String,
      enum: ["Available", "Listed", "Owned", "Transferred", "Used"],
      default: "Owned",
      index: true,
    },
    is_listed: { type: Boolean, default: false, index: true },
    listing_status: {
      type: String,
      enum: ["Active", "Cancelled", ""],
      default: "",
      index: true,
    },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "ticket_nfts" }
);

export const TicketModel =
  (mongoose.models.TicketNFT as mongoose.Model<TicketRecord>) ||
  mongoose.model<TicketRecord>("TicketNFT", ticketSchema);

export default TicketModel;
