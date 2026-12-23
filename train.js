/* Heading Zero: Training. Scripted failures (engine fire after V1, rejected takeoff, go-around) with
   Airbus ECAM / Boeing EICAS warnings and interactive checklists. Each step ticks itself when the pilot
   does it in the cockpit (thrust levers, gear, flaps, keys) or from the checklist panel (click or Enter).
   Wording follows the Airbus ECAM and Boeing non-normal checklist style, simplified for the game. */
(function(){
'use strict';
const sim=FS.sim, S=FS.S; const {FT,clamp}=sim;
const T=FS.train={};
const H={}; T.bind=h=>Object.assign(H,h); // main.js hooks: setThr, engageAP, toast, esc, report, again, toMenu, final
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const boe=()=>sim.AC.maker==='Boeing';
const four=()=>sim.AC.id==='A388'||sim.AC.id==='B748';
const is737=()=>sim.AC.id==='B738';
const agl=()=>S.d?S.d.ra/FT:0;
const mmss=s=>{ s=Math.max(0,Math.round(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };

T.SCEN=[
  {id:'fire',name:'Engine fire after V1',start:'runway',
   txt:'Take off as normal. Just after V1 an engine catches fire. Keep going, climb to 400 ft, then run the fire drill.'},
  {id:'rto',name:'Rejected takeoff',start:'runway',
   txt:'An engine fails during the takeoff roll, below V1. Stop the aircraft on the runway, then secure it.'},
  {id:'ga',name:'Go-around',start:'final',
   txt:'Fly a normal ILS approach. Close to the ground the tower tells you to go around. Fly the missed approach.'}];
T.scen=id=>T.SCEN.find(s=>s.id===id);

/* ---------- start ---------- */
// called by main.js right after sim.setup for every flight; id null = not training
T.begin=function(id,stage){
  S.thrLock=null;
  if(!id){ S.train=null; T.panel(false); return; }
  const t=S.train={id,stage:'pre',time:0,steps:[],notes:[],v:{},ag:[null,null],eng:Math.random()<0.5?0:1,n:0,m:{}};
  if(id==='rto'){ const v1=S.fms.v1||140; t.trigIas=clamp(Math.min(v1-22,108),80,120); }
  if(id==='ga')t.trigRa=430+Math.random()*180;
  if(stage==='return'){ t.stage='return'; t.eng=T._retEng||0; shutDown(t,true); }
  T.panel(true); T.ui(performance.now(),true);
};
// after the fire drill: the engine stays shut down for the single-engine return to land
function shutDown(t,quiet){ const i=t.eng, g=S.eng[i];
  if(four()){ g.cap=0.5; } else { g.master=false; g.state='off'; g.n1=quiet?0:g.n1; g.n2=quiet?0:g.n2; g.spool=0; S.ctl.thr[i]=0; lock(i); } }
function lock(i){ S.thrLock=S.thrLock||[false,false]; S.thrLock[i]=true; }

/* ---------- names ---------- */
const side=i=>boe()?(i?'R':'L'):String(i+1);
function eName(i){ return boe()?'ENG '+side(i):'ENG '+side(i); }

/* ---------- step lists ---------- */
function gate400(){ if(S.onGround)return 'Get airborne first'; return agl()<400?'Wait until 400 ft above the ground':null; }
function airborneClimb(){ return S.onGround||!(S.d&&S.d.vs>100)?'After positive climb':null; }
function S_(k,c,a,why,done,act,o){ return Object.assign({k,c,a,why,done,act},o||{}); }

function fireSteps(t){ const i=t.eng, s=side(i), B=boe(), v=t.v;
  const L=[];
  L.push(S_('mw',B?'MASTER WARNING':'MASTER WARN',B?'RESET':'PRESS','Silences the alarm so the crew can think and talk. The warning stays on the screen.',
    ()=>S.warn.silenced||v.mw,()=>{ v.mw=true; S.warn.silenced=true; FS.audio.silence&&FS.audio.silence(); },{opt:true}));
  L.push(S_('gear','LDG GEAR','UP','"Positive climb, gear up." Below 400 ft the only job is to fly the plane: wheels up cuts drag on one engine.',
    ()=>S.ctl.gear===0,()=>{ S.ctl.gear=0; FS.audio.click&&FS.audio.click(); },{gate:airborneClimb}));
  if(B){
    L.push(S_('at',is737()?'AUTOTHROTTLE':'A/T ARM SWITCH '+s,is737()?'DISENGAGE':'OFF','Stops the autothrottle pushing the burning engine\'s lever back up.',
      ()=>!S.fcu.athr||v.at,()=>{ v.at=true; sim.athrDisconnect(); },{gate:gate400}));
    L.push(S_('thr','THRUST LEVER '+s,'CONFIRM · CLOSE','Both pilots confirm the lever is the one for the burning engine before it moves. Idle first, so the shutdown is gentle.',
      ()=>thrIdle(i),()=>thrAct(i),{gate:gate400}));
    L.push(S_('mst',is737()?'ENGINE START LEVER '+s:'FUEL CONTROL SWITCH '+s,'CONFIRM · CUTOFF','Cuts the fuel, which shuts the engine down. Confirmed first: cutting the wrong one leaves you with no engines.',
      ()=>v.mst,()=>mstAct(i),{gate:gate400}));
    L.push(S_('pb','ENGINE FIRE SWITCH '+s,'CONFIRM · PULL','Pulling the handle closes off fuel, hydraulics and bleed air to that engine and arms the fire bottles.',
      ()=>v.pb,()=>{ v.pb=true; t.pbT=S.time; },{gate:()=>gate400()||(!v.mst?'Fuel cut off first':null)}));
    L.push(S_('ag1','ENGINE FIRE SWITCH '+s,'ROTATE · HOLD 1 S','Turning the pulled handle fires the first extinguisher bottle into the engine.',
      ()=>t.ag[0]!=null,()=>agentAct(t,0),{gate:()=>gate400()||(!v.pb?'Pull the fire switch first':null)}));
    L.push(S_('ag2','ENGINE FIRE SWITCH '+s,'ROTATE OTHER WAY','If FIRE ENG '+s+' is still showing after 30 seconds, the second bottle goes in.',
      ()=>t.ag[1]!=null,()=>agentAct(t,1),{show:()=>t.needAg2&&t.ag[0]!=null,gate:()=>S.time-t.ag[0]<30?'Wait 30 s after the first bottle ('+Math.ceil(30-(S.time-t.ag[0]))+' s)':null}));
  } else {
    L.push(S_('thr','THR LEVER '+s,'IDLE','Idle first, so the engine is shut down gently. Check it is lever '+s+': the burning engine.',
      ()=>thrIdle(i),()=>thrAct(i),{gate:gate400}));
    L.push(S_('mst','ENG MASTER '+s,'OFF','Cuts fuel to the engine and shuts it down. Both pilots confirm the switch first.',
      ()=>v.mst,()=>mstAct(i),{gate:gate400}));
    L.push(S_('pb','ENG '+s+' FIRE P/B','PUSH','Isolates the engine (fuel, hydraulics, bleed air, generator) and arms the fire bottles. The 10 second countdown starts.',
      ()=>v.pb,()=>{ v.pb=true; t.pbT=S.time; },{gate:()=>gate400()||(!v.mst?'ENG MASTER off first':null)}));
    L.push(S_('ag1','AGENT 1','DISCH','After 10 seconds (time for the engine to spin down), the first fire bottle is discharged.',
      ()=>t.ag[0]!=null,()=>agentAct(t,0),{gate:()=>gate400()||(!v.pb?'Push the FIRE P/B first':S.time-t.pbT<10?'Engine spinning down: wait '+Math.ceil(10-(S.time-t.pbT))+' s':null),
       label:()=>v.pb&&t.ag[0]==null&&S.time-t.pbT<10?'AGENT 1 AFTER '+Math.ceil(10-(S.time-t.pbT))+' S':'AGENT 1'}));
    L.push(S_('ag2','AGENT 2','DISCH','"IF FIRE AFTER 30 S": the warning is still on 30 seconds after agent 1, so the second bottle goes in.',
      ()=>t.ag[1]!=null,()=>agentAct(t,1),{show:()=>t.needAg2&&t.ag[0]!=null,gate:()=>S.time-t.ag[0]<30?'Wait 30 s after agent 1 ('+Math.ceil(30-(S.time-t.ag[0]))+' s)':null}));
  }
  L.push(S_('atc','ATC','NOTIFY','Declare a MAYDAY: the tower clears the way and gets fire crews ready for your return.',
    ()=>v.atc,()=>{ v.atc=true; FS.atc&&FS.atc.train&&FS.atc.train('mayday',side(i)); },{gate:()=>S.onGround?'Get airborne first':null}));
  return L;
}
function rtoSteps(t){ const i=t.eng, s=side(i), B=boe(), v=t.v;
  const stopped=()=>S.d&&S.d.gs<1.5;
  const L=[];
  L.push(S_('idle',B?'THRUST LEVERS':'THR LEVERS',B?'CLOSE':'IDLE','"STOP!" Below V1 there is enough runway left to stop. Pull both levers to idle right away: every second adds about 70 m.',
    ()=>S.ctl.thr.every(x=>x<=0.02),()=>{ S.thrLock=null; S.ctl.thr=[0,0]; if(S.fcu.athr)sim.athrDisconnect(); },{rt:true}));
  L.push(S_('rev',B?'REVERSE THRUST':'REVERSE','MAX','Hold U for reverse thrust on the good engine. The autobrake does most of the stopping.',
    ()=>S.ctl.thr.some(x=>x<-0.5)||v.rev,()=>{ v.rev=true; S.ctl.thr=S.ctl.thr.map((x,k)=>S.eng[k].state==='run'?-1:0); },{gate:()=>S.onGround?null:'On the ground only'}));
  L.push(S_('brk',B?'RTO AUTOBRAKE':'AUTO BRK','VERIFY',(B?'RTO autobrake':'Autobrake MAX')+' kicks in when the levers go to idle above 72 kt. If it does not, stand on the brakes: hold Space.',
    ()=>S.abrkActive||S.ctl.brake>0.5||v.brk,()=>{ v.brk=true; if(!S.abrkActive){ S.ctl.abrk=3; S.abrkActive=true; S.abrkBrk=0.6; } },{gate:()=>S.ctl.thr.some(x=>x>0.02)?'Thrust levers to idle first':null}));
  if(B)L.push(S_('sb','SPEEDBRAKE LEVER','UP (VERIFY)','The spoilers on top of the wing pop up, dumping lift so the weight goes onto the wheels and the brakes bite.',
    ()=>S.gndSplr||S.ctl.sb>0.5,()=>{ S.gndSplr=true; S.ctl.sb=1; },{gate:()=>S.ctl.thr.some(x=>x>0.02)?'Thrust levers to idle first':null}));
  L.push(S_('stow',B?'REVERSE THRUST':'REVERSERS','STOW','Once stopped, reverse back to idle so you do not start rolling backwards.',
    ()=>stopped()&&S.ctl.thr.every(x=>x>=-0.02),()=>{ S.ctl.thr=[0,0]; S._revHeld=false; },{gate:()=>stopped()?null:'When the aircraft has stopped'}));
  L.push(S_('pbrk',B?'PARKING BRAKE':'PARKING BRK','SET','Holds the aircraft still. Hot brakes are normal after a high-speed stop.',
    ()=>stopped()&&S.ctl.pbrk,()=>{ S.ctl.pbrk=true; },{gate:()=>stopped()?null:'When the aircraft has stopped'}));
  L.push(S_('atc','ATC','NOTIFY','Tell the tower you have stopped on the runway, so nobody lands or takes off behind you.',
    ()=>v.atc,()=>{ v.atc=true; FS.atc&&FS.atc.train&&FS.atc.train('rto',s); },{gate:()=>stopped()?null:'When the aircraft has stopped'}));
  L.push(S_('mst',B?(is737()?'ENGINE START LEVER '+s:'FUEL CONTROL SWITCH '+s):'ENG MASTER '+s,B?'CUTOFF':'OFF',(B?'ENG FAIL '+s:'ENG '+s+' FAIL')+': shut the failed engine down properly so it cannot restart or leak fuel.',
    ()=>v.mst,()=>mstAct(i),{gate:()=>stopped()?null:'When the aircraft has stopped'}));
  return L;
}
function gaSteps(t){ const B=boe(), v=t.v; const L=[];
  L.push(S_('toga',B?'TO/GA SWITCH':'THR LEVERS',B?'PUSH':'TOGA','"Go around, flaps." Full power first: the aircraft is low and slow, so thrust is what stops it sinking.',
    ()=>(S.ctl.thr.every(x=>x>0.98)||S.fms.phase==='GO AROUND')&&(t.v.toga=true),()=>{ S.thrLock=null; H.setThr(1); },{rt:true}));
  L.push(S_('rot',B?'PITCH':'ROTATE',B?'TO/GA · ABOUT 15°':'SRS · ABOUT 15°','Nose up to about 15°. The flight director (or the autopilot, if on) follows the go-around pitch.',
    ()=>S.d&&S.d.vs>300&&S.d.att.pitch>7,()=>{ if(!sim.apEngaged())H.engageAP(); },{gate:()=>S.ctl.thr.some(x=>x<0.98)&&S.fms.phase!=='GO AROUND'?'Thrust to TOGA first':null}));
  L.push(S_('flap','FLAPS','ONE STEP UP','Less drag for the climb, but still enough lift at this low speed. Press V once.',
    ()=>S.ctl.flapLever<t.flap0,()=>{ S.ctl.flapLever=Math.max(0,t.flap0-1); FS.audio.click&&FS.audio.click(); }));
  L.push(S_('gear','LDG GEAR','UP','"Positive climb, gear up." Only once the altimeter shows you are climbing, never before.',
    ()=>S.ctl.gear===0,()=>{ S.ctl.gear=0; FS.audio.click&&FS.audio.click(); },{gate:airborneClimb}));
  L.push(S_('clb',B?'THRUST':'THR LEVERS',B?'CLB':'CL','At thrust reduction height (1,500 ft) climb thrust is enough. "LVR CLB" flashes on the FMA.',
    ()=>t.v.toga&&S.ctl.thr.every(x=>x<0.95&&x>0.5),()=>{ H.setThr(0.6); S.fcu.athr=true; },{gate:()=>agl()<1500?'At 1,500 ft above the runway ('+Math.round(agl())+' ft)':null}));
  L.push(S_('clean','FLAPS','RETRACT ON SCHEDULE','Speed is building, so the flaps come up one step at a time (V, or Enter once per step) as you pass each speed marker on the speed tape. Clean aircraft: go-around complete.',
    ()=>S.ctl.flapLever===0,()=>{ S.ctl.flapLever=Math.max(0,S.ctl.flapLever-1); FS.audio.click&&FS.audio.click(); H.toast&&H.toast('Flaps '+sim.flapName(S.ctl.flapLever,1)); },{gate:()=>agl()<1500?'Above 1,500 ft':null}));
  return L;
}

/* ---------- virtual cockpit actions ---------- */
function thrIdle(i){ return S.train.v.thr||S.ctl.thr[i]<=0.02; }
function thrAct(i){ const t=S.train; t.v.thr=true; if(four()){ S.eng[i].cap=0.5; return; } S.ctl.thr[i]=0; lock(i); }
function mstAct(i){ const t=S.train; t.v.mst=true; if(four()){ S.eng[i].cap=0.5; return; } S.eng[i].master=false; S.ctl.thr[i]=Math.min(S.ctl.thr[i],0); lock(i); }
function agentAct(t,k){ t.ag[k]=S.time; FS.audio.tone&&FS.audio.tone([180,140],0.35,0.12,'sawtooth'); }

/* ---------- failures ---------- */
function trigger(t){ t.stage='drill'; t.trigT=S.time; t.trigIasNow=S.d.ias; const i=t.eng;
  if(t.id==='fire'){ t.fire=true; t.needAg2=Math.random()<0.35; t.steps=fireSteps(t); S.events.push('tr_fire'); }
  else if(t.id==='rto'){ const g=S.eng[i]; if(four())g.cap=0.5; else { g.state='fail'; } t.steps=rtoSteps(t); S.events.push('tr_engfail');
    const rw=S.d.rwy; t.m.rwy=rw?rw.end:S.fms.depRwy; }
  else if(t.id==='ga'){ t.flap0=S.ctl.flapLever; t.m.minRa=agl(); t.steps=gaSteps(t); S.events.push('tr_ga'); FS.atc&&FS.atc.train&&FS.atc.train('ga'); }
}
T.sys=function(dt,d){ const t=S.train; if(!t||!d)return; t.time+=dt;
  if(t.stage==='pre'){
    if(t.id==='fire'&&S.onGround&&!S.airborneOnce&&d.ias>=(S.fms.v1||135)+2)trigger(t);
    else if(t.id==='rto'&&S.onGround&&!S.airborneOnce&&d.ias>=t.trigIas)trigger(t);
    else if(t.id==='ga'&&!S.onGround&&S.airborneOnce&&agl()<=t.trigRa&&d.vs<0)trigger(t);
    return; }
  if(t.stage==='return')return;
  const i=t.eng, g=S.eng[i];
  // the pilot may use the real cockpit switch instead of the panel
  if(!four()&&(t.id==='fire'||t.id==='rto')&&!g.master&&!t.v.mst){ t.v.mst=true; lock(i); }
  if(!four()&&!S.onGround&&S.eng[1-i].state!=='run'&&S.eng[1-i].master===false&&!t.m.badMst){ t.m.badMst=true; note(t,'bad','You shut down the good engine. Always confirm the engine with the warning before you touch a lever or switch.'); }
  // fire: out a few seconds after a bottle, or needs the second bottle
  if(t.fire){ if(t.ag[0]!=null&&!t.needAg2&&t.outT==null)t.outT=t.ag[0]+3+Math.random()*3;
    if(t.ag[1]!=null&&t.outT==null)t.outT=t.ag[1]+3;
    if(t.outT!=null&&S.time>=t.outT){ t.fire=false; t.m.outAt=S.time-t.trigT; S.events.push('tr_fireout'); }
    if(!t.v.mst&&g.state==='run')g.egt=Math.min(1150,g.egt+dt*6); }
  // metrics
  const m=t.m; m.maxIas=Math.max(m.maxIas||0,d.ias); if(!S.onGround)m.maxAlt=Math.max(m.maxAlt||0,agl());
  if(t.id==='ga'&&!S.onGround)m.minRa=Math.min(m.minRa,agl());
  m.maxBrk=Math.max(m.maxBrk||0,...S.brakeT);
  // tick steps
  for(const s of t.steps){ if(s.t!=null)continue; if(s.show&&!s.show())continue;
    if(s.done()){ s.t=S.time-t.trigT; s.ord=++t.n; const gt=s.gate&&s.gate(); if(gt&&!s.opt){ s.early=gt; }
      if(s.k==='thr'&&!four()&&!t.v.thr){ t.v.thr=true; lock(i); if(S.ctl.thr[1-i]<=0.02&&!S.onGround){ note(t,'bad','Both thrust levers went to idle. Only the burning engine\'s lever comes back: W brings the good engine up again.'); H.toast&&H.toast('Only lever '+side(i)+' should be idle: press W for the good engine',4500); } }
      if(s.k==='idle')m.react=s.t; if(s.k==='toga')m.react=s.t; } }
  // outcomes
  if(S.crashed){ finish(t,'crash'); return; }
  if(t.id==='rto'&&S.airborneOnce&&!m.flew){ m.flew=true; finish(t,'continued'); return; }
  if(t.id==='ga'&&S.landing&&!m.landed){ m.landed=true; finish(t,'landed'); return; }
  if(t.id==='rto'&&d.gs<1.5&&!m.stopAt){ m.stopAt=S.time-t.trigT; const r=d.rwy; m.onRwy=!!r; m.left=r?Math.round(r.end.len-r.along):null; }
  const req=t.steps.filter(s=>!s.opt&&(!s.show||s.show()));
  if(req.every(s=>s.t!=null)&&!t.fire&&t.stage==='drill'){ t.stage='done'; t.doneT=S.time; finish(t,'ok'); }
};
function note(t,k,x){ t.notes.push([k,x]); }
function finish(t,why){ t.stage='done'; t.result=why; t.endT=S.time; S.events.push('tr_done'); }

/* ---------- warnings for ECAM / EICAS (called from sim warnings()) ---------- */
T.warn=function(list,d){ const t=S.train; if(!t||t.stage==='pre')return; const i=t.eng, s=side(i), B=boe();
  if(t.id==='fire'&&t.fire)list.unshift({lvl:3,txt:B?'FIRE ENG '+s:'ENG '+s+' FIRE',aural:B?'bell':'crc',tr:1});
  const dead=t.v.mst||t.stage==='return';
  if(t.id==='rto'&&!dead)list.unshift({lvl:2,txt:B?'ENG FAIL '+s:'ENG '+s+' FAIL',tr:1});
  if((t.id==='fire'&&!t.fire||t.id==='rto')&&dead)list.push({lvl:2,txt:B?'ENG SHUTDOWN '+s:'ENG '+s+' SHUT DOWN',tr:1,quiet:1});
};
// lower E/WD: Airbus ECAM procedure (title + blue action lines; done lines clear, like the real thing)
T.ecam=function(){ const t=S.train; if(!t||boe()||t.stage==='pre'||!t.steps.length)return null; const i=t.eng, s=side(i);
  if(t.id==='ga')return null;
  const out=[];
  if(t.id==='fire'){ out.push([t.fire?'ENG '+s+' FIRE':'ENG '+s+' FIRE','r',1,t.fire]); }
  else out.push(['ENG '+s+' FAIL','a',1,true]);
  if(t.id==='rto'&&t.steps.find(x=>x.k==='mst').t==null)out.push([' -ENG MASTER '+s+'..........OFF','c']);
  if(t.id==='fire'){ for(const st of t.steps){ if(st.k==='mw'||st.k==='gear')continue; if(st.t!=null)continue; if(st.show&&!st.show())continue;
      const c=(st.label?st.label():st.c), a=st.a; out.push([' -'+c+'.'.repeat(Math.max(2,25-c.length-a.length))+a,'c']); }
    if(!t.fire&&out.length===1)out.push(['  FIRE OUT','g']); }
  return out; };
T.memoR=function(){ const t=S.train; if(!t||boe())return null; if(t.id==='fire'&&t.stage!=='pre')return [['LAND ASAP',t.fire?'r':'a']]; if(t.stage==='return')return [['LAND ASAP','a']]; return null; };
// Boeing lower MFD: electronic checklist (ECL)
T.ecl=function(){ const t=S.train; if(!t||!boe()||t.stage==='pre'||!t.steps.length)return null; const s=side(t.eng);
  const title=t.id==='fire'?'ENG FIRE '+s:t.id==='rto'?'REJECTED TAKEOFF':'GO-AROUND';
  return {title,items:t.steps.filter(x=>!x.show||x.show()).map(x=>({c:x.c,a:x.a,done:x.t!=null,cur:x===cur(t)}))}; };

/* ---------- checklist panel ---------- */
function cur(t){ return t.steps.find(s=>s.t==null&&(!s.show||s.show())); }
T.doNext=function(){ const t=S.train; if(!t||t.stage!=='drill')return false; const s=cur(t); if(!s)return false; return doStep(s); };
function doStep(s){ const g=s.gate&&s.gate(); if(g&&!s.opt){ H.toast&&H.toast(g,2200); return true; } s.act(); FS.audio.click&&FS.audio.click(); return true; }
T.panel=function(on){ const el=document.getElementById('trainPanel'); if(!el)return; el.style.display=on?'block':'none'; document.body.classList.toggle('training',!!on); if(!on){ el.innerHTML=''; el._h=''; document.body.classList.remove('trdrill'); } };
let uiT=0;
T.ui=function(now,force){ const t=S.train, el=document.getElementById('trainPanel'); if(!t||!el)return; if(!force&&now-uiT<200)return; uiT=now;
  const B=boe(), sc=T.scen(t.id); el.className=B?'boe':'abus'; document.body.classList.toggle('trdrill',t.stage==='drill'||t.stage==='done');
  let h='';
  if(t.stage==='pre'){ h=`<div class="hd"><b class="ttl wh">TRAINING</b><span class="clk">${esc(sc.name.toUpperCase())}</span></div><div class="why">${esc(sc.txt)}</div>
    <div class="ft">${t.id==='ga'?'The autopilot flies the approach. Watch the altimeter.':'Line up and take off as normal: W for thrust.'}</div>`; }
  else if(t.stage==='return'){ h=`<div class="hd"><b class="ttl am">SINGLE ENGINE</b><span class="clk">RETURN</span></div><div class="why">${esc(sideName(t))} is shut down. The autopilot flies the ILS on one engine; you land it. Expect to need a little rudder (Q / E) once the autopilot is off.</div>`; }
  else { const c=cur(t), title=t.id==='fire'?(B?'FIRE ENG '+side(t.eng):'ENG '+side(t.eng)+' FIRE'):t.id==='rto'?(B?'REJECTED TAKEOFF':'REJECTED T.O'):'GO-AROUND';
    const col=t.id==='fire'&&t.fire?'':t.id==='ga'?' wh':' am';
    h=`<div class="hd"><b class="ttl${col}">${esc(title)}</b><span class="clk">T+${mmss(S.time-t.trigT)}</span></div>`;
    if(t.id==='fire'&&!t.fire)h+=`<div class="ok">FIRE OUT</div>`;
    const gt=c&&c.gate&&c.gate(); if(gt&&c.k!=='mw')h+=`<div class="gate">${esc(gt)}${t.id==='fire'&&gt.indexOf('400')>=0?'. Fly the plane: climb straight ahead, gear up.':''}</div>`;
    h+='<div class="lns">'; t.steps.forEach((s,k)=>{ if(s.show&&!s.show())return; const lab=s.label?s.label():s.c; const st=s.t!=null?'done':s===c?'cur':'';
      h+=`<button class="ln ${st}${s.opt?' opt':''}" data-k="${k}"><span class="c">${esc(lab)}</span><span class="dd"></span><span class="a">${esc(s.a)}</span><i>${s.t!=null?'✓ '+mmss(s.t):''}</i></button>`; });
    h+='</div>';
    if(c)h+=`<div class="why">${esc(c.why)}</div>`;
    h+=`<div class="ft">${t.stage==='done'?'Drill complete':`<kbd>Enter</kbd> do the next step · or use the cockpit control`}</div>`; }
  if(el._h!==h){ el._h=h; el.innerHTML=h; } };
function sideName(t){ return boe()?'Engine '+side(t.eng):'Engine '+side(t.eng); }
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('#trainPanel .ln'); if(!b)return; const t=S.train; if(!t||t.stage!=='drill')return;
  const s=t.steps[+b.dataset.k]; if(!s||s.t!=null)return; if(s!==cur(t)&&!s.opt){ H.toast&&H.toast('Work down the list in order',1800); } else doStep(s); b.blur(); H.focus&&H.focus(); });

/* ---------- debrief ---------- */
T.debrief=function(){ const t=S.train; if(!t)return; const B=boe(), sc=T.scen(t.id), m=t.m, i=t.eng;
  const rows=[], good=[], bad=t.notes.filter(n=>n[0]==='bad').map(n=>n[1]);
  let pass=t.result==='ok';
  if(t.result==='continued'){ pass=false; bad.unshift('The engine failed below V1 and you took off. Below V1 the rule is to stop: there is enough runway, and flying on one engine from that speed may not clear obstacles.'); }
  if(t.result==='landed'){ pass=false; bad.unshift('You landed on an occupied runway. When the tower says "go around", power and pitch come first, straight away.'); }
  if(t.result==='crash'){ pass=false; bad.unshift('The aircraft crashed: '+(S.crashed&&S.crashed.why||'')+'.'); }
  const at=k=>{ const s=t.steps.find(x=>x.k===k); return s&&s.t!=null?s.t:null; };
  if(t.id==='fire'){
    rows.push(['Fire warning at',Math.round(t.trigIasNow)+' kt (V1 '+(S.fms.v1||'–')+')']);
    const st=at('thr'); rows.push(['First action at',st!=null?'T+'+mmss(st):'–']);
    rows.push(['Fire out after',m.outAt!=null?mmss(m.outAt):'still burning']);
    rows.push(['Second bottle needed',t.needAg2?'yes':'no']);
    rows.push(['Highest during drill',Math.round(m.maxAlt||0).toLocaleString()+' ft above ground']);
    const early=t.steps.filter(s=>s.early&&s.k!=='gear'); if(early.length)bad.push('You started the drill below 400 ft ('+early.map(s=>s.c).join(', ')+'). Close to the ground, flying the plane comes first.');
    else if(st!=null)good.push('You waited for 400 ft before touching the engine. That is exactly right.');
    const g=at('gear'); if(g!=null&&g<20)good.push('Gear up quickly after positive climb.'); else if(g!=null)bad.push('The gear took '+Math.round(g)+' s to come up. On one engine the drag costs climb.');
    if(at('atc')!=null)good.push('MAYDAY declared.');
  }
  if(t.id==='rto'){ const r=m.react;
    rows.push(['Engine failed at',Math.round(t.trigIasNow)+' kt (V1 '+(S.fms.v1||'–')+')']);
    rows.push(['Thrust to idle after',r!=null?r.toFixed(1)+' s':'–']);
    rows.push(['Top speed',Math.round(m.maxIas||0)+' kt']);
    rows.push(['Stopped',m.stopAt!=null?(m.onRwy?'on the runway'+(m.left!=null?', '+m.left.toLocaleString()+' m to spare':''):'off the runway'):'–']);
    rows.push(['Hottest brake',Math.round(m.maxBrk||0)+' °C']);
    if(r!=null){ if(r<=2)good.push('Fast reaction: idle within 2 seconds.'); else bad.push('Idle took '+r.toFixed(1)+' s. Aim for under 2 s: the aircraft covers about 70 m every second.'); }
    if(t.steps.find(x=>x.k==='rev').t!=null)good.push('Reverse thrust used.'); else if(pass)bad.push('No reverse thrust. It is not required, but it saves brakes and runway.');
    if(m.stopAt!=null&&!m.onRwy){ pass=false; bad.push('You left the runway. Keep straight with the rudder (Q / E) while braking.'); }
  }
  if(t.id==='ga'){
    rows.push(['Go-around called at',Math.round(t.trigRa)+' ft']);
    rows.push(['TOGA after',m.react!=null?m.react.toFixed(1)+' s':'–']);
    rows.push(['Lowest height',Math.round(m.minRa||0)+' ft']);
    if(m.react!=null){ if(m.react<=3)good.push('Quick TOGA: power first, then pitch.'); else bad.push('TOGA took '+m.react.toFixed(1)+' s. Close to the ground, aim for 2 to 3 s.'); }
    const g=at('gear'), f=at('flap'); if(g!=null&&f!=null&&f<=g)good.push('Flaps one step up before the gear, in the right order.');
    if(m.minRa!=null&&m.minRa<200)bad.push('You sank to '+Math.round(m.minRa)+' ft. Add thrust sooner.');
  }
  const steps=t.steps.filter(s=>!s.show||s.show()).map(s=>`<tr><td>${esc(s.c)} … ${esc(s.a)}</td><td>${s.t!=null?(s.early?'early · ':'')+'T+'+mmss(s.t):'<span style="color:var(--a)">not done</span>'}</td></tr>`).join('');
  const html=`<h2>${esc(sc.name)} · ${esc(sim.AC.name)}</h2><div class="grade" style="color:${pass?'var(--g)':'var(--a)'}">${pass?'Drill passed':'Needs another go'}</div>
   <table>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>
   ${good.length?`<p class="trg">${good.map(esc).join('<br>')}</p>`:''}${bad.length?`<p class="trb">${bad.map(esc).join('<br>')}</p>`:''}
   <details><summary>Checklist timing</summary><table>${steps}</table></details>`;
  const ret=t.id==='fire'&&t.result==='ok';
  H.report&&H.report(html,[['tAgain','Try again'],...(ret?[['tRet','Return and land']]:[['tStay','Keep flying']]),['tMenu','Training menu',1]],{
    tAgain:()=>H.again(),tRet:()=>{ T._retEng=t.eng; H.final(); },tStay:()=>{},tMenu:()=>H.toMenu()}); };
})();
