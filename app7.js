function entry(type,title,extra=""){
  const f=txForm(type), isG=type==="gelir", c=isG?"gel":"gid", a=totals(S.tx,...range("ay"))[type], p=totals(S.tx,...range("gecenay"))[type];
  const [from,to]=range("ay"), o={};
  S.tx.filter(t=>{const d=day(t.occurred_at); return t.type===type&&!t.voided_at&&d>=from&&d<=to}).forEach(t=>(o[catName(t.category_id)]||=[]).push(t));
  const groups=Object.entries(o).map(([n,l])=>[n,l.reduce((s,t)=>s+ +t.amount_try,0),l]).sort((x,y)=>y[1]-x[1]);
  const [y,m]=day(new Date()).split("-").map(Number);
  const months=[...Array(6)].map((_,i)=>{const d=new Date(Date.UTC(y,m-6+i,1)), k=d.toISOString().slice(0,7); return [d.toLocaleDateString("tr-TR",{month:"short",timeZone:"UTC"}), totals(S.tx,k+"-01",k+"-31")[type]]});
  const max=Math.max(1,...months.map(x=>x[1]));
  const change=p?`${a>=p?"▲":"▼"} Geçen aya göre %${Math.round(Math.abs(a-p)/p*100)} ${a>=p?"fazla":"az"}`:"Geçen aydan kayıt yok";
  const pieHtml=pie(isG?"Gelir kaynakları":"Kategori dağılımı", groups.map(([n,v,l])=>[n,v,l.map(t=>`<div class="mut">${day(t.occurred_at).split("-").reverse().join(".")} · ${tl(t.amount_try)} ${esc(t.description)}</div>`).join("")]));
  const bars=`<h2>Son 6 ay</h2><div class="card"><div class="cols">${months.map(([n,v])=>`<div class="col"><div class="mut" style="font-size:10px">${v&&!hidden?num(Math.round(v/100)/10)+" B":""}</div><div class="pair"><i class="${c}" style="width:70%;max-width:38px;height:${v/max*100}%"></i></div><div class="mut">${n}</div></div>`).join("")}</div></div>`;
  let special="";
  if(!isG && groups.length){
    special+=`<h2>En çok harcanan 5</h2><div class="card">${groups.slice(0,5).map(([n,v,l])=>`<div class="hbar"><div class="row" style="border:0;margin:0;padding:0"><span>${icon(l[0])} ${esc(n)}</span><b>${tl(v)}</b></div><div class="bar gid" style="width:${v/groups[0][1]*100}%"></div></div>`).join("")}</div>`;
    const fixed=groups.flatMap(g=>g[2]).filter(t=>(S.recurring||[]).some(x=>x.category_id===t.category_id)||["Kira","Elektrik","Su","Doğalgaz","İnternet","Telefon faturası","Aidat","Kredi taksiti","Araç taksiti","Abonelikler"].includes(catName(t.category_id))).reduce((s,t)=>s+ +t.amount_try,0);
    special+=`<h2>Sabit ve değişken</h2><div class="card"><div class="track" style="background:#e8c547"><i style="width:${fixed/a*100}%;background:#cd5f3e"></i></div><div class="row"><span><i class="dot" style="background:#cd5f3e"></i>Sabit (fatura, kira, taksit)</span><b>${tl(fixed)}</b></div><div class="row"><span><i class="dot" style="background:#e8c547"></i>Değişken</span><b>${tl(a-fixed)}</b></div></div>`;
    const lim=limits(day(new Date()).slice(0,7)); if(lim.length) special+=`<h2>Limitler</h2><div class="card">${limitRows(lim)}</div>`;
  }
  if(isG){ const spent=totals(S.tx,from,to).gider, pct=a?Math.round(spent/a*100):0;
    special+=`<h2>Gelirinin ne kadarı gitti?</h2><div class="card"><div style="display:flex;gap:14px;align-items:center"><div class="ring" style="background:conic-gradient(var(--gid) ${Math.min(100,pct)}%,var(--gel) 0)"><b>%${pct}</b></div><div><div>Harcanan <b class="gid">${tl(spent)}</b></div><div>Gelir <b class="gel">${tl(a)}</b></div></div></div></div>`; }
  return {html:`<h1>${title}</h1><div class="card sum ${c}"><div>Bu ayki ${isG?"gelir":"gider"}</div><div class="big">${tl(a)}</div><div>${change}</div></div>
   <details class="add"><summary>+ ${isG?"Gelir":"Gider"} ekle</summary>${f.html}</details>
   <div class="dash">${sec(pieHtml)}${sec(bars)}${isG?sec(special):special.split("<h2>").filter(Boolean).map(x=>sec("<h2>"+x)).join("")}</div>${extra}<h2>Son kayıtlar</h2>${txList(S.tx.filter(t=>t.type===type).slice(0,30))}`,bind:f.bind};
}

