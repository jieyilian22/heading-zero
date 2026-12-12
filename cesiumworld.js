/* Heading Zero: real-world scenery from CesiumJS on the free Cesium ion Community plan.
   Cesium draws terrain, satellite imagery and OSM 3D buildings on a canvas behind the Three.js canvas.
   Three.js keeps drawing the plane, cockpit, labels and runway lights on top, with a transparent background.
   If Cesium can't start, or its data stops arriving, the game switches to the classic scenery by itself.

   Heights: Cesium works in ellipsoid heights, the flight model in metres above sea level. The offset between
   the two (the geoid, roughly -100 to +85 m around the world) is measured at each airport in use by sampling
   Cesium terrain on the runways and subtracting the published airport elevation. Away from runways the flight
   model's ground then comes from Cesium terrain, so what you see is what you can hit. */
(function(){
'use strict';
const CZ=FS.cz={on:false,failed:false,delta:null,err:null,why:null};
CZ.TOKEN='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjUySzM4TEJ1Wnh5OW9SZzEiLCJqdGkiOiJjZTQxMmUyNS02OTlmLTRlNjQtYTYwMy02YmVmMzNiNWFmMzMiLCJpZCI6NTY3MDg4LCJzdWIiOiJqaWV5aWxpYW4iLCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoiSGVhZGluZyBaZXJvICIsImlhdCI6MTc5NzA3ODc5M30.2v7MBuBvFqNwFEzGXtBzU-3XsltQ0_uOqp7meCGg8r8';
const DEG=Math.PI/180, Q=location.search;
const NO_IMAGERY=/[?&]czimg=none\b/.test(Q); // automated tests: skip Bing so they don't use up the free plan's 1,000 imagery sessions a month
let shaderOff=false, C=null, w=null, osm=null, div=null, credits=null, t0=0, lastT=0, lastLL=null, imgReady=false, auth=0, neterr=0, loadedOnce=false;
const Nmap={}; let wantApts=[];

CZ.pref=function(){ try{ return localStorage.getItem('hz-scenery')==='classic'?'classic':'real'; }catch(e){ return 'real'; } };
CZ.supported=function(){ return !!window.Cesium&&!/[?&]classic\b/.test(Q); };
CZ.wanted=function(){ return CZ.supported()&&CZ.pref()==='real'; };

function make(){
  C=window.Cesium; C.Ion.defaultAccessToken=CZ.TOKEN;
  let base=false; if(NO_IMAGERY)imgReady=true; else { // ion asset 2 = Bing Maps Aerial
    base=C.ImageryLayer.fromProviderAsync(C.IonImageryProvider.fromAssetId(2));
    base.readyEvent.addEventListener(p=>{ imgReady=true; p.errorEvent.addEventListener(tileErr); });
    base.errorEvent.addEventListener(e=>CZ.fail('imagery',e)); }
  const terrain=C.Terrain.fromWorldTerrain();
  terrain.readyEvent.addEventListener(tp=>{ CZ.tp=tp; tp.errorEvent.addEventListener(tileErr); sampleAll(); });
  terrain.errorEvent.addEventListener(e=>CZ.fail('terrain',e));
  w=new C.CesiumWidget(div,{ baseLayer:base, terrain, useDefaultRenderLoop:false, creditContainer:credits, shadows:false, msaaSamples:1, scene3DOnly:true, requestRenderMode:false, showRenderLoopErrors:false });
  const sc=w.scene, gl=sc.globe;
  gl.depthTestAgainstTerrain=true; gl.maximumScreenSpaceError=2; gl.tileCacheSize=300; gl.enableLighting=true; gl.dynamicAtmosphereLighting=true; gl.showGroundAtmosphere=true;
  sc.fog.enabled=true; sc.fog.density=1.6e-4; sc.highDynamicRange=false; sc.skyAtmosphere.show=true;
  sc.screenSpaceCameraController.enableInputs=false; sc.camera.frustum.near=0.3;
  gl.tileLoadProgressEvent.addEventListener(n=>{ if(n===0&&imgReady&&CZ.tp)loadedOnce=true; });
  sc.renderError.addEventListener((s,e)=>{ if(osm&&!shaderOff&&(osm.customShader||osm.style)){ shaderOff=true; osm.customShader=undefined; osm.style=undefined; console.warn('building colours failed, plain buildings',e); return; } CZ.fail('render',e); });
  C.createOsmBuildingsAsync().then(t=>{ if(!w)return; osm=t; t.maximumScreenSpaceError=16; try{ t.customShader=facadeShader(); }catch(e){ console.warn('facade shader off',e); } sc.primitives.add(t); mood(); }).catch(e=>console.warn('OSM buildings unavailable',e));
  t0=performance.now(); lastT=0; lastLL=null; CZ.delta=null; installGround();
}
function destroy(){ try{ if(w&&!w.isDestroyed())w.destroy(); }catch(e){} w=null; osm=null; CZ.tp=null; imgReady=NO_IMAGERY; auth=0; neterr=0; loadedOnce=false; }

// Tile errors: refused access (bad token, suspended account, quota) switches to classic quickly;
// plain network errors only if nothing has ever loaded.
function tileErr(e){ const code=e&&e.error&&e.error.statusCode;
  if(code===401||code===403||code===429){ if(++auth>=4)CZ.fail('access',e.error); }
  else if(++neterr>=80&&!loadedOnce)CZ.fail('network',e); }

CZ.init=function(d,cr,onChange){ div=d; credits=cr; CZ.onChange=onChange; if(!CZ.wanted())return false;
  try{ make(); CZ.on=true; return true; }catch(e){ console.warn('Cesium could not start, using classic scenery',e); CZ.failed=true; CZ.why='start'; CZ.err=String(e); destroy(); return false; } };

CZ.fail=function(why,e){ if(CZ.failed)return; CZ.failed=true; CZ.why=why; CZ.err=why+': '+((e&&(e.message||e.statusCode))||e||'');
  console.warn('Real-world scenery stopped ('+why+'), switching to classic scenery',e);
  const was=CZ.on; CZ.on=false; setTimeout(destroy,0); if(was&&CZ.onChange)CZ.onChange(false,why); };

// Player choice in the menu. Returns whether real-world scenery is now on.
CZ.setEnabled=function(on){ try{ localStorage.setItem('hz-scenery',on?'real':'classic'); }catch(e){}
  if(!on){ const was=CZ.on; CZ.on=false; if(was&&CZ.onChange)CZ.onChange(false,'user'); return false; }
  if(!CZ.supported())return false;
  if(CZ.failed){ CZ.failed=false; CZ.why=null; CZ.err=null; destroy(); }
  if(!w){ try{ make(); }catch(e){ CZ.failed=true; CZ.why='start'; destroy(); return false; } }
  CZ.on=true; CZ.delta=null; sampleAll(); if(CZ.onChange)CZ.onChange(true,'user'); return true; };

/* ---------- heights ---------- */
let _c=null;
function gh(lat,lon){ _c=_c||new C.Cartographic(); _c.longitude=lon*DEG; _c.latitude=lat*DEG; _c.height=0; return w.scene.globe.getHeight(_c); }
// Two samples about a metre apart, keeping the higher: a point exactly on a tile edge can hit the tile's skirt
// and read several metres low (seen at Sydney 16R).
function globeH(lat,lon){ if(!w)return undefined; const a=gh(lat+1e-5,lon+1.2e-5), b=gh(lat-1e-5,lon-1.2e-5);
  return a===undefined?b:b===undefined?a:Math.max(a,b); }
// Airports in use: sample Cesium terrain at the runway ends and the reference point, then
// geoid offset N = median Cesium height minus the published airport elevation.
CZ.airports=function(list){ wantApts=(list||[]).filter(Boolean); sampleAll(); };
function sampleAll(){ if(!CZ.tp||!w)return;
  for(const ap of wantApts){ if(Nmap[ap.icao])continue; Nmap[ap.icao]={pending:true};
    const pts=[[ap.lat,ap.lon]].concat((ap.ends||[]).map(e=>[e.lat,e.lon])).map(p=>C.Cartographic.fromDegrees(p[1],p[0]));
    C.sampleTerrainMostDetailed(CZ.tp,pts).then(r=>{ const h=r.map(c=>c.height).filter(Number.isFinite).sort((a,b)=>a-b);
      if(!h.length){ delete Nmap[ap.icao]; return; } Nmap[ap.icao]={lat:ap.lat,lon:ap.lon,N:h[h.length>>1]-ap.elev*0.3048}; })
     .catch(e=>{ console.warn('terrain sample failed',ap.icao,e); delete Nmap[ap.icao]; }); } }
// Geoid offset at any point: inverse-distance blend of the airport samples (it varies slowly, tens of metres per 1,000 km).
CZ.geoid=function(lat,lon){ let sw=0,s=0,n=0; const cl=Math.cos(lat*DEG);
  for(const k in Nmap){ const a=Nmap[k]; if(a.N===undefined)continue; const d=Math.hypot(lat-a.lat,(lon-a.lon)*cl)+0.05, wt=1/(d*d); sw+=wt; s+=a.N*wt; n++; }
  return n?s/sw:null; };
// Flight-model ground from Cesium terrain, keeping runways perfectly flat at the published elevation.
function installGround(){ const T=FS.terrain; if(!T||T._cz)return; T._cz=true; const base=T.height;
  T.height=function(lat,lon){ if(!CZ.on||!w)return base(lat,lon); const N=CZ.geoid(lat,lon); if(N===null)return base(lat,lon);
    const hc=globeH(lat,lon); if(hc===undefined)return base(lat,lon);
    const s=T.sample(lat,lon), rf=s.rf, fe=s.fe; let h=hc-N; if(s.water>0.5&&h<0)h=0;
    return rf>0?h*(1-rf)+(fe-0.6)*rf:h; }; }

/* ---------- sun and time of day ---------- */
// Low-precision solar position (good to about 1 degree). Returns elevation and azimuth in degrees.
function sunPos(ms,lat,lon){ const d=(ms-Date.UTC(2000,0,1,12))/864e5, g=(357.529+0.98560028*d)*DEG, q=280.459+0.98564736*d;
  const L=(q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*DEG, e=(23.439-3.6e-7*d)*DEG;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)), dec=Math.asin(Math.sin(e)*Math.sin(L));
  const gmst=((18.697374558+24.06570982441908*d)%24+24)%24, ha=(gmst*15+lon)*DEG-ra, la=lat*DEG;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
  const az=Math.atan2(-Math.sin(ha),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(ha));
  return {el:el/DEG,az:((az/DEG)%360+360)%360}; }
CZ.sunPos=sunPos;
// Today's date at the chosen local solar time. Dusk = when the sun is about 4 degrees above the western horizon.
CZ.setTime=function(k,lat,lon){ const now=new Date(), day=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()), at=h=>day+(h-lon/15)*3600e3;
  let ms=at(k==='night'?23.5:12.5);
  if(k==='dusk'){ ms=at(18.5); for(let h=12;h<24;h+=1/12){ if(sunPos(at(h),lat,lon).el<4){ ms=at(h); break; } } }
  CZ.tod=k; if(w){ w.clock.currentTime=C.JulianDate.fromDate(new Date(ms)); w.clock.shouldAnimate=false; mood(); }
  return sunPos(ms,lat,lon); };
