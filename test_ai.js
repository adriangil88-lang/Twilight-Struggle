global.TS={};
for(const f of ['data_countries','data_cards','engine','events','ai'])require('./js/'+f+'.js');
const lv=[process.argv[3]||'medium',process.argv[4]||'medium'];
const N=+process.argv[2]||2;
let wins={US:0,USSR:0},t0=Date.now(),reasons={};
for(let n=0;n<N;n++){
  const g=TS.newGame({seed:50+n,optional:false});let steps=0;
  while(!g.over){
    const p=g.pend;const a=TS.AI.choose(g,lv[p.p==='US'?0:1]);
    if(!a||!TS.act(g,a)){console.log('ERR',JSON.stringify(a),JSON.stringify(p).slice(0,300));process.exit(1);}
    if(++steps>8000){console.log('muchos pasos',g.turn,g.ar);break;}
  }
  wins[g.winner]=(wins[g.winner]||0)+1;reasons[g.reason]=(reasons[g.reason]||0)+1;
  console.log('partida',n,g.winner,g.reason,'T'+g.turn,'vp',g.vp,((Date.now()-t0)/1000).toFixed(1)+'s');
}
console.log(wins,reasons);
