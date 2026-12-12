/* Stylised landmarks near the game's airports. Real positions and approximate real sizes.
   Each entry: id, name, city, lat, lon, type, params, fact (shown to players). */
(function(){
const L=FS.landmarks={};
const DEG=Math.PI/180;
L.list=[
 // Australia and New Zealand
 {n:'Sydney Opera House',lat:-33.8568,lon:151.2153,t:'opera',p:{hdg:-30},f:'Opened in 1973. Its shell roofs are covered in more than a million tiles.'},
 {n:'Sydney Harbour Bridge',lat:-33.8523,lon:151.2108,t:'archbridge',p:{brg:12,span:503,h:134,len:1150,col:0x7b8288},f:'Opened in 1932. The arch top is 134 m above the harbour.'},
 {n:'Sydney Tower',lat:-33.8705,lon:151.2089,t:'needle',p:{h:309,pod:0.8,podR:22,podH:30,shaft:4,col:0xcfc8b0},f:'At 309 m it is the tallest structure in the Sydney CBD.'},
 {n:'Sydney CBD',lat:-33.8688,lon:151.2093,t:'cbd',p:{r:900,max:200,n:70}},
 {n:'Eureka Tower',lat:-37.8216,lon:144.9646,t:'tower',p:{h:297,w:40,d:32,col:0x3b4652,top:0xd4af37},f:'Melbourne\'s 297 m residential tower has a gold-glass crown.'},
 {n:'Arts Centre Melbourne spire',lat:-37.8209,lon:144.9686,t:'spire',p:{h:162,r:18,col:0xdcdcdc},f:'The 162 m lattice spire is lit up at night.'},
 {n:'Melbourne Cricket Ground',lat:-37.8200,lon:144.9834,t:'stadium',p:{r:150,h:45,col:0xd8d8d0},f:'The MCG holds about 100,000 people, the biggest stadium in Australia.'},
 {n:'Melbourne CBD',lat:-37.8136,lon:144.9631,t:'cbd',p:{r:900,max:250,n:80}},
 {n:'West Gate Bridge',lat:-37.8296,lon:144.8972,t:'cablebridge',p:{brg:60,span:336,h:102,len:2580,col:0xd0d0c8},f:'At 2.6 km long it carries traffic 58 m above the Yarra River.'},
 {n:'Story Bridge',lat:-27.4636,lon:153.0359,t:'archbridge',p:{brg:30,span:282,h:74,len:777,col:0x6b7480,truss:1},f:'Brisbane\'s steel cantilever bridge opened in 1940.'},
 {n:'Brisbane CBD',lat:-27.4698,lon:153.0251,t:'cbd',p:{r:800,max:270,n:60}},
 {n:'Q1 Tower',lat:-28.0063,lon:153.4295,t:'tower',p:{h:322,w:36,d:30,col:0x8aa7c0,spire:75},f:'Surfers Paradise\'s Q1 is 322 m tall including its spire.'},
 {n:'Surfers Paradise',lat:-28.0000,lon:153.4300,t:'cbd',p:{r:1300,max:220,n:60}},
 {n:'Perth CBD',lat:-31.9523,lon:115.8613,t:'cbd',p:{r:800,max:249,n:55}},
 {n:'Adelaide CBD',lat:-34.9285,lon:138.6007,t:'cbd',p:{r:800,max:140,n:45}},
 {n:'Parliament House, Canberra',lat:-35.3081,lon:149.1245,t:'flagpole',p:{h:81},f:'Its 81 m stainless steel flagmast flies a flag the size of a double-decker bus.'},
 {n:'Telstra Tower',lat:-35.2758,lon:149.0977,t:'needle',p:{h:195,pod:0.55,podR:18,podH:24,shaft:6,col:0xd8d8d8},f:'Sits on top of Black Mountain, about 195 m tall.'},
 {n:'Sky Tower',lat:-36.8485,lon:174.7621,t:'needle',p:{h:328,pod:0.62,podR:20,podH:28,shaft:6,col:0xe0e0e0},f:'Auckland\'s 328 m tower, the tallest free-standing structure in the Southern Hemisphere.'},
 {n:'Auckland Harbour Bridge',lat:-36.8306,lon:174.7456,t:'archbridge',p:{brg:340,span:243,h:43,len:1020,col:0x8a9098,truss:1},f:'Opened in 1959, it links the city to the North Shore.'},
 {n:'Auckland CBD',lat:-36.8485,lon:174.7633,t:'cbd',p:{r:800,max:180,n:50}},
 // Asia
 {n:'Marina Bay Sands',lat:1.2834,lon:103.8607,t:'mbs',p:{},f:'Three 55-storey towers joined by a 340 m long SkyPark on the roof.'},
 {n:'Singapore Flyer',lat:1.2893,lon:103.8631,t:'wheel',p:{r:75,h:165,hdg:20},f:'A 165 m observation wheel, one of the largest in the world.'},
 {n:'Singapore CBD',lat:1.2820,lon:103.8510,t:'cbd',p:{r:800,max:280,n:70}},
 {n:'Petronas Towers',lat:3.1579,lon:101.7116,t:'twin',p:{h:452,r:23,gap:58,col:0xc0c6cc},f:'At 452 m they were the world\'s tallest buildings from 1998 to 2004.'},
 {n:'Kuala Lumpur Tower',lat:3.1528,lon:101.7038,t:'needle',p:{h:421,pod:0.68,podR:24,podH:30,shaft:7,col:0xd8d8d8},f:'A 421 m telecom tower on a hill in central KL.'},
 {n:'Kuala Lumpur CBD',lat:3.1500,lon:101.7100,t:'cbd',p:{r:1100,max:250,n:70}},
 {n:'Bangkok CBD',lat:13.7260,lon:100.5300,t:'cbd',p:{r:1500,max:300,n:80}},
 {n:'Jakarta CBD',lat:-6.2100,lon:106.8220,t:'cbd',p:{r:1400,max:260,n:70}},
 {n:'International Commerce Centre',lat:22.3033,lon:114.1600,t:'tower',p:{h:484,w:56,d:56,col:0x6f8aa6},f:'Hong Kong\'s tallest building at 484 m.'},
 {n:'Two IFC',lat:22.2849,lon:114.1589,t:'tower',p:{h:412,w:52,d:52,col:0x9fb3c4,taper:0.75},f:'A 412 m tower on the Hong Kong Island waterfront.'},
 {n:'Hong Kong CBD',lat:22.2810,lon:114.1650,t:'cbd',p:{r:1300,max:300,n:110}},
 {n:'Taipei 101',lat:25.0340,lon:121.5645,t:'t101',p:{},f:'508 m tall. A 660 tonne steel ball near the top steadies it in typhoons.'},
 {n:'N Seoul Tower',lat:37.5512,lon:126.9882,t:'needle',p:{h:236,pod:0.6,podR:16,podH:20,shaft:6,col:0xe8e8e8,base:240},f:'Stands on Namsan mountain, its top is 480 m above sea level.'},
 {n:'Lotte World Tower',lat:37.5126,lon:127.1025,t:'tower',p:{h:555,w:62,d:62,col:0xc9d2da,taper:0.25},f:'South Korea\'s tallest building at 555 m.'},
 {n:'Tokyo Skytree',lat:35.7101,lon:139.8107,t:'needle',p:{h:634,pod:0.55,podR:22,podH:30,shaft:14,col:0xe6eef4,pod2:0.71},f:'At 634 m it is the tallest tower in the world.'},
 {n:'Tokyo Tower',lat:35.6586,lon:139.7454,t:'eiffel',p:{h:333,w:80,col:0xff4a1a},f:'A 333 m tower painted orange and white for air safety, opened in 1958.'},
 {n:'Tokyo CBD',lat:35.6812,lon:139.7671,t:'cbd',p:{r:2200,max:250,n:140}},
 {n:'Mount Fuji',lat:35.3606,lon:138.7274,t:'fuji',p:{h:3776},f:'Japan\'s highest mountain at 3,776 m. Often visible from flights into Tokyo.'},
 {n:'Osaka Castle',lat:34.6873,lon:135.5262,t:'castle',p:{},f:'First built in 1583. The main tower is about 55 m tall.'},
 {n:'Umeda Sky Building',lat:34.7053,lon:135.4906,t:'umeda',p:{},f:'Two 173 m towers joined at the top by a floating garden.'},
 {n:'Forbidden City',lat:39.9163,lon:116.3972,t:'forbidden',p:{},f:'Home of China\'s emperors for nearly 500 years, with about 980 buildings.'},
 {n:'CCTV Headquarters',lat:39.9157,lon:116.4627,t:'cctv',p:{},f:'A 234 m loop-shaped building in Beijing\'s business district.'},
 {n:'Beijing CBD',lat:39.9100,lon:116.4600,t:'cbd',p:{r:1300,max:330,n:70}},
 {n:'Oriental Pearl Tower',lat:31.2397,lon:121.4998,t:'pearl',p:{},f:'A 468 m TV tower with pink spheres, opened in 1994.'},
 {n:'Shanghai Tower',lat:31.2335,lon:121.5055,t:'tower',p:{h:632,w:70,d:70,col:0xb8c6d2,taper:0.45,round:1},f:'At 632 m it is China\'s tallest building. It twists as it rises.'},
 {n:'Shanghai World Financial Center',lat:31.2347,lon:121.5076,t:'tower',p:{h:492,w:58,d:58,col:0x8da4b8,taper:0.4},f:'Nicknamed the bottle opener for the opening at its top.'},
 {n:'Lujiazui',lat:31.2380,lon:121.5050,t:'cbd',p:{r:1200,max:300,n:70}},
 {n:'Canton Tower',lat:23.1066,lon:113.3245,t:'needle',p:{h:600,pod:0.75,podR:30,podH:50,shaft:28,col:0xc8d4dc,waist:1},f:'A 600 m TV tower with a narrow twisted waist.'},
 {n:'Ping An Finance Centre',lat:22.5367,lon:114.0505,t:'tower',p:{h:599,w:60,d:60,col:0xa7b0b8,taper:0.5,spire:0},f:'Shenzhen\'s tallest building at 599 m.'},
 {n:'Shenzhen CBD',lat:22.5400,lon:114.0550,t:'cbd',p:{r:1500,max:300,n:90}},
 {n:'India Gate',lat:28.6129,lon:77.2295,t:'gate',p:{h:42,w:30,col:0xc9a27a},f:'A 42 m war memorial arch in New Delhi.'},
 {n:'Qutub Minar',lat:28.5245,lon:77.1855,t:'minar',p:{h:73,r:7,col:0xb5654a},f:'A 73 m brick minaret from around 1200.'},
 {n:'Gateway of India',lat:18.9220,lon:72.8347,t:'gate',p:{h:26,w:24,col:0xd6c19a},f:'Mumbai\'s waterfront arch, completed in 1924.'},
 {n:'Bandra-Worli Sea Link',lat:19.0380,lon:72.8180,t:'cablebridge',p:{brg:10,span:250,h:128,len:5600,col:0xe0e0e0},f:'A 5.6 km cable-stayed bridge over the sea.'},
 {n:'Mumbai CBD',lat:18.9900,lon:72.8250,t:'cbd',p:{r:1500,max:250,n:70}},
 {n:'Burj Khalifa',lat:25.1972,lon:55.2744,t:'burj',p:{},f:'The world\'s tallest building at 828 m.'},
 {n:'Burj Al Arab',lat:25.1412,lon:55.1853,t:'sail',p:{h:321,col:0xf2f2f2},f:'A 321 m sail-shaped hotel on its own island.'},
 {n:'Downtown Dubai',lat:25.1950,lon:55.2700,t:'cbd',p:{r:1600,max:350,n:110}},
 {n:'Sheikh Zayed Grand Mosque',lat:24.4128,lon:54.4750,t:'mosque',p:{s:1.3,col:0xf6f6f2},f:'Has 82 white domes and four 107 m minarets.'},
 {n:'Doha West Bay',lat:25.3207,lon:51.5310,t:'cbd',p:{r:1200,max:300,n:70}},
 {n:'Kingdom Centre',lat:24.7114,lon:46.6744,t:'kingdom',p:{},f:'Riyadh\'s 302 m tower with a sky bridge across its opening.'},
 {n:'Hagia Sophia',lat:41.0086,lon:28.9802,t:'mosque',p:{s:1.0,col:0xc98d6a,big:1},f:'Built in 537 AD, its dome is 55 m high.'},
 {n:'Bosphorus Bridge',lat:41.0451,lon:29.0340,t:'suspbridge',p:{brg:115,span:1074,h:165,len:1560,col:0xd8d8d8},f:'Links Europe and Asia across the Bosphorus.'},
 {n:'Pyramids of Giza',lat:29.9792,lon:31.1342,t:'pyramids',p:{},f:'The Great Pyramid was the tallest human-made structure for about 3,800 years.'},
 {n:'Cairo Tower',lat:30.0459,lon:31.2243,t:'needle',p:{h:187,pod:0.85,podR:12,podH:20,shaft:7,col:0xc8b89a},f:'A 187 m lattice-patterned tower on Gezira Island.'},
 // Europe
 {n:'Eiffel Tower',lat:48.8584,lon:2.2945,t:'eiffel',p:{h:330,w:125,col:0x7a6650},f:'330 m tall, completed in 1889 for the World\'s Fair.'},
 {n:'Arc de Triomphe',lat:48.8738,lon:2.2950,t:'gate',p:{h:50,w:45,col:0xd8cdb4},f:'A 50 m arch at the top of the Champs-Elysees.'},
 {n:'La Defense',lat:48.8920,lon:2.2380,t:'cbd',p:{r:700,max:230,n:40}},
 {n:'Big Ben and Parliament',lat:51.5007,lon:-0.1246,t:'bigben',p:{},f:'The Elizabeth Tower is 96 m tall. Big Ben is the name of its great bell.'},
 {n:'London Eye',lat:51.5033,lon:-0.1196,t:'wheel',p:{r:60,h:135,hdg:30},f:'A 135 m observation wheel on the South Bank.'},
 {n:'The Shard',lat:51.5045,lon:-0.0865,t:'shard',p:{h:310},f:'At 310 m it is the tallest building in the UK.'},
 {n:'Tower Bridge',lat:51.5055,lon:-0.0754,t:'towerbridge',p:{brg:0},f:'Opened in 1894. Its road lifts to let ships pass.'},
 {n:'City of London',lat:51.5140,lon:-0.0830,t:'cbd',p:{r:800,max:280,n:60}},
 {n:'Canary Wharf',lat:51.5050,lon:-0.0200,t:'cbd',p:{r:500,max:235,n:30}},
 {n:'Frankfurt skyline',lat:50.1109,lon:8.6721,t:'cbd',p:{r:900,max:260,n:50}},
 {n:'Berlin TV Tower',lat:52.5208,lon:13.4094,t:'needle',p:{h:368,pod:0.6,podR:16,podH:32,shaft:9,col:0xe0e0e0,ball:1},f:'At 368 m it is Germany\'s tallest structure.'},
 {n:'Brandenburg Gate',lat:52.5163,lon:13.3777,t:'gate',p:{h:26,w:65,col:0xd5cbb0,cols:1},f:'An 18th century gate and a symbol of German reunification.'},
 {n:'Colosseum',lat:41.8902,lon:12.4922,t:'colosseum',p:{},f:'Finished in 80 AD, it held 50,000 or more spectators.'},
 {n:'St Peter\'s Basilica',lat:41.9022,lon:12.4539,t:'basilica',p:{},f:'Its dome rises 136 m above the Vatican.'},
 {n:'Sagrada Familia',lat:41.4036,lon:2.1744,t:'sagrada',p:{},f:'Gaudi\'s basilica, under construction since 1882.'},
 {n:'25 de Abril Bridge',lat:38.6916,lon:-9.1774,t:'suspbridge',p:{brg:8,span:1013,h:190,len:2280,col:0xc0392b},f:'Lisbon\'s red suspension bridge, opened in 1966.'},
 {n:'Atomium',lat:50.8949,lon:4.3415,t:'atomium',p:{},f:'A 102 m model of an iron crystal, built for Expo 58.'},
 {n:'Madrid Cuatro Torres',lat:40.4774,lon:-3.6880,t:'cbd',p:{r:300,max:250,n:6}},
 {n:'Moscow Kremlin and St Basil\'s',lat:55.7525,lon:37.6231,t:'basil',p:{},f:'St Basil\'s Cathedral with its colourful onion domes dates from 1561.'},
 {n:'Moscow City',lat:55.7490,lon:37.5380,t:'cbd',p:{r:500,max:370,n:25}},
 {n:'Ostankino Tower',lat:55.8197,lon:37.6117,t:'needle',p:{h:540,pod:0.6,podR:18,podH:22,shaft:16,col:0xe6e6e6},f:'A 540 m TV tower, the tallest free-standing structure in Europe.'},
 // Americas
 {n:'Empire State Building',lat:40.7484,lon:-73.9857,t:'tower',p:{h:381,w:57,d:57,col:0xb9b2a0,taper:0.35,spire:62,steps:1},f:'381 m to its roof, completed in 1931 in just 410 days.'},
 {n:'One World Trade Center',lat:40.7127,lon:-74.0134,t:'tower',p:{h:417,w:61,d:61,col:0x8fb0cc,taper:0.5,spire:124,round:0},f:'With its spire it reaches 541 m, or 1,776 feet.'},
 {n:'Statue of Liberty',lat:40.6892,lon:-74.0445,t:'liberty',p:{},f:'A gift from France, dedicated in 1886. 93 m from ground to torch.'},
 {n:'Midtown Manhattan',lat:40.7549,lon:-73.9840,t:'cbd',p:{r:1600,max:330,n:150}},
 {n:'Lower Manhattan',lat:40.7075,lon:-74.0113,t:'cbd',p:{r:700,max:300,n:60}},
 {n:'Golden Gate Bridge',lat:37.8199,lon:-122.4783,t:'suspbridge',p:{brg:349,span:1280,h:227,len:2737,col:0xc0362c},f:'Opened in 1937. Its colour is called International Orange.'},
 {n:'Transamerica Pyramid',lat:37.7952,lon:-122.4028,t:'shard',p:{h:260,col:0xe8e4dc},f:'San Francisco\'s 260 m pyramid-shaped tower.'},
 {n:'San Francisco CBD',lat:37.7900,lon:-122.4000,t:'cbd',p:{r:900,max:250,n:60}},
 {n:'Hollywood Sign',lat:34.1341,lon:-118.3215,t:'hollywood',p:{},f:'Each letter is about 14 m tall. It first went up in 1923.'},
 {n:'Downtown Los Angeles',lat:34.0505,lon:-118.2550,t:'cbd',p:{r:900,max:330,n:60}},
 {n:'Space Needle',lat:47.6205,lon:-122.3493,t:'needle',p:{h:184,pod:0.85,podR:22,podH:12,shaft:5,col:0xf0f0f0,disc:1},f:'Built for the 1962 World\'s Fair, 184 m tall.'},
 {n:'Seattle CBD',lat:47.6060,lon:-122.3340,t:'cbd',p:{r:800,max:280,n:50}},
 {n:'CN Tower',lat:43.6426,lon:-79.3871,t:'needle',p:{h:553,pod:0.62,podR:24,podH:40,shaft:12,col:0xd0d0d0},f:'At 553 m it was the world\'s tallest free-standing structure for 32 years.'},
 {n:'Toronto CBD',lat:43.6480,lon:-79.3810,t:'cbd',p:{r:900,max:290,n:70}},
 {n:'Willis Tower',lat:41.8789,lon:-87.6359,t:'tower',p:{h:442,w:68,d:68,col:0x2b2b2b,taper:0.4,spire:85,steps:1},f:'Chicago\'s 442 m black tower, the world\'s tallest building from 1973 to 1998.'},
 {n:'Chicago Loop',lat:41.8810,lon:-87.6290,t:'cbd',p:{r:1100,max:340,n:90}},
 {n:'Las Vegas Strip',lat:36.1147,lon:-115.1728,t:'cbd',p:{r:1800,max:200,n:50}},
 {n:'The STRAT',lat:36.1475,lon:-115.1566,t:'needle',p:{h:350,pod:0.85,podR:22,podH:30,shaft:10,col:0xe8e8e8},f:'A 350 m tower with thrill rides on top.'},
 {n:'Washington Monument',lat:38.8895,lon:-77.0353,t:'obelisk',p:{h:169},f:'A 169 m marble obelisk, finished in 1884.'},
 {n:'US Capitol',lat:38.8899,lon:-77.0091,t:'capitol',p:{},f:'Home of the US Congress. Its dome is 88 m high.'},
 {n:'Christ the Redeemer',lat:-22.9519,lon:-43.2105,t:'christ',p:{},f:'A 30 m statue on top of the 700 m Corcovado mountain.'},
 {n:'Sao Paulo CBD',lat:-23.5610,lon:-46.6560,t:'cbd',p:{r:2000,max:170,n:110}},
 {n:'Mexico City Reforma',lat:19.4270,lon:-99.1680,t:'cbd',p:{r:1200,max:240,n:50}},
 {n:'Gran Torre Santiago',lat:-33.4172,lon:-70.6064,t:'tower',p:{h:300,w:50,d:50,col:0x6b8ca8,taper:0.7},f:'South America\'s tallest building at 300 m.'},
 {n:'Panama City skyline',lat:8.9800,lon:-79.5200,t:'cbd',p:{r:1500,max:280,n:80}},
 {n:'Vancouver CBD',lat:49.2850,lon:-123.1200,t:'cbd',p:{r:900,max:200,n:60}},
 {n:'Miami CBD',lat:25.7700,lon:-80.1930,t:'cbd',p:{r:1100,max:260,n:70}},
 {n:'Diamond Head',lat:21.2620,lon:-157.8060,t:'none',p:{},f:'A volcanic crater next to Waikiki, formed about 300,000 years ago.'},
];
L.list.forEach((l,i)=>l.id=i);

/* ---------- builders ---------- */
const M=(c,e)=>new THREE.MeshLambertMaterial({color:c,emissive:e||0});
const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x||0,(y||0)+h/2,z||0);return o;};
const cyl=(rt,rb,h,m,x,y,z,seg)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||16),m);o.position.set(x||0,(y||0)+h/2,z||0);return o;};
const sph=(r,m,x,y,z,s)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,s||16,s?Math.max(6,s/2|0):10),m);o.position.set(x||0,y||0,z||0);return o;};
const cone=(r,h,m,x,y,z,seg)=>{const o=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||16),m);o.position.set(x||0,(y||0)+h/2,z||0);return o;};
function between(a,b,r,m){ const v=new THREE.Vector3().subVectors(b,a); const L=v.length(); const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,L,6),m); o.position.copy(a).addScaledVector(v,0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()); return o; }
const B={};
B.needle=(p,g)=>{ const m=M(p.col||0xdddddd), base=p.base||0; const sh=p.shaft||6;
  if(p.waist){ const lathe=[]; for(let i=0;i<=20;i++){const t=i/20; lathe.push(new THREE.Vector2(sh*(0.55+0.9*Math.pow(Math.abs(t-0.55)*1.8,1.6)),t*p.h*0.78));} const o=new THREE.Mesh(new THREE.LatheGeometry(lathe,20),m); o.position.y=base; g.add(o); g.add(cyl(1.5,3,p.h*0.22,m,0,base+p.h*0.78)); return; }
  g.add(cyl(sh*0.7,sh*1.3,p.h*p.pod,m,0,base));
  if(p.disc){ g.add(cyl(p.podR,p.podR*0.6,p.podH,m,0,base+p.h*p.pod)); }
  else if(p.ball){ g.add(sph(p.podR,M(0x9aa2aa),0,base+p.h*p.pod+p.podR*0.6)); }
  else g.add(cyl(p.podR,p.podR*0.85,p.podH,M(0x8c96a0),0,base+p.h*p.pod-p.podH*0.5));
  if(p.pod2)g.add(cyl(p.podR*0.6,p.podR*0.6,10,M(0x8c96a0),0,base+p.h*p.pod2));
  const top=base+p.h*p.pod+(p.ball?p.podR*1.4:p.podH*0.5); g.add(cyl(sh*0.3,sh*0.6,p.h-(top-base),m,0,top));
  if(p.disc){ for(let i=0;i<3;i++){ const a=i*2.094; g.add(between(new THREE.Vector3(Math.cos(a)*14,base,Math.sin(a)*14),new THREE.Vector3(Math.cos(a)*3,base+p.h*p.pod,Math.sin(a)*3),2.2,m)); } }
  g.userData.tip=p.h+base; };
