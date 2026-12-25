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

  /* 场景短键 → 文案文件的键 */
  var SCENE_SHORT = { career: 'ce', wealth: 'we', love: 'lo', home: 'ho', health: 'he', choice: 'ch' };

  var POS_LABEL = ['第1次', '第2次', '第3次', '第4次', '第5次', '第6次'];
  var POS_WHERE = ['最下一位', '下数第二', '下数第三', '上数第三', '上数第二', '最上一位'];
  var CN_NUM = ['零', '一', '两', '三', '四', '五', '六'];
  var ORD = ['一', '二', '三', '四', '五', '六'];

  /* 取白话串讲：ZG.plain[卦序] = { j: 卦辞白话, l: [六爻白话] } */
  function plainOf(seq) {
    var p = (ZG.plain || {})[seq];
    if (!p) { return null; }
    if (typeof p === 'string') { return { j: p, l: [] }; }   // 兼容只写卦辞白话的简写
    return p;
  }

  /* 六个数 → 一段读卦导读，说明动爻、之卦、看哪一条 */
  var RULE_ONELINE = [
    '六次都没翻，就看这一整卦的话',
    '只有一处翻了，就看那一处的话',
    '两处翻了，两处的话都看，以靠上的那处为主',
    '三处翻了，先看原来这一卦，再看变出的那一卦',
    '四处翻了，看变出的卦里两处没翻的，以靠下的为主',
    '五处翻了，看变出的卦里唯一没翻的那一处',
    '六处全翻，乾、坤两卦看「用九」「用六」，其余看变出的那一卦'
  ];

  var FACE_WORDS = { 9: '三背', 8: '两背一字', 7: '一背两字', 6: '三字' };

  /* 总纲优先用口语版，缺了就退回经文数据里的那句 */
  function gistOf(h) {
    var g = (window.ZG && ZG.gists) ? ZG.gists[h.seq] : '';
    return g || h.gist;
  }

  var SCENES = [
    { key: 'career', label: '事业', hint: '可以问：这份工作要不要接、这次竞聘有无机会、要不要换行业、合作能不能成。' },
    { key: 'wealth', label: '财运', hint: '可以问：这笔投资能不能做、这笔钱何时能回、今年进项如何。别问「我什么时候发财」这类没法验证的问题。' },
    { key: 'love', label: '感情', hint: '可以问：和这个人合不合适、这段关系还能不能走下去、要不要主动。' },
    { key: 'home', label: '家宅', hint: '可以问：搬家换房好不好、家里这段时间是否安顺、装修动工择时。' },
    { key: 'health', label: '健康', hint: '可以问：这段时间身体该注意什么、这个症状要不要去查。注意：卦象不能替代就医。' },
    { key: 'exam', label: '考试名次', hint: '可以问：这次考得怎么样、能不能过、评比有没有名次、面试稳不稳。' },
    { key: 'travel', label: '出行办事', hint: '可以问：这趟出行顺不顺、赴约能不能谈成、办手续会不会白跑。' },
    { key: 'thing', label: '求物挑选', hint: '可以问：抽到的座位好不好、这个东西值不值得买、摇到的名额要不要去。' },
    { key: 'choice', label: '抉择', hint: '可以问：A 和 B 选哪个、走还是留、现在动还是再等。心里要有明确的两个选项。' },
    { key: 'none', label: '不分场景', hint: '只想通读这一卦的卦意，不落到具体事上。解读以卦辞与大象为主。' }
  ];

  /* 没有逐卦专门文案的类别，用这一套「怎么把卦套到这类事上」的通用口径兜底 */
  var GENERIC = {
    career: { focus: '工作上的事，看的是这家、这队人、这个位置跟你的气场合不合，以及现在推不推得动。', judge: '顺就趁势往前一步，把资源和人情都落到实处；偏滞就先稳住手上的活，别在这个节骨眼上硬换赛道。' },
    wealth: { focus: '钱上的事，看的是进项稳不稳、这笔钱压不压在手上、会不会被别人的节奏带着走。', judge: '卦只谈态势不谈收益数字：顺就分批、留现金；偏滞就别加杠杆，也别因为一卦就把全部身家押进去。' },
    love: { focus: '感情上的事，看的是两边是不是在一个节奏上，谁在主动、这层关系有没有在往前走。', judge: '顺就多见面、把话说明白；偏滞就先别逼对方表态，把相处的质量守住，比追问结果有用。' },
    home: { focus: '家里的事，看的是这一处气顺不顺、住的人合不合、动不动工、邻里吵不吵。', judge: '顺就按计划收拾安顿；偏滞就缓一缓，先解决漏水、采光、噪音这类实事，再谈风水吉凶。' },
    health: { focus: '身体上的事，卦只能提醒你哪一头弱、该往哪查，不能当诊断。', judge: '别拿卦替代就医：不舒服就去查，卦最多提醒你作息、情绪、劳累这几处别硬撑。' },
    exam: { focus: '考试、评比、面试这类事，看的是准备够不够、临场稳不稳、有没有意外因素。', judge: '偏弱的那一头就是短板：偏准备就补基本功，偏临场就把流程走顺（模拟一遍、证件路线都定好）。它不会告诉你分数。' },
    travel: { focus: '出行、赴约、跑手续这类事，看的是路上顺不顺、对方配不配合、会不会白跑一趟。', judge: '顺就按计划走，把时间定死；偏滞就把时间放宽、材料带齐、留一个改期的余地，别把当天排满。' },
    thing: { focus: '挑座位、抽签、买件东西这类事，卦只给倾向，给不了精确答案。它看三件：这一趟顺不顺、拿到手的和你期待差多少、要不要将就。', judge: '这卦是松是紧，全看上一句的局面：松，就安心要下来、别再反复换；紧，就留后手——早些到、看清退换规则、备一个次选。座位远近、视野好坏这种细节，卦管不到，别为难它。' },
    choice: { focus: '两个选项之间怎么选，卦看的是哪一边气顺、哪一边拖着、选了之后还有没有回头路。', judge: '别问「哪个更好」，先问「哪个我承担得起」。卦给的是倾向，最后那一步仍要你自己迈。' },
    none: { focus: '不分类时，读的是这一卦本身的处境与自处之道。', judge: '先看局势，再看自己的位置，最后看该进还是该守。' }
  };


  /* 动爻落在哪一段，用一句短话点出来 */
  var POS_STAGE = [
    '刚刚起头，根基还没扎稳',
    '内部配合的阶段，身边人的态度很要紧',
    '进退的关口，最容易卡住',
    '外部环境的阶段，对方的条件说了算',
    '主导位，关键的人和资源在这里',
    '收尾阶段，事情已见分晓'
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
    coins: [null, null, null],        // 这一次三枚的结果：null 未选 | bei 背 | zi 字
    result: null,
    yilin: null,
    yilinState: 'idle',               // idle | loading | done | fail
    category: 'ce'                   // 起卦前选的类别
  };

  var GUIDE_KEY = 'tongqian_gua_guide_seen_v1';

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
    if (opts.label) {
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label', opts.label);
    }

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
  /* 卦图给读屏软件的一句描述 */
  function hexAria(h, bits, movingIdx, prefix) {
    var s = (prefix || '') + h.fullName + '，第 ' + h.seq + ' 卦';
    if (movingIdx && movingIdx.length) {
      s += '，会变的是' + movingIdx.map(function (i) {
        return eng.lineName(i, bits[i] === 1);
      }).join('、');
    } else {
      s += '，六处都不变';
    }
    return s;
  }

  function renderCastHex() {
    var bits = [null, null, null, null, null, null];
    var moving = [false, false, false, false, false, false];
    state.values.forEach(function (v, i) {
      bits[i] = (v === 7 || v === 9) ? 1 : 0;
      moving[i] = (v === 6 || v === 9);
    });
    var box = $('#cast-hex');
    box.innerHTML = '';
    box.appendChild(buildHex(bits, moving, {
      mark: true,
      label: '已记 ' + state.values.length + ' 次，自下而上'
    }));
    $('#cast-progress').textContent = '已记 ' + state.values.length + ' / 6 次';
  }

  var FACE_TEXT = { zi: '字', bei: '背' };
  var FACE_ARIA = { zi: '字面', bei: '背面' };
  var COIN_CN = ['一', '二', '三'];
  function coinsReady() {
    return state.coins.every(function (f) { return f === 'zi' || f === 'bei'; });
  }
  function renderCoins() {
    var coins = $$('#coins .coin');
    coins.forEach(function (btn, i) {
      var f = state.coins[i];
      btn.setAttribute('data-face', f || 'none');
      btn.textContent = f ? FACE_TEXT[f] : '？';
      btn.setAttribute('aria-label', '第' + COIN_CN[i] + '枚：' +
        (f ? FACE_ARIA[f] + '，点一下切换' : '未选，点一下是字'));
    });
    renderPreview();
  }

  function renderPreview() {
    var step = Math.min(state.values.length + 1, 6);
    $('#cast-step').textContent = '第 ' + step + ' 次 · ' + POS_WHERE[step - 1];

    if (!coinsReady()) {
      $('#btn-confirm').disabled = true;
      $('#cast-preview').innerHTML = '<span class="pv-wait">三枚都点出来：点一下是「字」，再点一下是「背」。</span>';
      return;
    }
    $('#btn-confirm').disabled = state.values.length >= 6;
    var v = eng.valueFromFaces(state.coins);
    var meta = eng.VALUE_META[v];
    var backs = state.coins.filter(function (f) { return f === 'bei'; }).length;
    var words = backs === 3 ? '三背' : backs === 2 ? '两背一字' : backs === 1 ? '一背两字' : '三字';
    var html = words + ' → <b>' + meta.name + ' ' + v + '</b>';
    if (meta.moving) { html += ' <span class="mv">会变 ' + (v === 9 ? '○' : '×') + '</span>'; }
    html += qmark(meta.name);
    $('#cast-preview').innerHTML = html;
  }

  function commitCast() {
    if (state.values.length >= 6 || !coinsReady()) { return; }
    var v = eng.valueFromFaces(state.coins);
    var meta = eng.VALUE_META[v];
    state.values.push(v);
    state.coins = [null, null, null];
    renderCoins();
    renderCastHex();

    var nudge = $('#cast-nudge');
    if (nudge && state.values.length < 6) {
      nudge.hidden = false;
      nudge.textContent = '已记下第 ' + state.values.length + ' 次：' + FACE_WORDS[v] + ' → ' + meta.name + ' ' + v +
        (meta.moving ? '（会变）' : '（不变）') + '。接着投下一次。';
    } else if (nudge) {
      nudge.hidden = true;
    }

    if (state.values.length === 6) {
      $('#cast-step').textContent = '六次都摇完了';
      setTimeout(function () { showResult(state.values.slice()); }, 380);
    }
  }

  /* ---------------- 结果页 ---------------- */
  function showResult(values) {
    state.result = eng.analyze(values);
    if (!state.yilin) { state.yilinState = 'idle'; }
    renderResult();
    switchScreen('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refLabel(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    if (r.kind === 'judgment') { return '整卦的话'; }
    if (r.kind === 'line') { return eng.lineName(r.idx, hex.bits[r.idx] === 1); }
    if (r.kind === 'yong') { return hex.seq === 1 ? '用九' : '用六'; }
    return '';
  }

  function sceneText(h, key) {
    if (key === 'none') {
      return '先不分类的时候，读卦辞与大象最要紧。这一卦的自处之道是：' + h.image;
    }
    var plain = (window.ZG && ZG.scenesPlain && ZG.scenesPlain[h.seq]) || null;
    if (plain && plain[SCENE_SHORT[key]]) { return plain[SCENE_SHORT[key]]; }
    var own = h.scenes && h.scenes[key];
    if (own) { return own; }
    var g = GENERIC[key] || GENERIC.none;
    var gist = String(gistOf(h) || '').replace(/。+$/, '');
    return g.focus + '就这一卦来说：' + gist + '。' + moveLine(h, state.result) + g.judge;
  }

  /* 这一卦在动还是不动，动在哪一段 */
  function moveLine(h, data) {
    if (!data || !data.movingIdx || !data.movingIdx.length) {
      return '六次一处都没翻，事情大体按现在的样子走，不必刻意改道。';
    }
    var idx = data.movingIdx[data.movingIdx.length - 1];
    var names = data.movingIdx.map(function (i) { return POS_LABEL[i]; }).join('、');
    return '翻的是' + names + '，变数主要落在' + POS_LABEL[idx] + '——' + POS_STAGE[idx] + '。';
  }

  function renderResult() {
    var data = state.result;
    if (!data || !data.primary) { return; }
    var h = data.primary, ch = data.changed;

    var html = '';
    /* ① 免责声明 */
    html += '<div class="card notice-card"><p class="notice-text">本工具为传统易学文化学习参考，只是古人的象喻思路，<b>不构成人生、投资、医疗决策依据</b>；有实事要定，请依常识、专业意见与实际条件判断。</p></div>';

    /* ② 卦图：本卦与变卦 */
    html += '<div class="card result-head">' +
      '<div class="hex-col"><div id="hex-primary"></div></div>' +
      '<div class="head-body">' +
      '<p class="hex-name">' + esc(h.fullName) + '</p>' +
      '<p class="hex-sub">第 ' + h.seq + ' 卦 · ' + esc(h.notation) + '</p>' +
      '<p class="hex-cat">所问：' + esc(CAT_NAME[state.category] || '不分类别') + '</p>' +
      (ch ? '<div class="changed-row"><div class="changed-info">' +
        '<div class="t">变出来的卦</div>' +
        '<div class="n">' + esc(ch.fullName) + '</div>' +
        '<div class="t">第 ' + ch.seq + ' 卦 · ' + esc(ch.notation) + '</div></div>' +
        '<div id="hex-changed"></div></div>' : '') +
      '</div></div>';

    /* ③ 卦文：只列这次要读的原文；读法的说明收在页面最下方的折叠栏里 */
    html += '<div class="card"><p class="sec-title">卦文</p>' + renderTexts(data) + '</div>';

    /* ④ 卦文解读：这次读哪几句原文，就讲哪几句，通用、留余地 */
    html += '<div class="card read-card"><p class="sec-title">卦文解读</p>' +
      readingHtmlOf(data) + '</div>';

    /* ⑤ 焦氏易林 */
    html += '<div class="card"><p class="sec-title">焦氏易林参考</p>' +
      '<div class="yilin-box show" id="yilin-box"></div></div>';

    /* ⑥ 版本说明 */
    html += '<div class="card"><p class="sec-title">版本与白话说明</p>' +
      '<p class="note-text">经文文字依<b>通行本</b>（王弼注、孔颖达疏《周易正义》，即《十三经注疏》本），卦序亦用通行本卦序。结果页只列卦辞、爻辞和乾、坤两卦的「用九」「用六」，各附一句白话。' +
      '白话是本工具自撰的现代汉语串讲，义理脉络参照朱熹《周易本义》与程颐《伊川易传》的读法，<b>不是任何一家译本的照抄</b>；遇异文以通行本为准。' +
      '卦文解读只讲上面列出的那几句：读整卦的卦辞时讲整卦，读其中一处时讲那一处，不把别处的说法混进来。' +
      '焦氏易林文字依校定本，4096 条全部收录，与道藏本、尚秉和注本互校。尚注 4006 条随包附在易林条目下，取自常秉义点校本扫描转录，未经逐字校对，个别字或有识别之误。</p>' +
      castFold(data) + '</div>';

    $('#result-body').innerHTML = html;

    $('#hex-primary').appendChild(buildHex(h.bits, data.moving, {
      mark: true, label: hexAria(h, h.bits, data.movingIdx, '本卦 ')
    }));
    if (ch && $('#hex-changed')) {
      $('#hex-changed').appendChild(buildHex(ch.bits, null, {
        small: true, label: hexAria(ch, ch.bits, [], '变出来的卦 ')
      }));
    }

    loadYilin();
  }

  /* 卦文下面的一句读法：翻了多处时该以哪一句为主 */
  function howtoRead(data) {
    var n = data.movingIdx.length;
    if (n === 0) { return '六次都没翻，读整卦的话。'; }
    if (n === 1) { return '只翻了一处，读这一处的话。'; }
    if (n === 2) { return '翻了两处，两处的话都读，以靠上的一处为主。'; }
    if (n === 3) { return '翻了三处，先读这一卦整卦的话，再读变出来的卦整卦的话。'; }
    if (n === 4) { return '翻了四处，读变出来的卦里两处没翻的话，以靠下的一处为主。'; }
    if (n === 5) { return '翻了五处，读变出来的卦里唯一没翻的那一处。'; }
    return (data.plan.refs.length && data.plan.refs[0].kind === 'yong')
      ? '六处全翻，按古法读「' + refLabel(data.plan.refs[0], data) + '」。'
      : '六处全翻，读变出来的卦整卦的话。';
  }

  var CAT_NAME = { ce: '事业', we: '财运', lo: '感情', ho: '家宅', he: '健康', ch: '抉择', no: '不分类别' };
  var SCENE_KEYS = ['ce', 'we', 'lo', 'ho', 'he', 'ch'];

  /* 页面最下方的折叠栏：这一卦怎么来的、怎么定读哪几句、这次读的是哪几句 */
  function castFold(data) {
    var h = data.primary, ch = data.changed;
    var n = data.movingIdx.length;
    var CN = ['初', '二', '三', '四', '五', '上'];
    var vals = data.values.map(function (v, i) {
      var m = eng.VALUE_META[v];
      return CN[i] + '位摇得 ' + v + '（' + m.desc + '，' + m.name + (m.moving ? '，会变）' : '，不变）');
    }).join('；');
    var moved = data.movingIdx.map(function (i) { return refLabel({ from: 'primary', kind: 'line', idx: i }, data) + '（第' + (i + 1) + '画）'; }).join('、');
    var rows = [
      ['0 处', '读本卦的卦辞'],
      ['1 处', '读本卦里会变的那一处的爻辞'],
      ['2 处', '读本卦里会变的两处爻辞，以靠上的一处为主'],
      ['3 处', '读本卦卦辞和变卦卦辞，以本卦为主'],
      ['4 处', '读变卦里没变的两处爻辞，以靠下的一处为主'],
      ['5 处', '读变卦里唯一没变的那一处爻辞'],
      ['6 处', '乾卦读「用九」，坤卦读「用六」，其余各卦读变卦的卦辞']
    ];
    var table = '<table class="fold-table"><thead><tr><th>会变的地方</th><th>读哪一句</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r[0].charAt(0) === String(n) ? ' class="on"' : '') + '><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>';
      }).join('') + '</tbody></table>';
    var howHex = '<p><b>六次怎么排成一卦。</b>每一次摇出的三个面换算成一个数：三背是 9，两背一字是 8，一背两字是 7，三字是 6。奇数 7、9 画成一条实线（阳），偶数 6、8 画成中间断开的线（阴）；第一次在最下面，往上依次排六次，就是本卦。';
    return '<details class="fold cast-fold"><summary>这一卦是怎么来的，这次为什么读这几句</summary>' +
      howHex +
      '你这次六次从下往上是：' + vals + '。</p>' +
      '<p><b>什么叫会变。</b>9 叫老阳，6 叫老阴，古人认为事物到了极处就会转向反面，所以这两处会翻：阳变阴、阴变阳；7 和 8 不翻。把会变的几处翻过来，得到的就是变卦。</p>' +
      '<p><b>读哪几句，是按会变的地方有几处定的。</b>下表是朱熹《易学启蒙》所记的通行占法，本工具照此取用，结果页的「卦文」和「卦文解读」只列对得上这一次的那几句。</p>' +
      table +
      '<p><b>你这一次。</b>' + h.fullName + '摇出 ' + n + ' 处会变' + (moved ? '（' + moved + '）' : '') +
      (ch ? '，翻过来是「' + ch.fullName + '」。' : '，没有变卦。') + howtoRead(data) + '</p></details>';
  }

  /* 「就某一类来看」的一句话：按整卦写的，所以只在读整卦卦辞时出现 */
  function sceneTextOf(h, prefix) {
    var key = state.category || 'no';
    if (key === 'no' || !window.ZG || !ZG.scenesPlain) { return ''; }
    var one = ZG.scenesPlain[h.seq];
    if (!one || !one[key]) { return ''; }
    return prefix + '就「' + CAT_NAME[key] + '」来看：' + one[key];
  }

  /* 结果页第四块：选了类别走分类专属解读，否则走通用版 */
  function readingHtmlOf(data) {
    if (catFullyReady(data)) { return catReadingHtml(data); }
    return readingParts(data).map(function (p) {
      return (p.scene ? '<p class="read-scene">' + esc(p.scene) + '</p>' : '') +
        readingHtml(p.text, p.lead || '');
    }).join('');
  }

  function readingParts(data) {
    var h = data.primary, ch = data.changed;
    var n = data.movingIdx.length;
    var refs = data.plan.refs;
    var lineRefs = refs.filter(function (r) { return r.kind === 'line'; });
    var out = [];
    refs.forEach(function (r) {
      var hex = r.from === 'primary' ? h : ch;
      if (!hex) { return; }
      if (r.kind === 'line') {
        var lead = '';
        if (lineRefs.length > 1 || r.from === 'changed') {
          lead = (r.from === 'changed' ? '变出来的卦 · ' : '') + refLabel(r, data) + '这一处：';
        }
        out.push({ lead: lead, scene: lineSceneOf(r, hex), text: lineReadingOf(r, hex, data) });
      } else if (r.kind === 'judgment') {
        if (r.from === 'primary') {
          out.push({ scene: sceneTextOf(h, ''), lead: '', text: readingOf(h.seq) });
        } else {
          out.push({
            scene: sceneTextOf(hex, '转到这一卦之后，'),
            lead: n === 6
              ? '六处全翻，整个局面翻了个面，读的是变出来的「' + hex.fullName + '」这一卦：'
              : '事情往后走，会转到「' + hex.fullName + '」这一卦：',
            text: readingOf(hex.seq)
          });
        }
      } else if (r.kind === 'yong') {
        out.push({ lead: '', text: yongReadingOf(hex.seq) });
      }
    });
    return out;
  }

  /* 读其中一处时的「就某一类来看」：这一处、这一类各写的一句（line-scenes-*.js） */
  function lineSceneOf(r, hex) {
    var key = state.category || 'no';
    var rows = (window.ZG && ZG.LINE_SCENES && ZG.LINE_SCENES[hex.seq]) || null;
    if (key === 'no' || !rows || !rows[r.idx]) { return ''; }
    var one = rows[r.idx][SCENE_KEYS.indexOf(key)];
    return one ? '就「' + CAT_NAME[key] + '」来看：' + one : '';
  }

  /* 这一处爻辞的处事方向：go 往前、stop 退止、wait 先等、hold 其余 */
  function stanceOf(r, hex) {
    var moods = (window.ZG && ZG.LINE_MOODS && ZG.LINE_MOODS[hex.seq]) || '';
    var c = moods.charAt(r.idx);
    if ('AUM'.indexOf(c) >= 0) { return 'go'; }
    if ('XRQ'.indexOf(c) >= 0) { return 'stop'; }
    if (c === 'W') { return 'wait'; }
    return 'hold';
  }

  /* 这次读到的几处，是否一致地「进」或「退」（用来和易林的走向对照） */
  function castStance(data) {
    var lineRefs = data.plan.refs.filter(function (r) { return r.kind === 'line'; });
    if (!lineRefs.length) { return ''; }
    var st = lineRefs.map(function (r) { return stanceOf(r, r.from === 'primary' ? data.primary : data.changed); });
    if (st.every(function (s) { return s === 'go'; })) { return 'go'; }
    if (st.every(function (s) { return s === 'stop'; })) { return 'stop'; }
    return '';
  }

  /* 某一处的详细白话（line-readings-*.js）；没写到的那一处退回一句白话 */
  function lineReadingOf(r, hex, data) {
    var t = (window.ZG && ZG.lineReadings && ZG.lineReadings[hex.seq] && ZG.lineReadings[hex.seq][r.idx]) || '';
    if (t) { return t; }
    return '这一处说的是：' + refPlain(r, data) + '。宜对着上面这句原文想一想它落在自己处境的哪一段；不宜急着下结论。';
  }

  function yongReadingOf(seq) {
    return (window.ZG && ZG.yongReadings && ZG.yongReadings[seq]) || '';
  }

  /* 把一条解读拆成「局面 / 宜 / 不宜 / 收尾」四个小段；拆不开就整段照原样 */
  function splitReading(text) {
    function cutAt(t) {                     // 按句号切句，保留句号
      var out = [], buf = '';
      for (var i = 0; i < t.length; i++) {
        buf += t.charAt(i);
        if (t.charAt(i) === '。') { out.push(buf); buf = ''; }
      }
      if (buf) { out.push(buf); }
      return out;
    }
    var iYi = -1;
    for (var i = 0; i < text.length; i++) {
      if (text.charAt(i) === '宜' && '也不'.indexOf(text.charAt(i - 1)) < 0) { iYi = i; break; }
    }
    var iNo = iYi < 0 ? -1 : text.indexOf('不宜', iYi);
    if (iYi < 0 || iNo < 0) { return [text]; }

    /* 「此时单打独斗最吃亏，宜…」「散的时候宜收」：「宜」前面这个没说完的小句，跟着「宜」走 */
    var leadEnd = iYi;
    for (var j = iYi - 1; j >= 0 && iYi - j <= 40; j--) {
      if ('。；'.indexOf(text.charAt(j)) >= 0) { leadEnd = j + 1; break; }
    }
    if (!leadEnd) { return [text]; }

    var lead = text.slice(0, leadEnd);
    var yi = text.slice(leadEnd, iNo);
    var buyi = '', tail = '', stage = 0;      // 0 不宜 1 收尾
    cutAt(text.slice(iNo)).forEach(function (sen) {
      if (stage === 0 && sen.indexOf('不宜') === 0) { buyi += sen; return; }
      if (stage === 0 && (sen.indexOf('也宜') === 0 || sen.charAt(0) === '宜')) { yi += sen; return; }
      stage = 1;
      tail += sen;
    });
    if (!yi || !buyi) { return [text]; }
    return [lead, yi, buyi, tail].filter(Boolean);
  }

  function readingHtml(text, lead) {
    var parts = splitReading(text);
    var cls = ['read-body', 'read-body read-yi', 'read-body read-no', 'read-body read-end'];
    return parts.map(function (p, i) {
      return '<p class="' + (cls[Math.min(i, 3)]) + '">' + (i === 0 && lead ? '<span class="read-lead">' + lead + '</span>' : '') +
        esc(p) + '</p>';
    }).join('');
  }

  /* ---------------- 分类专属解读（选了类别时，每段都围绕该类别） ---------------- */
  function catReady(cat, seq) {
    return (window.ZG && ZG.CAT && ZG.CAT[cat] && ZG.CAT[cat][seq]) || null;
  }

  /* 分类解读的统一渲染单元，页面 HTML 与保存结果图共用 */
  function catReadingParts(data) {
    var cat = state.category || 'no';
    var meihua = eng.meihuaAnalyze(data, cat);
    var lineRefs = data.plan.refs.filter(function (r) { return r.kind === 'line'; });
    var out = [];
    var schoolShown = {};
    data.plan.refs.forEach(function (r) {
      var hex = r.from === 'primary' ? data.primary : data.changed;
      if (!hex) { return; }
      var block = catReady(cat, hex.seq);
      if (!block) { return; }

      if (r.kind === 'line') {
        var one = block.l[r.idx];
        var lead = '';
        if (lineRefs.length > 1 || r.from === 'changed') {
          lead = (r.from === 'changed' ? '变出来的卦 · ' : '') + refLabel(r, data) + '这一处：';
        }
        out.push({ kind: 'line', lead: lead, scene: one.t, text: one.p, schools: [] });
      } else {
        var lead2 = '';
        if (r.kind === 'yong') {
          lead2 = (hex.seq === 1 ? '用九' : '用六') + '这一段：';
        } else if (r.from === 'changed') {
          lead2 = (data.movingIdx.length === 6
            ? '六处全翻，整个局面翻了个面，读变出来的「'
            : '事情往后走，会转到「') + hex.fullName + '」这一卦：';
        }
        out.push({
          kind: r.kind, lead: lead2, scene: '', text: block.j.p,
          schools: [
            { name: '义理 · 程朱', text: block.j.li },
            { name: '象数 · 卦象', text: block.j.x },
            { name: '纳甲 · 用神', text: block.j.n },
            { name: '梅花 · 体用（' + meihua.verdict + '）', text: meihua.text }
          ]
        });
        schoolShown[r.from + '|' + hex.seq] = 1;
      }
    });

    /* 读爻的场景，逐爻之外再补这一卦整卦的四流派（每卦只补一次，已有整卦块的不重复） */
    var added = {};
    data.plan.refs.forEach(function (r) {
      if (r.kind !== 'line') { return; }
      var hex = r.from === 'primary' ? data.primary : data.changed;
      if (!hex) { return; }
      var key = r.from + '|' + hex.seq;
      if (schoolShown[key] || added[key]) { return; }
      added[key] = 1;
      var block2 = catReady(cat, hex.seq);
      if (!block2) { return; }
      out.push({
        kind: 'schools', lead: '', scene: '',
        text: '这一处落在「' + hex.fullName + '」里，把这一卦的整体也换个流派看一看。',
        schools: [
          { name: '义理 · 程朱', text: block2.j.li },
          { name: '象数 · 卦象', text: block2.j.x },
          { name: '纳甲 · 用神', text: block2.j.n },
          { name: '梅花 · 体用（' + meihua.verdict + '）', text: meihua.text }
        ]
      });
    });
    return out;
  }

  /* 这次取用到的每一卦，是否都已写有分类专属内容；缺了就回退通用版，避免空白 */
  function catFullyReady(data) {
    var cat = state.category;
    if (!cat || cat === 'no' || !(window.ZG && ZG.CAT && ZG.CAT[cat])) { return false; }
    return data.plan.refs.every(function (r) {
      var hex = r.from === 'primary' ? data.primary : data.changed;
      return !!catReady(cat, hex.seq);
    });
  }

  function catReadingHtml(data) {
    var html = catReadingParts(data).map(function (p) {
      var h = '';
      if (p.scene) {
        h += '<p class="read-scene">就「' + CAT_NAME[state.category] + '」来看：' + esc(p.scene) + '</p>';
      }
      h += readingHtml(p.text, p.lead);
      if (p.schools.length) {
        h += '<details class="school-fold"><summary>换个流派怎么看（义理 · 象数 · 纳甲 · 梅花）</summary>' +
          p.schools.map(function (s) {
            return '<p class="school-item"><span class="school-name">' + esc(s.name) + '</span>' + esc(s.text) + '</p>';
          }).join('') +
          '<p class="school-note">四派是不同的读法，不是四个结论；本工具不排卦盘、不算日子，纳甲只给取用纲领，梅花体用按本次动爻真实计算。</p></details>';
      }
      return h;
    }).join('');
    if (state.category === 'he') {
      html += '<p class="medical-note">再提醒一句：卦象只提示往哪个方向调养、该留意什么，不能替代看病。身体持续不舒服，请到正规医院找医生面诊。</p>';
    }
    return html;
  }

  /* 六十四卦详细白话 */
  function readingOf(seq) {
    var r = (window.ZG && ZG.readings && ZG.readings[seq]) || '';
    return r || '这一卦的详细白话还没写到这里，先看下面的原文与易林参考。';
  }

  /* 读整卦卦辞时，卦图旁配一句总纲；只读某一处时不配，免得被当成这一次的结论 */
  function gistIfWhole(data) {
    var whole = data.plan.refs.some(function (r) {
      return r.from === 'primary' && (r.kind === 'judgment' || r.kind === 'yong');
    });
    return whole ? (data.primary.gist || '') : '';
  }

  /* 卦文卡：把这次要读的原文按「整卦的话 / 翻的那一处」列出来，不重复、不解释 */
  function renderTexts(data) {
    var seen = {};
    var out = '';
    data.plan.refs.forEach(function (r) {
      var key = r.from + '|' + r.kind + '|' + (r.idx == null ? '' : r.idx);
      if (seen[key]) { return; }
      seen[key] = 1;
      var head = r.from === 'primary' ? '' : '变出来的卦 · ';
      out += '<div class="txt-item">' +
        '<p class="txt-head">' + head + refLabel(r, data) + '</p>' +
        '<p class="txt-body">' + esc(refBody(r, data)) + '</p>' +
        (refPlain(r, data) ? '<p class="txt-plain">白话：' + esc(refPlain(r, data)) + '</p>' : '') +
        '</div>';
    });
    return out;
  }

  /* 取用那一条的原文 */
  function refBody(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    if (r.kind === 'judgment') { return hex.judgment; }
    if (r.kind === 'line') { return (hex.lines[r.idx] || [''])[0]; }
    if (r.kind === 'yong') { return String((hex.yong || [''])[0]).replace(/^用[九六]：/, ''); }
    return '';
  }

  /* 引用到的卦辞、爻辞、用九用六的白话（plain-a/b.js 与 yong-plain.js） */
  function refPlain(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex || !window.ZG) { return ''; }
    var plain = (ZG.plain && ZG.plain[hex.seq]) || {};
    if (r.kind === 'judgment') { return plain.j || ''; }
    if (r.kind === 'line') { return (plain.l || [])[r.idx] || ''; }
    if (r.kind === 'yong') { return (ZG.YONG_PLAIN || {})[hex.seq] || ''; }
    return '';
  }
  function loadYilin() {
    var box = $('#yilin-box');
    if (!box) { return; }
    var data = state.result;
    if (!data || !data.primary) { return; }

    if (state.yilinState === 'loading') { return; }

    var seqA = data.primary.seq;
    var seqB = data.changed ? data.changed.seq : data.primary.seq;
    var key = seqA + '_' + seqB;
    var title = data.primary.fullName + (data.changed ? ' → ' + data.changed.fullName : '（六次都没翻，没有变卦）');

    function paint(text) {
      var plainMap = (state.yilin && state.yilin._plain) || {};
      var pt = plainMap[key] || '';
      var showPt = !!pt;
      box.innerHTML = '<div class="yl-head">焦氏易林 · ' + esc(title) + '</div>' +
        (text
          ? '<p class="yl-text">' + esc(text) + '</p>' +
            (showPt ? '<p class="yl-plain">白话场景：' + esc(pt) + '</p>' : '') +
            yilinSenseHtml(text) +
            '<div class="yl-note" id="yl-note"></div>' +
            '<p class="yl-src">林辞以《焦氏易林》校定文本为主，与尚秉和《焦氏易林注》点校本、道藏本、《图解焦氏易林》互校；白话出《图解焦氏易林》提要，机器整理，仅供理解。下面的尚注取自常秉义点校《焦氏易林注》扫描本，逐条转录、未经人工校字，个别字形可能有识别之误，读时以文义为准。易林与《周易》是两个系统，只作旁证，不参与主断。</p>'
          : '<p class="yl-empty">这一条林辞底本缺失，暂未收录，暂以尚秉和注所据文本相参。</p>');
      loadNote(seqA, seqB);
    }

    function yilinSenseHtml(text) {
      var tip = (window.ZG && ZG.yilinSense) ? ZG.yilinSense(text, state.category || 'no') : '';
      if (!tip) { return ''; }
      var label = (state.category && state.category !== 'no') ? '通俗参考（' + CAT_NAME[state.category] + '）：' : '通俗参考：';
      return '<p class="yl-sense">' + label + esc(tip) + '</p>' +
        '<p class="yl-foot">焦氏易林为汉代寓言式占辞，多用故事意象表达启示，没有唯一标准答案，仅作参考。</p>' +
        yilinDiffHtml(text, tip);
    }

    /* 卦文与易林走向不一致时说明一句，免得读者被两种相反的说法绕住。
       只在两头都很明确时才提：卦文几处的方向一致，易林吉凶的分量够重，
       且页面显示的通俗参考本身没有站在卦文这一边 */
    var CAUTION = /守成|冒进|别急|先别|不要急|退一步|止损|收手|放一放|再等等|谨慎|小心|留好退路|不轻|不宜.{0,4}(出手|投入|行动|往前|扩张|加仓)|先核实|别被/;
    var FORWARD = /放开手|可以.{0,4}(出手|投入|行动|往前|推进|去做|定下)|大胆|主动|前往|顺势|借.{0,3}势|往前走一步/;
    function yilinDiffHtml(text, tip) {
      var stance = castStance(state.result);
      if (!stance || !(window.ZG && ZG.yilinTone)) { return ''; }
      var tone = ZG.yilinTone(text);
      var weight = ZG.yilinToneScore ? Math.abs(ZG.yilinToneScore(text)) : 0;
      if (weight < 3) { return ''; }
      if (stance === 'go' && tone === 'bad' && !(tip && FORWARD.test(tip))) {
        return '<p class="yl-diff">提示：上面的卦文说可以往前走，这一条易林的吉凶却偏不利。两套书对这一次的说法不一致，以按古法读到的卦文为主，易林当作另一面的提醒来看。</p>';
      }
      if (stance === 'stop' && tone === 'good' && !(tip && CAUTION.test(tip))) {
        return '<p class="yl-diff">提示：上面的卦文说该收手或退让，这一条易林的吉凶却偏有利。两套书对这一次的说法不一致，以按古法读到的卦文为主，易林当作另一面的提醒来看。</p>';
      }
      return '';
    }

    /* 尚秉和《焦氏易林注》：按本卦懒加载，默认折叠 */
    function loadNote(seqA, seqB) {
      var host = $('#yl-note');
      if (!host || typeof fetch !== 'function') { return; }
      state.noteState = state.noteState || {};
      var cache = state.noteState;
      function paintNote(map) {
        var t = map ? (map[seqB] || '') : '';
        if (!t) {
          host.innerHTML = '<p class="yl-note-empty">这一条暂无尚注转录。</p>';
          return;
        }
        host.innerHTML = '<details class="yl-note-det"><summary>尚秉和《焦氏易林注》（扫描本转录）</summary>' +
          '<p class="yl-note-text">' + esc(t) + '</p></details>';
      }
      if (cache[seqA]) { paintNote(cache[seqA]); return; }
      host.innerHTML = '<p class="yl-note-empty">正在读取尚注……</p>';
      fetch('data/yilin-notes/' + seqA + '.json', { cache: 'force-cache' })
        .then(function (res) {
          if (!res.ok) { throw new Error('HTTP ' + res.status); }
          return res.json();
        })
        .then(function (json) {
          cache[seqA] = json || {};
          paintNote(cache[seqA]);
        })
        .catch(function () {
          host.innerHTML = '<p class="yl-note-empty">尚注未随包提供，或本地读取失败。</p>';
        });
    }

    if (state.yilinState === 'done' && state.yilin) {
      paint(state.yilin[key] || '');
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
          '周易经文与白话不受影响。</p>';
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
    var W = 750, PAD = 56, INNER = W - PAD * 2;
    var parts = [];
    var y = 0;
    var breaks = [];                                  // 每行文字的「行间空当」，供 PDF 分页时避开文字

    function text(str, x, size, color, opts) {
      opts = opts || {};
      if (typeof opts.y === 'number') { breaks.push(Math.max(0, opts.y - size * 1.15)); }
      return '<text x="' + x + '" y="' + opts.y + '" font-size="' + size +
        '" fill="' + color + '" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif"' +
        (opts.weight ? ' font-weight="' + opts.weight + '"' : '') +
        (opts.anchor ? ' text-anchor="' + opts.anchor + '"' : '') +
        (opts.spacing ? ' letter-spacing="' + opts.spacing + '"' : '') + '>' + esc(str) + '</text>';
    }

    y = 74;
    parts.push(text('铜钱卦 · 起卦结果', PAD, 24, '#a8823c', { y: y, spacing: 2 }));
    y += 44;

    parts.push(text(h.fullName, PAD, 40, '#2c2a26', { y: y, weight: 600, spacing: 3 }));
    y += 30;
    parts.push(text('第 ' + h.seq + ' 卦 · ' + h.notation, PAD, 20, '#6b655c', { y: y }));
    y += 40;
    var cat = state.category || 'no';
    var isCat = catFullyReady(data);
    var partsRead = isCat ? catReadingParts(data) : readingParts(data);
    var firstScene = '';
    partsRead.forEach(function (p) { if (p.scene && !firstScene) { firstScene = p.scene; } });
    wrapText('所问类别：' + CAT_NAME[cat] + (firstScene ? '。' + firstScene : ''), 19, INNER)
      .forEach(function (ln) {
        parts.push(text(ln, PAD, 19, '#6b655c', { y: y }));
        y += 30;
      });
    y += 6;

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
        parts.push(text(h.bits[i] === 1 ? '○' : '×', W - PAD - barW - 30, 22, '#b03a2e', { y: yy + 18, anchor: 'middle' }));
      }
    }
    var hexBlockH = 6 * (barH + gap);

    var tx = PAD, tw = INNER - 240;
    wrapText(gistIfWhole(data), 24, tw).forEach(function (ln) {
      parts.push(text(ln, tx, 24, '#2c2a26', { y: hy + 22 }));
      hy += 38;
    });
    if (ch) {
      hy += 6;
      parts.push(text('变出来的卦：' + ch.fullName + '（第 ' + ch.seq + ' 卦）', tx, 21, '#b03a2e', { y: hy + 18 }));
      hy += 34;
    }

    y = Math.max(hy, y + hexBlockH + 10) + 24;

    parts.push('<line x1="' + PAD + '" y1="' + y + '" x2="' + (W - PAD) + '" y2="' + y +
      '" stroke="#e3ddd0" stroke-width="1"/>');
    y += 42;

    /* 卦文 */
    parts.push(text('卦文', PAD, 20, '#a8823c', { y: y, weight: 600 }));
    y += 30;
    var seen = {};
    data.plan.refs.forEach(function (r) {
      var key = r.from + '|' + r.kind + '|' + (r.idx == null ? '' : r.idx);
      if (seen[key]) { return; }
      seen[key] = 1;
      var label = r.from === 'primary' ? '' : '变出来的卦 · ';
      label += refLabel(r, data);
      parts.push(text(label, PAD, 18, '#a8823c', { y: y }));
      y += 26;
      wrapText(refBody(r, data), 21, INNER).forEach(function (ln) {
        parts.push(text(ln, PAD, 21, '#2c2a26', { y: y }));
        y += 32;
      });
      var gloss = refPlain(r, data);
      if (gloss) {
        wrapText('白话：' + gloss, 18, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 18, '#6f685c', { y: y }));
          y += 28;
        });
      }
      y += 6;
    });

    /* 解读 */
    y += 8;
    parts.push('<line x1="' + PAD + '" y1="' + y + '" x2="' + (W - PAD) + '" y2="' + y +
      '" stroke="#e3ddd0" stroke-width="1"/>');
    y += 40;
    parts.push(text('卦文解读', PAD, 20, '#a8823c', { y: y, weight: 600 }));
    y += 32;
    partsRead.forEach(function (p) {
      if (p.scene) {
        var sl = isCat ? ('就「' + CAT_NAME[cat] + '」来看：' + p.scene) : p.scene;
        wrapText(sl, 20, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 20, '#6b655c', { y: y }));
          y += 30;
        });
      }
      var sub = splitReading(p.text);
      var head = p.lead ? p.lead + sub.shift() : sub.shift();
      wrapText(head, 20, INNER).forEach(function (ln) {
        parts.push(text(ln, PAD, 20, '#3a3630', { y: y }));
        y += 32;
      });
      sub.forEach(function (para) {
        wrapText(para, 20, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 20, '#3a3630', { y: y }));
          y += 32;
        });
      });

      /* 流派（SVG 无折叠，平铺为小字；保存图与页面内容一致） */
      if (p.schools && p.schools.length) {
        y += 8;
        wrapText('换个流派怎么看（义理 · 象数 · 纳甲 · 梅花）', 16, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 16, '#a8823c', { y: y, weight: 600 }));
          y += 26;
        });
        p.schools.forEach(function (s) {
          wrapText(s.name, 16, INNER).forEach(function (ln) {
            parts.push(text(ln, PAD, 16, '#7a5d2e', { y: y, weight: 600 }));
            y += 26;
          });
          wrapText(s.text, 15, INNER).forEach(function (ln) {
            parts.push(text(ln, PAD, 15, '#6f6960', { y: y }));
            y += 25;
          });
          y += 4;
        });
        wrapText('四派是不同读法，不是四个结论；本工具不排盘、不算日子，纳甲只给取用纲领，梅花体用按本次动爻真实计算。', 14, INNER).forEach(function (ln) {
          parts.push(text(ln, PAD, 14, '#9a938a', { y: y }));
          y += 22;
        });
      }
      y += 10;
    });

    /* 健康类统一就医提醒（与页面一致） */
    if (cat === 'he') {
      y += 10;
      wrapText('再提醒一句：卦象只提示调养方向，不能替代看病；身体持续不舒服，请到正规医院找医生面诊。', 14, INNER).forEach(function (ln) {
        parts.push(text(ln, PAD, 14, '#9a938a', { y: y }));
        y += 22;
      });
    }

    /* 页脚 */
    y += 34;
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

    return { svg: svg, w: W, h: H, breaks: breaks.sort(function (a, b) { return a - b; }) };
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

  /* ---------------- 保存结果图：预览层 + 图片 / PDF ---------------- */
  var shotState = { canvas: null, name: '' };

  /* 把结果图渲染成 canvas（2 倍图，手机上放大也清楚） */
  function renderShotCanvas(cb) {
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
      shotState.breaks = built.breaks.map(function (b) { return b * scale; });
      cb(canvas);
    };
    img.onerror = function () {
      cb(null);   // 极少数浏览器不支持 SVG 转图，交给上层退回 SVG 下载
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(built.svg);
  }

  /* 生成 PDF：把 JPEG 直接嵌进 PDF，按 A4 宽分页；
     优先切在文字行与行之间，避免把一行字拦腰断开，纯前端、不加任何库 */
  function pdfFromJpeg(jpeg, w, h, breaks) {
    function bytesOf(str) {
      var a = new Uint8Array(str.length);
      for (var i = 0; i < str.length; i++) { a[i] = str.charCodeAt(i) & 0xff; }
      return a;
    }
    var PW = 595.28, PH = 841.89;                     // A4 宽高（pt）
    var ih = h * PW / w;                              // 图片按 A4 宽缩放后的总高
    var maxH = PH * w / PW;                           // 一页最多放得下多少图片像素高
    var cuts = (breaks || []).filter(function (b) { return b > 0 && b < h; })
      .sort(function (a, b) { return a - b; });

    var bounds = [], start = 0, guard = 0;
    while (start < h - 0.5 && guard++ < 500) {
      var limit = start + maxH;
      if (limit >= h) { bounds.push([start, h]); break; }
      var cut = -1;
      for (var i = 0; i < cuts.length; i++) {
        if (cuts[i] > start + 24 && cuts[i] <= limit) { cut = cuts[i]; }
      }
      if (cut < 0) { cut = limit; }                   // 找不到行间空当才硬切
      bounds.push([start, cut]);
      start = cut;
    }
    if (!bounds.length) { bounds.push([0, h]); }

    var pages = bounds.length;
    var kids = [], k;
    for (k = 0; k < pages; k++) { kids.push((4 + k) + ' 0 R'); }

    var bodies = [];                                  // 每个对象的正文（不含 "n 0 obj"）
    function add(body, stream) { bodies.push({ body: body, stream: stream }); }

    add('<< /Type /Catalog /Pages 2 0 R >>');
    add('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages + ' >>');
    add('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>', jpeg);

    for (k = 0; k < pages; k++) {
      var phk = Math.round((bounds[k][1] - bounds[k][0]) * PW / w * 100) / 100;
      add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + phk + ']' +
        ' /Resources << /XObject << /Im0 3 0 R >> >> /Contents ' + (4 + pages + k) + ' 0 R >>');
    }
    for (k = 0; k < pages; k++) {
      var ph = Math.round((bounds[k][1] - bounds[k][0]) * PW / w * 100) / 100;
      var shift = Math.round((bounds[k][0] * PW / w + ph - ih) * 100) / 100;
      var content = 'q 0 0 ' + PW + ' ' + ph + ' re W n 1 0 0 1 0 ' + shift +
        ' cm ' + PW + ' 0 0 ' + Math.round(ih * 100) / 100 + ' 0 0 cm /Im0 Do Q';
      add('<< /Length ' + content.length + ' >>', bytesOf(content));
    }

    var total = bodies.length;
    var offs = [0], len = 0, chunks = [];
    function put(x) { chunks.push(x); len += x.length; }
    put(bytesOf('%PDF-1.4\n'));
    for (var n = 1; n <= total; n++) {
      offs[n] = len;
      var b = bodies[n - 1];
      put(bytesOf(n + ' 0 obj\n' + b.body + '\n'));
      if (b.stream) { put(bytesOf('stream\n')); put(b.stream); put(bytesOf('\nendstream\n')); }
      put(bytesOf('endobj\n'));
    }
    var xref = len;
    var table = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (var i = 1; i <= total; i++) {
      table += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    }
    put(bytesOf(table + 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' +
      xref + '\n%%EOF\n'));
    return new Blob(chunks, { type: 'application/pdf' });
  }

  function jpegBytesOf(canvas) {
    var dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    var b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { out[i] = bin.charCodeAt(i); }
    return out;
  }

  function openShot() {
    if (!shotState.canvas) { return; }
    var shot = $('#shot');
    var img = $('#shot-img');
    /* 用 dataURL 而不是 blob 地址：微信、小红书这类内置浏览器里，dataURL 的图片长按才能存进相册 */
    img.src = shotState.dataUrl;
    shot.classList.add('show');
    shot.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeShot() {
    var shot = $('#shot');
    if (!shot) { return; }
    shot.classList.remove('show');
    shot.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  function saveShot() {
    if (!state.result) { return; }
    var base = '铜钱卦-' + state.result.primary.fullName;
    renderShotCanvas(function (canvas) {
      if (!canvas) {
        /* 浏览器不支持 SVG 转图时，退化为下载 SVG 原图 */
        var built = buildSvg();
        download(new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' }), base + '.svg');
        return;
      }
      shotState.canvas = canvas;
      shotState.name = base;
      shotState.dataUrl = canvas.toDataURL('image/png');
      openShot();
    });
  }

  function shotPng() {
    if (!shotState.canvas) { return; }
    var canvas = shotState.canvas;
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) { if (blob) { download(blob, shotState.name + '.png'); } }, 'image/png');
    } else {
      download(new Blob([canvas.toDataURL('image/png')], { type: 'image/png' }), shotState.name + '.png');
    }
  }

  function shotPdf() {
    if (!shotState.canvas) { return; }
    try {
      var pdf = pdfFromJpeg(jpegBytesOf(shotState.canvas), shotState.canvas.width, shotState.canvas.height, shotState.breaks);
      download(pdf, shotState.name + '.pdf');
    } catch (e) {
      $('#shot-tip').textContent = '这个浏览器生成 PDF 失败，请改用「保存图片」，或在电脑上打开后再存。';
    }
  }

  /* ---------------- 页面切换 ---------------- */
  function switchScreen(name) {
    $$('.screen').forEach(function (el) {
      el.classList.toggle('active', el.id === 'screen-' + name);
    });
  }

  function resetAll() {
    closeShot();
    state.values = [];
    state.coins = [null, null, null];
    state.result = null;
    renderCoins();
    renderCastHex();
    switchScreen('start');
    window.scrollTo(0, 0);
  }

  /* 进入铜钱摇卦：清空旧进度，从头开始 */
  function enterCast() {
    state.values = [];
    state.coins = [null, null, null];
    renderCoins();
    renderCastHex();
    switchScreen('cast');
    window.scrollTo(0, 0);
  }

  /* ---------------- 易经学习 ---------------- */
  function blockHtml(item) {
    if (typeof item === 'string') { return '<p class="learn-p">' + esc(item) + '</p>'; }
    if (item.q) { return '<blockquote class="learn-quote">' + esc(item.q) + '</blockquote>'; }
    if (item.l) {
      var h = '<ul class="learn-list">';
      item.l.forEach(function (x) { h += '<li>' + esc(x) + '</li>'; });
      return h + '</ul>';
    }
    return '';
  }

  function renderLearn(tab) {
    var data = ZG.LEARN[tab];
    if (!data) { return; }
    var html = data.intro ? '<p class="learn-intro">' + esc(data.intro) + '</p>' : '';
    data.sections.forEach(function (s) {
      html += '<div class="learn-sec"><h3 class="learn-sec-t">' + esc(s.t) + '</h3>';
      if (s.b) {
        s.b.forEach(function (item) { html += blockHtml(item); });
      } else {
        if (s.q) { html += blockHtml({ q: s.q }); }
        if (s.p) { s.p.forEach(function (x) { html += blockHtml(x); }); }
        if (s.l) { html += blockHtml({ l: s.l }); }
      }
      html += '</div>';
    });
    $('#learn-body').innerHTML = html;
  }

  function enterLearn() {
    var on = $('#learn-tabs .learn-tab.on');
    renderLearn(on ? on.getAttribute('data-tab') : 'basic');
    switchScreen('learn');
    window.scrollTo(0, 0);
  }

  /* ---------------- 术语弹窗 ---------------- */
  var lastFocus = null;
  function showTip(term) {
    var body = ZG.GLOSSARY[term];
    if (!body) { return; }
    lastFocus = document.activeElement;
    $('#tip-title').textContent = term;
    $('#tip-body').textContent = body;
    $('#mask').classList.add('show');
    $('#tip-modal').classList.add('show');
    $('#tip-close').focus();
  }
  function closeTip() {
    $('#mask').classList.remove('show');
    $('#tip-modal').classList.remove('show');
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
    lastFocus = null;
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    eng.buildIndex();
    renderCoins();
    renderCastHex();

    /* 硬币点击：未选 → 字 → 背 → 未选，三枚都点过才允许记下 */
    var COIN_CYCLE = { null: 'zi', zi: 'bei', bei: null };
    $$('#coins .coin').forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        state.coins[i] = COIN_CYCLE[state.coins[i] || 'null'];
        renderCoins();
        var nudge = $('#cast-nudge');
        if (nudge) {
          nudge.hidden = false;
          nudge.textContent = coinsReady()
            ? '三枚都点好了？点下面的「记下这一次」。'
            : '三枚都要点：点一下是「字」，再点一下是「背」。';
        }
      });
    });

    $('#btn-confirm').addEventListener('click', commitCast);

    $('#btn-clear').addEventListener('click', function () {
      state.coins = [null, null, null];
      renderCoins();
    });

    /* 类别：只选一个，默认「事业」 */
    function paintCats() {
      $$('#cat-row .cat-chip').forEach(function (b) {
        var on = b.getAttribute('data-cat') === state.category;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    }
    $$('#cat-row .cat-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        state.category = b.getAttribute('data-cat');
        paintCats();
      });
    });
    paintCats();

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

    /* 首页入口：起卦说明、易经学习 */
    $('#entry-tq').addEventListener('click', function () { switchScreen('method-tq'); });
    $('#entry-learn').addEventListener('click', enterLearn);
    $('#btn-tq-back').addEventListener('click', function () { switchScreen('start'); });
    $('#btn-learn-back').addEventListener('click', function () { switchScreen('start'); });

    /* 学习屏：入门 / 进阶 切换 */
    $$('#learn-tabs .learn-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        $$('#learn-tabs .learn-tab').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderLearn(tab);
        window.scrollTo(0, 0);
      });
    });

    /* 说明页的开始按钮：进入各自摇卦页（清空旧进度） */
    $('#btn-go-cast').addEventListener('click', enterCast);

    /* 摇卦页回上一步：回到使用说明 */
    $('#btn-to-start').addEventListener('click', function () { switchScreen('method-tq'); });

    $('#btn-restart').addEventListener('click', resetAll);
    $('#btn-save').addEventListener('click', saveShot);
    $('#shot-close').addEventListener('click', closeShot);
    $('#shot-png').addEventListener('click', shotPng);
    $('#shot-pdf').addEventListener('click', shotPdf);

    $('#mask').addEventListener('click', closeTip);
    $('#tip-close').addEventListener('click', closeTip);

    /* 术语弹窗（事件委托，覆盖动态内容） */
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('qmark')) {
        e.stopPropagation();
        showTip(t.getAttribute('data-term'));
      }
    });

    /* 回车快速确认，方便桌面端体验；焦点在别处的按钮上时不抢 */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('#shot').classList.contains('show')) { closeShot(); return; }
        if ($('#tip-modal').classList.contains('show')) { closeTip(); }
        return;
      }
      if (e.key !== 'Enter') { return; }
      if (!$('#screen-cast').classList.contains('active')) { return; }
      var ae = document.activeElement;
      if (ae && ae !== document.body && ae.id !== 'btn-confirm') { return; }
      commitCast();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
