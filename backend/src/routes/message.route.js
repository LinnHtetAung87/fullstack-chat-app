import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { getMessages, getUsersForSidebar, sendMessage } from "../controllers/message.controller.js";
import { requireDb } from "../lib/db.js";

const router = express.Router();

router.get("/users", requireDb, protectRoute, getUsersForSidebar);
router.get("/:id", requireDb, protectRoute, getMessages);

router.post("/send/:id", requireDb, protectRoute, sendMessage);

export default router;
