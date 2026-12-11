# Hợp đồng RBAC

## Dữ liệu và quyền

| Tài nguyên | Dữ liệu và kiểm tra |
| --- | --- |
| Permission | `code`, `resource`, `action`, `description`. Danh mục cố định do seed tạo và API chỉ đọc. |
| Role | `code` duy nhất, không đổi, biểu thức `^[a-z][a-z0-9-]{2,49}$`. `name` trim 2–100 ký tự, `description` tùy chọn, `isSystem` mặc định false và không đổi, `permissions` là mảng mã tồn tại trong danh mục. Có timestamps. |
| User | `email` duy nhất kể cả sau xóa mềm, trim, lowercase, theo `^\S+@\S+\.\S+$`. `fullName` trim 2–100 ký tự. `phone` tùy chọn hoặc null, theo `^\+[1-9]\d{7,14}$`. `passwordHash` dùng bcrypt và `select: false`. `status` là `active\|locked\|deleted`, mặc định active. `roles` là mảng ObjectId tham chiếu Role. Có `lastLoginAt` và timestamps. |

Mật khẩu khi tạo user có ít nhất 8 ký tự, gồm chữ hoa, chữ số và ký tự đặc biệt. User mới không được chỉ định vai trò nhận `member`.

| Permission | super-admin | user-manager | auditor | member |
| --- | :---: | :---: | :---: | :---: |
| `users:read` | ✓ | ✓ | ✓ | |
| `users:create`, `users:update` | ✓ | ✓ | | |
| `users:delete` | ✓ | | | |
| `roles:read`, `permissions:read` | ✓ | ✓ | ✓ | |
| `roles:create`, `roles:update`, `roles:delete` | ✓ | | | |
| `roles:assign` | ✓ | ✓ | | |

Bốn vai trò trên là vai trò hệ thống. Seed có bản thân làm super-admin đầu tiên, ít nhất một user-manager, một auditor, các member và một vai trò tùy chỉnh được gán cho ít nhất một người. Dùng họ tên và email theo yêu cầu trang 27. CSDL riêng của bài là `it4409_rbac`.

## Quy tắc nghiệp vụ

| Mã | Điều kiện | HTTP và mã lỗi |
| --- | --- | --- |
| BR-01 | Email và mã vai trò duy nhất | 409 `EMAIL_ALREADY_EXISTS` hoặc `ROLE_CODE_EXISTS` |
| BR-02 | Khi gán/gỡ vai trò, người gọi phải có mọi quyền trong vai trò. Khi tạo vai trò hoặc thay bộ quyền, người gọi phải có mọi quyền được cấp hoặc bị thay đổi. | 403 `PRIVILEGE_ESCALATION` |
| BR-03 | Tài khoản đang đăng nhập bị chặn khi tự khóa, tự xóa hoặc tự gỡ vai trò. | 403 `SELF_ACTION_FORBIDDEN` |
| BR-04 | Luôn còn ít nhất một super-admin active. Khóa, xóa và gỡ vai trò đều phải giữ điều kiện này, kể cả khi các thao tác diễn ra đồng thời. | 409 `LAST_SUPER_ADMIN` |
| BR-05 | Vai trò hệ thống được sửa tên, mô tả. Xóa hoặc đổi bộ quyền bị chặn. | 409 `SYSTEM_ROLE_PROTECTED` |
| BR-06 | Vai trò đang được gán cho user chưa xóa bị chặn khi xóa. | 409 `ROLE_IN_USE` |
| BR-07 | Hợp quyền tính từ các vai trò trong CSDL trên từng request, kể cả request với token cấp trước khi thay vai trò. | 403 `FORBIDDEN` nếu thiếu quyền |
| BR-08 | Đúng mật khẩu nhưng tài khoản khóa thì chặn đăng nhập. Tài khoản đã xóa được xử lý như tài nguyên vắng mặt. Token của tài khoản khóa hoặc xóa mất hiệu lực. | 403 `ACCOUNT_LOCKED`, 401 `INVALID_TOKEN` hoặc 404 `USER_NOT_FOUND` tùy ngữ cảnh |
| BR-09 | Thông tin role, permission và cờ quản trị từ client không có thẩm quyền. | 403 `FORBIDDEN` nếu thiếu quyền |

## Quy ước API

Base URL local `http://localhost:3001/api/v1`. Mọi API trong bảng trừ đăng nhập yêu cầu `Authorization: Bearer <accessToken>`. JSON dùng camelCase, ObjectId dạng chuỗi ở trường `id`, thời gian ISO 8601. Biểu diễn công khai không chứa `_id`, `__v` hay `passwordHash`. JWT chứa `sub` và claim thời gian chuẩn. Mật khẩu gửi trong JSON body.

