"use strict";

const { build, branchLinks, stemJoin } = require("./compatibility_rules");

const POSITION = { year: "연주", month: "월주", day: "일주", hour: "시주" };
const GENERATES = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
const CONTROLS = { 목: "토", 토: "수", 수: "화", 화: "금", 금: "목" };
const CLIMATE = { 봄: "새 일이 늘 때의 속도", 여름: "몰입 뒤 쉬는 방식", 가을: "결정할 때 중요하게 보는 기준", 겨울: "안정을 느끼는 생활 조건" };
const ROMANTIC = ["연애 궁합", "결혼 궁합", "재회 궁합"];
const ACTION_FOR_GOD = {
  비견: "각자의 결정 범위와 함께 정할 일을 구분해 보세요.",
  겁재: "시간과 비용을 나눌 때 각자 편하게 감당할 수 있는 선을 확인해 보세요.",
  식신: "함께 할 일과 각자 즐길 일을 일정에 골고루 넣어 보세요.",
  상관: "의견이 다를 때 해결책을 제안하기 전에 상대가 원하는 도움부터 물어보세요.",
  편재: "새 기회나 지출을 검토할 때 먼저 각자가 감당할 한도를 정해 보세요.",
  정재: "공동 비용과 반복해서 맡을 일을 미리 정해 보세요.",
  편관: "급히 결정해야 하는 일의 범위와 결정 책임자를 합의해 보세요.",
  정관: "두 사람의 장기 계획과 지금 지킬 약속을 구체적으로 이야기해 보세요.",
  편인: "혼자 생각을 정리할 시간과 다시 대화할 시간을 함께 정해 보세요.",
  정인: "상대가 필요로 하는 도움과 혼자 처리하고 싶은 일을 물어보세요."
};
const RELATION_FOR_GOD = {
  비견: "동등하게 의견을 주고받는 관계",
  겁재: "서로 자극을 주고 각자의 몫을 챙기는 관계",
  식신: "함께 무언가를 만들고 즐길 수 있는 관계",
  상관: "대화가 활발하고 서로에게 새로운 관점을 주는 관계",
  편재: "새로운 경험과 활동의 폭을 넓히는 관계",
  정재: "약속과 생활의 안정감을 중요하게 여기는 관계",
  편관: "결정을 내리고 행동하도록 자극을 받는 관계",
  정관: "약속과 책임을 서로에게 기대하는 관계",
  편인: "생각과 관점에 영향을 받는 관계",
  정인: "정서적 지지와 안정을 느끼기 쉬운 관계"
};

function pairElementReading([a, b], stemElement) {
  const aElement = stemElement[a.pillars.day[0]];
  const bElement = stemElement[b.pillars.day[0]];
  const basis = `${a.name}의 일간은 ${a.pillars.day[0]}(${aElement}), ${b.name}의 일간은 ${b.pillars.day[0]}(${bElement})입니다.`;
  if (aElement === bElement) {
    return `${basis} 같은 오행이라 익숙하게 느끼는 방식이 비슷할 수 있습니다. 공동의 목표를 정할 때 출발점은 맞추기 쉽지만, 누가 마지막 결정을 맡을지는 따로 정해 보세요.`;
  }
  if (GENERATES[aElement] === bElement || GENERATES[bElement] === aElement) {
    const [from, to] = GENERATES[aElement] === bElement ? [a, b] : [b, a];
    return `${basis} 전통 관법상 ${from.name}의 일간이 ${to.name}의 일간을 생합니다. 함께 일을 벌일 때 한 사람이 계기를 마련하고 다른 사람이 이어가는 방식이 편한지 살펴보세요. 번갈아 주도해 보면 도움과 부담이 어느 쪽에 몰리는지 확인할 수 있습니다.`;
  }
  const [from, to] = CONTROLS[aElement] === bElement ? [a, b] : [b, a];
  return `${basis} 전통 관법상 ${from.name}의 일간이 ${to.name}의 일간을 극합니다. 한 사람의 조언이 다른 사람에게는 기준을 강요하는 말처럼 들릴 수 있습니다. 조언을 주기 전에 원하는 도움을 묻고, 각자가 직접 정할 영역을 확인해 보세요.`;
}

