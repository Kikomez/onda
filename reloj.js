// Onda · modo mesilla y escritorio: un reloj a pantalla completa con la pantalla siempre encendida y lo que suena,
// discreto, debajo. Veinte esferas inspiradas en los estilos más usados en los relojes inteligentes, dibujadas de nuevo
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
  dial:[['Ámbar',{bg:'#0d0905',p0:'#3a2410',p1:'#1a0f06',glow:'rgba(255,170,70,.55)',ink:'#ffd9a0',dim:'rgba(255,217,160,.45)',needle:'#ff3b1f',frame:'#6b4a2a'}],
        ['Verde',{bg:'#040a07',p0:'#123323',p1:'#06150e',glow:'rgba(120,255,170,.45)',ink:'#c8ffd9',dim:'rgba(200,255,217,.42)',needle:'#ff5a3d',frame:'#2d4a3a'}],
        ['Plata',{bg:'#15171b',p0:'#e9ebef',p1:'#c4c8cf',glow:'rgba(255,255,255,.4)',ink:'#1d2026',dim:'rgba(29,32,38,.5)',needle:'#d0312d',frame:'#8a8f98'}]],
  despertador:[['Rojo',{bg:'#050000',on:'#ff3b2f',off:'rgba(255,59,47,.08)',glow:'rgba(255,59,47,.6)',dim:'rgba(255,59,47,.5)'}],
               ['Verde',{bg:'#000502',on:'#3dff7a',off:'rgba(61,255,122,.07)',glow:'rgba(61,255,122,.55)',dim:'rgba(61,255,122,.5)'}],
               ['Azul',{bg:'#00030a',on:'#4fb4ff',off:'rgba(79,180,255,.08)',glow:'rgba(79,180,255,.6)',dim:'rgba(79,180,255,.5)'}]],
  cielo:[['Natural',{sat:1,light:0,ink:'#ffffff'}],['Pastel',{sat:.55,light:.18,ink:'#ffffff'}],['Tenue',{sat:.6,light:-.25,ink:'rgba(255,255,255,.85)'}]],
  anillos:[['Vivo',{bg:'#000',r:['#ff375f','#a6ff00','#00e5ff'],off:'#1c1d21',ink:'#fff',dim:'#8e95a3'}],
           ['Blanco',{bg:'#000',r:['#ffffff','#c8ccd4','#8e95a3'],off:'#1c1d21',ink:'#fff',dim:'#8e95a3'}],
           ['Atardecer',{bg:'#0b0612',r:['#ff7a59','#ffb259','#c77dff'],off:'#241a2e',ink:'#fff3e8',dim:'#a495b5'}]],
  matriz:[['Ámbar',{bg:'#070400',on:'#ffb020',off:'rgba(255,176,32,.06)',glow:'rgba(255,176,32,.55)',dim:'rgba(255,176,32,.55)'}],
          ['Verde',{bg:'#010602',on:'#5cff8a',off:'rgba(92,255,138,.055)',glow:'rgba(92,255,138,.5)',dim:'rgba(92,255,138,.55)'}],
          ['Blanco',{bg:'#050608',on:'#f4f6fb',off:'rgba(244,246,251,.05)',glow:'rgba(244,246,251,.45)',dim:'rgba(244,246,251,.5)'}]],
  tubos:[['Naranja',{bg:'#050302',on:'#ff8a2a',core:'#ffe2b8',glow:'rgba(255,120,30,.85)',ghost:'rgba(255,160,90,.07)',glass:'rgba(255,255,255,.05)',dim:'rgba(255,170,110,.5)'}],
         ['Hielo',{bg:'#02050a',on:'#5ec8ff',core:'#e3f6ff',glow:'rgba(80,190,255,.85)',ghost:'rgba(140,210,255,.07)',glass:'rgba(255,255,255,.05)',dim:'rgba(150,210,255,.5)'}],
         ['Verde',{bg:'#020502',on:'#5dff7d',core:'#e4ffe9',glow:'rgba(80,255,120,.8)',ghost:'rgba(120,255,150,.07)',glass:'rgba(255,255,255,.05)',dim:'rgba(140,255,160,.5)'}]],
  minima:[['Blanco',{bg:'#e8e8e4',face:'#f7f7f4',ink:'#16171a',dim:'rgba(22,23,26,.35)',acc:'#e8442e'}],
          ['Negro',{bg:'#050506',face:'#101114',ink:'#f2f3f5',dim:'rgba(242,243,245,.3)',acc:'#ffb000'}],
          ['Arena',{bg:'#d9cbb2',face:'#e9dcc4',ink:'#3a2e22',dim:'rgba(58,46,34,.35)',acc:'#2f6f5e'}]],
  vinilo:[['Negro',{bg:'#0c0c0e',rec:'#111114',groove:'rgba(255,255,255,.05)',shine:'rgba(255,255,255,.10)',ink:'#f1f2f5',dim:'#8e95a3',arm:'#c9ccd3',label:'#e0442e'}],
          ['Rojo',{bg:'#120506',rec:'#5a0f14',groove:'rgba(255,255,255,.06)',shine:'rgba(255,200,200,.14)',ink:'#fff1f0',dim:'#c99a9a',arm:'#e8d6d0',label:'#f5d76e'}],
          ['Azul',{bg:'#050912',rec:'#0f2a5a',groove:'rgba(255,255,255,.06)',shine:'rgba(190,220,255,.14)',ink:'#eef4ff',dim:'#8fa6c9',arm:'#d0d8e6',label:'#ffffff'}]],
  portada:[['Oscuro',{veil:'rgba(0,0,0,.45)',ink:'#ffffff',dim:'rgba(255,255,255,.7)'}],['Claro',{veil:'rgba(255,255,255,.55)',ink:'#111216',dim:'rgba(17,18,22,.65)'}],['Color',{veil:'rgba(0,0,0,.15)',ink:'#ffffff',dim:'rgba(255,255,255,.85)'}]],
  poster:[['Amarillo',{bg:'#ffd400',ink:'#111111',line:'#111111',dim:'rgba(17,17,17,.6)'}],
          ['Rojo',{bg:'#f2f0ea',ink:'#e1251b',line:'#1a1a1a',dim:'rgba(26,26,26,.55)'}],
          ['Noche',{bg:'#120f2e',ink:'#ff7ac6',line:'#8fd3ff',dim:'rgba(143,211,255,.6)'}]],
  plano:[['Azul',{bg0:'#1a4f8f',bg1:'#0c2c57',ink:'rgba(235,244,255,.92)',thin:'rgba(235,244,255,.55)',grid:'235,244,255',gap:'#164a86'}],
         ['Papel',{bg0:'#f6f3ea',bg1:'#e4dece',ink:'rgba(28,38,58,.92)',thin:'rgba(28,38,58,.5)',grid:'28,38,58',gap:'#efebe0'}],
         ['Verde',{bg0:'#22604d',bg1:'#0e3328',ink:'rgba(230,255,240,.92)',thin:'rgba(230,255,240,.55)',grid:'230,255,240',gap:'#1d5544'}]],
  ascensor:[['Acero',{bg:'#1b1d21',tint:null,engr:'rgba(40,42,46,.8)',plate:['#d3d7dc','#8f959d']}],
            ['Latón',{bg:'#1d1710',tint:'rgba(214,168,74,.5)',engr:'rgba(60,40,10,.85)',plate:['#ecd08a','#a77d32']}],
            ['Negro',{bg:'#060708',tint:'rgba(16,18,22,.82)',engr:'rgba(220,224,230,.75)',plate:['#4a4e55','#24272c']}]],
  portero:[['Aluminio',{wall:['#c8b9a5','#a8977f'],al:['#cfd3d8','#f0f2f4','#b9bec5'],grille:'rgba(30,32,36,.7)'}],
           ['Latón',{wall:['#d9d2c6','#b8ad9c'],al:['#c9a24f','#f1d488','#a77d32'],grille:'rgba(60,40,10,.6)'}],
           ['Negro',{wall:['#57524c','#36322e'],al:['#2a2c30','#3d4046','#1d1f22'],grille:'rgba(0,0,0,.7)'}]],
  aereo:[['Teja',{roof:['#ff8a5c','#c9502f'],flat:['#383b41','#313439'],road:'#24272c',walk:'#3f4248',park:'#2e4a2c'}],
         ['Azul',{roof:['#7fd0ff','#2f78c9'],flat:['#383b41','#313439'],road:'#24272c',walk:'#3f4248',park:'#2e4a2c'}],
         ['Noche',{roof:['#ffd27a','#e8973a'],flat:['#191b20','#15171b'],road:'#0d0f12',walk:'#1d1f24',park:'#14241a'}]],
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

/* ================= esferas nuevas (2.7.7) ================= */
const dateTx=now=>`${DAYS[now.getDay()]} ${now.getDate()} de ${MONTHS[now.getMonth()]}`;
const bgFill=(g,W,H,c)=>{g.fillStyle=c;g.fillRect(0,0,W,H)};
// la carátula de lo que suena (o el logo de Onda), ya cargada, para dibujarla en la esfera
const art={src:'',img:null};
function coverImg(){
  const src=app.cover()||'icons/original/logo-192.png';
  if(src!==art.src){art.src=src;const im=new Image();im.onload=()=>{if(art.src===src){art.img=im;acc=1}};im.src=src}
  return art.img;
}
// difuminado barato y compatible con Safari: la imagen se reduce mucho y se vuelve a agrandar
// se reduce a 8 px pasando por 64, 32 y 16, y se vuelve a agrandar también por pasos: queda como un desenfoque fuerte
const steps=[64,32,16,8].map(z=>{const c=document.createElement('canvas');c.width=c.height=z;return c});
const ups=[16,32,64,128].map(z=>{const c=document.createElement('canvas');c.width=c.height=z;return c});
let blurSrc='',blurOut=null;
function blurred(g,img,W,H){
  if(blurSrc!==img.src){
    const s=Math.min(img.naturalWidth,img.naturalHeight)||1;
    try{
      let prev=null;for(const c of steps){const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.clearRect(0,0,c.width,c.width);
        if(!prev)x.drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,c.width,c.width);else x.drawImage(prev,0,0,c.width,c.width);prev=c}
      for(const c of ups){const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(prev,0,0,c.width,c.width);prev=c}
      blurOut=prev;blurSrc=img.src;
    }catch{return false}
  }
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const k=Math.max(W,H)*1.3;g.drawImage(blurOut,4,4,120,120,(W-k)/2,(H-k)/2,k,k);g.restore();return true;
}

