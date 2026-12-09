const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateFourPillars, getSolarTerm } = require('manseryeok');
const { verifyChart, calculateKoreanDaewoon } = require('../chart_verification');

function makePillars(birth, time, { solarDate = birth, calendarType = 'solar', timeUnknown = false } = {}) {
  const [year, month, day] = birth.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const natal = calculateFourPillars({ year, month, day, hour, minute, isLunar: calendarType === 'lunar' });
  const parts = Object.fromEntries(Object.entries(natal.toHanjaObject()).map(([key, value]) => [key, value.hanja]));
  return { ...parts, ...(timeUnknown ? { hour: '미상' } : {}), solarDate };
}

function makeAnnual(begin = 2026) {
  const stems = '甲乙丙丁戊己庚辛壬癸';
  const branches = '子丑寅卯辰巳午未申酉戌亥';
  return { list: Array.from({ length: 10 }, (_, index) => {
    const year = begin + index;
    const stem = stems[(year - 4) % 10];
    const branch = branches[(year - 4) % 12];
    return { year, stem, branch, ganji: stem + branch };
  }) };
}

test('reference Korean natal chart and major cycle are internally consistent', () => {
  const birth = '1990-01-16';
  const time = '12:00';
  const gender = 'male';
  const pillars = makePillars(birth, time);
  assert.deepEqual(pillars, { year: '己巳', month: '丁丑', day: '辛巳', hour: '甲午', solarDate: birth });
  const daewoon = calculateKoreanDaewoon({ pillars, time, gender });
  assert.equal(daewoon.list.length, 12);
  const cycle = daewoon.list.find(item => item.ganji === '癸酉');
  assert.equal(cycle.startYear, 2023);
  assert.equal(cycle.startDate, '2023-07-18');
  assert.equal(cycle.startAge, 34);
  assert.equal(cycle.fullAgeAtStart, 33);

  const result = verifyChart({ birth, time, pillars, daewoon, gender, year: 2026, sewoon: makeAnnual() });
  assert.deepEqual(result.issues, []);
  assert.equal(result.facts.daewoonKnown, true);
  assert.equal(result.facts.tenGods.甲, '정재');
  assert.deepEqual(result.facts.hiddenStems.day, [
    { stem: '丙', tenGod: '정관' }, { stem: '戊', tenGod: '정인' }, { stem: '庚', tenGod: '겁재' },
  ]);
  assert.ok(result.facts.relationships.some(item => item.type === '해' && item.branches.join('') === '丑午'));
  assert.equal(result.facts.annual[0].ganji, '丙午');
  assert.equal(result.facts.annual[9].ganji, '乙卯');
  assert.ok(result.facts.annual[0].relationships.some(item => item.type === '형' && item.branches.join('') === '午午'));
});

test('Korean lunar conversion is authoritative when calendar sources disagree', () => {
  const birth = '1997-01-01';
  const time = '12:00';
  const calendarType = 'lunar';
  const pillars = makePillars(birth, time, { calendarType, solarDate: '1997-02-08' });
  const result = verifyChart({ birth, time, calendarType, pillars });
  assert.equal(result.ok, true);
  assert.deepEqual(result.warnings, ['korean_chinese_lunar_date_differs']);
  assert.deepEqual(verifyChart({ birth, time, calendarType, pillars: { ...pillars, solarDate: '1997-02-07' } }).issues,
    ['calendar_conversion_mismatch']);
});

test('KST solar-term boundary and 23-hour midnight convention preserve different checks', () => {
  const boundary = getSolarTerm(2024, 2).date.getTime() + 9 * 3600000;
  const [before, after] = [-1, 1].map(minutes => new Date(boundary + minutes * 60000).toISOString());
  const separate = iso => ({ birth: iso.slice(0, 10), time: iso.slice(11, 16) });
  const boundaryRows = [before, after].map(iso => {
    const input = separate(iso);
    const pillars = makePillars(input.birth, input.time);
    assert.equal(verifyChart({ ...input, pillars }).ok, true);
    return pillars;
  });
  assert.notEqual(boundaryRows[0].year, boundaryRows[1].year);
  assert.notEqual(boundaryRows[0].month, boundaryRows[1].month);
  const birth = '2024-03-10';
  const time = '23:30';
  const pillars = makePillars(birth, time);
  assert.equal(pillars.day, '癸酉');
  assert.equal(pillars.hour, '壬子');
  assert.equal(verifyChart({ birth, time, pillars }).ok, true);
});

test('verifier detects altered annual, major and natal values and masks unknown hour', () => {
  const input = { birth: '1990-01-16', time: '12:00', gender: 'male', timeUnknown: true };
  const pillars = makePillars(input.birth, input.time, input);
  const daewoon = calculateKoreanDaewoon({ ...input, pillars });
  const safe = verifyChart({ ...input, pillars, daewoon });
  assert.equal(safe.ok, true);
  assert.ok(safe.warnings.includes('major_cycle_time_unknown'));
  assert.equal(safe.facts.pillars.hour, undefined);
  assert.equal(safe.facts.hiddenStems.hour, undefined);
  assert.equal(daewoon.approximate, true);
  const shifted = {
    ...daewoon,
    startDate: daewoon.startDate.slice(0, 4) + '-04-05',
    list: daewoon.list.map(item => ({ ...item, startDate: item.startYear + '-04-05' })),
  };
  assert.deepEqual(verifyChart({ ...input, pillars, daewoon: shifted }).issues, ['major_cycle_start_mismatch']);

  const sewoon = makeAnnual();
  sewoon.list[1].ganji = '甲子';
  daewoon.list[2].ganji = '甲子';
  const erroneous = verifyChart({ ...input, pillars: { ...pillars, day: '甲子', hour: '甲午' }, daewoon, sewoon });
  assert.deepEqual(erroneous.issues, [
    'unknown_hour_not_masked', 'day_pillar_mismatch', 'annual_cycle_mismatch', 'major_cycle_mismatch',
  ]);
});
