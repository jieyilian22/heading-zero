/* Heading Zero: time of day.
   The time is a real moment. Presets put it where the real sun is for the chosen city on today's date:
   Dawn (sun just up), Day (sun highest), Sunset (sun about 3 degrees above the horizon, going down) and Night
   (well after dark). Now is the real time. The slider picks any local clock time in that city.
   Sun and Moon positions are low precision (about 1 degree), plenty for lighting.
   Time zones come from OpenFlights (ODbL), checked by hand, so local clock times are right, daylight saving included. */
(function(){
'use strict';
const T=FS.tod={}, DEG=Math.PI/180;
const ZONES={
 'Africa/Addis_Ababa':'HAAB',
 'Africa/Cairo':'HECA',
 'Africa/Casablanca':'GMMN',
 'Africa/Johannesburg':'FAOR FACT',
 'Africa/Lagos':'DNMM',
 'Africa/Nairobi':'HKJK',
 'America/Anchorage':'PANC',
 'America/Bogota':'SKBO',
 'America/Buenos_Aires':'SAEZ',
 'America/Cancun':'MMUN',
 'America/Chicago':'KORD KDFW KIAH',
 'America/Denver':'KDEN',
 'America/Lima':'SPIM',
 'America/Los_Angeles':'KLAS KLAX KSFO KSEA',
 'America/Mexico_City':'MMMX',
 'America/New_York':'KJFK KEWR KBOS KIAD KATL KMIA KMCO',
 'America/Panama':'MPTO',
 'America/Phoenix':'KPHX',
 'America/Santiago':'SCEL',
 'America/Sao_Paulo':'SBGR SBGL',
 'America/Toronto':'CYYZ CYUL',
 'America/Vancouver':'CYVR',
 'Asia/Bahrain':'OBBI',
 'Asia/Bangkok':'VTBS VTBD',
 'Asia/Calcutta':'VIDP VABB VOBL VOMM',
 'Asia/Colombo':'VCBI',
 'Asia/Dubai':'OMDB OMAA',
 'Asia/Hong_Kong':'VHHH',
 'Asia/Jakarta':'WIII',
 'Asia/Jerusalem':'LLBG',
 'Asia/Karachi':'OPKC',
 'Asia/Kuala_Lumpur':'WMKK',
 'Asia/Kuwait':'OKKK',
 'Asia/Macau':'VMMC',
 'Asia/Manila':'RPLL',
 'Asia/Qatar':'OTHH',
 'Asia/Riyadh':'OERK OEJN',
 'Asia/Saigon':'VVTS VVNB',
 'Asia/Seoul':'RKSI RKPC',
 'Asia/Shanghai':'ZBAA ZSPD ZSSS ZGGG ZGSZ ZUUU ZPPP ZSHC ZLXY ZBAD',
 'Asia/Singapore':'WSSS',
 'Asia/Taipei':'RCTP',
 'Asia/Tokyo':'RJTT RJAA RJBB RJCC RJFF',
 'Australia/Adelaide':'YPAD',
 'Australia/Brisbane':'YBBN YBCG',
 'Australia/Melbourne':'YMML',
 'Australia/Perth':'YPPH',
 'Australia/Sydney':'YSSY YSCB',
 'Europe/Amsterdam':'EHAM',
 'Europe/Athens':'LGAV',
 'Europe/Berlin':'EDDF EDDM EDDB',
 'Europe/Brussels':'EBBR',
 'Europe/Budapest':'LHBP',
 'Europe/Copenhagen':'EKCH',
 'Europe/Dublin':'EIDW',
 'Europe/Helsinki':'EFHK',
 'Europe/Istanbul':'LTFJ LTFM',
 'Europe/Lisbon':'LPPT',
 'Europe/London':'EGLL EGKK EGCC EGPH',
 'Europe/Madrid':'LEMD LEBL',
 'Europe/Moscow':'UUEE',
 'Europe/Oslo':'ENGM',
 'Europe/Paris':'LFPG LFPO LFMN',
 'Europe/Prague':'LKPR',
 'Europe/Rome':'LIRF LIMC',
 'Europe/Stockholm':'ESSA',
 'Europe/Vienna':'LOWW',
 'Europe/Warsaw':'EPWA',
 'Europe/Zurich':'LSZH',
 'Pacific/Auckland':'NZAA NZCH',
 'Pacific/Honolulu':'PHNL'};
const TZ={}; for(const z in ZONES)for(const ic of ZONES[z].split(' '))TZ[ic]=z;
const apt=ic=>(typeof AIRPORTS!=='undefined'?AIRPORTS:[]).find(a=>a.icao===ic);
T.place=function(ic){ const a=apt(ic); return a?{ic,lat:a.lat,lon:a.lon,zone:TZ[ic]||null,city:FS.cityName?FS.cityName(ic):(a.city||ic)}:null; };
T.nearest=function(lat,lon){ let b=null,bd=1e9; for(const a of (typeof AIRPORTS!=='undefined'?AIRPORTS:[])){ const d=Math.hypot(a.lat-lat,(a.lon-lon)*Math.cos(lat*DEG)); if(d<bd){bd=d;b=a;} } return b?b.icao:null; };

/* ---------- Sun and Moon ---------- */
const jd=ms=>(ms-Date.UTC(2000,0,1,12))/864e5;
function horizon(ra,dec,ms,lat,lon){ const d=jd(ms), gmst=((18.697374558+24.06570982441908*d)%24+24)%24, ha=(gmst*15+lon)*DEG-ra, la=lat*DEG;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
  const az=Math.atan2(-Math.sin(ha),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(ha));
  return {el:el/DEG,az:((az/DEG)%360+360)%360}; }
function eclToEq(L,B,d){ const e=(23.439-3.6e-7*d)*DEG; return {ra:Math.atan2(Math.sin(L)*Math.cos(e)-Math.tan(B)*Math.sin(e),Math.cos(L)), dec:Math.asin(Math.sin(B)*Math.cos(e)+Math.cos(B)*Math.sin(e)*Math.sin(L))}; }
function sunLon(d){ const g=(357.529+0.98560028*d)*DEG, q=280.459+0.98564736*d; return (q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*DEG; }
T.sun=function(ms,lat,lon){ const d=jd(ms), q=eclToEq(sunLon(d),0,d); return horizon(q.ra,q.dec,ms,lat,lon); };
T.moon=function(ms,lat,lon){ const d=jd(ms), L=(218.316+13.176396*d)*DEG, M=(134.963+13.064993*d)*DEG, F=(93.272+13.229350*d)*DEG;
  const lo=L+6.289*DEG*Math.sin(M), la=5.128*DEG*Math.sin(F), q=eclToEq(lo,la,d), h=horizon(q.ra,q.dec,ms,lat,lon);
  h.illum=(1-Math.cos(lo-sunLon(d)))/2; return h; };

/* ---------- clocks ---------- */
const fmtCache={};
function offH(ms,p){ if(p&&p.zone){ try{ const f=fmtCache[p.zone]||(fmtCache[p.zone]=new Intl.DateTimeFormat('en-US',{timeZone:p.zone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}));
    const g={}; for(const x of f.formatToParts(new Date(ms)))g[x.type]=+x.value;
    return (Date.UTC(g.year,g.month-1,g.day,g.hour%24,g.minute,g.second)-Math.floor(ms/1000)*1000)/36e5; }catch(e){} }
  return Math.round((p?p.lon:0)/15); }
T.localHour=function(ms,p){ const h=(ms/36e5+offH(ms,p))%24; return (h+24)%24; };
T.fmt=function(ms,p){ const h=T.localHour(ms,p), hh=Math.floor(h+1e-6), mm=Math.floor((h-hh)*60+1e-4); return ((hh+11)%12+1)+':'+String(mm).padStart(2,'0')+' '+(hh<12?'am':'pm'); };
T.hourLabel=function(h){ h=((h%24)+24)%24; const hh=Math.floor(h+1e-6), mm=Math.round((h-hh)*60); return ((hh+11)%12+1)+':'+String(mm%60).padStart(2,'0')+' '+(hh<12?'am':'pm'); };
// UTC moment of local clock hour h today in the place
T.at=function(p,h,ref){ ref=ref||Date.now(); const o=offH(ref,p), day=Math.floor((ref+o*36e5)/864e5)*864e5;
  let ms=day+h*36e5-o*36e5; const o2=offH(ms,p); if(o2!==o)ms+= (o-o2)*36e5; return ms; };

/* ---------- presets from the real sun ---------- */
const presetCache={};
T.presets=function(p,ref){ if(!p)return null; ref=ref||Date.now(); const day0=T.at(p,0,ref), key=p.ic+':'+day0; if(presetCache[key])return presetCache[key];
  const st=5*60e3, n=288+72, el=[]; for(let i=0;i<=n;i++)el.push(T.sun(day0+i*st,p.lat,p.lon).el);
  let top=0,low=0; for(let i=0;i<=288;i++){ if(el[i]>el[top])top=i; if(el[i]<el[low])low=i; }
  const cross=(lim,up,from,to)=>{ for(let i=Math.max(1,from);i<=to;i++){ if(up?(el[i-1]<lim&&el[i]>=lim):(el[i-1]>lim&&el[i]<=lim))return i; } return -1; };
  const at=i=>day0+i*st;
  let dawn=cross(1,true,1,top), dusk=cross(3,false,top,n), night=-1;
  if(dawn<0)dawn=el[top]>1?0:top; if(dusk<0)dusk=top;
  const set=cross(-14,false,Math.max(dusk,top),n); night=set>=0?Math.min(n,set+9):(low>top?low:cross(-1e9,false,0,0)<0?low:low);
  const r={dawn:at(dawn),day:at(top),dusk:at(dusk),night:at(night)}; presetCache[key]=r; return r; };
T.instant=function(spec,p){ if(spec==='now'||!p)return Date.now(); if(typeof spec==='number')return T.at(p,spec);
  const r=T.presets(p); return r&&r[spec]!==undefined?r[spec]:r.day; };

/* ---------- how it looks ---------- */
// Keyframes by sun elevation (degrees). Google city tint, haze, lights; Three.js sky and lights for the plane;
// cloud colour; satellite imagery brightness for standard buildings.
const H=s=>{ const n=parseInt(s.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
const KF=[
 {el:-14,tint:[0.11,0.13,0.21],haze:H('#0b1220'),hazeSun:H('#0d1424'),hazeK:1/20000,lights:1,  top:H('#03060e'),hor:H('#0c1628'),fog:H('#0b1424'),sun:0.10,sunC:H('#9fb4ff'),hemi:0.10,amb:0.05,vis:50000,cloud:H('#3a3844'),cloudB:0.3,bing:[0.22,0.35,1.3]},
 {el:-7, tint:[0.25,0.26,0.38],haze:H('#232c46'),hazeSun:H('#3a3452'),hazeK:1/22000,lights:0.9,top:H('#0e1838'),hor:H('#3a3a5a'),fog:H('#2a3048'),sun:0.16,sunC:H('#a8a8ff'),hemi:0.15,amb:0.07,vis:55000,cloud:H('#4a4660'),cloudB:0.4,bing:[0.4,0.6,1.15]},
 {el:-2, tint:[0.55,0.46,0.48],haze:H('#5c5068'),hazeSun:H('#d89070'),hazeK:1/24000,lights:0.5,top:H('#1e2c5a'),hor:H('#c07a6a'),fog:H('#7a6070'),sun:0.35,sunC:H('#ff9060'),hemi:0.25,amb:0.09,vis:55000,cloud:H('#d8a0a0'),cloudB:0.7,bing:[0.6,0.8,1.1]},
 {el:3,  tint:[0.98,0.74,0.55],haze:H('#b0949a'),hazeSun:H('#ffc888'),hazeK:1/24000,lights:0.12,top:H('#2c3c6a'),hor:H('#f0a874'),fog:H('#c8a08a'),sun:0.8,sunC:H('#ffb27a'),hemi:0.35,amb:0.12,vis:60000,cloud:H('#ffdcc4'),cloudB:1,bing:[0.8,0.9,1.08]},
 {el:10, tint:[1.0,0.9,0.78], haze:H('#c4c2c4'),hazeSun:H('#f0d4a8'),hazeK:1/40000,lights:0,  top:H('#3268b0'),hor:H('#d8d0c8'),fog:H('#d0ccc4'),sun:0.95,sunC:H('#ffe2c0'),hemi:0.5,amb:0.15,vis:80000,cloud:H('#fff0e0'),cloudB:1,bing:[0.95,0.95,1.02]},
 {el:25, tint:[1,1,1],        haze:H('#c4d4e6'),hazeSun:H('#e8eef4'),hazeK:1/60000,lights:0,  top:H('#3a78c4'),hor:H('#c8dcef'),fog:H('#c4d6e6'),sun:1.05,sunC:H('#fff6e8'),hemi:0.6,amb:0.18,vis:90000,cloud:H('#ffffff'),cloudB:1,bing:[1,1,1]}];
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
T.look=function(st){ const e=st.el; let i=0; while(i<KF.length-2&&e>KF[i+1].el)i++;
  const a=KF[i], b=KF[i+1], t=Math.max(0,Math.min(1,(e-a.el)/(b.el-a.el))), o={};
  for(const k in a)if(k!=='el')o[k]=mix(a[k],b[k],t);
  // dawn: a little pinker and cooler than sunset
  if(st.rising&&e>-8&&e<10){ const w=Math.min(1,(10-e)/6)*Math.min(1,(e+8)/4)*0.6; const pk=[0.98,0.9,1.06];
    for(const k of ['tint','hor','hazeSun','cloud'])o[k]=o[k].map((v,j)=>v*(1+(pk[j]-1)*w)); }
  // moonlight on the city and the plane
  const m=st.moon, mu=m?Math.max(0,Math.sin(m.el*DEG))*m.illum:0, dark=Math.max(0,Math.min(1,(-e-2)/8));
  o.moonUp=m&&m.el>3; o.moonLight=mu*dark;
  o.tint=o.tint.map((v,j)=>v+o.moonLight*[0.06,0.07,0.1][j]); o.sun+=o.moonLight*0.1;
  return o; };
T.state=function(ms,lat,lon){ const s=T.sun(ms,lat,lon); s.rising=T.sun(ms+6e5,lat,lon).el>s.el; s.moon=T.moon(ms,lat,lon); s.ms=ms; return s; };
// legacy buckets used by cockpit lighting and runway lights
T.bucket=el=>el<-5?'night':el<8?'dusk':'day';
})();
