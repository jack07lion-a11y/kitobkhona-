// Асос: барнома бе хато боз мешавад ва 6 саҳифаи поёнӣ кор мекунанд.
module.exports=async t=>{
 await t.open({view:'home'});
 for(const v of ['home','lib','goal','comm','me']){
  await t.page.evaluate(v=>{S.view=v;render()},v);
  t.ok(await t.page.evaluate(()=>document.getElementById('app').innerText.length>20),'саҳифа '+v+' пур аст');
 }
 t.ok(await t.page.evaluate(()=>typeof render==='function'&&typeof bind==='function'&&typeof sheetHTML==='function'),'функсияҳои асосӣ ҳастанд');

 // менюи поён: доираи марказӣ (китоб) дар «U»-и панел; ламс ба он доираҳои «Озмун»-ро мекушояд
 await t.open({view:'home'});
 t.ok(await t.page.evaluate(()=>{const f=document.querySelector('.tb-fab'),b=document.querySelector('.tb-bg');if(!f||!b)return false;const r=f.getBoundingClientRect(),q=document.querySelector('.tb').getBoundingClientRect();return r.top<q.top&&r.bottom>q.top&&Math.abs((r.left+r.width/2)-(q.left+q.width/2))<2}),'доираи китоб: аз боло берун мебарояд ва дар маркази панел меистад');
 const fb=await t.page.evaluate(()=>{const r=document.querySelector('.tb-fab').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}});
 await t.page.touchscreen.tap(fb.x,fb.y);await t.page.waitForTimeout(600);
 t.ok(await t.page.evaluate(()=>cxOpen&&document.querySelectorAll('#cx .cx-b').length>=5),'ламс ба доира: 5 доираи «Озмун» кушода шуд');
};
