# Master Password V2.6.0 — Chrome Extension Companion

## Cài lần đầu

1. Giải nén ZIP và giữ nguyên thư mục này trên máy. Chrome tối thiểu 120.
2. Mở `chrome://extensions`, bật Developer mode (góc phải), chọn Load unpacked → chọn **thư mục extension**, nơi có manifest.json. Không chọn ZIP hoặc thư mục cha.
3. Copy ID vừa xuất hiện. Trong project Vercel của app, Settings → Environment Variables → thêm `CHROME_EXTENSION_IDS`, giá trị là ID đó. Nếu có nhiều ID, dùng dấu phẩy, ví dụ `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa,bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`. Các ID mẫu không phải ID của bản cài thật.
4. Deploy backend v2.6.0 từ source thư mục gốc. Chọn đúng môi trường Vercel và redeploy sau khi thay biến.
5. Ghim icon từ menu Extensions Chrome. Bấm icon → Thiết lập kết nối (hoặc bánh răng) → nhập URL HTTPS gốc của **app Master Password**, ví dụ https://ten-app.vercel.app → Lưu kết nối → cho phép quyền kết nối host này.
6. Mở icon lại, nhập username/mật khẩu được cấp → Đăng nhập. Tùy chọn Giữ phiên chỉ lưu sau thành công; không lưu password. Hết thời hạn admin vẫn phải login lại.
7. Bấm Get & Copy. Khi popup mở và nhận kết quả, tự thử copy. Nếu đóng popup thì kết quả vẫn có thể nhận trong phần nền, icon OK: mở popup và bấm Copy lại. Copy lại kiểm tra phiên server trước khi copy.

## Cài nhiều máy và cập nhật

Mỗi máy cài thủ công có thể có ID khác. Quản trị thêm ID vào CHROME_EXTENSION_IDS, redeploy; không gửi secret cho người dùng. Không tự điền URL Vercel vì source chưa có URL deployment của Boss; mỗi trình duyệt thiết lập URL một lần.

Khi cập nhật, thay source, deploy backend rồi bấm Reload extension. Không xóa/move thư mục đang Load unpacked. Nếu ID thay đổi, cập nhật allowlist. Bản đầu chưa phát hành Store và chưa tự cập nhật qua Store.

## Giữ phiên và dữ liệu

- Không chọn giữ phiên: token chỉ ở chrome.storage.session, mất khi đóng Chrome; popup đóng không mất phiên.
- Chọn giữ phiên: token mã hóa do server cấp nằm chrome.storage.local, đến deadline thực; không tự kéo dài. Không lưu password app/HRM.
- Master chỉ giữ trong storage.session theo thời gian nguồn; mất khi đóng Chrome, logout hoặc hết hạn. Alarm dọn hết hạn trong tối đa 30 giây, từng thao tác chặn ngay theo deadline.
- Core chỉ trả mã cho popup khi có yêu cầu Copy và đã xác thực phiên với server. State dùng để dựng UI không chứa token/password. Khi offline không cho Copy để tránh bỏ qua thu hồi quyền.
- Clipboard đã copy không tự xóa; nếu Chrome chặn ghi, giao diện cung cấp ô Copy thủ công khi còn hiệu lực.
- Đổi URL app sẽ xóa phiên và master cũ. Phải đăng nhập lại. Đây là URL app, HRM_URL được admin đổi trên server.

## Quyền Chrome

storage: giữ cấu hình/phiên/trạng thái. alarms: dọn dữ liệu hết hạn. clipboardWrite: copy khi người dùng yêu cầu. optional_host_permissions: chỉ xin đúng host HTTPS đã chọn khi Lưu. Không content scripts, không đọc trang web, không quyền cookies/tabs/clipboardRead, không lấy nội dung clipboard hiện tại. Nút mở web dùng chrome.tabs.create, không đọc danh sách tab.

## Các trạng thái đặc biệt

- Đóng popup không tạo Get mới, không tự retry. Một Get tối đa chờ 65 giây ở client, backend 60 giây. Đồng hồ giây độc lập thanh % ước tính.
- Worker giữ hoạt động chỉ trong lúc Get bằng thao tác storage mỗi 10 giây, dừng ngay khi xong. Chrome đóng, extension reload hoặc process dừng vẫn có thể ngắt job; lần mở sau báo Gián đoạn và cho Thử lại. Không cam kết chạy xuyên lúc Chrome bị tắt.
- Phiên hết hạn/khóa/reset/logout trong lúc Get: server kiểm tra trước khi trả, extension bỏ kết quả muộn sau khi phiên local bị xóa.
- Có thể có lượt Get đã hoàn tất trên server nhưng Chrome bị ngắt trước khi nhận; lịch sử phản ánh xử lý server. Lần thử lại vẫn qua rate limit hiện tại.

## Xử lý lỗi

| Thông báo | Cách xử lý |
| --- | --- |
| Extension chưa được cho phép | So ID thực với CHROME_EXTENSION_IDS, chọn đúng project/môi trường rồi redeploy |
| Khác phiên bản | Deploy backend và Reload extension cùng v2.6.0 |
| Chưa cấp quyền kết nối | Mở Cài đặt và Lưu lại, cho phép host; kiểm tra Site access trong chi tiết extension |
| Không kết nối được app | URL phải HTTPS gốc của app; kiểm tra mạng, deployment/Access Protection. Không dùng URL HRM hoặc link Preview có đăng nhập Vercel chặn API |
| Server trả kết quả chưa hợp lệ | Kiểm tra URL app và log deploy; mở Chi tiết lỗi Get, không gửi password/master vào log |
| Phiên hết hạn/bị thu hồi | Đăng nhập lại. Nhờ admin kiểm tra trạng thái tài khoản nếu vẫn lỗi |
| HRM thay giao diện hoặc timeout | Dùng web thử, kiểm tra HRM_URL và tài khoản HRM trên Vercel; extension không thay bộ đọc HRM |
| Logout khi mất mạng | Phiên extension đã bị xóa, phiên server chưa chắc đã thu hồi và tự hết hạn theo chính sách |

## Nghiệm thu trên máy Boss

- Login đúng/sai; chỉ giữ phiên sau thành công; đóng mở popup và đóng mở Chrome.
- Get & Copy, Copy lại không tăng thêm lượt Get; countdown và thời gian nguyên giây.
- Đóng popup khi Get đang chạy → mở lại thấy cùng request; copy khi sẵn sàng.
- Admin khóa/reset hoặc hết session trong lúc Get: không nhận/copy mã.
- Logout khi đang Get, đợi kết quả server: không hiện lại master.
- Đổi URL app, thiếu ID, version cũ, mạng lỗi, worker bị dừng/reload.

Backend test tự động dùng dữ liệu giả, không truy cập HRM của Boss. README gốc có lệnh chạy; RELEASE-NOTES.md ghi rõ phần đã kiểm tra và phần chưa xác minh trên Chrome thực tế.
