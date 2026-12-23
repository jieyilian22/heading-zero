/* Real A320 flight deck: FlightGear A320 Family model (legoboyvdlp/A320-family, GPL-2.0), converted to a
   compact quantised binary (tools: heading-zero/tools/deck/fdconv.py). Sits in the FlightGear exterior's
   frame, so windows and frames line up. Our live PFD/ND/ECAM/MCDU canvases are drawn on its screens and its
   buttons, knobs and levers take over the clickable controls of the simple built-in cockpit (cockpit.js). */
(function(){
const D=FS.fgDeck={kind:'A320',eye:new THREE.Vector3(),centre:new THREE.Vector3()};
// one state per flight deck type; the A321neo shares the A320 deck (moved forward by AC.deckZ)
const DECK_OF={A320N:'A320',A21N:'A320',A333:'A320',B77W:'B777',B789:'B787',B738:'B737',B748:'B747',A388:'A380',A220:'A220',A359:'A350'};
const ST={}; let st=null;
const FIELDS=['ready','loading','active','group','screens','parts','mats','_p','oldClick','newClick','wired','_em','_col','fcu'];
for(const f of FIELDS)Object.defineProperty(D,f,{get:()=>st[f],set:v=>{ st[f]=v; },enumerable:true});
function fresh(){ return {ready:false,loading:false,active:false,group:null,screens:{},parts:{},mats:[],_p:null,oldClick:null,newClick:null,wired:false,fcu:[]}; }
D.use=function(ac){ const k=DECK_OF[ac]||'A320'; if(st&&k===D.kind)return false; if(st&&st.active)D.setActive(false); if(st&&st.group&&st.group.parent)st.group.parent.remove(st.group);
  D.kind=k; st=ST[k]||(ST[k]=fresh()); const c=CFG[k]; D.eye.fromArray(c.eye); D.centre.fromArray(c.centre); D.presets=c.presets||null; return true; };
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
// Boeing 777-300ER deck (franck-vmd/Boeing-777-Flightgear, GPL-2.0): MCP buttons, knobs, levers and yoke
const MAP7={'AP 1':'AP_Switch','A/THR':'AT_Switch','APPR':'APP_Switch','LOC':'LOC_Switch','Altitude knob':'ALT.knob','Heading knob':'HDG.knob','Speed knob':'SPEED.knob','V/S knob':'Pitch_Wheel.knob',
  'SPD/MACH':'IasMach.btn','HDG-V/S / TRK-FPA':'HdgTrk.btn','Flight director':'FD_toggle','Flap lever':'FlapLever','Landing gear lever':'GearLever','Parking brake':'BrkLever',
  'Speed brake lever':'SpdBrkLever','Thrust lever 1':'LHThrottle','Thrust lever 2':'RHThrottle','Sidestick':'Yoke.001','MASTER WARN':'MST_WRNCTN_L_Switch','MASTER CAUT':'MST_WRNCTN_R_Switch',
  'Pitch trim wheel':'PitchTrim','Rudder trim':'Rudder.trim','Nosewheel tiller':'TillerL_Handle',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
for(let i=1;i<=6;i++){ MAP7['LSK '+i+'L']='c1.side.l.'+i; MAP7['LSK '+i+'R']='c1.side.r.'+i; }
for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''))MAP7['MCDU '+ch]='c1.'+ch;
'123456789'.split('').forEach(n=>MAP7['MCDU '+n]='c1.num'+n);
Object.assign(MAP7,{'MCDU 0':'c1.zero','MCDU /':'c1.slash','MCDU .':'c1.period','MCDU +/-':'c1.plusminus','MCDU SP':'c1.sp','MCDU CLR':'c1.clr','INIT':'c1.init-ref','F-PLN':'c1.legs','PROG':'c1.prog',
  'RAD NAV':'c1.nav-rad','AIRPORT':'c1.dep-arr','NEXT PAGE':'c1.next-page','UP':'c1.prev-page','MCDU MENU':'c1.menu','DIR':'c1.rte','PERF':'c1.vnav','DATA':'c1.fix'});
// Boeing-only MCP buttons (the Airbus FCU does these with push/pull knobs)
const ft=()=>S.alt/(FS.sim?FS.sim.FT:0.3048);
const B7BTN={
  LNAV_Switch:{name:'LNAV',hint:'Lateral navigation: follow the route',click:()=>{ S.fcu.hdgMan=false; S.fcu.hdgPreset=false; if(!S.onGround&&S.fms.route.length)S.ap.lat='NAV'; FS.audio.click(); },value:()=>S.ap.lat==='NAV'?'Active':'Off'},
  VNAV_Switch:{name:'VNAV',hint:'Vertical navigation: managed climb and descent',click:()=>{ if(S.onGround)return; const up=S.fcu.alt>ft(); S.ap.vert=up?'CLB':'DES'; S.fcu.appr=false; FS.audio.click(); },value:()=>/^(CLB|DES)$/.test(S.ap.vert)?'Active':'Off'},
  FLCH_Switch:{name:'FLCH',hint:'Flight level change: climb or descend at the MCP speed',click:()=>{ if(S.onGround)return; const up=S.fcu.alt>ft(); S.ap.vert=up?'OP CLB':'OP DES'; S.fcu.appr=false; FS.audio.click(); },value:()=>/^OP /.test(S.ap.vert)?'Active':'Off'},
  HDG_Switch:{name:'HDG HOLD',hint:'Hold the current heading',click:()=>{ S.fcu.hdg=Math.round(S.d.att.hdg); S.fcu.hdgMan=true; S.fcu.hdgPreset=false; if(!S.onGround){ S.ap.lat='HDG'; S.fcu.loc=false; S.fcu.appr=false; } FS.audio.click(); },value:()=>S.ap.lat==='HDG'?'Active':'Off'},
  ALT_Switch:{name:'ALT HOLD',hint:'Hold the current altitude',click:()=>{ if(S.onGround)return; S.fcu.alt=Math.round(ft()/100)*100; S.ap.vert='ALT'; S.fcu.appr=false; FS.audio.click(); },value:()=>S.ap.vert==='ALT'?'Active':'Off'},
  VS_Switch:{name:'V/S',hint:'Vertical speed mode (scroll the V/S wheel to set the rate)',click:()=>{ if(S.onGround)return; S.fcu.vs=Math.round(S.d.vs/100)*100; S.ap.vert='V/S'; S.fcu.appr=false; FS.audio.click(); },value:()=>S.ap.vert==='V/S'?S.fcu.vs+' ft/min':'Off'},
  'AP.disengage':{name:'A/P DISENGAGE',hint:'Autopilot disconnect bar',click:()=>{ FS.sim&&FS.sim.apDisconnect?FS.sim.apDisconnect():(S.fcu.ap1=S.fcu.ap2=false); },value:()=>(S.fcu.ap1||S.fcu.ap2)?'A/P engaged':'A/P off'}};
// 787: FlightGear 787 family flight deck (IskenderWang/787-family, GPL-2.0) part names
const MAP8={'AP 1':'APmaster','A/THR':'AT','APPR':'APapp','LOC':'APloc','Altitude knob':'ALT.knob','Heading knob':'HDG.knob','Speed knob':'SPD.knob','V/S knob':'VS.knob',
  'SPD/MACH':'IAS-MACH','HDG-V/S / TRK-FPA':'HDG-TRK','Flight director':'FD.toggle','Flap lever':'flaps.lever','Landing gear lever':'gearlever',
  'Speed brake lever':'spdbrk.lever','Thrust lever 1':'throttle.l','Thrust lever 2':'throttle.r','Sidestick':'Yoke.001','Nosewheel tiller':'tiller.l',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
const B8BTN={APlnav:B7BTN.LNAV_Switch,APvnav:B7BTN.VNAV_Switch,APalt:B7BTN.FLCH_Switch,APhdg:B7BTN.HDG_Switch,ALThold:B7BTN.ALT_Switch,APvs:B7BTN.VS_Switch,APdisengage:B7BTN['AP.disengage']};
// 737-800: FlightGear 737-800YV flight deck (YV3399/737-800YV, GPL-2.0) part names
const MAP3={'AP 1':'CMD-A','AP 2':'CMD-B','A/THR':'at-arm','APPR':'APP','LOC':'VOR-LOC','Altitude knob':'ALT-SEL_1','Heading knob':'HDG-SEL_1','Speed knob':'IASknb','V/S knob':'vswheel',
  'SPD/MACH':'mach-ias','Flight director':'cap-fd','Flap lever':'flaparm','Landing gear lever':'lghandle','Parking brake':'parkbrake_0',
  'Speed brake lever':'sbarm','Thrust lever 1':'quadone','Thrust lever 2':'quadtwo','Sidestick':'yoke.l','Pitch trim wheel':'trimwheellh','MASTER WARN':'LeftFireWarn','MASTER CAUT':'LeftCtn',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
for(const [k,v] of Object.entries(MAP7))if(/^c1\./.test(v)&&!/nav-rad|vnav/.test(v))MAP3[k]=v;
const B3BTN={'L-NAV':B7BTN.LNAV_Switch,'V-NAV':B7BTN.VNAV_Switch,'LVL-CHG.':B7BTN.FLCH_Switch,'ALT-HLD':B7BTN.ALT_Switch,'V/S':B7BTN.VS_Switch,DISENGAGE:B7BTN['AP.disengage'],
  'HDG-HLD':{name:'HDG SEL',hint:'Heading select: fly the heading set in the MCP window',click:()=>{ S.fcu.hdgMan=true; S.fcu.hdgPreset=false; if(!S.onGround){ S.ap.lat='HDG'; S.fcu.loc=false; S.fcu.appr=false; } FS.audio.click(); },value:()=>S.ap.lat==='HDG'?'Active':'Off'},
  SPEED:{name:'SPEED',hint:'Autothrottle holds the speed set in the MCP window',click:()=>{ S.fcu.spdMan=false; S.fcu.athr=true; FS.audio.click(); },value:()=>S.fcu.athr&&!S.fcu.spdMan?'Active':'Off'}};
// 747-8: FlightGear 747-8i flight deck (FirstOfficerDelta/747-8i, GPL-2.0) part names
const MAP4={'AP 1':'CMD_L','AP 2':'CMD_C','A/THR':'AT.toggle','APPR':'sw.app','LOC':'sw.loc','Altitude knob':'sw.alt','Heading knob':'sw.hdg','Speed knob':'sw.spd','V/S knob':'VS_up',
  'SPD/MACH':'mach_btn','Flight director':'FD','Flap lever':'flap_handle','Landing gear lever':'gear_handle','Speed brake lever':'speedbrake','Thrust lever 1':'throttle_eng.1','Thrust lever 2':'throttle_eng.4',
  'Sidestick':'left_yoke','MASTER WARN':'warning_unlit','MASTER CAUT':'caution_unlit',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
for(const [k,v] of Object.entries(MAP7))if(/^c1\./.test(v)&&!/nav-rad|vnav/.test(v))MAP4[k]=v;
const B4BTN={LNAV:B7BTN.LNAV_Switch,VNAV:B7BTN.VNAV_Switch,FLCH:B7BTN.FLCH_Switch,HDG_HOLD:B7BTN.HDG_Switch,ALT_HOLD:B7BTN.ALT_Switch,VS:B7BTN.VS_Switch,disengage:B7BTN['AP.disengage'],
  'sw.hdgsel':B3BTN['HDG-HLD'],SPD:B3BTN.SPEED};
// A220-300: FlightGear CSeries flight deck (GodBoyBr/CSeries, GPL-2.0) part names. The FCP is Boeing-like (NAV, HDG, FLC, VNAV, ALT, VS, APPR)
const MAP22={'AP 1':'ap.btn','A/THR':'at.btn','APPR':'appr.btn','Altitude knob':'alt.knb','Heading knob':'hdg.knb','Speed knob':'ias.knb','V/S knob':'vs.knb',
  'Flight director':'fd.btn','Flap lever':'flaps','Landing gear lever':'gearhandle','Speed brake lever':'spoiler','Thrust lever 1':'throttleL','Thrust lever 2':'throttleR','Sidestick':'sidestick_1',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen'};
const nm=(d,n,h)=>Object.assign({},d,{name:n},h?{hint:h}:{});
const B22BTN={'nav.btn':nm(B7BTN.LNAV_Switch,'NAV','Navigation: follow the route (and the localiser on approach)'),'vnav.btn':nm(B7BTN.VNAV_Switch,'VNAV'),'flch.btn':nm(B7BTN.FLCH_Switch,'FLC','Flight level change: climb or descend at the set speed'),
  'althld.btn':nm(B7BTN.ALT_Switch,'ALT'),'vs.btn':nm(B7BTN.VS_Switch,'VS'),'hdg.btn':nm(B3BTN['HDG-HLD'],'HDG','Heading: fly the heading set on the FCP')};
// A380: FlightGear A380-omega flight deck (GPL-2.0) part names
const MAP38={'AP 1':'ap1','AP 2':'ap2','A/THR':'a-thr','APPR':'gs','LOC':'loc','Altitude knob':'alt-sel','Heading knob':'hdg-sel','Speed knob':'spd-sel','V/S knob':'vs-sel',
  'SPD/MACH':'spd-mach','HDG-V/S / TRK-FPA':'vs-fpa','Flight director':'fd','Flap lever':'flapselector','Landing gear lever':'lever.gear','Speed brake lever':'speed_brake',
  'Thrust lever 1':'throttle_1','Thrust lever 2':'throttle_4','Sidestick':'sidestickL',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
// A350: FlightGear A350XWB flight deck (GPL-2.0+) part names (FCU buttons renamed in fd350.py)
const MAP35={'AP 1':'ap1.btn','AP 2':'ap2.btn','A/THR':'athr.btn','APPR':'appr.btn','LOC':'loc.btn','Speed knob':'spd.knb','Heading knob':'hdg.knb','Altitude knob':'alt.knb','V/S knob':'vs.knb','Flight director':'fd.btn',
  'Flap lever':'flapselector','Landing gear lever':'gearlever','Speed brake lever':'speed_brake','Thrust lever 1':'throttle_left','Thrust lever 2':'throttle_right','Sidestick':'sidestick_1',
  'PFD · Primary Flight Display':'pfd1.screen','ND · Navigation Display':'ND.screen','E/WD · Engine and Warning Display':'uecam.screen','SD · System Display':'lecam.screen'};
const CFG={
  A320:{base:'models/fg-a320deck/',eye:[-0.53,0.47,-16.32],centre:[0,0.2,-16.3],map:MAP,hide:/^(hud|inop|hud_box_grid)\.png$/,centred:{}},
  B777:{base:'models/fg-b777deck/',eye:[-0.535,0.80,-28.02],centre:[0,0.4,-28.0],map:MAP7,extra:B7BTN,hide:/^$/,centred:{'Yoke':1,'Yoke.001':1,'SPEED.knob':1,'HDG.knob':1,'ALT.knob':1},
    presets:{1:{yaw:0,pitch:-10,fov:66},2:{yaw:12,pitch:-12,fov:34},3:{yaw:10,pitch:62,fov:72},4:{yaw:8,pitch:-55,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['IAS.led1','IAS.led2','IAS.led3'],hdg:['HDG.led1','HDG.led2','HDG.led3'],vs:['VS.led1','VS.led2','VS.led3','VS.led4','VS.ledminus'],alt:['ALT.led1','ALT.led2','ALT.led3','ALT.led4','ALT.led5'],hide:/\.(led\d|ledminus|ind)$/}},
  B787:{base:'models/fg-b787deck/',eye:[-0.568,2.20,-25.95],centre:[0,1.9,-26.4],map:MAP8,extra:B8BTN,hide:/^$/,centred:{'Yoke':1,'Yoke.001':1,'SPD.knob':1,'HDG.knob':1,'ALT.knob':1,'VS.knob':1},
    presets:{1:{yaw:0,pitch:-10,fov:66},2:{yaw:12,pitch:-12,fov:34},3:{yaw:10,pitch:62,fov:72},4:{yaw:8,pitch:-55,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['APias.1','APias.10','APias.100'],hdg:['APhdg.1','APhdg.10','APhdg.100'],vs:['APvs.1','APvs.10','APvs.100','APvs.1000'],alt:['APalt.1','APalt.10','APalt.100','APalt.1000','APalt.10000'],hide:/^(APmach\.|APiasind|APmachind|APvsnegative|APvs\.minus1)/}},
  B737:{base:'models/fg-b737deck/',eye:[-0.52,1.27,-17.02],centre:[0,1.0,-17.4],map:MAP3,extra:B3BTN,hide:/^$/,centred:{'yoke.l':1,'yoke.r':1,'IASknb':1,'HDG-SEL_1':1,'ALT-SEL_1':1,'trimwheellh':1,'trimwheelrh':1},
    presets:{1:{yaw:0,pitch:-12,fov:66},2:{yaw:10,pitch:-14,fov:34},3:{yaw:8,pitch:62,fov:72},4:{yaw:8,pitch:-55,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['IAS.1','IAS.2','IAS.3'],hdg:['HDG.1','HDG.2','HDG.3'],vs:['VS.1','VS.2','VS.3','VS.4','VS.5','VS.ledminus'],alt:['ALT.1','ALT.2','ALT.3','ALT.4','ALT.5'],hide:/^(MACH\.|MACHknb|VS\.\dneg|CMD-A2|CMD-B2|CWS-|N1-2|SPEED-2|LVL-CHG2|L-NAV2|VOR-LOC2|APP2|HDG-HLD2|ALT-HLD2|V\/S2|LeftCtnLit|RightCtnLit|LeftFireWarnLit|RightFireWarnLit)/}},
  B747:{base:'models/fg-b748deck/',eye:[-0.537,3.91,-28.0],centre:[0,3.5,-28.5],map:MAP4,extra:B4BTN,hide:/^$/,centred:{left_yoke:1,right_yoke:1,'sw.alt':1,'sw.hdg':1,'sw.spd':1},
    presets:{1:{yaw:0,pitch:-12,fov:66},2:{yaw:10,pitch:-12,fov:34},3:{yaw:8,pitch:62,fov:72},4:{yaw:8,pitch:-55,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['IAS.Digit1','IAS.Digit2','IAS.Digit3'],hdg:['Hdg.Digit1','Hdg.Digit2','Hdg.Digit3'],vs:['VS.Digit1','VS.Digit2','VS.Digit3','VS.Digit4','VS.ledminus'],alt:['Alt.Digit1','Alt.Digit2','Alt.Digit3','Alt.Digit4','Alt.Digit5'],hide:/(_lit$|^Mach\.Digit|^mach\.ind|^ias\.ind)/}},
  A220:{base:'models/fg-a220deck/',eye:[-0.5,-1.54,-16.38],centre:[0,-1.8,-16.9],map:MAP22,extra:B22BTN,hide:/^$/,centred:{'ias.knb':1,'hdg.knb':1,'alt.knb':1,'vs.knb':1},
    presets:{1:{yaw:0,pitch:-12,fov:66},2:{yaw:42,pitch:-18,fov:40},3:{yaw:30,pitch:60,fov:75},4:{yaw:60,pitch:-50,fov:62},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['ias.1','ias.10','ias.100'],hdg:['hdg.1','hdg.10','hdg.100'],vs:['vs.1','vs.10','vs.100','vs.1000','vs.-'],alt:['alt.1','alt.10','alt.100','alt.1000','alt.10000'],hide:/^(m\.|vs\.\d+\.-)/}},
  A380:{base:'models/fg-a380deck/',eye:[-0.54,7.10,10.37],centre:[0,6.7,9.9],map:MAP38,hide:/^$/,centred:{'spd-sel':1,'hdg-sel':1,'alt-sel':1,'vs-sel':1},
    presets:{1:{yaw:0,pitch:-10,fov:66},2:{yaw:12,pitch:-6,fov:34},3:{yaw:8,pitch:62,fov:72},4:{yaw:8,pitch:-55,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['w.spd'],hdg:['w.hdg'],vs:['w.vs'],alt:['w.alt'],hide:/^w\.never$/}},
  A350:{base:'models/fg-a350deck/',eye:[-0.55,2.42,3.12],centre:[0,2.0,2.5],map:MAP35,hide:/^$/,centred:{'spd.knb':1,'hdg.knb':1,'alt.knb':1,'vs.knb':1},
    presets:{1:{yaw:0,pitch:-16,fov:66},2:{yaw:38,pitch:-14,fov:34},3:{yaw:32,pitch:58,fov:75},4:{yaw:35,pitch:-50,fov:60},5:{yaw:-75,pitch:-5,fov:64}},
    mcp:{ias:['w.spd'],hdg:['w.hdg'],vs:['w.vs'],alt:['w.alt'],hide:/^w\.never$/}}};
D.use('A320N');
function texLoad(f,base){ return new Promise(res=>{ new THREE.TextureLoader().load(base+f,t=>{ t.encoding=THREE.sRGBEncoding; t.anisotropy=8; res(t); },undefined,()=>res(null)); }); }
async function gunzip(r){ const b=await r.arrayBuffer(), u=new Uint8Array(b,0,2); if(u[0]!==0x1f||u[1]!==0x8b)return b; /* already decoded by the server */ if(typeof DecompressionStream==='undefined')throw new Error('no DecompressionStream'); return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
D.load=function(){ if(D._p)return D._p; const my=st, C=CFG[D.kind], BASE=C.base; my.loading=true; my._p=(async()=>{
  const [j,bin,tm]=await Promise.all([fetch(BASE+'deck.json').then(r=>r.json()),fetch(BASE+'deck.bin.gz').then(r=>{ if(!r.ok)throw new Error('deck '+r.status); return gunzip(r); }),fetch(BASE+'tex.json').then(r=>r.json())]);
  const texs={}; await Promise.all(Object.entries(tm).map(async([k,f])=>{ texs[k]=await texLoad(f,BASE); }));
  const root=new THREE.Group(); root.name='fgDeck'; root.visible=false;
  const cache={}; const lo=j.lo, sc=j.sc;
  function mat(e){ const key=(e.tex||'')+'|'+e.rgb.join(',')+'|'+e.two+'|'+e.trans; if(cache[key])return cache[key]; const map=e.tex?texs[e.tex]:null; let m;
    if(/^(fd_glare|hud|inop|hud_box_grid)\.png$/.test(e.tex)) m=new THREE.MeshStandardMaterial({map,roughness:0.15,metalness:0,transparent:true,depthWrite:false,opacity:0.45});
    else if(map){ const cut=/(ECAM|fcu|fcu2|MCDU_screen|dcdu-screen)\.png$/.test(e.tex); m=new THREE.MeshStandardMaterial({map,roughness:e.tex==='fd_leather.png'?0.55:0.78,metalness:0,transparent:cut,alphaTest:cut?0.05:0,emissive:0x000000,emissiveMap:map}); }
    else m=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(...e.rgb),roughness:0.7,metalness:0});
    if(e.trans>0.01&&!map){ m.transparent=true; m.opacity=1-e.trans; m.depthWrite=false; }
    // three r128 writes a texture's alpha into the canvas even for opaque materials, and the real-world scenery is
    // drawn behind the canvas, so label overlays (alpha PNGs on top of panel faces) let the city show through.
    // Cut those overlays out like FlightGear does and always write full alpha for opaque parts.
    if(!m.transparent){ if(map&&/\.(png|webp)$/i.test(tm[e.tex]||''))m.alphaTest=Math.max(m.alphaTest,0.4); m.onBeforeCompile=sh=>{ sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n\tgl_FragColor.a=1.0;'); }; }
    if(e.two)m.side=THREE.DoubleSide; m.envMapIntensity=0.45; cache[key]=m; my.mats.push(m); return m; }
  for(const e of j.parts){
    // movable parts hinge at the bottom centre of their bounding box (offset applied here: translate() would break the int8 normals in r128)
    const pv=e.name?new THREE.Vector3((e.lo[0]+e.hi[0])/2,C.centred[e.name]?(e.lo[1]+e.hi[1])/2:e.lo[1],(e.lo[2]+e.hi[2])/2):new THREE.Vector3();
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
    if(e.name&&/screen/.test(e.name)){ m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x050505})); if(e.name==='uecam.screen2'){ m.visible=false; } else my.screens[e.name]=m; }
    else { const mm=mat(e); if(e.ao!=null&&!mm.vertexColors){ mm.vertexColors=true; } m=new THREE.Mesh(g,mm); m.castShadow=true; m.receiveShadow=true; }
    if(C.hide.test(e.tex))m.visible=false; // HUD combiner is an option the A320neo here doesn't have
    if(e.name){ const h=new THREE.Group(); h.position.copy(pv); h.add(m); root.add(h); m.userData.hinge=h; m.userData.c=new THREE.Vector3(0,(e.hi[1]-e.lo[1])/2,0); my.parts[e.name]=m; }
    else root.add(m);
    g.computeBoundingSphere(); m.name=e.name||'';
  }
  my.group=root; my.ready=true; my.loading=false; return root; })(); return my._p; };

// hand the built-in cockpit's screens and controls over to the deck
D.attach=function(fgRoot){ const C=FS.cockpit; if(!C||!D.group)return; fgRoot.add(D.group); const FP=FS.fgPlane; for(const m of D.mats){ FP.mats.push(m); if(FP._rt){ m.envMap=FP._rt.texture; m.needsUpdate=true; } }
  for(const sc of C.scr||[]){ const nm=sc.kind==='pfd'?(sc.side?'pfd2.screen':'pfd1.screen'):sc.kind==='nd'?(sc.side?'ND_R.screen':'ND.screen'):sc.kind==='ewd'?'uecam.screen':sc.kind==='sd'?'lecam.screen':sc.kind==='mcdu'?(C.mcdus.indexOf(sc.mcdu)===1?'mcdu2.screen':'mcdu1.screen'):null;
    const m=nm&&D.screens[nm]; if(m){ const mm=new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,emissiveMap:sc.t,roughness:CFG[D.kind].scrRough||0.08,metalness:0,envMapIntensity:0.35,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8}); if(FS.fgPlane._rt)mm.envMap=FS.fgPlane._rt.texture; FS.fgPlane.mats.push(mm); m.material=mm;
      // lift each screen 3 mm towards the pilot so bezels that sit flush with it can't cut through (777 CDU)
      if(!m.userData.lifted){ m.userData.lifted=1; m.geometry.computeBoundingBox(); const c=m.geometry.boundingBox.getCenter(new THREE.Vector3()); if(m.userData.hinge)c.add(m.userData.hinge.position); /* geometry sits relative to its hinge: back to deck coordinates, or the lift points away from the pilot */ m.position.addScaledVector(D.eye.clone().sub(c).normalize(),0.003); } } }
  const K=CFG[D.kind]; (D.kind==='A320'?fcuBuild:mcpBuild)();
  D.oldClick=C.clickables.slice(); D.newClick=[];
  for(const o of D.oldClick){ const def=o.userData.ctl; if(!def)continue; const fn=K.map[def.name]; const m=fn&&D.parts[fn]; if(!m||m.userData.ctl)continue; m.userData.ctl=def; D.newClick.push(m); }
  for(const [n,def] of Object.entries(K.extra||{})){ const m=D.parts[n]; if(m&&!m.userData.ctl){ m.userData.ctl=def; D.newClick.push(m); } }
  D.wired=true; };
D.setActive=function(on){ const C=FS.cockpit; if(!D.wired||on===D.active)return; D.active=on; C.clickables.length=0; for(const o of (on?D.newClick:D.oldClick))C.clickables.push(o); };

// FCU windows: FlightGear's digit decals are replaced by our own amber read-outs
function fcuBuild(){ const FCU=D.fcu; const P=D.parts; for(const n of ['spd.dash','vs.dash'])if(P[n])P[n].visible=false;
  // digit row of the FCU display strip (deck frame, metres)
  const win=(x,w,draw)=>{ const h=0.0048, cv=document.createElement('canvas'); cv.width=Math.round(w*12000); cv.height=Math.round(h*12000); const t=new THREE.CanvasTexture(cv);
    const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false,transparent:true})); q.position.set(x,0.4071,-16.8509); D.group.add(q); FCU.push({cv,t,draw,key:'',col:'#ffa31a',glow:'#ff8a00',bg:'#121110'}); };
  win(-0.0935,0.021,()=>S.fcu.spdMan?'---':(S.fcu.mach?'.'+String(Math.round((S.fcu.machV||0.78)*100)):String(Math.round(S.fcu.spd))));
  win(-0.0540,0.021,()=>{ const nav=S.ap.lat==='NAV'&&!S.fcu.hdgMan; return nav&&!S.fcu.hdgPreset?'---':String(Math.round(S.fcu.hdg)%360||360).padStart(3,'0'); });
  win(0.0490,0.032,()=>String(S.fcu.alt).padStart(5,'0'));
  win(0.0900,0.027,()=>{ const v=S.fcu.vs; return S.ap.vert==='V/S'?(v>=0?'+':'-')+String(Math.abs(v/100)|0).padStart(2,'0')+'oo':'-----'; }); }
function fcuTick(){ for(const f of D.fcu){ const v=S.elec.ac?f.draw():''; if(v===f.key)continue; f.key=v; const g=f.cv.getContext('2d'),W=f.cv.width,H=f.cv.height; g.fillStyle=f.bg; g.fillRect(0,0,W,H);
  g.font='bold '+Math.round(H*0.8)+'px "B612 Mono","DejaVu Sans Mono",monospace'; g.textAlign='center'; g.textBaseline='middle'; g.shadowColor=f.glow; g.shadowBlur=H*0.15; g.fillStyle=f.col; g.fillText(v,W/2,H*0.54); f.t.needsUpdate=true; } }
// per-frame: levers, sidestick, lights, night panel glow
const S=FS.S;
D.update=function(){ if(!D.active)return; const P=D.parts, rot=(n,x,z)=>{ const m=P[n]; if(m){ m.userData.hinge.rotation.x=x||0; m.userData.hinge.rotation.z=z||0; } };
  const vis=(n,v)=>{ if(P[n])P[n].visible=!!v; };
  if(D.kind==='B777'){ upd777(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='B787'){ upd787(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='B737'){ upd737(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='B747'){ upd747(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='A380'){ upd380(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='A220'){ upd220(P,rot,vis); night(); fcuTick(); return; }
  if(D.kind==='A350'){ upd350(P,rot,vis); night(); fcuTick(); return; }
  rot('thr_l_body',-(S.ctl.thr[0])*0.55); rot('thr_r_body',-(S.ctl.thr[1])*0.55); rot('thr_l_button',-(S.ctl.thr[0])*0.55); rot('thr_r_button',-(S.ctl.thr[1])*0.55);
  rot('FlapsLever',S.ctl.flapLever*0.16-0.3); rot('SpdBrk',S.ctl.sb*0.6);
  const sx=S.ctl.sx||0, sy=S.ctl.sy||0; rot('sidestick_1',-sy*0.28,-sx*0.28); rot('sidestick_2',-sy*0.28,-sx*0.28);
  const gl=P.gear_lever; if(gl)gl.userData.hinge.position.y+=0; 
  vis('ap1_led',S.fcu.ap1); vis('ap2_led',S.fcu.ap2); vis('a-thr_led',S.fcu.athr); vis('appr_led',S.fcu.appr); vis('loc_led',S.fcu.loc);
  const fd=S.fcu.efis&&S.fcu.efis[0]?S.fcu.efis[0].fd:true; vis('fd1_led',fd);
  const blink=Math.floor(performance.now()/400)%2; vis('master_warning_on',S.warn.master===3&&!S.warn.silenced&&blink); vis('master_caution_on',S.warn.master===2&&!S.warn.silencedC);
  const gd=S.gearPos>0.98, tr=S.gearPos>0.02&&S.gearPos<0.98; for(const s of ['l','n','r']){ vis(s+'gear_down',gd); vis(s+'gear_unlk',tr); }
  night(); fcuTick();
};
// night: panels go dark, the engraved labels and lit buttons keep a soft integral-lighting glow
function night(){
  const nt=!!FS.night, il=S.lt&&S.lt.integ!=null?S.lt.integ:1, em=nt?il*0.07:0, col=nt?0.4:1; if(em!==D._em||col!==D._col){ D._em=em; D._col=col; for(const m of D.mats){ if(m.emissiveMap)m.emissive.setScalar(em); if(m.map)m.color.setScalar(col); else if(D.kind==='B737'||D.kind==='B747'||D.kind==='A380'||D.kind==='A220'||D.kind==='A350'){ if(!m.userData.base)m.userData.base=m.color.clone(); m.color.copy(m.userData.base).multiplyScalar(col); } } }
}
// 777: levers, yoke, MCP bar lights
function upd777(P,rot,vis){ const c=S.ctl;
  rot('LHThrottle',-(c.thr[0])*0.62); rot('RHThrottle',-(c.thr[1])*0.62);
  rot('FlapLever',-0.32+(c.flapLever||0)/FS.sim.flapMax()*0.64); rot('SpdBrkLever',(c.sb||0)*0.6); rot('BrkLever',c.pbrk?0.5:0);
  const gl=P.GearLever; if(gl){ gl.position.y=c.gear?-0.028:0; if(P['GearLever.001'])P['GearLever.001'].position.y=gl.position.y; }
  const sx=c.sx||0, sy=c.sy||0, pz=-sy*0.07;
  for(const n of ['Yoke','Yoke.001']){ const m=P[n]; if(m){ m.userData.hinge.rotation.z=-sx*1.2; m.position.z=pz; } }
  if(P.Yokeshaft)P.Yokeshaft.userData.hinge.rotation.x=-sy*0.1;
  rot('FD_toggle',(S.fcu.efis&&S.fcu.efis[0]&&S.fcu.efis[0].fd===false)?0:-0.5);
  const v=S.ap.vert||'', l=S.ap.lat||'';
  vis('AP_toggle',S.fcu.ap1||S.fcu.ap2); vis('AT_toggle',S.fcu.athr); vis('APP_toggle',S.fcu.appr); vis('LOC_toggle',S.fcu.loc);
  vis('LNAV_toggle',l==='NAV'); vis('VNAV_toggle',v==='CLB'||v==='DES'); vis('FLCH_toggle',/^OP /.test(v)); vis('HDG_toggle',l==='HDG'); vis('ALT_toggle',/^ALT/.test(v)); vis('VS_toggle',v==='V/S');
  const blink=Math.floor(performance.now()/400)%2; const w=S.warn.master===3&&!S.warn.silenced&&blink, ca=S.warn.master===2&&!S.warn.silencedC;
  vis('MST_WRN_L',w); vis('MST_WRN_R',w); vis('MST_CTN_L',ca); vis('MST_CTN_R',ca); }
// 787: levers, yokes, MCP bar lights
function upd787(P,rot,vis){ const c=S.ctl;
  rot('throttle.l',-(c.thr[0])*0.62); rot('throttle.r',-(c.thr[1])*0.62);
  rot('flaps.lever',-0.32+(c.flapLever||0)/FS.sim.flapMax()*0.64); rot('spdbrk.lever',(c.sb||0)*0.6);
  const gl=P.gearlever; if(gl)gl.position.y=c.gear?-0.028:0;
  const sx=c.sx||0, sy=c.sy||0, pz=-sy*0.07;
  for(const n of ['Yoke','Yoke.001','apdisc','apdisc.001']){ const m=P[n]; if(m){ if(n[0]==='Y')m.userData.hinge.rotation.z=-sx*1.2; m.position.z=pz; } }
  if(P.yokepitch)P.yokepitch.userData.hinge.rotation.x=-sy*0.1;
  const v=S.ap.vert||'', l=S.ap.lat||'';
  vis('AP.toggle',S.fcu.ap1||S.fcu.ap2); vis('AT.toggle',S.fcu.athr); vis('APP.toggle',S.fcu.appr); vis('LOC.toggle',S.fcu.loc); vis('FD.toggle',!(S.fcu.efis&&S.fcu.efis[0]&&S.fcu.efis[0].fd===false));
  vis('LNAV.toggle',l==='NAV'); vis('VNAV.toggle',v==='CLB'||v==='DES'); vis('FLCH.toggle',/^OP /.test(v)); vis('HDG.toggle',l==='HDG'); vis('ALT.toggle',/^ALT/.test(v)); vis('VS.toggle',v==='V/S'); }
// 737: levers, yokes, MCP bar lights, master caution / fire warning
function upd737(P,rot,vis){ const c=S.ctl;
  rot('quadone',-(c.thr[0])*0.62); rot('quadtwo',-(c.thr[1])*0.62);
  rot('flaparm',(c.flapLever||0)/FS.sim.flapMax()*0.62); rot('sbarm',(c.sb||0)*0.6);
  const gl=P.lghandle; if(gl)gl.position.y=c.gear?0:0.035;
  const sx=c.sx||0, sy=c.sy||0, pz=-sy*0.07;
  for(const n of ['yoke.l','yoke.r','apdisengage.l','apdisengage.r']){ const m=P[n]; if(m){ if(n[0]==='y')m.userData.hinge.rotation.z=-sx*1.2; m.position.z=pz; } }
  for(const n of ['colum.l','colum.r'])if(P[n])P[n].userData.hinge.rotation.x=-sy*0.1;
  const v=S.ap.vert||'', l=S.ap.lat||'', at=S.fcu.athr, n1=at&&/CLB|TOGA|FLX/.test(v);
  vis('CMD-A2',S.fcu.ap1); vis('CMD-B2',S.fcu.ap2); vis('N1-2',n1); vis('SPEED-2',at&&!n1&&!S.fcu.spdMan);
  vis('L-NAV2',l==='NAV'); vis('LVL-CHG2',/^OP /.test(v)); vis('HDG-HLD2',l==='HDG'); vis('ALT-HLD2',/^ALT/.test(v)); vis('V/S2',v==='V/S'); vis('APP2',S.fcu.appr); vis('VOR-LOC2',S.fcu.loc);
  const blink=Math.floor(performance.now()/400)%2, w=S.warn.master===3&&!S.warn.silenced&&blink, ca=S.warn.master===2&&!S.warn.silencedC;
  for(const s of ['Left','Right']){ vis(s+'FireWarnLit',w); vis(s+'FireWarn',!w); vis(s+'CtnLit',ca); vis(s+'Ctn',!ca); } }
// 747-8: four thrust levers on two channels, yokes, MCP bar lights, master caution / warning
function upd747(P,rot,vis){ const c=S.ctl;
  rot('throttle_eng.1',-(c.thr[0])*0.62); rot('throttle_eng.2',-(c.thr[0])*0.62); rot('throttle_eng.3',-(c.thr[1])*0.62); rot('throttle_eng.4',-(c.thr[1])*0.62);
  rot('flap_handle',(c.flapLever||0)/FS.sim.flapMax()*0.62); rot('speedbrake',(c.sb||0)*0.6);
  const gl=P.gear_handle; if(gl)gl.position.y=c.gear?0:0.035;
  const sx=c.sx||0, sy=c.sy||0, pz=-sy*0.07;
  for(const n of ['left_yoke','right_yoke']){ const m=P[n]; if(m){ m.userData.hinge.rotation.z=-sx*1.2; m.position.z=pz; } }
  for(const n of ['left_column','right_column'])if(P[n])P[n].userData.hinge.rotation.x=-sy*0.1;
  const v=S.ap.vert||'', l=S.ap.lat||'', at=S.fcu.athr, n1=at&&/CLB|TOGA|FLX/.test(v);
  vis('CMD_L_lit',S.fcu.ap1); vis('CMD_C_lit',S.fcu.ap2); vis('THR_lit',n1); vis('SPD_lit',at&&!n1&&!S.fcu.spdMan);
  vis('LNAV_lit',l==='NAV'); vis('VNAV_lit',v==='CLB'||v==='DES'); vis('FLCH_lit',/^OP /.test(v)); vis('HDG_HOLD_lit',l==='HDG'); vis('ALT_HOLD_lit',/^ALT/.test(v)); vis('VS_lit',v==='V/S'); vis('APP_lit',S.fcu.appr); vis('LOC_lit',S.fcu.loc);
  const blink=Math.floor(performance.now()/400)%2, w=S.warn.master===3&&!S.warn.silenced&&blink, ca=S.warn.master===2&&!S.warn.silencedC;
  vis('warning_lit',w); vis('warning_unlit',!w); vis('caution_lit',ca); vis('caution_unlit',!ca); }
// A220: levers, sidesticks and the FCP mode lights (lit lens shown, dark lens hidden)
function upd220(P,rot,vis){ const c=S.ctl, ap=S.ap, v=ap.vert||'';
  rot('throttleL',-(c.thr[0])*0.55); rot('throttleR',-(c.thr[1])*0.55);
  rot('flaps',(c.flapLever||0)/FS.sim.flapMax()*0.6); rot('spoiler',(c.sb||0)*0.6);
  const gl=P.gearhandle; if(gl)gl.position.y=c.gear?0:0.03;
  const sx=c.sx||0, sy=c.sy||0; for(const n of ['sidestick_1','sidestick_2','sidestick_3','sidestick_4','sidestick_button1','sidestick_button2'])rot(n,-sy*0.28,-sx*0.28);
  const L={ap:FS.sim.apEngaged(),at:!!S.fcu.athr,appr:!!S.fcu.appr,nav:ap.lat==='NAV',hdg:ap.lat==='HDG',vs:v==='V/S',flc:/^OP /.test(v),vnav:/^(CLB|DES)$/.test(v),althld:/^ALT/.test(v),fpa:false,halfbank:false};
  for(const k in L){ vis(k+'.lt',L[k]); vis(k+'.lt.off',!L[k]); } }
// A350: two thrust levers, sidesticks, flap and speed brake levers, gear lever
function upd350(P,rot,vis){ const c=S.ctl;
  rot('throttle_left',-(c.thr[0])*0.55); rot('throttle_right',-(c.thr[1])*0.55);
  rot('flapselector',(c.flapLever||0)/FS.sim.flapMax()*0.6); rot('speed_brake',(c.sb||0)*0.6);
  const gl=P.gearlever; if(gl)gl.position.y=c.gear?0:0.03;
  const sx=c.sx||0, sy=c.sy||0; for(const n of ['sidestick_1','sidestick_2','sidestick_3','sidestick_4','sidestick_button1','sidestick_button2'])rot(n,-sy*0.28,-sx*0.28); }
// A380: four thrust levers on two channels, sidesticks, flap and speed brake levers
function upd380(P,rot,vis){ const c=S.ctl;
  rot('throttle_1',-(c.thr[0])*0.55); rot('throttle_2',-(c.thr[0])*0.55); rot('throttle_3',-(c.thr[1])*0.55); rot('throttle_4',-(c.thr[1])*0.55);
  rot('flapselector',(c.flapLever||0)/FS.sim.flapMax()*0.6); rot('speed_brake',(c.sb||0)*0.6);
  const gl=P['lever.gear']; if(gl)gl.position.y=c.gear?0:0.03;
  const sx=c.sx||0, sy=c.sy||0; rot('sidestickL',-sy*0.28,-sx*0.28); rot('sidestickR',-sy*0.28,-sx*0.28); }
// 777 MCP windows: the FlightGear digit strips are replaced by our own read-outs (white LCD digits)
function mcpBuild(){ const P=D.parts, FCU=D.fcu, MC=CFG[D.kind].mcp, box=(names)=>{ const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; let n=0;
    for(const nm of names){ const m=P[nm]; if(!m)continue; n++; m.visible=false; m.updateMatrixWorld(); m.geometry.computeBoundingBox(); const b=m.geometry.boundingBox.clone(); b.min.add(m.userData.hinge.position); b.max.add(m.userData.hinge.position); for(let i=0;i<3;i++){ lo[i]=Math.min(lo[i],b.min.getComponent(i)); hi[i]=Math.max(hi[i],b.max.getComponent(i)); } } return n?{lo,hi}:null; };
  for(const nm of Object.keys(P))if(MC.hide.test(nm)&&!/^(Mouse|ACP)/.test(nm))P[nm].visible=false;
  const win=(names,draw)=>{ const b=box(names); if(!b)return; const w=b.hi[0]-b.lo[0]+0.004, h=Math.hypot(b.hi[1]-b.lo[1],b.hi[2]-b.lo[2])+0.003;
    const cv=document.createElement('canvas'); cv.width=Math.round(w*12000); cv.height=Math.round(h*12000); const t=new THREE.CanvasTexture(cv);
    const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));
    q.position.set((b.lo[0]+b.hi[0])/2,(b.lo[1]+b.hi[1])/2,(b.lo[2]+b.hi[2])/2+0.0008); q.rotation.x=-Math.atan2(b.hi[2]-b.lo[2],b.hi[1]-b.lo[1]); D.group.add(q);
    FCU.push({cv,t,draw,key:'',col:'#eef3f6',glow:'#9fd2ff',bg:'#0b0c0d'}); };
  win(MC.ias,()=>S.fcu.spdMan?(D.kind==='A380'||D.kind==='A220'||D.kind==='A350'?'---':''):(S.fcu.mach?'.'+String(Math.round((S.fcu.machV||0.84)*1000)):String(Math.round(S.fcu.spd))));
  win(MC.hdg,()=>String(Math.round(S.fcu.hdg)%360||360).padStart(3,'0'));
  win(MC.vs,()=>{ const vv=S.fcu.vs; return S.ap.vert==='V/S'?(vv<0?'-':'+')+String(Math.abs(vv)):''; });
  win(MC.alt,()=>String(S.fcu.alt)); }
})();
