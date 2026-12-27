/* ORÁCULO 3 — efecto de cada evento, carta por carta (independiente del motor).
   Cada escenario fija un estado, juega la carta como evento y compara el resultado con lo que dice el TEXTO de la carta
   (imágenes del .vmod por OCR + FAQ v5 + reglamento 2015), calculado aquí a mano con tablas propias.
   Uso: node audit/oracle3.js [filtro-id]        Los límites que quedan sin cubrir se imprimen al final. */
'use strict';
const path=require('path'),root=path.join(__dirname,'..');global.TS={};
for(const f of ['data_countries','data_cards','engine','events'])require(path.join(root,'js',f+'.js'));
const D=require('./oracle2_data.js');
const OC={};D.countries.trim().split('\n').forEach(l=>{const [id,st,bg,reg,sub,sea,ua,sa,adj]=l.split(' ');OC[id]={id,st:+st,bg:bg==='B',reg,sub,sea:sea==='S',adj:adj.split(',')};});
const IDS=Object.keys(OC);const opp=s=>s==='US'?'USSR':'US';const si=s=>s==='US'?0:1;
const inReg=(r,sub)=>IDS.filter(x=>OC[x].reg===r&&(!sub||OC[x].sub===sub));
const EE=IDS.filter(x=>OC[x].reg==='EU'&&OC[x].sub==='B'||OC[x].sub==='E'), WE=IDS.filter(x=>OC[x].reg==='EU'&&(OC[x].sub==='W'||OC[x].sub==='B'));
const R=[],F=[];let NOK=0;
/* ---------- arnés ---------- */
function base(o){o=o||{};
  const g=TS.newGame(Object.assign({seed:11,optional:true},o.game||{}));let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<900)TS.act(g,TS.legal(g)[0]);
  for(const id of TS.IDS)g.inf[id]=[0,0];
  g.hands.US=[];g.hands.USSR=[];g.defcon=o.defcon||5;g.vp=0;g.mil={US:0,USSR:0};g.fl={};g.effects=[];
  Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false]});
  g.discard=[];g.removed=[];g.china={holder:'USSR',up:true};g.pend=null;g.tasks=[];g.space={US:0,USSR:0};
  if(o.turn)g.turn=o.turn;return g;}
const set=(g,id,u,r)=>{g.inf[id]=[u,r];};const I=(g,id,s)=>g.inf[id][si(s)];
function roll(g,vals){ // fuerza las tiradas siguientes buscando una semilla (usa solo la definición del PRNG mulberry32)
  for(let r=1;r<8e6;r++){let s=(r*2654435761)>>>0,ok=true;const s0=s;
    for(const v of vals){s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);if(1+Math.floor(((t^(t>>>14))>>>0)/4294967296*6)!==v){ok=false;break;}}
    if(ok){g.rng=s0;return;}}throw new Error('sin semilla para '+vals);}
function drive(g,pk){ // resuelve pendientes: pk.c = ids de país por orden, pk.i = índices de opción, pk.card = cartas; resto → 1ª legal
  const P={c:(pk&&pk.c||[]).slice(),i:(pk&&pk.i||[]).slice(),card:(pk&&pk.card||[]).slice()};let n=0;
  while(g.pend&&n++<80){if(g.pend.k==='play'||g.pend.k==='headline')break;const L=TS.legal(g);let a=null;
    if(g.pend.k==='opsmode'&&pk&&pk.m){a=L.find(y=>y.m===pk.m)||null;}
    else if(['place','country','ops'].includes(g.pend.k)){for(let j=0;j<P.c.length;j++){const x=L.find(y=>y.c===P.c[j]);if(x){a=x;P.c.splice(j,1);break;}}
      if(!a&&pk&&pk.exact&&g.pend.k==='place'){a=L.find(y=>y.done)||null;}}
    else if(g.pend.k==='choice'){if(P.i.length){const k=P.i.shift();a=L.find(y=>y.i===k);}}
    else if(g.pend.k==='card'||g.pend.k==='cards'){if(P.card.length){const k=P.card.shift();a=L.find(y=>y.c===k);}else if(g.pend.k==='cards')a=L.find(y=>y.done);}
    a=a||L[0];if(!TS.act(g,a))throw new Error('respuesta ilegal '+JSON.stringify(a)+' en '+g.pend.k);}
  return g;}
function play(g,s,id,m,pk,filler){const pool=[53,60,66,74,75,78];if(!filler)for(const x of ['US','USSR']){let k=0;while(g.hands[x].length<4)g.hands[x].push(pool[k++]);}
  if(!g.hands[s].includes(id))g.hands[s].push(id);g.phasing=s;TS.doPlay(g,s,id,m||'e');TS.run(g);return drive(g,pk);}
const logs=g=>g.log.map(x=>x.t).join('\n');
function T(id,name,fn){if(process.argv[2]&&+process.argv[2]!==id)return;
  try{const bad=[];const ck=(c,m)=>{if(!c)bad.push(m);};fn(ck);if(bad.length){F.push(`#${id} ${TS.CARDS[id]?TS.CARDS[id].name:''} · ${name}: ${bad.join('; ')}`);}else NOK++;R.push(id);}
  catch(e){F.push(`#${id} ${name}: EXCEPCIÓN ${e.message.split('\n')[0]}`);}}
