/* Heading Zero: real-world scenery from CesiumJS on the free Cesium ion Community plan.
   Cesium draws on a canvas behind the Three.js canvas. Three.js keeps drawing the plane, cockpit, labels and runway
   lights on top, with a transparent background.

   Two kinds of real-world scenery:
   - 'google': Google Photorealistic 3D Tiles (ion asset 2275207), one photoreal mesh of cities, landmarks and ground.
     The free plan includes 1,000 Google sessions a month and each page load starts one, so the tileset is made once
     per page and kept. Cesium World Terrain still streams underneath, invisible, for the flight model's ground.
   - 'osm': Cesium World Terrain, Bing Maps Aerial imagery and Cesium OSM Buildings coloured from OpenStreetMap tags.
   If Google can't start or stops loading (monthly allowance used up, network), the game switches to 'osm' by itself.
   If Cesium itself can't start, or its data stops arriving, it switches to the classic scenery.

   Heights: Cesium works in ellipsoid heights, the flight model in metres above sea level. The offset between
   the two (the geoid, roughly -100 to +85 m around the world) is measured at each airport in use by sampling
   Cesium terrain on the runways and subtracting the published airport elevation. Away from runways the flight
   model's ground then comes from Cesium terrain, so what you see is what you can hit. */
(function(){
'use strict';
const CZ=FS.cz={on:false,failed:false,delta:null,err:null,why:null,kind:null};
CZ.TOKEN='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjUySzM4TEJ1Wnh5OW9SZzEiLCJqdGkiOiJjZTQxMmUyNS02OTlmLTRlNjQtYTYwMy02YmVmMzNiNWFmMzMiLCJpZCI6NTY3MDg4LCJzdWIiOiJqaWV5aWxpYW4iLCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoiSGVhZGluZyBaZXJvICIsImlhdCI6MTc5NzA3ODc5M30.2v7MBuBvFqNwFEzGXtBzU-3XsltQ0_uOqp7meCGg8r8';
const DEG=Math.PI/180, Q=location.search;
const NO_IMAGERY=/[?&]czimg=none\b/.test(Q); // automated tests: skip Bing so they don't use up the free plan's 1,000 imagery sessions a month
const NO_G3D=/[?&]g3d=off\b/.test(Q);       // skip Google 3D cities (standard 3D buildings instead)
let shaderOff=false, C=null, w=null, osm=null, osmLoading=false, bing=null, div=null, credits=null, t0=0, lastT=0, lastLL=null, imgReady=false, auth=0, neterr=0, loadedOnce=false;
let g=null, gOld=null, gGen=0, gState='off', gT0=0, gWait=0, gLoads=0, gFails=0, gAuth=0, gRestart=-1e12, gShader=null, hidden=null;
const Nmap={}; let wantApts=[];

// Scenery choice in the menu: 'real' = photoreal Google cities (standard buildings if Google is unavailable),
// 'osm' = satellite imagery and standard 3D buildings, 'classic' = the built-in scenery.
CZ.pref=function(){ try{ const v=localStorage.getItem('hz-scenery'); return v==='classic'||v==='osm'?v:'real'; }catch(e){ return 'real'; } };
CZ.supported=function(){ return !!window.Cesium&&!/[?&]classic\b/.test(Q); };
CZ.wanted=function(){ return CZ.supported()&&CZ.pref()!=='classic'; };
function googleWanted(){ return !NO_G3D&&CZ.pref()==='real'; }
// true while the photoreal Google cities are what the player sees
Object.defineProperty(CZ,'g3d',{get(){ return CZ.on&&CZ.kind==='google'&&(gState==='ready'||!!gOld); }});

function make(){
  C=window.Cesium; C.Ion.defaultAccessToken=CZ.TOKEN;
  imgReady=true; // no imagery needed until standard buildings are used
  const terrain=C.Terrain.fromWorldTerrain();
  terrain.readyEvent.addEventListener(tp=>{ CZ.tp=tp; tp.errorEvent.addEventListener(tileErr); sampleAll(); });
  terrain.errorEvent.addEventListener(e=>CZ.fail('terrain',e));
  w=new C.CesiumWidget(div,{ baseLayer:false, terrain, useDefaultRenderLoop:false, creditContainer:credits, creditViewport:document.body, shadows:false, msaaSamples:1, scene3DOnly:true, requestRenderMode:false, showRenderLoopErrors:false, useBrowserRecommendedResolution:false });
  // draw at the screen's real sharpness on Retina screens. Whole steps only: at 1.5x the sky turns black.
  // If the computer can't keep up (see CZ.render), it steps back to 1x. ?czpr= sets it for tests.
  const dpr=window.devicePixelRatio||1; prWant=+((Q.match(/[?&]czpr=([\d.]+)/)||[])[1])||(dpr>=1.75?2:1); w.resolutionScale=prWant/dpr; slowT=0;
  sharpTextures(w.scene.context);
  const sc=w.scene, gl=sc.globe;
  gl.depthTestAgainstTerrain=true; gl.maximumScreenSpaceError=2; gl.tileCacheSize=300; gl.enableLighting=true; gl.dynamicAtmosphereLighting=true; gl.showGroundAtmosphere=true;
  gl.baseColor=C.Color.fromCssColorString('#3d4a3c');
  sc.fog.enabled=true; sc.fog.density=1.6e-4; sc.highDynamicRange=false; sc.skyAtmosphere.show=true;
  sc.screenSpaceCameraController.enableInputs=false; sc.camera.frustum.near=0.3;
  gl.tileLoadProgressEvent.addEventListener(n=>{ if(n===0&&imgReady&&CZ.tp)loadedOnce=true; });
  sc.renderError.addEventListener((s,e)=>{
    if(g&&g.customShader&&gLevel>0){ gLevel--; g.customShader=undefined; gShader=null; console.warn('photoreal grade failed, '+(gLevel?'simple tint':'plain tiles'),e); mood(); return; }
    if(osm&&!shaderOff&&(osm.customShader||osm.style)){ shaderOff=true; osm.customShader=undefined; osm.style=undefined; console.warn('building colours failed, plain buildings',e); return; }
    CZ.fail('render',e); });
  loadStars(); t0=performance.now(); lastT=0; lastLL=null; CZ.delta=null; installGround();
  if(googleWanted())useGoogle(); else useOsm();
}
// Cesium samples every texture with anisotropic filtering off, so ground seen at a shallow angle (runways, taxiways,
// roads) turns to mush a short way from the camera. Raise it to 8x for every texture Cesium sets up.
function sharpTextures(ctx){ try{ const gl=ctx&&ctx._gl, ext=ctx&&ctx._textureFilterAnisotropic; if(!gl||!ext||gl._hzAniso)return;
  const P=ext.TEXTURE_MAX_ANISOTROPY_EXT||0x84FE, AN=Math.min(8,C.ContextLimits.maximumTextureFilterAnisotropy||1), set=gl.texParameteri.bind(gl);
  if(AN<=1)return; gl._hzAniso=true; gl.texParameteri=(t,p,v)=>set(t,p,p===P&&v<AN?AN:v); }catch(e){ console.warn('anisotropic filtering off',e); } }
// Star map (Tycho-2 catalogue, shipped with Cesium). Its stars are very faint once the map is scaled to the screen,
// so the six faces are brightened first: the faint glow is cut and real stars are lifted, about what you see from
// a city at night.
let stars=null, prWant=1, slowT=0;
function loadStars(){ const sc=w.scene, F={positiveX:'px',negativeX:'mx',positiveY:'py',negativeY:'my',positiveZ:'pz',negativeZ:'mz'}, src={}; let n=0;
  const lift=im=>{ try{ const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext('2d'); x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height), p=d.data; for(let i=0;i<p.length;i+=4){ for(let k=0;k<3;k++){ const v=p[i+k]-12; p[i+k]=v<=0?0:Math.min(255,v*2.6); } }
      x.putImageData(d,0,0); return c; }catch(e){ return im; } };
  const done=()=>{ if(++n<6||!w)return; try{ for(const k in src)src[k]=lift(src[k]); const old=sc.skyBox; stars=sc.skyBox=new C.SkyBox({sources:src}); if(old&&old!==stars&&old.destroy)old.destroy(); }catch(e){ console.warn('star map failed',e); } };
  for(const k in F){ const im=new Image(); im.onload=done; im.onerror=()=>console.warn('star map face failed',k); im.src=C.buildModuleUrl('Assets/Textures/SkyBox/tycho2t3_80_'+F[k]+'.jpg'); src[k]=im; } }
function destroy(){ try{ if(w&&!w.isDestroyed())w.destroy(); }catch(e){} w=null; cloudCol=null; cloudAt=null; gShader=null; styleKey=''; osm=null; osmLoading=false; bing=null; g=null; gOld=null; gGen++; gState='off'; CZ.kind=null; CZ.tp=null; imgReady=NO_IMAGERY; auth=0; neterr=0; loadedOnce=false; }

/* ---------- which scenery is shown ---------- */
// The globe stays on with a material that draws nothing while Google's mesh is shown: Google's tiles already
// contain the ground, and Cesium World Terrain keeps loading under them for the flight model's heights.
// Far away, past where Google's coarse distant tiles end, the globe is drawn as plain haze, so the horizon meets the
// sky without a dark band. Nearer than that it draws nothing.
function hiddenGlobe(){ return hidden||(hidden=new C.Material({fabric:{type:'HzHiddenGlobe',
  uniforms:{haze:new C.Color(0.77,0.83,0.9,1),hazeSun:new C.Color(0.9,0.93,0.96,1),nearD:20000.0},
  source:`czm_material czm_getMaterial(czm_materialInput mi){ czm_material m=czm_getDefaultMaterial(mi); float d=length(mi.positionToEyeEC); if(d<nearD)discard;
    float s=pow(max(dot(normalize(-mi.positionToEyeEC),czm_sunDirectionEC),0.0),8.0); m.diffuse=mix(haze.rgb,hazeSun.rgb,s); m.specular=0.0; m.alpha=1.0; return m; }`}})); }
function show(){ if(!w)return; const google=CZ.kind==='google';
  if(gOld&&(gLoads>=6||!google||gState==='failed')){ try{ w.scene.primitives.remove(gOld); }catch(x){} gOld=null; } // new session's tiles are in
  if(g)g.show=google; if(gOld)gOld.show=google; if(osm)osm.show=!google; if(bing)bing.show=!google;
  // keep the plain globe visible until Google's first tiles arrive, so the ground is never an empty hole
  const hid=google&&(gLoads>=6||gOld); w.scene.globe.material=hid?hiddenGlobe():undefined; w.scene.globe.showGroundAtmosphere=!hid; w.scene.globe.lambertDiffuseMultiplier=hid?30:0.9; }
function useGoogle(){ if(!w)return; if(gState==='failed'){ useOsm(); return; }
  CZ.kind='google';
  if(gState==='off'){ gState='loading'; gT0=performance.now(); gWait=0; gLoads=0; gFails=0; gAuth=0; const gen=++gGen;
    C.createGooglePhotorealistic3DTileset({onlyUsingWithGoogleGeocoder:true},{showCreditsOnScreen:true,cacheBytes:640*1048576,maximumCacheOverflowBytes:384*1048576})
      .then(t=>{ if(!w||gen!==gGen||gState!=='loading'){ try{ t.destroy(); }catch(e){} return; }
        g=t; gState='ready';
        t.tileLoad.addEventListener(()=>{ if(t!==g)return; gLoads++; gFails=0; gAuth=0; if(gLoads===6)show(); });
        t.tileFailed.addEventListener(e=>{ if(t===g)gTileErr(e); });
        w.scene.primitives.add(t); show(); mood(); })
      .catch(e=>{ if(gen===gGen)googleFail('start',e); }); }
  show(); mood(); }
function useOsm(){ if(!w)return; CZ.kind='osm';
  if(!bing&&!NO_IMAGERY){ // ion asset 2 = Bing Maps Aerial. Each page load that uses it counts as one of the free plan's 1,000 imagery sessions a month.
    imgReady=false; t0=performance.now(); bing=C.ImageryLayer.fromProviderAsync(C.IonImageryProvider.fromAssetId(2));
    bing.readyEvent.addEventListener(p=>{ imgReady=true; p.errorEvent.addEventListener(tileErr); });
    bing.errorEvent.addEventListener(e=>CZ.fail('imagery',e)); w.imageryLayers.add(bing,0); }
  if(!osm&&!osmLoading){ osmLoading=true;
    C.createOsmBuildingsAsync().then(t=>{ if(!w)return; osm=t; t.maximumScreenSpaceError=16; try{ t.customShader=facadeShader(); }catch(e){ console.warn('facade shader off',e); } w.scene.primitives.add(t); show(); mood(); })
      .catch(e=>{ osmLoading=false; console.warn('OSM buildings unavailable',e); }); }
  show(); mood(); }
// Google unavailable: drop it for this page and carry on with the standard buildings.
function googleFail(why,e){ if(gState==='failed')return; gState='failed'; CZ.gErr=why+': '+((e&&(e.message||e.statusCode))||e||'');
  console.warn('Photoreal 3D cities unavailable ('+why+'), using standard 3D buildings',e);
  if(g){ const t=g; g=null; try{ w.scene.primitives.remove(t); }catch(x){} }
  if(w&&CZ.kind==='google'){ useOsm(); if(CZ.on&&CZ.onKind)CZ.onKind('osm',why); } }
// Refused tiles (expired Google session, quota) switch quickly; other errors only when many come in a row.
function gTileErr(e){ const m=String(e&&e.message||''), code=+((m.match(/status code:?\s*(\d{3})/i)||[])[1]||0), now=performance.now();
  // A Google session lasts 3 hours. On a longer flight start a new one (one more of the month's free loads) instead of giving up.
  if(code>=400&&code<500&&code!==429&&now-gT0>2.7*3600e3&&now-gRestart>1800e3){ gRestart=now; restartGoogle(); return; }
  if(code===400||code===401||code===403||code===429){ if(++gAuth>=3)googleFail('refused '+code,m); }
  else if(++gFails>=40)googleFail('network',m); }
// the old tileset keeps showing what it has until the new session's first tiles arrive (show() then removes it)
function restartGoogle(){ if(!w||gState!=='ready')return; console.info('Google session expired, starting a new one');
  if(gOld){ try{ w.scene.primitives.remove(gOld); }catch(x){} } gOld=g; g=null; gState='off';
  if(CZ.kind==='google')useGoogle(); else show(); }

// Tile errors: refused access (bad token, suspended account, quota) switches to classic quickly;
// plain network errors only if nothing has ever loaded.
function tileErr(e){ const code=e&&e.error&&e.error.statusCode;
  if(code===401||code===403||code===429){ if(++auth>=4)CZ.fail('access',e.error); }
  else if(++neterr>=80&&!loadedOnce)CZ.fail('network',e); }

// when the credits wrap onto more lines (narrow screens, long Google provider lists), tell the CSS so the dials move up
let crH=-1; function creditLines(){ const h=credits&&credits.offsetHeight||0; if(h!==crH){ crH=h; document.body.style.setProperty('--crx',Math.max(0,h-20)+'px'); } }
CZ.init=function(d,cr,onChange){ div=d; credits=cr; CZ.onChange=onChange; setInterval(creditLines,700); if(!CZ.wanted())return false;
  try{ make(); CZ.on=true; return true; }catch(e){ console.warn('Cesium could not start, using classic scenery',e); CZ.failed=true; CZ.why='start'; CZ.err=String(e); destroy(); return false; } };

CZ.fail=function(why,e){ if(CZ.failed)return; CZ.failed=true; CZ.why=why; CZ.err=why+': '+((e&&(e.message||e.statusCode))||e||'');
  console.warn('Real-world scenery stopped ('+why+'), switching to classic scenery',e);
  const was=CZ.on; CZ.on=false; setTimeout(destroy,0); if(was&&CZ.onChange)CZ.onChange(false,why); };

// Player choice in the menu ('real', 'osm' or 'classic'). Returns what is shown now: 'google', 'osm' or 'classic'.
CZ.setScenery=function(k){ try{ localStorage.setItem('hz-scenery',k); }catch(e){}
  if(k==='classic'){ const was=CZ.on; CZ.on=false; if(was&&CZ.onChange)CZ.onChange(false,'user'); return 'classic'; }
  if(!CZ.supported())return 'classic';
  if(CZ.failed){ CZ.failed=false; CZ.why=null; CZ.err=null; destroy(); }
  if(!w){ try{ make(); }catch(e){ CZ.failed=true; CZ.why='start'; destroy(); return 'classic'; } }
  else if(k==='osm')useOsm(); else useGoogle();
  CZ.on=true; CZ.delta=null; sampleAll(); if(CZ.onChange)CZ.onChange(true,'user'); return CZ.kind; };
CZ.setEnabled=function(on){ return CZ.setScenery(on?'real':'classic')!=='classic'; };

/* ---------- heights ---------- */
let _c=null, _gc=null;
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

/* ---------- the plane on Google's runways ---------- */
// The flight model keeps runways flat at the published elevation, while Google's mesh has the real surface, a few
// metres different. Over a runway, the Google surface right under the plane is read a few times a second (a ray
// test against tiles already drawn, well under a millisecond) and the plane is drawn on it. Elsewhere at the
// airport the offset found on its runways is kept; away from airports the terrain offset is used, which agrees with
// Google's ground to within a few metres. Nothing is stored beyond the current page.
const GA={}; let gPick=0, gUnder=null, gUnderT=0, gProbeT=0;
// Height of Google's mesh at a point, from a tile fine enough to trust. Cesium's own getHeight takes the first tile
// the ray hits, and while tiles load (or far from the camera) that can be a coarse tile whose surface is hundreds of
// metres out: -1,468 m was read at Sydney Airport's runway ends with the plane over the city, which threw the whole
// scenery offset. Tiles coarser than maxErr metres (their geometric error) are skipped. Returns {h, err} or undefined.
let _ray=null, _pp=null, _hit=null, _hc=null; const _cand=[];
function gTop(t,lat,lon,maxErr){ if(!t||!w||!t.show)return undefined; const sc=w.scene, ell=sc.ellipsoid;
  _gc=_gc||new C.Cartographic(); _gc.longitude=lon*DEG; _gc.latitude=lat*DEG; _gc.height=0;
  if(!t._selectedTiles){ let h; try{ h=t.getHeight(_gc,sc); }catch(e){} return h===undefined?undefined:{h,err:maxErr}; } // (private Cesium list gone? plain reading)
  _ray=_ray||new C.Ray(); _pp=_pp||new C.Cartesian3(); _hit=_hit||new C.Cartesian3(); _hc=_hc||new C.Cartographic();
  const p=ell.cartographicToCartesian(_gc,_pp); C.Cartesian3.normalize(p,_ray.direction); C.Cartesian3.negate(_ray.direction,_ray.direction);
  C.Cartesian3.multiplyByScalar(_ray.direction,-2*ell.maximumRadius,_ray.origin);
  const ux=-_ray.direction.x, uy=-_ray.direction.y, uz=-_ray.direction.z, cand=_cand; cand.length=0;
  // the ray runs along the line from the Earth's centre through the point: a tile is a candidate if its bounding
  // sphere touches that line on this side of the Earth
  for(const tile of t._selectedTiles){ if(!tile.content||!(tile.geometricError<=maxErr))continue;
    const bs=tile.contentBoundingVolume.boundingSphere, c=bs.center, dot=c.x*ux+c.y*uy+c.z*uz;
    if(dot>0&&c.x*c.x+c.y*c.y+c.z*c.z-dot*dot<=bs.radius*bs.radius)cand.push(tile); }
  if(cand.length>1)cand.sort((a,b)=>C.BoundingSphere.distanceSquaredTo(a.contentBoundingVolume.boundingSphere,_ray.origin)-C.BoundingSphere.distanceSquaredTo(b.contentBoundingVolume.boundingSphere,_ray.origin));
  for(const tile of cand){ let hit; try{ hit=tile.content.pick(_ray,sc.frameState,_hit); }catch(e){ continue; }
    if(!hit)continue; const c=ell.cartesianToCartographic(hit,_hc); if(c)return {h:c.height,err:tile.geometricError}; }
  return undefined; }
function gHeight(lat,lon,maxErr){ const r=gTop(g&&gState==='ready'?g:gOld,lat,lon,maxErr||8); return r?r.h:undefined; }
// The drawing offset (Cesium height minus flight-model height) is the local geoid height N give or take a runway's
// few metres, so anything further than 40 m from N is a bad reading. N comes from Cesium terrain at the airports.
function offsetOk(t,lat,lon){ const N=CZ.geoid(lat,lon); return N===null?Math.abs(t)<120:Math.abs(t-N)<40; }
function safeDelta(lat,lon){ const N=CZ.geoid(lat,lon), d=CZ.delta; if(d===null||d===undefined)return N===null?0:N; return N!==null&&Math.abs(d-N)>40?N:d; }
// Top of the 3D scenery at a point (Google's mesh, or the OSM buildings), in flight-model metres; undefined where
// nothing trustworthy is loaded. Used by Explore's low-flying guard. Half a Google tile's geometric error is added
// for the coarser tiles further ahead, so a simplified tower never reads much lower than it is.
CZ.surfaceTop=function(lat,lon){ if(!CZ.on||!w)return undefined; const d=safeDelta(lat,lon);
  if(CZ.kind==='google'){ const r=gTop(g&&gState==='ready'?g:gOld,lat,lon,40); return r?r.h-d+(r.err>8?r.err*0.5:0):undefined; }
  if(!osm||!osm.show)return undefined; oiScan(); const cl=Math.cos(lat*DEG), i0=Math.round(lat*OI_Q), j0=Math.round(lon*OI_Q*cl); let h=-1;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){ const v=OI.get((i0+a)+','+(j0+b)); if(v>h)h=v; }
  if(h<0&&!oiCovered(lat,lon,cl))return undefined; // not loaded yet: the caller allows for what may be there
  return FS.terrain.height(lat,lon)+Math.max(h,0)+OI_EXTRA; };