// Cesium keeps the ground fully lit when the camera is near it, so dusk and night are set by dimming the imagery,
// darkening the 3D buildings and giving the night sky a deep blue instead of black space.
function mood(){ if(!w)return; const k=CZ.tod||'day', sc=w.scene, L=w.imageryLayers.length?w.imageryLayers.get(0):null;
  const m={day:[1,1,1],dusk:[0.8,0.9,1.08],night:[0.22,0.35,1.3]}[k]||[1,1,1];
  if(L){ L.brightness=m[0]; L.saturation=m[1]; L.gamma=m[2]; }
  sc.skyBox.show=k!=='night'; sc.backgroundColor=k==='night'?C.Color.fromCssColorString('#0a1322'):C.Color.BLACK.clone();
  if(osm&&!shaderOff){ osm.style=buildingStyle(k); if(osm.customShader)osm.customShader.setUniform('u_night',k==='night'?1:k==='dusk'?0.35:0); } }

/* ---------- buildings: colours from OpenStreetMap tags, windows from a shader ---------- */
// Facade tones. Tagged colour or material wins; otherwise the building type and height pick a palette,
// and the OSM id picks a tone from it so neighbours differ.
const PAL={warm:['#e6dccb','#d8c6a5','#cbb592','#efe8dc','#bf9878','#ad7d62','#d9d1c3','#c8bba6'],
  cool:['#cfd2d4','#b9bfc5','#e2e3e1','#aab4bb','#d3d8d8','#c2c0b9'],
  glass:['#8fa3b3','#9fb3bf','#7f96a8','#adbcc6','#71879a','#93a8a8'],
  works:['#b9b4a8','#a5a59e','#c6c2b6','#9ea6a8']};
