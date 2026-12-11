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

  function buildIntro(data) {
    var h = data.primary, ch = data.changed, n = data.movingIdx.length;

    var rows = data.values.map(function (v, i) {
      var notes = eng.VALUE_META[v];
      return '第' + ORD[i] + '次（' + POS_WHERE[i] + '）' + FACE_WORDS[v] + ' → ' +
        notes.name + ' ' + v + (notes.moving ? '（会变）' : '（不变）');
    }).join('；');

    var s = '这就是「' + h.fullName + '」。';

    if (n === 0) {
      s += '六次一处都没翻，就只看这一卦。';
    } else {
      var names = data.movingIdx.map(function (i) {
        return POS_LABEL[i];
      }).join('、');
      s += '翻的是' + names + '，共' + CN_NUM[n] + '处，翻完变成「' + ch.fullName + '」——前半是眼下的处境，后半是往哪走。';
    }

    s += '按朱熹《易学启蒙》记的通行占法，' + RULE_ONELINE[n] + '。';

    return {
      list: '你六次摇出来的顺序，从下往上：' + rows,
      text: s,
      tip: n === 0 ? '先看上面那段白话；想知道凭什么这么断，再看整卦的话。' : '先看上面那段白话；想追到原文，就看下面列的那几处。'
    };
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

  /* 填空：每类三格，可选。填了就把话说到你这件事上 */
  var ASK_FIELDS = {
    career: [
      { k: 'a', label: '要问的是哪件事', ex: '这家公司的 offer 要不要接' },
      { k: 'b', label: '你最在意什么', ex: '给的钱、还是人好不好处' },
      { k: 'c', label: '时限或眼下情形', ex: '两周内要给答复' }
    ],
    wealth: [
      { k: 'a', label: '这笔钱投在哪', ex: '要不要再加仓这只基金' },
      { k: 'b', label: '你最在意什么', ex: '会不会亏、多久能回本' },
      { k: 'c', label: '打算拿多久', ex: '半年左右' }
    ],
    love: [
      { k: 'a', label: '关系里的那个人', ex: '交往半年的他' },
      { k: 'b', label: '你最想弄清什么', ex: '他到底想不想认真' },
      { k: 'c', label: '眼下情形', ex: '最近两周没怎么联系' }
    ],
    home: [
      { k: 'a', label: '房子或家事', ex: '看中的这套二手房' },
      { k: 'b', label: '你最在意什么', ex: '采光、噪音、还是价钱' },
      { k: 'c', label: '时间', ex: '月底前要交定金' }
    ],
    health: [
      { k: 'a', label: '哪里不舒服', ex: '右眼下眼皮肿了个包' },
      { k: 'b', label: '多久了', ex: '三四天，不痛' },
      { k: 'c', label: '最担心什么', ex: '要不要去医院查' }
    ],
    exam: [
      { k: 'a', label: '哪场考试或评比', ex: '下个月的雅思' },
      { k: 'b', label: '最担心哪一头', ex: '口语还是听力' },
      { k: 'c', label: '还剩多久', ex: '三周' }
    ],
    travel: [
      { k: 'a', label: '去哪、办什么事', ex: '周末去慕尼黑办签证' },
      { k: 'b', label: '你最怕什么', ex: '白跑一趟' },
      { k: 'c', label: '时间安排', ex: '周六上午去' }
    ],
    thing: [
      { k: 'a', label: '要的是什么', ex: '演唱会抽到的看台票' },
      { k: 'b', label: '你最在意什么', ex: '离舞台远不远、值不值这个价' },
      { k: 'c', label: '什么时候用', ex: '下个月 12 号' }
    ],
    choice: [
      { k: 'a', label: '两个选项', ex: '留在原单位，还是去新公司' },
      { k: 'b', label: '你最在意什么', ex: '稳定，还是成长' },
      { k: 'c', label: '什么时候必须定', ex: '这个月底' }
    ],
    none: [
      { k: 'a', label: '想弄明白的事', ex: '最近整体的状态' },
      { k: 'b', label: '你最在意什么', ex: '该进还是该守' },
      { k: 'c', label: '时间', ex: '这一两个月' }
    ]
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
    coins: ['bei', 'bei', 'bei'],     // 当前这一次三枚的结果，背=阳面
    scene: 'career',
    ask: { a: '', b: '', c: '' },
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
    $('#cast-progress').textContent = '已记 ' + state.values.length + ' / 6 次';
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
    if (meta.moving) { html += ' <span class="mv">会变 ' + (v === 9 ? '○' : '×') + '</span>'; }
    html += qmark(meta.name);
    $('#cast-preview').innerHTML = html;

    var step = Math.min(state.values.length + 1, 6);
    $('#cast-step').textContent = '第 ' + step + ' 次 · ' + POS_WHERE[step - 1];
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
      $('#cast-step').textContent = '六次都摇完了';
      setTimeout(function () { showResult(state.values.slice()); }, 380);
    }
  }

  /* ---------------- 手动录入 ---------------- */
  function buildManual() {
    var grid = $('#manual-grid');
    var html = '';
    for (var i = 0; i < 6; i++) {
      html += '<label><span class="lb">第 ' + (i + 1) + ' 次<small>' + POS_WHERE[i] + '</small></span>' +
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
    if (!state.yilin) { state.yilinState = 'idle'; }
    renderResult();
    switchScreen('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refLabel(r, data) {
    var hex = r.from === 'primary' ? data.primary : data.changed;
    if (!hex) { return ''; }
    if (r.kind === 'judgment') { return '卦辞'; }
    if (r.kind === 'line') { return POS_LABEL[r.idx] + '摇出的那一处'; }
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
      var from = r.from === 'primary' ? '这一卦' : '变出的卦';
      var mainTag = r.main ? '<span class="tag main-tag">为主</span>' : '';
      var pt = refPlain(r, data);
      return '<div class="ref-item' + (r.main ? ' main' : '') + '">' +
        '<div class="ref-head"><span class="tag">' + from + '</span>' +
        '<span class="ref-name">' + esc(refLabel(r, data)) + '</span> ' + mainTag + '</div>' +
        '<p class="ref-body">' + esc(refBody(r, data)) + '</p>' +
        (pt ? '<p class="ref-plain">白话：' + esc(pt) + '</p>' : '') +
        '</div>';
    }).join('');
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

  /* 现在可以怎么做：按静 / 一爻动 / 两爻动 / 多爻动给两句行动提示 */
  function actionLines(data) {
    var n = data.movingIdx.length;
    var ch = data.changed;
    if (n === 0) {
      return [
        '按现在的做法往下走，把手上这件事做扎实，不必因为一卦就改道。',
        '临时起意大动，或者反复重摇、直到摇出自己喜欢的那一卦。'
      ];
    }
    if (n === 1) {
      var i = data.movingIdx[0];
      return [
        '把力气放在' + POS_LABEL[i] + '摇出来的那一位（' + POS_WHERE[i] + '）：' + POS_STAGE[i] + '，就在这儿使劲。',
        '跳过去谈后面的事，或者指望它自己会变。'
      ];
    }
    if (n === 2) {
      var lo = data.movingIdx[0], hi = data.movingIdx[1];
      return [
        '先看' + POS_LABEL[lo] + '摇出来的那一位（' + POS_WHERE[lo] + '，起因与条件），再看' + POS_LABEL[hi] + '摇出来的那一位（' + POS_WHERE[hi] + '，结果与去处），把两处的衔接理顺。',
        '只盯一处，忽略另一处的条件。'
      ];
    }
    return [
      '局面整体在换，先定方向（走向' + (ch ? ch.fullName : '新的一卦') + '），再分步动，一步一步看反应。',
      '多头并进、同一时间改太多事。'
    ];
  }

  /* 把填空和卦拼成一段白话 */
  function askParagraph(data, h) {
    var a = state.ask || {};
    var filled = [a.a, a.b, a.c].filter(function (x) { return x && x.trim(); });
    if (!filled.length) { return ''; }
    var g = GENERIC[state.scene] || GENERIC.none;
    var gist = String(gistOf(h) || '').replace(/。+$/, '');
    var sentences = [];

    var head = '你说的这一件是「' + (a.a || '这件事') + '」';
    if (a.c && a.c.trim()) { head += '，时间上「' + a.c.trim() + '」'; }
    if (a.b && a.b.trim()) { head += '，你最在意「' + a.b.trim() + '」'; }
    sentences.push(head + '。');

    sentences.push('放到这一卦上看：' + gist + '。');
    sentences.push(moveLine(h, data));

    var judge = (g.judge || '').split('；')[0].replace(/。$/, '');
    if (judge) { sentences.push('就你在意的这一层：' + judge + '。'); }

    sentences.push('卦不打分，只把局面的轻重告诉你；具体那一步，还得你自己拿主意。');
    return sentences.join('');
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

    /* ① 总体解读：先给看得懂的白话，再落到你问的事，最后给行动提示 */
    var ph = plainOf(h.seq);
    var chPlain = ch ? plainOf(ch.seq) : null;
    var acts = actionLines(data);
    html += '<div class="card plain-card"><p class="sec-title">总体解读' +
      (state.scene !== 'none' ? ' · ' + esc(sceneLabel(state.scene)) : '') + '</p>' +
      '<p class="plain-lead">' + esc(h.fullName) + '：' + esc(gistOf(h)) + '</p>';
    if (ch) {
      html += '<p class="plain-move">这一卦有变：走向「' + esc(ch.fullName) + '」——' +
        esc(String(gistOf(ch)).replace(/。+$/, '')) + '。' +
        '前半是眼下的处境，后半是翻过去之后的出路，中间那几处就是转折。</p>';
    }
    var askP = askParagraph(data, h);
    if (askP) {
      html += '<div class="ask-block"><p class="scene-label">照你填的问</p>' +
        '<p class="ask-text">' + esc(askP) + '</p></div>';
    }
    var ownScene = !!(h.scenes && h.scenes[state.scene]);
    if (!(askP && !ownScene)) {
      html += '<div class="scene-block"><p class="scene-label">就你问的「' + esc(sceneLabel(state.scene)) + '」</p>' +
        '<p class="scene-text">' + esc(sceneText(h, state.scene)) + '</p></div>';
    }
    html +=
      '<div class="act-block"><p class="scene-label">现在可以怎么做</p>' +
      '<p class="act-line"><span class="act-tag ok">宜</span>' + esc(acts[0]) + '</p>' +
      '<p class="act-line"><span class="act-tag no">忌</span>' + esc(acts[1]) + '</p></div>' +
      (ph && ph.j ? '<p class="plain-body">卦辞直译：' + esc(ph.j) + '</p>' : '') +
      (ch && chPlain && chPlain.j ? '<p class="plain-body">变出的卦直译：' + esc(chPlain.j) + '</p>' : '') +
      '<p class="plain-foot">下面几块是卦的原文与取用规矩，想深究再看。</p></div>';

    /* ② 卦图与卦名 */
    html += '<div class="card result-head">' +
      '<div class="hex-col"><div id="hex-primary"></div></div>' +
      '<div class="head-body">' +
      '<p class="hex-name">' + esc(h.fullName) + '</p>' +
      '<p class="hex-sub">第 ' + h.seq + ' 卦 · ' + esc(h.notation) + '</p>' +
      '<div class="badges"><span class="badge">' + esc(data.plan.tag) + '</span>' +
      (multi ? '<span class="badge gold">' + data.movingIdx.map(function (i) {
        return POS_LABEL[i];
      }).join('、') + ' 翻了</span>' : '') + '</div>' +
      (ch ? '<div class="changed-row"><div class="changed-info">' +
        '<div class="t">变出的卦</div>' +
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
    html += '<div class="card"><p class="sec-title">以哪一句为准</p>' +
      '<p class="rule-text">' + esc(data.plan.text) + '</p>' +
      renderRefs(data) + '</div>';

    /* ⑤ 原文 */
    html += '<div class="card"><p class="sec-title">这一卦的原文</p>' +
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
      html += '<div class="card"><p class="sec-title">翻的那几处 · 从下往上</p>';
      data.movingIdx.forEach(function (i) {
        var yang = h.bits[i] === 1;
        var line = h.lines[i];
        html += '<div class="line-item">' +
          '<div class="line-head"><span class="line-name">' + POS_LABEL[i] + '摇出的这一处</span>' +
          '<span class="line-pos">' + POS_WHERE[i] + ' · ' + esc(eng.lineName(i, yang)) + '</span></div>' +
          '<p class="line-text">' + esc(line[0]) + '</p>' +
          ((ph && ph.l && ph.l[i]) ? '<p class="line-plain">白话：' + esc(ph.l[i]) + '</p>' : '') +
          (s.xiang ? '<p class="line-xiang">象曰：' + esc(line[1]) + '</p>' : '') +
          (s.pos ? '<p class="line-hint">' + esc(ZG.POSITION_HINTS[i]) + '</p>' : '') +
          '</div>';
      });
      html += '</div>';
    }

    /* ⑦ 焦氏易林（出结果后自动读取，直接列出） */
    html += '<div class="card"><p class="sec-title">焦氏易林参考</p>' +
      '<div class="yilin-box show" id="yilin-box"></div></div>';

    /* 版本与白话来源说明 */
    html += '<div class="card"><p class="sec-title">版本与白话说明</p>' +
      '<p class="note-text">经文文字依<b>通行本</b>（王弼注、孔颖达疏《周易正义》，即《十三经注疏》本），卦序亦用通行本卦序，彖、象取《易传》。' +
      '白话是本工具自撰的现代汉语串讲，义理脉络参照朱熹《周易本义》与程颐《伊川易传》的读法，<b>不是任何一家译本的照抄</b>；遇异文以通行本为准。' +
      '焦氏易林文字依校定本，4096 条全部收录，与道藏本、尚秉和注本互校。</p></div>';

    $('#result-body').innerHTML = html;

    /* 插入卦图 */
    $('#hex-primary').appendChild(buildHex(h.bits, data.moving, { mark: true }));
    if (ch && $('#hex-changed')) {
      var changedMoving = data.bits.map(function (b, i) { return data.moving[i] ? 1 : 0; });
      $('#hex-changed').appendChild(buildHex(ch.bits, null, { small: true }));
    }

    /* 易林直接读出来，不用点 */
    loadYilin();
  }

  /* ---------------- 焦氏易林：出结果后自动读取本地 JSON 并直接列出 ---------------- */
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
      var showPt = pt && (state.settings.yilinPlain !== false);
      box.innerHTML = '<div class="yl-head">焦氏易林 · ' + esc(title) + '</div>' +
        (text
          ? '<p class="yl-text">' + esc(text) + '</p>' +
            (showPt ? '<p class="yl-plain">白话大意：' + esc(pt) + '</p>' : '') +
            '<p class="yl-src">林辞以《焦氏易林》校定文本为主，与尚秉和《焦氏易林注》点校本、道藏本、《图解焦氏易林》互校；白话出《图解焦氏易林》提要，机器整理，仅供理解。易林与《周易》是两个系统，只作旁证，不参与主断。</p>'
          : '<p class="yl-empty">这一条林辞底本缺失，暂未收录。可在 <code>data/yilin.json</code> 里按「' +
            esc(key) + '」为键补上原文，刷新后即可显示。</p>');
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
      parts.push(text('翻的那几处：' + data.movingIdx.map(function (idx) {
        return POS_LABEL[idx];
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
      parts.push(text('变出的卦：' + ch.fullName + '（第 ' + ch.seq + ' 卦）', PAD, 24, '#2c2a26', { y: y }));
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
      var from = r.from === 'primary' ? '这一卦' : '变出的卦';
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
    parts.push(text('这一卦的话', PAD, 20, '#a8823c', { y: y, weight: 600 }));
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
    function paintAsk() {
      var box = $('#ask-fields');
      if (!box) { return; }
      var list = ASK_FIELDS[state.scene] || ASK_FIELDS.none;
      box.innerHTML = '';
      list.forEach(function (f, i) {
        var row = document.createElement('label');
        row.className = 'ask-row';
        var lb = document.createElement('span');
        lb.className = 'ask-lb';
        lb.textContent = f.label;
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'ask-input';
        input.setAttribute('data-k', f.k);
        input.setAttribute('placeholder', '例：' + f.ex);
        input.value = (state.ask && state.ask[f.k]) || '';
        input.addEventListener('input', function () {
          state.ask[f.k] = input.value;
        });
        row.appendChild(lb);
        row.appendChild(input);
        box.appendChild(row);
      });
    }

    $('#btn-ask-template').addEventListener('click', function () {
      var list = ASK_FIELDS[state.scene] || ASK_FIELDS.none;
      $$('#ask-fields .ask-input').forEach(function (input, i) {
        if (input.value.trim()) { return; }
        var f = list[i];
        if (f) { input.value = f.ex; state.ask[f.k] = f.ex; }
      });
      var first = $('#ask-fields .ask-input');
      if (first) { first.focus(); }
    });

    $$('#start-scenes .chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.scene = btn.getAttribute('data-scene');
        state.ask = { a: '', b: '', c: '' };
        paintStartScenes();
        paintAsk();
      });
    });
    paintStartScenes();
    paintAsk();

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
