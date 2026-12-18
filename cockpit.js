/* Heading Zero: clickable 3D A320neo flight deck, built procedurally. */
(function(){
'use strict';
const S=FS.S; const sim=FS.sim; const D=FS.disp;
const {clamp,DEG}=sim;
const COL={panel:0x7f8e9a,panelDark:0x5d6a74,glare:0x26292d,wall:0xaeb2ad,floor:0x3b3f43,frame:0x8d9499,black:0x0b0c0d,knob:0x2a2c2f,seat:0x2f3640};
const MONO='"B612 Mono", "DejaVu Sans Mono", monospace', SANS='"B612", "DejaVu Sans", sans-serif';
const root=new THREE.Group(); root.name='cockpit';
const clickables=[]; const updaters=[]; const screens=[];
const mats={};
function mat(c,opts){const k=c+JSON.stringify(opts||{});return mats[k]||(mats[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},opts||{})));}
function box(w,h,d,c,parent,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),typeof c==='number'?mat(c):c);m.position.set(x||0,y||0,z||0);(parent||root).add(m);return m;}
function cyl(r1,r2,h,c,parent,seg){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg||20),typeof c==='number'?mat(c):c);(parent||root).add(m);return m;}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function ctex(c){const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;}
function txt(g,s,x,y,px,col,al,b,f){g.font=(b?'bold ':'')+px+'px '+(f||SANS);g.fillStyle=col||'#fff';g.textAlign=al||'center';g.textBaseline='middle';g.fillText(s,x,y);}
function hexCss(c){return '#'+c.toString(16).padStart(6,'0');}

/* A panel = flat plate with an engraved-label canvas. Coordinates in metres, origin at centre, y up. */
function Panel(parent,w,h,color,opt){
  opt=opt||{}; this.w=w;this.h=h; const ppm=opt.ppm||1400; const cw=Math.min(2048,Math.round(w*ppm)),ch=Math.min(2048,Math.round(h*ppm));
  this.c=canvas(cw,ch); this.g=this.c.getContext('2d'); this.sx=cw/w; this.sy=ch/h;
  this.g.fillStyle=hexCss(color);this.g.fillRect(0,0,cw,ch);
  // subtle texture
  for(let i=0;i<cw*ch/300;i++){this.g.fillStyle='rgba(0,0,0,'+(Math.random()*0.03)+')';this.g.fillRect(Math.random()*cw,Math.random()*ch,2,2);}
  this.tex=ctex(this.c); this.group=new THREE.Group(); parent.add(this.group);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map:this.tex,emissive:0x000000,emissiveMap:this.tex}));
  this.mesh=m; this.group.add(m); m.userData.panel=this; panels.push(this);
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,0.012),mat(color)); b.position.z=-0.0065; this.group.add(b);
}
const panels=[];
Panel.prototype.px=function(x,y){return [(x+this.w/2)*this.sx,(this.h/2-y)*this.sy];};
Panel.prototype.label=function(s,x,y,size,col,al,b){const [px,py]=this.px(x,y);txt(this.g,s,px,py,size*this.sy,col||'#f2f2f2',al,b);this.tex.needsUpdate=true;};
Panel.prototype.rect=function(x,y,w,h,col,lw){const [px,py]=this.px(x-w/2,y+h/2);this.g.strokeStyle=col||'#e8e8e8';this.g.lineWidth=(lw||0.0012)*this.sx;this.g.strokeRect(px,py,w*this.sx,h*this.sy);this.tex.needsUpdate=true;};
Panel.prototype.fill=function(x,y,w,h,col){const [px,py]=this.px(x-w/2,y+h/2);this.g.fillStyle=col;this.g.fillRect(px,py,w*this.sx,h*this.sy);this.tex.needsUpdate=true;};
Panel.prototype.section=function(title,x,y,w,h){ this.rect(x,y,w,h,'#e0e0e0',0.0010); const [px,py]=this.px(x,y+h/2); const tw=title.length*0.0062+0.01; this.fill(x,y+h/2,tw,0.008,hexCss(COL.panel)); this.label(title,x,y+h/2,0.0062,'#f5f5f5','center',true); };

/* ---------- controls ---------- */
function reg(mesh,def){ mesh.userData.ctl=def; clickables.push(mesh); mesh.traverse(o=>{if(o!==mesh&&o.isMesh){o.userData.ctlParent=mesh;clickables.push(o);}}); return mesh; }
const pbCache=[];
function pb(panel,x,y,o){
  const w=o.w||0.030,h=o.h||0.026; const g=new THREE.Group(); g.position.set(x,y,0.004); panel.group.add(g);
  const frame=box(w+0.004,h+0.004,0.006,COL.knob,g,0,0,0.001);
  const c=canvas(128,Math.round(128*h/w)); const t=ctex(c); const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t})); face.position.z=0.0045; g.add(face);
  if(o.label)panel.label(o.label,x,y+h/2+0.008,0.0058,'#f2f2f2','center',true);
  const st={key:''};
  const draw=()=>{ const s=o.state?o.state():{}; const key=JSON.stringify(s)+(FS.night?1:0); if(key===st.key)return; st.key=key; const gg=c.getContext('2d'); const W=c.width,H=c.height;
    gg.fillStyle='#16191c';gg.fillRect(0,0,W,H); gg.strokeStyle='#3a3f44';gg.lineWidth=4;gg.strokeRect(2,2,W-4,H-4); gg.fillStyle='#2a2e32';gg.fillRect(8,H/2-1,W-16,2);
    const lg=(L,y,lit,col)=>{ if(!L)return; if(lit){gg.shadowColor=col;gg.shadowBlur=12;} txt(gg,L,W/2,y,Math.min(30,H*0.32),lit?col:'#3b4045','center',true,SANS); gg.shadowBlur=0; if(L==='box'){} };
    if(o.top)lg(o.top,H*0.27,s.top,o.topCol||'#ffb21f'); if(o.bot)lg(o.bot,H*0.73,s.bot,s.botCol||o.botCol||'#f0f0f0');
    if(o.bar&&s.bot){gg.fillStyle=o.botCol||'#3fe24f';gg.fillRect(W*0.25,H*0.62,W*0.5,H*0.12);}
    t.needsUpdate=true; };
  updaters.push(draw); draw();
  reg(g,{name:o.name||o.label||o.bot,hint:o.hint||'Click to press',click:(btn)=>{o.click&&o.click(btn);FS.audio&&FS.audio.click();draw();},value:o.value});
  return g;
}
function knob(parent,x,y,o){
  const g=new THREE.Group(); g.position.set(x,y,0.004); parent.group?parent.group.add(g):parent.add(g);
  const r=o.r||0.012; const k=cyl(r,r*1.08,o.len||0.018,o.color||COL.knob,g,24); k.rotation.x=Math.PI/2; k.position.z=(o.len||0.018)/2;
  const ind=box(r*0.18,r*0.9,0.002,0xffffff,g,0,r*0.5,(o.len||0.018)+0.001);
  const dot=box(r*0.25,r*0.25,0.002,0xffffff,g,0,0,(o.len||0.018)+0.0012); dot.visible=!!o.dot;
  updaters.push(()=>{ const a=o.angle?o.angle():0; ind.position.set(-Math.sin(a)*r*0.5,Math.cos(a)*r*0.5,ind.position.z); ind.rotation.z=a; });
  if(o.label&&parent.label)parent.label(o.label,x,y+r+0.008,0.0058,'#f2f2f2','center',true);
  reg(g,{name:o.name||o.label,hint:o.hint||'Scroll to turn',wheel:o.wheel,click:o.click,value:o.value});
  return g;
}
function toggle(panel,x,y,o){
  // aircraft toggle switch: positions array, value getter index
  const g=new THREE.Group(); g.position.set(x,y,0.004); panel.group.add(g);
  box(0.016,0.022,0.004,COL.knob,g,0,0,0.002);
  const lev=new THREE.Group(); g.add(lev); const st=cyl(0.0022,0.0028,0.02,0xd9d9d9,lev,10); st.position.y=0.01; const tip=cyl(0.0035,0.0035,0.006,0xeeeeee,lev,10); tip.position.y=0.02;
  const n=o.pos.length;
  updaters.push(()=>{ const i=o.get(); const t=n===1?0:(i/(n-1))*2-1; lev.rotation.x=-Math.PI/2+(-t*0.6); });
  o.pos.forEach((p,i)=>{ const t=n===1?0:(i/(n-1))*2-1; panel.label(p,x+0.017,y+t*0.013,0.0048,'#f2f2f2','left',true); });
  if(o.label)panel.label(o.label,x,y+0.024,0.0058,'#f2f2f2','center',true);
  reg(g,{name:o.label,hint:'Click upper/lower half to move',click:(btn,pt)=>{ const i=o.get(); const up=pt?pt.y>0:btn===0; const ni=clamp(i+(up?1:-1),0,n-1); o.set(ni); FS.audio&&FS.audio.click(); },wheel:(d)=>{o.set(clamp(o.get()+(d>0?1:-1),0,n-1));FS.audio&&FS.audio.click();},value:()=>o.pos[o.get()]});
  return g;
}
function selector(panel,x,y,o){
  const n=o.pos.length; const span=o.span||1.6;
  o.pos.forEach((p,i)=>{const a=-span/2+span*i/(n-1);panel.label(p,x+Math.sin(a)*0.024,y+Math.cos(a)*0.022,0.0048,'#f2f2f2','center',true);});
  return knob(panel,x,y,{r:0.0095,len:0.012,label:null,name:o.label,angle:()=>-span/2+span*o.get()/(n-1),wheel:(d)=>{o.set(clamp(o.get()+(d>0?1:-1),0,n-1));FS.audio&&FS.audio.click();},click:(btn,pt)=>{o.set(clamp(o.get()+((pt&&pt.x<0)||btn===2?-1:1),0,n-1));FS.audio&&FS.audio.click();},value:()=>o.pos[o.get()],hint:'Click left/right side or scroll to turn'}),
    (o.label&&panel.label(o.label,x,y-0.022,0.0055,'#f2f2f2','center',true));
}
function lcd(parent,x,y,w,h,draw,opt){
  const c=canvas(Math.round(w*4000),Math.round(h*4000)); const t=ctex(c); const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t})); m.position.set(x,y,0.0045); parent.group.add(m);
  let key=''; updaters.push(()=>{ const g=c.getContext('2d'); const k=draw(null); if(k===key)return; key=k; g.fillStyle='#050505';g.fillRect(0,0,c.width,c.height); draw(g,c.width,c.height); t.needsUpdate=true; });
  return m;
}
function screen(parent,x,y,size,kind,side,res){
  const r=res||512; const c=canvas(r,r); const t=ctex(c); t.minFilter=THREE.LinearFilter;
  const bez=box(size+0.022,size+0.022,0.02,COL.black,parent.group||parent,x,y,0.002);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:t,toneMapped:false})); m.position.set(x,y,0.0125); (parent.group||parent).add(m);
  const sc={c,g:c.getContext('2d'),t,kind,side,mesh:m,page:null}; screens.push(sc);
  const SN={pfd:'PFD · Primary Flight Display',nd:'ND · Navigation Display',ewd:'E/WD · Engine and Warning Display',sd:'SD · System Display',isis:'ISIS · Standby instrument'}; if(SN[kind])reg(m,{name:SN[kind]});
  return sc;
}

