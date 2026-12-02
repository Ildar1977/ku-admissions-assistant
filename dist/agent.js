import {topics, programs, fields, contact} from './knowledge.js';

const fieldTerms = {
  it:['it','ит','айти','ақпараттық','информатик','программ','бағдарламалау','информацион','разработ','данных','деректер','б057','b057'],
  education:['педагог','учител','мұғалім','инклюз'],
  business:['эконом','бизнес','менеджмент','финанс','қаржы'],
  science:['биотех','биолог','зертхан'],
  engineering:['инженер','робот','энергетик']
};
const generalProgramTerms = ['программ', 'специальност','мамандық','бағдарлама','каталог','подбери','таңдау','таңдауға','таңдасам'];
const normalize = query => query.toLowerCase().normalize('NFKC').replaceAll('ё','е').replace(/(\d)в/gu,'$1b');
const words = query => normalize(query).match(/[\p{L}\p{N}]+/gu) ?? [];
const score = (query, tokens, keys) => keys.reduce((total,key) =>
  total + (key.includes(' ') || key.includes('-') ? (query.includes(key) ? 2 : 0)
    : tokens.some(word => key.length <= 3 ? key === word : word.startsWith(key)) ? 1 : 0),0);
const tr = (language,ru,kk) => language === 'kk' ? kk : ru;

export function answerQuestion(message, language = 'ru', context = {}) {
  const query = normalize(message);
  const tokens = words(query);
  const key = Object.keys(fieldTerms).map(id => [id, score(query,tokens,fieldTerms[id])])
    .sort((a,b)=>b[1]-a[1])[0];
  const field = key[1] > 0 ? key[0] : null;
  const ranked = Object.entries(topics).map(([id,entry])=>[id,score(query,tokens,entry.terms)])
    .filter(([,value])=>value > 0).sort((a,b)=>b[1]-a[1]);
  const substantive = ranked.filter(([id])=>id !== 'start');
  const matching = programs.filter(program => tokens.includes(program.code.toLowerCase()));
  const exact = matching.length > 0 ? matching : programs.filter(program => [program.name.ru,program.name.kk].some(name => {
    const cleaned = normalize(name).split(' (')[0];
    return cleaned.length > 9 && query.includes(cleaned);
  }));
  const refs = new Set();
  const sections = [];
  let programIds = [];
  const add = (id,text) => {
    sections.push({label:topics[id].label[language], text:text ?? topics[id].text[language]});
    topics[id].refs.forEach(ref=>refs.add(ref));
  };
  const comparison = !!score(query,tokens,['сравн','разниц','отлич','салыстыр','айырмаш']);
  const selection = !!score(query,tokens,generalProgramTerms);
  const programRequested = exact.length > 0 || field && (!substantive.length || selection || comparison);
  const displayField = field ?? (comparison || selection ? context.field : null);
  if (programRequested || !substantive.length && (selection || comparison && displayField)) {
    const list = exact.length ? exact : displayField ? programs.filter(p=>p.field === displayField) : [];
    programIds = list.map(p=>p.code);
    if (list.length && !substantive.some(([id])=>['testing','tuition','dates'].includes(id)) || !list.length) {
      sections.push({
        label:tr(language,'Выбор программы','Бағдарлама таңдау'),
        text:list.length
          ? tr(language,'Ниже — подходящие позиции из каталога. Сверьте наличие набора и язык обучения для нужного года.','Төменде каталогтағы сәйкес бағдарламалар берілген. Қажетті жылы қабылдау бар-жоғын және оқу тілін тексеріңіз.')
          : tr(language,'Выберите направление или назовите интересы и профильные предметы. В подборку включены отдельные программы бакалавриата. Полный список есть в официальном каталоге.','Бағытты таңдаңыз немесе қызығушылықтарыңыз бен бейіндік пәндеріңізді жазыңыз. Мұнда бакалавриаттың кейбір бағдарламалары бар. Толық тізім ресми каталогта берілген.')
      });
    }
    list.forEach(p=>refs.add(p.src));
    refs.add('intake');
    if (!list.length) refs.add('catalog');
  }
  const year = query.match(/\b20\d{2}\b/u)?.[0];
  const routed = substantive.length ? substantive.map(([id])=>id).slice(0,3) : !sections.length && ranked.length ? ['start'] : [];
  if (routed.includes('graduate') && routed.includes('documents')) {
    routed.splice(routed.indexOf('documents'),1);
  }
  for (const id of routed) {
    if (id === 'dates' && year === '2026') {
      add('dates',tr(language,
        'В кампании 2026 года университет сообщил о начале приёма документов 20 июня и завершении общего приёма 25 августа. Заявления на конкурс грантов принимали с 13 по 20 июля. Эти даты относятся к кампании 2026 года.',
        '2026 жылғы науқанда университет құжаттарды қабылдау 20 маусымда басталып, жалпы қабылдау 25 тамызда аяқталатынын хабарлады. Грант конкурсына өтініштер 13–20 шілдеде қабылданды. Бұл күндер 2026 жылғы науқанға қатысты.'));
      refs.add('campaign26');
      refs.add('start26');
    } else if (id === 'tuition' && year && Number(year) > 2026) {
      sections.push({label:topics.tuition.label[language],text:tr(language,
        'В базе нет подтверждённого прейскуранта для указанного года. Проверьте, появился ли документ на сайте приёмной комиссии.',
        'Көрсетілген жылға расталған прейскурант базада жоқ. Құжаттың қабылдау комиссиясының сайтында жарияланғанын тексеріңіз.')});
      refs.add('admission');
    } else {
      add(id);
    }
  }
  const languageAsked = score(query,tokens,['язык','русском','казахском','английском','тілі','орысша','қазақша','ағылшынша']);
  if (languageAsked && !sections.length && (field || context.field)) {
    sections.push({label:tr(language,'Язык обучения','Оқу тілі'),text:tr(language,
      'Языки обучения указаны в паспортах программ. Наличие группы на нужном языке для вашей кампании уточните в приёмной комиссии.',
      'Оқу тілдері бағдарлама паспорттарында көрсетілген. Қажетті қабылдау жылында осы тілде топ ашылатынын комиссиядан нақтылаңыз.')});
    ['catalog','intake','admission'].forEach(ref=>refs.add(ref));
  }
  if (!sections.length && !programIds.length) {
    sections.push({label:null,text:tr(language,
      'В моей базе нет точного ответа. Укажите программу, уровень обучения и год поступления или обратитесь в приёмную комиссию по телефону '+contact.phoneText+'.',
      'Базамда нақты жауап жоқ. Бағдарламаны, оқу деңгейін және қабылдау жылын көрсетіңіз немесе '+contact.phoneText+' нөмірі арқылы қабылдау комиссиясына хабарласыңыз.')});
    refs.add('admission');
  }
  const known = routed.length > 0 || programIds.length > 0 || sections.some(section=>section.label);
  return {sections, programIds, refs:[...refs], field:field ?? exact[0]?.field ?? context.field ?? null, known};
}

export function filterPrograms(term, field, language) {
  const query = normalize(term.trim());
  return programs.filter(program => (field === 'all' || program.field === field) && [
    program.code, program.name.ru, program.name.kk, fields[program.field][language]
  ].some(value=>normalize(value).includes(query)));
}

export const containsDocumentId = value => /(?:^|\D)\d{12}(?!\d)/u.test(value);
