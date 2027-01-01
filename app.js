// Onda: radio por internet, podcasts y música local. Sin cuentas ni suscripciones.
(function(){
'use strict';
// VERSIÓN: cada actualización publicada lleva versión y fecha nuevas, aquí, en ?v= de index.html y en APP de sw.js (ver README).
const VERSION='2.7.20',FECHA='2027-01-01';
const NOVEDADES='El reloj de mesilla estrena Tierra y Ventana, y Ciudad viva sustituye a Vista aérea. Desliza sobre la escena para cambiar la perspectiva o toca la pantalla para elegir el color y el modo noche.';
const $=s=>document.querySelector(s);
// un logo de emisora que no carga se quita (sin manejadores en línea: la política de seguridad no los permite)
document.addEventListener('error',e=>{if(e.target?.tagName==='IMG'&&e.target.closest('.th'))e.target.remove()},true);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('onda.'+k);return v==null?d:JSON.parse(v)}catch{return d}},
  set(k,v){const j=JSON.stringify(v);try{localStorage.setItem('onda.'+k,j)}catch{try{store.trim?.();localStorage.setItem('onda.'+k,j)}catch{}}}};
// La pantalla (index.html) y este código tienen que ser de la misma versión. Si no lo son (p. ej. la pantalla salió de la copia
// guardada porque internet tardó), se quita la pantalla vieja de la copia y se recarga una vez.
const BUILD='2720';
(()=>{const m=document.querySelector('meta[name="onda-build"]')?.content;
  // si el navegador no deja guardar nada, no se recarga (no se podría saber si ya se hizo)
  try{if(m===BUILD){sessionStorage.removeItem('onda.rl');return}
    if(sessionStorage.getItem('onda.rl'))return;sessionStorage.setItem('onda.rl','1')}catch{return}
  const drop=window.caches?caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('onda-app')).map(k=>caches.open(k).then(c=>Promise.all(['index.html','./'].map(u=>c.delete(u,{ignoreSearch:true}))))))):Promise.resolve();
  Promise.race([Promise.all([drop,navigator.serviceWorker?.getRegistration().then(r=>r?.update())]).catch(()=>{}),wait0(3000)]).finally(()=>location.reload());
  function wait0(ms){return new Promise(r=>setTimeout(r,ms))}
})();
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- almacén del dispositivo: audio descargado y canciones (IndexedDB) ---------- */
const DB=(()=>{
  let p=null;
  const open=()=>p||(p=new Promise((ok,ko)=>{
    const r=indexedDB.open('onda',1);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('audio'))d.createObjectStore('audio');if(!d.objectStoreNames.contains('files'))d.createObjectStore('files',{keyPath:'id'})};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;ko(r.error)};
  }));
  const tx=async(st,mode,fn)=>{const d=await open();return new Promise((ok,ko)=>{const t=d.transaction(st,mode),q=fn(t.objectStore(st));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>ko(t.error||new Error('idb'))})};
  return {partKeys:()=>tx('audio','readonly',o=>o.getAllKeys(IDBKeyRange.bound('part:','part;',false,true))),
    get:(st,k)=>tx(st,'readonly',o=>o.get(k)),put:(st,v,k)=>tx(st,'readwrite',o=>k===undefined?o.put(v):o.put(v,k)),
    // Leer y actualizar en una transacción para conservar otros campos y respetar los borrados.
    updateFile:(id,patch)=>tx('files','readwrite',o=>{
      const q=o.get(id);q.onsuccess=()=>{if(q.result)o.put({...q.result,...patch})};
    }),
    del:(st,k)=>tx(st,'readwrite',o=>o.delete(k)),all:st=>tx(st,'readonly',o=>o.getAll()),clear:st=>tx(st,'readwrite',o=>o.clear())};
})();
const online=()=>navigator.onLine!==false;
const fmtMB=b=>b>=1e9?(b/1e9).toFixed(1).replace('.',',')+' GB':Math.max(1,Math.round(b/1e6))+' MB';
// silencio de un instante: en iPhone desbloquea el reproductor dentro del toque, antes de leer el audio del almacén
const SILENT='data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';

/* ---------- registro de reproducción: los últimos sucesos del reproductor, para entender fallos que sólo pasan en el teléfono
   (por ejemplo, con la pantalla bloqueada), y lo que toca el usuario. APAGADO por defecto: sólo guarda algo si se activa a mano en
   Ajustes, como mucho los últimos 600 sucesos, y se apaga y se borra solo a las 24 horas. Nunca sale del dispositivo. ---------- */
const EV_MAX=600,EV_HOURS=24;
let evlog=null;
const evOn=()=>{let t=0;try{t=+localStorage.getItem('onda.evlogOn')||0}catch{return false}if(t&&Date.now()-t<EV_HOURS*36e5)return true;if(t)evSet(false);return false};
function evSet(on){try{if(on)localStorage.setItem('onda.evlogOn',String(Date.now()));else{localStorage.removeItem('onda.evlogOn');localStorage.removeItem('onda.evlog');evlog=[]}}catch{}}
function logEv(m,d){
  if(!evOn())return;
  try{evlog=evlog||JSON.parse(localStorage.getItem('onda.evlog')||'[]');
    evlog.push([Date.now(),(String(m)+(d!=null&&d!==''?' · '+d:'')).slice(0,120),document.visibilityState[0]]);if(evlog.length>EV_MAX)evlog.splice(0,evlog.length-EV_MAX);
    localStorage.setItem('onda.evlog',JSON.stringify(evlog))}catch{}
}
// lo que toca el usuario: el nombre del botón o enlace (nunca lo que escribe en un campo)
document.addEventListener('click',e=>{
  if(!evOn())return;
  const b=e.target.closest('button,a,[role=button],summary,[data-i],[data-snd],[data-fx],[data-letra]');if(!b)return;
  const lab=(b.getAttribute('aria-label')||b.title||b.textContent||'').replace(/\s+/g,' ').trim().slice(0,50)||b.id||b.className;
  logEv('toca',(b.closest('[role=dialog],dialog,.car,.zap,#deck,#clasica,#casete,#reloj,#letra')?.id?b.closest('[role=dialog],dialog,.car,.zap,#deck,#clasica,#casete,#reloj,#letra').id+': ':'')+lab);
},true);
try{evOn();if(!localStorage.getItem('onda.evlogOn'))localStorage.removeItem('onda.evlog')}catch{}   // lo que guardaron las versiones 2.3.4 y 2.3.5 se borra
document.addEventListener('visibilitychange',()=>logEv('pantalla',document.visibilityState==='visible'?'visible':'oculta'));
// al volver a primer plano o recuperar la conexión: preguntar ya qué suena (en segundo plano las consultas se frenan y se espacian)
function askNow(){try{cancelMusic?.now?.()}catch{}try{adWatch?.now?.()}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')askNow()});
addEventListener('online',askNow);

/* ---------- estado que comparten el reproductor y los efectos ---------- */
const settings={metadata:true,adMode:'music',adMin:'3',adSound:'lluvia',adAuto:true,adEpFrom:'fixed',adEpAt:0,gapMode:'sound',gapSound:'rosa',radioCatalog:true,radioIcy:true,profile:'auto',artQuality:'high',clean:true,imgMB:150,podMB:500,fileMB:0,episodes:15,trackCount:50,recentCount:20,...store.get('options',{})};
// títulos y carátulas, siempre que se puedan saber (desde la 2.7.0 no se pueden apagar)
settings.metadata=settings.radioCatalog=settings.radioIcy=true;if(settings.artQuality==='off')settings.artQuality='auto';
if(isIOS)document.documentElement.classList.add('ios');
let streamUrl='',streamsFor=[],bands=[],eq10=[],preGain,panner,compressor,returnRadio;
const S={hue:212,on:false,t:0,ph:0,kick:0,lv:0,bins:new Float32Array(64),beat:false,real:false,spin:0,spinV:0,
  prog:null,listen:0,hasItem:false,bassAvg:0,lastBeat:0,art:{img:null,ok:false,cover:false,initials:'♪'}};

/* ---------- formatos ---------- */
const pad=n=>String(n).padStart(2,'0');
function fmtT(s){s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${pad(m)}:${pad(x)}`:`${m}:${pad(x)}`}
function fmtDur(s){s=Math.round(s||0);if(s<=0)return '';const h=Math.floor(s/3600),m=Math.round(s%3600/60);return h?`${h} h${m?' '+m+' min':''}`:`${Math.max(1,m)} min`}
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sept','oct','nov','dic'];
function fmtDate(iso){
  const d=new Date(iso);if(isNaN(d))return '';
  const now=new Date(),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()),n=Math.round((day(now)-day(d))/864e5);
  if(n===0)return 'Hoy';if(n===1)return 'Ayer';if(n>1&&n<7)return `Hace ${n} días`;
  return `${d.getDate()} ${MES[d.getMonth()]}${d.getFullYear()!==now.getFullYear()?' '+d.getFullYear():''}`;
}
function plain(html){
  if(!html)return '';
  const d=new DOMParser().parseFromString(String(html).replace(/<(br|\/p|\/div|\/li|\/h\d)[^>]*>/gi,'\n'),'text/html');
  return (d.body.textContent||'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
const linkify=t=>esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:)!?]/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

/* ---------- color por emisora o carátula ---------- */
function hueOf(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h%360}
const grad=s=>{const h=hueOf(s);return [`hsl(${h} 78% 60%)`,`hsl(${(h+48)%360} 70% 58%)`]};
let colors=['hsl(212 80% 62%)','hsl(258 70% 64%)'];
function setHue(h){
  h=Math.round(((h%360)+360)%360);S.hue=h;colors=[`hsl(${h} 78% 60%)`,`hsl(${(h+48)%360} 70% 58%)`];
  const r=document.documentElement.style;r.setProperty('--c1',colors[0]);r.setProperty('--c2',colors[1]);
}
function imageHue(img){
  try{
    const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d');x.drawImage(img,0,0,24,24);
    const d=x.getImageData(0,0,24,24).data;let sx=0,sy=0,wt=0;
    for(let i=0;i<d.length;i+=4){
      const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255,mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),s=mx-mn;
      if(s<.15||mx<.2||d[i+3]<128)continue;
      let h=mx===r?((gg-b)/s)%6:mx===gg?(b-r)/s+2:(r-gg)/s+4;h*=Math.PI/3;
      const w=s*mx;sx+=Math.cos(h)*w;sy+=Math.sin(h)*w;wt+=w;
    }
    return wt<4?null:Math.atan2(sy,sx)*180/Math.PI;
  }catch{return null}
}
const initials=n=>String(n||'?').replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'♪';
const safeImg=u=>/^(https?:|blob:)/i.test(u||'')?u:'';
const kindOf=it=>it?.kind||(it?.local?'file':'radio');
const unprog=it=>{if(!it?._prog)return it;const {_prog,...r}=it;return r};
const isCover=it=>kindOf(it)==='pod'||(kindOf(it)==='file'&&!!it.art);

let artTok=0;
function loadArt(it,ready){
  $('.amb').style.removeProperty('--cover');
  const tok=++artTok,url=it._prog?.logo||safeImg(it.art||it.favicon),cover=it._prog?.logo?false:isCover(it),ini=kindOf(it)==='file'&&!it.art?'♪':initials(it.pname||it.name);
  const k0=kindOf(it),P=it._prog,title=P?P.name:k0==='pod'?it.pname||it.name:k0==='file'?(it.album||it.name):it.name,sub=P?P.label:k0==='pod'?'Podcast':k0==='file'?(it.artist||'Mi música'):'Radio en directo';
  S.art={img:null,ok:false,cover,initials:ini,title,sub};
  const box=$('#art');showDefaultArt();carArtwork();
  if(!url)return;
  const use=im=>{if(tok!==artTok)return;box.className='art'+(cover?' cover':'');S.art={img:im,ok:true,cover,initials:ini,title,sub};if(!cover){box.classList.add('logo');im.style.maxWidth=im.style.maxHeight=Math.max(48,Math.min(im.naturalWidth,im.naturalHeight)*4)+'px'}$('.amb').style.setProperty('--cover','url('+JSON.stringify(im.src)+')');im.alt='';box.textContent='';box.append(im);carArtwork();const h=imageHue(im);if(h!=null)setHue(h)};
  if(ready){use(ready);return}
  const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';
  im.onload=()=>use(im);
  im.onerror=()=>{if(tok!==artTok)return;const i2=new Image();i2.referrerPolicy='no-referrer';i2.onload=()=>use(i2);i2.onerror=()=>{if(tok===artTok&&navigator.mediaSession?.metadata)navigator.mediaSession.metadata.artwork=defaultArtwork()};i2.src=url};
  im.src=url;
}

/* ---------- miniaturas y filas ---------- */
const ICO={
  heart:'<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.5 1.2 4.3 2.4h2c.8-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause:'<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  qadd:'<svg viewBox="0 0 24 24"><path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm14-3V9h2v4h4v2h-4v4h-2v-4h-4v-2z"/></svg>',
  qdel:'<svg viewBox="0 0 24 24"><path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm11.6-2.2 1.4-1.4 2.5 2.5 2.5-2.5 1.4 1.4-2.5 2.5 2.5 2.5-1.4 1.4-2.5-2.5-2.5 2.5-1.4-1.4 2.5-2.5z"/></svg>',
  up:'<svg viewBox="0 0 24 24"><path d="m12 6 7 7-1.4 1.4L12 8.8l-5.6 5.6L5 13z"/></svg>',
  x:'<svg viewBox="0 0 24 24"><path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/></svg>',
  dl:'<svg viewBox="0 0 24 24"><path d="M11 4h2v9.2l3.6-3.6L18 11l-6 6-6-6 1.4-1.4 3.6 3.6zM5 19h14v2H5z"/></svg>',
  dlok:'<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.2 13.6 6.4-6.4-1.4-1.4-5 5-2.4-2.4L7 11.8z"/></svg>',
  down:'<svg viewBox="0 0 24 24"><path d="m12 18-7-7 1.4-1.4 5.6 5.6 5.6-5.6L19 11z"/></svg>',
  back:'<svg viewBox="0 0 24 24" style="width:22px;height:22px"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>',
};
function thumb(it,big){
  const [a,b]=grad(it.pname||it.name),img=safeImg(it.art||it.favicon),cv=isCover(it);
  return `<div class="th${cv?' cv':''}" style="background:linear-gradient(140deg,${a},${b})">${img?`<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}<span>${esc(kindOf(it)==='file'&&!it.art?'♪':initials(it.pname||it.name))}</span></div>`;
}

/* ================= RADIO ================= */
const API=['https://de1.api.radio-browser.info','https://fi1.api.radio-browser.info','https://de2.api.radio-browser.info'];
const GENRES=[['','Populares'],['@cerca','Cerca de ti'],['pop','Pop'],['rock','Rock'],['jazz','Jazz'],['classical','Clásica'],['news','Noticias'],['lofi','Lo-fi'],['electronic','Electrónica'],['80s','Años 80'],['chillout','Chill'],['flamenco','Flamenco'],['latin','Latina'],['ambient','Ambient']];
let favs=store.get('favs',[]);
let recents=store.get('recent',[]),favOrder=false,recAll=false;
const lists={radio:[],fav:favs,files:[],rec:recents};
let queue=[],qi=-1,queueGap=false,cur=null,audio=null,ctx=null,an=null,data=null,playing=false,genre='';
const isFav=id=>favs.some(f=>f.id===id);

function row(it,i,kind){
  const k=kindOf(it);
  const meta=k==='file'?it.sub:k==='pod'?[it.pname,fmtDate(it.date)].filter(Boolean).join(' · '):
    [it.km!=null?`a ${it.km<1?'menos de 1':Math.round(it.km)} km`:'',it.tags,it.country,it.bitrate?it.bitrate+' kbps':''].filter(Boolean).join(' · ');
  let btn='';
  if(kind==='fav'&&favOrder)btn=`<button class="ord" data-up="${i}" aria-label="Subir" ${i?'':'disabled'}>${ICO.up}</button><button class="ord" data-down="${i}" aria-label="Bajar" ${i<favs.length-1?'':'disabled'}>${ICO.down}</button><button class="fav" data-fav="${i}" aria-label="Quitar de favoritas">${ICO.x}</button>`;
  else if(k==='file'&&kind==='files')btn=`<button class="fav" data-del="${i}" aria-label="Quitar de la biblioteca">${ICO.x}</button>`;
  else if(k==='radio')btn=`<button class="fav ${isFav(it.id)?'on':''}" data-fav="${i}" aria-label="${isFav(it.id)?'Quitar de favoritas':'Añadir a favoritas'}">${ICO.heart}</button>`;
  return `<li data-k="${kind}" data-i="${i}" class="${cur&&cur.id===it.id?'cur':''}">${thumb(it)}<div class="tx"><b>${esc(it.name)}</b><span>${esc(meta)}</span></div>${btn}</li>`;
}
function addRecent(it){
  if(it.sound||it._ad)return;
  const k=kindOf(it);
  const r=k==='pod'?light(it):k==='file'?{kind:'file',id:it.id,name:it.name,sub:it.sub,local:true}:{...unprog(it),km:undefined};
  recents=[r,...recents.filter(x=>x.id!==it.id)].slice(0,settings.recentCount);lists.rec=recents;store.set('recent',recents);
}
function render(){
  $('#list').innerHTML=lists.radio.map((it,i)=>row(it,i,'radio')).join('');
  const rv=recAll?recents:recents.slice(0,4);
  $('#recHead').hidden=!recents.length;
  $('#recHead').innerHTML=`<h2>Recientes</h2><span>${recents.length>4?`<button class="lnk" data-rec="all">${recAll?'Ver menos':'Ver todo ('+recents.length+')'}</button>`:''}<button class="lnk" data-rec="clear">Borrar</button></span>`;
  $('#recList').innerHTML=rv.map((it,i)=>row(it,i,'rec')).join('');
  if(favs.length<2)favOrder=false;
  $('#favHead').innerHTML=`<h2>Favoritas</h2>${favs.length>1?`<button class="lnk" data-ord="1">${favOrder?'Hecho':'Ordenar'}</button>`:''}`;
  $('#favList').innerHTML=favs.length?favs.map((it,i)=>row(it,i,'fav')).join(''):'<p class="empty">Aún no tienes favoritas. Busca en «Emisoras» y pulsa el corazón de las que quieras tener aquí.</p>';
  paintCar();try{paintZap()}catch{}
  $('#fileList').innerHTML=lists.files.map((it,i)=>row(it,i,'files')).join('');
  const fs=lists.files.reduce((a,f)=>a+(f.size||0),0);
  $('#fileInfo').innerHTML=lists.files.length?`<span>${lists.files.length} canci${lists.files.length>1?'ones':'ón'} · ${fmtMB(fs)} en este dispositivo</span><button class="lnk" id="filesClear">${clearArm?'¿Seguro? Toca otra vez':'Quitar todas'}</button>`:'';
  $('#favCur').classList.toggle('on',!!cur&&isFav(cur.id));
}
async function api(path){
  for(const h of API){try{const r=await fetch(h+path,{headers:{Accept:'application/json'}});if(r.ok)return await r.json()}catch{}}
  throw new Error('sin conexión');
}
const norm=s=>({kind:'radio',id:s.stationuuid,name:(s.name||'').trim()||'Sin nombre',url:s.url_resolved||s.url,favicon:s.favicon,
  tags:(s.tags||'').split(',').slice(0,3).join(', '),country:s.countrycode,bitrate:s.bitrate,codec:s.codec});
const PAGE=100;
let reqN=0,srch=null,busy=false;
function streams(q,cc){
  const base={hidebroken:'true',order:'clickcount',reverse:'true'};
  if(cc)base.countrycode=cc;
  if(location.protocol==='https:')base.is_https='true';
  const out=[];
  if(q){out.push({p:{...base,name:q,...(genre?{tag:genre}:{})},off:0,done:false});if(!genre)out.push({p:{...base,tag:q.toLowerCase()},off:0,done:false})}
  else out.push({p:{...base,...(genre?{tag:genre}:{})},off:0,done:false});
  return out;
}
const allDone=()=>!srch||srch.st.every(x=>x.done);
async function load(reset=true){
  if(reset){
    const q=$('#q').value.trim(),cc=$('#country').value;
    srch={n:++reqN,q,cc,st:streams(q,cc),seen:new Set()};
    lists.radio=[];busy=false;$('#list').innerHTML='';$('#count').textContent='';
    $('#more').innerHTML='<p class="empty">Buscando emisoras…</p>';
  }
  if(busy||allDone())return;
  busy=true;const Sr=srch;
  try{
    const pages=await Promise.all(Sr.st.map(x=>x.done?[]:api('/json/stations/search?'+new URLSearchParams({...x.p,limit:PAGE,offset:x.off})).then(r=>{x.off+=r.length;if(r.length<PAGE)x.done=true;return r})));
    if(Sr!==srch)return;
    for(const s of pages.flat().map(norm)){const k=s.name.toLowerCase();if(s.url&&Sr.seen.has(k)){const first=lists.radio.find(it=>it.name===s.name&&it.country===s.country);if(first&&first.url!==s.url){first.alternatives??=[];if(!first.alternatives.some(x=>x.url===s.url))first.alternatives.push(s)}}else if(s.url){Sr.seen.add(k);lists.radio.push(s)}}
    render();
  }catch{
    if(Sr===srch)$('#more').innerHTML=online()?'<p class="empty">No se pudo llegar al directorio de emisoras. Revisa la conexión y <button class="more" data-act="retry">vuelve a intentarlo</button></p>':'<p class="empty">Sin conexión. Las emisoras necesitan internet; tus podcasts descargados y tus canciones sí suenan. <button class="more" data-act="retry">Reintentar</button></p>';
    return;
  }finally{if(Sr===srch)busy=false}
  moreBox();
}
function moreBox(){
  const n=lists.radio.length,m=$('#more');
  $('#count').textContent=n?`${n} emisora${n>1?'s':''}${allDone()?'':' · baja para ver más'}`:'';
  if(!allDone()){
    m.innerHTML='<button class="more" data-act="more">Cargar más</button>';
    const r=m.getBoundingClientRect();if(r.top<innerHeight+600&&r.bottom>-600&&m.offsetParent)setTimeout(()=>load(false),50);return;
  }
  const world=srch.cc?' <button class="more" data-act="world">Buscar en todo el mundo</button>':'';
  m.innerHTML=n?(world?`<p class="empty">¿No está la que buscas?${world}</p>`:''):`<p class="empty">No hay emisoras con esa búsqueda.${world}</p>`;
}
$('#more')?.addEventListener('click',e=>{
  const act=e.target.closest('[data-act]')?.dataset.act;
  if(act==='more')load(false);
  else if(act==='retry')load(!(srch&&srch.st.some(x=>x.off)));
  else if(act==='world'){$('#country').value='';store.set('cc','');load()}
});
const moreWatch=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&lists.radio.length)load(false)},{rootMargin:'600px'});
moreWatch.observe($('#more'));
$('#chips').innerHTML=GENRES.map(([t,l])=>`<button data-g="${t}" class="${t===''?'on':''}">${l}</button>`).join('');
$('#chips')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  $('#chips').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  if(b.dataset.g==='@cerca'){genre='';nearby();return}
  genre=b.dataset.g;load()});
// emisoras con ubicación conocida, ordenadas por distancia a ti (la ubicación no sale del teléfono)
async function nearby(){
  const n=++reqN;srch={n,q:'',cc:'',st:[],seen:new Set()};lists.radio=[];render();$('#count').textContent='';
  if(!navigator.geolocation){$('#more').innerHTML='<p class="empty">Este navegador no puede darnos tu ubicación.</p>';return}
  $('#more').innerHTML='<p class="empty">Buscando dónde estás…</p>';
  const pos=await new Promise(ok=>navigator.geolocation.getCurrentPosition(ok,()=>ok(null),{maximumAge:6e5,timeout:15000}));
  if(n!==reqN)return;
  if(!pos){$('#more').innerHTML='<p class="empty">Sin permiso para usar tu ubicación. Puedes darlo en Ajustes → Privacidad → Localización.</p>';return}
  const {latitude:la,longitude:lo}=pos.coords,cc=$('#country').value||'ES';
  $('#more').innerHTML='<p class="empty">Buscando emisoras cerca de ti…</p>';
  try{
    const p={countrycode:cc,has_geo_info:'true',hidebroken:'true',order:'clickcount',reverse:'true',limit:'2000'};
    if(location.protocol==='https:')p.is_https='true';
    const r=await api('/json/stations/search?'+new URLSearchParams(p));if(n!==reqN)return;
    const rad=x=>x*Math.PI/180,dist=a=>{const dLa=rad(a.geo_lat-la),dLo=rad(a.geo_long-lo),q=Math.sin(dLa/2)**2+Math.cos(rad(la))*Math.cos(rad(a.geo_lat))*Math.sin(dLo/2)**2;return 12742*Math.asin(Math.sqrt(q))};
    const seen=new Set();
    lists.radio=r.filter(x=>x.geo_lat!=null&&x.geo_long!=null).map(x=>({...norm(x),km:dist(x)})).filter(x=>x.km<=200)
      .sort((a,b)=>a.km-b.km).filter(x=>{const k=x.name.toLowerCase();if(seen.has(k))return false;seen.add(k);return !!x.url}).slice(0,150);
    render();
    $('#count').textContent=lists.radio.length?`${lists.radio.length} emisoras a menos de 200 km`:'';
    $('#more').innerHTML=lists.radio.length?'<p class="empty">Sólo aparecen las emisoras que publican su ubicación.</p>':'<p class="empty">No hay emisoras con ubicación conocida cerca de ti. Prueba a elegir otro país arriba.</p>';
  }catch{if(n===reqN)$('#more').innerHTML='<p class="empty">No se pudo buscar. Revisa la conexión.</p>'}
}
$('#search')?.addEventListener('submit',e=>{e.preventDefault();$('#q').blur();load()});
$('#country')?.addEventListener('change',()=>{store.set('cc',$('#country').value);load()});
$('#country').value=store.get('cc','ES');

/* ================= REPRODUCTOR ================= */
const SPEEDS=[1,1.25,1.5,1.75,2,.75];
let speed=store.get('speed',1);if(!SPEEDS.includes(speed))speed=1;
let pset=store.get('pset',{});
const podSet=pid=>pset[pid]||{};
const rate=()=>kindOf(cur)==='radio'?1:kindOf(cur)==='pod'&&podSet(cur.pid).speed?podSet(cur.pid).speed:speed;

// mientras conecta o carga: el botón muestra «pausa» (tocar detiene) y un anillo que gira
function setBusy(on){
  document.body.classList.toggle('busy',on);
  if(on){const ic='<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';$('#playIco').innerHTML=ic;$('#play').setAttribute('aria-label','Detener');
    $('#miniPlay').innerHTML=`<svg viewBox="0 0 24 24">${ic}</svg>`}
}
function setState(p,txt,keepSong=false){
  if(!p){
    // Puede reanudarse desde los auriculares sin reconectar. Conservar los dos temas y su posición.
    if(keepSong&&radioTrack){cancelMusic?.();cancelMusic=null}
    else stopMusic();
  }
  playing=p;S.on=p;setBusy(false);$('#player').classList.toggle('paused',!p);
  $('#miniPlay').innerHTML=`<svg viewBox="0 0 24 24"><path d="${p?'M6 5h4v14H6zM14 5h4v14h-4z':'M8 5v14l11-7z'}"/></svg>`;$('#miniPlay').setAttribute('aria-label',p?'Pausa':'Reproducir');
  $('#playIco').innerHTML=p?'<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>':'<path d="M8 5v14l11-7z"/>';
  $('#play').setAttribute('aria-label',p?'Pausa':'Reproducir');
  $('#live').classList.toggle('on',p&&kindOf(cur)==='radio');$('#liveTx').textContent=txt;
  if('mediaSession' in navigator)navigator.mediaSession.playbackState=p?'playing':'paused';
  if(podVisible())paintPlayButtons();
}
const msg=t=>$('#msg').textContent=t||'';

