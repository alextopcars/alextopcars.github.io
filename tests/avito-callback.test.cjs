const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const html=fs.readFileSync(require("node:path").join(__dirname,"../avito/callback/index.html"),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
test("CSP hash matches exact callback script",()=>{
 const hash=createHash("sha256").update(script).digest("base64");
 assert.ok(html.includes("sha256-"+hash));
 assert.ok(html.includes("form-action 'none'"));
});
test("callback clears URL, rejects invalid and duplicate data, uses fixed HTTPS CORS POST without referrer",async()=>{
 const state="a".repeat(43),calls=[];
 async function run(search,ok=true){
   const el={textContent:"initial"}, loc={search,pathname:"/avito/callback/",hash:""};
   const context={location:loc,history:{replaceState(){loc.search=""}},URLSearchParams,document:{getElementById(){return el}},fetch:async(url,options)=>{
     assert.equal(loc.search,"");
     calls.push({url,options});
     return {ok};
   }};
   await vm.runInNewContext(script,context);
   return el.textContent;
 }
 assert.equal(await run(""),"initial");
 for(const bad of ["?error=access_denied","?code=fake&state=x","?code=fake&code=dup&state="+state,"?code=fake&state="+state+"&state="+state]) assert.match(await run(bad),/не завершено/);
 assert.equal(calls.length,0);
 assert.match(await run("?code=mock-code&state="+state),/подключён/);
 assert.equal(calls[0].url,"https://alex-avito-oauth-staging.alleksss24.workers.dev/avito/callback");
 assert.equal(calls[0].options.mode,"cors");
 assert.equal(calls[0].options.credentials,"omit");
 assert.equal(calls[0].options.referrerPolicy,"no-referrer");
 assert.equal(calls[0].options.redirect,"error");
 assert.deepEqual(Object.fromEntries(calls[0].options.body),{code:"mock-code",state});
 assert.match(await run("?code=mock-code&state="+state,false),/не завершено/);
});
