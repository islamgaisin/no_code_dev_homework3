'use strict';
const assert=require('node:assert/strict');
const {crNormalize,crExample,crMissing,crLookup,crLoad,crKey}=require('./crossref.js');
const run=require('./harness.cjs')();
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const record={DOI:crExample,title:['Обработка текстов и ранжирование экспертов'],abstract:'<jats:p>Обработка научных текстов и ранжирование экспертов по публикациям.</jats:p>'};
function reply(code=200,m=record){return async()=>({ok:code===200,status:code,json:async()=>({message:m})})}
(async()=>{
 assert.equal(crNormalize('DOI: '+crExample.toUpperCase()),crExample);
 assert.equal(crNormalize('https://doi.org/'+crExample),crExample);
 assert.equal(crNormalize('https://example.org/'+crExample),'');
 const db=memory();
 const avoid=async()=>{throw Error('offline')};
 const ask=(k,send=avoid)=>crLookup(k,db,send);
 assert.equal((await ask('bad')).event.kind,'invalid');
 assert.equal((await ask(crMissing,reply(404))).event.kind,'missing');
 assert.equal((await ask(crMissing,reply(429))).event.kind,'limited');
 assert.equal((await ask(crMissing,reply(503))).event.kind,'service');
 assert.equal((await ask(crMissing,reply())).event.kind,'wrong');
 assert.equal((await ask(crMissing)).event.kind,'network');
 const waitAbort=(_,opt)=>new Promise((res,rej)=>opt.signal.addEventListener('abort',()=>rej(Error('timeout'))));
 assert.equal((await crLookup(crMissing,db,waitAbort,3)).event.kind,'timeout');
 assert.equal(crLoad(db).cards.length,0);
 const success=await ask(crExample,reply());assert.equal(success.event.kind,'imported');assert.ok(!success.card.abstract.includes('<'));
 assert.equal((await ask('https://doi.org/'+crExample)).event.kind,'cached');
 assert.equal(crLoad(db).cards.length,1);
 const broken={getItem:()=>null,setItem:()=>{throw Error('QuotaExceeded')}};
 assert.equal((await crLookup(crExample,broken,reply())).event.kind,'storage');
 const partial=await crLookup(crExample,memory(),reply(200,{...record,abstract:undefined}));
 assert.equal(partial.event.kind,'partial');assert.equal(partial.card.abstract,'');
 const copy=memory();let n=0;const app=run(360,copy,async()=>{n++;return reply()()});
 const a=app.click('crDemo');const b=app.click('crDemo');await Promise.all([a,b]);assert.equal(n,1);
 app.el('title').value='Не терять ввод';app.click('crApply');app.click('cancel');assert.equal(app.el('title').value,'Не терять ввод');
 app.click('crApply');app.click('yes');assert.equal(app.el('title').value,record.title[0]);app.submit();
 const second=run(1366,copy,avoid);await second.click('crDemo');assert.equal(JSON.parse(copy.getItem(crKey)).history.at(-1).kind,'cached');
 second.click('crApply');second.submit();assert.match(second.el('toast').textContent,/Повторная/);
 console.log('OK: импорт, повтор, двойное нажатие, 404/429/503, тайм-аут, сеть, несовпадение DOI, неполные данные, отказ хранилища, отмена, повторное открытие и защита от дублей. Тестовые ответы.');
})().catch(err=>{console.error(err);process.exitCode=1});
