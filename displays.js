/* Heading Zero: glass cockpit displays drawn to canvas (Airbus style). */
(function(){
'use strict';
const {clamp,wrap360,wrap180,DEG,FT,KT,dist,brg}=FS.sim;
const C={g:'#35f04d',c:'#2ed6ff',m:'#ff47ff',a:'#ffaa1c',r:'#ff2a2a',w:'#f4f4f4',y:'#ffee1a',k:'#000',gr:'#8b8f94',sky:'#1f6fe0',gnd:'#8a4f1c',tape:'#5a6268'};
const MONO='"B612 Mono", "DejaVu Sans Mono", monospace';
function font(ctx,px,b){ctx.font=(b?'bold ':'')+px+'px '+MONO;}
function txt(ctx,s,x,y,col,px,al,b){font(ctx,px||20,b);ctx.fillStyle=col||C.w;ctx.textAlign=al||'left';ctx.textBaseline='middle';ctx.fillText(s,x,y);}
function line(ctx,x1,y1,x2,y2,col,w){ctx.strokeStyle=col;ctx.lineWidth=w||2;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function box(ctx,x,y,w,h,col,lw){ctx.strokeStyle=col;ctx.lineWidth=lw||2;ctx.strokeRect(x,y,w,h);}
function blank(ctx,W,H){ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);}
const pad=(n,l)=>String(Math.round(n)).padStart(l,'0');

function powered(S,which){ if(!S.elec.dc)return false; if(S.elec.ac)return true; return which==='pfd1'||which==='ewd'; }
function aligned(S,side){ return S.align[side===0?0:1]>=S.alignTime||S.align[2]>=S.alignTime; }

/* ================= PFD ================= */
function pfd(ctx,W,H,S,side){
  blank(ctx,W,H); const d=S.d; if(!d)return;
  const A=d.att, V=d.V, ap=S.ap, f=S.fcu, ef=f.efis[side];
  const cx=250, cy=236; const ppd=7.2; const att=aligned(S,side);
  // ---------- FMA
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,62);
  for(const x of [100,200,300,400])line(ctx,x,4,x,58,C.gr,2);
  const fmaCol=(s,armed)=>armed?C.c:C.g;
  txt(ctx,ap.athr||'',50,16,ap.athr.startsWith('MAN')||ap.athr==='A.FLOOR'||ap.athr==='TOGA LK'?C.w:C.g,14,'center');
  if(ap.lvrClb&&Math.floor(S.time*2)%2)txt(ctx,'LVR CLB',50,38,C.w,14,'center');
  else if(ap.athr.startsWith('MAN')&&f.athr)txt(ctx,'',50,38,C.c,14,'center');
  txt(ctx,ap.vert||'',150,16,C.g,15,'center'); txt(ctx,ap.vertArm||'',150,38,C.c,14,'center');
  if(ap.vert==='V/S'){txt(ctx,(f.vs>=0?'+':'')+f.vs,150,38,C.c,14,'center');}
  txt(ctx,ap.lat||'',250,16,C.g,15,'center'); txt(ctx,ap.latArm||'',250,38,C.c,14,'center');
  const cat=(ap.vert==='G/S'||ap.vert==='FLARE'||ap.lat==='LOC')&&(f.ap1&&f.ap2)?'CAT3':((ap.lat==='LOC'||ap.lat==='LOC*')?'CAT1':'');
  txt(ctx,cat,350,16,C.w,14,'center'); if(cat==='CAT3')txt(ctx,'DUAL',350,38,C.w,14,'center');
  const apTxt=f.ap1&&f.ap2?'AP1+2':f.ap1?'AP1':f.ap2?'AP2':'';
  txt(ctx,apTxt,455,12,C.w,14,'center');
  txt(ctx,(f.efis[0].fd||f.efis[1].fd)?((f.efis[0].fd?'1':'-')+' FD '+(f.efis[1].fd?'2':'-')):'',455,32,C.w,14,'center');
  txt(ctx,f.athr?'A/THR':'',455,52,ap.athrActive?C.w:C.c,14,'center');
  if(!att){ ctx.fillStyle='#000';ctx.fillRect(100,80,300,320); txt(ctx,'ATT',cx,cy,C.r,30,'center',true); }
  else {
  // ---------- attitude
  ctx.save(); ctx.beginPath(); ctx.moveTo(cx-120,cy-150);ctx.lineTo(cx+120,cy-150);ctx.lineTo(cx+140,cy-120);ctx.lineTo(cx+140,cy+140);ctx.lineTo(cx+110,cy+165);ctx.lineTo(cx-110,cy+165);ctx.lineTo(cx-140,cy+140);ctx.lineTo(cx-140,cy-120);ctx.closePath(); ctx.clip();
  ctx.translate(cx,cy); ctx.rotate(-A.bank*DEG); const py=A.pitch*ppd;
  ctx.fillStyle=C.sky;ctx.fillRect(-400,-800+py,800,800); ctx.fillStyle=C.gnd;ctx.fillRect(-400,py,800,800);
  line(ctx,-400,py,400,py,C.w,2);
  // pitch ladder
  for(let p=-30;p<=30;p+=2.5){ if(p===0)continue; const y=py-p*ppd; if(Math.abs(y)>140)continue; const big=p%10===0, mid=p%5===0; const w=big?44:mid?26:12;
    line(ctx,-w,y,w,y,C.w,2); if(big){txt(ctx,String(Math.abs(p)),-w-18,y,C.w,15,'center');txt(ctx,String(Math.abs(p)),w+18,y,C.w,15,'center');} }
  // heading marks on horizon
  ctx.restore();
  // roll scale
  ctx.save();ctx.translate(cx,cy);
  ctx.strokeStyle=C.w;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,128,(-90-45)*DEG,(-90+45)*DEG);ctx.stroke();
  for(const a of [-45,-30,-20,-10,10,20,30,45]){const r1=128,r2=a%30===0||a===45||a===-45?142:136;const t=(a-90)*DEG;line(ctx,Math.cos(t)*r1,Math.sin(t)*r1,Math.cos(t)*r2,Math.sin(t)*r2,C.w,2);}
  ctx.fillStyle=C.y;ctx.beginPath();ctx.moveTo(0,-128);ctx.lineTo(-9,-142);ctx.lineTo(9,-142);ctx.closePath();ctx.fill();
  ctx.rotate(-A.bank*DEG); ctx.strokeStyle=C.y;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-125);ctx.lineTo(-10,-110);ctx.lineTo(10,-110);ctx.closePath();ctx.stroke();
  // sideslip index
  const bx=clamp(d.beta*4,-20,20); ctx.strokeRect(-12+bx,-106,24,6);
  // bank limit marks 67
  for(const s of [-1,1]){const t=(s*67-90)*DEG;ctx.strokeStyle=C.g;line(ctx,Math.cos(t)*128,Math.sin(t)*128,Math.cos(t)*138,Math.sin(t)*138,C.g,3);}
  ctx.restore();
  // FD bars
  if(ef.fd&&!S.crashed&&(ap.vert||ap.lat)){ const fy=cy-ap.fdP*ppd, fx=cx+ap.fdR*3; if(ap.vert)line(ctx,cx-90,fy,cx+90,fy,C.g,3); if(ap.lat)line(ctx,fx,cy-90,fx,cy+90,C.g,3); }
  // aircraft symbol
  ctx.fillStyle='#000';ctx.strokeStyle=C.y;ctx.lineWidth=3;
  for(const s of [-1,1]){ctx.fillRect(cx+s*95-(s>0?0:40),cy-4,40,8);ctx.strokeRect(cx+s*95-(s>0?0:40),cy-4,40,8);ctx.fillRect(cx+s*55-(s>0?10:0),cy-4,10,22);ctx.strokeRect(cx+s*55-(s>0?10:0),cy-4,10,22);}
  ctx.fillRect(cx-5,cy-5,10,10);ctx.strokeRect(cx-5,cy-5,10,10);
  // radio altitude
  const ra=d.ra/FT; if(ra<2500&&S.elec.ac){ txt(ctx,String(ra<50?Math.round(ra):ra<200?Math.round(ra/5)*5:Math.round(ra/10)*10),cx,cy+120,ra<400?C.a:C.g,24,'center',true); }
  // ILS deviation
  if(ef.ls&&d.ils&&d.ils.inRange){ const ld=d.ils.locDots, gd=d.ils.gsDots;
    for(const k of [-2,-1,1,2]){ctx.strokeStyle=C.w;ctx.beginPath();ctx.arc(cx+k*30,cy+150,3,0,7);ctx.stroke();ctx.beginPath();ctx.arc(cx+125,cy-k*30,3,0,7);ctx.stroke();}
    ctx.fillStyle=C.m; const dx=cx+clamp(ld,-2.3,2.3)*30, dy=cy-clamp(-gd,-2.3,2.3)*30;
    ctx.beginPath();ctx.moveTo(dx,cy+142);ctx.lineTo(dx+9,cy+150);ctx.lineTo(dx,cy+158);ctx.lineTo(dx-9,cy+150);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(cx+117,dy);ctx.lineTo(cx+125,dy-9);ctx.lineTo(cx+133,dy);ctx.lineTo(cx+125,dy+9);ctx.closePath();ctx.fill();
    txt(ctx,S.fms.to?S.fms.to.icao+S.fms.arrRwy.id:'',8,452,C.m,13); txt(ctx,'ILS',8,470,C.m,13);
  }
  }
  // ---------- speed tape
  const tx=18,tw=70,ty=80,th=320,mid=ty+th/2, pps=4.2;
  ctx.fillStyle=C.tape;ctx.fillRect(tx,ty,tw,th);
  ctx.save();ctx.beginPath();ctx.rect(tx,ty,tw+22,th);ctx.clip();
  const ias=Math.max(30,d.ias);
  for(let s=Math.floor((ias-45)/10)*10;s<=ias+45;s+=10){ if(s<30)continue; const y=mid-(s-ias)*pps; line(ctx,tx+tw-12,y,tx+tw,y,C.w,2); if(s%20===0)txt(ctx,pad(s,3),tx+tw-16,y,C.w,17,'right'); }
  // VLS / alpha prot / max
  if(!S.onGround){
    const yv=mid-(V.vls-ias)*pps; ctx.fillStyle=C.a;ctx.fillRect(tx+tw-4,yv,4,Math.max(0,ty+th-yv));
    const yp=mid-(V.vaprot-ias)*pps; for(let y=yp;y<ty+th;y+=10){ctx.fillStyle=C.a;ctx.fillRect(tx+tw,y,6,5);ctx.fillStyle='#000';ctx.fillRect(tx+tw,y+5,6,5);}
    const ym=mid-(V.vamax-ias)*pps; ctx.fillStyle=C.r;ctx.fillRect(tx+tw,ym,6,Math.max(0,ty+th-ym));
  }
  const yx=mid-(V.vmax-ias)*pps; for(let y=yx;y>ty-10;y-=10){ctx.fillStyle=C.r;ctx.fillRect(tx+tw,y-5,6,5);ctx.fillStyle='#000';ctx.fillRect(tx+tw,y-10,6,5);}
  if(V.vfeNext&&!S.onGround){const y=mid-(V.vfeNext-ias)*pps;line(ctx,tx+tw-12,y-2,tx+tw,y-2,C.a,2);line(ctx,tx+tw-12,y+2,tx+tw,y+2,C.a,2);}
  // characteristic speeds
  const fl=Math.round(S.flap);
  if(!S.onGround&&S.fms.phase!=='TAKEOFF'){
    if(fl===0){const y=mid-(V.gd-ias)*pps;ctx.strokeStyle=C.g;ctx.lineWidth=3;ctx.beginPath();ctx.arc(tx+tw+8,y,5,0,7);ctx.stroke();}
    if(fl>=1&&fl<=2){const y=mid-(V.S-ias)*pps;txt(ctx,'S',tx+tw+12,y,C.g,16,'center');line(ctx,tx+tw,y,tx+tw+5,y,C.g,2);}
    if(fl>=3&&fl<=4){const y=mid-(V.F-ias)*pps;txt(ctx,'F',tx+tw+12,y,C.g,16,'center');line(ctx,tx+tw,y,tx+tw+5,y,C.g,2);}
  }
  if(S.onGround||S.fms.phase==='TAKEOFF'){ if(S.fms.v1){const y=mid-(S.fms.v1-ias)*pps;txt(ctx,'1',tx+tw+12,y,C.c,16,'center');} if(S.fms.vr){const y=mid-(S.fms.vr-ias)*pps;ctx.strokeStyle=C.c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(tx+tw+10,y,5,0,7);ctx.stroke();} }
  // target speed
  const tgt=ap.spdTarget; if(tgt){ const y=clamp(mid-(tgt-ias)*pps,ty+4,ty+th-4); const col=S.fcu.spdMan?C.m:C.c; ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(tx+tw+2,y);ctx.lineTo(tx+tw+16,y-8);ctx.lineTo(tx+tw+16,y+8);ctx.closePath();ctx.fill();
    if(Math.abs(tgt-ias)*pps>th/2)txt(ctx,String(Math.round(tgt)),tx+tw/2,tgt>ias?ty-12:ty+th+12,col,16,'center'); }
  // trend
  const tr=(d.accelKt||0)*10; if(Math.abs(tr)>2&&!S.onGround){const y2=mid-tr*pps;line(ctx,tx+tw+2,mid,tx+tw+2,y2,C.y,3);ctx.fillStyle=C.y;ctx.beginPath();ctx.moveTo(tx+tw+2,y2);ctx.lineTo(tx+tw-4,y2+(tr>0?8:-8));ctx.lineTo(tx+tw+8,y2+(tr>0?8:-8));ctx.closePath();ctx.fill();}
  ctx.restore();
  ctx.fillStyle=C.y;ctx.fillRect(tx-6,mid-2,tw+6,4); ctx.beginPath();ctx.moveTo(tx+tw,mid);ctx.lineTo(tx+tw+14,mid-8);ctx.lineTo(tx+tw+14,mid+8);ctx.fill();
  if(d.mach>0.5)txt(ctx,'.'+pad(d.mach*1000,3).slice(0,2)+pad(d.mach*1000,3).slice(2),tx+tw/2,ty+th+18,C.g,18,'center');
  // ---------- altitude tape
  const axp=400,aw=60,mid2=mid, ppa=0.11; const alt=S.alt/FT; const baroAlt=ef.std?alt:alt;
  ctx.fillStyle=C.tape;ctx.fillRect(axp,ty,aw,th);
  ctx.save();ctx.beginPath();ctx.rect(axp,ty,aw,th);ctx.clip();
  for(let a=Math.floor((baroAlt-1600)/100)*100;a<=baroAlt+1600;a+=100){const y=mid2-(a-baroAlt)*ppa; line(ctx,axp,y,axp+10,y,C.w,2); if(a%500===0)txt(ctx,pad(Math.abs(a)/100,3),axp+14,y,C.w,16);}
  // ground
  const gy=mid2-((d.gElev/FT)-baroAlt)*ppa; if(gy<ty+th){ctx.fillStyle=C.r;ctx.fillRect(axp+aw-6,gy,6,ty+th-gy);}
  ctx.restore();
  // target alt
  const ta=S.fcu.alt; const tyy=clamp(mid2-(ta-baroAlt)*ppa,ty,ty+th); if(Math.abs(ta-baroAlt)*ppa<th/2){ctx.strokeStyle=(ap.vert==='ALT'&&!S.fcu.hdgMan)?C.c:C.c;ctx.lineWidth=2;ctx.strokeRect(axp+1,tyy-14,24,28);} else txt(ctx,String(ta),axp+aw/2,ta>baroAlt?ty-12:ty+th+12,C.c,16,'center');
  // readout window
  ctx.fillStyle='#000';ctx.fillRect(axp-4,mid2-18,aw+8,36); box(ctx,axp-4,mid2-18,aw+8,36,C.y,2);
  txt(ctx,String(Math.floor(Math.max(0,baroAlt)/100)).padStart(3,' '),axp+36,mid2,C.g,22,'right',true);
  const rem=((baroAlt%100)+100)%100; txt(ctx,pad(Math.floor(rem/20)*20,2),axp+38,mid2,C.g,17);
  // baro
  txt(ctx,ef.std?'STD':'QNH '+ef.qnh,axp+aw/2,ty+th+18,ef.std?C.c:C.c,16,'center');
  // ---------- VS
  const vx=470; ctx.fillStyle=C.tape;ctx.fillRect(vx,ty+30,28,th-60);
  for(const v of [-6,-2,-1,1,2,6]){const y=mid2-vsy(v*1000);line(ctx,vx,y,vx+8,y,C.w,2);txt(ctx,String(Math.abs(v)),vx+16,y,C.w,13,'center');}
  const vsv=d.vs; const vyy=mid2-vsy(vsv); line(ctx,vx+28,mid2,vx+4,vyy,Math.abs(vsv)>6000||(d.ra/FT<1000&&vsv<-1200)?C.a:C.g,3);
  if(Math.abs(vsv)>200)txt(ctx,String(Math.round(Math.abs(vsv)/100)).padStart(2,'0'),vx+14,vsv>0?vyy-12:vyy+12,C.g,14,'center');
  function vsy(v){const s=Math.sign(v),a=Math.abs(v);return s*(a<=2000?a/2000*80:80+(Math.min(a,6000)-2000)/4000*50);}
  // ---------- heading tape
  const hy=430; ctx.fillStyle=C.tape;ctx.fillRect(110,hy,280,36);
  ctx.save();ctx.beginPath();ctx.rect(110,hy,280,60);ctx.clip();
  const hd=A.hdg; const pph=7;
  for(let h=Math.floor(hd/5)*5-25;h<=hd+25;h+=5){const x=cx-(wrap180(hd-h))*pph; line(ctx,x,hy,x,hy+(h%10===0?12:6),C.w,2); if(h%10===0){const n=wrap360(h)/10;txt(ctx,String(Math.round(n)),x,hy+24,C.w,(n%3===0?17:13),'center');}}
  // track diamond
  const tx2=cx-wrap180(hd-d.trk)*pph; ctx.strokeStyle=C.g;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(tx2,hy+2);ctx.lineTo(tx2+6,hy+10);ctx.lineTo(tx2,hy+18);ctx.lineTo(tx2-6,hy+10);ctx.closePath();ctx.stroke();
  // selected heading
  if(S.fcu.hdgMan||ap.lat==='HDG'){const sx=cx-wrap180(hd-S.fcu.hdg)*pph;ctx.fillStyle=C.c;ctx.beginPath();ctx.moveTo(sx,hy);ctx.lineTo(sx-7,hy-10);ctx.lineTo(sx+7,hy-10);ctx.closePath();ctx.fill();}
  ctx.restore();
  line(ctx,cx,hy-12,cx,hy+14,C.y,4);
  if(!att){ctx.fillStyle='#000';ctx.fillRect(110,hy,280,36);txt(ctx,'HDG',cx,hy+18,C.r,22,'center',true);}
  // stall / overspeed banner
  if(S.warn.gpws)txt(ctx,'',cx,cy,C.r,18,'center');
}