B.spire=(p,g)=>{ const m=M(p.col); g.add(cone(p.r,p.h,m,0,0,0,8)); g.add(box(p.r*3,10,p.r*3,M(0x777777))); g.userData.tip=p.h; };
B.tower=(p,g)=>{ const m=M(p.col); const tp=p.taper==null?1:p.taper; const segs=p.steps?5:1;
  if(p.round){ g.add(cyl(p.w/2*tp,p.w/2,p.h,m,0,0,0,20)); }
  else if(segs>1){ let y=0; for(let i=0;i<segs;i++){ const f=1-(1-tp)*i/(segs-1); const h=p.h*(i<segs-1?0.5/(segs-1)*(i===0?1.6:0.85):0.12); const hh=i===0?p.h*0.55:(p.h*0.45)/(segs-1); g.add(box(p.w*f,hh,p.d*f,m,0,y)); y+=hh; } }
  else { const geo=new THREE.CylinderGeometry(p.w/2*tp*1.41,p.w/2*1.41,p.h,4); geo.rotateY(Math.PI/4); const o=new THREE.Mesh(geo,m); o.position.y=p.h/2; o.scale.z=p.d/p.w; g.add(o); }
  if(p.top)g.add(box(p.w*0.9*tp,p.h*0.06,p.d*0.9*tp,M(p.top,0x332200),0,p.h*0.94));
  if(p.spire)g.add(cyl(0.6,2.2,p.spire,M(0xcccccc),0,p.h)); g.userData.tip=p.h+(p.spire||0); };
