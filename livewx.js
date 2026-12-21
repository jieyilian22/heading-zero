/* Heading Zero: live weather. Real METARs for the departure and arrival airports drive the wind, visibility,
   cloud, rain and storms, the QNH and the runway in use.
   - Source: the VATSIM METAR feed (real-world METARs, free, no key, readable from the browser).
     Backup when a station has no METAR or the feed is down: Open-Meteo's current conditions (free, no key).
   - The flight starts in the departure weather and changes over to the arrival weather halfway along the route.
     The wind blends smoothly between the two; the clouds and rain change over at the halfway point.
   - The runway in use is the long runway with the most headwind, the way a tower picks it.
   - Without internet the game falls back to the Fair preset and the wind setting, as before. */
(function(){
'use strict';
const L={}; FS.lwx=L;
const S=FS.S, O=()=>FS.opt||{};
const TTL=10*60e3, cache={};            // icao -> {t, m}
L.dep=null; L.arr=null; L.busy=null; L.side='dep'; L.err=false;

/* ---------- METAR decoding ---------- */
const WXRE=/^(\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*)$/;
L.parse=function(raw){ if(!raw)return null; const t=raw.trim().split(/\s+/); let i=0;
  const m={raw:raw.trim(),src:'metar',wind:{dir:0,spd:0,gust:0,vrb:false},visM:10000,wx:[],clouds:[],cavok:false,temp:null,dew:null,qnh:null};
  while(t[i]==='METAR'||t[i]==='SPECI')i++;
  m.icao=t[i++];
  if(/^\d{6}Z$/.test(t[i]||'')){ const s=t[i++]; const n=new Date(); let d=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),+s.slice(0,2),+s.slice(2,4),+s.slice(4,6)));
    if(d-n>2*86400e3)d=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth()-1,+s.slice(0,2),+s.slice(2,4),+s.slice(4,6))); m.time=d; }
  for(;i<t.length;i++){ const w=t[i]; let r;
    if(/^(RMK|TEMPO|BECMG|NOSIG|TREND)$/.test(w))break;
    if(w==='COR'||w==='AUTO'||w==='NIL')continue;
    if((r=/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/.exec(w))){ const k=r[4]==='MPS'?1.944:r[4]==='KMH'?0.54:1;
      m.wind={dir:r[1]==='VRB'?null:+r[1],spd:Math.round(+r[2]*k),gust:r[3]?Math.round(+r[3]*k):0,vrb:r[1]==='VRB'}; continue; }
    if(/^\d{3}V\d{3}$/.test(w))continue;
    if(w==='CAVOK'){ m.cavok=true; m.visM=10000; continue; }
    if(/^\d{4}(NDV)?$/.test(w)){ m.visM=+w.slice(0,4)===9999?10000:+w.slice(0,4); continue; }
    if((r=/^([PM])?(\d+)?(?:(\d)\/(\d+))?SM$/.exec(w))){ let v=(r[2]?+r[2]:0)+(r[3]?+r[3]/+r[4]:0);
      if(/^\d$/.test(t[i-1]||'')&&!r[2])v+=+t[i-1]; m.visM=r[1]==='P'?10000:Math.min(10000,Math.round(v*1609)); continue; }
    if(/^\d$/.test(w)&&/SM$/.test(t[i+1]||''))continue;
    if(/^R\d/.test(w))continue;                          // runway visual range
    if(/^(SKC|CLR|NSC|NCD)$/.test(w))continue;
    if((r=/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/.exec(w))){ m.clouds.push({cov:r[1],ft:r[2]==='///'?null:+r[2]*100,cb:r[3]==='CB'||r[3]==='TCU'?r[3]:''}); continue; }
    if((r=/^(M?\d{1,2})\/(M?\d{1,2})?$/.exec(w))){ const n=s=>s?(s[0]==='M'?-(+s.slice(1)):+s):null; m.temp=n(r[1]); m.dew=n(r[2]); continue; }
    if((r=/^Q(\d{3,4})$/.exec(w))){ m.qnh=+r[1]; continue; }
    if((r=/^A(\d{4})$/.exec(w))){ m.qnh=Math.round(+r[1]/100*33.8639); continue; }
    if(w!=='//'&&WXRE.test(w)&&w.length>=2&&!/^\d/.test(w))m.wx.push(w);
  }
  return m; };

