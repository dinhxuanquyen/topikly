# Flashcard gõ từ tiếng Hàn

Mở **Từ vựng → Flashcard & lịch ôn**, chọn **Nhìn nghĩa Việt · gõ từ Hàn** ở mục **Cách ôn flashcard**, rồi bắt đầu ôn. Với liên kết ôn một từ từ Lộ trình, có thể chọn cách gõ ngay trước khi xem đáp án.

Người học nhìn nghĩa tiếng Việt và từ loại/cấp của thẻ, nhập từ tiếng Hàn rồi bấm **Kiểm tra từ** hoặc Enter. Có thể dùng **Xem từ để học lại** khi chưa nhớ. Sau đó thẻ hiện từ Hàn, ví dụ, Hán tự và liên kết xem giải thích như chế độ lật thẻ. Phản hồi phân biệt khớp chính tả, chưa khớp và đã xem từ; không tự coi một từ đồng nghĩa khác là sai về nghĩa.

## Quy tắc và tiến độ

- So khớp chính tả với từ Hàn của thẻ. Chuẩn hóa Unicode NFC để Hangul dạng ghép và dạng tách cho kết quả nhất quán; bỏ khoảng trắng hai đầu, gom khoảng trắng liên tiếp. Giữ khoảng cách giữa các từ, dấu câu và các ký tự khác.
- Không nộp câu trống; Enter lúc IME đang ghép chữ không kiểm tra sớm. Câu gõ tối đa 200 ký tự. Sau khi xem từ, câu gõ giữ nguyên để đối chiếu và chuyển sang chỉ đọc.
- Chỉ chọn **Chưa nhớ/Khó nhớ/Đã nhớ/Rất dễ** mới ghi lượt ôn và cập nhật thời điểm ôn tiếp. Kiểm tra, xem từ hoặc kết thúc phiên trước khi đánh giá không tự ghi tiến độ. Dùng chung cơ chế lịch ôn hiện tại, chưa phải FSRS hay chấm năng lực sử dụng từ.
- Khi sang thẻ tiếp theo, xóa câu gõ và phản hồi cũ. Focus vào ô nhập của thẻ mới; sau kiểm tra focus chuyển đến phản hồi để thao tác bàn phím tiếp tục được.
- Cách ôn và câu gõ chỉ tồn tại trong phiên giao diện, không lưu riêng trên máy chủ. Lịch ôn đã đánh giá vẫn dùng kho khách/tài khoản và đồng bộ Supabase hiện có; lộ trình và phiên học bù vẫn nhận lượt flashcard theo quy tắc hiện tại. Chưa cấu hình/kiểm chứng đồng bộ Supabase thật trong đợt này.

Chế độ mặc định vẫn là **Nhìn từ Hàn · nhớ nghĩa Việt**. Cả hai cách ôn dùng cùng bộ từ đến hạn, giới hạn tối đa 10 thẻ và bộ lọc cấp hiện có. Chế độ gõ không thêm nội dung, âm thanh hay kết quả mô phỏng; nội dung chưa duyệt vẫn hiện ghi chú sau khi xem từ.

Nghĩa được dùng nguyên văn từ kho từ hiện có; một số mục có chú thích tiếng Hàn trong nghĩa (ví dụ mục 경제 có chú thích 경제적이다). Đây là lượt ôn có hỗ trợ từ nội dung gốc, chưa phải đề kiểm tra kín đáp án hoặc bài kiểm tra trình độ.

## Giao diện và kiểm chứng

Dùng skill design-taste-frontend: Editorial greeting, seed `746466694`, giữ màu Topikly, Nunito/Pretendard và khung Lý thuyết hiện tại, không redraw. Câu hỏi là “Từ tiếng Hàn nào khớp với nghĩa Việt trên thẻ?”. Nghĩa Việt, từ Hàn và ví dụ thật là nội dung chính; một ô gõ và hai thao tác nằm ngay dưới nghĩa. Không thêm số điểm hay dữ liệu minh họa.

Kiểm thử bao phủ Unicode, khoảng trắng, chính tả khác, câu trống, IME composition, chuyển thẻ, focus, chỉ ghi lịch sau đánh giá, ngăn ghi hai lượt, ôn từ được giao, tải lại lịch và lưu trữ bị chặn. Kiểm thử composition mô phỏng sự kiện trình duyệt, chưa thay thế kiểm tra trực tiếp mọi bàn phím IME/thiết bị.

Kết quả ngày 17/12/2026:

- Vitest: 84 tệp, 1.075 test đạt; 11 test tập trung cho chế độ gõ và flashcard hiện có đạt.
- Sáu E2E từ vựng desktop/mobile đạt: đánh dấu/khôi phục tiến độ, lưu trữ bị chặn và trang từ thuần Hàn. Thử riêng trên Chromium bản production: gõ 쓰레기 bằng Enter hiện phản hồi khớp nhưng chưa có bản ghi lịch ôn; đánh giá tạo đúng một lượt, tải lại giữ lượt. Gõ abc cho 경제 hiện chưa khớp, sang thẻ xóa câu gõ và focus vào ô nhập; xem từ rồi kết thúc phiên không thêm lượt ôn.
- Đã xem ảnh tại 1440/768/390 px và ảnh phản hồi trên điện thoại. Chữ, nhãn, phản hồi và thao tác dùng được, không tràn ngang. Inspector: 0 lỗi, 0 cảnh báo. Khối thẻ là nội dung lớn nhất, nghĩa Việt và ô gõ đứng trước lời giải; dữ liệu hiển thị lấy trực tiếp từ thẻ, không có số liệu/legend hoặc dữ liệu minh họa phải thay. Khung căn giữa theo trang Lý thuyết có sẵn; màu dùng cho thao tác/focus, phản hồi có nội dung chữ để phân biệt trạng thái. Kiểm tra nguồn component mới: 0 lỗi, 0 cảnh báo.
- ESLint không có lỗi, còn một cảnh báo cũ trong `output/playwright/study-smoke.js`. Kiểm tra định dạng và diff đạt.
- **Build chưa đạt mã thoát 0:** cả hai lần đều biên dịch và kiểm tra TypeScript xong, tạo 328 trang, rồi bị `SecurityFatalError` của Next.js 16.4.2 chặn ở bước cuối. Bản tạo ra khởi động được bằng `next start` và đã dùng để kiểm tra trình duyệt; không coi đó là lệnh build thành công. Cần xử lý nâng cấp bảo mật Next.js riêng. Môi trường cục bộ chưa đặt `NEXT_PUBLIC_SITE_URL`, metadata vẫn dùng localhost.