function compareBranches([a, b], first, second) {
  const firstBranch = a.pillars[first][1];
  const secondBranch = b.pillars[second][1];
  const links = branchLinks(firstBranch, secondBranch);
  if (!links.length) return null;
  return `${a.name} ${POSITION[first]}의 ${firstBranch}와 ${b.name} ${POSITION[second]}의 ${secondBranch}에서 다음 지지 관계가 확인됩니다. ${links.join("·")}.`;
}

function resourceBasis(person) {
  const visible = person.rows.filter(row => row.stemGod === "정재" || row.stemGod === "편재");
  const hidden = person.rows.filter(row => row.hidden.some(({ god }) => god === "정재" || god === "편재"));
  if (visible.length) {
    return `${person.name}의 천간에서는 ${visible.map(row => `${POSITION[row.position]} ${row.stem}(${row.stemGod})`).join("·")}가 재성으로 드러납니다. 돈을 어디에 먼저 쓰고 싶은지와 그 기준을 상대에게 어떻게 알리는지 살펴보세요.`;
  }
  if (hidden.length) {
    return `${person.name}의 재성은 ${hidden.map(row => POSITION[row.position]).join("·")}의 지장간에 있습니다. 말하지 않아도 서로의 예산이나 저축 기준을 알 것이라 여기기 쉬운 주제를 찾아보세요.`;
  }
  return `${person.name}의 원국에서는 재성 표지가 확인되지 않습니다. 실제 공동 지출은 현재 소득, 고정비, 자주 쓰는 항목을 바탕으로 논의해 보세요.`;
}

function makeAnnualMap(years, people, cycleOptions, getTenGod) {
  return years.map(({ year, ganji, stem, branch }) => ({
    year,
    ganji,
    people: people.map(({ name, pillars }, index) => {
      const god = getTenGod(pillars.day[0], stem);
      const links = branchLinks(pillars.day[1], branch);
      const yearPattern = links.length
        ? `일지 ${pillars.day[1]}와 세운 지지 ${branch}에 ${links.join("·")}가 있습니다.`
        : `일지 ${pillars.day[1]}와 세운 지지 ${branch}의 직접 작용은 확인되지 않습니다.`;
      const cyclePatterns = cycleOptions?.[index].flatMap(({ label, list }) => {
        const cycle = list.find(({ startYear, endYear }) => year >= startYear && year <= endYear);
        if (!cycle) return [];
        const cycleLinks = branchLinks(cycle.ganji[1], branch);
        const join = stemJoin(cycle.ganji[0], stem) ? ["천간합"] : [];
        const overlap = [...join, ...cycleLinks];
        return [`${label}${cycle.ganji} 대운과 세운의 관계는 ${overlap.join("·") || "직접 작용 없음"}입니다.`];
      }) || [];
      const cycleText = cyclePatterns.length ? ` ${cyclePatterns.join(" ")}` : "";
      return { name, summary: `세운 천간 ${stem}은 일간 기준 ${god}입니다. ${yearPattern}${cycleText} ${ACTION_FOR_GOD[god]}` };
    })
  }));
}

