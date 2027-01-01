"use strict";
const ai=require("./compatibility_ai");
function registerCompatibilityAiRoutes(app,{getContext,requireLogin,client,dataDir,enabled=false,active,hints=()=>""}){
 const store=ai.createStore(dataDir),jobs=new Map();
 function context(req,res){
  res.set("Cache-Control","no-store");
  const user=requireLogin(req,res);if(!user)return null;
  const params=req.method==="POST"?req.body:req.query;
  const order_id=params?.order_id,product_id=params?.product_id;
  if(typeof order_id!=="string"||!order_id||!ai.LEVELS[product_id]){res.status(400).json({error:"궁합 상품과 구매 주문을 확인해 주세요."});return null;}
  // Exact purchase ownership is verified on every poll and generation request.
  try{
   const ctx=getContext(user,product_id,order_id);
   if(!ctx){res.status(403).json({error:"이 궁합 리포트의 구매권한을 확인할 수 없습니다."});return null;}
   return {...ctx,user,order_id,product_id,key:user.id+":"+order_id};
  }catch(e){res.status(500).json({error:"궁합 계산 자료를 확인하지 못했습니다."});return null;}
 }
 function prepare(ctx){
  const evidence=ai.buildEvidence(ctx),plan=ai.buildPlan(ctx.product_id,evidence);
  const cp=store.load(ctx.user.id,ctx.order_id,ctx.product_id,ctx.profile,ctx.startYear);
  const valid=ai.verifiedParts(cp,plan,ctx.product_id,ctx.relationshipType);
  return {evidence,plan,cp,valid,completed:Object.keys(valid).length,total:plan.length};
 }
 function report(ctx,p){return ai.buildResult({base:ctx.base,plan:p.plan,parts:p.valid});}
 function isActive(ctx){return active(ctx.user.id,ctx.product_id,ctx.order_id);}
 app.get("/api/compatibility/ai",(req,res)=>{
  const ctx=context(req,res);if(!ctx)return;
  if(!enabled)return res.json({supported:false,state:"legacy"});
  try{
   const running=jobs.get(ctx.key),p=prepare(ctx);
   if(running?.state==="running")return res.json({supported:true,state:"running",completed:p.completed,total:p.total});
   if(p.completed===p.total)return res.json({supported:true,state:"done",completed:p.total,total:p.total,report:report(ctx,p)});
   if(!client)return res.json({supported:true,state:"unavailable",completed:p.completed,total:p.total,error:"AI 분석 연결 준비 중입니다. 기존 리포트는 열람할 수 있어요."});
   return res.json({supported:true,state:running?.state==="failed"?"failed":p.completed?"paused":"idle",completed:p.completed,total:p.total,error:running?.state==="failed"?"일부 분석 검수 미완료. 추가 결제 없이 다시 시도해 주세요.":null});
  }catch(e){return res.status(500).json({error:"궁합 분석 상태를 확인하지 못했습니다."});}
 });
 app.post("/api/compatibility/ai",(req,res)=>{
  const ctx=context(req,res);if(!ctx)return;
  if(!enabled||!client)return res.status(409).json({error:"AI 통변 연결 준비 중입니다. 기존 구매 내역은 유지됩니다."});
  let p;try{p=prepare(ctx);}catch(e){return res.status(500).json({error:"확정 계산 자료를 준비하지 못했습니다."});}
  if(p.completed===p.total)return res.json({supported:true,state:"done",completed:p.total,total:p.total,report:report(ctx,p)});
  if(jobs.get(ctx.key)?.state==="running")return res.status(202).json({supported:true,state:"running",completed:p.completed,total:p.total});
  if([...jobs.values()].some(x=>x.state==="running"))return res.status(429).json({error:"다른 궁합 리포트 분석 중입니다. 잠시 후 다시 시도해 주세요."});
  if(p.plan.some(s=>!p.valid[s.id]&&(p.cp.attempts[s.id]||0)>=5))return res.status(409).json({error:"자동 분석 재시도 한도에 도달했습니다. 추가 결제하지 말고 관리자에게 문의해 주세요."});
  const job={state:"running"};jobs.set(ctx.key,job);
  // Authorization may change during generation: never send new work or retain new content
  // if purchase access was revoked. Report stays locked to the purchased profile.
  const assertActive=()=>{if(!isActive(ctx))throw Error("구매권한 종료");};
  const wrapped={chat:{completions:{create:async(...args)=>{assertActive();return client.chat.completions.create(...args);}}}};
  res.status(202).json({supported:true,state:"running",completed:p.completed,total:p.total});
  Promise.resolve().then(()=>ai.generate({client:wrapped,productId:ctx.product_id,evidence:p.evidence,plan:p.plan,checkpoint:p.cp,
   persist:cp=>{assertActive();store.save(ctx.user.id,ctx.order_id,cp);},hints:hints(ctx.relationshipType)}))
   .then(()=>{assertActive();job.state="done";})
   .catch(()=>{job.state="failed";})
   .finally(()=>{if(job.state==="running")job.state="failed";setTimeout(()=>{if(jobs.get(ctx.key)===job)jobs.delete(ctx.key);},3600000).unref();});
 });
 return {jobs};
}
module.exports={registerCompatibilityAiRoutes};
