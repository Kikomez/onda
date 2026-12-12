// Onda · sonidos para dormir o concentrarse: lluvia, mar, viento, chimenea y ruido rosa o marrón.
// Se generan en el propio teléfono (no se descarga nada) como un bucle de un minuto sin costuras, y suenan con el
// reproductor de siempre, así que siguen con la pantalla bloqueada y respetan el temporizador de apagado.
(function(){
'use strict';
const SR=22050,SEC=60,N=SR*SEC,X=SR*2;   // un minuto, y dos segundos de fundido para que el bucle no se note
const TAU=Math.PI*2;
const LIST=[['lluvia','Lluvia','🌧'],['mar','Mar','🌊'],['viento','Viento','🌬'],['chimenea','Chimenea','🔥'],['rosa','Ruido rosa','〰'],['marron','Ruido marrón','〰']];
const made=new Map();
// un generador de números al azar con semilla: el mismo sonido sale siempre igual
function rnd(seed){let s=seed>>>0||1;return ()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),s^=s>>>16)>>>0)/4294967296}
function pinkGen(r){let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;return ()=>{const w=r()*2-1;b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;const o=b0+b1+b2+b3+b4+b5+b6+w*.5362;b6=w*.115926;return o*.11}}
function brownGen(r){let b=0;return ()=>{b=(b+.02*(r()*2-1))/1.02;return b*3.5}}
const onePole=fc=>{const a=Math.exp(-TAU*fc/SR);let y=0;return x=>(y=x+(y-x)*a)};
// filtro paso banda (biquad) con frecuencia que puede cambiar con el tiempo
function bandpass(){let x1=0,x2=0,y1=0,y2=0,b0=0,b2=0,a1=0,a2=0;
  return {set(f,q){const w=TAU*f/SR,al=Math.sin(w)/(2*q),a0=1+al;b0=al/a0;b2=-al/a0;a1=-2*Math.cos(w)/a0;a2=(1-al)/a0},
    run(x){const y=b0*x+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y}}}
// periódico en el minuto: un número entero de ciclos
const per=(i,cycles,ph=0)=>Math.sin(TAU*(i/N*cycles)+ph);

function synth(id){
  const L=N+X,s=new Float32Array(L),r=rnd(id.split('').reduce((a,c)=>a*31+c.charCodeAt(0),7));
  if(id==='rosa'){const p=pinkGen(r);for(let i=0;i<L;i++)s[i]=p()}
  else if(id==='marron'){const b=brownGen(r);for(let i=0;i<L;i++)s[i]=b()}
  else if(id==='lluvia'){
    // un fondo de lluvia (rosa sin graves) y miles de gotas cortas, más densas a ratos
    const p=pinkGen(r),lp=onePole(500),lp2=onePole(6000);let drop=0,dropA=0,tone=0;
    for(let i=0;i<L;i++){const n=p(),hp=n-lp(n);const dens=1+.35*per(i,3)+.2*per(i,7,1);
      if(r()<.0016*dens){drop=1;dropA=.25+r()*.75;tone=.3+r()*.6}
      drop*=.986;const d=(r()*2-1)*drop*dropA*tone;
      s[i]=lp2(hp*.55+d*.9)}
  }else if(id==='mar'){
    // olas: ruido marrón con su subida y bajada (6 olas por minuto, cada una distinta) y la espuma al romper
    const b=brownGen(r),p=pinkGen(r),lp=onePole(900),hp=onePole(1800);const ph=[0,1,2,3,4,5].map(()=>r()*.6);
    for(let i=0;i<L;i++){const t=(i%N)/N*6,k=Math.floor(t)%6,f=t-Math.floor(t);   // f: de 0 a 1 dentro de cada ola
      const sw=(f<.45?Math.pow(Math.sin(f/.45*Math.PI/2),2):Math.pow(Math.max(0,Math.cos((f-.45)/.55*Math.PI/2)),1.6))*(.75+.25*ph[k]/.6);
      const foam=Math.max(0,sw-.55)*2.2,n=p();
      s[i]=lp(b())*(.25+.75*sw)+(n-hp(n))*foam*.35}
  }else if(id==='viento'){
    // ráfagas: ruido filtrado cuya frecuencia y fuerza cambian despacio
    const bp=bandpass(),bp2=bandpass();
    for(let i=0;i<L;i++){if(i%64===0){const m=.5+.5*(.6*per(i,3)+.4*per(i,8,2));bp.set(260+m*700,1.6+m*2);bp2.set(1400+m*900,4)}
      const w=r()*2-1,g=.25+.75*Math.pow(.5+.5*(.55*per(i,3,.4)+.45*per(i,5,1.3)),1.5);
      s[i]=(bp.run(w)*1.6+bp2.run(w)*.25)*g}
  }else if(id==='chimenea'){
    // el rumor bajo del fuego y los chasquidos de la leña
    const b=brownGen(r),lp=onePole(220),bp=bandpass();bp.set(2500,1.2);let pop=0,amp=0;
    for(let i=0;i<L;i++){const rate=.00018*(1+.6*per(i,4)+.3*per(i,9,2));
      if(r()<rate){pop=1;amp=.3+r()*.7}if(r()<rate*.15){pop=1;amp=1}
      pop*=.9;const c=bp.run((r()*2-1)*pop*amp);
      s[i]=lp(b())*.7+c*1.4}
  }
  for(let i=0;i<L;i++)if(!Number.isFinite(s[i]))s[i]=0;   // por si acaso: nada de valores no numéricos
  // costura: los dos últimos segundos se funden con el principio
  const out=new Float32Array(N);
  for(let i=0;i<N;i++)out[i]=i<X?s[i]*(i/X)+s[N+i]*(1-i/X):s[i];
  // nivel: que todos suenen parecido (sin picos)
  let rms=0;for(let i=0;i<N;i+=7)rms+=out[i]*out[i];rms=Math.sqrt(rms/(N/7))||1;
  const k=Math.min(.18/rms,.9/out.reduce((m,v)=>Math.max(m,Math.abs(v)),1e-6));for(let i=0;i<N;i++)out[i]*=k;
  return out;
}
function wav(f){
  const b=new ArrayBuffer(44+f.length*2),v=new DataView(b);let o=0;
  const str=t=>{for(const c of t)v.setUint8(o++,c.charCodeAt(0))},u32=x=>{v.setUint32(o,x,true);o+=4},u16=x=>{v.setUint16(o,x,true);o+=2};
  str('RIFF');u32(36+f.length*2);str('WAVE');str('fmt ');u32(16);u16(1);u16(1);u32(SR);u32(SR*2);u16(2);u16(16);str('data');u32(f.length*2);
  for(let i=0;i<f.length;i++){v.setInt16(o,Math.max(-1,Math.min(1,f[i]))*32767,true);o+=2}
  return new Blob([b],{type:'audio/wav'});
}
// el sonido listo para el reproductor (se prepara una vez por sesión, en menos de un segundo)
function get(id){
  if(made.has(id))return Promise.resolve(made.get(id));
  const d=LIST.find(x=>x[0]===id);if(!d)return Promise.reject(new Error('sin sonido'));
  return new Promise(ok=>setTimeout(()=>{
    const url=URL.createObjectURL(wav(synth(id)));
    const it={kind:'file',local:true,sound:true,id:'snd-'+id,name:d[1],sub:'Sonido de fondo',artist:'',album:'',url,dur:0,art:''};
    made.set(id,it);ok(it);
  },30));
}
window.OndaSonidos={list:LIST,get};
})();