B.twin=(p,g)=>{ const m=M(p.col); for(const s of [-1,1]){ const x=s*p.gap/2; let y=0; for(let i=0;i<6;i++){ const h=i===0?p.h*0.6:p.h*0.07; const r=p.r*(1-i*0.12); g.add(cyl(r,r,h,m,x,y,0,8)); y+=h; } g.add(cyl(0.6,2,p.h-y,M(0xdddddd),x,y)); } g.add(box(p.gap-p.r*1.6,9,6,M(0x888888),0,p.h*0.39)); g.userData.tip=p.h; };
B.opera=(p,g)=>{ const w=M(0xf4f1ea), base=M(0xc9a789); g.add(box(120,8,190,base)); const r=new THREE.Group();
  const shell=(s,x,z,rot)=>{ const o=new THREE.Mesh(new THREE.SphereGeometry(1,16,10,0,Math.PI,0,Math.PI/2),w); o.scale.set(14*s,40*s,26*s); o.rotation.set(0,rot,-0.25); o.position.set(x,8,z); r.add(o); };
  [[1,-25,-50],[0.9,-25,-15],[0.75,-25,15],[1.05,25,-55],[0.95,25,-20],[0.8,25,12],[0.55,0,60]].forEach(a=>shell(a[0],a[1],a[2],0));
  r.rotation.y=(p.hdg||0)*DEG; g.add(r); g.userData.tip=60; };
