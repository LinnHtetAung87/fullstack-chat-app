import mongoose from "mongoose";

// Fail fast instead of buffering queries for ~10s when the DB is down, so
// requests get a prompt 503 (see requireDb) rather than hanging.
mongoose.set("bufferCommands", false);

let connecting = null;
let retryTimer = null;
let attempt = 0;

export const isDbConnected = () => mongoose.connection.readyState === 1;

// Express middleware: 503 JSON (never a hang/crash) while MongoDB is down.
export const requireDb = (req, res, next) => {
  if (isDbConnected()) return next();
  return res.status(503).json({
    message: "Database unavailable, please try again shortly",
    database: ["disconnected", "connected", "connecting", "disconnecting"][mongoose.connection.readyState] || "unknown",
  });
};

mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
mongoose.connection.on("reconnected", () => console.log("[db] MongoDB reconnected"));
mongoose.connection.on("error", (err) => console.error("[db] MongoDB error:", err.message));

export const connectDB = async () => {
  if (isDbConnected() || connecting) return connecting;
  const uri = process.env.MONGODB_URI;
  if (!uri || typeof uri !== "string") {
    console.error("[db] MONGODB_URI env var is not set; database features unavailable (503) until it is configured");
    return null;
  }
  connecting = (async () => {
    try {
      const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      attempt = 0;
      console.log(`[db] MongoDB connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      attempt += 1;
      const delayMs = Math.min(30000, 1000 * 2 ** Math.min(attempt, 5));
      console.error(`[db] MongoDB connection failed (attempt ${attempt}): ${error.message}. Retrying in ${delayMs / 1000}s`);
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => { connecting = null; connectDB(); }, delayMs);
      retryTimer.unref?.();
      return null;
    } finally {
      // Allow a later manual/auto retry; cleared on success path too since
      // isDbConnected() then short-circuits.
      if (isDbConnected()) connecting = null;
    }
  })();
  return connecting;
};