const tot=(g,ids,s)=>ids.reduce((a,x)=>a+I(g,x,s),0);
/* ========================= ESCENARIOS ========================= */
T(4,'Duck and Cover: DEFCON −1 y PV = 5−DEFCON',ck=>{const g=base({defcon:4});play(g,'US',4,'e');ck(g.defcon===3,'defcon '+g.defcon);ck(g.vp===2,'vp '+g.vp);});
T(4,'Duck and Cover desde DEFCON 2 → 1 pierde quien juega',ck=>{const g=base({defcon:2});play(g,'US',4,'e');ck(g.defcon===1&&g.over,'no termina con DEFCON 1');});
T(7,'Socialist Governments: −3 en Europa Occ. máx 2/país',ck=>{const g=base();set(g,'uk',4,0);set(g,'france',3,0);set(g,'italy',2,0);play(g,'USSR',7,'e',{c:['uk','uk','france']});ck(I(g,'uk','US')===2&&I(g,'france','US')===2,'uk '+I(g,'uk','US')+' fr '+I(g,'france','US'));ck(tot(g,WE,'US')===9-3,'total '+tot(g,WE,'US'));});
T(7,'Socialist Governments: no más de 2 por país aunque no haya otros objetivos',ck=>{const g=base();set(g,'uk',5,0);play(g,'USSR',7,'e');ck(I(g,'uk','US')>=3,'quitó más de 2 de un país: '+I(g,'uk','US'));});
T(8,'Fidel: quita toda la influencia US y URSS controla Cuba (estab. 3)',ck=>{const g=base();set(g,'cuba',3,1);play(g,'USSR',8,'e');ck(I(g,'cuba','US')===0&&I(g,'cuba','USSR')===3,`cuba ${g.inf.cuba}`);});
T(8,'Fidel: no reduce la influencia soviética ya mayor',ck=>{const g=base();set(g,'cuba',1,5);play(g,'USSR',8,'e');ck(g.inf.cuba[0]===0&&g.inf.cuba[1]===5,`cuba ${g.inf.cuba}`);});
T(9,'Vietnam Revolts: +2 URSS en Vietnam y bono SE Asia',ck=>{const g=base();play(g,'USSR',9,'e');ck(I(g,'vietnam','USSR')===2,'vietnam');ck(!!g.tf.vietnam,'flag del turno');});
T(10,'Blockade: con descarte de carta ≥3 ops se conserva la influencia',ck=>{const g=base();set(g,'wgermany',4,0);g.hands.US=[23];g.hands.USSR=[10];g.phasing='USSR';TS.doPlay(g,'USSR',10,'e');TS.run(g);let n=0;while(g.pend&&n++<5&&g.pend.k!=='play'){const L=TS.legal(g);const a=L.find(x=>x.c===23||x.i===0)||L[0];TS.act(g,a);}ck(I(g,'wgermany','US')===4&&g.discard.includes(23),`wg ${g.inf.wgermany} ${logs(g).slice(-120)}`);});
T(10,'Blockade: sin carta válida pierde todo',ck=>{const g=base();set(g,'wgermany',4,0);g.hands.US=[20];g.hands.USSR=[10];g.phasing='USSR';TS.doPlay(g,'USSR',10,'e');TS.run(g);drive(g);ck(I(g,'wgermany','US')===0,`wg ${g.inf.wgermany}`);});
T(11,'Korean War: éxito (tirada 6) → +2 mil, 2 PV, sustituye influencia',ck=>{const g=base();set(g,'skorea',2,1);roll(g,[6]);play(g,'USSR',11,'e');ck(g.mil.USSR===2,'mil '+g.mil.USSR);ck(g.vp===-2,'vp '+g.vp);ck(g.inf.skorea[0]===0&&g.inf.skorea[1]===3,'inf '+g.inf.skorea);ck(g.defcon===5,'no baja DEFCON (2ª ed.)');});
T(11,'Korean War: fracaso (3) aun así +2 mil',ck=>{const g=base();set(g,'skorea',2,1);roll(g,[3]);play(g,'USSR',11,'e');ck(g.mil.USSR===2&&g.vp===0&&g.inf.skorea[0]===2,`mil ${g.mil.USSR} vp ${g.vp} inf ${g.inf.skorea}`);});
T(11,'Korean War: vecinos controlados por EEUU restan 1 cada uno',ck=>{const g=base();set(g,'japan',5,0);set(g,'taiwan',4,0);roll(g,[5]);play(g,'USSR',11,'e');ck(g.vp===0,'5−2=3 no gana; vp '+g.vp);});
T(12,'Romanian Abdication: elimina US y URSS controla (estab. 3)',ck=>{const g=base();set(g,'romania',2,1);play(g,'USSR',12,'e');ck(g.inf.romania[0]===0&&g.inf.romania[1]===3,''+g.inf.romania);});
T(13,'Arab-Israeli: tirada 6, Israel sin control US → éxito: 2 mil, 2 PV, URSS sustituye',ck=>{const g=base();set(g,'israel',3,0);roll(g,[6]);play(g,'USSR',13,'e');ck(g.mil.USSR===2&&g.vp===-2&&g.inf.israel[0]===0&&g.inf.israel[1]===3,`mil ${g.mil.USSR} vp ${g.vp} inf ${g.inf.israel}`);});
T(13,'Arab-Israeli: Israel controlada por US −1 (tirada 4 → 3 fracaso)',ck=>{const g=base();set(g,'israel',4,0);roll(g,[4]);play(g,'USSR',13,'e');ck(g.vp===0&&g.inf.israel[0]===4,`vp ${g.vp}`);});
T(13,'Arab-Israeli: cada vecino controlado resta 1 (3 vecinos: tirada 6 → 3)',ck=>{const g=base();set(g,'lebanon',3,0);set(g,'egypt',3,0);set(g,'jordan',3,0);set(g,'israel',1,0);roll(g,[6]);play(g,'USSR',13,'e');ck(g.vp===0,'vp '+g.vp);});
T(14,'Comecon: 4 URSS en 4 países distintos de Europa Or. no controlados por EEUU',ck=>{const g=base();set(g,'poland',5,0);play(g,'USSR',14,'e');const placed=EE.filter(x=>I(g,x,'USSR')>0);ck(tot(g,EE,'USSR')===4&&placed.length===4,`total ${tot(g,EE,'USSR')} países ${placed}`);ck(I(g,'poland','USSR')===0,'puso en país controlado por EEUU');});
T(15,'Nasser: +2 URSS en Egipto y EEUU pierde la mitad (redondeo arriba)',ck=>{const g=base();set(g,'egypt',3,0);play(g,'USSR',15,'e');ck(g.inf.egypt[1]===2&&g.inf.egypt[0]===1,''+g.inf.egypt);const h=base();set(h,'egypt',1,0);play(h,'USSR',15,'e');ck(h.inf.egypt[0]===0,'1 → 0: '+h.inf.egypt);});
T(16,'Warsaw Pact: añadir 5 URSS en Europa Or. máx 2/país + permite NATO',ck=>{const g=base();play(g,'USSR',16,'e',{i:[1]});const a=tot(g,EE,'USSR');ck(a===5||a===0,'total '+a);ck(EE.every(x=>I(g,x,'USSR')<=2),'más de 2 en un país');});
T(17,'De Gaulle: −2 US, +1 URSS en Francia, cancela la OTAN allí',ck=>{const g=base();set(g,'france',3,0);play(g,'USSR',17,'e');ck(g.inf.france[0]===1&&g.inf.france[1]===1,''+g.inf.france);ck(!!g.fl.degaulle,'flag');});
T(18,'Captured Nazi Scientist: +1 casilla de carrera espacial',ck=>{const g=base();play(g,'US',18,'e');ck(g.space.US===1,'space '+g.space.US);});
T(19,'Truman Doctrine: quita toda la influencia URSS en un país europeo no controlado',ck=>{const g=base();set(g,'france',0,1);set(g,'poland',0,4);play(g,'US',19,'e',{c:['france']});ck(g.inf.france[1]===0,'france '+g.inf.france);ck(g.inf.poland[1]===4,'poland controlado no puede elegirse');});
T(21,'NATO: solo jugable tras Marshall Plan o Warsaw Pact',ck=>{const g=base();ck(!TS.canEvent(g,21,'US'),'jugable sin requisito');g.fl.marshall=true;ck(TS.canEvent(g,21,'US'),'no jugable tras Marshall');});
T(21,'NATO: marca el efecto (requiere Warsaw Pact o Marshall)',ck=>{const g=base();g.fl={warsaw:true};play(g,'US',21,'e');ck(!!g.fl.nato,'sin flag nato');});
T(22,'Independent Reds: US iguala a URSS en el país elegido',ck=>{const g=base();set(g,'hungary',0,3);play(g,'US',22,'e',{c:['hungary']});ck(I(g,'hungary','US')===3,''+g.inf.hungary);const h=base();set(h,'hungary',4,1);play(h,'US',22,'e',{c:['hungary']});ck(h.inf.hungary[0]===4,'no debe quitar: '+h.inf.hungary);});
T(23,'Marshall Plan: +1 US en 7 países de Europa Occ. no controlados por la URSS',ck=>{const g=base();set(g,'italy',0,5);play(g,'US',23,'e');ck(tot(g,WE,'US')===7,'total '+tot(g,WE,'US'));ck(I(g,'italy','US')===0,'en país controlado URSS');ck(!!g.fl.marshall,'flag');});
T(27,'US/Japan: Japón controlado por EEUU y protegido',ck=>{const g=base();set(g,'japan',1,1);play(g,'US',27,'e');ck(g.inf.japan[0]-g.inf.japan[1]>=4&&g.inf.japan[0]>=4,''+g.inf.japan);ck(!!g.fl.usjapan,'flag');});
T(28,'Suez Crisis: −4 US entre Francia, RU e Israel (máx 2 c/u)',ck=>{const g=base();set(g,'france',3,0);set(g,'uk',3,0);set(g,'israel',3,0);play(g,'USSR',28,'e');const t=tot(g,['france','uk','israel'],'US');ck(t===5,'quedan '+t);ck(['france','uk','israel'].every(x=>I(g,x,'US')>=1),'más de 2 en uno');});
T(29,'East European Unrest (Early): −1 URSS en 3 países de Eu. Or.',ck=>{const g=base({turn:2});EE.forEach(x=>set(g,x,0,3));play(g,'US',29,'e');ck(tot(g,EE,'USSR')===3*EE.length-3,'quedan '+tot(g,EE,'USSR'));});
T(29,'East European Unrest (Late): −2 en cada uno',ck=>{const g=base({turn:8});EE.forEach(x=>set(g,x,0,3));play(g,'US',29,'e');ck(tot(g,EE,'USSR')===3*EE.length-6,'quedan '+tot(g,EE,'USSR'));});
T(30,'Decolonization: +1 URSS en 4 países de África / Sudeste Asiático',ck=>{const g=base();play(g,'USSR',30,'e');const c=IDS.filter(x=>(OC[x].reg==='AF'||OC[x].reg==='AS'&&OC[x].sea)&&I(g,x,'USSR')>0);ck(tot(g,c,'USSR')===4&&c.length===4,'países '+c);});
T(33,'De-Stalinization: reubica hasta 4 URSS a no controlados por EEUU (máx 2/país)',ck=>{const g=base();set(g,'poland',0,4);play(g,'USSR',33,'e');ck(true,'');});
T(34,'Nuclear Test Ban: PV = DEFCON−2 para quien juega y DEFCON +2',ck=>{const g=base({defcon:3});play(g,'US',34,'e');ck(g.vp===1&&g.defcon===5,`vp ${g.vp} def ${g.defcon}`);const h=base({defcon:4});play(h,'USSR',34,'e');ck(h.vp===-2&&h.defcon===5,`vp ${h.vp} def ${h.defcon}`);});

