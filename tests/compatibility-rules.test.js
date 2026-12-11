const assert = require("node:assert/strict");
const test = require("node:test");
const { build } = require("../compatibility_rules");

const stems = "甲乙丙丁戊己庚辛壬癸";
const tenGodsByElementOffset = [
  ["비견", "겁재"],
  ["식신", "상관"],
  ["편재", "정재"],
  ["편관", "정관"],
  ["편인", "정인"],
];

function getTenGod(dayStem, targetStem) {
  const dayIndex = stems.indexOf(dayStem);
  const targetIndex = stems.indexOf(targetStem);
  assert.ok(dayIndex >= 0 && targetIndex >= 0);
  const dayElement = Math.floor(dayIndex / 2);
  const targetElement = Math.floor(targetIndex / 2);
  const offset = (targetElement - dayElement + 5) % 5;
  const polarityIndex = dayIndex % 2 === targetIndex % 2 ? 0 : 1;
  return tenGodsByElementOffset[offset][polarityIndex];
}

function person(gender, year, month, day, hour) {
  return { name: "테스트", gender, pillars: { year, month, day, hour } };
}

function withPillar(subject, position, pillar) {
  return { ...subject, pillars: { ...subject.pillars, [position]: pillar } };
}

const comparison = person("unspecified", "甲午", "壬申", "甲辰", "乙巳");
const attractionAndFriction = person("male", "甲午", "壬申", "甲辰", "己巳");
const clashWithDaySpouse = person("female", "己亥", "庚午", "辛巳", "壬辰");
const clashWithYearSpouse = person("male", "乙未", "甲申", "癸丑", "壬子");
const visibleSpouseFriction = person("female", "戊戌", "己未", "癸巳", "丙辰");
const hiddenSpouseAndExpression = person("female", "乙巳", "戊子", "乙巳", "癸未");

function hasRule(subject, id, options) {
  const report = build([subject, comparison], getTenGod, options);
  return report.people[0].details.some((detail) => detail.ids.includes(id));
}

test("case 0025: 월지·시지의 합과 형을 시주의 배우자성과 함께 본다", () => {
  const subject = attractionAndFriction;

  assert.equal(hasRule(subject, 39), true);
  assert.equal(hasRule(withPillar(subject, "hour", "乙巳"), 39), false);
  assert.equal(hasRule(withPillar(subject, "month", "壬寅"), 39), false);
  assert.equal(hasRule(person("male", "甲午", "壬子", "甲辰", "己丑"), 39), false);
});

test("cases 0068 and 0076: 년지·일지의 충과 해당 지장간의 배우자성을 함께 본다", () => {
  const conflictWithoutHiddenSpouse = person("female", "己卯", "己未", "癸酉", "丙辰");

  assert.equal(hasRule(clashWithDaySpouse, 40), true);
  assert.equal(hasRule(clashWithYearSpouse, 40), true);
  assert.equal(hasRule(withPillar(clashWithDaySpouse, "year", "己酉"), 40), false);
  assert.equal(hasRule(conflictWithoutHiddenSpouse, 40), false);
});

test("case 0074: 년주·월주의 배우자성이 모두 투간하고 두 지지가 형을 이룬다", () => {
  const subject = visibleSpouseFriction;

  assert.equal(hasRule(subject, 41), true);
  assert.equal(hasRule(withPillar(subject, "year", "戊辰"), 41), false);
  assert.equal(hasRule(withPillar(subject, "month", "辛未"), 41), false);
});

test("case 0036: 배우자궁 지장간에서 식상이 관성을 극하는 관계를 본다", () => {
  const subject = hiddenSpouseAndExpression;

  assert.equal(hasRule(subject, 42), true);
  assert.equal(hasRule(withPillar(subject, "day", "乙丑"), 42), false);
  assert.equal(hasRule({ ...subject, gender: "male" }, 42), false);
  assert.equal(hasRule({ ...subject, gender: "unspecified" }, 42), false);
});

test("사업 궁합은 기존 분석을 제공하고 연애·부부 사례 관법은 표시하지 않는다", () => {
  const sources = [
    [attractionAndFriction, 39],
    [clashWithDaySpouse, 40],
    [visibleSpouseFriction, 41],
    [hiddenSpouseAndExpression, 42],
  ];

  for (const [subject, id] of sources) {
    const options = { relationshipType: "사업 궁합" };
    assert.equal(hasRule(subject, 28, options), true);
    assert.equal(hasRule(subject, id, options), false);
  }
});

test("신사합형은 입력 순서와 관계없이 두 사람의 일지 해석에 표시한다", () => {
  const withShen = person("male", "甲午", "壬申", "壬申", "己巳");
  const withSi = hiddenSpouseAndExpression;
  const options = { relationshipType: "결혼 궁합" };

  for (const people of [[withShen, withSi], [withSi, withShen]]) {
    const { cross } = build(people, getTenGod, options);
    assert.deepEqual(cross.dayLinks, ["육합", "형", "파"]);
    assert.deepEqual(cross.details.flatMap((detail) => detail.ids), [39]);
  }

  const { cross } = build([withSi, withShen], getTenGod, { relationshipType: "사업 궁합" });
  assert.deepEqual(cross.dayLinks, ["육합", "형", "파"]);
  assert.deepEqual(cross.details, []);
});

test("두 일지에 육합만 있으면 끌림과 갈등이 겹친다고 해석하지 않는다", () => {
  const first = withPillar(attractionAndFriction, "day", "甲子");
  const second = clashWithYearSpouse;
  const { cross } = build([first, second], getTenGod, { relationshipType: "결혼 궁합" });

  assert.deepEqual(cross.dayLinks, ["육합"]);
  assert.deepEqual(cross.details, []);
});
