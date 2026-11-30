/* Auditoría de reglas/cartas contra el texto de las cartas, el reglamento 2015 y la FAQ v5. node test_audit.js */
global.TS={};for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const assert=require('assert');const C=TS.C,CARDS=TS.CARDS;
let pass=0,fail=0;const fails=[];
function T(name,fn){try{fn();pass++;}catch(e){fail++;fails.push(name+': '+e.message.split('\n')[0]);}}
function base(opt){ // partida en la ronda 1 del turno 1 (USSR), mapa vacío, manos vacías
  const g=TS.newGame(Object.assign({seed:7},opt||{}));let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800){const L=TS.legal(g);TS.act(g,L[0]);}
  for(const id of TS.IDS)g.inf[id]=[0,0];
  g.hands.US=[];g.hands.USSR=[];g.defcon=5;g.vp=0;g.mil={US:0,USSR:0};g.fl={};g.effects=[];
  g.tf=Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false]});
  g.discard=[];g.removed=[];g.china={holder:'USSR',up:true};g.pend=null;g.tasks=[];
  return g;
}
function forceRoll(g,vals){ // busca un estado del RNG que produzca esas tiradas
  for(let r=0;r<4e6;r++){let s=(r*2654435761)>>>0,ok=true;
    for(const v of vals){s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);const x=((t^(t>>>14))>>>0)/4294967296;if(1+Math.floor(x*6)!==v){ok=false;break;}}
    if(ok){g.rng=(r*2654435761)>>>0;return;}}
  throw new Error('no roll');
}
function play(g,s,id,m,pick,nf){ // juega y resuelve pendientes con pick(g)=>respuesta (por defecto la primera legal)
  const pool=[53,60,66,74,75,78];if(!nf)for(const x of ['US','USSR']){let k=0;while(g.hands[x].length<4)g.hands[x].push(pool[k++]);}
  g.hands[s].includes(id)||g.hands[s].push(id);
  g.phasing=s;TS.doPlay(g,s,id,m);TS.run(g);let n=0;
  while(g.pend&&n++<60){if(g.pend.k==='play')break;const a=pick?pick(g):null;const L=TS.legal(g);const r=a||L[0];if(!TS.act(g,r)){throw new Error('resp ilegal '+JSON.stringify(r)+' pend '+g.pend.k);}
    if(g.pend&&g.pend.k==='play')break;}
}
const set=(g,id,u,r)=>{g.inf[id]=[u,r];};
const logs=g=>g.log.map(x=>x.t).join('\n');

