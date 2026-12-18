/* Real A320 flight deck: FlightGear A320 Family model (legoboyvdlp/A320-family, GPL-2.0), converted to a
   compact quantised binary (tools: heading-zero/tools/deck/fdconv.py). Sits in the FlightGear exterior's
   frame, so windows and frames line up. Our live PFD/ND/ECAM/MCDU canvases are drawn on its screens and its
   buttons, knobs and levers take over the clickable controls of the simple built-in cockpit (cockpit.js). */
(function(){
const D=FS.fgDeck={ready:false,loading:false,active:false,group:null,screens:{},parts:{},mats:[]};
const BASE='models/fg-a320deck/';
// captain's eye in the deck frame (metres): x right, y up, -z forward
D.eye=new THREE.Vector3(-0.53,0.47,-16.32);
// built-in control name -> FlightGear object(s)
const MAP={'AP 1':'ap1','AP 2':'ap2','A/THR':'a-thr','APPR':'appr','LOC':'loc','Altitude knob':'alt-sel','Heading knob':'hdg_sel','Speed knob':'spd-sel','V/S knob':'vs-sel',
  'SPD/MACH':'spd-mach','HDG-V/S / TRK-FPA':'hdg-vs','Flight director':'fd1','Flap lever':'FlapsLever','Landing gear lever':'gear_lever','Parking brake':'ParkBrk',
  'Speed brake lever':'SpdBrk','Thrust lever 1':'thr_l_body','Thrust lever 2':'thr_r_body','Sidestick':'sidestick_1','MASTER WARN':'master_warning','MASTER CAUT':'master_caution',
  'Pitch trim wheel':'trim_1','Rudder trim':'RudderTrim','Nosewheel tiller':'tiller','APU MASTER SW':'APUMasterBtn','APU START':'APUStartBtn','APU BLEED':'APUBleedBtn','APU GEN':'APUGenBtn',
  'BAT 1':'BatteryBtn1','BAT 2':'BatteryBtn2','EXT PWR':'ExtPwrBtn','GEN 1':'Gen1Btn','GEN 2':'Gen2Btn','ENG 1 BLEED':'Eng1BleedBtn','ENG 2 BLEED':'Eng2BleedBtn',
  'PACK 1':'ACPack1Btn','PACK 2':'ACPack2Btn','ENG 1 ANTI ICE':'Eng1AntiIceBtn','ENG 2 ANTI ICE':'Eng2AntiIceBtn',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
// captain's MCDU keys (FlightGear *.cpt objects)
for(let i=1;i<=6;i++){ MAP['LSK '+i+'L']='L'+i+'.cpt'; MAP['LSK '+i+'R']='R'+i+'.cpt'; }
for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ/0123456789'.split(''))MAP['MCDU '+ch]=ch.toLowerCase()+'.cpt';
Object.assign(MAP,{'MCDU .':'.cpt','MCDU +/-':'+/-.cpt','MCDU SP':'sp.cpt','MCDU OVFY':'overfly.cpt','MCDU CLR':'clr.cpt','DIR':'dir.cpt','PROG':'prog.cpt','PERF':'perf.cpt','INIT':'init.cpt','DATA':'data.cpt',
  'F-PLN':'f-pln.cpt','RAD NAV':'radnav.cpt','FUEL PRED':'fuel-pred.cpt','AIRPORT':'airport.cpt','UP':'up.cpt','DOWN':'down.cpt','NEXT PAGE':'right.cpt','MCDU MENU':'mcdu.cpt'});
function texLoad(f){ return new Promise(res=>{ new THREE.TextureLoader().load(BASE+f,t=>{ t.encoding=THREE.sRGBEncoding; t.anisotropy=8; res(t); },undefined,()=>res(null)); }); }
async function gunzip(r){ const b=await r.arrayBuffer(), u=new Uint8Array(b,0,2); if(u[0]!==0x1f||u[1]!==0x8b)return b; /* already decoded by the server */ if(typeof DecompressionStream==='undefined')throw new Error('no DecompressionStream'); return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
D.load=function(){ if(D._p)return D._p; D.loading=true; D._p=(async()=>{
  const [j,bin,tm]=await Promise.all([fetch(BASE+'deck.json').then(r=>r.json()),fetch(BASE+'deck.bin.gz').then(r=>{ if(!r.ok)throw new Error('deck '+r.status); return gunzip(r); }),fetch(BASE+'tex.json').then(r=>r.json())]);
  const texs={}; await Promise.all(Object.entries(tm).map(async([k,f])=>{ texs[k]=await texLoad(f); }));
  const root=new THREE.Group(); root.name='fgDeck'; root.visible=false;
  const cache={}; const lo=j.lo, sc=j.sc;
  function mat(e){ const key=(e.tex||'')+'|'+e.rgb.join(',')+'|'+e.two+'|'+e.trans; if(cache[key])return cache[key]; const map=e.tex?texs[e.tex]:null; let m;
    if(/^(fd_glare|hud|inop|hud_box_grid)\.png$/.test(e.tex)) m=new THREE.MeshStandardMaterial({map,roughness:0.15,metalness:0,transparent:true,depthWrite:false,opacity:0.45});
    else if(map){ const cut=/(ECAM|fcu|fcu2|MCDU_screen|dcdu-screen)\.png$/.test(e.tex); m=new THREE.MeshStandardMaterial({map,roughness:e.tex==='fd_leather.png'?0.55:0.78,metalness:0,transparent:cut,alphaTest:cut?0.05:0,emissive:0x000000,emissiveMap:map}); }
    else m=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(...e.rgb),roughness:0.7,metalness:0});
    if(e.trans>0.01&&!map){ m.transparent=true; m.opacity=1-e.trans; m.depthWrite=false; }
    if(e.two)m.side=THREE.DoubleSide; m.envMapIntensity=0.45; cache[key]=m; D.mats.push(m); return m; }
  for(const e of j.parts){
    // movable parts hinge at the bottom centre of their bounding box (offset applied here: translate() would break the int8 normals in r128)
    const pv=e.name?new THREE.Vector3((e.lo[0]+e.hi[0])/2,e.lo[1],(e.lo[2]+e.hi[2])/2):new THREE.Vector3();
    const q=new Uint16Array(bin,e.p,e.nv*3), P=new Float32Array(e.nv*3); for(let i=0;i<e.nv;i++){ P[i*3]=lo[0]+q[i*3]*sc[0]-pv.x; P[i*3+1]=lo[1]+q[i*3+1]*sc[1]-pv.y; P[i*3+2]=lo[2]+q[i*3+2]*sc[2]-pv.z; }
    const qu=new Uint16Array(bin,e.uv,e.nv*2), U=new Float32Array(e.nv*2); for(let i=0;i<e.nv;i++){ U[i*2]=e.uv0[0]+qu[i*2]*e.uvs[0]; U[i*2+1]=e.uv0[1]+qu[i*2+1]*e.uvs[1]; }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(P,3));
    g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(bin,e.n,e.nv*3),3,true));
    g.setAttribute('uv',new THREE.BufferAttribute(U,2));
    // baked ambient occlusion (0-255 per vertex) as a vertex colour: dark corners, contact shadows round buttons
    if(e.ao!=null){ const a=new Uint8Array(bin,e.ao,e.nv), C=new Uint8Array(e.nv*3); for(let i=0;i<e.nv;i++){ const v=Math.round(255*0.88*Math.pow(a[i]/255,2.0)); C[i*3]=C[i*3+1]=C[i*3+2]=v; } g.setAttribute('color',new THREE.BufferAttribute(C,3,true)); }
    g.setIndex(new THREE.BufferAttribute(e.i32?new Uint32Array(bin,e.i,e.ni):new Uint16Array(bin,e.i,e.ni),1));
    let m;
    if(e.name&&/screen/.test(e.name)){ m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x050505})); if(e.name==='uecam.screen2'){ m.visible=false; } else D.screens[e.name]=m; }
    else { const mm=mat(e); if(e.ao!=null&&!mm.vertexColors){ mm.vertexColors=true; } m=new THREE.Mesh(g,mm); m.castShadow=true; m.receiveShadow=true; }
    if(/^(hud|inop|hud_box_grid)\.png$/.test(e.tex))m.visible=false; // HUD combiner is an option the A320neo here doesn't have
    if(e.name){ const h=new THREE.Group(); h.position.copy(pv); h.add(m); root.add(h); m.userData.hinge=h; m.userData.c=new THREE.Vector3(0,(e.hi[1]-e.lo[1])/2,0); D.parts[e.name]=m; }
    else root.add(m);
    g.computeBoundingSphere(); m.name=e.name||'';
  }
  D.group=root; D.ready=true; D.loading=false; return root; })(); return D._p; };

