/* ---- Админ: пардохтҳо — хулоса, кушодан/пӯшидани нақша ва роҳ, рӯйхат, баргардонидан (docs/sql-tolov.sql) ----
   Пули баргардонидашуда: дар кабинети бонк дастӣ; ин ҷо Премиуми ҳамон пардохт бекор мешавад. */
const PAD={sum:null,plans:null,provs:null,list:null,err:false,busy:false,loaded:false};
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
 const tg=(kind,x,on)=>`<div class="nrow"><div class="ntx"><b>${escH(x.title)}</b><small>${kind==="plan"?somStr(x.price)+" · "+x.days+" рӯз":"роҳи пардохт"}${x.staff_only?" · фақат админ":""}</small></div>${x.staff_only?"":`<button class="swt${on?" on":""}" data-paytog="${kind}:${escH(x.code)}" role="switch" aria-label="${escH(x.title)}"></button>`}</div>`;
 const sets=PAD.plans&&PAD.provs?`<p class="set-cap">Нақшаҳо (кушода = корбар мебинад)</p>${PAD.plans.map(x=>tg("plan",x,x.active)).join("")}<p class="set-cap">Роҳҳои пардохт</p>${PAD.provs.map(x=>tg("provider",x,x.enabled)).join("")}`:"";
 const rows=PAD.list?(PAD.list.length?PAD.list.map(x=>`<div class="nrow"><div class="ntx"><b>${somStr(x.amount)} · ${escH(x.provider)}</b><small>${PAD_ST[x.status]||x.status} · ${new Date(x.created_at).toLocaleString()} · ${escH(String(x.user_id).slice(0,8))}${x.note?" · "+escH(x.note):""}</small></div>${x.status==="paid"?`<button class="pill" data-payrefund="${escH(x.id)}">Бекор кардан</button>`:""}</div>`).join(""):`<p class="hint">Пардохт ҳоло нест.</p>`):"";
 return `<div class="sh-head"><b class="sh-t">Пардохтҳо</b>${X}</div>${err}${sum}
 <p class="set-note">Пардохт танҳо баъди хабари бонк тасдиқ мешавад. «Санҷиш лозим» — маблағ мувофиқ нест ё корбар нест: дастӣ ҳал кунед. «Бекор кардан» Премиуми ҳамон пардохтро бармегардонад; пулро худи бонк медиҳад.</p>
 <div class="nrow"><div class="ntx"><b>Намоиши корбар</b><small>Китобҳои пуллик барои шумо низ баста мешаванд (то баромадан аз барнома)</small></div><button class="swt${S.asUser?" on":""}" data-asuser role="switch" aria-label="Намоиши корбар"></button></div>
 ${sets}<p class="set-cap">Пардохтҳои охирин</p>${rows}`};
function bindPayAdm($$){
 if(S.sheet!=="admpay"){PAD.loaded=false;return}
 if(!PAD.loaded){PAD.loaded=true;loadPayAdm()}
 $$("[data-asuser]",b=>b.onclick=()=>{S.asUser=!S.asUser;toast(S.asUser?"Намоиши корбар фурӯзон":"Намоиши корбар хомӯш");render()});
 $$("[data-paytog]",b=>b.onclick=async()=>{const[k,code]=b.dataset.paytog.split(":"),on=!b.classList.contains("on");b.disabled=true;
  try{const c=await sbLoad();const{data,error}=await c.rpc("admin_pay_toggle",{p_kind:k,p_code:code,p_on:on});if(error||data!=="ok")throw 0;toast(on?"Кушода шуд":"Пӯшида шуд");PAY.plans=null;PAY.provs=null;PAY.t=0;loadPayAdm()}
  catch(_){b.disabled=false;toast("Нашуд. Иҷозат ё интернетро санҷед")}});
 $$("[data-payrefund]",b=>b.onclick=async()=>{if(!confirm("Премиуми ин пардохт бекор шавад? Пулро аз кабинети бонк алоҳида баргардонед."))return;b.disabled=true;
  try{const c=await sbLoad();const{data,error}=await c.rpc("admin_pay_refund",{p_id:b.dataset.payrefund,p_note:"аз Идоракунӣ"});if(error||(data!=="ok"&&data!=="already"))throw 0;toast("Премиум бекор шуд");loadPayAdm()}
  catch(_){b.disabled=false;toast("Нашуд")}})}
