"use strict";
// No model-calculated chart facts or identity data. All evidence is computed from the
// purchased profiles before generation. Keep the existing rule-based report intact.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const rules=require("./compatibility_rules");
const {direction,proseIssue}=require("./annual_fact_lock");
const REVISION="compatibility-fact-sol-v1";
const MODEL="gpt-6.2-sol";
const POS={year:"연주",month:"월주",day:"일주",hour:"시주"};
const KEYS=Object.keys(POS);
const TYPES={
 "연애 궁합":{focus:"연애",context:"서로 끌리고 관심을 표현하는 방식, 독립성과 만남의 속도, 관계 형성. 상대의 실제 감정과 선택을 단정하지 않는다.",topics:["첫 만남과 끌림","애정 표현과 만남의 속도","서로 원하는 관계의 조건","연애의 다음 선택","서로의 독립성과 친밀감"]},
 "결혼 궁합":{focus:"결혼",context:"상호 존중, 일상·주거·공동재정·가족 돌봄, 배우자성은 전통 관법으로만 해석하고 실제 결혼 여부를 단정하지 않는다.",topics:["부부 생활과 끌림","함께 사는 시간과 공간","배우자성·생활의 균형","가정과 공동 계획","부부 사이의 대화와 경계"]},
 "재회 궁합":{focus:"재회",context:"과거 관계를 복원할지 결정하는 데 필요한 변화와 동의, 연락 경계, 반복되는 갈등 및 독립적인 생활. 재회 가능성을 확정하거나 일방적인 연락을 권하지 않는다.",topics:["다시 만나기 전 점검할 것","같은 갈등을 반복하지 않는 조건","과거와 달라져야 할 관계","재회 또는 정리 선택지","거리와 연락의 경계"]},
 "사업 궁합":{focus:"사업",context:"공동 사업의 전문성, 추진과 검토, 권한·업무·성과·비용 분담, 계약에서 점검할 기준. 부부, 친밀감, 배우자성, 연애 해석 금지. 투자나 법률 결과를 보장하지 않는다.",topics:["파트너십과 협업의 출발","의사결정과 업무 속도","역할·권한·책임의 배분","공동 사업의 운영과 검증","협상과 분쟁 예방"]},
 "가족 궁합":{focus:"가족",context:"가족 내 도움과 기대, 생활 리듬, 서로의 자율성, 돌봄·부담과 의사소통. 가족 구성원의 구체적 관계를 입력하지 않았으므로 부모·자녀·형제 관계로 추정하지 않는다. 연애·성적 해석 금지.",topics:["가족 안에서 맡기 쉬운 역할","가족의 생활 리듬과 기대","돌봄과 독립성의 조율","서로를 지원하는 가족 계획","가족 사이의 경계와 대화"]},
 "인간관계 궁합":{focus:"인간관계",context:"친구·동료 등 관계가 특정되지 않은 두 사람의 교류, 신뢰, 기대, 갈등 조율. 직장·가족·연애 관계를 임의로 특정하지 않는다.",topics:["관계의 첫인상과 연결","교류의 속도와 기대","협력과 독립성의 균형","신뢰와 관계 유지 계획","의견 차이와 경계"]}
};
const ROMANTIC=new Set(["연애 궁합","결혼 궁합","재회 궁합"]);
const LEVELS={
 compatibility_connection:{chapters:5,years:0,mins:[120,65,80,45],target:"해석 200~250자, 조건 100~140자, 실천 140~190자, 주의 80~110자",maxTokens:2500,batch:2},
 compatibility_master:{chapters:12,years:5,mins:[175,90,110,65],target:"해석 280~370자, 조건 150~210자, 실천 210~280자, 주의 110~150자",maxTokens:3500,batch:2},
 compatibility_union:{chapters:18,years:10,mins:[220,120,150,85],target:"해석 400~500자, 조건 200~260자, 실천 260~340자, 주의 130~180자",maxTokens:4300,batch:2}
};
const FIELDS=["reading","condition","action","caution"];
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
const len=s=>String(s||"").replace(/\s/g,"").length;
const uniq=arr=>[...new Set(arr)];
function textSignatures(value){
 const normalized=String(value).replace(/\s/g,"");
 return [normalized,...String(value).split(/[.!?。！？]/u).map(s=>s.replace(/\s/g,"")).filter(s=>s.length>=45)];
}
const pairLinks=(a,b)=>{const links=rules.branchLinks(a,b);return links.length?links.join("·"):"직접 육합·충·형·파·해 없음";};
const S="甲乙丙丁戊己庚辛壬癸",B="子丑寅卯辰巳午未申酉戌亥";
const H={子:"癸",丑:"己癸辛",寅:"甲丙戊",卯:"乙",辰:"戊乙癸",巳:"丙戊庚",午:"丁己",未:"己丁乙",申:"庚壬戊",酉:"辛",戌:"戊辛丁",亥:"壬甲"};
function buildEvidence({people,relationshipType,years=[],cycles=[],getTenGod,stemElement}){
 if(!TYPES[relationshipType]||people.length!==2)throw Error("관계 유형 또는 두 사람 명식 오류");
 const clean=people.map((p,i)=>({name:i?"두 번째 사람":"첫 번째 사람",gender:p.gender,pillars:Object.fromEntries(KEYS.map(k=>{const g=p.pillars[k];if(typeof g!=="string"||g.length!==2||!S.includes(g[0])||!B.includes(g[1]))throw Error("명식 누락");return[k,g];}))}));
 const derived=rules.build(clean,getTenGod,{relationshipType});
 const facts={},add=(id,label)=>{if(facts[id])throw Error("근거 중복");facts[id]=label;return id;};
 for(const [i,p] of derived.people.entries()){
  const k=i?"B":"A",label=p.name,day=p.pillars.day[0],getGod=s=>getTenGod(day,s);
  add(k+"-natal",label+"의 원국 "+KEYS.map(pos=>POS[pos]+" "+p.pillars[pos]).join(" · ")+". 일간 "+day+"("+stemElement[day]+"), 출생 월지 "+p.pillars.month[1]+"("+p.season+").");
  const elements={목:0,화:0,토:0,금:0,수:0};
  for(const row of p.rows){elements[stemElement[row.stem]]++;elements["수토목목토화화토금금토수"[B.indexOf(row.branch)]]++;}
  const root=p.rows.filter(row=>row.hidden.some(h=>h.stem===day)).map(row=>POS[row.position]+" "+row.branch);
  add(k+"-balance",label+"의 표면 오행 수 "+Object.entries(elements).map(([e,n])=>e+" "+n).join(" · ")+"; 일간과 같은 글자 지장간 위치 "+(root.join("·")||"없음")+". 월령·투간·생극 및 조후를 함께 검토하며 강약이나 용신을 단정하지 않음.");
  const itemRows=p.rows.map(row=>POS[row.position]+" "+row.branch+" 속 "+row.hidden.map(h=>h.stem+"("+h.god+", 표면 "+(p.rows.some(s=>s.stem===h.stem)?"동일 글자 있음":"동일 글자 없음")+")").join("·"));
  add(k+"-items",label+"의 지장간 아이템: "+itemRows.join(" / ")+". 존재와 실제 발휘는 구분.");
  add(k+"-visible",label+"의 표면 천간 십성: "+p.rows.filter(row=>row.position!=="day").map(row=>POS[row.position]+" "+row.stem+"("+row.stemGod+")").join("·")+".");
  for(const [domain,gods] of Object.entries({wealth:["편재","정재"],work:["편관","정관"],expression:["식신","상관"],support:["편인","정인"],peers:["비견","겁재"]})){
   const v=p.rows.filter(r=>gods.includes(r.stemGod)).map(r=>POS[r.position]+" "+r.stem+"("+r.stemGod+")");
   const h=p.rows.flatMap(r=>r.hidden.filter(x=>gods.includes(x.god)).map(x=>POS[r.position]+" 지장간 "+x.stem+"("+x.god+")"));
   add(k+"-"+domain,label+"의 "+gods.join("·")+" 표면 "+(v.join("·")||"없음")+" / 지장간 "+(h.join("·")||"없음")+". 표지 유무는 현실을 보장하지 않음.");
  }
  const inner=[];
  for(let a=0;a<KEYS.length;a++)for(let b=a+1;b<KEYS.length;b++){
   const x=p.pillars[KEYS[a]],y=p.pillars[KEYS[b]],rel=rules.branchLinks(x[1],y[1]);
   if(rel.length||rules.stemJoin(x[0],y[0]))inner.push(POS[KEYS[a]]+" "+x+" ↔ "+POS[KEYS[b]]+" "+y+": "+[...rel,...(rules.stemJoin(x[0],y[0])?["천간합(합화 별도)"]:[])].join("·"));
  }
  add(k+"-inside",label+"의 원국 내 직접 관계: "+(inner.join(" / ")||"지정 직접 관계 없음")+". 일지·시지 생활 접점: "+pairLinks(p.pillars.day[1],p.pillars.hour[1])+".");
  if(ROMANTIC.has(relationshipType)){
   const formatSp=(x)=>POS[x.position]+" "+x.stem+"("+x.god+")";
   add(k+"-spouse",label+"의 전통 배우자성 "+(p.gender==="unspecified"?"성별 미선택으로 생략":("표면 "+(p.visible.map(formatSp).join("·")||"없음")+", 지장간 "+(p.hidden.map(formatSp).join("·")||"없음")))+". 배우자의 현실 행동 또는 관계의 성패를 단정하지 않음.");
  }
 }
 const [a,b]=clean,da=a.pillars.day[0],db=b.pillars.day[0];
 add("pair-stems",direction(da,db,"첫 번째 사람 일간","두 번째 사람 일간")+"; 첫 번째 사람이 보는 상대 일간 "+getTenGod(da,db)+", 두 번째 사람이 보는 상대 일간 "+getTenGod(db,da)+"; 일간 천간합 "+(rules.stemJoin(da,db)?"있음(합화 별도)":"없음")+".");
 add("pair-day","두 일지 첫 번째 "+a.pillars.day[1]+" · 두 번째 "+b.pillars.day[1]+": "+pairLinks(a.pillars.day[1],b.pillars.day[1])+". 동일 지지일 때 반복과 자형 여부 구분; 직접 관계만으로 궁합 성패 확정 불가.");
 const cross=[];
 for(const p of KEYS)for(const q of KEYS){
  const ag=a.pillars[p],bg=b.pillars[q],rel=rules.branchLinks(ag[1],bg[1]),joined=rules.stemJoin(ag[0],bg[0]);
  const lbl="첫 번째 "+POS[p]+" "+ag+" ↔ 두 번째 "+POS[q]+" "+bg+": "+[...rel,...(joined?["천간합(합화 별도)"]:[]),...(ag[1]===bg[1]?["지지 반복"]:[])].join("·");
  if(rel.length||joined||ag[1]===bg[1])cross.push(lbl);
 }
 add("pair-cross","두 명식 16개 위치 교차 중 확인된 관계: "+(cross.join(" / ")||"지정 직접 관계 없음")+". 서로 다른 명식의 글자를 하나의 원국으로 합치거나 합화를 확정하지 않음.");
 add("pair-life","일지↔시지 교차: 첫 번째 일지 "+a.pillars.day[1]+" ↔ 두 번째 시지 "+b.pillars.hour[1]+": "+pairLinks(a.pillars.day[1],b.pillars.hour[1])+"; 두 번째 일지 "+b.pillars.day[1]+" ↔ 첫 번째 시지 "+a.pillars.hour[1]+": "+pairLinks(b.pillars.day[1],a.pillars.hour[1])+"; 두 시지: "+pairLinks(a.pillars.hour[1],b.pillars.hour[1])+".");
 add("pair-items","상대의 일간과 같은 글자 지장간: 첫 번째 사람 "+(derived.people[0].rows.filter(r=>r.hidden.some(h=>h.stem===db)).map(r=>POS[r.position]+" "+r.branch+" 속 "+db+"("+getTenGod(da,db)+")").join("·")||"없음")+", 두 번째 사람 "+(derived.people[1].rows.filter(r=>r.hidden.some(h=>h.stem===da)).map(r=>POS[r.position]+" "+r.branch+" 속 "+da+"("+getTenGod(db,da)+")").join("·")||"없음")+". 같은 글자만으로 상대가 자신의 무기를 자동 발동한다고 보지 않음.");
 for(const y of years){
  const expected=S[(y.year-4)%10]+B[(y.year-4)%12];if(y.ganji!==expected)throw Error("세운 불일치");
  const yr="Y"+y.year,st=y.ganji[0],br=y.ganji[1];
  for(const [i,p] of derived.people.entries()){
   const k=i?"B":"A",d=p.pillars.day[0],op=derived.people[1-i];
   const candidates=(cycles[i]||[]).flatMap(({label,list})=>{
    const current=list.filter(c=>c.startYear<=y.year&&c.endYear>=y.year);
    const selected=current.flatMap(c=>c.startYear===y.year?[...list.filter(prev=>prev.endYear===y.year-1),c]:[c]);
    return [...new Map(selected.map(c=>[c.ganji+c.startYear,c])).values()].map(c=>({label,c}));
   });
   const cyDesc=candidates.map(({label,c})=>label+c.ganji+"("+c.startYear+"~"+c.endYear+"년, "+getTenGod(d,c.ganji[0])+")"+(c.startYear===y.year||c.endYear===y.year-1?" 교운 연도 후보":"")+" · 세운 지지 "+pairLinks(c.ganji[1],br)+" · 상대 일지 "+pairLinks(c.ganji[1],op.pillars.day[1]));
   const matches=p.rows.flatMap(row=>row.hidden.filter(h=>[st,...H[br]].includes(h.stem)).map(h=>POS[row.position]+" "+row.branch+" 속 "+h.stem+"("+h.god+")"));
   const cycleMatches=candidates.flatMap(({label,c})=>p.rows.flatMap(row=>row.hidden.filter(h=>[c.ganji[0],...H[c.ganji[1]]].includes(h.stem)).map(h=>label+c.ganji+" 후보와 "+POS[row.position]+" "+row.branch+" 속 "+h.stem+"("+h.god+") 동일")));
   const rels=p.rows.map(row=>POS[row.position]+" "+row.branch+": "+pairLinks(row.branch,br));
   add(yr+"-"+k,p.name+" "+y.year+"년 "+y.ganji+"(입춘 기준) 세운 천간 "+st+"("+getTenGod(d,st)+"), 원국 지지별 작용 "+rels.join(" / ")+"; 세운 동일 아이템 "+(matches.join("·")||"없음")+"; 대운 후보 "+(cyDesc.join(" / ")||"확인 불가")+"; 대운 동일 아이템 "+(uniq(cycleMatches).join("·")||"확인 불가 또는 없음")+". 교운일 미확정, 동일 글자의 실제 발동은 별도 판단.");
  }
 }
 return {facts,people:clean,relationshipType,years:years.map(({year,ganji})=>({year,ganji}))};
}
function buildPlan(productId,e){
 const tier=LEVELS[productId],t=TYPES[e.relationshipType];if(!tier||!t||e.years.length!==tier.years)throw Error("상품 분석 범위 불일치");
 const romantic=ROMANTIC.has(e.relationshipType),sp=romantic?["A-spouse","B-spouse"]:["A-peers","B-peers"];
 const desc=[
  [t.topics[0],"두 사람의 전체 구조를 비교해 관계가 잘 작동하는 이유와 조정이 필요한 이유를 구체적으로 설명",["A-natal","B-natal","pair-stems","pair-day"]],
  ["두 원국의 기질과 환경","출생 계절·표면 세력·뿌리 차이를 함께 보고 각 사람의 생활 적응 방식 대비, 강약 단정 금지",["A-balance","B-balance","A-natal","B-natal"]],
  [t.topics[1],"양방향으로 서로에게 주는 영향과 실제 소통 상황 및 조정법",["pair-stems","pair-life","A-expression","B-expression"]],
  ["두 사람의 숨은 아이템","각 사람에게 실제로 있는 잠재적 자원과 상대와 만날 때 나타날 수 있는 역할, 발동 조건",["A-items","B-items","pair-items"]],
  [t.topics[2],"상대에게 기대하는 것과 자신이 맡기 쉬운 역할, 관계별 구체적 행동 계획",["pair-day","pair-cross",...sp]],
  ["원국의 조후와 생활환경","계절 조건, 뿌리와 표면 분포 차이를 실제 환경의 변화와 연결; 필요 기운을 확정하지 말고 조건부 비교",["A-balance","B-balance","A-inside","B-inside"]],
  [t.topics[3],"해당 관계에 맞춘 장기 계획, 무엇을 공동으로 정하고 어떤 선택은 독립적으로 남겨두는지",["pair-life","A-work","B-work","pair-stems"]],
  ["공동 자원과 현실적인 재정","각자의 자원 활용 방식·비용과 부담 분담, 관계별 공동 재정 또는 개별 지출 경계",["A-wealth","B-wealth","pair-items"]],
  [t.topics[4],"구체적인 갈등 대화·회복 조건과 동의, 상대를 통제하지 않는 대안",["pair-cross","pair-day","A-support","B-support"]],
  [romantic?"애정과 관계의 기대":"협력의 책임과 지원","연애·결혼·재회 또는 비연애 관계의 정확한 맥락에 맞춰 기대를 비교",["A-visible","B-visible",...sp]],
  ["공동 과제와 역할별 실행 전략","관계가 작동하는 조건을 실질적인 분담 및 검증 항목으로 제시",["A-expression","B-expression","A-work","B-work"]],
  ["관계 전선 종합 작전","두 사람의 잠재력과 차이를 함께 쓰는 우선순위, 현실 선택 기준 정리",["pair-stems","pair-cross","pair-items","A-inside","B-inside"]],
  ["첫 번째 사람의 숨은 자원과 변화","원국 안의 구체적인 아이템과 관계에 적용할 수 있는 상황, 합의와 행동이 필요한 조건",["A-items","A-visible","A-balance","pair-items"]],
  ["두 번째 사람의 숨은 자원과 변화","첫 번째 사람의 글을 바꾸어 반복하지 말고 두 번째 사람 구조와 별도 선택을 구체적으로 비교",["B-items","B-visible","B-balance","pair-items"]],
  ["대운 스위치와 관계의 변화","두 사람 첫 해 및 중간 전환 연도 계산된 대운 후보와 실제 교운 가능성을 분리",["pair-life", "Y"+e.years[0]?.year+"-A","Y"+e.years[0]?.year+"-B","Y"+e.years[5]?.year+"-A","Y"+e.years[5]?.year+"-B"]],
  ["위기 조율과 동맹 회복","서로 다른 생활 환경이 부딪힐 때 위험을 낮추는 대화, 휴식과 권리 존중",["A-inside","B-inside","pair-cross","pair-day"]],
  ["서로 다른 성장 속도의 장기 전략","첫해와 마지막 해 근거를 비교해 공동 계획의 이정표와 검토 시점을 정한다",["Y"+e.years[0]?.year+"-A","Y"+e.years[0]?.year+"-B","Y"+e.years.at(-1)?.year+"-A","Y"+e.years.at(-1)?.year+"-B"]],
  ["운명 공동체 최종 전략","두 사람의 자원, 기대와 갈등, 장기 실천 우선순위와 재점검 기준을 하나로 연결",["pair-stems","pair-items","A-support","B-support","pair-life"]]
 ].slice(0,tier.chapters);
 const sections=desc.map(([title,focus,ids],i)=>({id:"C"+String(i+1).padStart(2,"0"),title,focus,anchors:ids.map(id=>({id,label:e.facts[id]}))}));
 const yearly=e.years.map(y=>({id:"Y"+y.year,title:y.year+"년 "+y.ganji+" 관계 전략",focus:"이 해에 첫 번째 사람과 두 번째 사람이 서로 다른 환경을 겪는 양상을 각각 비교하고, 타고난 아이템과 실제 현재 대운 후보의 조건, 함께 움직일 시점과 피해야 할 단정, 구체적인 공동 행동을 설명. 해당 연도 이외의 사건이나 근거를 만들지 말 것.",year:y.year,ganji:y.ganji,anchors:["Y"+y.year+"-A","Y"+y.year+"-B","pair-day"].map(id=>({id,label:e.facts[id]}))}));
 const plan=[...sections,...yearly];if(plan.some(s=>s.anchors.some(a=>typeof a.label!=="string")))throw Error("계산 근거 누락");
 return plan;
}
function responseFormat(specs){
 const fields={type:"object",additionalProperties:false,required:FIELDS,properties:Object.fromEntries(FIELDS.map(k=>[k,{type:"string",description:{reading:"첫 번째/두 번째 사람의 구체적인 현실 해석과 상호 작용",condition:"성립 조건, 서로 다를 수 있는 상황과 선택",action:"두 사람이 실제로 할 수 있는 실행 순서와 확인 기준",caution:"해석 한계와 갈등 예방 대안"}[k]}]))};
 return {type:"json_schema",json_schema:{name:"compatibility_locked_sections",strict:true,schema:{type:"object",additionalProperties:false,required:["sections"],properties:{sections:{type:"object",additionalProperties:false,required:specs.map(x=>x.id),properties:Object.fromEntries(specs.map(x=>[x.id,fields]))}}}}};
}
function minFields(spec,tier){return spec.year?[150,80,95,55]:tier.mins;}
function validatePart(raw,spec,tier,relationshipType){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length!==FIELDS.length)return "필수 해석 필드 누락";
 const minima=minFields(spec,tier),seen=new Set();
 for(let i=0;i<FIELDS.length;i++){
  const val=raw[FIELDS[i]];
  if(typeof val!=="string"||len(val)<minima[i]||val.length>2100)return FIELDS[i]+" 분량 미달/초과";
  if(proseIssue(val,{min:minima[i],max:2100}))return FIELDS[i]+" 계산 표현 또는 금지 문구";
  if(/(?:확실히|반드시|무조건|틀림없이)\s*(?:재회|헤어|이별|결혼|성공|돈을\s*벌)|(?:상대방|상대|배우자)(?:가|는)\s*(?:외도|바람|사기)|(?:자살|살인)\s*(?:운|할)|(?:건강|질병|임신)\s*(?:을|이)?\s*(?:확정|보장)/u.test(val))return "사실 단정";
  if(!ROMANTIC.has(relationshipType)&&/배우자|부부|결혼|연애|재회|성적\s*만족|성생활|외도|혼인|애정운/u.test(val))return "관계 유형 불일치";
  const signatures=textSignatures(val);
  if(new Set(signatures).size!==signatures.length||signatures.some(sig=>seen.has(sig)))return "필드 또는 장문 반복";
  signatures.forEach(sig=>seen.add(sig));
 }
 if(!/첫 번째|첫째|A\b/.test(raw.reading)||!/두 번째|둘째|B\b/.test(raw.reading))return "양쪽 해석 누락";
 return "";
}
const fmt=(s,v)=>[{label:"계산 근거",body:s.anchors.map(a=>a.label).join("\n")},...FIELDS.map((k,i)=>({label:["맞춤 통변","성립 조건","실전 작전","주의와 대안"][i],body:v[k]}))];
function buildResult({base,plan,parts}){
 if(plan.some(s=>!parts[s.id]))throw Error("미검수 리포트");
 const report={...base,analysis_revision:REVISION,verified_count:plan.length,sections:plan.filter(s=>!s.year).map(s=>({title:s.title,paragraphs:fmt(s,parts[s.id]).map(a=>a.label+"\n"+a.body)}))};
 if(plan.some(s=>s.year))report.timeline=plan.filter(s=>s.year).map(s=>({year:s.year,ganji:s.ganji,people:[{name:"두 사람의 맞춤 전략",summary:fmt(s,parts[s.id]).map(a=>a.label+"\n"+a.body).join("\n\n")}]}));
 return report;
}
async function generate({client,productId,evidence,plan,checkpoint,persist,onProgress=()=>{},hints="",onUsage=()=>{}}){
 if(!client)throw Error("AI 연결 필요");
 const tier=LEVELS[productId];if(!tier)throw Error("상품 오류");
 const cp=checkpoint||{parts:{},attempts:{}};cp.parts??={};cp.attempts??={};
 const used=new Set();
 function accept(spec,v){
  const issue=validatePart(v,spec,tier,evidence.relationshipType);if(issue)return issue;
  if(FIELDS.some(k=>textSignatures(v[k]).some(sig=>used.has(sig))))return "다른 장 문장 중복";
  return "";
 }
 function commit(spec,v){FIELDS.forEach(k=>textSignatures(v[k]).forEach(sig=>used.add(sig)));cp.parts[spec.id]=Object.fromEntries(FIELDS.map(k=>[k,v[k].trim()]));}
 const pending=[];
 for(const spec of plan){const v=cp.parts[spec.id];if(v&&!accept(spec,v))commit(spec,v);else{delete cp.parts[spec.id];pending.push(spec);}}
 persist?.(cp);onProgress(Object.keys(cp.parts).length);
 const system=[
  "당신은 사주전쟁관의 프리미엄 궁합 전략서 전문 집필자입니다. 서버가 계산 근거를 완성했습니다. 계산을 다시 하지 말고 두 사람의 각기 다른 생활 환경과 현실 전략을 세밀하게 해석하십시오.",
  "원국은 오행의 전장, 지장간은 개인의 숨은 아이템, 대운은 환경의 스위치, 세운은 실행 타이밍이다. 불리한 조건도 선택과 행동에 따라 가치와 쓰임이 있다. 동일한 글자나 합·충만으로 사건, 재물, 관계의 성패를 확정하지 않는다. 두 명식을 하나의 원국으로 합치지 않는다.",
  "관계 유형을 반드시 유지: "+TYPES[evidence.relationshipType].context,
  "각 항목에서 첫 번째 사람과 두 번째 사람을 매번 구분해, 서로의 방향성과 역할을 구체적으로 비교한다. 계산 근거는 서버가 제목 아래 표시한다. 한자, 연도 숫자, 간지·십성·오행·월령·천간·지지·지장간·합충·통근·투간 등 명리 계산 표현은 출력하지 않는다. 주어진 근거의 일상어 의미만 해석한다.",
  "개인 신상, 특정 사건, 건강 상태, 실제 직업, 돈, 감정, 불륜, 결혼, 임신 등의 사실을 지어내지 않는다. 소통·행동·기회의 조건을 구체적으로 제시하고 성과나 운명을 보장하지 않는다. 비연애 유형에서는 연애/부부/성적 내용 금지. 남녀 역할 고정관념 금지. 각 항목은 고유한 통변이며 다른 장을 반복하지 않는다.",
  "읽기 쉬운 한국어 경어체, 각 필드는 한 문단. 번호/마크업/제목 없이 JSON만. 분량은 공백 제외 "+tier.target+"; 1년별 항목도 최소 해석 150자·조건 80자·실행 95자·주의 55자, 충분히 구체적으로. 조건과 실행·주의를 다른 내용으로 구분한다."
 ].join("\n");
 const compact=["A-natal","B-natal","A-balance","B-balance","pair-stems","pair-day","pair-life"].map(k=>evidence.facts[k]);
 for(let i=0;i<pending.length;i+=tier.batch){
  let group=pending.slice(i,i+tier.batch),feedback="";
  for(let attempt=0;attempt<2&&group.length;attempt++){
   if(group.some(s=>(cp.attempts[s.id]||0)>=5))throw Error("자동 재시도 한도 도달");
   for(const s of group)cp.attempts[s.id]=(cp.attempts[s.id]||0)+1;persist?.(cp);
   try{
    const completion=await client.chat.completions.create({model:MODEL,reasoning_effort:"medium",max_completion_tokens:tier.maxTokens*group.length,response_format:responseFormat(group),messages:[{role:"system",content:system},{role:"user",content:JSON.stringify({relationshipType:evidence.relationshipType,context:compact,approvedGuidance:hints.slice(0,2800),feedback,sections:group})}]},{timeout:180000,maxRetries:0});
    onUsage(completion.usage||{});
    const choice=completion.choices?.[0];if(choice?.finish_reason!=="stop")throw Error("응답 미완료");
    const v=JSON.parse(choice.message.content);
    if(!v||Object.keys(v).length!==1||typeof v.sections!=="object"||!v.sections||Object.keys(v.sections).length!==group.length||Object.keys(v.sections).some(k=>!group.some(s=>s.id===k)))throw Error("항목 구조 불일치");
    const failed=[];
    for(const spec of group){const raw=v.sections[spec.id],issue=accept(spec,raw);if(issue){failed.push(spec);feedback=issue;}else{commit(spec,raw);persist?.(cp);onProgress(Object.keys(cp.parts).length);}}
    group=failed;
   }catch(err){feedback="이전 응답이 형식 또는 분량 검수를 충족하지 못함. 정확한 항목과 일상어를 사용하고 충분히 작성하십시오.";}
  }
  if(group.length)throw Error("일부 궁합 통변 검수 미완료");
 }
 if(plan.some(s=>!cp.parts[s.id]))throw Error("생성 미완료");
 return cp.parts;
}
function createStore(dataDir){
 const dir=path.join(dataDir,"compatibility-ai");
 const file=(user,order)=>path.join(dir,sha(JSON.stringify([user,order]))+".json");
 const fingerprint=(product,profile,year)=>sha(JSON.stringify([REVISION,product,profile,year]));
 function load(user,order,product,profile,year){
  const f=file(user,order),fp=fingerprint(product,profile,year);
  try{const old=JSON.parse(fs.readFileSync(f,"utf8"));if(old.fingerprint===fp&&old.parts&&typeof old.parts==="object"&&old.updated>Date.now()-100*86400000)return {fingerprint:fp,parts:old.parts,attempts:old.attempts||{},updated:old.updated};}catch{}
  return {fingerprint:fp,parts:{},attempts:{},updated:Date.now()};
 }
 function save(user,order,cp){fs.mkdirSync(dir,{recursive:true,mode:0o700});const f=file(user,order),tmp=f+"."+crypto.randomBytes(5).toString("hex")+".tmp";cp.updated=Date.now();try{fs.writeFileSync(tmp,JSON.stringify(cp),{mode:0o600});fs.renameSync(tmp,f);}finally{try{fs.unlinkSync(tmp);}catch{}}}
 return {load,save};
}
function verifiedParts(cp,plan,productId,relationshipType){
 const valid={},used=new Set(),tier=LEVELS[productId];
 for(const spec of plan){const v=cp.parts[spec.id];if(!validatePart(v,spec,tier,relationshipType)&&!FIELDS.some(k=>textSignatures(v[k]).some(sig=>used.has(sig)))){valid[spec.id]=v;FIELDS.forEach(k=>textSignatures(v[k]).forEach(sig=>used.add(sig)));}}
 return valid;
}
module.exports={REVISION,MODEL,LEVELS,TYPES,FIELDS,buildEvidence,buildPlan,buildResult,responseFormat,validatePart,generate,createStore,verifiedParts};
