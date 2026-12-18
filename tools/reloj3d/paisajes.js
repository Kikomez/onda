// Escenas del reloj. El bucle, la hora y los controles pertenecen a reloj.js.
import * as T from 'three';
const V=(...v)=>new T.Vector3(...v),{cos,sin,PI,min,max,abs,pow,floor}=Math,TAU=2*PI;
export function crearPaisaje(id){
 const R=new T.WebGLRenderer({antialias:id!=='ventana',powerPreference:'low-power'});
 R.setClearColor(0x030916,1);
 let w,h,p,angle=0,tilt=0,t=0,style=0,scene,ready=true,failed=false,disposed=false,target,post;
 let seed=141,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[floor(rand()*a.length)]
const plane=new T.PlaneGeometry(2,2),quad='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
function mesh(parent,geo,mat){let o=new T.Mesh(geo,mat);parent.add(o);return o}
function shader(v,f,values,extra={}){return new T.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}])),...extra})}
function surface(x,y){let a=document.createElement('canvas');a.width=x;a.height=y;return a.getContext('2d')}
function earth(){
scene=new T.Scene();let camera=new T.PerspectiveCamera(42,1,.1,100),group=new T.Group();scene.add(group);camera.position.z=5
let star=[],col=[]
for(let i=0;i<4200;i++){star.push(rand()*38-19,rand()*22-11,-9-rand()*12);let b=pow(rand(),4);col.push(.56*b,.76*b,b)}
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(star,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));scene.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:.042})))
ready=false;
const loader=new T.TextureLoader();
let remaining=3;
function load(name){
  return loader.load(new URL('paisajes/'+name,import.meta.url).href,map=>{
    if(disposed)map.dispose();
    else if(!--remaining)ready=true;
  },undefined,()=>{failed=true});
}
let mat=shader('varying vec2 v;varying vec3 n;varying vec3 eye;void main(){n=normalMatrix*normal;v=uv;vec4 pt=modelViewMatrix*vec4(position,1.);eye=-pt.xyz;gl_Position=projectionMatrix*pt;}',`
varying vec2 v;varying vec3 n,eye;uniform sampler2D day,night,cloud;uniform float tm;uniform float phase;
void main(){vec3 N=normalize(n),L=normalize(vec3(.86,.64,phase)),E=normalize(eye);float sun=dot(N,L),rim=1.-max(0.,dot(N,E));vec3 a=texture2D(day,v).rgb;
float clouds=texture2D(cloud,vec2(fract(v.x+tm*.0008),v.y)).r;
vec3 b=texture2D(night,v).rgb;
vec3 dark=vec3(.012,.036,.105)+a*vec3(.11,.19,.32)+b*vec3(2.,1.26,.63);
vec3 bright=a*vec3(.92,1.04,1.24)+vec3(.013,.06,.12);
vec3 color=mix(dark,bright*(.58+.52*max(0.,sun)),smoothstep(-.16,.22,sun));
color+=clouds*mix(.08,.42,smoothstep(-.25,.4,sun));
color+=vec3(.12,.44,.94)*pow(rim,2.)*(.44+smoothstep(-.6,.6,sun));
color+=vec3(.57,.84,1.)*pow(rim,6.);gl_FragColor=vec4(color,1.);}`,{day:load('earth_atmos_2048.jpg'),cloud:load('earth_clouds_1024.png'),night:load('earth_lights_2048.png'),tm:0,phase:0})
let globe=mesh(group,new T.SphereGeometry(1,128,80),mat)
let glow=surface(512,512),g=glow.createRadialGradient(256,256,158,256,256,256);g.addColorStop(0,'#2d92ff');g.addColorStop(.24,'#1963c95c');g.addColorStop(1,'#0e458000');glow.fillStyle=g;glow.fillRect(0,0,512,512)
let halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow.canvas),blending:T.AdditiveBlending,depthWrite:false}));group.add(halo)
function ll(a,b){a*=PI/180;b*=PI/180;return V(cos(a)*sin(b),sin(a),cos(a)*cos(b))}
globe.rotation.y=-PI/2
let base=ll(40.416,-3.7),tracks=[]
for(let [la,lo] of [[40.7,-74],[51.5,-.1],[35.7,139],[30,31],[6,3],[-23,-46],[59,18],[25,55]]){
let end=ll(la,lo),curve=new T.CatmullRomCurve3(Array.from({length:61},(_,i)=>base.clone().lerp(end,i/60).normalize().multiplyScalar(1.005+base.distanceTo(end)*.18*sin(PI*i/60))))
mesh(group,new T.TubeGeometry(curve,64,.0013,4),new T.MeshBasicMaterial({color:0x74e9ff,transparent:true,opacity:.65}))
let dot=mesh(group,new T.SphereGeometry(.009,10,8),new T.MeshBasicMaterial({color:0xffe6aa}));dot.position.copy(end)
tracks.push([curve,mesh(group,dot.geometry,new T.MeshBasicMaterial({color:0xffffff})),rand()])}
let pin=mesh(group,new T.SphereGeometry(.017),new T.MeshBasicMaterial({color:0xffad48}));pin.position.copy(base)
let ring=mesh(group,new T.RingGeometry(.95,1,44),new T.MeshBasicMaterial({color:0xffc682,transparent:true,side:T.DoubleSide}));ring.position.copy(base).multiplyScalar(1.007);ring.lookAt(base.clone().multiplyScalar(2))
return ()=>{camera.aspect=w/h;camera.updateProjectionMatrix();let r=min(p?1.06:1.43,(w/h)*(p?1.64:.91))
group.scale.setScalar(r);group.position.set(p?0:Math.min(1.55,w/h*.58),p?-.34:0,0);group.rotation.order='YXZ';group.rotation.set(.51+tilt,-.08+.54*sin(.066*t)+angle,0,'XYZ')
halo.scale.setScalar(3.21);ring.scale.setScalar(.024+.05*(t%1));ring.material.opacity=1-t%1;mat.uniforms.phase.value=[-.25,.76,-1.25][style];mat.uniforms.tm.value=t
for(let [a,b,k] of tracks)b.position.copy(a.getPoint((t*.185+k)%1))
R.render(scene,camera)}
}
function rain(){
scene=new T.Scene();let camera=new T.Camera(),b=surface(1800,1100)
let sky=b.createLinearGradient(0,0,0,740)
;['#0b1330','#403663','#d96882','#ffaf7b'].forEach((col,i)=>sky.addColorStop(i/3,col))
b.fillStyle=sky;b.fillRect(0,0,1800,1100)
let lights=['#ffc575','#ff7294','#87ecff','#dfedff','#ffa161']
function light(x,y,r,col,a){
 b.globalAlpha=a;b.fillStyle=col;b.beginPath();b.arc(x,y,r,0,TAU);b.fill();b.globalAlpha=1}
for(let j=0;j<3;j++)for(let x=0;x<1800;){
let W=30+rand()*105,H=(rand()*330+50)*(1-.19*j)
b.fillStyle=['#614568','#292449','#0c1834'][j];b.fillRect(x,720-H,W,H)
let co=pick(lights)
for(let xx=x+6;xx<x+W-8;xx+=10)for(let y=740-H;y<720;y+=15)if(rand()<.3)light(xx,y,2,co,rand())
x+=W+rand()*14}
for(let [x,H,W]of [[1120,465,52],[750,300,65],[1490,380,70],[450,455,65]]){
b.fillStyle='#19203c';b.fillRect(x-W/2,720-H,W,H);b.fillRect(x-4,630-H,8,105)
let hue=pick(lights);for(let y=730-H;y<695;y+=13){b.fillStyle=hue;b.fillRect(x-W*.46,y,W*.92,rand()*4)}
light(x,629-H,8,'#ff315e',1)}
b.fillStyle='#07162f';b.fillRect(0,720,1800,390)
for(let i=0;i<100;i++){let x=rand()*1800,col=pick(lights);light(x,710-rand()*40,4+rand()*10,col,.8)
for(let j=0;j<68;j++)light(x+rand()*27-14,720+rand()*400,rand()*11,col,.18)}
let f=surface(1800,1100);// El desenfoque por reducción funciona también en Safari sin CanvasFilter.
let soft=surface(97,60);soft.drawImage(b.canvas,0,0,97,60);
f.filter='blur(8px)';f.drawImage(soft.canvas,0,0,1800,1100);f.filter='blur(3px)'
b=f
for(let i=0;i<160;i++)light(rand()*1800,610+rand()*200,3+rand()*14,pick(lights),rand()*.63)
for(let i=0;i<38;i++)light(rand()*1800,850+rand()*250,11+rand()*39,pick(lights),rand()*.45)
let u=shader(quad,`varying vec2 v;uniform sampler2D photo;uniform float tm,ratio,shift,climate;
vec3 noise(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.xxy+a.yzz)*a.zyx);}
float drop(vec2 q,float zoom,float speed){
q*=zoom;q.x+=.028*sin(q.y*4.+tm*1.3);q.y+=tm*speed+.035*sin(tm*3.+floor(q.x)*9.)*speed;
vec3 n=noise(floor(q));vec2 d=fract(q)-.5-(n.xy-.5)*.64;
d.y*=speed>0.?.72:.97;float r=.018+.152*n.z*n.z;
float z=dot(d,d)/(r*r);
return sqrt(max(0.,1.-z))*r;
}
float field(vec2 q){return drop(q,18.,0.)+drop(q+8.7,34.,0.)*.6+drop(q,7.,.69)+drop(q+1.6,11.,1.4)*.85;}
void main(){vec2 q=(v-.5)*vec2(ratio,1.);vec2 uv=.5+(v-.5)*min(vec2(1.),vec2(ratio/1.636,1.636/ratio))*.88+vec2(.045+.032*sin(shift+tm*.08),.0);
float z=field(q);vec2 e=vec2(.001,0.);vec2 d=vec2(field(q+e)-field(q-e),field(q+e.yx)-field(q-e.yx))*22.;
vec3 color=texture2D(photo,clamp(uv+d*.34,.02,.98)).rgb;
if(climate==1.) color=color.bgr*vec3(.65,1.08,1.35);
if(climate==2.) color=vec3(dot(color,vec3(.32,.54,.14)))*vec3(.94,1.06,1.17);
float a=smoothstep(.0,.04,z);
color*=1.-a*.43;color+=vec3(.48,.73,.96)*a*(.2+max(0.,d.y));color+=vec3(.94,.94,1.)*pow(max(0.,1.-length(d-vec2(.21,-.37))*2.4),3.)*a;
color+=noise(floor(gl_FragCoord.xy)).r*.028;
gl_FragColor=vec4(color,1.);}`,{photo:new T.CanvasTexture(f.canvas),ratio:1,tm:0,shift:0,climate:0})
mesh(scene,plane,u)
return ()=>{u.uniforms.climate.value=style;u.uniforms.tm.value=t;u.uniforms.ratio.value=w/h;u.uniforms.shift.value=angle;R.render(scene,camera)}}
// Ciudad portuaria al anochecer. Las fachadas se agrupan por lotes, también los
// vehículos. El segundo pase usa la escena del mismo fotograma para el reflejo.
function town(){
 scene=new T.Scene();
 const camera=new T.PerspectiveCamera(44,1,.1,180);
 const blocks=[],lamps=[],traffic=[],cube=new T.BoxGeometry(),tmp=new T.Object3D();
 const add=(x,y,z,a,b,d,color,rot=0)=>blocks.push([x,y,z,a,b,d,color,rot]);
 function beam(x,y,u,v,z,r,color){
  add((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),r,r,color,Math.atan2(v-y,u-x))
 }
 function lamp(x,y,z,r,color){
  lamps.push([x,y,z,r,color]);add(x,y,z,r*.13,r*.13,.04,0xfff3db)
 }
 const tones=[0x132339,0x29354d,0x1e2b43,0x303856,0x353048],lit=[0xffe6af,0xffae63,0x8bcaff,0xffdf96,0xc3ebff];
 function tower(x,z,W,H,accent,spire){
  const skin=pick(tones),step=.245;
  add(x,H/2,z,W,H,W,skin);
  let front=z+W/2+.009;
  add(x-W*.46,H/2,front,W*.08,H,.012,0x684859);
  add(x+W*.43,H/2,front,W*.14,H,.012,0x101a2d);
  let pitch=.125+rand()*.16,tint=pick(lit);
  for(let y=.4;y<H-.1;y+=step){
   let on=rand()<.61
   for(let a=-W*.39;a<W*.35;a+=pitch){
    let light=on&&rand()<.55
    add(x+a,y,front,pitch*.68,.117,.017,light?(rand()<.72?tint:pick(lit)):0x425475)
   }
  }
  add(x,H+.09,z,W*.84,.18,W*.84,0x16172c);
  if(accent){
   for(let side of [-1,1]) add(x+side*W*.48,H/2,front+.02,.034,H,.03,accent)
   add(x,H-.06,front, W,.08,.04,accent)
  }
  if(spire){
   for(let k=0;k<4;k++){
    let width=W*(.8-.17*k)
    add(x,H+.19+k*.38,z,width,.39,width,skin)
    add(x,H+.32+k*.38,z,width+.03,.043,width+.03,accent||0xffc875)
   }
   add(x,H+2,z,.05,1.1,.05,0x252137);lamp(x,H+2.55,z,.46,0xff4229)
  }
 }
 for(let layer=0;layer<3;layer++){
  let z=-35+layer*7;
  for(let x=-62;x<62;){let width=1+rand()*2.9,H=1+rand()*(9-layer*1.6);
   add(x,H/2,z,width,H,width,0x394263);x+=width*.85}
 }
 // Dos agujas escalonadas, azoteas técnicas y un frente de edificios bajos.
 for(let x=-37;x<37;){
  let W=1.1+rand()*1.43,H=2.2+rand()*4.6;
  tower(x,-13-rand()*3,W,H,rand()<.5?0:pick(lit),rand()<.21);x+=W+.25
 }
 tower(-3.15,-11,2.1,7.65,0xffb464,true);tower(3.2,-10,1.83,6.1,0x75eeff,true)
 for(let x=-30;x<30;x+=1.84)tower(x,-6,1.65,.85+rand()*2.18,0,false)
 add(0,.32,-4,68,.64,1,0x151c30)
 for(let x=-28;x<=28;x+=.69)lamp(x,.67,-3.48,.46,0xff943b)
 // Puente colgante. Los tirantes llegan al tablero y las cadenas de luces
 // siguen las parábolas entre los dos pilonos.
 const top=1.28,span=2.72;
 add(0,top-.12,0,50,.24,1,0x14182b)
 add(0,top-.2,.52,50,.035,.01,0xffac56)
 for(let side of [-1,1]){
  let x=side*span
  for(let z of [-.51,.51]){
   add(x,2.03,z,.19,4.06,.2,0x24243b)
   add(x+.071,2.13,z+.102,.028,3.8,.01,0xffcb85)
   add(x,.33,z,.4,.66,.42,0x141528)
   lamp(x,4.12,z,.36,0xff5652)
  }
  for(let y of [2.78,3.72])add(x,y,0,.2,.14,1.2,0x353346)
 }
 for(let k=-48;k<48;k++){
  const y=x=>1.51+2.42*pow(abs(x)<=span?x/span:max(0,1-(abs(x)-span)/4.3),2)
  let x=k*span/16,u=(k+1)*span/16
  beam(x,y(x),u,y(u),.52,.035,0xffd084)
  add(x,(y(x)+top)/2,.52,.014,y(x)-top,.014,0x9b7363)
  if(k%2===0)lamp(x,y(x),.55,.18,0xffc458)
 }
 for(let k=-24;k<=24;k++){
  add(k,top+.19,.48,.015,.38,.015,0x181321);lamp(k,top+.38,.5,.255,0xffa137)
 }
 const solid=new T.MeshBasicMaterial(),instances=new T.InstancedMesh(cube,solid,blocks.length);
 scene.add(instances);
 function put(o,i,x,y,z,a,b,d,color,rot=0){
  tmp.position.set(x,y,z);tmp.scale.set(a,b,d);tmp.rotation.z=rot;tmp.updateMatrix()
  o.setMatrixAt(i,tmp.matrix);if(color!=null)o.setColorAt(i,new T.Color(color))
 }
 blocks.forEach((v,i)=>put(instances,i,...v));blocks.length=0
 const glow=surface(64,64),rad=glow.createRadialGradient(32,32,0,32,32,32);
 for(let [pos,c] of [[0,'#fff'],[.12,'#ffffffaa'],[.36,'#ffffff36'],[1,'#ffffff00']])rad.addColorStop(pos,c)
 glow.fillStyle=rad;glow.fillRect(0,0,64,64)
 const lights=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.CanvasTexture(glow.canvas),blending:T.AdditiveBlending,transparent:true,depthWrite:false}),lamps.length)
 lamps.forEach(([x,y,z,r,c],i)=>put(lights,i,x,y,z,r,r,1,c));scene.add(lights)
 for(let k=0;k<48;k++){
  const dir=k%2?1:-1,start=floor(k/2)+rand()*.46
  traffic.push({dir,start,color:pick([0x7794ad,0xe06a32,0xf2e5ad,0x3e596f]),len:k%9?.32:.5})
 }
 const cars=new T.InstancedMesh(cube,solid,traffic.length*3);cars.frustumCulled=false;scene.add(cars)
 scene.fog=new T.FogExp2(0xcb8497,.023)
 // Pequeño transbordador. El casco y la cabina viajan en el pase reflejado
 // para que también se vean sus luces en las ondas del primer plano.
 const ferry=new T.Group();scene.add(ferry)
 const hull=new T.Shape()
 hull.moveTo(-.81,0);hull.lineTo(.64,0);hull.lineTo(.87,.175)
 hull.lineTo(-.86,.175);hull.closePath()
 mesh(ferry,new T.ExtrudeGeometry(hull,{depth:.26,bevelEnabled:false}),new T.MeshBasicMaterial({color:0x101a2b}))
 function part(x,y,z,a,b,d,col){
  const o=mesh(ferry,cube,new T.MeshBasicMaterial({color:col}))
  o.position.set(x,y,z);o.scale.set(a,b,d)
 }
 part(-.05,.17,.13,1.52,.025,.32,0xfb975a)
 part(-.1,.268,.13,1.2,.19,.25,0x263244)
 part(-.1,.37,.13,1.3,.032,.31,0xb0cddd)
 part(.25,.465,.13,.37,.15,.22,0x152139)
 part(.25,.466,.245,.31,.069,.021,0xffdba9)
 part(-.5,.447,.13,.145,.145,.16,0x101626)
 part(.095,.58,.13,.019,.19,.02,0x171728)
 part(.095,.677,.13,.036,.035,.034,0xff4455)
 for(let j=0;j<9;j++)part(-.6+j*.126,.27,.26,.086,.093,.02,j===3?0x627591:0xffcd72)
 const sky=shader(quad,`
 varying vec2 v;uniform float phase,aspect,level,tm;
 void main(){
  float y=max(0.,(v.y-level)/(1.-level));
  vec3 horizon=phase<.5?vec3(1.,.51,.24):phase<1.5?vec3(.31,.77,.95):vec3(.33,.19,.56);
  vec3 mid=phase<.5?vec3(.46,.19,.41):vec3(.13,.21,.49);
  vec3 c=mix(horizon,mid,smoothstep(.05,.49,y));
  c=mix(c,vec3(.024,.037,.12),smoothstep(.26,.9,y));
  vec2 q=vec2((v.x-.5)*aspect-.014,y-.33);
  float r=length(q);
  vec3 sun=phase<.5?vec3(1.,.59,.22):vec3(.5,.8,1.);
  c+=sun*(.44*exp(-r*9.)+(1.-smoothstep(.045,.047,r)));
  float wisps=sin(q.x*13.+sin(q.y*74.)+tm*.04)+sin(q.x*7.+q.y*148.);
  c+=sun*.055*max(0.,wisps)*(1.-smoothstep(.21,.5,y));
  vec2 grid=vec2(v.x*aspect,y)*90.;
  vec2 cell=floor(grid);
  float star=fract(sin(dot(cell,vec2(24.281,94.719)))*21482.792);
  c+=smoothstep(.96,.998,star)*smoothstep(.41,.84,y)*(1.-smoothstep(.0,.13,length(fract(grid)-.5)))*(.62+.31*sin(tm*1.7+cell.x));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`,{tm:0,level:0,aspect:1,phase:0},{depthWrite:false,depthTest:false})
 const skyMesh=mesh(scene,plane,sky);skyMesh.frustumCulled=false;skyMesh.renderOrder=-10
 target=new T.WebGLRenderTarget(1,1)
 // Gaviotas en formación: las dos alas giran sobre el cuerpo.
 const birds=new T.InstancedMesh(cube,solid,14);birds.frustumCulled=false;scene.add(birds)
 const screen=new T.Scene(),cam=new T.Camera()
 const river=shader(quad,`
 varying vec2 v;uniform float level,tm,phase;uniform sampler2D frame;

 void main(){
 vec2 uv=v;float depth=level-v.y;
 if(depth>0.){
  float k=depth/level;
  float n=sin(v.y*2234.+sin(v.x*92.+tm*.9)+tm*1.6)*.5;
  n+=.4*sin(v.x*182.+v.y*1427.+tm*2.7);
  float f=sin(v.y*430.+sin(uv.x*38.+tm*1.3)+tm*2.)+.54*sin(uv.y*928.-tm*2.+uv.x*23.);
  uv.y=level+depth*(.98+.045*f)+.008*n;
  uv.x+=(.004+.028*k)*(f+n);
  vec3 c=texture2D(frame,uv).rgb;
  vec3 blue=vec3(.005,.017,.05);
  c=mix(c*.72,blue,.12+k*.54)+vec3(.012,.019,.027)*max(0.,n+f*.42);
  // Estelas largas bajo las luces de la orilla.
  vec3 trail=texture2D(frame,vec2(uv.x+.005*n,level+.038+.006*n)).rgb;
  c+=trail*max(0.,n+f*.23)*.19*(1.-k);
  gl_FragColor=vec4(c,1.);
 }else gl_FragColor=texture2D(frame,uv);
 #include <colorspace_fragment>
 }`,{frame:target.texture,level:0,tm:0,phase:0})
 post=river;mesh(screen,plane,river).frustumCulled=false
 return ()=>{
  let level=p?.265:.235;
  let aspect=w/h;camera.position.set(1.5*sin(t*.098)+angle*1.8,.06,18+cos(t*.085)*.6)
  camera.setViewOffset(w,h,0,(level-.5)*h,w,h);camera.updateProjectionMatrix()
  scene.fog.color.setHex([0xdd8293,0x76afd8,0x413876][style])
  for(let mat of [sky,river]){mat.uniforms.tm.value=t;mat.uniforms.level.value=level;mat.uniforms.phase.value=style}
  ferry.position.set(((t*.36+17)%36)-18,.012+.009*sin(t*2.7),3.7)
  ferry.rotation.z=.012*sin(t*2.1)
  sky.uniforms.aspect.value=aspect/(1-level)
  for(let i=0;i<7;i++){
   const x=(t*.79+15)%46-23-i*.55,y=11.9+Math.sin(i*3.7)*.4+i*.24
   const beta=.24+.57*sin(t*4.3+i*1.35)
   for(let j=0;j<2;j++){
    const sign=j?1:-1
    put(birds,2*i+j,x+sign*.123*cos(beta),y+.123*sin(beta),-10-i*.45,.265,.035,.05,0x0b1021,sign*beta)
   }
  }
  birds.instanceMatrix.needsUpdate=true
  traffic.forEach(({start,dir,color,len},i)=>{
   const x=dir*((start+t*(dir>0?.99:1.29))%24-12),z=dir*.22
   put(cars,i*3,x,top+.06,z,len,.11,.14,color)
   put(cars,i*3+1,x,top+.137,z,len*.61,.056,.13,0x1b2b49)
   put(cars,i*3+2,x+dir*len*.44,top+.072,z+.075,.055,.05,.01,dir>0?0xffefb7:0xff3411)
  })
  cars.instanceMatrix.needsUpdate=true;cars.instanceColor.needsUpdate=true
  target.setSize(R.domElement.width,R.domElement.height)
  R.setRenderTarget(target);R.render(scene,camera);R.setRenderTarget(null);R.render(screen,cam)
 }
}
 let frame,prev=0,slow=0,scale=1;
 function dispose(){
  if(disposed)return;disposed=true
  const assets=new Set([target,plane,post])
  scene?.traverse(o=>{
   if(o.isInstancedMesh)assets.add(o)
   if(o.geometry)assets.add(o.geometry)
   if(o.material){assets.add(o.material);assets.add(o.material.map)
    for(const u of Object.values(o.material.uniforms||{}))if(u.value?.isTexture)assets.add(u.value)}
  })
  for(const a of assets)a?.dispose()
  R.dispose();R.forceContextLoss()
 }
 try{frame=({tierra:earth,ventana:rain,aereo:town})[id]()}catch(e){dispose();throw e}
 R.domElement.addEventListener('webglcontextlost',()=>{failed=true})
 return {dispose,render(width,height,color,yaw=0){
  if(failed)throw Error('Escena no disponible')
  if(!ready)return null
  const ms=performance.now(),delta=ms-prev;prev=ms
  t+=min(.1,delta/1000)
  // Evitar la acumulación de fotogramas si la GPU no sostiene la resolución.
  slow=delta>88&&delta<500?slow+1:0
  if(slow>18&&scale>.68){scale*=.81;slow=0;w=0}
  if(w!==width||h!==height){
   w=width;h=height;p=w<=h
   R.setPixelRatio(min(devicePixelRatio||1,2.5,Math.sqrt(2300000/(w*h)))*scale)
   R.setSize(w,h,false)
  }
  style=color;angle=yaw;frame();return R.domElement
 }}
}