const NAMED={white:'#ece8e0',grey:'#b9b8b3',gray:'#b9b8b3',red:'#a8584a',brown:'#8d6c55',yellow:'#e0cf96',beige:'#e2d5b8',black:'#4d4d4d',blue:'#8098ad',green:'#90a08b',orange:'#cf9a6a',pink:'#dcb2a8',cream:'#eee4cc',tan:'#cdb38e',silver:'#c4c7c9'};
const MATERIAL={brick:'#a8644e',concrete:'#bcb8af',glass:'#8ea4b4',stone:'#cbbfa6',sandstone:'#d2b98f',wood:'#a5805c',metal:'#a9aeb2',steel:'#a2a8ad',plaster:'#e4ddce',timber_framing:'#c9b79a',reinforced_concrete:'#b5b2aa'};
function buildingStyle(k){
  const m=k==='night'?0.8:k==='dusk'?0.9:1, t=k==='dusk'?[1.06,0.95,0.86]:k==='night'?[0.9,0.95,1.1]:[1,1,1];
  const col=h=>{ const n=parseInt(h.slice(1),16), f=(v,i)=>Math.min(255,Math.round(v*m*t[i])).toString(16).padStart(2,'0'); return "color('#"+f(n>>16&255,0)+f(n>>8&255,1)+f(n&255,2)+"')"; };
  const pick=list=>{ let e=col(list[list.length-1]); for(let i=list.length-2;i>=0;i--)e="((${elementId} % "+list.length+" === "+i+") ? "+col(list[i])+" : "+e+")"; return e; };
  const tag="${feature['building:colour']}", mat="${feature['building:material']}", b="${feature['building']}", h="${feature['cesium#estimatedHeight']}";
  const cond=[["regExp('^#([0-9a-fA-F]{3}){1,2}$').test(String("+tag+"))","color("+tag+")*vec4("+(0.8*m)+","+(0.8*m)+","+(0.8*m)+",1)+vec4("+(0.15*m)+","+(0.15*m)+","+(0.15*m)+",0)"]];
  for(const n in NAMED)cond.push([tag+" === '"+n+"'",col(NAMED[n])]);
  for(const n in MATERIAL)cond.push([mat+" === '"+n+"'",col(MATERIAL[n])]);
  cond.push(["("+b+" === 'house' || "+b+" === 'residential' || "+b+" === 'apartments' || "+b+" === 'detached' || "+b+" === 'terrace' || "+b+" === 'semidetached_house' || "+b+" === 'dormitory' || "+b+" === 'bungalow')",pick(PAL.warm)]);
  cond.push([h+" > 55",pick(PAL.glass)]);
  cond.push(["("+b+" === 'industrial' || "+b+" === 'warehouse' || "+b+" === 'hangar' || "+b+" === 'factory' || "+b+" === 'roof')",pick(PAL.works)]);
  cond.push(["("+b+" === 'commercial' || "+b+" === 'office' || "+b+" === 'retail' || "+b+" === 'hospital' || "+b+" === 'university' || "+b+" === 'school')",pick(PAL.cool)]);
  cond.push(["true",pick(PAL.warm.concat(PAL.cool.slice(0,3)))]);
  return new C.Cesium3DTileStyle({color:{conditions:cond}}); }
