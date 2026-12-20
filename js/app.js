// ViMo – ứng dụng học Kinh tế vĩ mô. Điều hướng, giao diện và các chế độ học.
import { renderMarkdown, esc } from "./md.js";
import { createIndex, fold } from "./search.js";
import { store, today } from "./store.js";
import { ask, MODELS, verifyAnswer, PROVIDERS, GEMINI_DEFAULT, listGeminiModels } from "./tutor.js";

const REPO = "dyrroth2176-stack/ViMo";
const STATUS = {
  draft: ["Bản nháp", "Chưa đối chiếu với tài liệu gốc"],
  checked: ["Đã đối chiếu", "Đã đối chiếu với slide/bài ghi; chờ người học duyệt"],
  approved: ["Đã duyệt", "Người học đã duyệt nội dung"],
  supplementary: ["Mở rộng", "Kiến thức bổ sung, ngoài bài giảng"],
};
const LEVEL = { nho: "Nhớ", hieu: "Hiểu", "van-dung": "Vận dụng", "phan-tich": "Phân tích" };
const TYPE = { mcq: "Trắc nghiệm", tf: "Đúng/Sai", calc: "Bài tính", essay: "Tự luận" };

const $ = (sel, root = document) => root.querySelector(sel);
const view = $("#view");
let kb = null;

// ---------------------------------------------------------------- Dữ liệu
async function loadKB() {
  const res = await fetch("./data/kb.json", { cache: "no-cache" }).catch(() => fetch("./data/kb.json"));
  const data = await res.json();
  data.byId = new Map(data.concepts.map((c) => [c.id, c]));
  data.chapterById = new Map(data.chapters.map((c) => [c.id, c]));
  data.index = createIndex(
    data.concepts.map((c) => ({
      id: c.id,
      fields: {
        title: c.title + (c.short ? " " + c.short : ""),
        aliases: c.aliases.join("|"),
        keywords: c.keywords.join(" "),
        body: c.definition + " " + c.simple + " " + c.text,
      },
    }))
  );
  data.sourceLabel = (s) => {
    const [code, ...rest] = s.split(" ");
    const src = data.sources[code];
    return src ? `${src.title}${rest.length ? ", " + rest.join(" ") : ""}` : s;
  };
  data.lessonOrder = data.chapters.flatMap((ch) => ch.lessons);
  return data;
}

// ---------------------------------------------------------------- Tiện ích giao diện
function setHeader(title, { back = false } = {}) {
  $("#title").textContent = title;
  $("#back").hidden = !back;
  document.title = title === "ViMo" ? "ViMo – Kinh tế vĩ mô" : `${title} · ViMo`;
}
function setTab(name) {
  document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === name));
}
function badge(status) {
  const [label, tip] = STATUS[status] || [status, ""];
  return `<span class="badge badge-${status}" title="${esc(tip)}">${label}</span>`;
}
function chapterProgress(ch) {
  const ids = ch.lessons;
  const done = ids.filter((id) => store.progressOf(id).understood).length;
  return { done, total: ids.length, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 };
}
function bar(pct) {
  return `<div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>`;
}
function conceptLink(id, cls = "chip") {
  const c = kb.byId.get(id);
  return c ? `<a class="${cls}" href="#/k/${id}">${esc(c.title)}</a>` : "";
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}
// Liên kết wiki trong câu trả lời của gia sư.
const tutorLink = (id, text) => {
  const c = kb.byId.get(id);
  return c
    ? `<a class="wl" href="#/k/${id}">${esc(text || c.title)}</a>`
    : `<span class="wl-missing" title="Mã khái niệm không tồn tại">${esc(text || id)}</span>`;
};

// ---------------------------------------------------------------- Đường đi khám phá (kiểu Wikipedia)
const trail = {
  get: () => JSON.parse(sessionStorage.getItem("vimo.trail") || "[]"),
  push(id) {
    let t = this.get().filter((x) => x !== id);
    t.push(id);
    sessionStorage.setItem("vimo.trail", JSON.stringify(t.slice(-8)));
  },
};