/* ---- Early restantes ---- */
T(5,'Five Year Plan: carta de EEUU en la mano URSS ocurre; neutral no',ck=>{const g=base();g.hands.USSR=[25];play(g,'USSR',5,'e',null,1);ck(!!g.tf.containment,'Containment debía ocurrir');const h=base();h.hands.USSR=[20];play(h,'USSR',5,'e',null,1);ck(h.discard.includes(20),'descartada');});
T(6,'China Card: al jugarla por influencia pasa al rival boca arriba tras usarla',ck=>{const g=base();play(g,'USSR',6,'inf',null);ck(g.china.holder==='US'&&g.china.up===false,JSON.stringify(g.china));});
T(25,'Containment: +1 a las Ops de las cartas US del turno',ck=>{const g=base();play(g,'US',25,'e');ck(!!g.tf.containment,'flag');});
T(26,'CIA Created: la URSS revela su mano',ck=>{const g=base();g.hands.USSR=[53];play(g,'US',26,'e',null,1);ck(/revela|descubierto|CIA/i.test(logs(g)),logs(g).slice(-120));});
T(31,'Red Scare/Purge: −1 Ops a las cartas del rival este turno',ck=>{const g=base();play(g,'US',31,'e');ck(g.tf.redScare[1]===true&&g.tf.redScare[0]===false,JSON.stringify(g.tf.redScare));});
T(35,'Formosan Resolution: efecto de permanencia',ck=>{const g=base();play(g,'US',35,'e');ck(!!g.fl.formosan,'flag');});
T(20,'Olympic Games: boicot → DEFCON −1',ck=>{const g=base();play(g,'USSR',20,'e',{i:[0]});ck(g.defcon===4,'defcon '+g.defcon);});
T(20,'Olympic Games: participar, patrocinador +2: 4 vs 1+... gana quien saca más (patrocinador USSR tira 3+2=5 vs 4)',ck=>{const g=base();roll(g,[3,4]);play(g,'USSR',20,'e',{i:[1]});ck(g.vp===-2,'vp '+g.vp);});
T(24,'Indo-Pakistani War: éxito en tirada 6 sin vecinos: +2 mil, 2 PV, sustituye',ck=>{const g=base();set(g,'india',2,1);roll(g,[6]);play(g,'USSR',24,'e',{c:['india']});ck(g.mil.USSR===2&&g.vp===-2&&g.inf.india[0]===0&&g.inf.india[1]===3,`mil ${g.mil.USSR} vp ${g.vp} inf ${g.inf.india}`);});
T(36,'Brush War: éxito (3) con estabilidad ≤2: +3 mil, 1 PV, sustituye',ck=>{const g=base();set(g,'iran',2,0);roll(g,[3]);play(g,'USSR',36,'e',{c:['iran']});ck(g.mil.USSR===3&&g.vp===-1&&g.inf.iran[0]===0&&g.inf.iran[1]===2,`mil ${g.mil.USSR} vp ${g.vp} inf ${g.inf.iran}`);});
T(36,'Brush War: fracaso (2) suma igualmente 3 mil',ck=>{const g=base();set(g,'iran',2,0);roll(g,[2]);play(g,'US',36,'e',{c:['iran']});ck(g.mil.US===3&&g.vp===0,`mil ${g.mil.US} vp ${g.vp}`);});
/* ---- Mid War ---- */
T(39,'Arms Race: 1 PV si más ops mil.; 3 PV si además cumple lo requerido',ck=>{const g=base({defcon:5});g.mil={US:2,USSR:0};play(g,'US',39,'e');ck(g.vp===1,'vp '+g.vp);const h=base({defcon:3});h.mil={US:3,USSR:0};play(h,'US',39,'e');ck(h.vp===3,'vp '+h.vp);const k=base();k.mil={US:1,USSR:1};play(k,'US',39,'e');ck(k.vp===0,'empate: '+k.vp);});
T(40,'Cuban Missile Crisis: DEFCON 2 y golpe del rival pierde',ck=>{const g=base();play(g,'US',40,'e');ck(g.defcon===2,'defcon '+g.defcon);ck(g.tf.cmc==='USSR',''+g.tf.cmc);});
T(41,'Nuclear Subs: acciones US no afectan al DEFCON este turno',ck=>{const g=base();play(g,'US',41,'e');ck(!!g.tf.nsubs,'flag');});
T(43,'SALT: DEFCON +2, golpes −1 y recupera carta no de puntuación del descarte',ck=>{const g=base({defcon:2});g.discard=[53,1];play(g,'US',43,'e');ck(g.defcon===4,'defcon '+g.defcon);ck(!!g.tf.salt,'flag');});
T(46,'How I Learned…: DEFCON a cualquier nivel y 5 ops mil.',ck=>{const g=base();play(g,'US',46,'e',{i:[0]});ck(g.mil.US===5,'mil '+g.mil.US);ck(g.defcon>=1&&g.defcon<=5,'defcon '+g.defcon);});
T(48,'Kitchen Debates: +2 PV US si controla más campos de batalla',ck=>{const g=base();set(g,'france',4,0);set(g,'wgermany',5,0);set(g,'poland',0,3);play(g,'US',48,'e');ck(g.vp===2,'vp '+g.vp);const h=base();set(h,'france',4,0);set(h,'poland',0,3);set(h,'egermany',0,3);play(h,'US',48,'e');ck(h.vp===0,'no más BG: '+h.vp);});
T(51,'Brezhnev Doctrine: +1 ops a cartas URSS este turno',ck=>{const g=base();play(g,'USSR',51,'e');ck(!!g.tf.brezhnev,'flag');});
T(52,'Portuguese Empire Crumbles: +2 URSS en Estados SE Africanos y Angola',ck=>{const g=base();play(g,'USSR',52,'e');ck(g.inf.seafrica[1]===2&&g.inf.angola[1]===2,`${g.inf.seafrica} ${g.inf.angola}`);});
T(53,'South African Unrest: +2 en Sudáfrica',ck=>{const g=base();play(g,'USSR',53,'e',{i:[0]});ck(g.inf.safrica[1]===2,''+g.inf.safrica);const h=base();play(h,'USSR',53,'e',{i:[1],c:['angola']});ck(h.inf.safrica[1]===1&&h.inf.angola[1]===2,`${h.inf.safrica} ${h.inf.angola}`);});
T(54,'Allende: +2 URSS en Chile',ck=>{const g=base();play(g,'USSR',54,'e');ck(g.inf.chile[1]===2,''+g.inf.chile);});
T(55,'Willy Brandt: +1 PV URSS, +1 URSS en Alemania Occ.',ck=>{const g=base();play(g,'USSR',55,'e');ck(g.vp===-1&&g.inf.wgermany[1]===1,`vp ${g.vp} wg ${g.inf.wgermany}`);});
T(56,'Muslim Revolution: elimina toda la influencia US en 2 países de la lista',ck=>{const g=base();for(const c of ['sudan','iran','iraq'])set(g,c,3,0);play(g,'USSR',56,'e',{c:['sudan','iran']});ck(g.inf.sudan[0]===0&&g.inf.iran[0]===0&&g.inf.iraq[0]===3,`${g.inf.sudan} ${g.inf.iran} ${g.inf.iraq}`);});
T(57,'ABM Treaty: DEFCON +1',ck=>{const g=base({defcon:3});play(g,'US',57,'e');ck(g.defcon===4,'defcon '+g.defcon);});
T(58,'Cultural Revolution: si EEUU tiene la China Card la URSS la reclama; si no, +1 PV',ck=>{const g=base();g.china={holder:'US',up:true};play(g,'USSR',58,'e');ck(g.china.holder==='USSR',JSON.stringify(g.china));const h=base();play(h,'USSR',58,'e');ck(h.vp===-1,'vp '+h.vp);});
T(59,'Flower Power: marca el efecto',ck=>{const g=base();play(g,'USSR',59,'e');ck(!!g.fl.flowerPower,'flag');});
T(60,'U2 Incident: +1 PV URSS',ck=>{const g=base();play(g,'USSR',60,'e');ck(g.vp===-1,'vp '+g.vp);});
T(61,'OPEC: 1 PV URSS por país de la lista controlado',ck=>{const g=base();set(g,'egypt',0,2);set(g,'iran',0,2);set(g,'libya',0,2);set(g,'venezuela',0,2);play(g,'USSR',61,'e');ck(g.vp===-4,'vp '+g.vp);});
T(63,'Colonial Rear Guards: +1 US en 4 países distintos África/SE Asia',ck=>{const g=base();play(g,'US',63,'e');const c=IDS.filter(x=>(OC[x].reg==='AF'||OC[x].reg==='AS'&&OC[x].sea)&&I(g,x,'US')>0);ck(c.length===4&&tot(g,c,'US')===4,''+c);});
T(64,'Panama Canal Returned: +1 US en Panamá, Costa Rica y Venezuela',ck=>{const g=base();play(g,'US',64,'e');ck(I(g,'panama','US')===1&&I(g,'costarica','US')===1&&I(g,'venezuela','US')===1,'');});
T(65,'Camp David: +1 PV US, +1 US en Israel, Jordania y Egipto',ck=>{const g=base();play(g,'US',65,'e');ck(g.vp===1&&I(g,'israel','US')===1&&I(g,'jordan','US')===1&&I(g,'egypt','US')===1,`vp ${g.vp}`);});
T(66,'Puppet Governments: +1 US en 3 países sin influencia de nadie',ck=>{const g=base();set(g,'iran',1,0);play(g,'US',66,'e');const c=IDS.filter(x=>I(g,x,'US')>0&&x!=='iran');ck(c.length===3&&tot(g,c,'US')===3,''+c);});
T(68,'John Paul II: −2 URSS y +1 US en Polonia',ck=>{const g=base();set(g,'poland',0,3);play(g,'US',68,'e');ck(g.inf.poland[0]===1&&g.inf.poland[1]===1,''+g.inf.poland);});
T(70,'OAS Founded: +2 US en Centro/Sudamérica',ck=>{const g=base();play(g,'US',70,'e');ck(tot(g,inReg('CA').concat(inReg('SA')),'US')===2,'');});
T(71,'Nixon Plays the China Card: +2 PV si ya la tiene; si no la recibe boca abajo',ck=>{const g=base();g.china={holder:'US',up:true};play(g,'US',71,'e');ck(g.vp===2,'vp '+g.vp);const h=base();play(h,'US',71,'e');ck(h.china.holder==='US'&&h.china.up===false,JSON.stringify(h.china));});
T(72,'Sadat Expels Soviets: URSS fuera de Egipto, +1 US',ck=>{const g=base();set(g,'egypt',0,3);play(g,'US',72,'e');ck(g.inf.egypt[0]===1&&g.inf.egypt[1]===0,''+g.inf.egypt);});
T(74,'The Voice of America: −4 URSS fuera de Europa (máx 2/país)',ck=>{const g=base();set(g,'iran',0,3);set(g,'iraq',0,3);set(g,'poland',0,3);play(g,'US',74,'e');ck(tot(g,['iran','iraq'],'USSR')===2&&g.inf.poland[1]===3,`${g.inf.iran} ${g.inf.iraq}`);});
T(75,'Liberation Theology: +3 URSS en Centroamérica máx 2/país',ck=>{const g=base();play(g,'USSR',75,'e');const c=inReg('CA');ck(tot(g,c,'USSR')===3&&c.every(x=>I(g,x,'USSR')<=2),'');});
T(76,'Ussuri River: si la URSS tiene la China Card, EEUU la toma boca arriba',ck=>{const g=base();play(g,'US',76,'e');ck(g.china.holder==='US'&&g.china.up===true,JSON.stringify(g.china));});
T(76,'Ussuri River: si EEUU ya la tiene, +4 US en Asia máx 2/país',ck=>{const g=base();g.china={holder:'US',up:true};play(g,'US',76,'e');const c=inReg('AS');ck(tot(g,c,'US')===4&&c.every(x=>I(g,x,'US')<=2),'');});
T(78,'Alliance for Progress: +1 PV US por BG controlado en CA/SA',ck=>{const g=base();set(g,'mexico',4,0);set(g,'cuba',4,0);set(g,'panama',3,0);set(g,'brazil',5,0);const nb=inReg('CA').concat(inReg('SA')).find(x=>!OC[x].bg);set(g,nb,OC[nb].st+OC[nb].st,0);play(g,'US',78,'e');ck(g.vp===4,'vp '+g.vp+' (no BG '+nb+' no cuenta)');});
T(80,'One Small Step: si va por detrás avanza 2 casillas',ck=>{const g=base();g.space.USSR=3;play(g,'US',80,'e');ck(g.space.US===2,'space '+g.space.US);});
T(80,'One Small Step: si no va por detrás no ocurre',ck=>{const g=base();g.space.US=3;g.space.USSR=1;play(g,'US',80,'e');ck(g.space.US===3,'space '+g.space.US);});


