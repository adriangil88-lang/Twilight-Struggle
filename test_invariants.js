global.TS={};
for(const f of ['data_countries','data_cards','engine','events','ai'])require('./js/'+f+'.js');
const N=+process.argv[2]||60,useAI=process.argv[3]==='ai';
let bad={},games=0;
function chk(g,tag){
  const seen={};const add=(id,z)=>{if(id===6||id===0)return;if(seen[id])bad[tag+' duplicada '+id+' '+seen[id]+'/'+z]=(bad[tag+' duplicada '+id+' '+seen[id]+'/'+z]||0)+1;seen[id]=z;};
  for(const id of g.deck)add(id,'deck');for(const id of g.discard)add(id,'discard');for(const id of g.removed)add(id,'removed');
  for(const id of g.hands.US)add(id,'handUS');for(const id of g.hands.USSR)add(id,'handUSSR');
  for(const id of g.effects)if(TS.CARDS[id]&&!g.removed.includes(id)&&!g.discard.includes(id))add(id,'effect');
  for(const k in g.inf){const a=g.inf[k];if(!Number.isInteger(a[0])||!Number.isInteger(a[1])||a[0]<0||a[1]<0)bad['influencia inválida '+k]=1;}
  if(g.defcon<1||g.defcon>5)bad['defcon '+g.defcon]=1;
  if(!g.over&&Math.abs(g.vp)>20)bad['vp '+g.vp]=1;
  if(g.space.US<0||g.space.US>8||g.space.USSR<0||g.space.USSR>8)bad['espacio']=1;
  if(g.mil.US<0||g.mil.US>5||g.mil.USSR<0||g.mil.USSR>5)bad['mil '+g.mil.US+'/'+g.mil.USSR]=1;
  if(g.hands.US.length>10||g.hands.USSR.length>10)bad['mano grande '+g.hands.US.length+'/'+g.hands.USSR.length]=1;
}
for(let n=0;n<N;n++){
  const g=TS.newGame({seed:9000+n,optional:n%2==0,scenario:process.argv[4]==='late'?'late':'',ccw:process.argv[5]==='ccw',bid:process.argv[6]?{side:'US',n:3}:null});let steps=0;
  while(!g.over&&steps++<6000){
    const L=TS.legal(g);const a=useAI?TS.AI.choose(g,'medium'):L[Math.floor(TS.rnd(g)*L.length)%L.length];
    if(!TS.act(g,a)){bad['acción ilegal']=(bad['acción ilegal']||0)+1;break;}
    if(g.pend&&(g.pend.k==='play'||g.pend.k==='headline'))chk(g,'T'+g.turn);
  }
  games++;
}
console.log(games,'partidas',Object.keys(bad).length?JSON.stringify(bad,null,1):'sin violaciones de invariantes');
