/* Beginner navigation: direction arrow with distance/turn readout and a corner mini-map (casual and kids) */
(function(){
const FS=window.FS; const N=FS.nav={}; let mapImg=null, mapW=0, mapH=0, last=0; N.tilesInfo=()=>({n:tiles.size,ok:[...tiles.values()].filter(t=>t.ok).length,errs,src:lastSrc});
function buildMap(){ const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>{ try{ const w=im.width,h=im.height, c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.drawImage(im,0,0); const d=x.getImageData(0,0,w,h), p=d.data;
    for(let i=0;i<p.length;i+=4){ const e=p[i]*30, land=p[i+1]>127, urb=p[i+2]>127; let r,g,b;
      if(!land){ r=38; g=92; b=140; } else if(urb){ r=196; g=186; b=170; } else { const t=Math.min(1,e/2500); r=118+70*t; g=150+20*t-30*Math.max(0,t-0.6); b=88+40*t; if(e>3500){r=g=b=235;} }
      p[i]=r; p[i+1]=g; p[i+2]=b; p[i+3]=255; }
    x.putImageData(d,0,0); mapImg=c; mapW=w; mapH=h; }catch(e){ mapImg=im; mapW=im.width; mapH=im.height; } }; im.src='scenery/global.png'; }
N.init=function(){ buildMap(); };
const $=id=>document.getElementById(id);
function wrap180(a){ return ((a+540)%360)-180; }
N.target=function(opt,S){ const sim=FS.sim; if(opt.mode==='kids'){ // Explore a city: next unseen landmark, else the nearest airport
    const seen=S._seen||(S._seen={}); let lm=null,ld=40000; for(const l of (FS.landmarks&&FS.landmarks.list)||[]){ if(l.t==='cbd'||!l.f)continue; const dd=sim.dist(S.lat,S.lon,l.lat,l.lon); if(dd<1300)seen[l.n]=1; if(!seen[l.n]&&dd<ld){ld=dd;lm=l;} }
    if(lm)return {lat:lm.lat,lon:lm.lon,name:lm.n,kind:'lm'};
    let best=null,bd=1e15; for(const a of FS.AIRPORTS||[]){ if(!sim.APT[a.icao])continue; const d=sim.dist(S.lat,S.lon,a.lat,a.lon); if(d<bd){bd=d;best=a;} } return best?{lat:best.lat,lon:best.lon,name:FS.cityName?FS.cityName(best.icao):best.icao,icao:best.icao,kind:'apt'}:null; }
  const f=S.fms; const wp=f.route[f.leg]; const to=f.to; if(!to)return null; const toName=(FS.cityName?FS.cityName(to.icao):to.icao);
  const dTo=sim.dist(S.lat,S.lon,to.lat,to.lon);
  if(wp)return {lat:wp.lat,lon:wp.lon,name:toName,kind:'wp',dTo,wpKind:wp.kind};
  return {lat:to.lat,lon:to.lon,name:toName,kind:'dest',dTo}; };
N.tick=function(opt,S,state){ const show=state==='flight'&&opt.mode!=='study'&&S.d&&!(opt.mode==='kids'&&S.onGround&&!S.airborneOnce&&false); const g=$('navGuide'), mm=$('miniMap'); if(!g)return;
  let gShow=show&&!S.onGround; if(gShow&&opt.mode==='kids'){ const T0=N.target(opt,S); gShow=!!T0&&FS.sim.dist(S.lat,S.lon,T0.lat,T0.lon)>(T0.kind==='lm'?600:15000)&&!(S.kid&&S.kid.ph==='approach'); } g.style.display=gShow?'flex':'none'; mm.style.display=show?'block':'none'; if(!show)return; const now=performance.now(); if(now-last<200)return; last=now;
  const sim=FS.sim, d=S.d; const T=N.target(opt,S); if(T){ const brg=sim.brg(S.lat,S.lon,T.lat,T.lon), dm=sim.dist(S.lat,S.lon,T.lat,T.lon), rel=wrap180(brg-(d.trk!=null?d.trk:d.att.hdg)); $('navArr').style.transform='rotate('+rel.toFixed(0)+'deg)';
    let turn=Math.abs(rel)<8?'straight ahead':(rel<0?'turn left ':'turn right ')+Math.round(Math.abs(rel)/5)*5+'°';
    if(opt.mode==='kids'){ const km=dm/1000; $('navTxt').innerHTML='<b>'+(T.kind==='lm'?'★ Next sight: '+esc(T.name):'✈ '+esc(T.name)+' airport')+'</b><span>'+(km<10?km.toFixed(1):Math.round(km))+' km · '+(Math.abs(rel)<10?'straight ahead!':rel<0?'that way ◀':'that way ▶')+'</span>'; }
    else { const nm=(T.dTo||dm)/1852; $('navTxt').innerHTML='<b>'+esc(T.name)+'</b><span>'+(nm<10?nm.toFixed(1):Math.round(nm))+' nm to go · '+(T.wpKind==='rwy'?'runway ':T.wpKind==='faf'||T.wpKind==='if'?'line up for landing, ':'')+turn+(sim.apEngaged()&&S.ap.lat==='NAV'?' · autopilot is steering':'')+'</span>'; } }
  drawMap(opt,S,T); };
function esc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
// Map tiles, fetched only for what the mini-map shows. Two sources:
// - Google Maps (roadmap) while Google's photoreal cities are on, because Cesium's terms for Google content don't
//   allow a non-Google map next to it (see FS.cz.mapProvider). Google's logo and map data credit go on the map.
// - OpenStreetMap's standard tiles otherwise, cached by the browser as the OSM tile usage policy asks, with the
//   attribution on the map. If they can't load, the built-in coloured map underneath stays.
const OSM_URL='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const tiles=new Map(), errs={osm:0,google:0}; let gmap=null, lastSrc=null;
function tile(src,z,x,y,load){ const k=src+'/'+z+'/'+x+'/'+y; let t=tiles.get(k); if(t){ t.t=performance.now(); return t; } if(!load)return null;
  if(tiles.size>=120){ let ok=null,ot=1e18; for(const [kk,v] of tiles)if(v.t<ot){ ot=v.t; ok=kk; } const o=tiles.get(ok); if(o&&o.img&&o.img.close)try{ o.img.close(); }catch(e){} tiles.delete(ok); }
  t={img:null,ok:false,bad:false,flip:false,t:performance.now()};
  if(src==='osm'){ const img=new Image(); t.img=img; img.onload=()=>{ t.ok=true; errs.osm=0; }; img.onerror=()=>{ t.bad=true; errs.osm++; };
    img.src=OSM_URL.replace('{z}',z).replace('{x}',x).replace('{y}',y); }
  else { let p=null; try{ p=gmap&&gmap.requestImage(x,y,z); }catch(e){} if(!p)return null; // busy: asked again next time
    // Cesium hands back image bitmaps upside down (ready for WebGL); drawTile turns them the right way up
    p.then(im=>{ if(!im){ t.bad=true; return; } t.img=im; t.flip=typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap; t.ok=true; errs.google=0; }).catch(()=>{ t.bad=true; errs.google++; }); }
  tiles.set(k,t); return t; }
// draw the square (sx, sy, size s) of a tile at (dx, dy, size ds)
function drawTile(x,t,sx,sy,s,dx,dy,ds){ if(!t.flip){ x.drawImage(t.img,sx,sy,s,s,dx,dy,ds,ds); return; }
  const h=t.img.height; x.save(); x.translate(dx,dy+ds); x.scale(1,-1); x.drawImage(t.img,sx,h-sy-s,s,s,0,0,ds,ds); x.restore(); }
const mercX=lon=>(lon+180)/360, mercY=lat=>{ const s=Math.sin(Math.max(-85.05,Math.min(85.05,lat))*Math.PI/180); return 0.5-Math.log((1+s)/(1-s))/(4*Math.PI); };
function drawMap(opt,S,T){ const c=$('miniMap'), x=c.getContext('2d'), sim=FS.sim, f=S.fms;
  // sharp on high-resolution screens: the canvas holds device pixels, drawing uses a 240 x 240 layout
  const W=240, H=240, dpr=Math.min(2,window.devicePixelRatio||1), PX=Math.round(W*Math.max(1,dpr*(c.clientWidth||200)/W));
  if(c.width!==PX){ c.width=PX; c.height=PX; } x.setTransform(PX/W,0,0,PX/W,0,0);
  // span: kids 40 km around the plane; casual fits plane + destination (min 150 km)
  let cLat=S.lat, cLon=S.lon, spanKm=opt.mode==='kids'?40:150;
  if(opt.mode!=='kids'&&f.to){ const dk=sim.dist(S.lat,S.lon,f.to.lat,f.to.lon)/1000; if(dk<1500){ cLat=(S.lat+f.to.lat)/2; cLon=S.lon+wrap180(f.to.lon-S.lon)/2; spanKm=Math.max(150,dk*1.35); } else spanKm=900; }
  // web-mercator zoom: the level whose pixels are at least as big as the map's, so labels stay readable
  const kmPerPx=spanKm/W, cosL=Math.cos(cLat*Math.PI/180), mpp=kmPerPx*1000;
  const z=Math.max(1,Math.min(13,Math.floor(Math.log2(156543.03*cosL/mpp)))), n=2**z, wpx=256*n, sc=156543.03*cosL/n/mpp;
  const cx=mercX(cLon)*wpx, cy=mercY(cLat)*wpx;
  const toXY=(la,lo)=>{ let dx=mercX(lo)*wpx-cx; if(dx>wpx/2)dx-=wpx; else if(dx<-wpx/2)dx+=wpx; return [W/2+dx*sc,H/2+(mercY(la)*wpx-cy)*sc]; };
  // with Google's photoreal cities on, only Google's map may be shown (a plain background until it loads, or if it can't)
  const czg=!!(FS.cz&&FS.cz.g3d&&FS.cz.mapProvider), gp=czg?FS.cz.mapProvider():false; gmap=gp||null;
  const src=czg?(gp&&errs.google<12?'google':null):(errs.osm<12?'osm':null); lastSrc=src;
  x.fillStyle=czg?'#e8e4dc':'#265c8c'; x.fillRect(0,0,W,H);
  if(mapImg&&!czg){ const degW=spanKm/(111.32*cosL), degH=spanKm/110.57; const sx=(cLon-degW/2+180)/360*mapW, sy=(90-(cLat+degH/2))/180*mapH, sw=degW/360*mapW, sh=degH/180*mapH; x.imageSmoothingEnabled=true; try{ x.drawImage(mapImg,sx,sy,sw,sh,0,0,W,H); if(sx<0)x.drawImage(mapImg,sx+mapW,sy,sw,sh,0,0,W,H); if(sx+sw>mapW)x.drawImage(mapImg,sx-mapW,sy,sw,sh,0,0,W,H); }catch(e){} }
  if(src){ const tx0=Math.floor((cx-W/2/sc)/256), tx1=Math.floor((cx+W/2/sc)/256), ty0=Math.max(0,Math.floor((cy-H/2/sc)/256)), ty1=Math.min(n-1,Math.floor((cy+H/2/sc)/256)), ts=256*sc;
    for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){ const X=((tx%n)+n)%n, dx=W/2+(tx*256-cx)*sc, dy=H/2+(ty*256-cy)*sc; const t=tile(src,z,X,ty,true);
      try{ if(t&&t.ok){ drawTile(x,t,0,0,t.img.width,dx,dy,ts+0.6); continue; }
        // still loading: show the part of an already loaded parent tile meanwhile
        for(let k=1;k<=3&&z-k>=0;k++){ const p=tile(src,z-k,X>>k,ty>>k,false); if(p&&p.ok){ const q=p.img.width>>k; drawTile(x,p,(X%(1<<k))*q,(ty%(1<<k))*q,q,dx,dy,ts+0.6); break; } } }catch(e){} } }
  // route
  if(opt.mode!=='kids'&&f.route&&f.route.length){ x.strokeStyle='#ff4fd8'; x.lineWidth=3; x.setLineDash([]); x.beginPath(); let p=toXY(S.lat,S.lon); x.moveTo(p[0],p[1]); for(const w of f.route.slice(f.leg)){ p=toXY(w.lat,w.lon); x.lineTo(p[0],p[1]); } x.stroke(); }
  // airports
  x.font='bold 12px system-ui,sans-serif'; x.textAlign='center';
  for(const a of FS.AIRPORTS||[]){ if(!sim.APT[a.icao])continue; const [px,py]=toXY(a.lat,a.lon); if(px<-20||py<-20||px>W+20||py>H+20)continue; const dest=opt.mode!=='kids'&&f.to&&a.icao===f.to.icao, near=T&&T.icao===a.icao;
    x.fillStyle=dest||near?'#ffd23f':'#fff'; x.strokeStyle='#000'; x.lineWidth=2; x.beginPath(); x.arc(px,py,dest||near?7:4,0,7); x.fill(); x.stroke();
    if(dest||near||opt.mode==='kids'){ const nm=FS.cityName?FS.cityName(a.icao):a.icao; x.lineWidth=3; x.strokeStyle='rgba(0,0,0,.75)'; x.strokeText(nm,px,py-11); x.fillStyle='#fff'; x.fillText(nm,px,py-11); } }
  // landmarks (kids)
  if(opt.mode==='kids'&&FS.landmarks){ x.font='11px system-ui,sans-serif'; for(const l of FS.landmarks.list){ const [px,py]=toXY(l.lat,l.lon); if(px<0||py<0||px>W||py>H)continue; x.fillStyle='#ff7a59'; x.beginPath(); x.arc(px,py,3.5,0,7); x.fill(); } }
  // plane
  const [px,py]=toXY(S.lat,S.lon); x.save(); x.translate(px,py); x.rotate((S.d.att.hdg)*Math.PI/180); x.fillStyle='#fff'; x.strokeStyle='#000'; x.lineWidth=1.5; x.beginPath(); x.moveTo(0,-11); x.lineTo(2,-3); x.lineTo(10,2); x.lineTo(10,4); x.lineTo(2,2); x.lineTo(1.5,8); x.lineTo(4,10); x.lineTo(4,11.5); x.lineTo(0,10.5); x.lineTo(-4,11.5); x.lineTo(-4,10); x.lineTo(-1.5,8); x.lineTo(-2,2); x.lineTo(-10,4); x.lineTo(-10,2); x.lineTo(-2,-3); x.closePath(); x.fill(); x.stroke(); x.restore();
  // north + scale
  // map credits: OpenStreetMap's top left; Google's logo bottom left and its map data credit bottom right
  let sy=H-20;
  if(src==='osm'){ x.font='9px system-ui,sans-serif'; x.textAlign='left'; const at='© OpenStreetMap contributors', tw=x.measureText(at).width; x.fillStyle='rgba(255,255,255,.8)'; x.fillRect(0,0,tw+8,13); x.fillStyle='#222'; x.fillText(at,4,10); }
  else if(src==='google'){ const a=FS.cz.mapCredits(z,Math.floor(cx/256),Math.floor(cy/256)); sy=H-38;
    const lw=a&&a.logo?Math.round(a.logo.naturalWidth*13/a.logo.naturalHeight):0;
    if(lw){ x.fillStyle='rgba(0,0,0,.5)'; x.fillRect(2,H-17,lw+6,16); x.drawImage(a.logo,5,H-15,lw,13); }
    else { x.font='bold 10px system-ui,sans-serif'; x.textAlign='left'; x.fillStyle='rgba(0,0,0,.5)'; x.fillRect(2,H-17,76,16); x.fillStyle='#fff'; x.fillText('Google Maps',6,H-5); }
    if(a&&a.text){ x.font='8.5px system-ui,sans-serif'; x.textAlign='right'; const tw=Math.min(W-lw-16,x.measureText(a.text).width); x.fillStyle='rgba(255,255,255,.8)'; x.fillRect(W-tw-6,H-13,tw+6,13); x.fillStyle='#222'; x.fillText(a.text,W-3,H-3.5,W-lw-16); } }
  x.textAlign='center'; x.fillStyle='rgba(0,0,0,.55)'; x.fillRect(W-24,4,20,20); x.fillStyle='#fff'; x.font='bold 13px system-ui'; x.fillText('N',W-14,19);
  const sk=opt.mode==='kids'?10:(spanKm>600?200:spanKm>300?100:50), unit=opt.mode==='kids'?'km':'nm', skPx=(opt.mode==='kids'?sk:sk*1.852)/kmPerPx; x.fillStyle='rgba(0,0,0,.55)'; x.fillRect(4,sy,skPx+36,16); x.fillStyle='#fff'; x.fillRect(8,sy+9,skPx,3); x.font='11px system-ui'; x.textAlign='left'; x.fillText(sk+' '+unit,12+skPx,sy+12); }
})();
