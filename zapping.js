// Zapping (icono de la cabecera o tarjeta de Mi Onda): las 6 emisoras principales en bandas, con lo que suena en cada una.
// Dos formas de tenerlas listas, según lo que admita cada emisora:
//  · «lectura»: se recibe su audio sin reproducirlo (sus últimos ~30 s) y al tocarla suena desde ahí, con fundido;
//  · «en silencio»: un reproductor normal suena silenciado desde que se abre el modo y al tocarla sólo se le quita el
//    silencio (al instante, con corte seco: sin permiso para leer su audio no hay fundido en el iPhone). Triton (Los 40…)
//    corta las conexiones en las que se lee su audio, así que va siempre así; y las que no dejan leer su audio, también.
// La forma que resulta para cada emisora se recuerda en el teléfono (por su dirección) y se vuelve a probar al mes.
(function(){
'use strict';
const $=s=>document.querySelector(s);
const MS=window.ManagedMediaSource||window.MediaSource;
const FADE=1.5,KEEP=30;
let api=null,on=false,list=[],sel=null,ctx=null,bytes=0,t0=0,times=[],evs=[],handEl=null,lite=false;
// sel: la emisora elegida (puede estar aún arrancando); aud: la que de verdad se oye; mainSel: la que sonaba en Onda al abrir
let aud=null,mainSel=null,cancelTune=null,sessionTimer=null,tuneTok=0,sentBytes=0,meterAt=0;
// registro para el informe: qué pasa y en qué segundo
function ev(m){evs.push(`${Math.round((Date.now()-t0)/1000)}s ${m}`);if(evs.length>60)evs.shift();api?.log?.(m)}   // también al registro de uso de Ajustes
// la forma de cada emisora, recordada por su dirección
const MEMO='onda.zapModos',REDO=30*864e5;
function memo(url){try{return JSON.parse(localStorage.getItem(MEMO)||'{}')[url]||null}catch{return null}}
function remember(s,mode,why){try{const m=JSON.parse(localStorage.getItem(MEMO)||'{}');if(m[s.url]?.mode!==mode)ev(`${s.name}: se recuerda «${mode==='instant'?'lectura':'en silencio'}»`);m[s.url]={mode,why:why||'',at:Date.now()};
  const ks=Object.keys(m);if(ks.length>60)ks.sort((a,b)=>m[a].at-m[b].at).slice(0,ks.length-60).forEach(k=>delete m[k]);localStorage.setItem(MEMO,JSON.stringify(m))}catch{}}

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
  s.ctrl=new AbortController();s.conns=(s.conns||0)+1;s.connAt=Date.now();
  const res=await fetch(s.url,{signal:s.ctrl.signal,cache:'no-store'});
  const mime=res.ok&&res.body?mimeFor(res.headers.get('content-type'),res.url||s.url):null;
  return {res,mime};
}
const silentOnly=url=>/\.streamtheworld\.com\//i.test(url);
// un reproductor normal (sin pedir permiso para leer el audio) que suena silenciado, para quitarle el silencio al tocarla
function startMuted(s,why){
  const el=new Audio();el.playsInline=true;el.preload='auto';el.muted=true;el.volume=api.vol();el.src=s.url;
  s.m=el;s.mode='muted';s.why=why;watchEl(s,el);paint();
  el.play().then(()=>ev(`${s.name}: sonando en silencio (${why})`),e=>{ev(`${s.name}: no deja sonar en silencio (${e.name}) → normal`);if(s.m===el){s.m=null;s.mode='normal';paint()}});
}
function reconnectMuted(s,loud){
  const el=s.m;if(!el)return;el._ours=true;el.muted=!loud;el.src=s.url;el._moveAt=0;   // dirección de nuevo = conexión nueva
  el.play().then(()=>ev(`${s.name}: reconectada${loud?'':' en silencio'}`),e=>ev(`${s.name}: no se pudo reconectar (${e.name})`));
}
async function receive(s){
  if(!/^https:/i.test(s.url)){s.mode='normal';paint();return}
  if(!MS||silentOnly(s.url)){startMuted(s,MS?'Triton':'sin lectura');return}   // sin esperar: dentro del toque de «Seguir»
  const k=memo(s.url);
  if(k?.mode==='muted'&&Date.now()-k.at<REDO){s.recalled=true;startMuted(s,(k.why||'otra forma')+', recordado');return}
  let r;try{r=await open(s)}catch{if(on&&list.includes(s)){remember(s,'muted','no deja leer su audio');startMuted(s,'no deja leer su audio')}return}
  if(!on||!list.includes(s)){s.ctrl.abort();return}
  if(!r.mime||!MS.isTypeSupported(r.mime)){s.ctrl.abort();if(on){remember(s,'muted','formato');startMuted(s,'formato')}return}
  s.recalled=k?.mode==='instant';
  const a=new Audio();a.preload='auto';a.disableRemotePlayback=true;a.playsInline=true;a.volume=api.vol();
  const ms=new MS();a.src=URL.createObjectURL(ms);s.a=a;watchEl(s,a);
  ms.addEventListener?.('endstreaming',()=>ev(`${s.name}: el iPhone pide dejar de recibir`));
  ms.addEventListener?.('startstreaming',()=>ev(`${s.name}: el iPhone pide volver a recibir`));
  await new Promise(ok=>ms.addEventListener('sourceopen',ok,{once:true}));
  if(!on||!list.includes(s)||s.a!==a)return;
  let sb;try{sb=ms.addSourceBuffer(r.mime);sb.mode='sequence'}catch{s.ctrl.abort();s.a=null;s.mode='normal';paint();return}
  s.mode='instant';paint();
  setTimeout(()=>{if(on&&s.a===a&&!s.short&&!s.degraded)remember(s,'instant')},20000);   // 20 s recibiendo sin cortes: se recuerda
  const queue=[];
  const pump=()=>{
    if(sb.updating||!queue.length||ms.readyState!=='open')return;
    try{
      const b=sb.buffered;
      if(b.length&&b.end(b.length-1)-b.start(0)>KEEP+10){const keepFrom=b.end(b.length-1)-KEEP,playing=(sel===s||aud===s)&&!a.paused;
        if(!playing||a.currentTime>keepFrom+2){sb.remove(b.start(0),Math.min(keepFrom,playing?a.currentTime-2:keepFrom));return}}
      sb.appendBuffer(queue.shift());
    }catch(e){if(e.name==='QuotaExceededError'){try{const b=sb.buffered;if(b.length)sb.remove(b.start(0),b.end(b.length-1)-10)}catch{}}}
  };
  sb.addEventListener('updateend',pump);
  // si la emisora corta la conexión, se vuelve a conectar sola y se sigue sumando al mismo audio
  for(let tries=0;(on||s.keep)&&s.a===a;){   // s.keep: Onda se quedó con este reproductor al salir: se sigue alimentando
    let why='fin';
    try{const reader=r.res.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;tries=0;bytes+=value.length;s.bytes=(s.bytes||0)+value.length;s.got=Date.now();queue.push(value);if(queue.length>200){queue.splice(0,100);ev(`${s.name}: se tiraron datos (no daba tiempo a guardarlos)`)}pump()}}catch(e){why=e.name}
    if(!(on&&list.includes(s)||s.keep)||s.a!==a)break;
    const life=Date.now()-s.connAt;
    s.cuts=(s.cuts||0)+1;s.life=(s.life||0)+life;if(s.cuts<=3)ev(`${s.name}: conexión cortada tras ${Math.round(life/1000)} s (${why})`);
    // una emisora que corta cada pocos segundos no sirve para recibirla por adelantado (sonaría a saltos): pasa a la conexión normal
    s.short=life<5000?(s.short||0)+1:0;
    if(s.short>=3){if(on&&list.includes(s))degrade(s);break}   // fuera del zapping, si se corta, Onda reconecta por su cuenta
    if(++tries>5){s.mode='cut';paint();break}
    await new Promise(ok=>setTimeout(ok,1500*tries));
    if(!(on&&list.includes(s)||s.keep)||s.a!==a)break;
    try{r=await open(s);if(!r.mime){s.mode='cut';paint();break}}catch{}
  }
}
function degrade(s){
  ev(`${s.name}: corta la conexión cada pocos segundos → en silencio`);
  const a=s.a,wasOn=aud===s&&s.el===a&&a&&!a.paused&&!s.paused;
  s.ctrl?.abort();s.degraded=true;s.a=null;remember(s,'muted','cortaba');
  if(a){stopEl(a);try{URL.revokeObjectURL(a.src)}catch{}a.removeAttribute('src');try{a.load()}catch{}}
  startMuted(s,'cortaba');
  if(aud===s)s.el=s.m;
  if(wasOn){s.m.muted=false;ev(`${s.name}: sigue sonando por la otra forma`)}
}
function ahead(s){try{const b=s.a.buffered;return b.length?b.end(b.length-1)-b.start(0):0}catch{return 0}}

