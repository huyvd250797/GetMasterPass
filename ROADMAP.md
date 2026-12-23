# Master Password — Roadmap

| Phiên bản | Mục tiêu / trạng thái | Chức năng | Kỹ thuật / dữ liệu | Tiêu chí | Phụ thuộc |
| --- | --- | --- | --- | --- | --- |
| v2.5.2 | Đã có | Hiện/ẩn, Copy lại, Thử lại, tìm user | UI web | Giữ luồng cũ | DB v2.5.0 |
| v2.5.3 | Đã có | Nhớ đăng nhập web | localStorage sau login thành công | Sai mật khẩu không lưu | v2.5.2 |
| v2.5.4 | Đã có | HRM_URL | Tách cache/browser theo URL | Không dùng mã website cũ | v2.5.3 |
| v2.6.0 — Chrome Extension Companion | Đã triển khai source; chờ nghiệm thu Chrome/Vercel/HRM thật | Login, giữ phiên, Get/Copy, countdown, background job, cài đặt | Endpoint extension dùng handler cũ; không migration | Unit/DOM/PGlite + build đạt; trạng thái browser thật ở RELEASE-NOTES.md | v2.5.4; cấu hình ID/URL |
| v2.6.1 — Shared Extension Identity | Đã triển khai source; chờ nghiệm thu Chrome thật | Một ID chung cho cài nội bộ | Public key cố định; build guard, không migration | Khóa hợp lệ, cùng ID qua đường dẫn, build/test đạt | v2.6.0 |
| v2.6.2 — Master Expiry Badge Sync | Đã triển khai source; chờ nghiệm thu Chrome thật | Xóa OK theo deadline, đồng bộ khi worker khởi động | Alarm một lần + timer, không gọi HRM thêm | Test expiry/badge/startup/logout/renewal và build đạt | v2.6.1 |
| v2.6.3 — Server Session Persistence | Đã triển khai source; chờ nghiệm thu thực tế | Tự lưu phiên qua lần đóng Chrome, dùng cấu hình chung admin/user | Giữ token đến expiry server; không migration | Restart hôm sau, hạn 1/168h, revoke/logout/expiry và build | v2.6.2 |
| v2.6.4 — Faster Get & Timeout Recovery | Đã bị thay thế, không dùng làm baseline | Gói trước có deadline mới không đúng yêu cầu | Không kế thừa source của gói này | Dùng v2.6.5 thay thế | — |
| v2.6.5 — Faster Get Processing | Đã xây source từ v2.6.3; chờ nghiệm thu production | Dùng lại tab, giảm API Auto Copy, đo từng bước | Giữ chính sách chờ baseline, không migration | 180 test, build Node 22, Chromium fixture đạt | v2.6.3 |
| v2.6.6 — Extension Setup & Reliability Polish | Tạm hoãn; chuyển đề xuất sang v2.7.1 | Kiểm tra kết nối ở Cài đặt, hướng dẫn lỗi | Sau nghiệm thu | Boss chọn triển khai | v2.6.5 |
| v2.7.0 — Master & EDU Companion | Đã xây source; chờ nghiệm thu HRM thật | Get/Copy/timer/lỗi riêng hai loại trên web/extension | Scope cache, gate và audit riêng; không migration | 192 unit/DOM/DB tests; build và Chromium fixture; production chưa nghiệm thu | Source v2.6.5 Boss gửi |
| v2.7.1 — Extension Setup & Reliability Polish | Đề xuất, chưa xây | Kiểm tra kết nối trong Cài đặt, hướng dẫn lỗi | Sau nghiệm thu EDU | Boss chọn triển khai | v2.7.0 |
