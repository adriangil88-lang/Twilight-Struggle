// node eval.js <pesosA|prior> <pesosB|prior> <nivelA> <nivelB> <N>
global.TS={};
for(const f of ['data_countries','data_cards','engine','events','ai'])require('./js/'+f+'.js');
const fs=require('fs');
const load=f=>{TS.AI.init(f!=='prior'&&fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):null);return TS.AI.exportW();};
const WA=load(process.argv[2]),WB=load(process.argv[3]);
const LA=process.argv[4]||'medium',LB=process.argv[5]||'medium',N=+process.argv[6]||20;
let a=0,b=0,d=0,nuc=0,t0=Date.now();
for(let n=0;n<N;n++){
  const aUS=n%2==0;
  const g=TS.newGame({seed:777+n});
  const WU=aUS?WA:WB,WS=aUS?WB:WA;
  while(!g.over){
    const side=g.pend.p;const isA=(side==='US')===aUS;
    TS.AI.W.US=Float64Array.from((isA?WA:WB).US);TS.AI.W.USSR=Float64Array.from((isA?WA:WB).USSR);
    TS.act(g,TS.AI.choose(g,isA?LA:LB));
  }
  if(/DEFCON/.test(g.reason))nuc++;
  if(!g.winner)d++;else if((g.winner==='US')===aUS)a++;else b++;
}
console.log(`A(${process.argv[2]},${LA}) ${a} - ${b} B(${process.argv[3]},${LB})  empates ${d}  nucleares ${nuc}/${N}  ${((Date.now()-t0)/1000).toFixed(0)}s`);
