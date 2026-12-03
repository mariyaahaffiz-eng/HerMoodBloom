const test = require('node:test');
const assert = require('node:assert');
const B = require('../logic.js');

const settings = { cycleLength: 28, periodLength: 5 };
const one = [{ start: '2026-11-01', end: null }];
const starts = (...dates) => dates.map(start => ({ start, end: null }));

test('worked example: next period, ovulation and fertile window', () => {
  const p = B.predict(one, settings);
  assert.deepStrictEqual([p.next, p.ovulation, p.fertileStart, p.fertileEnd],
    ['2026-11-29', '2026-11-15', '2026-11-10', '2026-11-16']);
  assert.ok(p.early);
});

test('phases through one cycle', () => {
  const phase = d => B.dayInfo(d, one, settings, '2026-11-28').phase;
  assert.strictEqual(phase('2026-11-05'), 'Menstrual');
  assert.strictEqual(phase('2026-11-06'), 'Follicular');
  assert.strictEqual(phase('2026-11-13'), 'Follicular');
  assert.strictEqual(phase('2026-11-14'), 'Ovulation');
  assert.strictEqual(phase('2026-11-16'), 'Ovulation');
  assert.strictEqual(phase('2026-11-17'), 'Luteal');
});

test('late period is reported and not rolled forward', () => {
  assert.strictEqual(B.daysLate(one, settings, '2026-12-03'), 4);
  assert.strictEqual(B.dayInfo('2026-12-03', one, settings, '2026-12-03').phase, null);
});

test('future period days are predicted', () => {
  assert.ok(B.dayInfo('2026-11-29', one, settings, '2026-11-20').predicted);
});

test('irregular cycles give a range and no ovulation day', () => {
  const p = B.predict(starts('2026-08-01', '2026-08-25', '2026-10-01'), settings);
  assert.ok(p.irregular);
  assert.strictEqual(p.ovulation, null);
  assert.deepStrictEqual([p.earliest, p.latest], ['2026-10-25', '2026-11-07']);
});

test('median uses the last 6 cycles and skips excluded ones', () => {
  const periods = starts('2026-01-01', '2026-01-29', '2026-03-28', '2026-04-26');
  periods[1].excluded = true;
  assert.deepStrictEqual(B.cycleLengths(periods), [28, 29]);
});

test('invalid periods are rejected', () => {
  const check = p => B.validatePeriod(p, one, settings, '2026-12-03');
  assert.match(check({ start: '2026-12-10' }), /future/);
  assert.match(check({ start: '2026-10-10', end: '2026-10-08' }), /before/);
  assert.match(check({ start: '2026-11-03' }), /overlap/);
  assert.strictEqual(check({ start: '2026-10-01', end: '2026-10-05' }), null);
});

test('CSV cells cannot run as formulas', () => {
  assert.strictEqual(B.csvCell('=1+1'), '"\'=1+1"');
  assert.strictEqual(B.csvCell('say "hi"'), '"say ""hi"""');
});