- Trả trực tiếp tài nguyên cho response đơn. Danh sách phân trang có `{data, meta: {page, limit, totalItems, totalPages}}`. Mặc định page 1, limit 10, limit trong 1–100. Hướng dẫn trong đề dùng tối thiểu 1 cho `totalPages` khi rỗng.
- Các danh sách con trả `{data, meta: {totalItems}}`. Response 201 có `Location: /api/v1/<collection>/<id>`. Response 204 không có body.
- Mọi lỗi dùng `{error: {code, message, details?}}`. Mục `details` chứa `{field, issue, message}` khi lỗi gắn với trường. Dùng `VALIDATION_ERROR` với issue `FIELD_NOT_ALLOWED` khi body có trường lạ. JSON hỏng trả 400 `MALFORMED_JSON`. Query sai trả 400 `INVALID_QUERY_PARAMETER` kèm lỗi từng tham số.
- Thiếu token trả 401 `UNAUTHENTICATED`. Token sai trả 401 `INVALID_TOKEN`. Token hết hạn trả 401 `TOKEN_EXPIRED`. Thiếu quyền trả 403 `FORBIDDEN`. URI không khớp trả 404 `ENDPOINT_NOT_FOUND`. Lỗi server trả 500 `INTERNAL_ERROR` cùng thông điệp chung.
- CORS dùng `CORS_ORIGINS` theo origin, hỗ trợ preflight cho PATCH/PUT/DELETE, cho phép `Authorization` và `Content-Type`, công khai response header `Location`.

### Endpoint

| Method và URI tương đối | Quyền | HTTP | Input, output và lỗi riêng |
| --- | --- | --- | --- |
| `POST /auth/tokens` | Công khai | 200 | `grantType: "password"`, `email`, `password`. Trả `{tokenType: "Bearer", accessToken, expiresIn}`, cập nhật `lastLoginAt`. Thiếu trường hoặc grantType sai trả 400. Email/mật khẩu sai hoặc user đã xóa trả 401 `INVALID_CREDENTIALS`. |
| `GET /me` | Đã đăng nhập | 200 | User kèm `permissions` là hợp quyền đã sắp xếp. |
| `GET /users` | `users:read` | 200 | `q` ≥2 ký tự, tìm hoa thường trong tên và email, thoát ký tự regex. `status` là active/locked. `roleId` hợp lệ. `sort` cho phép fullName/email/createdAt/lastLoginAt, prefix `-` giảm dần, mặc định `-createdAt`. Có page/limit. `find` và `countDocuments` chạy song song. Bỏ user đã xóa. |
| `POST /users` | `users:create` | 201 | `email, fullName, phone?, password, roleIds?`. Mật khẩu yếu trả issue `WEAK_PASSWORD`. Role không tồn tại trả 400 `ROLE_NOT_FOUND`. Có `roleIds` cần `roles:assign` và BR-02. |
| `GET /users/:userId` | `users:read` | 200 | Trả User. ID sai, vắng hoặc đã xóa trả 404 `USER_NOT_FOUND`. |
| `PATCH /users/:userId` | `users:update` | 200 | Chỉ áp dụng các trường gửi lên trong `email, fullName, phone, status`. Status chỉ active/locked. Trả User. Áp dụng BR-01, BR-03, BR-04. |
| `DELETE /users/:userId` | `users:delete` | 204 | Xóa mềm. Áp dụng BR-03, BR-04. |
| `GET /users/:userId/roles` | `users:read` | 200 | Danh sách tóm tắt vai trò. |
| `PUT /users/:userId/roles/:roleId` | `roles:assign` | 204 | Không cần body. Gán idempotent, không trùng. Áp dụng BR-02. ID không hợp lệ hoặc không tồn tại trả 404. |
| `DELETE /users/:userId/roles/:roleId` | `roles:assign` | 204 | Gỡ idempotent. Áp dụng BR-02, BR-03, BR-04. ID không hợp lệ hoặc không tồn tại trả 404. |
| `GET /roles` | `roles:read` | 200 | `q` tìm name/code, page/limit, sort name/code/createdAt, mặc định name. Role chứa `userCount` của user chưa xóa. |
| `POST /roles` | `roles:create` | 201 | `code, name, description?, permissions`. Permission không tồn tại trả 400 `PERMISSION_NOT_FOUND`. Áp dụng BR-01, BR-02. |
| `GET /roles/:roleId` | `roles:read` | 200 | Trả Role hoặc 404 `ROLE_NOT_FOUND`. |
| `PATCH /roles/:roleId` | `roles:update` | 200 | Chỉ `name, description`. Trả Role. |
| `DELETE /roles/:roleId` | `roles:delete` | 204 | Áp dụng BR-05, BR-06. |
| `GET /roles/:roleId/permissions` | `roles:read` | 200 | Danh sách mô tả Permission. |
| `PUT /roles/:roleId/permissions` | `roles:update` | 200 | `{permissions: [...]}` thay toàn bộ bộ quyền. Trả Role. Permission không tồn tại trả 400 `PERMISSION_NOT_FOUND`. Áp dụng BR-02, BR-05. |
| `GET /permissions` | `permissions:read` | 200 | Lọc theo query `resource`, sắp xếp theo resource rồi code. Trả `{data, meta}`. |

