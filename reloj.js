// Onda · modo mesilla y escritorio: un reloj a pantalla completa con la pantalla siempre encendida y lo que suena,
// discreto, debajo. Seis esferas inspiradas en los estilos más usados en los relojes inteligentes, dibujadas de nuevo
// (sin marcas ni diseños registrados), cada una con tres colores. Modo noche (tenue, en rojo) a mano o de 22:00 a 7:00.
(function(){
'use strict';
const TAU=Math.PI*2,FONT='Manrope,-apple-system,system-ui,sans-serif';
const DAYS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const pad=n=>String(n).padStart(2,'0');
let boxes=[],shift=[0,0],app=null,root=null,cv=null,g=null,W=0,H=0,DPR=1,acc=0,lock=null,hideT=0,face='clasica',color=0,nightMode='auto',secs=true;
function T(now){const s=now.getSeconds()+now.getMilliseconds()/1000,m=now.getMinutes()+s/60,h=now.getHours()%12+m/60;return {h,m,s,H:now.getHours(),M:now.getMinutes(),S:now.getSeconds()}}
const isNight=now=>nightMode==='on'||(nightMode==='auto'&&(now.getHours()>=22||now.getHours()<7));
const NIGHT={bg:'#000',ink:'#a8261c',dim:'rgba(168,38,28,.42)',acc:'#a8261c',lume:'rgba(168,38,28,.7)',card:'#0d0000',off:'#160000'};   // rojo tenue: no deslumbra a oscuras

/* ---------- los colores de cada esfera ---------- */
const PAL={
  clasica:[['Azul',{bg:'#0b0d12',d0:'#2a3148',d1:'#0e1220',idx:['#9aa3b6','#ffffff','#7d869a'],tick:'rgba(255,255,255,.45)',txt:'rgba(255,255,255,.75)',h1:'#e7ebf3',h2:'#9ba4b7',acc:'#ff5a3d'}],
           ['Esfera blanca',{bg:'#121315',d0:'#ffffff',d1:'#d9dbe0',idx:['#3b3f47','#0e1014','#565b64'],tick:'rgba(0,0,0,.45)',txt:'rgba(20,22,26,.7)',h1:'#1a1c21',h2:'#4b5059',acc:'#1d5bd8'}],
           ['Verde inglés',{bg:'#07100c',d0:'#1f4a36',d1:'#0b2219',idx:['#c9b98f','#fff3d1','#a8946a'],tick:'rgba(255,243,209,.45)',txt:'rgba(255,243,209,.75)',h1:'#fff3d1',h2:'#c9b98f',acc:'#e2b84a'}]],
  crono:[['Negro',{bg:'#050608',d0:'#24272d',d1:'#101114',ink:'#e9edf4',dim:'rgba(233,237,244,.45)',lume:'rgba(150,255,190,.85)',sub:'#0b0c0e',acc:'#ff8a1f',date:['#f2f2ef','#111']}],
         ['Panda',{bg:'#0b0b0c',d0:'#f4f3ee',d1:'#d9d7cf',ink:'#17181b',dim:'rgba(23,24,27,.5)',lume:'rgba(23,24,27,.9)',sub:'#141518',acc:'#d0312d',date:['#17181b','#f4f3ee']}],
         ['Azul',{bg:'#05070d',d0:'#1f3a78',d1:'#0b1632',ink:'#eef3ff',dim:'rgba(238,243,255,.45)',lume:'rgba(170,220,255,.9)',sub:'#0a1328',acc:'#ffb21f',date:['#f2f2ef','#111']}]],
  modular:[['Colores',{bg:'#000',ink:'#fff',dim:'#8e95a3',card:'#16171b',off:'#2b2d33',a:['#ff9f0a','#30d158','#64d2ff']}],
           ['Blanco',{bg:'#000',ink:'#fff',dim:'#8e95a3',card:'#141416',off:'#2b2d33',a:['#ffffff','#ffffff','#ffffff']}],
           ['Menta',{bg:'#03110d',ink:'#e8fff6',dim:'#7fa99a',card:'#0b211a',off:'#173a2e',a:['#5ef2c0','#5ef2c0','#5ef2c0']}]],
  numeros:[['Amanecer',{bg:'#050507',h:['#ffd36b','#ff5e62'],m:['#7ad7ff','#7b61ff'],dot:'#fff',off:'#24262c',dim:'#8e95a3'}],
           ['Océano',{bg:'#02090f',h:['#7af0d6','#14a3c7'],m:['#c6f6ff','#3f7cff'],dot:'#c6f6ff',off:'#10232c',dim:'#6f97a6'}],
           ['Blanco',{bg:'#000',h:['#ffffff','#c8ccd4'],m:['#ffffff','#c8ccd4'],dot:'#fff',off:'#24262c',dim:'#8e95a3'}]],
  paletas:[['Negro',{bg:'#101114',c0:'#2c2e33',c1:'#1a1b1f',ink:'#eceef2',hinge:'#3a3c42',dim:'#8e95a3'}],
           ['Blanco',{bg:'#e9eaed',c0:'#ffffff',c1:'#e3e4e8',ink:'#1c1e22',hinge:'#b5b8bf',dim:'#5f6570'}],
           ['Madera',{bg:'#1a120c',c0:'#7a5233',c1:'#4f331f',ink:'#fbeedb',hinge:'#2b1d12',dim:'#b39a80'}]],
  palabras:[['Cálido',{bg:'#08090b',on:'#fff4e0',glow:'rgba(255,236,200,.7)',off:'#1d1f24'}],
            ['Blanco frío',{bg:'#06080c',on:'#eaf4ff',glow:'rgba(200,225,255,.7)',off:'#1b2029'}],
            ['Ámbar',{bg:'#0a0702',on:'#ffb43c',glow:'rgba(255,170,40,.75)',off:'#231a0c'}]],
};
const P=()=>PAL[face][color][1];

/* ---------- 1 · analógica clásica ---------- */
function hand(g,len,w,tail,c1,c2,shape){
  g.beginPath();
  if(shape==='dauphine'){g.moveTo(0,tail);g.lineTo(-w,0);g.lineTo(0,-len);g.lineTo(w,0);g.closePath()}else g.roundRect(-w/2,-len,w,len+tail,w/2);
  g.fillStyle=c1;g.fill();
  if(c2&&shape==='dauphine'){g.beginPath();g.moveTo(0,tail);g.lineTo(w,0);g.lineTo(0,-len);g.closePath();g.fillStyle=c2;g.fill()}
}
function clasica(g,W,H,now,n){
  const p=P(),t=T(now),R=Math.min(W,H)*.45,cx=W/2,cy=H/2;
  g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  if(!n){const bg=g.createRadialGradient(cx-R*.3,cy-R*.4,R*.1,cx,cy,R*1.05);bg.addColorStop(0,p.d0);bg.addColorStop(1,p.d1);g.fillStyle=bg;g.beginPath();g.arc(cx,cy,R,0,TAU);g.fill();
    g.strokeStyle='rgba(255,255,255,.08)';g.lineWidth=R*.012;g.beginPath();g.arc(cx,cy,R,0,TAU);g.stroke()}
  g.save();g.translate(cx,cy);
  for(let i=0;i<60;i++){g.save();g.rotate(i*TAU/60);
    if(i%5===0){const lg=g.createLinearGradient(-R*.02,0,R*.02,0);lg.addColorStop(0,n?n.ink:p.idx[0]);lg.addColorStop(.5,n?n.ink:p.idx[1]);lg.addColorStop(1,n?n.ink:p.idx[2]);
      g.fillStyle=lg;g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.02;g.shadowOffsetY=R*.008;g.fillRect(-R*.018,-R*.93,R*.036,R*(i%15===0?.16:.11))}
    else{g.fillStyle=n?n.dim:p.tick;g.fillRect(-R*.004,-R*.93,R*.008,R*.04)}
    g.restore()}
  g.fillStyle=n?n.dim:p.txt;g.font=`300 ${R*.075}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
  g.fillText(`${DAYS[now.getDay()].slice(0,3).toUpperCase()} ${now.getDate()}`,0,R*.42);
  g.font=`700 ${R*.055}px ${FONT}`;g.fillText('ONDA',0,-R*.42);
  const sh=f=>{g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=R*.03;g.shadowOffsetY=R*.015;f();g.shadowColor='transparent'};
  g.save();g.rotate(t.h/12*TAU);sh(()=>hand(g,R*.55,R*.045,R*.08,n?n.ink:p.h1,n?n.ink:p.h2,'dauphine'));g.restore();
  g.save();g.rotate(t.m/60*TAU);sh(()=>hand(g,R*.82,R*.035,R*.09,n?n.ink:p.h1,n?n.ink:p.h2,'dauphine'));g.restore();
  if(secs){g.save();g.rotate(t.s/60*TAU);sh(()=>{hand(g,R*.86,R*.012,R*.18,n?n.acc:p.acc);g.beginPath();g.arc(0,R*.14,R*.03,0,TAU);g.fill()});g.restore()}
  g.fillStyle=n?n.acc:p.acc;g.beginPath();g.arc(0,0,R*.03,0,TAU);g.fill();g.fillStyle='#1b1f2a';g.beginPath();g.arc(0,0,R*.012,0,TAU);g.fill();
  g.restore();
}
/* ---------- 2 · cronógrafo ---------- */
function crono(g,W,H,now,n){
  const p=P(),t=T(now),R=Math.min(W,H)*.45,cx=W/2,cy=H/2,ink=n?n.ink:p.ink,dim=n?n.dim:p.dim,lume=n?n.lume:p.lume,acc=n?n.acc:p.acc;
  g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  if(!n){const bg=g.createRadialGradient(cx,cy-R*.3,0,cx,cy,R);bg.addColorStop(0,p.d0);bg.addColorStop(1,p.d1);g.fillStyle=bg;g.beginPath();g.arc(cx,cy,R,0,TAU);g.fill()}
  g.save();g.translate(cx,cy);
  g.strokeStyle=dim;g.lineWidth=R*.004;g.beginPath();g.arc(0,0,R*.86,0,TAU);g.stroke();
  for(let i=0;i<240;i++){g.save();g.rotate(i*TAU/240);g.fillStyle=i%4?dim:ink;g.fillRect(-R*.002,-R*.86,R*.004,R*(i%20===0?.05:i%4===0?.03:.015));g.restore()}
  g.font=`700 ${R*.06}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;
  for(let i=1;i<=12;i++){const a=i*TAU/12;g.fillText(String(i*5),Math.sin(a)*R*.95,-Math.cos(a)*R*.95)}
  for(let i=0;i<12;i++){if(i===3||i===6||i===9)continue;g.save();g.rotate(i*TAU/12);g.fillStyle=ink;g.fillRect(-R*.022,-R*.8,R*.044,R*.12);g.fillStyle=lume;g.fillRect(-R*.012,-R*.79,R*.024,R*.1);g.restore()}
  const sub=(x,y,r,val,max,label,marks)=>{g.save();g.translate(x,y);g.fillStyle=n?'#000':p.sub;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();
    const sInk=n?n.dim:(p.sub==='#141518'?'rgba(244,243,238,.6)':dim);
    g.strokeStyle=sInk;g.lineWidth=r*.02;for(let k=0;k<marks;k++){g.save();g.rotate(k*TAU/marks);g.beginPath();g.moveTo(0,-r*.92);g.lineTo(0,-r*(k%(marks/4)?.82:.72));g.stroke();g.restore()}
    for(let k=r*.2;k<r*.9;k+=r*.08){g.strokeStyle='rgba(255,255,255,.035)';g.beginPath();g.arc(0,0,k,0,TAU);g.stroke()}
    g.fillStyle=sInk;g.font=`700 ${r*.22}px ${FONT}`;g.fillText(label,0,r*.4);
    g.rotate(val/max*TAU);g.fillStyle=n?n.acc:(p.sub==='#141518'?'#f4f3ee':'#ffffff');g.beginPath();g.roundRect(-r*.035,-r*.85,r*.07,r*.95,r*.03);g.fill();g.restore();
    g.fillStyle=ink;g.beginPath();g.arc(x,y,r*.07,0,TAU);g.fill()};
  const listen=app.listenMin();
  sub(-R*.42,0,R*.2,t.s,60,'SEG',12);sub(R*.42,0,R*.2,t.H+t.m/60,24,'24 H',24);sub(0,R*.42,R*.2,listen%60,60,'RADIO',6);
  g.fillStyle=dim;g.font=`800 ${R*.05}px ${FONT}`;g.fillText('ONDA',0,-R*.42);g.font=`600 ${R*.032}px ${FONT}`;g.fillText('CHRONOGRAPH',0,-R*.35);
  g.fillStyle=n?'#000':p.date[0];g.fillRect(R*.5,R*.25,R*.12,R*.08);g.fillStyle=n?n.ink:p.date[1];g.font=`800 ${R*.06}px ${FONT}`;g.fillText(now.getDate(),R*.56,R*.292);
  const lh=(len,w)=>{g.fillStyle=ink;g.beginPath();g.roundRect(-w/2,-len,w,len+R*.06,w/2);g.fill();g.fillStyle=lume;g.beginPath();g.roundRect(-w*.28,-len*.95,w*.56,len*.7,w*.28);g.fill()};
  g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.03;g.shadowOffsetY=R*.012;
  g.save();g.rotate(t.h/12*TAU);lh(R*.5,R*.06);g.restore();
  g.save();g.rotate(t.m/60*TAU);lh(R*.78,R*.045);g.restore();
  if(secs){g.save();g.rotate(t.s/60*TAU);g.fillStyle=acc;g.fillRect(-R*.006,-R*.9,R*.012,R*1.1);g.restore()}
  g.shadowColor='transparent';g.fillStyle=acc;g.beginPath();g.arc(0,0,R*.025,0,TAU);g.fill();
  g.restore();
}
/* ---------- 3 · modular, con datos de Onda ---------- */
function modular(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,ink=n?n.ink:p.ink,dim=n?n.dim:p.dim,a=n?[n.acc,n.acc,n.acc]:p.a;
  g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  const PD=Math.min(W,H)*.06,u=land?H/12.2:W/10;
  g.textBaseline='alphabetic';g.textAlign='left';
  g.fillStyle=a[0];g.font=`700 ${u*.5}px ${FONT}`;g.fillText(`${DAYS[now.getDay()].toUpperCase()} ${now.getDate()} ${MONTHS[now.getMonth()].slice(0,3).toUpperCase()}`,PD,PD+u*.5);
  g.fillStyle=ink;g.font=`300 ${u*(land?3.2:2.6)}px ${FONT}`;g.textAlign='right';
  g.fillText(`${t.H}:${pad(t.M)}`,W-PD,PD+u*(land?2.9:3.4));
  if(secs){g.fillStyle=dim;g.font=`500 ${u*.7}px ${FONT}`;g.fillText(pad(t.S),W-PD,PD+u*(land?3.8:4.3))}
  const box=(x,y,w,h,title,col,main,sub,ring,act)=>{if(act)boxes.push({x,y,w,h,act});g.fillStyle=n?n.card:p.card;g.beginPath();g.roundRect(x,y,w,h,u*.35);g.fill();
    g.textAlign='left';g.fillStyle=col;g.font=`800 ${u*.36}px ${FONT}`;g.fillText(title,x+u*.4,y+u*.65);
    const fit=(s,f,mw)=>{g.font=f;while(g.measureText(s).width>mw&&s.length>3)s=s.slice(0,-2)+'…';return s};
    g.fillStyle=ink;const f1=`700 ${u*.62}px ${FONT}`;g.fillText(fit(main,f1,w-u*(ring!=null?2.4:.8)),x+u*.4,y+u*1.45);
    g.fillStyle=dim;const f2=`500 ${u*.4}px ${FONT}`;g.fillText(fit(sub,f2,w-u*(ring!=null?2.4:.8)),x+u*.4,y+u*2.05);
    if(ring!=null){const rr=u*.55,rx=x+w-u,ry=y+h/2;g.lineWidth=u*.14;g.strokeStyle=n?n.off:p.off;g.beginPath();g.arc(rx,ry,rr,0,TAU);g.stroke();g.strokeStyle=col;g.lineCap='round';g.beginPath();g.arc(rx,ry,rr,-TAU/4,-TAU/4+Math.max(.01,ring)*TAU);g.stroke();g.lineCap='butt'}};
  const np=app.nowPlaying(),sl=app.sleep(),nx=app.upcoming();
  const c1=['AHORA SUENA',a[1],np.title||'Nada sonando',np.title?(app.playing()?'toca para pausar':'toca para seguir'):'toca para poner tus favoritas'];
  const c2=sl?['TEMPORIZADOR',a[0],sl.fin?'Al terminar':Math.max(1,Math.ceil((sl.at-Date.now())/60000))+' min',sl.fin?'lo que suena':'se apaga a las '+new Date(sl.at).getHours()+':'+pad(new Date(sl.at).getMinutes()),sl.fin?null:Math.min(1,(sl.at-Date.now())/(sl.total||1))]
                :['TEMPORIZADOR',a[0],'Apagado','toca aquí para ponerlo',null];
  const c3=nx?['PRÓXIMO',a[2],nx.label,nx.when]:['ESTE MES',a[2],app.monthHours(),'de escucha con Onda'];
  if(land){const y=PD+u*4.2,w=(W-PD*2-u*.5)/2,h=u*2.45;
    box(PD,y,w*2+u*.5,h,...c1,null,'play');box(PD,y+h+u*.4,w,h*.95,...c2,'sleep');box(PD+w+u*.5,y+h+u*.4,w,h*.95,...c3,null)}
  else{const y=PD+u*5,w=W-PD*2,h=u*2.5;box(PD,y,w,h,...c1,null,'play');box(PD,y+h+u*.4,w,h,...c2,'sleep');box(PD,y+(h+u*.4)*2,w,h,...c3,null)}
}
/* ---------- 4 · números grandes ---------- */
function numeros(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  const hh=pad(t.H),mm=pad(t.M),size=land?H*.66:W*.62;
  const grad=(y0,y1,[a,b])=>{const l=g.createLinearGradient(0,y0,0,y1);l.addColorStop(0,a);l.addColorStop(1,b);return l};
  g.textAlign='center';g.textBaseline='middle';g.font=`800 ${size}px ${FONT}`;
  if(land){g.fillStyle=n?n.ink:grad(H*.1,H*.9,p.h);g.fillText(hh,W*.27,H*.5);g.fillStyle=n?n.dim:grad(H*.1,H*.9,p.m);g.fillText(mm,W*.75,H*.5)}
  else{g.fillStyle=n?n.ink:grad(H*.1,H*.5,p.h);g.fillText(hh,W/2,H*.3);g.fillStyle=n?n.dim:grad(H*.5,H*.9,p.m);g.fillText(mm,W/2,H*.68)}
  if(secs){const cx=land?W*.51:W/2,cy=land?H*.5:H*.49,r=land?H*.02:W*.03;for(let i=0;i<60;i++){g.fillStyle=i<=t.S?(n?n.ink:p.dot):(n?n.off:p.off);g.beginPath();const a=i/60*TAU-TAU/4;g.arc(cx+Math.cos(a)*r*3,cy+Math.sin(a)*r*3,r*.18,0,TAU);g.fill()}}
  g.fillStyle=n?n.dim:p.dim;g.font=`600 ${(land?H:W)*.045}px ${FONT}`;g.fillText(`${DAYS[now.getDay()]} ${now.getDate()} de ${MONTHS[now.getMonth()]}`,W/2,land?H*.92:npOn()?H*.83:H*.9);
}
/* ---------- 5 · reloj de paletas ---------- */
const flip={last:'',t0:0,prev:''};
function paletas(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  const txt=pad(t.H)+pad(t.M);if(txt!==flip.last){flip.prev=flip.last||txt;flip.last=txt;flip.t0=performance.now()}
  const pr=Math.min(1,(performance.now()-flip.t0)/600);
  const cw=land?Math.min(W*.2,H*.5):W*.4,ch=cw*1.45,gap=cw*.08,group=land?[[W/2-cw*2-gap*1.5-cw*.15,H/2-ch/2],[W/2+gap*.5+cw*.15,H/2-ch/2]]:[[W/2-cw-gap/2,H*.27-ch/2],[W/2-cw-gap/2,H*.63-ch/2]];
  const card=(x,y,dNew,dOld)=>{
    const r=cw*.08;
    const half=(yy,hh,d,shade)=>{g.save();g.beginPath();g.rect(x,yy,cw,hh);g.clip();
      const lg=g.createLinearGradient(0,y,0,y+ch);lg.addColorStop(0,n?'#100':p.c0);lg.addColorStop(1,n?'#050000':p.c1);g.fillStyle=lg;g.beginPath();g.roundRect(x,y,cw,ch,r);g.fill();
      g.fillStyle=n?n.ink:p.ink;g.font=`700 ${ch*.82}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(d,x+cw/2,y+ch*.53);
      if(shade){g.fillStyle=`rgba(0,0,0,${shade})`;g.fillRect(x,yy,cw,hh)}g.restore()};
    g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=cw*.08;g.shadowOffsetY=cw*.04;g.fillStyle='#000';g.beginPath();g.roundRect(x,y,cw,ch,r);g.fill();g.restore();
    if(dNew===dOld||pr>=1){half(y,ch/2,dNew);half(y+ch/2,ch/2,dNew)}
    else{half(y,ch/2,dNew);half(y+ch/2,ch/2,dOld);const k=pr<.5?1-pr*2:(pr-.5)*2;
      g.save();g.translate(0,y+ch/2);g.scale(1,k);g.translate(0,-(y+ch/2));if(pr<.5)half(y,ch/2,dOld,.35*(1-k));else half(y+ch/2,ch/2,dNew,.35*(1-k));g.restore()}
    g.fillStyle='rgba(0,0,0,.55)';g.fillRect(x,y+ch/2-cw*.012,cw,cw*.024);
    for(const sx of [x-cw*.03,x+cw]){g.fillStyle=n?'#200':p.hinge;g.fillRect(sx,y+ch/2-cw*.05,cw*.03,cw*.1)}};
  const old=flip.prev||txt;group.forEach(([x,y],k)=>{card(x,y,txt[k*2],old[k*2]);card(x+cw+gap,y,txt[k*2+1],old[k*2+1])});
  g.fillStyle=n?n.dim:p.dim;g.font=`600 ${(land?H:W)*.045}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(`${DAYS[now.getDay()]} ${now.getDate()} de ${MONTHS[now.getMonth()]}`,W/2,land?H*.9:npOn()?H*.83:H*.88);
  return pr<1;   // mientras cae una paleta, hace falta animar
}
/* ---------- 6 · reloj de palabras ---------- */
const GRID=['ESONELASUNA','DOSITRESOAM','CUATROCINCO','SEISASIETEN','OCHONUEVEPM','LADIEZSONCE','DOCELYMENOS','OVEINTEDIEZ','VEINTICINCO','MEDIACUARTO'];
const POS={ES:[0,0,2],SON:[0,1,3],LA:[0,5,2],LAS:[0,5,3],UNA:[0,8,3],DOS:[1,0,3],TRES:[1,4,4],CUATRO:[2,0,6],CINCO:[2,6,5],SEIS:[3,0,4],SIETE:[3,5,5],OCHO:[4,0,4],NUEVE:[4,4,5],DIEZ:[5,2,4],ONCE:[5,7,4],DOCE:[6,0,4],Y:[6,5,1],MENOS:[6,6,5],VEINTE:[7,1,6],DIEZ_M:[7,7,4],VEINTICINCO:[8,0,11],CINCO_M:[8,6,5],MEDIA:[9,0,5],CUARTO:[9,5,6]};
function wordsFor(h,m){
  const r=Math.floor(m/5)*5;let hh=h%12;if(r>30)hh=(hh+1)%12;
  const HN=['DOCE','UNA','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE','DIEZ','ONCE'][hh];
  return [hh===1?'ES':'SON',hh===1?'LA':'LAS',HN,...({5:['Y','CINCO_M'],10:['Y','DIEZ_M'],15:['Y','CUARTO'],20:['Y','VEINTE'],25:['Y','VEINTICINCO'],30:['Y','MEDIA'],35:['MENOS','VEINTICINCO'],40:['MENOS','VEINTE'],45:['MENOS','CUARTO'],50:['MENOS','DIEZ_M'],55:['MENOS','CINCO_M']}[r]||[])];
}
function palabras(g,W,H,now,n){
  const p=P(),t=T(now);g.fillStyle=n?n.bg:p.bg;g.fillRect(0,0,W,H);
  const on=new Set();for(const w of wordsFor(t.H,t.M)){const q=POS[w];if(q)for(let k=0;k<q[2];k++)on.add(q[0]+':'+(q[1]+k))}
  const cols=11,rows=GRID.length,cell=Math.min(W*.86/cols,H*.8/rows),x0=(W-cell*cols)/2,y0=(H-cell*rows)/2;
  g.textAlign='center';g.textBaseline='middle';g.font=`700 ${cell*.52}px ${FONT}`;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const lit=on.has(r+':'+c);g.save();if(lit&&!n){g.shadowColor=p.glow;g.shadowBlur=cell*.35}
    g.fillStyle=lit?(n?n.ink:p.on):(n?n.off:p.off);g.fillText(GRID[r][c],x0+c*cell+cell/2,y0+r*cell+cell/2);g.restore()}
  const extra=t.M%5;[[x0-cell*.4,y0-cell*.4],[x0+cell*cols+cell*.4,y0-cell*.4],[x0+cell*cols+cell*.4,y0+cell*rows+cell*.4],[x0-cell*.4,y0+cell*rows+cell*.4]].forEach(([x,y],i)=>{g.fillStyle=i<extra?(n?n.ink:p.on):(n?n.off:p.off);g.beginPath();g.arc(x,y,cell*.08,0,TAU);g.fill()});
}
const npOn=()=>!!app.nowPlaying().title&&face!=='modular';
const FACES=[['clasica','Analógica',clasica],['crono','Cronógrafo',crono],['modular','Modular',modular],['numeros','Números',numeros],['paletas','Paletas',paletas],['palabras','Palabras',palabras]];

/* ---------- pantalla ---------- */
function build(){
  root=document.createElement('div');root.id='reloj';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Reloj de mesilla');
  root.innerHTML=`<canvas aria-hidden="true"></canvas><p class="rjSr" aria-live="polite"></p>
  <div class="rjNp" hidden><span class="rjGlow" aria-hidden="true"></span><img alt=""><div><b class="rjT"></b><span class="rjS"></span></div><i class="rjEq" aria-hidden="true"><b></b><b></b><b></b><b></b></i></div>
  <div class="rjUi">
    <div class="rjTop"><button class="rjX" aria-label="Volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg><span>Volver</span></button>
      <div class="rjNight" role="radiogroup" aria-label="Modo noche">${[['auto','Auto'],['on','Noche'],['off','Día']].map(([v,l])=>`<button role="radio" data-n="${v}">${l}</button>`).join('')}</div></div>
    <div class="rjBottom">
      <div class="rjFaces">${FACES.map(([id,l])=>`<button data-f="${id}">${l}</button>`).join('')}</div>
      <div class="rjColors"></div>
      <div class="rjBar"><span class="rjNow"></span><button class="rjSleep" aria-label="Temporizador de apagado">⏾ <b></b></button><button class="rjPlay" aria-label="Reproducir o pausar"></button></div>
    </div>
  </div>`;
  document.body.append(root);
  cv=root.querySelector('canvas');g=cv.getContext('2d');
  const show=()=>{root.classList.add('ui');clearTimeout(hideT);hideT=setTimeout(()=>root.classList.remove('ui'),5000)};
  root.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    // un toque en una tarjeta de la esfera modular hace lo que dice; en cualquier otro sitio, muestra los controles
    const r=cv.getBoundingClientRect(),x=e.clientX-r.left-shift[0],y=e.clientY-r.top-shift[1],b=boxes.find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h);
    if(b){if(b.act==='play')app.toggle();else if(b.act==='sleep')app.sleepCycle();acc=1;setTimeout(()=>{acc=1;paintUi()},60);return}
    show()});
  root.querySelector('.rjX').onclick=()=>window.OndaReloj.close();
  root.querySelector('.rjPlay').onclick=()=>{app.toggle();show();paintUi()};
  root.querySelector('.rjSleep').onclick=()=>{app.sleepCycle();show();paintUi()};
  root.querySelector('.rjFaces').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;face=b.dataset.f;color=+(app.opt('rjColor_'+face)||0);app.setOpt('rjFace',face);show();paintUi();acc=1});
  root.querySelector('.rjColors').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;color=+b.dataset.c;app.setOpt('rjColor_'+face,color);show();paintUi();acc=1});
  root.querySelector('.rjNight').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;nightMode=b.dataset.n;app.setOpt('rjNight',nightMode);show();paintUi();acc=1});
  new ResizeObserver(size).observe(root);
}
function paintUi(){
  root.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===face));
  root.querySelectorAll('[data-n]').forEach(b=>{b.classList.toggle('on',b.dataset.n===nightMode);b.setAttribute('aria-checked',String(b.dataset.n===nightMode))});
  paintNp();
  root.querySelector('.rjColors').innerHTML=PAL[face].map(([l,p],i)=>{const sw=p.d0||p.h?.[0]||p.c0||p.on||p.a?.[0]||p.ink;return `<button data-c="${i}" class="${i===color?'on':''}" aria-label="${l}"><i style="background:${sw}"></i>${l}</button>`}).join('');
  const np=app.nowPlaying();root.querySelector('.rjNow').textContent=np.title?[np.title,np.sub].filter(Boolean).join(' · '):'Nada sonando';
  root.querySelector('.rjPlay').innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${app.playing()?'M6 5h4v14H6zM14 5h4v14h-4z':'M8 5v14l11-7z'}"/></svg>`;
  const sl=app.sleep();root.querySelector('.rjSleep b').textContent=sl?(sl.fin?'Fin':Math.max(1,Math.ceil((sl.at-Date.now())/60000))+' min'):'';
}
let npKey='';
function paintNp(){
  const np=app.nowPlaying(),el=root.querySelector('.rjNp'),show=!!np.title&&face!=='modular';
  el.hidden=!show;if(!show){npKey='';return}
  const cov=app.cover()||'icons/original/logo-192.png',key=[np.title,np.sub,cov,app.playing()].join('|');
  el.classList.toggle('playing',app.playing());
  if(key===npKey)return;npKey=key;
  const img=el.querySelector('img');if(img.getAttribute('src')!==cov){img.src=cov;el.querySelector('.rjGlow').style.backgroundImage=`url(${JSON.stringify(cov)})`}
  el.querySelector('.rjT').textContent=np.title;el.querySelector('.rjS').textContent=np.sub||'';
}
function size(){
  if(!root||root.hidden)return;const r=root.getBoundingClientRect();W=r.width;H=r.height;if(!W)return;
  DPR=Math.min(3,devicePixelRatio||1);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);acc=1;
}
// pantalla siempre encendida mientras está abierto (iPhone: desde iOS 18.4, en la app instalada)
async function wake(){try{if(!lock&&navigator.wakeLock&&!document.hidden){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}}catch{lock=null}}
document.addEventListener('visibilitychange',()=>{if(window.OndaReloj?.open&&!document.hidden)wake()});
let lastMin=-1,animate=false,npT=0;
function draw(){
  if(!W)size();if(!W)return;
  const now=new Date(),n=isNight(now)?NIGHT:null;
  // para no marcar la pantalla: un pequeño desplazamiento distinto cada minuto
  const k=now.getMinutes()+now.getHours()*60,ox=((k*37)%9-4)*(W/400),oy=((k*53)%9-4)*(H/400);
  shift=[ox,oy];boxes=[];
  g.setTransform(DPR,0,0,DPR,DPR*ox,DPR*oy);g.fillStyle='#000';g.fillRect(-20,-20,W+40,H+40);
  const fn=FACES.find(f=>f[0]===face)[2];animate=!!fn(g,W,H,now,n);
  root.classList.toggle('night',!!n);
  root.querySelector('.rjNp').style.transform=`translate(${ox}px,${oy}px)`;
  if(Date.now()-npT>1500){npT=Date.now();paintNp()}
  if(now.getMinutes()!==lastMin){lastMin=now.getMinutes();root.querySelector('.rjSr').textContent=`Son las ${now.getHours()}:${pad(now.getMinutes())}`;paintUi()}
}
window.OndaReloj={
  open:false,
  init(api){app=api;build()},
  show(){face=app.opt('rjFace')||'clasica';if(!FACES.some(f=>f[0]===face))face='clasica';color=+(app.opt('rjColor_'+face)||0);nightMode=app.opt('rjNight')||'auto';secs=app.opt('rjSecs')!==false;
    this.open=true;root.hidden=false;size();paintUi();wake();lastMin=-1;app.theme();
    root.classList.add('ui');clearTimeout(hideT);hideT=setTimeout(()=>root.classList.remove('ui'),5000)},
  close(){if(!this.open)return;this.open=false;root.hidden=true;try{lock?.release()}catch{}lock=null;app.theme()},
  // la analógica y el cronógrafo, con el segundero suave, a 30 imágenes por segundo; las demás, dos por segundo
  // (y las paletas, fluidas mientras caen)
  draw(dt){if(!this.open)return;acc+=dt;const fast=(face==='clasica'||face==='crono')&&secs||animate;if(acc<(fast?1/30:.5))return;acc=0;draw()},
};
})();
