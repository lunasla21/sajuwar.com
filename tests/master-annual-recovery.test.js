const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const format=require('../master_annual_format');
const fields=[...format.yearlyFields,...format.weaponFields];
const paragraph='모의 검수용 문장입니다. 해당 항목의 실제 내용을 표시하는 자리이며 운영 결과와 무관합니다. '.repeat(10);
const json=()=>Object.fromEntries(fields.map(k=>[k,(k==='핵심 전략'?'준비: ':'')+paragraph]));
test('schema owns each label, keeps content verbatim and rejects omissions or invalid type',()=>{
 const value=json(), rendered=format.renderAnnualJSON(JSON.stringify(value));
 assert.equal(format.schema.json_schema.strict,true);
 for(const k of fields)assert.ok(rendered.includes('['+k+']\n'+value[k].trim()));
 const missing={...value};delete missing['핵심 전략'];assert.equal(format.renderAnnualJSON(JSON.stringify(missing)),null);
 assert.equal(format.renderAnnualJSON(JSON.stringify({...value,'핵심 전략':' '})),null);
 assert.equal(format.renderAnnualJSON(JSON.stringify({...value,'핵심 전략':'확정: '+paragraph})),null);
 assert.equal(format.normalizeAnnualText('## 핵심 전략\n준비: 행동\n**대운과 세운:** 실제 근거'),'[핵심 전략]\n준비: 행동\n[대운과 세운]\n실제 근거');
 assert.equal(format.normalizeAnnualText('실제 핵심 전략은 준비이다.'),'실제 핵심 전략은 준비이다.');
 assert.equal(format.annualSectionsIssue(rendered),'');
 assert.match(format.annualSectionsIssue(rendered.replace(value['핵심 전략'].trim(),'')),/본문 누락/);
});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'master-retry-'));
process.env.SAJUWAR_DATA_DIR=dir;process.env.OPENAI_API_KEY='test-not-a-real-key';process.env.SAJUWAR_ORDER_WEBHOOK_URL='';
const realFetch=global.fetch,calls=[];let fail18=true;
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
   const req=JSON.parse(init.body), prompt=req.messages.at(-1).content;
   const title=prompt.split('[이번 항목]\n').at(-1).split('\n')[0];
   const n=Number(title.match(/^\d+/)?.[0]||10);
   calls.push({n,schema:!!req.response_format});
   let response;
   if(n>=13&&n<=23){
     const value=json();
     if(n===18&&fail18)delete value['핵심 전략'];
     if(req.response_format)response=JSON.stringify(value);
     else response=Object.entries(value).map(([k,v])=>'['+k+']\n'+v).join('\n');
   }else{
     const min=+prompt.match(/본문 공백 제외 최소 (\d+)자/)[1];
     response=paragraph.repeat(Math.ceil(min/paragraph.replace(/\s/g,'').length)+1);
     if(n===30)response+='\n'+Array.from({length:101},(_,i)=>2000+i).join('년 ')+'년';
   }
   return new Response(JSON.stringify({id:'mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:response}}]}),{status:200,headers:{'content-type':'application/json'}});
 }
 if(url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('Unexpected external call: '+url.hostname);
};
const {app}=require('../server'),{createOrderStore}=require('../order_store'),{createUserStore}=require('../user_store');
test('actual paid master-job endpoint resumes after chapter 18 failure, preserves other chapters, returns 31 chapters without purchase or AI charges',async t=>{
 const api=app.listen(0,'127.0.0.1');await new Promise(r=>api.once('listening',r));const origin='http://127.0.0.1:'+api.address().port;
 t.after(async()=>{await new Promise(r=>{api.close(r);api.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dir,{recursive:true,force:true})});
 const orders=createOrderStore(dir),users=createUserStore(dir), user=users.signup({name:'Master QA',email:'master@example.test',phone:'01012345678',password:'test-password'});
 const profile={name:'Master QA',birth:'1990-01-01',time:'12:00',gender:'female',calendarType:'solar',timeUnknown:false,birthCountry:'KR',birthRegion:'서울'};
 const order=orders.createBankTransferOrder({user_id:user.user.id,name:user.user.name,email:user.user.email,phone:user.user.phone,product_id:'master_intelligence_report',report_profile:profile,amount:9900});
 orders.activatePurchase(order);
 const headers={'content-type':'application/json',authorization:'Bearer '+user.token};
 async function start(){const r=await realFetch(origin+'/api/master-job',{method:'POST',headers,body:JSON.stringify({...profile,order_id:order.id})});assert.equal(r.status,202);}
 async function wait(){for(let i=0;i<100;i++){const r=await realFetch(origin+'/api/master-job?order_id='+order.id,{headers});assert.equal(r.status,200);const d=await r.json();if(d.state!=='running')return d;await new Promise(r=>setTimeout(r,20));}throw Error('timeout');}
 await start();const failed=await wait();assert.equal(failed.state,'failed');assert.equal(failed.completed,19);assert.equal(calls.filter(c=>c.n===18).length,4);
 const partial=JSON.parse(fs.readFileSync(path.join(dir,'master-checkpoints',fs.readdirSync(path.join(dir,'master-checkpoints'))[0]),'utf8'));assert.equal(Object.keys(partial.parts).filter(k=>k.startsWith('chapter-')).length,19);
 const firstCount=calls.length;fail18=false;await start();const done=await wait();assert.equal(done.state,'done');assert.equal(done.completed,31);
 assert.equal(calls.length-firstCount,12);assert.equal(calls[firstCount].n,18);assert.ok(calls[firstCount].schema);
 const r=await realFetch(origin+'/api/my/report?product_id=master_intelligence_report&order_id='+order.id,{headers});assert.equal(r.status,200);const data=await r.json();
 assert.equal(data.response.masterAnnualFacts.length,10);assert.equal((data.response.result.match(/^\d+\. /gm)||[]).length,31);
 assert.ok(data.response.result.includes(partial.parts['chapter-17']));assert.match(data.response.result,/18\. .*\n\[핵심 전략\]\n준비:/);
});
