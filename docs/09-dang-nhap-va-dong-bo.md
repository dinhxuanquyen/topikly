# Đăng nhập và đồng bộ tiến độ Supabase

## Phạm vi

Trang `/tai-khoan` hỗ trợ đăng ký/đăng nhập email và mật khẩu, xác nhận email, Google OAuth, đặt lại mật khẩu, đăng xuất trên trình duyệt và nhập tiến độ khách theo yêu cầu.

Tiến độ được đồng bộ khi đăng nhập, sau thao tác học (gộp 1,5 giây), khi trở lại tab/có mạng và mỗi 30 giây khi trang hiển thị. Có nút đồng bộ thủ công, trạng thái lỗi và thời điểm thành công gần nhất.

Các dữ liệu được đồng bộ: lịch sử trả lời, kết quả gần nhất/đánh dấu câu, lịch sử đề và điểm tự chấm, nháp đề (bao gồm bài Viết), nháp luyện Viết, từ đã thuộc, lịch ôn flashcard và lộ trình. Tùy chọn giao diện gõ/원고지 vẫn là cài đặt riêng của thiết bị.

## Thiết lập Supabase thật

1. Tạo project Supabase và sao chép `.env.example` thành `.env.local`. Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` bằng URL và anon/publishable key của cùng project; đặt `NEXT_PUBLIC_SITE_URL` theo domain triển khai. Không dùng service-role key ở trình duyệt.
2. Chạy các file SQL trong `supabase/migrations/` theo thứ tự tên (0000, 0001 RLS, 0002 placement, 0003 learning sync), bằng Supabase SQL Editor hoặc quy trình migration của môi trường. Nếu schema cũ đã áp dụng, chỉ chạy 0003. Các migration cũ có lịch sử Drizzle riêng; không thay thế bước RLS 0001 bằng việc chỉ chạy journal Drizzle.
3. Trong Authentication bật Email và xác nhận email. Đặt Site URL và thêm URL redirect `http://localhost:3000/tai-khoan`, `http://localhost:3000/tai-khoan?recovery=1` cùng URL tương ứng trên staging/production vào allowlist. Luồng PKCE cần mở liên kết xác nhận/khôi phục trên cùng trình duyệt bắt đầu yêu cầu.
4. Nếu dùng Google, bật Google provider trong Supabase, nhập Google client id/secret ở Dashboard; cấu hình callback Supabase mà Dashboard cung cấp trong Google Cloud. Không đặt Google secret vào biến `NEXT_PUBLIC_*`.
5. Cấu hình SMTP gửi email thật trước khi mở beta, kiểm tra các giới hạn Auth/rate limit trong Dashboard. Build lại sau khi đổi biến `NEXT_PUBLIC_*`.

Không cần `DATABASE_URL` cho đồng bộ runtime: dùng Supabase Data API/RPC với JWT người học. Biến này vẫn phục vụ công cụ Drizzle.

## Dữ liệu, xung đột và an toàn

