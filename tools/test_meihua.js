/* 梅花体用计算的快速验证：node tools/test_meihua.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = {};
sandbox.window = sandbox;
sandbox.console = console;
vm.createContext(sandbox);
[
  'js/data/trigrams.js',
  'js/data/cat-base.js',
  'js/data/hexagrams-a.js',
  'js/data/hexagrams-b.js',
  'js/engine.js'
].forEach(rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel }));
const ZG = sandbox.ZG;
ZG.engine.buildIndex();

function show(name, vals, cat) {
  const r = ZG.engine.analyze(vals);
  const m = ZG.engine.meihuaAnalyze(r, cat || 'we');
  console.log('【' + name + '】 本卦=' + r.primary.fullName + (r.changed ? ' 变=' + r.changed.fullName : ''));
  console.log('  体=' + m.ti + '(' + m.tiWx + ') 用=' + m.yong + '(' + m.yongWx + ') 判定=' + m.verdict + ' / ' + m.title);
  console.log('  互卦：上=' + (m.hu && m.hu.upper) + ' 下=' + (m.hu && m.hu.lower));
  console.log('  ' + m.text);
  console.log();
}

show('乾·全7静卦', [7, 7, 7, 7, 7, 7]);
show('乾·初爻9（下卦动）', [9, 7, 7, 7, 7, 7]);
show('乾·全9全动', [9, 9, 9, 9, 9, 9]);
/* 泰卦：下乾(阳)上坤(阴)，静值 [7,7,7,8,8,8] */
show('泰·初爻9（下卦动，体坤土用乾金，土生金=泄气）', [9, 7, 7, 8, 8, 8]);
show('泰·四爻6（上卦动，体乾金用坤土，土生金=用来生体）', [7, 7, 7, 6, 8, 8]);
show('泰·二四动（上下各一=互见）', [7, 9, 7, 6, 8, 8]);
/* 师卦：下坎 bits[0,1,0]、上坤，静值 [8,7,8,8,8,8]；初爻动下坎，体坤土用坎水，土克水=体克用 */
show('师·初爻6（体坤土用坎水，土克水=体克用）', [6, 7, 8, 8, 8, 8]);
