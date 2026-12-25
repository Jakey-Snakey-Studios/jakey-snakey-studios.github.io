(()=>{/* the game's own bot shoots; this only picks lively ranges and skips the result sheet */
const G=window.__G,C=window.__COURSES,L=[['plates',0],['clays',1],['popups',1]];let k=0;
const st=document.createElement('style');st.textContent='.screen.on{display:none!important}';document.head.append(st);
const go=()=>{const [id,l]=L[k++%L.length],i=C.findIndex(c=>c.id===id);G.bot=true;window.__begin(i,Math.min(l,C[i].levels.length-1))};
go();setInterval(()=>{if(G.state==='done'){go()}},200)})()
