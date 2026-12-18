# Đổi ngày thi và giữ tiến độ

## Phân tích và phạm vi nâng cấp

Luồng Lộ trình đã có mục tiêu theo ngày, tự ghi nhận bài làm, học bù và xuất lịch cá nhân. Tuy nhiên, trước thay đổi này, biểu mẫu **Đổi mục tiêu** luôn tạo lại kế hoạch từ hôm nay với `completed: {}`. Người học chỉ đổi ngày thi cũng phải đi qua thao tác thay toàn bộ các dấu hoàn thành.

Nâng cấp thêm một thao tác riêng **Đổi ngày thi** trên thẻ tóm tắt lộ trình. Người học xem trước số ngày/nhiệm vụ rồi lưu. **Đổi mục tiêu** vẫn dành cho tạo lại kế hoạch khi đổi cấp hoặc quỹ thời gian, có thông báo về việc thay các dấu cũ như trước.

## Cách hoạt động

- Ngày thi mới phải từ ngày mai, sau ngày bắt đầu và không quá 366 ngày tính từ ngày bắt đầu gốc. Khi lưu, kiểm tra lại ngày hiện tại để không chấp nhận ngày đã qua nếu biểu mẫu mở qua nửa đêm.
- Giữ `createdAt`, ngày bắt đầu, cấp, phút/ngày, dạng ưu tiên, toàn bộ `completed` và phiên học bù. Chỉ thay `examDate`; không tạo lại mã nhiệm vụ hoặc lịch sử học.
- Kéo dài nối thêm ngày ở cuối lịch. Các ngày cũ giữ nguyên ngày, bài, thời lượng và mã nhiệm vụ. Rút ngắn ẩn các ngày sau hạn mới; dấu đã lưu của những ngày đó vẫn còn để khôi phục khi kéo dài lại.
- Không dồn nhiệm vụ còn thiếu vào ngày mới hoặc thay độ khó. Với kế hoạch đã qua ngày thi, gia hạn vẫn dùng ngày bắt đầu cũ; các ngày trong khoảng vừa qua sẽ xuất hiện trong lịch và có thể tạo thêm nhiệm vụ học bù. Biểu mẫu nêu rõ điều này trước khi lưu.
- Kế hoạch đã hết khoảng 366 ngày không thể tiếp tục gia hạn. Người học có thể tạo kế hoạch mới qua Đổi mục tiêu; lịch sử bài làm/kết quả thi vẫn theo cơ chế lưu hiện có.
- Tệp .ics đã nhập ở ứng dụng lịch không tự đổi. Cần xóa lịch cũ và xuất lại sau khi lưu ngày thi mới.

## Bảo toàn dữ liệu và đồng bộ

Khi lưu, đọc lại đĩa để lấy tiến độ mới nhất, kể cả khi sự kiện `storage` từ tab khác chưa tới. Nếu chỉ dấu hoàn thành hoặc phiên học bù thay đổi, giữ các thay đổi mới đó. Nếu ngày thi, ngày bắt đầu, cấp, phút/ngày, dạng ưu tiên hoặc mốc tạo kế hoạch đã đổi, báo xung đột và yêu cầu đóng/mở lại biểu mẫu; không ghi đè bằng bản cũ. Bản ghi bị xóa hoặc JSON không hợp lệ cũng không được ghi đè từ cache.

Khi lần ghi trước bị chặn, bản trong bộ nhớ là nguồn mới nhất; đổi ngày vẫn dùng bản đó và báo chưa lưu được. Nếu bản hiện tại từng lưu thành công nhưng không thể đọc lại đĩa, báo lỗi và không đoán dữ liệu từ cache để ghi đè. Không có cam kết giữ dữ liệu sau tải lại khi trình duyệt chặn lưu trữ.

Các trạng thái nhập/chọn ngày được tách theo chương trình và tài khoản; đổi phạm vi sẽ đóng biểu mẫu cũ. Không thêm bảng hay trường đồng bộ. Giới hạn kiểm tra xung đột là dữ liệu **đã có trên thiết bị hiện tại**: thay đổi cloud chưa được tải về vẫn chịu quy tắc xung đột toàn bản ghi hiện có, không phải khóa giao dịch đa thiết bị. Xem [đăng nhập và đồng bộ](09-dang-nhap-va-dong-bo.md).

## Giao diện và kiểm chứng

Dùng skill design-taste-frontend: Editorial greeting, seed `1121134432`, giữ màu Topikly, Nunito/Pretendard và khung trang hiện tại, không redraw. Câu hỏi chính là “Đổi ngày thi sẽ thêm/bớt bao nhiêu ngày học, và tiến độ nào được giữ?”. Một ô ngày, hai số tính từ lộ trình thật và thao tác lưu/hủy tạo thành phần chỉnh sửa. Không thêm số liệu minh họa hoặc nội dung giả.

Kiểm thử bao phủ nối/rút ngắn lịch và khôi phục dấu ngoài khoảng hiển thị, kế hoạch cũ không có mốc tạo, giới hạn 366 ngày, ngày lỗi/quá khứ, so khớp cấu hình, tiến độ tab khác, xung đột ngày thi, JSON hỏng, lưu trữ bị chặn, hủy, focus và đổi tài khoản khi đang mở biểu mẫu.

Kiểm tra giao diện production tại 1440, 768 và 390 px: không tràn ngang, không lỗi console, inspector không có FAIL. Hai WARN ở desktop là khoảng trống canvas và các khối dưới màn hình đầu; giữ khung nội dung căn giữa hiện có, biểu mẫu chỉnh sửa nằm trước phần học bù và nhiệm vụ, không thu nhỏ chữ để ép toàn bộ trang vào một màn hình.

Kiểm tra thao tác trên trình duyệt: kéo dài, rút ngắn rồi kéo dài lại, hủy, tải lại và xung đột do tab khác đổi ngày đều đạt. Ngày bắt đầu, mốc tạo, dấu hoàn thành và phiên học bù giữ nguyên. Bộ E2E lộ trình hiện có cũng đạt cả 6 ca trên desktop/mobile. 15 kiểm thử mới đạt; kiểm tra định dạng đạt, ESLint không lỗi (còn một cảnh báo trong tệp smoke cũ ở thư mục output bị Git bỏ qua).

Bộ Vitest cuối cùng đạt 1.103 kiểm thử trong 88 tệp, gồm 15 kiểm thử mới cho thay đổi này.

Bản build cuối thành công, TypeScript đạt và tạo đủ 328 trang. Kiểm tra chunk production xác nhận có cả chốt chặn khi không đọc được bản lộ trình mới nhất.

Môi trường build vẫn báo thiếu `NEXT_PUBLIC_SITE_URL` và cảnh báo bảo mật từ phiên bản Next.js hiện tại. Lần build đầu dừng ở security nudge sau khi biên dịch; chạy lại theo cơ chế hiện có, không sửa dependency hoặc tắt kiểm tra. Nâng cấp dependency bảo mật cần được xử lý ở một thay đổi riêng.
