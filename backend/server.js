const express = require("express");
const cors = require("cors");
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
  res.json({ status: "ok", stage: "starter" });
});

// Mount the assignment's API routers at /api/v1 here.
app.use((_req, res) => {
  res.status(404).json({
    error: { code: "ENDPOINT_NOT_FOUND", message: "Endpoint không tồn tại." }
  });
});

app.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      error: { code: "MALFORMED_JSON", message: "Body không phải JSON hợp lệ." }
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Body vượt quá dung lượng cho phép." }
    });
  }

  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Lỗi phía máy chủ." }
  });
});

const port = process.env.PORT || 3001;
app.listen(port, "0.0.0.0", () => console.log(`RBAC starter listening on port ${port}`));
