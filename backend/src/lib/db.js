import mongoose from "mongoose";

// Fail fast instead of buffering queries for ~10s when the DB is down, so
// requests get a prompt 503 (see requireDb) rather than hanging.
mongoose.set("bufferCommands", false);

const STATE_LABELS = ["disconnected", "connected", "connecting", "disconnecting"];
const stateLabel = () => STATE_LABELS[mongoose.connection.readyState] || "unknown";

let connecting = null;
let retryTimer = null;
let nextRetryAt = null;
let attempt = 0;
let lastAttemptAt = null;
let lastConnectedAt = null;
// Sanitized diagnostics only: error class/code/category + a generic hint.
// Never the raw message, URI, host, username, or password — driver error
// messages can embed the full connection string.
let lastError = null;

export const isDbConnected = () => mongoose.connection.readyState === 1;

// --- URI inspection (shape only, never values) -------------------------------
// Env vars pasted into a dashboard commonly arrive with surrounding quotes,
// stray whitespace/newlines, or the Atlas "<db_password>" placeholder left in.
// Trim/strip those so a correct-but-mangled value still connects, and flag
// the rest in health output instead of failing opaquely.
function normalizeUri(raw) {
  if (typeof raw !== "string") return "";
  let uri = raw.trim();
  if (uri.length >= 2 && ((uri[0] === '"' && uri.endsWith('"')) || (uri[0] === "'" && uri.endsWith("'")))) {
    uri = uri.slice(1, -1).trim();
  }
  return uri;
}

function inspectUri(raw) {
  const uri = normalizeUri(raw);
  const info = {
    configured: uri.length > 0,
    scheme: "missing", // "mongodb+srv" | "mongodb" | "invalid" | "missing"
    hasCredentials: false,
    hasDatabaseName: false, // false => Mongoose silently uses the "test" db
    placeholderDetected: /<[^>\s]+>/.test(uri),
    hasWhitespace: /\s/.test(uri),
  };
  const match = uri.match(/^(mongodb(?:\+srv)?):\/\/(.*)$/i);
  if (uri && !match) info.scheme = "invalid";
  if (match) {
    info.scheme = match[1].toLowerCase();
    const authorityAndPath = match[2].split("?")[0];
    const slash = authorityAndPath.indexOf("/");
    const authority = slash === -1 ? authorityAndPath : authorityAndPath.slice(0, slash);
    info.hasCredentials = authority.includes("@");
    info.hasDatabaseName = slash !== -1 && authorityAndPath.slice(slash + 1).length > 0;
  }
  return { uri, info };
}

// --- Error classification (message inspected internally, never exposed) -----
const HINTS = {
  missing_uri: "MONGODB_URI is not set on this service (check the Render service's Environment tab, then redeploy/restart).",
  invalid_uri: "MONGODB_URI is not a valid mongodb:// or mongodb+srv:// connection string; re-copy it from Atlas > Connect.",
  placeholder_password: "MONGODB_URI still contains a <...> placeholder; replace it with the real database password (URL-encoded if it has special characters).",
  auth_failed: "Atlas rejected the credentials: check the database user exists, the password matches, and authSource is correct (usually admin).",
  dns: "DNS lookup for the cluster failed: check the cluster hostname in MONGODB_URI and that the Atlas cluster still exists.",
  server_selection: "No Atlas node was reachable: most often the Render egress IP is not in Atlas Network Access allowlist, or the cluster is paused.",
  ip_allowlist: "Atlas refused the connection from this IP: add 0.0.0.0/0 (or Render's egress IPs) in Atlas > Network Access.",
  timeout: "Connection timed out: check Atlas Network Access allowlist and whether the cluster is paused/waking.",
  tls: "TLS handshake failed: check the cluster hostname and that the URI uses mongodb+srv:// as issued by Atlas.",
  unknown: "See Render logs for the error class/code; check Atlas Network Access, cluster status, and database user.",
};

function classifyError(error) {
  const name = typeof error?.name === "string" ? error.name : "Error";
  const message = typeof error?.message === "string" ? error.message : "";
  const rawCode = error?.codeName ?? error?.code;
  const code =
    typeof rawCode === "number" || (typeof rawCode === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(rawCode))
      ? rawCode
      : null;

  let category = "unknown";
  if (/whitelist|allowlist|not allowed to connect|IP address/i.test(message)) category = "ip_allowlist";
  else if (code === 18 || code === "AuthenticationFailed" || /bad auth|authentication failed/i.test(message)) category = "auth_failed";
  else if (name === "MongoParseError" || /invalid connection string|invalid scheme|connection string.*invalid/i.test(message)) category = "invalid_uri";
  else if (["ENOTFOUND", "EAI_AGAIN", "ENODATA"].includes(code) || /querySrv|getaddrinfo/i.test(message)) category = "dns";
  else if (/tls|ssl|certificate/i.test(message)) category = "tls";
  else if (code === "ETIMEDOUT" || (/timed out|timeout/i.test(message) && name !== "MongoServerSelectionError")) category = "timeout";
  else if (name === "MongoServerSelectionError" || /server selection/i.test(message)) category = "server_selection";

  return { name, code, category, hint: HINTS[category], at: new Date().toISOString() };
}

function recordError(error) {
  lastError = classifyError(error);
  return lastError;
}

function recordConfigError(category) {
  lastError = { name: "ConfigError", code: null, category, hint: HINTS[category], at: new Date().toISOString() };
  return lastError;
}

