# Fullstack RBAC

Ứng dụng quản lý người dùng và phân quyền theo vai trò. Backend Express dùng MongoDB và JWT. Frontend React dùng Axios và có thể được phục vụ từ một thư mục tĩnh.

## Chạy local

Yêu cầu Node.js 24, MongoDB replica set và một trình phục vụ file tĩnh như Python 3. Các thao tác RBAC dùng transaction để bảo vệ quy tắc phân quyền khi có nhiều request đồng thời.

Dùng MongoDB Atlas hoặc khởi tạo MongoDB local bằng Docker nếu chưa có replica set.

```powershell
docker run --name rbac-mongo -d -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec rbac-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

Từ thư mục gốc, chạy các lệnh sau rồi cấu hình `backend/.env` trên máy.

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

- Với Docker local, dùng `MONGODB_URI=mongodb://127.0.0.1:27017/it4409_rbac?replicaSet=rs0`.
- Đặt `JWT_SECRET` thành chuỗi ngẫu nhiên có ít nhất 32 byte. Giữ mặc định `PORT`, `ACCESS_TOKEN_TTL` và `CORS_ORIGINS` khi chạy local.

## Seed dữ liệu

Để chạy demo local, đặt `DEMO_SEED_PASSWORD` thành mật khẩu mạnh do bạn chọn. Seed demo có bốn tài khoản `admin@example.test`, `manager@example.test`, `auditor@example.test` và `member@example.test`, cùng các bản ghi dùng để kiểm tra tìm kiếm và vai trò tùy chỉnh.

```powershell
# Trong thư mục backend
npm run seed -- --demo
npm start
```

Để dùng dữ liệu lớp, tạo file local `seed-users.local.json`, đặt đường dẫn vào `SEED_USERS_FILE` và chạy `npm run seed` trong `backend`. File là mảng đối tượng gồm `email`, `fullName`, `password`, `roles` và `phone` nếu cần. Đặt sinh viên làm super-admin ở phần tử đầu và gán đủ các mã `super-admin`, `user-manager`, `auditor`, `member`, `teaching-assistant` trong bộ dữ liệu. Dùng mật khẩu riêng cho từng tài khoản. Seed bổ sung bản ghi thiếu và giữ nguyên mật khẩu, vai trò và trạng thái của những tài khoản đã có.

## Mở frontend

Từ thư mục gốc, chạy lệnh sau ở terminal thứ hai.

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Mở [frontend local](http://127.0.0.1:5500/) và đăng nhập bằng tài khoản đã seed. Kiểm tra trạng thái tại [backend local](http://localhost:3001/health). Đổi `API_BASE` trong `frontend/api.js` để trỏ frontend sang API khác.

## Tài liệu

- [Đặc tả](docs/SPEC.md)
- [Hợp đồng API và giao diện](docs/contracts.md)
- [Collection Postman T01–T24](postman/RBAC.postman_collection.json)
- [Thiết lập và chạy Postman](postman/README.md)
- [Ảnh super-admin](docs/screenshots/super-admin.png), [user-manager](docs/screenshots/user-manager.png) và [member](docs/screenshots/member.png) bằng dữ liệu demo
- [Triển khai Netlify và Render](docs/deploy.md)
