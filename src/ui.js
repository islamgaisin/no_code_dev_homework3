const $=id=>document.getElementById(id);
const iconPaths={
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 book:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m4-13h4m-4 4h4"/>',
 bars:'<path d="M4 20V10m7 10V4m7 16v-7" stroke-width="3"/>',
 lab:'<path d="M9 3h6m-5 0v7L4 19q0 2 2 2h12q2 0 2-2l-6-9V3M8 14h8"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v12h1"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>'
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+iconPaths[k]+'</svg>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const no=n=>'№ '+String(n).padStart(3,'0');
const date=s=>new Date(s).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'});
const pages={match:['Подбор','search'],journal:['Журнал','book'],metrics:['Метрики','bars']};
$('nav').innerHTML=Object.entries(pages).map(([k,[name,img]])=>'<a href="#'+k+'" id="to-'+k+'">'+icon(img)+name+'</a>').join('');
$('conf').innerHTML=conferences.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('');
document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.icon));
$('empty').content.querySelector('i').innerHTML=icon('info');
let log,active=null,readOnly=false,timeout;
function load(){
 try{log=readLog(localStorage);readOnly=false;$('warning').textContent=''}
 catch{log=log||samples();readOnly=true;$('warning').textContent='Локальный журнал недоступен. Показаны последние доступные учебные данные. Запись отключена. Разрешите хранение данных и обновите страницу.'}
 $('submit').disabled=readOnly;
}
function toast(msg){clearTimeout(timeout);$('toast').hidden=false;$('toast').textContent=msg;timeout=setTimeout(()=>$('toast').hidden=true,3600)}
const papers=()=>log.filter(e=>e.type==='submitted');
const assignment=id=>log.find(e=>e.type==='assigned'&&e.id===id);
const status=p=>assignment(p.id)?'<span class="badge ok">Назначен рецензент</span>':p.ok?'<span class="tag">Ожидает выбора</span>':'<span class="badge warn">Ручная проверка</span>';
function dialog(title,content,yes,onYes){
 $('body').innerHTML='<h2 id="modalName">'+title+'</h2>'+content+'<div role="alert" id="dialogError"></div><div class="actions"><button class="secondary" id="cancel">'+(yes?'Отмена':'Понятно')+'</button>'+(yes?'<button class="primary" id="yes">'+yes+'</button>':'')+'</div>';
 $('cancel').onclick=()=>$('modal').close();
 if(yes)$('yes').onclick=onYes;
 $('modal').showModal();
}
function save(input,target){
 try{
  if(readOnly)throw Error('Запись отключена.');
  const result=writeLog(localStorage,input,log);log=result.events;return result;
 }catch(err){
 $(target).textContent=err.message.includes('вкладке')?err.message:'Не удалось сохранить изменения. Проверьте разрешение на хранение данных и свободное место. Повторите попытку.';
 }
}
function result(){
 const p=papers().find(x=>x.id===active);
 if(!p){$('result').innerHTML=$('empty').innerHTML;return}
 const chosen=assignment(p.id);
 let html='<div class="between"><h2>Заявка '+no(p.id)+'</h2>'+status(p)+'</div><h3 class="paper">'+esc(p.t)+'</h3><p class="desc">'+(p.ok?'Тематика подходит':'Недостаточно совпадений')+' · '+p.scope.length+' из '+conferences[p.c][1].length+' тем конференции</p><div class="pills">'+p.scope.map(i=>'<span class="tag">'+tags[i]+'</span>').join('')+'</div>';
 if(!p.ok)html+='<div class="note">Заявка сохранена для ручной проверки. Для подбора нужны хотя бы две темы конференции. Статья не отклонена.</div>';
 else{
 html+='<h3 style="margin-bottom:12px">'+(chosen?'Рецензент назначен':'Рекомендуемые эксперты')+'</h3>';
 for(const x of p.ranked){
 if(chosen&&x.id!==chosen.who)continue;
 const [name,area]=experts[x.id];
 html+='<div class="person"><span class="avatar">'+name.split(' ').map(w=>w[0]).join('')+'</span><div><b>'+name+'</b><p>'+area+'</p><small>Совпадения ('+x.match.length+') — '+x.match.map(i=>tags[i]).join(', ')+'</small></div>'+(chosen?'':'<button class="secondary" data-choose="'+x.id+'" '+(readOnly?'disabled':'')+' aria-label="Выбрать — '+name+'">Выбрать</button>')+'</div>';
 }
 if(chosen)html+='<div class="note">Назначение сохранено в журнале · '+date(chosen.at)+' МСК. Уведомления не отправляются.</div>';
 }
 $('result').innerHTML=html+'<div class="between" style="margin-top:18px"><button class="link" id="again">Новая статья</button><a class="link" href="#journal">Открыть журнал</a></div>';
 $('again').onclick=()=>{$('entry').reset();invalidate();$('title').focus()};
 $('result').querySelectorAll('[data-choose]').forEach(btn=>btn.onclick=()=>{
 const who=Number(btn.dataset.choose);
 dialog('Подтвердите назначение','<p>Заявка '+no(p.id)+' · '+esc(p.t)+'</p><p>Рецензент — <b>'+experts[who][0]+'</b>.</p><p>Изменить назначение в учебной версии нельзя. Письмо эксперту не отправляется.</p>','Назначить',()=>{
 const r=save({type:'assigned',id:p.id,who},'dialogError');
 if(r){$('modal').close();result();toast('Рецензент назначен · '+no(p.id))}
 });
 });
}
function invalidate(){
 active=null;$('error').textContent='';$('count').textContent=$('abstract').value.length+' / 4 000';result()
}
function fill(p){$('conf').value=p.c;$('title').value=p.t;$('abstract').value=p.a;invalidate();active=p.id;result()}
$('entry').oninput=invalidate;
$('example').onclick=()=>{
 const [c,t,a]=demo[0];
 function paste(){fill({c,t,a});$('title').focus()}
 if($('title').value||$('abstract').value)dialog('Заменить введённый текст?','<p>Пример заполнит поля формы. Записи в журнале сохранятся.</p>','Заменить',()=>{$('modal').close();paste()});else paste();
};
$('entry').onsubmit=e=>{
 e.preventDefault();const c=+$('conf').value,t=$('title').value,a=$('abstract').value;
 const error=check(c,t,a);$('error').textContent=error||'';
 if(error){$(error.includes('название')?'title':'abstract').focus();return}
 const r=save({type:'submitted',c,t,a},'error');if(!r)return;
 const p=papers().find(x=>x.id===r.id);
 if(r.duplicate&&p.a!==a.trim()){
 dialog('Статья уже есть в журнале','<p>Для этой конференции уже сохранена заявка '+no(p.id)+' с таким названием и другой аннотацией. Данные не изменены. Уточните название или откройте исходную запись.</p>','Открыть запись',()=>{$('modal').close();fill(p);focusResult()});return
 }
 fill(p);toast((r.duplicate?'Повторная заявка не создана. Открыта ':'Сохранена заявка ')+no(r.id));focusResult();
};
function focusResult(){if(window.innerWidth<=800){$('result').focus();$('result').scrollIntoView()}}
function journal(){
 $('journal').innerHTML='<div class="intro"><h1>Журнал заявок</h1><p>Только учебные данные этого браузера. Выберите статью, чтобы открыть результат.</p></div><div class="panel">'+papers().reverse().map(p=>{
 const x=assignment(p.id);
 return '<div class="row"><div class="main"><small>'+no(p.id)+' · '+date(p.at)+' МСК · Учебная</small><br><button class="link" data-open="'+p.id+'">'+esc(p.t)+'</button><p>'+conferences[p.c][0]+(x?' · '+experts[x.who][0]:'')+'</p></div>'+status(p)+'</div>'
 }).join('')+'</div>';
 $('journal').querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>{fill(papers().find(p=>p.id===Number(btn.dataset.open)));location.hash='match';});
}
function dashboard(){
 const {n,fit,review,assigned,share}=metrics(log);
 const items=[['Все заявки',n,'События подачи'],['По тематике',fit,'От двух совпадений'],['Ручная проверка',review,'Меньше двух тем'],['Назначения',assigned,'Выбор подтверждён'],['Доля назначений',share,assigned+' из '+fit+' по теме']];
 $('metrics').innerHTML='<div class="intro"><h1>Метрики подбора</h1><p>Все конференции · Весь период · Только учебные данные этого браузера</p></div><div class="stats">'+items.map(([name,v,info])=>'<div class="panel"><p>'+name+'</p><b>'+v+'</b><small>'+info+'</small></div>').join('')+'</div><div class="panel"><h2>Состояние заявок</h2><div class="track">'+[assigned,fit-assigned,review].map(v=>'<span style="width:'+100*v/(n||1)+'%"></span>').join('')+'</div><div class="legend"><span>Назначено · '+assigned+'</span><span>Ожидают выбора · '+(fit-assigned)+'</span><span>Ручная проверка · '+review+'</span></div><details><summary>Как считаются метрики</summary><p>Источник — локальный журнал событий ниже. Каждое событие submitted создаёт одну заявку. Совпадение минимум двух разных тем конференции означает соответствие. Остальные заявки требуют ручной проверки.</p><p>Событие assigned фиксирует одно подтверждённое назначение на заявку. Доля назначений — число таких событий, делённое на число подходящих заявок, в процентах с округлением до целого. Если подходящих заявок нет, выводится прочерк. Повторы и ошибки сохранения не учитываются.</p></details></div><div class="panel" style="margin-top:20px"><div class="between"><h2>События · '+log.length+'</h2><button class="link" id="export">Скачать JSON</button></div><p class="desc">Две исходные заявки от 1 декабря 2026 года добавлены для демонстрации.</p>'+log.slice().reverse().map(e=>'<div class="row"><div class="main"><small>'+no(e.id)+' · '+date(e.at)+' МСК · '+e.type+'</small><p>'+(e.type==='submitted'?esc(e.t):'Назначен эксперт · '+experts[e.who][0])+'</p></div>'+(e.type==='submitted'?'<span class="badge">'+(e.ok?'По теме':'Ручная проверка')+' · '+e.scope.length+'</span>':'<span class="badge ok">Подтверждено</span>')+'</div>').join('')+'</div>';
 $('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(log,null,2)],{type:'application/json'}));a.download='events21.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
}
$('help').onclick=()=>dialog('Как работает подбор','<p>В учебной базе три конференции и восемь вымышленных экспертов. Не вводите реальные неопубликованные работы или личные данные.</p><p>Система ищет термины в названии и аннотации по словарю. Для выбранной конференции учитываются следующие темы — '+conferences[+$('conf').value][1].map(i=>tags[i]).join(', ')+'.</p><p>При совпадении двух или более тем система предлагает до трёх экспертов по числу общих тем со статьёй. При равенстве выше стоит эксперт с меньшим номером в справочнике. Это подсказка для комитета. Нейросети в демоверсии не используются.</p><p>Конференция и название определяют уникальность заявки. Данные доступны в текущем профиле браузера. Очистка данных сайта удалит ваши изменения.</p>');
function route(){
 const page=Object.keys(pages).includes(location.hash.slice(1))?location.hash.slice(1):'match';
 for(const id of Object.keys(pages)){
 $(id).hidden=page!==id;$('to-'+id).classList.toggle('on',page===id);$('to-'+id).setAttribute('aria-current',page===id?'page':'false');
 }
 if(page==='journal')journal();else if(page==='metrics')dashboard();else result();
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
window.addEventListener('storage',e=>{if(!e.key||e.key===StoreKey){load();route()}});
load();route();