/* ================= ND ================= */
function nd(ctx,W,H,S,side){
  blank(ctx,W,H); const d=S.d; if(!d)return; const ef=S.fcu.efis[side]; const A=d.att;
  if(!aligned(S,side)){ txt(ctx,'MAP NOT AVAIL',W/2,H/2,C.r,22,'center'); const t=S.align[0]; if(S.adirs[0]>0)txt(ctx,'ALIGN IN PROGRESS '+Math.max(0,Math.ceil((S.alignTime-t)/60))+' MN',W/2,H/2+34,C.a,16,'center'); return; }
  const mode=ef.mode, rng=ef.range; const arc=mode==='ARC'; const plan=mode==='PLAN';
  const cx=W/2, cy=arc?440:270, R=arc?360:200; const up=plan?0:d.trk; const hd=A.hdg;
  // top-left info
  txt(ctx,'GS',8,16,C.w,15); txt(ctx,String(Math.round(d.gs)),40,16,C.g,17); txt(ctx,'TAS',90,16,C.w,15); txt(ctx,String(Math.round(d.tas)),128,16,C.g,17);
  const w=S.wind.cur; const wspd=Math.hypot(w.x,w.z)/KT; const wdir=wrap360(Math.atan2(-w.x,w.z)/DEG);
  txt(ctx,pad(wdir,3)+'/'+Math.round(wspd),8,38,C.g,16);
  if(wspd>2){ctx.save();ctx.translate(30,70);ctx.rotate((wdir+180-up)*DEG);line(ctx,0,-14,0,14,C.g,3);ctx.fillStyle=C.g;ctx.beginPath();ctx.moveTo(0,14);ctx.lineTo(-5,6);ctx.lineTo(5,6);ctx.fill();ctx.restore();}
  // active wpt
  const fms=S.fms; const wp=fms.route[fms.leg];
  if(wp){ const dd=dist(S.lat,S.lon,wp.lat,wp.lon)/1852, b=brg(S.lat,S.lon,wp.lat,wp.lon); txt(ctx,wp.id,W-140,16,C.w,17); txt(ctx,pad(b,3)+'°',W-10,16,C.g,17,'right'); txt(ctx,dd.toFixed(dd<20?1:0),W-50,38,C.g,17,'right');txt(ctx,'NM',W-10,38,C.c,14,'right');
    const ete=d.gs>50?dd/d.gs*60:0; const now=new Date(Date.now()+ete*60000); txt(ctx,pad(now.getUTCHours(),2)+':'+pad(now.getUTCMinutes(),2),W-10,60,C.g,16,'right'); }
  // compass
  ctx.save(); ctx.beginPath(); ctx.rect(0,arc?90:60,W,H-(arc?90:60)); ctx.clip();
  ctx.translate(cx,cy);
  ctx.strokeStyle=C.w;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.stroke();
  for(let h=0;h<360;h+=5){ const a=(h-up)*DEG; const l=h%10===0?14:7; line(ctx,Math.sin(a)*R,-Math.cos(a)*R,Math.sin(a)*(R-l),-Math.cos(a)*(R-l),C.w,2);
    if(h%30===0&&!plan){ctx.save();ctx.rotate(a);txt(ctx,String(h/10),0,-R+28,C.w,(h%90===0?20:17),'center');ctx.restore();} }
  if(plan){for(const [h,s] of [[0,'N'],[90,'E'],[180,'S'],[270,'W']]){const a=h*DEG;txt(ctx,s,Math.sin(a)*(R-24),-Math.cos(a)*(R-24),C.w,18,'center');}}
  // range ring
  ctx.setLineDash([6,8]);ctx.strokeStyle=C.w;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,R/2,0,7);ctx.stroke();ctx.setLineDash([]);
  txt(ctx,String(rng/2),-R/2*0.72,-R/2*0.72,C.c,14,'center');
  const sc=R/rng; const toXY=(la,lo)=>{const dd=dist(S.lat,S.lon,la,lo)/1852*sc,b=(brg(S.lat,S.lon,la,lo)-up)*DEG;return [Math.sin(b)*dd,-Math.cos(b)*dd];};
  // airports
  if(ef.arpt){ for(const a of AIRPORTS){ const dd=dist(S.lat,S.lon,a.lat,a.lon)/1852; if(dd>rng*1.3)continue; const [x,y]=toXY(a.lat,a.lon); ctx.strokeStyle=C.m;ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<4;i++){const t=i*Math.PI/2;ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(t)*7,y+Math.sin(t)*7);}ctx.stroke(); txt(ctx,a.icao,x+10,y+12,C.m,14); } }
  // runway of destination / origin
  for(const r of [fms.depRwy,fms.arrRwy]){ if(!r)continue; const dd=dist(S.lat,S.lon,r.thrLat,r.thrLon)/1852; if(dd>rng*1.5)continue; const [x1,y1]=toXY(r.lat,r.lon),[x2,y2]=toXY(r.oLat,r.oLon); line(ctx,x1,y1,x2,y2,C.w,4); }
  // final course extension
  if(fms.arrRwy&&ef.ls){ const r=fms.arrRwy; const p=FS.sim.dest(r.thrLat,r.thrLon,wrap360(r.hdg+180),14*1852); const [x1,y1]=toXY(r.thrLat,r.thrLon),[x2,y2]=toXY(p[0],p[1]); ctx.setLineDash([10,6]);line(ctx,x1,y1,x2,y2,C.m,2);ctx.setLineDash([]); }
  // route
  let prev=[0,0]; let first=true;
  const pts=fms.route.slice(fms.leg);
  for(let i=0;i<pts.length;i++){ const p=pts[i]; const xy=toXY(p.lat,p.lon); line(ctx,prev[0],prev[1],xy[0],xy[1],i===0?C.g:C.g,2.5); prev=xy;
    ctx.save();ctx.translate(xy[0],xy[1]);ctx.rotate(Math.PI/4);ctx.strokeStyle=i===0?C.w:C.g;ctx.lineWidth=2;ctx.strokeRect(-5,-5,10,10);ctx.restore();
    txt(ctx,p.id,xy[0]+10,xy[1]-10,i===0?C.w:C.g,15); }
  // T/D pseudo waypoint
  const tdd=S.d.tdDist; if(tdd&&tdd>0&&tdd<rng){ const b=0; const yy=-tdd*sc; ctx.save();ctx.rotate((d.trk-up)*DEG);ctx.fillStyle=C.w;txt(ctx,'T/D',14,yy,C.w,14);ctx.strokeStyle=C.w;line(ctx,-6,yy-6,6,yy+6,C.w,2);ctx.restore(); }
  // selected heading
  if(S.fcu.hdgMan||S.ap.lat==='HDG'){ const a=(S.fcu.hdg-up)*DEG; ctx.save();ctx.rotate(a);ctx.fillStyle=C.c;ctx.beginPath();ctx.moveTo(0,-R);ctx.lineTo(-8,-R-14);ctx.lineTo(8,-R-14);ctx.fill();ctx.restore(); }
  // heading lubber (yellow) and track
  ctx.save();ctx.rotate((hd-up)*DEG);line(ctx,0,-R-14,0,-R+2,C.y,5);ctx.restore();
  ctx.save();ctx.rotate((d.trk-up)*DEG);ctx.strokeStyle=C.g;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-R+2);ctx.lineTo(6,-R+12);ctx.lineTo(0,-R+22);ctx.lineTo(-6,-R+12);ctx.closePath();ctx.stroke();ctx.restore();
  // aircraft symbol
  ctx.save();ctx.rotate((hd-up)*DEG);ctx.strokeStyle=C.y;ctx.lineWidth=4;line(ctx,0,-18,0,26,C.y,4);line(ctx,-24,0,24,0,C.y,4);line(ctx,-9,20,9,20,C.y,4);ctx.restore();
  ctx.restore();
  txt(ctx,mode==='ARC'?'':mode,W/2,H-14,C.w,14,'center');
  if(ef.ls&&d.ils&&d.ils.inRange){ txt(ctx,'ILS1 '+(S.fms.arrRwy?S.fms.arrRwy.id:''),W-10,H-36,C.m,15,'right'); txt(ctx,'CRS '+pad(S.fms.arrRwy.hdg,3)+'°',W-10,H-16,C.m,15,'right'); }
}