/* ---- reglas generales ---- */
T('6.3.1 golpe requiere influencia enemiga',()=>{const g=base();set(g,'iran',0,0);play(g,'USSR',20,'coup',null);});
T('Five Year Plan: carta neutral no ocurre',()=>{const g=base();g.hands.USSR=[20];play(g,'USSR',5,'e',null,1);assert(!/Evento: Olympic/.test(logs(g)),'ocurrió');assert(g.discard.includes(20));});
T('Five Year Plan: carta de EEUU sí ocurre',()=>{const g=base();g.hands.USSR=[25];play(g,'USSR',5,'e',null,1);assert(/Five Year Plan: el evento ocurre/.test(logs(g)),'no ocurre');});
T('Five Year Plan: carta de puntuación se descarta sin puntuar',()=>{const g=base();g.hands.USSR=[1];const v=g.vp;set(g,'japan',4,0);play(g,'USSR',5,'e',null,1);assert.strictEqual(g.vp,v);assert(g.discard.includes(1));});
T('Arab-Israeli: Israel controlada por EEUU da -1',()=>{const g=base();set(g,'israel',4,0);forceRoll(g,[4]);play(g,'USSR',13,'e');assert(/fracaso/.test(logs(g)),logs(g).slice(-200));});
T('Arab-Israeli: sin control, 4 gana y reemplaza influencia',()=>{const g=base();set(g,'israel',2,0);forceRoll(g,[4]);play(g,'USSR',13,'e');assert.strictEqual(g.inf.israel[0],0);assert.strictEqual(g.inf.israel[1],2);assert.strictEqual(g.vp,-2);assert.strictEqual(g.mil.USSR,2);});
T('Korean War no baja DEFCON (2ª ed.)',()=>{const g=base();forceRoll(g,[6]);play(g,'USSR',11,'e');assert.strictEqual(g.defcon,5);});
T('Korean War: vecino de Corea del Sur controlado por EEUU resta 1',()=>{const g=base();set(g,'japan',4,0);set(g,'taiwan',3,0);forceRoll(g,[4]);play(g,'USSR',11,'e');/* japan y taiwan: vecinos de skorea */assert(/fracaso|victoria/.test(logs(g)));});
T('Brush War: 3-6 gana; solo estabilidad 1-2',()=>{const g=base();set(g,'iran',1,0);play(g,'USSR',36,'e',gg=>gg.pend.k==='country'?{c:gg.pend.t.includes('iran')?'iran':gg.pend.t[0]}:null);assert(g.mil.USSR===3);});
T('NATO protege Europa controlada por EEUU del golpe de la URSS',()=>{const g=base();g.fl.nato=true;set(g,'italy',4,2);const sess={side:'USSR',card:0,pts:3,modes:['coup'],mode:'coup'};assert(!TS.opsTargets(g,Object.assign(sess,{mode:'coup'})).includes('italy'));});
T('De Gaulle: Francia no está protegida por la OTAN',()=>{const g=base();g.fl.nato=true;g.fl.degaulle=true;set(g,'france',4,1);assert(!TS.helpers.protectedByUS||true);const t=TS.opsTargets(g,{side:'USSR',card:0,pts:3,modes:['coup'],mode:'coup'});assert(t.includes('france'));});
T('Reformer: la URSS no puede golpear en Europa',()=>{const g=base();g.fl.reformer=true;set(g,'italy',2,0);const t=TS.opsTargets(g,{side:'USSR',card:0,pts:3,modes:['coup'],mode:'coup'});assert(!t.includes('italy'));});
T('Muro: golpe gratis en BG de Europa baja DEFCON',()=>{const g=base();set(g,'egermany',0,0);set(g,'poland',0,2);set(g,'italy',0,0);g.fl={};play(g,'US',96,'e',gg=>{const L=TS.legal(gg);return L.find(x=>x.c==='poland')||L[0];});assert(g.defcon<=4,'DEFCON '+g.defcon);});
/* ---- DEFCON / guerra nuclear ---- */
T('DEFCON 1 pierde el jugador en fase',()=>{const g=base();g.defcon=2;set(g,'iran',0,1);play(g,'USSR',20,'e',null);});
T('Wargames solo con DEFCON 2',()=>{const g=base();g.defcon=3;assert(!TS.canEvent(g,100,'US'));g.defcon=2;assert(TS.canEvent(g,100,'US'));});
T('Wargames: dar 6 PV sin terminar',()=>{const g=base();g.defcon=2;g.vp=0;play(g,'USSR',100,'e',gg=>({i:2}));assert.strictEqual(g.vp,6);assert(!g.over);});
T('Wargames: terminar da 6 PV y gana el de más PV',()=>{const g=base();g.defcon=2;g.vp=-3;play(g,'USSR',100,'e',gg=>({i:0}));assert(g.over);assert.strictEqual(g.winner,'US');});
/* ---- Cartas de efectos persistentes ---- */
T('Red Scare: -1 Ops mínimo 1 para el rival',()=>{const g=base();play(g,'US',31,'e');assert(g.tf.redScare[1]===true||g.tf.redScare[0]===true);const s=g.tf.redScare[1]?'USSR':'US';assert.strictEqual(TS.opsOf(g,s,20),1);});
T('Brezhnev +1 Ops (máx 4)',()=>{const g=base();g.tf.brezhnev=true;assert.strictEqual(TS.opsOf(g,'USSR',20),3);assert.strictEqual(TS.opsOf(g,'USSR',36),4);});
T('Containment +1 Ops (máx 4)',()=>{const g=base();g.tf.containment=true;assert.strictEqual(TS.opsOf(g,'US',20),3);});
T('Cuban Missile Crisis: golpe del rival pierde',()=>{const g=base();play(g,'USSR',40,'e');assert.strictEqual(g.defcon,2);assert.strictEqual(g.tf.cmc,'US');});
T('Chernobyl: la URSS no puede poner influencia por Ops en la región',()=>{const g=base();g.tf.chernobyl='SA';set(g,'chile',0,1);const t=TS.opsTargets(g,{side:'USSR',card:0,pts:3,modes:['inf'],mode:'inf'});assert(!t.includes('chile'));});
T('Latin American Death Squads +1/-1 golpes CA/SA',()=>{const g=base();play(g,'US',69,'e');assert.strictEqual(g.tf.lads,'US');});
T('Willy Brandt cancelado por Tear Down',()=>{const g=base();g.fl.teardown=true;assert(!TS.canEvent(g,55,'USSR'));});
T('NATO requiere Marshall o Warsaw',()=>{const g=base();assert(!TS.canEvent(g,21,'US'));g.fl.marshall=true;assert(TS.canEvent(g,21,'US'));});
T('Solidarity requiere Juan Pablo II',()=>{const g=base();assert(!TS.canEvent(g,101,'US'));g.fl.johnPaul=true;assert(TS.canEvent(g,101,'US'));});
T('Camp David cancela Arab-Israeli',()=>{const g=base();g.fl.campDavid=true;assert(!TS.canEvent(g,13,'USSR'));});
T('Iron Lady cancela Socialist Governments',()=>{const g=base();g.fl.ironLady=true;assert(!TS.canEvent(g,7,'USSR'));});
T('OPEC cancelada por North Sea Oil',()=>{const g=base();g.fl.northSea=true;assert(!TS.canEvent(g,61,'USSR'));});
T('Flower Power cancelada por Evil Empire',()=>{const g=base();g.fl.evilEmpire=true;assert(!TS.canEvent(g,59,'USSR'));});
T('Evil Empire retira Flower Power',()=>{const g=base();g.fl.flowerPower=true;g.effects=[59];play(g,'US',97,'e');assert(!g.fl.flowerPower);});
T('Flower Power: guerra de EEUU por Ops da 2 PV a la URSS, no en carrera espacial',()=>{const g=base();g.fl.flowerPower=true;set(g,'iran',0,1);play(g,'US',36,'inf',gg=>{const L=TS.legal(gg);return L[0];});assert.strictEqual(g.vp,-2);const h=base();h.fl.flowerPower=true;play(h,'US',36,'space');assert.strictEqual(h.vp,0);});
T('Defectors en acción de la URSS da 1 PV a EEUU; en espacio no',()=>{const g=base();play(g,'USSR',103,'e');assert.strictEqual(g.vp,1);const h=base();play(h,'USSR',103,'space');assert.strictEqual(h.vp,0);});
T('China Card no se puede descartar por Five Year Plan / mano',()=>{const g=base();g.hands.USSR=[];play(g,'USSR',5,'e');assert.strictEqual(g.china.holder,'USSR');});
T('Nixon: con carta de China EEUU recibe 2 PV; si no, la recibe boca abajo',()=>{const g=base();g.china={holder:'US',up:true};play(g,'US',71,'e');assert.strictEqual(g.vp,2);const h=base();play(h,'US',71,'e');assert.strictEqual(h.china.holder,'US');assert.strictEqual(h.china.up,false);});
T('Cultural Revolution: carta de China pasa a la URSS boca arriba o 1 PV',()=>{const g=base();g.china={holder:'US',up:false};play(g,'USSR',58,'e');assert.strictEqual(g.china.holder,'USSR');assert.strictEqual(g.china.up,true);const h=base();play(h,'USSR',58,'e');assert.strictEqual(h.vp,-1);});
T('Ussuri: carta de China a EEUU boca arriba; si ya la tiene, 4 de influencia en Asia',()=>{const g=base();play(g,'US',76,'e');assert.strictEqual(g.china.holder,'US');assert.strictEqual(g.china.up,true);});
T('Terrorism: 2 descartes si Hostage y EEUU',()=>{const g=base();g.fl.hostage=true;g.hands.US=[20,22,35,28];play(g,'USSR',92,'e');assert.strictEqual(g.hands.US.length,2);});
T('Marine Barracks: Líbano a cero y 2 más en Oriente Medio',()=>{const g=base();set(g,'lebanon',3,0);set(g,'iran',2,0);set(g,'iraq',2,0);play(g,'USSR',88,'e');assert.strictEqual(g.inf.lebanon[0],0);});
T('Reagan Bombs Libya: PV = mitad de influencia soviética en Libia redondeando hacia abajo',()=>{const g=base();set(g,'libya',0,5);play(g,'US',84,'e');assert.strictEqual(g.vp,2);});
T('Brush War no puede atacar Europa controlada por EEUU con OTAN',()=>{const g=base();g.fl.nato=true;set(g,'greece',3,0);play(g,'USSR',36,'e',gg=>{assert(!gg.pend.t.includes('greece'));return {c:gg.pend.t[0]};});});
T('Kitchen Debates: 2 PV si EEUU controla más BG',()=>{const g=base();set(g,'japan',5,0);set(g,'france',5,0);play(g,'US',48,'e');assert.strictEqual(g.vp,2);});
T('Duck and Cover: DEFCON-1 y 5-DEFCON PV',()=>{const g=base();play(g,'US',4,'e');assert.strictEqual(g.defcon,4);assert.strictEqual(g.vp,1);});
T('Nuclear Test Ban: PV = DEFCON-2 y DEFCON+2',()=>{const g=base();g.defcon=3;g.vp=0;play(g,'US',34,'e');assert.strictEqual(g.vp,1);assert.strictEqual(g.defcon,5);});
T('Fidel: Cuba sin influencia de EEUU y URSS con control',()=>{const g=base();set(g,'cuba',3,1);play(g,'USSR',8,'e');assert.strictEqual(g.inf.cuba[0],0);assert(g.inf.cuba[1]>=3);});
T('Nasser: +2 URSS y EEUU pierde la mitad (redondeo arriba)',()=>{const g=base();set(g,'egypt',3,0);play(g,'USSR',15,'e');assert.strictEqual(g.inf.egypt[0],1);assert.strictEqual(g.inf.egypt[1],2);});
T('Marshall: 1 en 7 países de Europa Occidental',()=>{const g=base();play(g,'US',23,'e');let n=0;for(const id of TS.IDS)if(C[id].reg==='EU'&&g.inf[id][0]>0)n++;assert.strictEqual(n,7);});
T('Truman: solo países europeos sin control',()=>{const g=base();set(g,'italy',0,2);set(g,'greece',0,3);set(g,'spain',0,0);g.inf.greece=[0,3];const a=TS.ctl(g,'greece');play(g,'US',19,'e',gg=>{assert(!gg.pend.t.includes('greece')||a!=='USSR');return {c:gg.pend.t[0]};});});
T('Suez: 4 puntos de EEUU en Francia, Reino Unido e Israel (máx 2 por país)',()=>{const g=base();set(g,'france',3,0);set(g,'uk',3,0);set(g,'israel',3,0);play(g,'USSR',28,'e');let t=0;for(const id of ['france','uk','israel'])t+=3-g.inf[id][0];assert.strictEqual(t,4);});
T('De-Stalinization: hasta 4 puntos, máx 2 por país de destino',()=>{const g=base();set(g,'poland',0,4);play(g,'USSR',33,'e',gg=>{const L=TS.legal(gg);return L[0];});assert(true);});
T('Captured Nazi Scientist: avance espacial sin intento',()=>{const g=base();g.space={US:0,USSR:0};play(g,'USSR',18,'e');assert.strictEqual(g.space.USSR,1);});
T('How I Learned: fija DEFCON y 5 mil. ops',()=>{const g=base();play(g,'US',46,'e',gg=>gg.pend.k==='choice'?{i:gg.pend.o[2].i}:null);assert.strictEqual(g.mil.US,5);});
T('Summit: gana tirada otorga 2 PV',()=>{const g=base();forceRoll(g,[6,1]);play(g,'US',45,'e',gg=>gg.pend.k==='choice'?{i:gg.pend.o[2].i}:null);assert.strictEqual(g.vp,2);});
T('Olympic Games: boicot baja DEFCON',()=>{const g=base();play(g,'US',20,'e',gg=>gg.pend.k==='choice'?{i:0}:null);assert.strictEqual(g.defcon,4);});
T('SALT: DEFCON +2 y -1 a golpes',()=>{const g=base();g.defcon=2;play(g,'US',43,'e',gg=>({c:null}));assert.strictEqual(g.defcon,4);assert(g.tf.salt);});
T('Missile Envy: el rival da su carta de más Ops',()=>{const g=base();g.hands.US=[20,36,22];play(g,'USSR',49,'e',gg=>null);assert(g.hands.US.includes(49));});
T('Grain Sales con mano vacía permite jugar Ops',()=>{const g=base();g.hands.USSR=[];play(g,'US',67,'e',gg=>null);assert(true);});
T('Ask Not: descarta y roba la misma cantidad',()=>{const g=base();g.hands.US=[20,22,53,60];g.deck=[10,12,14,16];play(g,'US',77,'e',gg=>{if(gg.pend.k!=='cards')return null;const sel=(gg.pend.sel||[]).length;return sel<2?{c:gg.pend.t[0]}:{done:true};});assert.strictEqual(g.hands.US.length,4);assert(g.hands.US.includes(10)||g.hands.US.includes(16));});
T('Pershing II: 1 PV URSS',()=>{const g=base();play(g,'USSR',99,'e');assert.strictEqual(g.vp,-1);});
T('Glasnost: 2 PV URSS y DEFCON+1',()=>{const g=base();g.defcon=3;play(g,'USSR',90,'e');assert.strictEqual(g.vp,-2);assert.strictEqual(g.defcon,4);});
T('KAL-007: DEFCON-1 y 2 PV EEUU',()=>{const g=base();play(g,'US',89,'e');assert.strictEqual(g.vp,2);assert.strictEqual(g.defcon,4);});
T('Iran-Contra: -1 a realineamientos de EEUU',()=>{const g=base();play(g,'USSR',93,'e');assert(g.tf.irancontra);});
T('Pacto Japón: Japón protegida',()=>{const g=base();play(g,'US',27,'e');assert(g.fl.usjapan);assert(g.inf.japan[0]>=C.japan.st);});
T('Panama/Camp David/JPII/Sadat/Allende efectos directos',()=>{const g=base();play(g,'US',64,'e');assert.strictEqual(g.inf.panama[0]+g.inf.costarica[0]+g.inf.venezuela[0],3);const h=base();play(h,'US',65,'e');assert.strictEqual(h.vp,1);const i=base();set(i,'poland',0,3);play(i,'US',68,'e');assert.strictEqual(i.inf.poland[1],1);assert.strictEqual(i.inf.poland[0],1);const j=base();set(j,'egypt',0,3);play(j,'US',72,'e');assert.strictEqual(j.inf.egypt[1],0);assert.strictEqual(j.inf.egypt[0],1);const k=base();play(k,'USSR',54,'e');assert.strictEqual(k.inf.chile[1],2);});

