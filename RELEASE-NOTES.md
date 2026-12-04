# Master Password V2.6.0 — Chrome Extension Companion

## Đã triển khai

- Source web/backend v2.6.0 ở thư mục gốc; extension Chrome MV3 trong extension/.
- Login, hiện/ẩn mật khẩu, giữ phiên có lựa chọn sau thành công; không lưu password trong extension.
- Get & Copy, Copy lại (xác thực phiên trước khi copy), countdown, thời gian nguyên giây độc lập % ước tính; mã/lỗi/thử lại; manual clipboard fallback; logout và mở web admin.
- Get trong service worker, storage.session lưu trạng thái/master tạm, tránh Get trùng, badge OK, bỏ kết quả sau logout/hết phiên/đổi URL; lần worker khởi động lại nhận diện job bị ngắt.
- Backend extension adapter với token AES-GCM ràng buộc ID/origin, allowlist CHROME_EXTENSION_IDS, kiểm tra phiên/rate limit/audit dùng handler cũ. Các route web giữ same-origin/cookie/CSRF hiện có.
- Không có migration mới từ v2.5.4. Không nâng dependency. Giữ HRM_URL và cấu hình HRM trên server.

## Kết quả kiểm tra thực tế trong môi trường bàn giao

| Kiểm tra | Kết quả |
| --- | --- |
| npm ci --ignore-scripts --no-audit --no-fund | Thành công |
| npm test | 162 kiểm thử đạt, 0 lỗi, 0 bỏ qua |
| npm run build | Thành công, output dist; kiểm tra version extension/backend khớp |
| node --check các script extension và browser test | Thành công |
| Render giao diện Chromium headless shell | Đã xem 4 trạng thái login/idle/pending/ready ở rộng 376px; Chrome APIs được mô phỏng, đây là QA giao diện, không phải cài extension thật |
| Test native Chrome extension qua npm run test:extension-browser | Bị chặn khi khởi động Chrome đầy đủ bởi môi trường (process singleton socket không được phép); chưa đến bước chạy luồng extension thật. Không được tính là test đã đạt hoặc bỏ qua |
| HRM và Vercel của Boss | Chưa chạy hoặc đo trên deployment thật; chưa có URL app/ID extension thực tế để cấu hình |

Unit/integration được chạy bằng Node v24.22.3 có sẵn; package/hosting vẫn khai báo Node 22.x theo source trước, chưa chạy riêng runtime Node 22 trong môi trường này. PGlite chạy schema PostgreSQL và kiểm tra phiên 1 giờ, lỗi login, issued audit, logout/lock/reset/expiry và kết quả muộn. Core tests mô phỏng Chrome storage/network/lifecycle; không thay thế kiểm thử trên Chrome desktop.

Lệnh browser test được giữ nguyên trong source để chạy trên máy cho phép Chrome automation, không skip hoặc đánh dấu pass giả. Nó dùng backend HTTPS localhost/tài khoản giả, cần OpenSSL và EXTENSION_BROWSER_PATH. Bản test dùng bản sao extension có host localhost được cấp trước; bản bàn giao vẫn chỉ dùng optional host permission.

## Việc Boss cần làm

1. Load unpacked thư mục extension, lấy ID thật.
2. Thêm ID vào CHROME_EXTENSION_IDS trên đúng Vercel project/môi trường rồi deploy source backend này.
3. Cài đặt extension → URL HTTPS gốc của app Vercel → Lưu/cho phép host.
4. Đăng nhập/Get/Copy và chạy checklist trong extension/README.md trên Chrome thật. Không nhập URL HRM vào ô URL app.

Chưa push GitHub, chưa deploy Vercel, chưa phát hành Chrome Web Store. Không cam kết tốc độ HRM dưới 10 giây. Chạy nền chỉ trong vòng đời Chrome, không chạy khi trình duyệt tắt. Khi có kết quả lúc popup đã đóng, mở lại và bấm Copy lại.

## Bản tiếp theo đề xuất

v2.6.1 — Extension Setup & Reliability Polish: kiểm tra kết nối ở Cài đặt, hướng dẫn lỗi theo bước và cải thiện phân phối nhiều máy sau nghiệm thu. Chưa bắt đầu triển khai.
