/* ============================================================
 * 数据覆盖检查：在 node 里模拟浏览器，加载全部数据文件，
 * 统计 64 卦、整卦/逐爻白话、通用解读、类别短评等的覆盖率。
 * 运行：node tools/check_coverage.js
 * ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = {};
sandbox.window = sandbox;
sandbox.console = console;
vm.createContext(sandbox);

function load(rel) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInContext(code, sandbox, { filename: rel });
}

const dataFiles = [
  'js/data/trigrams.js',
  'js/data/hexagrams-a.js',
  'js/data/hexagrams-b.js',
  'js/data/plain-a.js',
  'js/data/plain-b.js',
  'js/data/yong-plain.js',
  'js/data/wording.js',
  'js/data/wording-scenes.js',
  'js/data/yilin-sense.js',
  'js/data/readings.js',
  'js/data/line-readings-1.js',
  'js/data/line-readings-2.js',
  'js/data/line-readings-3.js',
  'js/data/line-readings-4.js',
  'js/data/line-scenes-1.js',
  'js/data/line-scenes-2.js',
  'js/data/line-scenes-3.js'
];
dataFiles.forEach(load);

const ZG = sandbox.ZG;
const seqs = ZG.hexagrams.map(h => h.seq).sort((a, b) => a - b);
console.log('卦数：', ZG.hexagrams.length);
const missingSeq = [];
for (let i = 1; i <= 64; i++) { if (!seqs.includes(i)) missingSeq.push(i); }
console.log('缺卦序：', missingSeq.length ? missingSeq : '无');

function countKeys(obj) { return obj ? Object.keys(obj).length : 0; }

console.log('\n--- 通用解读（不分类） ---');
console.log('readings 整卦详解覆盖：', countKeys(ZG.readings), '/64');
console.log('lineReadings 逐爻详解覆盖卦数：', countKeys(ZG.lineReadings));
let lineTotal = 0;
Object.values(ZG.lineReadings || {}).forEach(arr => { lineTotal += (arr || []).filter(Boolean).length; });
console.log('lineReadings 逐爻条数：', lineTotal, '/384');

console.log('\n--- 类别短评（每类一句） ---');
console.log('scenesPlain 覆盖卦数：', countKeys(ZG.scenesPlain));
const CATS = ['ce', 'we', 'lo', 'ho', 'he', 'ch'];
CATS.forEach(c => {
  const n = Object.values(ZG.scenesPlain || {}).filter(o => o && o[c]).length;
  console.log('  ' + c + '：', n, '/64');
});

console.log('\n--- 逐爻类别短评 LINE_SCENES ---');
console.log('LINE_SCENES 覆盖卦数：', countKeys(ZG.LINE_SCENES));
console.log('LINE_MOODS 覆盖卦数：', countKeys(ZG.LINE_MOODS));

console.log('\n--- 白话 plain ---');
console.log('plain 覆盖卦数：', countKeys(ZG.plain));
let plainLines = 0;
Object.values(ZG.plain || {}).forEach(p => { if (p && p.l) plainLines += p.l.filter(Boolean).length; });
console.log('plain 爻白话条数：', plainLines, '/384');

console.log('\n--- 卦名/卦象字段完整性 ---');
const bad = [];
ZG.hexagrams.forEach(h => {
  if (!h.judgment || !h.image || !h.lines || h.lines.length !== 6) bad.push(h.seq);
});
console.log('字段缺失卦：', bad.length ? bad : '无');