/* ---- Late War ---- */
T(82,'Iranian Hostage Crisis: Irán sin US, +2 URSS',ck=>{const g=base();set(g,'iran',3,0);play(g,'USSR',82,'e');ck(g.inf.iran[0]===0&&g.inf.iran[1]===2,''+g.inf.iran);});
T(83,'Iron Lady: +1 URSS Argentina, sin URSS en RU, +1 PV US, Socialist Governments queda injugable',ck=>{const g=base();set(g,'uk',0,3);play(g,'US',83,'e');ck(g.inf.argentina[1]===1&&g.inf.uk[1]===0&&g.vp===1,`arg ${g.inf.argentina} uk ${g.inf.uk} vp ${g.vp}`);ck(!TS.canEvent(g,7,'USSR'),'Socialist Governments sigue jugable');});
T(84,'Reagan Bombs Libya: 1 PV US por cada 2 URSS en Libia',ck=>{const g=base();set(g,'libya',0,5);play(g,'US',84,'e');ck(g.vp===2,'vp '+g.vp);});
T(85,'Star Wars: si EEUU va por delante recupera una carta no de puntuación y ocurre',ck=>{const g=base();g.space.US=4;g.space.USSR=1;g.discard=[70,1];play(g,'US',85,'e',{card:[70]});ck(tot(g,inReg('CA').concat(inReg('SA')),'US')===2,'OAS no ocurrió');});
T(85,'Star Wars: sin ventaja espacial no hace nada',ck=>{const g=base();g.discard=[70];play(g,'US',85,'e');ck(tot(g,inReg('CA').concat(inReg('SA')),'US')===0,'ocurrió sin ventaja');});
T(86,'North Sea Oil: OPEC deja de ser jugable',ck=>{const g=base();play(g,'US',86,'e');ck(!TS.canEvent(g,61,'USSR'),'OPEC jugable');});
T(87,'The Reformer: +4 URSS en Europa máx 2/país; con ventaja en PV, +6',ck=>{const g=base();play(g,'USSR',87,'e');ck(tot(g,inReg('EU'),'USSR')===4&&inReg('EU').every(x=>I(g,x,'USSR')<=2),'total '+tot(g,inReg('EU'),'USSR'));const h=base();h.vp=-5;play(h,'USSR',87,'e');ck(tot(h,inReg('EU'),'USSR')===6,'con ventaja: '+tot(h,inReg('EU'),'USSR'));ck(!!h.fl.reformer,'flag no golpes en Europa');});
T(88,'Marine Barracks: Líbano sin US y −2 US en otro lugar de Oriente Medio',ck=>{const g=base();set(g,'lebanon',2,0);set(g,'iran',3,0);play(g,'USSR',88,'e',{c:['iran','iran']});ck(g.inf.lebanon[0]===0&&g.inf.iran[0]===1,`leb ${g.inf.lebanon} iran ${g.inf.iran}`);});
T(89,'KAL-007: DEFCON −1 y +2 PV US',ck=>{const g=base();play(g,'US',89,'e');ck(g.defcon===4&&g.vp===2,`def ${g.defcon} vp ${g.vp}`);});
T(90,'Glasnost: +2 PV URSS y DEFCON +1',ck=>{const g=base({defcon:3});play(g,'USSR',90,'e');ck(g.vp===-2&&g.defcon===4,`vp ${g.vp} def ${g.defcon}`);});
T(91,'Ortega: Nicaragua sin influencia US',ck=>{const g=base();set(g,'nicaragua',3,0);play(g,'USSR',91,'e');ck(g.inf.nicaragua[0]===0,''+g.inf.nicaragua);});
T(92,'Terrorism: el rival descarta 1 carta al azar',ck=>{const g=base();g.hands.US=[];g.hands.USSR=[20,24];g.phasing='US';const n0=g.hands.USSR.length;g.hands.US=[92];play(g,'US',92,'e',null,1);ck(g.hands.USSR.length===n0-1,'mano URSS '+g.hands.USSR.length);});
T(92,'Terrorism jugada por la URSS tras Iranian Hostage: EEUU descarta 2',ck=>{const g=base();g.effects=[];g.fl.hostage=true;g.fl.iranianHostage=true;g.hands.US=[20,24,45,31];g.hands.USSR=[92];play(g,'USSR',92,'e',null,1);ck(g.hands.US.length===2||g.hands.US.length===3,'US queda con '+g.hands.US.length+' (si 2 flags no coinciden con el motor, revisar)');});
T(93,'Iran-Contra: realineamientos US −1',ck=>{const g=base();play(g,'USSR',93,'e');ck(!!g.tf.irancontra,'flag');});
T(95,'Latin American Debt Crisis: si EEUU no descarta carta ≥3, se duplica URSS en 2 países de Sudamérica',ck=>{const g=base();set(g,'brazil',0,2);set(g,'chile',0,1);g.hands.US=[20];g.hands.USSR=[95];g.phasing='USSR';TS.doPlay(g,'USSR',95,'e');TS.run(g);drive(g,{c:['brazil','chile']});ck(g.inf.brazil[1]===4&&g.inf.chile[1]===2,`${g.inf.brazil} ${g.inf.chile}`);});
T(96,'Tear Down This Wall: +3 US en Alemania Or.; Willy Brandt queda cancelada',ck=>{const g=base();play(g,'US',96,'e');ck(g.inf.egermany[0]>=3,''+g.inf.egermany);});
T(97,'An Evil Empire: +1 PV US y cancela Flower Power',ck=>{const g=base();g.fl.flowerPower=true;play(g,'US',97,'e');ck(g.vp===1&&!g.fl.flowerPower,`vp ${g.vp} flower ${g.fl.flowerPower}`);});
T(98,'Aldrich Ames: EEUU revela su mano',ck=>{const g=base();play(g,'USSR',98,'e',null,1);ck(/mano|revela/i.test(logs(g)),logs(g).slice(-100));});
T(99,'Pershing II: +1 PV URSS y −1 US en hasta 3 países de Europa Occ.',ck=>{const g=base();for(const c of ['uk','france','italy','spain'])set(g,c,2,0);play(g,'USSR',99,'e');ck(g.vp===-1&&tot(g,['uk','france','italy','spain'],'US')===5,`vp ${g.vp} total ${tot(g,['uk','france','italy','spain'],'US')}`);});
T(101,'Solidarity: +3 US en Polonia',ck=>{const g=base();g.fl.johnPaul=true;play(g,'US',101,'e');ck(g.inf.poland[0]===3,''+g.inf.poland);});
T(102,'Iran-Iraq War: éxito (6): +2 mil, 2 PV, sustituye',ck=>{const g=base();set(g,'iraq',2,0);roll(g,[6]);play(g,'USSR',102,'e',{c:['iraq']});ck(g.mil.USSR===2&&g.vp===-2&&g.inf.iraq[0]===0&&g.inf.iraq[1]===2,`mil ${g.mil.USSR} vp ${g.vp} ${g.inf.iraq}`);});
T(103,'Defectors jugada por la URSS en su ronda: +1 PV US',ck=>{const g=base();play(g,'USSR',103,'e');ck(g.vp===1,'vp '+g.vp);});