function bridgeFrame(g,p){ const grp=new THREE.Group(); grp.rotation.y=-(p.brg)*DEG; g.add(grp); return grp; }
B.archbridge=(p,g)=>{ const f=bridgeFrame(g,p), m=M(p.col), deck=50; f.add(box(30,4,p.len,M(0x777777),0,deck)); const pts=[]; const S=p.span;
  for(let i=0;i<=24;i++){ const t=i/24; const z=-S/2+t*S; const y=p.truss?deck+p.h*(1-Math.pow(2*t-1,2))*0.6+10:Math.max(0,p.h*(1-Math.pow(2*t-1,2))); pts.push([z,y]); }
  for(const x of [-14,14]){ for(let i=0;i<24;i++){ const a=new THREE.Vector3(x,pts[i][1],pts[i][0]),b=new THREE.Vector3(x,pts[i+1][1],pts[i+1][0]); f.add(between(a,b,p.truss?2.5:4,m)); if(i%2===0&&!p.truss&&pts[i][1]>deck)f.add(between(new THREE.Vector3(x,deck,pts[i][0]),a,0.8,m)); } }
  if(!p.truss)for(const z of [-S/2-20,S/2+20]){ f.add(box(48,89,24,M(0xb7a68a),0,0,z)); }
  else for(const z of [-S/2,S/2]) f.add(box(34,deck+12,10,m,0,0,z));
  for(const z of [-p.len/2+40,p.len/2-40]) f.add(box(30,deck,10,M(0x999999),0,0,z)); g.userData.tip=p.h; };