function setMode(k){
  const pod=k==='pod',file=k==='file';
  $('#player').classList.toggle('pod',pod);
  $('#prev').hidden=$('#next').hidden=pod;
  $('#b15').hidden=$('#f30').hidden=!pod;
  $('#prog').hidden=!(pod||file);
  $('#speed').hidden=!(pod||file);
  $('#favCur').hidden=pod||file;
  $('#sub').classList.toggle('lk',pod);
  S.prog=k==='radio'?null:0;
  msHandlers(k);
}
function msHandlers(k){
  if(!('mediaSession' in navigator)||window.OndaZap?.active())return;   // con el zapping abierto, las órdenes son suyas
  const ms=navigator.mediaSession,set=(a,f)=>{try{ms.setActionHandler(a,f)}catch{}};
  const seekto=e=>{if(audio&&isFinite(audio.duration)){audio.currentTime=e.seekTime;posState(true)}};
  set('play',()=>{logEv('sistema: play');if(playing)return;
    if(kindOf(cur)==='radio'&&audio&&reconT==null){
      // con la pantalla bloqueada el iPhone no deja abrir una conexión nueva hasta que vuelves a mirar el teléfono:
      // se reanuda lo que el reproductor ya tiene recibido (sigue la conexión, unos segundos por detrás del directo);
      // sólo si no le queda nada se vuelve a pedir el directo
      if(audio.readyState>=2&&audio.src){const a=audio;a._pausedAt=0;wantPlay=true;lastProg=Date.now();logEv('reanudar con lo recibido','botón del sistema');
        if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing';
        a.play().then(()=>logEv('play() aceptado'),e=>{logEv('play() rechazado',e.name);if(wantPlay&&a===audio&&online())resumeLive('sin lo recibido')});return}
      if(online()&&resumeLive('botón del sistema'))return;
    }
    toggle()});
  set('pause',()=>{logEv('sistema: pausa');pauseMain()});
  const pr=window.OndaProg?.active();
  if(k==='pod'){set('previoustrack',pr?()=>step(-1):null);set('nexttrack',pr?()=>step(1):null);set('seekbackward',()=>skip(-15));set('seekforward',()=>skip(30));set('seekto',seekto)}
  else if(k==='file'){set('previoustrack',()=>step(-1));set('nexttrack',()=>step(1));set('seekbackward',null);set('seekforward',null);set('seekto',seekto)}
  else{set('previoustrack',()=>step(-1));set('nexttrack',()=>step(1));set('seekbackward',null);set('seekforward',null);set('seekto',null)}
}
function showNow(it){
  const k=kindOf(it);
  setHue(hueOf(it.pname||it.name));
  $('#title').textContent=it.name;$('#miniTitle').textContent=it.name;
  $('#sub').textContent=it._prog?`${it._prog.name} · ${k==='pod'?it.pname:k==='file'?it.sub:'en directo'}`:k==='pod'?[it.pname,fmtDate(it.date)].filter(Boolean).join(' · '):k==='file'?it.sub:[it.tags,it.country].filter(Boolean).join(' · ')||'Radio en directo';
  loadArt(it);
  document.title=it.name+' · Onda';
  const img=safeImg(it.art||it.favicon);
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:it.name,
    artist:it._prog?it._prog.name:k==='pod'?it.pname:k==='file'?(it.artist||'Mis archivos'):'Radio en directo',album:k==='file'?(it.album||''):'Onda',
    artwork:img&&!img.startsWith('blob:')?[{src:img,sizes:'512x512'}]:defaultArtwork()});
  S.hasItem=true;window.OndaLetra?.changed();if(typeof paintActs==='function'&&$('#adsBtn'))paintActs();if($('#sndCard'))paintSounds();
}
// En iPhone se reutiliza siempre el mismo reproductor: una vez desbloqueado con un toque, puede volver a sonar solo (reconexiones, siguiente episodio, audio descargado).
let el1=null,evc=null,objUrl=null,elSpare=null,adKeep=null,adReturning=false;
let wantPlay=false,reconT=null,retries=0,lastProg=0,lastT=0;
// Lo que usa el reproductor al pulsar play se declara aquí arriba: si algo de más abajo fallara al abrir, el botón seguiría funcionando.
let cancelMusic=null,radioTrack=null,pendingCover=null,pendTrack=null,adBackT=null,gapReturn=null,gapIv=null;
let adReturn=null,adWatch=null,adHold=null,picks=0,gapTry=null;   // picks: cuenta de elecciones; gapTry: vuelta a la emisora tras el relleno, a prueba   // publicidad: {station, until (0: al acabar la canción)} y el vigilante de la emisora
function stop(){
  stopMusic();
  evc?.abort();evc=null;
  if(audio){try{audio._feedStop?.()}catch{}audio.pause();audio.removeAttribute('src');audio.load();audio=null}   // _feedStop: el zapping deja de alimentarlo
  if(objUrl){URL.revokeObjectURL(objUrl);objUrl=null}
}
// iPhone: un segundo reproductor con permiso (se le da en silencio al tocar la pantalla, sin cortar lo que suena), para que la
// alternativa de los anuncios suene mientras la emisora sigue, silenciada, en el suyo
function blessSpare(){if(!isIOS||elSpare)return;const e=new Audio();e.playsInline=true;e.muted=true;e.src=SILENT;e.play().then(()=>{e.pause();e.muted=false},()=>{});elSpare=e}
document.addEventListener('click',blessSpare,true);document.addEventListener('touchend',blessSpare,true);
function unlock(){if(!isIOS)return;el1=el1||new Audio();if(!el1.src){el1.src=SILENT;el1.play().then(()=>{if(!audio)el1.pause()},()=>{})}}

function start(it,mode,src,ext){
  stop();
  const a=ext||(isIOS?(el1=el1||new Audio()):new Audio());audio=a;a.setAttribute('x-webkit-airplay','allow');
  const k=kindOf(it),local=mode==='blob',analyse=!isIOS&&(mode==='cors'||local),ev=evc=new AbortController(),o={signal:ev.signal};
  if(!ext){if(mode==='cors')a.crossOrigin='anonymous';else a.removeAttribute('crossorigin')}
  a.loop=!!it.sound;a.preload='auto';a.volume=$('#vol').value/100;if(!ext)a.src=src||(k==="radio"&&streamUrl)||it.url;a._outro=false;a._finished=false;a._played=!!ext;a._local=local;a._pausedAt=0;
  a.addEventListener('loadedmetadata',()=>{
    const intro=k==='pod'?podSet(it.pid).intro||0:0;
    if(it._at&&isFinite(a.duration)&&it._at<a.duration-5)a.currentTime=it._at;
    else if(intro&&!it._ad&&isFinite(a.duration)&&intro<a.duration*.5)a.currentTime=intro; // saltar la sintonía de entrada
    a.defaultPlaybackRate=a.playbackRate=rate();onTime(a,true)},o);
  a.addEventListener('playing',()=>{if(k==='pod')confirmEpisode(it);if(gapTry?.st===it){gapTry=null;gapDirectN=0}if(!it._gap)gapDirectN=0;a._played=true;a._reloading=false;retries=0;if(k==='radio')nowOnAir(a);lastProg=Date.now();a.playbackRate=rate();setState(true,k==='radio'?'En directo':local&&k==='pod'?'Descargado':'Reproduciendo');msg(it._gap&&gapReturn?gapReturn.msg:'')},o);   // el aviso del relleno se queda
  a.addEventListener('waiting',()=>{$('#liveTx').textContent='Cargando…';setBusy(true)},o);
  // HLS con el título en cada trozo (etiquetas ID3): el iPhone las entrega cuando suena ese trozo. Es el título exacto
  if(k==='radio'&&a.textTracks){
    const onTrack=tr=>{
      if(!tr||tr.kind!=='metadata')return;tr.mode='hidden';
      tr.addEventListener('cuechange',()=>{
        if(a!==audio)return;let title='',artist='';
        for(const c of tr.activeCues||[]){
          const v=c.value,k2=v?.key,d=typeof v?.data==='string'?v.data:typeof v?.text==='string'?v.text:'';
          if(k2==='TIT2')title=d;else if(k2==='TPE1')artist=d;
        }
        const txt=(artist&&title?artist+' - '+title:title).trim();
        if(txt&&cancelMusic?.feed&&(txt!==a._inband||a._inbandFor!==cancelMusic)){a._inband=txt;a._inbandFor=cancelMusic;if(!a._inbandSeen){a._inbandSeen=true;logEv('título','dentro del audio (exacto)')}cancelMusic?.feed?.(txt)}
      },o);
    };
    for(const tr of a.textTracks)onTrack(tr);
    a.textTracks.addEventListener('addtrack',e=>onTrack(e.track),o);
  }
  for(const ev of ['play','playing','pause','waiting','stalled','ended','abort','emptied'])a.addEventListener(ev,()=>logEv('audio: '+ev,`rs ${a.readyState} ns ${a.networkState}`),o);
  a.addEventListener('error',()=>logEv('audio: error',a.error?.code),o);
  a.addEventListener('pause',()=>{if(a.ended||a._finished||a._outro||a._reloading)return;wantPlay=false;a._pausedAt=Date.now();setState(false,'En pausa',k==='radio');if(k==='pod')saveCur()},o);
  a.addEventListener('play',()=>{
    // una emisora pausada que se reanuda sin Onda (botón de la pantalla bloqueada, auriculares, coche): conectar de nuevo al directo
    if(k==='radio'&&!wantPlay&&a._pausedAt&&Date.now()-a._pausedAt>1500&&cur===it){
      // si aún tiene audio recibido, que siga con él (con la pantalla bloqueada no se puede abrir otra conexión); si no, el directo
      if(a.readyState>=2){a._pausedAt=0;wantPlay=true;lastProg=Date.now();logEv('reanudar con lo recibido','reanudada fuera de Onda')}
      else resumeLive('reanudada fuera de Onda');
    }
  },o); // al terminar también llega «pause»: no es que el usuario haya parado
  a.addEventListener('timeupdate',()=>{if(a.currentTime!==lastT){lastT=a.currentTime;lastProg=Date.now()}onTime(a);if(k==='radio'&&a===audio)syncTick();if(k==='radio'&&!cancelMusic&&!it._ad)nowOnAir(a);window.OndaProg?.tick()},o);   // si al volver no arrancó la lectura de lo que suena, se arranca aquí
  a.addEventListener('ended',()=>{
    if(sleepEnd&&(k==='pod'||k==='file')){
      a._finished=true;
      if(k==='pod'&&!it._ad)epEnded();else sleepFire();
      return;
    }
    if(it._ad&&adReturn){adBack();return}
    if(it._gap&&gapReturn){if(k==='pod')setProg(it,it.dur||a.duration,it.dur||a.duration,true);gapStart(true);return}
    if(window.OndaProg?.onEnded(it)){a._finished=true;return}
    if(k==='pod')epEnded();
    else if(k==='file')step(1);
    else if(wantPlay)reconnectSoon();   // una emisora no termina: se ha cortado
  },o);
  a.addEventListener('error',()=>{
    if(!wantPlay)return;
    if(mode==='cors'&&!a._played){start(it,'plain',src);return}
    if(k==='radio'&&streamsFor.length>1&&retries<streamsFor.length-1){reconnectSoon();return}
    if(!local&&wantPlay&&(a._played||!online()||reconT!=null||retries>0)){reconnectSoon();return}
    if(gapTry?.st===it&&wantPlay&&cur===it){gapTry=null;gapDirectFailed();logEv('sin cobertura','la emisora no arrancó: vuelve el relleno');gapStart();return}
    wantPlay=false;setState(false,'Sin señal');
    msg(k==='pod'?'No se puede reproducir este episodio ahora mismo. Prueba más tarde o con otro.':k==='file'?'No se puede reproducir esta canción.':'Esta emisora no responde o usa un formato que el navegador no reproduce. Prueba otra.');
  },o);
  if(analyse){
    try{
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(!an){an=ctx.createAnalyser();an.fftSize=256;an.smoothingTimeConstant=.8;an.connect(ctx.destination);data=new Uint8Array(an.frequencyBinCount)}
      connectSound(ctx.createMediaElementSource(a));ctx.resume();a._an=true;
    }catch{a._an=false}
  }
  // adoptado: ya suena, sin conexión nueva (ni salto, ni espera)
  if(ext&&!ext.paused){logEv('adoptar','el reproductor que ya sonaba');lastProg=Date.now();retries=0;setState(true,'En directo');nowOnAir(a);return}
  $('#liveTx').textContent='Conectando…';setBusy(true);
  logEv('conectar',`${k} · ${mode} · ${(()=>{try{return new URL(a.src).host}catch{return '?'}})()}${isIOS&&a===el1?' · mismo reproductor':''}`);
  const ticket=picks;
  let tries=0;
  const go=()=>a.play().then(()=>logEv(tries?'play() aceptado al reintentar':'play() aceptado')).catch(e=>{logEv('play() rechazado',e.name);
    if(a!==audio||ticket!==picks||!wantPlay)return;
    // la alternativa de los anuncios no puede sonar: mejor la emisora, que seguía por detrás
    if(it._ad&&adReturn&&adKeep){logEv('anuncios','la alternativa no suena: vuelve la emisora');adBack();return}
    // la alternativa o el relleno no pueden sonar (pantalla apagada, otra app con el audio): no se queda en silencio con
    // «Volver a…»; se vuelve a la emisora
    // sin cobertura de verdad: no hay a qué volver todavía; se sigue esperando (las pruebas en silencio traen la emisora
    // en cuanto vuelva la señal), sin pedir que se pulse reproducir
    if(it._gap&&gapReturn&&!online()){logEv('sin cobertura','el relleno no suena: se espera a la emisora');return}
    if((it._ad&&adReturn)||(it._gap&&gapReturn)){
      const st=(it._ad?adReturn:gapReturn).station;logEv(it._ad?'anuncios':'sin cobertura','la alternativa no suena: vuelve la emisora');
      if(it._ad){adReturn=null;stopAdWatch()}else gapStop();
      paintActs();setTimeout(()=>{if(cur===it&&a===audio&&wantPlay&&ticket===picks){progFlag=true;begin(st)}},1500);return}
    // con la pantalla apagada, otra app (un aviso del navegador del coche) puede tener el audio unos segundos: se insiste
    if(e.name==='NotAllowedError'&&document.hidden&&wantPlay&&++tries<=4){setTimeout(()=>{if(a===audio&&wantPlay&&ticket===picks)go()},3000*tries);return}
    if(e.name==='NotAllowedError'){wantPlay=false;setState(false,'En pausa');msg('Pulsa reproducir para empezar.')}});
  go();
}

/* ---- reconexión: si se corta la cobertura, vuelve a intentarlo solo y sigue donde estaba ---- */
function reconnectSoon(){
  if(reconT!=null||!wantPlay||!cur)return;
  const d=Math.min(15000,2000*2**retries);retries++;
  const pos=audio&&kindOf(cur)==='pod'&&isFinite(audio.currentTime)?audio.currentTime:null;if(pos)cur._at=pos;
  setState(false,online()?'Reconectando…':'Sin cobertura');setBusy(true);
  $('#playIco').innerHTML='<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';$('#play').setAttribute('aria-label','Dejar de reintentar');
  msg(online()?'Se ha cortado la señal. Reintentando…':'Sin cobertura. Seguirá sonando en cuanto vuelva.');
  reconT=setTimeout(()=>{reconT=null;if(!wantPlay)return;if(!online()){reconnectSoon();return}reconnect()},d);
}
function reconnect(){
  if(!cur||!wantPlay)return;
  const k=kindOf(cur);
  if(k==='radio'){
    if(retries>0)nextStream();
    start(cur,isIOS?'plain':'cors');
  }else if(k==='pod'){if(audio?._local)return;start(cur,isIOS?'plain':'cors')}
}
// reanudar una emisora en pausa sobre el MISMO reproductor: se vuelve a pedir el directo y se reproduce, sin desmontar nada
// (con la pantalla bloqueada, el iPhone no deja arrancar un reproductor nuevo, y uno pausado ya ha perdido la conexión)
function resumeLive(why){
  const a=audio;if(!a||kindOf(cur)!=='radio')return false;
  logEv('reanudar directo',why);stopMusic();
  a._pausedAt=0;a._reloading=true;wantPlay=true;lastProg=Date.now();
  a.src=streamUrl||cur.url;
  $('#liveTx').textContent='Conectando…';setBusy(true);
  if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing';
  a.play().then(()=>logEv('play() aceptado'),e=>{a._reloading=false;logEv('play() rechazado',e.name);if(e.name==='NotAllowedError'){wantPlay=false;setState(false,'En pausa')}});
  return true;
}
function cancelReconnect(){clearTimeout(reconT);reconT=null;wantPlay=false;retries=0;stop();setState(false,'En pausa');msg('')}
addEventListener('online',()=>{document.documentElement.classList.remove('off');if(wantPlay&&reconT!=null){clearTimeout(reconT);reconT=null;reconnect()}renderPod();if(!lists.radio.length)load()});
addEventListener('offline',()=>{document.documentElement.classList.add('off');renderPod()});
if(!online())document.documentElement.classList.add('off');
// vigilante: si lo que suena por internet deja de avanzar un buen rato, se reconecta
let heldSince=0,heldTry=0;
setInterval(()=>{
  if(adReturn?.until&&Date.now()>=adReturn.until&&wantPlay){adBack();return}   // en pausa no se vuelve: al reanudar, sí
  if(gapTry&&cur===gapTry.st&&wantPlay&&!audio?._played&&Date.now()-gapTry.at>8000){gapTry=null;gapDirectFailed();logEv('sin cobertura','la emisora no arrancó en 8 s: vuelve el relleno');gapStart();return}
  // la radio no avanza pero tiene audio recibido y hay conexión: no es la cobertura, es que el teléfono lo retiene (un aviso
  // de Waze u otra app). Se reintenta sin cortar la emisora; si a los 30 s sigue igual, se actúa como siempre
  if(wantPlay&&audio&&kindOf(cur)==='radio'&&!cur?._ad&&!cur?._gap&&audio._played&&reconT==null&&Date.now()-lastProg>6000&&online()&&(bufAhead(audio)??0)>=1){
    if(!heldSince){heldSince=Date.now();logEv('audio retenido','tiene audio recibido: se reintenta sin cortar la emisora')}
    if(Date.now()-heldSince<30000){if(Date.now()-heldTry>=6000){heldTry=Date.now();audio.play().catch(e=>logEv('reintento rechazado',e.name))}return}
  }else if(Date.now()-lastProg<3000)heldSince=0;
  // la radio lleva 6 s sin avanzar (cobertura perdida): se tapa el silencio con el relleno elegido
  if(wantPlay&&!gapReturn&&!adReturn&&kindOf(cur)==='radio'&&!cur?._ad&&!cur?._gap&&settings.gapMode!=='off'&&!window.OndaZap?.active()&&(audio?._played||reconT!=null)&&Date.now()-lastProg>6000){gapStart();return}
  if(!wantPlay||!audio||audio._local||!audio._played||reconT!=null)return;
  if(Date.now()-lastProg>12000)reconnectSoon();
},2000);

let progFlag=false,pendingEpisode=null;
function begin(it,at,ext){   // ext: un reproductor que ya suena con esta emisora (el del zapping), que Onda adopta tal cual
  const ticket=++picks;   // lo que se estuviera preparando para sonar (un sonido que aún se descarga) ya no debe sonar
  logEv('elige',`${kindOf(it)}${it._ad?' (anuncios)':it._prog?' (programación)':''} · ${it.name}`);
  // elegir a mano la misma emisora durante los anuncios es volver a ella: se respeta igual que el botón «Volver»
  // volver a la emisora (sola o a mano) adopta su reproductor, que seguía en silencio: sin conexión nueva ni anuncio de entrada
  let kept=null;
  if(!it._ad){if(adReturn&&(adReturn.station.id||adReturn.station.url)===(it.id||it.url)){if(!adReturning)holdAds(adReturn.station);if(!ext)kept=ext=adKeepTake(it)}adReturn=null;stopAdWatch()}
  if(!it._gap)gapStop();
  if(gapTry&&it!==gapTry.st)gapTry=null;
  const viaProg=progFlag;progFlag=false;if(!viaProg&&it!==cur)window.OndaProg?.onManual(it);
  saveCur();stop();
  if(it!==cur&&settings.pool?.length){
    const choices=FXS.filter(f=>settings.pool.includes(f.id)&&f.id!==fx);
    if(choices.length){fx=choices[Math.floor(Math.random()*choices.length)].id;applyFx()}
  }
  if(returnRadio&&it.id!==settings.reserve)returnRadio=null;
  if(it!==cur||!streamsFor.length)resetStream(it);
  clearTimeout(reconT);reconT=null;retries=0;
  cur=it;it._at=at||0;S.listen=0;
  const k=kindOf(it);pendingEpisode=k==='pod'&&!it._ad?it:null;setMode(k);
  if(!it._ad)store.set('last',k==='file'?null:k==='pod'?lightCh(it):unprog(it));
  addRecent(it);paintSpeed();loadEnv(it);
  showNow(it);render();msg('');
  wantPlay=true;
  if(k==='pod'&&dls[it.id]){
    // descargado: suena desde el dispositivo, con o sin cobertura
    unlock();$('#liveTx').textContent='Abriendo…';setBusy(true);
    getAudio(it.id).then(b=>{
      if(cur!==it||ticket!==picks)return;
      if(!b)throw new Error('falta');
      const u=URL.createObjectURL(b);start(it,'blob',u);objUrl=u;
    }).catch(()=>{if(cur!==it||ticket!==picks)return;delete dls[it.id];store.set('dl',dls);online()?start(it,isIOS?'plain':'cors'):(wantPlay=false,setState(false,'Sin conexión'),msg('Este episodio no está descargado y no hay conexión.'))});
  }else if(k!=='file'&&!online()){
    wantPlay=false;stop();setState(false,'Sin conexión');
    msg(k==='pod'?'Sin conexión: este episodio no está descargado.':'Sin conexión: la radio necesita internet.');
  }else if(ext)start(it,'plain',undefined,ext);
  else start(it,k==='file'?'blob':(isIOS?'plain':'cors'));
  if(kept){kept.muted=false;logEv('anuncios','vuelve a la emisora que seguía por detrás');if(isIOS&&kept!==el1){const alt=el1;el1=kept;if(!elSpare&&alt)elSpare=alt}}
  if(k==='radio'&&it.id&&!it.manual)fetch(API[0]+'/json/url/'+encodeURIComponent(it.id)).catch(()=>{});
}
// Una elección fallida no consume la cola. La reconexión del mismo episodio tampoco.
function confirmEpisode(it){
  if(it!==pendingEpisode||cur!==it)return;
  pendingEpisode=null;
  const i=pq.findIndex(e=>e.id===it.id);
  if(i>=0){pq.splice(i,1);store.set('pq',pq)}
  if(prog[it.id]?.done)setProg(it,0,it.dur,false);
  renderPod();
}
function playAt(list,i){const it=list[i];if(!it)return;queue=list;qi=i;queueGap=false;begin(it)}
function pauseMain(){
  picks++;
  if(reconT!=null){cancelReconnect();return}
  wantPlay=false;
  if(audio&&!audio.paused){audio._reloading=false;audio.pause()}
  else setState(false,'En pausa',kindOf(cur)==='radio');
}
function toggle(direct){   // direct: la orden viene del zapping para lo que suena en Onda (aún no ha cambiado a ninguna banda)
  linkRequest++;
  if(!direct&&window.OndaZap?.active()){window.OndaZap.remote('toggle');return}
  if(!cur){const l=carOn?presets().filter(Boolean):favs.length?favs:lists.radio;if(l.length)playAt(l,0);return}
  ctx?.resume();
  if(reconT!=null){cancelReconnect();return}
  if(document.body.classList.contains('busy')){picks++;wantPlay=false;stop();setState(false,'En pausa');return}
  if(!audio||!audio.src||audio._finished||audio.error){begin(cur,kindOf(cur)==='pod'?resumeAt(cur):0);return}
  if(audio.paused){
    wantPlay=true;
    if(kindOf(cur)==='radio'){if(!online()){wantPlay=false;msg('Sin conexión: la radio necesita internet.');return}start(cur,isIOS?'plain':'cors');return}
    audio.play().catch(()=>{});
  }else pauseMain();
}
function step(d){
  if(window.OndaZap?.active()){window.OndaZap.remote(d>0?'next':'prev');return}
  if(window.OndaProg?.step(d))return;
  if(carOn&&kindOf(cur)==='radio'){
    const stations=presets().filter(Boolean),i=stations.findIndex(x=>x.id===cur?.id);
    if(stations.length)return playAt(stations,i<0?0:(i+d+stations.length)%stations.length);
  }
  const file=kindOf(cur)==='file';
  if(!queue.length){
    if(file&&audio?.ended){wantPlay=false;setState(false,'Terminado')}
    return;
  }
  if(file&&settings.repeat&&audio?.ended&&!queueGap)return begin(cur);
  if(file&&settings.shuffle&&queue.length>1)d=1+Math.floor(Math.random()*(queue.length-(queueGap?0:1)));
  if(queueGap&&d>0)d--;
  playAt(queue,(qi+d+queue.length)%queue.length);
}
function skip(d){if(audio&&isFinite(audio.duration)){audio.currentTime=Math.max(0,Math.min(audio.duration-1,audio.currentTime+d));onTime(audio,true)}}

/* progreso, barra y pantalla de bloqueo */
let dragging=false,lastSave=0,lastPos=0;
function onTime(a,force){
  if(a!==audio||a._finished)return;
  const d=a.duration,t=a.currentTime;
  if(!isFinite(d)||!d)return;
  S.prog=t/d;
  if(!dragging){$('#seek').value=Math.round(t/d*1000);$('#seek').style.setProperty('--v',t/d*100+'%');$('#tCur').textContent=fmtT(t);$('#tLeft').textContent='-'+fmtT(d-t)}
  const now=Date.now();
  if(kindOf(cur)==='pod'&&cur!==pendingEpisode&&(force||now-lastSave>5000)&&t>1){lastSave=now;setProg(cur,t,d,false)}
  const outro=kindOf(cur)==='pod'?podSet(cur.pid).outro||0:0;
  if(outro&&!a._outro&&d-t<=outro&&t>(podSet(cur.pid).intro||0)+60&&!a.paused){a._outro=true;a.pause();epEnded()} // saltar el final
  if(force||now-lastPos>5000){lastPos=now;posState()}
}
function posState(){
  try{if(audio&&isFinite(audio.duration)&&'setPositionState' in navigator.mediaSession)
    navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate||1,position:Math.min(audio.currentTime,audio.duration)})}catch{}
}
$('#seek')?.addEventListener('input',e=>{
  dragging=true;const v=e.target.value/1000,d=audio?.duration;e.target.style.setProperty('--v',v*100+'%');
  if(isFinite(d)){$('#tCur').textContent=fmtT(v*d);$('#tLeft').textContent='-'+fmtT(d-v*d)}
});
$('#seek')?.addEventListener('change',e=>{dragging=false;const d=audio?.duration;if(isFinite(d)){audio.currentTime=e.target.value/1000*d;onTime(audio,true)}});

$('#play')?.addEventListener('click',toggle);
$('#prev')?.addEventListener('click',()=>step(-1));
$('#next')?.addEventListener('click',()=>step(1));
$('#b15')?.addEventListener('click',()=>skip(-15));
$('#f30')?.addEventListener('click',()=>skip(30));
function paintSpeed(){
  const own=kindOf(cur)==='pod'&&!!podSet(cur.pid).speed;
  $('#speed').textContent=String(rate()).replace('.',',')+'×';$('#speed').classList.toggle('own',own);
  $('#speed').title=own?'Velocidad propia de este podcast':'Velocidad';
}
$('#speed')?.addEventListener('click',()=>{
  const nx=SPEEDS[(SPEEDS.indexOf(rate())+1)%SPEEDS.length];
  if(kindOf(cur)==='pod'&&podSet(cur.pid).speed){pset[cur.pid]={...podSet(cur.pid),speed:nx};store.set('pset',pset)}
  else{speed=nx;store.set('speed',speed)}
  paintSpeed();if(audio&&kindOf(cur)!=='radio'){audio.playbackRate=rate();posState()}
});
paintSpeed();
function setVol(v){$('#vol').style.setProperty('--v',v+'%');if(audio)audio.volume=v/100;store.set('vol',+v)}
$('#vol')?.addEventListener('input',e=>setVol(e.target.value));
$('#vol').value=store.get('vol',70);setVol($('#vol').value);
if(isIOS){$('#volBox').hidden=true;$('#volHint').hidden=false}
if(window.WebKitPlaybackTargetAvailabilityEvent){
  $('#route').hidden=false;
  $('#route')?.addEventListener('click',()=>{if(audio?.webkitShowPlaybackTargetPicker)audio.webkitShowPlaybackTargetPicker();else msg('Pon algo a sonar y vuelve a pulsar para elegir el altavoz.')});
}

