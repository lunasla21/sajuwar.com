const assert = require('node:assert/strict');
const { test } = require('node:test');
const { resolveBirth, monthLuck, dayLuck, yearStart, yearAt, seoulNow } = require('../pro-calendar');

function birth(birth, time = '12:00', options = {}) {
  return resolveBirth({ birth, time, calendarType: 'solar', gender: 'male', ...options });
}

test('PRO converts Korean lunar dates including leap months on the same calendar as the natal chart and Daewoon', () => {
  const leap = birth('2020-04-01', '12:00', { calendarType: 'lunar', isLeapMonth: true });
  const regular = birth('2020-04-01', '12:00', { calendarType: 'lunar' });
  assert.equal(leap.solarDate, '2020-05-23');
  assert.equal(regular.solarDate, '2020-04-23');
  assert.equal(birth('2020-05-23').lunarDate, '2020-04-01');
  assert.equal(birth('2020-05-23').isLeapMonth, true);
  assert.deepEqual(leap.pillars, birth('2020-05-23').pillars);

  const lunar = birth('1970-06-01', '12:00', { calendarType: 'lunar' });
  assert.equal(lunar.solarDate, '1970-07-04');
  assert.deepEqual(lunar.daewoon, birth('1970-07-04').daewoon);
  assert.equal(birth('2024-01-01').solarTerm.name, '동지');
  assert.equal(birth('2024-01-01').monthTerm.name, '대설');
});

test('PRO validates real Gregorian and Korean lunar dates and rejects unsupported boundary options', () => {
  assert.throws(() => birth('2023-02-29'), RangeError);
  assert.equal(birth('2024-02-29').solarDate, '2024-02-29');
  assert.throws(() => birth('2024-04-31'), RangeError);
  assert.throws(() => birth('2023-04-01', '12:00', { calendarType: 'lunar', isLeapMonth: true }), RangeError);
  assert.throws(() => birth('2020-04-31', '12:00', { calendarType: 'lunar' }), RangeError);
  assert.throws(() => birth('2020-04-01', '12:00', { isLeapMonth: true }), RangeError);
  assert.throws(() => birth('2020-04-01', '24:00'), RangeError);
  assert.throws(() => birth('2020-04-01', '12:00', { dayBoundary: 'custom' }), RangeError);
  assert.throws(() => birth('1899-12-31'), RangeError);
});

test('PRO uses the same minute-level Ipchun boundary for natal year, month and Daewoon direction', () => {
  const before = birth('2024-02-04', '17:26');
  const after = birth('2024-02-04', '17:27');
  const female = birth('2024-02-04', '17:27', { gender: 'female' });
  assert.equal(yearStart(2024), '2024-02-04 17:27:00');
  assert.equal(yearAt('2024-02-04 17:26:59'), 2023);
  assert.equal(yearAt('2024-02-04 17:27:00'), 2024);
  assert.equal(before.pillars.year, '癸卯');
  assert.equal(before.pillars.month, '乙丑');
  assert.equal(before.solarTerm.name, '대한');
  assert.equal(before.daewoon.forward, false);
  assert.equal(before.daewoon.list[0].ganji, '甲子');
  assert.equal(after.pillars.year, '甲辰');
  assert.equal(after.pillars.month, '丙寅');
  assert.equal(after.monthTerm.startsAt, yearStart(2024));
  assert.equal(after.daewoon.forward, true);
  assert.equal(after.daewoon.list[0].ganji, '丁卯');
  assert.equal(female.daewoon.forward, false);
  assert.deepEqual([female.daewoon.startYears, female.daewoon.startMonths, female.daewoon.startDays], [0, 0, 0]);
  assert.equal(female.daewoon.list[0].ganji, '乙丑');
  const [first, second] = before.daewoon.list;
  assert.deepEqual([first.startAge, first.endAge, first.startYear, first.endYear], [10, 19, 2033, 2042]);
  assert.equal(first.endsAt, second.startsAt);
});

test('PRO respects hour-branch boundaries and each Zi-hour day convention', () => {
  assert.equal(birth('2024-03-10', '06:59').pillars.hour[1], '卯');
  assert.equal(birth('2024-03-10', '07:00').pillars.hour[1], '辰');
  const before = birth('2024-03-10', '22:59', { dayBoundary: 'jasi' });
  const midnight = birth('2024-03-10', '23:00');
  const splitJasi = birth('2024-03-10', '23:00', { dayBoundary: 'splitJasi' });
  const jasi = birth('2024-03-10', '23:00', { dayBoundary: 'jasi' });
  assert.deepEqual([before.pillars.day, before.pillars.hour[1]], ['癸酉', '亥']);
  assert.deepEqual([midnight.pillars.day, midnight.pillars.hour], ['癸酉', '壬子']);
  assert.deepEqual([splitJasi.pillars.day, splitJasi.pillars.hour], ['癸酉', '甲子']);
  assert.deepEqual([jasi.pillars.day, jasi.pillars.hour], ['甲戌', '甲子']);
  assert.equal(birth('2024-03-11', '00:00').pillars.day, jasi.pillars.day);
});

test('PRO month and daily calculations share the 12 contiguous solar-term intervals, including January rollover', () => {
  const months = monthLuck(2024);
  assert.equal(months.length, 12);
  assert.equal(months.map(row => row.ganji[1]).join(''), '寅卯辰巳午未申酉戌亥子丑');
  assert.deepEqual(months[0], { month: 1, ganji: '丙寅', term: '입춘', startsAt: yearStart(2024), endsAt: '2024-03-05 11:23:00' });
  assert.equal(months[11].startsAt, '2025-01-05 11:33:00');
  assert.equal(months[11].endsAt, yearStart(2025));
  for (const [index, row] of months.entries()) {
    const [date, time] = row.startsAt.split(' ');
    assert.equal(dayLuck(date, 'midnight', time.slice(0, 5)).monthGanji, row.ganji);
    assert.equal(dayLuck(date, 'midnight', time.slice(0, 5)).year, 2024);
    if (index) assert.equal(months[index - 1].endsAt, row.startsAt);
  }
  assert.equal(dayLuck('2024-03-05', 'midnight', '11:22').monthGanji, '丙寅');
  assert.equal(dayLuck('2024-03-05', 'midnight', '11:23').monthGanji, '丁卯');
  assert.equal(dayLuck('2024-03-10', 'jasi', '23:00').ganji, dayLuck('2024-03-11').ganji);
  assert.equal(seoulNow(new Date('2024-12-31T15:00:00.000Z')), '2025-01-01 00:00:00');
  assert.equal(dayLuck('1900-01-01').year, 1899);
  assert.equal(monthLuck(1899)[10].ganji, dayLuck('1900-01-01').monthGanji);
  assert.equal(monthLuck(2100)[11].startsAt.slice(0, 7), '2101-01');
});
