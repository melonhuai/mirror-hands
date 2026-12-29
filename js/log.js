// Dates, streaks and cleaning up saved data.
const Log = (() => {
  const dayKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayBefore = key => {
    const [y, m, d] = key.split('-').map(Number);
    return dayKey(new Date(y, m - 1, d - 1));
  };

  // Only paper counts. Mouse runs are a demo.
  const paperDays = log => [...new Set(log.filter(e => e.source === 'paper').map(e => e.day))].sort();

  // Counts back from today. If today isn't done yet, the streak is still alive from yesterday.
  function streak(log, today = dayKey()) {
    const days = new Set(paperDays(log));
    let day = days.has(today) ? today : dayBefore(today), n = 0;
    while (days.has(day)) { n++; day = dayBefore(day); }
    return n;
  }

  // One new shape per day you practice, so missing a day never skips a shape.
  const todaysShape = (log, count, today = dayKey()) =>
    paperDays(log).filter(d => d < today).length % count;

  // Keeps only well-formed rows, so a broken backup file can't break the page.
  function clean(rows, shapeIds) {
    if (!Array.isArray(rows)) return [];
    const pct = v => Number.isFinite(v) && v >= 0 && v <= 100;
    return rows.filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.day) && shapeIds.includes(e.shape)
      && pct(e.score) && Number.isFinite(e.at) && Number.isFinite(e.secs)
      && ['paper', 'mouse'].includes(e.source))
      .map(e => ({
        at: e.at, day: e.day, shape: e.shape, score: e.score, secs: e.secs, source: e.source,
        photo: typeof e.photo === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(e.photo) ? e.photo : null
      })).sort((a, b) => a.at - b.at);
  }

  return { dayKey, streak, todaysShape, paperDays, clean };
})();
if (typeof module !== 'undefined') module.exports = Log;
