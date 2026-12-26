function debtCard(){ const o=debtSum(); if(!S.debts) return "";
  const has=Object.keys(o.al).length||Object.keys(o.ve).length;
  return `<div class="card"><div class="row"><div><b>🤝 Borç defteri</b><div class="mut">${has?`Alacağım ${sumTxt(o.al)} · Borcum ${sumTxt(o.ve)}${o.late?` · <span class="gid">${o.late} vadesi geçmiş</span>`:""}`:"Kime ne verdin, kimden ne aldın; buradan takip et."}</div></div><button data-go="borc">Aç</button></div></div>`; }
function debtRow(d){ const k=dLeft(d), late=d.due_date&&d.due_date<day(new Date())&&k>1e-6, pct=Math.min(100,dPaid(d)/ +d.amount*100), al=d.direction==="verdim", mv=dMoves(d);
  const hist=`<details><summary class="mut">Hareketler (${mv.length+1})</summary><div class="mut">• ${dDate(d.created_at)} · ${al?"Verildi":"Alındı"} ${dFmt(d,d.amount)}${d.account_id?` · ${esc(accName(d.account_id))}`:d.asset_code?" · Birikimden":""}</div>${mv.map(m=>`<div class="mut">• ${dDate(m.occurred_at)} · ${al?"Tahsil edildi":"Ödendi"} ${dFmt(d,+m.amount)}${m.account_id?` · ${esc(accName(m.account_id))}`:""}</div>`).join("")}</details>`;
  return `<div class="card"><div class="row"><div><b>${esc(d.person)}</b>${d.note?`<div class="mut">${esc(d.note)}</div>`:""}<div class="mut">Toplam ${dFmt(d,d.amount)} · ${al?"tahsil edilen":"ödenen"} ${dFmt(d,dPaid(d))}${d.due_date?` · vade ${dDate(d.due_date)}`:""}${late?` <b class="gid">(geçti)</b>`:""}</div></div><div class="${al?"gel":"gid"}" style="text-align:right"><b>${k>1e-6?dFmt(d,k):"✔ Kapandı"}</b></div></div>
  <div class="track"><i style="width:${pct}%;background:var(${al?"--gel":"--gid"})"></i></div>
  ${k>1e-6?`<form data-dpay="${d.id}" style="margin-top:8px"><div class="row"><input name="v" inputmode="decimal" placeholder="${al?"Tahsil edilen":"Ödenen"} miktar" required><button>${al?"Tahsil ettim":"Ödedim"}</button></div>${d.asset_code?"":`<label>${al?"Hangi hesaba girdi?":"Hangi hesaptan çıktı?"}</label><select name="acc">${accOpts(false)}</select>`}</form><p><button class="alt" data-dall="${d.id}">Kalanın tamamı ${al?"tahsil edildi":"ödendi"}</button> <button class="alt" data-ddel="${d.id}">Sil</button></p>`:`<p><button class="alt" data-ddel="${d.id}">Sil</button></p>`}${hist}</div>`; }
async function addMove(d,n,accId){
  n=dRound(d,n); const left=dLeft(d); if(!(n>0)) throw new Error("Geçerli bir miktar yazın.");
  if(n>left+1e-9) throw new Error("Kalandan fazla yazamazsın. Kalan: "+dFmt(d,left));
  let cost=0;
  if(d.asset_code){ cost=+d.cost_try*n/+d.amount;
    if(d.direction==="aldim"){ const h=holdings(S.tx)[d.asset_code]; if(!h||h.qty+1e-9<n) throw new Error("Birikiminde bu kadar yok. Önce Birikim sayfasından ekle ya da miktarı azalt."); } }
  else if(!accId) throw new Error("Bir hesap seçin.");
  must(await db.from("debt_moves").insert({budget_id:S.budget.id,debt_id:d.id,amount:n,account_id:d.asset_code?null:accId,cost_try:Math.round(cost*100)/100}));
}
function recurringBox(){
  if(!S.recurring) return `<h2>Tekrarlayan giderler</h2><div class="card mut">Açmak için 3_gunluk.sql dosyasını çalıştırın.</div>`;
  return `<h2>Tekrarlayan giderler</h2>${S.recurring.length?`<div class="card">${S.recurring.map(x=>`<div class="row"><div>${esc(x.name)}<div class="mut">Sıradaki ${x.next_date.split("-").reverse().join(".")} · ${tl(x.amount_try)}</div></div><button class="alt" data-rdel="${x.id}">Sil</button></div>`).join("")}</div>`:""}
  <details><summary>Tekrarlayan gider ekle</summary><form id="rf" class="card"><label>Ad</label><input name="name" placeholder="Ör. Kira, İnternet" required>
  <label>Kategori</label><select name="category_id">${opts(S.cats.filter(c=>c.kind==="gider"&&!c.archived).map(c=>[c.id,fullCat(c)]))}</select>
  <label>Tutar (TL)</label><input name="amount" inputmode="decimal" required><label>Hesap</label><select name="account_id">${accOpts()}</select>
  <label>İlk ödeme tarihi (her ay tekrarlar)</label><input name="next_date" type="date" required><p><button>Ekle</button></p></form></details>`;
}
function bindRecurring(){
  if($("#rf")) form("#rf", async v=>{const a=parseNum(v.amount); if(!(a>0)) throw new Error("Tutar sıfırdan büyük olmalı.");
    must(await db.from("recurring").insert({budget_id:S.budget.id,name:v.name,category_id:v.category_id,account_id:v.account_id,amount_try:a,next_date:v.next_date,day_of_month:+v.next_date.slice(8)})); await load()});
  document.querySelectorAll("[data-rdel]").forEach(b=>b.onclick=()=>{if(confirm("Tekrarlayan gider silinsin mi? Geçmiş kayıtlar kalır.")) run(async()=>{must(await db.from("recurring").delete().eq("id",b.dataset.rdel)); await load()})});
}