- Khách tiếp tục dùng các kho cũ. Mỗi tài khoản dùng tên IndexedDB/localStorage có hậu tố `:account:<user-id>`; dữ liệu tài khoản không trở thành dữ liệu khách khi đăng xuất.
- Đổi người dùng sẽ tải lại trang, giữ các thao tác lưu nháp đang chờ thuộc chủ cũ. Trong một lượt đồng bộ, JWT được cố định; tài khoản đổi giữa chừng không làm request cũ gửi dữ liệu sang tài khoản mới.
- Nút nhập khách giữ nguyên dữ liệu nguồn và chỉ bổ sung khóa tài khoản chưa có, kể cả sau khi tải dữ liệu từ cloud. Lượt trả lời có UUID ổn định (bản ghi cũ được cấp và lưu UUID khi đồng bộ lần đầu); nhập lại/retry không nhân lịch sử. Những mục cùng khóa đã có trên tài khoản được giữ nguyên.
- Cloud lưu từng bản ghi ở `learning_records`. PostgreSQL gộp nguyên tử theo `(modified, change)`; bản có mốc sửa mới hơn thắng, hòa thì UUID quyết định ổn định. Các lượt trả lời độc lập được cộng dồn. Với một lộ trình, cả bản lộ trình là một đơn vị xung đột; hai thiết bị sửa đồng thời cùng mục có thể ghi đè theo quy tắc này.
- `modified` là thời điểm máy khách nhận ra thay đổi để đồng bộ, phụ thuộc đồng hồ thiết bị. Đây không phải cơ chế cộng tác thời gian thực hay điểm thi được chứng thực. Nên giữ giờ thiết bị chính xác.
- Bỏ đã thuộc/xóa nháp tạo tombstone, ngăn bản cũ phục hồi dữ liệu đã xóa. Tombstone được giữ, chưa có cơ chế dọn cloud tự động.
- Nhật ký cục bộ được lưu trước khi gửi mạng; mất mạng không xóa tiến độ và lượt sau thử lại. Mọi bản ghi tải xuống được kiểm tra cấu trúc trước khi ghi. Bản ghi lỗi làm dừng đồng bộ và báo lỗi.
- Khi áp dụng cloud, so sánh với ảnh chụp trước request để giữ thao tác người học vừa thực hiện. Web Locks tuần tự hóa lượt đồng bộ cùng tài khoản giữa các tab có hỗ trợ. Giao diện bài đang mở không bị tải lại khi đồng bộ; bản nháp cloud sẽ được nạp khi mở lại bài.
- Mỗi đề vẫn giữ tối đa 10 kết quả trên máy; bản cũ bị loại sẽ được ghi nhận xóa khi đồng bộ tiếp theo. Giới hạn một bản ghi 512 KB, batch tối đa 100, phân trang đọc theo khóa thay vì bỏ qua phần vượt 1.000 dòng.
- RLS chỉ cho `auth.uid() = user_id`; RPC là `SECURITY INVOKER` và tự lấy chủ sở hữu từ JWT. Không cấp quyền cho khách. Xóa `auth.users` sẽ cascade dữ liệu cloud. Bản sao cục bộ trên thiết bị vẫn tồn tại; không dùng thiết bị chia sẻ cho dữ liệu nhạy cảm.
- Bảng đồng bộ chỉ là tiến độ cá nhân tự khai. Không dùng làm nguồn quyền Premium, bảng xếp hạng hoặc điểm do server chứng thực; các bảng `attempts`, `answers`, `subscriptions` vẫn giữ chính sách ghi phía server cũ.

## Kiểm chứng

Test dùng IndexedDB giả lập API thật để kiểm tra nhập khách, retry, phục hồi máy mới, mất mạng, bỏ đã thuộc, đổi tài khoản giữa request và thao tác trong khi mạng đang chờ. Test PostgreSQL qua PGlite chạy migration thật để kiểm tra RLS hai tài khoản/khách, quyền RPC, thứ tự cập nhật và cascade.

Trước khi mở thật phải kiểm tra với project Supabase: đăng ký/xác nhận email, Google, recovery, hai thiết bị và tài khoản A/B. Các test cục bộ không xác nhận cấu hình provider, SMTP, redirect allowlist hay migration trên project từ xa.

Kết quả kiểm tra ngày 2026-12-14:

- Vitest: 79 file, 1.049 test đạt (`npm test -- --maxWorkers=1`).
- Build production và TypeScript đạt, sinh 328 trang. Khi build local chưa có `NEXT_PUBLIC_SITE_URL`, nên metadata vẫn dùng localhost; cần đặt domain trước khi triển khai.
- 18 E2E có sẵn cho luyện tập khách và lộ trình đạt trên Chromium desktop/mobile, chạy với production server.
- Kiểm tra trình duyệt với SDK Supabase thật và HTTP service giả lập: sai mật khẩu báo lỗi; đăng nhập email; nhập khách giữ nguyên nguồn; đăng xuất trở về khách; phiên trình duyệt mới đi qua callback Google/PKCE giả lập và khôi phục từ đã thuộc, nháp Viết từ cloud. Đã xem ảnh desktop/mobile; không tràn ngang ở 390px.
- Lint không có lỗi (có một cảnh báo sẵn có trong `output/playwright/study-smoke.js`); Prettier đạt. Drizzle xác nhận không còn thay đổi schema chưa có snapshot. Validate nội dung hợp lệ với 94 cảnh báo sẵn có.
- Next.js 16.4.2 phát cảnh báo phiên bản có lỗ hổng bảo mật khi chạy dev/build; cần xử lý nâng cấp trước khi mở production. Thay đổi này không nâng phiên bản framework.
