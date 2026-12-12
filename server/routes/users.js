import { Router } from "express";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = Router();
router.use(protect);

router.get("/", async (req, res) => {
  const q = (req.query.q || "").trim();
  const users = await User.find({
    _id: { $ne: req.user._id },
    ...(q ? { $or: [
      { name: { $regex: q, $options: "i" } },
      { username: { $regex: q, $options: "i" } }
    ] } : {})
  }).select("name username avatar bio isOnline lastSeen").limit(30);
  res.json({ users });
});

router.patch("/profile", async (req, res) => {
  const { name, bio, avatar } = req.body;
  if (typeof name === "string") req.user.name = name.slice(0, 60);
  if (typeof bio === "string") req.user.bio = bio.slice(0, 160);
  if (typeof avatar === "string") req.user.avatar = avatar.slice(0, 500);
  await req.user.save();
  res.json({ user: {
    _id: req.user._id, name: req.user.name, username: req.user.username,
    email: req.user.email, avatar: req.user.avatar, bio: req.user.bio,
    isOnline: req.user.isOnline, lastSeen: req.user.lastSeen
  }});
});
export default router;
