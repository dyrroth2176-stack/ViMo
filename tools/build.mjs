// Biên dịch kho kiến thức (knowledge/*.md) thành data/kb.json cho ứng dụng.
// Đồng thời kiểm tra: id trùng, liên kết hỏng, quan hệ trỏ tới khái niệm không tồn tại,
// trạng thái sai, nguồn không khai báo, đáp án trắc nghiệm không hợp lệ.
//
//   node tools/build.mjs          biên dịch + kiểm tra (lỗi → thoát mã 1)
//   node tools/build.mjs --check  chỉ kiểm tra, không ghi file

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { renderMarkdown, wikiLinks } from "../js/md.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK_ONLY = process.argv.includes("--check");
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

export const RELATIONS = {
  requires: "Cần học trước",
  part_of: "Là bộ phận của",
  calculated_by: "Được tính từ",
  affects: "Tác động tới",
  contrasts: "Cần phân biệt với",
  applied_in: "Được vận dụng trong",
  related: "Liên quan",
};
export const STATUSES = ["draft", "checked", "approved", "supplementary"];
const LEVELS = ["nho", "hieu", "van-dung", "phan-tich"];
const TYPES = ["mcq", "tf", "calc", "essay"];

// ---------- Đọc front matter (tập con YAML) ----------
function parseValue(v) {
  v = v.trim();
  if (v === "") return "";
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (!inner) return [];
    return splitTop(inner).map((x) => unquote(x.trim())).filter(Boolean);
  }
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return unquote(v);
}
function splitTop(s) {
  const out = []; let cur = ""; let q = null;
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === ",") { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}
function unquote(s) {
  return (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")) ? s.slice(1, -1) : s;
}
function parseFrontMatter(text, where) {
  const obj = {};
  let lastKey = null;
  for (const raw of text.split("\n")) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const item = raw.match(/^\s+-\s+(.*)$/);
    if (item && lastKey) {
      if (!Array.isArray(obj[lastKey])) obj[lastKey] = [];
      obj[lastKey].push(unquote(item[1].trim()));
      continue;
    }
    const kv = raw.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) { err(where, `không đọc được dòng front matter: "${raw}"`); continue; }
    lastKey = kv[1];
    obj[kv[1]] = parseValue(kv[2]);
  }
  return obj;
}
function splitBlocks(file) {
  const text = readFileSync(file, "utf8").replace(/\r\n?/g, "\n");
  const parts = text.split(/^---\s*$/m);
  const blocks = [];
  for (let i = 1; i + 1 < parts.length; i += 2) blocks.push({ fm: parts[i], body: parts[i + 1].trim() });
  if (parts[0].trim()) err(file, "có nội dung trước khối --- đầu tiên");
  return blocks;
}
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const rel = (f) => f.replace(ROOT, "").replace(/\\/g, "/").replace(/^\//, "");

// ---------- Nguồn ----------
const sources = JSON.parse(readFileSync(join(ROOT, "knowledge/sources.json"), "utf8"));

// ---------- Chương ----------
const chapters = splitBlocks(join(ROOT, "knowledge/chapters.md")).map(({ fm, body }) => {
  const c = parseFrontMatter(fm, "chapters.md");
  return { id: c.id, number: c.number, title: c.title, summary: c.summary || "", lessons: list(c.lessons), body };
});
const chapterIds = new Set(chapters.map((c) => c.id));

// ---------- Khái niệm ----------
const concepts = [];
const cdir = join(ROOT, "knowledge/concepts");
for (const f of readdirSync(cdir).filter((x) => x.endsWith(".md")).sort()) {
  const file = join(cdir, f);
  for (const { fm, body } of splitBlocks(file)) {
    const c = parseFrontMatter(fm, rel(file));
    const where = `${rel(file)} [${c.id || "?"}]`;
    if (!c.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id)) err(where, "id thiếu hoặc sai quy ước (chữ thường, không dấu, nối bằng -)");
    if (!c.title) err(where, "thiếu title");
    if (!chapterIds.has(c.chapter)) err(where, `chapter "${c.chapter}" không tồn tại`);
    if (!STATUSES.includes(c.status)) err(where, `status "${c.status}" không hợp lệ (${STATUSES.join(", ")})`);
    if (!c.definition) err(where, "thiếu definition (định nghĩa theo bài giảng)");
    const srcs = list(c.sources);
    if (c.status !== "draft" && c.status !== "supplementary" && srcs.length === 0) err(where, "đã đối chiếu nhưng chưa có nguồn");
    for (const s of srcs) {
      const code = s.split(/\s/)[0];
      if (!sources[code]) err(where, `mã nguồn "${code}" chưa khai báo trong sources.json`);
    }
    const relations = {};
    for (const r of Object.keys(RELATIONS)) relations[r] = list(c[r]);
    concepts.push({
      id: c.id,
      title: c.title,
      short: c.short || "",
      aliases: list(c.aliases),
      chapter: c.chapter,
      status: c.status,
      definition: c.definition,
      simple: c.simple || "",
      keywords: list(c.keywords),
      sources: srcs,
      relations,
      body,
      file: rel(file),
    });
  }
}
const byId = new Map();
for (const c of concepts) {
  if (byId.has(c.id)) err(c.file, `id "${c.id}" bị trùng (đã có ở ${byId.get(c.id).file})`);
  byId.set(c.id, c);
}

