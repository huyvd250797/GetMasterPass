# Master Password V2.6.2 — Master Expiry Badge Sync

**ID chung: `bacfnnkfleabeilomjoflnikekbbcjkg`**. Mọi người cài cùng bộ này có chung ID. Vẫn cần tài khoản app riêng được admin cấp.

## Badge OK

Get thành công → hiện OK. Đến lúc master hết hiệu lực theo countdown nguồn → xóa OK và mã tạm mà không cần mở popup. Lần Get thành công tiếp theo hiện lại OK. Không tự Get hoặc reset mã trên HRM.

HRM reset sớm ngoài countdown không được phát hiện tức thì vì chưa có kênh sự kiện từ HRM. Khi Chrome/máy ngủ hoặc bị dừng, alarm có thể trễ; khi chạy lại sẽ kiểm tra lại deadline. Không cho Copy mã đã hết hạn.

Từ v2.6.1: deploy backend mới, thay source extension tại thư mục đang dùng rồi Reload, giữ cùng ID. Không cần gỡ/cài lại hoặc thay CHROME_EXTENSION_IDS. Sau reload có thể cần đăng nhập/Get lại theo phiên hiện tại.

## Quản trị cấu hình một lần

Trên đúng Vercel project/môi trường → Settings → Environment Variables:

```env
CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg
```

Deploy source backend v2.6.2; redeploy sau thay biến. Chỉ dùng một giá trị trên, không thêm theo máy. Tạo thêm tài khoản trên web không cần sửa ID/redeploy. Backend Get/auth/audit và chính sách phiên vẫn dùng chung như trước. Không có migration mới.

## Người dùng cài đặt

1. Giải nén. Nếu đã cài extension v2.6.0: đăng xuất nếu có thể, vào chrome://extensions → Remove bản cũ. Bản mới có ID chung khác nên cần cài lại một lần và login lại.
2. Chrome từ 120: chrome://extensions → Developer mode → Load unpacked → chọn thư mục extension có manifest.json của bản v2.6.2.
3. ID phải khớp giá trị chung ở trên. Ghim icon; mở Cài đặt → URL HTTPS gốc của app Master Password Vercel, ví dụ https://ten-app.vercel.app → Lưu/cho phép host.
4. Đăng nhập bằng username/password được admin cấp → Get & Copy. Không nhập URL HRM vào phần cấu hình app.
5. Nếu đóng popup khi đang Get, mở lại xem cùng job; khi icon OK, mở và bấm Copy lại. Chưa có cơ chế tự chạy khi Chrome tắt.

## Giữ ID trong các bản sau

manifest.json có trường key là PUBLIC KEY, không phải secret. Không sửa hoặc tạo lại key khi nâng version. identity.json ghi ID/fingerprint; npm run extension:id và npm run build kiểm tra khớp khóa. Cùng public key cho cùng ID dù nằm trong thư mục khác. Khi chuyển thư mục cần Load unpacked lại đúng đường dẫn.

Các bản sau cùng ID chỉ thay source rồi Reload (backend và extension cùng version); không cần thêm ID trên Vercel. Máy mới vẫn nhập URL app và login bằng tài khoản riêng. Bản này cài thủ công, chưa phát hành Chrome Web Store/tự cập nhật. Không đóng gói private key; việc phát hành Store sau này là một bước triển khai riêng.

## Giữ phiên và dữ liệu

- Không chọn giữ phiên: token chỉ ở chrome.storage.session, mất khi đóng Chrome; popup đóng không mất phiên.
- Chọn giữ phiên: token mã hóa do server cấp nằm chrome.storage.local, đến deadline thực; không tự kéo dài. Không lưu password app/HRM.
- Master chỉ giữ trong storage.session theo thời gian nguồn; mất khi đóng Chrome, logout hoặc hết hạn. Badge OK và mã tạm được xóa theo lịch deadline; Chrome có thể trì hoãn alarm khi ngủ/tạm dừng, từng thao tác vẫn chặn ngay theo deadline.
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
| Khác phiên bản | Deploy backend và Reload extension cùng v2.6.2 |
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
