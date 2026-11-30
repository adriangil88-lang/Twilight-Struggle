/* Partida online entre dos dispositivos (WebRTC P2P, sin servidor: se intercambian dos códigos) */
(function(){
'use strict';
const TS=window.TS;
TS.viewFor=function(g,side){
  const o=TS.opp(side);const c=JSON.parse(JSON.stringify(Object.assign({},g,{rng:null,log:g.log,moves:g.moves})));
  c.hands[o]=c.hands[o].map(()=>0);
  c.deck=c.deck.map(()=>0);
  c.tasks=[];
  return c;
};
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
function waitIce(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(res,5000);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res();}});});}
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const Net=TS.Net={pc:null,dc:null,onmsg:null,onstate:null};
function wire(dc){
  Net.dc=dc;
  dc.onopen=()=>Net.onstate&&Net.onstate('open');
  dc.onclose=()=>Net.onstate&&Net.onstate('closed');
  dc.onmessage=e=>{let m=null;try{m=JSON.parse(e.data);}catch(x){}if(m&&Net.onmsg)Net.onmsg(m);};
}
Net.host=async function(){
  const pc=Net.pc=new RTCPeerConnection(ICE);
  wire(pc.createDataChannel('ts',{ordered:true}));
  pc.onconnectionstatechange=()=>{if(['failed','disconnected','closed'].includes(pc.connectionState))Net.onstate&&Net.onstate('closed');};
  await pc.setLocalDescription(await pc.createOffer());await waitIce(pc);
  return enc(pc.localDescription);
};
Net.acceptAnswer=async function(code){await Net.pc.setRemoteDescription(dec(code));};
Net.join=async function(offerCode){
  const pc=Net.pc=new RTCPeerConnection(ICE);
  pc.ondatachannel=e=>wire(e.channel);
  pc.onconnectionstatechange=()=>{if(['failed','disconnected','closed'].includes(pc.connectionState))Net.onstate&&Net.onstate('closed');};
  await pc.setRemoteDescription(dec(offerCode));
  await pc.setLocalDescription(await pc.createAnswer());await waitIce(pc);
  return enc(pc.localDescription);
};
Net.send=function(m){if(Net.dc&&Net.dc.readyState==='open')Net.dc.send(JSON.stringify(m));};
})();