B.suspbridge=(p,g)=>{ const f=bridgeFrame(g,p), m=M(p.col), deck=67*(p.h/227); f.add(box(28,5,p.len,m,0,deck)); const S=p.span;
  for(const z of [-S/2,S/2]){ for(const x of [-14,14]) f.add(box(7,p.h,9,m,x,0,z)); f.add(box(30,6,8,m,0,p.h*0.75,z)); f.add(box(30,6,8,m,0,p.h*0.98,z)); }
  for(const x of [-14,14]){ let prev=null; for(let i=0;i<=30;i++){ const t=i/30; const z=-S/2+t*S; const y=deck+8+(p.h-deck-8)*Math.pow(2*t-1,2); const v=new THREE.Vector3(x,y,z); if(prev)f.add(between(prev,v,1.2,m)); prev=v; }
    for(const s of [-1,1]){ f.add(between(new THREE.Vector3(x,p.h,s*S/2),new THREE.Vector3(x,deck,s*(S/2+(p.len-S)/2*0.8)),1.2,m)); } }
  g.userData.tip=p.h; };
B.cablebridge=(p,g)=>{ const f=bridgeFrame(g,p), m=M(p.col), deck=Math.min(58,p.h*0.4); f.add(box(30,4,p.len,M(0xbbbbbb),0,deck));
  for(const z of [-p.span/2,p.span/2]){ f.add(box(8,p.h,8,m,0,0,z)); for(let k=1;k<=6;k++){ for(const s of [-1,1]) f.add(between(new THREE.Vector3(0,p.h*0.95,z),new THREE.Vector3(0,deck+2,z+s*k*p.span/14),0.5,m)); } }
  for(let z=-p.len/2+60;z<p.len/2;z+=120) f.add(box(8,deck,8,M(0x999999),0,0,z)); g.userData.tip=p.h; };
