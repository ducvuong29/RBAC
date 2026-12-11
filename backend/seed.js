const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { readFile } = require("node:fs/promises");
const { Permission, Role, User } = require("./models");
const { prepareDatabase } = require("./rbac");
const { nameValid, matches, email, phone, passwordValid } = require("./http");

require("dotenv").config({ quiet: true });

const descriptions = {
  "users:read": "Xem danh sách và chi tiết người dùng",
  "users:create": "Tạo người dùng",
  "users:update": "Sửa thông tin, khóa và mở khóa người dùng",
  "users:delete": "Xóa người dùng",
  "roles:read": "Xem vai trò và quyền của vai trò",
  "roles:create": "Tạo vai trò",
  "roles:update": "Sửa vai trò và thay bộ quyền",
  "roles:delete": "Xóa vai trò",
  "roles:assign": "Gán và gỡ vai trò",
  "permissions:read": "Xem danh mục quyền"
};
const auditor = ["users:read", "roles:read", "permissions:read"];
const manager = [...auditor, "users:create", "users:update", "roles:assign"];
const roles = [
  { code: "super-admin", name: "Quản trị viên tối cao", permissions: Object.keys(descriptions), isSystem: true },
  { code: "user-manager", name: "Quản lý người dùng", permissions: manager, isSystem: true },
  { code: "auditor", name: "Kiểm toán viên", permissions: auditor, isSystem: true },
  { code: "member", name: "Thành viên", permissions: [], isSystem: true },
  { code: "teaching-assistant", name: "Trợ giảng", permissions: ["users:read"], isSystem: false }
];

function demoUsers(password) {
  return [
    ["admin", "Minh Anh", ["super-admin"]],
    ["manager", "Bảo Trần", ["user-manager"]],
    ["auditor", "Lan Phạm", ["auditor"]],
    ["member", "Nguyen Hoang", ["member"]],
    ["assistant", "Thảo Lê", ["teaching-assistant"]],
    ["nguyen", "Nguyen Van An", ["member"]],
    ["khanh", "Khánh Vũ", ["member"]]
  ].map(([prefix, fullName, roles]) => ({
    email: prefix + "@example.test", fullName, roles, password
  }));
}

async function readSeedUsers(useDemo) {
  if (useDemo && !process.env.DEMO_SEED_PASSWORD) throw new Error("DEMO_SEED_PASSWORD is required.");
  if (!useDemo && !process.env.SEED_USERS_FILE) throw new Error("SEED_USERS_FILE is required.");
  const records = useDemo ? demoUsers(process.env.DEMO_SEED_PASSWORD)
    : JSON.parse(await readFile(process.env.SEED_USERS_FILE, "utf8"));
  if (!Array.isArray(records) || records.length === 0) throw new Error("Seed users must be a non-empty array.");

  const known = new Set(roles.map(role => role.code));
  const emails = new Set();
  const users = records.map(row => {
    const normalized = row.email?.trim().toLowerCase();
    const fullName = row.fullName?.trim();
    const ids = row.roles;
    if (!matches(email)(normalized) || emails.has(normalized) || !nameValid(fullName) ||
        !passwordValid(row.password) || (row.phone != null && !matches(phone)(row.phone)) ||
        !Array.isArray(ids) || !ids.length || !ids.every(code => known.has(code))) {
      throw new Error("Invalid seed record.");
    }
    emails.add(normalized);
    return { email: normalized, fullName, phone: row.phone ?? null, roles: [...new Set(ids)], password: row.password };
  });

  const assigned = new Set(users.flatMap(user => user.roles));
  if (!users[0].roles.includes("super-admin") || roles.some(role => !assigned.has(role.code))) {
    throw new Error("Seed the super-admin first and assign all five seed roles.");
  }
  return users;
}

async function seed({ useDemo = false } = {}) {
  const users = await readSeedUsers(useDemo);
  const prepared = [];
  for (const { password, ...user } of users) {
    prepared.push({ ...user, passwordHash: await bcrypt.hash(password, 10) });
  }
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    await prepareDatabase();
    await mongoose.connection.transaction(async session => {
      await mongoose.connection.collection("rbac_locks").updateOne(
        { _id: "mutations" }, { $inc: { revision: 1 } }, { session }
      );

      for (const [code, description] of Object.entries(descriptions)) {
        const [resource, action] = code.split(":");
        await Permission.updateOne({ code }, { $set: { resource, action, description } }, { upsert: true, session });
      }
      const roleIds = new Map();
      for (const { code, ...role } of roles) {
        const result = await Role.findOneAndUpdate({ code }, { $setOnInsert: role }, {
          upsert: true, returnDocument: "after", session
        });
        roleIds.set(code, result._id);
      }
      for (const { email, roles, ...user } of prepared) {
        await User.updateOne({ email }, { $setOnInsert: { ...user, roles: roles.map(code => roleIds.get(code)), createdAt: new Date(), updatedAt: new Date() } },
          { upsert: true, session, timestamps: false, setDefaultsOnInsert: true });
      }
      const active = await User.exists({ roles: roleIds.get("super-admin"), status: "active" }).session(session);
      if (!active) throw new Error("Seed would leave no active super-admin.");
    });
    return { permissionCount: Object.keys(descriptions).length, roleCount: roles.length, userCount: users.length };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  async function main() {
    try {
      const counts = await seed({ useDemo: process.argv.includes("--demo") });
      console.log("Seed complete", counts);
    } catch (error) {
      console.error("Seed failed. Check configuration, seed file, and MongoDB connectivity.", error.name);
      process.exitCode = 1;
    }
  }
  void main();
}

module.exports = { seed };
