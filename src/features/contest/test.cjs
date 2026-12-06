module.exports=async t=>{
 await t.open({view:'goal'});
 t.ok(await t.page.evaluate(()=>typeof CXF==='object'&&typeof cxOpen!=='undefined'),'озмун: сохтор ҳаст');
 t.ok(await t.page.evaluate(()=>document.getElementById('app').innerText.length>10),'саҳифаи озмун нақш шуд');
 await t.page.evaluate(()=>{S.role='admin';cxPick('ifm')});await t.page.waitForTimeout(300);
 t.eq(await t.page.evaluate(()=>S.view),'ifm','ИФМ: админ ба чарх ворид мешавад');
 t.eq(await t.page.evaluate(()=>document.querySelectorAll('.ifm-it').length),8,'ИФМ: 8 номинатсия');
 t.eq(await t.page.evaluate(()=>document.getElementById('ifmnm').textContent),'География','ИФМ: аввал География дар марказ');
 const ov=await t.page.evaluate(()=>{const r=[...document.querySelectorAll('.ifm-orb')].map(o=>o.getBoundingClientRect()).filter(b=>b.width>40&&b.right>0&&b.left<innerWidth);let bad=0;for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i],b=r[j],d=Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2);if(d<a.width/2+b.width/2-1)bad++}return bad});
 t.eq(ov,0,'ИФМ: доираҳо ба ҳам намечаспанд');
 const st=await t.page.$('#ifmst');const bb=await st.boundingBox();
 await t.page.mouse.move(bb.x+260,bb.y+bb.height/2);await t.page.mouse.down();for(let i=1;i<=8;i++){await t.page.mouse.move(bb.x+260-i*16,bb.y+bb.height/2);await t.page.waitForTimeout(16)}await t.page.mouse.up();
 await t.page.waitForTimeout(1500);
 const p=await t.page.evaluate(()=>IW.p);t.ok(p>4&&Math.abs(p-Math.round(p))<1e-6,'ИФМ: кашидан ва истодан дақиқ дар фан ('+p+')');
 await t.page.evaluate(()=>{IW.p=4;ifmPlace()});const cb=await (await t.page.$('.ifm-it[data-i="4"] .ifm-orb')).boundingBox();await t.page.mouse.click(cb.x+cb.width/2,cb.y+cb.height/2);await t.page.waitForTimeout(200);
 t.ok(await t.page.evaluate(()=>!!document.querySelector('.ifm-in')),'ИФМ: пахш — ворид ба фан');
 await t.page.evaluate(()=>{S.role='';S.view='goal';render();cxPick('ifm')});
 t.eq(await t.page.evaluate(()=>S.view),'goal','ИФМ: корбари оддӣ ҳоло ворид намешавад');
};
