import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import Conversation from "./models/Conversation.js";
import Message from "./models/Message.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import conversationRoutes from "./routes/conversations.js";

if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
  console.error("Missing JWT_SECRET or MONGO_URI in server/.env");
  process.exit(1);
}

await connectDB();
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", methods: ["GET", "POST"] }
});
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "MConnect API" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    socket.userId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch {
    next(new Error("Invalid socket token"));
  }
});

io.on("connection", async socket => {
  const userId = socket.userId;
  socket.join(`user:${userId}`);
  await User.findByIdAndUpdate(userId, { isOnline: true });
  io.emit("presence:update", { userId, isOnline: true });

  const conversations = await Conversation.find({ members: userId }).select("_id");
  conversations.forEach(c => socket.join(`conversation:${c._id}`));

  socket.on("conversation:join", async conversationId => {
    const allowed = await Conversation.exists({ _id: conversationId, members: userId });
    if (allowed) socket.join(`conversation:${conversationId}`);
  });

  socket.on("message:send", async ({ conversationId, text }, callback) => {
    try {
      const cleanText = String(text || "").trim();
      const conversation = await Conversation.findOne({ _id: conversationId, members: userId });
      if (!conversation || !cleanText || cleanText.length > 5000) throw new Error("Invalid message or conversation");
      const message = await Message.create({ conversation: conversationId, sender: userId, text: cleanText });
      conversation.lastMessage = message._id;
      conversation.updatedAt = new Date();
      await conversation.save();
      await message.populate("sender", "name username avatar");
      io.to(`conversation:${conversationId}`).emit("message:new", message);
      callback?.({ ok: true, message });
    } catch (error) {
      callback?.({ ok: false, error: error.message });
    }
  });

  socket.on("typing:start", async conversationId => {
    const allowed = await Conversation.exists({ _id: conversationId, members: userId });
    if (allowed) socket.to(`conversation:${conversationId}`).emit("typing:update", { conversationId, userId, isTyping: true });
  });
  socket.on("typing:stop", conversationId => {
    socket.to(`conversation:${conversationId}`).emit("typing:update", { conversationId, userId, isTyping: false });
  });

  socket.on("message:read", async conversationId => {
    await Message.updateMany({ conversation: conversationId, sender: { $ne: userId }, readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });
    socket.to(`conversation:${conversationId}`).emit("message:read:update", { conversationId, userId });
  });

  socket.on("disconnect", async () => {
    const stillConnected = await io.in(`user:${userId}`).fetchSockets();
    if (!stillConnected.length) {
      const lastSeen = new Date();
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
      io.emit("presence:update", { userId, isOnline: false, lastSeen });
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`MConnect server running on port ${PORT}`));