// OSM buildings: ray tests against these tiles take tens of milliseconds each, so instead each building's centre and
// estimated height go into a 50 m grid as tiles come into view, and a reading is the tallest building in the 3 x 3
// cells around the point (so within about 75 m), plus OI_EXTRA for trees and buildings still to load.
const OI=new Map(), OI_Q=110950/50, OI_EXTRA=12, oiAreas=[]; let oiT=0, oiGen=1;
function oiAdd(c){ if(c.innerContents){ for(const ic of c.innerContents)oiAdd(ic); return; } const n=c.featuresLength||0;
  for(let i=0;i<n;i++){ let lat,lon,h; try{ const f=c.getFeature(i); lat=f.getProperty('cesium#latitude'); lon=f.getProperty('cesium#longitude'); h=f.getProperty('cesium#estimatedHeight'); }catch(e){ continue; }
    if(!(h>0)||!isFinite(lat)||!isFinite(lon))continue; const k=Math.round(lat*OI_Q)+','+Math.round(lon*OI_Q*Math.cos(lat*DEG)), o=OI.get(k); if(o===undefined||h>o)OI.set(k,h); } }
function oiScan(){ const now=performance.now(); if(!osm||!osm._selectedTiles||now-oiT<500)return; oiT=now; let budget=4;
  if(OI.size>250000){ OI.clear(); oiAreas.length=0; oiGen++; }
  for(const t of osm._selectedTiles){ const c=t.content; if(!c||c._hzIdx===oiGen||!(c.featuresLength>0||c.innerContents))continue; c._hzIdx=oiGen; try{ oiAdd(c); }catch(e){}
    // tiles this fine hold the city's buildings (finer ones add small ones): their area counts as known
    if(t.geometricError<=310){ const bs=t.boundingSphere, cg=C.Cartographic.fromCartesian(bs.center); if(cg)oiAreas.push([cg.latitude/DEG,cg.longitude/DEG,bs.radius]); if(oiAreas.length>400)oiAreas.shift(); }
    if(--budget<=0)break; } }
