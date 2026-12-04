# Master Password V2.6.2 — Master Expiry Badge Sync

## Hành vi mới

- Get thành công và mã/phiên còn hạn: badge OK.
- Đến deadline master từ countdown nguồn: tự xóa OK, xóa master tạm, UI trở về Get mà không cần mở popup. Get thành công lần mới hiện lại OK.
- Dùng Chrome alarm một lần đúng deadline sớm nhất (master/phiên) kết hợp timer khi worker đang hoạt động, thay alarm lặp 30 giây trước đây.
- Khởi động lại worker/browser: kiểm tra deadline, dọn trạng thái hết hạn, vẽ lại badge để không sót chữ OK cũ và tạo lại alarm.
- Logout/đổi URL/hết phiên cập nhật/hủy deadline. Callback của deadline cũ không ảnh hưởng lần Get mới. Không thêm request HRM, polling/reset tự động hoặc API mới.

## Giới hạn cần hiểu

App chỉ biết hiệu lực đã đọc từ HRM. Nếu HRM bị reset sớm ngoài countdown, chưa có sự kiện/API theo dõi để xóa OK ngay tại thời điểm đó. Đây là đồng bộ badge theo thời hạn đã biết, không phải xác minh liên tục mã trên HRM.

Chrome có thể trì hoãn alarm khi máy ngủ/tạm dừng/đóng trình duyệt. Alarm không đánh thức thiết bị; khi chạy lại app sẽ kiểm tra/dọn theo deadline. Copy vẫn kiểm tra hiệu lực và phiên trước khi trả mã. Không cam kết xử lý chính xác từng mili giây trong mọi trạng thái Chrome.

Tài liệu Chrome alarms: https://developer.chrome.com/docs/extensions/reference/api/alarms .

## Xác minh

- npm test: 171 kiểm thử đạt, 0 lỗi, 0 bỏ qua.
- npm run build: thành công; version backend/extension khớp v2.6.2; public key/ID guard đạt.
- Các kiểm thử bổ sung: xóa OK/master không mở popup và không gọi HRM; startup dọn OK cũ; logout xóa badge; alarm theo deadline thay vì chu kỳ; deadline phiên sớm hơn; hủy callback cũ và giữ lịch lần Get mới.
- Kiểm thử mô phỏng Chrome APIs/core và regression DB/UI. Chưa nghiệm thu alarm thực trên Chrome desktop hoặc kết nối Vercel/HRM production; hạn chế Chrome đầy đủ trong môi trường vẫn như bản trước. Node local v24.22.3; source/hosting giữ Node 22.x theo baseline.

## Cập nhật từ v2.6.1

Không cần migration mới, không biến môi trường mới. ID vẫn bacfnnkfleabeilomjoflnikekbbcjkg, giữ nguyên CHROME_EXTENSION_IDS. Thay source/deploy backend v2.6.2, cập nhật file extension trong thư mục đang dùng rồi Reload tại chrome://extensions. Không cần gỡ/cài lại. Get lại và chờ countdown về 0 khi popup đóng để nghiệm thu badge.

Chưa push/deploy lên GitHub/Vercel của Boss. Không phát hành Store.

## Tiếp theo đề xuất

v2.6.3 — Extension Setup & Reliability Polish: kiểm tra kết nối ở Cài đặt, hướng dẫn lỗi theo bước sau nghiệm thu. Chưa xây dựng.
