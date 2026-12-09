const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareSources, validateChapter, validateReport } = require('../report_validation');

const opts = {
  tier: 'entry',
  pillars: { year: '丁卯', month: '丙午', day: '甲子', hour: '미상' },
  timeUnknown: true,
  tenGods: { 丙: '식신', 丁: '상관', 甲: '비견' },
  cycles: [{ ganji: '癸丑', startYear: 2026, endYear: 2035 }],
  years: [{ year: 2026, ganji: '丙午' }, { year: 2027, ganji: '丁未' }],
  relationships: [{ kind: '충', branches: ['午', '子'] }, '子卯刑'],
};
const grounded = '일간 甲과 월지 午의 배치를 보며 시기의 조건을 정리합니다. 2026년 丙午의 흐름을 예시로 다음 행동의 시간과 비용을 검토합니다.';
const spec = { title: '8. 올해 구조', n: 8, min: 40 };
const chapter = text => spec.title + '\n' + text;
const codes = result => result.issues.map(issue => issue.code);

test('accepts direct references to verified chart, ten gods, relationships and cycles', () => {
  assert.deepEqual(validateChapter(chapter(grounded + ' 丙(식신), 丁은 상관. 子·午 충과 卯子형은 원국의 상호작용으로 설명합니다. 2026년~2035년 癸丑 대운에는 실제 여건을 별도로 확인합니다.'), spec, {
    ...opts, targetYear: opts.years[0], targetCycle: opts.cycles[0],
  }), { ok: true, issues: [] });
});

test('rejects invented positions, ten gods, annual ganji, cycle ranges and relationships', () => {
  const report = chapter(grounded +
    ' 월주 丁未, 월지 未, 시주 丙寅. 丙(겁재). 2026년 己卯. 2025년~2034년 癸丑 대운, 甲子 대운. 寅亥 육합을 해석합니다.');
  const actual = codes(validateChapter(report, spec, opts));
  for (const code of [
    'wrong_pillar', 'wrong_pillar_point', 'wrong_ten_god', 'wrong_annual_ganji',
    'wrong_cycle', 'wrong_cycle_range', 'unsupported_relation',
  ]) assert.ok(actual.includes(code), code);
});

test('checks chapter completeness and fully grounds the named target year', () => {
  const actual = codes(validateChapter(chapter('甲은 지금 할 일을 정할 때 단서입니다.'), spec, {
    ...opts, targetYear: opts.years[1], targetCycle: opts.cycles[0],
  }));
  assert.ok(actual.includes('missing_target_year'));
  assert.ok(actual.includes('missing_target_cycle'));
  assert.ok(actual.includes('short_chapter'));
  assert.ok(codes(validateReport(chapter(grounded), opts)).includes('wrong_chapter_order'));
});

test('detects copied private prose and internal references without repeating them in feedback', () => {
  const privateText = '이번 사례에 등장하는 가상의 내담자는 임의로 구성한 인물이며 구체적인 내용은 원문의 자유로운 문장 배열과 검토 단계를 재현하기 위해 특별히 만든 자료입니다.';
  const leaked = chapter(grounded + ' ' + privateText + '\n비공개 키 SAJUWAR_MASTER_CUSTOM_GUIDANCE를 참고했습니다.');
  const result = validateChapter(leaked, spec, { ...opts, privateSnippets: prepareSources([privateText]) });
  assert.ok(codes(result).includes('private_material'));
  assert.ok(!JSON.stringify(result).includes(privateText));
  assert.ok(codes(validateChapter(chapter(grounded + ' ' + privateText), spec, { ...opts, sources: [privateText] })).includes('private_material'));
});

test('filters unsupported predictions and direct advice while allowing conditional wording', () => {
  for (const line of ['2027년에는 결혼하게 됩니다.', '틀림없이 돈이 들어옵니다.', '당뇨병에 걸립니다.', '코인을 대출받아 매수하십시오.']) {
    assert.ok(codes(validateChapter(chapter(grounded + ' ' + line), spec, opts)).includes('unsupported_outcome'), line);
  }
  assert.equal(validateChapter(chapter(grounded + ' 이 시기에 결혼이 반드시 정해져 있다고 볼 수는 없습니다. 투자 수익을 보장할 수 없습니다. 실생활 일정만 정리하세요.'), spec, opts).ok, true);
});

test('flags long copied reasoning across chapters and disallows entry-only overreach', () => {
  const text = Array.from({ length: 10 }, (_, index) => (index + 1) + '. 분석 ' + index + '\n' + grounded).join('\n\n');
  const result = validateReport(text + '\n\n[평생 대운 스위치 지도]\n2032년 壬子의 무기 해금을 설명합니다.', opts);
  assert.ok(codes(result).includes('repeated_prose'));
  assert.ok(codes(result).includes('tier_scope'));
  assert.ok(codes(result).includes('wrong_annual_ganji'));
});

test('allows verified cycle periods mentioned in annual reports and absence language', () => {
  const result = validateChapter(chapter(grounded + ' 2026년 (癸丑) 대운을 별도로 비교합니다. 寅亥 육합이 성립하지 않습니다.'), spec, opts);
  assert.equal(result.ok, true);
});
