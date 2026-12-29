// <SCHOOL_NAME> 作業拍照上傳 — Cloudflare Worker + KV
// 老師/學生：掃 QR 開網頁 → 拍照上傳（免登入、免填資料）→ 拿到取件碼 → 同頁等報告下載
// <ASSISTANT_NAME>（admin，帶 X-Admin-Secret）：拉待批改清單與照片 → 批改 → 回傳紅筆批改照片
const TTL = 60 * 60 * 24 * 60; // 60 天
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeCode() {
  let s = "";
  const buf = new Uint8Array(6);
  crypto.getRandomValues(buf);
  for (const b of buf) s += CODE_CHARS[b % CODE_CHARS.length];
  return s;
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}
async function getSub(env, code) {
  const raw = await env.KV.get("sub:" + code);
  return raw ? JSON.parse(raw) : null;
}
async function putSub(env, sub) {
  await env.KV.put("sub:" + sub.code, JSON.stringify(sub), { expirationTtl: TTL });
}

const PAGE = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title><SCHOOL_NAME> 作業拍照上傳</title>
<style>
body{font-family:system-ui,"Noto Sans TC",sans-serif;margin:0;background:#f6f7fb;color:#1c2333}
.wrap{max-width:560px;margin:0 auto;padding:24px 18px 48px}
h1{font-size:26px;margin:8px 0 4px}.sub{color:#5a6478;margin:0 0 24px}
.big{display:block;width:100%;padding:26px 16px;font-size:24px;font-weight:700;border:0;border-radius:18px;background:#2f6fed;color:#fff;cursor:pointer}
.big:disabled{background:#9db9ea}
.ghost{background:#fff;color:#2f6fed;border:2px solid #2f6fed;margin-top:14px;font-size:18px;padding:16px}
.card{background:#fff;border-radius:18px;padding:20px;margin-top:20px;box-shadow:0 2px 10px rgba(20,30,60,.08)}
.code{font-size:44px;font-weight:800;letter-spacing:6px;text-align:center;margin:6px 0}
.thumbs{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.thumbs img{width:84px;height:112px;object-fit:cover;border-radius:10px}
input[type=text]{width:100%;box-sizing:border-box;font-size:22px;letter-spacing:4px;text-transform:uppercase;padding:14px;border:2px solid #ccd4e4;border-radius:12px;text-align:center}
a.dl{display:block;text-align:center;background:#1d9d63;color:#fff;font-weight:700;font-size:20px;padding:18px;border-radius:14px;text-decoration:none;margin-top:14px}
.note{color:#5a6478;font-size:14px;line-height:1.6}
#msg{margin-top:14px;font-size:16px}
</style></head><body><div class="wrap">
<h1>作業拍照上傳</h1><p class="sub"><SCHOOL_NAME>・不用登入、不用填資料，拍照上傳就好</p>
<div class="card" style="margin-bottom:14px">
<div class="note" style="margin-bottom:8px">今天的考卷（可選，不選也可以，<ASSISTANT_NAME>會自動辨識）：</div>
<select id="exam" style="width:100%;padding:14px;font-size:17px;border:2px solid #d5dbe7;border-radius:12px;background:#fff">
<option value="">自動辨識（不用選）</option>
</select>
</div>
<button class="big" id="shoot">📷 拍照上傳作業</button>
<input type="file" id="file" accept="image/*" capture="environment" multiple hidden>
<div class="thumbs" id="thumbs"></div>
<button class="big ghost" id="more" hidden>＋ 再拍下一頁</button>
<button class="big" id="send" hidden style="margin-top:14px;background:#1d9d63">送出批改</button>
<div id="msg"></div>
<div class="card" id="result" hidden>
<div class="note" style="text-align:center">你的取件碼（按一下複製）</div>
<div class="code" id="code" title="按一下複製取件碼" style="cursor:pointer;-webkit-user-select:all;user-select:all"></div>
<div class="note" id="copyMsg" style="text-align:center;min-height:20px"></div>
<div class="note" id="status" style="text-align:center">已收到，批改中…這一頁先不要關，或之後回來輸入取件碼下載報告。</div>
<button class="big" id="notify" style="margin-top:14px;background:#e8590c">🔔 通知<ASSISTANT_NAME>來批改</button>
<div class="note" id="detail" style="margin-top:10px"></div>
<div id="reportImgs"></div>
<button class="big ghost" id="showOrig" hidden style="margin-top:14px">👀 看學生原卷照片</button>
<div id="origImgs"></div>
<a class="dl" id="dl" hidden>⬇ 下載批改好的照片（存到相簿）</a>
<a class="dl" id="dlOrig" hidden style="background:#3b5bdb">⬇ 下載學生原卷照片（存到相簿）</a>
<div class="note" id="dlMsg" style="text-align:center;min-height:20px"></div>
</div>
<div class="card">
<div class="note" style="margin-bottom:10px">已經有取件碼？輸入後下載報告：</div>
<input type="text" id="lookup" maxlength="6" placeholder="取件碼">
<button class="big ghost" id="lookupBtn">查詢報告</button>
<div id="lookupMsg"></div>
</div>
<p class="note">小提醒：整頁拍進去、光線充足、字跡清楚，批改會更準。沒寫名字也沒關係，報告用取件碼領取。</p>
</div><script>
const $=id=>document.getElementById(id);
let imgs=[];
fetch('/api/exams').then(r=>r.json()).then(j=>{(j.exams||[]).forEach(name=>{
const o=document.createElement('option');o.value=name;o.textContent=name;$('exam').appendChild(o);});}).catch(()=>{});
function compress(file){return new Promise((res,rej)=>{const img=new Image();
img.onload=()=>{const max=1800;let w=img.width,h=img.height;
if(Math.max(w,h)>max){const r=max/Math.max(w,h);w=Math.round(w*r);h=Math.round(h*r);}
const c=document.createElement('canvas');c.width=w;c.height=h;
c.getContext('2d').drawImage(img,0,0,w,h);res(c.toDataURL('image/jpeg',0.82));};
img.onerror=rej;img.src=URL.createObjectURL(file);});}
$('shoot').onclick=()=>$('file').click();
$('more').onclick=()=>$('file').click();
$('file').onchange=async e=>{for(const f of e.target.files){if(imgs.length>=10)break;
const d=await compress(f);imgs.push(d);
const t=document.createElement('img');t.src=d;$('thumbs').appendChild(t);}
e.target.value='';$('more').hidden=false;$('send').hidden=false;
$('msg').textContent='已拍 '+imgs.length+' 頁，拍完按「送出批改」。';};
let pollTimer=null;
function watch(code){clearInterval(pollTimer);
const check=async()=>{try{const r=await fetch('/api/status?code='+code);
const j=await r.json();
if(j.status==='done'){$('status').textContent='批改完成！'+(j.title?'（'+j.title+'）':'');
const box=$('reportImgs');box.innerHTML='';
for(let i=0;i<(j.reportPages||1);i++){const img=document.createElement('img');
img.src='/api/report?code='+code+'&i='+i;img.style.width='100%';img.style.borderRadius='12px';img.style.marginTop='12px';box.appendChild(img);}
$('detail').textContent=j.note?('批改重點：'+j.note):'';
const dl=$('dl');dl.dataset.code=code;dl.dataset.pages=j.reportPages||1;dl.hidden=false;
const so=$('showOrig');so.dataset.code=code;so.dataset.pages=j.pages||0;so.hidden=!(j.pages>0);
const dlo=$('dlOrig');dlo.dataset.code=code;dlo.dataset.pages=j.pages||0;dlo.hidden=!(j.pages>0);
clearInterval(pollTimer);}
else if(j.status==='unknown'){$('status').textContent='找不到這個取件碼，請確認後再試。';clearInterval(pollTimer);}
}catch(e){}};
check();pollTimer=setInterval(check,20000);}
$('send').onclick=async()=>{$('send').disabled=true;$('msg').textContent='上傳中…';
try{const r=await fetch('/api/upload',{method:'POST',headers:{'content-type':'application/json'},
body:JSON.stringify({images:imgs,exam:$('exam').value})});const j=await r.json();
if(!j.code)throw new Error(j.error||'上傳失敗');
$('result').hidden=false;$('code').textContent=j.code;curCode=j.code;
$('msg').textContent='上傳成功！';imgs=[];$('thumbs').innerHTML='';
$('more').hidden=true;$('send').hidden=true;$('send').disabled=false;
window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});watch(j.code);
}catch(e){$('msg').textContent='上傳失敗，請檢查網路後再按一次送出。';$('send').disabled=false;}};
let curCode='';
$('notify').onclick=async()=>{if(!curCode)return;$('notify').disabled=true;
try{await fetch('/api/notify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:curCode})});
$('notify').textContent='✅ 已通知<ASSISTANT_NAME>，批改中…';}catch(e){$('notify').disabled=false;}};
async function savePhotos(kind,code,pages,prefix){$('dlMsg').textContent='準備照片中…';
try{const files=[];
for(let i=0;i<pages;i++){const r=await fetch('/api/'+kind+'?code='+code+'&i='+i);const b=await r.blob();
files.push(new File([b],prefix+'-'+code+'-'+(i+1)+'.jpg',{type:'image/jpeg'}));}
if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:prefix+'照片'});
$('dlMsg').textContent='在分享選單選「儲存影像」就存到相簿了。';}
else{for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();
await new Promise(r=>setTimeout(r,600));}$('dlMsg').textContent='已下載到手機。';}}
catch(err){if(err&&err.name==='AbortError'){$('dlMsg').textContent='';}
else{$('dlMsg').textContent='下載失敗，請長按照片選「儲存影像」。';}}}
$('showOrig').onclick=()=>{const code=$('showOrig').dataset.code;const pages=parseInt($('showOrig').dataset.pages||'0');
const box=$('origImgs');if(box.innerHTML){box.innerHTML='';$('showOrig').textContent='👀 看學生原卷照片';return;}
for(let i=0;i<pages;i++){const img=document.createElement('img');
img.src='/api/original?code='+code+'&i='+i;img.style.width='100%';img.style.borderRadius='12px';img.style.marginTop='12px';box.appendChild(img);}
$('showOrig').textContent='收起原卷照片';};
$('dlOrig').onclick=e=>{e.preventDefault();savePhotos('original',$('dlOrig').dataset.code,parseInt($('dlOrig').dataset.pages||'1'),'原卷');};
$('dl').onclick=async(e)=>{e.preventDefault();const code=$('dl').dataset.code;const pages=parseInt($('dl').dataset.pages||'1');
$('dlMsg').textContent='準備照片中…';
try{const files=[];
for(let i=0;i<pages;i++){const r=await fetch('/api/report?code='+code+'&i='+i);const b=await r.blob();
files.push(new File([b],'批改-'+code+'-'+(i+1)+'.jpg',{type:'image/jpeg'}));}
if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:'紅筆批改照片'});
$('dlMsg').textContent='在分享選單選「儲存影像」就存到相簿了。';}
else{for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();
await new Promise(r=>setTimeout(r,600));}$('dlMsg').textContent='已下載到手機。';}}
catch(err){if(err&&err.name==='AbortError'){$('dlMsg').textContent='';}
else{$('dlMsg').textContent='下載失敗，請長按上面的照片選「儲存影像」。';}}};
$('code').onclick=async()=>{const c=$('code').textContent.trim();if(!c)return;
try{await navigator.clipboard.writeText(c);$('copyMsg').textContent='✓ 取件碼已複製：'+c;}
catch(e){const r=document.createRange();r.selectNodeContents($('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
try{document.execCommand('copy');$('copyMsg').textContent='✓ 取件碼已複製：'+c;}catch(_){$('copyMsg').textContent='請長按取件碼複製。';}}};
$('lookupBtn').onclick=()=>{const code=$('lookup').value.trim().toUpperCase();
if(code.length!==6){$('lookupMsg').textContent='取件碼是 6 個字。';return;}
$('result').hidden=false;$('code').textContent=code;curCode=code;$('dl').hidden=true;
$('status').textContent='查詢中…';watch(code);};
</script></body></html>`;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (path === "/" && req.method === "GET")
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });

    if (path === "/api/upload" && req.method === "POST") {
      let body;
      try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
      const images = Array.isArray(body.images) ? body.images.slice(0, 10) : [];
      if (!images.length) return json({ error: "沒有照片" }, 400);
      for (const d of images) {
        if (typeof d !== "string" || !d.startsWith("data:image/") || d.length > 3_000_000)
          return json({ error: "照片格式或大小不符" }, 400);
      }
      let code = makeCode();
      while (await getSub(env, code)) code = makeCode();
      for (let i = 0; i < images.length; i++)
        await env.KV.put(`img:${code}:${i}`, images[i], { expirationTtl: TTL });
      await putSub(env, { code, created: new Date().toISOString(), pages: images.length, status: "pending", title: "", exam: String(body.exam || "").slice(0, 100) });
      return json({ code });
    }

    if (path === "/api/notify" && req.method === "POST") {
      let body;
      try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
      const sub = await getSub(env, String(body.code || "").toUpperCase());
      if (!sub) return json({ error: "unknown code" }, 404);
      sub.notified = true; sub.notifiedAt = new Date().toISOString();
      await putSub(env, sub);
      return json({ ok: true });
    }

    if (path === "/api/status" && req.method === "GET") {
      const sub = await getSub(env, (url.searchParams.get("code") || "").toUpperCase());
      if (!sub) return json({ status: "unknown" });
      return json({ status: sub.status, title: sub.title || "", reportPages: sub.reportPages || 0, pages: sub.pages || 0, note: sub.note || "", exam: sub.exam || "", created: sub.created || "" });
    }

    if (path === "/api/original" && req.method === "GET") {
      const code = (url.searchParams.get("code") || "").toUpperCase();
      const i = parseInt(url.searchParams.get("i") || "0");
      const dataUrl = await env.KV.get(`img:${code}:${i}`);
      if (!dataUrl) return json({ error: "not found" }, 404);
      const b64 = dataUrl.split(",")[1] || "";
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const headers = { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" };
      if (url.searchParams.get("dl")) headers["content-disposition"] = `attachment; filename="original-${code}-${i + 1}.jpg"`;
      return new Response(bytes, { headers });
    }
    if (path === "/api/report" && req.method === "GET") {
      const code = (url.searchParams.get("code") || "").toUpperCase();
      const sub = await getSub(env, code);
      if (!sub || sub.status !== "done") return new Response("報告還沒好", { status: 404 });
      const i = parseInt(url.searchParams.get("i") || "0", 10) || 0;
      const dataUrl = await env.KV.get(`reportimg:${code}:${i}`);
      if (!dataUrl) return new Response("報告不存在", { status: 404 });
      const b64 = dataUrl.split(",")[1] || "";
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const headers = { "content-type": "image/jpeg" };
      if (url.searchParams.get("dl")) headers["content-disposition"] = `attachment; filename="graded-${code}-${i + 1}.jpg"`;
      return new Response(bin, { headers });
    }

    // 考卷清單（新傳的在上面，保留 10 天由<ASSISTANT_NAME>維護；老師可選，不選則自動辨識表頭）
    if (path === "/api/exams" && req.method === "GET") {
      const raw = await env.KV.get("exams:list");
      return json({ exams: raw ? JSON.parse(raw) : [] });
    }

    // 公開的輕量訊號：只回傳待批改數量與最新通知時間，不含任何學生資料，供<ASSISTANT_NAME>即時偵測
    if (path === "/api/ping" && req.method === "GET") {
      const list = await env.KV.list({ prefix: "sub:" });
      let pending = 0, latest = "";
      for (const k of list.keys) {
        const sub = await getSub(env, k.name.slice(4));
        if (sub && sub.status === "pending") {
          pending++;
          const t = sub.notifiedAt || sub.created || "";
          if (t > latest) latest = t;
        }
      }
      return json({ pending, latest });
    }

    // ---- admin（<ASSISTANT_NAME>專用）----
    if (path.startsWith("/api/admin/")) {
      if (req.headers.get("x-admin-secret") !== env.ADMIN_SECRET)
        return json({ error: "unauthorized" }, 401);
      if (path === "/api/admin/pending" && req.method === "GET") {
        const list = await env.KV.list({ prefix: "sub:" });
        const subs = [];
        for (const k of list.keys) {
          const sub = await getSub(env, k.name.slice(4));
          if (sub && sub.status === "pending") subs.push(sub);
        }
        subs.sort((a, b) => a.created.localeCompare(b.created));
        return json({ pending: subs });
      }
      if (path === "/api/admin/submission" && req.method === "GET") {
        const code = (url.searchParams.get("code") || "").toUpperCase();
        const sub = await getSub(env, code);
        if (!sub) return json({ error: "not found" }, 404);
        const images = [];
        for (let i = 0; i < sub.pages; i++) images.push(await env.KV.get(`img:${code}:${i}`));
        return json({ ...sub, images });
      }
      if (path === "/api/admin/report" && req.method === "POST") {
        const body = await req.json();
        const code = (body.code || "").toUpperCase();
        const sub = await getSub(env, code);
        if (!sub) return json({ error: "not found" }, 404);
        const images = Array.isArray(body.images) ? body.images.slice(0, 10) : [];
        if (!images.length) return json({ error: "沒有批改照片" }, 400);
        for (const d of images)
          if (typeof d !== "string" || !d.startsWith("data:image/") || d.length > 6_000_000)
            return json({ error: "照片不符" }, 400);
        for (let i = 0; i < images.length; i++)
          await env.KV.put(`reportimg:${code}:${i}`, images[i], { expirationTtl: TTL });
        sub.status = "done"; sub.title = body.title || ""; sub.reportPages = images.length;
        sub.doneAt = new Date().toISOString();
        await putSub(env, sub);
        return json({ ok: true });
      }
      if (path === "/api/admin/exams" && req.method === "POST") {
        const body = await req.json();
        const exams = Array.isArray(body.exams) ? body.exams.slice(0, 20).map(s => String(s).slice(0, 100)) : [];
        await env.KV.put("exams:list", JSON.stringify(exams));
        return json({ ok: true, exams });
      }
      if (path === "/api/admin/note" && req.method === "POST") {
        const body = await req.json();
        const sub = await getSub(env, (body.code || "").toUpperCase());
        if (!sub) return json({ error: "not found" }, 404);
        sub.note = body.note || ""; await putSub(env, sub);
        return json({ ok: true });
      }
    }
    return new Response("not found", { status: 404 });
  }
};
