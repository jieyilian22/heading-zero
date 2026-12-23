/* Heading Zero: menu, input, cameras, sound, overlays and the main loop. */
(function(){
'use strict';
const sim=FS.sim, S=FS.S, W=FS.world, D=FS.disp; const {DEG,FT,KT,clamp,dist,brg,wrap180,wrap360}=sim;
const $=id=>document.getElementById(id);
const opt={mode:'casual',ac:'A320N',from:'YSSY',to:'YMML',depRwy:null,arrRwy:null,start:'runway',tod:'day',wx:'calm',sky:'few'}; FS.opt=opt;
// longest of length and wingspan, metres
const AC_SIZE={A320N:37.6,A220:38.7,A21N:44.5,A333:63.7,A359:66.8,A388:79.8,B738:39.5,B748:76.3,B77W:73.9,B789:62.8};
let state='menu', view='cockpit', camera, cockpitRoot, head={yaw:0,pitch:-8,fov:62}, chase={yaw:0,pitch:12,dist:58}, flyby=null;
try{ const sv=JSON.parse(localStorage.getItem('fd-opt')||'{}'); Object.assign(opt,sv); }catch(e){} opt.train=null; let trStage=null;
const EXPERT_ON=/[?&]expert\b/.test(location.search); if(!EXPERT_ON&&opt.mode==='study')opt.mode='casual';

/* ---------------- audio ---------------- */
const AU={ctx:null,on:false};
FS.audio={
  init(){ if(AU.ctx)return; try{ const C=new (window.AudioContext||window.webkitAudioContext)(); AU.ctx=C; const master=C.createGain(); master.gain.value=0.6*(opt.vol==null?100:opt.vol)/100; master.connect(C.destination); AU.master=master;
    const nb=C.createBuffer(1,C.sampleRate*2,C.sampleRate); const dd=nb.getChannelData(0); let b=0; for(let i=0;i<dd.length;i++){b=0.97*b+0.03*(Math.random()*2-1);dd[i]=b*3;}
    const mk=(type,f)=>{const s=C.createBufferSource();s.buffer=nb;s.loop=true;const fl=C.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=C.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(master);s.start();return {fl,g};};
    AU.rumble=mk('lowpass',180); AU.hiss=mk('bandpass',2400); AU.roar=mk('bandpass',900); AU.wind=mk('bandpass',500); AU.rain=mk('highpass',1400); AU.nb=nb;
    const o=C.createOscillator(); o.type='sawtooth'; const og=C.createGain(); og.gain.value=0; const of=C.createBiquadFilter(); of.type='bandpass'; of.Q.value=8; o.connect(of); of.connect(og); og.connect(master); o.start(); AU.whine={o,g:og,f:of};
    AU.on=true; }catch(e){ AU.on=false; } },
  tone(freqs,dur,vol,type){ if(!AU.on)return; const C=AU.ctx; let t=C.currentTime; for(const f of freqs){ const o=C.createOscillator(); o.type=type||'sine'; o.frequency.value=f; const g=C.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol||0.15,t+0.01); g.gain.exponentialRampToValueAtTime(0.0008,t+dur); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t+dur+0.05); t+=dur*0.55; } },
  click(){ this.tone([2400],0.03,0.05,'square'); },
  chime(){ this.tone([880,660],0.5,0.12); },
  sc(){ this.tone([700],0.6,0.12); },
  crc(){ this.tone([1100,900],0.22,0.12,'triangle'); },
  bell(){ this.tone([1250,1250,1250,1250,1250,1250],0.075,0.11,'triangle'); },
  cavalry(){ this.tone([523,659,784,1046,784,1046],0.18,0.12,'square'); },
  silence(){ AU.silencedAt=performance.now(); },
  // distant thunder: low noise swelling and rolling away over a few seconds
  thunder(){ if(!AU.on)return; const C=AU.ctx, t=C.currentTime, s=C.createBufferSource(); s.buffer=AU.nb; s.loop=true; s.playbackRate.value=0.35+Math.random()*0.2;
    const f=C.createBiquadFilter(); f.type='lowpass'; f.frequency.setValueAtTime(420,t); f.frequency.exponentialRampToValueAtTime(90,t+5);
    const g=C.createGain(), v=(view==='cockpit'||view==='hud'?0.35:0.5)*(0.6+Math.random()*0.4); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+0.25); g.gain.setValueAtTime(v*0.7,t+0.9); g.gain.linearRampToValueAtTime(v*0.85,t+1.4); g.gain.exponentialRampToValueAtTime(0.001,t+5.5);
    s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); s.stop(t+5.6); },
  radio(on,quiet){ if(!AU.on)return; if(!quiet)this.tone([on?1900:1500],0.035,0.035,'square'); AU.hiss.g.gain.setTargetAtTime(on?0.012:0,AU.ctx.currentTime,0.04); },
  say(t){ try{ if(!window.speechSynthesis)return; FS.atc&&FS.atc.duck(); const u=new SpeechSynthesisUtterance(t); u.rate=1.15; u.pitch=0.85; u.volume=0.9; speechSynthesis.speak(u); }catch(e){} },
  update(dt){ if(!AU.on||!S.d)return; const n1=(S.eng[0].n1+S.eng[1].n1)/2/100; const inside=view==='cockpit'||view==='hud'?0.45:1; const C=AU.ctx;
    const run=S.eng.some(g=>g.n2>5)?1:0; const sp=state==='flight'?1:0.25;
    AU.rumble.g.gain.setTargetAtTime(run*(0.05+n1*0.35)*inside*sp,C.currentTime,0.3); AU.roar.fl.frequency.setTargetAtTime(500+n1*1800,C.currentTime,0.3); AU.roar.g.gain.setTargetAtTime(run*(0.02+n1*n1*0.25)*inside*sp,C.currentTime,0.3);
    AU.whine.o.frequency.setTargetAtTime(150+n1*2600,C.currentTime,0.2); AU.whine.f.frequency.setTargetAtTime(300+n1*2600,C.currentTime,0.2); AU.whine.g.gain.setTargetAtTime(run*0.012*(view==='cockpit'?0.4:1)*sp,C.currentTime,0.3);
    const ias=S.d.ias||0; AU.wind.fl.frequency.setTargetAtTime(300+ias*4,C.currentTime,0.4); AU.wind.g.gain.setTargetAtTime(Math.min(0.25,ias/300*0.22)*sp*(view==='cockpit'?1:0.6),C.currentTime,0.4);
    const rh=FS.wx?FS.wx.rainHere:0; AU.rain.fl.frequency.setTargetAtTime(1400+Math.min(ias,250)*6,C.currentTime,0.5); AU.rain.g.gain.setTargetAtTime(rh*(0.06+Math.min(ias,250)/250*0.08)*sp*(view==='cockpit'||view==='hud'?1:0.55),C.currentTime,0.6); }
};

