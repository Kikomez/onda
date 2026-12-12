// Onda sin conexión: guarda una copia de la propia app para que abra en modo avión.
// Los recursos se actualizan en conjunto al activar la versión.
// El audio no pasa por aquí: lo descargado vive en el almacén del dispositivo (IndexedDB).
const APP='onda-app-v16',IMG='onda-img-v1';
const SHELL=['./','index.html','app.js?v=16','fx.js?v=16','tags.js?v=16','preferences.css?v=16','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('onda-')&&k!==APP&&k!==IMG).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

self.addEventListener('message',e=>{if(e.data==='activar')e.waitUntil(self.skipWaiting())});
// Todos los archivos de una versión se instalan juntos.
async function appFirst(req){
  const c=await caches.open(APP);
  const hit=await c.match(req,{ignoreSearch:req.mode==='navigate'});
  if(hit)return hit;
  try{
    const r=await fetch(req);
    if(r.ok||req.mode!=='navigate')return r;
    return await c.match('index.html')||r;
  }catch{
    return (req.mode==='navigate'&&await c.match('index.html'))||Response.error();
  }
}
async function cacheFirst(req,name,max){
  const c=await caches.open(name),hit=await c.match(req);
  if(hit)return hit;
  const r=await fetch(req);
  if(r.ok||r.type==='opaque'){c.put(req,r.clone());if(max)c.keys().then(k=>{if(k.length>max)k.slice(0,k.length-max).forEach(x=>c.delete(x))})}
  return r;
}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||req.headers.has('range'))return;
  const u=new URL(req.url);
  if(u.origin===location.origin){
    if(u.pathname.endsWith('sw.js'))return;
    e.respondWith(appFirst(req));
  }else if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(cacheFirst(req,APP));
  }else if(req.destination==='image'){
    // logos y portadas: para que lo descargado tenga su carátula también sin conexión
    e.respondWith(cacheFirst(req,IMG,400).catch(()=>Response.error()));
  }
});