// ---------------------------------------------------------------- Màn hình: Học (trang chủ)
function viewHome() {
  setHeader("ViMo");
  setTab("hoc");
  const next = kb.lessonOrder.find((id) => !store.progressOf(id).understood);
  const nextC = next && kb.byId.get(next);
  const due = store.dueCards().length;
  const s = store.get().streak;
  view.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Kinh tế học vĩ mô</p>
      <h1>Học theo bài giảng, tra cứu như từ điển, luyện tập mỗi ngày.</h1>
      <a class="search-fake" href="#/tra-cuu">Tra cứu khái niệm: GDP, số nhân, lãi suất…</a>
    </section>
    <section class="grid2">
      ${nextC ? `<a class="card card-accent" href="#/k/${nextC.id}"><span class="card-label">Học tiếp</span><strong>${esc(nextC.title)}</strong><span class="muted">Chương ${kb.chapterById.get(nextC.chapter).number}</span></a>` : `<div class="card card-accent"><span class="card-label">Hoàn thành</span><strong>Đã đánh dấu hiểu toàn bộ khái niệm</strong></div>`}
      <a class="card" href="#/the"><span class="card-label">Ôn tập hôm nay</span><strong>${due} thẻ đến hạn</strong><span class="muted">${s.days ? `Chuỗi ${s.days} ngày học` : "Bắt đầu chuỗi ngày học"}</span></a>
    </section>
    <h2 class="section-title">Lộ trình 7 chương</h2>
    <ol class="chapter-list">
      ${kb.chapters
        .map((ch) => {
          const p = chapterProgress(ch);
          return `<li><a href="#/c/${ch.id}" class="chapter-item">
            <span class="num">${ch.number}</span>
            <span class="chapter-body"><strong>${esc(ch.title)}</strong>
              <span class="muted small">${p.done}/${p.total} khái niệm đã hiểu</span>${bar(p.pct)}</span></a></li>`;
        })
        .join("")}
    </ol>`;
}

// ---------------------------------------------------------------- Màn hình: Chương
function viewChapter(id) {
  const ch = kb.chapterById.get(id);
  if (!ch) return viewNotFound();
  setHeader(`Chương ${ch.number}`, { back: true });
  setTab("hoc");
  const p = chapterProgress(ch);
  const exCount = kb.exercises.filter((e) => e.chapter === id).length;
  view.innerHTML = `
    <article class="page">
      <p class="eyebrow">Chương ${ch.number}</p>
      <h1>${esc(ch.title)}</h1>
      <p class="lead">${esc(ch.summary)}</p>
      ${bar(p.pct)}<p class="muted small">${p.done}/${p.total} khái niệm đã hiểu</p>
      <div class="actions">
        <a class="btn" href="#/quiz/${id}">Luyện tập chương (${exCount} câu)</a>
        <button class="btn btn-ghost" id="addCards">Thêm thẻ ghi nhớ của chương</button>
      </div>
      <div class="prose">${ch.body}</div>
      <h2>Các khái niệm theo thứ tự học</h2>
      <ol class="lesson-list">
        ${ch.lessons
          .map((lid, i) => {
            const c = kb.byId.get(lid);
            const pr = store.progressOf(lid);
            return `<li class="${pr.understood ? "done" : pr.seen ? "seen" : ""}"><a href="#/k/${lid}">
              <span class="idx">${i + 1}</span><span><strong>${esc(c.title)}</strong>${c.short ? ` <span class="muted">(${esc(c.short)})</span>` : ""}
              <span class="def-snippet">${esc(c.simple || c.definition)}</span></span>
              <span class="tick" aria-label="${pr.understood ? "Đã hiểu" : ""}">${pr.understood ? "✓" : ""}</span></a></li>`;
          })
          .join("")}
      </ol>
    </article>`;
  $("#addCards").onclick = () => {
    ch.lessons.forEach((l) => store.addCard(l));
    toast(`Đã thêm ${ch.lessons.length} thẻ của chương ${ch.number} vào bộ ôn tập.`);
  };
}

// ---------------------------------------------------------------- Màn hình: Khái niệm
function viewConcept(id) {
  const c = kb.byId.get(id);
  if (!c) return viewNotFound();
  const ch = kb.chapterById.get(c.chapter);
  setHeader(c.title, { back: true });
  setTab("tra-cuu");
  store.markSeen(id);
  trail.push(id);
  const pr = store.progressOf(id);
  const t = trail.get();
  const order = ch.lessons;
  const i = order.indexOf(id);
  const prev = i > 0 ? kb.byId.get(order[i - 1]) : null;
  const next = i >= 0 && i < order.length - 1 ? kb.byId.get(order[i + 1]) : null;

  const relGroups = Object.entries(kb.relations)
    .map(([key, label]) => {
      const ids = c.relations[key] || [];
      return ids.length ? `<div class="rel"><span class="rel-label">${label}</span><div class="chips">${ids.map((x) => conceptLink(x)).join("")}</div></div>` : "";
    })
    .join("");
  const exercises = kb.exercises.filter((e) => e.concepts.includes(id));

  view.innerHTML = `
    <article class="page concept">
      ${t.length > 1 ? `<nav class="trail" aria-label="Đường đi khám phá">${t.slice(-5).map((x) => (x === id ? `<span>${esc(kb.byId.get(x).title)}</span>` : conceptLink(x, "trail-link"))).join('<span class="sep">›</span>')}</nav>` : ""}
      <p class="eyebrow"><a href="#/c/${ch.id}">Chương ${ch.number} · ${esc(ch.title)}</a></p>
      <h1>${esc(c.title)}${c.short ? ` <span class="short">${esc(c.short)}</span>` : ""}</h1>
      ${c.aliases.length ? `<p class="aliases">Tên gọi khác: ${c.aliases.map(esc).join(" · ")}</p>` : ""}
      <p>${badge(c.status)}</p>
      <section class="box box-def"><div class="box-label">Định nghĩa</div><p>${c.definitionHtml}</p></section>
      ${c.simple ? `<section class="box box-simple"><div class="box-label">Hiểu nhanh</div><p>${c.simpleHtml}</p></section>` : ""}
      ${c.keywords.length ? `<section class="keywords"><div class="box-label">Từ khóa cần có khi trình bày</div><div class="chips">${c.keywords.map((k) => `<span class="chip chip-static">${esc(k)}</span>`).join("")}</div></section>` : ""}
      <div class="prose">${c.html}</div>
      ${relGroups || c.backlinks.length ? `<section class="related"><h2>Liên kết kiến thức</h2>${relGroups}${c.backlinks.length ? `<div class="rel"><span class="rel-label">Được nhắc đến trong</span><div class="chips">${c.backlinks.map((x) => conceptLink(x)).join("")}</div></div>` : ""}</section>` : ""}
      ${exercises.length ? `<section><h2>Bài tập liên quan</h2><ul class="plain">${exercises.map((e) => `<li><a href="#/quiz/ex/${e.id}">${TYPE[e.type]} · ${esc(e.questionText.slice(0, 90))}${e.questionText.length > 90 ? "…" : ""}</a></li>`).join("")}</ul></section>` : ""}
      <section class="sources"><h2>Nguồn</h2><ul>${c.sources.map((s) => `<li>${esc(kb.sourceLabel(s))} <span class="muted">[${esc(kb.sources[s.split(" ")[0]]?.priority || "")}]</span></li>`).join("")}</ul>
        <p class="muted small">Số trang là vị trí thuật ngữ xuất hiện trong tài liệu gốc. Tài liệu gốc không được đưa lên ứng dụng.</p></section>
      <div class="actions sticky-actions">
        <button class="btn ${pr.understood ? "btn-done" : ""}" id="understood">${pr.understood ? "✓ Đã hiểu" : "Đánh dấu đã hiểu"}</button>
        <a class="btn btn-ghost" href="#/gia-su?k=${id}">Hỏi gia sư</a>
      </div>
      <nav class="pager">
        ${prev ? `<a href="#/k/${prev.id}">‹ ${esc(prev.title)}</a>` : "<span></span>"}
        ${next ? `<a href="#/k/${next.id}">${esc(next.title)} ›</a>` : "<span></span>"}
      </nav>
      <p class="edit"><a href="https://github.com/${REPO}/blob/main/${c.file}" target="_blank" rel="noopener">Xem hoặc sửa nội dung này trên GitHub</a></p>
    </article>`;
  $("#understood").onclick = () => {
    const v = !store.progressOf(id).understood;
    store.setUnderstood(id, v);
    const b = $("#understood");
    b.classList.toggle("btn-done", v);
    b.textContent = v ? "✓ Đã hiểu" : "Đánh dấu đã hiểu";
    if (v) toast("Đã lưu tiến độ và thêm thẻ ôn tập.");
  };
}

// Xem nhanh khái niệm khi chạm vào liên kết trong bài đọc (giữ nguyên vị trí đang đọc).
function openPreview(id) {
  const c = kb.byId.get(id);
  if (!c) return;
  const sheet = $("#sheet");
  sheet.innerHTML = `
    <div class="sheet-card" role="dialog" aria-modal="true" aria-label="${esc(c.title)}">
      <p class="eyebrow">Chương ${kb.chapterById.get(c.chapter).number}</p>
      <h2>${esc(c.title)}${c.short ? ` <span class="short">${esc(c.short)}</span>` : ""}</h2>
      <p>${c.definitionHtml}</p>
      ${c.simple ? `<p class="muted">${c.simpleHtml}</p>` : ""}
      <div class="actions">
        <a class="btn" href="#/k/${c.id}" data-close>Đọc đầy đủ</a>
        <button class="btn btn-ghost" data-close>Tiếp tục đọc</button>
      </div>
    </div>`;
  sheet.hidden = false;
  sheet.onclick = (e) => {
    if (e.target === sheet || e.target.closest("[data-close]")) sheet.hidden = true;
  };
}

// ---------------------------------------------------------------- Màn hình: Tra cứu
function viewSearch(q = "") {
  setHeader("Tra cứu");
  setTab("tra-cuu");
  view.innerHTML = `
    <div class="page">
      <label class="searchbox"><span class="sr-only">Tìm khái niệm</span>
        <input id="q" type="search" placeholder="Gõ có dấu hoặc không dấu: lam phat, số nhân…" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label>
      <div id="results"></div>
    </div>`;
  const input = $("#q");
  const results = $("#results");
  const render = () => {
    const query = input.value.trim();
    history.replaceState(null, "", query ? `#/tra-cuu?q=${encodeURIComponent(query)}` : "#/tra-cuu");
    if (!query) {
      const groups = new Map();
      [...kb.concepts].sort((a, b) => a.title.localeCompare(b.title, "vi")).forEach((c) => {
        const L = fold(c.title)[0].toUpperCase();
        if (!groups.has(L)) groups.set(L, []);
        groups.get(L).push(c);
      });
      results.innerHTML = `<p class="muted small">${kb.concepts.length} khái niệm, sắp xếp theo vần.</p>` +
        [...groups].map(([L, list]) => `<h2 class="letter">${L}</h2><ul class="az">${list.map((c) => `<li><a href="#/k/${c.id}">${esc(c.title)}${c.short ? ` <span class="muted">(${esc(c.short)})</span>` : ""}</a></li>`).join("")}</ul>`).join("");
      return;
    }
    const hits = kb.index.search(query, 20);
    results.innerHTML = hits.length
      ? `<ul class="results">${hits.map(({ id }) => {
          const c = kb.byId.get(id);
          return `<li><a href="#/k/${id}"><strong>${esc(c.title)}</strong>${c.short ? ` <span class="muted">(${esc(c.short)})</span>` : ""}
            <span class="muted small">Chương ${kb.chapterById.get(c.chapter).number}</span>
            <span class="def-snippet">${esc(c.definition)}</span></a></li>`;
        }).join("")}</ul>`
      : `<p class="empty">Không tìm thấy khái niệm phù hợp. Thử từ khóa khác hoặc <a href="#/gia-su">hỏi gia sư</a>.</p>`;
  };
  input.oninput = render;
  render();
  if (!q) input.focus();
}