/* ---------------- menu ---------------- */
const FLEET=[['A320N','A320neo','Airbus',true],['A220','A220-300','Airbus',true],['A21N','A321neo','Airbus',true],['A333','A330-300','Airbus',true],['A359','A350-900','Airbus',true],['A388','A380-800','Airbus',true],['B738','737-800','Boeing',true],['B748','747-8','Boeing',true],['B77W','777-300ER','Boeing',true],['B789','787-9','Boeing',true]];
function buildMenu(){
  $('acList').innerHTML=FLEET.map(([id,n,m,ok])=>`<button class="ac" data-id="${id}" aria-pressed="${id===opt.ac}" ${ok?'':'disabled'}>${n}<small>${ok?m+' · flyable':m+' · after review'}</small></button>`).join('');
  const aps=[...AIRPORTS].sort((a,b)=>(a.city||a.name).localeCompare(b.city||b.name));
  const o=aps.map(a=>`<option value="${a.icao}">${esc((a.city||'')+' · '+a.iata+' / '+a.icao)}</option>`).join('');
  $('acList').onclick=e=>{ const b=e.target.closest('button.ac'); if(!b||b.disabled)return; opt.ac=b.dataset.id; sim.setAircraft(opt.ac); W.setAircraft(opt.ac); for(const x of $('acList').querySelectorAll('button.ac'))x.setAttribute('aria-pressed',x===b); try{localStorage.setItem('fd-opt',JSON.stringify(opt));}catch(err){} summary(); };
  sim.setAircraft(opt.ac); W.setAircraft(opt.ac);
  $('from').innerHTML=o; $('to').innerHTML=o; $('from').value=opt.from; $('to').value=opt.to;
  simpleUI(); $('start').value=opt.start; $('wx').value=opt.wx; todAll();
  document.querySelectorAll('#modeSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===opt.mode));
  fillRwys();
  if(EXPERT_ON){const eb=$('expertBtn'); if(eb){eb.disabled=false; eb.querySelector('.soon').textContent='Preview';}}
  $('modeSeg').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;opt.mode=b.dataset.v;document.querySelectorAll('#modeSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));if(opt.mode==='study'&&opt.start==='runway'){} simpleUI(); preview();};
  $('advToggle').onclick=e=>{e.preventDefault();document.body.classList.toggle('showadv');$('advToggle').textContent=document.body.classList.contains('showadv')?'Hide advanced options':'Show advanced options';};
  $('from').onchange=()=>{opt.from=$('from').value;opt.depRwy=null;rwyMan.dep=false; if(opt.train){opt.to=opt.from;opt.arrRwy=null;rwyMan.arr=false;} fillRwys(); if(opt.train)opt.arrRwy=opt.depRwy; preview();liveWx();};
  $('to').onchange=()=>{opt.to=$('to').value;opt.arrRwy=null;rwyMan.arr=false;fillRwys();preview();liveWx();};
  $('depRwy').onchange=()=>{opt.depRwy=$('depRwy').value;rwyMan.dep=true; if(opt.train)opt.arrRwy=opt.depRwy; preview();}; $('arrRwy').onchange=()=>{opt.arrRwy=$('arrRwy').value;rwyMan.arr=true;preview();};
  $('start').onchange=()=>{opt.start=$('start').value;preview();}; $('wx').onchange=()=>{opt.wx=$('wx').value;fillRwys(true);preview();};
  $('fly').onclick=startFlight; liveWx();
  const sc=$('scenery'), CZ=FS.cz; if(sc){ const ok=CZ&&CZ.supported(); sc.querySelectorAll('option[value=real],option[value=osm]').forEach(o=>o.disabled=!ok); sc.value=ok?W.sceneryValue():'classic';
    sc.onchange=()=>{ const want=sc.value, got=CZ.setScenery(want); sc.value=got==='google'?'real':got;
      if(want!=='classic'&&got==='classic')toast('Real-world scenery could not start on this computer.',5000);
      else if(want==='real'&&got==='osm')toast('Photoreal 3D cities are not available right now, so you get standard 3D buildings.',5000);
      else toast(got==='google'?'Photoreal 3D cities on':got==='osm'?'Standard 3D buildings on':'Classic scenery on'); }; }
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function loadTerrain(){ const l=[...new Set([opt.from,opt.to])]; FS.terrain.unloadExcept(l); l.forEach(ic=>FS.terrain.loadApt(ic)); }
function simpleUI(){ document.body.classList.toggle('trainmenu',!!opt.train); trMenu(); if(opt.mode!=='kids'&&!opt.train&&opt.to===opt.from){ opt.to=opt.from==='YMML'?'YSSY':'YMML'; opt.arrRwy=null; const t=$('to'); if(t)t.value=opt.to; } setTimeout(cockpitSimplify,0); W.setKids&&W.setKids(opt.mode==='kids'); document.body.classList.toggle('simple',opt.mode!=='study'); document.body.classList.toggle('kids',opt.mode==='kids'); if(opt.mode==='kids')kidTripUI(); }
function windFor(){ const L=FS.lwx; if(L&&L.on()){ const w=L.windFor(opt.start==='final'||opt.start==='tod'?'arr':'dep'); if(w)return {dir:Math.round(w.dir/10)*10||360,spd:w.spd,gust:w.gust,gustKt:w.gustKt}; }
  const ar=sim.APT[opt.to].ends.find(e=>e.id===opt.arrRwy)||sim.APT[opt.to].ends[0]; const base=ar.hdg; const w={calm:[base+10,3,false],light:[base+25,9,false],moderate:[base+60,15,false],strong:[base+45,25,true]}[opt.wx]; return {dir:Math.round(wrap360(w[0])/10)*10,spd:w[1],gust:w[2]}; }
function fillRwys(keep){
  const f=sim.APT[opt.from], t=sim.APT[opt.to];
  const longest=a=>[...a.ends].sort((x,y)=>y.len-x.len);
  $('depRwy').innerHTML=f.ends.map(e=>`<option value="${esc(e.id)}">${esc(e.id)} · ${Math.round(e.len)} m</option>`).join('');
  $('arrRwy').innerHTML=t.ends.map(e=>`<option value="${esc(e.id)}">${esc(e.id)} · ${Math.round(e.len)} m</option>`).join('');
  if(!opt.depRwy||!f.ends.find(e=>e.id===opt.depRwy))opt.depRwy=longest(f)[0].id;
  if(!opt.arrRwy||!t.ends.find(e=>e.id===opt.arrRwy))opt.arrRwy=longest(t)[0].id;
  if(opt.train)opt.arrRwy=opt.depRwy;
  $('depRwy').value=opt.depRwy; $('arrRwy').value=opt.arrRwy;
}
function summary(){
  const f=sim.APT[opt.from],t=sim.APT[opt.to]; const d=dist(f.lat,f.lon,t.lat,t.lon)/1852; const w=windFor();
  const tmin=d/440*60+25; const range={A220:3350,A359:8100,A21N:3500,B738:2935,B748:7730,A388:8000,A333:6350,B77W:7370,B789:7530}[opt.ac]||3400; const m=sim.mass();
  const lines=[
    ['ROUTE',`${f.icao} ${opt.depRwy||''} → ${t.icao} ${opt.arrRwy||''}`],
    ['DIST',`${Math.round(d)} NM · BLOCK ${String(Math.floor(tmin/60)).padStart(2,'0')}:${String(Math.round(tmin%60)).padStart(2,'0')}`],
    ['FUEL',`${(S.fuel/1000).toFixed(1)} T · TOW ${(m/1000).toFixed(1)} T`],
    ['CRZ',`FL${String(S.fms.crzFL).padStart(3,'0')}`],
    ['WIND',`${String(w.dir).padStart(3,'0')}°/${w.spd}${w.gust?'G'+(w.gustKt||Math.round(w.spd*1.4)):''} KT`]];
  if(opt.train){ const sc=FS.train.scen(opt.train); lines.length=0; lines.push(['DRILL',sc.name.toUpperCase()],['AIRPORT',`${f.icao} RWY ${opt.depRwy||''}`],['START',sc.start==='final'?'12 NM FINAL, ILS':'RUNWAY, READY FOR TAKEOFF'],['TOW',`${(m/1000).toFixed(1)} T`],['WIND',`${String(w.dir).padStart(3,'0')}°/${w.spd} KT`]); }
  let html=lines.map(([k,v])=>`<div><span class="k">${k.padEnd(6,' ')}</span><span class="v">${esc(v)}</span></div>`).join('');
  const L=FS.lwx; if(L&&L.on()){ if(L.dep||L.arr){ for(const m of [L.dep,L.arr].filter((m,i,a)=>m&&a.indexOf(m)===i))html+=`<div class="mt">${esc(m.src==='metar'?m.raw:m.icao+' '+L.words(m))}</div>`; } else html+=`<div class="mt">LIVE WEATHER LOADING…</div>`; }
  if(d>range)html+=`<div class="w">BEYOND ${esc(sim.AC.name).toUpperCase()} RANGE (~${range} NM). Pick a closer pair.</div>`;
  if(opt.from===opt.to&&!opt.train)html+=`<div class="c">CIRCUIT: same departure and arrival.</div>`;
  if(opt.mode==='study'&&opt.start==='cold')html+=`<div class="c">COLD AND DARK: use the checklist (Tab).</div>`;
  $('summary').innerHTML=html;
}
function preview(){ try{ fidsRender(); }catch(e){}
  const w=windFor(); sim.setup({ac:opt.ac,mode:opt.mode,mini:opt.mode==='kids',scenic:opt.mode!=='study',from:opt.from,to:opt.to,depRwy:opt.depRwy,arrRwy:opt.arrRwy,start:'runway',windDir:w.dir,windSpd:w.spd,gust:w.gust});
  for(const k of Object.keys(S))if(k[0]==='_')delete S[k]; S.kidCam=null; S.rateReq=1; S.timeAccel=1;
  sim.step(0.001); W.setOrigin(S.lat,S.lon); W.loadAirports([...new Set([opt.from,opt.to])]); loadTerrain(); W.setWeather(opt.sky); W.setTime(opt.tod,opt.from); todAll();
  summary(); try{localStorage.setItem('fd-opt',JSON.stringify(opt));}catch(e){}
}

/* ---------------- flight start ---------------- */
let hoops=[], lastStart='runway', lastFrom=null, lastTo=null;
function resetFlight(){ if(state!=='flight')return; $('report').style.display='none'; opt.from=lastFrom||opt.from; opt.to=opt.mode==='kids'?opt.from:(lastTo||opt.to); if(opt.mode==='kids')opt.arrRwy=null; fillRwys(); startFlightNow(lastStart); toast('Reset'); }
async function startFlight(ov){
  const fb=$('fly'); const old=fb.textContent; fb.textContent='Loading scenery…'; fb.disabled=true;
  try{ await FS.terrain.initP; await Promise.all([...new Set([opt.from,opt.to])].map(ic=>FS.terrain.loadApt(ic))); }catch(e){}
  if(FS.lwx&&FS.lwx.on()){ try{ await Promise.race([liveWx(),new Promise(r=>setTimeout(r,8000))]); }catch(e){} }
  fb.textContent=old; fb.disabled=false; startFlightNow(ov);
}
function startFlightNow(ov){ if(typeof ov==='string'){ const keep=opt.start; opt.start=ov; try{ startFlightNow(); } finally{ opt.start=keep; } return; }
  try{document.activeElement&&document.activeElement.blur();}catch(e){} canvasEl.focus&&canvasEl.focus();
  FS.audio.init();
  if(opt.train){ opt.to=opt.from; if(!opt.depRwy)fillRwys(); opt.arrRwy=opt.depRwy; }
  const st=opt.train?(trStage==='return'?'final':FS.train.scen(opt.train).start):opt.start;
  const w=windFor(); lastStart=opt.mode==='kids'?'explore':st; lastFrom=opt.from; lastTo=opt.to;
  sim.setup({mode:opt.mode,mini:opt.mode==='kids',scenic:opt.mode!=='study',from:opt.from,to:opt.to,depRwy:opt.depRwy,arrRwy:opt.arrRwy,start:st,windDir:w.dir,windSpd:w.spd,gust:w.gust});
  FS.train&&FS.train.begin(opt.train||null,opt.train?trStage:null); sim.step(0.001); W.setOrigin(S.lat,S.lon); W.loadAirports([...new Set([opt.from,opt.to])]); loadTerrain(); W.setWeather(opt.sky); FS.lwx&&FS.lwx.start(st); W.setTime(opt.tod,opt.from); $('todFly').classList.remove('open');
  addHoops();
  state='flight'; document.body.classList.add('inflight'); $('menu').style.display='none'; $('hud').style.display='block'; setView(st==='tod'?'chase':'cockpit');
  head={yaw:0,pitch:-7,fov:64}; S.events=[]; W.setAircraft(opt.ac); if(cockpitRoot)cockpitRoot.position.z=-14.8+(sim.AC.deckZ||0); lastStepT=performance.now();
  FS.cockpit.mcdus.forEach(m=>{m.page=opt.mode==='study'&&st==='cold'?'INIT':'F-PLN';m.sp='';});
  toast(opt.train?'Training: '+FS.train.scen(opt.train).name:opt.mode==='study'?'Expert mode. Tab opens the procedure checklist.':'Casual sim. Follow the prompts at the bottom.');
  if(opt.mode==='study')$('flow').style.display=st==='cold'?'block':'none'; else $('flow').style.display='none';
  if(opt.train)trainBrief(trStage==='return');
  else if((st==='runway'||st==='cold')&&!TUT.on&&opt.mode==='study')takeoffCard();
  else if(!TUT.on&&(opt.mode==='kids'?st==='explore':st==='runway'))briefCard();
  if(TUT.on)TUT.begin();
  FS.atc&&FS.atc.start({mode:opt.mode,start:st,atc:opt.atc||'voice',train:opt.train&&trStage!=='return'?opt.train:null});
  document.body.classList.remove('kidsfly','kidfly2','kidland'); W.setKids&&W.setKids(opt.mode==='kids'); if(opt.mode==='kids')kidInit(opt.start==='explore');
}
// training: brief card before the drill (pauses until the pilot is ready), and the debrief card helper
function trainBrief(ret){ const sc=FS.train.scen(opt.train), r=$('report'), c=$('reportCard'); c.className='card';
  const keysTxt=opt.train==='ga'?'Thrust: W (TOGA is the top detent) · Flaps up: V · Gear: G · Autopilot: A':opt.train==='rto'?'Thrust: W / S · Reverse: hold U · Brakes: Space · Parking brake: P':'Thrust: W / S · Gear: G · Rudder: Q / E · Autopilot: A';
  c.innerHTML=ret?`<h2>Return and land</h2><p>The fire is out and the engine is shut down. You are on a 12 nm final, single engine, with the autopilot flying the ILS. Take over for the landing.</p><div class="btns"><button class="pri" id="tkGo">Fly</button></div>`
   :`<h2>Training · ${esc(sc.name)}</h2><p>${esc(sc.txt)}</p><p style="color:var(--dim)">The checklist panel on the left shows each step. Do it in the cockpit, click it, or press <span class="kbd">Enter</span> to do the next step. ${isBoe()?'Boeing: warnings show on EICAS and the checklist on the lower screen.':'Airbus: warnings and actions show on the ECAM, under the engine gauges.'}</p><p style="color:var(--dim)">${keysTxt}</p><div class="btns"><button id="trMenuB">Back</button><button class="pri" id="tkGo">Start</button></div>`;
  r.style.display='grid'; S.paused=true; const go=()=>{ r.style.display='none'; S.paused=false; lastStepT=performance.now(); canvasEl.focus&&canvasEl.focus(); };
  $('tkGo').onclick=go; $('tkGo').focus(); if($('trMenuB'))$('trMenuB').onclick=toMenu; }
function trReport(html,btns,fn){ const r=$('report'),c=$('reportCard'); c.className='card trDeb';
  c.innerHTML=html+`<div class="btns">${btns.map(([id,l,pri])=>`<button id="${id}"${pri?' class="pri"':''}>${esc(l)}</button>`).join('')}</div>`; r.style.display='grid';
  for(const [id] of btns)$(id).onclick=()=>{ r.style.display='none'; S.paused=false; lastStepT=performance.now(); fn[id]&&fn[id](); canvasEl.focus&&canvasEl.focus(); }; }
function trMenu(){ const el=$('trList'); if(!el||!FS.train)return; if(!el.children.length){ el.innerHTML=FS.train.SCEN.map(x=>`<button data-v="${x.id}"><b>${esc(x.name)}</b><small>${esc(x.txt)}</small></button>`).join('');
    el.onclick=e=>{ const b=e.target.closest('button'); if(!b)return; opt.train=opt.trainPick=b.dataset.v; opt.to=opt.from; opt.arrRwy=opt.depRwy; trMenu(); preview(); }; }
  for(const b of el.children)b.setAttribute('aria-pressed',b.dataset.v===opt.train);
  $('fly').textContent=opt.train?'Start training':'Fly'; }
function briefCard(){ const ex=opt.mode==='kids'; qrcShow(ex?'explore':'takeoff',{brief:true,pause:true,after:()=>{ if(ex&&S.kid)kidSay(S.kid.hello||''); }}); }
function takeoffCard(){ qrcShow('takeoff',{brief:true}); }
function addHoops(){
  hoops.forEach(h=>h.parent&&h.parent.remove(h)); hoops=[];
  if(opt.mode==='study')return; const ap=sim.APT[opt.to], g=W.airportGroups[opt.to], r=S.fms.arrRwy; if(!g||!r)return;
  const ringGeo=new THREE.TorusGeometry(45,1.2,6,40); const mat=new THREE.MeshBasicMaterial({color:0xff47ff,transparent:true,opacity:0.55});
  for(let nm=1;nm<=10;nm++){ const dd=nm*1852+300; const p=sim.dest(r.thrLat,r.thrLon,wrap360(r.hdg+180),nm*1852); const e=sim.enu(ap.lat,ap.lon,p[0],p[1]); const h=r.elev+dd*Math.tan(3*DEG)+(r.elev===0?0:0)+AC_EYE();
    const m=new THREE.Mesh(ringGeo,mat); m.userData.hoop=true; m.position.set(e.e,h,-e.n); m.rotation.y=-r.hdg*DEG; g.add(m); hoops.push(m); }
}
function AC_EYE(){return 3;}

/* ---------------- views ---------------- */
function setView(v){ if(v==='hud'&&opt.mode==='kids')v='chase'; view=v; $('bView').textContent='View: '+({cockpit:'Cockpit',hud:'HUD',chase:'Chase',flyby:'Flyby'}[v]); document.body.classList.toggle('hudview',v==='hud'); $('minis').style.display='none'; document.body.classList.toggle('cockpitview',v==='cockpit'); if(v==='flyby')flyby=null; }
function nextView(){ const o=opt.mode==='kids'?['cockpit','chase','flyby']:['cockpit','hud','chase','flyby']; return o[(o.indexOf(view)+1)%o.length]; }
const DPRESETS={1:{yaw:0,pitch:-10,fov:66},2:{yaw:30,pitch:-12,fov:40},3:{yaw:18,pitch:62,fov:72},4:{yaw:58,pitch:-50,fov:56},5:{yaw:-75,pitch:-5,fov:64}};
const PRESETS={1:{yaw:0,pitch:-7,fov:64},2:{yaw:40,pitch:-22,fov:34},3:{yaw:22,pitch:58,fov:72},4:{yaw:42,pitch:-52,fov:52},5:{yaw:-75,pitch:-5,fov:64}};
const EYE=new THREE.Vector3(-0.53,0.20,0.08);
function updateCamera(dt){
  const A=W.aircraft;
  if(state==='menu'){ const t=performance.now()/1000*0.05; const p=A.position, sm=W.kids&&W.fgOn, wa=$('dep').classList.contains('live')&&document.body.classList.contains('dep');
    // the orbit was tuned for the A320 (about 38 m); bigger types orbit further out so the whole plane stays in frame
    const k=W.fgOn?Math.max(1,0.8*(AC_SIZE[opt.ac]||38)/38):1, r=(sm?17:wa?44:48)*k, hy=(sm?2.2:wa?1.2:6)*k;
    camera.position.set(p.x+Math.sin(t)*r,p.y+hy+Math.sin(t*0.7)*(sm?1:3)*k,p.z+Math.cos(t)*r); camera.up.set(0,1,0); camera.fov=50; camera.near=0.5; camera.updateProjectionMatrix();
    // the briefing panel covers the left of the screen: aim a little left of the plane so it sits in the middle of the open part
    const br=!wa&&innerWidth>820&&$('brief'), pw=br?Math.min(br.getBoundingClientRect().right,innerWidth*0.5):0, off=pw>0?r*Math.tan(Math.atan(Math.tan(25*Math.PI/180)*camera.aspect))*pw/innerWidth:0;
    camera.lookAt(p.x-Math.cos(t)*off,p.y+(sm?-1.4:1)*k,p.z+Math.sin(t)*off); return; }
  if(view==='cockpit'||view==='hud'){ const hv=view==='hud';
    A.updateMatrixWorld(); const DK=FS.fgDeck, dk=!hv&&DK&&DK.active; const eye=dk?DK.eye.clone():EYE.clone(); (dk?DK.group:cockpitRoot).localToWorld(eye); camera.position.copy(eye);
    const q=new THREE.Quaternion().setFromEuler(hv?new THREE.Euler(0,0,0,'YXZ'):new THREE.Euler(head.pitch*DEG,-head.yaw*DEG,0,'YXZ')); camera.quaternion.copy(A.quaternion).multiply(q);
    // gentle buffet / vibration on ground roll
    if(S.onGround&&S.d&&S.d.gs>30){ camera.position.y+=Math.sin(performance.now()*0.05)*0.0015*S.d.gs/100; }
    camera.fov=hv?55:head.fov; camera.near=0.02;
  } else if(view==='chase'){
    const a=S.d?S.d.att:{hdg:0}; const yaw=(a.hdg+chase.yaw)*DEG; const p=A.position; const r=chase.dist; const pit=chase.pitch*DEG;
    const target=new THREE.Vector3(p.x-Math.sin(yaw)*Math.cos(pit)*r,p.y+Math.sin(pit)*r,p.z+Math.cos(yaw)*Math.cos(pit)*r);
    const ge=(S.d?S.d.gElev:0)+2; if(target.y<ge)target.y=ge;
    camera.position.lerp(target,Math.min(1,dt*4)); camera.up.set(0,1,0); camera.lookAt(p.x,p.y+2,p.z); camera.fov=55; camera.near=0.5;
  } else {
    const p=A.position; if(!flyby||camera.position.distanceTo(p)>1600){ const v=S.v.clone(); if(v.length()<1)v.set(0,0,-1); v.normalize(); flyby=p.clone().addScaledVector(v,700).add(new THREE.Vector3(v.z*90,0,-v.x*90)); flyby.y=Math.max((S.d?S.d.gElev:0)+3,p.y-20); }
    camera.position.copy(flyby); camera.up.set(0,1,0); camera.lookAt(p); camera.fov=clamp(2*Math.atan(60/camera.position.distanceTo(p))/DEG,8,60); camera.near=0.5;
  }
  camera.aspect=window.innerWidth/window.innerHeight; camera.updateProjectionMatrix();
}

/* ---------------- input ---------------- */
const keys={}; const raycaster=new THREE.Raycaster(); const mouse=new THREE.Vector2();
function thrRef(){ const L=S.thrLock; return L&&L[0]&&!L[1]?1:0; }
function setThr(v){ const L=S.thrLock; S.ctl.thr=[L&&L[0]?S.ctl.thr[0]:v,L&&L[1]?S.ctl.thr[1]:v]; }
FS.input={
  gear(){ if(S.ctl.gear===1&&S.onGround){toast('Gear lever locked: weight on wheels');return;} S.ctl.gear=S.ctl.gear?0:1; FS.audio.click(); },
  flaps(d){ S.ctl.flapLever=clamp(S.ctl.flapLever+d,0,sim.flapMax()); FS.audio.click(); },
  thrustStep(d){ const det=[0,0.6,0.8,1]; let v=S.ctl.thr[thrRef()]; let i=det.findIndex(x=>x>v+0.01); if(d>0){setThr(i<0?1:det[i]);} else {const j=[...det].reverse().find(x=>x<v-0.01);setThr(j==null?-1:Math.max(j,S.onGround?-1:0));} FS.audio.click(); },
  thrustDrag(dy){ let v=S.ctl.thr[thrRef()]-dy*0.006; v=snap(v); if(!S.onGround)v=Math.max(0,v); setThr(v); }
};
function snap(v){ v=clamp(v,-1,1); for(const d of [0,0.6,0.8,1]){ if(Math.abs(v-d)<0.03)return d; } return v; }
window.addEventListener('keydown',e=>{
  if(state==='paused'&&e.code==='Escape'){togglePause();return;}
  if(state==='flight'&&$('report').style.display==='grid'&&$('tkGo')){ $('tkGo').click(); e.preventDefault(); return; }
  if(state!=='flight')return; if(e.target&&e.target.blur&&e.target!==document.body)e.target.blur();
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
  const k=e.key; keys[e.code]=true; keys.shift=e.shiftKey;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Tab'].includes(k)||k==='Tab')e.preventDefault();
  if(e.repeat)return;
  switch(e.code){
    case 'KeyG': if(opt.mode==='kids'){kidWheels();break;} FS.input.gear();break;
    case 'KeyW':case 'KeyS': if(opt.mode==='kids'){ if(S.kid&&S.kid.ph==='fly')kidSpeed(e.code==='KeyW'?1:-1); else if(e.code==='KeyW')kidGo(); break; } S._wsDown=performance.now(); if(state==='flight'){FS.input.thrustStep(e.code==='KeyW'?1:-1); showThrust();} break;
    case 'KeyF': if(opt.mode==='kids'){kidFlaps();break;} FS.input.flaps(1);break; case 'KeyV':FS.input.flaps(-1);break;
    case 'KeyP':S.ctl.pbrk=!S.ctl.pbrk;FS.audio.click();toast('Parking brake '+(S.ctl.pbrk?'ON':'OFF'));break;
    case 'KeyK':{ const st=[0,0.5,1]; const i=st.findIndex(x=>Math.abs(x-S.ctl.sb)<0.1); S.ctl.sb=st[(i+1)%3]; S.ctl.sbArm=false; toast('Speed brake '+(S.ctl.sb?Math.round(S.ctl.sb*100)+'%':'retracted')); break; }
    case 'KeyJ':S.ctl.sbArm=!S.ctl.sbArm; if(S.ctl.sbArm)S.ctl.sb=0; toast('Ground spoilers '+(S.ctl.sbArm?'ARMED':'disarmed'));break;
    case 'KeyA': if(e.shiftKey){ if(S.fcu.athr)sim.athrDisconnect(); else S.fcu.athr=true; toast('A/THR '+(S.fcu.athr?'on':'off')); } else { const was=S.fcu.ap1; if(was)sim.apDisconnect(); else { engageAP(); } toast('AP1 '+(S.fcu.ap1?'engaged':'off')); } break;
    
    case 'KeyT':{ const st=[1,4,16,64]; const i=st.findIndex(x=>x>(S.rateReq||1)+0.01); setRate(i<0?1:st[i]); break; }
    case 'KeyC':setView(nextView());break;
    case 'Digit1':case 'Digit2':S._looked=1;case 'Digit3':case 'Digit4':case 'Digit5': if(view!=='cockpit')setView('cockpit'); Object.assign(head,(FS.fgDeck&&FS.fgDeck.active?(FS.fgDeck.presets||DPRESETS):PRESETS)[+e.code.slice(-1)]); if(e.code==='Digit2')hlAim(); break;
    case 'Tab':$('flow').style.display=$('flow').style.display==='block'?'none':'block';break;
    case 'KeyH': if($('report').style.display==='grid')break; qrcShow(qrcPhase()); break;
    case 'KeyL': if(opt.mode==='kids'&&S.kid&&S.kid.ph==='fly'){ kidLand(); break; } lmLabelsOn=!lmLabelsOn; toast('Landmark labels '+(lmLabelsOn?'on':'off')); break;
    case 'Escape':togglePause();break;
    case 'KeyU':S._revHeld=true;break;
    case 'Enter':case 'NumpadEnter': if(FS.train&&FS.train.doNext())e.preventDefault(); break;
  }
});
window.addEventListener('keyup',e=>{ if(e.code==='KeyW'||e.code==='KeyS'){ S._wsDown=0; }
  keys[e.code]=false;keys.shift=e.shiftKey; if(e.code==='KeyU'){S._revHeld=false; if(S.ctl.thr.some(x=>x<0))S.ctl.thr=S.ctl.thr.map(x=>Math.max(0,x));}});
function engageAP(){ S.fcu.ap1=true; S.ap.discT=0; if(!S.ap.vert||S.ap.vert==='SRS'&&!S.onGround){S.ap.vert='V/S';S.fcu.vs=Math.round(S.d.vs/100)*100;} if(!S.ap.lat||S.ap.lat==='RWY'){S.ap.lat=S.fms.route.length&&!S.fcu.hdgMan?'NAV':'HDG';S.fcu.hdg=Math.round(S.d.att.hdg);} S.law.gammaT=S.d.gamma; }
function casualAP(){ engageAP(); const crz=(S.fms.crzFL||350)*100, alt=S.alt/FT; S.fcu.athr=true; setThr(S.eng.some(g=>g.state!=='run'||g.cap)?0.8:0.6); if(S.gearPos>0.5)FS.input.gear&&S.ctl.gear&&FS.input.gear(); if(S.fms.phase==='CLIMB'||alt<crz-500){ S.fcu.alt=Math.max(S.fcu.alt,crz); S.ap.vert='CLB'; } S.ctl.flapLever=0; S.fcu.hdgMan=false; if(S.fms.route.length)S.ap.lat='NAV'; }
function casualManage(){ const d=S.d, f=S.fms, ap=sim.apEngaged(); if(!f.to)return;
  if(ap&&f.phase==='CRUISE'&&d.tdDist!=null&&d.tdDist<=22&&S.fcu.alt>f.to.elev+3500){ const a=Math.ceil((f.to.elev+3000)/1000)*1000; S.fcu.alt=a; S.ap.vert='DES'; tip('Top of descent','The autopilot is starting down to '+a.toLocaleString()+' ft. Airliners start descending about 3 nautical miles back for every 1,000 ft they need to lose.'); }
  if(f.phase==='APPROACH'&&!S.fcu.appr&&ap){ S.fcu.appr=true; S.fcu.efis[0].ls=true; tip('Approach armed','The autopilot will now catch the ILS: a radio beam that guides the plane to the runway, left-right (localiser) and down (glideslope).'); }
  { const il=d.ils; if(ap&&S.fcu.appr&&il&&il.inRange&&(S.ap.lat==='LOC'||S.ap.lat==='LOC*')&&!['G/S','G/S*','FLARE','ROLL OUT'].includes(S.ap.vert)&&il.gsDots<-0.25&&il.dGpi>0){ if(S.ap.vert!=='V/S'||S.fcu.vs>-1500){ S.ap.vert='V/S'; S.fcu.vs=-1800; S.fcu.alt=Math.round((f.to.elev+800)/100)*100; S._abovePath=1; } S.ctl.sb=0.5; } else if(S._abovePath&&(S.ap.vert==='G/S*'||S.ap.vert==='G/S')){ S._abovePath=0; S.ctl.sb=0; } }
  if(f.phase==='APPROACH'||S.ap.vert==='G/S'||S.ap.vert==='G/S*'){ const tg=d.togo; const want=tg<5.5?4:tg<7.5?3:tg<10?2:tg<13?1:0; const wl=sim.flapL(want); if(wl>S.ctl.flapLever){ S.ctl.flapLever=wl; toast('Flaps '+sim.flapName(wl,1)+(opt.mode==='casual'?' (set for you: press F to do it yourself)':'')); }
    if(tg<8&&S.ctl.gear===0){ S.ctl.gear=1; toast('Landing gear down'+(opt.mode==='casual'?' (set for you: G does it yourself)':'')); tip('Gear down','The wheels take about 15 seconds to come down. Pilots lower them around 2,000 ft above the runway.'); }
    if(tg<8&&!S.ctl.sbArm){ S.ctl.sbArm=true; } if(tg<8&&!S.ctl.abrk&&!S._abrkSet){ S.ctl.abrk=2; S._abrkSet=1; } }
}
const PHASE_TIPS={
  TAKEOFF:['Takeoff roll','The engines are at takeoff thrust. The pilot keeps the plane on the centreline with the rudder pedals (Q and E) until rotate speed.'],
  CLIMB:['Climbing','Below 10,000 ft most countries limit airliners to 250 knots. Above that the plane speeds up and climbs to its cruising level.'],
  CRUISE:['Cruise','We are cruising at a scenic altitude so you can see the ground. Real airliners cruise at about 35,000 ft, where the air is thin and cold (about -50°C) and they fly at 78% of the speed of sound.'],
  DESCENT:['Descent','The engines go to idle and the plane glides down. It is quieter in the cabin now.'],
  'GO AROUND':['Go around','Climbing away to try the landing again. Pilots do this whenever an approach does not look right.'],
  DONE:['Landed','Spoilers pop up on the wings to stop them lifting, and the autobrake slows the plane. Hold U for reverse thrust, Space for brakes.']};
function phaseTips(){ const ph=S.fms.phase; if(ph===S._lastPh)return; const prev=S._lastPh; S._lastPh=ph; if(prev===undefined&&ph!=='TAKEOFF')return; const t=PHASE_TIPS[ph]; if(t)tip(t[0],t[1]); }
function tip(title,text){ if(opt.mode!=='casual')return; const f=$('lmFact'); f.innerHTML='<b>'+esc(title)+'</b>'+esc(text); f.style.opacity=1; clearTimeout(f._t); f._t=setTimeout(()=>f.style.opacity=0,11000); lmFactT=performance.now(); }
function maxRate(){ if(!S.d||S.onGround)return 1; const ra=(S.alt-(S.d.gElev||0))/FT, alt=S.alt/FT;
  if(opt.mode==='kids'&&S.kid&&S.kid.ph==='approach')return ra>700?8:ra>350?4:ra>150?2:1; // Explore landing: slows down for the touchdown
  return ra<2500?4:alt<10000?4+12*Math.min(1,(alt-2500)/7500):16+48*Math.min(1,(alt-10000)/15000); }
function niceRate(r){ return r<2?Math.round(r*10)/10:r<10?Math.round(r*2)/2:Math.round(r); }
function setRate(r,quiet){ r=Math.max(1,Math.min(64,niceRate(r))); if(r>1){ if(S.onGround){toast('Speed-up works once you are flying');r=1;} else if(!sim.apEngaged()){ if(opt.mode!=='study'&&S.d&&S.d.ra/FT>800){casualAP();toast('Autopilot switched on so the game can speed up');} else {toast('Turn the autopilot on (A) to speed up');r=1;} } } S.rateReq=r; const e=Math.min(r,maxRate()); if(!quiet||e<r)toast(e<r?'Sim speed ×'+e+' for now, up to ×'+r+' once higher up':'Sim speed ×'+e); S.timeAccel=e; rateUI(); }
function rateUI(){ const sl=$('rateSl'), rq=S.rateReq||1; if(sl&&document.activeElement!==sl)sl.value=Math.log2(rq); $('rateVal').textContent='×'+niceRate(S.timeAccel||1)+((S.timeAccel||1)<rq?' (max)':''); const sk=$('bSkip'); const show=state==='flight'&&!S.onGround&&S.fms.phase==='CRUISE'||(state==='flight'&&!S.onGround&&S.d&&S.alt/FT>15000&&(S.d.togo||0)>140); sk.style.display=show&&(S.d.togo||0)>140?'':'none'; }
/* fast-forward over open sea and desert (casual) */
let ffT=0, ffK=null;
function ffKind(lat,lon){ const T=FS.terrain; if(!T||!T.ready)return null; const s=T.sample(lat,lon); if(s.water>0.85)return 'sea'; if(s.urban>0.04)return null;
  const c=T.color(lat,lon,s,[0,0,0]); if(c[0]>c[1]*1.15&&c[0]>0.2)return 'desert'; return null; }
function nearSight(lat,lon,km){ for(const l of (FS.landmarks&&FS.landmarks.list)||[]){ if(Math.abs(l.lat-lat)<0.3&&sim.dist(lat,lon,l.lat,l.lon)<km*1000)return true; } return false; }
let sgT=0; function scenicGuard(){ const now=performance.now(); if(now-sgT<1500||state!=='flight'||opt.mode!=='casual'||S.onGround||!S.d||!S.fms.scenic)return; sgT=now; const T=FS.terrain; if(!T||!T.ready)return;
  let hi=0; for(const km of [0,5,10,20,30]){ const p=sim.dest(S.lat,S.lon,S.d.att.hdg,km*1000); hi=Math.max(hi,T.height(p[0],p[1])); }
  const need=Math.ceil((hi/FT+2500)/500)*500; if(S.fcu.alt<need&&S.fms.phase!=='DESCENT'&&S.fms.phase!=='APPROACH'){ S.fcu.alt=need; if(sim.apEngaged()&&S.ap.vert!=='CLB'&&S.alt/FT<need-200)S.ap.vert='CLB'; if(!S._sgToast||now-S._sgToast>30000){S._sgToast=now; toast('Climbing to '+need.toLocaleString()+' ft to clear high ground');} } }
function ffTick(){ scenicGuard(); const b=$('bFF'); if(!b)return; const now=performance.now(); if(now-ffT<1000)return; ffT=now; const f=S.fms;
  let k=null; if(state==='flight'&&opt.mode==='casual'&&!S.onGround&&S.d&&(f.phase==='CLIMB'||f.phase==='CRUISE')&&S.alt/FT>3000&&f.to&&sim.dist(S.lat,S.lon,f.to.lat,f.to.lon)>120e3&&!TUT.on){
    const h=S.d.att.hdg, p=sim.dest(S.lat,S.lon,h,15000); const k1=ffKind(S.lat,S.lon); if(k1&&ffKind(p[0],p[1])&&!nearSight(S.lat,S.lon,20))k=k1; }
  ffK=k; b.style.display=k?'':'none'; if(k)b.textContent=k==='sea'?'⏩ Skip the ocean':'⏩ Skip the desert'; }
function fastForward(){ const f=S.fms; if(!ffK)return; const kind=ffK; let lat=S.lat, lon=S.lon, leg=f.leg, moved=0, last=[lat,lon];
  for(let n=0;n<4000;n++){ const wp=f.route[leg]; if(!wp)break; const dd=sim.dist(lat,lon,wp.lat,wp.lon);
    if(dd<4000){ if(leg>=f.route.length-1||f.route[leg].kind==='if'||f.route[leg].kind==='faf')break; leg++; continue; }
    const b=sim.brg(lat,lon,wp.lat,wp.lon), p=sim.dest(lat,lon,b,3000); lat=p[0]; lon=p[1]; moved+=3000;
    if(sim.dist(lat,lon,f.to.lat,f.to.lon)<110e3)break; if(!ffKind(lat,lon)||nearSight(lat,lon,20))break; last=[lat,lon]; }
  if(moved<20000){ toast('Nearly there, nothing to skip'); return; }
  const back=last; const wp=f.route[leg]; const h=sim.brg(back[0],back[1],wp.lat,wp.lon); const spd=Math.hypot(S.v.x,S.v.z);
  S.lat=back[0]; S.lon=back[1]; f.leg=leg; const a=S.d.att; sim.setAtt(h,a.pitch,0); S.v.set(Math.sin(h*DEG)*spd,S.v.y,-Math.cos(h*DEG)*spd);
  S.fuel=Math.max(2500,S.fuel-moved/1000*2.7); W.setOrigin(S.lat,S.lon); toast('Skipped '+Math.round(moved/1852)+' nm of '+(kind==='sea'?'open ocean':'desert')); ffT=0; }
function skipToDescent(){ const keep=opt.start; opt.start='tod'; startFlightNow(); opt.start=keep; toast('Skipped ahead to the top of descent'); }
let lmLabelsOn=opt.lmLabels!==false, lmSeen={}, lmFactT=0, lmLabT=0; const lmEls={};
function landmarkLabels(){ const now=performance.now(); if(now-lmLabT<80)return; lmLabT=now; const lay=$('lmLayer'); const used={};
  if(lmLabelsOn&&state!=='menu'){ const W2=window.innerWidth,H2=window.innerHeight; const v=new THREE.Vector3();
    for(const g of W.landmarksVisible()){ const l=g.userData.l; if(!l.f&&l.t!=='cbd')continue; if(l.t==='cbd')continue; const d=g.userData.dist||1e9; if(d>(l.t==='fuji'?160000:30000))continue;
      v.set(g.position.x,g.position.y+(g.userData.tip||50)*1.08+8,g.position.z); v.project(camera); if(v.z>1||v.x<-1.1||v.x>1.1||v.y<-1.1||v.y>1.1)continue;
      let el=lmEls[l.id]; if(!el){ el=document.createElement('div'); el.className='lm'; el.textContent=l.n; lay.appendChild(el); lmEls[l.id]=el; }
      el.style.display=''; el.style.left=((v.x+1)/2*W2)+'px'; el.style.top=((1-v.y)/2*H2-14)+'px'; el.style.opacity=d<20000?1:Math.max(0.35,1-(d-20000)/15000); used[l.id]=1;
      if(opt.mode!=='study'&&l.f&&d<(l.t==='fuji'?60000:9000)&&!lmSeen[l.id]&&now-lmFactT>12000){ lmSeen[l.id]=1; lmFactT=now; const f=$('lmFact'); f.innerHTML='<b>'+esc(l.n)+'</b>'+esc(l.f); f.style.opacity=1; clearTimeout(f._t); f._t=setTimeout(()=>f.style.opacity=0,10000); } } }
  for(const k in lmEls)if(!used[k])lmEls[k].style.display='none'; }
function showThrust(){ toast('Thrust levers: '+sim.leverName(S.ctl.thr[0])); }
function realStick(){ return opt.mode==='study'||opt.realStick; }
function noseUpKey(){ return realStick()?'↓':'↑'; }
function controls(dt){
  const fine=keys.ShiftLeft||keys.ShiftRight?0.4:1;
  const axis=(neg,pos,cur,rate)=>{ const t=(keys[pos]?1:0)-(keys[neg]?1:0); if(t)return clamp(cur+t*rate*dt,-fine,fine); return Math.abs(cur)<0.05?0:cur-Math.sign(cur)*Math.min(Math.abs(cur),rate*1.6*dt); };
  S.ctl.sx=axis('ArrowLeft','ArrowRight',S.ctl.sx,2.2); S.ctl.sy=realStick()?axis('ArrowUp','ArrowDown',S.ctl.sy,2.0):axis('ArrowDown','ArrowUp',S.ctl.sy,2.0); S.ctl.rud=axis('KeyQ','KeyE',S.ctl.rud,1.6);
  if(opt.mode==='kids'){ S.ctl.sx=0; S.ctl.sy=0; S.ctl.rud=0; }
  S.ctl.brake=opt.mode==='kids'?(S.kid&&S.kid.brake?1:0):(keys.Space?1:Math.max(0,S.ctl.brake-dt*3));
  if(opt.mode==='kids'){ kidsTick(dt); kidCamTick(dt); }
  if((keys.KeyW||keys.KeyS)&&S._wsDown&&performance.now()-S._wsDown>=400){ const d=(keys.KeyW?1:-1)*0.35*dt; const ri=thrRef(); let v=S.ctl.thr[ri]+d; const prev=S.ctl.thr[ri]; for(const det of [0,0.6,0.8,1]){ if((prev<det-0.001&&v>=det)||(prev>det+0.001&&v<=det)){ v=det; S._detT=performance.now(); } } if(S._detT&&performance.now()-S._detT<220)v=prev; v=clamp(v,S.onGround?0:0,1); setThr(v); }
  if(S.ctl.pbrk&&S.onGround&&S.ctl.thr[0]>0.5){ if(opt.mode!=='study'){S.ctl.pbrk=false;toast('Parking brake released for you');} else if(performance.now()-(S._pbT||0)>4000){S._pbT=performance.now();toast('Parking brake is ON: press P to release');} }
  if(realStick()&&S.onGround&&!S.airborneOnce&&keys.ArrowUp&&S.d&&S.d.ias>60&&performance.now()-(S._upT||0)>3000){S._upT=performance.now();toast('↑ pushes the nose DOWN. Hold ↓ to pull up');}
  if(opt.mode==='casual'&&!S.onGround&&S.airborneOnce&&S.d&&!S._apAuto&&!sim.apEngaged()&&!TUT.on&&S.d.ra/FT>3000&&(S.fms.phase==='TAKEOFF'||S.fms.phase==='CLIMB')){ S._apAuto=true; casualAP(); tip('Autopilot on','The autopilot is now flying you to '+cityName(S.fms.to.icao)+'. Follow the arrow at the top and the map in the corner. Press A any time to take over.'); toast('Autopilot on: flying you to '+cityName(S.fms.to.icao)); }
  if(opt.mode!=='study'&&!S.onGround&&S.d&&!(opt.mode==='kids'&&S.kid&&S.kid.ph!=='approach')&&(!S.train||S.train.stage==='pre'||S.train.stage==='return')) casualManage();
  if(opt.mode!=='study'&&S.d) phaseTips();
  if(opt.mode==='casual'&&!S.onGround&&S.airborneOnce&&!sim.apEngaged()&&S.d&&S.d.ra/FT<3000&&S.d.ra/FT>3&&!keys.ArrowUp&&!keys.ArrowDown&&(S.fms.phase==='TAKEOFF'||S.fms.phase==='CLIMB')&&S.d.vs>-300){ const v2=S.fms.v2||145; const gt=clamp(3+(S.d.ias-(v2+10))*0.4,1.5,9)*Math.PI/180; S.law.gammaT+=clamp(gt-S.law.gammaT,-0.06*dt,0.06*dt); }
  if(opt.mode!=='study'&&!(TUT.on&&TUT.slow&&performance.now()-TUT.t0<12000)&&S.onGround&&!S.airborneOnce&&S.d&&S.fms.vr&&S.d.ias>S.fms.vr+3&&S.ctl.sy<0.2){ S.ctl.sy=0.55; if(!S._autoRot){S._autoRot=true;toast('Takeoff assist: rotating for you');} }
  if(S._revHeld&&S.onGround){ S.ctl.thr=[Math.max(-1,S.ctl.thr[0]-dt*1.2),Math.max(-1,S.ctl.thr[1]-dt*1.2)]; }
  // gamepad
  const pads=navigator.getGamepads?navigator.getGamepads():[]; const gp=pads&&[...pads].find(p=>p);
  if(gp){ const ax=gp.axes; const dz=v=>Math.abs(v)<0.08?0:v; if(dz(ax[0])||dz(ax[1])){S.ctl.sx=dz(ax[0]);S.ctl.sy=dz(ax[1]);} if(ax.length>2&&dz(ax[2]))S.ctl.rud=dz(ax[2]);
    const rt=gp.buttons[7]?gp.buttons[7].value:0, lt=gp.buttons[6]?gp.buttons[6].value:0; if(rt>0.05||lt>0.05){ const v=snap(clamp(S.ctl.thr[thrRef()]+(rt-lt)*0.5*dt,0,1)); setThr(v); }
    if(gp.buttons[0]&&gp.buttons[0].pressed){S.ctl.brake=1;} if(gp.buttons[3]&&gp.buttons[3].pressed&&!FS._gpY){FS.input.gear();} FS._gpY=gp.buttons[3]&&gp.buttons[3].pressed;
    if(gp.buttons[5]&&gp.buttons[5].pressed&&!FS._gpRB){FS.input.flaps(1);} FS._gpRB=gp.buttons[5]&&gp.buttons[5].pressed; if(gp.buttons[4]&&gp.buttons[4].pressed&&!FS._gpLB){FS.input.flaps(-1);} FS._gpLB=gp.buttons[4]&&gp.buttons[4].pressed; }
}
// mouse
let drag=null; const canvasEl=$('gl');
function pickAt(e){ if(view!=='cockpit'||state!=='flight')return null; mouse.set(e.clientX/window.innerWidth*2-1,-(e.clientY/window.innerHeight)*2+1); raycaster.setFromCamera(mouse,camera); return FS.cockpit.pick(raycaster); }
canvasEl.addEventListener('contextmenu',e=>e.preventDefault());
canvasEl.addEventListener('pointerdown',e=>{
  if(state!=='flight')return; canvasEl.setPointerCapture(e.pointerId);
  const h=pickAt(e);
  if(h&&h.def.drag){ drag={kind:'lever',def:h.def,y:e.clientY,moved:false,h}; return; }
  if(h&&h.def.click){ h.def.click(e.button,h.local); showTip(e,h); drag={kind:'none'}; return; }
  drag={kind:'look',x:e.clientX,y:e.clientY};
});
canvasEl.addEventListener('pointermove',e=>{
  if(drag&&drag.kind==='lever'){ const dy=e.clientY-drag.y; drag.y=e.clientY; if(Math.abs(dy)>0){drag.moved=true;drag.def.drag(dy);} showTip(e,drag.h); return; }
  if(drag&&drag.kind==='look'){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.x=e.clientX;drag.y=e.clientY; if(view==='cockpit'){head.yaw=clamp(head.yaw+dx*0.18*head.fov/60,-150,150);head.pitch=clamp(head.pitch-dy*0.18*head.fov/60,-70,75);} else { if(S.kidCam){ chase.yaw=S.kidCam.yaw0; chase.pitch=S.kidCam.pit0; chase.dist=S.kidCam.dist0; S.kidCam=null; } chase.yaw=chase.yaw-dx*0.3;chase.pitch=clamp(chase.pitch+dy*0.2,-10,80);} return; }
  const h=pickAt(e); if(h)showTip(e,h); else hideTip(); canvasEl.style.cursor=h?'pointer':(view==='cockpit'?'grab':'default');
});
canvasEl.addEventListener('pointerup',e=>{ if(drag&&drag.kind==='lever'&&!drag.moved&&drag.def.click)drag.def.click(e.button,drag.h.local); drag=null; });
canvasEl.addEventListener('wheel',e=>{
  if(state!=='flight')return; e.preventDefault(); const d=e.deltaY<0?1:-1; const h=pickAt(e);
  if(h&&h.def.wheel){ h.def.wheel(d*(e.shiftKey?10:1)); FS.audio.click(); showTip(e,h); return; }
  if(view==='cockpit')head.fov=clamp(head.fov-d*4,20,85); else { if(S.kidCam){ chase.yaw=S.kidCam.yaw0; chase.pitch=S.kidCam.pit0; chase.dist=S.kidCam.dist0; S.kidCam=null; } chase.dist=clamp(chase.dist*(d>0?0.9:1.1),20,400); }
},{passive:false});
function showTip(e,h){ const t=$('tip'); const v=h.def.value?h.def.value():''; t.innerHTML='<b>'+esc(ctlName(h.def.name||''))+'</b>'+(v?'<span>'+esc(v)+'</span>':'')+(h.def.hint?'<i>'+esc(h.def.hint)+'</i>':'')+(opt.mode!=='study'&&FS.learn.explain(h.def.name)?'<p class="learn">'+esc(FS.learn.explain(h.def.name))+'</p>':''); FS.learn.lastHover=h.def.name||''; t.style.display='block'; const tw=t.offsetWidth, th=t.offsetHeight; let x=e.clientX+16, y=e.clientY+16;
  if(x+tw>innerWidth-8)x=e.clientX-16-tw; if(y+th>innerHeight-8)y=e.clientY-16-th;
  // keep clear of the on-screen controls on the right
  const fp=$('flyPad'), r=fp&&fp.offsetParent?fp.getBoundingClientRect():null; if(r&&x<r.right&&x+tw>r.left-8&&y<r.bottom&&y+th>r.top)x=r.left-12-tw;
  t.style.left=Math.max(8,x)+'px'; t.style.top=Math.max(8,y)+'px'; }
function hideTip(){ $('tip').style.display='none'; }

/* ---------------- overlays ---------------- */
let toastT=0, toastDur=2600; function toast(m,ms){ const t=$('toast'); t.textContent=m; t.style.opacity=1; toastT=performance.now(); toastDur=ms||2600; } FS.toast=toast;
FS.ui={toast,toConfigTest(){ const bad=[]; if(S.flap<1.5||S.flap>4.5)bad.push('FLAPS NOT IN T.O CONFIG'); if(S.ctl.pbrk)bad.push('PARK BRK ON'); if(S.spoiler>0.1)bad.push('SPD BRK NOT RETRACTED'); if(!S.fms.v2)bad.push('T.O SPEEDS NOT INSERTED'); if(bad.length){FS.audio.crc();toast('CONFIG: '+bad[0]);} else {S.toConfigOK=true;toast('T.O CONFIG NORMAL');FS.audio.chime();} }};
function togglePause(){ if(state==='paused'){state='flight';$('bPause').classList.remove('on');toast('Resumed');lastStepT=performance.now();} else if(state==='flight'){state='paused';$('bPause').classList.add('on');toast('Paused. Esc to resume');} }
$('bView').onclick=()=>setView(nextView());
$('bFlow').onclick=()=>{$('flow').style.display=$('flow').style.display==='block'?'none':'block';};
$('bHelp').onclick=()=>{$('help').style.display='grid';};
$('bPause').onclick=togglePause;
{ const sl=$('rateSl'); sl.oninput=()=>{ setRate(Math.pow(2,+sl.value),true); }; sl.onchange=()=>{ sl.blur(); canvasEl&&canvasEl.focus&&canvasEl.focus(); };
  $('rateBox').addEventListener('wheel',e=>{ e.preventDefault(); const v=Math.max(0,Math.min(6,Math.log2(S.rateReq||1)+(e.deltaY<0?0.25:-0.25))); setRate(Math.pow(2,v),true); },{passive:false});
  addEventListener('keydown',e=>{ if(state!=='flight'||e.target.tagName==='INPUT')return; if(e.key===']'||e.key==='='){setRate((S.rateReq||1)*1.5,true);} else if(e.key==='['||e.key==='-'){setRate((S.rateReq||1)/1.5,true);} }); }
setInterval(()=>{if(state==='flight')rateUI();},500);
$('bSkip').onclick=()=>{$('bSkip').blur();skipToDescent();};
$('bMenu').onclick=toMenu;
function toMenu(){ state='menu'; S.paused=false; FS.train&&FS.train.panel(false); FS.atc&&FS.atc.stop(); document.body.classList.remove('kidsfly','kidfly2','kidland','inflight'); kidSay&&$('kidSay')&&($('kidSay').style.display='none'); TUT.on=false; TUT.render(); $('menu').style.display='grid'; $('hud').style.display='none'; $('report').style.display='none'; hideTip(); preview(); depShow(); }

function statusLine(){
  const d=S.d; if(!d)return; const a=d.att;
  $('status').innerHTML=`<b>${S.train?'TRAINING':opt.mode==='study'?'EXPERT':opt.mode==='kids'?'EXPLORE':'CASUAL'}</b> ${S.fms.from.icao}→${S.fms.to.icao} · IAS <b>${Math.round(d.ias)}</b> · ALT <b>${Math.round(S.alt/FT/10)*10}</b> · HDG <b>${String(Math.round(a.hdg)).padStart(3,'0')}</b> · VS <b>${Math.round(d.vs/10)*10}</b><br>${S.ap.athr||'–'} | ${S.ap.vert||'–'} | ${S.ap.lat||'–'} | ${sim.apEngaged()?'AP1':'AP off'}${S.timeAccel>1?' · ×'+S.timeAccel:''} · ${Math.round(d.togo||0)} NM to go`;
}
function warnbar(){ const out=[]; const g=S.warn.gpws; if(g)out.push(`<div>${g}</div>`); for(const w of S.warn.list.slice(0,3))out.push(`<div class="${w.lvl===3?'':'am'}">${esc(w.txt+(w.sub?' '+w.sub:''))}</div>`); if(S.d&&S.d.stalled&&opt.mode==='casual')out.push('<div>STALL</div>'); $('warnbar').innerHTML=view==='cockpit'?(g?`<div>${g}</div>`:''):out.join(''); }
// aircraft-specific names: Boeing has an MCP with APP, Airbus an FCU with APPR
const isBoe=()=>sim.AC.maker==='Boeing';
const BNAME={'APPR':'APP','AP 1':'A/P CMD','AP 2':'A/P CMD R','A/THR':'A/T ARM','Sidestick':'Control column','Altitude knob':'Altitude knob','MASTER':'MASTER'};
function ctlName(n){ return isBoe()&&BNAME[n]?BNAME[n]:n; }
function apPanel(){ return isBoe()?'MCP':sim.AC.id==='A220'?'FCP':'FCU'; }
// pulsing ring on the real cockpit button that the step tip asks for (tap the ring to press it)
let hlWant=null;
function hlMesh(name){ const C=FS.cockpit; if(!C)return null; for(const o of C.clickables){ const d=o.userData.ctl; if(d&&d.name===name)return o; } return null; }
const _hb=new THREE.Box3(), _hv=new THREE.Vector3();
function hlTick(){ const el=$('ctlHL'), ar=$('ctlHLa'); if(!el)return; let m=null;
  if(hlWant&&state==='flight'&&view==='cockpit')m=hlMesh(hlWant);
  if(!m){ el.style.display='none'; ar.style.display='none'; return; }
  _hb.setFromObject(m); _hb.getCenter(_hv); const c=_hv.clone().project(camera); const sz=_hb.getSize(new THREE.Vector3());
  const r=Math.max(26,Math.min(70,sz.length()/Math.max(0.05,camera.position.distanceTo(_hv))*innerHeight/(2*Math.tan(camera.fov*Math.PI/360))*0.8));
  const x=(c.x+1)/2*innerWidth, y=(1-c.y)/2*innerHeight, on=c.z<1&&x>20&&x<innerWidth-20&&y>60&&y<innerHeight-20;
  const lab=ctlName(hlWant);
  if(on){ el.style.display='block'; ar.style.display='none'; el.style.left=x+'px'; el.style.top=y+'px'; el.style.width=el.style.height=(2*r)+'px'; el.querySelector('span').textContent=lab; el._m=m; }
  else { el.style.display='none'; ar.style.display='block'; let dx=c.x, dy=c.y; if(c.z>1){dx=-dx;dy=-dy;} const k=0.86/Math.max(Math.abs(dx),Math.abs(dy),1e-3); const ex=(dx*k+1)/2*innerWidth, ey=(1-dy*k)/2*innerHeight;
    ar.style.left=Math.max(70,Math.min(innerWidth-70,ex))+'px'; ar.style.top=Math.max(90,Math.min(innerHeight-60,ey))+'px'; ar.querySelector('i').style.transform='rotate('+Math.atan2(-dy,dx)+'rad)'; ar.querySelector('span').textContent=lab+' (press 2)'; }
}
// key 2 looks at the autopilot panel; with a step tip showing, it centres on the button the tip names
function hlAim(){ const m=hlWant&&hlMesh(hlWant), A=W.aircraft; if(!m||!A)return; A.updateMatrixWorld(true); _hb.setFromObject(m); _hb.getCenter(_hv);
  const d=_hv.clone().sub(camera.position).applyQuaternion(A.quaternion.clone().invert()); head.yaw=Math.atan2(d.x,-d.z)/DEG; head.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))/DEG; }
function hlClick(){ const el=$('ctlHL'), m=el&&el._m, d=m&&m.userData.ctl; if(d&&d.click){ d.click(); FS.audio&&FS.audio.click&&FS.audio.click(); } }
function helper(){
  const el=$('helper'); hlWant=null; if(state!=='flight'){el.style.display='none';return;}
  const d=S.d,f=S.fms; const ra=d.ra/FT; let m='';
  const k=s=>`<kbd>${s}</kbd>`;
  if(opt.mode==='study'){ let b=''; if(S.onGround&&!S.airborneOnce){ if(!S.eng.every(g=>g.state==='run'))b=`Engines are off (cold and dark). Open the checklist with ${k('Tab')} and follow it, or pick Runway, ready in the menu`; else if(S.ctl.pbrk&&S.ctl.thr[0]>0.3)b=`Parking brake is ON: press ${k('P')}`; else if(S.ctl.thr[0]<0.3&&!S.ctl.pbrk)b=`Tap ${k('W')} twice for FLX/MCT thrust (three times for TOGA)`; else if(d.ias>(f.vr||140)-3&&S.ctl.sy<0.2)b=`Rotate: hold ${k('↓')}`; } el.innerHTML=b; el.style.display=b?'block':'none'; return; }
  if(S.crashed||S.stopped){el.style.display='none';return;}
  if(S.onGround&&!S.airborneOnce){ if(S.ctl.thr[0]<0.75)m=`Step 1: tap ${k('W')} twice to set takeoff thrust (FLX/MCT). The parking brake releases itself`; else if(d.ias<(f.vr||140)-5)m=`Step 2: accelerating, ${Math.round(d.ias)} kt. At ${f.vr} kt you'll rotate`; else m=`<b>Step 3: ROTATE NOW. Hold ${k(noseUpKey())} until the nose is about 15° up</b>`; }
  else if(!S.onGround&&f.phase==='TAKEOFF'){ m=S.ctl.gear&&d.vs>300?`Positive climb: gear up ${k('G')}`:!S.ctl.gear&&S.gearPos>0.02?`Gear coming up. Climb at about 15° nose up`:`Climb at about 15° nose up, follow the green flight director bars`; }
  else if(!S.onGround&&S.ap.lvrClb)m=`LVR CLB: pull thrust back to the CL detent with ${k('S')}`;
  else if(!S.onGround&&!sim.apEngaged()&&f.phase==='CLIMB'&&ra>1000)m=`Engage the autopilot ${k('A')}. Retract flaps ${k('V')} as speed passes F and S`;
  else if(f.phase==='CLIMB'&&S.ctl.flapLever>0&&d.ias>(d.V.S||200))m=`Flaps up ${k('V')}`;
  else if(f.phase==='CRUISE')m=`Cruising. ${k('T')} speeds up time. Descent starts automatically near T/D, or set a lower altitude on the ${apPanel()} (the autopilot panel under the windscreen) and click the altitude knob`;
  else if(f.phase==='DESCENT'){ hlWant='APPR'; m=`Descending. Arm the approach: click ${ctlName('APPR')} on the ${apPanel()}, the autopilot panel under the windscreen (it glows; press ${k('2')} to look at it)`; }
  else if(f.phase==='APPROACH'&&!S.onGround){ if(!S.fcu.appr){ hlWant='APPR'; m=`Click ${ctlName('APPR')} on the ${apPanel()} (autopilot panel under the windscreen, it glows; ${k('2')} looks at it) to capture the localiser and glideslope`; } else if(S.ctl.flapLever<sim.flapL(2)&&d.togo<14)m=`Flaps ${k('F')} as speed reduces (F speed shown on the tape)`; else if(!S.ctl.gear&&d.togo<8)m=`Gear down ${k('G')}`; else if(S.ctl.flapLever<sim.flapMax()&&d.togo<6)m=`Flaps ${sim.flapName(sim.flapMax())} ${k('F')}, arm spoilers ${k('J')}`; else if(ra<60&&ra>2)m=sim.apEngaged()?'Autoland: hands off, idle thrust follows "RETARD"':`Flare: ease back ${k('↓')}, thrust idle ${k('S')}`; else m=sim.apEngaged()?'Autopilot is flying the ILS. Watch the PFD':`Keep the diamonds centred, aim for the PAPI showing two red, two white`; }
  else if(S.onGround&&S.airborneOnce)m=`Reverse ${k('U')} and brakes ${k('Space')} until stopped`;
  el.innerHTML=m; el.style.display=m?'block':'none';
}
function flowPanel(){
  const el=$('flow'); if(el.style.display!=='block')return;
  const e=S.elec, eng=S.eng, f=S.fms;
  const items=[
    ['COCKPIT PREPARATION',[
      ['BAT 1 and BAT 2: ON (overhead ELEC)',e.bat1&&e.bat2],['EXT PWR: ON, or start the APU',e.ac],['ADIRS IR 1, 2, 3: NAV (overhead, aft left)',S.adirs.every(x=>x===1)],
      ['APU MASTER SW: ON, then START',S.apu.avail],['APU BLEED: ON',S.apu.bleed&&S.apu.avail],['Fuel pumps (6): ON',S.fuelPumps.every(x=>x)],
      ['MCDU INIT: type cruise FL, press LSK 6L',!!(f.crzFLEntered||opt.mode==='casual'||opt.start!=='cold')],['MCDU PERF: V1, VR, V2 (LSK 1-3L), FLEX (LSK 4R)',!!(f.v1&&f.vr&&f.v2)],
      ['Baro: QNH set, FD on',S.fcu.efis[0].fd],['SEAT BELTS: ON',S.signs.belts]]],
    ['ENGINE START',[
      ['BEACON: ON',S.lt.beacon],['ENG MODE: IGN/START',S.engMode==='IGN'||eng.every(g=>g.state==='run')],['ENG 2 MASTER: ON (wait for AVAIL)',eng[1].state==='run'],['ENG 1 MASTER: ON',eng[0].state==='run'],
      ['ENG MODE: NORM',S.engMode==='NORM'&&eng.every(g=>g.state==='run')],['APU BLEED: OFF',!S.apu.bleed&&eng.every(g=>g.state==='run')]]],
    ['BEFORE TAKEOFF',[
      ['Flaps: 1 (1+F)',S.flap>1.5&&S.flap<4.5],['Ground spoilers: ARM',S.ctl.sbArm],['AUTO BRK: MAX',S.ctl.abrk===3],['T.O CONFIG pushbutton: NORMAL',!!S.toConfigOK],
      ['STROBE ON, LAND lights ON, NOSE T.O',S.lt.strobe===2&&S.lt.land[0]&&S.lt.nose===2],['Parking brake: OFF',!S.ctl.pbrk],['Thrust: FLX/MCT, check FMA: MAN FLX, SRS, RWY',S.fms.phase!=='PREFLIGHT']]],
    ['AFTER TAKEOFF',[
      ['Positive climb: gear UP',S.gearPos<0.05&&S.airborneOnce],['At LVR CLB: thrust CL',S.airborneOnce&&Math.abs(S.ctl.thr[0]-0.6)<0.02],['AP 1: ON',S.fcu.ap1||S.fcu.ap2],['Flaps 0 above S speed',S.airborneOnce&&S.flap<0.05]]],
    ['APPROACH AND LANDING',[
      ['PERF APPR: QNH, VAPP checked',f.phase==='APPROACH'],['FCU: APPR, then AP 2 for CAT 3 DUAL',S.fcu.appr],['Flaps 1, 2 at green dot / S / F',S.ctl.flapLever>=sim.flapL(2)],['Gear DOWN, flaps 3, FULL',S.gearPos>0.98&&S.ctl.flapLever===sim.flapMax()],['Spoilers ARM, AUTO BRK LO/MED',S.ctl.sbArm&&S.ctl.abrk>0&&S.ctl.abrk<3],['LDG MEMO all green',S.gearPos>0.98&&S.flap>4.95&&S.ctl.sbArm]]]
  ];
  el.innerHTML='<h3>A320neo procedures</h3>'+items.map(([t,l])=>`<div class="ph">${t}</div><ol>${l.map(([s,ok])=>`<li class="${ok?'done':''}">${esc(s)}</li>`).join('')}</ol>`).join('')+'<p class="ph">Simplified from the normal procedures for a sim. ADIRS align in 90 s here (about 7 minutes in the real aircraft).</p>';
}
function landingReport(){
  if(opt.mode==='kids'){ kidStars(); return; }
  const L=S.landing; if(!L)return; const r=$('report'),c=$('reportCard'); const ar=S.fms.arrRwy;
  const vs=Math.round(-L.vs); let grade=vs<120?'Butter':vs<240?'Smooth':vs<400?'Firm':vs<600?'Hard':'Very hard';
  let cross='–',along='–'; if(L.rw){ cross=Math.abs(L.rw.cross).toFixed(1)+' m '+(L.rw.cross>0?'right':'left'); along=Math.round(L.rw.along-L.rw.end.disp)+' m'; }
  let score=100-Math.max(0,vs-100)/6-(L.rw?Math.abs(L.rw.cross)*2:40)-Math.abs((L.rw?L.rw.along-L.rw.end.disp:0)-400)/30-Math.abs(L.crab)*2-(S.tailstruck?25:0); score=Math.round(clamp(score,0,100));
  c.innerHTML=`<h2>Landed at ${esc(S.fms.to.icao)} ${esc(L.rw?L.rw.end.id:'')}</h2><div class="grade">${grade}</div>
  <table><tr><td>Touchdown rate</td><td>${vs} ft/min</td></tr><tr><td>G at touchdown</td><td>${L.g.toFixed(2)} g</td></tr><tr><td>Pitch · bank</td><td>${L.pitch.toFixed(1)}° · ${L.bank.toFixed(1)}°</td></tr><tr><td>Crab angle</td><td>${L.crab.toFixed(1)}°</td></tr><tr><td>Centreline offset</td><td>${cross}</td></tr><tr><td>Past threshold</td><td>${along}</td></tr><tr><td>Speed at touchdown</td><td>${Math.round(L.ias)} kt</td></tr><tr><td>Fuel remaining</td><td>${Math.round(S.fuel)} kg</td></tr>${S.tailstruck?'<tr><td>Tail strike</td><td style="color:var(--a)">Yes</td></tr>':''}<tr><td>Score</td><td>${score} / 100</td></tr></table>
  <div class="btns"><button id="rStay">Keep looking</button><button id="rAgain">Fly again</button><button class="pri" id="rMenu">New flight</button></div>`;
  r.style.display='grid'; $('rStay').onclick=()=>r.style.display='none'; $('rAgain').onclick=()=>{r.style.display='none';startFlight();}; $('rMenu').onclick=toMenu;
}
function crashReport(){ const r=$('report'),c=$('reportCard'); c.innerHTML=`<h2 style="color:var(--r)">Crashed</h2><p>${esc(S.crashed.why)}.</p><p style="color:var(--dim)">${opt.mode==='study'?'Study level uses tight limits: touchdown under about 900 ft/min, bank under 9°, on the runway.':'Casual limits are forgiving but not unlimited.'}</p><div class="btns"><button id="rAgain">Try again</button><button class="pri" id="rMenu">New flight</button></div>`; r.style.display='grid'; $('rAgain').onclick=()=>{r.style.display='none';startFlight();}; $('rMenu').onclick=toMenu; }

/* ---------------- events ---------------- */
let lastCrc=0;
function events(){
  const ev=S.events.splice(0); for(const e of ev){
    if(e.startsWith('call')){ const n=+e.slice(4); FS.audio.say({2500:'twenty five hundred',1000:'one thousand',500:'five hundred',400:'four hundred',300:'three hundred',200:'two hundred',100:'one hundred',50:'fifty',40:'forty',30:'thirty',20:'twenty',10:'ten'}[n]); }
    else if(e==='retard')FS.audio.say('retard'); else if(e==='apdisc')FS.audio.cavalry(); else if(e==='athrdisc')FS.audio.tone([1500],0.3,0.1);
    else if(e==='touchdown'){ setTimeout(()=>{},0); } else if(e==='stopped'){ if(!S.train||S.train.stage==='return')setTimeout(landingReport,1200); }
    else if(e==='tr_engfail'){ FS.audio.tone([70,55],0.5,0.35,'sawtooth'); FS.audio.sc(); } else if(e==='tr_fire'){ if(!isBoe())FS.audio.crc(); } else if(e==='tr_fireout')toast('Fire out',3000);
    else if(e==='tr_done'){ setTimeout(()=>{ if(state==='flight'&&S.train&&S.train.stage==='done'){ S.paused=true; FS.train.debrief(); } },S.crashed?0:1800); } else if(e==='crash'){ FS.audio.tone([90,70,50],0.8,0.4,'sawtooth'); setTimeout(crashReport,700); }
    else if(e==='tailstrike')toast('Tail strike!'); else if(e==='loccap')toast('LOC captured'); else if(e==='gscap')toast('Glideslope captured'); else if(e==='afloor')toast('ALPHA FLOOR: TOGA thrust');
    FS.atc&&FS.atc.event(e);
    if(e.startsWith('engstart'))toast('Engine '+(+e.slice(-1)+1)+' AVAIL'); else if(e==='goaround')toast('Go-around');
  }
  const now=performance.now(); const silenced=AU.silencedAt&&now-AU.silencedAt<6000;
  const crcNeeded=S.warn.list.some(w=>w.aural==='crc')&&!S.warn.silenced; if(crcNeeded&&now-lastCrc>700&&!silenced){FS.audio.crc();lastCrc=now;}
  const bell=S.warn.list.some(w=>w.aural==='bell')&&!S.warn.silenced; if(bell&&now-(S._bellT||0)>950&&!silenced){FS.audio.bell();S._bellT=now;}
  if(!S.warn.list.some(w=>w.lvl===3))S.warn.silenced=false; if(!S.warn.list.some(w=>w.lvl===2))S.warn.silencedC=false;
  if(S.warn.gpws&&now-(S._gpwsT||0)>2500){FS.audio.say(S.warn.gpws.toLowerCase());S._gpwsT=now;}
  if(S.d&&S.d.stalled&&now-(S._stallT||0)>1500&&!S.onGround){FS.audio.say('stall');S._stallT=now;}
}

/* ---------------- loop ---------------- */
let lastStepT=performance.now(), lastFrame=performance.now(), miniT=0, acc=0;
function frame(now){
  requestAnimationFrame(frame);
  const dtR=Math.min(0.1,(now-lastFrame)/1000); lastFrame=now;
  ffTick();
  if(FS.gauges)FS.gauges.tick(S,(state==='flight'||state==='paused')&&view!=='cockpit'&&view!=='hud'&&!(TUT.on&&TUT.hideDials),opt.mode);
  if(FS.nav)FS.nav.tick(opt,S,state); if(TUT.hl3d)TUT.spot3d(); flyPadUI();
  if(state==='flight'){
    controls(dtR);
    if((!sim.apEngaged()||S.onGround)&&(S.rateReq||1)>1){S.rateReq=1;S.timeAccel=1;toast('Sim speed ×1');rateUI();} { const e=niceRate(Math.min(S.rateReq||1,maxRate())); if(e!==S.timeAccel){ S.timeAccel=e; rateUI(); } }
    const h=1/120; acc+=dtR*S.timeAccel*(TUT.on&&TUT.slow&&performance.now()-TUT.t0<12000?TUT.slow:1); let n=0; while(acc>=h&&n<480){ sim.step(h); acc-=h; n++; } if(n>=480)acc=0;
    if(opt.mode==='kids')exploreGuard(dtR);
    events();
  }
  if(FS.atc&&(state==='flight'||state==='paused'))FS.atc.tick(now,state);
  if(state==='flight'&&FS.lwx&&!S.paused)FS.lwx.tick(dtR*(S.timeAccel||1));
  if(state==='flight')W.timeTick(dtR*(S.timeAccel||1)); todClock(now);
  if(state!=='menu'||true){ W.update(camera,dtR,state==='menu'?'chase':view,state!=='menu'); if(state!=='menu')landmarkLabels(); }
  updateCamera(dtR);
  if(state!=='menu'&&view==='cockpit')FS.cockpit.update(now);
  if(state!=='menu'&&view!=='cockpit'&&now-miniT>60){ miniT=now; const P=$('mPFD').getContext('2d'),N=$('mND').getContext('2d'),E=$('mEWD').getContext('2d'); P.save();P.scale(400/512,400/512);D.pfd(P,512,512,S,0);P.restore(); N.save();N.scale(400/512,400/512);D.nd(N,512,512,S,0);N.restore(); E.save();E.scale(400/512,400/512);D.ewd(E,512,512,S);E.restore(); }
  if(state!=='menu'){ FS.train&&FS.train.ui(now); statusLine(); warnbar(); helper(); if(now-(FS._flowT||0)>500){FS._flowT=now;flowPanel();} }
  if(toastT&&now-toastT>toastDur){$('toast').style.opacity=0;toastT=0;}
  FS.audio.update(dtR);
  W.render(camera); hudDraw(); hlTick();
}


/* ---------------- tutorial ---------------- */
const TUT={on:false,lesson:0,step:0,t0:0};
const agl=()=>(S.alt-(S.d?S.d.gElev:0))/FT, hov=k=>(FS.learn.lastHover||'').startsWith(k);
const NU=()=>realStick()?'▼ (or the ↓ key)':'▲ (or the ↑ key)';
const LESSONS=[
 {title:'Your first flight',start:'runway',view:'chase',steps:[
  {t:'Tap POWER ▲ twice to give the engines takeoff power.',why:'Airliners take off at about 85 to 100% engine power. Each tap moves the thrust levers one notch: climb, then takeoff.',hl:'#fpPwrUp',ok:()=>S.ctl.thr[0]>=0.79},
  {t:()=>'Speeding up: '+Math.round(S.d.ias)+' knots. Get ready…',why:'At about 140 knots (260 km/h) the wings make enough lift to fly. Pilots call this speed VR, for rotate.',ok:()=>S.d.ias>=(S.fms.vr||140)-4},
  {t:()=>'Pull up! Hold '+NU()+' until the wheels leave the runway.',why:'Lifting the nose about 15 degrees makes the wings lift the plane off the ground.',hl:'#fpUp',slow:0.3,ok:()=>!S.onGround&&S.airborneOnce},
  {t:'You are flying! Press GEAR to fold the wheels away.',why:'Tucking the wheels in makes the plane smoother, so it climbs faster and uses less fuel.',hl:'#fpGear',ok:()=>S.ctl.gear===0},
  {t:'Press FLAPS − to tuck the wing flaps in.',why:'Flaps make the wing bigger for slow flight. Once you are fast enough, they come back in.',hl:'#fpFlapUp',ok:()=>S.ctl.flapLever===0||agl()>2500},
  {t:'Press AUTOPILOT. It will fly you towards your destination.',why:'Pilots fly by hand for takeoff and landing, and let the autopilot fly most of the trip.',hl:'#fpAP',ok:()=>sim.apEngaged()},
  {t:'The yellow arrow and the map show where you are going.',why:'The arrow points at the next point on your route. The map in the corner shows your plane, the route and the airport.',hl:'#navGuide,#miniMap',btn:'Skip to landing ⏭',ok:()=>false},
  {t:'You are near the airport. Press GEAR to put the wheels down.',hl:'#fpGear',on:()=>{ if(S.ctl.gear===1){ S.ctl.gear=0; S.gearPos=0; } },ok:()=>S.ctl.gear===1},
  {t:'Press FLAPS + until the gauge shows full landing flaps.',why:'Full flaps let the plane fly slowly and safely for landing.',hl:'#fpFlapDn,#flapGauge',ok:()=>S.ctl.flapLever===sim.flapMax()},
  {t:'The autopilot will land for you. Watch the runway!',why:'Big airports have radio beams (ILS) that guide planes right down to the runway, even in fog.',ok:()=>S.onGround&&S.airborneOnce},
  {t:'Touchdown! Hold BRAKES until the plane stops.',hl:'#fpBrk',ok:()=>S.d.gs<4},
 ]},
 {title:'Cockpit tour',start:'runway',view:'cockpit',steps:[
  {t:'Hold the right mouse button and drag to look around.',ok:()=>S._looked||Math.abs(head.yaw-TUT.y0)>15||Math.abs(head.pitch-TUT.p0)>10},
  {t:'Point your mouse at the circled screen: the Primary Flight Display.',why:'It shows speed on the left, height on the right and the horizon in the middle.',hl3d:'PFD',ok:()=>hov('PFD')},
  {t:'Now point at the moving map, the Navigation Display.',hl3d:'ND',ok:()=>hov('ND')},
  {t:'Find the thrust levers. They control engine power.',hl3d:'Thrust lever',ok:()=>hov('Thrust lever')},
  {t:'Find the flap lever.',hl3d:'Flap lever',ok:()=>hov('Flap lever')},
  {t:'Find the landing gear lever.',hl3d:'Landing gear lever',ok:()=>hov('Landing gear lever')},
  {t:'Last one: the AP 1 autopilot button.',hl3d:'AP 1',ok:()=>hov('AP 1')},
 ]},
 {title:'Turning',start:'cont',view:'chase',steps:[
  {t:'Hold ◀ (or the ← key) to bank left, then let go.',why:'Planes turn by tilting their wings. The Airbus keeps the tilt when you let go.',hl:'#fpLeft',on:()=>{ if(sim.apEngaged())sim.apDisconnect(); },ok:()=>S.d.att.bank<-15},
  {t:()=>'Keep turning. Near heading '+String(TUT.hdgT).padStart(3,'0')+', tap ▶ to level the wings.',hl:'#fpRight',on:()=>{TUT.hdgT=Math.round(((S.d.att.hdg-80)%360+360)%360/10)*10;},ok:()=>{const dh=Math.abs(((S.d.att.hdg-TUT.hdgT)%360+540)%360-180);return dh<25&&Math.abs(S.d.att.bank)<8;}},
  {t:()=>'Now climb: hold '+NU()+' gently until you pass '+TUT.altT.toLocaleString()+' ft.',hl:'#fpUp',on:()=>{TUT.altT=Math.round((S.alt/FT+1500)/500)*500;},ok:()=>S.alt/FT>TUT.altT},
 ]},
 {title:'Autopilot and speed',start:'cont',view:'chase',steps:[
  {t:'Press AUTOPILOT to switch it on.',hl:'#fpAP',ok:()=>sim.apEngaged()},
  {t:'Drag the speed slider at the top right to make time go faster.',why:'Real flights take hours. The game limits the speed-up near the ground.',hl:'#rateBox',ok:()=>(S.rateReq||1)>=4},
  {t:'That is how pilots fly most trips. When you are cruising, use "Skip to descent" to jump ahead.',ok:()=>performance.now()-TUT.t0>8000},
 ]},
];
TUT.startLesson=function(i){ TUT.on=true; TUT.lesson=i; TUT.step=0; const L=LESSONS[i]; if(L.start==='cont'&&state==='flight'){ TUT.begin(); return; }
  opt.mode='casual'; simpleUI(); startFlight(L.start==='cont'?'tod':L.start); };
TUT.begin=function(){ if(TUT.keep){ TUT.step=TUT.keep; TUT.keep=0; } else TUT.step=0; const L=LESSONS[TUT.lesson]; if(L.view)setView(L.view); TUT.enter(); TUT.render(); };
TUT.enter=function(){ const st=LESSONS[TUT.lesson].steps[TUT.step]; TUT.spot(st); TUT.t0=performance.now(); TUT.y0=head.yaw; TUT.p0=head.pitch; S._looked=0; if(st&&st.on)st.on(); if(st&&st.view&&view!==st.view)setView(st.view); };
TUT.render=function(){ const el=$('tut'); document.body.classList.toggle('tut',TUT.on); if(!TUT.on){el.style.display='none';return;} const L=LESSONS[TUT.lesson]; const st=L.steps[TUT.step]; el.style.display='block';
  if(!st){ const last=TUT.lesson>=LESSONS.length-1; el.innerHTML=`<div class="tt">${esc(L.title)}</div><div class="tx">${TUT.lesson===0?'You flew your first flight! Try a real route now, or take an extra lesson: the cockpit tour, turning, or the autopilot.':last?'You have finished all the lessons. You are ready to fly any route in Casual mode.':'Lesson complete. Well done!'}</div><div class="bt"><button id="tutX">${last?'Keep flying':'Stop here'}</button>${last?'<button class="pri" id="tutM">Back to menu</button>':'<button class="pri" id="tutN">Next lesson</button>'}</div>`;
    TUT.spot(null); $('tutX').onclick=()=>{TUT.on=false;TUT.render();canvasEl.focus();}; if($('tutN'))$('tutN').onclick=()=>{TUT.startLesson(TUT.lesson+1);canvasEl.focus();}; if($('tutM'))$('tutM').onclick=()=>{TUT.on=false;TUT.render();toMenu();}; try{localStorage.setItem('fd-tut','seen');}catch(e){} return; }
  const tx=typeof st.t==='function'?st.t():st.t; el.innerHTML=`<div class="tt">${esc(L.title)} · step ${TUT.step+1} of ${L.steps.length}</div><div class="bar"><i style="width:${TUT.step/L.steps.length*100}%"></i></div><div class="tx">${esc(tx)}</div>${st.why?`<details class="why"><summary>What's this?</summary>${esc(st.why)}</details>`:''}<div class="bt"><button id="tutQ">Exit</button><button id="tutS">Skip step</button>${st.btn?`<button class="pri" id="tutB">${esc(st.btn)}</button>`:''}</div>`;
  $('tutQ').onclick=()=>{TUT.on=false;TUT.spot(null);TUT.render();canvasEl.focus();}; $('tutS').onclick=()=>{TUT.next();canvasEl.focus();}; if($('tutB'))$('tutB').onclick=()=>{ TUT.keep=TUT.step+1; startFlight('final'); }; };
TUT.spot=function(st){ document.querySelectorAll('.spot').forEach(e=>e.classList.remove('spot')); TUT.hl3d=st&&st.hl3d||null; if(st&&st.hl)document.querySelectorAll(st.hl).forEach(e=>e.classList.add('spot')); document.body.classList.toggle('tutdim',!!(st&&(st.hl||st.hl3d))); TUT.slow=st&&st.slow||0; if(!TUT.hl3d)$('spotRing').style.display='none'; };
TUT.spot3d=function(){ const r=$('spotRing'); if(!TUT.on||!TUT.hl3d||view!=='cockpit'){ r.style.display='none'; return; } const n=TUT.hl3d; let m=FS.cockpit.clickables.find(o=>o.userData.ctl&&(o.userData.ctl.name||'').startsWith(n)); if(!m&&FS.cockpit.screens)m=FS.cockpit.screens[n]; if(!m){ r.style.display='none'; return; } const v=new THREE.Vector3(); m.getWorldPosition(v); v.project(camera); if(v.z>1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.1){ r.style.display='block'; r.classList.add('off'); const a=Math.atan2(-v.y*(v.z>1?-1:1),v.x*(v.z>1?-1:1)); r.style.left=(innerWidth/2+Math.cos(a)*Math.min(innerWidth,innerHeight)*0.38)+'px'; r.style.top=(innerHeight/2+Math.sin(a)*Math.min(innerWidth,innerHeight)*0.38)+'px'; r.textContent='➜'; r.style.transform='translate(-50%,-50%) rotate('+a+'rad)'; return; } r.classList.remove('off'); r.textContent=''; r.style.transform='translate(-50%,-50%)'; r.style.display='block'; r.style.left=((v.x+1)/2*innerWidth)+'px'; r.style.top=((1-v.y)/2*innerHeight)+'px'; };
TUT.next=function(){ TUT.spot(null); TUT.step++; FS.audio.click&&FS.audio.click(); TUT.enter(); TUT.render(); };
TUT.tick=function(){ if(!TUT.on||state!=='flight')return; const st=LESSONS[TUT.lesson].steps[TUT.step]; if(!st)return; try{ if(st.ok())TUT.next(); else if(typeof st.t==='function'&&performance.now()-(TUT.rt||0)>1000){TUT.rt=performance.now(); const x=document.querySelector('#tut .tx'); if(x)x.textContent=st.t();} }catch(e){} };
setInterval(TUT.tick,250);
function welcomeTutorial(){ let seen=null; try{seen=localStorage.getItem('fd-tut');}catch(e){} if(seen)return; const r=$('report'),c=$('reportCard');
  c.innerHTML=`<h2>New to flying?</h2><p>Fly your first flight in about 3 minutes. The game shows you exactly which button to press, one step at a time.</p><div class="btns"><button id="wtNo">I'll explore myself</button><button class="pri" id="wtGo">Fly my first flight</button></div>`; r.style.display='grid';
  $('wtNo').onclick=()=>{r.style.display='none'; try{localStorage.setItem('fd-tut','seen');}catch(e){}}; $('wtGo').onclick=()=>{r.style.display='none'; TUT.startLesson(0);}; }


/* ---------------- casual on-screen controls and simple cockpit ---------------- */
function keyTap(code){ window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code})); setTimeout(()=>window.dispatchEvent(new KeyboardEvent('keyup',{code,key:code})),60); }
function flyPadBind(){ const tap=(id,code)=>{ const b=$(id); b.addEventListener('pointerdown',e=>{ e.preventDefault(); keyTap(code); b.classList.add('on'); setTimeout(()=>b.classList.remove('on'),150); }); };
  tap('fpPwrUp','KeyW'); tap('fpPwrDn','KeyS'); tap('fpGear','KeyG'); tap('fpFlapDn','KeyF'); tap('fpFlapUp','KeyV'); tap('fpAP','KeyA');
  const hold=(id,code)=>{ const b=$(id); const on=e=>{ e.preventDefault(); keys[code]=true; b.classList.add('on'); }; const off=()=>{ keys[code]=false; b.classList.remove('on'); }; b.addEventListener('pointerdown',on); b.addEventListener('pointerup',off); b.addEventListener('pointerleave',off); b.addEventListener('pointercancel',off); };
  hold('fpBrk','Space'); hold('fpLeft','ArrowLeft'); hold('fpRight','ArrowRight'); hold('fpUp',realStick()?'ArrowDown':'ArrowUp'); hold('fpDown',realStick()?'ArrowUp':'ArrowDown');
  $('bSimple').onclick=()=>{ opt.fullCockpit=!opt.fullCockpit; cockpitSimplify(); try{localStorage.setItem('fd-opt',JSON.stringify(opt));}catch(e){} }; }
