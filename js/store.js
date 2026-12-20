// Lưu trữ cục bộ trên thiết bị: tiến độ, kết quả luyện tập, thẻ ghi nhớ, hội thoại, cài đặt.
// Không có dữ liệu nào được gửi đi, trừ nội dung hỏi gia sư AI (gửi tới Anthropic hoặc Google khi người dùng bấm Gửi).

const KEY = "vimo.v1";
const KEY_API = { claude: "vimo.apikey", gemini: "vimo.apikey.gemini" };

const empty = () => ({
  progress: {},      // conceptId -> { seen: ngày, understood: bool }
  quiz: {},          // exerciseId -> { ok: bool, at: ngày, tries: số lần }
  cards: {},         // conceptId -> { box: 0..5, due: ngày (yyyy-mm-dd) }
  chats: [],         // [{ id, title, at, messages: [{ role, content, text, refs }] }]
  settings: { provider: "claude", model: "claude-opus-5-5", geminiModel: "gemini-3.5-flash-lite", scope: "mo", theme: "auto", font: 1 },
  streak: { last: null, days: 0 },
});

let state = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw) return empty();
    const base = empty();
    return { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) } };
  } catch {
    return empty();
  }
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => {
  const t = new Date(d + "T00:00:00");
  t.setDate(t.getDate() + n);
  return t.toISOString().slice(0, 10);
};

export const store = {
  get: () => state,
  settings: () => state.settings,
  setSetting(k, v) { state.settings[k] = v; save(); },

  // Mỗi nhà cung cấp một key riêng; mặc định lấy key của nhà cung cấp đang chọn.
  apiKey: (provider = state.settings.provider) => localStorage.getItem(KEY_API[provider] || KEY_API.claude) || "",
  setApiKey(v, provider = state.settings.provider) {
    const k = KEY_API[provider] || KEY_API.claude;
    v ? localStorage.setItem(k, v.trim()) : localStorage.removeItem(k);
  },

  markSeen(id) {
    const p = state.progress[id] || {};
    if (!p.seen) { p.seen = today(); state.progress[id] = p; touchStreak(); save(); }
  },
  setUnderstood(id, v) {
    const p = state.progress[id] || { seen: today() };
    p.understood = v;
    state.progress[id] = p;
    if (v && !state.cards[id]) state.cards[id] = { box: 0, due: today() };
    touchStreak();
    save();
  },
  progressOf: (id) => state.progress[id] || {},

  recordQuiz(id, ok) {
    const q = state.quiz[id] || { tries: 0 };
    q.ok = ok; q.at = today(); q.tries += 1;
    state.quiz[id] = q;
    touchStreak();
    save();
  },

  // Lặp lại ngắt quãng theo hộp Leitner: 0, 1, 3, 7, 14, 30 ngày.
  INTERVALS: [0, 1, 3, 7, 14, 30],
  dueCards() {
    const t = today();
    return Object.entries(state.cards).filter(([, c]) => c.due <= t).map(([id]) => id);
  },
  addCard(id) { if (!state.cards[id]) { state.cards[id] = { box: 0, due: today() }; save(); } },
  reviewCard(id, remembered) {
    const c = state.cards[id] || { box: 0 };
    c.box = remembered ? Math.min(c.box + 1, 5) : 0;
    c.due = addDays(today(), remembered ? this.INTERVALS[c.box] : 0);
    state.cards[id] = c;
    touchStreak();
    save();
  },

  chats: () => state.chats,
  saveChat(chat) {
    const i = state.chats.findIndex((c) => c.id === chat.id);
    if (i >= 0) state.chats[i] = chat; else state.chats.unshift(chat);
    state.chats = state.chats.slice(0, 30);
    save();
  },
  deleteChat(id) { state.chats = state.chats.filter((c) => c.id !== id); save(); },

  exportJSON: () => JSON.stringify({ app: "ViMo", exportedAt: new Date().toISOString(), data: state }, null, 1),
  importJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || obj.app !== "ViMo" || !obj.data) throw new Error("Tệp không phải bản sao lưu của ViMo.");
    state = { ...empty(), ...obj.data };
    save();
  },
  reset() { state = empty(); save(); },
};

function touchStreak() {
  const t = today();
  const s = state.streak;
  if (s.last === t) return;
  s.days = s.last === addDays(t, -1) ? s.days + 1 : 1;
  s.last = t;
}
