const catsByUse=(kind,keep)=>{const n={}; S.tx.forEach(t=>{if(t.type===kind&&!t.voided_at&&t.category_id) n[t.category_id]=(n[t.category_id]||0)+1}); return S.cats.filter(c=>c.kind===kind&&(!c.archived||c.id===keep)).map((c,i)=>[c,i]).sort((a,b)=>(n[b[0].id]||0)-(n[a[0].id]||0)||a[1]-b[1]).map(([c])=>[c.id,fullCat(c)])};
function txList(list){ list=list.filter(t=>!t.voided_at); return list.length ? `<div class="card">`+list.map(t=>{
  const label = t.asset_code ? `${nq(t.quantity)} ${ASSET[t.asset_code][1]} ${ASSET[t.asset_code][0]}` : catName(t.category_id)||TYPES[t.type];
  const cls = t.type==="gelir"?"gel":t.type==="gider"?"gid":t.asset_code?"bir":"";
  return `<div class="row"><div><b>${icon(t)} ${esc(label)}</b><div class="mut">${TYPES[t.type]} · ${new Date(t.occurred_at).toLocaleString("tr-TR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"})} ${esc(t.description)}</div><div class="mut">${t.type==="transfer"?`🏦 ${esc(accName(t.account_id)||"hesap")} → ${esc(accName(t.to_account_id)||"hesap")}`:t.account_id?`🏦 ${esc(accName(t.account_id))}`:""}</div></div>
  <div style="text-align:right"><div class="${t.asset_code?"mut":cls}">${t.asset_code?"Ödenen ":""}${tl(t.amount_try)}</div>${t.document_path?`<button class="alt" data-doc="${esc(t.document_path)}">Fiş</button> `:""}${t.voided_at?"":`<button class="alt" data-edit="${t.id}">Düzenle</button> <button class="alt" data-void="${t.id}">İptal</button>`}</div></div>`}).join("")+`</div>` : `<div class="card mut">Henüz kayıt yok.</div>`; }

async function upload(file, key){
  if(file.size>5*1024*1024) throw new Error("Dosya en fazla 5 MB olabilir.");
  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,""), path=`${user.id}/${key}.${ext}`;
  must(await db.storage.from("belgeler").upload(path,file,{upsert:true})); return path;
}
const signed = async path => must(await db.storage.from("belgeler").createSignedUrl(path,300)).signedUrl;
const fullCat = c => c.parent_id ? `${catName(c.parent_id)} › ${c.name}` : c.group_name ? `${c.group_name} › ${c.name}` : c.name;