function render(){
  setTimeout(milestones,300);
  const {html,bind}=PAGES[page](); $("#app").innerHTML=html; bind();
  bindRows(); searchBind();
  document.querySelectorAll("select[data-newcard]").forEach(sel=>{ const prev=sel.value; sel.onchange=()=>{ if(sel.value!=="__new"&&sel.value!=="__newbank"){return}
    const bank=sel.value==="__newbank";
    const name=prompt(bank?"Hesabın veya banka kartının adı (ör. Ziraat banka kartı, Garanti vadesiz)":"Kartın adı (ör. Ziraat Kredi Kartı, Garanti Bonus)")?.trim(); if(!name){sel.selectedIndex=0; return}
    run(async()=>{ must(await db.from("accounts").insert({budget_id:S.budget.id,name,type:bank?"banka":"kredi_karti"})); say(bank?"Hesap eklendi. Artık seçebilirsin.":"Kart eklendi. Limit ve son ödeme gününü Profil sayfasından girebilirsin."); await load(); }); }; });
  document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{page=b.dataset.go; render(); scrollTo(0,0)});
  document.querySelectorAll("[data-acc]").forEach(b=>b.onclick=()=>{accView=b.dataset.acc; page="hesap"; render(); scrollTo(0,0)});
  document.querySelectorAll("[data-report]").forEach(b=>b.onclick=()=>{const [y,m]=day(new Date()).split("-").map(Number); reportMonth=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7); page="gecmis"; render(); scrollTo(0,0)});
  if($("#rm")) $("#rm").onchange=e=>{reportMonth=e.target.value; render()};
  document.querySelectorAll(".hc").forEach(c=>c.onclick=()=>{document.querySelectorAll(".hc").forEach(x=>x.classList.toggle("sel",x===c)); $("#hdet").textContent=c.dataset.h});
  document.querySelectorAll(".col").forEach(c=>c.onclick=()=>{document.querySelectorAll(".col").forEach(x=>x.classList.toggle("on",x===c)); $("#mdet").innerHTML=c.dataset.m});
  document.querySelectorAll(".donut").forEach(d=>d.onclick=e=>{const b=d.getBoundingClientRect(), x=e.clientX-b.left-b.width/2, y=e.clientY-b.top-b.height/2;
    const p=(Math.atan2(x,-y)/(2*Math.PI)*100+100)%100, i=d.dataset.ends.split(",").findIndex(v=>p<=+v), el=d.parentElement.querySelectorAll("details")[i];
    if(el){el.open=true; el.scrollIntoView({block:"center",behavior:"smooth"})}});
  document.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>{b.disabled=true; run(async()=>{must(await db.rpc("pay_recurring",{rid:b.dataset.pay,due:b.dataset.due})); say("Gider kaydedildi"); await load()})});
  $("#nav").hidden=false; $("#tools").hidden=false;
  $("#eye").textContent=hidden?"🙈":"👁"; $("#eye").title=hidden?"Tutarları göster":"Tutarları gizle";
  $("#eye").onclick=()=>{hidden=!hidden; try{localStorage.setItem("gizli",hidden?"1":"0")}catch{} render()};
  $("#fab").hidden=!["ana","gecmis"].includes(page);
  $("#fab").onclick=()=>{page="gider"; render(); document.querySelector("details.add")?.setAttribute("open",""); scrollTo(0,0)};
  const NAVI={"ana": "<path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/><path d=\"M10 20v-6h4v6\"/>", "gelir": "<path d=\"M12 3v12\"/><path d=\"M7 10l5 5 5-5\"/><path d=\"M4 20h16\"/>", "gider": "<path d=\"M12 17V5\"/><path d=\"M7 10l5-5 5 5\"/><path d=\"M4 20h16\"/>", "birikim": "<ellipse cx=\"12\" cy=\"6\" rx=\"7\" ry=\"3\"/><path d=\"M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6\"/><path d=\"M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6\"/>", "gecmis": "<path d=\"M5 20V10\"/><path d=\"M12 20V4\"/><path d=\"M19 20v-7\"/>", "hedef": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>", "profil": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 4-6 8-6s8 2 8 6\"/>"};
  $("#nav").innerHTML=[["ana","Ana Sayfa"],["gelir","Gelir"],["gider","Gider"],["birikim","Birikim"],["gecmis","Rapor"],["hedef","Hedef"],["profil","Profil"]].map(([k,l])=>`<button class="${k===page||(page==="hesap"&&k==="ana")?"on":""}" data-page="${k}"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${NAVI[k]}</svg>${l}</button>`).join("");
  document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{page=b.dataset.page; render(); scrollTo(0,0)});
}
function setTheme(t){ document.documentElement.dataset.theme=t; try{localStorage.setItem("tema3",t)}catch{} document.querySelector("meta[name=theme-color]")?.setAttribute("content",t==="dark"?"#0d1411":"#e6e1d3") }
let saved; try{saved=localStorage.getItem("tema3")}catch{}
setTheme(saved || "light");

if(location.hash==="#gizlilik") privacyScreen();
else if(SUPABASE_URL.startsWith("BURAYA")) $("#app").innerHTML="<h1>Bütçe Yönetim KOÇ'u</h1><div class='card'>Kurulum gerekli: index.html içine Supabase URL ve anon key yazın.</div>";
else {
  db=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  let uid;
  db.auth.onAuthStateChange((event,session)=>setTimeout(()=>{ user=session?.user;
    if(event==="PASSWORD_RECOVERY") recovering=true;
    if(recovering&&user){uid=user.id; return recoveryScreen()}
    if(!user){uid=null;S={};page="ana";return authScreen()}
    if(user.id!==uid){uid=user.id; run(async()=>{await load(); autoRates()})} },0));
}
