// Onda · modo tocadiscos: la carátula grande con su reflejo en un agua oscura, un vinilo girando sobre ella
// y, a los lados, los lomos de tus favoritas y recientes. También pinta la etiqueta de los vinilos (OndaLabel).
(function(){
'use strict';
const TAU=Math.PI*2;
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
const hueOf=t=>{let h=0;for(const c of String(t))h=(h*31+c.charCodeAt(0))>>>0;return h%360};

/* ---------- etiqueta del disco: papel impreso con el nombre, o la portada si es buena ---------- */
let grain=null;
function grainPat(g){
  if(!grain){grain=document.createElement('canvas');grain.width=grain.height=64;const c=grain.getContext('2d'),d=c.createImageData(64,64);
    for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=22}c.putImageData(d,0,0)}
  return g.createPattern(grain,'repeat');
}
function fitFont(g,txt,maxW,size,weight){let s=size;do{g.font=`${weight} ${s}px Manrope,system-ui,sans-serif`;if(g.measureText(txt).width<=maxW)break;s*=.92}while(s>5)}
// texto en curva: arriba se lee de izquierda a derecha por fuera; abajo, también de izquierda a derecha
function arcText(g,txt,rad,top){
  const ch=[...txt],w=ch.map(c=>g.measureText(c).width),tot=w.reduce((a,b)=>a+b,0);let acc=0;
  for(let i=0;i<ch.length;i++){
    const mid=(acc+w[i]/2)/rad;acc+=w[i];
    const a=top?-Math.PI/2-tot/(2*rad)+mid:Math.PI/2+tot/(2*rad)-mid;
    g.save();g.rotate(a);g.translate(rad,0);g.rotate(top?Math.PI/2:-Math.PI/2);g.fillText(ch[i],0,0);g.restore();
  }
}
const goodPic=A=>{const im=A&&A.ok&&A.img;return !!im&&(A.cover||Math.min(im.naturalWidth,im.naturalHeight)>=300)};
// o.disc: es la etiqueta de un vinilo (agujero central y «33⅓»); si no, es la carátula de la emisora
window.OndaLabel=function(g,x,y,r,rot,S,o={}){
  const A=S.art||{},im=(A.ok&&A.img)||S.brand;
  g.save();g.translate(x,y);g.rotate(rot||0);g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
  if(goodPic(A)){
    const s=Math.max(2*r/im.naturalWidth,2*r/im.naturalHeight);g.drawImage(im,-im.naturalWidth*s/2,-im.naturalHeight*s/2,im.naturalWidth*s,im.naturalHeight*s);
  }else{
    const h=S.hue,pg=g.createRadialGradient(-r*.3,-r*.35,0,0,0,r);pg.addColorStop(0,hsl(h,48,60));pg.addColorStop(1,hsl(h+12,52,36));
    g.fillStyle=pg;g.fillRect(-r,-r,2*r,2*r);g.fillStyle=grainPat(g);g.fillRect(-r,-r,2*r,2*r);
    g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=Math.max(1,r*.014);
    g.beginPath();g.arc(0,0,r*.94,0,TAU);g.stroke();
    if(o.disc){g.beginPath();g.arc(0,0,r*.2,0,TAU);g.stroke()}
    // el logo de la emisora, siempre: es su seña de identidad (sin agrandarlo más de 3 veces para que no se emborrone)
    const lc=o.disc?[0,-r*.38,r*.44]:[0,-r*.04,r*.58];
    if(im){
      const s=Math.min(lc[2]/im.naturalWidth,lc[2]/im.naturalHeight,3*Math.max(1,64/Math.max(im.naturalWidth,im.naturalHeight))),w=im.naturalWidth*s,hh=im.naturalHeight*s;
      g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=r*.06;g.shadowOffsetY=r*.02;g.drawImage(im,lc[0]-w/2,lc[1]-hh/2,w,hh);g.restore();
    }else{
      g.fillStyle='rgba(255,255,255,.95)';g.font=`800 ${lc[2]*.5}px Manrope,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(A.initials||'♪',lc[0],lc[1]);
    }
    g.fillStyle='rgba(255,255,255,.96)';g.textAlign='center';g.textBaseline='middle';
    const t=String(A.title||'Onda').toUpperCase();fitFont(g,t,Math.PI*r*.72*.9,r*.15,800);arcText(g,t,r*.75,true);
    const sub=String(A.sub||'').toUpperCase();
    if(sub){g.fillStyle='rgba(255,255,255,.82)';fitFont(g,sub,Math.PI*r*.74*.8,r*.09,700);arcText(g,sub,r*.77,false)}
    if(o.disc){g.fillStyle='rgba(255,255,255,.88)';g.font=`800 ${r*.1}px Manrope,system-ui,sans-serif`;g.fillText('33⅓',0,r*.42)}
  }
  const sh=g.createLinearGradient(-r,-r,r,r);sh.addColorStop(0,'rgba(255,255,255,.16)');sh.addColorStop(.5,'rgba(255,255,255,0)');sh.addColorStop(1,'rgba(0,0,0,.12)');
  g.fillStyle=sh;g.fillRect(-r,-r,2*r,2*r);
  g.restore();
  if(o.disc){g.beginPath();g.arc(x,y,Math.max(2,r*.055),0,TAU);g.fillStyle='#0a0a0c';g.fill()}
};

/* ---------- el brazo del tocadiscos, con piezas de verdad ----------
   (px,py): pivote · ang: hacia dónde apunta la aguja · len: del pivote a la aguja · lift: 0 apoyado, 1 levantado · rest: ángulo del soporte */
function metal(g,y0,y1,stops){const m=g.createLinearGradient(0,y0,0,y1);stops.forEach((c,i)=>m.addColorStop(i/(stops.length-1),c));return m}
function arm(g,len,R,body){
  const ex=len*.8,ey=-R*.12,te=Math.atan2(ey,ex),tl=Math.hypot(ex,ey),hs=Math.atan2(-ey,len-ex),hl=Math.hypot(len-ex,ey);
  // contrapeso con sus estrías, y el eje que lo une al pivote
  g.fillStyle=body?metal(g,-R*.08,R*.08,['#33363c','#c9cdd4','#7b8088','#2a2c31']):'#000';g.beginPath();g.roundRect?g.roundRect(-R*.38,-R*.08,R*.24,R*.16,R*.03):g.rect(-R*.38,-R*.08,R*.24,R*.16);g.fill();
  if(body){g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;for(const x of [-.33,-.29,-.25,-.21]){g.beginPath();g.moveTo(R*x,-R*.08);g.lineTo(R*x,R*.08);g.stroke()}}
  g.fillStyle=body?metal(g,-R*.025,R*.025,['#5d626a','#e9ebef','#7c818a']):'#000';g.fillRect(-R*.15,-R*.025,R*.16,R*.05);
  // brazo tubular: brillo a lo largo, como un cilindro pulido
  g.save();g.rotate(te);g.fillStyle=body?metal(g,-R*.021,R*.021,['#6f757e','#ffffff','#c5cad1','#5f656d']):'#000';
  g.beginPath();g.roundRect?g.roundRect(0,-R*.021,tl+R*.01,R*.042,R*.021):g.rect(0,-R*.021,tl,R*.042);g.fill();g.restore();
  // portacápsulas en ángulo, cápsula, aguja y levantador
  g.save();g.translate(ex,ey);g.rotate(hs);
  g.fillStyle=body?metal(g,-R*.055,R*.055,['#4a4e56','#9aa0a9','#2b2e33']):'#000';
  g.beginPath();g.moveTo(-R*.03,-R*.04);g.lineTo(hl+R*.035,-R*.055);g.lineTo(hl+R*.035,R*.055);g.lineTo(-R*.03,R*.04);g.closePath();g.fill();
  if(body){
    g.fillStyle='#121316';g.fillRect(hl*.38,-R*.034,hl*.6,R*.068);
    g.fillStyle='#c9a227';g.fillRect(hl*.42,-R*.034,R*.018,R*.068);
    g.fillStyle='#eef0f3';g.beginPath();g.arc(hl,0,R*.012,0,TAU);g.fill();
    g.strokeStyle=metal(g,R*.04,R*.14,['#e8eaee','#8b9099']);g.lineWidth=R*.016;g.lineCap='round';
    g.beginPath();g.moveTo(hl*.25,R*.05);g.quadraticCurveTo(hl*.2,R*.12,hl*.05,R*.15);g.stroke();
  }else{g.lineWidth=R*.016;g.lineCap='round';g.strokeStyle='#000';g.beginPath();g.moveTo(hl*.25,R*.05);g.quadraticCurveTo(hl*.2,R*.12,hl*.05,R*.15);g.stroke()}
  g.restore();
}
window.OndaArm=function(g,px,py,ang,len,R,lift,rest,up=0,depth=0){
  const rb=R*.17,so=up?R*.03:R*(.02+lift*.08);
  // soporte de reposo
  const rx=px+Math.cos(rest)*len*.62,ry=py+Math.sin(rest)*len*.62;
  g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.arc(rx+R*.02,ry+R*.03,R*.05,0,TAU);g.fill();
  if(depth){g.fillStyle='#4a4e55';g.fillRect(rx-R*.045,ry,R*.09,depth);g.beginPath();g.arc(rx,ry+depth,R*.045,0,TAU);g.fill()}
  g.fillStyle=metal(g,ry-R*.05,ry+R*.05,['#d9dce1','#6b7078']);g.beginPath();g.arc(rx,ry,R*.045,0,TAU);g.fill();
  g.fillStyle='#1d1f24';g.fillRect(rx-R*.035,ry-R*.012,R*.07,R*.024);
  // base de metal cepillado
  g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.arc(px+R*.03,py+R*.05+depth,rb*1.05,0,TAU);g.fill();
  if(depth){const sg=g.createLinearGradient(px-rb,0,px+rb,0);sg.addColorStop(0,'#3e4249');sg.addColorStop(.35,'#c3c7ce');sg.addColorStop(.6,'#8d929a');sg.addColorStop(1,'#33363c');
    g.fillStyle=sg;g.fillRect(px-rb,py,rb*2,depth);g.beginPath();g.arc(px,py+depth,rb,0,Math.PI);g.fill()}
  const bg=g.createRadialGradient(px-rb*.35,py-rb*.4,0,px,py,rb);bg.addColorStop(0,'#f1f2f5');bg.addColorStop(.7,'#a9aeb6');bg.addColorStop(1,'#6b7078');
  g.fillStyle=bg;g.beginPath();g.arc(px,py,rb,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=.7;for(let i=1;i<6;i++){g.beginPath();g.arc(px,py,rb*i/6,0,TAU);g.stroke()}
  g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.beginPath();g.arc(px,py,rb,0,TAU);g.stroke();
  // sombra del brazo (más lejos cuanto más levantado) y el brazo
  // la sombra se queda sobre el disco; el brazo sube (up) cuando se levanta
  g.save();g.globalAlpha=up?.4-lift*.14:.32;if(up)g.filter=`blur(${(1+lift*3).toFixed(1)}px)`;g.translate(px+so,py+so*1.3);g.rotate(ang);arm(g,len,R,false);g.restore();
  const lz=up*lift;
  if(lz){const pg2=g.createLinearGradient(px-R*.02,0,px+R*.02,0);pg2.addColorStop(0,'#6d727a');pg2.addColorStop(.5,'#eef0f3');pg2.addColorStop(1,'#5b6068');g.fillStyle=pg2;g.fillRect(px-R*.02,py-lz,R*.04,lz)}
  g.save();g.translate(px,py-lz);g.rotate(ang);arm(g,len,R,true);g.restore();
  // rodamiento del pivote
  const cg=g.createRadialGradient(px-R*.025,py-R*.03,0,px,py,R*.075);cg.addColorStop(0,'#ffffff');cg.addColorStop(.6,'#b8bcc4');cg.addColorStop(1,'#565b63');
  g.fillStyle=cg;g.beginPath();g.arc(px,py,R*.075,0,TAU);g.fill();
  g.fillStyle='#2a2d33';g.beginPath();g.arc(px,py,R*.018,0,TAU);g.fill();
};

/* ---------- el modo tocadiscos ---------- */
let shelf=[];
let S,app,root,glc,gl=null,c2,g,W=0,H=0,DPR=1,k=1,L={},scene=null,sceneKey='',texKey='',tex=null,prog=null,buf=null,glFail=false;
const RP=new Float32Array(40);let rpi=0,nextDrop=0,armA=null,lift=1;
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
// el agua: refleja la escena de arriba (espejo) y la deforma con anillos de ondas que se propagan y se apagan
const FS=`precision highp float;
uniform sampler2D S0;uniform vec2 R;uniform float T,Y0,SH,HAS,QY;uniform vec4 RP[10];uniform vec3 TINT;
float hgt(vec2 p){
  float h=0.;
  for(int i=0;i<10;i++){vec4 r=RP[i];float age=T-r.z;
    if(r.w>0.&&age>0.&&age<5.){vec2 q=p-r.xy;q.y/=QY;float d=length(q),x=d-age*160.*SH;h+=r.w*exp(-age*.9)*exp(-x*x/(2200.*SH*SH))*sin(x*.2/SH);}}
  return h+.18*sin(p.x*.045/SH+T*1.1)*sin(p.y*.07/SH-T*.9);
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  if(fc.y>Y0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  float e=1.5*SH,h=hgt(fc);vec2 gr=vec2(hgt(fc+vec2(e,0.))-h,hgt(fc+vec2(0.,e))-h)/e;
  float dist=Y0-fc.y;
  vec2 src=vec2(fc.x,Y0+dist)+gr*22.*SH;
  vec2 uv=vec2(src.x/R.x,(src.y-Y0)/(R.y-Y0));
  vec3 refl=vec3(0.);
  if(HAS>.5&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)refl=texture2D(S0,uv).rgb;
  float fade=exp(-dist/(R.y*.32));
  vec3 n=normalize(vec3(-gr*2.6,1.));
  float sp=pow(max(dot(n,normalize(vec3(.25,.55,.8))),0.),120.);
  vec3 col=vec3(.006,.006,.009)+TINT*.035+refl*(.62*fade+.05)+vec3(1.,.98,.95)*sp*(.25+.5*fade);
  col+=vec3(1.)*exp(-dist*.5/SH)*.06;
  gl_FragColor=vec4(pow(col,vec3(.96)),1.);
}`;

function build(){
  root=document.createElement('div');root.id='deck';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Tocadiscos');
  root.innerHTML=`<canvas class="dkgl" aria-hidden="true"></canvas><img class="dkRef" alt="" aria-hidden="true" hidden><canvas class="dk2d" aria-hidden="true"></canvas>
    <button class="dkLy" data-letra hidden>Letra</button>
    <button class="dkX" id="dkX" aria-label="Volver al reproductor"><svg viewBox="0 0 24 24"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg><span>Volver</span></button>
    <div class="dkCtl"><button id="dkPrev"></button><button id="dkPlay" class="dkPlay"></button><button id="dkNext"></button></div>
    <div class="dkCap"><span class="dkLive" id="dkLive"></span><b id="dkT"></b><span id="dkS"></span></div>`;
  document.body.append(root);
  glc=root.querySelector('.dkgl');c2=root.querySelector('.dk2d');g=c2.getContext('2d');
  root.querySelector('#dkX').onclick=()=>OndaDeck.close();
  root.querySelector('#dkPlay').onclick=()=>app.toggle();
  root.querySelector('#dkPrev').onclick=()=>move(-1);
  root.querySelector('#dkNext').onclick=()=>move(1);
  c2.addEventListener('pointerdown',e=>{
    const r=c2.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const sp=L.spines?.find(s=>x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h);
    if(sp){app.play(sp.it);return}
    if(y>L.y0)drop(x,y,1.6);
  });
  new ResizeObserver(size).observe(root);
}
// posición del disco que suena en la estantería; si no está (algo nuevo), la estantería se rehace con él
function shelfIdx(){
  const cur=app.cur();let i=cur?shelf.findIndex(x=>x.id===cur.id):-1;
  if(cur&&i<0){shelf=app.shelf();i=shelf.findIndex(x=>x.id===cur.id);if(i<0){shelf=[cur,...shelf];i=0}}
  return Math.max(0,i);
}
// «anterior» y «siguiente»: el lomo de la izquierda y el de la derecha (en un podcast, -15 s y +30 s)
function move(d){
  if(app.kind()==='pod'){d<0?app.prev():app.next();return}
  const n=shelf.length;if(n<2){d<0?app.prev():app.next();return}
  app.play(shelf[(shelfIdx()+d+n)%n]);
}
function size(){
  const r=root.getBoundingClientRect();if(!r.width)return;
  DPR=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;c2.width=Math.round(W*DPR);c2.height=Math.round(H*DPR);
  k=Math.min(DPR,Math.sqrt(420000/(W*H)));glc.width=Math.round(W*k);glc.height=Math.round(H*k);
  const top=parseFloat(getComputedStyle(root).paddingTop)||0,land=W>H*1.15;
  const P=land?Math.min(H*.46,W*.3):Math.min(W*.6,H*.34);
  L={P,px:(W-P)/2,py:Math.max(top+58,land?H*.06:H*.09)};
  L.y0=L.py+P+3;
  L.Q=land?.5:.46;   // inclinación del plano del agua: cuánto se aplasta un círculo visto de lado
  L.R=land?Math.min(W*.15,(H-L.y0)*.62/(1.075*.5+.6)):Math.min(W*.31,(H-L.y0)*.5);
  L.vx=land?W*.5:W*.37;L.vy=L.y0+(H-L.y0)*(land?.5:.43);
  // que el canto del plato quepa siempre por abajo
  L.vy=Math.min(L.vy,H-Math.max(8,parseFloat(getComputedStyle(root).paddingBottom)||0)-L.R*(1.075*L.Q+.12));
  sceneKey='';
}
/* la escena de arriba: fondo, lomos y carátula. Se pinta una vez y se reutiliza (también para el reflejo) */
function drawScene(c,withImage,plain){
  const {P,px,py,y0}=L,A=S.art||{},im=(A.ok&&A.img)||S.brand,h=S.hue;
  const bg=c.createLinearGradient(0,0,0,y0);bg.addColorStop(0,'#050507');bg.addColorStop(1,hsl(h,30,9));c.fillStyle=bg;c.fillRect(0,0,W,y0);
  const glow=c.createRadialGradient(W/2,py+P/2,P*.2,W/2,py+P/2,P*1.1);glow.addColorStop(0,hsl(h,60,45,.35));glow.addColorStop(1,hsl(h,60,45,0));c.fillStyle=glow;c.fillRect(0,0,W,y0);
  // lomos de discos a los dos lados de la carátula
  const ci=shelfIdx(),n=shelf.length,sw=Math.max(18,Math.min(30,px/5.5)),per=Math.max(0,Math.floor((px-10)/sw));
  const left=[],right=[];for(let i=1;i<=per&&i<n;i++){if(ci-i>=0)left.push(shelf[ci-i]);if(ci+i<n)right.push(shelf[ci+i])}
  L.spines=[];
  const spine=(it,x,side)=>{
    const hh=P*(.84+.16*((hueOf(it.name)%7)/7)),y=y0-hh,hu=hueOf(it.pname||it.name);
    const sg=c.createLinearGradient(x,0,x+sw,0);sg.addColorStop(0,hsl(hu,40,22));sg.addColorStop(.5,hsl(hu,45,34));sg.addColorStop(1,hsl(hu,40,20));
    c.fillStyle=sg;c.fillRect(x,y,sw-2,hh);c.fillStyle='rgba(255,255,255,.08)';c.fillRect(x,y,sw-2,hh*.06);
    c.save();c.beginPath();c.rect(x,y,sw-2,hh);c.clip();c.translate(x+(sw-2)/2,y+hh/2);c.rotate(side<0?-Math.PI/2:Math.PI/2);
    c.fillStyle='rgba(255,255,255,.9)';c.textAlign='center';c.textBaseline='middle';fitFont(c,String(it.name).toUpperCase(),hh*.88,sw*.42,800);c.fillText(String(it.name).toUpperCase(),0,0);c.restore();
    L.spines.push({x,y,w:sw-2,h:hh,it});
  };
  left.forEach((it,i)=>spine(it,px-8-(i+1)*sw,-1));
  right.forEach((it,i)=>spine(it,px+P+8+i*sw,1));
  // la carátula
  c.save();c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=30;c.shadowOffsetY=14;c.fillStyle='#111';c.fillRect(px,py,P,P);c.restore();
  if(plain){c.fillStyle='#08080a';c.fillRect(px,py,P,P)}
  else if(withImage&&goodPic(A)){
    const s=Math.max(P/im.naturalWidth,P/im.naturalHeight);c.save();c.beginPath();c.rect(px,py,P,P);c.clip();
    c.drawImage(im,px+(P-im.naturalWidth*s)/2,py+(P-im.naturalHeight*s)/2,im.naturalWidth*s,im.naturalHeight*s);c.restore();
  }else{
    // cartel impreso: color de la emisora, nombre grande y, si lo hay, su logo
    const pg=c.createLinearGradient(px,py,px+P,py+P);pg.addColorStop(0,hsl(h,50,52));pg.addColorStop(1,hsl(h+25,55,26));c.fillStyle=pg;c.fillRect(px,py,P,P);
    c.fillStyle=grainPat(c);c.fillRect(px,py,P,P);
    if(withImage&&im){const m=Math.min(P*.42,Math.max(40,Math.min(im.naturalWidth,im.naturalHeight)*3)),s=Math.min(m/im.naturalWidth,m/im.naturalHeight);
      c.save();c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=18;c.shadowOffsetY=6;c.drawImage(im,px+P*.08,py+P*.08,im.naturalWidth*s,im.naturalHeight*s);c.restore()}
    c.fillStyle='rgba(255,255,255,.85)';c.font=`800 ${P*.055}px Manrope,system-ui,sans-serif`;c.textAlign='left';c.textBaseline='alphabetic';
    c.fillText(String(A.sub||'').toUpperCase(),px+P*.08,py+P*.6);
    c.fillStyle='#fff';const words=String(A.title||'').split(/\s+/);let line='',ly=py+P*.74;const fs=P*.12;c.font=`800 ${fs}px Manrope,system-ui,sans-serif`;
    for(const w of words){const t=line?line+' '+w:w;if(c.measureText(t).width>P*.84&&line){c.fillText(line,px+P*.08,ly);ly+=fs*1.02;line=w}else line=t;if(ly>py+P*.98)break}
    if(line&&ly<=py+P*.98)c.fillText(line,px+P*.08,ly);
  }
  const gl2=c.createLinearGradient(px,py,px+P,py+P*.6);gl2.addColorStop(0,'rgba(255,255,255,.12)');gl2.addColorStop(.45,'rgba(255,255,255,0)');c.fillStyle=gl2;c.fillRect(px,py,P,P);
}
function ensureScene(){
  shelfIdx();const A=S.art||{},key=[W,H,A.title,A.sub,A.ok,A.img&&A.img.src,S.brand?.src,S.hue,shelf.map(x=>x.id).join(),app.cur()?.id].join('|');
  if(key===sceneKey)return;sceneKey=key;
  scene=scene||document.createElement('canvas');scene.width=Math.round(W*DPR);scene.height=Math.max(1,Math.round(L.y0*DPR));
  const c=scene.getContext('2d');c.setTransform(DPR,0,0,DPR,0,0);drawScene(c,true);
}
/* WebGL del agua */
function glInit(){
  if(gl||glFail)return !!gl;
  try{
    gl=glc.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:'low-power'});if(!gl)throw 0;
    const mk=(t,src)=>{const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh};
    const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
    const u={};for(const n of ['S0','R','T','Y0','SH','HAS','RP','TINT','QY'])u[n]=gl.getUniformLocation(pr,n);prog={pr,u};
    buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const [p,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
    glc.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;glFail=true});
    return true;
  }catch(e){console.warn('Onda: tocadiscos sin WebGL',e);gl=null;glFail=true;return false}
}
let hasTex=false;
function upload(){
  if(texKey===sceneKey)return;texKey=sceneKey;
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scene);hasTex=true;cssRef(false)}
  catch{ // la portada viene de un servidor que no deja leer sus píxeles: el agua refleja la escena sin ella
         // y la portada se refleja con una imagen del navegador, que sí puede mostrarla
    const pic=goodPic(S.art||{});
    try{const c=document.createElement('canvas');c.width=scene.width;c.height=scene.height;const x=c.getContext('2d');x.setTransform(DPR,0,0,DPR,0,0);drawScene(x,false,pic);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);hasTex=true}catch{hasTex=false}
    cssRef(pic)}
}
// reflejo de la portada con una imagen del navegador (volteada, difuminada y con un leve vaivén de agua)
function cssRef(on){
  const r=root.querySelector('.dkRef');
  if(!on){r.hidden=true;r.removeAttribute('src');return}
  const im=S.art.img,P=L.P;r.src=im.src;r.referrerPolicy='no-referrer';
  Object.assign(r.style,{left:L.px+'px',top:L.y0+'px',width:P+'px',height:P+'px'});r.hidden=false;
}
function drop(x,y,amp){RP.set([x*k,(H-y)*k,S.t,amp],(rpi%10)*4);rpi++}
function drawWater(){
  if(!glInit())return false;
  upload();
  const u=prog.u;gl.useProgram(prog.pr);gl.viewport(0,0,glc.width,glc.height);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u.S0,0);
  gl.uniform2f(u.R,glc.width,glc.height);gl.uniform1f(u.T,S.t);gl.uniform1f(u.Y0,(H-L.y0)*k);gl.uniform1f(u.SH,k);gl.uniform1f(u.HAS,hasTex?1:0);gl.uniform1f(u.QY,L.Q||1);
  gl.uniform4fv(u.RP,RP);const t=hslRgb(S.hue);gl.uniform3f(u.TINT,t[0],t[1],t[2]);
  gl.drawArrays(gl.TRIANGLES,0,3);return true;
}
// color de la emisora en RGB de 0 a 1 (saturación 45 %, luz 40 %)
function hslRgb(h){const s=.45,l=.4,a=s*Math.min(l,1-l),f=n=>{const q=(n+h/30)%12;return l-a*Math.max(-1,Math.min(q-3,9-q,1))};return [f(0),f(8),f(4)]}
/* el vinilo y el brazo, encima del agua */
const DUST=Array.from({length:22},(_,i)=>{const r=Math.sin(i*12.9898)*43758.5453;const u=r-Math.floor(r),v=(Math.sin(i*78.233)*12345.678)%1;return [.47+u*.5,i*2.399,.6+Math.abs(v)*1.4,.18+Math.abs(v)*.35]});
function platterSide(vx,vy,Rp,T,Q,sp){
  g.save();
  g.beginPath();g.moveTo(vx+Rp,vy);g.lineTo(vx+Rp,vy+T);g.ellipse(vx,vy+T,Rp,Rp*Q,0,0,Math.PI);g.lineTo(vx-Rp,vy);g.ellipse(vx,vy,Rp,Rp*Q,0,Math.PI,0,true);g.closePath();
  const sg=g.createLinearGradient(vx-Rp,0,vx+Rp,0);sg.addColorStop(0,'#2b2e33');sg.addColorStop(.18,'#8c9199');sg.addColorStop(.4,'#e2e5ea');sg.addColorStop(.55,'#a9aeb6');sg.addColorStop(.8,'#6b7077');sg.addColorStop(1,'#25272b');
  g.fillStyle=sg;g.fill();g.clip();
  // los puntos del estroboscopio: sólo se ve la mitad de delante, cada vez más estrechos hacia los lados
  const n=96;
  for(const [row,h] of [[.3,.2],[.68,.2]]){
    for(let i=0;i<n;i++){const a=(sp*(row<.5?1:1)+i*TAU/n)%TAU,s2=Math.sin(a);if(s2<=.02)continue;
      const x=vx+Math.cos(a)*Rp,y=vy+Math.sin(a)*Rp*Q+T*row,w=Rp*TAU/n*.42*s2;
      g.fillStyle=`rgba(20,22,26,${.35+.45*s2})`;g.fillRect(x-w/2,y-T*h/2,w,T*h)}}
  // brillo del borde superior y sombra del inferior
  g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=.8;g.beginPath();g.ellipse(vx,vy,Rp,Rp*Q,0,0,Math.PI);g.stroke();
  g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=1.2;g.beginPath();g.ellipse(vx,vy+T,Rp,Rp*Q,0,0,Math.PI);g.stroke();
  g.restore();
}
function drawDeck(dt){
  const {R,vx,vy,y0}=L;
  g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,W,H);
  g.drawImage(scene,0,0,W,y0);
  if(glFail){const fg=g.createLinearGradient(0,y0,0,H);fg.addColorStop(0,'#0b0b0e');fg.addColorStop(1,'#020203');g.fillStyle=fg;g.fillRect(0,y0,W,H-y0);
    g.save();g.globalAlpha=.25;g.translate(0,2*y0);g.scale(1,-1);g.drawImage(scene,0,0,W,y0);g.restore()}
  g.fillStyle='rgba(255,255,255,.18)';g.fillRect(0,y0-1,W,1);
  // el plato y el disco, vistos con perspectiva sobre el agua: se dibujan en planta y se inclinan (sin perder nitidez)
  const Q=L.Q,Rp=R*1.075,T=R*.085,Tv=R*.018,sp=S.spin;
  // sombra de contacto y oclusión sobre el agua
  g.save();g.translate(vx+R*.05,vy+T+R*.03);g.scale(1,Q);
  let sh=g.createRadialGradient(0,0,Rp*.7,0,0,Rp*1.32);sh.addColorStop(0,'rgba(0,0,0,.72)');sh.addColorStop(.55,'rgba(0,0,0,.35)');sh.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=sh;g.beginPath();g.arc(0,0,Rp*1.32,0,TAU);g.fill();g.restore();
  // el canto del plato, reflejado en el agua
  g.save();g.globalAlpha=.16;g.filter='blur(1.5px)';g.translate(0,2*(vy+T));g.scale(1,-1);platterSide(vx,vy,Rp,T,Q,sp);g.restore();
  // el canto del plato, con sus puntos estroboscópicos que giran
  platterSide(vx,vy,Rp,T,Q,sp);
  // la cara de arriba, en planta e inclinada
  g.save();g.translate(vx,vy);g.scale(1,Q);g.translate(-vx,-vy);
  // borde de aluminio del plato, con dos filas de puntos en el canto superior
  let pg=g.createLinearGradient(vx-Rp,vy-Rp,vx+Rp,vy+Rp);pg.addColorStop(0,'#e9ebef');pg.addColorStop(.45,'#8e939b');pg.addColorStop(.7,'#c9cdd3');pg.addColorStop(1,'#5d6168');
  g.fillStyle=pg;g.beginPath();g.arc(vx,vy,Rp,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=.8;g.beginPath();g.arc(vx,vy,Rp-.6,0,TAU);g.stroke();
  // (cada fila es un solo trazo discontinuo que gira con el plato: ligero de dibujar)
  g.strokeStyle='rgba(28,30,34,.55)';g.lineWidth=R*.012;
  for(const [rr,n] of [[Rp*.985,180],[Rp*.962,148]]){const per=TAU*rr/n;g.setLineDash([per*.45,per*.55]);g.lineDashOffset=-(sp%TAU)*rr;g.beginPath();g.arc(vx,vy,rr,0,TAU);g.stroke()}
  g.setLineDash([]);g.lineDashOffset=0;
  // tapete de goma
  g.fillStyle='#16171a';g.beginPath();g.arc(vx,vy,Rp*.945,0,TAU);g.fill();
  // el vinilo: su grosor y la cara de arriba
  g.fillStyle='#000';g.beginPath();g.arc(vx,vy+Tv/Q,R,0,TAU);g.fill();
  g.beginPath();g.arc(vx,vy,R,0,TAU);g.fillStyle='#0b0b0d';g.fill();
  for(let rr=R*.45;rr<R*.975;rr+=1.5){g.beginPath();g.arc(vx,vy,rr,0,TAU);g.strokeStyle=(rr|0)%2?'rgba(255,255,255,.055)':'rgba(0,0,0,.5)';g.lineWidth=.9;g.stroke()}
  // pausas entre canciones: surcos lisos que brillan un poco más
  for(const f of [.58,.7,.81,.9]){g.beginPath();g.arc(vx,vy,R*f,0,TAU);g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=R*.008;g.stroke()}
  // el brillo de la luz en los surcos: dos cuñas opuestas, fijas (la luz no gira con el disco)
  g.globalCompositeOperation='lighter';
  for(const a0 of [-.95,2.2]){const sg=g.createRadialGradient(vx,vy,R*.45,vx,vy,R);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(.55,hsl(S.hue,30,85,.10));sg.addColorStop(.8,hsl(S.hue,40,85,.2));sg.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=sg;g.beginPath();g.moveTo(vx,vy);g.arc(vx,vy,R,a0,a0+.5);g.closePath();g.fill();
    g.fillStyle='rgba(255,255,255,.05)';g.beginPath();g.moveTo(vx,vy);g.arc(vx,vy,R,a0+.14,a0+.36);g.closePath();g.fill()}
  // motas de polvo, que giran con el disco
  g.fillStyle='rgba(255,255,255,.55)';for(const d of DUST){const a2=sp+d[1];g.globalAlpha=d[3];g.beginPath();g.arc(vx+Math.cos(a2)*R*d[0],vy+Math.sin(a2)*R*d[0],d[2]*R*.004,0,TAU);g.fill()}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  g.beginPath();g.arc(vx,vy,R,0,TAU);g.strokeStyle='rgba(255,255,255,.2)';g.lineWidth=1;g.stroke();
  OndaLabel(g,vx,vy,R*.4,sp,S,{disc:true});
  // el eje del plato
  const eg=g.createRadialGradient(vx-R*.01,vy-R*.012,0,vx,vy,R*.028);eg.addColorStop(0,'#fff');eg.addColorStop(1,'#7d828a');g.fillStyle=eg;g.beginPath();g.arc(vx,vy,R*.028,0,TAU);g.fill();
  // brazo: del borde al centro según lo que lleva sonando; en pausa se levanta
  const px=vx+R*1.12,py=vy-R*.95,len=R*1.5,p=Math.min(1,Math.max(0,S.prog??0)),d=R*(.94-.5*p),D=Math.hypot(px-vx,py-vy);
  const a=(len*len-d*d+D*D)/(2*D),hh=Math.sqrt(Math.max(0,len*len-a*a)),ux=(vx-px)/D,uy=(vy-py)/D,bx=px+ux*a,by=py+uy*a;
  // de los dos puntos donde el brazo alcanza el surco, el de abajo (el brazo baja hacia el disco)
  const x1=bx-uy*hh,y1=by+ux*hh,x2=bx+uy*hh,y2=by-ux*hh,[nx,ny]=y1>y2?[x1,y1]:[x2,y2];
  const tgt=S.hasItem?Math.atan2(ny-py,nx-px):Math.PI/2-.1;
  armA=armA==null?tgt:armA+(tgt-armA)*Math.min(1,dt*4);lift+=((S.on?0:1)-lift)*Math.min(1,dt*4);
  OndaArm(g,px,py,armA,len,R,lift,Math.PI/2-.1,R*.32,R*.14/Q);
  g.restore();
}
function paintUI(){
  const pod=app.kind()==='pod',q=s=>root.querySelector(s);
  q('#dkPlay').innerHTML=`<svg viewBox="0 0 24 24">${document.getElementById('playIco').innerHTML}</svg>`;q('#dkPlay').setAttribute('aria-label',document.getElementById('play').getAttribute('aria-label'));
  q('#dkPrev').innerHTML=document.getElementById(pod?'b15':'prev').innerHTML;q('#dkPrev').setAttribute('aria-label',pod?'Retroceder 15 segundos':'Anterior');
  q('#dkNext').innerHTML=document.getElementById(pod?'f30':'next').innerHTML;q('#dkNext').setAttribute('aria-label',pod?'Avanzar 30 segundos':'Siguiente');
  q('#dkT').textContent=document.getElementById('title').textContent;q('#dkS').textContent=document.getElementById('sub').textContent;
  const badge=document.getElementById('stationBadge'),live=q('#dkLive');
  const label=document.getElementById('liveTx').textContent;
  const id=label+'|'+badge.textContent+'|'+(badge.firstElementChild?.src||'');
  if(live.dataset.id!==id){
    live.dataset.id=id;live.textContent=label;
    if(!badge.hidden)live.append(' · ',...Array.from(badge.childNodes,n=>n.cloneNode(true)));
  }
}
window.OndaDeck={
  open:false,
  init(state,api){S=state;app=api;build()},
  show(){if(this.open)return;this.open=true;shelf=app.shelf();root.hidden=false;size();paintUI();this._t=setInterval(paintUI,400);app.theme()},
  close(){if(!this.open)return;this.open=false;root.hidden=true;clearInterval(this._t);app.theme()},
  draw(dt){
    if(!this.open||!W)return;
    ensureScene();
    // ondas: cada golpe hace vibrar el disco; la música, gotas sueltas por el borde
    if(S.on){
      // las gotas caen junto al canto del plato (la mitad de delante, que es la que toca el agua a la vista)
      const rim=a=>[L.vx+Math.cos(a)*L.R*1.16,L.vy+L.R*.085+Math.sin(a)*L.R*1.16*L.Q];
      if(S.beat){const [x,y]=rim(Math.random()*Math.PI);drop(x,y,.6+S.kick*.9)}
      if(S.t>nextDrop){nextDrop=S.t+.5+Math.random();const [x,y]=rim(.2+Math.random()*2.7);drop(x,y,.35+S.lv*.6)}
    }
    drawWater();drawDeck(dt);
  }
};
})();
