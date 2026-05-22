import mongoose from "mongoose";

export const ticketAttributeSchema = new mongoose.Schema(
  {
    trait_type: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);
