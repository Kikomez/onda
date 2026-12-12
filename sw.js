// Onda sin conexión: guarda una copia de la propia app para que abra en modo avión.
// La app se pide primero a internet (así las actualizaciones llegan enseguida) y, si no hay red, sale de la copia.
// El audio no pasa por aquí: lo descargado vive en el almacén del dispositivo (IndexedDB).
const APP='onda-app-v3',IMG='onda-img-v1';
const SHELL=['./','index.html','app.js','fx.js','tags.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('onda-')&&k!==APP&&k!==IMG).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

function timeout(ms){return new Promise((_,ko)=>setTimeout(()=>ko(new Error('lento')),ms))}
async function appFirst(req){
  const c=await caches.open(APP);
  try{
    const r=await Promise.race([fetch(req),timeout(4000)]);
    if(r.ok)c.put(req,r.clone());
    return r;
  }catch{
    const hit=await c.match(req,{ignoreSearch:true})||(req.mode==='navigate'?await c.match('index.html')||await c.match('./'):null);
    if(hit)return hit;
    throw new Error('sin conexión');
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
