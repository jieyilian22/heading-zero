/* Round steam-gauge dials along the bottom of the screen in outside views */
(function(){
const G=FS.gauges={}; const DEG=Math.PI/180; let box=null, cv={}, last=0;
const ALL=[['spd','Speed'],['att','Attitude'],['alt','Altitude'],['hdg','Heading'],['vsi','Climb'],['pwr','Power']];
G.init=function(){ box=document.getElementById('dials'); if(!box)return; for(const [k,t] of ALL){ const w=document.createElement('div'); w.className='dial'; w.dataset.k=k; const c=document.createElement('canvas'); c.width=c.height=220; w.appendChild(c); const l=document.createElement('span'); l.textContent=t; w.appendChild(l); box.appendChild(w); cv[k]={c,x:c.getContext('2d'),w}; } };
function face(x,label,ly){ const r=104; x.clearRect(0,0,220,220); x.save(); x.translate(110,110);
  const g=x.createRadialGradient(0,-30,10,0,0,r); g.addColorStop(0,'#2a2f35'); g.addColorStop(1,'#0d1013'); x.fillStyle=g; x.beginPath(); x.arc(0,0,r,0,7); x.fill();
  x.lineWidth=8; x.strokeStyle='#3c434b'; x.beginPath(); x.arc(0,0,r,0,7); x.stroke(); x.lineWidth=2; x.strokeStyle='#8b949c'; x.beginPath(); x.arc(0,0,r-5,0,7); x.stroke();
  if(label){ x.fillStyle='#9aa4ad'; x.font='bold 15px system-ui,sans-serif'; x.textAlign='center'; x.fillText(label,0,ly||62); } }
function ticks(x,a0,a1,n,major,lab,r){ r=r||90; x.strokeStyle='#e8edf2'; x.fillStyle='#e8edf2'; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 15px system-ui,sans-serif';
  for(let i=0;i<=n;i++){ const a=(a0+(a1-a0)*i/n)*DEG; const M=i%major===0; x.lineWidth=M?3:1.5; x.beginPath(); x.moveTo(Math.sin(a)*r,-Math.cos(a)*r); x.lineTo(Math.sin(a)*(r-(M?14:8)),-Math.cos(a)*(r-(M?14:8))); x.stroke(); if(M&&lab){ const t=lab(i); if(t!=null)x.fillText(t,Math.sin(a)*(r-28),-Math.cos(a)*(r-28)); } } }
function needle(x,a,len,col,w){ x.save(); x.rotate(a*DEG); x.fillStyle=col||'#fff'; x.beginPath(); x.moveTo(-(w||4),12); x.lineTo(0,-len); x.lineTo(w||4,12); x.closePath(); x.fill(); x.restore(); }
function hub(x){ x.fillStyle='#555'; x.beginPath(); x.arc(0,0,8,0,7); x.fill(); x.restore(); }
function readout(x,t,y){ x.fillStyle='rgba(0,0,0,.7)'; x.fillRect(-36,(y||26)-12,72,24); x.fillStyle='#7cf29a'; x.font='bold 17px ui-monospace,monospace'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,0,y||26); }
G.tick=function(S,show,mode){ if(!box)return; box.style.display=show?'flex':'none'; document.body.classList.toggle('dials',!!show); if(!show||!S.d)return;
  const now=performance.now(); if(now-last<66)return; last=now; const d=S.d, simple=mode==='kids';
  for(const k in cv)cv[k].w.style.display=simple&&(k==='vsi'||k==='pwr')?'none':'';
  // airspeed
  { const x=cv.spd.x, max=S.mini?300:400, a=v=>-150+300*Math.min(1,Math.max(0,v)/max); face(x,'KNOTS');
    ticks(x,-150,150,max/10,max>250?5:2,i=>(i*10)%(max>250?50:20)===0?i*10:null);
    x.lineWidth=7; const arc=(v0,v1,c)=>{ x.strokeStyle=c; x.beginPath(); x.arc(0,0,94,(a(v0)-90)*DEG,(a(v1)-90)*DEG); x.stroke(); };
    if(d.V&&d.V.vls)arc(d.V.vls*0.85,d.V.vls,'#f0c419'); { const vm=S.mini?260:((d.V&&d.V.vmax)||340); if(vm<max)arc(vm,max,'#e74c3c'); }
    readout(x,Math.round(d.ias)); needle(x,a(d.ias),84); hub(x); }
  // attitude
  { const x=cv.att.x; x.clearRect(0,0,220,220); x.save(); x.translate(110,110); x.beginPath(); x.arc(0,0,100,0,7); x.clip();
    const p=d.att.pitch, b=d.att.bank; x.save(); x.rotate(-b*DEG); const off=p*3;
    x.fillStyle='#3a86d6'; x.fillRect(-160,-320+off,320,320); x.fillStyle='#8a5a2b'; x.fillRect(-160,off,320,320); x.strokeStyle='#fff'; x.lineWidth=2; x.beginPath(); x.moveTo(-160,off); x.lineTo(160,off); x.stroke();
    x.lineWidth=1.5; x.font='11px system-ui'; x.fillStyle='#fff'; x.textAlign='center'; for(const pp of [-20,-10,10,20]){ const y=off-pp*3, w=pp%20?22:36; x.beginPath(); x.moveTo(-w,y); x.lineTo(w,y); x.stroke(); }
    x.restore(); x.restore(); x.save(); x.translate(110,110);
    x.lineWidth=8; x.strokeStyle='#3c434b'; x.beginPath(); x.arc(0,0,104,0,7); x.stroke();
    x.strokeStyle='#fff'; x.lineWidth=2; for(const a of [-60,-30,-20,-10,0,10,20,30,60]){ const r=a*DEG; x.beginPath(); x.moveTo(Math.sin(r)*96,-Math.cos(r)*96); x.lineTo(Math.sin(r)*(a%30?88:82),-Math.cos(r)*(a%30?88:82)); x.stroke(); }
    x.save(); x.rotate(-b*DEG); x.fillStyle='#ffd23f'; x.beginPath(); x.moveTo(0,-94); x.lineTo(-7,-80); x.lineTo(7,-80); x.closePath(); x.fill(); x.restore();
    x.strokeStyle='#ffd23f'; x.lineWidth=5; x.beginPath(); x.moveTo(-58,0); x.lineTo(-20,0); x.lineTo(-10,10); x.moveTo(58,0); x.lineTo(20,0); x.lineTo(10,10); x.stroke(); x.fillStyle='#ffd23f'; x.beginPath(); x.arc(0,0,4,0,7); x.fill(); x.restore(); }
  // altimeter
  { const x=cv.alt.x, ft=S.alt/0.3048; face(x,'FEET',-34); ticks(x,0,360,50,5,i=>i<10?i:null);
    readout(x,Math.round(ft/10)*10,30); needle(x,(ft%10000)/10000*360,52,'#fff',6); needle(x,(ft%1000)/1000*360,84,'#fff',3); hub(x); }
  // heading
  { const x=cv.hdg.x, h=d.att.hdg; face(x); x.save(); x.rotate(-h*DEG); ticks(x,0,360,72,6,null,94);
    x.font='bold 18px system-ui'; x.textAlign='center'; x.textBaseline='middle'; for(let i=0;i<12;i++){ const a=i*30*DEG, t=['N','3','6','E','12','15','S','21','24','W','30','33'][i]; x.fillStyle=i%3?'#e8edf2':'#ffd23f'; x.save(); x.rotate(a); x.fillText(t,0,-64); x.restore(); } x.restore();
    x.fillStyle='#ffd23f'; x.beginPath(); x.moveTo(0,-26); x.lineTo(5,-6); x.lineTo(24,2); x.lineTo(24,7); x.lineTo(5,4); x.lineTo(4,18); x.lineTo(10,24); x.lineTo(-10,24); x.lineTo(-4,18); x.lineTo(-5,4); x.lineTo(-24,7); x.lineTo(-24,2); x.lineTo(-5,-6); x.closePath(); x.fill();
    x.fillStyle='#ff7a59'; x.beginPath(); x.moveTo(0,-104); x.lineTo(-7,-92); x.lineTo(7,-92); x.closePath(); x.fill(); readout(x,String(Math.round(h)%360).padStart(3,'0')+'°',50); x.restore(); }
  // vertical speed
  { const x=cv.vsi.x, max=S.mini?2000:6000, v=Math.max(-max,Math.min(max,d.vs)); face(x,'FT/MIN',36); ticks(x,-170+90-90,170-90-90,12,2,null);
    x.fillStyle='#e8edf2'; x.font='bold 15px system-ui'; x.textAlign='center'; x.textBaseline='middle'; for(const [t,a] of [['0',-90],['UP',-30],['DN',-150]]){ x.fillText(t,Math.sin(a*DEG)*62,-Math.cos(a*DEG)*62); }
    needle(x,-90+v/max*170,84); hub(x); }
  // power
  { const x=cv.pwr.x, n=S.eng.length?S.eng.reduce((s,e)=>s+(e.n1||0),0)/S.eng.length:0; face(x,'POWER %'); ticks(x,-135,135,10,2,i=>i*10);
    readout(x,Math.round(n),30); needle(x,-135+270*Math.min(1,n/100),84,'#7cf29a'); hub(x); }
};
})();
