// Service worker: học ngoại tuyến và cập nhật phiên bản.
// VERSION được script build tự cập nhật mỗi khi nội dung thay đổi, nhờ đó điện thoại nhận bản mới.
const VERSION = "d48319c3a5";
const CACHE = `vimo-${VERSION}`;
const CDN_CACHE = "vimo-cdn";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./js/app.js",
  "./js/md.js",
  "./js/search.js",
  "./js/store.js",
  "./js/tutor.js",
  "./data/kb.json",
  "./prompts/tutor.md",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("vimo-") && k !== CACHE && k !== CDN_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Không can thiệp vào lời gọi API Claude.
  if (url.hostname.endsWith("anthropic.com") || url.hostname.endsWith("googleapis.com")) return;

  // Thư viện tải từ CDN (SDK của gia sư): lưu lại để lần sau tải nhanh.
  if (url.hostname === "esm.sh") {
    event.respondWith(
      caches.open(CDN_CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Tài nguyên của ứng dụng: lấy từ bộ nhớ đệm của đúng phiên bản; thiếu thì tải mạng.
  event.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const shell = await c.match("./index.html");
        if (shell) return shell;
      }
      const res = await fetch(req);
      if (res.ok && url.pathname.includes("/icons/")) c.put(req, res.clone());
      return res;
    })
  );
});