function buildCompatibilityReport({ product, people, relationshipType, getTenGod, stemElement, cycles, years }) {
  const report = build(people, getTenGod, { relationshipType });
  const partners = report.people;
  const [a, b] = partners;
  const romantic = ROMANTIC.includes(relationshipType);
  const sections = [];
  const add = (title, ...paragraphs) => sections.push({ title, paragraphs });

  add("두 사람의 성향과 역할", pairElementReading(partners, stemElement),
    `${a.name}의 월령은 ${a.pillars.month[1]}(${a.season}), ${b.name}의 월령은 ${b.pillars.month[1]}(${b.season})입니다. ‘${CLIMATE[a.season]}’, ‘${CLIMATE[b.season]}’을 주제로 각자가 편한 조건을 비교해 보세요.`);

  add("서로의 관점에서 읽는 관계",
    ...[[a, b], [b, a]].map(([person, partner]) => {
      const god = getTenGod(person.pillars.day[0], partner.pillars.day[0]);
      return `${person.name}의 일간을 기준으로 ${partner.name}의 일간은 ${god}입니다. ${RELATION_FOR_GOD[god]}로 해석합니다. ${ACTION_FOR_GOD[god]}`;
    }));

  const pairSignals = [];
  if (report.cross.stemJoin) pairSignals.push("두 일간이 천간합을 이룹니다.");
  if (report.cross.dayLinks.length) {
    pairSignals.push(`두 일지 ${a.pillars.day[1]}와 ${b.pillars.day[1]}에서 ${report.cross.dayLinks.join("·")}가 확인됩니다.`);
  }
  const settling = report.cross.dayLinks.some(link => ["충", "형", "파", "해"].includes(link));
  add(romantic ? "끌림과 갈등" : "협력과 조율",
    pairSignals.join(" ") || "두 일간과 일지 사이에 직접적인 합·충·형·파·해가 확인되지 않습니다.",
    settling
      ? "가까워질수록 연락 빈도나 약속을 바꿀 때의 기준이 서로 다르게 느껴질 수 있습니다. 실제로 의견이 갈렸던 약속 하나를 골라 다음번에는 언제, 어떤 말로 조율할지 정해 보세요."
      : "처음부터 편했던 대화 주제와 시간이 지나며 꾸준히 지켜온 약속을 하나씩 떠올려 보세요. 다음 약속을 잡을 때 상대가 편했던 방식도 물어보세요.");
  for (const person of partners) {
    const details = person.details.filter(detail => detail.ids.some(id => id >= 39));
    if (details.length) add(`${person.name}의 관계 관법`, ...details.map(({ body }) => body));
  }

  if (years.length) {
    const homeSignals = [
      compareBranches(partners, "day", "hour"),
      compareBranches(partners, "hour", "day"),
      compareBranches(partners, "hour", "hour")
    ].filter(Boolean);
    add(romantic ? "결혼과 함께 사는 방식" : "함께 일하고 지내는 방식",
      ...homeSignals,
      homeSignals.length
        ? "함께 쓰는 공간, 평일에 쉬는 시간, 반복해서 맡을 일을 한 항목씩 정해 일주일간 어떻게 맞는지 확인해 보세요."
        : "두 원국의 일지·시지를 교차했을 때 직접적인 작용이 확인되지 않습니다. 서로 다른 일과 휴식 시간대를 적어보고 공동 시간을 먼저 정해 보세요.");
    if (romantic) {
      add("각자의 배우자성과 생활 환경",
        ...partners.map(person => {
          const natalDetails = person.details.filter(detail => detail.ids.some(id => [38, 34].includes(id)));
          return `${person.name}의 원국입니다. ${natalDetails.map(({ body }) => body).join(" ")}`;
        }));
    }
    add("공동 재정과 자원 분담",
      ...partners.map(resourceBasis),
      "지출 한도, 공동비용 분담 방식, 상대 동의를 먼저 구할 항목을 적어 두고 정한 날짜에 함께 점검해 보세요.");
    const intimacy = romantic
      ? report.cross.stemJoin || report.cross.branchJoin
        ? "합이 있는 위치를 참고해 두 사람이 서로 편안하다고 느낀 순간을 이야기해 보세요. 친밀한 순간에도 각자가 원하는 속도와 경계를 직접 확인해 보세요."
        : "두 사람의 일간·일지에서 합이 확인되지 않습니다. 어떤 대화와 행동에서 편안함을 느끼는지 서로 구체적으로 물어보세요."
      : "도움을 요청해도 괜찮은 상황과 서로 독립적으로 처리할 일을 정해 두면 기대의 차이를 알아보기 쉽습니다.";
    add(romantic ? "친밀감과 경계" : "신뢰와 경계", intimacy);
    add("연도별 관계 지도를 보는 법",
      "두 사람이 같은 해를 서로 다르게 체감할 수 있어 각 원국의 일간·일지에 세운이 닿는 방식을 따로 표시했습니다. 연도 표기는 입춘 기준입니다. 해마다 실제 일정과 대화 주제를 함께 맞춰 보세요.");
  }

  if (cycles) {
    const [firstYear] = years;
    const lastYear = years[years.length - 1];
    partners.forEach((person, index) => {
      const counterpart = partners[1 - index];
      const intervals = cycles[index].flatMap(({ label, list }) => {
        const relevant = list.filter(cycle => cycle.endYear >= firstYear.year && cycle.startYear <= lastYear.year);
        return relevant.map(cycle => {
          const branch = cycle.ganji[1];
          const ownLinks = branchLinks(person.pillars.day[1], branch);
          const otherLinks = branchLinks(counterpart.pillars.day[1], branch);
          const god = getTenGod(person.pillars.day[0], cycle.ganji[0]);
          return `${label}${cycle.startYear}–${cycle.endYear}년 ${cycle.ganji} 대운(천간 ${god}). 본인 일지와 ${ownLinks.join("·") || "직접 작용 없음"}, ${counterpart.name}의 일지와 ${otherLinks.join("·") || "직접 작용 없음"}. ${ACTION_FOR_GOD[god]}`;
        });
      });
      add(`${person.name}의 대운과 두 사람의 생활`,
        ...(intervals.length ? intervals : ["이 지도에 해당하는 기간의 대운 정보가 확인되지 않아 원국과 세운을 중심으로 안내합니다."]));
    });
    add("두 사람이 함께 세울 관계 전략",
      "먼저 각자 부담을 느끼는 역할 하나를 정하고, 상대의 역할과 바꿔볼 수 있는지 이야기해 보세요.",
      "큰 일정은 연도별 지도에 두 사람의 계획을 함께 표시해 합의가 필요한 달을 찾으세요. 자주 갈등하는 일이라면 대화를 시작할 말과 다시 점검할 날짜를 정해 두세요.");
    const adjustmentWindows = partners.map(({ name, pillars }) => {
      const clashYears = years.filter(({ branch }) => branchLinks(pillars.day[1], branch).includes("충"));
      return clashYears.length ? `${name}의 일지 ${pillars.day[1]}에 충이 오는 해는 ${clashYears.map(({ year, ganji }) => `${year}년(${ganji})`).join("·")}입니다.`
        : `${name}의 일지 ${pillars.day[1]}는 이 기간에 세운의 직접적인 충이 확인되지 않습니다.`;
    });
    add("두 사람의 변화 시점 비교", ...adjustmentWindows,
      "서로 다른 해에 변화 신호가 보이면 각자가 계획을 꺼내고 싶은 시기와 상대가 준비할 시간을 따로 확인해 보세요. 같은 해라면 큰 결정을 한 번에 몰아서 진행하지 않도록 일정과 역할을 먼저 맞춰 보세요.");
  }

  return {
    product: { id: product.id, name: product.name, amount: product.amount },
    relationshipType,
    people: partners.map(({ name, pillars }) => ({
      name, pillars: Object.fromEntries(Object.keys(POSITION).map(key => [key, pillars[key]]))
    })),
    sections,
    ...(years.length ? { timeline: makeAnnualMap(years, partners, cycles, getTenGod) } : {}),
    pdfAvailable: Boolean(years.length),
    notice: report.notice
  };
}

module.exports = { buildCompatibilityReport };
