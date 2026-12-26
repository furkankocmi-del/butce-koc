// >>> Supabase > Project Settings > API bölümünden alıp buraya yapıştırın
const SUPABASE_URL = "https://afyqrcuaccqfwforzrws.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_DWYcNM6sMlSTuhqLE0J7Yg_fcs3eFeb";   // "service_role" anahtarını ASLA koymayın
// <<<
// >>> Gizlilik metninde görünecek bilgiler
const SORUMLU_AD = "[Ad Soyad]";
const ILETISIM = "[iletişim e-postası]";
// <<<
const ASSETS = {
 "Altın":{ALTIN_GRAM:["Gram altın","gr"],ALTIN_CEYREK:["Çeyrek altın","adet"],ALTIN_YARIM:["Yarım altın","adet"],ALTIN_TAM:["Tam altın","adet"],ALTIN_CUMHURIYET:["Cumhuriyet altını","adet"],ALTIN_22:["22 ayar altın","gr"],ALTIN_24:["24 ayar altın","gr"]},
 "Döviz":{USD:["Amerikan Doları","$"],EUR:["Euro","€"],GBP:["İngiliz Sterlini","£"],CHF:["İsviçre Frangı","CHF"]},
 "Diğer":{TL_NAKIT:["TL nakit birikim","TL"],MEVDUAT:["Vadeli mevduat","TL"],FON:["Fon","adet"],HISSE:["Hisse senedi","adet"],BES:["BES","adet"],GAYRIMENKUL:["Gayrimenkul","adet"],DIGER:["Diğer yatırımlar","adet"]}};
const ASSET = Object.assign({}, ...Object.values(ASSETS));
const TYPES = {gelir:"Gelir",gider:"Gider",transfer:"Transfer",birikim_al:"Birikim alımı",birikim_sat:"Birikim satışı"};
const TZ = "Europe/Istanbul";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let hidden=false; try{hidden=localStorage.getItem("gizli_baslat")==="1"||localStorage.getItem("gizli")==="1"}catch{}
const tl = n => hidden?"₺ ••••":new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"}).format(n || 0);
const nq = v => hidden?"•••":num(v);
const num = n => new Intl.NumberFormat("tr-TR",{maximumFractionDigits:6}).format(n);
const day = d => new Date(d).toLocaleDateString("en-CA",{timeZone:TZ});        // YYYY-MM-DD
const nowLocal = () => new Date().toLocaleString("sv-SE",{timeZone:TZ}).slice(0,16).replace(" ","T");
const parseNum = s => { s=String(s).trim(); if(s.includes(",")) s=s.replace(/\./g,"").replace(",","."); else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,""); return Number(s); };

// ---------- Saf hesaplamalar ----------
function debtAssetTx(){ // altın/döviz borç hareketleri birikimi değiştirir (kâr/zarar yaratmaz)
  const out=[]; (S.debts||[]).forEach(d=>{ if(!d.asset_code) return; const lend=d.direction==="verdim";
    out.push({asset_code:d.asset_code,type:lend?"birikim_sat":"birikim_al",_d:lend,quantity:+d.amount,amount_try:+d.cost_try,occurred_at:d.created_at});
    (S.dmoves||[]).filter(m=>m.debt_id===d.id).forEach(m=>out.push({asset_code:d.asset_code,type:lend?"birikim_al":"birikim_sat",_d:!lend,quantity:+m.amount,amount_try:+m.cost_try,occurred_at:m.occurred_at})); });
  return out; }
