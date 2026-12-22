function limits(k){ // [ad, harcanan, limit]
  const o=spentBy(...monthRange(k)), list=[];
  if(+S.budget.monthly_limit) list.push(["Toplam bütçe",totals(S.tx,...monthRange(k)).gider,+S.budget.monthly_limit]);
  S.cats.filter(c=>!c.archived&&+c.monthly_limit).forEach(c=>{const ids=[c.id,...S.cats.filter(x=>x.parent_id===c.id).map(x=>x.id)]; list.push([c.name,ids.reduce((a,i)=>a+(o[i]||0),0),+c.monthly_limit])});
  return list;
}
const limitRows = list => list.map(([n,v,l])=>{const p=Math.round(v/l*100), c=p>=100?"var(--gid)":p>=80?"#d99a1e":"var(--gel)";
  return `<div style="margin:8px 0"><b>${p>=100?"🚨":p>=80?"⚠️":"✅"} ${esc(n)}</b> <span class="mut">%${p}</span><div class="track"><i style="width:${Math.min(100,p)}%;background:${c}"></i></div><div class="mut">${tl(v)} / ${tl(l)} · ${v>l?tl(v-l)+" aşıldı":"Kalan "+tl(l-v)}</div></div>`}).join("");
function reminders(){
  const today=day(new Date()); let h=""; let seen; try{seen=localStorage.getItem("yardim")}catch{}
  if(!seen) h+=`<div class="card"><div class="row"><span>👋 Hoş geldin! Kısa kullanım rehberine göz atmak ister misin?</span><button data-go="yardim">Aç</button></div></div>`;
  if(!S.tx.some(t=>t.type==="gider"&&!t.voided_at&&day(t.occurred_at)===today))
    h+=`<div class="card"><div class="row"><span>🔔 Bugün henüz harcama girmedin.</span><button data-go="gider">Ekle</button></div></div>`;
  if(+today.slice(8)<=5) h+=`<div class="card"><div class="row"><span>📋 Geçen ayın raporu hazır.</span><button data-report="1">Gör</button></div></div>`;
  const warn=limits(today.slice(0,7)).filter(([,v,l])=>v>=l*.8);
  if(warn.length) h+=`<div class="card"><b>Bütçe limiti uyarısı</b>${limitRows(warn)}</div>`;
  return h;
}
function weekly(){
  const [from,to]=range("hafta"), back=d=>new Date(Date.parse(d)-7*864e5).toISOString().slice(0,10);
  const now=totals(S.tx,from,to).gider, prev=totals(S.tx,back(from),back(to)).gider, top=Object.entries(spentBy(from,to)).sort((a,b)=>b[1]-a[1])[0];
  return `<h2>Haftalık özet</h2><div class="card"><div class="big gid">${tl(now)}</div><div class="mut">Bu hafta harcanan · Geçen hafta ${tl(prev)}</div>
   <p>${prev?(now>prev?`📈 Geçen haftadan ${tl(now-prev)} fazla.`:`📉 Geçen haftadan ${tl(prev-now)} az.`):"Karşılaştırma için geçen haftadan kayıt yok."}${top?`<br>En çok: <b>${esc(catName(top[0]))}</b> (${tl(top[1])})`:""}</p></div>`;
}
let reportMonth="";
function monthReport(){
  const cur=day(new Date()).slice(0,7), k=reportMonth||cur, [y,m]=k.split("-").map(Number);
  const prevK=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7), a=totals(S.tx,...monthRange(k)), b=totals(S.tx,...monthRange(prevK));
  const label=x=>new Date(x+"-15").toLocaleDateString("tr-TR",{month:"long",year:"numeric",timeZone:"UTC"});
  const list=[...Array(12)].map((_,i)=>{const [cy,cm]=cur.split("-").map(Number), x=new Date(Date.UTC(cy,cm-1-i,1)).toISOString().slice(0,7); return [x,label(x)]});
  const top=Object.entries(spentBy(...monthRange(k))).sort((x,z)=>z[1]-x[1]).slice(0,3), net=a.gelir-a.gider, lim=limits(k), over=lim.filter(([,v,l])=>v>l).length;
  const notes=[];
  if(!a.gelir&&!a.gider) notes.push("Bu ay için henüz gelir veya gider kaydı yok.");
  else{
    notes.push(net>=0?`👏 Gelirin giderini ${tl(net)} aştı.`:`⚠️ Giderin gelirinden ${tl(-net)} fazla.`);
    if(a.gelir) notes.push(`🪙 Gelirinin %${Math.round(Math.max(0,a.birikim)/a.gelir*100)} kadarını birikime ayırdın.`);
    if(b.gider) notes.push(a.gider>b.gider?`📈 Harcaman önceki aya göre ${tl(a.gider-b.gider)} arttı.`:`📉 Harcaman önceki aya göre ${tl(b.gider-a.gider)} azaldı.`);
    if(lim.length) notes.push(over?`🚨 ${over} limit aşıldı.`:"✅ Limitlerin içinde kaldın.");
  }
  const goals=(S.goals||[]).map(g=>goalCard(g,false)).join("");
  return `<h2>${k===cur?"Aylık bütçe değerlendirmesi":"Ay sonu raporu"}</h2><div class="card"><select id="rm">${opts(list,k)}</select>
   <table><tr><th></th><th>${label(k)}</th><th>Önceki ay</th></tr>${[["Gelir","gelir"],["Gider","gider"],["Birikim","birikim"]].map(([n,f])=>`<tr><td>${n}</td><td class="${f==="gelir"?"gel":f==="gider"?"gid":"bir"}">${tl(a[f])}</td><td>${tl(b[f])}</td></tr>`).join("")}</table>
   ${notes.map(n=>`<p>${n}</p>`).join("")}${top.length?`<b>En çok harcanan 3 kalem</b>${top.map(([i,v])=>`<div class="row"><span>${esc(catName(i))}</span><span>${tl(v)}</span></div>`).join("")}`:""}
   ${lim.length?`<h2>Limitler</h2>${limitRows(lim)}`:""}</div>${goals?`<h2>Hedeflere kalan (bugün itibarıyla)</h2>${goals}`:""}`;
}

