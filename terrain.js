/* Terrain: real elevation, coastlines, water and city areas from baked free map data
   (Natural Earth, AWS Terrain Tiles, NASA Blue Marble colours). */
(function(){
const T=FS.terrain={ready:false};
const DEG=Math.PI/180, RAD=50000, NE=128, NM=512;
let G=null,C=null; const apt={};
function imgData(url){return new Promise((res,rej)=>{const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);res({w:im.width,h:im.height,d:x.getImageData(0,0,im.width,im.height).data});};im.onerror=()=>rej(url);im.src=url;});}
T.init=async function(){ try{ const [g,c]=await Promise.all([imgData('scenery/global.png'),imgData('scenery/atmos.jpg')]); G=g;C=c; T.ready=true; T.version=(T.version||0)+1; }catch(e){ console.warn('terrain data missing',e); } };
T.loadApt=async function(icao){ if(apt[icao])return apt[icao]; const a=FS.sim.APT[icao]; if(!a)return null;
  try{ const [e,m]=await Promise.all([imgData('scenery/apt/'+icao+'_e.png'),imgData('scenery/apt/'+icao+'_m.png')]);
    const E=new Float32Array(NE*NE); for(let i=0;i<NE*NE;i++)E[i]=e.d[i*4]*256+e.d[i*4+1]-1000;
    const M=new Uint8Array(NM*NM); for(let i=0;i<NM*NM;i++)M[i]=m.d[i*4];
    const rws=(a.ends||[]).map(en=>({lat:en.lat,lon:en.lon,hdg:en.hdg,len:en.len||3000}));
    apt[icao]={icao,lat:a.lat,lon:a.lon,elev:a.elev*0.3048,kx:111320*Math.cos(a.lat*DEG),ky:110950,E,M,rws}; T.version=(T.version||0)+1; return apt[icao];
  }catch(err){ console.warn('no patch',icao); return null; } };
T.unloadExcept=function(list){ for(const k in apt)if(!list.includes(k))delete apt[k]; };
function gpx(lat,lon,ch){ // bilinear sample of global map channel
  const w=G.w,h=G.h; let x=(lon+180)/360*w-0.5, y=(90-lat)/180*h-0.5; if(y<0)y=0; if(y>h-1)y=h-1;
  const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0; const X0=((x0%w)+w)%w,X1=(X0+1)%w,Y1=Math.min(h-1,y0+1); const d=G.d;
  const a=d[(y0*w+X0)*4+ch],b=d[(y0*w+X1)*4+ch],c=d[(Y1*w+X0)*4+ch],e=d[(Y1*w+X1)*4+ch];
  return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy; }
function cpx(lat,lon,out){ const w=C.w,h=C.h; let x=(lon+180)/360*w-0.5,y=(90-lat)/180*h-0.5; if(y<0)y=0; if(y>h-1)y=h-1; const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0; const X0=((x0%w)+w)%w,X1=(X0+1)%w,Y1=Math.min(h-1,y0+1); const d=C.d;
  for(let ch=0;ch<3;ch++){ const a=d[(y0*w+X0)*4+ch],b=d[(y0*w+X1)*4+ch],c=d[(Y1*w+X0)*4+ch],e=d[(Y1*w+X1)*4+ch]; out[ch]=((a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy)/255; } }
function bil(arr,n,u,v){ u=Math.max(0,Math.min(n-1.001,u)); v=Math.max(0,Math.min(n-1.001,v)); const x0=u|0,y0=v|0,fx=u-x0,fy=v-y0,i=y0*n+x0; return (arr[i]*(1-fx)+arr[i+1]*fx)*(1-fy)+(arr[i+n]*(1-fx)+arr[i+n+1]*fx)*fy; }
function mpx(M,u,v){ // returns [water, urban] fractions, bilinear over 4 texels
  u=Math.max(0,Math.min(NM-1.001,u)); v=Math.max(0,Math.min(NM-1.001,v)); const x0=u|0,y0=v|0,fx=u-x0,fy=v-y0,i=y0*NM+x0; const s=[M[i],M[i+1],M[i+NM],M[i+NM+1]],wt=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy]; let wa=0,ur=0; for(let k=0;k<4;k++){ if(s[k]===0)wa+=wt[k]; else if(s[k]===200)ur+=wt[k]; } return [wa,ur]; }
