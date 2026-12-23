/* Heading Zero: scenery, airports, sky and the exterior A320neo model. */
(function(){
'use strict';
const sim=FS.sim, S=FS.S; const {DEG,FT,KT,dist,enu,clamp,dest}=sim;
const W={}; FS.world=W;
let scene,renderer,sun,hemi,amb,sky,ground,groundTex,fogC=new THREE.Color();
const origin={lat:0,lon:0};
const airportGroups={};
function rng(seed){let s=0;for(const c of seed)s=(s*31+c.charCodeAt(0))>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

/* ---------- textures ---------- */
function groundTexture(){
  const c=canvas(1024,1024),g=c.getContext('2d'); const r=rng('fields');
  g.fillStyle='#e6e6e6';g.fillRect(0,0,1024,1024);
  for(let i=0;i<90;i++){ const x=r()*1024,y=r()*1024,w=60+r()*220,h=40+r()*180,v=222+((r()*30)|0); g.save();g.translate(x,y);g.rotate((r()-0.5)*0.5);g.fillStyle=`rgb(${v},${v},${v-6})`;g.fillRect(-w/2,-h/2,w,h);g.restore(); }
  for(let i=0;i<700;i++){const v=170+((r()*50)|0);g.fillStyle=`rgba(${v},${v},${v},.25)`;g.beginPath();g.arc(r()*1024,r()*1024,2+r()*8,0,7);g.fill();}
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t;
}
function glowTex(){const c=canvas(64,64),g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.25,'rgba(255,255,255,.8)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
function cloudTex(){const c=canvas(256,256),g=c.getContext('2d');const r=rng('cloud');for(let i=0;i<40;i++){const x=60+r()*136,y=90+r()*80,rad=25+r()*45;const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}return new THREE.CanvasTexture(c);}
let GLOW;

/* ---------- init ---------- */
W.init=function(canvasEl){
  const czOn=FS.cz&&FS.cz.init(document.getElementById('cz'),document.getElementById('czCredits'),(on,why)=>W.setCesium(on,why)); W.cz=!!czOn; if(W.cz)document.body.classList.add('cesium');
  if(FS.cz)FS.cz.onKind=()=>{ const sel=document.getElementById('scenery'); if(sel)sel.value=W.sceneryValue(); if(FS.toast)FS.toast('Photoreal 3D cities are not available right now, so you are flying with standard 3D buildings.',6000); };
  renderer=new THREE.WebGLRenderer({canvas:canvasEl,antialias:true,logarithmicDepthBuffer:true,alpha:!!(FS.cz&&FS.cz.supported())});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputEncoding=THREE.sRGBEncoding;
  scene=new THREE.Scene(); W.scene=scene; W.renderer=renderer;
  scene.fog=new THREE.Fog(0xc3d6e6,2000,90000);
  GLOW=glowTex();
  hemi=new THREE.HemisphereLight(0xdfeeff,0x5a5040,0.55); scene.add(hemi);
  amb=new THREE.AmbientLight(0xffffff,0.15); scene.add(amb);
  sun=new THREE.DirectionalLight(0xffffff,1.0); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); const sc=sun.shadow.camera; sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=1;sc.far=400; sun.shadow.bias=-0.0004; scene.add(sun); scene.add(sun.target);
  // sky dome
  const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,uniforms:{top:{value:new THREE.Color(0x2f6fc0)},hor:{value:new THREE.Color(0xbcd6ee)},sunDir:{value:new THREE.Vector3(0,1,0)},sunC:{value:new THREE.Color(0xffffff)}},
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 top;uniform vec3 hor;uniform vec3 sunDir;uniform vec3 sunC;varying vec3 vP;void main(){float h=max(vP.y,-0.1);float t=pow(clamp(h,0.0,1.0),0.45);vec3 c=mix(hor,top,t);if(vP.y<0.0)c=mix(hor,hor*0.7,clamp(-vP.y*6.0,0.0,1.0));float s=max(dot(vP,sunDir),0.0);c+=sunC*(pow(s,600.0)*1.5+pow(s,12.0)*0.18);gl_FragColor=vec4(c,1.0);}'});
  sky=new THREE.Mesh(new THREE.SphereGeometry(100000,32,16),skyMat); sky.renderOrder=-10; scene.add(sky);
  // ground
  groundTex=groundTexture();
  ground=buildTerrainMesh(); scene.add(ground);
  buildClouds(); if(FS.wx)FS.wx.init(scene);
  W.aircraft=makeA320(); scene.add(W.aircraft);
  if(FS.fgPlane)FS.fgPlane.load().then(attachFG).catch(e=>console.warn('FG model failed, keeping simple model',e));
  window.addEventListener('resize',W.resize); W.resize();
  return {scene,renderer};
};
// Menu value for what is shown: 'real' (photoreal Google cities), 'osm' (standard 3D buildings) or 'classic'.
W.sceneryValue=function(){ const CZ=FS.cz; return !W.cz||!CZ?'classic':CZ.kind==='osm'?'osm':'real'; };
W.setCesium=function(on,why){ W.cz=!!on; document.body.classList.toggle('cesium',W.cz); const sel=document.getElementById('scenery'); if(sel)sel.value=W.sceneryValue(); W.setTime(); if(!W.cz&&why&&why!=='user'&&FS.toast)FS.toast('Real-world scenery is not available right now, so you are flying over the classic scenery.',6000); if(W.cz)W.landmarkTick&&W.landmarkTick(W.aircraft.position,true); };
W.resize=function(){ if(!renderer)return; renderer.setSize(window.innerWidth,window.innerHeight,false); };

/* ---------- time of day ---------- */
// The time is a real moment (see tod.js). It is picked at the departure city (Dawn, Day, Sunset, Night, Now or any
// hour) and then runs on with the flight, so a sunset flight slowly gets darker. The look blends smoothly with the
// real sun elevation where the plane is.
W.time={spec:'day',ic:null,ms:Date.now(),last:0};
const _c1=new THREE.Color();
W.setTime=function(spec,ic){ const T=FS.tod, tm=W.time; if(spec!==undefined&&spec!==null)tm.spec=spec; if(ic)tm.ic=ic;
  const p=T.place(tm.ic||T.nearest(origin.lat,origin.lon)); tm.ms=T.instant(tm.spec,p); tm.place=p; applySky(true); };
// sim seconds passed (called while flying)
W.timeTick=function(dt){ const tm=W.time; if(tm.spec==='now')tm.ms=Date.now(); else tm.ms+=dt*1000; const now=performance.now(); if(now-tm.last>1000)applySky(false); };
W.clock=function(){ const tm=W.time, T=FS.tod, p=T.place(T.nearest(S.lat||origin.lat,S.lon||origin.lon))||tm.place; return {ms:tm.ms,place:p,label:T.fmt(tm.ms,p),spec:tm.spec}; };
let skyKey='', envT=0, envHor=-1;
W.applySky=()=>applySky(false);
function applySky(force){ if(!sky)return; const T=FS.tod, tm=W.time; tm.last=performance.now();
  const lat=S.d?S.lat:origin.lat, lon=S.d?S.lon:origin.lon, st=T.state(tm.ms,lat,lon), raw=T.look(st), lk=FS.wx?FS.wx.grade(raw):raw; W.sky=st; W.look=lk; W.lookRaw=raw;
  const night=st.el<-5, key=T.bucket(st.el); W.todKey=key; FS.night=night; W.tod={vis:lk.vis,night,top:new THREE.Color().setRGB(...lk.top).getHex(),hor:new THREE.Color().setRGB(...lk.hor).getHex()};
  const U=sky.material.uniforms; U.top.value.setRGB(...lk.top); U.hor.value.setRGB(...lk.hor); U.sunC.value.setRGB(...(night?[0.13,0.2,0.33]:lk.sunC));
  scene.fog.color.setRGB(...lk.fog);
  if(W.cz){ renderer.setClearColor(0x000000,0); FS.cz.setSky(tm.ms,st,lk); } else renderer.setClearColor(_c1.setRGB(...lk.fog),1);
  sun.intensity=lk.sun; sun.color.setRGB(...lk.sunC); hemi.intensity=lk.hemi; amb.intensity=lk.amb; FS.fgPlane&&FS.fgPlane.setLight&&FS.fgPlane.setLight(lk.sun);
  // light on the plane: the sun, or the moon (or a high soft light) once the sun is down
  let el=st.el, az=st.az; if(el<-4){ if(st.moon&&st.moon.el>8){ el=st.moon.el; az=st.moon.az; } else { el=35; az=200; } } else el=Math.max(2,el);
  const e=el*DEG,a=az*DEG; W.sunDir=new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const s=st.el*DEG; U.sunDir.value.set(Math.sin(st.az*DEG)*Math.cos(s),Math.sin(s),-Math.cos(st.az*DEG)*Math.cos(s));
  clouds.forEach(c=>c.material.color.setRGB(...lk.cloud.map(v=>Math.max(v,0.12))));
  if(force||key!==skyKey){ skyKey=key;
    for(const k2 in airportGroups){const g=airportGroups[k2];if(g.userData.lights)g.userData.lights.forEach(p=>{p.material.opacity=night?1:0.55;p.material.size=night?4:2.5;});}
    scene.traverse(o=>{ if(o.isInstancedMesh&&o.userData.cityLights)o.material.emissive.set(night?0x2a2418:0x000000); }); }
  // reflections on the plane: rebuilt when the sky has changed enough (it is a little slow)
  const now=performance.now(); if(force||(now-envT>8000&&Math.abs(W.tod.hor-envHor)>0)){ envT=now; envHor=W.tod.hor; fgEnv(W.tod); }
}

/* ---------- clouds ---------- */
let clouds=[]; let cloudGroup;
function buildClouds(){ cloudGroup=new THREE.Group(); scene.add(cloudGroup); const tex=cloudTex(); const r=rng('cl');
  for(let i=0;i<140;i++){ const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0.85,fog:true}); const s=new THREE.Sprite(m); const sz=600+r()*1500; s.scale.set(sz*1.6,sz*0.6,1); s.userData={x:(r()-0.5)*40000,z:(r()-0.5)*40000,y:0,j:r()}; cloudGroup.add(s); clouds.push(s);} }
// weather.js sets how many cumulus (classic scenery sprites) and their base above the ground
W.setCloudCount=function(n,base){ clouds.forEach((c,i)=>{c.visible=i<n;}); W.cloudBase=(base||1200)+300; };
W.setWeather=function(k){ if(!FS.wx)return; if(k==='live'&&FS.lwx){ if(FS.lwx.dep||FS.lwx.arr)FS.lwx.setSky(FS.lwx.side||'dep'); else FS.wx.set('few'); } else FS.wx.set(k); };


/* ---------- terrain mesh (non-uniform grid around the aircraft) ---------- */
const TN=96, TEXT=420000; let tCentre={x:1e9,z:1e9,lat:0,ver:-1,a:0};
function buildTerrainMesh(){
  const n=TN*2+1, geo=new THREE.BufferGeometry(); const pos=new Float32Array(n*n*3), col=new Float32Array(n*n*3), uv=new Float32Array(n*n*2);
  const idx=[]; for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){ const a=j*n+i,b=a+1,c=a+n,d=c+1; idx.push(a,c,b,b,c,d); }
  geo.setIndex(idx); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.BufferAttribute(col,3)); geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:groundTex,vertexColors:true})); m.receiveShadow=true; m.frustumCulled=false; return m;
}
const _c3=[0,0,0];
function gridCoord(i,a){ const u=i/TN, au=Math.abs(u); return Math.sign(u)*(a*TN*au+(TEXT-a*TN)*Math.pow(au,4)); }
function rebuildTerrain(cx,cz,a){
  const g=ground.geometry, P=g.attributes.position.array, Cc=g.attributes.color.array, U=g.attributes.uv.array; const n=TN*2+1; const T=FS.terrain;
  const xs=new Float32Array(n); for(let i=0;i<n;i++)xs[i]=gridCoord(i-TN,a);
  const coslat=Math.cos(origin.lat*DEG); const kx=111320*coslat, ky=110950; const RE=6371000;
  for(let j=0;j<n;j++){ const z=cz+xs[j]; for(let i=0;i<n;i++){ const x=cx+xs[i]; const k=j*n+i;
    const lat=origin.lat-z/ky, lon=origin.lon+x/kx; const s=T.sample(lat,lon); let h=s.water>0.5?Math.max(0,s.h):s.h; if(s.water>0.5&&s.water<0.98)h=Math.max(0,h-3*s.water);
    const dd=Math.hypot(xs[i],xs[j]); const drop=dd>30000?(dd-30000)*(dd-30000)/(2*RE):0;
    P[k*3]=x;P[k*3+1]=h-drop;P[k*3+2]=z; T.color(lat,lon,s,_c3); Cc[k*3]=_c3[0];Cc[k*3+1]=_c3[1];Cc[k*3+2]=_c3[2];
    U[k*2]=lon*kx/1800; U[k*2+1]=lat*ky/1800; } }
  g.attributes.position.needsUpdate=true; g.attributes.color.needsUpdate=true; g.attributes.uv.needsUpdate=true; g.computeVertexNormals(); g.computeBoundingSphere();
}
W.terrainTick=function(ap,force){ const T=FS.terrain; if(!T||!T.ready)return; const agl=Math.max(0,S.alt-(S.d?S.d.gElev:0)); const a=Math.max(120,Math.min(1500,agl*0.12+80)); const th=Math.max(800,agl*0.4);
  if(force||T.version!==tCentre.ver||Math.abs(origin.lat-tCentre.lat)>1e-9||Math.abs(origin.lon-tCentre.lon)>1e-9||Math.hypot(ap.x-tCentre.x,ap.z-tCentre.z)>th||Math.abs(a-tCentre.a)>tCentre.a*0.5){
    const cx=Math.round(ap.x/200)*200, cz=Math.round(ap.z/200)*200; rebuildTerrain(cx,cz,a); tCentre={x:cx,z:cz,lat:origin.lat,lon:origin.lon,ver:T.version,a}; } };