/* ================= E/WD ================= */
function gauge(ctx,x,y,r,val,max,label,digits,col,redline,amber){
  const a0=210*DEG, a1=-30*DEG; const t=clamp(val/max,0,1.1);
  ctx.strokeStyle=C.w;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,r,-a0,-a1);ctx.stroke();
  if(redline!=null){const ar=-(a0+(a1-a0)*redline/max);ctx.strokeStyle=C.r;ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,r,ar,-a1);ctx.stroke();}
  for(let i=0;i<=5;i++){const aa=-(a0+(a1-a0)*i/5);line(ctx,x+Math.cos(aa)*(r-8),y+Math.sin(aa)*(r-8),x+Math.cos(aa)*r,y+Math.sin(aa)*r,C.w,2);}
  const aa=-(a0+(a1-a0)*t); line(ctx,x,y,x+Math.cos(aa)*(r+4),y+Math.sin(aa)*(r+4),col||C.g,3.5);
  ctx.fillStyle='#000';ctx.fillRect(x+4,y+4,r*0.95,r*0.42); box(ctx,x+4,y+4,r*0.95,r*0.42,C.gr,1.5);
  txt(ctx,digits,x+4+r*0.9,y+4+r*0.21,col||C.g,r>50?22:17,'right',true);
}
function ewd(ctx,W,H,S){
  blank(ctx,W,H); const d=S.d; if(!d)return;
  const E=S.eng;
  for(let i=0;i<2;i++){ const g=E[i], x=i?340:150; const col=g.n1>0?C.g:C.a;
    gauge(ctx,x,105,64,g.n1,110,'N1',g.n1>0.5?g.n1.toFixed(1):'XX',g.state==='off'&&g.n1<1?C.a:C.g,101);
    if(g.rev>0.1)txt(ctx,'REV',x,70,g.rev>0.95?C.g:C.a,18,'center',true);
    gauge(ctx,x,240,44,g.egt,1100,'EGT',g.egt>30||g.state!=='off'?String(Math.round(g.egt)):'XX',g.egt>1040?C.r:C.g,1060);
    txt(ctx,g.state==='start'?(i?'2':'1'):'',x-50,185,C.w,14,'center');
  }
  txt(ctx,'N1',245,105,C.w,17,'center'); txt(ctx,'%',245,125,C.c,14,'center'); txt(ctx,'EGT',245,240,C.w,17,'center'); txt(ctx,'°C',245,260,C.c,14,'center');
  // thrust limit
  const lv=Math.max(S.ctl.thr[0],S.ctl.thr[1]); const lim=lv>0.98?'TOGA':lv>0.62?(S.onGround&&S.fms.flex?'FLX':'MCT'):'CLB';
  txt(ctx,lim,W-60,24,C.c,18,'center'); txt(ctx,lim==='TOGA'?'98.5':lim==='FLX'?(98.5*(1-clamp((S.fms.flex-30)*0.004,0,0.2))).toFixed(1):lim==='MCT'?'95.4':'91.7',W-60,46,C.g,18,'center'); txt(ctx,'%',W-14,46,C.c,14,'center');
  if(lim==='FLX')txt(ctx,S.fms.flex+'°C',W-60,68,C.c,16,'center');
  // N2 / FF
  txt(ctx,'N2',245,300,C.w,15,'center'); txt(ctx,'FF',245,324,C.w,15,'center');
  for(let i=0;i<2;i++){ const g=E[i],x=i?340:150; txt(ctx,g.n2>0.5?g.n2.toFixed(1):'XX',x,300,C.g,18,'center'); txt(ctx,g.ff>0?String(Math.round(g.ff/10)*10):'XX',x,324,C.g,18,'center'); }
  txt(ctx,'KG/H',245,342,C.c,12,'center');
  // FOB
  txt(ctx,'FOB :',W-160,280,C.w,16); txt(ctx,String(Math.round(S.fuel/10)*10),W-20,280,C.g,18,'right'); txt(ctx,'KG',W-20,298,C.c,12,'right');
  // flaps / slats
  const fl=S.flap; const fx=W-130, fy=150; txt(ctx,'S',fx-16,fy+6,C.w,16); txt(ctx,'F',fx+108,fy+6,C.w,16);
  const c=FS.sim.confAt(fl); const sl=c.slat/27, fp=c.flap/35;
  ctx.fillStyle=C.w;ctx.beginPath();ctx.moveTo(fx+30,fy-10);ctx.lineTo(fx+70,fy-10);ctx.lineTo(fx+72,fy-4);ctx.lineTo(fx+28,fy-4);ctx.fill();
  ctx.fillStyle=C.g;ctx.save();ctx.translate(fx+24-sl*18,fy-6+sl*14);ctx.fillRect(-10,-4,12,8);ctx.restore();
  ctx.save();ctx.translate(fx+78+fp*26,fy-6+fp*16);ctx.fillRect(0,-4,14,8);ctx.restore();
  const lbl=AC_CONF_LABEL(S); txt(ctx,lbl,fx+50,fy+26,Math.abs(fl-Math.round(fl))>0.02?C.c:C.g,20,'center',true);
  // memo / warnings
  line(ctx,8,370,W-8,370,C.w,2);
  const wl=S.warn.list; let y=392;
  const tr=FS.train&&FS.train.ecam&&FS.train.ecam(); // training: ECAM procedure with its action lines
  if(tr){ for(const [t,c,title,ul] of tr){ if(y>500)break; txt(ctx,t,12,y,C[c],title?18:16,'left',!!title); if(title&&ul){ ctx.font='bold 18px '+MONO; line(ctx,12,y+11,12+ctx.measureText(t).width,y+11,C[c],2); } y+=title?24:21; }
    for(const w of wl){ if(w.tr||y>500)continue; txt(ctx,w.txt,12,y,w.lvl===3?C.r:C.a,17,'left',true); y+=22; } }
  else for(const w of wl){ txt(ctx,w.txt,12,y,w.lvl===3?C.r:C.a,17,'left',true); if(w.sub){txt(ctx,w.sub,12+(w.txt.length+1)*11,y,w.lvl===3?C.r:C.a,15);} y+=22; if(y>500)break; }
  if(!wl.length||y<460){ const memo=memoLines(S); for(const m of memo){ if(y>500)break; txt(ctx,m[0],12,y,m[1],16); y+=21; } }
  // right memo column
  const rm=rightMemo(S); let ry=392; for(const m of rm){txt(ctx,m[0],W-12,ry,m[1],16,'right');ry+=21;}
}
function AC_CONF_LABEL(S){const i=Math.round(S.flap);return i===0?'':FS.sim.AC.confs[i][0];}
function memoLines(S){
  const d=S.d,out=[]; const ra=d.ra/FT;
  const engRun=S.eng.every(g=>g.state==='run');
  if(S.onGround&&engRun&&S.fms.phase==='PREFLIGHT'){
    out.push(['T.O',C.w]);
    out.push([S.ctl.abrk===3?'  AUTO BRK MAX':'  AUTO BRK.....MAX',S.ctl.abrk===3?C.g:C.c]);
    out.push([S.signs.belts?'  SIGNS ON':'  SIGNS.........ON',S.signs.belts?C.g:C.c]);
    out.push(['  CABIN CHECK',C.g]);
    out.push([S.ctl.sbArm?'  SPLRS ARM':'  SPLRS........ARM',S.ctl.sbArm?C.g:C.c]);
    const tc=S.flap>1.5&&S.flap<4.5; out.push([tc?'  FLAPS T.O':'  FLAPS........T.O',tc?C.g:C.c]);
    out.push([S.fms.v2?'  T.O CONFIG NORMAL':'  T.O CONFIG...TEST',S.fms.v2?C.g:C.c]);
  } else if(!S.onGround&&ra<2000&&S.gearPos>0.5&&S.fms.phase!=='TAKEOFF'){
    out.push(['LDG',C.w]);
    out.push([S.gearPos>0.98?'  LDG GEAR DN':'  LDG GEAR......DN',S.gearPos>0.98?C.g:C.c]);
    out.push([S.signs.belts?'  SIGNS ON':'  SIGNS.........ON',S.signs.belts?C.g:C.c]);
    out.push(['  CABIN READY',C.g]);
    out.push([S.ctl.sbArm?'  SPLRS ARM':'  SPLRS........ARM',S.ctl.sbArm?C.g:C.c]);
    const ff=S.flap>4.95; out.push([ff?'  FLAPS FULL':'  FLAPS.......FULL',ff?C.g:C.c]);
  }
  return out;
}
function rightMemo(S){
  const o=[]; const tm=FS.train&&FS.train.memoR&&FS.train.memoR(); if(tm)for(const [t,c] of tm)o.push([t,C[c]]);
  if(S.ctl.pbrk)o.push(['PARK BRK',C.g]); if(S.apu.avail&&!S.apu.bleed)o.push(['APU AVAIL',C.g]); if(S.apu.avail&&S.apu.bleed)o.push(['APU BLEED',C.g]);
  if(S.signs.belts)o.push(['SEAT BELTS',C.g]); if(S.lt.land[0]||S.lt.land[1])o.push(['LDG LT',C.g]); if(S.ctl.sb>0.05)o.push(['SPEED BRK',S.ctl.thr.some(x=>x>0.3)?C.a:C.g]);
  if(S.ctl.sbArm&&!S.gndSplr)o.push(['GND SPLRS ARMED',C.g]); if(S.ctl.abrk&&!(S.onGround&&S.fms.phase==='PREFLIGHT'))o.push(['AUTO BRK '+['','LO','MED','MAX'][S.ctl.abrk],C.g]);
  if(S.engMode==='IGN')o.push(['IGNITION',C.g]); if(S.elec.ext&&S.elec.extAvail&&S.onGround&&!S.eng.some(g=>g.state==='run'))o.push(['EXT PWR',C.g]);
  return o.slice(0,6);
}

