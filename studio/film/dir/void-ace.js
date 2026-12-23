(()=>{const N=window.__nl,GAME=N.GAME,SHIPS_LIVE=N.SHIPS_LIVE,PRESS=N.PRESS,V3=(x,y,z)=>new N.THREE.Vector3(x,y,z);const run=()=>{const P=N.P(),q=P.q,X=(x,y,z)=>V3(x,y,z).applyQuaternion(q);
const F=GAME.battle.foe;P.pos.copy(F.pos).addScaledVector(X(0,0,1),-1300).add(X(0,120,0));
let k=0;const pull=()=>{const e=SHIPS_LIVE.filter(s=>s.fac==='dom'&&s!==P&&s.hp>0&&s.alive);if(!e.length)return;const f=X(0,0,1),t=GAME.tgt;
 if(t&&t.alive&&t.hp>0&&t.fac==='dom'&&t.q){const d=t.pos.clone().sub(P.pos),l=d.length();if(l<650&&d.normalize().dot(f)>.6)return}
 const s=e[k++%e.length],g=k%2?1:-1;s.pos.copy(P.pos).addScaledVector(f,170).add(X(38*g,10,0));s.q.copy(P.q);s.sh=0;s.hp=Math.min(s.hp,s.hpMax*.6);GAME.tgt=s;if(P.misN<2)P.misN=2};
pull();setInterval(()=>{try{pull()}catch(e){window.__e=e.message}},400);setInterval(()=>PRESS.add('mis'),2400)};
const w=setInterval(()=>{try{if(!GAME.intro&&GAME.battle&&GAME.battle.t>1&&N.P()){clearInterval(w);run();window.__go=1}}catch(e){console.error('DIR '+e.message);window.__e=e.message}},100)})()