/* ---------- landmarks ---------- */
const lmLoaded={}; let lmT=0;
function lmGround(l){ const T=FS.terrain; return T&&T.ready?T.height(l.lat,l.lon):0; }
W.landmarkTick=function(ap,force){ const LM=FS.landmarks; if(!LM)return; const now=performance.now(); if(!force&&now-lmT<500)return; lmT=now;
  const coslat=Math.cos(origin.lat*DEG);
  for(const l of LM.list){ const dx=(l.lon-S.lon)*111320*Math.cos(S.lat*DEG), dz=(l.lat-S.lat)*110950; const d=Math.hypot(dx,dz); const lim=l.t==='fuji'?220000:70000;
    let g=lmLoaded[l.id];
    if(d<lim&&!g){ g=LM.build(l); g.userData.l=l; g.userData.ground=g.userData.absolute?0:lmGround(l); scene.add(g); lmLoaded[l.id]=g; g.traverse(o=>{ if(o.isMesh&&FS.night&&o.material.emissive){ o.material=o.material.clone(); o.material.emissive.set(o.userData.cityLights||o.isInstancedMesh?0x2a2418:0x151515); } }); }
    else if(d>lim*1.3&&g){ scene.remove(g); g.traverse(o=>{if(o.geometry)o.geometry.dispose();}); delete lmLoaded[l.id]; continue; }
    if(g){ const p=W.toLocal(l.lat,l.lon,0); const dd=Math.hypot(p.x-ap.x,p.z-ap.z); const drop=dd>30000?(dd-30000)*(dd-30000)/(2*6371000):0; if(force||W.cz||g.userData.gv!==FS.terrain.version){ g.userData.ground=g.userData.absolute?0:lmGround(l); g.userData.gv=FS.terrain.version; } g.position.set(p.x,g.userData.ground-drop,p.z); g.userData.dist=d; }
  }
};
W.landmarksVisible=function(){ return Object.values(lmLoaded); };
// Top of the landmark models at a point (flight-model metres), for Explore's low-flying guard: a ray straight down.
// which = 'all' (classic scenery) or 'keep' (only the models still drawn over Cesium's standard buildings).
const _rc=new THREE.Raycaster(), _rdn=new THREE.Vector3(0,-1,0), _ro=new THREE.Vector3();
W.modelTop=function(lat,lon,which){ const p=W.toLocal(lat,lon,0), objs=[];
  for(const k in lmLoaded){ const g=lmLoaded[k], l=g.userData.l; if(which==='keep'&&!CZ_KEEP[l.t])continue; const dx=g.position.x-p.x, dz=g.position.z-p.z; if(dx*dx+dz*dz<4e6)objs.push(g); }
  if(!objs.length)return undefined; _ro.set(p.x,9000,p.z); _rc.set(_ro,_rdn); _rc.far=12000; _rc.camera=FS.camera;
  let hits; try{ hits=_rc.intersectObjects(objs,true); }catch(e){ return undefined; }
  for(const h of hits){ const o=h.object; if(o.isMesh&&!o.isSprite)return h.point.y; } return undefined; };
W.clearLandmarks=function(){ for(const k in lmLoaded){ scene.remove(lmLoaded[k]); delete lmLoaded[k]; } };