function txForm(type, old){
  const asset = type.startsWith("birikim"), kind = type, key=crypto.randomUUID(), fid=old?"f-edit":`f-${type}`;
  const html = `<form class="card" id="${fid}">
  ${asset?`<label>Yatırım türü</label><select name="asset_code">${Object.entries(ASSETS).map(([g,o])=>`<optgroup label="${g}">${opts(Object.entries(o).map(([k,v])=>[k,v[0]]))}</optgroup>`).join("")}</select>
   <label>Miktar</label><input name="quantity" inputmode="decimal" required>`:""}
  ${type==="gelir"||type==="gider"?`<label>Kategori</label><select name="category_id" required>${opts(catsByUse(kind,old?.category_id))}</select>
   <label>Para birimi</label><select name="currency">${opts([["TRY","TL ₺"],["USD","Dolar $"],["EUR","Euro €"],["GBP","Sterlin £"]])}</select>`:""}
  <label>${asset?(type==="birikim_al"?"Ödenen TL":"Alınan TL"):"Tutar"}</label><input name="amount" inputmode="decimal" required>
  ${type==="gelir"||type==="gider"?`<label>Döviz seçtiyseniz kur (1 birim = kaç TL)</label><input name="rate" inputmode="decimal">`:""}
  <label>${type==="transfer"?"Nereden":"Hesap"}</label><select name="account_id" data-newcard>${accOpts(type==="gider")}${type==="gider"?`<option value="__new">➕ Yeni kredi kartı ekle</option>`:""}<option value="__newbank">➕ Yeni banka kartı / hesap ekle</option></select>
  ${type==="transfer"?`<label>Nereye (kredi kartı borcu ödemek için kartı seçin)</label><select name="to_account_id" data-newcard>${accOpts()}<option value="__new">➕ Yeni kredi kartı ekle</option><option value="__newbank">➕ Yeni banka kartı / hesap ekle</option></select>`:""}
  ${type==="gider"?`<label>Ödeme yöntemi</label><select name="payment_method">${opts(["Nakit","Banka kartı","Kredi kartı","Havale/EFT"].map(x=>[x,x]))}</select>`:""}
  <label>Tarih ve saat (Türkiye)</label><input name="at" type="datetime-local" value="${nowLocal()}" required>
  <label>Açıklama</label><input name="description">
  ${type==="gelir"||type==="gider"?`<label>Fiş / fatura (isteğe bağlı)</label><input name="doc" type="file" accept="image/*,application/pdf">`:""}<p><button>Kaydet</button></p></form>`;
  const bind = () => { if(old){ const f=$("#f-edit"), fx=old.currency!=="TRY";
    const vals={asset_code:old.asset_code,quantity:old.quantity&&String(+old.quantity).replace(".",","),category_id:old.category_id,currency:old.currency,
      amount:String(+(fx?old.original_amount:old.amount_try)).replace(".",","), rate:fx?String(+(old.amount_try/old.original_amount).toFixed(6)).replace(".",","):"",
      account_id:old.account_id,to_account_id:old.to_account_id,payment_method:old.payment_method,description:old.description,
      at:new Date(old.occurred_at).toLocaleString("sv-SE",{timeZone:TZ}).slice(0,16).replace(" ","T")};
    for(const [k,x] of Object.entries(vals)) if(f.elements[k]&&x!=null) f.elements[k].value=x; }
  form(`#${fid}`, async v=>{
    const cur=v.currency||"TRY", amt=parseNum(v.amount), rate=cur==="TRY"?1:parseNum(v.rate), q=asset?parseNum(v.quantity):null;
    if(!(amt>0) || !(rate>0) || (asset&&!(q>0))) throw new Error("Tutar, miktar ve kur sıfırdan büyük olmalı.");
    if(type==="transfer" && v.account_id===v.to_account_id) throw new Error("İki farklı hesap seçin.");
    const document_path = v.doc?.size ? await upload(v.doc,key) : old?.document_path || null;
    const row={budget_id:S.budget.id,client_key:key,type,document_path,account_id:v.account_id,
      to_account_id:v.to_account_id||null,category_id:v.category_id||null,asset_code:v.asset_code||null,quantity:q,
      amount_try:Math.round(amt*rate*100)/100,currency:cur,original_amount:cur==="TRY"?null:amt,payment_method:S.acc.find(a=>a.id===v.account_id)?.type==="kredi_karti"?"Kredi kartı":v.payment_method||null,
      description:v.description,occurred_at:new Date(v.at+":00+03:00").toISOString()};
    const {error} = old ? await db.rpc("replace_transaction",{tx:old.id,n:row}) : await db.from("transactions").insert(row);
    if(error && error.code!=="23505") throw error;
    say("Kaydedildi"); if(old){editing=null; page="gecmis"} await load();
    if(type==="gider"){ const hit=limits(day(new Date()).slice(0,7)).find(([n,x,l])=>x>=l*.8&&(n==="Toplam bütçe"||n===catName(row.category_id))); if(hit) say(`⚠️ ${hit[0]} limitinin %${Math.round(hit[1]/hit[2]*100)} kadarına ulaştın.`); }
    if(type==="birikim_al"&&!old) celebrate(row.asset_code,q); }); };
  return {html,bind};
}

