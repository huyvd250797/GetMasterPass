# Master Password V2.6.1 — Shared Extension Identity

## Kết quả

Mọi người cài nguyên thư mục extension của bản này bằng Chrome Load unpacked dùng chung ID:

```env
CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg
```

Boss đặt giá trị duy nhất trên Vercel và redeploy source v2.6.1. Sau đó chỉ tạo tài khoản khi thêm người; không sửa allowlist/redeploy cho từng người. Người dùng vẫn cấu hình URL app một lần và đăng nhập tài khoản được cấp.

## Thay đổi

- Thêm public manifest.key cố định và extension/identity.json (ID + SHA-256 fingerprint công khai). Không tạo file hoặc đóng gói private key.
- scripts/extension-identity.mjs cung cấp npm run extension:id và kiểm tra key/ID/fingerprint trước build, giúp tránh thay đổi ID ngoài ý muốn trong lần nâng cấp sau.
- Bump backend, manifest, core, UI, lockfile lên 2.6.1. Cập nhật mẫu cấu hình, hướng dẫn cài hàng loạt, hướng dẫn chuyển từ bản cũ.
- Không thay thuật toán auth, adapter, mã hóa token, audit, thời hạn phiên, HRM/cache hoặc database. ID chỉ định danh bộ extension, không thay quyền sử dụng theo tài khoản.

## Kiểm tra đã chạy

| Kiểm tra | Kết quả |
| --- | --- |
| npm run extension:id | ID khớp bacfnnkfleabeilomjoflnikekbbcjkg |
| npm test | 165 kiểm thử đạt, 0 lỗi, 0 bỏ qua |
| npm run build | Thành công; version đồng bộ; guard key/ID đạt |
| Identity tests | DER/SPKI hợp lệ, hash/ID khớp bản cam kết; cùng ID ở hai đường dẫn/máy giả lập và khi đổi version; từ chối key thiếu/sai/thay thế |
| Chrome desktop cài extension và Vercel/HRM thật | Chưa nghiệm thu; bản trước môi trường chặn Chrome đầy đủ tại bước process singleton socket. Bản này không ghi native browser test là đã đạt |

Kiểm thử chạy bằng Node v24.22.3 có sẵn, source/hosting giữ yêu cầu Node 22.x như baseline; chưa kiểm tra runtime Node 22 riêng. UI/DB/core regression vẫn chạy đầy đủ. Native browser test npm run test:extension-browser giữ lại cho máy phù hợp, không skip hoặc giả kết quả.

Tài liệu Chrome chính thức về manifest.key: https://developer.chrome.com/docs/extensions/reference/manifest/key . Trường key giữ ID của extension khi load trong chế độ phát triển. Bản bàn giao áp dụng cho cài nội bộ Load unpacked, chưa phát hành Store/tự cập nhật.

## Chuyển từ v2.6.0

Người đã cài v2.6.0: đăng xuất nếu có thể, gỡ extension cũ, Load unpacked thư mục extension bản v2.6.1, kiểm tra ID chung rồi nhập URL app và login lại. Vì ID mới, dữ liệu cấu hình/phiên local cũ không tự chuyển. Những lần sau giữ manifest.key + identity.json để giữ ID.

Không có migration mới từ v2.6.0. Không cần tạo DB mới, không xóa user/lịch sử. Chưa push GitHub, chưa deploy Vercel của Boss. Giữ nguyên URL/secret HRM trên server.

## Tiếp theo đề xuất

v2.6.2 — Extension Setup & Reliability Polish: kiểm tra kết nối ngay ở Cài đặt và cải thiện hướng dẫn lỗi sau nghiệm thu. Chưa triển khai.
