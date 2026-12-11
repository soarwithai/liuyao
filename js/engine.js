/* ============================================================
 * 起卦引擎：数值换算、成卦、变卦、取用规则（朱熹《易学启蒙》通行占法）
 * 纯本地运算，不依赖任何网络
 * ============================================================ */
(function () {
  var ZG = window.ZG = window.ZG || {};

  var HEX_BY_BITS = {};   // '101010' -> 卦对象
  var HEX_BY_SEQ = {};    // 1 -> 卦对象

  function bitsKey(bits) { return bits.join(''); }

  /* 建索引，并补全卦名全称，如「水雷屯」「乾为天」 */
  function buildIndex() {
    HEX_BY_BITS = {};
    HEX_BY_SEQ = {};
    (ZG.hexagrams || []).forEach(function (h) {
      var lower = ZG.TRIGRAMS[h.lower];
      var upper = ZG.TRIGRAMS[h.upper];
      if (!lower || !upper) { return; }
      h.bits = lower.concat(upper);       // 自下而上
      h.fullName = (h.upper === h.lower)
        ? h.name + '为' + ZG.TRIGRAM_IMG[h.upper]
        : ZG.TRIGRAM_IMG[h.upper] + ZG.TRIGRAM_IMG[h.lower] + h.name;
      h.notation = h.upper + '上' + h.lower + '下';
      HEX_BY_BITS[bitsKey(h.bits)] = h;
      HEX_BY_SEQ[h.seq] = h;
    });
  }

  /* 六次投掷 → 六个数字（6/7/8/9）
     传统铜钱法（单 / 拆 / 重 / 交）：
       三背     → 重 → 老阳 9
       两背一字 → 拆 → 少阴 8
       一背两字 → 单 → 少阳 7
       三字     → 交 → 老阴 6
     faces: ['bei','zi', ...] */
  function valueFromFaces(faces) {
    var backs = faces.filter(function (f) { return f === 'bei'; }).length;
    if (backs === 3) { return 9; }   // 三背 → 老阳
    if (backs === 2) { return 8; }   // 两背一字 → 少阴
    if (backs === 1) { return 7; }   // 一背两字 → 少阳
    return 6;                        // 三字 → 老阴
  }

  var VALUE_META = {
    9: { name: '老阳', yang: true, moving: true, mark: '○', desc: '三背' },
    7: { name: '少阳', yang: true, moving: false, mark: '', desc: '一背两字' },
    8: { name: '少阴', yang: false, moving: false, mark: '', desc: '两背一字' },
    6: { name: '老阴', yang: false, moving: true, mark: '×', desc: '三字' }
  };

  var POS_CN = ['初', '二', '三', '四', '五', '上'];

  /* 爻位名：初九 / 六二 / 上六 …… */
  function lineName(index, yang) {
    var yinYang = yang ? '九' : '六';
    if (index === 0) { return '初' + yinYang; }
    if (index === 5) { return '上' + yinYang; }
    return yinYang + POS_CN[index];
  }

  function hexByBits(bits) { return HEX_BY_BITS[bitsKey(bits)] || null; }
  function hexBySeq(seq) { return HEX_BY_SEQ[seq] || null; }

  /* 核心分析 */
  function analyze(values) {
    var bits = values.map(function (v) { return (v === 7 || v === 9) ? 1 : 0; });
    var moving = values.map(function (v) { return v === 6 || v === 9; });
    var primary = hexByBits(bits);
    var movingIdx = [];
    moving.forEach(function (m, i) { if (m) { movingIdx.push(i); } });

    var changedBits = bits.map(function (b, i) { return moving[i] ? 1 - b : b; });
    var changed = movingIdx.length ? hexByBits(changedBits) : null;

    var plan = decideRule(movingIdx, primary, changed);

    return {
      values: values.slice(),
      bits: bits,
      moving: moving,
      movingIdx: movingIdx,
      primary: primary,
      changed: changed,
      plan: plan
    };
  }

  /* 朱熹通行占法：按动爻数目定取用 */
  function decideRule(movingIdx, primary, changed) {
    var n = movingIdx.length;

    if (n === 0) {
      return {
        tag: '六次都没变',
        short: '六次都没翻 · 看整卦的意思',
        text: '六次摇下来一处都没翻，说明事情大体照现在的样子走。以这一整卦的话为主来体会，再看「君子以……」那句讲该怎么自处。',
        refs: [{ from: 'primary', kind: 'judgment', main: true }]
      };
    }

    if (n === 1) {
      return {
        tag: '变了一处',
        short: '只有一处翻了 · 就看那一处的话',
        text: '六次里只有一处翻了，这一处就是眼下最要紧的地方。把这一处的话拿来对着自己的事读，最有针对性。',
        refs: [{ from: 'primary', kind: 'line', idx: movingIdx[0], main: true }]
      };
    }

    if (n === 2) {
      var low = Math.min(movingIdx[0], movingIdx[1]);
      var high = Math.max(movingIdx[0], movingIdx[1]);
      return {
        tag: '变了两处',
        short: '翻了两处 · 靠上的那处为主',
        text: '有两处翻了，两处的话都要读：靠上的那处代表眼下主导，靠下的那处是起因和背景；以靠上的那处为主。',
        refs: [
          { from: 'primary', kind: 'line', idx: low, main: false },
          { from: 'primary', kind: 'line', idx: high, main: true }
        ]
      };
    }

    if (n === 3) {
      return {
        tag: '变了三处',
        short: '翻了三处 · 先看原来这一卦，再看变出的卦',
        text: '三处翻了，局面在明显拐弯：先看原来这一卦的话（眼下的立场），再看变出来那一卦的话（往后的走向）。',
        refs: [
          { from: 'primary', kind: 'judgment', main: true },
          { from: 'changed', kind: 'judgment', main: false }
        ]
      };
    }

    if (n === 4 || n === 5) {
      var N_CN = { 4: '四', 5: '五' };
      var still = [];
      for (var i = 0; i < 6; i++) {
        if (movingIdx.indexOf(i) === -1) { still.push(i); }
      }
      var refs = still.map(function (idx, k) {
        return {
          from: 'changed', kind: 'line', idx: idx,
          main: (n === 4) ? (k === 0) : true   // 四爻动：以下面的不变爻为主
        };
      });
      return {
        tag: '变了' + N_CN[n] + '处',
        short: '变了' + N_CN[n] + '处 · 看变出的卦里' + (n === 4 ? '那两处没翻的' : '那唯一没翻的一处'),
        text: n === 4
          ? '四处翻了，变化已占多数。这时去看变出来那一卦里两处「没翻」的地方——它们代表事情变过去之后仍然站得住的部分，以靠下的那处为主。'
          : '五处翻了，几乎全变，只剩一处没翻。这一处就是变局里唯一稳住的支点，就看它。',
        refs: refs
      };
    }

    /* 六爻全动 */
    if (primary && primary.seq === 1) {
      return {
        tag: '六处全变',
        short: '六处全翻 · 乾卦「用九」',
        text: '乾卦六爻全动，按古法看「用九」。群龙无首而吉，说的是刚强到极处要能放下主导、让众人各展其能。',
        refs: [{ from: 'primary', kind: 'yong', main: true }]
      };
    }
    if (primary && primary.seq === 2) {
      return {
        tag: '六处全变',
        short: '六处全翻 · 坤卦「用六」',
        text: '坤卦六爻全动，按古法看「用六」。利永贞，说的是柔顺之道要能长久守正，才能有始有终。',
        refs: [{ from: 'primary', kind: 'yong', main: true }]
      };
    }
    return {
      tag: '六处全变',
      short: '六处全翻 · 看变出来那一卦',
      text: '六处全翻了，局面彻底翻新。除乾、坤两卦有专门的「用九」「用六」可读，其余各卦都看变出来那一卦的话。',
      refs: [{ from: 'changed', kind: 'judgment', main: true }]
    };
  }

  ZG.engine = {
    buildIndex: buildIndex,
    analyze: analyze,
    valueFromFaces: valueFromFaces,
    lineName: lineName,
    hexByBits: hexByBits,
    hexBySeq: hexBySeq,
    VALUE_META: VALUE_META
  };
})();
