/* Synthetic regression tests for post-run analysis panels.
 * Run: node tests/session-analysis.synthetic.test.js
 * All activity data is synthetic; no network or athlete data is used.
 */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const html=fs.readFileSync(path.join(__dirname,"..","runsense.html"),"utf8");
function extract(name){
  const start=html.indexOf("  function "+name+"(");
  assert.notEqual(start,-1,"missing production function "+name);
  const open=html.indexOf("{",start);let depth=0;
  for(let i=open;i<html.length;i++){if(html[i]==="{")depth++;else if(html[i]==="}"){depth--;if(depth===0)return html.slice(start,i+1);}}
  throw new Error("unclosed "+name);
}
const results=[];
function check(name,fn){try{fn();results.push({scenario:name,result:"PASS"});}catch(e){results.push({scenario:name,result:"FAIL",error:e.message});}}
const coachFn=new Function(extract("saCoachSummaryHTML")+";return saCoachSummaryHTML;")();
check("Coach summary separates positive, caution, and next-step notes",()=>{
  const rev={sections:[
    {title:"Eksekusi",notes:[{k:"g",text:"Pace stabil."}]},
    {title:"Beban",notes:[{k:"y",text:"Beban naik."}]},
    {title:"Lanjut",notes:[{k:"g",text:"Besok easy."}]}
  ]};
  const out=coachFn(rev);
  assert.match(out,/Yang berjalan baik/);
  assert.match(out,/Perlu diperhatikan/);
  assert.match(out,/<b>Aksi:<\/b> Besok easy\./);
});
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]).filter(x=>x.trim());
for(const script of scripts)new Function(script);
const report={syntheticOnly:true,scriptBlocksSyntaxChecked:scripts.length,passed:results.filter(x=>x.result==="PASS").length,failed:results.filter(x=>x.result==="FAIL").length,results};
console.log(JSON.stringify(report,null,2));
if(report.failed)process.exitCode=1;