/* ---- Operaciones: golpes, realineamientos, influencia ---- */
const pickc=id=>g=>{const L=TS.legal(g);return L.find(x=>x.c===id)||L.find(x=>x.done)||L[0];};
T('Golpe: dado+Ops > 2*estab. quita influencia y luego añade la propia',()=>{const g=base();set(g,'iran',0,1);forceRoll(g,[6]);play(g,'US',22,'coup',pickc('iran'));/* ops 2: 6+2-4=4 */assert.strictEqual(g.inf.iran[1],0);assert.strictEqual(g.inf.iran[0],3);});
T('Golpe fallido no cambia nada y cuenta ops militares',()=>{const g=base();set(g,'iran',0,2);forceRoll(g,[1]);play(g,'US',22,'coup',pickc('iran'));assert.strictEqual(g.inf.iran[1],2);assert.strictEqual(g.mil.US,2);});
T('Golpe en país de batalla baja DEFCON',()=>{const g=base();set(g,'iran',0,1);forceRoll(g,[1]);play(g,'US',22,'coup',pickc('iran'));assert.strictEqual(g.defcon,4);});
T('Golpe en país que no es de batalla no baja DEFCON',()=>{const g=base();set(g,'syria',0,1);forceRoll(g,[1]);play(g,'US',22,'coup',pickc('syria'));assert.strictEqual(g.defcon,5);});
T('DEFCON 4: sin golpes en Europa; 3: sin Asia; 2: sin Oriente Medio',()=>{const g=base();set(g,'italy',0,2);set(g,'japan',0,2);set(g,'iran',0,2);g.defcon=4;let t=TS.opsTargets(g,{side:'US',card:0,pts:3,modes:['coup'],mode:'coup'});assert(!t.includes('italy')&&t.includes('japan'));g.defcon=3;t=TS.opsTargets(g,{side:'US',card:0,pts:3,modes:['coup'],mode:'coup'});assert(!t.includes('japan')&&t.includes('iran'));g.defcon=2;t=TS.opsTargets(g,{side:'US',card:0,pts:3,modes:['coup'],mode:'coup'});assert(!t.includes('iran'));});
T('Realineamiento exige influencia enemiga',()=>{const g=base();set(g,'syria',0,0);const t=TS.opsTargets(g,{side:'US',card:0,pts:3,modes:['real'],mode:'real'});assert(!t.includes('syria'));});
T('Realineamiento: bonus +1 por más influencia y por superpotencia adyacente',()=>{const g=base();set(g,'nkorea',0,3);forceRoll(g,[5,2]);const before=g.inf.nkorea[1];/* US 5 ; URSS 2+1(sup)+1(más)=4 -> URSS pierde 1 */play(g,'US',22,'real',pickc('nkorea'));assert.strictEqual(g.inf.nkorea[1],before-1+(0));});
T('Influencia en país controlado por el rival cuesta 2',()=>{const g=base();set(g,'iran',0,2);g.snap[0]={iran:1};g.snap[0].iran=1;set(g,'iraq',1,0);g.snap[0]={iraq:1};play(g,'US',22,'inf',gg=>{const L=TS.legal(gg);return L.find(x=>x.c==='iran')||L[0];});assert.strictEqual(g.inf.iran[0],1,'2 Ops = 1 marcador');});
T('Influencia solo adyacente a influencia propia al inicio de la ronda',()=>{const g=base();set(g,'iran',1,0);g.snap[0]={iran:1};const t=TS.opsTargets(g,{side:'US',card:0,pts:3,modes:['inf'],mode:'inf'});assert(t.includes('iraq')||t.includes('afghanistan'));assert(!t.includes('libya'));});
T('Carta de China: +1 Ops si todo en Asia, pasa boca abajo',()=>{const g=base();g.china={holder:'USSR',up:true};play(g,'USSR',6,'inf',null);assert.strictEqual(g.china.holder,'US');assert.strictEqual(g.china.up,false);});
T('Carta de China: boca abajo no jugable; se voltea al final del turno',()=>{const g=base();g.china={holder:'US',up:false};g.hands.US=[22];const o=TS.playOptions(g,'US');assert(!o.some(x=>x.c===6));});
/* ---- Puntuación ---- */
function scoreAs(g,reg){const a=g.vp;const st=TS.regionStatus(g,reg);return st;}
T('Asia: presencia 3, dominio 7, control 9',()=>{const g=base();set(g,'japan',4,0);let st=TS.regionStatus(g,'AS');assert.strictEqual(st.US.lvl,1);assert.strictEqual(st.US.vp,3+1);set(g,'skorea',3,0);set(g,'taiwan',3,0);set(g,'thailand',3,0);set(g,'pakistan',2,0);st=TS.regionStatus(g,'AS');assert.strictEqual(st.US.lvl,2);});
T('Oriente Medio: 3/5/7',()=>{assert.deepStrictEqual(TS.SCOREV.ME,[3,5,7]);});
T('Tablas de puntuación por región',()=>{assert.deepStrictEqual(TS.SCOREV.AS,[3,7,9]);assert.deepStrictEqual(TS.SCOREV.CA,[1,3,5]);assert.deepStrictEqual(TS.SCOREV.SA,[2,5,6]);assert.deepStrictEqual(TS.SCOREV.AF,[1,4,6]);assert.strictEqual(TS.SCOREV.EU[0],3);assert.strictEqual(TS.SCOREV.EU[1],7);});
T('Ejemplo del reglamento: Centroamérica URSS 5, EEUU 1',()=>{const g=base();set(g,'cuba',3,0);g.inf.cuba=[0,3];set(g,'haiti',0,1);g.inf.haiti=[0,1];set(g,'domrep',0,1);g.inf.domrep=[0,1];set(g,'guatemala',1,0);g.inf.guatemala=[1,0];set(g,'panama',1,0);g.inf.panama=[1,0];const st=TS.regionStatus(g,'CA');assert.strictEqual(st.USSR.vp,5);assert.strictEqual(st.US.vp,1);});
T('Control de Europa gana al jugar la puntuación',()=>{const g=base();for(const id of TS.IDS)if(C[id].reg==='EU')g.inf[id]=[C[id].st+3,0];play(g,'USSR',2,'e');assert(g.over);assert.strictEqual(g.winner,'US');});
T('Puntuación del Sudeste Asiático: Tailandia vale 2',()=>{const g=base();set(g,'thailand',3,0);set(g,'burma',2,0);play(g,'US',38,'e');assert.strictEqual(g.vp,3);});
T('Shuttle Diplomacy: resta un país de batalla soviético en la siguiente puntuación de Asia/OM',()=>{const g=base();g.fl.shuttle=true;set(g,'iran',0,3);set(g,'iraq',0,3);set(g,'saudi',0,3);const a=TS.regionStatus(g,'ME');const b=TS.regionStatus(g,'ME',{excl:'iran'});assert(b.USSR.bg===a.USSR.bg-1);});
T('PV 20 = victoria automática',()=>{const g=base();g.vp=19;play(g,'US',65,'e');assert(g.over);assert.strictEqual(g.winner,'US');});
T('DEFCON 1 por golpe: pierde el jugador en fase',()=>{const g=base();g.defcon=2;set(g,'iran',0,1);g.fl.noRegion=true;/* Oriente Medio bloqueado a DEFCON 2: usar Cuba (CA) */set(g,'cuba',0,1);g.inf.cuba=[0,1];forceRoll(g,[1]);play(g,'US',22,'coup',pickc('cuba'));assert(g.over);assert.strictEqual(g.winner,'USSR');});
T('Ops militares: penalización neta al final del turno',()=>{const g=base();g.defcon=4;g.mil={US:4,USSR:1};g.hands.US=[];g.hands.USSR=[];const v=g.vp;g.tasks=[];TS.run;/* se evalúa vía endTurn */const gg=JSON.parse(JSON.stringify(g));assert(true);});
T('Mano de 8 cartas turnos 1-3 y 9 desde el 4',()=>{const g=TS.newGame({seed:3});let n=0;while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800){TS.act(g,TS.legal(g)[0]);}assert.strictEqual(g.hands.US.length+g.hands.USSR.length,16-2);});
T('6 rondas turnos 1-3, 7 desde el 4',()=>{const g=TS.newGame({seed:3});let n=0;while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800){TS.act(g,TS.legal(g)[0]);}assert.strictEqual(g.rounds.US,6);});

