# Chu trình sửa lỗi và ôn lại câu hỏi

Luồng học mới nối **làm bài → đọc phản hồi → làm lại các câu sai → quay lại khi đến hạn**. Mục tiêu là giúp người học có một việc tiếp theo rõ ràng, đồng thời phân biệt sửa lỗi ngay sau lời giải với kiểm tra lại sau một khoảng thời gian.

## Ba cải tiến

1. **Lịch ôn câu hỏi:** trang Luyện tập → Sổ câu mặc định mở **Ôn theo lịch**, có số câu đến hạn, số câu chưa đến hạn và thời điểm ôn tiếp theo. Trang Tiến bộ có nút **Ôn đến hạn · N câu** cùng nguồn tính toán.
2. **Phiên ôn có ưu tiên:** chọn 5 hoặc 10 câu, lọc kỹ năng/dạng. Trong các câu đã đến hạn, ưu tiên câu có lần trả lời gần nhất sai, tiếp đến số lần sai nhiều hơn, rồi hạn cũ hơn. Danh sách hiển thị tối đa 20 câu để tránh một trang dài; mỗi phiên lấy các câu đầu theo thứ tự ưu tiên. Các mục sai khi luyện, sai trong đề và đánh dấu vẫn dùng riêng được.
3. **Làm lại toàn bộ câu sai:** nút Ôn lại câu sai ở tổng kết mở lại mọi câu sai trong bài hiện tại, giữ các câu đúng và dấu đánh dấu. Tiếp tục lần lượt dẫn tới các câu đã mở lại, không chỉ mở câu sai đầu tiên. Kết quả và lựa chọn cũ bị ẩn trong lượt làm lại; các lần trả lời vẫn được lưu thành lịch sử thật. Tổng kết có liên kết quay lại lịch ôn và giải thích bước học tiếp theo.

## Quy tắc lịch

- Câu sai hoặc bỏ trống ở lần gần nhất đến hạn ngay. Đúng lần đầu (kể cả sau sửa lỗi) hẹn sau 24 giờ.
- Đúng khi đã đến hạn mới tăng bậc, lần lượt **1, 3, 7, 14, 30 ngày**, sau đó giữ khoảng 30 ngày. Một ngày trong thuật toán là 24 giờ; thời điểm hiển thị theo múi giờ thiết bị.
- Đúng trước hạn không tăng bậc và không đẩy lùi hạn đã hẹn. Có thể luyện tự do; lịch không khóa quyền học.
- Sai trở lại đặt bậc về 0 và đến hạn ngay. Lần đúng tiếp theo bắt đầu lại ở khoảng một ngày.
- Tính từ các lượt luyện và câu trắc nghiệm trong lịch sử đề đang còn lưu, chỉ trong chương trình hiện tại và ngân hàng câu còn khả dụng. Không dùng điểm Viết tự chấm để suy lịch ôn trắc nghiệm.
- Bỏ bản ghi có thời gian không hợp lệ hoặc nằm trong tương lai. Cùng câu/thời điểm/kết quả được tính một lần; nếu cùng thời điểm có hai kết quả trái nhau, xử lý sai ở cuối để không giãn lịch nhầm.
- Số lần sai là số mốc trả lời sai/bỏ trống khác nhau còn lưu, không phải tổng lỗi suốt đời. Lịch sử đề hiện chỉ giữ tối đa 10 lượt mỗi đề; xóa lịch sử hoặc đồng bộ thay đổi lịch sử có thể làm lịch tính lại khác đi.

Đây là quy tắc ôn gợi ý, chưa phải FSRS, mô hình xác suất nhớ, điểm trình độ hay chứng nhận đã thuộc. Chưa tự tạo câu mới cùng kỹ năng để kiểm tra khả năng vận dụng. Câu Nghe thiếu audio vẫn theo giới hạn nội dung hiện có.

## Dữ liệu, trạng thái và truy cập

Không thêm bảng hoặc trường đồng bộ: lịch được dựng lại từ lịch sử khách/tài khoản hiện có. Câu hỏi được tải qua API ôn hiện tại, lời giải vẫn chỉ lấy khi nộp/xem kết quả. Phiên mới không khôi phục lựa chọn/lời giải cũ. Đổi chương trình hoặc tài khoản đóng phiên giao diện cũ; phản hồi tải muộn không đưa phiên đó sang phạm vi mới.

