// Onda · programación: «Mi emisora» y «Onda Viaje» sobre un mismo motor de bloques.
// Especificación: docs/programacion.md
(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const st={get(k,d){try{const v=localStorage.getItem('onda.'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('onda.'+k,JSON.stringify(v))}catch{}}};
const DAYN=['D','L','M','X','J','V','S'],DAYORD=[1,2,3,4,5,6,0];
const STYLES=[['news','Noticias'],['pop','Pop'],['rock','Rock'],['jazz','Jazz'],['classical','Clásica'],['chillout','Chill'],['80s','Años 80'],['latin','Latina'],['electronic','Electrónica'],['flamenco','Flamenco']];
const HUES=[212,350,28,140,268,190,45,320];
let app=null,S=null;

/* ---------- datos ----------
   emisora: {name,hue,logo,franjas:[{label,days:[1..5],from:'06:00',to:'14:00',blocks:[bloque]}]}
   bloque:  {t:'radio',station,min} | {t:'style',tag,min} | {t:'music',n,shuffle} | {t:'podcast',pid}
            con at: null (encadenado) | {m:'once',t:'09:00:00'} | {m:'hourly',t:'00:00'} (minuto:segundo de cada hora) */
let em=st.get('emisora',null);
let run=st.get('progrun',null);   // {on,kind,fr,i,paused,skipped,waitFor,endsAt,frozen,songs,songI,cursor,fired} (+ en un viaje: arrived,pauseAt,mb,lastT,lastSt)
/* viaje en marcha: {name,hue,cfg,blocks,start,arrive}; sus bloques: los de siempre más {t:'music',songs:[ids]}, {t:'ep',ep,len}
   y la hora fija {at:{m:'abs',ts}} */
let trip=st.get('viaje',null);
const saveEm=()=>st.set('emisora',em);
const saveRun=()=>st.set('progrun',run);
const saveTrip=()=>st.set('viaje',trip);
const isTrip=()=>run?.kind==='viaje'&&!!trip;
const P=()=>isTrip()?trip:em;       // el programa que suena: tu emisora o el viaje
const blocks=()=>isTrip()?trip.blocks:em?.franjas?.[run?.fr??0]?.blocks||[];

// horas de franja «HH:MM» y horas exactas «HH:MM:SS» → segundos del día; el minuto de cada hora «MM:SS» → segundos
const secs=t=>{const p=String(t||'0').split(':').map(Number);return (p[0]||0)*3600+(p[1]||0)*60+(p[2]||0)};
const mmss=t=>{const p=String(t||'0').split(':').map(Number);return (p[0]||0)*60+(p[1]||0)};
const hhmm=t=>{const s=secs(t);return `${Math.floor(s/3600)}:${String(Math.floor(s%3600/60)).padStart(2,'0')}`+(s%60?`:${String(s%60).padStart(2,'0')}`:'')};
const styleName=tag=>STYLES.find(x=>x[0]===tag)?.[1]||tag;
function label(b){
  if(!b)return '';
  if(b.t==='radio')return b.station?.name||'Radio';
  if(b.t==='style')return 'Radio '+styleName(b.tag).toLowerCase();
  if(b.t==='music'){const n=b.songs?b.songs.length:b.n;return `Mi música · ${n} canci${n===1?'ón':'ones'}`}
  if(b.t==='podcast')return 'Podcast pendiente';
  if(b.t==='ep')return b.ep?.pname||b.ep?.name||'Podcast';
  return '';
}
const atText=a=>!a?'':a.m==='hourly'?`cada hora, minuto ${a.t}`:`a las ${hhmm(a.t)}`;
const icon=t=>({radio:'📻',style:'📡',music:'🎵',podcast:'🎙',ep:'🎙'}[t]||'•');

/* ---------- franja según el día y la hora ---------- */
function franjaFor(d=new Date()){
  const fr=em?.franjas||[],day=d.getDay(),now=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
  let i=fr.findIndex(f=>f.days.includes(day)&&now>=secs(f.from)&&now<(secs(f.to)||86400));
  if(i<0)i=fr.findIndex(f=>f.days.includes(day));
  return i<0?0:i;
}
/* próximo bloque a hora fija de la franja en marcha */
function nextEvent(){
  if(isTrip()){let best=null;trip.blocks.forEach((b,i)=>{if(b.at?.m==='abs'&&b.at.ts>=Date.now()-60000&&(!best||b.at.ts<best.at))best={i,at:b.at.ts}});return best}
  const f=em?.franjas?.[run.fr];if(!f)return null;
  const now=new Date(),base=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  let best=null;
  f.blocks.forEach((b,i)=>{
    if(!b.at)return;
    const cands=[];
    if(b.at.m==='once'){const s=secs(b.at.t);cands.push(base+s*1000,base+86400e3+s*1000)}
    else{const s=mmss(b.at.t),h0=now.getHours();for(let h=h0-1;h<=h0+1;h++)cands.push(base+h*3600e3+s*1000)}
    for(const at of cands){
      if(at<Date.now()-60000)continue;
      const d=new Date(at),tod=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
      if(!f.days.includes(d.getDay())||tod<secs(f.from)||tod>=(secs(f.to)||86400))continue;
      if(!best||at<best.at)best={i,at};
    }
  });
  return best;
}

/* ---------- reproducir bloques ---------- */
const tagFor=b=>({name:P().name,label:label(b),logo:P().logo||'',hue:P().hue});
let playRequest=0;
async function play(i,{at}={}){
  const request=++playRequest,owner=run;
  const list=blocks(),b=list[i];if(!b)return;
  // lo preparado: si el episodio no llegó a descargarse a tiempo, suena por internet y la descarga se cancela (no se paga dos veces)
  if(pre?.id&&app.dlState(pre.id)!=='ok')app.cancelPre(pre.id);
  else if(pre?.id&&isTrip()){run.mb=(run.mb||0)+(app.dlSize?.(pre.id)||0)/1e6}   // lo descargado por adelantado cuenta en los datos del viaje
  pre=null;const ready=preSt?.j===i&&preSt.tag===b.tag?preSt.st:null;preSt=null;
  Object.assign(run,{i,sleeping:false,endsAt:null,frozen:null,waitFor:null,paused:false,bAt:Date.now()});if(run.skipped===i)run.skipped=null;saveRun();
  const tag=tagFor(b),dur=b.min*60e3,from=at||Date.now();
  if(isTrip()&&b.t==='radio'&&!b._over&&!overData(b)){app.msg('Llegas al límite de datos del viaje: pongo tu música en lugar de la radio.');trip.blocks[i]=b2music(b);saveTrip();return play(i,{at})}
  if(b.t==='radio'||b.t==='style'){
    const station=b.t==='radio'?b.station:ready||await app.stationByTag(b.tag);
    if(request!==playRequest||owner!==run||!run.on||run.paused)return;
    if(!station)return skip(`No he encontrado una emisora de ${styleName(b.tag).toLowerCase()}. Sigo con lo siguiente.`);
    run.endsAt=from+dur;if(isTrip())run.lastSt=station;saveRun();
    const c=app.cur();
    skipN=0;
    if(c&&c.kind!=='pod'&&c.kind!=='file'&&c.id===station.id&&app.isPlaying()){c._prog=tag;app.refresh(c)}   // ya suena: no se corta
    else app.play({...station,kind:'radio',_prog:tag});
  }else if(b.t==='music'&&b.songs){
    run.songs=b.songs.slice();run.songI=0;saveRun();playSong();
  }else if(b.t==='ep'){
    const done=e=>!app.pendingList().some(x=>x.ep.id===e.id);
    if(!b.ep?.url||done(b.ep))return skip('Ese episodio ya está escuchado. Sigo con lo siguiente.');
    if(!app.online()&&app.dlState(b.ep.id)!=='ok')return skip('Sin conexión y sin descargar: me salto «'+b.ep.name+'».');
    skipN=0;app.play({...b.ep,_prog:tag},app.resumeAt(b.ep));
  }else if(b.t==='music'){
    const files=app.files();
    if(!files.length)return skip('Mi música: aún no hay canciones en Archivos. Sigo con lo siguiente.');
    const n=Math.min(b.n,files.length);let pick;
    if(b.shuffle){pick=[...files].sort(()=>Math.random()-.5).slice(0,n)}
    else{const c0=run.cursor||0;pick=Array.from({length:n},(_,k)=>files[(c0+k)%files.length]);run.cursor=(c0+n)%files.length}
    run.songs=pick.map(f=>f.id);run.songI=0;saveRun();playSong();
  }else if(b.t==='podcast'){
    const ep=app.pending(b.pid);
    if(!ep)return skip('No hay episodios pendientes. Sigo con lo siguiente.');
    skipN=0;app.play({...ep,_prog:tag},app.resumeAt(ep));
  }
  paint();
}
// lo que no puede sonar se salta; si se da la vuelta entera a la programación sin que suene nada, se para y se avisa
let skipN=0;
function skip(text){
  if(++skipN>=blocks().length){
    skipN=0;run.endsAt=null;run.paused=true;run.waitFor=null;saveRun();paint();
    (app.msgActs||app.msg)('No hay nada que pueda sonar ahora en esta programación.');return}
  app.msg(text);return next();
}
function playSong(){
  const f=app.files().find(x=>x.id===run.songs[run.songI]);
  if(!f){run.songI++;return run.songI<run.songs.length?playSong():skip('Esas canciones ya no están en Archivos. Sigo con lo siguiente.')}
  skipN=0;app.play({...f,_prog:tagFor(blocks()[run.i])});
}
// el siguiente bloque encadenado (los de hora fija esperan a su hora)
function chainFrom(i,d){
  const list=blocks(),n=list.length;
  if(isTrip()){for(let j=i+d;j>=0&&j<n;j+=d)if(!list[j].at)return j;return -1}   // un viaje no vuelve a empezar
  for(let k=1;k<=n;k++){const j=((i+d*k)%n+n)%n;if(!list[j].at)return j}
  return -1;
}
function next(){
  if(isTrip()){
    if(run.arrived)return endTrip(true);
    const j=chainFrom(run.i??-1,1);if(j>=0)return play(j);
    const left=trip.arrive-Date.now();                       // el plan se ha quedado corto: se rellena hasta la llegada
    if(left>90e3){const add=fillBlocks(trip.cfg,left/1000);if(add.length){trip.blocks.push(...add);saveTrip();return play(trip.blocks.length-add.length)}}
    return endTrip(true);
  }
  const j=chainFrom(run.i??-1,1);if(j>=0)play(j);else{run.endsAt=null;saveRun();paint()}}

/* ---------- aviso de cambio programado ---------- */
let prompt=null,bctx=null;
function unlockBeep(){
  try{if(!bctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;bctx=new AC()}if(bctx.state!=='running')bctx.resume()}catch{}
}
// «tin-ton»: dos tonos suaves y graves, con entrada y salida suaves
function tinton(){
  if(!bctx)return;
  try{const t=bctx.currentTime+.02;
    [[659.25,0],[523.25,.24]].forEach(([f,d])=>{const o=bctx.createOscillator(),g=bctx.createGain();o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(.16,t+d+.04);g.gain.exponentialRampToValueAtTime(.001,t+d+.42);
      o.connect(g);g.connect(bctx.destination);o.start(t+d);o.stop(t+d+.45)})}catch{}
}
function openPrompt(ev,key){
  const b=blocks()[ev.i];
  prompt={key,ev,shown:Date.now(),beeps:0,choice:null};
  const d=new Date(ev.at),hora=`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`+(d.getSeconds()?`:${String(d.getSeconds()).padStart(2,'0')}`:'');
  prompt.text=`${hora} · ${label(b)}`;
  const box=$('#pAlert');
  box.innerHTML=`<div class="paCard" role="alertdialog" aria-labelledby="paT">
    <p class="paK">${esc(P().name)}</p><h2 id="paT">Son las ${esc(hora)}<br><span>Toca: ${esc(label(b))}</span></h2>
    <button class="paGo" data-pa="change"><span>Cambiar</span><b id="paN">10</b></button>
    <button class="paAlt" data-pa="keep">Seguir con lo que suena</button>
    ${app.curFinite()?'<button class="paAlt" data-pa="after">Al terminar lo que suena</button>':''}</div>`;
  box.hidden=false;box.classList.toggle('car',app.carOn());
  tinton();prompt.beeps=1;app.duck(true);
  // reloj, pantalla de bloqueo y coche: ⏭ cambiar · ⏮ seguir
  if('mediaSession' in navigator){
    const ms=navigator.mediaSession;prompt.meta=ms.metadata;
    try{ms.metadata=new MediaMetadata({title:`${prompt.text} — ⏭ Cambiar · ⏮ Seguir`,artist:P().name,album:'Onda',artwork:prompt.meta?.artwork||[]})}catch{}
    try{ms.setActionHandler('nexttrack',()=>choose('change'));ms.setActionHandler('previoustrack',()=>choose('keep'))}catch{}
  }
  paintPrompt();
}
function closePrompt(){
  $('#pAlert').hidden=true;$('#pAlert').innerHTML='';app.duck(false);
  if('mediaSession' in navigator&&prompt?.meta!==undefined){try{navigator.mediaSession.metadata=prompt.meta}catch{}}
  app.msRestore();
}
function paintPrompt(){if(!prompt)return;const n=Math.max(0,Math.ceil((prompt.ev.at-Date.now())/1000));const el=$('#paN');if(el)el.textContent=n}
function choose(c){
  if(!prompt)return;
  const ev=prompt.ev;
  if(c==='change'){prompt.choice='change';$('#pAlert').hidden=true;app.duck(false);if(Date.now()>=ev.at)resolve();return}
  closePrompt();prompt=null;
  if(c==='keep'){run.paused=true;run.skipped=ev.i;notice()}
  else{run.waitFor=ev.i;app.msg(`Al terminar lo que suena, pondré ${label(blocks()[ev.i])}.`)}
  saveRun();paint();
}
function resolve(){
  const ev=prompt.ev;closePrompt();prompt=null;
  play(ev.i,{at:ev.at});
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pa]');if(b)choose(b.dataset.pa)});

/* ---------- el reloj del motor: lo llaman el reproductor (varias veces por segundo mientras suena) y un intervalo ---------- */
/* ---------- preparar lo siguiente ----------
   Un episodio sin descargar tarda en arrancar: se descarga (en silencio) un minuto antes del cambio. La radio por estilo se
   elige 15 s antes (la búsqueda en el catálogo es parte de la espera). El audio de una emisora no se precarga: sonaría
   retrasado respecto al directo. */
let pre=null,preSt=null;
const PRE_EP=60e3,PRE_ST=15e3;
function leftMs(now){
  const b=blocks()[run.i];if(!b)return null;
  if(b.t==='radio'||b.t==='style')return run.endsAt&&run.frozen==null?run.endsAt-now:null;
  if(!app.cur()?._prog)return null;
  if(b.t==='music'&&run.songs&&run.songI<run.songs.length-1)return null;   // aún quedan canciones del bloque
  const r=app.remain();return r==null?null:r*1000;
}
function prep(now){
  if(run.paused||run.waitFor!=null||prompt||!app.isPlaying())return;
  const list=blocks(),cands=[];
  const j=chainFrom(run.i??-1,1);if(j>=0&&j!==run.i){const l=leftMs(now);if(l!=null)cands.push([j,l])}
  const ev=nextEvent();if(ev&&ev.i!==run.i)cands.push([ev.i,ev.at-now]);
  for(const [k,left] of cands){
    const b=list[k];if(!b||left<0)continue;
    if((b.t==='ep'||b.t==='podcast')&&left<=PRE_EP&&pre?.j!==k){
      const ep=b.t==='ep'?b.ep:app.pending(b.pid);
      pre={j:k,id:ep&&app.dlState(ep.id)!=='ok'&&app.prefetch(ep)?ep.id:null};
    }
    if(b.t==='style'&&left<=PRE_ST&&preSt?.j!==k){const o=preSt={j:k,tag:b.tag,st:null};app.stationByTag(b.tag).then(st=>{if(preSt===o)o.st=st})}
  }
}
function tick(){
  if(!run?.on||run.sleeping||!P())return;
  const now=Date.now(),playing=app.isPlaying();
  try{prep(now)}catch{}
  if(isTrip()&&tripTick(now,playing))return;
  // si el usuario pausa, el tiempo de un bloque de radio no corre
  if(run.endsAt){
    if(!playing){if(run.frozen==null){run.frozen=Math.max(0,run.endsAt-now);saveRun()}}
    else if(run.frozen!=null){run.endsAt=now+run.frozen;run.frozen=null;saveRun()}
  }
  if(prompt){
    paintPrompt();
    if(!prompt.choice&&prompt.beeps<2&&now-prompt.shown>=5000){prompt.beeps=2;tinton()}
    if(now>=prompt.ev.at)resolve();
    return;
  }
  const ev=nextEvent();
  if(ev){
    const key=ev.i+'@'+ev.at,dt=ev.at-now;
    if(!run.fired?.[key]&&dt<=10000){
      run.fired={...(run.fired||{}),[key]:1};const ks=Object.keys(run.fired);if(ks.length>40)delete run.fired[ks[0]];saveRun();
      if(!playing){run.skipped=ev.i;run.paused=true;saveRun();paint();return}           // nada sonando: queda para «Volver»
      const b=blocks()[ev.i],c=app.cur();
      if((b.t==='radio'&&c?.id===b.station?.id)||run.i===ev.i&&!run.paused){if(dt<=0)play(ev.i,{at:ev.at});else{const owner=run;setTimeout(()=>{if(run===owner&&run.on&&!run.paused&&app.isPlaying())play(ev.i,{at:ev.at})},dt)}return}
      if(dt<-2000){play(ev.i,{at:ev.at});return}   // aviso tardío (la app estaba parada): la opción por defecto
      openPrompt(ev,key);return;                     // con la pantalla bloqueada no se ve la tarjeta, pero sí el título y ⏭ ⏮ del reproductor
    }
  }
  if(playing&&!run.paused&&run.waitFor==null&&run.endsAt&&run.frozen==null&&now>=run.endsAt)next();
}
setInterval(()=>{if(document.visibilityState==='visible')tick()},400);

/* ---------- lo que se ve: ficha en Mi Onda, etiqueta junto al estado y ficha del modo coche ---------- */
function logoHtml(size,p=P()){
  if(!p)return '';
  if(p===trip)return tripLogo(size,p.hue);
  return p.logo?`<i class="plogo" style="width:${size}px;height:${size}px"><img src="${esc(p.logo)}" alt=""></i>`
    :`<i class="plogo" style="width:${size}px;height:${size}px;background:linear-gradient(140deg,hsl(${p.hue} 70% 58%),hsl(${(p.hue+40)%360} 65% 42%))">${esc((p.name||'?').trim().slice(0,1).toUpperCase())}</i>`;
}
let noticeTimer;
function notice(){
  const el=$('#returnNotice');
  el.querySelector('span').textContent=isTrip()?'Viaje en pausa':'Mi emisora en pausa';
  el.hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.hidden=true,8000);
}
function paint(){
  if(!run?.on||!run.paused)$('#returnNotice').hidden=true;
  const card=$('#progCard');
  if(card){
    const emOn=run?.on&&!isTrip();
    const ev=emOn&&em?nextEvent():null;
    const upcoming=ev&&ev.at>Date.now()?'<span>Próximo horario · '+clock(ev.at)+' · '+esc(label(blocks()[ev.i]))+'</span>':'';
    card.innerHTML=(em?`<div class="pcard">${logoHtml(52,em)}<div><b>${esc(em.name)}</b><span>${emOn?(run.paused?'En pausa':'Sonando · '+esc(label(blocks()[run.i]))):'Tu emisora: radio, podcasts y tu música'}</span>${upcoming}</div>
      <div class="pbtns"><button class="pill on" data-prog="play">${emOn&&!run.paused?'▶ Sonando':emOn?'Reanudar':'▶ Escuchar'}</button><button class="pill" data-prog="edit">Editar</button>${emOn?'<button class="pill" data-prog="stop">Detener</button>':''}</div></div>`
      :`<div class="pcard nuevo"><i class="plogo" style="width:52px;height:52px;background:linear-gradient(140deg,var(--c1),var(--c2))"><svg aria-hidden="true" viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg></i><div><b>Crea tu emisora</b><span>Mezcla radio, podcasts y tu música a tu gusto</span></div><div class="pbtns"><button class="pill on" data-prog="edit">Crear mi emisora</button></div></div>`)+tripCard();
  }
  paintTripBar();
  const chip=$('#pChip');
  if(chip){
    if(!P()||!run?.on||run.paused||isTrip()){chip.hidden=true}
    else{
      chip.hidden=false;
      chip.className='pchip';
      chip.innerHTML=logoHtml(22);
      chip.setAttribute('aria-label','Ver Mi emisora · '+P().name);
    }
  }
  app?.paintCar();
}
function volver(){
  if(!run?.on)return;
  unlockBeep();
  if(run.skipped!=null){const i=run.skipped;run.skipped=null;play(i)}else play(run.i??chainFrom(-1,1));
}
function start(){
  if(!em?.franjas?.length)return;
  unlockBeep();
  trip=null;saveTrip();
  run={on:true,kind:'em',fr:franjaFor(),i:null,paused:false,skipped:null,waitFor:null,endsAt:null,frozen:null,songs:[],songI:0,cursor:run?.cursor||0,fired:{}};
  saveRun();
  const j=chainFrom(-1,1);
  if(j<0){app.msg('Esta franja sólo tiene bloques a hora fija: sonará cuando llegue su hora.');paint();return}
  play(j);
}
function stopProg(quiet){if(pre?.id&&app.dlState(pre.id)!=='ok')app.cancelPre(pre.id);pre=preSt=null;const was=isTrip();run={on:false,cursor:run?.cursor||0};saveRun();if(was){trip=null;saveTrip()}if(prompt){closePrompt();prompt=null}paint();if(!quiet)app.msg(was?'Viaje terminado. Lo que suena sigue sonando.':'Programación dejada. Lo que suena sigue sonando.')}

/* ---------- plantillas ---------- */
function newsStation(){return app.favStations().find(s=>/news|noticias|informa/i.test((s.tags||'')+' '+s.name))||null}
function templates(){
  const news=newsStation(),nb=news?{t:'radio',station:news,min:5}:{t:'style',tag:'news',min:5};
  return {
    name:'Mi emisora',hue:HUES[0],logo:'',
    franjas:[
      {label:'Mañanas',days:[1,2,3,4,5],from:'06:00',to:'14:00',blocks:[
        {...nb,at:{m:'hourly',t:'00:00'}},{t:'podcast',pid:null,at:null},{t:'music',n:3,shuffle:true,at:null},{t:'style',tag:'pop',min:20,at:null}]},
      {label:'Tardes',days:[1,2,3,4,5],from:'14:00',to:'24:00',blocks:[
        {t:'style',tag:'pop',min:30,at:null},{t:'music',n:4,shuffle:true,at:null},{t:'podcast',pid:null,at:null}]},
      {label:'Fin de semana',days:[6,0],from:'00:00',to:'24:00',blocks:[
        {t:'style',tag:'chillout',min:30,at:null},{t:'podcast',pid:null,at:null},{t:'music',n:5,shuffle:true,at:null}]},
    ],
  };
}

/* ---------- editor ---------- */
let edFr=0,edBlock=-1,delArm=false;
function openEditor(){if(!em){em=templates();saveEm()}edFr=Math.min(edFr,em.franjas.length-1);edBlock=-1;renderEditor();$('#progSheet').hidden=false}
function closeEditor(){$('#progSheet').hidden=true;paint()}
function blockForm(b,i){
  const stations=app.favStations(),subs=app.subs();
  const atM=b.at?.m||'none';
  let f='';
  if(b.t==='radio')f+=`<label>Emisora<select data-f="station">${stations.map(s=>`<option value="${esc(s.id)}" ${s.id===b.station?.id?'selected':''}>${esc(s.name)}</option>`).join('')||'<option value="">Añade emisoras a Favoritas</option>'}</select></label>`;
  if(b.t==='style')f+=`<label>Estilo<select data-f="tag">${STYLES.map(([v,l])=>`<option value="${v}" ${v===b.tag?'selected':''}>${l}</option>`).join('')}</select></label>`;
  if(b.t==='radio'||b.t==='style')f+=`<label>Minutos<input type="number" min="1" max="240" inputmode="numeric" data-f="min" value="${b.min}"></label>`;
  if(b.t==='music')f+=`<label>Canciones<input type="number" min="1" max="50" inputmode="numeric" data-f="n" value="${b.n}"></label><label class="chk"><input type="checkbox" data-f="shuffle" ${b.shuffle?'checked':''}> Al azar</label>`;
  if(b.t==='podcast')f+=`<label>Podcast<select data-f="pid"><option value="">Cualquiera de los que sigo</option>${subs.map(s=>`<option value="${s.pid}" ${String(s.pid)===String(b.pid)?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>`;
  f+=`<label>Cuándo<select data-f="atm"><option value="none" ${atM==='none'?'selected':''}>Después del bloque anterior</option><option value="once" ${atM==='once'?'selected':''}>A una hora exacta</option><option value="hourly" ${atM==='hourly'?'selected':''}>Cada hora, en un minuto exacto</option></select></label>`;
  if(atM==='once')f+=`<label>Hora (hora:minuto:segundo)<input type="time" step="1" data-f="at" value="${esc(b.at.t.length===5?b.at.t+':00':b.at.t)}"></label>`;
  if(atM==='hourly')f+=`<label>Minuto y segundo de cada hora<input type="text" inputmode="numeric" pattern="[0-5]?[0-9]:[0-5][0-9]" data-f="at" value="${esc(b.at.t)}" placeholder="00:00"></label>`;
  return `<div class="pform" data-i="${i}">${f}<button class="pill" data-pe="done">Hecho</button></div>`;
}
function renderEditor(){
  const fr=em.franjas[edFr];
  const box=$('#progBody');
  box.innerHTML=`
  <section class="pe"><h3>Identidad</h3>
    <div class="pid">${logoHtml(64,em)}<div class="pidf"><input id="peName" value="${esc(em.name)}" maxlength="30" aria-label="Nombre de tu emisora">
      <div class="phues">${HUES.map(h=>`<button data-pe="hue" data-h="${h}" aria-label="Color" class="${em.hue===h?'on':''}" style="background:linear-gradient(140deg,hsl(${h} 70% 58%),hsl(${(h+40)%360} 65% 42%))"></button>`).join('')}</div>
      <div class="plogob"><label class="pill" for="peLogo">${em.logo?'Cambiar logo':'Poner un logo'}</label><input type="file" id="peLogo" accept="image/*" hidden>${em.logo?'<button class="pill" data-pe="nologo">Quitar logo</button>':''}</div></div></div>
  </section>
  <section class="pe"><h3>Franjas</h3>
    <div class="chips">${em.franjas.map((f,i)=>`<button data-pe="fr" data-i="${i}" class="${i===edFr?'on':''}">${esc(f.label)}</button>`).join('')}<button data-pe="addfr">＋ Franja</button></div>
    <div class="pfr"><input id="peFrName" value="${esc(fr.label)}" maxlength="24" aria-label="Nombre de la franja">
      <div class="pdays">${DAYORD.map(d=>`<button data-pe="day" data-d="${d}" class="${fr.days.includes(d)?'on':''}" aria-pressed="${fr.days.includes(d)}">${DAYN[d]}</button>`).join('')}</div>
      <div class="ptimes"><label>Desde<input type="time" id="peFrom" value="${esc(fr.from)}"></label><label>Hasta<input type="time" id="peTo" value="${esc(fr.to==='24:00'?'23:59':fr.to)}"></label></div>
      ${em.franjas.length>1?'<button class="lnk" data-pe="delfr">Quitar esta franja</button>':''}</div>
  </section>
  <section class="pe"><h3>Bloques</h3><ol class="pblocks">${fr.blocks.map((b,i)=>`<li class="${b.at?'fix':''}"><span class="pbi">${icon(b.t)}</span><span class="pbt"><b>${esc(label(b))}</b><small>${b.t==='radio'||b.t==='style'?b.min+' min':b.t==='podcast'?'1 episodio':'tu música'}${b.at?' · '+esc(atText(b.at)):''}</small></span>
      <button class="ib" data-pe="up" data-i="${i}" aria-label="Subir" ${i?'':'disabled'}>↑</button><button class="ib" data-pe="down" data-i="${i}" aria-label="Bajar" ${i<fr.blocks.length-1?'':'disabled'}>↓</button><button class="ib" data-pe="edit" data-i="${i}" aria-label="Editar">✎</button><button class="ib" data-pe="del" data-i="${i}" aria-label="Quitar">✕</button>
      ${edBlock===i?blockForm(b,i):''}</li>`).join('')||'<p class="empty">Añade el primer bloque.</p>'}</ol>
    <div class="padd"><button class="pill" data-pe="add" data-t="radio">＋ Emisora</button><button class="pill" data-pe="add" data-t="style">＋ Radio por estilo</button><button class="pill" data-pe="add" data-t="music">＋ Mi música</button><button class="pill" data-pe="add" data-t="podcast">＋ Podcast</button></div>
  </section>
  <div class="pfoot"><button class="btn" data-pe="play">▶ Escuchar ${esc(em.name)}</button>
    ${run?.on&&!isTrip()?'<button class="pill" data-pe="stop">Dejar la programación</button>':''}
    <button class="lnk" data-pe="delem">${delArm?'¿Seguro? Toca otra vez':'Borrar mi emisora'}</button></div>`;
}
function resizeLogo(file){
  return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();
    im.onload=()=>{const s=256,c=document.createElement('canvas');c.width=c.height=s;const g=c.getContext('2d'),k=Math.max(s/im.width,s/im.height);
      g.drawImage(im,(s-im.width*k)/2,(s-im.height*k)/2,im.width*k,im.height*k);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.85))};
    im.onerror=()=>{URL.revokeObjectURL(u);ko()};im.src=u});
}
function onEditor(e){
  const t=e.target.closest('[data-pe]');if(!t)return;
  const a=t.dataset.pe,fr=em.franjas[edFr],i=+t.dataset.i;
  switch(a){
    case 'hue':em.hue=+t.dataset.h;break;
    case 'nologo':em.logo='';break;
    case 'fr':edFr=i;edBlock=-1;break;
    case 'addfr':em.franjas.push({label:'Nueva franja',days:[1,2,3,4,5,6,0],from:'00:00',to:'24:00',blocks:[]});edFr=em.franjas.length-1;edBlock=-1;break;
    case 'delfr':em.franjas.splice(edFr,1);edFr=0;edBlock=-1;break;
    case 'day':{const d=+t.dataset.d;fr.days=fr.days.includes(d)?fr.days.filter(x=>x!==d):[...fr.days,d];break}
    case 'up':if(i>0)[fr.blocks[i-1],fr.blocks[i]]=[fr.blocks[i],fr.blocks[i-1]];edBlock=-1;break;
    case 'down':if(i<fr.blocks.length-1)[fr.blocks[i+1],fr.blocks[i]]=[fr.blocks[i],fr.blocks[i+1]];edBlock=-1;break;
    case 'edit':edBlock=edBlock===i?-1:i;break;
    case 'done':edBlock=-1;break;
    case 'del':fr.blocks.splice(i,1);edBlock=-1;break;
    case 'add':{const ty=t.dataset.t,st0=app.favStations()[0];
      const b=ty==='radio'?{t:'radio',station:st0||null,min:15,at:null}:ty==='style'?{t:'style',tag:'pop',min:20,at:null}:ty==='music'?{t:'music',n:3,shuffle:true,at:null}:{t:'podcast',pid:null,at:null};
      if(ty==='radio'&&!st0){app.msg('Primero añade emisoras a Favoritas.');return}
      fr.blocks.push(b);edBlock=fr.blocks.length-1;break}
    case 'play':saveEm();closeEditor();start();return;
    case 'stop':stopProg();break;
    case 'delem':if(!delArm){delArm=true;renderEditor();setTimeout(()=>{delArm=false},4000);return}
      delArm=false;if(run?.on&&!isTrip())stopProg();em=null;saveEm();closeEditor();return;
  }
  saveEm();renderEditor();paint();
}
function onEditorChange(e){
  const t=e.target;if(!em)return;const fr=em.franjas[edFr];
  if(t.id==='peName'){em.name=t.value.trim()||'Mi emisora'}
  else if(t.id==='peFrName'){fr.label=t.value.trim()||'Franja'}
  else if(t.id==='peFrom'){fr.from=t.value||'00:00'}
  else if(t.id==='peTo'){fr.to=t.value==='23:59'?'24:00':(t.value||'24:00')}
  else if(t.id==='peLogo'&&t.files[0]){resizeLogo(t.files[0]).then(u=>{em.logo=u;saveEm();renderEditor();paint()}).catch(()=>app.msg('No he podido leer esa imagen.'));return}
  else if(t.dataset.f){
    const b=fr.blocks[+t.closest('.pform').dataset.i],f=t.dataset.f;
    if(f==='station'){const s=app.favStations().find(x=>x.id===t.value);if(s)b.station=s}
    else if(f==='tag')b.tag=t.value;
    else if(f==='min')b.min=Math.max(1,Math.min(240,Math.round(+t.value)||1));
    else if(f==='n')b.n=Math.max(1,Math.min(50,Math.round(+t.value)||1));
    else if(f==='shuffle')b.shuffle=t.checked;
    else if(f==='pid')b.pid=t.value?+t.value:null;
    else if(f==='atm')b.at=t.value==='none'?null:t.value==='once'?{m:'once',t:'09:00:00'}:{m:'hourly',t:'00:00'};
    else if(f==='at'){const v=t.value.trim();if(b.at?.m==='once'&&/^\d{1,2}:\d{2}(:\d{2})?$/.test(v))b.at.t=v.length===5?v+':00':v;else if(b.at?.m==='hourly'&&/^[0-5]?\d:[0-5]\d$/.test(v))b.at.t=v.padStart(5,'0');else return}
    if(['atm','tag','station','pid','shuffle'].includes(f)){saveEm();renderEditor();paint();return}
  }
  saveEm();paint();
}

/* ================= ONDA VIAJE =================
   Onda prepara un plan para la duración del trayecto con el mismo motor: primero las horas fijas, después los episodios
   pendientes (enteros), luego la radio en bloques de unos 30 min y la música rellena cada hueco. Ver docs/programacion.md */
const TRIP_HUE=212,MAXV=5;
const MBmin=kbps=>kbps*60/8/1000;                         // MB por minuto a esos kbps
const KBs=s=>s?.bitrate>0?s.bitrate:128;
const EP_MBMIN=MBmin(128);                                // un episodio sin descargar: unos 128 kbps
const fmtMin=sec=>{const m=Math.max(0,Math.round(sec/60));return m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?' '+String(m%60).padStart(2,'0'):''}`};
const clock=ms=>{const d=new Date(ms);return `${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
const clockS=ms=>{const d=new Date(ms);return clock(ms)+(d.getSeconds()?':'+String(d.getSeconds()).padStart(2,'0'):'')};
const dayAt=(t,t0)=>{const d=new Date(t0);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()+secs(t)*1000};
const fileDur=id=>app.files().find(f=>f.id===id)?.dur||0;
function blen(b){
  if(!b)return 0;
  if(b.t==='radio'||b.t==='style')return b.min*60;
  if(b.t==='music')return b.songs?b.songs.reduce((a,id)=>a+fileDur(id),0):(b.n||0)*210;
  return b.len||0;
}
const bkind=b=>b.at?'fix':b.t==='music'?'mus':b.t==='ep'||b.t==='podcast'?'pod':'rad';
const bmb=b=>b.t==='radio'?blen(b)/60*MBmin(KBs(b.station)):b.t==='ep'&&app.dlState(b.ep.id)!=='ok'?blen(b)/60*EP_MBMIN:0;
const tripLogo=(size,hue=TRIP_HUE)=>`<i class="plogo" style="width:${size}px;height:${size}px;background:linear-gradient(140deg,hsl(${hue} 70% 58%),hsl(${(hue+40)%360} 65% 42%));font-size:${Math.round(size*.46)}px"><svg aria-hidden="true" viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 20 9 4h6l5 16M12 5v4m0 3v3m0 3v4"/></svg></i>`;
const tripName=c=>c.name?.trim()||`Viaje de ${fmtMin(c.dur*60)}`;
let viajes=st.get('viajes',[]);      // hasta 5 viajes guardados; el último usado, primero
let tc=null,tmode='form',tplan=null,tdel=false,askT=0,barT=0,tpoll=0,fixPick=null,fixT=null;
const newCfg=()=>({id:'v'+Date.now().toString(36),name:'',dur:120,mix:{m:40,r:30,p:30},st:app.favStations().slice(0,2),excl:[],when:{},fixed:[],conn:'buena',data:0,whole:true});
// una hora fija puede ser una emisora, un episodio pendiente o tu música (las de versiones anteriores eran siempre emisora)
const fixKind=f=>f.kind||(f.epId?'ep':f.station?'radio':'music');
const fixName=(f,pend)=>{const k=fixKind(f);return k==='radio'?f.station?.name||'Radio':k==='ep'?(pend.find(x=>x.ep.id===f.epId)?.ep.name||f.epName||'Episodio'):'Mi música'};
// lo que hay para el viaje: canciones, emisoras elegidas y episodios pendientes (sin cobertura, sólo lo descargado)
function avail(c){
  const off=c.conn==='none',fixedEps=new Set((c.fixed||[]).filter(f=>fixKind(f)==='ep').map(f=>f.epId));
  return {m:app.files().some(f=>f.dur>0),r:!off&&(c.st||[]).length>0,p:app.pendingList().some(x=>!c.excl.includes(x.ep.id)&&!fixedEps.has(x.ep.id)&&x.left>0&&(!off||x.dl))};
}
// la mezcla sólo entre lo que hay: lo que no hay cuenta 0 y el resto se reparte en proporción
function effMix(c,av=avail(c)){
  const m=av.m?c.mix.m:0,r=av.r?c.mix.r:0,p=av.p?c.mix.p:0,s=m+r+p;
  if(!s){const n=(av.m?1:0)+(av.r?1:0)+(av.p?1:0);return n?{m:av.m?Math.round(100/n):0,r:av.r?Math.round(100/n):0,p:av.p?100-Math.round(100/n)*((av.m?1:0)+(av.r?1:0)):0}:{m:0,r:0,p:0}}
  const M=Math.round(m/s*100),R=Math.round(r/s*100);return {m:M,r:R,p:av.p?100-M-R:0,...(!av.p?{r:100-M}:{})};
}
// la hora libre que se sugiere: el final de la última hora fija o, si no hay, la siguiente hora en punto
function suggestFix(c){
  const pend=app.pendingList();let end=-1;
  for(const f of c.fixed||[]){const len=fixKind(f)==='ep'?(pend.find(x=>x.ep.id===f.epId)?.left||0):f.min*60;end=Math.max(end,secs(f.t)+len)}
  if(end<0){const d=new Date();end=(d.getHours()+1)*3600}
  end=Math.ceil(end/60)*60%86400;
  return `${String(Math.floor(end/3600)).padStart(2,'0')}:${String(Math.floor(end%3600/60)).padStart(2,'0')}:00`;
}
const copy=o=>JSON.parse(JSON.stringify(o));

/* ---------- canciones al azar que suman lo más cerca posible de un tiempo, sin repetir hasta agotar la lista ---------- */
function songPicker(){
  const all=app.files().filter(f=>f.dur>0);let pool=[];
  return target=>{
    if(!all.length||target<45)return [];
    const out=[];let tot=0,guard=0;
    while(tot<target-30&&guard++<500){
      if(!pool.length)pool=[...all].sort(()=>Math.random()-.5);
      const rem=target-tot;let k=pool.findIndex(f=>f.dur<=rem+20&&!out.includes(f.id));
      if(k<0){if(out.length)break;k=pool.reduce((m,f,j)=>f.dur<pool[m].dur?j:m,0)}   // ninguna cabe: la más corta
      const f=pool.splice(k,1)[0];out.push(f.id);tot+=f.dur;
    }
    return out;
  };
}
/* radio y música, alternando según la mezcla, para «sec» segundos (alargar, o rellenar si el plan se queda corto) */
function fillBlocks(c,sec,pick=songPicker(),stI={i:0}){
  const sts=c.conn==='none'?[]:c.st||[],hasM=app.files().some(f=>f.dur>0);
  let r=sts.length?c.mix.r:0,m=hasM?c.mix.m:0;
  if(!r&&!m){if(sts.length)r=1;else if(hasM)m=1;else return []}
  let R=sec*r/(r+m),M=sec-R;
  if(R<300&&M>0){M+=R;R=0}if(M<240&&R>0){R+=M;M=0}
  return merge(interleave([],R,M,sts,pick,stI,null));
}
// dos bloques de música seguidos se juntan en uno
const merge=list=>list.reduce((o,b)=>{const p=o[o.length-1];if(p&&p.t==='music'&&b.t==='music'&&p.songs&&b.songs&&!p.at&&!b.at)p.songs=p.songs.concat(b.songs);else o.push(b);return o},[]);
// trozos de radio (≤30 min) y de música (≤25 min) intercalados con los episodios; si hay «to», el último ajusta el hueco
function interleave(eps,R,M,sts,pick,stI,span){
  const nR=R>0?Math.ceil(R/1800):0,nM=M>0?Math.ceil(M/1500):0;
  const q={m:Array(nM).fill(M/(nM||1)),r:Array(nR).fill(R/(nR||1)),e:eps.slice()};
  const items=[];let last=null;
  while(q.m.length+q.r.length+q.e.length){
    const ord=['m','e','r'].filter(k=>q[k].length).sort((a,b)=>(a===last)-(b===last)||q[b].length-q[a].length);
    const k=ord[0];items.push({k,v:q[k].shift()});last=k;
  }
  const out=[];let t=span?span.from:0;
  items.forEach((x,n)=>{
    const isLast=n===items.length-1,want=span&&isLast?(span.to-t)/1000:x.v;
    if(x.k==='e'){out.push(x.v);t+=x.v.len*1000;return}
    if(want<45)return;
    if(x.k==='r'){if(!sts.length)return;const s=sts[stI.i++%sts.length];out.push({t:'radio',station:s,min:want/60,at:null});t+=want*1000;return}
    const songs=pick(want);if(!songs.length)return;out.push({t:'music',songs,at:null});t+=songs.reduce((a,id)=>a+fileDur(id),0)*1000;
  });
  return out;
}
/* el plan: {blocks,notes,nofit,start,arrive} */
function buildPlan(c,t0=Date.now()){
  const off=c.conn==='none',end=t0+c.dur*60e3,notes=[],pick=songPicker(),stI={i:0};
  const sts=off?[]:c.st||[],hasM=app.files().some(f=>f.dur>0);
  // 1 · las horas fijas (una emisora, un episodio o tu música): nada las pisa
  const fx=[],allPend=app.pendingList(),fixedEps=new Set();
  for(const f of c.fixed||[]){
    let ts=dayAt(f.t,t0);if(ts<t0)ts+=864e5;
    const k=fixKind(f),nm=`${hhmm(f.t)} · ${fixName(f,allPend)}`;
    if(k==='ep')fixedEps.add(f.epId);
    if(ts>=end){notes.push(`${nm}: es después de la llegada.`);continue}
    if(k==='radio'){if(off){notes.push(`${nm}: sin cobertura no hay radio.`);continue}fx.push({t:'radio',station:f.station,min:f.min,at:{m:'abs',ts}})}
    else if(k==='ep'){const x=allPend.find(x=>x.ep.id===f.epId);
      if(!x){notes.push(`${nm}: ya no está pendiente.`);continue}
      if(off&&!x.dl){notes.push(`${nm}: sin cobertura hay que descargarlo antes.`);continue}
      fx.push({t:'ep',ep:x.ep,len:x.left,at:{m:'abs',ts}})}
    else{if(!hasM){notes.push(`${nm}: no hay canciones en Mi música.`);continue}fx.push({t:'music',min:f.min,at:{m:'abs',ts}})}
  }
  fx.sort((a,b)=>a.at.ts-b.at.ts);
  for(let k=0;k<fx.length;k++){const f=fx[k],nx=fx[k+1]?.at.ts??end,room=(nx-f.at.ts)/60e3;
    if(f.t==='ep'){if(f.len/60>room+.5&&c.whole){notes.push(`${clockS(f.at.ts)} · ${f.ep.name}: no cabe entero antes de lo siguiente.`);fx.splice(k--,1)}continue}
    f.min=Math.max(1,Math.min(f.min,room));
    if(f.t==='music'){f.songs=pick(f.min*60);delete f.min}}
  const segs=[];let t=t0;
  for(const f of fx){segs.push({from:t,to:Math.max(t,f.at.ts),eps:[]});segs.push(f);t=f.at.ts+blen(f)*1000}
  segs.push({from:t,to:Math.max(t,end),eps:[]});
  // (cada hora fija ocupa su duración: un episodio, lo que dure; una emisora o tu música, sus minutos)
  const gs=segs.filter(x=>!x.t);gs.forEach(g=>g.free=(g.to-g.from)/1000);
  const F=gs.reduce((a,g)=>a+g.free,0);
  // 2 · los episodios elegidos, enteros (el empezado primero): los de «al empezar» y «al final», en su sitio;
  //     los demás, en el primer hueco donde caben y hasta la parte de podcasts de la mezcla
  const pend=allPend.filter(x=>!c.excl.includes(x.ep.id)&&!fixedEps.has(x.ep.id)&&x.left>0&&(!off||x.dl));
  const mx=effMix(c,{m:hasM,r:sts.length>0,p:pend.length>0}),m=mx.m,r=mx.r,p=mx.p,sum=m+r+p;
  const nofit=[],when=c.when||{};gs.forEach(g=>{g.first=[];g.last=[]});
  let used=0;
  for(const [w,g] of [['start',gs[0]],['end',gs[gs.length-1]]])for(const x of pend.filter(x=>when[x.ep.id]===w)){
    if(!g||(g.free<x.left&&c.whole)){nofit.push(x);continue}
    g[w==='start'?'first':'last'].push({t:'ep',ep:x.ep,len:x.left,at:null});g.free=Math.max(0,g.free-x.left);used+=x.left;
  }
  if(sum){
    const Tp=F*p/sum;
    for(const x of pend.filter(x=>!when[x.ep.id]||when[x.ep.id]==='auto')){
      if(used+x.left>Tp*1.25+300){nofit.push(x);continue}
      let g=gs.find(g=>g.free>=x.left);
      if(!g&&!c.whole&&gs.length)g=gs.reduce((a,b)=>b.free>a.free?b:a);
      if(!g){nofit.push(x);continue}
      g.eps.push({t:'ep',ep:x.ep,len:x.left,at:null});g.free=Math.max(0,g.free-x.left);used+=x.left;
    }
  }
  // 3 · radio y música en lo que queda, respetando la mezcla y los datos
  const F2=gs.reduce((a,g)=>a+g.free,0);
  let R=m+r?F2*r/(m+r):0,M=F2-R;
  if(!r){M=hasM?F2:0;R=0}if(!m){R=sts.length?F2:0;M=0}
  if(c.data>0&&R>0){
    const used=gs.flatMap(g=>g.eps).concat(fx).reduce((a,b)=>a+bmb(b),0);
    const kb=sts.reduce((a,s)=>a+KBs(s),0)/sts.length,allow=Math.max(0,(c.data-used)/MBmin(kb)*60);
    if(R>allow){if(hasM){M+=R-allow;R=allow;notes.push('Para no pasar de tus datos, pongo menos radio y más música.')}else notes.push('Con tanta radio te pasarías de tus datos.')}
  }
  const blocks=[];
  segs.forEach(sg=>{
    if(sg.t){blocks.push(sg);return}
    const sh=F2?sg.free/F2:0,a=sg.first.reduce((s,b)=>s+b.len*1000,0),z=sg.last.reduce((s,b)=>s+b.len*1000,0);
    blocks.push(...sg.first,...interleave(sg.eps,R*sh,M*sh,sts,pick,stI,{from:sg.from+a,to:Math.max(sg.from+a,sg.to-z)}),...sg.last);
  });
  if(!blocks.length)notes.push('No hay nada que poner: añade emisoras a Favoritas, canciones a Mi música o sigue algún podcast.');
  return {blocks:merge(blocks),notes,nofit,start:t0,arrive:end};
}
// la hora prevista de cada bloque, desde «from» y la hora «t0»
function times(list,from,t0){
  const out=[];let t=t0;
  for(let i=from;i<list.length;i++){const b=list[i];if(b.at?.m==='abs')t=b.at.ts;out[i]=t;t+=blen(b)*1000}
  return out;
}

/* ---------- mientras dura ---------- */
function tripTick(now,playing){
  const last=run.lastT||now;run.lastT=now;
  if(playing&&now-last<5000){       // los datos que se van gastando: radio y episodios sin descargar
    const c=app.cur(),k=c?.kind,kb=k==='file'?0:k==='pod'?(app.dlState(c.id)==='ok'?0:128):KBs(c);
    if(kb)run.mb=(run.mb||0)+(now-last)/1000*kb/8/1000;
  }
  // una parada (comer, repostar): al volver a sonar tras 10 min o más, Onda pregunta si alarga el viaje
  if(!playing){if(run.pauseAt==null){run.pauseAt=last;saveRun()}}
  else{const stop=run.pauseAt!=null?now-run.pauseAt:now-last;if(run.pauseAt!=null){run.pauseAt=null;saveRun()}
    if(stop>=10*60e3&&!run.arrived&&!prompt)askExtend(stop)}
  if(!run.arrived&&now>=trip.arrive){run.arrived=true;saveRun();app.msg('Has llegado. Termina lo que suena y sigue la radio.');paint()}
  if(now-(run.savedAt||0)>10000){run.savedAt=now;saveRun()}
  if(now-barT>15000){barT=now;paintTripBar();app.paintCar()}
  return false;
}
function askExtend(p){
  const box=$('#pAlert');if(!box.hidden)return;
  box.innerHTML=`<div class="paCard" role="alertdialog" aria-labelledby="pxT"><p class="paK">${esc(trip.name)}</p>
    <h2 id="pxT">¿Alargo el viaje?<span>Has parado ${esc(fmtMin(p/1000))}. Llegada prevista: ${clock(trip.arrive)}</span></h2>
    <button class="paGo" data-px="15"><span>+15 min</span></button><button class="paAlt" data-px="30">+30 min</button>
    <button class="paAlt" data-px="60">+1 h</button><button class="paAlt" data-px="0">No, sigo igual</button></div>`;
  box.hidden=false;box.classList.toggle('car',app.carOn());tinton();
  clearTimeout(askT);askT=setTimeout(()=>{if($('#pAlert [data-px]'))extend(0)},30000);
}
function extend(min){
  clearTimeout(askT);const box=$('#pAlert');if(box.querySelector('[data-px]')){box.hidden=true;box.innerHTML=''}
  if(!min||!isTrip())return;
  trip.arrive+=min*60e3;trip.blocks.push(...fillBlocks(trip.cfg,min*60));saveTrip();
  if(run.arrived&&Date.now()<trip.arrive){run.arrived=false;saveRun()}
  app.msg(`Viaje alargado ${fmtMin(min*60)}: llegada hacia las ${clock(trip.arrive)}.`);paint();
  if(tmode==='live'&&!$('#tripSheet').hidden)renderTrip();
}
// al llegar (o al acabarse el plan) termina el viaje sin cortar: sigue la última emisora
function endTrip(){
  const s=run.lastSt||trip?.cfg?.st?.[0]||null,name=trip?.name||'Viaje';
  stopProg(true);
  const c=app.cur();
  if(s&&app.online()){if(!(c?.id===s.id&&app.isPlaying()))app.play({...s,kind:'radio'});app.msg(`${name}: viaje terminado. Sigue ${s.name}.`)}
  else app.msg(`${name}: viaje terminado.`);
}
// límite de datos: ¿cabe este bloque de radio en lo que queda?
function overData(b){const c=trip.cfg;if(!(c.data>0))return true;return (c.data-(run.mb||0))>=blen(b)/60*MBmin(KBs(b.station))}
function b2music(b){const songs=songPicker()(blen(b));return songs.length?{t:'music',songs,at:b.at}:{...b,_over:1}}

/* ---------- lo que se ve: barra del viaje, ficha en Mi Onda y en el modo coche ---------- */
function curPos(){                  // segundos de plan ya sonados (para el marcador de la barra)
  const L=trip.blocks.map(blen);let s=0;
  if(run.i==null)return 0;
  for(let k=0;k<run.i;k++)s+=L[k];
  return s+Math.min(L[run.i]||0,run.bAt?(Date.now()-run.bAt)/1000:0);
}
function barHtml(cls='tbar'){
  const L=trip.blocks.map(b=>Math.max(30,blen(b))),tot=L.reduce((a,b)=>a+b,0)||1;
  const pos=Math.min(100,curPos()/tot*100);
  return `<div class="${cls}"><div class="tsegs">${trip.blocks.map((b,i)=>`<i class="k-${bkind(b)}${i===run.i?' tcur':''}" style="flex:${L[i]}"></i>`).join('')}</div><span class="tnow" style="left:${pos.toFixed(1)}%"></span></div>`;
}
function nextText(){
  const list=trip.blocks,j=chainFrom(run.i??-1,1),out=[];
  if(j>=0){const cur=list[run.i],rem=cur?Math.max(0,blen(cur)-(Date.now()-(run.bAt||Date.now()))/1000):0;out.push(`Después: <b>${esc(label(list[j]))}</b>`);if(rem>60)out[0]=`A las ${clock(Date.now()+rem*1000)}: <b>${esc(label(list[j]))}</b>`}
  const ev=nextEvent();if(ev&&ev.i!==j)out.push(`A las ${clockS(ev.at)}: <b>${esc(label(list[ev.i]))}</b>`);
  return out.join(' · ');
}
function leftText(){return run.arrived?'Has llegado':`Quedan ${fmtMin((trip.arrive-Date.now())/1000)}`}
function paintTripBar(){
  const el=$('#tripBar');if(!el)return;
  if(!isTrip()||run.paused){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;
  el.innerHTML=`<button class="tbtop" data-trip="plan" aria-label="Ver el plan del viaje"><b>${leftText()}</b><span>Llegada ${clock(trip.arrive)}</span></button>${barHtml()}`;
}
function tripCard(){
  if(isTrip())return `<div class="pcard tcard">${tripLogo(52)}<div><b>${esc(trip.name)}</b><span>${leftText()} · llegada ${clock(trip.arrive)}</span></div>${barHtml()}
    <div class="pbtns">${run.paused?'<button class="pill on" data-trip="volver">Reanudar viaje</button>':''}<button class="pill${run.paused?'':' on'}" data-trip="plan">Ver el plan</button></div></div>`;
  return `<div class="pcard tcard">${tripLogo(52)}<div><b>Onda Viaje</b><span>${viajes.length?'Último: '+esc(tripName(viajes[0])):'Música, radio y podcasts para un trayecto'}</span></div>
    <div class="pbtns"><button class="pill on" data-trip="new">Preparar un viaje</button></div></div>`;
}
function carTrip(){
  return `<div class="carTrip" data-trip="plan" role="button" tabindex="0" aria-label="Ver el plan del viaje"><span><b>${leftText()}</b><small>${esc(trip.name)} · llegada ${clock(trip.arrive)}</small></span>${barHtml('tbar big')}</div>`;
}
function onTripCard(a){
  if(a==='new')openTrip('form');
  else if(a==='plan')openTrip(isTrip()?'live':'form');
  else if(a==='volver')volver();
}

/* ---------- la hoja: preparar, ver el plan y, durante el viaje, el plan en vivo ---------- */
function openTrip(mode){
  tmode=mode;tdel=false;
  if(mode==='form'&&!tc)tc=viajes[0]?copy(viajes[0]):newCfg();
  if(tc){tc.st=(tc.st||[]).filter(Boolean);tc.when=tc.when||{};if(tc.conn!=='none')tc.conn='buena'}
  if(mode==='form'){fixPick=null;fixT=null}
  $('#tripSheet').hidden=false;renderTrip();
  clearInterval(tpoll);tpoll=setInterval(()=>{if($('#tripSheet').hidden){clearInterval(tpoll);return}if(tmode==='plan'&&$('#tripBody [data-dlst]'))renderTrip(true);if(tmode==='live')renderTrip(true)},3000);
}
function closeTrip(){$('#tripSheet').hidden=true;clearInterval(tpoll);paint()}
const mixHtml=x=>`<div class="tmix${[x.m,x.r,x.p].filter(v=>v>0).length<2?' solo':''}" id="tMix" role="slider" aria-label="Mezcla" aria-valuetext="Música ${x.m} %, radio ${x.r} %, podcasts ${x.p} %"><i class="k-mus" style="flex-basis:${x.m}%">${x.m>=22?'Música<br>':''}${x.m>=8?x.m+' %':''}</i><i class="k-rad" style="flex-basis:${x.r}%">${x.r>=22?'Radio<br>':''}${x.r>=8?x.r+' %':''}</i><i class="k-pod" style="flex-basis:${x.p}%">${x.p>=22?'Podcasts<br>':''}${x.p>=8?x.p+' %':''}</i></div>`;
const PRESETS=[['Más música',{m:60,r:25,p:15}],['Equilibrada',{m:40,r:30,p:30}],['Más charla',{m:20,r:35,p:45}]];
const DURS=[30,60,90,120,180,240];
const DATA=[[0,'Sin límite'],[100,'100 MB'],[300,'300 MB'],[500,'500 MB'],[1000,'1 GB'],[2000,'2 GB']];
function formHtml(){
  const c=tc,fav=app.favStations(),pend=app.pendingList(),av=avail(c),when=c.when||{};
  const fixedEps=new Set(c.fixed.filter(f=>fixKind(f)==='ep').map(f=>f.epId));
  const miss=[!av.m&&'sin canciones en Mi música',!av.r&&(c.conn==='none'?'sin cobertura no hay radio':'sin emisoras elegidas'),!av.p&&'sin podcasts pendientes elegidos'].filter(Boolean);
  const sel=pend.filter(x=>!c.excl.includes(x.ep.id));
  const nofit=new Set((tplan?.nofit||[]).map(x=>x.ep.id));
  const hh=String(Math.floor(c.dur/60)).padStart(2,'0')+':'+String(c.dur%60).padStart(2,'0');
  return `
  ${viajes.length?`<section class="pe"><h3>Tus viajes</h3><div class="chips">${viajes.map(v=>`<button data-tv="load" data-id="${esc(v.id)}" class="${v.id===c.id?'on':''}">${esc(tripName(v))}</button>`).join('')}<button data-tv="nuevo">＋ Nuevo</button></div></section>`:''}
  <section class="pe"><h3>Nombre (si quieres)</h3><input id="tvName" maxlength="40" placeholder="Madrid → Valencia" value="${esc(c.name)}"></section>
  <section class="pe"><h3>¿Cuánto dura?</h3>
    <div class="chips wrap">${DURS.map(d=>`<button data-tv="dur" data-d="${d}" class="${c.dur===d?'on':''}">${fmtMin(d*60)}</button>`).join('')}</div>
    <label class="tlab">Otra duración (horas:minutos)<input type="time" id="tvDur" value="${hh}"></label>
    <p class="thint">Si sales ahora, llegada hacia las ${clock(Date.now()+c.dur*60e3)}.</p></section>
  <section class="pe"><h3>Mezcla</h3>${mixHtml(tc._eff=effMix(c,av))}
    ${[av.m,av.r,av.p].filter(Boolean).length>1?`<div class="chips wrap">${PRESETS.map(([n,x])=>`<button data-tv="mix" data-m="${x.m},${x.r},${x.p}" class="${c.mix.m===x.m&&c.mix.r===x.r?'on':''}">${n}</button>`).join('')}</div>
    <p class="thint">Arrastra la barra para cambiar la mezcla.</p>`:''}
    ${miss.length?`<p class="thint">Sólo cuenta lo que hay: ${miss.join(' · ')}.</p>`:''}</section>
  <section class="pe"><h3>Radio</h3>${fav.length?`<div class="chips wrap">${fav.map(s=>`<button data-tv="st" data-id="${esc(s.id)}" class="${c.st.some(x=>x.id===s.id)?'on':''}" aria-pressed="${c.st.some(x=>x.id===s.id)}">${esc(s.name)}</button>`).join('')}</div>`:'<p class="thint">Añade emisoras a Favoritas para tener radio en el viaje.</p>'}</section>
  <section class="pe"><h3>Podcasts pendientes</h3>${pend.length?`<ul class="teps">${pend.map(x=>{const on=!c.excl.includes(x.ep.id),dl=app.dlState(x.ep.id);
      const fx=fixedEps.has(x.ep.id),w=fx?'hora':when[x.ep.id]||'auto';
      return `<li><label><input type="checkbox" data-tv="ep" data-id="${esc(x.ep.id)}" ${on?'checked':''}><span><b>${esc(x.ep.pname||'')}</b>${esc(x.ep.name)}<small>${x.left?(x.started?'Quedan '+fmtMin(x.left):fmtMin(x.left)):'duración desconocida'}${x.started?' · empezado':''}${on&&nofit.has(x.ep.id)?' · no cabe con esta mezcla':''}</small></span>
      <em class="${dl==='ok'?'ok':''}">${dl==='ok'?'Descargado':dl==='run'?'Descargando…':'≈ '+Math.max(1,Math.round(x.left/60*EP_MBMIN))+' MB'}</em></label>
      ${on?`<label class="twhen">Cuándo<select data-when="${esc(x.ep.id)}">${[['auto','Cuando encaje'],['start','Al empezar'],['end','Al final'],['hora',fx?'A su hora fija':'A una hora…']].map(([v,n])=>`<option value="${v}" ${w===v?'selected':''}>${n}</option>`).join('')}</select></label>`:''}</li>`}).join('')}</ul>`
      :'<p class="thint">No hay episodios pendientes de los podcasts que sigues.</p>'}</section>
  <section class="pe" id="tvFix"><h3>Horas fijas</h3><ul class="tfix">${c.fixed.map((f,i)=>{const k=fixKind(f),x=k==='ep'&&pend.find(y=>y.ep.id===f.epId);
      return `<li><span><b>${esc(hhmm(f.t))}</b> · ${k==='ep'?'🎙 ':k==='music'?'🎵 ':''}${esc(fixName(f,pend))} · ${k==='ep'?(x?fmtMin(x.left):'ya escuchado'):Math.round(f.min)+' min'}</span><button class="ib" data-tv="delfix" data-i="${i}" aria-label="Quitar">✕</button></li>`}).join('')}</ul>
    ${fav.length||pend.length||av.m?`<div class="taddfix"><label class="tft">Hora<input type="time" step="1" id="tvFixT" value="${fixT||suggestFix(c)}"></label>
      <label class="tfs">Qué suena<select id="tvFixS">${fav.length?`<optgroup label="Emisoras">${fav.map(s=>`<option value="s:${esc(s.id)}">${esc(s.name)}</option>`).join('')}</optgroup>`:''}${pend.filter(x=>!fixedEps.has(x.ep.id)).length?`<optgroup label="Podcasts pendientes">${pend.filter(x=>!fixedEps.has(x.ep.id)).map(x=>`<option value="e:${esc(x.ep.id)}" ${fixPick===x.ep.id?'selected':''}>${esc(x.ep.name)} (${fmtMin(x.left)})</option>`).join('')}</optgroup>`:''}${av.m?'<optgroup label="Tu música"><option value="m">Mi música, al azar</option></optgroup>':''}</select></label>
      <label class="tfm">Min<input type="number" id="tvFixM" min="1" max="120" value="10" inputmode="numeric" ${fixPick?'disabled':''}></label><button class="pill" data-tv="addfix">＋ Añadir</button></div>`:'<p class="thint">Añade emisoras a Favoritas, sigue algún podcast o sube tu música para tener horas fijas.</p>'}</section>
  <section class="pe"><h3>Conexión en el camino</h3>
    <label class="chk"><input type="checkbox" id="tvOff" ${c.conn==='none'?'checked':''}> Viajaré sin cobertura (sólo lo descargado y tu música)</label>
    ${c.conn==='none'?'':`<label class="tlab">Datos móviles para el viaje<select id="tvData">${DATA.map(([v,n])=>`<option value="${v}" ${c.data===v?'selected':''}>${n}</option>`).join('')}</select></label>`}
    <label class="chk"><input type="checkbox" id="tvWhole" ${c.whole?'checked':''}> Solo episodios que quepan enteros</label></section>
  <div class="pfoot"><button class="btn" data-tv="plan">Ver el plan</button>
    ${viajes.some(v=>v.id===c.id)?`<button class="lnk" data-tv="forget">${tdel?'¿Seguro? Toca otra vez':'Olvidar este viaje'}</button>`:''}</div>`;
}
function liveOrder(t0){
  const list=trip.blocks,now=Date.now(),out=[];
  const fx=list.map((b,i)=>({b,i})).filter(x=>x.b.at&&x.i!==run.i&&x.b.at.ts+blen(x.b)*1000>now).sort((a,b)=>a.b.at.ts-b.b.at.ts);
  const ch=[];if(run.i!=null)ch.push(run.i);for(let j=chainFrom(run.i??-1,1);j>=0;j=chainFrom(j,1))ch.push(j);
  let t=t0;
  for(const i of ch){
    while(fx.length&&fx[0].b.at.ts<=t){const f=fx.shift();out.push({i:f.i,at:f.b.at.ts});t=Math.max(t,f.b.at.ts+blen(f.b)*1000)}
    out.push({i,at:t});t+=blen(list[i])*1000;
    while(fx.length&&fx[0].b.at.ts<t){const f=fx.shift();out.push({i:f.i,at:f.b.at.ts});t=f.b.at.ts+blen(f.b)*1000}
  }
  fx.forEach(f=>out.push({i:f.i,at:f.b.at.ts}));
  return out;
}
function planListHtml(list,from,t0,live){
  const T=times(list,from,t0),ord=live?liveOrder(t0):list.map((b,i)=>({i,at:T[i]}));
  return `<ol class="tplan">${ord.map(({i,at})=>{const b=list[i];
    const k=bkind(b),cur=live&&i===run.i,mb=bmb(b);
    const det=b.t==='radio'?`${fmtMin(blen(b))} · directo${mb?` · ≈ ${Math.round(mb)} MB`:''}`
      :b.t==='music'?`${fmtMin(blen(b))} · al azar · sin datos`
      :b.t==='ep'?`${esc(b.ep.name)} · ${fmtMin(blen(b))} · ${app.dlState(b.ep.id)==='ok'?'descargado':`sin descargar · ≈ ${Math.round(mb)} MB`}`:'';
    return `<li class="k-${k}${cur?' tcur':''}"><time>${cur?'Ahora':b.at?clockS(b.at.ts):clock(at)}</time><div><b>${b.at?'Hora fija · ':''}${esc(label(b))}</b><small>${det}</small></div>
      ${live?'':`<span class="tbb">${b.at?'':`<button class="ib" data-tv="up" data-i="${i}" aria-label="Subir">↑</button><button class="ib" data-tv="down" data-i="${i}" aria-label="Bajar">↓</button>`}<button class="ib" data-tv="del" data-i="${i}" aria-label="Quitar">✕</button></span>`}</li>`;
  }).join('')}</ol>`;
}
function totals(list){
  const s={mus:0,rad:0,pod:0,fix:0};list.forEach(b=>s[bkind(b)]+=blen(b));
  return [['Música',s.mus],['Radio',s.rad],['Podcasts',s.pod],['Hora fija',s.fix]].filter(x=>x[1]>0).map(([n,v])=>`${n} ${fmtMin(v)}`).join(' · ');
}
function checkHtml(pl,c){
  const L=[],ok=t=>L.push(`<p><i class="ok">✓</i><span>${t}</span></p>`),wa=t=>L.push(`<p><i class="wa">!</i><span>${t}</span></p>`);
  const eps=pl.blocks.filter(b=>b.t==='ep'),dlEps=eps.filter(b=>app.dlState(b.ep.id)==='ok');
  const offS=pl.blocks.filter(b=>b.t==='music').reduce((a,b)=>a+blen(b),0)+dlEps.reduce((a,b)=>a+blen(b),0);
  const hasMus=pl.blocks.some(b=>b.t==='music');
  if(offS>0)ok(`${fmtMin(offS)} sin conexión (${[hasMus&&'tu música',dlEps.length&&`${dlEps.length} episodio${dlEps.length>1?'s':''} descargado${dlEps.length>1?'s':''}`].filter(Boolean).join(' y ')}).`);
  else if(c.conn!=='none')wa('Nada de este plan suena sin conexión: todo depende de la cobertura.');
  const mb=pl.blocks.reduce((a,b)=>a+bmb(b),0);
  if(c.conn!=='none')(c.data&&mb>c.data?wa:ok)(`Datos previstos: ≈ ${Math.round(mb)} MB${c.data?` de ${c.data>=1000?c.data/1000+' GB':c.data+' MB'}`:''}.`);
  const undl=c.conn==='none'
    ?app.pendingList().filter(x=>!c.excl.includes(x.ep.id)&&!x.dl&&x.left>0&&x.left<=c.dur*60).map(x=>({ep:x.ep,len:x.left}))
    :eps.filter(b=>app.dlState(b.ep.id)!=='ok');
  const running=undl.filter(x=>app.dlState(x.ep.id)==='run');
  if(undl.length){
    const tot=undl.reduce((a,x)=>a+x.len/60*EP_MBMIN,0);
    wa(c.conn==='none'
      ?`Sin conexión solo entran episodios descargados. Puedes descargar ${undl.length} (≈ ${Math.round(tot)} MB) y tocar «Otra mezcla».`
      :`Si hay tramos sin cobertura, mejor descargar antes de salir: ${undl.map(x=>'«'+esc(x.ep.name)+'»').join(', ')} (≈ ${Math.round(tot)} MB).`);
    L.push(running.length?`<p class="tdl" data-dlst="1">Descargando ${running.length}… Las descargas solo avanzan con Onda abierta.</p>`
      :`<button class="tmini" data-tv="dl">Descargar ahora</button>`);
  }

  pl.notes.forEach(wa);
  const nf=pl.nofit;if(nf.length)wa(`No entran con esta duración y esta mezcla: ${nf.map(x=>'«'+esc(x.ep.name)+'» ('+fmtMin(x.left)+')').join(', ')}.`);
  return `<div class="tcheck">${L.join('')}</div>`;
}
function renderTrip(soft){
  const box=$('#tripBody'),y=box.closest('[role=dialog]')?.scrollTop;
  if(tmode==='form'){$('#tripH').textContent='Nuevo viaje';box.innerHTML=formHtml()}
  else if(tmode==='plan'){
    const pl=tplan,c=tc;
    $('#tripH').textContent=tripName(c);
    box.innerHTML=`<p class="thint">${fmtMin(c.dur*60)} · si sales ahora, de ${clock(Date.now())} a ${clock(Date.now()+c.dur*60e3)}</p>
      <div class="tbar"><div class="tsegs">${pl.blocks.map(b=>`<i class="k-${bkind(b)}" style="flex:${Math.max(30,blen(b))}"></i>`).join('')}</div></div>
      <p class="thint">${totals(pl.blocks)}</p>
      ${planListHtml(pl.blocks,0,Date.now(),false)}
      ${checkHtml(pl,c)}
      <div class="pfoot"><button class="btn" data-tv="go" ${pl.blocks.length?'':'disabled'}>Empezar el viaje</button><button class="pill" data-tv="remix">Otra mezcla</button><button class="lnk" data-tv="back">← Cambiar opciones</button></div>`;
  }else{
    if(!isTrip()){closeTrip();return}
    $('#tripH').textContent=trip.name;
    const cur=trip.blocks[run.i],rem=cur?Math.max(0,blen(cur)-(Date.now()-(run.bAt||Date.now()))/1000):0;
    const from=run.i??0,list=trip.blocks;
    box.innerHTML=`<p class="thint">${leftText()} · llegada ${clock(trip.arrive)}${trip.cfg.conn!=='none'?` · datos: ≈ ${Math.round(run.mb||0)} MB${trip.cfg.data?` de ${trip.cfg.data>=1000?trip.cfg.data/1000+' GB':trip.cfg.data+' MB'}`:''}`:''}</p>
      ${barHtml()}
      ${planListHtml(list,from,Date.now()-(blen(cur)-rem)*1000,true)}
      <div class="pfoot"><div class="padd"><button class="pill" data-tv="ext" data-m="15">+15 min</button><button class="pill" data-tv="ext" data-m="30">+30 min</button><button class="pill" data-tv="ext" data-m="60">+1 h</button></div>
      ${run.paused?'<button class="btn" data-tv="volver">Reanudar viaje</button>':''}
      <button class="lnk" data-tv="end">${tdel?'¿Seguro? Toca otra vez':'Terminar el viaje'}</button></div>`;
  }
  if(soft&&y!=null)box.closest('[role=dialog]').scrollTop=y;
}
function onTrip(e){
  const t=e.target.closest('[data-tv]');if(!t||t.tagName==='INPUT')return;
  const a=t.dataset.tv,i=+t.dataset.i,c=tc;
  switch(a){
    case 'load':{const v=viajes.find(x=>x.id===t.dataset.id);if(v)tc=copy(v);tplan=null;break}
    case 'nuevo':tc=newCfg();tplan=null;break;
    case 'dur':c.dur=+t.dataset.d;break;
    case 'mix':{const [m,r,p]=t.dataset.m.split(',').map(Number);c.mix={m,r,p};break}
    case 'st':{const s=app.favStations().find(x=>x.id===t.dataset.id);if(!s)return;c.st=c.st.some(x=>x.id===s.id)?c.st.filter(x=>x.id!==s.id):[...c.st,s];break}
    case 'addfix':{const tt=$('#tvFixT').value,v=$('#tvFixS')?.value||'',mn=Math.max(1,Math.min(120,Math.round(+$('#tvFixM').value)||10));
      if(!/^\d{1,2}:\d{2}(:\d{2})?$/.test(tt)||!v){app.msg('Pon una hora y qué debe sonar.');return}
      const t2=tt.length===5?tt+':00':tt;
      if(v.startsWith('s:')){const s=app.favStations().find(x=>x.id===v.slice(2));if(!s)return;c.fixed.push({t:t2,kind:'radio',station:s,min:mn})}
      else if(v.startsWith('e:')){const x=app.pendingList().find(y=>y.ep.id===v.slice(2));if(!x)return;c.fixed.push({t:t2,kind:'ep',epId:x.ep.id,epName:x.ep.name});c.excl=c.excl.filter(id=>id!==x.ep.id);if(c.when)delete c.when[x.ep.id]}
      else c.fixed.push({t:t2,kind:'music',min:mn});
      c.fixed.sort((x,y)=>secs(x.t)-secs(y.t));fixPick=null;fixT=null;break}
    case 'delfix':c.fixed.splice(i,1);break;
    case 'forget':if(!tdel){tdel=true;renderTrip(true);setTimeout(()=>{tdel=false},4000);return}
      tdel=false;viajes=viajes.filter(v=>v.id!==c.id);st.set('viajes',viajes);tc=newCfg();break;
    case 'plan':case 'remix':tplan=buildPlan(c);tmode='plan';renderTrip();$('#tripBody').closest('[role=dialog]').scrollTop=0;return;
    case 'back':tmode='form';break;
    case 'up':if(i>0&&!tplan.blocks[i-1].at)[tplan.blocks[i-1],tplan.blocks[i]]=[tplan.blocks[i],tplan.blocks[i-1]];break;
    case 'down':if(i<tplan.blocks.length-1&&!tplan.blocks[i+1].at)[tplan.blocks[i+1],tplan.blocks[i]]=[tplan.blocks[i],tplan.blocks[i+1]];break;
    case 'del':tplan.blocks.splice(i,1);break;
    case 'dl':{const pend=app.pendingList().filter(x=>!c.excl.includes(x.ep.id)&&!x.dl);
      const ids=c.conn==='none'?pend.filter(x=>x.left>0&&x.left<=c.dur*60).map(x=>x.ep.id):tplan.blocks.filter(b=>b.t==='ep').map(b=>b.ep.id);
      pend.filter(x=>ids.includes(x.ep.id)).forEach(x=>app.download(x.ep));break}
    case 'go':startTrip();return;
    case 'ext':extend(+t.dataset.m);return;
    case 'volver':closeTrip();volver();return;
    case 'end':if(!tdel){tdel=true;renderTrip(true);setTimeout(()=>{tdel=false},4000);return}tdel=false;closeTrip();stopProg();return;
  }
  renderTrip(true);
}
function onTripChange(e){
  const t=e.target,c=tc;if(!c)return;
  if(t.id==='tvName')c.name=t.value.trim();
  else if(t.id==='tvDur'){const [h,m]=(t.value||'0:0').split(':').map(Number);const d=(h||0)*60+(m||0);if(d>=10)c.dur=Math.min(d,24*60);renderTrip(true);return}
  else if(t.id==='tvData')c.data=+t.value;
  else if(t.id==='tvWhole')c.whole=t.checked;
  else if(t.dataset.tv==='ep'){const id=t.dataset.id;c.excl=t.checked?c.excl.filter(x=>x!==id):[...c.excl,id];renderTrip(true)}
  else if(t.id==='tvOff'){c.conn=t.checked?'none':'buena';renderTrip(true)}
  else if(t.id==='tvFixT')fixT=t.value;
  else if(t.id==='tvFixS'){const ep=t.value.startsWith('e:');$('#tvFixM').disabled=ep;fixPick=ep?t.value.slice(2):null}
  else if(t.dataset.when){
    const id=t.dataset.when;c.when=c.when||{};
    if(t.value==='hora'){
      // «A una hora…»: se elige en la fila de horas fijas, con este episodio ya puesto
      if(c.fixed.some(f=>fixKind(f)==='ep'&&f.epId===id))return;
      fixPick=id;renderTrip(true);const r=$('#tvFix');r?.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>$('#tvFixT')?.focus(),350);return}
    // si tenía hora fija y se cambia, deja de tenerla
    c.fixed=c.fixed.filter(f=>!(fixKind(f)==='ep'&&f.epId===id));
    if(t.value==='auto')delete c.when[id];else c.when[id]=t.value;renderTrip(true);
  }
}
// arrastrar la mezcla: el corte más cercano al dedo (música|radio o radio|podcasts) sigue al dedo
let mixDrag=null;
function mixMove(e){
  const bar=$('#tMix');if(!bar||!mixDrag)return;
  const q=bar.getBoundingClientRect(),x=Math.round(Math.max(0,Math.min(100,(e.clientX-q.left)/q.width*100))/5)*5;
  const av=avail(tc),ef=tc._eff||effMix(tc,av);let a=ef.m,b=ef.m+ef.r;
  if(mixDrag==='a')a=Math.min(x,b);else b=Math.max(x,a);
  if(!av.m)a=0;if(!av.p)b=100;if(!av.r){if(mixDrag==='a')b=a;else a=b}
  tc.mix=tc._eff={m:a,r:b-a,p:100-b};bar.outerHTML=mixHtml(tc.mix);
}
function startTrip(){
  const c=tc,now=Date.now();
  if(!tplan?.blocks.length)return;
  const {_eff,...cc}=c;viajes=[copy(cc),...viajes.filter(v=>v.id!==c.id)].slice(0,MAXV);st.set('viajes',viajes);
  trip={name:tripName(c),hue:TRIP_HUE,cfg:copy(c),blocks:tplan.blocks,start:now,arrive:now+c.dur*60e3};saveTrip();
  unlockBeep();
  run={on:true,kind:'viaje',i:null,paused:false,skipped:null,waitFor:null,endsAt:null,frozen:null,songs:[],songI:0,cursor:run?.cursor||0,fired:{},mb:0,lastT:now};
  saveRun();closeTrip();
  const j=chainFrom(-1,1);
  if(j<0){app.msg('El viaje empieza con una hora fija: sonará cuando llegue su hora.');paint();return}
  play(j);
}
function initTrip(){
  $('#tripBody').addEventListener('click',onTrip);
  $('#tripBody').addEventListener('change',onTripChange);
  $('#tripBody').addEventListener('pointerdown',e=>{
    const bar=e.target.closest('#tMix');if(!bar||!tc||bar.classList.contains('solo'))return;
    const q=bar.getBoundingClientRect(),x=(e.clientX-q.left)/q.width*100,av=avail(tc),ef=tc._eff||effMix(tc,av);
    mixDrag=!av.m?'b':!av.p?'a':Math.abs(x-ef.m)<=Math.abs(x-(ef.m+ef.r))?'a':'b';mixMove(e);e.preventDefault();
  });
  window.addEventListener('pointermove',e=>{if(mixDrag)mixMove(e)});
  window.addEventListener('pointerup',()=>{if(mixDrag){mixDrag=null;renderTrip(true)}});
  $('#tripClose').addEventListener('click',closeTrip);
  $('#tripSheet').addEventListener('click',e=>{if(e.target===e.currentTarget)closeTrip()});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-px]');if(b)extend(+b.dataset.px)});
  document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest?.('.carTrip')){e.preventDefault();openTrip('live')}});
}

