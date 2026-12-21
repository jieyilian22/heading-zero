/* Heading Zero: Boeing-style glass displays (777 family look): PFD, ND (MAP), upper EICAS, lower MFD (secondary engines).
   Same data as the Airbus displays in displays.js, drawn the Boeing way: magenta targets, white scales, green modes. */
(function(){
'use strict';
const {clamp,wrap360,wrap180,DEG,FT,KT,dist,brg}=FS.sim;
const C={g:'#3df05a',c:'#3fd8ff',m:'#ff4dff',a:'#ffb21f',r:'#ff2d2d',w:'#f4f6f8',k:'#000',gr:'#8f959b',tape:'#4b5157',sky:'#2f86d9',gnd:'#8a5a2b'};
const MONO='"B612 Mono","DejaVu Sans Mono",monospace', SANS='"B612","DejaVu Sans",sans-serif';
function font(g,px,b,sans){g.font=(b?'bold ':'')+px+'px '+(sans?SANS:MONO);}
function txt(g,s,x,y,col,px,al,b){font(g,px||18,b);g.fillStyle=col||C.w;g.textAlign=al||'left';g.textBaseline='middle';g.fillText(s,x,y);}
function line(g,x1,y1,x2,y2,col,w){g.strokeStyle=col;g.lineWidth=w||2;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();}
function box(g,x,y,w,h,col,lw){g.strokeStyle=col;g.lineWidth=lw||2;g.strokeRect(x,y,w,h);}
function blank(g,W,H){g.fillStyle='#000';g.fillRect(0,0,W,H);}
function rrect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
const pad=(n,l)=>String(Math.round(n)).padStart(l,'0');

// Airbus mode names -> Boeing FMA
function fmaAT(S){ const a=S.ap.athr||''; if(!a)return ''; if(/^MAN|TOGA|THR CLB|A\.FLOOR/.test(a))return 'THR REF'; if(a==='THR IDLE')return S.onGround?'HOLD':'IDLE'; if(a==='THR LVR')return 'HOLD'; return 'SPD'; }
function fmaRoll(l){ return {NAV:'LNAV',HDG:'HDG SEL',LOC:'LOC','LOC*':'LOC',RWY:'TO/GA','RWY TRK':'TO/GA','ROLL OUT':'ROLLOUT',GA:'TO/GA'}[l]||l||''; }
function fmaPitch(v){ return {SRS:'TO/GA',CLB:'VNAV SPD',DES:'VNAV PTH','OP CLB':'FLCH SPD','OP DES':'FLCH SPD',ALT:'ALT','ALT*':'ALT','ALT CST':'VNAV ALT','V/S':'V/S','G/S':'G/S','G/S*':'G/S',FLARE:'FLARE'}[v]||v||''; }

/* ================= PFD ================= */
function pfd(g,W,H,S,side){
  blank(g,W,H); const d=S.d; if(!d)return; const A=d.att,V=d.V,ap=S.ap,f=S.fcu,ef=f.efis[side];
  const cx=246,cy=250,ppd=6.6;
  // FMA: three windows across the top
  for(const x of [160,290])line(g,x,6,x,52,C.w,1.5);
  const at=fmaAT(S), rl=fmaRoll(ap.lat), pt=fmaPitch(ap.vert);
  txt(g,at,100,18,C.g,19,'center'); txt(g,rl,225,18,C.g,19,'center'); txt(g,pt,350,18,C.g,19,'center');
  txt(g,fmaRoll(ap.latArm),225,42,C.w,16,'center'); txt(g,fmaPitch(ap.vertArm),350,42,C.w,16,'center');
  const apOn=f.ap1||f.ap2, land=apOn&&(ap.vert==='G/S'||ap.vert==='FLARE')&&ap.lat==='LOC';
  txt(g,land?'LAND 3':apOn?'A/P':(ef.fd?'FLT DIR':''),cx,76,land?C.g:C.g,20,'center',true);
  // attitude: rounded window
  g.save(); rrect(g,cx-118,cy-130,236,262,22); g.clip();
  g.translate(cx,cy); g.rotate(-A.bank*DEG); const py=A.pitch*ppd;
  g.fillStyle=C.sky;g.fillRect(-420,-900+py,840,900); g.fillStyle=C.gnd;g.fillRect(-420,py,840,900); line(g,-420,py,420,py,C.w,2.5);
  for(let p=-30;p<=30;p+=2.5){ if(!p)continue; const y=py-p*ppd; if(Math.abs(y)>125)continue; const big=p%10===0,mid=p%5===0,w=big?40:mid?22:9;
    line(g,-w,y,w,y,C.w,2); if(big){txt(g,String(Math.abs(p)),-w-16,y,C.w,15,'center');txt(g,String(Math.abs(p)),w+16,y,C.w,15,'center');} }
  g.restore();
  // roll scale (Boeing: white arc ticks, white pointer, slip brick)
  g.save(); g.translate(cx,cy);
  for(const a of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){ const t=(a-90)*DEG, r1=118, r2=a%30===0?136:a===0?136:128; if(a===0){g.fillStyle=C.w;g.beginPath();g.moveTo(0,-118);g.lineTo(-8,-132);g.lineTo(8,-132);g.closePath();g.fill();continue;} line(g,Math.cos(t)*r1,Math.sin(t)*r1,Math.cos(t)*r2,Math.sin(t)*r2,C.w,2.5); }
  g.rotate(-A.bank*DEG); const bankHi=Math.abs(A.bank)>35; g.fillStyle=bankHi?C.a:C.w; g.beginPath();g.moveTo(0,-116);g.lineTo(-9,-102);g.lineTo(9,-102);g.closePath();g.fill();
  g.fillRect(-10+clamp(d.beta*4,-20,20),-99,20,5);
  g.restore();
  // flight director (magenta bars)
  if(ef.fd&&!S.crashed&&(ap.vert||ap.lat)){ const fy=cy-ap.fdP*ppd, fx=cx+ap.fdR*3; if(ap.vert)line(g,cx-80,fy,cx+80,fy,C.m,3.5); if(ap.lat)line(g,fx,cy-80,fx,cy+80,C.m,3.5); }
  // aircraft symbol: white outline, black fill
  g.fillStyle='#000';g.strokeStyle=C.w;g.lineWidth=2.5;
  for(const s of [-1,1]){ g.beginPath(); const x0=cx+s*48, x1=cx+s*92; g.moveTo(x0,cy-4);g.lineTo(x1,cy-4);g.lineTo(x1,cy+4);g.lineTo(x0+s*8,cy+4);g.lineTo(x0+s*8,cy+16);g.lineTo(x0,cy+16);g.closePath();g.fill();g.stroke(); }
  g.fillRect(cx-5,cy-5,10,10);g.strokeRect(cx-5,cy-5,10,10);
  // radio altitude
  const ra=d.ra/FT; if(ra<2500&&S.elec.ac){ const v=ra<100?Math.round(ra):ra<500?Math.round(ra/10)*10:Math.round(ra/20)*20; g.fillStyle='#000';g.fillRect(cx-36,cy+98,72,26); box(g,cx-36,cy+98,72,26,C.w,1.5); txt(g,String(v),cx,cy+111,C.w,20,'center',true); }
  // ILS: magenta diamonds on white scales
  if(ef.ls&&d.ils&&d.ils.inRange){ const ld=d.ils.locDots,gd=d.ils.gsDots; g.strokeStyle=C.w;g.lineWidth=2;
    for(const k of [-2,-1,1,2]){g.beginPath();g.arc(cx+k*30,cy+146,4,0,7);g.stroke();g.beginPath();g.arc(cx+136,cy-k*30,4,0,7);g.stroke();}
    g.fillStyle=C.m; const dx=cx+clamp(ld,-2.3,2.3)*30, dy=cy-clamp(-gd,-2.3,2.3)*30;
    g.beginPath();g.moveTo(dx,cy+137);g.lineTo(dx+9,cy+146);g.lineTo(dx,cy+155);g.lineTo(dx-9,cy+146);g.closePath();g.fill();
    g.beginPath();g.moveTo(cx+136,dy-9);g.lineTo(cx+145,dy);g.lineTo(cx+136,dy+9);g.lineTo(cx+127,dy);g.closePath();g.fill();
    if(S.fms.arrRwy){ txt(g,'ILS '+pad(S.fms.arrRwy.hdg,3)+'°',8,90,C.m,15); txt(g,'DME '+(d.ils.dist?(d.ils.dist/1852).toFixed(1):''),8,110,C.w,15); } }
  // ---------- speed tape
  const tx=14,tw=70,ty=110,th=290,mid=ty+th/2,pps=4.0, ias=Math.max(30,d.ias);
  g.fillStyle=C.tape;g.fillRect(tx,ty,tw,th);
  g.save();g.beginPath();g.rect(tx,ty,tw+24,th);g.clip();
  for(let s=Math.floor((ias-40)/10)*10;s<=ias+40;s+=10){ if(s<30)continue; const y=mid-(s-ias)*pps; line(g,tx+tw-11,y,tx+tw,y,C.w,2); if(s%20===0)txt(g,String(s),tx+tw-15,y,C.w,17,'right'); }
  if(!S.onGround){ // amber minimum manoeuvre band, red/black barber poles
    const yv=mid-(V.vls-ias)*pps; g.strokeStyle=C.a;g.lineWidth=2; g.beginPath();g.moveTo(tx+tw-3,yv);g.lineTo(tx+tw-3,ty+th);g.stroke();
    const ym=mid-(V.vamax-ias)*pps; for(let y=ym;y<ty+th;y+=12){g.fillStyle=C.r;g.fillRect(tx+tw,y,7,6);g.fillStyle='#000';g.fillRect(tx+tw,y+6,7,6);} }
  const yx=mid-(V.vmax-ias)*pps; for(let y=yx;y>ty-12;y-=12){g.fillStyle=C.r;g.fillRect(tx+tw,y-6,7,6);g.fillStyle='#000';g.fillRect(tx+tw,y-12,7,6);}
  // flap manoeuvre speeds (green), V1/VR on the ground
  const AC=FS.sim.AC, fl=Math.round(S.flap);
  if(!S.onGround&&S.fms.phase!=='TAKEOFF'){ const lab=fl<=0?'UP':AC.confs[Math.max(0,fl-1)][0]; const vs=fl<=0?V.gd:fl<=2?V.S:V.F; const y=mid-(vs-ias)*pps; line(g,tx+tw,y,tx+tw+6,y,C.g,2); txt(g,lab,tx+tw+8,y,C.g,14); }
  if(S.onGround||S.fms.phase==='TAKEOFF'){ if(S.fms.v1){const y=mid-(S.fms.v1-ias)*pps;txt(g,'V1',tx+tw+6,y,C.g,14);} if(S.fms.vr){const y=mid-(S.fms.vr-ias)*pps;txt(g,'VR',tx+tw+6,y,C.g,14);} }
  // magenta speed bug
  const tgt=ap.spdTarget; if(tgt){ const y=clamp(mid-(tgt-ias)*pps,ty+6,ty+th-6); g.strokeStyle=C.m;g.lineWidth=2.5; g.beginPath();g.moveTo(tx+tw,y-9);g.lineTo(tx+tw+10,y-9);g.lineTo(tx+tw+10,y-4);g.lineTo(tx+tw+3,y);g.lineTo(tx+tw+10,y+4);g.lineTo(tx+tw+10,y+9);g.lineTo(tx+tw,y+9);g.stroke(); }
  // speed trend vector (green)
  const tr=(d.accelKt||0)*10; if(Math.abs(tr)>2&&!S.onGround){ const y2=clamp(mid-tr*pps,ty,ty+th); line(g,tx+tw-4,mid,tx+tw-4,y2,C.g,2.5); g.fillStyle=C.g;g.beginPath();g.moveTo(tx+tw-4,y2);g.lineTo(tx+tw-10,y2+(tr>0?9:-9));g.lineTo(tx+tw+2,y2+(tr>0?9:-9));g.closePath();g.fill(); }
  g.restore();
  // current speed box
  g.fillStyle='#000';g.strokeStyle=C.w;g.lineWidth=2; g.beginPath();g.moveTo(tx-2,mid-20);g.lineTo(tx+tw-6,mid-20);g.lineTo(tx+tw-6,mid-8);g.lineTo(tx+tw+4,mid);g.lineTo(tx+tw-6,mid+8);g.lineTo(tx+tw-6,mid+20);g.lineTo(tx-2,mid+20);g.closePath();g.fill();g.stroke();
  txt(g,String(Math.round(d.ias)),tx+tw-10,mid,C.w,26,'right',true);
  // selected speed (magenta) above, mach below
  txt(g,S.fcu.spdMan?String(Math.round(tgt||0)):String(Math.round(S.fcu.spd)),tx+tw/2,ty-16,C.m,20,'center',true);
  if(d.mach>0.4)txt(g,'.'+pad(d.mach*1000,3),tx+tw/2,ty+th+18,C.w,19,'center',true);
  // ---------- altitude tape
  const ax=380,aw=66,ppa=0.1, alt=S.alt/FT;
  g.fillStyle=C.tape;g.fillRect(ax,ty,aw,th);
  g.save();g.beginPath();g.rect(ax,ty,aw,th);g.clip();
  for(let a=Math.floor((alt-1500)/100)*100;a<=alt+1500;a+=100){ const y=mid-(a-alt)*ppa; line(g,ax,y,ax+10,y,C.w,2); if(a%200===0)txt(g,String(a),ax+aw-4,y,C.w,15,'right'); if(a%1000===0){line(g,ax+12,y-11,ax+aw,y-11,C.w,1.5);line(g,ax+12,y+11,ax+aw,y+11,C.w,1.5);} }
  const gy=mid-((d.gElev/FT)-alt)*ppa; if(gy<ty+th){ g.fillStyle='#d9a13b'; for(let y=gy;y<ty+th;y+=8){ g.fillRect(ax,y,aw,2); } }
  g.restore();
  const ta=S.fcu.alt, tyy=mid-(ta-alt)*ppa; if(tyy>ty&&tyy<ty+th){ g.strokeStyle=C.m;g.lineWidth=3;g.beginPath();g.moveTo(ax,tyy-14);g.lineTo(ax+10,tyy-14);g.lineTo(ax+10,tyy-5);g.lineTo(ax+4,tyy);g.lineTo(ax+10,tyy+5);g.lineTo(ax+10,tyy+14);g.lineTo(ax,tyy+14);g.stroke(); }
  txt(g,String(ta),ax+aw/2,ty-16,C.m,20,'center',true);
  g.fillStyle='#000';g.strokeStyle=C.w;g.lineWidth=2; g.beginPath();g.moveTo(ax-8,mid);g.lineTo(ax+2,mid-10);g.lineTo(ax+2,mid-22);g.lineTo(ax+aw+4,mid-22);g.lineTo(ax+aw+4,mid+22);g.lineTo(ax+2,mid+22);g.lineTo(ax+2,mid+10);g.closePath();g.fill();g.stroke();
  const th1=Math.floor(Math.max(0,alt)/1000), hund=Math.floor((Math.max(0,alt)%1000)/20)*20;
  txt(g,th1?String(th1):'',ax+30,mid,C.w,26,'right',true); txt(g,pad(hund,3),ax+aw+2,mid,C.w,19,'right',true);
  txt(g,ef.std?'STD':(ef.qnh+' HPA'),ax+aw/2,ty+th+18,C.g,18,'center',true);
  // ---------- vertical speed (needle from a pivot off the right edge)
  const vx=456, vy0=ty+20, vh=th-40; g.fillStyle=C.tape; g.beginPath();g.moveTo(vx,vy0);g.lineTo(vx+20,vy0);g.lineTo(vx+34,vy0+vh*0.35);g.lineTo(vx+34,vy0+vh*0.65);g.lineTo(vx+20,vy0+vh);g.lineTo(vx,vy0+vh);g.closePath();g.fill();
  const vsy=v=>{const s=Math.sign(v),a=Math.abs(v);return s*(a<=1000?a/1000*60:a<=2000?60+(a-1000)/1000*30:90+(Math.min(a,6000)-2000)/4000*35);};
  for(const v of [-6,-2,-1,1,2,6]){const y=mid-vsy(v*1000);line(g,vx,y,vx+7,y,C.w,2);txt(g,String(Math.abs(v)),vx+14,y,C.w,13,'center');}
  line(g,vx,mid,vx+10,mid,C.w,2.5);
  const vs=d.vs, vyy=mid-vsy(vs); line(g,vx+90,mid,vx+3,vyy,C.w,3);
  if(ap.vert==='V/S'){ const yb=mid-vsy(S.fcu.vs); g.fillStyle=C.m; g.fillRect(vx,yb-3,10,6); }
  if(Math.abs(vs)>400)txt(g,String(Math.round(Math.abs(vs)/50)*50),vx+12,vs>0?vy0-12:vy0+vh+12,C.w,15,'center');
  // ---------- heading (expanded compass arc along the bottom)
  const hcy=630, hr=200, hd=A.hdg;
  g.save(); g.beginPath(); g.rect(60,430,372,82); g.clip(); g.translate(cx,hcy);
  g.fillStyle='#1c1f22'; g.beginPath(); g.arc(0,0,hr,0,7); g.fill();
  for(let h=0;h<360;h+=5){ const a=(h-hd)*DEG; const l=h%10===0?14:7; line(g,Math.sin(a)*hr,-Math.cos(a)*hr,Math.sin(a)*(hr-l),-Math.cos(a)*(hr-l),C.w,2);
    if(h%30===0){ g.save(); g.rotate(a); txt(g,String(h/10),0,-hr+28,C.w,17,'center'); g.restore(); } }
  if(f.hdgMan||ap.lat==='HDG'){ const a=(S.fcu.hdg-hd)*DEG; g.save(); g.rotate(a); g.strokeStyle=C.m;g.lineWidth=2.5; g.strokeRect(-10,-hr-2,20,10); g.restore(); }
  g.save(); g.rotate((d.trk-hd)*DEG); line(g,0,-hr,0,-hr+60,C.w,2); g.restore();
  g.restore();
  g.fillStyle='#000'; g.fillRect(cx-34,432,68,24); box(g,cx-34,432,68,24,C.w,2); txt(g,pad(hd===0?360:hd,3),cx,444,C.w,19,'center',true);
  txt(g,'MAG',cx+62,444,C.g,14,'center'); if(f.hdgMan||ap.lat==='HDG'){ txt(g,pad(S.fcu.hdg,3)+' H',cx-84,444,C.m,15,'center'); }
}

/* ================= ND (MAP mode) ================= */
function nd(g,W,H,S,side){
  blank(g,W,H); const d=S.d; if(!d)return; const ef=S.fcu.efis[side], A=d.att, fms=S.fms;
  const rng=Math.max(5,ef.range||40), cx=W/2, cy=440, R=380, up=d.trk, hd=A.hdg;
  // top line: GS / TAS, heading box, active waypoint
  txt(g,'GS',6,16,C.w,15); txt(g,String(Math.round(d.gs)),36,16,C.w,20,false,true); txt(g,'TAS',84,16,C.w,15); txt(g,String(Math.round(d.tas)),122,16,C.w,20,false,true);
  const w=S.wind.cur, wspd=Math.hypot(w.x,w.z)/KT, wdir=wrap360(Math.atan2(-w.x,w.z)/DEG);
  txt(g,pad(wdir,3)+'°/'+Math.round(wspd),6,40,C.w,16);
  if(wspd>2){ g.save();g.translate(24,68);g.rotate((wdir+180-up)*DEG);line(g,0,-13,0,13,C.w,2.5);g.fillStyle=C.w;g.beginPath();g.moveTo(0,13);g.lineTo(-5,5);g.lineTo(5,5);g.fill();g.restore(); }
  txt(g,'TRK',cx-74,16,C.g,15,'center'); g.fillStyle='#000';g.fillRect(cx-32,4,64,26); box(g,cx-32,4,64,26,C.w,2); txt(g,pad(up,3),cx,17,C.w,20,'center',true); txt(g,'MAG',cx+56,16,C.g,15,'center');
  const wp=fms.route[fms.leg];
  if(wp){ const dd=dist(S.lat,S.lon,wp.lat,wp.lon)/1852; txt(g,wp.id,W-6,16,C.m,19,'right',true); const ete=d.gs>50?dd/d.gs*60:0, t=new Date(Date.now()+ete*60000); txt(g,pad(t.getUTCHours(),2)+pad(t.getUTCMinutes(),2)+'.'+pad(t.getUTCSeconds()/6,1)+'z',W-6,38,C.w,16,'right'); txt(g,dd.toFixed(1)+' NM',W-6,58,C.w,16,'right'); }
  // compass arc + map
  g.save(); g.beginPath(); g.rect(0,74,W,H-74); g.clip(); g.translate(cx,cy);
  g.strokeStyle=C.w;g.lineWidth=2;g.beginPath();g.arc(0,0,R,(-90-60)*DEG,(-90+60)*DEG);g.stroke();
  for(let h=0;h<360;h+=5){ const a=(h-up)*DEG; if(Math.abs(wrap180(h-up))>62)continue; const l=h%10===0?14:7; line(g,Math.sin(a)*R,-Math.cos(a)*R,Math.sin(a)*(R-l),-Math.cos(a)*(R-l),C.w,2);
    if(h%10===0){ g.save(); g.rotate(a); txt(g,String(h/10),0,-R+26,C.w,h%30===0?19:14,'center'); g.restore(); } }
  // range arcs (dashed) with labels
  g.setLineDash([6,8]); g.strokeStyle=C.w; g.lineWidth=1.3; for(const k of [0.25,0.5,0.75]){ g.beginPath(); g.arc(0,0,R*k,(-90-60)*DEG,(-90+60)*DEG); g.stroke(); } g.setLineDash([]);
  txt(g,String(rng/2),-R*0.5*0.86-14,-R*0.5*0.5,C.w,14,'center');
  const sc=R/rng; const toXY=(la,lo)=>{const dd=dist(S.lat,S.lon,la,lo)/1852*sc,b=(brg(S.lat,S.lon,la,lo)-up)*DEG;return [Math.sin(b)*dd,-Math.cos(b)*dd];};
  // airports (cyan circles)
  if(ef.arpt&&typeof AIRPORTS!=='undefined'){ for(const a of AIRPORTS){ const dd=dist(S.lat,S.lon,a.lat,a.lon)/1852; if(dd>rng*1.2)continue; const [x,y]=toXY(a.lat,a.lon); g.strokeStyle=C.c;g.lineWidth=2;g.beginPath();g.arc(x,y,7,0,7);g.stroke(); txt(g,a.icao,x+11,y+12,C.c,14); } }
  for(const r of [fms.depRwy,fms.arrRwy]){ if(!r)continue; if(dist(S.lat,S.lon,r.thrLat,r.thrLon)/1852>rng*1.5)continue; const [x1,y1]=toXY(r.lat,r.lon),[x2,y2]=toXY(r.oLat,r.oLon); line(g,x1,y1,x2,y2,C.w,4); }
  // route: active leg magenta, waypoints as stars (active magenta, rest white)
  let prev=[0,0]; const pts=fms.route.slice(fms.leg);
  for(let i=0;i<pts.length;i++){ const p=pts[i], xy=toXY(p.lat,p.lon); line(g,prev[0],prev[1],xy[0],xy[1],C.m,2.5); prev=xy;
    const col=i===0?C.m:C.w; g.strokeStyle=col;g.lineWidth=2; g.beginPath(); for(let k=0;k<4;k++){ const t=k*Math.PI/2; g.moveTo(xy[0],xy[1]); g.lineTo(xy[0]+Math.cos(t)*8,xy[1]+Math.sin(t)*8); } g.stroke(); txt(g,p.id,xy[0]+10,xy[1]-10,col,15); }
  const tdd=d.tdDist; if(tdd&&tdd>0&&tdd<rng){ const yy=-tdd*sc; g.strokeStyle=C.g;g.lineWidth=2;g.beginPath();g.arc(0,yy,6,0,7);g.stroke(); txt(g,'T/D',10,yy,C.g,14); }
  // selected heading bug (magenta) with dashed line
  if(S.fcu.hdgMan||S.ap.lat==='HDG'){ g.save(); g.rotate((S.fcu.hdg-up)*DEG); g.setLineDash([8,8]); line(g,0,-30,0,-R,C.m,1.5); g.setLineDash([]); g.strokeStyle=C.m;g.lineWidth=2.5;g.strokeRect(-10,-R-2,20,10); g.restore(); }
  // heading pointer (white triangle on the arc), track line
  g.save(); g.rotate((hd-up)*DEG); g.fillStyle=C.w; g.beginPath();g.moveTo(0,-R);g.lineTo(-8,-R-14);g.lineTo(8,-R-14);g.closePath();g.fill(); g.restore();
  line(g,0,-30,0,-R+16,C.w,1.5); for(const k of [0.25,0.5,0.75])line(g,-6,-R*k,6,-R*k,C.w,1.5);
  // aircraft symbol (white triangle)
  g.strokeStyle=C.w;g.lineWidth=3;g.beginPath();g.moveTo(0,-26);g.lineTo(-12,4);g.lineTo(12,4);g.closePath();g.stroke();
  g.restore();
  if(ef.ls&&d.ils&&d.ils.inRange&&S.fms.arrRwy)txt(g,'ILS '+S.fms.arrRwy.id+'  '+pad(S.fms.arrRwy.hdg,3)+'°',W-6,H-14,C.m,15,'right');
}

/* ================= EICAS (upper) ================= */
function dial(g,x,y,r,val,max,digits,col,red){ // Boeing round dial: 210° arc, white needle, filled sector, readout box top right
  const a0=180*DEG, sw=210*DEG, t=clamp(val/max,0,1.08), a=a0+sw*t;
  g.fillStyle='rgba(150,155,160,0.35)'; g.beginPath(); g.moveTo(x,y); g.arc(x,y,r,a0,a); g.closePath(); g.fill();
  g.strokeStyle=C.w;g.lineWidth=2.5;g.beginPath();g.arc(x,y,r,a0,a0+sw);g.stroke();
  if(red!=null){ const ar=a0+sw*red/max; line(g,x+Math.cos(ar)*(r-10),y+Math.sin(ar)*(r-10),x+Math.cos(ar)*(r+6),y+Math.sin(ar)*(r+6),C.r,4); }
  for(let i=0;i<=10;i+=2){ const aa=a0+sw*i/10; line(g,x+Math.cos(aa)*(r-8),y+Math.sin(aa)*(r-8),x+Math.cos(aa)*r,y+Math.sin(aa)*r,C.w,2); }
  line(g,x,y,x+Math.cos(a)*(r-3),y+Math.sin(a)*(r-3),col||C.w,3.5);
  const bw=r*1.15, bh=r*0.5; g.fillStyle='#000'; g.fillRect(x-4,y-r-bh*0.2,bw,bh); box(g,x-4,y-r-bh*0.2,bw,bh,C.w,1.5); txt(g,digits,x-8+bw,y-r+bh*0.3,col||C.w,r>50?22:17,'right',true);
}
function eicas(g,W,H,S){
  blank(g,W,H); const d=S.d; if(!d)return; const E=S.eng;
  const tat=Math.round(d.oat+(d.oat+273)*0.2*d.mach*d.mach); txt(g,'TAT '+(tat>=0?'+':'')+tat+'c',8,16,C.w,15);
  const lv=Math.max(S.ctl.thr[0],S.ctl.thr[1]); const ref=S.onGround||S.fms.phase==='TAKEOFF'?(S.fms.flex?'D-TO':'TO'):lv>0.62?'CON':(S.fms.phase==='CRUISE'?'CRZ':'CLB');
  const refN1=ref==='TO'?'103.2':ref==='D-TO'?'97.8':ref==='CON'?'99.4':ref==='CRZ'?'91.3':'96.1';
  txt(g,ref,150,16,C.g,17,'center',true); txt(g,refN1+'  '+refN1,240,16,C.g,17,'center');
  for(let i=0;i<2;i++){ const e=E[i], x=i?222:84;
    dial(g,x,108,54,e.n1,110,e.n1>0.5?e.n1.toFixed(1):'',e.n1>104?C.r:C.w,105);
    if(e.rev>0.1)txt(g,'REV',x+30,72,e.rev>0.95?C.g:C.a,16,'center',true);
    dial(g,x,236,40,e.egt,1100,e.egt>30||e.state!=='off'?String(Math.round(e.egt)):'',e.egt>1040?C.r:C.w,1060);
    if(e.state==='start')txt(g,'START',x,290,C.g,14,'center'); }
  txt(g,'N1',153,112,C.w,17,'center'); txt(g,'EGT',153,240,C.w,17,'center');
  // CAS messages (right column)
  const wl=S.warn.list; let y=50; txt(g,'',W-8,y,C.w,10);
  for(const w of wl){ const t=(w.txt+(w.sub?' '+w.sub:'')).replace('L/G GEAR NOT DOWN','GEAR DISAGREE').slice(0,22); txt(g,t,300,y,w.lvl===3?C.r:C.a,17,'left',true); y+=22; if(y>300)break; }
  const memo=[]; if(S.ctl.pbrk)memo.push('PARKING BRAKE'); if(S.ctl.sbArm&&!S.gndSplr)memo.push('SPEEDBRAKE ARMED'); if(S.ctl.sb>0.05&&!S.onGround)memo.push('SPEEDBRAKE EXT'); if(S.signs.belts)memo.push('SEATBELTS ON'); if(S.ctl.abrk)memo.push('AUTOBRAKE '+['','1','3','RTO'][S.ctl.abrk]);
  for(const m of memo){ if(y>300)break; txt(g,m,300,y,C.w,16); y+=21; }
  // gear (three green DOWN boxes) and flaps
  const gp=S.gearPos; const gx=330, gy=372;
  if(gp>0.98){ txt(g,'GEAR',gx-56,gy+24,C.w,14,'center'); for(const [ox,oy] of [[0,0],[-36,30],[36,30]]){ box(g,gx+ox-28,gy+oy-12,56,24,C.g,2); txt(g,'DOWN',gx+ox,gy+oy,C.g,15,'center',true); } }
  else if(gp>0.02){ for(const [ox,oy] of [[0,0],[-36,30],[36,30]]){ g.strokeStyle=C.w;g.lineWidth=2;g.setLineDash([4,4]);g.strokeRect(gx+ox-28,gy+oy-12,56,24);g.setLineDash([]); } txt(g,'GEAR',gx-56,gy+24,C.w,14,'center'); }
  else txt(g,'GEAR UP',gx,gy+14,C.w,15,'center');
  const AC=FS.sim.AC, n=AC.confs.length-1, fl=S.flap, cmd=AC.leverToConf[S.ctl.flapLever|0];
  if(fl>0.02||cmd>0){ const fx=470,fy0=330,fh=120; box(g,fx-10,fy0,20,fh,C.w,2); const hf=fh*clamp(fl/n,0,1); g.fillStyle=C.w; g.fillRect(fx-8,fy0+2,16,Math.max(0,hf-2));
    const yc=fy0+fh*cmd/n; line(g,fx-16,yc,fx+16,yc,C.m,3); txt(g,'FLAPS',fx-24,fy0+12,C.w,14,'right'); txt(g,AC.confs[cmd][0],fx-24,yc,C.m,18,'right',true); }
  // fuel
  line(g,8,452,W-8,452,C.gr,1); txt(g,'TOTAL FUEL',300,474,C.w,15); txt(g,(S.fuel/1000).toFixed(1),W-50,474,C.w,19,'right',true); txt(g,'KGS X',W-46,466,C.c,10); txt(g,'1000',W-46,482,C.c,10);
  txt(g,'GROSS WT '+(FS.sim.mass()/1000).toFixed(1),24,474,C.w,15,'left');
}

/* ================= lower MFD: secondary engine display ================= */
function mfd(g,W,H,S){
  blank(g,W,H); const d=S.d; if(!d)return; const E=S.eng;
  const ecl=FS.train&&FS.train.ecl&&FS.train.ecl(); if(ecl){ checklist(g,W,H,ecl); return; }
  txt(g,'ENG',W/2,18,C.w,18,'center',true); line(g,W/2-30,32,W/2+30,32,C.w,1.5);
  const rows=[['N2',e=>e.n2>0.5?e.n2.toFixed(1):'',e=>e.n2/110],['FF',e=>e.ff>0?(e.ff/1000).toFixed(1):'',e=>e.ff/9000],['OIL PRESS',e=>e.oil>1?String(Math.round(e.oil)):'',e=>e.oil/100],['OIL TEMP',e=>e.oil>1?String(Math.round(40+e.oil*0.9)):'',e=>(40+e.oil*0.9)/180],['VIB',e=>e.n2>20?(0.3+e.n2/400).toFixed(1):'',e=>(0.3+e.n2/400)/5]];
  rows.forEach(([lab,fv,fr],k)=>{ const y=80+k*80; txt(g,lab,W/2,y,C.c,16,'center');
    for(let i=0;i<2;i++){ const e=E[i], x=i?W/2+110:W/2-110; const v=fv(e); g.fillStyle='#000'; g.fillRect(x-48,y-16,96,32); box(g,x-48,y-16,96,32,C.w,1.5); txt(g,v,x+40,y,C.w,20,'right',true);
      const bx=i?x+64:x-74; box(g,bx,y-26,10,52,C.w,1.2); const h=52*clamp(fr(e)||0,0,1); g.fillStyle=C.w; g.fillRect(bx+2,y+26-h,6,h); } });
  txt(g,'FF KGS/HR X 1000',W/2,H-18,C.c,13,'center');
}

/* electronic checklist (training): title, then each line with its check box; the current line is boxed in magenta */
function checklist(g,W,H,c){
  txt(g,'NON-NORMAL CHECKLIST',W/2,22,C.c,15,'center'); line(g,10,38,W-10,38,C.w,1.5);
  txt(g,c.title,W/2,62,C.w,21,'center',true); let y=104;
  for(const it of c.items){ if(y>H-30)break; const col=it.done?C.g:C.w;
    box(g,14,y-9,18,18,col,1.8); if(it.done){ g.strokeStyle=C.g; g.lineWidth=3; g.beginPath(); g.moveTo(17,y); g.lineTo(22,y+6); g.lineTo(30,y-7); g.stroke(); }
    const a=it.a.length>18?it.a.slice(0,18):it.a; txt(g,it.c.slice(0,24),40,y,col,15); txt(g,a,W-14,y+(it.c.length+a.length>30?17:0),col,15,'right');
    const hh=it.c.length+a.length>30?38:28; if(it.cur){ g.strokeStyle=C.m; g.lineWidth=2.5; g.strokeRect(8,y-15,W-16,hh+(hh>30?6:0)); } y+=hh+6; }
  const left=c.items.filter(x=>!x.done).length; txt(g,left?'':'CHECKLIST COMPLETE',W/2,H-20,C.c,16,'center',true);
}
FS.dispB={pfd,nd,eicas,mfd};
})();
