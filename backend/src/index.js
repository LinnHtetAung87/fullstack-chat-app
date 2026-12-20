import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import path from "path";

import { connectDB, getDbHealth } from "./lib/db.js";

import authRoutes from "./routes/auth.route.js";
import messageRoutes from "./routes/message.route.js";
import mcpRoutes from "./routes/mcp.route.js";
import { app, server, corsOrigin } from "./lib/socket.js";


const PORT = process.env.PORT || 5001;
const __dirname = path.resolve();

// Security headers on every response. CSP is frame-ancestors only: the
// bundled frontend uses inline scripts/styles, so a full CSP would break it.
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Content-Security-Policy": "frame-ancestors 'self'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  });
  if (req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

app.use(express.json({ limit: "10mb" })); // profile pics / image messages are base64
app.use(cookieParser());
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);

// Liveness: process is up (use this as Render's health check path so a DB
// outage doesn't restart-loop the service). Readiness: /api/health is 503
// until MongoDB connects, with sanitized diagnostics (error class/category
// and config booleans only — never the URI or any secret).
app.get("/api/health/live", (req, res) => {
  const health = getDbHealth();
  res.set("Cache-Control", "no-store").status(200).json({ ok: true, database: health.database, state: health.state });
});
app.get("/api/health", (req, res) => {
  const health = getDbHealth();
  res.set("Cache-Control", "no-store").status(health.ok ? 200 : 503).json(health);
});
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
