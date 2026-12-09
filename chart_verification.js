const { Lunar, LunarUtil, Solar } = require('lunar-javascript');
const { getLuckPillars, getSolarTerm, getTenGod, isValidSolarDate, lunarToSolar } = require('manseryeok');

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const STEMS_KO = '갑을병정무기경신임계';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const BRANCHES_KO = '자축인묘진사오미신유술해';
const TEN_GODS_KO = {
  比肩: '비견', 劫财: '겁재', 食神: '식신', 伤官: '상관', 偏财: '편재',
  正财: '정재', 七杀: '편관', 正官: '정관', 偏印: '편인', 正印: '정인',
};

const KEYS = ['year', 'month', 'day', 'hour'];
const CYCLE = Array.from({ length: 60 }, (_, index) => STEMS[index % 10] + BRANCHES[index % 12]);
const ONE_HOUR = 60 * 60 * 1000;
const ONE_DAY = 24 * ONE_HOUR;
const KST_OFFSET = 9 * ONE_HOUR;

const BRANCH_RELATIONS = {
  육합: ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'],
  삼합: ['亥卯未', '寅午戌', '巳酉丑', '申子辰'],
  충: ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'],
  형: ['寅巳申', '丑戌未', '子卯', '辰辰', '午午', '酉酉', '亥亥'],
  파: ['子酉', '卯午', '辰丑', '未戌', '寅亥', '巳申'],
  해: ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'],
};

const STEM_COMBINATIONS = ['甲己', '乙庚', '丙辛', '丁壬', '戊癸'];

