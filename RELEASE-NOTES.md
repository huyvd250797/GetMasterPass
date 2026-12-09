# Master Password V2.6.3 — Server Session Persistence

## Phạm vi đã xử lý

- Extension lưu token ngay sau đăng nhập thành công đến thời hạn server cấp. Không còn checkbox giữ phiên; đóng/mở Chrome không làm mất token khi còn hạn. Không lưu mật khẩu.
- Admin và user dùng cùng thời hạn cấu hình tại Tài khoản → Thời hạn phiên đăng nhập. Phạm vi hiện tại 1–168 giờ, mặc định 8 giờ; không tự đổi giá trị DB. Bỏ nhánh admin luôn 8 giờ khi cấp phiên mới.
- Dùng deadline tuyệt đối từ lần đăng nhập, không tăng khi refresh/Get/Copy. Phiên đã cấp giữ deadline cũ khi thay cấu hình; đăng nhập lại một lần sau cập nhật để nhận hạn mới, nhất là admin đang có phiên 8 giờ từ bản cũ.
- Phiên legacy còn trong storage.session được lưu lại tự động đến deadline cũ, không kéo dài. Token cũ đã mất vì Chrome đóng thì cần login lại; không thể khôi phục thông tin không được lưu.
- Kiểm tra thu hồi/khóa/reset/hết hạn theo server vẫn áp dụng. Logout xóa token ở local/session; ghi token tuần tự để refresh chậm không khôi phục phiên đã logout.
- Khởi tạo phiên trước khi Copy ở lần đầu worker khởi động lại. Master vẫn chỉ lưu tạm storage.session; đóng Chrome xóa master nhưng giữ đăng nhập, lần sau Get lại được ngay khi phiên còn hạn.
- Giữ cùng ID bacfnnkfleabeilomjoflnikekbbcjkg, HRM_URL, Get/cache/audit và badge OK theo deadline của v2.6.2. Không thêm request lấy master định kỳ.

## Kiểm tra thực tế

| Kiểm tra | Kết quả |
| --- | --- |
| npm ci --ignore-scripts --no-audit --no-fund | Thành công |
| npm test | 176 kiểm thử đạt, 0 lỗi, 0 bỏ qua |
| npm run build | Thành công; version backend/extension v2.6.3 khớp |
| npm run extension:id | ID chung không đổi |
| Phiên user/admin 72h qua mô phỏng Chrome restart sau 24h | Giữ login, không thêm lượt login, không lưu master lâu dài; hết 72h xóa phiên |
| Policy DB/cookie 1h và 168h | Admin/user cùng theo cấu hình; cookie và deadline khớp; không tác động các phiên cũ |
| Legacy, revoke, logout-race, first Copy after worker restart | Đạt; không hồi sinh token sau logout |
| Chrome desktop/Vercel/HRM thật | Chưa nghiệm thu hoặc deploy trong phiên này |

Kiểm thử core/Chrome storage/lifecycle và UI dùng mô phỏng, DB dùng PostgreSQL/PGlite. Không mô tả đây là đã kiểm chứng browser restart trên Chrome desktop thật. Node local v24.22.3; source/hosting vẫn khai báo Node 22.x theo baseline, chưa chạy riêng Node 22. Browser test riêng được giữ trong source để chạy trên máy phù hợp, không skip/đánh dấu pass giả.

## Cập nhật từ v2.6.2

Không cần migration mới hoặc Environment Variables mới. Cột DB user_session_hours giữ tên cũ để tương thích và dùng làm chính sách chung; không rename/reset DB.

1. Deploy backend source v2.6.3.
2. Chép đè thư mục extension đang cài rồi Reload tại chrome://extensions; giữ cùng ID, không cần Load unpacked lại.
3. Trên web admin chọn thời hạn mong muốn tính bằng GIỜ. Ví dụ 72 giờ = 3 ngày, 168 giờ = 7 ngày. Nếu 8 giờ thì vẫn phải login sau 8 giờ đúng chính sách.
4. Logout/login extension một lần để nhận deadline mới. Những lần mở Chrome sau giữ login đến deadline đó; không cần checkbox.

Chưa push GitHub, chưa deploy Vercel của Boss. Không có SQL migration mới để chạy. Tính năng Web Nhớ tài khoản/mật khẩu từ bản cũ không đổi trong phạm vi sửa này.

## Kế tiếp đề xuất

V2.6.4 — Extension Setup & Reliability Polish: kiểm tra kết nối trong Cài đặt, hướng dẫn lỗi theo bước sau nghiệm thu. Chưa triển khai.
