/* FlightGear A320neo exterior (legoboyvdlp/A320-family, GPL-2.0), converted to a compact binary.
   Generic livery: logos, airline marks and registration removed. See models/fg-a320neo/LICENSE-GPL2.txt */
(function(){
const P=FS.fgPlane={ready:false,group:null,mats:[]};
const BASE='models/fg-a320neo/';
const TEX={'Fuse-Main.png':'fuse.jpg','LandingGears.png':'gear.jpg','engine-leap1a.png':'engine.jpg','placards.png':'placards.webp','Static-Elements.png':'static.jpg'};
function texLoad(f,base){ return new Promise(res=>{ new THREE.TextureLoader().load((base||BASE)+f,t=>{ t.encoding=THREE.sRGBEncoding; t.anisotropy=8; res(t); },undefined,()=>res(null)); }); }
async function gunzip(r){ const b=await r.arrayBuffer(), u=new Uint8Array(b,0,2); if(u[0]!==0x1f||u[1]!==0x8b)return b; if(typeof DecompressionStream==='undefined')throw new Error('no DecompressionStream'); return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
// one geometry file per type; OFF aligns it with the flight model: main wheels under the reference point, wheel bottoms at y = -gearH
// (the A321neo is the A320 with its fuselage plugs added; the 777-300ER is the FlightGear 777 by Franck VMD, GPL-2.0, white livery)
const TYPES={A320N:{geo:'a320',gz:true,off:[0,0.89,2.48]},A220:{geo:'a220',base:'models/fg-a220/',gz:true,off:[0,2.84,0.55]},A21N:{geo:'a321',gz:true,off:[0,0.89,2.48]},B77W:{geo:'b77w',base:'models/fg-b777/',gz:true,off:[0,0.74,-7.0],glassOut:0.025},B789:{geo:'b789',base:'models/fg-b787/',gz:true,off:[0,-0.04,-2.13]},A333:{geo:'a333',base:'models/fg-a330/',gz:true,off:[0,0.16,-5.83]},B738:{geo:'b738',base:'models/fg-b738/',gz:true,off:[0,0.07,-0.29]},B748:{geo:'b748',base:'models/fg-b748/',gz:true,off:[0,0.06,-3.8]},A359:{geo:'a350',base:'models/fg-a350/',gz:true,off:[0,-0.5,-33.46]},A388:{geo:'a380',base:'models/fg-a380/',gz:true,off:[0,-6.16,-42.0]}};
const loads={}; const texP={};
P.load=function(id){ id=TYPES[id]?id:'A320N'; return loads[id]||(loads[id]=loadGeo(TYPES[id]).then(r=>{ r.userData.ac=id; return r; })); };
function texsFor(T){ const b=T.base||BASE; if(!texP[b])texP[b]=(async()=>{ const map=T.base?await fetch(b+'tex.json').then(r=>r.json()):TEX; const t={}; await Promise.all(Object.entries(map).map(async([k,f])=>{ t[k]=await texLoad(f,b); })); return t; })(); return texP[b]; }
async function loadGeo(T){ const b=T.base||BASE;
  const [j,bin]=await Promise.all([fetch(b+T.geo+'.json').then(r=>r.json()),T.gz?fetch(b+T.geo+'.bin.gz').then(r=>{ if(!r.ok)throw new Error('geo '+r.status); return gunzip(r); }):fetch(b+T.geo+'.bin.txt').then(r=>r.text()).then(t=>{ const s=atob(t.trim()), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i); return u.buffer; })]);
  const texs=await texsFor(T); const OFF=new THREE.Vector3().fromArray(T.off);
  const root=new THREE.Group(); root.name='fgA320'; root.position.copy(OFF);
  const groups={}; const piv=j.pivots;
  function grp(an){ if(!an)return root; if(groups[an])return groups[an]; const g=new THREE.Group(); g.name=an; const p=piv[an]; const isFan=an.startsWith('fan');
    const px=isFan?p[3]:p[0], py=isFan?p[4]:p[1], pz=isFan?p[5]:p[2]; g.position.set(px,py,pz); g.userData.anim=an; g.userData.inner=new THREE.Vector3(-px,-py,-pz); root.add(g); groups[an]=g; return g; }
  const cache={};
  function mat(e){ const key=(e.tex||'')+'|'+e.kind+'|'+e.rgb.join(',')+'|'+e.two; if(cache[key])return cache[key]; let m; const map=e.tex?texs[e.tex]:null;
    if(e.kind==='glass') m=new THREE.MeshPhysicalMaterial({color:0x10161c,roughness:0.06,metalness:0.1,clearcoat:1,clearcoatRoughness:0.03,envMapIntensity:1.4});
    else if(e.tex==='Fuse-Main.png'||(T.base&&e.kind==='liv')) m=new THREE.MeshPhysicalMaterial({map,color:new THREE.Color().setRGB(...e.rgb.map(v=>Math.max(0.2,v))),roughness:0.34,metalness:0.0,clearcoat:0.8,clearcoatRoughness:0.18});
    else if(e.tex==='placards.png') m=new THREE.MeshStandardMaterial({map,roughness:0.5,transparent:true,alphaTest:0.3,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    else if(e.tex==='LandingGears.png') m=new THREE.MeshStandardMaterial({map,roughness:0.45,metalness:0.5});
    else if(e.tex==='engine-leap1a.png') m=new THREE.MeshStandardMaterial({map,roughness:0.38,metalness:0.35});
    else if(map) m=new THREE.MeshStandardMaterial({map,roughness:T.base?0.55:0.5,metalness:T.base?0.06:0.2});
    else m=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(...e.rgb),roughness:0.4,metalness:0.6});
    if(e.two)m.side=THREE.DoubleSide; soft(m); cache[key]=m; P.mats.push(m); return m; }
  for(const e of j.parts){
    const g=new THREE.BufferGeometry();
    let pos=new Float32Array(bin,e.p,e.nv*3);
    // cabin window panes that sit a few millimetres inside the skin: the skin's badly cut window holes hide half of
    // each pane, so they show as dashes and triangles. Lift side-facing panes just outside the skin.
    if(T.glassOut&&e.kind==='glass'){ const n=new Int8Array(bin,e.n,e.nv*3); pos=pos.slice(); for(let i=0;i<e.nv;i++){ const nx=n[i*3]/127, x=pos[i*3]; if(Math.abs(nx)<0.6||Math.abs(x)<1)continue; const s=(nx*x>0?1:-1)*T.glassOut; pos[i*3]+=nx*s; pos[i*3+1]+=n[i*3+1]/127*s; pos[i*3+2]+=n[i*3+2]/127*s; } }
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(bin,e.n,e.nv*3),3,true));
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(bin,e.uv,e.nv*2),2));
    g.setIndex(new THREE.BufferAttribute(e.i32?new Uint32Array(bin,e.i,e.ni):new Uint16Array(bin,e.i,e.ni),1));
    const parent=grp(e.anim); if(e.anim){ const v=parent.userData.inner; g.translate(v.x,v.y,v.z); }
    g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat(e)); m.castShadow=e.tex!=='placards.png'&&e.kind!=='glass'; m.receiveShadow=e.kind==='liv'||e.tex==='Fuse-Main.png';
    m.userData.kind=e.kind; m.userData.tex=e.tex; parent.add(m);
  }
  const LV=LIVERY[T.geo]; if(LV){ try{ await addLivery(root,j,bin,LV); }catch(e){ console.warn('livery',e); } }
  P.group=P.group||root; P.ready=true; return root;
}
// Heading Zero house livery: fuselage titles and a tail emblem as thin decal shells over the skin (geometry frame, metres)
const LIVERY={
  a320:{title:{z:[-13.6,-1.6],y:[1.04,1.92]},fin:{z:[11.3,19.6],y:[2.25,8.1],e:[16.6,5.5],r:0.95}},
  a321:{title:{z:[-17.8,-5.8],y:[1.04,1.92]},fin:{z:[14.0,22.3],y:[2.25,8.1],e:[19.3,5.5],r:0.95}},
  a333:{title:{z:[-20.8,-6.2],y:[1.5,2.55]},fin:{z:[24.0,38.0],y:[3.0,11.5],e:[31.9,7.5],r:1.25}},
  b77w:{title:{z:[-26.0,-7.6],y:[1.55,2.8]},fin:{z:[32.6,43.6],y:[3.4,12.6],e:[39.9,8.6],r:1.65},finAll:true},
  b789:{title:{z:[-23.2,-6.6],y:[2.9,4.08]},fin:{z:[21.5,35.0],y:[4.3,13.5],e:[29.3,8.3],r:1.3}},
  a220:{title:{z:[-13.5,-5.0],y:[-1.15,-0.62]},fin:{z:[10.2,18.5],y:[0.0,5.7],e:[15.6,3.0],r:0.75}},
  b738:{title:{z:[-14.2,-3.4],y:[1.42,2.12]},fin:{z:[9.0,21.6],y:[2.2,9.95],e:[15.3,6.0],r:1.1}},
  b748:{title:{z:[-28.0,-14.0],y:[3.75,4.75]},fin:{z:[26.0,46.6],y:[4.0,14.35],e:[36.3,9.0],r:1.7}},
  a350:{title:{z:[8.8,23.5],y:[2.55,3.4]},fin:{z:[54.0,67.2],y:[4.4,13.2],e:[61.6,7.9],r:1.3}},
  a380:{title:{z:[14.0,36.0],y:[8.55,9.95]},fin:{z:[60.6,82.6],y:[9.5,24.0],e:[71.6,16.5],r:2.0}}};
