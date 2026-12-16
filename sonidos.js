// Onda · sonidos para dormir o concentrarse. Grabaciones reales (44,1 kHz, estéreo) del proyecto abierto Blanket,
// de dominio público o con licencias CC0 y CC BY (los créditos están en CREDITS y en Mi Onda), convertidas a AAC y
// preparadas como bucles de unos 2 minutos sin costura. Cada una se descarga la primera vez (unos 2,5 MB) y se guarda en
// el teléfono en una caché propia que no se borra al actualizar Onda. Los ruidos rosa y marrón se generan aquí.
(function(){
'use strict';
const CACHE='onda-sonidos';
// id, nombre, emoji, autor, licencia, origen
const LIST=[
  ['lluvia','Lluvia','🌧','alex36917 (editado por Porrumentzio)','CC BY','https://freesound.org/people/alex36917/sounds/524605/'],
  ['tormenta','Tormenta','⛈','Digifish music (editado por Porrumentzio)','CC BY','https://freesound.org/people/digifishmusic/sounds/41739/'],
  ['olas','Olas','🌊','Luftrum (editado por Porrumentzio)','CC BY','https://freesound.org/people/Luftrum/sounds/48412/'],
  ['arroyo','Arroyo','💧','gluckose','CC0','https://freesound.org/people/gluckose/sounds/333987/'],
  ['viento','Viento','🌬','felix.blume (editado por Porrumentzio)','CC0','https://freesound.org/people/felix.blume/sounds/217506/'],
  ['chimenea','Chimenea','🔥','ezwa','Dominio público','https://soundbible.com/1543-Fireplace.html'],
  ['pajaros','Pájaros','🐦','kvgarlic (editado por Porrumentzio)','CC0','https://freesound.org/people/kvgarlic/sounds/156826/'],
  ['grillos','Noche de verano','🦗','Lisa Redfern','Dominio público','https://soundbible.com/2083-Crickets-Chirping-At-Night.html'],
  ['cafeteria','Cafetería','☕','stephan','Dominio público','https://soundbible.com/1664-Restaurant-Ambiance.html'],
  ['ciudad','Ciudad','🏙','gezortenplotz (editado por Porrumentzio)','CC BY','https://freesound.org/people/gezortenplotz/sounds/44796/'],
  ['barco','Barco','⛵','Falcet (editado por Porrumentzio)','CC0','https://freesound.org/people/Falcet/sounds/439365/'],
  ['rosa','Ruido rosa','〰',null],
  ['marron','Ruido marrón','〰',null],
];
const made=new Map();

/* ---------- los ruidos, generados aquí: 44,1 kHz, estéreo, 30 s en bucle sin costura ---------- */
const SR=44100,N=SR*30,X=SR*2;
function rnd(seed){let s=seed>>>0||1;return ()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),s^=s>>>16)>>>0)/4294967296}
function pinkGen(r){let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;return ()=>{const w=r()*2-1;b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;const o=b0+b1+b2+b3+b4+b5+b6+w*.5362;b6=w*.115926;return o*.11}}
function brownGen(r){let b=0;return ()=>{b=(b+.02*(r()*2-1))/1.02;return b*3.5}}
function noise(id){
  const ch=[0,1].map(c=>{const r=rnd(id.length*977+c*131+7),gen=id==='rosa'?pinkGen(r):brownGen(r),s=new Float32Array(N+X);for(let i=0;i<N+X;i++)s[i]=gen();
    const o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=i<X?s[i]*Math.sqrt(i/X)+s[N+i]*Math.sqrt(1-i/X):s[i];return o});
  let rms=0;for(let i=0;i<N;i+=5)rms+=ch[0][i]*ch[0][i];rms=Math.sqrt(rms/(N/5))||1;const k=.12/rms;
  const b=new ArrayBuffer(44+N*4),v=new DataView(b);let o=0;
  const str=t=>{for(const c of t)v.setUint8(o++,c.charCodeAt(0))},u32=x=>{v.setUint32(o,x,true);o+=4},u16=x=>{v.setUint16(o,x,true);o+=2};
  str('RIFF');u32(36+N*4);str('WAVE');str('fmt ');u32(16);u16(1);u16(2);u32(SR);u32(SR*4);u16(4);u16(16);str('data');u32(N*4);
  for(let i=0;i<N;i++)for(let c=0;c<2;c++){v.setInt16(o,Math.max(-1,Math.min(1,ch[c][i]*k))*32767,true);o+=2}
  return new Blob([b],{type:'audio/wav'});
}
/* ---------- una grabación: de la caché propia o, la primera vez, de la web de Onda ---------- */
async function recorded(id){
  const url=new URL('sonidos/'+id+'.m4a',document.baseURI).href;
  let res=null;try{const c=await caches.open(CACHE);res=await c.match(url);
    if(!res){if(navigator.onLine===false)throw new Error('sin conexión');const r=await fetch(url);if(!r.ok)throw new Error(r.status);await c.put(url,r.clone());res=r}}
  catch(e){if(!res){if(navigator.onLine===false)throw new Error('offline');const r=await fetch(url);if(!r.ok)throw e;res=r}}
  return await res.blob();
}
// ¿ya está guardada en el teléfono?
async function saved(id){try{return !!(await (await caches.open(CACHE)).match(new URL('sonidos/'+id+'.m4a',document.baseURI).href))}catch{return false}}
async function get(id){
  if(made.has(id))return made.get(id);
  const d=LIST.find(x=>x[0]===id);if(!d)throw new Error('sin sonido');
  const blob=d[3]?await recorded(id):await new Promise(ok=>setTimeout(()=>ok(noise(id)),30));
  const it={kind:'file',local:true,sound:true,id:'snd-'+id,name:d[1],sub:'Sonido de fondo',artist:'',album:'',url:URL.createObjectURL(blob),dur:0,art:''};
  made.set(id,it);return it;
}
// lo guardado en el teléfono, para Ajustes → Almacenamiento: cuánto ocupa cada grabación, y quitar una (se vuelve a descargar si se elige)
const where=id=>new URL('sonidos/'+id+'.m4a',document.baseURI).href;
async function stored(){
  const out=[];try{const c=await caches.open(CACHE);
    for(const [id,name,emoji,author] of LIST){if(!author)continue;const r=await c.match(where(id));if(!r)continue;
      let bytes=+r.headers.get('content-length')||0;if(!bytes)try{bytes=(await r.blob()).size}catch{}
      out.push({id,name,emoji,bytes})}}catch{}
  return out;
}
async function forget(id){try{await (await caches.open(CACHE)).delete(where(id))}catch{}made.delete(id)}
window.OndaSonidos={list:LIST.map(([id,n,e])=>[id,n,e]),credits:LIST.filter(x=>x[3]).map(([,n,,a,l,u])=>({name:n,author:a,license:l,url:u})),get,saved,stored,forget};
})();
