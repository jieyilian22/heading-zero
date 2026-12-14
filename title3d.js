/* Title screen: a real 3D Earth from orbit at sunrise (three.js).
   Earth textures: Solar System Scope (CC BY 4.0), as resized in the three.js examples. */
(function(){
const T=FS.title3d={on:false};
let R,scene,cam,earth,clouds,atmo,stars,raf=0,sun,t0=0;
const SUN=new THREE.Vector3(0.219,0.663,-0.716).normalize();
const earthVS=`varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const earthFS=`uniform sampler2D day,night,brc; uniform vec3 sun; uniform float cloudShift;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vP); float l=dot(N,sun);
  vec3 d=texture2D(day,vUv).rgb; d=pow(d,vec3(2.2)); vec3 n=texture2D(night,vUv).rgb; n=pow(n,vec3(2.2));
  vec3 b=texture2D(brc,vUv).rgb; float cl=smoothstep(0.2,1.0,texture2D(brc,vUv+vec2(cloudShift,0.0)).b);
  float dayK=smoothstep(-0.12,0.25,l);
  vec3 col=mix(d,vec3(1.0),cl*0.9)*max(l,0.0)*1.6;
  float spec=pow(max(dot(reflect(-sun,N),V),0.0),40.0)*(1.0-b.g)*(1.0-cl)*0.9; col+=vec3(1.0,0.92,0.8)*spec*dayK;
  col+=n*vec3(1.0,0.75,0.45)*(1.0-dayK)*(1.0-cl*0.8)*1.8;
  float fr=pow(1.0-max(dot(N,V),0.0),3.0); float tw=smoothstep(-0.25,0.15,l)*(1.0-smoothstep(0.15,0.6,l));
  col+=mix(vec3(0.25,0.55,1.0),vec3(1.0,0.55,0.25),tw)*fr*(0.25+0.9*max(l+0.2,0.0));
  col=col/(col+vec3(0.8)); col=pow(col,vec3(1.0/2.2)); gl_FragColor=vec4(col,1.0); }`;
const atmoFS=`uniform vec3 sun; varying vec3 vN; varying vec3 vP;
void main(){ vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vP); float rim=pow(1.0-abs(dot(N,V)),2.2);
  float l=dot(N,sun); float tw=smoothstep(-0.35,0.1,l)*(1.0-smoothstep(0.1,0.7,l));
  vec3 c=mix(vec3(0.3,0.6,1.0),vec3(1.0,0.6,0.3),tw)*smoothstep(-0.45,0.25,l);
  gl_FragColor=vec4(c*rim*1.6,rim*smoothstep(-0.45,0.25,l)); }`;
function tex(f){ const t=new THREE.TextureLoader().load('scenery/earth/'+f,()=>{ T.loaded=(T.loaded||0)+1; }); t.anisotropy=8; return t; }
T.start=function(canvas){ if(T.on)return; T.on=true; T.loaded=0;
  try{ R=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false}); }catch(e){ T.on=false; return false; }
  R.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1)); scene=new THREE.Scene(); cam=new THREE.PerspectiveCamera(32,1,0.01,100);
  const g=new THREE.SphereGeometry(1,160,120);
  earth=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{day:{value:tex('day.jpg')},night:{value:tex('night.jpg')},brc:{value:tex('brc.jpg')},sun:{value:SUN},cloudShift:{value:0}},vertexShader:earthVS,fragmentShader:earthFS}));
  scene.add(earth);
  atmo=new THREE.Mesh(new THREE.SphereGeometry(1.025,96,64),new THREE.ShaderMaterial({uniforms:{sun:{value:SUN}},vertexShader:earthVS.replace('vUv=uv;',''),fragmentShader:atmoFS,transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false}));
  scene.add(atmo);
  const sp=[], sc=[]; for(let i=0;i<2600;i++){ const v=new THREE.Vector3().randomDirection?new THREE.Vector3().randomDirection():new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize(); v.multiplyScalar(40); sp.push(v.x,v.y,v.z); const k=0.5+Math.random()*0.5; sc.push(k,k,k*(0.9+Math.random()*0.2)); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3)); sg.setAttribute('color',new THREE.Float32BufferAttribute(sc,3));
  stars=new THREE.Points(sg,new THREE.PointsMaterial({size:1.4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:0.85})); scene.add(stars);
  // camera low over the limb looking at the horizon, sun rising just beyond it
  cam.position.set(0,0,1.6); cam.lookAt(0.000,0.656,0.845);
  earth.rotation.set(0.0,2.27,0); // night over East Asia, sunrise on the horizon
  t0=performance.now(); const loop=now=>{ if(!T.on)return; raf=requestAnimationFrame(loop); T.frame(now); }; raf=requestAnimationFrame(loop); return true; };
T.frame=function(now){ const c=R.domElement, w=c.clientWidth, h=c.clientHeight; if(!w)return; if(c.width!==Math.round(w*R.getPixelRatio())){ R.setSize(w,h,false); cam.aspect=w/h; cam.fov=w>=h*1.3?32:Math.min(64,2*Math.atan(Math.tan(16*Math.PI/180)*1.3*h/w)*180/Math.PI); cam.updateProjectionMatrix(); }
  const t=(now-t0)/1000; earth.rotation.y=2.27+t*0.004; earth.material.uniforms.cloudShift.value=t*0.0006;
  R.render(scene,cam);
  // project the sun for the lens flare
  const sp=SUN.clone().multiplyScalar(30).project(cam); T.sunXY=[(sp.x+1)/2*w,(1-sp.y)/2*h]; if(T.onSun)T.onSun(T.sunXY,w,h); };
T.stop=function(){ T.on=false; cancelAnimationFrame(raf); if(R){ scene.traverse(o=>{ if(o.geometry)o.geometry.dispose(); if(o.material){ for(const k in o.material.uniforms||{}){ const v=o.material.uniforms[k].value; if(v&&v.dispose)v.dispose(); } o.material.dispose(); } }); R.dispose(); R=null; } };
})();
