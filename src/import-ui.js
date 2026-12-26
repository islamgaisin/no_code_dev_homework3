let crBusy=false,crCurrent=null;
function crReset(){
 crCurrent=null;$('crPreview').hidden=true;$('crFeedback').textContent='';$('crFeedback').className='';
}
function crShowHistory(){
 const box=$('crHistory');
 try{
  const db=crLoad(localStorage);
  $('crSummary').textContent='Импорт из Crossref · '+db.cards.length+' '+(db.cards.length===1?'карточка':db.cards.length>=2&&db.cards.length<=4?'карточки':'карточек');
  box.innerHTML=db.history.length?db.history.slice().reverse().map(e=>
  '<div class="row"><div class="main"><small>'+esc(date(e.at))+' МСК · '+esc(e.kind)+' · '+(e.http?'HTTP '+esc(e.http):'Без ответа HTTP')+'</small><br><b>'+esc(e.doi||'Неверный формат DOI')+'</b><p>'+esc(e.message)+'</p></div></div>').join(''):'<p>Запросов ещё нет.</p>';
  $('crExport').disabled=!db.history.length;
 }catch{box.textContent='История недоступна.';$('crExport').disabled=true}
}
async function crRequest(event){
 event?.preventDefault();
 if(crBusy)return;
 crReset();crBusy=true;
 const controls=['crGet','crDemo','crBad','crInput'];controls.forEach(id=>$(id).disabled=true);
 $('crFeedback').textContent='Ищу публикацию в Crossref…';
 try{
  const {card,event:e}=await crLookup($('crInput').value,localStorage,fetch);
  $('crFeedback').textContent=(e.http?'HTTP '+e.http+' · ':'')+e.message;
  $('crFeedback').className=card?'positive':'negative';
  if(card){
   crCurrent=card;
   $('crPreview').hidden=false;
   $('crTitle').textContent=card.title;
   $('crSource').href=crEndpoint(card.doi);
   $('crSource').textContent=card.doi;
   $('crInfo').textContent=[card.year,card.abstract.length?'Аннотация · '+card.abstract.length+' зн.':'Только название'].filter(Boolean).join(' · ');
   $('crApply').textContent=card.abstract?'Перенести в форму':'Перенести название';
  }
 }catch{$('crFeedback').className='negative';$('crFeedback').textContent='Импорт недоступен. Разрешите локальное хранение данных или введите статью вручную.'}
 finally{crBusy=false;controls.forEach(id=>$(id).disabled=false);crShowHistory()}
}
$('crSearch').onsubmit=crRequest;
$('crInput').oninput=crReset;
$('crDemo').onclick=()=>{$('crInput').value=crExample;return crRequest()};
$('crBad').onclick=()=>{$('crInput').value=crMissing;return crRequest()};
$('crApply').onclick=()=>{
 const x=crCurrent;if(!x)return;
 function transfer(){
  fill({c:+$('conf').value,t:x.title,a:x.abstract});
  $('crFeedback').textContent=x.abstract?'Данные перенесены. Проверьте конференцию и текст, затем нажмите «Проверить и подобрать».':'Название перенесено. Добавьте аннотацию вручную.';
  if(x.title.length>180||x.abstract.length>4000)$('crFeedback').textContent+=' Сократите текст до лимитов формы.';
  $(x.abstract?'title':'abstract').focus();
 }
 if(($('title').value||$('abstract').value)&&($('title').value!==x.title||$('abstract').value!==x.abstract)){
  dialog('Заменить данные формы?','<p>Текущие название и аннотация будут заменены. Сохранённые заявки останутся в журнале.</p>','Заменить',()=>{$('modal').close();transfer()});
 }else transfer();
};
$('crExport').onclick=()=>{
 try{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(crLoad(localStorage).history,null,2)],{type:'application/json'}));
  a.download='crossref-log.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }catch{toast('Не удалось выгрузить журнал импорта.')}
};
crShowHistory();
