# Deploy V2.7.0 — Master & EDU Companion

Nâng từ source v2.6.5. **Không cần chạy migration mới**, không reset database, không có env bắt buộc mới. mp_audit.action đã là text; GET_EDU, scope ciphertext và gate EDU dùng cấu trúc bảng có sẵn.

1. Root có package.json; Vercel Node 22.x, build npm run build, output dist. Giữ functions maxDuration 60s cho api/master-password.js, api/edu-password.js và api/extension.js; source đã thêm include Chromium cho API EDU.
2. Giữ HRM_URL/HRM_USERNAME/HRM_PASSWORD, ADMIN_USERNAME/ADMIN_PASSWORD, SESSION_SECRET, DATABASE_URL và CHROME_EXTENSION_IDS=bacfnnkfleabeilomjoflnikekbbcjkg. Không khai báo HRM_PASSWORD_KIND (cờ nội bộ request).
3. Push toàn bộ source v2.7.0 vào repo hiện có qua clone/fetch/tích hợp, không force push. Chờ deploy thành công. Source ZIP chưa tự push/deploy tài khoản Boss.
4. Chép đè đầy đủ extension/ vào folder đang cài, chrome://extensions → Reload. Giữ key/ID; không Remove/Load unpacked lại. Phiên còn hạn được giữ; EDU bắt đầu Chưa lấy.
5. Kiểm tra Get/Copy từng loại, expiry riêng, khóa/reset/thu hồi, đóng/mở popup, badge và lịch sử cột Loại. Hai request khác loại có gate riêng; cùng loại vẫn giới hạn 10s. Không gửi hai Get cùng lúc trên giao diện.
6. Nghiệm thu HRM thật: nhận diện tự động dựa nhãn Mật khẩu EDU và timer trong link. Nếu markup khác, xác minh DOM rồi cấu hình HRM_EDU_COPY_SELECTOR/HRM_EDU_TIMER_SELECTOR theo README và redeploy. Không đoán selector hoặc trỏ vào Master. EDU_UI_CHANGED sẽ không trả nhầm mã Master.
7. Vercel Logs: đối chiếu kind/source/readerMs/timings/requestId. Kiểm tra app/extension đều v2.7.0; không trộn client cũ.

Giữ client Get 65s, extension session 20s, reader HRM 50s, lease loop 48s như v2.6.5. Không có deadline chung 40s. Browser/tab theo instance, không bảo đảm luôn sẵn sau cold start.

Rollback backend và extension cùng v2.6.5; giữ schema và dữ liệu. Dòng GET_EDU vẫn nằm trong DB nhưng UI cũ chỉ đọc GET_MASTER. Chưa nghiệm thu Chrome desktop extension đầy đủ hoặc HRM thật trong lần bàn giao.