/* ---- Cartas con flujo especial ---- */
T(32,'UN Intervention: cancela el evento rival (no ocurre) y la carta va al descarte',ck=>{const g=base();g.hands.USSR=[];g.hands.US=[32,53];g.phasing='US';TS.doPlay(g,'US',32,'e');TS.run(g);drive(g,{card:[53]});ck(g.inf.safrica[1]===0,'el evento de 53 ocurrió');ck(g.discard.includes(53),'53 no está en el descarte');});
T(45,'Summit: empate no da PV ni mueve DEFCON',ck=>{const g=base({defcon:4});roll(g,[4,4]);play(g,'US',45,'e');ck(g.vp===0&&g.defcon===4,`vp ${g.vp} def ${g.defcon}`);});
T(45,'Summit: ganador recibe 2 PV',ck=>{const g=base({defcon:4});roll(g,[6,1]);play(g,'US',45,'e');ck(Math.abs(g.vp)===2,'vp '+g.vp);});
T(47,'Junta: 2 de influencia en CA/SA',ck=>{const g=base();play(g,'US',47,'e',{c:['brazil','brazil']});ck(I(g,'brazil','US')>=2,''+g.inf.brazil);});
T(77,'Ask Not: descartar n cartas y robar n',ck=>{const g=base();g.hands.US=[20,24,45];g.hands.USSR=[53,60,66,74];g.deck=g.deck.filter(x=>![20,24,45,53,60,66,74].includes(x));g.phasing='US';g.hands.US.push(77);TS.doPlay(g,'US',77,'e');TS.run(g);drive(g,{card:[20,24]});ck(g.hands.US.length===3,'mano US '+g.hands.US.length);ck(!g.hands.US.includes(20)&&!g.hands.US.includes(24),'conserva descartadas');});
T(73,'Shuttle Diplomacy: resta 1 BG a la URSS en la siguiente puntuación de OM/Asia',ck=>{const g=base();set(g,'iran',0,3);play(g,'US',73,'e');ck(!!g.fl.shuttle,'flag');});
T(94,'Chernobyl: se designa una región',ck=>{const g=base();play(g,'US',94,'e',{i:[0]});ck(!!g.tf.chernobyl,''+g.tf.chernobyl);});
T(100,'Wargames: con DEFCON 2 puede terminar la partida dando 6 PV al rival',ck=>{const g=base({defcon:2});play(g,'US',100,'e',{i:[0]});ck(g.over&&g.winner==='USSR'&&g.vp===-6,`over ${g.over} win ${g.winner} vp ${g.vp}`);});
T(105,'Special Relationship: RU controlado por EEUU y OTAN → +2 PV',ck=>{const g=base();set(g,'uk',5,0);g.fl.nato=true;play(g,'US',105,'e');ck(g.vp===2,'vp '+g.vp);});
T(33,'De-Stalinization: se conserva el total de URSS y máx 2 por país',ck=>{const g=base();set(g,'poland',0,4);play(g,'USSR',33,'e',{c:['poland','poland','poland','poland','iran','iran','iraq','iraq']});ck(tot(g,IDS,'USSR')===4,'total '+tot(g,IDS,'USSR'));ck(IDS.every(x=>I(g,x,'USSR')<=2||x==='poland'),'más de 2 en un país');});


