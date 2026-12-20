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

/**
 * Gửi một lượt hỏi. history: [{ role, content }] — content của assistant là mảng khối gốc
 * do API trả về, được gửi lại nguyên vẹn ở lượt sau (yêu cầu của các model thế hệ mới).
 * @returns {Promise<{ blocks, text, contextIds, stop }>}
 */
export async function ask({ kb, history, question, focusId, onText, mode = "tutor", extraContext = "" }) {
  const apiKey = store.apiKey();
  if (!apiKey) throw new Error("Chưa có API key. Vào Cá nhân → Cài đặt để nhập API key.");
  const model = store.settings().model || MODELS[0].id;

  const items = retrieve(kb, question, focusId);
  const contextIds = items.map((c) => c.id);
  const userContent =
    `<kho_kien_thuc>\n${contextBlock(items, kb)}\n</kho_kien_thuc>\n` +
    (extraContext ? `\n${extraContext}\n` : "") +
    `\n<cau_hoi>\n${question}\n</cau_hoi>`;

  const system = await getSystemPrompt();
  let sdk;
  try { sdk = await loadSdk(); } catch (e) { throw new Error(friendlyError(e)); }
  const Anthropic = sdk.default || sdk.Anthropic;
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const params = {
    model,
    max_tokens: 8000,
    system: mode === "grade" ? system + "\n\nNHIỆM VỤ HIỆN TẠI: chấm bài tự luận theo thang điểm được cung cấp. Với từng ý trong thang điểm, nêu Đạt / Chưa đạt và lý do ngắn gọn; cộng điểm; cuối cùng liệt kê từ khóa còn thiếu và gợi ý cách viết lại." : system,
    messages: [...history, { role: "user", content: userContent }],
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
      contextIds,
      stop: final.stop_reason,
      userContent,
    };
  } catch (e) {
    throw new Error(friendlyError(e));
  }
}