// ---------------------------------------------------------------- Màn hình: Ôn luyện
function viewPractice() {
  setHeader("Ôn luyện");
  setTab("on-luyen");
  const due = store.dueCards().length;
  const total = Object.keys(store.get().cards).length;
  const wrong = kb.exercises.filter((e) => store.get().quiz[e.id] && !store.get().quiz[e.id].ok).length;
  view.innerHTML = `
    <div class="page">
      <section class="grid2">
        <a class="card card-accent" href="#/the"><span class="card-label">Thẻ ghi nhớ</span><strong>${due} thẻ đến hạn</strong><span class="muted">${total} thẻ trong bộ ôn tập</span></a>
        <a class="card" href="#/quiz/sai"><span class="card-label">Làm lại câu sai</span><strong>${wrong} câu</strong><span class="muted">Ôn lại những câu đã trả lời sai</span></a>
      </section>
      <a class="card wide" href="#/quiz/tron"><span class="card-label">Đề ôn tổng hợp</span><strong>15 câu trộn từ 7 chương</strong><span class="muted">Luyện nhận diện dạng bài như khi thi</span></a>
      <h2 class="section-title">Luyện tập theo chương</h2>
      <ul class="plain chapter-practice">
        ${kb.chapters.map((ch) => {
          const ex = kb.exercises.filter((e) => e.chapter === ch.id);
          const ok = ex.filter((e) => store.get().quiz[e.id]?.ok).length;
          return `<li><a href="#/quiz/${ch.id}"><span class="num">${ch.number}</span><span><strong>${esc(ch.title)}</strong><span class="muted small">${ok}/${ex.length} câu đúng</span></span></a></li>`;
        }).join("")}
      </ul>
      <p class="muted small">Phương pháp: tự nhớ lại trước khi xem đáp án, ôn lại theo khoảng cách tăng dần (1, 3, 7, 14, 30 ngày), trộn nhiều chương để luyện nhận diện dạng bài.</p>
    </div>`;
}

