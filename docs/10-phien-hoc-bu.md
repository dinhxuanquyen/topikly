# Phiên học bù theo quỹ thời gian

Trang Lộ trình thêm khối **Học bù hôm nay** khi còn nhiệm vụ ở các ngày trước. Người học chọn 15/30/60/90 phút học thêm, xem trước các bài được gợi ý rồi bấm **Bắt đầu học bù**. Đây là quỹ bổ sung ngoài lịch hôm nay; ngày thi và lịch gốc giữ nguyên.

## Quy tắc chọn bài

- Chỉ lấy nhiệm vụ thật trong lộ trình, thuộc ngày trước hôm nay và chưa đánh dấu hoàn thành; ưu tiên ngày cũ nhất.
- Tổng phút dự kiến không vượt quỹ đã chọn. Mini test được giữ trọn thời lượng, không cắt thành bài ngắn.
- Mỗi tài nguyên xuất hiện tối đa một lần trong phiên. Bài trùng với lịch hôm nay được bỏ qua, để một lượt học không đồng thời hoàn thành nhiều ngày lặp.
- Nếu không có bài phù hợp, giữ nút bắt đầu ở trạng thái vô hiệu hóa và hướng dẫn đổi thời gian hoặc mở ngày còn thiếu. Không tạo bài hoặc tiến độ giả.

## Lưu và ghi nhận

Kế hoạch v1 có thêm trường tùy chọn `catchUp: { day, startedAt, minutes, taskIds }`. Phiên giữ mã nhiệm vụ của ngày gốc; hoàn thành cập nhật `completed[taskId]` bằng ngày thực học. Tổng nhiệm vụ và các dấu cũ không đổi khi bắt đầu/kết thúc phiên. Kế hoạch cũ không có trường này vẫn dùng bình thường, không cần migration CSDL.

Luyện tập, Mini test và flashcard chỉ được tự ghi nhận cho bài bù đã chọn, sau lúc bắt đầu phiên, trong ngày của phiên và sau lúc tạo lộ trình. Cần đúng tài nguyên, đúng chương trình; câu bỏ trống và lượt trả lời trùng không cộng thêm số câu. Ngữ pháp vẫn cần người học tự đánh dấu sau khi học. Một lượt học không hoàn thành các ngày tương lai hoặc ngày cũ khác chưa được chọn.

Phiên của ngày trước không tự tiếp tục ghi nhận ở ngày mới. Các dấu đã hoàn thành được giữ; người học có thể bắt đầu phiên mới cho những bài còn thiếu. Bài đã bị bỏ khỏi kho hoặc không còn khớp lộ trình không được khôi phục từ tham chiếu cũ. Sau ngày thi dự kiến, vẫn có thể chọn học bù các nhiệm vụ trước đó.

Phiên được lưu cùng lộ trình theo cơ chế khách/tài khoản hiện có và đồng bộ Supabase như một bản ghi kế hoạch. Không nhập dữ liệu khách tự động; vẫn dùng nút nhập ở Tài khoản. Trên các thiết bị sửa cùng một lộ trình, quy tắc xung đột hiện tại của bản ghi kế hoạch vẫn áp dụng; xem [09](09-dang-nhap-va-dong-bo.md).

## Giới hạn

Đây là hỗ trợ học bù có chọn phiên. Chưa có tự giãn toàn bộ lịch, dời ngày thi, nhắc học hoặc điều chỉnh độ khó từ kết quả Mini test. Các mục đó vẫn nằm trong lộ trình phát triển.

## Giao diện và kiểm chứng

Dùng skill design-taste-frontend, hướng Editorial greeting, seed `1071796312`, giữ Nunito/Pretendard, màu Topikly và điều hướng có sẵn. Câu hỏi của khối là “Với thời gian học thêm hôm nay, nên bù bài nào?”. Bài Hàn/Hán-Việt thật và ngày học gốc là dấu hiệu riêng; các tổng số/phút đều tính từ nhiệm vụ hiện có. Không có số liệu minh họa trong ứng dụng và không thêm ảnh.

Kiểm thử bao phủ quỹ thời gian, giữ nguyên lịch, lọc bài trùng/đã hoàn thành, Mini test nguyên vẹn, tham chiếu lỗi/phiên hết ngày, mốc bắt đầu tự ghi nhận, thao tác UI và truyền phiên qua đồng bộ tài khoản.

Kết quả kiểm chứng ngày 15/12/2026:

- Vitest: 80 tệp, 1.058 test đạt; kiểm tra bổ sung sau sửa focus: 8 test UI đạt.
- Playwright: 18 test desktop/mobile cho luyện tập và lộ trình đạt trên bản production.
- Thử trực tiếp: bắt đầu phiên, mở flashcard từ bài bù, ôn từ rồi quay lại; chỉ nhiệm vụ ngày gốc được tự đánh dấu. Tải lại giữ phiên và tiến độ; kết thúc phiên giữ dấu hoàn thành.
- Production build tạo 328 trang, kiểm tra TypeScript đạt. Next.js hiện có cảnh báo bảo mật phiên bản và metadata dùng localhost khi chưa đặt `NEXT_PUBLIC_SITE_URL`; việc nâng phiên bản nằm ngoài thay đổi này.
- Kiểm tra giao diện tại 1440/768/390 px không tràn ngang. Inspector có 0 lỗi và 1 cảnh báo `unused-canvas` trên desktop: bộ phát hiện nhận nhầm điều hướng trên thành sidebar; nội dung thực tế nằm giữa với hai lề cân bằng theo bố cục sẵn có. Kiểm tra mã nguồn hai component mới có 0 lỗi, 0 cảnh báo.
