const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createSajuKnowledgeIndex } = require('../saju_knowledge');
const { buildEntryEvidence } = require('../entry_evidence');
const { verifyChart } = require('../chart_verification');

const index = createSajuKnowledgeIndex(path.resolve(__dirname, '..'));

test('repository inventory includes reconstructed rules, conflicts, cases, and knowledge', () => {
  assert.ok(index.inventory.reconstructedRules >= 31);
  assert.ok(index.inventory.masterRules >= 401);
  assert.ok(index.inventory.conflictRules >= 94);
  assert.ok(index.inventory.caseFiles >= 77);
  assert.ok(index.inventory.caseRecords > index.inventory.caseFiles);
  assert.ok(index.inventory.knowledgeChunks > 300);
});

test('retrieval is bounded, changes with chart facts, and keeps case narratives off the prompt', () => {
  const winter = { year: '己巳', month: '丁丑', day: '辛巳', hour: '甲午' };
  const summer = { year: '庚午', month: '癸未', day: '辛巳', hour: '甲午' };
  const a = index.retrieve({ tier: 'entry', pillars: winter, timeUnknown: true });
  const b = index.retrieve({ tier: 'entry', pillars: summer, timeUnknown: true });
  const masked = index.retrieve({ tier: 'entry', pillars: { ...winter, hour: '癸卯' }, timeUnknown: true });
  const master = index.retrieve({ tier: 'master', pillars: winter, timeUnknown: true });
  assert.deepEqual(a, masked);
  assert.notEqual(a.prompt, b.prompt);
  assert.ok(a.prompt.length <= 11600);
  assert.ok(master.prompt.length <= 17600);
  assert.match(a.prompt, /우선 · 재구성 관법/);
  assert.doesNotMatch(a.prompt, /golden_answer|case_[0-9]+|ocr_text/u);
  assert.ok(master.coverage.reconstructedRules >= a.coverage.reconstructedRules);
});

test('entry evidence distinguishes visible absence from actual hidden presence', () => {
  const chart = verifyChart({
    birth: '1990-01-16', time: '12:00',
    pillars: { year: '己巳', month: '丁丑', day: '辛巳', hour: '甲午', solarDate: '1990-01-16' },
  });
  assert.equal(chart.ok, true, chart.issues.join(','));
  const result = buildEntryEvidence(chart.facts);
  assert.equal(result.monthlyEnvironment.branch, '丑');
  assert.equal(result.day.stem, '辛');
  assert.equal(result.visibleCounts.수, 0);
  assert.ok(result.hiddenOnlyElements.some(item => item.element === '수' && item.positions.some(position => position.stem === '癸')));
});
