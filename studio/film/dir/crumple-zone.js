(()=>{const J=window.__czj,Z=window.__cz;let n=0,last=-9,t=0,slow=0,C=null;
setInterval(()=>{t+=.1;const S=J.SES;if(!S||!S.o||S.o.mode!=='derby'||t<3.4)return;const f=S.focus&&S.cars.includes(S.focus)?S.focus:S.player;if(!f)return;f.out=0;
 if(!C){C={x:0,z:0};for(const c of S.cars){C.x+=c.p.x/S.cars.length;C.z+=c.p.z/S.cars.length}}
 for(const c of S.cars)if(c.dmg>45)c.dmg=30;
 let sp=Math.hypot(f.v.x,f.v.z);slow=sp<4?slow+.1:0;const far=Math.hypot(f.p.x-C.x,f.p.z-C.z);
 if(slow>1.3&&t-last>1.4||far>48&&t-last>1.4){const dx=C.x-f.p.x,dz=C.z-f.p.z,q=Math.hypot(dx,dz)||1;if(slow>1.3)Z.placeCar(f,f.p.x+dx/q*6,f.p.z+dz/q*6,dx,dz);f.v.set(dx/q*15,f.v.y,dz/q*15);if(slow<=1.3)Z.placeCar(f,f.p.x,f.p.z,dx,dz),f.v.set(dx/q*15,0,dz/q*15);slow=0;return}
 if(t-last<2.3||sp<6)return;last=t;
 const fx=f.v.x/sp,fz=f.v.z/sp,L=S.cars.filter(c=>c!==f).sort((a,b)=>b.p.distanceTo(f.p)-a.p.distanceTo(f.p));
 const hit=(c,ang,d,v)=>{const T=d/v,ca=Math.cos(ang),sa=Math.sin(ang),dx=fx*ca-fz*sa,dz=fx*sa+fz*ca,ax=f.p.x+fx*sp*T,az=f.p.z+fz*sp*T;Z.placeCar(c,ax+dx*d,az+dz*d,-dx,-dz);c.v.set(-dx*v,0,-dz*v);c.out=0};
 const k=n++%5;if(k===0){hit(L[0],1.35,24,24);hit(L[1],.08,46,24)}else if(k===1){hit(L[0],-1.45,24,25);hit(L[1],-1.1,40,25)}else if(k===2){hit(L[0],.1,42,27);hit(L[1],1.5,40,26)}else if(k===3){hit(L[0],1.7,24,27);hit(L[1],-1.4,30,25);hit(L[2],.05,56,26)}else{hit(L[0],-.12,44,28);hit(L[1],-1.6,34,26)}},100)})()
