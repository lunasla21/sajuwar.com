const { test } = require('node:test');
const assert = require('node:assert/strict');
const report = require('../battlefield-report');
const pillars = {year:'戊辰',month:'己丑',day:'丁酉',hour:'壬寅'};
test('battlefield uses real pillar elements and keeps hour-day-month-year ordering', () => {
  const m = report.model({pillars});
  assert.deepEqual(m.units.map(p=>p.key), ['hour','day','month','year']);
  assert.deepEqual(m.scores, {목:1,화:1,토:4,금:1,수:1});
  assert.equal(m.weighted, false); assert.deepEqual(m.leaders, ['토']);
  assert.deepEqual(m.month.hidden, ['己','癸','辛']); assert.equal(m.season, '겨울의 전장');
  assert.equal(m.day.stem, '丁');
});
test('weighted scores come from the server evidence and are never invented from raw counts', () => {
  const m = report.model({pillars,analysisEvidence:'오행 참고점수(글자 수가 아닌 월지 가중·지장간 포함): 토 6.55 > 화 3.20 > 금 3.20 > 수 2.00 > 목 1.00'});
  assert.equal(m.weighted, true); assert.equal(m.scores.토, 6.55); assert.equal(m.scores.화, 3.2);
  const incomplete = report.model({pillars,analysisEvidence:'오행 참고점수(예시): 토 6.55'});
  assert.equal(incomplete.weighted, false); assert.equal(incomplete.scores.토, 4);
});
test('unknown birth time removes hour forces and hidden items', () => {
  const m = report.model({pillars}, {timeUnknown:true});
  assert.equal(m.units[0].stem, ''); assert.deepEqual(m.units[0].hidden, []);
  assert.equal(Object.values(m.scores).reduce((a,b)=>a+b,0),6);
  assert.equal(m.scores.수,0); assert.equal(m.scores.목,0);
});
test('chapter diagrams follow the actual topic, not descriptive words after the heading', () => {
  assert.equal(report.chapterKind('이 사주의 전쟁터 — 원국과 지장간을 펼쳐 판세를 요약'), 'field');
  assert.equal(report.chapterKind('월령과 일간 — 계절 속에서 일간이 실제로 살아 있는 방식'), 'season');
  assert.equal(report.chapterKind('숨겨놓은 무기 — 지장간이 현실에서 발동하는 조건'), 'hidden');
  assert.equal(report.chapterKind('다음 해의 전쟁 명령'), 'next-year');
});
test('timing diagrams show calculated labels; missing data does not invent a forecast', () => {
  const m = report.model({pillars,sewoon:{list:[{year:2027,ganji:'丁未'},{year:2028,ganji:'戊申'}]},daewoon:{list:[{startAge:7,endAge:16,ganji:'庚寅'}]}});
  assert.match(report.diagram('timing',m),/2027/); assert.match(report.diagram('timing',m),/丁未/);
  assert.match(report.diagram('cycles',m),/7–16세/);
  assert.match(report.diagram('timing',report.model({pillars})),/임의의 상승·하락 그래프를 만들지 않습니다/);
});
test('new layout retains report text, escapes input and gives each chapter an image', () => {
  const container = {innerHTML:'',classList:{add(){}},querySelectorAll(){return []}};
  const raw='제목: 테스트\n\n1. 전쟁터\n원문 A <script>alert(1)</script>\n\n2. 지장간 아이템\n원문 B\n\n10. 결론\n원문 C';
  const parsed=report.parseReport(raw); assert.equal(parsed.chapters.length,3);
  report.render(container,{pillars,result:raw});
  assert.match(container.innerHTML,/원문 A &lt;script&gt;/); assert.ok(!container.innerHTML.includes('<script>'));
  assert.match(container.innerHTML,/원문 B/); assert.match(container.innerHTML,/원문 C/);
  assert.equal((container.innerHTML.match(/class="battle-chapter"/g)||[]).length,3);
  assert.equal((container.innerHTML.match(/<svg /g)||[]).length,5);
});

