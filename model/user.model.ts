import mongoose from "mongoose";
import { UserRecord } from "./ticket.types";

const userSchema = new mongoose.Schema<UserRecord>(
  {
    user_id: { type: String, required: true, unique: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true },
    wallet_address: { type: String, required: true, unique: true, trim: true, index: true },
    display_name: { type: String, default: "", trim: true },
    avatar: { type: String, default: "", trim: true },
    role: { type: String, enum: ["admin", "organizer", "client"], default: "client", index: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "users" }
);

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserRecord>) || mongoose.model<UserRecord>("User", userSchema);

export default UserModel;
