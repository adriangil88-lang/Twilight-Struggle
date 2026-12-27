/* Twilight Struggle — eventos de cartas */
(function(TS){
'use strict';
const H=TS.helpers,EV=TS.EV,EVCAN=TS.EVCAN,K=TS.K,C=TS.C,CARDS=TS.CARDS,opp=TS.opp;
const {addInf,remInf,setInf,vpGain,degrade,improve,addMil,placeStart,pickCountry,pickChoice,pickCard,startOps,later,ask,log,ctl,inf,si,rec}=H;
const nm=s=>s==='US'?'EEUU':'URSS';
const EE={reg:['EU'],sub:'E'},WE={reg:['EU'],sub:'W'};
function opsAs(g,s,n){let v=n;if(s==='US'&&g.tf.containment)v=Math.min(4,v+1);if(s==='USSR'&&g.tf.brezhnev)v=Math.min(4,v+1);if(g.tf.redScare[si(s)])v=Math.max(1,v-1);return v;}
function sess(g,s,o){return Object.assign({side:s,card:0,pts:1,modes:['inf','real','coup'],mode:null,bonus:null,optional:false},o||{});}
function reveal(g,who,note){log(g,note||('La mano de '+nm(who)+' queda al descubierto'),{k:'reveal',side:who,cards:g.hands[who].slice()});}
function pickable(g,s){const h=g.hands[s];if(!g.headline||!g.hl)return h.map((x,i)=>i);return h.map((x,i)=>i).filter(i=>g.hl.US!==h[i]&&g.hl.USSR!==h[i]);}
function discardRandom(g,s,n){
  for(let i=0;i<n;i++){
    const ix=pickable(g,s);if(!ix.length)break;
    const idx=ix[Math.floor(TS.rnd(g)*ix.length)];const id=g.hands[s].splice(idx,1)[0];
    H.discardCard(g,id);log(g,nm(s)+' descarta al azar '+CARDS[id].name+' (sin evento)',{k:'discard',card:id});
  }
}
function randomFrom(g,arr){return arr[Math.floor(TS.rnd(g)*arr.length)];}

/* --- puntuaciones --- */
function scoreEv(reg){return function(g){H.scoreWithShuttle(g,reg,null);};}
EV[1]=scoreEv('AS');EV[2]=scoreEv('EU');EV[3]=scoreEv('ME');EV[37]=scoreEv('CA');EV[79]=scoreEv('AF');EV[81]=scoreEv('SA');
EV[38]=function(g){H.scoreSEA(g);};

/* --- Guerra Temprana --- */
EV[4]=function(g,s){degrade(g,1);if(g.over)return;vpGain(g,'US',5-g.defcon,'Duck and Cover');};
EV[5]=function(g,s){
  const hand=g.hands.USSR;const ix=pickable(g,'USSR');if(!ix.length)return;
  const idx=ix[Math.floor(TS.rnd(g)*ix.length)];const id=hand.splice(idx,1)[0];
  log(g,'URSS descarta al azar '+CARDS[id].name,{k:'discard',card:id});
  const c=CARDS[id];
  if(c.side==='US'&&!c.scoring){
    log(g,'Five Year Plan: el evento ocurre',{k:'event',card:id});
    const sideEv='US';
    later(g,'dispose',{id:id,s:'US',how:TS.canEvent(g,id,sideEv)?'ev':'nev'});
    if(TS.canEvent(g,id,sideEv))TS.runEvent(g,id,sideEv);
  }else H.discardCard(g,id);
};
EV[7]=function(g){placeStart(g,'USSR',{side:'US',mode:'rem',n:3,cap:2,filter:Object.assign({has:'US'},WE),label:'Socialist Governments: quita 3 de influencia de EEUU en Europa Occidental (máx. 2 por país)'},null);};
EVCAN[7]=g=>!g.fl.ironLady;
EV[8]=function(g){remInf(g,'cuba','US',99);const need=C.cuba.st;if(inf(g,'cuba','USSR')<need)setInf(g,'cuba','USSR',need);};
EV[9]=function(g){addInf(g,'vietnam','USSR',2);g.tf.vietnam=true;};
EV[10]=function(g){
  const l=g.hands.US.filter(id=>opsOf(g,'US',id)>=3);
  if(!l.length){remInf(g,'wgermany','US',99,'Blockade');return;}
  ask(g,'US',{k:'card',t:l,skip:true,label:'Blockade: descarta una carta de 3+ Ops o pierdes toda la influencia en Alemania Occ.'},'k10',{});
};
function opsOf(g,s,id){return TS.opsOf(g,s,id);}
K.k10=function(g,ans){if(ans.c){H.takeFromHand(g,'US',ans.c);H.discardCard(g,ans.c);log(g,'EEUU descarta '+CARDS[ans.c].name+' (Blockade)',{k:'discard',card:ans.c});}else remInf(g,'wgermany','US',99,'Blockade');};
EV[11]=function(g,s){H.warRoll(g,'USSR','skorea',{need:(g.ccw&&!g.ccw.done)?5:4,vp:2,mil:2});};
EV[12]=function(g){remInf(g,'romania','US',99);if(inf(g,'romania','USSR')<C.romania.st)setInf(g,'romania','USSR',C.romania.st);};
EV[13]=function(g){H.warRoll(g,'USSR','israel',{need:4,vp:2,mil:2,extra:(ctl(g,'israel')==='US'?1:0)});};
EVCAN[13]=g=>!g.fl.campDavid;
EV[14]=function(g){placeStart(g,'USSR',{side:'USSR',mode:'add',n:4,distinct:true,filter:Object.assign({notCtl:'US'},EE),label:'Comecon: 1 de influencia URSS en 4 países de Europa del Este no controlados por EEUU'},null);};
EV[15]=function(g){addInf(g,'egypt','USSR',2);const n=Math.ceil(inf(g,'egypt','US')/2);remInf(g,'egypt','US',n);};
EV[16]=function(g){
  g.fl.warsaw=true;
  pickChoice(g,'USSR',[{i:0,l:'Quitar toda la influencia de EEUU en 4 países de Europa del Este'},{i:1,l:'Añadir 5 de influencia URSS en Europa del Este (máx. 2 por país)'}],'k16',{},'Warsaw Pact Formed');
};
K.k16=function(g,ans){
  if(ans.i===0)placeStart(g,'USSR',{side:'US',mode:'rem',all:true,n:4,distinct:true,filter:Object.assign({has:'US'},EE),label:'Warsaw Pact: elige 4 países de Europa del Este para eliminar toda la influencia de EEUU'},null);
  else placeStart(g,'USSR',{side:'USSR',mode:'add',n:5,cap:2,filter:EE,label:'Warsaw Pact: añade 5 de influencia URSS en Europa del Este (máx. 2 por país)'},null);
};
EV[17]=function(g){remInf(g,'france','US',2);addInf(g,'france','USSR',1);g.fl.degaulle=true;};
EV[18]=function(g,s){H.spaceMove(g,g.phasing,1);};
EV[19]=function(g){pickCountry(g,'US',Object.assign({ctl:'none',has:'USSR'},{reg:['EU']}),'k19',{},{label:'Truman Doctrine: elige un país europeo no controlado del que quitar toda la influencia URSS'});};
K.k19=function(g,ans){if(ans.c)remInf(g,ans.c,'USSR',99,'Truman');};
EV[20]=function(g,s){
  const o=opp(g.phasing);const sp=g.phasing;
  pickChoice(g,o,[{i:0,l:'Boicotear: DEFCON −1 y el patrocinador usa 4 Ops'},{i:1,l:'Participar: ambos tiran un dado (patrocinador +2)'}],'k20',{s:sp},'Olympic Games de '+nm(sp));
};
K.k20=function(g,ans,d){
  const s=d.s;g.phasing=s;
  if(ans.i===0){
    log(g,nm(opp(s))+' boicotea los Juegos Olímpicos',{k:'event',card:20});
    degrade(g,1);if(g.over)return;
    startOps(g,sess(g,s,{pts:opsAs(g,s,4)}),null);
  }else{
    let a=TS.roll(g)+2,b=TS.roll(g);
    while(a===b){a=TS.roll(g)+2;b=TS.roll(g);}
    log(g,'Juegos Olímpicos: '+nm(s)+' '+a+' (con +2) vs '+nm(opp(s))+' '+b,{k:'event',card:20});
    vpGain(g,a>b?s:opp(s),2,'Juegos Olímpicos');
  }
};
EV[21]=function(g){g.fl.nato=true;};
EVCAN[21]=g=>!!(g.fl.marshall||g.fl.warsaw);
EV[22]=function(g){pickCountry(g,'US',{ids:['yugoslavia','romania','bulgaria','hungary','czech']},'k22',{},{label:'Independent Reds: elige el país donde EEUU iguala a la URSS',always:true});};
K.k22=function(g,ans){const id=ans.c;if(id&&inf(g,id,'US')<inf(g,id,'USSR'))setInf(g,id,'US',inf(g,id,'USSR'));};
EV[23]=function(g){g.fl.marshall=true;placeStart(g,'US',{side:'US',mode:'add',n:7,distinct:true,filter:Object.assign({notCtl:'USSR'},WE),label:'Marshall Plan: 1 de influencia EEUU en 7 países de Europa Occidental no controlados por la URSS'},null);};
EV[24]=function(g){pickCountry(g,g.phasing,{ids:['india','pakistan']},'k24',{s:g.phasing},{label:'Indo-Pakistani War: elige el país invadido',always:true});};
K.k24=function(g,ans,d){H.warRoll(g,d.s,ans.c,{need:4,vp:2,mil:2});};
EV[25]=function(g){g.tf.containment=true;};
EV[26]=function(g){reveal(g,'USSR');startOps(g,sess(g,'US',{pts:opsAs(g,'US',1)}),null);};
EV[27]=function(g){const need=inf(g,'japan','USSR')+C.japan.st;if(inf(g,'japan','US')<need)setInf(g,'japan','US',need);g.fl.usjapan=true;};
EV[28]=function(g){placeStart(g,'USSR',{side:'US',mode:'rem',n:4,cap:2,filter:{ids:['france','uk','israel'],has:'US'},label:'Suez Crisis: quita 4 de influencia de EEUU en Francia, Reino Unido e Israel (máx. 2 por país)'},null);};
EV[29]=function(g){placeStart(g,'US',{side:'USSR',mode:'rem',n:3,distinct:true,amt:(g.turn>=8?2:1),filter:Object.assign({has:'USSR'},EE),label:'East European Unrest: quita '+(g.turn>=8?2:1)+' de influencia URSS en 3 países de Europa del Este'},null);};
EV[30]=function(g){placeStart(g,'USSR',{side:'USSR',mode:'add',n:4,distinct:true,filter:{or:[{reg:['AF']},{reg:['AS'],sub:'SEA'}]},label:'Decolonization: 1 de influencia URSS en 4 países de África y/o Sudeste Asiático'},null);};
EV[31]=function(g){g.tf.redScare[si(opp(g.phasing))]=true;};
EV[32]=function(g){};
EV[33]=function(g){g.ds={left:4,got:{}};dsSource(g);};
function dsSource(g){
  if(g.ds.left<=0){g.ds=null;return;}
  const src=TS.flist(g,{has:'USSR'});
  if(!src.length){g.ds=null;return;}
  ask(g,'USSR',{k:'country',t:src,skip:true,label:'De-Stalinization: elige un país de origen de influencia URSS ('+g.ds.left+' restantes)'},'k33a',{});
}
K.k33a=function(g,ans){
  if(!ans.c){g.ds=null;return;}
  const tg=TS.flist(g,{notCtl:'US'}).filter(id=>id!==ans.c&&(g.ds.got[id]||0)<2);
  if(!tg.length){g.ds=null;return;}
  ask(g,'USSR',{k:'country',t:tg,label:'De-Stalinization: elige el destino (no controlado por EEUU)'},'k33b',{from:ans.c});
};
K.k33b=function(g,ans,d){
  remInf(g,d.from,'USSR',1);addInf(g,ans.c,'USSR',1);g.ds.got[ans.c]=(g.ds.got[ans.c]||0)+1;g.ds.left--;dsSource(g);
};
EV[34]=function(g){const s=g.phasing;vpGain(g,s,Math.max(0,g.defcon-2),'Nuclear Test Ban');if(g.over)return;improve(g,2);};
EV[35]=function(g){g.fl.formosan=true;};

/* --- Guerra Media --- */
EV[36]=function(g){
  const s=g.phasing;
  const t=TS.IDS.filter(id=>C[id].st<=2&&!(C[id].reg==='EU'&&H.protectedByUS(g,id)&&ctl(g,id)==='US'));
  pickCountry(g,s,{ids:t},'k36',{s:s},{label:'Brush War: elige un país de estabilidad 1 o 2',always:true});
};
K.k36=function(g,ans,d){H.warRoll(g,d.s,ans.c,{need:3,vp:1,mil:3});};
EV[39]=function(g){const s=g.phasing,o=opp(s);if(g.mil[s]>g.mil[o]){if(g.mil[s]>=g.defcon)vpGain(g,s,3,'Arms Race');else vpGain(g,s,1,'Arms Race');}};
EV[40]=function(g){const s=g.phasing;if(g.defcon>2)H.setDefcon(g,2);if(g.over)return;g.tf.cmc=opp(s);g.tf.cmcBy=s;};
EV[41]=function(g){g.tf.nsubs=true;};
EV[42]=function(g){g.fl.quagmire=true;g.fl.quagmirePlayed=true;if(g.fl.norad){g.fl.norad=false;log(g,'NORAD queda cancelado por Quagmire',{k:'info'});}};
EV[43]=function(g){
  improve(g,2);g.tf.salt=true;
  const s=g.phasing;const l=g.discard.filter(id=>!CARDS[id].scoring);
  if(l.length)ask(g,s,{k:'card',t:l,skip:true,label:'SALT: puedes recuperar una carta del descarte (no de puntuación)'},'k43',{s:s});
};
K.k43=function(g,ans,d){if(ans.c){const i=g.discard.indexOf(ans.c);if(i>=0)g.discard.splice(i,1);g.hands[d.s].push(ans.c);log(g,nm(d.s)+' recupera '+CARDS[ans.c].name+' del descarte',{k:'info'});}};
EV[44]=function(g){g.fl.beartrap=true;};
EV[45]=function(g){
  let a=TS.roll(g),b=TS.roll(g);const s=g.phasing,o=opp(s);let ma=0,mb=0;
  for(const r of ['EU','AS','ME','CA','SA','AF']){const st=H.regionStatus(g,r);if(st[s].lvl>=2)ma++;if(st[o].lvl>=2)mb++;}
  log(g,'Summit: '+nm(s)+' '+a+'+'+ma+' vs '+nm(o)+' '+b+'+'+mb,{k:'event',card:45});
  if(a+ma===b+mb)return;
  const w=a+ma>b+mb?s:o;vpGain(g,w,2,'Summit');if(g.over)return;
  pickChoice(g,w,[{i:0,l:'Mejorar el DEFCON 1 nivel'},{i:1,l:'Degradar el DEFCON 1 nivel'},{i:2,l:'No mover el DEFCON'}],'k45',{w:w},'Summit: ganas la tirada');
};
K.k45=function(g,ans,d){g.phasing=d.w===g.phasing?g.phasing:g.phasing;if(ans.i===0)improve(g,1);else if(ans.i===1)degrade(g,1);};
EV[46]=function(g){const s=g.phasing;addMil(g,s,5);pickChoice(g,s,[1,2,3,4,5].map(n=>({i:n,l:'DEFCON '+n})),'k46',{},'How I Learned to Stop Worrying: fija el DEFCON');};
K.k46=function(g,ans){H.setDefcon(g,ans.i);};
EV[47]=function(g){
  const s=g.phasing;
  pickCountry(g,s,{reg:['CA','SA']},'k47',{s:s,pts:opsAs(g,s,TS.CARDS[47].ops)},{label:'Junta: elige un país de Centro o Sudamérica (+2 de influencia)',always:true});
};
K.k47=function(g,ans,d){addInf(g,ans.c,d.s,2);startOps(g,sess(g,d.s,{pts:d.pts,modes:['coup','real'],free:true,regions:['CA','SA'],optional:true,lockRegion:true}),null);};
EV[48]=function(g){let u=0,r=0;for(const id of TS.IDS)if(C[id].bg){const x=ctl(g,id);if(x==='US')u++;else if(x==='USSR')r++;}if(u>r)vpGain(g,'US',2,'Kitchen Debates');};
EV[49]=function(g){
  const s=g.phasing,o=opp(s),hand=g.hands[o];
  if(!hand.length){log(g,'Missile Envy: el rival no tiene cartas',{k:'info'});return;}
  const v=id=>TS.opsOf(g,o,id);const mx=Math.max.apply(null,hand.map(v));
  const ties=hand.filter(id=>v(id)===mx);
  if(ties.length===1)K.k49(g,{c:ties[0]},{s:s});
  else pickCard(g,o,ties,'k49',{s:s},{label:'Missile Envy: elige la carta que entregas (empate de mayor valor)'});
};
K.k49=function(g,ans,d){
  const s=d.s,o=opp(s),x=ans.c;
  H.takeFromHand(g,o,x);g.hands[o].push(49);g.envy[si(o)]=49;g.keep=49;
  log(g,'Missile Envy: '+nm(s)+' recibe '+CARDS[x].name+' y entrega Missile Envy',{k:'event',card:49});
  const c=CARDS[x];
  if(c.side===o&&!c.scoring){
    // Ops sin evento
    later(g,'dispose',{id:x,s:s,how:'ops'});
    const ss=sess(g,s,{pts:TS.opsOf(g,s,x),card:x});
    startOps(g,ss,null);
  }else{
    const sideEv=c.side==='N'?s:c.side;const can=TS.canEvent(g,x,sideEv);
    later(g,'dispose',{id:x,s:s,how:can?'ev':'nev'});
    if(can)TS.runEvent(g,x,sideEv);
  }
};
EV[50]=function(g){degrade(g,1);if(g.over)return;g.fl.wwby=true;};
EV[51]=function(g){g.tf.brezhnev=true;};
EV[52]=function(g){addInf(g,'seafrica','USSR',2);addInf(g,'angola','USSR',2);};
EV[53]=function(g){pickChoice(g,'USSR',[{i:0,l:'+2 de influencia URSS en Sudáfrica'},{i:1,l:'+1 en Sudáfrica y +2 en Angola o Botsuana'}],'k53',{},'South African Unrest');};
K.k53=function(g,ans){
  if(ans.i===0){addInf(g,'safrica','USSR',2);return;}
  addInf(g,'safrica','USSR',1);
  pickCountry(g,'USSR',{ids:['angola','botswana']},'k53b',{},{label:'South African Unrest: país adyacente a Sudáfrica (+2)',always:true});
};
K.k53b=function(g,ans){addInf(g,ans.c,'USSR',2);};
EV[54]=function(g){addInf(g,'chile','USSR',2);};
EV[55]=function(g){vpGain(g,'USSR',1,'Willy Brandt');addInf(g,'wgermany','USSR',1);g.fl.willy=true;};
EVCAN[55]=g=>!g.fl.teardown;
EV[56]=function(g){placeStart(g,'USSR',{side:'US',mode:'rem',all:true,n:2,distinct:true,filter:{ids:['sudan','iran','iraq','egypt','libya','saudi','syria','jordan'],has:'US'},label:'Muslim Revolution: elige 2 países para eliminar toda la influencia de EEUU'},null);};
EV[57]=function(g){const s=g.phasing;improve(g,1);startOps(g,sess(g,s,{pts:opsAs(g,s,4)}),null);};
EV[58]=function(g){if(g.china.holder==='US'){g.china.holder='USSR';g.china.up=true;log(g,'La URSS recibe The China Card (boca arriba)',{k:'info'});}else vpGain(g,'USSR',1,'Cultural Revolution');};
EV[59]=function(g){g.fl.flowerPower=true;};
EVCAN[59]=g=>!g.fl.evilEmpire;
EV[60]=function(g){vpGain(g,'USSR',1,'U2 Incident');g.tf.u2=true;};
EV[61]=function(g){let n=0;for(const id of ['egypt','iran','libya','saudi','iraq','gulf','venezuela'])if(ctl(g,id)==='USSR')n++;if(n)vpGain(g,'USSR',n,'OPEC');};
EVCAN[61]=g=>!g.fl.northSea;
EV[62]=function(g){reveal(g,'US');startOps(g,sess(g,'USSR',{pts:opsAs(g,'USSR',1)}),null);};
EV[63]=function(g){placeStart(g,'US',{side:'US',mode:'add',n:4,distinct:true,filter:{or:[{reg:['AF']},{reg:['AS'],sub:'SEA'}]},label:'Colonial Rear Guards: 1 de influencia EEUU en 4 países de África y/o Sudeste Asiático'},null);};
EV[64]=function(g){addInf(g,'panama','US',1);addInf(g,'costarica','US',1);addInf(g,'venezuela','US',1);};
EV[65]=function(g){vpGain(g,'US',1,'Camp David');addInf(g,'israel','US',1);addInf(g,'jordan','US',1);addInf(g,'egypt','US',1);g.fl.campDavid=true;};
EV[66]=function(g){placeStart(g,'US',{side:'US',mode:'add',n:3,distinct:true,filter:{hasNone:true},label:'Puppet Governments: 1 de influencia EEUU en 3 países sin influencia de nadie'},null);};
EV[67]=function(g,s){
  const o='USSR',hand=g.hands[o];
  if(!hand.length){log(g,'Grain Sales: la URSS no tiene cartas',{k:'info'});startOps(g,sess(g,'US',{pts:opsAs(g,'US',2)}),null);return;} /* FAQ v5 #67: el evento se resuelve como si lo jugara EEUU, también en la ronda de la URSS */
  const x=randomFrom(g,hand);
  log(g,'Grain Sales: EEUU ve '+CARDS[x].name+' de la mano de la URSS',{k:'reveal',side:'US',cards:[x],private:'US'});
  /* Oráculo 5 (FAQ #32): si la carta robada no puede jugarse (p. ej. UN Intervention en titulares) hay que devolverla; nunca se pierde */
  g.hands.US.push(x);const playable=TS.playOptions(g,'US',x).length>0;g.hands.US.pop();
  if(!playable){log(g,'Grain Sales: '+CARDS[x].name+' no puede jugarse ahora y se devuelve',{k:'info'});startOps(g,sess(g,'US',{pts:opsAs(g,'US',2)}),null);return;}
  pickChoice(g,'US',[{i:0,l:'Jugar '+CARDS[x].name},{i:1,l:'Devolverla y usar Grain Sales para Operaciones'}],'k67',{x:x},'Grain Sales: carta de la URSS = '+CARDS[x].name);
};
K.k67=function(g,ans,d){
  if(ans.i===1){startOps(g,sess(g,'US',{pts:opsAs(g,'US',2)}),null);return;}
  H.takeFromHand(g,'USSR',d.x);g.hands.US.push(d.x);
  playExtra(g,'US',d.x);
};
function playExtra(g,s,x){
  H.setupSnap(g,s); /* Oráculo 2: 6.1.1 la influencia amiga cuenta desde que empieza a jugarse la carta robada */
  const opts=TS.playOptions(g,s,x);
  if(!opts.length){H.takeFromHand(g,s,x);H.discardCard(g,x);return;}
  ask(g,s,{k:'play',t:opts,x:[],extra:true},'_extra',{s:s});
}
K._extra=function(g,ans,d){TS.doPlay(g,d.s,ans.c,ans.m,{extra:true});};
EV[68]=function(g){remInf(g,'poland','USSR',2);addInf(g,'poland','US',1);g.fl.johnPaul=true;};
EV[69]=function(g){g.tf.lads=g.phasing;};
EV[70]=function(g){placeStart(g,'US',{side:'US',mode:'add',n:2,filter:{reg:['CA','SA']},label:'OAS Founded: 2 de influencia EEUU en Centro y/o Sudamérica'},null);};
EV[71]=function(g){if(g.china.holder==='US'||(g.ccw&&!g.ccw.done))vpGain(g,'US',2,'Nixon Plays the China Card');else{g.china.holder='US';g.china.up=false;log(g,'EEUU recibe The China Card (boca abajo)',{k:'info'});}};
EV[72]=function(g){remInf(g,'egypt','USSR',99);addInf(g,'egypt','US',1);};
EV[73]=function(g){g.fl.shuttle=true;};
EV[74]=function(g){placeStart(g,'US',{side:'USSR',mode:'rem',n:4,cap:2,filter:{notReg:['EU'],has:'USSR'},label:'The Voice of America: quita 4 de influencia URSS fuera de Europa (máx. 2 por país)'},null);};
EV[75]=function(g){placeStart(g,'USSR',{side:'USSR',mode:'add',n:3,cap:2,filter:{reg:['CA']},label:'Liberation Theology: 3 de influencia URSS en Centroamérica (máx. 2 por país)'},null);};
EV[76]=function(g){
  if(g.china.holder==='USSR'){g.china.holder='US';g.china.up=true;log(g,'EEUU toma The China Card (boca arriba)',{k:'info'});}
  else placeStart(g,'US',{side:'US',mode:'add',n:4,cap:2,filter:{reg:['AS']},label:'Ussuri River Skirmish: 4 de influencia EEUU en Asia (máx. 2 por país)'},null);
};
EV[77]=function(g){
  const s='US';
  ask(g,s,{k:'cards',t:g.hands.US.slice(),label:'Ask Not: elige las cartas que descartas (puedes elegir todas)',sel:[]},'k77',{});
};
// 'cards': selección múltiple secuencial
K.k77=function(g,ans,d){
  const p=d._p;const sel=(p.sel||[]).slice();
  if(ans.done){
    for(const id of sel){H.takeFromHand(g,'US',id);H.discardCard(g,id);}
    log(g,'EEUU descarta '+sel.length+' carta(s) con Ask Not',{k:'info'});
    H.draw(g,'US',sel.length);return;
  }
  sel.push(ans.c);
  const rest=p.t.filter(x=>sel.indexOf(x)<0);
  ask(g,'US',{k:'cards',t:rest,label:p.label,sel:sel},'k77',{});
};
EV[78]=function(g){let n=0;for(const id of TS.IDS)if(C[id].bg&&(C[id].reg==='CA'||C[id].reg==='SA')&&ctl(g,id)==='US')n++;if(n)vpGain(g,'US',n,'Alliance for Progress');};
EV[80]=function(g){const s=g.phasing;if(g.space[s]<g.space[opp(s)])H.spaceMove(g,s,2,{skipVp:true});};

/* --- Guerra Tardía --- */
EV[82]=function(g){remInf(g,'iran','US',99);addInf(g,'iran','USSR',2);g.fl.hostage=true;};
EV[83]=function(g){addInf(g,'argentina','USSR',1);remInf(g,'uk','USSR',99);g.fl.ironLady=true;vpGain(g,'US',1,'The Iron Lady');};
EV[84]=function(g){const n=Math.floor(inf(g,'libya','USSR')/2);if(n)vpGain(g,'US',n,'Reagan Bombs Libya');};
EV[85]=function(g){
  if(g.space.US<=g.space.USSR){log(g,'Star Wars: EEUU no va por delante',{k:'info'});return;}
  const l=g.discard.filter(id=>!CARDS[id].scoring&&TS.canEvent(g,id,CARDS[id].side==='N'?'US':CARDS[id].side));
  if(!l.length)return;
  pickCard(g,'US',l,'k85',{},{label:'Star Wars: elige una carta del descarte cuyo evento ocurre de inmediato'});
};
K.k85=function(g,ans){
  const x=ans.c;if(!x)return;const i=g.discard.indexOf(x);if(i>=0)g.discard.splice(i,1);
  const sideEv=CARDS[x].side==='N'?'US':CARDS[x].side;
  later(g,'dispose',{id:x,s:'US',how:'ev'});
  TS.runEvent(g,x,sideEv);
};
EV[86]=function(g){g.fl.northSea=true;g.rounds.US=8;};
EV[87]=function(g){g.fl.reformer=true;placeStart(g,'USSR',{side:'USSR',mode:'add',n:(g.vp<0?6:4),cap:2,filter:{reg:['EU']},label:'The Reformer: añade '+(g.vp<0?6:4)+' de influencia URSS en Europa (máx. 2 por país)'},null);};
EV[88]=function(g){remInf(g,'lebanon','US',99);placeStart(g,'USSR',{side:'US',mode:'rem',n:2,filter:{reg:['ME'],has:'US'},label:'Marine Barracks Bombing: quita 2 de influencia de EEUU más en Oriente Medio'},null);};
EV[89]=function(g){
  degrade(g,1);if(g.over)return;vpGain(g,'US',2,'KAL-007');if(g.over)return;
  if(ctl(g,'skorea')==='US')startOps(g,sess(g,'US',{pts:TS.opsOf(g,'US',89),modes:['inf','real'],optional:true}),null);
};
EV[90]=function(g){vpGain(g,'USSR',2,'Glasnost');if(g.over)return;improve(g,1);if(g.fl.reformer)startOps(g,sess(g,'USSR',{pts:opsAs(g,'USSR',4),modes:['inf','real'],optional:true}),null);};
EV[91]=function(g){remInf(g,'nicaragua','US',99);startOps(g,sess(g,'USSR',{pts:TS.opsOf(g,'USSR',91),modes:['coup'],free:true,ids:['costarica','honduras','cuba'],optional:true}),null);};
EV[92]=function(g){const s=g.phasing,o=opp(s);discardRandom(g,o,(o==='US'&&g.fl.hostage)?2:1);};
EV[93]=function(g){g.tf.irancontra=true;};
EV[94]=function(g){pickChoice(g,'US',['EU','AS','ME','CA','SA','AF'].map((r,i)=>({i:i,l:TS.REGN[r]})),'k94',{},'Chernobyl: designa una región');};
K.k94=function(g,ans){g.tf.chernobyl=['EU','AS','ME','CA','SA','AF'][ans.i];};
EV[95]=function(g){
  const l=g.hands.US.filter(id=>TS.opsOf(g,'US',id)>=3);
  if(!l.length){ldc(g);return;}
  ask(g,'US',{k:'card',t:l,skip:true,label:'Latin American Debt Crisis: descarta una carta de 3+ Ops o la URSS duplica influencia en 2 países sudamericanos'},'k95',{});
};
K.k95=function(g,ans){if(ans.c){H.takeFromHand(g,'US',ans.c);H.discardCard(g,ans.c);log(g,'EEUU descarta '+CARDS[ans.c].name,{k:'discard',card:ans.c});}else ldc(g);};
function ldc(g){
  const t=TS.flist(g,{reg:['SA'],has:'USSR'});if(!t.length)return;
  g._ldc=2;pickCountry(g,'USSR',{reg:['SA'],has:'USSR'},'k95b',{n:0},{label:'Latin American Debt Crisis: elige un país sudamericano donde duplicar influencia URSS',always:true});
}
K.k95b=function(g,ans,d){
  if(!ans.c)return;addInf(g,ans.c,'USSR',inf(g,ans.c,'USSR'));
  if(d.n===0){const t=TS.flist(g,{reg:['SA'],has:'USSR',notIds:[ans.c]});if(t.length)pickCountry(g,'USSR',{reg:['SA'],has:'USSR',notIds:[ans.c]},'k95b',{n:1},{label:'Elige un segundo país sudamericano',always:true});}
};
EV[96]=function(g){addInf(g,'egermany','US',3);g.fl.teardown=true;g.fl.willy=false;startOps(g,sess(g,'US',{pts:TS.opsOf(g,'US',96),modes:['coup','real'],free:true,regions:['EU'],optional:true}),null);};
EV[97]=function(g){g.fl.evilEmpire=true;g.fl.flowerPower=false;const i=g.effects.indexOf(59);if(i>=0){g.effects.splice(i,1);g.removed.push(59);}vpGain(g,'US',1,'An Evil Empire');};
EV[98]=function(g){
  reveal(g,'US');g.tf.revealUS=true;
  pickCard(g,'USSR',g.hands.US.slice(),'k98',{},{label:'Aldrich Ames: elige la carta que EEUU descarta (sin evento)'});
};
K.k98=function(g,ans){if(ans.c){H.takeFromHand(g,'US',ans.c);H.discardCard(g,ans.c);log(g,'EEUU descarta '+CARDS[ans.c].name+' (Aldrich Ames)',{k:'discard',card:ans.c});}};
EV[99]=function(g){vpGain(g,'USSR',1,'Pershing II');if(g.over)return;placeStart(g,'USSR',{side:'US',mode:'rem',n:3,distinct:true,optional:true,filter:Object.assign({has:'US'},WE),label:'Pershing II: quita 1 de influencia EEUU en hasta 3 países de Europa Occidental'},null);};
EV[100]=function(g){const s=g.phasing;pickChoice(g,s,[{i:0,l:'Dar 6 PV al rival y terminar la partida'},{i:2,l:'Dar 6 PV al rival y seguir jugando'},{i:1,l:'No hacer nada'}],'k100',{s:s},'Wargames');};
EVCAN[100]=g=>g.defcon===2;
K.k100=function(g,ans,d){if(ans.i===2){vpGain(g,opp(d.s),6,'Wargames');return;}if(ans.i===0){vpGain(g,opp(d.s),6,'Wargames');if(g.over)return;g.deferWin=false;H.end(g,g.opts.scenario==='late'?(g.vp>=20?'US':'USSR'):(g.vp>0?'US':g.vp<0?'USSR':null),'Wargames');}};
EV[101]=function(g){addInf(g,'poland','US',3);};
EVCAN[101]=g=>!!g.fl.johnPaul;
EV[102]=function(g){pickCountry(g,g.phasing,{ids:['iran','iraq']},'k102',{s:g.phasing},{label:'Iran-Iraq War: elige el país invadido',always:true});};
K.k102=function(g,ans,d){H.warRoll(g,d.s,ans.c,{need:4,vp:2,mil:2});};
EV[103]=function(g){
  if(g.phasing==='USSR'&&!g.headline)vpGain(g,'US',1,'Defectors');
  /* FAQ #67: Defectors robada con Grain Sales en titulares cancela el titular de la URSS si este aún no se ha resuelto */
  else if(g.headline&&g.phasing==='US'&&g.hlRes&&!g.hlRes.USSR&&!g.hlCancelUSSR){g.hlCancelUSSR=true;log(g,'Defectors (Grain Sales): cancela el titular de la URSS',{k:'event',card:103});}
};

/* --- opcionales --- */
EV[105]=function(g){
  if(ctl(g,'uk')!=='US')return;
  if(!g.fl.nato)pickCountry(g,'US',{adjTo:'uk'},'k105',{n:1},{label:'Special Relationship: +1 de influencia en un país adyacente al Reino Unido',always:true});
  else{vpGain(g,'US',2,'Special Relationship');pickCountry(g,'US',WE,'k105',{n:2},{label:'Special Relationship: +2 de influencia en un país de Europa Occidental',always:true});}
};
K.k105=function(g,ans,d){if(ans.c)addInf(g,ans.c,'US',d.n);};
EV[106]=function(g){g.fl.norad=true;};
EVCAN[106]=g=>!g.fl.quagmirePlayed;
EV[108]=function(g){
  if(!TS.flist(g,{reg:['ME'],ctl:'US'}).length)return;
  const cards=H.drawRaw(g,5);if(!cards.length)return;
  g._tehran=cards;
  ask(g,'US',{k:'cards',t:cards.slice(),label:'Our Man in Tehran: elige las cartas que reveles y descartes (el resto vuelve al mazo)',sel:[]},'k108',{all:cards});
};
K.k108=function(g,ans,d){
  const p=d._p;const sel=(p.sel||[]).slice();
  if(ans.done){
    const keep=d.all.filter(x=>sel.indexOf(x)<0);
    for(const id of sel){H.discardCard(g,id);}
    log(g,'Our Man in Tehran: descarta '+sel.map(i=>CARDS[i].name).join(', '),{k:'info'});
    for(const id of keep)g.deck.push(id);H.shuffle(g,g.deck);g._tehran=null;return;
  }
  sel.push(ans.c);const rest=p.t.filter(x=>sel.indexOf(x)<0);
  ask(g,'US',{k:'cards',t:rest,label:p.label,sel:sel},'k108',{all:d.all});
};
})(typeof window!=='undefined'?window.TS:globalThis.TS);
