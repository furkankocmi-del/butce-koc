Object.assign(PAGES,{
 borc(){
  if(!S.debts) return {html:`<h1>Borç defteri</h1><div class="card">Açmak için Supabase'de sırayla <b>8_borc_defteri.sql</b> ve <b>9_borc_hesap.sql</b> dosyalarını çalıştırın, sonra sayfayı yenileyin.</div><button class="alt" data-go="ana">← Ana Sayfa</button>`,bind(){}};
  const o=debtSum(), open=S.debts.filter(d=>dLeft(d)>1e-6), done=S.debts.filter(d=>dLeft(d)<=1e-6);
  const list=(dir)=>open.filter(d=>d.direction===dir).sort((a,b)=>(a.due_date||"9").localeCompare(b.due_date||"9")).map(debtRow).join("")||'<div class="card mut">Kayıt yok.</div>';
  return {html:`<h1>Borç defteri</h1><div class="grid" style="grid-template-columns:1fr 1fr"><div class="card gel"><div class="mut">Alacağım</div><div class="big">${sumTxt(o.al)}</div></div><div class="card gid"><div class="mut">Borcum</div><div class="big">${sumTxt(o.ve)}</div></div></div>
  <p class="mut">TL borçları hesap bakiyeni, altın/döviz borçları Birikim miktarını değiştirir. Gelir/gider raporlarında harcama sayılmaz.</p>
  <details class="add"><summary>＋ Yeni kayıt</summary><form id="df" class="card"><label>Kişi</label><input name="person" placeholder="Ör. Ayşe, Komşu Ali" required>
  <label>Ne durumda?</label><select name="direction"><option value="verdim">Ben borç verdim (alacağım var)</option><option value="aldim">Ben borç aldım (borcum var)</option></select>
  <label>Ne borç?</label><select name="unit"><option value="TL">Türk Lirası (₺)</option>${DEBT_ASSETS.map(([g,m])=>`<optgroup label="${g}">${Object.entries(m).map(([k,v])=>`<option value="${k}">${v[0]} (${v[1]})</option>`).join("")}</optgroup>`).join("")}</select>
  <label>Miktar</label><input name="amount" inputmode="decimal" required><div id="dacc"><label id="dacclbl">Hangi hesaptan çıktı?</label><select name="account_id">${accOpts(false)}</select></div><div id="dinfo" class="mut"></div>
  <label>Vade tarihi (istersen)</label><input name="due" type="date"><label>Not (istersen)</label><input name="note" placeholder="Ör. Tatil için"><p><button>Kaydet</button></p></form></details>
  <h2>Alacaklarım</h2>${list("verdim")}<h2>Borçlarım</h2>${list("aldim")}
  ${done.length?`<details><summary>Kapananlar (${done.length})</summary>${done.map(debtRow).join("")}</details>`:""}<p><button class="alt" data-go="ana">← Ana Sayfa</button></p>`,
  bind(){
   const f=$("#df"), sync=()=>{const tlb=f.unit.value==="TL", al=f.direction.value==="verdim"; $("#dacc").style.display=tlb?"":"none"; $("#dacclbl").textContent=al?"Hangi hesaptan çıktı?":"Hangi hesaba girdi?";
     const h=holdings(S.tx)[f.unit.value]; $("#dinfo").textContent=tlb?"":al?`Birikiminden düşer. Eldeki: ${nq(h?.qty||0)} ${ASSET[f.unit.value][1]}`:"Birikimine eklenir."};
   f.unit.onchange=f.direction.onchange=sync; sync();
   form("#df", async v=>{const code=v.unit==="TL"?null:v.unit; let a=parseNum(v.amount); if(!(a>0)) throw new Error("Miktarı rakamla yazın."); a=code?Math.round(a*1e6)/1e6:Math.round(a*100)/100;
     let cost=0, acc=null;
     if(code){ const h=holdings(S.tx)[code];
       if(v.direction==="verdim"){ if(!h||h.qty+1e-9<a) throw new Error(`Birikiminde ${nq(h?.qty||0)} ${ASSET[code][1]} var, ${nq(a)} veremezsin. Önce Birikim sayfasından ekle.`); cost=h.cost*a/h.qty; }
       else { const p=S.prices.find(z=>z.asset_code===code)?.price_try; cost=p?p*a:0; } }
     else { acc=v.account_id; if(!acc) throw new Error("Bir hesap seçin."); }
     must(await db.from("debts").insert({budget_id:S.budget.id,person:v.person.trim(),direction:v.direction,amount:a,asset_code:code,account_id:acc,cost_try:Math.round(cost*100)/100,due_date:v.due||null,note:v.note||null})); say("Kaydedildi"); await load()});
   document.querySelectorAll("[data-dpay]").forEach(fm=>fm.onsubmit=e=>{e.preventDefault(); const b=fm.querySelector("button"); b.disabled=true; run(async()=>{const d=S.debts.find(x=>x.id===fm.dataset.dpay); await addMove(d,parseNum(fm.v.value),fm.acc?.value); say(dLeft(d)-parseNum(fm.v.value)<=1e-6?"Kapandı 🎉":"Kaydedildi"); await load()}).finally(()=>b.disabled=false)});
   document.querySelectorAll("[data-dall]").forEach(b=>b.onclick=()=>run(async()=>{const d=S.debts.find(x=>x.id===b.dataset.dall), fm=document.querySelector(`[data-dpay="${d.id}"]`); await addMove(d,dLeft(d),fm.acc?.value); say("Kapandı 🎉"); await load()}));
   document.querySelectorAll("[data-ddel]").forEach(b=>b.onclick=()=>{if(confirm("Bu kayıt silinsin mi? Hesap bakiyene ve Birikimine olan etkisi de geri alınır.")) run(async()=>{must(await db.from("debts").delete().eq("id",b.dataset.ddel)); await load()})});
  }};
 },
 hedef(){
  if(!S.goals) return {html:`<h1>Hedefler</h1><div class="card">Hedefleri açmak için Supabase'de <b>2_hedefler.sql</b> dosyasını çalıştırın, sonra sayfayı yenileyin.</div>`,bind(){}};
  return {html:`<h1>Hedefler</h1>${S.goals.map(g=>goalCard(g,true)).join("")||'<div class="card mut">Henüz hedef yok.</div>'}
  <h2>Yeni hedef</h2><form id="gf" class="card"><label>Hedef adı</label><input name="name" placeholder="Ör. Tatil, Araba, Ev" required>
  <label>Nasıl takip edilsin?</label><select name="source">${opts([["elle","Ayırdığım tutarı kendim ekleyeceğim (TL)"],["toplam","Tüm birikimlerim (TL, alış maliyeti)"],...Object.entries(ASSET).filter(([k])=>!["TL_NAKIT","MEVDUAT"].includes(k)).map(([k,v])=>[k,`${v[0]} (${v[1]})`])])}</select>
  <label>Hedef miktar</label><input name="target" inputmode="decimal" required><p><button>Hedef oluştur</button></p></form>`,
  bind(){
   form("#gf", async v=>{const t=parseNum(v.target); if(!(t>0)) throw new Error("Hedef sıfırdan büyük olmalı."); must(await db.from("goals").insert({name:v.name,source:v.source,target:t,budget_id:S.budget.id})); await load()});
   document.querySelectorAll("[data-add]").forEach(f=>f.onsubmit=e=>{e.preventDefault(); const b=f.querySelector("button"); b.disabled=true; run(async()=>{const n=parseNum(f.v.value); if(!Number.isFinite(n)) throw new Error("Geçerli bir tutar yazın.");
     const g=S.goals.find(x=>x.id===f.dataset.add); must(await db.from("goals").update({saved:Math.max(0,+g.saved+n)}).eq("id",g.id)); await load()}).finally(()=>b.disabled=false)});
   document.querySelectorAll("[data-gdel]").forEach(b=>b.onclick=()=>{if(confirm("Hedef silinsin mi?")) run(async()=>{must(await db.from("goals").delete().eq("id",b.dataset.gdel)); await load()})});
  }};
 },
});
Object.assign(PAGES,{
 ana(){
  const all=totals(S.tx), m=totals(S.tx,...range("ay")), p=totals(S.tx,...range("gecenay"));
  const avail=S.acc.filter(a=>a.type!=="kredi_karti").reduce((s,a)=>s+ +a.balance,0);
  const debt=S.acc.filter(a=>a.type==="kredi_karti").reduce((s,a)=>s- +a.balance,0);
  const saved=Object.values(holdings(S.tx)).reduce((s,h)=>s+h.cost,0);
  const diff=(a,b)=>b?` <span class="mut">${a>=b?"▲":"▼"} %${num(Math.round(Math.abs(a-b)/Math.abs(b)*100))}</span>`:"";
  const [y,mo]=day(new Date()).split("-").map(Number);
  const months=[...Array(6)].map((_,i)=>{const d=new Date(Date.UTC(y,mo-6+i,1)), k=d.toISOString().slice(0,7);
    return {k,n:d.toLocaleDateString("tr-TR",{month:"long",timeZone:"UTC"}),...totals(S.tx,k+"-01",k+"-31")}});
  const max=Math.max(1,...months.flatMap(x=>[x.gelir,x.gider,x.birikim]));
  const t=txForm("transfer");
  return {html:`<h1>Bütçe Yönetim KOÇ'u</h1><div class="mut" style="margin:-10px 0 12px">${esc(S.budget.name)}</div>
  <div class="card hero"><div class="mut">Kullanılabilir bakiye</div><div class="big">${tl(avail)}</div><div class="mut">Kredi kartı borcu: ${tl(debt)}</div></div>
  ${accountsCard()}${reminders()}${savingsCard(true)}${debtCard()}${dueList()}${swipe()}<h2>Bu ay</h2><div class="grid">${stat("Gelir",tl(m.gelir)+diff(m.gelir,p.gelir),"gel")}${stat("Gider",tl(m.gider)+diff(m.gider,p.gider),"gid")}${stat("Birikim",tl(m.birikim)+diff(m.birikim,p.birikim),"bir")}</div>
  ${S.goals?.length?`<h2>Hedeflerim</h2>${S.goals.slice(0,3).map(g=>goalCard(g,false)).join("")}`:""}
  <h2>Toplam</h2><div class="grid">${stat("Gelir",tl(all.gelir),"gel")}${stat("Gider",tl(all.gider),"gid")}${stat("Birikim (maliyet)",tl(saved),"bir")}</div>
  <div class="dash">${sec(weekdayChart())}${cards()}${sec(donut())}${sec(heatmap())}${sec(daily())}${sec(compare())}
<section><h2>Son 6 ay</h2><div class="card"><div class="cols">${months.map((x,i)=>`<div class="col${i===5?" on":""}" data-m="${esc(x.n)}: <span class=gel>Gelir ${tl(x.gelir)}</span> · <span class=gid>Gider ${tl(x.gider)}</span> · <span class=bir>Birikim ${tl(x.birikim)}</span>"><div class="pair"><i class="gel" style="height:${x.gelir/max*100}%" title="${tl(x.gelir)}"></i><i class="gid" style="height:${x.gider/max*100}%" title="${tl(x.gider)}"></i><i class="bir" style="height:${Math.max(0,x.birikim)/max*100}%"></i></div><div class="mut">${x.n.slice(0,3)}</div></div>`).join("")}</div>
  <div class="legend"><span class="gel">● Gelir</span><span class="gid">● Gider</span><span class="bir">● Birikim</span></div><div id="mdet" class="mut">Ayrıntı için bir aya dokun.</div>
</div>
  </section>${sec(balanceLine(months))}</div>
  <details><summary>Hesaplar arası transfer / kart borcu ödeme</summary>${t.html}</details>`, bind:t.bind};
 },
 gelir(){ return entry("gelir","Gelirler"); },
 gider(){ const e=entry("gider","Giderler",recurringBox()); return {html:e.html, bind(){e.bind(); bindRecurring()}}; },
 birikim(){
  const h=holdings(S.tx), a=txForm("birikim_al"), s=txForm("birikim_sat");
  const rows=Object.entries(h).filter(([,x])=>x.qty>0||x.realized).map(([k,x])=>{
    const price=S.prices.find(p=>p.asset_code===k)?.price_try, val=price?price*x.qty:null;
    return `<div class="card"><div class="row"><b>${ASSET[k][0]}</b><span class="big bir">${nq(x.qty)} ${ASSET[k][1]}</span></div>
    <div class="mut">Alış maliyeti: ${tl(x.cost)}${val!=null?`<br>Birim fiyat: ${tl(price)}<br>Güncel değer: ${tl(val)} · Kâr/zarar: <span class="${val>=x.cost?"gel":"gid"}">${tl(val-x.cost)}${x.cost>0?` (%${num(Math.round((val-x.cost)/x.cost*1000)/10)})`:""}</span>`:""}${x.realized?`<br>Satışlardan kâr/zarar: ${tl(x.realized)}`:""}</div>
    <form class="row" data-price="${k}"><input name="price" inputmode="decimal" placeholder="Güncel birim fiyat (TL)" required><button>Güncelle</button></form></div>`}).join("");
  return {html:`<h1>Birikimler</h1>${savingsCard(false)}<div class="card"><div class="row"><div><b>Güncel kurlar</b><div class="mut">Son güncelleme: ${lastRateTime()}. Altın değerleri ons fiyatından hesaplanan tahmini değerdir, kuyumcu fiyatı biraz farklı olabilir.</div></div><button id="kur">Kurları güncelle</button></div></div>${assetPie()}${rows||'<div class="card mut">Henüz birikim yok.</div>'}
   <details><summary>Birikim al</summary>${a.html}</details><details><summary>Sat / bozdur</summary>${s.html}</details>`,
   bind(){ a.bind(); s.bind(); $("#kur").onclick=e=>{const b=e.target; b.disabled=true; run(async()=>{const n=await updateRates(); await load(); say(n?"Kurlar güncellendi":"Fiyatlar zaten güncel")}).finally(()=>b.disabled=false)}; document.querySelectorAll("[data-price]").forEach(f=>f.onsubmit=e=>{e.preventDefault(); run(async()=>{
     must(await db.from("asset_prices").insert({budget_id:S.budget.id,asset_code:f.dataset.price,price_try:parseNum(f.price.value)})); await load(); })}); }};
 },
 gecmis(){
  const [from,to]=filter.p==="ozel"?[filter.from||"0000",filter.to||"9999"]:range(filter.p);
  const list=S.tx.filter(t=>{const d=day(t.occurred_at);return d>=from&&d<=to});
  const sum=totals(list), by=type=>{const o={}; list.filter(t=>t.type===type&&!t.voided_at).forEach(t=>o[catName(t.category_id)]=(o[catName(t.category_id)]||0)+ +t.amount_try);
    const e=Object.entries(o).sort((a,b)=>b[1]-a[1]); return e.length?`<h2>${TYPES[type]} kategorileri</h2><div class="card">${e.map(([n,v])=>`<div class="mut">${esc(n)}: ${tl(v)}</div><div class="bar ${type==="gelir"?"gel":"gid"}" style="width:${v/e[0][1]*100}%"></div>`).join("")}</div>`:""};
  return {html:`<h1>Geçmiş ve raporlar</h1><input id="q" type="search" placeholder="🔍 Ara: elektrik, market, tutar, açıklama…" style="margin-bottom:10px"><div id="found"></div>${monthReport()}<h2>Seçili döneme göre</h2><select id="p">${opts([["bugun","Bugün"],["hafta","Bu hafta"],["ay","Bu ay"],["gecenay","Geçen ay"],["son3","Son 3 ay"],["son6","Son 6 ay"],["yil","Bu yıl"],["gecenyil","Geçen yıl"],["tum","Tümü"],["ozel","Özel tarih aralığı"]],filter.p)}</select>
   ${filter.p==="ozel"?`<label>Başlangıç</label><input type="date" id="from" value="${filter.from}"><label>Bitiş</label><input type="date" id="to" value="${filter.to}">`:""}
   <p class="mut">Gelir <span class="gel">${tl(sum.gelir)}</span> · Gider <span class="gid">${tl(sum.gider)}</span> · Net birikim <span class="bir">${tl(sum.birikim)}</span></p>
   ${by("gider")}${by("gelir")}${billReport()}${assetReport()}<h2>İşlemler</h2>${txList(list)}`,
   bind(){ for(const id of ["p","from","to"]){const e=$("#"+id); if(e) e.onchange=()=>{filter[id]=e.value; render()}} }};
 },
 profil(){
  return {html:`<h1>Profil / Ayarlar</h1>
  <form id="pf" class="card">${S.avatar?`<img src="${esc(S.avatar)}" alt="Profil fotoğrafı" style="width:88px;height:88px;border-radius:50%;object-fit:cover">`:""}<label>Profil fotoğrafı</label><input name="photo" type="file" accept="image/*"><label>Ad</label><input name="first_name" value="${esc(S.profile.first_name)}"><label>Soyad</label><input name="last_name" value="${esc(S.profile.last_name)}"><div class="mut">${esc(user.email)}</div><p><button>Kaydet</button></p></form>
  ${yedekCard()}
  <h2>Bütçe</h2><div class="card"><select id="bsel">${opts(S.budgets.map(b=>[b.id,b.name]),S.budget.id)}</select>
   <label>Kullanım modu</label><select id="mode">${opts([["aile","Aile / Kişisel"],["sirket","Şirket / İşletme"]],S.budget.mode)}</select>
   <p><button class="alt" id="newb">Yeni bütçe oluştur</button></p></div>
  <h2>Hesap açılış bakiyeleri</h2><form id="op" class="card"><select name="id">${accOpts()}</select><label>Açılış bakiyesi (kart borcu için eksi yazın)</label><input name="v" inputmode="decimal" required><p><button>Kaydet</button></p></form>
  <h2>Hesaplarım ve banka kartlarım</h2>${accountList()}<h2>Kredi kartlarım</h2>${cardList()}<h2>Kart limiti ve ödeme günü</h2><form id="kf" class="card"><label>Kart</label><select name="id">${opts(S.acc.filter(a=>a.type==="kredi_karti").map(a=>[a.id,a.name]))}</select>
  <label>Kart limiti (TL)</label><input name="limit" inputmode="decimal" required><label>Son ödeme günü (ayın kaçı)</label><input name="due" type="number" min="1" max="31" required><p><button>Kaydet</button></p></form>
  <form id="nk" class="card"><label>Yeni kart ekle</label><input name="name" placeholder="Ör. Bonus kart" required><p><button class="alt">Kart ekle</button></p></form>
  <h2>Bütçe limiti (aylık)</h2><form id="lf" class="card"><label>Ne için?</label><select name="id"><option value="">Toplam harcama</option>${opts(S.cats.filter(c=>c.kind==="gider"&&!c.archived).map(c=>[c.id,fullCat(c)]))}</select>
  <label>Aylık limit (TL, kaldırmak için 0)</label><input name="v" inputmode="decimal" required><p><button>Kaydet</button></p></form>
  ${limits(day(new Date()).slice(0,7)).length?`<div class="card">${limitRows(limits(day(new Date()).slice(0,7)))}</div>`:""}
  <h2>Kategoriler</h2><form id="cf" class="card"><select name="kind">${opts([["gider","Gider"],["gelir","Gelir"]])}</select><label>Yeni kategori</label><input name="name" required><label>Üst kategori (alt kategori eklemek için)</label><select name="parent_id"><option value="">Yok</option>${opts(S.cats.filter(c=>!c.archived&&!c.parent_id).map(c=>[c.id,`${c.name} (${c.kind})`]))}</select><p><button>Ekle</button></p></form>
  <details><summary>Kategorileri düzenle</summary><div class="card">${S.cats.filter(c=>!c.archived).map(c=>`<div class="row"><span>${esc(c.name)} <span class="mut">${c.kind}</span></span><span><button class="alt" data-ren="${c.id}">Ad değiştir</button> <button class="alt" data-del="${c.id}">Sil</button></span></div>`).join("")}</div></details>
  <p><label><input type="checkbox" id="hidestart" style="width:auto" ${(()=>{try{return localStorage.getItem("gizli_baslat")==="1"?"checked":""}catch{return ""}})()}> Uygulama açılırken tutarları gizle</label></p><p><button class="alt" id="theme">Açık / koyu tema</button></p><p><button class="alt" data-go="yardim">❓ Nasıl kullanılır?</button></p><p><button class="alt" id="out">Çıkış yap</button></p><p><a href="#gizlilik" target="_blank">Gizlilik ve aydınlatma metni</a></p><p><button class="alt" id="delacc" style="color:var(--gid)">Hesabımı sil</button></p>`,
  bind(){
   form("#pf", async ({photo,...v})=>{if(photo?.size) v.avatar_path=await upload(photo,"profil"); must(await db.from("profiles").update(v).eq("id",user.id)); say("Kaydedildi"); await load()});
   form("#op", async v=>{const n=parseNum(v.v); if(!Number.isFinite(n)) throw new Error("Geçerli bir tutar yazın."); must(await db.from("accounts").update({opening_balance:n}).eq("id",v.id)); say("Kaydedildi"); await load()});
   form("#lf", async v=>{const n=parseNum(v.v); if(!(n>=0)) throw new Error("Geçerli bir tutar yazın.");
     must(await db.from(v.id?"categories":"budgets").update({monthly_limit:n||null}).eq("id",v.id||S.budget.id)); say("Limit kaydedildi"); await load()});
   document.querySelectorAll("[data-cedit]").forEach(b=>b.onclick=()=>{editingCard=b.dataset.cedit; render()});
   document.querySelectorAll("[data-cbank]").forEach(b=>b.onclick=()=>{const a=S.acc.find(x=>x.id===b.dataset.cbank); if(confirm(`${a.name} kredi kartı değil, banka kartı / hesabı olarak değiştirilsin mi? İçindeki para Kullanılabilir bakiyene eklenir.`)) run(async()=>{must(await db.from("accounts").update({type:"banka"}).eq("id",a.id)); say("Banka kartı olarak değiştirildi"); await load()})});
   form("#na", async v=>{must(await db.from("accounts").insert({budget_id:S.budget.id,name:v.name.trim(),type:v.type})); say("Hesap eklendi"); await load()});
   document.querySelectorAll("[data-aholder]").forEach(b=>b.onclick=()=>{const a=S.acc.find(x=>x.id===b.dataset.aholder), n=prompt("Kartın üzerinde yazacak isim (boş bırakırsan kendi adın yazar)",holderOf(a)); if(n===null) return; run(async()=>{const r=await db.from("accounts").update({holder:n.trim()||null}).eq("id",a.id); if(r.error) throw new Error("Kaydedilemedi. 10_kart_gorunum.sql dosyasını Supabase'de çalıştırdın mı?"); say("Kart sahibi güncellendi"); await load()})});
   document.querySelectorAll("[data-aren]").forEach(b=>b.onclick=()=>{const a=S.acc.find(x=>x.id===b.dataset.aren), n=prompt("Yeni ad",a.name)?.trim(); if(n) run(async()=>{must(await db.from("accounts").update({name:n}).eq("id",a.id)); say("Ad güncellendi"); await load()})});
   document.querySelectorAll("[data-adel]").forEach(b=>b.onclick=()=>run(()=>removeCard(b.dataset.adel)));
   document.querySelectorAll("[data-cdel]").forEach(b=>b.onclick=()=>run(()=>removeCard(b.dataset.cdel)));
   if($("#cecancel")) $("#cecancel").onclick=()=>{editingCard=null; render()};
   if($("#ce")) form("#ce", async v=>{const l=v.limit.trim()?parseNum(v.limit):null, d=v.due?+v.due:null;
     if(l!==null&&!(l>0)) throw new Error("Limit sıfırdan büyük olmalı."); if(d!==null&&!(d>=1&&d<=31)) throw new Error("Gün 1 ile 31 arasında olmalı.");
     must(await db.from("accounts").update({name:v.name.trim(),card_limit:l,due_day:d}).eq("id",editingCard)); editingCard=null; say("Kart güncellendi"); await load()});
   form("#kf", async v=>{const l=parseNum(v.limit); if(!(l>0)) throw new Error("Limit sıfırdan büyük olmalı."); must(await db.from("accounts").update({card_limit:l,due_day:+v.due}).eq("id",v.id)); say("Kaydedildi"); await load()});
   form("#nk", async v=>{must(await db.from("accounts").insert({budget_id:S.budget.id,name:v.name,type:"kredi_karti"})); say("Kart eklendi"); await load()});
   form("#cf", async v=>{const up=S.cats.find(c=>c.id===v.parent_id); must(await db.from("categories").insert({...v,parent_id:up?.id||null,kind:up?.kind||v.kind,budget_id:S.budget.id})); await load()});
   const cat=async(id,patch)=>{must(await db.from("categories").update(patch).eq("id",id)); await load()};
   document.querySelectorAll("[data-ren]").forEach(b=>b.onclick=()=>{const n=prompt("Yeni ad",catName(b.dataset.ren)); if(n?.trim()) run(()=>cat(b.dataset.ren,{name:n.trim()}))});
   document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{if(confirm("Kategori silinsin mi? Eski kayıtlar korunur.")) run(()=>cat(b.dataset.del,{archived:true}))});
   const pick=id=>{try{localStorage.setItem("butce",id)}catch{}};
   yedekBind();
   $("#bsel").onchange=e=>{pick(e.target.value); run(load)};
   $("#mode").onchange=e=>run(async()=>{must(await db.from("budgets").update({mode:e.target.value}).eq("id",S.budget.id)); await load()});
   $("#newb").onclick=onboarding;
   $("#hidestart").onchange=e=>{try{localStorage.setItem("gizli_baslat",e.target.checked?"1":"0")}catch{}; say(e.target.checked?"Uygulama artık tutarlar gizli açılacak.":"Son seçimin hatırlanacak.")};
   $("#theme").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
   $("#out").onclick=()=>db.auth.signOut();
   $("#delacc").onclick=()=>run(deleteAccount);
  }};
 }
});