function oiCovered(lat,lon,cl){ for(const a of oiAreas){ const dy=(a[0]-lat)*110950, dx=(a[1]-lon)*111320*cl; if(dx*dx+dy*dy<a[2]*a[2]*0.8)return true; } return false; }
function nearestApt(lat,lon){ let best=null,bd=1e18; const cl=Math.cos(lat*DEG);
  for(const ap of wantApts){ const dx=(ap.lon-lon)*cl, dy=ap.lat-lat, d=dx*dx+dy*dy; if(d<bd){ bd=d; best=ap; } }
  return best?{ap:best,km:Math.sqrt(bd)*111.2}:null; }
// Before the plane gets there: read Google's surface in each runway's touchdown zone, where it is in view and
// loaded in detail (tiles under 8 m of error).
function probeRunways(ap){ const T=FS.terrain, sim=FS.sim, out=[];
  for(const e of ap.ends||[]){ const p=sim.dest(e.lat,e.lon,e.hdg,300), h=gHeight(p[0],p[1],8); if(h!==undefined){ const t=h-T.height(p[0],p[1]); if(offsetOk(t,p[0],p[1]))out.push(t); } }
  if(out.length){ out.sort((a,b)=>a-b); GA[ap.icao]={off:out[out.length>>1],n:0}; } }
