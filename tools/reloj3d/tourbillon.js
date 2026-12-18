// Onda · esfera «Tourbillon»: un reloj esqueleto con tourbillon, dibujado en 3D con three.js (diseño propio).
// Se empaqueta con esbuild en reloj3d.js (ver tools/reloj3d/LEEME.md) y reloj.js lo carga sólo al elegir la esfera.
// API: crear() → {canvas, render(W,H,color,fecha)} ; render dibuja en su propio lienzo y reloj.js lo copia a la esfera.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU=Math.PI*2;
// los tres acabados: oro rosa, oro blanco y caja de cerámica negra con oro amarillo
const ACABADOS=[{oro:0xe8aa86,caja:null},{oro:0xdde1e8,caja:null},{oro:0xe6c06a,caja:0x0b0c0e}];

export function crear(){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x050506);
  // el entorno va en cada material (no en la escena) para que valga la intensidad de reflejo de cada uno
  const pmrem=new THREE.PMREMGenerator(renderer),ENV=pmrem.fromScene(new RoomEnvironment(),0.04).texture;pmrem.dispose();
  const camera=new THREE.PerspectiveCamera(28,1,.1,50);

  /* ---------- materiales ---------- */
  const M=(o)=>new THREE.MeshPhysicalMaterial(o);
  const goldPol=M({color:0xe8aa86,metalness:1,roughness:.13,clearcoat:.5,clearcoatRoughness:.08});   // pulido espejo
  const goldSat=M({color:0xe8aa86,metalness:1,roughness:.3,envMapIntensity:.72});                                          // satinado
  const caseMat=M({color:0xe8aa86,metalness:1,roughness:.2,clearcoat:.4,clearcoatRoughness:.12});
  const anth=M({color:0x2e3036,metalness:1,roughness:.3,envMapIntensity:.45});        // puentes: gris antracita granallado
  const anthPol=M({color:0xb9bdc4,metalness:1,roughness:.1,envMapIntensity:.8});                                          // su anglage pulido
  const steel=M({color:0xe8ebf0,metalness:1,roughness:.12});
  // acero pavonado: el azul de la llama, con el tornasol que tiene de verdad (iridiscencia de capa fina)
  const blued=M({color:0x1c3ccc,metalness:1,roughness:.16,clearcoat:.8,clearcoatRoughness:.06,iridescence:.4,iridescenceIOR:1.7,iridescenceThicknessRange:[260,420]});
  const bluedHand=M({color:0x1a3fd8,metalness:1,roughness:.3,envMapIntensity:.4});
  const bluedDeep=M({color:0x050a1e,metalness:1,roughness:.6,envMapIntensity:.25});
  const ruby=M({color:0xa3112a,metalness:0,roughness:.06,clearcoat:1,clearcoatRoughness:.02,emissive:0x2a0008,specularIntensity:1,ior:1.76});
  const hole=new THREE.MeshBasicMaterial({color:0x120206});
  const hair=M({color:0x6f8dff,metalness:1,roughness:.28});

  const watch=new THREE.Group();scene.add(watch);
  const add=(m,o,cast=true)=>{m.castShadow=cast;m.receiveShadow=true;(o||watch).add(m);return m};
  const mesh=(geo,mat,o,cast)=>add(new THREE.Mesh(geo,mat),o,cast);
  // un perfil de torno (r,z) girado alrededor del eje que mira al espectador
  const lathe=(pts,seg=64)=>{const g=new THREE.LatheGeometry(pts.map(([r,z])=>new THREE.Vector2(r,z)).reverse(),seg);g.rotateX(Math.PI/2);return g};

  /* ---------- la caja ---------- */
  {const prof=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI;prof.push([1.08+Math.sin(a)*.065,Math.cos(a)*.1-.02])}
    mesh(lathe(prof,192),caseMat);
    mesh(new THREE.CylinderGeometry(1.11,1.13,.16,192,1,true).rotateX(Math.PI/2).translate(0,0,-.06),caseMat);
    // corona estriada con su tapa pulida
    const cr=new THREE.CylinderGeometry(.088,.088,.13,120,1);const p=cr.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z);if(r>.01){const k=.9+.1*(Math.cos(a*30)>0?1:.55);p.setX(i,Math.cos(a)*.088*k);p.setZ(i,Math.sin(a)*.088*k)}}
    cr.computeVertexNormals();cr.rotateZ(Math.PI/2);const crown=mesh(cr,caseMat);crown.position.set(1.25,0,-.05);
    const cap=mesh(lathe([[0,.012],[.06,.008],[.075,0]],64).rotateY(Math.PI/2),caseMat);cap.position.set(1.316,0,-.05);
    mesh(new THREE.CylinderGeometry(.035,.035,.08,32).rotateZ(Math.PI/2),steel).position.set(1.16,0,-.05);
  }

  /* ---------- la platina: perlado de verdad (relieve) ---------- */
  {const N=1024,pc=document.createElement('canvas');pc.width=pc.height=N;const px=pc.getContext('2d');
    px.fillStyle='#17181b';px.fillRect(0,0,N,N);
    const st=20;for(let y=0;y<N+st;y+=st*.85)for(let x=((y/(st*.85))%2?st/2:0);x<N+st;x+=st){
      const gg=px.createConicGradient(Math.random()*TAU,x,y);for(let k=0;k<=8;k++)gg.addColorStop(k/8,k%2?'rgba(255,255,255,.10)':'rgba(0,0,0,.10)');
      px.fillStyle=gg;px.beginPath();px.arc(x,y,st*.62,0,TAU);px.fill()}
    const t=new THREE.CanvasTexture(pc);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    mesh(new THREE.CircleGeometry(1.08,128),new THREE.MeshStandardMaterial({map:t,color:0x9ea2aa,metalness:.85,roughness:.42}),null,false).position.z=-.06;
  }

  /* ---------- piezas ---------- */
  // rueda dentada con radios curvos: caras satinadas, cantos pulidos (los grupos de ExtrudeGeometry: 0 caras, 1 cantos)
  function gear(r,teeth,spokes,depth=.03){
    const s=new THREE.Shape(),tw=TAU/teeth;
    for(let k=0;k<teeth;k++){const a=k*tw;[[a-tw*.32,.92],[a-tw*.14,1],[a+tw*.14,1],[a+tw*.32,.92]].forEach(([aa,f],i)=>{const x=Math.cos(aa)*r*f,y=Math.sin(aa)*r*f;k===0&&i===0?s.moveTo(x,y):s.lineTo(x,y)})}
    for(let k=0;k<spokes;k++){const a0=k*TAU/spokes+.2,a1=(k+1)*TAU/spokes-.2,h=new THREE.Path();h.absarc(0,0,r*.8,a0,a1,false);h.absarc(0,0,r*.28,a1,a0,true);s.holes.push(h)}
    const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.005,bevelSize:.005,bevelSegments:2,curveSegments:20});g.translate(0,0,-depth/2);return g;
  }
  function bridgeGeo(pts,w,depth=.05,bv=Math.min(.014,w*.16)){
    const c=new THREE.CatmullRomCurve3(pts.map(([x,y])=>new THREE.Vector3(x,y,0))),N=80,L=[],R=[];
    for(let i=0;i<=N;i++){const p=c.getPoint(i/N),t=c.getTangent(i/N),n=new THREE.Vector2(-t.y,t.x).multiplyScalar(w/2);L.push(new THREE.Vector2(p.x+n.x,p.y+n.y));R.push(new THREE.Vector2(p.x-n.x,p.y-n.y))}
    const g=new THREE.ExtrudeGeometry(new THREE.Shape([...L,...R.reverse()]),{depth,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:4});g.translate(0,0,-depth/2);return g;
  }

  // chatón de oro con su rubí abombado y el avellanado del aceite en el centro
  const chatonGeo=(r)=>lathe([[r*.98,0],[r*1.02,.006],[r*1.45,.01],[r*1.75,.004],[r*1.85,-.004]],48);
  const rubyGeo=new THREE.SphereGeometry(1,32,16,0,TAU,0,Math.PI/2).rotateX(Math.PI/2);
  function jewel(x,y,z,r,o){const g=new THREE.Group();g.position.set(x,y,z);(o||watch).add(g);
    mesh(chatonGeo(r),goldPol,g);const rb=mesh(rubyGeo,ruby,g,false);rb.scale.set(r,r,r*.45);
    const h=mesh(new THREE.CircleGeometry(r*.22,24),hole,g,false);h.position.z=r*.45+.0005;return g}

  // tornillo: cabeza abombada con chaflán, ranura recta de paredes vivas, en acero pavonado, sobre un avellanado pulido
  const SCREW=(()=>{
    const R=1,e=.34,h=.22,s=.2,zf=.16,zEdge=.2,Rc=.86;
    const top=(rho)=>rho<=Rc?e+h*(1-(rho/Rc)**2)*.92+(rho<Rc*.97?0:0):zEdge+(e-zEdge)*(R-rho)/(R-Rc);
    const halves=[],NY=48,NX=22,Ym=Math.sqrt(R*R-s*s/4);
    for(const sg of [1,-1]){const pos=[],idx=[];
      for(let i=0;i<=NY;i++){const y=Ym*Math.sin(-Math.PI/2+Math.PI*i/NY),xm=Math.sqrt(Math.max(0,R*R-y*y));
        for(let j=0;j<=NX;j++){const t=j/NX,x=s/2+(xm-s/2)*(1-(1-t)**1.6);pos.push(sg*x,y,top(Math.hypot(x,y)))}}
      for(let i=0;i<NY;i++)for(let j=0;j<NX;j++){const a=i*(NX+1)+j,b=a+1,c=a+NX+1,d=c+1;sg>0?idx.push(a,b,d,a,d,c):idx.push(a,d,b,a,c,d)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();halves.push(g)}
    // el canto de la cabeza, con la muesca de la ranura
    {const pos=[],nor=[],A=[];for(let k=0;k<=192;k++)A.push(k/192*TAU);
      const sa=Math.asin(s/2/R);for(const b of [Math.PI/2-sa,Math.PI/2+sa,3*Math.PI/2-sa,3*Math.PI/2+sa])A.push(b-1e-4,b+1e-4);A.sort((a,b)=>a-b);
      for(let k=0;k<A.length-1;k++){const a0=A[k],a1=A[k+1],am=(a0+a1)/2,zt=Math.abs(Math.cos(am))*R<s/2?zf:zEdge;
        const p0=[Math.cos(a0)*R,Math.sin(a0)*R],p1=[Math.cos(a1)*R,Math.sin(a1)*R];
        pos.push(p0[0],p0[1],0,p1[0],p1[1],0,p1[0],p1[1],zt,p0[0],p0[1],0,p1[0],p1[1],zt,p0[0],p0[1],zt);
        for(let q=0;q<6;q++)nor.push(Math.cos(am),Math.sin(am),0)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));halves.push(g)}
    const head=mergeGeometries(halves.map(g=>g.index?g.toNonIndexed():g));
    // la ranura: dos paredes y el fondo
    const sl=[],sn=[];
    for(const sg of [1,-1])for(let i=0;i<NY;i++){const y0=Ym*Math.sin(-Math.PI/2+Math.PI*i/NY),y1=Ym*Math.sin(-Math.PI/2+Math.PI*(i+1)/NY),x=sg*s/2,t0=top(Math.hypot(s/2,y0)),t1=top(Math.hypot(s/2,y1));
      const q=sg>0?[[x,y0,zf],[x,y1,t1],[x,y1,zf],[x,y0,zf],[x,y0,t0],[x,y1,t1]]:[[x,y0,zf],[x,y1,zf],[x,y1,t1],[x,y0,zf],[x,y1,t1],[x,y0,t0]];
      for(const v of q){sl.push(...v);sn.push(-sg,0,0)}}
    for(const v of [[-s/2,-Ym,zf],[s/2,-Ym,zf],[s/2,Ym,zf],[-s/2,-Ym,zf],[s/2,Ym,zf],[-s/2,Ym,zf]]){sl.push(...v);sn.push(0,0,1)}
    const slot=new THREE.BufferGeometry();slot.setAttribute('position',new THREE.Float32BufferAttribute(sl,3));slot.setAttribute('normal',new THREE.Float32BufferAttribute(sn,3));
    const sink=lathe([[.98,.02],[1.04,.07],[1.32,.045],[1.42,0],[1.46,-.06]],64);
    return {head,slot,sink};
  })();
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function screw(x,y,z,r,o){const g=new THREE.Group();g.position.set(x,y,z);g.scale.set(r,r,r);g.rotation.z=rnd()*Math.PI;(o||watch).add(g);
    mesh(SCREW.head,blued,g);mesh(SCREW.slot,bluedDeep,g,false);mesh(SCREW.sink,goldPol,g);return g}

  /* ---------- el tren de ruedas ---------- */
  const wheels=[];
  const wheel=(x,y,z,r,t,s,rate)=>{const m=mesh(gear(r,t,s),[goldSat,goldPol]);m.position.set(x,y,z);wheels.push([m,rate]);jewel(x,y,z+.02,r*.09);return m};
  wheel(-.34,.3,0,.27,72,5,-.0008);
  {const pts=[];for(let a=0;a<TAU*5;a+=.06){const r=.055+a/(TAU*5)*.14;pts.push(new THREE.Vector3(-.34+Math.cos(a)*r,.3+Math.sin(a)*r,.024))}
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),600,.0035,6),steel)}
  wheel(0,0,.02,.2,72,4,.01);wheel(.33,.12,0,.14,60,4,-.06);wheel(.3,-.25,.02,.12,54,4,.12);

  // puentes antracita con anglage pulido y sus tornillos
  mesh(bridgeGeo([[-.74,.55],[-.3,.69],[.1,.36],[.52,-.05]],.14),[anth,anthPol]).position.z=.08;
  mesh(bridgeGeo([[-.72,-.1],[-.35,.01],[.05,-.12],[.57,-.43]],.12),[anth,anthPol]).position.z=.08;
  mesh(new THREE.TorusGeometry(.665,.03,20,160),anth).position.z=.05;
  for(const [x,y] of [[-.68,.56],[.47,-.035],[-.66,-.1],[.52,-.41],[-.07,.51]])screw(x,y,.12,.034);
  for(let k=0;k<6;k++){const a=k/6*TAU+.26;screw(Math.cos(a)*.665,Math.sin(a)*.665,.078,.022)}

  /* ---------- el tourbillon ---------- */
  const TX=-.3,TY=-.36,TR=.19;
  mesh(new THREE.TorusGeometry(TR*1.08,.022,20,128),goldPol).position.set(TX,TY,.06);
  const cage=new THREE.Group();cage.position.set(TX,TY,.05);watch.add(cage);
  for(let k=0;k<3;k++){const a=k*TAU/3,c=Math.cos(a),sn=Math.sin(a),pts=[[0,0],[.35,.06],[.7,-.03],[.97,0]].map(([u,v])=>[(u*c-v*sn)*TR,(u*sn+v*c)*TR]);
    mesh(bridgeGeo(pts,.022,.008),[steel,steel],cage).position.z=.035}
  mesh(new THREE.CylinderGeometry(.03,.03,.02,48).rotateX(Math.PI/2),steel,cage).position.z=.04;
  mesh(new THREE.TorusGeometry(TR*.95,.011,12,128),steel,cage);
  // el índice de segundos de la jaula: una punta azulada en un brazo
  {const p=mesh(new THREE.ConeGeometry(.012,.07,16).rotateZ(-Math.PI/2),blued,cage);p.position.set(TR*.95+.03,0,.005)}
  for(let k=0;k<3;k++){const a=k*TAU/3+TAU/6;screw(Math.cos(a)*TR*.95,Math.sin(a)*TR*.95,.012,.011,cage)}
  const balance=new THREE.Group();balance.position.set(TX,TY,.02);watch.add(balance);
  mesh(new THREE.TorusGeometry(TR*.6,.014,14,128),goldPol,balance);
  for(let k=0;k<3;k++){const b=mesh(new THREE.BoxGeometry(TR*1.2,.012,.01),goldPol,balance);b.rotation.z=k*TAU/3}
  for(let k=0;k<6;k++){const sc=mesh(new THREE.CylinderGeometry(.009,.009,.022,16).rotateX(Math.PI/2),blued,balance);sc.position.set(Math.cos(k*TAU/6)*TR*.68,Math.sin(k*TAU/6)*TR*.68,0)}
  let spring;{const pts=[];for(let a=0;a<TAU*7;a+=.08){const r=TR*.08+a/(TAU*7)*TR*.4;pts.push(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,0))}
    spring=mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),800,.0022,6),hair);spring.position.set(TX,TY,.03)}
  mesh(bridgeGeo([[TX-TR*1.12,TY-TR*.3],[TX,TY+TR*.25],[TX+TR*1.12,TY-TR*.3]],.05,.028),[goldSat,goldPol]).position.z=.12;
  jewel(TX,TY,.14,.02);
  screw(TX-TR*1.12,TY-TR*.3,.148,.022);screw(TX+TR*1.12,TY-TR*.3,.148,.022);

  /* ---------- zafiro ahumado con los números ---------- */
  mesh(new THREE.RingGeometry(.7,.93,192),M({color:0x14171d,metalness:0,roughness:.05,transparent:true,opacity:.62,clearcoat:1,envMapIntensity:.45}),null,false).position.z=.16;
  {const N=2048,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.translate(N/2,N/2);
    const ROM=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];x.fillStyle='rgba(255,255,255,.95)';x.textAlign='center';x.textBaseline='middle';x.font='400 118px Georgia,"Times New Roman",serif';
    for(let k=0;k<12;k++){const a=k/12*TAU-TAU/4;x.save();x.translate(Math.cos(a)*812,Math.sin(a)*812);x.rotate(a+TAU/4);x.fillText(ROM[k],0,0);x.restore()}
    x.lineCap='round';for(let k=0;k<60;k++){const a=k/60*TAU-TAU/4,r1=k%5?900:885;x.lineWidth=k%5?5:10;x.beginPath();x.moveTo(Math.cos(a)*r1,Math.sin(a)*r1);x.lineTo(Math.cos(a)*930,Math.sin(a)*930);x.stroke()}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    mesh(new THREE.PlaneGeometry(2.04,2.04),new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false,opacity:.92}),null,false).position.z=.161}
  mesh(new THREE.TorusGeometry(.935,.012,14,192),goldPol).position.z=.16;
  // índices aplicados de oro, facetados, en cada hora
  {const s=new THREE.Shape([[-.011,0],[.011,0],[.008,.05],[-.008,.05]].map(([a,b])=>new THREE.Vector2(a,b)));
    const ig=new THREE.ExtrudeGeometry(s,{depth:.006,bevelEnabled:true,bevelThickness:.006,bevelSize:.005,bevelSegments:1});
    for(let k=0;k<12;k++){const a=-k/12*TAU,m=mesh(ig,goldPol);m.position.set(-Math.sin(a)*.705,Math.cos(a)*.705,.163);m.rotation.z=a}}

  /* ---------- las agujas ---------- */
  // dauphine facetada: dos caras a cada lado de una arista central, con canto y base, sombreado plano para que las facetas brillen
  function dauphine(L,w,tail,t,hr){
    const T=[0,L],Wl=[-w,L*.16],Wr=[w,L*.16],Bl=[-w*.55,-tail],Br=[w*.55,-tail],C=[0,-tail];
    const up=(p,z)=>[p[0],p[1],z],ridge=t+hr,tris=[];
    const tri=(a,b,c)=>tris.push(...a,...b,...c);
    // cara superior: cuatro facetas
    tri(up(C,ridge),up(Wl,t),up(Bl,t));tri(up(C,ridge),up(T,ridge),up(Wl,t));
    tri(up(C,ridge),up(Br,t),up(Wr,t));tri(up(C,ridge),up(Wr,t),up(T,ridge));
    // cantos
    const per=[[T,ridge],[Wl,t],[Bl,t],[C,ridge],[Br,t],[Wr,t]];
    for(let i=0;i<per.length;i++){const [a,za]=per[i],[b,zb]=per[(i+1)%per.length];tri(up(a,0),up(b,0),up(b,zb));tri(up(a,0),up(b,zb),up(a,za))}
    // base
    for(let i=1;i<per.length-1;i++)tri(up(per[0][0],0),up(per[i+1][0],0),up(per[i][0],0));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(tris,3));g.computeVertexNormals();return g;
  }
  const hub=(r,hgt)=>lathe([[r*.35,hgt],[r*.82,hgt],[r,hgt*.6],[r,0]],64);
  const hourH=new THREE.Group();hourH.position.z=.19;watch.add(hourH);
  mesh(dauphine(.5,.054,.06,.008,.011),goldPol,hourH);mesh(hub(.05,.014),goldPol,hourH);
  const minH=new THREE.Group();minH.position.z=.215;watch.add(minH);
  mesh(dauphine(.84,.042,.07,.007,.01),goldPol,minH);mesh(hub(.04,.013),goldPol,minH);
  // segundero de acero pavonado: aguja afilada y contrapeso en aro
  const secH=new THREE.Group();secH.position.z=.24;watch.add(secH);
  {const s=new THREE.Shape();s.moveTo(-.006,-.12);s.lineTo(-.0045,.6);s.lineTo(0,.92);s.lineTo(.0045,.6);s.lineTo(.006,-.12);s.lineTo(-.006,-.12);
    const o=new THREE.Shape();o.absarc(0,-.17,.036,0,TAU,false);const ih=new THREE.Path();ih.absarc(0,-.17,.022,0,TAU,true);o.holes.push(ih);
    const ex={depth:.004,bevelEnabled:true,bevelThickness:.0016,bevelSize:.0012,bevelSegments:2,curveSegments:48};
    mesh(new THREE.ExtrudeGeometry(s,ex),bluedHand,secH);mesh(new THREE.ExtrudeGeometry(o,ex),bluedHand,secH);
    const neck=new THREE.Shape([[-.004,-.134],[.004,-.134],[.004,-.12],[-.004,-.12]].map(([a,b])=>new THREE.Vector2(a,b)));mesh(new THREE.ExtrudeGeometry(neck,ex),bluedHand,secH);
    mesh(lathe([[0,.024],[.012,.022],[.022,.014],[.026,0]],64),blued,secH).position.z=.004;
  }

  /* ---------- luces ---------- */
  scene.add(new THREE.AmbientLight(0xffffff,.22));
  const key=new THREE.DirectionalLight(0xfff2e0,2.3);key.position.set(-3.6,4.2,2.6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-1.5,right:1.5,top:1.5,bottom:-1.5,near:1,far:12});key.shadow.bias=-.0004;key.shadow.normalBias=.002;key.shadow.radius=3;scene.add(key);
  const rim=new THREE.PointLight(0x9fb8ff,1.3,8);rim.position.set(2,-2,2);scene.add(rim);
  
  watch.traverse(o=>{const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m&&m.isMeshStandardMaterial&&!m.envMap){m.envMap=ENV;m.needsUpdate=true}});

  /* ---------- acabado y dibujo ---------- */
  let acabado=-1;
  function vestir(i){acabado=i;const a=ACABADOS[i]||ACABADOS[0];
    for(const m of [goldPol,goldSat])m.color.setHex(a.oro);
    if(a.caja==null){caseMat.color.setHex(a.oro);caseMat.metalness=1;caseMat.roughness=.2;caseMat.clearcoat=.4}
    else{caseMat.color.setHex(a.caja);caseMat.metalness=0;caseMat.roughness=.12;caseMat.clearcoat=1;caseMat.clearcoatRoughness=.03}
    caseMat.needsUpdate=true}
  let w0=0,h0=0;
  function render(W,H,color,d){
    if(color!==acabado)vestir(color);
    const pr=Math.min(2,window.devicePixelRatio||1);
    if(W!==w0||H!==h0){w0=W;h0=H;renderer.setPixelRatio(pr);renderer.setSize(W,H,false);
      const a=W/H,need=2.42,f=Math.tan(camera.fov*Math.PI/360);camera.aspect=a;camera.position.set(0,0,Math.max(need/(2*f),need/(2*f*a)));camera.updateProjectionMatrix()}
    // la hora del sistema, con sus milésimas: el segundero avanza continuo, sin saltos
    const ms=d.getTime(),sec=d.getSeconds()+d.getMilliseconds()/1000,mins=d.getMinutes()+sec/60,hrs=d.getHours()%12+mins/60,t=(ms%3.6e6)/1000;
    hourH.rotation.z=-hrs/12*TAU;minH.rotation.z=-mins/60*TAU;secH.rotation.z=-sec/60*TAU;
    cage.rotation.z=-sec/60*TAU;
    const osc=Math.sin(t*TAU*3);balance.rotation.z=osc*1.6;spring.scale.set(1+osc*.05,1+osc*.05,1);spring.rotation.z=osc*.3;
    for(const [m,r] of wheels)m.rotation.z=t*1000*r/16;
    // la muñeca se mueve un poco: los reflejos recorren las facetas y los tornillos
    watch.rotation.x=Math.sin(t/4.2)*.13-.08;watch.rotation.y=Math.sin(t/5.3)*.12;
    renderer.render(scene,camera);
    return renderer.domElement;
  }
  return {canvas:renderer.domElement,render};
}
export {crearPaisaje} from './paisajes.js';