function billReport(){
  const [y,m]=day(new Date()).split("-").map(Number), names=["Elektrik","Su","Doğalgaz","İnternet","Telefon faturası","Aidat"];
  const key=(yy,i)=>new Date(Date.UTC(yy,m-1-i,1)).toISOString().slice(0,7);
  const sum=(n,k)=>S.tx.filter(t=>t.type==="gider"&&!t.voided_at&&catName(t.category_id)===n&&day(t.occurred_at).startsWith(k)).reduce((a,t)=>a+ +t.amount_try,0);
  const boxes=names.map(n=>{const rows=[...Array(12)].map((_,i)=>({k:key(y,i),now:sum(n,key(y,i)),old:sum(n,key(y-1,i))})).filter(x=>x.now||x.old);
    return rows.length?`<details class="card"><summary><b>${n}</b></summary><table><tr><th>Ay</th><th>Tutar</th><th>Geçen yıl aynı ay</th></tr>${rows.map(x=>`<tr><td>${x.k.split("-").reverse().join(".")}</td><td>${tl(x.now)}</td><td>${x.old?tl(x.old):"—"}</td></tr>`).join("")}</table></details>`:""}).join("");
  return `<h2>Fatura karşılaştırması</h2>${boxes||'<div class="card mut">Henüz fatura kaydı yok.</div>'}`;
}
function assetReport(){
  const h=holdings(S.tx), keys=Object.keys(h); if(!keys.length) return "";
  return `<h2>Altın, döviz ve yatırım geçmişi</h2>${keys.map(k=>{const x=h[k], price=S.prices.find(p=>p.asset_code===k)?.price_try;
    const buys=S.tx.filter(t=>t.asset_code===k&&t.type==="birikim_al"&&!t.voided_at);
    return `<details class="card"><summary><b>${ASSET[k][0]}</b> · ${nq(x.qty)} ${ASSET[k][1]}</summary><div class="mut">Eldekinin maliyeti: ${tl(x.cost)}${price?` · Güncel değer: ${tl(price*x.qty)} · Kâr/zarar: ${tl(price*x.qty-x.cost)}`:""}${x.realized?` · Satışlardan: ${tl(x.realized)}`:""}</div>
    <table><tr><th>Alış tarihi</th><th>Miktar</th><th>Ödenen</th></tr>${buys.map(t=>`<tr><td>${day(t.occurred_at).split("-").reverse().join(".")}</td><td>${nq(t.quantity)}</td><td>${tl(t.amount_try)}</td></tr>`).join("")}</table></details>`}).join("")}`;
}

