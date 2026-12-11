const API_BASE = window.location.hostname === "rbac-ducvuong29.netlify.app"
  ? "https://rbac-api-t9hr.onrender.com/api/v1"
  : "http://localhost:3001/api/v1";
const TOKEN_KEY = "rbac.accessToken";
const EXPIRED = "rbac:expired";
const api = axios.create({ baseURL: API_BASE, timeout: 10000 });

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

function expire() {
  setToken(null);
  window.dispatchEvent(new Event(EXPIRED));
}

api.interceptors.request.use(config => {
  if (config.url === "/auth/tokens") return config;
  const token = getToken();
  if (!token) {
    expire();
    throw { status: 401, code: "UNAUTHENTICATED", message: "Phiên đăng nhập đã hết hạn.", details: [] };
  }
  config.headers.set("Authorization", "Bearer " + token);
  return config;
});

api.interceptors.response.use(response => response, error => {
  if (axios.isCancel(error) || error.status === 401) throw error;
  const status = error.response?.status ?? 0;
  const serverError = error.response?.data?.error;
  if (status === 401 && error.config?.url !== "/auth/tokens") {
    const requestToken = error.config?.headers?.get("Authorization");
    const activeToken = getToken();
    if (!activeToken || requestToken === "Bearer " + activeToken) expire();
  }
  throw {
    status,
    code: serverError?.code ?? (status ? "HTTP_" + status : "NETWORK_ERROR"),
    message: serverError?.message ?? (status ? "Máy chủ trả lỗi " + status + "." : "Không kết nối được máy chủ."),
    details: Array.isArray(serverError?.details) ? serverError.details : []
  };
});

async function listAll(path, signal) {
  const data = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await api.get(path, { signal, params: { page, limit: 100 } });
    data.push(...response.data.data);
    totalPages = response.data.meta?.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages);
  return data;
}