// Kiểm tra quan hệ và liên kết wiki, đồng thời dựng liên kết ngược.
const backlinks = new Map(concepts.map((c) => [c.id, new Set()]));
for (const c of concepts) {
  for (const [r, targets] of Object.entries(c.relations)) {
    for (const t of targets) {
      if (!byId.has(t)) err(`${c.file} [${c.id}]`, `quan hệ ${r} → "${t}" không tồn tại`);
      else if (t === c.id) err(`${c.file} [${c.id}]`, `quan hệ ${r} trỏ về chính nó`);
      else backlinks.get(t).add(c.id);
    }
  }
  for (const t of wikiLinks(c.body + " " + c.definition + " " + c.simple)) {
    if (!byId.has(t)) err(`${c.file} [${c.id}]`, `liên kết [[${t}]] không tồn tại`);
    else if (t !== c.id) backlinks.get(t).add(c.id);
  }
}

// Chương: bài học phải trỏ tới khái niệm có thật; khái niệm nên nằm trong lộ trình.
const inLessons = new Set();
for (const ch of chapters) {
  for (const id of ch.lessons) {
    if (!byId.has(id)) err(`chapters.md [${ch.id}]`, `bài học "${id}" không tồn tại`);
    else if (byId.get(id).chapter !== ch.id) warn(`chapters.md [${ch.id}]`, `"${id}" thuộc chương ${byId.get(id).chapter}`);
    inLessons.add(id);
  }
  for (const t of wikiLinks(ch.body)) if (!byId.has(t)) err(`chapters.md [${ch.id}]`, `liên kết [[${t}]] không tồn tại`);
}
for (const c of concepts) if (!inLessons.has(c.id)) warn(c.file, `"${c.id}" chưa có trong lộ trình chương`);

// ---------- Bài tập ----------
const exercises = [];
const edir = join(ROOT, "knowledge/exercises");
for (const f of readdirSync(edir).filter((x) => x.endsWith(".md")).sort()) {
  const file = join(edir, f);
  for (const { fm, body } of splitBlocks(file)) {
    const e = parseFrontMatter(fm, rel(file));
    const where = `${rel(file)} [${e.id || "?"}]`;
    if (!e.id) err(where, "thiếu id");
    if (!TYPES.includes(e.type)) err(where, `type "${e.type}" không hợp lệ`);
    if (!LEVELS.includes(e.level)) err(where, `level "${e.level}" không hợp lệ`);
    if (!chapterIds.has(e.chapter)) err(where, `chapter "${e.chapter}" không tồn tại`);
    for (const id of list(e.concepts)) if (!byId.has(id)) err(where, `khái niệm "${id}" không tồn tại`);
    const src = list(e.source);
    for (const s of src) if (!sources[s.split(/\s/)[0]]) err(where, `mã nguồn "${s}" chưa khai báo`);
    const sec = { question: [] };
    let cur = "question";
    for (const line of body.split("\n")) {
      const m = line.match(/^@@\s*(choices|answer|explain|rubric)\s*$/);
      if (m) { cur = m[1]; sec[cur] = []; continue; }
      sec[cur].push(line);
    }
    const choices = (sec.choices || []).map((l) => l.match(/^([A-D])\.\s+(.*)$/)).filter(Boolean).map((m) => ({ key: m[1], text: m[2] }));
    const answer = (sec.answer || []).join("\n").trim();
    if (e.type === "mcq") {
      if (choices.length < 2) err(where, "trắc nghiệm cần ít nhất 2 phương án");
      if (!choices.some((c) => c.key === answer)) err(where, `đáp án "${answer}" không có trong các phương án`);
    }
    if (e.type === "tf" && !["Đúng", "Sai"].includes(answer)) err(where, 'câu đúng/sai cần đáp án "Đúng" hoặc "Sai"');
    if (!sec.explain || !sec.explain.join("").trim()) err(where, "thiếu lời giải (@@ explain)");
    exercises.push({
      id: e.id, chapter: e.chapter, type: e.type, level: e.level, concepts: list(e.concepts), source: src,
      question: renderMarkdown(sec.question.join("\n").trim(), { link: linkHtml }),
      questionText: sec.question.join(" ").replace(/\s+/g, " ").trim(),
      choices: choices.map((c) => ({ key: c.key, html: renderMarkdown(c.text, { link: linkHtml }).replace(/^<p>|<\/p>$/g, "") })),
      answer,
      explain: renderMarkdown((sec.explain || []).join("\n").trim(), { link: linkHtml }),
      rubric: renderMarkdown((sec.rubric || []).join("\n").trim(), { link: linkHtml }),
    });
  }
}
const exIds = new Set();
for (const e of exercises) { if (exIds.has(e.id)) err(e.id, "id bài tập bị trùng"); exIds.add(e.id); }

