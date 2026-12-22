/* 本站起卦计数：只在点击「开始摇铜钱卦」时加一，统计的是实际起卦的次数，不是浏览次数
 * 说明：静态站点没有后端，"次数"是接口给的近似值——
 *   每点一次开始摇卦记一次；打开页面只读取、不计数。
 * 换计数器：改下面 NS / KEY 即可；换服务商改 endpoint。
 * 接口不通就静默不显示，不影响起卦。
 */
(function () {
  var NS = 'liuyao-soarwithai';
  var KEY = 'casts';
  var BASE = 'https://abacus.jasoncameron.dev';
  /* 显示基数：接口返回的真实次数加 OFFSET 显示。想显示真实次数改成 0。 */
  var OFFSET = 1000;

  var el = document.getElementById('visits');
  var num = el && el.querySelector('b');

  function shown(v) {
    if (!num || typeof v !== 'number' || !isFinite(v)) { return; }
    num.textContent = (v + OFFSET).toLocaleString('zh-CN');
    el.hidden = false;
  }

  function req(url) {
    if (typeof fetch !== 'function') { return Promise.reject(new Error('no fetch')); }
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 6000);
    return fetch(url, { mode: 'cors', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (r.status === 404) { return { value: 0 }; }   // 计数键还没被创建，按 0 算
        return r.ok ? r.json() : Promise.reject(new Error('bad status'));
      })
      .then(function (d) { clearTimeout(timer); return d; },
            function (e) { clearTimeout(timer); throw e; });
  }

  /* 打开页面：只读当前次数，不计数 */
  req(BASE + '/get/' + NS + '/' + KEY).then(function (d) { shown(d && d.value); }).catch(function () {});

  /* 点击「开始摇铜钱卦」：计一次 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.id === 'btn-go-cast') { break; }
      t = t.parentNode;
    }
    if (!t || t === document) { return; }
    req(BASE + '/hit/' + NS + '/' + KEY).then(function (d) { shown(d && d.value); }).catch(function () {});
  }, true);
})();
