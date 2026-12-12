// Onda · programación: «Mi emisora» sobre un motor de bloques (y, más adelante, Onda Viaje).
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
let run=st.get('progrun',null);   // {on,fr,i,paused,skipped,waitFor,endsAt,frozen,songs,songI,cursor,fired}
const saveEm=()=>st.set('emisora',em);
const saveRun=()=>st.set('progrun',run);
const blocks=()=>em?.franjas?.[run?.fr??0]?.blocks||[];

// horas de franja «HH:MM» y horas exactas «HH:MM:SS» → segundos del día; el minuto de cada hora «MM:SS» → segundos
const secs=t=>{const p=String(t||'0').split(':').map(Number);return (p[0]||0)*3600+(p[1]||0)*60+(p[2]||0)};
const mmss=t=>{const p=String(t||'0').split(':').map(Number);return (p[0]||0)*60+(p[1]||0)};
const hhmm=t=>{const s=secs(t);return `${Math.floor(s/3600)}:${String(Math.floor(s%3600/60)).padStart(2,'0')}`+(s%60?`:${String(s%60).padStart(2,'0')}`:'')};
const styleName=tag=>STYLES.find(x=>x[0]===tag)?.[1]||tag;
function label(b){
  if(!b)return '';
  if(b.t==='radio')return b.station?.name||'Radio';
  if(b.t==='style')return 'Radio '+styleName(b.tag).toLowerCase();
  if(b.t==='music')return `Mi música · ${b.n} canci${b.n===1?'ón':'ones'}`;
  if(b.t==='podcast')return 'Podcast pendiente';
  return '';
}
const atText=a=>!a?'':a.m==='hourly'?`cada hora, minuto ${a.t}`:`a las ${hhmm(a.t)}`;
const icon=t=>({radio:'📻',style:'📡',music:'🎵',podcast:'🎙'}[t]||'•');

