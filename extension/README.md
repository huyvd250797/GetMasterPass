# Master Password V2.6.5 — Faster Get Processing

## Đăng nhập theo cấu hình quản trị

Đăng nhập thành công → extension tự giữ token đến đúng thời hạn server. Không còn ô giữ phiên và không lưu password. Đóng Chrome/mở hôm sau không mất phiên khi chưa hết hạn.

Trên web admin → Tài khoản → Thời hạn phiên đăng nhập: 1–168 giờ, mặc định 8. Áp dụng cho admin và user, web/extension. Ví dụ 72 giờ = 3 ngày. Mở popup/Get/Copy không gia hạn.

Thiết lập có hiệu lực từ lần đăng nhập tiếp theo; phiên đang có giữ nguyên hạn. Chỉ đăng xuất/đăng nhập lại khi muốn nhận cấu hình thời hạn vừa thay đổi; nâng bản không bắt buộc login lại. Nếu giữ phiên legacy đang còn trên Chrome, bản mới tự lưu lại token nhưng không đổi deadline của nó. Phiên cũ đã mất do đóng Chrome thì phải login lại.

## Cập nhật từ v2.6.3 / thay v2.6.4

1. Deploy backend v2.6.5; không cần SQL/biến mới.
2. Chép đè source trong extension/ vào thư mục Chrome đang Load unpacked, mở chrome://extensions → Reload. ID không đổi; không cần gỡ/cài lại.
3. Phiên từ v2.6.3 còn hạn được giữ; không bắt buộc logout/login. Khi thay thời hạn admin, login mới để nhận hạn mới.
4. Đóng Chrome, mở hôm sau: giữ đăng nhập đến hạn đã cấp. Logout/hết hạn/khóa hoặc reset tài khoản vẫn phải đăng nhập lại.

## Cài mới

Chrome từ 120 → chrome://extensions → Developer mode → Load unpacked → extension/ có manifest.json. Giữ thư mục đó trên máy. Ghim icon → Cài đặt → URL HTTPS gốc của app Vercel (không phải HRM /HeThong) → Lưu và cấp quyền host.

ID chung: bacfnnkfleabeilomjoflnikekbbcjkg. Vercel CHROME_EXTENSION_IDS chỉ cấu hình một lần. Máy đã dùng v2.6.0 cần gỡ/cài lại một lần do đổi ID ở bản 2.6.1. Không sửa manifest.key hoặc identity.json.

## Phiên và master

Token được lưu sau thành công trong chrome.storage.local, chỉ ở các context tin cậy của extension; không lưu password. Khi Chrome mở lại, kiểm tra deadline local và xác thực server khi mở popup/Copy. Nếu bị thu hồi, xóa token. Khi mạng lỗi không copy để bỏ qua kiểm tra quyền.

Master chỉ ở storage.session, mất khi đóng Chrome/hết hạn/logout; đây là dữ liệu khác với token đăng nhập. Badge OK biến mất theo deadline nguồn như bản trước. Reset HRM sớm ngoài countdown chưa được phát hiện tức thì. Máy ngủ/tạm dừng có thể làm alarm trễ, nhưng Copy vẫn chặn theo deadline.

Đổi URL app/logout xóa token local và master; logout có mạng sẽ thu hồi phiên server. Nếu offline, thông báo rõ chưa thu hồi server, phiên đó tự hết hạn. Xóa dữ liệu hoặc gỡ extension cũng mất phiên local. Clipboard đã copy không tự bị xóa.

## Thao tác

Get & Copy → progress và giây thực → mã/countdown; Copy lại chỉ khi còn hạn và phiên được server xác thực. Đóng popup khi Get chưa xong không tạo Get mới; nếu Chrome/worker bị dừng thì có thể báo Gián đoạn, chủ động Thử lại. Không tự Get nền định kỳ. Admin có nút mở web quản trị.

## Quyền / lỗi

storage: cấu hình/phiên/trạng thái; alarms: dọn quá hạn; clipboardWrite: copy. Optional host chỉ xin đúng URL HTTPS đã chọn. Không content scripts/đọc trang/tab/cookies/clipboardRead. Không nhập secret HRM/DB trong extension.

- Lệch version: deploy backend + Reload cùng v2.6.5.
- Extension chưa cho phép: kiểm tra ID ở trên, biến Vercel và redeploy đúng môi trường.
- Chưa cấp host: Cài đặt → Lưu lại/cho phép.
- Phải login sau một ngày: kiểm tra hạn đã cấp và cấu hình giờ; 8 giờ vẫn hết trong ngày, 72 giờ mới là 3 ngày. Login lại sau thay cấu hình. Admin không còn cố định 8 giờ cho phiên mới.
- HRM lỗi/timeout: kiểm tra HRM_URL và tài khoản nguồn trên server; app vẫn dùng luồng đọc HRM hiện có.

Xem RELEASE-NOTES.md cho test và giới hạn. Source chưa push/deploy hoặc phát hành Store.

## Get nhanh hơn trong v2.6.5

Backend dùng lại tab HRM hợp lệ và cache như mô tả trong README gốc. Auto Copy ngay sau Get có grant RAM một lần, tối đa 2 giây, dùng kết quả xác thực cuối luồng của cùng request. Copy thủ công/hết grant/sai request/restart worker vẫn gọi session server. Không persist grant hoặc thay chính sách phiên.

Giữ thời gian chờ v2.6.3: Get 65 giây, session 20 giây. Không dùng deadline 40 giây của gói v2.6.4. Phải cập nhật cả backend và extension lên v2.6.5 để không giữ nhầm client cũ. Không tự Get nền hoặc bấm Copy HRM lại khi lỗi.
