'use strict';
const $=id=>document.getElementById(id);
const adminMode=document.body.dataset.proMode==='admin';
let key='',history=[],items=[],editing='',locked=false;
let studyPeriod, researchRevision=0, activeResult='A';
const chartResults=new Map();
const chartSelector=$('chartSelector');
const chartFields=['A','B'];
const set=(id,value)=>{$(id).textContent=value};
async function api(url,method='GET',body){
  const r=await fetch(url,{method,headers:{'Content-Type':'application/json',...(adminMode?{'x-sajuwar-admin-key':key,'x-sajuwar-pro-test':'1'}:{Authorization:'Bearer '+(localStorage.getItem('sajuwar_auth_token')||'')})},cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});
  const result=await r.json().catch(()=>({error:'서버 응답 확인 필요'}));if(!r.ok)throw Error(result.error||'요청 실패');return result;
}
function el(tag,value,cls){const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n}
function setup(s) {
  const form=$('form'+s);
  const calendarLabel=adminMode?'음력 평달':'음력';
  const calendarOptions=adminMode?'':`
    <label>일진 기준<select id="boundary${s}">
      <option value="midnight">자정 00:00</option>
      <option value="jasi">자시 23:00</option>
      <option value="splitJasi">야자시 (일주 자정)</option>
    </select></label>
    <label class="check" id="leapRow${s}" hidden><input type="checkbox" id="leap${s}"> 윤달</label>`;
  form.innerHTML=`<div class="fields">
    <label>생년월일<input type="date" id="birth${s}" min="1900-01-01" max="2100-12-31"></label>
    <label>출생시간<input type="time" id="time${s}" value="12:00"></label>
    <label>달력<select id="calendar${s}"><option value="solar">양력</option><option value="lunar">${calendarLabel}</option></select></label>
    <label>성별 <small>대운 계산 기준</small><select id="gender${s}"><option value="female">여성</option><option value="male">남성</option></select></label>
    ${calendarOptions}
  </div>`;
  const calendar=$('calendar'+s);
  if (!adminMode) calendar.addEventListener('change',()=>{
    $('leapRow'+s).hidden=calendar.value!=='lunar';
    if(calendar.value!=='lunar')$('leap'+s).checked=false;
  });
  $('calc'+s).onclick=()=>run($('calc'+s),'chartStatus',async()=>{
    const input=profile(s);
    const data=await api('/api/pro/chart','POST',input);
    if(JSON.stringify(profile(s))!==JSON.stringify(input)){
      throw Error('입력값이 바뀌었습니다. 변경한 명식을 다시 계산하세요.');
    }
    if(chartSelector && data.analysis){
      renderExpertChart(s,data,input);
    }else{
      renderChart(s,data);
      if(chartSelector){
        chartResults.set(s,data);
        showResult(s);
      }
    }
  });
}
function profile(s) {
  const input={birth:$('birth'+s).value,time:$('time'+s).value,calendarType:$('calendar'+s).value,gender:$('gender'+s).value};
  if(!adminMode) {
    input.dayBoundary=$('boundary'+s).value;
    input.isLeapMonth=$('leap'+s).checked;
  }
  return input;
}
function showResult(key) {
  const comparing=$('compare').checked;
  const hasA=chartResults.has('A');
  const hasB=comparing&&chartResults.has('B');
  const canCompare=hasA&&hasB&&chartResults.get('A').analysis&&chartResults.get('B').analysis;
  activeResult=key==='B'&&hasB?'B':key==='comparison'&&canCompare?'comparison':hasA?'A':hasB?'B':'A';
  $('chartResults').hidden=!hasA&&!hasB;
  chartSelector.hidden=!comparing||(!hasA&&!hasB);
  chartSelector.querySelectorAll('[data-chart-result]').forEach(button=>{
    const result=button.dataset.chartResult;
    button.disabled=!(result==='A'?hasA:result==='B'?hasB:canCompare);
    button.setAttribute('aria-pressed',String(activeResult===result));
  });
  $('outA').hidden=activeResult!=='A'||!hasA;
  $('outB').hidden=activeResult!=='B'||!hasB;
  $('chartComparison').hidden=activeResult!=='comparison';
  if(activeResult==='comparison')window.ProDashboard.compare($('chartComparison'),chartResults.get('A'),chartResults.get('B'),{onResearch});
}
function onResearch(question, period, scope) {
  if(question){
    $('question').value=scope&&$('compare').checked?`명식 ${scope} 중심으로 연구해 줘. ${question}`:question;
    studyPeriod=period&&scope?{...period,scope}:undefined;
  }
  $('research').scrollIntoView();
  $('question').focus({preventScroll:true});
}
function renderExpertChart(s,data,input) {
  window.ProDashboard.place($('out'+s),data,{
    key:s,
    onResearch:(question,period)=>onResearch(question,period,s),
    getPeriod:(lookup)=>api('/api/pro/luck','POST',{input,...lookup}),
  });
  chartResults.set(s,data);
  showResult(s);
  $('chartResultHeading').focus({preventScroll:true});
  $('chartResultHeading').scrollIntoView({block:'start'});
}
function renderChart(s,data){
  const root=$('out'+s);root.replaceChildren();root.append(el('small','환산 양력 '+data.solarDate));
  const p=el('div',null,'pillars');
  const labels={hour:'시주',day:'일주',month:'월주',year:'년주'};
  for(const x of data.details){const cell=el('div',null,'pillar');cell.append(el('div',labels[x.key]),el('div',x.stemGod),el('div',x.pillar[0],'han '+x.stemElement),el('div',x.pillar[1],'han '+x.branchElement),el('div',x.hidden.map(h=>h.stem+' '+h.god).join(' · ')));p.append(cell);}
  root.append(p,el('small',data.notes),el('h3','대운'),el('small',data.daewoon.startInfo));
  const table=(head,rows)=>{const wrap=el('div',null,'scroll'),t=el('table'),tr=el('tr');head.forEach(v=>tr.append(el('th',v)));t.append(tr);rows.forEach(row=>{const tr=el('tr');row.forEach(v=>tr.append(el('td',String(v))));t.append(tr)});wrap.append(t);return wrap};
  root.append(table(['나이','간지','연도'],data.daewoon.list.map(x=>[x.startAge+'~'+x.endAge,x.ganji,x.startYear+'~'+x.endYear])),el('h3','세운'),table(['연도','간지'],data.sewoon.list.map(x=>[x.year,x.ganji])));
}
async function run(btn,status,fn){btn.disabled=true;set(status,'처리 중…');try{await fn();set(status,'완료');}catch(e){set(status,e.message)}finally{btn.disabled=false}}
function reset(){researchRevision++;studyPeriod=undefined;history=[];$('chat').replaceChildren()}
function drawChat() {
  const root=$('chat');
  root.replaceChildren();
  for(const message of history){
    const div=el('div',null,'message');
    div.append(el('strong',message.role==='user'?'연구 질문':'SAJU WAR AI'),el('div',message.content));
    if(message.reference)div.append(renderSources(message.reference));
    root.append(div);
  }
}
function formKnowledge(x={}){editing=x.id||'';for(const k of ['title','season','tags','body'])$(k).value=x[k]||'';$('category').value=x.category||'천간 조합';$('save').textContent=editing?'이론 수정 저장':'지식 저장'}
function renderEntries(){const root=$('entries');root.replaceChildren();const q=$('filter').value.toLowerCase();for(const x of items.filter(x=>[x.title,x.category,x.season,x.tags,x.body].join(' ').toLowerCase().includes(q))){const e=el('div',null,'entry');e.append(el('strong',x.title),el('p',[x.category,x.season,x.tags].filter(Boolean).join(' · ')),el('pre',x.body));const edit=el('button','수정','secondary');edit.onclick=()=>{formKnowledge(x);$('title').focus()};const del=el('button','삭제','secondary');del.onclick=()=>{if(confirm('이 이론을 삭제할까요?'))run(del,'knowledgeStatus',async()=>{await api('/api/pro/knowledge/'+encodeURIComponent(x.id),'DELETE');if(editing===x.id)formKnowledge();await refresh()})};const pub=el('button','운영에 발행');pub.onclick=()=>{if(confirm('검토한 이론을 운영 회원의 AI 연구에 반영할까요?'))run(pub,'knowledgeStatus',()=>api('/api/pro/admin/publish','POST',{id:x.id}))};e.append(edit,del,pub);root.append(e)}if(!root.children.length)root.append(el('p','등록된 검색 결과가 없습니다.'))}
async function refresh(){const r=await api('/api/pro/knowledge');items=r.items;set('storageNotice',r.persistentConfigured?'지식 저장 경로 설정됨 (영구 디스크 여부는 서버 확인 필요)':'주의: 임시 저장소 사용 중입니다. 서버 재시작·배포 시 자료가 사라질 수 있으니 영구 저장소 설정 전 중요한 자료를 등록하지 마세요.');renderEntries()}
for (const s of chartFields) setup(s);
$('unlock').onclick=()=>run($('unlock'),'authStatus',async()=>{if(adminMode){key=$('key').value.trim();$('key').value='';}try{if(adminMode)await refresh();else{const r=await api('/api/pro/status');set('quotaStatus','오늘 남은 AI 연구 '+r.remaining+'회');}$('workspace').hidden=false;locked=true;}catch(e){key='';$('workspace').hidden=true;locked=false;throw e}});
if(!adminMode&&localStorage.getItem('sajuwar_auth_token'))$('unlock').click();
$('compare').onchange=()=>{
  $('bArea').hidden=!$('compare').checked;
  if(chartSelector)showResult(activeResult);
  reset();
};
chartSelector?.querySelectorAll('[data-chart-result]').forEach(button=>{
  button.addEventListener('click',()=>showResult(button.dataset.chartResult));
});
for(const s of chartFields){
  $('form'+s).addEventListener('change',()=>{
    reset();
    chartResults.delete(s);
    $('out'+s).replaceChildren();
    if(chartSelector)showResult(activeResult);
  });
}
for(const q of ['계절별 직업 물상','조후와 통근의 작용','합충형파해와 대운','재물 및 사업 구조 비교','해석의 반례와 대안']){
  const button=el('button',q,'secondary');
  button.onclick=()=>$('question').value=q;
  $('suggestions').append(button);
}
const bookLabels={'myungri-1':'명리전 제1권','myungri-2':'명리전 제2권','sewoon-2026':'생활명리 핵심 세운 분석','lecture-1':'생활명리 강의록 제1권','lecture-2':'원국과 세운 강의록 제2권'};
function renderSources(reply) {
  const caption=`관련 등록 지식 ${reply.matchedKnowledge}개 · 기존 규칙 ${reply.matchedRules||0}개 · 저서 페이지 ${reply.matchedBooks||0}개 참고`;
  const sources=Array.isArray(reply.sources)?reply.sources:[];
  if(!sources.length)return el('small',caption);
  const details=el('details',null,'expert-disclosure');
  const sourceList=el('ul',null,'expert-list');
  for(const source of sources){
    const review=source.quality==='extracted-unverified'?'추출문 검수 대기':source.quality==='manual-summary'?'수동 요약':'';
    sourceList.append(el('li',[bookLabels[source.book]||source.book,`${source.page}쪽`,source.section,review].filter(Boolean).join(' · ')));
  }
  details.append(el('summary',caption),sourceList);
  return details;
}
$('ask').onclick=()=>run($('ask'),'researchStatus',async()=>{
  if(!locked)throw Error('먼저 연구실에 로그인하세요');
  const question=$('question').value.trim();
  if(!question)throw Error('질문을 입력하세요.');
  const a=profile('A'),b=$('compare').checked?profile('B'):null;
  const revision=researchRevision;
  const r=await api('/api/pro/research','POST',{a,b,question,history:history.slice(-8).map(({role,content})=>({role,content})),period:studyPeriod});
  if(!adminMode)set('quotaStatus','오늘 남은 AI 연구 '+r.remaining+'회');
  if(revision!==researchRevision)return;
  history.push({role:'user',content:question},{role:'assistant',content:r.reply,reference:r});
  drawChat();
  if($('question').value.trim()===question)$('question').value='';
});
$('reset').onclick=reset;
if (adminMode) {
  $('save').onclick=()=>run($('save'),'knowledgeStatus',async()=>{const payload={id:editing};for(const k of ['title','category','season','tags','body'])payload[k]=$(k).value;await api('/api/pro/knowledge','POST',payload);formKnowledge();await refresh()});
  $('clear').onclick=()=>formKnowledge();
  $('filter').oninput=renderEntries;
}