function googleTarget(S,now){ const na=nearestApt(S.lat,S.lon); if(!na||na.km>9)return null;
  const ap=na.ap, s=FS.terrain.sample(S.lat,S.lon), a=GA[ap.icao], agl=S.alt-S.d.gElev;
  if(now-gPick>250){ gPick=now;
    if(s.rf>0.5&&agl<150){ const h=gHeight(S.lat,S.lon,8);
      if(h!==undefined){ const t=h-S.d.gElev, ref=a?a.off:CZ.delta;
        // once a few readings agree, ignore spikes (approach lights, aerials) more than 4 m off
        if(offsetOk(t,S.lat,S.lon)&&(ref===null||Math.abs(t-ref)<(a&&a.n>2?4:30))){ gUnder=t; gUnderT=now; if(a){ a.off+=(t-a.off)*0.3; a.n++; } else GA[ap.icao]={off:t,n:1}; } } }
    else if((!a||a.n===0)&&now-gProbeT>1000){ gProbeT=now; probeRunways(ap); } }
  if(gUnder!==null&&now-gUnderT<1200&&s.rf>0.5)return gUnder;
  const b=GA[ap.icao]; if(b&&s.flat>0.2)return b.off;
  return null; }

/* ---------- sun, sky and time of day ---------- */
CZ.sunPos=(ms,lat,lon)=>FS.tod.sun(ms,lat,lon);
// The sky is Cesium's own: the atmosphere colour is worked out from the real sun angle, the stars are a real star
// catalogue turned for the date, time and place, and the Moon is drawn where it really is, in its real phase.
// Cesium keeps the ground fully lit near the camera, so the city is graded by us: Google's photos carry their own
// daylight, so a shader tints them for the time of day, adds haze towards the horizon (warm towards a low sun) and,
// after dark, streetlight glow and lit windows guessed from the photo's own colours.
let look=null, sky=null;
CZ.setSky=function(ms,st,lk){ look=lk; sky=st; if(!w)return; w.clock.currentTime=C.JulianDate.fromDate(new Date(ms)); w.clock.shouldAnimate=false; mood(); };
const c3=a=>new C.Cartesian3(a[0],a[1],a[2]);
let styleKey='';
function mood(){ if(!w||!look)return; const sc=w.scene, lk=look, key=FS.tod.bucket(sky.el);
  if(bing){ bing.brightness=lk.bing[0]; bing.saturation=lk.bing[1]; bing.gamma=lk.bing[2]; }
  // Cesium's atmosphere is nearly opaque once it is dark and lets stars through in daylight, so the stars come out
  // as the sun sinks past 6 degrees below the horizon and the atmosphere steps aside once it is black anyway.
  const el=sky.el, under=lk.wxUnder||0; sc.skyBox.show=el<-6&&under<0.35; sc.skyAtmosphere.show=el>-10;
  // under a cloud deck: a flat grey sky, no sun or moon disc, thicker fog on the distant ground
  const A=sc.skyAtmosphere; A.saturationShift=lk.skyS||0; A.brightnessShift=lk.skyB||0;
  if(CZ.fog0===undefined)CZ.fog0=sc.fog.density; sc.fog.density=CZ.fog0*(lk.hazeK0?Math.min(lk.hazeK>lk.hazeK0*6?40:6,lk.hazeK/lk.hazeK0):1);
  sc.backgroundColor=C.Color.fromCssColorString(el<-10?'#04070f':'#000000'); if(sc.sun)sc.sun.show=!lk.sunHide; if(sc.moon)sc.moon.show=!lk.sunHide; sc.sunBloom=false;
  if(osm&&!shaderOff){ if(styleKey!==key||!osm.style){ styleKey=key; osm.style=buildingStyle(key==='dusk'?'dusk':key); } if(osm.customShader)osm.customShader.setUniform('u_night',lk.lights); }
  if(g&&gLevel>0){ try{ if(!gShader||gShader._lvl!==gLevel){ gShader=gLevel===2?googleShader():googleTint(); gShader._lvl=gLevel; }
      const s=gShader, t=lk.tint; s.setUniform('u_tint',new C.Cartesian3(t[0],t[1],t[2]));
      if(gLevel===2){ s.setUniform('u_lights',lk.lights); s.setUniform('u_haze',c3(lk.haze)); s.setUniform('u_hazeSun',c3(lk.hazeSun)); s.setUniform('u_hazeK',lk.hazeK); }
      if(g.customShader!==s)g.customShader=s; }catch(e){ console.warn('photoreal grade failed',e); gLevel--; if(gLevel===0)g.customShader=undefined; else mood(); } }
  if(hidden){ hidden.uniforms.haze=new C.Color(lk.haze[0],lk.haze[1],lk.haze[2],1); hidden.uniforms.hazeSun=new C.Color(lk.hazeSun[0],lk.hazeSun[1],lk.hazeSun[2],1); }
  cloudMood(); }