/* ---------- buildings and trees scattered from the land-use map ---------- */
let scat=null, scatC={x:1e9,z:1e9,ver:-1,lat:0};
function initScatter(){ const bg=new THREE.BoxGeometry(1,1,1); bg.translate(0,0.5,0); const b=new THREE.InstancedMesh(bg,new THREE.MeshLambertMaterial({color:0xffffff}),22000); b.frustumCulled=false; b.userData.cityLights=true;
  const tg=new THREE.ConeGeometry(4,12,5); tg.translate(0,6,0); const t=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({color:0xffffff}),5000); t.frustumCulled=false; const rg=new THREE.ConeGeometry(1,1,4,1); rg.rotateY(Math.PI/4); rg.translate(0,0.5,0); const r=new THREE.InstancedMesh(rg,new THREE.MeshLambertMaterial({color:0xffffff}),20000); r.frustumCulled=false; const gs=new THREE.Shape(); gs.moveTo(-0.5,0); gs.lineTo(0,1); gs.lineTo(0.5,0); gs.lineTo(-0.5,0); const gg=new THREE.ExtrudeGeometry(gs,{depth:1,bevelEnabled:false}); gg.translate(0,0,-0.5); const g2=new THREE.InstancedMesh(gg,new THREE.MeshLambertMaterial({color:0xffffff}),20000); g2.frustumCulled=false; for(const m of [b,t,r,g2])m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(m.count*3).fill(1),3); scene.add(b); scene.add(t); scene.add(r); scene.add(g2); scat={b,t,r,g:g2}; if(FS.night)b.material.emissive.set(0x2a2418); }
function hash(x,z){ let h=(Math.imul(x|0,73856093)^Math.imul(z|0,19349663))>>>0; h=Math.imul(h^(h>>>13),1274126177)>>>0; return (h>>>0)/4294967296; }
function rebuildScatter(cx,cz){ const T=FS.terrain; const kx=111320*Math.cos(origin.lat*DEG), ky=110950; const mt=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),pp=new THREE.Vector3(),col=new THREE.Color(); const pal=[0x9a948a,0x8d9094,0xa49c8e,0x7d8287,0x8a7f72,0xb0aaa0,0x9b5a48,0xa8644e,0x6f7378];
  const oe=origin.lon*kx, on=origin.lat*ky; let nb=0, nt=0, nr=0, ng=0; const cbd=[]; for(const l of (FS.landmarks&&FS.landmarks.list)||[]){ if(l.s)continue; const lx=(l.lon-origin.lon)*kx, lz=-(l.lat-origin.lat)*ky; if(Math.hypot(lx-cx,lz-cz)<12000)cbd.push([lx,lz]); } const nearCbd=(x,z)=>cbd.some(c=>Math.hypot(c[0]-x,c[1]-z)<2600); const wallPal=[0xa5644a,0xb87a5c,0xe8dcc0,0xf1efe8,0xd8d0c2,0xcfc3ae,0xc9b9a4,0xb8c4a6]; const SBc=FS.suburb&&FS.suburb.covers; const roofPal=[0xa8553b,0x9a4a34,0x5e6266,0x3d4d5c,0x6a6e72,0x8c4636]; const B=22000, TT=5000; const st=75, R=5200;
  for(let gz=-R;gz<=R&&(nb<B);gz+=st){ for(let gx=-R;gx<=R&&nb<B;gx+=st){ const wx=cx+gx, wz=cz+gz; const ix=Math.round((wx+oe)/st), iz=Math.round((wz-on)/st); const r1=hash(ix,iz), r2=hash(iz+7,ix-3);
      const x=ix*st-oe+(r1-0.5)*st*0.6, z=iz*st+on+(r2-0.5)*st*0.6; const lat=origin.lat-z/ky, lon=origin.lon+x/kx; const s=T.sample(lat,lon); if(s.water>0.3||s.flat>0.98)continue;
      if(s.urban>0.5&&r1<0.9){ if(SBc&&SBc(lat,lon))continue; const Y=new THREE.Vector3(0,1,0); const inCbd=nearCbd(x,z); const tw=hash(ix+11,iz+5);
        if(tw<(inCbd?0.45:0.012)){ const tall=hash(ix+2,iz+8); const h=inCbd?14+Math.pow(tall,2)*70:10+tall*14; const w=14+r2*18, d=w*(0.7+hash(ix,iz+9)*0.6); q.setFromAxisAngle(Y,hash(ix-1,iz)*0.5); sc.set(w,h+2.5,d); pp.set(x,s.h-2.5,z); mt.compose(pp,q,sc); scat.b.setMatrixAt(nb,mt); col.set(pal[(hash(ix+3,iz+1)*pal.length)|0]); scat.b.setColorAt(nb,col); nb++; }
        else if(Math.abs(gx)<3800&&Math.abs(gz)<3800){ const rot=Math.round(hash(ix-1,iz)*4)*Math.PI/2+(hash(ix,iz-1)-0.5)*0.5; q.setFromAxisAngle(Y,rot); const ax=Math.cos(rot), az=-Math.sin(rot); const gable=hash(ix+7,iz+3)<0.45; const n=hash(ix+4,iz+6)<0.3?2:3;
          for(let k=0;k<n&&nb<B-1;k++){ const hk=hash(ix*3+k,iz*5-k); const w=10+hk*4, d=9+hash(ix-k,iz+k)*4, two=hk>0.8; const wh=two?8.4:5.6; const off=(k-(n-1)/2)*19+(hk-0.5)*3; const hx=x+ax*off, hz=z+az*off;
            sc.set(w,wh,d); pp.set(hx,s.h-2.5,hz); mt.compose(pp,q,sc); scat.b.setMatrixAt(nb,mt); col.set(wallPal[(hash(ix+k,iz+3)*wallPal.length)|0]); scat.b.setColorAt(nb,col); nb++;
            const rh=2.8+w*0.12; const rc=roofPal[(hash(ix+5,iz+2+k)*roofPal.length)|0]; pp.set(hx,s.h-2.5+wh,hz);
            if(gable&&ng<20000){ sc.set(w+1.4,rh,d+1.4); mt.compose(pp,q,sc); scat.g.setMatrixAt(ng,mt); col.set(rc); scat.g.setColorAt(ng,col); ng++; }
            else if(nr<20000){ sc.set(w*0.74+1.2,rh,d*0.74+1.2); mt.compose(pp,q,sc); scat.r.setMatrixAt(nr,mt); col.set(rc); scat.r.setColorAt(nr,col); nr++; } } } }
      else if(s.urban<0.2&&nt<TT&&Math.abs(gx)<4500&&Math.abs(gz)<4500){ T.color(lat,lon,s,_c3); const green=_c3[1]-(_c3[0]+_c3[2])/2; const dens=Math.max(0,Math.min(1,green*25+0.15)); if(r2<dens*0.9){ for(let k=0;k<2&&nt<TT;k++){ const tx=x+(hash(ix+k,iz)-0.5)*60, tz=z+(hash(ix,iz+k)-0.5)*60; const sz=0.8+hash(ix+k*5,iz)*0.9; sc.set(sz*1.4,sz*(1+hash(ix,iz+k*3)),sz*1.4); pp.set(tx,s.h-0.5,tz); q.identity(); mt.compose(pp,q,sc); scat.t.setMatrixAt(nt,mt); col.setRGB(0.18+_c3[0]*0.5,0.3+_c3[1]*0.5,0.15+_c3[2]*0.3); scat.t.setColorAt(nt,col); nt++; } } }
  } }
  scat.b.count=nb; scat.t.count=nt; scat.r.count=nr; scat.g.count=ng; scat.g.instanceMatrix.needsUpdate=true; if(scat.g.instanceColor)scat.g.instanceColor.needsUpdate=true; scat.r.instanceMatrix.needsUpdate=true; if(scat.r.instanceColor)scat.r.instanceColor.needsUpdate=true; scat.b.instanceMatrix.needsUpdate=true; scat.t.instanceMatrix.needsUpdate=true; if(scat.b.instanceColor)scat.b.instanceColor.needsUpdate=true; if(scat.t.instanceColor)scat.t.instanceColor.needsUpdate=true;
}
W.scatterTick=function(ap){ const T=FS.terrain; if(!T||!T.ready)return; if(!scat)initScatter(); const agl=S.alt-(S.d?S.d.gElev:0); scat.b.visible=scat.t.visible=scat.r.visible=scat.g.visible=agl<6000; if(FS.suburb)FS.suburb.tick(ap,W._dt||0.016);
  if(agl>6000)return; if(T.version!==scatC.ver||Math.abs(origin.lat-scatC.lat)>1e-9||Math.abs(origin.lon-scatC.lon)>1e-9||Math.hypot(ap.x-scatC.x,ap.z-scatC.z)>1500||W.scatterDirty){ W.scatterDirty=false; const cx=Math.round(ap.x/500)*500, cz=Math.round(ap.z/500)*500; rebuildScatter(cx,cz); scatC={x:cx,z:cz,ver:T.version,lat:origin.lat,lon:origin.lon}; } };


let fg=null, mini=null;
function attachFG(root){ const A=W.aircraft; const keep=new Set(); A.traverse(o=>{ if(o.name==='cockpit')o.traverse(c=>keep.add(c)); });
  A.traverse(o=>{ if(o.isMesh&&!keep.has(o))o.visible=false; }); fg=root; A.add(fg);
  mini=fg.clone(); mini.name='fgMini'; const k=0.307; mini.scale.setScalar(k); mini.position.copy(fg.position).multiplyScalar(k); mini.position.y-=3.5*(1-k); mini.visible=false; A.add(mini);
  W.fgOn=true; if(W.tod)fgEnv(W.tod); if(W._acWant&&W._acWant!==root.userData.ac)W.setAircraft(W._acWant); }