/* temporizador: minutos o «al terminar» el episodio o la canción */
const SLEEP=[0,15,30,60,'fin'];let fadeTimer,sleepIdx=0,sleepT=null,sleepEnd=false,sleepAt=0,sleepTotal=0;
function sleepFire(){picks++;sleepAt=0;clearInterval(fadeTimer);fadeTimer=null;
  // se apaga todo: el zapping, las reconexiones, las vueltas de los anuncios y del relleno, y la programación (con lo que preparaba)
  try{window.OndaZap?.active()&&window.OndaZap.close(true)}catch{}
  clearTimeout(reconT);reconT=null;retries=0;adReturn=null;stopAdWatch();gapStop();gapTry=null;try{window.OndaProg?.sleep?.()}catch{}
  wantPlay=false;audio?.pause();setState(false,'En pausa');paintActs();if(audio)audio.volume=$('#vol').value/100;sleepIdx=0;sleepEnd=false;clearTimeout(sleepT);$('#sleep').classList.remove('on');$('#sleepTx').textContent='';msg('Apagado por el temporizador.')}
$('#sleep')?.addEventListener('click',()=>{
  if(fadeTimer){clearInterval(fadeTimer);fadeTimer=null;if(audio)audio.volume=$('#vol').value/100}
  sleepIdx=(sleepIdx+1)%SLEEP.length;
  if(SLEEP[sleepIdx]==='fin'&&kindOf(cur)==='radio')sleepIdx=0;
  const m=SLEEP[sleepIdx];clearTimeout(sleepT);sleepEnd=m==='fin';sleepAt=typeof m==='number'&&m?Date.now()+m*60000:0;sleepTotal=sleepAt?m*60000:0;
  $('#sleep').classList.toggle('on',!!m);$('#sleepTx').textContent=m==='fin'?'Fin':m||'';
  msg(m==='fin'?(kindOf(cur)==='pod'?'Se parará al terminar este episodio.':'Se parará al terminar esta canción.'):m?`Se apagará en ${m} minutos.`:'Temporizador desactivado.');
  if(typeof m==='number'&&m){
    const end=Date.now()+m*60000;
    sleepT=setTimeout(sleepFire,m*60000);
    if(!isIOS)fadeTimer=setInterval(()=>{if(audio&&end-Date.now()<10000)audio.volume=$('#vol').value/100*Math.max(0,(end-Date.now())/10000)},250);
  }
});

function toggleFav(it){
  if(!it||kindOf(it)!=='radio')return;
  favs=isFav(it.id)?favs.filter(f=>f.id!==it.id):[...favs,it];
  lists.fav=favs;store.set('favs',favs);imageSpace();render();
}
$('#favCur')?.addEventListener('click',()=>toggleFav(cur));
function moveFav(i,d){
  const j=i+d;if(j<0||j>=favs.length)return;
  const current=queue[qi];
  [favs[i],favs[j]]=[favs[j],favs[i]];
  if(queue===favs)qi=favs.indexOf(current);
  lists.fav=favs;store.set('favs',favs);imageSpace();render();
}
function onList(e){
  const li=e.target.closest('li');if(!li)return;
  const kind=li.dataset.k,l=lists[kind],i=+li.dataset.i;
  if(e.target.closest('[data-up]')){moveFav(i,-1);return}
  if(e.target.closest('[data-down]')){moveFav(i,1);return}
  if(e.target.closest('[data-fav]')){toggleFav(l[i]);return}
  if(e.target.closest('[data-del]')){delFile(l[i]);return}
  if(kind==='fav'&&favOrder)return;
  if(kind==='rec')return playRecent(l[i]);
  playAt(l,i);
}
function playRecent(r){
  const k=kindOf(r);
  if(k==='pod'){const e=epMap.get(r.id)||r;epMap.set(e.id,e);begin(e,resumeAt(e));return}
  if(k==='file'){const j=lists.files.findIndex(f=>f.id===r.id);if(j<0){msg('Esa canción ya no está en tu biblioteca.');return}playAt(lists.files,j);return}
  const st=recents.filter(x=>kindOf(x)==='radio');playAt(st,st.indexOf(r));
}
['#list','#favList','#fileList','#recList'].forEach(s=>$(s).addEventListener('click',onList));
$('#pFav')?.addEventListener('click',e=>{
  const b=e.target.closest('[data-rec],[data-ord]');if(!b)return;
  if(b.dataset.ord){favOrder=!favOrder;render();return}
  if(b.dataset.rec==='all'){recAll=!recAll;render();return}
  recents=[];lists.rec=recents;store.set('recent',recents);render();
});

/* ================= ARCHIVOS LOCALES =================
   Las canciones se copian al almacén del propio dispositivo para que sigan aquí la próxima vez. Nunca salen de él. */
let clearArm=false,clearT=null;
function fileItem(rec){
  return {kind:'file',local:true,id:rec.id,name:rec.name,artist:rec.artist,album:rec.album,size:rec.size,dur:rec.dur||0,
    sub:[rec.artist,rec.album].filter(Boolean).join(' — ')||fmtMB(rec.size),url:URL.createObjectURL(rec.blob),art:rec.cover?URL.createObjectURL(rec.cover):''};
}
async function loadFiles(){
  try{const all=(await DB.all('files')).sort((a,b)=>a.addedAt-b.addedAt);lists.files=[...all.map(fileItem),...lists.files];render();
    // las canciones guardadas antes de conocer su duración la calculan ahora, de una en una
    for(const rec of all)if(!rec.dur){const it=lists.files.find(f=>f.id===rec.id);if(it)await saveDuration(it)}
  }catch{}
}
async function saveDuration(it){
  const dur=await measureDur(it.url);
  if(dur){it.dur=dur;await DB.updateFile(it.id,{dur}).catch(()=>{})}
}
function measureDur(url){return new Promise(ok=>{const a=new Audio();a.preload='metadata';const done=v=>{a.removeAttribute('src');a.load();ok(v)};
  a.onloadedmetadata=()=>done(isFinite(a.duration)?Math.round(a.duration):0);a.onerror=()=>done(0);setTimeout(()=>done(0),15000);a.src=url})}
