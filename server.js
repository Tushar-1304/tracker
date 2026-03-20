const express = require("express");
const http = require("http");
const path = require("path");
const cookieParser = require("cookie-parser");
const { Server } = require("socket.io");
const db = require("./db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;
const ADMIN_KEY = "12345";

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.socket.remoteAddress || "";
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/tushar", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.post("/api/location", (req, res) => {
  const {
    sessionId,
    displayName,
    latitude,
    longitude,
    accuracy,
    altitude,
    heading,
    speed,
  } = req.body;

  if (!sessionId || typeof sessionId !== "string") {
    return res.status(400).json({ error: "sessionId is required" });
  }

  if (!displayName || typeof displayName !== "string") {
    return res.status(400).json({ error: "displayName is required" });
  }

  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return res.status(400).json({ error: "Invalid latitude/longitude" });
  }

  const now = new Date().toISOString();

  db.upsertVisitor({
    session_id: sessionId,
    display_name: displayName.trim(),
    now,
    last_ip: getClientIp(req),
    user_agent: req.headers["user-agent"] || "",
  });

  db.insertLocation({
    session_id: sessionId,
    latitude,
    longitude,
    accuracy: accuracy ?? null,
    altitude: altitude ?? null,
    heading: heading ?? null,
    speed: speed ?? null,
    created_at: now,
  });

  const latest = db
    .getLatestLocations()
    .find((item) => item.session_id === sessionId);

  io.emit("location:update", latest);

  res.json({
    success: true,
    sessionId,
  });
});

app.get("/api/tushar/locations", (req, res) => {
  const key = req.headers["x-admin-key"] || req.query.key;

  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.json(db.getLatestLocations());
});

io.on("connection", (socket) => {
  socket.on("admin:join", (adminKey) => {
    if (adminKey === ADMIN_KEY) {
      socket.emit("admin:init", db.getLatestLocations());
    } else {
      socket.emit("admin:error", "Unauthorized");
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Visitor page: http://localhost:${PORT}/`);
  console.log(`Admin page: http://localhost:${PORT}/tushar`);
  console.log(`Admin key: ${ADMIN_KEY}`);
});