/* ================= BUILD ================= */
let built=false, mcdus=[], sdPage={page:null};
function build(){
  if(built)return root; built=true;
  const fcu=S.fcu;
  // ---------- shell: floor, walls, ceiling, windscreen frame
  box(2.4,0.04,2.6,COL.floor,root,0,-1.15,0.2);
  for(const s of [-1,1]){ box(0.06,1.0,1.8,COL.wall,root,s*1.05,-0.58,0.1); box(0.05,0.42,1.75,COL.wall,root,s*0.93,0.61,0.22).rotation.z=s*0.18; }
  const ceil=box(2.0,0.04,1.8,COL.wall,root,0,0.80,0.22);
  const back=box(2.2,2.0,0.05,COL.wall,root,0,-0.2,1.05);
  // windscreen frame (sill y -0.03 z -0.98 -> header y 0.40 z -0.62)
  const frameM=mat(COL.frame);
  const post=box(0.035,0.57,0.03,frameM,root,0,0.185,-0.80); post.rotation.x=0.70;
  for(const s of [-1,1]){
    const ap=box(0.05,0.57,0.035,frameM,root,s*0.80,0.185,-0.77); ap.rotation.x=0.70; ap.rotation.z=s*0.10;
    box(0.035,0.42,0.035,frameM,root,s*0.98,0.17,-0.30);
    box(0.035,0.42,0.035,frameM,root,s*0.99,0.17,0.30);
    box(0.05,0.05,1.2,frameM,root,s*1.0,-0.06,-0.15);
    box(0.05,0.05,1.1,frameM,root,s*0.93,0.40,-0.05);
  }
  const header=box(1.7,0.06,0.10,frameM,root,0,0.42,-0.60);
  box(2.0,0.40,0.03,COL.wall,root,0,0.63,-0.66);
  const sillF=box(1.7,0.04,0.10,frameM,root,0,-0.04,-0.99);
  // nose outer skin (seen through windows bottom)
  // ---------- glareshield
  const gl=box(2.1,0.05,0.34,COL.glare,root,0,-0.06,-0.79); gl.rotation.x=0.18;
  const glFace=new THREE.Group(); glFace.position.set(0,-0.075,-0.625); root.add(glFace);
  box(2.1,0.09,0.02,COL.glare,glFace,0,0,-0.012);
  // FCU
  const F=new Panel(glFace,0.64,0.085,COL.panel,{ppm:2600}); F.group.position.set(0,0,0.001);
  F.label('SPD',-0.235,0.034,0.0055,'#fff','center',true);F.label('MACH',-0.205,0.034,0.0055,'#fff','center',true);
  F.label('HDG',-0.12,0.034,0.0055,'#fff','center',true);F.label('ALT',0.115,0.034,0.0055,'#fff','center',true);F.label('LVL/CH',0.15,0.034,0.0050,'#fff','center',true);F.label('V/S',0.25,0.034,0.0055,'#fff','center',true);
  const amber='#ff9a1a';
  const segTxt=(g,W,H,s,dot,al)=>{ txt(g,s,al==='l'?W*0.08:W/2,H*0.55,H*0.62,amber,al==='l'?'left':'center',true,MONO); if(dot){g.fillStyle=amber;g.beginPath();g.arc(W*0.9,H*0.55,H*0.1,0,7);g.fill();} };
  lcd(F,-0.22,0.017,0.06,0.018,(g,W,H)=>{ const s=S.fcu.spdMan?'---':(S.fcu.mach?'.'+String(Math.round((S.fcu.machV||0.78)*100)):String(Math.round(S.fcu.spd))); if(!g)return s+S.fcu.spdMan+S.elec.ac; if(!S.elec.ac)return; segTxt(g,W,H,s,S.fcu.spdMan); });
  lcd(F,-0.12,0.017,0.06,0.018,(g,W,H)=>{ const nav=S.ap.lat==='NAV'&&!S.fcu.hdgMan; const s=nav&&!S.fcu.hdgPreset?'---':String(Math.round(S.fcu.hdg)%360||360).padStart(3,'0'); if(!g)return s+nav+S.elec.ac; if(!S.elec.ac)return; segTxt(g,W,H,s,nav); });
  lcd(F,0.12,0.017,0.075,0.018,(g,W,H)=>{ const s=String(S.fcu.alt).padStart(5,'0'); const man=['CLB','DES','ALT','ALT*','G/S','G/S*','FLARE'].includes(S.ap.vert); if(!g)return s+man+S.elec.ac; if(!S.elec.ac)return; segTxt(g,W,H,s,man); });
  lcd(F,0.25,0.017,0.07,0.018,(g,W,H)=>{ const on=S.ap.vert==='V/S'; const v=S.fcu.vs; const s=on?(v>=0?'+':'-')+String(Math.abs(v/100)|0).padStart(2,'0')+'oo':'-----'; if(!g)return s+S.elec.ac; if(!S.elec.ac)return; segTxt(g,W,H,s,false); });
  pb(F,-0.285,0.0,{name:'SPD/MACH',label:'SPD MACH',w:0.022,h:0.018,bot:'',state:()=>({}),click:()=>{S.fcu.mach=!S.fcu.mach;}});
  knob(F,-0.22,-0.017,{r:0.011,name:'Speed knob',dot:true,angle:()=>S.fcu.spd*0.15,hint:'Scroll: set speed · Click: pull (selected) · Right-click: push (managed)',
    wheel:d=>{ if(S.fcu.spdMan){S.fcu.spdPre=true;} S.fcu.spd=clamp(Math.round(S.fcu.spd+d),100,399); },
    click:btn=>{ if(btn===2){S.fcu.spdMan=true;} else { if(S.fcu.spdMan){S.fcu.spd=Math.round(S.ap.spdTarget||S.d.ias);} S.fcu.spdMan=false; } FS.audio.click(); },value:()=>S.fcu.spdMan?'Managed':S.fcu.spd+' kt'});
  knob(F,-0.12,-0.017,{r:0.011,name:'Heading knob',dot:true,angle:()=>S.fcu.hdg*DEG,hint:'Scroll: set heading · Click: pull (HDG) · Right-click: push (NAV)',
    wheel:d=>{ S.fcu.hdg=((Math.round(S.fcu.hdg+d)%360)+360)%360; S.fcu.hdgPreset=true; },
    click:btn=>{ if(btn===2){ S.fcu.hdgMan=false; S.fcu.hdgPreset=false; if(!S.onGround&&S.fms.route.length)S.ap.lat='NAV'; } else { if(!S.fcu.hdgPreset&&S.ap.lat!=='HDG')S.fcu.hdg=Math.round(S.d.att.hdg); S.fcu.hdgMan=true; S.fcu.hdgPreset=false; if(!S.onGround){S.ap.lat='HDG'; S.fcu.loc=false; if(S.fcu.appr){S.fcu.appr=false;}} } FS.audio.click(); },value:()=>String(Math.round(S.fcu.hdg)).padStart(3,'0')+'°'});
  pb(F,-0.06,-0.018,{name:'LOC',label:'',w:0.026,h:0.016,bot:'LOC',bar:true,state:()=>({bot:S.fcu.loc}),click:()=>{S.fcu.loc=!S.fcu.loc; if(S.fcu.loc)S.fcu.appr=false;}}); F.label('LOC',-0.06,-0.032,0.005,'#fff','center',true);
  pb(F,-0.02,0.014,{name:'AP 1',w:0.026,h:0.016,bot:'AP1',bar:true,state:()=>({bot:S.fcu.ap1}),click:()=>{ if(S.fcu.ap1)sim.apDisconnect(); else {S.fcu.ap1=true; S.ap.discT=0; if(!S.ap.vert||S.ap.vert==='SRS'&&!S.onGround){S.ap.vert='V/S';S.fcu.vs=Math.round(S.d.vs/100)*100;} if(!S.ap.lat){S.ap.lat='HDG';S.fcu.hdg=Math.round(S.d.att.hdg);} sim.S.law.gammaT=S.d.gamma;} }});
  pb(F,0.015,0.014,{name:'AP 2',w:0.026,h:0.016,bot:'AP2',bar:true,state:()=>({bot:S.fcu.ap2}),click:()=>{ if(S.fcu.ap2)sim.apDisconnect(); else {S.fcu.ap2=true;S.ap.discT=0; if(!S.ap.vert){S.ap.vert='V/S';S.fcu.vs=Math.round(S.d.vs/100)*100;} if(!S.ap.lat){S.ap.lat='HDG';S.fcu.hdg=Math.round(S.d.att.hdg);} } }});
  pb(F,-0.002,-0.016,{name:'A/THR',w:0.030,h:0.016,bot:'A/THR',bar:true,state:()=>({bot:S.fcu.athr}),click:()=>{ if(S.fcu.athr)sim.athrDisconnect(); else S.fcu.athr=true; }});
  pb(F,0.06,0.0,{name:'HDG-V/S / TRK-FPA',label:'',w:0.022,h:0.018,state:()=>({}),click:()=>{FS.ui&&FS.ui.toast('TRK/FPA is not modelled in this preview');}}); F.label('HDG V/S',0.06,0.018,0.0045,'#fff','center',true);F.label('TRK FPA',0.06,-0.018,0.0045,'#fff','center',true);
  knob(F,0.12,-0.017,{r:0.012,name:'Altitude knob',dot:true,angle:()=>S.fcu.alt/1000,hint:'Scroll: set altitude · Click: pull (OP CLB/DES) · Right-click: push (managed CLB/DES)',
    wheel:d=>{ S.fcu.alt=clamp(Math.round((S.fcu.alt+d*S.fcu.altStep)/100)*100,100,49000); },
    click:btn=>{ const alt=S.alt/sim.FT; const up=S.fcu.alt>alt; if(S.onGround)return; S.ap.vert=btn===2?(up?'CLB':'DES'):(up?'OP CLB':'OP DES'); if(Math.abs(S.fcu.alt-alt)<100)S.ap.vert='ALT'; S.fcu.appr=false; S.ap.lastVertSel=S.time; FS.audio.click(); },value:()=>S.fcu.alt+' ft'});
  toggle(F,0.165,-0.005,{label:'',pos:['100','1000'],get:()=>S.fcu.altStep===1000?1:0,set:i=>S.fcu.altStep=i?1000:100});
  pb(F,0.20,-0.018,{name:'EXPED',w:0.026,h:0.016,bot:'EXPED',bar:true,state:()=>({bot:S.fcu.exped}),click:()=>{S.fcu.exped=!S.fcu.exped;}}); F.label('EXPED',0.20,-0.032,0.005,'#fff','center',true);
  pb(F,0.20,0.012,{name:'APPR',w:0.026,h:0.016,bot:'APPR',bar:true,state:()=>({bot:S.fcu.appr}),click:()=>{S.fcu.appr=!S.fcu.appr; if(S.fcu.appr)S.fcu.loc=false;}});
  knob(F,0.25,-0.017,{r:0.011,name:'V/S knob',angle:()=>S.fcu.vs/1000,hint:'Scroll: set V/S · Click: pull (V/S mode) · Right-click: push (level off)',
    wheel:d=>{ if(S.ap.vert!=='V/S'){S.fcu.vs=Math.round(S.d.vs/100)*100;S.ap.vert='V/S';} S.fcu.vs=clamp(S.fcu.vs+d*100,-6000,6000); },
    click:btn=>{ if(S.onGround)return; if(btn===2){S.fcu.vs=0;S.ap.vert='V/S';} else {S.fcu.vs=Math.round(S.d.vs/100)*100;S.ap.vert='V/S';} S.fcu.appr=false; FS.audio.click(); },value:()=>S.ap.vert==='V/S'?S.fcu.vs+' ft/min':'Not active'});
  // EFIS control panels
  for(const side of [0,1]){
    const sx=side?0.52:-0.52; const P=new Panel(glFace,0.25,0.085,COL.panel,{ppm:2600}); P.group.position.set(sx,0,0.001);
    const E=()=>S.fcu.efis[side];
    lcd(P,-0.085,0.022,0.055,0.014,(g,W,H)=>{const s=E().std?'Std':'QNH '+E().qnh; if(!g)return s+S.elec.ac; if(!S.elec.ac)return; txt(g,s,W/2,H*0.55,H*0.7,amber,'center',true,MONO);});
    knob(P,-0.085,-0.012,{r:0.011,name:'Baro reference',angle:()=>E().qnh/10,hint:'Scroll: set QNH · Click: pull for STD · Right-click: push for QNH',wheel:d=>{E().qnh=clamp(E().qnh+d,940,1060);},click:btn=>{E().std=btn!==2;FS.audio.click();},value:()=>E().std?'STD':E().qnh+' hPa'});
    pb(P,-0.035,0.012,{name:'Flight director',w:0.022,h:0.016,bot:'FD',bar:true,state:()=>({bot:E().fd}),click:()=>{E().fd=!E().fd;}});
    pb(P,-0.035,-0.016,{name:'LS (ILS scales)',w:0.022,h:0.016,bot:'LS',bar:true,state:()=>({bot:E().ls}),click:()=>{E().ls=!E().ls;}});
    const flt=['CSTR','WPT','VOR.D','NDB','ARPT']; flt.forEach((n,i)=>pb(P,0.0+i*0.0,0,{w:0.001,h:0.001,state:()=>({})})); // placeholders removed below
    ['CSTR','WPT','VORD','NDB','ARPT'].forEach((n,i)=>pb(P,0.005+i*0.024,0.026,{name:n,w:0.020,h:0.013,bot:n,bar:true,state:()=>({bot:n==='ARPT'?E().arpt:n==='CSTR'?E().cstr:n==='WPT'?E().wpt:false}),click:()=>{if(n==='ARPT')E().arpt=!E().arpt;if(n==='CSTR')E().cstr=!E().cstr;if(n==='WPT')E().wpt=!E().wpt;}}));
    const modes=['LS','VOR','NAV','ARC','PLAN'];
    selector(P,0.035,-0.018,{label:'',pos:modes,get:()=>Math.max(0,modes.indexOf(E().mode==='ROSE NAV'?'NAV':E().mode)),set:i=>{E().mode=modes[i]==='NAV'?'ROSE NAV':modes[i];}});
    const rngs=[10,20,40,80,160,320];
    selector(P,0.095,-0.018,{label:'',pos:rngs.map(String),get:()=>rngs.indexOf(E().range),set:i=>{E().range=rngs[i];}});
  }
  // master warning / caution
  for(const side of [0,1]){
    const sx=side?0.86:-0.86; const P=new Panel(glFace,0.13,0.085,COL.panel,{ppm:2600}); P.group.position.set(sx,0,0.001);
    pb(P,-0.03,0.015,{name:'MASTER WARN',w:0.034,h:0.026,top:'MASTER',bot:'WARN',topCol:'#ff3030',botCol:'#ff3030',state:()=>{const on=S.warn.master===3&&!S.warn.silenced&&Math.floor(performance.now()/400)%2;return {top:on,bot:on};},click:()=>{S.warn.silenced=true;FS.audio.silence();}});
    pb(P,-0.03,-0.017,{name:'MASTER CAUT',w:0.034,h:0.026,top:'MASTER',bot:'CAUT',topCol:'#ffb21f',botCol:'#ffb21f',state:()=>{const on=S.warn.master===2&&!S.warn.silencedC;return {top:on,bot:on};},click:()=>{S.warn.silencedC=true;}});
    pb(P,0.035,0.015,{name:'AUTOLAND',w:0.030,h:0.022,bot:'AUTO LAND',botCol:'#ff3030',state:()=>({bot:false})});
    pb(P,0.035,-0.017,{name:'Sidestick priority',w:0.030,h:0.022,top:'CAPT',bot:'F/O',topCol:'#3fe24f',state:()=>({}),hint:'Sidestick priority lights (indication only)'});
  }
  // ---------- main instrument panel
  const mip=new THREE.Group(); mip.position.set(0,-0.40,-0.79); mip.rotation.x=-0.12; root.add(mip);
  const MP=new Panel(mip,2.06,0.56,COL.panel,{ppm:900});
  screen(MP,-0.64,0.08,0.175,'pfd',0); screen(MP,-0.42,0.08,0.175,'nd',0);
  screen(MP,0.0,0.10,0.175,'ewd',0); screen(MP,0.0,-0.115,0.175,'sd',0);
  screen(MP,0.42,0.08,0.175,'nd',1); screen(MP,0.64,0.08,0.175,'pfd',1);
  screen(MP,-0.235,0.11,0.085,'isis',0,256);
  // clock
  const clk=lcd(MP,-0.235,-0.02,0.07,0.035,(g,W,H)=>{const n=new Date();const s=String(n.getUTCHours()).padStart(2,'0')+':'+String(n.getUTCMinutes()).padStart(2,'0');if(!g)return s;txt(g,s,W/2,H/2,H*0.6,'#f2f2f2','center',true,MONO);}); MP.label('CLOCK  UTC',-0.235,0.008,0.009,'#fff','center',true);
  // gear indicator + lever
  MP.section('LDG GEAR',0.22,0.14,0.10,0.07);
  lcd(MP,0.22,0.135,0.09,0.04,(g,W,H)=>{const p=S.gearPos;const k=(p>0.98?'D':p<0.02?'U':'T')+S.elec.dc; if(!g)return k; if(!S.elec.dc)return; for(let i=0;i<3;i++){const x=W*(0.2+i*0.3),y=H*(i===1?0.35:0.6); if(p>0.98){g.fillStyle='#35f04d';g.beginPath();g.moveTo(x-W*0.09,y-H*0.18);g.lineTo(x+W*0.09,y-H*0.18);g.lineTo(x,y+H*0.2);g.fill();} else if(p>0.02){txt(g,'UNLK',x,y,H*0.25,'#ff2a2a','center',true,MONO);} }});
  const gearG=new THREE.Group(); gearG.position.set(0.22,0.01,0.01); MP.group.add(gearG); MP.label('LDG GEAR',0.22,0.072,0.009,'#fff','center',true);
  box(0.04,0.13,0.01,COL.knob,gearG,0,0,0);
  const glev=new THREE.Group(); gearG.add(glev); const gls=box(0.008,0.07,0.008,0xcccccc,glev,0,0.035,0.012); const glk=cyl(0.016,0.016,0.012,0xe8e8e8,glev,16); glk.rotation.x=Math.PI/2; glk.position.set(0,0.07,0.012);
  MP.label('UP',0.25,0.06,0.008,'#fff','left',true);MP.label('DOWN',0.25,-0.04,0.008,'#fff','left',true);
  updaters.push(()=>{glev.position.y=S.ctl.gear?-0.06:0;});
  reg(gearG,{name:'Landing gear lever',hint:'Click to move gear up/down (G)',click:()=>{FS.input.gear();},value:()=>S.ctl.gear?'DOWN':'UP'});
  // autobrake
  MP.section('AUTO/BRK',0.22,-0.15,0.12,0.05);
  ['LO','MED','MAX'].forEach((n,i)=>pb(MP,0.18+i*0.04,-0.155,{name:'Autobrake '+n,w:0.03,h:0.024,top:'DECEL',bot:n,topCol:'#3fe24f',botCol:'#2ed6ff',state:()=>({top:S.ctl.abrk===i+1&&S.decel&&S.abrkActive,bot:S.ctl.abrk===i+1}),click:()=>{S.ctl.abrk=S.ctl.abrk===i+1?0:i+1;S.abrkActive=false;}}));
  // brake triple indicator
  lcd(MP,0.33,-0.16,0.06,0.06,(g,W,H)=>{const k=Math.round(S.hyd.y/200)+''+S.ctl.pbrk; if(!g)return k; g.fillStyle='#111';g.fillRect(0,0,W,H); txt(g,'ACCU',W/2,H*0.12,H*0.1,'#fff','center',true); g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(W/2,H*0.35,W*0.18,Math.PI,0);g.stroke(); const a=Math.PI+Math.PI*clamp((S.ctl.pbrk?3000:S.hyd.y)/3500,0,1);g.strokeStyle='#ffee1a';g.lineWidth=4;g.beginPath();g.moveTo(W/2,H*0.35);g.lineTo(W/2+Math.cos(a)*W*0.16,H*0.35+Math.sin(a)*W*0.16);g.stroke(); txt(g,'BRAKES',W/2,H*0.62,H*0.1,'#fff','center',true); const b=S.ctl.pbrk?1:S.ctl.brake; for(const s of [-1,1]){g.fillStyle='#ffee1a';g.fillRect(W/2+s*W*0.18-4,H*0.95-H*0.25*b,8,H*0.25*b);} });
  MP.label('A/SKID & N/W STRG',0.33,-0.215,0.0075,'#fff','center',true);
  // captain / FO lower panels decorations
  for(const side of [-1,1]){ MP.section(side<0?'CAPT':'F/O',side*0.53,-0.16,0.36,0.10); MP.label('PFD        ND',side*0.53,-0.13,0.008,'#fff','center',true); MP.label('CONSOLE/FLOOR  LOUD SPKR  TERR ON ND',side*0.53,-0.19,0.0065,'#e8e8e8','center',true); pb(MP,side*0.43,-0.17,{name:'TERR ON ND',w:0.026,h:0.02,bot:'ON',botCol:'#2ed6ff',state:()=>({}),click:()=>FS.ui.toast('Terrain display is not modelled in this preview')}); }
  // ---------- pedestal
  const ped=new THREE.Group(); root.add(ped);
  const pedBody=box(0.48,0.42,1.05,COL.panelDark,ped,0,-0.92,-0.12);
  const fwd=new THREE.Group(); fwd.position.set(0,-0.70,-0.56); fwd.rotation.x=-0.85; ped.add(fwd);
  const FP=new Panel(fwd,0.48,0.27,COL.panel,{ppm:1800});
  for(const side of [0,1]){
    const x=side?0.12:-0.12; const md=new FS.MCDU(side); mcdus.push(md);
    box(0.21,0.25,0.01,COL.panelDark,FP.group,x,0,0.003);
    const scr=screen({group:FP.group},x,0.07,0.085,'mcdu',side,512); scr.mcdu=md;
    // LSKs
    for(let i=1;i<=6;i++){ for(const lr of ['L','R']){ const yy=0.07+0.036-(i)*0.0118; const xx=x+(lr==='L'?-0.055:0.055); const k=box(0.010,0.006,0.004,0x3a3d40,FP.group,xx,yy,0.008); reg(k,{name:'LSK '+i+lr,hint:'Line select key',click:()=>{md.lsk(lr,i,S);FS.audio.click();}}); } }
    // page keys
    const pk=[['DIR','PROG','PERF','INIT','DATA',''],['F-PLN','RAD NAV','FUEL PRED','SEC F-PLN','ATC COMM','MCDU MENU'],['AIRPORT','','','','','']];
    pk.forEach((row,r)=>row.forEach((n,c)=>{ if(!n)return; const xx=x-0.085+c*0.034, yy=0.005-r*0.016; const k=box(0.028,0.011,0.004,0x3a3d40,FP.group,xx,yy,0.008); reg(k,{name:n,hint:'MCDU key',click:()=>{md.key(n,S);FS.audio.click();}}); FP.label(n,xx,yy,0.0032,'#fff','center',true); }));
    // arrows
    [['UP',-0.085,-0.045],['DOWN',-0.085,-0.06],['NEXT',-0.05,-0.045]].forEach(([n,xx,yy])=>{const k=box(0.026,0.011,0.004,0x3a3d40,FP.group,x+xx,yy,0.008);reg(k,{name:n==='NEXT'?'NEXT PAGE':n,click:()=>{md.key(n,S);FS.audio.click();}});FP.label(n==='NEXT'?'NEXT PG':n==='UP'?'↑':'↓',x+xx,yy,0.0035,'#fff','center',true);});
    // alpha keys
    const al='ABCDEFGHIJKLMNOPQRSTUVWXYZ/'.split('').concat(['SP','OVFY','CLR']);
    al.forEach((ch,i)=>{const c=i%5,r=Math.floor(i/5); const xx=x+0.005+c*0.017, yy=-0.03-r*0.0145; const k=box(0.014,0.012,0.004,0x4a4d50,FP.group,xx,yy,0.008); reg(k,{name:'MCDU '+ch,click:()=>{md.key(ch,S);FS.audio.click();}}); FP.label(ch,xx,yy,ch.length>1?0.0035:0.0055,'#fff','center',true);});
    // numeric keys
    const nk=['1','2','3','4','5','6','7','8','9','.','0','+/-'];
    nk.forEach((ch,i)=>{const c=i%3,r=Math.floor(i/3); const xx=x-0.085+c*0.018, yy=-0.075-r*0.0145; const k=box(0.015,0.012,0.004,0x4a4d50,FP.group,xx,yy,0.008); reg(k,{name:'MCDU '+ch,click:()=>{md.key(ch,S);FS.audio.click();}}); FP.label(ch,xx,yy,0.0055,'#fff','center',true);});
  }
  // ECP strip + thrust quadrant on top of pedestal
  const top=new THREE.Group(); top.position.set(0,-0.73,-0.06); top.rotation.x=-Math.PI/2+0.08; ped.add(top);
  const TP=new Panel(top,0.48,0.62,COL.panel,{ppm:1500});
  TP.section('ECAM',0,0.27,0.44,0.07);
  const pages=['ENG','BLEED','PRESS','ELEC','HYD','FUEL','APU','COND','DOOR','WHEEL','F/CTL','STS'];
  pages.forEach((n,i)=>{const c=i%6,r=Math.floor(i/6); pb(TP,-0.17+c*0.068,0.283-r*0.03,{name:'ECAM '+n,w:0.05,h:0.022,bot:n,botCol:'#f0f0f0',state:()=>({bot:sdPage.page===n}),click:()=>{sdPage.page=sdPage.page===n?null:n;}});});
  pb(TP,-0.17,0.235,{name:'T.O CONFIG test',w:0.05,h:0.018,bot:'T.O CONF',state:()=>({}),click:()=>{FS.ui.toConfigTest();}});
  pb(TP,0.17,0.235,{name:'CLR / RCL',w:0.05,h:0.018,bot:'CLR',state:()=>({}),click:()=>{S.warn.silenced=true;S.warn.silencedC=true;FS.audio.silence();}});
  // thrust levers
  TP.fill(0,0.06,0.14,0.2,'#2a2d31');
  for(const [lbl,v] of [['TOGA',1],['FLX MCT',0.8],['CL',0.6],['IDLE',0],['REV',-0.6]]){ const y=leverY(v); TP.label(lbl,-0.09,y,0.0075,'#fff','right',true); TP.label(lbl==='FLX MCT'?'':lbl,0.09,y,0.0075,'#fff','left',true); }
  function leverY(v){ return 0.0+v*0.10; }
  const levers=[];
  for(const i of [0,1]){
    const lg=new THREE.Group(); lg.position.set(i?0.028:-0.028,0.02,0.0); TP.group.add(lg);
    const arm=box(0.012,0.012,0.11,0x3a3d40,lg,0,0,0.055); const handle=box(0.032,0.016,0.022,0x2b2d30,lg,0,0,0.115);
    const tex=box(0.034,0.004,0.024,0xd0d0d0,lg,0,0.008,0.115);
    levers.push(lg);
    updaters.push(()=>{ const v=S.ctl.thr[i]; lg.rotation.x=0.9-(v+0.6)/1.6*1.3; });
    reg(lg,{name:'Thrust lever '+(i+1),hint:'Drag up/down, or W/S. Detents: IDLE, CL, FLX/MCT, TOGA. Below IDLE = reverse (ground only)',drag:dy=>{FS.input.thrustDrag(dy,null);},wheel:d=>{FS.input.thrustStep(d>0?1:-1);},value:()=>sim.leverName(S.ctl.thr[i])});
  }
  // A/THR instinctive disconnect buttons
  // speedbrake lever (left)
  const sbG=new THREE.Group(); sbG.position.set(-0.17,0.06,0); TP.group.add(sbG); TP.fill(-0.17,0.06,0.03,0.18,'#2a2d31');
  TP.label('SPEED BRAKE',-0.17,0.165,0.0075,'#fff','center',true); TP.label('RET',-0.2,0.13,0.0065,'#fff','right',true); TP.label('1/2',-0.2,0.06,0.0065,'#fff','right',true);TP.label('FULL',-0.2,-0.01,0.0065,'#fff','right',true);
  const sbH=box(0.016,0.05,0.03,0x8a8f94,sbG,0,0,0.03);
  updaters.push(()=>{ sbG.position.y=0.13-S.ctl.sb*0.14; sbH.position.z=S.ctl.sbArm?0.045:0.03; });
  reg(sbG,{name:'Speed brake lever',hint:'Drag to extend · Click: toggle ARM ground spoilers · Keys: K / Shift+K',drag:dy=>{S.ctl.sb=clamp(S.ctl.sb+dy*0.01,0,1);S.ctl.sbArm=false;},click:()=>{S.ctl.sbArm=!S.ctl.sbArm;if(S.ctl.sbArm)S.ctl.sb=0;FS.audio.click();},value:()=>S.ctl.sbArm?'ARMED':S.ctl.sb<0.02?'RET':Math.round(S.ctl.sb*100)+'%'});
  // flap lever (right)
  const flG=new THREE.Group(); flG.position.set(0.17,0.06,0); TP.group.add(flG); TP.fill(0.17,0.06,0.03,0.18,'#2a2d31');
  TP.label('FLAPS',0.17,0.165,0.0075,'#fff','center',true); ['0','1','2','3','FULL'].forEach((n,i)=>TP.label(n,0.2,0.13-i*0.035,0.0068,'#fff','left',true));
  const flH=box(0.03,0.02,0.035,0xe0e0e0,flG,0,0,0.03);
  updaters.push(()=>{ flG.position.y=0.13-S.ctl.flapLever*0.035; });
  reg(flG,{name:'Flap lever',hint:'Click upper/lower half or F / V keys',click:(btn,pt)=>{FS.input.flaps(pt&&pt.y>0?-1:1);},wheel:d=>FS.input.flaps(d>0?-1:1),value:()=>FS.sim.flapName(S.ctl.flapLever)});
  // pitch trim wheels
  for(const s of [-1,1]){ const w=cyl(0.07,0.07,0.025,0x2b2d30,TP.group,24); w.rotation.z=Math.PI/2; w.position.set(s*0.215,0.02,0.02); const m=box(0.004,0.01,0.02,0xffffff,w,0,0.072,0); reg(w,{name:'Pitch trim wheel',hint:'Scroll: set takeoff THS (autotrim in flight)',wheel:d=>{S.ctl.thsTrim=clamp(Math.round((S.ctl.thsTrim+d*0.1)*10)/10,-4,13.5);},value:()=>(S.ctl.thsTrim>=0?'UP ':'DN ')+Math.abs(S.ctl.thsTrim).toFixed(1)}); updaters.push(()=>{w.rotation.x=FS.disp.thsDeg(S)*0.3;}); }
  // engine masters + mode
  TP.section('ENG',0,-0.135,0.2,0.08);
  for(const i of [0,1]){ const x=i?0.055:-0.055; TP.label(String(i+1),x,-0.105,0.0085,'#fff','center',true); TP.label('ON',x+0.022,-0.12,0.006,'#fff','left',true);TP.label('OFF',x+0.022,-0.155,0.006,'#fff','left',true);
    const g=new THREE.Group(); g.position.set(x,-0.135,0.004); TP.group.add(g); const h=box(0.018,0.026,0.02,0xc9c9c9,g,0,0,0.012);
    pb(TP,x,-0.165,{name:'ENG '+(i+1)+' FAULT/FIRE',w:0.026,h:0.012,top:'FIRE',bot:'FAULT',topCol:'#ff3030',state:()=>({})});
    updaters.push(()=>{h.position.y=S.eng[i].master?0.008:-0.008;});
    reg(g,{name:'ENG '+(i+1)+' master switch',hint:'Click to toggle ON/OFF',click:()=>{S.eng[i].master=!S.eng[i].master;FS.audio.click();},value:()=>S.eng[i].master?'ON':'OFF'});
  }
  selector(TP,0,-0.14,{label:'MODE',pos:['CRANK','NORM','IGN'],span:1.4,get:()=>['CRANK','NORM','IGN'].indexOf(S.engMode),set:i=>{S.engMode=['CRANK','NORM','IGN'][i];}});
  // parking brake
  TP.section('PARK BRK',0.11,-0.245,0.12,0.06);
  const pk=new THREE.Group(); pk.position.set(0.11,-0.245,0.01); TP.group.add(pk); const pkh=box(0.05,0.018,0.018,0x3a3d40,pk,0,0,0.01); TP.label('OFF',0.07,-0.245,0.006,'#fff','right',true);TP.label('ON',0.15,-0.245,0.006,'#fff','left',true);
  updaters.push(()=>{pkh.rotation.z=S.ctl.pbrk?-0.8:0;});
  reg(pk,{name:'Parking brake',hint:'Click to toggle (P)',click:()=>{S.ctl.pbrk=!S.ctl.pbrk;FS.audio.click();},value:()=>S.ctl.pbrk?'ON':'OFF'});
  TP.section('RUD TRIM',-0.11,-0.245,0.12,0.06); knob(TP,-0.11,-0.248,{r:0.01,name:'Rudder trim',angle:()=>0,wheel:()=>{},value:()=>'0.0'});
  // RMP / ACP decoration
  TP.section('RMP 1',-0.11,-0.075,0.15,0.03); TP.section('RMP 2',0.11,-0.075,0.15,0.03);
  // ---------- sidesticks
  for(const side of [-1,1]){
    const con=box(0.32,0.30,0.9,COL.panelDark,root,side*0.86,-0.88,-0.2);
    const pivot=new THREE.Group(); pivot.position.set(side*0.84,-0.72,-0.27); root.add(pivot);
    const base=cyl(0.04,0.05,0.02,0x1d1f22,pivot,16);
    const stickG=new THREE.Group(); pivot.add(stickG);
    const st=cyl(0.013,0.016,0.1,0x1a1b1d,stickG,12); st.position.y=0.05; const grip=cyl(0.022,0.018,0.09,0x222427,stickG,14); grip.position.y=0.13; grip.rotation.x=0.25;
    const disc=cyl(0.006,0.006,0.01,0xc0392b,stickG,8); disc.position.set(-side*0.016,0.165,0.0); disc.rotation.z=Math.PI/2;
    updaters.push(()=>{ stickG.rotation.x=S.ctl.sy*0.28; stickG.rotation.z=-S.ctl.sx*0.3; });
    reg(stickG,{name:'Sidestick',hint:'Fly with arrow keys or a gamepad · Red button: AP disconnect (click)',click:()=>{sim.apDisconnect();},value:()=>'Pitch '+(S.ctl.sy*100|0)+'% Roll '+(S.ctl.sx*100|0)+'%'});
    const til=cyl(0.03,0.03,0.012,0x2b2d30,root,16); til.position.set(side*0.88,-0.73,-0.47); reg(til,{name:'Nosewheel tiller',hint:'Q / E to steer on the ground',value:()=>Math.round(S.ctl.rud*75)+'°'});
  }
  // seats
  for(const side of [-1,1]){ const st=box(0.5,0.12,0.5,COL.seat,root,side*0.53,-0.95,0.45); const bk=box(0.5,0.8,0.12,COL.seat,root,side*0.53,-0.5,0.72); bk.rotation.x=-0.15; }
  // ---------- overhead panel
  const oh=new THREE.Group(); oh.position.set(0,0.64,-0.12); oh.rotation.x=Math.PI/2-0.25; root.add(oh);
  const OP=new Panel(oh,0.76,1.0,COL.panel,{ppm:1500});
  // y axis of panel = towards aft? with rotation, panel +y points aft-up. Forward rows at negative y.
  buildOverhead(OP);
  // ---------- lights
  const dome=new THREE.PointLight(0xfff2e0,0,3.5); dome.position.set(0,0.55,0.2); root.add(dome); root.userData.dome=dome;
  const flood=new THREE.PointLight(0xd8e4ff,0,2.0); flood.position.set(0,0.0,-0.3); root.add(flood); root.userData.flood=flood;
  return root;
}