const ss=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const R={h:0,water:0,urban:0,flat:0,rf:0,fe:0};
// main sampler: fills R with height (m MSL), water fraction, urban fraction
T.sample=function(lat,lon){
  if(!T.ready){R.h=0;R.water=0;R.urban=0;R.flat=0;R.rf=0;R.fe=0;return R;}
  let h=gpx(lat,lon,0)*30, land=gpx(lat,lon,1)/255, urb=gpx(lat,lon,2)/255; let water=1-land;
  let flat=0, fe=0, rf=0;
  for(const k in apt){ const p=apt[k]; const x=(lon-p.lon)*p.kx, z=(p.lat-lat)*p.ky; const m=Math.max(Math.abs(x),Math.abs(z)); if(m>=RAD)continue;
    const w=ss(RAD,RAD-6000,m); const u=(x+RAD)/(2*RAD)*NE-0.5, v=(z+RAD)/(2*RAD)*NE-0.5; const hp=bil(p.E,NE,u,v);
    const mm=mpx(p.M,(x+RAD)/(2*RAD)*NM-0.5,(z+RAD)/(2*RAD)*NM-0.5);
    h=h*(1-w)+hp*w; water=water*(1-w)+mm[0]*w; urb=urb*(1-w)+mm[1]*w;
    const d=Math.hypot(x,z); const f=ss(6500,3500,d); if(f>flat){flat=f;fe=p.elev;}
    // runways are always on land (reclaimed land in bays, e.g. Sydney, Hong Kong)
    for(const r of p.rws){ const rx=(r.lon-p.lon)*p.kx, rz=(p.lat-r.lat)*p.ky; const dx=Math.sin(r.hdg*DEG),dz=-Math.cos(r.hdg*DEG); const al=(x-rx)*dx+(z-rz)*dz, cr=Math.abs((x-rx)*dz-(z-rz)*dx);
      if(al>-400&&al<r.len+400&&cr<450){ const k2=ss(450,250,cr)*ss(-400,-150,al)*ss(r.len+400,r.len+150,al); water*=1-k2; flat=Math.max(flat,k2); rf=Math.max(rf,k2); fe=p.elev; } }
  }
  if(h<0)h=0;
  if(water>0.5)h=Math.min(h, water>0.98&&h<8?0:h); // sea level for coastal water
  h=h*(1-flat)+(fe-0.6)*flat;
  R.h=h;R.water=Math.max(0,Math.min(1,water));R.urban=urb*(1-R.water);R.flat=flat;R.rf=rf;R.fe=fe; return R;
};
T.height=function(lat,lon){ const s=T.sample(lat,lon); return s.water>0.5?Math.max(0,s.h):s.h; };
const tmp=[0,0,0];
const lin=c=>Math.pow(c,2.2);
T.color=function(lat,lon,s,out){
  cpx(lat,lon,tmp); let r=tmp[0],g=tmp[1],b=tmp[2];
  // Blue Marble is dark; lift and slightly desaturate, then convert to linear
  const l=(r+g+b)/3; r=(r-l)*1.25+l; g=(g-l)*1.25+l; b=(b-l)*1.1+l; r=Math.min(1,r*1.55+0.04); g=Math.min(1,g*1.6+0.05); b=Math.min(1,b*1.35+0.02);
  // if the coarse colour map thinks this is sea but the detailed mask says land, use a neutral land tone
  if(b>g*1.05&&b>r*1.2){ r=0.42;g=0.47;b=0.30; }
  let R2=lin(r),G2=lin(g),B2=lin(b);
  const sn=Math.max(ss(2600,3800,s.h),ss(62,72,Math.abs(lat))*0.9); R2+=(0.85-R2)*sn; G2+=(0.88-G2)*sn; B2+=(0.92-B2)*sn;
  const u=s.urban*0.7; R2+=(0.21-R2)*u; G2+=(0.25-G2)*u; B2+=(0.18-B2)*u;
  if(s.flat>0.3){ const f=(s.flat-0.3)*0.5; R2+=(0.16-R2)*f; G2+=(0.2-G2)*f; B2+=(0.1-B2)*f; }
  const w=s.water; const deep=Math.abs(lat)>50?[0.02,0.06,0.09]:[0.015,0.07,0.13]; R2+=(deep[0]-R2)*w; G2+=(deep[1]-G2)*w; B2+=(deep[2]-B2)*w;
  out[0]=R2;out[1]=G2;out[2]=B2; return out;
};
})();