const has=(m,re)=>m.wx.some(w=>re.test(w));
// The weather preset and its tweaks for one report
L.preset=function(m){ if(!m)return {k:'few',over:{}};
  const cl=m.clouds.filter(c=>c.ft!=null), ceil=cl.filter(c=>c.cov==='BKN'||c.cov==='OVC'||c.cov==='VV').map(c=>c.ft);
  const lowest=cl.length?Math.min(...cl.map(c=>c.ft)):null, ceilFt=ceil.length?Math.min(...ceil):null;
  const anyOvc=cl.some(c=>c.cov==='OVC'||c.cov==='VV'), anyBkn=cl.some(c=>c.cov==='BKN'), anySct=cl.some(c=>c.cov==='SCT');
  const ts=has(m,/TS/), precip=has(m,/(DZ|RA|SN|SG|PL|GR|GS|UP)/), heavy=has(m,/^\+/), light=has(m,/^-/)||has(m,/DZ/), cb=cl.some(c=>c.cb==='CB');
  let k, over={};
  if(ts)k='storm';
  else if(precip&&(ceilFt!=null||heavy||!cl.length)){ k='rain'; if(light)over.rain=0.35; if(heavy)over.rain=0.9; if(!ceilFt){ over.deck=0.8; } }
  else if(anyOvc)k='overcast';
  else if(anyBkn){ k=ceilFt!=null&&ceilFt<3000?'overcast':'cloudy'; if(k==='overcast')over.deck=0.72; }
  else if(anySct||cb)k=precip?'rain':'cloudy';
  else if(cl.length)k='few';
  else k='clear';
  if(k==='cloudy'&&!anyBkn)over.cu=30;               // scattered: fewer cumulus than broken
  const M=0.3048;
  if(k==='overcast'||k==='rain'||k==='storm'){ const b=ceilFt!=null?ceilFt:lowest!=null?lowest:(k==='storm'?2500:2000); over.base=Math.max(60,Math.min(3000,b*M)); }
  else if(lowest!=null)over.base=Math.max(300,Math.min(3000,lowest*M));
  // visibility and how deep the murk is: fog hugs the ground, mist and haze go higher, rain murk goes up to the cloud
  if(m.visM<9000){ over.visM=Math.max(150,m.visM);
    over.fogTop=has(m,/FG/)?180:has(m,/BR/)?500:has(m,/(HZ|FU|DU|SA)/)?1500:(over.base||900); }
  return {k,over}; };

/* ---------- plain English ---------- */
const COV={FEW:'a few clouds',SCT:'scattered cloud',BKN:'broken cloud',OVC:'overcast',VV:'sky obscured'};
const WXW={DZ:'drizzle',RA:'rain',SN:'snow',SG:'snow grains',PL:'ice pellets',GR:'hail',GS:'small hail',BR:'mist',FG:'fog',HZ:'haze',FU:'smoke',DU:'dust',SA:'sand',SQ:'squalls',UP:'precipitation'};
function wxWords(w){ let s=w, pre=''; if(s[0]==='+'){pre='heavy ';s=s.slice(1);} else if(s[0]==='-'){pre='light ';s=s.slice(1);} else if(s.startsWith('VC')){s=s.slice(2); return 'nearby '+wxWords(s);}
  let d=''; if(s.startsWith('TS')){ d='thunderstorm'; s=s.slice(2); return pre+d+(s?' with '+wxWords(s):''); }
  if(s.startsWith('SH')){ d=' showers'; s=s.slice(2); } if(s.startsWith('FZ')){ pre+='freezing '; s=s.slice(2); }
  if(s.startsWith('BC')){ pre+='patches of '; s=s.slice(2); } else if(s.startsWith('MI')){ pre+='shallow '; s=s.slice(2); } else if(/^(PR|DR|BL)/.test(s))s=s.slice(2);
  const parts=[]; for(let j=0;j<s.length;j+=2)if(WXW[s.slice(j,j+2)])parts.push(WXW[s.slice(j,j+2)]);
  return (pre+parts.join(' and ')+d).trim(); }
