# ViMo – Ứng dụng học Kinh tế học vĩ mô

Ứng dụng học tập chạy trên điện thoại (PWA), kết hợp ba lớp:

| Lớp | Chức năng |
|---|---|
| **Giáo trình tương tác** | 7 chương theo bài giảng, mỗi chương có lộ trình khái niệm và mục tiêu học tập |
| **Từ điển liên kết kiểu Wikipedia** | 131 khái niệm, liên kết hai chiều, xem nhanh khi chạm vào thuật ngữ, đường đi khám phá |
| **Ôn luyện** | 49 bài tập (trắc nghiệm, đúng/sai, bài tính, tự luận có thang điểm), thẻ ghi nhớ lặp lại ngắt quãng |
| **Gia sư AI** | Hỏi đáp dựa trên kho kiến thức (RAG), dẫn liên kết tới khái niệm, chấm bài tự luận |

Phần học, tra cứu và ôn luyện **không cần mạng** sau lần mở đầu tiên. Gia sư AI cần mạng và API key của bạn.

## Dùng trên điện thoại

1. Mở địa chỉ GitHub Pages của repo (Settings → Pages hiển thị đường dẫn), ví dụ `https://<tên-tài-khoản>.github.io/ViMo/`.
2. **Android (Chrome):** menu ⋮ → *Cài đặt ứng dụng*. **iPhone (Safari):** nút Chia sẻ → *Thêm vào MH chính*.
3. Muốn dùng gia sư AI: vào **Cá nhân → Cài đặt**, chọn nhà cung cấp và nhập key. Key chỉ lưu trên thiết bị.
   - **Gemini (miễn phí):** tạo key tại [Google AI Studio](https://aistudio.google.com/apikey); model mặc định `gemini-3.5-flash-lite`.
   - **Claude:** tạo key tại [Claude Console](https://platform.claude.com/settings/keys); nên đặt hạn mức chi tiêu.

## Cấu trúc thư mục

```
ViMo/
├── index.html, manifest.webmanifest, sw.js   ← vỏ ứng dụng PWA
├── css/app.css                               ← giao diện
├── js/
│   ├── app.js      ← điều hướng và các màn hình
│   ├── md.js       ← chuyển Markdown → HTML (dùng chung build và trình duyệt)
│   ├── search.js   ← tìm kiếm BM25 không phân biệt dấu
│   ├── store.js    ← tiến độ, thẻ ghi nhớ, cài đặt (lưu trên thiết bị)
│   └── tutor.js    ← gia sư AI: truy xuất + gọi Claude API
├── knowledge/                                ← KHO KIẾN THỨC (sửa ở đây)
│   ├── chapters.md        ← 7 chương: mục tiêu, lộ trình khái niệm
│   ├── concepts/c1..c7.md ← khái niệm, mỗi khối --- là một khái niệm
│   ├── exercises/*.md     ← bài tập
│   └── sources.json       ← danh mục nguồn và mức ưu tiên
├── prompts/tutor.md      ← chỉ dẫn hệ thống cho gia sư AI
├── data/kb.json          ← dữ liệu biên dịch (tự sinh, không sửa tay)
├── tools/build.mjs       ← biên dịch + kiểm tra kho kiến thức
├── tools/make-icons.mjs  ← tạo icon
├── docs/                 ← tài liệu dự án
└── .github/workflows/deploy.yml ← kiểm tra và triển khai tự động
```

## Quy trình cập nhật

```powershell
node tools/build.mjs
```

```powershell
python -m http.server 8000
```

Mở `http://localhost:8000` để xem thử, sau đó:

```powershell
git add .
```

```powershell
git commit -m "Mô tả thay đổi"
```

```powershell
git push
```

GitHub Actions tự chạy kiểm tra; nếu đạt thì triển khai lên GitHub Pages. Điện thoại hiện thông báo **"Đã có phiên bản mới"** khi mở ứng dụng; bấm *Cập nhật*. Phiên bản service worker được tự động tăng theo nội dung, không cần sửa tay.

Chỉ sửa nội dung? Có thể sửa trực tiếp file `knowledge/*.md` trên giao diện web của GitHub (kể cả trên điện thoại); Actions sẽ biên dịch và triển khai.

## Tài liệu

| Tệp | Nội dung |
|---|---|
| [docs/QUY-CHUAN.md](docs/QUY-CHUAN.md) | Quy chuẩn kho kiến thức, thuật ngữ, văn phong |
| [docs/KIEN-TRUC.md](docs/KIEN-TRUC.md) | Kiến trúc, luồng dữ liệu, chỗ cần sửa khi có lỗi |
| [docs/UI-UX.md](docs/UI-UX.md) | Định hướng thiết kế và các mẫu tham khảo |
| [docs/API.md](docs/API.md) | Nghiên cứu phương án tích hợp API |
| [docs/DINH-CHINH.md](docs/DINH-CHINH.md) | Lỗi trong bài ghi, lỗi của bản thiết kế trước, thông tin nhiễu |
| [docs/KE-HOACH.md](docs/KE-HOACH.md) | Kế hoạch phát triển |
| [docs/BAO-CAO.md](docs/BAO-CAO.md) | Báo cáo kết quả |

## Bản quyền nội dung

Tài liệu gốc (slide, bài ghi, giáo trình, sách bài tập) **không** nằm trong repo. Kho kiến thức được diễn đạt lại, ghi rõ nguồn và vị trí tham chiếu để phục vụ việc học cá nhân.
