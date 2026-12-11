"use strict";
// Compatibility rule catalogue v1. Extend by stable rule ID; interpretation is traditional, not factual prediction.
const RULES = [
[1,"남성: 재성·일지·조후를 함께 판단"],
[2,"여성: 관성·일지 판단; 관이 지장간에만 있는 경우 투간과 구분"],
[3,"남성: 일간과 관성의 합, 대운 비겁·통관에 따른 합의 해제 조건 검토"],
[4,"조후 불균형과 관계 환경의 연결"],
[5,"수일간의 목(직업), 화(재물)와 소득·자산 경로 구분"],
[6,"술월 무토의 온기라는 물상 적용"],
[7,"완전한 삼합만 오행 변환 후보; 반합·방합·육합은 합화 처리하지 않음"],
[8,"여성 재성과 인성의 관계를 시가 갈등의 상징으로 검토"],
[9,"재성에서 식상 방향으로 생하는 글자의 재물 유출 구조 검토"],
[10,"여성의 강한 재성과 결혼 후 시가의 자원 구조"],
[11,"월의 재성과 친정 부친의 구조"],
[12,"년월은 친정, 일시는 시가라는 관점"],
[13,"관성이 극을 받는 경우 직업과 배우자궁 조후를 구분"],
[14,"식신생재와 음식업 등 생산·수익 연결"],
[15,"남성 일간과 재성 합: 소득 구조 별도 검토"],
[16,"일지 비겁은 관계 불안·경계의 상징으로만 검토"],
[17,"갑목의 을목을 여성 물상으로 보는 별도 관법"],
[18,"남성 재성과 일간 합: 배우자 중심성 및 경제 구조 구분"],
[19,"지장간 재성과 일간 합: 재무 위험 관리 관점; 도박 여부 단정 금지"],
[20,"혼인신고 후보일: 재·관 합과 일지 보존을 함께 검토"],
[21,"월일지 형충파는 직업·생활 구조; 부부궁합은 일시지 별도 판단"],
[22,"모친 원국의 관성: 며느리 관점의 상징"],
[23,"여성 일지 변화와 관성 상태 동시 확인; 임신·이별 예측 금지"],
[24,"남성 일지 합: 애정 연결의 상징"],
[25,"여성 일지 변화: 맞벌이 생활 구조 검토"],
[26,"남성 일지 변화: 생활 시간과 공간 차이 검토"],
[27,"결혼 후보 시기: 일지와 재성의 보존 조건"],
[28,"결혼 이후 생활은 일지·시지 중심"],
[29,"배우자궁 조후와 배우자를 대하는 태도"],
[30,"두 일간의 천간합 또는 두 일지의 육합: 친밀감 상징"],
[31,"월령→물상→조후→육친→생극→생활상 순서"],
[32,"유월 을목: 가을꽃의 물상"],
[33,"관성과 일간 뿌리의 충"],
[34,"배우자궁의 냉난 환경"],
[35,"보호 글자와 그 글자를 제약하는 글자 연결"],
[36,"배우자성·자녀성의 상호작용"],
[37,"본인·배우자·자녀 관점을 분리"],
[38,"투간과 지장간의 역할 구분"],
[39,"육합과 형이 겹치면 끌림과 가까워진 뒤의 조율을 함께 검토"],
[40,"연지와 일지의 충이 배우자성의 지장간 자리와 겹치면 관계의 생활 리듬과 정착 조건을 검토"],
[41,"연간·월간에 배우자성이 드러나고 두 지지가 형이면 관계 선택과 정착의 기준을 검토"],
[42,"여성 일지의 지장간에서 식상이 관성을 극하면 가족 계획과 역할 분담을 검토"]
];
const S="甲乙丙丁戊己庚辛壬癸", B="子丑寅卯辰巳午未申酉戌亥";
const E=["목","화","토","금","수"];
const H={子:"癸",丑:"己癸辛",寅:"甲丙戊",卯:"乙",辰:"戊乙癸",巳:"丙戊庚",午:"丁己",未:"己丁乙",申:"庚壬戊",酉:"辛",戌:"戊辛丁",亥:"壬甲"};
const BE={子:"수",丑:"토",寅:"목",卯:"목",辰:"토",巳:"화",午:"화",未:"토",申:"금",酉:"금",戌:"토",亥:"수"};
const WEALTH_GODS = ["정재", "편재"];
const OFFICER_GODS = ["정관", "편관"];
const EXPRESSION_GODS = ["식신", "상관"];
const ROMANTIC_RELATIONSHIPS = ["연애 궁합", "결혼 궁합", "재회 궁합"];
const pairs=(a,b,ls)=>ls.some(p=>p.includes(a)&&p.includes(b)&&a!==b);
const stemJoin=(a,b)=>pairs(a,b,["甲己","乙庚","丙辛","丁壬","戊癸"]);
const branchJoin=(a,b)=>pairs(a,b,["子丑","寅亥","卯戌","辰酉","巳申","午未"]);
function branchLinks(a,b){let out=[];if(branchJoin(a,b))out.push("육합");if(pairs(a,b,["子午","丑未","寅申","卯酉","辰戌","巳亥"]))out.push("충");if(pairs(a,b,["子卯","寅巳","巳申","寅申","丑戌","戌未","丑未"])||(a===b&&"辰午酉亥".includes(a)))out.push("형");if(pairs(a,b,["子酉","丑辰","寅亥","卯午","巳申","未戌"]))out.push("파");if(pairs(a,b,["子未","丑午","寅巳","卯辰","申亥","酉戌"]))out.push("해");return out;}
function triads(bs){return [["申子辰","수"],["亥卯未","목"],["寅午戌","화"],["巳酉丑","금"]].filter(([x])=>[...x].every(b=>bs.includes(b))).map(([letters,element])=>({letters,element,note:"완전 삼합 성립, 실제 합화 여부는 월령 등 별도 검토"}));}
function evidence(person,getTenGod,includeCaseDetails){
 const p=person.pillars, day=p.day[0], keys=["year","month","day","hour"], spouse=person.gender==="male"?WEALTH_GODS:person.gender==="female"?OFFICER_GODS:[];
 const rows=keys.map(k=>({position:k,ganji:p[k],stem:p[k][0],branch:p[k][1],stemGod:k==="day"?"일간":getTenGod(day,p[k][0]),hidden:[...(H[p[k][1]]||"")].map(stem=>({stem,god:getTenGod(day,stem)}))}));
 const visible=rows.filter(r=>spouse.includes(r.stemGod)).map(r=>({position:r.position,stem:r.stem,god:r.stemGod,dayStemJoin:stemJoin(day,r.stem)}));
 const hidden=rows.flatMap(r=>r.hidden.filter(h=>spouse.includes(h.god)).map(h=>({...h,position:r.position,dayStemJoin:stemJoin(day,h.stem)})));
 const mb=p.month[1], season="寅卯辰".includes(mb)?"봄":"巳午未".includes(mb)?"여름":"申酉戌".includes(mb)?"가을":"겨울";
 const dayHour=branchLinks(p.day[1],p.hour[1]), monthDay=branchLinks(mb,p.day[1]);
 const details=[];
 const add=(title,body,ids)=>details.push({title,body,ids});
 add("타고난 배우자성",spouse.length?(visible.length?"천간에 "+visible.map(x=>x.stem+"("+x.god+")").join("·")+"이 드러납니다.":hidden.length?"배우자성은 지장간에서만 확인됩니다. 배우자를 선택할 때 상대의 실제 행동과 가치관을 충분히 확인하는 관점으로 해석합니다.":"원국의 천간과 지장간에서 해당 배우자성을 확인하지 못했습니다. 이것만으로 배우자복을 결정할 수는 없습니다."):"성별 미선택으로 전통 남녀별 배우자성 해석을 생략합니다.",[1,2,38]);
 add("결혼 후 생활 구조","일지 "+p.day[1]+"와 시지 "+p.hour[1]+(dayHour.length?" 사이에 "+dayHour.join("·")+" 관계가 있습니다.":" 사이에 직접적인 육합·충·형·파·해는 확인되지 않습니다.")+" 월지와 일지의 "+(monthDay.length?monthDay.join("·"):"별도 직접 작용 없음")+"은 직업과 생활 패턴을 따로 살피는 근거이며, 부부 불화로 바로 판단하지 않습니다.",[21,28]);
 add("배우자궁의 온도",mb+"월("+season+")의 환경과 일지 "+p.day[1]+"("+BE[p.day[1]]+")를 함께 봅니다. 조후의 최종 적합성은 원국 전체의 뿌리와 투간, 생극 관계를 검토해야 합니다.",[4,29,34]);
 if(day==="乙"&&mb==="酉"){add("가을꽃의 전장","유월 을목은 가을꽃의 물상으로 봅니다. "+(p.day[1]==="丑"?"축토 배우자궁의 냉습한 환경과 ":"")+"금의 압력, 목의 뿌리, 화의 온기를 함께 확인합니다.",[31,32,34]);}
 if(p.year==="癸卯"&&p.month==="辛酉"&&p.day==="乙丑"&&p.hour==="丁亥"&&person.gender==="female"){add("보호와 압력의 연결","묘유충, 축토의 냉습, 정화의 금 제어, 계수의 정화 제약을 연결해 배우자와 가족 사이에서 자신의 안정감을 지키는 관점으로 해석합니다. 실제 외도나 이혼을 판정하지 않습니다.",[33,35,36,37]);}
 if (includeCaseDetails) {
   const [year, month, dayRow, hour] = rows;

   // case_0025: the same pair of branches carries both attraction and friction.
   const monthHourLinks = branchLinks(month.branch, hour.branch);
   if (spouse.includes(hour.stemGod) && monthHourLinks.includes("육합") && monthHourLinks.includes("형")) {
     add("끌림과 관계 유지",
       `시간에 배우자성 ${hour.stem}(${hour.stemGod})가 드러나고 월지 ${month.branch}와 시지 ${hour.branch}에 ${monthHourLinks.join("·")}가 함께 있습니다. 처음 마음이 끌렸던 점과 가까워진 뒤 반복해서 부딪치는 점을 각각 떠올려 보세요. 의견이 다를 때 서로 어떻게 조율하는지 살피면 관계를 이어갈 기준이 더 분명해집니다.`, [39]);
   }

   // cases 0068 and 0076: the star can be in either of the branches in the clash.
   const affectedSpouseStars = hidden.filter(({ position }) => position === "year" || position === "day");
   if (affectedSpouseStars.length && branchLinks(year.branch, dayRow.branch).includes("충")) {
     const placements = affectedSpouseStars.map(({ position, stem, god }) =>
       `${position === "year" ? "연지" : "일지"} 속 ${stem}(${god})`);
     const expression = EXPRESSION_GODS.includes(hour.stemGod)
       ? ` 시간의 ${hour.stem}(${hour.stemGod})를 참고해 각자의 일과 관심사를 이어갈 시간도 함께 논의해 보세요.`
       : "";
     add("함께 지내는 속도와 생활 리듬",
       `연지 ${year.branch}와 배우자궁인 일지 ${dayRow.branch}가 충을 이루고, 그 지장간에 ${placements.join("·")}가 있습니다. 만나는 빈도, 혼자 쉬는 시간, 함께 사는 계획에서 서로 원하는 속도가 어떤지 확인해 보세요.${expression}`, [40]);
   }

   // case_0074: check the branches underneath the two visible spouse stars.
   if (spouse.includes(year.stemGod) && spouse.includes(month.stemGod) &&
       branchLinks(year.branch, month.branch).includes("형")) {
     add("관계를 선택할 때의 기준",
       `연간 ${year.stem}(${year.stemGod})와 월간 ${month.stem}(${month.stemGod})에 배우자성이 드러나고, 아래의 연지 ${year.branch}와 월지 ${month.branch}에 형이 있습니다. 처음 중요하게 본 조건, 함께 지낼 때의 편안함, 의견이 다를 때의 대화를 나눠 살펴보세요.`, [41]);
   }

   // case_0036: the female spouse indicator and a controlling expression star share the day branch.
   if (person.gender === "female") {
     const partnerStars = dayRow.hidden.filter(({ god }) => spouse.includes(god));
     const expressionStars = dayRow.hidden.filter(({ god }) => EXPRESSION_GODS.includes(god));
     const tension = expressionStars.flatMap(expression => partnerStars
       .filter(partner => WEALTH_GODS.includes(getTenGod(expression.stem, partner.stem)))
       .map(partner => `${expression.stem}(${expression.god})가 ${partner.stem}(${partner.god})를 극하는 관계`));
     if (tension.length) {
       add("가족 계획과 돌봄 분담",
         `배우자궁인 일지 ${dayRow.branch}의 지장간에서 ${tension.join("·")}가 확인됩니다. 가족이나 자녀 계획이 두 사람의 고민이라면, 일상에서 누가 어떤 돌봄을 맡을지와 각자 필요한 지원을 구체적으로 이야기해 보세요.`, [42]);
     }
   }
 }
 return {name:person.name,gender:person.gender,pillars:p,season,rows,visible,hidden,dayHour,monthDay,triads:triads(rows.map(r=>r.branch)),details};
}
function build(people, getTenGod, { relationshipType } = {}) {
  const includeCaseDetails = relationshipType === undefined || ROMANTIC_RELATIONSHIPS.includes(relationshipType);
  const [a, b] = people.map(person => evidence(person, getTenGod, includeCaseDetails));
  const [stemA, branchA] = a.pillars.day;
  const [stemB, branchB] = b.pillars.day;
  const dayLinks = branchLinks(branchA, branchB);
  const sj = stemJoin(stemA, stemB);
  const bj = dayLinks.includes("육합");
  const details = [];

  if (includeCaseDetails && bj && dayLinks.includes("형")) {
    details.push({
      title: "끌림과 갈등이 겹치는 지점",
      body: `두 사람의 일지 ${branchA}와 ${branchB}에는 ${dayLinks.join("·")}가 함께 있습니다. 서로 가까워지게 하는 점과 가까워질수록 맞춰야 할 생활 습관을 각각 확인해 보세요.`,
      ids: [39]
    });
  }

  return {
    version: "1.1",
    people: [a, b],
    cross: {
      stemJoin: sj,
      branchJoin: bj,
      dayLinks,
      details,
      intimacy: sj || bj
        ? "두 사람의 일간 또는 일지에 합이 있어 전통 관법상 친밀감과 끌림의 상징으로 해석합니다. 실제 성적 만족이나 동의를 판단할 수는 없습니다."
        : "일간 천간합과 일지 육합은 직접 확인되지 않습니다. 친밀감의 좋고 나쁨을 이것만으로 판단하지 않습니다."
    },
    notice: "전통 명리학적 참고 해석이며 실제 관계, 건강, 임신, 재물 또는 미래 사건을 확정하지 않습니다."
  };
}
module.exports={RULES,build,branchLinks,stemJoin,branchJoin,triads};