let fpT=0; function flyPadUI(){ const show=state==='flight'&&opt.mode==='casual'; document.body.classList.toggle('flypad',show); if(!show||performance.now()-fpT<250)return; fpT=performance.now();
  const fl=sim.flapName(S.ctl.flapLever,1); $('flapGauge').textContent='Flaps '+fl; $('gearGauge').textContent='Wheels '+(S.gearPos>0.98?'down':S.gearPos<0.02?'up':'moving'); $('fpAP').classList.toggle('lit',sim.apEngaged()); const t=S.ctl.thr[thrRef()]; $('pwrGauge').textContent='Power '+(t>0.98?'TOGA':t>0.78?'TAKEOFF':t>0.55?'CLIMB':t<=0.01?'IDLE':Math.round(t*100)+'%'); }
const ESSENTIAL=['AP 1','A/THR','APPR','Altitude knob','Heading knob','Speed knob','V/S knob','Autobrake','Flap lever','Landing gear lever','Parking brake','Speed brake lever','Thrust lever','Sidestick','MASTER'];
function cockpitSimplify(){ const on=opt.mode==='casual'&&!opt.fullCockpit; const b=$('bSimple'); if(b){ b.style.display=opt.mode==='casual'?'':'none'; b.textContent=on?'Show all switches':'Simple cockpit'; }
  for(const m of (FS.cockpit&&FS.cockpit.clickables)||[]){ const def=m.userData.ctl||(m.userData.ctlParent&&m.userData.ctlParent.userData.ctl); if(!def||!m.material||Array.isArray(m.material))continue; const name=def.name||''; const ess=ESSENTIAL.some(k=>name.startsWith(k)); if(ess)continue;
    if(!m.userData.matOrig){ m.userData.matOrig=m.material; const d=m.material.clone(); if(d.color)d.color.multiplyScalar(0.3); if(d.emissive)d.emissive.multiplyScalar(0.15); m.userData.matDim=d; }
    m.material=on?m.userData.matDim:m.userData.matOrig; } }

