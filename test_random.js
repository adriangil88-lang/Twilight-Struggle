global.TS={};
for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const N=+process.argv[2]||20;
let ends={},errs=0,lens=[];
for(let n=0;n<N;n++){
  const g=TS.newGame({seed:1000+n,optional:n%2==0});
  let steps=0;
  try{
    while(!g.over){
      const L=TS.legal(g);
      if(!L.length){throw new Error('sin acciones legales: '+JSON.stringify(g.pend).slice(0,300));}
      const a=L[Math.floor(Math.random()*L.length)];
      if(!TS.act(g,a))throw new Error('acción rechazada '+JSON.stringify(a)+' pend '+g.pend.k);
      if(++steps>20000)throw new Error('demasiados pasos');
    }
    const r=g.reason;ends[r]=(ends[r]||0)+1;lens.push(g.turn);
  }catch(e){errs++;console.log('ERROR partida',n,e.stack.split('\n').slice(0,4).join('\n'));if(errs>3)break;}
}
console.log(ends,'errores',errs,'turnos medios',lens.reduce((a,b)=>a+b,0)/lens.length);
