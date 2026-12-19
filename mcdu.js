/* Heading Zero: MCDU (Airbus-style FMS interface), simplified page set. */
(function(){
'use strict';
const {FT,KT,dist,brg,mass,speeds,isa}=FS.sim;
const W='#f4f4f4',G='#35f04d',CY='#2ed6ff',A='#ffaa1c',M='#ff47ff',Y='#ffee1a',M_='#ff47ff';
const pad=(n,l)=>String(Math.round(n)).padStart(l,'0');
function seg(x,t,c,s){return {x,t:String(t),c,s};}
function right(t,c,s){t=String(t);return seg(24-t.length,t,c,s);}
function center(t,c,s){t=String(t);return seg(Math.floor((24-t.length)/2),t,c,s);}

function MCDU(side){ this.side=side; this.page='INIT'; this.sp=''; this.msg=''; this.perf='TO'; this.fpOff=0; }
MCDU.prototype.key=function(k,S){
  if(boe()&&bKey(this,k,S))return;
  if(this.msg&&k!=='CLR'){this.msg='';}
  if(k==='CLR'){ if(this.msg){this.msg='';return;} this.sp=this.sp.slice(0,-1); return; }
  if(k==='SP'){this.sp+=' ';return;} if(k==='+/-'){this.sp+=this.sp.endsWith('-')?'':'-';return;}
  if(['DIR','PROG','PERF','INIT','DATA','F-PLN','RAD NAV','FUEL PRED','SEC F-PLN','ATC COMM','MCDU MENU','AIRPORT'].includes(k)){ this.page=k==='MCDU MENU'?'MENU':k; if(k==='PERF')this.perf=S.fms.phase==='APPROACH'||S.fms.phase==='DESCENT'?'APPR':(S.onGround||S.fms.phase==='TAKEOFF'?'TO':(S.fms.phase==='CRUISE'?'CRZ':'CLB')); if(k==='AIRPORT'){this.page='F-PLN';this.fpOff=99;} return; }
  if(k==='UP'){this.fpOff=Math.max(0,this.fpOff-1);return;} if(k==='DOWN'){this.fpOff++;return;}
  if(k==='NEXT'){ if(this.page==='PERF'){const o=['TO','CLB','CRZ','DES','APPR','GA'];this.perf=o[(o.indexOf(this.perf)+1)%o.length];} return; }
  if(k==='OVFY'){this.sp+='Δ';return;}
  if(this.sp.length<22)this.sp+=k;
};
MCDU.prototype.err=function(m){this.msg=m||'FORMAT ERROR';};
MCDU.prototype.lsk=function(sideLR,i,S){
  if(boe()){ bLsk(this,sideLR,i,S); return; }
  const f=S.fms, sp=this.sp.trim(), V=speeds(); const sug=suggest(S);
  const num=s=>{const v=parseFloat(s);return isNaN(v)?null:v;};
  const set=(fn)=>{ const ok=fn(); if(ok===false)this.err(); else this.sp=''; };
  const P=this.page;
  if(P==='INIT'){
    if(sideLR==='L'&&i===5)set(()=>{const v=num(sp);if(v==null||v<0||v>999)return false;f.ci=v;});
    if(sideLR==='L'&&i===6)set(()=>{let v=num(sp.replace('FL',''));if(v==null)return false;if(v>1000)v=v/100;if(v<10||v>398)return false;f.crzFL=Math.round(v);f.crzFLEntered=true;});
    if(sideLR==='R'&&i===1&&sp)this.err('NOT ALLOWED');
    if(sideLR==='R'&&i===2){this.page='INIT B';}
    return;
  }
  if(P==='INIT B'){ if(sideLR==='R'&&i===6)this.page='INIT'; return; }
  if(P==='PERF'){
    if(this.perf==='TO'){
      const vs=(key,lo,hi)=>set(()=>{ if(!sp&&sug[key]){f[key]=sug[key];return;} const v=num(sp);if(v==null||v<lo||v>hi)return false;f[key]=Math.round(v);});
      if(sideLR==='L'&&i===1)vs('v1',90,180); if(sideLR==='L'&&i===2)vs('vr',90,190); if(sideLR==='L'&&i===3)vs('v2',100,200);
      if(sideLR==='L'&&i===5)set(()=>{const p=sp.split('/');const a=num(p[0]),b=num(p[1]);if(a!=null)f.thrRed=a;if(b!=null)f.acc=b;if(a==null&&b==null)return false;});
      if(sideLR==='R'&&i===3)set(()=>{const p=sp.split('/');const fl=num(p[0]);if(fl==null||fl<1||fl>3)return false;f.flapsTo=fl; if(p[1]){const m=p[1].match(/(UP|DN)?(\d+\.?\d*)/);if(m)S.ctl.thsTrim=(m[1]==='DN'?-1:1)*parseFloat(m[2]);}});
      if(sideLR==='R'&&i===4)set(()=>{ if(!sp&&sug.flex){f.flex=sug.flex;return;} const v=num(sp);if(v==null||v<0||v>70)return false;f.flex=Math.round(v);});
      if(sideLR==='R'&&i===6)this.perf='CLB';
    } else if(this.perf==='APPR'){
      if(sideLR==='L'&&i===1)set(()=>{const v=num(sp);if(v==null||v<900||v>1100)return false;f.qnh=v;});
      if(sideLR==='L'&&i===5)set(()=>{const v=num(sp);if(v==null||v<100||v>180)return false;f.vappMan=v;});
      if(sideLR==='L'&&i===6&&(S.fms.phase==='DESCENT'||S.fms.phase==='CRUISE'||S.fms.phase==='CLIMB')){S.fms.phase='APPROACH';this.msg='';}
      if(sideLR==='R'&&i===6)this.perf='GA';
    } else { if(sideLR==='R'&&i===6){const o=['TO','CLB','CRZ','DES','APPR','GA'];this.perf=o[(o.indexOf(this.perf)+1)%o.length];} if(sideLR==='L'&&i===6&&this.perf==='DES'&&S.fms.phase!=='APPROACH'){S.fms.phase='APPROACH';} }
    return;
  }
  if(P==='DIR'){ const pts=f.route; const idx=i-2+this.fpOff; if(sideLR==='L'&&i>=2&&i<=6&&pts[idx]){f.leg=idx;this.page='F-PLN';if(S.fcu.hdgMan===false&&!S.onGround)S.ap.lat='NAV';} return; }
  if(P==='MENU'&&sideLR==='L'&&i===1){this.page='INIT';}
};
function suggest(S){ const f=S.fms; const m=mass(); const vs=Math.sqrt(2*m*9.81/(1.225*FS.sim.AC.S*(FS.sim.AC.clmax+FS.sim.AC.confs[2][4])))/KT; const v2=Math.round(1.13*vs); return {v2,vr:v2-4,v1:v2-7,flex:Math.round(Math.max(30,Math.min(60,30+(FS.sim.AC.mtow-m)/1000*1.8)))}; }

MCDU.prototype.render=function(S){
  if(boe())return bRender(this,S);
  const L=new Array(14).fill(null); const f=S.fms; const d=S.d||{}; const V=speeds();
  const P=this.page;
  const lbl=(i,lt,rt)=>{L[i*2-1]=[...(L[i*2-1]||[]),...(lt?[seg(0,lt,W,true)]:[]),...(rt?[right(rt,W,true)]:[])];};
  const dat=(i,lt,lc,rt,rc,sm)=>{L[i*2]=[...(L[i*2]||[]),...(lt!=null?[seg(0,lt,lc||G,sm)]:[]),...(rt!=null?[right(rt,rc||G,sm)]:[])];};
  if(P==='MENU'){ L[0]=[center('MCDU MENU',W)]; dat(1,'<FMGC',G); dat(2,'<ATSU',W); dat(3,'<AIDS',W); dat(4,'<CFDS',W); return L; }
  if(P==='INIT'){
    L[0]=[center('INIT',W)];
    lbl(1,' CO RTE','FROM/TO  '); dat(1,'__________',A,(f.from?f.from.icao:'')+'/'+(f.to?f.to.icao:''),CY);
    lbl(2,'ALTN/CO RTE','INIT '); dat(2,'----/---------',W,'REQUEST*',A);
    lbl(3,'FLT NBR',''); dat(3,'FD'+String(100+((f.from&&f.to)?(f.from.icao.charCodeAt(1)*7+f.to.icao.charCodeAt(2))%800:0)),CY);
    lbl(4,'LAT','LONG'); dat(4,Math.abs(S.lat).toFixed(1)+(S.lat<0?'S':'N'),CY,Math.abs(S.lon).toFixed(1)+(S.lon<0?'W':'E'),CY);
    lbl(5,'COST INDEX','WIND/TEMP>'); dat(5,String(f.ci),CY);
    lbl(6,'CRZ FL/TEMP','TROPO'); dat(6,f.crzFL&&(f.crzFLEntered||S.mode==='casual'||!S.onGround)?'FL'+pad(f.crzFL,3)+'/'+Math.round(isa(f.crzFL*100*FT).T-273)+'°':'_____/___°',f.crzFL&&(f.crzFLEntered||S.mode==='casual'||!S.onGround)?CY:A,'36090',CY,false);
    return L;
  }
  if(P==='INIT B'){ L[0]=[center('INIT',W)];
    lbl(1,'TAXI','ZFW/ZFWCG'); dat(1,'0.2',CY,((FS.sim.AC.oew+S.payload)/1000).toFixed(1)+'/27.0',CY);
    lbl(2,'TRIP/TIME','BLOCK'); dat(2,(S.tripFuel/1000).toFixed(1)+'/'+fmtT(S.routeDist/1852/440*60),G,(S.fuel/1000).toFixed(1),CY);
    lbl(3,'RTE RSV/%',''); dat(3,'0.4/5.0',CY); lbl(4,'ALTN/TIME','TOW'); dat(4,'1.0/0025',G,(mass()/1000).toFixed(1),G);
    lbl(5,'FINAL/TIME','LW'); dat(5,'1.1/0030',CY,((mass()-S.tripFuel)/1000).toFixed(1),G); lbl(6,'MIN DEST FOB','EXTRA/TIME'); dat(6,'2.1',G,'0.0/0000',G);
    return L; }
  if(P==='PERF'){
    const sg=suggest(S);
    if(this.perf==='TO'){
      L[0]=[center('TAKE OFF',S.fms.phase==='TAKEOFF'?G:W)];
      lbl(1,' V1','RWY  '); dat(1,f.v1!=null?String(f.v1):'___',f.v1!=null?CY:A,f.depRwy?f.depRwy.id:'',G); if(f.v1==null)L[2].push(seg(5,String(sg.v1),G,true));
      lbl(2,' VR','TO SHIFT'); dat(2,f.vr!=null?String(f.vr):'___',f.vr!=null?CY:A,'[M] [  ]*',CY); if(f.vr==null)L[4].push(seg(5,String(sg.vr),G,true));
      lbl(3,' V2','FLAPS/THS'); dat(3,f.v2!=null?String(f.v2):'___',f.v2!=null?CY:A,f.flapsTo+'/'+(S.ctl.thsTrim>=0?'UP':'DN')+Math.abs(S.ctl.thsTrim).toFixed(1),CY); if(f.v2==null)L[6].push(seg(5,String(sg.v2),G,true));
      lbl(4,'TRANS ALT','FLEX TO TEMP'); dat(4,'10000',CY,f.flex!=null?f.flex+'°':'[ ]°',f.flex!=null?CY:A); if(f.flex==null)L[8].push(seg(17,'EFB '+sg.flex,G,true));
      lbl(5,'THR RED/ACC','ENG OUT ACC'); dat(5,f.thrRed+'/'+f.acc,CY,String(f.acc),CY);
      lbl(6,'','NEXT '); dat(6,null,null,'PHASE>',W);
      return L;
    }
    if(this.perf==='CLB'||this.perf==='CRZ'||this.perf==='DES'){
      const ph=this.perf; L[0]=[center(ph==='CLB'?'CLB':ph==='CRZ'?'CRZ':'DES',(S.fms.phase===(ph==='CLB'?'CLIMB':ph==='CRZ'?'CRUISE':'DESCENT'))?G:W)];
      lbl(1,'ACT MODE',''); dat(1,'MANAGED',G); lbl(2,' CI',''); dat(2,String(f.ci),CY);
      lbl(3,' MANAGED',''); dat(3,ph==='CRZ'?'.78':'290/.78',M); lbl(4,' PRESEL',''); dat(4,'*[ ]',CY);
      if(ph==='DES'){lbl(6,'',''); dat(6,'<ACTIVATE APPR',CY,'NEXT PHASE>',W);} else dat(6,null,null,'NEXT PHASE>',W);
      return L;
    }
    if(this.perf==='APPR'){
      L[0]=[center('APPR',S.fms.phase==='APPROACH'?G:W)];
      lbl(1,'QNH','FINAL'); dat(1,String(f.qnh),CY,'ILS'+(f.arrRwy?f.arrRwy.id:''),G);
      lbl(2,'TEMP','MDA'); dat(2,'15°',CY,'[ ]',CY); lbl(3,'MAG WIND','DH'); dat(3,pad(S.wind.dir,3)+'°/'+pad(S.wind.spd,3),CY,'200',CY);
      lbl(4,'TRANS FL','LDG CONF'); dat(4,'FL060',CY,'CONF3*  FULL',CY);
      lbl(5,'VAPP','VLS'); dat(5,String(Math.round(f.vappMan||V.vapp)),f.vappMan?CY:M,String(Math.round(V.vapp-5)),G);
      dat(6,S.fms.phase!=='APPROACH'?'<ACTIVATE APPR':'',CY,'NEXT PHASE>',W);
      return L;
    }
    L[0]=[center('GO AROUND',W)]; lbl(1,'THR RED/ACC',''); dat(1,f.thrRed+'/'+f.acc,CY); dat(6,null,null,'NEXT PHASE>',W); return L;
  }
  if(P==='F-PLN'||P==='DIR'){
    L[0]=[seg(1,P==='DIR'?'DIR TO':'FROM',W),right(P==='DIR'?'':'FD1 ',W)];
    const pts=[]; if(f.depRwy)pts.push({id:f.from.icao+f.depRwy.id,lat:f.depRwy.thrLat,lon:f.depRwy.thrLon,alt:f.from.elev,done:S.fms.leg>0||!S.onGround});
    f.route.forEach((p,i)=>pts.push({id:p.id,lat:p.lat,lon:p.lon,alt:p.alt,act:i===f.leg,done:i<f.leg,idx:i}));
    let off=Math.min(this.fpOff,Math.max(0,pts.length-5)); this.fpOff=off; let prev=null; let ln=1;
    for(let k=off;k<pts.length&&ln<=5;k++){ const p=pts[k]; const dd=prev?dist(prev.lat,prev.lon,p.lat,p.lon)/1852:0; prev=p;
      if(P==='DIR'&&p.idx==null)continue;
      L[ln*2-1]=[seg(1,k===off?'':(pad(brg(pts[k-1]?pts[k-1].lat:p.lat,pts[k-1]?pts[k-1].lon:p.lon,p.lat,p.lon),3)+'°'),W,true),right(dd?Math.round(dd)+'NM ':'',W,true)];
      L[ln*2]=[seg(0,(P==='DIR'?'<':'')+p.id,p.act?W:G),right(p.alt?'/'+(p.alt>18000?'FL'+pad(p.alt/100,3):String(Math.round(p.alt))):'/ -----',p.act?M:G)]; ln++; }
    L[11]=[seg(0,' DEST',W,true),right('DIST  EFOB',W,true)];
    const togo=S.fms.to?dist(S.lat,S.lon,S.fms.to.lat,S.fms.to.lon)/1852:0;
    L[12]=[seg(0,(f.to?f.to.icao:'')+(f.arrRwy?f.arrRwy.id:''),W),right(Math.round(togo)+'  '+((S.fuel-togo*1852/1000*2.6)/1000).toFixed(1),G)];
    return L;
  }
  if(P==='FUEL PRED'){ const togo=S.fms.to?dist(S.lat,S.lon,S.fms.to.lat,S.fms.to.lon)/1852:0; const t=d.gs>60?togo/d.gs*60:togo/440*60;
    L[0]=[center('FUEL PRED',W)]; lbl(1,'AT','UTC  EFOB'); dat(1,f.to?f.to.icao:'',G,fmtT(t)+'  '+((S.fuel-togo*1852/1000*2.6)/1000).toFixed(1),G);
    lbl(3,'GW','FOB'); dat(3,(mass()/1000).toFixed(1),G,(S.fuel/1000).toFixed(1),G); lbl(4,'RTE RSV/%',''); dat(4,'0.4/5.0',CY); lbl(5,'FINAL/TIME',''); dat(5,'1.1/0030',CY); return L; }
  if(P==='PROG'){ const ph={PREFLIGHT:'PREFLIGHT',TAKEOFF:'TAKE OFF',CLIMB:'CLB',CRUISE:'CRZ',DESCENT:'DES',APPROACH:'APPR','GO AROUND':'GO AROUND',DONE:'DONE'}[f.phase];
    L[0]=[center(ph+' '+(f.crzFL?'FL'+pad(f.crzFL,3):''),G)]; lbl(1,'CRZ','OPT    REC MAX'); dat(1,f.crzFL?'FL'+pad(f.crzFL,3):'-----',M,'FL'+pad(Math.min(398,410-(mass()-55000)/1000*2.2),3),M);
    const togo=S.fms.to?dist(S.lat,S.lon,S.fms.to.lat,S.fms.to.lon)/1852:0; lbl(3,'','DIST TO DEST'); dat(3,null,null,Math.round(togo)+' NM',G);
    lbl(4,' BRG /DIST','TO'); dat(4,f.to?pad(brg(S.lat,S.lon,f.to.lat,f.to.lon),3)+'°/'+Math.round(togo):'',G,f.to?f.to.icao:'',CY);
    lbl(5,' REQUIRED','ACCUR  ESTIMATED'); dat(5,'1.0NM',CY,'HIGH  0.05NM',G); return L; }
  if(P==='DATA'){ L[0]=[center('A/C STATUS',W)]; dat(1,'A320-271N',G); lbl(2,' ENG',''); dat(2,'LEAP-1A26',G); lbl(3,' ACTIVE NAV DATA BASE',''); dat(3,' 04DEC-31DEC',CY); lbl(5,' CHG CODE',''); dat(5,'[ ]',CY); lbl(6,' IDLE/PERF',''); dat(6,'+0.0/+0.0',G); return L; }
  if(P==='RAD NAV'){ L[0]=[center('RADIO NAV',W)]; lbl(1,'VOR1/FREQ','FREQ/VOR2'); dat(1,'[ ]/[  ]',CY,'[  ]/[ ]',CY); lbl(3,'LS /FREQ',''); dat(3,f.arrRwy?'I'+f.arrRwy.id+'/'+(108.1+(f.arrRwy.hdg|0)%20*0.1).toFixed(2):'',M); lbl(4,'CRS',''); dat(4,f.arrRwy?pad(f.arrRwy.hdg,3):'',M); return L; }
  L[0]=[center(P,W)]; dat(3,'PAGE NOT MODELLED',A); dat(4,'IN THIS PREVIEW',A); return L;
};
/* ---------- Boeing FMC CDU (777, 787, 737, 747): Boeing page set and layout over the same flight data ---------- */
const boe=()=>FS.sim.AC.maker==='Boeing';
const BX='□';   // Boeing marks a required entry with boxes, an optional one with dashes
const INDEX=['IDENT','POS INIT','PERF INIT','TAKEOFF REF','APPROACH REF'];
function bKey(M,k,S){
  const go=pg=>{ M.bp=pg; M.fpOff=0; return true; };
  if(k==='INIT')return go(S.onGround?(S.fms.v1==null?'TAKEOFF REF':'PERF INIT'):'APPROACH REF');
  if(k==='DIR')return go('RTE'); if(k==='F-PLN')return go('LEGS'); if(k==='PROG')return go('PROGRESS');
  if(k==='PERF')return go('VNAV'); if(k==='DATA')return go('FIX'); if(k==='RAD NAV')return go('NAV RADIO');
  if(k==='AIRPORT')return go('DEP ARR'); if(k==='MCDU MENU')return go('MENU');
  if(k==='NEXT PAGE'||k==='DOWN'){ const i=INDEX.indexOf(M.bp); if(i>=0)return go(INDEX[(i+1)%INDEX.length]); M.fpOff++; return true; }
  if(k==='UP'){ const i=INDEX.indexOf(M.bp); if(i>=0)return go(INDEX[(i+INDEX.length-1)%INDEX.length]); M.fpOff=Math.max(0,M.fpOff-1); return true; }
  return false; }
function bLsk(M,lr,i,S){
  const f=S.fms, sp=M.sp.trim(), P=M.bp||'MENU', num=x=>{const v=parseFloat(x);return isNaN(v)?null:v;};
  const set=fn=>{ const ok=fn(); if(ok===false)M.err('INVALID ENTRY'); else M.sp=''; };
  const nav=(pg)=>{ M.bp=pg; M.fpOff=0; };
  if(lr==='L'&&i===6&&INDEX.includes(P)){ nav('INIT/REF INDEX'); return; }
  if(P==='INIT/REF INDEX'){ const m={L1:'IDENT',L2:'POS INIT',L3:'PERF INIT',L4:'TAKEOFF REF',L5:'APPROACH REF',R6:'MENU'}[lr+i]; if(m)nav(m); return; }
  if(P==='MENU'){ if(lr==='L'&&i===1)nav('IDENT'); return; }
  if(P==='IDENT'&&lr==='R'&&i===6){ nav('POS INIT'); return; }
  if(P==='POS INIT'&&lr==='R'&&i===6){ nav('RTE'); return; }
  if(P==='RTE'&&lr==='R'&&i===6){ nav('PERF INIT'); return; }
  if(P==='PERF INIT'){
    if(lr==='R'&&i===1)set(()=>{ let v=num(sp.replace('FL',''));if(v==null)return false;if(v>1000)v=v/100;if(v<10||v>431)return false;f.crzFL=Math.round(v);f.crzFLEntered=true; });
    if(lr==='L'&&i===5)set(()=>{ const v=num(sp);if(v==null||v<0||v>9999)return false;f.ci=v; });
    if(lr==='R'&&i===6)nav('TAKEOFF REF'); return; }
  if(P==='TAKEOFF REF'){ const sg=suggest(S);
    const vs=(key,lo,hi)=>set(()=>{ if(!sp){ if(sg[key]){f[key]=sg[key];return;} return false; } const v=num(sp);if(v==null||v<lo||v>hi)return false;f[key]=Math.round(v); });
    if(lr==='R'&&i===1)vs('v1',90,180); if(lr==='R'&&i===2)vs('vr',90,190); if(lr==='R'&&i===3)vs('v2',100,200);
    if(lr==='L'&&i===1)set(()=>{ const names=[1,2,3].map(k=>FS.sim.flapName(FS.sim.flapL(k))); const k=names.indexOf(sp); if(k<0||k>2)return false; f.flapsTo=k+1; });
    if(lr==='R'&&i===6)nav('POS INIT'); return; }
  if(P==='APPROACH REF'){ if(lr==='R'&&i===4)set(()=>{ const v=num(sp.split('/').pop());if(v==null||v<100||v>190)return false;f.vappMan=v; }); return; }
  if(P==='VNAV'&&lr==='R'&&i===6&&(f.phase==='CRUISE'||f.phase==='CLIMB'||f.phase==='DESCENT')){ f.phase='APPROACH'; M.msg=''; return; }
}
function bRender(M,S){
  const L=new Array(14).fill(null), f=S.fms, V=speeds(), AC=FS.sim.AC; const P=M.bp||(M.bp='IDENT');
  const lbl=(i,lt,rt)=>{L[i*2-1]=[...(lt?[seg(0,lt,W,true)]:[]),...(rt?[right(rt,W,true)]:[])];};
  const dat=(i,lt,lc,rt,rc)=>{L[i*2]=[...(lt!=null?[seg(0,lt,lc||W)]:[]),...(rt!=null?[right(rt,rc||W)]:[])];};
  const title=(t,pg)=>{ L[0]=[center(t,W)]; if(pg)L[0].push(right(pg,W,true)); };
  const fl=v=>v>18000/100?'FL'+pad(v,3):String(v*100);
  const sep=()=>{ L[11]=[seg(0,'------------------------',W,true)]; };
  const togo=f.to?dist(S.lat,S.lon,f.to.lat,f.to.lon)/1852:0, gs=(S.d&&S.d.gs>60)?S.d.gs:440;
  const utc=m=>{ const t=new Date(Date.now()+m*60000); return pad(t.getUTCHours(),2)+pad(t.getUTCMinutes(),2)+'z'; };
  if(P==='MENU'){ title('MENU'); dat(1,'<FMC',W,'SELECT',W); dat(2,'<ACARS',W); dat(3,'<SAT',W); dat(6,null,null,'CMC>',W); return L; }
  if(P==='INIT/REF INDEX'){ title('INIT/REF INDEX','1/1'); dat(1,'<IDENT',W,'NAV DATA>',W); dat(2,'<POS',W); dat(3,'<PERF',W); dat(4,'<TAKEOFF',W); dat(5,'<APPROACH',W); dat(6,null,null,'MAINT>',W); return L; }
  if(P==='IDENT'){ title('IDENT','1/2'); lbl(1,' MODEL','ENG RATING'); dat(1,AC.name,W,AC.engine.split(' ').pop(),W);
    lbl(2,' NAV DATA','ACTIVE'); dat(2,'HZ2612001',W,'DEC04DEC31/26',W); lbl(3,' OP PROGRAM',''); dat(3,'BP2612-HZ',W); sep();
    dat(6,'<INDEX',W,'POS INIT>',W); return L; }
  if(P==='POS INIT'){ title('POS INIT','1/3'); lbl(1,'','REF AIRPORT'); dat(1,null,null,f.from?f.from.icao:'----',W);
    lbl(2,' GATE','UTC (GPS)'); dat(2,'-----',W,utc(0),W); lbl(4,'','GPS POS'); dat(4,null,null,(S.lat<0?'S':'N')+Math.abs(S.lat).toFixed(1)+' '+(S.lon<0?'W':'E')+Math.abs(S.lon).toFixed(1),W);
    lbl(5,'','SET IRS POS'); dat(5,null,null,'°   .     °   .',W); sep(); dat(6,'<INDEX',W,'ROUTE>',W); return L; }
  if(P==='PERF INIT'){ title('PERF INIT','1/2'); const ce=f.crzFL&&(f.crzFLEntered||S.mode==='casual'||!S.onGround);
    lbl(1,' GR WT','CRZ ALT'); dat(1,(mass()/1000).toFixed(1),W,ce?fl(f.crzFL):BX.repeat(5),W);
    lbl(2,' FUEL',''); dat(2,(S.fuel/1000).toFixed(1)+' CALC',W); lbl(3,' ZFW',''); dat(3,((AC.oew+(S.payload||0))/1000).toFixed(1),W);
    lbl(4,' RESERVES','CRZ CG'); dat(4,'2.1',W,'26.0%',W); lbl(5,' COST INDEX','STEP SIZE'); dat(5,String(f.ci),W,'ICAO',W);
    sep(); dat(6,'<INDEX',W,'TAKEOFF REF>',W); return L; }
  if(P==='TAKEOFF REF'){ const sg=suggest(S); title('TAKEOFF REF','1/2');
    const vv=(k)=>f[k]!=null?String(f[k]):BX.repeat(3);
    lbl(1,' FLAPS','V1'); dat(1,FS.sim.flapName(FS.sim.flapL(f.flapsTo||1))+'°',W,vv('v1'),f.v1!=null?W:W); if(f.v1==null)L[2].push(seg(15,String(sg.v1)+'KT',W,true));
    lbl(2,' THRUST','VR'); dat(2,'TO   '+(f.flex?f.flex+'°C':''),W,vv('vr'),W); if(f.vr==null)L[4].push(seg(15,String(sg.vr)+'KT',W,true));
    lbl(3,' CG','V2'); dat(3,'26.0%',W,vv('v2'),W); if(f.v2==null)L[6].push(seg(15,String(sg.v2)+'KT',W,true));
    lbl(4,' RWY/POS','GR WT  TOGW'); dat(4,f.depRwy?'RW'+f.depRwy.id:'-----',W,(mass()/1000).toFixed(1),W);
    lbl(5,' ACCEL HT','REF OAT  WIND'); dat(5,f.acc+'FT',W,'15°C  '+pad(S.wind?S.wind.dir:0,3)+'/'+pad(S.wind?S.wind.spd:0,2),W);
    sep(); dat(6,'<INDEX',W,(f.v1!=null&&f.vr!=null&&f.v2!=null)?'PRE-FLT COMPLETE':'POS INIT>',W); return L; }
  if(P==='APPROACH REF'){ title('APPROACH REF','1/1'); const n=FS.sim.flapMax(); const fa=FS.sim.flapName(n-1), fb=FS.sim.flapName(n);
    const vb=Math.round(V.vapp-5), va=vb+5;
    lbl(1,' GROSS WT','FLAPS    VREF'); dat(1,(mass()/1000).toFixed(1),W,fa+'°    '+va+'KT',W); dat(2,null,null,fb+'°    '+vb+'KT',W);
    lbl(3,' '+(f.to?f.to.icao:'')+(f.arrRwy?(f.arrRwy.id):''),''); dat(3,f.arrRwy?Math.round(f.arrRwy.len||3000)+'M':'',W);
    lbl(4,' ILS '+(f.arrRwy?pad(f.arrRwy.hdg,3)+'°':''),'FLAP/SPD'); dat(4,f.arrRwy?(108.1+(f.arrRwy.hdg|0)%20*0.1).toFixed(2)+'I'+f.arrRwy.id:'',W,f.vappMan?fb+'/'+f.vappMan:'--/---',W);
    sep(); dat(6,'<INDEX',W,'THRUST LIM>',W); return L; }
  if(P==='RTE'){ title((S.onGround?'':'ACT ')+'RTE 1','1/2'); lbl(1,' ORIGIN','DEST'); dat(1,f.from?f.from.icao:BX.repeat(4),W,f.to?f.to.icao:BX.repeat(4),W);
    lbl(2,' RUNWAY','FLT NO'); dat(2,f.depRwy?'RW'+f.depRwy.id:'-----',W,'HZ'+String(100+((f.from&&f.to)?(f.from.icao.charCodeAt(1)*7+f.to.icao.charCodeAt(2))%800:0)),W);
    lbl(3,' ROUTE','CO ROUTE'); dat(3,'<REQUEST',W,'----------',W); sep(); dat(6,'<RTE 2',W,'PERF INIT>',W); return L; }
  if(P==='LEGS'){ title((S.onGround?'':'ACT ')+'RTE 1 LEGS','1/'+Math.max(1,Math.ceil((f.route.length+1)/5)));
    const pts=f.route.map((p,i)=>({id:p.id,lat:p.lat,lon:p.lon,alt:p.alt,act:i===f.leg,idx:i})).filter(p=>p.idx>=f.leg);
    if(f.to)pts.push({id:f.to.icao+(f.arrRwy?f.arrRwy.id:''),lat:f.arrRwy?f.arrRwy.thrLat:f.to.lat,lon:f.arrRwy?f.arrRwy.thrLon:f.to.lon,alt:f.to.elev||0});
    const off=Math.min(M.fpOff,Math.max(0,pts.length-5)); M.fpOff=off; let prev={lat:S.lat,lon:S.lon};
    for(let k=0;k<off;k++)prev=pts[k];
    for(let r=0;r<5&&off+r<pts.length;r++){ const p=pts[off+r]; const dd=dist(prev.lat,prev.lon,p.lat,p.lon)/1852, b=brg(prev.lat,prev.lon,p.lat,p.lon); prev=p;
      L[r*2+1]=[seg(1,pad(b,3)+'°',W,true),seg(9,Math.round(dd)+' NM',W,true)];
      const spd=p.alt>10000?'290':'250'; L[r*2+2]=[seg(0,p.id,p.act?M_:W),right(spd+'/'+(p.alt?(p.alt>18000?'FL'+pad(p.alt/100,3):String(Math.round(p.alt))):'-----'),p.act?M_:W)]; }
    sep(); dat(6,'<RTE 2 LEGS',W,'RTE DATA>',W); return L; }
  if(P==='PROGRESS'){ title(((f.from&&f.to)?f.from.icao+'-'+f.to.icao+' ':'')+'PROGRESS','1/4'); const wp=f.route[f.leg], nx=f.route[f.leg+1], pv=f.route[f.leg-1];
    lbl(1,' FROM','ALT   ATA  FUEL'); dat(1,pv?pv.id:(f.from?f.from.icao:''),W,'',W);
    const dw=wp?dist(S.lat,S.lon,wp.lat,wp.lon)/1852:togo, dn=nx?dw+dist(wp.lat,wp.lon,nx.lat,nx.lon)/1852:togo;
    const fob=x=>((S.fuel-x*1852/1000*2.6)/1000).toFixed(1);
    lbl(2,'','DTG  ETA  FUEL'); dat(2,wp?wp.id:(f.to?f.to.icao:''),M_,Math.round(dw)+'  '+utc(dw/gs*60)+' '+fob(dw),W);
    dat(3,nx?nx.id:'',W,nx?Math.round(dn)+'  '+utc(dn/gs*60)+' '+fob(dn):'',W);
    lbl(4,' DEST',''); dat(4,f.to?f.to.icao:'',W,Math.round(togo)+'  '+utc(togo/gs*60)+' '+fob(togo),W);
    lbl(5,' SEL SPD','TO T/D'); dat(5,f.phase==='CRUISE'?'ECON .84':'ECON',W,'----z/  -- NM',W); sep(); dat(6,'<POS REPORT',W,'POS REF>',W); return L; }
  if(P==='VNAV'){ const ph=f.phase; const crz=ph==='CRUISE', des=ph==='DESCENT'||ph==='APPROACH';
    title((S.onGround?'':'ACT ')+'ECON '+(des?'PATH DES':crz?'CRZ':'CLB'),'1/3');
    lbl(1,des?' E/D ALT':' CRZ ALT',des?'AT '+(f.to?f.to.icao:''):''); dat(1,des?String(Math.round((f.to&&f.to.elev)||0)+1500):(f.crzFL?fl(f.crzFL):'-----'),W);
    lbl(2,' ECON SPD',''); dat(2,des?'.820/290':crz?'.840':'310/.840',W); lbl(3,' SPD TRANS',''); dat(3,'250/10000',W); lbl(4,' SPD RESTR',''); dat(4,'---/-----',W);
    sep(); dat(6,'<ECON',W,des?'APPROACH>':'ENG OUT>',W); return L; }
  if(P==='NAV RADIO'){ title('NAV RADIO'); lbl(1,' VOR L','VOR R'); dat(1,'---.--',W,'---.--',W); lbl(3,' ADF L','ADF R'); dat(3,'----.-',W,'----.-',W);
    lbl(4,' ILS - MLS',''); dat(4,f.arrRwy?(108.1+(f.arrRwy.hdg|0)%20*0.1).toFixed(2)+'/'+pad(f.arrRwy.hdg,3)+'°':'PARK',W); return L; }
  if(P==='DEP ARR'){ title('DEP/ARR INDEX'); lbl(1,'','RTE 1'); dat(1,'<DEP',W,f.from?f.from.icao:'',W); dat(2,null,null,(f.to?f.to.icao:'')+'   ARR>',W); lbl(6,' DEP','OTHER'); dat(6,'<----',W,'---->',W); return L; }
  if(P==='FIX'){ title('FIX INFO','1/2'); lbl(1,' FIX','RAD/DIS FR'); dat(1,BX.repeat(5),W,'---/---',W); return L; }
  title(P); dat(3,'PAGE NOT AVAILABLE',W); return L;
}
function fmtT(min){const h=Math.floor(min/60),m=Math.round(min%60);return pad(h,2)+pad(m,2);}
FS.MCDU=MCDU;
})();
