var fs = require('fs'), vm = require('vm');
var ctx = { window: {} }; ctx.window.ZG = ctx.ZG = ctx.window.ZG; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('/Users/patrick/Desktop/liuyao/js/data/yilin-sense.js', 'utf8'), ctx);
var d = JSON.parse(fs.readFileSync('/Users/patrick/Desktop/liuyao/data/yilin.json', 'utf8'));
var E = Object.keys(d).filter(function (k) { return k[0] !== '_'; }).map(function (k) { return d[k]; });
var out = E.map(function (v) { return ctx.ZG.yilinTheme(v) + '|' + ctx.ZG.yilinTone(v); });
var NL = String.fromCharCode(10);
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log('saved', out.length);
} else {
  var A = JSON.parse(fs.readFileSync('/tmp/zgtest/yl_before.json', 'utf8')), ch = [];
  E.forEach(function (v, i) { if (A[i].split('|')[0] !== out[i].split('|')[0]) ch.push([v, A[i], out[i]]); });
  console.log('changed', ch.length, 'of', E.length);
  var th = {}; out.forEach(function (o) { var k = o.split('|')[0] || '(无)'; th[k] = (th[k] || 0) + 1; }); console.log(th);
  var st = +process.argv[3] || 0;
  ch.slice(st, st + 45).forEach(function (c) {
    console.log('* ' + c[0] + NL + '    ' + c[1] + ' -> ' + c[2] + ' | ' + ctx.ZG.yilinSense(c[0], 'no').slice(0, 30));
  });
}
