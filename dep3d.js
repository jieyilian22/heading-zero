/* Mode select backdrop: a live 3D gate at dusk, seen from the departure lounge window.
   Uses the same FlightGear A320neo as the game (FS.fgPlane), cloned with its own materials. */
(function(){
const D=FS.dep3d={on:false};
let R,scene,cam,raf=0,t0=0,plane=null,beacons=[],strobes=[],mx=0,my=0,waitT=0;
const CAM=[7,4.6,-45], LOOK=[13,3.8,-4];
function cv(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function rnd(s){ return ()=>{ s=(s*16807)%2147483647; return (s-1)/2147483646; }; }
// concrete apron with slab joints, stains, tyre marks and the gate's painted markings (1 px = 12.5 cm, 160 m square)
function apronTex(gate){ const N=1280, c=cv(N,N), g=c.getContext('2d'), r=rnd(7), m=N/160;
  g.fillStyle='#6d6e70'; g.fillRect(0,0,N,N);
  for(let x=0;x<32;x++)for(let y=0;y<32;y++){ const k=74+r()*20|0; g.fillStyle=`rgb(${k},${k},${k+2})`; g.fillRect(x*5*m,y*5*m,5*m,5*m); }
  for(let i=0;i<9000;i++){ const k=r()*255|0; g.fillStyle=`rgba(${k},${k},${k},${r()*0.08})`; g.fillRect(r()*N,r()*N,1+r()*3,1+r()*3); }
  for(let i=0;i<60;i++){ const x=r()*N,y=r()*N,rad=4+r()*40; const gr=g.createRadialGradient(x,y,0,x,y,rad); gr.addColorStop(0,'rgba(20,18,16,.35)'); gr.addColorStop(1,'rgba(20,18,16,0)'); g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2); }
  g.strokeStyle='rgba(30,30,32,.55)'; g.lineWidth=1.2; for(let i=0;i<=32;i++){ g.beginPath(); g.moveTo(i*5*m,0); g.lineTo(i*5*m,N); g.stroke(); g.beginPath(); g.moveTo(0,i*5*m); g.lineTo(N,i*5*m); g.stroke(); }
  // tyre marks along the lead-in line
  g.strokeStyle='rgba(15,15,15,.16)'; for(let i=0;i<14;i++){ g.lineWidth=2+r()*3; const o=(r()-.5)*8*m; g.beginPath(); g.moveTo(N/2+o,N); g.bezierCurveTo(N/2+o,N*.7,N/2+o*0.3,N*.5,N/2+o*.2,N*.35); g.stroke(); }
  const X=v=>N/2+v*m, Y=v=>N/2+v*m; // world x,z (metres) to pixels
  // yellow lead-in line with a curve in from the taxilane, and the stop bar
  g.strokeStyle='#e2b21c'; g.lineWidth=0.18*m*1.6; g.beginPath(); g.moveTo(X(0),Y(-30)); g.lineTo(X(0),Y(30)); g.bezierCurveTo(X(0),Y(48),X(-14),Y(56),X(-40),Y(58)); g.stroke();
  g.lineWidth=0.5*m; g.beginPath(); g.moveTo(X(-3),Y(-17)); g.lineTo(X(3),Y(-17)); g.stroke();
  // red equipment restraint lines and hatched no-park box by the nose
  g.globalAlpha=.6; g.strokeStyle='#a8322a'; g.lineWidth=0.15*m*1.6; g.strokeRect(X(-24),Y(-34),48*m,62*m);
  g.save(); g.beginPath(); g.rect(X(4),Y(-30),10*m,8*m); g.clip(); g.lineWidth=0.18*m; for(let i=-20;i<20;i+=1.5){ g.beginPath(); g.moveTo(X(4+i),Y(-30)); g.lineTo(X(14+i),Y(-22)); g.stroke(); } g.restore(); g.globalAlpha=1;
  g.strokeStyle='#e9e7df'; g.lineWidth=0.12*m*1.6; g.beginPath(); g.moveTo(X(-40),Y(36)); g.lineTo(X(60),Y(36)); g.stroke();
  // gate number painted on the apron
  g.save(); g.translate(X(9),Y(8)); g.rotate(Math.PI); g.fillStyle='rgba(230,180,30,.9)'; g.font=`700 ${7*m}px B612, Arial, sans-serif`; g.textAlign='center'; g.fillText(gate,0,0); g.restore();
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; return t; }
function glowTex(){ const c=cv(128,128), g=c.getContext('2d'), gr=g.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.12,'rgba(255,255,255,.85)'); gr.addColorStop(.35,'rgba(255,255,255,.2)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); }
let GLOW=null;
function glow(col,size,pos){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:col,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false})); s.scale.set(size,size,1); s.position.set(...pos); scene.add(s); return s; }
function box(w,h,d,mat,x,y,z,ry){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); if(ry)m.rotation.y=ry; m.castShadow=m.receiveShadow=true; scene.add(m); return m; }
// terminal glass wall texture: warm lit lounge, ceiling lights, mullions
function glassTex(){ const c=cv(1024,256), g=c.getContext('2d'), r=rnd(3);
  const gr=g.createLinearGradient(0,0,0,256); gr.addColorStop(0,'#2a2418'); gr.addColorStop(.5,'#6b5434'); gr.addColorStop(1,'#1c1812'); g.fillStyle=gr; g.fillRect(0,0,1024,256);
  for(let i=0;i<40;i++){ g.fillStyle='rgba(255,236,190,.9)'; g.fillRect(i*26+6,28,14,4); }
  for(let i=0;i<70;i++){ g.fillStyle=`rgba(20,16,12,${.5+r()*.4})`; const x=r()*1024,h=40+r()*30; g.fillRect(x,256-60-h*.2-h,7+r()*5,h); }
  g.fillStyle='#14171d'; for(let i=0;i<=32;i++)g.fillRect(i*32,0,3,256); g.fillRect(0,118,1024,4); g.fillRect(0,0,1024,10);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.wrapS=THREE.RepeatWrapping; return t; }
