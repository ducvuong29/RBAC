const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("./models");
const { validateBody, fail, identity, lower, matches, email, userView } = require("./http");
const { authenticate } = require("./rbac");

// A fixed dummy hash keeps the bcrypt path similar when an email is unknown.
const dummyHash = bcrypt.hashSync("unused-login-comparison", 10);

function authRouter(secret, expiresIn) {
  const router = express.Router();
  router.post("/auth/tokens", async (req, res) => {
    const credentials = validateBody(req.body, {
      grantType: [true, identity, value => value === "password", "grantType phải là password.", "UNSUPPORTED"],
      email: [true, lower, matches(email), "Email không đúng định dạng."],
      password: [true, identity, value => typeof value === "string" && value.length > 0, "Mật khẩu là bắt buộc."]
    });
    const user = await User.findOne({ email: credentials.email, status: { $ne: "deleted" } }).select("+passwordHash");
    const valid = await bcrypt.compare(credentials.password, user?.passwordHash ?? dummyHash);
    if (!user || !valid || Buffer.byteLength(credentials.password, "utf8") > 72) {
      fail(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    }
    if (user.status === "locked") fail(403, "ACCOUNT_LOCKED", "Tài khoản đã bị khóa.");

    const update = await User.updateOne({ _id: user._id, status: "active" }, { lastLoginAt: new Date() });
    if (!update.matchedCount) fail(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    const accessToken = jwt.sign({ sub: String(user._id) }, secret, { algorithm: "HS256", expiresIn });
    res.json({ tokenType: "Bearer", accessToken, expiresIn });
  });

  router.get("/me", authenticate(secret), (req, res) => {
    res.json({ ...userView(req.user), permissions: [...req.permissions].sort() });
  });
  return router;
}

module.exports = authRouter;
