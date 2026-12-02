const dictionary = [
  ['SQL','язык структурированных запросов','структурированные запросы','sql querying','sql-запросы'],
  ['Power BI','powerbi','microsoft power bi'],
  ['Git','github','gitlab','версионирование кода','контроль версий','version control','нұсқаларды басқару'],
  ['Python','питон'],
  ['pandas','пандам','библиотека pandas'],
  ['ETL','elt','интеграция данных','etl pipeline','пайплайн данных','извлечение преобразование загрузка'],
  ['Визуализация данных','дашборд','дашборды','дашбордов','дашбордқа','dashboard','dashboards','data visualization','визуализацию данных','деректерді визуализациялау'],
  ['Качество данных','качество данных','качества данных','качеству данных','data quality','деректер сапасы'],
  ['Очистка данных','очистка данных','очистить данные','очистить таблицу','data cleaning','data cleansing','деректерді тазалау'],
  ['Excel','электронные таблицы','spreadsheets','электрондық кестелер'],
  ['Tableau'],
  ['Машинное обучение','machine learning','машиналық оқыту','машинного обучения','обучение моделей'],
  ['Статистика','статистический анализ','статистические методы','statistical analysis','статистика'],
  ['A/B-тестирование','ab testing','a b testing','a b тестирование','а б тестирование','а в тестирование','экспериментальный дизайн'],
  ['REST API','restful api','rest api','swagger','openapi'],
  ['JavaScript','js','джаваскрипт'],
  ['TypeScript','ts'],
  ['React','react js'],
  ['HTML','html5'],
  ['CSS','css3'],
  ['Docker','докер','контейнеризация','containerization','контейнеризации'],
  ['Kubernetes','k8s','кубернетес'],
  ['CI/CD','ci cd','continuous integration','непрерывная интеграция','үздіксіз интеграция'],
  ['Linux','линукс'],
  ['PostgreSQL','postgres','постгрес'],
  ['MySQL'],
  ['MongoDB'],
  ['Java','джава'],
  ['C++','cpp'],
  ['C#','c sharp','csharp'],
  ['Тестирование ПО','software testing','unit testing','модульное тестирование','тестирование программ','бағдарламалық жасақтаманы тестілеу'],
  ['Управление проектами','project management','жобаларды басқару'],
  ['Agile','scrum','эджайл','скрам'],
  ['Анализ требований','requirements analysis','сбор требований','талаптарды талдау'],
  ['Кибербезопасность','cybersecurity','информационная безопасность','киберқауіпсіздік'],
  ['AutoCAD','автокад'],
  ['Бережливое производство','lean manufacturing','lean production','lean'],
  ['Управление качеством','quality management','iso 9001','сапаны басқару'],
  ['SolidWorks','solid works'],
  ['SAP'],
  ['Коммуникация','communication skills','коммуникативные навыки','коммуникационные навыки','қарым-қатынас дағдылары'],
  ['Английский язык','английского языка','english proficiency','english language','ағылшын тілі']
];

export const limits = {documents:40,text:24000,file:750000,skills:100};
export const statusLabels = {covered:'Покрыто',partial:'Частичное покрытие',missing:'Не найдено'};
const char = '[\\p{L}\\p{N}]';
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&');
export const normalize = value => value.normalize('NFKC').toLowerCase().replaceAll('ё','е').trim();
const words = value => normalize(value).replace(/[‐‑–—]/gu,'-').replace(/\s+/gu,' ');
const blockers = /(?:не\s+(?:требу\p{L}*|использу\p{L}*|изуча\p{L}*|нуж\p{L}*|препода\p{L}*|предусмотр\p{L}*|применя\p{L}*|вход\p{L}*)|без\s+применения|\bnot required\b|\bnot covered\b|қажет емес|оқытылмайды)/iu;
const practice = /(?:практич\p{L}*|лаборатор\p{L}*|практикум|примен\p{L}*|выполн\p{L}*|разработа\p{L}*|разрабатыв\p{L}*|настро\p{L}*|(?:итогов\p{L}*|учебн\p{L}*|командн\p{L}*)\s+проект|\bhands-on\b|\bimplement\p{L}*|\blab(?:oratory)?\b|тәжіриб\p{L}*|зертхан\p{L}*|қолдан\p{L}*)/iu;
const explicit = /^\s*(?:навыки|компетенции|skills|дағдылар)\s*:\s*(.+)$/gimu;

const matcher = alias => new RegExp(`(?<!${char})${escape(words(alias)).replaceAll(' ','\\s+')}(?!${char})`,'iu');
const knownSkills = dictionary.map(([label,...aliases])=>({id:normalize(label),label,match:[label,...aliases].map(matcher)}));
const knownAlias = new Set(dictionary.flat().map(words));

