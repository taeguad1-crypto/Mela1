// 사랑방 관리자 PWA — 셸만 캐시한다. 관리 API는 절대 캐시하지 않는다.
const C = "sb-admin-v1";
const SHELL = ["/admin/", "/admin/manifest.webmanifest", "/admin/icon-192.png", "/admin/icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.pathname.indexOf("/.netlify/functions/") > -1) return;
  if (u.pathname.indexOf("/admin/") !== 0) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).catch(() => caches.match("/admin/"))));
});
