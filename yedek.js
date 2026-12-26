// ---------- Yedek, Excel ve PDF ----------
const stamp=()=>day(new Date());
function saveBlob(blob,name){ const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove()},1500); }
function loadXlsx(){ return window.XLSX ? Promise.resolve() : new Promise((ok,no)=>{ const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; s.onload=ok; s.onerror=()=>no(new Error("Excel aracı yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.")); document.head.append(s); }); }
const bname=()=>(S.budget?.name||"Butce").replace(/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü _-]/g,"").trim()||"Butce";

async function exportExcel(){
  await loadXlsx();
  const wb=XLSX.utils.book_new(), add=(n,rows,w)=>{ const ws=XLSX.utils.aoa_to_sheet(rows); ws["!cols"]=w.map(x=>({wch:x})); XLSX.utils.book_append_sheet(wb,ws,n); };
  const live=S.tx.filter(t=>!t.voided_at).sort((a,b)=>new Date(b.occurred_at)-new Date(a.occurred_at));
  add("İşlemler",[["Tarih","Tür","Kategori","Tutar (TL)","Hesap","Nereye","Varlık","Miktar","Açıklama"],
    ...live.map(t=>[day(t.occurred_at),TYPES[t.type]||t.type,catName(t.category_id),+t.amount_try,accName(t.account_id),accName(t.to_account_id),t.asset_code?ASSET[t.asset_code]?.[0]:"",t.quantity?+t.quantity:"",t.description||""])],[12,16,20,14,20,20,16,10,34]);
  add("Hesaplar",[["Hesap","Tür","Bakiye (TL)"],...accSort(S.acc).map(a=>[a.name,isCash(a)?"Nakit":a.type==="kredi_karti"?"Kredi kartı":"Banka",+a.balance])],[28,14,16]);
  const h=holdings(S.tx), hr=Object.entries(h).filter(([,v])=>v.qty>1e-9).map(([k,v])=>[ASSET[k]?.[0]||k,+v.qty,+v.cost,v.qty?+(v.cost/v.qty):0]);
  add("Birikimler",[["Varlık","Miktar","Maliyet (TL)","Ort. birim maliyet"],...hr],[22,14,16,20]);
  if(S.debts) add("Borç defteri",[["Kişi","Yön","Tür","Tutar","Ödenen","Vade","Not"],...S.debts.map(d=>[d.person,d.direction==="verdim"?"Borç verdim":"Borç aldım",d.asset_code?ASSET[d.asset_code]?.[0]||d.asset_code:"TL",+d.amount,+d.paid,d.due_date||"",d.note||""])],[20,14,14,12,12,12,28]);
  if(S.goals) add("Hedefler",[["Hedef","Birikmiş","Hedef tutar"],...S.goals.map(g=>[g.name,+g.saved||0,+g.target||0])],[26,14,14]);
  XLSX.writeFile(wb,`${bname()}-${stamp()}.xlsx`);
}
function exportBackup(){
  const data={uygulama:"Bütçe Yönetim KOÇ'u",tarih:new Date().toISOString(),butce:S.budget,hesaplar:S.acc,islemler:S.tx,kategoriler:S.cats,fiyatlar:S.prices,hedefler:S.goals,tekrarlayan:S.recurring,borclar:S.debts,borc_hareketleri:S.dmoves};
  saveBlob(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}),`${bname()}-yedek-${stamp()}.json`);
}
function printReport(key){
  const [from,to]=range(key), lab={ay:"Bu ay",gecenay:"Geçen ay",yil:"Bu yıl",gecenyil:"Geçen yıl",tum:"Tüm zamanlar"}[key];
  const tx=S.tx.filter(t=>!t.voided_at&&day(t.occurred_at)>=from&&day(t.occurred_at)<=to).sort((a,b)=>new Date(a.occurred_at)-new Date(b.occurred_at));
  const sum=k=>tx.filter(t=>t.type===k).reduce((s,t)=>s+ +t.amount_try,0), cat={};
  tx.filter(t=>t.type==="gider").forEach(t=>{const n=catName(t.category_id)||"Diğer"; cat[n]=(cat[n]||0)+ +t.amount_try});
  const money=n=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"}).format(n||0);
  let el=$("#printarea"); if(!el){ el=document.createElement("div"); el.id="printarea"; document.body.append(el); }
  el.innerHTML=`<h1>${esc(S.budget.name)} · Rapor</h1><p>${lab}${key==="tum"?"":` (${from} – ${to})`} · Hazırlanma: ${stamp()}</p>
  <table><tr><th>Gelir</th><th>Gider</th><th>Birikime ayrılan</th><th>Fark (gelir − gider)</th></tr><tr><td>${money(sum("gelir"))}</td><td>${money(sum("gider"))}</td><td>${money(sum("birikim_al"))}</td><td>${money(sum("gelir")-sum("gider"))}</td></tr></table>
  <h2>Kategoriye göre giderler</h2><table>${Object.entries(cat).sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<tr><td>${esc(n)}</td><td style="text-align:right">${money(v)}</td></tr>`).join("")||"<tr><td>Kayıt yok</td></tr>"}</table>
  <h2>Hesap bakiyeleri</h2><table>${accSort(S.acc).map(a=>`<tr><td>${esc(a.name)}</td><td style="text-align:right">${money(a.balance)}</td></tr>`).join("")}</table>
  <h2>İşlemler (${tx.length})</h2><table><tr><th>Tarih</th><th>Tür</th><th>Kategori</th><th>Hesap</th><th>Tutar</th><th>Açıklama</th></tr>${tx.map(t=>`<tr><td>${day(t.occurred_at)}</td><td>${TYPES[t.type]||""}</td><td>${esc(catName(t.category_id)||(t.asset_code?ASSET[t.asset_code]?.[0]:"")||"")}</td><td>${esc(t.type==="transfer"?accName(t.account_id)+" → "+accName(t.to_account_id):accName(t.account_id))}</td><td style="text-align:right">${money(t.amount_try)}</td><td>${esc(t.description||"")}</td></tr>`).join("")}</table>`;
  document.body.classList.add("printing"); const done=()=>{document.body.classList.remove("printing"); window.removeEventListener("afterprint",done)}; window.addEventListener("afterprint",done);
  setTimeout(()=>window.print(),250);
}
function yedekCard(){ return `<h2>Yedek ve dışa aktarma</h2><div class="card"><p class="mut">Verilerini bilgisayarında ya da telefonunda saklamak için indir.</p>
  <p><button id="xl">📊 Excel olarak indir</button></p>
  <label>Rapor PDF'i</label><select id="pdfp">${opts([["ay","Bu ay"],["gecenay","Geçen ay"],["yil","Bu yıl"],["gecenyil","Geçen yıl"],["tum","Tüm zamanlar"]],"ay")}</select>
  <p><button class="alt" id="pdf">📄 PDF raporu hazırla</button></p><div class="mut">Açılan pencerede yazıcı yerine <b>PDF olarak kaydet</b>'i seç.</div>
  <p><button class="alt" id="bk">💾 Tüm verimi yedekle (dosya)</button></p></div>`; }
function yedekBind(){
  $("#xl").onclick=e=>{const b=e.target; b.disabled=true; run(exportExcel).finally(()=>b.disabled=false)};
  $("#bk").onclick=()=>run(async()=>{exportBackup(); say("Yedek dosyası indirildi")});
  $("#pdf").onclick=()=>run(async()=>printReport($("#pdfp").value));
}
