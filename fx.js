// Efectos de fondo a pantalla completa de Onda.
// La app los dibuja con OndaFX.draw(dt, L) en cada fotograma; L es el centro y el radio de la carátula en pantalla.
(function(){
'use strict';
const TAU=Math.PI*2,rnd=Math.random;
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
function hslRgb(h,s,l){h=((h%360)+360)%360/360;s/=100;l/=100;const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
  const f=t=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};return [f(h+1/3)*255,f(h)*255,f(h-1/3)*255]}

let cv,g,S,W=0,H=0,DPR=1,L={cx:0,cy:0,r:1},cur=null,curId='',needInit=true;
const hueOf=t=>{let h=0;for(const c of String(t))h=(h*31+c.charCodeAt(0))>>>0;return h};

/* ---------- la carátula: logo de la emisora, portada del podcast o del disco ---------- */
function art(x,y,r,rot=0){
  const A=S.art;
  if(window.OndaLabel&&!(A.ok&&A.img&&(A.cover||Math.min(A.img.naturalWidth,A.img.naturalHeight)>=300))){OndaLabel(g,x,y,r,rot,S);return}
  g.save();g.translate(x,y);g.rotate(rot);g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
  const im=A.ok&&A.img;
  let lg=g.createLinearGradient(-r,-r,r,r);lg.addColorStop(0,hsl(S.hue,48,68));lg.addColorStop(1,hsl(S.hue+48,38,40));
  if(im&&!A.cover){lg=g.createRadialGradient(-r*.32,-r*.48,0,0,0,r*1.05);lg.addColorStop(0,'#fff');lg.addColorStop(.62,'#f1f3f7');lg.addColorStop(1,'#dde2ea')}
  g.fillStyle=lg;g.fillRect(-r,-r,2*r,2*r);
  if(im&&A.cover){
    const s=Math.max(2*r/im.naturalWidth,2*r/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;g.drawImage(im,-w/2,-h/2,w,h);
  }else if(im){
    const k=Math.min(r*.76,Math.max(24,Math.min(im.naturalWidth,im.naturalHeight)*2)),s=Math.min(2*k/im.naturalWidth,2*k/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;g.drawImage(im,-w/2,-h/2,w,h);
  }else{
    g.fillStyle='#fff';g.font=`800 ${r*.6}px Manrope,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(A.initials||'♪',0,r*.04);
  }
  const sh=g.createRadialGradient(-r*.4,-r*.5,0,-r*.4,-r*.5,r*1.4);sh.addColorStop(0,'rgba(255,255,255,.22)');sh.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=sh;g.fillRect(-r,-r,2*r,2*r);
  g.restore();
  g.beginPath();g.arc(x,y,r,0,TAU);g.strokeStyle=A.ok&&!A.cover?hsl(S.hue,70,60,.85):'rgba(255,255,255,.3)';g.lineWidth=A.ok&&!A.cover?3:1.2;g.stroke();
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
  return {px,py,len,rb:R*.17};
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
  if(window.OndaArm){const {px,py,len}=armGeo(R);OndaArm(g,px,py,ang,len,R,lift,Math.PI/2-.08);return}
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

/* ---------- WebGL: paisajes con luz realista ----------
   Los dibuja la tarjeta gráfica con sombreadores propios de Onda, a resolución reducida para no gastar batería.
   Si el dispositivo no tiene WebGL, cada efecto usa su versión sencilla («fallback»). */
let glc=null,gl=null,glBuf=null,glOK=null,glBroken=false,lvSlow=0;const glProgs={};
function glSetup(){
  if(glOK!==null)return glOK&&!glBroken;
  try{
    glc=document.createElement('canvas');glc.id='glbg';glc.setAttribute('aria-hidden','true');
    glc.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;display:none';
    cv.before(glc);
    const st=document.createElement('style');st.textContent='html:not(.fx) #glbg{display:none!important}';document.head.append(st);
    gl=glc.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
    if(!gl)throw 0;
    glBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,glBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    glc.addEventListener('webglcontextlost',e=>{e.preventDefault();glBroken=true});
    glOK=true;
  }catch{glOK=false;glc?.remove();glc=null}
  return glOK;
}
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const HEAD=`precision highp float;
uniform vec2 R;uniform float T,LV,K,DAY,SUN;uniform vec3 B,C1,C2,D;uniform float BN[16];
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n2(p);p=m*p;a*=.5;}return v;}
float fbm3(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<3;i++){v+=a*n2(p);p=m*p;a*=.5;}return v;}
vec3 tone(vec3 c){c=1.-exp(-c*1.25);return pow(c,vec3(.92));}
float vig(vec2 uv){uv-=.5;return 1.-dot(uv,uv)*.9;}
`;
function glProg(id,fs){
  if(glProgs[id])return glProgs[id];
  const mk=(t,src)=>{const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh};
  const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,HEAD+fs));
  gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
  const u={};for(const n of ['R','T','LV','K','DAY','SUN','B','C1','C2','D','BN'])u[n]=gl.getUniformLocation(pr,n);
  return glProgs[id]={pr,u};
}
// altura del sol según la hora local: 1 a mediodía, 0 al amanecer y al anochecer, negativa de noche
function sunNow(){const d=new Date(),h=d.getHours()+d.getMinutes()/60;return Math.sin((h-7)/12*Math.PI)}
function glDraw(id,fs){
  const k=Math.min(DPR,Math.sqrt(360000/(W*H))),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
  if(glc.width!==w||glc.height!==h){glc.width=w;glc.height=h}
  const P=glProg(id,fs),u=P.u;gl.useProgram(P.pr);gl.viewport(0,0,w,h);
  gl.bindBuffer(gl.ARRAY_BUFFER,glBuf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const avg=(a,b)=>{let t=0;for(let i=a;i<b;i++)t+=S.bins[i];return t/(b-a)};
  const c1=hslRgb(S.hue,78,60),c2=hslRgb(S.hue+48,70,58),sun=sunNow();
  gl.uniform2f(u.R,w,h);gl.uniform1f(u.T,S.t);lvSlow+=((S.on?S.lv:S.lv*.4)-lvSlow)*(id==='aurora'?.02:1);gl.uniform1f(u.LV,lvSlow);gl.uniform1f(u.K,id==='aurora'?0:S.kick);
  gl.uniform3f(u.B,avg(0,8),avg(8,28),avg(28,64));
  gl.uniform3f(u.C1,c1[0]/255,c1[1]/255,c1[2]/255);gl.uniform3f(u.C2,c2[0]/255,c2[1]/255,c2[2]/255);
  gl.uniform3f(u.D,L.cx*k,(H-L.cy)*k,L.r*k);
  gl.uniform1f(u.SUN,sun);gl.uniform1f(u.DAY,Math.min(1,Math.max(0,sun*2.2+.25)));
  if(u.BN){const bn=new Float32Array(16);for(let i=0;i<16;i++){let t=0;for(let j=0;j<4;j++)t+=S.bins[i*4+j];bn[i]=t/4}gl.uniform1fv(u.BN,bn)}
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(FX[id]?.pts)glPoints(k,c1,c2);
}
/* ---- partículas en la tarjeta gráfica: cada estrella calcula su órbita (rotación diferencial: las de dentro giran más deprisa) ---- */
let ptsP=null,ptsBuf=null,ptsN=0;
const VS_PTS=`precision highp float;attribute vec4 a;uniform vec2 R;uniform float T,LV,K;uniform vec3 D,C1,C2,B;varying vec3 vc;varying float va;
void main(){
  float r=a.x,ang=a.y+r*4.6+T*.11/(.18+r);
  float rr=r*(1.+K*.07*(1.-r)+B.x*.05);
  vec2 p=vec2(cos(ang),sin(ang)*.5)*rr*D.z*3.4;p.y+=a.z*D.z*.22*(1.-r*.7);
  vec2 pos=D.xy+p;gl_Position=vec4(pos/R*2.-1.,0.,1.);
  gl_PointSize=(1.+a.w*2.6)*(R.y/620.)*(1.+B.z*.5)+(r<.12?2.:0.);
  vec3 core=vec3(1.,.9,.74);vc=mix(mix(core,C1*1.15+.1,smoothstep(.05,.4,r)),C2*1.1+.1,smoothstep(.45,1.,r)+a.w*.2);
  va=(.25+.75*(1.-r))*(.55+LV*.7)*(.6+.4*sin(T*(1.+a.w*3.)+a.y*7.));
}`;
const FS_PTS=`precision highp float;varying vec3 vc;varying float va;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);gl_FragColor=vec4(vc*va*exp(-d*16.),1.);}`;
function glPoints(k,c1,c2){
  if(!ptsP){
    const mk=(t,src)=>{const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh};
    const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS_PTS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS_PTS));gl.bindAttribLocation(pr,0,'a');gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
    const u={};for(const n of ['R','T','LV','K','D','C1','C2','B'])u[n]=gl.getUniformLocation(pr,n);ptsP={pr,u};
    // tres brazos espirales con dispersión; el núcleo, más denso
    ptsN=14000;const a=new Float32Array(ptsN*4),gauss=()=>(rnd()+rnd()+rnd()-1.5)/1.5;
    for(let i=0;i<ptsN;i++){const r=Math.pow(rnd(),.62),arm=Math.floor(rnd()*3);
      a[i*4]=r;a[i*4+1]=arm*TAU/3+gauss()*(.5*(1-r)+.18);a[i*4+2]=gauss();a[i*4+3]=rnd()}
    ptsBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ptsBuf);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
  }
  const u=ptsP.u,avg=(x,y)=>{let t=0;for(let i=x;i<y;i++)t+=S.bins[i];return t/(y-x)};
  gl.useProgram(ptsP.pr);gl.bindBuffer(gl.ARRAY_BUFFER,ptsBuf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
  gl.uniform2f(u.R,glc.width,glc.height);gl.uniform1f(u.T,S.t);gl.uniform1f(u.LV,S.lv);gl.uniform1f(u.K,S.kick);
  gl.uniform3f(u.D,L.cx*k,(H-L.cy)*k,L.r*k);gl.uniform3f(u.C1,c1[0]/255,c1[1]/255,c1[2]/255);gl.uniform3f(u.C2,c2[0]/255,c2[1]/255,c2[2]/255);
  gl.uniform3f(u.B,avg(0,8),avg(8,28),avg(28,64));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArrays(gl.POINTS,0,ptsN);gl.disable(gl.BLEND);
}

// Océano: el sol (o la luna) está detrás de la carátula; su reflejo cruza el mar
const FS_OCEANO=`
vec3 sky(vec3 r,float gold){
  float y=max(r.y,0.);
  vec3 top=mix(vec3(.01,.015,.05),vec3(.12,.3,.62),DAY),hor=mix(vec3(.05,.07,.15),vec3(.62,.74,.86),DAY);
  hor=mix(hor,vec3(1.,.5,.27),gold);top=mix(top,vec3(.2,.16,.36),gold*.7);
  return mix(hor,top,pow(y,.45));
}
void main(){
  vec2 fc=gl_FragCoord.xy;float f=R.y*.95;
  float hy=D.y-D.z*.35;                     // horizonte, un poco por debajo del centro de la carátula
  float gold=smoothstep(-.15,.1,SUN)*(1.-smoothstep(.15,.55,SUN));
  vec3 sunc=SUN>-.05?mix(vec3(1.,.55,.3),vec3(1.,.93,.8),smoothstep(.1,.6,SUN)):vec3(.78,.85,1.);
  sunc=mix(sunc,C1*1.3+.15,.2);
  vec3 sdir=normalize(vec3(0.,(D.y-hy)/f,1.));
  vec3 col;
  if(fc.y>hy){
    vec3 r=normalize(vec3((fc.x-D.x)/f,(fc.y-hy)/f,1.));
    col=sky(r,gold);
    float d=length(fc-D.xy)/D.z;
    col+=sunc*(exp(-d*1.6)*.9+exp(-d*.45)*.25)*(1.+K*.15);
    // nubes en perspectiva, iluminadas por el sol
    vec2 cp=vec2(r.x/(r.y+.06),1./(r.y+.06))*.9+vec2(T*.015,0.);
    float c=smoothstep(.5,.85,fbm(cp*1.3));
    vec3 cc=mix(vec3(.08,.08,.12),mix(vec3(.85,.85,.9),sunc,.6),DAY*.7+gold*.5+.15);
    col=mix(col,cc*(.6+.5*exp(-d*.6)),c*.75*smoothstep(0.,.08,r.y));
    // estrellas de noche
    float st=step(.996,h2(floor(fc*.7)))*(1.-DAY)*smoothstep(.05,.3,r.y)*(.6+.4*sin(T*3.+h2(floor(fc*.7))*30.));
    col+=st*.9;
  }else{
    float dy=(hy-fc.y)/f+1e-3;float z=1./dy;
    vec2 P=vec2((fc.x-D.x)/f*z,z);
    vec3 v=normalize(vec3((fc.x-D.x)/f,-dy,1.));
    float amp=.55+LV*1.1+K*.25,t=T*.8;
    #define W(q) (amp*(.34*sin(dot(q,vec2(.82,.57))*1.25+t*1.05)+.2*sin(dot(q,vec2(-.6,.8))*2.2+t*1.6)+.1*sin(dot(q,vec2(.3,-.95))*3.9+t*2.3)+.3*fbm3(q*1.4+vec2(t*.12,t*.31))))
    float e=.03+.01*z,h=W(P);
    float gx=(W(P+vec2(e,0.))-h)/e,gz=(W(P+vec2(0.,e))-h)/e;
    vec3 n=normalize(vec3(-gx,1.+z*.22,-gz));
    float fr=.02+.98*pow(1.-max(dot(-v,n),0.),5.);
    vec3 r=reflect(v,n);r.y=abs(r.y);
    vec3 refl=sky(r,gold);
    float sp=max(dot(r,sdir),0.);
    vec3 deep=mix(vec3(.0,.02,.05),vec3(.0,.12,.17),DAY);deep=mix(deep,C1*.18,.25);
    col=mix(deep+vec3(.0,.06,.07)*max(h,0.)*DAY,refl,fr);
    col+=sunc*(pow(sp,700.)*25.+pow(sp,60.)*.8+pow(sp,8.)*.06)*(SUN>-.05?1.:.6);
    float foam=smoothstep(.55,.95,h/amp)*(.35+K*.6)*exp(-z*.05);
    col=mix(col,vec3(.85,.9,.95)*(.4+DAY*.6),foam*.35);
    col=mix(col,sky(vec3(0.,.02,1.),gold),smoothstep(4.,40.,z));
  }
  gl_FragColor=vec4(tone(col)*vig(fc/R),1.);
}`;

// Espacio profundo: nebulosa con volumen, polvo y estrellas en tres planos; el núcleo brilla detrás de la carátula
const FS_ESPACIO=`
void main(){
  vec2 fc=gl_FragCoord.xy,uv=(fc-D.xy)/R.y;float t=T*.018;
  vec2 q=vec2(fbm(uv*2.1+t),fbm(uv*2.1+vec2(5.2,1.3)-t));
  vec2 r=vec2(fbm(uv*2.+3.6*q+vec2(1.7,9.2)+t*1.6),fbm(uv*2.+3.6*q+vec2(8.3,2.8)));
  float f=fbm(uv*2.4+3.8*r);
  vec3 col=mix(vec3(.01,.008,.03),C1*.95,clamp(f*f*1.7,0.,1.));
  col=mix(col,C2*1.15,clamp(length(q)*.62,0.,1.)*.55);
  col=mix(col,vec3(1.,.92,.85),clamp(pow(r.x,4.)*1.6,0.,1.)*.45);
  float dust=smoothstep(.42,.78,fbm(uv*4.6-q*2.2+t*.6));
  col*=mix(1.,.28,dust);
  col*=.45+1.05*f*(.82+B.x*.55);
  float d=length(fc-D.xy)/D.z;
  col+=C1*.85*exp(-d*.75)*(.55+K*.45)+vec3(1.,.95,.9)*exp(-d*2.)*.32;
  for(int i=0;i<3;i++){
    float fi=float(i),sc=50.+fi*38.;
    vec2 p=uv*sc+vec2(T*(.25+fi*.35),T*.05*fi);vec2 id=floor(p),fp=fract(p)-.5;float hh=h2(id+fi*17.);
    if(hh>.982){float tw=.55+.45*sin(T*(1.5+hh*4.)+hh*50.)*(.55+B.z*.8);
      col+=mix(vec3(.75,.82,1.),vec3(1.,.86,.72),h2(id*3.1))*smoothstep(.16,0.,length(fp))*tw*(1.3-fi*.3);}
  }
  gl_FragColor=vec4(tone(col)*vig(fc/R),1.);
}`;

// Horizonte: el cielo sigue la hora real; cordilleras con perspectiva atmosférica, luz en las crestas y bruma
const FS_HORIZONTE=`
void main(){
  vec2 fc=gl_FragCoord.xy,uv=fc/R;float asp=R.x/R.y,x=uv.x*asp;
  float gold=smoothstep(-.15,.1,SUN)*(1.-smoothstep(.15,.55,SUN));
  vec3 top=mix(vec3(.015,.02,.06),vec3(.12,.3,.64),DAY),hor=mix(vec3(.06,.06,.15),vec3(.7,.8,.9),DAY);
  hor=mix(hor,vec3(1.,.52,.3),gold);top=mix(top,vec3(.24,.18,.42),gold*.65);
  vec3 col=mix(hor,top,pow(uv.y,.65));
  vec2 sp=vec2(.74*asp,.5+.36*SUN);float sd=length(vec2(x,uv.y)-sp);
  vec3 sc=SUN>-.05?mix(vec3(1.,.58,.32),vec3(1.,.95,.86),smoothstep(.1,.6,SUN)):vec3(.84,.9,1.);
  col+=sc*(exp(-sd*70.)*2.2+exp(-sd*7.)*.3*(SUN>-.05?1.:.45));
  float st=step(.996,h2(floor(fc*.6)))*(1.-DAY)*smoothstep(.45,.8,uv.y)*(.6+.4*sin(T*2.+h2(floor(fc*.6))*40.));
  col+=st;
  float cl=fbm(vec2(x*2.2+T*.012,uv.y*5.5));
  col=mix(col,mix(vec3(.3,.28,.38),sc,.55)*(.35+.65*DAY+gold*.4),smoothstep(.55,.85,cl)*smoothstep(.55,.85,uv.y)*.65);
  for(int i=0;i<5;i++){
    float fi=float(i),base=.5-fi*.07,amp=.1+fi*.025;
    float hgt=base+amp*(fbm(vec2(x*(1.1+fi*.55)+fi*13.+T*.003*(fi+1.),fi*3.7))-.5)*2.2;
    float far=1.-fi/4.5;
    vec3 mc=mix(vec3(.05,.055,.09),vec3(.16,.2,.26),DAY);
    mc=mix(mc,hor,far*.72);
    float rim=smoothstep(.014,0.,hgt-uv.y);mc+=sc*rim*.22*(1.-far*.5)*(.35+DAY+gold);
    mc*=.88+.24*fbm3(vec2(x*14.,uv.y*30.)+fi);
    col=uv.y<hgt?mc:col;
    col=mix(col,hor*(1.+C1*.15),smoothstep(.07,0.,abs(uv.y-(hgt-.035)))*.16*(1.-fi/6.));
  }
  col+=C1*.06*LV;
  gl_FragColor=vec4(tone(col)*vig(uv),1.);
}`;

// Aurora boreal: cortinas de luz con rayos sobre un lago que las refleja
const FS_AURORA=`
void main(){
  vec2 fc=gl_FragCoord.xy,uv=fc/R;float asp=R.x/R.y,hz=.3;
  bool lake=uv.y<hz;vec2 q=vec2(uv.x*asp,uv.y);
  if(lake){q.y=2.*hz-uv.y;q.x+=.004*sin(uv.y*200.+T*.6)*(hz-uv.y)*6.;}
  vec3 col=mix(vec3(.004,.012,.04),vec3(.015,.04,.1),1.-q.y);
  float st=step(.995,h2(floor(vec2(q.x*R.y,q.y*R.y)*.7)))*smoothstep(.35,.7,q.y)*(.75+.25*sin(T*.7+q.x*90.));
  col+=st*.8;
  vec3 acc=vec3(0.);
  for(int i=0;i<3;i++){
    float fi=float(i),cx=q.x*1.25+fi*.9;
    float base=.6+fi*.07+.07*sin(cx*1.9+T*.05+fi*2.)+.06*(fbm3(vec2(cx*1.4,T*.015+fi))-.5);
    float d=q.y-base;
    float band=smoothstep(-.025,.0,d)*exp(-max(d,0.)*(3.2+fi*1.8));
    float rays=fbm(vec2(cx*7.+T*.035,q.y*.9-T*.02+fi));rays=pow(rays,1.8)*2.;
    vec3 c=mix(vec3(.12,1.,.52),vec3(.6,.22,1.),smoothstep(.0,.22,d));c=mix(c,C1,.22);
    acc+=c*band*rays*(.7+LV*.3)*(1.-fi*.22);
  }
  col+=acc;
  float hill=hz+.035+.045*fbm3(vec2(q.x*3.2,2.));
  if(!lake&&uv.y<hill)col=vec3(.004,.008,.016)+acc*.04;
  if(lake)col=col*.55+vec3(0.,.005,.015);
  gl_FragColor=vec4(tone(col)*vig(uv),1.);
}`;


// Lámpara de lava: burbujas de cera unidas con la «unión suave» de Inigo Quilez, iluminadas como cera brillante
const FS_LAVA=`
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float field(vec2 p,float asp){
  float d=p.y-.035;d=smin(d,.97-p.y,.12);
  for(int i=0;i<9;i++){
    float fi=float(i),hh=fract(sin(fi*12.9)*43758.5);
    vec2 c=vec2(asp*(.5+.34*sin(T*.035*(1.+hh)+fi*2.1)),.5+.47*sin(T*.045*(.7+hh*.6)+fi*1.7));
    float r=.055+.04*hh+LV*.022+B.x*.018;
    d=smin(d,length(p-c)-r,.17);
  }
  return d;
}
void main(){
  vec2 fc=gl_FragCoord.xy,p=fc/R.y;float asp=R.x/R.y;
  float d=field(p,asp),e=2./R.y;
  #define HT(x) (1.-pow(1.-clamp(-(x)/.09,0.,1.),2.))
  float h0=HT(d),hx=HT(field(p+vec2(e,0.),asp)),hy=HT(field(p+vec2(0.,e),asp));
  vec2 gr=vec2(hx-h0,hy-h0)/e*.045;
  vec3 liq=mix(vec3(.02,.015,.03),C2*.12,p.y);
  vec3 col=liq+C1*.28*exp(-max(d,0.)*14.);           // resplandor de la cera en el líquido
  if(d<0.){
    float th=h0;
    vec3 n=normalize(vec3(-gr,1.));
    vec3 l=normalize(vec3(-.45,.6,.65)),h=normalize(l+vec3(0.,0.,1.));
    float df=max(dot(n,l),0.),sp=pow(max(dot(n,h),0.),48.),rim=pow(1.-n.z,2.);
    vec3 wax=mix(C1,C2,smoothstep(.1,.9,p.y));
    col=wax*(.18+.75*df)+wax*th*.35+vec3(1.,.95,.9)*sp*.9+C1*rim*.5;
  }
  float gx=abs(p.x/asp-.5);col+=vec3(.6,.7,.9)*smoothstep(.47,.5,gx)*.08;   // reflejo del cristal en los bordes
  gl_FragColor=vec4(tone(col)*vig(fc/R),1.);
}`;

// Neón: un tubo de neón que dibuja el espectro alrededor de la carátula, con brillo gaussiano, colores separados y un suelo que lo refleja
const FS_NEON=`
float band(float x){float v=0.;for(int i=0;i<16;i++){v+=BN[i]*max(0.,1.-abs(float(i)-x));}return v;}
float tube(vec2 q,float sh){
  float a=atan(q.x,q.y),m=abs(a)/3.14159*15.;            // simétrico respecto al eje vertical
  float rr=D.z*(1.14+.9*band(m+sh));
  float dist=abs(length(q)-rr);
  return smoothstep(2.2,0.,dist)*1.6+exp(-dist*dist/(D.z*D.z*.012))*.9+exp(-dist/(D.z*.35))*.25;
}
void main(){
  vec2 fc=gl_FragCoord.xy;float fy=D.y-D.z*2.35;
  vec3 col=mix(vec3(.01,.0,.03),vec3(.05,.01,.09),fc.y/R.y);
  vec2 o=vec2(cos(T*.7),sin(T*.7))*(1.+K*D.z*.06);
  vec2 q=fc;bool fl=fc.y<fy;
  if(fl)q.y=2.*fy-fc.y;
  vec3 neon=vec3(tube(q-D.xy+o,0.)*C1.r,tube(q-D.xy,.15)*C1.g,tube(q-D.xy-o,.3)*C1.b)*1.2+vec3(tube(q-D.xy,0.))*C2*.35;
  float ring=exp(-abs(length(q-D.xy)-D.z*1.04)/1.5)*(.5+K*.8);neon+=vec3(1.)*ring*.5;
  if(fl){
    float zz=1./max((fy-fc.y)/R.y,.002),xw=(fc.x-D.x)/R.y*zz;
    float gxl=abs(fract(xw*1.2)-.5),gzl=abs(fract(zz*.6+T*.35)-.5);
    float grid=exp(-gxl*R.y/zz*.9)+exp(-gzl*20.);
    col=vec3(.01,0.,.02)+C2*grid*.5*exp(-zz*.06)+neon*.35*exp(-(fy-fc.y)/R.y*4.);
    col+=C1*exp(-abs(fc.y-fy)*.15)*.6;
  }else col+=neon+C1*exp(-abs(fc.y-fy)*.08)*.15;
  gl_FragColor=vec4(tone(col)*vig(fc/R),1.);
}`;

// Polvo de estrellas: fondo con nebulosa tenue y núcleo; las estrellas son partículas (ver glPoints)
const FS_POLVO=`
void main(){
  vec2 fc=gl_FragCoord.xy,uv=(fc-D.xy)/R.y;
  float n=fbm(uv*2.2+vec2(T*.01,0.));
  vec3 col=vec3(.006,.006,.018)+C2*.06*n*n+C1*.05*smoothstep(.4,.9,fbm(uv*1.4-T*.008));
  float d=length(vec2(uv.x,uv.y*2.))*R.y/D.z;
  col+=vec3(1.,.88,.7)*exp(-d*1.1)*(.35+K*.25)+C1*exp(-d*.45)*.18;
  gl_FragColor=vec4(tone(col),1.);
}`;

/* ---------- Radio analógica: dial de una radio antigua alrededor de la carátula ---------- */
function woodCloth(){
  const o=document.createElement('canvas');o.width=Math.round(W*DPR);o.height=Math.round(H*DPR);const c=o.getContext('2d');c.scale(DPR,DPR);
  const wd=c.createLinearGradient(0,0,W,H);wd.addColorStop(0,'#5a3218');wd.addColorStop(.5,'#3e2110');wd.addColorStop(1,'#2a160a');c.fillStyle=wd;c.fillRect(0,0,W,H);
  for(let i=0;i<220;i++){const y=rnd()*H,a=.03+rnd()*.06;c.strokeStyle=rnd()<.5?`rgba(255,210,160,${a})`:`rgba(0,0,0,${a*1.6})`;c.lineWidth=.6+rnd()*1.6;c.beginPath();
    for(let x=-10;x<=W+10;x+=12)c.lineTo(x,y+Math.sin(x*.012+i)*6+Math.sin(x*.05+i*3)*1.5);c.stroke()}
  // tela del altavoz con su trama
  const m=Math.min(W,H)*.06,x0=m,y0=m*1.4,w=W-2*m,h=H-m*2.6,t=document.createElement('canvas');t.width=t.height=6;const tc=t.getContext('2d');
  tc.fillStyle='#5b4a38';tc.fillRect(0,0,6,6);tc.fillStyle='rgba(20,12,6,.5)';tc.fillRect(0,0,6,1);tc.fillRect(0,3,6,1);tc.fillStyle='rgba(255,230,190,.14)';tc.fillRect(0,0,1,6);tc.fillRect(3,0,1,6);
  c.save();c.beginPath();c.roundRect?c.roundRect(x0,y0,w,h,m*.9):c.rect(x0,y0,w,h);c.clip();c.fillStyle=c.createPattern(t,'repeat');c.fillRect(x0,y0,w,h);
  const sh=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.2,W/2,H/2,Math.max(W,H)*.7);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=sh;c.fillRect(x0,y0,w,h);c.restore();
  c.strokeStyle='rgba(0,0,0,.6)';c.lineWidth=6;c.beginPath();c.roundRect?c.roundRect(x0,y0,w,h,m*.9):c.rect(x0,y0,w,h);c.stroke();
  c.strokeStyle='rgba(255,220,170,.18)';c.lineWidth=1.5;c.beginPath();c.roundRect?c.roundRect(x0-2,y0-2,w+4,h+4,m*.9):c.rect(x0-2,y0-2,w+4,h+4);c.stroke();
  return o;
}

/* ---------- los efectos ---------- */
const FX={
horizonte:{name:'Horizonte',desc:'Cordilleras con bruma bajo un cielo que sigue la hora real: amanecer, día, atardecer y noche estrellada.',fs:FS_HORIZONTE,init(){},over(){floatShadow(L.cx,L.cy,L.r);art(L.cx,L.cy,L.r)},fallback(){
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
oceano:{name:'Océano',desc:'Mar abierto con el sol (o la luna) tras la carátula y su reflejo en el agua; el oleaje crece con la música.',fs:FS_OCEANO,init(){},over(){art(L.cx,L.cy,L.r)},fallback(){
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
espacio:{name:'Espacio profundo',desc:'Una nebulosa con volumen y polvo estelar; su núcleo late con los graves y las estrellas titilan con los agudos.',fs:FS_ESPACIO,init(){this.stars=Array.from({length:220},()=>[rnd()*W,rnd()*H,1+Math.floor(rnd()*3)])},over(){g.beginPath();g.arc(L.cx,L.cy,L.r+2,0,TAU);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.5;g.stroke();art(L.cx,L.cy,L.r)},fallback(){
  g.fillStyle='#080919';g.fillRect(0,0,W,H);glow(L.cx,L.cy,L.r*2,.24);
  for(const [x,y,d] of this.stars){g.fillStyle=hsl(215+d*12,60,90,.25*d);g.fillRect((x+S.t*d*2)%W,y,d*.6,d*.6)}
  art(L.cx,L.cy,L.r);
}},
dial:{name:'Radio analógica',desc:'El frente de una radio antigua: madera, tela de altavoz, escala iluminada con aguja y un vúmetro que se mueve con el sonido.',
  init(){this.bg=null;this.ang=null},
  draw(){
    const {r}=L,cx=L.cx,cy=L.cy,hue=S.hue;
    if(!this.bg||this.bg.width!==Math.round(W*DPR))this.bg=woodCloth();
    g.drawImage(this.bg,0,0,W,H);
    const r0=r*1.08,r1=r*1.62,a0=Math.PI*.78,a1=Math.PI*2.22;
    // luz ámbar de la escala, que respira con la música
    const lit=.75+.25*S.lv+.08*Math.sin(S.t*7)*S.lv;
    const gl=g.createRadialGradient(cx,cy,r0,cx,cy,r1*1.25);gl.addColorStop(0,`rgba(255,184,92,${.9*lit})`);gl.addColorStop(.55,`rgba(255,140,50,${.55*lit})`);gl.addColorStop(1,'rgba(255,120,40,0)');
    g.fillStyle=gl;g.beginPath();g.arc(cx,cy,r1*1.25,0,TAU);g.fill();
    g.beginPath();g.arc(cx,cy,r1,0,TAU);g.arc(cx,cy,r0,0,TAU,true);g.fillStyle=`rgba(255,226,170,${.55*lit})`;g.fill('evenodd');
    // escala FM 88–108 y AM
    g.save();g.translate(cx,cy);
    for(let i=0;i<=40;i++){const a=a0+(a1-a0)*i/40,maj=i%4===0;g.strokeStyle='rgba(60,30,10,.85)';g.lineWidth=maj?2:1;
      g.beginPath();g.moveTo(Math.cos(a)*(r1-2),Math.sin(a)*(r1-2));g.lineTo(Math.cos(a)*(r1-(maj?r*.17:r*.09)),Math.sin(a)*(r1-(maj?r*.17:r*.09)));g.stroke();
      if(maj){g.fillStyle='rgba(55,25,8,.92)';g.font=`700 ${Math.max(9,r*.13)}px Manrope,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';
        g.fillText(String(88+i/2),Math.cos(a)*(r1-r*.3),Math.sin(a)*(r1-r*.3))}}
    g.fillStyle='rgba(55,25,8,.8)';g.font=`800 ${Math.max(8,r*.1)}px Manrope,system-ui,sans-serif`;g.textAlign='center';
    g.fillText('FM · MHz',0,-r1+r*.42);
    g.restore();
    // aguja: la frecuencia sale del nombre de la emisora; tiembla un poco con el sonido
    const fq=((hueOf(S.art.initials+S.hue))%40)/40,target=a0+(a1-a0)*fq+Math.sin(S.t*9)*S.lv*.012;
    this.ang=this.ang==null?target:this.ang+(target-this.ang)*.06;
    g.strokeStyle='#d8261b';g.lineWidth=2.5;g.lineCap='round';g.shadowColor='rgba(255,60,30,.7)';g.shadowBlur=8;
    g.beginPath();g.moveTo(cx+Math.cos(this.ang)*r0,cy+Math.sin(this.ang)*r0);g.lineTo(cx+Math.cos(this.ang)*(r1+r*.05),cy+Math.sin(this.ang)*(r1+r*.05));g.stroke();g.shadowBlur=0;
    // cristal: reflejo
    g.save();g.beginPath();g.arc(cx,cy,r1,0,TAU);g.arc(cx,cy,r0,0,TAU,true);g.clip('evenodd');
    const rf=g.createLinearGradient(cx-r1,cy-r1,cx+r1*.2,cy+r1*.2);rf.addColorStop(0,'rgba(255,255,255,.35)');rf.addColorStop(.35,'rgba(255,255,255,.06)');rf.addColorStop(.36,'rgba(255,255,255,0)');
    g.fillStyle=rf;g.fillRect(cx-r1,cy-r1,2*r1,2*r1);g.restore();
    // bisel cromado
    const bz=g.createLinearGradient(cx-r1,cy-r1,cx+r1,cy+r1);bz.addColorStop(0,'#f4f5f7');bz.addColorStop(.3,'#8a8f98');bz.addColorStop(.55,'#e9ebef');bz.addColorStop(1,'#4b4f57');
    g.strokeStyle=bz;g.lineWidth=r*.09;g.beginPath();g.arc(cx,cy,r1+r*.045,0,TAU);g.stroke();
    g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=2;g.beginPath();g.arc(cx,cy,r0,0,TAU);g.stroke();
    // vúmetro de aguja (analógico): la aguja tiene inercia y vuelve despacio, como en los aparatos de verdad
    {
      const mw=r*.66,mh=r*.38,mx=cx-mw/2,my=cy+r*1.35-mh/2;
      this.vu=(this.vu||0)+((Math.min(1,S.lv*1.25+S.kick*.15)-(this.vu||0))*(S.lv*1.25>(this.vu||0)?.25:.06));
      g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.roundRect?g.roundRect(mx+2,my+3,mw,mh,r*.05):g.rect(mx+2,my+3,mw,mh);g.fill();
      const fg=g.createLinearGradient(0,my,0,my+mh);fg.addColorStop(0,'#fff3d6');fg.addColorStop(1,'#f0d9a6');g.fillStyle=fg;
      g.beginPath();g.roundRect?g.roundRect(mx,my,mw,mh,r*.05):g.rect(mx,my,mw,mh);g.fill();
      const ox=cx,oy=my+mh*.92,ar=mh*.72,s0=-Math.PI*.78,s1=-Math.PI*.22;
      g.lineWidth=1;for(let i=0;i<=12;i++){const a=s0+(s1-s0)*i/12,red=i>=9;g.strokeStyle=red?'#c0281e':'#3a2a1a';
        g.beginPath();g.moveTo(ox+Math.cos(a)*ar,oy+Math.sin(a)*ar);g.lineTo(ox+Math.cos(a)*(ar-(i%3?r*.03:r*.06)),oy+Math.sin(a)*(ar-(i%3?r*.03:r*.06)));g.stroke()}
      g.strokeStyle='#c0281e';g.lineWidth=2.5;g.beginPath();g.arc(ox,oy,ar+1,s0+(s1-s0)*.75,s1);g.stroke();
      g.fillStyle='#3a2a1a';g.font=`800 ${r*.07}px Manrope,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('VU',ox,oy-ar*.38);
      const na=s0+(s1-s0)*this.vu;g.strokeStyle='#1d1610';g.lineWidth=1.6;g.beginPath();g.moveTo(ox,oy);g.lineTo(ox+Math.cos(na)*ar*.98,oy+Math.sin(na)*ar*.98);g.stroke();
      g.fillStyle='#1d1610';g.beginPath();g.arc(ox,oy,r*.025,0,TAU);g.fill();
      const gl2=g.createLinearGradient(mx,my,mx,my+mh*.55);gl2.addColorStop(0,'rgba(255,255,255,.45)');gl2.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gl2;g.fillRect(mx,my,mw,mh*.55);
      g.strokeStyle=bz;g.lineWidth=r*.03;g.beginPath();g.roundRect?g.roundRect(mx,my,mw,mh,r*.05):g.rect(mx,my,mw,mh);g.stroke();
    }
    floatShadow(cx,cy,r*.98);art(cx,cy,r);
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
    if(!window.OndaArm){const pg=g.createRadialGradient(ag.px-ag.rb*.4,ag.py-ag.rb*.4,0,ag.px,ag.py,ag.rb);pg.addColorStop(0,'#5b606b');pg.addColorStop(1,'#1b1d22');
    g.fillStyle=pg;g.beginPath();g.arc(ag.px,ag.py,ag.rb,0,TAU);g.fill()}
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
    (window.OndaLabel?(x,y,r,a)=>OndaLabel(g,x,y,r,a,S,{disc:true}):art)(L.cx,L.cy,R*.41,S.spin);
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

aurora:{name:'Aurora boreal',desc:'Cortinas de luz con rayos que se mueven con la música, reflejadas en un lago en calma.',fs:FS_AURORA,
  init(){this.st=Array.from({length:90},()=>[rnd(),rnd()*.7,rnd()*TAU])},
  over(){art(L.cx,L.cy,L.r)},
  fallback(){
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

polvo:{name:'Polvo de estrellas',desc:'Una galaxia de catorce mil estrellas con tres brazos espirales gira alrededor de la carátula; los graves la expanden.',fs:FS_POLVO,pts:true,over(){art(L.cx,L.cy,L.r)},
  init(){const n=W*H>500000?900:650;this.p=[[],[],[]];
    for(let i=0;i<n;i++)this.p[i%3].push({a:rnd()*TAU,d:L.r*1.25+rnd()**1.6*Math.max(W,H)*.55,s:rnd()});
    g.fillStyle='#04050a';g.fillRect(0,0,W,H)},
  fallback(dt){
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

neon:{name:'Neón',desc:'Un tubo de neón dibuja la música alrededor de la carátula, con sus colores separándose en cada golpe y reflejado en un suelo de cuadrícula.',fs:FS_NEON,over(){art(L.cx,L.cy,L.r*.92)},
  init(){},
  fallback(){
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

lava:{name:'Lámpara de lava',desc:'Cera brillante que sube, se funde y se separa con luz y reflejos; los graves la hinchan.',fs:FS_LAVA,over(){art(L.cx,L.cy,L.r)},
  init(){this.o=document.createElement('canvas');const w=this.w=96,h=this.h=Math.max(48,Math.round(96*H/W));this.o.width=w;this.o.height=h;
    this.c=this.o.getContext('2d');this.img=this.c.createImageData(w,h);this.hue=-1},
  fallback(){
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
  const r=cv.getBoundingClientRect(),w=Math.round(r.width)||innerWidth,h=Math.round(r.height)||innerHeight;
  DPR=Math.min(2,devicePixelRatio||1);
  if(w===W&&h===H&&cv.width===Math.round(w*DPR))return;
  W=w;H=h;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);needInit=true;
}
window.OndaFX={
  list:Object.entries(FX).map(([id,f])=>({id,name:f.name,desc:f.desc})),
  init(canvas,state){cv=canvas;g=cv.getContext('2d');S=state;size();addEventListener('resize',size);new ResizeObserver(size).observe(cv);addEventListener('pageshow',size)},
  set(id){if(FX[id]&&cur!==FX[id]){cur=FX[id];curId=id;needInit=true}},
  tap(x,y){cur?.tap?.(x,y)},
  draw(dt,l){
    if(!cur)return;L=l;
    g.setTransform(DPR,0,0,DPR,0,0);g.globalCompositeOperation='source-over';
    if(needInit){needInit=false;g.clearRect(0,0,W,H);cur.init()}
    const useGL=!!cur.fs&&glSetup();
    if(glc)glc.style.display=useGL?'block':'none';
    if(useGL){
      try{glDraw(curId,cur.fs)}catch(e){glBroken=true;console.warn('Onda: efecto sin WebGL',e)}
      g.clearRect(0,0,W,H);cur.over(dt);
    }else (cur.fallback||cur.draw).call(cur,dt);
    g.globalCompositeOperation='source-over';
  }
};
})();

