const {
  EARTHLY_BRANCHES,
  EARTHLY_BRANCHES_HANJA,
  HEAVENLY_STEMS,
  HEAVENLY_STEMS_HANJA,
  calculateFourPillars,
  getSolarTerm,
  getSolarTermsOfYear,
  isValidSolarDate,
  lunarToSolar,
  solarToLunar,
} = require('manseryeok');

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const HOUR_MS = 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * HOUR_MS;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const TIME_FORMAT = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DAY_BOUNDARIES = new Set(['midnight', 'jasi', 'splitJasi']);

const calendarNotes = '한국표준시(UTC+9), 절입 시각 기준. 출생지 경도·진태양시·과거 표준시 및 서머타임 보정은 지원하지 않습니다.';

function readDate(value) {
  if (typeof value !== 'string' || !DATE_FORMAT.test(value)) throw new RangeError('날짜를 YYYY-MM-DD로 입력하세요.');
  const [year, month, day] = value.split('-').map(Number);
  if (year < MIN_YEAR || year > MAX_YEAR) throw new RangeError(`지원 연도는 ${MIN_YEAR}~${MAX_YEAR}년입니다.`);
  return { year, month, day };
}

function formatDate({ year, month, day }) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatWall(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function seoulNow(date = new Date()) {
  return formatWall(new Date(date.valueOf() + KST_OFFSET_MS));
}

function termDetails(term) {
  return { name: term.name, hanja: term.hanja, startsAt: seoulNow(term.date) };
}

function yearStart(year) {
  if (!Number.isInteger(year) || year < 1800 || year > 2300) throw new RangeError('세운 절입표 범위를 확인하세요.');
  return seoulNow(getSolarTerm(year, 2).date);
}

function yearAt(dateTime) {
  const calendarYear = Number(dateTime.slice(0, 4));
  return dateTime < yearStart(calendarYear) ? calendarYear - 1 : calendarYear;
}

function shiftWall(date, years, months = 0, days = 0) {
  const shifted = new Date(date);
  const day = shifted.getUTCDate();
  shifted.setUTCDate(1);
  shifted.setUTCFullYear(shifted.getUTCFullYear() + years);
  shifted.setUTCMonth(shifted.getUTCMonth() + months);
  const targetMonthLength = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate();
  shifted.setUTCDate(Math.min(day, targetMonthLength) + days);
  return shifted;
}

function formatDaewoon(luck, birthWall) {
  const { forward, startYears, startMonths, startDays } = luck;
  const start = shiftWall(birthWall, startYears, startMonths, startDays);
  const direction = forward ? '순행' : '역행';
  return {
    direction,
    forward,
    startYears,
    startMonths,
    startDays,
    startInfo: `대운 시작: 출생 후 약 ${startYears}년 ${startMonths}개월 ${startDays}일 · ${direction} · 표시 나이는 세는나이`,
    list: luck.pillars.map(({ pillar }, index) => {
      const startsAt = shiftWall(start, index * 10);
      const endsAt = shiftWall(start, (index + 1) * 10);
      const startYear = startsAt.getUTCFullYear();
      const startAge = startYear - birthWall.getUTCFullYear() + 1;
      const ganji = HEAVENLY_STEMS_HANJA[HEAVENLY_STEMS.indexOf(pillar.heavenlyStem)]
        + EARTHLY_BRANCHES_HANJA[EARTHLY_BRANCHES.indexOf(pillar.earthlyBranch)];
      return { startAge, endAge: startAge + 9, ganji, startYear, endYear: startYear + 9, startsAt: formatWall(startsAt), endsAt: formatWall(endsAt) };
    }),
  };
}

function resolveBirth(input) {
  if (!input || typeof input.time !== 'string' || !TIME_FORMAT.test(input.time) || !['solar', 'lunar'].includes(input.calendarType)
      || !['male', 'female'].includes(input.gender)) {
    throw new RangeError('생년월일, 시간, 양음력, 성별을 확인하세요.');
  }
  const { birth, time, calendarType, gender, isLeapMonth = false, dayBoundary = 'midnight' } = input;
  if (typeof isLeapMonth !== 'boolean' || (isLeapMonth && calendarType !== 'lunar')) {
    throw new RangeError('윤달은 음력 날짜에서 선택할 수 있습니다.');
  }
  if (!DAY_BOUNDARIES.has(dayBoundary)) throw new RangeError('지원되는 일진 경계를 선택하세요.');

  const date = readDate(birth);
  const solar = calendarType === 'lunar' ? lunarToSolar(date.year, date.month, date.day, isLeapMonth) : date;
  const lunar = solarToLunar(solar.year, solar.month, solar.day);
  const [hour, minute] = time.split(':').map(Number);
  const result = calculateFourPillars({ ...solar, hour, minute, dayBoundary, gender });
  const birthWall = new Date(Date.UTC(solar.year, solar.month - 1, solar.day, hour, minute));
  const birthInstant = birthWall.valueOf() - KST_OFFSET_MS;
  const terms = getSolarTermsOfYear(solar.year).filter(term => term.date.valueOf() <= birthInstant);
  const recentTerm = terms.at(-1) || getSolarTerm(solar.year - 1, 23);
  const recentMonthTerm = terms.findLast(term => term.index % 2 === 0) || getSolarTerm(solar.year - 1, 22);
  return {
    pillars: { hour: result.hourHanja, day: result.dayHanja, month: result.monthHanja, year: result.yearHanja },
    voidBranches: result.voidBranches.map(branch => EARTHLY_BRANCHES_HANJA[EARTHLY_BRANCHES.indexOf(branch)]),
    solarDate: formatDate(solar),
    lunarDate: formatDate(lunar),
    isLeapMonth: lunar.isLeapMonth,
    calendarType,
    birthTime: time,
    gender,
    dayBoundary,
    solarTerm: termDetails(recentTerm),
    monthTerm: termDetails(recentMonthTerm),
    daewoon: formatDaewoon(result.luckPillars, birthWall),
    notes: calendarNotes,
  };
}

function monthLuck(year) {
  // The earliest accepted civil dates still belong to the preceding 명리 year.
  if (!Number.isInteger(year) || year < MIN_YEAR - 1 || year > MAX_YEAR) {
    throw new RangeError(`월운 조회 연도는 ${MIN_YEAR - 1}~${MAX_YEAR}년입니다.`);
  }
  // The 명리 year runs 입춘 to the following 입춘, including the next January's 소한.
  const boundaries = [
    ...getSolarTermsOfYear(year).filter(term => term.index > 0 && term.index % 2 === 0),
    getSolarTerm(year + 1, 0),
    getSolarTerm(year + 1, 2),
  ];
  return boundaries.slice(0, 12).map((boundary, index) => {
    // Probe inside the interval so minute-only chart input cannot precede a seconds-level boundary.
    const wall = new Date(boundary.date.valueOf() + KST_OFFSET_MS + HOUR_MS);
    const result = calculateFourPillars({
      year: wall.getUTCFullYear(), month: wall.getUTCMonth() + 1, day: wall.getUTCDate(),
      hour: wall.getUTCHours(), minute: wall.getUTCMinutes(),
    });
    return {
      month: index + 1,
      ganji: result.monthHanja,
      term: boundary.name,
      startsAt: seoulNow(boundary.date),
      endsAt: seoulNow(boundaries[index + 1].date),
    };
  });
}

function dayLuck(date, dayBoundary = 'midnight', time = '12:00') {
  const { year, month, day } = readDate(date);
  if (!isValidSolarDate(year, month, day)) throw new RangeError('존재하는 양력 날짜를 입력하세요.');
  if (!DAY_BOUNDARIES.has(dayBoundary) || typeof time !== 'string' || !TIME_FORMAT.test(time)) {
    throw new RangeError('지원되는 일진 경계와 시각을 입력하세요.');
  }
  const [hour, minute] = time.split(':').map(Number);
  const result = calculateFourPillars({ year, month, day, hour, minute, dayBoundary });
  return {
    date,
    time,
    ganji: result.dayHanja,
    yearGanji: result.yearHanja,
    monthGanji: result.monthHanja,
    year: yearAt(`${date} ${time}:00`),
    dayBoundary,
  };
}

module.exports = { resolveBirth, monthLuck, dayLuck, yearStart, yearAt, seoulNow };