B.stadium=(p,g)=>{ const m=M(p.col); const o=new THREE.Mesh(new THREE.CylinderGeometry(p.r,p.r*0.92,p.h,32,1,true),m); o.position.y=p.h/2; o.material.side=THREE.DoubleSide; g.add(o); const fld=new THREE.Mesh(new THREE.CircleGeometry(p.r*0.8,32),M(0x3f8a3a)); fld.rotation.x=-Math.PI/2; fld.position.y=1; g.add(fld); for(let i=0;i<6;i++){const a=i*1.047; g.add(box(3,p.h+30,3,M(0x999999),Math.cos(a)*p.r,0,Math.sin(a)*p.r));} g.userData.tip=p.h+30; };
B.flagpole=(p,g)=>{ const m=M(0xd0d0d0); for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.4; g.add(between(new THREE.Vector3(Math.cos(a)*40,15,Math.sin(a)*40),new THREE.Vector3(0,p.h,0),1.2,m)); } const fl=box(25,12,0.5,M(0x1e3a8a),12.5,p.h-14,0); g.add(fl); g.add(box(260,15,180,M(0xb9b3a6))); g.userData.tip=p.h; };
B.mbs=(p,g)=>{ const m=M(0xcfd6dc); for(const x of [-110,0,110]){ const a=box(40,195,60,m,x,0,0); a.rotation.z=0; g.add(a); } g.add(box(340,10,38,M(0x9aa6ae),20,195,0)); g.userData.tip=205; };
B.wheel=(p,g)=>{ const m=M(0xe8e8e8); const w=new THREE.Group(); const t=new THREE.Mesh(new THREE.TorusGeometry(p.r,1.6,6,48),m); w.add(t); for(let i=0;i<16;i++){ const a=i/16*Math.PI*2; w.add(between(new THREE.Vector3(),new THREE.Vector3(Math.cos(a)*p.r,Math.sin(a)*p.r,0),0.4,m)); const c=sph(3.2,M(0xbfe3ff),Math.cos(a)*p.r,Math.sin(a)*p.r,0,8); w.add(c);} w.position.y=p.h-p.r; w.rotation.y=(p.hdg||0)*DEG; g.add(w); g.add(between(new THREE.Vector3(-25,0,0),new THREE.Vector3(0,p.h-p.r,0),2,m)); g.add(between(new THREE.Vector3(25,0,0),new THREE.Vector3(0,p.h-p.r,0),2,m)); g.userData.tip=p.h; };
B.t101=(p,g)=>{ const m=M(0x5d8a7a); g.add(box(60,90,60,m)); let y=90; for(let i=0;i<8;i++){ const o=new THREE.Mesh(new THREE.CylinderGeometry(30*1.41,24*1.41,48,4),m); o.rotation.y=Math.PI/4; o.position.y=y+24; g.add(o); y+=48; } g.add(box(26,20,26,m,0,y)); g.add(cyl(1,3,508-y-20,M(0xcccccc),0,y+20)); g.userData.tip=508; };
B.eiffel=(p,g)=>{ const m=M(p.col); const h=p.h, w=p.w; for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4; const b=new THREE.Vector3(Math.cos(a)*w*0.7,0,Math.sin(a)*w*0.7); const mid=new THREE.Vector3(Math.cos(a)*w*0.25,h*0.35,Math.sin(a)*w*0.25); g.add(between(b,mid,w*0.07,m)); g.add(between(mid,new THREE.Vector3(Math.cos(a)*4,h*0.85,Math.sin(a)*4),w*0.04,m)); }
  g.add(box(w*0.75,6,w*0.75,m,0,h*0.17)); g.add(box(w*0.42,5,w*0.42,m,0,h*0.35)); g.add(cyl(1.5,4,h*0.15,m,0,h*0.85)); g.userData.tip=h; };