function heatmap(){
  const today=day(new Date()), [y,m]=today.split("-").map(Number), n=new Date(Date.UTC(y,m,0)).getUTCDate(), first=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
  const v=[...Array(n)].map((_,i)=>{const d=`${today.slice(0,7)}-${String(i+1).padStart(2,"0")}`; return totals(S.tx,d,d).gider}), max=Math.max(...v);
  const shade=x=>{ if(!x) return ""; const a=.18+.82*x/max; return `style="background:rgba(205,95,62,${a.toFixed(2)});color:${a>.55?"#fff":"var(--tx)"}"`};
  const cells=["Pzt","Sal","Çar","Per","Cum","Cmt","Paz"].map(d=>`<b>${d}</b>`).join("")+Array(first).fill("<span></span>").join("")+
    v.map((x,i)=>`<div class="hc${i+1===+today.slice(8)?" today":""}" ${shade(x)} data-h="${i+1}. gün: ${tl(x)}">${i+1}</div>`).join("");
  const top=v.indexOf(max);
  return `<h2>Harcama ısı haritası</h2><div class="card"><div class="heat">${cells}</div>
   <div class="hscale"><span class="mut">Az</span>${[.2,.45,.7,1].map(a=>`<i style="background:rgba(205,95,62,${a})"></i>`).join("")}<span class="mut">Çok</span></div>
   <div id="hdet" class="mut" style="text-align:center;margin-top:8px">${max?`En yoğun gün: ${top+1}. gün (${tl(max)}). Ayrıntı için güne dokun.`:"Bu ay henüz harcama yok."}</div></div>`;
}

