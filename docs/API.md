# Nghiên cứu tích hợp API cho gia sư AI

## Yêu cầu

- Ứng dụng tĩnh trên GitHub Pages, không có máy chủ riêng.
- Repo công khai, nên **không được** chứa API key.
- Câu trả lời phải bám kho kiến thức, có liên kết tới khái niệm và có thể kiểm chứng.

## Các phương án

| Phương án | Cách làm | Ưu điểm | Nhược điểm | Phù hợp khi |
|---|---|---|---|---|
| **A. Mỗi người tự nhập key (BYOK) – đang dùng** | Trình duyệt gọi thẳng Claude API bằng SDK chính thức, key lưu trong `localStorage` | Không cần máy chủ, không tốn phí hạ tầng, triển khai ngay | Key nằm trên thiết bị; mỗi người dùng phải có tài khoản API | Một người hoặc nhóm nhỏ tự học |
| B. Máy chủ trung gian (proxy) | Cloudflare Worker / Vercel Function giữ key ở biến môi trường, ứng dụng gọi qua proxy | Người dùng không cần key; kiểm soát hạn mức, ghi nhật ký | Phải viết và vận hành proxy; cần xác thực người dùng để tránh bị lạm dụng | Chia sẻ cho cả lớp |
| C. Nền tảng có sẵn (Claude Projects, NotebookLM) | Tải tài liệu lên nền tảng | Không cần lập trình | Không gắn với tiến độ, bài tập, đồ thị tri thức trong ứng dụng | Dùng song song, không thay thế |

**Lựa chọn hiện tại: A, với hai nhà cung cấp** chọn trong Cá nhân → Cài đặt:

| Nhà cung cấp | Model mặc định | Lấy key | Chi phí |
|---|---|---|---|
| **Gemini (Google)** | `gemini-3.5-flash-lite` (có thể đổi; nút *Kiểm tra key* liệt kê các model key được dùng) | https://aistudio.google.com/apikey | Có gói miễn phí, giới hạn số lượt mỗi phút/ngày. Nội dung gửi qua gói miễn phí có thể được Google dùng để cải thiện sản phẩm |
| **Claude (Anthropic)** | `claude-opus-5-5` | https://platform.claude.com/settings/keys | Trả theo lượng dùng |

Gemini được gọi bằng REST (`streamGenerateContent?alt=sse`, header `x-goog-api-key`), không cần thư viện. Hai nhà cung cấp dùng chung bước truy xuất, chỉ dẫn hệ thống và kiểm chứng liên kết. Kiến trúc cho phép chuyển sang B bằng cách thay hàm khởi tạo client trong `js/tutor.js` (trỏ `baseURL` tới proxy, bỏ key ở client).

## Chi tiết triển khai (phương án A)

- **Thư viện:** `@anthropic-ai/sdk` (SDK chính thức), tải qua esm.sh khi cần; tùy chọn `dangerouslyAllowBrowser: true` cho phép gọi từ trình duyệt.
- **Model:** mặc định `claude-opus-5-5`; người dùng có thể chọn `claude-sonnet-5-5` hoặc `claude-haiku-5-5` trong Cài đặt.
- **Streaming:** chữ hiện dần (`client.beta.messages.stream`).
- **Mức suy luận:** `output_config.effort = "medium"`.
- **Bộ nhớ đệm prompt:** `cache_control: { type: "ephemeral" }` để chỉ dẫn hệ thống và lịch sử hội thoại được tính phí thấp ở các lượt sau.
- **Dự phòng khi bị từ chối:** với Opus 5.5 và Sonnet 5.5, bật `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`). Khi model chính từ chối một yêu cầu, API chạy lại trên model dự phòng trong cùng lời gọi.
- **Lịch sử hội thoại:** các khối nội dung của câu trả lời được lưu và gửi lại nguyên vẹn ở lượt sau (yêu cầu của các model thế hệ mới).
- **Truy xuất:** xem `docs/KIEN-TRUC.md` → RAG trên đồ thị tri thức.
- **Kiểm chứng:** liên kết `[[id]]` trong câu trả lời được đối chiếu với kho; id lạ bị đánh dấu.
- **Lỗi thường gặp** được dịch sang tiếng Việt: key sai (401), hết credit, vượt giới hạn tần suất (429), quá tải (529), mất mạng.

## Bảo mật và chi phí

- Key chỉ lưu trên thiết bị, chỉ gửi tới `api.anthropic.com`. Service worker không chặn hay lưu đệm lời gọi API.
- Không dùng chung thiết bị đang lưu key. Có nút xóa key trong Cài đặt.
- Đặt **hạn mức chi tiêu** trong Claude Console. Bảng giá tham khảo (USD trên 1 triệu token đầu vào / đầu ra): Opus 5.5 là 4 / 20; Sonnet 5.5 là 2 / 10; Haiku 5.5 là 0,10 / 0,50. Một câu hỏi thông thường kèm ngữ cảnh khoảng 3–6 nghìn token đầu vào.
- Tài khoản API (Claude Console) tách biệt với gói claude.ai.

## Hướng mở rộng

1. Proxy (phương án B) có đăng nhập đơn giản, khi muốn chia sẻ cho lớp.
2. Gia sư tự sinh câu hỏi luyện tập theo khái niệm người học hay sai.
3. Kiểm chứng sâu hơn: so khớp số liệu, công thức trong câu trả lời với kho kiến thức.