// --- Health diagnostics (safe to expose: booleans/classes only) --------------
export function getDbHealth() {
  const { info } = inspectUri(process.env.MONGODB_URI);
  const connected = isDbConnected();
  return {
    ok: connected,
    database: connected ? "connected" : "unavailable",
    state: stateLabel(),
    configured: {
      mongodbUri: info.configured,
      jwtSecret: Boolean(process.env.JWT_SECRET),
    },
    uri: {
      scheme: info.scheme,
      hasCredentials: info.hasCredentials,
      hasDatabaseName: info.hasDatabaseName,
      placeholderDetected: info.placeholderDetected,
    },
    attempts: attempt,
    lastAttemptAt,
    lastConnectedAt,
    lastError: connected ? null : lastError,
    nextRetryInMs: nextRetryAt ? Math.max(0, nextRetryAt - Date.now()) : null,
  };
}

// Express middleware: 503 JSON (never a hang/crash) while MongoDB is down.
export const requireDb = (req, res, next) => {
  if (isDbConnected()) return next();
  const health = getDbHealth();
  return res.status(503).json({
    message: "Database unavailable, please try again shortly",
    database: health.state,
    state: health.state,
    errorCategory: health.lastError?.category ?? null,
    nextRetryInMs: health.nextRetryInMs,
  });
};

// --- Connection with retry/backoff -------------------------------------------
function scheduleRetry(delayMs) {
  if (retryTimer) return; // one pending retry at a time
  nextRetryAt = Date.now() + delayMs;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    nextRetryAt = null;
    connecting = null;
    connectDB();
  }, delayMs);
  retryTimer.unref?.();
}

function backoffMs(category) {
  // Config/auth failures won't heal in a second; retry them slowly (they may
  // still heal if the Atlas user/allowlist is fixed without a restart).
  const slow = ["missing_uri", "invalid_uri", "placeholder_password", "auth_failed"].includes(category);
  const base = slow ? 5000 : 1000;
  const cap = slow ? 60000 : 30000;
  return Math.min(cap, base * 2 ** Math.min(attempt - 1, 5)) + Math.floor(Math.random() * 250);
}

function serverSelectionTimeoutMs() {
  const fromEnv = Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS);
  if (Number.isFinite(fromEnv) && fromEnv >= 1000) return Math.min(fromEnv, 60000);
  // 10s (was 5s): Atlas SRV DNS + TLS from a cold Render instance can exceed
  // 5s, which made every attempt abort before selection could succeed.
  return 10000;
}

mongoose.connection.on("connected", () => {
  attempt = 0;
  lastError = null;
  lastConnectedAt = new Date().toISOString();
});
mongoose.connection.on("reconnected", () => {
  attempt = 0;
  lastError = null;
  lastConnectedAt = new Date().toISOString();
  console.log("[db] MongoDB reconnected");
});
mongoose.connection.on("disconnected", () => {
  console.warn("[db] MongoDB disconnected");
  // After an established connection drops, give the driver's own topology
  // reconnect a chance first, then re-run connectDB if still down. Initial
  // connection failures schedule their own retry in connectDB's catch.
  if (lastConnectedAt && !connecting) scheduleRetry(15000);
});
mongoose.connection.on("error", (err) => {
  const { name, code, category } = recordError(err);
  console.error(`[db] MongoDB error: ${name}${code != null ? ` (${code})` : ""} [${category}]`);
});

export const connectDB = async () => {
  if (isDbConnected()) return mongoose.connection;
  if (connecting) return connecting;
  if (mongoose.connection.readyState === 2) {
    // Driver is already (re)connecting; check again shortly instead of
    // calling mongoose.connect() on an active connection.
    scheduleRetry(15000);
    return null;
  }

  const { uri, info } = inspectUri(process.env.MONGODB_URI);
  attempt += 1;
  lastAttemptAt = new Date().toISOString();

  const configCategory = !info.configured
    ? "missing_uri"
    : info.placeholderDetected
      ? "placeholder_password"
      : info.scheme === "invalid" || info.hasWhitespace
        ? "invalid_uri"
        : null;
  if (configCategory) {
    const { category, hint } = recordConfigError(configCategory);
    const delayMs = backoffMs(category);
    console.error(`[db] MongoDB not configured correctly [${category}]: ${hint} Retrying in ${Math.round(delayMs / 1000)}s`);
    scheduleRetry(delayMs);
    return null;
  }
  if (!info.hasDatabaseName) {
    console.warn('[db] MONGODB_URI has no database name; Mongoose will use the default "test" database');
  }

  connecting = (async () => {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: serverSelectionTimeoutMs(),
        connectTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        heartbeatFrequencyMS: 10000,
        maxPoolSize: 10,
        minPoolSize: 0,
        // Atlas endpoints are IPv4; forcing family 4 avoids hangs where the
        // host resolves/tries IPv6 first and never falls back in time.
        family: 4,
      });
      attempt = 0;
      lastError = null;
      lastConnectedAt = new Date().toISOString();
      console.log("[db] MongoDB connected");
      return conn;
    } catch (error) {
      const { name, code, category, hint } = recordError(error);
      const delayMs = backoffMs(category);
      console.error(
        `[db] MongoDB connection failed (attempt ${attempt}): ${name}${code != null ? ` (${code})` : ""} [${category}] ${hint} Retrying in ${Math.round(delayMs / 1000)}s`
      );
      connecting = null;
      scheduleRetry(delayMs);
      return null;
    } finally {
      if (isDbConnected()) connecting = null;
    }
  })();
  return connecting;
};
