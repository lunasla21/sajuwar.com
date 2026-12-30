const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'free-battle-story-'));
process.env.SAJUWAR_DATA_DIR=dir;process.env.OPENAI_API_KEY='';process.env.SAJUWAR_ADMIN_KEY='';
const {app}=require('../server');
const {appendConsultationScenes}=require('../free_battle_story');
let server,origin;
before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));origin='http://127.0.0.1:'+server.address().port;});
after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections();});fs.rmSync(dir,{recursive:true,force:true})});
async function run(birth,time='12:00',timeUnknown=false,route='/analyze',quickPreview=true){
 const response=await fetch(origin+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'가상 테스트',birth,time,timeUnknown,gender:'male',calendarType:'solar',quickPreview,paidReport:false})});
 assert.equal(response.status,200);return response.json();
}
const H={子:'癸',丑:'己癸辛',寅:'甲丙戊',卯:'乙',辰:'戊乙癸',巳:'丙戊庚',午:'丁己',未:'己丁乙',申:'庚壬戊',酉:'辛',戌:'戊辛丁',亥:'壬甲'};
const locs={년지:'year',월지:'month',일지:'day',시지:'hour'};
function verify(d){
 const story=d.preview.dossier;
 assert.equal(d.access_level,'preview');assert.equal(d.preview.generation,'grounded-story-v4');
 assert.deepEqual(story.cards.map(c=>c.stage),['terrain','item','timing']);
 assert.equal(story.cards.length,3);assert.ok(d.result.length>400&&d.result.length<1800);
 const match=story.cards[1].source.match(/(년지|월지|일지|시지) ([子丑寅卯辰巳午未申酉戌亥]) 속 ([甲乙丙丁戊己庚辛壬癸]) (.+)/);
 assert.ok(match,story.cards[1].source);
 assert.equal(d.pillars[locs[match[1]]][1],match[2]);
 assert.ok(H[match[2]].includes(match[3]));
 assert.ok(story.cards[2].source.includes(story.cards[1].source));
 assert.equal(new Set(d.result.match(/20\d\d년/g)).size,1);
 for(const k of ['daewoon','sewoon','dailyLuck','analysisEvidence','developer_debug'])assert.equal(d[k],undefined,k);
 assert.equal(d.upgrade.amount,1900);return story;
}
test('public example chart: three stages, verified hidden item, one year only',async()=>{
 const d=await run('1997-09-01','12:00',true), story=verify(d);
 assert.equal(d.pillars.day,'丙午');assert.equal(d.pillars.month,'戊申');
 assert.match(story.cards[0].body,/식상생재/);
 assert.match(story.cards[2].body,/대운 스위치는 확정하지/);
 assert.doesNotMatch(story.cards[1].source,/시지/);
 const diff=await run('1997-09-01','01:00',true,'/api/saju',false);
 assert.deepEqual(story,diff.preview.dossier);
});
test('same day stem different seasonal battlefield, actual source and varied narratives',async()=>{
 const a=await run('1990-01-15'),b=await run('1990-03-16');
 const x=verify(a),y=verify(b);assert.equal(a.pillars.day[0],b.pillars.day[0]);
 assert.notEqual(x.cards[0].source,y.cards[0].source);assert.notEqual(x.cards[0].body,y.cards[0].body);
 assert.notEqual(x.cards[1].source,y.cards[1].source);
 assert.match(x.cards[2].source,/대운/);
});
test('all dates and time variants retain one genuine hidden-stem source',async()=>{
 for(let m=1;m<=12;m++)for(const unknown of [false,true]){const d=await run('1990-'+String(m).padStart(2,'0')+'-15','03:30',unknown);const s=verify(d);if(unknown)assert.doesNotMatch(s.cards[1].source,/시지/);}
});
test('bounded illustrative AI scene cannot overwrite facts or invent date/characters',async()=>{
 const d=await run('1990-03-16'),b=verify(d);const scenes=['작은 결과물을 완성해 주변의 피드백을 받는 장면을 떠올려 보세요.','어떤 환경에서 나의 능력이 쓰였는지 구체적으로 비교해 보세요.','새로운 과제의 역할과 요구 조건부터 미리 적어 보는 것이 좋습니다.'];
 const out=appendConsultationScenes(b,{scenes});assert.ok(out);
 out.cards.forEach((c,i)=>{assert.equal(c.source,b.cards[i].source);assert.ok(c.body.startsWith(b.cards[i].body));});
 assert.equal(appendConsultationScenes(b,{scenes:['2028년 새로운 사업이 무조건 성공합니다.',...scenes.slice(1)]}),null);
 assert.equal(appendConsultationScenes(b,{scenes:['당신의 庚金이 무조건 성과를 만듭니다.',...scenes.slice(1)]}),null);
 assert.equal(appendConsultationScenes(b,{scenes:scenes.slice(1)}),null);
});
test('live entry HTML references only local approved artwork and code stays non-public',async()=>{
 const home=await fetch(origin+'/');assert.equal(home.status,200);const html=await home.text();assert.match(html,/story-mode/);
 for(const path of ['sw-worldview-hero.webp','sw-premium-map.webp','sw-worldview-money.webp','sw-worldview-timing.webp','sw-worldview-daily.webp'])assert.equal((await fetch(origin+'/assets/'+path)).status,200);
 assert.equal((await fetch(origin+'/free_battle_story.js')).status,404);
});
test('reference-style 2022 story connects month hidden 壬 to annual 壬 and 寅申 clash',()=>{
 const {buildFreeBattleStory}=require('../free_battle_story');
 const gods={丙:'비견',丁:'겁재',戊:'식신',己:'상관',庚:'편재',辛:'정재',壬:'편관',癸:'정관',甲:'편인',乙:'정인'};
 const hiddenStems=Object.fromEntries(Object.entries(H).map(([k,v])=>[k,[...v]]));
 const d=buildFreeBattleStory({pillars:{year:'丁丑',month:'戊申',day:'丙午',hour:'미상'},timeUnknown:true,annual:{year:2022,ganji:'壬寅'},hiddenStems,getTenGod:(_,t)=>gods[t]});
 assert.equal(d.cards[1].source,'월지 申 속 壬 편관');
 assert.match(d.cards[2].body,/2022년 세운 천간에서 壬\(편관\)/);
 assert.match(d.cards[2].body,/세운 寅 ↔ 월지 申의 충/);
 assert.doesNotMatch(d.cards[2].body,/월드컵|가수|데뷔|공연/);
});