// 2 = full grade (haze, city lights), 1 = colour tint only, 0 = plain photos
let gLevel=2;
function googleTint(){ return new C.CustomShader({ lightingModel:C.LightingModel.UNLIT,
  uniforms:{ u_tint:{type:C.UniformType.VEC3,value:new C.Cartesian3(1,1,1)} },
  fragmentShaderText:`void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material){ material.diffuse*=u_tint; }`}); }
function googleShader(){ return new C.CustomShader({ lightingModel:C.LightingModel.UNLIT,
  uniforms:{ u_tint:{type:C.UniformType.VEC3,value:new C.Cartesian3(1,1,1)}, u_lights:{type:C.UniformType.FLOAT,value:0},
    u_haze:{type:C.UniformType.VEC3,value:new C.Cartesian3(0.6,0.7,0.8)}, u_hazeSun:{type:C.UniformType.VEC3,value:new C.Cartesian3(0.8,0.8,0.8)}, u_hazeK:{type:C.UniformType.FLOAT,value:1/60000}, u_far:{type:C.UniformType.FLOAT,value:40000},
    u_ec2enu:{type:C.UniformType.MAT3,value:new C.Matrix3()}, u_cam:{type:C.UniformType.VEC3,value:new C.Cartesian3()} },
  fragmentShaderText:`
float hz_h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material){
  vec3 c=material.diffuse, pe=fsInput.attributes.positionEC, col=c*u_tint;
  if(u_lights>0.01){
    vec3 p=u_ec2enu*pe+u_cam;
    vec3 n=normalize(u_ec2enu*normalize(cross(dFdx(pe),dFdy(pe)))); float up=abs(n.z);
    float lum=dot(c,vec3(0.299,0.587,0.114)), sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
    // streets and car parks: grey, fairly bright, flat. Pools of light from lamps about 25 m apart.
    float paved=smoothstep(0.14,0.05,sat)*smoothstep(0.12,0.26,lum)*smoothstep(0.9,0.6,lum)*smoothstep(0.7,0.9,up);
    vec2 q=p.xy/25.0, cell=floor(q), o=vec2(hz_h(cell),hz_h(cell+7.3))*0.6+0.2;
    float pool=smoothstep(0.42,0.0,length(fract(q)-o));
    vec3 lamp=mix(vec3(1.0,0.6,0.26),vec3(0.95,0.9,0.82),step(0.65,hz_h(cell+3.1)));
    float pf=clamp(1.0-length(fwidth(q))*8.0,0.0,1.0); float on=step(0.35,hz_h(cell+11.7)); vec3 glow=lamp*paved*mix(0.22,0.1+on*pool*pool*pool*1.6,pf);
    // windows on walls, some lit
    float wall=smoothstep(0.5,0.25,up);
    vec2 tg=normalize(vec2(-n.y,n.x)+vec2(1e-4,0.0)); vec2 gw=vec2(dot(p.xy,tg)/3.4,p.z/3.3), f=fract(gw);
    float win=step(0.22,f.x)*step(f.x,0.78)*step(0.28,f.y)*step(f.y,0.82);
    float lit=step(0.6,hz_h(floor(gw)+floor(p.xy/37.0)*1.7));
    float fade=clamp(1.5-length(fwidth(gw))*2.0,0.0,1.0);
    vec3 winC=vec3(1.0,0.8,0.52)*wall*(win*lit*fade*(0.5+lum)+(1.0-fade)*0.03);
    col+=u_lights*(glow*0.9+winC*0.8);
  }
  // haze: thicker with distance, and complete where the coarse distant tiles end (the globe carries on from there)
  float d=length(pe), hz=max((1.0-exp(-d*u_hazeK))*0.92,smoothstep(0.5*u_far,u_far,d));
  float s=pow(max(dot(normalize(pe),czm_sunDirectionEC),0.0),8.0);
  material.diffuse=mix(col,mix(u_haze,u_hazeSun,s),hz);
}`}); }

