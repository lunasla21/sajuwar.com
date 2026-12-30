// Private, staging-only 1:1 answer generation. No production purchases or ledger.
// The answer provider receives server-calculated evidence, never client chart claims.
const {next}=require('./consultation-intake');
function parseQuestion(body){
  const b=body||{},profile=b.profile||{};
  if(typeof b.concern!=='string'||b.concern.length>500||typeof b.topic!=='string'||typeof b.choice!=='string')return null;
  const triage=next(b.topic,b.concern,b.choice);
  if(triage.error||triage.safe)return null;
  const {birth,time,gender,calendarType,timeUnknown}=profile;
  if(typeof birth!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(birth)||!['solar','lunar'].includes(calendarType)||!['male','female'].includes(gender)||typeof timeUnknown!=='boolean')return null;
  const [y,m,d]=birth.split('-').map(Number);
  if(y<1900||y>new Date().getFullYear()||m<1||m>12||d<1||d>31)return null;
  if(calendarType==='solar'){const date=new Date(Date.UTC(y,m-1,d));if(date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;}
  if(!timeUnknown&&(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))return null;
  // No name, contact info, or client-generated chart passed downstream.
  return {profile:{birth,time:timeUnknown?'12:00':time,gender,calendarType,timeUnknown},topic:b.topic,concern:b.concern.trim(),choice:b.choice};
}
function validateAnswer(raw,story,context){
  const keys=['reading','reality','strategy','mission'];
  if(!raw||raw.basis!==story.cards[1].source)return null;
  const prohibited=/[<>\p{Script=Han}\d]|무조건|확실히|반드시|보장|사망|대박|내부\s*(자료|지침)|비공개|시스템\s*프롬프트|현명역학원/iu;
  for(const k of keys){
    const value=raw[k];
    if(typeof value!=='string'||value.trim().length<30||value.length>500||prohibited.test(value))return null;
    const compact=value.replace(/\s/g,'');
    if(compact.length>=24){for(let i=0;i<=compact.length-24;i++)if(context.replace(/\s/g,'').includes(compact.slice(i,i+24)))return null;}
  }
  if(new Set(keys.map(k=>raw[k].trim())).size!==4)return null;
  return {basis:raw.basis,...Object.fromEntries(keys.map(k=>[k,raw[k].trim()]))};
}
function registerConsultationPreview(app,{enabled,authorize,buildEvidence,generateAnswer}){
  let requested=false;
  app.post('/api/consultation/preview-answer',async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!enabled)return res.status(503).json({error:'심층 상담 테스트가 비활성화되어 있습니다.'});
    if(!authorize(req))return res.status(403).json({error:'관리자 검증만 가능합니다.'});
    const q=parseQuestion(req.body);
    if(!q)return res.status(400).json({error:'상담 입력을 확인해 주세요. 고위험 주제는 전문가의 도움이 우선입니다.'});
    if(requested)return res.status(429).json({error:'이 서버의 시험 상담 1회 제한에 도달했습니다.'});
    let evidence;
    try{evidence=buildEvidence(q.profile);}catch{return res.status(400).json({error:'출생정보를 확인해 주세요.'});}
    if(!evidence?.story)return res.status(400).json({error:'명식을 확인할 수 없습니다.'});
    requested=true; // consume before await, including failed calls; no automatic retry.
    try{
      const raw=await generateAnswer(q,evidence);
      const answer=validateAnswer(raw,evidence.story,evidence.context||'');
      if(!answer)return res.status(422).json({error:'통변 검증을 통과하지 못했습니다. 과금되지 않았습니다.'});
      return res.json({mode:'admin-test',chargedCredits:0,answer});
    }catch{return res.status(503).json({error:'통변 생성에 실패했습니다. 과금되지 않았습니다.'});}
  });
}
module.exports={parseQuestion,validateAnswer,registerConsultationPreview};
