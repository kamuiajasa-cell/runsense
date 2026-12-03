/* Regression checks for the simplified RunSense: Friel coach card present, removed watch/APK/MCP features stay removed.
 * Run: node tests/friel-coach-card.test.js
 */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"runsense.html"),"utf8");
const sw=fs.readFileSync(path.join(root,"sw.js"),"utf8");
const checks=[];
function check(name,fn){try{fn();checks.push({name,result:"PASS"});}catch(e){checks.push({name,result:"FAIL",error:e.message});}}
check("Home has a Friel coach card fed by the Friel engine",()=>{
  assert.match(html,/id="frielCard"/);assert.match(html,/function renderFrielCoach\(/);
  assert.match(html,/function frielPlanInfo\(/);assert.match(html,/engine\.inspect\(/);
  assert.match(html,/<script src="\.\/runsense-friel-engine\.js"><\/script>/);
});
check("Coach voice covers every phase the engine can return",()=>{
  const block=html.slice(html.indexOf("const FRIEL_VOICE"),html.indexOf("const FRIEL_PRINCIPLES"));
  for(const phase of ["prep","base1","base2","base3","build","peak","taper","race","transition"])assert.match(block,new RegExp("\\b"+phase+":"),"missing voice for "+phase);
});
check("Coach card mentions recovery week and the two stress-day limit",()=>{
  assert.match(html,/pekan pemulihan/i);assert.match(html,/hari stres/);assert.match(html,/maxStressDays/);
});
check("Session steps are visible by default now that sessions are no longer sent to a watch",()=>{
  assert.match(html,/whyOpen = true, curRec/);
});
check("Watch, APK, Health Connect and MCP features are gone",()=>{
  for(const re of [/openWatch/,/sendWatch/,/openJam/,/RunSenseNative/,/screen-healthconnect/,/rsMcp/,/runsense-bridge/,/Kirim ke jam/,/window\.RSApi/])assert.doesNotMatch(html,re,String(re));
});
check("Service worker no longer caches the removed bridge file",()=>{
  assert.doesNotMatch(sw,/runsense-bridge/);assert.match(sw,/runsense-friel-engine\.js/);
  assert.equal(fs.existsSync(path.join(root,"runsense-bridge.js")),false);
});
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]).filter(x=>x.trim());
check("All inline scripts parse",()=>{for(const s of scripts)new Function(s);});
const report={passed:checks.filter(x=>x.result==="PASS").length,failed:checks.filter(x=>x.result==="FAIL").length,checks};
console.log(JSON.stringify(report,null,2));
if(report.failed)process.exitCode=1;
