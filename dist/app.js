import {sources, programs, fields, topics, verified} from './knowledge.js';
import {answerQuestion, containsDocumentId, filterPrograms} from './agent.js';

const strings = {
  ru:{
    skip:'Перейти к чату',navChat:'Помощник',navPrograms:'Программы',navContacts:'Контакты',kicker:'Поступление в Kozybayev University',
    title:'Помощник абитуриента',description:'Подберите программу, уточните условия приёма и составьте свой план поступления.',
    ai:'ИИ',chatTitle:'Чат с помощником',mode:'Поиск по базе поступления',modelMode:'ИИ с ответами по базе поступления',
    reset:'Новый чат',question:'Ваш вопрос',placeholder:'Задайте вопрос о поступлении…',send:'Отправить',
    privacy:'Не указывайте ИИН и данные документов.',modelPrivacy:'В модель передаётся текст вопроса. Не указывайте ИИН и данные документов.',
    privacyBlock:'Похоже, в вопросе есть ИИН. Удалите номер и отправьте вопрос ещё раз.',
    plan:'План поступления',checks:['Выбрать программу','Проверить требования','Подготовить документы','Подать заявление'],
    sources:'Официальные источники',programTitle:'Подбор программ',
    programNote:'Избранные программы бакалавриата. Набор на нужный год проверяйте в официальном перечне.',
    allPrograms:'Программы набора',searchLabel:'Поиск по названию или коду',example:'Например, 6B06102',fieldLabel:'Направление',
    all:'Все направления',empty:'Подходящие программы не найдены. Измените запрос или откройте официальный каталог.',
    contact:'Приёмная комиссия',address:'Петропавловск, ул. Пушкина, 86Б, ауд. 131',
    disclaimer:'Справочный сервис. Условия и сроки проверяйте на сайте университета.',
    checked:'Источники сверены',nav:'Разделы сайта',lang:'Язык интерфейса',dialog:'Диалог',quick:'Популярные вопросы',
    side:'План и официальные источники',author:'Помощник',you:'Вы',
    welcome:'Здравствуйте! Помогу найти программу и разобраться с документами, грантами и ЕНТ. Для точного ответа укажите год поступления.',
    catalogQuestion:'Какие есть ИТ-программы?',catalogChip:'ИТ-программы',
    waiting:'Ищу ответ…',generated:'Ответ модели по базе'
  },
  kk:{
    skip:'Чатқа өту',navChat:'Көмекші',navPrograms:'Бағдарламалар',navContacts:'Байланыс',kicker:'Kozybayev University-ге оқуға түсу',
    title:'Талапкер көмекшісі',description:'Бағдарламаны таңдаңыз, қабылдау талаптарын біліңіз және оқуға түсу жоспарын құрыңыз.',
    ai:'ЖИ',chatTitle:'Көмекшімен чат',mode:'Қабылдау дерекқорынан іздеу',modelMode:'Қабылдау дерекқорына сүйенетін ЖИ',
    reset:'Жаңа чат',question:'Сұрағыңыз',placeholder:'Оқуға түсу туралы сұрақ қойыңыз…',send:'Жіберу',
    privacy:'ЖСН мен құжат деректерін көрсетпеңіз.',modelPrivacy:'Сұрақ мәтіні модельге жіберіледі. ЖСН мен құжат деректерін көрсетпеңіз.',
    privacyBlock:'Сұрақта ЖСН болуы мүмкін. Нөмірді өшіріп, сұрақты қайта жіберіңіз.',
    plan:'Оқуға түсу жоспары',checks:['Бағдарлама таңдау','Талаптарды тексеру','Құжаттарды дайындау','Өтініш беру'],
    sources:'Ресми дереккөздер',programTitle:'Бағдарлама таңдау',
    programNote:'Бакалавриаттың кейбір бағдарламалары. Қажетті жылы қабылдау бар-жоғын ресми тізімнен тексеріңіз.',
    allPrograms:'Қабылдау бағдарламалары',searchLabel:'Атауы немесе коды бойынша іздеу',example:'Мысалы, 6B06102',fieldLabel:'Бағыт',
    all:'Барлық бағыттар',empty:'Сәйкес бағдарлама табылмады. Сұрауды өзгертіңіз немесе ресми каталогты ашыңыз.',
    contact:'Қабылдау комиссиясы',address:'Петропавл, Пушкин көшесі, 86Б, 131-аудитория',
    disclaimer:'Анықтамалық сервис. Талаптар мен мерзімдерді университет сайтынан тексеріңіз.',
    checked:'Дереккөздер тексерілген күн',nav:'Сайт бөлімдері',lang:'Интерфейс тілі',dialog:'Диалог',quick:'Жиі қойылатын сұрақтар',
    side:'Жоспар және ресми дереккөздер',author:'Көмекші',you:'Сіз',
    welcome:'Сәлеметсіз бе! Бағдарлама табуға, құжаттар, гранттар және ҰБТ туралы білуге көмектесемін. Нақты жауап үшін қабылдау жылыңызды көрсетіңіз.',
    catalogQuestion:'IT бойынша қандай бағдарламалар бар?',catalogChip:'IT бағдарламалары',
    waiting:'Жауап іздеп жатырмын…',generated:'Дерекқорға сүйенген модель жауабы'
  }
};