/* ---------- clouds: a few fair-weather cumulus around the plane, lit for the time of day ---------- */
let cloudCol=null, cloudN=0, cloudWant=18, cloudAt=null;
const CLR=22000;
CZ.setCumulus=function(n){ cloudWant=n|0; if(cloudCol)cloudN=-1; };
function cloudSeed(i){ const r=n=>{ const x=Math.sin((i+1)*12.9898+n*78.233)*43758.5453; return x-Math.floor(x); }; return r; }
function cloudsTick(S){ if(!w||!C.CloudCollection)return; const sc=w.scene;
  if(!cloudCol){ try{ cloudCol=sc.primitives.add(new C.CloudCollection({noiseDetail:16,noiseOffset:C.Cartesian3.ZERO})); }catch(e){ cloudCol=false; return; } cloudN=-1; }
  if(cloudCol===false)return;
  if(cloudN!==cloudWant){ cloudCol.removeAll(); cloudN=cloudWant; cloudAt=null;
    for(let i=0;i<cloudN;i++){ const r=cloudSeed(i), wdt=1800+r(1)*2600, hgt=wdt*(0.2+r(2)*0.08);
      const c=cloudCol.add({position:C.Cartesian3.fromDegrees(0,0,0),scale:new C.Cartesian2(wdt,hgt),maximumSize:new C.Cartesian3(45+r(3)*25,14+r(4)*6,13+r(5)*6),slice:0.32+r(6)*0.12,brightness:1});
      c._u={x:(r(7)-0.5)*2*CLR,y:(r(8)-0.5)*2*CLR,z:r(9)*700}; } cloudMood(); }
  // wrap the field around the plane, like a treadmill
  const jump=!cloudAt||Math.abs(S.lat-cloudAt.lat)+Math.abs(S.lon-cloudAt.lon)>0.2, base=jump?(S.d?S.d.gElev:0)+(CZ.delta||0)+(FS.wx&&FS.wx.p?FS.wx.p.base+200:1400):cloudAt.b;
  const kx=111320*Math.cos(S.lat*DEG), ky=110950;
  if(jump||Math.abs(S.lat-cloudAt.lat)*ky>2000||Math.abs(S.lon-cloudAt.lon)*kx>2000){ cloudAt={lat:S.lat,lon:S.lon,b:base};
    const ex=S.lon*kx, ny=S.lat*ky;
    for(let i=0;i<cloudCol.length;i++){ const c=cloudCol.get(i), u=c._u; if(!u)continue;
      let x=((u.x-ex)%(2*CLR)+3*CLR)%(2*CLR)-CLR, y=((u.y-ny)%(2*CLR)+3*CLR)%(2*CLR)-CLR;
      c.position=C.Cartesian3.fromDegrees(S.lon+x/kx,S.lat+y/ky,base+u.z); } } }
