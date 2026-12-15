// Zapping (en pruebas, se abre tocando el logo): las 6 emisoras principales en bandas, con lo que suena en cada una.
// Las que dejan leer su audio desde una web se reciben a la vez SIN reproducirse (sólo se guardan sus últimos ~30 s), y al
// tocar una banda suena desde lo ya recibido, con un fundido. Las demás conectan al tocarlas, como siempre.
(function(){
'use strict';
const $=s=>document.querySelector(s);
const MS=window.ManagedMediaSource||window.MediaSource;
const FADE=1.5,KEEP=30;
let api=null,on=false,list=[],sel=null,ctx=null,bytes=0,t0=0,times=[];

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function mimeFor(ct,url){
  ct=(ct||'').toLowerCase();
  if(/mpegurl|m3u|scpls|pls|html|text/.test(ct)||/\.(m3u8?|pls)(\?|$)/i.test(url))return null;
  if(/aac|mp4a/.test(ct)||/\.aac(\?|$)/i.test(url))return 'audio/aac';
  if(/mpeg|mp3/.test(ct)||/\.mp3(\?|$)/i.test(url))return 'audio/mpeg';
  return null;
}

/* ---------- recibir sin reproducir ---------- */
async function open(s){
  s.ctrl=new AbortController();
  const res=await fetch(s.url,{signal:s.ctrl.signal,cache:'no-store'});
  const mime=res.ok&&res.body?mimeFor(res.headers.get('content-type'),res.url||s.url):null;
  return {res,mime};
}
async function receive(s){
  if(!MS||!/^https:/i.test(s.url)){s.mode='normal';paint();return}
  let r;try{r=await open(s)}catch{if(on){s.mode='normal';paint()}return}
  if(!r.mime||!MS.isTypeSupported(r.mime)){s.ctrl.abort();s.mode='normal';paint();return}
  const a=new Audio();a.preload='auto';a.disableRemotePlayback=true;a.playsInline=true;
  const ms=new MS();a.src=URL.createObjectURL(ms);s.a=a;
  await new Promise(ok=>ms.addEventListener('sourceopen',ok,{once:true}));
  let sb;try{sb=ms.addSourceBuffer(r.mime);sb.mode='sequence'}catch{s.ctrl.abort();s.a=null;s.mode='normal';paint();return}
  s.mode='instant';paint();
  const queue=[];
  const pump=()=>{
    if(sb.updating||!queue.length||ms.readyState!=='open')return;
    try{
      const b=sb.buffered;
      if(b.length&&b.end(b.length-1)-b.start(0)>KEEP+10){const keepFrom=b.end(b.length-1)-KEEP,playing=sel===s&&!a.paused;
        if(!playing||a.currentTime>keepFrom+2){sb.remove(b.start(0),Math.min(keepFrom,playing?a.currentTime-2:keepFrom));return}}
      sb.appendBuffer(queue.shift());
    }catch(e){if(e.name==='QuotaExceededError'){try{const b=sb.buffered;if(b.length)sb.remove(b.start(0),b.end(b.length-1)-10)}catch{}}}
  };
  sb.addEventListener('updateend',pump);
  // si la emisora corta la conexión, se vuelve a conectar sola y se sigue sumando al mismo audio
  for(let tries=0;on&&s.a===a;){
    try{const reader=r.res.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;tries=0;bytes+=value.length;s.got=Date.now();queue.push(value);if(queue.length>200)queue.splice(0,100);pump()}}catch{}
    if(!on||s.a!==a)break;
    s.cuts=(s.cuts||0)+1;if(++tries>5){s.mode='cut';paint();break}
    await new Promise(ok=>setTimeout(ok,1500*tries));
    try{r=await open(s);if(!r.mime){s.mode='cut';paint();break}}catch{}
  }
}
function ahead(s){try{const b=s.a.buffered;return b.length?b.end(b.length-1)-b.start(0):0}catch{return 0}}

/* ---------- lo que suena en cada una ---------- */
function watch(s){
  try{s.stopMeta=window.OndaMusic?.start(s.url,s.name,{...api.settings(),radioIcy:false,artQuality:'low',radioCatalog:false,period:15000},t=>{
    if(t?.ad){s.track=null;s.ad=true}else{s.ad=false;s.track=t||null}paint();
  })||null}catch{s.stopMeta=null}
}

/* ---------- cambiar ---------- */
function gainFor(s,el){
  if(!ctx||el._g||!s.a||el!==s.a)return el._g||null;   // sólo el audio recibido aquí se puede mezclar (el de otro servidor sonaría mudo)
  try{const src=ctx.createMediaElementSource(el),g=ctx.createGain();g.gain.value=0;src.connect(g).connect(ctx.destination);el._g=g}catch{}
  return el._g||null;
}
function ramp(g,to){const n=ctx.currentTime;g.gain.cancelScheduledValues(n);g.gain.setValueAtTime(g.gain.value,n);g.gain.linearRampToValueAtTime(to,n+FADE)}
async function tune(s){
  if(sel===s&&sel.el&&!sel.el.paused)return;
  if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)try{ctx=new AC()}catch{}}
  if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  const prev=sel;sel=s;s.tuning=Date.now();s.ms=null;paint();
  api.stopMain();
  let el;
  if(s.mode==='instant'&&s.a){el=s.a;try{const b=el.buffered;if(b.length)el.currentTime=Math.max(b.start(b.length-1),b.end(b.length-1)-3)}catch{}}
  else{s.plain?.pause();el=s.plain=new Audio(s.url);el.playsInline=true}
  s.el=el;
  const start=performance.now();
  el.addEventListener('playing',()=>{s.ms=Math.round(performance.now()-start);s.tuning=0;times.push({n:s.name,ms:s.ms,m:s.mode});paint()},{once:true});
  const g=gainFor(s,el);
  try{await el.play()}catch{s.tuning=0;s.ms=null;paint();return}
  if(g)ramp(g,1);else if(el._g)ramp(el._g,1);
  if(prev&&prev!==s&&prev.el){const pe=prev.el;
    if(pe._g){ramp(pe._g,0);setTimeout(()=>{if(sel!==prev)pe.pause()},FADE*1000+120)}else pe.pause()}
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:s.track?.title||s.name,artist:s.track?.title?(s.track.artist||s.name):'Zapping',album:s.name});
}

