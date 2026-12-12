import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = Router();
const publicUser = user => ({
  _id: user._id, name: user.name, username: user.username,
  email: user.email, avatar: user.avatar, bio: user.bio,
  isOnline: user.isOnline, lastSeen: user.lastSeen
});
const makeToken = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res) => {
  try {
    const { name, username, email, password } = req.body;
    if (!name || !username || !email || !password)
      return res.status(400).json({ message: "Please complete all required fields" });
    if (password.length < 8)
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    const cleanUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (cleanUsername.length < 3)
      return res.status(400).json({ message: "Username must contain at least 3 letters or numbers" });
    const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username: cleanUsername }] });
    if (exists) return res.status(409).json({ message: "Email or username is already registered" });
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, username: cleanUsername, email, password: hash });
    res.status(201).json({ token: makeToken(user._id), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: "Could not create account" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase() }).select("+password");
    if (!user || !(await bcrypt.compare(password || "", user.password)))
      return res.status(401).json({ message: "Incorrect email or password" });
    res.json({ token: makeToken(user._id), user: publicUser(user) });
  } catch {
    res.status(500).json({ message: "Could not sign in" });
  }
});

router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