// hand the built-in cockpit's screens and controls over to the deck
D.attach=function(fgRoot){ const C=FS.cockpit; if(!C||!D.group)return; fgRoot.add(D.group); const FP=FS.fgPlane; for(const m of D.mats){ FP.mats.push(m); if(FP._rt){ m.envMap=FP._rt.texture; m.needsUpdate=true; } }
  for(const sc of C.scr||[]){ const nm=sc.kind==='pfd'?(sc.side?'pfd2.screen':'pfd1.screen'):sc.kind==='nd'?(sc.side?'ND_R.screen':'ND.screen'):sc.kind==='ewd'?'uecam.screen':sc.kind==='sd'?'lecam.screen':sc.kind==='mcdu'?(C.mcdus.indexOf(sc.mcdu)===1?'mcdu2.screen':'mcdu1.screen'):null;
    const m=nm&&D.screens[nm]; if(m){ const mm=new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,emissiveMap:sc.t,roughness:0.08,metalness:0,envMapIntensity:0.35}); if(FS.fgPlane._rt)mm.envMap=FS.fgPlane._rt.texture; FS.fgPlane.mats.push(mm); m.material=mm; } }
  fcuBuild();
  D.oldClick=C.clickables.slice(); D.newClick=[];
  for(const o of D.oldClick){ const def=o.userData.ctl; if(!def)continue; const fn=MAP[def.name]; const m=fn&&D.parts[fn]; if(!m||m.userData.ctl)continue; m.userData.ctl=def; D.newClick.push(m); }
  D.wired=true; };
