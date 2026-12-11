const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const authRouter = require("./auth");
const users = require("./users");
const { roles, permissions } = require("./roles");
const { authenticate, prepareDatabase } = require("./rbac");
const { fail, handleError } = require("./http");
require("dotenv").config({ quiet: true });

const app = express();
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "http://localhost:5500,http://127.0.0.1:5500")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(cors({
  origin: (origin, callback) => callback(null, allowedOrigins.has(origin)),
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
  allowedHeaders: ["Authorization", "Content-Type"],
  exposedHeaders: ["Location"]
}));
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) => {
  const healthy = mongoose.connection.readyState === 1;
  res.status(healthy ? 200 : 503).json({ status: healthy ? "ok" : "unavailable" });
});

const secret = process.env.JWT_SECRET;
const expiresIn = Number(process.env.ACCESS_TOKEN_TTL ?? 3600);
app.use("/api/v1", authRouter(secret, expiresIn));
app.use("/api/v1/users", authenticate(secret), users);
app.use("/api/v1/roles", authenticate(secret), roles);
app.use("/api/v1/permissions", authenticate(secret), permissions);
app.use((_req, res) => {
  fail(404, "ENDPOINT_NOT_FOUND", "Endpoint không tồn tại.");
});

app.use(handleError);

async function start() {
  if (!process.env.MONGODB_URI || !secret || Buffer.byteLength(secret) < 32 ||
      !Number.isInteger(expiresIn) || expiresIn < 1) {
    console.error("Set MONGODB_URI, JWT_SECRET (at least 32 bytes) and a positive ACCESS_TOKEN_TTL.");
    process.exitCode = 1;
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    await prepareDatabase();
  } catch (error) {
    console.error("Database startup failed.", error.name);
    await mongoose.disconnect();
    process.exitCode = 1;
    return;
  }
  const port = Number(process.env.PORT || 3001);
  app.listen(port, "0.0.0.0", () => console.log("RBAC API listening on port", port));
}

void start();
