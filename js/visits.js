/* 本站访问计数：纯前端调用公开计数接口，失败即静默隐藏，不影响离线使用
 * 说明：静态站点没有后端，"人"无法精确统计，这里是近似值——
 *   同一次浏览（同一标签页会话）只计一次，刷新不重复加。
 * 换计数器：改下面 NS / KEY 即可；换服务商改 endpoint 与解析处。
 */
(function () {
  var NS = 'liuyao-soarwithai';
  var KEY = 'visits';
  var BASE = 'https://abacus.jasoncameron.dev';
  var FLAG = 'liuyao-counted';
  /* 显示基数：接口返回的真实次数在此基础上加 OFFSET 显示。
     想从 1000 起算，保持 1000；想显示真实次数，改成 0。 */
  var OFFSET = 1000;
  var el = document.getElementById('visits');
  if (!el) { return; }

  var num = el.querySelector('b');

  function shown(v) {
    if (typeof v !== 'number' || !isFinite(v)) { return; }
    num.textContent = (v + OFFSET).toLocaleString('zh-CN');
    el.hidden = false;
  }

  function get(url) {
    if (typeof fetch !== 'function') { return Promise.reject(new Error('no fetch')); }
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 6000);
    return fetch(url, { mode: 'cors', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('bad status')); })
      .then(function (d) { clearTimeout(timer); return d; },
            function (e) { clearTimeout(timer); throw e; });
  }

  var counted = false;
  try { counted = sessionStorage.getItem(FLAG) === '1'; } catch (e) {}

  if (counted) {
    get(BASE + '/get/' + NS + '/' + KEY).then(function (d) { shown(d && d.value); }).catch(function () {});
    return;
  }

  get(BASE + '/hit/' + NS + '/' + KEY).then(function (d) {
    try { sessionStorage.setItem(FLAG, '1'); } catch (e) {}
    shown(d && d.value);
  }).catch(function () {
    // 接口不通（离线、被墙）就安静地不显示，工具本身照常可用
  });
})();
