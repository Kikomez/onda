// Onda · carátula «Casete portátil» (negro y aluminio): un reproductor de casete de bolsillo de diseño propio (sin marcas
// reales). Por la ventana se ve la casete, con la etiqueta escrita a bolígrafo (álbum o emisora, artista y canción) y la
// cinta pasando de un carrete al otro según lo escuchado; en la radio, una cara de 45 minutos que se da la vuelta.
// Las cuatro teclas del canto se hunden de verdad (▶ se queda abajo mientras suena) y hacen «clac».
// Para no gastar batería, el aparato y la casete se dibujan una vez; cada imagen sólo redibuja lo que se mueve.
(function(){
'use strict';
const TAU=Math.PI*2,RH=9.4,RMAX=19.6,XL=29.1,XR=71.6,YR=24.6,HOLE=6.6,SIDE=45*60;
const HAND='"Bradley Hand","Noteworthy","Segoe Print","Caveat","Comic Sans MS",cursive';
const DW=112,DH=82,DEP=30,TILT=.5,TOP=DEP*TILT;
const KEYS=[['stop','■'],['rew','◀◀'],['play','▶'],['ff','▶▶']];
const FIN={
  aluminio:{top:['#d9dce1','#b9bdc4'],front:['#c9ccd2','#8f949c'],lid:['#bfc3c9','#8b9098'],brush:.03,edge:'rgba(255,255,255,.75)',ink:'#2a2d33',ink2:'#41454c',
       kTop:['#c9cdd3','#f6f7f9'],kFront:['#b8bdc4','#80858d'],kEdge:'rgba(255,255,255,.85)',kSym:'#2f333a',kSymHi:'rgba(255,255,255,.55)',kOn:'#1f6a2e',bg:'#16130f'},
  negro:{top:['#36393e','#24262a'],front:['#26282c','#121315'],lid:['#1f2124','#0f1012'],brush:.012,edge:'rgba(255,255,255,.28)',ink:'#c9cdd4',ink2:'#8d929a',
       kTop:['#3d4046','#5b5f66'],kFront:['#2a2c31','#141518'],kEdge:'rgba(255,255,255,.32)',kSym:'#d6dae0',kSymHi:'rgba(0,0,0,.6)',kOn:'#5dff7a',bg:'#110f0d'}};
let app=null,S=null,root=null,cv=null,g=null,F=FIN.negro,fin='negro',W=0,H=0,DPR=1,L={},acc=0;
let devCache=null,casCache=null,casKey='',hits=[],hold=null,ac=null;
const st={p:0,side:'A',rot:[0,0],keys:{stop:0,rew:0,play:0,ff:0},flip:0,lastP:0,radioBase:null,lastId:null};

/* ---------- texturas ---------- */
function noise(n,a){const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),d=x.createImageData(n,n);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=a}x.putImageData(d,0,0);return c}
let N1=null,N2=null;
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r)}
function screw(g,x,y,r){
  const sg=g.createRadialGradient(x-r*.3,y-r*.35,0,x,y,r);sg.addColorStop(0,'#f4f5f7');sg.addColorStop(.55,'#a7abb2');sg.addColorStop(1,'#4b4f56');
  g.fillStyle='rgba(0,0,0,.55)';g.beginPath();g.arc(x+.15,y+.25,r*1.12,0,TAU);g.fill();
  g.fillStyle=sg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  g.strokeStyle='rgba(30,32,36,.85)';g.lineWidth=r*.28;g.lineCap='round';g.beginPath();g.moveTo(x-r*.55,y);g.lineTo(x+r*.55,y);g.moveTo(x,y-r*.55);g.lineTo(x,y+r*.55);g.stroke();
}
function reel(g,x,y,rp,rh,ang){
  if(rp>rh+.05){
    const tg=g.createRadialGradient(x,y,rh,x,y,rp);tg.addColorStop(0,'#2a1c14');tg.addColorStop(.7,'#3d2a1e');tg.addColorStop(1,'#4a3424');
    g.fillStyle=tg;g.beginPath();g.arc(x,y,rp,0,TAU);g.fill();
    // anillos finos del bobinado y un brillo que no gira (la luz está quieta)
    g.save();g.beginPath();g.arc(x,y,rp,0,TAU);g.clip();
    for(let r=rh+.3;r<rp;r+=.35){g.strokeStyle=`rgba(${(r*37|0)%2?'255,230,200,.05':'0,0,0,.12'})`;g.lineWidth=.12;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke()}
    const sh=g.createLinearGradient(x-rp,y-rp,x+rp,y+rp);sh.addColorStop(.3,'rgba(255,220,180,0)');sh.addColorStop(.5,'rgba(255,220,180,.16)');sh.addColorStop(.7,'rgba(255,220,180,0)');
    g.fillStyle=sh;g.fillRect(x-rp,y-rp,rp*2,rp*2);g.restore();
  }
  // cubo blanco con seis dientes por dentro
  const hg=g.createRadialGradient(x-rh*.3,y-rh*.3,0,x,y,rh);hg.addColorStop(0,'#fbfbf8');hg.addColorStop(1,'#cfcfc8');
  g.fillStyle=hg;g.beginPath();g.arc(x,y,rh,0,TAU);g.fill();
  g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=.15;g.stroke();
  g.fillStyle='#1b1b1e';g.beginPath();g.arc(x,y,rh*.62,0,TAU);g.fill();
  g.save();g.translate(x,y);g.rotate(ang);g.fillStyle='#ecebe5';
  for(let i=0;i<6;i++){g.rotate(TAU/6);g.beginPath();g.moveTo(-rh*.12,-rh*.63);g.lineTo(rh*.12,-rh*.63);g.lineTo(rh*.08,-rh*.38);g.lineTo(-rh*.08,-rh*.38);g.closePath();g.fill()}
  // una marca en el cubo para que se note el giro
  g.fillStyle='rgba(0,0,0,.25)';g.fillRect(-rh*.05,rh*.66,rh*.1,rh*.25);
  g.restore();
}
function pen(g,txt,x,y,size,ang,seed){
  g.save();g.translate(x,y);g.rotate(ang);g.font=`600 ${size}px ${HAND}`;g.textBaseline='alphabetic';
  let cx=0;const words=txt.split(' ');
  words.forEach((w,i)=>{const j=Math.sin(seed*7.3+i*2.1);g.save();g.translate(cx,j*size*.05);g.rotate(j*.02);
    g.fillStyle='rgba(28,52,160,.9)';g.fillText(w,0,0);g.fillStyle='rgba(28,52,160,.25)';g.fillText(w,.06,.05);g.restore();
    cx+=g.measureText(w+' ').width});
  g.restore();
}

