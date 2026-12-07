const FREE_PAGES=3,FREE_SEC=60;
const PREM=()=>!!(S.flags&&S.flags.premium===true);
/* Харидҳо (китоб, аудио, хизмат) аз сервер: entitlements (docs/sql-tolov.sql). Обуна ҳама китоб ва аудиоро мекушояд. */
const owns=(k,t)=>{const n=Date.now();return(Array.isArray(S.ent)?S.ent:[]).some(e=>e&&e.kind===k&&String(e.target)===String(t)&&!e.revoked_at&&(!e.until||+new Date(e.until)>n))};
const locked=(b,k)=>!!(PREM()&&b&&b.prem&&!S.premium&&!owns(k||"book",b.id)&&!(typeof canPerm==="function"&&canPerm("books")));
/* Варақи пардохт барои чӣ: payFor(id,"book") — матни китоб, "audio" — аудио, "sub" — обуна, payFor(null,"service","рамз") — хизмат */
function payFor(id,kind,target){S.payId=id!=null?id:null;S.payFor={kind:kind||"sub",target:target!=null?String(target):id!=null?String(id):""};PAY.sel.plan="";PAY.err="";PAY.done=false;S.sheet="pay";render()}

/* муштаракии корбар аз сервер (profiles.premium_until, docs/sql-himoya.sql); хато (интернет нест) → қимати пештара мемонад */
async function loadPremium(c){try{if(!S.uid){S.pu=0;S.premium=false;S.ent=[];return}
 const{data,error}=await c.from("profiles").select("premium_until").eq("id",S.uid).maybeSingle();if(error)return;
 S.pu=data&&data.premium_until?+new Date(data.premium_until):0;S.premium=S.pu>Date.now();
 try{const r=await c.from("entitlements").select("kind,target,until,revoked_at").eq("user_id",S.uid);if(r&&!r.error&&Array.isArray(r.data))S.ent=r.data.filter(e=>!e.revoked_at)}catch(_){}
 save()}catch(_){}}

/* ===== Обуна: пардохт (docs/tolov.md, docs/sql-tolov.sql) =====
   Қоидаи тиллоӣ: Премиумро ТАНҲО сервер медиҳад (баъди хабари имзошудаи бонк). Барнома фақат мепурсад: «пардохт шуд?».
   Нарх аз сервер (pay_plans); барнома нарх намефиристад. Агар нақша/провайдери кушода нест — «Ба зудӣ» мемонад. */
const PAY={plans:null,provs:null,loading:false,t:0,sel:{plan:"",prov:""},busy:false,err:"",done:false,chk:false};
const somStr=d=>{const v=d/100;return(Number.isInteger(v)?String(v):v.toFixed(2).replace(".",","))+" сомонӣ"};
const PAY_TXT={auth:"Аввал ба ҳисоби худ ворид шавед",unavailable:"Ин роҳи пардохт ҳоло кушода нест",forbidden:"Ин роҳи пардохт ҳоло кушода нест",too_many:"Пардохтҳои кушода зиёданд. Чанд дақиқа интизор шавед",not_configured:"Пардохт ҳоло дастрас нест. Баъдтар кӯшиш кунед",provider_error:"Пардохт ҳоло дастрас нест. Баъдтар кӯшиш кунед",no_profile:"Аввал ба ҳисоби худ ворид шавед",owned:"Ин аллакай аз они шумост"};
// Play: пардохти беруна қоидаи Google-ро вайрон мекунад → барои корбарони оддӣ дар нусхаи Play пинҳон (админ метавонад санҷад)
const payCan=()=>!(NATIVE.isPlay()&&S.role!=="admin");
/* Кадом маҳсулот нишон дода мешавад: обуна ҳамеша (ғайр аз хизмат); китоб/аудио/хизмат — фақат ҳамонест, ки варақ барояш кушода шуд */
const payK=x=>x&&x.kind||"sub";
function payFit(x){const f=S.payFor||{kind:"sub",target:""},k=payK(x);
 if(k==="sub")return f.kind!=="service";
 return k===f.kind&&String(x.target)===f.target&&!(x.days==null&&owns(k,x.target))}