function dateParts(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function clockParts(time) {
  if (typeof time !== 'string' || !/^\d{1,2}:\d{1,2}$/.test(time)) return null;
  const [hour, minute] = time.split(':').map(Number);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

function isoDate({ year, month, day }) {
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function fullAgeAt(date, birth) {
  const beforeBirthday = date.month < birth.month || (date.month === birth.month && date.day < birth.day);
  return date.year - birth.year - Number(beforeBirthday);
}

function cycleAt(index) {
  return CYCLE[((index % 60) + 60) % 60];
}

function branchRelationships(branches) {
  return Object.entries(BRANCH_RELATIONS).flatMap(([type, groups]) => groups.flatMap(group => {
    const required = [...group];
    const matchedPositions = Object.entries(branches).filter(([, branch]) => required.includes(branch));
    if (!required.every(branch => matchedPositions.filter(([, value]) => value === branch).length >=
      required.filter(value => value === branch).length)) return [];
    return [{ type, branches: required, pillars: matchedPositions.map(([key]) => key) }];
  }));
}

function stemCombinations(stems) {
  return STEM_COMBINATIONS.flatMap(group => {
    const matched = Object.entries(stems).filter(([, stem]) => group.includes(stem));
    if (!matched.some(([, stem]) => stem === group[0]) || !matched.some(([, stem]) => stem === group[1])) return [];
    return [{ stems: [...group], pillars: matched.map(([key]) => key) }];
  });
}

function tenGodLookup(dayStem) {
  const sourceStem = STEMS_KO[STEMS.indexOf(dayStem)];
  return Object.fromEntries([...STEMS].map((target, index) =>
    [target, getTenGod(sourceStem, STEMS_KO[index])]));
}

function addCycleStart(date, offset) {
  const month = new Date(Date.UTC(date.year + offset.startYears, date.month - 1 + offset.startMonths, 1));
  const lastDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  month.setUTCDate(Math.min(date.day, lastDay) + offset.startDays);
  return { year: month.getUTCFullYear(), month: month.getUTCMonth() + 1, day: month.getUTCDate() };
}

function calculateKoreanDaewoon({ pillars, time, gender, count = 12, timeUnknown = false }) {
  const date = dateParts(pillars?.solarDate);
  const clock = clockParts(time);
  if (!date || !clock || !isValidSolarDate(date.year, date.month, date.day) ||
      !CYCLE.includes(pillars.year) || !CYCLE.includes(pillars.month) || !['male', 'female'].includes(gender)) {
    throw new RangeError('Invalid Korean major cycle inputs');
  }
  const { year, month, day } = date;
  const { hour, minute } = clock;
  const offset = getLuckPillars({
    instantUTCms: Date.UTC(year, month - 1, day, hour, minute) - KST_OFFSET,
    birthYear: year,
    monthPillar: {
      heavenlyStem: STEMS_KO[STEMS.indexOf(pillars.month[0])],
      earthlyBranch: BRANCHES_KO[BRANCHES.indexOf(pillars.month[1])],
    },
    sajuYearStemIndex: STEMS.indexOf(pillars.year[0]),
    gender,
    count,
  });
  const start = addCycleStart(date, offset);
  const list = offset.pillars.map(({ pillar }, index) => {
    const startYear = start.year + index * 10;
    // Keep the existing report's year-based Korean age label.
    const startAge = startYear - year + 1;
    // Keep the start month and day where possible when moving a decade ahead.
    const startDay = Math.min(start.day, new Date(Date.UTC(startYear, start.month, 0)).getUTCDate());
    const cycleStart = { year: startYear, month: start.month, day: startDay };
    const ganji = STEMS[STEMS_KO.indexOf(pillar.heavenlyStem)] + BRANCHES[BRANCHES_KO.indexOf(pillar.earthlyBranch)];
    return {
      startAge, endAge: startAge + 9, ganji, startYear, endYear: startYear + 9,
      startDate: isoDate(cycleStart), fullAgeAtStart: fullAgeAt(cycleStart, date),
    };
  });
  const approximate = Boolean(timeUnknown);
  const startInfo = '대운 시작: 출생 후 ' + offset.startYears + '년 ' + offset.startMonths + '개월 ' +
    offset.startDays + '일 무렵 (' + start.year + '년 기준, 나이는 해당 연도 세는나이).' +
    (approximate ? ' 출생 시각이 없어 시작 경계는 입력에 사용한 가정 시각 기준의 추정입니다.' : '');
  return {
    startInfo, list, startDate: isoDate(start), approximate,
    offset: { years: offset.startYears, months: offset.startMonths, days: offset.startDays },
  };
}

function verifyMajorCycles({ daewoon, pillars, date, gender, clock, issues, warnings }) {
  if (!daewoon) return false;
  if (!Array.isArray(daewoon.list) || !daewoon.list.length) {
    issues.push('major_cycle_missing');
    return false;
  }

  const monthIndex = CYCLE.indexOf(pillars.month);
  const firstCycle = daewoon.list[0];
  const starter = CYCLE.indexOf(firstCycle?.ganji);
  const direction = ['male', 'female'].includes(gender)
    ? ((STEMS.indexOf(pillars.year[0]) % 2 === 0) === (gender === 'male') ? 1 : -1)
    : (starter === (monthIndex + 1) % 60 ? 1 : -1);
  const firstYear = firstCycle?.startYear;
  const sensibleStart = Number.isInteger(firstYear) && firstYear >= date.year && firstYear <= date.year + 12;
  const progressionValid = daewoon.list.every((item, index) => item &&
    item.ganji === cycleAt(monthIndex + (index + 1) * direction) &&
    item.startYear === firstYear + index * 10 && item.endYear === item.startYear + 9 &&
    item.startAge === item.startYear - date.year + 1 && item.endAge === item.startAge + 9);
  if (!sensibleStart || !progressionValid) {
    issues.push('major_cycle_mismatch');
    return false;
  }

  const startDate = dateParts(daewoon.startDate);
  if (daewoon.startDate && (!startDate || startDate.year !== firstYear ||
      !isValidSolarDate(startDate.year, startDate.month, startDate.day) ||
      !daewoon.list.every(item => {
        const transition = { year: item.startYear, month: startDate.month, day: startDate.day };
        transition.day = Math.min(transition.day, new Date(Date.UTC(transition.year, transition.month, 0)).getUTCDate());
        return item.startDate === isoDate(transition) && item.fullAgeAtStart === fullAgeAt(transition, date);
      }))) {
    issues.push('major_cycle_transition_mismatch');
    return false;
  }

  // Compare with the secondary library's minute-based convention. Its
  // civil clock and date roll rules can disagree by a few calendar days.
  if (['male', 'female'].includes(gender)) {
    const reference = kstWallInCst(date, clock).getLunar().getEightChar().getYun(gender === 'male' ? 1 : 0, 2);
    const referenceStart = reference.getStartSolar();
    const diffDays = startDate
      ? Math.abs(Date.parse(isoDate(startDate)) - Date.parse(referenceStart.toYmd())) / ONE_DAY
      : Math.abs(referenceStart.getYear() - firstYear) * 365;
    if (diffDays > (startDate ? 14 : 365)) {
      if (nearSolarTerm(date, clock)) warnings.push('major_cycle_astro_boundary');
      else issues.push('major_cycle_start_mismatch');
    }
  }
  return true;
}

function kstWallInCst(date, clock) {
  // The independent lunar library's solar terms are China civil time (UTC+8).
  const cst = new Date(Date.UTC(date.year, date.month - 1, date.day, clock.hour, clock.minute) - ONE_HOUR);
  return Solar.fromYmdHms(cst.getUTCFullYear(), cst.getUTCMonth() + 1, cst.getUTCDate(),
    cst.getUTCHours(), cst.getUTCMinutes(), 0);
}

function nearSolarTerm(date, clock) {
  const instant = Date.UTC(date.year, date.month - 1, date.day, clock.hour, clock.minute) - KST_OFFSET;
  return Math.abs(getSolarTerm(date.year, (date.month - 1) * 2).date.getTime() - instant) <= 2 * ONE_HOUR;
}

function verifyChart({ birth, time, calendarType = 'solar', pillars, timeUnknown = false, daewoon, sewoon, year, gender }) {
  const issues = [];
  const warnings = [];
  const date = dateParts(birth);
  const clock = clockParts(time);
  const failure = code => ({ ok: false, issues: [code], warnings, facts: null });
  if (!date || !clock || !['solar', 'lunar'].includes(calendarType) || !pillars) return failure('invalid_birth_input');

  let solarDate = date;
  try {
    if (calendarType === 'lunar') {
      solarDate = lunarToSolar(date.year, date.month, date.day, false);
      try {
        const secondaryDate = Lunar.fromYmd(date.year, date.month, date.day).getSolar().toYmd();
        if (secondaryDate !== isoDate(solarDate)) warnings.push('korean_chinese_lunar_date_differs');
      } catch {
        warnings.push('korean_chinese_lunar_date_differs');
      }
    } else if (!isValidSolarDate(date.year, date.month, date.day)) {
      return failure('invalid_birth_date');
    }
  } catch {
    return failure('invalid_birth_date');
  }
  if (pillars.solarDate !== isoDate(solarDate)) return failure('calendar_conversion_mismatch');

  const keys = timeUnknown ? KEYS.slice(0, 3) : KEYS;
  if (keys.some(key => !CYCLE.includes(pillars[key]))) return failure('invalid_pillars');
  if (timeUnknown && pillars.hour !== '미상') issues.push('unknown_hour_not_masked');

  const { year: solarYear, month, day } = solarDate;
  const civilLunar = Solar.fromYmd(solarYear, month, day).getLunar();
  const dayPillar = civilLunar.getDayInGanZhiExact2();
  if (pillars.day !== dayPillar) issues.push('day_pillar_mismatch');
  if (!timeUnknown) {
    const timeBranch = Math.floor(((clock.hour + 1) % 24) / 2);
    const timeStem = ((STEMS.indexOf(dayPillar[0]) % 5) * 2 + timeBranch) % 10;
    if (pillars.hour !== STEMS[timeStem] + BRANCHES[timeBranch]) issues.push('hour_pillar_mismatch');
  }

  const moment = kstWallInCst(solarDate, clock).getLunar();
  const seasonalReference = { year: moment.getYearInGanZhiExact(), month: moment.getMonthInGanZhiExact() };
  for (const key of ['year', 'month']) {
    if (pillars[key] === seasonalReference[key]) continue;
    const instant = Date.UTC(solarYear, month - 1, day, clock.hour, clock.minute) - KST_OFFSET;
    const beforeOwnTerm = instant < getSolarTerm(solarYear, (month - 1) * 2).date.getTime();
    const termMonth = month - Number(beforeOwnTerm);
    const solarTermYear = solarYear - Number(termMonth < 2);
    const yearGanji = cycleAt(solarTermYear - 4);
    const fromTiger = ((termMonth - 2) + 12) % 12;
    const monthStem = ((STEMS.indexOf(yearGanji[0]) % 5) * 2 + 2 + fromTiger) % 10;
    const selected = { year: yearGanji, month: STEMS[monthStem] + BRANCHES[(2 + fromTiger) % 12] };
    if (nearSolarTerm(solarDate, clock) && pillars[key] === selected[key]) {
      if (!warnings.includes('solar_term_boundary_reference')) warnings.push('solar_term_boundary_reference');
    } else {
      issues.push(key + '_pillar_mismatch');
    }
  }

  const tenGods = tenGodLookup(pillars.day[0]);
  if (Object.entries(tenGods).some(([target, label]) => label !== TEN_GODS_KO[LunarUtil.SHI_SHEN[pillars.day[0] + target]])) {
    issues.push('ten_god_mismatch');
  }
  const branches = Object.fromEntries(keys.map(key => [key, pillars[key][1]]));
  const stems = Object.fromEntries(keys.map(key => [key, pillars[key][0]]));
  const hiddenStems = Object.fromEntries(keys.map(key => {
    // Preserve the site's existing Mid-Qi / Remaining-Qi order for 巳.
    const hidden = branches[key] === '巳' ? ['丙', '戊', '庚'] : LunarUtil.ZHI_HIDE_GAN[branches[key]];
    return [key, hidden.map(stem => ({ stem, tenGod: tenGods[stem] }))];
  }));
  const pillarTenGods = Object.fromEntries(keys.map(key => [key, {
    stem: key === 'day' ? '일간' : tenGods[stems[key]],
    branch: hiddenStems[key][0].tenGod,
  }]));
  const annual = [];
  if (sewoon) {
    const begin = year ?? sewoon.list?.[0]?.year;
    if (!Number.isInteger(begin) || !Array.isArray(sewoon.list) || sewoon.list.length !== 10) {
      issues.push('annual_cycle_missing');
    } else {
      for (const [index, item] of sewoon.list.entries()) {
        const targetYear = begin + index;
        const ganji = Solar.fromYmd(targetYear, 7, 1).getLunar().getYearInGanZhiExact();
        if (item?.year !== targetYear || item.ganji !== ganji || item.stem !== ganji[0] || item.branch !== ganji[1]) {
          issues.push('annual_cycle_mismatch');
          break;
        }
        const incoming = { ...branches, annual: item.branch };
        annual.push({ year: targetYear, ganji, tenGod: tenGods[item.stem],
          relationships: branchRelationships(incoming).filter(relation => relation.pillars.includes('annual')) });
      }
    }
  }

  const daewoonKnown = verifyMajorCycles({ daewoon, pillars, date: solarDate, gender, clock, issues, warnings });
  // For a missing birth time, timing remains an estimate from the submitted placeholder.
  if (daewoon && timeUnknown) warnings.push('major_cycle_time_unknown');

  return {
    ok: issues.length === 0, issues, warnings,
    facts: {
      pillars: { ...Object.fromEntries(keys.map(key => [key, pillars[key]])), solarDate: pillars.solarDate },
      tenGods, pillarTenGods, hiddenStems, daewoonKnown, annual,
      relationships: branchRelationships(branches), stemCombinations: stemCombinations(stems),
    },
  };
}

function forecastRelationships(pillars, { cycle, year } = {}) {
  const branches = Object.fromEntries(KEYS.filter(key => CYCLE.includes(pillars[key])).map(key => [key, pillars[key][1]]));
  if (CYCLE.includes(cycle)) branches.cycle = cycle[1];
  if (CYCLE.includes(year)) branches.annual = year[1];
  return branchRelationships(branches).map(relation => ({ ...relation, kind: relation.type }));
}

module.exports = { calculateKoreanDaewoon, verifyChart, forecastRelationships };
