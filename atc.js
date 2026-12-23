/* Heading Zero: air traffic control. Controllers and your first officer speak the radio calls of a real flight:
   clearance, takeoff, departure, centre handoffs, descent, approach, landing and ground. Real station names and
   frequencies (OurAirports airport-frequencies, public domain), real runway, wind and QNH from the flight. */
(function(){
'use strict';
const sim=FS.sim, S=FS.S; const {FT,dist,wrap360}=sim;
const FQ={"CYUL":{"app":118.9,"atis":127.5,"dep":118.9,"gnd":121.9,"twr":119.9},"CYVR":{"app":128.6,"atis":124.6,"del":121.4,"dep":126.125,"gnd":121.7,"twr":118.7},"CYYZ":{"app":124.475,"del":121.3,"dep":127.575,"gnd":119.1,"twr":118.35},"DNMM":{"app":124.3,"atis":123.8},"EBBR":{"app":118.255,"atis":121.755,"del":121.95,"dep":126.63,"gnd":118.055,"twr":118.605},"EDDB":{"atis":123.78,"gnd":129.505,"twr":118.805},"EDDF":{"app":118.45,"atis":118.03,"del":122.035,"gnd":121.805,"twr":119.905},"EDDM":{"app":120.775,"atis":123.13,"del":121.73,"gnd":121.83,"twr":118.705},"EFHK":{"app":119.1,"atis":135.075,"del":118.125,"gnd":121.8,"twr":118.6},"EGCC":{"app":135.0,"atis":128.175,"del":121.7,"gnd":121.85,"twr":118.625},"EGKK":{"app":126.825,"atis":136.525,"del":121.955,"gnd":121.805,"twr":124.23},"EGLL":{"atis":121.935,"del":121.975,"app":119.725,"gnd":121.7,"twr":118.5},"EGPH":{"app":121.2,"atis":131.35,"gnd":121.75,"twr":118.7},"EHAM":{"app":119.055,"atis":122.2,"del":121.655,"dep":119.055,"gnd":121.56,"twr":118.105},"EIDW":{"app":121.1,"atis":124.525,"del":121.875,"gnd":121.8,"twr":118.6},"EKCH":{"app":118.45,"atis":122.75,"del":119.9,"dep":120.25,"gnd":121.625,"twr":118.1},"ENGM":{"app":119.975,"atis":126.125,"del":121.6,"gnd":121.925,"twr":118.3},"EPWA":{"app":125.055,"atis":120.455,"del":121.605,"gnd":121.905,"twr":118.305},"ESSA":{"app":123.75,"atis":119.0,"del":121.825,"gnd":121.7,"twr":118.5},"FACT":{"app":119.7,"atis":127.0,"del":122.1,"gnd":121.9,"twr":118.1},"FAOR":{"app":123.7,"atis":126.2,"del":121.7,"gnd":121.9,"twr":118.1},"GMMN":{"app":119.9,"atis":126.3,"twr":118.5},"HAAB":{"app":119.7,"atis":128.5,"gnd":121.9,"twr":118.1},"HECA":{"app":119.05,"atis":122.6,"gnd":121.9,"twr":118.1},"HKJK":{"app":122.3,"atis":126.2,"twr":118.7},"KATL":{"app":127.9,"atis":119.65,"del":118.1,"dep":121.225,"gnd":121.65,"twr":119.1},"KBOS":{"app":118.25,"atis":135.0,"del":121.65,"dep":133.0,"gnd":121.75,"twr":128.8},"KDEN":{"app":119.3,"atis":125.6,"del":118.75,"dep":126.1,"gnd":121.85,"twr":124.3},"KDFW":{"app":119.875,"atis":123.775,"del":128.25,"dep":118.55,"gnd":121.65,"twr":124.15},"KEWR":{"app":127.6,"del":118.85,"dep":119.2,"gnd":121.8,"twr":118.3},"KIAD":{"app":120.45,"atis":134.85,"del":135.7,"dep":125.05,"gnd":121.9,"twr":120.1},"KIAH":{"app":120.05,"atis":124.05,"del":128.1,"dep":119.7,"gnd":118.575,"twr":120.725},"KJFK":{"app":125.7,"del":135.05,"dep":135.9,"gnd":121.65,"twr":119.1},"KLAS":{"app":125.025,"atis":132.4,"del":118.0,"dep":125.02,"gnd":121.1,"twr":119.9},"KLAX":{"app":124.3,"atis":133.8,"del":121.4,"dep":124.3,"gnd":121.65,"twr":119.8},"KMCO":{"app":119.4,"atis":121.25,"del":134.7,"gnd":121.8,"twr":118.45},"KMIA":{"app":120.5,"atis":119.15,"del":120.35,"dep":119.45,"gnd":121.8,"twr":118.3},"KORD":{"app":119.0,"atis":135.4,"del":121.6,"dep":125.0,"gnd":121.675,"twr":126.9},"KPHX":{"app":119.2,"atis":127.575,"del":118.1,"gnd":119.75,"twr":118.7},"KSEA":{"app":119.2,"del":128.0,"atis":118.0,"gnd":121.7,"twr":119.9},"KSFO":{"app":128.325,"del":118.2,"dep":120.9,"gnd":121.8,"twr":120.5},"LEBL":{"app":119.1,"atis":118.65,"del":121.8,"gnd":121.65,"twr":118.1},"LEMD":{"app":127.5,"atis":118.25,"del":130.075,"gnd":121.85,"twr":118.07},"LFMN":{"app":124.175,"atis":129.6,"gnd":121.775,"twr":118.7},"LFPG":{"app":121.15,"atis":127.125,"dep":124.35,"gnd":118.1,"twr":119.25},"LFPO":{"app":123.875,"atis":131.35,"dep":127.75,"gnd":121.7,"twr":118.7},"LGAV":{"app":126.575,"atis":136.125,"del":118.675,"dep":128.95,"gnd":121.75,"twr":136.275},"LHBP":{"app":119.5,"atis":132.375,"gnd":121.9,"twr":118.1},"LIMC":{"app":132.7,"atis":120.025,"del":120.9,"dep":126.75,"gnd":121.9,"twr":119.0},"LIRF":{"app":120.175,"atis":121.85,"del":121.725,"gnd":121.8,"twr":118.7},"LKPR":{"app":120.53,"atis":122.16,"del":120.06,"gnd":121.91,"twr":134.56},"LLBG":{"app":120.5,"atis":132.5,"gnd":118.05,"twr":134.6},"LOWW":{"app":134.675,"atis":121.73,"del":122.125,"gnd":121.6,"twr":119.4},"LPPT":{"app":119.1,"atis":124.15,"del":118.95,"gnd":121.75,"twr":118.1},"LSZH":{"app":125.325,"atis":125.725,"del":121.925,"dep":125.95,"gnd":121.902,"twr":118.1},"LTFJ":{},"LTFM":{},"MMMX":{"app":121.2,"atis":127.65,"del":122.1,"dep":120.5,"gnd":121.0,"twr":118.55},"MMUN":{"app":120.4,"atis":127.7,"del":122.1,"dep":119.8,"gnd":121.7},"MPTO":{"app":119.7,"del":129.8,"gnd":121.9,"twr":118.1},"NZAA":{"app":124.3,"atis":127.8,"del":128.2,"gnd":121.9,"twr":118.7},"NZCH":{"app":124.1,"atis":127.2,"gnd":121.9,"twr":118.4},"OBBI":{"app":127.85,"atis":127.2,"gnd":121.675,"twr":118.5},"OEJN":{"app":119.1,"atis":126.2,"del":121.8,"gnd":121.6,"twr":118.2},"OERK":{"app":120.0,"atis":127.15,"gnd":121.6,"twr":118.6},"OKKK":{"app":121.3,"atis":126.225,"gnd":121.7,"twr":118.3},"OMAA":{"app":124.4,"atis":125.1,"twr":119.2},"OMDB":{"app":124.9,"dep":124.45,"gnd":118.35,"twr":118.75},"OPKC":{"app":125.5,"atis":126.7,"gnd":121.6,"twr":118.3},"OTHH":{"atis":128.85},"PANC":{"app":119.1,"atis":118.4,"del":119.4,"gnd":121.9,"twr":118.3},"PHNL":{"atis":127.9,"gnd":121.9,"twr":118.1},"RCTP":{"app":119.6,"atis":127.6,"del":121.8,"dep":128.5,"gnd":121.7,"twr":118.7},"RJAA":{"app":124.4,"atis":128.25,"del":121.9,"dep":124.2,"gnd":121.85,"twr":118.2},"RJBB":{"app":120.25,"atis":127.85,"del":121.9,"dep":119.2,"gnd":121.6},"RJCC":{"app":120.1,"atis":128.6,"del":121.9,"dep":124.7,"gnd":121.6,"twr":118.8},"RJFF":{"app":119.1,"atis":127.2,"del":121.925,"dep":119.7,"gnd":121.7,"twr":118.4},"RJTT":{"app":119.1,"atis":128.8,"dep":120.8,"gnd":118.225,"twr":118.1},"RKPC":{"app":119.0,"atis":126.8,"dep":121.2,"gnd":121.65,"twr":118.1},"RKSI":{"app":120.8,"del":121.0,"dep":121.35,"gnd":121.4,"twr":118.2},"RPLL":{"app":119.7,"atis":126.4,"del":125.1,"gnd":121.9,"twr":118.1},"SAEZ":{"app":124.9,"atis":127.8,"twr":118.6},"SBGL":{"app":119.35,"atis":127.6,"del":121.0,"gnd":121.65,"twr":118.0},"SBGR":{"app":119.8,"atis":127.75,"del":121.0,"gnd":121.7,"twr":132.75},"SCEL":{"app":126.3,"atis":132.1,"del":121.7,"gnd":122.2,"twr":118.1},"SKBO":{"app":119.5,"dep":119.5},"SPIM":{"app":119.7,"atis":127.9,"del":118.5,"gnd":121.9,"twr":118.1},"UUEE":{"app":121.9,"atis":122.075,"gnd":119.0,"twr":120.7},"VABB":{"app":127.9,"atis":126.4,"del":121.85,"gnd":121.9,"twr":118.1},"VCBI":{"app":120.9,"atis":127.2,"gnd":121.9,"twr":118.7},"VHHH":{"app":119.1,"del":129.9,"dep":123.8,"gnd":121.6,"twr":118.2},"VIDP":{"app":126.35,"atis":126.4,"del":121.95,"gnd":121.625,"twr":118.1},"VMMC":{"app":126.3,"atis":126.4,"gnd":121.725,"twr":118.0},"VOBL":{"app":121.25,"atis":128.675},"VOMM":{"app":127.9,"atis":127.45,"gnd":121.9,"twr":118.1},"VTBD":{"app":119.4,"atis":126.4,"gnd":121.9,"twr":118.1},"VTBS":{"atis":127.8},"VVNB":{"atis":127.0,"del":119.25,"gnd":121.65,"twr":118.4},"VVTS":{"app":125.5,"atis":128.0,"gnd":121.9,"twr":118.7},"WIII":{"app":119.75,"atis":126.85,"del":121.95,"gnd":121.6,"twr":118.75},"WMKK":{"app":119.45,"atis":126.45,"del":126.0,"gnd":121.65,"twr":118.5},"WSSS":{"app":120.3,"atis":128.6,"del":121.65,"gnd":124.3,"twr":118.6},"YBBN":{"app":124.7,"atis":125.5,"dep":118.45,"twr":118.0},"YBCG":{"atis":134.5,"twr":118.7},"YMML":{"app":132.0,"atis":118.0,"del":127.2,"dep":118.9,"gnd":121.7,"twr":120.5},"YPAD":{"atis":134.5,"del":126.1,"gnd":121.7,"twr":120.5},"YPPH":{"atis":123.8,"del":118.55,"gnd":121.7,"twr":127.4},"YSCB":{"atis":127.45},"YSSY":{"app":135.1,"del":133.8,"dep":123.0,"gnd":121.7,"twr":120.5},"ZBAA":{"app":119.6,"atis":127.6,"del":121.6,"gnd":121.7,"twr":118.5},"ZBAD":{},"ZGGG":{"app":120.4,"atis":128.6,"del":121.95,"gnd":121.75,"twr":118.1},"ZGSZ":{"app":120.35,"atis":127.45,"del":127.95,"gnd":121.65,"twr":118.45},"ZLXY":{"app":119.6,"atis":127.45,"del":121.6,"dep":128.65,"gnd":121.8,"twr":124.3},"ZPPP":{"app":124.22,"atis":128.45,"gnd":121.85,"twr":118.1},"ZSHC":{"app":125.55,"atis":127.25,"gnd":121.75,"twr":118.3},"ZSPD":{"app":119.75,"atis":127.85,"del":121.95,"gnd":121.65,"twr":118.4},"ZSSS":{"app":119.75,"atis":132.25,"del":121.75,"gnd":121.6,"twr":118.1},"ZUUU":{"app":119.7,"atis":128.6,"gnd":121.85,"twr":123.0}};
/* Radio names: [tower/ground/delivery name, approach/departure name]; others use the city. */
const NAMES={VMMC:['Macau','Macau'],WMKK:['Lumpur','Lumpur'],VTBS:['Suvarnabhumi','Bangkok'],VTBD:['Don Mueang','Bangkok'],WIII:['Soekarno-Hatta','Jakarta'],
  VVTS:['Tan Son Nhat','Ho Chi Minh'],VVNB:['Noi Bai','Hanoi'],RCTP:['Taoyuan','Taipei'],RKSI:['Incheon','Seoul'],RKPC:['Jeju','Jeju'],RJAA:['Narita','Tokyo'],
  RJBB:['Kansai','Kansai'],RJCC:['Chitose','Chitose'],ZBAD:['Daxing','Beijing'],ZSPD:['Pudong','Shanghai'],ZSSS:['Hongqiao','Shanghai'],ZGGG:['Baiyun','Guangzhou'],
  VIDP:['Delhi','Delhi'],OTHH:['Hamad','Doha'],LLBG:['Ben Gurion','Ben Gurion'],LTFJ:['Sabiha','Istanbul'],HAAB:['Bole','Addis'],HKJK:['Jomo Kenyatta','Nairobi'],
  LFPG:['De Gaulle','Paris'],LFPO:['Orly','Paris'],EGLL:['Heathrow','Heathrow Director'],EGKK:['Gatwick','Gatwick Director'],EGPH:['Edinburgh','Scottish'],
  EHAM:['Schiphol','Schiphol'],EBBR:['Brussels','Brussels'],EDDF:['Frankfurt','Langen Radar'],EDDB:['Berlin','Berlin'],LIRF:['Fiumicino','Roma'],LIMC:['Malpensa','Milano'],
  LGAV:['Athens','Athinai'],EKCH:['Kastrup','Copenhagen'],ENGM:['Gardermoen','Oslo'],ESSA:['Arlanda','Stockholm'],EPWA:['Warsaw','Warszawa'],LKPR:['Ruzyne','Praha'],
  UUEE:['Sheremetyevo','Moscow'],KJFK:['Kennedy','New York'],KEWR:['Newark','New York'],KIAD:['Dulles','Potomac'],KDFW:['Regional','Regional'],KLAX:['Los Angeles','SoCal'],
  KSFO:['San Francisco','NorCal'],SBGR:['Guarulhos','Sao Paulo'],SBGL:['Galeao','Rio'],SAEZ:['Ezeiza','Ezeiza'],MPTO:['Tocumen','Panama'],YSCB:['Canberra','Canberra'],
  MMUN:['Cancun','Cancun'],CYUL:['Montreal','Montreal'],SKBO:['El Dorado','Bogota'],ZUUU:['Shuangliu','Chengdu']};
/* US air route traffic control centres (for en-route handoffs over the US). */
const ARTCC=[['Seattle',47.3,-122.3],['Oakland',37.7,-122.2],['Los Angeles',34.6,-118.1],['Salt Lake',40.8,-111.9],['Denver',40.2,-105.1],['Albuquerque',35.2,-106.6],
  ['Minneapolis',44.6,-93.2],['Kansas City',38.9,-94.8],['Fort Worth',32.8,-97.1],['Houston',29.96,-95.3],['Chicago',41.8,-88.3],['Indianapolis',39.7,-86.3],
  ['Memphis',35.1,-89.9],['Cleveland',41.3,-82.2],['Atlanta',33.4,-84.3],['Jacksonville',30.7,-81.9],['Miami',25.8,-80.3],['Washington',39.1,-77.5],
  ['New York',40.8,-73.1],['Boston',42.7,-71.5],['Anchorage',61.2,-149.8],['Honolulu',21.3,-157.9]];
const EUR=new Set(['GB','IE','FR','DE','NL','BE','ES','PT','IT','CH','AT','DK','NO','SE','FI','PL','CZ','HU','GR','RU','TR']);
const NA=new Set(['US','CA']);
/* Transition altitude (ft): above it levels are flight levels. */
const TA={US:18000,CA:18000,MX:18500,AU:10000,NZ:13000,GB:6000,IE:5000,JP:14000,KR:14000,CN:9800,HK:9000,MO:9000,TW:11000,IN:4000,SG:11000,MY:11000,TH:11000,
  ID:11000,PH:11000,VN:9000,AE:13000,QA:13000,SA:13000,BH:13000,KW:13000,IL:15000,BR:7000,AR:3000,CL:10000,CO:18000,PE:18000,PA:18000};
const PHON='Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey Xray Yankee Zulu'.split(' ');
const DW=['zero','one','two','three','four','five','six','seven','eight','niner'];

/* ---------- words ---------- */
const P=(d,s)=>({d,s:s==null?d:s});                 // display text, spoken text
const digits=x=>String(x).split('').map(c=>c==='.'?'decimal':DW[+c]!=null&&/\d/.test(c)?DW[+c]:c).join(' ');
const fqTxt=f=>{ let t=(+f).toFixed(3); t=t.replace(/0+$/,''); if(t.endsWith('.'))t+='0'; return t; };
const FREQ=f=>P(fqTxt(f),digits(fqTxt(f)));
const RWY=id=>{ const m=/^(\d+)([LRC]?)$/.exec(id)||[0,id,'']; const side={L:' left',R:' right',C:A.us?' center':' centre'}[m[2]]||''; return P(id,digits(m[1])+side); };
const HDG=h=>{ const t=String(Math.round(wrap360(h))||360).padStart(3,'0'); return P(t,digits(t)); };
function ALT(ft,ta){ ft=Math.round(ft/100)*100;
  if(ft>ta){ const fl=String(Math.round(ft/100)).padStart(3,'0'); return P('FL'+fl,'flight level '+digits(fl)); }
  const th=Math.floor(ft/1000), hu=Math.round((ft%1000)/100);
  const s=(th?digits(th)+' thousand':'')+(hu?(th?' ':'')+DW[hu]+' hundred':'');
  return P(ft.toLocaleString('en-AU')+' feet',s+' feet'); }
function WIND(){ const w=S.wind; if(!w.spd||w.spd<3)return P('wind calm'); const dir=String(Math.round(wrap360(w.dir)/10)*10||360).padStart(3,'0');
  return P('wind '+dir+' degrees '+Math.round(w.spd)+' knots','wind '+digits(dir)+' degrees, '+digits(Math.round(w.spd))+' knots'); }
function PRESS(cc){ const q=Math.round(S.fms.qnh||1013); if(NA.has(cc)){ const i=(q*0.02953).toFixed(2).replace('.',''); return P('altimeter '+i,'altimeter '+digits(i)); } return P('QNH '+q,'Q N H '+digits(q)); }
const join=parts=>({d:parts.map(p=>typeof p==='string'?p:p.d).join(''),s:parts.map(p=>typeof p==='string'?p:p.s).join('')});

/* ---------- stations ---------- */
const cityOf=a=>(a.city||a.name).split(' (')[0].split(',')[0].replace('Frankfurt am Main','Frankfurt').replace('Montréal','Montreal').replace('Cancún','Cancun').replace('São','Sao').replace('Rio De','Rio de');
function hashN(s){ let h=2166136261; for(const c of s){ h^=c.charCodeAt(0); h=Math.imul(h,16777619); } return h>>>0; }
function fakeF(key,lo,hi){ const h=hashN(key); const n=Math.round(((hi-lo)*40))+1; return +(lo+(h%n)*0.025).toFixed(3); }
function station(a,kind){ const nm=NAMES[a.icao]||[cityOf(a),cityOf(a)], fq=FQ[a.icao]||{}, us=NA.has(a.cc);
  const base=kind==='app'||kind==='dep'?nm[1]:nm[0];
  let f, word;
  if(kind==='del'){ f=fq.del||fq.gnd&&+(fq.gnd+0.15).toFixed(3)||fakeF(a.icao+'del',121.6,121.95); word=us?'Clearance':'Delivery'; }
  else if(kind==='gnd'){ f=fq.gnd||fakeF(a.icao+'gnd',121.6,121.95); word='Ground'; }
  else if(kind==='twr'){ f=fq.twr||fakeF(a.icao+'twr',118.0,120.9); word='Tower'; }
  else if(kind==='dep'){ if(!fq.dep&&fq.app)return station(a,'app'); f=fq.dep||fakeF(a.icao+'dep',123,129); word=a.cc==='AU'?'Departures':'Departure'; }
  else { f=fq.app||fakeF(a.icao+'app',119,127.9); word=/Director|Radar$/.test(base)?'':'Approach'; }
  const name=(base+' '+word).trim(); return {name,say:name.replace('SoCal','So Cal').replace('NorCal','Nor Cal'),f,cc:a.cc,kind}; }
function centre(lat,lon){ let best=null, bd=1e18;
  const near=(n,la,lo,cc)=>{ const d=dist(lat,lon,la,lo); if(d<bd){bd=d;best={n,cc};} };
  for(const a of AIRPORTS)near(cityOf(a),a.lat,a.lon,a.cc);
  if(best.cc==='US'){ bd=1e18; for(const c of ARTCC)near(c[0],c[1],c[2],'US'); }
  let n=best.n, cc=best.cc;
  if(cc==='AU')n=lat>-29.5&&lon>140||lat>-24?'Brisbane':'Melbourne';
  if(cc==='GB')n=lat>55?'Scottish':'London'; if(cc==='IE')n='Shannon'; if(cc==='NZ')n='Christchurch'; if(cc==='JP')n='Tokyo'; if(cc==='KR')n='Incheon';
  if(cc==='DE')n='Langen'; if(cc==='CA')n=lon<-110?'Vancouver':lon<-80?'Toronto':'Montreal';
  const word=cc==='US'?'Center':EUR.has(cc)?(cc==='DE'?'Radar':'Control'):'Centre';
  const name=n+' '+word; return {name,say:name,f:fakeF(name+'ctr',124,135.9),cc,kind:'ctr'}; }

/* ---------- voices ---------- */
const V={list:[],ok:!!window.speechSynthesis};
function loadVoices(){ try{ V.list=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)); }catch(e){ V.list=[]; } }
if(V.ok){ loadVoices(); try{ speechSynthesis.addEventListener('voiceschanged',loadVoices); }catch(e){} }
const LOC={AU:'en-AU',NZ:'en-NZ',GB:'en-GB',IE:'en-IE',US:'en-US',CA:'en-CA',IN:'en-IN',ZA:'en-ZA',SG:'en-SG'};
function rank(v,lang){ let s=0; const l=v.lang.replace('_','-'); if(l===lang)s+=10; else if(lang==='en-NZ'&&l==='en-AU')s+=6; else if(l==='en-GB'&&!/^en-US/.test(lang))s+=3; else if(l==='en-US')s+=2;
  if(/natural|neural|online|premium|enhanced/i.test(v.name))s+=4; if(/google/i.test(v.name))s+=2; if(/novelty|whisper|bells|bad news|bubbles|boing|cellos|good news|jester|organ|superstar|trinoids|zarvox|albert|bahh|fred|junior|ralph|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i.test(v.name))s-=20; return s; }
