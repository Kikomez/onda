// Onda · carátulas «Clásica» y «Clásica metal»: un reproductor de escritorio de los 2000, dibujado de nuevo para Onda
// (ningún gráfico, nombre ni logotipo de otro programa). Tres ventanas: la principal, el ecualizador y la lista.
// En vertical van apiladas; en horizontal, la lista a la derecha. Se dibuja a la resolución real de la pantalla.
(function(){
'use strict';
const MONO='ui-monospace,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace';
const SANS='-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
const TH={
  g:{name:'ONDA · CLÁSICA',b0:'#525866',b1:'#2c3039',brush:'rgba(255,255,255,.035)',hi:'rgba(255,255,255,.28)',sh:'rgba(0,0,0,.65)',
     tb0:'#262a33',tb1:'#1a1d24',groove:'rgba(255,255,255,.08)',title:'#ffc46b',lab:'#d9dde6',
     lcd0:'#04140b',lcd1:'#020a05',on:'#58ff86',dim:'rgba(88,255,134,.10)',glow:'rgba(88,255,134,.65)',
     sp:['#58ff86','#ffd84a','#ff5a4d'],peak:'#e8ecf5',sel:'#1d47c9',btn0:'#6a7181',btn1:'#3d424f',ico:'#eef1f6',icoOn:'#58ff86'},
  m:{name:'ONDA · CLÁSICA METAL',modern:true,b0:'#a3abb8',b1:'#4e5664',brush:'rgba(255,255,255,.03)',hi:'rgba(255,255,255,.75)',sh:'rgba(10,14,22,.6)',
     tb0:'#7f8896',tb1:'#525a68',groove:'rgba(255,255,255,.1)',title:'#ffffff',lab:'#eef2f8',
     lcd0:'#0a2038',lcd1:'#030b16',on:'#76dcff',dim:'rgba(118,220,255,.11)',glow:'rgba(118,220,255,.7)',
     sp:['#3fa9ff','#76dcff','#e6f7ff'],peak:'#ffffff',sel:'#2f6fe0',btn0:'#b4bcc8',btn1:'#5b6371',ico:'#f4f8ff',icoOn:'#9fe6ff'},
};
const AMBER='rgba(255,193,107,.95)';
let S=null,app=null,root=null,theme='g',W=0,H=0,DPR=1,views=[],acc=0,listScroll=0,remain=false,osc=false,tab='fav',lastId=null,listenBase=0;

/* ---------- dibujo ---------- */
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r)}
function lin(g,y0,y1,a,b){const l=g.createLinearGradient(0,y0,0,y1);l.addColorStop(0,a);l.addColorStop(1,b);return l}
function metal(g,t,x,y,w,h,r=4){
  if(t.modern)r=Math.max(r,9);
  rr(g,x,y,w,h,r);g.fillStyle=lin(g,y,y+h,t.b0,t.b1);g.fill();
  if(t.modern){g.save();rr(g,x,y,w,h,r);g.clip();const gl=g.createLinearGradient(0,y,0,y+Math.min(h,60));gl.addColorStop(0,'rgba(255,255,255,.22)');gl.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gl;g.fillRect(x,y,w,Math.min(h,60));g.restore()}
  g.save();rr(g,x,y,w,h,r);g.clip();g.fillStyle=t.brush;for(let k=y+.5;k<y+h;k+=1.1)g.fillRect(x,k,w,.45);g.restore();
  rr(g,x+.35,y+.35,w-.7,h-.7,r);g.lineWidth=.7;g.strokeStyle=lin(g,y,y+h,t.hi,t.sh);g.stroke();
}
function well(g,t,x,y,w,h,r=2.2){
  if(t.modern)r=Math.min(Math.max(r,3.5),h/2);
  rr(g,x,y,w,h,r);g.fillStyle=lin(g,y,y+h,t.lcd0,t.lcd1);g.fill();
  g.save();rr(g,x,y,w,h,r);g.clip();g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=3;g.shadowOffsetY=1;g.lineWidth=2;g.strokeStyle='rgba(0,0,0,.9)';rr(g,x-1,y-1,w+2,h+2,r);g.stroke();g.restore();
  rr(g,x-.3,y-.3,w+.6,h+.6,r+.3);g.lineWidth=.6;g.strokeStyle=lin(g,y,y+h,t.sh,t.hi);g.stroke();
  if(t.modern&&h>9){g.save();rr(g,x,y,w,h,r);g.clip();g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.lineTo(x+w,y+h*.32);g.quadraticCurveTo(x+w*.5,y+h*.5,x,y+h*.42);g.closePath();
    g.fillStyle=lin(g,y,y+h*.5,'rgba(255,255,255,.13)','rgba(255,255,255,.02)');g.fill();g.restore()}
}
function button(g,t,x,y,w,h,on,round){
  if(t.modern){const r=round?Math.min(w,h)/2:Math.min(h/2,4.5);g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=on?0:2;g.shadowOffsetY=on?0:1;
    rr(g,x,y,w,h,r);g.fillStyle=on?lin(g,y,y+h,'#3d4552','#6d7685'):lin(g,y,y+h,t.btn0,t.btn1);g.fill();g.restore();
    g.save();rr(g,x,y,w,h,r);g.clip();g.fillStyle=lin(g,y,y+h*.55,'rgba(255,255,255,'+(on?.08:.38)+')','rgba(255,255,255,0)');g.fillRect(x,y,w,h*.55);g.restore();
    rr(g,x+.3,y+.3,w-.6,h-.6,r);g.lineWidth=.6;g.strokeStyle=on?'rgba(118,220,255,.55)':'rgba(255,255,255,.45)';g.stroke();return}
  g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=on?0:1.6;g.shadowOffsetY=on?0:.8;
  rr(g,x,y,w,h,2.6);g.fillStyle=on?lin(g,y,y+h,t.btn1,t.btn0):lin(g,y,y+h,t.btn0,t.btn1);g.fill();g.restore();
  rr(g,x+.3,y+.3,w-.6,h-.6,2.4);g.lineWidth=.6;g.strokeStyle=on?'rgba(0,0,0,.45)':lin(g,y,y+h,t.hi,t.sh);g.stroke();
}
function glowText(g,t,s,x,y,size,align='left',font=MONO,col){
  g.font=`600 ${size}px ${font}`;g.textAlign=align;g.textBaseline='middle';
  g.save();g.shadowColor=t.glow;g.shadowBlur=size*.6;g.fillStyle=col||t.on;g.fillText(s,x,y);g.restore();
}
function label(g,t,s,x,y,size=4.6,align='left',col){g.font=`700 ${size}px ${SANS}`;g.textAlign=align;g.textBaseline='middle';g.fillStyle=col||t.lab;g.fillText(s,x,y)}
function dot(g,t,x,y,r,on,col){g.save();if(on){g.shadowColor=col?AMBER:t.glow;g.shadowBlur=4}g.fillStyle=on?(col||t.icoOn):t.dim;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.restore()}
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg','-':'g'};
function seg7(g,t,d,x,y,w,h,dim){
  const k=w*.17,m=k/2,H2=h/2,P={a:[[x+m,y],[x+w-m,y],[x+w-k-m*.4,y+k],[x+k+m*.4,y+k]],d:[[x+k+m*.4,y+h-k],[x+w-k-m*.4,y+h-k],[x+w-m,y+h],[x+m,y+h]],
    g:[[x+m,y+H2],[x+k,y+H2-m],[x+w-k,y+H2-m],[x+w-m,y+H2],[x+w-k,y+H2+m],[x+k,y+H2+m]],
    f:[[x,y+m],[x+k,y+k+m*.4],[x+k,y+H2-m-.2],[x,y+H2-.3]],b:[[x+w,y+m],[x+w,y+H2-.3],[x+w-k,y+H2-m-.2],[x+w-k,y+k+m*.4]],
    e:[[x,y+H2+.3],[x+k,y+H2+m+.2],[x+k,y+h-k-m*.4],[x,y+h-m]],c:[[x+w,y+H2+.3],[x+w,y+h-m],[x+w-k,y+h-k-m*.4],[x+w-k,y+H2+m+.2]]};
  for(const s in P){const on=!dim&&(SEG[d]||'').includes(s);g.beginPath();P[s].forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();
    g.save();if(on){g.shadowColor=t.glow;g.shadowBlur=3}g.fillStyle=on?t.on:t.dim;g.fill();g.restore()}
}
// barra de título: plegar, recoger y cerrar
function titlebar(g,t,Wd,name,hits,acts){
  rr(g,0,0,Wd,13,{upperLeft:t.modern?9:4,upperRight:t.modern?9:4,lowerLeft:0,lowerRight:0});g.fillStyle=lin(g,0,13,t.tb0,t.tb1);g.fill();
  if(!t.modern){g.fillStyle=t.groove;for(let y=3.5;y<11;y+=1.6)g.fillRect(16,y,Wd-60,.6)}
  g.font=`800 5.6px ${SANS}`;const tw=g.measureText(name).width;
  if(!t.modern){rr(g,(Wd-tw)/2-6,2.2,tw+12,8.6,4.3);g.fillStyle=lin(g,2,11,t.tb1,t.tb0);g.fill()}
  label(g,t,name,Wd/2,6.6,5.6,'center',t.title);
  g.save();g.strokeStyle=t.title;g.lineWidth=1.1;g.lineCap='round';g.beginPath();g.moveTo(6,7);g.bezierCurveTo(7.5,3.5,9,3.5,10,6.5);g.bezierCurveTo(11,9.5,12.5,9.5,14,6);g.stroke();g.restore();
  [Wd-37,Wd-25,Wd-13].forEach((x,i)=>{button(g,t,x,2,10,9,false,true);g.strokeStyle=t.ico;g.lineWidth=.8;g.lineCap='round';g.beginPath();
    if(i===0){g.moveTo(x+3,8);g.lineTo(x+7,8)}if(i===1){g.moveTo(x+3,5.2);g.lineTo(x+7,5.2);g.moveTo(x+3,7.8);g.lineTo(x+7,7.8)}
    if(i===2){g.moveTo(x+3.2,4.6);g.lineTo(x+6.8,8.2);g.moveTo(x+6.8,4.6);g.lineTo(x+3.2,8.2)}g.stroke();
    hits.push({x:x-1,y:-2,w:12,h:19,f:acts[i]})});
}

