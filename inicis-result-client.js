(()=>{
  const $=id=>document.getElementById(id),order=new URLSearchParams(location.search).get('order')||'';
  async function load(){
    $('retry').hidden=true;
    try{
      const token=localStorage.getItem('sajuwar_auth_token')||'';
      if(!token)throw Error('로그인 후 구매내역을 확인해주세요.');
      const res=await fetch('/api/inicis/status?order='+encodeURIComponent(order),{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      const data=await res.json();if(!res.ok)throw Error(data.error);
      if(data.stage==='test_done'){$('title').textContent='테스트 결제 완료';$('message').textContent='운영 리포트 이용권은 지급되지 않았습니다.';}
      else if(data.stage==='approved'&&data.accessUrl&&data.accessUrl.startsWith('/')&&!data.accessUrl.startsWith('//')){$('title').textContent='결제가 완료되었어요';$('message').textContent='구매한 리포트를 열 수 있습니다.';$('next').href=data.accessUrl;$('next').textContent='구매한 리포트 열기';}
      else if(['auth_failed','approval_failed','net_canceled','abandoned'].includes(data.stage)){$('title').textContent='결제가 완료되지 않았어요';$('message').textContent='구매내역에서 주문 상태를 확인하고 다시 진행해주세요.';}
      else if(data.stage==='refunded'){$('title').textContent='환불 완료';$('message').textContent='구매 권한이 종료되었습니다.';}
      else{$('title').textContent='결제 상태 확인이 필요해요';$('message').textContent='중복 결제를 하지 말고 구매내역 또는 고객센터에서 확인해주세요.';$('retry').hidden=false;}
    }catch(e){$('message').textContent=e.message||'구매내역에서 확인해주세요.';$('retry').hidden=false;}
  }
  $('retry').onclick=load;load();
})();