// ---------- Yeni grafikler ----------
function weekdayChart(){
  const from=day(new Date(Date.now()-89*864e5)), names=["Pzt","Sal","Çar","Per","Cum","Cmt","Paz"], tot=Array(7).fill(0), cnt=Array(7).fill(0);
  for(let i=0;i<90;i++){const d=day(new Date(Date.now()-i*864e5)); cnt[(new Date(d).getUTCDay()+6)%7]++}
  S.tx.forEach(t=>{const d=day(t.occurred_at); if(t.type==="gider"&&!t.voided_at&&d>=from) tot[(new Date(d).getUTCDay()+6)%7]+= +t.amount_try});
  const avg=tot.map((v,i)=>v/cnt[i]), max=Math.max(...avg), top=avg.indexOf(max);
  if(!max) return "";
  return `<h2>Hafta günü harcaması</h2><div class="card"><div class="cols" style="height:140px">${avg.map((v,i)=>`<div class="col"><div class="pair"><i class="${i===top?"gid":"bir"}" style="width:70%;max-width:34px;height:${v/max*100}%" title="${tl(v)}"></i></div><div class="mut">${names[i]}</div></div>`).join("")}</div>
  <div class="mut" style="text-align:center;margin-top:8px">Son 90 günde en çok <b>${["pazartesi","salı","çarşamba","perşembe","cuma","cumartesi","pazar"][top]}</b> günleri harcıyorsun (günlük ortalama ${tl(max)}).</div></div>`;
}
function gaugeCard(){
  const m=totals(S.tx,...range("ay")), rate=m.gelir?Math.max(0,Math.min(100,Math.round(m.birikim/m.gelir*100))):0;
  const col=rate>=20?"var(--gel)":rate>=10?"#d99a1e":"var(--gid)";
  return `<div class="card"><b>Tasarruf oranı</b><svg class="gauge" viewBox="0 0 200 120"><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--line)" stroke-width="16" stroke-linecap="round"/>
  <path d="M20 100 A80 80 0 0 1 180 100" pathLength="100" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${rate} 100"/>
  <text x="100" y="92" text-anchor="middle" font-size="30" font-weight="700">%${rate}</text></svg>
  <div class="mut" style="text-align:center">${m.gelir?"Bu ay gelirinin %"+rate+" kadarını biriktirdin. "+(rate>=20?"Harika 🌟":rate>=10?"İyi gidiyor 👍":"Hedef: %20"):"Gelir girince hesaplanır."}</div></div>`;
}
function weeklyCard(){
  const [from,to]=range("hafta"), back=d=>new Date(Date.parse(d)-7*864e5).toISOString().slice(0,10);
  const now=totals(S.tx,from,to).gider, prev=totals(S.tx,back(from),back(to)).gider, top=Object.entries(spentBy(from,to)).sort((a,b)=>b[1]-a[1])[0];
  return `<div class="card"><b>Haftalık özet</b><div class="big gid">${tl(now)}</div><div class="mut">Geçen hafta ${tl(prev)}</div><p>${prev?(now>prev?`📈 ${tl(now-prev)} fazla`:`📉 ${tl(prev-now)} az`):"Karşılaştırma için kayıt yok."}${top?`<br>En çok: <b>${esc(catName(top[0]))}</b>`:""}</p></div>`;
}
function swipe(){ const tip=summary(); return `<div class="swipe">${weeklyCard()}${gaugeCard()}${tip}</div>`; }
function eta(g,cur){
  if(cur>=g.target) return "";
  if(!Number.isFinite(Date.parse(g.created_at))) return "";
  const days=Math.max(1,(Date.now()-Date.parse(g.created_at))/864e5), h=S.tx.filter(t=>!t.voided_at&&Date.parse(t.occurred_at)>=Date.parse(g.created_at));
  const gained = g.source==="elle" ? +g.saved : g.source==="toplam" ? totals(h).birikim : h.reduce((s,t)=>s+(t.asset_code===g.source?(t.type==="birikim_al"?1:-1)*t.quantity:0),0);
  if(days<7||gained<=0) return "🧭 Tahmin için birkaç hafta veri gerekir.";
  const end=new Date(Date.now()+(g.target-cur)/(gained/days)*864e5);
  return end.getFullYear()>new Date().getFullYear()+30?"🧭 Bu hızla çok uzun sürer.":`🧭 Bu hızla tahmini bitiş: <b>${end.toLocaleDateString("tr-TR",{month:"long",year:"numeric"})}</b>`;
}
function confetti(){ const c=["#e2704f","#f2a65a","#e8c547","#5fae72","#4f9da6","#a57bb5"];
  for(let i=0;i<70;i++){const e=document.createElement("i"); e.className="confetti"; e.style.cssText=`left:${Math.random()*100}vw;background:${c[i%6]};animation-delay:${Math.random()*.8}s;transform:rotate(${Math.random()*180}deg)`; document.body.append(e); setTimeout(()=>e.remove(),3800)} }
function milestones(){
  (S.goals||[]).forEach(g=>{
    const h=holdings(S.tx), cur=g.source==="elle"?+g.saved:g.source==="toplam"?Object.values(h).reduce((s,x)=>s+x.cost,0):(h[g.source]?.qty||0);
    const lvl=[100,75,50].find(x=>cur/g.target*100>=x)||0, k="mil_"+g.id; let old; try{old=localStorage.getItem(k)}catch{}
    if(old===null||old===undefined){try{localStorage.setItem(k,lvl)}catch{} return}
    if(lvl>+old){ try{localStorage.setItem(k,lvl)}catch{}
      const d=document.createElement("div"); d.id="party"; d.innerHTML=`<div class="card"><div class="e">${lvl===100?"🏆":"🎯"}</div><h2>${esc(g.name)}: %${lvl}</h2><p>${lvl===100?"Hedefine ulaştın! Tebrikler 🎉":"Hedefin "+(lvl===50?"yarısına":"dörtte üçüne")+" geldin. Aynen böyle devam!"}</p><button>Devam</button></div>`;
      document.body.append(d); d.querySelector("button").onclick=()=>d.remove(); confetti(); }
    else if(lvl<+old){try{localStorage.setItem(k,lvl)}catch{}} });
}

