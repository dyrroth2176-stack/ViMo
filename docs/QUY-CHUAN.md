# Quy chuẩn kho kiến thức

Kho kiến thức là nền móng của ứng dụng. Giao diện, gia sư AI, bài tập đều đọc từ đây. Mọi thay đổi nội dung đều đi qua `knowledge/` và được `tools/build.mjs` kiểm tra.

## 1. Thứ tự ưu tiên nguồn

| Mức | Nguồn | Vai trò |
|---|---|---|
| **P0** | Slide bài giảng (SL-…), bài ghi trên lớp (BG-…) | Chuẩn để trả lời bài thi. Thuật ngữ, ký hiệu theo slide |
| **P1** | Tóm tắt giáo trình KTQD (GT-KTQD), sách bài tập Nguyễn Văn Công (BT-NVC) | Đối chiếu định nghĩa, tham khảo dạng bài |
| **P2** | Tài liệu ôn thi FTU (TK-FTU) | Tham khảo ngoài chương trình |
| **P3** | Nội dung biên soạn bổ sung (BS) | Chỉ để giải thích thêm |

**Khi nguồn mâu thuẫn:** dùng nguồn có mức cao hơn. Riêng bài ghi (BG) là ghi chép cá nhân, có lỗi; khi bài ghi mâu thuẫn với slide, **slide được ưu tiên** và điểm sai được ghi vào hộp `[!DINH-CHINH]`.

## 2. Định dạng một khái niệm

Mỗi tệp `knowledge/concepts/cN.md` chứa nhiều khái niệm. Mỗi khái niệm gồm khối thông tin giữa hai dòng `---`, theo sau là nội dung Markdown.

```markdown
---
id: so-nhan-tien
title: Số nhân tiền
short: mM
aliases: [Số nhân tiền tệ, Money multiplier]
chapter: c4
status: checked
definition: Số nhân tiền là tỷ số giữa cung tiền và cơ sở tiền tệ, …
simple: NHTW bơm thêm 1 đồng tiền cơ sở thì cung tiền tăng thêm mM đồng.
keywords: [MS chia MB, tỷ lệ tiền mặt so với tiền gửi, tỷ lệ dự trữ]
sources:
  - BG-C4 tr. 6, 10-11
  - SL-C4 tr. 20-24
requires: [cung-tien, co-so-tien-te]
applied_in: [nghiep-vu-thi-truong-mo]
---
Nội dung: giải thích, công thức, ví dụ, hộp chú thích…
```

| Trường | Bắt buộc | Quy định |
|---|---|---|
| `id` | Có | Chữ thường, không dấu, nối bằng `-`. Không đổi sau khi đã dùng (liên kết và tiến độ dựa vào id) |
| `title` | Có | Tên chính, **đúng như slide** |
| `short` | Không | Ký hiệu, viết tắt: GDP, MPC, MS… |
| `aliases` | Không | Cách gọi khác đã gặp trong tài liệu (bài ghi, giáo trình khác) |
| `chapter` | Có | `c1` … `c7` |
| `status` | Có | `draft` (chưa đối chiếu) · `checked` (đã đối chiếu nguồn P0, chờ duyệt) · `approved` (người học đã duyệt) · `supplementary` (ngoài bài giảng) |
| `definition` | Có | Định nghĩa diễn đạt sát slide, một đến hai câu |
| `simple` | Nên có | Một câu dễ hiểu, không quá 30 từ |
| `keywords` | Nên có | Cụm từ bắt buộc khi trình bày định nghĩa trong bài thi |
| `sources` | Có (trừ draft) | `MÃ-NGUỒN vị-trí`; mã phải có trong `sources.json` |
| Quan hệ | Không | `requires`, `part_of`, `calculated_by`, `affects`, `contrasts`, `applied_in`, `related`. Chỉ khai báo một chiều; chiều ngược lại do script tự sinh ("Được nhắc đến trong") |

### Trình tự nội dung khuyến nghị

