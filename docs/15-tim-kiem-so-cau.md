# Tìm kiếm và xem thêm trong sổ câu

## Vấn đề và thay đổi

Sổ câu trước đây chỉ hiển thị 20 mục đầu của hàng đợi. Các bộ lọc kỹ năng/dạng chưa đủ để tìm một mã câu cụ thể hay câu sai trong một đề cũ. Bổ sung ô **Tìm trong sổ câu**, nút **Xóa bộ lọc** và **Xem thêm** từng 20 câu, giữ nguyên thứ tự ưu tiên ôn.

Tìm theo mã câu, mã dạng, tên dạng và nhãn kỹ năng. Riêng mục **Sai trong đề thi** còn tìm được tên đề và số câu, ví dụ `mini doc cau 12`. Các từ cách nhau bởi khoảng trắng phải cùng xuất hiện trong metadata của một mục, không phân biệt hoa/thường, hỗ trợ tiếng Việt không dấu và Unicode tổ hợp. Ký tự đặc biệt được so sánh như chữ, không chạy biểu thức chính quy từ truy vấn. Chưa tìm trong đoạn văn, câu hỏi, đáp án hay lời giải.

## Hành vi phiên ôn

- Tìm trong mục đang chọn, kết hợp với bộ lọc kỹ năng và dạng. Số câu đến hạn/chưa đến hạn cùng áp dụng truy vấn; không đưa câu chưa đến hạn vào phiên ôn theo lịch.
- Nút Ôn lấy 5 hoặc 10 câu đầu **trong danh sách phù hợp**, không phải hàng đợi trước khi tìm. Xem thêm chỉ mở rộng danh sách hiển thị, không đổi thứ tự hoặc tự chọn câu ở trang sau.
- Đổi truy vấn, kỹ năng, dạng hoặc mục ôn trả về 20 mục đầu. Xóa bộ lọc bỏ cả truy vấn/kỹ năng/dạng, giữ mục ôn và số câu mỗi phiên, trả focus về ô tìm.
- Trong lúc tải phiên, khóa tìm kiếm và các bộ lọc để không gửi lẫn truy vấn. Quay về sổ câu vẫn giữ truy vấn trong phạm vi hiện tại; đổi chương trình/tài khoản sẽ đặt lại.
- Không khớp hiển thị thông báo rõ và vô hiệu hóa nút bắt đầu. Không thay lịch ôn, lịch sử, dấu đánh dấu, API hay schema Supabase. Truy vấn không được ghi vào kho đồng bộ.

## Thiết kế

Áp dụng design-taste-frontend: Editorial greeting, seed `73411565`, không redraw, giữ bộ màu Topikly, Nunito/Pretendard và khung điều hướng hiện có. Câu hỏi chính: “Tìm lại câu nào để ôn tiếp?”. Dấu nhận diện là mã R/L, nhãn Nghe/Đọc và danh sách từ tiến độ thật, không thêm số liệu minh họa vào sản phẩm. Ô tìm và nút xóa chung một hàng co giãn; số kết quả thông báo qua `role=status`, các điều khiển có vùng chạm tối thiểu 44 px.

## Kiểm chứng

Kiểm thử hàm tìm với nhiều từ, không dấu, chữ hoa, metadata đề, Unicode tiếng Việt/Hangul và ký tự đặc biệt; kiểm thử giao diện với hàng đợi đến hạn/chưa đến hạn, câu sai/đánh dấu/đề thi, tham số thực gửi vào phiên ôn, xóa bộ lọc/focus, đổi tài khoản và danh sách trên 20 mục.

Kết quả: 24 kiểm thử trong 4 tệp liên quan đạt (9 kiểm thử mới), TypeScript/ESLint/Prettier cho mã thay đổi đạt. Build production thành công và tạo đủ 328 trang. Lần đầu dừng ở security nudge; lần chạy lại đạt nhưng vẫn báo cảnh báo bảo mật từ phiên bản Next.js hiện tại và thiếu `NEXT_PUBLIC_SITE_URL`, chưa xử lý dependency trong thay đổi này.

Playwright CLI trên production xác nhận tìm `bieu do` ra câu R10, tìm mã hoa qua ba mục ôn, API chỉ nhận `r10-0001` khi mở phiên đã lọc, quay lại giữ truy vấn, xóa trả focus và không khớp khóa nút Ôn. Ở 390 px không tràn ngang. Inspector và xem ảnh trực tiếp tại 1440/768/390 px: 0 FAIL, 1 WARN unused-canvas ở desktop; giữ cột đọc căn giữa hiện có để dòng văn bản không quá dài. Không lỗi console. Bản kiểm tra riêng dùng lịch sử giả lập với 30 mã câu có thật trong nội dung dự án; không đưa fixture vào sản phẩm.

Đánh giá giao diện: số kết quả và nút Ôn dùng chung danh sách đã lọc; các khối chung mép cột, số 0 rõ ràng, điều hướng mobile thu gọn theo khung có sẵn. Ô tìm, hướng dẫn và dòng đầu kết quả đều nhìn thấy ở màn hình mobile đầu tiên. Không có biểu đồ hoặc legend cần thêm; không có dữ liệu minh họa phải thay trong mã sản phẩm.
