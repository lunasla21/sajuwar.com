(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SajuBattleReport = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const elements = ['목','화','토','금','수'];
  const colors = {목:'#58d7a0',화:'#ff6a45',토:'#e8bc63',금:'#dce8fc',수:'#77a7ff'};
  const hanja = {목:'木',화:'火',토:'土',금:'金',수:'水'};
  const names = {목:'숲의 진영',화:'불의 진영',토:'대지의 진영',금:'강철의 진영',수:'물의 진영'};
  const stems = {甲:'목',乙:'목',丙:'화',丁:'화',戊:'토',己:'토',庚:'금',辛:'금',壬:'수',癸:'수'};
  const branches = {寅:'목',卯:'목',巳:'화',午:'화',辰:'토',戌:'토',丑:'토',未:'토',申:'금',酉:'금',亥:'수',子:'수'};
  const hidden = {子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],巳:['丙','戊','庚'],午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲']};
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => Number(value).toFixed(2).replace(/\.00$/, '');
  function model(data = {}, profile = {}) {
    const unknown = profile.timeUnknown === true || data.timeUnknown === true;
    const pillars = data.pillars || {};
    const order = [['hour','시주','미래의 자리'],['day','일주','나의 본진'],['month','월주','계절의 전장'],['year','년주','출발의 배경']];
    const units = order.map(([key,label,role]) => {
      const value = key === 'hour' && unknown ? '미상' : String(pillars[key] || '');
      const stem = stems[value[0]] ? value[0] : '', branch = branches[value[1]] ? value[1] : '';
      return { key,label,role,value,stem,branch,stemElement:stems[stem],branchElement:branches[branch],hidden:hidden[branch] || [] };
    });
    const scores = Object.fromEntries(elements.map(e => [e, 0]));
    for (const unit of units) { if (unit.stemElement) scores[unit.stemElement]++; if (unit.branchElement) scores[unit.branchElement]++; }
    let weighted = false;
    const evidence = String(data.analysisEvidence || '').split('\n').find(line => line.startsWith('오행 참고점수('));
    if (evidence) {
      const matches = [...evidence.matchAll(/([목화토금수])\s+(\d+(?:\.\d+)?)/g)];
      if (new Set(matches.map(m => m[1])).size === 5 && matches.length === 5) { for (const m of matches) scores[m[1]] = Number(m[2]); weighted = true; }
    }
    const maximum = Math.max(...Object.values(scores));
    const leaders = maximum > 0 ? elements.filter(e => Math.abs(scores[e] - maximum) < .001) : [];
    const day = units.find(p => p.key === 'day');
    const month = units.find(p => p.key === 'month');
    const season = '寅卯辰'.includes(month.branch || '!') ? '봄의 전장' : '巳午未'.includes(month.branch || '!') ? '여름의 전장' : '申酉戌'.includes(month.branch || '!') ? '가을의 전장' : '亥子丑'.includes(month.branch || '!') ? '겨울의 전장' : '월지 확인 필요';
    return { units, scores, weighted, leaders, maximum, day, month, season, unknown,
      scoreLabel: weighted ? '월지 가중·지장간을 포함한 참고점수' : '천간·지지에 드러난 글자 분포',
      years: Array.isArray(data.sewoon?.list) ? data.sewoon.list : [],
      cycles: Array.isArray(data.daewoon?.list) ? data.daewoon.list : [] };
  }
  const text = (x,y,value,size=12,color='#eee5d4',anchor='middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="${size}" font-family="sans-serif">${escape(value)}</text>`;
  const line = (x,y,x2,y2,color='#9a815a',dash=false) => `<path d="M${x} ${y}L${x2} ${y2}" stroke="${color}" stroke-width="1.5" ${dash?'stroke-dasharray="4 5"':''} opacity=".7"/>`;
  function shield(x,y,element,size=40,label='') {
    const color = colors[element] || '#a99672';
    return `<g data-element="${escape(element || '')}"><path d="M${x-size/2} ${y-size*.54}L${x+size/2} ${y-size*.54}V${y+size*.07}L${x} ${y+size*.57}L${x-size/2} ${y+size*.07}Z" fill="#0d141c" stroke="${color}" stroke-width="1.6"/>${text(x,y+5,hanja[element] || '·',size*.48,color)}${label?text(x,y+size*.95,label,11,color):''}</g>`;
  }
  function svg(label, content, height=220) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${height}" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title><path d="M16 16H72M16 16V52M344 16H288M344 16V52M16 ${height-16}H72M16 ${height-16}V${height-52}M344 ${height-16}H288M344 ${height-16}V${height-52}" fill="none" stroke="#a58d5d" stroke-opacity=".45"/>${content}</svg>`;
  }
  function diagram(kind, m) {
    const own = m.day.stemElement, ownColor = colors[own] || '#d7b96c';
    if (kind === 'field') {
      const points = [[180,36],[297,102],[252,186],[108,186],[63,102]];
      let content = `<circle cx="180" cy="114" r="83" fill="#111d26" fill-opacity=".8" stroke="#b49a68" stroke-opacity=".3"/><circle cx="180" cy="114" r="56" fill="none" stroke="#b49a68" stroke-dasharray="3 6" opacity=".3"/>`;
      elements.forEach((e,i) => { const p=points[i], next=points[(i+1)%5]; content+=line(p[0],p[1],next[0],next[1],colors[e],true); });
      elements.forEach((e,i) => { const [x,y]=points[i]; content+=shield(x,y,e,33,`${e} · ${number(m.scores[e])}`); });
      content += `<circle cx="180" cy="114" r="30" fill="#11151b" stroke="${ownColor}"/>${text(180,111,m.day.stem||'?',25,ownColor)}${text(180,132,'일간 · 나',9,'#c0b49e')}`;
      return svg('내 일간을 중심으로 펼친 목화토금수 다섯 진영의 참고 분포',content,240);
    }
    if (kind === 'forces' || kind === 'training') {
      const maximum = m.maximum || 1;
      let content='';
      elements.forEach((e,i)=>{const y=38+i*33;content+=text(35,y+5,hanja[e],20,colors[e])+`<rect x="68" y="${y-8}" width="215" height="15" rx="2" fill="#1b2530"/><rect x="68" y="${y-8}" width="${215*m.scores[e]/maximum}" height="15" rx="2" fill="${colors[e]}" opacity=".85"/>`+text(315,y+4,number(m.scores[e]),12,colors[e]);});
      return svg(m.scoreLabel,content,220);
    }
    if (kind === 'season') {
      return svg('내 월지와 일간: 계절 속에서 원국의 중심을 읽기',text(180,40,m.season,16,'#e8bc63')+`<path d="M40 152Q180 48 320 152M40 162H320" fill="none" stroke="#8e7958" stroke-dasharray="4 5"/>`+shield(105,109,m.month.branchElement,53,'월지 '+(m.month.branch||'미상'))+line(143,109,216,109,'#d5b77b')+shield(255,109,own,53,'일간 '+(m.day.stem||'미상'))+text(180,194,'같은 무기도 계절에 따라 쓰임이 달라집니다',11,'#b5aa95'));
    }
    if (kind === 'character') {
      return svg('일간과 일지로 보는 나의 본진',`<path d="M100 176L180 30L260 176Z" fill="#1e262d" stroke="${ownColor}" stroke-opacity=".45"/>`+shield(180,105,own,80)+text(180,162,'일간 '+(m.day.stem||'미상')+' · 일지 '+(m.day.branch||'미상'),12,'#e8dfce')+text(180,194,'내가 서 있는 본진에서 전장의 흐름을 읽습니다',11,'#b5aa95'));
    }
    if (kind === 'hidden') {
      let content=''; m.units.forEach((p,i)=>{const x=18+i*83;content+=`<path d="M${x} 54h72v118l-36 15-36-15Z" fill="#111b25" stroke="#6c6559"/>`+text(x+36,78,p.label+' '+(p.branch||'미상'),11,'#d9c69b');p.hidden.forEach((stem,j)=>{content+=`<rect x="${x+15}" y="${90+j*26}" width="42" height="21" rx="3" fill="#1c2732" stroke="${colors[stems[stem]]}"/>`+text(x+36,105+j*26,stem+' '+stems[stem],11,colors[stems[stem]]);});if(!p.hidden.length)content+=text(x+36,125,'미상',11,'#9b9589');});
      return svg('내 사주 각 지지에 실제로 들어 있는 지장간 무기함',content);
    }
    if (kind === 'resources') {
      const target=own ? elements[(elements.indexOf(own)+2)%5] : null;
      return svg('일간이 극하는 오행은 재성: 관계 원리 그림',shield(85,99,own,57,'나의 일간')+line(130,99,227,99,'#e8bc63')+text(180,82,'극하는 관계',10,'#c5b18b')+shield(275,99,target,57,'재성의 오행')+text(180,181,'재성의 존재와 실제 재물의 결과는 다릅니다',11,'#b5aa95')+text(180,199,'원국의 연결과 운의 타이밍을 함께 읽습니다',11,'#b5aa95'));
    }
    if (kind === 'timing' || kind === 'next-year' || kind === 'cycles') {
      const items=kind==='cycles'?m.cycles.slice(0,4):kind==='next-year'?m.years.slice(1,4):m.years.slice(0,3);
      const labels=items.map(p=>({top:kind==='cycles'?`${p.startAge ?? '?'}–${p.endAge ?? '?'}세`:String(p.year),bottom:p.ganji||'',element:stems[String(p.ganji||'')[0]]}));
      let content=line(45,107,315,107,'#8c7b5a',true);
      if (!labels.length) return svg('운의 계산 정보가 없는 경우 타이밍을 임의로 표시하지 않습니다',text(180,106,'운의 계산 정보를 확인해주세요',14,'#b5aa95')+text(180,141,'임의의 상승·하락 그래프를 만들지 않습니다',10,'#9d9588'));
      labels.forEach((p,i)=>{const x=labels.length===1?180:48+i*(264/(labels.length-1));content+=`<circle cx="${x}" cy="107" r="23" fill="#111c27" stroke="${colors[p.element]||'#d7b96c'}"/>`+text(x,112,p.bottom,17,colors[p.element]||'#d7b96c')+text(x,60,p.top,12,'#e1c992');});
      content+=text(180,174,kind==='cycles'?'대운은 전장의 환경을 바꾸는 스위치':'세운은 내 무기를 꺼내 쓰는 타이밍',12,'#c4b18d')+text(180,197,'실제 유불리와 행동은 아래 해석에서 확인하세요',10,'#9d9588');
      return svg(kind==='cycles'?'서버가 계산한 대운의 간지와 연령 구간':'서버가 계산한 연도별 세운 간지',content);
    }
    if (kind === 'alliance') {
      const lead=m.leaders[0] || own;
      return svg('강한 세력에 합류할지 제어할지는 전체 원국으로 판단합니다',shield(180,56,lead,48,'분포상 큰 진영')+line(164,94,93,145,'#58d7a0')+line(196,94,267,145,'#ff6a45')+`<rect x="36" y="146" width="114" height="39" rx="5" fill="#11271f" stroke="#58d7a0"/><rect x="210" y="146" width="114" height="39" rx="5" fill="#2e1d18" stroke="#ff6a45"/>`+text(93,171,'세력을 따른다',13,'#58d7a0')+text(267,171,'세력을 제어한다',13,'#ff9276')+text(180,212,'어느 쪽인지는 점수만으로 확정하지 않습니다',10,'#b5aa95'),232);
    }
    return svg('판세를 읽고 내 무기를 골라 타이밍에 맞춰 실행하는 전략',shield(67,93,m.leaders[0],44,'판세 읽기')+line(96,93,151,93)+shield(180,93,own,44,'내 무기 찾기')+line(209,93,264,93)+`<circle cx="293" cy="93" r="27" fill="#14202d" stroke="#e8bc63"/><path d="M293 74V93L306 102" stroke="#e8bc63" fill="none" stroke-width="2"/>`+text(293,137,'타이밍 선택',11,'#e8bc63')+text(180,189,'무기는 누구에게나 있습니다. 꺼내는 순간이 다릅니다.',11,'#c6b694'));
  }
  function chapterKind(title) {
    title = String(title).split(/\s*[—–]\s*/)[0];
    if (/다음\s*해/.test(title)) return 'next-year';
    if (/월령|계절/.test(title)) return 'season';
    if (/돈|재물|재성/.test(title)) return 'resources';
    if (/지장간|숨겨|숨은|아이템/.test(title)) return 'hidden';
    if (/주도권|오행.*세력|오행전쟁/.test(title)) return 'forces';
    if (/일주|일간|캐릭터/.test(title)) return 'character';
    if (/부족|필요한 기능|건강/.test(title)) return 'training';
    if (/대운/.test(title)) return 'cycles';
    if (/올해|세운|월운|연간/.test(title)) return 'timing';
    if (/관계|연애|동맹|직업|사업/.test(title)) return 'alliance';
    if (/전쟁터|원국|총평|전체/.test(title)) return 'field';
    return 'action';
  }
  function parseReport(value) {
    const lines=String(value||'').replace(/\r\n/g,'\n').split('\n');
    const chapters=[];const intro=[];let current;
    for (const raw of lines) {
      const line=raw.replace(/^\s*#{1,6}\s*/,'').replace(/\*\*/g,'').trim();
      const match=line.match(/^(\d{1,2})[.)、]\s*(\S.*)$/);
      if (match) { current={number:match[1],title:match[2],lines:[]};chapters.push(current); }
      else if (current) current.lines.push(line);
      else if (line && !/^제목\s*[:：]/.test(line)) intro.push(line);
    }
    if (!chapters.length && intro.length) chapters.push({number:'01',title:'나의 전장 브리핑',lines:intro.splice(0)});
    return {intro,chapters};
  }
  function readableParagraphs(lines) {
    return lines.join('\n').split(/\n\s*\n/).filter(p=>p.trim()).flatMap(block=>{
      if (block.length < 300) return [block.trim()];
      const sentences=block.trim().split(/(?<=[.!?。])\s+(?=[가-힣A-Za-z0-9])/u);
      const paragraphs=[]; let buffer='';
      for(const sentence of sentences){if(buffer && buffer.length+sentence.length>240){paragraphs.push(buffer);buffer='';}buffer+=(buffer?' ':'')+sentence;}
      if(buffer)paragraphs.push(buffer);return paragraphs;
    });
  }
  function lockedChapterHTML(chapter,data){
    if(data.analysis_revision!=='annual-fact-locked-v3'||data.product_id!=='premium_ai_report'||Number(chapter.number)>13)return null;
    const groups=chapter.lines.join('\n').split(/\n\s*\n/).filter(x=>x.trim());
    if(groups.length!==6||groups.some(x=>!x.startsWith('[판단 근거] ')))return null;
    return groups.map((group,i)=>{const lines=group.split('\n').filter(Boolean);return '<div class="annual-fact-block"><p class="annual-fact-anchor"><b>확정 근거 '+String(i+1).padStart(2,'0')+'</b><br>'+escape(lines.shift().slice('[판단 근거] '.length))+'</p>'+lines.map(line=>'<p>'+escape(line)+'</p>').join('')+'</div>';}).join('');
  }
  function pillarsHTML(m) {
    return `<section class="natal-command"><div class="battle-section-label"><span>ORIGINAL BATTLEFIELD</span><b>원국 · 네 개의 진영</b></div><div class="battle-pillars">${m.units.map(p=>`<div class="battle-pillar ${p.key==='day'?'own-base':''}" style="--faction:${colors[p.stemElement]||'#797b81'}"><div class="pillar-flag">${escape(p.label)}${p.key==='day'?'<span>본진</span>':''}</div><span class="pillar-role">${escape(p.role)}</span><div class="pillar-glyphs"><div data-element="${escape(p.stemElement||'')}" style="color:${colors[p.stemElement]||'#9a9da3'}"><small>천간</small><strong>${escape(p.stem||'—')}</strong><em>${escape(p.stemElement||'미상')}</em></div><div data-element="${escape(p.branchElement||'')}" style="color:${colors[p.branchElement]||'#9a9da3'}"><small>지지</small><strong>${escape(p.branch||'—')}</strong><em>${escape(p.branchElement||'미상')}</em></div></div><div class="hidden-armory"><small>지장간 · 숨은 무기</small><div>${p.hidden.map(stem=>`<span data-element="${stems[stem]}" style="color:${colors[stems[stem]]}">${stem}</span>`).join('')||'<span>미상</span>'}</div></div></div>`).join('')}</div><p class="battle-footnote">왼쪽부터 시주 → 일주 → 월주 → 년주${m.unknown?' · 출생시간 미상: 시주 제외':''}</p></section>`;
  }
  function masterYearDiagram(c,m,data){
    const year=Number((c.title.match(/(20\d{2})년/)||[])[1]);
    const item=(data.masterAnnualFacts||[]).find(y=>y.year===year)|| (data.currentSewoon?.year===year?data.currentSewoon:null);
    if(!item)return diagram(chapterKind(c.title),m);
    const cycles=item.cycles||m.cycles.filter(d=>year>=d.startYear&&year<=d.endYear);
    const cycle=cycles.map(d=>d.ganji).join(' / ')||'자료 없음';
    return svg('원국·대운·세운 연도별 연결',text(180,36,year+'년 '+item.ganji,18,'#e8bc63')+shield(60,103,m.day.stemElement,42,'원국 '+(m.day.stem||'미상'))+line(85,103,145,103)+text(180,101,cycle,18,'#e8bc63')+text(180,124,'대운 스위치',11,'#c5b18b')+line(215,103,273,103)+shield(300,103,stems[item.stem],42,'세운 '+item.ganji)+text(180,188,'원국과 대운의 조건 속에서 세운의 작용을 판단합니다.',10,'#b5aa95'));
  }
  function masterTenGod(day,target){
    const all="甲乙丙丁戊己庚辛壬癸",a=all.indexOf(day),b=all.indexOf(target);
    if(a<0||b<0)return "";
    const diff=(elements.indexOf(stems[target])-elements.indexOf(stems[day])+5)%5,same=a%2===b%2;
    return [["비견","겁재"],["식신","상관"],["편재","정재"],["편관","정관"],["편인","정인"]][diff][same?0:1];
  }
  function masterWeapons(m){
    const groups=[["창조의 무기","식신·상관","食","목"],["재물의 무기","정재·편재","財","토"],["권한의 무기","정관·편관","官","화"],["지식의 무기","정인·편인","印","수"],["독립의 무기","비견·겁재","比","금"]];
    const cards=groups.map(([name,types,glyph,e])=>{
      const occurrences=m.units.flatMap(p=>p.hidden.map(stem=>({stem,location:p.label+" "+p.branch,god:masterTenGod(m.day.stem,stem)}))).filter(p=>p.god&&types.includes(p.god));
      if(!occurrences.length)return "";
      return '<div class="master-weapon"><strong class="master-weapon-glyph" style="color:'+colors[e]+'">'+glyph+'</strong><div><b>'+name+'</b><small>'+types+'</small><p>'+occurrences.map(p=>escape(p.location+" · "+p.stem+" "+p.god)).join("<br>")+'</p></div></div>';
    }).join("");
    return '<section class="natal-command master-map master-armory"><div class="battle-section-label"><span>HIDDEN WEAPON SYSTEM</span><b>나의 무기 창고</b></div><p class="battle-footnote">원국 지장간에서 확인한 십성별 무기입니다. 실제 쓰임과 발동 조건은 심층 분석을 참조하세요.</p>'+cards+'</section>';
  }
  function masterCycleMap(m,data){
    const now=data.currentSewoon?.year;
    return '<section class="natal-command master-map"><div class="battle-section-label"><span>LIFETIME BATTLE MAP</span><b>인생 대운 지도</b></div>'+m.cycles.map(d=>'<div class="master-map-row"><span>'+escape(d.startAge)+'~'+escape(d.endAge)+'세</span><strong style="color:'+ (colors[stems[String(d.ganji)[0]]]||'#e8bc63')+'">'+escape(d.ganji)+'</strong><span>'+escape(d.startYear)+'~'+escape(d.endYear)+'년'+(now>=d.startYear&&now<=d.endYear?' · 현재 대운':'')+'</span></div>').join('')+'</section>';
  }
  function masterField(chapter,name){
    const source=(chapter?.lines||[]).join('\n');
    const start=source.indexOf('['+name+']');
    if(start<0)return '';
    return source.slice(start+name.length+2).split(/\n\s*\[[^\]\n]+\]/)[0].replace(/^[\s:：]+/,'').trim();
  }
  function masterUnlockBoard(parsed,data){
    const years=(data.masterAnnualFacts||[]).map(y=>{
      const c=parsed.chapters.find(c=>Number(c.number)>=14&&Number(c.number)<=23&&c.title.includes(y.year+'년'));
      const weapon=masterField(c,'핵심 무기').split('\n')[0];
      const strategy=(masterField(c,'핵심 전략').match(/^(공격|확장|방어|준비|전환)/)||[])[1]||'상세 분석 참조';
      const cycle=(y.cycles||[]).map(d=>d.ganji).join(' / ')||'자료 없음';
      return '<div class="unlock-year"><div class="unlock-year-top"><strong>'+escape(y.year)+'년 '+escape(y.ganji)+'</strong><span class="master-strategy" data-strategy="'+escape(strategy)+'">'+escape(strategy)+'</span></div><div class="unlock-connection"><span>대운 '+escape(cycle)+'</span><span>→</span><span>세운 '+escape(y.ganji)+'</span></div><div class="unlock-weapon"><small>WEAPON UNLOCK · 핵심 무기</small><b>'+escape(weapon||'직접 해금 근거 확인 필요')+'</b></div><p>'+escape(masterField(c,'발동 근거'))+'</p><p class="unlock-constraint"><b>발동 제약</b> '+escape(masterField(c,'제약 조건'))+'</p><a href="#battle-chapter-'+(parsed.chapters.indexOf(c))+'">연도별 전쟁 명령 보기 →</a></div>';
    }).join('');
    return '<section class="master-unlock-board"><div class="battle-section-label"><span>WEAPON UNLOCK TIMELINE</span><b>내 무기를 꺼내는 10년</b></div><p class="battle-footnote">명리학적 해금 후보와 실행 조건을 보여줍니다. 실제 성과를 보장하지 않으며, 제약 조건과 대운의 지속성을 함께 판단합니다.</p><div class="unlock-grid">'+years+'</div></section>';
  }
  function masterRoadmap(parsed,data){
    return '<section class="natal-command master-map"><div class="battle-section-label"><span>10 YEAR STRATEGY MAP</span><b>10년 전장 전략표</b></div>'+ (data.masterAnnualFacts||[]).map(y=>{
      const c=parsed.chapters.find(c=>c.title.includes(y.year+'년'));
      const body=(c?.lines||[]).join('\n');
      const strategy=(body.match(/\[핵심 전략\]\s*[:：]?\s*(공격|확장|방어|준비|전환)/)||[])[1]||'상세 분석 참조';
      const palette={공격:'#ff6a45',확장:'#58d7a0',방어:'#e8bc63',준비:'#77a7ff',전환:'#b79be8'};
      return '<div class="master-map-row"><span>'+escape(y.year)+'년</span><strong>'+escape(y.ganji)+'</strong><span style="color:'+(palette[strategy]||'#c5b18b')+'">'+escape(strategy)+'</span></div>';
    }).join('')+'</section>';
  }
  // Illustrations are editorial artwork, never an additional calculation or prediction.
  // The entry product retains these five accents.
  const entryArt = [
    {number:3, topics:/오행.*(?:전쟁|세력|주도권)|주도권|세력도/, src:'/assets/sw-premium-map.webp', width:1100, height:825, alt:'금빛 길로 연결된 오행 전장의 지도'},
    {number:5, topics:/지장간|숨은.*(?:무기|아이템)|숨겨.*(?:무기|아이템)/, src:'/assets/sw-worldview-money.webp', width:1280, height:720, alt:'숨겨진 보물 상자에서 빛나는 아이템을 발견하는 전략관'},
    {number:6, topics:/재물|직업|수익/, src:'/assets/sw-worldview-master.webp', width:1280, height:720, alt:'전략 지도를 펼치고 재능을 활용할 길을 찾는 전략가'},
    {number:8, topics:/현재.*대운|대운.*스위치|올해.*작전/, src:'/assets/sw-worldview-timing.webp', width:1280, height:720, alt:'빛의 관문을 지나 새로운 시기로 향하는 인물'},
    {number:10, topics:/결론|마무리|최종.*전략/, src:'/assets/sw-worldview-daily.webp', width:1280, height:720, alt:'황금빛 길 앞에서 새로운 행동을 선택하는 인물'},
  ];
  function entryIllustrations(chapters,data) {
    if (!(data.product_id==='premium_report'||(!data.product_id&&data.report_version==='entry-battlefield-v1'))) return new Map();
    const result=new Map();
    const standard=chapters.length===10&&chapters.every((chapter,i)=>Number(chapter.number)===i+1);
    for (const art of entryArt) {
      // Prefer the expected chapter when the heading matches; support older saved headings.
      const expected=chapters.findIndex(chapter=>Number(chapter.number)===art.number&&art.topics.test(chapter.title));
      const named=chapters.findIndex((chapter,i)=>!result.has(i)&&art.topics.test(chapter.title.split(/\s*[—–]\s*/)[0]));
      const i=expected>=0?expected:named>=0?named:standard?art.number-1:-1;
      if(i>=0&&!result.has(i))result.set(i,art);
    }
    return result;
  }
  function entryImageHTML(art) {
    return art ? `<div class="entry-chapter-art"><img src="${art.src}" width="${art.width}" height="${art.height}" alt="${escape(art.alt)}" loading="eager" decoding="async"></div>` : '';
  }
  // Masterbook editorial artwork is separate from the original calculated diagrams.
  // Do not add these to the similarly priced annual report, compatibility or pet products.
  const masterArt = [
    {number:3, topics:/원국|생극합충|오행|세력/, file:'terrain', alt:'산과 강, 숲과 불빛이 만나는 오행의 전장', label:'오행의 전장'},
    {number:8, topics:/무기.*창고|지장간|숨겨진.*무기/, file:'vault', alt:'황금빛 비밀 창고에서 자신에게 주어진 보물을 발견하는 전략가', label:'숨겨진 무기 창고'},
    {number:10, topics:/대운|스위치|지도/, file:'gate', alt:'산등성이의 거대한 원형 관문을 지나며 빛의 스위치를 깨우는 여행자', label:'대운의 스위치'},
    {number:18, topics:/년|세운|전략|타이밍/, file:'timing', alt:'별빛과 황금빛 길이 이어지는 전략 지도', label:'세운의 실행 타이밍'},
    {number:24, topics:/재물|직업|사업|성장/, file:'growth', alt:'활기찬 교역 항구와 장인들의 작업장에 펼쳐지는 기회의 장면', label:'재능과 결실'},
    {number:31, topics:/최종|전쟁 명령|결론|전략/, file:'summit', alt:'힘찬 도전 끝에 산 정상의 새벽을 마주하는 인물', label:'나의 다음 작전'},
  ];
  function masterIllustrations(chapters,data) {
    if((data.product_id&&data.product_id!=='master_intelligence_report')||!/^master-battlebook-v[1234]$/.test(data.report_version||''))return new Map();
    const result=new Map();
    const standard=chapters.length===31&&chapters.every((chapter,i)=>Number(chapter.number)===i+1);
    for(const art of masterArt){
      const expected=chapters.findIndex(chapter=>Number(chapter.number)===art.number&&art.topics.test(chapter.title));
      const i=expected>=0?expected:standard?art.number-1:-1;
      if(i>=0&&!result.has(i))result.set(i,art);
    }
    return result;
  }
  function masterImageHTML(art){
    return art ? `<div class="master-chapter-art"><img src="/assets/sw-master-art-${art.file}.webp" width="624" height="416" alt="${escape(art.alt)}" loading="eager" decoding="async"><div class="master-art-label"><b>${escape(art.label)}</b><span>전장 콘셉트 삽화 · 아래 계산 도표와 구분</span></div></div>` : '';
  }
  function annualMonthCardHTML(chapter,data){
    const monthly=data.annual_monthly;
    if(data.product_id!=="premium_ai_report"||monthly?.version!=="solar-month-v1"||monthly.year!==data.campaign_year||Number(chapter.number)!==monthly.chapter||monthly.months?.length!==12)return null;
    return '<div class="annual-month-intro"><p>입춘부터 다음 입춘 직전까지 · 12개 절입 구간 · 한국 표준시</p></div><div class="annual-month-grid">'+monthly.months.map(m=>{
      const fields=[
        ['월운 계산','월간 '+m.stem+'('+m.stemTenGod+') · 월지 '+m.branch+' · 지장간 '+(m.hidden||[]).map(h=>h.stem+'('+h.tenGod+')').join('·')+' · 세운 '+m.annualGanji+' · '+m.cycleLabel],
        ['핵심 근거',m.source],['전장 분석',m.analysis],['숨은 무기',m.weapon+' · '+m.weapon_explanation],
        ['기회',m.opportunity],['주의점',m.caution],['이달의 실행 전략',m.action]
      ];
      return '<section class="annual-month-card"><p class="annual-month-heading"><strong>'+escape(String(m.civilMonth).slice(0,4)+'년 '+Number(String(m.civilMonth).slice(5))+'월')+' · '+escape(m.ganji)+'월</strong><br>'+escape(m.startTerm)+'부터 '+escape(m.endTerm)+' 직전 · '+escape(m.startKst)+' ~ '+escape(m.endKst)+' 전</p>'+fields.map(([label,value])=>'<p class="annual-month-field"><b>'+escape(label)+'</b><br>'+escape(value)+'</p>').join('')+'</section>';
    }).join('')+'</div>';
  }
  function render(container, data, profile={}) {
    const m=model(data,profile); const parsed=parseReport(data.result); const master=/^master-battlebook-v[123]$/.test(data.report_version||'');
    const illustrations=entryIllustrations(parsed.chapters,data); const masterIllustrationMap=masterIllustrations(parsed.chapters,data);
    container.classList.add('battle-report-rendered');
    container.innerHTML=`<section class="report-battle-hero"><div class="battle-hero-copy"><span>SAJU WAR · PERSONAL BATTLEFIELD</span><h2>당신의 사주팔자는<br><em>오행의 전쟁터다.</em></h2><p>어떤 세력을 따를 것인가.<br>어떤 세력을 제어할 것인가.<br>내 무기를 꺼낼 타이밍은 언제인가.</p><b>무기는 누구에게나 있다. 승부는 쓰임과 타이밍.</b></div></section>${pillarsHTML(m)}<section class="force-command"><div class="battle-section-label"><span>FIVE FACTIONS</span><b>내 전장의 세력도</b></div><div class="faction-switches" role="group" aria-label="오행별 위치 강조">${elements.map(e=>`<button type="button" data-faction="${e}" aria-pressed="false" style="--faction:${colors[e]}"><b>${hanja[e]}</b><span>${e}</span></button>`).join('')}</div><p class="battle-footnote">오행을 누르면 원국에서 해당 기운의 위치가 강조됩니다.</p><figure class="chapter-image battlefield-overview">${diagram('field',m)}<figcaption>${escape(m.scoreLabel)} · ${m.leaders.length?escape(m.leaders.join('·'))+' 분포가 가장 큽니다':'자료 확인 필요'}</figcaption></figure><div class="force-bars">${elements.map(e=>`<div><span style="color:${colors[e]}">${hanja[e]} ${e}</span><i><b style="width:${m.maximum?m.scores[e]/m.maximum*100:0}%;background:${colors[e]}"></b></i><strong>${number(m.scores[e])}</strong></div>`).join('')}</div><p class="battle-footnote">${m.weighted?'서버 계산 검증표의 참고점수입니다.':'가중치 자료가 없는 저장 리포트이므로, 보이는 천간·지지 글자 수만 표시합니다.'} 이 분포만으로 강약·종격·용신이나 적군·아군을 확정하지 않습니다.</p><div class="strategy-question"><b>따를 것인가, 제어할 것인가?</b><p>강한 오행이 언제나 적은 아닙니다. 월령·뿌리·생극의 연결과 전체 판세를 읽고, 아래 해설에서 전략을 확인하세요.</p><figure class="chapter-image doctrine-diagram">${diagram('alliance',m)}<figcaption>두 가지 전략의 설명도입니다. 어느 전략이 맞는지는 원국 해석으로 판단합니다.</figcaption></figure></div></section>${parsed.intro.length?`<div class="report-intro">${parsed.intro.map(p=>`<p>${escape(p)}</p>`).join('')}</div>`:''}<nav class="chapter-index" aria-label="리포트 목차">${parsed.chapters.map((c,i)=>`<a href="#battle-chapter-${i}"><span>${String(c.number).padStart(2,'0')}</span>${escape(c.title.split(/\s*[—–]\s*/)[0])}<b>↗</b></a>`).join('')}</nav><div class="battle-chapters">${parsed.chapters.map((c,i)=>{const monthHTML=annualMonthCardHTML(c,data);return `<section class="battle-chapter${monthHTML?' annual-month-chapter':''}" id="battle-chapter-${i}"><header><span>FIELD BRIEFING · ${String(c.number).padStart(2,'0')}</span><h2>${escape(c.title)}</h2></header>${monthHTML?'':`<figure class="chapter-image chapter-${chapterKind(c.title)}">${entryImageHTML(illustrations.get(i))}${masterImageHTML(masterIllustrationMap.get(i))}${master&&/20\d{2}년/.test(c.title)?masterYearDiagram(c,m,data):diagram(chapterKind(c.title),m)}<figcaption>${escape(chapterKind(c.title)==='hidden'?'원국에 실제로 포함된 지장간':chapterKind(c.title)==='forces'||chapterKind(c.title)==='training'?m.scoreLabel:'원국·운의 자료를 읽기 위한 설명 그림')}</figcaption></figure>`}<div class="chapter-prose">${monthHTML||lockedChapterHTML(c,data)||readableParagraphs(c.lines).map(p=>`<p>${escape(p.trim())}</p>`).join('')}</div></section>`;}).join('')}</div><section class="battle-closing"><span>YOUR NEXT MOVE</span><h2>무기는 이미 당신 안에.</h2><p>판세를 읽고, 내 무기를 골라,<br>맞는 타이밍에 움직이세요.</p></section>`;
    if(master){const hero=container.querySelector('.report-battle-hero');if(hero){hero.classList.add('master-hero');hero.querySelector('.battle-hero-copy').innerHTML='<span>SAJU WAR · MASTER INTELLIGENCE · LEVEL 03</span><h2>MASTER<br><em>BATTLE BOOK</em></h2><p>인생 전장 마스터북<br>원국은 전장, 지장간은 무기.<br>대운은 스위치, 세운은 실행 타이밍.</p><b>당신의 무기가 깨어나는 순간을 분석한 10년 인생 전략서</b>';}const chapters=container.querySelector('.battle-chapters');if(chapters){chapters.insertAdjacentHTML('beforebegin',masterWeapons(m)+masterCycleMap(m,data));if(data.report_version==='master-battlebook-v3'){const natal=container.querySelector('.natal-command');if(natal)natal.insertAdjacentHTML('afterend',masterUnlockBoard(parsed,data));}chapters.insertAdjacentHTML('afterend',masterRoadmap(parsed,data));}container.querySelectorAll('.battle-chapter').forEach((el,i)=>{const c=parsed.chapters[i];const n=Number(c.number);if(n>=13&&n<=23){el.classList.add('master-year');const strategy=(c.lines.join('\n').match(/\[핵심 전략\]\s*[:：]?\s*(공격|확장|방어|준비|전환)/)||[])[1];if(strategy){const tag=document.createElement('span');tag.className='master-strategy';tag.dataset.strategy=strategy;tag.textContent=strategy;el.querySelector('header').append(tag);}}if(n>=24&&n<=29)el.classList.add('master-domain');el.querySelectorAll('.chapter-prose p').forEach(p=>{const value=p.textContent;const parts=value.split(/(\[[^\]\n]{1,40}\])/g);if(parts.length>1){p.replaceChildren(...parts.filter(Boolean).map((part,i)=>{const node=document.createElement(part.startsWith('[')?'strong':'span');if(part.startsWith('[')){node.className='master-subhead';node.textContent=part.slice(1,-1);}else node.textContent=part;return node;}));}});});}
    container.querySelectorAll('[data-faction]').forEach(button=>button.addEventListener('click',()=>{
      const active=button.getAttribute('aria-pressed')==='true'?'':button.dataset.faction;
      container.querySelectorAll('[data-faction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.faction===active)));
      container.querySelectorAll('[data-element]').forEach(node=>{node.classList.toggle('faction-dim',Boolean(active)&&node.dataset.element!==active);node.classList.toggle('faction-lit',Boolean(active)&&node.dataset.element===active);});
    }));
    return m;
  }
  return {model,diagram,parseReport,chapterKind,readableParagraphs,lockedChapterHTML,render,escape,pillarsHTML};
});