// lo que le pasa a cada reproductor; si el iPhone para la emisora elegida sin que lo pida nadie, se intenta retomar una vez
// un reproductor «vivo» es el que avanza: no basta con que diga que suena (con la pantalla bloqueada se queda colgado)
function alive(el){return !!el&&!el.paused&&el._moveAt&&Date.now()-el._moveAt<3000}
function watchEl(s,el){
  el.addEventListener('timeupdate',()=>{if(el.currentTime!==el._lastT){el._lastT=el.currentTime;el._moveAt=Date.now()}
    const next=s.next;
    if(on&&s===aud&&next?.el===el&&!el.paused&&el.currentTime-next.pos>=next.delay){
      s.track=next.t;s.next=null;session();paint();
    }
  });
  for(const t of ['waiting','stalled','ended','error'])el.addEventListener(t,()=>{if(sel===s)ev(`${s.name}: ${t}`)});
  el.addEventListener('pause',()=>{
    if(el._ours){el._ours=false;return}
    if(!on)return;
    if(el===s.m&&aud!==s){   // una silenciada que el iPhone ha parado: se apunta y se vuelve a poner
      s.mPauses=(s.mPauses||0)+1;ev(`${s.name}: el iPhone paró la silenciada${document.hidden?' (pantalla bloqueada)':''}`);
      if(!document.hidden)setTimeout(()=>{if(on&&list.includes(s)&&s.m===el&&el.paused&&aud!==s)el.play().catch(()=>{})},1500);return}   // bloqueada: al volver
    if(aud!==s||s.el!==el)return;
    ev(`${s.name}: parada sin pedirla${document.hidden?' (pantalla bloqueada)':''}`);
    if(!el._retried){el._retried=true;setTimeout(()=>{if(aud===s&&on&&el.paused&&!s.paused)el.play().then(()=>ev(`${s.name}: retomada`),e=>ev(`${s.name}: no se pudo retomar (${e.name})`))},400)}
  });
  el.addEventListener('playing',()=>{el._retried=false});
}
function stopEl(el){if(el&&!el.paused){el._ours=true;el.pause()}}