const NAVY='#13203c', ORANGE='#ff7a3d', PL=[[32,2],[37,22],[58,35],[58,41],[37,35],[35,52],[43,58],[43,62],[32,59],[21,62],[21,58],[29,52],[27,35],[6,41],[6,35],[27,22]];
function glyph(g,cx,cy,s,rot){ g.save(); g.translate(cx,cy); g.rotate(rot); g.beginPath(); PL.forEach(([x,y],i)=>{ const X=(x-32)*s, Y=(y-32)*s; i?g.lineTo(X,Y):g.moveTo(X,Y); }); g.closePath(); g.fill(); g.restore(); }
function titleArt(len,h){ const W=2048, H=Math.max(64,Math.round(W*h/len)), c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d');
  const fs=Math.round(H*0.74); g.font=fs+'px Michroma'; g.textBaseline='middle'; const wl=g.measureText('HEADING').width, wr=g.measureText('ZERO').width, gap=H*0.95, tot=wl+wr+gap*1.25;
  let x=(W-tot)/2; g.fillStyle=NAVY; g.fillText('HEADING',x,H*0.53); g.fillStyle=ORANGE; glyph(g,x+wl+gap*0.62,H*0.5,gap/64*0.9,Math.PI/2); g.fillStyle=NAVY; g.fillText('ZERO',x+wl+gap*1.25,H*0.53); return c; }
