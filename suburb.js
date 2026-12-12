/* Heading Zero: detailed suburbs near the aircraft when flying low. Winding streets, cul-de-sacs,
   houses with pitched roofs and cars that drive. Generated per 600 m cell from the urban land-use
   mask, deterministic so the same streets come back every visit. */
(function(){
'use strict';
const FS=window.FS, S=FS.S, DEG=Math.PI/180, FT=0.3048;
const SB={}; FS.suburb=SB;
const CELL=600, RING=2, ALT=10000, MAXH=16000, MAXC=500, MAXT=9000;
const cache=new Map(); let inst=null, curKey='', roadsGrp=null, cars=[], lastOrigin={lat:1e9,lon:1e9};
SB.active=false; SB.cells=new Set();

function hash(a,b,c){ let h=(Math.imul(a|0,73856093)^Math.imul(b|0,19349663)^Math.imul((c|0)+7,83492791))>>>0; h=Math.imul(h^(h>>>13),1274126177)>>>0; h^=h>>>16; return (h>>>0)/4294967296; }
function rngFor(i,j){ let s=(Math.imul(i,374761393)+Math.imul(j,668265263))>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }
function latRef(lat){ return Math.round(lat); }
function cellOf(lat,lon){ const kx=111320*Math.cos(latRef(lat)*DEG), ky=110950; return {i:Math.floor(lon*kx/CELL), j:Math.floor(lat*ky/CELL), kx, ky}; }

/* ---------- generation of one cell, in local metres (u east, v north from the cell's SW corner) ---------- */
function genCell(i,j,kx,ky){ const T=FS.terrain; const lon0=i*CELL/kx, lat0=j*CELL/ky; const ll=(u,v)=>[lat0+v/ky,lon0+u/kx];
  // is this cell urban enough?
  let urb=0, n=0; for(let a=0;a<4;a++)for(let b=0;b<4;b++){ const p=ll((a+0.5)*CELL/4,(b+0.5)*CELL/4); const s=T.sample(p[0],p[1]); if(s.water<0.3&&s.flat<0.98)urb+=s.urban; n++; }
  if(urb/n<0.3)return {empty:true};
  const R=rngFor(i,j), roads=[], houses=[], trees=[], HC=20, grid=new Map();
  const gk=(u,v)=>(Math.floor(u/HC)+50)*1000+(Math.floor(v/HC)+50);
  const add=(u,v,o)=>{ const k=gk(u,v); (grid.get(k)||grid.set(k,[]).get(k)).push(o); };
  const near=(u,v,r,f)=>{ const m=Math.ceil(r/HC), cu=Math.floor(u/HC), cv=Math.floor(v/HC); for(let a=-m;a<=m;a++)for(let b=-m;b<=m;b++){ const L=grid.get((cu+a+50)*1000+(cv+b+50)); if(L)for(const o of L){ if(Math.hypot(o.u-u,o.v-v)<r&&f(o))return true; } } return false; };
  const ok=(u,v)=>{ const p=ll(u,v); const s=T.sample(p[0],p[1]); return s.water<0.3&&s.flat<0.98; };
  function curve(pts){ const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal'); const m=Math.max(3,Math.ceil(c.getLength()/6)); return c.getSpacedPoints(m).map(q=>[q.x,q.z]); }
  function addRoad(P,w,main,parent,trim){ let cut=P.length;
    for(let k=0;k<P.length;k++){ const p=P[k]; if(!ok(p[0],p[1])){ cut=k; break; } if(trim&&k>3&&(p[0]<12||p[1]<12||p[0]>CELL-12||p[1]>CELL-12||near(p[0],p[1],w/2+16,o=>o.t==='r'&&o.r!==parent&&o.r!==null))){ cut=k-2; break; } }
    P=P.slice(0,cut); if(P.length<(main?3:6))return null; const r={P,w,main,cul:trim||cut<P.length,len:[0]}; for(let k=1;k<P.length;k++)r.len.push(r.len[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));
    r.cul=!main; roads.push(r); P.forEach(p=>add(p[0],p[1],{t:'r',r,u:p[0],v:p[1]})); return r; }
  // collectors: cross the cell edge to edge; edge points are shared with the neighbours so streets join up
  const eW=150+hash(i,j,1)*300, eE=150+hash(i+1,j,1)*300, eS=150+hash(i,j,2)*300, eN=150+hash(i,j+1,2)*300;
  const hasH=hash(i,j,3)<0.8||true, hasV=hash(i,j,4)<0.8||true;
  if(hasH){ const P=curve([[-4,eW],[CELL*0.33,eW+(R()-0.5)*160],[CELL*0.66,eE+(R()-0.5)*160],[CELL+4,eE]]); splitAdd(P,10,true); }
  if(hasV){ const P=curve([[eS,-4],[eS+(R()-0.5)*160,CELL*0.33],[eN+(R()-0.5)*160,CELL*0.66],[eN,CELL+4]]); splitAdd(P,10,true); }
  function splitAdd(P,w,main){ let run=[]; for(const p of P){ if(ok(p[0],p[1]))run.push(p); else { if(run.length>3)addRoadRaw(run,w,main); run=[]; } } if(run.length>3)addRoadRaw(run,w,main); }
  function addRoadRaw(P,w,main){ const r={P,w,main,cul:false,len:[0]}; for(let k=1;k<P.length;k++)r.len.push(r.len[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1])); roads.push(r); P.forEach(p=>add(p[0],p[1],{t:'r',r,u:p[0],v:p[1]})); }
  function branches(road,step,seg,depth){ const tot=road.len[road.len.length-1]; for(let d=step*0.4+R()*step;d<tot-20;d+=step*(0.7+R()*0.6)){ let k=road.len.findIndex(x=>x>=d); if(k<1)k=1; const a=road.P[k-1],b=road.P[Math.min(road.P.length-1,k+1)]; let tx=b[0]-a[0],tz=b[1]-a[1]; const l=Math.hypot(tx,tz)||1; tx/=l;tz/=l; const sd=R()<0.5?1:-1; let hx=-tz*sd,hz=tx*sd, u=road.P[k][0], v=road.P[k][1]; const pts=[[u,v]]; const m=3+((R()*3)|0);
      for(let q=0;q<m;q++){ const an=(R()-0.5)*0.9, c=Math.cos(an), s=Math.sin(an); [hx,hz]=[hx*c-hz*s,hx*s+hz*c]; const st=seg*(0.7+R()*0.6); u+=hx*st; v+=hz*st; pts.push([u,v]); }
      const r=addRoad(curve(pts),8,false,road,true); if(r&&depth<1&&R()<0.5&&r.len[r.len.length-1]>110)branches(r,130,42,depth+1); } }
  for(const r of roads.slice())branches(r,95,52,0);
  // houses: along every street, facing it
  const RAD=[9,9,9.5,15,15];
  for(const road of roads){ const P=road.P, tot=road.len[road.len.length-1]; for(const sd of [-1,1]){ for(let d=6+R()*8;d<tot-3;){ let k=road.len.findIndex(x=>x>=d); if(k<1)k=1; const a=P[k-1],b=P[Math.min(P.length-1,k+1)]; let tx=b[0]-a[0],tz=b[1]-a[1]; const l=Math.hypot(tx,tz)||1; tx/=l;tz/=l; const nx=-tz*sd,nz=tx*sd;
      const r=R(); const st=r<0.3?0:r<0.55?1:r<0.8?2:r<0.9?3:4; d+=st>2?30+R()*6:17+R()*8;
      const off=road.w/2+7.5+R()*5+RAD[st]*0.8, u=P[k][0]+nx*off, v=P[k][1]+nz*off;
      if(u<4||v<4||u>CELL-4||v>CELL-4)continue; if(near(u,v,RAD[st]+road.w/2+2,o=>o.t==='r'))continue; if(near(u,v,RAD[st]+11,o=>o.t==='h'))continue; if(!ok(u,v))continue;
      const rot=Math.atan2(-nx,-nz)+(R()-0.5)*0.12; houses.push({u,v,st,rot,r1:R(),r2:R(),r3:R()}); add(u,v,{t:'h',u,v});
      if(st<3&&R()<0.8){ const bu=u+nx*(RAD[st]+5)+tx*(R()-0.5)*8, bv=v+nz*(RAD[st]+5)+tz*(R()-0.5)*8; if(!near(bu,bv,6,o=>o.t!=='t')&&bu>2&&bv>2&&bu<CELL-2&&bv<CELL-2)trees.push([bu,bv,2+R()*1.6]); } } } }
  for(let k=0;k<70;k++){ const u=R()*CELL, v=R()*CELL; if(!near(u,v,9,o=>true)&&ok(u,v)){ trees.push([u,v,2+R()*2]); add(u,v,{t:'t',u,v}); } }
  // heights for roads, cars and houses (so geometry can be rebuilt quickly after an origin shift)
  for(const r of roads){ r.H=r.P.map(p=>{ const q=ll(p[0],p[1]); return T.height(q[0],q[1]); }); }
  for(const h of houses){ const q=ll(h.u,h.v); h.h=T.height(q[0],q[1]); }
  for(const t of trees){ const q=ll(t[0],t[1]); t[3]=T.height(q[0],q[1]); }
  const G=13, LH=[], LW=[]; for(let b=0;b<G;b++)for(let a=0;a<G;a++){ const q=ll(a/(G-1)*CELL,b/(G-1)*CELL); const sm=T.sample(q[0],q[1]); LH.push(T.height(q[0],q[1])); LW.push(sm.water>0.3?1:0); }
  return {i,j,lat0,lon0,kx,ky,roads,houses,trees,LH,LW,G};
}

/* ---------- shared instanced meshes ---------- */
function initInst(scene){ const L=c=>new THREE.MeshLambertMaterial({color:c});
  const box=new THREE.BoxGeometry(1,1,1); box.translate(0,0.5,0);
  const hip=new THREE.ConeGeometry(1,1,4,1); hip.rotateY(Math.PI/4); hip.translate(0,0.5,0);
  const gs=new THREE.Shape(); gs.moveTo(-0.5,0); gs.lineTo(0,1); gs.lineTo(0.5,0); gs.lineTo(-0.5,0); const gab=new THREE.ExtrudeGeometry(gs,{depth:1,bevelEnabled:false}); gab.translate(0,0,-0.5);
  const tree=new THREE.SphereGeometry(1,8,6);
  const win=(()=>{ const L=[]; const W=(x,y,z,w,h,side)=>{ const g=side?new THREE.BoxGeometry(0.02,h,w):new THREE.BoxGeometry(w,h,0.02); g.translate(x,y,z); L.push(g); };
    // single-storey window band sits in the visible part of the wall (walls are sunk 2.5 m), y given as a fraction of unit height
    W(-0.3,0.72,0.505,0.2,0.18,0); W(0.3,0.72,0.505,0.2,0.18,0); W(0.03,0.66,0.505,0.09,0.3,0); W(-0.25,0.72,-0.505,0.22,0.18,0); W(0.25,0.72,-0.505,0.22,0.18,0); W(0.505,0.72,0,0.25,0.18,1); W(-0.505,0.72,0,0.25,0.18,1); return mergeGeos(L); })();
  const win2=(()=>{ const L=[]; const W=(x,y,z,w,h,side)=>{ const g=side?new THREE.BoxGeometry(0.02,h,w):new THREE.BoxGeometry(w,h,0.02); g.translate(x,y,z); L.push(g); };
    for(const y of [0.5,0.82]){ W(-0.3,y,0.505,0.2,0.12,0); W(0.3,y,0.505,0.2,0.12,0); W(-0.25,y,-0.505,0.22,0.12,0); W(0.25,y,-0.505,0.22,0.12,0); W(0.505,y,0,0.25,0.12,1); W(-0.505,y,0,0.25,0.12,1); } W(0,0.43,0.505,0.09,0.17,0); return mergeGeos(L); })();
  const chim=new THREE.BoxGeometry(1,1,1); chim.translate(0,0.5,0);
  const carG=(()=>{ const a=new THREE.BoxGeometry(1.8,0.8,4.3); a.translate(0,0.75,0); const b=new THREE.BoxGeometry(1.6,0.6,2.2); b.translate(0,1.45,-0.2); return mergeGeos([a,b]); })();
  const mk=(g,n,mat)=>{ const m=new THREE.InstancedMesh(g,mat,n); m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3); m.frustumCulled=false; m.count=0; m.castShadow=false; m.receiveShadow=false; scene.add(m); return m; };
  const walls=L(0xffffff); walls.userData={};
  inst={win:mk(win,MAXH,L(0xffffff)), win2:mk(win2,MAXH,L(0xffffff)), chim:mk(chim,MAXH,L(0xffffff)), walls:mk(box,MAXH,walls), hip:mk(hip,MAXH,L(0xffffff)), gab:mk(gab,MAXH,L(0xffffff)), trees:mk(tree,MAXT,L(0xffffff)), cars:mk(carG,MAXC,L(0xffffff))};
  inst.walls.userData.cityLights=true; if(FS.night)walls.emissive.set(0x2a2418);
  roadsGrp=new THREE.Group(); scene.add(roadsGrp);
  inst.lawn=new THREE.MeshLambertMaterial({color:0x3a4a2e,polygonOffset:true,polygonOffsetFactor:-0.5,polygonOffsetUnits:-1}); inst.asph=new THREE.MeshLambertMaterial({color:0x404347,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6});
  inst.path=new THREE.MeshLambertMaterial({color:0x9d988f,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3}); }
function mergeGeos(list){ let pos=[],nor=[]; for(const g0 of list){ const g=g0.index?g0.toNonIndexed():g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); return g; }

const WALL=[0xa5644a,0xb87a5c,0xe8dcc0,0xf1efe8,0xa9bccb,0xb8c4a6,0xd8d0c2,0xcfc3ae,0xd9cdb6], ROOF=[0xa8553b,0x9a4a34,0x5e6266,0x3d4d5c,0x52664a,0x6a6e72,0x8c4636], TREE=[0x3f6b32,0x4f7a3a,0x5c7f3e,0x355a2c];
const CARC=[0xd0d4d8,0x1f2a36,0xb02a2a,0xf2f2f2,0x2f5f9a,0x7a7f84,0x2d6b4a,0xe0b030];

/* ---------- build all the visible cells into the instanced meshes and road meshes ---------- */
function build(cells){ const W=FS.world, O=W.origin, mt=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), p=new THREE.Vector3(), col=new THREE.Color(), Y=new THREE.Vector3(0,1,0);
  let nw=0, nh=0, ng=0, nt=0, nwi=0, nw2=0, nc=0; const okx=111320*Math.cos(O.lat*DEG), oky=110950;
  for(const c of roadsGrp.children.slice()){ roadsGrp.remove(c); c.geometry.dispose(); }
  cars=[];
  const put=(m,n,x,y,z,sx,sy,sz,rot,color)=>{ q.setFromAxisAngle(Y,rot); p.set(x,y,z); sc.set(sx,sy,sz); mt.compose(p,q,sc); m.setMatrixAt(n,mt); col.setHex(color); m.setColorAt(n,col); };
  for(const C of cells){ if(C.empty)continue; const bx=(C.lon0-O.lon)*okx, bz=-(C.lat0-O.lat)*oky; const X=u=>bx+u*okx/C.kx, Z=v=>bz-v*oky/C.ky;
    // roads
    const ap=[],ai=[],pp=[],pi=[];
    for(const r of C.roads){ ribbon(r,r.w,0.9,ap,ai,X,Z); ribbon(r,r.w+5,0.7,pp,pi,X,Z); if(r.cul){ const e=r.P[r.P.length-1], h=r.H[r.H.length-1]; disc(X(e[0]),h+0.92,Z(e[1]),r.w/2+4.5,ap,ai); disc(X(e[0]),h+0.72,Z(e[1]),r.w/2+7,pp,pi); }
      if(cars.length<MAXC&&(r.main||hash(C.i,C.j,r.P.length)<0.6)){ const n=r.main?3:1; for(let k=0;k<n&&cars.length<MAXC;k++)cars.push({C,r,X,Z,s:hash(C.i+k,C.j,r.P.length+k)*r.len[r.len.length-1],dir:hash(C.j,C.i+k,r.P.length)<0.5?1:-1,v:r.main?12+hash(k,C.i,C.j)*5:7+hash(k,C.j,C.i)*3,col:CARC[(hash(C.i,k,C.j)*CARC.length)|0]}); } }
    roadsGrp.add(meshFrom(ap,ai,inst.asph)); roadsGrp.add(meshFrom(pp,pi,inst.path));
    { const G=C.G, lp=[], li=[]; for(let b=0;b<G;b++)for(let a=0;a<G;a++)lp.push(X(a/(G-1)*CELL),C.LH[b*G+a]+0.35,Z(b/(G-1)*CELL)); for(let b=0;b<G-1;b++)for(let a=0;a<G-1;a++){ const k=b*G+a; if(C.LW[k]||C.LW[k+1]||C.LW[k+G]||C.LW[k+G+1])continue; li.push(k,k+1,k+G, k+1,k+G+1,k+G); } roadsGrp.add(meshFrom(lp,li,inst.lawn)); }
    // houses
    for(const h of C.houses){ if(nw>=MAXH-8||nh>=MAXH-4||ng>=MAXH-8)break; const x=X(h.u), z=Z(h.v), y=h.h-2.5, r=-h.rot; const wc=WALL[(h.r1*WALL.length)|0], rc=ROOF[(h.r2*ROOF.length)|0];
      const cr=Math.cos(r), sr=Math.sin(r); const at=(lx,lz)=>[x+lx*cr+lz*sr, z-lx*sr+lz*cr];
      const glass=0x2b3a48, door=0x5a3f2c;
      const winS=(px,pz,w,hh,d,rr)=>{ if(nwi<MAXH)put(inst.win,nwi++,px,y,pz,w,hh,d,rr,glass); }, winT=(px,pz,w,hh,d,rr)=>{ if(nw2<MAXH)put(inst.win2,nw2++,px,y,pz,w,hh,d,rr,glass); };
      const garage=(side,wall,roofC,w,d)=>{ const gw=6.2, gd=Math.min(d,7); const p=at(side*(w/2+gw/2),(d-gd)/2*0.6); put(inst.walls,nw++,p[0],y,p[1],gw,5.3,gd,r,wall); put(inst.gab,ng++,p[0],y+5.3,p[1],gw+0.6,1.6,gd+0.6,r,roofC); };
      if(h.st===0){ const w=12+h.r3*3, d=10+h.r1*2, wall=h.r1<0.5?0xa5644a:0xb87a5c, rc=h.r2<0.6?0xa8553b:0x9a4a34; put(inst.walls,nw++,x,y,z,w,5.7,d,r,wall); winS(x,z,w,5.7,d,r); put(inst.hip,nh++,x,y+5.7,z,w*0.74+1.4,3.3,d*0.74+1.4,r,rc);
        const c=at(w*0.25,-d*0.15); put(inst.chim,nc++,c[0],y+6.5,c[1],0.9,3.4,0.9,r,0x8c4a38); if(h.r3>0.4)garage(h.r3>0.7?1:-1,wall,rc,w,d);
        if(h.r2>0.5){ const p=at(-w*0.18,d/2+2.6); put(inst.walls,nw++,p[0],y,p[1],w*0.42,5.4,5.2,r,wall); winS(p[0],p[1],w*0.42,5.4,5.2,r); put(inst.hip,nh++,p[0],y+5.4,p[1],w*0.42*0.74+1,2.4,5.2*0.74+1,r,rc); } }
      else if(h.st===1){ const w=9+h.r3*2, d=13; put(inst.walls,nw++,x,y,z,w,5.9,d,r,wc); winS(x,z,w,5.9,d,r); put(inst.gab,ng++,x,y+5.9,z,w+1.2,3.6,d+1.2,r,rc);
        const v=at(0,d/2+1.4); put(inst.gab,ng++,v[0],y+4.3,v[1],w+0.6,0.9,2.8,r,0xe8e6df); if(h.r1>0.5){ const c=at(-w*0.3,-d*0.3); put(inst.chim,nc++,c[0],y+6.8,c[1],0.8,3.2,0.8,r,0xb0a89a); } if(h.r3>0.6)garage(-1,wc,rc,w,d); }
      else if(h.st===2){ const w=13, d=12; put(inst.walls,nw++,x,y,z,w,8.7,d,r,0xd8d0c2); winT(x,z,w,8.7,d,r); put(inst.hip,nh++,x,y+8.7,z,w*0.74+1.4,3.4,d*0.74+1.4,r,0x5e6266); garage(h.r1>0.5?1:-1,0xd8d0c2,0x5e6266,w,d); }
      else if(h.st===3){ const n=4, uw=6.5, d=11; for(let k=0;k<n;k++){ const o=(k-(n-1)/2)*uw; const xx=x+o*cr, zz=z-o*sr; put(inst.walls,nw++,xx,y,zz,uw,8.5,d,r,[0xd8d0c2,0xe8dcc0,0xf1efe8,0xb8c4a6][k]); winT(xx,zz,uw,8.5,d,r); put(inst.gab,ng++,xx,y+8.5,zz,d+0.8,2.8,uw+0.2,r+Math.PI/2,0x3d4d5c); } }
      else { const fl=3+((h.r3*2)|0), H=fl*3+2.5; put(inst.walls,nw++,x,y,z,22,H,15,r,[0xd8cbb4,0xc9b9a4,0xe3ddd2][(h.r1*3)|0]); for(let f=0;f<fl;f++){ if(nwi<MAXH)put(inst.win,nwi++,x,y+2.5+f*3+1.5-5.04,z,22,7,15,r,glass); } put(inst.hip,nh++,x,y+H,z,22*0.74+1.8,3.6,15*0.74+1.8,r,h.r2<0.5?0xa8553b:0x5e6266); } }
    for(const t of C.trees){ if(nt>=MAXT)break; put(inst.trees,nt++,X(t[0]),t[3]+t[2]*1.4,Z(t[1]),t[2]*1.1,t[2]*1.3,t[2]*1.1,0,TREE[(hash(t[0]|0,t[1]|0,3)*4)|0]); }
  }
  for(const [m,n] of [[inst.walls,nw],[inst.hip,nh],[inst.gab,ng],[inst.trees,nt],[inst.win,nwi],[inst.win2,nw2],[inst.chim,nc]]){ m.count=n; m.instanceMatrix.needsUpdate=true; if(m.instanceColor)m.instanceColor.needsUpdate=true; }
  cars.forEach((k,n)=>{ col.setHex(k.col); inst.cars.setColorAt(n,col); }); inst.cars.count=cars.length; if(inst.cars.instanceColor)inst.cars.instanceColor.needsUpdate=true;
  SB.counts={houses:nw,roofs:nh+ng,trees:nt,cars:cars.length,cells:cells.filter(c=>!c.empty).length};
}
function ribbon(r,w,dy,P,I,X,Z){ const n=r.P.length, b=P.length/3; for(let k=0;k<n;k++){ const a=r.P[Math.max(0,k-1)], c=r.P[Math.min(n-1,k+1)]; let tx=c[0]-a[0], tz=c[1]-a[1]; const l=Math.hypot(tx,tz)||1; tx/=l; tz/=l; const u=r.P[k][0], v=r.P[k][1], y=r.H[k]+dy;
    P.push(X(u-tz*w/2),y,Z(v+tx*w/2), X(u+tz*w/2),y,Z(v-tx*w/2)); if(k)I.push(b+2*k-2,b+2*k-1,b+2*k, b+2*k-1,b+2*k+1,b+2*k); } }
