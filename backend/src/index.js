import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import path from "path";

import { connectDB, isDbConnected } from "./lib/db.js";

import authRoutes from "./routes/auth.route.js";
import messageRoutes from "./routes/message.route.js";
import mcpRoutes from "./routes/mcp.route.js";
import { app, server } from "./lib/socket.js";


const PORT = process.env.PORT || 5001;
const __dirname = path.resolve();

app.use(express.json({ limit: "10mb" })); // profile pics / image messages are base64
app.use(cookieParser());
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);

app.get("/api/health", (req, res) => res.status(isDbConnected() ? 200 : 503).json({ ok: isDbConnected(), database: isDbConnected() ? "connected" : "unavailable" }));
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/mcp", mcpRoutes);

if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../frontend/dist")));

  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
  });
}

// Start connecting (with retry/backoff) without blocking listen: the API
// stays up and DB-backed routes return 503 until MongoDB is reachable.
connectDB();
server.listen(PORT, () => {
  console.log("server is running on PORT:" + PORT);
});
