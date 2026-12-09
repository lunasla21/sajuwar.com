const ELEMENTS = ['목', '화', '토', '금', '수'];
const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCH_GROUPS = ['寅卯', '巳午', '辰戌丑未', '申酉', '亥子'];
const LABELS = { year: '년주', month: '월주', day: '일주', hour: '시주' };

function stemElement(stem) {
  return ELEMENTS[Math.floor(STEMS.indexOf(stem) / 2)];
}

function buildEntryEvidence({ pillars, hiddenStems, pillarTenGods, relationships, stemCombinations }) {
  const rows = Object.keys(LABELS).filter(key => pillars[key]).map(key => {
    const [stem, branch] = pillars[key];
    return {
      position: LABELS[key], stem, branch,
      stemElement: stemElement(stem),
      branchElement: ELEMENTS[BRANCH_GROUPS.findIndex(group => group.includes(branch))],
      stemTenGod: pillarTenGods[key].stem,
      hidden: hiddenStems[key].map(item => ({ ...item, element: stemElement(item.stem) })),
    };
  });
  const day = rows.find(row => row.position === LABELS.day);
  const month = rows.find(row => row.position === LABELS.month);
  const index = ELEMENTS.indexOf(day.stemElement);
  const byRelationToDay = ['동류', '일간이 생함', '일간이 극함', '일간을 극함', '일간을 생함'];
  const relation = element => byRelationToDay[(ELEMENTS.indexOf(element) - index + 5) % 5];
  const visibleCounts = Object.fromEntries(ELEMENTS.map(element =>
    [element, rows.reduce((total, row) => total + Number(element === row.stemElement) + Number(element === row.branchElement), 0)]));
  const evidence = type => rows.flatMap(row => row.hidden
    .filter(item => item.element === type)
    .map(item => ({ position: row.position, branch: row.branch, stem: item.stem, tenGod: item.tenGod })));
  const daysResource = ELEMENTS[(index + 4) % 5];
  return {
    monthlyEnvironment: {
      branch: month.branch, mainHiddenStem: month.hidden[0].stem,
      mainElement: month.hidden[0].element,
      relationToDay: relation(month.hidden[0].element),
    },
    day: { stem: day.stem, element: day.stemElement, branch: day.branch },
    exposedPeers: rows.filter(row => row.position !== LABELS.day && row.stemElement === day.stemElement).map(row => ({ position: row.position, stem: row.stem })),
    rootCandidates: evidence(day.stemElement),
    resourceCandidates: evidence(daysResource),
    visibleCounts,
    hiddenOnlyElements: ELEMENTS.filter(element => !visibleCounts[element] && evidence(element).length)
      .map(element => ({ element, positions: evidence(element) })),
    opposingAndSupportRelations: relationships,
    visibleStemCombinations: stemCombinations,
  };
}

module.exports = { buildEntryEvidence };
