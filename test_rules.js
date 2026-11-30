global.TS={};
for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const assert=require('assert');
function fresh(){const g=TS.newGame({seed:5});return g;}
let g=fresh();
for(const id of TS.IDS)g.inf[id]=[0,0];
g.inf.cuba=[0,3];g.inf.haiti=[0,1];g.inf.domrep=[0,1];g.inf.guatemala=[1,0];g.inf.panama=[1,0];
const st=TS.regionStatus(g,'CA');
assert.strictEqual(st.USSR.vp,5,'CA USSR vp '+st.USSR.vp);assert.strictEqual(st.US.vp,1);
// Europe: US controla todos BG -> control
for(const id of TS.IDS)g.inf[id]=[0,0];
for(const id of ['france','wgermany','egermany','poland','italy'])g.inf[id]=[5,0];
g.inf.uk=[5,0];
const e=TS.regionStatus(g,'EU');assert.strictEqual(e.euWin,'US');
// Asia con Formosan
for(const id of TS.IDS)g.inf[id]=[0,0];
g.inf.taiwan=[3,0];g.inf.japan=[4,0];g.fl.formosan=true;
let a=TS.regionStatus(g,'AS');assert.strictEqual(a.bgTotal,7);
// control
g.inf.japan=[4,0];assert.strictEqual(TS.ctl(g,'japan'),'US');g.inf.japan=[4,1];assert.strictEqual(TS.ctl(g,'japan'),null);
// Dominio: requiere BG y no-BG
for(const id of TS.IDS)g.inf[id]=[0,0];g.fl={};
g.inf.japan=[4,0];g.inf.skorea=[3,0];// 2 BG, 0 no BG -> presencia solo
let r=TS.regionStatus(g,'AS');assert.strictEqual(r.US.lvl,1);
g.inf.taiwan=[3,0];r=TS.regionStatus(g,'AS');assert.strictEqual(r.US.lvl,2,'dom');
// Medio Oriente sin bonus de adyacencia: 
console.log('reglas básicas OK');
// Setup: 25 influencia EEUU y 15 URSS
g=fresh();
let su=0,sr=0;for(const id of TS.IDS){su+=g.inf[id][0];sr+=g.inf[id][1];}
console.log('pend',g.pend.k,g.pend.p,'infl inicial',su,sr);
