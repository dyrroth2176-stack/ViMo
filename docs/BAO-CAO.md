# Báo cáo xây dựng ứng dụng ViMo

Ngày lập: 20/12/2026.

## 1. Kết quả

| Hạng mục | Kết quả |
|---|---|
| Ứng dụng | PWA chạy trên điện thoại và máy tính, cài lên màn hình chính, dùng ngoại tuyến |
| Địa chỉ | https://dyrroth2176-stack.github.io/ViMo/ |
| Mã nguồn | https://github.com/dyrroth2176-stack/ViMo |
| Kho kiến thức | 7 chương · 131 khái niệm · 49 bài tập · 21 điểm đính chính |
| Nguồn | 130/131 khái niệm đã đối chiếu với slide/bài ghi, có vị trí trang hoặc số slide; 1 khái niệm đánh dấu "mở rộng" (lạm phát cầu kéo) |
| Gia sư AI | RAG trên đồ thị tri thức, Claude API, streaming, kiểm chứng liên kết, chấm tự luận theo thang điểm |
| Triển khai | GitHub Actions: kiểm tra → biên dịch → GitHub Pages mỗi khi push lên `main` |

## 2. Các bước đã thực hiện

1. **Đọc tài liệu:** trích văn bản 18 tệp PDF và 3 tệp PPTX (slide UEB/Mankiw, bài ghi C1–C7, tóm tắt giáo trình KTQD, sách bài tập Nguyễn Văn Công, tài liệu ôn thi FTU). Xác định cấu trúc 7 chương theo bài ghi và slide.
2. **Đối chiếu, sửa lỗi:** phát hiện 21 điểm sai trong bài ghi (công thức đảo ngược, phép tính sai, kết luận ngược, dịch chuyển với vận động dọc đường), 2 lỗi đánh máy trong slide, 11 điểm chưa phù hợp trong bản thiết kế GPT. Xem `docs/DINH-CHINH.md`.
3. **Quy chuẩn:** thứ tự ưu tiên nguồn P0–P3, định dạng khái niệm, bảng thuật ngữ thống nhất, quy tắc văn phong học thuật. Xem `docs/QUY-CHUAN.md`.
4. **Kho kiến thức:** mỗi khái niệm có định nghĩa sát slide, phần "hiểu nhanh", từ khóa bắt buộc khi thi, công thức, ví dụ có lời giải, quan hệ có phân loại, nguồn. Vị trí trang được dò tự động trên văn bản trích từ tài liệu gốc.
5. **UI/UX:** thiết kế ưu tiên điện thoại, tham khảo Wikipedia (xem nhanh liên kết), Anki (lặp lại ngắt quãng), Duolingo (phản hồi tức thì, chuỗi ngày học), ứng dụng đọc sách (phông có chân, chế độ tối). Xem `docs/UI-UX.md`.
6. **API:** so sánh ba phương án; chọn người dùng tự nhập key (phù hợp trang tĩnh, repo công khai). Xem `docs/API.md`.
7. **Xây dựng:** HTML/CSS/JS thuần, không bước build phía giao diện; script Node kiểm tra và biên dịch kho kiến thức.
8. **Kiểm thử trên trình duyệt** (khung điện thoại 375 × 812, sáng và tối): trang chủ, chương, khái niệm, xem nhanh liên kết, tra cứu không dấu, làm bài trắc nghiệm, đính chính, gia sư (giao diện khi chưa có key), cài đặt; service worker cài đặt và lưu đệm 14 tệp; SDK Claude tải được trong trình duyệt. Sửa lỗi hiển thị dấu tiếng Việt do phông Georgia.

**Triển khai thật:** GitHub Actions chạy đạt (kiểm tra → biên dịch → triển khai); trang https://dyrroth2176-stack.github.io/ViMo/ mở được, hiển thị đúng dữ liệu, không lỗi giao diện.

## 3. Chưa kiểm chứng

- **Gia sư AI chưa được gọi thật** vì cần API key của người dùng. Thư viện tải được và cấu hình yêu cầu đúng theo tài liệu, nhưng câu trả lời thực tế cần thử sau khi nhập key.
- Chưa thử cài đặt trên điện thoại thật (Android, iPhone).
- Trên bản triển khai, trình duyệt kiểm thử tích hợp không đăng ký được service worker (lỗi khi tải script, dù tệp `sw.js` trả về mã 200); trên máy chủ cục bộ thì đăng ký thành công. Nhiều khả năng do giới hạn của trình duyệt kiểm thử, nhưng **cần xác nhận trên điện thoại thật**: mở ứng dụng một lần, tắt mạng, mở lại. Nếu không có service worker, ứng dụng vẫn chạy nhưng không dùng được ngoại tuyến.
- Nội dung ở trạng thái "đã đối chiếu", **chưa được người học duyệt**. Số trang là vị trí thuật ngữ xuất hiện, có thể rộng hơn đoạn trình bày chính.

## 4. Thông tin nhiễu đã loại

Dấu nhận diện Studocu kèm email cá nhân trên hai tệp PDF; lỗi nhận dạng chữ của sách bài tập; lời giải do ChatGPT tạo trong bài ghi; ví dụ không có nguồn; hai tệp slide trùng nhau. Không tệp gốc nào được đưa lên GitHub (`.gitignore` chặn `*.pdf`, `*.pptx`).

## 5. Việc tiếp theo

Xem `docs/KE-HOACH.md`: duyệt nội dung, xác nhận 5 điểm với giảng viên, đồ thị tương tác, chế độ thi thử.