if(adminMode&&$('bookFile')){
 const displayBooks=async()=>{const r=await api('/api/pro/books/status');set('bookStatus',Object.keys(bookLabels).map(k=>bookLabels[k]+': 테스트 '+r.staged[k]+' / 운영 '+r.published[k]+' 페이지').join(' | '));};
 $('bookRefresh').onclick=async()=>{try{await displayBooks()}catch(e){set('bookStatus',e.message)}};
 $('bookImport').onclick=async()=>{const b=$('bookImport');b.disabled=true;try{const f=$('bookFile').files[0];if(!f||f.size>15000000)throw Error('15MB 이하의 지식 JSON을 선택하세요.');const data=JSON.parse(await f.text());if(data.version!==1||!Array.isArray(data.pages)||!data.pages.length||data.pages.length>1500)throw Error('지식 파일 형식을 확인하세요.');for(let i=0;i<data.pages.length;i+=12){set('bookStatus','등록 중 '+i+'/'+data.pages.length);await api('/api/pro/books/import','POST',{version:1,pages:data.pages.slice(i,i+12)});}await displayBooks();}catch(e){set('bookStatus',e.message+' (부분 등록된 경우 같은 파일로 재시도 가능)')}finally{b.disabled=false}};
 $('bookPublish').onclick=async()=>{if(!confirm('추출 오류 및 개인정보를 검토한 저서 자료를 운영에 발행할까요?'))return;const b=$('bookPublish');b.disabled=true;try{await api('/api/pro/books/publish','POST',{confirm:true});await displayBooks()}catch(e){set('bookStatus',e.message)}finally{b.disabled=false}};
}