/* ---------- 7 · dial de radio: la hora y los minutos en la escala de un sintonizador ---------- */
function dial(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,ink=n?n.ink:p.ink,dim=n?n.dim:p.dim,face=n?n.bg:p.p1;
  bgFill(g,W,H,n?n.bg:p.bg);
  // la caja de la radio: en vertical, el dial arriba y el altavoz con dos mandos debajo
  const bw=W*(land?.9:.9),bh=land?H*.74:Math.min(H*.7,bw*1.45),bx=(W-bw)/2,by=(H-bh)/2-(land?H*.03:H*.02),br=bw*.05;
  if(!n){g.save();g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=bw*.06;g.shadowOffsetY=bw*.02;
    const wood=g.createLinearGradient(bx,by,bx+bw,by+bh);wood.addColorStop(0,p.frame);wood.addColorStop(1,'#00000055');g.fillStyle=p.frame;g.beginPath();g.roundRect(bx,by,bw,bh,br);g.fill();
    g.fillStyle=wood;g.fill();g.restore();
    g.strokeStyle='rgba(255,255,255,.08)';g.lineWidth=bw*.004;g.beginPath();g.roundRect(bx+bw*.012,by+bw*.012,bw-bw*.024,bh-bw*.024,br*.8);g.stroke()}
  else{g.strokeStyle=n.off;g.lineWidth=2;g.beginPath();g.roundRect(bx,by,bw,bh,br);g.stroke()}
  const pad_=bw*.05,pw=bw-pad_*2,ph=land?bh-pad_*2:pw*.6,x0=bx+pad_,y0=by+pad_,r=ph*.07;
  if(!n){const lg=g.createLinearGradient(0,y0,0,y0+ph);lg.addColorStop(0,p.p0);lg.addColorStop(1,p.p1);g.fillStyle=lg;g.beginPath();g.roundRect(x0,y0,pw,ph,r);g.fill();
    const rg=g.createRadialGradient(x0+pw/2,y0+ph*.55,0,x0+pw/2,y0+ph*.55,pw*.55);rg.addColorStop(0,p.glow);rg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=rg;g.beginPath();g.roundRect(x0,y0,pw,ph,r);g.fill();
    // el cristal: un reflejo suave arriba
    const gl=g.createLinearGradient(0,y0,0,y0+ph*.45);gl.addColorStop(0,'rgba(255,255,255,.10)');gl.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gl;g.beginPath();g.roundRect(x0,y0,pw,ph*.45,[r,r,0,0]);g.fill()}
  else{g.strokeStyle=n.dim;g.lineWidth=1.5;g.beginPath();g.roundRect(x0,y0,pw,ph,r);g.stroke()}
  const L=x0+pw*.08,R=x0+pw*.92,yH=y0+ph*.42,yM=y0+ph*.78,fs=ph*.085;
  const at=(v,n0,n1)=>L+(v-n0)/(n1-n0)*(R-L);
  const ticks=(y,n0,n1,step,minor)=>{g.strokeStyle=dim;g.lineWidth=Math.max(1,ph*.006);g.beginPath();g.moveTo(L,y);g.lineTo(R,y);g.stroke();
    for(let v=n0;v<=n1;v+=minor){const x=at(v,n0,n1),big=(v-n0)%step===0;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-ph*(big?.07:.035));g.stroke()}};
  ticks(yH,0,24,3,1);ticks(yM,0,60,10,2);
  // las agujas, detrás de las cifras
  const needle=v=>{const x=L+v*(R-L);g.save();if(!n){g.shadowColor=p.needle;g.shadowBlur=ph*.06}g.fillStyle=n?n.acc:p.needle;g.beginPath();g.roundRect(x-ph*.007,y0+ph*.1,ph*.014,ph*.82,ph*.007);g.fill();g.restore()};
  needle((t.H+t.m/60)/24);needle(t.m/60);
  // las cifras, con un borde del color del cristal para que se lean aunque pase una aguja por detrás
  const labels=(y,n0,n1,step)=>{g.font=`800 ${fs}px ${FONT}`;g.textAlign='center';g.textBaseline='bottom';g.lineJoin='round';g.lineWidth=fs*.35;g.strokeStyle=n?n.bg:face;
    for(let v=n0;v<=n1;v+=step){const x=at(v,n0,n1);g.strokeText(String(v),x,y-ph*.085);g.fillStyle=ink;g.fillText(String(v),x,y-ph*.085)}};
  labels(yH,0,24,3);labels(yM,0,60,10);
  g.font=`800 ${fs*.62}px ${FONT}`;g.textBaseline='top';g.fillStyle=dim;g.textAlign='left';g.fillText('HORA',x0+pw*.025,yH+ph*.025);g.fillText('MIN',x0+pw*.025,yM+ph*.025);
  g.textAlign='right';g.fillText('ONDA · FM',x0+pw*.975,y0+ph*.05);
  if(!land){
    // el altavoz y los dos mandos
    const sy=y0+ph+pad_*.8,sh=by+bh-pad_-sy,sw=pw*.62;
    g.fillStyle=n?'#0a0000':'rgba(0,0,0,.35)';g.beginPath();g.roundRect(x0,sy,sw,sh,r);g.fill();
    const step=sw/14;g.fillStyle=n?n.off:'rgba(0,0,0,.55)';
    for(let yy=sy+step*.8;yy<sy+sh-step*.4;yy+=step*.9)for(let xx=x0+step*.8;xx<x0+sw-step*.4;xx+=step)
      {g.beginPath();g.arc(xx+((Math.round((yy-sy)/(step*.9))%2)?step/2:0),yy,step*.22,0,TAU);g.fill()}
    const knob=(cx,cy,kr,a)=>{if(!n){g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=kr*.4;const kg=g.createRadialGradient(cx-kr*.3,cy-kr*.3,kr*.1,cx,cy,kr);kg.addColorStop(0,'#efe6d6');kg.addColorStop(1,'#6b5a48');g.fillStyle=kg;g.beginPath();g.arc(cx,cy,kr,0,TAU);g.fill();g.restore()}
      else{g.strokeStyle=n.dim;g.beginPath();g.arc(cx,cy,kr,0,TAU);g.stroke()}
      g.strokeStyle=n?n.ink:'#2a2018';g.lineWidth=kr*.12;g.lineCap='round';g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.sin(a)*kr*.75,cy-Math.cos(a)*kr*.75);g.stroke();g.lineCap='butt'};
    const kx=x0+sw+(pw-sw)/2,kr=Math.min((pw-sw)*.32,sh*.2);
    knob(kx,sy+sh*.28,kr,(t.H%12+t.m/60)/12*TAU);knob(kx,sy+sh*.72,kr,t.m/60*TAU);
    g.fillStyle=dim;g.font=`700 ${kr*.32}px ${FONT}`;g.textAlign='center';g.textBaseline='top';g.fillText('HORA',kx,sy+sh*.28+kr*1.15);g.fillText('MIN',kx,sy+sh*.72+kr*1.15);
  }
  g.fillStyle=dim;g.font=`600 ${(land?H:W)*.04}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
  g.fillText(`${t.H}:${pad(t.M)} · ${dateTx(now)}`,W/2,Math.min(H-(land?H*.06:H*.04),by+bh+(land?H*.08:H*.045)));
}

/* ---------- 8 · despertador de 7 segmentos ---------- */
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
function seg7(g,x,y,w,h,d,on,off,glow){
  const th=w*.18,gp=th*.25,v=(h-th)/2;
  const r={a:[x+th/2+gp,y,w-th-gp*2,th],d:[x+th/2+gp,y+h-th,w-th-gp*2,th],g:[x+th/2+gp,y+v,w-th-gp*2,th],
    f:[x,y+th/2+gp,th,v-gp*2],b:[x+w-th,y+th/2+gp,th,v-gp*2],e:[x,y+v+th/2+gp,th,v-gp*2],c:[x+w-th,y+v+th/2+gp,th,v-gp*2]};
  for(const k in r){const lit=SEG[d]?.includes(k);g.save();if(lit&&glow){g.shadowColor=glow;g.shadowBlur=w*.25}g.fillStyle=lit?on:off;g.beginPath();g.roundRect(...r[k],th/2);g.fill();g.restore()}
}
function despertador(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,on=n?n.ink:p.on,off=n?n.off:p.off,glow=n?null:p.glow;
  bgFill(g,W,H,n?n.bg:p.bg);
  const dw=land?Math.min(W*.17,H*.33):W*.19,dh=dw*1.85,gap=dw*.28,col=dw*.45,tw=dw*4+gap*2+col,x=(W-tw)/2,y=(H-dh-dw*.75)/2+(land?0:-H*.02);
  const ds=pad(t.H)+pad(t.M);
  seg7(g,x,y,dw,dh,+ds[0],on,off,glow);seg7(g,x+dw+gap,y,dw,dh,+ds[1],on,off,glow);
  const cx=x+dw*2+gap+col/2,blink=!secs||t.S%2===0;
  for(const k of [.32,.68]){g.save();if(blink&&glow){g.shadowColor=glow;g.shadowBlur=dw*.25}g.fillStyle=blink?on:off;g.beginPath();g.arc(cx,y+dh*k,dw*.09,0,TAU);g.fill();g.restore()}
  const x2=x+dw*2+gap+col;seg7(g,x2,y,dw,dh,+ds[2],on,off,glow);seg7(g,x2+dw+gap,y,dw,dh,+ds[3],on,off,glow);
  g.fillStyle=n?n.dim:p.dim;g.font=`700 ${dw*.22}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
  g.fillText(dateTx(now).toUpperCase(),W/2,y+dh+dw*.55);
}