// a bolígrafo, encogiendo la letra si el texto no cabe en el renglón
function penFit(g,txt,x,y,size,ang,seed,maxW){
  txt=String(txt||'').trim();if(!txt)return;
  g.font=`600 ${size}px ${HAND}`;let s=size;while(g.measureText(txt).width>maxW&&s>3){s*=.93;g.font=`600 ${s}px ${HAND}`}
  if(g.measureText(txt).width>maxW){while(txt.length>4&&g.measureText(txt+'…').width>maxW)txt=txt.slice(0,-1);txt+='…'}
  pen(g,txt,x,y,s,ang,seed);
}
const st_smoke=true;
function cassetteBase(g,l1,l2){
  const L=58,T=40;   // la cinta tiene 100,4 × 63,8 mm
  // la cinta: 45 min por cara; radios del bobinado (conserva el área)
  const rh=RH,rmax=RMAX,p=st.p,left=Math.sqrt(rh*rh+(1-p)*(rmax*rmax-rh*rh)),right=Math.sqrt(rh*rh+p*(rmax*rmax-rh*rh));
  g.save();
  // sombra sobre la mesa
  // la carcasa
  rr(g,0,0,100.4,63.8,3.2);
  const cg=g.createLinearGradient(0,0,0,63.8);
  if(st_smoke){cg.addColorStop(0,'rgba(58,60,66,.97)');cg.addColorStop(1,'rgba(22,23,27,.98)')}else{cg.addColorStop(0,'#2c2d31');cg.addColorStop(1,'#111214')}
  g.fillStyle=cg;g.fill();
  g.save();rr(g,0,0,100.4,63.8,3.2);g.clip();g.globalAlpha=.6;g.drawImage(N1,0,0,100.4,63.8);g.globalAlpha=1;
  // estrías de agarre en los costados
  g.strokeStyle='rgba(255,255,255,.05)';g.lineWidth=.3;for(let y=10;y<44;y+=1.2){g.beginPath();g.moveTo(1.5,y);g.lineTo(5,y);g.moveTo(95.4,y);g.lineTo(98.9,y);g.stroke()}
  g.restore();
  g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=.35;rr(g,.3,.3,99.8,63.2,3);g.stroke();
  // la parte baja (trapecio con las aberturas por donde pasa la cinta)
  g.beginPath();g.moveTo(12,63.8);g.lineTo(16.5,51);g.lineTo(83.9,51);g.lineTo(88.4,63.8);g.closePath();
  g.fillStyle='rgba(255,255,255,.035)';g.fill();g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=.35;g.stroke();
  g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=.25;g.beginPath();g.moveTo(16.7,51.3);g.lineTo(83.7,51.3);g.stroke();
  // la cinta por abajo, entre las guías
  g.fillStyle='#3b2a1f';g.fillRect(18,60.1,64.4,1);
  for(const [x,w] of [[20,6],[31,7],[46.7,7],[62.4,7],[74.4,6]]){g.fillStyle='#050506';rr(g,x,58,w,4.4,.8);g.fill();g.fillStyle='#4a3424';g.fillRect(x,60.1,w,1)}
  g.fillStyle='#d9d4c8';rr(g,48.2,58.9,4,1.2,.4);g.fill();   // fieltro de presión
  // agujeros de guía
  for(const x of [27.5,72.9]){g.fillStyle='#000';g.beginPath();g.arc(x,56.6,1.25,0,TAU);g.fill()}
  // la etiqueta (papel con su diseño, recortada alrededor de la ventana)
  g.save();rr(g,4.5,3.2,91.4,45,2.2);g.clip();
  g.fillStyle='#efe9dc';g.fillRect(4.5,3.2,91.4,45);g.globalAlpha=.55;g.drawImage(N2,4.5,3.2,91.4,45);g.globalAlpha=1;
  // franja de colores y datos impresos (diseño propio)
  const band=[['#d8452f',0],['#f0a03a',1.8],['#2c6db0',3.6]];band.forEach(([c,o])=>{g.fillStyle=c;g.fillRect(4.5,31.5+o,91.4,1.5)});
  g.fillStyle='#24252a';g.font='800 7.5px Helvetica,Arial,sans-serif';g.fillText('90',80.5,46.2);
  g.font='700 2.3px Helvetica,Arial,sans-serif';g.fillStyle='#55585f';g.fillText('MIN · 2 × 45',80.7,40.8);g.fillText('NORMAL POSITION · IEC I',7,45.8);
  // círculo de la cara
  g.strokeStyle='#24252a';g.lineWidth=.45;g.beginPath();g.arc(10.2,9.5,3.3,0,TAU);g.stroke();g.fillStyle='#24252a';g.font='800 4.6px Helvetica,Arial,sans-serif';g.textAlign='center';g.fillText(st.side,10.2,11.2);g.textAlign='left';
  // renglones para escribir
  g.strokeStyle='rgba(60,70,110,.28)';g.lineWidth=.18;for(const y of [9.3,15.4]){g.beginPath();g.moveTo(16,y);g.lineTo(93,y);g.stroke()}
  // lo escrito a mano
  penFit(g,l1,17,8.6,5.6,-.018,1,75);
  penFit(g,l2,18.5,14.7,5,.012,2,73);
  g.restore();
  // los cinco tornillos
  for(const [x,y] of [[3.6,3.6],[96.8,3.6],[3.6,60.2],[96.8,60.2],[50.2,55]])screw(g,x,y,1.45);
  // brillo general del plástico, de la luz de la ventana de la habitación
  g.save();rr(g,0,0,100.4,63.8,3.2);g.clip();
  const lg=g.createLinearGradient(0,0,100.4,63.8);lg.addColorStop(0,'rgba(255,255,255,.10)');lg.addColorStop(.28,'rgba(255,255,255,.02)');lg.addColorStop(.6,'rgba(255,255,255,0)');lg.addColorStop(.85,'rgba(255,255,255,.05)');lg.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=lg;g.fillRect(0,0,100.4,63.8);g.restore();
  g.restore();
}

