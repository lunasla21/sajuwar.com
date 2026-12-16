const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { createProKnowledgePathGuard, protectPrivateKnowledgeReply } = require('../pro-knowledge-safety');

const root = path.resolve('website');

test('configured knowledge file and its siblings are hidden from static serving', () => {
  const guard = createProKnowledgePathGuard(root, path.join(root, 'private', 'records'));
  for (const suffix of ['', '.test', '.books', '.books.test', '.usage', '.uuid.tmp']) {
    assert.equal(guard(`/private/records${suffix}`), true);
  }
  assert.equal(guard('/private/records-public.html'), false);
  assert.equal(guard('/other/records'), false);
  assert.equal(guard('/pro-admin.html'), false);
});

test('known private bundle filenames are hidden even with storage outside the site', () => {
  const guard = createProKnowledgePathGuard(root, path.resolve('website-data', 'records'));
  assert.equal(guard('/import/SAJUWAR_PRO_library_v2_private.json'), true);
  assert.equal(guard('/archive/sajuwar-pro-knowledge.json.books'), true);
  assert.equal(guard('/pro-knowledge.json.usage'), true);
  assert.equal(guard('/records'), false);
});

test('long private excerpts are withheld despite formatting changes', () => {
  const excerpt = '이 문장은 연구 업무를 설명하기 위해 만들어 놓은 가상의 자료입니다. 해당 문장은 외부에서 받은 문장과 관련이 없으며 이 테스트에서만 인용됩니다.';
  const imitation = excerpt.replaceAll(' ', '\n').replaceAll('.', '、');
  assert.match(protectPrivateKnowledgeReply(`앞 문장\n${imitation}\n뒷 문장`, [excerpt]), /비공개 자료 보호/);
  const shortCitation = '가상의 자료입니다.';
  assert.equal(protectPrivateKnowledgeReply(shortCitation, [excerpt]), shortCitation);
  const interpretation = '계절의 온도와 습도, 월령에서 드러나는 기운을 함께 살피고, 뿌리를 둔 글자가 어디에서 힘을 얻는지 확인하면서 조후를 검토합니다.';
  assert.equal(protectPrivateKnowledgeReply(interpretation, [excerpt]), interpretation);
});