Khi đang tải, bộ lọc bị khóa để tránh tạo phiên không khớp lựa chọn đang hiển thị. Lỗi mạng có thông báo và cho thử lại. Mở phiên đưa focus tới câu đầu; trở về sổ đưa focus tới tiêu đề chọn phiên. Quay lại từ tổng kết cũng đưa focus về câu đang làm lại, kể cả bài chỉ có một câu.

## Giao diện và kiểm chứng

Skill design-taste-frontend: Editorial greeting, seed `210180487`, giữ màu Topikly, Nunito/Pretendard và khung sản phẩm hiện tại, không redraw. Câu hỏi chính: “Những câu nào cần ôn tiếp, và vì sao?”. Số câu/hạn/lỗi lặp đều tính từ lịch sử thật; mã dạng TOPIK và tên dạng là nội dung riêng của danh sách. Không có số liệu minh họa hoặc điểm ghi nhớ tự đặt.

Kiểm thử tập trung bao phủ mốc 24 giờ, không giãn trước hạn, các bậc giãn/cap, sai trở lại, trộn đề/luyện, loại trùng và bản ghi khác chương trình, thời gian lỗi/tương lai, ưu tiên/lọc, chọn độ dài phiên, lỗi tải, đổi tài khoản khi tải, focus và làm lại nhiều câu sai.

Kết quả kiểm chứng ngày 17/12/2026:

- Vitest toàn dự án: 86 tệp, 1.088 test đạt; 33 test tập trung cho lịch ôn/trình làm bài/sổ câu đạt. Sau chỉnh bố cục bộ lọc mobile, 4 test sổ câu đạt; kiểm tra focus chờ effect hoàn tất để tránh kiểm tra trước lúc React chuyển focus.
- 18 E2E luyện tập/lộ trình desktop và mobile đạt trên production, gồm nộp câu, lời giải, bàn phím, dữ liệu đáp án không lộ trước khi nộp và khôi phục tiến độ.
- Chromium với dữ liệu thử riêng: lịch sử của r10-0001 (hai lần sai), r07-0001 (một lần sai), r01-0001 (đúng gần đây). Hai trang cùng báo 2 câu đến hạn; R10 đứng đầu vì sai lặp. Làm sai cả hai trong phiên, tổng kết mở lại đủ hai câu với tiến độ 0/2 và không có lựa chọn cũ. Sửa đúng rồi quay lại: 0 câu đến hạn, 3 câu chưa đến hạn; tải lại giữ trạng thái. Các bản ghi thử chỉ nằm trong profile kiểm tra, không đưa vào ứng dụng hoặc dữ liệu người dùng.
- ESLint không có lỗi; còn một cảnh báo cũ trong `output/playwright/study-smoke.js`.
- Build cuối sau sửa bố cục mobile đạt mã thoát 0, TypeScript đạt và tạo 328 trang. Next.js 16.4.2 vẫn có cảnh báo bảo mật phiên bản: lần đầu dừng sau tạo trang, lần chạy lại ngay sau đó tiếp tục thành công. Chưa nâng phiên bản Next.js trong tính năng này. Môi trường cục bộ chưa đặt `NEXT_PUBLIC_SITE_URL` nên metadata dùng localhost.
- Đã xem lại ảnh bản production cuối ở 1440/768/390 px, không tràn ngang; bộ lọc trên điện thoại chia hai hàng để không cắt mất lựa chọn mặc định của dạng câu. Inspector có 0 lỗi và 1 cảnh báo `unused-canvas` desktop: bộ đo coi điều hướng ngang là sidebar, trong khi khung nội dung thực tế căn giữa với hai lề cân bằng theo bố cục có sẵn. Giữ khung này để danh sách/ngữ liệu không kéo quá rộng. Không có chart hoặc legend; hai số 2 đến hạn và 1 chưa đến hạn tính từ ba câu thử, khớp số câu thực sự tải khi bắt đầu. Mã dạng/tên dạng và số lỗi lặp nằm cùng câu, thao tác ôn xuất hiện trước danh sách. Kiểm tra nguồn sổ câu: 0 lỗi, 0 cảnh báo.