// ---------------------------------------------------------------- Màn hình: Làm bài
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function viewQuiz(arg, arg2) {
  let list, title;
  if (arg === "ex") { list = kb.exercises.filter((e) => e.id === arg2); title = "Bài tập"; }
  else if (arg === "sai") { list = kb.exercises.filter((e) => store.get().quiz[e.id] && !store.get().quiz[e.id].ok); title = "Làm lại câu sai"; }
  else if (arg === "tron") { list = shuffle(kb.exercises).slice(0, 15); title = "Đề tổng hợp"; }
  else { list = kb.exercises.filter((e) => e.chapter === arg); title = `Luyện tập chương ${kb.chapterById.get(arg)?.number ?? ""}`; }
  setHeader(title, { back: true });
  setTab("on-luyen");
  if (!list.length) { view.innerHTML = `<div class="page"><p class="empty">Không có câu hỏi nào trong mục này.</p><a class="btn" href="#/on-luyen">Quay lại</a></div>`; return; }
  let i = 0, score = 0;

  const show = () => {
    const e = list[i];
    const meta = `<p class="eyebrow">Câu ${i + 1}/${list.length} · ${TYPE[e.type]} · ${LEVEL[e.level]}</p>`;
    let body = "";
    if (e.type === "mcq" || e.type === "tf") {
      const opts = e.type === "tf" ? [{ key: "Đúng", html: "Đúng" }, { key: "Sai", html: "Sai" }] : e.choices;
      body = `<div class="choices">${opts.map((o) => `<button class="choice" data-key="${esc(o.key)}">${e.type === "mcq" ? `<span class="key">${o.key}</span>` : ""}<span>${o.html}</span></button>`).join("")}</div>`;
    } else if (e.type === "calc") {
      body = `<p class="muted small">Tự giải ra giấy, sau đó xem lời giải và tự đánh giá.</p><button class="btn" id="reveal">Xem lời giải</button>`;
    } else {
      body = `<textarea id="essay" rows="7" placeholder="Viết dàn ý hoặc câu trả lời của bạn…"></textarea>
        <div class="actions"><button class="btn" id="reveal">So với thang điểm</button>${store.apiKey() ? `<button class="btn btn-ghost" id="grade">Nhờ gia sư AI chấm</button>` : ""}</div>`;
    }
    view.innerHTML = `<article class="page quiz">${meta}<div class="question">${e.question}</div>${body}<div id="feedback"></div></article>`;

    const feedback = (ok, extra = "") => {
      $("#feedback").innerHTML = `
        ${ok === null ? "" : `<p class="verdict ${ok ? "ok" : "bad"}">${ok ? "Chính xác." : `Chưa đúng. Đáp án: <strong>${esc(e.answer)}</strong>.`}</p>`}
        ${extra}
        <section class="box box-explain"><div class="box-label">Lời giải</div>${e.explain}</section>
        ${e.concepts.length ? `<div class="chips">${e.concepts.map((x) => conceptLink(x)).join("")}</div>` : ""}
        <p class="muted small">Nguồn: ${e.source.map((s) => esc(kb.sourceLabel(s))).join("; ")}</p>
        <div class="actions"><button class="btn" id="next">${i + 1 < list.length ? "Câu tiếp theo" : "Xem kết quả"}</button></div>`;
      $("#next").onclick = () => { i++; i < list.length ? show() : finish(); };
    };
    const selfAssess = () => {
      $("#feedback").innerHTML = `<section class="box box-explain"><div class="box-label">Đáp số</div><p>${esc(e.answer)}</p></section>${e.rubric ? `<section class="box"><div class="box-label">Thang điểm</div>${e.rubric}</section>` : ""}
        <p>Bạn tự đánh giá thế nào?</p><div class="actions"><button class="btn" data-ok="1">Tôi làm đúng</button><button class="btn btn-ghost" data-ok="0">Tôi làm sai / thiếu ý</button></div>`;
      $("#feedback").querySelectorAll("[data-ok]").forEach((b) => (b.onclick = () => {
        const ok = b.dataset.ok === "1";
        store.recordQuiz(e.id, ok); if (ok) score++;
        feedback(null);
      }));
    };

    view.querySelectorAll(".choice").forEach((b) => (b.onclick = () => {
      if (view.querySelector(".choice.picked")) return;
      const ok = b.dataset.key === e.answer;
      b.classList.add("picked", ok ? "right" : "wrong");
      view.querySelectorAll(".choice").forEach((x) => { if (x.dataset.key === e.answer) x.classList.add("right"); x.disabled = true; });
      store.recordQuiz(e.id, ok); if (ok) score++;
      feedback(ok);
    }));
    const rv = $("#reveal"); if (rv) rv.onclick = selfAssess;
    const gr = $("#grade");
    if (gr) gr.onclick = async () => {
      const ans = $("#essay").value.trim();
      if (ans.length < 20) return toast("Hãy viết câu trả lời trước khi nhờ chấm.");
      gr.disabled = true; gr.textContent = "Đang chấm…";
      const out = document.createElement("section");
      out.className = "box ai-answer"; out.innerHTML = `<div class="box-label">Gia sư AI chấm bài</div><div class="prose" id="gradeText"></div>`;
      $("#feedback").before(out);
      let acc = "";
      try {
        const rubricText = new DOMParser().parseFromString(e.rubric, "text/html").body.innerText;
        await ask({
          kb, history: [], mode: "grade", focusId: e.concepts[0],
          question: `Đề bài: ${e.questionText}\n\nThang điểm:\n${rubricText}\n\nBài làm của người học:\n${ans}`,
          onText: (t) => { acc += t; $("#gradeText").innerHTML = renderMarkdown(acc, { link: tutorLink }); },
        });
      } catch (err) { $("#gradeText").innerHTML = `<p class="error">${esc(err.message)}</p>`; }
      gr.textContent = "Đã chấm";
    };
  };
  const finish = () => {
    const pct = Math.round((score / list.length) * 100);
    view.innerHTML = `<div class="page center"><p class="eyebrow">Kết quả</p><h1>${score}/${list.length} câu đúng</h1>${bar(pct)}
      <p class="lead">${pct >= 80 ? "Nắm vững nội dung. Chuyển sang chương tiếp theo hoặc làm đề tổng hợp." : pct >= 50 ? "Đã nắm phần lớn. Xem lại lời giải các câu sai và ôn khái niệm liên quan." : "Cần ôn lại lý thuyết trước khi luyện tiếp. Mở các khái niệm liên quan trong lời giải."}</p>
      <div class="actions"><a class="btn" href="#/on-luyen">Về Ôn luyện</a><a class="btn btn-ghost" href="#/quiz/sai">Làm lại câu sai</a></div></div>`;
  };
  show();
}

