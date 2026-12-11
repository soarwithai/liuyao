/* ============================================================
 * 界面与交互
 * 全部本地运行：无接口请求、无 CDN、无第三方库
 * ============================================================ */
(function () {
  var ZG = window.ZG;
  var eng = ZG.engine;

  /* ---------------- 基础工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function qmark(term) {
    return '<i class="qmark" data-term="' + esc(term) + '">?</i>';
  }

  var POS_LABEL = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  var CN_NUM = ['零', '一', '两', '三', '四', '五', '六'];

  /* 取白话串讲：ZG.plain[卦序] = { j: 卦辞白话, l: [六爻白话] } */
  function plainOf(seq) {
    var p = (ZG.plain || {})[seq];
    if (!p) { return null; }
    if (typeof p === 'string') { return { j: p, l: [] }; }   // 兼容只写卦辞白话的简写
    return p;
  }

  /* 六个数 → 一段读卦导读，说明动爻、之卦、看哪一条 */
  var RULE_ONELINE = [
    '六爻皆静，直接以本卦卦辞为断',
    '一爻独动，就看本卦这一爻的爻辞',
    '两爻同动，两条爻辞都要看，以位置靠上的那一爻为主',
    '三爻动，以本卦卦辞为主，再参看之卦卦辞',
    '四爻动，就看之卦里两条没动的爻，以靠下的那一爻为主',
    '五爻动，就看之卦里唯一没动的那一爻',
    '六爻全动，乾、坤两卦看「用九」「用六」，其余各卦看之卦卦辞'
  ];

  function buildIntro(data) {
    var h = data.primary, ch = data.changed, n = data.movingIdx.length;

    var list = data.values.map(function (v, i) {
      var meta = eng.VALUE_META[v];
      return eng.lineName(i, v === 7 || v === 9) + ' ' + v + '（' + meta.name + (meta.moving ? '·动' : '') + '）';
    }).join('、');

    var s = '';

    if (n === 0) {
      s += '这一卦六爻全是静爻，没有动爻，所以只有本卦「' + h.fullName + '」，不会变出之卦。';
    } else {
      var names = data.movingIdx.map(function (i) {
        return eng.lineName(i, h.bits[i] === 1);
      }).join('、');
      s += '其中 ' + names + ' 是动爻，共' + CN_NUM[n] + '爻动；动爻由阳变阴、由阴变阳，变出来的新卦就是之卦「' + ch.fullName + '」。';
    }

    s += '按朱熹《易学启蒙》所记的通行占法，' + RULE_ONELINE[n] + '。';

    return {
      list: '六次所得（自下而上）：' + list,
      text: s,
      tip: n === 0 ? '下面先看本卦卦辞，再看卦意与场景。' : '下面先列断卦依据所取的爻辞，再是全卦原文与每条动爻。'
    };
  }
  var SCENES = [
    { key: 'none', label: '不分场景', hint: '只想通读这一卦的卦意，不落到具体事上。解读以卦辞与大象为主。' },
    { key: 'career', label: '事业', hint: '可以问：这份工作要不要接、这次竞聘有无机会、要不要换行业、合作能不能成。' },
    { key: 'wealth', label: '财运', hint: '可以问：这笔投资能不能做、这笔钱何时能回、今年进项如何。别问「我什么时候发财」这类没法验证的问题。' },
    { key: 'love', label: '感情', hint: '可以问：和这个人合不合适、这段关系还能不能走下去、要不要主动。' },
    { key: 'home', label: '家宅', hint: '可以问：搬家换房好不好、家里这段时间是否安顺、装修动工择时。' },
    { key: 'health', label: '健康', hint: '可以问：这段时间身体该注意什么、这个症状要不要去查。注意：卦象不能替代就医。' },
    { key: 'choice', label: '抉择', hint: '可以问：A 和 B 选哪个、走还是留、现在动还是再等。心里要有明确的两个选项。' }
  ];

  function sceneLabel(key) {
    for (var i = 0; i < SCENES.length; i++) {
      if (SCENES[i].key === key) { return SCENES[i].label; }
    }
    return '不分场景';
  }

  /* ---------------- 状态 ---------------- */
  var state = {
    values: [],                       // 已记录的六个数，自下而上
    coins: ['bei', 'bei', 'bei'],     // 当前这一次三枚的结果，背=阳面
    scene: 'none',
    result: null,
    yilin: null,
    yilinState: 'idle',               // idle | loading | done | fail
    settings: { tuan: true, image: true, xiang: true, pos: true, yilinPlain: true }
  };

  var LS_KEY = 'tongqian_gua_settings_v1';
  var GUIDE_KEY = 'tongqian_gua_guide_seen_v1';

  function loadSettings() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        Object.keys(state.settings).forEach(function (k) {
          if (typeof o[k] === 'boolean') { state.settings[k] = o[k]; }
        });
      }
    } catch (e) { /* 忽略隐私模式下的异常 */ }
  }
  function saveSettings() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state.settings)); } catch (e) {}
  }

  /* ---------------- 卦图绘制 ---------------- */
  /**
   * @param {Array} bits  长度 6 的数组，1 阳 0 阴 null 未定；索引 0 为初爻
   * @param {Array} moving 长度 6 的布尔数组，可省略
   * @param {Object} opts { small:Boolean, mark:Boolean }
   */
  function buildHex(bits, moving, opts) {
    opts = opts || {};
    var wrap = document.createElement('div');
    wrap.className = 'hexagram' + (opts.small ? ' small' : '');

    for (var i = 5; i >= 0; i--) {
      var yao = document.createElement('div');
      var v = bits ? bits[i] : null;
      var known = (v === 0 || v === 1);
      var yang = v === 1;

      yao.className = 'yao ' + (known ? (yang ? 'yang' : 'yin') : 'placeholder');
      if (known && moving && moving[i]) { yao.className += ' moving'; }

      if (!known) {
        var ghost = document.createElement('span');
        ghost.className = 'bar full';
        yao.appendChild(ghost);
      } else if (yang) {
        var full = document.createElement('span');
        full.className = 'bar full';
        yao.appendChild(full);
      } else {
        var a = document.createElement('span'); a.className = 'bar half';
        var b = document.createElement('span'); b.className = 'bar half';
        yao.appendChild(a); yao.appendChild(b);
      }

      if (known && moving && moving[i]) {
        var dot = document.createElement('span');
        dot.className = 'dot';
        yao.appendChild(dot);
      }
      if (opts.mark && moving && moving[i]) {
        var mk = document.createElement('span');
        mk.className = 'mark';
        mk.textContent = (yang ? '○' : '×');
        yao.appendChild(mk);
      }
      wrap.appendChild(yao);
    }
    return wrap;
  }

  /* ---------------- 起卦页 ---------------- */
  function renderCastHex() {
    var bits = [null, null, null, null, null, null];
    var moving = [false, false, false, false, false, false];
    state.values.forEach(function (v, i) {
      bits[i] = (v === 7 || v === 9) ? 1 : 0;
      moving[i] = (v === 6 || v === 9);
    });
    var box = $('#cast-hex');
    box.innerHTML = '';
    box.appendChild(buildHex(bits, moving, { mark: true }));
    $('#cast-progress').textContent = '已记 ' + state.values.length + ' / 6 爻';
  }

  function renderCoins() {
    var coins = $$('#coins .coin');
    coins.forEach(function (btn, i) {
      var f = state.coins[i];
      btn.setAttribute('data-face', f);
      btn.textContent = f === 'bei' ? '背' : '字';
    });
    renderPreview();
  }

  function renderPreview() {
    var v = eng.valueFromFaces(state.coins);
    var meta = eng.VALUE_META[v];
    var backs = state.coins.filter(function (f) { return f === 'bei'; }).length;
    var words = backs === 3 ? '三背' : backs === 2 ? '两背一字' : backs === 1 ? '一背两字' : '三字';
    var html = words + ' → <b>' + meta.name + ' ' + v + '</b>';
    if (meta.moving) { html += ' <span class="mv">动爻 ' + (v === 9 ? '○' : '×') + '</span>'; }
    html += qmark(meta.name);
    $('#cast-preview').innerHTML = html;

    var step = Math.min(state.values.length + 1, 6);
    $('#cast-step').textContent = '第 ' + step + ' 次 · ' + POS_LABEL[step - 1];
  }

  function commitCast() {
    if (state.values.length >= 6) { return; }
    state.values.push(eng.valueFromFaces(state.coins));
    state.coins = ['bei', 'bei', 'bei'];
    renderCoins();
    renderCastHex();

    var nudge = $('#cast-nudge');
    if (nudge) { nudge.hidden = true; }

    if (state.values.length === 6) {
      $('#cast-step').textContent = '六爻已成';
      setTimeout(function () { showResult(state.values.slice()); }, 380);
    }
  }

  /* ---------------- 手动录入 ---------------- */
  function buildManual() {
    var grid = $('#manual-grid');
    var html = '';
    for (var i = 0; i < 6; i++) {
      html += '<label><span class="lb">' + POS_LABEL[i] + '</span>' +
        '<select data-idx="' + i + '">' +
        '<option value="6">6</option>' +
        '<option value="7" selected>7</option>' +
        '<option value="8">8</option>' +
        '<option value="9">9</option>' +
        '</select></label>';
    }
    grid.innerHTML = html;
  }

  function readManual() {
    var vals = [];
    $$('#manual-grid select').forEach(function (s) {
      vals.push(parseInt(s.value, 10));
    });
    return vals;
  }

  /* ---------------- 结果页 ---------------- */
  function showResult(values) {
    state.result = eng.analyze(values);
    state.yilinState = 'idle';
    renderResult();
    switchScreen('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refLabel(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    if (r.kind === 'judgment') { return '卦辞'; }
    if (r.kind === 'line') { return eng.lineName(r.idx, hex.bits[r.idx] === 1); }
    if (r.kind === 'yong') { return hex.seq === 1 ? '用九' : '用六'; }
    return '';
  }

  function refBody(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    if (r.kind === 'judgment') { return hex.judgment; }
    if (r.kind === 'line') { return hex.lines[r.idx][0]; }
    if (r.kind === 'yong') { return hex.yong ? hex.yong[0] : ''; }
    return '';
  }

  function refPlain(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    var p = plainOf(hex.seq);
    if (!p) { return ''; }
    if (r.kind === 'judgment') { return p.j || ''; }
    if (r.kind === 'line' && p.l) { return p.l[r.idx] || ''; }
    return '';
  }

  function renderRefs(data) {
    return data.plan.refs.map(function (r) {
      var from = r.from === 'primary' ? '本卦' : '之卦';
      var mainTag = r.main ? '<span class="tag main-tag">为主</span>' : '';
      var pt = refPlain(r, data);
      return '<div class="ref-item' + (r.main ? ' main' : '') + '">' +
        '<div class="ref-head"><span class="tag">' + from + '</span>' +
        esc(refLabel(r, data)) + ' ' + mainTag + '</div>' +
        '<p class="ref-body">' + esc(refBody(r, data)) + '</p>' +
        (pt ? '<p class="ref-plain">白话：' + esc(pt) + '</p>' : '') +
        '</div>';
    }).join('');
  }

  function sceneText(h, key) {
    if (key === 'none') {
      return '先不分类的时候，读卦辞与大象最要紧。这一卦的自处之道是：' + h.image;
    }
    return (h.scenes && h.scenes[key]) || '此卦暂未单独写这一场景的解读，可参考卦辞与大象体会。';
  }

  function renderResult() {
    var data = state.result;
    if (!data || !data.primary) { return; }
    var h = data.primary, ch = data.changed;
    var s = state.settings;
    var multi = data.movingIdx.length;

    var html = '';

    /* 〇 免责声明：放页首，先让人看见 */
    html += '<div class="card notice-card"><p class="notice-title">请先读这一句</p>' +
      '<p class="notice-text">本工具为传统易学文化学习参考，只是古人的象喻思路，<b>不构成人生、投资、医疗决策依据</b>；有实事要定，请依常识、专业意见与实际条件判断。</p></div>';

    /* ① 总体解读：先给看得懂的白话，再给所问这一类 */
    var ph = plainOf(h.seq);
    var chPlain = ch ? plainOf(ch.seq) : null;
    html += '<div class="card plain-card"><p class="sec-title">总体解读' +
      (state.scene !== 'none' ? ' · ' + esc(sceneLabel(state.scene)) : '') + '</p>' +
      '<p class="plain-lead">' + esc(h.fullName) + '：' + esc(h.gist) + '</p>' +
      (ph && ph.j ? '<p class="plain-body">白话：' + esc(ph.j) + '</p>' : '');
    if (ch) {
      html += '<p class="plain-move">这一卦有变：走向「' + esc(ch.fullName) + '」——' + esc(ch.gist) + '。' +
        '前半看本卦的处境，后半看之卦的出路，中间的转折就是那些动爻。' +
        (chPlain && chPlain.j ? '之卦的意思，说白了是：' + esc(chPlain.j) : '') + '</p>';
    }
    html += '<div class="scene-block"><p class="scene-label">就你问的「' + esc(sceneLabel(state.scene)) + '」</p>' +
      '<p class="scene-text">' + esc(sceneText(h, state.scene)) + '</p></div>';
    html += '<p class="plain-foot">下面几块是卦的原文与取用规矩，想深究再看。</p></div>';

    /* ② 卦图与卦名 */
    html += '<div class="card result-head">' +
      '<div class="hex-col"><div id="hex-primary"></div></div>' +
      '<div class="head-body">' +
      '<p class="hex-name">' + esc(h.fullName) + '</p>' +
      '<p class="hex-sub">第 ' + h.seq + ' 卦 · ' + esc(h.notation) + '</p>' +
      '<div class="badges"><span class="badge">' + esc(data.plan.tag) + '</span>' +
      (multi ? '<span class="badge gold">' + data.movingIdx.map(function (i) {
        return eng.lineName(i, h.bits[i] === 1);
      }).join('、') + ' 动</span>' : '') + '</div>' +
      (ch ? '<div class="changed-row"><div class="changed-info">' +
        '<div class="t">之卦</div>' +
        '<div class="n">' + esc(ch.fullName) + '</div>' +
        '<div class="t">第 ' + ch.seq + ' 卦</div>' +
        '<div class="t">' + esc(ch.notation) + '</div></div>' +
        '<div id="hex-changed"></div></div>' : '') +
      '</div></div>';

    /* ③ 这次怎么读：六个数 → 动爻 / 之卦 / 看哪一条 */
    var intro = buildIntro(data);
    html += '<div class="card intro-card"><p class="sec-title">这次怎么读</p>' +
      '<p class="intro-list">' + esc(intro.list) + '</p>' +
      '<p class="intro-text">' + esc(intro.text) + '</p>' +
      '<p class="intro-tip">' + esc(intro.tip) + '</p></div>';

    /* ④ 断卦取用 */
    html += '<div class="card"><p class="sec-title">断卦取用 ' + qmark('动爻') + '</p>' +
      '<p class="rule-text">' + esc(data.plan.text) + '</p>' +
      renderRefs(data) + '</div>';

    /* ⑤ 原文 */
    html += '<div class="card"><p class="sec-title">本卦原文</p>' +
      '<p class="judgment-text">' + esc(h.judgment) + '</p>' +
      (ph && ph.j ? '<p class="plain-text">白话：' + esc(ph.j) + '</p>' : '');
    if (s.tuan) {
      html += '<details class="fold"><summary>彖传 ' + qmark('彖') + '</summary><p>' + esc(h.tuan) + '</p></details>';
    }
    if (s.image) {
      html += '<details class="fold"><summary>大象传 ' + qmark('大象') + '</summary><p>' + esc(h.image) + '</p></details>';
    }
    html += '</div>';

    /* ⑥ 动爻 */
    if (multi) {
      html += '<div class="card"><p class="sec-title">动爻 · 自初爻至上爻</p>';
      data.movingIdx.forEach(function (i) {
        var yang = h.bits[i] === 1;
        var line = h.lines[i];
        html += '<div class="line-item">' +
          '<div class="line-head"><span class="line-name">' + esc(eng.lineName(i, yang)) + '</span>' +
          '<span class="line-pos">' + POS_LABEL[i] + ' · ' +
          (i <= 1 ? '内卦' : i >= 3 ? '外卦' : '交界') + '</span></div>' +
          '<p class="line-text">' + esc(line[0]) + '</p>' +
          ((ph && ph.l && ph.l[i]) ? '<p class="line-plain">白话：' + esc(ph.l[i]) + '</p>' : '') +
          (s.xiang ? '<p class="line-xiang">象曰：' + esc(line[1]) + '</p>' : '') +
          (s.pos ? '<p class="line-hint">' + esc(ZG.POSITION_HINTS[i]) + '</p>' : '') +
          '</div>';
      });
      html += '</div>';
    }

    /* ⑦ 焦氏易林（按需加载） */
    html += '<div class="card"><p class="sec-title">附加参考</p>' +
      '<button class="btn ghost yilin-btn" id="btn-yilin" type="button">查看焦氏易林参考</button>' +
      '<div class="yilin-box" id="yilin-box"></div></div>';

    /* 版本与白话来源说明 */
    html += '<div class="card"><p class="sec-title">版本与白话说明</p>' +
      '<p class="note-text">经文文字依<b>通行本</b>（王弼注、孔颖达疏《周易正义》，即《十三经注疏》本），卦序亦用通行本卦序，彖、象取《易传》。' +
      '白话是本工具自撰的现代汉语串讲，义理脉络参照朱熹《周易本义》与程颐《伊川易传》的读法，<b>不是任何一家译本的照抄</b>；遇异文以通行本为准。' +
      '焦氏易林文字依道藏本《易林》，只收录已校过的条目。</p></div>';

    $('#result-body').innerHTML = html;

    /* 插入卦图 */
    $('#hex-primary').appendChild(buildHex(h.bits, data.moving, { mark: true }));
    if (ch && $('#hex-changed')) {
      var changedMoving = data.bits.map(function (b, i) { return data.moving[i] ? 1 : 0; });
      $('#hex-changed').appendChild(buildHex(ch.bits, null, { small: true }));
    }

    /* 事件绑定 */
    var yBtn = $('#btn-yilin');
    if (yBtn) { yBtn.addEventListener('click', toggleYilin); }
  }

  /* ---------------- 焦氏易林：点击后才读取本地 JSON ---------------- */
  function toggleYilin() {
    var box = $('#yilin-box');
    var data = state.result;

    if (box.classList.contains('show') && state.yilinState === 'done') {
      box.classList.remove('show');
      return;
    }
    box.classList.add('show');

    if (state.yilinState === 'loading') { return; }

    var seqA = data.primary.seq;
    var seqB = data.changed ? data.changed.seq : data.primary.seq;
    var key = seqA + '_' + seqB;
    var title = data.primary.fullName + (data.changed ? ' → ' + data.changed.fullName : '（静卦，无之卦）');

    function paint(text) {
      var plainMap = (state.yilin && state.yilin._plain) || {};
      var pt = plainMap[key] || '';
      var showPt = pt && (state.settings.yilinPlain !== false);
      box.innerHTML = '<div class="yl-head">焦氏易林 · ' + esc(title) + '</div>' +
        (text
          ? '<p class="yl-text">' + esc(text) + '</p>' +
            (showPt ? '<p class="yl-plain">白话大意：' + esc(pt) + '</p>' : '') +
            '<p class="yl-src">林辞以《焦氏易林》校定文本为主，与尚秉和《焦氏易林注》点校本、道藏本、《图解焦氏易林》互校；白话出《图解焦氏易林》提要，机器整理，仅供理解。易林为附加参考，不参与主断。</p>'
          : '<p class="yl-empty">这一条林辞尚未收录。可在 <code>data/yilin.json</code> 里按「' +
            esc(key) + '」为键补上原文，刷新后即可显示。</p>');
    }

    if (state.yilinState === 'done') {
      paint(state.yilin ? state.yilin[key] : '');
      return;
    }

    state.yilinState = 'loading';
    box.innerHTML = '<div class="yl-head">焦氏易林</div><p class="yl-empty">正在读取本地林辞……</p>';

    fetch('data/yilin.json', { cache: 'force-cache' })
      .then(function (res) {
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return res.json();
      })
      .then(function (json) {
        state.yilin = json || {};
        state.yilinState = 'done';
        paint(state.yilin[key] || '');
      })
      .catch(function () {
        state.yilinState = 'fail';
        box.innerHTML = '<div class="yl-head">焦氏易林</div>' +
          '<p class="yl-empty">本地林辞读取失败。若你是直接双击打开的 index.html，浏览器会限制读取本地 JSON；' +
          '请用本地服务器预览（如 <code>python3 -m http.server</code>）或部署到 GitHub Pages 后再试。' +
          '易林为附加参考，不影响上面的周易经文解读。</p>';
      });
  }

  /* ---------------- 保存结果图（纯前端 SVG → PNG） ---------------- */
  function wrapText(str, fontSize, maxWidth) {
    var per = Math.max(1, Math.floor(maxWidth / fontSize));
    var NO_HEAD = '，。、；：？！）」』】”’％%';   // 不允许出现在行首的标点
    var out = [], i = 0;
    while (i < str.length) {
      var line = str.slice(i, i + per);
      i += per;
      while (i < str.length && NO_HEAD.indexOf(str.charAt(i)) >= 0) {
        line += str.charAt(i); i++;
      }
      out.push(line);
    }
    return out;
  }

  function buildSvg() {
    var data = state.result;
    var h = data.primary, ch = data.changed;
    var ph = plainOf(h.seq);
    var W = 750, PAD = 56, INNER = W - PAD * 2;
    var parts = [];
    var y = 0;

    function text(str, x, size, color, opts) {
      opts = opts || {};
      return '<text x="' + x + '" y="' + opts.y + '" font-size="' + size +
        '" fill="' + color + '" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif"' +
        (opts.weight ? ' font-weight="' + opts.weight + '"' : '') +
        (opts.anchor ? ' text-anchor="' + opts.anchor + '"' : '') +
        (opts.spacing ? ' letter-spacing="' + opts.spacing + '"' : '') + '>' + esc(str) + '</text>';
    }

    y = 74;
    parts.push(text('铜钱卦 · 起卦结果', PAD, 24, '#a8823c', { y: y, spacing: 2 }));
    y += 44;

    /* 卦名 */
    parts.push(text(h.fullName, PAD, 40, '#2c2a26', { y: y, weight: 600, spacing: 3 }));
    y += 30;
    parts.push(text('第 ' + h.seq + ' 卦 · ' + h.notation + ' · ' + data.plan.tag, PAD, 20, '#6b655c', { y: y }));
    y += 40;

    /* 卦图（右侧） */
    var hy = y;
    var barW = 190, barH = 16, gap = 22;
    for (var i = 5; i >= 0; i--) {
      var yang = h.bits[i] === 1;
      var yy = hy + (5 - i) * (barH + gap);
      if (yang) {
        parts.push('<rect x="' + (W - PAD - barW) + '" y="' + yy + '" width="' + barW +
          '" height="' + barH + '" rx="3" fill="' + (data.moving[i] ? '#b03a2e' : '#2c2a26') + '"/>');
      } else {
        var halfW = (barW - 20) / 2;
        parts.push('<rect x="' + (W - PAD - barW) + '" y="' + yy + '" width="' + halfW +
          '" height="' + barH + '" rx="3" fill="' + (data.moving[i] ? '#b03a2e' : '#2c2a26') + '"/>');
        parts.push('<rect x="' + (W - PAD - halfW) + '" y="' + yy + '" width="' + halfW +
          '" height="' + barH + '" rx="3" fill="' + (data.moving[i] ? '#b03a2e' : '#2c2a26') + '"/>');
      }
      if (data.moving[i]) {
        parts.push('<circle cx="' + (W - PAD + 14) + '" cy="' + (yy + barH / 2) + '" r="5" fill="#b03a2e"/>');
      }
    }
    var hexBlockH = 6 * (barH + gap);

    /* 左侧文字：总纲 */
    var tx = PAD, tw = INNER - 240;
    var gistLines = wrapText(h.gist, 24, tw);
    gistLines.forEach(function (ln) {
      parts.push(text(ln, tx, 24, '#2c2a26', { y: hy + 22 }));
      hy += 38;
    });

    if (data.movingIdx.length) {
      hy += 4;
      parts.push(text('动爻：' + data.movingIdx.map(function (idx) {
        return eng.lineName(idx, h.bits[idx] === 1);
      }).join('、'), tx, 20, '#b03a2e', { y: hy + 18 }));
      hy += 34;
    }

    y = Math.max(hy, y + hexBlockH + 10) + 24;

    /* 分隔线 */
    parts.push('<line x1="' + PAD + '" y1="' + y + '" x2="' + (W - PAD) + '" y2="' + y +
      '" stroke="#e3ddd0" stroke-width="1"/>');
    y += 42;

    /* 之卦 */
    if (ch) {
      parts.push(text('之卦：' + ch.fullName + '（第 ' + ch.seq + ' 卦）', PAD, 24, '#2c2a26', { y: y }));
      y += 42;
    }

    /* 这次怎么读：动爻 / 之卦 / 看哪一条 */
    var iv = buildIntro(data);
    parts.push(text('这次怎么读', PAD, 20, '#a8823c', { y: y, weight: 600 }));
    y += 30;
    wrapText(iv.text, 19, INNER).forEach(function (ln) {
      parts.push(text(ln, PAD, 19, '#4a463f', { y: y }));
      y += 30;
    });
    y += 10;

    /* 断卦取用 */
    parts.push(text('断卦取用', PAD, 20, '#a8823c', { y: y, weight: 600 }));
    y += 30;
    wrapText(data.plan.text, 19, INNER).forEach(function (ln) {
      parts.push(text(ln, PAD, 19, '#4a463f', { y: y }));
      y += 30;
    });
    y += 8;

    /* 取用爻辞（最多两条，避免过长） */
    data.plan.refs.slice(0, 2).forEach(function (r) {
      var from = r.from === 'primary' ? '本卦' : '之卦';
      parts.push(text(from + ' · ' + refLabel(r, data), PAD, 19, '#a8823c', { y: y }));
      y += 28;
      wrapText(refBody(r, data), 21, INNER).forEach(function (ln) {
        parts.push(text(ln, PAD, 21, '#2c2a26', { y: y }));
        y += 32;
      });
      var rp = refPlain(r, data);
      if (rp) {
        y += 2;
        wrapText('白话：' + rp, 20, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 18, '#6b6459', { y: y }));
          y += 28;
        });
      }
      y += 10;
    });

    /* 本卦卦辞（取用里已经列过卦辞就不再重复） */
    var shownJudgment = data.plan.refs.slice(0, 2).some(function (r) {
      return r.from === 'primary' && r.kind === 'judgment';
    });
    if (!shownJudgment) {
    y += 6;
    parts.push(text('本卦卦辞', PAD, 20, '#a8823c', { y: y, weight: 600 }));
    y += 30;
    wrapText(h.judgment, 21, INNER).forEach(function (ln) {
      parts.push(text(ln, PAD, 21, '#2c2a26', { y: y }));
      y += 32;
    });
    if (ph && ph.j) {
      y += 2;
      wrapText('白话：' + ph.j, 20, INNER).forEach(function (ln) {
        parts.push(text(ln, PAD, 18, '#6b6459', { y: y }));
        y += 28;
      });
    }
    }

    /* 页脚 */
    y += 30;
    parts.push('<line x1="' + PAD + '" y1="' + y + '" x2="' + (W - PAD) + '" y2="' + y +
      '" stroke="#e3ddd0" stroke-width="1"/>');
    y += 30;
    wrapText('本工具为传统易学文化学习参考，仅古人象喻思想，不构成人生、投资、医疗决策依据。', 15, INNER)
      .forEach(function (ln) {
        parts.push(text(ln, PAD, 15, '#9a938a', { y: y }));
        y += 24;
      });

    var H = y + 30;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
      '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<rect width="' + W + '" height="' + H + '" fill="#fffdf8"/>' +
      parts.join('') + '</svg>';

    return { svg: svg, w: W, h: H };
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function saveShot() {
    if (!state.result) { return; }
    var built = buildSvg();
    var img = new Image();
    img.onload = function () {
      var scale = 2;
      var canvas = document.createElement('canvas');
      canvas.width = built.w * scale;
      canvas.height = built.h * scale;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      var name = '铜钱卦-' + state.result.primary.fullName + '.png';
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) { download(blob, name); }
        }, 'image/png');
      } else {
        var dataUrl = canvas.toDataURL('image/png');
        var a = document.createElement('a');
        a.href = dataUrl; a.download = name;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      }
    };
    img.onerror = function () {
      /* 部分浏览器不支持 SVG 转图，退化为下载 SVG 文件 */
      var blob = new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' });
      download(blob, '铜钱卦-' + state.result.primary.fullName + '.svg');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(built.svg);
  }

  /* ---------------- 页面切换 ---------------- */
  function switchScreen(name) {
    $$('.screen').forEach(function (el) {
      el.classList.toggle('active', el.id === 'screen-' + name);
    });
  }

  function resetAll() {
    state.values = [];
    state.coins = ['bei', 'bei', 'bei'];
    state.result = null;
    state.yilinState = 'idle';
    renderCoins();
    renderCastHex();
    switchScreen('start');
  }

  /* ---------------- 设置面板 / 术语弹窗 ---------------- */
  function openSheet() {
    $('#opt-tuan').checked = state.settings.tuan;
    $('#opt-image').checked = state.settings.image;
    $('#opt-xiang').checked = state.settings.xiang;
    $('#opt-pos').checked = state.settings.pos;
    $('#mask').classList.add('show');
    $('#sheet-settings').classList.add('show');
  }
  function closeSheet() {
    $('#mask').classList.remove('show');
    $('#sheet-settings').classList.remove('show');
  }

  function showTip(term) {
    var body = ZG.GLOSSARY[term];
    if (!body) { return; }
    $('#tip-title').textContent = term;
    $('#tip-body').textContent = body;
    $('#mask').classList.add('show');
    $('#tip-modal').classList.add('show');
  }
  function closeTip() {
    $('#mask').classList.remove('show');
    $('#tip-modal').classList.remove('show');
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    loadSettings();
    eng.buildIndex();
    buildManual();
    renderCoins();
    renderCastHex();

    /* 硬币点击：字 ⇄ 背 */
    $$('#coins .coin').forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        state.coins[i] = state.coins[i] === 'bei' ? 'zi' : 'bei';
        renderCoins();
        var nudge = $('#cast-nudge');
        if (nudge) { nudge.hidden = false; }
      });
    });

    $('#btn-confirm').addEventListener('click', commitCast);

    $('#btn-clear').addEventListener('click', function () {
      state.coins = ['bei', 'bei', 'bei'];
      renderCoins();
    });

    /* 首页：类别选择 + 进入摇卦 / 手动录入 */
    function paintStartScenes() {
      $$('#start-scenes .chip').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-scene') === state.scene);
      });
      for (var i = 0; i < SCENES.length; i++) {
        if (SCENES[i].key === state.scene) { $('#start-scene-hint').textContent = SCENES[i].hint; }
      }
    }
    $$('#start-scenes .chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.scene = btn.getAttribute('data-scene');
        paintStartScenes();
      });
    });
    paintStartScenes();

    /* 首次使用须知：看没看过记在本地，之后直接进首页 */
    function markGuideSeen() {
      try { localStorage.setItem(GUIDE_KEY, '1'); } catch (e) {}
    }
    $('#btn-guide-done').addEventListener('click', function () { markGuideSeen(); switchScreen('start'); });
    $('#btn-guide-skip').addEventListener('click', function () { markGuideSeen(); switchScreen('start'); });
    $('#btn-open-guide').addEventListener('click', function () { switchScreen('guide'); });

    var guideSeen = false;
    try { guideSeen = localStorage.getItem(GUIDE_KEY) === '1'; } catch (e) {}
    switchScreen(guideSeen ? 'start' : 'guide');

    $('#btn-start-cast').addEventListener('click', function () { switchScreen('cast'); });
    $('#btn-start-manual').addEventListener('click', function () { switchScreen('manual'); });
    $('#btn-to-start').addEventListener('click', function () { switchScreen('start'); });
    $('#btn-back-start').addEventListener('click', function () { switchScreen('start'); });
    $('#btn-back-cast').addEventListener('click', function () { switchScreen('cast'); });

    $('#btn-manual-go').addEventListener('click', function () {
      showResult(readManual());
    });

    $('#btn-restart').addEventListener('click', resetAll);
    $('#btn-save').addEventListener('click', saveShot);

    /* 设置 */
    $('#btn-settings').addEventListener('click', openSheet);
    var ylPlainEl = $('#opt-yilin-plain');
    if (ylPlainEl) {
      ylPlainEl.addEventListener('change', function () {
        state.settings.yilinPlain = ylPlainEl.checked;
        saveSettings();
        if (state.result && state.yilinState === 'done' &&
            $('#yilin-box').classList.contains('show')) {
          var seqA = state.result.primary.seq;
          var seqB = state.result.changed ? state.result.changed.seq : seqA;
          var kk = seqA + '_' + seqB;
          var pMap = state.yilin._plain || {};
          var box = $('#yilin-box');
          var kids = box.querySelector('.yl-plain');
          if (ylPlainEl.checked && pMap[kk] && !kids) {
            box.insertAdjacentHTML('beforeend', '<p class="yl-plain">白话大意：' + esc(pMap[kk]) + '</p>');
          } else if (!ylPlainEl.checked && kids) {
            kids.parentNode.removeChild(kids);
          }
        }
      });
    }

    ['tuan', 'image', 'xiang', 'pos'].forEach(function (k) {
      var el = $('#opt-' + k);
      el.addEventListener('change', function () {
        state.settings[k] = el.checked;
        saveSettings();
        if (state.result) { renderResult(); }
      });
    });

    $('#mask').addEventListener('click', function () { closeSheet(); closeTip(); });
    $('#tip-close').addEventListener('click', closeTip);

    /* 术语弹窗（事件委托，覆盖动态内容） */
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('qmark')) {
        e.stopPropagation();
        showTip(t.getAttribute('data-term'));
      }
    });

    /* 键盘左右键快速切硬币，方便桌面端体验 */
    document.addEventListener('keydown', function (e) {
      if (!$('#screen-cast').classList.contains('active')) { return; }
      if (e.key === 'Enter') { commitCast(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
