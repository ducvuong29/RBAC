# Chạy Postman T01–T24

1. Chuẩn bị CSDL thử nghiệm có đủ bốn vai trò hệ thống và tài khoản tương ứng, rồi chạy backend. Có thể dùng chế độ seed demo trong [README](../README.md#seed-dữ-liệu).
2. Import `RBAC.postman_collection.json`. Tạo environment local với bốn cặp biến `adminEmail`/`adminPassword`, `managerEmail`/`managerPassword`, `auditorEmail`/`auditorPassword` và `memberEmail`/`memberPassword`. Giữ mật khẩu ở giá trị local.
3. Ghi đè `baseUrl` trong environment nếu cần. Mặc định dùng `http://localhost:3001/api/v1`. Chọn **Run collection** và chạy toàn bộ thư mục theo thứ tự.
4. Collection tạo email và mã role mới mỗi lượt. T15 dùng một tài khoản riêng để thử quyền sau khi gỡ vai trò. Bước cuối xóa mềm tài khoản thử nghiệm và xóa role tùy chỉnh. Nếu dừng giữa chừng, kiểm tra các bản ghi thử nghiệm trước khi chạy lại.
5. T04 kiểm tra mọi bản ghi trả về. Để kiểm tra cả trường hợp có kết quả, seed sẵn user active có tên hoặc email chứa chuỗi ASCII `nguyen`. Sau khi chạy, xóa các biến token do collection tạo trước khi xuất collection.

Kiểm tra giao diện với bốn vai trò và chụp ba ảnh từ các vai trò khác nhau để nộp.