/* ================= SD ================= */
function sd(ctx,W,H,S,page){
  blank(ctx,W,H); const d=S.d; if(!d)return;
  page=page||autoPage(S);
  txt(ctx,page,W/2,18,C.w,20,'center',true); line(ctx,W/2-40,32,W/2+40,32,C.w,2);
  const P=SDP[page]||SDP.STS; P(ctx,W,H,S,d);
  // bottom strip
  line(ctx,0,446,W,446,C.w,2); for(const x of [170,340])line(ctx,x,446,x,H,C.w,2);
  txt(ctx,'TAT',10,465,C.w,15); txt(ctx,(Math.round(d.oat+d.mach*d.mach*0.2*(d.oat+273))>=0?'+':'')+Math.round(d.oat+(d.oat+273)*0.2*d.mach*d.mach),80,465,C.g,17);txt(ctx,'°C',120,465,C.c,14);
  txt(ctx,'SAT',10,490,C.w,15); txt(ctx,(d.oat>=0?'+':'')+Math.round(d.oat),80,490,C.g,17);txt(ctx,'°C',120,490,C.c,14);
  const n=new Date(); txt(ctx,pad(n.getUTCHours(),2)+' H '+pad(n.getUTCMinutes(),2),255,478,C.g,20,'center');
  txt(ctx,'GW',350,478,C.w,15); txt(ctx,String(Math.round(FS.sim.mass()/100)*100),470,478,C.g,18,'right'); txt(ctx,'KG',500,478,C.c,13,'right');
}
function autoPage(S){
  const d=S.d; if(S.eng.some(g=>g.state==='start'))return 'ENG'; if(S.apu.master&&!S.apu.avail)return 'APU';
  if(S.onGround||(S.gearPos>0.5&&d.ra/FT<16000))return 'WHEEL'; if(S.fms.phase==='TAKEOFF')return 'F/CTL'; return 'CRUISE';
}
const SDP={
  WHEEL(ctx,W,H,S,d){
    // gear
    const gx=[110,256,402], gy=[300,140,300]; const lbl=['L','N','R'];
    for(let i=0;i<3;i++){ const p=S.gearPos; const col=p>0.98?C.g:p<0.02?C.k:C.r;
      for(const s of [-1,1]){ ctx.fillStyle=p>0.98?C.g:p<0.02?'#000':C.r; ctx.strokeStyle=p<0.02?C.gr:col; ctx.lineWidth=2; ctx.beginPath(); const x=gx[i]+s*14; ctx.moveTo(x-10,gy[i]-14);ctx.lineTo(x+10,gy[i]-14);ctx.lineTo(x,gy[i]+6);ctx.closePath(); p>0.98?ctx.fill():ctx.stroke(); }
      if(p>0.02&&p<0.98)txt(ctx,'UNLK',gx[i],gy[i]+22,C.r,13,'center'); }
    // brakes temps
    for(let i=0;i<4;i++){ const x=[60,150,362,452][i]; box(ctx,x-30,340,60,58,C.w,1.5); txt(ctx,String(Math.round(S.brakeT[i]/5)*5),x,356,S.brakeT[i]>300?C.a:C.g,18,'center'); txt(ctx,'°C',x,376,C.c,12,'center'); txt(ctx,String(i+1),x,392,C.w,13,'center'); }
    txt(ctx,'BRAKES',256,370,C.w,15,'center');
    // spoilers
    for(let i=0;i<5;i++){ for(const s of [-1,1]){ const x=256+s*(60+i*28), y=70; const up=S.spoiler>0.1; ctx.strokeStyle=C.g;ctx.lineWidth=2; line(ctx,x-10,y,x+10,y,C.g,2); if(up){ctx.beginPath();ctx.moveTo(x,y-2);ctx.lineTo(x-6,y-14);ctx.lineTo(x+6,y-14);ctx.closePath();ctx.stroke();} txt(ctx,String(i+1),x,y+14,C.w,11,'center'); } }
    if(S.ctl.abrk)txt(ctx,'AUTO BRK '+['','LO','MED','MAX'][S.ctl.abrk],256,220,C.g,16,'center'); if(S.decel&&S.abrkActive)txt(ctx,'DECEL',256,242,C.g,16,'center');
    if(S.ctl.pbrk)txt(ctx,'PARKING BRK',256,420,C.a,16,'center');
    txt(ctx,'NORM BRK',256,300,C.g,14,'center');
  },
  ENG(ctx,W,H,S,d){
    txt(ctx,'F.USED',256,80,C.w,15,'center'); txt(ctx,'KG',256,100,C.c,13,'center');
    txt(ctx,'OIL',256,150,C.w,15,'center'); txt(ctx,'PSI',256,210,C.c,13,'center'); txt(ctx,'VIB N1',256,290,C.w,14,'center');txt(ctx,'VIB N2',256,316,C.w,14,'center');
    for(let i=0;i<2;i++){const g=S.eng[i],x=i?400:112; txt(ctx,String(Math.round((S.fuelUsed||[0,0])[i]/10)*10),x,90,C.g,18,'center');
      gauge(ctx,x,190,44,g.oil,140,'',String(Math.round(g.oil)),C.g);
      txt(ctx,(g.n1*0.006).toFixed(1),x,290,C.g,17,'center');txt(ctx,(g.n2*0.008).toFixed(1),x,316,C.g,17,'center');
      txt(ctx,g.state==='start'?'IGN '+(i?'B':'A'):'',x,360,C.g,15,'center'); }
    txt(ctx,'IGN',256,360,C.w,15,'center');
    if(S.eng.some(g=>g.state==='start')){ txt(ctx,'PSI',256,400,C.c,13,'center'); for(let i=0;i<2;i++){const bl=(S.apu.avail&&S.apu.bleed)||S.eng.some(g=>g.state==='run');txt(ctx,bl?'35':'XX',i?400:112,400,C.g,17,'center');} }
  },
  APU(ctx,W,H,S,d){
    txt(ctx,S.apu.avail?'AVAIL':'',256,70,C.g,20,'center');
    gauge(ctx,140,200,60,S.apu.n,110,'N',S.apu.n>0.5?String(Math.round(S.apu.n)):'XX',C.g,107); txt(ctx,'N %',140,290,C.w,15,'center');
    gauge(ctx,370,200,60,S.apu.n>10?300+S.apu.n*3:20,1000,'EGT',String(Math.round(S.apu.n>10?300+S.apu.n*3:20)),C.g,900); txt(ctx,'EGT °C',370,290,C.w,15,'center');
    txt(ctx,'FLAP '+(S.apu.flap>=1?'OPEN':S.apu.flap>0?'MOVING':'CLOSED'),256,350,S.apu.flap>=1?C.g:C.w,16,'center');
    txt(ctx,'APU GEN',100,400,C.w,15,'center');txt(ctx,S.apu.avail?'115 V  400 HZ':'',100,420,C.g,14,'center');
    txt(ctx,'APU BLEED',400,400,C.w,15,'center');txt(ctx,S.apu.avail&&S.apu.bleed?'35 PSI':'XX',400,420,C.g,14,'center');
  },
  'F/CTL'(ctx,W,H,S,d){
    txt(ctx,'SPD BRK',256,60,C.w,15,'center');
    for(let i=0;i<5;i++)for(const s of [-1,1]){const x=256+s*(40+i*26);const up=S.spoiler>0.05;line(ctx,x-9,90,x+9,90,C.g,2);if(up){ctx.strokeStyle=C.g;ctx.beginPath();ctx.moveTo(x,88);ctx.lineTo(x-6,76);ctx.lineTo(x+6,76);ctx.closePath();ctx.stroke();}}
    txt(ctx,'L AIL',80,180,C.w,15,'center');txt(ctx,'R AIL',432,180,C.w,15,'center');
    for(const [x,s] of [[80,1],[432,-1]]){line(ctx,x,200,x,300,C.w,2);const y=250+S.ctl.sx*s*40;ctx.fillStyle=C.g;ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x,y-8);ctx.lineTo(x,y+8);ctx.fill();}
    txt(ctx,'PITCH TRIM',256,180,C.w,15,'center'); const ths=thsDeg(S); txt(ctx,Math.abs(ths).toFixed(1)+'°',236,205,C.g,17,'center');txt(ctx,ths>=0?'UP':'DN',280,205,C.c,14,'center');
    txt(ctx,'ELEV',256,330,C.w,15,'center');txt(ctx,'RUD',256,400,C.w,15,'center');
    line(ctx,180,420,332,420,C.w,2); const rx=256+S.ctl.rud*60; ctx.fillStyle=C.g;ctx.fillRect(rx-4,410,8,20);
    for(const s of ['G','B','Y'])txt(ctx,s,200+['G','B','Y'].indexOf(s)*56,250,S.hyd[s.toLowerCase()]>1500?C.g:C.a,20,'center',true);
  },
  CRUISE(ctx,W,H,S,d){
    txt(ctx,'ENG',60,60,C.w,16,'center'); txt(ctx,'F.USED',256,80,C.w,15,'center');txt(ctx,'KG',256,98,C.c,13,'center');
    for(let i=0;i<2;i++){const x=i?400:112;txt(ctx,String(Math.round((S.fuelUsed||[0,0])[i]/10)*10),x,90,C.g,18,'center');txt(ctx,String(Math.round(S.eng[i].oil*0.25)),x,140,C.g,18,'center');}
    txt(ctx,'OIL',256,140,C.w,15,'center');txt(ctx,'QT',256,158,C.c,13,'center');
    txt(ctx,'AIR',60,250,C.w,16,'center'); const cabAlt=Math.min(8000,Math.max(0,(S.alt/FT)*0.2));
    txt(ctx,'LDG ELEV AUTO',300,250,C.w,14,'center'); txt(ctx,String(Math.round((S.fms.to?S.fms.to.elev:0)/50)*50),460,250,C.g,17,'center');
    txt(ctx,'ΔP',200,300,C.w,15,'center'); txt(ctx,(Math.max(0,(1-FS.sim.isa(S.alt).p/101325)*8.3)).toFixed(1),260,300,C.g,18,'center');txt(ctx,'PSI',310,300,C.c,13,'center');
    txt(ctx,'CAB V/S',200,330,C.w,15,'center');txt(ctx,String(Math.round(clamp(S.d.vs*0.2,-750,750)/50)*50),280,330,C.g,18,'center');txt(ctx,'FT/MIN',350,330,C.c,13,'center');
    txt(ctx,'CAB ALT',200,360,C.w,15,'center');txt(ctx,String(Math.round(cabAlt/50)*50),280,360,C.g,18,'center');txt(ctx,'FT',330,360,C.c,13,'center');
    txt(ctx,'CKPT  22    FWD  23    AFT  22',256,410,C.g,15,'center');
  },
  FUEL(ctx,W,H,S,d){
    const tot=S.fuel, ctr=Math.max(0,tot-2*5600), wing=(tot-ctr)/2;
    txt(ctx,'F.USED 1+2',256,60,C.w,15,'center'); txt(ctx,String(Math.round(((S.fuelUsed||[0,0])[0]+(S.fuelUsed||[0,0])[1])/10)*10),256,82,C.g,18,'center');
    const tk=[[70,'L',wing],[256,'CTR',ctr],[442,'R',wing]]; for(const [x,l,v] of tk){box(ctx,x-60,180,120,70,C.w,1.5);txt(ctx,String(Math.round(v/10)*10),x,215,C.g,20,'center');txt(ctx,l,x,265,C.w,14,'center');}
    for(let i=0;i<6;i++){const x=[40,100,226,286,412,472][i];const on=S.fuelPumps[i];box(ctx,x-14,290,28,28,on?C.g:C.a,2);if(on)line(ctx,x,292,x,316,C.g,2);else line(ctx,x-10,304,x+10,304,C.a,2);}
    txt(ctx,'FOB',256,380,C.w,16,'center');txt(ctx,String(Math.round(tot/10)*10),256,404,C.g,20,'center');txt(ctx,'KG',300,404,C.c,13);
    for(let i=0;i<2;i++)txt(ctx,S.eng[i].master?'':'LP',i?400:112,130,C.a,14,'center');
  },
  ELEC(ctx,W,H,S,d){
    const e=S.elec; const ac=e.ac;
    const bx=(x,y,l,v,on)=>{box(ctx,x-50,y-22,100,48,on?C.w:C.gr,1.5);txt(ctx,l,x,y-8,C.w,14,'center');txt(ctx,v,x,y+12,on?C.g:C.a,14,'center');};
    bx(110,80,'BAT 1',e.bat1?'28.0 V':'OFF',e.bat1); bx(400,80,'BAT 2',e.bat2?'28.0 V':'OFF',e.bat2);
    txt(ctx,'DC BAT',256,80,e.dc?C.g:C.a,15,'center');
    txt(ctx,'AC 1',110,230,ac?C.g:C.a,16,'center');txt(ctx,'AC ESS',256,230,ac?C.g:C.a,16,'center');txt(ctx,'AC 2',400,230,ac?C.g:C.a,16,'center');
    bx(80,360,'GEN 1',S.eng[0].n2>55?'115 V':'OFF',S.eng[0].n2>55); bx(200,360,'APU GEN',S.apu.avail?'115 V':'OFF',S.apu.avail); bx(320,360,'EXT PWR',e.ext&&e.extAvail?'115 V':'OFF',e.ext&&e.extAvail); bx(440,360,'GEN 2',S.eng[1].n2>55?'115 V':'OFF',S.eng[1].n2>55);
  },
  HYD(ctx,W,H,S,d){
    const sys=[['GREEN',S.hyd.g,110],['BLUE',S.hyd.b,256],['YELLOW',S.hyd.y,402]];
    for(const [n,p,x] of sys){txt(ctx,n,x,70,p>1500?C.w:C.a,17,'center');txt(ctx,String(Math.round(p/50)*50),x,100,p>1500?C.g:C.a,22,'center');line(ctx,x,120,x,300,p>1500?C.g:C.a,3);box(ctx,x-30,300,60,40,C.w,1.5);txt(ctx,n==='BLUE'?'ELEC':'ENG '+(n==='GREEN'?1:2),x,360,C.w,14,'center');}
    txt(ctx,'PTU',183,200,S.hyd.ptu?C.g:C.w,15,'center');
  },
  DOOR(ctx,W,H,S,d){ txt(ctx,'CABIN',256,90,C.w,15,'center'); ctx.strokeStyle=C.w;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(256,250,40,170,0,0,7);ctx.stroke(); for(const y of [130,250,360])for(const s of [-1,1]){ctx.fillStyle=C.g;ctx.fillRect(256+s*42-(s>0?0:10),y,10,18);} txt(ctx,'ALL DOORS CLOSED',256,430,C.g,14,'center'); },
  PRESS(ctx,W,H,S,d){ SDP.CRUISE(ctx,W,H,S,d); },
  BLEED(ctx,W,H,S,d){ txt(ctx,'APU',256,350,C.w,15,'center'); txt(ctx,S.apu.avail&&S.apu.bleed?'OPEN':'CLOSED',256,375,S.apu.bleed?C.g:C.w,15,'center'); for(let i=0;i<2;i++){const x=i?400:112;txt(ctx,'ENG '+(i+1),x,350,C.w,15,'center');txt(ctx,S.eng[i].state==='run'?'42 PSI':'XX',x,375,C.g,15,'center');txt(ctx,'PACK '+(i+1),x,120,C.w,15,'center');txt(ctx,S.packs[i]?'ON':'OFF',x,145,S.packs[i]?C.g:C.a,15,'center');} },
  COND(ctx,W,H,S,d){ txt(ctx,'CKPT       FWD       AFT',256,120,C.w,16,'center'); txt(ctx,'22         23        22',256,150,C.g,18,'center'); txt(ctx,'HOT AIR',256,260,C.w,15,'center'); },
  STS(ctx,W,H,S,d){ txt(ctx,'NORMAL',256,220,C.g,20,'center'); }
};
function thsDeg(S){ const d=S.d; if(S.onGround&&S.fms.phase==='PREFLIGHT')return S.ctl.thsTrim; return clamp(1.5+(d.alpha||0)*0.3-S.flap*0.4,-3,13.5); }

