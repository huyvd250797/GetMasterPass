# Changelog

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