// ---------------------------------------------------------------- Màn hình: Thẻ ghi nhớ
function viewCards() {
  setHeader("Thẻ ghi nhớ", { back: true });
  setTab("on-luyen");
  const queue = shuffle(store.dueCards()).filter((id) => kb.byId.has(id));
  if (!queue.length) {
    view.innerHTML = `<div class="page center"><h1>Không có thẻ đến hạn</h1>
      <p class="lead">Thẻ được thêm khi bạn đánh dấu "Đã hiểu" một khái niệm, hoặc thêm cả chương từ trang chương.</p>
      <div class="actions">${kb.chapters.map((ch) => `<button class="btn btn-ghost" data-ch="${ch.id}">Chương ${ch.number}</button>`).join("")}</div></div>`;
    view.querySelectorAll("[data-ch]").forEach((b) => (b.onclick = () => {
      kb.chapterById.get(b.dataset.ch).lessons.forEach((l) => store.addCard(l));
      viewCards();
    }));
    return;
  }
  let i = 0;
  const show = () => {
    const c = kb.byId.get(queue[i]);
    view.innerHTML = `<div class="page">
      <p class="eyebrow">Thẻ ${i + 1}/${queue.length} · Chương ${kb.chapterById.get(c.chapter).number}</p>
      <div class="flashcard" id="card" tabindex="0">
        <div class="front"><h2>${esc(c.title)}${c.short ? ` <span class="short">${esc(c.short)}</span>` : ""}</h2><p class="muted">Nhớ lại định nghĩa và các từ khóa, sau đó lật thẻ.</p></div>
        <div class="back" hidden><p>${c.definitionHtml}</p>${c.keywords.length ? `<div class="chips">${c.keywords.map((k) => `<span class="chip chip-static">${esc(k)}</span>`).join("")}</div>` : ""}</div>
      </div>
      <div class="actions" id="cardActions"><button class="btn" id="flip">Lật thẻ</button></div></div>`;
    $("#flip").onclick = () => {
      $("#card .back").hidden = false;
      $("#cardActions").innerHTML = `<button class="btn btn-ghost" data-r="0">Chưa nhớ</button><button class="btn" data-r="1">Đã nhớ</button><a class="btn btn-ghost" href="#/k/${c.id}">Mở khái niệm</a>`;
      $("#cardActions").querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => {
        store.reviewCard(c.id, b.dataset.r === "1");
        i++;
        i < queue.length ? show() : (view.innerHTML = `<div class="page center"><h1>Đã ôn xong</h1><p class="lead">${queue.length} thẻ. Thẻ "đã nhớ" sẽ quay lại sau 1, 3, 7, 14 rồi 30 ngày.</p><a class="btn" href="#/">Về trang chủ</a></div>`);
      }));
    };
  };
  show();
}

// ---------------------------------------------------------------- Màn hình: Gia sư AI
const SUGGEST = [
  "Vì sao đường tổng cầu dốc xuống?",
  "Phân biệt GDP và GNP, cho ví dụ.",
  "Hướng dẫn cách làm bài tính lượng trái phiếu NHTW cần bán để giảm cung tiền.",
  "Vì sao số nhân thuế nhỏ hơn số nhân chi tiêu?",
  "Hiệu ứng lấn át là gì và xảy ra như thế nào?",
];