// switch the FlightGear exterior (and the flight deck inside it) to another type
W.setAircraft=function(id){ W._acWant=id; if(!fg||!FS.fgPlane)return; FS.fgPlane.load(id).then(root=>{ if(W._acWant!==id||root===fg)return; const A=W.aircraft;
  const DK=FS.fgDeck; A.remove(fg); if(mini)A.remove(mini); fg=root; FS.fgPlane.group=root; A.add(fg); if(DK&&DK.use)DK.use(id);
  mini=fg.clone(); mini.name='fgMini'; const k=0.307; mini.scale.setScalar(k); mini.position.copy(fg.position).multiplyScalar(k); mini.position.y-=3.5*(1-k); mini.visible=false; A.add(mini);
  if(DK&&DK.group)fg.add(DK.group); if(W.tod)fgEnv(W.tod);
  // landing light: below the nose on the long 777, so its beam can't light the flight deck from behind
  const ll=A.userData.landSpot; if(ll){ const big=id==='B77W'||id==='B789'||id==='A333'||id==='B748'||id==='A388'||id==='A359'; ll.position.set(0,big?-3.6:-1.4,big?-31:-4); ll.target.position.set(0,-12-(big?2:0),-300); }
  const tl=A.userData.taxiLight; if(tl){ const big=id==='B77W'||id==='B789'||id==='A333'||id==='B748'||id==='A388'||id==='A359'; tl.position.set(0,big?-2.4:-0.6,big?-19:-0.2); tl.target.position.set(0,big?-6:-3,big?-80:-60); } }).catch(e=>console.warn('type model failed',e)); };
function fgEnv(t){ if(fg&&renderer)FS.fgPlane.envFor(renderer,t.top,t.night?0x0c1628:t.hor,t.night?0x05070a:0x4d5a44); }
// Explore a city flies a small copy of the FlightGear A320neo. Until that model has loaded (or if it can't),
// the simple built-in A320 model is shown at full size.
W.setKids=function(on){ W.kids=on; if(mini)mini.visible=false; };
function kidsVisibility(ext){ if(fg){ fg.visible=false; mini.visible=ext; FS.fgPlane.animate(mini,S.gearPos,S.eng[0]&&S.eng[0].n1,S.eng[1]&&S.eng[1].n1,W._dt||0); return; }
  const b=W.aircraft.getObjectByName('body'); if(b)b.visible=ext; }

/* ---------- floating origin ---------- */
W.setOrigin=function(lat,lon){ origin.lat=lat;origin.lon=lon; for(const k in airportGroups)placeAirport(airportGroups[k]); };
W.toLocal=function(lat,lon,alt){const p=enu(origin.lat,origin.lon,lat,lon);return new THREE.Vector3(p.e,alt,-p.n);};
function placeAirport(g){const a=g.userData.ap;const p=W.toLocal(a.lat,a.lon,0);g.position.set(p.x,0,p.z);}

