// ---------- Güncel kurlar (döviz + altın) ----------
const GOLD_G={ALTIN_24:1,ALTIN_GRAM:.995,ALTIN_22:.916,ALTIN_CEYREK:1.75*.916,ALTIN_YARIM:3.5*.916,ALTIN_TAM:7*.916,ALTIN_CUMHURIYET:7.2*.916};
const FX_C={USD:"usd",EUR:"eur",GBP:"gbp",CHF:"chf"};
const KUR_URLS=["https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/try.json","https://latest.currency-api.pages.dev/v1/currencies/try.json"];
const NOPRICE=["TL_NAKIT","MEVDUAT"];
async function getJson(u){ const c=new AbortController(), t=setTimeout(()=>c.abort(),12000);
  try{ const r=await fetch(u,{signal:c.signal,cache:"no-store"}); if(!r.ok) throw new Error("HTTP "+r.status); return await r.json() } finally{ clearTimeout(t) } }
async function fetchRates(){
  for(const u of KUR_URLS){ try{
    const j=await getJson(u), r=j&&j.try; if(!r||!(r.usd>0)) continue;
    const out={}; for(const [k,c] of Object.entries(FX_C)) if(r[c]>0) out[k]=1/r[c];
    if(!(out.USD>1&&out.USD<1000)) continue;
    if(r.xau>0){ const g=1/r.xau/31.1034768; if(g>100&&g<200000) for(const [k,w] of Object.entries(GOLD_G)) out[k]=g*w; }
    return out; }catch(e){} }
  try{ const j=await getJson("https://api.frankfurter.dev/v1/latest?base=TRY&symbols=USD,EUR,GBP,CHF"), out={};
    for(const k of Object.keys(FX_C)) if(j.rates&&j.rates[k]>0) out[k]=1/j.rates[k];
    if(out.USD>1&&out.USD<1000) return out; }catch(e){}
  throw new Error("Kurlar şu an alınamadı. İnternetini kontrol et ya da fiyatı elle yaz.");
}
async function updateRates(){
  const held=Object.entries(holdings(S.tx)).filter(([k,x])=>x.qty>0&&!NOPRICE.includes(k)).map(([k])=>k);
  const rates=await fetchRates(), last={}; (S.prices||[]).forEach(p=>{ if(!(p.asset_code in last)) last[p.asset_code]=+p.price_try });
  const rows=held.filter(k=>rates[k]&&(!last[k]||Math.abs(rates[k]-last[k])/last[k]>0.0005)).map(k=>({budget_id:S.budget.id,asset_code:k,price_try:Math.round(rates[k]*10000)/10000}));
  if(rows.length) must(await db.from("asset_prices").insert(rows));
  try{ localStorage.setItem("kur_t",String(Date.now())) }catch{}
  return rows.length;
}
async function autoRates(){ try{
  if(!S.budget||!S.tx) return; let t=0; try{ t=+(localStorage.getItem("kur_t")||0) }catch{}
  if(Date.now()-t<3600000) return;
  if(!(await updateRates())) return;
  S.prices=await all("asset_prices","priced_at");
  if(["ana","birikim"].includes(page)&&!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) render();
  say("Kurlar güncellendi");
}catch(e){} }
function priceOf(k){ return S.prices.find(p=>p.asset_code===k) }
function savings(){ let val=0,cost=0,missing=0;
  Object.entries(holdings(S.tx)).filter(([,x])=>x.qty>1e-9).forEach(([k,x])=>{ cost+=x.cost; const p=priceOf(k);
    if(NOPRICE.includes(k)) val+=x.cost; else if(p) val+=p.price_try*x.qty; else { val+=x.cost; missing++ } });
  return {val,cost,missing}; }
function lastRateTime(){ const held=Object.keys(holdings(S.tx)); const d=(S.prices||[]).filter(p=>held.includes(p.asset_code)).map(p=>p.priced_at).sort().pop();
  return d?new Date(d).toLocaleString("tr-TR",{timeZone:TZ,day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"henüz yok"; }
function savingsCard(go){ const h=Object.values(holdings(S.tx)).some(x=>x.qty>1e-9); if(!h) return "";
  const s=savings(), d=s.val-s.cost, pc=s.cost>0?d/s.cost*100:0;
  return `<div class="card"><div class="row"><div><div class="mut">💎 Birikimlerimin şu anki tahmini değeri</div><div class="big bir">${tl(s.val)}</div>
  <div class="mut">Alış maliyeti ${tl(s.cost)} · <span class="${d>=0?"gel":"gid"}">${d>=0?"+":""}${tl(d)} (%${num(Math.round(pc*10)/10)})</span>${s.missing?` · ${s.missing} ürünün fiyatı yok, maliyetle sayıldı`:""}</div></div>${go?`<button data-go="birikim">Aç</button>`:""}</div></div>`; }