export function sourceUrl(value){
  if(!value) return '';
  try {const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';} catch {return '';}
}
function passages(text){
  return text.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}\d])/u)
    .flatMap(line=>line.split(/\s*[;•]\s*/u))
    .map(line=>line.trim()).filter(Boolean);
}
function getSkills(documents){
  const custom=new Map();
  for(const doc of documents.filter(doc=>doc.group==='market')){
    for(const [,list] of doc.text.matchAll(explicit)){
      for(const label of list.split(/[,;|]/u).map(s=>s.trim())){
        const id=words(label);
        if(id.length>=2 && id.length<=65 && /[\p{L}]/u.test(id) && !knownAlias.has(id) && !custom.has(id)){
          if(custom.size>=limits.skills-knownSkills.length) throw new Error('Слишком много новых навыков в строках «Навыки: …». Сократите перечни.');
          custom.set(id,{id,label,match:[matcher(id)]});
        }
      }
    }
  }
  return [...knownSkills,...custom.values()];
}
const clip = value => value.length<=750 ? value : value.slice(0,747)+'…';
const action = (status,label) => status==='missing'
  ? 'Добавить измеримый результат обучения и практическое задание по теме «'+label+'». Предложить партнёру проверить критерии выполнения.'
  : status==='partial'
    ? 'Дополнить теорию оцениваемым практикумом по теме «'+label+'». Зафиксировать критерии в силлабусе.'
    : 'Сохранить практическое задание и сверить его сложность с требованиями работодателей.';

export function analyze(documents){
  if(documents.length>limits.documents) throw new Error('За один анализ можно добавить до '+limits.documents+' источников.');
  if(documents.some(d=>d.text.length>limits.text)) throw new Error('Один источник может содержать до '+limits.text+' символов.');
  const groups = {market:documents.filter(d=>d.group==='market'&&d.text.trim()),university:documents.filter(d=>d.group==='university'&&d.text.trim())};
  if(!groups.market.length || !groups.university.length) throw new Error('Добавьте как минимум один источник рынка и один учебный источник с текстом.');
  const prepared = Object.fromEntries(Object.entries(groups).map(([key,list])=>[key,list.map(doc=>({doc,passages:passages(doc.text).filter(line=>!blockers.test(line))}))]));
  const findings=[];
  for(const skill of getSkills(documents)){
    const evidence=Object.fromEntries(Object.entries(prepared).map(([group,list])=>[group,list.flatMap(({doc,passages})=>{
      const hits=passages.filter(line=>skill.match.some(regex=>regex.test(words(line))));
      const scored=hits.map(line=>({id:doc.id,title:doc.title,url:sourceUrl(doc.url),example:clip(line),practice:group==='university'&&practice.test(line)}));
      return scored.sort((a,b)=>Number(b.practice)-Number(a.practice)).slice(0,2);
    })]));
    if(!evidence.market.length) continue;
    const frequency=new Set(evidence.market.map(hit=>hit.id)).size;
    const status=evidence.university.some(hit=>hit.practice)?'covered':evidence.university.length?'partial':'missing';
    const demand=frequency/groups.market.length;
    findings.push({id:skill.id,skill:skill.label,frequency,demand,status,priority:Math.round(demand*100*(status==='missing'?1:status==='partial'?0.5:0)),
      evidence,recommendation:action(status,skill.label)});
  }
  return findings.sort((a,b)=>b.priority-a.priority||b.frequency-a.frequency||a.skill.localeCompare(b.skill,'ru'));
}

export function parseCSV(text){
  const clean=text.replace(/^\uFEFF/u,'');
  const header=clean.split(/\r?\n/u,1)[0];
  const separator=header.includes(';')?';':header.includes('\t')?'\t':',';
  const rows=[];
  let row=[],value='',quoted=false;
  for(let i=0;i<clean.length;i++){
    const ch=clean[i];
    if(ch==='"'){
      if(quoted&&clean[i+1]==='"'){value+='"';i++;}
      else quoted=!quoted;
    }else if(!quoted&&ch===separator){row.push(value);value='';}
    else if(!quoted&&(ch==='\n'||ch==='\r')){
      row.push(value);rows.push(row);row=[];value='';
      if(ch==='\r'&&clean[i+1]==='\n')i++;
    }else value+=ch;
  }
  if(quoted) throw new Error('В CSV обнаружена незакрытая кавычка.');
  if(value||row.length){row.push(value);rows.push(row);}
  const headings=(rows.shift()??[]).map(normalize);
  const index=(...names)=>headings.findIndex(h=>names.includes(h));
  const bodyIndex=index('text','текст','content','description','requirements','описание','требования');
  const titleIndex=index('title','название','source','источник');
  const urlIndex=index('url','link','ссылка');
  if(bodyIndex<0) throw new Error('В CSV нужна колонка text или «текст». Колонки title и url необязательны.');
  return rows.filter(r=>r[bodyIndex]?.trim()).map((r,i)=>({title:r[titleIndex]?.trim()||'Строка '+(i+2),text:r[bodyIndex].trim(),url:sourceUrl(r[urlIndex]?.trim())}));
}

export function reportCSV(findings, reviews={}){
  const quote = value => {
    const text=String(value??'');
    const protectedText=/^(?:[\t\r\n]|\s*[=+\-@])/u.test(text)?"'"+text:text;
    return '"'+protectedText.replaceAll('"','""')+'"';
  };
  const lines=[['Навык','Число источников рынка','Доля, %','Оценка алгоритма','Приоритет','Свидетельства рынка','Свидетельства программы','Рекомендация','Решение эксперта','Комментарий']];
  const evidence=list=>list.map(e=>e.title+(e.url?' ('+e.url+')':'')+': '+e.example).join(' | ');
  for(const row of findings){
    lines.push([row.skill,row.frequency,Math.round(row.demand*100),statusLabels[row.status],row.priority,
      evidence(row.evidence.market),evidence(row.evidence.university),row.recommendation,reviews[row.id]?.decision,reviews[row.id]?.note]);
  }
  return '\uFEFF'+lines.map(line=>line.map(quote).join(';')).join('\r\n');
}