/* ---------- estado que se lee de Onda ---------- */
const pad=n=>String(n).padStart(2,'0');
const fmt=s=>{s=Math.max(0,Math.round(s||0));const h=s/3600|0,m=s%3600/60|0;return h?`${h}:${pad(m)}:${pad(s%60)}`:`${m}:${pad(s%60)}`};
function rows(){
  const L=app.lists();
  if(tab==='fav')return L.fav.map(it=>[it.kind==='pod'?`${it.pname?it.pname+' · ':''}${it.name}`:it.name,it.kind==='pod'||it.kind==='file'?(it.dur?fmt(it.dur):'—'):'DIR']);
  if(tab==='pod')return L.pod.map(x=>[`${x.ep.pname?x.ep.pname+' · ':''}${x.ep.name}`,x.left?fmt(x.left):'—']);
  return L.mus.map(f=>[f.name,f.dur?fmt(f.dur):'—']);
}
function curIndex(){const L=app.lists(),c=app.cur();if(!c)return -1;const l=tab==='fav'?L.fav:tab==='pod'?L.pod.map(x=>x.ep):L.mus;return l.findIndex(x=>x.id===c.id)}

/* ---------- ventana principal (275 × 116) ---------- */
function drawMain(g,t,hits){
  const Wd=275,Hd=116,c=app.cur(),k=app.kind(),playing=app.playing(),live=!!c&&k==='radio',p=app.pos();
  metal(g,t,0,0,Wd,Hd,4);
  titlebar(g,t,Wd,t.name,hits,[close,()=>{const v=!(app.opt('clEq')??true)&&!(app.opt('clList')??true);app.setOpt('clEq',v);app.setOpt('clList',v);layout()},close]);
  well(g,t,8,18,96,46);
  g.save();g.shadowColor=t.glow;g.shadowBlur=3;g.fillStyle=t.on;
  if(playing){g.beginPath();g.moveTo(13,25);g.lineTo(18.5,28.5);g.lineTo(13,32);g.fill()}
  else if(c){g.fillRect(13,25,2,7);g.fillRect(16.5,25,2,7)}else g.fillRect(13,25.5,6,6);g.restore();
  // tiempo: en la radio, lo que llevas escuchando; si no, la posición (o lo que queda)
  if(c?.id!==lastId){lastId=c?.id;listenBase=S.listen}
  const rem=remain&&!live&&p.d>0,tt=Math.floor(live?S.listen-listenBase:rem?p.d-p.t:p.t),mm=Math.floor(tt/60)%100,ss=Math.max(0,tt)%60;
  if(rem)seg7(g,t,'-',26,23.5,9,14);
  [mm/10|0,mm%10].forEach((d,i)=>seg7(g,t,String(d),38+i*12.5,23.5,9.5,15,!c));
  g.save();if(c){g.shadowColor=t.glow;g.shadowBlur=3}g.fillStyle=c?t.on:t.dim;g.beginPath();g.arc(64.5,28,1.1,0,7);g.arc(64.5,34,1.1,0,7);g.fill();g.restore();
  [ss/10|0,ss%10].forEach((d,i)=>seg7(g,t,String(d),69+i*12.5,23.5,9.5,15,!c));
  hits.push({x:24,y:21,w:78,h:20,f:()=>{remain=!remain}});
  // analizador u osciloscopio, con lo que suena (o su huella; si no se puede analizar, una animación)
  const ax=12,ay=43,aw=88,ah=18,N=24,bw=aw/N;
  if(!osc){for(let i=0;i<N;i++){const j=Math.floor(Math.pow(i/N,1.5)*56),v=playing?Math.min(1,(S.bins[j]+S.bins[j+1])/2*1.15):0;
      const st=views.st||(views.st={b:new Float32Array(N),p:new Float32Array(N)});st.b[i]=Math.max(v,st.b[i]-.05);st.p[i]=Math.max(st.b[i],st.p[i]-.012);
      const x=ax+i*bw+.4,gr=g.createLinearGradient(0,ay+ah,0,ay);gr.addColorStop(0,t.sp[0]);gr.addColorStop(.55,t.sp[1]);gr.addColorStop(1,t.sp[2]);
      g.fillStyle=t.dim;g.fillRect(x,ay,bw-.9,ah);g.fillStyle=gr;g.fillRect(x,ay+ah-st.b[i]*ah,bw-.9,st.b[i]*ah);
      g.fillStyle=t.peak;g.fillRect(x,ay+ah-st.p[i]*ah-.8,bw-.9,.8)}}
  else{g.save();g.shadowColor=t.glow;g.shadowBlur=3;g.strokeStyle=t.on;g.lineWidth=.9;g.beginPath();
    for(let x=0;x<=aw;x++){const a=playing?(S.bins[(x*.5|0)%48]-.35)*Math.sin(x*.42+S.t*9)*1.4:0;const y=ay+ah/2+Math.max(-1,Math.min(1,a))*ah*.45;x?g.lineTo(ax+x,y):g.moveTo(ax+x,y)}g.stroke();g.restore()}
  hits.push({x:ax,y:ay,w:aw,h:ah,f:()=>{osc=!osc;app.setOpt('clOsc',osc)}});
  // el título que se desplaza
  well(g,t,108,18,159,14);
  const tx=app.text(),title=(tx.busy?tx.state+' · ':'')+[tx.title,tx.sub].filter(Boolean).join(' · ')+'     ✦     ';
  g.save();rr(g,109,19,157,12,2);g.clip();g.font=`600 7.2px ${MONO}`;const L=Math.max(1,g.measureText(title).width),off=(S.t*16)%L;
  glowText(g,t,title,111-off,25.4,7.2);glowText(g,t,title,111-off+L,25.4,7.2);g.restore();
  // kbps y luces
  well(g,t,108,36,22,11);glowText(g,t,live&&c?.bitrate>0?String(c.bitrate):'—',119,41.7,6.6,'center');label(g,t,'kbps',133,41.8,4.6);
  const lamp=(x,w,lab,on)=>{well(g,t,x,36,w,11);dot(g,t,x+4.6,41.5,1.6,on);g.font=`700 4.4px ${SANS}`;g.textAlign='left';g.textBaseline='middle';
    g.save();if(on){g.shadowColor=t.glow;g.shadowBlur=3}g.fillStyle=on?t.on:t.dim;g.fillText(lab,x+8,41.8);g.restore()};
  lamp(165,47,'DIRECTO',live&&!!c);lamp(216,51,'EN DISCO',!!c&&app.local());
  // volumen y balance (en iPhone, una web no puede cambiarlos: se ven, pero no se mueven)
  const sl=(x,w,v,lab,set)=>{well(g,t,x,52.5,w,5,2.5);rr(g,x+1,53.5,(w-2)*v,3,1.5);g.fillStyle=lin(g,53,57,t.on,t.dim);g.globalAlpha=.55;g.fill();g.globalAlpha=1;
    const kx=x+(w-12)*v;button(g,t,kx,50.8,12,8.4);g.fillStyle=t.sh;for(let q=0;q<3;q++)g.fillRect(kx+4.2+q*1.5,52.8,.5,4.4);label(g,t,lab,x,62.5,4.2);
    if(set)hits.push({x:x-4,y:48,w:w+8,h:13,drag:true,f:ex=>set(Math.max(0,Math.min(1,(ex-x-6)/(w-12))))})};
  sl(108,70,app.vol()/100,'VOL',app.ios?null:v=>app.setVol(Math.round(v*100)));
  sl(182,36,((app.opt('bal')||0)+1)/2,'BAL',v=>app.setOpt('bal',Math.round((v*2-1)*10)/10));
  const tog=(x,lab,on,f)=>{button(g,t,x,51,22,10,!on);dot(g,t,x+4,56,1.3,on);label(g,t,lab,x+7,56.2,4.6);hits.push({x:x-1,y:46,w:24,h:19,f})};
  tog(222,'EQ',app.opt('clEq')??true,()=>{app.setOpt('clEq',!(app.opt('clEq')??true));layout()});
  tog(246,'LISTA',app.opt('clList')??true,()=>{app.setOpt('clList',!(app.opt('clList')??true));layout()});
  // posición
  well(g,t,9,68,257,9,4.5);
  if(live||!(p.d>0)){glowText(g,t,live?'EN DIRECTO':'',137.5,72.6,4.8,'center',SANS)}
  else{const pos=Math.min(1,p.t/p.d);rr(g,10.5,70.5,254*pos,4,2);g.fillStyle=t.on;g.globalAlpha=.45;g.fill();g.globalAlpha=1;
    const kx=9+(257-30)*pos;button(g,t,kx,66.5,30,12);g.fillStyle=t.sh;for(let q=0;q<3;q++)g.fillRect(kx+12+q*2.2,69,.6,7);
    hits.push({x:9,y:64,w:257,h:16,drag:true,f:ex=>app.seek(Math.max(0,Math.min(1,(ex-24)/227))*p.d)})}
  // botones de transporte
  const P={prev:()=>app.prev(),play:()=>{if(!playing)app.toggle()},pause:()=>{if(playing||c)app.toggle()},stop:()=>app.stop(),next:()=>app.next()};
  ['prev','play','pause','stop','next'].forEach((key,i)=>{const x=10+i*25,y=85,on=(key==='play'&&playing)||(key==='pause'&&!playing&&!!c);
    if(t.modern)button(g,t,x+1.75,y-.5,20,20,on,true);else button(g,t,x,y,23.5,19,on);
    const cx=x+11.75,cy=y+9.5;g.save();g.fillStyle=on?t.icoOn:t.ico;if(on){g.shadowColor=t.glow;g.shadowBlur=3}g.beginPath();
    if(key==='play'){g.moveTo(cx-3,cy-4.5);g.lineTo(cx+4.5,cy);g.lineTo(cx-3,cy+4.5)}
    if(key==='pause'){g.rect(cx-3.6,cy-4.2,2.6,8.4);g.rect(cx+1,cy-4.2,2.6,8.4)}
    if(key==='stop'){g.roundRect(cx-3.8,cy-3.8,7.6,7.6,1)}
    if(key==='prev'){g.rect(cx-4.6,cy-4.2,1.6,8.4);g.moveTo(cx+4.4,cy-4.2);g.lineTo(cx-2.6,cy);g.lineTo(cx+4.4,cy+4.2)}
    if(key==='next'){g.rect(cx+3,cy-4.2,1.6,8.4);g.moveTo(cx-4.4,cy-4.2);g.lineTo(cx+2.6,cy);g.lineTo(cx-4.4,cy+4.2)}
    g.fill();g.restore();hits.push({x,y,w:23.5,h:19,f:P[key]})});
  // ♥: guardar en Favoritas
  const fav=!!c&&app.isFav();
  if(t.modern)button(g,t,139,85,20,20,fav,true);else button(g,t,138,86,22,17,fav);
  g.fillStyle=fav?'#ff4f86':'#ff9dbb';g.globalAlpha=c?1:.4;g.beginPath();const hx=149,hy=94.3;g.moveTo(hx,hy+3.8);g.bezierCurveTo(hx-6,hy-.5,hx-3.2,hy-5,hx,hy-2);g.bezierCurveTo(hx+3.2,hy-5,hx+6,hy-.5,hx,hy+3.8);g.fill();g.globalAlpha=1;
  hits.push({x:138,y:85,w:22,h:20,f:()=>{if(c)app.toggleFav()}});
  // aleatorio y repetir (tu música)
  const tg=(x,w,lab,on,f)=>{button(g,t,x,87,w,15,on);dot(g,t,x+5,94.5,1.5,on);label(g,t,lab,x+9,94.7,5.4);hits.push({x,y:86,w,h:17,f})};
  tg(166,46,'ALEAT',!!app.opt('shuffle'),()=>app.setOpt('shuffle',!app.opt('shuffle')));
  tg(215,52,'REPETIR',!!app.opt('repeat'),()=>app.setOpt('repeat',!app.opt('repeat')));
  label(g,t,'ONDA',263,110,4.4,'right',t.sh);
}
/* ---------- ecualizador (275 × 116): de verdad donde el sonido pasa por el navegador; si no, «SOLO VISUAL» ---------- */
const BANDS=['60','170','310','600','1K','3K','6K','12K','14K','16K'];
function drawEq(g,t,hits){
  const Wd=275,Hd=116;metal(g,t,0,0,Wd,Hd,4);
  titlebar(g,t,Wd,'ECUALIZADOR',hits,[()=>{app.setOpt('clEq',false);layout()},()=>{app.setOpt('clEq',false);layout()},()=>{app.setOpt('clEq',false);layout()}]);
  const on=app.opt('eqOn')??true,eq=app.opt('eq10')||Array(10).fill(0),live=app.eqLive();
  button(g,t,9,17,24,12,on);dot(g,t,13.5,23,1.4,on);label(g,t,'ON',17,23.2,4.8);hits.push({x:9,y:15,w:24,h:16,f:()=>app.setOpt('eqOn',!on)});
  well(g,t,37,16,121,15);
  g.save();g.strokeStyle=t.dim;g.lineWidth=.5;g.beginPath();g.moveTo(39,23.5);g.lineTo(156,23.5);g.stroke();
  if(on){g.shadowColor=t.glow;g.shadowBlur=3}g.strokeStyle=on?t.on:t.dim;g.lineWidth=.9;g.beginPath();
  for(let x=0;x<=114;x++){const f=x/114*9,i=Math.floor(f),u=f-i,a=eq[i],b=eq[Math.min(9,i+1)],v=a+(b-a)*(u*u*(3-2*u)),y=23.5-v*.5;x?g.lineTo(40+x,y):g.moveTo(40+x,y)}g.stroke();g.restore();
  // la luz dice si el ecualizador actúa sobre lo que suena
  well(g,t,162,17,56,12);
  if(live&&on){dot(g,t,166.5,23,1.5,true);glowText(g,t,'ACTÚA',171,23.3,4.6,'left',SANS)}
  else{dot(g,t,166.5,23,1.5,true,AMBER);g.save();g.shadowColor=AMBER;g.shadowBlur=3;g.fillStyle=AMBER;g.font=`700 4.4px ${SANS}`;g.textAlign='left';g.textBaseline='middle';g.fillText(on?'SOLO VISUAL':'APAGADO',170.5,23.3);g.restore()}
  hits.push({x:162,y:15,w:56,h:16,f:()=>app.msg(live?'El ecualizador actúa sobre lo que suena.':'Aquí el ecualizador solo se ve: el sonido de esta emisora o de este dispositivo no pasa por Onda (en iPhone, nunca).')});
  button(g,t,222,17,44,12);label(g,t,'RESTABLECER',244,23.2,4,'center');hits.push({x:222,y:15,w:44,h:16,f:()=>{app.setOpt('eq10',Array(10).fill(0));app.setOpt('eqPre',0)}});
  label(g,t,'+12',44,40,4.2,'right');label(g,t,'0',44,70,4.2,'right');label(g,t,'−12',44,100,4.2,'right');
  g.fillStyle=t.sh;g.globalAlpha=.35;g.fillRect(47,70,222,.5);g.globalAlpha=1;
  const slider=(x,v,lab,set)=>{
    const top=38,h=64,mid=top+h/2;well(g,t,x+3.5,top,6,h,3);
    const cy=mid-v/12*(h/2-6),gr=g.createLinearGradient(0,top+h,0,top);gr.addColorStop(0,t.sp[0]);gr.addColorStop(.6,t.sp[1]);gr.addColorStop(1,t.sp[2]);
    g.save();g.globalAlpha=on?.85:.3;g.fillStyle=gr;rr(g,x+5,Math.min(cy,mid),3,Math.abs(cy-mid),1.5);g.fill();g.restore();
    button(g,t,x,cy-4.5,13,9);g.fillStyle=t.sh;g.fillRect(x+2.5,cy-.3,8,.6);label(g,t,lab,x+6.5,108.5,4.4,'center');
    hits.push({x:x-3,y:top-5,w:19,h:h+10,drag:true,f:(ex,ey)=>set(Math.max(-12,Math.min(12,Math.round((mid-ey)/(h/2-6)*12))))});
  };
  slider(14,app.opt('eqPre')||0,'PRE',v=>app.setOpt('eqPre',v));
  BANDS.forEach((lab,i)=>slider(58+i*21,eq[i],lab,v=>{const e=(app.opt('eq10')||Array(10).fill(0)).slice();e[i]=v;app.setOpt('eq10',e)}));
}
/* ---------- lista (275 × N): Favoritas, Podcasts pendientes y Mi música ---------- */
function drawList(g,t,hits,Hd,cv){
  const Wd=275;metal(g,t,0,0,Wd,Hd,4);
  titlebar(g,t,Wd,'LISTA · '+({fav:'FAVORITAS',pod:'PODCASTS',mus:'MI MÚSICA'}[tab]),hits,[()=>{app.setOpt('clList',false);layout()},()=>{app.setOpt('clList',false);layout()},()=>{app.setOpt('clList',false);layout()}]);
  [['fav','Favoritas'],['pod','Podcasts'],['mus','Mi música']].forEach(([k,lab],i)=>{const x=8+i*68,on=tab===k;button(g,t,x,17,66,12,on);label(g,t,lab,x+33,23.2,5,'center',on?t.icoOn:t.lab);
    hits.push({x,y:15,w:66,h:16,f:()=>{tab=k;listScroll=0;app.setOpt('clTab',k)}})});
  const lx=8,ly=33,lw=250,lh=Hd-33-24;well(g,t,lx,ly,lw+10,lh);
  const R=rows(),RH=11,vis=Math.max(1,Math.floor((lh-4)/RH)),maxS=Math.max(0,R.length-vis),ci=curIndex();
  listScroll=Math.max(0,Math.min(maxS,listScroll));cv._max=maxS;
  g.save();rr(g,lx+1,ly+1,lw-1,lh-2,2);g.clip();
  if(!R.length)label(g,t,tab==='fav'?'Aún no tienes favoritas: toca ♥ en lo que suena.':tab==='pod'?'No hay episodios pendientes de los podcasts que sigues.':'Añade canciones desde la biblioteca, en «Archivos».',lx+lw/2,ly+lh/2,5,'center',t.on);
  R.forEach((r,i)=>{const y=ly+3+(i-listScroll)*RH;if(y<ly-RH||y>ly+lh)return;const on=i===ci;
    if(on){rr(g,lx+2,y,lw-3,RH-1,2);g.fillStyle=t.sel;g.fill()}
    g.font=`500 6.4px ${MONO}`;let s=`${i+1}. ${r[0]}`;while(g.measureText(s).width>lw-46&&s.length>4)s=s.slice(0,-2)+'…';
    if(on){g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';g.fillText(s,lx+5,y+5.2);g.textAlign='right';g.fillText(r[1],lx+lw-5,y+5.2)}
    else{glowText(g,t,s,lx+5,y+5.2,6.4,'left');glowText(g,t,r[1],lx+lw-5,y+5.2,6.4,'right')}
    hits.push({x:lx,y,w:lw,h:RH,f:()=>app.playIn(tab,i)})});
  g.restore();
  const sx=lx+lw+1.5,th=Math.max(14,(lh-6)*vis/Math.max(vis,R.length)),ty=ly+3+(lh-6-th)*(maxS?listScroll/maxS:0);button(g,t,sx,ty,7,th);
  hits.push({x:sx-3,y:ly,w:12,h:lh,drag:true,f:(ex,ey)=>{listScroll=Math.round((ey-ly)/lh*maxS)}});
  hits.push({x:lx,y:ly,w:lw,h:lh,swipe:true});
  const by=Hd-19,acts=[['+ Añadir',()=>app.add(tab)],['Biblioteca',()=>{close();app.library(tab)}],['Volver',close]];
  acts.forEach(([lab,f],i)=>{const x=8+i*45;button(g,t,x,by,43,14);label(g,t,lab,x+21.5,by+7.2,5,'center');hits.push({x,y:by-1,w:43,h:16,f})});
  well(g,t,146,by,121,14);
  const tot=tab==='fav'?`${R.length} emisora${R.length===1?'':'s'}`:`${R.length} · ${fmt(tab==='pod'?app.lists().pod.reduce((a,x)=>a+(x.left||0),0):app.lists().mus.reduce((a,f)=>a+(f.dur||0),0))}`;
  glowText(g,t,tot,206.5,by+7.3,6.4,'center');
}

/* ---------- montaje ---------- */
function mk(parent,kind,cssW,h){
  const cv=document.createElement('canvas'),k=cssW/275;
  cv.width=Math.round(cssW*DPR);cv.height=Math.round(h*k*DPR);cv.style.width=cssW+'px';cv.style.height=h*k+'px';cv.setAttribute('aria-hidden','true');
  Object.assign(cv,{_kind:kind,_k:k,_h:h,_hits:[]});parent.appendChild(cv);views.push(cv);
  const at=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*275,(e.clientY-r.top)/r.height*h]};
  let drag=null,sw=null;
  cv.addEventListener('pointerdown',e=>{const [x,y]=at(e);const hh=cv._hits.find(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h);if(!hh)return;
    if(hh.drag){drag=hh;hh.f(x,y);cv.setPointerCapture(e.pointerId);return}
    // en la lista: deslizar el dedo la desplaza; tocar sin moverlo pone la fila
    const row=cv._hits.find(q=>q.f&&!q.drag&&!q.swipe&&x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h);
    if(hh.swipe||kind==='list'&&row&&row.h===11){sw={y,s:listScroll,row,moved:false};cv.setPointerCapture(e.pointerId);return}
    hh.f(x,y);draw(true)});
  cv.addEventListener('pointermove',e=>{const [x,y]=at(e);if(drag){drag.f(x,y);draw(true);return}
    if(sw){const d=(sw.y-y)/11;if(Math.abs(sw.y-y)>4)sw.moved=true;if(sw.moved){listScroll=Math.round(sw.s+d);draw(true)}}});
  cv.addEventListener('pointerup',()=>{if(sw&&!sw.moved&&sw.row){sw.row.f();draw(true)}drag=null;sw=null});
  cv.addEventListener('pointercancel',()=>{drag=null;sw=null});
  cv.addEventListener('wheel',e=>{if(kind!=='list')return;e.preventDefault();listScroll+=Math.sign(e.deltaY);draw(true)},{passive:false});
}
function layout(){
  if(!root||root.hidden)return;
  const r=root.getBoundingClientRect(),cs=getComputedStyle(root);
  W=r.width-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);H=r.height-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);if(W<50||H<50)return;
  DPR=Math.min(3,devicePixelRatio||1);views=[];
  const A=root.querySelector('.clA'),B=root.querySelector('.clB');A.innerHTML='';B.innerHTML='';
  const eq=app.opt('clEq')??true,list=app.opt('clList')??true,gap=4,land=W>H*1.15;
  root.classList.toggle('land',land);
  if(land){
    const k=Math.min((H-gap-56)/(eq?232:116),(W-gap)/(list?550:275),2.4),w=275*k;   // abajo queda sitio para «Letra» y el interruptor de color
    mk(A,'main',w,116);if(eq)mk(A,'eq',w,116);
    if(list)mk(B,'list',w,(eq?232:116)+gap/k);
  }else{
    const k=Math.min(W/275,list?(H*.66)/(eq?232:116):H/(eq?232:116),2.4),w=275*k;
    mk(A,'main',w,116);if(eq)mk(A,'eq',w,116);
    if(list){const hu=Math.max(80,(H-(eq?232:116)*k-gap*(eq?2:1))/k);mk(A,'list',w,hu)}
  }
  draw(true);
}
function draw(now){
  if(!root||root.hidden)return;
  const t=TH[theme];
  for(const cv of views){const g=cv.getContext('2d');g.setTransform(cv._k*DPR,0,0,cv._k*DPR,0,0);g.clearRect(0,0,275,cv._h);cv._hits=[];
    if(cv._kind==='main')drawMain(g,t,cv._hits);else if(cv._kind==='eq')drawEq(g,t,cv._hits);else drawList(g,t,cv._hits,cv._h,cv)}
}
function build(){
  root=document.createElement('div');root.id='clasica';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Carátula Clásica');
  root.innerHTML=`<button class="clX" aria-label="Volver al reproductor"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg><span>Volver</span></button><button class="clLy" data-letra hidden aria-label="Letra" title="Letra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg></button><button class="finSw" role="switch" aria-label="Color de la carátula"><span>Grafito</span><i aria-hidden="true"></i><span>Metal</span></button><div class="clA"></div><div class="clB"></div>
    <div class="clsr"><button data-cl="close">Volver al reproductor</button><button data-cl="prev">Anterior</button><button data-cl="toggle">Reproducir o pausar</button><button data-cl="next">Siguiente</button></div>`;
  document.body.append(root);
  root.querySelector('.clX').addEventListener('click',close);
  root.querySelector('.finSw').addEventListener('click',()=>{theme=theme==='m'?'g':'m';app.setOpt('clFin',theme);paintFin();draw(true)});
  root.querySelector('.clsr').addEventListener('click',e=>{const b=e.target.closest('[data-cl]');if(!b)return;const a=b.dataset.cl;if(a==='close')close();else app[a]()});
  new ResizeObserver(()=>layout()).observe(root);
}
function close(){window.OndaClasica.close()}
function paintFin(){root.classList.toggle('metal',theme==='m');const b=root.querySelector('.finSw');b.setAttribute('aria-checked',String(theme==='m'));b.classList.toggle('on',theme==='m')}
window.OndaClasica={
  open:false,
  init(state,api){S=state;app=api;build()},
  show(th){theme=th==='m'||th==='g'?th:(app.opt('clFin')==='m'?'m':'g');tab=app.opt('clTab')||'fav';osc=!!app.opt('clOsc');
    this.open=true;paintFin();root.hidden=false;layout();app.theme()},
  close(){if(!this.open)return;this.open=false;root.hidden=true;views=[];root.querySelector('.clA').innerHTML='';root.querySelector('.clB').innerHTML='';app.theme()},
  // a 30 imágenes por segundo: suficiente para el analizador y ahorra batería
  draw(dt){if(!this.open)return;acc+=dt;if(acc<1/30)return;acc=0;draw()},
};
})();
