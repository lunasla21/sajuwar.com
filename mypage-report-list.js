(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.SajuReportLibrary=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  const categories=[
    {id:'basic',label:'1,900원 사주',title:'원국 사주 리포트'},
    {id:'annual',label:'연간 운세',title:'연간 전선 전략서'},
    {id:'master',label:'마스터북',title:'인생 전장 마스터북'},
    {id:'compatibility',label:'궁합',title:'두 사람의 궁합'},
    {id:'pet',label:'반려동물',title:'반려동물 사주'},
    {id:'other',label:'기타',title:'기타 구매내역'}
  ];
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const enc=v=>encodeURIComponent(String(v??''));
  function categoryFor(o){
    if(o.product_id==='premium_report')return 'basic';
    if(o.product_id==='premium_ai_report')return 'annual';
    if(o.product_id==='master_intelligence_report')return 'master';
    if(String(o.product_id||'').startsWith('compatibility_')||o.compatibility_profile)return 'compatibility';
    if(o.product_type==='pet_report'||String(o.product_id||'').startsWith('pet_'))return 'pet';
    return 'other';
  }
  function validCategory(v){return categories.some(c=>c.id===v)?v:'all'}
  function deadline(o,now=Date.now()){
    const t=Date.parse(o.access_expires_at||'');
    return Number.isFinite(t)?{expired:t<=now,label:new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',minute:'2-digit'}).format(t)}:null;
  }
  function stateFor(o,now=Date.now()){
    if(o.status==='취소')return {id:'canceled',label:'취소'};
    if(o.status==='확인완료'){
      if(deadline(o,now)?.expired)return {id:'expired',label:'열람 기간 만료'};
      if(o.access_active===true)return {id:'ready',label:'열람 가능'};
      return {id:'review',label:'이용권 확인 필요'};
    }
    if(o.status==='입금대기')return {id:'pending',label:o.payment_method==='bank_transfer'?(o.deposit_marked_at?'입금 확인 대기':'입금대기'):'결제 확인 대기'};
    return {id:'review',label:'상태 확인 필요'};
  }
  function accessUrl(o,authToken=''){
    if(categoryFor(o)==='pet')return '/pet-saju.html?order_id='+enc(o.id);
    if(o.product_id==='compatibility_report')return '/index.html#compatibility-paid';
    if(categoryFor(o)==='compatibility')return '/compatibility.html?product='+enc(o.product_id)+'&order_id='+enc(o.id);
    if(o.product_type==='lecture')return '/lecture.html?token='+enc(authToken);
    if(['premium_report','premium_ai_report','master_intelligence_report'].includes(o.product_id))return '/report-view.html?product='+enc(o.product_id)+'&order_id='+enc(o.id);
    return '';
  }
  function accessLabel(o){
    if(o.product_id==='premium_report')return (Number.isFinite(Number(o.amount))&&Number(o.amount)>0?Number(o.amount).toLocaleString('ko-KR')+'원 ':'')+'사주 리포트 열기';
    if(o.product_id==='premium_ai_report')return '연간 리포트 열기';
    if(o.product_id==='master_intelligence_report')return '마스터북 열기';
    if(categoryFor(o)==='compatibility')return '궁합 리포트 열기';
    if(categoryFor(o)==='pet')return '반려동물 리포트 열기';
    return o.product_type==='lecture'?'강의 보기':'리포트 열기';
  }
  function profileText(o){
    const p=o.report_profile;
    if(p)return [p.name,p.birth,p.calendarType==='lunar'?'음력':'양력',p.timeUnknown?'시간 미상':p.time].filter(Boolean).join(' · ');
    if(Array.isArray(o.compatibility_profile?.people))return o.compatibility_profile.people.map(p=>p.name).filter(Boolean).join(' × ')+(o.compatibility_profile.relationshipType?' · '+o.compatibility_profile.relationshipType:'');
    if(o.pet_profile)return [o.pet_profile.name,o.pet_profile.birth].filter(Boolean).join(' · ');
    return '';
  }
  function dateLabel(v){
    const d=Date.parse(v||'');
    return Number.isFinite(d)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d):'';
  }
  function methodLabel(m){return ({bank_transfer:'무통장입금',toss:'카드·간편결제',inicis:'KG이니시스 카드'})[m]||m||'—'}
  function card(o,authToken='',now=Date.now()){
    const state=stateFor(o,now),profile=profileText(o),end=deadline(o,now),url=accessUrl(o,authToken);
    const price=Number(o.amount)>0?Number(o.amount).toLocaleString('ko-KR')+'원':'';
    const title=o.campaign_year?o.campaign_year+' '+o.product_name:o.product_name;
    let action='';
    if(state.id==='ready'&&url)action='<a class="button report-open" href="'+escape(url)+'">'+escape(accessLabel(o))+' →</a>';
    else if(state.id==='pending'){
      action='<span class="button report-locked" aria-disabled="true">'+escape(accessLabel(o))+' · 승인 후 이용</span>';
      if(o.payment_method==='bank_transfer')action+='<a class="button secondary" href="/payment.html?product='+enc(o.product_id)+'&amp;order_id='+enc(o.id)+'">입금 상태 확인</a>';
      else action+='<small class="muted">결제 승인 결과를 확인해 주세요.</small>';
    }else if(state.id==='expired')action='<span class="muted">열람 기간이 종료됐어요.</span>';
    else if(state.id==='canceled')action='<span class="muted">취소된 주문입니다.</span>';
    else action='<a class="button secondary" href="/support">이용권 문의하기</a>';
    return '<article class="order-card"><div class="order-top"><p class="order-date">'+escape(dateLabel(o.ordered_at)||'주문내역')+'</p><span class="badge '+state.id+'">'+escape(state.label)+'</span></div><h3>'+escape(title||'구매 리포트')+'</h3>'+(profile?'<p class="profile">'+escape(profile)+'</p>':'')+'<div class="order-meta"><strong>'+escape(price)+'</strong>'+(end?'<span>열람 기한 '+escape(end.label)+'</span>':'')+'</div><div class="order-actions">'+action+'</div><details><summary>주문 상세정보</summary><dl><dt>주문번호</dt><dd>'+escape(o.id)+'</dd><dt>결제방식</dt><dd>'+escape(methodLabel(o.payment_method))+'</dd></dl></details></article>';
  }
  function counts(orders,now=Date.now()){
    const c={all:orders.length,ready:0,pending:0,expired:0,canceled:0,review:0};
    const byCategory={all:orders.length,...Object.fromEntries(categories.map(x=>[x.id,0]))};
    orders.forEach(o=>{c[stateFor(o,now).id]++;byCategory[categoryFor(o)]++});
    return {status:c,category:byCategory};
  }
  const statuses=[{id:'all',label:'전체 상태'},{id:'ready',label:'열람 가능'},{id:'pending',label:'승인 대기'},{id:'expired',label:'기간 만료'},{id:'canceled',label:'취소'},{id:'review',label:'확인 필요'}];
  function validStatus(v){return statuses.some(s=>s.id===v)?v:'all'}
  function groups(orders,category='all',status='all',authToken='',now=Date.now()){
    const rank={ready:0,pending:1,review:2,expired:3,canceled:4};
    return categories.filter(c=>category==='all'||category===c.id).map(c=>{
      const list=orders.filter(o=>categoryFor(o)===c.id&&(status==='all'||stateFor(o,now).id===status)).sort((a,b)=>rank[stateFor(a,now).id]-rank[stateFor(b,now).id]||(Date.parse(b.ordered_at)||0)-(Date.parse(a.ordered_at)||0));
      return list.length?'<section class="report-group"><h2>'+escape(c.title)+' <span>'+list.length+'건</span></h2><div class="order-grid">'+list.map(o=>card(o,authToken,now)).join('')+'</div></section>':'';
    }).join('');
  }
  return {categories,statuses,validCategory,validStatus,categoryFor,stateFor,accessUrl,accessLabel,card,counts,groups,escape};
});
