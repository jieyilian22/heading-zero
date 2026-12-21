/* Heading Zero: weather. Clouds and rain on top of the time of day.
   Six presets: clear, fair (a few cumulus), cloudy, overcast, rain and storm.
   - Cumulus: Cesium's CloudCollection over the real-world scenery, sprites over the classic scenery (counts set here).
   - Cloud deck (overcast, rain, storm): a big lit cloud layer drawn by three.js around the plane. Grey underneath,
     white and sunlit on top, so you climb out of the gloom into sunshine. Inside it everything goes milky.
   - Rain: thousands of streaks in the air around the camera, falling with the wind and sweeping past at the
     plane's speed. Depth tested, so in the cockpit they are only seen through the windows.
   - The light: under the deck the sun is hidden, the ground goes flatter and greyer and the distance hazier.
   - Storm: lightning flashes now and then (soft, not strobing) and rolling thunder. */
(function(){
'use strict';
const WX={}; FS.wx=WX;
const S=FS.S;
// cu = cumulus count (Cesium), cuC = classic sprites, deck = cloud deck cover 0..1, base = deck base above ground (m),
// thick = deck thickness, grey = how much the deck dims and greys the world under it, rain 0..1, vis = rain haze.
const P={
  clear:   {cu:0, cuC:0,  deck:0,   base:1200, thick:500, grey:0,    rain:0,   storm:0},
  few:     {cu:18,cuC:35, deck:0,   base:1200, thick:500, grey:0,    rain:0,   storm:0},
  cloudy:  {cu:46,cuC:110,deck:0,   base:1100, thick:500, grey:0.18, rain:0,   storm:0},
  overcast:{cu:0, cuC:0,  deck:0.92,base:900,  thick:700, grey:0.55, rain:0,   storm:0},
  rain:    {cu:0, cuC:0,  deck:1,   base:650,  thick:1100,grey:0.72, rain:0.65,storm:0},
  storm:   {cu:0, cuC:0,  deck:1,   base:480,  thick:1800,grey:0.88, rain:1,   storm:1}};
WX.P=P; WX.LIST=['clear','few','cloudy','overcast','rain','storm'];
WX.NAME={clear:'Clear',few:'Fair',cloudy:'Cloudy',overcast:'Overcast',rain:'Rain',storm:'Storm',live:'Live'};
WX.k='few'; WX.p=P.few;
// What the camera sees right now: under = under the deck (0..1), inCloud 0..1, rain falling here 0..1.
WX.under=0; WX.inCloud=0; WX.rainHere=0; WX.flash=0;
let baseMSL=null, scene=null, deck=null, fog=null, veil=null, rain=null, t0=performance.now();

// over: live-weather tweaks on top of the preset (base, deck cover, cumulus count, rain, visM = visibility in m, fogTop = murk depth in m)
WX.set=function(k,over){ if(!P[k])k='few'; WX.k=k; WX.p=over?Object.assign({},P[k],over):P[k]; if(over&&over.cu!=null)WX.p.cuC=Math.round(over.cu*2.2); baseMSL=null; lastLow=-1;
  const W=FS.world; if(W&&W.setCloudCount)W.setCloudCount(WX.p.cuC,WX.p.base); if(FS.cz&&FS.cz.setCumulus)FS.cz.setCumulus(WX.p.cu);
  if(W&&W.applySky)W.applySky(); };

/* ---------- light and colour under the weather ---------- */
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const grey=c=>{ const l=c[0]*0.3+c[1]*0.55+c[2]*0.15; return [l,l,l]; };
// Takes the time-of-day look and returns the look under this weather (a copy).
WX.grade=function(lk){ const p=WX.p, o=Object.assign({},lk); if(!p)return o;
  const g=p.grey, u=WX.under, gu=g*u, dim=1-0.5*g;   // dim: overall light under the deck
  // ground seen from anywhere: flatter and greyer when the deck is over it (you see it through gaps or from below)
  o.tint=mix(lk.tint,grey(lk.tint),g*0.55).map(v=>v*(1-0.5*g));
  o.bing=[lk.bing[0]*(1-0.3*g),lk.bing[1]*(1-0.5*g),lk.bing[2]];
  const gh=grey(lk.haze).map(v=>v*dim), gs=grey(lk.hazeSun).map(v=>v*dim);
  o.haze=mix(lk.haze,gh,g); o.hazeSun=mix(lk.hazeSun,gh,g*0.9+0.1*(g>0)); o.hazeK0=lk.hazeK; o.hazeK=lk.hazeK*(1+g*1.5+p.rain*5);
  o.vis=lk.vis/(1+g+p.rain*4);
  // reported visibility (live weather): thick murk near the ground, thinning out above its top
  if(p.visM&&WX.low>0){ const kv=1.7/p.visM, f=WX.low, gm=Math.min(1,(1-p.visM/9000)*1.2)*f;
    void kv;
    const gh2=grey(lk.haze).map(v=>v*(0.8+0.2*(lk.sun||0)));
    o.haze=mix(o.haze,gh2,gm*0.8); o.hazeSun=mix(o.hazeSun,gh2,gm*0.8); o.fog=mix(lk.fog,gh2,gm); o.hor=mix(o.hor,gh2,gm*0.7); }
  // the sky and sunlight on the plane: only while under the deck
  o.top=mix(lk.top,grey(lk.hor).map(v=>v*dim*0.9),gu); o.hor=mix(lk.hor,grey(lk.hor).map(v=>v*dim),gu); o.fog=mix(lk.fog,gh,Math.max(gu,g*0.5));
  o.sun=lk.sun*(1-0.85*gu); o.hemi=lk.hemi*(1+0.25*gu)*(1-0.35*gu*g); o.amb=lk.amb*(1+0.6*gu);
  o.cloud=mix(lk.cloud,grey(lk.cloud).map(v=>v*0.82),g); o.cloudB=lk.cloudB*(1-0.35*g);
  o.skyS=-0.85*gu; o.skyB=-0.35*gu*g; o.sunHide=gu>0.35; o.wxUnder=gu;
  return o; };

/* ---------- three.js parts: the deck, the mist veil, the rain ---------- */
const NOISE=`
float wxh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wxn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(wxh(i),wxh(i+vec2(1,0)),f.x),mix(wxh(i+vec2(0,1)),wxh(i+vec2(1,1)),f.x),f.y); }
float wxf(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*wxn(p); p=p*2.03+vec2(17.0,9.0); a*=0.5; } return s; }`;
function deckMat(){ return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,
  uniforms:{cover:{value:1},under:{value:new THREE.Color()},topC:{value:new THREE.Color()},haze:{value:new THREE.Color()},cam:{value:new THREE.Vector3()},
    off:{value:new THREE.Vector2()},sunXZ:{value:new THREE.Vector2(1,0)},isTop:{value:0},R:{value:70000},dark:{value:0},fogK:{value:0}},
  vertexShader:`#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
  fragmentShader:`#include <common>
#include <logdepthbuf_pars_fragment>
uniform float cover,isTop,R,dark,fogK; uniform vec3 under,topC,haze,cam; uniform vec2 off,sunXZ; varying vec3 vW;`+NOISE+`
void main(){
#include <logdepthbuf_fragment>
  vec2 q=(vW.xz+off)/2200.0; float d=length(vW.xz-cam.xz); float far=smoothstep(R*0.2,R*0.9,d);
  float n=wxf(q)*0.8+wxf(q*3.3+4.0)*0.2;
  float a=smoothstep(1.0-cover-0.12,1.0-cover+0.12,n);
  float k=1.0-far*0.8; // less contrast far away, where the pattern gets tiny
  vec3 c;
  if(isTop>0.5){
    // sunlit tops: the side of each lump facing the sun is bright, the far side and the hollows greyer
    float n2=wxf(q+sunXZ*0.06)*0.8+wxf((q+sunXZ*0.06)*3.3+4.0)*0.2;
    float sh=clamp(0.88+(n-n2)*3.5*k,0.6,1.15)*mix(1.0,mix(0.78,1.06,smoothstep(0.35,0.8,n)),k);
    c=topC*sh;
  } else {
    // the base: darker, heavier lumps with paler gaps between them
    float m=smoothstep(0.32,0.78,n); c=under*mix(1.0,mix(1.2,0.7,m),k)*(1.0-dark*0.3*m);
  }
  // in fog or mist (live weather) the deck melts into the murk with distance and fills the gap down to the horizon
  float fz=1.0-exp(-d*fogK);
  c=mix(c,haze,max(far*(isTop>0.5?0.55:0.8),fz));
  gl_FragColor=vec4(c,max(a,fz)*(1.0-smoothstep(0.93*R,R,d)));
}`}); }
// Ground fog, mist and haze (live weather): a layer from the ground up to its top. For each pixel the shader works out how
// far the view ray runs through the layer before it meets the (flat) ground, and fogs it by that much. So the runway
// fades out ahead, the sky stays clear above shallow fog, and from above the layer looks like a blanket.
function fogMat(){ return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.BackSide,fog:false,
  uniforms:{cam:{value:new THREE.Vector3()},gY:{value:0},topY:{value:200},k:{value:0},col:{value:new THREE.Color()}},
  vertexShader:`#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
  fragmentShader:`#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 cam,col; uniform float gY,topY,k; varying vec3 vW;
void main(){
#include <logdepthbuf_fragment>
  vec3 d=normalize(vW-cam); float tEnd=60000.0;
  if(d.y<-1e-4) tEnd=min(tEnd,(gY-cam.y)/d.y);
  float t0,t1;
  if(abs(d.y)<1e-5){ bool inside=cam.y<topY; t0=0.0; t1=inside?tEnd:0.0; }
  else { float ta=(gY-cam.y)/d.y, tb=(topY-cam.y)/d.y; t0=max(0.0,min(ta,tb)); t1=min(tEnd,max(ta,tb)); }
  float a=1.0-exp(-k*max(0.0,t1-t0));
  gl_FragColor=vec4(col,a); }`}); }