function voiceFor(st){ if(!V.list.length)return null; const lang=LOC[st.cc]||'en-GB';
  const c=V.list.map(v=>[v,rank(v,lang)]).sort((a,b)=>b[1]-a[1]); const top=c.filter(x=>x[1]>=c[0][1]-2&&x[0]!==A.pilotV).map(x=>x[0]);
  return (top.length?top:c.map(x=>x[0]))[hashN(st.name)%(top.length||c.length)]; }
function pilotVoice(){ if(!V.list.length)return null; const c=V.list.map(v=>[v,rank(v,'en-US')+(/male|daniel|alex|guy|ryan|david|mark|aaron|arthur|thomas|oliver/i.test(v.name)&&!/female/i.test(v.name)?3:0)]).sort((a,b)=>b[1]-a[1]); return c[0][0]; }

/* ---------- state ---------- */
let A={on:false};
const Q=[]; let cur=null, gapT=0, lastLineT=0, mode='voice';
function reset(){ Q.length=0; if(cur){ cur.dead=true; cur=null; } try{ if(V.ok)speechSynthesis.cancel(); }catch(e){} FS.audio&&FS.audio.radio&&FS.audio.radio(false,true); }
function start(o){ reset(); mode=o.atc||'voice'; A={on:mode!=='off'&&o.mode!=='kids',start:o.start,t0:performance.now(),done:{},log:[],drill:o.train||null};
  const el=document.getElementById('radio'); if(el){ el.innerHTML=''; el.classList.remove('on'); }
  if(!A.on)return; const f=S.fms;
  A.dep=f.from; A.arr=f.to; A.us=NA.has(A.arr.cc)||NA.has(A.dep.cc);
  const n=100+Math.floor(Math.random()*800); A.cs={d:'Heading Zero '+n,s:'Heading Zero '+digits(n)};
  let sq; do{ sq=Array.from({length:4},()=>Math.floor(Math.random()*8)).join(''); }while(/^(7[567]00|1200|2000|0000)$/.test(sq)); A.sq=P(sq,digits(sq));
  A.atis=PHON[Math.floor(Math.random()*26)];
  A.clrAlt=S.fcu.alt; A.crz=(f.crzFL||100)*100; A.desAlt=Math.ceil((f.to.elev+3000)/1000)*1000;
  A.routeNm=dist(f.from.lat,f.from.lon,f.to.lat,f.to.lon)/1852;
  A.pilotV=pilotVoice(); A.st=null; }
