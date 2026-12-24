const V='closet-v30';
const FILES=['./','index.html','styles.css','lang.js','pending.js','units.js','types.js','returned.js','models.js','groups.js','sizes.js','label.js','private.js','location.js','review.js','marks.js','pieces.js','tries.js','fillmarks.js','edit.js','app.js','manifest.webmanifest','vendor/html5-qrcode.min.js','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))));self.clients.claim();});
// Network first, so a new version shows as soon as you're online; the cached copy keeps it working offline.
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=='GET')return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
