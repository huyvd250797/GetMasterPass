# Master Password V2.6.5 — Faster Get Processing

## Nền source và phạm vi

Xây trực tiếp từ ZIP v2.6.3 Boss gửi lại, không dùng v2.6.4 làm nền. Thay thế gói v2.6.4 có deadline 40s chưa phù hợp. Giữ chính sách chờ baseline: Get client 65s, session extension 20s, reader HRM 50s, vòng lease 48s, Vercel maxDuration 60s. Không thêm ngưỡng hủy yêu cầu để làm số giây hiển thị ngắn hơn.

## Đã triển khai

- Giữ tab HRM trong browser pool còn hoạt động. Probe origin/login/menu/master; tab hợp lệ bỏ tạo tab, điều hướng và login. Probe tối đa 1,5s chỉ để chuyển sang tab mới, không cắt Get. Tab không hợp lệ hoặc đóng được thay trước khi đọc.
- Auto Copy ngay sau Get dùng final authorization qua grant RAM 2s/một lần, ràng buộc phiên và request. Copy thủ công/hết grant/restart worker vẫn gọi session. Trong cửa sổ grant không có lượt kiểm tra thu hồi bổ sung; token/master expiry và logout local vẫn kiểm tra.
- Log timings an toàn theo bước của yêu cầu thành công. Giữ cache RAM/Neon mã hóa, DB lease, auth/audit, countdown và shared extension ID. Không gọi thêm API HRM định kỳ hoặc tự bấm Copy lại khi lỗi.

## Kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| npm ci --ignore-scripts | Đạt, dependencies giữ nguyên baseline |
| npm test trên Node 22.24.0 | 180 test đạt; không lỗi/bỏ qua |
| npm run build trên Node 22.24.0 | Đạt, backend/extension v2.6.5 đồng bộ |
| Extension ID | bacfnnkfleabeilomjoflnikekbbcjkg, không đổi |
| Chromium 153 headless shell + HRM HTTPS giả lập | Đạt: 3 lần đọc mới chỉ 1 lần điều hướng/login, tab mất menu được thay, tắt page reuse quay lại tải tab |
| Auto Copy | Đạt: một lần bỏ session round trip, lần sau kiểm tra revoke; grant hết hạn/sai request/restart không bỏ kiểm tra |
| Chờ 50 giây | Mô phỏng Get 50s vẫn nhận/copy kết quả; regression giữ mức chờ baseline và không có request deadline mới |
| Hồi quy phiên/badge/UI/auth/DB/cache | Đạt trong bộ unit/DOM/PGlite |
| Chrome desktop extension đầy đủ | Chưa chạy: launcher hệ thống thiếu binary Chrome đầy đủ; có script test:extension-browser để chạy trên máy phù hợp |
| Vercel/Neon/HRM thật của Boss | Chưa push/deploy/đo trong phiên này |

## Số đo kiểm thử cục bộ

`npm run test:hrm-speed` cố ý đặt trễ điều hướng fixture 350ms để xác minh phần công việc tránh được. Test gọi reader trực tiếp (không qua cache) để kiểm tra lấy mới từ UI.

| Lượt đọc fixture | Thời gian một lần chạy |
| --- | --- |
| Khởi động mới + tải trang/login | 1061ms |
| Dùng lại tab lần 1 / lần 2 | 194ms / 116ms |
| Buộc tải tab mới lần 1 / lần 2 | 917ms / 903ms |

Các số trên không phải HRM thật và không dự đoán thời gian production. Bằng chứng chính là số lần điều hướng/login giảm, không phải tốc độ mạng giả lập. Timings cha/con có thể bao nhau nên không cộng tất cả nhãn để ra tổng.

## Cập nhật và giới hạn

Không cần migration mới hoặc env bắt buộc mới. Deploy backend v2.6.5, chép đè extension đầy đủ rồi Reload, giữ ID/DB/secret/phiên còn hạn. Không dùng client v2.6.4 cũ vì thời gian chờ khác. Nếu cần chẩn đoán tab, đặt HRM_PAGE_REUSE=0 rồi redeploy.

Browser/tab theo instance, nhàn rỗi tối đa 10 phút/tuổi tối đa 30 phút như baseline; Vercel có thể thay instance sớm. Lần đầu, instance mới hoặc HRM chậm vẫn có thể chờ lâu. Chưa tích hợp API HRM trực tiếp, đổi region hoặc gói hosting. Không cam kết mọi Get dưới 10 giây. Phiên app dài ngày không làm browser HRM tồn tại dài ngày.

Không phát hiện reset HRM sớm ngoài countdown nguồn, không tự đổi chính sách master. Master đã copy vào clipboard ngoài app không tự bị thu hồi. issued là backend ghi nhận, không chứng minh client đã nhận/copy.

Chưa push GitHub/deploy tài khoản Boss. Rollback cả backend và extension cùng v2.6.3, không reset DB.

## Kế tiếp đề xuất

V2.6.6 — Extension Setup & Reliability Polish: kiểm tra kết nối tại Cài đặt và hướng dẫn lỗi theo bước, chưa xây dựng.