const ft=n=>Math.round(n).toLocaleString('en-AU');
L.words=function(m){ if(!m)return ''; const o=[], w=m.wind;
  if(!w.spd||w.spd<2)o.push('Calm wind'); else o.push((w.vrb?'Light and variable wind':'Wind from '+String(w.dir).padStart(3,'0')+'°')+' at '+w.spd+' kt'+(w.gust?', gusting '+w.gust:''));
  o.push(m.visM>=10000?'visibility 10 km or more':m.visM>=5000?'visibility '+Math.round(m.visM/1000)+' km':'visibility '+ft(m.visM)+' m');
  if(m.wx.length)o.push(m.wx.map(wxWords).filter(Boolean).join(', '));
  if(m.cavok)o.push('no cloud below 5,000 ft');
  else if(m.clouds.length)o.push(m.clouds.map(c=>(c.cov==='VV'?'sky obscured, vertical visibility '+ft(c.ft||0)+' ft':COV[c.cov]+(c.ft!=null?' at '+ft(c.ft)+' ft':''))+(c.cb==='CB'?' (thunderclouds)':c.cb==='TCU'?' (towering cumulus)':'')).join(', '));
  else o.push('no cloud');
  if(m.temp!=null)o.push(m.temp+'°C');
  if(m.qnh)o.push('QNH '+m.qnh);
  const s=o.join(', ')+'.'; return s[0].toUpperCase()+s.slice(1); };
L.age=function(m){ if(!m||!m.time)return ''; const n=Math.max(0,Math.round((Date.now()-m.time)/60000)); return n<90?n+' min ago':Math.round(n/60)+' h ago'; };

/* ---------- fetching ---------- */
function timeout(p,ms){ return Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(new Error('timeout')),ms))]); }
async function vatsim(ids){ const r=await timeout(fetch('https://metar.vatsim.net/metar.php?id='+ids.join(',')),6000); if(!r.ok)throw new Error('vatsim '+r.status);
  const out={}; for(const line of (await r.text()).split('\n')){ const m=L.parse(line); if(m&&ids.includes(m.icao))out[m.icao]=m; } return out; }
// Model weather (Open-Meteo) turned into the same shape as a decoded METAR
async function model(ap){ const u='https://api.open-meteo.com/v1/forecast?latitude='+ap.lat.toFixed(3)+'&longitude='+ap.lon.toFixed(3)+
    '&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,cloud_cover,cloud_cover_low,weather_code,pressure_msl&wind_speed_unit=kn';
  const r=await timeout(fetch(u),6000); if(!r.ok)throw new Error('open-meteo '+r.status); const c=(await r.json()).current; if(!c)throw new Error('no data');
  const m={icao:ap.icao,src:'model',time:new Date(c.time+'Z'),wind:{dir:Math.round(c.wind_direction_10m/10)*10,spd:Math.round(c.wind_speed_10m),gust:c.wind_gusts_10m>c.wind_speed_10m+9?Math.round(c.wind_gusts_10m):0,vrb:false},
    visM:Math.min(10000,Math.round(c.visibility||10000)),wx:[],clouds:[],cavok:false,temp:Math.round(c.temperature_2m),dew:null,qnh:Math.round(c.pressure_msl||1013)};
  const code=c.weather_code|0, cc=c.cloud_cover||0, low=c.cloud_cover_low||0;
  if(code===45||code===48)m.wx.push('FG'); else if(code>=51&&code<=57)m.wx.push(code>=55?'DZ':'-DZ'); else if(code>=61&&code<=67)m.wx.push(code===61?'-RA':code===65?'+RA':'RA');
  else if(code>=71&&code<=77)m.wx.push('SN'); else if(code>=80&&code<=82)m.wx.push(code===82?'+SHRA':'SHRA'); else if(code>=95)m.wx.push('TSRA');
  const cov=cc<10?null:cc<30?'FEW':cc<60?'SCT':cc<90?'BKN':'OVC'; if(cov)m.clouds.push({cov,ft:low>50||m.wx.length?1500:3500,cb:code>=95?'CB':''});
  m.raw='Model weather (no METAR): '+L.words(m); return m; }
L.fetch=async function(icaos,force){ icaos=[...new Set(icaos)]; const now=Date.now(), out={};
  const need=icaos.filter(ic=>force||!cache[ic]||now-cache[ic].t>TTL);
  if(need.length){ let got={}; try{ got=await vatsim(need); }catch(e){ got={}; }
    for(const ic of need){ let m=got[ic]; if(!m){ try{ m=await model(FS.sim.APT[ic]); }catch(e){ m=null; } } if(m)cache[ic]={t:now,m}; } }
  for(const ic of icaos)out[ic]=cache[ic]?cache[ic].m:null; return out; };