/* ---------- airports ---------- */
function runwayTexture(r,L,wid){
  const H=4096,Wd=128; const c=canvas(Wd,H),g=c.getContext('2d'); const ppm=H/L, ppx=Wd/wid; const rr=rng(r.le+r.he);
  g.fillStyle='#3d3f42';g.fillRect(0,0,Wd,H);
  for(let i=0;i<9000;i++){g.fillStyle='rgba('+(rr()<0.5?'255,255,255':'0,0,0')+','+rr()*0.06+')';g.fillRect(rr()*Wd,rr()*H,2,2);}
  // rubber deposits
  for(const end of [0,1]){ for(let i=0;i<400;i++){ const y=end?(150+rr()*700)*ppm:H-(150+rr()*700)*ppm; g.fillStyle='rgba(15,15,15,'+rr()*0.25+')'; g.fillRect(Wd/2+(rr()-0.5)*Wd*0.35,y,3+rr()*6,8+rr()*30); } }
  g.fillStyle='#e9e9e9';
  // edge lines
  g.fillRect(2,0,Math.max(2,0.9*ppx),H); g.fillRect(Wd-2-Math.max(2,0.9*ppx),0,Math.max(2,0.9*ppx),H);
  // centreline 30 m dash, 20 m gap
  for(let y=380;y<L-380;y+=50){g.fillRect(Wd/2-0.45*ppx,H-(y+30)*ppm,0.9*ppx,30*ppm);}
  const ends=[{id:r.le,disp:r.led*FT,at:0},{id:r.he,disp:r.hed*FT,at:1}];
  for(const e of ends){
    g.save(); if(e.at===1){g.translate(Wd,0);g.scale(-1,1);g.translate(0,0);g.translate(0,H);g.scale(1,-1);} // flip for far end
    const base=H-(e.disp)*ppm; // threshold
    if(e.disp>0){ g.fillStyle='#e9e9e9'; for(let y=20;y<e.disp-10;y+=40){ g.fillRect(Wd/2-0.45*ppx,H-(y+20)*ppm,0.9*ppx,20*ppm); } g.fillRect(4,base-1.8*ppm,Wd-8,1.8*ppm); }
    // piano keys
    const n=wid>=45?12:wid>=30?8:6; const kw=1.8*ppx, gap=(Wd-10-n*kw)/(n+1);
    g.fillStyle='#ececec'; for(let i=0;i<n;i++){ if(i===n/2||i===n/2-1){} g.fillRect(5+gap+(i)*(kw+gap)+(i>=n/2?gap*0.6:0)-(i<n/2?gap*0.3:0),base-(6+30)*ppm,kw,30*ppm); }
    // designator
    const des=e.id.replace(/^0/,''); g.save(); g.translate(Wd/2,base-(6+30+12+9)*ppm); g.scale(ppx*0.9,ppm*1.0); g.font='bold 9px "DejaVu Sans", sans-serif'; g.textAlign='center';g.textBaseline='middle';
    const m=des.match(/^(\d+)([LRC]?)$/); if(m){ if(m[2]){g.fillText(m[2],0,-8);g.fillText(m[1],0,6);} else g.fillText(m[1],0,0);} else g.fillText(des,0,0); g.restore();
    // aiming point (400 m) and TDZ marks
    g.fillStyle='#ececec'; const ap=400; g.fillRect(Wd/2-0.5*ppx-9*ppx-6*ppx,base-(ap+50)*ppm,6*ppx,50*ppm); g.fillRect(Wd/2+0.5*ppx+9*ppx,base-(ap+50)*ppm,6*ppx,50*ppm);
    for(const tz of [150,300,600,750,900]){ const bars=tz<300?3:tz<=600?2:1; for(let b=0;b<bars;b++){ for(const s of [-1,1]){ const x=Wd/2+s*(9*ppx+b*2.4*ppx)+(s<0?-1.8*ppx:0); g.fillRect(x,base-(tz+22.5)*ppm,1.8*ppx,22.5*ppm); } } }
    g.restore();
  }
  const t=new THREE.CanvasTexture(c); t.anisotropy=16; return t;
}
function buildAirport(ap){
  if(airportGroups[ap.icao])return airportGroups[ap.icao];
  const g=new THREE.Group(); g.userData.ap=ap; const r=rng(ap.icao); const elev=ap.elev*FT; g.userData.lights=[]; g.userData.papi=[];
  const center=(la,lo,h)=>{const p=enu(ap.lat,ap.lon,la,lo);return new THREE.Vector3(p.e,h,-p.n);};
  const tarmac=new THREE.MeshLambertMaterial({color:0x56595c}); const concrete=new THREE.MeshLambertMaterial({color:0x8d8f8e});
  const lightPos=[],lightCol=[]; const addL=(v,c)=>{lightPos.push(v.x,v.y,v.z);lightCol.push(c[0],c[1],c[2]);};
  const WHITE=[1,1,0.92],GREEN=[0.2,1,0.3],RED=[1,0.15,0.1],AMBER=[1,0.7,0.2],BLUE=[0.3,0.5,1];
  const rwInfo=[];
  for(const rw of ap.rw){
    const L=dist(rw.lea,rw.leo,rw.hea,rw.heo); if(L<500)continue;
    const a=center(rw.lea,rw.leo,0), b=center(rw.hea,rw.heo,0); const mid=a.clone().add(b).multiplyScalar(0.5);
    const hdg=sim.brg(rw.lea,rw.leo,rw.hea,rw.heo); const dir=new THREE.Vector3(Math.sin(hdg*DEG),0,-Math.cos(hdg*DEG)); const right=new THREE.Vector3(Math.cos(hdg*DEG),0,Math.sin(hdg*DEG));
    const y=elev;
    const geo=new THREE.PlaneGeometry(rw.w,L); geo.rotateX(-Math.PI/2); geo.rotateY(-hdg*DEG);
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:runwayTexture(rw,L,rw.w),polygonOffset:true,polygonOffsetFactor:-4})); m.position.set(mid.x,y+0.05,mid.z); m.receiveShadow=true; g.add(m);
    // shoulders / blast pads
    const sh=new THREE.Mesh(new THREE.PlaneGeometry(rw.w+16,L+120).rotateX(-Math.PI/2).rotateY(-hdg*DEG),new THREE.MeshLambertMaterial({color:0x6b6c66,polygonOffset:true,polygonOffsetFactor:-2})); sh.position.set(mid.x,y+0.02,mid.z); sh.receiveShadow=true; g.add(sh);
    // parallel taxiway + connectors
    const side=(r()<0.5?1:-1); const off=rw.w/2+170;
    const tw=new THREE.Mesh(new THREE.PlaneGeometry(23,L*0.95).rotateX(-Math.PI/2).rotateY(-hdg*DEG),tarmac); tw.position.copy(mid).addScaledVector(right,side*off); tw.position.y=y+0.03; tw.receiveShadow=true; g.add(tw);
    for(let s=-0.45;s<=0.46;s+=0.15){ const c=new THREE.Mesh(new THREE.PlaneGeometry(off,23).rotateX(-Math.PI/2).rotateY(-hdg*DEG),tarmac); c.position.copy(mid).addScaledVector(dir,s*L).addScaledVector(right,side*off/2); c.position.y=y+0.03; g.add(c); }
    rwInfo.push({mid,dir,right,hdg,L,side,off,y});
    // edge lights every 60 m, centreline every 30 m, threshold/end
    for(let s=0;s<=L;s+=60){ for(const k of [-1,1]){ const p=a.clone().addScaledVector(dir,s).addScaledVector(right,k*(rw.w/2+1)); p.y=y+0.4; addL(p,(s>L-600)?AMBER:WHITE); } }
    for(let s=30;s<L;s+=30){ const p=a.clone().addScaledVector(dir,s); p.y=y+0.2; const toEnd=L-s; addL(p,toEnd<300?RED:(toEnd<900&&(s/30)%2?RED:WHITE)); }
    for(const [o,d0,dsp] of [[a,1,rw.led*FT],[b,-1,rw.hed*FT]]){ const dd=dir.clone().multiplyScalar(d0); const thr=o.clone().addScaledVector(dd,dsp);
      for(let k=-rw.w/2;k<=rw.w/2;k+=3){ const p=thr.clone().addScaledVector(right,k); p.y=y+0.3; addL(p,GREEN); const q=o.clone().addScaledVector(right,k).addScaledVector(dd,-1); q.y=y+0.3; addL(q,RED); }
      // approach lighting (ALSF-style) 900 m
      for(let s=30;s<=900;s+=30){ const c0=thr.clone().addScaledVector(dd,-s); for(let k=-2;k<=2;k++){ const p=c0.clone().addScaledVector(right,k*1.2); p.y=y+1+s*0.002; addL(p,WHITE);} if(s===300){for(let k=-15;k<=15;k+=1.5){const p=c0.clone().addScaledVector(right,k);p.y=y+1.5;addL(p,WHITE);}} }
      // PAPI: left side, 300 m from threshold
      const papiBase=thr.clone().addScaledVector(dd,300).addScaledVector(right,-d0*0+(-1)*(d0>0?1:1)*(rw.w/2+15)*(d0>0?1:-1));
      const units=[]; for(let i=0;i<4;i++){ const pos=papiBase.clone().addScaledVector(right,(d0>0?-1:1)*i*9); pos.y=y+0.8; const mm=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.2,1.2),new THREE.MeshBasicMaterial({color:0xffffff})); mm.position.copy(pos); g.add(mm); const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:false})); sp.scale.set(0.012,0.012,1); sp.position.copy(pos).add(new THREE.Vector3(0,0.5,0)); g.add(sp); mm.userData.cz=sp.userData.cz='keep'; units.push({mesh:mm,sprite:sp,angle:[3.5,3.17,2.83,2.5][i]}); }
      g.userData.papi.push({units,pos:papiBase.clone().setY(y),dir:dd.clone()});
    }
  }
  if(lightPos.length){ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(lightPos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(lightCol,3));
    const pm=new THREE.PointsMaterial({size:2.5,sizeAttenuation:false,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,opacity:0.6,blending:THREE.AdditiveBlending,fog:false}); const pts=new THREE.Points(geo,pm); pts.userData.cz='lowlight'; g.add(pts); g.userData.lights.push(pts); }
  // terminal area next to the longest runway
  const main=rwInfo.sort((p,q)=>q.L-p.L)[0];
  if(main){ const {mid,dir,right,hdg,L,side,off,y}=main; const tOff=off+260;
    const apron=new THREE.Mesh(new THREE.PlaneGeometry(320,L*0.45).rotateX(-Math.PI/2).rotateY(-hdg*DEG),concrete); apron.position.copy(mid).addScaledVector(right,side*tOff); apron.position.y=y+0.04; apron.receiveShadow=true; g.add(apron);
    const termMat=new THREE.MeshLambertMaterial({color:0xb7bcc0}); const glass=new THREE.MeshLambertMaterial({color:0x4d6a80});
    const term=new THREE.Mesh(new THREE.BoxGeometry(110,22,L*0.38),termMat); term.rotation.y=-hdg*DEG; term.position.copy(mid).addScaledVector(right,side*(tOff+200)); term.position.y=y+11; term.castShadow=true;term.receiveShadow=true; g.add(term);
    const gl2=new THREE.Mesh(new THREE.BoxGeometry(112,6,L*0.382),glass); gl2.rotation.y=-hdg*DEG; gl2.position.copy(term.position); gl2.position.y=y+15; g.add(gl2);
    for(let k=-3;k<=3;k++){ const pier=new THREE.Mesh(new THREE.BoxGeometry(150,12,24),termMat); pier.rotation.y=-hdg*DEG; pier.position.copy(mid).addScaledVector(right,side*(tOff+60)).addScaledVector(dir,k*L*0.055); pier.position.y=y+6; pier.castShadow=true; g.add(pier); }
    const tower=new THREE.Group(); const sh=new THREE.Mesh(new THREE.CylinderGeometry(4,6,60,12),termMat); sh.position.y=30; tower.add(sh); const cab=new THREE.Mesh(new THREE.CylinderGeometry(9,7,8,12),glass); cab.position.y=64; tower.add(cab); const cap=new THREE.Mesh(new THREE.CylinderGeometry(10,10,1.5,12),termMat); cap.position.y=69; tower.add(cap);
    tower.position.copy(mid).addScaledVector(right,side*(tOff+120)).addScaledVector(dir,L*0.3); tower.position.y=y; g.add(tower);
    for(let k=0;k<4;k++){ const h=new THREE.Mesh(new THREE.BoxGeometry(70,24,80),new THREE.MeshLambertMaterial({color:0x9aa3a8})); h.rotation.y=-hdg*DEG; h.position.copy(mid).addScaledVector(right,side*(tOff+120)).addScaledVector(dir,-L*0.32+k*90); h.position.y=y+12; h.castShadow=true; g.add(h); }
  }

  g.userData.elev=elev; airportGroups[ap.icao]=g; scene.add(g); placeAirport(g); return g;
}
W.loadAirports=function(list){ if(FS.cz&&FS.cz.airports)FS.cz.airports(list.map(ic=>sim.APT[ic])); for(const k in airportGroups){ if(!list.includes(k)){ scene.remove(airportGroups[k]); delete airportGroups[k]; } } W.city=[]; for(const ic of list){ const g=buildAirport(sim.APT[ic]); g.traverse(o=>{if(o.isInstancedMesh&&o.geometry.type==='BoxGeometry')W.city.push(o);}); } if(W.tod)applySky(true); };