D.setActive=function(on){ const C=FS.cockpit; if(!D.wired||on===D.active)return; D.active=on; C.clickables.length=0; for(const o of (on?D.newClick:D.oldClick))C.clickables.push(o); };

// FCU windows: FlightGear's digit decals are replaced by our own amber read-outs
const FCU=[];
function fcuBuild(){ const P=D.parts; for(const n of ['spd.dash','vs.dash'])if(P[n])P[n].visible=false;
  // digit row of the FCU display strip (deck frame, metres)
  const win=(x,w,draw)=>{ const h=0.0048, cv=document.createElement('canvas'); cv.width=Math.round(w*12000); cv.height=Math.round(h*12000); const t=new THREE.CanvasTexture(cv);
    const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false,transparent:true})); q.position.set(x,0.4071,-16.8509); D.group.add(q); FCU.push({cv,t,draw,key:''}); };
  win(-0.0935,0.021,()=>S.fcu.spdMan?'---':(S.fcu.mach?'.'+String(Math.round((S.fcu.machV||0.78)*100)):String(Math.round(S.fcu.spd))));
  win(-0.0540,0.021,()=>{ const nav=S.ap.lat==='NAV'&&!S.fcu.hdgMan; return nav&&!S.fcu.hdgPreset?'---':String(Math.round(S.fcu.hdg)%360||360).padStart(3,'0'); });
  win(0.0490,0.032,()=>String(S.fcu.alt).padStart(5,'0'));
  win(0.0900,0.027,()=>{ const v=S.fcu.vs; return S.ap.vert==='V/S'?(v>=0?'+':'-')+String(Math.abs(v/100)|0).padStart(2,'0')+'oo':'-----'; }); }
function fcuTick(){ for(const f of FCU){ const v=S.elec.ac?f.draw():''; if(v===f.key)continue; f.key=v; const g=f.cv.getContext('2d'),W=f.cv.width,H=f.cv.height; g.fillStyle='#121110'; g.fillRect(0,0,W,H);
  g.font='bold '+Math.round(H*0.8)+'px "B612 Mono","DejaVu Sans Mono",monospace'; g.textAlign='center'; g.textBaseline='middle'; g.shadowColor='#ff8a00'; g.shadowBlur=H*0.15; g.fillStyle='#ffa31a'; g.fillText(v,W/2,H*0.54); f.t.needsUpdate=true; } }
// per-frame: levers, sidestick, lights, night panel glow
const S=FS.S;
D.update=function(){ if(!D.active)return; const P=D.parts, rot=(n,x,z)=>{ const m=P[n]; if(m){ m.userData.hinge.rotation.x=x||0; m.userData.hinge.rotation.z=z||0; } };
  rot('thr_l_body',-(S.ctl.thr[0])*0.55); rot('thr_r_body',-(S.ctl.thr[1])*0.55); rot('thr_l_button',-(S.ctl.thr[0])*0.55); rot('thr_r_button',-(S.ctl.thr[1])*0.55);
  rot('FlapsLever',S.ctl.flapLever*0.16-0.3); rot('SpdBrk',S.ctl.sb*0.6);
  const sx=S.ctl.sx||0, sy=S.ctl.sy||0; rot('sidestick_1',-sy*0.28,-sx*0.28); rot('sidestick_2',-sy*0.28,-sx*0.28);
  const gl=P.gear_lever; if(gl)gl.userData.hinge.position.y+=0; 
  const vis=(n,v)=>{ if(P[n])P[n].visible=!!v; };
  vis('ap1_led',S.fcu.ap1); vis('ap2_led',S.fcu.ap2); vis('a-thr_led',S.fcu.athr); vis('appr_led',S.fcu.appr); vis('loc_led',S.fcu.loc);
  const fd=S.fcu.efis&&S.fcu.efis[0]?S.fcu.efis[0].fd:true; vis('fd1_led',fd);
  const blink=Math.floor(performance.now()/400)%2; vis('master_warning_on',S.warn.master===3&&!S.warn.silenced&&blink); vis('master_caution_on',S.warn.master===2&&!S.warn.silencedC);
  const gd=S.gearPos>0.98, tr=S.gearPos>0.02&&S.gearPos<0.98; for(const s of ['l','n','r']){ vis(s+'gear_down',gd); vis(s+'gear_unlk',tr); }
  // night: panels go dark, the engraved labels and lit buttons keep a soft integral-lighting glow
  const nt=!!FS.night, il=S.lt&&S.lt.integ!=null?S.lt.integ:1, em=nt?il*0.07:0, col=nt?0.4:1; if(em!==D._em||col!==D._col){ D._em=em; D._col=col; for(const m of D.mats){ if(m.emissiveMap)m.emissive.setScalar(em); if(m.map)m.color.setScalar(col); } }
  fcuTick();
};
})();
