// Entrenamiento por autojuego TD(λ):  node train.js <minutos> <salida.json> [semilla] [entrada.json]
global.TS={};
for(const f of ['data_countries','data_cards','engine','events','ai'])require('./js/'+f+'.js');
const fs=require('fs');
const mins=+process.argv[2]||5,out=process.argv[3]||'w.json',seed0=+process.argv[4]||1;
if(process.argv[5]&&fs.existsSync(process.argv[5]))TS.AI.init(JSON.parse(fs.readFileSync(process.argv[5])));
const t0=Date.now();let n=0,st={nuc:0,vp:0,other:0};
while((Date.now()-t0)<mins*60000){
  const g=TS.newGame({seed:seed0*100000+n,optional:n%3==0});const tr=TS.AI.newTrace();
  while(!g.over){
    TS.AI.record(g,tr);
    const lvl=(g.pend.p==='US'?(n%2?'train':'train'):'train');
    TS.act(g,TS.AI.choose(g,lvl,tr));
  }
  const lr=0.0007;
  TS.AI.learn(tr,g.winner,{lr:lr,lrPol:0.01});
  if(/DEFCON/.test(g.reason))st.nuc++;else if(/PV/.test(g.reason))st.vp++;else st.other++;
  n++;
  if(n%20==0){fs.writeFileSync(out,JSON.stringify(TS.AI.exportW()));console.log(n,'partidas',JSON.stringify(st),((Date.now()-t0)/60000).toFixed(1)+'min');}
}
fs.writeFileSync(out,JSON.stringify(TS.AI.exportW()));console.log('fin',n);
