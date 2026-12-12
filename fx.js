// Efectos de fondo a pantalla completa de Onda.
// La app los dibuja con OndaFX.draw(dt, L) en cada fotograma; L es el centro y el radio de la carátula en pantalla.
(function(){
'use strict';
const TAU=Math.PI*2,rnd=Math.random;
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
function hslRgb(h,s,l){h=((h%360)+360)%360/360;s/=100;l/=100;const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
  const f=t=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};return [f(h+1/3)*255,f(h)*255,f(h-1/3)*255]}

let cv,g,S,W=0,H=0,DPR=1,L={cx:0,cy:0,r:1},cur=null,needInit=true;

/* ---------- la carátula: logo de la emisora, portada del podcast o del disco ---------- */
function art(x,y,r,rot=0){
  const A=S.art;
  g.save();g.translate(x,y);g.rotate(rot);g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
  const lg=g.createLinearGradient(-r,-r,r,r);lg.addColorStop(0,hsl(S.hue,78,62));lg.addColorStop(1,hsl(S.hue+48,72,56));
  g.fillStyle=lg;g.fillRect(-r,-r,2*r,2*r);
  const im=A.ok&&A.img;
  if(im&&A.cover){
    const s=Math.max(2*r/im.naturalWidth,2*r/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;g.drawImage(im,-w/2,-h/2,w,h);
  }else if(im){
    const q=r*1.24*.62/2;g.fillStyle='rgba(255,255,255,.94)';g.beginPath();
    if(g.roundRect)g.roundRect(-q,-q,2*q,2*q,q*.36);else g.rect(-q,-q,2*q,2*q);g.fill();
    const k=q*.86,s=Math.min(2*k/im.naturalWidth,2*k/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;g.drawImage(im,-w/2,-h/2,w,h);
  }else{
    g.fillStyle='#fff';g.font=`800 ${r*.6}px Manrope,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(A.initials||'♪',0,r*.04);
  }
  const sh=g.createRadialGradient(-r*.4,-r*.5,0,-r*.4,-r*.5,r*1.4);sh.addColorStop(0,'rgba(255,255,255,.22)');sh.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=sh;g.fillRect(-r,-r,2*r,2*r);
  g.restore();
  g.beginPath();g.arc(x,y,r,0,TAU);g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1.2;g.stroke();
}
function glow(x,y,r,a){const rg=g.createRadialGradient(x,y,r*.6,x,y,r*2.4);rg.addColorStop(0,hsl(S.hue,90,62,a));rg.addColorStop(1,hsl(S.hue,90,62,0));
  g.fillStyle=rg;g.beginPath();g.arc(x,y,r*2.4,0,TAU);g.fill()}

/* ---------- agua: ecuación de ondas en una rejilla, con refracción y brillos ---------- */
function Water(){
  const c=this.c=Math.max(3,Math.ceil(Math.sqrt(W*H/40000)));
  const w=this.w=Math.ceil(W/c)+3,h=this.h=Math.ceil(H/c)+3,n=w*h;
  this.a=new Float32Array(n);this.b=new Float32Array(n);this.bg=new Uint8ClampedArray(n*3);
  this.o=document.createElement('canvas');this.o.width=w;this.o.height=h;this.oc=this.o.getContext('2d');
  this.img=this.oc.createImageData(w,h);for(let i=3;i<n*4;i+=4)this.img.data[i]=255;
  this.m=[];this.acc=0;this.key='';
}
Water.prototype={
  // pantalla → rejilla
  sx(x){return x/this.c+1},sy(y){return y/this.c+1},
  drop(x,y,str,rad){
    const {w,h,a}=this,cx=this.sx(x),cy=this.sy(y),rr=Math.max(1.6,rad/this.c);
    for(let j=Math.max(1,Math.floor(cy-rr));j<=Math.min(h-2,Math.ceil(cy+rr));j++)
      for(let i=Math.max(1,Math.floor(cx-rr));i<=Math.min(w-2,Math.ceil(cx+rr));i++){
        const d=Math.hypot(i-cx,j-cy)/rr;if(d<1)a[j*w+i]-=str*(.5+.5*Math.cos(d*Math.PI));
      }
  },
  // pulso alrededor de un borde circular: la onda sale en anillo
  // pulso alrededor del borde; con «forma», cada punto empuja según la banda de frecuencias que le toca
  ring(x,y,r,str,forma){const n=Math.max(16,Math.round(r*TAU/(this.c*2.2)));for(let k=0;k<n;k++){const a=k/n*TAU,f=forma?forma(a):1;if(f>.05)this.drop(x+Math.cos(a)*(r+this.c*1.6),y+Math.sin(a)*(r+this.c*1.6),str*f,this.c*1.8)}},
  // el sonido «toca» el agua por el borde: graves por un lado, agudos por otro, y el reparto gira despacio
  play(x,y,r,amt){
    const n=12,rot=S.t*.22;
    for(let k=0;k<n;k++){
      const v=S.bins[(k*5+3)%64];
      if(v>.32&&Math.random()<.22+v*.25){const a=k/n*TAU+rot+(Math.random()-.5)*.4;
        this.drop(x+Math.cos(a)*(r+this.c*1.5),y+Math.sin(a)*(r+this.c*1.5),(v-.32)*amt,this.c*(1.4+v))}
    }
  },
  masks(list){this.m=list.map(([x,y,r])=>[this.sx(x),this.sy(y),r/this.c])},
  step(){
    const {w,h}=this;let a=this.a,b=this.b;const d=.987;
    for(let y=1;y<h-1;y++){let i=y*w+1;for(let x=1;x<w-1;x++,i++)b[i]=((a[i-1]+a[i+1]+a[i-w]+a[i+w])*.5-b[i])*d}
    for(const [mx,my,mr] of this.m){
      const r2=mr*mr;
      for(let y=Math.max(1,Math.floor(my-mr));y<=Math.min(h-2,Math.ceil(my+mr));y++)
        for(let x=Math.max(1,Math.floor(mx-mr));x<=Math.min(w-2,Math.ceil(mx+mr));x++)
          if((x-mx)**2+(y-my)**2<r2){const i=y*w+x;a[i]=0;b[i]=0}
    }
    this.a=b;this.b=a;
  },
  update(dt){this.acc=Math.min(this.acc+dt,.06);while(this.acc>=1/60){this.step();this.acc-=1/60}},
  // fondo del lago: el agua oscura toma el color de la emisora y una luz suave rodea el disco
  paintBg(){
    const key=`${S.hue}|${Math.round(L.cx/this.c)}|${Math.round(L.cy/this.c)}|${Math.round(L.r)}`;if(key===this.key)return;this.key=key;
    const {w,h,c,bg}=this,top=hslRgb(S.hue+190,35,13),bot=hslRgb(S.hue+215,45,4),lit=hslRgb(S.hue,70,30),sky=hslRgb(S.hue+30,40,22);
    for(let y=0;y<h;y++){const py=(y-1)*c,t=Math.min(1,Math.max(0,py/H));
      for(let x=0;x<w;x++){const px=(x-1)*c,i=(y*w+x)*3,dd=Math.hypot(px-L.cx,py-L.cy)/(L.r*3.4),gl=dd<1?(1-dd)**2:0;
        const band=Math.max(0,1-Math.abs((px-py*.55)/W-.15)*3)*.35;
        for(let k=0;k<3;k++)bg[i+k]=top[k]+(bot[k]-top[k])*t+lit[k]*gl*.9+sky[k]*band*(1-t)}}
  },
  render(){
    this.paintBg();
    const {w,h,a,bg}=this,d=this.img.data;
    for(let y=1;y<h-1;y++){let i=y*w+1,o=i*4;
      for(let x=1;x<w-1;x++,i++,o+=4){
        const hx=a[i-1]-a[i+1],hy=a[i-w]-a[i+w];
        let sx=x+(hx*.45|0),sy=y+(hy*.45|0);sx=sx<0?0:sx>=w?w-1:sx;sy=sy<0?0:sy>=h?h-1:sy;
        const j=(sy*w+sx)*3,lam=-hx*.55-hy*.85,sh=1+lam*.035,sp=lam>2.5?(lam-2.5)*(lam-2.5)*2.2:0;
        d[o]=bg[j]*sh+sp;d[o+1]=bg[j+1]*sh+sp;d[o+2]=bg[j+2]*sh+sp*1.05;
      }}
    this.oc.putImageData(this.img,0,0);
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(this.o,-this.c,-this.c,w*this.c,h*this.c);
  }
};
// sombra y menisco de un objeto que flota
const forma=a=>{const k=((a+S.t*.22)/TAU*64%64+64)%64|0;return .25+S.bins[k]*1.3};
function floatShadow(x,y,r){
  const sg=g.createRadialGradient(x+r*.05,y+r*.09,r*.85,x+r*.05,y+r*.09,r*1.22);sg.addColorStop(0,'rgba(0,0,0,.55)');sg.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=sg;g.beginPath();g.arc(x+r*.05,y+r*.09,r*1.22,0,TAU);g.fill();
}
function meniscus(x,y,r){g.globalCompositeOperation='lighter';g.beginPath();g.arc(x,y,r+1.5,0,TAU);g.strokeStyle=hsl(S.hue,60,75,.22);g.lineWidth=2;g.stroke();g.globalCompositeOperation='source-over'}

/* ---------- tocadiscos: la aguja recorre el disco del borde al centro ---------- */
function armGeo(R){
  const px=L.cx+R*1.1,py=L.cy-R*.93,len=R*1.45;
  return {px,py,len,rb:R*.15};
}
function needleAngle(R,p){
  const {px,py,len}=armGeo(R),d=R*(.94-(.94-.44)*p),D=Math.hypot(px-L.cx,py-L.cy);
  const a=(len*len-d*d+D*D)/(2*D),hh=Math.sqrt(Math.max(0,len*len-a*a));
  const ux=(L.cx-px)/D,uy=(L.cy-py)/D,bx=px+ux*a,by=py+uy*a;
  const x1=bx-uy*hh,y1=by+ux*hh,x2=bx+uy*hh,y2=by-ux*hh;
  const [x,y]=y1>y2?[x1,y1]:[x2,y2];
  return Math.atan2(y-py,x-px);
}
function drawArm(R,ang,lift){
  const {px,py,len,rb}=armGeo(R),ex=px+Math.cos(ang)*len,ey=py+Math.sin(ang)*len;
  const hx=ex+Math.cos(ang+.5)*R*.12,hy=ey+Math.sin(ang+.5)*R*.12;
  const cwx=px-Math.cos(ang)*R*.28,cwy=py-Math.sin(ang)*R*.28;
  const so=R*(.03+lift*.07);
  g.lineCap='round';
  // sombra
  g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=R*.05;g.beginPath();g.moveTo(cwx+so,cwy+so*1.4);g.lineTo(ex+so,ey+so*1.4);g.lineTo(hx+so,hy+so*1.4);g.stroke();
  // contrapeso
  g.strokeStyle='#3a3d44';g.lineWidth=R*.11;g.beginPath();g.moveTo(px,py);g.lineTo(cwx,cwy);g.stroke();
  // brazo
  const mg=g.createLinearGradient(px,py,ex,ey);mg.addColorStop(0,'#eef0f4');mg.addColorStop(1,'#9aa0aa');
  g.strokeStyle=mg;g.lineWidth=R*.042;g.beginPath();g.moveTo(px,py);g.lineTo(ex,ey);g.lineTo(hx,hy);g.stroke();
  // cápsula
  g.save();g.translate(hx,hy);g.rotate(ang+.5);g.fillStyle='#1d1f24';g.fillRect(-R*.05,-R*.045,R*.12,R*.09);g.fillStyle=hsl(S.hue,70,60);g.fillRect(R*.04,-R*.045,R*.025,R*.09);g.restore();
  // pivote
  const pg=g.createRadialGradient(px-rb*.3,py-rb*.3,0,px,py,rb);pg.addColorStop(0,'#f4f5f8');pg.addColorStop(1,'#6d727c');
  g.fillStyle=pg;g.beginPath();g.arc(px,py,rb*.55,0,TAU);g.fill();
}

/* ---------- los efectos ---------- */
const FX={
horizonte:{name:'Horizonte',desc:'Montañas y un cielo que cambia según la hora local.',init(){},draw(){
  const hour=new Date().getHours(),day=hour>=7&&hour<20;
  const sky=g.createLinearGradient(0,0,0,H*.68);
  sky.addColorStop(0,day?'#233966':'#090e25');sky.addColorStop(.71,day?'#aa6784':'#313061');sky.addColorStop(1,day?'#ffbf81':'#976083');
  g.fillStyle=sky;g.fillRect(0,0,W,H);
  g.fillStyle=day?'#ffe5af':'#e6eaff';g.beginPath();g.arc(W*.77,H*(.36-.16*Math.sin((hour-7)*Math.PI/13)),Math.min(W,H)*.07,0,TAU);g.fill();
  for(let i=0;i<5;i++){
    g.fillStyle=['#594668','#41365c','#29294a','#191c37','#101529'][i];
    g.beginPath();g.moveTo(0,H);
    for(let x=0;x<=W+10;x+=10){
      const u=x/W*7+i*2+S.t*.012;
      g.lineTo(x,H*(.35+i*.085+.065*Math.sin(u)+.025*Math.cos(3*u)+.007*Math.sin(13*u)));
    }
    g.lineTo(W,H);g.fill();
  }
  art(L.cx,L.cy,L.r);
}},
oceano:{name:'Océano',desc:'Crestas turquesa que acompañan el ritmo.',init(){},draw(){
  g.fillStyle='#06162b';g.fillRect(0,0,W,H);
  for(let i=0;i<32;i++){
    g.beginPath();g.moveTo(0,H);
    for(let x=0;x<=W+10;x+=10){
      const u=x*.012+i*.36+S.t*.48;
      g.lineTo(x,H*(.19+i*.03)+Math.sin(u)*(16+9*S.lv)+5*Math.sin(2.4*u-S.t));
    }
    g.lineTo(W,H);g.fillStyle=hsl(185+i,65,21-i*.4);g.fill();g.strokeStyle=hsl(182,80,68,.22+.18*Math.sin(i+S.t));g.stroke();
  }
  art(L.cx,L.cy,L.r);
}},
espacio:{name:'Espacio profundo',desc:'Tres planos de estrellas en movimiento lento.',init(){this.stars=Array.from({length:220},()=>[rnd()*W,rnd()*H,1+Math.floor(rnd()*3)])},draw(){
  g.fillStyle='#080919';g.fillRect(0,0,W,H);glow(L.cx,L.cy,L.r*2,.24);
  for(const [x,y,d] of this.stars){g.fillStyle=hsl(215+d*12,60,90,.25*d);g.fillRect((x+S.t*d*2)%W,y,d*.6,d*.6)}
  art(L.cx,L.cy,L.r);
}},
dial:{name:'Radio analógica',desc:'Escala de sintonía ámbar e indicador de nivel.',init(){},draw(){
  g.fillStyle='#17120f';g.fillRect(0,0,W,H);
  const y=L.cy+L.r*1.35;
  for(let i=-30;i<=30;i++){g.fillStyle='#dfad69';g.fillRect(L.cx+i*L.r/11,y,1,i%5?7:16)}
  g.fillStyle='#ff6235';g.fillRect(L.cx+L.r*(S.lv*2-1),y-6,3,28);
  art(L.cx,L.cy,L.r);
}},
vinilo:{name:'Vinilo sobre el agua',desc:'Un disco que gira posado en un lago. La música lo hace vibrar y las ondas recorren el agua; la aguja avanza del borde al centro como en un disco de verdad.',
  init(){this.wt=new Water();this.ang=null;this.lift=1},
  draw(dt){
    const R=L.r*1.5,wt=this.wt,ag=armGeo(R);
    wt.masks([[L.cx,L.cy,R+1],[ag.px,ag.py,ag.rb]]);
    if(S.on){
      if(S.beat)wt.ring(L.cx,L.cy,R,(4+S.lv*8)*(.6+S.kick*.6),forma);
      wt.play(L.cx,L.cy,R,9);
      const a=-S.spin*.9;wt.drop(L.cx+Math.cos(a)*(R+wt.c*1.4),L.cy+Math.sin(a)*(R+wt.c*1.4),.4+S.lv*.7,wt.c*1.6);
    }
    wt.update(dt);wt.render();
    // pie del brazo, también en el agua
    floatShadow(ag.px,ag.py,ag.rb);meniscus(ag.px,ag.py,ag.rb);
    const pg=g.createRadialGradient(ag.px-ag.rb*.4,ag.py-ag.rb*.4,0,ag.px,ag.py,ag.rb);pg.addColorStop(0,'#5b606b');pg.addColorStop(1,'#1b1d22');
    g.fillStyle=pg;g.beginPath();g.arc(ag.px,ag.py,ag.rb,0,TAU);g.fill();
    // disco
    floatShadow(L.cx,L.cy,R);meniscus(L.cx,L.cy,R);
    g.beginPath();g.arc(L.cx,L.cy,R,0,TAU);g.fillStyle='#0b0b0e';g.fill();
    for(let rr=R*.44;rr<R*.975;rr+=1.85){g.beginPath();g.arc(L.cx,L.cy,rr,0,TAU);g.strokeStyle=(rr|0)%2?'rgba(255,255,255,.085)':'rgba(0,0,0,.55)';g.lineWidth=1;g.stroke()}
    g.beginPath();g.arc(L.cx,L.cy,R*.985,0,TAU);g.strokeStyle='rgba(255,255,255,.1)';g.lineWidth=1.5;g.stroke();
    g.globalCompositeOperation='lighter';
    const tilt=.08*Math.sin(S.spin);
    for(const a0 of [-.95+tilt,2.2+tilt]){const sg=g.createRadialGradient(L.cx,L.cy,R*.4,L.cx,L.cy,R);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(.72,hsl(S.hue,50,82,.15));sg.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=sg;g.beginPath();g.moveTo(L.cx,L.cy);g.arc(L.cx,L.cy,R,a0,a0+.55);g.closePath();g.fill()}
    g.globalCompositeOperation='source-over';
    g.save();g.translate(L.cx,L.cy);g.rotate(S.spin);
    g.strokeStyle='rgba(255,255,255,.42)';g.lineWidth=1.5;
    for(let i=0;i<5;i++){
      g.beginPath();g.arc(0,0,R*(.5+.09*i),i*1.14,i*1.14+.14);g.stroke();
    }
    g.restore();
    art(L.cx,L.cy,R*.41,S.spin);
    g.beginPath();g.arc(L.cx,L.cy,R*.028,0,TAU);g.fillStyle='#0b0b0e';g.fill();
    // brazo: en reposo fuera del disco; sonando, sobre el surco que toca
    const rest=Math.PI/2-.08,target=S.hasItem?needleAngle(R,Math.min(1,Math.max(0,S.prog??0))):rest;
    if(this.ang==null)this.ang=target;
    this.ang+=(target-this.ang)*Math.min(1,dt*(Math.abs(target-this.ang)>.05?3:8));
    this.lift+=((S.on?0:1)-this.lift)*Math.min(1,dt*4);
    drawArm(R,this.ang,this.lift);
  }},

estanque:{name:'Estanque',desc:'La carátula flota en el agua. Cada golpe de la música lanza una onda que rebota y se cruza con las demás; toca la pantalla para dejar caer una gota.',
  init(){this.wt=new Water();this.next=0},
  tap(x,y){this.wt.drop(x,y,40,this.wt.c*2.4)},
  draw(dt){
    const wt=this.wt,r=L.r;
    wt.masks([[L.cx,L.cy,r+1]]);
    if(S.on){
      if(S.beat)wt.ring(L.cx,L.cy,r,(5+S.lv*9)*(.6+S.kick*.6),forma);
      wt.play(L.cx,L.cy,r,10);
      if(S.t>this.next){this.next=S.t+.9+rnd()*1.6;wt.drop(rnd()*W,rnd()*H,22+rnd()*18,wt.c*2)}
    }
    wt.update(dt);wt.render();
    floatShadow(L.cx,L.cy,r);meniscus(L.cx,L.cy,r);
    art(L.cx,L.cy,r);
  }},

aurora:{name:'Aurora boreal',desc:'Cortinas de luz del color de la emisora que ondulan y suben con los graves, sobre un cielo estrellado.',
  init(){this.st=Array.from({length:90},()=>[rnd(),rnd()*.7,rnd()*TAU])},
  draw(){
    const {t,hue,lv}=S;g.globalCompositeOperation='source-over';
    const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#03040a');sky.addColorStop(1,hsl(hue+200,40,7));g.fillStyle=sky;g.fillRect(0,0,W,H);
    for(const [x,y,p] of this.st){g.fillStyle=`rgba(255,255,255,${.25+.35*Math.sin(t*1.5+p)**2})`;g.fillRect(x*W,y*H,1.4,1.4)}
    g.globalCompositeOperation='lighter';
    const offs=[0,42,-46,150];
    for(let k=0;k<4;k++){
      const top=[],y0=H*(.06+.08*k),hh=H*(.3+.26*lv)*(1-k*.12);
      for(let x=-30;x<=W+30;x+=14)top.push([x,y0+Math.sin(x*.005+t*(.25+.09*k)+k*2.1)*H*.06+Math.sin(x*.016-t*.8+k)*H*.02]);
      g.beginPath();top.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
      for(let i=top.length-1;i>=0;i--){const [x,y]=top[i];g.lineTo(x,y+hh*(.75+.25*Math.sin(x*.011+t*1.1+k)))}
      g.closePath();
      const gr=g.createLinearGradient(0,y0-H*.05,0,y0+hh);
      gr.addColorStop(0,hsl(hue+offs[k],95,60,0));gr.addColorStop(.18,hsl(hue+offs[k],95,62,.4-k*.06));gr.addColorStop(.55,hsl(hue+offs[k]+30,90,55,.12));gr.addColorStop(1,hsl(hue+offs[k],90,50,0));
      g.fillStyle=gr;g.fill();
    }
    glow(L.cx,L.cy,L.r*(1+lv*.25),.3);
    g.globalCompositeOperation='source-over';
    art(L.cx,L.cy,L.r);
  }},

polvo:{name:'Polvo de estrellas',desc:'Una galaxia de partículas orbita la carátula; los graves la empujan hacia fuera y cada estrella deja estela.',
  init(){const n=W*H>500000?900:650;this.p=[[],[],[]];
    for(let i=0;i<n;i++)this.p[i%3].push({a:rnd()*TAU,d:L.r*1.25+rnd()**1.6*Math.max(W,H)*.55,s:rnd()});
    g.fillStyle='#04050a';g.fillRect(0,0,W,H)},
  draw(dt){
    const {hue,kick,lv}=S;
    g.globalCompositeOperation='source-over';g.fillStyle='rgba(4,5,10,.2)';g.fillRect(0,0,W,H);
    g.globalCompositeOperation='lighter';
    const sp=(.2+.9*lv)*dt;
    this.p.forEach((arr,b)=>{
      g.fillStyle=hsl(hue+[-25,15,60][b],95,[70,62,75][b],.85);
      for(const p of arr){p.a+=sp*Math.sqrt(L.r*1.25/p.d)*1.6;const d=p.d+kick*26*(1-p.s)*(L.r*1.6/p.d);
        g.fillRect(L.cx+Math.cos(p.a)*d,L.cy+Math.sin(p.a)*d*.58,1.8,1.8)}
    });
    glow(L.cx,L.cy,L.r*(1+kick*.15),.16);
    g.globalCompositeOperation='source-over';art(L.cx,L.cy,L.r);
  }},

neon:{name:'Neón cromático',desc:'Un ecualizador circular de neón en tres colores que se separan con cada golpe y vuelven a juntarse en blanco.',
  init(){},
  draw(){
    const {hue,kick,t,bins}=S,N=96;
    g.globalCompositeOperation='source-over';g.fillStyle='#030305';g.fillRect(0,0,W,H);
    g.globalCompositeOperation='lighter';g.lineCap='round';
    for(let k=0;k<3;k++){
      const oa=k*TAU/3+t*.7,om=1+kick*L.r*.09,ox=Math.cos(oa)*om,oy=Math.sin(oa)*om;
      g.beginPath();
      for(let i=0;i<N;i++){const a=i/N*TAU-Math.PI/2,m=i<N/2?i:N-i,v=bins[Math.min(63,Math.floor(m/(N/2)*48))];
        const r0=L.r*1.12,r1=r0+4+v*L.r*1.25;g.moveTo(L.cx+ox+Math.cos(a)*r0,L.cy+oy+Math.sin(a)*r0);g.lineTo(L.cx+ox+Math.cos(a)*r1,L.cy+oy+Math.sin(a)*r1)}
      const c=hue+k*120;g.strokeStyle=hsl(c,100,58,.16);g.lineWidth=9;g.stroke();g.strokeStyle=hsl(c,100,62,.9);g.lineWidth=2.4;g.stroke();
    }
    g.beginPath();g.arc(L.cx,L.cy,L.r*1.05+kick*6,0,TAU);g.strokeStyle=`rgba(255,255,255,${.2+kick*.5})`;g.lineWidth=1.5;g.stroke();
    g.globalCompositeOperation='source-over';art(L.cx,L.cy,L.r*.92);
  }},

lava:{name:'Lámpara de lava',desc:'Burbujas de cera de los colores de la emisora que suben, se funden y se separan; los graves las hinchan.',
  init(){this.o=document.createElement('canvas');const w=this.w=96,h=this.h=Math.max(48,Math.round(96*H/W));this.o.width=w;this.o.height=h;
    this.c=this.o.getContext('2d');this.img=this.c.createImageData(w,h);this.hue=-1},
  draw(){
    const {hue,t,lv}=S,w=this.w,h=this.h,d=this.img.data;
    if(this.hue!==hue){this.hue=hue;this.A=hslRgb(hue,85,58);this.B=hslRgb(hue+55,85,52);this.G=hslRgb(hue+200,45,7);this.G2=hslRgb(hue,50,14)}
    const bl=[];for(let i=0;i<8;i++){const rr=(.1+.035*Math.sin(i*1.9)+lv*.035)*w;
      bl.push([w*(.5+.34*Math.sin(t*.12*(1+i*.15)+i*1.7)),h*(.5+.44*Math.sin(t*.085*(1+i*.12)+i*2.4)),rr*rr])}
    const A=this.A,B=this.B,G=this.G,G2=this.G2;let o=0;
    for(let y=0;y<h;y++){const fy=y/h;
      for(let x=0;x<w;x++,o+=4){let f=0;for(const [bx,by,r2] of bl){const dx=x-bx,dy=y-by;f+=r2/(dx*dx+dy*dy+1)}
        if(f>1){const m=Math.min(1,(f-1)*.9),sh=.75+.25*m;
          d[o]=(A[0]+(B[0]-A[0])*fy)*sh+40*(1-m);d[o+1]=(A[1]+(B[1]-A[1])*fy)*sh+40*(1-m);d[o+2]=(A[2]+(B[2]-A[2])*fy)*sh+40*(1-m)}
        else{const e=f>.75?(f-.75)*2:0;d[o]=G[0]+(G2[0]-G[0])*fy+A[0]*e*.6;d[o+1]=G[1]+(G2[1]-G[1])*fy+A[1]*e*.6;d[o+2]=G[2]+(G2[2]-G[2])*fy+A[2]*e*.6}
        d[o+3]=255}}
    this.c.putImageData(this.img,0,0);
    g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(this.o,0,0,W,H);
    g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.arc(L.cx,L.cy+L.r*.12,L.r*1.04,0,TAU);g.fill();
    art(L.cx,L.cy,L.r);
  }},
};

function size(){
  DPR=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);needInit=true;
}
window.OndaFX={
  list:Object.entries(FX).map(([id,f])=>({id,name:f.name,desc:f.desc})),
  init(canvas,state){cv=canvas;g=cv.getContext('2d');S=state;size();addEventListener('resize',size)},
  set(id){if(FX[id]&&cur!==FX[id]){cur=FX[id];needInit=true}},
  tap(x,y){cur?.tap?.(x,y)},
  draw(dt,l){
    if(!cur)return;L=l;
    g.setTransform(DPR,0,0,DPR,0,0);g.globalCompositeOperation='source-over';
    if(needInit){needInit=false;g.clearRect(0,0,W,H);cur.init()}
    cur.draw(dt);
    g.globalCompositeOperation='source-over';
  }
};
})();