const ICONS={"Kira":"🏠","Elektrik":"⚡","Su":"💧","Doğalgaz":"🔥","İnternet":"🌐","Telefon faturası":"📱","Aidat":"🏢","Temizlik":"🧽","Ev ihtiyaçları":"🛋️","Market":"🛒","Pazar alışverişi":"🥬","Dışarıda yemek":"🍽️","Kahve":"☕","Restoran":"🍝","Eğlence":"🎬","Tatil":"🏖️","Akaryakıt":"⛽","Araç bakım":"🔧","Otopark":"🅿️","Toplu taşıma":"🚌","Giyim":"👗","Kozmetik":"💄","Sağlık":"🩺","Eğitim":"📚","Çocuk giderleri":"🧸","Kişisel bakım":"💆","Spor":"🏃","Abonelikler":"📺","Maaş":"💼","Kira geliri":"🏘️"};
const icon = t => t.asset_code?"🪙":ICONS[catName(t.category_id)]||{gelir:"💰",gider:"🧾",transfer:"🔁"}[t.type]||"•";
const sec = h => h ? `<section>${h}</section>` : "";
function daily(){
  const today=day(new Date()), n=+today.slice(8), v=[...Array(n)].map((_,i)=>totals(S.tx,today.slice(0,8)+String(i+1).padStart(2,"0"),today.slice(0,8)+String(i+1).padStart(2,"0")).gider), max=Math.max(1,...v), sum=v.reduce((a,b)=>a+b,0);
  return `<h2>Günlük harcama</h2><div class="card"><div class="days">${v.map((x,i)=>`<i class="${x?"":"zero"}" style="height:${x/max*100}%" title="${i+1}: ${tl(x)}"></i>`).join("")}</div><div class="row mut" style="border:0"><span>1</span><span>${n}</span></div><div class="mut">Günlük ortalama <b>${tl(sum/n)}</b> · En yüksek gün <b>${tl(Math.max(0,...v))}</b></div></div>`;
}
function compare(){
  const a=totals(S.tx,...range("ay")), b=totals(S.tx,...range("gecenay")), max=Math.max(1,a.gelir,a.gider,a.birikim,b.gelir,b.gider,b.birikim);
  return `<h2>Geçen aya göre</h2><div class="card">${[["💰 Gelir","gelir","gel"],["🧾 Gider","gider","gid"],["🪙 Birikim","birikim","bir"]].map(([l,k,c])=>`<div class="cmp"><b>${l}</b>${[["Bu ay",a[k]],["Geçen ay",b[k]]].map(([n,x],i)=>`<div class="mut">${n}: ${tl(x)}</div><div class="bar ${c}" style="width:${Math.min(100,Math.max(0,x)/max*100)}%;opacity:${i?.4:1}"></div>`).join("")}</div>`).join("")}</div>`;
}
function nextDue(d){
  const [y,m,t]=day(new Date()).split("-").map(Number);
  const at=mm=>Date.UTC(y,mm,Math.min(d,new Date(Date.UTC(y,mm+1,0)).getUTCDate()));
  let x=at(m-1); if(x<Date.UTC(y,m-1,t)) x=at(m);
  return {date:new Date(x).toLocaleDateString("tr-TR",{timeZone:"UTC",day:"numeric",month:"long"}), left:Math.round((x-Date.UTC(y,m-1,t))/864e5)};
}
const BANKS={ziraat:["#c8102e","#7a0a1c"],garanti:["#1f9d55","#0b5a31"],kuveyt:["#0f6b5c","#093f37"],other:["#3b4a63","#1c2638"]};
const bankKey=a=>{const n=(a.name||"").toLocaleLowerCase("tr"); return a.color&&BANKS[a.color]?a.color: n.includes("ziraat")?"ziraat": n.includes("garanti")?"garanti": n.includes("kuveyt")?"kuveyt":"other"};
const holderOf=a=>(a.holder||`${S.profile?.first_name||""} ${S.profile?.last_name||""}`).trim().toLocaleUpperCase("tr");
function plastic(a,kind,body){ const c=BANKS[bankKey(a)];
  return `<div class="plastic" data-acc="${a.id}" style="background:linear-gradient(135deg,${c[0]},${c[1]})"><div class="pt"><b>${esc(a.name)}</b><span>${kind}</span></div><div class="chip"></div>${body}<div class="ph">${esc(holderOf(a))}</div></div>`; }