function cloudMood(){ if(!cloudCol||!look)return; const c=look.cloud, col=new C.Color(c[0],c[1],c[2],1);
  for(let i=0;i<cloudCol.length;i++){ const k=cloudCol.get(i); k.color=col; k.brightness=look.cloudB; } }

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
function shaderFrame(cam){ const list=[]; if(osm&&osm.show&&osm.customShader)list.push(osm.customShader); if(g&&g.show&&gShader&&g.customShader===gShader&&gLevel===2)list.push(gShader); if(!list.length)return;
  if(!_enuO||C.Cartesian3.distance(_enuO,cam.positionWC)>4000){ _enuO=C.Cartesian3.clone(cam.positionWC,_enuO); _enuInv=C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(_enuO),new C.Matrix4()); }
  _e3=C.Matrix4.getMatrix3(_enuInv,_e3||new C.Matrix3()); _iv3=C.Matrix4.getMatrix3(cam.inverseViewMatrix,_iv3||new C.Matrix3());
  _r3=C.Matrix3.multiply(_e3,_iv3,_r3||new C.Matrix3()); const cp=C.Matrix4.multiplyByPoint(_enuInv,cam.positionWC,new C.Cartesian3());
  for(const cs of list){ cs.setUniform('u_ec2enu',_r3); cs.setUniform('u_cam',cp); } }

