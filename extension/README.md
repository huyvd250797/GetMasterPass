# Master Password V2.7.0 — Master & EDU Companion

Hai thẻ Master và EDU trên cùng popup, có Get & Copy, Copy lại, tiến độ, lỗi và countdown riêng. Dữ liệu mỗi loại chỉ lưu storage.session; token phiên dùng storage.local đến hạn admin cấu hình.

## Nâng từ v2.6.5

1. Deploy backend v2.7.0; không cần SQL migration mới.
2. Chép đè đầy đủ extension/ vào folder đang cài, chrome://extensions → Reload. Không gỡ/cài lại. Kiểm tra footer v2.7.0.
3. Giữ ID bacfnnkfleabeilomjoflnikekbbcjkg và CHROME_EXTENSION_IDS đang có. Không sửa manifest.key/identity.json.
4. Phiên còn hạn giữ nguyên; Master session-only có thể còn đến hạn, EDU bắt đầu Chưa lấy. Không cần login lại trừ khi phiên hết hạn/thu hồi hoặc muốn nhận cấu hình thời hạn mới.

## Sử dụng

Bấm Get & Copy ở đúng thẻ. Mở popup thì tự copy sau Get; nếu đã đóng popup, mở lại và bấm Copy ở thẻ tương ứng. Không tự Get cả hai hoặc Get định kỳ. Một Get đang chạy thì chờ xong trước khi lấy loại khác; Copy mã còn hạn vẫn dùng được.

Hai hạn độc lập; một loại hết hạn chỉ mất mã loại đó. Alarm chọn deadline gần nhất, không polling HRM. Badge OK là ít nhất một mã còn hiệu lực; rê chuột xem Master/EDU sẵn sàng. Vào popup để xem loại và số giây chính xác.

Auto Copy ngay sau Get có grant RAM 2s/một lần riêng theo loại và request vừa được xác thực cuối luồng. Copy thủ công/hết grant/restart worker vẫn xác thực session server. Grant không persist hoặc gia hạn phiên. Thu hồi trong cửa sổ grant không có thêm lượt kiểm tra mạng trước Auto Copy.

Logout, đổi URL, hết phiên hoặc xác nhận thu hồi xóa token và cả hai mã. Mã đã copy ra clipboard ngoài app không tự bị xóa. Không nhận biết reset HRM sớm ngoài countdown nguồn. Giữ thời gian chờ v2.6.5: Get 65s, session 20s.

## Cài mới / lỗi

Chrome từ 120 → chrome://extensions → Developer mode → Load unpacked → chọn extension/; giữ folder trên máy. Mở Cài đặt → URL HTTPS gốc của app Vercel (không phải HRM) → Lưu/cấp quyền → đăng nhập tài khoản app được cấp.

- Lệch phiên bản: backend và toàn bộ extension cùng v2.7.0, Reload lại.
- EDU_UI_CHANGED: bộ đọc chưa nhận ra mục/timer EDU trên HRM thật. Admin kiểm tra DOM/selectors theo README gốc. Không đổi sang timer Master.
- Sai ID/host: kiểm tra ID chung, CHROME_EXTENSION_IDS và quyền URL app. Thêm người chỉ tạo tài khoản, không thêm ID từng máy.
- Login hôm sau: kiểm tra số giờ admin cấp (1–168); mở/Get/Copy không kéo dài phiên. Ví dụ 72 giờ là 3 ngày.

HRM thật chưa nghiệm thu trong phiên bàn giao; UI/core/DB và Chromium fixture được kiểm tra. Source chưa push/deploy hoặc phát hành Chrome Web Store.
