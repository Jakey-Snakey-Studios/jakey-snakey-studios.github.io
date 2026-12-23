// node film.js <slug> <mode scout|film> <startSec> <durSec> [w h] [seed]   Films a game's own demo on a stepped clock: every frame is exactly 1/60 s of game time.
const {chromium}=require('playwright');const {spawn}=require('child_process');const fs=require('fs');
const [,,slug,mode,start='0',dur='60',w='1920',h='1080',seed=process.env.SEED||"7",q='']=process.argv;const URLS={'dead-mans-hand':'dead-mans-hand/proto/'};
const INIT=`(()=>{let s=${+seed}>>>0;Math.random=()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pn=performance.now.bind(performance),dn=Date.now,D0=dn(),P0=pn(),raf=window.requestAnimationFrame.bind(window),st=window.setTimeout.bind(window),ct=window.clearTimeout.bind(window),si=window.setInterval.bind(window),ci=window.clearInterval.bind(window);
const C=window.__clk={on:false,t:0,q:new Map(),tm:new Map(),id:1e6,off:0};
performance.now=()=>C.on?C.t:pn();Date.now=()=>Math.round(D0-P0+performance.now());
const RD=Date;window.Date=class extends RD{constructor(...a){a.length?super(...a):super(Date.now())}static now(){return Math.round(D0-P0+performance.now())}};
window.requestAnimationFrame=cb=>{const id=C.id++;C.q.set(id,cb);if(!C.on)raf(()=>{if(!C.on&&C.q.has(id)){C.q.delete(id);cb(performance.now())}});return id};window.cancelAnimationFrame=id=>C.q.delete(id);
const add=(f,ms,rep,a)=>{const id=C.id++,e={f,a,ms:Math.max(ms||0,rep?1:0),rep,at:performance.now()+(ms||0)};C.tm.set(id,e);const arm=()=>{e.r=st(()=>{if(C.on||!C.tm.has(id))return;if(rep){e.at=performance.now()+e.ms;arm()}else C.tm.delete(id);typeof f==='function'?f(...a):0},Math.max(0,e.at-performance.now()))};if(!C.on||!(ms>0)&&!rep)arm2();function arm2(){if(!C.on)arm();else e.at=C.t}return id};
window.setTimeout=(f,ms,...a)=>add(f,ms,false,a);window.setInterval=(f,ms,...a)=>add(f,ms,true,a);window.clearTimeout=window.clearInterval=id=>{const e=C.tm.get(id);if(e){ct(e.r);C.tm.delete(id)}else{ct(id)}};
const seen=new WeakMap();
C.anim=dt=>{for(const a of document.getAnimations({subtree:true})){if(a.playState==='finished'||a.playState==='idle')continue;let c=seen.get(a);if(c==null){c=0;seen.set(a,0);try{a.pause()}catch(e){}}else if(a.playState==='running'){try{a.pause()}catch(e){}}c+=seen.get(a)===0&&!a.__s?(a.__s=1,0):dt;seen.set(a,c);try{const en=a.effect.getComputedTiming().endTime;if(c>=en)a.finish();else a.currentTime=c}catch(e){}}};
C.freeze=()=>{C.t=pn();C.on=true};
C.step=dt=>{C.t+=dt;for(let g=0;g<4;g++){const due=[...C.tm].filter(([,e])=>e.at<=C.t).sort((a,b)=>a[1].at-b[1].at);if(!due.length)break;for(const[id,e]of due){if(!C.tm.has(id))continue;if(e.rep)e.at=Math.max(e.at+e.ms,C.t+.01);else C.tm.delete(id);try{typeof e.f==='function'&&e.f(...e.a)}catch(x){console.error(x)}}}
 const q=[...C.q.values()];C.q.clear();for(const f of q)try{f(C.t)}catch(x){console.error(x)}C.anim(dt)};
for(const K of [window.WebGLRenderingContext,window.WebGL2RenderingContext])for(const n of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=K.prototype[n];if(o)K.prototype[n]=function(...a){if(!C.skip)return o.apply(this,a)}}
for(const K of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){const g=K.prototype.getParameter;K.prototype.getParameter=function(p){return p===37446?'ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11 vs_5_0 ps_5_0, D3D11)':p===37445?'Google Inc. (NVIDIA)':g.call(this,p)}}
})();`;
(async()=>{const T0=Date.now();const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling']});
const D=+(process.env.D||1),W=+w/D,H=+h/D,small=D>1?[W,H]:[Math.round(W/4),Math.round(H/4)],p=await b.newPage({viewport:mode==='scout'&&D===1?{width:640,height:Math.round(640*H/W)}:{width:W,height:H},deviceScaleFactor:D});let ne=0;p.on('pageerror',e=>{if(ne++<4)console.log(slug,'ERR',e.message.slice(0,160))});
await p.addInitScript(INIT);await p.goto(`http://127.0.0.1:8099/${URLS[slug]||slug+'/'}${q}#showcase`);
/* wait for the loading to finish in real time: network idle and the first drawn frames */
await p.waitForLoadState('networkidle',{timeout:180000}).catch(()=>{});await p.waitForTimeout(3000);await p.waitForLoadState('networkidle').catch(()=>{});
const HIDE='#jssBack,.rb,#jssPadHint{display:none!important}';await p.addStyleTag({content:HIDE});
if(fs.existsSync(`dir/${slug}.live.js`)){await p.evaluate(fs.readFileSync(`dir/${slug}.live.js`,'utf8'));await p.waitForFunction('window.__ready',null,{timeout:120000,polling:100})}await p.evaluate('__clk.freeze()');const DJ=`dir/${slug}.js`;if(fs.existsSync(DJ))await p.evaluate(fs.readFileSync(DJ,'utf8'));const step=(n,sk)=>p.evaluate(`(()=>{for(let i=0;i<${n};i++){__clk.skip=${sk?1:0}&&i<${n}-1;__clk.step(1000/60)}__clk.skip=false})()`);
console.log(slug,'loaded',((Date.now()-T0)/1000).toFixed(0)+'s');
/* GO=1: run on, small, until the director says the action has begun, and count time from there */
if(process.env.GO){await p.setViewportSize({width:small[0],height:small[1]});let i=0;for(;i<400;i++){await step(10);if(await p.evaluate('!!window.__go'))break;await new Promise(r=>setTimeout(r,60))}console.log('go after',i*10,'frames');if(mode==='scout')await p.setViewportSize({width:640,height:360})}
if(mode==='time'){for(let i=0;i<20;i++)await step(1);let t=Date.now();for(let i=0;i<12;i++){await step(1);await p.screenshot({type:'jpeg',quality:92})}console.log(slug,`${W}x${H}`,Math.round((Date.now()-t)/12),'ms a frame');await p.screenshot({path:`shots/t-${slug}.png`})}
else if(mode==='scout'){const N=+dur;fs.mkdirSync(`scout/${slug}${process.env.TAG||''}`,{recursive:true});for(let s=0;s<N;s++){if(s<+start){await step(60,process.env.SKIP!=='0');continue}await step(60,process.env.SKIP!=='0');if(s>=+start)await p.screenshot({path:`scout/${slug}${process.env.TAG||''}/${String(s+1).padStart(3,'0')}.jpg`,type:'jpeg',quality:70})}}
else{const segs=start.split(',').map(x=>x.split('-').map(v=>Math.round(+v*60)));const tot=segs.reduce((n,[a,b])=>n+b-a,0);let at=0,n=0;
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','-','-threads','1','-c:v','libx264','-preset','veryfast','-crf','13','-pix_fmt','yuv420p','clips/'+slug+'-raw.mp4']);
 for(const [a,b] of segs){if(a-30>at){await p.setViewportSize({width:small[0],height:small[1]});await step(1);at++;while(at<a-30){const k=Math.min(10,a-30-at);await step(k,process.env.SKIP!=='0');at+=k}}
  await p.setViewportSize({width:W,height:H});if(a>at){await step(a-at);at=a}
  while(at<b){await step(1);at++;n++;const j=await p.screenshot({type:'jpeg',quality:94,timeout:0});if(!ff.stdin.write(j))await new Promise(r=>ff.stdin.once('drain',r));if(n%60===0)fs.writeFileSync('clips/'+slug+'.prog',n+'/'+tot+' '+Math.round((Date.now()-T0)/1000)+'s')}}
 ff.stdin.end();await new Promise(r=>ff.on('close',r))}
console.log(slug,mode,'done',((Date.now()-T0)/1000).toFixed(0)+'s','errors',ne);await b.close()})().catch(e=>{console.log(slug,'FAIL',e.message.slice(0,300));process.exit(1)});
