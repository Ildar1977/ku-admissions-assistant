import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,parseCSV,reportCSV,sourceUrl} from '../dist/trenchwork/engine.js';
import {demoDocuments} from '../dist/trenchwork/demo.js';

function doc(id,group,text,url=''){
  return {id,group,text,url,title:id};
}

test('demo distinguishes practical, partial and missing coverage',()=>{
  const results=analyze(demoDocuments);
  const bySkill=Object.fromEntries(results.map(match=>[match.skill,match]));
  assert.equal(bySkill.SQL.status,'covered');
  assert.equal(bySkill['Power BI'].status,'partial');
  assert.equal(bySkill.Git.status,'missing');
  assert.equal(bySkill.Git.frequency,3);
  assert.equal(bySkill.Git.priority,75);
  assert.ok(bySkill.SQL.evidence.university.some(hit=>hit.practice));
});

test('manual vocabulary works and marks source links',()=>{
  const items=[doc('x','market','Навыки: Управление рисками, PowerBI','https://example.org/x'),
    doc('y','university','Практическое задание: Управление рисками.')];
  const result=analyze(items);
  assert.equal(result.find(row=>row.skill==='Управление рисками').status,'covered');
  assert.equal(result.find(row=>row.skill==='Power BI').evidence.market[0].url,'https://example.org/x');
});

test('does not count negative claims, substrings, or duplicate occurrences',()=>{
  const items=[doc('a','market','Нужен Git. Уверенный Git. Digital analysis. JavaScript.'),
    doc('b','market','Git не требуется.'),
    doc('c','university','Git не используется. Практическое задание: разработать модуль на JavaScript.')];
  const result=analyze(items);
  assert.deepEqual(result.map(row=>row.skill),['Git','JavaScript']);
  assert.equal(result[0].frequency,1);
  assert.equal(result[0].demand,.5);
  assert.equal(result[0].status,'missing');
  assert.equal(result[1].status,'covered');
});

test('CSV accepts escaped quotes, delimiters and newlines inside text',()=>{
  const [source]=parseCSV('title;text;url\r\n"Вакансия";"Python; ""SQL""\r\nGit";https://example.org/x');
  assert.deepEqual(source,{title:'Вакансия',text:'Python; "SQL"\r\nGit',url:'https://example.org/x'});
  assert.throws(()=>parseCSV('title,text\nrole,"unclosed'),/кавычка/);
  assert.throws(()=>parseCSV('title,url\nrole,value'),/колонка text/);
});

test('reports sanitize spreadsheet formulas and reject unsafe source links',()=>{
  const data=analyze(demoDocuments);
  assert.match(reportCSV(data,{git:{decision:'Подтверждено',note:'=1+1'}}),/"'=1\+1"/);
  assert.equal(sourceUrl('javascript:alert(1)'),'');
  assert.equal(sourceUrl('https://user:secret@example.org'),'');
  assert.throws(()=>analyze([]),/как минимум/);
});
