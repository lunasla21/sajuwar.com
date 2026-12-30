// Keep the analysis authored by the model, while making section labels server-owned.
const yearlyFields=["핵심 전략","대운과 세운","발동 무기","재물과 사업","직업과 사회생활","인연과 관계","올해의 전쟁 명령"];
const weaponFields=["핵심 무기","원국 위치","대운 스위치","세운 타이밍","발동 근거","제약 조건","지속성","현실 행동"];
const fields=yearlyFields.concat(weaponFields);
const strategyTypes=["공격","확장","방어","준비","전환"];
const schema={type:"json_schema",json_schema:{name:"master_annual_chapter",strict:true,schema:{
  type:"object",additionalProperties:false,required:fields,
  properties:Object.fromEntries(fields.map(k=>[k,{type:"string",description:k==="핵심 전략"?"공격·확장·방어·준비·전환 중 한 유형으로 시작하고 구체적인 실행 대상 및 근거를 서술":k+"에 대한 완결된 명리 근거와 현실 적용 본문"}]))
}}};
const layout=yearlyFields.flatMap(k=>k==="발동 무기"?[k,...weaponFields]:[k]);
function annualOutputInstruction(structured){
  return structured
    ?"출력 형식 최우선: JSON 객체만 반환한다. 모든 필수 프로퍼티에 서로 구분된 실제 해석 본문을 작성한다. 소제목은 서버가 삽입하므로 값에 반복하지 않는다. 핵심 전략 값은 공격/확장/방어/준비/전환 중 하나로 시작한다. 발동 무기에는 전체 요약, 하위 8개 필드에는 각각 구체적인 근거를 작성한다. 빈 값, 자리 표시자 및 생략 금지. 전체 분량과 검수 조건은 그대로 준수한다."
    :"출력 형식 최우선: 아래 정확한 대괄호 소제목을 모두 그대로 독립 줄에 출력하고 각 항목 아래에 실제 해석을 작성한다. 제목, 숫자 목록, 자리 표시자, 생략 금지.\n"+layout.map(k=>"["+k+"]"+(k==="핵심 전략"?"\n공격/확장/방어/준비/전환 중 하나로 시작":"")).join("\n");
}
function renderAnnualJSON(raw){
  let value;
  try{value=JSON.parse(raw);}catch{return null;}
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==fields.length)return null;
  if(fields.some(k=>typeof value[k]!=="string"||!value[k].trim()))return null;
  if(!strategyTypes.some(t=>new RegExp("^"+t+"(?:[\\s:：·—–-]|$)").test(value["핵심 전략"].trim())))return null;
  return layout.map(k=>"["+k+"]\n"+value[k].trim()).join("\n\n");
}
// Accept only exact existing labels in predictable markdown presentation.
// Never invent a missing section, strategy, or content.
function normalizeAnnualText(raw){
  return raw.split(/\r?\n/).map(line=>{
    const plain=line.trim().replace(/^#{1,6}\s+/,"").replace(/\*\*/g,"");
    for(const field of fields){
      if(plain===field||plain==="["+field+"]"||plain===field+":")return "["+field+"]";
      for(const head of [field+":",field+"：","["+field+"]:", "["+field+"]："]){
        if(plain.startsWith(head)&&plain.slice(head.length).trim())return "["+field+"]\n"+plain.slice(head.length).trim();
      }
    }
    return line;
  }).join("\n");
}
function annualSectionsIssue(body){
  const sections=new Map();let current=null;
  for(const line of body.split(/\r?\n/)){
    const match=line.trim().match(/^\[([^\]]+)\]$/);
    if(match&&fields.includes(match[1])){
      current=match[1];if(sections.has(current))return "필수 항목 중복: "+current;
      sections.set(current,"");
    }else if(current)sections.set(current,sections.get(current)+"\n"+line);
  }
  for(const field of fields){
    if(!sections.has(field))return "필수 항목 누락: "+field;
    if(!sections.get(field).trim())return "필수 항목 본문 누락: "+field;
  }
  return "";
}
module.exports={yearlyFields,weaponFields,schema,annualOutputInstruction,renderAnnualJSON,normalizeAnnualText,annualSectionsIssue};
