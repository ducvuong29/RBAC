// Change this URL to the Render API base when deploying the starter.
const API_BASE = "http://localhost:3001/api/v1";
const healthUrl = new URL("/health", API_BASE);
const element = React.createElement;

function App() {
  const [message, setMessage] = React.useState("Kiểm tra kết nối giữa frontend và backend.");
  const [checking, setChecking] = React.useState(false);

  async function checkBackend() {
    setChecking(true);
    try {
      const { data } = await axios.get(healthUrl.href, { timeout: 10000 });
      setMessage(data.status === "ok" ? "Backend đã phản hồi." : "Phản hồi backend không hợp lệ.");
    } catch {
      setMessage("Không kết nối được backend. Kiểm tra URL, máy chủ hoặc CORS.");
    } finally {
      setChecking(false);
    }
  }

  return element("main", null,
    element("h1", null, "Quản lý người dùng và phân quyền"),
    element("p", { role: "status" }, message),
    element("button", { type: "button", disabled: checking, onClick: checkBackend },
      checking ? "Đang kiểm tra…" : "Kiểm tra kết nối")
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(element(App));
