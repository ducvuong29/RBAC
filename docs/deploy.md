# Triển khai Netlify và Render

Trong đề, triển khai online là phần cộng điểm. Thực hiện lần đầu bằng tài khoản có quyền kết nối repo GitHub. Bản khởi tạo có thể kiểm tra kết nối qua `GET /health`. Chạy T01–T24 sau khi đã có API và dữ liệu seed.

## Render

1. Tạo **Web Service**, kết nối repo `ducvuong29/RBAC` và chọn nhánh đang dùng.
2. Chọn runtime **Node**, root directory `backend`, build command `npm ci`, start command `npm start` và health check path `/health`. Render cấp `PORT`. Sau khi kết nối CSDL, chỉ báo healthy khi ứng dụng sẵn sàng phục vụ API.
3. Khi đã có API, cấu hình `MONGODB_URI`, `JWT_SECRET`, `ACCESS_TOKEN_TTL` và `CORS_ORIGINS` trong **Environment**. Với Atlas, cho phép outbound IP ranges của dịch vụ Render trong **Network Access**.
4. Seed một lần trên CSDL đích bằng quy trình seed đã triển khai. Mẫu seed xóa dữ liệu trong PDF chỉ phù hợp với CSDL thử nghiệm có thể làm lại.

[Hướng dẫn Express trên Render](https://render.com/docs/deploy-node-express-app) · [Kết nối Atlas](https://render.com/docs/connect-to-mongodb-atlas)

## Netlify

1. Đặt `API_BASE` trong `frontend/app.js` thành URL HTTPS của Render, theo dạng `https://<service>.onrender.com/api/v1`.
2. Chọn **Import an existing project** và kết nối repo GitHub. Cấu hình trong `netlify.toml` xuất trực tiếp thư mục `frontend`.
3. Lấy origin HTTPS Netlify vừa cấp, ví dụ `https://<site>.netlify.app`, rồi thêm vào `CORS_ORIGINS` bên Render. Origin gồm scheme và hostname, bỏ đường dẫn và dấu `/` cuối.
4. Mở URL Netlify để kiểm tra kết nối. Sau khi ứng dụng hoàn chỉnh, đăng nhập lần lượt với bốn vai trò và kiểm tra CORS, gọi API theo quyền, đăng xuất và phiên hết hạn.

[Hướng dẫn import repo trên Netlify](https://docs.netlify.com/manage/projects/add-new-project/)
