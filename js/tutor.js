// Gia sư AI: truy xuất (RAG) trên kho kiến thức + gọi Claude API trực tiếp từ trình duyệt.
// API key do người dùng nhập, chỉ lưu trên thiết bị (localStorage), không nằm trong mã nguồn.

import { store } from "./store.js";

export const MODELS = [
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", note: "Mặc định. Giải thích sâu, chính xác nhất." },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", note: "Nhanh hơn, chi phí thấp hơn." },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", note: "Nhanh và rẻ nhất, phù hợp hỏi đáp ngắn." },
];
// Cơ chế dự phòng phía máy chủ khi yêu cầu bị từ chối (chỉ có ở Opus 5.5 và Sonnet 5.5).
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

let sdkPromise = null;
function loadSdk() {
  // Thư viện chính thức của Anthropic, tải khi cần (cần kết nối mạng).
  sdkPromise ||= import("https://esm.sh/@anthropic-ai/sdk");
  return sdkPromise;
}

let systemPrompt = null;
async function getSystemPrompt() {
  if (!systemPrompt) systemPrompt = await (await fetch("./prompts/tutor.md")).text();
  return systemPrompt;
}

/**
 * Truy xuất ngữ cảnh: các khái niệm khớp nhất theo BM25, cộng thêm khái niệm tiền đề
 * và khái niệm cần phân biệt của mục đứng đầu (đi theo đồ thị tri thức).
 */
export function retrieve(kb, question, focusId = null, k = 5) {
  const ids = [];
  const push = (id) => { if (id && kb.byId.has(id) && !ids.includes(id)) ids.push(id); };
  push(focusId);
  for (const r of kb.index.search(question, k)) push(r.id);
  const top = kb.byId.get(ids[0]);
  if (top) for (const id of [...top.relations.requires, ...top.relations.contrasts].slice(0, 3)) push(id);
  return ids.slice(0, 8).map((id) => kb.byId.get(id));
}

function contextBlock(items, kb) {
  return items
    .map((c) => {
      const src = c.sources.map((s) => kb.sourceLabel(s)).join("; ");
      const body = c.text.length > 1800 ? c.text.slice(0, 1800) + " …" : c.text;
      return [
        `<muc id="${c.id}" trang_thai="${c.status}" chuong="${c.chapter}">`,
        `Tên: ${c.title}${c.short ? ` (${c.short})` : ""}`,
        c.aliases.length ? `Tên gọi khác: ${c.aliases.join(", ")}` : "",
        `Định nghĩa: ${c.definition}`,
        c.keywords.length ? `Từ khóa bắt buộc: ${c.keywords.join("; ")}` : "",
        `Nội dung: ${body}`,
        `Nguồn: ${src}`,
        `</muc>`,
      ].filter(Boolean).join("\n");
    })
    .join("\n");
}

/** Kiểm chứng đầu ra: liên kết [[id]] phải thuộc ngữ cảnh đã cung cấp. */
export function verifyAnswer(text, contextIds, kb) {
  const cited = [...text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map((m) => m[1].trim());
  const unknown = cited.filter((id) => !kb.byId.has(id));
  const outside = cited.filter((id) => kb.byId.has(id) && !contextIds.includes(id));
  return { cited: [...new Set(cited)], unknown: [...new Set(unknown)], outside: [...new Set(outside)] };
}

function friendlyError(e) {
  const status = e?.status;
  const msg = String(e?.message || e);
  if (status === 401) return "API key không hợp lệ hoặc đã bị thu hồi. Kiểm tra lại trong mục Cá nhân → Cài đặt.";
  if (status === 403) return "Tài khoản API không có quyền dùng model này.";
  if (status === 429) return "Đã vượt giới hạn tần suất gọi API. Vui lòng thử lại sau ít phút.";
  if (status === 529 || status === 503) return "Máy chủ API đang quá tải. Vui lòng thử lại sau.";
  if (/credit balance/i.test(msg)) return "Tài khoản API đã hết credit. Nạp thêm tại Claude Console (mục Billing).";
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "Không kết nối được tới máy chủ. Gia sư AI cần kết nối mạng.";
  return "Có lỗi khi gọi API: " + msg;
}

const SCOPE = {
  mo: "<pham_vi>\nNgười học được hỏi cả những câu ngoài môn Kinh tế vĩ mô (kiến thức chung, môn học khác, kỹ năng học tập). Với câu hỏi ngoài môn: trả lời chính xác, khách quan, ngắn gọn; mở đầu bằng \"Ngoài môn học:\"; không dẫn liên kết [[id]] nếu không liên quan; không bịa đặt, nếu không chắc thì nói rõ. Nếu có thể, gợi ý mối liên hệ với kinh tế học vĩ mô.\n</pham_vi>",
  mon: "<pham_vi>\nChỉ trả lời nội dung môn Kinh tế vĩ mô. Câu hỏi ngoài môn: từ chối ngắn gọn và gợi ý quay lại nội dung môn học.\n</pham_vi>",
};

const GRADE_TASK = "\n\nNHIỆM VỤ HIỆN TẠI: chấm bài tự luận theo thang điểm được cung cấp. Với từng ý trong thang điểm, nêu Đạt / Chưa đạt và lý do ngắn gọn; cộng điểm; cuối cùng liệt kê từ khóa còn thiếu và gợi ý cách viết lại.";

export const PROVIDERS = {
  claude: { name: "Claude (Anthropic)", keyHint: "sk-ant-…", keyRe: /^sk-ant-/, keyUrl: "https://platform.claude.com/settings/keys" },
  gemini: { name: "Gemini (Google) – có gói miễn phí", keyHint: "AQ.… hoặc AIza…", keyRe: /^(AQ\.|AIza)/, keyUrl: "https://aistudio.google.com/apikey" },
};
export const GEMINI_DEFAULT = "gemini-3.5-flash-lite";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Lấy danh sách model Gemini mà key được phép dùng (để kiểm tra key và chọn model). */
export async function listGeminiModels(apiKey) {
  const res = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": apiKey } });
  if (!res.ok) throw new Error(geminiError(res.status, await res.text()));
  const data = await res.json();
  return (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/.test(m.name))
    .map((m) => m.name.replace(/^models\//, ""));
}

function geminiError(status, body) {
  if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(body)) return "API key Gemini không hợp lệ. Kiểm tra lại trong Cá nhân → Cài đặt.";
  if (status === 400 && /location is not supported/i.test(body)) return "Gemini API chưa hỗ trợ khu vực của bạn.";
  if (status === 401) return "Google không chấp nhận key này. Sao chép lại đầy đủ key (bấm biểu tượng sao chép trong AI Studio, không gõ tay), lưu lại rồi thử lần nữa.";
  if (status === 403) return "Key Gemini không có quyền dùng API này (kiểm tra key tạo tại Google AI Studio).";
  if (status === 404) return "Không tìm thấy model Gemini này. Vào Cài đặt → Kiểm tra key để chọn model có sẵn.";
  if (status === 429) return "Đã chạm giới hạn của gói miễn phí Gemini (số lượt mỗi phút hoặc mỗi ngày). Thử lại sau ít phút hoặc ngày mai.";
  if (status === 503 || status === 500) return "Máy chủ Gemini đang quá tải. Vui lòng thử lại sau.";
  const m = body.match(/"message":\s*"([^"]+)"/);
  return `Có lỗi khi gọi Gemini (${status}): ${m ? m[1] : body.slice(0, 200)}`;
}

/** Gọi Gemini bằng REST, nhận phản hồi dạng luồng (SSE). */
async function askGemini({ apiKey, model, system, history, userContent, onText }) {
  const contents = [
    ...history.map((h) => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.text }] })),
    { role: "user", parts: [{ text: userContent }] },
  ];
  let res;
  try {
    res = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 8192 } }),
    });
  } catch (e) {
    throw new Error(friendlyError(e));
  }
  if (!res.ok) throw new Error(geminiError(res.status, await res.text()));

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "", finish = null, blocked = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      let chunk;
      try { chunk = JSON.parse(line.slice(5)); } catch { continue; }
      if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
      const cand = chunk.candidates?.[0];
      if (cand?.finishReason) finish = cand.finishReason;
      const piece = (cand?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
      if (piece) { text += piece; onText && onText(piece); }
    }
  }
  if (!text && (blocked || finish === "SAFETY")) text = "Yêu cầu này không được hệ thống xử lý. Hãy diễn đạt lại câu hỏi theo nội dung môn học.";
  return { text, stop: finish };
}