/* ---------- 9 · cielo: el color del cielo según la hora y el sol en su arco ---------- */
// salida y puesta aproximadas, calculadas en el teléfono (sin ubicación: la península; si el huso no es el de aquí, su meridiano)
function sunTimes(now){
  const doy=Math.floor((now-new Date(now.getFullYear(),0,0))/864e5),off=-now.getTimezoneOffset()/60;
  const madrid=/Madrid|Canary|Ceuta/.test(Intl.DateTimeFormat().resolvedOptions().timeZone||'');
  const lat=madrid?40.4:45,lon=madrid?-3.7:off*15;
  const decl=23.44*Math.sin(TAU*(284+doy)/365)*Math.PI/180,phi=lat*Math.PI/180;
  const ha=Math.acos(Math.max(-1,Math.min(1,-Math.tan(phi)*Math.tan(decl))))*180/Math.PI/15;
  const noon=12+off-lon/15;return {rise:noon-ha,set:noon+ha};
}
const hm=h=>{h=(h+24)%24;return `${Math.floor(h)}:${pad(Math.round(h%1*60)%60)}`};
function mix(a,b,k){const pa=a.match(/\w\w/g).map(x=>parseInt(x,16)),pb=b.match(/\w\w/g).map(x=>parseInt(x,16));return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*k).toString(16).padStart(2,'0')).join('')}
const SKY=[[0,'0b1026','1c2142'],[.2,'1d2b64','f8a170'],[.27,'5b8fd6','ffd8a8'],[.5,'3a7bd5','9cd3ff'],[.73,'4a6fb5','ffb27a'],[.8,'2d1b4e','ff7e5f'],[1,'0b1026','1c2142']];
function cielo(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,{rise,set}=sunTimes(now),hh=t.H+t.m/60;
  // la posición en el día: 0 medianoche, .25 salida, .75 puesta (el día se estira según la estación)
  const f=hh<rise?hh/rise*.25:hh<set?.25+(hh-rise)/(set-rise)*.5:.75+(hh-set)/(24-set)*.25;
  let i=0;while(i<SKY.length-2&&SKY[i+1][0]<=f)i++;const k=(f-SKY[i][0])/(SKY[i+1][0]-SKY[i][0]);
  let top=mix(SKY[i][1],SKY[i+1][1],k),bot=mix(SKY[i][2],SKY[i+1][2],k);
  const adj=c=>{if(n)return c;const v=c.match(/\w\w/g).map(x=>parseInt(x,16)),gr=(v[0]+v[1]+v[2])/3;return '#'+v.map(x=>{let y=gr+(x-gr)*p.sat;y=p.light>0?y+(255-y)*p.light:y*(1+p.light);return Math.max(0,Math.min(255,Math.round(y))).toString(16).padStart(2,'0')}).join('')};
  if(n){bgFill(g,W,H,n.bg)}else{const lg=g.createLinearGradient(0,0,0,H);lg.addColorStop(0,adj(top));lg.addColorStop(1,adj(bot));g.fillStyle=lg;g.fillRect(0,0,W,H)}
  const hy=H*(land?.78:.72),ar=Math.min(W*.42,hy*.75),day=hh>=rise&&hh<=set;
  g.strokeStyle=n?n.dim:'rgba(255,255,255,.25)';g.lineWidth=Math.max(1,W*.002);g.setLineDash([W*.006,W*.01]);g.beginPath();g.arc(W/2,hy,ar,Math.PI,TAU);g.stroke();g.setLineDash([]);
  g.fillStyle=n?n.dim:'rgba(255,255,255,.35)';g.fillRect(W*.04,hy,W*.92,Math.max(1,W*.002));
  const q=day?(hh-rise)/(set-rise):(hh<rise?(hh+24-set):(hh-set))/(24-set+rise),a=Math.PI+q*Math.PI,sx=W/2+Math.cos(a)*ar,sy=hy+Math.sin(a)*ar;
  g.save();if(!n){g.shadowColor=day?'rgba(255,230,150,.9)':'rgba(220,230,255,.7)';g.shadowBlur=ar*.12}
  g.fillStyle=n?n.ink:day?'#fff4c2':'#e9eefc';g.beginPath();g.arc(sx,sy,ar*.06,0,TAU);g.fill();
  if(!day&&!n){g.fillStyle=adj(top);g.beginPath();g.arc(sx+ar*.025,sy-ar*.015,ar*.05,0,TAU);g.fill()}g.restore();
  const ink=n?n.ink:p.ink,sz=land?H*.3:W*.27;
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`200 ${sz}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,W/2,land?H*.34:H*.3);
  g.font=`600 ${sz*.13}px ${FONT}`;g.globalAlpha=.8;g.fillText(dateTx(now),W/2,(land?H*.34:H*.3)+sz*.62);
  g.fillText(`☀ ${hm(rise)}  ·  ☾ ${hm(set)}`,W/2,hy+sz*(land?.2:.22));g.globalAlpha=1;
}

/* ---------- 10 · anillos ---------- */
function anillos(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;bgFill(g,W,H,n?n.bg:p.bg);
  const R=Math.min(W,H)*.42,cx=W/2,cy=H/2-(land?0:H*.04),lw=R*.13;
  const ring=(r,v,c)=>{g.lineWidth=lw;g.lineCap='round';g.strokeStyle=n?n.off:p.off;g.beginPath();g.arc(cx,cy,r,0,TAU);g.stroke();
    g.strokeStyle=c;g.beginPath();g.arc(cx,cy,r,-TAU/4,-TAU/4+Math.max(.002,v)*TAU);g.stroke();g.lineCap='butt'};
  const c=n?[n.ink,n.acc,n.dim]:p.r;
  ring(R,(t.H%12+t.m/60)/12,c[0]);ring(R-lw*1.25,t.m/60,c[1]);if(secs)ring(R-lw*2.5,t.s/60,c[2]);
  g.fillStyle=n?n.ink:p.ink;g.textAlign='center';g.textBaseline='middle';g.font=`700 ${R*.34}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,cx,cy);
  g.fillStyle=n?n.dim:p.dim;g.font=`600 ${R*.1}px ${FONT}`;g.fillText(`${DAYS[now.getDay()].slice(0,3).toUpperCase()} ${now.getDate()}`,cx,cy+R*.28);
}

/* ---------- 11 · matriz de puntos ---------- */
const DOT={0:['01110','10001','10001','10001','10001','10001','01110'],1:['00100','01100','00100','00100','00100','00100','01110'],2:['01110','10001','00001','00010','00100','01000','11111'],
  3:['11111','00010','00100','00010','00001','10001','01110'],4:['00010','00110','01010','10010','11111','00010','00010'],5:['11111','10000','11110','00001','00001','10001','01110'],
  6:['00110','01000','10000','11110','10001','10001','01110'],7:['11111','00001','00010','00100','01000','01000','01000'],8:['01110','10001','10001','01110','10001','10001','01110'],
  9:['01110','10001','10001','01111','00001','00010','01100'],':':['0','0','1','0','1','0','0']};
function matriz(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,on=n?n.ink:p.on,off=n?n.off:p.off;bgFill(g,W,H,n?n.bg:p.bg);
  if(!n){const v=g.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.max(W,H)*.7);v.addColorStop(0,'rgba(255,255,255,.035)');v.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=v;g.fillRect(0,0,W,H)}
  const chars=(pad(t.H)+':'+pad(t.M)).split(''),cols=chars.reduce((a,c)=>a+DOT[c][0].length+1,-1);
  const cell=Math.min(W*.9/cols,H*(land?.85/12:.3/7)),x0=(W-cols*cell)/2,y0=land?(H-cell*11.6)/2:H/2-cell*5.5,r=cell*.36;
  let x=x0;
  for(const ch of chars){const m=DOT[ch],blink=ch!==':'||!secs||t.S%2===0;
    for(let row=0;row<7;row++)for(let c=0;c<m[row].length;c++){const lit=m[row][c]==='1'&&blink;g.save();if(lit&&!n){g.shadowColor=p.glow;g.shadowBlur=cell*.6}
      const X=x+c*cell+cell/2,Y=y0+row*cell+cell/2;g.fillStyle=lit?on:off;g.beginPath();g.arc(X,Y,r,0,TAU);g.fill();
      if(lit&&!n){g.shadowBlur=0;g.fillStyle='rgba(255,255,255,.28)';g.beginPath();g.arc(X-r*.28,Y-r*.28,r*.24,0,TAU);g.fill()}g.restore()}
    x+=(m[0].length+1)*cell}
  // los segundos: una fila de 60 puntos
  if(secs){const sc=Math.min(W*.9/60,cell*.6),sx=(W-sc*60)/2,sy=y0+cell*9;for(let i=0;i<60;i++){g.fillStyle=i<=t.S?on:off;g.beginPath();g.arc(sx+i*sc+sc/2,sy,sc*.3,0,TAU);g.fill()}}
  g.fillStyle=n?n.dim:p.dim;g.font=`700 ${cell*.8}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(dateTx(now).toUpperCase(),W/2,y0+cell*(secs?11:9.5));
}

/* ---------- 12 · tubos luminosos ---------- */
function tubos(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;bgFill(g,W,H,n?n.bg:p.bg);
  const ds=pad(t.H)+pad(t.M),tw=land?Math.min(W*.19,H*.38):W*.2,th=tw*1.7,gap=tw*.12,mid=tw*.35,total=tw*4+gap*2+mid,x0=(W-total)/2,y0=(H-th-tw*.75)/2+(land?0:-H*.02);
  const tube=(x,d)=>{
    g.fillStyle=n?'#0a0000':p.glass;g.beginPath();g.roundRect(x,y0,tw,th,[tw/2,tw/2,tw*.12,tw*.12]);g.fill();
    g.strokeStyle=n?n.off:'rgba(255,255,255,.12)';g.lineWidth=Math.max(1,tw*.012);g.stroke();
    // la rejilla y los otros dígitos, apagados detrás
    g.save();g.beginPath();g.roundRect(x,y0,tw,th,[tw/2,tw/2,tw*.12,tw*.12]);g.clip();
    g.strokeStyle=n?n.off:p.ghost;for(let k=0;k<tw;k+=tw/9){g.beginPath();g.moveTo(x+k,y0);g.lineTo(x+k,y0+th);g.stroke()}
    g.font=`300 ${th*.62}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=Math.max(1,tw*.01);g.strokeStyle=n?n.off:p.ghost;
    for(const o of '1234567890')if(o!==d)g.strokeText(o,x+tw/2,y0+th*.55);
    g.restore();
    g.save();g.font=`300 ${th*.62}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
    if(!n){g.shadowColor=p.glow;g.shadowBlur=tw*.35;g.fillStyle=p.on;g.fillText(d,x+tw/2,y0+th*.55);g.shadowBlur=tw*.08;g.fillStyle=p.core}else g.fillStyle=n.ink;
    g.fillText(d,x+tw/2,y0+th*.55);g.restore();
    g.fillStyle=n?'#120000':'#14100c';g.fillRect(x-tw*.04,y0+th,tw*1.08,tw*.16);
  };
  tube(x0,ds[0]);tube(x0+tw+gap,ds[1]);tube(x0+tw*2+gap+mid,ds[2]);tube(x0+tw*3+gap*2+mid,ds[3]);
  const cx=x0+tw*2+gap+mid/2,blink=!secs||t.S%2===0;
  for(const k of [.38,.66]){g.save();if(blink&&!n){g.shadowColor=p.glow;g.shadowBlur=tw*.2}g.fillStyle=blink?(n?n.ink:p.on):(n?n.off:p.ghost);g.beginPath();g.arc(cx,y0+th*k,tw*.05,0,TAU);g.fill();g.restore()}
  g.fillStyle=n?n.dim:p.dim;g.font=`600 ${tw*.15}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(dateTx(now),W/2,y0+th+tw*.55);
}

