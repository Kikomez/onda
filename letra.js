// Onda · la letra de las canciones (LRCLIB, una base abierta de letras). Apagada hasta que se activa en Ajustes.
// En la radio Onda sabe qué suena y desde cuándo, pero no el segundo exacto: enseña unas siete líneas con una franja
// central («vas por aquí») que avanza al ritmo de la canción, y si no coincide se arrastra con el dedo; el desfase se
// aprende por emisora. En Mi música sabe el segundo exacto y marca la línea que suena.
(function(){
'use strict';
const $=s=>document.querySelector(s);
const API='https://lrclib.net/api/';
const LH=62;                 // alto de cada línea en pantalla
let app=null,root=null,track=null,box=null,open=false,raf=0;
let song=null;               // {key,item,lines:[[s,texto]],synced,dur,state:'busca'|'ok'|'nada'|'error'}
let manual=null,drag=null;   // manual: desfase de esta canción puesto a mano (si no se aprende para la emisora)
const cache=new Map();
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\(.*?\)|\[.*?\]|feat\..*$|ft\..*$/g,'').replace(/[^a-z0-9ñ]+/g,' ').trim();
// 2.7.6: los ajustes de los versos se guardan con otra clave. Los de antes se calcularon con la espera anterior del título
// (8 s por defecto y 20 como mucho) y ahora retrasarían los versos dos veces: se descartan una sola vez.
const KEY='onda.lyrOffsets2';
try{localStorage.removeItem('onda.lyrOffsets')}catch{}
const offsets=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}};
const saveOffset=(id,v)=>{const o=offsets();o[id]=Math.round(v*10)/10;try{localStorage.setItem(KEY,JSON.stringify(o))}catch{}};

/* ---------- buscar la letra ---------- */
function parseLrc(txt){
  const out=[];
  for(const raw of String(txt).split(/\r?\n/)){
    const tags=[...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];if(!tags.length)continue;
    const text=raw.replace(/\[[^\]]*\]/g,'').trim();
    for(const m of tags)out.push([+m[1]*60+ +m[2],text]);
  }
  return out.sort((a,b)=>a[0]-b[0]);
}
// sin marcas de tiempo: el texto se reparte a lo largo de la canción
function spread(txt,dur){
  const ls=String(txt).split(/\r?\n/).map(s=>s.trim());while(ls.length&&!ls[0])ls.shift();
  const n=Math.max(1,ls.length),a=dur*.07,b=dur*.93;
  return ls.map((t,i)=>[a+i*(b-a)/n,t]);
}
function pick(list,it){
  const t=norm(it.title),ar=norm(it.artist);
  const ok=list.filter(r=>!r.instrumental&&(r.syncedLyrics||r.plainLyrics)&&norm(r.trackName)===t&&(!ar||norm(r.artistName).includes(ar)||ar.includes(norm(r.artistName))));
  const near=it.dur?ok.filter(r=>Math.abs((r.duration||0)-it.dur)<=4):[];
  return (near.find(r=>r.syncedLyrics)||near[0]||ok.find(r=>r.syncedLyrics)||ok[0])||null;
}
async function fetchLyrics(it,signal){
  const q=(p,o)=>fetch(API+p+'?'+new URLSearchParams(o),{signal,referrerPolicy:'no-referrer'}).then(r=>r.ok?r.json():r.status===404?null:Promise.reject(new Error(r.status)));
  let r=null;
  if(it.dur&&it.artist)r=await q('get',{track_name:it.title,artist_name:it.artist,album_name:it.album||'',duration:Math.round(it.dur)}).catch(()=>null);
  if(!r||r.instrumental||!(r.syncedLyrics||r.plainLyrics)){const l=await q('search',{track_name:it.title,artist_name:it.artist||''});r=Array.isArray(l)?pick(l,it):null}
  if(!r)return null;
  const dur=r.duration||it.dur||210;
  const lines=r.syncedLyrics?parseLrc(r.syncedLyrics):spread(r.plainLyrics,dur);
  if(r.syncedLyrics&&lines.length&&lines[0][0]>3)lines.unshift([0,'']);   // la introducción, sin letra
  return lines.length?{lines,synced:!!r.syncedLyrics,dur}:null;
}
let ctrl=null,prepared=null;
const songKey=it=>[it.kind,norm(it.artist),norm(it.title)].join('|');
function prepare(t){
  const it=t&&!t.ad&&app?.on()?{kind:'radio',title:t.title,artist:t.artist,album:t.album}:null;
  const key=it&&songKey(it);
  if(prepared?.key===key)return;
  prepared?.ctrl.abort();prepared=null;
  if(!it||cache.has(key))return;
  const c=new AbortController();
  const promise=fetchLyrics(it,c.signal);
  const next=prepared={key,ctrl:c,promise};
  promise.catch(()=>{if(prepared===next)prepared=null});
}
function changed(){
  if(!app)return;
  const it=app.on()?app.item():null;
  const key=it?songKey(it):'';
  if(song?.key===key){if(song)song.item=it;paintBtn();return}
  ctrl?.abort();manual=null;drag=null;box.classList.remove('drag');
  if(prepared?.key!==key)prepare(null);
  if(!it){song=null;paintBtn();if(open)render();return}
  song={key,item:it,lines:[],state:'busca'};paintBtn();if(open)render();
  if(cache.has(key)){Object.assign(song,cache.get(key)||{},{state:cache.get(key)?'ok':'nada'});paintBtn();if(open)render();return}
  const next=prepared;prepared=null;
  const c=ctrl=next?.ctrl||new AbortController(),s=song;
  const request=next?.promise||fetchLyrics(it,c.signal);
  request.then(r=>{if(cache.size>60)cache.delete(cache.keys().next().value);cache.set(key,r);if(s!==song)return;Object.assign(s,r||{},{state:r?'ok':'nada'});paintBtn();if(open)render()})
    .catch(e=>{if(e.name==='AbortError'||s!==song)return;s.state='error';paintBtn();if(open)render()});
}

