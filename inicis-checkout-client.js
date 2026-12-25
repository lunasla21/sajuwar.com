(()=> {
  let sdkPromise;
  const device=()=>/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'mobile':'pc';
  function loadSDK(src){
    if(!['https://stdpay.inicis.com/stdjs/INIStdPay.js','https://stgstdpay.inicis.com/stdjs/INIStdPay.js'].includes(src))throw Error('결제창 주소를 확인할 수 없습니다.');
    if(window.INIStdPay)return Promise.resolve();
    if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.charset='UTF-8';script.onload=resolve;script.onerror=()=>{sdkPromise=null;script.remove();reject(Error('이니시스 결제창을 불러오지 못했습니다.'));};document.head.append(script);});
    return sdkPromise;
  }
  async function open(payload,headers){
    const d=device(),res=await fetch('/api/inicis/start',{method:'POST',headers,body:JSON.stringify({...payload,device:d})});
    const data=await res.json();if(!res.ok)throw Error(data.error||'결제 준비 실패');
    if(data.device!==d||!data.fields||typeof data.fields!=='object')throw Error('결제 요청 정보가 올바르지 않습니다.');
    const previous=document.getElementById('SAJUWAR_INICIS_PAY');if(previous)previous.remove();
    const form=document.createElement('form');form.id='SAJUWAR_INICIS_PAY';form.method='POST';form.style.display='none';
    for(const [name,value] of Object.entries(data.fields)){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=String(value);form.append(input);}
    document.body.append(form);
    if(d==='mobile'){
      if(!['https://mobile.inicis.com/smart/payment/','https://stgmobile.inicis.com/smart/payment/'].includes(data.action))throw Error('결제창 주소를 확인할 수 없습니다.');
      form.action=data.action;form.acceptCharset='EUC-KR';form.submit();
    }else{await loadSDK(data.script);if(typeof window.INIStdPay?.pay!=='function')throw Error('결제창을 불러오지 못했습니다.');window.INIStdPay.pay(form.id);}
  }
  window.SajuInicis={open};
})();