function linkHtml(id, text) {
  const c = byId.get(id);
  const label = text || (c ? c.title : id);
  return `<a class="wl${c ? "" : " wl-missing"}" href="#/k/${encodeURIComponent(id)}">${label.replace(/</g, "&lt;")}</a>`;
}

// ---------- Báo cáo ----------
for (const w of warnings) console.warn("  cảnh báo  " + w);
if (errors.length) {
  for (const e of errors) console.error("  LỖI      " + e);
  console.error(`\n${errors.length} lỗi. Chưa ghi dữ liệu.`);
  process.exit(1);
}

const out = {
  chapters: chapters.map((ch) => ({ ...ch, body: renderMarkdown(ch.body, { link: linkHtml }) })),
  concepts: concepts.map(({ body, ...c }) => ({
    ...c,
    definitionHtml: renderMarkdown(c.definition, { link: linkHtml }).replace(/^<p>|<\/p>$/g, ""),
    simpleHtml: renderMarkdown(c.simple, { link: linkHtml }).replace(/^<p>|<\/p>$/g, ""),
    html: renderMarkdown(body, { link: linkHtml }),
    text: body.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || byId.get(a)?.title || a).replace(/[#*>`|]/g, " ").replace(/\s+/g, " ").trim(),
    backlinks: [...backlinks.get(c.id)].sort(),
  })),
  exercises,
  sources,
  relations: RELATIONS,
};
const json = JSON.stringify(out);
// Phiên bản = dấu vân tay của dữ liệu và mọi tệp giao diện, để service worker nhận ra bản mới.
const SHELL_FILES = ["index.html", "manifest.webmanifest", "css/app.css", "js/app.js", "js/md.js", "js/search.js", "js/store.js", "js/tutor.js", "prompts/tutor.md"];
const hasher = createHash("sha256").update(json);
for (const f of SHELL_FILES) if (existsSync(join(ROOT, f))) hasher.update(readFileSync(join(ROOT, f)));
const version = hasher.digest("hex").slice(0, 10);
out.version = version;
out.builtAt = new Date().toISOString().slice(0, 10);

const stats = `${chapters.length} chương · ${concepts.length} khái niệm · ${exercises.length} bài tập · ${concepts.filter((c) => c.status === "checked" || c.status === "approved").length} đã đối chiếu nguồn`;
if (CHECK_ONLY) {
  console.log(`Kiểm tra đạt: ${stats}`);
} else {
  writeFileSync(join(ROOT, "data/kb.json"), JSON.stringify(out));
  const swPath = join(ROOT, "sw.js");
  if (existsSync(swPath)) {
    const sw = readFileSync(swPath, "utf8").replace(/const VERSION = "[^"]*";/, `const VERSION = "${version}";`);
    writeFileSync(swPath, sw);
  }
  console.log(`Đã biên dịch (phiên bản ${version}): ${stats}`);
}