B.fuji=(p,g)=>{ const geo=new THREE.ConeGeometry(22000,p.h-600,48,6,true); const c=geo.attributes.position; const col=new Float32Array(c.count*3); for(let i=0;i<c.count;i++){ const y=c.getY(i)+(p.h-600)/2; const snow=y>(p.h-600)*0.62; const k=snow?0.95:0.34; col[i*3]=k;col[i*3+1]=snow?0.96:0.36;col[i*3+2]=snow?1:0.33; } geo.setAttribute('color',new THREE.BufferAttribute(col,3)); const o=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true})); o.position.y=(p.h-600)/2+600; g.add(o); g.userData.tip=p.h; g.userData.absolute=true; g.userData.far=true; };
B.castle=(p,g)=>{ g.add(box(90,22,90,M(0x8b8270))); const w=M(0xf2f2ee), roof=M(0x5f9e8a); let y=22; for(let i=0;i<5;i++){ const s=34-i*5; g.add(box(s,7,s*0.8,w,0,y)); const r=new THREE.Mesh(new THREE.CylinderGeometry(s*0.45,s*0.8,4,4),roof); r.rotation.y=Math.PI/4; r.position.y=y+9; g.add(r); y+=11; } g.userData.tip=y; };
B.umeda=(p,g)=>{ const m=M(0xb6c4cc); g.add(box(42,173,22,m,-24,0,0)); g.add(box(42,173,22,m,24,0,0)); g.add(cyl(30,30,10,M(0x9aa6ae),0,165,0,24)); g.userData.tip=175; };
B.forbidden=(p,g)=>{ const red=M(0xa8322a), yel=M(0xd8a92a); g.add(box(750,10,960,red)); for(let i=0;i<6;i++){ g.add(box(80,14,40,red,0,10,-380+i*150)); const r=new THREE.Mesh(new THREE.CylinderGeometry(30,60,14,4),yel); r.rotation.y=Math.PI/4; r.scale.z=0.5; r.position.set(0,31,-380+i*150); g.add(r); } g.userData.tip=40; };
B.cctv=(p,g)=>{ const m=M(0x4a5560); g.add(box(55,234,55,m,-50,0,-30)); g.add(box(55,194,55,m,50,0,30)); g.add(box(155,40,55,m,0,194,-30)); g.add(box(55,40,115,m,50,194,0)); g.add(box(155,40,40,m,0,0,0)); g.userData.tip=234; };
B.pearl=(p,g)=>{ const m=M(0xd8dde0), pk=M(0xd86a9a); for(let i=0;i<3;i++){ const a=i*2.094; g.add(between(new THREE.Vector3(Math.cos(a)*30,0,Math.sin(a)*30),new THREE.Vector3(Math.cos(a)*6,263,Math.sin(a)*6),4.5,m)); } g.add(sph(25,pk,0,93)); g.add(sph(22,pk,0,263)); g.add(cyl(5,6,90,m,0,285)); g.add(sph(8,pk,0,350)); g.add(cyl(1.5,3,108,m,0,360)); g.userData.tip=468; };
B.gate=(p,g)=>{ const m=M(p.col); const w=p.w,h=p.h,d=Math.max(12,w*0.4); if(p.cols){ for(let i=0;i<6;i++) g.add(box(2.5,h*0.75,2.5,m,-w/2+w*i/5,0,0)); g.add(box(w+4,h*0.25,d*0.5,m,0,h*0.75)); } else { g.add(box(w*0.32,h,d,m,-w*0.34,0,0)); g.add(box(w*0.32,h,d,m,w*0.34,0,0)); g.add(box(w,h*0.4,d,m,0,h*0.6)); } g.userData.tip=h; };
B.minar=(p,g)=>{ const m=M(p.col); let y=0; for(let i=0;i<5;i++){ const h=p.h/5; g.add(cyl(p.r*(1-i*0.12)*0.95,p.r*(1-i*0.12),h,m,0,y,0,12)); g.add(cyl(p.r*(1.25-i*0.12),p.r*(1.25-i*0.12),1.2,m,0,y+h-1)); y+=h; } g.userData.tip=p.h; };
B.burj=(p,g)=>{ const m=M(0xc8d2da); let y=0; const tiers=[[90,0.0],[80,150],[66,300],[50,420],[36,520],[24,585]]; tiers.forEach((t,i)=>{ const h=(i<5?tiers[i+1][1]:640)-t[1]; for(let k=0;k<3;k++){ const a=k*2.094; g.add(box(t[0]*0.38,h,t[0]*0.38,m,Math.cos(a)*t[0]*0.22,t[1],Math.sin(a)*t[0]*0.22)); } g.add(cyl(t[0]*0.22,t[0]*0.22,h,m,0,t[1],0,8)); }); g.add(cyl(1.5,7,188,m,0,640)); g.userData.tip=828; };
B.sail=(p,g)=>{ const m=M(p.col); const shape=new THREE.Shape(); shape.moveTo(0,0); shape.quadraticCurveTo(70,p.h*0.4,8,p.h); shape.lineTo(-6,p.h); shape.lineTo(-6,0); shape.lineTo(0,0); const geo=new THREE.ExtrudeGeometry(shape,{depth:40,bevelEnabled:false}); geo.translate(0,0,-20); const o=new THREE.Mesh(geo,m); g.add(o); g.add(cyl(30,30,4,M(0xdddddd),45,200)); g.add(box(80,6,160,M(0xd8c8a0))); g.userData.tip=p.h; };
B.mosque=(p,g)=>{ const s=p.s||1, m=M(p.col); if(p.big){ g.add(box(80,30,75,m)); g.add(sph(33,m,0,30,0,20)); g.add(sph(22,m,0,30,-35,14)); g.add(sph(22,m,0,30,35,14)); for(const [x,z] of [[-45,-40],[45,-40],[-45,40],[45,40]]){ g.add(cyl(2.5,3,60,m,x,0,z,8)); g.add(cone(3,10,M(0x6a6a6a),x,60,z,8)); } g.userData.tip=70; return; }
  g.add(box(290*s,22,420*s,m)); g.add(sph(32*s,m,0,22,0,20)); for(let i=0;i<10;i++){ g.add(sph(10*s,m,(i%2?-1:1)*100*s,22,-170*s+i*38*s,10)); } for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){ g.add(cyl(4*s,5*s,107,m,x*150*s,0,z*215*s,8)); g.add(cone(5*s,10,M(0xd4af37),x*150*s,107,z*215*s,8)); } g.userData.tip=107; };