function viewTutor(params) {
  setHeader("Gia sư AI");
  setTab("gia-su");
  const focusId = params.get("k");
  const chatId = params.get("c");
  let chat = store.chats().find((c) => c.id === chatId) || { id: Date.now().toString(36), title: "", at: today(), messages: [] };
  const hasKey = !!store.apiKey();

  view.innerHTML = `
    <div class="chat">
      <div class="chat-top">
        <select id="chatPick" aria-label="Chọn cuộc trò chuyện">
          <option value="">+ Cuộc trò chuyện mới</option>
          ${store.chats().map((c) => `<option value="${c.id}" ${c.id === chat.id ? "selected" : ""}>${esc(c.title || "Không tiêu đề")} · ${c.at}</option>`).join("")}
        </select>
        ${store.chats().some((c) => c.id === chat.id) ? `<button class="btn-icon" id="delChat" title="Xóa cuộc trò chuyện" aria-label="Xóa cuộc trò chuyện">✕</button>` : ""}
      </div>
      ${!hasKey ? `<section class="box box-warn"><div class="box-label">Cần API key để dùng gia sư</div>
        <p>Gia sư dùng Claude API hoặc Gemini API (Gemini có gói miễn phí). Tạo key tại <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> (Gemini) hoặc <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Claude Console</a>, sau đó nhập vào <a href="#/ca-nhan">Cá nhân → Cài đặt</a>. Key chỉ lưu trên thiết bị này.</p>
        <p class="muted small">Các phần Học, Tra cứu, Ôn luyện không cần API key và dùng được khi không có mạng.</p></section>` : ""}
      ${focusId && kb.byId.has(focusId) ? `<p class="focus">Đang hỏi về: ${conceptLink(focusId)}</p>` : ""}
      <div id="log" class="log" aria-live="polite"></div>
      <form id="form" class="composer">
        <textarea id="msg" rows="2" placeholder="${hasKey ? "Đặt câu hỏi về môn học…" : "Nhập API key để bắt đầu"}" ${hasKey ? "" : "disabled"}></textarea>
        <button class="btn" id="send" ${hasKey ? "" : "disabled"}>Gửi</button>
      </form>
    </div>`;

  const log = $("#log");
  const renderMsg = (m) => {
    if (m.role === "user") return `<div class="msg user"><p>${esc(m.text)}</p></div>`;
    const v = m.check || {};
    const warn = v.unknown?.length ? `<p class="warn small">Câu trả lời nhắc tới mã khái niệm không có trong kho: ${v.unknown.map(esc).join(", ")}. Cần kiểm tra lại.</p>` : "";
    return `<div class="msg bot"><div class="prose">${renderMarkdown(m.text || "", { link: tutorLink })}</div>${warn}
      ${m.refs?.length ? `<details class="refs"><summary>Kho kiến thức đã dùng (${m.refs.length})</summary><div class="chips">${m.refs.map((x) => conceptLink(x)).join("")}</div></details>` : ""}</div>`;
  };
  const renderLog = () => {
    log.innerHTML = chat.messages.length
      ? chat.messages.map(renderMsg).join("")
      : `<div class="suggest"><p class="muted">Gợi ý câu hỏi:</p>${(focusId && kb.byId.has(focusId) ? [`Giải thích khái niệm ${kb.byId.get(focusId).title} và cho một ví dụ.`, `Khi viết bài thi về ${kb.byId.get(focusId).title}, cần những từ khóa nào?`] : SUGGEST).map((s) => `<button class="chip suggest-chip">${esc(s)}</button>`).join("")}</div>`;
    log.querySelectorAll(".suggest-chip").forEach((b) => (b.onclick = () => { $("#msg").value = b.textContent; $("#msg").focus(); }));
    window.scrollTo(0, document.body.scrollHeight);
  };
  renderLog();

  $("#chatPick").onchange = (e) => { location.hash = e.target.value ? `#/gia-su?c=${e.target.value}` : "#/gia-su"; };
  const del = $("#delChat");
  if (del) del.onclick = () => { if (confirm("Xóa cuộc trò chuyện này khỏi thiết bị?")) { store.deleteChat(chat.id); location.hash = "#/gia-su"; } };

  $("#msg").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer:fine)").matches) { e.preventDefault(); $("#form").requestSubmit(); } });
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const q = $("#msg").value.trim();
    if (!q) return;
    $("#msg").value = "";
    $("#send").disabled = true;
    if (!chat.title) chat.title = q.slice(0, 48);
    chat.messages.push({ role: "user", text: q });
    renderLog();
    const holder = document.createElement("div");
    holder.className = "msg bot pending";
    holder.innerHTML = `<div class="prose"><p class="muted">Đang tra kho kiến thức và soạn câu trả lời…</p></div>`;
    log.appendChild(holder);
    let acc = "";
    try {
      // Lịch sử gửi lại: câu hỏi kèm ngữ cảnh đã dùng, và các khối gốc của câu trả lời.
      const hist = [];
      for (const m of chat.messages.slice(0, -1)) {
        if (m.role === "user") hist.push({ role: "user", text: m.sent || m.text });
        else hist.push({ role: "assistant", text: m.text, blocks: m.provider === "gemini" ? null : m.blocks });
      }
      const res = await ask({
        kb, history: hist, question: q, focusId,
        onText: (t) => { acc += t; holder.querySelector(".prose").innerHTML = renderMarkdown(acc, { link: tutorLink }); },
      });
      chat.messages[chat.messages.length - 1].sent = res.userContent;
      chat.messages.push({ role: "assistant", provider: res.provider, text: res.text, blocks: res.blocks, refs: res.contextIds, check: verifyAnswer(res.text, res.contextIds, kb) });
      chat.at = today();
      store.saveChat(chat);
      if (!params.get("c")) window.history.replaceState(null, "", `#/gia-su?c=${chat.id}`);
    } catch (err) {
      chat.messages.pop();
      holder.innerHTML = `<p class="error">${esc(err.message)}</p>`;
      $("#msg").value = q;
      $("#send").disabled = false;
      return;
    }
    renderLog();
    $("#send").disabled = false;
  };
}