/* ---------------- kids mode ---------------- */
const KAPT=()=>AIRPORTS.filter(a=>sim.APT[a.icao]);
// OurAirports sometimes gives the suburb or town an airport is in (Ferno for Milan Malpensa, Zaventem for Brussels).
// Show the city people know; a bracket keeps a city's second airport apart in the airport lists.
const CITY_FIX={WMKK:'Kuala Lumpur',VMMC:'Macau',RCTP:'Taipei',RKPC:'Jeju',LTFJ:'Istanbul (Sabiha Gökçen)',LIMC:'Milan (Malpensa)',LGAV:'Athens',EGPH:'Edinburgh',
  EBBR:'Brussels',EDDF:'Frankfurt',KIAD:'Washington (Dulles)',MPTO:'Panama City',SBGL:'Rio de Janeiro',SKBO:'Bogotá'};
for(const a of AIRPORTS)if(CITY_FIX[a.icao])a.city=CITY_FIX[a.icao];
FS.AIRPORTS=AIRPORTS; FS.cityName=ic=>cityName(ic);
function cityName(ic){ const a=AIRPORTS.find(x=>x.icao===ic); if(!a)return ic; return (a.city||a.name).replace(/\s*\(.*\)/,'').split(',')[0]; }
// Explore a city: why each city is worth a low flight. Keyed by the city name the game shows (cityName).
const CITY_BLURB={
'Sydney':'Fly the harbour: the Opera House sails and the Harbour Bridge arch from just above the water, then the CBD towers, Bondi\'s surf beaches and the sandstone cliffs of the Heads.',
'Melbourne':'A tight grid of towers on the Yarra, the MCG and the sports precinct beside the river, then out over Port Phillip Bay and the bayside beaches.',
'Brisbane':'The Brisbane River snakes right through the city, past the CBD, South Bank and the Story Bridge, with Moreton Bay and its islands out east.',
'Perth':'The Swan River opens out beside the CBD, Kings Park sits on the hill above it, and the Indian Ocean beaches run all the way down to Fremantle.',
'Adelaide':'A city planned inside a ring of parklands, between the Adelaide Hills and the long white beaches of Gulf St Vincent at Glenelg.',
'Gold Coast':'A ribbon of high-rises right on the surf, from Surfers Paradise down to Coolangatta, with canals behind and the hinterland ranges inland.',
'Canberra':'A capital drawn on paper first: Lake Burley Griffin, Parliament House on its hill and the long land axis to the War Memorial.',
'Auckland':'The City of Sails sits on an isthmus between two harbours, scattered with volcanic cones, with the Sky Tower and the Hauraki Gulf islands.',
'Christchurch':'The Garden City on the Canterbury Plains, with the Port Hills, the Banks Peninsula volcanoes and the Southern Alps on the horizon.',
'Singapore':'An island city-state packed with skyline: Marina Bay Sands, Gardens by the Bay\'s Supertrees, and hundreds of ships waiting in the Strait.',
'Kuala Lumpur':'The Petronas Twin Towers and KL Tower rise above a green, hilly city, with the jungle-covered Titiwangsa range behind.',
'Bangkok':'The Chao Phraya River winds past the Grand Palace and Wat Arun, through one of Asia\'s biggest and busiest skylines.',
'Jakarta':'A vast coastal megacity on the Java Sea, with the National Monument at its heart and the Thousand Islands offshore.',
'Manila':'Manila Bay\'s famous sunsets, the old walled city of Intramuros, and the towers of Makati and BGC rising behind.',
'Ho Chi Minh City':'The Saigon River loops around a fast-growing skyline, led by the Landmark 81 tower, with the Mekong Delta to the south.',
'Hanoi':'A city of lakes, French boulevards and the old quarter, set beside the wide Red River.',
'Hong Kong':'One of the most dramatic skylines on Earth: towers packed between Victoria Harbour and steep green peaks, ferries crossing below and islands all around. Fly low past Two IFC and the Peak.',
'Macau':'The Cotai Strip\'s casino resorts, the old Portuguese centre around the Ruins of St Paul\'s, and long bridges across the Pearl River Delta.',
'Taipei':'A basin ringed by mountains with Taipei 101 rising alone above the city, and Yangmingshan\'s volcanic peaks to the north.',
'Seoul':'The Han River cuts the city in two under dozens of bridges, between granite mountains and the Lotte World Tower.',
'Jeju':'A volcanic island with Hallasan in the middle, black lava coastline and Seongsan Ilchulbong, the sunrise crater, on the east tip.',
'Jeju City':'A volcanic island with Hallasan in the middle, black lava coastline and Seongsan Ilchulbong, the sunrise crater, on the east tip.',
'Tokyo':'The world\'s biggest city: Tokyo Tower, the Skytree, Rainbow Bridge over the bay, and on a clear day Mount Fuji in the west.',
'Narita':'Start over the rice fields and lakes of Chiba, then head west to Tokyo Bay and the endless spread of the capital.',
'Osaka':'Japan\'s kitchen and its second city, with Osaka Castle, the Umeda towers and Kansai Airport built on its own island in the bay.',
'Sapporo':'A grid city at the foot of the mountains, home of the snow festival, with Ishikari Bay and the Hokkaido ranges nearby.',
'Fukuoka':'A compact seaside city on Hakata Bay, with Fukuoka Tower on the waterfront and islands scattered offshore.',
'Beijing':'The Forbidden City at the centre of a grid of ring roads, the CCTV tower, the Olympic Bird\'s Nest, and the Great Wall in the hills to the north.',
'Shanghai':'Two skylines facing each other across the Huangpu: the old Bund and the towers of Pudong, led by the Shanghai Tower.',
'Guangzhou':'The Canton Tower stands over the Pearl River, at the heart of one of China\'s oldest trading cities.',
'Shenzhen':'A fishing town turned megacity in forty years, with the Ping An Finance Centre and Hong Kong just across the bay.',
'Chengdu':'Capital of Sichuan and home of the giant panda, spread across a fertile plain under the mountains of western China.',
'Kunming':'The City of Eternal Spring, beside Dian Lake and the Western Hills, on the high Yunnan plateau.',
'Hangzhou':'West Lake, with its causeways, pagodas and green hills, beside a modern city on the Qiantang River.',
'Xi\'an':'The ancient capital at the start of the Silk Road, with complete city walls, the Bell Tower and the Big Wild Goose Pagoda.',
'New Delhi':'India Gate, the grand avenues of Lutyens\' Delhi, the Red Fort and Humayun\'s Tomb, across a huge capital.',
'Mumbai':'A peninsula city on the Arabian Sea: Marine Drive, the Gateway of India, the Bandra-Worli Sea Link and a rising skyline.',
'Bengaluru':'India\'s tech capital, a garden city of parks and lakes high on the Deccan Plateau.',
'Chennai':'A long Bay of Bengal coastline with Marina Beach, old temples and the historic Fort St George.',
'Colombo':'Sri Lanka\'s port capital, with the Lotus Tower, Galle Face Green and the Indian Ocean coast.',
'Karachi':'Pakistan\'s biggest city, a huge port spread along the Arabian Sea beside Clifton Beach.',
'Dubai':'The Burj Khalifa, the tallest building in the world, the Palm Jumeirah, the Burj Al Arab and a desert skyline on the Gulf.',
'Abu Dhabi':'The white domes of the Sheikh Zayed Grand Mosque, the Louvre Abu Dhabi and an island capital on the Gulf.',
'Doha':'A curving corniche of towers on a turquoise bay, with the Museum of Islamic Art on its own island.',
'Riyadh':'Kingdom Centre and Al Faisaliah rise out of the desert in Saudi Arabia\'s fast-growing capital.',
'Jeddah':'The gateway to Mecca on the Red Sea, with its old coral-stone town and the King Fahd Fountain.',
'Kuwait City':'The Kuwait Towers and a skyline along the bay, at the head of the Gulf.',
'Manama':'Bahrain\'s island capital, with the twin sails of the World Trade Center joined by wind turbines.',
'Tel Aviv':'A Mediterranean beachfront of white Bauhaus buildings, with old Jaffa\'s port to the south.',
'Istanbul':'Two continents split by the Bosphorus: the Hagia Sophia, the Blue Mosque, Topkapı Palace and the bridges between Europe and Asia.',
'Istanbul (Sabiha Gökçen)':'Start on the Asian side and cross the Bosphorus to the Hagia Sophia, the Blue Mosque and the old city.',
'Cairo':'The Nile running through the largest city in Africa, and on the western edge, the Pyramids of Giza.',
'Addis Ababa':'One of the highest capitals in the world, ringed by the Entoto mountains in the Ethiopian highlands.',
'Nairobi':'A city right next to a national park: towers on one side, giraffes and zebras on the plains on the other.',
'Johannesburg':'The City of Gold, with its mine dumps, the Hillbrow Tower and the Sandton skyline.',
'Cape Town':'Table Mountain behind the city, Lion\'s Head, Robben Island in the bay and the Cape Peninsula running south.',
'Casablanca':'The Hassan II Mosque, whose minaret stands on the Atlantic, in front of Morocco\'s biggest city.',
'Lagos':'Africa\'s biggest city, built across lagoons and islands on the Gulf of Guinea.',
'Madrid':'The Royal Palace, the Gran Vía, Retiro Park and the four towers on the northern skyline.',
'Barcelona':'Gaudí\'s Sagrada Família, the grid of the Eixample, Montjuïc and a beach city on the Mediterranean.',
'Lisbon':'Seven hills on the Tagus, the 25 de Abril Bridge, Belém Tower and the Atlantic coast just west.',
'Paris':'The Eiffel Tower, the Seine, Notre-Dame, the Arc de Triomphe and the towers of La Défense.',
'Nice':'The Promenade des Anglais curving around the Baie des Anges, with the Alps coming down to the Riviera.',
'London':'The Thames past Tower Bridge, the Shard, St Paul\'s, Parliament and the London Eye.',
'Manchester':'A red-brick industrial city reborn, with its canals, MediaCity and Old Trafford.',
'Edinburgh':'A castle on a volcanic rock, the Royal Mile, Arthur\'s Seat and the Forth bridges.',
'Dublin':'The Liffey through Georgian Dublin, the docklands, and Dublin Bay out to Howth Head.',
'Amsterdam':'Rings of canals, gabled houses and the flat polder landscape of Holland all around.',
'Brussels':'The Atomium, the Grand-Place and the EU quarter in the heart of Belgium.',
'Frankfurt':'Germany\'s only real skyline, the towers of Mainhattan, on the River Main.',
'Munich':'The Frauenkirche towers, the Olympic Park and the Alps on the southern horizon.',
'Berlin':'The Brandenburg Gate, the TV Tower at Alexanderplatz, the Reichstag dome and the Spree.',
'Zurich':'A lake city with the Alps beyond the water and the old town on both banks of the Limmat.',
'Vienna':'The Ringstrasse palaces, St Stephen\'s Cathedral, the Prater wheel and the Danube.',
'Rome':'The Colosseum, St Peter\'s, the Roman Forum and the Tiber winding through it all.',
'Milan (Malpensa)':'Start near Lake Maggiore and fly to Milan\'s Duomo and the new towers of Porta Nuova, with the Alps to the north.',
'Athens':'The Acropolis and the Parthenon on their rock above the city, with the Saronic Gulf beyond.',
'Copenhagen':'Harbour, canals and colourful Nyhavn, with the Øresund Bridge running across to Sweden.',
'Oslo':'A fjord capital, with the Opera House rising out of the water and forested hills around.',
'Stockholm':'A city on fourteen islands, with Gamla Stan, the City Hall and the archipelago heading out to sea.',
'Helsinki':'A seaside capital of islands and churches, with the Suomenlinna sea fortress at the harbour mouth.',
'Warsaw':'The rebuilt old town, the Palace of Culture and Science and a new skyline beside the Vistula.',
'Prague':'Prague Castle above the Vltava, the Charles Bridge and a hundred spires.',
'Budapest':'The Danube between Buda and Pest, with Parliament on the river and the castle on the hill.',
'Moscow':'The Kremlin and Red Square, St Basil\'s, the Moskva River and the Moscow City towers.',
'New York':'Manhattan from end to end: the Statue of Liberty, One World Trade Center, the Empire State Building and Central Park.',
'Newark':'Start across the Hudson from Manhattan, with the Statue of Liberty and the whole New York skyline right ahead.',
'Boston':'The harbour, the Charles River, Back Bay and some of the oldest streets in America.',
'Washington (Dulles)':'Fly in from Virginia to the National Mall, the Capitol, the Washington Monument and the Potomac.',
'Atlanta':'A green city of trees with three downtown skylines and Stone Mountain to the east.',
'Miami':'Miami Beach and its art deco hotels, Biscayne Bay, Brickell\'s towers and turquoise water everywhere.',
'Orlando':'Lakes, theme parks and Florida wetlands, with the Space Coast an hour east.',
'Chicago':'Lake Michigan\'s shore, the Willis Tower, the river through the Loop and Navy Pier.',
'Dallas-Fort Worth':'Two skylines on the Texas prairie, Dallas with Reunion Tower and Fort Worth to the west.',
'Houston':'A sprawling energy city, with the downtown towers, the Galleria and NASA\'s Johnson Space Center near the bay.',
'Denver':'The Mile High City on the plains, with the whole Front Range of the Rockies behind it.',
'Phoenix':'Desert city in the Valley of the Sun, ringed by red mountains and saguaro desert.',
'Las Vegas':'The Strip\'s casino resorts in the middle of the Mojave Desert, with Red Rock Canyon to the west.',
'Los Angeles':'The Hollywood Sign, downtown\'s towers, Santa Monica Pier and the beaches from Malibu to Long Beach.',
'San Francisco':'The Golden Gate Bridge, Alcatraz, the Bay Bridge and the hills of the city by the bay.',
'Seattle':'The Space Needle on Puget Sound, with Mount Rainier towering to the south-east.',
'Toronto':'The CN Tower over Lake Ontario, the Toronto Islands and a dense downtown skyline.',
'Vancouver':'Mountains rising straight out of the sea, Stanley Park, Lions Gate Bridge and glass towers on the harbour.',
'Montréal':'An island city with Mount Royal at its centre, the old port and the St Lawrence River.',
'Mexico City':'A vast high valley ringed by volcanoes, with the Zócalo, Chapultepec and Paseo de la Reforma.',
'Cancún':'A hotel zone on a sand spit between turquoise Caribbean and the lagoon, on the Yucatán.',
'São Paulo':'An endless forest of high-rises, one of the biggest cities in the world, with Avenida Paulista at its centre.',
'Rio de Janeiro':'Sugarloaf Mountain, Christ the Redeemer on Corcovado, and the beaches of Copacabana and Ipanema.',
'Rio De Janeiro':'Sugarloaf Mountain, Christ the Redeemer on Corcovado, and the beaches of Copacabana and Ipanema.',
'Santiago':'A valley capital right under the snow-capped Andes, with the Costanera Center tower.',
'Buenos Aires':'Wide avenues, the Obelisco, Puerto Madero and the vast brown Río de la Plata.',
'Bogotá':'A high Andean capital, with Monserrate rising straight up behind the city.',
'Lima':'Clifftop city on the Pacific, with Miraflores, the colonial centre and the desert coast.',
'Panama City':'A skyline on the Pacific, with ships lining up for the Panama Canal right beside it.',
'Honolulu':'Waikiki Beach, Diamond Head crater, Pearl Harbor and the green ridges of Oʻahu.',
'Anchorage':'A city between mountains and sea, with the Chugach range behind and Denali on clear days.'};
function kidTripUI(){ const t=$('kidTrip'); if(!t)return; opt.kidFree=true; opt.to=opt.from; const cn=cityName(opt.from); t.innerHTML=`${esc(cn)}<p class="why">${esc(CITY_BLURB[cn]||'')}</p><small>You start in the air over ${esc(cn)}. The radar shows the next sight as an amber diamond. Press L to land at the closest airport.</small>`; todAll(); }
let kidPick='from';
function kidMapOpen(){ kidPick='from'; const box=$('kidDots'); box.innerHTML=''; for(const a of KAPT()){ const b=document.createElement('button'); b.className='kdot'; b.style.left=((a.lon+180)/360*100)+'%'; b.style.top=((90-a.lat)/180*100)+'%'; b.dataset.ic=a.icao; b.innerHTML='<span>'+esc(cityName(a.icao))+'</span>'; b.title=cityName(a.icao); b.onclick=()=>kidMapPick(a.icao); box.appendChild(b); } kidMapMark(); $('kidMapMsg').textContent='Tap the city you want to fly from'; $('kidMap').style.display='flex';
  const w=document.querySelector('#kidMap .wrap'); const a=sim.APT[opt.from]; if(a)setTimeout(()=>{ w.scrollLeft=(a.lon+180)/360*w.scrollWidth-w.clientWidth/2; },50); }
