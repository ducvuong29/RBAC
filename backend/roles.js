const express = require("express");
const { Role, Permission, User } = require("./models");
const {
  fail, fieldError, validateBody, identity, trim, nullable, matches, nameValid,
  listQuery, listResult, sublist, roleSummary, permissionView
} = require("./http");
const { activeUsers, requirePermission, withinPermissions, findRole, mutate } = require("./rbac");

const roles = express.Router();
const permissions = express.Router();
const fields = {
  name: [false, trim, nameValid, "Tên vai trò phải có từ 2 đến 100 ký tự."],
  description: [false, nullable, value => value === null || typeof value === "string", "Mô tả phải là chuỗi."]
};
const permissionsField = [true, identity, value => Array.isArray(value) && value.every(code => typeof code === "string"),
  "permissions phải là mảng mã quyền."];

function roleView(role, userCount) {
  const { description, isSystem, permissions, createdAt, updatedAt } = role;
  return { ...roleSummary(role), description, isSystem, permissions, userCount, createdAt, updatedAt };
}

async function roleWithCount(role, session) {
  const count = await User.countDocuments({ roles: role._id, ...activeUsers }).session(session ?? null);
  return roleView(role, count);
}

async function validatePermissions(requested, session) {
  const unique = [...new Set(requested)];
  const known = await Permission.find({ code: { $in: unique } }).session(session).distinct("code");
  const unknown = unique.filter(code => !known.includes(code));
  if (unknown.length) {
    fail(400, "PERMISSION_NOT_FOUND", "Có mã quyền không tồn tại.",
      unknown.map(() => fieldError("permissions", "NOT_FOUND", "Một mã quyền không có trong danh mục.")));
  }
  return unique.sort();
}

function protectSystem(role) {
  if (role.isSystem) fail(409, "SYSTEM_ROLE_PROTECTED", "Không thể thay đổi bộ quyền hoặc xóa vai trò hệ thống.");
}

roles.get("/", requirePermission("roles:read"), async (req, res) => {
  const paging = listQuery(req.query, { search: ["name", "code"], sortable: ["name", "code", "createdAt"], defaultSort: "name" });
  const [data, total] = await Promise.all([
    Role.find(paging.filter).sort(paging.sort).skip((paging.page - 1) * paging.limit).limit(paging.limit),
    Role.countDocuments(paging.filter)
  ]);
  res.json(listResult(await Promise.all(data.map(role => roleWithCount(role))), total, paging));
});

roles.post("/", requirePermission("roles:create"), async (req, res) => {
  const values = validateBody(req.body, {
    ...fields,
    name: [true, ...fields.name.slice(1)],
    code: [true, trim, matches(/^[a-z][a-z0-9-]{2,49}$/), "Mã cần 3–50 ký tự, bắt đầu bằng chữ thường."],
    permissions: permissionsField
  });
  const result = await mutate(req, "roles:create", async ({ session, permissions: granted }) => {
    values.permissions = await validatePermissions(values.permissions, session);
    withinPermissions(granted, values.permissions);
    const role = new Role(values);
    await role.save({ session });
    return roleView(role, 0);
  });
  res.location("/api/v1/roles/" + result.id).status(201).json(result);
});

roles.get("/:roleId", requirePermission("roles:read"), async (req, res) => {
  res.json(await roleWithCount(await findRole(req.params.roleId)));
});

roles.patch("/:roleId", requirePermission("roles:update"), async (req, res) => {
  const changes = validateBody(req.body, fields);
  const result = await mutate(req, "roles:update", async ({ session }) => {
    const role = await findRole(req.params.roleId, session);
    role.set(changes);
    await role.save({ session });
    return roleWithCount(role, session);
  });
  res.json(result);
});

roles.delete("/:roleId", requirePermission("roles:delete"), async (req, res) => {
  await mutate(req, "roles:delete", async ({ session }) => {
    const role = await findRole(req.params.roleId, session);
    protectSystem(role);
    const assigned = await User.exists({ roles: role._id, ...activeUsers }).session(session);
    if (assigned) fail(409, "ROLE_IN_USE", "Vai trò đang được gán cho người dùng.");
    await role.deleteOne({ session });
  });
  res.status(204).end();
});

roles.get("/:roleId/permissions", requirePermission("roles:read"), async (req, res) => {
  const role = await findRole(req.params.roleId);
  const catalog = await Permission.find({ code: { $in: role.permissions } }).sort({ resource: 1, code: 1 });
  res.json(sublist(catalog.map(permissionView)));
});

roles.put("/:roleId/permissions", requirePermission("roles:update"), async (req, res) => {
  const { permissions: requested } = validateBody(req.body, { permissions: permissionsField });
  const result = await mutate(req, "roles:update", async ({ session, permissions: granted }) => {
    const role = await findRole(req.params.roleId, session);
    protectSystem(role);
    const updated = await validatePermissions(requested, session);
    const changed = [
      ...updated.filter(code => !role.permissions.includes(code)),
      ...role.permissions.filter(code => !updated.includes(code))
    ];
    withinPermissions(granted, changed);
    role.permissions = updated;
    await role.save({ session });
    return roleWithCount(role, session);
  });
  res.json(result);
});

permissions.get("/", requirePermission("permissions:read"), async (req, res) => {
  const { resource } = req.query;
  if (Object.keys(req.query).some(key => key !== "resource") ||
      (resource !== undefined && (typeof resource !== "string" || !resource.trim()))) {
    fail(400, "INVALID_QUERY_PARAMETER", "Chỉ hỗ trợ lọc theo resource.");
  }
  const catalog = await Permission.find(resource ? { resource } : {}).sort({ resource: 1, code: 1 });
  res.json(sublist(catalog.map(permissionView)));
});

module.exports = { roles, permissions };