/* ---------- pantalla ---------- */
function initials(n){return String(n||'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()}
function paint(){
  if(!on)return;
  $('#zList').innerHTML=list.map((s,i)=>{
    const t=s.track,song=s.ad?'Publicidad':t?[t.title,t.artist].filter(Boolean).join(' · '):'';
    const st=sel===s&&s.tuning?'sintonizando…':sel===s&&s.ms!=null?`${s.mode==='instant'?'al instante':'normal'} · ${s.ms} ms`:{instant:`al instante · ${Math.round(ahead(s))} s`,normal:'normal',cut:'cortada',wait:'conectando…'}[s.mode]||'';
    const art=t?.art?`<img src="${esc(t.art)}" alt="" referrerpolicy="no-referrer">`:s.logo?`<img src="${esc(s.logo)}" alt="" referrerpolicy="no-referrer">`:`<span>${esc(initials(s.name))}</span>`;
    return `<button class="zb${sel===s?' cur':''}${s.tuning?' tun':''}" data-i="${i}" style="--zh:${s.hue}"><i class="zArt">${art}</i><span class="zT"><b>${esc(s.name)}</b><small>${esc(song||'Sin datos de la canción')}</small></span><em class="zSt ${s.mode}">${esc(st)}</em></button>`;
  }).join('');
  const ins=list.filter(s=>s.mode==='instant').length,med=(()=>{const v=times.slice(-9).map(x=>x.ms).sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]+' ms':'—'})();
  $('#zInfo').textContent=`${ins} de ${list.length} al instante · ${(bytes/1e6).toFixed(1)} MB · cambio ${med}`;
}
function report(){
  const mins=((Date.now()-t0)/60000).toFixed(1);
  return [`Zapping · ${navigator.userAgent.match(/OS [\d_]+/)?.[0]?.replace(/_/g,'.')||navigator.platform} · ${MS===window.ManagedMediaSource?'ManagedMediaSource':MS?'MediaSource':'sin MediaSource'} · ${mins} min · ${(bytes/1e6).toFixed(1)} MB`,
    ...list.map(s=>`${s.name}: ${s.mode}${s.track?' · con canción':s.ad?' · publicidad':' · sin canción'}${s.mode==='instant'?` · ${Math.round(ahead(s))} s guardados`:''}${s.cuts?` · ${s.cuts} reconexiones`:''}`),
    'Cambios: '+times.map(x=>`${x.n} ${x.ms} ms (${x.m==='instant'?'al instante':'normal'})`).join(' · ')].join('\n');
}

function show(){
  if(on)return;
  const st=api.stations();
  if(!st.length){api.msg('Marca emisoras como favoritas para usar este modo.');return}
  on=true;bytes=0;times=[];t0=Date.now();sel=null;
  const cur=api.cur();
  list=st.map(x=>({name:x.name,url:x.url,logo:x.favicon||x.art||'',hue:api.hue(x.name),mode:'wait',station:x}));
  sel=list.find(s=>cur&&s.station.id===cur.id&&api.isPlaying())||null;
  $('#zap').hidden=false;document.documentElement.classList.add('zapOn');paint();
  for(const s of list)watch(s);   // lo que suena en cada una: consultas ligeras, siempre
  clearInterval(show.iv);show.iv=setInterval(paint,1000);
  // recibir las emisoras por adelantado gasta datos: se avisa siempre, salvo si el teléfono dice que hay wifi (Safari en iPhone no lo dice)
  const net=navigator.connection?.type;
  if(net==='wifi'||net==='ethernet')full();else $('#zAsk').hidden=false;
}
function full(){$('#zAsk').hidden=true;if(on)for(const s of list)receive(s)}
function lite(){$('#zAsk').hidden=true;for(const s of list)s.mode='normal';paint()}
function close(){
  if(!on)return;on=false;clearInterval(show.iv);
  const keep=sel&&sel.el&&!sel.el.paused?sel.station:null;
  for(const s of list){s.ctrl?.abort();try{s.stopMeta?.()}catch{}for(const el of [s.a,s.plain]){if(!el)continue;el.pause();try{if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src)}catch{}el.removeAttribute('src');try{el.load()}catch{}}}
  list=[];$('#zAsk').hidden=true;$('#zap').hidden=true;document.documentElement.classList.remove('zapOn');
  if(keep)api.play(keep);   // lo último elegido sigue sonando en Onda, como siempre
  sel=null;
}

