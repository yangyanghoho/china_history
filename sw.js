// 离线缓存与版本控制
// 更新任何文件（内容、样式、脚本、图标）后，把 VERSION 改大，
// 已安装的用户下次打开时会自动下载新版本，并提示“点此刷新”。
const VERSION = "biannian-v1.0.0";
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./css/style.css", "./js/app.js", "./js/data.js",
  "./icons/icon.svg", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable.png",
];

self.addEventListener("install", (e) => {
  // cache: "reload" 绕过 HTTP 缓存，确保新版本拿到的是新文件
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("biannian-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "version" && e.source) e.source.postMessage({ type: "version", version: VERSION });
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // 页面：网络优先，断网时用缓存
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const c = res.clone(); caches.open(VERSION).then((x) => x.put("./index.html", c)); }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // 静态资源：缓存优先（同一版本内文件不变），未命中再走网络并写入缓存
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const c = res.clone(); caches.open(VERSION).then((x) => x.put(req, c)); }
      return res;
    }))
  );
});