function kidMapMark(){ document.querySelectorAll('.kdot').forEach(d=>{ d.classList.toggle('from',d.dataset.ic===opt.from); d.classList.toggle('to',!opt.kidFree&&d.dataset.ic===opt.to&&opt.to!==opt.from); }); }
function kidMapPick(ic){ opt.from=ic; opt.to=ic; opt.kidFree=true; $('kidMapMsg').textContent=cityName(ic)+'! Tap Done to fly from here.'; kidMapMark(); }
function kidMapDone(){ $('kidMap').style.display='none'; if(opt.kidFree)opt.to=opt.from; opt.depRwy=null; opt.arrRwy=null; fillRwys(); kidTripUI(); preview(); }
let kidVoice=null; function pickKidVoice(){ try{ const vs=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)); if(!vs.length)return null; const score=v=>{ const n=v.name; let s=0; if(/natural|neural|online|enhanced|premium/i.test(n))s+=40; if(/en-AU/i.test(v.lang))s+=12; else if(/en-GB/i.test(v.lang))s+=8; else if(/en-US/i.test(v.lang))s+=6; if(/natasha|catherine|karen|aria|jenny|libby|sonia|ava|samantha|serena|moira|tessa|female|zira|hazel|susan|google uk english female/i.test(n))s+=15; if(/google/i.test(n))s+=5; if(/novelty|whisper|bad news|bells|boing|bubbles|cellos|zarvox|trinoids|albert|fred|junior|ralph|robot|espeak/i.test(n))s-=100; return s; }; return vs.sort((a,b)=>score(b)-score(a))[0]; }catch(e){ return null; } }
try{ if(window.speechSynthesis){ kidVoice=pickKidVoice(); speechSynthesis.onvoiceschanged=()=>{ kidVoice=pickKidVoice(); }; } }catch(e){}
function kidSay(t,silent){ const el=$('kidSay'); if(el&&!silent){ el.textContent=t; el.style.display=t?'block':'none'; } if(!t)return; try{ if(!window.speechSynthesis)return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t.replace(/[^\w\s,.!?']/g,'')); if(kidVoice){u.voice=kidVoice;u.lang=kidVoice.lang;} u.rate=0.86; u.pitch=1.08; u.volume=0.9; speechSynthesis.speak(u); }catch(e){} }
// a short look at the wheels from the side; never from below (that showed only sky) and the player can cut it short
function kidShowGear(){ if(view!=='chase'||S.kidCam)return; S.kidCam={t:0,dur:4.5,yaw0:chase.yaw,pit0:chase.pitch,dist0:chase.dist}; }
function kidCamEnd(){ const c=S.kidCam; if(c&&c.t<c.dur-0.8)c.t=Math.max(c.dur-0.8,c.dur-0.8*Math.min(1,c.t)); }
function kidCamTick(dt){ const c=S.kidCam; if(!c)return; c.t+=dt; if(view!=='chase'){ chase.yaw=c.yaw0; chase.pitch=c.pit0; chase.dist=c.dist0; S.kidCam=null; return; } if(keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown)kidCamEnd(); const f=c.t<0.8?c.t/0.8:c.t>c.dur-0.8?Math.max(0,(c.dur-c.t)/0.8):1, e=f*f*(3-2*f); chase.yaw=c.yaw0+(40-c.yaw0)*e; chase.pitch=c.pit0+(4-c.pit0)*e; chase.dist=c.dist0+((W.fgOn?22:55)-c.dist0)*e; if(c.t>=c.dur){ chase.yaw=c.yaw0; chase.pitch=c.pit0; chase.dist=c.dist0; S.kidCam=null; } }
function kidGlow(ids){ ['kGo','kUp','kDown','kLeft','kRight','kLand','kWheels','kFlaps'].forEach(i=>$(i).classList.toggle('glow',ids.includes(i))); }
function kidInit(explore){ LG.cells.clear(); LG.t=0; LG.req=-90; LG.hard=LG.under=-1e9; S.kid={ph:explore?'fly':S.onGround?'ready':'approach',alt:0,brake:false,did:{}}; document.body.classList.add('kidsfly'); setView('chase'); chase.dist=W.fgOn?26:70; chase.yaw=0; chase.pitch=10;
  if(explore){ S.kid.hello='You have control. Fly with the arrow keys. Follow the amber marker to the next sight.'; kidSay(S.kid.hello,true); $('kidSay').style.display='none'; $('kGo').style.display='none'; kidGlow([]); return; }
  $('kGo').style.display=S.onGround?'':'none';
  if(S.onGround){ kidSay('Lined up. TOGA [W] to take off.'); kidGlow(['kGo']); }
  else { S.ctl.gear=0; S.gearPos=0; S.ctl.flapLever=sim.flapL(1); S.kid.ph='approach'; kidSay('Airport in sight. Gear down [G].'); kidGlow(['kWheels']); } }
function kidSpeed(dir){ const k=S.kid; if(!k||k.ph!=='fly')return; k.spd=clamp((k.spd||100)+dir*10,80,250); FS.audio.click(); toast('Speed '+k.spd+' kt'); }
function kidGo(){ const k=S.kid; if(!k||k.ph!=='ready')return; k.ph='roll'; S.ctl.thr=[1,1]; S.ctl.pbrk=false; FS.audio.click(); $('kGo').style.display='none'; kidSay('Here we go! Faster and faster...'); kidGlow([]); }
function kidWheels(){ const k=S.kid; if(!k)return; if(S.onGround){ kidSay('The wheels stay down on the ground!'); return; } S.ctl.gear=S.ctl.gear?0:1; FS.audio.click(); k.did.wheels=1; kidShowGear();
  if(k.ph==='approach'){ if(S.ctl.gear){ kidSay('Three greens. Flaps [F] to FULL.'); kidGlow(['kFlaps']); } } else kidSay(S.ctl.gear?'Wheels down.':'Wheels up! They fold away into the plane.'); }
function kidFlaps(){ const k=S.kid; if(!k)return; if(k.ph==='approach'){ S.ctl.flapLever=Math.min(sim.flapMax(),S.ctl.flapLever+1); FS.audio.click(); if(S.ctl.flapLever>=sim.flapMax()){ k.did.flaps=1; kidSay(S.ctl.gear?'Landing checklist complete. Autoland engaged.':'Flaps '+sim.flapName(sim.flapMax())+'. Gear down [G].'); kidGlow(S.ctl.gear?[]:['kWheels']); } else kidSay('Flaps '+sim.flapName(S.ctl.flapLever)+'. Again [F] for next stage.'); }
  else { kidSay(S.onGround?'The flaps are already out for takeoff.':'We only need flaps to go slowly, for landing.'); } }
function kidLand(){ const k=S.kid; if(!k||S.onGround)return; if(k.ph==='approach'){ kidSay('We are landing already! Watch the runway.'); return; } if(k.ph!=='fly'){ kidSay('Let\'s climb up high first!'); return; }
  let to=opt.to; if(opt.kidFree||opt.to===opt.from){ let best=null,bd=1e12; for(const a of KAPT()){ const d=Math.hypot((a.lat-S.lat)*111,(a.lon-S.lon)*111*Math.cos(S.lat*DEG)); if(d<bd){bd=d;best=a.icao;} } to=best; }
  opt.to=to; opt.arrRwy=null; fillRwys(); kidSay('Off we go to '+cityName(to)+'!'); const keep=opt.start; opt.start='final'; startFlightNow(); opt.start=keep; }
// Explore landing fast-forward: each tap goes x2, x4, x8, then back to normal speed
function kidTime(){ const k=S.kid; if(!k||k.ph!=='approach'||S.onGround)return; const st=[1,2,4,8]; k.ff=st[(st.indexOf(k.ff||1)+1)%st.length]; S.rateReq=k.ff; FS.audio.click();
  kidSay(k.ff>1?'Fast forward! Time goes '+k.ff+' times faster.':'Back to normal speed.'); kidTimeUI(); }
function kidTimeUI(){ const b=$('kTime'), k=S.kid; if(!b||!k)return; const e=S.timeAccel||1, t='FFWD ×'+((k.ff||1)>1?e:1); if(b.textContent!==t)b.textContent=t; b.classList.toggle('on',(k.ff||1)>1); }

/* Explore low flying. The plane may fly as low as LOW_CLR above whatever is under and ahead of it, and is never
   allowed closer than HARD_CLR. Heights come from the scenery in use: Google's 3D mesh or the OSM buildings
   (read from the tiles in view), the landmark models, and the ground, plus an allowance for the classic scenery's
   generated buildings. Readings are cached on a ~20 m grid so the scenery is queried a few times per tick. */
const LOW_CLR=30, HARD_CLR=12, LG={cells:new Map(),t:0,req:-90,hard:-1e9,under:-1e9,bldg:false};
function nearLandmark(lat,lon,m){ const cl=Math.cos(lat*DEG); for(const l of (FS.landmarks&&FS.landmarks.list)||[]){ if(l.s)continue; const dy=(l.lat-lat)*110950, dx=(l.lon-lon)*111320*cl; if(dx*dx+dy*dy<m*m)return true; } return false; }
function obstTop(lat,lon,now,q){ const key=q+':'+Math.round(lat*110950/q)+','+Math.round(lon*111320*Math.cos(lat*DEG)/q); let c=LG.cells.get(key);
  if(c&&now-c.t<(q<30?2000:6000))return c;
  const T=FS.terrain, ground=T&&T.ready?T.height(lat,lon):S.d.gElev, cz=!!(W.cz&&FS.cz&&FS.cz.on); let top=ground, known=false;
  if(cz){ const h=FS.cz.surfaceTop(lat,lon); if(h!==undefined){ top=Math.max(top,h); known=true; } else if(c&&c.known){ top=Math.max(top,c.top); known=true; } } // not loaded in detail: keep the last reading
  // classic scenery (its generated buildings and trees), or 3D scenery not loaded yet: an allowance for what may be there
  if(!known&&T&&T.ready){ const sm=T.sample(lat,lon); top+=sm.water>0.3?0:sm.urban>0.5?(nearLandmark(lat,lon,2600)?87:25):15; }
  const which=!cz?'all':FS.cz.g3d?null:'keep'; if(which&&W.modelTop){ const m=W.modelTop(lat,lon,which); if(m!==undefined)top=Math.max(top,m); }
  if(LG.cells.size>6000)LG.cells.clear(); c={top,known,bldg:top-ground>40,t:now}; LG.cells.set(key,c); return c; }
// Samples along the predicted path (an arc when banking): every 20 m (12 m either side too, for the first 60 m) for the next couple of
// seconds, then further and further apart up to about 25 s ahead. hard = the lowest altitude allowed over the near
// part of the path; under = the absolute floor here. req = the lowest flight-path angle (degrees) from which the
// plane, after 0.6 s, could still pull up (5 deg/s, to a 15 deg climb) and pass LOW_CLR above everything
// ahead, the way fighter jets' automatic ground-collision avoidance works. So the player can dive and the plane
// levels off just in time, and it starts climbing early enough for tall buildings further ahead.
const G_PULL=5*DEG, G_CLIMB=15*DEG, G_REACT=0.6;
function recoverOk(g0,V,pts){ const sr=V*G_REACT*Math.cos(g0), zr=V*G_REACT*Math.sin(g0), gc=Math.max(g0,G_CLIMB);
  const s1=V/G_PULL*(Math.sin(gc)-Math.sin(g0)), z1=V/G_PULL*(Math.cos(g0)-Math.cos(gc)), tc=Math.tan(gc);
  for(const p of pts){ const s=p[0]; let z;
    if(s<=sr)z=s*Math.tan(g0);
    else if(s<=sr+s1){ const g=Math.asin(Math.min(1,Math.sin(g0)+(s-sr)*G_PULL/V)); z=zr+V/G_PULL*(Math.cos(g0)-Math.cos(g)); }
    else z=zr+z1+(s-sr-s1)*tc;
    if(z<p[1])return false; }
  return true; }
function lowGuard(d){ const now=performance.now(); if(now-LG.t<140)return LG; LG.t=now;
  const V=Math.max(30,d.gs*KT), h=d.att.hdg*DEG, bank=d.att.bank*DEG, R=Math.abs(bank)>0.03?V*V/(9.81*Math.tan(Math.abs(bank))):1e9, sg=Math.sign(bank), cl=Math.cos(S.lat*DEG);
  const far=clamp(V*25,1500,3500), nearEnd=Math.max(120,V*2); let reqNear=-90, hard=-1e9, under=-1e9, bldg=false; const pts=[];
  const at=(s,off)=>{ const th=Math.min(s/R,2), fw=R>1e8?s:R*Math.sin(th), sd=(R>1e8?0:R*(1-Math.cos(th)))*sg+off;
    const e=fw*Math.sin(h)+sd*Math.cos(h), n=fw*Math.cos(h)-sd*Math.sin(h); return [S.lat+n/110950,S.lon+e/(111320*cl)]; };
  const ds=[]; for(let s=0;s<=nearEnd;s+=20)ds.push(s); for(let s=nearEnd*1.25;s<far;s*=1.25)ds.push(s); ds.push(far);
  for(const s of ds){ const near=s<=nearEnd;
    for(const off of s<=60?[0,-12,12]:[0]){ const p=at(s,off), c=obstTop(p[0],p[1],now,near?20:60); // ~20 m cells near the plane, 60 m further out
      if(near)hard=Math.max(hard,c.top+HARD_CLR); if(s<=20)under=Math.max(under,c.top+HARD_CLR*0.5);
      if(off===0){ const need=c.top+LOW_CLR-S.alt; if(s<40)reqNear=Math.max(reqNear,clamp(need*0.6,-90,25)); else pts.push([s,need]); if(c.bldg&&s<1200&&need>0)bldg=true; } } }
  // lowest start angle that still recovers (the check gets easier as the angle goes up, so halve the interval)
  let lo=-30*DEG, hi=30*DEG; if(recoverOk(lo,V,pts))hi=lo; else if(!recoverOk(hi,V,pts))lo=hi; else for(let i=0;i<9;i++){ const m=(lo+hi)/2; if(recoverOk(m,V,pts))hi=m; else lo=m; }
  LG.req=Math.max(reqNear,hi/DEG); LG.hard=hard; LG.under=under; LG.bldg=bldg; return LG; }
// After each frame's flight-model steps: lift the plane if it is below the hard floor (and never lower than 6 m
// above what is directly under it), so it can't touch the ground or a building whatever the player does.
function exploreGuard(dt){ const k=S.kid; if(opt.mode!=='kids'||!k||k.ph!=='fly'||!S.d||S.paused||LG.hard<-1e8)return;
  if(S.alt<LG.hard){ S.alt+=Math.min(LG.hard-S.alt,40*dt); if(S.v.y<0)S.v.y=0; }
  if(S.alt<LG.under)S.alt=LG.under; }
function kidsTick(dt){ const k=S.kid; if(!k||!S.d)return; const d=S.d, agl=(S.alt-d.gElev)/FT;
  if(k.ph==='ready'){ S.ctl.pbrk=true; if(keys.Space)kidGo(); return; }
  if(k.ph==='roll'){ if(!S.onGround&&agl>60){ k.ph='climb'; kidSay('We are flying! Up, up, up!'); } return; }
  if(k.ph==='climb'){ if(agl>150&&S.ctl.gear){ S.ctl.gear=0; kidShowGear(); kidSay('Wheels up! Watch them fold away into the plane.'); }
    if(agl>1500){ S.ctl.flapLever=0; S.fcu.ap1=false; S.ap.vert=''; S.ap.lat=''; S.fcu.athr=true; S.ctl.thr=[0.6,0.6];
      k.ph='fly'; kidSay('You have control. Land [L] when ready.'); kidGlow(['kLeft','kRight','kUp','kDown']); setTimeout(()=>kidGlow([]),6000); } return; }
  if(k.ph==='fly'){ if(S.fcu.ap1){ S.fcu.ap1=false; } S.ap.vert=''; S.ap.lat=''; S.fcu.athr=true; if(S.ctl.thr[0]!==0.6)S.ctl.thr=[0.6,0.6]; S.fcu.spdMan=!S.mini; S.fcu.spd=S.mini?(k.spd||100):agl<4000?210:250; document.body.classList.toggle('kidfly2',!!S.mini); $('kSpd').textContent=Math.round(d.ias)+' kt → '+(k.spd||100)+' kt'; S.ap.spdTarget=S.fcu.spd;
    const L=keys.ArrowLeft||keys.KidL, R=keys.ArrowRight||keys.KidR, U=keys.ArrowUp||keys.KidU, D=keys.ArrowDown||keys.KidD; const bank=d.att.bank, gam=d.gamma/DEG;
    let sx=L&&!R?-1:R&&!L?1:0; if(!sx)sx=clamp(-bank*0.06,-0.7,0.7); if(Math.abs(bank)>38&&Math.sign(sx)===Math.sign(bank))sx=0;
    let sy=U&&!D?0.7:D&&!U?-0.6:clamp(-gam*0.12,-0.35,0.35);
    // low flying: stay at least LOW_CLR (100 ft) above the highest thing on the path ahead (ground, trees, buildings,
    // bridges, towers), climbing early and more steeply for tall ones. exploreGuard() is the hard stop.
    const G=lowGuard(d), syMin=clamp((G.req-gam)*0.15,-1,1), gMax=clamp(G.req+3,9,25);
    if(syMin>sy){ const above=S.alt-(G.hard-HARD_CLR); // height above the highest thing close by
      // say something only when it matters: climbing over something, or at the lowest height allowed (not while
      // merely easing a steep dive far above the ground)
      if(syMin>sy+0.15&&syMin>0.05&&(G.req>1||above<LOW_CLR+30)&&(!k.lowT||performance.now()-k.lowT>12000)){ k.lowT=performance.now();
        kidSay(G.req>1&&G.bldg?'Watch out, tall buildings! Up we go.':G.req>1?'Up we go a little!':'That is low enough!'); }
      sy=syMin; }
    if(S.alt/FT>20000&&sy>0)sy=Math.min(sy,clamp(-gam*0.12,-0.35,0)); if(gam>gMax&&sy>0)sy=0; if(gam<-8&&sy<0)sy=0;
    S.ctl.sx=sx; S.ctl.sy=sy; k.did.flew=1;
    return; }
  if(k.ph==='approach'){ if(!S.fcu.ap1&&!S.onGround){ S.fcu.ap1=true; }
    // fast-forward eases back to normal speed for the touchdown (see maxRate), then switches off quietly
    if(k.ff>1&&agl<120){ k.ff=1; S.rateReq=1; }
    document.body.classList.toggle('kidland',!S.onGround); kidTimeUI();
    if(S.onGround){ k.ph='landed'; k.ff=1; S.rateReq=1; S.timeAccel=1; document.body.classList.remove('kidland'); S.ctl.thr=[0,0]; k.brake=true; kidSay('We landed! Hooray!'); kidGlow([]); } return; }
  if(k.ph==='landed'){ S.ctl.thr=[0,0]; k.brake=true; }
}
function kidStars(){ const k=S.kid||{did:{}}; const n=1+(k.did.wheels?1:0)+(k.did.flaps?1:0); const r=$('report'),c=$('reportCard');
  c.innerHTML=`<div id="kidStars">${'★'.repeat(n)}${'☆'.repeat(3-n)}</div><h2 style="text-align:center">${n===3?'Amazing flying, Captain!':n===2?'Great flying!':'Good flying!'}</h2><p style="text-align:center">You landed in ${esc(cityName(opt.to))}.${n<3?' Next time press WHEELS and FLAPS before landing to get all three stars.':''}</p><div class="btns"><button id="kAgain">Fly again</button><button class="pri" id="kMenu">New trip</button></div>`;
  r.style.display='grid'; kidSay(n===3?'Three stars! Amazing flying, Captain!':'Great flying! You got '+n+' stars!',true); $('kAgain').onclick=()=>{ r.style.display='none'; const f=opt.from; opt.from=opt.kidFree?opt.to:opt.from; opt.depRwy=null; fillRwys(); startFlight('explore'); }; $('kMenu').onclick=()=>{ r.style.display='none'; toMenu(); }; }
function kidBind(){ const hold=(id,key)=>{ const b=$(id); const on=e=>{e.preventDefault();keys[key]=true;b.classList.add('on');}; const off=()=>{keys[key]=false;b.classList.remove('on');}; b.addEventListener('pointerdown',on); b.addEventListener('pointerup',off); b.addEventListener('pointerleave',off); b.addEventListener('pointercancel',off); };
  hold('kUp','KidU'); hold('kDown','KidD'); hold('kLeft','KidL'); hold('kRight','KidR');
  $('kGo').onclick=kidGo; $('kWheels').onclick=kidWheels; $('kFlaps').onclick=kidFlaps; $('kLand').onclick=kidLand; $('kFast').onclick=()=>kidSpeed(1); $('kSlow').onclick=()=>kidSpeed(-1); $('kTime').onclick=kidTime; $('kCam').onclick=()=>setView(view==='cockpit'?'chase':'cockpit');
  $('kidMapBtn').onclick=kidMapOpen; $('kidDone').onclick=kidMapDone; 
  $('kidFly').onclick=()=>startFlight('explore'); $('bReset').onclick=resetFlight; $('bFF').onclick=fastForward; $('bTime').onclick=()=>{ const f=$('todFly'); f.classList.toggle('open'); if(f.classList.contains('open')){ todRender($('todFlyBox'),true); wxRender($('wxFlyBox'),true); } }; }


/* ---------------- time of day ---------------- */
// Five presets (placed by the real sun for that city today) and an any-hour slider as an add-on.
// The same control sits in the menu, in Explore and, during a flight, under the Time button.
// line icons (inherit the text colour) instead of emoji
const SVG=b=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+b+'</svg>';
const ICON={sunrise:SVG('<path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 3v5M9.5 5.5 12 3l2.5 2.5M4.2 11.2l1.4 1.4M19.8 11.2l-1.4 1.4M3 21h18"/>'),
  sun:SVG('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'),
  sunset:SVG('<path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 8V3M9.5 5.5 12 8l2.5-2.5M4.2 11.2l1.4 1.4M19.8 11.2l-1.4 1.4M3 21h18"/>'),
  moon:SVG('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M16.5 3.5v2M15.5 4.5h2"/>'),
  clock:SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')};
FS.icon=ICON;
const TODP=[['dawn','Dawn',ICON.sunrise],['day','Day',ICON.sun],['dusk','Sunset',ICON.sunset],['night','Night',ICON.moon],['now','Now',ICON.clock]];
function todPlace(inFlight){ const T=FS.tod; return T.place(inFlight?T.nearest(S.lat,S.lon):opt.from); }
function todRender(box,inFlight){ if(!box||!FS.tod)return; const T=FS.tod, p=todPlace(inFlight); if(!p)return; const pr=T.presets(p), sel=opt.tod;
  const hr=typeof sel==='number'?sel:Math.round(T.localHour(inFlight?W.time.ms:T.instant(sel,p),p)*4)/4%24;
  box.innerHTML='<div class="todp">'+TODP.map(([v,n,ic])=>`<button data-v="${v}" aria-pressed="${sel===v}"><i aria-hidden="true">${ic}</i><b>${n}</b><small>${T.fmt(v==='now'?Date.now():pr[v],p)}</small></button>`).join('')+'</div>'
   +`<div class="todx"><a href="#" class="todPick">${box._open?'Hide the time slider':'Pick a time'}</a><div class="todSl"${box._open?'':' hidden'}><input type="range" min="0" max="23.75" step="0.25" value="${hr}" aria-label="Time of day"><span>${T.hourLabel(hr)} in ${esc(p.city)}</span></div></div>`;
  box._in=inFlight; box._p=p;
  if(box._bound)return; box._bound=true;
  box.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(b){ opt.tod=b.dataset.v; box._open=false; todApply(box._in); return; }
    if(e.target.closest('.todPick')){ e.preventDefault(); box._open=!box._open; todRender(box,box._in); } });
  box.addEventListener('input',e=>{ if(e.target.type!=='range')return; const v=+e.target.value; opt.tod=v; const sp=box.querySelector('.todSl span'); if(sp)sp.textContent=FS.tod.hourLabel(v)+' in '+box._p.city;
    box.querySelectorAll('.todp button').forEach(b=>b.setAttribute('aria-pressed','false')); W.setTime(v,box._p.ic); });
  box.addEventListener('change',e=>{ if(e.target.type==='range')todSave(); }); }
function todSave(){ try{localStorage.setItem('fd-opt',JSON.stringify(opt));}catch(e){} }
function todApply(inFlight){ const p=todPlace(inFlight); W.setTime(opt.tod,p&&p.ic); todSave(); todAll(); }
function todAll(){ todRender($('todSet'),false); todRender($('todMenu'),false); todRender($('todKid'),false); if($('todFly').classList.contains('open'))todRender($('todFlyBox'),true); wxAll(); }
/* ---------------- weather ---------------- */
// Six presets next to the time of day: in the menu, in Explore, in Settings and in flight under the Time button.
const WXI={clear:SVG('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'),
  few:SVG('<circle cx="8.5" cy="8" r="3.2"/><path d="M8.5 2.3v1.4M3 8h1.4M4.6 4.1l1 1M12.4 4.1l-1 1"/><path d="M9 19.5h9a3.3 3.3 0 0 0 0-6.6 4.6 4.6 0 0 0-8.8-.6A3.6 3.6 0 0 0 9 19.5z"/>'),
  cloudy:SVG('<path d="M6.5 18.5h11a4 4 0 0 0 .2-8 5.6 5.6 0 0 0-10.7-1A4.5 4.5 0 0 0 6.5 18.5z"/>'),
  overcast:SVG('<path d="M5 13.5h10a3.4 3.4 0 0 0 .1-6.8 4.8 4.8 0 0 0-9.2-.8A3.8 3.8 0 0 0 5 13.5z"/><path d="M8.5 19.5h11a3.4 3.4 0 0 0 .7-6.7"/>'),
  rain:SVG('<path d="M6.5 14.5h11a4 4 0 0 0 .2-8 5.6 5.6 0 0 0-10.7-1A4.5 4.5 0 0 0 6.5 14.5z"/><path d="M8 17.5l-1 3M12 17.5l-1 3M16 17.5l-1 3"/>'),
  storm:SVG('<path d="M6.5 14.5h11a4 4 0 0 0 .2-8 5.6 5.6 0 0 0-10.7-1A4.5 4.5 0 0 0 6.5 14.5z"/><path d="M12.5 13l-2.5 4.2h3l-2 4.3"/><path d="M7.5 17.5l-1 2.5M17 17.5l-1 2.5"/>')};
WXI.live=SVG('<path d="M4 15.5h8.5a3.2 3.2 0 0 0 .2-6.4 4.4 4.4 0 0 0-8.4-.7A3.5 3.5 0 0 0 4 15.5z"/><path d="M16 9.5a4.5 4.5 0 0 1 0 6M18.6 7a8 8 0 0 1 0 11"/><circle cx="14.5" cy="12.5" r="0.9"/>');
const WXS={clear:'Sunny',few:'Light',cloudy:'Broken',overcast:'Grey',rain:'Showers',storm:'Thunder'};
/* ---------------- live weather ---------------- */
// Real METARs for the route: weather, wind and QNH, and the runway in use picked from the wind (unless you picked one yourself).
const rwyMan={dep:false,arr:false};
function wxLabel(){ const L=FS.lwx; if(!FS.wx)return ''; if(L&&L.on())return 'LIVE'+(L.cur?' '+FS.wx.NAME[L.cur.k].toUpperCase():''); return FS.wx.NAME[opt.sky||'few'].toUpperCase(); }
function liveWx(force){ const L=FS.lwx; if(!L||!L.on())return Promise.resolve();
  return L.load(force).then(()=>{ if(!L.on())return;
    if(L.err)toast('Live weather is not available right now, so you get Fair weather and the wind setting.',6000);
    if(!rwyMan.dep)opt.depRwy=L.runway(sim.APT[opt.from],L.dep,opt.depRwy);
    if(!rwyMan.arr)opt.arrRwy=L.runway(sim.APT[opt.to],L.arr,opt.arrRwy);
    if(state==='menu'){ fillRwys(true); preview(); try{depRender();}catch(e){} } else W.setWeather('live');
    wxAll(); }); }
function wxRender(box,inFlight){ if(!box||!FS.wx)return; const sel=opt.sky||'few';
  box.innerHTML='<div class="todp wxp">'+FS.wx.LIST.map(v=>`<button data-v="${v}" aria-pressed="${sel===v}"><i aria-hidden="true">${WXI[v]}</i><b>${FS.wx.NAME[v]}</b><small>${WXS[v]}</small></button>`).join('')+'</div>'+
    `<button class="wxlive" data-v="live" aria-pressed="${sel==='live'}" title="Real weather right now, from the airports' METAR reports"><i aria-hidden="true">${WXI.live}</i><b>Live weather</b><small>Real METARs, right now</small></button>`;
  if(box._bound)return; box._bound=true;
  box.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(!b)return; opt.sky=b.dataset.v; W.setWeather(opt.sky); todSave(); wxAll(); if(opt.sky==='live')liveWx(); else if(state==='menu'){ preview(); } try{summary();}catch(err){} try{fidsRender();}catch(err){} }); }
function wxAll(){ wxRender($('wxSet'),false); wxRender($('wxMenu'),false); wxRender($('wxKid'),false); if($('todFly').classList.contains('open'))wxRender($('wxFlyBox'),true); }
let todT=0; function todClock(now){ if(now-todT<1000)return; todT=now; const b=$('bTime'); if(state!=='menu'&&b&&W.clock){ const t=W.clock().label; if(b.dataset.t!==t){ b.dataset.t=t; b.innerHTML=ICON.clock+'<span>'+t+'</span>'; } }
  if(now%30000<1000){ /* keep the Now times fresh */ const ae=document.activeElement; if(state==='menu'&&!(ae&&ae.type==='range'))todRender(opt.mode==='kids'?$('todKid'):$('todMenu'),false); } }

/* ---------------- green head-up display (HUD view) ---------------- */
let hudCtx=null;
/* Explore a city in-flight HUD, after the fighter-game references: lime phosphor symbology over the view
   (heading tape, pitch ladder, SPD / ALT readouts, flight path marker), white and amber text in the corners,
   and a bracketed radar scope bottom left with the sights around the plane. Drawn on #hudc in every view. */
const EX_SYM=false;
function exHud(g,W2,H2){ const d=S.d, a=d.att, k=S.kid||{}, cx=W2/2, cy=H2*.47, ppd=H2/48, sc=clamp(W2/1400,.72,1.15);
  const GR='#b6ff4d', WH='#f4f4ee', AM='#ffd23a', F=n=>`${Math.round(n*sc)}px "Share Tech Mono","B612 Mono",monospace`;
  const T=(t,x,y,al,col)=>{ g.textAlign=al||'center'; if(col)g.fillStyle=col; g.fillText(t,x,y); }, L=(x1,y1,x2,y2)=>{ g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); };
  g.lineCap='round'; g.textBaseline='middle';
  const glow=(col,b)=>{ g.strokeStyle=col; g.fillStyle=col; g.shadowColor=col; g.shadowBlur=b; };
  glow(GR,7); g.lineWidth=1.7*sc; g.font=F(16);
  // target for the objective text and radar
  const tg=FS.nav&&FS.nav.target?FS.nav.target(opt,S):null; let rel=0, km=0;
  if(tg){ rel=wrap180(sim.brg(S.lat,S.lon,tg.lat,tg.lon)-a.hdg); km=sim.dist(S.lat,S.lon,tg.lat,tg.lon)/1000; }
  // centre HUD symbology: off in Explore (Jieyi 2026-12-15). Kept for a later HUD option.
  if(EX_SYM){
  // heading tape across the top of the HUD
  const hy=H2*.2, hw=Math.min(560,W2*.4); g.globalAlpha=.95;
  for(let h=Math.floor(a.hdg/5)*5-60;h<=a.hdg+60;h+=5){ const x=cx+(h-a.hdg)*hw/90; if(Math.abs(x-cx)>hw/2)continue; const big=h%10===0, hh=((h%360)+360)%360;
    L(x,hy,x,hy-(big?12:6)); if(hh%90===0)T('NESW'[hh/90],x,hy-26); else if(big&&hh%30===0)T(String(hh/10),x,hy-26); }
  g.globalAlpha=1; const hb=String(Math.round(a.hdg)%360||360).padStart(3,'0'); g.font=F(17); T('['+hb+']',cx,hy+20);
  // target caret on the tape: where the next sight is
  if(tg){ const x=cx+clamp(rel,-45,45)*hw/90; glow(AM,8); g.beginPath(); g.moveTo(x,hy+4); g.lineTo(x-6,hy+14); g.lineTo(x+6,hy+14); g.closePath(); g.fill(); glow(GR,7); }
  // pitch ladder, rotated with bank
  g.save(); g.beginPath(); g.rect(cx-W2*.2,hy+34,W2*.4,H2*.5); g.clip(); g.translate(cx,cy); g.rotate(-a.bank*DEG); g.translate(0,a.pitch*ppd);
  g.lineWidth=2.2*sc; L(-W2*.17,0,-60,0); L(60,0,W2*.17,0); g.lineWidth=1.5*sc; g.font=F(13);
  for(let p=-30;p<=30;p+=5){ if(!p)continue; const y=-p*ppd, t=p>0?9:-9; if(p<0)g.setLineDash([7,6]);
    g.beginPath(); g.moveTo(-120,y+t); g.lineTo(-120,y); g.lineTo(-62,y); g.moveTo(120,y+t); g.lineTo(120,y); g.lineTo(62,y); g.stroke(); g.setLineDash([]);
    T(String(p),-138,y,'right'); T(String(p),138,y,'left'); }
  g.restore();
  // flight path marker (the jet "W") and boresight
  const fx=cx+clamp(wrap180(d.trk-a.hdg),-15,15)*ppd, fy=cy-(d.gamma/DEG-a.pitch)*ppd; g.lineWidth=2*sc;
  g.beginPath(); g.moveTo(fx-22,fy-6); g.lineTo(fx-11,fy+6); g.lineTo(fx,fy-3); g.lineTo(fx+11,fy+6); g.lineTo(fx+22,fy-6); g.stroke();
  g.beginPath(); g.arc(cx,cy-a.pitch*0+0,6,0,Math.PI*2); g.globalAlpha=.55; g.stroke(); g.globalAlpha=1;
  // SPD / ALT either side, like the references
  const sx=cx-Math.min(330,W2*.24), ax=cx+Math.min(330,W2*.24); g.font=F(20);
  T('SPD '+Math.round(d.ias),sx,cy,'right'); T('ALT '+Math.round(S.alt/FT),ax,cy,'left');
  g.font=F(14); g.globalAlpha=.85; T('GS '+Math.round(d.gs),sx,cy+24,'right'); T('V/S '+(d.vs>=0?'+':'')+Math.round(d.vs/50)*50,ax,cy+24,'left'); g.globalAlpha=1;
  // status readouts right of the ladder ("FLR · READY")
  g.font=F(19); const st=k.ph==='approach'?(S.onGround?'ROLLOUT':'AUTOLAND · ACTIVE'):k.ph==='fly'?'LAND · READY':k.ph==='landed'?'ARRIVED':'';
  if(st)T(st,ax,cy+H2*.1,'left');
  const sp=S.mini&&k.ph==='fly'?'SPD SEL '+(k.spd||100):'';
  if(sp){ g.font=F(15); T(sp,ax,cy+H2*.1+26,'left'); }
  // aircraft state under the ladder ("GUN / HULL")
  g.font=F(18); const fl=sim.flapName(S.ctl.flapLever);
  T('GEAR '+(S.ctl.gear?'DN':'UP')+'   FLAPS '+fl,cx-60,H2*.8,'left'); T('THR '+(S.ctl.thr&&S.ctl.thr[0]>0.9?'TOGA':S.ctl.thr&&S.ctl.thr[0]>0.05?'CL':'IDLE')+'   G '+(d.nz!=null?d.nz.toFixed(1):'1.0'),cx-60,H2*.8+24,'left');
  }
  // top left: objective (white header, amber task), like the references
  g.shadowBlur=3; g.shadowColor='rgba(0,0,0,.8)'; g.fillStyle=WH; g.font=F(17); g.textAlign='left';
  const X0=26, Y0=H2*.045+20; T('EXPLORE : '+String(cityName(opt.from)||'').toUpperCase(),X0,Y0,'left',WH);
  T('OBJECTIVE :',X0,Y0+28,'left',WH); g.font=F(16);
  if(tg){ const nm=String(tg.name||'').toUpperCase(); T((tg.kind==='lm'?'> NEXT SIGHT  ':'> AIRPORT  ')+nm,X0,Y0+52,'left',AM);
    T('  '+(km<10?km.toFixed(1):Math.round(km))+' KM  '+(Math.abs(rel)<10?'STRAIGHT AHEAD':rel<0?'TURN LEFT '+Math.round(-rel/5)*5+'°':'TURN RIGHT '+Math.round(rel/5)*5+'°'),X0,Y0+74,'left',AM); }
  g.fillStyle=WH; g.fillRect(12,Y0-12,2,96); g.fillStyle=AM; g.fillRect(10,Y0+70,6,14);
  // top right: sights seen
  const yR=Y0+(document.body.classList.contains('inflight')?44:0); g.font=F(17); T('SIGHTS SEEN :  '+Object.keys(lmSeen).length,W2-26,yR,'right',WH);
  g.font=F(15); T('SPD '+Math.round(d.ias)+(S.mini&&k.ph==='fly'?' > '+(k.spd||100):'')+' KT   ALT '+Math.round(S.alt/FT).toLocaleString('en-AU')+' FT',W2-26,yR+26,'right',WH);
  // radar scope, bottom left
  const rs=Math.round(clamp(W2*.17,170,250)), rx0=18, ry0=H2-rs-22, rcx=rx0+rs/2, rcy=ry0+rs/2+8, R=rs/2-14, rng=k.ph==='approach'?20000:6000;
  g.shadowBlur=0; g.fillStyle='rgba(6,14,10,.55)'; g.fillRect(rx0,ry0,rs,rs+8); glow(WH,0); g.lineWidth=1.4;
  const kk=12; [[rx0,ry0,1,1],[rx0+rs,ry0,-1,1],[rx0,ry0+rs+8,1,-1],[rx0+rs,ry0+rs+8,-1,-1]].forEach(([x,y,sx2,sy2])=>{ g.beginPath(); g.moveTo(x+sx2*kk,y); g.lineTo(x,y); g.lineTo(x,y+sy2*kk); g.stroke(); });
  g.font=F(12); g.fillStyle=WH; T('RDR RANGE  '+(rng/1000)+' KM',rx0+10,ry0-10,'left');
  g.save(); g.beginPath(); g.arc(rcx,rcy,R,0,Math.PI*2); g.clip(); glow('rgba(182,255,77,.35)',0); g.lineWidth=1;
  for(const f of [1/3,2/3,1]){ g.beginPath(); g.arc(rcx,rcy,R*f,0,Math.PI*2); g.stroke(); }
  for(let i=0;i<12;i++){ const an=i*Math.PI/6; L(rcx,rcy,rcx+Math.sin(an)*R,rcy-Math.cos(an)*R); }
  const sw=performance.now()/1000*1.6%(Math.PI*2), grd=g.createConicGradient?g.createConicGradient(sw-Math.PI/2-0.9,rcx,rcy):null;
  if(grd){ grd.addColorStop(0,'rgba(182,255,77,0)'); grd.addColorStop(0.14,'rgba(182,255,77,.28)'); grd.addColorStop(0.1401,'rgba(182,255,77,0)'); g.fillStyle=grd; g.fillRect(rcx-R,rcy-R,2*R,2*R); }
  const cl=Math.cos(S.lat*DEG), hr=a.hdg*DEG, pt=(la,lo)=>{ const e=(lo-S.lon)*111320*cl, n=(la-S.lat)*110950, x=e*Math.cos(hr)-n*Math.sin(hr), y=e*Math.sin(hr)+n*Math.cos(hr); return [rcx+x/rng*R,rcy-y/rng*R,Math.hypot(x,y)]; };
  for(const l of (FS.landmarks&&FS.landmarks.list)||[]){ if(l.s)continue; const [x,y,dd]=pt(l.lat,l.lon); if(dd>rng*1.05)continue; const seen=lmSeen[l.id];
    glow(seen?'rgba(182,255,77,.45)':GR,seen?0:6); g.beginPath(); g.arc(x,y,seen?2:3,0,Math.PI*2); g.fill(); }
  if(tg){ const [x,y,dd]=pt(tg.lat,tg.lon), q=Math.min(1,R/(Math.hypot(x-rcx,y-rcy)||1)*0.97), tx=rcx+(x-rcx)*(dd>rng?q:1), ty=rcy+(y-rcy)*(dd>rng?q:1);
    glow(AM,8); g.lineWidth=1.6; g.beginPath(); g.moveTo(tx,ty-7); g.lineTo(tx+7,ty); g.lineTo(tx,ty+7); g.lineTo(tx-7,ty); g.closePath(); g.stroke(); }
  g.restore(); glow(WH,4); g.beginPath(); g.moveTo(rcx,rcy-8); g.lineTo(rcx+6,rcy+6); g.lineTo(rcx,rcy+3); g.lineTo(rcx-6,rcy+6); g.closePath(); g.fill();
  g.shadowBlur=0; }