function goalCard(g, edit){
  const h=holdings(S.tx);
  const cur = g.source==="elle" ? +g.saved : g.source==="toplam" ? Object.values(h).reduce((s,x)=>s+x.cost,0) : (h[g.source]?.qty||0);
  const fmt = v => ASSET[g.source] ? `${nq(v)} ${ASSET[g.source][1]}` : tl(v);
  const pct = Math.min(100, Math.floor(cur/g.target*100));
  return `<div class="card"><div style="display:flex;gap:14px;align-items:center"><div class="ring" style="background:conic-gradient(var(--bir) ${pct}%,var(--line) 0)"><b>%${pct}</b></div>
  <div><b>${esc(g.name)}</b><div class="mut">${fmt(cur)} / ${fmt(+g.target)}<br>${cur>=g.target?"Hedefe ulaşıldı 🎉":"Kalan "+fmt(g.target-cur)}<br>${eta(g,cur)}</div></div></div>
  ${edit&&g.source==="elle"?`<form class="row" data-add="${g.id}"><input name="v" inputmode="decimal" placeholder="Ayrılan tutar (TL)" required><button>Ekle</button></form>`:""}
  ${edit?`<div class="row"><span></span><button class="alt" data-gdel="${g.id}">Hedefi sil</button></div>`:""}</div>`;
}
const COLORS=["#e2704f","#f2a65a","#e8c547","#5fae72","#4f9da6","#a57bb5"];
function pie(title, items){ // items: [ad, tutar, ayrıntı]
  let e=items.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]); if(!e.length) return "";
  if(e.length>6) e=[...e.slice(0,5),["Diğerleri",e.slice(5).reduce((s,x)=>s+x[1],0),e.slice(5).map(x=>`<div class="mut">${esc(x[0])}: ${tl(x[1])}</div>`).join("")]];
  const sum=e.reduce((s,x)=>s+x[1],0); let a=0; const x3=e.map(x=>x[3]);
  const ends=[], parts=e.map(([,v],i)=>{const st=a; a+=v/sum*100; ends.push(a); return `${COLORS[i]} ${st}% ${a}%`}).join(",");
  return `<h2>${title}</h2><div class="card"><div class="donut" data-ends="${ends.join(",")}" style="background:conic-gradient(${parts})"><b>${tl(sum)}</b></div>${e.map(([n,v,d],i)=>`<details class="slice"><summary><i class="dot" style="background:${COLORS[i]}"></i>${esc(n)} · ${x3[i]||tl(v)} · %${Math.round(v/sum*100)}</summary>${d}</details>`).join("")}</div>`;
}
function monthExpenses(){
  const [from,to]=range("ay"), o={};
  S.tx.filter(t=>{const d=day(t.occurred_at); return t.type==="gider"&&!t.voided_at&&d>=from&&d<=to}).forEach(t=>(o[catName(t.category_id)]||=[]).push(t));
  return Object.entries(o).map(([n,l])=>[n,l.reduce((s,t)=>s+ +t.amount_try,0),l]);
}
function donut(){
  return pie("Bu ay nereye gitti?", monthExpenses().map(([n,v,l])=>[n,v,l.map(t=>`<div class="mut">${day(t.occurred_at).split("-").reverse().join(".")} · ${tl(t.amount_try)} ${esc(t.description)}</div>`).join("")]));
}
function summary(){
  const top=monthExpenses().sort((a,b)=>b[1]-a[1])[0]; if(!top) return "";
  const m=totals(S.tx,...range("ay"));
  return `<div class="card">💡 Bu ay en çok <b>${esc(top[0])}</b> için harcama yaptın: ${tl(top[1])}.${m.gelir?` Gelirinden birikime ayırdığın pay: %${Math.max(0,Math.round(m.birikim/m.gelir*100))}.`:""}</div>`;
}
function assetPie(){
  return pie("Birikim dağılımı", Object.entries(holdings(S.tx)).map(([k,x])=>{const p=S.prices.find(z=>z.asset_code===k)?.price_try;
    return [ASSET[k][0], p?p*x.qty:x.cost, `<div class="mut">Alış maliyeti: ${tl(x.cost)}${p?` · Güncel değer: ${tl(p*x.qty)}`:""}</div>`, `${nq(x.qty)} ${ASSET[k][1]}`]}));
}
function balanceLine(months){ // ay sonu nakit + banka
  const ids=new Set(S.acc.filter(a=>a.type!=="kredi_karti").map(a=>a.id)), now=S.acc.filter(a=>ids.has(a.id)).reduce((s,a)=>s+ +a.balance,0);
  const effect=t=>(ids.has(t.account_id)?(["gelir","birikim_sat"].includes(t.type)?1:-1)*t.amount_try:0)+(ids.has(t.to_account_id)?+t.amount_try:0);
  const dEv=[]; (S.debts||[]).forEach(d=>{ if(!d.asset_code&&ids.has(d.account_id)) dEv.push([day(d.created_at),d.direction==="verdim"?-d.amount:+d.amount]);
    (S.dmoves||[]).filter(m=>m.debt_id===d.id&&!d.asset_code&&ids.has(m.account_id)).forEach(m=>dEv.push([day(m.occurred_at),d.direction==="verdim"?+m.amount:-m.amount])); });
  const v=months.map(m=>now-S.tx.filter(t=>!t.voided_at&&day(t.occurred_at).slice(0,7)>m.k).reduce((s,t)=>s+effect(t),0)-dEv.filter(e=>e[0].slice(0,7)>m.k).reduce((s,e)=>s+e[1],0));
  const lo=Math.min(0,...v), hi=Math.max(1,...v), X=i=>30+i*56, Y=n=>110-(n-lo)/(hi-lo)*90;
  return `<h2>Bakiyen nasıl değişti?</h2><div class="card"><svg class="line" viewBox="0 0 340 132"><polygon fill="var(--pri)" opacity=".18" points="30,112 ${v.map((n,i)=>X(i)+","+Y(n)).join(" ")} 310,112"/><polyline fill="none" stroke="var(--pri)" stroke-width="3" points="${v.map((n,i)=>X(i)+","+Y(n)).join(" ")}"/>
  ${v.map((n,i)=>`<circle cx="${X(i)}" cy="${Y(n)}" r="4" fill="var(--pri)"/><text x="${X(i)}" y="128" text-anchor="middle">${months[i].n.slice(0,3)}</text>`).join("")}</svg>
  <div class="mut">Ay sonu nakit ve banka toplamı. Bu ay: ${tl(v[5])}</div></div>`;
}

