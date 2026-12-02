/* Огоҳӣ ҳангоми кушодани китоб: чипи хурд дар миёнаи экран, 1,5 сония; ҳар ҷоро ламс кунед — нест мешавад;
   худи чипро ламс кунед — матни пурра чун дар охири филм (титрҳо) мегузарад, ламси ҳар ҷо мепӯшад. Барои ҳар китоб як бор (дар ин дастгоҳ). */
const BK_NOTICE="Дар китоб ҷо-ҷо хатои ҳарфӣ, ҷумла ё сохтор метавонад бошад: бубахшед. Корҳои техникӣ душвор аст ва вақт, қувват, маблағ ва китобҳои аслӣ мехоҳад. Агар хоҳед кумак кунед, ба мо дар Телеграм нависед (@kitobkhona_official) ва нусхаи аслии ин китобро ҳамчун PDF бо МАТНИ электронӣ (на расм) фиристед.";
let BKN_T=0,BKN_OFF=null;
const bknTr=s=>I18N&&I18N.tr?I18N.tr(s):s;
function bkCredits(){
 const o=document.createElement("div");o.id="bkcred";o.className="bkcred";o.setAttribute("role","dialog");
 const t=document.createElement("p");t.className="bkc-t";t.textContent=bknTr(BK_NOTICE);const w=document.createElement("div");w.className="bkc-w";w.appendChild(t);o.appendChild(w);
 const h=document.createElement("small");h.className="bkc-h";h.textContent=bknTr("Барои пӯшидан ҳар ҷоро ламс кунед");o.appendChild(h);
 const close=()=>{if(!o.isConnected)return;o.classList.add("out");setTimeout(()=>o.remove(),300)};
 o.onclick=close;t.addEventListener("animationend",close);
 document.body.appendChild(o)}
function bookNotice(id){
 S.nsn=S.nsn||{};if(S.nsn[id])return;S.nsn[id]=1;save();
 const old=document.getElementById("bknotice");if(old)old.remove();clearTimeout(BKN_T);if(BKN_OFF)BKN_OFF();
 const d=document.createElement("button");d.id="bknotice";d.type="button";d.className="bknotice";d.setAttribute("role","status");
 const i=document.createElement("span");i.className="bkn-i";i.textContent="i";
 const w=document.createElement("span"),b=document.createElement("b"),s=document.createElement("small");
 b.textContent=bknTr("Дар китоб хато шояд бошад");s.textContent=bknTr("Ламс кунед: бештар");w.append(b,s);d.append(i,w);
 const away=e=>{if(!d.contains(e.target))gone()};
 BKN_OFF=()=>{document.removeEventListener("pointerdown",away,true);clearTimeout(BKN_T);BKN_OFF=null};
 const gone=()=>{if(BKN_OFF)BKN_OFF();d.classList.add("out");setTimeout(()=>d.remove(),250)};
 d.onclick=()=>{if(BKN_OFF)BKN_OFF();d.remove();bkCredits()};
 document.body.appendChild(d);document.addEventListener("pointerdown",away,true);BKN_T=setTimeout(gone,1500)}
