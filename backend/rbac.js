const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { User, Role } = require("./models");
const { fail, fieldError, matches, objectId } = require("./http");

const jwtOptions = { algorithms: ["HS256"] };
const activeUsers = { status: { $ne: "deleted" } };

function effectivePermissions(roles) {
  return new Set(roles.filter(Boolean).flatMap(role => role.permissions));
}

async function currentUser(id, session = null) {
  const user = await User.findOne({ _id: id, status: "active" }).session(session).populate("roles");
  if (!user) fail(401, "INVALID_TOKEN", "Tài khoản không còn hoạt động.");
  return user;
}

function authenticate(secret) {
  return async (req, _res, next) => {
    const header = req.get("Authorization");
    if (!header) fail(401, "UNAUTHENTICATED", "Thiếu Bearer token.");
    const token = header.match(/^Bearer\s+(\S+)$/i);
    if (!token) fail(401, "INVALID_TOKEN", "Bearer token không hợp lệ.");
    let payload;
    try {
      payload = jwt.verify(token[1], secret, jwtOptions);
    } catch (error) {
      if (error.name === "TokenExpiredError") fail(401, "TOKEN_EXPIRED", "Phiên đăng nhập đã hết hạn.");
      fail(401, "INVALID_TOKEN", "Bearer token không hợp lệ.");
    }
    if (!matches(objectId)(payload?.sub)) fail(401, "INVALID_TOKEN", "Bearer token không hợp lệ.");
    req.user = await currentUser(payload.sub);
    req.permissions = effectivePermissions(req.user.roles);
    next();
  };
}

function assertPermission(permissions, required) {
  if (!permissions.has(required)) fail(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
}

function requirePermission(permission) {
  return (req, _res, next) => {
    assertPermission(req.permissions, permission);
    next();
  };
}

function withinPermissions(permissions, requested) {
  if (requested.some(code => !permissions.has(code))) {
    fail(403, "PRIVILEGE_ESCALATION", "Thao tác yêu cầu quyền mà bạn không có.");
  }
}

function forbidSelf(actor, target) {
  if (String(actor._id) === String(target._id)) fail(403, "SELF_ACTION_FORBIDDEN", "Không thể thực hiện thao tác này với chính mình.");
}

async function findUser(id, session) {
  if (!matches(objectId)(id)) fail(404, "USER_NOT_FOUND", "Không tìm thấy người dùng.");
  const user = await User.findOne({ _id: id, ...activeUsers }).session(session ?? null).populate("roles");
  if (!user) fail(404, "USER_NOT_FOUND", "Không tìm thấy người dùng.");
  return user;
}

async function findRole(id, session) {
  if (!matches(objectId)(id)) fail(404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  const role = await Role.findById(id).session(session ?? null);
  if (!role) fail(404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  return role;
}

async function checkLastSuperAdmin(user, session) {
  const role = user.roles.find(item => item?.code === "super-admin");
  if (user.status !== "active" || !role) return;
  const another = await User.exists({ _id: { $ne: user._id }, status: "active", roles: role._id }).session(session);
  if (!another) fail(409, "LAST_SUPER_ADMIN", "Phải còn ít nhất một super-admin hoạt động.");
}

function rejectUnknownRoles(ids) {
  fail(400, "ROLE_NOT_FOUND", "Có vai trò không tồn tại.",
    ids.map(() => fieldError("roleIds", "NOT_FOUND", "Một vai trò được chọn không còn tồn tại.")));
}

async function mutate(req, required, operation) {
  return mongoose.connection.transaction(async session => {
    // Acquire the same write lock before reading RBAC state. MongoDB retries
    // write conflicts, so a competing request rechecks invariants after commit.
    await mongoose.connection.collection("rbac_locks").updateOne(
      { _id: "mutations" }, { $inc: { revision: 1 } }, { session }
    );
    const actor = await currentUser(req.user._id, session);
    const permissions = effectivePermissions(actor.roles);
    assertPermission(permissions, required);
    return operation({ session, actor, permissions });
  });
}

async function prepareDatabase() {
  await Promise.all([User.init(), Role.init(), require("./models").Permission.init()]);
  await mongoose.connection.collection("rbac_locks").updateOne(
    { _id: "mutations" }, { $setOnInsert: { revision: 0 } }, { upsert: true }
  );
}

module.exports = {
  activeUsers, authenticate, requirePermission, assertPermission, withinPermissions, forbidSelf,
  findUser, findRole, checkLastSuperAdmin, rejectUnknownRoles, mutate, prepareDatabase
};
