// Persistent PG preference, separate from credentials and order storage.
const fs=require('node:fs');
const path=require('node:path');
function registerPgSettings(app,{requireAdmin,baseDir,env=process.env}){
 const file=path.join(env.SAJUWAR_DATA_DIR||path.join(baseDir,'data'),'pg-settings.json');
 const get=()=>{try{const v=JSON.parse(fs.readFileSync(file,'utf8'));return {preferred:v.preferred==='inicis'?'inicis':'toss'};}catch{return {preferred:'toss'};}};
 const state=()=>({ ...get(), effective:'toss', inicisReady:false, inicisMode:env.SAJUWAR_INICIS_MODE==='live'?'live':'test', tossConfigured:Boolean(env.SAJUWAR_TOSS_CLIENT_KEY&&env.SAJUWAR_TOSS_SECRET_KEY) });
 app.get('/api/admin/pg-settings',(req,res)=>{res.set('Cache-Control','no-store');if(!requireAdmin(req,res))return;res.json(state());});
 app.post('/api/admin/pg-settings',(req,res)=>{res.set('Cache-Control','no-store');if(!requireAdmin(req,res))return;const preferred=req.body?.preferred;if(!['toss','inicis'].includes(preferred))return res.status(400).json({error:'Invalid provider'});try{fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify({preferred}),{mode:0o600});fs.renameSync(temp,file);res.json(state());}catch{return res.status(500).json({error:'설정을 저장하지 못했습니다.'});}});
}
module.exports={registerPgSettings};