function dueList(){
  const limit=day(new Date(Date.now()+7*864e5)), due=(S.recurring||[]).filter(x=>x.next_date<=limit);
  return due.length?`<h2>Yaklaşan ödemeler</h2><div class="card">${due.map(x=>`<div class="row"><div><b>${esc(x.name)}</b><div class="mut">${x.next_date.split("-").reverse().join(".")} · ${tl(x.amount_try)}</div></div><button data-pay="${x.id}" data-due="${x.next_date}">Ödendi</button></div>`).join("")}</div>`:"";
}
const DEBT_ASSETS=Object.entries(ASSETS).filter(([g])=>g!=="Diğer");
const dRound=(d,n)=>d.asset_code?Math.round(n*1e6)/1e6:Math.round(n*100)/100;
const dMoves=d=>(S.dmoves||[]).filter(m=>m.debt_id===d.id);
const dPaid=d=>Math.round((+d.paid+dMoves(d).reduce((x,m)=>x+ +m.amount,0))*1e6)/1e6;
const dLeft=d=>Math.round((+d.amount-dPaid(d))*1e6)/1e6;
const uTxt=(c,v)=>["USD","EUR","GBP","CHF"].includes(c)?`${nq(v)} ${ASSET[c][1]}`:`${nq(v)} ${ASSET[c][1]} ${ASSET[c][0]}`;
const dFmt=(d,v)=>d.asset_code?uTxt(d.asset_code,v):tl(v);
const accName=id=>S.acc.find(a=>a.id===id)?.name||"";
const dDate=x=>day(x).split("-").reverse().join(".");
function debtSum(){ const o={al:{},ve:{},late:0}, t=day(new Date());
  (S.debts||[]).forEach(d=>{const k=dLeft(d); if(k<=1e-6) return; const u=d.asset_code||"TL", m=d.direction==="verdim"?o.al:o.ve; m[u]=(m[u]||0)+k; if(d.due_date&&d.due_date<t) o.late++});
  return o; }
const sumTxt=m=>{const e=Object.entries(m); return e.length?e.map(([u,v])=>u==="TL"?tl(v):uTxt(u,Math.round(v*1e6)/1e6)).join(" + "):tl(0)};
