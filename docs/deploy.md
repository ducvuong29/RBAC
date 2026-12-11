# Triển khai Netlify và Render

Trong đề, triển khai online là phần cộng điểm. Thực hiện lần đầu bằng tài khoản có quyền kết nối repo GitHub. Dùng `GET /health` để kiểm tra trạng thái API. Chạy T01–T24 trên môi trường kiểm thử đã seed.

## Render

1. Tạo **Web Service**, kết nối repo `ducvuong29/RBAC` và chọn nhánh đang dùng.
2. Chọn runtime **Node**, root directory `backend`, build command `npm ci`, start command `npm start` và health check path `/health`. Render cấp `PORT`.
3. Cấu hình `MONGODB_URI`, `JWT_SECRET`, `ACCESS_TOKEN_TTL` và `CORS_ORIGINS` trong **Environment**. MongoDB phải hỗ trợ transaction (Atlas hoặc replica set). Với Atlas, cho phép outbound IP ranges của dịch vụ Render trong **Network Access**.
4. Seed CSDL đích theo [README](../README.md#seed-dữ-liệu). Có thể chạy lệnh seed trên máy local bằng cấu hình CSDL đích và quyền kết nối Atlas. Dùng các giá trị mật khẩu riêng và dữ liệu được phép hiển thị công khai.

[Hướng dẫn Express trên Render](https://render.com/docs/deploy-node-express-app) · [Kết nối Atlas](https://render.com/docs/connect-to-mongodb-atlas)

## Netlify

1. Đặt `API_BASE` trong `frontend/api.js` thành URL HTTPS của Render, theo dạng `https://<service>.onrender.com/api/v1`.
2. Chọn **Import an existing project** và kết nối repo GitHub. Cấu hình trong `netlify.toml` xuất trực tiếp thư mục `frontend`.
3. Lấy origin HTTPS Netlify vừa cấp, ví dụ `https://<site>.netlify.app`, rồi thêm vào `CORS_ORIGINS` bên Render. Origin gồm scheme và hostname, bỏ đường dẫn và dấu `/` cuối.
4. Mở URL Netlify, đăng nhập lần lượt với bốn vai trò và kiểm tra CORS, gọi API theo quyền, đăng xuất và phiên hết hạn.

[Hướng dẫn import repo trên Netlify](https://docs.netlify.com/manage/projects/add-new-project/)