const fileTotal=()=>lists.files.reduce((n,f)=>n+f.size,0);
function addFiles(fl){
  const files=[...fl].filter(f=>f.type.startsWith('audio/')||/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name));
  if(!files.length){msg('No he encontrado audio en lo que has elegido.');return}
  const limit=Number(settings.fileMB)*1e6;
  if(limit&&fileTotal()+files.reduce((n,f)=>n+f.size,0)>limit){
    msg('La selección supera el límite de música. Elige menos archivos o amplía el límite en Ajustes → Almacenamiento.');
    return;
  }
  navigator.storage?.persist?.().catch(()=>{});
  const add=files.map((f,n)=>{
    const rec={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),blob:f,name:f.name.replace(/\.[^.]+$/,'').replace(/_+/g,' '),size:f.size,addedAt:Date.now()+n};
    const it=fileItem(rec);
    (window.readTags?window.readTags(f):Promise.resolve({})).then(t=>{
      if(!lists.files.includes(it))return;
      if(t.title)rec.name=it.name=t.title;if(t.artist)rec.artist=it.artist=t.artist;if(t.album)rec.album=it.album=t.album;
      if(t.artist||t.album)it.sub=[t.artist,t.album].filter(Boolean).join(' — ');
      if(t.cover){rec.cover=t.cover;it.art=URL.createObjectURL(t.cover)}
      render();if(cur===it)showNow(it);
    }).finally(async()=>{
      if(!lists.files.includes(it))return;
      try{await DB.put('files',rec)}
      catch(e){msg(e?.name==='QuotaExceededError'?'No queda espacio para guardar más canciones en este dispositivo.':'No se pudo guardar «'+rec.name+'» para la próxima vez.');return}
      if(!lists.files.includes(it))return;
      if(cur===it&&!curEnv)loadEnv(it);
      await saveDuration(it);
    });
    return it;
  });
  const was=lists.files.length;lists.files=[...lists.files,...add];render();
  if(!playing)playAt(lists.files,was);
}
function removeFiles(items){
  const removed=new Set(items.map(it=>it.id));
  lists.files=lists.files.filter(f=>!removed.has(f.id));
  // Si suena la canción eliminada, qi queda en el hueco anterior a la siguiente.
  if(queue.some(it=>removed.has(it.id))){
    const before=queue.slice(0,qi).filter(it=>removed.has(it.id)).length;
    if(removed.has(queue[qi]?.id))queueGap=true;
    queue=queue.filter(it=>!removed.has(it.id));qi-=before;
  }
  for(const it of items)if(cur?.url!==it.url){
    URL.revokeObjectURL(it.url);if(it.art)URL.revokeObjectURL(it.art);
  }
  render();
}
function delFile(it){
  if(!it)return;
  removeFiles([it]);
  DB.del('files',it.id).catch(()=>{});
  msg(`«${it.name}» quitada de la biblioteca.`);
}
document.addEventListener('click',e=>{
  if(e.target.id!=='filesClear')return;
  if(!clearArm){clearArm=true;render();clearT=setTimeout(()=>{clearArm=false;render()},4000);return}
  clearTimeout(clearT);clearArm=false;
  DB.clear('files').catch(()=>{});removeFiles(lists.files);msg('Biblioteca de canciones vaciada.');
});
$('#files')?.addEventListener('change',e=>{addFiles(e.target.files);e.target.value=''});
const drop=$('#drop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));

/* ================= PODCASTS ================= */
const IT='https://itunes.apple.com';
let KEEP=Number(settings.episodes); // episodios recientes que se guardan de cada podcast seguido, para avisar de los nuevos
const CATS=[['','Lo más escuchado'],['1310','Música'],['1489','Noticias'],['1303','Comedia'],['1324','Sociedad y cultura'],['1487','Historia'],
  ['1533','Ciencia'],['1318','Tecnología'],['1545','Deportes'],['1488','True crime'],['1304','Educación'],['1321','Empresa'],['1512','Salud'],
  ['1483','Ficción'],['1305','Infantil'],['1309','Cine y TV'],['1301','Arte']];
let subs=store.get('subs',[]),pcache=store.get('pcache',{}),prog=store.get('prog',{}),pq=store.get('pq',[]);
const epMap=new Map(),podMap=new Map(),shows={},discCache={},searchCache={};
const pv={view:'home',cat:'',q:'',pid:null,id:null,f:'all',sort:'new',eq:'',n:60,stack:[]};

function jsonp(url){
  return new Promise((ok,ko)=>{
    const cb='ondaCb'+Math.random().toString(36).slice(2),s=document.createElement('script');
    const fin=()=>{clearTimeout(t);delete window[cb];s.remove()},t=setTimeout(()=>{fin();ko(new Error('tiempo'))},12000);
    window[cb]=d=>{fin();ok(d)};s.onerror=()=>{fin();ko(new Error('red'))};
    s.src=url+(url.includes('?')?'&':'?')+'callback='+cb;document.head.append(s);
  });
}
async function itunes(path,params){
  const u=`${IT}/${path}?${new URLSearchParams({country:'ES',...params})}`;
  try{const r=await fetch(u);if(r.ok)return await r.json()}catch{}
  return jsonp(u);
}
const big=u=>(u||'').replace(/\/\d+x\d+(bb)?(-\d+)?\.(jpg|png|webp)$/,'/600x600bb.$3');
const normPod=r=>{const p={feed:r.feedUrl,pid:r.collectionId,name:r.collectionName||r.trackName||'',author:r.artistName||'',art:big(r.artworkUrl600||r.artworkUrl100),genre:r.primaryGenreName||'',count:r.trackCount||0};podMap.set(p.pid,p);return p};
function normEp(r,pod){
  const e={kind:'pod',id:'e'+r.trackId,pid:r.collectionId||pod?.pid,pname:r.collectionName||pod?.name||'',name:r.trackName||'Sin título',
    date:r.releaseDate||'',dur:(r.trackTimeMillis||0)/1000,url:r.episodeUrl||'',art:big(r.artworkUrl600||r.artworkUrl160)||pod?.art||'',
    desc:r.description||r.shortDescription||''};
  epMap.set(e.id,e);return e;
}
// lo que se guarda de un episodio: lo justo para listarlo y reproducirlo; la descripción se vuelve a pedir al abrir su ficha
// capítulos: como mucho 40, con nombres cortos, y sólo en lo último escuchado y en la caché de podcasts seguidos (no en el progreso, la cola ni Recientes)
const compactCh=c=>Array.isArray(c)&&c.length?c.slice(0,40).map(x=>({name:String(x.name||'').slice(0,60),t:Math.round(+x.t||0)})):null;
const light=(e,ch)=>{const o={kind:'pod',id:e.id,pid:e.pid,pname:e.pname,name:e.name,date:e.date,dur:Math.round(e.dur||0),url:e.url,art:e.art};const c=ch&&compactCh(e.chapters);if(c)o.chapters=c;return o};
const lightCh=e=>light(e,true);
const chaptersOf=it=>it?.chapters||epMap.get(it?.id)?.chapters||pcache[it?.pid]?.eps?.find(e=>e.id===it?.id)?.chapters||[];
const isSub=pid=>subs.some(s=>s.pid==pid);

async function topPods(g){
  const u=`${IT}/es/rss/toppodcasts/limit=50${g?'/genre='+g:''}/json`;
  try{
    const r=await fetch(u);
    if(r.ok){const d=await r.json();const en=d?.feed?.entry;if(en)return [].concat(en).map(e=>{const p={pid:+e.id.attributes['im:id'],name:e['im:name']?.label||'',author:e['im:artist']?.label||'',art:big((e['im:image']||[]).slice(-1)[0]?.label||''),genre:e.category?.attributes?.label||''};podMap.set(p.pid,p);return p})}
  }catch{}
  const name=CATS.find(c=>c[0]===g)?.[1]||'podcast';
  const d=await itunes('search',{media:'podcast',entity:'podcast',term:g?name:'podcast',limit:50});
  return (d.results||[]).map(normPod);
}
async function fetchShow(pid,limit=200){
  if(pid<0)return readFeed(subs.find(x=>x.pid==pid),limit);
  const d=await itunes('lookup',{id:pid,media:'podcast',entity:'podcastEpisode',limit});
  const res=d.results||[],pr=res.find(r=>r.wrapperType==='track'||r.kind==='podcast');
  const pod=pr?normPod(pr):(podMap.get(+pid)||subs.find(s=>s.pid==pid)||{pid:+pid,name:''});
  const eps=res.filter(r=>r.wrapperType==='podcastEpisode'||r.kind==='podcast-episode').map(r=>normEp(r,pod)).filter(e=>e.url)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(limit>=100)shows[pid]={pod,eps,ts:Date.now()};
  const s=subs.find(x=>x.pid==pid);
  if(s){pcache[pid]={ts:Date.now(),eps:eps.slice(0,KEEP).map(lightCh)};store.set('pcache',pcache);if(pr){if(pod.feed)s.feed=pod.feed;s.name=pod.name;s.art=pod.art;s.author=pod.author;store.set('subs',subs)}}
  return {pod,eps};
}
function follow(pod){
  if(isSub(pod.pid))return;
  const eps=shows[pod.pid]?.eps;
  subs.push({feed:pod.feed,pid:pod.pid,name:pod.name,author:pod.author,art:pod.art,genre:pod.genre,seenAt:eps?.[0]?.date||new Date().toISOString(),addedAt:Date.now()});
  store.set('subs',subs);
  if(eps){pcache[pod.pid]={ts:Date.now(),eps:eps.slice(0,KEEP).map(lightCh)};store.set('pcache',pcache)}
  msg(`Sigues «${pod.name}».`);badge();
}
function unfollow(pid){
  const s=subs.find(x=>x.pid==pid);subs=subs.filter(x=>x.pid!=pid);delete pcache[pid];
  store.set('subs',subs);store.set('pcache',pcache);if(s)msg(`Has dejado de seguir «${s.name}».`);badge();
}
function markSeen(pid){
  const s=subs.find(x=>x.pid==pid);if(!s)return;
  const top=(shows[pid]?.eps||pcache[pid]?.eps||[])[0]?.date;
  if(top&&top>s.seenAt){s.seenAt=top;store.set('subs',subs);badge()}
}
function newEps(){
  const out=[];
  for(const s of subs)for(const e of pcache[s.pid]?.eps||[])if(e.date>s.seenAt&&!prog[e.id]?.done)out.push(e);
  return out.sort((a,b)=>b.date.localeCompare(a.date));
}
const newCount=pid=>(pcache[pid]?.eps||[]).filter(e=>e.date>(subs.find(s=>s.pid==pid)?.seenAt||'')&&!prog[e.id]?.done).length;
function badge(){const n=newEps().length;$('#tPod').innerHTML=$('#tPod svg').outerHTML+'Podcasts'+(n?`<i class="bd">${n>99?'99+':n}</i>`:'')}
let refreshing=false;
async function refreshSubs(force){
  if(refreshing||!subs.length)return;refreshing=true;
  const due=subs.filter(s=>force||!pcache[s.pid]||Date.now()-pcache[s.pid].ts>6*36e5).slice(0,15);
  for(const s of due){try{await fetchShow(s.pid,KEEP)}catch{}await wait(350)}
  refreshing=false;badge();autoDownload();if(podVisible()&&pv.view==='home')renderPod();
}

/* ---- descargas: el audio del episodio se guarda en el dispositivo ---- */
let dls=store.get('dl',{}),dlOpts=store.get('dlopts',{autoDel:false}),noDl=store.get('nodl',{});
const dlRun=new Map(),dlQueue=[];let dlBusy=false,dlPaintT=0;
const isDl=id=>!!dls[id];
const dlTotal=()=>Object.values(dls).reduce((a,d)=>a+(d.size||0),0);
const podLimit=()=>Number(settings.podMB)*1e6;
function download(ep,auto){
  if(!ep?.url||isDl(ep.id)||dlRun.has(ep.id))return;
  if(!online()){msg('Sin conexión: no se puede descargar ahora.');return}
  if(podLimit()&&dlTotal()>=podLimit()){msg('Límite de podcasts alcanzado. Revisa Ajustes → Almacenamiento.');return}
  navigator.storage?.persist?.().catch(()=>{});
  dlRun.set(ep.id,{got:0,total:0,ctrl:null,wait:true,ep,auto});dlQueue.push(ep);paintDl(ep.id);pumpDl();
}
// el audio descargado se guarda en trozos de unos 4 MB («c:id:n»); el registro «id» dice cuántos hay
async function dropChunks(id,n){for(let i=0;i<(n||0);i++)await DB.del('audio',`c:${id}:${i}`).catch(()=>{})}
async function dropPart(id){const m=await DB.get('audio','part:'+id).catch(()=>null);if(m?.n)await dropChunks(id,m.n);await DB.del('audio','part:'+id).catch(()=>{})}
async function partialAudio(except){
  const keys=await DB.partKeys(),ids=[];
  let bytes=0;
  for(const key of keys){
    const id=key.slice(5);
    if(id===except||isDl(id))continue;
    const m=await DB.get('audio',key);
    if(!m)continue;
    bytes+=m.got||m.blob?.size||0;
    if(!dlRun.has(id))ids.push(id);
  }
  return {bytes,ids};
}
async function getAudio(id){
  const r=await DB.get('audio',id);if(!r)return null;
  if(r instanceof Blob)return r; // descargas de versiones anteriores
  if(!r.chunks)return null;
  const parts=[];for(let i=0;i<r.chunks;i++){const c=await DB.get('audio',`c:${id}:${i}`);if(!c)return null;parts.push(c)}
  return new Blob(parts,{type:r.type||'audio/mpeg'});
}
// la programación prepara el siguiente episodio: descarga en silencio, y se cancela si no llega a tiempo
function prefetch(ep){
  if(!ep?.url||isDl(ep.id)||dlRun.has(ep.id)||noDl[ep.pid]||!online()||settings.profile==='low')return false;   // en Ahorro no se descarga nada por adelantado
  if(podLimit()&&dlTotal()>=podLimit())return false;
  download(ep,true);const st=dlRun.get(ep.id);if(st)st.pre=true;return !!st;
}
function cancelPre(id){if(dlRun.get(id)?.pre)cancelDl(id)}
function cancelDl(id){const st=dlRun.get(id);if(st){st.cancelled=true;dlRun.delete(id);st.ctrl?.abort();if(st.wait)dropPart(id)}else dropPart(id);paintDl(id)}
async function delDl(id,quiet){
  const d=dls[id];delete dls[id];store.set('dl',dls);
  try{const r=await DB.get('audio',id);if(r?.chunks)await dropChunks(id,r.chunks);await DB.del('audio',id);await DB.del('audio','env:'+id)}catch{}
  if(!quiet&&d)msg(`Descarga borrada: «${d.ep.name}».`);
  paintDl(id);softRender();
}
async function pumpDl(){
  if(dlBusy)return;
  const ep=dlQueue.shift();if(!ep)return;
  const st=dlRun.get(ep.id);if(!st){pumpDl();return}
  dlBusy=true;st.wait=false;paintDl(ep.id);
  try{
    if(podLimit()&&dlTotal()>=podLimit())throw Object.assign(Error('Límite de podcasts'),{limit:true});
    await fetchToStore(ep,st);
    dls[ep.id]={ep:light(ep),size:st.got,at:Date.now(),auto:!!st.auto};store.set('dl',dls);
    envBusy=envBusy.then(async()=>{const b=await getAudio(ep.id).catch(()=>null);if(!b)return;const e=await computeEnv(b,/mpeg|mp3/.test(b.type),ep.dur).catch(()=>null);if(e&&dls[ep.id])DB.put('audio',e,'env:'+ep.id).catch(()=>{});if(cur?.id===ep.id)curEnv=e}).catch(()=>{});
    if(noDl[ep.pid]){delete noDl[ep.pid];store.set('nodl',noDl)}
    if(st.auto){
      const sub=subs.find(s=>s.pid===ep.pid);
      if(sub){sub.autoGot=[...(sub.autoGot||[]),ep.id].slice(-40);store.set('subs',subs)}
    }
    if(!st.auto)msg(`Descargado: «${ep.name}».`+(podLimit()&&dlTotal()>=podLimit()*.9?' Queda menos del 10 % del límite de podcasts.':''));
  }catch(e){
    if((e.limit&&!e.keep)||st.cancelled)await dropPart(ep.id); // ya no escribe nada: se borra lo que llegó a guardar
    if(e.cors){noDl[ep.pid]=1;store.set('nodl',noDl)}
    if(e.name!=='AbortError'&&!st.pre){
      msg(e.limit?'La descarga supera el límite de podcasts. Revisa Ajustes → Almacenamiento.':e.cors?'Este podcast no permite descargar sus episodios desde una web. Se puede escuchar, pero no descargar.':
        e.name==='QuotaExceededError'?'No queda espacio en el dispositivo para más descargas.':
        online()?`No se pudo descargar «${ep.name}». Inténtalo más tarde.`:'Sin conexión: la descarga se ha parado.');
    }
  }
  if(dlRun.get(ep.id)===st)dlRun.delete(ep.id);dlBusy=false;paintDl(ep.id);softRender();pumpDl();
}
async function fetchToStore(ep,st){
  const pk='part:'+ep.id;
  const other=(await partialAudio(ep.id)).bytes;
  if(podLimit()&&other+dlTotal()>=podLimit())throw Object.assign(Error('Límite de podcasts'),{limit:true,keep:true});
  let warned=false;
  function checkSize(){
    const limit=podLimit(),used=other+dlTotal()+Math.max(st.total,st.got);
    if(!limit)return;
    if(used>limit){st.ctrl?.abort();throw Object.assign(Error('Límite de podcasts'),{limit:true})}
    if(!warned&&used>=limit*.9){warned=true;msg('Queda menos del 10 % del espacio configurado para podcasts.')}
  }
  let meta=await DB.get('audio',pk).catch(()=>null);
  if(meta&&(meta.url!==ep.url||meta.blob)){if(meta.n)await dropChunks(ep.id,meta.n);await DB.del('audio',pk);meta=null} // otra dirección o formato anterior
  meta=meta||{url:ep.url,n:0,got:0,total:0,type:''};
  st.got=meta.got;st.total=meta.total||0;
  let chunks=[],csize=0;
  const check=()=>{if(dlRun.get(ep.id)!==st)throw new DOMException('Cancelada','AbortError')};
  const reset=async()=>{await dropChunks(ep.id,meta.n);await DB.del('audio',pk).catch(()=>{});meta={url:ep.url,n:0,got:0,total:0,type:''};chunks=[];csize=0;st.got=st.total=0};
  const flush=async()=>{
    check();if(!csize)return;
    await DB.put('audio',new Blob(chunks),`c:${ep.id}:${meta.n}`);
    meta.n++;meta.got+=csize;meta.total=st.total;chunks=[];csize=0;
    await DB.put('audio',meta,pk);
  };
  for(let attempt=0;attempt<5;attempt++){
    check();
    const ctrl=st.ctrl=new AbortController();let r;
    try{r=await fetch(ep.url,{mode:'cors',signal:ctrl.signal,headers:st.got?{Range:`bytes=${st.got}-`}:{}})}
    catch(e){
      if(e.name==='AbortError')throw e;
      if(online()&&!st.got){
        // ¿no hay red o el servidor no deja descargar? Se pregunta sin pedir permiso: si contesta, es que no deja
        const c2=new AbortController(),t2=setTimeout(()=>c2.abort(),8000);
        const ok=await fetch(ep.url,{mode:'no-cors',signal:c2.signal}).then(()=>true,()=>false);c2.abort();clearTimeout(t2);
        if(ok){const er=new Error('cors');er.cors=true;throw er}
      }
      if(online()&&st.got)await reset(); // no deja reanudar: desde el principio
      await wait(3000*(attempt+1));continue;
    }
    if(r.status===416&&st.got){await reset();continue}
    if(!r.ok)throw new Error('http '+r.status);
    if(/^(text|image)\/|json|xml/i.test(r.headers.get('content-type')||''))throw Error('Formato incorrecto');
    if(st.got&&r.status!==206)await reset();
    const range=r.headers.get('Content-Range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
    if(range&&Number(range[1])!==st.got){await reset();continue}
    meta.type=meta.type||(r.headers.get('content-type')||'').split(';')[0];
    const len=+r.headers.get('content-length')||0;if(range)st.total=Number(range[3]);else if(len)st.total=st.got+len;
    checkSize();
    const rd=r.body.getReader();
    try{
      for(;;){const {done,value}=await rd.read();if(done)break;chunks.push(value);csize+=value.length;st.got+=value.length;checkSize();if(csize>=4e6)await flush();tickDl(ep.id)}
      await flush();
      if(st.total&&st.got<st.total)throw new Error('incompleta');
      const first=meta.n?await DB.get('audio',`c:${ep.id}:0`):null;
      if(!first||/^\s*</.test(await first.slice(0,100).text())){await reset();throw Error('Audio vacío o inválido')}
      check();
      await DB.put('audio',{chunks:meta.n,size:st.got,type:/^audio\/|mpeg|mp4|aac|ogg/.test(meta.type)?meta.type:'audio/mpeg'},ep.id);
      await DB.del('audio',pk);return;
    }catch(e){
      if(e.limit||e.name==='AbortError'||e.name==='QuotaExceededError'||e.message==='Audio vacío o inválido')throw e;
      await flush();await wait(3000*(attempt+1));
    }
  }
  throw new Error('red');
}
function tickDl(id){const now=Date.now();if(now-dlPaintT>350){dlPaintT=now;paintDl(id)}}
function dlPct(st){return st.total?Math.min(99,Math.floor(st.got/st.total*100)):null}
function dlBtn(e){
  const st=dlRun.get(e.id);
  if(isDl(e.id))return `<button class="ib on" data-dlb="${e.id}" data-act="ep" data-id="${e.id}" aria-label="Descargado">${ICO.dlok}</button>`;
  if(st){const p=dlPct(st)??0,c=2*Math.PI*9;
    return `<button class="ib" data-dlb="${e.id}" data-act="dlcancel" data-id="${e.id}" aria-label="${st.wait?'En espera':'Descargando '+p+' %'}. Toca para cancelar"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="var(--line)" stroke-width="2.4"/><circle cx="12" cy="12" r="9" fill="none" stroke="var(--c1)" stroke-width="2.4" stroke-dasharray="${c*p/100} ${c}" transform="rotate(-90 12 12)"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg></button>`}
  return `<button class="ib${noDl[e.pid]?' dim':''}" data-dlb="${e.id}" data-act="dl" data-id="${e.id}" aria-label="Descargar">${ICO.dl}</button>`;
}
function dlLine(e){
  const st=dlRun.get(e.id),d=dls[e.id];
  if(d)return `<div class="dlx" data-dlx="${e.id}"><span>Descargado · ${fmtMB(d.size)}</span><button class="pill" data-act="dldel" data-id="${e.id}">Borrar descarga</button></div>`+adLine(e);
  if(st){const p=dlPct(st);return `<div class="dlx" data-dlx="${e.id}"><span>${st.wait?'En espera de descarga…':`Descargando${p!=null?' '+p+' %':''} · ${fmtMB(st.got)}`}</span><button class="pill" data-act="dlcancel" data-id="${e.id}">Cancelar</button></div>`}
  const est=e.dur?` (unos ${fmtMB(e.dur*16000)})`:'';
  return `<div class="dlx" data-dlx="${e.id}"><span>${noDl[e.pid]?'Este podcast no dejó descargar otro episodio; se puede intentar.':'Para escucharlo sin cobertura.'}</span><button class="pill" data-act="dl" data-id="${e.id}">Descargar${est}</button></div>`;
}
// reservar un episodio descargado para los anuncios, desde el punto que se está escuchando
function adLine(e){
  if(settings.adEp===e.id&&settings.adMode==='podcast')return `<div class="dlx adx"><span>Suena durante los anuncios${settings.adEpFrom==='resume'?' (sigue donde se quedó, desde '+fmtT(+settings.adEpAt||0)+' la primera vez)':' · siempre desde '+fmtT(+settings.adEpAt||0)}</span><button class="pill" data-act="adepoff" data-id="${e.id}">Dejar de usar</button></div>`;
  const here=cur?.id===e.id&&!cur._ad,t=here?null:prog[e.id]?.t||0;
  return `<div class="dlx adx"><span>Para los momentos de publicidad en la radio.</span><button class="pill" data-act="adep" data-id="${e.id}">Usar en los anuncios desde ${here?'aquí':t?fmtT(t):'el principio'}</button></div>`;
}
function useForAds(e){
  const t=Math.floor(cur?.id===e.id&&!cur._ad&&audio&&isFinite(audio.currentTime)?audio.currentTime:prog[e.id]?.t||0);
  Object.assign(settings,{adMode:'podcast',adPod:String(e.pid),adEp:e.id,adEpAt:t});store.set('adPos',null);saveOptions();
  msg(`Durante los anuncios sonará «${e.name}» desde ${fmtT(t)}.`);renderPod();
}
function paintDl(id){
  const e=epMap.get(id)||dls[id]?.ep||dlRun.get(id)?.ep;if(!e)return;
  document.querySelectorAll(`[data-dlb="${id}"]`).forEach(b=>b.outerHTML=dlBtn(e));
  document.querySelectorAll(`[data-dlx="${id}"]`).forEach(b=>b.outerHTML=dlLine(e));
}
// vuelve a pintar las listas que dependen de las descargas, salvo si alguien está escribiendo
function softRender(){if(podVisible()&&['home','dl'].includes(pv.view)&&!document.activeElement?.matches?.('#podBox input'))renderPod()}
// descarga automática de lo nuevo de los podcasts marcados (sólo con la app abierta)
function autoDownload(){
  if(settings.profile==="low"||!online())return;
  for(const s of subs){
    if(!s.auto)continue;
    s.autoGot=s.autoGot||[];
    const eps=(pcache[s.pid]?.eps||[]).filter(e=>e.date>=(s.autoFrom||'')&&!prog[e.id]?.done&&!isDl(e.id)&&!s.autoGot.includes(e.id)).slice(0,3);
    for(const e of eps)download(e,true)
    s.autoGot=s.autoGot.slice(-40);
  }
  store.set('subs',subs);
}

/* progreso de cada episodio, en este dispositivo */
function setProg(ep,t,d,done){
  if(ep._try)return;
  if(ep._ad){if(!done)store.set('adPos',{id:ep.id,t:Math.round(t)});return}   // en los anuncios: posición aparte, no cuenta como escucha
  prog[ep.id]={t:Math.round(t),d:Math.round(d||ep.dur||0),done:!!done,at:Date.now(),ep:light(ep)};
  const k=Object.keys(prog);
  if(k.length>400)k.sort((a,b)=>prog[a].at-prog[b].at).slice(0,k.length-400).forEach(x=>delete prog[x]);
  store.set('prog',prog);
}
const resumeAt=ep=>{const p=prog[ep.id];return p&&!p.done&&p.t>15&&(!p.d||p.t<p.d-20)?p.t-3:0};
function saveCur(){if(kindOf(cur)==='pod'&&cur!==pendingEpisode&&audio&&!audio._finished&&isFinite(audio.duration)&&audio.currentTime>1)setProg(cur,audio.currentTime,audio.duration,false)}
function epEnded(){
  audio._finished=true;
  if(cur?._ad){if(adReturn)adBack();else{wantPlay=false;setState(false,'Terminado')}return}
  const duration=cur.dur||(isFinite(audio.duration)?audio.duration:0);
  setProg(cur,duration,duration,true);badge();
  if(dlOpts.autoDel&&isDl(cur.id)&&cur.id!==settings.adEp)delDl(cur.id,true);
  if(sleepEnd){sleepFire();renderPod();return}
  if(pq.length){const n=pq[0];begin(epMap.get(n.id)||n,resumeAt(n));return}
  wantPlay=false;setState(false,'Terminado');renderPod();
}
function toggleDone(e){
  const p=prog[e.id];
  if(p?.done)setProg(e,0,e.dur,false);else setProg(e,e.dur,e.dur,true);
  badge();renderPod();
}
function addQ(e){if(!pq.some(x=>x.id===e.id)){pq.push(light(e));store.set('pq',pq);msg('Añadido a «A continuación».')}renderPod()}
function delQ(id){pq=pq.filter(x=>x.id!==id);store.set('pq',pq);renderPod()}
function upQ(id){const i=pq.findIndex(x=>x.id===id);if(i>0){[pq[i-1],pq[i]]=[pq[i],pq[i-1]];store.set('pq',pq);renderPod()}}

/* ---- pantallas de la pestaña Podcasts ---- */
const podVisible=()=>!$('#pPod').hidden;
const sec=(title,body,extra='')=>`<h2>${title}${extra}</h2>${body}`;
function cover(p,n){
  return `<button class="cov" data-act="show" data-pid="${p.pid}"><span class="ci">${p.art?`<img src="${esc(safeImg(p.art))}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}${n?`<i class="bd">${n}</i>`:''}</span><span class="cn">${esc(p.name)}</span></button>`;
}
function epRow(e,o={}){
  epMap.has(e.id)||epMap.set(e.id,e);
  const p=prog[e.id],done=p?.done,started=p&&!done&&p.t>15,isCur=cur?.id===e.id,pl=isCur&&playing;
  const meta=[o.pod?e.pname:'',fmtDate(e.date),started?`Quedan ${fmtDur((p.d||e.dur)-p.t)}`:fmtDur(e.dur),done?'Escuchado':'',o.size&&dls[e.id]?fmtMB(dls[e.id].size):''].filter(Boolean).join(' · ');
  const qbtn=o.q!=null?`${o.q>0?`<button class="ib" data-act="up" data-id="${e.id}" aria-label="Subir en la cola">${ICO.up}</button>`:''}<button class="ib" data-act="unq" data-id="${e.id}" aria-label="Quitar de la cola">${ICO.qdel}</button>`
    :''; // añadir a la cola se hace desde la ficha del episodio: en la fila no cabe sin cortar el título
  return `<li class="ep${isCur?' cur':''}${done?' done':''}" data-act="ep" data-id="${e.id}">${thumb(e)}<div class="tx"><b>${esc(e.name)}</b><span>${esc(meta)}</span>${started?`<i class="pbar"><i style="width:${Math.min(100,p.t/(p.d||e.dur||1)*100)}%"></i></i>`:''}</div><button class="ib pb" data-act="play" data-id="${e.id}" aria-label="${pl?'Pausa':'Reproducir'}">${pl?ICO.pause:ICO.play}</button>${o.q!=null?'':dlBtn(e)}${qbtn}</li>`;
}
function paintPlayButtons(){
  $('#podBox').querySelectorAll('.pb,[data-act=play].btn').forEach(b=>{
    const pl=b.dataset.id===cur?.id&&playing;
    if(b.classList.contains('btn'))b.textContent=pl?'Pausa':playLabel(epMap.get(b.dataset.id));
    else{b.innerHTML=pl?ICO.pause:ICO.play;b.setAttribute('aria-label',pl?'Pausa':'Reproducir')}
  });
}
const playLabel=e=>{const p=e&&prog[e.id];return p&&!p.done&&p.t>15?`Continuar · quedan ${fmtDur((p.d||e.dur)-p.t)}`:'Reproducir'};
const backBtn=()=>`<div class="ph"><button class="back" data-act="back">${ICO.back}Atrás</button></div>`;

function renderPod(){
  if(!podVisible())return;
  const box=$('#podBox'),v=pv.view;
  if(v==='home')box.innerHTML=homeView();
  else if(v==='search')box.innerHTML=searchView();
  else if(v==='show')box.innerHTML=showView();
  else if(v==='ep')box.innerHTML=epView();
  else if(v==='dl'){box.innerHTML=dlView();paintStorage()}
  if(v==='home')loadDisc();
}
function homeView(){
  const cont=Object.values(prog).filter(p=>!p.done&&p.t>15&&p.ep&&p.ep.id!==cur?.id).sort((a,b)=>b.at-a.at).slice(0,6).map(p=>p.ep);
  const nw=newEps().slice(0,20);
  const off=!online(),dlist=Object.values(dls).sort((a,b)=>b.at-a.at).map(d=>epMap.get(d.ep.id)||d.ep);
  let h=off?'<p class="off">Sin conexión. Puedes escuchar los episodios descargados.</p>':`<form class="bar" id="podSearch"><input id="podQ" type="search" placeholder="Buscar podcasts" aria-label="Buscar podcasts" enterkeyhint="search" value="${esc(pv.q)}"></form>`;
  const dsec=()=>dlist.length||dlRun.size?sec('Descargados',`${dlRun.size?`<p class="dlnow">Descargando ${dlRun.size} episodio${dlRun.size>1?'s':''}… Deja Onda abierta hasta que termine.</p>`:''}<ul>${dlist.slice(0,off?50:4).map(e=>epRow(e,{pod:1,size:1})).join('')}</ul>`,`<button data-act="dlview">${dlist.length?`Gestionar · ${fmtMB(dlTotal())}`:'Gestionar'}</button>`):'';
  if(off)h+=dsec();
  if(cur&&kindOf(cur)==='pod')h+=sec('Ahora suena',`<ul>${epRow(cur,{pod:1})}</ul>`);
  if(cont.length)h+=sec('Seguir escuchando',`<ul>${cont.map(e=>epRow(e,{pod:1})).join('')}</ul>`);
  if(!off)h+=dsec();
  if(pq.length)h+=sec('A continuación',`<ul>${pq.map((e,i)=>epRow(e,{pod:1,q:i})).join('')}</ul>`,`<button data-act="clearq">Vaciar</button>`);
  if(subs.length){
    h+=sec('Episodios nuevos',nw.length?`<ul>${nw.map(e=>epRow(e,{pod:1})).join('')}</ul>`:`<p class="empty" style="padding:12px">${refreshing?'Buscando episodios nuevos…':'Estás al día.'}</p>`,
      `<span>${nw.length?'<button data-act="seenall">Marcar vistos</button>':''}<button data-act="refresh">Actualizar</button></span>`);
    h+=sec('Mis podcasts',`<div class="grid">${subs.map(s=>cover(s,newCount(s.pid))).join('')}</div>`);
  }else if(!cont.length&&!pq.length){
    h+=`<p class="empty" style="padding:18px 8px 4px">Busca un podcast o explora los más escuchados. Pulsa «Seguir» para tenerlo aquí y ver sus episodios nuevos.</p>`;
  }
  if(off)return h;
  h+=sec('Descubrir',`<div class="chips" id="podCats">${CATS.map(([g,l])=>`<button data-act="cat" data-g="${g}" class="${g===pv.cat?'on':''}">${l}</button>`).join('')}</div><div id="disc"><p class="empty">Cargando…</p></div>`);
  return h;
}
async function loadDisc(){
  const g=pv.cat,box=$('#disc');if(!box)return;
  try{
    const list=discCache[g]||(discCache[g]=await topPods(g));
    if(pv.view!=='home'||pv.cat!==g||!$('#disc'))return;
    $('#disc').innerHTML=list.length?`<div class="grid">${list.map(p=>cover(p)).join('')}</div>`:'<p class="empty">No hay podcasts en esta categoría.</p>';
  }catch{
    delete discCache[g];
    if($('#disc'))$('#disc').innerHTML='<p class="empty">No se pudo cargar el catálogo de podcasts. <button class="more" data-act="cat" data-g="'+esc(g)+'">Reintentar</button></p>';
  }
}
function searchView(){
  const r=searchCache[pv.q];
  let h=backBtn()+`<form class="bar" id="podSearch"><input id="podQ" type="search" placeholder="Buscar podcasts" aria-label="Buscar podcasts" enterkeyhint="search" value="${esc(pv.q)}"></form>`;
  if(!r)return h+'<p class="empty">Buscando…</p>';
  if(r==='err')return h+'<p class="empty">No se pudo buscar. Revisa la conexión.</p>';
  if(!r.length)return h+'<p class="empty">No hay podcasts con esa búsqueda.</p>';
  return h+`<ul>${r.map(p=>`<li data-act="show" data-pid="${p.pid}">${thumb({kind:'pod',name:p.name,pname:p.name,art:p.art})}<div class="tx"><b>${esc(p.name)}</b><span>${esc([p.author,p.genre,p.count?p.count+' episodios':''].filter(Boolean).join(' · '))}</span></div><button class="pill${isSub(p.pid)?' on':''}" data-act="follow" data-pid="${p.pid}">${isSub(p.pid)?'Siguiendo':'Seguir'}</button></li>`).join('')}</ul>`;
}
async function doSearch(q){
  pv.q=q;if(!q)return;
  go({view:'search'});
  if(searchCache[q])return;
  try{const d=await itunes('search',{media:'podcast',entity:'podcast',term:q,limit:50});searchCache[q]=(d.results||[]).map(normPod)}
  catch{searchCache[q]='err'}
  if(pv.view==='search'&&pv.q===q)renderPod();
}
function showView(){
  const sh=shows[pv.pid],pod=sh?.pod||podMap.get(+pv.pid)||subs.find(s=>s.pid==pv.pid)||{pid:pv.pid,name:''};
  let h=backBtn();
  const following=isSub(pod.pid);
  h+=`<div class="shw">${pod.art?`<img src="${esc(safeImg(pod.art))}" alt="" referrerpolicy="no-referrer">`:''}<div><h3>${esc(pod.name)}</h3><p>${esc([pod.author,pod.genre].filter(Boolean).join(' · '))}</p>${sh?`<p>${sh.eps.length} episodios disponibles</p>`:''}</div></div>`;
  const sb=subs.find(x=>x.pid==pod.pid);
  h+=`<div class="acts"><button class="pill${following?' on':''}" data-act="follow" data-pid="${pod.pid}">${following?'Siguiendo':'Seguir'}</button>${sb?`<button class="pill${sb.auto?' on':''}" data-act="auto" data-pid="${pod.pid}">${sb.auto?'✓ ':''}Descargar los nuevos</button>`:''}${sh?.eps[0]?`<button class="pill" data-act="play" data-id="${sh.eps[0].id}">Escuchar el último</button>`:''}<button class="pill" data-act="sharepod" data-pid="${pod.pid}">Compartir</button></div>`;
  h+=psetHtml(pod.pid);
  if(!sh)return h+(sh===null?'<p class="empty">No se pudieron cargar los episodios. <button class="more" data-act="reshow">Reintentar</button></p>':'<p class="empty">Cargando episodios…</p>');
  const F=[['all','Todos'],['new','Sin escuchar'],['started','Empezados']];
  h+=`<div class="tools">${F.map(([k,l])=>`<button class="pill${pv.f===k?' on':''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}<button class="pill" data-act="sort">${pv.sort==='new'?'Más recientes primero':'Más antiguos primero'}</button></div>`;
  h+=`<div class="tools"><input id="epQ" type="search" placeholder="Buscar en los episodios" aria-label="Buscar en los episodios" value="${esc(pv.eq)}"></div>`;
  return h+`<div id="epList">${epListHtml()}</div>`;
}
function epListHtml(){
  const sh=shows[pv.pid];if(!sh)return '';
  const q=pv.eq.trim().toLowerCase();
  let eps=sh.eps.filter(e=>{const p=prog[e.id];
    if(pv.f==='new'&&p?.done)return false;
    if(pv.f==='started'&&!(p&&!p.done&&p.t>15))return false;
    return !q||e.name.toLowerCase().includes(q)||(e.desc||'').toLowerCase().includes(q)});
  if(pv.sort==='old')eps=eps.slice().reverse();
  if(!eps.length)return '<p class="empty">Ningún episodio con ese filtro.</p>';
  return `<ul>${eps.slice(0,pv.n).map(e=>epRow(e)).join('')}</ul>${eps.length>pv.n?`<button class="more" data-act="moreeps">Mostrar más (${eps.length-pv.n})</button>`:''}`;
}
async function openShow(pid){
  pv.pid=+pid;pv.f='all';pv.sort='new';pv.eq='';pv.n=60;
  go({view:'show'});
  if(!shows[pid]||Date.now()-shows[pid].ts>30*6e4){
    try{await fetchShow(pid)}catch{shows[pid]=null}
    if(pv.view==='show'&&pv.pid==pid)renderPod();
  }
  markSeen(pid);
}
function psetHtml(pid){
  const o=podSet(pid),opt=(key,vals,lab)=>`<div class="tools"><b>${lab}</b>${vals.map(([v,l])=>`<button class="pill${(o[key]||0)===v?' on':''}" data-act="pset" data-pid="${pid}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const resumen=[o.speed?String(o.speed).replace('.',',')+'×':'',o.intro?`sin los primeros ${o.intro} s`:'',o.outro?`sin los últimos ${o.outro} s`:''].filter(Boolean).join(' · ');
  return `<details class="pset"><summary>Ajustes de este podcast${resumen?' · '+resumen:''}</summary>
    ${opt('speed',[[0,'La general'],[1,'1×'],[1.25,'1,25×'],[1.5,'1,5×'],[1.75,'1,75×'],[2,'2×']],'Velocidad')}
    ${opt('intro',[[0,'No'],[15,'15 s'],[30,'30 s'],[45,'45 s'],[60,'1 min'],[90,'1,5 min']],'Saltar el inicio')}
    ${opt('outro',[[0,'No'],[15,'15 s'],[30,'30 s'],[60,'1 min'],[120,'2 min']],'Saltar el final')}
  </details>`;
}
function dlView(){
  const list=Object.values(dls).sort((a,b)=>b.at-a.at).map(d=>epMap.get(d.ep.id)||d.ep),run=[...dlRun.values()].map(s=>s.ep);
  let h=backBtn()+`<h2 style="margin-top:8px">Descargados</h2><p class="stor" id="stor">${list.length} episodio${list.length!==1?'s':''} · ${fmtMB(dlTotal())}</p>`;
  h+=`<div class="acts"><button class="pill${dlOpts.autoDel?' on':''}" data-act="autodel">${dlOpts.autoDel?'✓ ':''}Borrar al terminar de escucharlo</button>`+
    (list.some(e=>prog[e.id]?.done)?`<button class="pill" data-act="deldone">Borrar los escuchados</button>`:'')+
    (list.length?`<button class="pill" data-act="delall">${delAllArm?'¿Seguro? Toca otra vez':'Borrar todo'}</button>`:'')+`</div>`;
  if(run.length)h+=`<p class="dlnow">Las descargas sólo avanzan con Onda abierta en pantalla.</p><ul>${run.map(e=>epRow(e,{pod:1})).join('')}</ul>`;
  h+=list.length?`<ul>${list.map(e=>epRow(e,{pod:1,size:1})).join('')}</ul>`:'<p class="empty">Aún no has descargado nada. Pulsa la flecha de un episodio para tenerlo sin conexión.</p>';
  return h;
}
let delAllArm=false;
async function paintStorage(){
  try{const e=await navigator.storage?.estimate?.();if(!e||!$('#stor'))return;
    const free=e.quota-e.usage;$('#stor').textContent+=` · quedan unos ${fmtMB(free)} disponibles para Onda`}catch{}
}
function epView(){
  const e=epMap.get(pv.id);if(!e)return backBtn()+'<p class="empty">Episodio no disponible.</p>';
  if(e.desc==null&&!e._pidiendo&&e.pid){e._pidiendo=1;fetchShow(e.pid).catch(()=>{e._pidiendo=2}).then(()=>{if(pv.view==='ep'&&pv.id===e.id)renderPod()})}
  const p=prog[e.id],inQ=pq.some(x=>x.id===e.id),pl=cur?.id===e.id&&playing;
  return backBtn()+`<div class="epd">${e.art?`<img src="${esc(safeImg(e.art))}" alt="" referrerpolicy="no-referrer">`:''}<div><button class="lk" data-act="show" data-pid="${e.pid}">${esc(e.pname)}</button><h3>${esc(e.name)}</h3><p>${esc([fmtDate(e.date),fmtDur(e.dur),p?.done?'Escuchado':''].filter(Boolean).join(' · '))}</p></div></div>
  <div class="acts"><button class="btn" data-act="play" data-id="${e.id}">${pl?'Pausa':playLabel(e)}</button>
  <button class="pill${inQ?' on':''}" data-act="${inQ?'unq':'q'}" data-id="${e.id}">${inQ?'En la cola':'A continuación'}</button>
  <button class="pill" data-act="done" data-id="${e.id}">${p?.done?'Marcar como no escuchado':'Marcar como escuchado'}</button>
  <button class="pill" data-act="shareep" data-id="${e.id}">Compartir</button></div>
  ${dlLine(e)}
  <div class="desc">${linkify(plain(e.desc))||`<span style="color:var(--mute)">${e.desc==null&&e._pidiendo===1&&!shows[e.pid]?'Cargando la descripción…':'Sin descripción.'}</span>`}</div>`;
}
function go(state){pv.stack.push({view:pv.view,pid:pv.pid,id:pv.id,q:pv.q,f:pv.f,sort:pv.sort,eq:pv.eq,n:pv.n});Object.assign(pv,state);renderPod();$('#pPod').scrollIntoView?.({block:'nearest'})}
function back(){const s=pv.stack.pop();if(s)Object.assign(pv,s);else pv.view='home';renderPod()}
function playEp(e){
  if(cur?.id===e.id){toggle();return}
  begin(e,resumeAt(e));
}

$('#podBox')?.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');if(!t)return;
  const act=t.dataset.act,id=t.dataset.id,ep=id&&(epMap.get(id)||pq.find(x=>x.id===id)||prog[id]?.ep||dls[id]?.ep||dlRun.get(id)?.ep);
  if(t.tagName==='LI'&&e.target.closest('button'))return;
  switch(act){
    case 'ep':pv.id=id;go({view:'ep'});break;
    case 'play':if(ep)playEp(ep);break;
    case 'q':if(ep)addQ(ep);break;
    case 'unq':delQ(id);break;
    case 'up':upQ(id);break;
    case 'clearq':pq=[];store.set('pq',pq);renderPod();break;
    case 'done':if(ep)toggleDone(ep);break;
    case 'show':openShow(t.dataset.pid);break;
    case 'follow':{const pid=+t.dataset.pid;if(isSub(pid))unfollow(pid);else{const p=shows[pid]?.pod||podMap.get(pid);if(p)follow(p)}renderPod();break}
    case 'back':back();break;
    case 'cat':pv.cat=t.dataset.g;renderPod();break;
    case 'refresh':refreshSubs(true);renderPod();break;
    case 'dl':if(ep)download(ep);break;
    case 'shareep':if(ep)share(ep);break;
    case 'sharepod':{const pod=shows[t.dataset.pid]?.pod||podMap.get(+t.dataset.pid);if(pod)share({pid:pod.pid,feed:pod.feed},pod.name);break}
    case 'pset':{const pid=+t.dataset.pid,key=t.dataset.k,v=+t.dataset.v;const o={...podSet(pid)};if(v)o[key]=v;else delete o[key];
      if(Object.keys(o).length)pset[pid]=o;else delete pset[pid];store.set('pset',pset);
      if(kindOf(cur)==='pod'&&cur.pid==pid){paintSpeed();if(audio)audio.playbackRate=rate()}
      const open=t.closest('details')?.open;renderPod();if(open)$('#podBox details.pset')?.setAttribute('open','');break}
    case 'dlcancel':cancelDl(id);break;
    case 'dldel':delDl(id);break;
    case 'adep':{const e=ep||dls[id]?.ep;if(e)useForAds(e);break}
    case 'adepoff':settings.adMode='music';saveOptions();msg('El episodio ya no suena en los anuncios: vuelve a sonar una canción de Mi música.');renderPod();break;
    case 'dlview':go({view:'dl'});break;
    case 'autodel':dlOpts.autoDel=!dlOpts.autoDel;store.set('dlopts',dlOpts);renderPod();break;
    case 'deldone':Object.keys(dls).filter(k=>prog[k]?.done&&k!==settings.adEp).forEach(k=>delDl(k,true));msg('Borrados los episodios ya escuchados.');break;
    case 'delall':if(!delAllArm){delAllArm=true;renderPod();setTimeout(()=>{delAllArm=false;if(pv.view==='dl')renderPod()},4000);break}
      delAllArm=false;dlQueue.length=0;[...dlRun.keys()].forEach(cancelDl);dls={};store.set('dl',dls);DB.clear('audio').catch(()=>{});msg('Todas las descargas borradas.');renderPod();break;
    case 'auto':{const sb=subs.find(x=>x.pid==t.dataset.pid);if(sb){sb.auto=!sb.auto;
      if(sb.auto){const eps=shows[sb.pid]?.eps||pcache[sb.pid]?.eps||[];sb.autoFrom=eps[0]?.date||new Date().toISOString();sb.autoGot=[];store.set('subs',subs);autoDownload();msg(settings.profile==='low'?'Descargas automáticas en pausa por el perfil Ahorro.':'Se descargarán solos los episodios nuevos (y el último) mientras Onda esté abierta.')}
      else{store.set('subs',subs);msg('Descarga automática desactivada para este podcast.')}}renderPod();break}
    case 'seenall':subs.forEach(s=>markSeen(s.pid));for(const s of subs){const top=pcache[s.pid]?.eps?.[0]?.date;if(top&&top>s.seenAt)s.seenAt=top}store.set('subs',subs);badge();renderPod();break;
    case 'filter':pv.f=t.dataset.f;pv.n=60;renderPod();break;
    case 'sort':pv.sort=pv.sort==='new'?'old':'new';renderPod();break;
    case 'moreeps':pv.n+=60;$('#epList').innerHTML=epListHtml();break;
    case 'reshow':delete shows[pv.pid];openShow(pv.pid);pv.stack.pop();break;
  }
});
$('#podBox')?.addEventListener('submit',e=>{if(e.target.id==='podSearch'){e.preventDefault();const q=$('#podQ').value.trim();$('#podQ').blur();if(q)doSearch(q)}});
$('#podBox')?.addEventListener('input',e=>{if(e.target.id==='epQ'){pv.eq=e.target.value;pv.n=60;$('#epList').innerHTML=epListHtml()}});
$('#sub')?.addEventListener('click',()=>{
  if(kindOf(cur)!=='pod')return;
  showTab('tPod');epMap.set(cur.id,epMap.get(cur.id)||cur);pv.id=cur.id;go({view:'ep'});
  if(document.body.classList.contains('libOpen')===false&&matchMedia('(orientation:landscape) and (max-height:540px)').matches)libOpen(true);
});