function bridgeTex(){ const c=cv(512,128), g=c.getContext('2d'); g.fillStyle='#a3a8b0'; g.fillRect(0,0,512,128);
  for(let x=0;x<512;x+=6){ g.fillStyle=x%12?'rgba(255,255,255,.10)':'rgba(0,0,0,.14)'; g.fillRect(x,0,3,128); }
  g.fillStyle='#1d2430'; g.fillRect(0,40,512,30); g.fillStyle='rgba(255,220,160,.55)'; for(let x=8;x<512;x+=64)g.fillRect(x,43,50,24);
  g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,118,512,10); g.fillStyle='rgba(255,255,255,.35)'; g.fillRect(0,0,512,3);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.wrapS=THREE.RepeatWrapping; t.repeat.set(3,1); return t; }
function build(gate){
  scene=new THREE.Scene(); const HOR=0xd98a5a, TOP=0x0b1430;
  scene.fog=new THREE.Fog(0x4a3a4e,120,900);
  // dusk sky dome with the sun just set behind the aircraft
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1500,40,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{sun:{value:new THREE.Vector3(0.35,0.02,1).normalize()}},
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform vec3 sun;varying vec3 vP;void main(){float h=vP.y;vec3 top=vec3(.035,.06,.16),mid=vec3(.30,.20,.36),low=vec3(.95,.52,.28),gnd=vec3(.08,.07,.09);
      vec3 c=h>0.0?mix(low,mix(mid,top,smoothstep(.12,.55,h)),smoothstep(0.0,.12,h)):mix(low*.5,gnd,smoothstep(0.0,.04,-h));
      float s=max(dot(vP,sun),0.0);c+=vec3(1.0,.62,.3)*pow(s,40.0)*.6+vec3(1.0,.8,.5)*pow(s,400.0)*1.5;
      c=mix(c,c*vec3(1.05,.95,1.0),smoothstep(.3,.0,abs(h-.05)));gl_FragColor=vec4(c,1.0);}`}));
  sky.renderOrder=-1; scene.add(sky);
  const hemi=new THREE.HemisphereLight(0x6e7fb8,0x3a2c2a,0.32); scene.add(hemi);
  const sunL=new THREE.DirectionalLight(0xffa060,1.3); sunL.position.set(60,12,160); scene.add(sunL);
  // apron floodlight from the terminal roof, casting the aircraft's shadow toward the camera's right
  const flood=new THREE.SpotLight(0xfff0d8,1.5,260,0.55,0.6,1); flood.position.set(-30,34,-70); flood.target.position.set(0,0,-2); scene.add(flood,flood.target);
  flood.castShadow=true; flood.shadow.mapSize.set(2048,2048); flood.shadow.camera.near=20; flood.shadow.camera.far=200; flood.shadow.bias=-0.0004; flood.shadow.radius=3;
  const fill=new THREE.PointLight(0xffc890,0.6,120,2); fill.position.set(22,10,-30); scene.add(fill);
  // ground
  const ap=new THREE.Mesh(new THREE.PlaneGeometry(160,160),new THREE.MeshStandardMaterial({map:apronTex(gate),roughness:.82,metalness:0})); ap.rotation.x=-Math.PI/2; ap.receiveShadow=true; scene.add(ap);
  const far=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.MeshStandardMaterial({color:0x3c3b3e,roughness:1})); far.rotation.x=-Math.PI/2; far.position.y=-0.03; far.receiveShadow=true; scene.add(far);
  // terminal and pier behind the camera's left, and a neighbouring gate
  const conc=new THREE.MeshStandardMaterial({color:0x8d9098,roughness:.8}), dark=new THREE.MeshStandardMaterial({color:0x2a2e36,roughness:.6,metalness:.3});
  const gl=glassTex(); gl.repeat.set(3,1);
  const glass=new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffffff,emissiveMap:gl,emissiveIntensity:.9,roughness:.15,metalness:.6});
  box(240,12,14,conc,30,6,-64); const gw=box(240,8,0.4,glass,30,6.5,-56.8); gw.castShadow=false; box(242,1.2,16,dark,30,12.6,-64);
  // jet bridge: rotunda, telescoping tunnel and the cab docked at the forward left door
  const brT=new THREE.MeshStandardMaterial({map:bridgeTex(),roughness:.5,metalness:.3,emissive:0x221a10}), brM=new THREE.MeshStandardMaterial({color:0x9ea4ad,roughness:.55,metalness:.35}), brD=new THREE.MeshStandardMaterial({color:0x5a6070,roughness:.6,metalness:.4});
  const rot=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,4,24),brM); rot.position.set(-14,4.6,-52); rot.castShadow=true; scene.add(rot);
  box(1.4,3,1.4,dark,-14,1.5,-52);
  const A=new THREE.Vector3(-14,4.6,-52), B=new THREE.Vector3(-4.6,4.3,-16.5), L=A.distanceTo(B), ang=Math.atan2(B.x-A.x,B.z-A.z);
  const tun=box(2.9,3.0,L-2,brT,(A.x+B.x)/2,4.5,(A.z+B.z)/2,ang); const tun2=box(2.6,2.7,L*0.45,brD,A.x+(B.x-A.x)*.3,4.5,A.z+(B.z-A.z)*.3,ang);
  for(let i=1;i<9;i++){ const k=i/9; box(3.0,0.12,0.12,dark,A.x+(B.x-A.x)*k,6.05,A.z+(B.z-A.z)*k,ang); }
  box(3.6,3.3,3.2,brM,B.x-1.2,4.4,B.z+0.3,ang+0.6); box(0.6,4.2,0.6,dark,A.x+(B.x-A.x)*.7,1.6,A.z+(B.z-A.z)*.7); box(3,0.7,1.2,dark,A.x+(B.x-A.x)*.7,0.4,A.z+(B.z-A.z)*.7,ang);
  // ground equipment: tug, GPU, belt loader, cones at the wingtips and engines
  const yel=new THREE.MeshStandardMaterial({color:0xe0b420,roughness:.5}), wht=new THREE.MeshStandardMaterial({color:0xd8dade,roughness:.5}), cone=new THREE.MeshStandardMaterial({color:0xff5a14,roughness:.6,emissive:0x401000});
  box(1.8,1.1,2.8,yel,-9,0.6,-26,0.3); box(1.2,0.25,5.5,dark,7.5,1.25,-2,0.25); box(1.5,0.7,3.2,yel,8.3,0.45,4.5,0.1);
  for(const [x,z] of [[17.5,1],[-17.5,1],[6,-5],[-6,-5],[0,20]]){ const c=new THREE.Mesh(new THREE.ConeGeometry(.22,.7,12),cone); c.position.set(x,.35,z); c.castShadow=true; scene.add(c); }
  // light masts with sodium glow, distant taxiway and runway lights, a neighbouring aircraft parked further down
  GLOW=glowTex();
  for(const [x,z] of [[-48,-30],[52,-24],[44,60]]){ box(0.5,30,0.5,dark,x,15,z); box(3,0.6,1.2,dark,x,30,z); glow(0xffd6a0,9,[x,29.6,z]); glow(0xffb070,26,[x,29.6,z]); }
  const pts=[],col=[]; const r=rnd(11); const pc=(c)=>{ const k=new THREE.Color(c); col.push(k.r,k.g,k.b); };
  for(let i=0;i<220;i++){ pts.push(-500+i*5,0.4,260+Math.sin(i*.3)*2); pc(i%2?0x4aa0ff:0x9fd0ff); }
  for(let i=0;i<160;i++){ pts.push(-400+i*7,0.4,520); pc(0xfff2d0); }
  for(let i=0;i<120;i++){ pts.push((r()-.5)*1800,0.4+r()*6,700+r()*300); pc(r()<.6?0xffb060:0xffe8c0); }
  const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3)); pg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  scene.add(new THREE.Points(pg,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,vertexColors:true,fog:false})));
  cam=new THREE.PerspectiveCamera(40,1,0.5,3000);
}
function addPlane(){ const P=FS.fgPlane; if(!P||!P.ready||!P.group)return false;
  plane=P.group.clone(true); const env=P.envFor?null:null; plane.position.set(0,0,0); plane.rotation.set(0,0,0);
  const pm=new THREE.PMREMGenerator(R); const c=cv(256,128), g=c.getContext('2d'), gr=g.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'#0b1430'); gr.addColorStop(.38,'#4b3358'); gr.addColorStop(.49,'#f0a060'); gr.addColorStop(.52,'#5a4a44'); gr.addColorStop(1,'#2a2a2c'); g.fillStyle=gr; g.fillRect(0,0,256,128);
  const et=new THREE.CanvasTexture(c); et.mapping=THREE.EquirectangularReflectionMapping; et.encoding=THREE.sRGBEncoding; const rt=pm.fromEquirectangular(et); pm.dispose(); et.dispose(); D._rt=rt;
  const seen=new Map(); plane.traverse(o=>{ if(!o.isMesh)return; o.castShadow=true; o.receiveShadow=true; const m0=o.material; if(!seen.has(m0)){ const m=m0.clone(); if('envMap' in m){ m.envMap=rt.texture; m.envMapIntensity=0.9; } seen.set(m0,m); } o.material=seen.get(m0); o.visible=true; });
  if(P.animate)P.animate(plane,1,0,0,0);
  // the model's wheels sit at y=-gearH: put them on the apron
  const bb=new THREE.Box3().setFromObject(plane); plane.position.y=-bb.min.y; scene.add(plane);
  const b2=new THREE.Box3().setFromObject(plane); D.bb=[b2.min.toArray(),b2.max.toArray()];
  const cx=(b2.min.x+b2.max.x)/2, len=b2.max.z-b2.min.z;
  beacons=[glow(0xff2a1a,2.2,[cx,b2.max.y-4.9,b2.min.z+len*0.47]),glow(0xff2a1a,2.2,[cx,0.9,b2.min.z+len*0.5])];
  strobes=[glow(0xff2020,1.4,[b2.max.x-0.2,3.5,b2.min.z+len*0.62]),glow(0x20ff60,1.4,[b2.min.x+0.2,3.5,b2.min.z+len*0.62])];
  return true; }
D.start=function(canvas,gate){ if(D.on)return true; D.on=true;
  try{ R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); }catch(e){ D.on=false; return false; }
  R.outputEncoding=THREE.sRGBEncoding; R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=0.85; R.shadowMap.enabled=true; R.shadowMap.type=THREE.PCFSoftShadowMap;
  R.setPixelRatio(Math.min(window.devicePixelRatio||1,matchMedia('(pointer:coarse)').matches?1:1.5));
  build(gate||'D8'); addPlane();
  D._mm=e=>{ mx=e.clientX/innerWidth-.5; my=e.clientY/innerHeight-.5; }; addEventListener('pointermove',D._mm);
  t0=performance.now(); if(!D.manual){ const loop=now=>{ if(!D.on)return; raf=requestAnimationFrame(loop); D.frame(now); }; raf=requestAnimationFrame(loop); } return true; };
D.frame=function(now){ const c=R.domElement, w=c.clientWidth, h=c.clientHeight; if(!w)return;
  if(c.width!==Math.round(w*R.getPixelRatio())){ R.setSize(w,h,false); cam.aspect=w/h; cam.fov=w/h<1?62:40; cam.updateProjectionMatrix(); }
  if(!plane&&now-waitT>400){ waitT=now; addPlane(); }
  const t=(now-t0)/1000, k=w/h<1?1:0;
  const cp=D.cam||CAM, lk=D.look||LOOK;
  const pc=k?[14,4,-44]:cp, pl=k?[1,10.5,-6]:lk; cam.position.set(pc[0]+Math.sin(t*.07)*2.2+mx*2,pc[1]+Math.sin(t*.05)*.5-my*1,pc[2]); cam.lookAt(pl[0],pl[1],pl[2]);
  const bOn=(t%1.2)<0.12, sOn=(t%1.6)<0.06||((t%1.6)>0.16&&(t%1.6)<0.2);
  for(const b of beacons)b.material.opacity=bOn?1:0.06; for(const s of strobes)s.material.opacity=sOn?1:0.75;
  R.render(scene,cam); };
D.stop=function(){ if(!D.on)return; D.on=false; cancelAnimationFrame(raf); removeEventListener('pointermove',D._mm);
  if(R){ scene.traverse(o=>{ if(o.geometry&&!(plane&&isPlaneGeo(o)))o.geometry.dispose(); if(o.material&&o.material.map&&o.material.map.isCanvasTexture)o.material.map.dispose(); }); if(D._rt)D._rt.dispose(); R.dispose(); R=null; plane=null; beacons=[]; strobes=[]; } };
function isPlaneGeo(o){ let p=o; while(p){ if(p===plane)return true; p=p.parent; } return false; }
})();
