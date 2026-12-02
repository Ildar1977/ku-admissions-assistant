import {analyze,limits,normalize,parseCSV,reportCSV,sourceUrl,statusLabels} from './engine.js';
import {demoDocuments,demoProgram,demoRole} from './demo.js';

const byId = id=>document.getElementById(id);
const make = (tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  if(cls) el.className=cls;
  return el;
};
const $rows=byId('rows');
const $details=byId('details');
const $notice=byId('notice');
const options={confirm:'Подтверждено',revise:'Требует уточнения',reject:'Отклонено'};
const groupLabels={
  market:['Рынок труда','Вакансии, технические задания и брифы предприятий-партнёров.'],
  university:['Образовательная программа','Силлабусы, результаты обучения, лабораторные и задания для практики.']
};
let documents, demo, current, selected;
let reviews=Object.create(null);
let panel='matrix';
let readyServer=false;
let epoch=0;
let inputRevision=0;
let documentSession=0;

function notice(message='',success=false){
  $notice.textContent=message;
  $notice.classList.toggle('success',success);
}
function show(next){
  panel=next;
  for(const id of ['matrix','sources','method']){
    byId(id).hidden=id!==panel;
    const button=byId(id+'-tab');
    if(id===panel) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
}
function toggleExports(enabled){
  byId('csv').disabled=!enabled;
  byId('print').disabled=!enabled;
}
function updateCount(){
  byId('source-count').textContent=String(documents.length);
}
function touch(){
  inputRevision++;
  toggleExports(false);
  notice('Материалы изменились. Запустите анализ, чтобы обновить матрицу и сформировать отчёт.');
}
function setSeed(loadDemo){
  demo=loadDemo;
  documents=loadDemo?structuredClone(demoDocuments):[];
  documentSession++;
  byId('program').value=loadDemo?demoProgram:'';
  byId('role').value=loadDemo?demoRole:'';
  byId('input-mode').textContent=loadDemo
    ?'Открыт демонстрационный набор. Для собственного исследования начните с пустого набора.'
    :'Добавьте минимум один материал рынка и один учебный источник.';
  byId('source-error').textContent='';
  inputRevision++;
  updateCount();
  renderSources();
}
function linkOrText(evidence,includeUrl=false){
  if(!evidence.url) return document.createTextNode(evidence.title);
  const link=make('a',includeUrl?evidence.title+' ('+evidence.url+')':evidence.title);
  link.href=evidence.url;
  link.rel='noopener noreferrer';
  link.target='_blank';
  return link;
}
function appendEvidence(target,heading,hits,{limit=Infinity,forPrint=false}={}){
  target.append(make('h4',heading));
  if(!hits.length){target.append(make('p','Совпадений в загруженных материалах не найдено.'));return;}
  for(const e of hits.slice(0,limit)){
    const quote=make('blockquote');
    const cite=make('cite');
    cite.append(linkOrText(e,forPrint));
    quote.append(cite,document.createTextNode(e.example));
    target.append(quote);
  }
}
function renderReview(row){
  const form=make('form',undefined,'review');
  const decision=make('select');
  const note=make('textarea');
  const status=make('p');
  status.setAttribute('role','status');
  note.maxLength=1200;note.rows=2;
  const decisionLabel=make('label','Экспертное решение');
  const noteLabel=make('label','Комментарий эксперта');
  decision.append(new Option('Ожидает проверки',''),...Object.entries(options).map(([id,label])=>new Option(label,id)));
  const review=reviews[row.id]??{};
  decision.value=review.decision??'';
  note.value=review.note??'';
  decisionLabel.append(decision);
  noteLabel.append(note);
  const save=make('button','Сохранить отметку','outline');
  save.type='submit';
  form.append(decisionLabel,noteLabel,save,status);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    reviews[row.id]={decision:decision.value,note:note.value.trim()};
    status.textContent='Отметка сохранена для текущего отчёта.';
  });
  return form;
}
function renderAssistant(row,target){
  if(!readyServer) return;
  const box=make('section',undefined,'advanced print-hide');
  const description=make('p','По запросу модель получит название навыка и фрагменты материалов текущего анализа.');
  const button=make('button','Пояснение ИИ','outline');
  button.type='button';
  const output=make('pre');
  output.setAttribute('role','status');
  box.append(description,button,output);
  button.addEventListener('click',async()=>{
    const startedEpoch=epoch;
    button.disabled=true;
    output.textContent='Подбираю фрагменты и формирую пояснение…';
    try {
      const response=await fetch('./api/explain',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({skill:row.skill,status:statusLabels[row.status],
          market:row.evidence.market.slice(0,4).map(({example})=>example),
          university:current.documents.filter(d=>d.group==='university').slice(0,12).map(d=>({title:d.title,text:d.text.slice(0,3500)}))}),
        signal:AbortSignal.timeout(25000)});
      const data=await response.json();
      if(!response.ok || typeof data.explanation!=='string') throw new Error(data.detail||'Сервис временно недоступен.');
      if(startedEpoch!==epoch || selected!==row.id) return;
      output.textContent=['Пояснение для эксперта',data.explanation,...data.candidates.map(c=>'Материал для сверки: '+c.title+' — '+c.quote)].join('\n\n');
    }catch(error){
      output.textContent=error.name==='TimeoutError'?'Ответ не получен вовремя. Повторите запрос позже.':String(error.message).slice(0,220);
    }finally{button.disabled=false;}
  });
  target.append(box);
}
function renderDetails(row){
  $details.replaceChildren();
  if(!row){
    $details.append(make('h3','Доказательства'),make('p','Здесь появятся фрагменты для выбранного навыка.'));
    return;
  }
  const title=make('h3',row.skill);title.id='detail-heading';title.tabIndex=-1;
  $details.append(title,make('span',statusLabels[row.status],'badge '+row.status));
  appendEvidence($details,'Требования рынка',row.evidence.market,{limit:5});
  appendEvidence($details,'Материалы программы',row.evidence.university,{limit:5});
  $details.append(make('h4','Что проверить кафедре'),make('p',row.recommendation),renderReview(row));
  renderAssistant(row,$details);
}
function visibleRows(){
  const query=normalize(byId('filter-text').value);
  const status=byId('filter-status').value;
  return (current?.findings??[]).filter(row=>(!status||row.status===status)&&normalize(row.skill).includes(query));
}
function renderRows(){
  const rows=visibleRows();
  if(!rows.some(row=>row.id===selected)) selected=rows[0]?.id;
  const total=current?.marketCount??0;
  const elements=rows.map(row=>{
    const tr=make('tr');
    tr.classList.toggle('selected',row.id===selected);
    const skill=make('button',row.skill,'row-skill');
    skill.type='button';
    skill.setAttribute('aria-pressed',String(row.id===selected));
    skill.setAttribute('aria-controls','details');
    skill.addEventListener('click',()=>{
      selected=row.id;
      for(const button of $rows.querySelectorAll('.row-skill')){
        button.setAttribute('aria-pressed',String(button===skill));
        button.closest('tr').classList.toggle('selected',button===skill);
      }
      renderDetails(row);
      if(matchMedia('(max-width:900px)').matches) byId('detail-heading').focus();
    });
    const name=make('td');name.append(skill);
    const tag=make('td');tag.append(make('span',statusLabels[row.status],'badge '+row.status));
    tr.append(name,make('td',row.frequency+' / '+total+' · '+Math.round(row.demand*100)+'%','demand'),tag,make('td',String(row.priority),'priority'));
    return tr;
  });
  if(!elements.length){
    const tr=make('tr');
    const cell=make('td',current?.findings.length?'По фильтру навыки не найдены.':'Навыки не распознаны. Добавьте в материал рынка строку «Навыки: …».');
    cell.colSpan=4;tr.append(cell);elements.push(tr);
  }
  $rows.replaceChildren(...elements);
  renderDetails(rows.find(r=>r.id===selected));
  byId('matrix-foot').textContent=current?'Показано '+rows.length+' из '+current.findings.length+' навыков. Спрос рассчитан по загруженной выборке.':'';
}
function renderReport(){
  const {findings,program,role,demo,marketCount,universityCount}=current;
  byId('data-label').textContent=demo?'ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ':'ПОЛЬЗОВАТЕЛЬСКИЕ МАТЕРИАЛЫ';
  byId('report-title').textContent=program;
  byId('report-meta').textContent=role+' · Рынок: '+marketCount+' · Программа: '+universityCount;
  const metrics=[['Навыков в выборке','',findings.length],['Не найдено','missing'],['Частично','partial'],['Покрыто','covered']];
  byId('summary').replaceChildren(...metrics.map(([label,status,total])=>{
    const box=make('div',undefined,'metric '+status);
    box.append(make('strong',String(total??findings.filter(row=>row.status===status).length)),make('span',label));
    return box;
  }));
  toggleExports(findings.length>0);
  renderRows();
}
function run(announce=true){
  try {
    const docSnapshot=structuredClone(documents).filter(d=>d.text.trim());
    for(const doc of docSnapshot){
      if(!doc.title.trim()) throw new Error('Укажите название каждого непустого источника.');
      if(doc.url.trim()&&!sourceUrl(doc.url.trim())) throw new Error('Укажите ссылку http:// или https:// либо оставьте поле ссылки пустым. Источник: '+doc.title);
    }
    const findings=analyze(docSnapshot);
    if(!current || current.revision!==inputRevision) reviews=Object.create(null);
    epoch++;
    current={findings,documents:docSnapshot,revision:inputRevision,demo,
      program:byId('program').value.trim()||'Образовательная программа',
      role:byId('role').value.trim()||'Выбранная выборка рынка',
      marketCount:docSnapshot.filter(d=>d.group==='market').length,
      universityCount:docSnapshot.filter(d=>d.group==='university').length};
    selected=findings[0]?.id;
    byId('filter-status').value='';
    byId('filter-text').value='';
    show('matrix');
    renderReport();
    if(announce) notice(findings.length?'Анализ завершён.': 'Совпадений нет. Укажите навыки в источнике рынка.',!!findings.length);
  }catch(error){notice(error.message);show('sources');}
}
function newDoc(group,fields={}){
  return {id:globalThis.crypto.randomUUID(),group,title:'',text:'',url:'',...fields};
}
function field(label,name,doc,tag='input',type='text',maxlength=180){
  const wrapper=make('label',label);
  const input=make(tag);
  if(tag==='input') input.type=type;
  else input.rows=6;
  input.value=doc[name];
  input.maxLength=maxlength;
  wrapper.append(input);
  input.addEventListener('input',()=>{doc[name]=input.value;touch();});
  return [wrapper,input];
}
function docCard(doc,index,open){
  const card=make('details');
  card.open=open;
  const summary=make('summary',doc.title||'Источник '+(index+1));
  const form=make('div',undefined,'doc-fields');
  const [title,titleInput]=field('Название источника','title',doc);
  titleInput.addEventListener('input',()=>{summary.textContent=doc.title||'Источник '+(index+1);});
  const [url]=field('Ссылка (необязательно)','url',doc,'input','url',500);
  const [text]=field('Текст','text',doc,'textarea',undefined,limits.text);
  const remove=make('button','Удалить источник','outline');
  remove.type='button';
  remove.addEventListener('click',()=>{
    documents=documents.filter(x=>x.id!==doc.id);
    touch();renderSources();
    byId('add-'+doc.group).focus();
  });
  form.append(title,url,text,remove);
  card.append(summary,form);
  return card;
}
async function importFiles(files,group){
  byId('source-error').textContent='';
  const session=documentSession;
  try {
    const entries=[];
    for(const file of files){
      if(file.size>limits.file) throw new Error('Файл слишком большой: '+file.name);
      const suffix=file.name.split('.').at(-1).toLowerCase();
      if(!['txt','md','csv','tsv'].includes(suffix)) throw new Error('Поддерживаются TXT, MD, CSV и TSV: '+file.name);
      const text=(await file.text()).trim();
      if(!text) throw new Error('Файл пуст: '+file.name);
      if(text.includes('\uFFFD')||text.includes('\u0000')) throw new Error('Сохраните файл в кодировке UTF-8: '+file.name);
      const parsed=['csv','tsv'].includes(suffix)?parseCSV(text):[{title:file.name,text,url:''}];
      if(!parsed.length) throw new Error('В файле нет источников с текстом: '+file.name);
      entries.push(...parsed.map(data=>newDoc(group,data)));
      if(entries.length+documents.length>limits.documents) throw new Error('Лимит набора: '+limits.documents+' источников.');
    }
    if(entries.some(d=>d.text.length>limits.text)) throw new Error('Разделите длинный текст. Лимит одного источника: '+limits.text+' символов.');
    if(session!==documentSession||!entries.length) return;
    documents.push(...entries);
    touch();renderSources();
    byId('source-error').textContent='Импортировано источников: '+entries.length+'.';
  }catch(error){if(session===documentSession)byId('source-error').textContent=error.message;}
}
function renderSources(openId){
  updateCount();
  byId('source-grid').replaceChildren(...Object.entries(groupLabels).map(([group,[label,help]])=>{
    const card=make('section',undefined,'panel source-panel');
    const controls=make('div',undefined,'source-tools');
    controls.append(make('h3',label));
    const add=make('button','Добавить текст','outline');
    add.id='add-'+group;add.type='button';
    add.addEventListener('click',()=>{
      if(documents.length>=limits.documents){byId('source-error').textContent='Достигнут лимит источников.';return;}
      const entry=newDoc(group);
      documents.push(entry);touch();renderSources(entry.id);
      byId('doc-'+entry.id)?.querySelector('input')?.focus();
    });
    const input=make('input');
    input.type='file';input.multiple=true;input.accept='.txt,.md,.csv,.tsv';
    input.setAttribute('aria-label','Импорт файлов: '+label);
    input.addEventListener('change',()=>importFiles(input.files,group));
    const toolbar=make('div',undefined,'source-tools');
    toolbar.append(add,input);
    const list=make('div',undefined,'doc-list');
    const entries=documents.filter(d=>d.group===group);
    list.append(...(entries.length?entries.map((doc,i)=>{
      const item=docCard(doc,i,doc.id===openId);item.id='doc-'+doc.id;return item;
    }):[make('p','Источники пока не добавлены.')]));
    card.append(controls,make('p',help+' Импорт: TXT, MD, CSV или TSV (UTF-8).'),toolbar,list);
    return card;
  }));
}
function printReport(){
  if(!current||current.revision!==inputRevision) return;
  const print=byId('print-report');
  print.replaceChildren(make('h3','Доказательства, рекомендации и экспертные отметки'));
  for(const row of current.findings){
    const item=make('article');
    item.append(make('h4',row.skill+' · '+statusLabels[row.status]+' · Приоритет '+row.priority));
    appendEvidence(item,'Рынок',row.evidence.market,{forPrint:true});
    appendEvidence(item,'Программа',row.evidence.university,{forPrint:true});
    item.append(make('p',row.recommendation));
    const review=reviews[row.id];
    if(review) item.append(make('p','Решение эксперта: '+(options[review.decision]??'Ожидает проверки')+(review.note?' · '+review.note:'')));
    print.append(item);
  }
  byId('filter-text').value='';byId('filter-status').value='';renderRows();
  window.print();
}
function download(){
  if(!current||current.revision!==inputRevision) return;
  const reportReviews=Object.fromEntries(Object.entries(reviews).map(([id,review])=>[id,{...review,decision:options[review.decision]??''}]));
  const blob=new Blob([reportCSV(current.findings,reportReviews)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const link=make('a');link.href=url;link.download='trenchwork-analysis.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

for(const button of document.querySelectorAll('[data-panel]')) button.addEventListener('click',()=>show(button.dataset.panel));
byId('run').addEventListener('click',()=>run());
byId('reset').addEventListener('click',()=>{
  if(inputRevision!==current?.revision&&!demo&&documents.length&&!confirm('Заменить текущие материалы демонстрационным набором?')) return;
  setSeed(true);run();
});
byId('new-data').addEventListener('click',()=>{
  if(!demo&&documents.length&&!confirm('Удалить все источники из текущего набора?')) return;
  setSeed(false);touch();show('sources');byId('program').focus();
});
for(const id of ['program','role']) byId(id).addEventListener('input',touch);
byId('filter-status').addEventListener('change',renderRows);
byId('filter-text').addEventListener('input',renderRows);
byId('csv').addEventListener('click',download);
byId('print').addEventListener('click',printReport);
setSeed(true);
run(false);
fetch('./api/config',{signal:AbortSignal.timeout(3500)}).then(async r=>{
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json')) return;
  readyServer=(await r.json()).ai===true;
  if(!readyServer) return;
  byId('privacy').textContent='Данные остаются в браузере. Запрос пояснения ИИ передаёт модели фрагменты источников.';
  renderDetails(current.findings.find(row=>row.id===selected));
}).catch(()=>{});
