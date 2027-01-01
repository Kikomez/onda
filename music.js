// Información independiente del reproductor. Una sesión por cada señal de radio.
(()=>{
'use strict';
const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim().slice(0,200):'';
const key=x=>clean(x).normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const empty=x=>/^(unknown( artist| title)?|desconocido|sin programa|undefined|null|n\/a|0|now playing info goes here)$/i.test(x);
function song(name,title,artist,art,album){
  if(typeof title==='string')title=title.replace(/\s+-\s+copia\.mp3$/i,'').replace(/\s{3,}/,' - ');
  title=clean(title);artist=clean(artist);album=clean(album);
  if(empty(artist))artist='';
  if(!artist){
    const pair=title.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
    if(pair){artist=pair[1];title=pair[2]}
  }
  if(artist&&title.startsWith(artist+' - '))title=title.slice(artist.length+3);
  if(artist.length>=12&&artist.includes(" ")&&artist.length%2===0&&artist.slice(0,artist.length/2)===artist.slice(artist.length/2))artist=artist.slice(0,artist.length/2);
  if(album.length>90||album.includes(';'))album='';
  // la emisora marca publicidad: se avisa (sin datos de canción) para que Onda pueda poner otra cosa
  if(/ADWTAG_|AFTER THIS BREAK|\b(publicidad|advertisement|ad ?break|commercial break|anuncios?|cu[ñn]as?)\b/i.test(title+' '+artist))return {ad:true};
  if(!key(title)||empty(title)||empty(artist)||key(title)===key(name)||
    /ADWTAG_|AFTER THIS BREAK|https?:|www\.|\b(publicidad|advertisement|jingle|adbreak|commercial break|indicativo)\b/i.test(title+' '+artist))return null;
  if(!/^https:\/\//i.test(art)||/default\.|\/static\/uploads\/|\.svg|\/art\/[a-f0-9]{24}$/i.test(art))art='';
  return {title,artist,art,album:empty(album)?'':album};
}
const ports={
  'c6.auracast.net/8090':'love_90s','c4.auracast.net/8050':'hits90s',
  'stream.tunerplay.com/8010':'adagioradio','stream.tunerplay.com/8020':'jazz_radio_spain',
  'stream.tunerplay.com/8040':'mix80radio','axarquia.emisiononline.es/8020':'energiaflamenca'
};
const count=bytes=>window.dispatchEvent(new CustomEvent('onda-bytes',{detail:bytes}));
async function request(url,signal,mode='json'){
  const ctrl=new AbortController(),cancel=()=>ctrl.abort();
  if(signal.aborted)return;
  signal.addEventListener('abort',cancel);
  const timer=setTimeout(cancel,8500);
  try{
    const r=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
      headers:mode==='icy'?{'Icy-MetaData':'1'}:{}});
    if(!r.ok)return;
    if(mode==='xml'||mode==='json'){
      const buf=await r.arrayBuffer();count(buf.byteLength);
      const text=new TextDecoder().decode(buf);
      return mode==='xml'?text:JSON.parse(text);
    }
    const reader=r.body.getReader(),icy=mode==='icy',decoder=new TextDecoder(icy?'windows-1252':'utf-8');
    // La cabecera icy-metaint no siempre se expone por CORS. Buscar el bloque incluso entre dos lecturas.
    const limit=icy?540672:16384;
    let n=0,tail='';
    while(n<limit){
      const {value,done}=await reader.read();if(done)break;count(value.byteLength);
      const bytes=value.subarray(0,limit-n);n+=bytes.length;
      const data=tail+(icy?Array.from(bytes,b=>String.fromCharCode(b)).join(''):decoder.decode(bytes,{stream:true}));
      if(icy){
        const m=data.match(/StreamTitle='([^\x00]{0,1024}?)';/i);
        if(m){
          const raw=Uint8Array.from(m[1],x=>x.charCodeAt(0));
          try{return new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{return decoder.decode(raw)}
        }
      }else{
        const line=data.match(/^data:\s*(\{[^\r\n]+\})\r?\n/m);
        if(line)return decodeURIComponent(JSON.parse(line[1]).streamTitle.replace(/\+/g,' '));
      }
      tail=data.slice(-2048);
    }
  }catch{/* La señal de audio es independiente. */}
  finally{clearTimeout(timer);cancel();signal.removeEventListener('abort',cancel)}
}
function sources(u,name,signal,extra,small){
  const host=u.hostname,path=u.pathname,id=path.split('/').filter(Boolean).pop()||'';
  const list=[],add=(url,read,mode)=>list.push(Object.assign(async()=>{
    const data=await request(url,signal,mode);
    return data?read(data):null;
  },{icy:mode==='icy'}));
  const track=(...args)=>song(name,...args);
  if(host.endsWith('.streamtheworld.com')){
    const mount=id.replace(/\.(aac|mp3|m3u8)$/i,'').replace(/_SC$/i,'').replace(/_?AAC$/i,'');
    add('https://np.tritondigital.com/public/nowplaying?mountName='+encodeURIComponent(mount)+'&numberToFetch=1&eventType=track',xml=>{
      const item=new DOMParser().parseFromString(xml,'application/xml').querySelector('nowplaying-info');
      if(item?.getAttribute('mountName')!==mount)return;
      const val=k=>item.querySelector('[name="'+k+'"]')?.textContent;
      // en los programas hablados Triton envía el programa con datos internos (artista «7206», álbum «1797397200000»): no es una canción
      if(/^\d+$/.test(val('track_artist_name')||'')&&/^\d{6,}$/.test(val('track_album_name')||''))return {idle:true};   // sin canción, pero la emisora responde: no es un fallo
      const start=Number(val('cue_time_start'));
      if(start&&Math.abs(Date.now()-start)>900000)return;
      const t=track(val('cue_title'),val('track_artist_name'),val('track_cover_url'),val('track_album_name'));
      if(t&&start)t.start=start;   // la hora a la que empezó: Onda la usa para cambiar el título cuando de verdad suena
      // cuánto dura (en milisegundos; si llega en segundos, se convierte): con ella se pregunta justo cuando acaba
      let dur=Number(val('cue_time_duration'));if(dur>0&&dur<3600)dur*=1000;
      if(t&&start&&dur>=30000&&dur<=1800000)t.dur=dur;
      return t;
    },'xml');
    list[list.length-1].fast=true;   // responde con 1-2 KB y avisa 7-23 s después de empezar la canción: se le pregunta cada 5 s
  }
  const az=path.match(/^\/listen\/([\w.-]+)\//)?.[1]||ports[host+'/'+path.match(/^\/radio\/(\d+)\//)?.[1]];
  if(az)add(u.origin+'/api/nowplaying/'+az,j=>{
    const s=j.now_playing.song;
    if(j.is_online!==false)return track(s.title||s.text,s.artist,host==='stream.animeradio.gal'?'':s.art,s.album);
  });
  if(host.endsWith('.radio.co')&&/^\/\w+\/listen/.test(path))
    add('https://public.radio.co/stations/'+path.split('/')[1]+'/status',j=>{
      const s=j.current_track;if(j.status!=='offline')return track(s.title,'',small&&s.artwork_url||s.artwork_url_large||s.artwork_url);
    });
  if(host.endsWith('.radiojar.com'))add('https://www.radiojar.com/api/stations/'+id.split('.')[0]+'/now_playing/',j=>track(j.title,j.artist,j.thumb,j.album));
  if(host.endsWith('.laut.fm'))add('https://api.laut.fm/station/'+id+'/current_song',j=>j.type==='song'&&track(j.title,j.artist?.name,'',j.album));
  if(host.endsWith('.zeno.fm'))add('https://api.zeno.fm/mounts/metadata/subscribe/'+id,x=>track(x),'sse');
  if(!list.length&&!/\.m3u8$/i.test(path)){
    add(u.origin+'/status-json.xsl',j=>{
      const s=[].concat(j.icestats?.source||[]).find(x=>{
        try{return new URL(x.listenurl).pathname===path}catch{return false}
      });
      if(s)return track(s.title,s.artist);
    });
    if(/^\/(;|stream)?\/?$/.test(path))add(u.origin+'/stats?sid=1&json=1',j=>track(j.songtitle?.replace(/\+/g,' ')));
  }
  if(extra){
    const stream=host==='cadena100-cope.flumotion.com'?'https://cadena100-cope-rrcast.flumotion.com/cope/cadena100-low.mp3':u.href;
    const parse=x=>{
      if(path==='/inselradiosommer'&&host.endsWith('.revma.com')){
        const pair=x.split(' - ');if(pair.length===2)return track(pair[0],pair[1]);
      }
      return track(x);
    };
    if(!/\.m3u8(?:$|\?)/i.test(stream)){add(stream,parse,'icy');Object.assign(list[list.length-1],{stream,parse})}
  }
  return list;
}
// ICY en vivo: una sola conexión abierta que lee el título dentro del audio en el momento en que cambia, en lugar de una
// lectura cada 30 s (que lo daba hasta 30 s tarde). Cada «StreamTitle» que llega es un cambio en el punto exacto del audio.
const latin=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return s};
async function icyLive(stream,parse,signal,emit){
  for(let fails=0;!signal.aborted;){
    try{
      const r=await fetch(stream,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',headers:{'Icy-MetaData':'1'}});
      if(!r.ok||!r.body)throw new Error('sin audio');
      const reader=r.body.getReader();let tail='';
      for(;;){
        const {value,done}=await reader.read();if(done)break;count(value.byteLength);
        const data=tail+latin(value),re=/StreamTitle='([^\x00]{0,1024}?)';/gi;let m,end=0;
        while((m=re.exec(data))){
          fails=0;end=re.lastIndex;
          const raw=Uint8Array.from(m[1],x=>x.charCodeAt(0));let txt;
          try{txt=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{txt=new TextDecoder('windows-1252').decode(raw)}
          emit(parse(txt.trim()));
        }
        tail=data.slice(Math.max(end,data.length-1100));   // un bloque puede quedar partido entre dos lecturas
      }
    }catch{}
    if(signal.aborted)return;
    // se ha cortado (cobertura, la emisora): se vuelve a conectar enseguida, sin las esperas largas de las consultas
    fails++;await new Promise(ok=>setTimeout(ok,Math.min(20000,2000*fails)));
  }
}
const cache=new Map();
let nextQuery=0;
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
// para casar el título de la emisora con el del catálogo: sin paréntesis, sin «- Remastered…» y sin el artículo inicial
// («PASSENGER» de la emisora es «The Passenger» en el disco)
const core=x=>key(clean(x).replace(/\(.*?\)|\[.*?\]|\s[-–]\s.*$/g,'').replace(/^(the|el|la|los|las)\s+/i,''));
const near=(a,b)=>a&&b&&(a===b||(Math.min(a.length,b.length)>=4&&(a.includes(b)||b.includes(a))));
// iTunes: el catálogo de Apple, rápido y con casi todo; la carátula se pide al tamaño que haga falta
async function itunes(t,signal){
  const j=await request('https://itunes.apple.com/search?'+new URLSearchParams({term:t.artist+' '+t.title,entity:'song',limit:'15',country:'ES'}),signal);
  if(!j?.results)return;   // sin respuesta: no se sabe
  const ar=core(t.artist),ti=core(t.title),extra=/\b(live|en directo|acoustic|ac[uú]stic|remix|karaoke|instrumental)\b/i;
  const ok=j.results.filter(r=>r.artworkUrl100&&near(core(r.artistName),ar)&&near(core(r.trackName),ti));
  const score=r=>(core(r.trackName)===ti?0:2)+(extra.test(r.trackName+' '+r.collectionName)&&!extra.test(t.title)?4:0)+(t.album&&core(r.collectionName)===core(t.album)?-1:0);
  const best=ok.sort((a,b)=>score(a)-score(b))[0];
  return best?best.artworkUrl100.replace(/\/\d+x\d+bb\./,'/500x500bb.'):'';
}
// MusicBrainz y Cover Art Archive: de reserva. Pide una consulta por segundo y a menudo responde «ocupado»: se espera el
// turno y se reintenta una vez
async function brainz(t,signal){
  const quote=s=>'"'+s.replace(/["\\]/g,' ')+'"';
  const query='recording:'+quote(t.title)+' AND artist:'+quote(t.artist);
  let j;
  for(let i=0;i<2&&!j?.recordings;i++){
    const w=nextQuery-Date.now();nextQuery=Math.max(Date.now(),nextQuery)+1100;
    if(w>0)await wait(w);if(signal.aborted)return;
    j=await request('https://musicbrainz.org/ws/2/recording/?fmt=json&limit=6&query='+encodeURIComponent(query),signal);
    if(!j?.recordings&&i===0)await wait(2500);
  }
  if(!j?.recordings)return;
  const releases=j.recordings.filter(r=>key(r.title)===key(t.title)&&
    key(r['artist-credit']?.map(a=>a.name+(a.joinphrase||'')).join(''))===key(t.artist))
    .flatMap(r=>r.releases||[]).filter(r=>r.status==='Official'&&/^[a-f0-9-]{36}$/.test(r.id));
  const rank=r=>t.album&&key(r.title)===key(t.album)?0:key(r.title)===key(t.title)?1:r['release-group']?.['primary-type']==='Album'?2:3;
  const release=releases.sort((a,b)=>rank(a)-rank(b))[0];
  return release?'https://coverartarchive.org/release/'+release.id+'/front-500':'';
}
async function lookup(t,signal){
  if(!key(t.artist)||!key(t.title))return;
  const id=key(t.artist)+'/'+key(t.title);
  if(cache.has(id))return cache.get(id);
  const a=await itunes(t,signal).catch(()=>undefined);
  if(signal.aborted)return;
  let art=a;
  if(!art){const b=await brainz(t,signal).catch(()=>undefined);art=b||(a===''&&b===''?'':undefined)}   // «no hay» sólo si los dos lo dicen
  if(art===undefined)return;
  if(cache.size>=80)cache.delete(cache.keys().next().value);
  cache.set(id,art);return art;
}
function start(url,name,options,change){
  const u=new URL(url);
  if(u.protocol!=='https:')return;
  const quality=options.artQuality||'high';
  const controller=new AbortController(),{signal}=controller;
  let timer,expiry,socket,last='',revision=0,misses=0,live=false,inband=false;   // live: ICY en vivo; inband: el título viene en el propio audio (HLS)
  let current=null;
  function show(t){
    if(signal.aborted)return;
    clearTimeout(expiry);
    if(t&&!live&&!inband)expiry=setTimeout(()=>show(null),socket?480000:180000);   // en vivo sólo avisa al cambiar: una canción larga no caduca
    if(t&&quality==='off')t={...t,art:''};
    // ID3 puede confirmar un título anunciado antes por la emisora. Mantener el
    // álbum, la portada y cualquier búsqueda en curso al confirmar la sincronía.
    if(t?.exact&&current&&current.track.title===t.title&&current.track.artist===t.artist){
      if(!current.track.exact){
        current.track.exact=true;
        change({...current.track,art:current.art},current.retry);
      }
      return;
    }
    const id=t?JSON.stringify({...t,icy:undefined,exact:undefined}):'';   // el mismo título con otra marca no es otra canción (ni otra búsqueda de carátula)
    if(last===id)return;
    last=id;
    const token=++revision;
    const entry=current=t?{track:t,art:t.art,retry:null}:null;
    const fallback=()=>{
      if(!t||quality==='off'||!options.radioCatalog||signal.aborted||token!==revision)return;
      lookup(t,signal).then(art=>{
        if(!art||signal.aborted||token!==revision)return;
        const sizes=quality==='high'?[1200,500,250]:quality==='low'?[250]:[500,250];
        const attempt=()=>{
          if(!sizes.length||signal.aborted||token!==revision)return;
          const z=sizes.shift();
          entry.art=art.replace('front-500','front-'+z).replace('/500x500bb.','/'+z+'x'+z+'bb.');
          entry.retry=attempt;
          change({...t,art:entry.art},attempt);
        };
        attempt();
      }).catch(()=>{});
    };
    if(entry)entry.retry=fallback;
    change(t,fallback);
    if(t&&!t.art)fallback();
  }
  // Cada cuánto se pregunta qué suena. Los servicios de datos (Triton y similares) responden con 1-2 KB: se les pregunta a
  // menudo. Leer el nombre dentro del propio audio (ICY) gasta más: como mucho cada 30 s. «period»: el vigilante de los anuncios.
  const period=options.period||({low:30000,auto:15000,high:10000})[options.profile]||15000;
  // «now»: preguntar ya (al volver a primer plano o recuperar la conexión). En segundo plano el iPhone frena y hace fallar
  // consultas, y cada fallo alarga la espera hasta la siguiente (hasta 1 min): al volver, se pregunta en el momento.
  // la hora de inicio de lo último mostrado: Triton a veces vuelve a dar un momento la canción anterior, y eso se ignora
  let newest=0;
  let polling=false;
  async function poll(){polling=true;try{await pollOnce()}finally{polling=false}}
  async function pollOnce(){
    if(live||inband)return;
    let result=null;
    const readers=sources(u,name,signal,options.radioIcy!==false,quality==='low');
    let icy=false,fast=false,used=null;
    for(const read of readers){
      icy=read.icy;fast=!!read.fast;used=read;
      if(signal.aborted)return;
      try{result=await read()}catch{}
      if(result)break;
    }
    if(signal.aborted||inband)return;
    // la emisora sólo da el título dentro del audio: se queda una conexión abierta leyéndolo (sólo para lo que se oye)
    if(icy&&result&&options.icyLive&&used?.stream){
      live=true;if(!result.ad)result.icy=true;show(result);
      icyLive(used.stream,used.parse,signal,t=>{if(inband||signal.aborted)return;if(t)t.icy=true;show(t||null)});
      return;
    }
    if(result?.idle)show(null);
    else if(!(result?.start&&result.start<newest)){show(result||null);if(result?.start)newest=result.start}
    misses=result?0:Math.min(1,misses+1);   // sin respuesta (túnel, sin cobertura): se vuelve a preguntar al minuto como mucho, no a los 8 min
    // icyEvery: en el zapping «Solo la que suena», las bandas que no se oyen leen su audio como mucho cada 60 s
    const base=fast&&result&&!result.idle&&!options.period&&options.profile!=='low'?5000:period;
    let wait=Math.max(base,icy?Math.max(options.profile==='low'?60000:30000,options.icyEvery||0):0,misses?30000*2**misses:0);
    // si la emisora dice cuándo empezó la canción y cuánto dura, se pregunta justo al acabar (y, si aún no ha cambiado, cada 4 s un rato)
    if(result?.start&&result?.dur){
      const left=result.start+result.dur-Date.now();
      if(left>0)wait=Math.min(wait,Math.max(2000,left+1500));
      else if(left>-45000)wait=Math.min(wait,4000);
    }
    timer=setTimeout(poll,wait);
  }
  function kiss(){
    const base='caratulaskiss.azurewebsites.net',user='onda'+Math.random().toString(36).slice(2);
    socket=new WebSocket('wss://'+base+'/api/metadata?username='+user);
    socket.onopen=()=>socket.send(user);
    socket.onmessage=e=>{
      count(new TextEncoder().encode(e.data).length);
      const [,title,artist,file]=String(e.data).split(';');
      const t=song(name,title,artist,/^[\w-]+\.jpg$/i.test(file)?'https://'+base+'/Covers/'+file:'');
      if(t&&!t.ad)t.push=true;   // avisa al momento y a la vez que el audio: Onda lo muestra sin espera
      show(t);
    };
    socket.onclose=()=>{if(!signal.aborted){show(null);timer=setTimeout(kiss,60000)}};
  }
  const isKiss=/^(adhandler|bbkissfm)\.kissfmradio\.cires21\.com$/.test(u.hostname);
  if(isKiss)kiss();
  else poll().catch(()=>{});
  const stop=()=>{controller.abort();clearTimeout(timer);clearTimeout(expiry);socket?.close()};
  // el título que trae el propio audio (HLS con etiquetas ID3): llega justo cuando suena ese trozo; manda sobre todo lo demás
  stop.feed=text=>{
    if(signal.aborted||!text)return;
    if(!inband){inband=true;clearTimeout(timer)}
    const t=song(name,text);if(t)t.exact=true;show(t||null);
  };
  stop.now=()=>{
    if(signal.aborted)return;
    if(isKiss){if(!socket||socket.readyState>1){clearTimeout(timer);kiss()}return}   // la conexión abierta se cayó: se abre otra
    if(polling||live||inband)return;misses=0;clearTimeout(timer);poll().catch(()=>{});
  };
  return stop;
}
window.OndaMusic={start};
})();