test('long prose is divided for readability without dropping sentences', () => {
  const sentences = Array.from({length:12}, (_,i)=>`${i+1}번째 문장에는 원국의 근거와 현실 행동에 대한 설명이 충분히 들어 있습니다.`);
  const paragraphs=report.readableParagraphs([sentences.join(' ')]);
  assert.ok(paragraphs.length>1); assert.equal(paragraphs.join(' '),sentences.join(' '));
  assert.equal(report.chapterKind('재물운과 돈의 아이템'), 'resources');
});

test('entry report adds five editorial artworks at matching chapters, retains every original paragraph and diagram',()=>{
 const titles=['계절 속의 원국 전장','일간의 물상과 실제 생존 조건','오행전쟁의 주도권','일주와 육친','나의 무기와 숨은 아이템','재물과 직업','인연과 생활관리','현재 대운의 스위치와 올해의 작전','다음 해의 전쟁 명령','결론'];
 const raw=titles.map((title,i)=>`${i+1}. ${title}\n원문 보존 테스트 ${i+1}번 문단\n`).join('\n');
 const render=product_id=>{const root={innerHTML:'',classList:{add(){}},querySelectorAll(){return []}};report.render(root,{pillars,result:raw,product_id});return root.innerHTML};
 const entry=render('premium_report'),other=render('premium_ai_report'),master=render('master_intelligence_report');
 assert.equal((entry.match(/class="entry-chapter-art"/g)||[]).length,5);
 assert.doesNotMatch(other,/entry-chapter-art/);assert.doesNotMatch(master,/entry-chapter-art/);
 for(const [i,asset] of [[2,'sw-premium-map'],[4,'sw-worldview-money'],[5,'sw-worldview-master'],[7,'sw-worldview-timing'],[9,'sw-worldview-daily']]){
  const chapter=entry.split('id="battle-chapter-'+i+'"')[1].split('</section>')[0];
  assert.match(chapter,new RegExp('/assets/'+asset+'\\.webp'));assert.match(chapter,/<svg /);
 }
 for(let i=1;i<=10;i++)assert.ok(entry.includes('원문 보존 테스트 '+i+'번 문단'));
 assert.equal(entry.replace(/<div class="entry-chapter-art">.*?<\/div>/g,''),other);
});

test('masterbook versions add six original chapter paintings without changing prose or diagrams',()=>{
 const titles=Array.from({length:31},(_,i)=>'원문 챕터 '+(i+1));
 Object.assign(titles,{2:'원국의 생극합충과 세력 분석',7:'숨겨진 무기 창고',9:'인생 전체 대운 스위치 지도',17:'2031년 辛亥 무기 발동 전략',23:'재물 전장',30:'최종 전쟁 명령'});
 const raw=titles.map((title,i)=>`${i+1}. ${title}\n원문 보존 확인 ${i+1}번 문단\n`).join('\n');
 const render=(product_id,report_version)=>{const root={innerHTML:'',classList:{add(){}},querySelectorAll(){return []},querySelector(){return null}};report.render(root,{pillars,result:raw,product_id,report_version});return root.innerHTML};
 const base=render('master_intelligence_report',undefined), other=render('premium_ai_report','master-battlebook-v4');
 for(const version of ['master-battlebook-v1','master-battlebook-v3','master-battlebook-v4']){
  const master=render('master_intelligence_report',version);
  assert.equal((master.match(/class="master-chapter-art"/g)||[]).length,6);
  for(const [i,asset] of [[2,'terrain'],[7,'vault'],[9,'gate'],[17,'timing'],[23,'growth'],[30,'summit']]){
   const chapter=master.split('id="battle-chapter-'+i+'"')[1].split('</section>')[0];
   assert.match(chapter,new RegExp('/assets/sw-master-art-'+asset+'\\.webp'));assert.match(chapter,/<svg /);
  }
  for(let i=1;i<=31;i++)assert.ok(master.includes('원문 보존 확인 '+i+'번 문단'));
  if(version==='master-battlebook-v4')assert.equal(master.replace(/<div class="master-chapter-art">.*?<\/div><\/div>/g,''),base);
 }
 assert.doesNotMatch(other,/master-chapter-art/);
 assert.doesNotMatch(render('premium_report','entry-battlefield-v1'),/master-chapter-art/);
});
