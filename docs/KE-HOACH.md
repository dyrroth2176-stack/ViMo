# Kế hoạch phát triển

## Giai đoạn 1 – Nền móng (đã hoàn thành)

- [x] Đọc và đối chiếu toàn bộ tài liệu môn học; xác định 7 chương.
- [x] Quy chuẩn kho kiến thức, thuật ngữ, văn phong (`docs/QUY-CHUAN.md`).
- [x] Kho kiến thức: 131 khái niệm, quan hệ có phân loại, nguồn kèm vị trí trang/slide, 21 điểm đính chính.
- [x] 49 bài tập: trắc nghiệm, đúng/sai, bài tính, tự luận có thang điểm.
- [x] Script build kiểm tra liên kết, nguồn, đáp án; tự tăng phiên bản.
- [x] PWA: học, tra cứu kiểu Wikipedia, ôn luyện, thẻ ghi nhớ, gia sư AI, sao lưu tiến độ.
- [x] Triển khai tự động lên GitHub Pages.

## Giai đoạn 2 – Duyệt nội dung (người học thực hiện, 1–2 tuần)

| Việc | Cách làm | Kết quả |
|---|---|---|
| Duyệt từng khái niệm | Đọc khái niệm trên ứng dụng, mở trang slide được trích dẫn, đối chiếu theo danh sách ở `QUY-CHUAN.md` §6 | Đổi `status: checked` → `approved` |
| Xác nhận 5 điểm ở `DINH-CHINH.md` §4 với giảng viên | Hỏi trên lớp | Sửa nội dung nếu cần |
| Bổ sung bài tập từ đề thi các năm | Thêm vào `knowledge/exercises/` | Mỗi chương ≥ 15 câu |
| Sửa lại vở ghi theo danh sách đính chính | — | Vở ghi thống nhất với ứng dụng |

## Giai đoạn 3 – Trực quan hóa (2–3 tuần)

1. Đồ thị tương tác bằng SVG: AD–AS (cú sốc cầu, cung, chính sách), thị trường tiền tệ (MS, MD), đường 45° (sản lượng cân bằng, số nhân), thị trường vốn vay.
2. Bản đồ tri thức theo chương (nút – cạnh), tô màu theo tiến độ.
3. Sơ đồ chuỗi nhân quả cho các cơ chế (chính sách tiền tệ, lấn át, ba hiệu ứng của AD).

## Giai đoạn 4 – Ôn thi (2 tuần)

1. Chế độ thi thử có hẹn giờ, trộn câu theo ma trận đề.
2. Gia sư chấm tự luận theo thang điểm, gợi ý viết lại; lưu lịch sử điểm.
3. Thống kê chủ đề hay sai; đề xuất khái niệm cần ôn (dựa trên quan hệ `requires`).

## Giai đoạn 5 – Mở rộng (tùy nhu cầu)

1. Proxy API (Cloudflare Worker) để chia sẻ cho bạn cùng lớp mà không cần key riêng.
2. Đồng bộ tiến độ giữa các thiết bị.
3. Tái sử dụng kiến trúc cho môn khác (chỉ thay `knowledge/`).

## Chỉ số theo dõi

- Số khái niệm `approved` / tổng số.
- Số bài tập mỗi chương; tỷ lệ đúng trung bình.
- Số ngày học liên tiếp; số thẻ ghi nhớ ở hộp ≥ 3 (đã nhớ ổn định).