function cassetteReels(g){
  const rh=RH,rmax=RMAX,p=st.p,left=Math.sqrt(rh*rh+(1-p)*(rmax*rmax-rh*rh)),right=Math.sqrt(rh*rh+p*(rmax*rmax-rh*rh));
  // la ventana (recortada en la etiqueta): se ve el interior
  const wx=38,wy=18.2,ww=24.4,wh=12.8;
  g.save();rr(g,wx,wy,ww,wh,1.6);g.clip();
  g.fillStyle=st_smoke?'#141517':'#0d0e10';g.fillRect(wx,wy,ww,wh);
  g.restore();
  // los carretes (asoman por las ventanas redondas a los lados y por la central)
  const xl=XL,xr=XR,yr=YR;
  // fondo de los agujeros de los cubos
  for(const x of [xl,xr]){g.fillStyle='#0d0e10';g.beginPath();g.arc(x,yr,HOLE,0,TAU);g.fill()}
  g.save();g.beginPath();g.roundRect(wx,wy,ww,wh,1.6);g.moveTo(xl+HOLE,yr);g.arc(xl,yr,HOLE,0,TAU);g.moveTo(xr+HOLE,yr);g.arc(xr,yr,HOLE,0,TAU);g.clip();
  // dentro: la cinta de los dos carretes y la que va de uno a otro por abajo
  reel(g,xl,yr,left,rh,st.rot[0]);reel(g,xr,yr,right,rh,st.rot[1]);
  g.restore();
  // borde de la ventana y de los agujeros, y el reflejo del plástico transparente
  g.strokeStyle='rgba(0,0,0,.65)';g.lineWidth=.45;rr(g,wx,wy,ww,wh,1.6);g.stroke();
  for(const x of [xl,xr]){g.beginPath();g.arc(x,yr,HOLE,0,TAU);g.stroke()}
  g.save();rr(g,wx,wy,ww,wh,1.6);g.clip();const rg=g.createLinearGradient(wx,wy,wx+ww*.6,wy+wh);rg.addColorStop(0,'rgba(255,255,255,.2)');rg.addColorStop(.35,'rgba(255,255,255,.05)');rg.addColorStop(.36,'rgba(255,255,255,0)');g.fillStyle=rg;g.fillRect(wx,wy,ww,wh);g.restore();
  // escala del visor (marcas impresas en la ventana)
  g.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<=8;i++){const x=wx+8+i*(ww-16)/8;g.fillRect(x,wy+wh-1.6,.18,i%4?.8:1.3)}
}

