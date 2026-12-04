# Deploy Master Password V2.6.2 — Master Expiry Badge Sync

Không cần migration mới từ v2.6.1. Không đổi cấu hình database/HRM.

1. Dùng source thư mục gốc có package.json, không chọn thư mục extension làm Vercel Root Directory.
2. Settings → Environment Variables → đặt duy nhất:

```env
CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg
```

3. Giữ nguyên các biến đang hoạt động: HRM_URL/HRM_USERNAME/HRM_PASSWORD, ADMIN_USERNAME/ADMIN_PASSWORD, SESSION_SECRET, DATABASE_URL. KHÔNG ghi secret vào extension.
4. Build npm run build, output dist, Node 22.x. Deploy source backend v2.6.2 và redeploy khi đổi biến. Cấu hình api/extension.js và Chromium bin đã có trong vercel.json.
5. Gửi cùng thư mục extension của bản này cho mọi người; cấp tài khoản trên web. Không thêm ID/mở deployment mới mỗi khi thêm người.
6. Máy đã cài v2.6.0 phải gỡ bản cũ/cài lại một lần; sau đó nhập URL app và login lại. Những bản sau giữ nguyên public key để giữ ID.

Nếu ID người dùng thấy khác giá trị trên, họ đang cài source cũ hoặc đã sửa manifest.key: dùng lại nguyên thư mục extension bản này. Kiểm tra bằng npm run extension:id tại thư mục source. Không xoá kiểm tra ID/backend để xử lý lỗi cài đặt.

Source chưa được push GitHub/deploy lên Vercel của Boss. Đọc README và RELEASE-NOTES trước khi triển khai.

Từ v2.6.1 giữ nguyên CHROME_EXTENSION_IDS. Deploy backend v2.6.2, cập nhật file extension tại thư mục đã cài rồi Reload; không cần gỡ/cài lại. Deadline alarm mới thay cho chu kỳ dọn 30 giây; không gọi HRM nền.