/* ---------- 13 · mínima: dos agujas y nada más ---------- */
function minima(g,W,H,now,n){
  const p=P(),t=T(now),R=Math.min(W,H)*.42,cx=W/2,cy=H/2,ink=n?n.ink:p.ink;
  bgFill(g,W,H,n?n.bg:p.bg);
  if(!n){g.save();g.shadowColor='rgba(0,0,0,.18)';g.shadowBlur=R*.08;g.shadowOffsetY=R*.03;g.fillStyle=p.face;g.beginPath();g.arc(cx,cy,R,0,TAU);g.fill();g.restore();
    const fg=g.createLinearGradient(cx,cy-R,cx,cy+R);fg.addColorStop(0,'rgba(255,255,255,.06)');fg.addColorStop(1,'rgba(0,0,0,.06)');g.fillStyle=fg;g.beginPath();g.arc(cx,cy,R,0,TAU);g.fill()}
  g.save();g.translate(cx,cy);
  for(let i=0;i<12;i++){g.save();g.rotate(i*TAU/12);g.fillStyle=n?n.dim:p.dim;g.fillRect(-R*.006,-R*.92,R*.012,R*(i%3?.04:.09));g.restore()}
  g.lineCap='round';g.strokeStyle=ink;
  if(!n){g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=R*.03;g.shadowOffsetX=R*.012;g.shadowOffsetY=R*.02}
  g.save();g.rotate(t.h/12*TAU);g.lineWidth=R*.05;g.beginPath();g.moveTo(0,R*.06);g.lineTo(0,-R*.5);g.stroke();g.restore();
  g.save();g.rotate(t.m/60*TAU);g.lineWidth=R*.03;g.beginPath();g.moveTo(0,R*.08);g.lineTo(0,-R*.82);g.stroke();g.restore();
  if(secs){g.save();g.rotate(t.s/60*TAU);g.fillStyle=n?n.acc:p.acc;g.beginPath();g.arc(0,-R*.92,R*.035,0,TAU);g.fill();g.restore()}
  g.fillStyle=ink;g.beginPath();g.arc(0,0,R*.035,0,TAU);g.fill();g.lineCap='butt';
  g.restore();
}

/* ---------- 14 · vinilo: el disco gira, la etiqueta es la carátula y el brazo avanza con la hora ---------- */
function vinilo(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;bgFill(g,W,H,n?n.bg:p.bg);
  const R=land?H*.4:W*.38,cx=land?W*.34:W*.46,cy=land?H/2:H*.37,rot=(t.s/60+t.M)*TAU;   // una vuelta por minuto
  // la base del tocadiscos
  const bx=cx-R*1.18,by=cy-R*1.18,bw=R*2.75,bh=R*2.36;
  if(!n){g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=R*.12;g.shadowOffsetY=R*.04;const bg=g.createLinearGradient(bx,by,bx,by+bh);bg.addColorStop(0,'#2a2b30');bg.addColorStop(1,'#141518');
    g.fillStyle=bg;g.beginPath();g.roundRect(bx,by,bw,bh,R*.08);g.fill();g.restore();
    g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=R*.008;g.beginPath();g.roundRect(bx+R*.02,by+R*.02,bw-R*.04,bh-R*.04,R*.07);g.stroke()}
  // el plato, con las marcas del estroboscopio
  g.save();g.translate(cx,cy);
  g.fillStyle=n?'#0a0000':'#3a3b40';g.beginPath();g.arc(0,0,R*1.04,0,TAU);g.fill();
  if(!n){g.save();g.rotate(rot);g.fillStyle='rgba(255,255,255,.28)';for(let i=0;i<72;i++){g.rotate(TAU/72);g.fillRect(-R*.006,-R*1.035,R*.012,R*.025)}g.restore()}
  if(!n){g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.05}
  g.fillStyle=n?'#080000':p.rec;g.beginPath();g.arc(0,0,R,0,TAU);g.fill();g.shadowColor='transparent';
  g.strokeStyle=n?n.off:p.groove;g.lineWidth=Math.max(.5,R*.003);for(let r=R*.42;r<R*.97;r+=R*.018){g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()}
  // los surcos entre canciones
  g.strokeStyle=n?n.off:'rgba(0,0,0,.45)';g.lineWidth=R*.012;for(const r of [.58,.72,.86]){g.beginPath();g.arc(0,0,R*r,0,TAU);g.stroke()}
  // los reflejos: dos haces fijos (la luz no gira con el disco)
  if(!n){const sh=g.createConicGradient?g.createConicGradient(-TAU/8,0,0):null;
    if(sh){for(const [a,v] of [[0,0],[.06,.0],[.12,1],[.18,0],[.5,0],[.56,0],[.62,1],[.68,0],[1,0]])sh.addColorStop(a,v?p.shine:'rgba(255,255,255,0)');g.fillStyle=sh;g.beginPath();g.arc(0,0,R,0,TAU);g.arc(0,0,R*.38,0,TAU,true);g.fill()}}
  g.rotate(rot);
  const img=n?null:coverImg(),lr=R*.34;
  g.save();g.beginPath();g.arc(0,0,lr,0,TAU);g.clip();g.fillStyle=n?n.off:p.label;g.fillRect(-lr,-lr,lr*2,lr*2);
  if(img)try{g.drawImage(img,-lr,-lr,lr*2,lr*2)}catch{}
  if(!n){const lg=g.createRadialGradient(0,0,lr*.6,0,0,lr);lg.addColorStop(0,'rgba(0,0,0,0)');lg.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=lg;g.fillRect(-lr,-lr,lr*2,lr*2)}
  g.restore();
  g.fillStyle=n?n.dim:'#c9ccd3';g.beginPath();g.arc(0,0,R*.02,0,TAU);g.fill();
  g.restore();
  // el brazo: base con contrapeso, tubo con codo y cápsula; avanza de fuera hacia dentro a lo largo de la hora
  const px=cx+R*1.22,py=cy-R*.78,ang=.32+t.m/60*.34,arm=n?n.dim:p.arm;
  g.save();g.translate(px,py);
  if(!n){g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.05;g.shadowOffsetY=R*.02}
  g.fillStyle=n?'#120000':'#2c2d32';g.beginPath();g.arc(0,0,R*.14,0,TAU);g.fill();
  g.fillStyle=arm;g.beginPath();g.arc(0,0,R*.075,0,TAU);g.fill();
  g.rotate(ang);g.lineCap='round';
  g.fillStyle=n?n.off:'#55575e';g.beginPath();g.roundRect(-R*.06,-R*.3,R*.12,R*.16,R*.03);g.fill();   // contrapeso
  g.strokeStyle=arm;g.lineWidth=R*.03;g.beginPath();g.moveTo(0,-R*.15);g.lineTo(0,R*.95);g.lineTo(-R*.1,R*1.1);g.stroke();
  g.translate(-R*.1,R*1.1);g.rotate(.45);g.fillStyle=arm;g.beginPath();g.roundRect(-R*.045,0,R*.09,R*.16,R*.015);g.fill();
  g.lineCap='butt';g.restore();
  const np=app.nowPlaying(),ink=n?n.ink:p.ink,dim=n?n.dim:p.dim,tx=land?W*.8:W/2,ty=land?H*.42:Math.min(H*.82,by+bh+H*.1),sz=land?H*.19:W*.2;
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`700 ${sz}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,tx,ty);
  g.fillStyle=dim;g.font=`600 ${sz*.15}px ${FONT}`;
  const fit=(s,mw)=>{while(g.measureText(s).width>mw&&s.length>3)s=s.slice(0,-2)+'…';return s};
  g.fillText(fit(np.title||dateTx(now),land?W*.34:W*.86),tx,ty+sz*.7);if(np.title)g.fillText(fit(np.sub||'',land?W*.34:W*.86),tx,ty+sz*.95);
  return !!secs&&!n;
}

/* ---------- 15 · portada: la carátula a pantalla completa, difuminada, con la hora encima ---------- */
function portada(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,img=n?null:coverImg();
  if(!img||!blurred(g,img,W,H))bgFill(g,W,H,n?n.bg:'#1a1c22');
  if(!n){g.fillStyle=p.veil;g.fillRect(0,0,W,H)}
  const ink=n?n.ink:p.ink,dim=n?n.dim:p.dim,s=land?H*.5:W*.62,ax=land?W*.07:(W-s)/2,ay=land?(H-s)/2:H*.14;
  if(img){g.save();g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=s*.08;g.shadowOffsetY=s*.03;g.beginPath();g.roundRect(ax,ay,s,s,s*.05);g.clip();try{g.drawImage(img,ax,ay,s,s)}catch{}g.restore()}
  const np=app.nowPlaying(),tx=land?ax+s+W*.06:W/2,ty=land?H*.4:ay+s+H*.13,mw=land?W-tx-W*.05:W*.86;
  g.textAlign=land?'left':'center';g.textBaseline='middle';g.fillStyle=ink;g.font=`200 ${land?H*.24:W*.22}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,tx,ty);
  const fit=(str,mw)=>{while(g.measureText(str).width>mw&&str.length>3)str=str.slice(0,-2)+'…';return str};
  const f=land?H*.05:W*.05;g.font=`800 ${f}px ${FONT}`;g.fillText(fit(np.title||dateTx(now),mw),tx,ty+f*2.6);
  g.fillStyle=dim;g.font=`600 ${f*.8}px ${FONT}`;g.fillText(fit(np.title?np.sub||'':'',mw),tx,ty+f*3.8);
}

/* ---------- 16 · póster: la hora en tipografía enorme ---------- */
function poster(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H;bgFill(g,W,H,n?n.bg:p.bg);
  const ink=n?n.ink:p.ink,line=n?n.dim:p.line,hh=pad(t.H),mm=pad(t.M);
  g.textBaseline='alphabetic';g.textAlign='left';
  if(land){const sz=H*.82;g.font=`900 ${sz}px ${FONT}`;const w=g.measureText(hh).width;const x=W*.05,y=H*.82;
    g.fillStyle=ink;g.fillText(hh,x,y);g.lineWidth=sz*.02;g.strokeStyle=line;g.strokeText(mm,x+w+W*.03,y)}
  else{const sz=Math.min(W*.6,H*.36);g.font=`900 ${sz}px ${FONT}`;const x=W*.07;
    g.fillStyle=ink;g.fillText(hh,x,H*.12+sz*.78);g.lineWidth=sz*.02;g.strokeStyle=line;g.strokeText(mm,x,H*.12+sz*1.68)}
  g.save();g.fillStyle=n?n.dim:p.dim;g.font=`800 ${(land?H:W)*.05}px ${FONT}`;g.translate(W*(land?.965:.93),H*(land?.08:.1));g.rotate(TAU/4);g.textAlign='left';
  g.fillText(`${DAYS[now.getDay()].toUpperCase()} ${now.getDate()} ${MONTHS[now.getMonth()].toUpperCase()}`,0,0);g.restore();
  if(secs){g.fillStyle=ink;g.fillRect(W*.07,H*(land?.93:.88),(W*.86)*(t.s/60),Math.max(2,H*.006))}
}