function cardList(){
  const list=S.acc.filter(a=>a.type==="kredi_karti"); if(!list.length) return `<div class="card mut">Henüz kart yok. Aşağıdan ekleyebilirsin.</div>`;
  return list.map(a=>{const c=S.cards.find(x=>x.id===a.id)||{};
    if(editingCard===a.id) return `<form class="card" id="ce"><label>Kart adı</label><input name="name" value="${esc(a.name)}" required>
      <label>Kart limiti (TL, boş bırakılabilir)</label><input name="limit" inputmode="decimal" value="${c.card_limit?String(+c.card_limit).replace(".",","):""}">
      <label>Son ödeme günü (1-31, boş bırakılabilir)</label><input name="due" type="number" min="1" max="31" value="${c.due_day||""}">
      <p><button>Kaydet</button></p><button type="button" class="alt" id="cecancel">Vazgeç</button></form>`;
    return `<div class="card"><div class="row" style="border:0;margin:0;padding:0"><div><b>💳 ${esc(a.name)}</b><div class="mut">${c.card_limit?"Limit "+tl(c.card_limit):"Limit girilmemiş"} · ${c.due_day?"Son ödeme: ayın "+c.due_day+". günü":"Ödeme günü girilmemiş"}<br>Borç: ${tl(Math.max(0,-a.balance))}</div></div>
      <div><button class="alt" data-cedit="${a.id}">Düzenle</button> <button class="alt" data-aholder="${a.id}">Kart sahibi</button> <button class="alt" data-cbank="${a.id}">Banka kartı yap</button> <button class="alt" data-cdel="${a.id}">Sil</button></div></div></div>`}).join("");
}
async function removeCard(id){
  const a=S.acc.find(x=>x.id===id), used=S.tx.some(t=>t.account_id===id||t.to_account_id===id)||(S.recurring||[]).some(x=>x.account_id===id), debt=Math.abs(a.balance)>0.005?(a.type==="kredi_karti"?`\n\nDikkat: kartta ${tl(-a.balance)} borç görünüyor.`:`\n\nDikkat: hesapta ${tl(a.balance)} bakiye görünüyor, kaldırırsan toplam bakiyenden düşer.`):"";
  if(!used){ if(!confirm(`${a.name} silinsin mi?`+debt)) return; must(await db.from("accounts").delete().eq("id",id)); }
  else{ if(!confirm(`${a.name} üzerinde kayıt var. Listelerden kaldırılır, geçmiş kayıtların korunur. Devam edilsin mi?`+debt)) return;
    const {error}=await db.from("accounts").update({archived:true}).eq("id",id); if(error) throw new Error("Bu işlem için 7_kart_duzenle.sql dosyasının çalıştırılması gerekiyor."); }
  editingCard=null; say("Kaldırıldı"); await load();
}


function accountsCard(){ const l=accSort(S.acc); if(!l.length) return "";
  return `<h2>Hesaplarım</h2><div class="card">${l.map(a=>{const cc=a.type==="kredi_karti", v=cc?Math.max(0,-a.balance):+a.balance;
    return `<div class="row arow" data-acc="${a.id}"><span>${accIcon(a)} ${esc(a.name)}</span><span><b class="${cc?(v>0?"gid":""):(+a.balance<0?"gid":"")}">${cc?"Borç ":""}${tl(v)}</b> <span class="mut">›</span></span></div>`}).join("")}</div>`; }
function accountList(){ const l=S.acc.filter(a=>a.type!=="kredi_karti");
  return l.map(a=>`<div class="card"><div class="row" style="border:0;margin:0;padding:0"><div><b>${a.type==="nakit"?"💵":"🏦"} ${esc(a.name)}</b><div class="mut">Bakiye: ${tl(a.balance)}</div></div><div><button class="alt" data-aren="${a.id}">Adı değiştir</button> ${a.type==="nakit"?"":`<button class="alt" data-aholder="${a.id}">Kart sahibi</button>`} <button class="alt" data-adel="${a.id}">Kaldır</button></div></div></div>`).join("")
  +`<form id="na" class="card"><label>Yeni hesap / banka kartı</label><input name="name" placeholder="Ör. Ziraat banka kartı" required><label>Türü</label><select name="type"><option value="banka">Banka hesabı / banka kartı</option><option value="nakit">Nakit</option></select><p><button class="alt">Hesap ekle</button></p></form>`; }
