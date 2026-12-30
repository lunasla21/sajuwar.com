const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'free-ai-reasoning-'));
process.env.SAJUWAR_DATA_DIR=dir;process.env.OPENAI_API_KEY='test-not-a-real-api-key';
process.env.SAJUWAR_ADMIN_KEY='';process.env.SAJUWAR_MASTER_CUSTOM_GUIDANCE='TEST-ONLY-PRIVATE-GUIDANCE: 계절과 월령을 먼저 해석한 다음 원국 전체에서 쓰임을 찾는다.';
const realFetch=global.fetch;
let requests=[],invalid=false;
const paragraphs=[
  '만들어 낸 결과가 실제 외부 요구와 연결되는지가 중요한 조건입니다. 성과를 공개하기 전에 어떤 사람이 이 결과물을 필요로 하는지 확인하면 장점을 현실에 더 잘 적용할 수 있습니다.',
  '기존 방식의 빈틈을 발견한다면 이를 더 나은 결과로 전환할 수 있습니다. 막연하게 새로운 일을 벌이기보다 수정한 결과를 비교해 차이를 명확하게 확인해 보세요.',
  '지금 보여지는 조건에서 삶의 방향을 한번에 결정하기보다, 작게 시험한 결과를 바탕으로 다음 선택을 연결하는 것이 좋습니다. 외부 요구에 맞는 준비가 갖춰졌는지 확인해 보세요.'
];
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
   const body=JSON.parse(init.body);requests.push(body);
   const cards=JSON.parse(body.messages[1].content);
   const insights=cards.map((c,i)=>({basis:c.source,paragraph:paragraphs[i]}));
   if(invalid)insights[1].paragraph='2030년 무조건 돈을 벌게 됩니다. 새로운 사건이 확정됩니다. 숨은 아이템을 반드시 사용하세요.';
   return new Response(JSON.stringify({id:'test-mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({insights})}}],usage:{prompt_tokens:0,completion_tokens:0,total_tokens:0}}),{status:200,headers:{'content-type':'application/json'}});
 }
 if(url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('Unexpected external network destination in local mock: '+url.hostname);
};
const {app}=require('../server');
const {boundedFreeReasoningContext,applyFreeReasoningInsights}=require('../free_battle_story');
let server,origin;
before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));origin='http://127.0.0.1:'+server.address().port});
after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dir,{recursive:true,force:true})});
async function run(quickPreview){
 const r=await realFetch(origin+'/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'TEST-PERSONAL-NAME',birth:'1997-09-01',time:'12:00',gender:'male',calendarType:'solar',timeUnknown:true,paidReport:false,quickPreview})});
 assert.equal(r.status,200);return r.json();
}
test('real HTTP free path assembles selected original rules, preserves verified evidence and remains bounded',async()=>{
 const q=await run(true);assert.equal(requests.length,0);
 const d=await run(false);assert.equal(requests.length,1);
 assert.equal(d.preview.generation,'consultation');
 const b=requests[0],prompt=b.messages[0].content;
 assert.ok(prompt.includes('TEST-ONLY-PRIVATE-GUIDANCE'));assert.ok(prompt.includes('쭈쌤 방식 핵심 규칙'));assert.ok(prompt.includes('판단 우선순위'));assert.ok(prompt.includes('선택 사례의 상담 및 행동 전략'));
 assert.ok(prompt.length<12500);assert.equal(b.max_tokens,800);assert.doesNotMatch(JSON.stringify(b.messages),/TEST-PERSONAL-NAME/);
 assert.equal(d.preview.dossier.cards.length,3);
 for(let i=0;i<3;i++){assert.equal(q.preview.dossier.cards[i].source,d.preview.dossier.cards[i].source);assert.ok(d.preview.dossier.cards[i].body.startsWith(q.preview.dossier.cards[i].body));assert.ok(d.preview.dossier.cards[i].body.endsWith(paragraphs[i]));}
 assert.doesNotMatch(JSON.stringify(d),/TEST-ONLY-PRIVATE-GUIDANCE|쭈쌤 방식 핵심 규칙|판단 우선순위/);
 assert.equal(d.daewoon,undefined);assert.equal(d.sewoon,undefined);
});
test('invalid AI narrative is rejected atomically with same free snapshot',async()=>{
 const q=await run(true);invalid=true;const d=await run(false);
 assert.equal(requests.length,2);assert.equal(d.preview.generation,'grounded-story-v4');assert.deepEqual(q.preview.dossier,d.preview.dossier);invalid=false;
});
test('internal material is not copied or identified, sources cannot be swapped',async()=>{
 const q=await run(true),b=q.preview.dossier;
 const raw={insights:b.cards.map((c,i)=>({basis:c.source,paragraph:paragraphs[i]}))};
 assert.ok(applyFreeReasoningInsights(b,raw,'다른 자료'));
 assert.equal(applyFreeReasoningInsights(b,raw,paragraphs[0]),null);
 const swapped={insights:[raw.insights[1],raw.insights[0],raw.insights[2]]};assert.equal(applyFreeReasoningInsights(b,swapped),null);
 const role={insights:raw.insights.map((x,i)=>i===0?{...x,paragraph:'편관을 무리하게 활용하기보다는 어떤 역할을 선택할 수 있는지 신중하게 조건을 점검해야 합니다. 지금까지의 실력을 결과로 연결할 환경을 확인해 보세요.'}:x)};
 assert.equal(applyFreeReasoningInsights(b,role),null);
 const ctx=boundedFreeReasoningContext({jjussam_method:[{rule_id:'PRIVATE-ID',if:'조건',then:'판단',source:'PRIVATE-SOURCE'}],golden_dataset:[{content:'PRIVATE-RAW-CASE'}],review_dataset:[{text:'PRIVATE-REVIEW'}]});
 assert.match(ctx,/조건/);assert.doesNotMatch(ctx,/PRIVATE-ID|PRIVATE-SOURCE|PRIVATE-RAW-CASE|PRIVATE-REVIEW/);
});