function buildOverhead(P){
  // FIRE (aft)
  P.section('FIRE',0,0.43,0.40,0.09);
  [['ENG 1',-0.12],['APU',0],['ENG 2',0.12]].forEach(([n,x])=>pb(P,x,0.43,{name:n+' FIRE (test only)',w:0.05,h:0.03,top:n,bot:'FIRE',topCol:'#ff3030',botCol:'#ff3030',state:()=>({top:FS.fireTest,bot:FS.fireTest}),click:()=>{FS.fireTest=true;setTimeout(()=>FS.fireTest=false,2500);}}));
  // ADIRS (left aft)
  P.section('ADIRS',-0.28,0.40,0.18,0.15);
  [['IR 1',0,-0.33],['IR 3',2,-0.28],['IR 2',1,-0.23]].forEach(([n,i,x])=>{ selector(P,x,0.37,{label:n,pos:['OFF','NAV','ATT'],span:1.2,get:()=>S.adirs[i],set:v=>{S.adirs[i]=v;}}); pb(P,x,0.43,{name:n+' align',w:0.03,h:0.016,top:'ALIGN',bot:'FAULT',topCol:'#ffffff',state:()=>({top:S.adirs[i]>0&&S.align[i]<S.alignTime&&S.elec.dc})}); });
  // GPWS (right aft)
  P.section('GPWS',0.28,0.40,0.18,0.15);
  ['SYS','G/S MODE','FLAP MODE','LDG FLAP 3','TERR'].forEach((n,i)=>pb(P,0.22+(i%3)*0.06,0.42-Math.floor(i/3)*0.05,{name:'GPWS '+n,label:n,w:0.03,h:0.018,bot:i===3?'ON':'OFF',state:()=>({})}));
  // HYD
  P.section('HYD',0,0.30,0.40,0.08);
  pb(P,-0.15,0.295,{name:'ENG 1 PUMP',label:'ENG 1 PUMP',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({top:S.eng[0].state==='run'?false:S.elec.dc&&S.hyd.g<1500})});
  pb(P,-0.06,0.295,{name:'BLUE ELEC PUMP',label:'ELEC PUMP',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({})});
  pb(P,0.03,0.295,{name:'PTU',label:'PTU',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.hyd.ptu}),click:()=>{S.hyd.ptu=!S.hyd.ptu;}});
  pb(P,0.10,0.295,{name:'ENG 2 PUMP',label:'ENG 2 PUMP',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({top:S.eng[1].state==='run'?false:S.elec.dc&&S.hyd.y<1500})});
  pb(P,0.17,0.295,{name:'YELLOW ELEC PUMP',label:'ELEC PUMP',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.hyd.elecPumpY}),click:()=>{S.hyd.elecPumpY=!S.hyd.elecPumpY;}});
  // FUEL
  P.section('FUEL',0,0.185,0.46,0.10);
  const fp=[['L TK PUMP 1',-0.2],['L TK PUMP 2',-0.14],['CTR TK PUMP 1',-0.05],['CTR TK PUMP 2',0.01],['R TK PUMP 1',0.10],['R TK PUMP 2',0.16]];
  fp.forEach(([n,x],i)=>pb(P,x,0.18,{name:n,label:n.replace(' TK PUMP ',' '),w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({top:S.elec.dc&&!S.fuelPumps[i]&&S.eng.some(g=>g.state==='run'),bot:!S.fuelPumps[i]}),click:()=>{S.fuelPumps[i]=!S.fuelPumps[i];}}));
  pb(P,0.22,0.18,{name:'X FEED',label:'X FEED',w:0.034,h:0.022,top:'OPEN',bot:'ON',topCol:'#3fe24f',state:()=>({})});
  // ELEC
  P.section('ELEC',0,0.07,0.46,0.11);
  lcd(P,0,0.095,0.05,0.016,(g,W,H)=>{const s=S.elec.bat1||S.elec.bat2?'28.0':''; if(!g)return s; txt(g,s,W/2,H/2,H*0.7,'#ff9a1a','center',true,MONO);});
  pb(P,-0.06,0.095,{name:'BAT 1',label:'BAT 1',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.elec.bat1}),click:()=>{S.elec.bat1=!S.elec.bat1;}});
  pb(P,0.06,0.095,{name:'BAT 2',label:'BAT 2',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.elec.bat2}),click:()=>{S.elec.bat2=!S.elec.bat2;}});
  pb(P,-0.19,0.05,{name:'GEN 1',label:'GEN 1',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({top:S.elec.dc&&S.eng[0].n2<55,bot:!S.elec.genOn[0]}),click:()=>{S.elec.genOn[0]=!S.elec.genOn[0];}});
  pb(P,-0.06,0.045,{name:'APU GEN',label:'APU GEN',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.apu.gen}),click:()=>{S.apu.gen=!S.apu.gen;}});
  pb(P,0.06,0.045,{name:'EXT PWR',label:'EXT PWR',w:0.034,h:0.022,top:'AVAIL',bot:'ON',topCol:'#3fe24f',botCol:'#2ed6ff',state:()=>({top:S.elec.extAvail&&!S.elec.ext&&S.onGround&&S.d&&S.d.gs<1,bot:S.elec.ext&&S.elec.extAvail}),click:()=>{ if(!S.elec.extAvail)return; S.elec.ext=!S.elec.ext;}});
  pb(P,0.19,0.05,{name:'GEN 2',label:'GEN 2',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({top:S.elec.dc&&S.eng[1].n2<55,bot:!S.elec.genOn[1]}),click:()=>{S.elec.genOn[1]=!S.elec.genOn[1];}});
  // AIR COND
  P.section('AIR COND',0,-0.045,0.46,0.09);
  pb(P,-0.19,-0.05,{name:'PACK 1',label:'PACK 1',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.packs[0]}),click:()=>{S.packs[0]=!S.packs[0];}});
  pb(P,-0.12,-0.05,{name:'ENG 1 BLEED',label:'ENG 1 BLEED',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({})});
  pb(P,0,-0.05,{name:'APU BLEED',label:'APU BLEED',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.apu.bleed}),click:()=>{S.apu.bleed=!S.apu.bleed;}});
  selector(P,0.06,-0.05,{label:'X BLEED',pos:['SHUT','AUTO','OPEN'],span:1.2,get:()=>S.crossbleed,set:i=>S.crossbleed=i});
  pb(P,0.12,-0.05,{name:'ENG 2 BLEED',label:'ENG 2 BLEED',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({})});
  pb(P,0.19,-0.05,{name:'PACK 2',label:'PACK 2',w:0.034,h:0.022,top:'FAULT',bot:'OFF',state:()=>({bot:!S.packs[1]}),click:()=>{S.packs[1]=!S.packs[1];}});
  // ANTI ICE + PROBE
  P.section('ANTI ICE',-0.12,-0.145,0.22,0.08); P.section('PROBE/WINDOW HEAT',0.13,-0.145,0.2,0.08);
  pb(P,-0.19,-0.15,{name:'WING ANTI ICE',label:'WING',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.antiIce.wing}),click:()=>{S.antiIce.wing=!S.antiIce.wing;}});
  pb(P,-0.12,-0.15,{name:'ENG 1 ANTI ICE',label:'ENG 1',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.antiIce.eng[0]}),click:()=>{S.antiIce.eng[0]=!S.antiIce.eng[0];}});
  pb(P,-0.05,-0.15,{name:'ENG 2 ANTI ICE',label:'ENG 2',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.antiIce.eng[1]}),click:()=>{S.antiIce.eng[1]=!S.antiIce.eng[1];}});
  pb(P,0.13,-0.15,{name:'PROBE/WINDOW HEAT',label:'',w:0.034,h:0.022,bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.probeHeat}),click:()=>{S.probeHeat=!S.probeHeat;}});
  // EXT LT (forward)
  P.section('EXT LT',0,-0.27,0.70,0.10);
  toggle(P,-0.30,-0.275,{label:'STROBE',pos:['OFF','AUTO','ON'],get:()=>S.lt.strobe,set:i=>S.lt.strobe=i});
  toggle(P,-0.22,-0.275,{label:'BEACON',pos:['OFF','ON'],get:()=>S.lt.beacon?1:0,set:i=>S.lt.beacon=!!i});
  toggle(P,-0.14,-0.275,{label:'WING',pos:['OFF','ON'],get:()=>S.lt.wing?1:0,set:i=>S.lt.wing=!!i});
  toggle(P,-0.06,-0.275,{label:'NAV & LOGO',pos:['OFF','1','2'],get:()=>S.lt.nav,set:i=>{S.lt.nav=i;S.lt.logo=i>0;}});
  toggle(P,0.02,-0.275,{label:'RWY TURN OFF',pos:['OFF','ON'],get:()=>S.lt.turnoff?1:0,set:i=>S.lt.turnoff=!!i});
  toggle(P,0.10,-0.275,{label:'LAND L',pos:['RETRACT','OFF','ON'],get:()=>S.lt.land[0]?2:1,set:i=>S.lt.land[0]=i===2?1:0});
  toggle(P,0.18,-0.275,{label:'LAND R',pos:['RETRACT','OFF','ON'],get:()=>S.lt.land[1]?2:1,set:i=>S.lt.land[1]=i===2?1:0});
  toggle(P,0.27,-0.275,{label:'NOSE',pos:['OFF','TAXI','T.O'],get:()=>S.lt.nose,set:i=>S.lt.nose=i});
  // APU / SIGNS / INT LT (forward-most)
  P.section('APU',-0.24,-0.40,0.2,0.09); P.section('SIGNS',0.0,-0.40,0.22,0.09); P.section('INT LT',0.24,-0.40,0.2,0.09);
  pb(P,-0.29,-0.405,{name:'APU MASTER SW',label:'MASTER SW',w:0.034,h:0.022,top:'FAULT',bot:'ON',botCol:'#2ed6ff',state:()=>({bot:S.apu.master}),click:()=>{S.apu.master=!S.apu.master;if(!S.apu.master)S.apu.start=false;}});
  pb(P,-0.20,-0.405,{name:'APU START',label:'START',w:0.034,h:0.022,top:'AVAIL',bot:'ON',topCol:'#3fe24f',botCol:'#2ed6ff',state:()=>({top:S.apu.avail,bot:S.apu.start}),click:()=>{ if(S.apu.master&&!S.apu.avail)S.apu.start=true;}});
  toggle(P,-0.06,-0.405,{label:'SEAT BELTS',pos:['OFF','ON'],get:()=>S.signs.belts?1:0,set:i=>{S.signs.belts=!!i;FS.audio.chime();}});
  toggle(P,0.01,-0.405,{label:'NO SMOKING',pos:['OFF','AUTO','ON'],get:()=>S.signs.smoke?1:0,set:i=>{S.signs.smoke=i>0;}});
  toggle(P,0.08,-0.405,{label:'EMER EXIT LT',pos:['OFF','ARM','ON'],get:()=>S.signs.emerExit,set:i=>{S.signs.emerExit=i;}});
  toggle(P,0.20,-0.405,{label:'DOME',pos:['OFF','DIM','BRT'],get:()=>S.lt.dome,set:i=>{S.lt.dome=i;}});
  knob(P,0.28,-0.405,{r:0.011,label:'INTEG LT',name:'Integral lighting',angle:()=>S.lt.integ*4-2,wheel:d=>{S.lt.integ=clamp(S.lt.integ+d*0.05,0,1);},value:()=>Math.round(S.lt.integ*100)+'%'});
  // side columns decorative
  P.section('CALLS',-0.30,0.24,0.12,0.08); P.section('RCDR',0.30,0.24,0.12,0.08);
  P.section('WIPER',-0.30,0.10,0.12,0.08); P.section('WIPER',0.30,0.10,0.12,0.08);
  P.section('CARGO SMOKE',-0.30,-0.04,0.12,0.08); P.section('OXYGEN',0.30,-0.04,0.12,0.08);
  P.section('CABIN PRESS',0.30,-0.145,0.12,0.08);
}

