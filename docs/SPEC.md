---
id: SPEC-rbac
companions:
  - contracts.md
---

# Quản lý người dùng và phân quyền

## Mục tiêu

Xây dựng một ứng dụng fullstack để quản lý tài khoản theo quyền hiệu lực của từng người. Frontend và backend phải tương thích độc lập với hệ thống kiểm thử hoặc mock của giảng viên.

## Năng lực

| Mã | Yêu cầu | Tiêu chí hoàn thành |
| --- | --- | --- |
| CAP-1 | Đăng nhập và xem hồ sơ | Đăng nhập bằng JWT. `GET /me` trả hồ sơ, vai trò và hợp quyền hiện tại đã sắp xếp. Tài khoản khóa hoặc đã xóa bị chặn. |
| CAP-2 | Quản lý tài khoản | Tìm kiếm, lọc, phân trang, xem, tạo, sửa, khóa, mở khóa và xóa mềm theo hợp đồng. T01–T12 và T16–T18 đạt. |
| CAP-3 | Quản lý vai trò người dùng | Xem, gán và gỡ vai trò. Gọi lại PUT/DELETE giữ nguyên kết quả. Gỡ quyền có hiệu lực ngay với token đang dùng. T13–T15 đạt. |
| CAP-4 | Quản lý vai trò và danh mục quyền | Vai trò tùy chỉnh quản lý được. Vai trò hệ thống và vai trò đang dùng được bảo vệ. T19–T22 đạt. |
| CAP-5 | Sử dụng ứng dụng theo quyền | Có màn hình đăng nhập, Người dùng, Vai trò và Hồ sơ của tôi. Chức năng hiện theo quyền. Lỗi phiên và lỗi API được xử lý theo hợp đồng. |
| CAP-6 | Kiểm chứng và bàn giao | T01–T24 có kiểm tra mã HTTP, có ba ảnh chụp vai trò khác nhau và có hướng dẫn chạy. Khi triển khai online, dùng Netlify cho frontend và Render cho API. |

## Ràng buộc

- Node.js, Express, MongoDB, Mongoose, bcryptjs và jsonwebtoken. Frontend dùng React CDN, Axios, HTML và CSS. Dùng async/await trong cả hai phần.
- Backend tra quyền từ CSDL cho từng request. Mọi kiểm tra quyền dựa trên permission. UI dùng cùng mã permission để điều khiển hiển thị.
- Giữ đúng URI, tên trường, mã HTTP và định dạng JSON mô tả trong [hợp đồng](contracts.md).
- Trang 4 của đề yêu cầu sinh viên tự viết ứng dụng, được dùng AI để hỏi lỗi, khái niệm hoặc cú pháp. Mã khởi tạo trong repo chỉ cung cấp kiểm tra kết nối.
- Dữ liệu nộp dùng họ tên và email đúng theo trang 27 của đề. Tài khoản kiểm thử trên môi trường công khai cần dùng dữ liệu demo và cấu hình riêng.

## Ngoài phạm vi bắt buộc

Refresh token, đăng xuất phía server, giới hạn lần đăng nhập, sửa hồ sơ cá nhân hoặc mật khẩu, xem nguồn gốc quyền, liệt kê thành viên theo vai trò, ETag và nhật ký thao tác. Triển khai online là mục cộng điểm được chọn trong yêu cầu của dự án.

## Dấu hiệu hoàn thành

T01–T24 đạt trên CSDL thử nghiệm. Bốn vai trò đăng nhập được và hiển thị chức năng đúng quyền. Frontend đổi backend bằng một giá trị `API_BASE`. Hồ sơ nộp có mã nguồn, mẫu biến môi trường, Postman và ba ảnh giao diện.

## Cần bổ sung

URL mock của giảng viên và dữ liệu seed của lớp chưa được cung cấp. Đề mô tả danh sách quyền theo dạng `{data, meta}` nhưng chưa nêu các trường `meta` cho `GET /permissions`. Đối chiếu mock nếu bài chấm kiểm tra phần này.

Nguồn: đề Ex3 Fullstack RBAC, trang 4–18, 27, 32–42.
