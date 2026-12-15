import express from "express";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import { getDbHealth } from "../lib/db.js";

// Read-only MCP server (JSON-RPC tools/list + tools/call). Counts only —
// never returns user emails, names, or message contents.
const router = express.Router();
const startedAt = Date.now();

const TOOLS = [
  { name: "get_status", description: "Server status: uptime, Node version, database connection state.", inputSchema: { type: "object", properties: {} } },
  { name: "get_stats", description: "Counts only: registered users and total messages. No user data or message contents.", inputSchema: { type: "object", properties: {} } },
  { name: "get_info", description: "About this app: name, description, features, tech stack.", inputSchema: { type: "object", properties: {} } },
  { name: "get_message_stats", description: "Message counts only: total, today (UTC), last 24 hours and last 7 days. No message contents.", inputSchema: { type: "object", properties: {} } },
  { name: "get_user_stats", description: "User counts only: total, new today (UTC) and new in last 7 days. No names or emails.", inputSchema: { type: "object", properties: {} } },
  { name: "get_message_type_stats", description: "Message counts only by type: with text, with image, total. No message contents.", inputSchema: { type: "object", properties: {} } },
  { name: "get_endpoints", description: "HTTP API routes (auth, messages, MCP) and which require login. No user data.", inputSchema: { type: "object", properties: {} } },
];

// Both models use { timestamps: true }, so createdAt is available.
function dayWindows(now = new Date()) {
  const startOfTodayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return {
    startOfTodayUtc,
    last24Hours: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    last7Days: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
  };
}
function requireDb() {
  if (mongoose.connection.readyState !== 1) throw new Error("Database not connected");
}

function result(id, data) {
  return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] } };
}
function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function callTool(name) {
  if (name === "get_status") {
    return {
      app: "fullstack-chat-app", ok: true,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      nodeVersion: process.version,
      database: ["disconnected", "connected", "connecting", "disconnecting"][mongoose.connection.readyState] || "unknown",
      // Sanitized DB diagnostics (error class/category, config booleans).
      databaseHealth: getDbHealth(),
    };
  }
  if (name === "get_stats") {
    requireDb();
    const [users, messages] = await Promise.all([User.countDocuments(), Message.countDocuments()]);
    return { app: "fullstack-chat-app", users, messages };
  }
  if (name === "get_message_stats") {
    requireDb();
    const w = dayWindows();
    const [total, today, last24Hours, last7Days] = await Promise.all([
      Message.countDocuments(),
      Message.countDocuments({ createdAt: { $gte: w.startOfTodayUtc } }),
      Message.countDocuments({ createdAt: { $gte: w.last24Hours } }),
      Message.countDocuments({ createdAt: { $gte: w.last7Days } }),
    ]);
    return { app: "fullstack-chat-app", messages: { total, today, last24Hours, last7Days },
      todayBasis: "UTC calendar day", asOf: new Date().toISOString() };
  }
  if (name === "get_user_stats") {
    requireDb();
    const w = dayWindows();
    const [total, newToday, newLast7Days] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: w.startOfTodayUtc } }),
      User.countDocuments({ createdAt: { $gte: w.last7Days } }),
    ]);
    return { app: "fullstack-chat-app", users: { total, newToday, newLast7Days },
      todayBasis: "UTC calendar day", asOf: new Date().toISOString() };
  }
  if (name === "get_message_type_stats") {
    requireDb();
    const nonEmpty = { $exists: true, $nin: [null, ""] };
    const [total, withText, withImage] = await Promise.all([
      Message.countDocuments(),
      Message.countDocuments({ text: nonEmpty }),
      Message.countDocuments({ image: nonEmpty }),
    ]);
    return { app: "fullstack-chat-app", messages: { total, withText, withImage },
      note: "A message can have both text and an image, so withText + withImage may exceed total. Counts only." };
  }
  if (name === "get_endpoints") {
    return {
      app: "fullstack-chat-app",
      endpoints: [
        { method: "POST", path: "/api/auth/signup", auth: "public" },
        { method: "POST", path: "/api/auth/login", auth: "public" },
        { method: "POST", path: "/api/auth/logout", auth: "public" },
        { method: "PUT", path: "/api/auth/update-profile", auth: "login required" },
        { method: "GET", path: "/api/auth/check", auth: "login required" },
        { method: "GET", path: "/api/messages/users", auth: "login required" },
        { method: "GET", path: "/api/messages/:id", auth: "login required" },
        { method: "POST", path: "/api/messages/send/:id", auth: "login required" },
        { method: "POST", path: "/api/mcp", auth: "public, read-only counts/info" },
      ],
      realtime: "Socket.io for realtime messaging and online presence",
    };
  }
  if (name === "get_info") {
    return {
      app: "Realtime Chat App",
      description: "Full-stack realtime chat application with authentication, image messages and online presence.",
      features: ["Register / login (JWT cookies)", "Realtime messaging (Socket.io)", "Image messages (Cloudinary)", "Online users presence", "Profile pictures"],
      stack: ["React", "Express", "MongoDB (Mongoose)", "Socket.io"],
    };
  }
  return null;
}

router.post("/", async (req, res) => {
  const { id = 1, method, params } = req.body || {};
  try {
    if (method === "tools/list") return res.json({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    if (method === "tools/call") {
      const data = await callTool(params && params.name);
      if (data === null) return res.json(rpcError(id, -32601, "Unknown tool: " + (params && params.name)));
      return res.json(result(id, data));
    }
    return res.json(rpcError(id, -32601, "Method not found: " + method));
  } catch (e) {
    return res.json(rpcError(id, -32000, e.message || "Tool failed"));
  }
});

export default router;
