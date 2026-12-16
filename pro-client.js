'use strict';
const $=id=>document.getElementById(id);
const adminMode=document.body.dataset.proMode==='admin';
let key='',history=[],items=[],editing='',locked=false;
const set=(id,value)=>{$(id).textContent=value};
async function api(url,method='GET',body){
  const r=await fetch(url,{method,headers:{'Content-Type':'application/json',...(adminMode?{'x-sajuwar-admin-key':key,'x-sajuwar-pro-test':'1'}:{Authorization:'Bearer '+(localStorage.getItem('sajuwar_auth_token')||'')})},cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});
  const result=await r.json().catch(()=>({error:'서버 응답 확인 필요'}));if(!r.ok)throw Error(result.error||'요청 실패');return result;
}
function el(tag,value,cls){const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n}
function setup(s){
  $('form'+s).innerHTML='<div class="fields"><label>생년월일<input type="date" id="birth'+s+'" min="1900-01-01" max="2100-12-31"></label><label>출생시간<input type="time" id="time'+s+'" value="12:00"></label><label>달력<select id="calendar'+s+'"><option value="solar">양력</option><option value="lunar">음력 평달</option></select></label><label>성별 (전통 대운 계산)<select id="gender'+s+'"><option value="female">여성</option><option value="male">남성</option></select></label></div>';
  $('calc'+s).onclick=()=>run($('calc'+s),'chartStatus',async()=>{const data=await api('/api/pro/chart','POST',profile(s));renderChart(s,data);});
}
function profile(s){return {birth:$('birth'+s).value,time:$('time'+s).value,calendarType:$('calendar'+s).value,gender:$('gender'+s).value}}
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
function reset(){history=[];$('chat').replaceChildren()}
function drawChat(){const root=$('chat');root.replaceChildren();for(const m of history){const div=el('div',null,'message');div.append(el('strong',m.role==='user'?'연구 질문':'SAJU WAR AI'),el('div',m.content));root.append(div)}}
function formKnowledge(x={}){editing=x.id||'';for(const k of ['title','season','tags','body'])$(k).value=x[k]||'';$('category').value=x.category||'천간 조합';$('save').textContent=editing?'이론 수정 저장':'지식 저장'}
function renderEntries(){const root=$('entries');root.replaceChildren();const q=$('filter').value.toLowerCase();for(const x of items.filter(x=>[x.title,x.category,x.season,x.tags,x.body].join(' ').toLowerCase().includes(q))){const e=el('div',null,'entry');e.append(el('strong',x.title),el('p',[x.category,x.season,x.tags].filter(Boolean).join(' · ')),el('pre',x.body));const edit=el('button','수정','secondary');edit.onclick=()=>{formKnowledge(x);$('title').focus()};const del=el('button','삭제','secondary');del.onclick=()=>{if(confirm('이 이론을 삭제할까요?'))run(del,'knowledgeStatus',async()=>{await api('/api/pro/knowledge/'+encodeURIComponent(x.id),'DELETE');if(editing===x.id)formKnowledge();await refresh()})};const pub=el('button','운영에 발행');pub.onclick=()=>{if(confirm('검토한 이론을 운영 회원의 AI 연구에 반영할까요?'))run(pub,'knowledgeStatus',()=>api('/api/pro/admin/publish','POST',{id:x.id}))};e.append(edit,del,pub);root.append(e)}if(!root.children.length)root.append(el('p','등록된 검색 결과가 없습니다.'))}
async function refresh(){const r=await api('/api/pro/knowledge');items=r.items;set('storageNotice',r.persistentConfigured?'지식 저장 경로 설정됨 (영구 디스크 여부는 서버 확인 필요)':'주의: 임시 저장소 사용 중입니다. 서버 재시작·배포 시 자료가 사라질 수 있으니 영구 저장소 설정 전 중요한 자료를 등록하지 마세요.');renderEntries()}
setup('A');setup('B');
$('unlock').onclick=()=>run($('unlock'),'authStatus',async()=>{if(adminMode){key=$('key').value.trim();$('key').value='';}try{if(adminMode)await refresh();else{const r=await api('/api/pro/status');set('quotaStatus','오늘 남은 AI 연구 '+r.remaining+'회');}$('workspace').hidden=false;locked=true;}catch(e){key='';$('workspace').hidden=true;locked=false;throw e}});
if(!adminMode&&localStorage.getItem('sajuwar_auth_token'))$('unlock').click();
$('compare').onchange=()=>{$('bArea').hidden=!$('compare').checked;reset()};
for(const s of ['A','B'])$('form'+s).addEventListener('change',()=>{reset();$('out'+s).replaceChildren()});
for(const q of ['계절별 직업 물상','조후와 통근의 작용','합충형파해와 대운','재물 및 사업 구조 비교','해석의 반례와 대안']){const b=el('button',q,'secondary');b.onclick=()=>{$('question').value=q};$('suggestions').append(b)}
$('ask').onclick=()=>run($('ask'),'researchStatus',async()=>{if(!locked)throw Error('먼저 연구실에 로그인하세요');const question=$('question').value.trim();if(!question)throw Error('질문을 입력하세요.');const a=profile('A'),b=$('compare').checked?profile('B'):null;const r=await api('/api/pro/research','POST',{a,b,question,history:history.slice(-8)});history.push({role:'user',content:question},{role:'assistant',content:r.reply});drawChat();if(!adminMode)set('quotaStatus','오늘 남은 AI 연구 '+r.remaining+'회');$('question').value='';$('chat').append(el('small','관련 등록 지식 '+r.matchedKnowledge+'개 · 기존 규칙 '+(r.matchedRules||0)+'개 참고'))});
$('reset').onclick=reset;
$('save').onclick=()=>run($('save'),'knowledgeStatus',async()=>{const payload={id:editing};for(const k of ['title','category','season','tags','body'])payload[k]=$(k).value;await api('/api/pro/knowledge','POST',payload);formKnowledge();await refresh()});
$('clear').onclick=()=>formKnowledge();$('filter').oninput=renderEntries;