/* ---------- lo que suena en cada una ---------- */
function watchAll(){for(const s of list)if(!s.opts)watch(s)}
function watch(s){
  s.opts={...api.settings(),icyEvery:lite&&s!==aud?60000:0};
  try{s.stopMeta=window.OndaMusic?.start(s.url,s.name,s.opts,t=>{
    const same=(a,b)=>a&&b&&a.title===b.title&&a.artist===b.artist;
    if(t&&!t.ad&&s===aud&&s.el&&s.track&&!same(t,s.track)){
      if(same(t,s.next?.t)){s.next.t=t;return}
      const delay=api.delay(t,s.station,s.el);
      if(delay>0){s.next={t,el:s.el,pos:s.el.currentTime,delay};return}
    }
    s.next=null;
    if(t?.ad){s.track=null;s.ad=true}else{s.ad=false;s.track=t||null}
    if(s===(aud||mainSel))session();   // la pantalla bloqueada y el coche, con la canción nueva
    paint();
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
  if(!on||!list.includes(s))return;
  cancelTune?.();
  if(!aud&&mainSel===s){api.isPlaying()?pause():play();return}
  // tocar la que se oye: pausa (y otra vez, sigue); si está colgada, se vuelve a poner
  if(aud===s&&sel===s&&s.el&&(s.paused||alive(s.el))){s.paused?zResume(s):zPause(s);return}
  if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)try{ctx=new AC();ctx.onstatechange=()=>{ev('mezclador: '+ctx.state);if(ctx.state!=='running'&&ctx.state!=='closed'&&((handEl&&!handEl.paused)||on&&aud?.el&&!aud.el.paused))ctx.resume().catch(()=>{})}}catch{}}
  if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  // el cambio sólo se da por hecho cuando la nueva suena: hasta entonces sigue la de antes, y un cambio posterior anula éste
  const tok=++tuneTok,start=performance.now();
  for(const o of list)if(o!==s)o.tuning=0;
  sel=s;s.tuning=Date.now();s.ms=null;s.fail=false;paint();
  // Sólo la selección vigente puede activar el audio. Cancelar también retira
  // el evento «playing», que puede llegar después del límite de 15 segundos.
  let el,over=false;
  const ready=()=>done(el,'en silencio');
  const finish=()=>{
    if(over||tok!==tuneTok||!on)return false;
    over=true;clearTimeout(limit);cancelTune=null;s.tuning=0;
    el?.removeEventListener('playing',ready);
    return true;
  };
  cancelTune=()=>{
    if(!finish())return;
    if(el)quiet(s,el);
    sel=aud||mainSel;
  };
  const done=(el,how)=>{
    if(!finish())return;
    el.muted=false;
    if(el._g)ramp(el._g,1);
    s.ms=Math.round(performance.now()-start);s.tuning=0;s.paused=false;times.push({n:s.name,ms:s.ms,m:s.mode});ev(`→ ${s.name} en ${s.ms} ms${how?' ('+how+')':''}`);
    const p=aud;aud=s;s.el=el;
    if(p&&p!==s&&p.next){p.track=p.next.t;p.next=null}
    if(p&&p!==s){p.paused=false;leave(p,s)}
    if(!p)api.stopMain();   // lo que sonaba en Onda al abrir el modo se para ahora, no antes
    if(lite)for(const o of list)if(o.opts)o.opts.icyEvery=o===s?0:60000;
    session();paint();
  };
  const fail=why=>{
    if(over||tok!==tuneTok||!on)return;
    cancelTune();s.fail=true;
    ev(`${s.name}: no arranca (${why}); sigue la de antes`);session();paint();
  };
  const limit=setTimeout(()=>fail('no responde'),15000);
  if(s.mode==='muted'&&s.m){
    el=s.m;
    if(!alive(el)&&(el.paused||el._moveAt)){
      el.addEventListener('playing',ready,{once:true});reconnectMuted(s,false);return;
    }
    if(!el.paused&&el.readyState>=3){done(el,'en silencio');return}
    el.addEventListener('playing',ready,{once:true});
    el.play().catch(e=>fail(e.name));return;
  }
  if(s.mode==='instant'&&s.a){el=s.a;try{const b=el.buffered;if(b.length)el.currentTime=Math.max(b.start(b.length-1),b.end(b.length-1)-3)}catch{}}
  else{if(s.plain&&aud?.el!==s.plain)stopEl(s.plain);el=s.plain=new Audio(s.url);el.playsInline=true;watchEl(s,el)}
  el.volume=api.vol();
  gainFor(s,el);
  try{await el.play()}catch(e){fail(e.name);return}
  done(el);
}
// un cambio anulado que termina de arrancar: vuelve al silencio (o se para) sin tocar lo que se oye
function quiet(s,el){if(aud===s&&s.el===el)return;if(el===s.m)el.muted=true;else{if(el._g&&ctx){el._g.gain.cancelScheduledValues(ctx.currentTime);el._g.gain.value=0}stopEl(el)}}

// la que deja de sonar: con fundido si se puede; una de las silenciadas vuelve al silencio y sigue (para volver a ella al instante)
function leave(prev,s){
  if(!prev||prev===s||!prev.el)return;const pe=prev.el;
  if(pe===prev.m){pe.muted=true;return}
  if(pe._g){ramp(pe._g,0);setTimeout(()=>{if(aud!==prev)stopEl(pe)},FADE*1000+120)}else stopEl(pe);
}

// pausa: se para el sonido pero la emisora se sigue recibiendo, para seguir al instante y casi en directo
function zPause(s){
  const el=s?.el;if(!el||aud!==s)return;s.paused=true;
  if(el===s.m||el===s.plain)el.muted=true;   // un reproductor normal: en silencio, sigue conectado
  else if(el._g&&ctx){ramp(el._g,0);setTimeout(()=>{if(s.paused&&aud===s)stopEl(el)},FADE*1000)}else stopEl(el);   // lectura: se sigue guardando su audio
  ev(`${s.name}: en pausa`);session();paint();
}
function zResume(s){
  const el=s?.el;if(!el||aud!==s)return;s.paused=false;
  if(el===s.m||el===s.plain){el.muted=false;if(el.paused)el.play().catch(()=>{})}
  else{try{const b=el.buffered;if(b.length)el.currentTime=Math.max(b.start(b.length-1),b.end(b.length-1)-3)}catch{}el.play().catch(()=>{});if(el._g&&ctx)ramp(el._g,1)}
  ev(`${s.name}: sigue`);session();paint();
}

/* ---------- pantalla bloqueada, auriculares y coche: mientras está abierto, mandan aquí ---------- */
// hasta que el modo cambia a una banda, lo que se oye es lo que sonaba en Onda: pausa y play van a ella
function session(){
  if(!on||!('mediaSession' in navigator))return;
  const s=aud||mainSel,m=navigator.mediaSession;
  if(s){const t=aud?s.track:api.mainTrack();m.metadata=new MediaMetadata({title:t?.title||s.name,artist:t?.title?(t.artist||s.name):'Zapping',album:s.name,artwork:t?.art?[{src:t.art,sizes:'512x512'}]:[]});
    m.playbackState=aud?(aud.el&&!aud.el.paused&&!aud.paused?'playing':'paused'):api.isPlaying()?'playing':'paused'}
  else m.playbackState=api.isPlaying()?'playing':'paused';
  const set=(a,f)=>{try{m.setActionHandler(a,f)}catch{}};
  set('play',()=>{ev('orden: play');play()});
  set('pause',()=>{ev('orden: pausa');pause()});
  set('nexttrack',()=>{ev('orden: siguiente');step(1)});set('previoustrack',()=>{ev('orden: anterior');step(-1)});
  for(const a of ['seekbackward','seekforward','seekto','stop'])set(a,null);
}
function refreshSession(){
  clearTimeout(sessionTimer);
  sessionTimer=setTimeout(()=>{session();paint()},300);
}
function play(){
  if(!on||cancelTune)return;
  if(aud){if(aud.paused)zResume(aud);else if(aud.el?.paused)aud.el.play().catch(()=>{})}
  else api.mainPlay();
  refreshSession();
}
function pause(){
  if(!on)return;
  cancelTune?.();
  if(aud){if(!aud.paused)zPause(aud)}
  else api.mainPause();
  refreshSession();paint();
}
function step(d){if(!list.length)return;const c=sel||aud||mainSel,i=c?list.indexOf(c):-1;tune(list[((i+d)%list.length+list.length)%list.length])}
// el modo vale como «control remoto» de Onda: si le llega una orden a Onda mientras está abierto, la atiende el modo
function remote(a){ev('orden de Onda: '+a);if(a==='toggle'){const playing=cancelTune||(aud?!aud.paused&&!!aud.el&&!aud.el.paused:api.isPlaying());playing?pause():play()}else step(a==='next'?1:-1)}

/* ---------- pantalla ---------- */
function initials(n){return String(n||'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()}
// las bandas se construyen una vez; luego sólo se cambia lo que cambia (rehacerlas recargaba las carátulas: parpadeaban)
function build(){
  $('#zList').innerHTML=list.map((s,i)=>`<button class="zb" data-i="${i}" style="--zh:${s.hue}"><i class="zArt"></i><span class="zT"><b>${esc(s.name)}</b><small></small></span><em class="zSt" aria-hidden="true"></em></button>`).join('');
  list.forEach((s,i)=>{const b=$(`#zList .zb[data-i="${i}"]`);s.dom={b,art:b.querySelector('.zArt'),song:b.querySelector('small'),st:b.querySelector('.zSt')}});
}
function set(el,k,v){if(el[k]!==v)el[k]=v}
function paint(){
  if(!on)return;
  if(!list[0]?.dom)build();
  for(const s of list){
    const d=s.dom,t=!aud&&mainSel===s?api.mainTrack():s.track,song=s.ad&&!t?'Publicidad':t?[t.title,t.artist].filter(Boolean).join(' · '):'';
    const st=s.fail?'no responde':sel===s&&s.tuning?'sintonizando…':aud===s&&s.ms!=null?`${s.mode==='normal'?'normal':'al instante'} · ${s.ms} ms`:{instant:`al instante · ${Math.round(ahead(s))} s`,muted:`al instante · en silencio${s.mPauses?' · '+s.mPauses+' paradas':''}`,normal:'normal',cut:'cortada',wait:'conectando…'}[s.mode]||'';
    const paused=aud?aud===s&&s.paused:mainSel===s&&!api.isPlaying();
    set(d.b,'className',`zb${sel===s?' cur':''}${s.tuning?' tun':''}${paused?' paused':''}${s.fail?' fail':''}`);
    set(d.song,'textContent',(s.fail?'No responde · ':paused?'En pausa · ':'')+(song||'Sin datos de la canción'));
    set(d.st,'title',st);set(d.st,'className',`zSt ${s.mode}`);   // un punto: verde, lista al instante; gris, conexión normal
    const src=t?.art||s.logo||'';
    if(d.art._src!==src){d.art._src=src;
      if(src){const im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.onerror=()=>{if(d.art._src===src)d.art.replaceChildren(Object.assign(document.createElement('span'),{textContent:initials(s.name)}))};im.src=src;d.art.replaceChildren(im)}
      else d.art.replaceChildren(Object.assign(document.createElement('span'),{textContent:initials(s.name)}));
    }
  }
  const ins=list.filter(s=>s.mode==='instant'||s.mode==='muted').length,med=(()=>{const v=times.slice(-9).map(x=>x.ms).sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]+' ms':'—'})();
  set($('#zInfo'),'textContent',lite?'':`${ins} de ${list.length} al instante · ${(bytes/1e6).toFixed(1)} MB · cambio ${med}`);
}
function report(){
  const mins=((Date.now()-t0)/60000).toFixed(1);
  return [`Zapping · ${navigator.userAgent.match(/OS [\d_]+/)?.[0]?.replace(/_/g,'.')||navigator.platform} · ${MS===window.ManagedMediaSource?'ManagedMediaSource':MS?'MediaSource':'sin MediaSource'} · ${mins} min · ${(bytes/1e6).toFixed(1)} MB`,
    ...list.map(s=>`${s.name}: ${{instant:'al instante (lectura'+(s.recalled?', recordado':'')+')',muted:'al instante (en silencio'+(s.why?', '+s.why:'')+')',normal:'normal',cut:'cortada',wait:'sin empezar'}[s.mode]||s.mode}${s.mPauses?` · el iPhone la paró ${s.mPauses} veces`:''}${s.track?' · con canción':s.ad?' · publicidad':' · sin canción'}${s.mode==='instant'?` · ${Math.round(ahead(s))} s guardados · ${Math.round((s.bytes||0)*8/1000/Math.max(1,(Date.now()-t0)/1000))} kbps`:''}${s.cuts?` · ${s.cuts} reconexiones (cada ${Math.round((s.life||0)/s.cuts/1000)} s)`:''}`),
    'Cambios: '+times.map(x=>`${x.n} ${x.ms} ms (${{instant:'lectura',muted:'en silencio'}[x.m]||'normal'})`).join(' · '),
    'Mezclador: '+(ctx?ctx.state:'sin usar'),
    'Registro:',...evs.slice(-40)].join('\n');
}

function show(){
  if(on)return;
  const st=api.stations();
  if(!st.length){api.msg('Marca emisoras como favoritas para usar este modo.');return}
  on=true;lite=false;bytes=0;sentBytes=0;meterAt=Date.now();times=[];evs=[];t0=Date.now();sel=aud=mainSel=null;tuneTok++;ev('abierto');
  const cur=api.cur();
  list=st.map(x=>({name:x.name,url:x.url,logo:x.favicon||x.art||'',hue:api.hue(x.name),mode:'wait',station:x}));
  sel=mainSel=list.find(s=>cur&&s.station.id===cur.id&&api.isPlaying())||null;
  api.hold();session();   // Onda deja de atender por su cuenta (anuncios, programación, órdenes): ahora manda el modo
  $('#zap').hidden=false;document.documentElement.classList.add('zapOn');paint();
  clearInterval(show.iv);show.iv=setInterval(()=>{meter();paint()},1000);document.addEventListener('visibilitychange',vis);
  // recibir las emisoras por adelantado gasta datos: se avisa siempre, salvo si el teléfono dice que hay wifi (Safari en iPhone no lo dice)
  const net=navigator.connection?.type;
  // lo que suena en cada una se empieza a consultar al responder al aviso (algunas emisoras sólo lo dicen dentro de su audio)
  if(net==='wifi'||net==='ethernet')full();else $('#zAsk').hidden=false;
}
function vis(){
  if(document.hidden){ev('pantalla bloqueada o en segundo plano');return}
  ev('de vuelta: '+list.map(s=>{const el=s===aud?s.el:(s.m||s.a);return `${s.name} ${!el?'—':alive(el)?'avanza':el.paused?'parada':'colgada'}`}).join(' · '));
  if(!on)return;
  for(const s of list)try{s.stopMeta?.now?.()}catch{}   // la canción de cada una: preguntar ya
  // lo que se quedó parado o colgado se vuelve a conectar: las silenciadas, en silencio; la elegida, sonando
  setTimeout(()=>{if(!on||document.hidden)return;for(const s of list){
    if(s.m&&!alive(s.m))reconnectMuted(s,aud===s&&s.el===s.m&&!s.paused);
    else if(s===aud&&!s.paused&&s.el&&s.el===s.a&&!alive(s.a)){try{const b=s.a.buffered;if(b.length)s.a.currentTime=Math.max(b.start(b.length-1),b.end(b.length-1)-3)}catch{}s.a.play().then(()=>ev(`${s.name}: retomada al volver`),e=>ev(`${s.name}: no se retomó (${e.name})`))}
  }},1200);
}
function full(){lite=false;$('#zAsk').hidden=true;if(!on)return;watchAll();for(const s of list)receive(s)}
function onlyCur(){lite=true;ev('solo la que suena');$('#zAsk').hidden=true;for(const s of list)s.mode='normal';watchAll();paint()}
// lo gastado, al contador del mes: lo recibido aquí se mide; lo de los reproductores normales se estima por la calidad de cada emisora
function meter(){
  const now=Date.now(),dt=Math.min(120,(now-meterAt)/1000);meterAt=now;
  const obs=bytes-sentBytes;sentBytes=bytes;let est=0;
  for(const s of list)for(const el of [s.m,s.plain])if(el&&!el.paused&&el.src)est+=(+s.station.bitrate||128)*125*dt;
  const sec=aud?.el&&!aud.el.paused&&!aud.paused&&!aud.el.muted?dt:0;
  if(obs>0||est>0||sec>0)window.dispatchEvent(new CustomEvent('onda-audio',{detail:{obs,est,sec}}));
}
function drop(el){if(!el)return;el._ours=true;el.pause();try{if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src)}catch{}el.removeAttribute('src');try{el.load()}catch{}}
function close(all){
  if(!on)return;
  for(const l of report().split('\n').slice(0,list.length+3))api?.log?.(l);   // el resumen, al registro de uso
  cancelTune?.();clearTimeout(sessionTimer);
  meter();on=false;clearInterval(show.iv);document.removeEventListener('visibilitychange',vis);tuneTok++;
  const s0=aud,keepEl=all!==true&&s0?.el&&!s0.el.paused&&!s0.paused?s0.el:null,keep=keepEl?s0.station:null;   // en pausa: Onda no se queda con nada sonando
  // todo se para, salvo lo que suena: Onda se queda con ese mismo reproductor (sin conexión nueva: ni salto, ni espera)
  for(const s of list){
    if(s===s0&&keepEl&&keepEl===s.a)s.keep=true;else s.ctrl?.abort();
    try{s.stopMeta?.()}catch{}
    for(const el of [s.a,s.plain,s.m])if(el&&el!==keepEl)drop(el);
  }
  list=[];$('#zAsk').hidden=true;$('#zap').hidden=true;document.documentElement.classList.remove('zapOn');
  api.release(!!keep);
  if(keep){
    handEl=keepEl;keepEl._url=s0.url;
    // cuando Onda lo suelte (otra emisora, reconexión…), el zapping deja de alimentarlo
    keepEl._feedStop=()=>{if(handEl===keepEl)handEl=null;if(s0.keep){s0.keep=false;s0.ctrl?.abort();s0.a=null;try{URL.revokeObjectURL(keepEl.src)}catch{}}};
    api.adopt(keep,keepEl,s0.track,s0.next);
    api.log?.(`Onda sigue con el reproductor del zapping (${s0.keep?'lectura':'normal'})`);
  }
  sel=aud=mainSel=null;
}

window.OndaZap={
  init(a){
    api=a;
    const box=document.createElement('div');box.id='zap';box.className='zap';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Zapping');
    box.innerHTML=`<div class="zTop"><b>Zapping</b><span id="zInfo"></span><button id="zX">Salir</button></div><div class="zList" id="zList"></div>
      <div class="zAsk" id="zAsk" hidden role="alertdialog" aria-labelledby="zAskT"><div><h2 id="zAskT">¿Estás con wifi?</h2>
      <p>Para que el cambio de emisora sea instantáneo, Onda recibe a la vez todas las emisoras que lo permiten. Sin wifi puede gastar muchos datos: unos 57 MB por hora por cada emisora.</p>
      <button class="zGo" id="zFull">Seguir</button><button id="zLite">Solo la que suena</button><small>«Solo la que suena»: se ven las canciones de todas, pero cada cambio tarda lo normal.</small></div></div>`;
    document.body.append(box);
    $('#zX').addEventListener('click',close);
    $('#zFull').addEventListener('click',full);$('#zLite').addEventListener('click',onlyCur);
    $('#zList').addEventListener('click',e=>{const b=e.target.closest('.zb');if(b)tune(list[+b.dataset.i])});
  },
  show,close,remote,
  active:()=>on,
};
})();
