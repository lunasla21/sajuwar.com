// Persistent PG preference; credentials are never returned.
const fs=require('node:fs');
const path=require('node:path');
const {configuration}=require('./inicis_crypto');
function pgState(baseDir,env=process.env){
  const file=path.join(env.SAJUWAR_DATA_DIR||path.join(baseDir,'data'),'pg-settings.json');
  let preferred='toss';try{if(JSON.parse(fs.readFileSync(file,'utf8')).preferred==='inicis')preferred='inicis';}catch{}
  const c=configuration(env);
  return {preferred,effective:preferred==='inicis'&&c.enabled?'inicis':'toss',inicisReady:c.enabled,inicisConfigured:c.configured,inicisRefundReady:c.refundConfigured,inicisMode:c.mode,tossConfigured:Boolean(env.SAJUWAR_TOSS_CLIENT_KEY&&env.SAJUWAR_TOSS_SECRET_KEY)};
}
function registerPgSettings(app,{requireAdmin,baseDir,env=process.env}){
 const file=path.join(env.SAJUWAR_DATA_DIR||path.join(baseDir,'data'),'pg-settings.json');
 const state=()=>pgState(baseDir,env);
 app.get('/api/admin/pg-settings',(req,res)=>{res.set('Cache-Control','no-store');if(!requireAdmin(req,res))return;res.json(state());});
 app.post('/api/admin/pg-settings',(req,res)=>{res.set('Cache-Control','no-store');if(!requireAdmin(req,res))return;const preferred=req.body?.preferred;if(!['toss','inicis'].includes(preferred))return res.status(400).json({error:'Invalid provider'});try{fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify({preferred}),{mode:0o600});fs.renameSync(temp,file);res.json(state());}catch{return res.status(500).json({error:'설정을 저장하지 못했습니다.'});}});
 app.get('/api/inicis/config',(req,res)=>{res.set('Cache-Control','no-store');const c=state();res.json({enabled:c.effective==='inicis',testMode:c.inicisMode==='test'});});
}
module.exports={registerPgSettings,pgState};