// Windows and floors drawn on walls (glass with a little sky reflection), lit windows at dusk and night.
// Positions come in eye coordinates and are turned into a local east-north-up frame near the plane,
// which keeps the pattern steady as the camera moves.
function facadeShader(){ return new C.CustomShader({
  uniforms:{ u_ec2enu:{type:C.UniformType.MAT3,value:new C.Matrix3()}, u_cam:{type:C.UniformType.VEC3,value:new C.Cartesian3()}, u_night:{type:C.UniformType.FLOAT,value:0} },
  fragmentShaderText:`
float hz_h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material){
  vec3 p=u_ec2enu*fsInput.attributes.positionEC+u_cam;
  vec3 n=normalize(u_ec2enu*fsInput.attributes.normalEC);
  float id=float(fsInput.featureIds.featureId_0), r1=hz_h(id+1.7), r2=hz_h(id*3.1+5.3);
  if(abs(n.z)>0.55){ material.diffuse*=(0.8+0.12*r1)*(1.0-0.82*u_night); return; }
  vec2 tg=normalize(vec2(-n.y,n.x)); float u=dot(p.xy,tg);
  float fh=3.0+r1*0.7, ws=2.2+r2*2.0, gr=0.45+r2*0.35;
  vec2 g=vec2(u/ws,p.z/fh); vec2 f=fract(g);
  float win=smoothstep(0.24,0.3,f.y)*smoothstep(0.86,0.8,f.y)*smoothstep(0.5-gr*0.5,0.5-gr*0.5+0.06,f.x)*smoothstep(0.5+gr*0.5,0.5+gr*0.5-0.06,f.x);
  float fade=clamp(1.6-length(fwidth(g))*2.2,0.0,1.0); win*=fade;
  vec3 v=normalize(-fsInput.attributes.positionEC); float fr=pow(1.0-abs(dot(v,normalize(fsInput.attributes.normalEC))),3.0);
  vec3 glass=vec3(0.2,0.25,0.31)+vec3(0.35,0.42,0.5)*fr;
  float band=0.94+0.06*step(0.9,f.y);
  material.diffuse=mix(material.diffuse*band,glass,win*0.78);
  float lit=step(1.0-0.55*u_night,hz_h(dot(floor(g),vec2(7.13,157.7))+id*0.37));
  material.diffuse*=1.0-0.82*u_night;
  material.emissive+=u_night*vec3(1.0,0.8,0.5)*(win*lit*1.5+(1.0-fade)*0.07);
}`}); }
// Frame for the shader: an east-north-up frame at a point near the plane, moved when the plane gets 4 km away.
let _enuO=null, _enuInv=null, _e3=null, _iv3=null, _r3=null;
function shaderFrame(cam){ if(!osm||!osm.customShader)return; const cs=osm.customShader;
  if(!_enuO||C.Cartesian3.distance(_enuO,cam.positionWC)>4000){ _enuO=C.Cartesian3.clone(cam.positionWC,_enuO); _enuInv=C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(_enuO),new C.Matrix4()); }
  _e3=C.Matrix4.getMatrix3(_enuInv,_e3||new C.Matrix3()); _iv3=C.Matrix4.getMatrix3(cam.inverseViewMatrix,_iv3||new C.Matrix3());
  _r3=C.Matrix3.multiply(_e3,_iv3,_r3||new C.Matrix3()); cs.setUniform('u_ec2enu',_r3);
  cs.setUniform('u_cam',C.Matrix4.multiplyByPoint(_enuInv,cam.positionWC,new C.Cartesian3())); }

