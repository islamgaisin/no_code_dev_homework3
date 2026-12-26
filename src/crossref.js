'use strict';
// The external catalogue is read-only. Only a DOI is sent to Crossref.
const crKey='review21.crossref.v1';
const crExample='10.1162/tacl_a_00345';
const crMissing='10.5555/reviewer21-invalid-20261226';
function crNormalize(raw){
 const s=String(raw).trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,'').trim().toLowerCase();
 return s.length<=220&&/^10\.\d{4,9}\/[a-z\d._;():+/-]+$/.test(s)&&!s.split('/').some(p=>!p||p==='.'||p==='..')?s:'';
}
function crText(text){
 if(typeof text!=='string')return '';
 const names={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'",nbsp:' '};
 return text.replace(/<(?:jats:)?title[^>]*>\s*abstract\s*<\/(?:jats:)?title>/ig,' ')
 .replace(/<[^>]*>/g,' ').replace(/&(lt|gt|amp|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/ig,(s,n)=>{
 if(n[0]!=='#')return names[n.toLowerCase()];
 const cp=n[1].toLowerCase()==='x'?parseInt(n.slice(2),16):Number(n.slice(1));
 return cp>0&&cp<=1114111?String.fromCodePoint(cp):' ';
 }).replace(/\s+/g,' ').trim();
}
function crEndpoint(doi){return 'https://api.crossref.org/works/'+doi.split('/').map(encodeURIComponent).join('/')}
function crLoad(store){
 const s=store.getItem(crKey);
 const db=s===null?{cards:[],history:[]}:JSON.parse(s);
 if(!Array.isArray(db.cards)||!Array.isArray(db.history)||db.cards.some(x=>!x.doi||x.doi!==crNormalize(x.doi)||typeof x.title!=='string'||typeof x.abstract!=='string'))throw Error('Invalid registry');
 return db;
}
async function crLookup(raw,store,send,limit=20000){
 const doi=crNormalize(raw),at=new Date().toISOString();
 const blocked=()=>({event:{at,doi,kind:'storage',message:'Не удалось сохранить импорт. Проверьте доступ к хранилищу и свободное место.'}});
 let before;
 try{before=crLoad(store)}catch{return blocked()}
 let http=null,calls=0;
 function finish(kind,message,card=null){
  const event={at,doi,kind,http,calls,message};
  if(card)Object.assign(event,{title:card.title,abstractChars:card.abstract.length});
  try{
   const db=crLoad(store);
   if(card&&kind!=='cached')db.cards=[card,...db.cards.filter(x=>x.doi!==doi)].slice(0,20);
   event.cardCount=db.cards.length;
   db.history=[...db.history,event].slice(-100);
   store.setItem(crKey,JSON.stringify(db));
   return {event,card};
  }catch{return blocked()}
 }
 if(!doi)return finish('invalid','Проверьте DOI. Пример — '+crExample+'. Запрос не отправлен.');
 const known=before.cards.find(x=>x.doi===doi);
 if(known)return finish('cached','Карточка уже сохранена. Повторный запрос не потребовался.',known);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),limit);
 try{
  calls++;
  const response=await send(crEndpoint(doi),{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
  http=response.status;
  if(http===404)return finish('missing','Crossref не нашёл публикацию. Проверьте DOI или заполните форму вручную.');
  if(http===429)return finish('limited','Crossref ограничил частоту запросов. Повторите позже.');
  if(!response.ok)return finish('service','Crossref временно недоступен. Повторите запрос позже.');
  const payload=await response.json(),m=payload?.message;
  const title=crText(m?.title?.[0]),abstract=crText(m?.abstract);
  if(!title||crNormalize(m?.DOI)!==doi)return finish('wrong','Ответ Crossref не соответствует DOI или в нём нет названия. Проверьте данные.');
  const card={doi,title,abstract,year:m?.published?.['date-parts']?.[0]?.[0]||null,at};
  return abstract?finish('imported','Название и аннотация получены. Проверьте данные перед переносом.',card):
   finish('partial','В Crossref нет аннотации. Перенесите название и добавьте аннотацию вручную.',card);
 }catch(e){
  if(e.name==='SyntaxError')return finish('wrong','Не удалось прочитать ответ Crossref.');
  return ctrl.signal.aborted?finish('timeout','Время ожидания истекло. Повторите запрос.'):finish('network','Нет связи с Crossref. Проверьте интернет или заполните форму вручную.');
 }finally{clearTimeout(timer)}
}
if(typeof module!=='undefined')module.exports={crLookup,crLoad,crNormalize,crEndpoint,crKey,crExample,crMissing};