/* ================= esferas de edificios (2.7.7) ================= */
function rng(seed){let s=seed>>>0||1;return ()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),s^=s>>>16)>>>0)/4294967296}
// modo noche de las esferas con fotos de materiales: todo en rojo tenue, como las demás
function nightTint(g,W,H){g.save();g.globalCompositeOperation='multiply';g.fillStyle='#a8261c';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';g.fillStyle='rgba(0,0,0,.45)';g.fillRect(0,0,W,H);g.restore()}
// acero cepillado, generado una vez
const steel=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),r=rng(9);const lg=x.createLinearGradient(0,0,512,512);lg.addColorStop(0,'#b9bec6');lg.addColorStop(.5,'#8d939c');lg.addColorStop(1,'#a8adb5');x.fillStyle=lg;x.fillRect(0,0,512,512);
  for(let i=0;i<1600;i++){const v=r()<.5?255:0;x.strokeStyle=`rgba(${v},${v},${v},${r()*.07})`;const xx=r()*512;x.beginPath();x.moveTo(xx,0);x.lineTo(xx+r()*2-1,512);x.stroke()}return c})();
function metal(g,x,y,w,h,r,tint){g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();g.drawImage(steel,x,y,w,h);if(tint){g.globalCompositeOperation='multiply';g.fillStyle=tint;g.fillRect(x,y,w,h)}g.restore()}

