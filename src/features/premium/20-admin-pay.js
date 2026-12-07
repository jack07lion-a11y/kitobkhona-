/* ---- Админ: пардохтҳо — хулоса, кушодан/пӯшидани нақша ва роҳ, рӯйхат, баргардонидан (docs/sql-tolov.sql) ----
   Пули баргардонидашуда: дар кабинети бонк дастӣ; ин ҷо Премиуми ҳамон пардохт бекор мешавад. */
const PAD={sum:null,plans:null,provs:null,list:null,err:false,busy:false,loaded:false,f:null,saving:false};
/* Маҳсулот: ҳар чизи фурӯхтанӣ (обуна, китоб, аудио, хизмат) — як сатр дар pay_plans. Нарх бо сомонӣ, дар сервер бо дирам. */
const PROD_K={sub:"Обуна",book:"Китоб (матн)",audio:"Аудиокитоб",service:"Хизмат"};
const PROD_ERR={bad_code:"Рамзи маҳсулот нодуруст",bad_title:"Номро нависед",bad_kind:"Навъ нодуруст",bad_price:"Нархро дуруст нависед",bad_days:"Муддатро дуруст нависед (барои обуна ҳатмӣ)",bad_target:"Китоб ё рамзи хизмат нодуруст",forbidden:"Иҷозат нест"};
const somToDir=v=>{const t=String(v||"").trim().replace(",",".");if(!/^\d+(\.\d{1,2})?$/.test(t))return 0;return Math.round(parseFloat(t)*100)};
const prodBooks=()=>BOOKS.filter(b=>b&&b.id>=1000).sort((a,b)=>String(a.t).localeCompare(String(b.t)));
function prodNew(){const b=prodBooks()[0];PAD.f={edit:false,code:"",kind:"book",target:b?String(b.id):"",title:"",price:"",days:"",active:false}}
function prodRead(){const f=PAD.f,v=id=>{const e=document.getElementById(id);return e?e.value:null};if(!f)return;
 const k=v("pf_kind");if(k!=null)f.kind=k;const bt=v("pf_book");if(bt!=null&&(f.kind==="book"||f.kind==="audio"))f.target=bt;const sv=v("pf_svc");if(sv!=null&&f.kind==="service")f.target=sv.trim().toLowerCase();
 const t=v("pf_title");if(t!=null)f.title=t;const pr=v("pf_price");if(pr!=null)f.price=pr;const d=v("pf_days");if(d!=null)f.days=d;
 const a=document.getElementById("pf_act");if(a)f.active=a.checked}
function prodForm(){const f=PAD.f;if(!f)return `<button class="pill" data-prodnew>+ Маҳсулоти нав</button>`;
 const bs=prodBooks(),isB=f.kind==="book"||f.kind==="audio";
 return `<div class="prod-f">
 <label>Навъ<select id="pf_kind" ${f.edit?"disabled":""}>${Object.keys(PROD_K).map(k=>`<option value="${k}"${k===f.kind?" selected":""}>${PROD_K[k]}</option>`).join("")}</select></label>
 ${isB?`<label>Китоб<select id="pf_book" ${f.edit?"disabled":""}>${bs.length?bs.map(b=>`<option value="${b.id}"${String(b.id)===f.target?" selected":""}>${escH(b.t)}${b.prem?"":" (ройгон)"}</option>`).join(""):`<option value="">Китоб нест</option>`}</select></label><small class="hint">Китоб бояд «Премиум» бошад, вагарна ройгон аст ва харид лозим намешавад.</small>`:""}
 ${f.kind==="service"?`<label>Рамзи хизмат (ҳарфҳои лотинӣ)<input id="pf_svc" value="${escH(f.target)}" placeholder="ozmun-ifm" ${f.edit?"disabled":""}></label>`:""}
 <label>Ном барои харидор<input id="pf_title" value="${escH(f.title)}" placeholder="${isB?"Масалан: Китоби пурра":"Масалан: Як моҳ"}"></label>
 <label>Нарх (сомонӣ)<input id="pf_price" inputmode="decimal" value="${escH(f.price)}" placeholder="15"></label>
 <label>Муддат (рӯз)${f.kind==="sub"?"":" — холӣ: абадӣ"}<input id="pf_days" inputmode="numeric" value="${escH(f.days)}" placeholder="${f.kind==="sub"?"30":"абадӣ"}"></label>
 <label class="chk"><input type="checkbox" id="pf_act" ${f.active?"checked":""}>Кушода (корбарон мебинанд)</label>
 <div class="prod-b"><button class="pay-btn" data-prodsave ${PAD.saving?"disabled":""}>${PAD.saving?"Интизор шавед…":"Сабт кардан"}</button><button class="pay-later" data-prodx>Бекор кардан</button></div></div>`}
