/* RunSense Huawei execution analysis v2: date match + actual streams. */
(function(){
"use strict";
const K="runsense_huawei_plans_v1",API="https://intervals.icu/api/v1/",q=s=>document.querySelector(s);
const esc=s=>String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const plans=()=>{try{return JSON.parse(localStorage.getItem(K)||"[]")}catch(e){return[]}};
function day(v){return String(v||"").slice(0,10)}
function nmin(x){return typeof x==="object"?(+x.minutes||0):(+x||0)}function total(s){return s.kind==="interval"?nmin(s.warmup)+(+s.sets||1)*(nmin(s.work||s.run)+nmin(s.recovery||s.walk))+nmin(s.cooldown):(s.steps||[{type:"run",minutes:s.minutes||0}]).reduce((n,x)=>n+(+x.minutes||0),0)}
function api(path){const k=localStorage.getItem("runsense_key");if(!k||k==="demo")return Promise.reject(Error("API key Intervals.icu belum tersimpan. Hubungkan akun di Profil."));return fetch(API+path,{headers:{Authorization:"Basic "+btoa("API_KEY:"+k),Accept:"application/json"}}).then(r=>{if(!r.ok)throw Error("Intervals.icu HTTP "+r.status);return r.json()})}
function streamData(raw){const src=raw&&Array.isArray(raw.streams)?raw.streams:raw;const get=t=>{if(Array.isArray(src)){const o=src.find(x=>x&&(x.type===t||x.name===t));return o&&o.data}const o=src&&(src[t]||src[t+".json"]);return Array.isArray(o)?o:o&&o.data};return{time:get("time"),hr:get("heartrate"),cad:get("cadence"),dist:get("distance"),vel:get("velocity_smooth")}}
function analyzeStream(raw,session){
 const d=streamData(raw),t=d.time,hr=d.hr,cad=d.cad,dist=d.dist,vel=d.vel;
 if(!Array.isArray(t)||t.length<10)return{available:false};
 let runSec=0,walkSec=0,runHr=[],allHr=[],runSamples=0,dt=[];
 for(let i=1;i<t.length;i++){const sec=Math.max(0,Math.min(15,(+t[i])-(+t[i-1])));if(!sec)continue;dt.push(sec);const c=cad&&cad.length===t.length?+cad[i]:0,h=hr&&hr.length===t.length?+hr[i]:0,v=vel&&vel.length===t.length?+vel[i]:0;
  const isRun=c>=135||(c===0&&v>0.9);if(isRun){runSec+=sec;runSamples++;if(h>0)runHr.push(h)}else walkSec+=sec;if(h>0)allHr.push(h);
 }
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return{available:true,duration:(+t[t.length-1]-(+t[0]))/60,runMin:runSec/60,walkMin:walkSec/60,runHr:mean(runHr),avgHr:mean(allHr),runSamples,hasCadence:!!(cad&&cad.length===t.length),distanceKm:dist&&dist.length?Math.max(0,+dist[dist.length-1]- +dist[0])/1000:null};
}
function expectedRun(s){return s.kind==="interval"?s.sets*nmin(s.work||s.run):(s.steps||[{type:"run",minutes:s.minutes||0}]).filter(x=>x.type==="run").reduce((a,x)=>a+x.minutes,0)}
function expectedWalk(s){return s.kind==="interval"?s.warmup.minutes+s.sets*s.recovery.minutes+s.cooldown.minutes:(s.steps||[]).filter(x=>x.type==="walk").reduce((a,x)=>a+x.minutes,0)}
async function evaluate(){
 const btn=q("#hwSync"),out=q("#hwEvaluation");if(btn)btn.disabled=true;if(out)out.textContent="Mengambil aktivitas dan stream Intervals.icu…";
 try{
  const p=plans(),sessions=[];p.forEach(plan=>{(plan.programDays||[]).filter(d=>d.date&&d.session).forEach(d=>sessions.push({plan,s:d.session,date:day(d.date),source:"program"}));(plan.sessions||[]).filter(s=>s.date).forEach(s=>{const i=sessions.findIndex(x=>x.date===day(s.date)&&x.plan.id===plan.id);if(i>=0)sessions.splice(i,1);sessions.push({plan,s,date:day(s.date),source:"detail"})})});
  const dates=sessions.map(x=>x.date).filter(Boolean),now=new Date(),old=new Date(Math.max(now.getTime()-84*86400000,dates.length?Math.min(...dates.map(x=>new Date(x+"T00:00:00").getTime()))-86400000:now.getTime()-84*86400000));
  old.setDate(old.getDate()-1);const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const acts=await api("athlete/0/activities?oldest="+fmt(old)+"&newest="+fmt(now));
  const runs=(Array.isArray(acts)?acts:[]).filter(a=>/run|walk|hike/i.test(String(a.type||a.sport_type||a.sport||a.name||"")));
  const used=new Set(),rows=[];
  for(const x of sessions){
   const a=runs.filter(v=>day(v.start_date_local||v.start_date)===x.date&&!used.has(String(v.id||v.activity_id)))[0];
   if(!a){rows.push({x,status:"missing"});continue}
   const id=String(a.id||a.activity_id||"");if(id)used.add(id);
   let stream=null;try{stream=await api("activity/"+encodeURIComponent(id)+"/streams.json?types=time,distance,heartrate,velocity_smooth,cadence")}catch(e){}
   const actual=stream?analyzeStream(stream,x.s):{available:false};
   const actualMin=Number(a.moving_time||a.elapsed_time||0)/60,planned=total(x.s),runExpected=expectedRun(x.s),walkExpected=expectedWalk(x.s);
   const hrTarget=x.s.kind==="interval"?x.s.work:x.s.steps&&x.s.steps.find(z=>z.type==="run")||{};
   rows.push({x,a,actual,actualMin,planned,runExpected,walkExpected,hrTarget,status:"found"});
  }
  const found=rows.filter(r=>r.status==="found").length;
  const html=rows.map(r=>{
   const s=r.x.s;
   if(r.status==="missing")return '<div class="hw-session"><b>'+esc(r.x.date)+' · '+esc(s.name)+'</b><span class="hw-muted">Belum ditemukan aktivitas pada tanggal ini.</span></div>';
   const a=r.a,z=r.actual,hrt=r.hrTarget||{},diff=r.actualMin-r.planned;
   let detail='Rencana '+r.planned+' mnt · aktual '+Math.round(r.actualMin)+' mnt · '+(Number(a.distance||0)/1000).toFixed(2)+' km';
   if(z.available){detail+=' · stream: lari '+Math.round(z.runMin)+' mnt / jalan '+Math.round(z.walkMin)+' mnt';if(z.runHr)detail+=' · HR saat lari '+Math.round(z.runHr)+' bpm';if(z.distanceKm!=null)detail+=' · jarak stream '+z.distanceKm.toFixed(2)+' km';}
   else detail+=' · stream tidak tersedia; evaluasi hanya dari ringkasan aktivitas';
   let verdict="Durasi aktual "+(Math.abs(diff)<=3?"mendekati":diff>3?"lebih lama":"lebih singkat")+" dari rencana.";
   if(z.available&&r.runExpected){const rd=z.runMin-r.runExpected;verdict+=" Durasi lari aktif "+(Math.abs(rd)<=2?"mendekati":rd>2?"melebihi":"di bawah")+" target ("+Math.round(r.runExpected)+" mnt)."}
   if(z.available&&hrt.hrMin&&z.runHr){verdict+=" HR lari "+(z.runHr>=hrt.hrMin&&z.runHr<=hrt.hrMax?"berada dalam":"di luar")+" rentang target "+hrt.hrMin+"–"+hrt.hrMax+" bpm."}
   return '<div class="hw-session"><b>'+esc(r.x.date)+' · '+esc(s.name)+'</b><div class="hw-muted">'+esc(detail)+'</div><div class="hw-muted">'+esc(verdict)+'</div></div>';
  }).join("");
  const totalMin=runs.reduce((n,a)=>n+Number(a.moving_time||a.elapsed_time||0),0)/60,dist=runs.reduce((n,a)=>n+Number(a.distance||0),0)/1000;
  const hrRuns=runs.filter(a=>Number(a.average_heartrate)>0),meanHr=hrRuns.length?hrRuns.reduce((n,a)=>n+Number(a.average_heartrate),0)/hrRuns.length:null;
  const longest=runs.reduce((m,a)=>Math.max(m,Number(a.moving_time||a.elapsed_time||0)/60),0);
  const recent=runs.filter(a=>new Date(a.start_date_local||a.start_date).getTime()>=now.getTime()-28*86400000),prior=runs.filter(a=>{const t=new Date(a.start_date_local||a.start_date).getTime();return t<now.getTime()-28*86400000&&t>=now.getTime()-56*86400000});
  const volume=a=>({n:a.length,min:a.reduce((v,x)=>v+Number(x.moving_time||x.elapsed_time||0),0)/60,km:a.reduce((v,x)=>v+Number(x.distance||0),0)/1000,load:a.reduce((v,x)=>v+Number(x.icu_training_load||x.training_load||x.hrss||0),0)}),rv=volume(recent),pv=volume(prior);
  const findings=[];
  findings.push("28 hari terakhir: "+rv.n+" aktivitas, "+Math.round(rv.min)+" menit, "+rv.km.toFixed(1)+" km"+(rv.load?" · beban "+Math.round(rv.load):"")+".");
  if(prior.length){const pct=pv.min?Math.round((rv.min-pv.min)/pv.min*100):null;findings.push("Dibanding 28 hari sebelumnya: volume durasi "+(pct==null?"belum dapat dibandingkan":(pct>0?"+":"")+pct+"%")+". Ini tren beban, bukan penilaian kebugaran otomatis.");}
  if(meanHr)findings.push("Rata-rata HR aktivitas "+Math.round(meanHr)+" bpm (campuran intensitas, bukan HR easy run).");
  if(longest)findings.push("Aktivitas terpanjang "+Math.round(longest)+" menit.");
  if(found&&rows.some(r=>r.actual&&r.actual.available))findings.push("Stream memungkinkan pemeriksaan durasi lari/jalan dan HR pada bagian lari. Tren adaptasi memerlukan beberapa sesi sejenis yang konsisten.");
  if(!sessions.length)findings.push("Belum ada sesi bertanggal. Tambahkan tanggal di setiap sesi impor agar evaluasi dapat dipasangkan.");
  if(out)out.innerHTML='<b>'+found+' / '+sessions.length+' sesi ditemukan berdasarkan tanggal</b>'+html+'<div class="hw-session"><b>Ringkasan beban aktual</b>'+esc(findings.join(" "))+'</div>';
  const set=(id,v)=>{const e=q(id);if(e)e.textContent=v};
  set("#rsActCount",runs.length);set("#rsActTime",Math.round(totalMin/60)+" jam");set("#rsPlanCount",p.length);set("#rsMatch",found+"/"+sessions.length);set("#rsFindings",findings.join(" "));
  localStorage.setItem("runsense_huawei_last_eval",JSON.stringify({at:new Date().toISOString(),matched:found,total:sessions.length,rows:rows.map(r=>({date:r.x.date,name:r.x.s.name,status:r.status,actual:r.actual||null}))}));
 }catch(e){if(out)out.textContent=e.message||"Evaluasi gagal."}
 finally{if(btn)btn.disabled=false}
}
window.RunSenseHuaweiAnalysis={evaluate:evaluate};
function init(){const home=q("#screen-home");if(home){[".race-line",".section-kicker","#mainCard","#frielCard","#autoLine"].forEach(s=>{const e=home.querySelector(s);if(e)e.style.display="none"});if(!q("#rsAnalystHome")){const c=document.createElement("section");c.id="rsAnalystHome";c.innerHTML='<div class="eyebrow">PENDAMPING LATIHAN</div><h2>Analisis latihanmu</h2><p class="hw-muted">Huawei = program · Intervals.icu = pelaksanaan aktual.</p><div class="rs-kpis"><div>Aktivitas<b id="rsActCount">—</b></div><div>Durasi<b id="rsActTime">—</b></div><div>Program<b id="rsPlanCount">—</b></div><div>Sesi cocok<b id="rsMatch">—</b></div></div><div class="card"><b>Temuan</b><p id="rsFindings" class="hw-muted">Impor program dan evaluasi sesi untuk melihat temuan.</p></div>';const content=home.querySelector(".content");if(content)content.insertBefore(c,content.firstChild)}}
 const st=document.createElement("style");st.textContent="#rsAnalystHome{margin-bottom:14px}#rsAnalystHome .rs-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}#rsAnalystHome .rs-kpis>div{background:var(--card);border:1px solid var(--card-border);border-radius:15px;padding:12px;font-size:12px;color:var(--grey)}#rsAnalystHome b{display:block;color:var(--tx);font-size:20px;margin-top:5px}";document.head.append(st)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();