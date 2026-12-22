// ---------- Hesap hareketleri sayfası ----------
let accView=null;
const isCash=a=>a.type==="nakit"||(a.name||"").trim().toLocaleLowerCase("tr")==="nakit";
const accSort=l=>[...l].sort((a,b)=>{const r=x=>isCash(x)?0:x.type==="kredi_karti"?2:1; return r(a)-r(b)||a.name.localeCompare(b.name,"tr")});
const accIcon=a=>isCash(a)?"💵":a.type==="kredi_karti"?"💳":"🏦";
function accEvents(id){
  const ev=[], an=x=>x?esc(accName(x)||"hesap"):"";
  S.tx.filter(t=>!t.voided_at&&(t.account_id===id||t.to_account_id===id)).forEach(t=>{
    let eff, sub=t.description?esc(t.description):"";
    if(t.type==="transfer"){ eff=t.to_account_id===id?+t.amount_try:-t.amount_try; sub=`${an(t.account_id)} → ${an(t.to_account_id)}${sub?" · "+sub:""}`; }
    else eff=(t.type==="gelir"||t.type==="birikim_sat")?+t.amount_try:-t.amount_try;
    const label=t.asset_code?`${nq(t.quantity)} ${ASSET[t.asset_code][1]} ${ASSET[t.asset_code][0]}`:(catName(t.category_id)||TYPES[t.type]);
    ev.push({d:Date.parse(t.occurred_at),label:`${esc(label)}`,type:TYPES[t.type],sub,eff});
  });
  (S.debts||[]).forEach(d=>{ if(d.asset_code) return; const al=d.direction==="verdim";
    if(d.account_id===id) ev.push({d:Date.parse(d.created_at),label:`${al?"Borç verildi":"Borç alındı"}: ${esc(d.person)}`,type:"Borç defteri",sub:d.note?esc(d.note):"",eff:al?-d.amount:+d.amount});
    (S.dmoves||[]).filter(m=>m.debt_id===d.id&&m.account_id===id).forEach(m=>ev.push({d:Date.parse(m.occurred_at),label:`${al?"Tahsilat":"Borç ödemesi"}: ${esc(d.person)}`,type:"Borç defteri",sub:"",eff:al?+m.amount:-m.amount})); });
  return ev.sort((a,b)=>b.d-a.d);
}
Object.assign(PAGES,{
 hesap(){
  const a=S.acc.find(x=>x.id===accView);
  if(!a) return {html:`<h1>Hesap</h1><div class="card mut">Hesap bulunamadı.</div><button class="alt" data-go="ana">← Ana Sayfa</button>`,bind(){}};
  const ev=accEvents(a.id), cc=a.type==="kredi_karti", info=S.cards?.find(c=>c.id===a.id)||{};
  const ym=day(new Date()).slice(0,7), mo=ev.filter(e=>day(e.d).slice(0,7)===ym);
  const gin=mo.filter(e=>e.eff>0).reduce((s,e)=>s+e.eff,0), gout=mo.filter(e=>e.eff<0).reduce((s,e)=>s-e.eff,0);
  let bal=+a.balance; const rows=ev.slice(0,300).map(e=>{ const after=bal; bal-=e.eff;
    return `<div class="row"><div><b>${e.label}</b><div class="mut">${e.type} · ${new Date(e.d).toLocaleString("tr-TR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"})}</div>${e.sub?`<div class="mut">${e.sub}</div>`:""}</div>
    <div style="text-align:right"><b class="${e.eff>=0?"gel":"gid"}" style="white-space:nowrap">${e.eff>=0?"+":"−"}${tl(Math.abs(e.eff))}</b><div class="mut">${cc?"Borç":"Bakiye"} ${tl(cc?Math.max(0,-after):after)}</div></div></div>`}).join("");
  const opening=ev.length<=300&&Math.abs(bal)>0.005?`<div class="row"><div><b>Açılış bakiyesi</b></div><div style="text-align:right"><b>${tl(cc?Math.max(0,-bal):bal)}</b></div></div>`:"";
  return {html:`<p><button class="alt" data-go="ana">← Ana Sayfa</button></p><h1>${accIcon(a)} ${esc(a.name)}</h1>
  <div class="card hero"><div class="mut">${cc?"Güncel borç":"Bakiye"}</div><div class="big">${tl(cc?Math.max(0,-a.balance):a.balance)}</div>${cc&&info.card_limit?`<div class="mut">Limit ${tl(info.card_limit)} · Kalan ${tl(info.card_limit-Math.max(0,-a.balance))}</div>`:""}<div class="mut">Bu ay giren ${tl(gin)} · çıkan ${tl(gout)}</div></div>
  <h2>Hareketler</h2>${rows||opening?`<div class="card">${rows}${opening}</div>`:`<div class="card mut">Bu hesapta henüz hareket yok.</div>`}${ev.length>300?`<p class="mut">Son 300 hareket gösteriliyor.</p>`:""}`, bind(){}};
 }});
