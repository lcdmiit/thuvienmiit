/* Service worker của Thư viện số Liên Chi đoàn MIIT.
   Chỉ lưu phần khung của website (cùng địa chỉ). Dữ liệu Supabase và Google không đi qua đây.
   Luôn thử tải bản mới trước, chỉ dùng bản lưu khi mất mạng, nên cập nhật file trên GitHub có hiệu lực ngay. */
var VER = "thuvien-v1";
var SHELL = [
  "./", "index.html", "css/style.css", "js/config.js", "js/defaults.js", "js/i18n.js", "js/app.js",
  "assets/favicon.svg", "assets/logo-mark.svg", "assets/lcd-miit-logo.jpg", "assets/icon-192.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () { /* thiếu file thì bỏ qua */ }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VER; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === "basic") {
        var copy = res.clone();
        caches.open(VER).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error());
      });
    })
  );
});