/* ================= runtime ================= */
let lastScreen=0;
function update(now){
  for(const u of updaters)u();
  if(now-lastScreen>45){ lastScreen=now;
    for(const sc of screens){ const g=sc.g,W=sc.c.width,H=sc.c.height;
      const pw=sc.kind==='pfd'?(sc.side===0?S.elec.dc:S.elec.ac):sc.kind==='ewd'?S.elec.dc:sc.kind==='isis'?S.elec.dc:S.elec.ac;
      if(!pw){g.fillStyle='#000';g.fillRect(0,0,W,H);sc.t.needsUpdate=true;continue;}
      const B=sim.AC.maker==='Boeing'&&FS.dispB; // Boeing types get Boeing-style PFD, ND, EICAS and lower MFD
      if(B&&sc.kind==='pfd')B.pfd(g,W,H,S,sc.side); else if(B&&sc.kind==='nd')B.nd(g,W,H,S,sc.side); else if(B&&sc.kind==='ewd')B.eicas(g,W,H,S); else if(B&&sc.kind==='sd')B.mfd(g,W,H,S);
      else if(sc.kind==='pfd')D.pfd(g,W,H,S,sc.side); else if(sc.kind==='nd')D.nd(g,W,H,S,sc.side); else if(sc.kind==='ewd')D.ewd(g,W,H,S); else if(sc.kind==='sd')D.sd(g,W,H,S,sdPage.page); else if(sc.kind==='mcdu')D.mcdu(g,W,H,S,sc.mcdu); else if(sc.kind==='isis')D.isis(g,W,H,S);
      sc.t.needsUpdate=true; }
  }
  const dome=root.userData.dome; if(dome)dome.intensity=[0,0.5,1.1][S.lt.dome]*(FS.night?1:0.3);
  const fl=root.userData.flood; if(fl)fl.intensity=FS.night?0.6*S.lt.integ:0;
  const em=FS.night?S.lt.integ*0.16:0; for(const p of panels){p.mesh.material.emissive.setScalar(em);}
}
function pick(ray){ const hits=ray.intersectObjects(clickables,false); for(const h of hits){ let o=h.object; if(o.userData.ctlParent)o=o.userData.ctlParent; if(o.userData.ctl){ const lp=o.worldToLocal(h.point.clone()); return {obj:o,def:o.userData.ctl,local:lp,point:h.point}; } } return null; }
FS.cockpit={build,update,pick,root,clickables,mcdus,sdPage,scr:screens};
})();
