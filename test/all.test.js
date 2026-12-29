// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const Scoring = require('../js/scoring.js');
const Log = require('../js/log.js');
const N = 600;

const line = (y, from = 110, to = 490) => Array.from({ length: to - from }, (_, i) => [from + i, y]);
const inkFrom = pts => {
  const m = new Uint8Array(N * N);
  for (const [x, y] of pts) for (let d = -2; d <= 2; d++) m[(y + d) * N + x] = 1;
  return m;
};
const paper = (level, pts = []) => {
  const g = new Float32Array(N * N).fill(level);
  for (const [x, y] of pts) for (let d = -2; d <= 2; d++) g[(y + d) * N + x] = level * 0.3;
  return g;
};

test('tracing exactly on the line scores 100', () =>
  assert.equal(Scoring.score(inkFrom(line(300)), line(300), N).score, 100));

test('drawing nothing scores 0', () =>
  assert.equal(Scoring.score(new Uint8Array(N * N), line(300), N).score, 0));

test('the further off the line, the lower the score', () => {
  const s = [0, 10, 16, 40].map(off => Scoring.score(inkFrom(line(300 + off)), line(300), N).score);
  assert.ok(s[0] > s[1] && s[1] > s[2] && s[2] > s[3], s.join(' > '));
});

test('a perfect half line is not a perfect score', () => {
  const r = Scoring.score(inkFrom(line(300, 110, 300)), line(300), N);
  assert.equal(r.accuracy, 100);
  assert.ok(r.coverage < 75 && r.score < 85);
});

test('a line that is slightly off does not fall off a cliff', () => {
  const s = Scoring.score(inkFrom(line(318)), line(300), N).score;
  assert.ok(s > 35 && s < 65, String(s));
});

test('scribbling over everything does not win', () =>
  assert.ok(Scoring.score(new Uint8Array(N * N).fill(1), line(300), N).score < 40));

test('finds pen marks even when the room gets darker', () => {
  const r = Scoring.findInk(paper(220), paper(190, line(300)), N);
  assert.ok(Scoring.score(r.mask, line(300), N).score > 95);
});

test('a blank page has no ink', () =>
  assert.equal(Scoring.findInk(paper(220), paper(220), N).inkShare, 0));

test('notices a hand left in the picture', () => {
  const after = paper(220);
  for (let y = 300; y < N; y++) for (let x = 250; x < 420; x++) after[y * N + x] = 120;
  assert.ok(Scoring.findInk(paper(220), after, N).changedShare > 0.06);
});

const day = (d, source = 'paper') => ({ day: d, source });
test('streak counts back from today, or from yesterday if today is not done', () => {
  assert.equal(Log.streak([day('2026-12-30'), day('2026-12-31'), day('2027-01-01')], '2027-01-01'), 3);
  assert.equal(Log.streak([day('2026-12-30'), day('2026-12-31')], '2027-01-01'), 2);
  assert.equal(Log.streak([day('2026-12-29')], '2027-01-01'), 0);
  assert.equal(Log.streak([day('2027-01-01', 'mouse')], '2027-01-01'), 0);
});

test('the shape moves on once per practiced day', () => {
  const log = [day('2026-12-30'), day('2026-12-30'), day('2026-12-31')];
  assert.equal(Log.todaysShape(log, 10, '2026-12-31'), 1);
  assert.equal(Log.todaysShape(log, 10, '2027-01-05'), 2);
});

test('a broken backup is filtered, not trusted', () => {
  const good = { at: 1, day: '2026-12-30', shape: 'line', score: 80, secs: 20, source: 'paper', photo: 'javascript:x' };
  const out = Log.clean([good, null, { day: 'x' }, { ...good, score: 900 }], ['line']);
  assert.equal(out.length, 1);
  assert.equal(out[0].photo, null);
});
