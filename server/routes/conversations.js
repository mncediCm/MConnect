import { Router } from "express";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { protect } from "../middleware/auth.js";

const router = Router();
router.use(protect);

router.get("/", async (req, res) => {
  const conversations = await Conversation.find({ members: req.user._id })
    .populate("members", "name username avatar isOnline lastSeen")
    .populate({ path: "lastMessage", populate: { path: "sender", select: "name username" } })
    .sort({ updatedAt: -1 });
  res.json({ conversations });
});

router.post("/direct/:userId", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) return res.status(400).json({ message: "Invalid user" });
  if (String(req.user._id) === req.params.userId) return res.status(400).json({ message: "Cannot message yourself" });
  let conversation = await Conversation.findOne({
    type: "direct", members: { $all: [req.user._id, req.params.userId], $size: 2 }
  }).populate("members", "name username avatar isOnline lastSeen");
  if (!conversation) {
    conversation = await Conversation.create({ type: "direct", members: [req.user._id, req.params.userId], createdBy: req.user._id });
    conversation = await conversation.populate("members", "name username avatar isOnline lastSeen");
  }
  res.status(200).json({ conversation });
});

router.post("/channels", async (req, res) => {
  const { name, description = "" } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: "Channel name is required" });
  const conversation = await Conversation.create({
    type: "channel", name: name.trim().slice(0, 60),
    description: description.slice(0, 250),
    members: [req.user._id], createdBy: req.user._id
  });
  await conversation.populate("members", "name username avatar isOnline");
  res.status(201).json({ conversation });
});

router.post("/:id/join", async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, type: "channel" });
  if (!conversation) return res.status(404).json({ message: "Channel not found" });
  if (!conversation.members.some(id => String(id) === String(req.user._id))) {
    conversation.members.push(req.user._id);
    await conversation.save();
  }
  await conversation.populate("members", "name username avatar isOnline");
  res.json({ conversation });
});

router.get("/:id/messages", async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, members: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  const messages = await Message.find({ conversation: conversation._id })
    .populate("sender", "name username avatar")
    .sort({ createdAt: 1 }).limit(200);
  res.json({ messages });
});

router.post("/:id/messages", async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, members: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  const text = (req.body.text || "").trim();
  if (!text) return res.status(400).json({ message: "Message cannot be empty" });
  const message = await Message.create({ conversation: conversation._id, sender: req.user._id, text });
  conversation.lastMessage = message._id;
  conversation.updatedAt = new Date();
  await conversation.save();
  await message.populate("sender", "name username avatar");
  res.status(201).json({ message });
});

router.delete("/messages/:messageId", async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) return res.status(404).json({ message: "Message not found" });
  if (String(message.sender) !== String(req.user._id))
    return res.status(403).json({ message: "You can only delete your own messages" });
  message.deleted = true;
  message.text = "This message was deleted";
  await message.save();
  res.json({ message: "Message deleted" });
});

export default router;
