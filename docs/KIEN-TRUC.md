# Kiến trúc

## Nguyên tắc

1. **Tĩnh hoàn toàn.** Không có máy chủ riêng; GitHub Pages chỉ phục vụ tệp tĩnh. Mọi xử lý diễn ra trên điện thoại.
2. **Nội dung tách khỏi mã.** Người học sửa kiến thức trong `knowledge/*.md`, không cần đụng tới JavaScript.
3. **Kiểm tra trước khi phát hành.** Script build từ chối biên dịch nếu có liên kết hỏng, id trùng, thiếu nguồn, đáp án sai định dạng.
4. **Ngoại tuyến là mặc định.** Chỉ gia sư AI cần mạng.

## Sơ đồ

```
knowledge/*.md ──► tools/build.mjs ──► data/kb.json ──► trình duyệt (js/app.js)
   (nội dung)        (kiểm tra +          (dữ liệu)          ├─ Học, Tra cứu (search.js)
                      biên dịch,                             ├─ Ôn luyện, thẻ ghi nhớ (store.js)
                      tự tăng VERSION                        └─ Gia sư AI (tutor.js)
                      trong sw.js)                                 │ truy xuất BM25 + đồ thị
                                                                   ▼
                                                            Claude API (api.anthropic.com)
```

## Thành phần

| Thành phần | Tệp | Trách nhiệm |
|---|---|---|
| Kho kiến thức | `knowledge/` | Chương, khái niệm, quan hệ, bài tập, nguồn |
| Biên dịch | `tools/build.mjs` | Đọc Markdown + front matter, kiểm tra, sinh liên kết ngược, xuất `data/kb.json`, đóng dấu phiên bản |
| Hiển thị | `js/md.js` | Markdown → HTML, hộp chú thích, công thức, liên kết wiki |
| Tìm kiếm | `js/search.js` | BM25, bỏ dấu tiếng Việt, ghép đôi âm tiết để bắt cụm từ |
| Lưu trữ | `js/store.js` | Tiến độ, kết quả bài tập, thẻ (Leitner 0-1-3-7-14-30 ngày), hội thoại, cài đặt |
| Gia sư | `js/tutor.js`, `prompts/tutor.md` | Truy xuất ngữ cảnh, gọi API (streaming), kiểm chứng liên kết trong câu trả lời |
| Ngoại tuyến, cập nhật | `sw.js` | Lưu đệm theo phiên bản; báo có bản mới |
| Triển khai | `.github/workflows/deploy.yml` | Kiểm tra → biên dịch → GitHub Pages |

## RAG trên đồ thị tri thức

1. Tìm 5 khái niệm khớp nhất theo BM25 (tiêu đề nặng ×4, tên khác ×3, từ khóa ×2.5, nội dung ×1).
2. Nếu người học hỏi từ trang khái niệm, khái niệm đó luôn đứng đầu.
3. Thêm tối đa 3 khái niệm `requires` và `contrasts` của mục đứng đầu (kiến thức tiền đề và dễ nhầm).
4. Gửi kèm trạng thái và nguồn của từng mục; chỉ dẫn hệ thống yêu cầu dẫn `[[id]]`.
5. **Kiểm chứng đầu ra:** liên kết tới id không tồn tại được đánh dấu đỏ và cảnh báo dưới câu trả lời.

## Khi có lỗi, sửa ở đâu

| Hiện tượng | Nơi kiểm tra |
|---|---|
| Định nghĩa, công thức, ví dụ sai | `knowledge/concepts/cN.md` (tìm theo `id:`) |
| Thiếu hoặc sai liên kết giữa khái niệm | Trường quan hệ trong front matter; `[[…]]` trong nội dung |
| Thứ tự bài học trong chương | `knowledge/chapters.md` → `lessons` |
| Đáp án bài tập sai | `knowledge/exercises/*.md` |
| Gia sư tìm nhầm khái niệm | Thêm `aliases`, `keywords`; trọng số trong `js/search.js` |
| Gia sư trả lời lan man, sai văn phong | `prompts/tutor.md` |
| Lỗi giao diện điện thoại | `css/app.css` |
| Không chạy ngoại tuyến, không nhận bản mới | `sw.js`; kiểm tra build đã chạy (VERSION thay đổi) |
| Mất tiến độ | `js/store.js`; dùng Sao lưu / Khôi phục trong Cá nhân |
| Không triển khai được | Tab Actions trên GitHub; `.github/workflows/deploy.yml` |