function hudDraw(){ const c=$('hudc'), ex=opt.mode==='kids'; if((view!=='hud'&&!ex)||!(state==='flight'||state==='paused')||!S.d||!S.d.att){ if(hudCtx&&c._on){ hudCtx.clearRect(0,0,c.width,c.height); c._on=false; } return; }
  const dpr=Math.min(1.5,window.devicePixelRatio||1), W2=innerWidth, H2=innerHeight; if(c.width!==Math.round(W2*dpr)||c.height!==Math.round(H2*dpr)){ c.width=Math.round(W2*dpr); c.height=Math.round(H2*dpr); }
  const g=hudCtx||(hudCtx=c.getContext('2d')); c._on=true; g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W2,H2);
  if(ex){ exHud(g,W2,H2); return; }
  const d=S.d, a=d.att, GR='#58ff8f', cx=W2/2, cy=H2/2, ppd=H2/55, sc=Math.min(1,W2/1100);
  g.strokeStyle=GR; g.fillStyle=GR; g.lineWidth=1.6; g.shadowColor='rgba(88,255,143,.9)'; g.shadowBlur=4; g.font=`${Math.round(15*Math.max(.8,sc))}px "B612 Mono",monospace`; g.textBaseline='middle';
  const T=(t,x,y,al)=>{ g.textAlign=al||'center'; g.fillText(t,x,y); }, L=(x1,y1,x2,y2)=>{ g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); };
  // pitch ladder and horizon, rotated with bank
  g.save(); g.beginPath(); g.rect(cx-W2*.28,cy-H2*.29,W2*.56,H2*.53); g.clip(); g.translate(cx,cy); g.rotate(-a.bank*DEG); g.translate(0,a.pitch*ppd);
  L(-W2*.3,0,-46,0); L(46,0,W2*.3,0);
  for(let p=-20;p<=30;p+=5){ if(!p)continue; const y=-p*ppd; if(p<0)g.setLineDash([8,6]); const t=p>0?10:-10; g.beginPath(); g.moveTo(-110,y+t); g.lineTo(-110,y); g.lineTo(-48,y); g.moveTo(110,y+t); g.lineTo(110,y); g.lineTo(48,y); g.stroke(); g.setLineDash([]); T(String(Math.abs(p)),-126,y,'right'); T(String(Math.abs(p)),126,y,'left'); }
  g.restore();
  // flight path marker: where the aircraft is actually going
  const fx=cx+clamp(wrap180(d.trk-a.hdg),-20,20)*ppd, fy=cy-(d.gamma/DEG-a.pitch)*ppd;
  g.beginPath(); g.arc(fx,fy,9,0,Math.PI*2); g.stroke(); L(fx-24,fy,fx-9,fy); L(fx+9,fy,fx+24,fy); L(fx,fy-9,fx,fy-18);
  // boresight
  L(cx-10,cy,cx-4,cy); L(cx+4,cy,cx+10,cy); L(cx,cy-4,cx,cy+4);
  // bank scale
  for(const b of [-30,-20,-10,0,10,20,30]){ const r1=H2*.3, r2=r1+(b%30?7:13), s1=Math.sin(b*DEG), c1=Math.cos(b*DEG); L(cx+r1*s1,cy-r1*c1,cx+r2*s1,cy-r2*c1); }
  { const r=H2*.3-2, s1=Math.sin(-a.bank*DEG), c1=Math.cos(-a.bank*DEG), px=cx+r*s1, py=cy-r*c1; g.save(); g.translate(px,py); g.rotate(-a.bank*DEG); g.beginPath(); g.moveTo(0,0); g.lineTo(-7,12); g.lineTo(7,12); g.closePath(); g.fill(); g.restore(); }
  // heading tape
  const hy=cy+H2*.33, hw=Math.min(440,W2*.36); L(cx-hw/2,hy,cx+hw/2,hy);
  for(let h=Math.floor(a.hdg/5)*5-50;h<=a.hdg+50;h+=5){ const x=cx+(h-a.hdg)*hw/100; if(x<cx-hw/2||x>cx+hw/2)continue; const big=h%10===0; L(x,hy,x,hy-(big?11:6)); if(big&&Math.abs(x-cx)>42)T(String(((h%360)+360)%360/10|0).padStart(2,'0'),x,hy-24); }
  g.strokeRect(cx-28,hy-38,56,26); T(String(Math.round(a.hdg)%360||360).padStart(3,'0'),cx,hy-25); g.beginPath(); g.moveTo(cx-7,hy+10); g.lineTo(cx,hy+2); g.lineTo(cx+7,hy+10); g.stroke();
  // speed (left) and altitude (right) tapes
  const tape=(x,val,step,px,side,lbl,fmt)=>{ const y0=cy-150, y1=cy+150; L(x,y0,x,y1); const dir=side==='L'?-1:1;
    for(let v=Math.floor((val-160/px*step)/step)*step;v<=val+160/px*step;v+=step){ const y=cy-(v-val)/step*px; if(y<y0||y>y1||v<0)continue; L(x,y,x+dir*10,y); if(v%(step*2)===0&&Math.abs(y-cy)>18)T(fmt(v),x-dir*18*-1+dir*12,y,side==='L'?'right':'left'); }
    const bw=78, bx=side==='L'?x-14-bw:x+14; g.fillStyle='rgba(0,20,8,.35)'; g.fillRect(bx,cy-16,bw,32); g.fillStyle=GR; g.strokeRect(bx,cy-16,bw,32); g.font=`${Math.round(20*Math.max(.8,sc))}px "B612 Mono",monospace`; T(fmt(Math.round(val)),bx+bw/2,cy+1); g.font=`${Math.round(15*Math.max(.8,sc))}px "B612 Mono",monospace`; T(lbl,bx+bw/2,cy-172); };
  const sx=cx-Math.min(330,W2*.3), ax=cx+Math.min(330,W2*.3);
  tape(sx,d.ias,10,22,'L','SPD KT',v=>String(v)); tape(ax,S.alt/FT,100,22,'R','ALT FT',v=>Math.round(v).toLocaleString('en-AU'));
  T('GS '+Math.round(d.gs),sx-53,cy+178); T('V/S '+(d.vs>=0?'+':'')+Math.round(d.vs/50)*50,ax+53,cy+178);
  // corners: route and ETA, mode, mini radar
  g.textAlign='left'; const f=S.fms, wp=f.route&&f.route[f.leg], togo=d.togo||0; let eta='';
  try{ const ms=W.time.ms+(d.gs>40?togo/d.gs*3600e3:0), T2=FS.tod, p=T2.place(T2.nearest(f.to.lat,f.to.lon)); eta=T2.fmt(ms,p).toUpperCase(); }catch(e){}
  const lines=[(f.from?f.from.icao:'')+' → '+(f.to?f.to.icao:''),wp?'NEXT '+wp.id+'  '+Math.round(dist(S.lat,S.lon,wp.lat,wp.lon)/1852)+' NM':'',d.gs>40&&eta?'ETA '+eta+' · '+Math.round(togo)+' NM':Math.round(togo)+' NM TO GO'].filter(Boolean);
  lines.forEach((t,i)=>g.fillText(t,22,H2*.16+i*22)); const brk=(x,y,w,h)=>{ const k=10; g.globalAlpha=.6; g.beginPath(); g.moveTo(x,y+k); g.lineTo(x,y); g.lineTo(x+k,y); g.moveTo(x+w-k,y+h); g.lineTo(x+w,y+h); g.lineTo(x+w,y+h-k); g.stroke(); g.globalAlpha=1; };
  brk(12,H2*.16-16,250,lines.length*22+10); brk(12,H2-166,250,4*22+10);
  const ml=[(S.ap.athr||'A/THR OFF'),(S.ap.vert||'–')+' · '+(S.ap.lat||'–'),'FLAPS '+sim.flapName(S.ctl.flapLever)+' · GEAR '+(S.ctl.gear?'DOWN':'UP'),sim.apEngaged()?'AP1':'AP OFF'];
  ml.forEach((t,i)=>{ if(i===3&&!sim.apEngaged())g.fillStyle='#ffd166'; g.fillText(t,22,H2-150+i*22); g.fillStyle=GR; });
  const rr=Math.min(80,W2*.08), rx=rr+28, ry=cy+30, rng=20*1852; g.fillStyle='rgba(0,20,8,.4)'; g.beginPath(); g.arc(rx,ry,rr,0,Math.PI*2); g.fill(); g.fillStyle=GR; g.stroke(); g.globalAlpha=.4; g.beginPath(); g.arc(rx,ry,rr/2,0,Math.PI*2); g.stroke(); g.globalAlpha=1;
  { const sw=performance.now()/1000*1.4%(Math.PI*2); g.save(); g.shadowBlur=0; g.beginPath(); g.arc(rx,ry,rr,0,Math.PI*2); g.clip();
    for(let i=0;i<28;i++){ g.fillStyle=`rgba(88,255,143,${(0.22*(1-i/28)).toFixed(3)})`; g.beginPath(); g.moveTo(rx,ry); g.arc(rx,ry,rr,sw-(i+1)*0.035-Math.PI/2,sw-i*0.035-Math.PI/2); g.closePath(); g.fill(); }
    g.strokeStyle='rgba(170,255,200,.9)'; L(rx,ry,rx+Math.cos(sw-Math.PI/2)*rr,ry+Math.sin(sw-Math.PI/2)*rr);
    g.fillStyle='rgba(0,0,0,.18)'; for(let y=ry-rr;y<ry+rr;y+=3)g.fillRect(rx-rr,y,rr*2,1); g.restore(); g.fillStyle=GR; g.strokeStyle=GR;
    g.font='10px "B612 Mono",monospace'; g.textAlign='center'; for(let k=0;k<12;k++){ const b=(k*30-a.hdg)*DEG, s1=Math.sin(b), c1=Math.cos(b); L(rx+s1*rr,ry-c1*rr,rx+s1*(rr+(k%3?4:7)),ry-c1*(rr+(k%3?4:7))); if(k%3===0)g.fillText('NESW'[k/3],rx+s1*(rr+14),ry-c1*(rr+14)); } }
  const toXY=(la,lo)=>{ const dd=dist(S.lat,S.lon,la,lo), b=(brg(S.lat,S.lon,la,lo)-a.hdg)*DEG; return dd>rng?null:[rx+Math.sin(b)*dd/rng*rr,ry-Math.cos(b)*dd/rng*rr]; };
  for(const ap of AIRPORTS){ if(Math.abs(ap.lat-S.lat)>0.5)continue; const p=toXY(ap.lat,ap.lon); if(p){ g.fillStyle=ap.icao===(f.to&&f.to.icao)?'#ffd166':GR; g.beginPath(); g.arc(p[0],p[1],3.5,0,Math.PI*2); g.fill(); g.fillStyle=GR; } }
  if(wp){ const dd=dist(S.lat,S.lon,wp.lat,wp.lon), b=(brg(S.lat,S.lon,wp.lat,wp.lon)-a.hdg)*DEG, k=Math.min(1,dd/rng); g.strokeStyle='#ff66d9'; g.setLineDash([4,4]); L(rx,ry,rx+Math.sin(b)*k*rr,ry-Math.cos(b)*k*rr); g.setLineDash([]); g.strokeStyle=GR; }
  g.beginPath(); g.moveTo(rx,ry-8); g.lineTo(rx+6,ry+6); g.lineTo(rx,ry+2); g.lineTo(rx-6,ry+6); g.closePath(); g.fill();
  g.textAlign='center'; g.font=`12px "B612 Mono",monospace`; g.fillText('20 NM',rx,ry+rr+14); g.shadowBlur=0; }

