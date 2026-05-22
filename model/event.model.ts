import mongoose from "mongoose";
import { EventRecord } from "./ticket.types";

const eventSchema = new mongoose.Schema<EventRecord>(
  {
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, default: "Event", trim: true, index: true },
    location: { type: String, default: "", trim: true },
    event_date: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    organizer: { type: String, default: "", trim: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "events" }
);

export const EventModel =
  (mongoose.models.Event as mongoose.Model<EventRecord>) || mongoose.model<EventRecord>("Event", eventSchema);

export default EventModel;