User công khai gồm `id, email, fullName, phone, status, roles, lastLoginAt, createdAt, updatedAt`. Mỗi phần tử trong `roles` gồm `id, code, name`. Role đầy đủ gồm `id, code, name, description, isSystem, permissions, userCount, createdAt, updatedAt`. Permission gồm `code, resource, action, description`.

## Frontend

- Đăng nhập bằng email/mật khẩu, lưu token vào sessionStorage, gọi `GET /me`. Axios request interceptor là nơi gắn Bearer. Response interceptor xử lý 401 ngoài đăng nhập, xóa token, báo phiên hết hạn và về đăng nhập. Đăng xuất xóa phiên cục bộ.
- Tab Người dùng cần `users:read`. Tab Vai trò và bộ lọc role cần `roles:read`. Hồ sơ luôn hiện, có tên, email, phone, vai trò và quyền. Member chỉ thấy hồ sơ. Các nút CRUD theo quyền tương ứng trong bảng API. Nút gán vai trò cần cả `roles:assign` và `roles:read`. Nút xóa vai trò hệ thống được ẩn.
- Bảng người dùng có số thứ tự liên tục, vai trò, badge trạng thái và thao tác. Tìm kiếm gọi backend sau debounce 400ms, bỏ q dưới hai ký tự. Đổi lọc, từ khóa hoặc limit quay về trang 1. Limit 5/10/20, khóa nút ở biên trang và lùi trang khi xóa dòng cuối của trang cuối.
- Modal người dùng kiểm tra đúng quy tắc dữ liệu và lỗi theo ô. Chuẩn hóa chuỗi, email viết thường, phone rỗng thành null. Mật khẩu và chọn role chỉ khi tạo, chọn role cần quyền gán. PATCH gửi đúng trường thay đổi. Báo email trùng tại ô email. Hiển thị “(bạn)” và khóa nút khóa/xóa ở dòng của mình.
- Modal gán vai trò khóa các vai trò vượt quyền và vai trò đang có của chính mình. Tính phần thêm/gỡ, gửi bằng `Promise.allSettled`, báo riêng thao tác thất bại và gọi lại danh sách khi tất cả đã kết thúc.
- Modal vai trò chỉ cho nhập code khi tạo. Nhóm quyền theo resource, khóa checkbox quyền vượt khả năng và toàn bộ bộ quyền của vai trò hệ thống. Khi sửa, PATCH tên/mô tả trước và PUT bộ quyền nếu đổi. Tải lại `/me` khi sửa vai trò. Xác nhận trước khi xóa người dùng hoặc vai trò.
- Khóa nút Lưu khi chờ request, tải danh sách lại sau thay đổi hoặc lỗi 404. Lỗi 403 hiển thị thông điệp backend và đồng bộ `/me`. Lỗi 400 theo ô nếu có details, lỗi 409 hiển thị thông điệp server. Có thông báo riêng khi lỗi mạng. Toast thành công tự ẩn khoảng 4 giây.
- Breakpoint 768px. Modal desktop rộng khoảng 460px. Mobile dùng chiều rộng khoảng 95%, bảng cuộn ngang, chữ nhỏ hơn và vùng tương tác tối thiểu 44×44px.
- Backend thật và mock của giảng viên dùng chung mã frontend. Chỉ đổi `API_BASE` khi chuyển môi trường.

## Nghiệm thu

Chạy Postman T01–T24 theo [hướng dẫn](../postman/README.md) trên dữ liệu thử nghiệm. Kiểm tra bốn vai trò trên trình duyệt, Bearer và preflight trong Network, phiên khi xóa token, và API trực tiếp bằng quyền member. Chụp ba ảnh vai trò khác nhau để nộp.
