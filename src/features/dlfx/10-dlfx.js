/* ===== «Боргирии китоб»: анимацияи кадр-ба-кадр (пилюла → муқова меафтад → доира → 0–100% → тарканда → ✓ → «Захира шуд») =====
   Рӯйпӯш берун аз render() зиндагӣ мекунад: аз ин рӯ ҳангоми боргирӣ ҳеҷ чиз «намеях»-ад. Вақтҳо (мс) аз видеои намуна гирифта шудаанд.
   Истифода: const fx=dlfx.start(китоб); fx.set(0..100); fx.end(true|false). */
const dlfx=(()=>{
 const NS="http://www.w3.org/2000/svg";
 const T={drop0:0,hover:150,fall:850,bounce:1000,fade:1350,shrink:1650,ring:1950}; // мс аз лаҳзаи пахш
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const reduce=()=>{try{return matchMedia("(prefers-reduced-motion:reduce)").matches}catch(_){return false}};
 let cur=null;
 const FOLDER='<path d="M3 7.5A2.500 2.500 0 015.500 5h3.200l2 2.200h7.800A2.500 2.500 0 0121 9.700v7.800a2.500 2.500 0 01-2.500 2.500h-13A2.500 2.500 0 013 17.500z"/><path d="M12 10.500v5M9.800 13.600l2.200 2.200 2.200-2.200"/>';
 const CHECK='<path d="M5 12.500l4.500 4.500L19 7"/>',CROSS='<path d="M7 7l10 10M17 7L7 17"/>';
 const svg=(p,sw)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw||2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
 function mix(a,b,k){return a.map((v,i)=>Math.round(v+(b[i]-v)*k))}
 function hue(p){const k=Math.min(1,Math.max(0,(p-30)/55)),c=mix([48,164,255],[34,214,160],k);return `rgb(${c[0]},${c[1]},${c[2]})`}
 function build(b){
  const root=document.createElement("div");root.className="dlfx";root.setAttribute("role","status");root.setAttribute("aria-live","polite");root.dataset.st="in";
  root.innerHTML=`<i class="dx-scrim"></i><i class="dx-glow"></i>
   <div class="dx-stage"><div class="dx-doc"><img alt=""></div>
   <div class="dx-pill">
    <span class="dx-ic">${svg(FOLDER,1.8)}</span>
    <span class="dx-lb">Боргирӣ</span><span class="dx-chip"></span>
    <span class="dx-dots"><i></i><i></i></span>
    <div class="dx-ringw"><svg class="dx-ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="dx-tr" cx="32" cy="32" r="27"/><circle class="dx-ar" cx="32" cy="32" r="27" pathLength="100"/><circle class="dx-cm" cx="32" cy="32" r="27" pathLength="100"/></svg>
     <i class="dx-hd"></i><b class="dx-pc">0%</b></div>
    <span class="dx-ok">${svg(CHECK,2.400)}</span><span class="dx-bad">${svg(CROSS,2.400)}</span>
    <span class="dx-sv">Дар дастгоҳ захира шуд</span><span class="dx-er">Боргирӣ нашуд</span>
   </div><div class="dx-pts"></div></div>`;
  const d=root.querySelector(".dx-doc"),im=d.querySelector("img"),c=(b&&b.col)||["#0b7d57","#063"];
  d.style.background=`linear-gradient(150deg,${c[0]},${c[1]||c[0]})`;
  const cu=b&&((b.cp&&typeof CVU!=="undefined"&&CVU[b.cp])||b.cover);
  if(cu){im.src=cu;im.onerror=()=>im.remove()}else im.remove();
  root.querySelector(".dx-chip").textContent=String((b&&b.t)||"").slice(0,16);
  const pts=root.querySelector(".dx-pts");
  for(let i=0;i<14;i++){const p=document.createElement("i"),a=i/14*Math.PI*2+(i%2?.2:0),r=34+(i%3)*9;p.style.setProperty("--tx",Math.cos(a)*r+"px");p.style.setProperty("--ty",Math.sin(a)*r+"px");p.style.setProperty("--d",(i%4)*20+"ms");pts.appendChild(p)}
  return root}

 function start(b){
  if(cur)cur.kill();
  const root=build(b),$=s=>root.querySelector(s),st=v=>{root.dataset.st=v};
  const ar=$(".dx-ar"),cm=$(".dx-cm"),hd=$(".dx-hd"),pc=$(".dx-pc");
  const fx={tp:0,dp:0,done:false,ok:true,dead:false,fin:null,
   set(p){if(p>this.tp)this.tp=Math.min(100,p)},
   end(ok){this.done=true;this.ok=!!ok;if(ok)this.tp=100},
   kill(){this.dead=true;root.remove();if(cur===this)cur=null}};
  cur=fx;document.body.appendChild(root);
  const R=reduce(),alive=()=>!fx.dead&&root.isConnected;
  // ----- шакли ҳалқа: ҳар кадр танҳо transform ва dashoffset (бе ҳисоби ҷойгиршавӣ) -----
  function paint(p){
   const col=hue(p);root.style.setProperty("--dxc",col);
   ar.style.strokeDashoffset=String(100-p);
   const n=Math.min(p,4);cm.style.strokeDasharray=n+" 100";cm.style.strokeDashoffset=String(-Math.max(0,p-4));
   hd.style.transform=`rotate(${p*3.6}deg)`;pc.textContent=Math.round(p)+"%"}
  paint(0);
  let raf=0,last=0,ringOn=false;
  function tick(ts){
   if(!alive())return;
   const dt=Math.min(50,ts-(last||ts))/1000;last=ts;
   if(ringOn){
    const gap=fx.tp-fx.dp,cap=fx.done?70:40;                      // %/сония: пурра баъд аз 1,4–2,5 с
    if(gap>0)fx.dp=Math.min(fx.tp,fx.dp+Math.min(gap*3.500*dt+.12,cap*dt));
    else if(!fx.done&&fx.dp<97)fx.dp=Math.min(97,fx.dp+.9*dt);     // маълумот нест: ҳалқа нарм мехазад, мисли «зинда»
    paint(fx.dp)}
   raf=requestAnimationFrame(tick)}
  raf=requestAnimationFrame(tick);
  (async()=>{
   try{
    requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.add("on")));
    if(!R){
     await sleep(T.drop0+30);if(!alive())return;st("drop");                  // муқова пайдо мешавад, боло меравад
     await sleep(T.fall);if(!alive())return;st("fall");                      // ба нишона меафтад
     await sleep(T.bounce-T.fall);if(!alive())return;st("bounce");          // нишона «мехорад»
     await sleep(T.fade-T.bounce);if(!alive())return;st("fade");            // матн нарм нест мешавад
     await sleep(T.shrink-T.fade);if(!alive())return;st("shrink");          // пилюла → доира
     await sleep(T.ring-T.shrink)}
    if(!alive())return;
    if(fx.done&&!fx.ok)return fail();
    st("ring");ringOn=true;
    while(alive()&&!(fx.done&&fx.ok&&fx.dp>=99.9)){if(fx.done&&!fx.ok)return fail();await sleep(40)}
    if(!alive())return;ringOn=false;paint(100);
    st("burst");await sleep(R?60:520);if(!alive())return;               // тарканда
    st("check");await sleep(R?500:1250);if(!alive())return;             // ✓
    st("saved");await sleep(2100);if(!alive())return;                    // «Дар дастгоҳ захира шуд»
    finish()
   }catch(_){finish()}
  })();
  function fail(){ringOn=false;st("bad");setTimeout(()=>{if(alive())st("err")},650);setTimeout(finish,2900)}
  function finish(){if(!alive())return;cancelAnimationFrame(raf);root.classList.add("out");setTimeout(()=>{fx.kill()},420)}
  return fx}
 return{start}
})();
