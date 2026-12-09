# Deploy V2.6.3 — Server Session Persistence

Không cần migration mới hoặc biến môi trường mới khi nâng từ v2.6.2. Giữ database và dữ liệu hiện có.

1. Dùng thư mục gốc có package.json làm Vercel Root Directory. Node 22.x; build npm run build; output dist. Giữ cấu hình functions hiện có.
2. Giữ nguyên HRM_URL/HRM_USERNAME/HRM_PASSWORD, ADMIN_USERNAME/ADMIN_PASSWORD, SESSION_SECRET, DATABASE_URL và CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg.
3. Deploy source backend v2.6.3, cập nhật file extension trong thư mục đang dùng rồi Reload ở chrome://extensions. Không gỡ/cài lại từ v2.6.2.
4. Vào web admin → Tài khoản → Thời hạn phiên đăng nhập → Lưu số giờ mong muốn (1–168, ví dụ 72 cho 3 ngày). Áp dụng chung admin/user từ lần login mới.
5. Đăng xuất/đăng nhập lại extension một lần để nhận thời hạn mới. Không cần chọn giữ phiên. Phiên cũ không tự kéo dài khi deploy hoặc đổi cấu hình.

Backend dùng cột user_session_hours hiện có như chính sách chung để tương thích DB, không đổi schema. Không đổi sang đơn vị ngày hoặc tự sửa giá trị DB. App/web/extension luôn kiểm tra expiry và thu hồi phiên như trước.

Chưa push/deploy vào tài khoản Boss. Khi push GitHub: clone/fetch repo hiện có, tích hợp source, commit và push bình thường; không force push/xóa lịch sử. Redeploy khi thay biến môi trường. Không đóng gói .env.local hoặc secrets.