function holdings(tx){ // ortalama maliyet yöntemi
  const h={};
  [...tx,...debtAssetTx()].filter(t=>!t.voided_at && t.asset_code)
   .sort((a,b)=>new Date(a.occurred_at)-new Date(b.occurred_at) || (a.type==="birikim_sat")-(b.type==="birikim_sat"))
   .forEach(t=>{ const a = h[t.asset_code] ||= {qty:0,cost:0,realized:0}; const q=+t.quantity, v=+t.amount_try;
     if(t.type==="birikim_al"){a.qty+=q;a.cost+=v}
     else if(t._d){a.qty-=q;a.cost-=v; if(a.qty<1e-9){a.qty=0;a.cost=0}}
     else{const c=a.cost*q/a.qty; a.qty-=q; a.cost-=c; a.realized+=v-c; if(a.qty<1e-9){a.qty=0;a.cost=0}}});
  return h;
}
function totals(tx, from="0000", to="9999"){ // transfer ve birikim satışı gelir/gider sayılmaz
  const r={gelir:0,gider:0,birikim:0};
  tx.forEach(t=>{ const d=day(t.occurred_at); if(t.voided_at||d<from||d>to) return;
    if(t.type==="gelir") r.gelir+=+t.amount_try;
    if(t.type==="gider") r.gider+=+t.amount_try;
    if(t.type==="birikim_al") r.birikim+=+t.amount_try;
    if(t.type==="birikim_sat") r.birikim-=+t.amount_try; });
  return r;
}
function range(key){
  const [y,m,d]=day(new Date()).split("-").map(Number);
  const iso=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
  const M=m-1, today=iso(y,M,d), wd=(new Date(today).getUTCDay()+6)%7;
  return {bugun:[today,today], hafta:[iso(y,M,d-wd),iso(y,M,d-wd+6)], ay:[iso(y,M,1),iso(y,M+1,0)],
    gecenay:[iso(y,M-1,1),iso(y,M,0)], son3:[iso(y,M-2,1),iso(y,M+1,0)], son6:[iso(y,M-5,1),iso(y,M+1,0)],
    yil:[iso(y,0,1),iso(y,11,31)], gecenyil:[iso(y-1,0,1),iso(y-1,11,31)], tum:["0000","9999"]}[key];
}

// ---------- Veri ----------
let editingCard=null, recovering=false, editing=null, db, user, S={}, page="ana", filter={p:"ay",from:"",to:""};
const say = m => { const e=$("#msg"); e.textContent=m; e.style.display="block"; setTimeout(()=>e.style.display="none",4000); };
const must = ({data,error}) => { if(error) throw error; return data; };
async function all(table, order){ let out=[];
  for(let i=0;;i+=1000){ const d=must(await db.from(table).select("*").eq("budget_id",S.budget.id).order(order,{ascending:false}).order("id").range(i,i+999)); out=out.concat(d); if(d.length<1000) return out; } }
async function load(){
  S.profile = must(await db.from("profiles").select("*").eq("id",user.id).single());
  S.budgets = must(await db.from("budgets").select("*").order("created_at"));
  if(!S.budgets.length) return onboarding();
  let saved; try{saved=localStorage.getItem("butce")}catch{}
  S.budget = S.budgets.find(b=>b.id===saved) || S.budgets[0];
  const g = await db.from("goals").select("*").eq("budget_id",S.budget.id).order("created_at"); // tablo yoksa uygulama yine açılır
  S.goals = g.error ? null : g.data;
  const rc = await db.from("recurring").select("*").eq("budget_id",S.budget.id).order("next_date");
  S.recurring = rc.error ? null : rc.data;
  S.avatar = S.profile.avatar_path ? await signed(S.profile.avatar_path).catch(()=>null) : null;
  const dd = await db.from("debts").select("*").eq("budget_id",S.budget.id).order("created_at",{ascending:false});
  const dm = await db.from("debt_moves").select("*").eq("budget_id",S.budget.id);
  S.debts = (dd.error||dm.error) ? null : dd.data; S.dmoves = dm.error ? [] : dm.data;
  const ci = await db.from("accounts").select("*").eq("budget_id",S.budget.id);
  S.cards = ci.data || [];
  [S.tx,S.cats,S.acc,S.prices] = await Promise.all([all("transactions","occurred_at"),all("categories","name"),all("account_balances","name"),all("asset_prices","priced_at")]);
  S.acc = S.acc.filter(a=>!S.cards.find(c=>c.id===a.id)?.archived);
  render();
}
const trErr=m=>/rate limit|too many|security purposes/i.test(m||"")?"Çok fazla deneme yapıldı. Biraz bekleyip (yaklaşık 1 saat) tekrar dene.":/invalid login/i.test(m||"")?"E-posta ya da şifre hatalı.":/same password|different from the old/i.test(m||"")?"Yeni şifre eskisiyle aynı olamaz.":/expired|invalid.*(link|token)|otp/i.test(m||"")?"Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Giriş ekranından yeniden \"Şifremi unuttum\"a bas.":(m||"Bir hata oluştu");
const run = async fn => { try{ await fn() }catch(e){ say(trErr(e.message)) } };
const form = (id, fn) => { const f=$(id); f.onsubmit=e=>{ e.preventDefault(); const b=f.querySelector("button:not([type=button])"); b.disabled=true;
  run(()=>fn(Object.fromEntries(new FormData(f)))).finally(()=>b.disabled=false); }; };

