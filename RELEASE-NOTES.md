# Master Password V2.7.0 — Master & EDU Companion

Nền: Master_Password_V2.6.5_Faster_Get_Processing.zip do Boss gửi. Bổ sung EDU trên web và extension, không dùng v2.6.4 làm baseline.

## Thay đổi

- Web hai khung, desktop cạnh nhau/mobile xếp dọc; extension hai thẻ Master/EDU. Nút Get/Copy, tiến trình, timer, lỗi, copy thủ công riêng.
- Backend EDU dùng cùng auth/admission/audit/delivery. Chọn mục có nhãn Mật khẩu EDU và timer thuộc mục đó; xử lý timer chưa có số trước Copy. Không fallback sang Master.
- Cache RAM/pending/Neon scope riêng theo loại, ciphertext ràng buộc scope. Tái sử dụng phiên/browser/tab khi phù hợp; clipboard được xóa trước mỗi thao tác đọc.
- Lịch sử GET_MASTER/GET_EDU và cột Loại; gate riêng từng loại để có thể Get EDU ngay sau Master, vẫn 10s giữa hai Get cùng loại. Thống kê/xóa lịch sử tính cả hai.
- Extension giữ hai mã trong storage.session, alarm gần nhất, expiry riêng, badge OK khi còn ít nhất một mã và tooltip theo loại. Logout/revoke/expiry phiên xóa cả hai. Grant Auto Copy riêng loại/request, dùng một lần/2s.
- Giữ thời gian chờ và tối ưu v2.6.5. Không migration mới, env mới chỉ tùy chọn cho selector EDU khi DOM thật khác.

## Kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| npm ci --ignore-scripts | Đạt, dependency giữ baseline |
| npm test, Node 22.24.0 | 192 kiểm thử đạt, không lỗi/bỏ qua |
| npm run build, Node 22 | Đạt, backend/extension v2.7.0 đồng bộ |
| extension:id | bacfnnkfleabeilomjoflnikekbbcjkg, không đổi |
| Chromium 153 + HRM HTTPS giả lập | Lấy Master → EDU → Master → EDU trên một browser/tab; đúng mã và timer riêng; EDU đầu tiên có timer rỗng vẫn lấy được; EDU bị xóa không bấm Copy Master |
| DOM/DB/core/UI | Scope ciphertext không lẫn; gate/audit/history riêng; expiry/revoke/logout/late result đúng; web/extension request đúng loại |
| Layout | Web desktop/mobile và popup 376px được kiểm tra không tràn ngang bằng Chromium |
| HRM thật | Chưa xác minh DOM và thao tác Copy EDU; ảnh cung cấp chỉ xác nhận nhãn và countdown tồn tại |
| Chrome desktop extension đầy đủ | Chưa nghiệm thu; unit/DOM và headless backend không thay thế extension desktop |
| GitHub/Vercel/Neon production | Chưa push/deploy/đo trên tài khoản Boss |

Không claim số đo fixture là tốc độ HRM thật. Script test:hrm-dual dùng tài khoản/mật khẩu giả trên localhost. Không đưa secret thật vào ZIP/log.

## Nghiệm thu sau deploy

Deploy backend + Reload đầy đủ extension v2.7.0, giữ phiên/ID/DB/secret. Không cần migration. Kiểm tra loại ở lịch sử, code/timer tách biệt, Copy lại, popup restart và thu hồi tài khoản.

EDU tự nhận diện nhãn và timer trong link. Nếu HRM thật có cấu trúc khác, cần xác minh DOM rồi đặt HRM_EDU_COPY_SELECTOR/HRM_EDU_TIMER_SELECTOR; không trỏ vào Master hoặc đoán giá trị. Thiếu/không rõ selector trả EDU_UI_CHANGED. Client không chấp nhận kết quả EDU mang kind Master.

Chính sách chờ baseline vẫn là Get 65s/session 20s/reader 50s/lease loop 48s/Vercel maxDuration 60s. Browser/tab theo instance, cold start có thể chậm. Không tự Get nền hoặc reset mã. Countdown tối đa 300s theo bộ đọc hiện có; reset HRM sớm không được phát hiện tức thì.

Tài khoản app hiện có sử dụng cả hai loại với cùng kiểm tra session/quyền; không có quyền EDU riêng trong bản này. Clipboard bên ngoài app không tự bị thu hồi. issued không chứng minh client đã nhận/copy.

Rollback đồng bộ backend/extension về v2.6.5, giữ DB. Dòng GET_EDU còn lưu trong DB nhưng UI v2.6.5 chỉ hiển thị GET_MASTER.

Kế tiếp đề xuất: V2.7.1 — Extension Setup & Reliability Polish, chưa xây dựng.