/* ================= COMPARTIR =================
   Un enlace a Onda que abre esa emisora, ese podcast o ese episodio. */
const base=()=>location.origin+location.pathname;
function linkOf(it){
  const k=kindOf(it);
  if(it.manual||it.pid<0){if(it.feed)return it.feed;return it.url}
  if(it.pid&&!it.id)return `${base()}#p=${it.pid}`;
  if(k==='radio')return `${base()}#r=${encodeURIComponent(it.id)}`;
  if(k==='pod')return `${base()}#p=${it.pid}&e=${String(it.id).slice(1)}`;
  return null;
}
async function share(it,title){
  if(!it){msg('Pon algo a sonar para compartirlo.');return}
  const url=linkOf(it);if(!url){msg('Las canciones de tu dispositivo no se pueden compartir.');return}
  const text=kindOf(it)==='pod'&&it.pname?`${it.name} · ${it.pname}`:title||it.name;
  try{
    if(navigator.share){await navigator.share({title:text,text:`Escúchalo en Onda: ${text}`,url});return}
  }catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);msg('Enlace copiado. Pégalo donde quieras.')}catch{msg('Enlace: '+url)}
}
$('#share')?.addEventListener('click',()=>share(cur));
let linkRequest=0;
async function openLink(){
  const request=++linkRequest,ticket=picks;
  const active=()=>request===linkRequest&&ticket===picks;
  const h=new URLSearchParams(location.hash.slice(1));if(!h.has('r')&&!h.has('p'))return;
  history.replaceState(null,'',base());
  if(h.has('r')){
    try{
      const r=await api('/json/stations/byuuid/'+encodeURIComponent(h.get('r')));
      if(!active())return;
      if(!r?.[0])throw 0;
      const it=norm(r[0]);saveCur();stop();resetStream(it);wantPlay=false;cur=it;queue=[it];qi=0;queueGap=false;setMode('radio');showNow(it);render();
      setState(false,'Listo');msg(`Pulsa reproducir para escuchar «${it.name}».`);
    }catch{if(active())msg('No se ha encontrado la emisora del enlace.')}
  }else{
    const pid=+h.get('p'),eid=h.get('e');
    showTab('tPod');await openShow(pid);
    if(!active()||pv.view!=='show'||pv.pid!==pid)return;
    const e=eid&&epMap.get('e'+eid);
    if(e){pv.id=e.id;go({view:'ep'})}
    if(matchMedia('(orientation:landscape) and (max-height:540px)').matches)libOpen(true);
  }
}
addEventListener('hashchange',openLink);

/* ================= PESTAÑAS, PANEL Y MANDOS ================= */
function libOpen(o){document.body.classList.toggle('libOpen',o);$('#libBtn').setAttribute('aria-expanded',o)}
$('#pull')?.addEventListener('click',()=>$('.lib').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'}));
$('#libBtn')?.addEventListener('click',e=>{e.stopPropagation();libOpen(!document.body.classList.contains('libOpen'))});
$('#player')?.addEventListener('click',e=>{if(document.body.classList.contains('libOpen')&&!e.target.closest('button,input'))libOpen(false)});
const tabs={tFav:'pFav',tRadio:'pRadio',tPod:'pPod',tFiles:'pFiles',tMine:'pMine'};
function showTab(t){
  for(const k in tabs){$('#'+k).setAttribute('aria-selected',k===t);$('#'+tabs[k]).hidden=k!==t}
  if(t==='tMine')window.OndaProg?.paint();
  if(t==='tPod'){renderPod();refreshSubs()}
}
for(const t in tabs)$('#'+t).addEventListener('click',()=>showTab(t));

addEventListener('keydown',e=>{
  if($('#options').open||!$('#welcome').hidden||e.target.matches('input,select,textarea'))return;
  if($('#syncPanel')?.open)return;
  if(e.key==='Escape'){libOpen(false);closeFx();carOpen(false);window.OndaDeck?.close();window.OndaClasica?.close();window.OndaCasete?.close();window.OndaReloj?.close();window.OndaLetra?.close();return}
  const pod=kindOf(cur)==='pod';
  if(e.code==='Space'){e.preventDefault();toggle()}
  else if(e.key==='ArrowRight')pod?skip(30):step(1);
  else if(e.key==='ArrowLeft')pod?skip(-15):step(-1);
});
addEventListener('pagehide',saveCur);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveCur()});

/* pantalla encendida (Wake Lock) */
let wakeOn=store.get('wake',true),wl=null;
async function holdWake(){
  if(!wakeOn||wl||document.visibilityState!=='visible'||!navigator.wakeLock)return;
  try{wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null;showWake()});showWake()}catch{}
}
function showWake(){$('#wake').classList.toggle('lit',wakeOn);$('#wake').setAttribute('aria-pressed',wakeOn)}
$('#wake')?.addEventListener('click',async()=>{
  if(!navigator.wakeLock){msg('Este navegador no permite mantener la pantalla encendida. En iPhone hace falta iOS 18.4 o posterior.');return}
  wakeOn=!wakeOn;store.set('wake',wakeOn);
  if(wakeOn){await holdWake();msg(wl?'La pantalla no se apagará mientras Onda esté abierta.':'El sistema no ha dejado mantener la pantalla encendida.')}
  else{wl?.release();wl=null;msg('La pantalla se apagará como siempre.')}
  showWake();
});
document.addEventListener('visibilitychange',holdWake);
document.addEventListener('pointerdown',holdWake);
showWake();holdWake();

// color de la barra del sistema: el del fondo que se ve, para que no quede una franja oscura (o clara) encima
function paintTheme(){
  requestAnimationFrame(()=>{
    const el=!$('#welcome').hidden?$('#welcome'):carOn?$('#car'):window.OndaLetra?.open?$('#letra'):window.OndaDeck?.open?$('#deck'):window.OndaClasica?.open?$('#clasica'):window.OndaCasete?.open?$('#casete'):window.OndaReloj?.open?$('#reloj'):document.body,c=getComputedStyle(el).backgroundColor;
    document.querySelector('meta[name=theme-color]').content=c&&c!=='rgba(0, 0, 0, 0)'?c:'#0d0f14';
  });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',paintTheme);

/* ================= MODO COCHE =================
   Lo esencial, muy grande y con mucho contraste, para usarlo de un vistazo. */
let carOn=false,carWl=null;
const svgOf=id=>$('#'+id).innerHTML;
function carArtwork(){
  if(!carOn)return;
  const box=$('#carArt'),a=S.art;
  box.hidden=!cur||!a?.ok;
  if(box.hidden){box.replaceChildren();return}
  if(box.firstChild?.src!==a.img.src){
    const im=a.img.cloneNode();im.removeAttribute('style');box.replaceChildren(im);
  }
  box.classList.toggle('album',!!a.cover);
}
function paintCar(){
  carArtwork();
  if(!carOn)return;
  const k=kindOf(cur),pod=k==='pod';
  $('#carTitle').textContent=cur?cur.name:'Elige una emisora';
  $('#carSub').textContent=radioTrack?trackText(radioTrack):cur?$('#sub').textContent:'';
  $('#tunnel').hidden=!(returnRadio||(dls[settings.reserve]&&k==='radio'&&(!online()||retries)));
  $('#tunnel').textContent=returnRadio?'Volver a radio':'Reserva';
  $('#carAd').hidden=!!adReturn||k!=='radio'||!!cur?._ad||settings.adMode==='off'||!$('#tunnel').hidden;
  $('#carSt').textContent=$('#liveTx').textContent;
  const icon=$('#playIco').cloneNode(true);icon.removeAttribute('id');$('#carPlay').replaceChildren(icon);$('#carPlay').setAttribute('aria-label',$('#play').getAttribute('aria-label'));
  $('#carPrev').innerHTML=pod?svgOf('b15')+'<small>15 s</small>':svgOf('prev');$('#carPrev').setAttribute('aria-label',pod?'Retroceder 15 segundos':'Anterior');
  $('#carNext').innerHTML=pod?svgOf('f30')+'<small>30 s</small>':svgOf('next');$('#carNext').setAttribute('aria-label',pod?'Avanzar 30 segundos':'Siguiente');
  const list=presets();
  const back=adReturn||gapReturn,adTile=back?`<button class="carVolver" data-adback="1" style="--ph:${hueOf(back.station.name)}"><i aria-hidden="true">↩</i><span>Volver a ${esc(back.station.name)}</span><small>${gapReturn?'Sin cobertura':'Evitando anuncios'}${cur?._ad||cur?._gap?' con '+esc(cur.name):''} · vuelve sola ${gapReturn?'cuando haya señal':'con la próxima canción'}</small></button>`:'';
  $('#carFav').innerHTML=adTile+(window.OndaProg?.carChip()||'')+(list.length?list.map((it,i)=>it?`<button data-i="${i}" class="${cur?.id===it.id?'cur':''}"><span>${esc(settings.names?.[i]||it.name)}</span></button>`:'<span></span>').join(''):'<p>Marca emisoras como favoritas para tenerlas aquí.</p>');
}
async function carHold(){try{if(carOn&&!carWl&&navigator.wakeLock){carWl=await navigator.wakeLock.request('screen');carWl.addEventListener('release',()=>carWl=null)}}catch{}}
function carOpen(o){
  if(carOn===o)return;carOn=o;document.body.classList.toggle('driving',o);document.documentElement.classList.toggle('driving',o);
  document.documentElement.classList.toggle('carDay',$('#car').classList.contains('day'));$('#car').hidden=!o;
  if(o){paintCar();carHold();$('#carPlay').focus()}else{carWl?.release();carWl=null;$('#carBtn').focus()}
  paintTheme();
}
$('#carBtn')?.addEventListener('click',e=>{e.stopPropagation();carOpen(true)});
$('#rjBtn')?.addEventListener('click',e=>{e.stopPropagation();window.OndaReloj?.show()});
$('#carX')?.addEventListener('click',()=>carOpen(false));
$('#carPlay')?.addEventListener('click',()=>{toggle();setTimeout(paintCar,50)});
$('#carPrev')?.addEventListener('click',()=>kindOf(cur)==='pod'?skip(-15):step(-1));
$('#carNext')?.addEventListener('click',()=>kindOf(cur)==='pod'?skip(30):step(1));
$('#carAd')?.addEventListener('click',()=>adBreak('botón'));
$('#carFav')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.volver)return;if(b.dataset.adback){gapReturn?gapBack('botón'):adBackManual();return}
  const list=presets();playAt(list.filter(Boolean),list.filter(Boolean).indexOf(list[+b.dataset.i]))});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')carHold()});
new MutationObserver(paintCar).observe($('#liveTx'),{childList:true,characterData:true,subtree:true});
new MutationObserver(paintCar).observe($('#playIco'),{childList:true});

/* ================= EFECTO VISUAL ================= */
const FXS=[{id:'ondas',name:'Ondas',desc:'El de siempre: un anillo que respira con la música y ondas que se abren desde la carátula.'},...(window.OndaFX?.list||[])];
let fx=store.get('fx','ondas');if(!FXS.some(f=>f.id===fx))fx='ondas';
const bg=$('#bg');
if(window.OndaFX)OndaFX.init(bg,S);
function applyFx(){
  const on=settings.style!=='minimal'&&fx!=='ondas'&&!!window.OndaFX;
  document.documentElement.classList.toggle('fx',on);
  if(on)OndaFX.set(fx);
  const f=FXS.find(x=>x.id===fx);if($('#fxName'))$('#fxName').textContent=f?f.name:'Ondas';
  paintTheme();
}
// los efectos, por grupos; uno que no esté en ningún grupo va al final
const FX_GROUPS=[['Sobre la carátula',['ondas','vinilo','estanque','dial']],['Paisajes',['oceano','horizonte','aurora','espacio']],['Luz y color',['polvo','neon','lava']]];
function paintFxList(){
  const btn=f=>`<button class="fxo" data-fx="${f.id}" aria-pressed="${f.id===fx}"><i style="background:${fxSwatch(f.id)}"></i><span><b>${esc(f.name)}</b><span>${esc(f.desc)}</span></span></button>`;
  const used=new Set(FX_GROUPS.flatMap(g=>g[1]));
  const groups=[...FX_GROUPS,['Otros',FXS.map(f=>f.id).filter(id=>!used.has(id))]];
  $('#fxList').innerHTML=(window.OndaDeck?`<button class="fxo deckRow" data-deck="1"><i style="background:radial-gradient(circle at 50% 68%,#e8875a 0 9%,#0b0b0e 10% 34%,transparent 35%),linear-gradient(#c96b3c 0 46%,#050507 47%)"></i><span><b>Tocadiscos · pantalla completa</b><span>La carátula grande reflejada en el agua, con el vinilo girando y tus discos a los lados.</span></span></button>`:'')+
    (window.OndaClasica?`<button class="fxo deckRow" data-clasica="1"><i style="background:linear-gradient(135deg,#2c3039 0 50%,#a3abb8 50%)"></i><span><b>Clásica · pantalla completa</b><span>Un reproductor de escritorio de los 2000, con analizador, ecualizador y lista. Arriba, un interruptor cambia entre grafito y metal.</span></span></button>`:'')+
    (window.OndaCasete?`<button class="fxo deckRow" data-casete="1"><i style="background:linear-gradient(135deg,#1c1d20 0 50%,#c9ccd2 50%)"></i><span><b>Casete portátil · pantalla completa</b><span>Un reproductor de casete de bolsillo: la cinta con su etiqueta a bolígrafo y teclas que se hunden. Arriba, negro o aluminio.</span></span></button>`:'')+groups.map(([t,ids])=>{const l=ids.map(id=>FXS.find(f=>f.id===id)).filter(Boolean);return l.length?`<h3 class="fxg">${t}</h3>${l.map(btn).join('')}`:''}).join('');
}
const fxSwatch=id=>({horizonte:'linear-gradient(#2a4f8f 0 45%,#ffb27a 46% 52%,#3b3f5c 53% 70%,#1a1d2e 71%)',oceano:'radial-gradient(circle at 50% 38%,#ffd9a0 0 12%,transparent 13%),linear-gradient(#7aa6c9 0 45%,#0c3550 46%,#06192a)',espacio:'radial-gradient(circle at 45% 45%,#ffd6f0 0 6%,#b04fb8 18%,#3a1a5c 45%,#05040c 75%)',dial:'radial-gradient(circle,#e8875a 0 30%,#ffd08a 31% 52%,#c7cbd2 53% 58%,#4a2a14 59%)',ondas:'linear-gradient(135deg,var(--c1),var(--c2))',vinilo:'radial-gradient(circle,#e8e8ee 0 14%,#0b0b0e 15% 58%,#1d3b55 60%)',
  estanque:'radial-gradient(circle,var(--c1) 0 22%,#0e2233 24% 40%,#29506e 42% 46%,#0e2233 48%)',aurora:'linear-gradient(#0a0f2a 0 20%,#8a4bd8 30%,#2ee88f 50%,#06120f 62%,#0b1d26)',
  polvo:'radial-gradient(circle,#fff 0 6%,#7aa8ff 8%,#04050a 60%)',neon:'conic-gradient(#ff2d6f,#2dffb0,#3d6bff,#ff2d6f)',lava:'radial-gradient(circle at 30% 70%,var(--c1) 0 30%,transparent 32%),radial-gradient(circle at 70% 30%,var(--c2) 0 26%,#12101e 28%)'}[id]||'var(--line)');
function openFx(){if($('#options').open)$('#options').close();paintFxList();$('#fxSheet').hidden=false;$('#fxList [aria-pressed=true]')?.focus()}
function closeFx(){$('#fxSheet').hidden=true}
$('#fxBtn')?.addEventListener('click',e=>{e.stopPropagation();openFx()});
$('#fxClose')?.addEventListener('click',closeFx);
$('#fxSheet')?.addEventListener('click',e=>{
  if(e.target===e.currentTarget){closeFx();return}
  if(e.target.closest('[data-deck]')){closeFx();window.OndaDeck?.show();return}
  if(e.target.closest('[data-clasica]')){closeFx();window.OndaClasica?.show();return}
  if(e.target.closest('[data-casete]')){closeFx();window.OndaCasete?.show();return}
  const b=e.target.closest('[data-fx]');if(!b)return;
  settings.pool=[];store.set('options',settings);$('#fxPool').querySelectorAll('input').forEach(x=>x.checked=false);
  fx=b.dataset.fx;store.set('fx',fx);applyFx();paintFxList();
});
document.addEventListener('pointerdown',e=>{
  if(fx==='ondas'||e.target.closest('button,input,select,a,label,li,.lib,.sheet'))return;
  OndaFX?.tap(e.clientX,e.clientY);
});
applyFx();

/* ================= ANÁLISIS DEL AUDIO GUARDADO =================
   El audio de internet no se puede analizar en iPhone sin cortar el sonido con la pantalla bloqueada. Lo que está en el
   dispositivo (episodios descargados y canciones) sí: se decodifica aparte, sin tocar el reproductor, y se guarda una huella
   de graves, medios y agudos 40 veces por segundo. Los efectos la leen al ritmo de lo que suena. */
const ENV_HZ=40;let curEnv=null,envBusy=Promise.resolve();
async function computeEnv(blob,isMp3,dur){
  const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!AC)return null;
  const SR=22050,oac=new AC(1,SR,SR),stepN=Math.round(SR/ENV_HZ);
  const dec=ab=>new Promise((ok,ko)=>{try{const p=oac.decodeAudioData(ab,ok,ko);p?.catch?.(ko)}catch(e){ko(e)}});
  const out=[];let lb=0,lm=0,a0=0,a1=0,a2=0,n=0;
  const kb=1-Math.exp(-2*Math.PI*160/SR),km=1-Math.exp(-2*Math.PI*2200/SR);
  const feed=buf=>{const ch=buf.getChannelData(0);
    for(let i=0;i<ch.length;i++){const x=ch[i];lb+=kb*(x-lb);lm+=km*(x-lm);const m=lm-lb,h=x-lm;a0+=lb*lb;a1+=m*m;a2+=h*h;
      if(++n===stepN){out.push(Math.sqrt(a0/n),Math.sqrt(a1/n),Math.sqrt(a2/n));a0=a1=a2=0;n=0}}};
  if(isMp3&&blob.size>8e6){
    const CH=1.5e6;
    for(let off=0;off<blob.size;off+=CH){
      const ab=await blob.slice(off,Math.min(blob.size,off+CH)).arrayBuffer();
      try{feed(await dec(ab))}catch{if(dur){const f=Math.round(Math.min(CH,blob.size-off)/blob.size*dur*ENV_HZ);for(let j=0;j<f;j++)out.push(0,0,0)}}
      await wait(15);
    }
  }else{if(blob.size>25e6)return null;feed(await dec(await blob.arrayBuffer()))}
  if(out.length<30)return null;
  const env=new Uint8Array(out.length);
  for(let b=0;b<3;b++){
    const v=[];for(let i=b;i<out.length;i+=3*5)v.push(out[i]);v.sort((x,y)=>x-y);
    const p=v[Math.floor(v.length*.97)]||1e-6;
    for(let i=b;i<out.length;i+=3)env[i]=Math.min(255,Math.round(Math.pow(out[i]/p,.75)*235));
  }
  return env;
}
// carga la huella de lo que suena; si no existe y el audio está en el dispositivo, la calcula sin prisa
function loadEnv(it){
  curEnv=null;const k=kindOf(it);
  if(k==='file'){
    if(it.env){curEnv=it.env;return}
    envBusy=envBusy.then(async()=>{const rec=await DB.get('files',it.id).catch(()=>null);if(!rec)return;
      if(rec.env){it.env=rec.env}else{const e=await computeEnv(rec.blob,/mpeg|mp3/.test(rec.blob.type)||/\.mp3$/i.test(rec.blob.name||''),0).catch(()=>null);if(!e)return;it.env=e;DB.updateFile(it.id,{env:e}).catch(()=>{})}
      if(cur===it)curEnv=it.env}).catch(()=>{});
  }else if(k==='pod'&&dls[it.id]){
    envBusy=envBusy.then(async()=>{let e=await DB.get('audio','env:'+it.id).catch(()=>null);
      if(!e){const b=await getAudio(it.id).catch(()=>null);if(!b)return;e=await computeEnv(b,/mpeg|mp3/.test(b.type),it.dur).catch(()=>null);if(!e)return;DB.put('audio',e,'env:'+it.id).catch(()=>{})}
      if(cur===it)curEnv=e}).catch(()=>{});
  }
}

/* ================= ANÁLISIS Y DIBUJO ================= */
function tick(dt){
  S.t+=dt;S.beat=false;
  const real=playing&&audio?._an&&an,envOn=!real&&playing&&curEnv&&audio&&isFinite(audio.duration)&&audio.duration>0;S.real=!!(real||envOn);
  if(envOn){
    // al ritmo real de lo que suena: graves, medios y agudos de la huella guardada
    const fr=curEnv.length/3,j=Math.min(fr-1,Math.floor(audio.currentTime/audio.duration*fr))*3;
    const b=curEnv[j]/255,m=curEnv[j+1]/255,h=curEnv[j+2]/255;let lo=0;
    for(let i=0;i<64;i++){
      const x=i/63,v=x<.15?b:x<.5?b+(m-b)*(x-.15)/.35:m+(h-m)*(x-.5)/.5;
      const tg=Math.min(1,v*(.85+.3*Math.sin(S.t*3.1+i*1.7)*Math.sin(S.t*1.3+i*.4)));
      S.bins[i]+=(tg-S.bins[i])*.45;if(i<16)lo+=S.bins[i];
    }
    S.lv+=(lo/16-S.lv)*.3;
    S.bassAvg=S.bassAvg*.95+b*.05;
    if(b>S.bassAvg*1.22&&b>.35&&S.t-S.lastBeat>.26){S.beat=true;S.lastBeat=S.t;S.kick=Math.min(1,.5+b*.6)}else S.kick*=Math.exp(-dt*7);
  }else if(real){
    an.getByteFrequencyData(data);
    let lo=0,bass=0;for(let i=0;i<64;i++){const v=data[i]/255;S.bins[i]+=(v-S.bins[i])*.5;if(i<16)lo+=v;if(i>0&&i<7)bass+=v}
    bass/=6;S.lv+=(lo/16-S.lv)*.25;
    S.bassAvg=S.bassAvg*.96+bass*.04;
    if(bass>S.bassAvg*1.18&&bass>.25&&S.t-S.lastBeat>.28){S.beat=true;S.lastBeat=S.t;S.kick=1}else S.kick*=Math.exp(-dt*7);
  }else{
    const bpm=92+(hueOf(cur?.name||'')%36),ph=(S.t*bpm/60)%1;
    if(playing&&ph<S.ph){S.acc=Math.random()<.12?0:.55+Math.random()*.45;if(S.acc)S.beat=true}
    S.kick=playing?(S.acc??1)*Math.exp(-ph*7):S.kick*.9;
    S.ph=ph;let sum=0;
    for(let i=0;i<64;i++){const x=i/64,tg=playing?Math.min(1,(1-x)**1.4*(.3+.7*S.kick)+.22*(.5+.5*Math.sin(S.t*2.6+i*.55))*x+(.5+.5*Math.sin(S.t*1.3+i*.21))*.18+Math.random()*.07):.02;
      S.bins[i]+=(tg-S.bins[i])*.3;if(i<16)sum+=S.bins[i]}
    S.lv+=(sum/16-S.lv)*.2;
  }
  S.spinV+=((playing?Math.PI*2*33.333/60:0)-S.spinV)*Math.min(1,dt*1.6);S.spin+=S.spinV*dt;
  if(playing)S.listen+=dt;
  // en la radio no se sabe cuánto dura lo que suena: la aguja recorre una cara de LP (22 min) y vuelve a empezar
  if(kindOf(cur)==='radio')S.prog=(S.listen%1320)/1320;
}

/* «Ondas»: el anillo y las ondas dentro de la carátula */
const cv=$('#viz'),g=cv.getContext('2d');
let VW=0,ripples=[],lastSpawn=0,prevLv=0,level=0;
function size(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;VW=r.width;cv.width=r.width*d;cv.height=r.height*d;g.setTransform(d,0,0,d,0,0)}
const sizer=new ResizeObserver(size);sizer.observe(cv);
function drawOndas(now){
  const t=S.t,c=VW/2,base=VW*.26+6;
  const lv=playing?(S.real?S.lv:.38+.16*Math.sin(t*2.1)+.1*Math.sin(t*5.3+1)+.06*Math.sin(t*9.7)):.08+.03*Math.sin(t*1.2);
  level+=(lv-level)*.18;
  g.clearRect(0,0,VW,VW);
  const gap=playing?(S.real?.35:.9):2.6;
  if(!reduce&&(now-lastSpawn>gap*1000*(S.real&&level-prevLv>.03?.5:1))){ripples.push({r:base,a:.55*(.4+level)});lastSpawn=now}
  prevLv=level;
  ripples=ripples.filter((p,i)=>{p.r+=(playing?.9:.35)+level*1.6;p.a*=.985;const k=1-(p.r-base)/(c-base);
    if(k<=0||p.a<.01)return false;
    g.beginPath();g.arc(c,c,p.r,0,7);g.strokeStyle=colors[i%2];g.globalAlpha=p.a*k;g.lineWidth=1.5+2*k;g.stroke();return true});
  g.globalAlpha=1;
  const N=72,amp=VW*.09;
  g.beginPath();
  for(let i=0;i<=N;i++){
    const j=i%N,ang=j/N*Math.PI*2-Math.PI/2;
    let v;if(S.real){const m=j<N/2?j:N-j;v=S.bins[2+Math.floor(m/(N/2)*48)]}else v=level*(.55+.45*Math.sin(ang*3+t*1.7)*Math.sin(ang*2-t*1.1));
    const r=base+4+Math.max(0,v)*amp,x=c+Math.cos(ang)*r,y=c+Math.sin(ang)*r;i?g.lineTo(x,y):g.moveTo(x,y);
  }
  const lg=g.createLinearGradient(0,0,VW,VW);lg.addColorStop(0,colors[0]);lg.addColorStop(1,colors[1]);
  g.fillStyle=lg;g.globalAlpha=.32;g.fill();g.globalAlpha=.9;g.strokeStyle=lg;g.lineWidth=2;g.stroke();g.globalAlpha=1;
}
const stage=$('.stage');
/* En vertical, si no cabe todo (viaje, letra, programas, anuncios…), la carátula se encoge lo justo para que los mandos y la
   fila de abajo se vean siempre. Los efectos se dibujan sobre esta caja, así que cada variante queda en su sitio, más pequeña. */
function fitStage(){
  if(!matchMedia('(orientation:portrait)').matches||carOn){stage.style.removeProperty('max-width');return}
  const row=$('.player .row');if(!row||!row.offsetParent)return;
  stage.style.removeProperty('max-width');
  const natural=stage.getBoundingClientRect().width,view=window.visualViewport?.height||innerHeight;
  const over=row.getBoundingClientRect().bottom+scrollY+12-view;
  const w=over>0?Math.max(Math.min(natural,160),natural*.45,natural-over):0;
  if(w&&w<natural-1)stage.style.maxWidth=Math.floor(w)+'px';
}
let fitT=0;const fitSoon=()=>{cancelAnimationFrame(fitT);fitT=requestAnimationFrame(()=>{try{fitStage()}catch{}})};
try{new ResizeObserver(fitSoon).observe($('.player .meta'));addEventListener('resize',fitSoon);window.visualViewport?.addEventListener('resize',fitSoon);fitSoon()}catch{}
let last=performance.now();
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  // en el modo coche, o con la app oculta, no se dibuja nada: ni efectos ni carátulas (no se ven y gastan batería)
  if(carOn||document.hidden){setTimeout(()=>requestAnimationFrame(frame),250);return}
  if(window.OndaDeck?.open){tick(dt);OndaDeck.draw(dt);requestAnimationFrame(frame);return}
  if(window.OndaClasica?.open){tick(dt);OndaClasica.draw(dt);requestAnimationFrame(frame);return}
  if(window.OndaCasete?.open){tick(dt);OndaCasete.draw(dt);requestAnimationFrame(frame);return}
  if(window.OndaReloj?.open){OndaReloj.draw(dt);requestAnimationFrame(frame);return}
  if(settings.style==='minimal'){setTimeout(()=>requestAnimationFrame(frame),200);return}
  tick(dt);
  if(fx==='ondas'||!window.OndaFX)drawOndas(now);
  else{const r=stage.getBoundingClientRect();OndaFX.draw(dt,{cx:r.left+r.width/2,cy:r.top+r.height/2,r:r.width*.26})}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ================= BIENVENIDA =================
   Sale sola la primera vez que se abre Onda; después, desde Ajustes («Qué es Onda») o con ?modo=conoce. */