/* ---------- per frame ---------- */
let _m=null,_p=null,_v=null,_d=null,_u=null,_cc=null; const _o=new THREE.Vector3(), _f=new THREE.Vector3(), _up=new THREE.Vector3();
CZ.render=function(camera,ac,S){ if(!CZ.on||!w||!S||!S.d)return;
  const now=performance.now(), dt=lastT?Math.min(0.1,(now-lastT)/1000):0.016; lastT=now;
  if(!(imgReady&&CZ.tp)&&now-t0>30000){ CZ.fail('timeout'); return; }
  // no Google tile after 25 s of drawing (not wall-clock time, so a page opened in a background tab isn't counted)
  if(CZ.kind==='google'&&gState!=='failed'&&gLoads===0&&(gWait+=dt)>25)googleFail('timeout');
  // after a jump (reset, skip ahead) take the new offset at once instead of drifting to it
  if(lastLL&&Math.abs(S.lat-lastLL[0])+Math.abs(S.lon-lastLL[1])>0.03){ CZ.delta=null; gUnder=null; } lastLL=[S.lat,S.lon];
  // draw offset = Cesium ground minus flight-model ground under the plane. Away from runways this is the geoid
  // offset; on runways it also absorbs the small difference between Cesium's runway and the published elevation.
  const tg=CZ.kind==='google'?googleTarget(S,now):null, rate=Math.min(1,dt*(S.onGround?3:0.8));
  if(tg!==null&&offsetOk(tg,S.lat,S.lon)){ if(CZ.delta===null)CZ.delta=tg; else CZ.delta+=(tg-CZ.delta)*rate; }
  else { const gg=globeH(S.lat,S.lon);
    if(gg!==undefined&&Math.abs(gg-S.d.gElev)<350){ const t=gg-S.d.gElev; if(CZ.delta===null)CZ.delta=t; else CZ.delta+=(t-CZ.delta)*rate; }
    else if(CZ.delta===null){ const N=CZ.geoid(S.lat,S.lon); if(N!==null)CZ.delta=N; } }
  const dl=safeDelta(S.lat,S.lon), sc=w.scene, cam=sc.camera;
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
  const fr=cam.frustum, asp=camera.aspect, vf=camera.fov*DEG; fr.aspectRatio=asp; fr.fov=asp>=1?2*Math.atan(Math.tan(vf/2)*asp):vf; fr.near=Math.max(0.3,camera.near); fr.far=5e8; // Cesium default: the star box and the Moon sit far out
  // how far Google's tiles are drawn before haze takes over: about half the distance to the horizon
  const hc=Math.max(20,cc.height-(CZ.delta||0)-(S.d.gElev||0)), far=Math.min(150000,Math.max(15000,0.5*Math.sqrt(2*6371000*hc)));
  // sharp Retina drawing too slow (under ~22 frames a second for 6 s of flying): go back to 1x for the rest of the page
  if(prWant>1){ slowT=dt>0.045?slowT+dt:Math.max(0,slowT-dt*0.5); if(slowT>6){ prWant=1; w.resolutionScale=1/(window.devicePixelRatio||1); console.info('Scenery drawn at 1x to keep the frame rate up'); } }
  // Google's tiles in finer detail near the ground (runways, taxiways, streets), the default further up to save memory
  if(g){ const sse=hc<400?6:hc>3000?16:6+10*(hc-400)/2600; if(Math.abs(g.maximumScreenSpaceError-sse)>0.5)g.maximumScreenSpaceError=sse; }
  if(gShader&&gLevel===2)gShader.setUniform('u_far',far); if(hidden)hidden.uniforms.nearD=far*0.92;
  shaderFrame(cam); cloudsTick(S); w.resize(); w.render(); };
CZ.w=()=>w; CZ.stars=()=>({stars:!!stars,cube:!!(stars&&stars._panorama&&stars._panorama._cubeMap),same:!!(w&&w.scene.skyBox===stars)}); CZ.probe=globeH; CZ.gProbe=gHeight; CZ.google=()=>g;
CZ.ageGoogle=ms=>{ gT0-=ms; }; // tests: pretend the Google session is older

/* ---------- mini-map tiles from Google Maps ---------- */
// Cesium's terms for Google content don't allow a non-Google map next to it, so while the photoreal cities are
// on, the mini-map uses Google Maps (roadmap) through Cesium ion: one of the free plan's 1,000 imagery sessions a
// month, started the first time a page shows the mini-map. Returns the provider, null while it starts, false if unavailable.
let g2d=null, g2dState='off', g2dLogo=null;
CZ.mapProvider=function(){ if(g2dState==='off'&&C){ g2dState='loading';
    C.Google2DImageryProvider.fromIonAssetId({assetId:3830184,mapType:'roadmap',styles:[{featureType:'poi.business',stylers:[{visibility:'off'}]}]})
      .then(p=>{ g2d=p; g2dState='ready'; }).catch(e=>{ g2dState='failed'; console.warn('Google mini-map unavailable',e); }); }
  return g2dState==='ready'?g2d:g2dState==='failed'?false:null; };
// Google's logo (an image) and map data credit (text) for the tiles in view
CZ.mapCredits=function(z,x,y){ if(!g2d)return null; let cr; try{ cr=g2d.getTileCredits(x,y,z); }catch(e){} if(!cr)return null;
  const text=[]; let logo=null;
  for(const c of cr){ const h=c.html||'', m=h.match(/<img[^>]*src="([^"]*google[^"]*)"/i);
    if(m){ logo=m[1]; continue; } if(/cesium|upgrade/i.test(h))continue;
    const t=new DOMParser().parseFromString(h,'text/html').body.textContent.trim(); if(t)text.push(t); }
  if(logo&&(!g2dLogo||g2dLogo.src!==logo)){ g2dLogo=new Image(); g2dLogo.src=logo; }
  return {logo:g2dLogo&&g2dLogo.complete&&g2dLogo.naturalWidth?g2dLogo:null, text:text.join(' · ')}; };
CZ.debug=function(){ const gl=w?w.scene.globe:null;
  return {on:CZ.on,gLevel,failed:CZ.failed,why:CZ.why,err:CZ.err,kind:CZ.kind,g3d:CZ.g3d,gState,gLoads,gErr:CZ.gErr||null,delta:CZ.delta,
    N:Object.fromEntries(Object.entries(Nmap).map(([k,v])=>[k,v.N])),GA:Object.fromEntries(Object.entries(GA).map(([k,v])=>[k,+v.off.toFixed(2)+'/'+v.n])),
    img:imgReady,terrain:!!CZ.tp,osm:osm?osm.tilesLoaded:null,globe:gl?gl.tilesLoaded:null,google:g?g.tilesLoaded:null,loadedOnce,
    loaded:CZ.kind==='google'?!!(g&&g.tilesLoaded):!!(gl&&gl.tilesLoaded&&(!osm||osm.tilesLoaded))}; };
})();
