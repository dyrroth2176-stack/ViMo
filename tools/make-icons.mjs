// Tạo icon PNG cho ứng dụng (không cần thư viện ngoài): nền màu chủ đạo,
// hình đồ thị tổng cầu – tổng cung (đường AD dốc xuống, AS dốc lên, điểm cân bằng).
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "icons");
mkdirSync(OUT, { recursive: true });

const BG = [15, 76, 92], FG = [246, 244, 239], ACC = [240, 196, 108];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, draw) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = draw(x + 0.5, y + 0.5, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

// Khoảng cách từ điểm tới đoạn thẳng.
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function drawer({ rounded, pad }) {
  return (x, y, s) => {
    const u = x / s, v = y / s;
    // Nền: bo góc (icon thường) hoặc phủ kín (maskable).
    if (rounded) {
      const r = 0.22, cx = Math.min(Math.max(u, r), 1 - r), cy = Math.min(Math.max(v, r), 1 - r);
      const d = Math.hypot(u - cx, v - cy);
      if (d > r) return [0, 0, 0, 0];
      if (d > r - 1 / s) { const a = Math.round(255 * (r - d) * s); return [...BG, a]; }
    }
    const k = 1 - 2 * pad; // thu nhỏ hình vẽ vào vùng an toàn
    const X = (u - pad) / k, Y = (v - pad) / k;
    const w = 0.055;
    let col = BG;
    const lines = [
      [0.2, 0.18, 0.2, 0.82, FG], [0.2, 0.82, 0.84, 0.82, FG], // trục
      [0.3, 0.3, 0.8, 0.72, FG], // AD
      [0.3, 0.72, 0.8, 0.3, ACC], // AS
    ];
    for (const [ax, ay, bx, by, c] of lines) {
      const d = segDist(X, Y, ax, ay, bx, by);
      const t = Math.max(0, Math.min(1, (w / 2 - d) * s * k + 0.5));
      if (t > 0) col = mix(col, c, t);
    }
    const dc = Math.hypot(X - 0.55, Y - 0.51);
    const tc = Math.max(0, Math.min(1, (0.06 - dc) * s * k + 0.5));
    if (tc > 0) col = mix(col, FG, tc);
    return [...col, 255];
  };
}

writeFileSync(join(OUT, "icon-192.png"), png(192, drawer({ rounded: true, pad: 0.04 })));
writeFileSync(join(OUT, "icon-512.png"), png(512, drawer({ rounded: true, pad: 0.04 })));
writeFileSync(join(OUT, "icon-maskable-512.png"), png(512, drawer({ rounded: false, pad: 0.14 })));
writeFileSync(join(OUT, "apple-touch-icon.png"), png(180, drawer({ rounded: false, pad: 0.08 })));
console.log("Đã tạo icon trong thư mục icons/");