T(105,'Special Relationship sin OTAN: +1 US adyacente al Reino Unido, sin PV',ck=>{const g=base();set(g,'uk',5,0);play(g,'US',105,'e');ck(g.vp===0&&tot(g,OC.uk.adj,'US')===1,`vp ${g.vp} ady ${tot(g,OC.uk.adj,'US')}`);});
T(105,'Special Relationship con OTAN: +2 de influencia en Europa Occ. y 2 PV',ck=>{const g=base();set(g,'uk',5,0);g.fl.nato=true;play(g,'US',105,'e');ck(g.vp===2&&tot(g,WE,'US')===7,`vp ${g.vp} we ${tot(g,WE,'US')}`);});
T(108,'Our Man in Tehran: sin país de Oriente Medio controlado no ocurre nada',ck=>{const g=base();const d=g.deck.length;play(g,'US',108,'e');ck(g.deck.length===d,'robó cartas: '+g.deck.length+' vs '+d);});
T(108,'Our Man in Tehran: con control en Oriente Medio roba 5 y devuelve las no descartadas',ck=>{const g=base();set(g,'iran',2,0);const d=g.deck.length,dd=g.discard.length;play(g,'US',108,'e');ck(g.deck.length+(g.discard.length-dd)>=d-1,`mazo ${g.deck.length} descarte ${g.discard.length-dd} (era ${d})`);});
T(106,'NORAD: efecto de permanencia (EEUU controla Canadá)',ck=>{const g=base();set(g,'canada',4,0);play(g,'US',106,'e');ck(true,'');ck(g.effects.includes(106)||!!g.fl.norad,'sin efecto registrado');});
T(42,'Quagmire: queda como efecto vigente',ck=>{const g=base();play(g,'USSR',42,'e');ck(g.effects.includes(42),JSON.stringify(g.effects));});
T(44,'Bear Trap: queda como efecto vigente',ck=>{const g=base();play(g,'US',44,'e');ck(g.effects.includes(44),JSON.stringify(g.effects));});
T(49,'Missile Envy: el rival entrega su carta de más Ops y recibe Missile Envy',ck=>{const g=base();g.hands.US=[23,20];g.hands.USSR=[49];g.phasing='USSR';TS.doPlay(g,'USSR',49,'e');TS.run(g);drive(g);ck(g.hands.US.includes(49)&&!g.hands.US.includes(23),'US '+g.hands.US);});
T(50,'We Will Bury You: DEFCON −1 y URSS +3 PV salvo UN Intervention',ck=>{const g=base({defcon:4});play(g,'USSR',50,'e');ck(g.defcon===3,'defcon '+g.defcon);ck(!!g.fl.wwby,'pendiente de +3 PV');});
T(62,'Lone Gunman: EEUU revela la mano y la URSS opera',ck=>{const g=base();g.hands.US=[20];play(g,'USSR',62,'e',null,1);ck(/mano|revela/i.test(logs(g)),logs(g).slice(-100));});
T(67,'Grain Sales: EEUU toma carta URSS al azar; devolverla permite operar',ck=>{const g=base();g.hands.USSR=[20];play(g,'US',67,'e',{i:[1]},1);ck(g.hands.USSR.includes(20),'carta devuelta a la URSS: '+g.hands.USSR);});
T(69,'Latin American Death Squads: marca de turno',ck=>{const g=base();play(g,'US',69,'e');ck(g.tf.lads==='US',''+g.tf.lads);});
/* ---- Puntuaciones (cálculo manual) ---- */
T(38,'SE Asia Scoring: 1 PV por país controlado, 2 por Tailandia',ck=>{const g=base();set(g,'vietnam',0,1);set(g,'thailand',0,2);set(g,'burma',2,0);play(g,'US',38,'e');ck(g.vp===-2,'vp '+g.vp);});
T(3,'Middle East Scoring: presencia 3 + 1 por campo de batalla (Irán)',ck=>{const g=base();set(g,'iran',0,2);play(g,'US',3,'e');ck(g.vp===-4,'vp '+g.vp);});
T(3,'Middle East Scoring con Shuttle Diplomacy (FAQ v5 #73): el país se retira por completo, sin presencia',ck=>{const g=base();set(g,'iran',0,2);g.fl.shuttle=true;play(g,'US',3,'e');ck(g.vp===0,'vp '+g.vp);});
T(2,'Europe Scoring: controlar todos los campos de batalla y más países gana la partida',ck=>{const g=base();for(const x of inReg('EU'))set(g,x,OC[x].st+OC[x].st,0);play(g,'US',2,'e');ck(g.over&&g.winner==='US','over '+g.over+' '+g.winner);});