/* ---------- runway in use ---------- */
// The long runways (within 20% of the longest, or 2,800 m+) and, among those, the one with the most headwind.
// In calm wind (under 5 kt) the runway stays as it is.
L.runway=function(ap,m,cur){ if(!ap||!m)return cur; const w=m.wind; if(!w.spd||w.spd<5||w.dir==null)return cur;
  const lmax=Math.max(...ap.ends.map(e=>e.len)), ok=ap.ends.filter(e=>e.len>=Math.min(2800,lmax*0.8));
  const hw=e=>w.spd*Math.cos((w.dir-e.hdg)*Math.PI/180);
  const best=[...ok].sort((a,b)=>hw(b)-hw(a)||b.len-a.len)[0];
  const curE=ap.ends.find(e=>e.id===cur); if(curE&&ok.includes(curE)&&hw(curE)>=hw(best)-1)return cur;
  return best?best.id:cur; };

/* ---------- applying it ---------- */
L.on=()=>O().sky==='live';
L.load=function(force){ const opt=O(), ids=[opt.from,opt.to]; const key=ids.join('-');
  if(!force&&L.busy&&L.busy.key===key)return L.busy.p;
  const p=L.fetch(ids,force).then(r=>{ L.dep=r[ids[0]]; L.arr=r[ids[1]]; L.err=!L.dep&&!L.arr; return r; });
  L.busy={key,p}; p.then(()=>{ if(L.err&&L.busy&&L.busy.p===p)L.busy=null; }); return p; };
// wind for a start: departure, or arrival for the approach starts
L.windFor=function(side){ const m=(side==='arr'?L.arr:L.dep)||L.dep||L.arr; if(!m)return null; const w=m.wind;
  return {dir:w.dir==null?(S.fms&&S.fms.arrRwy?Math.round(S.fms.arrRwy.hdg/10)*10:0):w.dir,spd:w.spd,gust:!!w.gust,gustKt:w.gust}; };
L.setSky=function(side){ L.side=side; const m=(side==='arr'?L.arr:L.dep)||L.dep||L.arr; const ps=L.preset(m); if(FS.wx)FS.wx.set(ps.k,ps.over); L.cur=ps; };
L.setQnh=function(m){ if(!m||!m.qnh||!S.fms)return; S.fms.qnh=m.qnh; if(S.fcu&&S.fcu.efis)for(const e of S.fcu.efis)e.qnh=m.qnh; };
// at the start of a flight (after sim.setup): sky, QNH, wind and gusts from the right end of the route
L.start=function(st){ if(!L.on())return; const side=st==='final'||st==='tod'?'arr':'dep'; L.setSky(side); L.setQnh(side==='arr'?L.arr||L.dep:L.dep||L.arr);
  const w=L.windFor(side); if(w){ S.wind.dir=w.dir; S.wind.spd=w.spd; S.wind.gust=w.gustKt?Math.max(3,(w.gustKt-w.spd)*0.8):0; } L.blendT=0; };
// every frame in flight: the wind blends from the departure to the arrival report along the route,
// the clouds and rain change over at halfway, and the crew sets the arrival QNH there too
L.tick=function(dt){ if(!L.on()||!S.fms||!S.fms.to||!L.dep||!L.arr)return; if((L.blendT=(L.blendT||0)+dt)<0.5)return; L.blendT=0;
  const f=S.fms, D=S.routeDist||1, dTo=FS.sim.dist(S.lat,S.lon,f.to.lat,f.to.lon); if(D<2000)return;
  const x=Math.min(1,Math.max(0,1-dTo/D)), k=x<0.3?0:x>0.7?1:(x-0.3)/0.4, s=k*k*(3-2*k);
  const a=L.dep.wind, b=L.arr.wind, vec=w=>{ const r=(w.dir==null?0:w.dir)*Math.PI/180; return [Math.sin(r)*w.spd,Math.cos(r)*w.spd]; };
  const va=vec(a), vb=vec(b), vx=va[0]+(vb[0]-va[0])*s, vy=va[1]+(vb[1]-va[1])*s, sp=Math.hypot(vx,vy);
  S.wind.spd=sp; if(sp>0.5)S.wind.dir=(Math.atan2(vx,vy)*180/Math.PI+360)%360;
  const g=(a.gust?a.gust-a.spd:0)*(1-s)+(b.gust?b.gust-b.spd:0)*s; S.wind.gust=g>0?Math.max(3,g*0.8):0;
  const side=x>=0.5?'arr':'dep'; if(side!==L.side){ L.setSky(side); if(side==='arr'){ L.setQnh(L.arr); if(FS.toast)FS.toast('Weather at '+f.to.icao+': '+L.words(L.arr),7000); } } };
})();