/* ---------- 17 · plano de arquitecto: la rosa de los vientos es el reloj y la hora va en el cajetín ---------- */
function plano(g,W,H,now,n){
  const p=P(),land=W>H,ink=p.ink,thin=p.thin;
  const bg=g.createRadialGradient(W*.4,H*.35,0,W/2,H/2,Math.max(W,H));bg.addColorStop(0,p.bg0);bg.addColorStop(1,p.bg1);g.fillStyle=bg;g.fillRect(0,0,W,H);
  const u=Math.min(W,H)/40;g.lineWidth=1;
  for(let x=0;x<W;x+=u){g.strokeStyle=`rgba(${p.grid},${Math.round(x/u)%5?.1:.17})`;g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  for(let y=0;y<H;y+=u){g.strokeStyle=`rgba(${p.grid},${Math.round(y/u)%5?.1:.17})`;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  const ax=land?W*.05:W*.07,ay=land?H*.1:H*.07,aw=land?W*.58:W*.86,ah=land?H*.8:H*.56,Pt=(fx,fy)=>[ax+fx*aw,ay+fy*ah];
  const W1=Math.max(3,u*.55),W2=Math.max(1.5,u*.25);
  const wall=(pts,w)=>{g.strokeStyle=ink;g.lineWidth=w;g.lineCap='square';g.beginPath();pts.forEach(([fx,fy],k)=>{const [x,y]=Pt(fx,fy);k?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()};
  wall([[0,0],[1,0],[1,1],[0,1],[0,0]],W1);
  wall([[.42,0],[.42,.36]],W2);wall([[.42,.52],[.42,1]],W2);wall([[0,.55],[.3,.55]],W2);wall([[.42,.62],[.7,.62]],W2);wall([[.7,.62],[.7,1]],W2);wall([[.62,0],[.62,.42]],W2);wall([[.62,.42],[1,.42]],W2);
  const door=(fx,fy,r,a0,a1)=>{const [x,y]=Pt(fx,fy),Rr=r*aw;g.strokeStyle=thin;g.lineWidth=1;g.setLineDash([3,3]);g.beginPath();g.arc(x,y,Rr,a0,a1);g.stroke();g.setLineDash([]);g.strokeStyle=ink;g.lineWidth=1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a1)*Rr,y+Math.sin(a1)*Rr);g.stroke()};
  door(.42,.36,.07,Math.PI/2,Math.PI);door(.3,.55,.06,0,Math.PI/2);door(.62,.42,.06,Math.PI,Math.PI*1.5);door(.7,.62,.06,Math.PI/2,Math.PI);
  const win=(fx0,fy0,fx1,fy1)=>{const [x0,y0]=Pt(fx0,fy0),[x1,y1]=Pt(fx1,fy1);g.strokeStyle=p.gap;g.lineWidth=W1+1;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
    g.strokeStyle=ink;g.lineWidth=1;const dx=y0===y1?0:W1/2,dy=y0===y1?W1/2:0;for(const k of [-1,0,1]){g.beginPath();g.moveTo(x0+dx*k,y0+dy*k);g.lineTo(x1+dx*k,y1+dy*k);g.stroke()}};
  win(.1,0,.3,0);win(.7,0,.9,0);win(1,.6,1,.85);win(.12,1,.32,1);win(0,.2,0,.4);
  g.strokeStyle=thin;g.lineWidth=1;const box=(fx,fy,fw,fh)=>{const [x,y]=Pt(fx,fy);g.strokeRect(x,y,fw*aw,fh*ah)};
  box(.05,.62,.22,.1);box(.48,.7,.16,.18);box(.75,.7,.2,.24);box(.66,.05,.12,.3);box(.82,.05,.13,.3);box(.05,.05,.32,.08);box(.45,.05,.13,.1);
  const circ=(fx,fy,r)=>{const [x,y]=Pt(fx,fy);g.beginPath();g.arc(x,y,r*aw,0,TAU);g.stroke()};circ(.56,.79,.035);circ(.51,.1,.025);
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
  const lab=(t,a,fx,fy)=>{const [x,y]=Pt(fx,fy);g.font=`700 ${u*.9}px ${FONT}`;g.fillStyle=ink;g.fillText(t,x,y);g.font=`500 ${u*.7}px ${FONT}`;g.fillStyle=thin;g.fillText(a,x,y+u*1.1)};
  lab('SALÓN','24,6 m²',.2,.4);lab('COCINA','9,8 m²',.52,.24);lab('DORM. 1','12,4 m²',.8,.26);lab('BAÑO','4,6 m²',.56,.52);lab('DORM. 2','10,2 m²',.84,.56);lab('ESTUDIO','8,1 m²',.16,.84);
  const cota=(fx0,fy0,fx1,fy1,t,off)=>{let [x0,y0]=Pt(fx0,fy0),[x1,y1]=Pt(fx1,fy1);const h=y0===y1;if(h){y0+=off;y1+=off}else{x0+=off;x1+=off}
    g.strokeStyle=thin;g.lineWidth=1;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();for(const [x,y] of [[x0,y0],[x1,y1]]){g.beginPath();g.moveTo(x-4,y+4);g.lineTo(x+4,y-4);g.stroke()}
    g.save();g.translate((x0+x1)/2,(y0+y1)/2);if(!h)g.rotate(-TAU/4);g.fillStyle=ink;g.font=`600 ${u*.75}px ${FONT}`;g.fillText(t,0,-u*.6);g.restore()};
  cota(0,0,1,0,'11,40',-u*1.4);cota(1,0,1,1,'8,60',u*1.4);
  // la rosa de los vientos del salón: la flecha del norte es el minutero
  const [cx,cy]=Pt(.2,.32),Rr=Math.min(aw,ah)*.11,ox=cx,oy=cy-Rr*1.5;
  g.strokeStyle=ink;g.lineWidth=1.5;g.beginPath();g.arc(ox,oy,Rr,0,TAU);g.stroke();g.lineWidth=1;g.beginPath();g.arc(ox,oy,Rr*.82,0,TAU);g.stroke();
  for(let i=0;i<60;i++){const a=i/60*TAU,r1=Rr*(i%5?.9:.82);g.beginPath();g.moveTo(ox+Math.sin(a)*r1,oy-Math.cos(a)*r1);g.lineTo(ox+Math.sin(a)*Rr,oy-Math.cos(a)*Rr);g.stroke()}
  const arrow=(a,len,w,fill)=>{g.save();g.translate(ox,oy);g.rotate(a);g.beginPath();g.moveTo(0,-len);g.lineTo(w,0);g.lineTo(0,len*.18);g.lineTo(-w,0);g.closePath();if(fill){g.fillStyle=ink;g.fill()}g.strokeStyle=ink;g.lineWidth=1.2;g.stroke();g.restore()};
  const t=T(now);arrow(t.h/12*TAU,Rr*.55,Rr*.12,false);arrow(t.m/60*TAU,Rr*.92,Rr*.1,true);
  g.save();g.translate(ox,oy);g.rotate(t.m/60*TAU);g.fillStyle=ink;g.font=`800 ${Rr*.22}px ${FONT}`;g.fillText('N',0,-Rr*1.18);g.restore();
  // el cajetín
  const cw=land?W*.28:W*.86,ch=land?H*.8:H*.27,cx0=land?W*.68:W*.07,cy0=land?H*.1:H*.69;
  g.strokeStyle=ink;g.lineWidth=2;g.strokeRect(cx0,cy0,cw,ch);g.lineWidth=1;
  const rows=land?[.12,.6,.72,.84]:[.16,.62,.81];rows.forEach(r=>{g.beginPath();g.moveTo(cx0,cy0+ch*r);g.lineTo(cx0+cw,cy0+ch*r);g.stroke()});
  g.beginPath();g.moveTo(cx0+cw/2,cy0+ch*rows[rows.length-2]);g.lineTo(cx0+cw/2,cy0+ch);g.stroke();
  g.textAlign='left';g.textBaseline='top';g.fillStyle=thin;g.font=`700 ${u*.7}px ${FONT}`;g.fillText('PROYECTO',cx0+u*.6,cy0+u*.5);g.fillText('HORA',cx0+u*.6,cy0+ch*rows[0]+u*.5);
  g.fillStyle=ink;g.font=`800 ${u*1.05}px ${FONT}`;g.fillText('ONDA · VIVIENDA TIPO',cx0+u*.6,cy0+u*1.5);
  g.textBaseline='middle';g.textAlign='center';g.font=`300 ${Math.min(cw*.32,(ch*(rows[1]-rows[0]))*.7)}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,cx0+cw/2,cy0+ch*(rows[0]+rows[1])/2+u*.4);
  g.textBaseline='top';g.textAlign='left';
  const dd=`${pad(now.getDate())}/${pad(now.getMonth()+1)}/${now.getFullYear()}`;
  const cells=land?[['FECHA',dd,rows[1],0],['DÍA',DAYS[now.getDay()].toUpperCase(),rows[2],0],['ESCALA','1:50',rows[3],0],['PLANO Nº',pad(t.H),rows[3],1]]
                  :[['FECHA',dd,rows[1],0],['DÍA',DAYS[now.getDay()].toUpperCase(),rows[1],1],['ESCALA','1:50',rows[2],0],['PLANO Nº',pad(t.H),rows[2],1]];
  for(const [k,v,r,c] of cells){const x=cx0+(c?cw/2:0)+u*.6,y=cy0+ch*r+u*.4;g.fillStyle=thin;g.font=`700 ${u*.6}px ${FONT}`;g.fillText(k,x,y);g.fillStyle=ink;g.font=`800 ${u*.9}px ${FONT}`;g.fillText(v,x,y+u*.85)}
  if(n)nightTint(g,W,H);
}

/* ---------- 18 · ascensor: la hora en el visor, la planta de la hora encendida y los minutos en braille ---------- */
const BR={'#':[3,4,5,6],1:[1],2:[1,2],3:[1,4],4:[1,4,5],5:[1,5],6:[1,2,4],7:[1,2,4,5],8:[1,2,5],9:[2,4],0:[2,4,5]};   // signo de número y las cifras (letras a-j)
const BRP={1:[0,0],2:[0,1],3:[0,2],4:[1,0],5:[1,1],6:[1,2]};
function brailleCell(g,x,y,d,on,r){
  for(const k of [1,2,3,4,5,6]){const [c,rw]=BRP[k],cx=x+c*d,cy=y+rw*d;
    if(on.includes(k)){g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=r*.9;g.shadowOffsetX=r*.35;g.shadowOffsetY=r*.45;const gg=g.createRadialGradient(cx-r*.35,cy-r*.4,r*.1,cx,cy,r);gg.addColorStop(0,'#ffffff');gg.addColorStop(.45,'#cfd3d9');gg.addColorStop(1,'#7c828b');g.fillStyle=gg;g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();g.restore()}
    else{g.fillStyle='rgba(0,0,0,.06)';g.beginPath();g.arc(cx,cy,r*.35,0,TAU);g.fill()}}
}
function ascensor(g,W,H,now,n){
  const p=P(),land=W>H,s=now.getSeconds(),mm=pad(now.getMinutes());
  g.fillStyle=p.bg;g.fillRect(0,0,W,H);
  const px=W*.025,py=H*.02,pw=W*.95,ph=H*.96,S=Math.min(pw,ph);
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=18;g.fillStyle='#6d737c';g.beginPath();g.roundRect(px,py,pw,ph,S*.04);g.fill();g.restore();
  metal(g,px+3,py+3,pw-6,ph-6,S*.035,p.tint);
  g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1;g.beginPath();g.roundRect(px+3,py+3,pw-6,ph-6,S*.035);g.stroke();
  for(const [sx,sy] of [[px+S*.05,py+S*.05],[px+pw-S*.05,py+S*.05],[px+S*.05,py+ph-S*.05],[px+pw-S*.05,py+ph-S*.05]]){const sg=g.createRadialGradient(sx-2,sy-2,1,sx,sy,S*.02);sg.addColorStop(0,'#eee');sg.addColorStop(1,'#555');g.fillStyle=sg;g.beginPath();g.arc(sx,sy,S*.017,0,TAU);g.fill();g.strokeStyle='#333';g.beginPath();g.moveTo(sx-S*.01,sy);g.lineTo(sx+S*.01,sy);g.stroke()}
  // visor
  const vx=land?px+pw*.04:px+pw*.08,vy=land?py+ph*.1:py+ph*.05,vw=land?pw*.36:pw*.84,vh=land?ph*.5:ph*.13;
  g.fillStyle='#050505';g.beginPath();g.roundRect(vx,vy,vw,vh,vh*.1);g.fill();g.strokeStyle='#2b2e33';g.lineWidth=3;g.stroke();
  const on='#ff4a2e',off='rgba(255,74,46,.07)',glow='rgba(255,74,46,.7)',dw=Math.min(vw*.88/6.3,vh*.66*.55),dh=dw/.55,ds=pad(now.getHours())+mm,ax=vx+(vw-dw*6.2)/2,ay=vy+(vh-dh)/2;
  // la flecha de subida, que se enciende y se apaga con los segundos
  const yy=ay+dh*.18;g.save();g.globalAlpha=s%2?.45:1;g.fillStyle=on;g.shadowColor=glow;g.shadowBlur=dw*.3;
  g.beginPath();g.moveTo(ax+dw*.35,yy);g.lineTo(ax+dw*.7,yy+dh*.35);g.lineTo(ax+dw*.48,yy+dh*.35);g.lineTo(ax+dw*.48,yy+dh*.7);g.lineTo(ax+dw*.22,yy+dh*.7);g.lineTo(ax+dw*.22,yy+dh*.35);g.lineTo(ax,yy+dh*.35);g.closePath();g.fill();g.restore();
  let x=ax+dw*1.05;for(let k=0;k<4;k++){seg7(g,x,ay,dw,dh,+ds[k],on,off,glow);x+=dw*1.22;if(k===1){g.fillStyle=secs&&s%2?off:on;for(const f of [.32,.68]){g.beginPath();g.arc(x+dw*.06,ay+dh*f,dw*.08,0,TAU);g.fill()}x+=dw*.3}}
  // botonera: se enciende la planta de la hora (1 a 12)
  const cur=now.getHours()%12||12,bx0=land?px+pw*.43:px+pw*.08,by0=land?py+ph*.08:vy+vh+ph*.04,bw0=land?pw*.36:pw*.56,bh0=land?ph*.84:ph*.73,cols=land?4:2,rows=land?3:6,br=Math.min(bw0/cols,bh0/rows)*.36;
  for(let i=0;i<12;i++){const c=i%cols,r=rows-1-Math.floor(i/cols),cx=bx0+bw0*(c+.5)/cols,cy=by0+bh0*(r+.5)/rows,num=i+1,lit=num===cur;
    g.save();g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=br*.35;g.shadowOffsetY=br*.12;const ring=g.createLinearGradient(cx,cy-br*1.15,cx,cy+br*1.15);ring.addColorStop(0,'#f4f5f7');ring.addColorStop(1,'#6a7078');g.fillStyle=ring;g.beginPath();g.arc(cx,cy,br*1.12,0,TAU);g.fill();g.restore();
    const bg=g.createRadialGradient(cx-br*.3,cy-br*.35,br*.1,cx,cy,br);bg.addColorStop(0,'#fbfbfc');bg.addColorStop(1,'#9aa0a8');g.fillStyle=bg;g.beginPath();g.arc(cx,cy,br,0,TAU);g.fill();
    if(lit){g.save();g.shadowColor='#ffb340';g.shadowBlur=br*1.1;g.strokeStyle='#ffb340';g.lineWidth=br*.14;g.beginPath();g.arc(cx,cy,br*.9,0,TAU);g.stroke();g.restore()}
    else{g.strokeStyle='rgba(60,64,70,.45)';g.lineWidth=br*.08;g.beginPath();g.arc(cx,cy,br*.9,0,TAU);g.stroke()}
    g.font=`800 ${br*.8}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(255,255,255,.8)';g.fillText(String(num),cx+1,cy+2);g.fillStyle='#2a2d33';g.fillText(String(num),cx,cy+br*.03)}
  // la placa braille con los minutos
  const plx=land?px+pw*.81:px+pw*.69,ply=land?py+ph*.1:by0+bh0*.02,plw=land?pw*.15:pw*.24,plh=land?ph*.8:bh0*.96;
  g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=10;g.shadowOffsetY=3;const pl=g.createLinearGradient(plx,ply,plx+plw,ply+plh);pl.addColorStop(0,p.plate[0]);pl.addColorStop(1,p.plate[1]);g.fillStyle=pl;g.beginPath();g.roundRect(plx,ply,plw,plh,plw*.12);g.fill();g.restore();
  g.strokeStyle='rgba(255,255,255,.45)';g.lineWidth=1;g.beginPath();g.roundRect(plx+2,ply+2,plw-4,plh-4,plw*.1);g.stroke();
  const dd=Math.min(plw*.34,plh*.075),rr=dd*.36,cellH=dd*3.3,startY=ply+(plh-(cellH*2+dd*2))/2-plh*.03;
  ['#',mm[0],mm[1]].forEach((ch,k)=>brailleCell(g,plx+plw/2-dd/2,startY+k*cellH,dd,BR[ch],rr));
  g.fillStyle=p.engr;g.font=`800 ${plw*.16}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('MIN',plx+plw/2,ply+plh*.05);
  g.font=`800 ${plw*.3}px ${FONT}`;g.fillStyle='rgba(255,255,255,.55)';g.fillText(mm,plx+plw/2+1,ply+plh*.9+1);g.fillStyle=p.engr;g.fillText(mm,plx+plw/2,ply+plh*.9);
  g.font=`700 ${S*.026}px ${FONT}`;
  if(land){g.fillText('ONDA · 8 PERSONAS · 630 kg',vx+vw/2,vy+vh+ph*.1);g.fillText(dateTx(now).toUpperCase(),vx+vw/2,vy+vh+ph*.17)}
  else g.fillText(`ONDA · 8 PERSONAS · 630 kg · ${dateTx(now).toUpperCase()}`,px+pw/2,py+ph*.965);
  if(n)nightTint(g,W,H);
}

/* ---------- 19 · portero automático: 12 plantas; llama a la planta de la hora, puerta A la primera media hora y B la segunda ---------- */
function portero(g,W,H,now,n){
  const p=P(),land=W>H,h12=now.getHours()%12||12,m=now.getMinutes(),L='AB',cur=m<30?0:1,doors=2;
  const wall=g.createLinearGradient(0,0,W,H);wall.addColorStop(0,p.wall[0]);wall.addColorStop(1,p.wall[1]);g.fillStyle=wall;g.fillRect(0,0,W,H);
  const px=W*.025,py=H*.02,pw=W*.95,ph=H*.96,S=Math.min(pw,ph);
  g.save();g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=20;g.shadowOffsetY=8;const al=g.createLinearGradient(px,0,px+pw,0);al.addColorStop(0,p.al[0]);al.addColorStop(.5,p.al[1]);al.addColorStop(1,p.al[2]);g.fillStyle=al;g.beginPath();g.roundRect(px,py,pw,ph,S*.04);g.fill();g.restore();
  g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=1;g.beginPath();g.roundRect(px+3,py+3,pw-6,ph-6,S*.035);g.stroke();
  const hx=px+pw*.03,hy=py+ph*.025,hw=land?pw*.36:pw*.9,hh=land?ph*.95:ph*.22;
  const cx=hx+hw/2,cy=hy+(land?hh*.08:hh*.14),cr=S*(land?.04:.045);g.fillStyle='#1b1d21';g.beginPath();g.arc(cx,cy,cr,0,TAU);g.fill();const lens=g.createRadialGradient(cx-cr*.2,cy-cr*.2,cr*.05,cx,cy,cr*.6);lens.addColorStop(0,'#5c7bd6');lens.addColorStop(.5,'#0d1330');lens.addColorStop(1,'#000');g.fillStyle=lens;g.beginPath();g.arc(cx,cy,cr*.6,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.arc(cx-cr*.22,cy-cr*.22,cr*.1,0,TAU);g.fill();
  g.fillStyle=p.grille;for(let k=0;k<5;k++){g.beginPath();g.roundRect(hx+hw*.2,cy+cr*1.6+k*S*.018,hw*.6,S*.008,S*.004);g.fill()}
  const sy=cy+cr*1.6+S*(land?.1:.11),sx=hx+hw*.02,sw=hw*.96,sh=land?hy+hh-(cy+cr*1.6+S*.1)-S*.03:hh*.42;
  g.fillStyle='#0d1a14';g.beginPath();g.roundRect(sx,sy,sw,sh,sh*.08);g.fill();const scr=g.createLinearGradient(0,sy,0,sy+sh);scr.addColorStop(0,'#bfe8c9');scr.addColorStop(1,'#8fd0a5');g.fillStyle=scr;g.beginPath();g.roundRect(sx+4,sy+4,sw-8,sh-8,sh*.06);g.fill();
  g.fillStyle='#10301d';g.textAlign='center';g.textBaseline='middle';g.font=`800 ${Math.min(sh*(land?.42:.5),sw*.3)}px ${FONT}`;g.fillText(`${now.getHours()}:${pad(m)}`,sx+sw/2,sy+sh*.36);
  const fitF=(t,max,mw)=>{let f=max;g.font=`700 ${f}px ${FONT}`;while(g.measureText(t).width>mw&&f>6){f-=.5;g.font=`700 ${f}px ${FONT}`}};
  const l1=dateTx(now).toUpperCase(),l2=`LLAMANDO AL ${h12}-${L[cur]}`;fitF(l1,sh*.12,sw*.88);g.fillText(l1,sx+sw/2,sy+sh*.72);fitF(l2,sh*.12,sw*.88);g.fillText(l2,sx+sw/2,sy+sh*.86);
  const tx=land?px+pw*.41:px+pw*.04,ty=land?py+ph*.04:hy+hh+ph*.015,tw=land?pw*.56:pw*.92,th=land?ph*.92:py+ph*.955-ty;
  const blocks=land?2:1,perCol=12/blocks,colW=tw/blocks,rowH=th/perCol;
  for(let f=1;f<=12;f++){const b=land?(f>6?1:0):0,rIdx=perCol-1-((f-1)%perCol),x0=tx+b*colW,y0=ty+rIdx*rowH;
    g.fillStyle=f===h12?'rgba(29,91,216,.12)':'rgba(0,0,0,.06)';g.beginPath();g.roundRect(x0+colW*.01,y0+rowH*.08,colW*.98,rowH*.84,rowH*.12);g.fill();
    const cw2=(colW*.96)/doors;
    for(let d=0;d<doors;d++){const bx=x0+colW*.02+d*cw2,lit=f===h12&&d===cur,br=Math.min(rowH*.27,cw2*.17),bcx=bx+br*1.25,bcy=y0+rowH/2,tagX=bcx+br*1.35,tagW=cw2-br*3.2,txt=`${f}-${L[d]}`;
      g.fillStyle='#f7f4ec';g.beginPath();g.roundRect(tagX,y0+rowH*.22,tagW,rowH*.56,rowH*.06);g.fill();g.strokeStyle='rgba(0,0,0,.12)';g.lineWidth=1;g.stroke();
      let fs=rowH*.34;g.font=`700 ${fs}px ${FONT}`;while(g.measureText(txt).width>tagW*.86&&fs>6){fs-=.5;g.font=`700 ${fs}px ${FONT}`}
      g.fillStyle=lit?'#1d5bd8':'#3a3530';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,tagX+tagW/2,bcy+1);
      g.save();if(lit){g.shadowColor='rgba(90,170,255,.95)';g.shadowBlur=br*1.6}const bg=g.createRadialGradient(bcx-br*.3,bcy-br*.3,1,bcx,bcy,br);bg.addColorStop(0,lit?'#d9ecff':'#fafafa');bg.addColorStop(1,lit?'#4b93ff':'#9aa0a8');g.fillStyle=bg;g.beginPath();g.arc(bcx,bcy,br,0,TAU);g.fill();g.restore()}
  }
  if(n)nightTint(g,W,H);
}

/* ---------- 20 · vista aérea: los tejados forman la hora; coches, semáforos, colas y peatones ---------- */
const city={key:'',lanes:[],peds:[],last:0};
const phase=(i,j,t)=>((t/7000+(i*.13+j*.07))%1)<.5?'h':'v';   // ola verde
function aereo(g,W,H,now,n){
  const p=P(),land=W>H,hh=pad(now.getHours()),mm=pad(now.getMinutes()),t=performance.now();
  let cols,rows;const lit=new Set(),put=(d,c0,r0)=>DOT[d].forEach((row,r)=>[...row].forEach((v,c)=>{if(v==='1')lit.add((r0+r)+':'+(c0+c))}));
  if(land){cols=24;rows=7;[hh[0],hh[1],mm[0],mm[1]].forEach((d,k)=>put(d,k*6+(k>1?1:0)-0,0))}else{cols=11;rows=15;put(hh[0],0,0);put(hh[1],6,0);put(mm[0],0,8);put(mm[1],6,8)}
  const SR=.62,cell=Math.min(W*.96/(cols+(cols+1)*SR),H*.9/(rows+(rows+1)*SR)),st=cell*SR,ox=(W-(cols*cell+(cols+1)*st))/2,oy=(H-(rows*cell+(rows+1)*st))/2;
  const key=[Math.round(W),Math.round(H),cols].join('x');
  if(city.key!==key){city.key=key;city.lanes=[];const r=rng(4);
    for(let j=0;j<=rows;j++)for(const dir of [1,-1]){if(r()<.35)continue;const cars=[];for(let k=0;k<2+r()*4;k++)cars.push({p:r()*W,v:0,c:r()});city.lanes.push({ax:'h',idx:j,dir,cars,len:W})}
    for(let i=0;i<=cols;i++)for(const dir of [1,-1]){if(r()<.55)continue;const cars=[];for(let k=0;k<2+r()*3;k++)cars.push({p:r()*H,v:0,c:r()});city.lanes.push({ax:'v',idx:i,dir,cars,len:H})}
    city.peds=[];city.last=t}
  const dt=Math.min(.1,(t-city.last)/1000);city.last=t;
  const sx=i=>ox+i*(cell+st)+st/2,sy=j=>oy+j*(cell+st)+st/2;
  g.fillStyle=p.road;g.fillRect(0,0,W,H);
  const r=rng(12);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const x=ox+st+i*(cell+st),y=oy+st+j*(cell+st),on=lit.has(j+':'+i),v=r();
    g.fillStyle=p.walk;g.beginPath();g.roundRect(x-st*.1,y-st*.1,cell+st*.2,cell+st*.2,st*.18);g.fill();
    if(on){const tg=g.createLinearGradient(x,y,x+cell,y+cell);tg.addColorStop(0,p.roof[0]);tg.addColorStop(1,p.roof[1]);g.save();g.shadowColor=p.roof[0];g.shadowBlur=cell*.35;g.fillStyle=tg;g.fillRect(x,y,cell,cell);g.restore();
      g.strokeStyle='rgba(60,20,10,.3)';g.lineWidth=1;for(let k=1;k<6;k++){g.beginPath();g.moveTo(x,y+cell*k/6);g.lineTo(x+cell,y+cell*k/6);g.stroke()}
      g.strokeStyle='rgba(255,240,220,.5)';g.lineWidth=Math.max(1,cell*.04);g.beginPath();g.moveTo(x,y+cell/2);g.lineTo(x+cell,y+cell/2);g.stroke();g.fillStyle='rgba(0,0,0,.16)';g.fillRect(x+cell*.5,y,cell*.5,cell)}
    else if(v<.05){g.fillStyle=p.park;g.fillRect(x,y,cell,cell);g.fillStyle='rgba(0,0,0,.18)';for(let k=0;k<4;k++){g.beginPath();g.arc(x+cell*(.25+r()*.5),y+cell*(.25+r()*.5),cell*.12,0,TAU);g.fill()}}
    else{const gg=g.createLinearGradient(x,y,x+cell,y+cell);gg.addColorStop(0,p.flat[0]);gg.addColorStop(1,p.flat[1]);g.fillStyle=gg;g.fillRect(x,y,cell,cell);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x+cell*.32,y+cell*.32,cell*.36,cell*.36)}}
  g.strokeStyle='rgba(255,255,255,.16)';g.lineWidth=Math.max(1,st*.035);g.setLineDash([st*.35,st*.35]);
  for(let j=0;j<=rows;j++){g.beginPath();g.moveTo(0,sy(j));g.lineTo(W,sy(j));g.stroke()}for(let i=0;i<=cols;i++){g.beginPath();g.moveTo(sx(i),0);g.lineTo(sx(i),H);g.stroke()}g.setLineDash([]);
  // coches: avanzan, frenan en rojo y hacen cola
  const nextCross=(lane,pp)=>{const nn=lane.ax==='h'?cols:rows,pos=k=>lane.ax==='h'?sx(k):sy(k);let best=null;for(let k=0;k<=nn;k++){const d=(pos(k)-pp)*lane.dir;if(d>st*.55&&(best==null||d<best.d))best={d,k}}return best};
  for(const lane of city.lanes){lane.cars.sort((a,b)=>(a.p-b.p)*lane.dir);
    for(let k=lane.cars.length-1;k>=0;k--){const c=lane.cars[k],ahead=lane.cars[k+1];let vmax=st*3;
      const s2=nextCross(lane,c.p);if(s2){const ph=lane.ax==='h'?phase(s2.k,lane.idx,t):phase(lane.idx,s2.k,t);if(ph!==lane.ax&&s2.d<st*2)vmax=Math.min(vmax,Math.max(0,s2.d-st*.85)*3)}
      if(ahead){const gap=(ahead.p-c.p)*lane.dir;vmax=Math.min(vmax,Math.max(0,gap-st*.8)*3)}
      c.v+=(vmax-c.v)*Math.min(1,dt*3);c.p+=c.v*lane.dir*dt;if(lane.dir>0&&c.p>lane.len+st)c.p-=lane.len+st*2;if(lane.dir<0&&c.p<-st)c.p+=lane.len+st*2}}
  for(const lane of city.lanes){const off=st*.22*lane.dir;
    for(const c of lane.cars){const x=lane.ax==='h'?c.p:sx(lane.idx)+off,y=lane.ax==='h'?sy(lane.idx)+off:c.p,lw=st*.6,ww=st*.32;
      g.save();g.translate(x,y);if(lane.ax==='v')g.rotate(TAU/4);if(lane.dir<0)g.rotate(Math.PI);
      const col=c.c<.3?'#e8e8ea':c.c<.5?'#1f2a44':c.c<.65?'#c8312b':c.c<.8?'#3a3d43':c.c<.9?'#2f6fbf':'#f0c33c';
      g.fillStyle='rgba(0,0,0,.35)';g.fillRect(-lw/2+1,-ww/2+1,lw,ww);g.fillStyle=col;g.beginPath();g.roundRect(-lw/2,-ww/2,lw,ww,ww*.3);g.fill();
      g.fillStyle='rgba(20,30,45,.85)';g.fillRect(lw*.05,-ww*.36,lw*.18,ww*.72);g.fillRect(-lw*.32,-ww*.36,lw*.14,ww*.72);
      if(c.v<st*.3){g.fillStyle='#ff3b2f';g.fillRect(-lw/2,-ww*.42,lw*.06,ww*.22);g.fillRect(-lw/2,ww*.2,lw*.06,ww*.22)}
      g.restore()}}
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){if((i+j)%2)continue;const ph=phase(i,j,t),x=sx(i),y=sy(j),r0=Math.max(1.4,st*.09);
    g.fillStyle=ph==='h'?'#3dff7a':'#ff3b2f';g.beginPath();g.arc(x-st*.55,y-st*.55,r0,0,TAU);g.fill();g.fillStyle=ph==='v'?'#3dff7a':'#ff3b2f';g.beginPath();g.arc(x+st*.55,y+st*.55,r0,0,TAU);g.fill()}
  if(city.peds.length<20&&Math.random()<dt*5){const i=Math.floor(Math.random()*(cols+1)),j=Math.floor(Math.random()*(rows+1));city.peds.push({i,j,ax:Math.random()<.5?'h':'v',f:0,c:Math.random()})}
  city.peds=city.peds.filter(q=>q.f<=1);
  for(const q of city.peds){const ph=phase(q.i,q.j,t),can=ph!==(q.ax==='h'?'v':'h');if(can||q.f>0)q.f+=dt*.35;
    const x=sx(q.i),y=sy(q.j),pr=Math.max(1.4,st*.1),qx=q.ax==='h'?x-st*.5+q.f*st:x+st*.68,qy=q.ax==='h'?y-st*.68:y-st*.5+q.f*st;
    g.fillStyle=q.c<.5?'#ffd28a':'#9fd0ff';g.beginPath();g.arc(qx,qy,pr,0,TAU);g.fill()}
  if(n)nightTint(g,W,H);
  return true;
}

// esferas que ya muestran lo que suena, o que ocupan la pantalla entera: sin la tarjeta de abajo
const OWN_NP=['modular','vinilo','portada','plano','ascensor','portero','aereo'];
const npOn=()=>!!app.nowPlaying().title&&!OWN_NP.includes(face);
const FACES=[['clasica','Analógica',clasica],['crono','Cronógrafo',crono],['modular','Modular',modular],['numeros','Números',numeros],['paletas','Paletas',paletas],['palabras','Palabras',palabras],
  ['dial','Dial de radio',dial],['despertador','Despertador',despertador],['cielo','Cielo',cielo],['anillos','Anillos',anillos],['matriz','Matriz LED',matriz],
  ['tubos','Tubos',tubos],['minima','Mínima',minima],['vinilo','Vinilo',vinilo],['portada','Portada',portada],['poster','Póster',poster],
  ['plano','Plano',plano],['ascensor','Ascensor',ascensor],['portero','Portero',portero],['aereo','Vista aérea',aereo]];

/* ---------- pantalla ---------- */
function build(){
  root=document.createElement('div');root.id='reloj';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Reloj de mesilla');
  root.innerHTML=`<canvas aria-hidden="true"></canvas><p class="rjSr" aria-live="polite"></p>
  <div class="rjNp" hidden><span class="rjGlow" aria-hidden="true"></span><img alt=""><div><b class="rjT"></b><span class="rjS"></span></div><i class="rjEq" aria-hidden="true"><b></b><b></b><b></b><b></b></i></div>
  <div class="rjUi">
    <div class="rjTop"><button class="rjX" aria-label="Volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg><span>Volver</span></button>
      <div class="rjNight" role="radiogroup" aria-label="Modo noche">${[['auto','Auto'],['on','Noche'],['off','Día']].map(([v,l])=>`<button role="radio" data-n="${v}">${l}</button>`).join('')}</div></div>
    <div class="rjBottom">
      <button class="rjPick" aria-haspopup="dialog" aria-expanded="false"><span>Esfera</span><b></b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg></button>
      <div class="rjColors"></div>
      <div class="rjBar"><span class="rjNow"></span><button class="rjSleep" aria-label="Temporizador de apagado">⏾ <b></b></button><button class="rjPlay" aria-label="Reproducir o pausar"></button></div>
    </div>
  </div>
  <div class="rjSheet" hidden role="dialog" aria-label="Elegir esfera"><div class="rjSheetHead"><b>Esfera</b><button class="rjSheetX">Cerrar</button></div>
    <div class="rjGrid">${FACES.map(([id,l])=>`<button data-f="${id}" aria-label="${l}"><canvas aria-hidden="true"></canvas><span>${l}</span></button>`).join('')}</div></div>`;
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
  // el desplegable de esferas: una miniatura de cada una, dibujada con la hora de ahora y el color elegido para ella
  const sheet=root.querySelector('.rjSheet'),pick=root.querySelector('.rjPick');
  const closeSheet=()=>{sheet.hidden=true;pick.setAttribute('aria-expanded','false');show()};
  pick.onclick=()=>{sheet.hidden=false;pick.setAttribute('aria-expanded','true');clearTimeout(hideT);thumbs();sheet.querySelector('[data-f].on')?.scrollIntoView({block:'nearest'})};
  root.querySelector('.rjSheetX').onclick=closeSheet;
  sheet.addEventListener('pointerdown',e=>e.stopPropagation());
  sheet.addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;face=b.dataset.f;color=+(app.opt('rjColor_'+face)||0);app.setOpt('rjFace',face);closeSheet();paintUi();acc=1});
  root.querySelector('.rjColors').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;color=+b.dataset.c;app.setOpt('rjColor_'+face,color);show();paintUi();acc=1});
  root.querySelector('.rjNight').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;nightMode=b.dataset.n;app.setOpt('rjNight',nightMode);show();paintUi();acc=1});
  new ResizeObserver(size).observe(root);
}
// las miniaturas: cada esfera se dibuja en pequeño con la proporción de la pantalla
function thumbs(){
  const keep=[face,color,boxes],now=new Date(),tw=120,th=Math.round(tw*Math.min(1.9,Math.max(.5,H/W||1.8))),dpr=Math.min(2,devicePixelRatio||1);
  for(const b of root.querySelectorAll('.rjGrid [data-f]')){
    const id=b.dataset.f,c=b.querySelector('canvas'),x=c.getContext('2d');c.width=tw*dpr;c.height=th*dpr;c.style.aspectRatio=`${tw}/${th}`;
    face=id;color=+(app.opt('rjColor_'+id)||0);if(!PAL[face][color])color=0;boxes=[];
    x.setTransform(dpr,0,0,dpr,0,0);try{FACES.find(f=>f[0]===id)[2](x,tw,th,now,null)}catch{}
  }
  [face,color,boxes]=keep;
}
function paintUi(){
  root.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===face));
  root.querySelector('.rjPick b').textContent=FACES.find(f=>f[0]===face)?.[1]||'';
  root.querySelectorAll('[data-n]').forEach(b=>{b.classList.toggle('on',b.dataset.n===nightMode);b.setAttribute('aria-checked',String(b.dataset.n===nightMode))});
  paintNp();
  root.querySelector('.rjColors').innerHTML=PAL[face].map(([l,p],i)=>{const sw=p.bg0||p.al?.[1]||p.roof?.[0]||(p.plate?p.plate[0]:'')||p.d0||p.h?.[0]||p.c0||p.on||p.a?.[0]||p.p0||p.r?.[0]||p.face||p.rec||p.bg||p.veil||(p.sat!=null?['#3a7bd5','#9db8e6','#2a3f6b'][PAL[face].indexOf(PAL[face].find(x=>x[1]===p))]:'')||p.ink;return `<button data-c="${i}" class="${i===color?'on':''}" aria-label="${l}"><i style="background:${sw}"></i>${l}</button>`}).join('');
  const np=app.nowPlaying();root.querySelector('.rjNow').textContent=np.title?[np.title,np.sub].filter(Boolean).join(' · '):'Nada sonando';
  root.querySelector('.rjPlay').innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${app.playing()?'M6 5h4v14H6zM14 5h4v14h-4z':'M8 5v14l11-7z'}"/></svg>`;
  const sl=app.sleep();root.querySelector('.rjSleep b').textContent=sl?(sl.fin?'Fin':Math.max(1,Math.ceil((sl.at-Date.now())/60000))+' min'):'';
}
let npKey='';
function paintNp(){
  const np=app.nowPlaying(),el=root.querySelector('.rjNp'),show=!!np.title&&!OWN_NP.includes(face);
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
  close(){if(!this.open)return;this.open=false;root.hidden=true;root.querySelector('.rjSheet').hidden=true;try{lock?.release()}catch{}lock=null;app.theme()},
  // la analógica y el cronógrafo, con el segundero suave, a 30 imágenes por segundo; las demás, dos por segundo
  // (y las paletas, fluidas mientras caen)
  draw(dt){if(!this.open)return;acc+=dt;const fast=(face==='clasica'||face==='crono'||face==='minima'||face==='anillos'||face==='poster')&&secs||animate;if(acc<(fast?1/30:.5))return;acc=0;draw()},
};
})();