// ---------- Gizlilik ve hesap silme ----------
function privacyScreen(){
  $("#nav").hidden=true; $("#tools").hidden=true; $("#fab").hidden=true;
  $("#app").innerHTML=`<h1>Bütçe Yönetim KOÇ'u · Gizlilik ve Aydınlatma Metni</h1><div class="card">
  <p class="mut">Taslak · Son güncelleme: Aralık 2026</p>
  <h2>Veri sorumlusu</h2><p>${esc(SORUMLU_AD)} · ${esc(ILETISIM)}</p>
  <h2>İşlenen veriler</h2><p>Ad, soyad, e-posta, isteğe bağlı profil fotoğrafı; girdiğiniz gelir, gider, birikim, kart, hedef ve limit kayıtları; yüklediğiniz fiş ve faturalar; oturum ve güvenlik kayıtları.</p>
  <h2>Amaç ve hukuki sebep</h2><p>Hesabınızı açmak ve bütçe takibi hizmetini sunmak (KVKK m.5/2-c, sözleşmenin kurulması ve ifası); hizmetin güvenliğini sağlamak (m.5/2-f, meşru menfaat). Veriler reklam için kullanılmaz ve satılmaz.</p>
  <p>Fiş ve açıklamalara sağlık bilgisi gibi özel nitelikli veriler yazmamanızı öneririz.</p>
  <h2>Toplama yöntemi</h2><p>Uygulamaya sizin girdiğiniz bilgiler ve oturum sırasında otomatik oluşan teknik kayıtlar.</p>
  <h2>Aktarım</h2><p>Veriler, yurt dışındaki sunucularda hizmet veren Supabase (veritabanı ve dosyalar), GitHub Pages (uygulama yayını) ve doğrulama e-postaları için Google (Gmail) altyapısında işlenir. Uygulama yöneticisi, teknik bakım sırasında kayıtlara erişebilir.</p>
  <h2>Saklama ve silme</h2><p>Veriler hesabınız açık kaldığı sürece saklanır. <b>Profil &gt; Hesabımı sil</b> ile hesabınız, kayıtlarınız ve dosyalarınız silinir; hizmet sağlayıcıların yedeklerinden silinmesi ek süre alabilir.</p>
  <h2>Hesap silme talebi</h2><p>Bu sayfadaki uygulama bağlantısından giriş yapıp Profil bölümünden hesabınızı silebilirsiniz. Giriş yapamıyorsanız ${esc(ILETISIM)} adresine kayıtlı e-postanızdan yazın.</p>
  <h2>Haklarınız (KVKK m.11)</h2><p>Verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltme, silme, aktarılan tarafları öğrenme, itiraz etme ve zararın giderilmesini isteme haklarına sahipsiniz. Başvurularınızı ${esc(ILETISIM)} adresine iletebilirsiniz.</p></div>
  <button id="back">Uygulamaya dön</button>`;
  $("#back").onclick=()=>{location.href=location.pathname};
}
async function deleteAccount(){
  if(prompt("Tüm kayıtlarınız kalıcı olarak silinecek ve geri getirilemeyecek. Onaylamak için SİL yazın.")?.trim().toLocaleUpperCase("tr")!=="SİL") return;
  for(;;){ const files=must(await db.storage.from("belgeler").list(user.id,{limit:100})); if(!files.length) break;
    const gone=must(await db.storage.from("belgeler").remove(files.map(f=>`${user.id}/${f.name}`))); if(!gone.length) throw new Error("Dosyalar silinemedi, tekrar deneyin."); }
  must(await db.rpc("delete_account"));
  await db.auth.signOut({scope:"local"}); say("Hesabınız silindi.");
}