/* ---------- exterior A320neo ---------- */
function loft(sections,af,mat){
  // sections: [{p:Vector3 LE point, c:chord, t:thickness ratio, dir:Vector3 chord dir (default +z), up:Vector3}]
  const n=af.length, pos=[], idx=[];
  sections.forEach(s=>{ const cd=s.dir||new THREE.Vector3(0,0,1), up=s.up||new THREE.Vector3(0,1,0); for(const [x,y] of af){ pos.push(s.p.x+cd.x*x*s.c+up.x*y*s.c*s.t/0.12, s.p.y+cd.y*x*s.c+up.y*y*s.c*s.t/0.12, s.p.z+cd.z*x*s.c+up.z*y*s.c*s.t/0.12); } });
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++){ const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n; idx.push(a,c,b,b,c,d); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat); m.castShadow=true; return m;
}
const AF=(()=>{ const up=[],lo=[]; for(let i=0;i<=12;i++){ const x=(1-Math.cos(i/12*Math.PI))/2; const t=0.12/0.2*(0.2969*Math.sqrt(x)-0.126*x-0.3516*x*x+0.2843*x**3-0.1015*x**4); up.push([x,t+0.02*Math.sin(Math.PI*x)]); lo.push([x,-t*0.85+0.01*Math.sin(Math.PI*x)]); } return up.concat(lo.reverse().slice(1,-1)); })();
const AFT=(()=>{ return AF.map(([x,y])=>[x,y]); })();
function fuselageTex(){
  const Wd=2048,H=1024,c=canvas(Wd,H),g=c.getContext('2d');
  g.fillStyle='#f3f4f6';g.fillRect(0,0,Wd,H);
  // belly grey (u from 0.38 to 0.62 = bottom)
  g.fillStyle='#c9cdd2';g.fillRect(Wd*0.36,0,Wd*0.28,H);
  // cheatline (generic livery)
  g.fillStyle='#1c5f8c';g.fillRect(Wd*0.30,0,Wd*0.025,H);g.fillRect(Wd*0.675,0,Wd*0.025,H);
  g.fillStyle='#4fb3c9';g.fillRect(Wd*0.328,0,Wd*0.008,H);g.fillRect(Wd*0.664,0,Wd*0.008,H);
  // windows: v from z
  const z0=-17.6,z1=20.0; const vz=z=>(z-z0)/(z1-z0)*H;
  g.fillStyle='#22282f';
  for(let z=-12.6;z<9.4;z+=0.53){ if(Math.abs(z-1.2)<0.35||Math.abs(z+0.0)<0.3)continue; for(const u of [0.205,0.795]){ g.beginPath(); g.ellipse(u*Wd,vz(z),9,6.5,0,0,7); g.fill(); } }
  // doors
  g.strokeStyle='#8f969c';g.lineWidth=2.5;
  for(const z of [-12.9,9.9]) for(const u of [0.19,0.81]){ g.strokeRect(u*Wd-14,vz(z)-20,28,40); }
  for(const z of [0.25,1.15]) for(const u of [0.205,0.795]){ g.strokeRect(u*Wd-9,vz(z)-12,18,24); }
  // cockpit windows (dark)
  g.fillStyle='#14181d';
  for(const s of [1,-1]){ const u0=s>0?0.0:1.0; const pts=[[0.03,-15.75],[0.10,-15.85],[0.155,-15.3],[0.17,-14.6],[0.10,-14.55],[0.035,-15.05]]; g.beginPath(); pts.forEach(([u,z],i)=>{const x=(s>0?u:1-u)*Wd,y=vz(z);i?g.lineTo(x,y):g.moveTo(x,y);}); g.closePath(); g.fill(); }
  // registration-free generic marks
  g.fillStyle='#1c5f8c'; g.font='bold 30px "DejaVu Sans", sans-serif'; g.textAlign='center';
  g.save(); g.translate(0.27*Wd,vz(-4)); g.rotate(Math.PI/2); g.fillText('FLIGHTDECK',0,0); g.restore();
  g.save(); g.translate(0.73*Wd,vz(-4)); g.rotate(-Math.PI/2); g.fillText('FLIGHTDECK',0,0); g.restore();
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t;
}
function makeA320(){
  const A=new THREE.Group(); A.name='A320neo';
  const white=new THREE.MeshPhongMaterial({color:0xf2f3f5,shininess:60,specular:0x333333}); const grey=new THREE.MeshPhongMaterial({color:0xb8bec4,shininess:40}); const dark=new THREE.MeshLambertMaterial({color:0x202326}); const metal=new THREE.MeshPhongMaterial({color:0x9da3a8,shininess:90}); const tyre=new THREE.MeshLambertMaterial({color:0x151515}); const tailMat=new THREE.MeshPhongMaterial({color:0x1c5f8c,shininess:50});
  // fuselage
  const sec=[[-17.6,0.02,0.02,-0.25],[-17.35,0.55,0.6,-0.2],[-16.9,0.95,1.0,-0.12],[-16.2,1.38,1.36,-0.05],[-15.3,1.72,1.66,0],[-14.2,1.95,1.88,0],[-12.8,2.06,1.97,0],[-11,2.07,1.98,0],[9,2.07,1.98,0],[11,1.95,1.86,0.12],[13,1.62,1.55,0.42],[15,1.25,1.18,0.75],[17,0.85,0.78,1.05],[19,0.42,0.38,1.35],[20,0.12,0.1,1.5]];
  const seg=40, pos=[],uv=[],idx=[]; const z0=-17.6,z1=20;
  sec.forEach(([z,ry,rx,yc])=>{ for(let j=0;j<=seg;j++){ const a=j/seg*Math.PI*2; const x=Math.sin(a)*rx, y=Math.cos(a)*ry+yc; pos.push(x,y,z); uv.push(j/seg,1-(z-z0)/(z1-z0)); } });
  for(let i=0;i<sec.length-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+1,c=a+seg+1,d=c+1;idx.push(a,b,c,b,d,c);}
  const fg=new THREE.BufferGeometry(); fg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); fg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); fg.setIndex(idx); fg.computeVertexNormals();
  const ftex=fuselageTex(); ftex.flipY=true;
  const body=new THREE.Mesh(fg,new THREE.MeshPhongMaterial({map:ftex,shininess:60,specular:0x333333})); body.castShadow=true; body.receiveShadow=true; body.name='body'; A.add(body);
  // wing-body fairing
  const fair=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),grey); fair.scale.set(1.9,0.7,6.2); fair.position.set(0,-1.55,0.4); fair.castShadow=true; A.add(fair);
  // wings
  const wingParts=new THREE.Group(); A.add(wingParts); A.userData.flaps=[];A.userData.spoilers=[];A.userData.slats=[];A.userData.ailerons=[];
  const dih=5.1*DEG;
  const wy=x=>-1.25+(Math.abs(x)-1.9)*Math.tan(dih);
  const le=x=>{const ax=Math.abs(x);return -4.1+(ax-1.9)*Math.tan(27*DEG);};
  const chord=x=>{const ax=Math.abs(x);return ax<6.2?lerpN(6.4,4.15,(ax-1.9)/4.3):lerpN(4.15,1.55,(ax-6.2)/10.6);};
  function lerpN(a,b,t){return a+(b-a)*t;}
  for(const s of [-1,1]){
    const xs=[1.6,1.9,6.2,10,14,16.85];
    const secs=xs.map(x=>({p:new THREE.Vector3(s*x,wy(x),le(x)),c:chord(x)*0.78,t:x<6?0.15:0.11}));
    const w=loft(secs,AF,white); w.receiveShadow=true; wingParts.add(w);
    // sharklet
    const tipX=16.85, tz=le(tipX); const sh=[{p:new THREE.Vector3(s*tipX,wy(tipX),tz),c:1.4,t:0.1,up:new THREE.Vector3(s,0,0)},{p:new THREE.Vector3(s*(tipX+0.35),wy(tipX)+0.6,tz+0.55),c:1.05,t:0.08,up:new THREE.Vector3(s,0,0)},{p:new THREE.Vector3(s*(tipX+0.55),wy(tipX)+2.4,tz+1.7),c:0.5,t:0.08,up:new THREE.Vector3(s,0,0)}];
    const shark=loft(sh,AF,tailMat); wingParts.add(shark);
    // flaps (two segments) and ailerons behind the fixed wing box
    const flapSeg=[[2.0,6.2,'in'],[6.2,12.6,'out']];
    for(const [xa,xb] of flapSeg){
      const pa=new THREE.Vector3(s*xa,wy(xa)-0.05,le(xa)+chord(xa)*0.78), pb=new THREE.Vector3(s*xb,wy(xb)-0.05,le(xb)+chord(xb)*0.78);
      const hinge=new THREE.Group(); hinge.position.copy(pa); const dir=pb.clone().sub(pa); const len=dir.length(); dir.normalize(); hinge.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),dir); wingParts.add(hinge);
      const ca=chord(xa)*0.22, cb=chord(xb)*0.22;
      const fl=loft([{p:new THREE.Vector3(0,0,0),c:ca,t:0.10},{p:new THREE.Vector3(len,0,0),c:cb,t:0.10}].map(o=>({p:o.p,c:o.c,t:o.t,dir:new THREE.Vector3(0,0,1)})),AF,white);
      if(s<0){fl.scale.x=1;} hinge.add(fl); A.userData.flaps.push({hinge,mesh:fl,s});
      // spoilers (on top surface ahead of flaps)
      const ns=xa<6?2:3; for(let k=0;k<ns;k++){ const t0=k/ns,t1=(k+1)/ns; const sp=new THREE.Group(); const p0=pa.clone().lerp(pb,t0+0.02); p0.z-=chord(xa+(xb-xa)*t0)*0.18; p0.y+=0.14; sp.position.copy(p0); sp.quaternion.copy(hinge.quaternion); wingParts.add(sp);
        const m=new THREE.Mesh(new THREE.BoxGeometry(len*(t1-t0)*0.94,0.04,chord(xa+(xb-xa)*t0)*0.17),grey); m.position.set(len*(t1-t0)*0.47,0,chord(xa)*0.085); sp.add(m); A.userData.spoilers.push(sp); }
    }
    // aileron
    { const xa=12.7,xb=15.8; const pa=new THREE.Vector3(s*xa,wy(xa),le(xa)+chord(xa)*0.78), pb=new THREE.Vector3(s*xb,wy(xb),le(xb)+chord(xb)*0.78); const h=new THREE.Group(); h.position.copy(pa); const dir=pb.clone().sub(pa); const len=dir.length(); h.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),dir.normalize()); wingParts.add(h); const m=loft([{p:new THREE.Vector3(0,0,0),c:chord(xa)*0.22,t:0.08},{p:new THREE.Vector3(len,0,0),c:chord(xb)*0.22,t:0.08}],AF,white); h.add(m); A.userData.ailerons.push({h,s}); }
    // slats
    { const xa=4.0,xb=16.3; const pa=new THREE.Vector3(s*xa,wy(xa),le(xa)), pb=new THREE.Vector3(s*xb,wy(xb),le(xb)); const h=new THREE.Group(); h.position.copy(pa); const dir=pb.clone().sub(pa); const len=dir.length(); h.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),dir.normalize()); wingParts.add(h); const m=loft([{p:new THREE.Vector3(0,0,-0.05),c:chord(xa)*0.13,t:0.12},{p:new THREE.Vector3(len,0,-0.05),c:chord(xb)*0.13,t:0.12}],AF,white); h.add(m); A.userData.slats.push(h); }
    // engine (LEAP-1A, large diameter)
    const ex=s*5.75, ey=-1.95, ez=-5.4;
    const prof=[[0.0,1.02],[0.08,1.12],[0.4,1.18],[1.4,1.17],[2.6,1.05],[3.3,0.88],[3.6,0.78]];
    const nac=new THREE.Mesh(new THREE.LatheGeometry(prof.map(([z,r])=>new THREE.Vector2(r,z)),40),white); nac.rotation.x=Math.PI/2; nac.position.set(ex,ey,ez); nac.castShadow=true; A.add(nac);
    const inner=new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.0,0.5,32,1,true),dark); inner.rotation.x=Math.PI/2; inner.position.set(ex,ey,ez+0.3); inner.material.side=THREE.DoubleSide; A.add(inner);
    const fan=new THREE.Mesh(new THREE.CircleGeometry(0.98,32),new THREE.MeshLambertMaterial({color:0x2c3035})); fan.position.set(ex,ey,ez+0.5); fan.rotation.y=Math.PI; A.add(fan);
    const spin=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.6,20),metal); spin.rotation.x=-Math.PI/2; spin.position.set(ex,ey,ez+0.25); A.add(spin);
    const blades=new THREE.Group(); for(let i=0;i<18;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.92,0.02),new THREE.MeshLambertMaterial({color:0x3c4146}));b.position.y=0.5;const bg=new THREE.Group();bg.rotation.z=i/18*Math.PI*2;b.rotation.y=0.5;bg.add(b);blades.add(bg);} blades.position.set(ex,ey,ez+0.52); A.add(blades); (A.userData.fans=A.userData.fans||[]).push(blades);
    const core=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.42,1.4,24),metal); core.rotation.x=Math.PI/2; core.position.set(ex,ey,ez+4.1); A.add(core);
    const plug=new THREE.Mesh(new THREE.ConeGeometry(0.34,0.9,20),metal); plug.rotation.x=Math.PI/2; plug.position.set(ex,ey,ez+5.1); A.add(plug);
    const pylon=loft([{p:new THREE.Vector3(ex,ey+0.95,ez+0.9),c:4.6,t:0.10,up:new THREE.Vector3(1,0,0)},{p:new THREE.Vector3(ex,wy(5.75)-0.1,ez+1.6),c:5.2,t:0.10,up:new THREE.Vector3(1,0,0)}],AF,white); A.add(pylon);
  }
  // horizontal stabiliser
  for(const s of [-1,1]){ const secs=[{p:new THREE.Vector3(s*0.5,0.95,14.6),c:3.7,t:0.10},{p:new THREE.Vector3(s*6.2,1.35,14.6+5.7*Math.tan(30*DEG)),c:1.35,t:0.09}]; A.add(loft(secs,AF,white)); }
  // vertical fin
  const fin=loft([{p:new THREE.Vector3(0,1.7,12.4),c:5.9,t:0.10,up:new THREE.Vector3(1,0,0)},{p:new THREE.Vector3(0,7.7,12.4+6*Math.tan(34*DEG)),c:2.0,t:0.09,up:new THREE.Vector3(1,0,0)}],AF,tailMat); A.add(fin);
  // dorsal fairing
  const dors=loft([{p:new THREE.Vector3(0,1.8,10.8),c:2.0,t:0.12,up:new THREE.Vector3(1,0,0)},{p:new THREE.Vector3(0,2.3,12.5),c:1.2,t:0.12,up:new THREE.Vector3(1,0,0)}],AF,white); A.add(dors);
  // landing gear
  const gearGroups=[];
  function wheel(r,w){const g=new THREE.Group();const t=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,20),tyre);t.rotation.z=Math.PI/2;g.add(t);const h=new THREE.Mesh(new THREE.CylinderGeometry(r*0.55,r*0.55,w+0.02,14),metal);h.rotation.z=Math.PI/2;g.add(h);t.castShadow=true;return g;}
  for(const s of [-1,1]){ const g=new THREE.Group(); g.position.set(s*3.8,-1.4,0.95); A.add(g); const st=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,1.6,10),metal); st.position.y=-0.75; st.castShadow=true; g.add(st);
    for(const dz of [-0.35,0.35]){} for(const dx of [-0.42,0.42]){ const w=wheel(0.59,0.38); w.position.set(dx,-1.51,0); g.add(w); }
    const door=new THREE.Mesh(new THREE.BoxGeometry(0.05,1.3,1.0),white); door.position.set(s*0.2,-0.7,0); g.add(door); gearGroups.push({g,s,kind:'main'}); }
  { const g=new THREE.Group(); g.position.set(0,-1.75,-12.6); A.add(g); const st=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,1.4,10),metal); st.position.y=-0.6; g.add(st); for(const dx of [-0.22,0.22]){const w=wheel(0.38,0.24);w.position.set(dx,-1.37,0);g.add(w);} const tl=new THREE.SpotLight(0xffffff,0,600,0.35,0.5); tl.position.set(0,-0.6,-0.2); tl.target.position.set(0,-3,-60); g.add(tl); g.add(tl.target); A.userData.taxiLight=tl; gearGroups.push({g,s:0,kind:'nose'}); }
  A.userData.gear=gearGroups;
  // lights
  const mk=(c,x,y,z,size)=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));sp.position.set(x,y,z);sp.scale.set(size,size,1);A.add(sp);return sp;};
  A.userData.lights={navL:mk(0xff2020,-17.0,-0.2,-0.4,1.2),navR:mk(0x20ff40,17.0,-0.2,-0.4,1.2),tail:mk(0xffffff,0,1.4,20.1,1.0),strL:mk(0xffffff,-17.1,-0.2,-0.2,4),strR:mk(0xffffff,17.1,-0.2,-0.2,4),strT:mk(0xffffff,0,1.4,20.2,3),bcnT:mk(0xff2020,0,2.15,1,2.2),bcnB:mk(0xff2020,0,-2.2,2,2.2),landL:mk(0xffffff,-2.4,-1.35,-3.9,3),landR:mk(0xffffff,2.4,-1.35,-3.9,3)};
  const ll=new THREE.SpotLight(0xfff4e0,0,1800,0.22,0.4); ll.position.set(0,-1.4,-4); ll.target.position.set(0,-12,-300); A.add(ll); A.add(ll.target); A.userData.landSpot=ll;
  A.traverse(o=>{if(o.isMesh){o.castShadow=true;}});
  return A;
}

