const objectId = /^[a-f\d]{24}$/i;
const email = /^\S+@\S+\.\S+$/;
const phone = /^\+[1-9]\d{7,14}$/;
const password = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function fail(status, code, message, details) {
  throw new ApiError(status, code, message, details);
}

function fieldError(field, issue, message) {
  return { field, issue, message };
}

function validateBody(body, rules) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    fail(400, "VALIDATION_ERROR", "Body phải là đối tượng JSON.");
  }

  const details = Object.keys(body)
    .filter(key => !Object.hasOwn(rules, key))
    .map(key => fieldError(key, "FIELD_NOT_ALLOWED", "Không được gửi trường này."));
  const values = {};
  for (const [key, [required, normalize, validate, message, issue]] of Object.entries(rules)) {
    if (!Object.hasOwn(body, key)) {
      if (required) details.push(fieldError(key, "REQUIRED", "Trường này bắt buộc."));
      continue;
    }
    const value = normalize(body[key]);
    if (validate(value)) values[key] = value;
    else details.push(fieldError(key, issue || "INVALID_VALUE", message));
  }
  if (details.length) fail(400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", details);
  return values;
}

const identity = value => value;
const trim = value => typeof value === "string" ? value.trim() : value;
const lower = value => typeof value === "string" ? value.trim().toLowerCase() : value;
const nullable = value => trim(value) === "" ? null : trim(value);
const matches = regex => value => typeof value === "string" && regex.test(value);
const nameValid = value => typeof value === "string" && value.length >= 2 && value.length <= 100;
const passwordValid = value => matches(password)(value) && Buffer.byteLength(value, "utf8") <= 72;

function listQuery(query, { search, sortable, defaultSort, filters = {} }) {
  const details = [];
  const filter = {};
  const sort = {};
  for (const key of Object.keys(query)) {
    if (!["q", "sort", "page", "limit"].includes(key) && !Object.hasOwn(filters, key)) {
      details.push(fieldError(key, "INVALID_VALUE", "Tham số không được hỗ trợ."));
    }
  }

  function number(key, fallback, max) {
    const raw = query[key];
    if (raw === undefined) return fallback;
    const value = Number(raw);
    if (typeof raw !== "string" || !/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > max) {
      details.push(fieldError(key, "OUT_OF_RANGE", "Giá trị phân trang không hợp lệ."));
      return fallback;
    }
    return value;
  }

  const limit = number("limit", 10, 100);
  const page = number("page", 1, Math.floor(Number.MAX_SAFE_INTEGER / limit));
  const q = query.q;
  if (q !== undefined) {
    if (typeof q !== "string" || q.trim().length < 2) {
      details.push(fieldError("q", "INVALID_VALUE", "Từ khóa cần ít nhất 2 ký tự."));
    } else {
      const literal = q.trim().replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");
      filter.$or = search.map(key => ({ [key]: { $regex: literal, $options: "i" } }));
    }
  }

  const sortBy = query.sort ?? defaultSort;
  const fields = typeof sortBy === "string" ? sortBy.split(",").map(field => field.trim()) : [""];
  for (const field of fields) {
    const key = field.replace(/^-/, "");
    if (!sortable.includes(key)) details.push(fieldError("sort", "FIELD_NOT_SORTABLE", "Trường sắp xếp không hợp lệ."));
    else sort[key] = field.startsWith("-") ? -1 : 1;
  }
  sort._id = 1;

  for (const [key, [dbKey, check]] of Object.entries(filters)) {
    if (query[key] === undefined) continue;
    if (check(query[key])) filter[dbKey] = query[key];
    else details.push(fieldError(key, "INVALID_VALUE", "Giá trị lọc không hợp lệ."));
  }
  if (details.length) fail(400, "INVALID_QUERY_PARAMETER", "Tham số truy vấn không hợp lệ.", details);
  return { page, limit, sort, filter };
}

function listResult(data, totalItems, { page, limit }) {
  return { data, meta: { page, limit, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / limit)) } };
}

function sublist(data) {
  return { data, meta: { totalItems: data.length } };
}

function roleSummary(role) {
  return { id: String(role._id), code: role.code, name: role.name };
}

function userView(user) {
  const { email, fullName, phone, status, roles, lastLoginAt, createdAt, updatedAt } = user;
  return { id: String(user._id), email, fullName, phone, status, roles: roles.filter(Boolean).map(roleSummary), lastLoginAt, createdAt, updatedAt };
}

function permissionView({ code, resource, action, description }) {
  return { code, resource, action, description };
}

function handleError(err, _req, res, _next) {
  let error = err;
  if (err.type === "entity.parse.failed") error = new ApiError(400, "MALFORMED_JSON", "Body không phải JSON hợp lệ.");
  if (err.type === "entity.too.large") error = new ApiError(400, "VALIDATION_ERROR", "Body vượt quá dung lượng cho phép.");
  if (err.code === 11000 && err.keyPattern?.email) error = new ApiError(409, "EMAIL_ALREADY_EXISTS", "Email đã tồn tại.");
  if (err.code === 11000 && err.keyPattern?.code) error = new ApiError(409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");
  if (!(error instanceof ApiError)) {
    console.error("API request failed", err?.name || "Error");
    error = new ApiError(500, "INTERNAL_ERROR", "Lỗi phía máy chủ.");
  }
  res.status(error.status).json({ error: { code: error.code, message: error.message, details: error.details } });
}

module.exports = {
  fail, fieldError, validateBody, objectId, email, phone, identity, trim, lower, nullable, matches, nameValid,
  passwordValid, listQuery, listResult, sublist, roleSummary, userView, permissionView, handleError
};