// ---------------------------------------------------------------- Màn hình: Cá nhân và cài đặt
function viewMe() {
  setHeader("Cá nhân");
  setTab("ca-nhan");
  const st = store.get();
  const seen = Object.values(st.progress).filter((p) => p.seen).length;
  const und = Object.values(st.progress).filter((p) => p.understood).length;
  const quizDone = Object.values(st.quiz);
  const acc = quizDone.length ? Math.round((quizDone.filter((q) => q.ok).length / quizDone.length) * 100) : 0;
  const s = store.settings();
  view.innerHTML = `
    <div class="page">
      <section class="stats">
        <div><strong>${st.streak.days || 0}</strong><span>ngày liên tiếp</span></div>
        <div><strong>${und}/${kb.concepts.length}</strong><span>khái niệm đã hiểu</span></div>
        <div><strong>${seen}</strong><span>khái niệm đã đọc</span></div>
        <div><strong>${quizDone.length ? acc + "%" : "—"}</strong><span>tỷ lệ đúng (${quizDone.length} câu)</span></div>
      </section>
      <h2>Tiến độ theo chương</h2>
      <ul class="plain progress-list">${kb.chapters.map((ch) => { const p = chapterProgress(ch); return `<li><a href="#/c/${ch.id}">Chương ${ch.number}</a>${bar(p.pct)}<span class="muted small">${p.pct}%</span></li>`; }).join("")}</ul>

      <h2>Cài đặt</h2>
      <div class="form">
        <label>Giao diện
          <select id="theme"><option value="auto">Theo thiết bị</option><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
        <label>Cỡ chữ
          <select id="font"><option value="0.9">Nhỏ</option><option value="1">Vừa</option><option value="1.12">Lớn</option><option value="1.25">Rất lớn</option></select></label>
        <label>Phạm vi trả lời của gia sư
          <select id="scope"><option value="mo">Mọi câu hỏi (ưu tiên môn học)</option><option value="mon">Chỉ môn Kinh tế vĩ mô</option></select></label>
        <label>Nhà cung cấp AI cho gia sư
          <select id="provider">${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join("")}</select></label>
        ${s.provider === "gemini"
          ? `<label>Model Gemini
              <input id="gmodel" list="gmodels" value="${esc(s.geminiModel || GEMINI_DEFAULT)}" spellcheck="false"><datalist id="gmodels"></datalist></label>`
          : `<label>Model Claude
              <select id="model">${MODELS.map((m) => `<option value="${m.id}">${m.name} – ${m.note}</option>`).join("")}</select></label>`}
        <label>${s.provider === "gemini" ? "Gemini" : "Claude"} API key
          <input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="${store.apiKey() ? "Đã lưu (nhập để thay)" : PROVIDERS[s.provider].keyHint}"></label>
        <div class="actions"><button class="btn" id="saveKey">Lưu key</button>${store.apiKey() ? `<button class="btn btn-ghost" id="delKey">Xóa key</button>` : ""}${s.provider === "gemini" && store.apiKey() ? `<button class="btn btn-ghost" id="testKey">Kiểm tra key</button>` : ""}</div>
        <p class="small" id="keyStatus"></p>
        <p class="muted small">Lấy key tại <a href="${PROVIDERS[s.provider].keyUrl}" target="_blank" rel="noopener">${PROVIDERS[s.provider].keyUrl.replace("https://", "")}</a>. Key chỉ lưu trong trình duyệt của thiết bị này và chỉ được gửi tới máy chủ của ${s.provider === "gemini" ? "Google" : "Anthropic"} khi bạn hỏi gia sư. Không chia sẻ thiết bị đang lưu key.
        ${s.provider === "gemini" ? "Gói miễn phí của Gemini giới hạn số lượt mỗi phút và mỗi ngày; Google có thể dùng nội dung gửi qua gói miễn phí để cải thiện sản phẩm, vì vậy không nhập thông tin cá nhân vào câu hỏi." : "Chi phí tính vào tài khoản Claude Console; nên đặt hạn mức chi tiêu."}</p>
      </div>

      <h2>Dữ liệu</h2>
      <div class="actions">
        <button class="btn btn-ghost" id="export">Sao lưu tiến độ</button>
        <label class="btn btn-ghost">Khôi phục từ tệp<input type="file" id="import" accept="application/json" hidden></label>
        <button class="btn btn-ghost" id="reset">Xóa toàn bộ tiến độ</button>
      </div>

      <h2>Về kho kiến thức</h2>
      <ul class="plain links">
        <li><a href="#/dinh-chinh">Các điểm đính chính so với bài ghi</a></li>
        <li><a href="#/nguon">Nguồn tài liệu và thứ tự ưu tiên</a></li>
        <li><a href="https://github.com/${REPO}" target="_blank" rel="noopener">Mã nguồn và kho kiến thức trên GitHub</a></li>
      </ul>
      <p class="muted small">Phiên bản dữ liệu ${kb.version} · biên dịch ${kb.builtAt} · ${kb.concepts.length} khái niệm · ${kb.exercises.length} bài tập. <button class="linklike" id="checkUpdate">Kiểm tra cập nhật</button></p>
    </div>`;
  $("#theme").value = s.theme; $("#font").value = String(s.font); $("#provider").value = s.provider; $("#scope").value = s.scope || "mo";
  $("#scope").onchange = (e) => { store.setSetting("scope", e.target.value); toast("Đã đổi phạm vi trả lời."); };
  if ($("#model")) { $("#model").value = s.model; $("#model").onchange = (e) => { store.setSetting("model", e.target.value); toast("Đã đổi model."); }; }
  if ($("#gmodel")) $("#gmodel").onchange = (e) => { store.setSetting("geminiModel", e.target.value.trim() || GEMINI_DEFAULT); toast("Đã đổi model Gemini."); };
  $("#provider").onchange = (e) => { store.setSetting("provider", e.target.value); viewMe(); };
  const tk = $("#testKey");
  if (tk) tk.onclick = async () => {
    const st2 = $("#keyStatus");
    st2.textContent = "Đang kiểm tra…";
    try {
      const models = await listGeminiModels(store.apiKey());
      $("#gmodels").innerHTML = models.map((m) => `<option value="${esc(m)}">`).join("");
      const cur = store.settings().geminiModel || GEMINI_DEFAULT;
      st2.textContent = `Key hợp lệ. ${models.length} model dùng được.` + (models.includes(cur) ? ` Model "${cur}" có sẵn.` : ` Chưa thấy "${cur}" trong danh sách; chạm ô Model để chọn model khác.`);
    } catch (err) { st2.textContent = err.message; }
  };
  $("#theme").onchange = (e) => { store.setSetting("theme", e.target.value); applySettings(); };
  $("#font").onchange = (e) => { store.setSetting("font", Number(e.target.value)); applySettings(); };
  $("#saveKey").onclick = () => {
    const v = $("#key").value.trim();
    if (!v) return toast("Chưa nhập key.");
    const pv = PROVIDERS[store.settings().provider];
    // Chỉ cảnh báo khi định dạng lạ, không chặn: nhà cung cấp có thể đổi định dạng key.
    if (!pv.keyRe.test(v) && !confirm(`Key này không giống định dạng thường gặp (${pv.keyHint}). Vẫn lưu?`)) return;
    store.setApiKey(v); $("#key").value = ""; toast("Đã lưu API key trên thiết bị."); viewMe();
  };
  const dk = $("#delKey"); if (dk) dk.onclick = () => { store.setApiKey(""); toast("Đã xóa API key."); viewMe(); };
  $("#export").onclick = () => {
    const blob = new Blob([store.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `vimo-sao-luu-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#import").onchange = async (e) => {
    try { store.importJSON(await e.target.files[0].text()); toast("Đã khôi phục tiến độ."); viewMe(); }
    catch (err) { toast(err.message); }
  };
  $("#reset").onclick = () => { if (confirm("Xóa toàn bộ tiến độ, thẻ ghi nhớ và lịch sử trò chuyện trên thiết bị này? Không thể hoàn tác.")) { store.reset(); viewMe(); } };
  $("#checkUpdate").onclick = async () => { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); toast(r?.waiting ? "Có phiên bản mới." : "Đang dùng phiên bản mới nhất."); };
}

function viewErrata() {
  setHeader("Đính chính", { back: true });
  setTab("ca-nhan");
  const doc = new DOMParser();
  const items = kb.concepts
    .map((c) => ({ c, boxes: [...doc.parseFromString(c.html, "text/html").querySelectorAll(".callout-dinh-chinh")].map((n) => n.innerHTML) }))
    .filter((x) => x.boxes.length);
  view.innerHTML = `<div class="page"><h1>Đính chính so với bài ghi</h1>
    <p class="lead">Khi đối chiếu bài ghi với slide và giáo trình, ứng dụng phát hiện ${items.reduce((n, x) => n + x.boxes.length, 0)} điểm sai hoặc chưa chính xác. Nội dung trong ứng dụng đã được sửa; danh sách dưới đây giúp bạn sửa lại vở ghi.</p>
    ${items.map(({ c, boxes }) => `<section class="errata"><h2><a href="#/k/${c.id}">${esc(c.title)}</a> <span class="muted small">Chương ${kb.chapterById.get(c.chapter).number}</span></h2>${boxes.map((b) => `<aside class="callout callout-dinh-chinh">${b}</aside>`).join("")}</section>`).join("")}</div>`;
}

function viewSources() {
  setHeader("Nguồn tài liệu", { back: true });
  setTab("ca-nhan");
  const order = ["P0", "P1", "P2", "P3"];
  const label = { P0: "P0 – Chuẩn của lớp (slide, bài ghi)", P1: "P1 – Giáo trình, sách bài tập", P2: "P2 – Tài liệu tham khảo", P3: "P3 – Nội dung biên soạn bổ sung" };
  view.innerHTML = `<div class="page"><h1>Nguồn tài liệu</h1>
    <p class="lead">Khi các nguồn khác nhau, nguồn có mức ưu tiên cao hơn được dùng làm chuẩn để trả lời bài thi. Tài liệu gốc không được đưa lên ứng dụng; nội dung đã được diễn đạt lại và ghi rõ vị trí tham chiếu.</p>
    ${order.map((p) => { const list = Object.entries(kb.sources).filter(([, s]) => s.priority === p); return list.length ? `<h2>${label[p]}</h2><ul class="plain sources-list">${list.map(([code, s]) => `<li><strong>${esc(s.title)}</strong> <span class="muted small">${code} · ${esc(s.kind)}</span>${s.note ? `<br><span class="muted small">${esc(s.note)}</span>` : ""}</li>`).join("")}</ul>` : ""; }).join("")}</div>`;
}

function viewNotFound() {
  setHeader("Không tìm thấy", { back: true });
  view.innerHTML = `<div class="page center"><h1>Không tìm thấy trang</h1><a class="btn" href="#/">Về trang chủ</a></div>`;
}

// ---------------------------------------------------------------- Điều hướng
const scrollPos = new Map();
let currentHash = null;

function route() {
  if (currentHash) scrollPos.set(currentHash, window.scrollY);
  const hash = location.hash || "#/";
  currentHash = hash;
  $("#sheet").hidden = true;
  const [path, qs] = hash.slice(1).split("?");
  const params = new URLSearchParams(qs || "");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const [a, b, c] = parts;
  if (!a) viewHome();
  else if (a === "c") viewChapter(b);
  else if (a === "k") viewConcept(b);
  else if (a === "tra-cuu") viewSearch(params.get("q") || "");
  else if (a === "on-luyen") viewPractice();
  else if (a === "quiz") viewQuiz(b, c);
  else if (a === "the") viewCards();
  else if (a === "gia-su") viewTutor(params);
  else if (a === "ca-nhan") viewMe();
  else if (a === "dinh-chinh") viewErrata();
  else if (a === "nguon") viewSources();
  else viewNotFound();
  requestAnimationFrame(() => window.scrollTo(0, a === "gia-su" ? document.body.scrollHeight : scrollPos.get(hash) || 0));
}

function applySettings() {
  const s = store.settings();
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.style.setProperty("--fs", s.font);
}

// Chạm vào liên kết trong bài đọc → xem nhanh; liên kết trong danh sách → mở trang.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a.wl");
  if (!a || !a.closest(".prose, .box-def, .box-simple, .box-explain, .question")) return;
  if (a.closest(".chat")) return; // trong khung trò chuyện mở thẳng trang
  const id = decodeURIComponent(a.getAttribute("href").replace("#/k/", ""));
  if (!kb.byId.has(id)) return;
  e.preventDefault();
  openPreview(id);
});

$("#back").onclick = () => (history.length > 1 ? history.back() : (location.hash = "#/"));

// ---------------------------------------------------------------- Cập nhật ứng dụng (service worker)
function setupUpdates() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const offer = () => {
      const bar = $("#update");
      bar.hidden = false;
      $("#updateBtn").onclick = () => reg.waiting && reg.waiting.postMessage("skipWaiting");
    };
    if (reg.waiting) offer();
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(); });
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

// ---------------------------------------------------------------- Khởi động
(async function start() {
  applySettings();
  try {
    kb = await loadKB();
  } catch (e) {
    view.innerHTML = `<div class="page center"><h1>Không tải được dữ liệu</h1><p class="lead">Kiểm tra kết nối mạng ở lần mở đầu tiên. Sau đó ứng dụng dùng được khi không có mạng.</p></div>`;
    return;
  }
  window.addEventListener("hashchange", route);
  route();
  setupUpdates();
})();
