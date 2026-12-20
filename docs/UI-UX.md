# Định hướng UI/UX

## Người dùng và bối cảnh

Sinh viên học học phần Kinh tế vĩ mô, học chủ yếu trên điện thoại, trong những khoảng thời gian ngắn (trên xe buýt, giữa giờ). Theo bản thiết kế trước, người dùng mục tiêu là sinh viên ngành Luật: mạnh về lập luận và ngôn ngữ, ngại công thức và đồ thị.

**Hệ quả thiết kế:** mỗi màn hình phục vụ một việc; chữ đọc thoải mái; mọi thao tác chính nằm trong tầm ngón cái; học được khi không có mạng.

## Mẫu tham khảo

| Sản phẩm | Học hỏi điều gì | Áp dụng trong ViMo |
|---|---|---|
| **Wikipedia (bản di động)** | Liên kết dày đặc; xem trước trang khi chạm liên kết; mục "Liên kết đến đây" | Liên kết wiki trong bài đọc mở **bảng xem nhanh** thay vì rời trang; mục "Được nhắc đến trong"; đường đi khám phá |
| **Anki** | Lặp lại ngắt quãng; tự đánh giá "nhớ/chưa nhớ" | Thẻ ghi nhớ theo hộp Leitner 0-1-3-7-14-30 ngày |
| **Duolingo** | Bài ngắn; phản hồi ngay; chuỗi ngày học | Phản hồi đúng/sai tức thì kèm lời giải; chuỗi ngày học trên trang chủ |
| **Brilliant** | Học bằng giải quyết vấn đề; giải thích từng bước | Bài tính có lời giải từng bước; tự luận có thang điểm |
| **Notion / Obsidian** | Ghi chú dạng văn bản thuần, liên kết `[[ ]]` | Kho kiến thức là Markdown, sửa được trên GitHub kể cả bằng điện thoại |
| **Ứng dụng đọc sách (Kindle, Apple Books)** | Phông chữ có chân, khoảng dòng rộng, chế độ tối | Phần đọc dùng phông có chân, dòng 1,7; chỉnh cỡ chữ; sáng/tối |

## Nguyên tắc thị giác

- **Nền giấy, chữ mực, một màu nhấn** (xanh dương đậm `#0f4c5c`). Không dùng gradient, không dùng hình trang trí.
- **Hai họ phông:** phông có chân cho nội dung học (định nghĩa, bài đọc, câu hỏi), phông không chân cho giao diện. Chọn phông có đủ dấu tiếng Việt (Noto Serif, Cambria, Times New Roman); **tránh Georgia** vì hiển thị sai dấu chồng (ví dụ "số" bị tách dấu).
- **Màu mang nghĩa:** đỏ = đính chính, xanh lá = đúng / đã hiểu, vàng = lưu ý, xanh nhấn = mẹo thi.
- **Hộp định nghĩa** viền trái đậm, chữ có chân, nổi bật nhất trang; "Hiểu nhanh" nền nhạt ngay bên dưới.
- Công thức trong khối riêng, cuộn ngang được, không xuống dòng giữa biểu thức.
- Nút cao tối thiểu 44 px; vùng chạm cách nhau tối thiểu 8 px.

## Cấu trúc điều hướng

Thanh dưới cố định 5 mục:

| Mục | Nội dung |
|---|---|
| **Học** | Học tiếp (khái niệm kế tiếp chưa hiểu), thẻ đến hạn, lộ trình 7 chương có thanh tiến độ |
| **Tra cứu** | Tìm không phân biệt dấu; khi chưa gõ: danh mục A–Z |
| **Ôn luyện** | Thẻ ghi nhớ, làm lại câu sai, đề tổng hợp 15 câu, luyện theo chương |
| **Gia sư** | Trò chuyện; câu hỏi gợi ý theo khái niệm đang xem; danh sách cuộc trò chuyện |
| **Cá nhân** | Thống kê, tiến độ, cài đặt, sao lưu, đính chính, nguồn |

## Trang khái niệm (màn hình quan trọng nhất)

Thứ tự từ trên xuống: đường đi khám phá → chương → **tiêu đề + ký hiệu** → tên khác → trạng thái → **Định nghĩa** → Hiểu nhanh → Từ khóa cần có khi trình bày → nội dung → Liên kết kiến thức (theo loại quan hệ) → Bài tập liên quan → Nguồn → thanh hành động dính đáy (*Đánh dấu đã hiểu*, *Hỏi gia sư*) → khái niệm trước/sau.

## Hướng phát triển giao diện

1. **Đồ thị kinh tế tương tác** (AD–AS, thị trường tiền tệ, đường 45°): kéo thanh trượt MPC, G, MS và xem đường dịch chuyển. Vẽ bằng SVG thuần, không cần thư viện.
2. **Bản đồ tri thức** toàn màn hình theo chương (đồ thị nút – cạnh), chạm nút để mở khái niệm.
3. **Chế độ thi thử** có hẹn giờ, chấm tự luận bằng gia sư theo thang điểm.
4. **Đánh dấu và ghi chú cá nhân** ngay trên đoạn văn.
