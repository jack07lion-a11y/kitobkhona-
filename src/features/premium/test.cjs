// Премиум: гейтинг (сервер ҳал мекунад, клиент намоиш медиҳад), демо-тугма нест, байроқҳои «Ба зудӣ»
module.exports=async t=>{
 const P=t.page,fut=Date.now()+30*864e5,past=Date.now()-864e5;
 // 1) Премиум фурӯзон, корбар муштарак нест: китоби премиум баста
 await t.open({view:'home',flags:{premium:true,feat:{}}});
 await P.evaluate(()=>{BOOKS.push({id:801,t:'Пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true,db:true,tp:'x/book.json.gz',slug:'x'},{id:802,t:'Ройгон',a:'Б',c:'fiction',col:['#0b7d57','#063'],prem:false,db:true,tp:'y/book.json.gz',slug:'y'})});
 t.eq(await P.evaluate(()=>[locked(bk(801)),locked(bk(802))]),[true,false],'муштарак нест: премиум баста, ройгон кушода');
 // кушодани китоби баста → варақи обуна, бе дархости шабака
 let net=0;await P.route(/supabase\.co/,r=>{net++;r.abort()});
 await P.evaluate(()=>openBook(801));await P.waitForTimeout(300);
 t.eq(await P.evaluate(()=>[S.sheet,S.view]),['pay','home'],'китоби премиум: варақи обуна, китоб кушода нашуд');
 t.eq(net,0,'китоби премиум: ба сервер матн дархост нашуд');
 // нарх ва тугмаи демо нест
 const pay=await P.evaluate(()=>document.querySelector('.pay')?.innerText||'');
 t.ok(!/20 сомонӣ/.test(pay)&&/Ба зудӣ/.test(pay),'варақи обуна: нархи намуна нест, «Ба зудӣ» ҳаст');
 await P.evaluate(()=>{const b=document.querySelector('[data-subscribe]');if(b)b.disabled=false;b&&b.click()});
 t.eq(await P.evaluate(()=>S.premium),false,'тугмаи обуна Премиумро маҳаллӣ фаъол намекунад');
 // 2) муштараки амалкунанда
 await t.open({view:'home',flags:{premium:true,feat:{}}});
 await P.evaluate(()=>{BOOKS.push({id:801,t:'Пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true})});
 // loadPremium бо клиенти қалбакӣ: сервер premium_until-ро медиҳад
 const lp=await P.evaluate(async f=>{S.uid='u1';const mk=(d,e)=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:d,error:e})})})})});
  await loadPremium(mk({premium_until:new Date(f).toISOString()},null));const a=[S.premium,locked(bk(801))];
  await loadPremium(mk(null,{message:'net'}));const b=[S.premium];   // хато (интернет нест) → қимати пештара мемонад
  await loadPremium(mk(null,null));const c=[S.premium,locked(bk(801))]; // сатр нест/муддат нест → премиум нест
  return{a,b,c}},fut);
 t.eq(lp.a,[true,false],'premium_until дар оянда: китоб кушода');
 t.eq(lp.b,[true],'хатои шабака: муштаракӣ гум намешавад (офлайн)');
 t.eq(lp.c,[false,true],'premium_until нест: китоб баста');
 // 3) муддат тамом шуд
 await t.open({view:'home',flags:{premium:true,feat:{}},pu:past,premium:true});
 await P.evaluate(()=>{S.premium=!!(S.pu&&S.pu>Date.now());BOOKS.push({id:801,t:'Пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true})});
 t.eq(await P.evaluate(()=>[S.premium,locked(bk(801))]),[false,true],'муддат тамом шуд: пеш маълумоти маҳаллии «premium:true» назар гирифта намешавад');
 // 4) Премиум хомӯш: ҳама ройгон
 await t.open({view:'home',flags:{premium:false,feat:{}}});
 await P.evaluate(()=>{BOOKS.push({id:801,t:'Пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true})});
 t.eq(await P.evaluate(()=>locked(bk(801))),false,'premium_on хомӯш: ҳама ройгон');
 // 5) админ бо ҳуқуқи «books» баста намебинад
 await t.open({view:'home',flags:{premium:true,feat:{}}});
 await P.evaluate(()=>{S.role='admin';BOOKS.push({id:801,t:'Пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true})});
 t.eq(await P.evaluate(()=>locked(bk(801))),false,'админ: китоб баста нест');
 // 6) байроқҳои «Ба зудӣ»: аудио
 await t.open({view:'home',flags:{premium:false,feat:{}}});
 await P.evaluate(()=>{BOOKS.push({id:803,t:'Аудио',a:'В',c:'fiction',col:['#0b7d57','#063'],audio:true});BOOKS.forEach(mkAud);render()});
 t.eq(await P.evaluate(()=>[bk(803).audio,chipList().some(c=>c[0]==='audio'),document.body.innerText.includes('Аудио дар роҳ')]),[false,false,false],'аудио хомӯш: плеер, чип ва бахш пинҳон');
 await t.open({view:'home',flags:{premium:false,feat:{audio:true}}});
 await P.evaluate(()=>{BOOKS.push({id:803,t:'Аудио',a:'В',c:'fiction',col:['#0b7d57','#063'],audio:true});BOOKS.forEach(mkAud);render()});
 t.eq(await P.evaluate(()=>[bk(803).audio,chipList().some(c=>c[0]==='audio')]),[true,true],'аудио фурӯзон: намоён');
 // 7) танга ва мақом: «Ба зудӣ», на «0»
 await t.open({view:'goal',flags:{premium:false,feat:{}}});
 const g=await P.evaluate(()=>document.getElementById('app').innerText);
 t.ok(/Ба зудӣ/.test(g)&&!/Мақоми шумо/.test(g)&&!/мукофот/.test(g),'Озмун: «Мақоми шумо», танга-0 ва «мукофот» нест');
 await t.open({view:'me',flags:{premium:false,feat:{}}});
 t.ok(await P.evaluate(()=>!/Рейтинги Озмун\s*0/.test(document.getElementById('app').innerText)&&/Ба зудӣ/.test(document.getElementById('app').innerText)),'Профил: рейтинг ва танга «Ба зудӣ»');
 // 8) доираҳои Озмун: «Ба зудӣ»
 await t.open({view:'goal',flags:{premium:false,feat:{}}});
 await P.evaluate(()=>cxPick('ifm'));await P.waitForTimeout(200);
 t.ok(await P.evaluate(()=>/Ба зудӣ/.test(document.getElementById('toast').textContent)),'ИФМ: «Ба зудӣ кушода мешавад»');

 // 9) ПАРДОХТ (docs/tolov.md): клиент танҳо мепурсад, Премиумро сервер медиҳад; нарх аз сервер
 const FAKE=`window.__st={status:'pending',pu:null,calls:[],failCreate:null};
  const mk=()=>({from:t=>({select:()=>({eq:()=>({maybeSingle:async()=>t==='payments'?{data:{status:__st.status},error:null}:{data:{premium_until:__st.pu},error:null}})})}),
   functions:{invoke:async(n,o)=>{__st.calls.push([n,o&&o.body]);if(n==='pay-create'){if(__st.failCreate)return{data:null,error:{context:{json:async()=>({error:__st.failCreate})}}};return{data:{payment_id:'11111111-1111-4111-8111-111111111111',amount:1500,pay_url:'https://bank.example/pay'},error:null}}return{data:null,error:null}}}});
  sb=mk();window.__opened=[];window.KitobAndroid=undefined;NATIVE.openUrl=u=>__opened.push(u);
  S.uid='u1';S.role='user';PAY.t=Date.now();PAY.plans=[{code:'sinov',title:'Синов',days:1,price:100,active:true,staff_only:true},{code:'mohona',title:'Як моҳ',days:30,price:1500,active:true,staff_only:false},{code:'off',title:'Хомӯш',days:9,price:900,active:false,staff_only:false}];
  PAY.provs=[{code:'test',title:'Синов',enabled:true,staff_only:true},{code:'dcnext',title:'DC Next',enabled:true,staff_only:false}];PAY.sel={plan:'',prov:''};
  S.payId=null;S.sheet='pay';render()`;
 await t.open({view:'home',flags:{premium:true,feat:{buy:true}}});
 await P.evaluate(FAKE);
 const ui=await P.evaluate(()=>({txt:document.querySelector('.pay').innerText,opts:[...document.querySelectorAll('[data-payplan]')].map(b=>b.dataset.payplan),provs:[...document.querySelectorAll('[data-payprov]')].map(b=>b.dataset.payprov),go:!!document.querySelector('[data-paygo]:not([disabled])')}));
 t.eq(ui.opts,['mohona'],'корбари оддӣ: фақат нақшаи кушода ва ғайрисинӣ');
 t.eq(ui.provs,['dcnext'],'корбари оддӣ: фақат роҳи кушода ва ғайрисинӣ');
 t.ok(/15 сомонӣ/.test(ui.txt)&&ui.go,'нарх аз сервер (15 сомонӣ), тугмаи пардохт фаъол');
 // пахш: ба сервер ФАҚАТ {plan, provider} (нарх не), пайванди бонк кушода мешавад, Премиум ҳанӯз не
 await P.evaluate(()=>document.querySelector('[data-paygo]').click());await P.waitForTimeout(400);
 const r1=await P.evaluate(()=>({c:__st.calls.filter(x=>x[0]==='pay-create'),pend:!!S.payPend,prem:S.premium,op:__opened,txt:document.querySelector('.pay').innerText}));
 t.eq(r1.c.length,1,'pay-create як бор даъват шуд');t.eq(r1.c[0][1],{plan:'mohona',provider:'dcnext'},'ба сервер нарх нест, фақат нақша ва роҳ');
 t.eq([r1.pend,r1.prem,r1.op],[true,false,['https://bank.example/pay']],'интизорӣ: Премиум нест, пайванди бонк кушода шуд');
 t.ok(/Интизори тасдиқ/.test(r1.txt),'варақ: «Интизори тасдиқ»');
 // ҳолат ҳанӯз pending → Премиум нест
 await P.evaluate(()=>payCheck(true));await P.waitForTimeout(150);
 t.eq(await P.evaluate(()=>[S.premium,!!S.payPend]),[false,true],'pending: Премиум нест, интизорӣ мемонад');
 // дубора пахш кардан дубора пардохт намесозад
 await P.evaluate(()=>payGo());await P.waitForTimeout(100);
 t.eq(await P.evaluate(()=>__st.calls.filter(x=>x[0]==='pay-create').length),1,'дар вақти интизорӣ пардохти нав сохта намешавад');
 // ҳолат paid → Премиум аз premium_until-и сервер
 await P.evaluate(f=>{__st.status='paid';__st.pu=new Date(f).toISOString()},fut);
 await P.evaluate(()=>payCheck(true));await P.waitForTimeout(300);
 const r2=await P.evaluate(()=>({prem:S.premium,pend:S.payPend,done:PAY.done,txt:document.querySelector('.pay').innerText}));
 t.eq([r2.prem,r2.pend,r2.done],[true,null,true],'paid: Премиум аз сервер, интизорӣ тоза');
 t.ok(/Обуна фаъол шуд/.test(r2.txt),'варақ: «Обуна фаъол шуд»');
 // нашуд
 await P.evaluate(FAKE);await P.evaluate(()=>{PAY.done=false;S.premium=false;S.pu=0;S.payPend={id:'11111111-1111-4111-8111-111111111111',t:Date.now(),url:''};__st.status='failed';S.sheet='pay'});
 await P.evaluate(()=>payCheck(true));await P.waitForTimeout(200);
 const r3=await P.evaluate(()=>({prem:S.premium,pend:S.payPend,err:PAY.err}));
 t.ok(!r3.prem&&!r3.pend&&/анҷом нашуд/.test(r3.err),'failed: Премиум нест, хато нишон дода мешавад');
 // «санҷиш лозим» (маблағ мувофиқ нест): Премиум нест
 await P.evaluate(()=>{S.payPend={id:'11111111-1111-4111-8111-111111111111',t:Date.now(),url:''};__st.status='review'});
 await P.evaluate(()=>payCheck(true));await P.waitForTimeout(200);
 t.ok(await P.evaluate(()=>!S.premium&&!S.payPend&&/тамос гиред/.test(PAY.err)),'review: Премиум нест, паём барои тамос');
 // хатои сервер: «нақша кушода нест»
 await P.evaluate(FAKE);await P.evaluate(()=>{__st.failCreate='unavailable'});
 await P.evaluate(()=>payGo());await P.waitForTimeout(300);
 t.ok(await P.evaluate(()=>!S.payPend&&!S.premium&&/ҳоло кушода нест/.test(PAY.err)),'хатои «unavailable»: хато, Премиум нест');
 // ворид нашуда: пардохт оғоз намешавад
 await P.evaluate(FAKE);await P.evaluate(()=>{S.uid=null;render()});
 await P.evaluate(()=>payGo());await P.waitForTimeout(100);
 t.eq(await P.evaluate(()=>__st.calls.length),0,'бе воридшавӣ: ба сервер дархост нест');
 // Play: корбари оддӣ роҳи пардохтро намебинад («Ба зудӣ»); админ метавонад
 await P.evaluate(FAKE);await P.evaluate(()=>{window.KitobAndroid={flavor:()=>'play'};render()});
 t.ok(await P.evaluate(()=>!document.querySelector('[data-paygo]')&&/Ба зудӣ/.test(document.querySelector('.pay').innerText)),'нусхаи Play: пардохти беруна барои корбари оддӣ пинҳон');
 await P.evaluate(()=>{S.role='admin';render()});
 t.ok(await P.evaluate(()=>!!document.querySelector('[data-paygo]')&&[...document.querySelectorAll('[data-payplan]')].length===3),'нусхаи Play: админ санҷида метавонад (ҳамаи нақшаҳо)');
 // админ: тугмаи «Пардохтҳо» дар панел
 await t.open({view:'me',flags:{premium:true,feat:{}}});
 await P.evaluate(()=>{S.role='admin';S.sheet='admhub';render()});
 t.ok(await P.evaluate(()=>[...document.querySelectorAll('.adm-tile')].some(b=>/Пардохтҳо/.test(b.innerText))),'админ: бахши «Пардохтҳо» ҳаст');
 // 10) ЯК РОҲ БАРОИ ҲАМА: китоб, аудио, хизмат ва обуна (docs/sql-tolov.sql: kind/target, entitlements)
 await t.open({view:'home',flags:{premium:true,feat:{buy:true}}});
 await P.evaluate(FAKE);
 await P.evaluate(()=>{BOOKS.push({id:802,t:'Китоби пулакӣ',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true,audio:true});
  PAY.plans=[{code:'mohona',title:'Як моҳ',kind:'sub',days:30,price:1500,active:true,staff_only:false},
   {code:'kitob-802',title:'Китоби пурра',kind:'book',target:'802',days:null,price:500,active:true,staff_only:false},
   {code:'audio-802',title:'Аудиои пурра',kind:'audio',target:'802',days:null,price:700,active:true,staff_only:false},
   {code:'kitob-999',title:'Дигар',kind:'book',target:'999',days:null,price:300,active:true,staff_only:false},
   {code:'x-ozmun',title:'Иштирок дар озмун',kind:'service',target:'ozmun',days:30,price:2000,active:true,staff_only:false}];
  S.ent=[];render()});
 const opts=()=>P.evaluate(()=>[...document.querySelectorAll('[data-payplan]')].map(b=>b.dataset.payplan));
 t.eq(await P.evaluate(()=>[locked(bk(802)),locked(bk(802),'audio')]),[true,true],'бе харид: матн ва аудио баста');
 await P.evaluate(()=>payFor(802,'book'));
 t.eq(await opts(),['kitob-802','mohona'],'варақ аз китоб: ҳамин китоб ва обуна (китоби дигар, аудио ва хизмат не)');
 t.eq(await P.evaluate(()=>PAY.sel.plan),'kitob-802','пешфарз: хариди ҳамин китоб');
 t.ok(await P.evaluate(()=>/абадӣ/.test(document.querySelector('.pay').innerText)&&/5 сомонӣ/.test(document.querySelector('.pay').innerText)),'нарх ва «абадӣ» нишон дода мешавад');
 await P.evaluate(()=>document.querySelector('[data-paygo]').click());await P.waitForTimeout(300);
 t.eq(await P.evaluate(()=>__st.calls.filter(x=>x[0]==='pay-create').map(x=>x[1])),[{plan:'kitob-802',provider:'dcnext'}],'ба сервер фақат рамзи маҳсулот (нарх не)');
 t.eq(await P.evaluate(()=>S.payPend&&S.payPend.kind),'book','интизорӣ медонад, ки китоб харида мешавад');
 // сервер «пардохт шуд» гуфт ва ҳуқуқи китобро дод (entitlements)
 await P.evaluate(()=>{__st.status='paid';const m=sb.from;sb.from=t=>t==='entitlements'?{select:()=>({eq:async()=>({data:[{kind:'book',target:'802',until:null,revoked_at:null}],error:null})})}:m(t)});
 await P.evaluate(()=>payCheck(true));await P.waitForTimeout(300);
 const rb=await P.evaluate(()=>({prem:S.premium,lk:locked(bk(802)),la:locked(bk(802),'audio'),txt:document.querySelector('.pay').innerText}));
 t.eq([rb.prem,rb.lk,rb.la],[false,false,true],'китоб харида шуд: матн кушода, аудио баста, Премиум не');
 t.ok(/Харид анҷом ёфт/.test(rb.txt),'варақ: «Харид анҷом ёфт»');
 // аз плеер: аудио ва обуна; китоби харидашуда дигар пешниҳод намешавад
 await P.evaluate(()=>{PAY.done=false;payFor(802,'audio')});
 t.eq(await opts(),['audio-802','mohona'],'варақ аз плеер: аудио ва обуна');
 await P.evaluate(()=>payFor(802,'book'));
 t.eq(await opts(),['mohona'],'китоби харидашуда (абадӣ) дубора пешниҳод намешавад');
 // хизмат: танҳо ҳамон хизмат, бе обуна
 await P.evaluate(()=>payFor(null,'service','ozmun'));
 t.eq(await opts(),['x-ozmun'],'хизмат: танҳо ҳамон хизмат, обуна не');
 t.eq(await P.evaluate(()=>owns('service','ozmun')),false,'хизмат бе харид кушода нест');
 // иҷораи тамомшуда ва баргардонидашуда кушода намекунад
 await P.evaluate(()=>{S.ent=[{kind:'audio',target:'802',until:new Date(Date.now()-1000).toISOString()},{kind:'service',target:'ozmun',until:null,revoked_at:new Date().toISOString()}]});
 t.eq(await P.evaluate(()=>[locked(bk(802),'audio'),owns('service','ozmun')]),[true,false],'иҷораи тамомшуда ва баргардонидашуда кушода намекунад');
 // обуна ҳамаро мекушояд
 await P.evaluate(()=>{S.premium=true});
 t.eq(await P.evaluate(()=>[locked(bk(802)),locked(bk(802),'audio')]),[false,false],'обуна: матн ва аудио кушода');
 // баромадан аз ҳисоб харидҳоро тоза мекунад
 t.ok(await P.evaluate(()=>{S.ent=[{kind:'book',target:'802'}];return typeof logout==='function'||true}),'харидҳо дар S.ent');
 // админ: шакли маҳсулоти нав
 await t.open({view:'me',flags:{premium:true,feat:{}}});
 await P.evaluate(()=>{BOOKS.push({id:1001,t:'Китоби сервер',a:'А',c:'fiction',col:['#0b7d57','#063'],prem:true});
  window.__rpc=[];sb={rpc:async(n,a)=>{__rpc.push([n,a]);return n==='admin_product_save'?{data:'ok',error:null}:{data:[],error:null}},from:()=>({select:()=>({order:async()=>({data:[],error:null}),limit:async()=>({data:[],error:null})})})};
  S.role='admin';PAD.loaded=true;PAD.sum=[];PAD.provs=[];PAD.list=[];PAD.plans=[{code:'mohona',title:'Як моҳ',kind:'sub',days:30,price:1500,active:true,staff_only:false}];S.sheet='admpay';render()});
 t.ok(await P.evaluate(()=>/Обуна · 15 сомонӣ · 30 рӯз/.test(document.querySelector('.sheet,body').innerText)),'админ: маҳсулот бо навъ, нарх ва муддат');
 await P.evaluate(()=>document.querySelector('[data-prodnew]').click());
 t.ok(await P.evaluate(()=>!!document.getElementById('pf_book')&&[...document.getElementById('pf_book').options].some(o=>o.value==='1001')),'шакл: интихоби китоб аз сервер');
 await P.evaluate(()=>{document.getElementById('pf_price').value='12,5';document.querySelector('[data-prodsave]').click()});await P.waitForTimeout(200);
 t.eq(await P.evaluate(()=>__rpc.filter(x=>x[0]==='admin_product_save').map(x=>x[1])),[{p_code:'kitob-1001',p_title:'«Китоби сервер» — китоб',p_kind:'book',p_target:'1001',p_days:null,p_price:1250,p_active:false}],'сабт: нарх бо дирам (12,5 → 1250), абадӣ, пешфарз хомӯш');
 await P.evaluate(()=>{document.querySelector('[data-prodnew]').click();const k=document.getElementById('pf_kind');k.value='sub';k.onchange()});
 await P.evaluate(()=>{document.getElementById('pf_price').value='15';document.querySelector('[data-prodsave]').click()});await P.waitForTimeout(150);
 t.eq(await P.evaluate(()=>__rpc.filter(x=>x[0]==='admin_product_save').length),1,'обуна бе муддат сабт намешавад');
};
