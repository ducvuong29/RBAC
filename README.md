# Fullstack RBAC

Repo khởi tạo cho bài tập quản lý người dùng và phân quyền. Backend và frontend hiện có trang kiểm tra kết nối. Các API và màn hình quản trị trong đặc tả là các phần cần triển khai.

## Chạy local

Yêu cầu Node.js 24 và Python 3. Mở hai terminal từ thư mục gốc.

```powershell
cd backend
npm ci
npm start
```

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Mở [frontend local](http://127.0.0.1:5500/) và bấm **Kiểm tra kết nối**. Có thể kiểm tra trực tiếp tại [backend local](http://localhost:3001/health). Tạo `backend/.env` từ `backend/.env.example` khi cần đổi cấu hình.

## Tài liệu

- [Đặc tả](docs/SPEC.md)
- [Hợp đồng API và giao diện](docs/contracts.md)
- [Collection Postman T01–T24](postman/RBAC.postman_collection.json)
- [Thiết lập và chạy Postman](postman/README.md)
- [Triển khai Netlify và Render](docs/deploy.md)
