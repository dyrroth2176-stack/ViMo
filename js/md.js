// Bộ chuyển Markdown → HTML gọn nhẹ, dùng chung cho trình duyệt và script build (Node).
// Hỗ trợ: tiêu đề, đoạn văn, đậm/nghiêng, code, danh sách, bảng, trích dẫn,
// hộp chú thích (> [!LOAI]), khối công thức (```formula), liên kết wiki [[id|chữ]].

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CALLOUTS = {
  "DINH-NGHIA": "Định nghĩa",
  "LUU-Y": "Lưu ý",
  "DINH-CHINH": "Đính chính so với bài ghi",
  "THI": "Ghi nhớ khi làm bài thi",
  "VI-DU": "Ví dụ",
  "MO-RONG": "Kiến thức mở rộng (ngoài bài giảng)",
};

/**
 * @param {string} src Markdown
 * @param {{ link?: (id: string, text: string|null) => string }} opts
 *   link: trả về HTML cho liên kết wiki; mặc định tạo thẻ <a href="#/k/id">.
 */
export function renderMarkdown(src, opts = {}) {
  const link =
    opts.link ||
    ((id, text) => `<a class="wl" href="#/k/${encodeURIComponent(id)}">${esc(text || id)}</a>`);

  const inline = (s) => {
    // Tách code để không xử lý bên trong.
    const parts = s.split(/(`[^`]+`)/g);
    return parts
      .map((p) => {
        if (p.startsWith("`") && p.endsWith("`") && p.length > 1) return `<code>${esc(p.slice(1, -1))}</code>`;
        let t = esc(p);
        t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, id, text) => link(id.trim(), text ? text.trim() : null));
        t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
        t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
        t = t.replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>").replace(/_\{([^}]+)\}/g, "<sub>$1</sub>");
        return t;
      })
      .join("");
  };

  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;

  const isBlockStart = (l) =>
    /^(#{1,4})\s/.test(l) || /^```/.test(l) || /^>\s?/.test(l) || /^\s*([-*]|\d+\.)\s+/.test(l) || /^\|/.test(l) || /^\s*$/.test(l);

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*$/.test(line)) { i++; continue; }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = Math.min(h[1].length + 1, 5); // # → h2 (h1 dành cho tiêu đề trang)
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i++; continue;
    }

    const fence = line.match(/^```(\w*)/);
    if (fence) {
      const kind = fence[1];
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      if (kind === "formula") {
        out.push(`<div class="formula">${buf.map((b) => `<div>${inline(b)}</div>`).join("")}</div>`);
      } else {
        out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`);
      }
      continue;
    }

    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      const m = buf[0] && buf[0].match(/^\[!([A-Z-]+)\]\s*(.*)$/);
      if (m) {
        const type = m[1];
        const title = m[2] || CALLOUTS[type] || type;
        const body = renderMarkdown(buf.slice(1).join("\n"), opts);
        out.push(`<aside class="callout callout-${type.toLowerCase()}"><div class="callout-title">${inline(title)}</div>${body}</aside>`);
      } else {
        out.push(`<blockquote>${renderMarkdown(buf.join("\n"), opts)}</blockquote>`);
      }
      continue;
    }

    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());
      const hasHead = rows.length > 1 && /^\|?\s*:?-{2,}/.test(rows[1]);
      let html = '<div class="table-wrap"><table>';
      let start = 0;
      if (hasHead) {
        html += "<thead><tr>" + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead>";
        start = 2;
      }
      html += "<tbody>";
      for (const r of rows.slice(start)) html += "<tr>" + cells(r).map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>";
      html += "</tbody></table></div>";
      out.push(html);
      continue;
    }

    const li = line.match(/^\s*([-*]|\d+\.)\s+(.*)$/);
    if (li) {
      const ordered = /\d+\./.test(li[1]);
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (m) {
          items.push({ depth: m[1].length >= 2 ? 1 : 0, text: m[3] });
          i++;
        } else if (/^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1].text += " " + lines[i].trim();
          i++;
        } else break;
      }
      const tag = ordered ? "ol" : "ul";
      let html = `<${tag}>`;
      let open = false;
      for (const it of items) {
        if (it.depth === 1) {
          if (!open) { html = html.replace(/<\/li>$/, ""); html += "<ul>"; open = true; }
          html += `<li>${inline(it.text)}</li>`;
        } else {
          if (open) { html += "</ul></li>"; open = false; }
          html += `<li>${inline(it.text)}</li>`;
        }
      }
      if (open) html += "</ul></li>";
      html += `</${tag}>`;
      out.push(html);
      continue;
    }

    const buf = [line];
    i++;
    while (i < lines.length && !isBlockStart(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(" "))}</p>`);
  }
  return out.join("\n");
}

/** Lấy danh sách id được liên kết wiki trong một đoạn Markdown. */
export function wikiLinks(src) {
  const ids = [];
  src.replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, (_, id) => { ids.push(id.trim()); return ""; });
  return ids;
}

export { esc };