function finArt(F){ const zl=F.z[1]-F.z[0], yl=F.y[1]-F.y[0], k=1024/Math.max(zl,yl), W=Math.round(zl*k), H=Math.round(yl*k), c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d');
  const X=z=>(z-F.z[0])*k, Y=y=>(F.y[1]-y)*k, b=2; g.fillStyle=NAVY; g.fillRect(b,b,W-2*b,H-2*b);
  const band=(a0,a1,b0,b1,col)=>{ g.fillStyle=col; g.beginPath(); g.moveTo(b,H-a0*H); g.lineTo(W-b,H-a1*H); g.lineTo(W-b,H-b1*H); g.lineTo(b,H-b0*H); g.closePath(); g.fill(); };
  g.save(); g.beginPath(); g.rect(b,b,W-2*b,H-2*b); g.clip(); band(0.10,0.52,-0.02,0.40,ORANGE); band(0.165,0.585,0.135,0.555,'#ffc896'); g.restore();
  const cx=X(F.e[0]), cy=Y(F.e[1]), r=F.r*k, w=r*0.16; g.strokeStyle='#fff'; g.lineWidth=w; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.stroke();
  g.fillStyle='#fff'; g.beginPath(); g.moveTo(cx-r*0.14,cy-r-w*0.45); g.lineTo(cx+r*0.14,cy-r-w*0.45); g.lineTo(cx,cy-r-w*2.0); g.closePath(); g.fill();
  g.fillStyle=ORANGE; glyph(g,cx,cy,r*1.25/64,0); return c; }