async function prodSave(){prodRead();const f=PAD.f;if(!f||PAD.saving)return;
 const price=somToDir(f.price),days=String(f.days||"").trim()?parseInt(f.days,10):null;
 if(!price){toast(PROD_ERR.bad_price);return}if((days!==null&&!(days>0))||(f.kind==="sub"&&days===null)){toast(PROD_ERR.bad_days);return}
 const tgt=f.kind==="sub"?null:String(f.target||"");
 const code=f.code||(f.kind==="sub"?"sub-"+Date.now().toString(36):(f.kind==="book"?"kitob":f.kind==="audio"?"audio":"x")+"-"+String(tgt).replace(/[^a-z0-9_-]/g,"").slice(0,30));
 const bt=f.kind==="book"||f.kind==="audio"?bk(+tgt):null,title=String(f.title||"").trim()||(bt?`«${bt.t}» — ${f.kind==="book"?"китоб":"аудио"}`:"");
 PAD.saving=true;render();
 try{const c=await sbLoad();const{data,error}=await c.rpc("admin_product_save",{p_code:code,p_title:title,p_kind:f.kind,p_target:tgt,p_days:days,p_price:price,p_active:!!f.active});
  if(error)throw 0;if(data!=="ok"){toast(PROD_ERR[data]||"Нашуд");return}
  toast("Сабт шуд");PAD.f=null;PAY.plans=null;PAY.provs=null;PAY.t=0;loadPayAdm()}
 catch(_){toast("Нашуд. Иҷозат ё интернетро санҷед")}finally{PAD.saving=false;render()}}
const payAlert=()=>{const r=PAD.sum&&PAD.sum.find(x=>x.status==="review");return r&&r.n?"!":""};
async function loadPayAdm(){if(PAD.busy)return;PAD.busy=true;PAD.err=false;
 try{const c=await sbLoad();if(!c)throw 0;
  const[a,b,p,l]=await Promise.all([c.rpc("admin_pay_summary"),c.from("pay_plans").select("*").order("sort"),c.from("pay_providers").select("*").order("sort"),c.from("payments").select("id,user_id,plan_code,amount,provider,status,note,created_at,paid_at").order("created_at",{ascending:false}).limit(30)]);
  if(a.error||b.error||p.error||l.error)throw 0;
  PAD.sum=a.data||[];PAD.plans=b.data||[];PAD.provs=p.data||[];PAD.list=l.data||[]}
 catch(_){PAD.err=true}finally{PAD.busy=false}
 if(S.sheet==="admpay")render()}
