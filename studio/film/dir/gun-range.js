(()=>{const G=window.__G,T=window.__T,A=window.__AIM,C=window.__cam;const F=[.72,.52,.62];let k=0,was='';const base=C.fov;
const st=document.createElement('style');st.textContent='.screen.on{display:none!important}';document.head.append(st);
let cur=null,wait=0,last=performance.now();
setInterval(()=>{const n=performance.now(),dt=Math.min(.05,(n-last)/1000);last=n;
 if(G.state==='stand'){G.bot=false;cur=null;A.out=false;if(was!=='stand')G.beepAt=G.t+.4}
 if(G.state==='done'&&G.t-G.doneAt>.75){k++;document.querySelector('#bAgain')?.click()}
 if(G.state==='play')G.bot=false,A.out=false;if(G.state==='play'&&G.mag>0&&G.rel<=0){if(!cur||cur.down)cur=T.find(t=>!t.down);if(cur){const p=cur.mesh.getWorldPosition(new window.__THREE.Vector3()).project(C),x=(p.x+1)/2*innerWidth,y=(1-p.y)/2*innerHeight,q=1-Math.exp(-dt*9);A.x+=(x-A.x)*q;A.y+=(y-A.y)*q;wait-=dt;if(Math.hypot(x-A.x,y-A.y)<12&&wait<=0){A.fresh=true;wait=.24}}}
 if(G.state==='play'&&G.mag===0&&G.rel<=0)A.fresh=true;
 was=G.state;const f=base*F[k%F.length];C.fov+=(f-C.fov)*Math.min(1,dt*7);C.updateProjectionMatrix();
},8)})()