function installHtml(){
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const share='<svg viewBox="0 0 24 24" aria-label="compartir"><path d="M12 3l4 4-1.4 1.4L13 6.8V15h-2V6.8L9.4 8.4 8 7zM5 10h3v2H6v8h12v-8h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z"/></svg>';
  const dots='<svg viewBox="0 0 24 24" aria-label="menú"><path d="M12 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>';
  if(standalone)return '<p>Ya la tienes en tu pantalla de inicio. <b>¡Todo listo!</b> Toca «Empezar» y elige tu primera emisora.</p>';
  const steps=a=>`<p>Así la tendrás junto a tus apps, a un toque:</p><ol class="wSteps">${a.map((t,i)=>`<li><b class="n">${i+1}</b><span>${t}</span></li>`).join('')}</ol>`;
  if(isIOS)return steps(['Abre esta página en <b>Safari</b>.',`Toca el botón de compartir ${share}.`,'Elige <b>«Añadir a pantalla de inicio»</b>.']);
  if(/Android/i.test(navigator.userAgent))return steps(['Abre esta página en <b>Chrome</b>.',`Toca los tres puntos ${dots} de arriba a la derecha.`,'Elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.']);
  return '<p>En el ordenador, usa el botón de instalar de la barra de direcciones (Chrome o Edge) o guárdala en tus marcadores.</p>';
}
function openWelcome(){
  const w=$('#welcome'),tr=$('#wTrack');
  let box=$('#wInstall');if(box){const d=document.createElement('div');d.className='wTxt';box.closest('p').replaceWith(d);d.id='wInstallBox'}
  $('#wInstallBox').innerHTML=installHtml();
  w.hidden=false;tr.scrollLeft=0;paintWelcome();$('#wNext').focus();paintTheme();
}
function closeWelcome(){$('#welcome').hidden=true;store.set('welcomed',true);paintTheme()}
function paintWelcome(){
  const tr=$('#wTrack'),n=tr.children.length,i=Math.round(tr.scrollLeft/Math.max(1,tr.clientWidth)),last=i>=n-1;
  [...$('#wDots').children].forEach((d,j)=>d.classList.toggle('on',j===i));
  $('#wNext').textContent=last?'Empezar':'Siguiente';$('#wSkip').style.visibility=last?'hidden':'visible';
}
$('#wTrack')?.addEventListener('scroll',paintWelcome,{passive:true});
$('#wNext')?.addEventListener('click',()=>{
  const tr=$('#wTrack'),i=Math.round(tr.scrollLeft/tr.clientWidth);
  if(i>=tr.children.length-1)closeWelcome();else tr.scrollTo({left:(i+1)*tr.clientWidth,behavior:reduce?'auto':'smooth'});
});
$('#wSkip')?.addEventListener('click',closeWelcome);
$('#welcome')?.addEventListener('keydown',e=>{
  const tr=$('#wTrack'),i=Math.round(tr.scrollLeft/tr.clientWidth);
  if(e.key==='Escape')closeWelcome();
  else if(e.key==='ArrowRight')tr.scrollTo({left:(i+1)*tr.clientWidth});
  else if(e.key==='ArrowLeft')tr.scrollTo({left:Math.max(0,i-1)*tr.clientWidth});
});
$('#aboutBtn')?.addEventListener('click',()=>{$('#options').close();openWelcome()});

/* ================= PROGRAMACIÓN (Mi emisora) ================= */
window.OndaProg?.init(S,{
  play:(it,at)=>{progFlag=true;begin(it,at||0)},
  refresh:it=>{if(!radioTrack)showNow(it);render()},
  isPlaying:()=>playing,
  cur:()=>cur,
  curFinite:()=>!!cur&&kindOf(cur)!=='radio'&&playing,
  files:()=>lists.files,
  favStations:()=>{const seen=new Set(),out=[];for(const it of [...favs,...recents])if(it&&kindOf(it)==='radio'&&!seen.has(it.id)){seen.add(it.id);out.push(unprog(it))}return out},
  subs:()=>subs,
  // el episodio pendiente: el empezado más reciente; si no, el más nuevo sin escuchar de los que sigues (sin conexión, sólo lo descargado)
  pending:pid=>{
    const ok=e=>e&&e.url&&e.id!==settings.adEp&&(pid==null||e.pid==pid)&&!prog[e.id]?.done&&(online()||isDl(e.id));
    const started=Object.values(prog).filter(p=>!p.done&&p.t>15&&ok(p.ep)).sort((a,b)=>b.at-a.at)[0]?.ep;
    if(started)return epMap.get(started.id)||started;
    const fresh=subs.filter(s=>pid==null||s.pid==pid).flatMap(s=>pcache[s.pid]?.eps||[]).filter(ok).sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
    return fresh?(epMap.get(fresh.id)||fresh):null;
  },
  // Onda Viaje: los pendientes de los podcasts que sigues (los empezados y, de cada uno, los dos más nuevos sin escuchar)
  pendingList:()=>pendingList(),
  download:ep=>download(ep),
  prefetch:ep=>prefetch(ep),
  cancelPre:id=>cancelPre(id),
  // lo que le queda a lo que suena (canción o episodio), en segundos reales
  remain:()=>{if(!audio||!cur||kindOf(cur)==='radio')return null;const d=isFinite(audio.duration)&&audio.duration>0?audio.duration:cur.dur;return d?Math.max(0,(d-audio.currentTime)/rate()):null},
  dlState:id=>isDl(id)?'ok':dlRun.has(id)?'run':null,
  online:()=>online(),
  resumeAt:ep=>resumeAt(ep),
  markDone:ep=>{const d=ep.dur||(audio&&isFinite(audio.duration)?audio.duration:0);setProg(ep,d,d,true);badge();if(dlOpts.autoDel&&isDl(ep.id)&&ep.id!==settings.adEp)delDl(ep.id,true)},
  stationByTag:async tag=>{
    try{const p={tag,hidebroken:'true',order:'clickcount',reverse:'true',limit:'8'};const cc=$('#country').value;if(cc)p.countrycode=cc;if(location.protocol==='https:')p.is_https='true';
      const r=await api('/json/stations/search?'+new URLSearchParams(p));const s=r.map(norm).find(x=>x.url);return s||null}catch{return null}
  },
  msg:t=>msg(t),
  // un aviso con salida: añadir música en Archivos o editar la programación
  msgActs:t=>{const m=$('#msg');m.textContent=t+' ';const b=(txt,f)=>{const x=document.createElement('button');x.className='msgAct';x.textContent=txt;x.addEventListener('click',f);return x};
    m.append(b('Añadir música',()=>{msg('');libOpen(true);showTab('tFiles')}),' ',b('Editar programación',()=>{msg('');window.OndaProg?.edit?.()}))},
  dlSize:id=>dls[id]?.size||0,
  carOn:()=>carOn,
  paintCar:()=>paintCar(),
  msRestore:()=>{msHandlers(kindOf(cur))},
  // durante el aviso, lo que suena baja un poco (en iPhone una web no puede cambiar el volumen)
  duck:on=>{if(audio&&!isIOS)audio.volume=$('#vol').value/100*(on?.45:1)},
});

/* los pendientes de los podcasts que sigues: los empezados y, de cada uno, los dos más nuevos sin escuchar */
function pendingList(){
    const ok=e=>e&&e.url&&e.id!==settings.adEp&&isSub(e.pid)&&!prog[e.id]?.done,seen=new Set(),out=[];
    const add=(e,started)=>{if(seen.has(e.id))return;seen.add(e.id);const at=started?resumeAt(e):0;out.push({ep:light(e),started,left:Math.max(0,Math.round((e.dur||0)-at)),dl:isDl(e.id)})};
    Object.values(prog).filter(p=>!p.done&&p.t>15&&ok(p.ep)).sort((a,b)=>b.at-a.at).forEach(p=>add(epMap.get(p.ep.id)||p.ep,true));
    subs.flatMap(s=>(pcache[s.pid]?.eps||[]).filter(ok).slice(0,2)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).forEach(e=>add(epMap.get(e.id)||e,false));
    return out.slice(0,16);
}

/* ================= TOCADISCOS ================= */
window.OndaDeck?.init(S,{
  // la estantería: favoritas en su orden y después lo reciente que no sea favorito
  shelf:()=>{const seen=new Set(),out=[];for(const it of [...favs,...recents])if(it&&!seen.has(it.id)){seen.add(it.id);out.push(it)}return out.slice(0,24)},
  cur:()=>cur,
  play:it=>{const i=favs.findIndex(f=>f.id===it.id);if(i>=0)playAt(favs,i);else playRecent(it)},
  toggle:()=>toggle(),
  prev:()=>kindOf(cur)==='pod'?skip(-15):step(-1),
  next:()=>kindOf(cur)==='pod'?skip(30):step(1),
  kind:()=>kindOf(cur),
  theme:()=>paintTheme(),
});

/* las filas de etiquetas (estilos de radio, categorías de podcasts): en el ordenador, sin dedo, se desplazan
   con la rueda del ratón o arrastrando; tras arrastrar no se pulsa la etiqueta en la que se suelta */
