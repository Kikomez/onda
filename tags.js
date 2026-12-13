// Si algo de Onda falla, se dice en pantalla con su fichero y línea (y se guardan los últimos), para poder arreglarlo.
(function(){
  function show(text){
    try{const l=JSON.parse(localStorage.getItem('onda.errores')||'[]');l.unshift({at:new Date().toISOString(),text});localStorage.setItem('onda.errores',JSON.stringify(l.slice(0,10)))}catch{}
    const put=()=>{const msg=document.getElementById('msg');if(!msg)return;let box=document.getElementById('errBox');
      if(!box){box=document.createElement('p');box.id='errBox';box.className='errBox';box.setAttribute('role','alert');box.addEventListener('click',()=>box.remove());msg.before(box)}
      box.textContent='Algo ha fallado en Onda: '+text+' (toca para cerrar)'};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',put);else put();
  }
  window.addEventListener('error',e=>{if(!e.message)return;const f=(e.filename||'').split('/').pop().split('?')[0];show(e.message+(f?' · '+f+':'+e.lineno:''))});
})();
// Lee título, artista, álbum y carátula de un fichero de audio local (MP3 con ID3v2, M4A/MP4 y FLAC).
// Todo ocurre en el navegador: el fichero no sale del dispositivo.
(function(){
'use strict';
const latin=new TextDecoder('windows-1252'),utf8=new TextDecoder('utf-8');
const str=(b,p,n)=>latin.decode(b.subarray(p,p+n));
const be32=(b,p)=>((b[p]<<24)>>>0)+(b[p+1]<<16)+(b[p+2]<<8)+b[p+3];
const syn=(b,p)=>(b[p]&127)*2097152+(b[p+1]&127)*16384+(b[p+2]&127)*128+(b[p+3]&127);
const clean=s=>String(s||'').replace(/\0+$/,'').replace(/\0/g,' / ').trim();

function decode(enc,d){
  if(enc===0)return latin.decode(d);
  if(enc===3)return utf8.decode(d);
  if(enc===1){
    if(d[0]===0xfe&&d[1]===0xff)return new TextDecoder('utf-16be').decode(d.subarray(2));
    if(d[0]===0xff&&d[1]===0xfe)return new TextDecoder('utf-16le').decode(d.subarray(2));
    return new TextDecoder('utf-16le').decode(d);
  }
  return new TextDecoder('utf-16be').decode(d);
}
const text=d=>clean(decode(d[0],d.subarray(1)));
function skipStr(d,q,enc){
  if(enc===0||enc===3){const z=d.indexOf(0,q);return z<0?d.length:z+1}
  for(let i=q;i+1<d.length;i+=2)if(d[i]===0&&d[i+1]===0)return i+2;
  return d.length;
}

async function id3(file,h){
  const v=h[3],flags=h[5],size=syn(h,6);
  const b=new Uint8Array(await file.slice(10,10+Math.min(size,16e6)).arrayBuffer());
  const out={},pics=[];let p=0;
  if(flags&0x40)p=v===4?syn(b,0):be32(b,0)+4;
  while(p+(v===2?6:10)<=b.length){
    let id,fs,hl;
    if(v===2){id=str(b,p,3);fs=(b[p+3]<<16)|(b[p+4]<<8)|b[p+5];hl=6}
    else{id=str(b,p,4);fs=v===4?syn(b,p+4):be32(b,p+4);hl=10}
    if(!/^[A-Z0-9]{3,4}$/.test(id)||fs<=0||p+hl+fs>b.length)break;
    const d=b.subarray(p+hl,p+hl+fs);p+=hl+fs;
    if(id==='TIT2'||id==='TT2')out.title=text(d);
    else if(id==='TPE1'||id==='TP1')out.artist=text(d);
    else if(id==='TALB'||id==='TAL')out.album=text(d);
    else if(id==='APIC'){
      const enc=d[0],z=d.indexOf(0,1),mime=str(d,1,z-1);let q=z+1;const type=d[q++];q=skipStr(d,q,enc);
      pics.push({type,mime:mime.includes('/')?mime:'image/'+(mime||'jpeg').toLowerCase(),data:d.slice(q)});
    }else if(id==='PIC'){
      const enc=d[0],fmt=str(d,1,3),type=d[4],q=skipStr(d,5,enc);
      pics.push({type,mime:fmt==='PNG'?'image/png':'image/jpeg',data:d.slice(q)});
    }
  }
  const pic=pics.find(x=>x.type===3)||pics[0];
  if(pic&&pic.data.length>100)out.cover=new Blob([pic.data],{type:pic.mime});
  return out;
}

function boxes(b,s,e,cb){
  let p=s;
  while(p+8<=e){const sz=be32(b,p),ty=str(b,p+4,4);if(sz<8||p+sz>e)break;cb(ty,p+8,p+sz);p+=sz}
}
async function mp4(file){
  let off=0;const n=file.size;
  while(off+8<=n){
    const h=new DataView(await file.slice(off,off+16).arrayBuffer());
    let sz=h.getUint32(0),hl=8;const ty=latin.decode(new Uint8Array(h.buffer,4,4));
    if(sz===1){sz=Number(h.getBigUint64(8));hl=16}else if(sz===0)sz=n-off;
    if(ty==='moov'){
      if(sz>40e6)return {};
      const b=new Uint8Array(await file.slice(off+hl,off+sz).arrayBuffer()),out={};
      const items=(s,e)=>boxes(b,s,e,(ty,cs,ce)=>boxes(b,cs,ce,(dt,ds,de)=>{
        if(dt!=='data')return;
        const kind=be32(b,ds),v=b.subarray(ds+8,de);
        if(ty==='©nam')out.title=clean(utf8.decode(v));
        else if(ty==='©ART'||(ty==='aART'&&!out.artist))out.artist=clean(utf8.decode(v));
        else if(ty==='©alb')out.album=clean(utf8.decode(v));
        else if(ty==='covr'&&!out.cover&&v.length>100)out.cover=new Blob([v.slice()],{type:kind===14?'image/png':'image/jpeg'});
      }));
      const walk=(s,e,path)=>boxes(b,s,e,(ty,cs,ce)=>{
        if(ty!==path[0])return;
        if(path.length===1){items(cs,ce);return}
        walk(ty==='meta'&&str(b,cs+4,4)!=='hdlr'?cs+4:cs,ce,path.slice(1));
      });
      walk(0,b.length,['udta','meta','ilst']);
      return out;
    }
    if(sz<8)break;
    off+=sz;
  }
  return {};
}

async function flac(file){
  const b=new Uint8Array(await file.slice(0,Math.min(file.size,16e6)).arrayBuffer()),out={};
  let p=4;
  while(p+4<=b.length){
    const last=b[p]&0x80,ty=b[p]&0x7f,len=(b[p+1]<<16)|(b[p+2]<<8)|b[p+3],s=p+4;
    if(s+len>b.length)break;
    const dv=new DataView(b.buffer,b.byteOffset+s,len);
    if(ty===4){
      let q=dv.getUint32(0,true)+4;const cnt=dv.getUint32(q,true);q+=4;
      for(let i=0;i<cnt&&q+4<=len;i++){
        const l=dv.getUint32(q,true);q+=4;const kv=utf8.decode(b.subarray(s+q,s+q+l));q+=l;
        const k=kv.slice(0,kv.indexOf('=')).toUpperCase(),v=kv.slice(kv.indexOf('=')+1);
        if(k==='TITLE'&&!out.title)out.title=v;if(k==='ARTIST'&&!out.artist)out.artist=v;if(k==='ALBUM'&&!out.album)out.album=v;
      }
    }else if(ty===6&&!out.cover){
      let q=4;const ml=dv.getUint32(q);q+=4;const mime=latin.decode(b.subarray(s+q,s+q+ml));q+=ml;
      const dl=dv.getUint32(q);q+=4+dl+16;const pl=dv.getUint32(q);q+=4;
      out.cover=new Blob([b.slice(s+q,s+q+pl)],{type:mime||'image/jpeg'});
    }
    if(last)break;
    p=s+len;
  }
  return out;
}

window.readTags=async function(file){
  try{
    const h=new Uint8Array(await file.slice(0,12).arrayBuffer());
    if(h[0]===0x49&&h[1]===0x44&&h[2]===0x33)return await id3(file,h);
    if(str(h,4,4)==='ftyp')return await mp4(file);
    if(str(h,0,4)==='fLaC')return await flac(file);
  }catch{}
  return {};
};
})();