// ---------- Giriş ----------
function authScreen(){
  $("#nav").hidden=true; $("#tools").hidden=true; $("#fab").hidden=true;
  $("#app").innerHTML=`<h1>Bütçe Yönetim KOÇ'u</h1><form id="f" class="card">
  <label>E-posta</label><input name="email" type="email" required>
  <label>Şifre (en az 8 karakter)</label><input name="password" type="password" minlength="8" required>
  <p><button>Giriş yap</button></p><p><button type="button" class="alt" id="forgot">Şifremi unuttum</button></p>
  <details><summary>Hesabım yok</summary><label>Ad</label><input name="first_name"><label>Soyad</label><input name="last_name">
  <p><label><input type="checkbox" id="read" style="width:auto"> <a href="#gizlilik" target="_blank">Gizlilik ve aydınlatma metnini</a> okudum.</label></p>
  <p><button type="button" class="alt" id="up">Kayıt ol</button></p></details></form>`;
  form("#f", async v=>must(await db.auth.signInWithPassword({email:v.email,password:v.password})));
  $("#forgot").onclick=()=>run(async()=>{const email=$("#f").email.value.trim(); if(!email) return say("Önce e-posta adresini yaz.");
    must(await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname})); say("Bu adres kayıtlıysa şifre sıfırlama bağlantısı gönderildi. E-postanı ve spam (gereksiz) klasörünü kontrol et.");});
  $("#up").onclick=()=>run(async()=>{ const f=$("#f"); if(!f.reportValidity()) return; if(!$("#read").checked) return say("Kayıt için aydınlatma metnini okuduğunuzu işaretleyin."); const v=Object.fromEntries(new FormData(f));
    const d=must(await db.auth.signUp({email:v.email,password:v.password,options:{data:{first_name:v.first_name,last_name:v.last_name}}}));
    if(!d.session) say("E-postanıza gelen onay bağlantısına tıklayıp giriş yapın."); });
}
function onboarding(){
  $("#nav").hidden=true; $("#tools").hidden=true; $("#fab").hidden=true;
  $("#app").innerHTML=`<h1>Kullanım amacınız nedir?</h1><form id="f" class="card">
  <label>Kullanım modu</label><select name="mode"><option value="aile">Aile / Kişisel Bütçe</option><option value="sirket">Şirket / İşletme Bütçesi</option></select>
  <label>Bütçe adı</label><input name="name" required><p><button>Başla</button></p></form>`;
  form("#f", async v=>{ must(await db.rpc("create_budget",{p_name:v.name,p_mode:v.mode})); await load(); });
}

// ---------- Ekranlar ----------
const opts = (list, sel) => list.map(([v,l])=>`<option value="${esc(v)}" ${v===sel?"selected":""}>${esc(l)}</option>`).join("");
const accOpts = (card=true) => opts(S.acc.filter(a=>card||a.type!=="kredi_karti").map(a=>[a.id,`${a.name} (${tl(a.balance)})`]));
const catName = id => S.cats.find(c=>c.id===id)?.name || "";
const stat = (t,v,c="") => `<div class="card ${c}"><div class="mut">${t}</div><div class="big ${c}">${v}</div></div>`;