/* ---------- el aparato (lo que no se mueve, una vez por tamaño y acabado) ---------- */
function brushed(g,x,y,w,h,[c0,c1]){const lg=g.createLinearGradient(0,y,0,y+h);lg.addColorStop(0,c0);lg.addColorStop(1,c1);g.fillStyle=lg;g.fillRect(x,y,w,h);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();for(let i=0;i<h;i+=.35){g.fillStyle=`rgba(255,255,255,${F.brush*(.8+Math.abs(Math.sin(i*12.9898)))})`;g.fillRect(x,y+i,w,.12)}g.restore()}
const WIN={x:9,y:TOP+9.5,w:DW-18,h:DH-24};
function deviceStatic(g){
  const top=TOP;
  g.save();g.filter='blur(9px)';g.fillStyle='rgba(0,0,0,.7)';g.beginPath();g.roundRect(4,top+8,DW,DH,6);g.fill();g.restore();
  g.save();g.beginPath();g.moveTo(3,top);g.lineTo(7,0);g.lineTo(DW-7,0);g.lineTo(DW-3,top);g.closePath();g.clip();brushed(g,0,0,DW,top,F.top);g.restore();
  g.save();g.beginPath();g.roundRect(0,top,DW,DH,{upperLeft:3,upperRight:3,lowerLeft:7,lowerRight:7});g.clip();
  brushed(g,0,top,DW,DH,F.front);
  g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.roundRect(4,top+5,DW-8,DH-10,4);g.fill();
  brushed(g,4.6,top+5.6,DW-9.2,DH-11.2,F.lid);
  g.restore();
  g.fillStyle=F.edge;g.fillRect(2,top-.2,DW-4,.45);
  const {x:wx,y:wy,w:ww,h:wh}=WIN;g.fillStyle='#0b0b0d';g.beginPath();g.roundRect(wx,wy,ww,wh,3);g.fill();
  g.fillStyle=F.ink;g.font='800 3.4px Helvetica,Arial,sans-serif';g.fillText('ONDA',8.5,top+DH-6.5);const ow=g.measureText('ONDA ').width;
  g.font='600 2.2px Helvetica,Arial,sans-serif';g.fillStyle=F.ink2;g.fillText('STEREO CASSETTE PLAYER · AUTO REVERSE',8.5+ow+1,top+DH-6.6);g.fillText('METAL · CrO₂',DW-24,top+DH-6.6);
  // ruedecilla de volumen
  const vx=DW-2.2,vy=top+20;g.save();g.beginPath();g.roundRect(vx-1.4,vy,4.2,22,1.5);g.clip();
  const vg=g.createLinearGradient(vx-1.4,0,vx+2.8,0);vg.addColorStop(0,'#3a3d43');vg.addColorStop(.5,'#9a9fa8');vg.addColorStop(1,'#2a2c31');g.fillStyle=vg;g.fillRect(vx-1.4,vy,4.2,22);
  g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=.25;for(let i=0;i<24;i++){const y=vy+i*1.1-1;g.beginPath();g.moveTo(vx-1.4,y);g.lineTo(vx+2.8,y);g.stroke()}g.restore();
  g.fillStyle=F.ink2;g.font='700 1.8px Helvetica,Arial,sans-serif';g.save();g.translate(DW-4.2,top+44);g.rotate(-Math.PI/2);g.fillText('VOLUME',0,0);g.restore();
  g.fillStyle='#111';g.beginPath();g.ellipse(DW-12,top*.55,2.2,2.2*TILT*1.3,0,0,TAU);g.fill();g.fillStyle='#6b7078';g.beginPath();g.ellipse(DW-12,top*.55,1,1*TILT*1.3,0,0,TAU);g.fill();
  g.fillStyle=F.ink2;g.font='700 1.7px Helvetica,Arial,sans-serif';g.fillText('PHONES',DW-16.5,top*.55+3.4);
}
/* ---------- las teclas, el piloto y el cristal (cada imagen) ---------- */
function keysAndGlass(g){
  const top=TOP,kw=16.6,kg=1.2,x0=6.5,KD=12,KH=5.2;hits=[];
  g.fillStyle='rgba(0,0,0,.6)';g.beginPath();g.roundRect(x0-.8,top-KD*TILT-1,4*kw+3*kg+1.6,KD*TILT+1.2,.8);g.fill();
  KEYS.forEach(([id,sym],i)=>{
    const d=st.keys[id],h=KH*(1-d*.82),x=x0+i*(kw+kg),fy=top-h,ty=fy-KD*TILT;
    g.save();g.filter=`blur(${(.6+h*.25).toFixed(2)}px)`;g.fillStyle=`rgba(0,0,0,${.10+.10*(1-d)})`;g.beginPath();g.moveTo(x+.8,ty+.4);g.lineTo(x+kw-.2,ty+.4);g.lineTo(x+kw+.6,ty-h*.3);g.lineTo(x+1.6,ty-h*.3);g.closePath();g.fill();g.restore();
    const tg=g.createLinearGradient(0,ty,0,fy);tg.addColorStop(0,F.kTop[0]);tg.addColorStop(1,F.kTop[1]);
    g.fillStyle=tg;g.beginPath();g.moveTo(x+.5,ty);g.lineTo(x+kw-.5,ty);g.lineTo(x+kw,fy);g.lineTo(x,fy);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.07)';g.lineWidth=.12;for(let k=1;k<4;k++){const yy=ty+(fy-ty)*k/4;g.beginPath();g.moveTo(x+.6,yy);g.lineTo(x+kw-.6,yy);g.stroke()}
    if(h>.15){const fg=g.createLinearGradient(0,fy,0,top);fg.addColorStop(0,F.kFront[0]);fg.addColorStop(1,F.kFront[1]);g.fillStyle=fg;g.fillRect(x,fy,kw,h);
      g.fillStyle=F.kEdge;g.fillRect(x,fy,kw,.28);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x,fy,.25,h);g.fillRect(x+kw-.25,fy,.25,h)}
    const on=id==='play'&&d>.5;g.font=`800 ${h>2.4?3.4:2.6}px Helvetica,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';
    const sy=h>2.4?fy+h*.56:(ty+fy)/2;g.fillStyle=F.kSymHi;g.fillText(sym,x+kw/2,sy+.22);g.fillStyle=on?F.kOn:F.kSym;g.fillText(sym,x+kw/2,sy);g.textAlign='left';g.textBaseline='alphabetic';
    hits.push({id,x:x-kg/2,y:ty-5,w:kw+kg,h:top-ty+9});
  });
  const led=st.keys.play>.5;g.save();if(led){g.shadowColor='#5dff7a';g.shadowBlur=3}g.fillStyle=led?'#5dff7a':'#1d3a24';g.beginPath();g.arc(DW-22,top*.55,.9,0,TAU);g.fill();g.restore();
}
/* ---------- el «clac» de las teclas ---------- */
function clack(hard){
  if(app.opt('clack')===false)return;
  try{const AC=window.AudioContext||window.webkitAudioContext;ac=ac||new AC();if(ac.state!=='running')ac.resume();
    const t=ac.currentTime,n=ac.createBufferSource(),b=ac.createBuffer(1,Math.round(ac.sampleRate*.05),ac.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(ac.sampleRate*(hard?.006:.004)));
    n.buffer=b;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=hard?1800:2600;const gg=ac.createGain();gg.gain.value=hard?.45:.28;n.connect(f).connect(gg).connect(ac.destination);n.start(t)}catch{}
}
/* ---------- las teclas: ▶ reproduce (y se queda abajo), ■ pausa; ◀◀ ▶▶: un toque, anterior y siguiente;
   mantenidas, en tu música y los podcasts, rebobinar y avanzar ---------- */
let holdT=0,winding=0;
function press(id){
  hold={id,t:performance.now()};clack(true);
  if(id==='play'){if(!app.playing())app.toggle()}
  else if(id==='stop'){if(app.playing())app.toggle()}
}
function release(){
  if(!hold)return;const {id,t}=hold;hold=null;
  if(id==='rew'||id==='ff'){if(!winding)(id==='ff'?app.next:app.prev)();winding=0;clack(false)}
  else if(id==='stop')clack(false);
}
/* ---------- dónde va la cinta ---------- */
function track(dt){
  const c=app.cur(),k=app.kind(),playing=app.playing();
  if(c?.id!==st.lastId){st.lastId=c?.id;st.radioBase=S.listen}
  let p,side='A';
  if(k==='radio'||!c){const t=Math.max(0,S.listen-(st.radioBase??S.listen));side=Math.floor(t/SIDE)%2?'B':'A';p=(t%SIDE)/SIDE}
  else{const {t,d}=app.pos();p=d>0?Math.min(1,t/d):0}
  if(side!==st.side){st.side=side;casKey=''}
  // bobinado mantenido: avanza o retrocede deprisa (8 s por segundo)
  if(hold&&(hold.id==='ff'||hold.id==='rew')&&performance.now()-hold.t>350&&k!=='radio'&&c){winding=hold.id==='ff'?1:-1;const {t,d}=app.pos();if(d>0)app.seek(Math.max(0,Math.min(d-1,t+winding*8*dt)))}
  else if(!hold)winding=0;
  st.p=p;
  // la cinta avanza a velocidad constante: cada carrete gira según su radio (en bobinado, mucho más deprisa)
  const left=Math.sqrt(RH*RH+(1-p)*(RMAX*RMAX-RH*RH)),right=Math.sqrt(RH*RH+p*(RMAX*RMAX-RH*RH));
  const v=winding?winding*60:(playing?4.76*.5:0);st.rot[0]+=v/left*dt;st.rot[1]+=v/right*dt;
  // teclas: ▶ abajo mientras suena; las demás, mientras se pulsan; al soltar suben con rapidez
  for(const [id] of KEYS){const tgt=id==='play'?(playing?1:0):hold?.id===id?1:0,kk=st.keys[id];st.keys[id]+=(tgt-kk)*Math.min(1,dt*(tgt>kk?28:16))}
}
/* ---------- montaje ---------- */
function build(){
  root=document.createElement('div');root.id='casete';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Casete portátil');
  root.innerHTML=`<canvas aria-hidden="true"></canvas>
    <button class="csX" aria-label="Volver al reproductor"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg><span>Volver</span></button>
    <button class="csLy" data-letra hidden aria-label="Letra" title="Letra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg></button>
    <button class="finSw" role="switch" aria-label="Color del aparato"><span>Negro</span><i aria-hidden="true"></i><span>Aluminio</span></button>
    <div class="csCap"><span id="csSt"></span><b id="csT"></b><i id="csS"></i></div>
    <div class="clsr"><button data-cs="prev">Anterior</button><button data-cs="toggle">Reproducir o pausar</button><button data-cs="next">Siguiente</button></div>`;
  document.body.append(root);
  cv=root.querySelector('canvas');g=cv.getContext('2d');
  root.querySelector('.csX').onclick=()=>window.OndaCasete.close();
  root.querySelector('.finSw').onclick=()=>{setFin(fin==='negro'?'aluminio':'negro');app.setOpt('csFin',fin);devCache=null;casKey='';acc=1};
  root.querySelector('.clsr').addEventListener('click',e=>{const b=e.target.closest('[data-cs]');if(b)app[b.dataset.cs]()});
  const toDev=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left-L.x)/L.s,(e.clientY-r.top-L.y)/L.s]};
  cv.addEventListener('pointerdown',e=>{const [x,y]=toDev(e);const h=hits.find(k=>x>=k.x&&x<=k.x+k.w&&y>=k.y&&y<=k.y+k.h);if(!h)return;press(h.id);cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointerup',release);cv.addEventListener('pointercancel',release);
  new ResizeObserver(size).observe(root);
}
function size(){
  if(!root||root.hidden)return;
  const r=root.getBoundingClientRect();W=r.width;H=r.height;if(!W||!H)return;
  DPR=Math.min(3,devicePixelRatio||1);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  const cs=getComputedStyle(root),pt=parseFloat(cs.paddingTop)||0,pb=parseFloat(cs.paddingBottom)||0,pl=parseFloat(cs.paddingLeft)||0,pr=parseFloat(cs.paddingRight)||0;
  const land=W>H*1.15,tot=DH+TOP;root.classList.toggle('land',land);
  // en vertical, a lo ancho y bajo el botón Volver; en horizontal, a casi toda la altura y a la derecha
  const s=land?Math.min((W-pl-pr)*.62/DW,(H-pt-pb-16)/tot):Math.min((W-pl-pr)*.92/DW,(H-pt-pb)*.58/tot);
  L={s,land,x:land?W-pr-DW*s-8:(W-DW*s)/2,y:land?(H-tot*s)/2+4:pt+70};
  root.style.setProperty('--csBottom',(L.y+tot*s+18)+'px');
  devCache=null;casCache=null;casKey='';
}
function caches(){
  const s=L.s*DPR;
  if(!devCache){N1=N1||noise(128,14);N2=N2||noise(96,26);
    devCache=document.createElement('canvas');devCache.width=Math.ceil((DW+16)*s);devCache.height=Math.ceil((DH+TOP+16)*s);
    const c=devCache.getContext('2d');c.setTransform(s,0,0,s,4*s,0);deviceStatic(c)}
  const lab=app.label(),key=[lab.l1,lab.l2,st.side,fin].join('|');
  if(key!==casKey){casKey=key;const k=Math.min((WIN.w-2)/100.4,(WIN.h+6)/63.8);
    casCache=document.createElement('canvas');casCache.width=Math.ceil(100.4*k*s);casCache.height=Math.ceil(63.8*k*s);
    const c=casCache.getContext('2d');c.setTransform(k*s,0,0,k*s,0,0);cassetteBase(c,lab.l1,lab.l2)}
}
function draw(){
  if(!W)size();if(!W)return;caches();
  g.setTransform(DPR,0,0,DPR,0,0);
  const bg=g.createRadialGradient(W*.3,H*.2,0,W*.5,H*.5,Math.max(W,H)*.9);bg.addColorStop(0,'#2a2622');bg.addColorStop(.55,'#141210');bg.addColorStop(1,F.bg);
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.save();g.translate(L.x,L.y);
  g.drawImage(devCache,-4*L.s,0,devCache.width/DPR,devCache.height/DPR);
  g.scale(L.s,L.s);
  // la casete por la ventana: la base guardada y, encima, los carretes y el cristal
  const {x:wx,y:wy,w:ww,h:wh}=WIN,k=Math.min((ww-2)/100.4,(wh+6)/63.8),cx=wx+ww/2-50.2*k,cy=wy+wh/2+1-31.9*k;
  g.save();g.beginPath();g.roundRect(wx,wy,ww,wh,3);g.clip();
  g.drawImage(casCache,cx,cy,100.4*k,63.8*k);
  g.save();g.translate(cx,cy);g.scale(k,k);cassetteReels(g);g.restore();
  g.fillStyle='rgba(20,24,32,.28)';g.fillRect(wx,wy,ww,wh);
  const rg=g.createLinearGradient(wx,wy,wx+ww*.7,wy+wh);rg.addColorStop(0,'rgba(255,255,255,.22)');rg.addColorStop(.33,'rgba(255,255,255,.04)');rg.addColorStop(.34,'rgba(255,255,255,0)');rg.addColorStop(.8,'rgba(255,255,255,0)');rg.addColorStop(1,'rgba(255,255,255,.08)');
  g.fillStyle=rg;g.fillRect(wx,wy,ww,wh);g.restore();
  g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=.5;g.beginPath();g.roundRect(wx,wy,ww,wh,3);g.stroke();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=.3;g.beginPath();g.roundRect(wx-.5,wy-.5,ww+1,wh+1,3.4);g.stroke();
  keysAndGlass(g);
  g.restore();
  // lo que suena, en texto, debajo (o a la izquierda en horizontal)
  const tx=app.text();
  const sline=app.playing()?(app.kind()==='radio'?'● En directo':'● Reproduciendo'):'En pausa';
  if(root.querySelector('#csSt').textContent!==sline)root.querySelector('#csSt').textContent=sline;
  if(root.querySelector('#csT').textContent!==tx.title)root.querySelector('#csT').textContent=tx.title;
  if(root.querySelector('#csS').textContent!==tx.sub)root.querySelector('#csS').textContent=tx.sub;
}
function setFin(f){fin=f==='aluminio'?'aluminio':'negro';F=FIN[fin];root.classList.toggle('aluminio',fin==='aluminio');const b=root.querySelector('.finSw');b.setAttribute('aria-checked',String(fin==='aluminio'));b.classList.toggle('on',fin==='aluminio')}
window.OndaCasete={
  open:false,
  init(state,api){S=state;app=api;build()},
  show(f){setFin(f||app.opt('csFin')||'negro');this.open=true;root.hidden=false;size();app.theme();
    // la letra manuscrita de reserva (en el iPhone se usa la del sistema): al cargarse, se vuelve a escribir la etiqueta
    document.fonts?.load('600 12px Caveat').then(()=>{casKey=''}).catch(()=>{})},
  close(){if(!this.open)return;this.open=false;root.hidden=true;devCache=casCache=null;app.theme()},
  // a 30 imágenes por segundo
  draw(dt){if(!this.open)return;track(dt);acc+=dt;if(acc<1/30)return;acc=0;draw()},
};
})();