/** Gọi Claude bằng SDK chính thức, streaming. */
async function askClaude({ apiKey, model, system, history, userContent, onText }) {
  let sdk;
  try { sdk = await loadSdk(); } catch (e) { throw new Error(friendlyError(e)); }
  const Anthropic = sdk.default || sdk.Anthropic;
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  // Lượt trước: gửi lại nguyên vẹn các khối gốc của câu trả lời (yêu cầu của các model thế hệ mới).
  const messages = history.map((h) => (h.role === "assistant" ? { role: "assistant", content: h.blocks || h.text } : { role: "user", content: h.content || h.text }));
  const params = {
    model,
    max_tokens: 8000,
    system,
    messages: [...messages, { role: "user", content: userContent }],
    output_config: { effort: "medium" },
    cache_control: { type: "ephemeral" },
  };
  if (FALLBACK_MODELS.has(model)) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }
  try {
    const stream = client.beta.messages.stream(params);
    stream.on("text", (t) => onText && onText(t));
    const final = await stream.finalMessage();
    const text = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return {
      blocks: final.content,
      text: final.stop_reason === "refusal" && !text ? "Yêu cầu này không được hệ thống xử lý. Hãy diễn đạt lại câu hỏi theo nội dung môn học." : text,
      stop: final.stop_reason,
    };
  } catch (e) {
    throw new Error(friendlyError(e));
  }
}

/**
 * Gửi một lượt hỏi tới nhà cung cấp đang chọn trong Cài đặt.
 * history: [{ role: "user"|"assistant", text, content?, blocks? }]
 * @returns {Promise<{ blocks?, text, contextIds, stop, userContent, provider }>}
 */
export async function ask({ kb, history, question, focusId, onText, mode = "tutor", extraContext = "" }) {
  const s = store.settings();
  const provider = s.provider === "gemini" ? "gemini" : "claude";
  const apiKey = store.apiKey(provider);
  if (!apiKey) throw new Error("Chưa có API key. Vào Cá nhân → Cài đặt để nhập API key.");

  const items = retrieve(kb, question, focusId);
  const contextIds = items.map((c) => c.id);
  const userContent =
    `<kho_kien_thuc>\n${contextBlock(items, kb)}\n</kho_kien_thuc>\n` +
    (extraContext ? `\n${extraContext}\n` : "") +
    `\n<cau_hoi>\n${question}\n</cau_hoi>`;
  const system = (await getSystemPrompt()) + "\n\n" + (SCOPE[s.scope] || SCOPE.mo) + (mode === "grade" ? GRADE_TASK : "");

  const res = provider === "gemini"
    ? await askGemini({ apiKey, model: s.geminiModel || GEMINI_DEFAULT, system, history, userContent, onText })
    : await askClaude({ apiKey, model: s.model || MODELS[0].id, system, history, userContent, onText });
  return { ...res, contextIds, userContent, provider };
}