1. Bản chất hoặc bối cảnh (vì sao cần khái niệm này).
2. Công thức (khối ` ```formula `), giải thích từng ký hiệu.
3. Cơ chế: chuỗi nhân quả `A ↑ → B ↓ → …`, **luôn kèm điều kiện** (ngắn hạn/dài hạn, các yếu tố khác không đổi).
4. Ví dụ có số liệu, có lời giải từng bước.
5. Phân biệt với khái niệm dễ nhầm (bảng so sánh).
6. Hộp chú thích khi cần.

### Hộp chú thích

| Cú pháp | Dùng khi |
|---|---|
| `> [!DINH-CHINH]` | Bài ghi sai hoặc chưa chính xác so với slide/giáo trình. Ghi rõ: bài ghi viết gì → đúng là gì |
| `> [!THI]` | Từ khóa, cấu trúc trả lời khi làm bài thi |
| `> [!LUU-Y]` | Điểm dễ nhầm, giới hạn phạm vi |
| `> [!VI-DU]` | Ví dụ minh họa |
| `> [!MO-RONG]` | Nội dung ngoài bài giảng |

### Liên kết

`[[id]]` hoặc `[[id|chữ hiển thị]]`. Script build báo lỗi nếu id không tồn tại.

## 3. Quy chuẩn thuật ngữ

| Dùng | Không dùng (hoặc chỉ ghi ở `aliases`) | Ghi chú |
|---|---|---|
| Tổng sản phẩm quốc nội (GDP) | Tổng sản phẩm trong nước (giáo trình KTQD) | Theo slide UEB |
| Xu hướng tiêu dùng biên (MPC) | Khuynh hướng tiêu dùng cận biên | Slide chương 6 dùng cả hai; chọn tên trong định nghĩa slide |
| Tiết kiệm quốc gia | Tiết kiệm quốc dân | Theo slide chương 3 |
| Lợi suất giảm dần | Lợi nhuận giảm dần | Slide dịch "returns" là "lợi nhuận"; thuật ngữ chuẩn là "lợi suất" |
| Lợi suất không đổi theo quy mô | Lợi nhuận không đổi theo quy mô | Như trên |
| Hiệu ứng đuổi kịp | Hiệu ứng bắt kịp | Cả hai đều gặp; giữ cả hai trong `aliases` |
| Cơ sở tiền tệ (MB) | Tiền mạnh, tiền cơ sở | |
| Luồng vốn ra ròng (NCO) | Đầu tư nước ngoài ròng | |
| Ngân hàng trung ương (NHTW) | NHTƯ | Viết tắt thống nhất NHTW; Việt Nam: Ngân hàng Nhà nước (NHNN) |
| Lạm phát đình trệ | Đình lạm | |
| Giảm phát | Thiểu phát, lạm phát âm | Thiểu phát là lạm phát ở mức thấp, khác giảm phát |

Ký hiệu thống nhất: Y, C, I, G, NX, T, S, Yd, MPC, MPS, MPM, t, m, mt, MS, MD, MB, Cu, D, R, cr, rr, mM, e, ε, P, P\*, Pᵉ, Yn, π.

## 4. Văn phong

- Học thuật, chính xác, ngắn gọn. Câu chủ động, một ý một câu.
- **Không** dùng biểu tượng cảm xúc, tiếng lóng, từ cảm thán, lời khen sáo rỗng, chữ viết hoa để nhấn mạnh.
- Không viết tắt tùy tiện như trong vở ghi ("hgđ", "cp", "tca", "kte"). Viết tắt chỉ sau khi đã nêu tên đầy đủ.
- Số thập phân dùng dấu phẩy (5,5%), hàng nghìn dùng dấu chấm (1.250). Làm tròn hai chữ số thập phân.
- Ví dụ của Mỹ trong slide (BLS, Fed) giữ nguyên, ghi rõ là ví dụ của Mỹ; khi có thể, bổ sung liên hệ Việt Nam ở hộp `[!LUU-Y]`.
- Không đưa ví dụ mang tính chính trị nhạy cảm, không có nguồn.

## 5. Bài tập

```markdown
---
id: c4-01
chapter: c4
type: mcq            # mcq | tf | calc | essay
level: van-dung      # nho | hieu | van-dung | phan-tich
concepts: [so-nhan-tien]
source: [BG-C4 tr. 10-11]
---
Đề bài (Markdown)
@@ choices
A. …
B. …
@@ answer
B
@@ explain
Lời giải từng bước, có liên kết [[id]].
@@ rubric
- (2 điểm) Ý chấm 1 …   ← chỉ cho tự luận; gia sư AI dùng để chấm
```

## 6. Danh sách kiểm tra trước khi chuyển `checked` → `approved`

- [ ] Định nghĩa khớp slide (đọc lại trang được trích dẫn)
- [ ] Thuật ngữ và ký hiệu khớp slide
- [ ] Công thức và ví dụ tính đúng
- [ ] Cơ chế đã ghi điều kiện
- [ ] Không chép nguyên văn dài từ tài liệu có bản quyền
- [ ] `node tools/build.mjs --check` đạt
