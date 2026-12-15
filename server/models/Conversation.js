import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema({
  type: { type: String, enum: ["direct", "channel"], required: true },
  name: { type: String, trim: true, default: "" },
  description: { type: String, default: "" },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null }
}, { timestamps: true });

conversationSchema.index({ members: 1, updatedAt: -1 });
export default mongoose.model("Conversation", conversationSchema);