const payTerm=x=>payK(x)==="sub"?"":x.days?x.days+" рӯз":"абадӣ";
function payOpts(){if(!payCan()||!PAY.plans||!PAY.provs)return null;
 const adm=S.role==="admin",pl=PAY.plans.filter(x=>(adm||(x.active&&!x.staff_only))&&payFit(x)).sort((a,b)=>(payK(a)==="sub")-(payK(b)==="sub")),pv=PAY.provs.filter(x=>adm||(x.enabled&&!x.staff_only));
 if(!pl.length||!pv.length)return null;
 if(!pl.some(x=>x.code===PAY.sel.plan))PAY.sel.plan=(pl.find(x=>!x.staff_only)||pl[0]).code;
 if(!pv.some(x=>x.code===PAY.sel.prov))PAY.sel.prov=(pv.find(x=>!x.staff_only)||pv[0]).code;
 return{pl,pv}}
async function loadPayOptions(){if(PAY.loading||!S.uid||Date.now()-PAY.t<30000)return;PAY.loading=true;PAY.t=Date.now();
 try{const c=await sbLoad();if(!c)throw 0;
  const[a,b]=await Promise.all([c.from("pay_plans").select("*").order("sort"),c.from("pay_providers").select("code,title,enabled,staff_only").order("sort")]);
  if(a.error||b.error)throw 0;PAY.plans=a.data||[];PAY.provs=b.data||[]}
 catch(_){PAY.plans=null;PAY.provs=null}finally{PAY.loading=false}
 if(S.sheet==="pay")render()}
async function payErrCode(error,data){if(data&&data.error)return data.error;try{const j=error&&error.context&&await error.context.json();return j&&j.error||""}catch(_){return""}}
async function payGo(){if(PAY.busy||S.payPend)return;
 if(!S.uid){toast("Барои пардохт аввал ворид шавед");return}
 const o=payOpts();if(!o)return;PAY.busy=true;PAY.err="";PAY.done=false;render();
 try{const c=await sbLoad();if(!c)throw 0;
  const{data,error}=await c.functions.invoke("pay-create",{body:{plan:PAY.sel.plan,provider:PAY.sel.prov}});
  if(error||!data||!data.payment_id){const code=await payErrCode(error,data);PAY.err=PAY_TXT[code]||"Пардохт оғоз нашуд. Интернетро санҷед";return}
  const pl=o.pl.find(x=>x.code===PAY.sel.plan);
  S.payPend={id:data.payment_id,t:Date.now(),url:data.pay_url||"",test:!!data.test,kind:payK(pl)};save();
  if(data.test){const r=await c.functions.invoke("pay-test-confirm",{body:{payment_id:data.payment_id}});if(r.error){PAY.err="Тасдиқи санҷишӣ нашуд";S.payPend=null;save();return}}
  else if(data.pay_url)NATIVE.openUrl(data.pay_url);
 }catch(_){PAY.err="Пардохт оғоз нашуд. Интернетро санҷед"}
 finally{PAY.busy=false;render()}
 if(S.payPend)payCheck(false)}
/* Ҳолати пардохтро аз сервер мепурсем. Пул гирифта шуд ⇔ status='paid' (сервер аз бонк тасдиқ кардааст). */
async function payCheck(manual){const pd=S.payPend;if(!pd||PAY.chk)return;PAY.chk=true;
 try{const c=await sbLoad();if(!c)throw 0;
  const{data,error}=await c.from("payments").select("status").eq("id",pd.id).maybeSingle();if(error)throw 0;
  const st=data&&data.status;
  if(st==="paid"){await loadPremium(c);const k=pd.kind||"sub";S.payPend=null;PAY.done=true;PAY.doneKind=k;PAY.err="";save();toast(k==="sub"?"Обуна фаъол шуд":"Харид фаъол шуд");render()}
  else if(st==="failed"){S.payPend=null;PAY.err="Пардохт анҷом нашуд. Аз ҳисоби шумо пул гирифта нашуд";save();render()}
  else if(st==="expired"){S.payPend=null;PAY.err="Муҳлати пардохт гузашт. Агар пул гирифта шуда бошад, Премиум худкор фаъол мешавад";save();render()}
  else if(st==="refunded"){S.payPend=null;save();render()}
  else if(st==="review"){S.payPend=null;PAY.err="Пардохт қабул шуд, вале барои санҷиш монд. Бо мо тамос гиред: Телеграм @kitobkhona_official";save();render()}
  else if(!data&&Date.now()-pd.t>864e5){S.payPend=null;save();render()}
  else if(manual)toast("Пардохт ҳоло тасдиқ нашудааст")}
 catch(_){if(manual)toast("Интернет нест")}finally{PAY.chk=false}}
