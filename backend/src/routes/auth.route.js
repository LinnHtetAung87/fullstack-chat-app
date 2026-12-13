import express from "express";
import { checkAuth, login, logout, signup, updateProfile } from "../controllers/auth.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { requireDb } from "../lib/db.js";

const router = express.Router();

router.post("/signup", requireDb, signup);
router.post("/login", requireDb, login);
router.post("/logout", logout);

router.put("/update-profile", requireDb, protectRoute, updateProfile);

router.get("/check", requireDb, protectRoute, checkAuth);

export default router;
