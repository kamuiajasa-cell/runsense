/* Huawei OCR importer v2 */
(function(){
"use strict";
const K="runsense_huawei_plans_v1",q=s=>document.querySelector(s);let files=[],texts=[];
const esc=s=>String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const load=()=>{try{return JSON.parse(localStorage.getItem(K)||"[]")}catch(e){return[]}};
const put=a=>localStorage.setItem(K,JSON.stringify(a));
function parse(t){
 t=String(t||"").replace(/[–—]/g,"-").replace(/\s+/g," ");
 const ds=[...t.matchAll(/Durasi\s*(\d+)\s*(?:mnt|menit|min)\b/gi)].map(m=>+m[1]);
 const z=t.match(/Zona\s*(\d)\s*(\d{2,3})\s*-\s*(\d{2,3})\s*bpm/i);
 const hr=z?{zone:+z[1],hrMin:+z[2],hrMax:+z[3]}:{zone:null,hrMin:null,hrMax:null};
 if(/berlari\s*\/\s*berjalan/i.test(t)||(/\d+\s*set/i.test(t)&&/berlari/i.test(t)&&/berjalan kaki/i.test(t))){
  return {name:"Berlari/Berjalan",kind:"interval",sets:+((t.match(/(\d+)\s*set/i)||[])[1]||1),warmup:{type:"walk",minutes:ds[0]||5},work:Object.assign({type:"run",minutes:ds[1]||5},hr),recovery:{type:"walk",minutes:ds[2]||1},cooldown:{type:"walk",minutes:ds[3]||5}};
 }
 if(/lari mudah|berlari/i.test(t))return {name:/lari mudah/i.test(t)?"Lari mudah":"Berlari",kind:"steady",steps:[Object.assign({type:"run",minutes:ds[0]||20},hr)]};
 if(/berjalan kaki/i.test(t)&&ds.length)return {name:"Jalan kaki",kind:"steady",steps:[{type:"walk",minutes:ds[0]}]};
 return null;
}
function duration(s){return s.kind==="interval"?s.warmup.minutes+s.sets*(s.work.minutes+s.recovery.minutes)+s.cooldown.minutes:(s.steps||[]).reduce((a,x)=>a+x.minutes,0)}
function render(){
 const el=q("#hwSaved");if(!el)return;const a=load();
 el.innerHTML=a.length?a.slice().reverse().map(p=>'<div class="hw-session"><b>'+esc(p.title||"Program Huawei")+'</b><div class="hw-muted">'+esc(p.summary||"")+'</div>'+(p.sessions||[]).map(s=>'<div class="hw-muted">'+esc(s.date||"Tanggal belum diatur")+' · '+esc(s.name)+' · '+duration(s)+' menit</div>').join("")+'</div>').join(""):"Belum ada rencana Huawei tersimpan.";
}
function init(){
 const css=document.createElement("style");css.textContent="#screen-huawei .hw-card{background:var(--card);border:1px solid var(--card-border);border-radius:18px;padding:15px;margin:0 0 12px}#screen-huawei .hw-muted{color:var(--grey);font-size:12px;line-height:1.5}#screen-huawei .hw-btn{border:0;border-radius:13px;padding:12px 15px;background:var(--primary);color:#111;font-weight:700;width:100%;margin-top:9px}#screen-huawei input,#screen-huawei textarea{box-sizing:border-box;max-width:100%}#screen-huawei input[type=date],#screen-huawei input[type=text],#screen-huawei textarea{width:100%;padding:10px;border:1px solid var(--card-border);border-radius:10px;background:var(--bg);color:var(--tx);margin:6px 0}#screen-huawei .hw-session{border-top:1px solid var(--card-border);padding:10px 0;font-size:13px}";document.head.append(css);
 const nav=document.querySelector("nav"),app=document.querySelector(".app");
 if(nav&&!document.querySelector('[data-screen="huawei"]')){const b=document.createElement("button");b.className="nav-item";b.dataset.screen="huawei";b.textContent="Rencana";b.onclick=()=>window.showScreen("huawei");nav.insertBefore(b,nav.lastElementChild)}
 if(!q("#screen-huawei")&&app){const s=document.createElement("section");s.id="screen-huawei";s.className="screen";s.innerHTML='<div class="content"><div class="eyebrow">PROGRAM LATIHAN HUAWEI</div><h2>Rencana &amp; Evaluasi</h2><p class="hw-muted">Impor screenshot program dan detail sesi. Setiap gambar dibaca terpisah agar beberapa latihan tidak tercampur.</p><div class="hw-card"><b>Impor screenshot</b><input id="hwFiles" type="file" accept="image/*" multiple><div id="hwStatus" class="hw-muted">Belum ada gambar.</div><button id="hwRead" class="hw-btn">Baca screenshot</button></div><div class="hw-card" id="hwReview" hidden><b>Periksa sesi</b><div id="hwParsed"></div><label class="hw-muted">Teks OCR</label><textarea id="hwRaw"></textarea><label class="hw-muted">Catatan program mingguan</label><textarea id="hwProgram"></textarea><button id="hwSave" class="hw-btn">Konfirmasi dan simpan</button></div><div class="hw-card"><b>Rencana tersimpan</b><div id="hwSaved"></div></div><div class="hw-card"><b>Evaluasi aktual</b><p class="hw-muted">Bandingkan sesi dengan stream aktivitas Intervals.icu.</p><button id="hwSync" class="hw-btn">Sinkronkan dan evaluasi</button><div id="hwEvaluation" class="hw-muted">Belum dievaluasi.</div></div></div>';app.insertBefore(s,nav||null)}
 q("#hwFiles").onchange=()=>{files=[...q("#hwFiles").files];q("#hwStatus").textContent=files.length+" screenshot dipilih."};
 q("#hwRead").onclick=async()=>{if(!files.length)return;const b=q("#hwRead");b.disabled=true;try{if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";s.onload=ok;s.onerror=no;document.head.append(s)});texts=[];for(let i=0;i<files.length;i++){q("#hwStatus").textContent="Membaca gambar "+(i+1)+"/"+files.length;const r=await Tesseract.recognize(files[i],"ind+eng");texts.push(r.data.text)}q("#hwRaw").value=texts.map((t,i)=>"--- GAMBAR "+(i+1)+" ---\n"+t).join("\n\n");q("#hwReview").hidden=false;const html=texts.map((t,i)=>{const s=parse(t);return s?'<div class="hw-session" data-i="'+i+'"><b>'+esc(s.name)+'</b><label class="hw-muted">Nama sesi</label><input data-name value="'+esc(s.name)+'"><label class="hw-muted">Tanggal sesi</label><input type="date" data-date><div class="hw-muted">'+(s.kind==="interval"?'Jalan '+s.warmup.minutes+' mnt · '+s.sets+' × lari '+s.work.minutes+' + jalan '+s.recovery.minutes+' mnt · pendinginan '+s.cooldown.minutes+' mnt · HR '+(s.work.hrMin||"—")+'–'+(s.work.hrMax||"—"):'Durasi '+duration(s)+' mnt · HR '+(s.steps[0].hrMin||"—")+'–'+(s.steps[0].hrMax||"—"))+'</div></div>':'<div class="hw-session"><b>Gambar '+(i+1)+': program / teks perlu diperiksa manual</b></div>'}).join("");q("#hwParsed").innerHTML=html;q("#hwStatus").textContent="OCR selesai. Isi tanggal tiap sesi dan periksa hasil."}catch(e){q("#hwStatus").textContent="OCR gagal: periksa koneksi."}finally{b.disabled=false}};
 q("#hwSave").onclick=()=>{const raw=q("#hwRaw").value.trim();if(!raw)return;const blocks=raw.split(/--- GAMBAR \d+ ---\s*/).filter(Boolean),nodes=[...q("#hwParsed").querySelectorAll("[data-i]")],sessions=[];nodes.forEach(n=>{const i=+n.dataset.i,ss=parse(blocks[i]||texts[i]||"");if(!ss)return;ss.name=n.querySelector("[data-name]").value||ss.name;ss.date=n.querySelector("[data-date]").value||"";sessions.push(ss)});const a=load();a.push({id:"hw-"+Date.now(),title:"Program Huawei",raw,programText:q("#hwProgram").value,sessions,confirmed:true,savedAt:new Date().toISOString(),summary:sessions.map(s=>s.name+" "+duration(s)+" mnt").join(" · ")||"Program perlu pemetaan manual"});put(a);render();q("#hwStatus").textContent="Tersimpan sebagai acuan evaluasi."};
 q("#hwSync").onclick=()=>window.RunSenseHuaweiAnalysis?window.RunSenseHuaweiAnalysis.evaluate():q("#hwEvaluation").textContent="Modul evaluasi belum termuat.";
 render();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();