function payResume(){try{const m=/[?&]tolov=([0-9a-f-]{36})/i.exec(location.search);
  if(m){if(!S.payPend&&S.uid)S.payPend={id:m[1],t:Date.now(),url:"",test:false};history.replaceState(null,"",location.pathname+location.search.replace(/([?&])tolov=[0-9a-f-]{36}&?/i,"$1").replace(/[?&]$/,"")+location.hash)}}catch(_){}
 if(S.payPend&&S.uid)payCheck(false)}
setInterval(()=>{const pd=S.payPend;if(pd&&document.visibilityState==="visible"&&Date.now()-pd.t<15*60*1000)payCheck(false)},3000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&S.payPend)payCheck(false)});

/* ---- пайвасти тугмаҳо: premium (аз bind() даъват мешавад) ---- */
function bindPremium($$){
 bindPayAdm($$);
 if(S.sheet==="pay")loadPayOptions();
 $$("[data-paywall]",b=>b.onclick=()=>payFor(null,"sub"));
 $$("[data-payplan]",b=>b.onclick=()=>{PAY.sel.plan=b.dataset.payplan;render()});
 $$("[data-payprov]",b=>b.onclick=()=>{PAY.sel.prov=b.dataset.payprov;render()});
 $$("[data-paygo]",b=>b.onclick=payGo);
 $$("[data-paycheck]",b=>b.onclick=()=>payCheck(true));
 $$("[data-payopen]",b=>b.onclick=()=>{if(S.payPend&&S.payPend.url)NATIVE.openUrl(S.payPend.url)});
 $$("[data-paycancel]",b=>b.onclick=()=>{S.payPend=null;PAY.err="";save();render()});
 $$("[data-paydone]",b=>b.onclick=()=>{const id=S.payId,au=S.payFor&&S.payFor.kind==="audio";PAY.done=false;S.sheet=null;S.payId=null;render();if(id)au?openAudio(id):openBook(id)});
}

