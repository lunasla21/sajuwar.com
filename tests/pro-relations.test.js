const assert = require('node:assert/strict');
const test = require('node:test');
const { detectRelations } = require('../pro-relation-engine');

function makeEntries(pillars) {
  return Object.entries(pillars).map(([key, pillar]) => ({ key, pillar, stemGod: '편재', branchGod: '정인' }));
}

test('keeps each overlapping branch relation and identifies its positions and ten gods', () => {
  const entries = makeEntries({ hour: '乙巳', day: '庚申', month: '甲寅', year: '己亥' });
  entries[2].branchElement = '목';
  const relations = detectRelations(entries, { season: '봄' });
  const betweenHourAndDay = relations.filter(row => row.level === 'branch' && row.letters === '巳申');
  assert.deepEqual(betweenHourAndDay.map(row => row.type), ['육합', '형', '파']);
  const join = betweenHourAndDay[0];
  assert.deepEqual(join.members, [
    { key: 'hour', label: '시지', letter: '巳', god: '정인', palace: '후속 계획·자녀·프로젝트' },
    { key: 'day', label: '일지', letter: '申', god: '정인', palace: '일상·배우자궁' },
  ]);
  assert.equal(join.scope, 'natal');
  assert.match(join.seasonal, /寅월\(봄\)/);
  assert.ok(join.competing.some(row => row.type === '충'));
  assert.ok(join.competing.some(row => row.type === '파'));
  assert.ok(relations.some(row => row.type === '해' && row.letters.includes('寅')));
  assert.ok(relations.some(row => row.type === '형' && row.letters === '寅巳申'));
  assert.equal(new Set(relations.map(row => row.id)).size, relations.length);
});

test('detects competing stem joins and groups repeated stems by position', () => {
  const entries = makeEntries({ hour: '甲子', day: '甲戌', month: '丙寅', year: '己未' });
  const relations = detectRelations(entries);
  const joins = relations.filter(row => row.type === '천간합');
  assert.equal(joins.length, 2);
  assert.ok(joins.every(row => row.element === '토' && row.competing.length === 1));
  assert.ok(joins.every(row => row.conditions.some(condition => condition.includes('쟁합'))));
  assert.ok(joins.some(row => row.conditions.some(condition => condition.includes('중간 자리'))));
  assert.deepEqual(relations.find(row => row.type === '천간 반복').members.map(m => m.key), ['hour', 'day']);
  assert.equal(joins[0].members[0].god, '편재');
});

test('keeps the natal half union when incoming luck completes a full triad', () => {
  const entries = makeEntries({ hour: '戊申', day: '丙子', month: '戊子', year: '己卯', daewoon: '戊辰', sewoon: '甲辰' });
  entries[2].branchElement = '수';
  const relations = detectRelations(entries);
  assert.ok(relations.some(row => row.type === '반합' && row.letters === '申子' && row.scope === 'natal'));
  const active = detectRelations(entries, { activeKeys: ['sewoon'] });
  assert.ok(active.every(row => row.members.some(member => member.key === 'sewoon')));
  assert.ok(active.some(row => row.type === '삼합' && row.letters === '申子辰' && row.scope === 'natal-luck'));
  assert.ok(active.some(row => row.type === '자형' && row.letters === '辰辰' && row.scope === 'luck'));
  assert.ok(active.some(row => row.members.some(member => member.label === '세운 지지')));
  assert.equal(active.some(row => row.type === '반합' && row.letters === '子辰'), false);
});

test('requires the triad center for a half union and three distinct branches for a directional group', () => {
  assert.equal(detectRelations(makeEntries({ hour: '甲申', day: '戊辰' })).some(row => row.type === '반합'), false);
  assert.equal(detectRelations(makeEntries({ hour: '丁巳', day: '庚午', month: '丙午' })).some(row => row.type === '방합'), false);
  const relations = detectRelations(makeEntries({ hour: '丁巳', day: '庚午', month: '癸未', year: '壬辰' }));
  assert.ok(relations.some(row => row.type === '방합' && row.letters === '巳午未' && row.element === '화'));
  const natalTriad = detectRelations(makeEntries({ hour: '甲寅', day: '戊午', month: '庚戌' }));
  assert.ok(natalTriad.some(row => row.type === '삼합'));
  assert.equal(natalTriad.some(row => row.type === '반합'), false);
});
