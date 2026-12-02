module.exports=async t=>{
 await t.open({view:'lib',role:'admin'});
 await t.page.evaluate(()=>{BOOKS.push({id:777,t:"Ёддоштҳо",a:"Айнӣ",c:"fiction",col:["#1f4f7a","#123352"]},{id:778,t:"Гулистон",a:"Саъдӣ",c:"fiction",col:["#0b7d57","#063"]});S.recent=[777,778];S.prog={777:40};render()});
 await t.page.evaluate(()=>{openDetail(778)});await t.page.waitForTimeout(300);
 await t.page.click('.bd-q [data-qtog]');await t.page.click('.bd-q [data-dtog]');
 const l=await t.page.evaluate(()=>S.lib);t.eq([l.q,l.d],[[778],[778]],'дар навбат + хондаистода');
 await t.page.evaluate(()=>{S.sheet=null;S.view='lib';render()});
 await t.page.click('[data-lib="col"]');await t.page.fill('#lbn','Дӯстдоштаҳо');await t.page.click('[data-lib-new]');
 t.eq(await t.page.evaluate(()=>S.lib.c.length),1,'маҷмӯа сохта шуд');
};

// «Манба ва нашр»: майдонҳои ҳуқуқ дар саҳифаи китоб
module.exports=(prev=>async t=>{
 await prev(t);
 const P=t.page;
 await t.open({view:'home'});
 await P.evaluate(()=>{BOOKS.push({id:910,t:'Бо иҷозатнома',a:'Муаллиф',c:'fiction',col:['#0b7d57','#063'],rs:'licensed',rh:'Нашриёти Намуна',src2:'Нусхаи чопӣ',ed:'Душанбе, 2020',tr:'Мутарҷими Намуна',ln:'Қарордоди №1'},{id:911,t:'Номаълум',a:'Муаллиф',c:'fiction',col:['#0b7d57','#063'],rs:'pending'},{id:912,t:'Бе маълумот',a:'Муаллиф',c:'fiction',col:['#0b7d57','#063']});openDetail(910)});
 await P.waitForTimeout(200);
 const a=await P.evaluate(()=>document.querySelector('.bd').innerText);
 t.ok(/Манба ва нашр/.test(a)&&/Бо иҷозатнома ё розигӣ/.test(a)&&/Нашриёти Намуна/.test(a)&&/Нусхаи чопӣ/.test(a)&&/Душанбе, 2020/.test(a)&&/Мутарҷими Намуна/.test(a)&&/Қарордоди №1/.test(a),'«Манба ва нашр»: ҳамаи майдонҳо намоён');
 await P.evaluate(()=>{openDetail(911)});await P.waitForTimeout(150);
 t.ok(/Ҳоло тасдиқ нашудааст/.test(await P.evaluate(()=>document.querySelector('.bd').innerText)),'pending: «Ҳоло тасдиқ нашудааст»');
 await P.evaluate(()=>{openDetail(912)});await P.waitForTimeout(150);
 t.ok(/Маълумот дар бораи манба ва нашр ҳоло илова нашудааст/.test(await P.evaluate(()=>document.querySelector('.bd').innerText)),'бе маълумот: ёддошт, ҳеҷ чиз тӯқилмайди');
 // байроқҳои рейтинг/фикр/АИ: пинҳон
 const hid=await P.evaluate(()=>{const x=document.querySelector('.bd').innerText;return!/Рейтинг|Мехонанд|Фикри шумо|Аз рӯи китоб савол/.test(x)});
 t.ok(hid,'рейтинг, шарҳ ва АИ-савол бе байроқ пинҳонанд');
 await P.evaluate(()=>{S.flags.feat={social:true,ai:true};render()});await P.waitForTimeout(150);
 t.ok(await P.evaluate(()=>/Рейтинг/.test(document.querySelector('.bd').innerText)&&/Аз рӯи китоб савол/.test(document.querySelector('.bd').innerText)),'байроқ фурӯзон: намоён мешаванд');
})(module.exports);