(()=>{
  const row=t=>{const c=t?.closest?.('.chips');return c&&!c.classList.contains('wrap')&&c.scrollWidth>c.clientWidth+1?c:null};
  document.addEventListener('wheel',e=>{const c=row(e.target);if(!c||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const max=c.scrollWidth-c.clientWidth;if((e.deltaY<0&&c.scrollLeft<=0)||(e.deltaY>0&&c.scrollLeft>=max-1))return;
    e.preventDefault();c.scrollLeft+=e.deltaY*(e.deltaMode===1?32:1)},{passive:false});
  let d=null;
  document.addEventListener('pointerdown',e=>{const c=e.pointerType==='mouse'&&e.button===0&&row(e.target);d=c?{c,x:e.clientX,s:c.scrollLeft,moved:false}:null});
  document.addEventListener('pointermove',e=>{if(!d)return;const dx=e.clientX-d.x;if(Math.abs(dx)>5)d.moved=true;if(d.moved){d.c.scrollLeft=d.s-dx;d.c.classList.add('dragging')}});
  document.addEventListener('pointerup',()=>{if(d?.moved){const c=d.c;setTimeout(()=>c.classList.remove('dragging'))}else d=null});
  document.addEventListener('click',e=>{if(d?.moved&&d.c.contains(e.target)){e.stopPropagation();e.preventDefault()}d=null},true);
})();

/* ================= «CLÁSICA» Y «CLÁSICA METAL» ================= */
window.OndaClasica?.init(S,{
  cur:()=>cur,kind:()=>kindOf(cur),playing:()=>playing,
  toggle:()=>toggle(),
  stop:()=>{if(playing)toggle();if(audio&&kindOf(cur)!=='radio'&&isFinite(audio.duration)){audio.currentTime=0;onTime(audio,true)}},
  prev:()=>kindOf(cur)==='pod'?skip(-15):step(-1),
  next:()=>kindOf(cur)==='pod'?skip(30):step(1),
  pos:()=>({t:audio&&isFinite(audio.currentTime)?audio.currentTime:0,d:audio&&isFinite(audio.duration)?audio.duration:0}),
  seek:t=>{if(audio&&isFinite(audio.duration)){audio.currentTime=Math.max(0,Math.min(audio.duration-1,t));onTime(audio,true)}},
  text:()=>({title:$('#title').textContent,sub:$('#sub').textContent,state:$('#liveTx').textContent,busy:document.body.classList.contains('busy')}),
  local:()=>kindOf(cur)==='file'||!!(cur&&isDl(cur.id)),
  isFav:()=>!!cur&&isFav(cur.id),toggleFav:()=>{if(cur)toggleFav(cur)},
  opt:k=>settings[k],setOpt:(k,v)=>{settings[k]=v;saveOptions()},
  vol:()=>+$('#vol').value,setVol:v=>{$('#vol').value=v;setVol(v)},ios:isIOS,
  // el ecualizador actúa si el sonido pasa por el navegador (en iPhone, nunca; en otros, según la emisora)
  eqLive:()=>!!(audio?._an&&ctx&&ctx.state==='running'),
  lists:()=>({fav:favs.filter(Boolean),pod:pendingList(),mus:lists.files}),
  playIn:(tab,i)=>{
    if(tab==='fav')playAt(favs,i);
    else if(tab==='mus')playAt(lists.files,i);
    else{const x=pendingList()[i];if(x)begin(epMap.get(x.ep.id)||x.ep,resumeAt(x.ep))}
  },
  add:tab=>{
    if(tab==='mus'){$('#files').click();return}
    if(tab==='pod'){OndaClasica.close();libOpen(true);$('#tPod').click();return}
    if(!cur)msg('Pon algo a sonar y toca «+ Añadir» para guardarlo en Favoritas.');else if(isFav(cur.id))msg('Ya está en Favoritas.');else toggleFav(cur);
  },
  library:tab=>{libOpen(true);$({fav:'#tFav',pod:'#tPod',mus:'#tFiles'}[tab]).click()},
  msg:t=>msg(t),
  theme:()=>paintTheme(),
});

/* ================= PUBLICIDAD EN LA RADIO =================
   La publicidad de la emisora no se quita: mientras dura suena una alternativa (una canción tuya, un episodio descargado
   elegido, otra emisora o un sonido de fondo) y después se vuelve a la emisora. Se lanza con «Evitar anuncios» o sola, si la
   emisora los marca. */
// adHold: el usuario ha vuelto a la emisora a mano durante los anuncios. Mientras dure esa tanda (hasta que la emisora
// anuncie una canción, o 15 minutos), las marcas de publicidad no vuelven a quitarla; el botón sí.
const adHeld=st=>!!(adHold&&st&&adHold.key===(st.id||st.url)&&Date.now()<adHold.until);
function holdAds(st){adHold={key:st.id||st.url,at:Date.now(),until:Date.now()+15*60e3};logEv('anuncios','vuelve a mano: sin saltos automáticos en esta tanda')}
function adBackManual(){if(adReturn)holdAds(adReturn.station);adBack()}
async function adBreak(why){
  if(why==='botón')adHold=null;else if(adHeld(cur))return;
  if(kindOf(cur)!=='radio'||adReturn||cur?._ad||window.OndaZap?.active())return;
  // lo que sonaba justo antes (al marcar publicidad, la emisora deja de decirlo enseguida): la referencia para volver
  const before=radioTrack&&!radioTrack.ad?trackText(radioTrack):null;
  const ticket=picks,station=cur,min=Math.max(1,+settings.adMin||3);let mode=settings.adMode||'music',alt=null;
  if(mode==='off')return;
  if(mode==='music'){const f=lists.files.filter(x=>x.dur>0);if(f.length)alt={...f[Math.floor(Math.random()*f.length)],_ad:true};else mode='sound'}
  let altAt=0;
  if(mode==='podcast'){const ep=adEpisode();if(ep){alt={...ep,_ad:true};altAt=adEpStart(ep)}else mode='sound'}
  if(mode==='station'){const s=[...favs,...recents].find(x=>x&&kindOf(x)==='radio'&&x.id===settings.adStation&&x.id!==station.id);if(s)alt={...unprog(s),_ad:true};else mode='sound'}
  if(mode==='sound'){const ids=(window.OndaSonidos?.list||[]).map(x=>x[0]),sid=ids.includes(settings.adSound)?settings.adSound:'lluvia';try{alt={...await window.OndaSonidos.get(sid),_ad:true}}catch{return}}
  if(!alt||cur!==station||ticket!==picks||!wantPlay)return;
  // la emisora no se corta: su reproductor sigue conectado, en silencio. Al volver se oye el directo sin conexión nueva (las que
  // ponen un anuncio al conectar, como las de Triton, no lo repiten). En el iPhone hace falta el segundo reproductor con
  // permiso, y con la pantalla bloqueada no: el iPhone para los reproductores silenciados.
  const keepEl=audio&&!audio.paused&&audio.readyState>=2&&kindOf(cur)==='radio'&&(!isIOS||(!document.hidden&&(audio!==el1||elSpare)))?audio:null;
  if(keepEl){
    keepEl.muted=true;keepEl._moveAt=Date.now();keepEl.addEventListener('timeupdate',()=>{keepEl._moveAt=Date.now()});
    audio=null;if(isIOS&&keepEl===el1){el1=elSpare;elSpare=null}
    adKeep={el:keepEl,key:station.id||station.url};logEv('anuncios','la emisora sigue en silencio por detrás');
  }
  adReturn={station,until:Date.now()+min*60e3};   // vuelve con lo primero que llegue: canción nueva en la emisora, fin de la alternativa o el máximo
  // mientras suena la alternativa, se sigue la información de la emisora (sin su audio): en cuanto anuncia una canción
  // distinta de la que había, se vuelve. Sólo las emisoras que la publican aparte del audio; con las demás, el tiempo.
  startAdWatch(station,streamUrl||station.url,before);
  msg(`Mientras hay anuncios en ${station.name}, suena ${alt.name}. Vuelvo cuando anuncie otra canción.`);
  progFlag=true;begin(alt,altAt);paintActs();
}
function adBack(){const r=adReturn;if(!r){stopAdWatch();return}msg('');progFlag=true;adReturning=true;try{begin(r.station)}finally{adReturning=false}paintActs()}
// el reproductor de la emisora durante los anuncios: sigue conectado y en silencio. Sólo vale si sigue avanzando
function adKeepTake(st){const k=adKeep;adKeep=null;if(!k)return null;const el=k.el;
  if(k.key===(st.id||st.url)&&!el.paused&&!el.error&&Date.now()-(el._moveAt||0)<4000)return el;
  logEv('anuncios','la emisora de fondo se había parado: conexión nueva');adKeepKill(el);return null}
function adKeepKill(el){try{el.pause();el.removeAttribute('src');el.load()}catch{}if(isIOS&&!elSpare&&el!==el1)elSpare=el}
// el episodio reservado para los anuncios: tiene que estar descargado (suena al instante)
function adEpisode(){const d=dls[settings.adEp];if(!d)return null;return light(epMap.get(d.ep.id)||d.ep)}
function adEpStart(ep){
  const fixed=Math.max(0,+settings.adEpAt||0),pos=store.get('adPos',null),d=ep.dur||0;
  if(settings.adEpFrom==='resume'&&pos?.id===ep.id&&pos.t>fixed&&(!d||pos.t<d-20))return Math.max(fixed,pos.t-3);   // retoma unos segundos antes
  return d&&fixed>=d-5?0:fixed;
}
function stopAdWatch(){try{adWatch?.()}catch{}adWatch=null;clearTimeout(adBackT);adBackT=null;if(adKeep){const k=adKeep;adKeep=null;adKeepKill(k.el)}}
function startAdWatch(station,url,before){
  try{adWatch?.()}catch{}adWatch=null;clearTimeout(adBackT);adBackT=null;   // sin soltar la emisora que sigue por detrás
  let base=before;const t0=Date.now();
  try{adWatch=window.OndaMusic?.start(url,station.name,{...settings,radioIcy:false,artQuality:'off',radioCatalog:false,period:12000},t=>{
    if(!adReturn||adReturn.station!==station||!t||t.ad)return;
    const txt=trackText(t);
    // si no se sabía qué sonaba al saltar, la primera canción que llega (aún la de antes de los anuncios) es la referencia
    if(base==null){if(Date.now()-t0<20000){base=txt;return}base='';}
    if(txt&&txt!==base&&!adBackT){const back=()=>{adBackT=null;if(adReturn?.station!==station)return;if(!wantPlay){adReturn.until=Date.now();return}msg(`Ya hay canción en ${station.name}: vuelvo.`);adBack()};
      const w=trackWait(t,station);if(w<300)back();else adBackT=setTimeout(back,w)}
  })||null}catch{adWatch=null}
}
/* Ajustes: el episodio de los anuncios. Sólo los descargados; el punto de inicio en minutos y segundos. */
function paintAdOpts(){
  const mode=settings.adMode||'music';
  document.querySelectorAll('[data-adm]').forEach(el=>el.hidden=!el.dataset.adm.split(' ').includes(mode));
  const eps=Object.values(dls).map(d=>epMap.get(d.ep.id)||d.ep).filter(e=>e?.url);
  const pods=[...new Map(eps.map(e=>[String(e.pid),e.pname||'Podcast'])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es'));
  const chosen=dls[settings.adEp]?.ep;
  let pid=settings.adPod||(chosen?String(chosen.pid):'');if(!pods.some(x=>x[0]===pid))pid=pods[0]?.[0]||'';
  $('#adPod').innerHTML=pods.length?pods.map(([id,n])=>`<option value="${esc(id)}" ${id===pid?'selected':''}>${esc(n)}</option>`).join(''):'<option value="">No hay episodios descargados</option>';
  const list=eps.filter(e=>String(e.pid)===pid).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('#adEp').innerHTML=(list.some(e=>e.id===settings.adEp)?'':'<option value="">Elige un episodio</option>')+list.map(e=>`<option value="${esc(e.id)}" ${e.id===settings.adEp?'selected':''}>${esc(e.name)}${e.dur?' · '+fmtDur(e.dur):''}</option>`).join('');
  const at=Math.max(0,+settings.adEpAt||0);$('#adAtM').value=Math.floor(at/60);$('#adAtS').value=at%60;
  const ok=!!adEpisode();$('#adTry').disabled=!ok;
  const warn=mode==='podcast'&&!ok?(settings.adEp?'El episodio elegido ya no está descargado: mientras tanto suena el sonido de fondo. ':pods.length?'Elige un episodio. Mientras tanto suena el sonido de fondo. ':'Descarga algún episodio para poder elegirlo. Mientras tanto suena el sonido de fondo. '):'';
  $('#adPodMsg').textContent=warn+'También se elige desde la pantalla de un episodio descargado, con «Usar en los anuncios desde aquí». El episodio elegido no se borra solo, no cuenta como escuchado y no entra en Onda Viaje ni en Mi emisora.';
}
$('#adPod')?.addEventListener('change',e=>{settings.adPod=e.target.value;saveOptions();paintAdOpts()});
$('#adEp')?.addEventListener('change',e=>{settings.adEp=e.target.value;settings.adPod=$('#adPod').value;store.set('adPos',null);saveOptions();paintAdOpts()});
function adAtSet(){
  const m=Math.max(0,Math.floor(+$('#adAtM').value||0)),sec=Math.min(59,Math.max(0,Math.floor(+$('#adAtS').value||0)));
  let t=m*60+sec;const d=adEpisode()?.dur;if(d&&t>d-5){t=Math.max(0,Math.floor(d-5));msg('El episodio dura '+fmtT(d)+': el inicio queda en '+fmtT(t)+'.')}
  settings.adEpAt=t;store.set('adPos',null);saveOptions();paintAdOpts();
}
$('#adAtM')?.addEventListener('change',adAtSet);$('#adAtS')?.addEventListener('change',adAtSet);
// probarlo: suena desde ese punto sin tocar su progreso
$('#adTry')?.addEventListener('click',()=>{const ep=adEpisode();if(!ep)return;unlock();begin({...ep,_ad:true,_try:true},+settings.adEpAt||0)});
/* ================= SIN COBERTURA: un relleno mientras no hay señal =================
   Si la radio se queda sin avanzar por falta de cobertura, suena lo elegido en Ajustes (de fábrica, ruido rosa, que se genera en
   el teléfono y no necesita nada descargado) y, en cuanto la emisora vuelve a responder, se vuelve a ella. */
async function gapStart(again){
  const ticket=picks,station=again?gapReturn?.station:cur;if(!station)return;
  let mode=settings.gapMode||'sound',alt=null;if(mode==='off')return;
  if(mode==='music'){const f=lists.files.filter(x=>x.dur>0);if(f.length)alt={...f[Math.floor(Math.random()*f.length)],_gap:true};else mode='sound'}
  if(mode==='reserve'){const d=dls[settings.reserve];if(d&&!(again&&cur?.id===d.ep.id)){const ep=epMap.get(d.ep.id)||d.ep;alt={...light(ep),_gap:true,_at0:resumeAt(ep)}}else mode='sound'}
  if(mode==='sound'){
    const ids=(window.OndaSonidos?.list||[]).map(x=>x[0]);let sid=ids.includes(settings.gapSound)?settings.gapSound:'rosa';
    if(sid!=='rosa'&&sid!=='marron'&&!(await window.OndaSonidos?.saved(sid)))sid='rosa';   // una grabación sin guardar no sonaría sin cobertura
    try{alt={...await window.OndaSonidos.get(sid),_gap:true}}catch{return}
  }
  if(!alt||ticket!==picks||!wantPlay||(again?!gapReturn:cur!==station))return;
  if(!again){gapReturn={station};logEv('sin cobertura','relleno: '+alt.name)}
  gapReturn.msg=`Sin cobertura: suena ${alt.name} hasta que vuelva ${station.name}.`;msg(gapReturn.msg);
  progFlag=true;begin(alt,alt._at0||0);paintActs();
  clearInterval(gapIv);gapIv=setInterval(gapProbe,5000);
}
// ¿vuelve la emisora? Se prueba en silencio mientras sigue sonando el relleno, y sólo cuando suena de verdad Onda se queda con
// ese mismo reproductor (sin hueco ni conexión doble). Una respuesta de error (503) o la página de un wifi público no suenan:
// el relleno sigue. Sólo se mira si el teléfono dice que hay conexión.
let gapProbing=false,gapLocked=0,gapDirectAt=0,gapDirectN=0;   // vueltas a prueba fallidas: cada vez se espera más (30 s, 1 min… hasta 5 min)
function gapProbe(){
  if(!gapReturn||gapProbing||!online()||!wantPlay)return;gapProbing=true;   // en pausa no se vuelve sola
  const owner=gapReturn,st=owner.station,el=new Audio();el.playsInline=true;el.preload='auto';el.muted=true;el.volume=$('#vol').value/100;el.src=st.url;
  let over=false;const t=setTimeout(()=>end(false,'tiempo'),12000);
  function end(ok,why){
    if(over)return;over=true;clearTimeout(t);gapProbing=false;
    if(ok&&gapReturn===owner&&wantPlay&&cur?._gap){
      gapLocked=0;const r=gapReturn;gapStop();logEv('vuelve la cobertura','probada en silencio');msg('');el.muted=false;progFlag=true;begin(r.station,0,el);paintActs();return}
    try{el.pause();el.removeAttribute('src');el.load()}catch{}
    // con la pantalla bloqueada el iPhone puede no dejar probar en silencio: se mira si responde y se vuelve a prueba
    if((why==='NotAllowedError'||(document.hidden&&why==='tiempo'))&&gapReturn===owner&&++gapLocked>=2&&Date.now()>=gapDirectAt)gapFetch(st);
  }
  el.addEventListener('timeupdate',()=>{if(el.currentTime>.3)end(true)});
  el.addEventListener('error',()=>end(false,'error'));
  el.play().catch(e=>end(false,e.name));
}
function gapFetch(st){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),6000);
  // Una respuesta opaca también puede ser un 503 o una página de acceso del wifi.
  // Si no podemos comprobarla, sigue el relleno hasta que funcione la prueba de audio.
  const owner=gapReturn;
  fetch(st.url,{cache:'no-store',signal:c.signal}).then(r=>{
    c.abort();
    if(r.ok&&/^audio\//i.test(r.headers.get('content-type')||'')&&gapReturn===owner&&wantPlay)
      gapBack('responde con audio (sin poder probarla en silencio)');
  },()=>{}).finally(()=>clearTimeout(t));
}
// vuelta directa (botón «Volver a…» o sin poder probar): si la emisora no arranca en 8 s o da error, el relleno vuelve al momento
function gapBack(why){const r=gapReturn;gapStop();if(!r)return;logEv('vuelve la cobertura',why);msg('');progFlag=true;gapTry={st:r.station,at:Date.now()};begin(r.station);paintActs()}
function gapDirectFailed(){gapDirectN++;gapDirectAt=Date.now()+Math.min(300e3,15e3*2**gapDirectN)}
function gapStop(){gapReturn=null;gapLocked=0;clearInterval(gapIv);gapIv=null}
function paintGapOpts(){document.querySelectorAll('[data-gap]').forEach(el=>el.hidden=el.dataset.gap!==(settings.gapMode||'sound'))}

// los botones bajo el título: la letra, los programas de la emisora y los anuncios (o volver a la emisora)
function paintActs(){
  const radio=kindOf(cur)==='radio'&&!cur?._ad;
  $('#progsBtn').hidden=!radio||!online();
  const ad=$('#adsBtn');
  if(adReturn||gapReturn){const r=adReturn||gapReturn;ad.hidden=false;ad.querySelector('span').textContent='Volver a '+r.station.name;ad.classList.add('on')}
  else{ad.hidden=!radio||settings.adMode==='off';ad.querySelector('span').textContent='Evitar anuncios';ad.classList.remove('on')}
  if(carOn)paintCar();
}
$('#adsBtn')?.addEventListener('click',()=>gapReturn?gapBack('botón'):adReturn?adBackManual():adBreak('botón'));
$('#progsBtn')?.addEventListener('click',()=>{if(!cur)return;libOpen(true);showTab('tPod');doSearch(cur.name.replace(/\b(fm|am|radio|online|en directo)\b/gi,'').trim()||cur.name)});
/* los sonidos, en Mi Onda */
function paintSounds(){
  const box=$('#sndCard');if(!box||!window.OndaSonidos)return;
  box.innerHTML=`<div class="pcard sndc"><div><b>Sonidos para dormir o concentrarte</b><span>Grabaciones reales, en alta calidad. Cada una se descarga la primera vez (unos 2,5 MB) y queda en el teléfono. Con el temporizador, se apagan solos.</span></div>
    <div class="chips wrap">${OndaSonidos.list.map(([id,n,e])=>`<button data-snd="${id}" class="${cur?.id==='snd-'+id?'on':''}">${e} ${esc(n)}</button>`).join('')}</div>
    <details class="sndCred"><summary>Créditos de las grabaciones</summary><ul>${OndaSonidos.credits.map(c=>`<li>${esc(c.name)}: ${esc(c.author)} · ${esc(c.license)} · <a href="${esc(c.url)}" target="_blank" rel="noopener">origen</a></li>`).join('')}</ul>
    <small>Del proyecto abierto Blanket; convertidas a AAC y preparadas como bucles. Los ruidos rosa y marrón los genera Onda.</small></details></div>`;
}
$('#pMine')?.addEventListener('click',e=>{const b=e.target.closest('[data-snd]');if(!b)return;
  const id=b.dataset.snd;window.OndaSonidos.saved(id).then(ok=>{if(!ok&&!['rosa','marron'].includes(id))b.textContent='Descargando…'});
  // El último toque decide aunque las descargas terminen en otro orden.
  const tk=++picks;
  window.OndaSonidos.get(id).then(it=>{if(tk===picks)begin(it);paintSounds()}).catch(()=>{
    paintSounds();if(tk!==picks)return;
    msg(online()?'No se ha podido descargar el sonido. Prueba otra vez.':'Sin conexión: este sonido aún no está guardado en el teléfono.')})});
paintSounds();

/* ================= «CASETE PORTÁTIL» ================= */
window.OndaCasete?.init(S,{
  cur:()=>cur,kind:()=>kindOf(cur),playing:()=>playing,
  toggle:()=>toggle(),
  prev:()=>step(-1),next:()=>step(1),
  pos:()=>({t:audio&&isFinite(audio.currentTime)?audio.currentTime:0,d:audio&&isFinite(audio.duration)?audio.duration:0}),
  seek:t=>{if(audio&&isFinite(audio.duration)){audio.currentTime=Math.max(0,Math.min(audio.duration-1,t));onTime(audio,true)}},
  text:()=>({title:$('#title').textContent,sub:$('#sub').textContent}),
  // la etiqueta, a bolígrafo: arriba el álbum (o la emisora) y el artista; abajo, la canción
  label:()=>{
    const k=kindOf(cur);if(!cur)return {l1:'Onda',l2:''};
    if(k==='radio'){const t=radioTrack;return t?{l1:[t.album||cur.name,t.artist].filter(Boolean).join(' — '),l2:t.title}:{l1:cur.name,l2:'En directo'}}
    if(k==='pod')return {l1:cur.pname||'Podcast',l2:cur.name};
    return {l1:[cur.album||'Mi música',cur.artist].filter(Boolean).join(' — '),l2:cur.name};
  },
  opt:k=>settings[k],setOpt:(k,v)=>{settings[k]=v;saveOptions()},
  theme:()=>paintTheme(),
});

/* ================= MODO MESILLA Y ESCRITORIO ================= */
/* ================= ZAPPING: las 6 emisoras principales, con lo que suena en cada una ================= */
window.OndaZap?.init({
  log:m=>logEv('zapping',m),
  stations:()=>presets().filter(x=>x&&kindOf(x)==='radio').slice(0,6).map(unprog),
  cur:()=>cur,settings:()=>settings,hue:n=>hueOf(n),msg:t=>msg(t),
  stopMain:()=>{
    picks++;wantPlay=false;
    clearTimeout(reconT);reconT=null;retries=0;
    adReturn=null;stopAdWatch();gapStop();gapTry=null;
    stop();setState(false,'En pausa');
  },
  // mientras está abierto, Onda no arranca nada por su cuenta: sin salto de anuncios en curso y con la programación en pausa
  hold:()=>{if(adReturn){adReturn=null;stopAdWatch();paintActs()}window.OndaProg?.onManual?.({})},
  // al salir sin quedarse con nada del zapping: las órdenes y la pantalla bloqueada vuelven a ser de Onda, con lo que de verdad suena
  release:adopting=>{msHandlers(kindOf(cur));if(adopting||!('mediaSession' in navigator))return;navigator.mediaSession.playbackState=playing?'playing':'paused';
    if(cur){showNow(cur);if(radioTrack){const t=radioTrack;radioTrack=null;displayTrack(t,null,null,true)}}},
  // lo que suena en Onda mientras el zapping no ha cambiado a ninguna banda: pausa y play le llegan a ella
  mainPause:pauseMain,
  mainPlay:()=>{if(!playing)toggle(true)},
  vol:()=>$('#vol').value/100,
  // al salir: Onda se queda con el reproductor que sonaba (sin conexión nueva), con la canción y la carátula que ya se sabían
  mainTrack:()=>radioTrack,
  delay:(t,st,el)=>trackWait(t,st,el)/1000,
  adopt:(st,el,track,next)=>{
    begin(st,0,el);
    if(cur!==st)return;
    if(track)trackIn(track);
    if(next&&next.el===el)trackIn(next.t,null,next);
  },
  isPlaying:()=>playing,
});
function zapStations(){return presets().filter(x=>x&&kindOf(x)==='radio')}
// el icono y la tarjeta, sólo con al menos 2 emisoras favoritas
function paintZap(){
  const ok=!!window.OndaZap&&zapStations().length>=2;
  if($('#zapBtn'))$('#zapBtn').hidden=!ok;
  const box=$('#zapCard');if(!box)return;
  box.innerHTML=ok?`<div class="pcard"><i class="plogo" style="width:52px;height:52px;background:linear-gradient(140deg,#3a2a6b,#0e1220);color:#fff">${$('#zapBtn').innerHTML}</i><div><b>Zapping</b><span>Tus ${Math.min(6,zapStations().length)} emisoras principales en una pantalla, con lo que suena en cada una. Toca una y cambia al instante.</span></div><div class="pbtns"><button class="pill on" data-zap="1">Abrir el zapping</button></div></div>`:'';
}
$('#zapBtn')?.addEventListener('click',e=>{e.stopPropagation();window.OndaZap?.show()});
$('#pMine')?.addEventListener('click',e=>{if(e.target.closest('[data-zap]'))window.OndaZap?.show()});
paintZap();
window.OndaReloj?.init({
  opt:k=>settings[k],setOpt:(k,v)=>{settings[k]=v;store.set('options',settings)},theme:()=>paintTheme(),
  toggle:()=>toggle(),playing:()=>playing,
  nowPlaying:()=>cur?{title:kindOf(cur)==='radio'&&radioTrack?radioTrack.title:$('#title').textContent,sub:kindOf(cur)==='radio'?(radioTrack?[radioTrack.artist,cur.name].filter(Boolean).join(' · '):cur.name):$('#sub').textContent}:{title:'',sub:''},
  sleep:()=>sleepEnd?{fin:true}:sleepAt?{at:sleepAt,total:sleepTotal}:null,
  sleepCycle:()=>$('#sleep').click(),
  upcoming:()=>window.OndaProg?.upcoming?.()||null,
  monthHours:()=>{const sec=store.get('usage',{}).seconds||0,h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);return h?`${h} h ${String(m).padStart(2,'0')} min`:`${m} min`},
  listenMin:()=>Math.floor((S.listen||0)/60),
  cover:()=>S.art?.ok&&S.art.img?.src||'',
});
function paintClockCard(){
  const box=$('#rjCard');if(!box||!window.OndaReloj)return;
  box.innerHTML=`<div class="pcard"><i class="plogo" style="width:52px;height:52px;background:linear-gradient(140deg,#2a3148,#0e1220);font-size:24px">🕰</i><div><b>Reloj de mesilla</b><span>Veinticinco relojes a pantalla completa, con la pantalla siempre encendida.</span></div><div class="pbtns"><button class="pill on" data-rj="1">Abrir el reloj</button></div></div>`;
}
$('#pMine')?.addEventListener('click',e=>{if(e.target.closest('[data-rj]'))window.OndaReloj?.show()});
paintClockCard();

/* ================= LA LETRA DE LAS CANCIONES ================= */
window.OndaLetra?.init({
  on:()=>!!settings.lyrics,
  item:()=>{
    const k=kindOf(cur);
    if(k==='radio'&&radioTrack&&cur)return {kind:'radio',station:cur.id,stationName:cur.name,title:radioTrack.title,artist:radioTrack.artist,album:radioTrack.album,pos:radioTrack._pos??mediaPos(),first:!!radioTrack._first};
    if(k==='file'&&cur)return {kind:'file',title:cur.name,artist:cur.artist||'',album:cur.album||'',dur:cur.dur||0};
    return null;
  },
  pos:()=>audio&&isFinite(audio.currentTime)?audio.currentTime:0,
  ask:()=>{try{cancelMusic?.now?.()}catch{}},   // la letra ha terminado: preguntar ya qué suena
  cover:()=>S.art?.ok&&S.art.img?.src&&!S.art.img.src.startsWith('blob:')?S.art.img.src:(S.art?.ok&&S.art.img?.src)||'',
  theme:()=>paintTheme(),
});
// en Ajustes: los desfases aprendidos de cada emisora, y olvidarlos
function paintLyrOff(){
  const o=window.OndaLetra?.offsets()||{},names=id=>[...favs,...recents,...lists.radio].find(x=>x?.id===id)?.name||'Emisora';
  const l=Object.entries(o);$('#lyrOff').textContent=l.length?'Ajustes de los versos: '+l.map(([id,v])=>`${names(id)} ${Math.round(v)} s`).join(' · '):'';
  $('#lyrForget').hidden=!l.length;
}
$('#lyrForget')?.addEventListener('click',()=>{window.OndaLetra?.forget();paintLyrOff();msg('Ajustes de los versos olvidados.')});

/* ================= ARRANQUE ================= */
// Sólo se recortan fichas de catálogo regenerables. El progreso se guarda por separado.
for(const pid in pcache){
  if(!subs.some(s=>s.pid==pid))delete pcache[pid];
  else pcache[pid].eps=(pcache[pid].eps||[]).slice(0,KEEP);
}
store.set('pcache',pcache);
// recorte de emergencia si el almacenamiento se llena: menos episodios por podcast y menos progreso antiguo
store.trim=()=>{
  for(const pid in pcache)pcache[pid].eps=pcache[pid].eps.slice(0,8);
  const k=Object.keys(prog).filter(id=>prog[id].done&&!isDl(id)).sort((a,b)=>prog[a].at-prog[b].at);k.slice(0,Math.max(0,k.length-150)).forEach(x=>delete prog[x]);
  try{localStorage.setItem('onda.pcache',JSON.stringify(pcache));localStorage.setItem('onda.prog',JSON.stringify(prog))}catch{}
};
// lo guardado por versiones anteriores llevaba la descripción de cada episodio: se aligera una vez
// 1.7: el progreso, la cola y Recientes dejan de guardar capítulos
if(!store.get('ligero2',false)){
  for(const id in prog)if(prog[id].ep?.chapters)prog[id].ep=light(prog[id].ep);
  store.set('prog',prog);store.set('pq',pq.map(e=>light(e)));
  store.set('recent',store.get('recent',[]).map(r=>r.kind==='pod'?light(r):r));
  store.set('ligero2',true);
}
if(!store.get('ligero',false)){
  for(const pid in pcache)pcache[pid].eps=(pcache[pid].eps||[]).slice(0,KEEP).map(light);
  for(const id in prog)if(prog[id].ep)prog[id].ep=light(prog[id].ep);
  pq=pq.map(light);
  store.set('pcache',pcache);store.set('prog',prog);store.set('pq',pq);
  const l=store.get('last',null);if(l?.kind==='pod')store.set('last',light(l));
  store.set('ligero',true);
}
setHue(212);
/* Preferencias y biblioteca portátil */
function presets(){
  const list=settings.slots?.map(id=>favs.find(f=>f.id===id));
  return list?.some(Boolean)?list:(favs.length?favs:recents.filter(r=>kindOf(r)==='radio')).slice(0,6);
}
function connectSound(source){
  if(!bands.length){
    bands=[100,1000,8000].map((frequency,i)=>{
      const b=ctx.createBiquadFilter();b.type=['lowshelf','peaking','highshelf'][i];b.frequency.value=frequency;return b;
    });
    // el ecualizador de 10 bandas, el preamplificador y el balance de las carátulas «Clásica»
    eq10=[60,170,310,600,1000,3000,6000,12000,14000,16000].map((frequency,i)=>{
      const b=ctx.createBiquadFilter();b.type=i===0?'lowshelf':i===9?'highshelf':'peaking';b.frequency.value=frequency;b.Q.value=1.1;return b;
    });
    preGain=ctx.createGain();
    panner=ctx.createStereoPanner?ctx.createStereoPanner():null;
    compressor=ctx.createDynamicsCompressor();
    let node=bands[0].connect(bands[1]).connect(bands[2]);
    for(const b of eq10)node=node.connect(b);
    node=node.connect(preGain);if(panner)node=node.connect(panner);
    node.connect(compressor).connect(an);
    tune();
  }
  source.connect(bands[0]);
}
function tune(){
  bands.forEach((b,i)=>b.gain.value=+settings['band'+i]||0);
  if(compressor)compressor.ratio.value=settings.level?4:1;
  const on=settings.eqOn??true,e=Array.isArray(settings.eq10)?settings.eq10:[];
  eq10.forEach((b,i)=>b.gain.value=on?Math.max(-12,Math.min(12,+e[i]||0)):0);
  if(preGain)preGain.gain.value=on?10**((+settings.eqPre||0)/20):1;
  if(panner)panner.pan.value=Math.max(-1,Math.min(1,+settings.bal||0));
}
function resetStream(it){
  streamsFor=[];streamUrl='';
  if(kindOf(it)!=='radio')return;
  streamsFor=[it,...(it.alternatives||[]),...lists.radio.filter(x=>x.name===it.name&&x.country===it.country&&x.url!==it.url)];
  streamsFor=Array.from(new Map(streamsFor.map(x=>[x.url,x])).values());
  if(settings.quality&&settings.quality!=='auto'){
    const known=streamsFor.filter(x=>x.bitrate>0).sort((a,b)=>a.bitrate-b.bitrate);
    streamUrl=(settings.quality==='low'?known[0]:known.at(-1))?.url||'';
  }
}
function nextStream(){
  if(streamsFor.length>1)streamUrl=streamsFor[(streamsFor.findIndex(x=>x.url===(streamUrl||cur.url))+1)%streamsFor.length].url;
}
function saveOptions(){
  store.set('options',settings);tune();
  document.documentElement.dataset.look=settings.style||'onda';
  $('#car').classList.toggle('day',settings.carTheme==='day'||(!['day','night'].includes(settings.carTheme)&&matchMedia('(prefers-color-scheme:light)').matches));
  applyFx();paintCar();try{paintZap()}catch{}window.OndaLetra?.changed();if($('#adsBtn'))paintActs();
}
const httpsURL=v=>{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password)throw Error('Usa un enlace HTTPS válido.');return u.href};
async function getText(url){
  const r=await fetch(httpsURL(url),{credentials:'omit',signal:AbortSignal.timeout(15000)});
  if(!r.ok||+r.headers.get('Content-Length')>8000000){await r.body?.cancel();throw Error('Recurso inaccesible o demasiado grande.')}
  const reader=r.body.getReader(),decoder=new TextDecoder();let text='';
  try{while(true){const {done,value}=await reader.read();if(done)return text+decoder.decode();text+=decoder.decode(value,{stream:true});if(text.length>8000000)throw Error('Archivo demasiado grande.')}}finally{reader.cancel().catch(()=>{})}
}
function xml(text){
  if(/<!DOCTYPE/i.test(text))throw Error('XML no admitido.');
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.querySelector('parsererror'))throw Error('XML incorrecto.');
  return doc;
}
function hashCode(s){
  let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);
  return n>>>0||1;
}
async function readFeed(pod,limit=200){
  const doc=xml(await getText(pod.feed)),channel=doc.querySelector('channel');
  if(!channel)throw Error('No se encontró un canal RSS.');
  const val=(el,key)=>el.getElementsByTagName(key)[0]?.textContent.trim()||'';
  pod.name=val(channel,'title')||pod.name;
  pod.author=val(channel,'itunes:author');
  pod.art=channel.getElementsByTagName('itunes:image')[0]?.getAttribute('href')||val(channel,'url');
  const eps=[];
  for(const item of channel.querySelectorAll('item')){
    const url=item.querySelector('enclosure')?.getAttribute('url');
    if(!/^https:\/\//i.test(url))continue;
    const date=Date.parse(val(item,'pubDate'));
    const e={id:'rss'+hashCode(pod.feed+'|'+(val(item,'guid')||url)),kind:'pod',pid:pod.pid,pname:pod.name,name:val(item,'title')||'Episodio',url,art:pod.art,
      date:isFinite(date)?new Date(date).toISOString():'',dur:val(item,'itunes:duration').split(':').reduce((n,x)=>60*n+Number(x),0)||0,desc:val(item,'description')};
    e.chapters=Array.from(item.getElementsByTagNameNS('*','chapter'),c=>({name:c.getAttribute('title')||'Capítulo',t:(c.getAttribute('start')||'0').split(':').reduce((n,x)=>n*60+Number(x),0)})).filter(c=>isFinite(c.t));
    epMap.set(e.id,e);eps.push(e);if(eps.length>=limit)break;
  }
  if(!eps.length)throw Error('El canal no ofrece episodios HTTPS.');
  if(limit>=100)shows[pod.pid]={pod,eps,ts:Date.now()};
  podMap.set(pod.pid,pod);
  pcache[pod.pid]={ts:Date.now(),eps:eps.slice(0,KEEP).map(lightCh)};
  store.set('pcache',pcache);store.set('subs',subs);
  return {pod,eps};
}
async function subscribe(url){
  const feed=httpsURL(url);
  if(subs.some(x=>x.feed===feed))return;
  const pod={pid:-hashCode(feed),feed};
  await readFeed(pod);follow(pod);renderPod();
}
/* El reloj de la emisora sirve para calcular la espera inicial. A partir de ahí
   sólo cuenta el audio reproducido, también al bloquear o parar el teléfono. */
const LAG_MAX=90;
const mediaPos=()=>audio?.currentTime||0;
const bounded=v=>Math.max(0,Math.min(LAG_MAX,v));
const trackText=t=>[t.artist,t.title].filter(Boolean).join(' — ');
let lastChange=null,lagSample=-Infinity,lagSaved=-Infinity,lagEstimate=null;
function bufAhead(el=audio){
  try{
    const b=el?.buffered,x=el?.currentTime;
    for(let i=0;i<b?.length;i++)if(b.start(i)<=x&&x<=b.end(i))return bounded(b.end(i)-x);
  }catch{}
  return null;
}
function sampleLag(){
  if(!cur?.id||!settings.metadata||audio?.paused||mediaPos()-lagSample<5)return;
  lagSample=mediaPos();
  const v=bufAhead();if(v==null)return;
  const old=lagEstimate??store.get('lag',{})[cur.id]??v;
  lagEstimate=bounded(old*.7+v*.3);
  if(lagSample-lagSaved<60)return;
  lagSaved=lagSample;
  const lags=store.get('lag',{});
  const n=Math.round(lagEstimate*10)/10;
  if(lags[cur.id]===n)return;
  lags[cur.id]=n;
  const keys=Object.keys(lags);if(keys.length>80)delete lags[keys[0]];
  store.set('lag',lags);
}
const syncPref=st=>store.get('trackSync',{})[st?.id]||{auto:true,trim:0};
function saveSync(pref){
  if(!cur?.id)return;
  const all=store.get('trackSync',{});
  delete all[cur.id];
  if(pref)all[cur.id]=pref;
  store.set('trackSync',Object.fromEntries(Object.entries(all).slice(-80)));
}
function autoDelay(t,st,measure,el){
  if(t.push)return 0;
  if(measure)sampleLag();
  const lag=bounded((measure?lagEstimate:bufAhead(el||null))??store.get('lag',{})[st.id]??0);
  const now=Date.now();
  let start=t.start&&Math.abs(now-t.start)<120000?t.start:now;
  // La duración es orientativa. Sólo sirve si concuerda con el cambio comunicado.
  if(measure&&!t.ad&&radioTrack?.start&&radioTrack.dur){
    const end=radioTrack.start+radioTrack.dur;
    if(end>start&&end-start<=(t.start?3000:12000))start=end;
  }
  return bounded(lag+(start-now)/1000);
}
function delayFor(p,st){
  if(p.t.exact||p.t.icy)return p.measured??0;   // leído en el propio audio: lo medido, nunca el ajuste manual
  const pref=syncPref(st);
  return p.t.ad?p.auto:bounded((pref.auto?p.auto:0)+pref.trim);
}
function trackWait(t,st,el){
  return 1000*delayFor({t,auto:autoDelay(t,st,false,el)},st);
}
function warmTrack(p){
  if(p.t.ad)return;
  window.OndaLetra?.prepare(p.t);
  if(!p.t.art){p.image=null;return}
  if(p.image?.src===p.t.art)return;
  const im=p.image=new Image();
  im.referrerPolicy='no-referrer';im.crossOrigin='anonymous';im.src=p.t.art;
}
function promote(p,learn=false){
  if(p!==pendTrack||p.station!==cur)return;
  const elapsed=mediaPos()-p.pos;
  if(learn){
    const pref=syncPref(cur);
    saveSync({...pref,trim:Math.round(bounded(elapsed)-(pref.auto?p.auto:0))});
  }
  pendTrack=null;
  lastChange=radioTrack&&!p.t.ad?{...p,old:radioTrack,oldImage:S.art.cover&&S.art.ok?S.art.img:null,at:mediaPos(),manual:window.OndaLetra?.manual}:null;
  displayTrack(p.t,p.fallback,p.image);
  if(learn){
    const text='Sincronización guardada para '+cur.name+'.';
    if(window.OndaLetra?.open)window.OndaLetra.toast(text);
    else msg(text);
  }
}
function syncTick(){
  if(audio?.paused)return;
  sampleLag();
  const x=mediaPos();
  if(lastChange&&x-lastChange.at>LAG_MAX){lastChange=null;paintSync()}
  const p=pendTrack;
  if(p&&x-p.pos>=p.delay)promote(p);
}
function trackIn(t,fallback,next){
  const text=t?(t.ad?'#ad':trackText(t)):'';
  if(t&&pendTrack?.text===text){
    Object.assign(pendTrack,{t,fallback});warmTrack(pendTrack);
    // El propio audio ya confirma la canción que esperaba el ajuste manual.
    if(t.exact)promote(pendTrack);
    return;
  }
  pendTrack=null;
  window.OndaLetra?.prepare(null);
  if(!t||(radioTrack&&text===trackText(radioTrack)))return displayTrack(t,fallback);
  // el título viene dentro del trozo de audio que está sonando (HLS): se muestra ya, sin esperas ni ajustes
  if(t.exact)return displayTrack(t,fallback);
  // el título se ha leído dentro del audio en el momento de llegar (ICY en vivo): se muestra cuando el reproductor llega a
  // ese punto, es decir, tras lo que tiene recibido y aún no ha sonado (lo mide el propio reproductor; sin ajuste manual)
  if(t.icy&&radioTrack){
    const p=pendTrack={station:cur,text,t,fallback,pos:mediaPos(),auto:0};
    p.measured=p.delay=bufAhead()??lagEstimate??0;
    if(p.delay<=0)return promote(p);
    warmTrack(p);paintSync();return;
  }
  // Al conectar puede estar ya a mitad de canción. Sólo esperar si aún no ha empezado.
  const lead=(t.start-Date.now())/1000;
  if(!next&&!radioTrack&&!t.ad&&!(lead>0&&lead<=LAG_MAX))return displayTrack(t,fallback);
  const p=pendTrack={station:cur,text,t,fallback,pos:mediaPos(),auto:autoDelay(t,cur,true)};
  p.delay=delayFor(p,cur);
  if(next){p.pos=next.pos;p.delay=next.delay}
  if(mediaPos()-p.pos>=p.delay)return promote(p);
  warmTrack(p);paintSync();
}
function stopMusic(){
  cancelMusic?.();cancelMusic=null;pendTrack=null;lastChange=null;
  lagSample=lagSaved=-Infinity;lagEstimate=null;
  window.OndaLetra?.prepare(null);
  if(radioTrack)displayTrack(null);
}
function restoreTrack(){
  const p=lastChange;
  if(!p||p.station!==cur||pendTrack)return;
  lastChange=null;
  pendTrack={station:cur,text:p.text,t:radioTrack,pos:p.pos,auto:p.auto,fallback:p.fallback,
    image:S.art.cover&&S.art.ok?S.art.img:null,delay:mediaPos()-p.pos+LAG_MAX,held:true};
  const tracks=store.get('tracks',[]);
  if(tracks[0]?.name===cur.name&&tracks[0].title===trackText(radioTrack))store.set('tracks',tracks.slice(1));
  displayTrack(p.old,null,p.oldImage,true);
  window.OndaLetra?.restore(p.manual);
}
function paintSync(){
  const panel=$('#syncPanel');
  const active=!!radioTrack&&!!cur?.id&&!radioTrack.exact&&!radioTrack.icy;   // el título leído en el propio audio no se ajusta
  for(const b of document.querySelectorAll('[data-sync]'))b.hidden=!active;
  for(const b of document.querySelectorAll('[data-change]')){
    b.hidden=!active||(!lastChange&&!pendTrack)||!!pendTrack?.t.ad;
    b.textContent=pendTrack?'Ahora ha cambiado':'Todavía suena la anterior';
  }
  if(!active||!panel){if(panel?.open)panel.close();return}
  const pref=syncPref(cur);
  $('#syncName').textContent=cur.name;
  $('#syncAuto').checked=pref.auto;
  $('#syncTrim').textContent=(pref.trim>0?'+':'')+pref.trim+' s';
  $('#syncLabel').textContent=pref.auto?'Corrección adicional':'Espera manual';
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-sync]')){paintSync();$('#syncPanel')?.showModal()}
  if(e.target.closest('[data-change]')){
    if(pendTrack&&!pendTrack.t.ad)promote(pendTrack,true);
    else restoreTrack();
    if(!pendTrack||window.OndaLetra?.open)$('#syncPanel')?.close();
  }
});
function editSync(delta,reset=false){
  const pref=syncPref(cur);
  pref.auto=$('#syncAuto')?.checked??pref.auto;
  pref.trim=Math.max(pref.auto?-LAG_MAX:0,Math.min(LAG_MAX,pref.trim+delta));
  saveSync(reset?null:pref);
  if(pendTrack&&!pendTrack.held){pendTrack.delay=delayFor(pendTrack,cur);syncTick()}
  paintSync();
}
// con «?.»: si la pantalla viniera de una copia antigua sin este panel, el resto de Onda sigue arrancando
$('#syncDone')?.addEventListener('click',()=>$('#syncPanel')?.close());
$('#syncAuto')?.addEventListener('change',()=>editSync(0));
$('#syncReset')?.addEventListener('click',()=>editSync(0,true));
for(const b of document.querySelectorAll('[data-shift]'))b.onclick=()=>editSync(Number(b.dataset.shift));
function displayTrack(t,fallback,image,restore=false){
  if(pendingCover){pendingCover.onload=pendingCover.onerror=null;pendingCover=null}
  // tras volver a mano, la primera canción de verdad (pasados 30 s, para no tomar la que quedó de antes) cierra la tanda
  if(t&&!t.ad&&adHold&&Date.now()-adHold.at>30000)adHold=null;
  if(t?.ad){if(settings.adAuto!==false)adBreak('la emisora ha marcado publicidad');t=null}
  const previous=radioTrack;
  radioTrack=t;
  // desde cuándo suena: lo usa la letra (la primera canción tras conectar ya había empezado)
  if(!t)lastChange=null;
  if(t&&!restore){const same=previous&&trackText(previous)===trackText(t);t._pos=same?previous._pos:mediaPos();t._first=same?previous._first:!previous}
  window.OndaLetra?.changed();
  paintSync();
  const badge=$('#stationBadge');
  if(!t){
    badge.hidden=true;badge.replaceChildren();$('#carLogo').replaceChildren();
    showNow(cur);paintCar();return;
  }
  const station=cur;
  if(!previous||trackText(previous)!==trackText(t)){
    if(previous&&S.art.cover)showNow(station);
    const logo=safeImg(station.favicon||station.art)||station._prog?.logo;
    badge.hidden=false;badge.textContent=station.name;
    $('#carLogo').replaceChildren();
    if(logo){
      const im=new Image();im.alt='';im.referrerPolicy='no-referrer';
      im.onload=()=>{
        if(cur!==station||!radioTrack)return;
        if(!badge.querySelector('img'))badge.prepend(im);
        $('#carLogo').replaceChildren(im.cloneNode());
      };
      im.src=logo;
    }
    const label=trackText(t);
    $('#title').textContent=t.title;
    $('#sub').textContent=[t.artist,t.album!==t.title?t.album:''].filter(Boolean).join(' · ')||station.name;
    $('#miniTitle').textContent=station.name+' · '+label;
    document.title=label+' · '+station.name;
    paintCar();
    const meta=navigator.mediaSession?.metadata;
    if(meta){meta.title=t.title;meta.artist=t.artist||station.name;meta.album=station.name}
    const tracks=store.get('tracks',[]);
    if(!restore&&(tracks[0]?.title!==label||tracks[0]?.name!==station.name))
      store.set('tracks',[{title:label,name:station.name},...tracks].slice(0,settings.trackCount));
  }
  if(!t.art)return;
  if(S.art.ok&&S.art.cover&&S.art.img?.src===t.art)return;   // esa carátula ya está en pantalla: no se vuelve a cargar (parpadeaba)
  // Conservar la imagen de la emisora hasta que la portada esté lista.
  const im=pendingCover=image||new Image();
  if(!image){im.referrerPolicy='no-referrer';im.crossOrigin='anonymous'}
  im.onerror=()=>{
    if(im!==pendingCover)return;
    if(im.hasAttribute('crossorigin')){im.removeAttribute('crossorigin');im.src=t.art}
    else{pendingCover=null;fallback?.()}
  };
  im.onload=()=>{
    if(im!==pendingCover||t!==radioTrack||cur!==station)return;
    pendingCover=null;
    if(Math.min(im.naturalWidth,im.naturalHeight)<48){fallback?.();return}
    loadArt({kind:'file',art:t.art,name:t.title,album:t.album,artist:t.artist},im);
    window.OndaLetra?.refreshCover();
    if(navigator.mediaSession?.metadata)navigator.mediaSession.metadata.artwork=[{src:t.art}];
  };
  if(!image)im.src=t.art;
  else if(im.complete){if(im.naturalWidth)im.onload();else im.onerror()}
}
function nowOnAir(a){
  if(cancelMusic||!settings.metadata||a!==audio||a.paused||!online())return;
  try{cancelMusic=window.OndaMusic?.start(a._url||a.src,cur.name,{...settings,icyLive:settings.profile!=='low'},trackIn)}   // _url: la dirección de la emisora si el audio llega por otra vía
  catch{/* La escucha continúa aunque falte el proveedor. */}
}
// Cada variante comparte la identidad y el ámbito de la PWA.
const iconNames={original:'Original',claro:'Claro',oscuro:'Oscuro',oled:'OLED',glass:'Liquid Glass',retro:'Retro Hi-Fi'};
const phoneDark=matchMedia('(prefers-color-scheme: dark)');
let activeIcon='';
const iconPath=size=>'icons/'+activeIcon+'/'+size+'.png';
const logoPath=size=>'icons/'+activeIcon+'/logo-'+size+'.png';
function defaultArtwork(){
  return [{src:new URL(iconPath(512),document.baseURI).href,sizes:'512x512',type:'image/png'}];
}
function showDefaultArt(){
  const box=$('#art'),im=new Image();
  im.alt='';im.src=logoPath(192);im.className='ondaMark';
  box.className='art cover';box.replaceChildren(im);
}
function applyIcon(){
  const mode=settings.icon==='auto'||Object.hasOwn(iconNames,settings.icon)?settings.icon:'original';
  const id=mode==='auto'?(phoneDark.matches?'oscuro':'claro'):mode;
  $('#iconMode').textContent=(mode==='auto'?'Auto · ':'')+iconNames[id];
  $('#iconChoices input[value="'+mode+'"]').checked=true;
  if(id===activeIcon)return;
  activeIcon=id;
  const brand=new Image();
  brand.onload=()=>{if(id===activeIcon)S.brand=brand};
  brand.src=logoPath(192);
  $('#iconPreview').src=iconPath(180);
  document.querySelectorAll('.brand img').forEach(im=>im.src=brand.src);
  $('link[rel="icon"]').href=logoPath(32);
  $('link[rel="apple-touch-icon"]').href=iconPath(180);
  $('link[rel="manifest"]').href='manifest'+(id==='original'?'':'-'+id)+'.webmanifest';
  if(!S.art.ok)showDefaultArt();
  const meta=navigator.mediaSession?.metadata;
  if(meta&&(!S.art.ok||S.art.img?.src.startsWith('blob:')))meta.artwork=defaultArtwork();
}
function initIcons(){
  const choices=$('#iconChoices');
  choices.innerHTML=Object.entries(iconNames).map(([id,name])=>
    `<label><input type="radio" name="ondaIcon" value="${id}"><img width="58" height="58" alt="" src="icons/${id}/180.png"><span>${name}</span></label>`
  ).join('')+'<label class="byPhone"><input type="radio" name="ondaIcon" value="auto"><span>Seguir la apariencia del teléfono</span></label>';
  choices.addEventListener('change',e=>{
    settings.icon=e.target.value;store.set('options',settings);applyIcon();
  });
  phoneDark.addEventListener('change',applyIcon);
  applyIcon();
}