window.OndaProg={
  init(state,api){
    S=state;app=api;
    $('#progBody').addEventListener('click',onEditor);
    $('#progBody').addEventListener('change',onEditorChange);
    $('#progClose').addEventListener('click',closeEditor);
    $('#progSheet').addEventListener('click',e=>{if(e.target===e.currentTarget)closeEditor()});
    document.addEventListener('click',e=>{
      const p=e.target.closest('[data-prog]');
      if(p){if(p.dataset.prog==='stop')stopProg();else if(p.dataset.prog==='edit')openEditor();else if(!(run?.on&&!isTrip()&&!run.paused))(run?.on&&!isTrip()?volver():start());return}
      const tp=e.target.closest('[data-trip]');if(tp){onTripCard(tp.dataset.trip);return}
      if(e.target.closest('#pChip')){run?.paused?volver():isTrip()?openTrip('live'):openEditor();return}
      if(e.target.closest('[data-volver]'))volver();
    });
    document.addEventListener('pointerdown',()=>{if(run?.on)unlockBeep()},{passive:true});
    // al abrir Onda con una programación activa, nada suena todavía: queda en pausa con «Volver»
    if(run?.on&&run.kind==='viaje'&&(!trip||Date.now()>trip.arrive+2*36e5))stopProg(true);   // un viaje de hace horas ya no sigue
    if(run?.on){run.paused=true;run.pauseAt=null;saveRun()}
    initTrip();
    paint();
  },
  sleep(){
    if(!run?.on)return;
    playRequest++;skipN=0;
    if(prompt){closePrompt();prompt=null}
    if(pre?.id&&app.dlState(pre.id)!=='ok')app.cancelPre(pre.id);
    pre=preSt=null;run.waitFor=null;run.paused=true;run.sleeping=true;saveRun();paint();
  },
  active:()=>!!(run?.on&&!run.paused),
  edit:()=>openEditor(),
  tick,
  // algo ha terminado de sonar: si era de la programación (o hay un cambio pendiente), la programación decide qué sigue
  onEnded(it){
    if(!run?.on)return false;
    if(run.waitFor!=null){const w=run.waitFor;if(it?.kind==='pod')app.markDone(it);play(w);return true}
    if(!it?._prog||run.paused)return false;
    const b=blocks()[run.i];
    if(b?.t==='music'&&it.kind==='file'){run.songI++;saveRun();if(run.songI<run.songs.length){playSong();return true}}
    if(it.kind==='pod')app.markDone(it);
    next();return true;
  },
  // el usuario ha elegido algo a mano: la programación queda en pausa, con «Volver»
  onManual(it){if(!run?.on||it?._prog||run.paused)return;if(pre?.id&&app.dlState(pre.id)!=='ok')app.cancelPre(pre.id);pre=preSt=null;run.paused=true;saveRun();paint();notice()},
  // «anterior» y «siguiente» pasan de bloque (o, en una canción de un bloque de música, de canción)
  step(d){
    if(prompt){choose(d>0?'change':'keep');return true}
    if(!(run?.on&&!run.paused))return false;
    const b=blocks()[run.i];
    if(b?.t==='music'&&d>0&&run.songI+1<run.songs.length){run.songI++;saveRun();playSong();return true}
    const j=chainFrom(run.i??-1,d);if(j>=0)play(j);return true;
  },
  // para el reloj: lo próximo a hora fija de la programación en marcha
  upcoming(){if(!run?.on||!P())return null;const ev=nextEvent();if(!ev)return null;return {label:label(blocks()[ev.i]),when:'a las '+clockS(ev.at)}},
  carChip(){
    if(!P()||!run?.on)return '';
    const t=isTrip()?carTrip():'';
    if(!run.paused||!isTrip())return t;
    return t+`<button class="carVolver" data-volver="1" style="--ph:${P().hue}"><i aria-hidden="true">↩</i><span>Volver ${isTrip()?'al viaje':'a la programación'}</span><small>${esc(P().name)}${run.skipped!=null?' · '+esc(label(blocks()[run.skipped])):''}</small></button>`;
  },
  paint,
};
})();
