/* Free consultation intake: runs only in the browser; no persistence, AI calls,
   payment or customer data transmission. Also usable in offline unit tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SajuwarConsultation=api;})(typeof window==='object'?window:globalThis,function(){
  const topics={
    money:{label:'재물·사업',ask:'지금 수입을 늘리는 것이 목표인가요, 아니면 지출이나 사업 비용이 더 큰 고민인가요?',options:['수입을 늘리고 싶어요','사업 방향을 고민해요','지출·비용이 고민이에요'],action:'현재 수입과 비용을 적고, 비용을 크게 늘리지 않고 시험할 수 있는 수익 방법 하나를 정해 보세요.'},
    career:{label:'직업·진로',ask:'지금 가장 중요한 선택은 무엇인가요?',options:['이직·취업','현 직장에서 성장','새로운 일에 도전'],action:'현재 할 수 있는 일과 새로 배우고 싶은 일을 나눠 적고, 이번 주에 확인해 볼 기회 하나를 정해 보세요.'},
    relation:{label:'연애·인연',ask:'어떤 관계에 대해 방향을 정하고 싶으세요?',options:['새로운 인연','현재 관계','관계의 갈등'],action:'상대의 마음을 단정하기보다 내가 원하는 관계와 실제로 확인한 행동을 구분해 보세요.'},
    timing:{label:'대운·세운',ask:'어떤 기회를 맞이할 준비를 하고 계신가요?',options:['직업·사업 변화','인연과 관계','새로운 목표'],action:'목표를 이루는 데 지금 필요한 준비를 한 가지 적고, 작은 시작을 실제 일정에 넣어 보세요.'},
    other:{label:'나만의 고민',ask:'이 고민에서 가장 바꾸고 싶은 것은 무엇인가요?',options:['상황을 이해하고 싶어요','선택지를 정리하고 싶어요','실행할 방향을 알고 싶어요'],action:'이미 확인한 사실과 아직 확인하지 못한 부분을 나누고, 오늘 실행할 수 있는 작은 행동을 찾아보세요.'}
  };
  const risk=/자살|죽고\s*싶|죽어\s*버|자해|극단적\s*선택|목숨을\s*끊|폭행|학대|폭력|살해|약을\s*끊|약\s*복용|진단|수술|암\s*판정|주식\s*매수|코인\s*매수|소송|불법/;
  const tidy=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
  function next(topic,concern,choice){
    const t=topics[topic]||topics.other;
    if(typeof concern!=='string'||concern.trim().length<2||concern.length>500)return {error:'고민을 2~500자로 입력해 주세요.'};
    if(risk.test(concern))return {safe:true,body:'이 문제는 사주만으로 판단하기 어려운 중요한 문제입니다. 급박한 위험이 있다면 즉시 현지 긴급전화(한국 112·119)나 안전한 주변 사람에게 도움을 요청하세요. 의료·법률·투자에 관한 결정은 해당 전문가와 사실을 확인하는 것이 우선입니다. 유료 답변을 권하지 않습니다.'};
    if(choice===undefined)return {ask:t.ask,options:t.options};
    if(!t.options.includes(choice))return {error:'선택지를 골라 주세요.'};
    return {summary:t.label+' · '+choice,action:t.action};
  }
  function chartContext(pillars,dossier){
    const valid=v=>typeof v==='string'&&/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/.test(v);
    const item=dossier?.cards?.find(c=>c.stage==='item');
    return {item:tidy(item?.title,70),source:tidy(item?.source,100),day:valid(pillars?.day)?pillars.day:'',month:valid(pillars?.month)?pillars.month:''};
  }
  function mount(host){
    const $=id=>host.querySelector('#'+id),el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    let topic='other',ctx={},key='',question='',choice='',phase='start';
    const log=$('swConsultLog'),input=$('swConsultQuestion'),choiceBox=$('swConsultOptions'),summary=$('swConsultSummary'),lock=$('swConsultLock'),form=$('swConsultForm');
    function bubble(who,text){log.append(el('p','sw-consult-bubble '+who,text));}
    function clear(){log.replaceChildren();choiceBox.replaceChildren();summary.hidden=true;summary.replaceChildren();lock.hidden=true;input.value='';question='';choice='';topic='other';phase='start';form.hidden=false;$('swConsultError').textContent='';host.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.topic===topic)));bubble('guide','전장을 확인하셨군요. 지금 가장 궁금한 이야기를 들려주세요. 어떤 선택의 기로에 서 있나요?');}
    function reset(pillars,dossier,marker){ctx=chartContext(pillars,dossier);$('swConsultChart').textContent=ctx.item?'이번에 발견한 아이템: '+ctx.item+(ctx.source?' · '+ctx.source:''):'원국 전장을 바탕으로 다음 고민의 방향을 정리합니다.';if(key!==marker){key=marker;clear();} }
    host.querySelectorAll('[data-topic]').forEach(b=>b.addEventListener('click',()=>{if(phase!=='start')return;topic=b.dataset.topic;host.querySelectorAll('[data-topic]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}));
    form.addEventListener('submit',event=>{event.preventDefault();if(phase!=='start')return;const value=input.value.trim(),result=next(topic,value);$('swConsultError').textContent=result.error||'';if(result.error)return;question=value;bubble('user',value);input.value='';form.hidden=true;phase='clarify';if(result.safe){bubble('guide',result.body);phase='done';return;}bubble('guide',result.ask);result.options.forEach(opt=>{const b=el('button','sw-consult-choice',opt);b.type='button';b.addEventListener('click',()=>{if(phase!=='clarify')return;choice=opt;const result=next(topic,question,choice);if(result.error||result.safe)return;phase='done';choiceBox.replaceChildren();bubble('user',choice);bubble('guide','좋아요. 먼저 지금의 고민과 원하는 변화를 분리해서 살펴볼게요.');summary.append(el('small','','무료 작전 정리'),el('h4','',result.summary),el('p','',result.action));if(ctx.source)summary.append(el('p','sw-consult-proof','명리 검토 단서: '+ctx.source+' · 이 아이템이 고민과 어떻게 연결되는지는 심층 상담에서 확인합니다.'));summary.hidden=false;lock.hidden=false;});choiceBox.append(b);});});
    $('swConsultReset').addEventListener('click',clear);
    return {reset,clear};
  }
  return {topics,next,chartContext,mount};
});
