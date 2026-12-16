# Xuất lộ trình sang lịch cá nhân

Trong trang **Lộ trình**, mở **Thêm lịch học vào lịch cá nhân**, chọn giờ bắt đầu, múi giờ Việt Nam (UTC+7) hoặc Hàn Quốc (UTC+9), tùy chọn nhắc trước 10 phút rồi tải tệp `.ics`. Nhập tệp bằng chức năng nhập lịch của ứng dụng lịch cá nhân. Nên tạo một lịch riêng cho Topikly để dễ xóa và nhập lại khi đổi kế hoạch.

## Phạm vi và dữ liệu

- Một sự kiện cho mỗi ngày còn nhiệm vụ chưa hoàn thành, chỉ khi giờ bắt đầu sau thời điểm tải. Ngày thi không có sự kiện; ngày cũ, ngày đã xong và buổi đã qua giờ được bỏ qua.
- Nội dung lấy từ nhiệm vụ thật trong lịch gốc. Thời lượng bằng tổng phút của các nhiệm vụ còn thiếu, không mặc định bằng toàn bộ quỹ học mỗi ngày. Không thêm phiên học bù vào lịch xuất.
- Giờ được chuyển sang UTC trong tệp để giữ đúng thời điểm khi nhập ở thiết bị có múi giờ khác. Ví dụ 19:00 Việt Nam là 12:00 UTC, 19:00 Hàn Quốc là 10:00 UTC. Ứng dụng lịch có thể hiển thị giờ theo múi giờ riêng của nó.
- UID ổn định theo chương trình, thời điểm tạo kế hoạch (hoặc ngày bắt đầu cho kế hoạch cũ) và ngày học. Không dựa vào UID để bảo đảm ứng dụng lịch tự thay thế khi nhập lại: xóa lịch cũ trước để tránh trùng.
- Chỉ tạo tệp trên trình duyệt, không gửi lời mời, email hay yêu cầu quyền truy cập lịch. Không thay đổi kế hoạch, tiến độ, cơ sở dữ liệu hoặc cơ chế đồng bộ Supabase. Giờ/múi giờ/tùy chọn nhắc dùng trong lần xuất hiện tại.

Đây là **bản chụp**, chưa phải đăng ký lịch hay đồng bộ hai chiều. Hoàn thành bài trên Topikly không tự sửa/xóa sự kiện đã nhập. Nhắc học được ghi thành `VALARM` khi người học chọn; ứng dụng lịch có thể bỏ qua hoặc thay bằng cài đặt riêng. Chưa có nhắc email/PWA từ máy chủ.

## Định dạng

Theo [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545): CRLF, gấp dòng tối đa 75 byte không cắt ký tự UTF-8, escape dấu phẩy/chấm phẩy/gạch chéo ngược/xuống dòng trong TEXT. Mỗi `VEVENT` có UID, DTSTAMP UTC, DTSTART UTC, DURATION, SUMMARY và DESCRIPTION; báo thức dùng DISPLAY và TRIGGER -PT10M. Nội dung không gồm đáp án, email hoặc mã tài khoản.

## Giao diện và kiểm chứng

Skill design-taste-frontend: Editorial greeting, seed `1232681628`, giữ màu Topikly, Nunito/Pretendard và khung trang hiện tại, không redraw. Câu hỏi của phần mới là “Những buổi ôn còn lại sẽ xuất vào lịch lúc nào?”. Số buổi và phút đến từ lộ trình thật; tên bài Hàn/Việt làm nội dung sự kiện. Khối thu gọn giữ thao tác học hôm nay ở phía trước; khi mở, hai trường cùng hàng ở desktop và xếp dọc trên điện thoại. Không có dữ liệu minh họa trong ứng dụng.

Kiểm thử bao phủ chuyển múi giờ/qua ngày UTC, bỏ buổi quá giờ và nhiệm vụ hoàn thành, giữ nguyên dữ liệu nguồn, UID, bật/tắt nhắc, Unicode/escape/gấp dòng, giờ lỗi, tải Blob và lỗi trình duyệt. Chưa kiểm chứng nhập trực tiếp trong tài khoản Google/Outlook/Apple thật.

Kết quả ngày 16/12/2026:

- Vitest: 82 tệp, 1.068 test đạt. Sáu E2E lộ trình desktop/mobile đạt trên production.
- Build production và TypeScript đạt, 328 trang. Next.js 16.4.2 vẫn có cảnh báo bảo mật phiên bản; lần chạy đầu dừng để hiện cảnh báo, lần chạy lại thành công. Môi trường cục bộ chưa đặt `NEXT_PUBLIC_SITE_URL` nên metadata dùng localhost. Các cấu hình này không thay đổi trong tính năng xuất lịch.
- Tải tệp thật bằng Chromium: 30 VEVENT, 30 VALARM, đúng 19:00 Việt Nam → 12:00 UTC; mọi dòng không quá 75 byte UTF-8. Hoàn thành ba nhiệm vụ hôm nay làm số buổi xuất giảm từ 30 xuống 29.
- Đã xem ảnh ở 1440/768/390 px; trường nhập xếp dọc trên điện thoại, không tràn ngang. Inspector: 0 lỗi, 1 cảnh báo `unused-canvas` desktop do nhận điều hướng trên là sidebar; khối nội dung thực tế được căn giữa với hai lề cân bằng theo khung sẵn có. Số buổi từ dữ liệu thật khớp tệp tải; không có chart/legend hay số liệu minh họa cần thay. Khối thu gọn không lấy chỗ của danh sách học hôm nay khi chưa dùng; khi mở, nhãn/giờ/múi giờ và thao tác tải cùng nằm trong một khối. Kiểm tra nguồn component mới: 0 lỗi, 0 cảnh báo. ESLint toàn dự án không có lỗi, còn một cảnh báo cũ trong `output/playwright/study-smoke.js`.