/* ---------------- quick-reference cards: the keys for each phase of flight ---------------- */
const QRC_ORDER=['takeoff','cruise','landing'];
function qrcData(ph){ const nu=noseUpKey(), nd=nu==='↑'?'↓':'↑', vr=S.fms&&S.fms.vr||145;
  if(ph==='explore')return {t:'EXPLORE',cols:[['FLY',[['←','Turn left'],['→','Turn right'],['↑','Climb',1],['↓','Go down']]],['SPEED',[['W','Faster',1],['S','Slower']]]],tip:'Follow the yellow arrow to the next sight. Press LAND when you want to come down.'};
  if(ph==='takeoff')return {t:'TAKEOFF',cols:[['ENGINES & CONFIG',[['F','Flaps'],['W','More thrust',1],['S','Less thrust'],['Space','Brakes',0,1]]],['FLY THE PLANE',[[nu,'Nose up',1],[nd,'Nose down'],['G','Gear up']]]],tip:`Tap <b>W</b> twice for takeoff thrust, then at ${vr} kt hold <b>${nu}</b> gently.${opt.mode==='study'?' Release the parking brake with P first.':''}`};
  if(ph==='cruise')return {t:'CRUISE',cols:[['AUTOMATION',[['A','Autopilot',1],['⇧ A','Autothrust',0,1],['T','Speed up time',1]]],['LOOK AROUND',[['C','Camera'],['L','Labels'],['Esc','Pause']]]],tip:'Autopilot on with <b>A</b> above 1,000 ft, then <b>T</b> speeds up time on long flights.'};
  return {t:'LANDING',cols:[['CONFIGURE',[['F','Flaps',1],['G','Gear down',1],['K','Speed brake']]],['TOUCHDOWN',[['S','Idle'],[nu,'Flare'],['Space','Brakes',0,1],['U','Reverse']]]],tip:`Flaps and gear down by 10 nm. Idle at 20 ft, a little <b>${nu}</b>, then hold <b>Space</b>.`}; }
function qrcPhase(){ if(opt.mode==='kids')return 'explore'; const p=S.fms&&S.fms.phase||'PREFLIGHT'; if(p==='PREFLIGHT'||p==='TAKEOFF')return 'takeoff'; if(p==='CLIMB'||p==='CRUISE')return 'cruise'; return 'landing'; }
// live weather on the briefing card: the METAR as reported, then in plain English
function qrcMetar(o){ const L=FS.lwx; if(!o.brief||!L||!L.on())return ''; const arr=opt.start==='final'||opt.start==='tod', m=arr?L.arr||L.dep:L.dep||L.arr; if(!m)return '';
  const r=arr?S.fms.arrRwy:S.fms.depRwy, rw=r&&opt.mode!=='kids'?' Runway in use: '+r.id+'.':'';
  return `<div class="tip metar"><i>WX</i><div><code>${esc(m.src==='metar'?m.raw:m.icao+' · model weather, no METAR')}</code>${esc(L.words(m))}${esc(rw)} <small>Observed ${esc(L.age(m))}.</small></div></div>`; }
function qrcShow(ph,o){ o=o||{}; const r=$('report'),c=$('reportCard'); c.className='card qrcCard'; const d=qrcData(ph);
  let hn=0; const key=([k,n,hl,w])=>`<div class="k${hl?' hl':''}" style="--n:${hl?hn++:0}"><b class="${w||k.length>2?'w':''}">${esc(k)}</b><span>${esc(n)}</span></div>`;
  const tabs=ph==='explore'?'':`<div class="tabs">${QRC_ORDER.map((p,i)=>`<button data-p="${p}" aria-pressed="${p===ph}">${i+1} ${p.toUpperCase()}</button>`).join('')}</div>`;
  c.innerHTML=`<div class="qrc"><div class="top"><div><small>QUICK REFERENCE HANDBOOK · A320NEO</small><h2>${d.t}</h2></div>${tabs||`<div class="pg">QRH ${ph==='explore'?'0.01':''}<br>REV 01</div>`}</div>
   <div class="grp">${d.cols.map(([h,ks])=>`<div class="col"><small>${h}</small><div class="kr">${ks.map(key).join('')}</div></div>`).join('')}</div>
   ${qrcMetar(o)}<div class="tip"><i>TIP</i><div>${d.tip}</div></div>
   <div class="ft"><span>${o.brief?'Any key to start':'H opens this card · any key closes'}</span><span style="display:flex;gap:8px">${o.brief?'':'<button id="qrcAll">All controls</button>'}<button class="pri" id="tkGo">${o.brief?(ph==='explore'?'FLY':'Got it'):'Close'}</button></span></div></div>`;
  r.style.display='grid'; r.classList.add('qrcOn'); if(o.pause)S.paused=true;
  const go=()=>{ r.style.display='none'; r.classList.remove('qrcOn'); c.className='card'; if(o.pause){ S.paused=false; lastStepT=performance.now(); } canvasEl.focus&&canvasEl.focus(); o.after&&o.after(); };
  $('tkGo').onclick=go; $('tkGo').focus(); $('tkGo').onkeydown=e=>{e.preventDefault();go();};
  c.querySelectorAll('.tabs button').forEach(b=>b.onclick=e=>{ e.stopPropagation(); qrcShow(b.dataset.p,o); });
  if($('qrcAll'))$('qrcAll').onclick=()=>{ go(); $('help').style.display='grid'; }; }

/* ---------------- title screen ---------------- */
function titleShow(){ document.body.classList.add('title'); if(matchMedia('(hover:none)').matches)$('titleGo').innerHTML='<span class="gt">TAP TO CONTINUE</span>'; $('title').focus({preventScroll:true});
  const fl=$('titleFlare'); let gl=false; try{ gl=FS.title3d&&FS.title3d.start($('titleGL')); }catch(e){ gl=false; }
  if(!gl){ $('title').classList.add('nogl'); fl.style.display='none'; }
  else FS.title3d.onSun=(p,w,h)=>{ fl.style.setProperty('--x',p[0]+'px'); fl.style.setProperty('--y',p[1]+'px'); fl.style.setProperty('--dx',(w/2-p[0])*2+'px'); fl.style.setProperty('--dy',(h/2-p[1])*2+'px'); };
  const go=e=>{ if(e&&e.type==='keydown'&&(e.ctrlKey||e.metaKey||e.altKey||e.key==='Tab'))return; if(e)e.preventDefault&&e.preventDefault(); document.body.classList.remove('title'); try{ FS.title3d&&FS.title3d.stop(); }catch(_){} removeEventListener('keydown',go,true); $('title').removeEventListener('click',go); depShow(); if(e&&e.stopImmediatePropagation)e.stopImmediatePropagation(); };
  addEventListener('keydown',go,true); $('title').addEventListener('click',go); }

/* ---------------- departures board (mode select) ---------------- */
const DEP=[
  {id:'free',name:'FREE FLIGHT',mode:'casual',title:'FLIGHT PLAN',txt:'PICK YOUR ROUTE, TIME OF DAY AND WEATHER.\nTIPS EXPLAIN THE COCKPIT AS YOU GO.'},
  {id:'explore',name:'EXPLORE A CITY',mode:'kids',title:'EXPLORE A CITY',txt:'START IN THE AIR OVER A CITY AND FLY\nAROUND ITS LANDMARKS. SIMPLE CONTROLS.\nYOU CAN\'T CRASH.'},
  {id:'learn',name:'LEARN TO FLY',txt:'YOUR FIRST FLIGHT IN ABOUT 3 MINUTES.\nTHE GAME SHOWS YOU EACH STEP.'},
  {id:'train',name:'TRAINING',mode:'casual',title:'TRAINING',txt:'ENGINE FIRE, REJECTED TAKEOFF AND\nGO-AROUND DRILLS. ECAM AND EICAS\nWARNINGS, INTERACTIVE CHECKLISTS.'},
  {id:'expert',name:'EXPERT',mode:'study',title:'EXPERT FLIGHT PLAN',txt:'COLD AND DARK STARTS, REAL AIRBUS\nPROCEDURES AND STRICT LIMITS.\nIN DEVELOPMENT.'},
  {id:'settings',name:'SETTINGS',txt:'SCENERY AND DISPLAY OPTIONS.'}];
let depSel=0;
function depGate(ic){ let h=0; for(const c of ic)h=(h*31+c.charCodeAt(0))%997; return 'ABCD'[h%4]+(1+h%9); }
function depClock(){ try{ return W.clock().label.toUpperCase(); }catch(e){ return '--:--'; } }
function depHHMM(add){ try{ const c=W.clock(), h=FS.tod.localHour(c.ms+add*60000,c.place); const hh=Math.floor(h+1e-6), mm=Math.floor((h-hh)*60+1e-4); return String(hh).padStart(2,'0')+':'+String(add?mm-mm%5:mm).padStart(2,'0'); }catch(e){ return '--:--'; } }
const DEP_KEY={free:['FREE_FLIGHT','FLY'],explore:['EXPLORE_CITY','FLY'],learn:['LEARN_TO_FLY','TRAIN'],train:['TRAINING','DRILLS'],expert:['EXPERT','LOCKED'],settings:['SETTINGS','MENU']};
function depRow(d,i){ const on=i===depSel, dis=d.id==='expert'&&!EXPERT_ON, k=DEP_KEY[d.id]||[d.name,''];
  return `<button class="row${on?' on':''}" data-i="${i}" ${dis?'disabled aria-disabled="true"':''} aria-current="${on}"><span>[${k[0]}]</span><small>${dis?'SOON':k[1]}</small></button>`; }
function depRender(flipI){ const r=$('depRows'); if(!r)return; if(r.children.length!==DEP.length)r.innerHTML=DEP.map(depRow).join('');
  else [...r.children].forEach((b,i)=>{ b.classList.toggle('on',i===depSel); b.setAttribute('aria-current',i===depSel); });
  const d=DEP[depSel], clk=depClock(), w=windFor(), wx=wxLabel();
  $('depClock').textContent=clk;
  $('depLog').textContent='*** A320NEO FMGS  HZ-OS V1.0 ***\n>ORIGIN '+opt.from+'  '+cityName(opt.from).toUpperCase()+'\n>WIND '+String(w.dir).padStart(3,'0')+'/'+w.spd+'KT  '+wx+'\n>PHOTOREAL CITIES  '+(document.body.classList.contains('cesium')?'ONLINE':'STANDBY')+'\n>314 LANDMARKS LOADED\n>REAL SKY / TIME OF DAY ENABLED';
  $('acars').innerHTML=`<div class="rterm"><div class="t"><span>ACARS ${String(140+depSel).padStart(4,'0')} / ${esc(clk)}</span><span>HEADING ZERO V1.0</span></div>${esc(d.txt.replace(/\n/g,' '))}<div class="go">&gt; ${d.id==='settings'?'PRESS ENTER TO OPEN':'PRESS ENTER TO BOARD'}</div></div>`;
}
// Check-in screen (after picking a mode): split-flap board with this flight BOARDING among real departures, and the boarding pass
let fidsKey='';
function fidsRender(){ const r=$('fidsRows'); if(!r||document.body.classList.contains('dep'))return; const ex=opt.mode==='kids';
  const fl=(s,n,cls)=>{ s=String(s).toUpperCase().padEnd(n).slice(0,n); let o=''; for(let k=0;k<n;k++){ const c=s[k]; o+=`<span class="ch" style="--d:${k*22}ms">${c===' '?'&#160;':esc(c)}</span>`; } return `<span class="fl">${o}</span>`; };
  const from=AIRPORTS.find(a=>a.icao===opt.from)||{lat:0,lon:0}; let h=0; for(const c of opt.from)h=(h*31+c.charCodeAt(0))%9973;
  const others=AIRPORTS.filter(a=>a.icao!==opt.from&&a.icao!==opt.to).map(a=>[a,(a.icao.charCodeAt(1)*7+a.icao.charCodeAt(3)*13+h)%97]).sort((x,y)=>x[1]-y[1]).slice(0,4).map(x=>x[0]);
  const me={t:depHHMM(10),n:ex?'SIGHTSEEING':cityName(opt.to),f:'HZ'+String(1+h%899).padStart(3,'0'),g:depGate(opt.from+opt.to),st:'BOARDING',me:1};
  const rows=[me,...others.map((a,i)=>({t:depHHMM(25+i*15),n:cityName(a.icao),f:['QF','VA','SQ','NZ','CX','EK','JL','UA'][(h+i)%8]+(100+(h*7+i*131)%800),g:'ABCD'[(h+i+1)%4]+(1+(h+i*3)%9),st:['ON TIME','ON TIME','DELAYED','GO TO GATE'][(h+i)%4]}))];
  const key=rows.map(x=>x.n+x.st).join(); const flip=key!==fidsKey; fidsKey=key;
  r.innerHTML=rows.map(x=>`<div class="row${x.me?' on':''}"><i class="ar"></i><div>${fl(x.t,5)}</div><div>${fl(x.n,13)}</div><div class="gt">${fl(x.g,2)}</div><div class="st ${x.st==='BOARDING'?'go':x.st==='DELAYED'?'':''}">${fl(x.st,10)}</div></div>`).join('');
  if(flip)[...r.children].forEach(c=>c.classList.add('flip'));
  $('fidsClock').textContent=cityName(opt.from).toUpperCase()+' · '+depClock(); $('fidsNote').textContent=me.f+' · '+(ex?'SCENIC FLIGHT':'A320NEO')+' · CHECK-IN OPEN';
  const w=windFor(), wx=wxLabel();
  $('stubFrom').textContent=opt.from; $('stubTime').textContent=me.t;
  if(ex){ // Explore: a scenic tour pass, not an airport-to-the-same-airport ticket
    const cl=Math.cos(from.lat*DEG), n=((FS.landmarks&&FS.landmarks.list)||[]).filter(l=>{ const dy=(l.lat-from.lat)*110.95, dx=(l.lon-from.lon)*111.32*cl; return dx*dx+dy*dy<60*60; }).length;
    $('stubFrom').textContent='HDGZ'; $('stubL2').textContent='TOUR'; $('stubTo').textContent=cityName(opt.from).toUpperCase().slice(0,11); $('stubL3').textContent='SIGHTS'; $('stubGate').textContent=String(n||'-');
    $('stubWx').textContent=me.f+' · SCENIC FLIGHT · 1,500 FT · '+wx; }
  else { $('stubL2').textContent='TO'; $('stubTo').textContent=opt.to; $('stubL3').textContent='GATE'; $('stubGate').textContent=me.g; $('stubWx').textContent=me.f+' · '+String(w.dir).padStart(3,'0')+'/'+w.spd+'KT · '+wx; } }
function depMove(dir){ let i=depSel; for(let n=0;n<DEP.length;n++){ i=(i+dir+DEP.length)%DEP.length; if(!(DEP[i].id==='expert'&&!EXPERT_ON))break; } if(i!==depSel){ depSel=i; depRender(); FS.audio&&FS.audio.click&&FS.audio.click(); } }
function depShow(){ document.body.classList.add('dep'); dep3dOn(true); $('setPanel').classList.remove('open'); $('dep').classList.remove('set'); $('board').style.display=''; const m=opt.train?DEP.findIndex(d=>d.id==='train'):DEP.findIndex(d=>d.mode===opt.mode); if(m>=0&&!(DEP[m].id==='expert'&&!EXPERT_ON))depSel=m; depRender(); const b=$('depRows').children[depSel]; b&&b.focus({preventScroll:true}); }
function depHide(){ document.body.classList.remove('dep'); dep3dOn(false); }
function dep3dOn(on){ $('dep').classList.add('live'); }
function depBoard(i){ const d=DEP[i]; if(!d||(d.id==='expert'&&!EXPERT_ON))return;
  if(d.id==='settings'){ setOpen(); return; }
  if(d.id==='learn'){ depHide(); TUT.startLesson(0); return; }
  opt.train=d.id==='train'?(opt.trainPick||'fire'):null; trStage=null; if(opt.train){ opt.to=opt.from; opt.arrRwy=opt.depRwy; }
  opt.mode=d.mode; $('planTitle').textContent=d.title; document.querySelectorAll('#modeSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===opt.mode)); simpleUI(); preview(); depHide(); fidsRender(); $('planBack').focus(); }
function depBind(){ const sr=$('sceneryRow'); if(sr)$('setHidden').appendChild(sr);
  $('depRows').addEventListener('click',e=>{ const b=e.target.closest('.row'); if(!b||b.disabled)return; depSel=+b.dataset.i; depBoard(depSel); });
  $('depRows').addEventListener('mouseover',e=>{ const b=e.target.closest('.row'); if(!b||b.disabled||+b.dataset.i===depSel)return; const o=depSel; depSel=+b.dataset.i; depRender([o,depSel]); });
  $('planBack').onclick=depShow; setBind();
  window.addEventListener('keydown',e=>{ if(state!=='menu'||$('kidMap').style.display==='flex'||$('report').style.display==='grid')return;
    if(document.body.classList.contains('dep')){ if($('setPanel').classList.contains('open')){ setKey(e); return; }
      if(e.code==='ArrowDown'||e.code==='ArrowUp'){ e.preventDefault(); depMove(e.code==='ArrowDown'?1:-1); const b=$('depRows').children[depSel]; b&&b.focus({preventScroll:true}); }
      else if(e.code==='Enter'||e.code==='NumpadEnter'){ e.preventDefault(); depBoard(depSel); } return; }
    if(e.code==='Escape'&&!(e.target&&e.target.tagName==='SELECT')){ e.preventDefault(); depShow(); } });
  setInterval(()=>{ if(document.body.classList.contains('dep')&&state==='menu')depRender(); },20000); }

/* ---------------- settings ---------------- */
const SET_TABS=['GAMEPLAY','CONTROLS','DISPLAY','AUDIO'];
const SET=[
  {t:0,k:'wx',n:'Wind',o:[['calm','Calm'],['light','Light wind'],['moderate','15 kt crosswind'],['strong','Gusty 25 kt']],h:'Wind for Free Flight. Runways are picked to face into the wind. Clouds and rain are under Weather, next to the time of day.'},
  {t:0,k:'start',n:'Free Flight start',o:[['runway','On the runway'],['cold','Cold and dark'],['tod','Top of descent'],['final','12 nm final']],h:'Where a Free Flight begins. Cold and dark means switching everything on yourself.'},
  {t:0,k:'fullCockpit',n:'Cockpit switches',o:[[false,'Only what you need'],[true,'All switches']],h:'Hide switches you never need in Casual, or show the whole flight deck.'},
  {t:1,k:'realStick',n:'Pitch keys',o:[[false,'↑ = nose up'],[true,'↓ = nose up']],h:'<b>↓ = nose up</b> works like a real sidestick or joystick: pull back to climb. Expert always uses it.'},
  {t:1,k:'keys',n:'All keyboard controls',o:[[0,'Press H in flight']],h:'W / S thrust, arrows to fly, F / V flaps, G gear, Space brakes, C camera, Esc pause.'},
  {t:2,k:'scenery',n:'Scenery',o:[['real','Photoreal 3D cities'],['osm','Satellite + simple 3D'],['classic','Classic, lighter']],h:'<b>Photoreal</b> shows real 3D cities from Google. Classic is lighter, for older computers.'},
  {t:2,k:'lmLabels',n:'Landmark labels',o:[[true,'On'],[false,'Off']],h:'Names floating over famous landmarks. L switches them in flight.'},
  {t:3,k:'vol',n:'Volume',bar:true,h:'Engine, wind and cockpit sounds.'},
  {t:3,k:'atc',n:'Air traffic control',o:[['voice','Voices and text'],['text','Text only'],['off','Off']],h:'Controllers and your first officer talk you through the flight on the radio: clearance, takeoff, handoffs, descent, approach and landing, with the real station names, frequencies and runway. <b>Text only</b> shows the calls without speaking them.'}];
const SD={tab:0,row:0,d:{}};
function setVals(){ const sc=$('scenery'); return {wx:opt.wx,start:opt.start,fullCockpit:!!opt.fullCockpit,realStick:!!opt.realStick,keys:0,scenery:sc?sc.value:'real',lmLabels:opt.lmLabels!==false,vol:opt.vol==null?100:opt.vol,atc:opt.atc||'voice'}; }
function setRowsOf(t){ return SET.filter(r=>r.t===t); }
const SET_IC={wx:'<path d="M18 46h30a10 10 0 0 0 0-20 14 14 0 0 0-27-3A11 11 0 0 0 18 46z"/><path d="M22 54l-3 5M32 54l-3 5M42 54l-3 5"/>',
  start:'<path d="M26 60l6-56M38 60l-6-56"/><path d="M32 52v-6M32 38v-6M32 24v-6M32 12v-4"/>',
  fullCockpit:'<rect x="8" y="14" width="48" height="36" rx="3"/><circle cx="20" cy="26" r="4"/><circle cx="32" cy="26" r="4"/><circle cx="44" cy="26" r="4"/><path d="M16 40h8M28 40h8M40 40h8"/>',
  realStick:'<path d="M32 40V14"/><rect x="26" y="6" width="12" height="12" rx="4"/><path d="M14 56h36l-4-16H18z"/>',
  keys:'<rect x="6" y="18" width="52" height="30" rx="3"/><path d="M14 27h4M24 27h4M34 27h4M44 27h6M14 36h4M24 36h16M46 36h4"/>',
  scenery:'<path d="M6 56h52"/><path d="M12 56V30h10v26M26 56V16h12v40M42 56V26h10v30"/><path d="M30 22h4M30 30h4M30 38h4"/>',
  lmLabels:'<path d="M32 58s16-16 16-30a16 16 0 0 0-32 0c0 14 16 30 16 30z"/><circle cx="32" cy="28" r="6"/>',
  atc:'<path d="M14 34a18 18 0 0 1 36 0"/><rect x="8" y="32" width="10" height="16" rx="3"/><rect x="46" y="32" width="10" height="16" rx="3"/><path d="M50 48c0 8-8 10-16 10"/>',
  vol:'<path d="M10 26h10l14-12v36L20 38H10z"/><path d="M42 24a12 12 0 0 1 0 16M48 18a20 20 0 0 1 0 28"/>'};
function setRender(){ const P=$('setPanel'); P.className='open tab'+SD.tab+(SD.anim?' anim':'');
  $('setTabs').innerHTML=SET_TABS.map((n,i)=>`<button role="tab" aria-selected="${i===SD.tab}" data-t="${i}">${n}</button>`).join('');
  const rows=setRowsOf(SD.tab); SD.row=clamp(SD.row,0,rows.length-1);
  $('setRows').innerHTML=rows.map((r,i)=>{ const v=SD.d[r.k];
    const oi=r.o?Math.max(0,r.o.findIndex(o=>o[0]===v)):0, pips=r.o&&r.o.length>1?`<span class="pips">${r.o.map((o,j)=>`<i class="${j===oi?'on':''}"></i>`).join('')}</span>`:'';
    const ctl=r.bar?`<div class="bar"><input type="range" min="0" max="100" step="5" value="${v}" style="--v:${v}" aria-label="${r.n}" data-k="${r.k}"><span>${v}</span></div>`
      :r.o.length===1?`<div class="sel"><span class="v"><b>${esc(r.o[0][1])}</b></span></div>`:`<div class="sel"><button aria-label="Previous" data-k="${r.k}" data-d="-1">◀</button><span class="v"><b>${esc(r.o[oi][1])}</b>${pips}</span><button aria-label="Next" data-k="${r.k}" data-d="1">▶</button></div>`;
    return `<div class="srow${i===SD.row?' on':''}" data-i="${i}" style="--i:${i}"><div class="n">${esc(r.n)}</div>${ctl}</div>`; }).join('');
  const r=rows[SD.row]; $('setAboutT').textContent=r?r.n:''; $('setHelp').innerHTML=r?r.h:''; $('setIc').innerHTML=r?`<svg viewBox="0 0 64 64">${SET_IC[r.k]||''}</svg>`:'';
  $('setCur').innerHTML=r&&r.o&&r.o.length>1?r.o.map(o=>`<div class="${o[0]===SD.d[r.k]?'on':''}">${esc(o[1])}</div>`).join(''):r&&r.bar?`<div class="on">${SD.d[r.k]}%</div>`:''; }
function setStep(k,d){ const r=SET.find(x=>x.k===k); if(!r||(r.o&&r.o.length<2))return; if(r.bar){ SD.d[k]=clamp(SD.d[k]+d*10,0,100); } else { const i=r.o.findIndex(o=>o[0]===SD.d[k]); SD.d[k]=r.o[(i+d+r.o.length)%r.o.length][0]; } setRender(); }
function setOpen(){ SD.anim=true; clearTimeout(SD.at); SD.at=setTimeout(()=>{ SD.anim=false; $('setPanel').classList.remove('anim'); },900); SD.d=setVals(); SD.tab=0; SD.row=0; $('dep').classList.add('set'); $('board').style.display='none'; todRender($('todSet'),false); wxRender($('wxSet'),false); setRender(); const b=$('setTabs').children[0]; b&&b.focus(); }
function setApply(){ const d=SD.d; let wx=opt.wx!==d.wx; opt.wx=d.wx; opt.start=d.start; opt.realStick=d.realStick; opt.lmLabels=d.lmLabels; lmLabelsOn=d.lmLabels; opt.vol=d.vol; opt.atc=d.atc; if(FS.atc&&d.atc==='off')FS.atc.stop(); if(AU.master)AU.master.gain.value=0.6*d.vol/100;
  if(!!opt.fullCockpit!==d.fullCockpit){ opt.fullCockpit=d.fullCockpit; try{cockpitSimplify();}catch(e){} }
  $('start').value=opt.start; $('wx').value=opt.wx; if(wx)fillRwys(true);
  const sc=$('scenery'); if(sc&&sc.value!==d.scenery&&!sc.querySelector(`option[value=${d.scenery}]`).disabled){ sc.value=d.scenery; sc.onchange&&sc.onchange(); }
  preview(); depShow(); }
function setKey(e){ const rows=setRowsOf(SD.tab); if(e.target&&e.target.type==='range'&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))return;
  if(e.code==='Escape'){ e.preventDefault(); depShow(); }
  else if(e.code==='ArrowDown'||e.code==='ArrowUp'){ e.preventDefault(); SD.row=clamp(SD.row+(e.code==='ArrowDown'?1:-1),0,rows.length-1); setRender(); }
  else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){ e.preventDefault(); const r=rows[SD.row]; if(r)setStep(r.k,e.code==='ArrowRight'?1:-1); }
  else if(e.code==='KeyR'){ e.preventDefault(); $('setReset').click(); }
  else if(e.code==='KeyQ'||e.code==='KeyE'){ e.preventDefault(); SD.tab=(SD.tab+(e.code==='KeyE'?1:3))%4; SD.row=0; setRender(); }
  else if(e.code==='Enter'&&!(e.target&&e.target.tagName==='BUTTON')){ e.preventDefault(); setApply(); } }
