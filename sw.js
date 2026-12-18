// Onda sin conexión: guarda una copia de la propia app para que abra en modo avión.
// Las actualizaciones son automáticas: con conexión, la app se pide primero a internet (así llega lo publicado) y la copia
// se renueva; sin conexión, o si internet tarda más de 4 s, sale de la copia.
// El audio no pasa por aquí: lo descargado vive en el almacén del dispositivo (IndexedDB).
//
// CADA ACTUALIZACIÓN PUBLICADA lleva versión y fecha nuevas (ver README, «Publicar una versión»):
//   app.js → VERSION y FECHA · index.html → ?v= de los recursos · aquí → APP y los ?v= de SHELL.
const APP='onda-app-v2713',IMG='onda-img-v2';
const SHELL=['./','icons/monochrome-512.png','index.html','music.js?v=2713','app.js?v=2713','fx.js?v=2713','tags.js?v=2713','deck.js?v=2713','clasica.js?v=2713','casete.js?v=2713','letra.js?v=2713','sonidos.js?v=2713','reloj.js?v=2713','programa.js?v=2713','zapping.js?v=2713','preferences.css?v=2713','fachada/apagada.jpg','fachada/encendida.jpg','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
for(const id of ['aereo','tierra','ventana'])SHELL.push('paisajes/'+id+'.webp','paisajes/'+id+'-h.webp');
for(const id of ['original','claro','oscuro','oled','glass','retro']){
  for(const size of [32,192])SHELL.push('icons/'+id+'/logo-'+size+'.png');
  if(id!=='original')SHELL.push('manifest-'+id+'.webmanifest');
  for(const size of [32,180,192,512,'maskable'])SHELL.push('icons/'+id+'/'+size+'.png');
}

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('onda-')&&k!==APP&&k!==IMG&&k!=='onda-sonidos').map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='activar')e.waitUntil(self.skipWaiting())});

const timeout=ms=>new Promise((_,ko)=>setTimeout(()=>ko(new Error('lento')),ms));
async function appFirst(req){
  const c=await caches.open(APP);
  try{
    const r=await Promise.race([fetch(req,{cache:'no-cache'}),timeout(4000)]);
    if(r.ok)c.put(req,r.clone());
    // un error del servidor (p. ej. 503 pasajero): mejor la copia guardada, si la hay (la comprobación de versión evita mezclas)
    else if(r.status>=500){const hit=await c.match(req)||(req.mode==='navigate'?await c.match('index.html')||await c.match('./'):null);if(hit)return hit}
    return r;
  }catch{
    const hit=await c.match(req)||await c.match(req,{ignoreSearch:true})||(req.mode==='navigate'?await c.match('index.html')||await c.match('./'):null);
    return hit||Response.error();
  }
}
// Índice persistente de la caché de imágenes. Serializar altas, accesos y purgas.
const indexKey=new URL('./.image-index',self.location.href).href;
let pending=Promise.resolve(),index;
function maintain(action){
  const job=pending.then(async()=>{
    const c=await caches.open(IMG);
    if(!index){
      index=await (await c.match(indexKey))?.json().catch(()=>null)||{items:{},limit:150e6,clean:true,favs:[]};
      const urls=new Set((await c.keys()).map(k=>k.url));
      for(const url in index.items)if(!urls.has(url))delete index.items[url];
      // Migración de la caché anterior sin volver a descargar sus imágenes.
      for(const url of urls)if(url!==indexKey&&!index.items[url]){
        const r=await c.match(url);
        if(r)index.items[url]={size:(await r.blob()).size,at:Date.now()};
      }
    }
    const {items}=index,now=Date.now();
    if(action.favs){
      index.favs=action.favs;
      index.limit=Number(action.imgMB??150)*1e6;
      index.clean=action.clean!==false;
    }
    if(action.response){
      const size=(await action.response.clone().blob()).size;
      if(index.limit&&size<=index.limit){
        await c.put(action.req,action.response);
        items[action.req.url]={size,at:now};
      }
    }else if(action.req&&items[action.req.url])items[action.req.url].at=now;
    const fav=new Set(index.favs);
    const order=Object.keys(items).sort((a,b)=>Number(fav.has(a))-Number(fav.has(b))||items[a].at-items[b].at);
    let bytes=order.reduce((n,k)=>n+items[k].size,0);
    const target=bytes>index.limit?index.limit*2/3:index.limit;
    for(const url of order){
      const expired=!fav.has(url)&&now-items[url].at>7*864e5;
      if(action.clear||!index.limit||bytes>target||(index.clean&&expired)){
        await c.delete(url);bytes-=items[url].size;delete items[url];
      }
    }
    await c.put(indexKey,new Response(JSON.stringify(index)));
    return bytes;
  });
  pending=job.catch(()=>{index=null});
  return job;
}
self.addEventListener('message',e=>{
  if(e.data?.type!=='onda-images')return;
  const reply=bytes=>e.ports[0]?.postMessage(bytes);
  e.waitUntil(maintain(e.data).then(reply,()=>reply(null)));
});
function imageRequest(e,req){
  const hit=caches.open(IMG).then(c=>c.match(req)).catch(()=>null);
  let copy;
  const response=hit.then(async r=>{if(r)return r;const fresh=await fetch(req);if(fresh.ok&&fresh.type!=='opaque')copy=fresh.clone();return fresh});
  e.waitUntil(Promise.all([hit,response]).then(([cached,r])=>{
    if(r.ok&&r.type!=='opaque')return maintain({req,response:cached?null:copy});
  }).catch(()=>{}));
  e.respondWith(response);
}

async function cacheFirst(req,name){
  const c=await caches.open(name),hit=await c.match(req);
  if(hit)return hit;
  const r=await fetch(req);
  // sólo respuestas legibles: una «opaca» (servidor sin permiso) el navegador la apunta como varios MB y llenaría el espacio de las descargas
  if(r.ok&&r.type!=='opaque')c.put(req,r.clone()).catch(()=>{});
  return r;
}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||req.headers.has('range'))return;
  const u=new URL(req.url);
  if(u.origin===location.origin){
    if(u.pathname.endsWith('sw.js'))return;
    if(u.pathname.includes('/sonidos/'))return;   // los sonidos los guarda la página en su propia caché, que no se borra al actualizar
    e.respondWith(appFirst(req));
  }else if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(cacheFirst(req,APP));
  }else if(req.destination==='image'){
    // logos y portadas: para que lo descargado tenga su carátula también sin conexión
    imageRequest(e,req);
  }
});