// муқова: агар суроға кушода нашавад, нақшаи худкор намоён мешавад (ҷои холӣ не)
module.exports=(prev=>async t=>{
 await prev(t);
 const P=t.page;
 await t.open({view:'home'});
 await P.evaluate(()=>{BOOKS.push({id:888,t:'Гулистон',a:'Саъдӣ',c:'classic',col:['#0b7d57','#063'],cover:'https://example.invalid/x.jpg'});S.view='home';S.search=true;S.chip='all';S.q='';render()});
 await P.waitForTimeout(1500);
 t.ok(await P.evaluate(()=>{const f=document.querySelector('[data-book="888"] .f-front');return !!f&&!f.querySelector('img')&&!!f.querySelector('.cv-t')}),'муқова кушода нашуд → нақшаи худкори китоб намоён мешавад');
})(module.exports);

// муқоваҳо: зери расм ранги китоб (сиёҳ не); як бор боргирӣ → дар хотираи дастгоҳ; бе интернет ҳам мемонад
module.exports=(prev=>async t=>{
 await prev(t);
 const P=t.page;
 await t.open({view:'home'});
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHz8m9QAAAABJRU5ErkJggg==';
 await P.evaluate(u=>{BOOKS.push({id:931,t:'Бо муқова',a:'М',c:'fiction',col:['#0b7d57','#063'],cover:u,cp:'abc/931 cover.png',db:true});render()},png);
 await P.waitForTimeout(300);
 t.ok(await P.evaluate(()=>{const f=document.querySelector('[data-book="931"] .f-front');return !!f&&!!f.querySelector('svg')&&!!f.querySelector('img[data-cp]')}),'муқова: зери расм муқоваи рангии китоб ҳаст');
 await P.evaluate(()=>cvStore());await P.waitForTimeout(600);
 t.ok(await P.evaluate(()=>!!CVU['abc/931 cover.png']),'муқова як бор боргирӣ шуд ва дар хотира ҳаст');
 t.ok(await P.evaluate(async()=>!!(await (await caches.open('kitob-covers')).match('https://kitob.local/cover/'+encodeURIComponent('abc/931 cover.png')))),'дар кэши доимӣ нигоҳ дошта шуд');
 // суроғаи имзошуда кӯҳна шуд (хато) — аз нусхаи дастгоҳ мегирад
 await P.evaluate(()=>{const b=bk(931);b.cover='https://x.invalid/old.png';render()});await P.waitForTimeout(400);
 t.ok(await P.evaluate(()=>{const im=document.querySelector('[data-book="931"] img[data-cp]');return !!im&&im.getAttribute('src').startsWith('blob:')}),'бе суроғаи кор: муқова аз нусхаи дастгоҳ меояд');
})(module.exports);

// огоҳӣ ҳангоми кушодани китоб: чипи хурд, 1,5 сония; ламси ҳар ҷо — нест; ламси чип — титрҳо
module.exports=(prev=>async t=>{
 await prev(t);
 const P=t.page,open7=()=>P.evaluate(()=>{S.nsn={};BOOKS.length=0;BOOKS.push({id:7,t:'Т',a:'А',c:'adab',col:['#111','#222'],db:true,pub:true,cover:'',cp:''});
  openBook0(7);const a=!!document.getElementById('bknotice');S.view='home';render();openBook0(7);return{a,seen:!!S.nsn[7]}});
 await t.open({view:'home'});
 const R=await open7();
 t.ok(R.a&&R.seen,'чипи огоҳӣ ҳангоми кушодани китоб пайдо мешавад (як бор)');
 const box=await P.evaluate(()=>{const r=document.getElementById('bknotice').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,innerWidth,innerHeight]});
 t.ok(Math.abs(box[0]-box[2]/2)<5&&box[1]>box[3]*.3&&box[1]<box[3]*.6,'чип дар миёнаи экран');
 await P.waitForTimeout(2100);
 t.ok(await P.evaluate(()=>!document.getElementById('bknotice')),'баъди 1,5 сония худ нест мешавад');
 await open7();await P.mouse.click(10,10);await P.waitForTimeout(450);
 t.ok(await P.evaluate(()=>!document.getElementById('bknotice')&&!document.getElementById('bkcred')),'ламси ҷои дигар чипро мепӯшад');
 await open7();await P.click('#bknotice');
 t.ok(await P.evaluate(()=>!document.getElementById('bknotice')&&!!document.getElementById('bkcred')&&/Телеграм/.test(document.getElementById('bkcred').innerText)),'ламси чип: титрҳо бо матни пурра');
 await P.mouse.click(200,300);await P.waitForTimeout(450);
 t.ok(await P.evaluate(()=>!document.getElementById('bkcred')),'ламси ҳар ҷо титрҳоро мепӯшад');
})(module.exports);
