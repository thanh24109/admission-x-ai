# Đăng nhập bằng Google cho sinh viên

Sinh viên đã lưu **Email cá nhân** trong Hồ sơ có thể đăng nhập bằng đúng tài khoản Google đó.

## 1. Tạo Client ID trên Google Cloud Console

1. Mở <https://console.cloud.google.com>, tạo hoặc chọn một project.
2. Vào **Google Auth Platform** (hoặc **APIs & Services → OAuth consent screen**):
   - điền tên ứng dụng và email hỗ trợ;
   - Audience chọn **External**, vì sinh viên dùng Gmail cá nhân;
   - không cần thêm scope nào.
3. Nếu ứng dụng ở trạng thái **Testing**, thêm Gmail dùng để thử vào **Test users**. Khi dùng thật,
   bấm **Publish app**.
4. Vào **Clients → Create client** (hoặc **Credentials → Create credentials → OAuth client ID**),
   chọn loại **Web application**.
5. Ở **Authorized JavaScript origins**, thêm:
   - `http://localhost`
   - `http://localhost:3000`
   - tên miền thật (bắt buộc HTTPS) khi triển khai.

   Không cần điền Authorized redirect URIs.
6. Chép **Client ID** (dạng `….apps.googleusercontent.com`) vào `.env` ở thư mục gốc:

   ```
   GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   ```

   Hệ thống không dùng Client secret.
7. Chạy `npm run db:migrate` (bản `0016_personal_email_unique`) và khởi động lại API.

Thay đổi trên Google Cloud Console có thể mất vài phút mới có hiệu lực.

## 2. Luồng xử lý

1. Trang `/login` gọi `GET /api/v1/auth/google` lấy Client ID rồi vẽ nút của Google
   (`lib/googleIdentity.ts`, `components/auth/GoogleLoginButton.tsx`).
2. Sinh viên chọn tài khoản, Google trả ID token cho trình duyệt.
3. Trình duyệt gửi `POST /api/v1/auth/google {credential, rememberMe}`.
4. API kiểm tra chữ ký (khóa công khai của Google), `aud`, `iss`, `exp`, `email_verified`
   (`core/google_identity.py`), tìm sinh viên theo `personal_email` rồi cấp phiên đăng nhập
   như đăng nhập bằng mật khẩu.

## 3. Quy tắc

| Trường hợp | Kết quả |
|---|---|
| Sinh viên đang hoạt động, email cá nhân trùng email Google | Đăng nhập |
| Email Google chưa có trong hồ sơ nào, hoặc tài khoản không phải sinh viên | 403 `google_not_linked` |
| Tài khoản bị khóa, tạm ngưng | 403 `account_disabled` |
| Đang dùng mật khẩu tạm (mới tạo hoặc vừa được đặt lại) | 403 `google_password_change_required` |
| Token sai, hết hạn, cấp cho ứng dụng khác | 401 `invalid_google_token` |
| Chưa đặt `GOOGLE_CLIENT_ID` | 503 `google_login_disabled` |

- Không tự tạo tài khoản và không tự liên kết.
- Mỗi email cá nhân chỉ thuộc một tài khoản (409 `personal_email_taken` khi lưu hồ sơ).
- So khớp không phân biệt hoa thường, nhưng phải đúng dấu chấm trong Gmail như địa chỉ Google
  hiển thị.

## 4. Giới hạn

Email cá nhân chưa được xác minh lúc lưu hồ sơ. Nếu sinh viên nhập nhầm email của người khác,
chủ email đó đăng nhập được vào tài khoản của sinh viên. Muốn chặn hẳn, cần thêm bước xác minh
khi lưu (ví dụ bắt đăng nhập Google ngay trong Hồ sơ để liên kết).
