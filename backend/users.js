const express = require("express");
const bcrypt = require("bcryptjs");
const { User, Role } = require("./models");
const {
  email, phone, objectId, identity, trim, lower, nullable, matches, nameValid, passwordValid,
  fail, validateBody, listQuery, listResult, sublist, userView, roleSummary
} = require("./http");
const {
  activeUsers, requirePermission, assertPermission, withinPermissions, forbidSelf, checkLastSuperAdmin,
  findUser, findRole, rejectUnknownRoles, mutate
} = require("./rbac");

const router = express.Router();
const profile = {
  email: [true, lower, matches(email), "Email không đúng định dạng."],
  fullName: [true, trim, nameValid, "Họ tên phải có từ 2 đến 100 ký tự."],
  phone: [false, nullable, value => value === null || matches(phone)(value), "Số điện thoại phải theo định dạng E.164."]
};
const creatable = {
  ...profile,
  password: [true, identity, passwordValid,
    "Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ số, ký tự đặc biệt và tối đa 72 byte.", "WEAK_PASSWORD"],
  roleIds: [false, identity, value => Array.isArray(value) && value.every(id => typeof id === "string"),
    "roleIds phải là mảng chuỗi."]
};
const editable = {
  ...profile,
  email: [false, ...profile.email.slice(1)],
  fullName: [false, ...profile.fullName.slice(1)],
  status: [false, identity, value => ["active", "locked"].includes(value), "Trạng thái chỉ nhận active hoặc locked."]
};

router.get("/", requirePermission("users:read"), async (req, res) => {
  const paging = listQuery(req.query, {
    search: ["fullName", "email"],
    sortable: ["fullName", "email", "createdAt", "lastLoginAt"],
    defaultSort: "-createdAt",
    filters: {
      status: ["status", value => ["active", "locked"].includes(value)],
      roleId: ["roles", matches(objectId)]
    }
  });
  const filter = { ...activeUsers, ...paging.filter };
  const [users, total] = await Promise.all([
    User.find(filter).sort(paging.sort).skip((paging.page - 1) * paging.limit).limit(paging.limit).populate("roles"),
    User.countDocuments(filter)
  ]);
  res.json(listResult(users.map(userView), total, paging));
});

router.post("/", requirePermission("users:create"), async (req, res) => {
  const { password, roleIds, ...profileValues } = validateBody(req.body, creatable);
  if (roleIds !== undefined) assertPermission(req.permissions, "roles:assign");
  if (roleIds?.some(id => !matches(objectId)(id))) rejectUnknownRoles(roleIds);
  const passwordHash = await bcrypt.hash(password, 10);
  const result = await mutate(req, "users:create", async ({ session, permissions }) => {
    if (roleIds !== undefined) assertPermission(permissions, "roles:assign");
    let roles;
    if (roleIds?.length) {
      const ids = [...new Set(roleIds.map(id => id.toLowerCase()))];
      roles = await Role.find({ _id: { $in: ids } }).session(session);
      if (roles.length !== ids.length) rejectUnknownRoles(ids);
      withinPermissions(permissions, roles.flatMap(role => role.permissions));
    } else {
      const member = await Role.findOne({ code: "member" }).session(session);
      if (!member) throw new Error("Missing member seed");
      roles = [member];
    }

    const user = new User({ ...profileValues, passwordHash, roles: roles.map(role => role._id) });
    await user.save({ session });
    await user.populate({ path: "roles", options: { session } });
    return userView(user);
  });
  res.location("/api/v1/users/" + result.id).status(201).json(result);
});

router.get("/:userId", requirePermission("users:read"), async (req, res) => {
  res.json(userView(await findUser(req.params.userId)));
});

router.patch("/:userId", requirePermission("users:update"), async (req, res) => {
  const changes = validateBody(req.body, editable);
  const result = await mutate(req, "users:update", async ({ session, actor }) => {
    const user = await findUser(req.params.userId, session);
    if (changes.status === "locked") {
      forbidSelf(actor, user);
      await checkLastSuperAdmin(user, session);
    }

    user.set(changes);
    await user.save({ session });
    return userView(user);
  });
  res.json(result);
});

router.delete("/:userId", requirePermission("users:delete"), async (req, res) => {
  await mutate(req, "users:delete", async ({ session, actor }) => {
    const user = await findUser(req.params.userId, session);
    forbidSelf(actor, user);
    await checkLastSuperAdmin(user, session);
    user.status = "deleted";
    await user.save({ session });
  });
  res.status(204).end();
});

router.get("/:userId/roles", requirePermission("users:read"), async (req, res) => {
  const user = await findUser(req.params.userId);
  res.json(sublist(user.roles.filter(Boolean).map(roleSummary)));
});

async function changeAssignment(req, res, remove) {
  await mutate(req, "roles:assign", async ({ session, actor, permissions }) => {
    const user = await findUser(req.params.userId, session);
    const role = await findRole(req.params.roleId, session);
    if (remove) forbidSelf(actor, user);
    withinPermissions(permissions, role.permissions);

    const assigned = user.roles.some(item => String(item?._id) === String(role._id));
    if (remove && assigned && role.code === "super-admin") await checkLastSuperAdmin(user, session);
    if (remove === assigned) {
      const action = remove ? "$pull" : "$addToSet";
      await User.updateOne({ _id: user._id }, { [action]: { roles: role._id } }, { session });
    }
  });
  res.status(204).end();
}

router.put("/:userId/roles/:roleId", requirePermission("roles:assign"), (req, res) => changeAssignment(req, res, false));
router.delete("/:userId/roles/:roleId", requirePermission("roles:assign"), (req, res) => changeAssignment(req, res, true));

module.exports = router;