/* ---- варақи pay ---- */
SHEETS.pay=X=>{const b=S.payId?bk(S.payId):null,o=payOpts(),pd=S.payPend,buy=PAY.done&&PAY.doneKind&&PAY.doneKind!=="sub",svc=S.payFor&&S.payFor.kind==="service";
 const top=`${X}<span class="pay-cr">${CROWN}</span><h2>${buy?"Харид анҷом ёфт":PAY.done?"Обуна фаъол шуд":b?"Парчаи ройгон тамом шуд":svc?"Пардохт":"Китобхона Премиум"}</h2>`;
 let body;
 if(PAY.done){const u=S.pu?new Date(S.pu).toLocaleDateString():"";
  body=buy?`<p>Ташаккур! Харид барои шумо кушода шуд ва дар ҳамаи дастгоҳҳои шумо дастрас аст.</p><button class="pay-btn" data-paydone>Идома додан</button>`:`<p>Ташаккур! Ҳамаи китобҳои пулакӣ барои шумо кушода шуданд.</p>${u?`<div class="pay-price"><span>То</span> <b>${u}</b></div>`:""}<button class="pay-btn" data-paydone>Идома додан</button>`}
 else if(pd){
  body=`<p>Пардохтро дар иловаи бонк тасдиқ кунед. Баъди тасдиқ ин ҷо худкор нишон дода мешавад.</p>
  <div class="pay-wait"><i class="pay-spin"></i><span>Интизори тасдиқ…</span></div>
  ${pd.url?`<button class="pay-later full" data-payopen>Боз кушодани пардохт</button>`:""}
  <button class="pay-btn" data-paycheck>Санҷидан</button><button class="pay-later" data-paycancel>Бекор кардан</button>
  <p class="hint">Агар пул аллакай гирифта шуда бошад, Премиум худкор фаъол мешавад.</p>`}
 else if(!o){
  body=`<p>${b?`Барои идомаи «${escH(b.t)}» ба Премиум гузаред.`:"Ҳамаи китобҳо ва аудиокитобҳо бе маҳдудият."}</p>
  <ul>${["Ҳамаи китобҳои пулакӣ","Аудиокитобҳо пурра","Бе интернет хондан ва гӯш кардан","Тарифи оила ва мактаб"].map(x=>`<li>${P(IC_OK,2.4)}${x}</li>`).join("")}</ul>
  <div class="pay-price"><b>Ба зудӣ</b></div><p class="hint">Обуна ҳоло омода мешавад. Китобҳои ройгонро бемаҳдудият хонед.</p>
  <button class="pay-btn" data-subscribe disabled aria-disabled="true">Обуна ба зудӣ кушода мешавад</button><button class="pay-later" data-shclose>Баъдтар</button>`}
 else{const pl=o.pl.find(x=>x.code===PAY.sel.plan),adm=S.role==="admin",one=o.pl.some(x=>payK(x)!=="sub"),subs=o.pl.some(x=>payK(x)==="sub");
  body=`<p>${b?(one?"Ин китобро харед ё ба Премиум гузаред.":`Барои идомаи «${escH(b.t)}» ба Премиум гузаред.`):svc?"Хизматро интихоб кунед ва пардохт кунед.":"Ҳамаи китобҳо ва аудиокитобҳо бе маҳдудият."}</p>
  ${subs?`<ul>${["Ҳамаи китобҳои пулакӣ","Аудиокитобҳо пурра","Бе интернет хондан ва гӯш кардан"].map(x=>`<li>${P(IC_OK,2.4)}${x}</li>`).join("")}</ul>`:""}
  <p class="pay-cap">${one?"Интихоб кунед":"Муҳлат"}</p>
  <div class="pay-opts">${o.pl.map(x=>`<button class="pay-opt${x.code===PAY.sel.plan?" on":""}" data-payplan="${escH(x.code)}"><b>${escH(x.title)}${payTerm(x)?`<small class="pay-k">${payTerm(x)}</small>`:""}</b><span>${somStr(x.price)}</span>${adm&&(x.staff_only||!x.active)?`<i>танҳо админ</i>`:""}</button>`).join("")}</div>
  <p class="pay-cap">Роҳи пардохт</p>
  <div class="pay-opts">${o.pv.map(x=>`<button class="pay-opt${x.code===PAY.sel.prov?" on":""}" data-payprov="${escH(x.code)}"><b>${escH(x.title)}</b>${adm&&(x.staff_only||!x.enabled)?`<i>танҳо админ</i>`:""}</button>`).join("")}</div>
  <div class="pay-price"><span>Ҳамагӣ</span> <b>${pl?somStr(pl.price):""}</b></div>
  ${PAY.err?`<p class="pay-err" role="alert">${escH(PAY.err)}</p>`:""}
  <button class="pay-btn" data-paygo ${PAY.busy||!S.uid?"disabled":""}>${PAY.busy?"Интизор шавед…":S.uid?"Пардохт кардан":"Аввал ворид шавед"}</button><button class="pay-later" data-shclose>Баъдтар</button>`}
 if(!pd&&!PAY.done&&PAY.err&&!(o))body=`<p class="pay-err" role="alert">${escH(PAY.err)}</p>`+body;
 return `<div class="pay">${top}${body}</div>`};
