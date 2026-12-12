// Onda sin conexión: guarda una copia de la propia app para que abra en modo avión.
// Las actualizaciones son automáticas: con conexión, la app se pide primero a internet (así llega lo publicado) y la copia
// se renueva; sin conexión, o si internet tarda más de 4 s, sale de la copia.
// El audio no pasa por aquí: lo descargado vive en el almacén del dispositivo (IndexedDB).
//
// CADA ACTUALIZACIÓN PUBLICADA lleva versión y fecha nuevas (ver README, «Publicar una versión»):
//   app.js → VERSION y FECHA · index.html → ?v= de los recursos · aquí → APP y los ?v= de SHELL.
const APP='onda-app-v2200',IMG='onda-img-v2';
const SHELL=['./','icons/monochrome-512.png','index.html','music.js?v=2200','app.js?v=2200','fx.js?v=2200','tags.js?v=2200','deck.js?v=2200','programa.js?v=2200','preferences.css?v=2200','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
for(const id of ['original','claro','oscuro','oled','glass','retro']){
  for(const size of [32,192])SHELL.push('icons/'+id+'/logo-'+size+'.png');
  if(id!=='original')SHELL.push('manifest-'+id+'.webmanifest');
  for(const size of [32,180,192,512,'maskable'])SHELL.push('icons/'+id+'/'+size+'.png');
}

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('onda-')&&k!==APP&&k!==IMG).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='activar')e.waitUntil(self.skipWaiting())});

const timeout=ms=>new Promise((_,ko)=>setTimeout(()=>ko(new Error('lento')),ms));
async function appFirst(req){
  const c=await caches.open(APP);
  try{
    const r=await Promise.race([fetch(req,{cache:'no-cache'}),timeout(4000)]);
    if(r.ok)c.put(req,r.clone());
    return r;
  }catch{
    const hit=await c.match(req)||await c.match(req,{ignoreSearch:true})||(req.mode==='navigate'?await c.match('index.html')||await c.match('./'):null);
    return hit||Response.error();
  }
}
async function cacheFirst(req,name,max){
  const c=await caches.open(name),hit=await c.match(req);
  if(hit)return hit;
  const r=await fetch(req);
  // sólo respuestas legibles: una «opaca» (servidor sin permiso) el navegador la apunta como varios MB y llenaría el espacio de las descargas
  if(r.ok&&r.type!=='opaque'){c.put(req,r.clone());if(max)c.keys().then(k=>{if(k.length>max)k.slice(0,k.length-max).forEach(x=>c.delete(x))})}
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
    e.respondWith(cacheFirst(req,IMG,150).catch(()=>Response.error()));
  }
});
