# Deploy lên VPS

Chạy trên một VPS bằng Docker Compose: Caddy (HTTPS) → web Next.js, và `/api/*` → FastAPI;
thêm worker xử lý tài liệu. Database và file vẫn ở Supabase.

## Trên VPS

```
/opt/epu-chatbot/
  .env                          khóa bí mật (mode 400, chủ sở hữu uid 10001)
  app/                          mã nguồn của nhánh main
  app/deploy/.env               DOMAIN=<tên miền>, REDIRECT_DOMAINS=www.<tên miền>, <tên khác> (không bí mật)
  models/hf/                    BGE-M3 (bộ nhớ đệm Hugging Face, ~2,3 GB)
  models/phobert/model_quantized.onnx
```

`compose.yml` tự đặt `APP_ENV=production`, tắt đăng nhập demo, đặt CORS và cookie theo tên miền,
nên `.env` chép từ máy dev vẫn dùng được.

## Lệnh thường dùng (trong `/opt/epu-chatbot/app`)

```bash
docker compose -f deploy/compose.yml build
docker compose -f deploy/compose.yml up -d
docker compose -f deploy/compose.yml ps
docker compose -f deploy/compose.yml logs --tail 100 api
```

Cập nhật mã nguồn, chạy từ máy dev (Git Bash), rồi build và up lại:

```bash
git -c core.autocrlf=false archive origin/main | ssh root@<IP> 'tar -x -C /opt/epu-chatbot/app'
```

Đổi tên miền: sửa `deploy/.env`, build lại `web` (địa chỉ API nằm trong bản build), rồi `up -d`.

## Cần nhớ

- Migration không tự chạy: `env.py` từ chối production nếu thiếu `-x allow_production=true`.
- Worker ở đây và worker trên máy dev dùng chung hàng đợi khi chung database.
- Đăng nhập nhanh không mật khẩu (chỉ cho buổi demo, ai có link cũng vào được admin): thêm
  `APP_ENV=development` và `DEMO_LOGIN_ENABLED=true` vào `deploy/.env` rồi `up -d api`; xóa hai dòng
  đó và `up -d api` để tắt.