function disc(x,y,z,r,P,I){ const b=P.length/3; P.push(x,y,z); for(let k=0;k<=16;k++){ const a=k/16*Math.PI*2; P.push(x+Math.cos(a)*r,y,z+Math.sin(a)*r); if(k)I.push(b,b+k+1,b+k); } }
function meshFrom(P,I,mat){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); const m=new THREE.Mesh(g,mat); m.frustumCulled=false; return m; }

/* ---------- per frame ---------- */
SB.tick=function(ap,dt){ const T=FS.terrain, W=FS.world; if(!T||!T.ready||!W.scene||!S.d)return; if(!inst)initInst(W.scene);
  const agl=(S.alt-(S.d.gElev||0))/FT, on=agl<ALT;
  if(!on){ if(SB.active){ SB.active=false; hide(true); SB.cells=new Set(); curKey=''; W.scatterDirty=true; } return; }
  const cc=cellOf(S.lat,S.lon); const key=cc.i+','+cc.j+','+W.origin.lat.toFixed(6)+','+W.origin.lon.toFixed(6)+','+(T.version||0);
  if(key!==curKey){ curKey=key; const list=[], set=new Set(); for(let a=-RING;a<=RING;a++)for(let b=-RING;b<=RING;b++){ const i=cc.i+a, j=cc.j+b, k=i+','+j+','+latRef(S.lat)+','+(T.version||0); let C=cache.get(k); if(!C){ C=genCell(i,j,cc.kx,cc.ky); cache.set(k,C); if(cache.size>200)cache.delete(cache.keys().next().value); } list.push(C); set.add(i+','+j); }
    build(list); SB.cells=set; SB.cellInfo={kx:cc.kx,ky:cc.ky,lr:latRef(S.lat)}; SB.active=true; hide(false); W.scatterDirty=true; }
  // cars
  const mt=new THREE.Matrix4(), q=new THREE.Quaternion(), p=new THREE.Vector3(), one=new THREE.Vector3(1,1,1), Y=new THREE.Vector3(0,1,0); const sdt=Math.min(0.2,dt);
  cars.forEach((k,n)=>{ const r=k.r, tot=r.len[r.len.length-1]; k.s+=k.dir*k.v*sdt; if(k.s>tot){ if(r.main)k.s-=tot; else { k.s=tot; k.dir=-1; } } if(k.s<0){ if(r.main)k.s+=tot; else { k.s=0; k.dir=1; } }
    let i=1; while(i<r.len.length-1&&r.len[i]<k.s)i++; const a=r.P[i-1], b=r.P[i], f=(k.s-r.len[i-1])/((r.len[i]-r.len[i-1])||1); let tx=b[0]-a[0], tz=b[1]-a[1]; const l=Math.hypot(tx,tz)||1; tx/=l; tz/=l; const off=k.dir*(r.main?2.8:2.1);
    const u=a[0]+(b[0]-a[0])*f-tz*off, v=a[1]+(b[1]-a[1])*f+tx*off, h=r.H[i-1]+(r.H[i]-r.H[i-1])*f+0.95;
    p.set(k.X(u),h,k.Z(v)); q.setFromAxisAngle(Y,Math.atan2(tx*k.dir,-tz*k.dir)); mt.compose(p,q,one); inst.cars.setMatrixAt(n,mt); });
  inst.cars.instanceMatrix.needsUpdate=true; };
function hide(h){ if(!inst)return; for(const k of ['walls','hip','gab','trees','cars','win','win2','chim'])inst[k].visible=!h; roadsGrp.visible=!h; }
/* far scatter asks: is this lat/lon inside a detailed cell? */
SB.covers=function(lat,lon){ if(!SB.active||!SB.cellInfo)return false; const c=SB.cellInfo; return SB.cells.has(Math.floor(lon*c.kx/CELL)+','+Math.floor(lat*c.ky/CELL)); };
SB._gen=genCell; SB._cellOf=cellOf;
SB.setNight=function(n){ if(inst)inst.walls.material.emissive.set(n?0x2a2418:0x000000); };
})();