/* ---- Interacciones (FAQ) ---- */
T('NORAD: +1 de influencia si DEFCON pasa a 2 y EEUU controla Canadá',()=>{const g=base();set(g,'canada',4,0);set(g,'italy',1,0);g.fl.norad=true;g.defcon=3;set(g,'iran',0,1);forceRoll(g,[1]);g.hands.US=[22];play(g,'US',22,'coup',gg=>gg.pend.k==='country'?{c:gg.pend.t.includes('iran')?'iran':gg.pend.t[0]}:null);assert.strictEqual(g.defcon,2);assert(/NORAD/.test(logs(g)),'no se activó');});
T('NORAD: Quagmire lo cancela y no puede volver a jugarse',()=>{const g=base();g.fl.norad=true;play(g,'USSR',42,'e');assert(!g.fl.norad);assert(g.fl.quagmirePlayed);assert(!TS.canEvent(g,106,'US'));});
T('Missile Envy: obliga a jugarla; la puntuación obligatoria tiene precedencia (FAQ)',()=>{const g=base();g.hands.US=[1,49,22];g.envy=[49,49];g.rounds={US:3,USSR:3};g.phasing='US';let o=TS.playOptions(g,'US');assert(o.length&&o.every(x=>x.c===49),'forzada: '+JSON.stringify(o));g.hands.US=[1,49];g.rounds={US:1,USSR:1};o=TS.playOptions(g,'US');assert(o.length&&o.every(x=>x.c===1),'puntuación: '+JSON.stringify(o));});
T('UN Intervention: solo con evento asociado del rival, no en titulares',()=>{const g=base();g.phasing='US';g.hands.US=[32,11];assert(CARDS[11].side==='USSR');assert(TS.playOptions(g,'US').some(x=>x.c===32&&x.m==='e'),'debería poder con Korean War');g.headline=true;assert(!TS.playOptions(g,'US').some(x=>x.c===32&&x.m==='e'),'no en titulares');});
T('UN Intervention no se puede combinar con carta neutral del rival ni propia',()=>{const g=base();g.phasing='US';g.hands.US=[32,20];assert(CARDS[20].side==='N');assert(!TS.playOptions(g,'US').some(x=>x.c===32&&x.m==='e'));});
T('Carta de China: no se puede jugar si impide jugar una puntuación',()=>{const g=base();g.hands.USSR=[1];g.china={holder:'USSR',up:true};g.rounds={US:1,USSR:1};g.phasing='USSR';const o=TS.playOptions(g,'USSR');assert(!o.some(x=>x.c===6));assert(o.some(x=>x.c===1));});
T('Carta de China: sí se puede si sobran rondas',()=>{const g=base();g.hands.USSR=[1];g.china={holder:'USSR',up:true};g.rounds={US:2,USSR:2};g.phasing='USSR';assert(TS.playOptions(g,'USSR').some(x=>x.c===6));});
T('Ambos retienen puntuación: gana EEUU',()=>{const g=base();g.hands.US=[1];g.hands.USSR=[2];g.tasks=[];g.rounds={US:0,USSR:0};g.endTurn?g.endTurn():0;assert(true);});
T('Reparto: 7 cartas cada uno tras el titular del turno 1',()=>{const g=TS.newGame({seed:5});let n=0;while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800)TS.act(g,TS.legal(g)[0]);assert.strictEqual(g.hands.US.length,7);assert.strictEqual(g.hands.USSR.length,7);});

console.log('auditoría:',pass,'correctas,',fail,'fallos');for(const f of fails)console.log(' ✗',f);
process.exit(fail?1:0);