const PAD_ST={created:"сохта шуд",pending:"интизор",paid:"пардохт шуд",failed:"нашуд",expired:"муҳлат гузашт",refunded:"баргардонида шуд",review:"санҷиш лозим"};
SHEETS.admpay=X=>{
 const err=PAD.err?`<p class="hint">Боргирӣ нашуд. Аввал docs/sql-tolov.sql-ро иҷро кунед ё интернетро санҷед.</p>`:!PAD.list?`<p class="hint">Боргирӣ…</p>`:"";
 const sum=PAD.sum?`<div class="adm-kpi">${PAD.sum.length?PAD.sum.map(x=>`<div><small>${PAD_ST[x.status]||x.status}</small><b>${x.n}</b><em>${somStr(+x.total)}</em></div>`).join(""):`<div><small>Пардохт нест</small><b>0</b><em></em></div>`}</div>`:"";
 const tg=(kind,x,on)=>`<div class="nrow"><div class="ntx"><b>${escH(x.title)}</b><small>${kind==="plan"?(PROD_K[x.kind||"sub"]||"")+" · "+somStr(x.price)+" · "+(x.days?x.days+" рӯз":"абадӣ"):"роҳи пардохт"}${x.staff_only?" · фақат админ":""}</small></div>${kind==="plan"&&!x.staff_only?`<button class="pill" data-prodedit="${escH(x.code)}">Таҳрир</button>`:""}${x.staff_only?"":`<button class="swt${on?" on":""}" data-paytog="${kind}:${escH(x.code)}" role="switch" aria-label="${escH(x.title)}"></button>`}</div>`;
 const sets=PAD.plans&&PAD.provs?`<p class="set-cap">Маҳсулот: обуна, китоб, аудио, хизмат (кушода = корбар мебинад)</p>${PAD.plans.map(x=>tg("plan",x,x.active)).join("")}${prodForm()}<p class="set-cap">Роҳҳои пардохт</p>${PAD.provs.map(x=>tg("provider",x,x.enabled)).join("")}`:"";
 const rows=PAD.list?(PAD.list.length?PAD.list.map(x=>`<div class="nrow"><div class="ntx"><b>${somStr(x.amount)} · ${escH(x.provider)}</b><small>${PAD_ST[x.status]||x.status} · ${new Date(x.created_at).toLocaleString()} · ${escH(String(x.user_id).slice(0,8))}${x.note?" · "+escH(x.note):""}</small></div>${x.status==="paid"?`<button class="pill" data-payrefund="${escH(x.id)}">Бекор кардан</button>`:""}</div>`).join(""):`<p class="hint">Пардохт ҳоло нест.</p>`):"";
 return `<div class="sh-head"><b class="sh-t">Пардохтҳо</b>${X}</div>${err}${sum}
 <p class="set-note">Пардохт танҳо баъди хабари бонк тасдиқ мешавад. «Санҷиш лозим» — маблағ мувофиқ нест ё корбар нест: дастӣ ҳал кунед. «Бекор кардан» Премиуми ҳамон пардохтро бармегардонад; пулро худи бонк медиҳад.</p>
 ${sets}<p class="set-cap">Пардохтҳои охирин</p>${rows}`};
function bindPayAdm($$){
 if(S.sheet!=="admpay"){PAD.loaded=false;PAD.f=null;return}
 $$("[data-prodnew]",b=>b.onclick=()=>{prodNew();render()});
 $$("[data-prodx]",b=>b.onclick=()=>{PAD.f=null;render()});
 $$("[data-prodsave]",b=>b.onclick=prodSave);
 $$("#pf_kind",e=>e.onchange=()=>{prodRead();const f=PAD.f;f.target=f.kind==="sub"?"":f.kind==="service"?"":String((prodBooks()[0]||{}).id||"");render()});
 $$("[data-prodedit]",b=>b.onclick=()=>{const x=(PAD.plans||[]).find(p=>p.code===b.dataset.prodedit);if(!x)return;
  PAD.f={edit:true,code:x.code,kind:x.kind||"sub",target:x.target==null?"":String(x.target),title:x.title,price:String(x.price/100).replace(".",","),days:x.days?String(x.days):"",active:!!x.active};render()});
 if(!PAD.loaded){PAD.loaded=true;loadPayAdm()}
 $$("[data-paytog]",b=>b.onclick=async()=>{const[k,code]=b.dataset.paytog.split(":"),on=!b.classList.contains("on");b.disabled=true;
  try{const c=await sbLoad();const{data,error}=await c.rpc("admin_pay_toggle",{p_kind:k,p_code:code,p_on:on});if(error||data!=="ok")throw 0;toast(on?"Кушода шуд":"Пӯшида шуд");PAY.plans=null;PAY.provs=null;PAY.t=0;loadPayAdm()}
  catch(_){b.disabled=false;toast("Нашуд. Иҷозат ё интернетро санҷед")}});
 $$("[data-payrefund]",b=>b.onclick=async()=>{if(!confirm("Премиуми ин пардохт бекор шавад? Пулро аз кабинети бонк алоҳида баргардонед."))return;b.disabled=true;
  try{const c=await sbLoad();const{data,error}=await c.rpc("admin_pay_refund",{p_id:b.dataset.payrefund,p_note:"аз Идоракунӣ"});if(error||(data!=="ok"&&data!=="already"))throw 0;toast("Премиум бекор шуд");loadPayAdm()}
  catch(_){b.disabled=false;toast("Нашуд")}})}
