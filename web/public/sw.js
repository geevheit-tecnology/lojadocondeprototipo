const CACHE = "conde-offline-v2";
self.addEventListener("install", event => {event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(["/offline.html","/icon-192.png","/icon-512.png"])))});
self.addEventListener("activate", event => {event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("conde-offline-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// No catalog, orders, checkout, admin, or API responses are cached.
self.addEventListener("fetch", event=>{const url=new URL(event.request.url);if(event.request.method!=="GET"||url.origin!==self.location.origin)return;if(event.request.mode==="navigate")event.respondWith(fetch(event.request).catch(()=>caches.match("/offline.html")))});
self.addEventListener("message",event=>{if(event.data?.type==="ACTIVATE_UPDATE")self.skipWaiting()});