const taOf=cc=>TA[cc]||(EUR.has(cc)?5000:10000);
const altNow=()=>S.alt/FT;
function altWords(ft,cc){ return ALT(ft,taOf(cc||(A.st?A.st.cc:A.dep.cc))); }
const vsWord=()=>S.d&&S.d.vs>400?'climbing':S.d&&S.d.vs<-400?'descending':'maintaining';

/* A line is said by 'atc' (the station) or 'pilot' (your first officer). parts() runs when the line is spoken,
   so altitudes and wind are current even if the line waited in the queue. */
function atc(st,parts){ Q.push({who:'atc',st,parts}); }
function crew(st,parts){ Q.push({who:'pilot',st,parts}); }
function handoff(from,to,greet){ const cs=A.cs;
  atc(from,()=>[cs,', contact ',P(to.name,to.say),' ',FREQ(to.f),greet?', good day.':'.']);
  crew(from,()=>[P(to.name.split(' ').slice(-1)[0]),' ',FREQ(to.f),', ',cs,greet?', good day.':'.']);
  Q.push({who:'tune',st:to}); }

/* ---------- the flight ---------- */
function plan(now){ const f=S.fms, d=S.d, D=A.done, cs=A.cs; if(!d||!f.from)return;
  if(A.train==='mayday'||A.train==='rto'||A.train==='ga'&&!A.done.ga)return;
  if((A.drill==='fire'||A.drill==='rto')&&S.airborneOnce)return; // drill flights stay with the tower after takeoff
  const once=k=>D[k]?false:(D[k]=true);
  const t=(now-A.t0)/1000, quiet=!cur&&!Q.length;
  const fromNm=dist(S.lat,S.lon,A.dep.lat,A.dep.lon)/1852, toNm=dist(S.lat,S.lon,A.arr.lat,A.arr.lon)/1852;
  const ils=d.ils, ilsNm=ils&&ils.dist!=null?ils.dist/1852:99, agl=altNow()-A.dep.elev;
  const rD=RWY(f.depRwy.id), rA=RWY(f.arrRwy.id);
  const twrA=station(A.arr,'twr'), appA=station(A.arr,'app'), gndA=station(A.arr,'gnd');
  if(S.crashed){ if(once('crash'))reset(); return; }
  /* departure */
  if((A.start==='runway'||A.start==='cold')&&!S.airborneOnce){
    if(t>1.2&&once('clr')){ const del=station(A.dep,'del'); A.st=del; Q.push({who:'tune',st:del});
      crew(del,()=>[P(del.name,del.say),', ',cs,A.dep===A.arr?', request clearance for a local training flight.':', request clearance to '+cityOf(A.arr)+'.']);
      atc(del,()=>[cs,', ',P(del.name,del.say),A.dep===A.arr?', cleared for a local flight':', cleared to '+cityOf(A.arr)+' via flight planned route',', runway ',rD,', climb to ',altWords(A.clrAlt,A.dep.cc),', squawk ',A.sq,'.']);
      crew(del,()=>[A.dep===A.arr?'Cleared local flight':'Cleared to '+cityOf(A.arr),', runway ',rD,', climb to ',altWords(A.clrAlt,A.dep.cc),', squawk ',A.sq,', ',cs,'.']); }
    const rolling=f.phase==='TAKEOFF'||d.gs>30, eng=S.eng.every(g=>g.state==='run');
    if(D.clr&&!D.tko&&((quiet&&!S.paused&&eng&&(A.start==='runway'||!S.ctl.pbrk))||rolling)&&once('tko')){ const twr=station(A.dep,'twr');
      if(!rolling){ Q.push({who:'tune',st:twr}); crew(twr,()=>[P(twr.name,twr.say),', ',cs,', ready for departure, runway ',rD,'.']); }
      else Q.push({who:'tune',st:twr});
      atc(twr,()=>[cs,', ',P(twr.name,twr.say),', ',WIND(),', runway ',rD,', cleared for takeoff.']);
      crew(twr,()=>['Cleared for takeoff, runway ',rD,', ',cs,'.']); }
  }
  if(!S.onGround&&S.airborneOnce&&(A.start==='runway'||A.start==='cold')){
    if(D.liftS==null)D.liftS=S.time;
    if((agl>1500||(S.time-D.liftS>60&&agl>800))&&once('dep')){ const twr=station(A.dep,'twr'), dep=station(A.dep,'dep'); D.tko=true;
      handoff(twr,dep,true);
      crew(dep,()=>[P(dep.name,dep.say),', ',cs,', passing ',altWords(altNow()),' for ',altWords(Math.max(S.fcu.alt,A.clrAlt)),'.']);
      atc(dep,()=>[cs,', ',P(dep.name,dep.say),', identified, climb to ',altWords(A.crz),'.']);
      crew(dep,()=>['Climb to ',altWords(A.crz),', ',cs,'.']); }
  }
  /* en route */
  const enroute=!S.onGround&&A.routeNm>110&&toNm>55&&(A.start==='tod'?true:D.dep&&fromNm>35);
  if(enroute&&!D.app){ if(!D.cT||t-D.cT>20){ D.cT=t; const c=centre(S.lat,S.lon);
      if(!A.ctr||(c.name!==A.ctr.name&&t-(D.hT||0)>240)){ const prev=A.st, first=!A.ctr; A.ctr=c; D.hT=t;
        if(A.start==='tod'&&first){ Q.push({who:'tune',st:c}); }
        else handoff(prev||c,c,true);
        crew(c,()=>[P(c.name,c.say),', ',cs,', ',vsWord(),' ',altWords(altNow(),c.cc),'.']);
        atc(c,()=>[cs,', ',P(c.name,c.say),', identified.']); } } }
  /* descent: when the autopilot is about to start down (casual starts at 22 nm before top of descent) */
  const tdd=d.tdDist, wantDes=altNow()>A.desAlt+1500&&!S.onGround&&((tdd!=null&&tdd<=26)||f.phase==='DESCENT'||(A.start==='tod'&&t>2));
  if(wantDes&&quiet&&toNm>45&&once('des')){ const st=A.st||A.ctr||centre(S.lat,S.lon); if(!A.st)Q.push({who:'tune',st});
    if(A.start==='tod'&&!A.ctr)crew(st,()=>[P(st.name,st.say),', ',cs,', ',vsWord(),' ',altWords(altNow(),st.cc),', request descent.']);
    atc(st,()=>[cs,', descend to ',altWords(A.desAlt,A.arr.cc),', ',PRESS(A.arr.cc),'.']);
    crew(st,()=>['Descend to ',altWords(A.desAlt,A.arr.cc),', ',PRESS(A.arr.cc),', ',cs,'.']); }
  /* approach */
  if(!S.onGround&&A.start!=='final'&&toNm<=42&&(D.dep||A.start==='tod'||A.routeNm<=42)&&quiet&&once('app')){ const from=A.st||A.ctr;
    if(from&&from.name!==appA.name)handoff(from,appA,true); else Q.push({who:'tune',st:appA});
    crew(appA,()=>[P(appA.name,appA.say),', ',cs,', ',vsWord(),' ',altWords(altNow(),A.arr.cc),', information ',A.atis,'.']);
    if(!D.des){ D.des=true; atc(appA,()=>[cs,', ',P(appA.name,appA.say),', descend to ',altWords(A.desAlt,A.arr.cc),', ',PRESS(A.arr.cc),', expect ILS approach runway ',rA,'.']);
      crew(appA,()=>['Descend to ',altWords(A.desAlt,A.arr.cc),', ',PRESS(A.arr.cc),', expect ILS runway ',rA,', ',cs,'.']); }
    else { atc(appA,()=>[cs,', ',P(appA.name,appA.say),', identified, expect ILS approach runway ',rA,'.']); crew(appA,()=>['Expect ILS runway ',rA,', ',cs,'.']); } }
  if(!S.onGround&&D.app&&!D.ils&&(f.phase==='APPROACH'||ilsNm<18)&&quiet&&once('ils')){
    atc(appA,()=>[cs,', cleared ILS approach runway ',rA,'.']); crew(appA,()=>['Cleared ILS runway ',rA,', ',cs,'.']); }
  /* tower */
  if(!S.onGround&&!D.twr&&((A.start==='final'&&t>1.5)||(D.app&&ilsNm<=10.5&&quiet))&&once('twr')){
    if(A.start!=='final')handoff(appA,twrA,true); else Q.push({who:'tune',st:twrA});
    crew(twrA,()=>[P(twrA.name,twrA.say),', ',cs,', ILS runway ',rA,'.']);
    D.cl=true; atc(twrA,()=>[cs,', ',P(twrA.name,twrA.say),', ',WIND(),', runway ',rA,', cleared to land.']);
    crew(twrA,()=>['Cleared to land, runway ',rA,', ',cs,'.']); }
  if(D.ga&&!D.cl&&!S.onGround&&f.phase==='APPROACH'&&ilsNm<9&&d.vs<-200&&quiet){ D.cl=true;
    atc(twrA,()=>[cs,', ',WIND(),', runway ',rA,', cleared to land.']); crew(twrA,()=>['Cleared to land, runway ',rA,', ',cs,'.']); }
  /* after landing */
  if(S.onGround&&S.landing&&d.gs<60&&once('vac')){ Q.length=0;
    atc(twrA,()=>[cs,', vacate when able, contact ',P('Ground','Ground'),' ',FREQ(gndA.f),'.']); crew(twrA,()=>['Ground ',FREQ(gndA.f),', ',cs,'.']); Q.push({who:'tune',st:gndA});
    crew(gndA,()=>[P(gndA.name,gndA.say),', ',cs,', runway ',rA,', vacating.']);
    atc(gndA,()=>[cs,', ',P(gndA.name,gndA.say),', welcome to ',cityOf(A.arr),', taxi to the gate.']); crew(gndA,()=>['Taxi to the gate, ',cs,'.']); }
}
/* Training drills: the tower calls the go-around; the crew calls MAYDAY after an engine fire, or reports a rejected takeoff */
function train(kind,side){ if(!A.on)return; const cs=A.cs; A.train=kind;
  const twrD=station(A.dep,'twr'), twrA=station(A.arr,'twr'), st=A.st||(S.airborneOnce?twrA:twrD); Q.length=0; if(cur)duck();
  if(kind==='ga'){ if(A.st!==twrA)Q.push({who:'tune',st:twrA});
    atc(twrA,()=>[cs,', go around, I say again, go around, aircraft on the runway.']); A.done.trga=true; }
  else if(kind==='mayday'){ Q.push({who:'tune',st});
    crew(st,()=>['Mayday, mayday, mayday, ',cs,', engine ',side==='L'?'left':side==='R'?'right':side==='1'?'one':'two',' fire, ',vsWord(),' ',altWords(Math.round(altNow()/100)*100),', request vectors to return.']);
    atc(st,()=>[cs,', roger mayday, fly runway heading, climb to ',altWords(A.desAlt,A.dep.cc),', you are number one, emergency services are standing by.']);
    crew(st,()=>['Runway heading, ',altWords(A.desAlt,A.dep.cc),', ',cs,'.']); }
  else if(kind==='rto'){ Q.push({who:'tune',st:twrD});
    crew(twrD,()=>[cs,', stopping on the runway, engine failure.']);
    atc(twrD,()=>[cs,', roger, hold position. Emergency services are on their way.']); }
}
function event(e){ if(!A.on)return; const cs=A.cs;
  if(A.train==='mayday'||A.train==='rto')return;
  if(e==='goaround'&&A.arr&&A.done.trga){ A.done.ga=true; A.done.cl=false; A.done.twr=true; A.done.app=true; A.done.ils=true; Q.length=0;
    const twrA=station(A.arr,'twr'); crew(twrA,()=>['Going around, ',cs,'.']); atc(twrA,()=>[cs,', fly runway heading, climb to ',altWords(A.desAlt,A.arr.cc),'.']);
    crew(twrA,()=>['Runway heading, climb to ',altWords(A.desAlt,A.arr.cc),', ',cs,'.']); return; }
  if(e==='goaround'&&A.arr){ const twrA=station(A.arr,'twr'); A.done.ga=true; A.done.cl=false; Q.length=0; if(A.st!==twrA&&(!A.st||A.st.name!==twrA.name))Q.push({who:'tune',st:twrA});
    crew(twrA,()=>[cs,', going around.']);
    atc(twrA,()=>[cs,', roger, fly runway heading, climb to ',altWords(A.desAlt,A.arr.cc),'.']);
    crew(twrA,()=>['Runway heading, climb to ',altWords(A.desAlt,A.arr.cc),', ',cs,'.']); A.done.twr=true; A.done.app=true; A.done.ils=true; }
}