/* ---------- per frame ---------- */
let _m=null,_p=null,_v=null,_d=null,_u=null,_cc=null; const _o=new THREE.Vector3(), _f=new THREE.Vector3(), _up=new THREE.Vector3();
CZ.render=function(camera,ac,S){ if(!CZ.on||!w||!S||!S.d)return;
  const now=performance.now(), dt=lastT?Math.min(0.1,(now-lastT)/1000):0.016; lastT=now;
  if(!(imgReady&&CZ.tp)&&now-t0>30000){ CZ.fail('timeout'); return; }
  // after a jump (reset, skip ahead) take the new offset at once instead of drifting to it
  if(lastLL&&Math.abs(S.lat-lastLL[0])+Math.abs(S.lon-lastLL[1])>0.03)CZ.delta=null; lastLL=[S.lat,S.lon];
  // draw offset = Cesium ground minus flight-model ground under the plane. Away from runways this is the geoid
  // offset; on runways it also absorbs the small difference between Cesium's runway and the published elevation.
  const g=globeH(S.lat,S.lon);
  if(g!==undefined&&Math.abs(g-S.d.gElev)<350){ const t=g-S.d.gElev; if(CZ.delta===null)CZ.delta=t; else CZ.delta+=(t-CZ.delta)*Math.min(1,dt*(S.onGround?3:0.8)); }
  else if(CZ.delta===null){ const N=CZ.geoid(S.lat,S.lon); if(N!==null)CZ.delta=N; }
  const dl=CZ.delta===null?0:CZ.delta, sc=w.scene, cam=sc.camera;
  _p=C.Cartesian3.fromDegrees(S.lon,S.lat,S.alt+dl,undefined,_p); _m=C.Transforms.eastNorthUpToFixedFrame(_p,undefined,_m);
  // Three local axes are x east, y up, z south; Cesium ENU is x east, y north, z up
  _o.copy(camera.position).sub(ac.position); _v=C.Matrix4.multiplyByPoint(_m,new C.Cartesian3(_o.x,-_o.z,_o.y),_v||new C.Cartesian3());
  _f.set(0,0,-1).applyQuaternion(camera.quaternion); _up.set(0,1,0).applyQuaternion(camera.quaternion);
  _d=C.Matrix4.multiplyByPointAsVector(_m,new C.Cartesian3(_f.x,-_f.z,_f.y),_d||new C.Cartesian3()); C.Cartesian3.normalize(_d,_d);
  _u=C.Matrix4.multiplyByPointAsVector(_m,new C.Cartesian3(_up.x,-_up.z,_up.y),_u||new C.Cartesian3()); C.Cartesian3.normalize(_u,_u);
  // never let Cesium's camera dip under its own terrain (it would draw the underside of the globe in black)
  const cc=_cc=C.Cartographic.fromCartesian(_v,undefined,_cc||new C.Cartographic()), gc=globeH(cc.latitude/DEG,cc.longitude/DEG);
  if(gc!==undefined&&cc.height<gc+0.6){ cc.height=gc+0.6; _v=C.Cartographic.toCartesian(cc,undefined,_v); }
  cam.setView({destination:_v,orientation:{direction:_d,up:_u}});
  const fr=cam.frustum, asp=camera.aspect, vf=camera.fov*DEG; fr.aspectRatio=asp; fr.fov=asp>=1?2*Math.atan(Math.tan(vf/2)*asp):vf; fr.near=Math.max(0.3,camera.near); fr.far=5e6;
  shaderFrame(cam); w.resize(); w.render(); };
CZ.w=()=>w; CZ.probe=globeH; CZ.debug=function(){ return {on:CZ.on,failed:CZ.failed,why:CZ.why,err:CZ.err,delta:CZ.delta,N:Object.fromEntries(Object.entries(Nmap).map(([k,v])=>[k,v.N])),img:imgReady,terrain:!!CZ.tp,osm:osm?osm.tilesLoaded:null,globe:w?w.scene.globe.tilesLoaded:null,loadedOnce}; };
})();