const byId = id => document.getElementById(id);
function make(tag, text, className) {
  const el = document.createElement(tag);
  if(text !== undefined) el.textContent=text;
  if(className) el.className=className;
  return el;
}
function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem('ku-admissions-'+key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('ku-admissions-'+key,JSON.stringify(value)); } catch { /* storage is optional */ }
}
let language = stored('language','ru') === 'kk' ? 'kk' : 'ru';
const initialPlan = stored('plan',[]);
const checked = Array.from({length:4}, (_,i)=>Array.isArray(initialPlan)&&initialPlan[i]===true);
let context = {};
let active = null;
let generation = false;
const ui = () => strings[language];
const messages = byId('messages');
const question = byId('question');

function link(id, lang, label) {
  const entry=sources[id];
  const anchor=make('a',label ?? entry.label[lang]);
  anchor.href=entry.url[lang];
  anchor.target='_blank';
  anchor.rel='noopener';
  return anchor;
}
function renderMessage(item) {
  const data=strings[item.language ?? language];
  const block=make('article',undefined,'message'+(item.type==='user'?' user':''));
  block.lang=item.language ?? language;
  if(item.type==='user'){block.setAttribute('aria-label',data.you);block.append(make('p',item.text));return block;}
  if(item.type==='welcome'){block.append(make('strong',data.author),make('p',data.welcome));return block;}
  if(item.type==='pending'){block.append(make('p',data.waiting));return block;}
  if(item.type==='privacy'){block.append(make('p',data.privacyBlock));return block;}
  if(item.generated){
    block.append(make('strong',data.generated),make('p',item.generated));
  } else {
    for(const section of item.answer.sections){
      if(section.label) block.append(make('strong',section.label));
      block.append(make('p',section.text));
    }
  }
  if(item.answer.programIds.length){
    const list=make('ul');
    for(const program of programs.filter(p=>item.answer.programIds.includes(p.code))){
      const li=make('li');
      li.append(link(program.src,item.language, program.code+' '+program.name[item.language]));
      list.append(li);
    }
    block.append(list);
  }
  if(item.answer.refs.length){
    const refs=make('div',undefined,'refs');
    refs.setAttribute('aria-label',data.sources);
    for(const id of item.answer.refs) refs.append(link(id,item.language));
    block.append(refs);
  }
  return block;
}
function resetChat(){
  active?.abort();
  active=null;
  context={};
  question.value='';
  messages.replaceChildren(renderMessage({type:'welcome'}));
}
async function send(message){
  const value=message.trim();
  if(!value || value.length>600 || active) return;
  if(containsDocumentId(value)){
    const item={type:'privacy',language};
    messages.append(renderMessage(item));
    messages.scrollTop=messages.scrollHeight;
    return;
  }
  const answer=answerQuestion(value,language,context);
  const priorContext=context;
  context={field:answer.field};
  const entry={type:'user',text:value,language};
  const result={type:'answer',language,answer};
  messages.append(renderMessage(entry));
  question.value='';
  if(generation && answer.known){
    const controller=new AbortController();
    active=controller;
    const pending=renderMessage({type:'pending',language});
    messages.append(pending);
    messages.scrollTop=messages.scrollHeight;
    try {
      const response=await fetch('./api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message:value,language,context:priorContext}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
      if(response.ok){
        const data=await response.json();
        if(typeof data.text==='string' && data.text.trim() && data.text.length<=2200) result.generated=data.text.trim();
      }
    } catch { /* the evidence-based answer is already available */ }
    if(active!==controller) return;
    active=null;
    pending.remove();
  }
  const rendered=renderMessage(result);
  messages.append(rendered);
  messages.scrollTop=rendered.offsetTop-19;
}
function updateProgress(){
  const total=checked.filter(Boolean).length;
  byId('plan-count').textContent=total+' / 4';
  byId('progress').value=total;
}
function renderPlan(){
  byId('checklist').replaceChildren(...ui().checks.map((title,i)=>{
    const label=make('label',undefined,'check');
    const input=make('input');
    input.type='checkbox';
    input.checked=checked[i];
    input.addEventListener('change',()=>{
      checked[i]=input.checked;
      save('plan',checked);
      updateProgress();
    });
    label.append(input,make('span',title));
    return label;
  }));
  updateProgress();
}
function renderCatalog(){
  const chosen=byId('program-field').value || 'all';
  const list=filterPrograms(byId('program-search').value,chosen,language);
  byId('program-list').replaceChildren(...(list.length
    ? list.map(program=>{
      const a=link(program.src,language,'');
      a.className='program-item';
      a.append(make('span',program.code+' · '+fields[program.field][language],'program-code'),make('strong',program.name[language]));
      a.setAttribute('aria-label',program.code+' '+program.name[language]+' — '+sources[program.src].label[language]);
      return a;
    })
    : [make('p',ui().empty,'program-empty')]));
}
function updateMode(){
  byId('mode').textContent=generation?ui().modelMode:ui().mode;
  document.querySelector('.hint').textContent=generation?ui().modelPrivacy:ui().privacy;
}
function render(){
  document.documentElement.lang=language;
  document.title=ui().title+' · Kozybayev University';
  for(const el of document.querySelectorAll('[data-i]')) el.textContent=ui()[el.dataset.i];
  for(const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed',String(button.dataset.lang===language));
  for(const [id,key] of [['navigation','nav'],['languages','lang'],['messages','dialog'],['quick','quick'],['sidebar','side']]) byId(id).setAttribute('aria-label',ui()[key]);
  question.placeholder=ui().placeholder;
  byId('program-search').placeholder=ui().example;
  byId('all-programs').href=sources.intake.url[language];
  byId('links').replaceChildren(...['admission','intake','rules','dorm'].map(id=>link(id,language)));
  const formatted=verified.split('-').reverse().join('.');
  byId('checked').textContent=ui().checked+' '+formatted;
  byId('quick').replaceChildren(...[[ui().catalogChip,ui().catalogQuestion],...['documents','grant','dorm'].map(id=>[topics[id].label[language],topics[id].label[language]])].map(([label,value])=>{
    const button=make('button',label);
    button.type='button';
    button.addEventListener('click',()=>send(value));
    return button;
  }));
  const select=byId('program-field');
  const field=select.value || 'all';
  select.replaceChildren(...[['all',ui().all],...Object.entries(fields).map(([id,labels])=>[id,labels[language]])].map(([id,label])=>{
    const option=make('option',label);
    option.value=id;
    return option;
  }));
  select.value=field;
  renderPlan();
  renderCatalog();
  updateMode();
  if(messages.firstChild) messages.firstChild.replaceWith(renderMessage({type:'welcome'}));
}
for(const button of document.querySelectorAll('[data-lang]')) button.addEventListener('click',()=>{
  language=button.dataset.lang;
  save('language',language);
  render();
});
byId('reset').addEventListener('click',()=>{resetChat();question.focus();});
byId('chat-form').addEventListener('submit',event=>{event.preventDefault();send(question.value);});
question.addEventListener('keydown',event=>{
  if(event.key==='Enter' && !event.shiftKey && !event.isComposing){
    event.preventDefault();
    byId('chat-form').requestSubmit();
  }
});
byId('program-field').addEventListener('change',renderCatalog);
byId('program-search').addEventListener('input',renderCatalog);
render();
resetChat();
fetch('./api/config',{signal:AbortSignal.timeout(3000)}).then(response=>{
  if(response.ok && response.headers.get('content-type')?.includes('application/json')) return response.json();
}).then(config=>{
  generation=config?.generation===true;
  updateMode();
}).catch(()=>{});
