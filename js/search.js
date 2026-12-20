// Tìm kiếm BM25 cho kho kiến thức, không phân biệt dấu tiếng Việt.
// Dùng chung cho ô tra cứu và bước truy xuất (retrieval) của gia sư AI.

export function fold(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

const STOP = new Set(
  "va la cua cac nhung mot trong cho voi duoc khi thi co khong nay do de tu ve theo nhu hay hoac bang se da dang vi nen lam ra o tai cung nao gi bao nhieu the sao".split(" ")
);

export function tokenize(s) {
  const words = fold(s).match(/[a-z0-9]+/g) || [];
  const toks = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!STOP.has(w)) toks.push(w);
    // Ghép đôi âm tiết để bắt cụm từ tiếng Việt ("lam phat", "lai suat").
    if (i + 1 < words.length) toks.push(w + "_" + words[i + 1]);
  }
  return toks;
}

/**
 * @param {Array<{id:string, fields:Record<string,string>}>} docs
 * @param {Record<string, number>} weights trọng số theo trường
 */
export function createIndex(docs, weights = { title: 4, aliases: 3, keywords: 2.5, body: 1 }) {
  const postings = new Map(); // token -> Map(docIdx -> tf có trọng số)
  const lens = [];
  docs.forEach((d, idx) => {
    let len = 0;
    for (const [field, text] of Object.entries(d.fields)) {
      const w = weights[field] ?? 1;
      for (const t of tokenize(text)) {
        len += w;
        let m = postings.get(t);
        if (!m) postings.set(t, (m = new Map()));
        m.set(idx, (m.get(idx) || 0) + w);
      }
    }
    lens.push(len);
  });
  const avg = lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length);
  const N = docs.length;
  const k1 = 1.4, b = 0.7;

  function search(query, k = 8) {
    const scores = new Map();
    const qt = [...new Set(tokenize(query))];
    for (const t of qt) {
      const m = postings.get(t);
      if (!m) continue;
      const idf = Math.log(1 + (N - m.size + 0.5) / (m.size + 0.5));
      const boost = t.includes("_") ? 1.6 : 1;
      for (const [idx, tf] of m) {
        const s = idf * boost * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * lens[idx]) / avg)));
        scores.set(idx, (scores.get(idx) || 0) + s);
      }
    }
    // Ưu tiên khớp chính xác tiêu đề hoặc tên viết tắt.
    const fq = fold(query).trim();
    docs.forEach((d, idx) => {
      const names = [d.fields.title, ...(d.fields.aliases || "").split("|")].map(fold).map((x) => x.trim());
      if (fq && names.includes(fq)) scores.set(idx, (scores.get(idx) || 0) + 20);
    });
    return [...scores.entries()]
      .sort((a, b2) => b2[1] - a[1])
      .slice(0, k)
      .map(([idx, score]) => ({ id: docs[idx].id, score }));
  }

  return { search };
}