function setBind(){ const P=$('setPanel');
  $('setTabs').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b)return; SD.tab=+b.dataset.t; SD.row=0; setRender(); });
  $('setRows').addEventListener('click',e=>{ const row=e.target.closest('.srow'); if(row){ SD.row=+row.dataset.i; } const b=e.target.closest('button[data-k]'); if(b)setStep(b.dataset.k,+b.dataset.d); else if(row&&!e.target.closest('input'))setRender(); });
  $('setRows').addEventListener('input',e=>{ if(e.target.dataset.k){ SD.d[e.target.dataset.k]=+e.target.value; const sp=e.target.nextElementSibling; if(sp)sp.textContent=e.target.value; e.target.style.setProperty('--v',e.target.value); const c=$('setCur'); if(c)c.innerHTML=`<div class="on">${e.target.value}%</div>`; } });
  $('setReset').onclick=()=>{ SD.d={wx:'calm',start:'runway',fullCockpit:false,realStick:false,keys:0,scenery:'real',lmLabels:true,vol:100,atc:'voice'}; opt.tod='day'; todApply(false); setRender(); };
  $('setBack').onclick=depShow; $('setApply').onclick=setApply; }

/* ---------------- route map (Explore city pick and Free Flight From/To) ---------------- */
const RM={open:false,mode:'route',z:1,tx:0,ty:0,sel:null,hover:null,lmN:null,back:null};
const RMW=2048,RMH=1024;
function rmLm(ic){ if(!RM.lmN){ RM.lmN={}; const L=(FS.landmarks&&FS.landmarks.list)||[]; for(const a of AIRPORTS){ let n=0; for(const l of L){ if(Math.abs(l.lat-a.lat)<0.6&&Math.abs(l.lon-a.lon)<0.8&&dist(a.lat,a.lon,l.lat,l.lon)<40000)n++; } RM.lmN[a.icao]=n; } } return RM.lmN[ic]||0; }
function rmApts(){ return RM.mode==='explore'?KAPT():AIRPORTS.filter(a=>sim.APT[a.icao]); }
function rmXY(lat,lon){ return [(lon+180)/360*RMW,(90-lat)/180*RMH]; }
function rmZmin(){ const vp=$('rmVp'); return Math.max(vp.clientHeight/(RMH*138/180),vp.clientWidth/(RMW*1.6)); }
function rmClamp(){ const vp=$('rmVp'), z=RM.z, W2=RMW*z; RM.tx=((RM.tx%W2)-W2)%W2; if(RM.tx>0)RM.tx-=W2;
  const top=-(90-82)/180*RMH*z, bot=-(90+56)/180*RMH*z+vp.clientHeight; RM.ty=Math.min(top,Math.max(bot,RM.ty)); if(bot>top)RM.ty=(top+bot)/2; }
function rmZoomAt(nz,cx,cy){ const zmin=rmZmin(); nz=clamp(nz,zmin,zmin*5); const k=nz/RM.z; RM.tx=cx-(cx-RM.tx)*k; RM.ty=cy-(cy-RM.ty)*k; RM.z=nz; rmClamp(); $('rmZoom').value=Math.round(Math.log(RM.z/zmin)/Math.log(5)*100); rmDraw(); }
function rmCenter(lat,lon){ const vp=$('rmVp'); const [x,y]=rmXY(lat,lon); RM.tx=vp.clientWidth/2-x*RM.z; RM.ty=vp.clientHeight/2-y*RM.z; rmClamp(); }
function rmScreen(lat,lon){ const [x,y]=rmXY(lat,lon); const vp=$('rmVp'), W2=RMW*RM.z; let sx=RM.tx+x*RM.z; while(sx<-40)sx+=W2; while(sx>vp.clientWidth+40+W2)sx-=W2; return [sx,RM.ty+y*RM.z]; }
function rmGC(a,b,n){ const R=Math.PI/180, v=(la,lo)=>[Math.cos(la*R)*Math.cos(lo*R),Math.cos(la*R)*Math.sin(lo*R),Math.sin(la*R)];
  const p=v(a.lat,a.lon), q=v(b.lat,b.lon); const d=Math.acos(clamp(p[0]*q[0]+p[1]*q[1]+p[2]*q[2],-1,1)); const out=[]; let prev=null;
  for(let i=0;i<=n;i++){ const t=i/n; let A=1-t,B=t; if(d>1e-6){ A=Math.sin((1-t)*d)/Math.sin(d); B=Math.sin(t*d)/Math.sin(d); }
    const x=A*p[0]+B*q[0], y=A*p[1]+B*q[1], z=A*p[2]+B*q[2]; let lon=Math.atan2(y,x)/R; const lat=Math.atan2(z,Math.hypot(x,y))/R;
    if(prev!=null){ while(lon-prev>180)lon-=360; while(lon-prev<-180)lon+=360; } prev=lon; out.push([lat,lon]); } return out; }
function rmDraw(){ if(!RM.open)return; const vp=$('rmVp'), z=RM.z, W2=RMW*z, w=vp.clientWidth;
  $('rmWorld').style.transform=`translate(${RM.tx}px,${RM.ty}px) scale(${z})`;
  const zl=Math.log(z/rmZmin())/Math.log(5); let h='', lb=''; const boxes=[];
  const list=rmApts().map(a=>{ const lm=rmLm(a.icao)>=3; const cls=a.icao===opt.from?'from':RM.mode==='route'&&a.icao===opt.to?'to':lm?'lmk':''; return {a,lm,cls,pr:cls==='from'||cls==='to'?0:lm?1:2}; }).sort((p,q)=>p.pr-q.pr);
  for(const {a,lm,cls,pr} of list){ const [x,y]=rmXY(a.lat,a.lon); for(let k=-1;k<=1;k++){ const sx=RM.tx+(x+k*RMW)*z, sy=RM.ty+y*z; if(sx<-30||sx>w+30)continue;
      h=`<button class="pin ${cls}" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px" data-ic="${a.icao}" aria-label="${esc(cityName(a.icao))} ${a.icao}"></button>`+h;
      if(pr===0||(pr===1&&zl>0.2)||zl>0.55){ const nm=cityName(a.icao), bw=nm.length*6.6+46, bx=sx+8, by=sy-8;
        if(pr===0||!boxes.some(b=>bx<b[0]+b[2]&&bx+bw>b[0]&&by<b[1]+16&&by+16>b[1])){ boxes.push([bx,by,bw]); lb+=`<div class="lbl" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px">${esc(nm)}<i>${a.icao}</i></div>`; } } } }
  h+=lb;
  $('rmPins').innerHTML=h;
  let sv=''; if(RM.mode==='route'&&opt.from!==opt.to&&sim.APT[opt.from]&&sim.APT[opt.to]){ const A=AIRPORTS.find(x=>x.icao===opt.from), B=AIRPORTS.find(x=>x.icao===opt.to);
    const pts=rmGC(A,B,72).map(([la,lo])=>[RM.tx+(lo+180)/360*W2,RM.ty+(90-la)/180*RMH*z]); const mi=36, m0=pts[mi], m1=pts[mi+1], ang=Math.atan2(m1[1]-m0[1],m1[0]-m0[0])*180/Math.PI+90;
    for(let k=-1;k<=1;k++){ const off=k*W2, d='M'+pts.map(p=>(p[0]+off).toFixed(1)+','+p[1].toFixed(1)).join(' L');
      sv+=`<path class="glow" d="${d}" fill="none" stroke="rgba(255,209,102,.55)" stroke-width="7"/><path d="${d}" fill="none" stroke="rgba(10,14,24,.6)" stroke-width="4"/><path class="dash" d="${d}" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-dasharray="9 4" stroke-linecap="round"/>`
        +`<g transform="translate(${(m0[0]+off).toFixed(1)},${m0[1].toFixed(1)}) rotate(${ang.toFixed(1)}) scale(1.15)"><path d="M0-10.5c.8 0 1.3.9 1.3 2v5.4l8.4 4.7v2L1.3 1.1V6l2.4 1.8v1.6L0 8.5l-3.7.9V7.8L-1.3 6V1.1l-8.4 2.5v-2l8.4-4.7v-5.4c0-1.1.5-2 1.3-2z" fill="#fff" stroke="#0b1424" stroke-width="1"/></g>`; } }
  $('rmSvg').innerHTML=sv; rmCardPos(); rmSummary(); }
function rmSummary(){ const r=$('rmRoute'); if(RM.mode==='explore'){ r.textContent='EXPLORE '+cityName(opt.from).toUpperCase()+'  '+opt.from; return; }
  if(opt.from===opt.to){ r.textContent='FROM '+opt.from+'  ·  PICK A DESTINATION'; return; }
  const A=sim.APT[opt.from], B=sim.APT[opt.to]; const nm=A&&B?Math.round(dist(A.lat,A.lon,B.lat,B.lon)/1852):0; r.textContent=opt.from+' → '+opt.to+'  ·  '+nm.toLocaleString('en-AU')+' NM'; }
function rmCard(ic){ const a=AIRPORTS.find(x=>x.icao===ic), c=$('rmCard'); if(!a){ c.classList.remove('show'); RM.sel=null; return; } RM.sel=ic;
  const n=rmLm(ic), T=FS.tod; let lt=''; try{ lt=T.fmt(W.time.ms,T.place(T.nearest(a.lat,a.lon))); }catch(e){}
  const rw=(sim.APT[ic]&&sim.APT[ic].ends||[]).map(e=>e.id); const pairs=[]; for(const id of rw){ if(!pairs.some(p=>p.includes(id)))pairs.push(id); }
  const btns=RM.mode==='explore'?`<button class="pri" data-act="exp">Explore here</button>`:`<button class="pri" data-act="from">Fly from here</button><button data-act="to" ${ic===opt.from?'disabled':''}>Fly to here</button>`;
  c.innerHTML=`<div class="h"><b>${esc(cityName(ic))}</b><span>${ic}${a.iata?' / '+esc(a.iata):''}</span></div><p>${n?n+' landmark'+(n>1?'s':'')+' nearby':'Airport'}</p><div class="m">RWY ${esc(rw.slice(0,6).join(' · '))}${lt?'<br>LOCAL '+esc(lt.toUpperCase()):''}</div><div class="bt">${btns}</div>`;
  c.classList.add('show'); rmCardPos(); }
function rmCardPos(){ const c=$('rmCard'); if(!RM.sel||!c.classList.contains('show'))return; const a=AIRPORTS.find(x=>x.icao===RM.sel); const vp=$('rmVp'); let [sx,sy]=rmScreen(a.lat,a.lon);
  let x=sx+18, y=sy-c.offsetHeight-14; if(x+c.offsetWidth>vp.clientWidth-64)x=sx-c.offsetWidth-18; if(y<8)y=sy+18; c.style.left=Math.max(8,x)+'px'; c.style.top=Math.min(vp.clientHeight-c.offsetHeight-8,y)+'px'; }
function rmImg(src){ return new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; }); }
// The route map: 4K day imagery, terrain shading from the bump map, and the real day/night line with city lights.
async function rmPaint(){ const key=Math.floor((W.time&&W.time.ms||Date.now())/600000); if(RM.painted===key)return; RM.painted=key;
  const c0=$('rmC0'), c1=$('rmC1'), D=matchMedia('(pointer:coarse)').matches?2048:4096;
  try{ const [day,night,brc]=await Promise.all(['day.jpg','night.jpg','brc.jpg'].map(f=>rmImg('scenery/earth/'+f)));
    const w=2048,h=1024, cv=()=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c.getContext('2d',{willReadFrequently:true}); };
    const gn=cv(); gn.drawImage(night,0,0,w,h); const N=gn.getImageData(0,0,w,h).data; const gb=cv(); gb.drawImage(brc,0,0,w,h); const B=gb.getImageData(0,0,w,h).data;
    const mulC=cv(), addC=cv(), M=mulC.createImageData(w,h), A=addC.createImageData(w,h), md=M.data, ad=A.data;
    const t=new Date(W.time&&W.time.ms||Date.now()), doy=(t-Date.UTC(t.getUTCFullYear(),0,0))/864e5, R=Math.PI/180;
    const dec=-23.44*Math.cos(2*Math.PI/365*(doy+10))*R, sl=(-15*(t.getUTCHours()+t.getUTCMinutes()/60-12))*R, sd=Math.sin(dec), cd=Math.cos(dec);
    const cosL=new Float32Array(w); for(let x=0;x<w;x++)cosL[x]=Math.cos(((x+.5)/w*360-180)*R-sl);
    for(let y=0;y<h;y++){ const la=(90-(y+.5)/h*180)*R, sp=Math.sin(la)*sd, cp=Math.cos(la)*cd, yu=Math.max(0,y-1)*w, yd=Math.min(h-1,y+1)*w;
      for(let x=0;x<w;x++){ const i=(y*w+x)*4, xl=(x+w-1)%w, xr=(x+1)%w;
        const gx=B[(y*w+xr)*4]-B[(y*w+xl)*4], gy=B[(yd+x)*4]-B[(yu+x)*4]; let sh=0.9+(-gx-gy)*0.012; sh=sh<0.5?0.5:sh>1?1:sh;
        const cz=sp+cp*cosL[x]; let n=(0.08-cz)/0.2; n=n<0?0:n>1?1:n; n=n*n*(3-2*n);
        const dk=1-n*0.7; md[i]=Math.min(255,255*sh*dk*(1-n*0.25)); md[i+1]=Math.min(255,255*sh*dk*(1-n*0.12)); md[i+2]=Math.min(255,255*sh*dk); md[i+3]=255;
        ad[i]=N[i]*n*1.3; ad[i+1]=N[i+1]*n*1.1; ad[i+2]=N[i+2]*n*0.8; ad[i+3]=255; } }
    mulC.putImageData(M,0,0); addC.putImageData(A,0,0);
    c0.width=D; c0.height=D/2; const g=c0.getContext('2d'); g.drawImage(day,0,0,D,D/2);
    g.globalCompositeOperation='multiply'; g.drawImage(mulC.canvas,0,0,D,D/2);
    g.globalCompositeOperation='lighter'; g.drawImage(addC.canvas,0,0,D,D/2); g.globalCompositeOperation='source-over';
    g.strokeStyle='rgba(160,200,255,.12)'; g.lineWidth=D/2048; for(let lo=-180;lo<=180;lo+=15){ const x=(lo+180)/360*D; g.beginPath(); g.moveTo(x,0); g.lineTo(x,D/2); g.stroke(); } for(let la=-75;la<=75;la+=15){ const y=(90-la)/180*D/2; g.beginPath(); g.moveTo(0,y); g.lineTo(D,y); g.stroke(); }
  }catch(e){ console.warn('map imagery failed, using the basic map',e); const im=await rmImg('scenery/atmos.jpg').catch(()=>null); c0.width=2048; c0.height=1024; if(im)c0.getContext('2d').drawImage(im,0,0); }
  c1.width=c0.width; c1.height=c0.height; c1.getContext('2d').drawImage(c0,0,0); }
function rmOpen(mode){ rmPaint(); RM.mode=mode; RM.back={from:opt.from,to:opt.to,kidFree:opt.kidFree}; RM.open=true; $('rmap').classList.add('open'); $('rmLegRoute').style.display=mode==='route'?'':'none';
  $('rmMsg').textContent=mode==='explore'?'PICK THE CITY YOU WANT TO EXPLORE':'PICK WHERE YOU FLY FROM AND TO';
  try{ $('rmClock').textContent='UTC '+new Date(W.time.ms).toISOString().slice(11,16); }catch(e){}
  RM.z=rmZmin()*1.6; const A=sim.APT[opt.from]; if(A)rmCenter(A.lat,A.lon); $('rmCard').classList.remove('show'); RM.sel=null; rmZoomAt(RM.z,0,0); $('rmDone').focus(); }
function rmClose(ok){ RM.open=false; $('rmap').classList.remove('open'); $('rmCard').classList.remove('show');
  if(!ok&&RM.back){ opt.from=RM.back.from; opt.to=RM.back.to; opt.kidFree=RM.back.kidFree; }
  if(RM.mode==='explore'){ opt.kidFree=true; opt.to=opt.from; opt.depRwy=null; opt.arrRwy=null; fillRwys(); kidTripUI(); preview(); }
  else { if(ok&&opt.to===opt.from){ opt.to=opt.from==='YMML'?'YSSY':'YMML'; } $('from').value=opt.from; $('to').value=opt.to; opt.depRwy=null; opt.arrRwy=null; fillRwys(); preview(); }
  $(RM.mode==='explore'?'kidMapBtn':'mapBtn').focus(); }
function rmAct(act){ const ic=RM.sel; if(!ic)return;
  if(act==='exp'){ opt.from=ic; opt.to=ic; rmDraw(); rmClose(true); return; }
  if(act==='from'){ opt.from=ic; if(opt.to===ic)opt.to=opt.from; }
  if(act==='to'&&ic!==opt.from)opt.to=ic; $('rmCard').classList.remove('show'); RM.sel=null; rmDraw(); }
function rmBind(){ const vp=$('rmVp'); let drag=null, moved=0;
  vp.addEventListener('pointerdown',e=>{ if(e.target.closest('.card,.zm'))return; drag={x:e.clientX,y:e.clientY,tx:RM.tx,ty:RM.ty}; moved=0; vp.setPointerCapture(e.pointerId); vp.classList.add('drag'); });
  vp.addEventListener('pointermove',e=>{ if(drag){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; moved=Math.max(moved,Math.abs(dx)+Math.abs(dy)); if(moved>4){ RM.tx=drag.tx+dx; RM.ty=drag.ty+dy; rmClamp(); rmDraw(); } return; }
    const p=e.target.closest('.pin'); if(p&&matchMedia('(hover:hover)').matches&&p.dataset.ic!==RM.sel)rmCard(p.dataset.ic); });
  vp.addEventListener('pointerup',e=>{ vp.classList.remove('drag'); const d=drag; drag=null; if(!d||moved>4)return; const el=document.elementFromPoint(e.clientX,e.clientY); const p=el&&el.closest('.pin'); if(p){ rmCard(p.dataset.ic); } else if(!(el&&el.closest('.card,.zm'))){ $('rmCard').classList.remove('show'); RM.sel=null; } });
  vp.addEventListener('wheel',e=>{ e.preventDefault(); const r=vp.getBoundingClientRect(); rmZoomAt(RM.z*Math.exp(-e.deltaY*0.0015),e.clientX-r.left,e.clientY-r.top); },{passive:false});
  $('rmZoom').oninput=()=>{ const zmin=rmZmin(); rmZoomAt(zmin*Math.pow(5,$('rmZoom').value/100),vp.clientWidth/2,vp.clientHeight/2); };
  $('rmIn').onclick=()=>rmZoomAt(RM.z*1.4,vp.clientWidth/2,vp.clientHeight/2); $('rmOut').onclick=()=>rmZoomAt(RM.z/1.4,vp.clientWidth/2,vp.clientHeight/2);
  $('rmCard').addEventListener('click',e=>{ const b=e.target.closest('button'); if(b)rmAct(b.dataset.act); });
  $('rmBack').onclick=()=>rmClose(false); $('rmDone').onclick=()=>rmClose(true);
  $('mapBtn').onclick=()=>rmOpen('route'); $('kidMapBtn').onclick=()=>rmOpen('explore');
  window.addEventListener('keydown',e=>{ if(!RM.open)return; if(e.code==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); if(RM.sel){ $('rmCard').classList.remove('show'); RM.sel=null; } else rmClose(false); } },true);
  window.addEventListener('resize',()=>{ if(RM.open){ rmZoomAt(RM.z,0,0); } }); }

/* ---------------- boot ---------------- */
function boot(){
  if(!window.THREE){ FS.load.fail('The 3D library didn\u2019t download. Check your connection, then reload.'); return; }
  FS.terrain.initP=FS.terrain.init(); FS.terrain.initP.then(()=>{ if(state==='menu')preview(); });
  W.init(canvasEl); FS.nav&&FS.nav.init(); FS.gauges&&FS.gauges.init(); camera=new THREE.PerspectiveCamera(60,window.innerWidth/window.innerHeight,0.02,600000); FS.camera=camera; $('ctlHL')&&$('ctlHL').addEventListener('click',hlClick);
  FS.train&&FS.train.bind({setThr,engageAP,toast,report:trReport,focus:()=>canvasEl.focus&&canvasEl.focus(),again:()=>{ trStage=null; startFlightNow(); },final:()=>{ trStage='return'; startFlightNow(); },toMenu});
  buildMenu(); preview();
  cockpitRoot=FS.cockpit.build(); W.aircraft.add(cockpitRoot); cockpitRoot.position.set(0,1.0,-14.8);
  kidBind(); flyPadBind(); $('tutBtn').onclick=()=>TUT.startLesson(0); depBind(); rmBind(); const skip=/[?&]notitle\b/.test(location.search); FS.load.done(skip?depShow:titleShow,skip);
  requestAnimationFrame(frame);
}
FS.dbg={opt,liveWx,summary,rwyMan,startFlight,setView,fillRwys,simpleUI,TUT,kidLand,kidGo,LG,get state(){return state;},get view(){return view;},chase,get head(){return head;}};
(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(boot,boot).catch(e=>{ FS.load.fail('The game couldn\u2019t start its 3D graphics. Reload, or try another browser.'); throw e; });
})();
