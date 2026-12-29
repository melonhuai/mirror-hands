// The 10 shapes, easiest first. Each one is an SVG path drawn in a 100 x 100 box.
// The tooth shapes are simplified drawings for practice, not exact anatomy.
const Shapes = (() => {
  const polar = (r, a) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;

  // A star is 10 points that alternate between a big and a small radius.
  const star = 'M' + Array.from({ length: 10 }, (_, i) =>
    polar(i % 2 ? 17 : 42, -Math.PI / 2 + i * Math.PI / 5)).join('L') + 'Z';

  // A spiral is a circle whose radius keeps growing.
  const spiral = 'M' + Array.from({ length: 121 }, (_, i) =>
    polar(4 + i * 0.3, i * Math.PI / 20)).join('L');

  return [
    { id: 'line', name: 'Straight line', d: 'M10 50L90 50' },
    { id: 'zigzag', name: 'Zigzag', d: 'M10 66L30 34L50 66L70 34L90 66' },
    { id: 'square', name: 'Square', d: 'M20 20L80 20L80 80L20 80Z' },
    { id: 'circle', name: 'Circle', d: 'M50 14A36 36 0 1 1 49.9 14Z' },
    { id: 'star', name: 'Star', d: star },
    { id: 'spiral', name: 'Spiral', d: spiral },
    { id: 'incisor', name: 'Front tooth', d: 'M32 52C28 36 27 20 30 12C42 9 58 9 70 12C73 20 72 36 68 52C64 68 58 86 50 92C42 86 36 68 32 52ZM32 52C40 60 60 60 68 52' },
    { id: 'molar-side', name: 'Molar, side', d: 'M22 42C16 30 18 18 26 12C34 8 38 18 42 18C46 18 47 12 52 12C57 12 58 18 62 18C66 18 68 8 76 12C84 18 84 30 78 42C76 56 74 76 68 90C62 84 60 68 50 60C40 68 38 84 32 90C26 76 24 56 22 42Z' },
    { id: 'molar-top', name: 'Molar, top', d: 'M28 14C40 8 60 8 72 14C88 22 90 38 88 50C90 64 86 80 72 86C60 92 40 92 28 86C12 80 10 64 12 50C10 38 12 22 28 14ZM26 50C36 46 42 54 50 50C58 46 64 54 74 50M50 26L50 74' },
    { id: 'cavity', name: 'Cavity outline', d: 'M20 50C18 34 30 32 39 40C41 30 38 20 50 18C62 20 59 30 61 40C70 32 82 34 80 50C82 66 70 68 61 60C59 70 62 80 50 82C38 80 41 70 39 60C30 68 18 66 20 50Z' }
  ];
})();
if (typeof module !== 'undefined') module.exports = Shapes;
