/* FlightGear A320neo exterior (legoboyvdlp/A320-family, GPL-2.0), converted to a compact binary.
   Generic livery: logos, airline marks and registration removed. See models/fg-a320neo/LICENSE-GPL2.txt */
(function(){
const P=FS.fgPlane={ready:false,group:null,mats:[]};
const BASE='models/fg-a320neo/';
const TEX={'Fuse-Main.png':'fuse.jpg','LandingGears.png':'gear.jpg','engine-leap1a.png':'engine.jpg','placards.png':'placards.png','Static-Elements.png':'static.jpg'};
function texLoad(f,base){ return new Promise(res=>{ new THREE.TextureLoader().load((base||BASE)+f,t=>{ t.encoding=THREE.sRGBEncoding; t.anisotropy=8; res(t); },undefined,()=>res(null)); }); }
async function gunzip(r){ const b=await r.arrayBuffer(), u=new Uint8Array(b,0,2); if(u[0]!==0x1f||u[1]!==0x8b)return b; if(typeof DecompressionStream==='undefined')throw new Error('no DecompressionStream'); return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
// one geometry file per type; OFF aligns it with the flight model: main wheels under the reference point, wheel bottoms at y = -gearH
// (the A321neo is the A320 with its fuselage plugs added; the 777-300ER is the FlightGear 777 by Franck VMD, GPL-2.0, white livery)
const TYPES={A320N:{geo:'a320',off:[0,0.89,2.48]},A21N:{geo:'a321',off:[0,0.89,2.48]},B77W:{geo:'b77w',base:'models/fg-b777/',gz:true,off:[0,0.74,-7.0]},B789:{geo:'b789',base:'models/fg-b787/',gz:true,off:[0,-0.04,-2.13]}};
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
    if(e.two)m.side=THREE.DoubleSide; cache[key]=m; P.mats.push(m); return m; }
  for(const e of j.parts){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bin,e.p,e.nv*3),3));
    g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(bin,e.n,e.nv*3),3,true));
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(bin,e.uv,e.nv*2),2));
    g.setIndex(new THREE.BufferAttribute(e.i32?new Uint32Array(bin,e.i,e.ni):new Uint16Array(bin,e.i,e.ni),1));
    const parent=grp(e.anim); if(e.anim){ const v=parent.userData.inner; g.translate(v.x,v.y,v.z); }
    g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat(e)); m.castShadow=e.tex!=='placards.png'&&e.kind!=='glass'; m.receiveShadow=e.kind==='liv'||e.tex==='Fuse-Main.png';
    m.userData.kind=e.kind; m.userData.tex=e.tex; parent.add(m);
  }
  P.group=P.group||root; P.ready=true; return root;
}
// cockpit view hides the fuselage skin and windscreen (wings and engines stay visible from the side windows)
P.setExterior=function(g,ext){ g.traverse(o=>{ if(o.isMesh&&(o.userData.kind==='liv'||o.userData.kind==='glass'))o.visible=ext; }); };
P.animate=function(g,gp,n1L,n1R,dt){ for(const c of g.children){ const a=c.userData.anim; if(!a)continue;
  if(a==='gL'){ c.rotation.z=(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='gR'){ c.rotation.z=-(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='gN'){ c.rotation.x=(1-gp)*Math.PI/2*0.97; c.visible=gp>0.02; }
  else if(a==='fanL') c.rotation.z+=dt*(n1L||0)*0.9;
  else if(a==='fanR') c.rotation.z+=dt*(n1R||0)*0.9; } };
P.envFor=function(renderer,top,hor,ground){
  const c=document.createElement('canvas'); c.width=256; c.height=128; const g=c.getContext('2d'); const hx=v=>'#'+new THREE.Color(v).getHexString();
  const gr=g.createLinearGradient(0,0,0,128); gr.addColorStop(0,hx(top)); gr.addColorStop(0.47,hx(hor)); gr.addColorStop(0.5,hx(hor)); gr.addColorStop(0.53,hx(new THREE.Color(hor).lerp(new THREE.Color(ground),0.6))); gr.addColorStop(1,hx(ground)); g.fillStyle=gr; g.fillRect(0,0,256,128);
  const t=new THREE.CanvasTexture(c); t.mapping=THREE.EquirectangularReflectionMapping; t.encoding=THREE.sRGBEncoding;
  const pm=new THREE.PMREMGenerator(renderer); const rt=pm.fromEquirectangular(t); pm.dispose(); t.dispose();
  if(P._rt)P._rt.dispose(); P._rt=rt; for(const mm of P.mats){ mm.envMap=rt.texture; if(mm.envMapIntensity===1)mm.envMapIntensity=0.8; mm.needsUpdate=true; } return rt.texture; };
})();