function veilMat(){ return new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.BackSide,fog:false}); }
function rainMat(){ return new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
  uniforms:{t:{value:0},cam:{value:new THREE.Vector3()},fall:{value:new THREE.Vector3(0,-9,0)},rel:{value:new THREE.Vector3()},box:{value:60},rmin:{value:3},col:{value:new THREE.Color(0.8,0.82,0.86)},alpha:{value:0.4}},
  vertexShader:`#include <common>
#include <logdepthbuf_pars_vertex>
uniform float t,box,rmin; uniform vec3 cam,fall,rel; attribute vec4 seed; varying float vA;
void main(){
  // drop position in the air around the camera (wrapped, so the box always moves with the camera)
  vec3 p=mod(seed.xyz*box*7.31+fall*t-cam,box)-box*0.5;
  float r=length(p); vA=(1.0-smoothstep(box*0.3,box*0.5,r))*smoothstep(rmin,rmin+1.5,r)*(0.55+0.45*fract(seed.w*91.7));
  // the tail: where the drop was a moment ago, as seen from the moving plane (a streak)
  vec3 v=rel; float L=length(v); v*=min(1.0,4.0/max(L*0.03,0.001))*0.03;
  if(seed.w>=0.5) p-=v*(0.6+fract(seed.x*13.1)*0.8);
  if(r<rmin) p=vec3(0.0,0.0,-1e5);
  vec4 w=vec4(cam+p,1.0); gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
  fragmentShader:`#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 col; uniform float alpha; varying float vA;
void main(){
#include <logdepthbuf_fragment>
  gl_FragColor=vec4(col,alpha*vA); }`}); }
const NDROP=9000;
WX.init=function(sc){ scene=sc; const grp=new THREE.Group(); grp.userData.wx=true; grp.renderOrder=5; sc.add(grp); WX.group=grp;
  const geo=new THREE.PlaneGeometry(140000,140000,1,1); geo.rotateX(-Math.PI/2);
  deck={lo:new THREE.Mesh(geo,deckMat()),hi:new THREE.Mesh(geo,deckMat())}; deck.hi.material.uniforms.isTop.value=1;
  for(const m of [deck.lo,deck.hi]){ m.frustumCulled=false; m.renderOrder=5; grp.add(m); }
  fog=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),fogMat()); fog.frustumCulled=false; fog.renderOrder=4; fog.visible=false; grp.add(fog);
  veil=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),veilMat()); veil.frustumCulled=false; veil.renderOrder=9; grp.add(veil);
  const g=new THREE.BufferGeometry(), seed=new Float32Array(NDROP*2*4), pos=new Float32Array(NDROP*2*3);
  for(let i=0;i<NDROP;i++)for(let e=0;e<2;e++){ const j=(i*2+e)*4; seed[j]=Math.random(); seed[j+1]=Math.random(); seed[j+2]=Math.random(); seed[j+3]=e?0.5+Math.random()*0.49:Math.random()*0.49; }
  // both ends of a streak share the drop's position seed
  for(let i=0;i<NDROP;i++){ const a=i*8; seed[a+4]=seed[a]; seed[a+5]=seed[a+1]; seed[a+6]=seed[a+2]; }
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('seed',new THREE.BufferAttribute(seed,4));
  rain=new THREE.LineSegments(g,rainMat()); rain.frustumCulled=false; rain.renderOrder=7; grp.add(rain); };

let lastLow=-1; WX.low=0;
let lastUnder=-1, flashT=0, nextFlash=8, flashSeq=[], thunderAt=[];
const _c=new THREE.Color(), _v=new THREE.Vector3();
// Called every frame from the world update. ap = plane position, camera = the view camera.
WX.tick=function(camera,dt,view,ap){ if(!deck)return; const p=WX.p, lk=FS.world.look; if(!lk)return;
  const ge=S.d?S.d.gElev:0;
  // the deck base follows the ground under the plane slowly (airports up in the hills get their own base)
  const want=ge+p.base; if(baseMSL===null||Math.abs(want-baseMSL)>3000)baseMSL=want; else baseMSL+=(want-baseMSL)*Math.min(1,dt/60);
  const lo=baseMSL, hi=baseMSL+p.thick, cy=camera.position.y; WX.dbg={lo,hi,cy};
  const on=p.deck>0; deck.lo.visible=deck.hi.visible=on;
  WX.under=on?Math.min(1,Math.max(0,(hi-cy)/Math.max(1,p.thick)*1.3)):0;
  // how deep in the reported murk (fog, mist, haze) the camera is: 1 below its top, fading out over the same height again above it
  if(p.visM){ const top=p.fogTop||600, h=cy-ge; WX.low=Math.min(1,Math.max(0,1-(h-top)/top)); } else WX.low=0;
  if(Math.abs(WX.under-lastUnder)>0.04||Math.abs(WX.low-lastLow)>0.04){ lastUnder=WX.under; lastLow=WX.low; FS.world.applySky(); }
  WX.inCloud=on?Math.min(1,Math.max(0,Math.min(cy-lo,hi-cy)/60)):0;
  // rain falls from the base down; lighter inside the cloud, none above it
  WX.rainHere=p.rain*(cy<lo?1:cy<hi?0.4*(1-(cy-lo)/p.thick):0);
  const t=(performance.now()-t0)/1000;
  if(on){ const night=Math.max(0,Math.min(1,(lk.sun-0.1)/0.7));
    for(const m of [deck.lo,deck.hi]){ const U=m.material.uniforms; U.cover.value=p.deck; U.cam.value.copy(camera.position);
      const o=FS.world.origin, M=2600*256; U.off.value.set((o.lon*111320*Math.cos(o.lat*Math.PI/180)+t*3)%M,(-o.lat*110950)%M);
      U.haze.value.setRGB(...lk.fog); U.dark.value=p.storm; U.fogK.value=p.visM?1.7/p.visM*WX.low:0; const sd=FS.world.sunDir; if(sd){ const h=Math.hypot(sd.x,sd.z)||1; U.sunXZ.value.set(sd.x/h,sd.z/h); } }
    const lw=0.25+0.75*night, cl=FS.world.lookRaw?FS.world.lookRaw.cloud:lk.cloud;
    deck.lo.material.uniforms.under.value.setRGB(...lk.cloud.map(v=>v*(0.78-0.32*p.grey)*lw+0.02));
    deck.hi.material.uniforms.topC.value.setRGB(...cl.map(v=>Math.min(1,v*(0.35+0.65*night)+0.03)));
    deck.lo.position.set(camera.position.x,lo,camera.position.z); deck.hi.position.set(camera.position.x,hi,camera.position.z);
    // seen from under the deck the top is hidden by the base, and the other way round
    deck.hi.visible=cy>lo; deck.lo.visible=cy<hi; }
  // ground fog / mist / haze layer
  fog.visible=!!p.visM;
  if(p.visM){ const U=fog.material.uniforms; U.cam.value.copy(camera.position); U.gY.value=ge-30; U.topY.value=ge+(p.fogTop||600); U.k.value=1.7/p.visM;
    U.col.value.setRGB(...lk.fog); fog.position.copy(camera.position); fog.scale.setScalar(Math.min(4000,camera.far*0.5)); }
  // lightning: a soft double flicker every 10-30 s, thunder a few seconds later
  WX.flash=0;
  if(p.storm&&WX.under>0.5){ nextFlash-=dt; if(nextFlash<=0){ nextFlash=10+Math.random()*20; const s=t; flashSeq=[[s,s+0.07,0.35],[s+0.16,s+0.24,0.22]]; if(Math.random()<0.5)flashSeq.push([s+0.38,s+0.44,0.15]);
      thunderAt.push(s+1.5+Math.random()*4); }
    for(const f of flashSeq)if(t>=f[0]&&t<f[1])WX.flash=f[2]; }
  while(thunderAt.length&&t>=thunderAt[0]){ thunderAt.shift(); if(FS.audio&&FS.audio.thunder)FS.audio.thunder(); }
  // the mist: inside the cloud, in rain, and a lightning flash lights the cloud up
  const deckV=view==='cockpit'||view==='hud';
  const dPlane=camera.position.distanceTo(ap), R=deckV?3.2:Math.max(6,dPlane+28);
  veil.position.copy(camera.position); veil.scale.setScalar(R);
  const mist=Math.max(WX.inCloud*0.93,WX.rainHere*0.2*WX.under);
  _c.setRGB(...lk.cloud.map(v=>v*(0.7-0.25*p.grey)));
  if(WX.flash){ _c.lerp(_v.set(0.92,0.94,1),Math.min(1,WX.flash*2.5)); }
  veil.material.color.copy(_c); veil.material.opacity=Math.min(0.95,mist+WX.flash*(1-mist)); veil.visible=veil.material.opacity>0.005;
  // rain streaks
  const n=Math.round(NDROP*Math.min(1,WX.rainHere*1.2)); rain.visible=n>0; rain.geometry.setDrawRange(0,n*2);
  if(n>0){ const U=rain.material.uniforms, w=S.wind.cur||_v.set(0,0,0); U.t.value=t%2000; U.cam.value.copy(camera.position);
    U.fall.value.set(w.x,-9,w.z); U.rel.value.set(w.x-S.v.x,-9-S.v.y,w.z-S.v.z); U.rmin.value=deckV?2.6:4; U.box.value=deckV?40:60;
    const lum=Math.max(0.12,Math.min(1,lk.sun*0.7+lk.hemi*0.6)); U.col.value.setRGB(0.78*lum+0.1,0.8*lum+0.1,0.86*lum+0.12); U.alpha.value=0.28+0.22*p.rain+WX.flash; }
};
})();
