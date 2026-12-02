import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerQuestion,containsDocumentId,filterPrograms} from '../dist/agent.js';
import {sources} from '../dist/knowledge.js';

test('Russian IT query finds program cards and official intake',()=>{
  const result=answerQuestion('Хочу поступить на ИТ. С чего начать?');
  assert.ok(result.programIds.includes('6B06102'));
  assert.ok(result.refs.includes('intake'));
});
test('Kazakh question returns relevant Kazakh answer and references',()=>{
  const result=answerQuestion('Жатақханаға қалай орналасуға болады?','kk');
  assert.match(result.sections[0].text,/Жатақхана/);
  assert.ok(result.refs.includes('dorm'));
});
test('unknown question does not generate an unsupported answer',()=>{
  const result=answerQuestion('Какой прогноз погоды на завтра?');
  assert.equal(result.known,false);
  assert.deepEqual(result.refs,['admission']);
});
test('selects all requested substantial topics and official sources',()=>{
  const result=answerQuestion('Какие нужны документы и когда можно подать их на грант?');
  for(const id of ['rules','ndc','admission']) assert.ok(result.refs.includes(id));
  assert.ok(result.refs.every(id=>sources[id]));
});
test('old dates are explicit and are not reused in a new campaign',()=>{
  assert.match(answerQuestion('Сроки в 2026 году').sections[0].text,/25 августа/);
  assert.doesNotMatch(answerQuestion('Сроки на 2027 год').sections[0].text,/25 августа/);
  assert.ok(!answerQuestion('Стоимость обучения в 2027 году').refs.includes('tuition'));
});
test('Cyrillic B works in direct program lookup and catalog filters',()=>{
  assert.deepEqual(answerQuestion('6В06106').programIds,['6B06106']);
  assert.equal(filterPrograms('6В06106','it','ru')[0].code,'6B06106');
  assert.deepEqual(filterPrograms('6В06106','science','ru'),[]);
});
test('follow-up asks for language without inventing a group',()=>{
  const result=answerQuestion('А на каком языке?', 'ru', {field:'it'});
  assert.match(result.sections[0].text,/паспортах программ/);
  assert.ok(result.refs.includes('intake'));
});
test('local IIN check does not block ordinary phone numbers',()=>{
  assert.equal(containsDocumentId('ИИН 012345678901.'),true);
  assert.equal(containsDocumentId('+77152350009'),false);
});