window.OndaZap={
  init(a){
    api=a;
    const box=document.createElement('div');box.id='zap';box.className='zap';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Zapping');
    box.innerHTML=`<div class="zTop"><b>Zapping</b><span id="zInfo"></span><button id="zCopy">Copiar</button><button id="zX">Salir</button></div><div class="zList" id="zList"></div>
      <div class="zAsk" id="zAsk" hidden role="alertdialog" aria-labelledby="zAskT"><div><h2 id="zAskT">¿Estás con wifi?</h2>
      <p>Para que el cambio de emisora sea instantáneo, Onda recibe a la vez todas las emisoras que lo permiten. Sin wifi puede gastar muchos datos: unos 57 MB por hora por cada emisora.</p>
      <button class="zGo" id="zFull">Seguir</button><button id="zLite">Solo la que suena</button><small>«Solo la que suena»: se ven las canciones de todas, pero cada cambio tarda lo normal.</small></div></div>`;
    document.body.append(box);
    $('#zX').addEventListener('click',close);
    $('#zFull').addEventListener('click',full);$('#zLite').addEventListener('click',lite);
    $('#zCopy').addEventListener('click',e=>{const b=e.currentTarget;navigator.clipboard?.writeText(report()).then(()=>{b.textContent='Copiado';setTimeout(()=>b.textContent='Copiar',2000)},()=>{b.textContent='No se pudo';setTimeout(()=>b.textContent='Copiar',2000)})});
    $('#zList').addEventListener('click',e=>{const b=e.target.closest('.zb');if(b)tune(list[+b.dataset.i])});
  },
  show,close,
  active:()=>on,
};
})();
