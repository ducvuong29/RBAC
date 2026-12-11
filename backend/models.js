const { Schema, model } = require("mongoose");

const Permission = model("Permission", new Schema({
  code: { type: String, required: true, unique: true },
  resource: { type: String, required: true },
  action: { type: String, required: true },
  description: String
}));

const Role = model("Role", new Schema({
  code: { type: String, required: true, unique: true, immutable: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  description: { type: String, default: null },
  isSystem: { type: Boolean, default: false, immutable: true },
  permissions: [String]
}, { timestamps: true }));

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  phone: { type: String, default: null },
  passwordHash: { type: String, required: true, select: false },
  status: { type: String, enum: ["active", "locked", "deleted"], default: "active" },
  roles: [{ type: Schema.Types.ObjectId, ref: "Role" }],
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true });
userSchema.index({ roles: 1, status: 1 });

const User = model("User", userSchema);

module.exports = { Permission, Role, User };
