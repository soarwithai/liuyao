/* 导出 64 卦速览（markdown），供撰写分类解读时核对：node tools/hex_overview.js > tools/hex_overview.md */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = {};
sandbox.window = sandbox;
sandbox.console = console;
vm.createContext(sandbox);
['js/data/trigrams.js', 'js/data/hexagrams-a.js', 'js/data/hexagrams-b.js']
  .forEach(rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel }));
const ZG = sandbox.ZG;
const lines = [];
ZG.hexagrams.forEach(h => {
  lines.push('## ' + h.seq + '. ' + h.name + '（' + ZG.TRIGRAM_IMG[h.upper] + ZG.TRIGRAM_IMG[h.lower] + h.name + '） ' + h.upper + '上' + h.lower + '下');
  lines.push('- 卦辞：' + h.judgment);
  lines.push('- 大象：' + h.image);
  lines.push('- gist：' + h.gist);
  const nm = ['初', '二', '三', '四', '五', '上'];
  h.lines.forEach((l, i) => lines.push('  - ' + nm[i] + '：' + l[0]));
  lines.push('');
});
process.stdout.write(lines.join('\n'));