/* ---------- franja según el día y la hora ---------- */
function franjaFor(d=new Date()){
  const fr=em?.franjas||[],day=d.getDay(),now=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
  let i=fr.findIndex(f=>f.days.includes(day)&&now>=secs(f.from)&&now<(secs(f.to)||86400));
  if(i<0)i=fr.findIndex(f=>f.days.includes(day));
  return i<0?0:i;
}
/* próximo bloque a hora fija de la franja en marcha */
function nextEvent(){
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
const tagFor=b=>({name:em.name,label:label(b),logo:em.logo||'',hue:em.hue});
async function play(i,{at}={}){
  const list=blocks(),b=list[i];if(!b)return;
  Object.assign(run,{i,endsAt:null,frozen:null,waitFor:null,paused:false});if(run.skipped===i)run.skipped=null;saveRun();
  const tag=tagFor(b),dur=b.min*60e3,from=at||Date.now();
  if(b.t==='radio'||b.t==='style'){
    const station=b.t==='radio'?b.station:await app.stationByTag(b.tag);
    if(!station){app.msg(`No he encontrado una emisora de ${styleName(b.tag).toLowerCase()}. Sigo con lo siguiente.`);return next()}
    run.endsAt=from+dur;saveRun();
    const c=app.cur();
    if(c&&c.kind!=='pod'&&c.kind!=='file'&&c.id===station.id&&app.isPlaying()){c._prog=tag;app.refresh(c)}   // ya suena: no se corta
    else app.play({...station,kind:'radio',_prog:tag});
  }else if(b.t==='music'){
    const files=app.files();
    if(!files.length){app.msg('Mi música: aún no hay canciones en Archivos. Sigo con lo siguiente.');return next()}
    const n=Math.min(b.n,files.length);let pick;
    if(b.shuffle){pick=[...files].sort(()=>Math.random()-.5).slice(0,n)}
    else{const c0=run.cursor||0;pick=Array.from({length:n},(_,k)=>files[(c0+k)%files.length]);run.cursor=(c0+n)%files.length}
    run.songs=pick.map(f=>f.id);run.songI=0;saveRun();playSong();
  }else if(b.t==='podcast'){
    const ep=app.pending(b.pid);
    if(!ep){app.msg('No hay episodios pendientes. Sigo con lo siguiente.');return next()}
    app.play({...ep,_prog:tag},app.resumeAt(ep));
  }
  paint();
}
function playSong(){
  const f=app.files().find(x=>x.id===run.songs[run.songI]);
  if(!f){run.songI++;return run.songI<run.songs.length?playSong():next()}
  app.play({...f,_prog:tagFor(blocks()[run.i])});
}
// el siguiente bloque encadenado (los de hora fija esperan a su hora)
function chainFrom(i,d){
  const list=blocks(),n=list.length;
  for(let k=1;k<=n;k++){const j=((i+d*k)%n+n)%n;if(!list[j].at)return j}
  return -1;
}
function next(){const j=chainFrom(run.i??-1,1);if(j>=0)play(j);else{run.endsAt=null;saveRun();paint()}}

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
    <p class="paK">${esc(em.name)}</p><h2 id="paT">Son las ${esc(hora)}<br><span>Toca: ${esc(label(b))}</span></h2>
    <button class="paGo" data-pa="change"><span>Cambiar</span><b id="paN">10</b></button>
    <button class="paAlt" data-pa="keep">Seguir con lo que suena</button>
    ${app.curFinite()?'<button class="paAlt" data-pa="after">Al terminar lo que suena</button>':''}</div>`;
  box.hidden=false;box.classList.toggle('car',app.carOn());
  tinton();prompt.beeps=1;app.duck(true);
  // reloj, pantalla de bloqueo y coche: ⏭ cambiar · ⏮ seguir
  if('mediaSession' in navigator){
    const ms=navigator.mediaSession;prompt.meta=ms.metadata;
    try{ms.metadata=new MediaMetadata({title:`${prompt.text} — ⏭ Cambiar · ⏮ Seguir`,artist:em.name,album:'Onda',artwork:prompt.meta?.artwork||[]})}catch{}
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
  if(c==='keep'){run.paused=true;run.skipped=ev.i;app.msg(`Sigues con lo que sonaba. «Volver» pone ${label(blocks()[ev.i])}.`)}
  else{run.waitFor=ev.i;app.msg(`Al terminar lo que suena, pondré ${label(blocks()[ev.i])}.`)}
  saveRun();paint();
}
function resolve(){
  const ev=prompt.ev;closePrompt();prompt=null;
  play(ev.i,{at:ev.at});
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pa]');if(b)choose(b.dataset.pa)});

/* ---------- el reloj del motor: lo llaman el reproductor (varias veces por segundo mientras suena) y un intervalo ---------- */
function tick(){
  if(!run?.on||!em)return;
  const now=Date.now(),playing=app.isPlaying();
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
      if((b.t==='radio'&&c?.id===b.station?.id)||run.i===ev.i&&!run.paused){if(dt<=0)play(ev.i,{at:ev.at});else setTimeout(()=>play(ev.i,{at:ev.at}),dt);return}
      if(dt<-2000){play(ev.i,{at:ev.at});return}   // aviso tardío (la app estaba parada): la opción por defecto
      openPrompt(ev,key);return;                     // con la pantalla bloqueada no se ve la tarjeta, pero sí el título y ⏭ ⏮ del reproductor
    }
  }
  if(playing&&!run.paused&&run.waitFor==null&&run.endsAt&&run.frozen==null&&now>=run.endsAt)next();
}
setInterval(()=>{if(document.visibilityState==='visible')tick()},400);

/* ---------- lo que se ve: ficha en Favoritas, etiqueta junto al estado y ficha del modo coche ---------- */
function logoHtml(size){
  if(!em)return '';
  return em.logo?`<i class="plogo" style="width:${size}px;height:${size}px"><img src="${esc(em.logo)}" alt=""></i>`
    :`<i class="plogo" style="width:${size}px;height:${size}px;background:linear-gradient(140deg,hsl(${em.hue} 70% 58%),hsl(${(em.hue+40)%360} 65% 42%))">${esc((em.name||'?').trim().slice(0,1).toUpperCase())}</i>`;
}
function paint(){
  const card=$('#progCard');
  if(card){
    card.innerHTML=em?`<div class="pcard">${logoHtml(52)}<div><b>${esc(em.name)}</b><span>${run?.on?(run.paused?'En pausa':'Sonando · '+esc(label(blocks()[run.i]))):'Tu emisora: radio, podcasts y tu música'}</span></div>
      <div class="pbtns"><button class="pill on" data-prog="play">${run?.on&&!run.paused?'▶ Sonando':run?.on?'↩ Volver':'▶ Escuchar'}</button><button class="pill" data-prog="edit">Editar</button></div></div>`
      :`<div class="pcard nuevo"><i class="plogo" style="width:52px;height:52px;background:linear-gradient(140deg,var(--c1),var(--c2))">📻</i><div><b>Crea tu emisora</b><span>Mezcla radio, podcasts y tu música a tu gusto</span></div><div class="pbtns"><button class="pill on" data-prog="edit">Crear mi emisora</button></div></div>`;
  }
  const chip=$('#pChip');
  if(chip){
    if(!em||!run?.on){chip.hidden=true}
    else{
      chip.hidden=false;
      const sk=run.skipped!=null?blocks()[run.skipped]:null;
      chip.className='pchip'+(run.paused?' back':'');
      chip.className='pchip'+(run.paused&&run.waitFor==null?' back':'');
      chip.innerHTML=logoHtml(22)+`<span>${run.waitFor!=null?`${esc(em.name)} · al terminar: ${esc(label(blocks()[run.waitFor]))}`
        :run.paused?`Volver a ${esc(em.name)}${sk?' · '+esc(label(sk))+(sk.at?' '+esc(atText(sk.at).replace(/^a las /,'')):''):''}`
        :`${esc(em.name)} · ${esc(label(blocks()[run.i]))}`}</span>`;
      chip.setAttribute('aria-label',run.paused?'Volver a la programación':'Ver Mi emisora');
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
  run={on:true,fr:franjaFor(),i:null,paused:false,skipped:null,waitFor:null,endsAt:null,frozen:null,songs:[],songI:0,cursor:run?.cursor||0,fired:{}};
  saveRun();
  const j=chainFrom(-1,1);
  if(j<0){app.msg('Esta franja sólo tiene bloques a hora fija: sonará cuando llegue su hora.');paint();return}
  play(j);
}
function stopProg(){run={on:false,cursor:run?.cursor||0};saveRun();if(prompt){closePrompt();prompt=null}paint();app.msg('Programación dejada. Lo que suena sigue sonando.')}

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
    <div class="pid">${logoHtml(64)}<div class="pidf"><input id="peName" value="${esc(em.name)}" maxlength="30" aria-label="Nombre de tu emisora">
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
    ${run?.on?'<button class="pill" data-pe="stop">Dejar la programación</button>':''}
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
      delArm=false;if(run?.on)stopProg();em=null;saveEm();closeEditor();return;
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

window.OndaProg={
  init(state,api){
    S=state;app=api;
    $('#progBody').addEventListener('click',onEditor);
    $('#progBody').addEventListener('change',onEditorChange);
    $('#progClose').addEventListener('click',closeEditor);
    $('#progSheet').addEventListener('click',e=>{if(e.target===e.currentTarget)closeEditor()});
    document.addEventListener('click',e=>{
      const p=e.target.closest('[data-prog]');
      if(p){if(p.dataset.prog==='edit')openEditor();else if(!(run?.on&&!run.paused))(run?.on?volver():start());return}
      if(e.target.closest('#pChip')){run?.paused?volver():openEditor();return}
      if(e.target.closest('[data-volver]'))volver();
    });
    document.addEventListener('pointerdown',()=>{if(run?.on)unlockBeep()},{passive:true});
    // al abrir Onda con una programación activa, nada suena todavía: queda en pausa con «Volver»
    if(run?.on){run.paused=true;saveRun()}
    paint();
  },
  active:()=>!!(run?.on&&!run.paused),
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
  onManual(it){if(!run?.on||it?._prog||run.paused)return;run.paused=true;saveRun();paint()},
  // «anterior» y «siguiente» pasan de bloque (o, en una canción de un bloque de música, de canción)
  step(d){
    if(prompt){choose(d>0?'change':'keep');return true}
    if(!(run?.on&&!run.paused))return false;
    const b=blocks()[run.i];
    if(b?.t==='music'&&d>0&&run.songI+1<run.songs.length){run.songI++;saveRun();playSong();return true}
    const j=chainFrom(run.i??-1,d);if(j>=0)play(j);return true;
  },
  carChip(){
    if(!em||!run?.on||!run.paused)return '';
    return `<button class="carVolver" data-volver="1" style="--ph:${em.hue}"><span>↩ Volver a la programación</span><small>${esc(em.name)}${run.skipped!=null?' · '+esc(label(blocks()[run.skipped])):''}</small></button>`;
  },
  paint,
};
})();