B.kingdom=(p,g)=>{ const m=M(0x6d8090); const shape=new THREE.Shape(); shape.moveTo(-45,0); shape.lineTo(-45,180); shape.quadraticCurveTo(-30,280,0,302); shape.quadraticCurveTo(30,280,45,180); shape.lineTo(45,0); shape.lineTo(-45,0); const hole=new THREE.Path(); hole.moveTo(-30,190); hole.quadraticCurveTo(0,330,30,190); hole.lineTo(-30,190); shape.holes.push(hole); const geo=new THREE.ExtrudeGeometry(shape,{depth:40,bevelEnabled:false}); geo.translate(0,0,-20); g.add(new THREE.Mesh(geo,m)); g.add(box(62,8,40,M(0x9aa6ae),0,186)); g.userData.tip=302; };
B.pyramids=(p,g)=>{ const m=M(0xd3b27a); const pyr=(b,h,x,z)=>{ const o=new THREE.Mesh(new THREE.ConeGeometry(b*0.707,h,4),m); o.rotation.y=Math.PI/4; o.position.set(x,h/2,z); g.add(o); }; pyr(230,139,0,0); pyr(215,136,-250,-300); pyr(105,62,-480,-640); g.add(box(20,20,57,M(0xc2a066),400,0,320)); g.userData.tip=139; };
B.bigben=(p,g)=>{ const m=M(0xc9b27e); g.add(box(260,30,70,m,-130,0,0)); g.add(box(12,72,12,m,0,0,0)); g.add(box(14,14,14,m,0,72,0)); for(const s of [[1,0],[-1,0],[0,1],[0,-1]]){ const c=new THREE.Mesh(new THREE.CircleGeometry(5,16),M(0xfdfbe8,0x222200)); c.position.set(s[0]*7.1,79,s[1]*7.1); c.lookAt(s[0]*20,79,s[1]*20); g.add(c); } g.add(cone(9,10,M(0x33475b),0,86,0,4)); g.add(box(18,98,18,m,-260,0,10)); g.userData.tip=96; };
B.shard=(p,g)=>{ const geo=new THREE.ConeGeometry(30,p.h,4); geo.rotateY(Math.PI/4); const o=new THREE.Mesh(geo,M(p.col||0xa9c3d8)); o.position.y=p.h/2; g.add(o); g.userData.tip=p.h; };
B.towerbridge=(p,g)=>{ const f=bridgeFrame(g,p), st=M(0xcdbf9c), bl=M(0x5d87b6); for(const z of [-40,40]){ f.add(box(20,65,20,st,0,0,z)); f.add(cone(6,10,M(0x555555),0,65,z,4)); } f.add(box(14,4,60,bl,0,42,0)); f.add(box(12,3,244,M(0x888888),0,9,0)); for(const s of [-1,1]) f.add(between(new THREE.Vector3(5,26,s*50),new THREE.Vector3(5,9,s*122),0.8,bl)); g.userData.tip=65; };
B.colosseum=(p,g)=>{ const o=new THREE.Mesh(new THREE.CylinderGeometry(1,1,48,40,1,true),M(0xc8ad84)); o.material.side=THREE.DoubleSide; o.scale.set(94,1,78); o.position.y=24; g.add(o); const inner=new THREE.Mesh(new THREE.CylinderGeometry(1,1,30,40,1,true),M(0xa8906c)); inner.material.side=THREE.DoubleSide; inner.scale.set(60,1,46); inner.position.y=15; g.add(inner); g.userData.tip=48; };
B.basilica=(p,g)=>{ const m=M(0xe0d6c0); g.add(box(150,45,210,m,0,0,40)); g.add(cyl(30,30,40,m,0,45,-20,20)); g.add(sph(30,M(0x9aa8b0),0,85,-20,20)); g.add(cyl(3,6,22,m,0,112,-20)); const pl=new THREE.Mesh(new THREE.TorusGeometry(110,6,4,32,Math.PI),M(0xd8ccb0)); pl.rotation.x=Math.PI/2; pl.position.set(0,6,190); g.add(pl); g.userData.tip=136; };
B.sagrada=(p,g)=>{ const m=M(0xb59c78); g.add(box(60,40,90,m)); [[-20,-40,100],[-7,-40,107],[7,-40,107],[20,-40,100],[-20,40,105],[-7,40,110],[7,40,110],[20,40,105],[0,0,172],[18,10,135],[-18,10,135]].forEach(t=>{ g.add(cone(5,t[2],m,t[0],0,t[1],10)); }); g.userData.tip=172; };
B.atomium=(p,g)=>{ const m=M(0xd8dde2); const pts=[[0,0,0],[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]].map(a=>new THREE.Vector3(a[0]*30,a[1]*30+52,a[2]*30)); const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,1,1).normalize(),new THREE.Vector3(0,1,0)); pts.forEach(v=>{v.sub(new THREE.Vector3(0,52,0)).applyQuaternion(q).add(new THREE.Vector3(0,52,0));}); pts.forEach((v,i)=>{ g.add(sph(9,m,v.x,v.y,v.z,16)); if(i)g.add(between(pts[0],v,1.8,m)); }); g.userData.tip=102; };
B.basil=(p,g)=>{ const cols=[0xc0392b,0x27ae60,0xf1c40f,0x2980b9,0xe67e22,0x16a085]; g.add(box(50,20,50,M(0xb5503c))); [[0,0,47,9],[-16,-16,30,6],[16,-16,30,6],[-16,16,30,6],[16,16,30,6],[0,-24,26,5],[0,24,26,5]].forEach((d,i)=>{ g.add(cyl(d[3],d[3],d[2]-d[3]*2,M(0xc8a070),d[0],0,d[1])); const o=sph(d[3]*1.25,M(cols[i%cols.length]),d[0],d[2]-d[3],d[1],12); o.scale.y=1.3; g.add(o); g.add(cone(d[3]*0.5,d[3]*1.5,M(0xd4af37),d[0],d[2],d[1],8)); });
  const kr=M(0xa83a2c); g.add(box(400,18,8,kr,-300,0,-200)); g.add(box(8,18,400,kr,-500,0,0)); g.add(box(14,80,14,kr,-300,0,-205)); g.userData.tip=50; };
B.liberty=(p,g)=>{ g.add(box(60,8,60,M(0x9a8d74))); g.add(cyl(14,18,39,M(0xb3a68a),0,8,0,4)); const gr=M(0x6fb5a0); g.add(cyl(5,8,32,gr,0,47)); g.add(sph(4.5,gr,0,82)); g.add(between(new THREE.Vector3(3,72,0),new THREE.Vector3(6,92,0),1.6,gr)); g.add(sph(2.2,M(0xffd27a,0x664400),6,93,0)); g.add(box(800,6,600,M(0x6b7a4f),0,-4,0)); g.userData.tip=93; };
B.hollywood=(p,g)=>{ const m=M(0xffffff,0x111111); const word='HOLLYWOOD'; for(let i=0;i<word.length;i++){ g.add(box(10,14,1.5,m,-60+i*15,0,0)); } g.userData.tip=14; };
B.obelisk=(p,g)=>{ const m=M(0xece6da); g.add(cyl(5.5*1.41,8.4*1.41,p.h-17,m,0,0,0,4)); g.add(cone(5.5*1.41,17,m,0,p.h-17,0,4)); g.userData.tip=p.h; };
B.capitol=(p,g)=>{ const m=M(0xf2f0ea); g.add(box(230,25,100,m)); g.add(cyl(30,32,30,m,0,25,0,24)); const d=sph(28,m,0,55,0,24); d.scale.y=1.2; g.add(d); g.add(cyl(5,6,10,m,0,88)); g.userData.tip=88; };
B.christ=(p,g)=>{ const m=M(0xe8e4dc); g.add(box(10,8,10,m)); g.add(cyl(2.5,4,22,m,0,8)); g.add(box(28,3,3,m,0,26)); g.add(sph(2.2,m,0,32)); g.userData.tip=38; };
B.none=()=>{};
B.cbd=(p,g,l)=>{ // cluster of towers for a city centre skyline
  let s=0; for(const ch of l.n)s=(s*31+ch.charCodeAt(0))>>>0; const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  const n=p.n, geo=new THREE.BoxGeometry(1,1,1); geo.translate(0,0.5,0); const im=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:0xffffff}),n); const mt=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), pp=new THREE.Vector3(), col=new THREE.Color(); const pal=[0x8fa3b5,0xa9b5bf,0x6f8496,0xc9cdd0,0x5b6f80,0xb8b0a0,0x93a8b8];
  for(let i=0;i<n;i++){ const a=r()*Math.PI*2, d=Math.sqrt(r())*p.r; const x=Math.cos(a)*d, z=Math.sin(a)*d; const k=1-d/p.r; const h=30+Math.pow(r(),1.6)*p.max*(0.35+0.65*k); const w=22+r()*28; sc.set(w,h,w*(0.7+r()*0.6)); pp.set(x,0,z); q.setFromAxisAngle(new THREE.Vector3(0,1,0),r()*0.4); mt.compose(pp,q,sc); im.setMatrixAt(i,mt); col.set(pal[(r()*pal.length)|0]); im.setColorAt(i,col); }
  im.userData.cityLights=true; g.add(im); g.userData.tip=p.max; };
L.build=function(l){ const g=new THREE.Group(); g.name='lm_'+l.id; (B[l.t]||B.none)(l.p,g,l); return g; };
})();
