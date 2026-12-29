// All the maths lives here, away from the page, so it can be tested on its own.
const Scoring = (() => {
  const FULL = 2;   // px: this close to the line still counts as perfect
  const HALF = 16;  // px: this far from the line is worth half

  // Blurs a grayscale picture. An "integral image" makes this fast: each cell
  // holds the sum of everything above and left of it, so any box is 4 lookups.
  function boxBlur(gray, n, r) {
    const s = n + 1, sum = new Float64Array(s * s), out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) {
      let row = 0;
      for (let x = 0; x < n; x++) {
        row += gray[y * n + x];
        sum[(y + 1) * s + x + 1] = sum[y * s + x + 1] + row;
      }
    }
    for (let y = 0; y < n; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(n, y + r + 1);
      for (let x = 0; x < n; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(n, x + r + 1);
        out[y * n + x] = (sum[y1 * s + x1] - sum[y0 * s + x1] - sum[y1 * s + x0] + sum[y0 * s + x0])
          / ((y1 - y0) * (x1 - x0));
      }
    }
    return out;
  }

  // Compares a photo from before you drew with one from after.
  // Each pixel is divided by the average brightness around it, so a room that
  // gets lighter or darker in between does not look like ink.
  function findInk(before, after, n, { radius = n * 0.475, threshold = 0.12, minBlob = 30 } = {}) {
    const a = boxBlur(before, n, 20), b = boxBlur(after, n, 20);
    const mask = new Uint8Array(n * n), c = n / 2;
    let changed = 0, area = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if ((x - c) ** 2 + (y - c) ** 2 > radius ** 2) continue;
      const i = y * n + x;
      area++;
      // A hand or a moved page changes the averages too, so count big shifts.
      if (Math.abs(a[i] - b[i]) > 45) changed++;
      if (before[i] / (a[i] + 1) - after[i] / (b[i] + 1) > threshold) mask[i] = 1;
    }
    dropSpecks(mask, n, minBlob);
    let ink = 0;
    for (const m of mask) ink += m;
    return { mask, inkShare: ink / area, changedShare: changed / area };
  }

  // Removes little groups of pixels: camera noise, not pen.
  function dropSpecks(mask, n, minBlob) {
    const seen = new Uint8Array(mask.length);
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || seen[start]) continue;
      const blob = [start];
      seen[start] = 1;
      for (let k = 0; k < blob.length; k++) {
        const i = blob[k], x = i % n, y = (i - x) / n;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy, j = Y * n + X;
          if (X < 0 || Y < 0 || X >= n || Y >= n || !mask[j] || seen[j]) continue;
          seen[j] = 1;
          blob.push(j);
        }
      }
      if (blob.length < minBlob) for (const i of blob) mask[i] = 0;
    }
  }

  // For every pixel: how far is the nearest marked pixel? Two sweeps, one from
  // each corner. A step costs 1 sideways and about 1.41 diagonally.
  function distanceMap(mask, n) {
    const d = new Float32Array(n * n), D = Math.SQRT2;
    for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (x) d[i] = Math.min(d[i], d[i - 1] + 1);
      if (y) {
        d[i] = Math.min(d[i], d[i - n] + 1);
        if (x) d[i] = Math.min(d[i], d[i - n - 1] + D);
        if (x < n - 1) d[i] = Math.min(d[i], d[i - n + 1] + D);
      }
    }
    for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) {
      const i = y * n + x;
      if (x < n - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
      if (y < n - 1) {
        d[i] = Math.min(d[i], d[i + n] + 1);
        if (x < n - 1) d[i] = Math.min(d[i], d[i + n + 1] + D);
        if (x) d[i] = Math.min(d[i], d[i + n - 1] + D);
      }
    }
    return d;
  }

  // Credit fades smoothly with distance. A straight cutoff made a line that was
  // only slightly off score almost nothing.
  const credit = dist => 1 / (1 + (Math.max(0, dist - FULL) / (HALF - FULL)) ** 2);

  // points: spots along the target line, as [x, y].
  // accuracy = how close is your ink to the line?
  // coverage = how close is every part of the line to your ink?
  // The score needs both, so neither a tiny perfect dash nor a big scribble wins.
  function score(ink, points, n) {
    const target = new Uint8Array(n * n);
    for (const [x, y] of points) target[Math.round(y) * n + Math.round(x)] = 1;
    const toLine = distanceMap(target, n), toInk = distanceMap(ink, n);
    let sum = 0, count = 0;
    for (let i = 0; i < ink.length; i++) if (ink[i]) { sum += credit(toLine[i]); count++; }
    if (!count) return { score: 0, accuracy: 0, coverage: 0, toLine };
    const onLine = sum / count;
    const finished = points.reduce((t, [x, y]) => t + credit(toInk[Math.round(y) * n + Math.round(x)]), 0) / points.length;
    const both = onLine + finished ? 2 * onLine * finished / (onLine + finished) : 0;
    return { score: Math.round(both * 100), accuracy: Math.round(onLine * 100), coverage: Math.round(finished * 100), toLine };
  }

  return { findInk, distanceMap, score };
})();
if (typeof module !== 'undefined') module.exports = Scoring;