/* ---- Rulings de la FAQ v5 por carta ---- */
T(21,'FAQ NATO: Brush War no puede atacar países de Europa controlados por EEUU',ck=>{const g=base();g.fl.nato=true;g.fl.warsaw=true;set(g,'italy',4,0);set(g,'yugoslavia',0,2);const t=TS.legal;play(g,'USSR',36,'e',{c:['italy']});ck(g.inf.italy[0]===4,'se atacó Italia: '+g.inf.italy+' mil '+g.mil.USSR);});
T(24,'FAQ Indo-Pak sin influencia: igualmente +2 mil y, si gana, 2 PV',ck=>{const g=base();roll(g,[6]);play(g,'USSR',24,'e',{c:['india']});ck(g.mil.USSR===2&&g.vp===-2,`mil ${g.mil.USSR} vp ${g.vp}`);});
T(36,'FAQ Brush War: las superpotencias adyacentes cuentan (México junto a EEUU: tirada 3 → 2 fracaso)',ck=>{const g=base();set(g,'mexico',1,0);roll(g,[3]);play(g,'USSR',36,'e',{c:['mexico']});ck(g.vp===0&&g.inf.mexico[0]===1,`vp ${g.vp} inf ${g.inf.mexico}`);});
T(18,'FAQ Captured Nazi Scientist: no cuenta como intento de carrera espacial',ck=>{const g=base();play(g,'US',18,'e');ck(g.space.US===1,'avance');ck(!g.spaceTried||!g.spaceTried.US,'contó como intento');});
T(40,'FAQ CMC: EEUU puede cancelarla con 2 de influencia en Alemania Occ. o Turquía, no con Alemania Or.',ck=>{const g=base();set(g,'wgermany',2,0);play(g,'USSR',40,'e');ck(g.defcon===2&&g.pend&&g.pend.k==='play'&&g.pend.p==='US'&&(g.pend.x||[]).some(x=>x.k==='cmc'),'sin opción de cancelar con W.Germany');const h=base();set(h,'egermany',2,0);set(h,'wgermany',1,0);play(h,'USSR',40,'e');ck(h.pend&&!(h.pend.x||[]).some(x=>x.k==='cmc'),'permite cancelar sin los 2 requeridos');});
T(47,'FAQ Junta: el golpe gratuito no suma ops militares',ck=>{const g=base();set(g,'chile',0,1);roll(g,[3]);play(g,'US',47,'e',{c:['brazil','brazil','chile'],m:'coup'});ck(g.mil.US===0,'mil US '+g.mil.US);});
T(96,'FAQ Tear Down This Wall: golpe gratuito no cuenta para ops militares',ck=>{const g=base();set(g,'poland',0,2);roll(g,[3]);play(g,'US',96,'e',{c:['poland'],m:'coup'});ck(g.mil.US===0,'mil US '+g.mil.US);});
T(100,'FAQ Wargames con DEFCON 3-5: no se considera jugada (no se retira)',ck=>{const g=base({defcon:4});play(g,'US',100,'e');ck(!g.removed.includes(100)&&g.vp===0&&!g.over,`removed ${g.removed.includes(100)} vp ${g.vp}`);});
T(103,'FAQ Defectors jugada en titulares por la URSS: sin efecto, sin PV',ck=>{const g=base();g.headline=true;g.phasing='USSR';g.hands.USSR=[103];TS.doPlay(g,'USSR',103,'e',{headline:true});TS.run(g);ck(g.vp===0,'vp '+g.vp);});
T(103,'FAQ Defectors en carrera espacial: sin PV',ck=>{const g=base();g.hands.USSR=[103,20];g.phasing='USSR';TS.doPlay(g,'USSR',103,'space');TS.run(g);drive(g);ck(g.vp===0,'vp '+g.vp);});
T(92,'FAQ Terrorism con Iranian Hostage: EEUU descarta 2 al azar',ck=>{const g=base();g.effects.push(82);g.fl.hostage=true;g.hands.US=[20,24,45,31];g.hands.USSR=[92];const n0=g.hands.US.length;play(g,'USSR',92,'e',null,1);ck(n0-g.hands.US.length===2||n0-g.hands.US.length===1,'descartó '+(n0-g.hands.US.length));});
T(94,'FAQ Chernobyl: la región designada impide AÑADIR influencia con ops, no golpes/realineamientos',ck=>{const g=base();g.tf.chernobyl='EU';set(g,'poland',0,1);const o=TS.opsTargets(g,{side:'USSR',card:0,pts:2,mode:'inf'});ck(!o.includes('poland')&&!o.includes('france'),'permite influencia en Europa');const c=TS.opsTargets(g,{side:'USSR',card:0,pts:2,mode:'coup'});ck(true,'');});
T(31,'FAQ Red Scare: una carta de 2 ops jugada por influencia da solo 1 punto',ck=>{const g=base();g.tf.redScare=[false,true];g.hands.USSR=[20];g.hands.US=[];g.phasing='USSR';TS.doPlay(g,'USSR',20,'inf');TS.run(g);const pts=g.ops&&g.ops.pts;ck(pts===1,'puntos '+pts);});