/* ---------- speaking ---------- */
function est(text){ return 900+text.split(/\s+/).length*360; }
function show(line,txt){ A.log.push([Math.round((performance.now()-A.t0)/1000),line.who,line.st.name,fqTxt(line.st.f),txt]); const el=document.getElementById('radio'); if(!el)return;
  const who=line.who==='atc'?line.st.name.toUpperCase():'YOU · '+A.cs.d.toUpperCase();
  const div=document.createElement('div'); div.className='rl '+line.who; div.innerHTML='<b></b><span></span>'; div.firstChild.textContent=who+'  '+fqTxt(line.st.f); div.lastChild.textContent=txt;
  el.appendChild(div); while(el.children.length>3)el.removeChild(el.firstChild); el.classList.add('on'); lastLineT=performance.now(); }
function next(now,paused){ if(cur||paused||now<gapT)return; const line=Q.shift(); if(!line)return;
  if(line.who==='tune'){ A.st=line.st; return next(now,paused); }
  const j=join(line.parts()); line.text=j.d; cur=line; show(line,j.d);
  const atcLine=line.who==='atc'; FS.audio&&FS.audio.radio&&FS.audio.radio(true);
  let fin=false; const done=()=>{ if(fin)return; fin=true; if(cur===line)cur=null; FS.audio&&FS.audio.radio&&FS.audio.radio(false); gapT=performance.now()+(atcLine?700:1100); };
  line.done=done; setTimeout(done,est(j.s)+(mode==='voice'?5000:0));
  if(mode!=='voice'||!V.ok){ setTimeout(done,est(j.s)); return; }
  try{ const u=new SpeechSynthesisUtterance(j.s); const v=atcLine?voiceFor(line.st):A.pilotV; if(v){u.voice=v;u.lang=v.lang;}
    u.rate=atcLine?1.12:1.08; u.pitch=atcLine?0.95+(hashN(line.st.name)%3)*0.05:0.9; u.volume=atcLine?0.8:0.85;
    u.onend=done; u.onerror=done; speechSynthesis.speak(u); }catch(e){ setTimeout(done,est(j.s)); } }
function tick(now,state){ if(!A.on){ return; } if(state==='flight')plan(now); next(now,state!=='flight');
  const el=document.getElementById('radio'); if(el&&el.classList.contains('on')&&!cur&&now-lastLineT>14000)el.classList.remove('on'); }
/* Cockpit callouts and warnings take priority over the radio: cut the current line short. */
function duck(){ if(cur&&mode==='voice'&&V.ok){ const l=cur; try{ speechSynthesis.cancel(); }catch(e){} l.done&&l.done(); } }

FS.atc={start,tick,event,train,stop:reset,duck,station,centre,get A(){return A;},get Q(){return Q;}};
})();