async function addLivery(root,j,bin,LV){
  if(document.fonts&&document.fonts.load) await Promise.race([document.fonts.load('40px Michroma'),new Promise(r=>setTimeout(r,2500))]);
  const shell=(R,all,nmin,xmax,art)=>{ const pos=[],nor=[],uv=[];
    for(const e of j.parts){ if(e.anim||e.kind==='glass'||(!all&&e.kind!=='liv'))continue;
      const Pp=new Float32Array(bin,e.p,e.nv*3), Nn=new Int8Array(bin,e.n,e.nv*3), I=e.i32?new Uint32Array(bin,e.i,e.ni):new Uint16Array(bin,e.i,e.ni);
      for(let t=0;t<I.length;t+=3){ const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;
        const zmin=Math.min(Pp[a+2],Pp[b+2],Pp[c+2]), zmax=Math.max(Pp[a+2],Pp[b+2],Pp[c+2]), ymin=Math.min(Pp[a+1],Pp[b+1],Pp[c+1]), ymax=Math.max(Pp[a+1],Pp[b+1],Pp[c+1]);
        if(zmax<R.z[0]||zmin>R.z[1]||ymax<R.y[0]||ymin>R.y[1])continue;
        const cx=(Pp[a]+Pp[b]+Pp[c])/3; if(xmax&&Math.abs(cx)>xmax)continue;
        const ux=Pp[b]-Pp[a],uy=Pp[b+1]-Pp[a+1],uz=Pp[b+2]-Pp[a+2],vx=Pp[c]-Pp[a],vy=Pp[c+1]-Pp[a+1],vz=Pp[c+2]-Pp[a+2];
        const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, nl=Math.hypot(nx,ny,nz)||1; if(Math.abs(nx)/nl<nmin)continue;
        const vn=Nn[a]+Nn[b]+Nn[c]; const side=(Math.abs(vn)>20?vn:cx)<0?-1:1;
        for(const q of [a,b,c]){ const n0=Nn[q]/127,n1=Nn[q+1]/127,n2=Nn[q+2]/127; pos.push(Pp[q]+n0*0.012,Pp[q+1]+n1*0.012,Pp[q+2]+n2*0.012); nor.push(n0,n1,n2);
          let u=(Pp[q+2]-R.z[0])/(R.z[1]-R.z[0]); if(side>0)u=1-u; uv.push(u,(Pp[q+1]-R.y[0])/(R.y[1]-R.y[0])); } } }
    if(!pos.length)return;
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const t=new THREE.CanvasTexture(art); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
    const m=new THREE.MeshPhysicalMaterial({map:t,transparent:true,depthWrite:false,roughness:0.34,metalness:0,clearcoat:0.8,clearcoatRoughness:0.18,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    soft(m); P.mats.push(m); if(P._rt){ m.envMap=P._rt.texture; m.envMapIntensity=P.ENV; }
    const mesh=new THREE.Mesh(g,m); mesh.receiveShadow=true; mesh.renderOrder=2; mesh.userData.kind='liv'; mesh.name='hzLivery'; root.add(mesh); };
  const T=LV.title; shell(T,false,0.4,0,titleArt(T.z[1]-T.z[0],T.y[1]-T.y[0]));
  const F=LV.fin; shell(F,!!LV.finAll,0.2,0.9,finArt(F)); }
// cockpit view hides the fuselage skin and windscreen (wings and engines stay visible from the side windows)
// exterior exposure: white paint under sun + sky + reflections went past 1.0 and clipped flat white.
// The plane's own materials get a lower exposure and a soft knee that rolls highlights off smoothly.
P.EXPO=0.72; P.KNEE=0.6; P.ENV=0.5;
const UEXPO={value:P.EXPO}, UKNEE={value:P.KNEE};
// full exposure in low light (night/dusk stay as they were), lower in bright sun
P.setLight=function(sun){ const k=Math.min(1,Math.max(0,(sun-0.3)/0.6)); UEXPO.value=1+(P.EXPO-1)*k; };
function soft(m){ m.onBeforeCompile=sh=>{ sh.uniforms.uExpo=UEXPO; sh.uniforms.uKnee=UKNEE;
  sh.fragmentShader='uniform float uExpo; uniform float uKnee;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',
  '#include <tonemapping_fragment>\n{ vec3 c=gl_FragColor.rgb*uExpo; float mx=max(max(c.r,c.g),c.b); if(mx>uKnee){ float w=1.0-uKnee; float n=uKnee+w*(1.0-exp(-(mx-uKnee)/w)); c*=n/mx; } gl_FragColor.rgb=c; }'); };
  m.customProgramCacheKey=()=>'hzsoft'; }
P.setExterior=function(g,ext){ g.traverse(o=>{ if(o.isMesh&&(o.userData.kind==='liv'||o.userData.kind==='glass'||o.userData.kind==='int'))o.visible=ext; }); };
P.animate=function(g,gp,n1L,n1R,dt){ for(const c of g.children){ const a=c.userData.anim; if(!a)continue;
  if(a==='gL'){ c.rotation.z=(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='gR'){ c.rotation.z=-(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='gN'||a==='gBL'||a==='gBR'){ c.rotation.x=(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='fanL'||a==='fanL2') c.rotation.z+=dt*(n1L||0)*0.9;
  else if(a==='fanR'||a==='fanR2') c.rotation.z+=dt*(n1R||0)*0.9; } };
P.envFor=function(renderer,top,hor,ground){
  const c=document.createElement('canvas'); c.width=256; c.height=128; const g=c.getContext('2d'); const hx=v=>'#'+new THREE.Color(v).getHexString();
  const gr=g.createLinearGradient(0,0,0,128); gr.addColorStop(0,hx(top)); gr.addColorStop(0.47,hx(hor)); gr.addColorStop(0.5,hx(hor)); gr.addColorStop(0.53,hx(new THREE.Color(hor).lerp(new THREE.Color(ground),0.6))); gr.addColorStop(1,hx(ground)); g.fillStyle=gr; g.fillRect(0,0,256,128);
  const t=new THREE.CanvasTexture(c); t.mapping=THREE.EquirectangularReflectionMapping; t.encoding=THREE.sRGBEncoding;
  const pm=new THREE.PMREMGenerator(renderer); const rt=pm.fromEquirectangular(t); pm.dispose(); t.dispose();
  if(P._rt)P._rt.dispose(); P._rt=rt; for(const mm of P.mats){ mm.envMap=rt.texture; if(mm.envMapIntensity===1||mm.envMapIntensity===0.8)mm.envMapIntensity=P.ENV; mm.needsUpdate=true; } return rt.texture; };
})();
