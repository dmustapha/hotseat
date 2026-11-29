// WCAG 2.x contrast for the text/background pairs Hot Seat actually uses. Run: node docs/contrast-check.mjs
// Tokens are copied from src/index.css (dark :root and :root[data-theme='paper']). Translucent fills are composited over their base first.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const over = (fg, a, bg) => fg.map((c, i) => c * a + bg[i] * (1 - a));
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const L = (r) => 0.2126 * lin(r[0]) + 0.7152 * lin(r[1]) + 0.0722 * lin(r[2]);
const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const themes = {
  dark: { bg: '#12100d', s1: '#1b1612', s2: '#251e18', s3: '#30271f', hov: '#3a3025', ink: '#f4ebde', ink2: '#b9ab98', amber: '#e8a93a', amberFill: '#e8a93a', amberInk: '#1b1206', green: '#79c97d', red: '#f59a92', cloud: '#82b6ff', soft: { green: [[121, 201, 125], 0.13], red: [[238, 122, 114], 0.13], cloud: [[130, 182, 255], 0.13], amber: [[232, 169, 58], 0.14] } },
  paper: { bg: '#f5efe3', s1: '#fbf8f1', s2: '#fffdf8', s3: '#e9dfcc', hov: '#ddd1ba', ink: '#241d14', ink2: '#5a4d3d', amber: '#7a4a00', amberFill: '#e8a93a', amberInk: '#1b1206', green: '#19601f', red: '#9e2018', cloud: '#174f98', soft: { green: [[25, 96, 31], 0.12], red: [[158, 32, 24], 0.1], cloud: [[23, 79, 152], 0.1], amber: [[122, 74, 0], 0.12] } },
};
let min = { r: 99, row: '' };
for (const [name, t] of Object.entries(themes)) {
  const rows = [];
  const add = (label, fg, bg) => { const r = ratio(fg, bg); rows.push([label, r]); if (r < min.r) min = { r, row: `${name}: ${label}` }; };
  for (const s of ['bg', 's1', 's2', 's3']) { add(`ink on ${s}`, hex(t.ink), hex(t[s])); add(`ink-2 on ${s}`, hex(t.ink2), hex(t[s])); add(`amber on ${s}`, hex(t.amber), hex(t[s])); }
  add('ink-2 on hover surface', hex(t.ink2), hex(t.hov));
  add('amber-ink on amber-fill (primary button)', hex(t.amberInk), hex(t.amberFill));
  for (const k of ['green', 'red', 'cloud', 'amber']) {
    const [c, a] = t.soft[k];
    add(`${k} chip on ${k}-soft over surface-3`, hex(t[k]), over(c, a, hex(t.s3)));
    add(`${k} chip on ${k}-soft over surface-2`, hex(t[k]), over(c, a, hex(t.s2)));
  }
  console.log(`\n## ${name}`); for (const [l, r] of rows) console.log(`${r.toFixed(2).padStart(6)}  ${r >= 7 ? 'AAA' : r >= 4.5 ? 'AA ' : 'FAIL'}  ${l}`);
}
console.log(`\nMIN ${min.r.toFixed(2)} (${min.row})`);
