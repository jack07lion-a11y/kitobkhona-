// «Боргирии китоб»: анимация (ҳолатҳо), хатогӣ, нест шудани рӯйпӯш; кӯҳи render() онро намекушад
module.exports=async t=>{
 const P=t.page;
 await t.open({view:'home'});
 await P.emulateMedia({reducedMotion:'reduce'});          // бе фосилаи ҷорӣ: қадамҳо зуд мегузаранд
 const st=()=>P.evaluate(()=>{const e=document.querySelector('.dlfx');return e?e.dataset.st:null});
 await P.evaluate(()=>{window.__fx=dlfx.start({id:5,t:'Гулистон',a:'Саъдӣ',col:['#0b7d57','#063']})});
 await P.waitForTimeout(150);
 t.eq(await P.evaluate(()=>document.querySelectorAll('.dlfx').length),1,'рӯйпӯш пайдо шуд');
 t.eq(await st(),'ring','бо «кам кардани ҳаракат» — фавран ҳалқа');
 await P.evaluate(()=>__fx.set(50));await P.waitForTimeout(900);
 const mid=await P.evaluate(()=>+document.querySelector('.dx-pc').textContent.replace('%',''));
 t.ok(mid>=20&&mid<=50,'фоиз нарм мерасад ба 50, ҳоло '+mid);
 await P.evaluate(()=>{render()});                           // render() рӯйпӯшро намекушад
 t.eq(await P.evaluate(()=>document.querySelectorAll('.dlfx').length),1,'render() рӯйпӯшро намекушад');
 await P.evaluate(()=>__fx.end(true));
 await P.waitForFunction(()=>document.querySelector('.dlfx')?.dataset.st==='saved',null,{timeout:9000});
 t.ok(/захира/.test(await P.evaluate(()=>document.querySelector('.dx-sv').textContent)),'«Дар дастгоҳ захира шуд»');
 await P.waitForFunction(()=>!document.querySelector('.dlfx'),null,{timeout:6000});
 t.ok(true,'рӯйпӯш худ нест шуд');
 // хатогӣ
 await P.evaluate(()=>{window.__fx=dlfx.start({id:6,t:'Х',col:['#333','#111']});__fx.end(false)});
 await P.waitForFunction(()=>document.querySelector('.dlfx')?.dataset.st==='err',null,{timeout:4000});
 t.ok(/нашуд/.test(await P.evaluate(()=>document.querySelector('.dx-er').textContent)),'хатогӣ: «Боргирӣ нашуд»');
 await P.waitForFunction(()=>!document.querySelector('.dlfx'),null,{timeout:6000});
 // сохтани дуюм якумро иваз мекунад
 await P.evaluate(()=>{dlfx.start({id:7,t:'А',col:['#333','#111']});dlfx.start({id:8,t:'Б',col:['#333','#111']})});
 t.eq(await P.evaluate(()=>document.querySelectorAll('.dlfx').length),1,'ҳамеша як рӯйпӯш');
 // пайванд: китоби воқеӣ тавассути fetchBook(b,true)
 await P.evaluate(()=>{window.loadText=async(b,onP)=>{onP(30);await new Promise(r=>setTimeout(r,60));onP(80);return true}});
 await P.evaluate(()=>{const b={id:9,t:'Тест',col:['#222','#111']};window.__r=fetchBook(b,true)});
 t.eq(await P.evaluate(()=>window.__r.then(x=>x)),true,'fetchBook(…,true) бо рӯйпӯш кор мекунад');
 await P.evaluate(()=>{const o=document.querySelector('.dlfx');if(o)o.remove()});
};