function imageSpace(clear=false){
  return new Promise(resolve=>{
    const worker=navigator.serviceWorker?.controller;
    if(!worker)return resolve(null);
    const channel=new MessageChannel();
    const done=value=>{clearTimeout(timer);channel.port1.close();resolve(value)};
    const timer=setTimeout(()=>done(null),12000);
    channel.port1.onmessage=e=>done(e.data);
    worker.postMessage({type:'onda-images',clear,imgMB:settings.imgMB,clean:settings.clean,
      favs:favs.map(f=>f.favicon||f.art).filter(Boolean)},[channel.port2]);
  });
}
const amount=n=>n==null?'Sin estimación':!n?'0 MB':n<1e6?'&lt;1 MB':fmtMB(n);
async function spacePanel(clear=false){
  const info=$('#spaceInfo');
  const images=await imageSpace(clear);
  const estimate=await navigator.storage?.estimate?.().catch(()=>null);
  const partial=await partialAudio().catch(()=>({bytes:0,ids:[]}));
  $('#freeParts').hidden=!partial.ids.length;
  const sounds=await window.OndaSonidos?.stored?.().catch(()=>[])||[],sndBytes=sounds.reduce((n,x)=>n+x.bytes,0);
  const files=fileTotal(),pod=dlTotal()+partial.bytes,known=files+pod+(images||0)+sndBytes;
  const total=estimate?.usage==null?null:Math.max(known,estimate.usage);
  const localSize=keys=>keys.reduce((bytes,k)=>{try{return bytes+new Blob([localStorage.getItem('onda.'+k)||'']).size}catch{return bytes}},0);
  const row=(name,n)=>'<div><span>'+name+'</span><b>'+amount(n)+'</b></div>';
  info.innerHTML=row('Música personal',files)+row('Podcasts descargados',dlTotal())+row('Descargas parciales',partial.bytes)+row('Imágenes',images)+row('Sonidos de fondo',sndBytes)+
    (sounds.length?'<ul class="sndSpace">'+sounds.map(x=>`<li><span>${x.emoji} ${esc(x.name)}</span><b>${amount(x.bytes)}</b><button data-snddel="${esc(x.id)}" aria-label="Quitar ${esc(x.name)} del teléfono">Quitar</button></li>`).join('')+'</ul>':'')+
    row('Aplicación y otros',total==null||images==null?null:total-known)+row('Total estimado del sitio',total)+
    '<small>Fichas e historiales · '+Math.ceil(localSize(['pcache','tracks','recent'])/1000)+' kB</small>'+
    (Number(settings.fileMB)&&files>=Number(settings.fileMB)*.9e6?'<small>Queda poco espacio para música. Revisa Archivos o amplía el límite.</small>':'')+
    (podLimit()?'<small>Uso del límite de podcasts</small><meter aria-label="Espacio de podcasts" max="'+podLimit()+'" value="'+pod+'"></meter>':'')+
    (podLimit()&&pod>=podLimit()*.9?'<small>Queda poco espacio para podcasts. Revisa las descargas o amplía el límite.</small>':'');
  if(clear)$('#spaceMsg').textContent=images===0?'Caché de imágenes vaciada.':'No se pudo confirmar la limpieza.';
}
function profileInfo(){
  $('#profileInfo').textContent=({
    low:'Señal de menor consumo. Consulta qué suena cada 30 s (y al acabar cada canción, si la emisora dice cuánto dura). Lee el nombre dentro del audio como mucho cada 60 s y se suspenden las descargas automáticas y las que prepara la programación.',
    auto:'Señal original. Consulta qué suena cada 15 s (cada 5 s en algunas emisoras grandes; y al acabar cada canción, si la emisora dice cuánto dura). ICY como máximo cada 30 s, y descargas según tus preferencias.',
    high:'Señal de mayor calidad. Consulta qué suena cada 10 s (cada 5 s en algunas emisoras grandes; y al acabar cada canción, si la emisora dice cuánto dura). ICY como máximo cada 30 s.'
  })[settings.profile];
}

function initOptions(){
  // Compatibilidad con navegadores anteriores a details[name].
  const sections=[...$('#options').querySelectorAll(':scope > details')];
  for(const section of sections)section.addEventListener('toggle',()=>{
    if(section.open)for(const other of sections)if(other!==section&&other.open)other.open=false;
  });
  $('#storagePanel').ontoggle=()=>{if($('#storagePanel').open)spacePanel()};
  $('#freeSpace').onclick=()=>spacePanel(true);
  // quitar una grabación de los sonidos de fondo (si se vuelve a elegir, se descarga otra vez)
  $('#spaceInfo')?.addEventListener('click',async e=>{const b=e.target.closest('[data-snddel]');if(!b)return;b.disabled=true;
    await window.OndaSonidos?.forget?.(b.dataset.snddel);await spacePanel();paintSounds()});
  $('#freeParts').onclick=async()=>{
    if(!confirm('¿Descartar las descargas interrumpidas? Tendrás que iniciarlas de nuevo.'))return;
    try{
      const {ids}=await partialAudio();
      for(const id of ids)if(!dlRun.has(id)&&!isDl(id))await dropPart(id);
      await spacePanel();
      $('#spaceMsg').textContent='Se han revisado las descargas interrumpidas.';
    }catch{$('#spaceMsg').textContent='No se pudo completar la limpieza.'}
  };
  $('#autoDone').onchange=e=>{dlOpts.autoDel=e.target.checked;store.set('dlopts',dlOpts);if(podVisible())renderPod()};
  navigator.serviceWorker?.addEventListener('controllerchange',()=>imageSpace());
  imageSpace();
  const dialog=$('#options'),status=$('#feedback');
  $('#miniTitle').onclick=()=>$('#player').scrollIntoView();
  $('#miniPlay').onclick=toggle;
  const miniVisible=()=>$('#mini').hidden=!cur||$('#play').getBoundingClientRect().bottom>0;
  addEventListener('scroll',miniVisible,{passive:true});
  addEventListener('resize',miniVisible);
  new MutationObserver(miniVisible).observe($('#miniTitle'),{childList:true});
  $('#title').onclick=()=>$('#title').classList.toggle('expanded');
  $('#fxPool').innerHTML=FXS.map(f=>`<label><input type="checkbox" value="${f.id}" ${settings.pool?.includes(f.id)?'checked':''}> ${esc(f.name)}</label>`).join('');
  $('#fxPool').onchange=()=>{
    settings.pool=[...$('#fxPool').querySelectorAll(':checked')].map(e=>e.value);
    store.set('options',settings);
  };
  function run(id,fn){$(id).onclick=async()=>{status.textContent='Procesando…';try{status.textContent=await fn()||'Listo'}catch(e){status.textContent=e.message==='Failed to fetch'?'El servidor no permite leer el enlace o no hay conexión.':e.message}}}
  $('#prefs').onclick=()=>{
    saveUsage();profileInfo();$('#autoDone').checked=dlOpts.autoDel;
    $('#spaceMsg').textContent='';if($('#storagePanel').open)spacePanel();
    $('#slots').innerHTML=Array.from({length:6},(_,i)=>`<div><select aria-label="Memoria ${i+1}"><option value="">${i+1} · Libre</option>${favs.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select><input aria-label="Alias ${i+1}" maxlength="18" placeholder="Alias"></div>`).join('');
    [...$('#slots').children].forEach((row,i)=>{
      row.firstChild.value=presets()[i]?.id||'';row.lastChild.value=settings.names?.[i]||'';
    });
    $('#reserve').value='';
    const files=lists.files;
    $('#songs').innerHTML=files.map((f,i)=>`<label><input type="checkbox" value="${i}" ${settings.playlist?.includes(f.id)?'checked':''}>${esc(f.name)}</label>`).join('')||'Añade canciones en Archivos.';
    $('#reserve').innerHTML='<option value="">Sin reserva</option>'+Object.values(dls).map(d=>`<option value="${esc(d.ep.id)}">${esc(d.ep.name)}</option>`).join('');
    for(const el of dialog.querySelectorAll('[data-key]')){
      const v=settings[el.dataset.key];if(v!=null)el[el.type==='checkbox'?'checked':'value']=v;
    }
    const stats=store.get('usage',{});
    $('#tracks').replaceChildren(...store.get('tracks',[]).map(x=>{
      const li=document.createElement('li');li.textContent=x.name+' · '+x.title;return li;
    }));
    $('#usage').textContent=(stats.month||'Este mes')+' · '+Math.floor((stats.seconds||0)/60)+' min de escucha · '+Math.round((stats.bytes||0)/1e6)+' MB de radio'+(stats.zapObs||stats.zapEst?` · Zapping: ${Math.round((stats.zapObs||0)/1e6)} MB medidos y ${Math.round((stats.zapEst||0)/1e6)} MB estimados`:'')+' · '+((stats.music||0)/1e6).toFixed(2).replace('.',',')+' MB de consultas musicales (sin imágenes)';
    $('#chapters').replaceChildren();
    for(const chapter of chaptersOf(cur)){
      const b=document.createElement('button');b.textContent=fmtT(chapter.t)+' · '+chapter.name;
      b.onclick=()=>{dialog.close();begin(cur,chapter.t)};$('#chapters').append(b);
    }
    paintLyrOff();
    { const seen=new Set(),rs=[...favs,...recents].filter(x=>x&&kindOf(x)==='radio'&&!seen.has(x.id)&&seen.add(x.id));
      $('#adStation').innerHTML='<option value="">Elige una emisora</option>'+rs.map(x=>`<option value="${esc(x.id)}" ${x.id===settings.adStation?'selected':''}>${esc(x.name)}</option>`).join('');
      $('#adSound').innerHTML=(window.OndaSonidos?.list||[]).map(([id,n])=>`<option value="${id}" ${id===settings.adSound?'selected':''}>${esc(n)}</option>`).join('');paintAdOpts()
      $('#gapSound').innerHTML=(window.OndaSonidos?.list||[]).map(([id,n])=>`<option value="${id}" ${id===(settings.gapSound||'rosa')?'selected':''}>${esc(n)}</option>`).join('');paintGapOpts() }
    status.textContent='';paintMarks();dialog.showModal();
  };
  $('#slots').onchange=()=>{
    settings.slots=[...$('#slots').querySelectorAll('select')].map(e=>e.value);
    settings.names=[...$('#slots').querySelectorAll('input')].map(e=>e.value);
    saveOptions();
  };
  dialog.onchange=e=>{
    const k=e.target.dataset.key;if(!k)return;
    settings[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;saveOptions();logEv('ajuste',k+' = '+settings[k]);
    if(k==='adMode'||k==='adEpFrom')paintAdOpts();
    if(k==='gapMode')paintGapOpts();
    if(k==='profile'){
      settings.quality=settings.profile;
      $('[data-key="quality"]').value=settings.quality;
      settings.artQuality=settings.profile;
      $('[data-key="artQuality"]').value=settings.artQuality;
      if(settings.profile==='low')for(const [id,st] of dlRun)if(st.auto&&st.wait)dlRun.delete(id);
      saveOptions();profileInfo();
    }
    if(k==='episodes'){
      KEEP=Number(settings.episodes);
      for(const entry of Object.values(pcache))entry.eps=entry.eps.slice(0,KEEP);
      store.set('pcache',pcache);badge();
    }
    if(k==='recentCount'){
      recents=recents.slice(0,settings.recentCount);lists.rec=recents;store.set('recent',recents);render();
    }
    if(k==='trackCount'){
      store.set('tracks',store.get('tracks',[]).slice(0,settings.trackCount));
      [...$('#tracks').children].slice(Number(settings.trackCount)).forEach(el=>el.remove());
    }
    if(e.target.closest('#storagePanel'))spacePanel();
    if(k==='lyrics')window.OndaLetra?.prepare(pendTrack?.t);
    if(['metadata','radioCatalog','radioIcy','artQuality'].includes(k)&&cur&&kindOf(cur)==='radio'&&audio){
      stopMusic();nowOnAir(audio);
    }
    if((k==='quality'||k==='profile')&&cur&&kindOf(cur)==='radio'){resetStream(cur);if(playing)start(cur,isIOS?'plain':'cors')}
  };
  $('#songs').onchange=()=>{settings.playlist=[...$('#songs').querySelectorAll(':checked')].map(x=>lists.files[x.value].id);saveOptions()};
  run('#playList',()=>{const l=lists.files.filter(f=>settings.playlist?.includes(f.id));if(!l.length)throw Error('Selecciona canciones.');playAt(l,0);dialog.close()});
  run('#station',async()=>{
    let url=httpsURL($('#address').value.trim()),alternatives=[];
    if(/\.(m3u|pls)(\?|$)/i.test(url)){
      const urls=(await getText(url)).split(/\r?\n/).map(x=>x.trim().replace(/^File\d+=/i,'')).filter(x=>/^https:\/\//i.test(x)).map(httpsURL);
      if(!urls.length)throw Error('Lista sin enlaces HTTPS.');url=urls.shift();alternatives=urls.map(url=>({url}));
    }
    const it={kind:'radio',manual:true,id:'m'+hashCode(url),name:$('#stationName').value.trim()||new URL(url).hostname,url,alternatives};
    favs=[it,...favs.filter(x=>x.id!==it.id)];lists.fav=favs;store.set('favs',favs);imageSpace();render();return 'Guardada en Favoritas.';
  });
  run('#feed',()=>subscribe($('#address').value.trim()));
  run('#importData',async()=>{
    const f=$('#portable').files[0];if(!f||f.size>8e6)throw Error('Elige un fichero OPML de hasta 8 MB.');
    const text=await f.text();
    const feeds=[...xml(text).querySelectorAll('outline[xmlUrl]')];let n=0;
    for(const item of feeds){try{await subscribe(item.getAttribute('xmlUrl'));n++}catch{}}
    return n+' de '+feeds.length+' canales disponibles.';
  });
  run('#mark',()=>{
    if(kindOf(cur)!=='pod'||!audio)throw Error('Reproduce un episodio.');
    settings.marks=[...(settings.marks||[]),{ep:light(cur),time:Math.floor(audio.currentTime)}];saveOptions();paintMarks();
  });
  function paintMarks(){
    $('#marks').replaceChildren();
    for(const [i,m] of (settings.marks||[]).entries()){
      const b=document.createElement('button');b.textContent=fmtT(m.time)+' · '+m.ep.name;
      b.onclick=()=>{dialog.close();begin(m.ep,m.time)};$('#marks').append(b);
      const x=document.createElement('button');x.textContent='Quitar';x.onclick=()=>{settings.marks.splice(i,1);saveOptions();paintMarks()};$('#marks').append(x);
    }
  }
  $('#tunnel').onclick=()=>{
    if(returnRadio){const it=returnRadio;returnRadio=null;begin(it);return}
    const ep=dls[settings.reserve]?.ep;if(ep){returnRadio=cur;begin(ep,resumeAt(ep))}
  };
  matchMedia('(prefers-color-scheme:light)').addEventListener('change',saveOptions);
  // barra rellena hasta el valor (de -9 a +9) en los deslizadores del ecualizador
  const fillEq=()=>document.querySelectorAll('#eq input[type=range]').forEach(r=>r.style.setProperty('--v',(+r.value+9)/18*100+'%'));
  $('#eq')?.addEventListener('input',fillEq);$('#prefs')?.addEventListener('click',()=>setTimeout(fillEq));
  const paintLog=()=>{const on=evOn();let t=0,l=[];try{t=+localStorage.getItem('onda.evlogOn')||0;l=JSON.parse(localStorage.getItem('onda.evlog')||'[]')}catch{}
    $('#evOn').checked=on;$('#evState').textContent=on?`Activo hasta las ${new Date(t+EV_HOURS*36e5).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})}. Guarda como mucho los últimos ${EV_MAX} sucesos.`:'Apagado: no se guarda nada.';
    $('#evLogBox').hidden=!on&&!l.length;const f=t=>{const d=new Date(t);return d.toLocaleDateString('es',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('es',{hour12:false})};
    $('#evLog').textContent=l.length?l.slice().reverse().map(([t,m,v])=>`${f(t)} ${v==='h'?'🔒':'  '} ${m}`).join('\n'):'Vacío.'};
  $('#evPanel')?.addEventListener('toggle',()=>{if($('#evPanel').open)paintLog()});
  $('#evCopy')?.addEventListener('click',()=>{navigator.clipboard?.writeText($('#evLog').textContent).then(()=>msg('Registro copiado.'),()=>msg('No se ha podido copiar.'))});
  $('#evClear')?.addEventListener('click',()=>{try{localStorage.removeItem('onda.evlog')}catch{}evlog=[];paintLog()});
  $('#evOn')?.addEventListener('change',e=>{evSet(e.target.checked);if(e.target.checked)logEv('registro activado');paintLog()});fillEq();
  saveOptions();
  let stats=store.get('usage',{}),ticks=0;
  const saveUsage=()=>{if(ticks){store.set('usage',stats);ticks=0}};
  function usageMonth(){
    const date=new Date(),month=date.getFullYear()+'-'+pad(date.getMonth()+1);
    if(stats.month!==month){stats={month,bytes:0,seconds:0}}
  }
  window.addEventListener('onda-bytes',e=>{
    if(!Number.isFinite(e.detail)||e.detail<=0)return;
    usageMonth();stats.music=(stats.music||0)+e.detail;ticks++;
  });
  // el zapping: lo recibido que se ha podido medir, lo estimado por la calidad de cada emisora y el tiempo que se oye
  window.addEventListener('onda-audio',e=>{const d=e.detail||{};usageMonth();
    if(d.obs>0)stats.zapObs=(stats.zapObs||0)+d.obs;if(d.est>0)stats.zapEst=(stats.zapEst||0)+d.est;if(d.sec>0)stats.seconds+=d.sec;ticks++});
  setInterval(()=>{
    if(!playing||!audio||audio.paused)return;
    usageMonth();stats.seconds+=5;
    const rate=streamsFor.find(x=>x.url===(streamUrl||cur.url))?.bitrate||cur.bitrate;
    if(kindOf(cur)==='radio'&&rate)stats.bytes+=625*rate;
    if(++ticks>=12)saveUsage();
  },5000);
  addEventListener('pagehide',saveUsage);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveUsage()});
}

initIcons();
initOptions();
const lastIt=store.get('last',null);
if(lastIt){loadEnv(lastIt);
  cur=lastIt;const k=kindOf(lastIt);
  if(k==='pod'){epMap.set(lastIt.id,lastIt);queue=[lastIt];qi=0}
  else{queue=favs.length&&isFav(lastIt.id)?favs:[lastIt];qi=Math.max(0,queue.findIndex(f=>f.id===lastIt.id))}
  setMode(k);showNow(lastIt);setState(false,'En pausa');document.title='Onda';
  if(k==='pod'){const p=prog[lastIt.id],d=p?.d||lastIt.dur;if(p&&d){S.prog=p.t/d;$('#seek').value=Math.round(p.t/d*1000);$('#seek').style.setProperty('--v',p.t/d*100+'%');$('#tCur').textContent=fmtT(p.t);$('#tLeft').textContent='-'+fmtT(d-p.t)}}
}else setMode('radio');
render();load();badge();loadFiles();
// app sin conexión: el propio iPhone guarda una copia de Onda (service worker)
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  // la copia de la app se renueva sola: cada vez que se abre con conexión se pide la versión publicada
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>reg.update?.()).catch(()=>{});
}
// si el navegador no deja guardar nada (algunos modos privados), Onda funciona igual pero lo dice: lo que se elija no se conservará
try{localStorage.setItem('onda.prueba','1');localStorage.removeItem('onda.prueba')}catch{setTimeout(()=>{if(!$('#msg').textContent)msg('El navegador no deja guardar datos: Onda funciona, pero lo que elijas no se conservará al cerrarla.')},1500)}
const firstRun=!store.get('welcomed',false)&&store.get('ver',null)===null&&!favs.length&&!recents.length&&!subs.length;
// aviso al abrir una versión nueva (no la primera vez que se usa Onda)
{
  const prev=store.get('ver',null),[a,m,d]=FECHA.split('-');
  $('#verTx').textContent=`Onda ${VERSION} · ${+d}-${+m}-${a}.`;
  $('#footVersion').textContent=$('#verTx').textContent;
  if(prev&&prev!==VERSION){
    $('#newsT').textContent=`Onda se ha actualizado a la versión ${VERSION} (${+d}-${+m}-${a})`;$('#newsD').textContent=NOVEDADES;$('#news').hidden=false;
    $('#newsX').onclick=()=>$('#news').hidden=true;setTimeout(()=>$('#news').hidden=true,15000);
  }
  store.set('ver',VERSION);
}
showTab(favs.length||recents.length?'tFav':'tRadio');
setTimeout(()=>refreshSubs(),1500);
openLink();
const route=new URLSearchParams(location.search).get('modo');
if(route==='coche')carOpen(true);
if(route==='conoce'||firstRun)openWelcome();
if(route==='tocadiscos')window.OndaDeck?.show();
if(route==='clasica'||route==='clasica-metal')window.OndaClasica?.show(route==='clasica'?'g':'m');
if(route==='reloj')window.OndaReloj?.show();
if(route==='casete'||route==='casete-aluminio')window.OndaCasete?.show(route==='casete'?'negro':'aluminio');
if(route==='podcasts')showTab('tPod');
if(route==='mi-onda')showTab('tMine');
if(route==='favoritas')showTab('tFav');
})();

