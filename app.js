// Onda: radio por internet, podcasts y música local. Sin cuentas ni suscripciones.
(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('onda.'+k);return v==null?d:JSON.parse(v)}catch{return d}},
  set(k,v){const j=JSON.stringify(v);try{localStorage.setItem('onda.'+k,j)}catch{try{store.trim?.();localStorage.setItem('onda.'+k,j)}catch{}}}};
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- estado que comparten el reproductor y los efectos ---------- */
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
const isCover=it=>kindOf(it)==='pod'||(kindOf(it)==='file'&&!!it.art);

let artTok=0;
function loadArt(it){
  const tok=++artTok,url=safeImg(it.art||it.favicon),cover=isCover(it),ini=kindOf(it)==='file'&&!it.art?'♪':initials(it.pname||it.name);
  S.art={img:null,ok:false,cover,initials:ini};
  const box=$('#art');box.className='art'+(cover?' cover':'');box.textContent=ini;
  if(!url)return;
  const use=im=>{if(tok!==artTok)return;S.art={img:im,ok:true,cover,initials:ini};im.alt='';box.textContent='';box.append(im);const h=imageHue(im);if(h!=null)setHue(h)};
  const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';
  im.onload=()=>use(im);
  im.onerror=()=>{if(tok!==artTok)return;const i2=new Image();i2.referrerPolicy='no-referrer';i2.onload=()=>use(i2);i2.src=url};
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
  back:'<svg viewBox="0 0 24 24" style="width:22px;height:22px"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>',
};
function thumb(it,big){
  const [a,b]=grad(it.pname||it.name),img=safeImg(it.art||it.favicon),cv=isCover(it);
  return `<div class="th${cv?' cv':''}" style="background:linear-gradient(140deg,${a},${b})">${img?`<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<span>${esc(kindOf(it)==='file'&&!it.art?'♪':initials(it.pname||it.name))}</span></div>`;
}

/* ================= RADIO ================= */
const API=['https://de1.api.radio-browser.info','https://fi1.api.radio-browser.info','https://de2.api.radio-browser.info'];
const GENRES=[['','Populares'],['pop','Pop'],['rock','Rock'],['jazz','Jazz'],['classical','Clásica'],['news','Noticias'],['lofi','Lo-fi'],['electronic','Electrónica'],['80s','Años 80'],['chillout','Chill'],['flamenco','Flamenco'],['latin','Latina'],['ambient','Ambient']];
let favs=store.get('favs',[]);
const lists={radio:[],fav:favs,files:[]};
let queue=[],qi=-1,cur=null,audio=null,ctx=null,an=null,data=null,playing=false,genre='';
const isFav=id=>favs.some(f=>f.id===id);

function row(it,i,kind){
  const k=kindOf(it),meta=k==='file'?it.sub:[it.tags,it.country,it.bitrate?it.bitrate+' kbps':''].filter(Boolean).join(' · ');
  return `<li data-k="${kind}" data-i="${i}" class="${cur&&cur.id===it.id?'cur':''}">${thumb(it)}<div class="tx"><b>${esc(it.name)}</b><span>${esc(meta)}</span></div>${k==='file'?'':`<button class="fav ${isFav(it.id)?'on':''}" data-fav="${i}" aria-label="Favorita">${ICO.heart}</button>`}</li>`;
}
function render(){
  $('#list').innerHTML=lists.radio.map((it,i)=>row(it,i,'radio')).join('');
  $('#favList').innerHTML=favs.length?favs.map((it,i)=>row(it,i,'fav')).join(''):'<p class="empty">Aún no tienes favoritas. Busca en «Emisoras» y pulsa el corazón de las que quieras tener aquí.</p>';
  $('#fileList').innerHTML=lists.files.map((it,i)=>row(it,i,'files')).join('');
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
    for(const s of pages.flat().map(norm)){const k=s.name.toLowerCase();if(s.url&&!Sr.seen.has(k)){Sr.seen.add(k);lists.radio.push(s)}}
    render();
  }catch{
    if(Sr===srch)$('#more').innerHTML='<p class="empty">No se pudo llegar al directorio de emisoras. Revisa la conexión y <button class="more" data-act="retry">vuelve a intentarlo</button></p>';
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
$('#more').addEventListener('click',e=>{
  const act=e.target.closest('[data-act]')?.dataset.act;
  if(act==='more')load(false);
  else if(act==='retry')load(!(srch&&srch.st.some(x=>x.off)));
  else if(act==='world'){$('#country').value='';store.set('cc','');load()}
});
const moreWatch=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&lists.radio.length)load(false)},{rootMargin:'600px'});
moreWatch.observe($('#more'));
$('#chips').innerHTML=GENRES.map(([t,l])=>`<button data-g="${t}" class="${t===''?'on':''}">${l}</button>`).join('');
$('#chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;genre=b.dataset.g;
  $('#chips').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));load()});
$('#search').addEventListener('submit',e=>{e.preventDefault();$('#q').blur();load()});
$('#country').addEventListener('change',()=>{store.set('cc',$('#country').value);load()});
$('#country').value=store.get('cc','ES');

/* ================= REPRODUCTOR ================= */
const SPEEDS=[1,1.25,1.5,1.75,2,.75];
let speed=store.get('speed',1);if(!SPEEDS.includes(speed))speed=1;
const rate=()=>kindOf(cur)==='radio'?1:speed;

function setState(p,txt){
  playing=p;S.on=p;$('#player').classList.toggle('paused',!p);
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
  if(!('mediaSession' in navigator))return;
  const ms=navigator.mediaSession,set=(a,f)=>{try{ms.setActionHandler(a,f)}catch{}};
  const seekto=e=>{if(audio&&isFinite(audio.duration)){audio.currentTime=e.seekTime;posState(true)}};
  set('play',()=>{if(!playing)toggle()});set('pause',()=>audio?.pause());
  if(k==='pod'){set('previoustrack',null);set('nexttrack',null);set('seekbackward',()=>skip(-15));set('seekforward',()=>skip(30));set('seekto',seekto)}
  else if(k==='file'){set('previoustrack',()=>step(-1));set('nexttrack',()=>step(1));set('seekbackward',null);set('seekforward',null);set('seekto',seekto)}
  else{set('previoustrack',()=>step(-1));set('nexttrack',()=>step(1));set('seekbackward',null);set('seekforward',null);set('seekto',null)}
}
function showNow(it){
  const k=kindOf(it);
  setHue(hueOf(it.pname||it.name));
  $('#title').textContent=it.name;
  $('#sub').textContent=k==='pod'?[it.pname,fmtDate(it.date)].filter(Boolean).join(' · '):k==='file'?it.sub:[it.tags,it.country].filter(Boolean).join(' · ')||'Radio en directo';
  loadArt(it);
  document.title=it.name+' · Onda';
  const img=safeImg(it.art||it.favicon);
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:it.name,
    artist:k==='pod'?it.pname:k==='file'?(it.artist||'Mis archivos'):'Radio en directo',album:k==='file'?(it.album||''):'Onda',
    artwork:img&&!img.startsWith('blob:')?[{src:img,sizes:'512x512'}]:[]});
  S.hasItem=true;
}
function stop(){if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}}

function start(it,mode){
  stop();
  const a=new Audio();audio=a;a.setAttribute('x-webkit-airplay','allow');
  const k=kindOf(it),analyse=!isIOS&&(mode==='cors'||mode==='blob');
  if(mode==='cors')a.crossOrigin='anonymous';
  a.preload='auto';a.volume=$('#vol').value/100;a.src=it.url;
  a.addEventListener('loadedmetadata',()=>{if(a!==audio)return;if(it._at&&isFinite(a.duration)&&it._at<a.duration-5){a.currentTime=it._at}a.defaultPlaybackRate=a.playbackRate=rate();onTime(a,true)});
  a.addEventListener('playing',()=>{if(a!==audio)return;a.playbackRate=rate();setState(true,k==='radio'?'En directo':'Reproduciendo');msg('')});
  a.addEventListener('waiting',()=>a===audio&&($('#liveTx').textContent='Cargando…'));
  a.addEventListener('pause',()=>{if(a!==audio)return;setState(false,'En pausa');if(k==='pod')saveCur()});
  a.addEventListener('timeupdate',()=>onTime(a));
  a.addEventListener('ended',()=>{if(a!==audio)return;if(k==='pod')epEnded();else if(k==='file'){if(sleepEnd)sleepFire();else step(1)}});
  a.addEventListener('error',()=>{
    if(a!==audio)return;
    if(mode==='cors'){start(it,'plain');return}
    setState(false,'Sin señal');
    msg(k==='pod'?'No se puede reproducir este episodio ahora mismo. Prueba más tarde o con otro.':'Esta emisora no responde o usa un formato que el navegador no reproduce. Prueba otra.');
  });
  if(analyse){
    try{
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(!an){an=ctx.createAnalyser();an.fftSize=256;an.smoothingTimeConstant=.8;an.connect(ctx.destination);data=new Uint8Array(an.frequencyBinCount)}
      ctx.createMediaElementSource(a).connect(an);ctx.resume();a._an=true;
    }catch{a._an=false}
  }
  $('#liveTx').textContent='Conectando…';
  a.play().catch(e=>{if(a===audio&&e.name==='NotAllowedError'){setState(false,'En pausa');msg('Pulsa reproducir para empezar.')}});
}

function begin(it,at){
  cur=it;it._at=at||0;S.listen=0;
  const k=kindOf(it);setMode(k);
  store.set('last',k==='file'?null:k==='pod'?light(it):it);
  showNow(it);render();msg('');
  start(it,k==='file'?'blob':(isIOS?'plain':'cors'));
  if(k==='radio'&&it.id)fetch(API[0]+'/json/url/'+encodeURIComponent(it.id)).catch(()=>{});
  if(k==='pod'){const i=pq.findIndex(e=>e.id===it.id);if(i>=0){pq.splice(i,1);store.set('pq',pq)}if(prog[it.id]?.done)setProg(it,0,it.dur,false);renderPod()}
}
function playAt(list,i){const it=list[i];if(!it)return;queue=list;qi=i;begin(it)}
function toggle(){
  if(!cur){const l=favs.length?favs:lists.radio;if(l.length)playAt(l,0);return}
  ctx?.resume();
  if(!audio){begin(cur,kindOf(cur)==='pod'?resumeAt(cur):0);return}
  if(audio.paused){if(kindOf(cur)==='radio'){start(cur,isIOS?'plain':'cors');return}audio.play().catch(()=>{})}
  else audio.pause();
}
function step(d){if(!queue.length)return;playAt(queue,(qi+d+queue.length)%queue.length)}
function skip(d){if(audio&&isFinite(audio.duration)){audio.currentTime=Math.max(0,Math.min(audio.duration-1,audio.currentTime+d));onTime(audio,true)}}

/* progreso, barra y pantalla de bloqueo */
let dragging=false,lastSave=0,lastPos=0;
function onTime(a,force){
  if(a!==audio)return;
  const d=a.duration,t=a.currentTime;
  if(!isFinite(d)||!d)return;
  S.prog=t/d;
  if(!dragging){$('#seek').value=Math.round(t/d*1000);$('#seek').style.setProperty('--v',t/d*100+'%');$('#tCur').textContent=fmtT(t);$('#tLeft').textContent='-'+fmtT(d-t)}
  const now=Date.now();
  if(kindOf(cur)==='pod'&&(force||now-lastSave>5000)&&t>1){lastSave=now;setProg(cur,t,d,false)}
  if(force||now-lastPos>5000){lastPos=now;posState()}
}
function posState(){
  try{if(audio&&isFinite(audio.duration)&&'setPositionState' in navigator.mediaSession)
    navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate||1,position:Math.min(audio.currentTime,audio.duration)})}catch{}
}
$('#seek').addEventListener('input',e=>{
  dragging=true;const v=e.target.value/1000,d=audio?.duration;e.target.style.setProperty('--v',v*100+'%');
  if(isFinite(d)){$('#tCur').textContent=fmtT(v*d);$('#tLeft').textContent='-'+fmtT(d-v*d)}
});
$('#seek').addEventListener('change',e=>{dragging=false;const d=audio?.duration;if(isFinite(d)){audio.currentTime=e.target.value/1000*d;onTime(audio,true)}});

$('#play').addEventListener('click',toggle);
$('#prev').addEventListener('click',()=>step(-1));
$('#next').addEventListener('click',()=>step(1));
$('#b15').addEventListener('click',()=>skip(-15));
$('#f30').addEventListener('click',()=>skip(30));
function paintSpeed(){$('#speed').textContent=String(speed).replace('.',',')+'×'}
$('#speed').addEventListener('click',()=>{
  speed=SPEEDS[(SPEEDS.indexOf(speed)+1)%SPEEDS.length];store.set('speed',speed);paintSpeed();
  if(audio&&kindOf(cur)!=='radio'){audio.playbackRate=speed;posState()}
});
paintSpeed();
function setVol(v){$('#vol').style.setProperty('--v',v+'%');if(audio)audio.volume=v/100;store.set('vol',+v)}
$('#vol').addEventListener('input',e=>setVol(e.target.value));
$('#vol').value=store.get('vol',70);setVol($('#vol').value);
if(isIOS){$('#volBox').hidden=true;$('#volHint').hidden=false}
if(window.WebKitPlaybackTargetAvailabilityEvent){
  $('#route').hidden=false;
  $('#route').addEventListener('click',()=>{if(audio?.webkitShowPlaybackTargetPicker)audio.webkitShowPlaybackTargetPicker();else msg('Pon algo a sonar y vuelve a pulsar para elegir el altavoz.')});
}

/* temporizador: minutos o «al terminar» el episodio o la canción */
const SLEEP=[0,15,30,60,'fin'];let sleepIdx=0,sleepT=null,sleepEnd=false;
function sleepFire(){audio?.pause();sleepIdx=0;sleepEnd=false;clearTimeout(sleepT);$('#sleep').classList.remove('on');$('#sleepTx').textContent='';msg('Apagado por el temporizador.')}
$('#sleep').addEventListener('click',()=>{
  sleepIdx=(sleepIdx+1)%SLEEP.length;
  if(SLEEP[sleepIdx]==='fin'&&kindOf(cur)==='radio')sleepIdx=0;
  const m=SLEEP[sleepIdx];clearTimeout(sleepT);sleepEnd=m==='fin';
  $('#sleep').classList.toggle('on',!!m);$('#sleepTx').textContent=m==='fin'?'Fin':m||'';
  msg(m==='fin'?(kindOf(cur)==='pod'?'Se parará al terminar este episodio.':'Se parará al terminar esta canción.'):m?`Se apagará en ${m} minutos.`:'Temporizador desactivado.');
  if(typeof m==='number'&&m)sleepT=setTimeout(sleepFire,m*60000);
});

function toggleFav(it){
  if(!it||kindOf(it)!=='radio')return;
  favs=isFav(it.id)?favs.filter(f=>f.id!==it.id):[...favs,it];
  lists.fav=favs;store.set('favs',favs);render();
}
$('#favCur').addEventListener('click',()=>toggleFav(cur));
function onList(e){
  const li=e.target.closest('li');if(!li)return;
  const l=lists[li.dataset.k],i=+li.dataset.i;
  if(e.target.closest('[data-fav]')){toggleFav(l[i]);return}
  playAt(l,i);
}
['#list','#favList','#fileList'].forEach(s=>$(s).addEventListener('click',onList));

/* ================= ARCHIVOS LOCALES ================= */
function addFiles(fl){
  const add=[...fl].filter(f=>f.type.startsWith('audio/')||/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name)).map(f=>{
    const it={kind:'file',local:true,id:'f'+Math.random().toString(36).slice(2),name:f.name.replace(/\.[^.]+$/,'').replace(/_+/g,' '),
      sub:(f.size/1048576).toFixed(1)+' MB',url:URL.createObjectURL(f)};
    window.readTags?.(f).then(t=>{
      if(t.title)it.name=t.title;if(t.artist)it.artist=t.artist;if(t.album)it.album=t.album;
      if(t.artist||t.album)it.sub=[t.artist,t.album].filter(Boolean).join(' — ');
      if(t.cover)it.art=URL.createObjectURL(t.cover);
      render();if(cur===it)showNow(it);
    });
    return it;
  });
  if(!add.length){msg('No he encontrado audio en lo que has elegido.');return}
  const was=lists.files.length;lists.files=[...lists.files,...add];render();
  if(!playing)playAt(lists.files,was);
}
$('#files').addEventListener('change',e=>{addFiles(e.target.files);e.target.value=''});
const drop=$('#drop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));

/* ================= PODCASTS ================= */
const IT='https://itunes.apple.com';
const KEEP=15; // episodios recientes que se guardan de cada podcast seguido, para avisar de los nuevos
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
const normPod=r=>{const p={pid:r.collectionId,name:r.collectionName||r.trackName||'',author:r.artistName||'',art:big(r.artworkUrl600||r.artworkUrl100),genre:r.primaryGenreName||'',count:r.trackCount||0};podMap.set(p.pid,p);return p};
function normEp(r,pod){
  const e={kind:'pod',id:'e'+r.trackId,pid:r.collectionId||pod?.pid,pname:r.collectionName||pod?.name||'',name:r.trackName||'Sin título',
    date:r.releaseDate||'',dur:(r.trackTimeMillis||0)/1000,url:r.episodeUrl||'',art:big(r.artworkUrl600||r.artworkUrl160)||pod?.art||'',
    desc:r.description||r.shortDescription||''};
  epMap.set(e.id,e);return e;
}
// lo que se guarda de un episodio: lo justo para listarlo y reproducirlo; la descripción se vuelve a pedir al abrir su ficha
const light=e=>({kind:'pod',id:e.id,pid:e.pid,pname:e.pname,name:e.name,date:e.date,dur:Math.round(e.dur||0),url:e.url,art:e.art});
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
  const d=await itunes('lookup',{id:pid,media:'podcast',entity:'podcastEpisode',limit});
  const res=d.results||[],pr=res.find(r=>r.wrapperType==='track'||r.kind==='podcast');
  const pod=pr?normPod(pr):(podMap.get(+pid)||subs.find(s=>s.pid==pid)||{pid:+pid,name:''});
  const eps=res.filter(r=>r.wrapperType==='podcastEpisode'||r.kind==='podcast-episode').map(r=>normEp(r,pod)).filter(e=>e.url)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(limit>=100)shows[pid]={pod,eps,ts:Date.now()};
  const s=subs.find(x=>x.pid==pid);
  if(s){pcache[pid]={ts:Date.now(),eps:eps.slice(0,KEEP).map(light)};store.set('pcache',pcache);if(pr){s.name=pod.name;s.art=pod.art;s.author=pod.author;store.set('subs',subs)}}
  return {pod,eps};
}
function follow(pod){
  if(isSub(pod.pid))return;
  const eps=shows[pod.pid]?.eps;
  subs.push({pid:pod.pid,name:pod.name,author:pod.author,art:pod.art,genre:pod.genre,seenAt:eps?.[0]?.date||new Date().toISOString(),addedAt:Date.now()});
  store.set('subs',subs);
  if(eps){pcache[pod.pid]={ts:Date.now(),eps:eps.slice(0,KEEP).map(light)};store.set('pcache',pcache)}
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
function badge(){const n=newEps().length;$('#tPod').innerHTML='Podcasts'+(n?`<i class="bd">${n>99?'99+':n}</i>`:'')}
let refreshing=false;
async function refreshSubs(force){
  if(refreshing||!subs.length)return;refreshing=true;
  const due=subs.filter(s=>force||!pcache[s.pid]||Date.now()-pcache[s.pid].ts>6*36e5).slice(0,15);
  for(const s of due){try{await fetchShow(s.pid,KEEP)}catch{}await wait(350)}
  refreshing=false;badge();if(podVisible()&&pv.view==='home')renderPod();
}

/* progreso de cada episodio, en este dispositivo */
function setProg(ep,t,d,done){
  prog[ep.id]={t:Math.round(t),d:Math.round(d||ep.dur||0),done:!!done,at:Date.now(),ep:light(ep)};
  const k=Object.keys(prog);
  if(k.length>400)k.sort((a,b)=>prog[a].at-prog[b].at).slice(0,k.length-400).forEach(x=>delete prog[x]);
  store.set('prog',prog);
}
const resumeAt=ep=>{const p=prog[ep.id];return p&&!p.done&&p.t>15&&(!p.d||p.t<p.d-20)?p.t-3:0};
function saveCur(){if(kindOf(cur)==='pod'&&audio&&isFinite(audio.duration)&&audio.currentTime>1)setProg(cur,audio.currentTime,audio.duration,false)}
function epEnded(){
  setProg(cur,cur.dur,cur.dur,true);badge();
  if(sleepEnd){sleepFire();renderPod();return}
  if(pq.length){const n=pq[0];begin(epMap.get(n.id)||n,resumeAt(n));return}
  setState(false,'Terminado');renderPod();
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
  const meta=[o.pod?e.pname:'',fmtDate(e.date),started?`Quedan ${fmtDur((p.d||e.dur)-p.t)}`:fmtDur(e.dur),done?'Escuchado':''].filter(Boolean).join(' · ');
  const qbtn=o.q!=null?`${o.q>0?`<button class="ib" data-act="up" data-id="${e.id}" aria-label="Subir en la cola">${ICO.up}</button>`:''}<button class="ib" data-act="unq" data-id="${e.id}" aria-label="Quitar de la cola">${ICO.qdel}</button>`
    :`<button class="ib${pq.some(x=>x.id===e.id)?' on':''}" data-act="${pq.some(x=>x.id===e.id)?'unq':'q'}" data-id="${e.id}" aria-label="A continuación">${ICO.qadd}</button>`;
  return `<li class="ep${isCur?' cur':''}${done?' done':''}" data-act="ep" data-id="${e.id}">${thumb(e)}<div class="tx"><b>${esc(e.name)}</b><span>${esc(meta)}</span>${started?`<i class="pbar"><i style="width:${Math.min(100,p.t/(p.d||e.dur||1)*100)}%"></i></i>`:''}</div><button class="ib pb" data-act="play" data-id="${e.id}" aria-label="${pl?'Pausa':'Reproducir'}">${pl?ICO.pause:ICO.play}</button>${qbtn}</li>`;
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
  if(v==='home')loadDisc();
}
function homeView(){
  const cont=Object.values(prog).filter(p=>!p.done&&p.t>15&&p.ep&&p.ep.id!==cur?.id).sort((a,b)=>b.at-a.at).slice(0,6).map(p=>p.ep);
  const nw=newEps().slice(0,20);
  let h=`<form class="bar" id="podSearch"><input id="podQ" type="search" placeholder="Buscar podcasts" aria-label="Buscar podcasts" enterkeyhint="search" value="${esc(pv.q)}"></form>`;
  if(cur&&kindOf(cur)==='pod')h+=sec('Ahora suena',`<ul>${epRow(cur,{pod:1})}</ul>`);
  if(cont.length)h+=sec('Seguir escuchando',`<ul>${cont.map(e=>epRow(e,{pod:1})).join('')}</ul>`);
  if(pq.length)h+=sec('A continuación',`<ul>${pq.map((e,i)=>epRow(e,{pod:1,q:i})).join('')}</ul>`,`<button data-act="clearq">Vaciar</button>`);
  if(subs.length){
    h+=sec('Episodios nuevos',nw.length?`<ul>${nw.map(e=>epRow(e,{pod:1})).join('')}</ul>`:`<p class="empty" style="padding:12px">${refreshing?'Buscando episodios nuevos…':'Estás al día.'}</p>`,
      `<span>${nw.length?'<button data-act="seenall">Marcar vistos</button>':''}<button data-act="refresh">Actualizar</button></span>`);
    h+=sec('Mis podcasts',`<div class="grid">${subs.map(s=>cover(s,newCount(s.pid))).join('')}</div>`);
  }else if(!cont.length&&!pq.length){
    h+=`<p class="empty" style="padding:18px 8px 4px">Busca un podcast o explora los más escuchados. Pulsa «Seguir» para tenerlo aquí y ver sus episodios nuevos.</p>`;
  }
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
  h+=`<div class="acts"><button class="pill${following?' on':''}" data-act="follow" data-pid="${pod.pid}">${following?'Siguiendo':'Seguir'}</button>${sh?.eps[0]?`<button class="pill" data-act="play" data-id="${sh.eps[0].id}">Escuchar el último</button>`:''}</div>`;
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
function epView(){
  const e=epMap.get(pv.id);if(!e)return backBtn()+'<p class="empty">Episodio no disponible.</p>';
  if(e.desc==null&&!e._pidiendo&&e.pid){e._pidiendo=1;fetchShow(e.pid).catch(()=>{e._pidiendo=2}).then(()=>{if(pv.view==='ep'&&pv.id===e.id)renderPod()})}
  const p=prog[e.id],inQ=pq.some(x=>x.id===e.id),pl=cur?.id===e.id&&playing;
  return backBtn()+`<div class="epd">${e.art?`<img src="${esc(safeImg(e.art))}" alt="" referrerpolicy="no-referrer">`:''}<div><button class="lk" data-act="show" data-pid="${e.pid}">${esc(e.pname)}</button><h3>${esc(e.name)}</h3><p>${esc([fmtDate(e.date),fmtDur(e.dur),p?.done?'Escuchado':''].filter(Boolean).join(' · '))}</p></div></div>
  <div class="acts"><button class="btn" data-act="play" data-id="${e.id}">${pl?'Pausa':playLabel(e)}</button>
  <button class="pill${inQ?' on':''}" data-act="${inQ?'unq':'q'}" data-id="${e.id}">${inQ?'En la cola':'A continuación'}</button>
  <button class="pill" data-act="done" data-id="${e.id}">${p?.done?'Marcar como no escuchado':'Marcar como escuchado'}</button></div>
  <div class="desc">${linkify(plain(e.desc))||`<span style="color:var(--mute)">${e.desc==null&&e._pidiendo===1&&!shows[e.pid]?'Cargando la descripción…':'Sin descripción.'}</span>`}</div>`;
}
function go(state){pv.stack.push({view:pv.view,pid:pv.pid,id:pv.id,q:pv.q,f:pv.f,sort:pv.sort,eq:pv.eq,n:pv.n});Object.assign(pv,state);renderPod();$('#pPod').scrollIntoView?.({block:'nearest'})}
function back(){const s=pv.stack.pop();if(s)Object.assign(pv,s);else pv.view='home';renderPod()}
function playEp(e){
  if(cur?.id===e.id){toggle();return}
  begin(e,resumeAt(e));
}

$('#podBox').addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');if(!t)return;
  const act=t.dataset.act,id=t.dataset.id,ep=id&&(epMap.get(id)||pq.find(x=>x.id===id)||prog[id]?.ep);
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
    case 'seenall':subs.forEach(s=>markSeen(s.pid));for(const s of subs){const top=pcache[s.pid]?.eps?.[0]?.date;if(top&&top>s.seenAt)s.seenAt=top}store.set('subs',subs);badge();renderPod();break;
    case 'filter':pv.f=t.dataset.f;pv.n=60;renderPod();break;
    case 'sort':pv.sort=pv.sort==='new'?'old':'new';renderPod();break;
    case 'moreeps':pv.n+=60;$('#epList').innerHTML=epListHtml();break;
    case 'reshow':delete shows[pv.pid];openShow(pv.pid);pv.stack.pop();break;
  }
});
$('#podBox').addEventListener('submit',e=>{if(e.target.id==='podSearch'){e.preventDefault();const q=$('#podQ').value.trim();$('#podQ').blur();if(q)doSearch(q)}});
$('#podBox').addEventListener('input',e=>{if(e.target.id==='epQ'){pv.eq=e.target.value;pv.n=60;$('#epList').innerHTML=epListHtml()}});
$('#sub').addEventListener('click',()=>{
  if(kindOf(cur)!=='pod')return;
  showTab('tPod');epMap.set(cur.id,epMap.get(cur.id)||cur);pv.id=cur.id;go({view:'ep'});
  if(document.body.classList.contains('libOpen')===false&&matchMedia('(orientation:landscape) and (max-height:540px)').matches)libOpen(true);
});

/* ================= PESTAÑAS, PANEL Y MANDOS ================= */
function libOpen(o){document.body.classList.toggle('libOpen',o);$('#libBtn').setAttribute('aria-expanded',o)}
$('#libBtn').addEventListener('click',e=>{e.stopPropagation();libOpen(!document.body.classList.contains('libOpen'))});
$('#player').addEventListener('click',e=>{if(document.body.classList.contains('libOpen')&&!e.target.closest('button,input'))libOpen(false)});
const tabs={tFav:'pFav',tRadio:'pRadio',tPod:'pPod',tFiles:'pFiles'};
function showTab(t){
  for(const k in tabs){$('#'+k).setAttribute('aria-selected',k===t);$('#'+tabs[k]).hidden=k!==t}
  if(t==='tPod'){renderPod();refreshSubs()}
}
for(const t in tabs)$('#'+t).addEventListener('click',()=>showTab(t));

addEventListener('keydown',e=>{
  if(e.target.matches('input,select,textarea'))return;
  if(e.key==='Escape'){libOpen(false);closeFx();return}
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
$('#wake').addEventListener('click',async()=>{
  if(!navigator.wakeLock){msg('Este navegador no permite mantener la pantalla encendida. En iPhone hace falta iOS 18.4 o posterior.');return}
  wakeOn=!wakeOn;store.set('wake',wakeOn);
  if(wakeOn){await holdWake();msg(wl?'La pantalla no se apagará mientras Onda esté abierta.':'El sistema no ha dejado mantener la pantalla encendida.')}
  else{wl?.release();wl=null;msg('La pantalla se apagará como siempre.')}
  showWake();
});
document.addEventListener('visibilitychange',holdWake);
document.addEventListener('pointerdown',holdWake);
showWake();holdWake();

/* ================= EFECTO VISUAL ================= */
const FXS=[{id:'ondas',name:'Ondas',desc:'El de siempre: un anillo que respira con la música y ondas que se abren desde la carátula.'},...(window.OndaFX?.list||[])];
let fx=store.get('fx','ondas');if(!FXS.some(f=>f.id===fx))fx='ondas';
const bg=$('#bg');
if(window.OndaFX)OndaFX.init(bg,S);
function applyFx(){
  const on=fx!=='ondas'&&!!window.OndaFX;
  document.documentElement.classList.toggle('fx',on);
  if(on)OndaFX.set(fx);
  document.querySelector('meta[name=theme-color]').content=on?'#05060a':'#0d0f14';
}
function paintFxList(){
  $('#fxList').innerHTML=FXS.map(f=>`<button class="fxo" data-fx="${f.id}" aria-pressed="${f.id===fx}"><i style="background:${fxSwatch(f.id)}"></i><span><b>${esc(f.name)}</b><span>${esc(f.desc)}</span></span></button>`).join('');
}
const fxSwatch=id=>({ondas:'linear-gradient(135deg,var(--c1),var(--c2))',vinilo:'radial-gradient(circle,#e8e8ee 0 14%,#0b0b0e 15% 58%,#1d3b55 60%)',
  estanque:'radial-gradient(circle,var(--c1) 0 22%,#0e2233 24% 40%,#29506e 42% 46%,#0e2233 48%)',aurora:'linear-gradient(#0a0f1e,#1b6b5a 55%,#7a4bd0)',
  polvo:'radial-gradient(circle,#fff 0 6%,#7aa8ff 8%,#04050a 60%)',neon:'conic-gradient(#ff2d6f,#2dffb0,#3d6bff,#ff2d6f)',lava:'radial-gradient(circle at 30% 70%,var(--c1) 0 30%,transparent 32%),radial-gradient(circle at 70% 30%,var(--c2) 0 26%,#12101e 28%)'}[id]||'var(--line)');
function openFx(){paintFxList();$('#fxSheet').hidden=false;$('#fxList [aria-pressed=true]')?.focus()}
function closeFx(){$('#fxSheet').hidden=true}
$('#fxBtn').addEventListener('click',e=>{e.stopPropagation();openFx()});
$('#fxClose').addEventListener('click',closeFx);
$('#fxSheet').addEventListener('click',e=>{
  if(e.target===e.currentTarget){closeFx();return}
  const b=e.target.closest('[data-fx]');if(!b)return;
  fx=b.dataset.fx;store.set('fx',fx);applyFx();paintFxList();
});
document.addEventListener('pointerdown',e=>{
  if(fx==='ondas'||e.target.closest('button,input,select,a,label,li,.lib,.sheet'))return;
  OndaFX?.tap(e.clientX,e.clientY);
});
applyFx();

/* ================= ANÁLISIS Y DIBUJO ================= */
function tick(dt){
  S.t+=dt;S.beat=false;
  const real=playing&&audio?._an&&an;S.real=!!real;
  if(real){
    an.getByteFrequencyData(data);
    let lo=0,bass=0;for(let i=0;i<64;i++){const v=data[i]/255;S.bins[i]+=(v-S.bins[i])*.5;if(i<16)lo+=v;if(i>0&&i<7)bass+=v}
    bass/=6;S.lv+=(lo/16-S.lv)*.25;
    S.bassAvg=S.bassAvg*.96+bass*.04;
    if(bass>S.bassAvg*1.18&&bass>.25&&S.t-S.lastBeat>.28){S.beat=true;S.lastBeat=S.t;S.kick=1}else S.kick*=Math.exp(-dt*7);
  }else{
    const ph=(S.t*118/60)%1;
    if(playing&&ph<S.ph){S.beat=true;S.kick=1}else S.kick=playing?Math.exp(-ph*7):S.kick*.9;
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
let last=performance.now();
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  tick(dt);
  if(fx==='ondas'||!window.OndaFX)drawOndas(now);
  else{const r=stage.getBoundingClientRect();OndaFX.draw(dt,{cx:r.left+r.width/2,cy:r.top+r.height/2,r:r.width*.26})}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ================= ARRANQUE ================= */
// recorte de emergencia si el almacenamiento se llena: menos episodios por podcast y menos progreso antiguo
store.trim=()=>{
  for(const pid in pcache)pcache[pid].eps=pcache[pid].eps.slice(0,8);
  const k=Object.keys(prog).sort((a,b)=>prog[a].at-prog[b].at);k.slice(0,Math.max(0,k.length-150)).forEach(x=>delete prog[x]);
  try{localStorage.setItem('onda.pcache',JSON.stringify(pcache));localStorage.setItem('onda.prog',JSON.stringify(prog))}catch{}
};
// lo guardado por versiones anteriores llevaba la descripción de cada episodio: se aligera una vez
if(!store.get('ligero',false)){
  for(const pid in pcache)pcache[pid].eps=(pcache[pid].eps||[]).slice(0,KEEP).map(light);
  for(const id in prog)if(prog[id].ep)prog[id].ep=light(prog[id].ep);
  pq=pq.map(light);
  store.set('pcache',pcache);store.set('prog',prog);store.set('pq',pq);
  const l=store.get('last',null);if(l?.kind==='pod')store.set('last',light(l));
  store.set('ligero',true);
}
setHue(212);
const lastIt=store.get('last',null);
if(lastIt){
  cur=lastIt;const k=kindOf(lastIt);
  if(k==='pod'){epMap.set(lastIt.id,lastIt);queue=[lastIt];qi=0}
  else{queue=favs.length&&isFav(lastIt.id)?favs:[lastIt];qi=Math.max(0,queue.findIndex(f=>f.id===lastIt.id))}
  setMode(k);showNow(lastIt);setState(false,'En pausa');document.title='Onda';
  if(k==='pod'){const p=prog[lastIt.id],d=p?.d||lastIt.dur;if(p&&d){S.prog=p.t/d;$('#seek').value=Math.round(p.t/d*1000);$('#seek').style.setProperty('--v',p.t/d*100+'%');$('#tCur').textContent=fmtT(p.t);$('#tLeft').textContent='-'+fmtT(d-p.t)}}
}else setMode('radio');
render();load();badge();
showTab(favs.length?'tFav':'tRadio');
setTimeout(()=>refreshSubs(),1500);
})();