function cards(){
  const list=accSort(S.acc).filter(a=>!isCash(a)); if(!list.length) return "";
  const ym=day(new Date()).slice(0,7);
  const slides=list.map(a=>{
    if(a.type!=="kredi_karti"){ const mo=accEvents(a.id).filter(e=>day(e.d).slice(0,7)===ym), gin=mo.filter(e=>e.eff>0).reduce((s,e)=>s+e.eff,0), gout=mo.filter(e=>e.eff<0).reduce((s,e)=>s-e.eff,0);
      return plastic(a,"BANKA KARTI",`<div class="pb"><small>Bakiye</small><strong>${tl(a.balance)}</strong></div><div class="pm">Bu ay giren ${tl(gin)} · çıkan ${tl(gout)}</div>`); }
    const info=S.cards?.find(c=>c.id===a.id)||{}, debt=Math.max(0,-a.balance), due=info.due_day&&nextDue(info.due_day), pct=info.card_limit?Math.min(100,Math.round(debt/info.card_limit*100)):null;
    return plastic(a,"KREDİ KARTI",`<div class="pb"><small>Güncel borç</small><strong>${tl(debt)}</strong></div>
    ${pct!=null?`<div class="ptrack"><i style="width:${pct}%"></i></div><div class="pm">Limit %${pct} dolu · Kalan ${tl(info.card_limit-debt)}</div>`:`<div class="pm">Limit için Profil sayfasına bak</div>`}
    ${due?`<div class="pm">Son ödeme ${due.date} · ${due.left===0?"bugün":due.left+" gün"}${debt&&due.left<=5?" ⚠️":""}</div>`:""}`)}).join("");
  return sec(`<h2>Hesaplar ve kartlar</h2><div class="swipe">${slides}</div>${list.length>1?`<div class="mut" style="text-align:center">← Diğerleri için kaydır →</div>`:""}`);
}
function searchBind(){
  const box=$("#q"); if(!box) return;
  box.oninput=()=>{const q=box.value.trim().toLocaleLowerCase("tr");
    $("#found").innerHTML = q ? txList(S.tx.filter(t=>[catName(t.category_id),ASSET[t.asset_code]?.[0],TYPES[t.type],t.description,String(+t.amount_try)].join(" ").toLocaleLowerCase("tr").includes(q)).slice(0,100)) : ""; bindRows(); };
}
function bindRows(){
  document.querySelectorAll("[data-void]").forEach(b=>b.onclick=()=>{ if(confirm("İşlem iptal edilsin mi? Kayıt geçmişte kalır.")) run(async()=>{must(await db.rpc("void_transaction",{tx:b.dataset.void})); await load()}) });
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{editing=S.tx.find(t=>t.id===b.dataset.edit); page="duzenle"; render(); scrollTo(0,0)});
  document.querySelectorAll("[data-doc]").forEach(b=>b.onclick=()=>{const w=window.open(); run(async()=>{const u=await signed(b.dataset.doc); if(w) w.location=u; else location.href=u})});
}
function recoveryScreen(){
  $("#nav").hidden=true; $("#tools").hidden=true; $("#fab").hidden=true;
  $("#app").innerHTML=`<h1>Yeni şifre belirle</h1><form id="f" class="card"><label>Yeni şifre (en az 8 karakter)</label><input name="password" type="password" minlength="8" required><label>Yeni şifre (tekrar)</label><input name="password2" type="password" minlength="8" required><p><button>Kaydet</button></p></form>`;
  form("#f", async v=>{if(v.password!==v.password2) return say("İki şifre aynı değil."); must(await db.auth.updateUser({password:v.password})); recovering=false; try{history.replaceState(null,"",location.pathname)}catch{}; say("Şifren değişti"); await load()});
}

const CHEERS=["Tebrikler! Geleceğini güvenceye almaya bir adım daha yaklaştın.","Harika! Bugünkü bu adım, yarının rahatlığı.","Aferin sana! Kendine yatırım yaptın.","Süper! Hedeflerin artık biraz daha yakın.","Bravo! Küçük adımlar büyük birikimlere dönüşür."];
const QUOTES=[["Damlaya damlaya göl olur.","Atasözü"],["Ak akçe kara gün içindir.","Atasözü"],["Sakla samanı, gelir zamanı.","Atasözü"],["İşten artmaz, dişten artar.","Atasözü"],
 ["Küçük masraflara dikkat et; ufacık bir sızıntı koca bir gemiyi batırır.","Benjamin Franklin"],["Tutumluluk büyük bir gelirdir.","Cicero"],
 ["Yoksul, az şeye sahip olan değil, daha fazlasını arzulayandır.","Seneca"],["Tutumluluk olmadan kimse zengin olamaz; onunla ise çok az kişi yoksul kalır.","Samuel Johnson"]];
function celebrate(code, qty){
  const pick=a=>a[Math.floor(Math.random()*a.length)], [q,who]=pick(QUOTES), d=document.createElement("div"); d.id="party";
  d.innerHTML=`<div class="card"><div class="e">🎉</div><h2>${nq(qty)} ${ASSET[code][1]} ${ASSET[code][0]} birikimine eklendi</h2><p>${pick(CHEERS)}</p><p class="bir"><i>“${q}”</i><br><span class="mut">${who}</span></p><button>Devam</button></div>`;
  document.body.append(d); d.querySelector("button").onclick=()=>d.remove();
}

// ---------- Hatırlatma, özet, limit ----------
const monthRange = k => [k+"-01", k+"-31"];
function spentBy(from,to){ const o={}; S.tx.forEach(t=>{const d=day(t.occurred_at); if(t.type==="gider"&&!t.voided_at&&d>=from&&d<=to) o[t.category_id]=(o[t.category_id]||0)+ +t.amount_try}); return o; }
