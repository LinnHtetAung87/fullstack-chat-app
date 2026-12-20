import { Server } from "socket.io";
import http from "http";
import express from "express";
import jwt from "jsonwebtoken";

const app = express();
const server = http.createServer(app);

// CORS allowlist: FRONTEND_URL env (comma-separated) for split-domain
// deploys, localhost for dev, and RENDER_EXTERNAL_URL (same-origin prod).
// Requests with no Origin (same-origin / non-browser) are allowed.
export const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "").split(",").map((s) => s.trim()).filter(Boolean),
  ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : []),
  "http://localhost:5173",
];
export function corsOrigin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(null, false); // disallowed: no CORS headers, not a 500
}

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

// userId -> Set<socketId> (a user may have several tabs/devices)
const userSocketMap = new Map();

export function getReceiverSocketId(userId) {
  const sockets = userSocketMap.get(String(userId));
  return sockets ? [...sockets].at(-1) : undefined;
}

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// Authenticate every socket server-side from the JWT cookie issued at
// login/signup (handshake.auth.token accepted as a fallback for non-browser
// clients). Any client-supplied userId is ignored, so users cannot
// impersonate someone else's presence/message routing.
io.use((socket, next) => {
  try {
    if (!process.env.JWT_SECRET) return next(new Error("Server auth not configured"));
    const token =
      parseCookies(socket.handshake.headers.cookie).jwt ||
      (typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : null);
    if (!token) return next(new Error("Unauthorized - No Token Provided"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || (typeof decoded.userId !== "string" && typeof decoded.userId !== "number")) {
      return next(new Error("Unauthorized - Invalid Token"));
    }
    socket.data.userId = String(decoded.userId);
    return next();
  } catch {
    return next(new Error("Unauthorized - Invalid Token"));
  }
});

io.on("connection", (socket) => {
  const userId = socket.data.userId;
  if (!userSocketMap.has(userId)) userSocketMap.set(userId, new Set());
  userSocketMap.get(userId).add(socket.id);
  console.log("A user connected", socket.id);

  io.emit("getOnlineUsers", [...userSocketMap.keys()]);

  socket.on("disconnect", () => {
    console.log("A user disconnected", socket.id);
    const sockets = userSocketMap.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) userSocketMap.delete(userId);
    }
    io.emit("getOnlineUsers", [...userSocketMap.keys()]);
  });
});

export { io, app, server };
