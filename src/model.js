'use strict';
const StoreKey='review21.education.v1';
const dictionary={
 'обработка языка':'обработк.{0,18}язык|nlp|языков.{1,4} модел|language model|лингвист|текст',
 'эмбеддинги':'эмбеддинг|embedding|векторн.{1,6} представлен|specter',
 'тематические модели':'тематическ.{1,6} модел|lda|topic model',
 'ранжирование':'ранжир|ranking|рекомендател|подбор.{0,12}реценз|рекомендаци|recommend',
 'нейросети':'нейр(онн|осет)|глубок.{1,4} обуч|bert|трансформер|neural|deep learning',
 'машинное обучение':'машинн.{1,4} обуч|machine learning|классификац|обучени.{1,3}модел|регресси',
 'анализ данных':'анализ.{0,4} данн|data (science|analysis)|кластеризац|статистическ',
 'компьютерное зрение':'зрени|изображен|сегментац|computer vision|image',
 'графы':'граф(ов|ы|а|е|ах)|graph|сетевая структур',
 'образование':'обучени.{0,4} студент|образовани|студент|educat|учебн|педагог',
 'электронное обучение':'онлайн.курс|дистанционн|e-learning|цифров.{1,4} сред|lms',
 'оценивание':'успеваемост|оцениван|экзамен|assessment|тестировани',
 'медицина':'медицин|пациент|клинич|medical|patient',
 'диагностика':'диагностик|diagnos|рентген|томограф',
 'биоинформатика':'биоинформат|геном|genom|bioinformat|белк'
};
const tags=Object.keys(dictionary);
const conferences=[
 ['Искусственный интеллект и анализ данных',[0,1,2,3,4,5,6,7,8]],
 ['Цифровые технологии в образовании',[9,10,11,6,3]],
 ['Медицинская информатика',[12,13,14,7,5]]
];
const experts=[
 ['Анна Белова','Компьютерная лингвистика',[0,1,2,4]],
 ['Михаил Орлов','Рекомендательные системы',[3,1,8,5]],
 ['Ирина Соколова','Анализ научных текстов',[0,2,3,6]],
 ['Денис Ким','Компьютерное зрение',[7,4,5,13]],
 ['Софья Миронова','Цифровая педагогика',[9,10,11,3]],
 ['Олег Власов','Образовательная аналитика',[6,9,11,5]],
 ['Мария Волкова','Медицинские изображения',[12,13,7,4]],
 ['Илья Лебедев','Биоинформатика',[12,14,6,8]]
];
const demo=[
 [0,'Подбор рецензентов для научных конференций','Система сопоставляет научные тексты с публикациями экспертов. Для ранжирования используются эмбеддинги SPECTER2, тематическое моделирование LDA и нейросеть SciBERT.'],
 [1,'Анализ успеваемости студентов онлайн-курсов','Исследуем результаты оценивания студентов в LMS. Анализ данных помогает преподавателям выявить сложные учебные задания.'],
 [0,'Архитектура городских площадей XIX века','По архивным материалам исследуется застройка городских площадей и изменение планировки улиц.']
];
function normalize(s){return s.trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ')}
function predict(c,t,a){
 const raw=normalize(t+' '+a);
 const hits=tags.map((tag,i)=>new RegExp(dictionary[tag],'iu').test(raw)?i:-1).filter(i=>i>=0);
 const scope=hits.filter(i=>conferences[c][1].includes(i));
 const ranked=experts.map((e,id)=>({id,match:e[2].filter(i=>hits.includes(i))})).filter(x=>x.match.length).sort((a,b)=>b.match.length-a.match.length||a.id-b.id).slice(0,3);
 return {scope,ranked,ok:scope.length>=2};
}
function check(c,t,a){
 if(!Number.isInteger(c)||!conferences[c])return 'Выберите конференцию.';
 if(normalize(t).length<5||t.length>180||!/[а-яёa-z]/i.test(t))return 'Введите название статьи от 5 до 180 символов с буквами.';
 if(normalize(a).length<30||a.length>4000||!/[а-яёa-z]/i.test(a))return 'Введите аннотацию от 30 до 4000 символов с буквами.';
}
function apply(events,input,at=new Date().toISOString()){
 const {type,c,t,a,id,who}=input;
 if(type==='submitted'){
  const msg=check(c,t,a); if(msg)throw Error(msg);
  const old=events.find(e=>e.type===type&&e.c===c&&normalize(e.t)===normalize(t));
  if(old)return {events,id:old.id,duplicate:true};
  const item={type,id:events.filter(e=>e.type===type).length+1,c,t:t.trim(),a:a.trim(),at,training:true,...predict(c,t,a)};
  return {events:events.concat(item),id:item.id};
 }
 const paper=events.find(e=>e.id===id);
 if(!paper||type!=='assigned'||!paper.ok||!paper.ranked.some(x=>x.id===who))throw Error('Назначение недоступно. Проверьте статью и список кандидатов.');
 if(events.some(e=>e.id===id&&e.type==='assigned'))throw Error('Рецензент уже назначен. Откройте запись в журнале.');
 return {events:events.concat({type,id,who,at,training:true}),id};
}
function samples(){
 let log=[];
 for(const [i,[c,t,a]] of [demo[1],demo[2]].entries()){
  log=apply(log,{type:'submitted',c,t,a},'2026-12-01T10:0'+i+':00Z').events;
 }
 return apply(log,{type:'assigned',id:1,who:4},'2026-12-01T10:03:00Z').events;
}
function metrics(events){
 const submitted=events.filter(e=>e.type==='submitted'), n=submitted.length;
 const fit=submitted.filter(e=>e.ok).length;
 const assigned=events.filter(e=>e.type==='assigned').length;
 return {n,fit,review:n-fit,assigned,share:fit?Math.round(100*assigned/fit)+'%':'—'};
}
function readLog(storage){
 const raw=storage.getItem(StoreKey); if(raw===null)return samples();
 const log=JSON.parse(raw);
 if(!Array.isArray(log))throw Error('Формат данных не распознан.');
 let verified=[];
 for(const e of log){
  const next=apply(verified,e,e.at);
  if(next.duplicate||JSON.stringify(next.events.at(-1))!==JSON.stringify(e)||!Number.isFinite(Date.parse(e.at)))throw Error('Неверные данные.');
  verified=next.events;
 }
 return verified;
}
function writeLog(storage,input,previous){
 const current=readLog(storage);
 if(JSON.stringify(previous)!==JSON.stringify(current))throw Error('Журнал изменился в другой вкладке. Обновите страницу.');
 const result=apply(current,input);
 if(!result.duplicate)storage.setItem(StoreKey,JSON.stringify(result.events));
 return result;
}
if(typeof module!=='undefined')module.exports={apply,samples,metrics,readLog,writeLog,demo,check,predict};