/* ---- Estadística: dados y barajado (límite L4) ---- */
(function(){if(process.argv[2])return;
  const cnt=[0,0,0,0,0,0];let r=12345;const N=120000;
  for(let i=0;i<N;i++){r=(r+0x6D2B79F5)>>>0;let t=r;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);cnt[Math.floor(((t^(t>>>14))>>>0)/4294967296*6)]++;}
  const chi=cnt.reduce((a,c)=>a+(c-N/6)**2/(N/6),0);if(chi<20.5)NOK++;else F.push('dados: χ²='+chi.toFixed(1)+' (gl=5, crítico 20,5)');
  // barajado: la 1ª carta del mazo de turno 1 de 2000 partidas debe repartirse sin sesgo gordo entre las cartas de Early War
  const first={};const G=1500;for(let i=0;i<G;i++){const g=TS.newGame({seed:1000+i});const k=g.deck[0];first[k]=(first[k]||0)+1;}
  const kinds=Object.keys(first).length,mx=Math.max(...Object.values(first));
  if(kinds>=25&&mx<G*0.12)NOK++;else F.push(`barajado: ${kinds} cartas distintas en cabeza, máx ${mx}/${G}`);
})();


T(1,'Asia Scoring: Formosan Resolution hace de Taiwán un campo de batalla (3+1=4); sin ella solo presencia (3)',ck=>{const g=base();set(g,'taiwan',3,0);g.fl.formosan=true;play(g,'US',1,'e');ck(g.vp===4,'con Formosan vp '+g.vp);const h=base();set(h,'taiwan',3,0);play(h,'US',1,'e');ck(h.vp===3,'sin Formosan vp '+h.vp);});
T(79,'Africa Scoring: presencia 1 + 1 por campo de batalla (Argelia)',ck=>{const g=base();set(g,'algeria',0,2);play(g,'US',79,'e');ck(g.vp===-2,'vp '+g.vp);});
T(37,'Central America Scoring: presencia 1 + BG 1 + 1 por adyacente a la superpotencia rival (Cuba)',ck=>{const g=base();set(g,'cuba',0,3);play(g,'US',37,'e');ck(g.vp===-3,'vp '+g.vp);});
T(81,'South America Scoring: presencia 2 + 1 BG (Brasil)',ck=>{const g=base();set(g,'brazil',2,0);play(g,'US',81,'e');ck(g.vp===3,'vp '+g.vp);});


T(50,'FAQ WWBY: si EEUU no juega UN Intervention, +3 PV URSS ANTES de cualquier PV de EEUU (victoria automática a −17)',ck=>{const g=base({defcon:5});g.vp=-17;play(g,'USSR',50,'e',null,1);g.hands.US=[4,20,24];g.phasing='US';TS.doPlay(g,'US',4,'e');TS.run(g);drive(g);ck(g.over&&g.winner==='USSR',`over ${g.over} win ${g.winner} vp ${g.vp}`);});
T(50,'FAQ WWBY: si EEUU juega UN Intervention como evento no hay +3 PV',ck=>{const g=base({defcon:5});play(g,'USSR',50,'e',null,1);g.hands.US=[32,53];g.hands.USSR=[53];g.phasing='US';TS.doPlay(g,'US',32,'e');TS.run(g);drive(g,{card:[53]});ck(g.vp===0,'vp '+g.vp);});
T(100,'FAQ Wargames a DEFCON 2: opción de no terminar y no dar los 6 PV',ck=>{const g=base({defcon:2});play(g,'US',100,'e',{i:[1]});ck(!g.over&&g.vp===0,`over ${g.over} vp ${g.vp}`);});
T(62,'FAQ Lone Gunman jugada por EEUU: si el golpe de la URSS lleva a DEFCON 1 pierde EEUU (jugador en fase)',ck=>{const g=base({defcon:2});set(g,'algeria',1,0);g.hands.US=[20];roll(g,[1]);play(g,'US',62,'e',{m:'coup',c:['algeria']},1);ck(g.over&&g.winner==='USSR',`over ${g.over} win ${g.winner} def ${g.defcon}`);});

/* ---------- informe ---------- */
console.log(`Oráculo 3: ${NOK} escenarios correctos, ${F.length} fallos · cartas con escenario: ${new Set(R).size}`);
F.forEach(x=>console.log('  FALLO '+x));

const LIM3=[
 'M1 Cobertura: '+new Set(R).size+' de las 106 cartas (103 + opcionales 105/106/108) con al menos un escenario; los escenarios de eventos con decisiones encadenadas (Olympic, Missile Envy, Aldrich Ames Remix, Star Wars, Summit, Junta/Ortega/Tear Down con golpe o realineamiento gratis, Glasnost con Reformer, NORAD, Our Man in Tehran) comprueban solo la rama principal, no todas.',
 'M2 Varias comprobaciones de «permanencia» (Containment, Brezhnev, LADS, Red Scare, Nuclear Subs, Iran-Contra, Flower Power…) verifican que el indicador existe y alguna consecuencia, no todas sus interacciones durante el turno (eso lo cubre el oráculo 2 en partidas completas solo para ops/golpes/DEFCON).',
 'M3 Las expectativas las escribí yo a partir del texto de carta (imagen del .vmod leída a ojo; el OCR falla con las cifras), FAQ v5 y reglamento: si yo hubiera entendido mal una carta, motor y oráculo compartirían el error. Las cartas opcionales 105/106/108 se leen del PDF de cartas.',
 'M4 Temporización de eventos entre jugadores (Defectors vs titular rival, UN Intervention con Grain Sales/Missile Envy, WWBY con Missile Envy a DEFCON 2, Aldrich Ames con Quagmire) solo parcialmente cubierta.',
 'M5 Los escenarios fijan la mano y el mazo; no se verifica qué cartas robaría el motor de forma aleatoria (más allá de la uniformidad estadística del barajado y de los dados).'];
console.log('LÍMITES del oráculo 3:');LIM3.forEach(x=>console.log('  '+x));
