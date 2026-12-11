# Deploy V2.6.5 — Faster Get Processing

Nâng trực tiếp từ v2.6.3, thay thế gói v2.6.4 đã gửi. Không cần chạy migration mới hoặc thêm biến môi trường bắt buộc.

1. Root có package.json, Vercel Node 22.x, build `npm run build`, output `dist`. Giữ maxDuration 60s của functions Get/extension như baseline. Source giữ reader 50s, lease loop 48s, Get client 65s/session 20s của v2.6.3. Không có deadline 40s.
2. Giữ HRM_URL/HRM_USERNAME/HRM_PASSWORD, ADMIN_USERNAME/ADMIN_PASSWORD, SESSION_SECRET, DATABASE_URL, CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg. Không reset database. Để các cờ cache/browser/page/lightweight mặc định bật.
3. Push toàn bộ source qua GitHub và đợi deployment thành công. Repo hiện có cần clone/fetch/tích hợp trước; không force push ghi đè. Source ZIP chưa tự push/deploy tài khoản Boss.
4. Chép đè đầy đủ file extension vào folder đang cài → chrome://extensions → Reload. Backend và extension phải cùng v2.6.5. Không cần Remove/Load unpacked lại hoặc login lại nếu token còn hạn. Không dùng client v2.6.4 cũ.
5. Kiểm tra Get mới, cache hit, Get mới sau mã hết hạn, Copy lại, đóng/mở popup, khóa/reset/thu hồi tài khoản và badge hết hạn.
6. Trong Vercel Logs xem master_request_completed: source/readerMs/processingMs/timings/requestId. Timings chỉ là nhãn và thời gian, không chứa password/token. So sánh cold start với tab sẵn; số đo local fixture không phải production.

Tab được giữ chỉ trong instance còn sống. Khi đổi deploy, instance mới hoặc pool hết hạn thì lần Get cần tải HRM/login như trước. Nếu cần chẩn đoán, HRM_PAGE_REUSE=0 rồi redeploy để quay lại tạo tab mới mỗi lần đọc. Không thay gói dịch vụ/region trong source.

Rollback backend và extension cùng v2.6.3, giữ database/schema/secret. Xem README/RELEASE-NOTES cho giới hạn thực tế.