/* ---------- dónde va la canción ---------- */
const radio=()=>song?.item?.kind==='radio';
function offsetNow(){if(manual!=null)return manual;const o=offsets()[song.item.station];return o!=null?o:0}
function songTime(){
  if(!song?.item)return 0;
  if(!radio())return app.pos();
  return (app.pos()-song.item.pos)-offsetNow();
}
function lineAt(s){const L=song.lines;let i=0;while(i<L.length-1&&L[i+1][0]<=s)i++;const a=L[i][0],b=(L[i+1]?.[0])??song.dur;return Math.max(0,i+Math.min(1,Math.max(0,(s-a)/Math.max(.1,b-a))))}

/* ---------- la pantalla ---------- */
function build(){
  root=document.createElement('div');root.id='letra';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Letra de la canción');
  root.innerHTML=`<div class="lyBg" aria-hidden="true"></div>
    <div class="lyHead"><button class="lyBack" aria-label="Volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg></button><span class="lyArt" aria-hidden="true"></span><div><b id="lyT"></b><span id="lyS"></span></div></div>
    <div class="lyState"><span id="lyE"></span><em id="lyM"></em></div>
    <div class="lyBox" id="lyBox"><div class="lyBand" aria-hidden="true"></div><div class="lyTrack" id="lyTrack"></div><p class="lyMsg" id="lyMsg" hidden></p></div>
    <div class="lySync"><button data-sync hidden aria-haspopup="dialog">Ajustar desfase</button><button data-change hidden></button></div>
    <div class="lyFoot"><span id="lyF"></span><button id="lyReset" hidden>Volver a lo estimado</button></div>
    <div class="lyToast" id="lyToast" role="status"></div>`;
  document.body.append(root);
  track=root.querySelector('#lyTrack');box=root.querySelector('#lyBox');
  root.querySelector('.lyBack').onclick=()=>window.OndaLetra.close();
  root.querySelector('#lyReset').onclick=()=>{manual=null;if(radio()&&!song.item.first){const o=offsets();delete o[song.item.station];try{localStorage.setItem(KEY,JSON.stringify(o))}catch{}}paintState()};
  box.addEventListener('pointerdown',e=>{if(!song?.lines.length||!radio())return;const p=lineAt(Math.max(0,songTime()));drag={y:e.clientY,p0:p,p};box.classList.add('drag');box.setPointerCapture(e.pointerId)});
  box.addEventListener('pointermove',e=>{if(drag)drag.p=Math.max(0,Math.min(song.lines.length-1,drag.p0-(e.clientY-drag.y)/LH))});
  const up=()=>{if(!drag)return;
    // la línea que queda en el centro dice por dónde va la canción: de ahí sale el desfase
    const L=song.lines,i=Math.floor(drag.p),f=drag.p-i,a=L[i][0],b=(L[i+1]?.[0])??song.dur,at=a+f*(b-a);
    const off=(app.pos()-song.item.pos)-at;drag=null;box.classList.remove('drag');
    if(song.item.first){manual=off;toast('Colocada para esta canción.')}
    else{manual=null;saveOffset(song.item.station,off);toast(`Posición de los versos guardada para ${song.item.stationName}.`)}
    paintState()};
  box.addEventListener('pointerup',up);box.addEventListener('pointercancel',up);
}
function toast(t){const el=$('#lyToast');el.textContent=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),3400)}
function paintState(){
  if(!song)return;
  const own=manual!=null||(radio()&&!song.item.first&&offsets()[song.item.station]!=null);
  // arriba, el estado (cuándo empezó y cómo está colocada); abajo, sólo lo que se puede hacer, sin repetir lo de arriba
  $('#lyM').textContent=!radio()?'Al segundo':own?'Colocada a mano':song.item.first?'Sin colocar':'Posición estimada';
  $('#lyReset').hidden=!radio()||!own;$('#lyReset').textContent=song.item?.first?'Deshacer':'Volver a lo estimado';   // la primera no tiene estimación
  $('#lyF').textContent=!song.lines.length||!radio()||own?'':song.item.first?'Arrastra la letra hasta donde va la canción.':'Arrastra la letra si no coincide.';
  $('#lyM').hidden=!song.lines.length;
}
function refreshCover(){
  const cov=app.cover();root.style.setProperty('--lyCover',cov?`url(${JSON.stringify(cov)})`:'none');root.querySelector('.lyArt').style.backgroundImage=cov?`url(${JSON.stringify(cov)})`:'';
}
function render(){
  if(!root)return;
  const it=song?.item;
  $('#lyT').textContent=it?.title||'Letra';$('#lyS').textContent=it?[it.artist,radio()?it.stationName:it.album].filter(Boolean).join(' · '):'';
  refreshCover();
  const msg=$('#lyMsg');
  const say=t=>{msg.hidden=false;msg.textContent=t;track.innerHTML='';root.querySelector('.lyBand').hidden=true};
  if(!it)say('Pon una emisora o una canción tuya para ver su letra.');
  else if(song.state==='busca')say('Buscando la letra…');
  else if(song.state==='nada')say('No hay letra para esta canción.');
  else if(song.state==='error')say('No se ha podido buscar la letra ahora.');
  else{msg.hidden=true;root.querySelector('.lyBand').hidden=!radio();root.classList.toggle('exact',!radio());
    track.innerHTML=song.lines.map(([,t])=>t?`<p>${t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</p>`:'<p class="gap">♪</p>').join('')}
  paintState();
}
function frame(){
  raf=0;if(!open)return;
  if(document.hidden||document.documentElement.classList.contains('driving')){raf=setTimeout(()=>{raf=0;frame()},400);return}
  if(song?.state==='ok'&&song.lines.length){
    const s=Math.max(0,songTime()),pos=drag?drag.p:lineAt(s),h=box.clientHeight,ps=track.children;
    track.style.transform=`translate3d(0,${(h/2-(pos+.5)*LH).toFixed(1)}px,0)`;
    const cur=radio()?-1:Math.floor(pos);
    for(let i=0;i<ps.length;i++){const d=Math.abs(i-pos);ps[i].style.opacity=radio()?(d<1.6?1:d<2.7?.55:.28):(i===cur?1:.38);ps[i].classList.toggle('now',i===cur)}
    if(radio()){
      const e=Math.max(0,Math.floor((app.pos()-song.item.pos)));
      // la letra ya ha terminado y la emisora aún no ha dicho la siguiente: se le pregunta en el momento (una vez) y se dice
      const over=song.dur&&s>song.dur+2;
      if(over&&!song.asked){song.asked=true;app.ask?.()}
      $('#lyE').textContent=over?'Terminada · esperando la siguiente':song.item.first?'Ya sonaba al conectar':`Empezó hace ${Math.floor(e/60)}:${String(e%60).padStart(2,'0')}`;
    }
    else $('#lyE').textContent='';
  }else $('#lyE').textContent='';
  raf=requestAnimationFrame(frame);
}
function paintBtn(){
  const ok=app.on()&&song?.state==='ok';
  document.querySelectorAll('[data-letra]').forEach(b=>b.hidden=!ok);
}
window.OndaLetra={
  init(api){app=api;build();document.addEventListener('click',e=>{if(e.target.closest('[data-letra]'))window.OndaLetra.show()})},
  changed,prepare,refreshCover,toast,
  get manual(){return manual},
  restore(v){manual=v??null;if(open)paintState()},
  show(){if(!song)changed();open=true;root.hidden=false;render();cancelAnimationFrame(raf);clearTimeout(raf);frame();app.theme()},
  close(){open=false;root.hidden=true;cancelAnimationFrame(raf);clearTimeout(raf);raf=0;app.theme()},
  get open(){return open},
  forget(){try{localStorage.removeItem(KEY)}catch{}if(open)paintState()},
  offsets,
};
})();
