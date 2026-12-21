/* Heading Zero: flight model, aircraft systems, autoflight. A320neo preview. */
(function(){
'use strict';
const KT=0.514444, FT=0.3048, DEG=Math.PI/180, G=9.80665, RE=6371000;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t;
const wrap360=h=>((h%360)+360)%360, wrap180=h=>{h=wrap360(h);return h>180?h-360:h;};
function approach(x,t,r){return x<t?Math.min(t,x+r):Math.max(t,x-r);}

function isa(h){
  let T,p; h=Math.max(-500,h);
  if(h<11000){T=288.15-0.0065*h;p=101325*Math.pow(T/288.15,5.25588);}
  else{T=216.65;p=22632*Math.exp(-(h-11000)/6341.62);}
  return {T,p,rho:p/(287.05*T),a:Math.sqrt(1.4*287.05*T)};
}
function dist(la1,lo1,la2,lo2){const a=Math.sin((la2-la1)*DEG/2)**2+Math.cos(la1*DEG)*Math.cos(la2*DEG)*Math.sin((lo2-lo1)*DEG/2)**2;return 2*RE*Math.asin(Math.min(1,Math.sqrt(a)));}
function brg(la1,lo1,la2,lo2){const y=Math.sin((lo2-lo1)*DEG)*Math.cos(la2*DEG),x=Math.cos(la1*DEG)*Math.sin(la2*DEG)-Math.sin(la1*DEG)*Math.cos(la2*DEG)*Math.cos((lo2-lo1)*DEG);return wrap360(Math.atan2(y,x)/DEG);}
function dest(la,lo,b,d){const r=d/RE,la1=la*DEG,lo1=lo*DEG,bb=b*DEG;const la2=Math.asin(Math.sin(la1)*Math.cos(r)+Math.cos(la1)*Math.sin(r)*Math.cos(bb));const lo2=lo1+Math.atan2(Math.sin(bb)*Math.sin(r)*Math.cos(la1),Math.cos(r)-Math.sin(la1)*Math.sin(la2));return [la2/DEG,((lo2/DEG+540)%360)-180];}
function enu(la0,lo0,la,lo){let dl=lo-lo0;if(dl>180)dl-=360;if(dl<-180)dl+=360;return {e:dl*DEG*RE*Math.cos(la0*DEG),n:(la-la0)*DEG*RE};}

/* ---------- Aircraft: A320neo (CFM LEAP-1A26). Public figures, simplified aero. ---------- */
const AC={
  id:'A320N',name:'A320neo',maker:'Airbus',engine:'CFM LEAP-1A26',
  S:122.6,span:35.8,len:37.57,oew:44300,mtow:79000,mlw:67400,mzfw:64300,fuelCap:19000,
  thrust:120640,nEng:2,vmo:350,mmo:0.82,ceiling:39800,cd0:0.0175,e:0.80,cla:5.6,cl0:0.20,clmax:1.30,
  gearH:3.5,eyeH:4.5,tailstrike:11.5,wheelbase:12.64,pax:174,
  // flap/slat positions: label, slat deg, flap deg, dCL0, dCLmax, dCD, VFE kt
  confs:[['0',0,0,0,0,0,999],['1',18,0,0.10,0.35,0.006,230],['1+F',18,10,0.35,0.70,0.014,215],['2',22,15,0.55,0.90,0.024,200],['3',22,20,0.75,1.10,0.036,185],['FULL',27,35,1.0,1.40,0.060,177]],
  leverToConf:[0,1,3,4,5]
};
AC.ar=AC.span*AC.span/AC.S; AC.deckZ=0;
// other flyable types: same systems, own size, mass, thrust and flap limits
const PROFILES={A320N:Object.assign({},AC),
  A21N:Object.assign({},AC,{id:'A21N',name:'A321neo',engine:'CFM LEAP-1A32',S:122.4,len:44.51,oew:50300,mtow:97000,mlw:79200,mzfw:75600,fuelCap:26000,
    thrust:143050,cd0:0.0182,clmax:1.36,tailstrike:9.7,wheelbase:16.91,pax:206,deckZ:-4.27,
    confs:[['0',0,0,0,0,0,999],['1',18,0,0.10,0.35,0.006,235],['1+F',18,10,0.38,0.74,0.015,225],['2',22,14,0.58,0.95,0.025,215],['3',22,21,0.78,1.15,0.037,195],['FULL',27,34,1.02,1.45,0.060,190]]}),
  // Airbus A330-300 (RR Trent 772B). Same flight deck family as the A320 (deck moved by deckY/deckZ)
  A333:Object.assign({},AC,{id:'A333',name:'A330-300',engine:'RR Trent 772B',S:361.6,span:60.3,len:63.69,oew:129400,mtow:242000,mlw:187000,mzfw:175000,fuelCap:109000,
    thrust:316000,vmo:330,mmo:0.86,ceiling:41450,cd0:0.0168,e:0.82,cla:5.5,cl0:0.22,clmax:1.36,gearH:5.4,eyeH:6.7,tailstrike:9.5,wheelbase:25.6,pax:300,deckZ:-6.613,deckY:0.808,
    confs:[['0',0,0,0,0,0,999],['1',20,0,0.12,0.35,0.006,240],['1+F',20,8,0.36,0.72,0.014,215],['2',23,14,0.56,0.92,0.024,196],['3',23,22,0.76,1.12,0.036,186],['FULL',23,32,1.0,1.40,0.058,180]]}),
  // Airbus A350-900 (RR Trent XWB-84). FlightGear A350XWB exterior and flight deck
  A359:Object.assign({},AC,{id:'A359',name:'A350-900',engine:'RR Trent XWB-84',S:442,span:64.75,len:66.8,oew:142400,mtow:283000,mlw:207000,mzfw:195700,fuelCap:130000,
    thrust:374000,vmo:340,mmo:0.89,ceiling:43100,cd0:0.0158,e:0.84,cla:5.6,cl0:0.22,clmax:1.38,gearH:5.4,eyeH:6.6,tailstrike:11,wheelbase:28.67,pax:315,deckZ:0,
    confs:[['0',0,0,0,0,0,999],['1',20,0,0.08,0.24,0.006,255],['1+F',20,8,0.24,0.50,0.014,220],['2',23,14,0.38,0.64,0.024,212],['3',23,22,0.52,0.78,0.036,195],['FULL',23,32,0.68,0.98,0.058,186]]}),
  // Boeing 777-300ER (GE90-115B). Seven flap detents UP, 1, 5, 15, 20, 25, 30
  B77W:Object.assign({},AC,{id:'B77W',name:'777-300ER',maker:'Boeing',engine:'GE90-115B',S:436.8,span:64.8,len:73.86,oew:167800,mtow:351500,mlw:251300,mzfw:237700,fuelCap:145500,
    thrust:513000,vmo:330,mmo:0.89,ceiling:43100,cd0:0.0165,e:0.82,cla:5.5,cl0:0.22,clmax:1.36,gearH:5.0,eyeH:8.2,tailstrike:8.5,wheelbase:31.22,pax:396,deckZ:0,
    confs:[['UP',0,0,0,0,0,999],['1',20,0,0.12,0.33,0.005,255],['5',20,5,0.32,0.62,0.012,235],['15',20,15,0.55,0.92,0.024,215],['20',27,20,0.72,1.10,0.034,195],['25',27,25,0.86,1.26,0.046,180],['30',27,30,0.98,1.40,0.058,170]],
    leverToConf:[0,1,2,3,4,5,6],abLever:[0,2,3,4,6]}),
  B789:Object.assign({},AC,{id:'B789',name:'787-9',maker:'Boeing',engine:'GEnx-1B74/75',S:360.5,span:60.12,len:62.81,oew:128850,mtow:254011,mlw:192777,mzfw:181437,fuelCap:101400,
    thrust:330000,vmo:360,mmo:0.90,ceiling:43100,cd0:0.0158,e:0.83,cla:5.6,cl0:0.22,clmax:1.38,gearH:4.2,eyeH:6.5,tailstrike:9.5,wheelbase:25.98,pax:296,deckZ:0,
    confs:[['UP',0,0,0,0,0,999],['1',20,0,0.12,0.33,0.005,250],['5',20,5,0.32,0.62,0.012,230],['15',20,15,0.55,0.92,0.024,200],['20',27,20,0.72,1.10,0.034,190],['25',27,25,0.86,1.26,0.046,175],['30',27,30,0.98,1.40,0.058,170]],
    leverToConf:[0,1,2,3,4,5,6],abLever:[0,2,3,4,6]}),
  // Boeing 737-800 (CFM56-7B26). Flap detents UP, 1, 2, 5, 10, 15, 25, 30, 40
  B738:Object.assign({},AC,{id:'B738',name:'737-800',maker:'Boeing',engine:'CFM56-7B26',S:124.6,span:35.79,len:39.47,oew:41413,mtow:79010,mlw:66361,mzfw:62732,fuelCap:20894,
    thrust:117000,vmo:340,mmo:0.82,ceiling:41000,cd0:0.0185,e:0.80,cla:5.4,cl0:0.22,clmax:1.36,gearH:3.0,eyeH:5.2,tailstrike:11,wheelbase:15.6,pax:189,deckZ:0,
    confs:[['UP',0,0,0,0,0,999],['1',18,1,0.10,0.30,0.004,250],['2',18,2,0.14,0.36,0.006,250],['5',18,5,0.24,0.52,0.010,250],['10',18,10,0.40,0.72,0.016,210],['15',18,15,0.52,0.88,0.022,200],['25',25,25,0.74,1.12,0.036,190],['30',25,30,0.86,1.26,0.046,175],['40',25,40,1.0,1.40,0.060,162]],
    leverToConf:[0,1,2,3,4,5,6,7,8],abLever:[0,3,5,6,7]}),
  // Boeing 747-8 Intercontinental (4 x GEnx-2B67; the sim flies two engine channels, so thrust is per pair). Flaps UP, 1, 5, 10, 20, 25, 30
  B748:Object.assign({},AC,{id:'B748',name:'747-8',maker:'Boeing',engine:'GEnx-2B67',S:554,span:68.4,len:76.3,oew:220128,mtow:447696,mlw:312072,mzfw:295289,fuelCap:191000,
    thrust:592000,vmo:365,mmo:0.90,ceiling:43100,cd0:0.0172,e:0.80,cla:5.5,cl0:0.22,clmax:1.36,gearH:5.6,eyeH:8.7,tailstrike:10,wheelbase:29.7,pax:410,deckZ:0,
    confs:[['UP',0,0,0,0,0,999],['1',20,1,0.12,0.33,0.005,280],['5',20,5,0.32,0.62,0.012,260],['10',20,10,0.46,0.80,0.018,240],['20',27,20,0.72,1.10,0.034,230],['25',27,25,0.86,1.26,0.046,205],['30',27,30,0.98,1.40,0.058,180]],
    leverToConf:[0,1,2,3,4,5,6],abLever:[0,2,4,5,6]}),
  // Airbus A380-800 (4 x RR Trent 970; the sim flies two engine channels, so thrust is per pair)
  A220:Object.assign({},AC,{id:'A220',name:'A220-300',engine:'PW1524G',S:112.3,span:35.1,len:38.7,oew:37081,mtow:70896,mlw:61008,mzfw:58740,fuelCap:17500,
    thrust:103600,vmo:330,mmo:0.82,ceiling:41000,cd0:0.0172,e:0.82,cla:5.6,cl0:0.20,clmax:1.30,gearH:2.9,eyeH:4.2,tailstrike:11.5,wheelbase:15.1,pax:140,deckZ:0,
    confs:[['0',0,0,0,0,0,999],['1',18,0,0.10,0.35,0.006,230],['2',18,10,0.35,0.70,0.014,210],['3',22,15,0.55,0.90,0.024,210],['4',22,20,0.75,1.10,0.036,180],['5',27,35,1.0,1.40,0.060,165]],leverToConf:[0,1,3,4,5]}),
  A388:Object.assign({},AC,{id:'A388',name:'A380-800',engine:'RR Trent 970',S:845,span:79.75,len:72.72,oew:277000,mtow:575000,mlw:394000,mzfw:369000,fuelCap:254000,
    thrust:620000,vmo:340,mmo:0.89,ceiling:43000,cd0:0.0175,e:0.82,cla:5.4,cl0:0.22,clmax:1.34,gearH:6.9,eyeH:7.8,tailstrike:11,wheelbase:31.88,pax:525,deckZ:0,
    confs:[['0',0,0,0,0,0,999],['1',16,0,0.12,0.20,0.006,263],['1+F',16,8,0.36,0.42,0.014,222],['2',20,17,0.56,0.55,0.024,220],['3',23,26,0.76,0.68,0.036,196],['FULL',23,33,1.0,0.85,0.058,182]]})};
for(const p of Object.values(PROFILES))p.ar=p.span*p.span/p.S;
// flap lever helpers: Airbus-style stage n (0 up .. 4 landing) -> this type's lever stop, last stop, stop name
function flapL(n){ return (AC.abLever||[0,1,2,3,4])[n]; }
function flapMax(){ return AC.leverToConf.length-1; }
function flapName(L,up){ L=Math.max(0,Math.min(flapMax(),Math.round(L||0))); if(L===0)return up||AC.maker==='Boeing'?'UP':'0'; return AC.confs[AC.leverToConf[L]][0]; }
function setAircraft(id){ const p=PROFILES[id]||PROFILES.A320N; Object.assign(AC,p); return AC; }

/* ---------- Airports ---------- */
function rwyEnds(ap){
  const out=[];
  for(const r of ap.rw){
    const L=dist(r.lea,r.leo,r.hea,r.heo); if(L<500)continue;
    const h1=brg(r.lea,r.leo,r.hea,r.heo), h2=brg(r.hea,r.heo,r.lea,r.leo);
    const e1=(r.lee!=null?r.lee:ap.elev)*FT, e2=(r.hee!=null?r.hee:ap.elev)*FT;
    const t1=dest(r.lea,r.leo,h1,r.led*FT), t2=dest(r.hea,r.heo,h2,r.hed*FT);
    out.push({id:r.le,lat:r.lea,lon:r.leo,thrLat:t1[0],thrLon:t1[1],disp:r.led*FT,hdg:h1,len:L,w:r.w,elev:ap.elev*FT,oLat:r.hea,oLon:r.heo,pair:r});
    out.push({id:r.he,lat:r.hea,lon:r.heo,thrLat:t2[0],thrLon:t2[1],disp:r.hed*FT,hdg:h2,len:L,w:r.w,elev:ap.elev*FT,oLat:r.lea,oLon:r.leo,pair:r});
  }
  return out;
}
const APT={}; for(const a of AIRPORTS){APT[a.icao]=a;a.ends=rwyEnds(a);}

/* ---------- State ---------- */
const S={}; FS.S=S;
function newState(){
  const s={
    lat:0,lon:0,alt:0,v:new THREE.Vector3(),q:new THREE.Quaternion(),p:0,qr:0,r:0,
    onGround:true,time:0,fuel:8000,payload:15000,
    ctl:{sx:0,sy:0,rud:0,thr:[0,0],flapLever:0,sb:0,sbArm:false,gear:1,brake:0,pbrk:true,abrk:0,thsTrim:0,tiller:0},
    flap:0,gearPos:1,spoiler:0,gndSplr:false,decel:false,abrkActive:false,
    eng:[0,1].map(()=>({master:false,state:'off',n1:0,n2:0,egt:20,ff:0,spool:0,t:0,rev:0,oil:0})),
    engMode:'NORM',apu:{master:false,start:false,n:0,avail:false,flap:0,bleed:false,gen:true},
    elec:{bat1:false,bat2:false,ext:false,extAvail:true,ac:false,dc:false,genOn:[true,true]},
    fuelPumps:[false,false,false,false,false,false],
    hyd:{g:0,b:0,y:0,ptu:true,elecPumpY:false},
    adirs:[0,0,0],align:[0,0,0],alignTime:90,
    lt:{beacon:false,strobe:0,nav:0,land:[0,0],nose:0,turnoff:false,logo:false,wing:false,dome:1,integ:0.7},
    signs:{belts:false,smoke:true,emerExit:1},
    packs:[true,true],antiIce:{wing:false,eng:[false,false]},probeHeat:false,crossbleed:1,
    brakeT:[60,60,60,60],
    fcu:{spd:250,spdMan:true,mach:false,hdg:0,hdgMan:false,alt:5000,altStep:1000,vs:0,ap1:false,ap2:false,athr:false,loc:false,appr:false,exped:false,
      efis:[{fd:true,ls:false,mode:'ARC',range:20,arpt:true,cstr:false,wpt:false,std:false,qnh:1013},{fd:true,ls:false,mode:'ARC',range:20,arpt:true,cstr:false,wpt:false,std:false,qnh:1013}]},
    fms:{from:null,to:null,depRwy:null,arrRwy:null,crzFL:null,ci:30,v1:null,vr:null,v2:null,flex:null,thrRed:1500,acc:1500,qnh:1013,vappMan:null,phase:'PREFLIGHT',route:[],leg:0,flapsTo:1},
    ap:{lat:'',vert:'',athr:'',latArm:'',vertArm:'',gammaCmd:0,bankCmd:0,thrCmd:0,fdP:0,fdR:0,lvrClb:false,aFloor:false,togaLk:false,spdTarget:250,flareT:0,gsDev:null,locDev:null,engaged:false,discT:0,retard:false},
    law:{gammaT:0,flare:false,theta50:0,flareT:0,lastStick:0},
    warn:{list:[],master:0,caution:0,crc:false,stall:false,callouts:{},gpws:'',silenced:false},
    events:[],landing:null,crashed:null,stopped:false,airborneOnce:false,maxAlt:0,
    wind:{dir:0,spd:0,gust:0,cur:new THREE.Vector3()},mode:'casual',timeAccel:1,
    last:{alt:0,vs:0,ias:0,ra:0},misc:{tdT:0,gLoad:1,maxG:1},
    simDerived:{}
  };
  Object.assign(S,s); return S;
}

/* ---------- Geometry helpers ---------- */
const _f=new THREE.Vector3(),_u=new THREE.Vector3(),_r=new THREE.Vector3(),_t=new THREE.Vector3(),_t2=new THREE.Vector3(),_qd=new THREE.Quaternion(),_e=new THREE.Euler();
function setAtt(h,p,b){_e.set(p*DEG,-h*DEG,-b*DEG,'YXZ');S.q.setFromEuler(_e);}
function axes(){_f.set(0,0,-1).applyQuaternion(S.q);_u.set(0,1,0).applyQuaternion(S.q);_r.set(1,0,0).applyQuaternion(S.q);}
function att(){axes();return {hdg:wrap360(Math.atan2(_f.x,-_f.z)/DEG),pitch:Math.asin(clamp(_f.y,-1,1))/DEG,bank:Math.atan2(-_r.y,_u.y)/DEG};}

/* ground elevation: flat at airports, blended between departure and arrival */
function groundElev(lat,lon){
  if(FS.terrain&&FS.terrain.ready)return FS.terrain.height(lat,lon);
  const d=S.fms.from,a=S.fms.to; if(!d)return 0;
  const e1=d.elev*FT,e2=a?a.elev*FT:e1;
  const d1=Math.max(0,dist(lat,lon,d.lat,d.lon)-9000),d2=a?Math.max(0,dist(lat,lon,a.lat,a.lon)-9000):1e9;
  if(d1<=0)return e1; if(d2<=0)return e2; return (e1*d2+e2*d1)/(d1+d2);
}
function runwayAt(lat,lon){
  const aps=[S.fms.from,S.fms.to]; let best=null;
  for(const ap of aps){ if(!ap)continue; if(dist(lat,lon,ap.lat,ap.lon)>8000)continue;
    for(const end of ap.ends){ const p=enu(end.lat,end.lon,lat,lon); const h=end.hdg*DEG;
      const al=p.e*Math.sin(h)+p.n*Math.cos(h), cr=p.e*Math.cos(h)-p.n*Math.sin(h);
      if(al>=-10&&al<=end.len+10&&Math.abs(cr)<=end.w/2+4) {best={end,along:al,cross:cr};return best;} } }
  return best;
}

/* ---------- Aero helpers ---------- */
function confAt(pos){const i=Math.floor(clamp(pos,0,5)),j=Math.min(5,i+1),t=pos-i,a=AC.confs[i],b=AC.confs[j];return {dcl0:lerp(a[3],b[3],t),dclmax:lerp(a[4],b[4],t),dcd:lerp(a[5],b[5],t),slat:lerp(a[1],b[1],t),flap:lerp(a[2],b[2],t)};}
function mass(){return (AC.oew+S.payload+S.fuel)*(S.mini?0.2:1);}
function vs1g(confIdx,m,alt){const c=AC.confs[confIdx];const rho=1.225;return Math.sqrt(2*m*G/(rho*AC.S*(AC.clmax+c[4])))/KT;}
function speeds(){
  const m=mass(),t=m/1000,alt=S.alt/FT; const ci=Math.round(S.flap);
  const V={};
  V.gd=2*t+85+Math.max(0,(alt-20000)/1000);
  V.S=1.23*vs1g(0,m); V.F=1.22*vs1g(3,m);
  V.vls=(S.onGround||S.fms.phase==='TAKEOFF'?1.13:1.23)*vs1g(Math.round(S.flap),m);
  if(Math.round(S.flap)===0)V.vls=Math.max(V.vls,1.28*vs1g(0,m));
  V.vapp=1.23*vs1g(AC.confs.length-1,m)+5; V.vaprot=1.07*vs1g(ci,m); V.vamax=1.0*vs1g(ci,m);
  const vfe=AC.confs[ci][6]; const ias=S.d?S.d.ias:0;
  const mmoIas=S.d?AC.mmo*S.d.a/KT*Math.sqrt(S.d.rho/1.225):999;
  V.vmax=Math.min(AC.vmo,mmoIas,vfe,S.gearPos>0.05?280:999);
  V.vfeNext=ci<AC.confs.length-1?AC.confs[AC.leverToConf[Math.min(flapMax(),S.ctl.flapLever+1)]][6]:null;
  return V;
}

/* ---------- Thrust lever mapping (Airbus detents) ---------- */
const DET={IDLE:0,CL:0.6,FLX:0.8,TOGA:1};
function leverTf(x){ if(x<=0)return 0; if(x<=0.6)return x/0.6*0.86; if(x<=0.8)return 0.86+(x-0.6)/0.2*0.06; return 0.92+(x-0.8)/0.2*0.08;}
function leverName(x){ if(x<-0.05)return x<-0.9?'MAX REV':'REV'; if(x<0.02)return 'IDLE'; if(Math.abs(x-0.6)<0.02)return 'CL'; if(Math.abs(x-0.8)<0.02)return 'FLX/MCT'; if(x>0.98)return 'TOGA'; return x<0.6?'MAN':'MAN';}

/* ---------- Systems ---------- */
function systems(dt,d){
  const e=S.elec, apu=S.apu;
  e.dc=e.bat1||e.bat2||e.ac;
  // APU
  if(apu.master&&e.dc){apu.flap=Math.min(1,apu.flap+dt/4);}else{apu.flap=Math.max(0,apu.flap-dt/4);apu.start=false;}
  if(apu.master&&apu.start&&apu.flap>=1&&!apu.avail){apu.n=Math.min(100,apu.n+dt*100/28);if(apu.n>=95){apu.avail=true;apu.start=false;}}
  if(!apu.master){apu.n=Math.max(0,apu.n-dt*100/40);apu.avail=false;}
  if(apu.avail)apu.n=approach(apu.n,100,dt*5);
  if(apu.n>1)S.fuel-=dt*130/3600;
  const engGen=S.eng.some((g,i)=>g.n2>55&&e.genOn[i]);
  const extOK=e.ext&&e.extAvail&&S.onGround&&d.gs<1;
  e.ac=engGen||(apu.avail&&apu.gen)||extOK;
  e.dc=e.bat1||e.bat2||e.ac;
  // ADIRS alignment
  for(let i=0;i<3;i++){ if(S.adirs[i]>0&&e.dc){ if(S.align[i]<S.alignTime)S.align[i]+= (S.onGround&&d.gs<2)?dt:0; } else S.align[i]=0; }
  // bleed available for engine start
  const bleed=(apu.avail&&apu.bleed)||S.eng.some(g=>g.state==='run');
  // engines
  const athrInfo=S.ap;
  for(let i=0;i<2;i++){
    const g=S.eng[i]; const lever=S.ctl.thr[i];
    if(g.master&&S.fuelPumps.some(x=>x)&&e.dc){
      if(g.state==='off'&&S.engMode==='IGN'&&bleed){g.state='start';g.t=0;}
    } else if(!g.master){ if(g.state!=='off')g.state='off'; }
    if(!S.fuelPumps.some(x=>x)&&g.state==='run'&&S.mode==='study'){ /* gravity feed keeps it running */ }
    if(g.state==='start'){
      g.t+=dt; const t=g.t;
      g.n2=t<14?t/14*22:Math.min(60,22+(t-14)/20*38);
      g.egt=t<14?Math.max(g.egt-dt*5,20):Math.min(lerp(20,680,(t-14)/10),g.egt+dt*60);
      if(t>24)g.egt=approach(g.egt,520,dt*15);
      g.n1=g.n2>22?(g.n2-22)/38*20:g.n2*0.1; g.ff=t>14?260:0; g.spool=0;
      if(g.n2>=59.5){g.state='run';S.events.push('engstart'+i);}
    } else if(g.state==='run'){
      let tf=leverTf(Math.max(0,lever));
      if(S.ap.athrActive)tf=Math.min(S.ap.thrCmd,leverTf(Math.max(0,lever)));
      if(S.ap.aFloor||S.ap.togaLk)tf=1;
      if(S.fms.flex&&Math.abs(lever-DET.FLX)<0.03&&S.onGround)tf=0.92*(1-clamp((S.fms.flex-30)*0.006,0,0.25));
      let rev=0; if(lever<-0.02&&S.onGround){rev=1;tf=clamp(-lever,0,1)*0.75;}
      g.rev=approach(g.rev,rev,dt/2);
      const up=g.spool<0.15?0.10:0.30; g.spool=g.spool<tf?Math.min(tf,g.spool+up*dt):Math.max(tf,g.spool-0.35*dt);
      const idleN1=S.onGround?19.5:(S.flap>=1||S.alt-S.d.gElev<3000?24:21);
      g.n1=approach(g.n1,idleN1+(98.5-idleN1)*Math.pow(g.spool,0.72),dt*30);
      g.n2=approach(g.n2,60+38*Math.sqrt(g.spool),dt*20);
      g.egt=approach(g.egt,480+430*Math.pow(g.spool,1.15)+(d.oat-15)*1.5,dt*25);
      g.oil=approach(g.oil,30+60*g.spool,dt*10);
    } else {
      g.n1=Math.max(0,g.n1-dt*(g.n1>10?3:1)); g.n2=Math.max(0,g.n2-dt*2.5); g.egt=approach(g.egt,d.oat,dt*6); g.ff=0; g.spool=0; g.rev=approach(g.rev,0,dt);g.oil=approach(g.oil,0,dt*5);
    }
  }
  // hydraulics: green from eng1, yellow from eng2 (+PTU), blue electric
  const h=S.hyd; const e1=S.eng[0].state==='run',e2=S.eng[1].state==='run';
  h.g=approach(h.g,e1?3000:(h.ptu&&e2?3000:0),dt*1500); h.y=approach(h.y,e2?3000:(h.ptu&&e1?3000:(h.elecPumpY&&e.ac?3000:0)),dt*1500); h.b=approach(h.b,(e1||e2)&&e.ac?3000:0,dt*1500);
  // flaps / slats need hydraulics
  const tgtIdx=confTarget(d);
  if(h.g>1500||h.y>1500) S.flap=approach(S.flap,tgtIdx,dt*0.11);
  // gear
  const gTarget=S.ctl.gear; if(!(S.onGround&&gTarget===0)&&h.g>1500)S.gearPos=approach(S.gearPos,gTarget,dt/9);
  // spoilers / speedbrake
  let sbEff=S.ctl.sb; if(S.flap>=AC.confs.length-1.4||S.ap.aFloor)sbEff=0;
  if(S.gndSplr)sbEff=1;
  S.spoiler=approach(S.spoiler,(h.g>1500||h.b>1500||h.y>1500)?sbEff:S.spoiler,dt*1.5);
  if(S.train&&FS.train)FS.train.sys(dt,d);
  // brake temps
  for(let i=0;i<4;i++)S.brakeT[i]=approach(S.brakeT[i],d.oat+10,dt*0.25);
}
function confTarget(d){
  const L=S.ctl.flapLever;
  if(L===1&&AC.maker!=='Boeing'){ const ias=d.ias; if(S.onGround)return 2; if(S.flap>1.5&&ias<210)return 2; if(Math.round(S.flap)===2&&ias>=210)return 1; return S.flap>1.5&&ias<210?2:1; }
  return AC.leverToConf[L];
}

/* ---------- Autoflight ---------- */
function managedSpeed(d,V){
  const ph=S.fms.phase; const altFt=S.alt/FT; const ci=Math.round(S.flap);
  if(ph==='TAKEOFF'||ph==='GO AROUND'){ if(S.ap.vert==='SRS')return Math.max((S.fms.v2||V.vls+10)+10,0); }
  if(ph==='APPROACH'){ if(ci===0)return V.gd; if(ci<=2&&S.ctl.flapLever===flapL(1))return V.S; if(ci<=3&&S.ctl.flapLever===flapL(2))return V.F; return S.fms.vappMan||V.vapp; }
  if(altFt<10000-200&&(ph==='CLIMB'||ph==='DESCENT'||ph==='TAKEOFF'))return Math.max(250,V.gd);
  const casM=0.78*d.a/KT*Math.sqrt(d.rho/1.225);
  return Math.max(V.gd,Math.min(ph==='CRUISE'?casM:Math.min(290,casM),V.vmax-5));
}
function apEngaged(){return S.fcu.ap1||S.fcu.ap2;}
function apDisconnect(reason){ if(apEngaged()){S.fcu.ap1=S.fcu.ap2=false;S.events.push('apdisc');S.ap.discT=S.time;} }
function athrDisconnect(){ if(S.fcu.athr){S.fcu.athr=false;S.events.push('athrdisc');} }

function routeBuild(){
  const f=S.fms; f.route=[];
  if(!f.from||!f.to)return;
  const dr=f.depRwy, ar=f.arrRwy;
  if(dr){ const p=dest(dr.thrLat,dr.thrLon,dr.hdg,dr.len+5*1852); f.route.push({id:dr.id==='?'?'DEP':'D'+String(Math.round(dr.hdg/10)).padStart(2,'0')+'0',lat:p[0],lon:p[1],kind:'dep'}); }
  if(ar){ const back=wrap360(ar.hdg+180); const p=dest(ar.thrLat,ar.thrLon,back,10*1852); const p2=dest(ar.thrLat,ar.thrLon,back,22*1852);
    if(dist(f.from.lat,f.from.lon,f.to.lat,f.to.lon)>60000)f.route.push({id:'IF'+ar.id,lat:p2[0],lon:p2[1],kind:'if',alt:4000});
    f.route.push({id:'FF'+ar.id,lat:p[0],lon:p[1],kind:'faf',alt:3000+f.to.elev});
    f.route.push({id:f.to.icao+ar.id,lat:ar.thrLat,lon:ar.thrLon,kind:'rwy'}); }
  f.leg=0;
}
function ilsGeom(){
  const ar=S.fms.arrRwy; if(!ar)return null;
  const p=enu(ar.thrLat,ar.thrLon,S.lat,S.lon); const h=ar.hdg*DEG;
  const along=p.e*Math.sin(h)+p.n*Math.cos(h); // positive past threshold
  const cross=p.e*Math.cos(h)-p.n*Math.sin(h); // positive right of centreline
  const dGpi=-(along-300); // distance before glide path origin
  const hAbove=S.alt-ar.elev; const hGs=Math.max(0,dGpi)*Math.tan(3*DEG)+0;
  const locDots=clamp(-Math.atan2(cross,Math.max(50,-along+ar.len+300))/DEG/0.8,-3,3); // ~0.8 deg per dot (approx)
  const gsDots=dGpi>0?clamp(-(Math.atan2(hAbove,dGpi)/DEG-3)/0.35,-3,3):0;
  return {along,cross,dGpi,hAbove,hGs,locDots,gsDots,dist:-along,inRange:-along<25*1852&&-along>-ar.len&&Math.abs(cross)<12000};
}

function autoflight(dt,d,V){
  const ap=S.ap,f=S.fcu,fms=S.fms; const A=d.att; const altFt=S.alt/FT, ra=d.ra/FT;
  const engaged=apEngaged();
  // --- phase logic
  if(fms.phase==='PREFLIGHT'&&S.onGround&&S.ctl.thr.some(x=>x>=0.78)&&d.gs>3)fms.phase='TAKEOFF';
  if(fms.phase==='TAKEOFF'&&!S.onGround&&(altFt-fms.from.elev)>fms.acc)fms.phase='CLIMB';
  if(fms.phase==='CLIMB'&&fms.crzFL&&altFt>fms.crzFL*100-60)fms.phase='CRUISE';
  const ils=ilsGeom(); d.ils=ils;
  { const togo=fms.to?dist(S.lat,S.lon,fms.to.lat,fms.to.lon)/1852:0; d.togo=togo; d.tdDist=(fms.phase==='CRUISE'||fms.phase==='CLIMB')?togo-((altFt-fms.to.elev)/1000*3+12):null; }
  if((fms.phase==='CRUISE'||fms.phase==='CLIMB')&&f.alt<altFt-1000&&ils&&ils.dist<220*1852)fms.phase='DESCENT';
  if((fms.phase==='DESCENT'||fms.phase==='CRUISE'||fms.phase==='CLIMB')&&ils&&ils.dist<18*1852&&altFt-fms.to.elev<8000)fms.phase='APPROACH';
  // go-around: only when the levers are moved into TOGA (not every frame they stay there after the go-around)
  const toga=S.ctl.thr.some(x=>x>0.98), togaNew=toga&&!S.last.toga; S.last.toga=toga;
  if(!S.onGround&&togaNew&&(fms.phase==='APPROACH'||fms.phase==='DESCENT')&&S.flap>=1){fms.phase='GO AROUND';ap.vert='SRS';ap.lat='GA TRK';ap.trk=d.trk;S.events.push('goaround');if(S.train){f.appr=false;f.loc=false;}}
  if(fms.phase==='GO AROUND'&&altFt-(fms.to?fms.to.elev:0)>fms.acc&&ap.vert==='SRS'){ap.vert='OP CLB';fms.phase='APPROACH';}
  // --- speed target
  ap.spdTarget=f.spdMan?managedSpeed(d,V):f.spd;
  if(f.spdMan&&ap.spdTarget!=null&&!f.mach)f.spdDisp=Math.round(ap.spdTarget);
  // --- touchdown transitions first
  if(S.onGround&&S.airborneOnce&&(ap.vert==='FLARE'||ap.vert==='G/S'||ap.lat==='LOC')){ap.vert='ROLL OUT';ap.lat='ROLL OUT';}
  // --- lateral modes
  if(S.onGround&&fms.phase!=='DONE'&&!S.airborneOnce){ if(ap.vert!=='ROLL OUT'){ap.lat=fms.depRwy?'RWY':'';ap.trk=fms.depRwy?fms.depRwy.hdg:A.hdg;} }
  if(ap.lat==='RWY'&&ra>30){ ap.lat=f.hdgMan?'HDG':(fms.route.length?'NAV':'RWY TRK'); if(ap.lat==='RWY TRK')ap.trk=d.trk; }
  if(ap.lat==='GA TRK'&&f.hdgMan)ap.lat='HDG';
  if((f.loc||f.appr)&&ils&&ils.inRange&&ap.lat!=='LOC'&&ap.lat!=='LOC*'&&!S.onGround){ if(Math.abs(ils.cross)<Math.max(300,Math.abs(ils.dist)*Math.tan(2*DEG))&&Math.abs(wrap180(d.trk-fms.arrRwy.hdg))<90){ap.lat='LOC*';ap.latArm='';S.events.push('loccap');} }
  if(ap.lat==='LOC*'&&Math.abs(ils.cross)<40)ap.lat='LOC';
  ap.latArm=(f.loc||f.appr)&&ap.lat!=='LOC'&&ap.lat!=='LOC*'&&ap.lat!=='ROLL OUT'?'LOC':'';
  // lateral command -> desired track
  let desTrk=null;
  switch(ap.lat){
    case 'RWY':case 'RWY TRK':case 'GA TRK': desTrk=ap.trk; break;
    case 'HDG': desTrk=f.hdg+(d.trk-A.hdg); break;
    case 'NAV': { const wp=fms.route[fms.leg]; if(wp){ const dd=dist(S.lat,S.lon,wp.lat,wp.lon); const b=brg(S.lat,S.lon,wp.lat,wp.lon); desTrk=b;
        if(dd<1.2*1852||(dd<6*1852&&Math.abs(wrap180(b-d.trk))>100)){ if(fms.leg<fms.route.length-1)fms.leg++; else {ap.lat='HDG';f.hdg=Math.round(A.hdg);} }
        if(wp.kind==='rwy'&&fms.arrRwy)desTrk=fms.arrRwy.hdg+clamp(-ils.cross*0.01,-30,30); }
      else desTrk=A.hdg; break; }
    case 'LOC*': case 'LOC': { const rh=fms.arrRwy.hdg; const xr=ap.lastCross!=null?(ils.cross-ap.lastCross)/dt:0; desTrk=rh+clamp(-ils.cross*0.012-xr*0.25,-30,30); break; }
  }
  ap.lastCross=ils?ils.cross:null;
  if(desTrk!=null){ const err=wrap180(desTrk-d.trk); ap.bankCmd=clamp(err*(ap.lat==='HDG'?1.6:2.2),-(ap.lat==='LOC'?15:25),(ap.lat==='LOC'?15:25)); if(ra<100&&!S.onGround)ap.bankCmd=clamp(ap.bankCmd,-5,5); } else ap.bankCmd=0;
  if(S.onGround)ap.bankCmd=0;
  // --- vertical modes
  const altSel=f.alt;
  if(S.onGround&&!S.airborneOnce&&ap.vert!=='ROLL OUT'){ ap.vert=fms.v2?'SRS':''; }
  if(S.onGround&&S.airborneOnce&&ap.vert!=='ROLL OUT'){ ap.vert=''; if(ap.lat!=='ROLL OUT')ap.lat=''; }
  if(ap.vert==='SRS'&&fms.phase==='CLIMB')ap.vert=altSel>altFt+50?'CLB':'ALT';
  if(ap.vert==='CLB'||ap.vert==='OP CLB'){ if(altSel<altFt-50)ap.vert='OP DES'; }
  if(ap.vert==='DES'||ap.vert==='OP DES'){ if(altSel>altFt+50)ap.vert='OP CLB'; }
  const errAlt=altSel-altFt;
  if(['CLB','OP CLB','DES','OP DES','V/S','SRS'].includes(ap.vert)&&!(ap.vert==='SRS'&&fms.phase!=='CLIMB')){
    if(Math.abs(errAlt)<Math.max(150,Math.abs(d.vs)/4)&&(Math.sign(errAlt)===Math.sign(d.vs)||Math.abs(errAlt)<60)){ap.vert='ALT*';ap.capVs=d.vs;S.events.push('altcap');}
  }
  if(ap.vert==='ALT*'&&Math.abs(errAlt)<25)ap.vert='ALT';
  if(ap.vert==='ALT'&&Math.abs(errAlt)>250&&!ap.altFrozen){ /* new altitude selected: wait for pull/push */ }
  // glideslope
  ap.vertArm='';
  if(f.appr&&ils&&ils.inRange&&ap.vert!=='G/S'&&ap.vert!=='G/S*'&&ap.vert!=='FLARE'&&ap.vert!=='ROLL OUT'){ ap.vertArm='G/S'; if((ap.lat==='LOC'||ap.lat==='LOC*')&&ils.gsDots>-0.4&&ils.gsDots<1.5&&ils.dGpi>0){ if(ils.gsDots>-0.2){ap.vert='G/S*';S.events.push('gscap');} } }
  if(ap.vert==='G/S*'&&Math.abs(ils.gsDots)<0.15)ap.vert='G/S';
  if((ap.vert==='G/S'||ap.vert==='G/S*')&&ra<40&&ra>0&&engaged){ap.vert='FLARE';ap.lat='LOC';ap.flareT=0;}
  if(S.onGround&&(ap.vert==='FLARE'||(ap.lat==='LOC'&&d.gs>40))){ap.vert='ROLL OUT';ap.lat='ROLL OUT';}
  // vertical command
  const tas=Math.max(15,d.tas*KT);
  let gc=d.gamma, athrMode='SPEED';
  const speedOnElev=(tgt,lo,hi)=>{ const e=(d.ias-tgt)*KT; const g0=ap.gammaEq; return clamp(g0+0.0045*(d.ias-tgt)+0.06*d.accel/G*0, lo*DEG,hi*DEG); };
  switch(ap.vert){
    case 'SRS': { const tgt=Math.max((fms.v2||V.vls)+10,Math.min(d.ias,(fms.v2||V.vls)+15)); gc=S.onGround?d.gamma:clamp(speedOnElev(fms.phase==='GO AROUND'?Math.max(d.ias,V.vls+10):tgt,0,18),0,18*DEG); athrMode='THR CLB'; break; }
    case 'CLB': case 'OP CLB': gc=speedOnElev(ap.spdTarget,0,f.exped?20:15); athrMode='THR CLB'; break;
    case 'DES': case 'OP DES': gc=speedOnElev(ap.spdTarget,-10,0); athrMode='THR IDLE'; break;
    case 'V/S': gc=Math.asin(clamp(f.vs*FT/60/tas,-0.4,0.4)); athrMode='SPEED'; break;
    case 'ALT*': { const vsc=Math.sign(errAlt)*Math.max(Math.min(Math.abs(errAlt)*2.2,Math.max(800,Math.abs(ap.capVs||0))),Math.abs(errAlt)>60?300:0); gc=Math.asin(clamp(vsc*FT/60/tas,-0.4,0.4)); break; }
    case 'ALT': gc=Math.asin(clamp(errAlt*1.2*FT/60/tas,-0.1,0.1)); break;
    case 'G/S*': case 'G/S': { const vsTgt=-d.gs*KT*Math.tan(3*DEG); const err=ils.hAbove-ils.hGs; gc=Math.asin(clamp((vsTgt-err*0.12)/tas,-0.25,0.1)); break; }
    case 'FLARE': { ap.flareT+=dt; const vsc=-Math.max(90,Math.min(700,ra*14+40)); gc=Math.asin(vsc*FT/60/tas); if(ra<12&&!ap.retard){ap.retard=true;} break; }
    case 'ROLL OUT': gc=0; athrMode=null; break;
    default: gc=d.gamma; athrMode=S.onGround?null:'SPEED';
  }
  ap.gammaCmd=gc;
  // FD bars: difference in pitch and bank
  ap.fdP=clamp((gc-d.gamma)/DEG,-10,10); ap.fdR=clamp(ap.bankCmd-A.bank,-30,30);
  // --- A/THR
  const lv=Math.max(S.ctl.thr[0],S.ctl.thr[1]);
  if(f.athr&&(!S.onGround||S.airborneOnce)&&lv<=DET.CL+0.02&&lv>0.01){ ap.athrActive=true; } else ap.athrActive=false;
  if(f.athr&&S.onGround&&S.airborneOnce&&lv<=0.01){ athrDisconnect(); }
  if(S.onGround&&S.airborneOnce)athrMode='THR IDLE';
  if(ap.vert==='FLARE'&&ap.retard){athrMode='THR IDLE';}
  if(ap.athrActive){
    if(athrMode==='THR CLB'){ap.thrCmd=0.86;}
    else if(athrMode==='THR IDLE'){ap.thrCmd=0;}
    else { const err=ap.spdTarget-d.ias; ap.thrI=clamp((ap.thrI||0.4)+err*0.004*dt- d.accel*0.0*dt,0,0.86); ap.thrCmd=clamp(ap.thrI+err*0.02-d.accelKt*0.06,0,0.86); }
    if(athrMode==='THR CLB'||athrMode==='THR IDLE')ap.thrI=ap.thrCmd;
  } else ap.thrI=leverTf(Math.max(0,S.ctl.thr[0]))*0.9;
  // A/THR mode text
  let at='';
  if(ap.aFloor)at='A.FLOOR'; else if(ap.togaLk)at='TOGA LK';
  else if(lv>0.98)at='MAN TOGA'; else if(Math.abs(lv-DET.FLX)<0.03)at=S.onGround||fms.phase==='TAKEOFF'?(fms.flex?'MAN FLX '+fms.flex:'MAN MCT'):'MAN MCT';
  else if(ap.athrActive)at=(athrMode==='THR CLB'?'THR CLB':athrMode==='THR IDLE'?'THR IDLE':(f.mach||ap.spdTarget>0&&altFt>26000?'MACH':'SPEED'));
  else if(f.athr&&lv>DET.CL+0.02)at='THR LVR';
  ap.athr=at;
  ap.lvrClb=f.athr&&!S.onGround&&(fms.phase==='CLIMB'||fms.phase==='TAKEOFF')&&(altFt-fms.from.elev)>fms.thrRed&&lv>DET.CL+0.05;
  if(lv>0.7&&S.onGround&&fms.v2&&f.efis[0].fd&&!f.athr){f.athr=true;}
  // AP limits
  if(engaged&&S.onGround&&d.gs<30&&ap.vert==='ROLL OUT')apDisconnect('taxi');
  if(engaged&&(Math.abs(S.ctl.sx)>0.5||Math.abs(S.ctl.sy)>0.5)&&!S.onGround){apDisconnect('override');}
}

/* ---------- Flight control law (Airbus normal law, simplified) ---------- */
function controlLaw(dt,d,V){
  const L=S.law, A=d.att, ctl=S.ctl, ap=S.ap; const engaged=apEngaged()&&!S.onGround;
  const ra=d.ra/FT;
  let pCmd=0,qCmd=0,rCmd=0;
  const effQ=clamp(d.qbar/2600,0.08,1);
  // ---- roll
  if(S.onGround){ pCmd=clamp(-A.bank*1.5,-10,10); }
  else if(engaged){ pCmd=clamp((ap.bankCmd-A.bank)*0.6,-5,5); }
  else { const sx=ctl.sx; if(Math.abs(sx)>0.03){pCmd=sx*15;} else { if(Math.abs(A.bank)>33)pCmd=-Math.sign(A.bank)*5*Math.min(1,(Math.abs(A.bank)-33)/5); } if(A.bank>67&&pCmd>0)pCmd=0; if(A.bank<-67&&pCmd<0)pCmd=0; }
  // ---- pitch
  const alphaS=(AC.clmax+d.conf.dclmax-(AC.cl0+d.conf.dcl0))/AC.cla/DEG; const aProt=alphaS-2.5, aMax=alphaS-0.8; d.alphaProt=aProt;d.alphaMax=aMax;
  const turnFF=(d.tas>30&&Math.abs(A.bank)<70)?G/d.tas*Math.sin(A.bank*DEG)*Math.tan(Math.min(33,Math.abs(A.bank))*DEG)/DEG:0;
  if(S.onGround){
    L.flare=false; L.gammaT=d.gamma;
    qCmd=ctl.sy*6*clamp((d.ias-0.75*(S.fms.vr||130))/((S.fms.vr||130)*0.25),0,1);
    if(A.pitch<0.05&&qCmd<0)qCmd=0;
    if(ctl.sy<=0.05&&A.pitch>0.2)qCmd=-Math.min(3,A.pitch*1.2)*(d.ias<70?1:0.4);
  } else if(engaged){
    L.gammaT=approach(L.gammaT,ap.gammaCmd,dt*2*DEG); L.flare=false;
    const gMaxA=d.gamma+(aProt-1-d.alpha)*DEG; if(L.gammaT>gMaxA)L.gammaT=gMaxA;
    if(d.alpha>aProt){ apDisconnect('alpha'); }
    qCmd=(L.gammaT-d.gamma)/DEG*1.4+turnFF;
  } else {
    // flare mode (manual): below 50 ft, attitude memorised then gently lowered
    if(!L.flare&&ra<50&&d.vs<0&&S.gearPos>0.9){L.flare=true;L.theta50=A.pitch;L.flareT=0;}
    if(L.flare&&ra>70)L.flare=false;
    if(L.flare){ L.flareT+=dt; const thetaRef=L.theta50-Math.min(2,Math.max(0,(L.flareT-1))*2/8); const thetaCmd=thetaRef+ctl.sy*(ctl.sy>0?12:8); qCmd=clamp((thetaCmd-A.pitch)*1.2,-4,5); L.gammaT=d.gamma; }
    else {
      const sy=ctl.sy;
      if(Math.abs(sy)>0.03){ L.gammaT+=sy*(sy>0?5:4)*DEG*dt; }
      // bank compensation beyond 33 removed: pilot must pull
      if(Math.abs(A.bank)>33&&Math.abs(sy)<0.03)L.gammaT-=0.5*DEG*dt;
      // protections
      const aLim=(sy>0.9)?aMax:aProt;
      const gMaxAlpha=d.gamma+(aLim-d.alpha)*DEG; if(L.gammaT>gMaxAlpha)L.gammaT=gMaxAlpha;
      const gMaxPitch=d.gamma+(30-A.pitch)*DEG, gMinPitch=d.gamma+(-15-A.pitch)*DEG; L.gammaT=clamp(L.gammaT,gMinPitch,gMaxPitch);
      if(d.ias>AC.vmo+6&&!S.d.mmoExc)L.gammaT=Math.max(L.gammaT,d.gamma+1*DEG);
      L.gammaT=clamp(L.gammaT,d.gamma-8*DEG,d.gamma+8*DEG);
      qCmd=(L.gammaT-d.gamma)/DEG*1.4+turnFF;
    }
  }
  // alpha floor
  if(!S.onGround&&d.alpha>aProt+1.5&&d.ias<200&&S.fms.phase!=='DONE'&&!ap.aFloor&&S.eng.some(g=>g.state==='run')){ap.aFloor=true;S.events.push('afloor');}
  if(ap.aFloor&&d.alpha<aProt-1){ap.aFloor=false;ap.togaLk=true;}
  if(ap.togaLk&&(!S.fcu.athr||S.ctl.thr.every(x=>x<0.02)))ap.togaLk=false;
  if(ap.togaLk&&S.fcu.athr===false)ap.togaLk=false;
  qCmd=clamp(qCmd,-5,6)*effQ;
  // ---- yaw / sideslip
  if(S.onGround){
    const gs=d.gs; const steerMax=gs<20?55:lerp(55,6,clamp((gs-20)/40,0,1));
    const steer=(ctl.rud)*steerMax*DEG; rCmd=(d.gsMs*Math.tan(steer)/AC.wheelbase)/DEG;
    if(ap.lat==='ROLL OUT'&&d.ils){ rCmd+=clamp(-d.ils.cross*0.15- (d.trk-S.fms.arrRwy.hdg)*0.0,-3,3); const he=wrap180(S.fms.arrRwy.hdg-A.hdg); rCmd+=he*0.5; }
  } else {
    rCmd=d.beta*1.8+ctl.rud*4;
    // engine out: the live engine swings the nose towards the dead one. Autopilot (and the 777/787 thrust
    // asymmetry compensation) trims it out; hand flying needs some rudder (Q / E)
    const tm=AC.thrust*(S.mini?0.2:1); const asym=tm>0?((S.eng[1].thrustN||0)-(S.eng[0].thrustN||0))/tm:0;
    const comp=engaged||AC.id==='B77W'||AC.id==='B789'?1:S.mode==='study'?0:0.6; rCmd-=asym*3*(1-comp);
  }
  // first-order rate response
  S.p=approach(S.p,pCmd,dt*30); S.qr=approach(S.qr,qCmd,dt*(S.onGround?6:12)); S.r=approach(S.r,rCmd,dt*20);
}

/* ---------- Main step ---------- */
const WIND=new THREE.Vector3();
function step(dt){
  if(S.crashed||S.paused)return;
  S.time+=dt;
  const d=S.d||(S.d={}); const A=att(); d.att=A;
  const atm=isa(S.alt); d.rho=atm.rho;d.a=atm.a;d.oat=atm.T-273.15;
  d.gElev=groundElev(S.lat,S.lon);
  const agl=S.alt-d.gElev; d.ra=Math.max(0,agl-AC.gearH);
  // wind (log profile near ground, stronger aloft), gusts in study mode
  const w=S.wind; const prof=clamp(Math.log(Math.max(agl,0.5)/0.05)/Math.log(10/0.05),0,1)*(1+Math.min(S.alt,10000)/10000*1.2);
  const gust=w.gust?(Math.sin(S.time*0.7)+Math.sin(S.time*1.9+1)*0.6+Math.sin(S.time*3.1+2)*0.3)*w.gust*0.5:0;
  const ws=(w.spd+gust)*KT*prof; WIND.set(-Math.sin(w.dir*DEG)*ws,0,Math.cos(w.dir*DEG)*ws); w.cur.copy(WIND);
  axes();
  const air=_t.copy(S.v).sub(WIND); const V=Math.max(0.01,air.length());
  d.tas=V/KT; d.ias=d.tas*Math.sqrt(atm.rho/1.225); d.mach=V/atm.a; d.qbar=0.5*atm.rho*V*V;
  const vf=air.dot(_f), vu=air.dot(_u), vr=air.dot(_r);
  d.alpha=V>5?Math.atan2(-vu,vf)/DEG:0; d.beta=V>5?Math.atan2(vr,vf)/DEG:0;
  d.gs=Math.hypot(S.v.x,S.v.z)/KT; d.gsMs=d.gs*KT; d.vs=S.v.y/FT*60; d.gamma=Math.atan2(S.v.y,Math.max(0.1,Math.hypot(S.v.x,S.v.z)));
  d.trk=d.gs>2?wrap360(Math.atan2(S.v.x,-S.v.z)/DEG):A.hdg;
  d.mmoExc=d.mach>AC.mmo+0.01;
  const conf=confAt(S.flap); d.conf=conf;
  const Vs=speeds(); d.V=Vs;
  systems(dt,d);
  autoflight(dt,d,Vs);
  controlLaw(dt,d,Vs);
  // ---- aero forces
  const m=mass(); const a=d.alpha*DEG;
  const cl0=AC.cl0+conf.dcl0, clmax=AC.clmax+conf.dclmax; const aS=(clmax-cl0)/AC.cla;
  let CL=cl0+AC.cla*a; let stalled=false;
  if(a>aS){CL=Math.max(clmax*0.62,clmax-2.2*(a-aS));stalled=true;} if(a<-0.2)CL=cl0+AC.cla*-0.2;
  CL*=(1-0.3*S.spoiler);
  const ge=d.ra<AC.span?1+0.25*(1-d.ra/AC.span)**2:1; // ground effect reduces induced drag
  let CD=AC.cd0+conf.dcd+0.018*S.gearPos+0.04*S.spoiler+CL*CL/(Math.PI*AC.e*AC.ar)/ge+(stalled?0.8*(a-aS):0);
  const mcr=AC.mmo-0.06; if(d.mach>mcr)CD+=20*(d.mach-mcr)**4;
  d.stalled=stalled;
  const q=d.qbar, Sw=AC.S;
  const vhat=_t2.copy(air).divideScalar(V);
  const F=new THREE.Vector3();
  if(V>3){ const ld=_u.clone().addScaledVector(vhat,-_u.dot(vhat)).normalize(); F.addScaledVector(ld,q*Sw*CL); F.addScaledVector(vhat,-q*Sw*CD); F.addScaledVector(_r,-q*Sw*0.5*d.beta*DEG); }
  // thrust
  let T=0; const tl=Math.pow(atm.rho/1.225,0.75)*(1-0.35*d.mach+0.25*d.mach*d.mach);
  S.fuelUsed=S.fuelUsed||[0,0]; S.eng.forEach((g,gi)=>{ const run=g.state==='run'; const th=run?AC.thrust*(S.mini?0.2:1)*tl*(0.035+0.965*g.spool)*(g.cap==null?1:g.cap):0; const thr=g.rev>0.5?-th*0.55:th; T+=thr; g.thrustN=thr;
    const sfc=0.030+0.028*d.mach; g.ff=run?Math.max(250,sfc*Math.abs(th)+180):(g.state==='start'?g.ff:0); S.fuel-=g.ff*dt/3600; S.fuelUsed[gi]+=g.ff*dt/3600; });
  S.fuel=Math.max(0,S.fuel);
  F.addScaledVector(_f,T);
  F.y-=m*G;
  d.T=T; d.L=q*Sw*CL; d.D=q*Sw*CD; d.CL=CL;
  S.ap.gammaEq=lerp(S.ap.gammaEq||0,clamp(Math.asin(clamp((T-d.D)/(m*G),-0.3,0.3)),-0.3,0.3),dt*0.5);
  // ---- ground contact
  const groundY=d.gElev+AC.gearH;
  const acc=F.divideScalar(m);
  const rw=runwayAt(S.lat,S.lon); d.rwy=rw;
  if(S.onGround){
    S.alt=Math.max(S.alt,groundY);
    // tyre forces: kill lateral, rolling + brakes
    const hd=new THREE.Vector3(_f.x,0,_f.z).normalize(); const vAlong=S.v.dot(hd);
    const N=Math.max(0,m*G-d.L); const mu=rw?1:2.8;
    let brk=Math.max(S.ctl.brake,S.ctl.pbrk?1:0);
    // autobrake
    if(S.abrkActive&&S.ctl.abrk>0&&S.ctl.brake<0.1){ const tgtDec=[0,1.7,3.0,6][S.ctl.abrk]; const cur=-d.accelMs||0; S.abrkBrk=clamp((S.abrkBrk||0)+(tgtDec-cur)*0.4*dt,0,1); brk=Math.max(brk,S.abrkBrk); S.decel=cur>tgtDec*0.8; }
    if(S.ctl.brake>0.3&&S.abrkActive){S.abrkActive=false;S.ctl.abrk=0;S.events.push('abrkoff');}
    const fr=(0.018*mu+0.42*brk)*N/m;
    let aAlong=acc.dot(hd); const sgn=Math.sign(vAlong);
    if(Math.abs(vAlong)<0.3&&Math.abs(aAlong)<fr){ aAlong=0; S.v.set(0,0,0); } else aAlong-=fr*sgn;
    const vNew=vAlong+aAlong*dt; S.v.copy(hd).multiplyScalar(Math.abs(vNew)<0.05&&brk>0.5?0:vNew);
    if(brk>0&&Math.abs(vAlong)>1){ const e=0.42*brk*N*Math.abs(vAlong)*dt/4; for(let i=0;i<4;i++)S.brakeT[i]+=e/1.6e6; }
    const vy=acc.y*dt; if(acc.y>0.05&&d.L>m*G*0.98){S.v.y=vy;S.onGround=false;S.events.push('liftoff');S.airborneOnce=true;}
    if(A.pitch>AC.tailstrike&&S.onGround){ if(!S.tailstruck){S.tailstruck=true;S.events.push('tailstrike');} }
    d.accelMs=aAlong;
  } else {
    S.v.addScaledVector(acc,dt);
    d.accelMs=acc.dot(new THREE.Vector3(S.v.x,0,S.v.z).normalize());
  }
  d.accelKt=(d.accelMs||0)/KT; d.accel=d.accelMs||0;
  d.nz=(acc.clone().add(new THREE.Vector3(0,G,0))).dot(_u)/G; S.misc.gLoad=d.nz;
  // integrate position
  S.lat+=(-S.v.z)*dt/RE/DEG; S.lon+=S.v.x*dt/(RE*Math.cos(S.lat*DEG))/DEG; S.alt+=S.v.y*dt;
  // integrate attitude (body rates deg/s)
  const w3=new THREE.Vector3(S.qr*DEG,-S.r*DEG,-S.p*DEG); const ang=w3.length()*dt;
  if(ang>1e-9){_qd.setFromAxisAngle(w3.normalize(),ang);S.q.multiply(_qd);S.q.normalize();}
  if(S.onGround){ const a2=att(); if(a2.pitch<0)setAtt(a2.hdg,0,0); else setAtt(a2.hdg,a2.pitch,0); }
  // touchdown / crash
  if(!S.onGround&&S.alt<=groundY){
    const a2=att(); const vsFpm=S.v.y/FT*60; S.alt=groundY;
    const res={vs:vsFpm,pitch:a2.pitch,bank:a2.bank,ias:d.ias,gear:S.gearPos,rw:rw,crab:wrap180(a2.hdg-d.trk),g:d.nz,t:S.time};
    const hard=S.mode==='study'?-900:-1500;
    if(S.gearPos<0.95)crash('Landed with the gear up');
    else if(vsFpm<hard*1.6)crash('Impact at '+Math.round(-vsFpm)+' ft/min');
    else if(Math.abs(a2.bank)>(S.mode==='study'?9:14))crash('Wing strike at '+Math.abs(a2.bank).toFixed(0)+'° bank');
    else if(!rw&&S.airborneOnce&&S.mode==='study')crash('Touched down off the runway');
    else if(a2.pitch<-3)crash('Nose gear first, collapsed');
    if(!S.crashed){
      S.onGround=true; S.v.y=0; const hd=new THREE.Vector3(_f.x,0,_f.z).normalize(); S.v.copy(hd.multiplyScalar(S.v.dot(hd)));
      if(S.airborneOnce&&!S.landing){S.landing=res;S.events.push('touchdown');}
      if(a2.pitch>AC.tailstrike){S.tailstruck=true;S.events.push('tailstrike');}
      if(S.ctl.sbArm||S.ctl.thr.some(x=>x<-0.02)){S.gndSplr=true;}
      if(S.ctl.abrk>0&&S.ctl.abrk<3){S.abrkActive=true;S.abrkBrk=0;}
      S.ap.retard=false;
    }
  }
  if(S.onGround&&S.ctl.thr.some(x=>x<-0.02))S.gndSplr=true;
  if(S.onGround&&S.ctl.thr.every(x=>x<0.03)&&S.ctl.sbArm&&d.gs>72)S.gndSplr=true;
  if(S.gndSplr&&S.ctl.thr.some(x=>x>0.15)){S.gndSplr=false;}
  if(S.gndSplr&&S.ctl.abrk>0&&!S.abrkActive&&S.onGround){S.abrkActive=true;S.abrkBrk=0;}
  if(!S.onGround&&S.alt<d.gElev+0.5)crash('Terrain impact');
  if(S.landing&&S.onGround&&d.gs<3&&!S.stopped){S.stopped=true;S.events.push('stopped');S.fms.phase='DONE';}
  if(!S.onGround)S.gndSplr=false;
  // warnings
  warnings(dt,d,Vs);
  d.vsLast=d.vs;
}
function crash(why){ if(S.crashed||S.mode==='kids')return; S.crashed={why,t:S.time}; S.events.push('crash'); }

/* ---------- Warnings: ECAM + GPWS ---------- */
function warnings(dt,d,V){
  const W=S.warn, list=[]; const ra=d.ra/FT; const ph=S.fms.phase;
  if(!S.onGround){
    if(d.ias>V.vmax+4)list.push({lvl:3,txt:'OVERSPEED',sub:'VMAX '+Math.round(V.vmax),aural:'crc'});
    if(d.stalled&&S.mode==='study')list.push({lvl:3,txt:'STALL',aural:'stall'});
    if(ra<750&&S.gearPos<0.95&&d.vs<0&&S.flap>=AC.confs.length-2&&ph!=='TAKEOFF')list.push({lvl:3,txt:'L/G GEAR NOT DOWN',aural:'crc'});
  } else {
    if(S.ctl.thr.some(x=>x>0.75)&&ph!=='DONE'&&d.ias<100){
      if(S.flap<1.5||S.flap>4.5)list.push({lvl:3,txt:'CONFIG',sub:'FLAPS NOT IN T.O CONFIG',aural:'crc'});
      if(S.ctl.pbrk)list.push({lvl:3,txt:'CONFIG',sub:'PARK BRK ON',aural:'crc'});
      if(S.spoiler>0.1&&!S.gndSplr)list.push({lvl:3,txt:'CONFIG',sub:'SPD BRK NOT RETRACTED',aural:'crc'});
    }
  }
  if(S.ap.discT&&S.time-S.ap.discT<3)list.push({lvl:3,txt:'AUTO FLT AP OFF',aural:'cavalry'});
  if(S.eng.some(g=>g.state==='run')&&!S.fuelPumps.some(x=>x))list.push({lvl:2,txt:'FUEL',sub:'L+R WING TK PUMPS LO PR',aural:'sc'});
  if(!S.onGround&&S.ctl.sb>0.1&&S.ctl.thr.some(x=>x>0.3)&&!S.ap.athrActive)list.push({lvl:2,txt:'SPEED BRAKES',sub:'STILL OUT'});
  if(S.fuel<1500)list.push({lvl:2,txt:'FUEL',sub:'LO LEVEL',aural:'sc'});
  if(S.brakeT.some(t=>t>300))list.push({lvl:2,txt:'BRAKES HOT',aural:'sc'});
  if(S.tailstruck)list.push({lvl:2,txt:'TAIL STRIKE'});
  if(S.train&&FS.train)FS.train.warn(list,d);
  W.list=list;
  // GPWS (below 2500 RA)
  let g='';
  if(!S.onGround&&ra<2450&&ra>30){
    const vs=d.vs;
    if(vs<-(1600+ra*1.1))g='PULL UP'; else if(vs<-(1000+ra*0.8))g='SINK RATE';
    else if(ra<500&&S.gearPos<0.5&&d.ias<190&&vs<0)g='TOO LOW GEAR';
    else if(ra<245&&S.flap<3.5&&S.gearPos>0.9&&vs<0)g='TOO LOW FLAPS';
    else if(d.ils&&d.ils.inRange&&ra<1000&&d.ils.gsDots>1.3&&S.ap.vert!=='G/S'&&S.fcu.appr)g='GLIDE SLOPE';
  }
  W.gpws=g;
  // callouts
  if(!S.onGround&&d.vs<-50&&S.airborneOnce){ const marks=[2500,1000,500,400,300,200,100,50,40,30,20,10];
    for(const mk of marks){ if(ra<=mk&&S.last.ra>mk&&!W.callouts[mk]){W.callouts[mk]=1;S.events.push('call'+mk);} } }
  if(!S.onGround&&ra>2600)W.callouts={};
  if(!S.onGround&&ra<20&&S.last.ra>=20&&S.ctl.thr.some(x=>x>0.05)&&!apEngaged())S.events.push('retard');
  if(S.ap.vert==='FLARE'&&ra<12&&S.last.ra>=12)S.events.push('retard');
  S.last.ra=ra;
  W.master=list.some(x=>x.lvl===3)||g==='PULL UP'?3:list.some(x=>x.lvl===2)?2:0;
}

/* ---------- Spawning ---------- */
function setup(opt){
  if(opt.ac)setAircraft(opt.ac); newState(); S.train=null; S.thrLock=null; S.mode=opt.mode; S.mini=!!opt.mini; const f=S.fms;
  f.from=APT[opt.from]; f.to=APT[opt.to]; f.depRwy=f.from.ends.find(e=>e.id===opt.depRwy)||f.from.ends[0]; f.arrRwy=f.to.ends.find(e=>e.id===opt.arrRwy)||f.to.ends[0];
  const D=dist(f.from.lat,f.from.lon,f.to.lat,f.to.lon); S.routeDist=D;
  f.crzFL=D<300e3?Math.round(clamp(D/1852/10*3+100,120,390)/10)*10:(D<900e3?350:370); if(f.crzFL>390)f.crzFL=390;
  if(opt.scenic){ // casual/explore: fly low enough to see the scenery (5,000-10,000 ft, kept above high airports)
    const hi=Math.max(f.from.elev,f.to.elev)/FT; f.crzFL=Math.round(Math.max(D<200e3?6000:D<500e3?8000:10000,hi+5000)/1000)*10; f.scenic=true; }
  S.payload=AC.pax*0.85*95+2500;
  const trip=D/1000*2.75+900, reserve=1300+1000; S.fuel=clamp(trip+reserve,3500,AC.fuelCap);
  if(mass()>AC.mtow){S.payload=Math.max(4000,AC.mtow-AC.oew-S.fuel);} S.tripFuel=trip;
  S.wind.dir=opt.windDir; S.wind.spd=opt.windSpd; S.wind.gust=opt.gust?Math.max(5,opt.windSpd*0.4):0;
  S.alignTime=S.mode==='study'?90:5;
  routeBuild();
  const V=speeds_static();
  S.fcu.efis[0].qnh=S.fcu.efis[1].qnh=f.qnh;
  const start=opt.start;
  if(start==='runway'||start==='cold'){
    const r=f.depRwy; const p=dest(r.thrLat,r.thrLon,r.hdg,40);
    S.lat=p[0];S.lon=p[1];S.alt=r.elev+AC.gearH; setAtt(r.hdg,0,0); S.onGround=true;
    S.fcu.hdg=Math.round(r.hdg); S.fcu.alt=Math.min(f.crzFL*100,Math.round((f.from.elev+5000)/1000)*1000+(D<150e3?0:2000)); f.phase='PREFLIGHT';
    if(start==='runway')readyForTakeoff(V); else coldDark();
  } else if(start==='final'){
    const r=f.arrRwy; const dd=12*1852; const p=dest(r.thrLat,r.thrLon,wrap360(r.hdg+180),dd-300);
    S.lat=p[0];S.lon=p[1];S.alt=r.elev+dd*Math.tan(3*DEG); S.fuel=Math.min(S.fuel,reserve+600);
    poweredUp(); S.onGround=false;S.airborneOnce=true; S.gearPos=1;S.ctl.gear=1;S.ctl.flapLever=flapL(3);S.flap=AC.leverToConf[flapL(3)];
    const spd=V.vapp+15; setAtt(r.hdg,2,0); const gamma=-3*DEG; S.v.set(Math.sin(r.hdg*DEG)*Math.cos(gamma),Math.sin(gamma),-Math.cos(r.hdg*DEG)*Math.cos(gamma)).multiplyScalar(spd*KT);
    S.ctl.thr=[DET.CL,DET.CL]; S.fcu.athr=true; S.fcu.alt=Math.round((r.elev/FT+3000)/100)*100; S.fcu.hdg=Math.round(r.hdg);
    f.phase='APPROACH'; f.leg=f.route.length-1; S.ctl.sbArm=true; S.ctl.abrk=1;
    if(S.mode!=='study'){S.fcu.appr=true;S.fcu.efis[0].ls=true;S.fcu.ap1=true;S.ap.lat='LOC';S.ap.vert='G/S';}
    else {S.fcu.efis[0].ls=true;S.ap.lat='HDG';S.ap.vert='V/S';S.fcu.vs=-700;S.ctl.flapLever=flapL(2);S.flap=AC.leverToConf[flapL(2)];}
    S.law.gammaT=gamma;
  } else if(start==='explore'){ // airborne near the city's landmarks, small-plane speed
    const ap=f.from, all=FS.landmarks&&FS.landmarks.list||[]; let lms=all.filter(l=>dist(ap.lat,ap.lon,l.lat,l.lon)<45e3);
    if(!lms.length)lms=all.filter(l=>dist(ap.lat,ap.lon,l.lat,l.lon)<60e3); // airports far out of town (Incheon, Daxing)
    const tgt=lms.find(l=>l.t==='cbd')||lms[0]||{lat:ap.lat,lon:ap.lon};
    const p=dest(tgt.lat,tgt.lon,225,4500); S.lat=p[0];S.lon=p[1]; const ge=groundElev(S.lat,S.lon); S.alt=Math.max(ge,0)+1500*FT;
    poweredUp(); S.onGround=false;S.airborneOnce=true;S.gearPos=0;S.ctl.gear=0;S.flap=0;S.ctl.flapLever=0;
    const h=brg(S.lat,S.lon,tgt.lat,tgt.lon); setAtt(h,2,0); const v=(S.mini?100:200)*KT; S.v.set(Math.sin(h*DEG),0,-Math.cos(h*DEG)).multiplyScalar(v);
    S.ctl.thr=[0.6,0.6]; S.fcu.athr=true; S.fcu.spdMan=!S.mini; S.fcu.spd=S.mini?100:210; S.fcu.alt=Math.round(S.alt/FT/100)*100; S.fcu.hdg=Math.round(h); f.phase='CRUISE';
  } else if(start==='tod'){
    const back=110*1852; const ar=f.arrRwy; const totD=Math.min(back,D*0.9);
    const b=brg(f.to.lat,f.to.lon,f.from.lat,f.from.lon); const iff=f.route.find(w=>w.kind==='if'||w.kind==='faf');
    const p=dest(iff.lat,iff.lon,b,totD); S.lat=p[0];S.lon=p[1]; const fl=Math.min(f.crzFL,330); S.alt=fl*100*FT;
    S.fuel=Math.min(S.fuel,reserve+1400); poweredUp(); S.onGround=false;S.airborneOnce=true;S.gearPos=0;S.ctl.gear=0;S.flap=0;S.ctl.flapLever=0;
    const atm=isa(S.alt); const tas=f.scenic?250*KT*Math.sqrt(1.225/atm.rho):0.78*atm.a; const h=brg(S.lat,S.lon,iff.lat,iff.lon); setAtt(h,2.5,0);
    S.v.set(Math.sin(h*DEG),0,-Math.cos(h*DEG)).multiplyScalar(tas); S.ctl.thr=[DET.CL,DET.CL]; S.fcu.athr=true;S.fcu.ap1=true;S.fcu.alt=fl*100;S.fcu.hdg=Math.round(h);
    S.ap.lat='NAV';S.ap.vert='ALT'; f.phase='CRUISE'; f.leg=f.route.indexOf(iff); S.fcu.mach=!f.scenic; if(f.scenic){S.fcu.spdMan=false;}
  }
  S.events=[]; return S;
}
function speeds_static(){ const s=S.d; S.d=null; const v=speeds(); S.d=s; return v; }
function poweredUp(){
  const s=S; s.elec.bat1=s.elec.bat2=true; s.elec.ext=false; s.adirs=[1,1,1]; s.align=[999,999,999];
  s.fuelPumps=[true,true,true,true,true,true]; s.eng.forEach(g=>{g.master=true;g.state='run';g.n1=24;g.n2=62;g.egt=520;g.spool=0.1;g.oil=40;});
  s.hyd.g=s.hyd.b=s.hyd.y=3000; s.lt.beacon=true;s.lt.strobe=2;s.lt.nav=1;s.lt.logo=true;s.signs.belts=true;s.lt.land=[1,1];s.lt.nose=2;
  s.ctl.pbrk=false; s.fcu.efis.forEach(e=>e.fd=true);
  const V=speeds_static(); fillPerf(V);
}
function fillPerf(V){ const f=S.fms; const m=mass(); const vs=vs1g(2,m); f.v2=Math.round(1.13*vs);f.vr=f.v2-4;f.v1=f.vr-3;f.flex=f.flex||(S.mode!=='study'?50:null); f.flapsTo=1; f.vappMan=null; }
function readyForTakeoff(V){ poweredUp(); S.ctl.flapLever=flapL(1);S.flap=AC.maker==='Boeing'?AC.leverToConf[flapL(1)]:2; S.ctl.pbrk=true; S.ctl.sbArm=true; S.ctl.abrk=3; S.lt.nose=2; S.engMode='NORM'; S.fcu.athr=false; S.fms.flex=50; S.lt.land=[1,1];S.lt.strobe=2; S.ap.vert='SRS';S.ap.lat='RWY';
  if(S.mode==='study'){ S.fms.v1=S.fms.vr=S.fms.v2=null; S.fms.flex=null; S.ctl.flapLever=0;S.flap=0; S.ctl.sbArm=false;S.ctl.abrk=0;S.lt.land=[0,0];S.lt.strobe=1;S.lt.nose=1;S.ap.vert='';} }
function coldDark(){ const s=S; s.elec.ext=false; s.elec.extAvail=true; s.ctl.pbrk=true; s.ctl.flapLever=0;s.flap=0; s.fms.v1=s.fms.vr=s.fms.v2=null;s.fms.flex=null; s.signs.smoke=true; s.lt.dome=1; s.fcu.efis.forEach(e=>e.fd=true); s.fms.crzFLEntered=false; }

FS.sim={flapL,flapMax,flapName,AC,APT,S,setup,setAircraft,PROFILES,step,att,setAtt,isa,dist,brg,dest,enu,speeds,mass,leverTf,leverName,DET,confAt,routeBuild,apDisconnect,athrDisconnect,apEngaged,fillPerf,groundElev,ilsGeom,wrap360,wrap180,clamp,lerp,KT,FT,DEG,G,RE};
})();
