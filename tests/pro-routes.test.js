const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {registerPro}=require('../pro_routes');
test('PRO admin gate, chart and knowledge CRUD',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pro-test-'));
 const old=process.env.SAJUWAR_PRO_KNOWLEDGE_PATH;
 process.env.SAJUWAR_PRO_KNOWLEDGE_PATH=path.join(dir,'knowledge.json');
 const routes={};const app={get:(p,...h)=>routes['GET '+p]=h,post:(p,...h)=>routes['POST '+p]=h,delete:(p,...h)=>routes['DELETE '+p]=h};
 const deps={requireAdmin:(req,res)=>{if(req.get('x-sajuwar-admin-key')==='test')return true;res.status(403).json({error:'denied'});return false;},getSaju:()=>({hour:'戊申',day:'壬辰',month:'壬子',year:'壬戌',solarDate:'1982-12-01'}),normalizeDateTimeParts:()=>({year:'1982',month:'12',day:'01',hour:'15',minute:'00'}),makeDaewoon:()=>({list:[]}),makeSewoon:()=>({list:[]}),getTenGod:()=>'',hiddenStems:{},stemElement:{},branchElement:{},client:null};
 registerPro(app,deps);
 async function call(route,body={},key='test',params={}){let status=200,data;const req={body,params,get:()=>key};const res={set(){},status(v){status=v;return this},json(v){data=v;return this}};const [gate,handler]=routes[route];let allowed=false;gate(req,res,()=>allowed=true);if(allowed)await handler(req,res);return {status,data};}
 try{
 assert.equal((await call('GET /api/pro/knowledge',{},'')).status,403);
 const a=await call('POST /api/pro/chart',{birth:'1982-12-01',time:'15:00',calendarType:'solar',gender:'female'});
 assert.equal(a.data.pillars.day,'壬辰');assert.equal(a.data.details.length,4);
 const saved=await call('POST /api/pro/knowledge',{title:'test theory',body:'test body',tags:'壬'});
 assert.ok(saved.data.item.id);assert.equal((await call('GET /api/pro/knowledge')).data.items.length,1);
 assert.equal((await call('DELETE /api/pro/knowledge/:id',{},'test',{id:saved.data.item.id})).status,200);
 assert.equal((await call('GET /api/pro/knowledge')).data.items.length,0);
 assert.equal((await call('POST /api/pro/research')).status,503);
 }finally{if(old===undefined)delete process.env.SAJUWAR_PRO_KNOWLEDGE_PATH;else process.env.SAJUWAR_PRO_KNOWLEDGE_PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});