/* ---------- per-frame ---------- */
const _v=new THREE.Vector3();
W.update=function(camera,dt,view,inFlight){ W._dt=dt;
  // floating origin rebase
  const ap=W.toLocal(S.lat,S.lon,S.alt);
  if(Math.abs(ap.x)>6000||Math.abs(ap.z)>6000){ W.setOrigin(S.lat,S.lon); ap.copy(W.toLocal(S.lat,S.lon,S.alt)); }
  const A=W.aircraft; A.position.copy(ap); A.quaternion.copy(S.q);
  // ground follows aircraft (snap to texture tile to avoid swimming)
  if(!W.cz){ W.terrainTick(ap); W.scatterTick(ap); } W.landmarkTick(ap);
  { const alt=Math.max(0,S.alt); const t=W.tod||{vis:90000}; scene.fog.far=Math.min(380000,t.vis*(1+alt/2500)); scene.fog.near=Math.min(60000,2000+alt*3); }
  sky.position.copy(camera.position);
  // sun + shadow follow
  const sd=W.sunDir||new THREE.Vector3(0,1,0); const DKs=FS.fgDeck, tight=!!(DKs&&DKs.active&&DKs.group), sc=sun.shadow.camera;
  if(tight){ // cockpit: small, sharp shadow box round the flight deck so window frames throw real shadows on the panels
    const c=DKs.group.localToWorld(DKs.centre.clone()); sun.position.copy(c).addScaledVector(sd,20); sun.target.position.copy(c);
    if(!W._tightSh){ W._tightSh=true; sc.left=-2.6;sc.right=2.6;sc.top=2.6;sc.bottom=-2.6;sc.near=15;sc.far=25; sun.shadow.bias=-0.00005; sun.shadow.normalBias=0.004; sun.shadow.radius=3; sc.updateProjectionMatrix(); } }
  else { sun.position.copy(ap).addScaledVector(sd,200); sun.target.position.copy(ap);
    if(W._tightSh){ W._tightSh=false; sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=1;sc.far=400; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0; sun.shadow.radius=1; sc.updateProjectionMatrix(); } }
  if(FS.wx)FS.wx.tick(camera,dt,view,ap);
  // clouds wrap around aircraft
  const ge=S.d?S.d.gElev:0; const base=(W.cloudBase||1500)+ge; for(const c of clouds){ if(!c.visible)continue; const u=c.userData; let x=u.x-((ap.x%40000)+40000)%40000, z=u.z-((ap.z%40000)+40000)%40000; x=((x+20000)%40000+40000)%40000-20000; z=((z+20000)%40000+40000)%40000-20000; c.position.set(ap.x+x,base+u.j*500,ap.z+z); }
  // control surfaces
  const conf=sim.confAt(S.flap); const ud=A.userData;
  ud.flaps.forEach(f=>{f.hinge.children[0].rotation.x=conf.flap*DEG*0.9;f.hinge.children[0].position.z=conf.flap/35*0.8;f.hinge.children[0].position.y=-conf.flap/35*0.15;});
  const spl=S.spoiler+Math.max(0,-S.ctl.sx)*0; ud.spoilers.forEach((sp,i)=>{const side=sp.position.x<0?-1:1; const roll=(S.onGround?0:Math.max(0,side*S.ctl.sx)*0.6); sp.rotation.x=-(Math.max(spl,roll))*45*DEG;});
  ud.ailerons.forEach(a=>{a.h.children[0].rotation.x=(-a.s*S.ctl.sx)*15*DEG;});
  ud.slats.forEach(h=>{h.children[0].position.z=-conf.slat/27*0.35;h.children[0].position.y=-conf.slat/27*0.18;h.children[0].rotation.x=-conf.slat*DEG*0.5;});
  // gear animation
  const gp=S.gearPos; ud.gear.forEach(o=>{ if(o.kind==='main'){o.g.rotation.z=o.s*(1-gp)*Math.PI/2*0.98; o.g.visible=gp>0.02;} else {o.g.rotation.x=-(1-gp)*Math.PI/2; o.g.visible=gp>0.02;} });
  // fans
  (ud.fans||[]).forEach((f,i)=>{f.rotation.z+=dt*(S.eng[i]?S.eng[i].n1:0)*0.9;});
  // lights
  const t=performance.now()/1000, L=S.lt, lt=ud.lights; const night=FS.night;
  const sz=night?1:0.45;
  lt.navL.visible=lt.navR.visible=lt.tail.visible=L.nav>0;
  const strobeOn=(L.strobe===2||(L.strobe===1&&!S.onGround))&&(t%1.0<0.06||(t%1.0>0.12&&t%1.0<0.17)); lt.strL.visible=lt.strR.visible=lt.strT.visible=strobeOn;
  const bc=L.beacon&&(t%1.2<0.12); lt.bcnT.visible=lt.bcnB.visible=bc;
  lt.landL.visible=!!L.land[0]; lt.landR.visible=!!L.land[1]; ud.landSpot.intensity=(L.land[0]||L.land[1])&&night?2.2:0; ud.taxiLight.intensity=L.nose>0&&night?1.5:0;
  for(const k in lt)lt[k].material.opacity=sz;
  if(W.kids&&fg){ for(const k in lt)lt[k].visible=false; ud.landSpot.intensity=0; }
  // PAPI colours
  for(const k in airportGroups){ const g=airportGroups[k]; for(const p of g.userData.papi){ _v.copy(camera.position).sub(g.position).sub(p.pos); const h=_v.y; const horiz=Math.max(1,Math.hypot(_v.x,_v.z)); const ang=Math.atan2(h,horiz)/DEG; const ahead=_v.dot(p.dir)<0; for(const u of p.units){ const white=ang>u.angle; const col=white?0xffffff:0xff2a1a; u.mesh.material.color.set(col); u.sprite.material.color.set(col); u.sprite.visible=ahead&&horiz<15000; } } }
  // exterior visibility
  // Explore flies a small copy outside, but from the cockpit it uses the same real flight deck as the other modes
  const ext=view!=='cockpit'&&view!=='hud', kidsOut=W.kids&&view!=='cockpit'; if(fg){ fg.visible=!kidsOut; if(!kidsOut){ FS.fgPlane.setExterior(fg,ext); FS.fgPlane.animate(fg,S.gearPos,S.eng[0]&&S.eng[0].n1,S.eng[1]&&S.eng[1].n1,dt); } if(mini&&!kidsOut)mini.visible=false; } else A.getObjectByName('body').visible=ext; const DK=FS.fgDeck, deckOn=!!(DK&&fg&&view==='cockpit');
  if(DK&&DK.group){ if(DK.group.parent!==fg&&fg)fg.add(DK.group); DK.group.position.z=sim.AC.deckZ||0; DK.group.position.y=sim.AC.deckY||0; }
  // the flight deck downloads as soon as a flight starts, so the cockpit view opens without a wait
  if(DK&&fg&&!DK._p&&(deckOn||(inFlight&&fg.userData.ac===W._acWant)))DK.load().then(()=>{ DK.attach(fg); if(DK.group&&!DK.active){ DK.group.visible=true; try{ renderer.compile(scene,camera); }catch(e){} DK.group.visible=false; } }).catch(e=>console.warn('Flight deck model failed, keeping simple cockpit',e));
  if(DK)DK.setActive(deckOn&&DK.wired); if(DK&&DK.group)DK.group.visible=DK.active;
  if(FS.cockpit&&FS.cockpit.root)FS.cockpit.root.visible=view==='cockpit'&&!(DK&&DK.active); if(DK)DK.update(); if(kidsOut)kidsVisibility(ext);
};
function tintGround(gx,gz){
  const g=ground.geometry, p=g.attributes.position, c=g.attributes.color; const n1=(x,z)=>Math.sin(x*0.00011+1.3)*Math.cos(z*0.00013+0.4)+Math.sin(x*0.00031+z*0.00027)*0.5+Math.sin(x*0.0009-z*0.0007)*0.25;
  for(let i=0;i<p.count;i++){ const x=p.getX(i)+gx,z=p.getZ(i)+gz; const v=n1(x+origin.lon*1e5,z+origin.lat*1e5); const k=0.82+v*0.12; c.setXYZ(i,k*(1+v*0.06),k,k*(1-v*0.08)); }
  c.needsUpdate=true;
}
// Real-world scenery: Cesium has the ground, buildings and sky, so most of the classic world is hidden while
// drawing. Kept: the plane, Explore hoops, PAPI lights, runway lights from dusk, and, over the standard OSM
// buildings only, landmarks they don't model (bridges, the London Eye, statues, signs). Google's photoreal
// cities have the real ones, so all landmark models are hidden there (their labels stay).
const CZ_KEEP={archbridge:1,suspbridge:1,cablebridge:1,towerbridge:1,wheel:1,liberty:1,christ:1,hollywood:1,atomium:1};
const czHid=[];
W.render=function(camera){
  if(W.cz&&FS.cz.on){ FS.cz.render(camera,W.aircraft,S); if(!W.cz){ renderer.render(scene,camera); return; }
    const lowLight=!!(FS.night||W.todKey==='dusk'), g3d=FS.cz.g3d; czHid.length=0;
    for(const c of scene.children){ if(c===W.aircraft||c.isLight||!c.visible)continue;
      if(c.userData&&c.userData.wx)continue; const lm=c.userData&&c.userData.l; if(lm&&CZ_KEEP[lm.t]&&!g3d)continue;
      if(c.userData&&c.userData.ap&&airportGroups[c.userData.ap.icao]===c){ for(const k of c.children){ const z=k.userData.cz; if(k.visible&&!k.userData.hoop&&z!=='keep'&&!(z==='lowlight'&&lowLight)){k.visible=false;czHid.push(k);} } continue; }
      if(c.type==='Object3D'&&!c.children.length)continue; c.visible=false; czHid.push(c); }
    const f=scene.fog, fn=f.near, ff=f.far; f.near=1e9; f.far=2e9; renderer.render(scene,camera); f.near=fn; f.far=ff; for(const o of czHid)o.visible=true; return; }
  renderer.render(scene,camera); };
W.airportGroups=airportGroups; W.origin=origin;
})();