/* ================= MCDU ================= */
function mcdu(ctx,W,H,S,M){
  blank(ctx,W,H); if(!S.elec.ac){return;}
  // Boeing CDU screens sit deeper in their bezels: keep the text inside the visible window
  const ins=FS.sim.AC.maker==='Boeing'?(FS.fgDeck&&FS.fgDeck.cduInset)||[0.09,0.07]:null; if(ins){ ctx.save(); ctx.translate(W*ins[0],H*ins[1]); W=W*(1-2*ins[0]); H=H*(1-2*ins[1]); }
  const lines=M.render(S); const lh=H/14.4, cw=W/24;
  for(let i=0;i<lines.length;i++){ const L=lines[i]; if(!L)continue; for(const seg of L){ const small=seg.s; font(ctx,small?lh*0.68:lh*0.92,false); ctx.fillStyle=seg.c||C.w; ctx.textBaseline='middle'; ctx.textAlign='left'; const x=seg.x*cw+cw*0.1; const text=seg.t; for(let k=0;k<text.length;k++)ctx.fillText(text[k],x+k*cw,(i+0.6)*lh); } }
  // scratchpad
  font(ctx,lh*0.92);ctx.fillStyle=M.msg?C.a:C.w; const sp=M.msg||M.sp; for(let k=0;k<sp.length;k++)ctx.fillText(sp[k],k*cw+cw*0.1,13.7*lh);
  if(ins)ctx.restore();
}
/* ================= ISIS (standby) ================= */
function isis(ctx,W,H,S){
  blank(ctx,W,H); const d=S.d; if(!d||!S.elec.dc)return; const A=d.att; const cx=W/2,cy=H/2+8;
  ctx.save();ctx.beginPath();ctx.rect(52,30,W-104,H-60);ctx.clip();ctx.translate(cx,cy);ctx.rotate(-A.bank*DEG);const py=A.pitch*4;
  ctx.fillStyle=C.sky;ctx.fillRect(-300,-600+py,600,600);ctx.fillStyle=C.gnd;ctx.fillRect(-300,py,600,600);line(ctx,-300,py,300,py,C.w,2);
  for(const p of [-20,-10,10,20]){line(ctx,-20,py-p*4,20,py-p*4,C.w,2);} ctx.restore();
  line(ctx,cx-40,cy,cx-14,cy,C.y,4);line(ctx,cx+14,cy,cx+40,cy,C.y,4);ctx.fillStyle=C.y;ctx.fillRect(cx-3,cy-3,6,6);
  ctx.fillStyle='#222';ctx.fillRect(0,0,50,H);ctx.fillRect(W-50,0,50,H);
  txt(ctx,String(Math.round(d.ias)),25,cy,C.w,18,'center',true); txt(ctx,String(Math.round(S.alt/FT/10)*10),W-25,cy,C.w,13,'center',true);
  txt(ctx,(S.fcu.efis[0].std?'STD':S.fcu.efis[0].qnh+''),cx,H-14,C.c,13,'center'); txt(ctx,pad(A.hdg,3),cx,14,C.w,14,'center');
}

FS.disp={pfd,nd,ewd,sd,mcdu,isis,C,autoPage,thsDeg,txt,line};
})();
