// Onda · modo mesilla y escritorio: un reloj a pantalla completa con la pantalla siempre encendida y lo que suena,
// discreto, debajo. Veintitrés esferas inspiradas en los estilos más usados en los relojes inteligentes, dibujadas de nuevo
// (sin marcas ni diseños registrados), cada una con tres colores. Modo noche (tenue, en rojo) a mano o de 22:00 a 7:00.
(function(){
'use strict';
const SELF=document.currentScript?.src||location.href;   // para cargar reloj3d.js con la misma versión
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
  aereo:[['Teja',{roof:['#ff8a5c','#c9502f'],flat:['#c9c3b6','#9c968a'],road:'#3a3d42',walk:'#b9b3a6',court:'#5d7a4c',grass:['#5f8a45','#3f6b33'],tree:['#6fa24f','#2f5a2a'],path:'#c9b58a',water:['#6fb4d6','#2f6f96']}],
         ['Azul',{roof:['#7fd0ff','#2f78c9'],flat:['#c9c3b6','#9c968a'],road:'#3a3d42',walk:'#b9b3a6',court:'#5d7a4c',grass:['#5f8a45','#3f6b33'],tree:['#6fa24f','#2f5a2a'],path:'#c9b58a',water:['#6fb4d6','#2f6f96']}],
         ['Noche',{roof:['#ffd27a','#e8973a'],flat:['#3a3c42','#2a2c31'],road:'#15171b',walk:'#2b2c31',court:'#1f2d1c',grass:['#1d2b1a','#131d12'],tree:['#2a4224','#142112'],path:'#3a3528',water:['#20384a','#0f1e2a']}]],
  geometria:[['Calco',{bg:['#f6f2e7','#e9e2d0'],grid:'rgba(60,70,90,',cons:'rgba(205,60,48,.9)',lab:'#b3372c',ink:'#1b1f2a',node:'#cd3c30',glow:false}],
             ['Plano',{bg:['#14427a','#0a2448'],grid:'rgba(170,210,255,',cons:'rgba(170,215,255,.8)',lab:'#cfe6ff',ink:'#ffffff',node:'#9fd0ff',glow:true}],
             ['Pizarra',{bg:['#26302b','#161d19'],grid:'rgba(240,235,215,',cons:'rgba(245,240,220,.7)',lab:'#efe9d2',ink:'#fbf7e8',node:'#f2c46b',glow:true,chalk:true}]],
  fachada:[['Anochecer',{veil:0,bg:'#29547e'}],['Noche cerrada',{veil:.5,bg:'#0d1a2c'}]],
  lujo:[['Oro rosa',{gold:['#ffe3cf','#e0a582','#8e5c40'],case:['#ffe3cf','#d39a77','#8e5c40'],hand:'#ffe3cf'}],
        ['Oro blanco',{gold:['#ffffff','#cfd3d9','#7c828b'],case:['#ffffff','#c9ced6','#7a8089'],hand:'#f4f6fa'}],
        ['Cerámica',{gold:['#ffe9b8','#d9b46a','#8a6a2a'],case:['#3a3c42','#1b1c20','#0a0a0c'],hand:'#e8c77a'}]],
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
  const PD=Math.min(W,H)*.06,u=land?H/12.2:W/10,TP=land||W<300?PD:Math.max(PD,safeTop()+4);   // TP: arriba, por debajo de la cámara del teléfono
  g.textBaseline='alphabetic';g.textAlign='left';
  g.fillStyle=a[0];g.font=`700 ${u*.5}px ${FONT}`;g.fillText(`${DAYS[now.getDay()].toUpperCase()} ${now.getDate()} ${MONTHS[now.getMonth()].slice(0,3).toUpperCase()}`,PD,TP+u*.5);
  g.fillStyle=ink;g.font=`300 ${u*(land?3.2:2.6)}px ${FONT}`;g.textAlign='right';
  g.fillText(`${t.H}:${pad(t.M)}`,W-PD,TP+u*(land?2.9:3.4));
  if(secs){g.fillStyle=dim;g.font=`500 ${u*.7}px ${FONT}`;g.fillText(pad(t.S),W-PD,TP+u*(land?3.8:4.3))}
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
  if(land){const y=TP+u*4.2,w=(W-PD*2-u*.5)/2,h=u*2.45;
    box(PD,y,w*2+u*.5,h,...c1,null,'play');box(PD,y+h+u*.4,w,h*.95,...c2,'sleep');box(PD+w+u*.5,y+h+u*.4,w,h*.95,...c3,null)}
  else{const y=TP+u*5,w=W-PD*2,h=u*2.5;box(PD,y,w,h,...c1,null,'play');box(PD,y+h+u*.4,w,h,...c2,'sleep');box(PD,y+(h+u*.4)*2,w,h,...c3,null)}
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
  // una sola escala, la del día (0 a 24 h), y una sola aguja: la hora con sus minutos. Arriba, el visor de frecuencia con la hora exacta
  const L=x0+pw*.07,R=x0+pw*.93,yS=y0+ph*.8,fs=ph*.075,at=v=>L+v/24*(R-L);
  g.strokeStyle=dim;g.lineWidth=Math.max(1,ph*.007);g.beginPath();g.moveTo(L,yS);g.lineTo(R,yS);g.stroke();
  for(let q=0;q<=24*4;q++){const x=at(q/4),big=q%4===0,mid=q%2===0;g.lineWidth=Math.max(1,ph*(big?.007:.004));g.beginPath();g.moveTo(x,yS);g.lineTo(x,yS-ph*(big?(q%12===0?.13:.09):mid?.055:.035));g.stroke()}
  // franjas como las bandas de una radio: madrugada, mañana, tarde y noche
  const bands=[[0,7,'MADRUGADA'],[7,14,'MAÑANA'],[14,21,'TARDE'],[21,24,'NOCHE']];
  g.font=`800 ${fs*.5}px ${FONT}`;g.textAlign='center';g.textBaseline='top';
  for(const [a,b,l] of bands){g.fillStyle=dim;g.fillRect(at(a)+2,yS+ph*.03,at(b)-at(a)-4,Math.max(1,ph*.008));g.fillText(l,(at(a)+at(b))/2,yS+ph*.055)}
  // la aguja, detrás de las cifras
  const v=(t.H+t.m/60)/24,nx=at(v);g.save();if(!n){g.shadowColor=p.needle;g.shadowBlur=ph*.07}g.fillStyle=n?n.acc:p.needle;g.beginPath();g.roundRect(nx-ph*.008,y0+ph*.34,ph*.016,ph*.6,ph*.008);g.fill();g.restore();
  g.font=`800 ${fs}px ${FONT}`;g.textAlign='center';g.textBaseline='bottom';g.lineJoin='round';g.lineWidth=fs*.35;g.strokeStyle=n?n.bg:face;
  for(let h=0;h<=24;h+=land?2:3){const x=at(h);g.strokeText(String(h),x,yS-ph*.14);g.fillStyle=ink;g.fillText(String(h),x,yS-ph*.14)}
  // el visor de frecuencia: la hora exacta, como una emisora sintonizada
  const dw2=pw*(land?.34:.52),dh2=ph*.2,dx2=x0+(pw-dw2)/2,dy2=y0+ph*.07;
  g.fillStyle=n?'#000':'rgba(0,0,0,.55)';g.beginPath();g.roundRect(dx2,dy2,dw2,dh2,dh2*.18);g.fill();
  g.save();if(!n){g.shadowColor=p.glow;g.shadowBlur=dh2*.4}g.fillStyle=n?n.ink:p.ink;g.font=`700 ${dh2*.7}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(`${pad(t.H)}.${pad(t.M)}`,dx2+dw2*.44,dy2+dh2*.54);g.restore();
  g.fillStyle=dim;g.font=`800 ${dh2*.28}px ${FONT}`;g.textAlign='left';g.fillText('FM',dx2+dw2*.8,dy2+dh2*.56);
  g.textAlign='left';g.textBaseline='top';g.font=`800 ${fs*.55}px ${FONT}`;g.fillText('ONDA',x0+pw*.025,y0+ph*.06);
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
    knob(kx,sy+sh*.28,kr,-2.2);knob(kx,sy+sh*.72,kr,-2.4+((t.H+t.m/60)/24)*4.8);
    g.fillStyle=dim;g.font=`700 ${kr*.32}px ${FONT}`;g.textAlign='center';g.textBaseline='top';g.fillText('VOLUMEN',kx,sy+sh*.28+kr*1.15);g.fillText('SINTONÍA',kx,sy+sh*.72+kr*1.15);
  }
  g.fillStyle=dim;g.font=`600 ${(land?H:W)*.04}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
  g.fillText(dateTx(now),W/2,Math.min(H-(land?H*.06:H*.04),by+bh+(land?H*.08:H*.045)));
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
// el sitio: la península (o Canarias) si el teléfono está en hora de España; si no, el meridiano de su huso
function place(now){
  const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'',off=-now.getTimezoneOffset()/60;
  if(/Canary/.test(tz))return {lat:28.3,lon:-15.8,off};
  if(/Madrid|Ceuta/.test(tz))return {lat:40.4,lon:-3.7,off};
  return {lat:45,lon:(off-(isDst(now)?1:0))*15,off};
}
function isDst(d){const a=new Date(d.getFullYear(),0,1).getTimezoneOffset(),b=new Date(d.getFullYear(),6,1).getTimezoneOffset();return d.getTimezoneOffset()<Math.max(a,b)}
const RAD=Math.PI/180;
// el sol (fórmulas de la NOAA): declinación, mediodía solar, salida y puesta (con la refracción) y altura a cada hora
function sunTimes(now){
  const {lat,lon,off}=place(now),doy=Math.floor((now-new Date(now.getFullYear(),0,0))/864e5),y=TAU/365*(doy-1);
  const eq=229.18*(.000075+.001868*Math.cos(y)-.032077*Math.sin(y)-.014615*Math.cos(2*y)-.040849*Math.sin(2*y));
  const decl=.006918-.399912*Math.cos(y)+.070257*Math.sin(y)-.006758*Math.cos(2*y)+.000907*Math.sin(2*y)-.002697*Math.cos(3*y)+.00148*Math.sin(3*y);
  const phi=lat*RAD,noon=12+off-lon/15-eq/60;
  const c=(Math.cos(90.833*RAD)/(Math.cos(phi)*Math.cos(decl)))-Math.tan(phi)*Math.tan(decl),ha=Math.acos(Math.max(-1,Math.min(1,c)))/RAD/15;
  return {rise:noon-ha,set:noon+ha,noon,decl,phi,ha};
}
const altAt=(phi,decl,hAngleDeg)=>Math.asin(Math.sin(phi)*Math.sin(decl)+Math.cos(phi)*Math.cos(decl)*Math.cos(hAngleDeg*RAD))/RAD;
// la luna, aproximada: edad desde una luna nueva conocida; pasa por el meridiano unos 50 min más tarde cada día
function moonInfo(now,S){
  const age=(((now.getTime()-Date.UTC(2000,0,6,18,14))/864e5)%29.530588853+29.530588853)%29.530588853,k=age/29.530588853;
  const transit=((S.noon+k*24.84)%24+24)%24,decl=S.decl*Math.cos(TAU*k);
  const c=-Math.tan(S.phi)*Math.tan(decl),ha=Math.acos(Math.max(-1,Math.min(1,c)))/RAD/15*1.035;
  const name=k<.03||k>.97?'Luna nueva':k<.22?'Luna creciente':k<.28?'Cuarto creciente':k<.47?'Gibosa creciente':k<.53?'Luna llena':k<.72?'Gibosa menguante':k<.78?'Cuarto menguante':'Luna menguante';
  return {k,transit,decl,ha,rise:transit-ha,set:transit+ha,name};
}
const hm=h=>{h=((h%24)+24)%24;let H_=Math.floor(h),M_=Math.round((h-H_)*60);if(M_===60){H_=(H_+1)%24;M_=0}return `${H_}:${pad(M_)}`};
function mix(a,b,k){const pa=a.match(/\w\w/g).map(x=>parseInt(x,16)),pb=b.match(/\w\w/g).map(x=>parseInt(x,16));return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*k).toString(16).padStart(2,'0')).join('')}
const SKY=[[0,'0b1026','1c2142'],[.2,'1d2b64','f8a170'],[.27,'5b8fd6','ffd8a8'],[.5,'3a7bd5','9cd3ff'],[.73,'4a6fb5','ffb27a'],[.8,'2d1b4e','ff7e5f'],[1,'0b1026','1c2142']];
// el color del cielo según la altura del sol: noche, crepúsculos, hora dorada y día
const SKYA=[[-18,'0b1026','151b3a'],[-12,'101a3f','24305e'],[-6,'1d2b64','6a4f7a'],[-2,'31407a','e48a6a'],[2,'4d6fb3','ffb98a'],[8,'4a86d0','ffd9b0'],[20,'3a7bd5','a9d6ff'],[60,'2f74d6','8fcbff']];
function cielo(g,W,H,now,n){
  const p=P(),t=T(now),land=W>H,S=sunTimes(now),M=moonInfo(new Date(now.getFullYear(),now.getMonth(),now.getDate(),12),S),hh=t.H+t.m/60+t.S/3600;   // la luna, con los datos del día (no cambian a cada minuto)
  const sunH=(hh-S.noon)*15,sunAlt=altAt(S.phi,S.decl,sunH);
  let i=0;while(i<SKYA.length-2&&SKYA[i+1][0]<=sunAlt)i++;const k=Math.max(0,Math.min(1,(sunAlt-SKYA[i][0])/(SKYA[i+1][0]-SKYA[i][0])));
  const top=mix(SKYA[i][1],SKYA[i+1][1],k),bot=mix(SKYA[i][2],SKYA[i+1][2],k);
  const adj=c=>{const v=c.match(/\w\w/g).map(x=>parseInt(x,16)),gr=(v[0]+v[1]+v[2])/3;return '#'+v.map(x=>{let y=gr+(x-gr)*p.sat;y=p.light>0?y+(255-y)*p.light:y*(1+p.light);return Math.max(0,Math.min(255,Math.round(y))).toString(16).padStart(2,'0')}).join('')};
  if(n){bgFill(g,W,H,n.bg)}else{const lg=g.createLinearGradient(0,0,0,H);lg.addColorStop(0,adj(top));lg.addColorStop(1,adj(bot));g.fillStyle=lg;g.fillRect(0,0,W,H)}
  // estrellas cuando el sol está bien bajo
  if(!n&&sunAlt<-6){const st=rng(5),a=Math.min(1,(-6-sunAlt)/8);g.fillStyle='#fff';for(let q=0;q<80;q++){g.globalAlpha=a*(.2+st()*.6);g.beginPath();g.arc(st()*W,st()*H*.75,st()*1.1+.2,0,TAU);g.fill()}g.globalAlpha=1}
  // el horizonte y el recorrido del día: ancho, el de horas de sol; alto, la altura real (bajo en invierno, alto en verano)
  const hy=H*(land?.8:.74),half=Math.min(W*.46,hy*.95),K=Math.min(hy*(land?.5:.7),half*1.6)/Math.sin(70*RAD);   // en horizontal el arco es más bajo: no pasa por detrás de la hora
  const X=(hAngle,h0)=>W/2+hAngle/(h0*15)*half,Y=alt=>hy-Math.sin(Math.max(-5,alt)*RAD)*K;
  g.strokeStyle=n?n.dim:'rgba(255,255,255,.28)';g.lineWidth=Math.max(1,W*.0025);g.setLineDash([W*.006,W*.012]);g.beginPath();
  for(let q=0;q<=40;q++){const ha=-S.ha*15+q/40*S.ha*30,x=X(ha,S.ha),y=Y(altAt(S.phi,S.decl,ha));q?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();g.setLineDash([]);
  g.fillStyle=n?n.dim:'rgba(255,255,255,.4)';g.fillRect(W*.03,hy,W*.94,Math.max(1,W*.002));
  // la luna (si está sobre el horizonte), con su fase: crece por la derecha y mengua por la izquierda
  const mH=((((hh-M.transit)%24)+36)%24-12)*15/1.035,mAlt=altAt(S.phi,M.decl,mH);   // ángulo horario de la luna (va un poco más despacio que el sol)
  if(mAlt>-.5){const mx=X(mH,M.ha/1.035),my=Y(mAlt),mr=Math.min(W,H)*.032;
    g.save();if(!n){g.shadowColor='rgba(220,230,255,.7)';g.shadowBlur=mr*1.2}g.fillStyle=n?n.ink:'#eef2fb';g.beginPath();g.arc(mx,my,mr,0,TAU);g.fill();g.restore();
    const lit=M.k<.5?M.k*2:(1-M.k)*2,dx=(M.k<.5?-1:1)*2*mr*lit;
    g.save();g.beginPath();g.arc(mx,my,mr,0,TAU);g.clip();g.fillStyle=n?n.bg:adj(mix(top,bot,Math.min(1,my/H)));g.globalAlpha=.92;g.beginPath();g.arc(mx+dx,my,mr*1.02,0,TAU);g.fill();g.restore()}
  // el sol, sólo de día
  if(sunAlt>-1){const sx=X(sunH,S.ha),sy=Y(sunAlt),sr=Math.min(W,H)*.04;
    g.save();if(!n){g.shadowColor=sunAlt<6?'rgba(255,170,90,.95)':'rgba(255,240,170,.95)';g.shadowBlur=sr*2}g.fillStyle=n?n.ink:sunAlt<6?'#ffcf8a':'#fff6cf';g.beginPath();g.arc(sx,sy,sr,0,TAU);g.fill();g.restore()}
  // lo que tapa el horizonte por debajo
  if(!n){const gd=g.createLinearGradient(0,hy,0,H);gd.addColorStop(0,'rgba(0,0,0,.18)');gd.addColorStop(1,'rgba(0,0,0,.45)');g.fillStyle=gd;g.fillRect(0,hy,W,H-hy);bandBg=mix(adj(bot),'#000000',.45)}
  const ink=n?n.ink:p.ink,sz=land?H*.22:W*.25,ty=land?H*.17:H*.2;
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`200 ${sz}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,W/2,ty);
  g.font=`600 ${sz*.12}px ${FONT}`;g.globalAlpha=.85;g.fillText(dateTx(now),W/2,ty+sz*.6);
  const f2=Math.min(W,H)*(land?.045:.036);g.font=`600 ${f2}px ${FONT}`;
  g.fillText(`☀ sale ${hm(S.rise)} · se pone ${hm(S.set)}`,W/2,hy+f2*1.6);
  g.fillText(`☾ ${M.name} · sale ${hm(M.rise)} · se pone ${hm(M.set)}`,W/2,hy+f2*3.1);g.globalAlpha=1;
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

// texto que cabe o, si no, se desplaza despacio de derecha a izquierda (como un rótulo)
let tickMove=false;   // un rótulo que se desplaza pide redibujar con fluidez
function ticker(g,txt,x,y,w,t){const tw=g.measureText(txt).width;if(tw>w)tickMove=true;g.save();g.beginPath();g.rect(x,y-w,w,w*2);g.clip();g.textAlign='left';
  if(tw<=w)g.fillText(txt,x,y);else{const sp=40,gap=w*.4,o=(t/1000*sp)%(tw+gap);g.fillText(txt,x-o,y);g.fillText(txt,x-o+tw+gap,y)}g.restore()}
// la carátula de lo que suena dentro de un recuadro (o una nota musical si no hay)
function coverIn(g,x,y,s_,r){const img=coverImg();g.save();g.beginPath();g.roundRect(x,y,s_,s_,r);g.clip();g.fillStyle='#1b2433';g.fillRect(x,y,s_,s_);if(img)try{g.drawImage(img,x,y,s_,s_)}catch{}g.restore()}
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
  const RB=W<300?0:lineRoom(land),px=W*.025,py=land||W<300?H*.02:Math.max(H*.02,safeTop()),pw=W*.95,ph=H*.98-py-RB,S=Math.min(pw,ph);
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=18;g.fillStyle='#6d737c';g.beginPath();g.roundRect(px,py,pw,ph,S*.04);g.fill();g.restore();
  metal(g,px+3,py+3,pw-6,ph-6,S*.035,p.tint);
  g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1;g.beginPath();g.roundRect(px+3,py+3,pw-6,ph-6,S*.035);g.stroke();
  for(const [sx,sy] of [[px+S*.05,py+S*.05],[px+pw-S*.05,py+S*.05],[px+S*.05,py+ph-S*.05],[px+pw-S*.05,py+ph-S*.05]]){const sg=g.createRadialGradient(sx-2,sy-2,1,sx,sy,S*.02);sg.addColorStop(0,'#eee');sg.addColorStop(1,'#555');g.fillStyle=sg;g.beginPath();g.arc(sx,sy,S*.017,0,TAU);g.fill();g.strokeStyle='#333';g.beginPath();g.moveTo(sx-S*.01,sy);g.lineTo(sx+S*.01,sy);g.stroke()}
  // visor
  const hasInfo=!!app.nowPlaying().title&&W>=300,vx=land?px+pw*.04:px+pw*.08,vy=land?py+ph*.08:py+ph*.05,vw=land?pw*.36:pw*.84,vh=land?ph*(hasInfo?.4:.5):ph*.13;
  g.fillStyle='#050505';g.beginPath();g.roundRect(vx,vy,vw,vh,vh*.1);g.fill();g.strokeStyle='#2b2e33';g.lineWidth=3;g.stroke();
  const on='#ff4a2e',off='rgba(255,74,46,.07)',glow='rgba(255,74,46,.7)',dw=Math.min(vw*.88/6.3,vh*.66*.55),dh=dw/.55,ds=pad(now.getHours())+mm,ax=vx+(vw-dw*6.2)/2,ay=vy+(vh-dh)/2;
  // la flecha de subida, que se enciende y se apaga con los segundos
  const yy=ay+dh*.18;g.save();g.globalAlpha=s%2?.45:1;g.fillStyle=on;g.shadowColor=glow;g.shadowBlur=dw*.3;
  g.beginPath();g.moveTo(ax+dw*.35,yy);g.lineTo(ax+dw*.7,yy+dh*.35);g.lineTo(ax+dw*.48,yy+dh*.35);g.lineTo(ax+dw*.48,yy+dh*.7);g.lineTo(ax+dw*.22,yy+dh*.7);g.lineTo(ax+dw*.22,yy+dh*.35);g.lineTo(ax,yy+dh*.35);g.closePath();g.fill();g.restore();
  let x=ax+dw*1.05;for(let k=0;k<4;k++){seg7(g,x,ay,dw,dh,+ds[k],on,off,glow);x+=dw*1.22;if(k===1){g.fillStyle=secs&&s%2?off:on;for(const f of [.32,.68]){g.beginPath();g.arc(x+dw*.06,ay+dh*f,dw*.08,0,TAU);g.fill()}x+=dw*.3}}
  // botonera: se enciende la planta de la hora (1 a 12)
  const np=app.nowPlaying(),info=!!np.title&&W>=300,cur=now.getHours()%12||12,bx0=land?px+pw*.43:px+pw*.08,by0=land?py+ph*.08:vy+vh+ph*.04,bw0=land?pw*.36:pw*.56,bh0=land?ph*.84:ph*(info?.585:.73),cols=land?4:2,rows=land?3:6,br=Math.min(bw0/cols,bh0/rows)*.36;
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
  // la pantalla de información del ascensor: lo que suena, con su carátula
  if(info){const ix=land?vx:px+pw*.08,iy=land?vy+vh+ph*.06:by0+bh0+ph*.025,iw=land?vw:pw*.84,ih=land?ph*.26:ph*.1,pd=ih*.12;
    g.fillStyle='#050608';g.beginPath();g.roundRect(ix,iy,iw,ih,ih*.12);g.fill();g.strokeStyle='#2b2e33';g.lineWidth=2;g.stroke();
    const gl=g.createLinearGradient(0,iy,0,iy+ih);gl.addColorStop(0,'rgba(255,255,255,.07)');gl.addColorStop(.5,'rgba(255,255,255,0)');g.fillStyle=gl;g.fillRect(ix,iy,iw,ih);
    const cs=ih-pd*2;coverIn(g,ix+pd,iy+pd,cs,cs*.12);
    const tx=ix+pd*2+cs,twid=iw-cs-pd*3.2;g.textBaseline='middle';
    g.fillStyle='#ffffff';g.font=`800 ${ih*.27}px ${FONT}`;ticker(g,'♪ '+np.title,tx,iy+ih*.38,twid,performance.now());
    g.fillStyle='rgba(255,255,255,.6)';g.font=`600 ${ih*.2}px ${FONT}`;ticker(g,np.sub||'',tx,iy+ih*.7,twid,performance.now()+3000);g.textAlign='center'}
  g.fillStyle=p.engr;g.font=`700 ${S*.026}px ${FONT}`;
  if(land){const y=info?vy+vh+ph*.36:vy+vh+ph*.1;g.fillText('ONDA · 8 PERSONAS · 630 kg',vx+vw/2,y);g.fillText(dateTx(now).toUpperCase(),vx+vw/2,y+ph*.07)}
  else g.fillText(`ONDA · 8 PERSONAS · 630 kg · ${dateTx(now).toUpperCase()}`,px+pw/2,py+ph*.965);
  if(n)nightTint(g,W,H);
}

/* ---------- 19 · portero automático: 12 plantas; llama a la planta de la hora, puerta A la primera media hora y B la segunda ---------- */
function portero(g,W,H,now,n){
  const p=P(),land=W>H,h12=now.getHours()%12||12,m=now.getMinutes(),L='AB',cur=m<30?0:1,doors=2;
  const wall=g.createLinearGradient(0,0,W,H);wall.addColorStop(0,p.wall[0]);wall.addColorStop(1,p.wall[1]);g.fillStyle=wall;g.fillRect(0,0,W,H);
  const RB=W<300?0:lineRoom(land),px=W*.025,py=H*.02,pw=W*.95,ph=H*.96-RB,S=Math.min(pw,ph);
  g.save();g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=20;g.shadowOffsetY=8;const al=g.createLinearGradient(px,0,px+pw,0);al.addColorStop(0,p.al[0]);al.addColorStop(.5,p.al[1]);al.addColorStop(1,p.al[2]);g.fillStyle=al;g.beginPath();g.roundRect(px,py,pw,ph,S*.04);g.fill();g.restore();
  g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=1;g.beginPath();g.roundRect(px+3,py+3,pw-6,ph-6,S*.035);g.stroke();
  const vidOn=!!app.nowPlaying().title&&W>=300,hx=px+pw*.03,hy=py+ph*.025,hw=land?pw*.36:pw*.9,hh=land?ph*.95:ph*(vidOn?.27:.22);
  const cx=hx+hw/2,cy=hy+(land?hh*.08:hh*.14),cr=S*(land?.04:.045);g.fillStyle='#1b1d21';g.beginPath();g.arc(cx,cy,cr,0,TAU);g.fill();const lens=g.createRadialGradient(cx-cr*.2,cy-cr*.2,cr*.05,cx,cy,cr*.6);lens.addColorStop(0,'#5c7bd6');lens.addColorStop(.5,'#0d1330');lens.addColorStop(1,'#000');g.fillStyle=lens;g.beginPath();g.arc(cx,cy,cr*.6,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.arc(cx-cr*.22,cy-cr*.22,cr*.1,0,TAU);g.fill();
  g.fillStyle=p.grille;for(let k=0;k<5;k++){g.beginPath();g.roundRect(hx+hw*.2,cy+cr*1.6+k*S*.018,hw*.6,S*.008,S*.004);g.fill()}
  const sy=cy+cr*1.6+S*(land?.1:.11),sx=hx+hw*.02,sw=hw*.96,sh=land?hy+hh-(cy+cr*1.6+S*.1)-S*.03:hh*(vidOn?.52:.42);
  const np=app.nowPlaying(),vid=!!np.title&&W>=300,fitF=(t,max,mw)=>{let f=max;g.font=`700 ${f}px ${FONT}`;while(g.measureText(t).width>mw&&f>6){f-=.5;g.font=`700 ${f}px ${FONT}`}};
  const l1=dateTx(now).toUpperCase(),l2=`LLAMANDO AL ${h12}-${L[cur]}`;
  if(!vid){
    g.fillStyle='#0d1a14';g.beginPath();g.roundRect(sx,sy,sw,sh,sh*.08);g.fill();const scr=g.createLinearGradient(0,sy,0,sy+sh);scr.addColorStop(0,'#bfe8c9');scr.addColorStop(1,'#8fd0a5');g.fillStyle=scr;g.beginPath();g.roundRect(sx+4,sy+4,sw-8,sh-8,sh*.06);g.fill();
    g.fillStyle='#10301d';g.textAlign='center';g.textBaseline='middle';g.font=`800 ${Math.min(sh*(land?.42:.5),sw*.3)}px ${FONT}`;g.fillText(`${now.getHours()}:${pad(m)}`,sx+sw/2,sy+sh*.36);
    fitF(l1,sh*.12,sw*.88);g.fillText(l1,sx+sw/2,sy+sh*.72);fitF(l2,sh*.12,sw*.88);g.fillText(l2,sx+sw/2,sy+sh*.86);
  }else{
    // con música: la pantalla es de vídeo; la «imagen de la cámara» es la carátula
    g.fillStyle='#050608';g.beginPath();g.roundRect(sx,sy,sw,sh,sh*.08);g.fill();
    const in_=4,ix=sx+in_,iy=sy+in_,iw=sw-in_*2,ih=sh-in_*2,cs=land?Math.min(iw*.5,ih*.48):Math.min(ih,iw*.36);
    const sc=g.createLinearGradient(0,iy,0,iy+ih);sc.addColorStop(0,'#16202c');sc.addColorStop(1,'#0b1118');g.fillStyle=sc;g.beginPath();g.roundRect(ix,iy,iw,ih,sh*.06);g.fill();
    const cx_=land?ix+(iw-cs)/2:ix,cy_=iy+(land?ih*.04:0);coverIn(g,cx_,cy_,cs,land?sh*.04:sh*.06);
    g.fillStyle='rgba(255,60,60,.9)';g.beginPath();g.arc(cx_+cs*.08,cy_+cs*.09,Math.max(2,cs*.025),0,TAU);g.fill();   // el piloto de la cámara
    g.textBaseline='middle';g.fillStyle='#ffffff';
    if(land){const ty=cy_+cs+ih*.06;g.textAlign='center';g.font=`800 ${Math.min(ih*.17,iw*.22)}px ${FONT}`;g.fillText(`${now.getHours()}:${pad(m)}`,ix+iw/2,ty+ih*.07);
      fitF(l2,ih*.05,iw*.9);g.fillStyle='rgba(255,255,255,.7)';g.fillText(l2,ix+iw/2,ty+ih*.19);g.fillStyle='#ffffff';g.font=`800 ${ih*.055}px ${FONT}`;ticker(g,'♪ '+np.title,ix+iw*.06,ty+ih*.27,iw*.88,performance.now())}
    else{const tx_=ix+cs+iw*.04,tw_=iw-cs-iw*.07;g.textAlign='left';g.font=`800 ${Math.min(ih*.42,tw_*.34)}px ${FONT}`;g.fillText(`${now.getHours()}:${pad(m)}`,tx_,iy+ih*.3);
      fitF(l2,ih*.12,tw_);g.fillStyle='rgba(255,255,255,.7)';g.fillText(l2,tx_,iy+ih*.6);g.fillStyle='#ffffff';g.font=`800 ${ih*.13}px ${FONT}`;ticker(g,'♪ '+np.title,tx_,iy+ih*.82,tw_,performance.now())}
  }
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

/* ---------- 20 · vista aérea: un barrio visto desde arriba; las manzanas con tejado de teja forman la hora ---------- */
// cifras de 3×5 manzanas: así cada manzana es grande y parece un barrio de verdad
const D3={0:['111','101','101','101','111'],1:['010','110','010','010','111'],2:['111','001','111','100','111'],3:['111','001','111','001','111'],4:['101','101','111','001','001'],
  5:['111','100','111','001','111'],6:['111','100','111','101','111'],7:['111','001','001','001','001'],8:['111','101','111','101','111'],9:['111','101','111','001','111']};
const city={key:'',lanes:[],peds:[],last:0,bg:null,bgKey:''};
// semáforos sincronizados: 8 s verde para las calles horizontales, 2 s todo en rojo, 8 s para las verticales y otros 2 en rojo
const CYCLE=20000;
const light=t=>{const q=t%CYCLE;return q<8000?'h':q<10000?'r':q<18000?'v':'r'};
function aereoLayout(W,H,now){
  const land=W>H,hh=pad(now.getHours()),mm=pad(now.getMinutes()),lit=new Set();
  const put=(d,c0,r0)=>D3[d].forEach((row,r)=>[...row].forEach((v,c)=>{if(v==='1')lit.add((r0+r)+':'+(c0+c))}));
  let cols,rows;
  if(land){cols=16;rows=5;put(hh[0],0,0);put(hh[1],4,0);put(mm[0],9,0);put(mm[1],13,0)}
  else{cols=7;rows=11;put(hh[0],0,0);put(hh[1],4,0);put(mm[0],0,6);put(mm[1],4,6)}
  const SR=.5,cell=Math.min(W*.94/(cols+(cols+1)*SR),H*(land?.84:.7)/(rows+(rows+1)*SR)),st=cell*SR;
  const gw=cols*cell+(cols+1)*st,gh=rows*cell+(rows+1)*st,ox=(W-gw)/2,oy=(H-gh)/2;
  return {land,cols,rows,lit,cell,st,ox,oy,gw,gh};
}
// la parte quieta (parques, calles y manzanas) se dibuja una vez por minuto en una imagen aparte
function aereoStatic(W,H,L,p,dpr){
  const c=document.createElement('canvas');c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);const g=c.getContext('2d');g.scale(dpr,dpr);
  const {cols,rows,lit,cell,st,ox,oy,gw,gh}=L,r=rng(17);
  // parques y bosque alrededor
  const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,p.grass[0]);gr.addColorStop(1,p.grass[1]);g.fillStyle=gr;g.fillRect(0,0,W,H);
  for(let q=0;q<260;q++){g.fillStyle=`rgba(0,0,0,${.03+r()*.05})`;g.beginPath();g.ellipse(r()*W,r()*H,10+r()*40,6+r()*25,r()*3,0,TAU);g.fill()}
  // caminos de tierra y un estanque
  g.strokeStyle=p.path;g.lineWidth=Math.max(2,st*.25);g.lineCap='round';
  for(let q=0;q<5;q++){g.beginPath();let x=r()*W,y=r()<.5?r()*oy:oy+gh+r()*(H-oy-gh);g.moveTo(x,y);for(let k=0;k<4;k++){x+=(r()-.5)*W*.5;y+=(r()-.5)*H*.15;g.quadraticCurveTo(x+(r()-.5)*60,y+(r()-.5)*60,x,y)}g.stroke()}
  const pond=(x,y,rx,ry)=>{g.fillStyle=p.water[1];g.beginPath();g.ellipse(x,y,rx*1.08,ry*1.1,0,0,TAU);g.fill();const wg=g.createRadialGradient(x-rx*.3,y-ry*.3,0,x,y,rx);wg.addColorStop(0,p.water[0]);wg.addColorStop(1,p.water[1]);g.fillStyle=wg;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill()};
  if(L.land){pond(W*.08,H*.5,Math.min(W*.05,ox*.6),H*.18)}else{pond(W*.75,Math.max(oy*.45,20),W*.12,Math.min(oy*.25,40))}
  // árboles: copas con su sombra
  const tree=(x,y,rr)=>{g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(x+rr*.35,y+rr*.35,rr,0,TAU);g.fill();const tg=g.createRadialGradient(x-rr*.35,y-rr*.35,rr*.1,x,y,rr);tg.addColorStop(0,p.tree[0]);tg.addColorStop(1,p.tree[1]);g.fillStyle=tg;g.beginPath();g.arc(x,y,rr,0,TAU);g.fill()};
  for(let q=0;q<900;q++){const x=r()*W,y=r()*H;if(x>ox-st*.2&&x<ox+gw+st*.2&&y>oy-st*.2&&y<oy+gh+st*.2)continue;tree(x,y,st*(.35+r()*.5))}
  // el asfalto del barrio (con una ronda alrededor)
  g.fillStyle=p.road;g.beginPath();g.roundRect(ox,oy,gw,gh,st*.6);g.fill();
  // marcas: línea central discontinua y pasos de cebra en cada cruce
  const sx=k=>ox+k*(cell+st)+st/2,sy=k=>oy+k*(cell+st)+st/2;
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(1,st*.04);g.setLineDash([st*.3,st*.3]);
  for(let j=0;j<=rows;j++){g.beginPath();g.moveTo(ox+st,sy(j));g.lineTo(ox+gw-st,sy(j));g.stroke()}
  for(let k=0;k<=cols;k++){g.beginPath();g.moveTo(sx(k),oy+st);g.lineTo(sx(k),oy+gh-st);g.stroke()}g.setLineDash([]);
  g.fillStyle='rgba(255,255,255,.6)';const zb=st*.07;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){const x=sx(k),y=sy(j);
    for(let q=0;q<5;q++){const o=-st*.4+q*st*.2;
      if(k<cols)g.fillRect(x+st*.55,y+o-zb/2,st*.22,zb);if(k>0)g.fillRect(x-st*.77,y+o-zb/2,st*.22,zb);
      if(j<rows)g.fillRect(x+o-zb/2,y+st*.55,zb,st*.22);if(j>0)g.fillRect(x+o-zb/2,y-st*.77,zb,st*.22)}}
  // manzanas con chaflán: edificios alrededor de un patio; las de la hora, con tejado de teja
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
    const x=ox+st+k*(cell+st),y=oy+st+j*(cell+st),on=lit.has(j+':'+k),ch=cell*.18,cw_=cell*.27;
    const oct=(x0,y0,w,c)=>{g.beginPath();g.moveTo(x0+c,y0);g.lineTo(x0+w-c,y0);g.lineTo(x0+w,y0+c);g.lineTo(x0+w,y0+w-c);g.lineTo(x0+w-c,y0+w);g.lineTo(x0+c,y0+w);g.lineTo(x0,y0+w-c);g.lineTo(x0,y0+c);g.closePath()};
    g.fillStyle=p.walk;oct(x-st*.12,y-st*.12,cell+st*.24,ch+st*.1);g.fill();   // acera
    g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=cell*.08;g.shadowOffsetX=cell*.04;g.shadowOffsetY=cell*.05;
    const rg=g.createLinearGradient(x,y,x+cell,y+cell);if(on){rg.addColorStop(0,p.roof[0]);rg.addColorStop(1,p.roof[1])}else{const v=r()*.08;rg.addColorStop(0,mix(p.flat[0],'#ffffff',v));rg.addColorStop(1,p.flat[1])}
    g.fillStyle=rg;oct(x,y,cell,ch);g.fill();g.restore();
    // tejas o azoteas: cada edificio con su tono
    g.save();oct(x,y,cell,ch);g.clip();
    const segs=4+Math.floor(r()*3);for(let q=0;q<segs*4;q++){g.fillStyle=`rgba(${r()<.5?255:0},${r()<.5?255:0},${r()<.5?255:0},${on?.05:.06})`;const a=q/(segs*4)*TAU;g.beginPath();g.moveTo(x+cell/2,y+cell/2);g.arc(x+cell/2,y+cell/2,cell,a,a+TAU/(segs*4));g.fill()}
    if(on){g.strokeStyle='rgba(90,30,10,.28)';g.lineWidth=1;for(let q=1;q<10;q++){g.beginPath();g.moveTo(x,y+cell*q/10);g.lineTo(x+cell,y+cell*q/10);g.stroke()}}
    else{g.fillStyle='rgba(255,255,255,.35)';for(let q=0;q<5;q++)g.fillRect(x+cell*(.06+r()*.8),y+cell*(.06+r()*.8),cell*.06,cell*.05);   // máquinas y casetones
      if(r()<.4){g.fillStyle='rgba(30,50,90,.75)';g.fillRect(x+cell*.08,y+cell*.06,cell*.22,cell*.12)}}   // placas solares
    // líneas entre edificios
    g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=1;for(let q=0;q<segs;q++){const a=q/segs*TAU+r()*.2;g.beginPath();g.moveTo(x+cell/2+Math.cos(a)*cell*.18,y+cell/2+Math.sin(a)*cell*.18);g.lineTo(x+cell/2+Math.cos(a)*cell*.75,y+cell/2+Math.sin(a)*cell*.75);g.stroke()}
    g.restore();
    // el patio de manzana, con algún árbol
    const px=x+cw_,py=y+cw_,pw=cell-cw_*2;g.fillStyle=p.court;g.beginPath();g.roundRect(px,py,pw,pw,pw*.08);g.fill();
    g.fillStyle='rgba(0,0,0,.25)';g.fillRect(px,py,pw,pw*.12);
    for(let q=0;q<2+Math.floor(r()*3);q++)tree(px+pw*(.25+r()*.5),py+pw*(.3+r()*.45),pw*.13);
  }
  return c;
}
function aereo(g,W,H,now,n){
  const p=P(),L=aereoLayout(W,H,now),{cols,rows,cell,st,ox,oy,gw,gh}=L,t=performance.now(),dpr=Math.min(3,devicePixelRatio||1);
  const bk=[Math.round(W),Math.round(H),now.getHours(),now.getMinutes(),face,color].join('|');
  if(city.bgKey!==bk){city.bgKey=bk;city.bg=aereoStatic(W,H,L,p,dpr)}
  g.drawImage(city.bg,0,0,W,H);
  const sx=k=>ox+k*(cell+st)+st/2,sy=k=>oy+k*(cell+st)+st/2,carL=st*.5,carW=st*.25,gap=carL*.45,vmax=st*2.6,acc=st*1.6,brk=st*3.5;
  const key=[Math.round(W),Math.round(H),cols].join('x');
  if(city.key!==key){   // reparto inicial de los coches: muchos por calle
    city.key=key;city.lanes=[];const r=rng(4);
    for(let j=0;j<=rows;j++)for(const dir of [1,-1]){const len=gw,cars=[];const nn=Math.floor(len/(carL+gap)*(.25+r()*.25));for(let k=0;k<nn;k++)cars.push({p:r()*len,v:0,c:r()});city.lanes.push({ax:'h',idx:j,dir,cars,len})}
    for(let k=0;k<=cols;k++)for(const dir of [1,-1]){const len=gh,cars=[];const nn=Math.floor(len/(carL+gap)*(.25+r()*.25));for(let q=0;q<nn;q++)cars.push({p:r()*len,v:0,c:r()});city.lanes.push({ax:'v',idx:k,dir,cars,len})}
    city.peds=[];city.last=t;
  }
  const dt=Math.min(.08,(t-city.last)/1000);city.last=t;
  const ph=light(t);
  // cada coche: acelera hasta su velocidad; frena para no pasar la línea de detención con el semáforo cerrado y para no chocar con el de delante
  for(const lane of city.lanes){
    const crosses=lane.ax==='h'?Array.from({length:cols+1},(_,k)=>sx(k)-ox):Array.from({length:rows+1},(_,j)=>sy(j)-oy);
    lane.cars.sort((a,b)=>(a.p-b.p)*lane.dir);
    const green=ph===lane.ax;
    for(let q=lane.cars.length-1;q>=0;q--){const c=lane.cars[q];let allow=vmax;
      if(!green){let d=null;for(const cx of crosses){const dd=(cx-c.p)*lane.dir-st*.7;if(dd>-st*.05&&(d==null||dd<d))d=dd}if(d!=null&&d<st*3)allow=Math.min(allow,Math.sqrt(2*brk*Math.max(0,d)))}
      const ahead=lane.cars[q+1]||(lane.cars.length>1?{p:lane.cars[0].p+lane.len*lane.dir}:null);
      if(ahead){const gp=(ahead.p-c.p)*lane.dir-carL-gap;allow=Math.min(allow,Math.sqrt(2*brk*Math.max(0,gp)))}
      c.v=Math.min(c.v+acc*dt,allow);c.p+=c.v*lane.dir*dt;
      if(lane.dir>0&&c.p>lane.len)c.p-=lane.len;if(lane.dir<0&&c.p<0)c.p+=lane.len}
  }
  for(const lane of city.lanes){const off=st*.22*lane.dir;
    for(const c of lane.cars){const x=lane.ax==='h'?ox+c.p:sx(lane.idx)+off,y=lane.ax==='h'?sy(lane.idx)+off:oy+c.p;
      if(x<ox+st*.3||x>ox+gw-st*.3||y<oy+st*.3||y>oy+gh-st*.3)continue;
      g.save();g.translate(x,y);if(lane.ax==='v')g.rotate(TAU/4);if(lane.dir<0)g.rotate(Math.PI);
      const col=c.c<.3?'#e8e8ea':c.c<.45?'#1f2a44':c.c<.58?'#c8312b':c.c<.72?'#3a3d43':c.c<.82?'#2f6fbf':c.c<.9?'#9aa0a8':'#f0c33c';
      g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.roundRect(-carL/2+1,-carW/2+1.5,carL,carW,carW*.3);g.fill();
      g.fillStyle=col;g.beginPath();g.roundRect(-carL/2,-carW/2,carL,carW,carW*.32);g.fill();
      g.fillStyle='rgba(15,22,35,.85)';g.fillRect(carL*.06,-carW*.36,carL*.17,carW*.72);g.fillRect(-carL*.3,-carW*.36,carL*.13,carW*.72);
      g.fillStyle='rgba(255,255,255,.18)';g.fillRect(-carL*.12,-carW*.38,carL*.16,carW*.76);
      if(c.v<st*.25){g.fillStyle='#ff3b2f';g.fillRect(-carL/2,-carW*.42,carL*.07,carW*.22);g.fillRect(-carL/2,carW*.2,carL*.07,carW*.22)}
      g.restore()}}
  // semáforos en cada esquina: el de cada calle, verde, ámbar o rojo
  const q=t%CYCLE,amberH=q>=6500&&q<8000,amberV=q>=16500&&q<18000;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){const x=sx(k),y=sy(j),rr=Math.max(1.6,st*.09);
    const cH=ph==='h'?(amberH?'#ffb000':'#3dff7a'):'#ff3b2f',cV=ph==='v'?(amberV?'#ffb000':'#3dff7a'):'#ff3b2f';
    for(const [dx,dy,col] of [[-.62,-.62,cH],[.62,.62,cH],[.62,-.62,cV],[-.62,.62,cV]]){g.fillStyle='#111';g.beginPath();g.arc(x+dx*st,y+dy*st,rr*1.5,0,TAU);g.fill();g.fillStyle=col;g.beginPath();g.arc(x+dx*st,y+dy*st,rr,0,TAU);g.fill()}}
  // peatones: cruzan una calle cuando sus coches tienen rojo
  if(city.peds.length<40&&Math.random()<dt*8){const k=Math.floor(Math.random()*(cols+1)),j=Math.floor(Math.random()*(rows+1)),ax=Math.random()<.5?'h':'v';
    const n_=1+Math.floor(Math.random()*3);for(let z=0;z<n_;z++)city.peds.push({k,j,ax,f:-z*.12,side:Math.random()<.5?1:-1,c:Math.random()})}
  city.peds=city.peds.filter(pd=>pd.f<=1.05);
  for(const pd of city.peds){const can=ph!==pd.ax&&ph!=='r'||ph==='r'&&pd.f>0;if(can||pd.f>0&&pd.f<1)pd.f+=dt*.32;
    const x=sx(pd.k),y=sy(pd.j),pr=Math.max(1.4,st*.08),u=Math.max(0,Math.min(1,pd.f)),o=st*.66*pd.side;
    const X=pd.ax==='h'?x+o:x-st*.5+u*st,Y=pd.ax==='h'?y-st*.5+u*st:y+o;
    if(pd.f<0)continue;g.fillStyle=pd.c<.5?'#ffd28a':pd.c<.8?'#9fd0ff':'#ff9fb0';g.beginPath();g.arc(X,Y,pr,0,TAU);g.fill()}
  if(n)nightTint(g,W,H);
  return true;
}

/* ---------- 21 · geometría: cada cifra se construye con rectas y arcos acotados; al cambiar el minuto, se traza de nuevo ---------- */
// cada cifra en una caja de 1 × 1,6 («50 × 80»): arcos (centro, radio, ángulos en el sentido de las agujas) y rectas;
// lo marcado con «cons» es sólo construcción (no forma parte del perfil)
const GEO=(()=>{const P_=Math.PI,A=(x,y,r,a0,a1,cons)=>({t:'arc',c:[x,y],r,a0,a1,cons}),Lb=(x0,y0,x1,y1)=>({t:'line',a:[x0,y0],b:[x1,y1]});
  const c45=Math.cos(P_/4)*.5,on=(cx,cy,r,deg)=>[cx+r*Math.cos(deg*P_/180),cy+r*Math.sin(deg*P_/180)];
  const p6=on(.5,1.12,.48,205),p9=on(.5,.48,.48,25),p5=on(.5,1.12,.48,212);
  return {
    0:[A(.5,.5,.5,P_,2*P_),Lb(1,.5,1,1.1),A(.5,1.1,.5,0,P_),Lb(0,1.1,0,.5)],
    1:[A(.58,0,.48,0,2*P_,1),Lb(.58,0,.58,1.6),Lb(.58,0,.22,.32),Lb(.3,1.6,.86,1.6)],
    2:[A(.5,.5,.5,P_,2.25*P_),Lb(.5+c45,.5+c45,0,1.6),Lb(0,1.6,1,1.6)],
    3:[A(.5,.38,.38,1.05*P_,2.5*P_),A(.5,1.14,.46,1.5*P_,2.95*P_)],
    4:[A(.74,1.12,.26,0,2*P_,1),Lb(.74,1.6,.74,0),Lb(.74,0,0,1.12),Lb(0,1.12,1,1.12)],
    5:[Lb(.92,0,.12,0),Lb(.12,0,p5[0],p5[1]),A(.5,1.12,.48,1.18*P_,2.9*P_)],
    6:[A(.5,1.12,.48,0,2*P_),Lb(p6[0],p6[1],.62,0)],
    7:[A(1,0,.36,0,2*P_,1),Lb(0,0,1,0),Lb(1,0,.3,1.6)],
    8:[A(.5,.38,.38,0,2*P_),A(.5,1.14,.46,0,2*P_)],
    9:[A(.5,.48,.48,0,2*P_),Lb(p9[0],p9[1],.38,1.6)],
  }})();
const geo={key:'',t0:0};
function geometria(g,W,H,now,n){
  const pp=P(),p=n?{bg:[n.bg,n.bg],grid:'rgba(168,38,28,',cons:n.dim,lab:n.dim,ink:n.ink,node:n.ink,glow:false}:pp,land=W>H,hh=pad(now.getHours()),mm=pad(now.getMinutes());
  // el trazado: 0 → 1 en 3 s tras cada cambio de minuto (construcción primero, perfil después)
  const key=hh+mm+W;if(geo.key!==key){geo.key=key;geo.t0=performance.now()}
  const pr=W<300?1:Math.min(1,(performance.now()-geo.t0)/3200),pc=Math.min(1,pr/.6),pd=Math.max(0,(pr-.55)/.45);
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,p.bg[0]);bg.addColorStop(1,p.bg[1]);g.fillStyle=bg;g.fillRect(0,0,W,H);
  if(p.chalk){const r=rng(3);for(let i=0;i<3000;i++){g.fillStyle=`rgba(255,255,255,${r()*.035})`;g.fillRect(r()*W,r()*H,1+r()*2,1)}}
  const u=Math.min(W,H)/40;g.lineWidth=1;
  for(let x=0;x<W;x+=u){g.strokeStyle=p.grid+(Math.round(x/u)%5?'.06)':'.12)');g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  for(let y=0;y<H;y+=u){g.strokeStyle=p.grid+(Math.round(y/u)%5?'.06)':'.12)');g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  const gapD=.38,colon=.5;let S,places=[];
  if(land){const tw=4+gapD*2+colon*2;S=Math.min(W*.86/tw,H*.62/1.6);const x0=(W-tw*S)/2,y0=(H-1.6*S)/2-H*.03;
    places=[[hh[0],x0,y0],[hh[1],x0+(1+gapD)*S,y0],[':',x0+(2+gapD+colon*.5)*S,y0],[mm[0],x0+(2+gapD+colon*2)*S,y0],[mm[1],x0+(3+gapD*2+colon*2)*S,y0]]}
  else{S=Math.min(W*.78/(2+gapD),H*.36/1.6);const x0=(W-(2+gapD)*S)/2,y1=Math.max(H*.08,(W<300?0:safeTop())+u*2.6),y2=y1+1.6*S+H*.09;
    places=[[hh[0],x0,y1],[hh[1],x0+(1+gapD)*S,y1],[mm[0],x0,y2],[mm[1],x0+(1+gapD)*S,y2]]}
  const mmv=v=>Math.round(v*50);
  g.font=`700 ${u*.62}px ${FONT}`;g.textBaseline='middle';
  const node=(x,y)=>{g.fillStyle=p.bg[1];g.strokeStyle=p.node;g.lineWidth=1.2;g.beginPath();g.arc(x,y,u*.22,0,TAU);g.fill();g.stroke()};
  const label=(t,x,y,ang=0)=>{g.save();g.translate(x,y);g.rotate(ang);g.font=`700 ${u*.62}px ${FONT}`;const w=g.measureText(t).width;g.fillStyle=p.bg[0];g.globalAlpha=.85*pc;g.fillRect(-w/2-3,-u*.42,w+6,u*.84);g.globalAlpha=pc;g.fillStyle=p.lab;g.textAlign='center';g.fillText(t,0,0);g.restore()};
  // guías de cada fila
  g.globalAlpha=pc;
  for(const y0 of [...new Set(places.map(q=>q[2]))])for(const [f,lab] of [[0,'0'],[.8,'40'],[1.6,'80']]){const y=y0+f*S;g.strokeStyle=p.cons;g.lineWidth=1;g.setLineDash([u*.6,u*.4]);g.beginPath();g.moveTo(0,y);g.lineTo(W*pc,y);g.stroke();g.setLineDash([]);g.fillStyle=p.lab;g.textAlign='left';g.fillText(lab,u*.4,y-u*.5)}
  // la construcción: circunferencias con su centro y su radio o diámetro, rectas prolongadas con sus ángulos
  for(const [d,x0,y0] of places){
    if(d===':'){for(const fy of [.55,1.15]){const cx=x0+colon*.5*S,cy=y0+fy*S,r=S*.09;g.strokeStyle=p.cons;g.beginPath();g.arc(cx,cy,r*2,0,TAU*pc);g.stroke();label('Ø 9',cx+r*3.4,cy)}continue}
    for(const e of GEO[d]){
      g.strokeStyle=p.cons;g.lineWidth=Math.max(1,u*.07);
      if(e.t==='arc'){const cx=x0+e.c[0]*S,cy=y0+e.c[1]*S,r=e.r*S;
        g.beginPath();g.arc(cx,cy,r,e.a0,e.a0+TAU*pc);g.stroke();
        g.beginPath();g.moveTo(cx-u*.6,cy);g.lineTo(cx+u*.6,cy);g.moveTo(cx,cy-u*.6);g.lineTo(cx,cy+u*.6);g.stroke();
        if(e.a1-e.a0>=TAU-1e-6){g.setLineDash([u*.3,u*.25]);g.beginPath();g.moveTo(cx-r,cy);g.lineTo(cx+r,cy);g.stroke();g.setLineDash([]);label(`${e.cons?'R':'Ø'} ${mmv(e.cons?e.r:e.r*2)}`,cx+r*.5,cy-u*.65)}
        else{const ex=cx+Math.cos(e.a0)*r,ey=cy+Math.sin(e.a0)*r;g.beginPath();g.moveTo(cx,cy);g.lineTo(ex,ey);g.stroke();node(ex,ey);label(`R ${mmv(e.r)}`,(cx+ex)/2,(cy+ey)/2-u*.55);
          node(cx+Math.cos(e.a1)*r,cy+Math.sin(e.a1)*r)}
      }else{const ax=x0+e.a[0]*S,ay=y0+e.a[1]*S,bx=x0+e.b[0]*S,by=y0+e.b[1]*S,dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy),k=Math.max(W,H)*2/len*pc;
        g.setLineDash([u*.5,u*.35]);g.beginPath();g.moveTo(ax-dx*k,ay-dy*k);g.lineTo(bx+dx*k,by+dy*k);g.stroke();g.setLineDash([]);
        node(ax,ay);node(bx,by);
        if(Math.abs(dx)>1&&Math.abs(dy)>1){const a=Math.round(Math.atan2(Math.abs(dy),Math.abs(dx))*180/Math.PI);label(`${a}°`,(ax+bx)/2+u*1.2,(ay+by)/2)}}
    }
  }
  // cotas de la primera cifra
  const [,fx,fy]=places[0];g.strokeStyle=p.lab;g.lineWidth=1;
  const dim=(x1,y1,x2,y2,t,ang)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();for(const [x,y] of [[x1,y1],[x2,y2]]){g.beginPath();g.moveTo(x-4,y+4);g.lineTo(x+4,y-4);g.stroke()}label(t,(x1+x2)/2,(y1+y2)/2,ang)};
  dim(fx-u*1.4,fy,fx-u*1.4,fy+1.6*S,'80',-Math.PI/2);dim(fx,fy+1.6*S+u*1.4,fx+S,fy+1.6*S+u*1.4,'50',0);
  g.globalAlpha=1;
  // el perfil de cada cifra, trazado por encima
  if(pd>0){g.strokeStyle=p.ink;g.lineWidth=S*.075;g.lineCap='round';g.lineJoin='round';if(p.glow){g.shadowColor=p.ink;g.shadowBlur=S*.05}
    for(const [d,x0,y0] of places){if(d===':'){g.fillStyle=p.ink;g.globalAlpha=pd;for(const fy2 of [.55,1.15]){g.beginPath();g.arc(x0+colon*.5*S,y0+fy2*S,S*.09,0,TAU);g.fill()}g.globalAlpha=1;continue}
      for(const e of GEO[d]){if(e.cons)continue;g.beginPath();
        if(e.t==='arc')g.arc(x0+e.c[0]*S,y0+e.c[1]*S,e.r*S,e.a0,e.a0+(e.a1-e.a0)*pd);
        else{const ax=x0+e.a[0]*S,ay=y0+e.a[1]*S;g.moveTo(ax,ay);g.lineTo(ax+(e.b[0]-e.a[0])*S*pd,ay+(e.b[1]-e.a[1])*S*pd)}
        g.stroke()}}
    g.shadowBlur=0;g.lineCap='butt'}
  g.fillStyle=p.lab;g.textAlign='right';g.font=`700 ${u*.72}px ${FONT}`;g.fillText(`ONDA · TRAZADO DE CIFRAS · ${dateTx(now).toUpperCase()}`,W-u*.8,H-u*1.1);
  return pr<1;   // mientras se traza, hace falta animar
}

/* ---------- 22 · fachada: una foto del mismo edificio apagado y encendido; cada minuto se enciende una ventana más ---------- */
// las dos fotos (941 × 1672) y el recuadro de cada una de sus 60 ventanas, de arriba abajo y de izquierda a derecha
const FAC={w:941,h:1672,win:[[76,423,49,63],[157,425,49,88],[240,425,49,88],[322,425,49,88],[404,425,49,88],[488,425,48,88],[569,425,50,88],[655,425,46,88],[734,425,51,88],[816,423,49,63],[77,581,46,65],[158,581,50,65],[240,581,48,65],[322,581,49,65],[407,581,44,65],[487,581,49,65],[569,581,49,65],[653,581,48,65],[739,581,45,65],[816,581,49,65],[77,738,48,59],[152,736,53,84],[241,736,48,84],[323,736,49,84],[407,736,46,84],[488,736,47,84],[570,736,51,84],[659,736,42,84],[734,736,54,84],[819,738,47,59],[75,895,49,63],[157,895,49,63],[239,895,50,63],[321,895,49,63],[405,895,49,63],[488,895,48,63],[570,895,49,63],[652,895,48,63],[734,895,48,63],[816,895,49,63],[75,1045,50,68],[157,1047,49,97],[241,1047,48,97],[322,1047,49,97],[404,1047,44,97],[487,1047,50,97],[571,1047,50,97],[652,1047,49,97],[733,1047,54,97],[816,1045,52,68],[75,1208,49,64],[157,1208,50,64],[233,1208,56,64],[321,1208,48,64],[404,1208,49,64],[487,1208,48,64],[569,1208,50,64],[653,1208,49,64],[735,1208,56,64],[817,1208,51,64]],sky:'#29547e',road:'#2a2620',plate:[415,1326,110,26],off:null,on:null,ready:0,cache:null,ckey:''};
function facLoad(){if(FAC.off)return;const L=(src,k)=>{const im=new Image();im.onload=()=>{FAC.ready++;acc=1};im.src=src;FAC[k]=im};L('fachada/apagada.jpg','off');L('fachada/encendida.jpg','on')}
// el margen de arriba que reserva el teléfono (cámara, isla dinámica), por orientación
const SAFE={};
function safeTop(){const k=innerWidth>innerHeight?'h':'v';if(SAFE[k]==null){const d=document.createElement('div');d.style.cssText='position:fixed;top:0;padding-top:env(safe-area-inset-top);visibility:hidden;pointer-events:none';document.body.append(d);SAFE[k]=parseFloat(getComputedStyle(d).paddingTop)||0;d.remove()}return SAFE[k]}
// las ventanas encendidas: tantas como minutos; cada 15 s se apaga una y se enciende otra (la gente entra y sale de las habitaciones)
function facLights(t){
  const pick=(from)=>from[Math.floor(Math.random()*from.length)];
  if(FAC.hour!==t.H){FAC.hour=t.H;FAC.lit=new Set();FAC.step=null}   // hora nueva: el edificio empieza a oscuras
  const all=[...Array(60).keys()];
  while(FAC.lit.size<t.M)FAC.lit.add(pick(all.filter(i=>!FAC.lit.has(i))));
  while(FAC.lit.size>t.M)FAC.lit.delete(pick([...FAC.lit]));
  const step=Math.floor(Date.now()/15000);
  if(FAC.step!==step){if(FAC.step!=null&&t.M>0&&t.M<60){FAC.lit.delete(pick([...FAC.lit]));FAC.lit.add(pick(all.filter(i=>!FAC.lit.has(i))))}FAC.step=step}
  return [...FAC.lit].sort((a,b)=>a-b);
}
function fachada(g,W,H,now,n){
  const p=P(),land=W>H,t=T(now);facLoad();
  // fuera de la foto: el cielo arriba y la calle abajo, del color de la propia foto
  g.fillStyle='#16304f';g.fillRect(0,0,W,H);
  // la foto: en vertical, a todo el ancho y apoyada abajo; en horizontal, a toda la altura y a la izquierda
  const sc=land?H/FAC.h:Math.min(W/FAC.w,H/FAC.h),dw=FAC.w*sc,dh=FAC.h*sc,dx=land?W*.03:(W-dw)/2,dy=land?0:H-dh;
  // de fondo, la misma foto muy difuminada y algo oscurecida: los bordes de la foto se funden con ella
  if(FAC.ready>=2){
    if(!land){g.drawImage(FAC.off,0,0,FAC.w,3,0,0,W,H*.6);const tg=g.createLinearGradient(0,0,0,H*.6);tg.addColorStop(0,'rgba(5,10,24,.55)');tg.addColorStop(1,'rgba(5,10,24,0)');g.fillStyle=tg;g.fillRect(0,0,W,H*.6)}
    else{const sg=g.createLinearGradient(0,0,0,H);sg.addColorStop(0,'#1d3f69');sg.addColorStop(.55,'#183251');sg.addColorStop(.85,'#1b1f27');sg.addColorStop(1,'#2a2620');g.fillStyle=sg;g.fillRect(0,0,W,H)}
    if(p.veil){g.fillStyle=`rgba(5,10,25,${p.veil})`;g.fillRect(0,0,W,H)}}
  if(FAC.ready<2){g.fillStyle='rgba(255,255,255,.6)';g.font=`600 ${Math.min(W,H)*.04}px ${FONT}`;g.textAlign='center';g.fillText('Cargando la fachada…',W/2,H/2);return true}
  // la imagen del minuto se compone una vez: la foto apagada y, encima, las ventanas encendidas (con el borde suavizado)
  const lit=facLights(t),key=[lit.join(','),t.M,Math.round(dw),Math.round(dh),color,land].join('|');
  if(FAC.ckey!==key){FAC.ckey=key;const dpr=Math.min(3,devicePixelRatio||1),c=FAC.cache||document.createElement('canvas');FAC.cache=c;c.width=Math.round(dw*dpr);c.height=Math.round(dh*dpr);
    const x=c.getContext('2d');x.setTransform(dpr*sc,0,0,dpr*sc,0,0);x.drawImage(FAC.off,0,0);
    if(p.veil){x.fillStyle=`rgba(5,10,25,${p.veil})`;x.fillRect(0,0,FAC.w,FAC.h)}
    for(const k of lit){const [wx,wy,ww,wh]=FAC.win[k];
      for(const [ins,al] of [[0,.4],[1,.7],[2,1]]){x.globalAlpha=al;x.drawImage(FAC.on,wx+ins,wy+ins,ww-ins*2,wh-ins*2,wx+ins,wy+ins,ww-ins*2,wh-ins*2)}}
    x.globalAlpha=1;
    // la hora en el panel iluminado sobre el portal
    const [px,py,pw,ph]=FAC.plate;x.fillStyle='rgba(20,14,8,.85)';x.fillRect(px,py,pw,ph);x.shadowColor='rgba(255,190,100,.9)';x.shadowBlur=8;x.fillStyle='#ffd590';x.font=`800 ${ph*.8}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(`${t.H}:${pad(t.M)}`,px+pw/2,py+ph*.56);x.shadowBlur=0;
    // los bordes, fundidos: arriba en vertical; a los lados en horizontal
    x.globalCompositeOperation='destination-in';
    if(land){const gx=x.createLinearGradient(0,0,FAC.w,0);gx.addColorStop(0,'rgba(0,0,0,0)');gx.addColorStop(.04,'#000');gx.addColorStop(.92,'#000');gx.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gx;x.fillRect(0,0,FAC.w,FAC.h)}
    else{const gy=x.createLinearGradient(0,0,0,FAC.h);gy.addColorStop(0,'rgba(0,0,0,0)');gy.addColorStop(.07,'#000');gy.addColorStop(1,'#000');x.fillStyle=gy;x.fillRect(0,0,FAC.w,FAC.h)}
    x.globalCompositeOperation='source-over';
  }
  g.drawImage(FAC.cache,dx,dy,dw,dh);
  // la hora grande en el cielo (en horizontal, a la derecha del edificio)
  g.fillStyle='rgba(255,255,255,.93)';g.textBaseline='middle';
  if(land){const tx=dx+dw+(W-dx-dw)/2;g.textAlign='center';g.font=`200 ${Math.min(H*.28,(W-dx-dw)*.36)}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,tx,H*.4);
    g.font=`600 ${H*.05}px ${FONT}`;g.fillStyle='rgba(255,255,255,.7)';g.fillText(dateTx(now),tx,H*.58);g.font=`600 ${H*.04}px ${FONT}`;g.fillText(`${t.M} de 60 ventanas encendidas`,tx,H*.66)}
  else{
    // por debajo de la cámara del teléfono, y sin pisar el tejado
    const top=dy+dh*.16,fs=Math.min(W*.2,top*.5),sa=W<300?0:safeTop(),ty=Math.min(Math.max(top*.42,sa+fs*.62+8),top-fs*.85);
    g.textAlign='center';g.font=`200 ${fs}px ${FONT}`;g.fillText(`${t.H}:${pad(t.M)}`,W/2,ty);
    g.font=`600 ${Math.min(W*.038,top*.1)}px ${FONT}`;g.fillStyle='rgba(255,255,255,.7)';g.fillText(dateTx(now),W/2,ty+fs*.6)}
  bandBg=FAC.road;
  if(n)nightTint(g,W,H);
}

/* ---------- 23 · esqueleto de lujo (diseño propio): puentes antracita, ruedas de oro, tourbillon y anillo de zafiro ---------- */
function metalFill(g,x0,y0,x1,y1,m){const l=g.createLinearGradient(x0,y0,x1,y1);l.addColorStop(0,m[0]);l.addColorStop(.45,m[1]);l.addColorStop(.55,m[0]);l.addColorStop(1,m[2]);return l}
function jewel(g,x,y,r){g.save();g.fillStyle='#2a0006';g.beginPath();g.arc(x,y,r*1.25,0,TAU);g.fill();const jg=g.createRadialGradient(x-r*.35,y-r*.35,r*.1,x,y,r);jg.addColorStop(0,'#ff8aa0');jg.addColorStop(.4,'#e0103a');jg.addColorStop(1,'#5a0012');g.fillStyle=jg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.arc(x-r*.35,y-r*.35,r*.22,0,TAU);g.fill();g.restore()}
function screw(g,x,y,r,a,c){g.save();const sg=g.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);sg.addColorStop(0,c[0]);sg.addColorStop(1,c[1]);g.fillStyle=sg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=r*.28;g.beginPath();g.moveTo(x-Math.cos(a)*r*.75,y-Math.sin(a)*r*.75);g.lineTo(x+Math.cos(a)*r*.75,y+Math.sin(a)*r*.75);g.stroke();g.restore()}
// una rueda: llanta con dientes, radios curvos y eje con rubí
function wheel(g,x,y,r,teeth,spokes,ang,p,hub=true){
  g.save();g.translate(x,y);g.rotate(ang);
  g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=r*.12;g.shadowOffsetX=r*.04;g.shadowOffsetY=r*.06;
  const mf=metalFill(g,-r,-r,r,r,p.metal);g.fillStyle=mf;
  // dientes
  g.beginPath();const tw=TAU/teeth;for(let k=0;k<teeth;k++){const a=k*tw;g.lineTo(Math.cos(a-tw*.28)*r*.92,Math.sin(a-tw*.28)*r*.92);g.lineTo(Math.cos(a-tw*.12)*r,Math.sin(a-tw*.12)*r);g.lineTo(Math.cos(a+tw*.12)*r,Math.sin(a+tw*.12)*r);g.lineTo(Math.cos(a+tw*.28)*r*.92,Math.sin(a+tw*.28)*r*.92)}g.closePath();
  g.arc(0,0,r*.8,0,TAU,true);g.fill();g.shadowColor='transparent';
  // radios curvos
  g.strokeStyle=mf;g.lineWidth=r*.09;g.lineCap='round';for(let k=0;k<spokes;k++){const a=k*TAU/spokes;g.beginPath();g.moveTo(Math.cos(a)*r*.18,Math.sin(a)*r*.18);g.quadraticCurveTo(Math.cos(a+.5)*r*.5,Math.sin(a+.5)*r*.5,Math.cos(a+.25)*r*.82,Math.sin(a+.25)*r*.82);g.stroke()}
  g.fillStyle=mf;g.beginPath();g.arc(0,0,r*.22,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(.6,r*.015);g.beginPath();g.arc(0,0,r*.8,0,TAU);g.stroke();
  g.restore();if(hub)jewel(g,x,y,r*.09);
}
function jewel(g,x,y,r){g.save();g.fillStyle='#2a0006';g.beginPath();g.arc(x,y,r*1.25,0,TAU);g.fill();const jg=g.createRadialGradient(x-r*.35,y-r*.35,r*.1,x,y,r);jg.addColorStop(0,'#ff8aa0');jg.addColorStop(.4,'#e0103a');jg.addColorStop(1,'#5a0012');g.fillStyle=jg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.arc(x-r*.35,y-r*.35,r*.22,0,TAU);g.fill();g.restore()}
function screw(g,x,y,r,a,c){g.save();const sg=g.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);sg.addColorStop(0,c[0]);sg.addColorStop(1,c[1]);g.fillStyle=sg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=r*.28;g.beginPath();g.moveTo(x-Math.cos(a)*r*.75,y-Math.sin(a)*r*.75);g.lineTo(x+Math.cos(a)*r*.75,y+Math.sin(a)*r*.75);g.stroke();g.restore()}
// una rueda: llanta con dientes, radios curvos y eje con rubí
function wheel(g,x,y,r,teeth,spokes,ang,p,hub=true){
  g.save();g.translate(x,y);g.rotate(ang);
  g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=r*.12;g.shadowOffsetX=r*.04;g.shadowOffsetY=r*.06;
  const mf=metalFill(g,-r,-r,r,r,p.metal);g.fillStyle=mf;
  // dientes
  g.beginPath();const tw=TAU/teeth;for(let k=0;k<teeth;k++){const a=k*tw;g.lineTo(Math.cos(a-tw*.28)*r*.92,Math.sin(a-tw*.28)*r*.92);g.lineTo(Math.cos(a-tw*.12)*r,Math.sin(a-tw*.12)*r);g.lineTo(Math.cos(a+tw*.12)*r,Math.sin(a+tw*.12)*r);g.lineTo(Math.cos(a+tw*.28)*r*.92,Math.sin(a+tw*.28)*r*.92)}g.closePath();
  g.arc(0,0,r*.8,0,TAU,true);g.fill();g.shadowColor='transparent';
  // radios curvos
  g.strokeStyle=mf;g.lineWidth=r*.09;g.lineCap='round';for(let k=0;k<spokes;k++){const a=k*TAU/spokes;g.beginPath();g.moveTo(Math.cos(a)*r*.18,Math.sin(a)*r*.18);g.quadraticCurveTo(Math.cos(a+.5)*r*.5,Math.sin(a+.5)*r*.5,Math.cos(a+.25)*r*.82,Math.sin(a+.25)*r*.82);g.stroke()}
  g.fillStyle=mf;g.beginPath();g.arc(0,0,r*.22,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(.6,r*.015);g.beginPath();g.arc(0,0,r*.8,0,TAU);g.stroke();
  g.restore();if(hub)jewel(g,x,y,r*.09);
}
function screw(g,x,y,r,a,c){g.save();const sg=g.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);sg.addColorStop(0,c[0]);sg.addColorStop(1,c[1]);g.fillStyle=sg;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=r*.28;g.beginPath();g.moveTo(x-Math.cos(a)*r*.75,y-Math.sin(a)*r*.75);g.lineTo(x+Math.cos(a)*r*.75,y+Math.sin(a)*r*.75);g.stroke();g.restore()}
// una rueda: llanta con dientes, radios curvos y eje con rubí
function wheel(g,x,y,r,teeth,spokes,ang,p,hub=true){
  g.save();g.translate(x,y);g.rotate(ang);
  g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=r*.12;g.shadowOffsetX=r*.04;g.shadowOffsetY=r*.06;
  const mf=metalFill(g,-r,-r,r,r,p.metal);g.fillStyle=mf;
  // dientes
  g.beginPath();const tw=TAU/teeth;for(let k=0;k<teeth;k++){const a=k*tw;g.lineTo(Math.cos(a-tw*.28)*r*.92,Math.sin(a-tw*.28)*r*.92);g.lineTo(Math.cos(a-tw*.12)*r,Math.sin(a-tw*.12)*r);g.lineTo(Math.cos(a+tw*.12)*r,Math.sin(a+tw*.12)*r);g.lineTo(Math.cos(a+tw*.28)*r*.92,Math.sin(a+tw*.28)*r*.92)}g.closePath();
  g.arc(0,0,r*.8,0,TAU,true);g.fill();g.shadowColor='transparent';
  // radios curvos
  g.strokeStyle=mf;g.lineWidth=r*.09;g.lineCap='round';for(let k=0;k<spokes;k++){const a=k*TAU/spokes;g.beginPath();g.moveTo(Math.cos(a)*r*.18,Math.sin(a)*r*.18);g.quadraticCurveTo(Math.cos(a+.5)*r*.5,Math.sin(a+.5)*r*.5,Math.cos(a+.25)*r*.82,Math.sin(a+.25)*r*.82);g.stroke()}
  g.fillStyle=mf;g.beginPath();g.arc(0,0,r*.22,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(.6,r*.015);g.beginPath();g.arc(0,0,r*.8,0,TAU);g.stroke();
  g.restore();if(hub)jewel(g,x,y,r*.09);
}
function wheel(g,x,y,r,teeth,spokes,ang,p,hub=true){
  g.save();g.translate(x,y);g.rotate(ang);
  g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=r*.12;g.shadowOffsetX=r*.04;g.shadowOffsetY=r*.06;
  const mf=metalFill(g,-r,-r,r,r,p.metal);g.fillStyle=mf;
  // dientes
  g.beginPath();const tw=TAU/teeth;for(let k=0;k<teeth;k++){const a=k*tw;g.lineTo(Math.cos(a-tw*.28)*r*.92,Math.sin(a-tw*.28)*r*.92);g.lineTo(Math.cos(a-tw*.12)*r,Math.sin(a-tw*.12)*r);g.lineTo(Math.cos(a+tw*.12)*r,Math.sin(a+tw*.12)*r);g.lineTo(Math.cos(a+tw*.28)*r*.92,Math.sin(a+tw*.28)*r*.92)}g.closePath();
  g.arc(0,0,r*.8,0,TAU,true);g.fill();g.shadowColor='transparent';
  // radios curvos
  g.strokeStyle=mf;g.lineWidth=r*.09;g.lineCap='round';for(let k=0;k<spokes;k++){const a=k*TAU/spokes;g.beginPath();g.moveTo(Math.cos(a)*r*.18,Math.sin(a)*r*.18);g.quadraticCurveTo(Math.cos(a+.5)*r*.5,Math.sin(a+.5)*r*.5,Math.cos(a+.25)*r*.82,Math.sin(a+.25)*r*.82);g.stroke()}
  g.fillStyle=mf;g.beginPath();g.arc(0,0,r*.22,0,TAU);g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(.6,r*.015);g.beginPath();g.arc(0,0,r*.8,0,TAU);g.stroke();
  g.restore();if(hub)jewel(g,x,y,r*.09);
}
function bridge(g,path,w,p){
  g.save();g.lineCap='round';g.lineJoin='round';
  g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=w*.7;g.shadowOffsetY=w*.3;g.strokeStyle=p.metal[2];g.lineWidth=w;g.stroke(path);g.shadowColor='transparent';
  // el bisel pulido: un borde brillante a cada lado
  const b=path.__bb;g.strokeStyle=p.edge;g.lineWidth=w;g.globalAlpha=.9;g.stroke(path);g.globalAlpha=1;
  // la cara de arriba, cepillada y algo más oscura que el bisel
  const mf=g.createLinearGradient(b[0],b[1],b[2],b[3]);mf.addColorStop(0,p.metal[1]);mf.addColorStop(.5,p.metal[2]);mf.addColorStop(1,p.metal[1]);
  g.strokeStyle=mf;g.lineWidth=w*.72;g.stroke(path);
  g.globalCompositeOperation='source-atop';g.strokeStyle='rgba(255,255,255,.06)';g.lineWidth=w*.04;for(let k=-4;k<=4;k++){g.save();g.translate(k*w*.06,k*w*.02);g.stroke(path);g.restore()}
  g.restore();
}
function P2(pts,bb){const p=new Path2D();p.moveTo(...pts[0]);for(let i=1;i<pts.length;i++){const q=pts[i];if(q.length===4)p.quadraticCurveTo(q[0],q[1],q[2],q[3]);else p.lineTo(...q)}p.__bb=bb;return p}
function tourbillon(g,W,H,now,pi=0){
  const p=TBPAL[pi],t=now.getHours()%12+now.getMinutes()/60,ms=performance.now(),secF=(now.getSeconds()+now.getMilliseconds()/1000)/60;
  const R=Math.min(W,H)*.46,cx=W/2,cy=H/2;
  g.fillStyle='#050506';g.fillRect(0,0,W,H);
  // la caja: bisel pulido
  const cs=g.createLinearGradient(cx-R*1.08,cy-R*1.08,cx+R*1.08,cy+R*1.08);cs.addColorStop(0,p.ring[0]);cs.addColorStop(.5,p.ring[1]);cs.addColorStop(1,p.ring[0]);
  g.save();g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=R*.1;g.fillStyle=cs;g.beginPath();g.arc(cx,cy,R*1.06,0,TAU);g.fill();g.restore();
  // el fondo del movimiento, oscuro y con perlado
  const pg=g.createRadialGradient(cx,cy,R*.1,cx,cy,R);pg.addColorStop(0,p.plate[0]);pg.addColorStop(1,p.plate[1]);g.fillStyle=pg;g.beginPath();g.arc(cx,cy,R*.98,0,TAU);g.fill();
  g.save();g.beginPath();g.arc(cx,cy,R*.98,0,TAU);g.clip();const r0=R*.045;for(let yy=-R;yy<R;yy+=r0*1.1)for(let xx=-R+((Math.round(yy/(r0*1.1))%2)?r0*.55:0);xx<R;xx+=r0*1.1){const x=cx+xx,y=cy+yy;const q=g.createRadialGradient(x-r0*.35,y-r0*.35,0,x,y,r0);q.addColorStop(0,'rgba(255,255,255,.09)');q.addColorStop(.6,'rgba(255,255,255,.02)');q.addColorStop(1,'rgba(0,0,0,.18)');g.fillStyle=q;g.beginPath();g.arc(x,y,r0,0,TAU);g.fill()}g.restore();
  // el barrilete a las 12, con el muelle real a la vista
  const bx=cx,by=cy-R*.46,br=R*.3;
  wheel(g,bx,by,br,72,5,-t/12*TAU*.3,p,false);
  g.save();g.translate(bx,by);g.strokeStyle='rgba(220,225,232,.55)';g.lineWidth=R*.006;g.beginPath();for(let a=0;a<TAU*5;a+=.05){const r=br*.22+a/(TAU*5)*br*.5;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();g.restore();
  jewel(g,bx,by,br*.07);
  // tren de ruedas: centro, tercera y cuarta (giran con proporciones de verdad)
  wheel(g,cx,cy,R*.24,80,4,t/12*TAU*12,p);
  wheel(g,cx+R*.34,cy+R*.16,R*.15,60,4,-secF*TAU*7.5,p);
  wheel(g,cx-R*.32,cy+R*.2,R*.13,56,4,secF*TAU*3,p);
  // los puentes (diseño propio): uno largo que abraza el barrilete y baja hacia la derecha, otro a la izquierda
  bridge(g,P2([[cx-R*.6,cy-R*.18],[cx-R*.48,cy-R*.72,cx,cy-R*.68],[cx+R*.48,cy-R*.62,cx+R*.55,cy-R*.1],[cx+R*.5,cy+R*.38]],[cx-R,cy-R,cx+R,cy+R]),R*.07,p);
  bridge(g,P2([[cx-R*.62,cy+R*.26],[cx-R*.36,cy+R*.06,cx,cy+R*.03],[cx+R*.3,cy+R*.0,cx+R*.42,cy+R*.16]],[cx-R,cy-R,cx+R,cy+R]),R*.06,p);
  for(const [x,y,a] of [[cx-R*.56,cy-R*.3,.3],[cx+R*.52,cy+R*.3,1.1],[cx-R*.56,cy+R*.22,2],[cx+R*.1,cy-R*.69,.7],[cx+R*.38,cy+R*.13,0]])screw(g,x,y,R*.026,a,p.screw);
  jewel(g,cx+R*.34,cy+R*.16,R*.018);jewel(g,cx-R*.32,cy+R*.2,R*.016);
  // el tourbillon a las 6: jaula que da una vuelta por minuto; dentro, el volante oscila y la espiral respira
  const tx=cx,ty=cy+R*.52,tr=R*.27;
  g.save();g.beginPath();g.arc(tx,ty,tr*1.08,0,TAU);g.fillStyle='#030304';g.fill();g.restore();
  const cage=secF*TAU,bal=Math.sin(ms/1000*TAU*3)*1.6;
  g.save();g.translate(tx,ty);
  // volante con sus tornillos de inercia
  g.save();g.rotate(bal);const vg=metalFill(g,-tr,-tr,tr,tr,p.metal);g.strokeStyle=vg;g.lineWidth=tr*.1;g.beginPath();g.arc(0,0,tr*.62,0,TAU);g.stroke();
  g.lineWidth=tr*.07;for(let k=0;k<3;k++){g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(k*TAU/3)*tr*.62,Math.sin(k*TAU/3)*tr*.62);g.stroke()}
  for(let k=0;k<8;k++)screw(g,Math.cos(k*TAU/8)*tr*.7,Math.sin(k*TAU/8)*tr*.7,tr*.05,k,p.screw);
  g.restore();
  // espiral
  g.strokeStyle='rgba(120,160,255,.75)';g.lineWidth=Math.max(.6,tr*.012);g.beginPath();const br2=1+Math.sin(ms/1000*TAU*3)*.06;for(let a=0;a<TAU*6;a+=.08){const r=tr*.08+a/(TAU*6)*tr*.4*br2;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();
  // la jaula: tres brazos en lira, que giran con los segundos
  g.rotate(cage);const cg=metalFill(g,-tr,-tr,tr,tr,p.metal);g.strokeStyle=cg;g.lineCap='round';g.lineWidth=tr*.09;
  for(let k=0;k<3;k++){g.save();g.rotate(k*TAU/3);g.beginPath();g.moveTo(0,-tr*.08);g.bezierCurveTo(tr*.35,-tr*.3,tr*.2,-tr*.85,0,-tr*.95);g.bezierCurveTo(-tr*.2,-tr*.85,-tr*.35,-tr*.3,0,-tr*.08);g.stroke();g.restore()}
  g.strokeStyle=cg;g.lineWidth=tr*.06;g.beginPath();g.arc(0,0,tr*.98,0,TAU);g.stroke();
  // la aguja de los segundos, en la propia jaula
  g.fillStyle=p.accent;g.beginPath();g.moveTo(0,-tr*1.08);g.lineTo(tr*.05,-tr*.92);g.lineTo(-tr*.05,-tr*.92);g.fill();
  g.restore();jewel(g,tx,ty,tr*.06);
  // puente del tourbillon
  bridge(g,P2([[tx-tr*1.2,ty+tr*.5],[tx,ty-tr*.5,tx+tr*1.2,ty+tr*.5]],[tx-tr*1.4,ty-tr,tx+tr*1.4,ty+tr]),R*.045,p);
  // escala de segundos alrededor de la jaula
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1;for(let k=0;k<60;k++){const a=k/60*TAU-TAU/4,r1=tr*1.12,r2=tr*(k%5?1.17:1.22);g.beginPath();g.moveTo(tx+Math.cos(a)*r1,ty+Math.sin(a)*r1);g.lineTo(tx+Math.cos(a)*r2,ty+Math.sin(a)*r2);g.stroke()}
  // anillo de capítulos (calado): índices aplicados y números romanos
  g.save();g.translate(cx,cy);
  g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=R*.004;g.beginPath();g.arc(0,0,R*.92,0,TAU);g.stroke();g.beginPath();g.arc(0,0,R*.86,0,TAU);g.stroke();
  for(let k=0;k<60;k++){g.save();g.rotate(k*TAU/60);g.fillStyle='rgba(255,255,255,.55)';g.fillRect(-R*.002,-R*.92,R*.004,R*(k%5?.025:.05));g.restore()}
  const ROM=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  g.font=`600 ${R*.075}px Georgia,'Times New Roman',serif`;g.textAlign='center';g.textBaseline='middle';
  for(let k=0;k<12;k++){if(k===6)continue;const a=k/12*TAU-TAU/4;const x=Math.cos(a)*R*.78,y=Math.sin(a)*R*.78;g.save();g.translate(x,y);g.rotate(a+TAU/4);g.fillStyle='rgba(0,0,0,.6)';g.fillText(ROM[k],R*.004,R*.006);g.fillStyle=p.ring[0];g.fillText(ROM[k],0,0);g.restore()}
  g.restore();
  // agujas caladas: contorno pulido, hueco por dentro
  const hand=(a,len,w)=>{g.save();g.translate(cx,cy);g.rotate(a);g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=R*.03;g.shadowOffsetY=R*.015;
    const pth=new Path2D();pth.moveTo(0,-len);pth.lineTo(w,-len*.55);pth.lineTo(w*.45,R*.08);pth.lineTo(-w*.45,R*.08);pth.lineTo(-w,-len*.55);pth.closePath();
    g.strokeStyle=p.hand;g.lineWidth=R*.016;g.lineJoin='round';g.stroke(pth);g.shadowColor='transparent';g.fillStyle='rgba(255,255,255,.06)';g.fill(pth);
    g.fillStyle=p.hand;g.beginPath();g.moveTo(0,-len);g.lineTo(w*.35,-len*.85);g.lineTo(-w*.35,-len*.85);g.fill();g.restore()};
  hand(t/12*TAU,R*.5,R*.042);hand(now.getMinutes()/60*TAU+secF*TAU/60,R*.8,R*.032);
  g.fillStyle=p.hand;g.beginPath();g.arc(cx,cy,R*.03,0,TAU);g.fill();jewel(g,cx,cy,R*.012);
  // cristal de zafiro: un reflejo
  g.save();g.beginPath();g.arc(cx,cy,R*.98,0,TAU);g.clip();const sh=g.createLinearGradient(cx-R,cy-R,cx+R*.2,cy+R*.2);sh.addColorStop(0,'rgba(255,255,255,.14)');sh.addColorStop(.35,'rgba(255,255,255,.02)');sh.addColorStop(.36,'rgba(255,255,255,0)');g.fillStyle=sh;g.fillRect(cx-R,cy-R,2*R,2*R);g.restore();
  return true;
}
function goldGrad(g,x0,y0,x1,y1,c){const l=g.createLinearGradient(x0,y0,x1,y1);l.addColorStop(0,c[0]);l.addColorStop(.3,c[1]);l.addColorStop(.5,c[0]);l.addColorStop(.75,c[2]);l.addColorStop(1,c[1]);return l}
function luxTourbillon(g,W,H,now,pi=0){
  const p=LXPAL[pi],ms=performance.now(),sec=now.getSeconds()+now.getMilliseconds()/1000;
  const R=Math.min(W,H)*.45,cx=W/2,cy=H/2;
  g.fillStyle='#070707';g.fillRect(0,0,W,H);
  // la caja: oro pulido con un reflejo
  g.save();g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=R*.12;g.shadowOffsetY=R*.03;g.fillStyle=goldGrad(g,cx-R,cy-R,cx+R,cy+R,p.gold);g.beginPath();g.arc(cx,cy,R*1.08,0,TAU);g.fill();g.restore();
  g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=R*.006;g.beginPath();g.arc(cx,cy,R*1.06,-2.6,-1.2);g.stroke();
  g.fillStyle=goldGrad(g,cx+R,cy-R,cx-R,cy+R,p.gold);g.beginPath();g.arc(cx,cy,R*1.0,0,TAU);g.fill();
  // la esfera
  g.save();g.beginPath();g.arc(cx,cy,R*.965,0,TAU);g.clip();
  const dg=g.createRadialGradient(cx-R*.3,cy-R*.4,R*.05,cx,cy,R);dg.addColorStop(0,p.d[0]);dg.addColorStop(1,p.d[1]);g.fillStyle=dg;g.fillRect(cx-R,cy-R,2*R,2*R);
  if(p.dial==='guilloche'){   // guilloché: ondas concéntricas grabadas
    for(let r=R*.04;r<R;r+=R*.018){g.beginPath();for(let a=0;a<=TAU+.01;a+=.02){const rr=r+Math.sin(a*24+r*.05)*R*.006;g.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}g.strokeStyle=`rgba(255,255,255,${.05+.04*Math.sin(r)})`;g.lineWidth=R*.006;g.stroke()}}
  if(p.dial==='onyx'){const og=g.createLinearGradient(cx-R,cy-R,cx+R,cy+R);og.addColorStop(.3,'rgba(255,255,255,0)');og.addColorStop(.45,'rgba(255,255,255,.07)');og.addColorStop(.6,'rgba(255,255,255,0)');g.fillStyle=og;g.fillRect(cx-R,cy-R,2*R,2*R)}
  if(p.dial==='enamel'){const eg=g.createRadialGradient(cx-R*.35,cy-R*.5,0,cx-R*.35,cy-R*.5,R*.9);eg.addColorStop(0,'rgba(255,255,255,.55)');eg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=eg;g.fillRect(cx-R,cy-R,2*R,2*R)}
  g.restore();
  // la subesfera de horas y minutos, descentrada hacia arriba
  const sx=cx,sy=cy-R*.3,sr=R*.5;
  g.save();g.shadowColor='rgba(0,0,0,.18)';g.shadowBlur=R*.02;g.strokeStyle=p.track;g.lineWidth=R*.005;g.beginPath();g.arc(sx,sy,sr,0,TAU);g.stroke();g.beginPath();g.arc(sx,sy,sr*.9,0,TAU);g.stroke();g.restore();
  for(let k=0;k<60;k++){const a=k/60*TAU-TAU/4;g.strokeStyle=p.track;g.lineWidth=R*(k%5?.003:.006);g.beginPath();g.moveTo(sx+Math.cos(a)*sr*.9,sy+Math.sin(a)*sr*.9);g.lineTo(sx+Math.cos(a)*sr,sy+Math.sin(a)*sr);g.stroke()}
  const ROM=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];g.fillStyle=p.ink;g.textAlign='center';g.textBaseline='middle';
  for(let k=0;k<12;k++){const a=k/12*TAU-TAU/4,x=sx+Math.cos(a)*sr*.74,y=sy+Math.sin(a)*sr*.74;g.save();g.translate(x,y);g.rotate(a+TAU/4);g.font=`500 ${sr*.15}px Georgia,'Times New Roman',serif`;g.fillText(ROM[k],0,0);g.restore()}
  g.font=`600 ${sr*.09}px Georgia,serif`;g.fillStyle=p.ink;g.fillText('ONDA',sx,sy-sr*.36);g.font=`italic 400 ${sr*.07}px Georgia,serif`;g.globalAlpha=.75;g.fillText('Tourbillon',sx,sy-sr*.24);g.globalAlpha=1;
  // agujas de acero azulado con la «luna» calada cerca de la punta
  const hand=(a,len,w)=>{g.save();g.translate(sx,sy);g.rotate(a);g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=R*.015;g.shadowOffsetY=R*.008;
    const hg=g.createLinearGradient(-w,0,w,0);hg.addColorStop(0,p.hand[0]);hg.addColorStop(1,p.hand[1]);g.fillStyle=hg;g.strokeStyle=hg;
    g.beginPath();g.moveTo(-w*.35,sr*.12);g.lineTo(-w*.25,-len*.62);g.lineTo(w*.25,-len*.62);g.lineTo(w*.35,sr*.12);g.closePath();g.fill();
    g.lineWidth=w*.28;g.beginPath();g.arc(0,-len*.7,w*.9,0,TAU);g.stroke();
    g.beginPath();g.moveTo(-w*.22,-len*.78);g.lineTo(0,-len);g.lineTo(w*.22,-len*.78);g.closePath();g.fill();g.restore()};
  const t=now.getHours()%12+now.getMinutes()/60;hand(t/12*TAU,sr*.6,R*.032);hand((now.getMinutes()+sec/60)/60*TAU,sr*.88,R*.024);
  g.fillStyle=goldGrad(g,sx-5,sy-5,sx+5,sy+5,p.gold);g.beginPath();g.arc(sx,sy,R*.022,0,TAU);g.fill();
  // la abertura del tourbillon a las 6, con su marco de oro biselado
  const tx=cx,ty=cy+R*.5,tr=R*.27;
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.04;g.fillStyle=goldGrad(g,tx-tr,ty-tr,tx+tr,ty+tr,p.gold);g.beginPath();g.arc(tx,ty,tr*1.12,0,TAU);g.fill();g.restore();
  const hole=g.createRadialGradient(tx,ty-tr*.3,tr*.1,tx,ty,tr);hole.addColorStop(0,'#2a2a2e');hole.addColorStop(1,'#070708');g.fillStyle=hole;g.beginPath();g.arc(tx,ty,tr,0,TAU);g.fill();
  // dentro: la jaula (una vuelta por minuto), el volante oscilando y la espiral
  const cage=sec/60*TAU,bal=Math.sin(ms/1000*TAU*3)*1.6,steelP={metal:['#f4f6f9','#b8bdc5','#6e747d']};
  g.save();g.translate(tx,ty);
  g.save();g.rotate(bal);g.strokeStyle=metalFill(g,-tr,-tr,tr,tr,p.gold);g.lineWidth=tr*.09;g.beginPath();g.arc(0,0,tr*.6,0,TAU);g.stroke();g.lineWidth=tr*.06;for(let k=0;k<3;k++){g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(k*TAU/3)*tr*.6,Math.sin(k*TAU/3)*tr*.6);g.stroke()}g.restore();
  g.strokeStyle='rgba(120,160,255,.8)';g.lineWidth=Math.max(.6,tr*.012);g.beginPath();const brth=1+Math.sin(ms/1000*TAU*3)*.06;for(let a=0;a<TAU*6;a+=.08){const r=tr*.08+a/(TAU*6)*tr*.38*brth;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();
  g.rotate(cage);g.strokeStyle=metalFill(g,-tr,-tr,tr,tr,steelP.metal);g.lineWidth=tr*.07;g.lineCap='round';
  for(let k=0;k<3;k++){g.save();g.rotate(k*TAU/3);g.beginPath();g.moveTo(0,-tr*.1);g.bezierCurveTo(tr*.3,-tr*.3,tr*.18,-tr*.85,0,-tr*.92);g.bezierCurveTo(-tr*.18,-tr*.85,-tr*.3,-tr*.3,0,-tr*.1);g.stroke();g.restore()}
  g.lineWidth=tr*.05;g.beginPath();g.arc(0,0,tr*.95,0,TAU);g.stroke();
  g.fillStyle=p.hand[0];g.beginPath();g.moveTo(0,-tr*1.0);g.lineTo(tr*.05,-tr*.86);g.lineTo(-tr*.05,-tr*.86);g.fill();
  g.restore();jewel(g,tx,ty,tr*.06);
  // puente de oro sobre el tourbillon
  g.save();g.lineCap='round';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.03;g.strokeStyle=goldGrad(g,tx-tr,ty,tx+tr,ty,p.gold);g.lineWidth=R*.03;g.beginPath();g.moveTo(tx-tr*1.05,ty+tr*.1);g.quadraticCurveTo(tx,ty-tr*.55,tx+tr*1.05,ty+tr*.1);g.stroke();g.restore();
  // escala de segundos alrededor de la abertura
  for(let k=0;k<60;k+=1){const a=k/60*TAU-TAU/4,r1=tr*1.18,r2=tr*(k%5?1.23:1.29);g.strokeStyle=p.track;g.lineWidth=R*(k%5?.002:.004);g.beginPath();g.moveTo(tx+Math.cos(a)*r1,ty+Math.sin(a)*r1);g.lineTo(tx+Math.cos(a)*r2,ty+Math.sin(a)*r2);g.stroke()}
  // cristal de zafiro
  g.save();g.beginPath();g.arc(cx,cy,R*.965,0,TAU);g.clip();const sh=g.createLinearGradient(cx-R,cy-R,cx+R*.3,cy+R*.3);sh.addColorStop(0,'rgba(255,255,255,.16)');sh.addColorStop(.38,'rgba(255,255,255,.03)');sh.addColorStop(.39,'rgba(255,255,255,0)');g.fillStyle=sh;g.fillRect(cx-R,cy-R,2*R,2*R);g.restore();
  return true;
}
function lujo2d(g,W,H,now,n){
  const q=P(),ms=performance.now(),sec=now.getSeconds()+now.getMilliseconds()/1000,t=now.getHours()%12+now.getMinutes()/60;
  const R=Math.min(W,H)*.45,cx=W/2,cy=H/2;
  const goldP={metal:q.gold,edge:'#fff6ea'},bridgeP={metal:['#8a8e95','#4b4e55','#24262b'],edge:'#e6e9ee'};
  g.fillStyle='#060606';g.fillRect(0,0,W,H);
  // caja
  g.save();g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=R*.12;g.fillStyle=goldGrad(g,cx-R,cy-R,cx+R,cy+R,q.case);g.beginPath();g.arc(cx,cy,R*1.08,0,TAU);g.fill();g.restore();
  g.fillStyle=goldGrad(g,cx+R,cy-R,cx-R,cy+R,q.case);g.beginPath();g.arc(cx,cy,R*1.0,0,TAU);g.fill();
  // el fondo, casi negro: se ve a través del calado
  const bg=g.createRadialGradient(cx,cy,0,cx,cy,R);bg.addColorStop(0,'#1a1b1e');bg.addColorStop(1,'#050506');g.fillStyle=bg;g.beginPath();g.arc(cx,cy,R*.97,0,TAU);g.fill();
  // la platina calada: un aro y cuatro brazos antracita
  g.save();g.beginPath();g.arc(cx,cy,R*.97,0,TAU);g.clip();
  const ring=new Path2D();ring.arc(cx,cy,R*.66,0,TAU);ring.__bb=[cx-R,cy-R,cx+R,cy+R];bridge(g,ring,R*.05,bridgeP);
  g.restore();
  // barrilete y tren de ruedas en oro
  wheel(g,cx-R*.34,cy-R*.3,R*.27,70,5,-t/12*TAU*.3,goldP,false);
  g.save();g.translate(cx-R*.34,cy-R*.3);g.strokeStyle='rgba(255,230,210,.5)';g.lineWidth=R*.005;g.beginPath();for(let a=0;a<TAU*5;a+=.05){const r=R*.06+a/(TAU*5)*R*.13;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();g.restore();jewel(g,cx-R*.34,cy-R*.3,R*.02);
  wheel(g,cx,cy,R*.2,72,4,t/12*TAU*12,goldP);
  wheel(g,cx+R*.33,cy-R*.12,R*.14,60,4,-sec/60*TAU*7.5,goldP);
  wheel(g,cx+R*.3,cy+R*.25,R*.12,54,4,sec/60*TAU*3,goldP);
  // puentes antracita con bisel pulido
  bridge(g,P2([[cx-R*.72,cy-R*.55],[cx-R*.3,cy-R*.75,cx+R*.1,cy-R*.35],[cx+R*.5,cy+R*.05]],[cx-R,cy-R,cx+R,cy+R]),R*.07,bridgeP);
  bridge(g,P2([[cx-R*.7,cy+R*.1],[cx-R*.35,cy+R*.0,cx+R*.05,cy+R*.12],[cx+R*.55,cy+R*.42]],[cx-R,cy-R,cx+R,cy+R]),R*.06,bridgeP);
  for(const [x,y,a] of [[cx-R*.66,cy-R*.56,.3],[cx+R*.46,cy+R*.04,1.1],[cx-R*.64,cy+R*.1,2],[cx+R*.5,cy+R*.4,.6],[cx-R*.06,cy-R*.5,0]])screw(g,x,y,R*.024,a,['#5a8cff','#13307a']);
  jewel(g,cx+R*.33,cy-R*.12,R*.016);jewel(g,cx+R*.3,cy+R*.25,R*.015);
  // tourbillon a las 7 y media, en su abertura con marco de oro (fuera del eje vertical)
  const tx=cx-R*.3,ty=cy+R*.36,tr=R*.19;
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=R*.03;g.fillStyle=goldGrad(g,tx-tr,ty-tr,tx+tr,ty+tr,q.gold);g.beginPath();g.arc(tx,ty,tr*1.1,0,TAU);g.fill();g.restore();
  g.fillStyle='#060607';g.beginPath();g.arc(tx,ty,tr,0,TAU);g.fill();
  const cage=sec/60*TAU,bal=Math.sin(ms/1000*TAU*3)*1.6;
  g.save();g.translate(tx,ty);
  g.save();g.rotate(bal);g.strokeStyle=metalFill(g,-tr,-tr,tr,tr,q.gold);g.lineWidth=tr*.09;g.beginPath();g.arc(0,0,tr*.6,0,TAU);g.stroke();g.lineWidth=tr*.06;for(let k=0;k<3;k++){g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(k*TAU/3)*tr*.6,Math.sin(k*TAU/3)*tr*.6);g.stroke()}
  for(let k=0;k<6;k++)screw(g,Math.cos(k*TAU/6)*tr*.68,Math.sin(k*TAU/6)*tr*.68,tr*.05,k,['#5a8cff','#13307a']);g.restore();
  g.strokeStyle='rgba(120,160,255,.8)';g.lineWidth=Math.max(.6,tr*.012);g.beginPath();const brth=1+Math.sin(ms/1000*TAU*3)*.06;for(let a=0;a<TAU*6;a+=.08){const r=tr*.08+a/(TAU*6)*tr*.38*brth;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();
  g.rotate(cage);g.strokeStyle=metalFill(g,-tr,-tr,tr,tr,bridgeP.metal);g.lineWidth=tr*.08;g.lineCap='round';
  for(let k=0;k<3;k++){g.save();g.rotate(k*TAU/3);g.beginPath();g.moveTo(0,-tr*.1);g.bezierCurveTo(tr*.3,-tr*.3,tr*.18,-tr*.85,0,-tr*.92);g.bezierCurveTo(-tr*.18,-tr*.85,-tr*.3,-tr*.3,0,-tr*.1);g.stroke();g.restore()}
  g.lineWidth=tr*.05;g.beginPath();g.arc(0,0,tr*.95,0,TAU);g.stroke();
  g.restore();jewel(g,tx,ty,tr*.07);
  // el anillo de zafiro: translúcido, ahumado, con los números impresos en blanco; por debajo se sigue viendo el movimiento
  g.save();g.beginPath();g.arc(cx,cy,R*.93,0,TAU);g.arc(cx,cy,R*.7,0,TAU,true);
  const sp=g.createLinearGradient(cx-R,cy-R,cx+R,cy+R);sp.addColorStop(0,'rgba(120,130,150,.32)');sp.addColorStop(.5,'rgba(40,44,52,.38)');sp.addColorStop(1,'rgba(120,130,150,.28)');g.fillStyle=sp;g.fill('evenodd');g.restore();
  g.strokeStyle=goldGrad(g,cx-R,cy-R,cx+R,cy+R,q.gold);g.lineWidth=R*.012;g.beginPath();g.arc(cx,cy,R*.935,0,TAU);g.stroke();g.lineWidth=R*.005;g.beginPath();g.arc(cx,cy,R*.7,0,TAU);g.stroke();
  for(let k=0;k<60;k++){const a=k/60*TAU-TAU/4;g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(cx+Math.cos(a)*R*.895,cy+Math.sin(a)*R*.895,R*(k%5?.004:.008),0,TAU);g.fill()}
  const ROM=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];g.fillStyle='rgba(255,255,255,.92)';g.textAlign='center';g.textBaseline='middle';
  for(let k=0;k<12;k++){const a=k/12*TAU-TAU/4,x=cx+Math.cos(a)*R*.8,y=cy+Math.sin(a)*R*.8;g.save();g.translate(x,y);g.rotate(a+TAU/4);g.font=`400 ${R*.07}px Georgia,'Times New Roman',serif`;g.fillText(ROM[k],0,0);g.restore()}
  // agujas caladas de oro
  const hand=(a,len,w)=>{g.save();g.translate(cx,cy);g.rotate(a);g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=R*.03;g.shadowOffsetY=R*.012;
    const pth=new Path2D();pth.moveTo(0,-len);pth.lineTo(w,-len*.5);pth.lineTo(w*.4,R*.07);pth.lineTo(-w*.4,R*.07);pth.lineTo(-w,-len*.5);pth.closePath();
    g.strokeStyle=goldGrad(g,-w,-len,w,0,q.gold);g.lineWidth=R*.014;g.lineJoin='round';g.stroke(pth);g.shadowColor='transparent';g.fillStyle='rgba(255,255,255,.05)';g.fill(pth);g.restore()};
  hand(t/12*TAU,R*.5,R*.042);hand((now.getMinutes()+sec/60)/60*TAU,R*.82,R*.032);
  // segundero central, fino y azulado
  g.save();g.translate(cx,cy);g.rotate(sec/60*TAU);g.strokeStyle='#3c6bd6';g.lineWidth=R*.006;g.beginPath();g.moveTo(0,R*.15);g.lineTo(0,-R*.88);g.stroke();g.restore();
  g.fillStyle=goldGrad(g,cx-5,cy-5,cx+5,cy+5,q.gold);g.beginPath();g.arc(cx,cy,R*.028,0,TAU);g.fill();jewel(g,cx,cy,R*.011);
  // cristal de zafiro
  g.save();g.beginPath();g.arc(cx,cy,R*.97,0,TAU);g.clip();const sh=g.createLinearGradient(cx-R,cy-R,cx+R*.3,cy+R*.3);sh.addColorStop(0,'rgba(255,255,255,.15)');sh.addColorStop(.38,'rgba(255,255,255,.03)');sh.addColorStop(.39,'rgba(255,255,255,0)');g.fillStyle=sh;g.fillRect(cx-R,cy-R,2*R,2*R);g.restore();
  if(n)nightTint(g,W,H);
  return true;
}

// esferas que ya muestran lo que suena, o que ocupan la pantalla entera: sin la tarjeta de abajo
const SONG=['modular','vinilo','portada','ascensor','portero'],FULL=['plano','ascensor','portero','aereo'],OWN_NP=[...SONG,...FULL];
// Tourbillon en 3D: three.js (reloj3d.js) se descarga sólo al elegir esta esfera; mientras llega (si tarda), o si el
// móvil no tiene WebGL, se ve el dibujo plano. Se dibuja en su propio lienzo y se copia aquí: la franja, el tinte de
// noche y el desplazamiento contra las marcas funcionan como en las demás.
const T3={api:null,loading:false,failed:false,t0:0};
function load3d(){
  if(T3.api||T3.loading||T3.failed)return;T3.loading=true;T3.t0=performance.now();
  import(new URL('reloj3d.js'+((SELF.match(/\?v=\d+/)||[''])[0]),SELF).href).then(m=>{
    T3.api=m.crear();T3.api.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();T3.api=null;T3.failed=true});acc=1;
  }).catch(()=>{T3.failed=true}).finally(()=>{T3.loading=false});
}
function lujo(g,W,H,now,n){
  if(W>=300)load3d();
  if(T3.api){
    try{const c=T3.api.render(Math.round(W),Math.round(H),color,now);g.drawImage(c,0,0,W,H);if(n)nightTint(g,W,H);return true}
    catch{T3.api=null;T3.failed=true}
  }
  // el primer segundo y medio, negro mientras llega el 3D; después (o sin 3D), el dibujo plano
  if(T3.loading&&W>=300&&performance.now()-T3.t0<1500){g.fillStyle='#050506';g.fillRect(0,0,W,H);return true}
  return lujo2d(g,W,H,now,n);
}

// la línea fina con lo que suena: en horizontal, y en las esferas que ocupan la pantalla entera
// lo que suena va en una franja propia abajo, con su carátula: la esfera se dibuja encima y la tarjeta no tapa nada
const lineOn=()=>false,lineRoom=()=>0,npOn=()=>false;
const cardOn=()=>!!app.nowPlaying().title&&!SONG.includes(face);
const bandH=()=>cardOn()?(W>H?Math.max(64,H*.17):Math.max(88,H*.11)):0;
let bandBg=null;   // el color de la franja: el fondo de la esfera (las que tienen degradado lo dicen al dibujarse)
const FACES=[['clasica','Analógica',clasica],['crono','Cronógrafo',crono],['modular','Modular',modular],['numeros','Números',numeros],['paletas','Paletas',paletas],['palabras','Palabras',palabras],
  ['dial','Dial de radio',dial],['despertador','Despertador',despertador],['cielo','Cielo',cielo],['anillos','Anillos',anillos],['matriz','Matriz LED',matriz],
  ['tubos','Tubos',tubos],['minima','Mínima',minima],['vinilo','Vinilo',vinilo],['portada','Portada',portada],['poster','Póster',poster],
  ['plano','Plano',plano],['ascensor','Ascensor',ascensor],['portero','Portero',portero],['aereo','Vista aérea',aereo],['geometria','Geometría',geometria],['fachada','Fachada',fachada],['lujo','Tourbillon',lujo]];

/* ---------- pantalla ---------- */
function build(){
  root=document.createElement('div');root.id='reloj';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Reloj de mesilla');
  root.innerHTML=`<canvas aria-hidden="true"></canvas><p class="rjSr" aria-live="polite"></p>
  <div class="rjLine" hidden><i aria-hidden="true">♪</i><span></span></div>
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
  root.querySelector('.rjColors').innerHTML=PAL[face].map(([l,p],i)=>{const sw=(p.case?p.case[1]:'')||(p.veil!=null?p.bg:'')||(p.bg&&Array.isArray(p.bg)?p.bg[0]:'')||p.bg0||p.al?.[1]||p.roof?.[0]||(p.plate?p.plate[0]:'')||p.d0||p.h?.[0]||p.c0||p.on||p.a?.[0]||p.p0||p.r?.[0]||p.face||p.rec||p.bg||p.veil||(p.sat!=null?['#3a7bd5','#9db8e6','#2a3f6b'][PAL[face].indexOf(PAL[face].find(x=>x[1]===p))]:'')||p.ink;return `<button data-c="${i}" class="${i===color?'on':''}" aria-label="${l}"><i style="background:${sw}"></i>${l}</button>`}).join('');
  const np=app.nowPlaying();root.querySelector('.rjNow').textContent=np.title?[np.title,np.sub].filter(Boolean).join(' · '):'Nada sonando';
  root.querySelector('.rjPlay').innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${app.playing()?'M6 5h4v14H6zM14 5h4v14h-4z':'M8 5v14l11-7z'}"/></svg>`;
  const sl=app.sleep();root.querySelector('.rjSleep b').textContent=sl?(sl.fin?'Fin':Math.max(1,Math.ceil((sl.at-Date.now())/60000))+' min'):'';
}
let npKey='';
function paintNp(){
  const np=app.nowPlaying(),land=W>H,ln=root.querySelector('.rjLine'),lon=lineOn(land);
  ln.hidden=!lon;ln.classList.toggle('land',land);if(lon){const txt=[np.title,np.sub].filter(Boolean).join(' · ');const sp=ln.querySelector('span');if(sp.textContent!==txt)sp.textContent=txt}
  const el=root.querySelector('.rjNp'),show=cardOn();el.classList.toggle('land',land);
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
  const fn=FACES.find(f=>f[0]===face)[2],band=bandH(),fh=H-band;bandBg=null;tickMove=false;animate=!!fn(g,W,fh,now,n)||tickMove;
  if(band){const p=P();g.fillStyle=n?n.bg:bandBg||(Array.isArray(p.bg)?p.bg[1]:p.bg)||p.bg1||p.wall?.[1]||p.grass?.[1]||'#000';g.fillRect(-20,fh,W+40,band+40)}
  root.classList.toggle('night',!!n);
  root.querySelector('.rjNp').style.transform=`translate(${ox}px,${oy}px)`;root.querySelector('.rjLine').style.translate=`${ox}px ${oy}px`;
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
