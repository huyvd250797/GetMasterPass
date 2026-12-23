# Changelog

## v2.7.0 — Master & EDU Companion

- Web/extension thêm Get & Copy EDU, Copy lại, tiến trình, lỗi và countdown độc lập với Master; web PC hai cột, mobile xếp dọc, extension hai thẻ.
- Bộ đọc EDU chọn nhãn riêng và timer thuộc mục EDU, hỗ trợ timer ban đầu rỗng. Không fallback sang Master. Thêm tùy chọn selector server khi DOM thật khác nhận diện tự động.
- Tách cache RAM/pending và scope ciphertext Neon theo loại; dùng chung phiên/browser khi phù hợp, không trộn clipboard/timer. Gate riêng theo loại, giữ chống bấm lặp 10s của cùng loại.
- Lịch sử GET_EDU và GET_MASTER, cột Loại, thống kê/xóa lịch sử tính cả hai. Không cần migration mới vì dùng schema hiện có.
- Extension lưu riêng hai mã trong session storage, alarm gần nhất, badge OK khi còn ít nhất một mã và tooltip chỉ rõ loại. Logout/thu hồi/hết phiên xóa cả hai. Auto Copy grant riêng theo loại/request.
- Giữ chính sách chờ/tối ưu tab của v2.6.5 và ID chung. Thêm kiểm thử EDU cache/ciphertext/audit/UI/core và Chromium fixture. HRM thật chưa nghiệm thu.


## v2.6.5 — Faster Get Processing

- Xây lại trực tiếp từ source v2.6.3, thay gói v2.6.4. Giữ thời gian chờ v2.6.3, không có deadline chung 40s/client 45s.
- Giữ tab HRM hợp lệ để bỏ tạo trang/tải trang/login lặp lại. Tab đã đóng/hết phiên/mất menu hoặc probe không phản hồi được thay trước khi Copy, không tự retry thao tác Copy.
- Auto Copy ngay sau Get bỏ một lượt session API qua grant RAM dùng một lần, tối đa 2s, ràng buộc phiên/request. Copy thủ công/hết grant/restart vẫn kiểm tra server.
- Ghi thời gian từng bước bằng nhãn an toàn, bảo toàn cache/audit/quyền và thời hạn master/phiên, giữ ID chung. Thêm regression chính sách chờ và Chromium speed fixture. Không migration/env bắt buộc mới.


## v2.6.3 — Server Session Persistence

- Extension mặc định lưu token sau login thành công đến expiry server, không mất khi đóng Chrome, bỏ checkbox giữ phiên. Không lưu password; master vẫn session-only.
- Nâng phiên legacy còn hợp lệ sang lưu bền vững mà không tăng deadline. Kiểm tra expiry/thu hồi khi chạy lại; logout xóa hai vùng lưu trữ và ngăn refresh chậm phục hồi token.
- Admin và user dùng cấu hình thời hạn phiên chung, bỏ admin cố định 8 giờ. Đổi nhãn cấu hình cho rõ; giữ đơn vị giờ 1–168 và mặc định 8, áp dụng login mới. Không migration, không đổi ID/env/HRM.


## v2.6.2 — Master Expiry Badge Sync

- Xóa OK/master tạm theo deadline bằng one-shot Chrome alarm và timer khi worker hoạt động; badge kiểm tra hiệu lực thực thay vì chỉ dựa phase ready.
- Đồng bộ badge và tạo lại alarm khi worker/browser khởi động; bỏ badge cũ khi session storage đã mất. Hủy lịch cũ khi logout/đổi trạng thái, giữ deadline mới khi Get lại.
- Không đổi ID chung, không migration, không tăng request hoặc tự Get/poll HRM. Không phát hiện reset sớm ngoài countdown nguồn.


## v2.6.1 — Shared Extension Identity

- Cố định public manifest.key cho cài nội bộ bằng Load unpacked. ID chung bacfnnkfleabeilomjoflnikekbbcjkg, chỉ một giá trị CHROME_EXTENSION_IDS cho mọi máy.
- Thêm identity.json và guard ở build, CLI npm run extension:id, kiểm thử cùng key ở nhiều đường dẫn và từ chối key sai/đổi ngoài ý muốn.
- Cập nhật cấu hình mẫu và hướng dẫn admin/người dùng. Máy từ v2.6.0 cần gỡ/cài lại một lần; sau đó giữ key qua mọi bản.
- Không thay auth/Get/audit/chính sách phiên, không migration. Không phát hành Store hoặc tạo file private key.


## v2.6.0 — Chrome Extension Companion

- Thêm Chrome MV3 extension: popup/config, đăng nhập, giữ phiên tùy chọn, Get & Copy, Copy lại, countdown, % ước tính/thời gian thực, lỗi/thử lại, logout, mở web cho admin.
- Get chạy ngoài vòng đời popup, lưu trạng thái/result tạm trong storage.session, ngăn Get trùng, phát hiện job bị ngắt khi worker khởi động lại. Không tự lấy mã nền định kỳ.
- Route api/extension.js bọc transport vào các handler auth/Get hiện có. Token mã hóa và ràng buộc ID/origin; allowlist CHROME_EXTENSION_IDS; không thay kiểm tra web auth/CSRF. Giữ kiểm tra DB và audit cuối luồng Get.
- Tách quyền optional host theo URL đã chọn; không content scripts, không quyền đọc website/tab/cookie và không clipboardRead. Mã/password HRM ở server.
- Không migration mới. Giữ nguyên tính năng v2.5.4 và tài liệu lịch sử.


## v2.5.4

Thêm HRM_URL cấu hình server; đồng bộ điều hướng/origin/clipboard và tách cache/browser theo URL. Kiểm tra HTTPS và từ chối URL không hợp lệ. Không migration.


## v2.5.3

Thêm nhớ tài khoản và mật khẩu có lựa chọn, chỉ lưu sau xác thực thành công. Bỏ chọn hoặc đổi mật khẩu sẽ xóa bản lưu. Giữ thời hạn phiên, quyền và luồng Get hiện tại. Không migration mới. Xem README cho giới hạn lưu tại trình duyệt và lịch sử phiên bản.
