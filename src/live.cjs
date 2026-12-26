'use strict';
// Executes the exact inline JS in dist/index.html with a DOM adapter and real HTTPS.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const run=require('./harness.cjs')();
const {crExample,crMissing,crLoad,crKey}=require('./crossref.js');
const {metrics,readLog}=require('./model.js');
const dir=process.argv[2]||'evidence';
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
const traffic=[],steps=[];
async function send(url,opts){
 const res=await fetch(url,opts);
 const trace={timeUTC:new Date().toISOString(),method:'GET',url,http:res.status,contentType:res.headers.get('content-type'),allowOrigin:res.headers.get('access-control-allow-origin')};
 if(res.ok){
  const m=(await res.clone().json()).message;
  trace.metadata={DOI:m.DOI,title:m.title[0],publisher:m.publisher,abstractProvided:!!m.abstract};
 }else trace.error=(await res.clone().text()).slice(0,100);
 traffic.push(trace);
 return res;
}
function capture(app,label){
 const cards=crLoad(storage),log=readLog(storage);
 const step={label,requests:traffic.length,cards:cards.cards.length,events:log.length,metrics:metrics(log),notice:app.el('crFeedback').textContent};
 steps.push(step);console.log(step);
}
(async()=>{
 let app=run(1366,storage,send);
 const {el,click}=app;
 el('conf').value='0';capture(app,'Учебный журнал при старте');
 await click('crDemo');capture(app,'Импорт по DOI');
 assert.equal(crLoad(storage).history.at(-1).kind,'imported');
 click('crApply');const t=el('title').value,a=el('abstract').value;
 assert.equal(t,traffic[0].metadata.title);assert.ok(a.length>=30);
 app.submit();const original=readLog(storage).at(-1);assert.equal(original.id,3);assert.equal(original.ok,true);
 assert.match(el('result').innerHTML,/Анна Белова/);
 capture(app,'Перенос и проверка тематики');
 const restored=run(360,storage,send);
 restored.el('conf').value='0';restored.el('crInput').value='https://doi.org/'+crExample.toUpperCase();
 await restored.el('crSearch').onsubmit({preventDefault(){}});
 restored.click('crApply');restored.submit();
 assert.equal(crLoad(storage).history.at(-1).kind,'cached');assert.equal(traffic.length,1);assert.match(restored.el('toast').textContent,/Повторная/);
 assert.equal(readLog(storage).length,4);capture(restored,'Повтор по ссылке DOI и повторная подача');
 const before=JSON.stringify(readLog(storage));
 await restored.click('crBad');capture(restored,'Несуществующий DOI');
 assert.equal(traffic.at(-1).http,404);assert.equal(crLoad(storage).history.at(-1).kind,'missing');
 assert.equal(before,JSON.stringify(readLog(storage)));assert.equal(restored.el('title').value,t);assert.equal(restored.el('abstract').value,a);
 restored.click('choose0');restored.click('yes');capture(restored,'Подтверждение назначения');
 assert.equal(metrics(readLog(storage)).assigned,2);
 restored.el('crInput').value='10.18653/v1/D19-1371';
 await restored.el('crSearch').onsubmit({preventDefault(){}});
 capture(restored,'Запись без аннотации');
 assert.equal(crLoad(storage).history.at(-1).kind,'partial');assert.equal(restored.el('abstract').value,a);
 const logs=readLog(storage).map(({a,...e})=>({...e,...(a?{abstractChars:a.length}:{})}));
 const result={mode:'Node.js, actual REST API, simulated DOM and browser storage, no participants',runtime:process.version,traffic,steps,imports:JSON.parse(storage.getItem(crKey)).history,educationalLog:logs};
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'run.json'),JSON.stringify(result,null,2));
 console.log('PASS · '+steps.length+' шагов, '+traffic.length+' реальных HTTP-запроса, повтор без нового запроса или заявки.');
})().catch(e=>{console.error(e);process.exitCode=1});
