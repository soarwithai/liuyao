# -*- coding: utf-8 -*-
"""把 OCR 出的《焦氏易林注》正文解析成 {本卦_之卦: 注文}（标准库实现）。

用法：python3 tools/parse_yilin_notes.py <OCR页目录> <输出json> [起始页] [结束页]
"""
import sys, os, re, json, difflib

NAMES = ['乾','坤','屯','蒙','需','讼','师','比','小畜','履','泰','否','同人','大有','谦','豫',
         '随','蛊','临','观','噬嗑','贲','剥','复','无妄','大畜','颐','大过','坎','离','咸','恒',
         '遁','大壮','晋','明夷','家人','睽','蹇','解','损','益','夬','姤','萃','升','困','井',
         '革','鼎','震','艮','渐','归妹','丰','旅','巽','兑','涣','节','中孚','小过','既济','未济']
ALIAS = {'遯':'遁','暌':'睽','夫':'夬','異':'巽','蠱':'蛊','豐':'丰','漸':'渐','節':'节',
         '換':'涣','無':'无','歸':'归','賁':'贲','謙':'谦','隨':'随','臨':'临','觀':'观',
         '剝':'剥','復':'复','頤':'颐','離':'离','恆':'恒','晉':'晋','損':'损','兌':'兑',
         '渙':'涣','濟':'济','過':'过','壯':'壮','嗑':'嗑'}

def norm(s):
    for a, b in ALIAS.items():
        s = s.replace(a, b)
    return s

def name_seq(n):
    n = norm(n).strip()
    if n in NAMES:
        return NAMES.index(n) + 1
    best, bs = 0, 0.0
    for i, cand in enumerate(NAMES):
        r = difflib.SequenceMatcher(None, n, cand).ratio()
        if r > bs:
            bs, best = r, i + 1
    return best if bs >= 0.5 else 0

def load_pages(dirpath, lo, hi):
    out = []
    for i in range(lo, hi + 1):
        p = os.path.join(dirpath, 'p%04d.txt' % i)
        if not os.path.exists(p):
            continue
        lines = []
        for ln in open(p, encoding='utf-8').read().split('\n'):
            t = ln.strip()
            if not t:
                continue
            if re.fullmatch(r'[0-9０-９•·\.\-]{1,6}', t):
                continue
            if t.startswith('焦氏易林注卷'):
                continue
            if len(t) <= 3 and re.fullmatch(r'[〇一二三四五六七八九十]+', t):
                continue
            lines.append(t)
        out.append('\n'.join(lines))
    return '\n'.join(out)

def split_blocks(text):
    text = norm(text)
    marks = []
    for m in re.finditer(r'([^\n，。、；：（）【】0-9]{1,3})之第[一二三四五六七八九十百]{1,4}', text):
        n = name_seq(m.group(1))
        if n:
            marks.append((m.start(), n))
    blocks = []
    for k, (pos, n) in enumerate(marks):
        end = marks[k + 1][0] if k + 1 < len(marks) else len(text)
        body = re.sub(r'^.*?之第[一二三四五六七八九十百]{1,4}', '', text[pos:end], flags=re.S)
        items = list(re.finditer(r'【(.{1,3}?)】', body))
        entries = []
        for i, m in enumerate(items):
            stop = items[i + 1].start() if i + 1 < len(items) else len(body)
            entries.append((m.group(1), body[m.end():stop]))
        if entries:
            blocks.append((n, entries))
    return blocks

def best_sim(flat, exp):
    """林辞整段与开头若干字的最高相似度，返回 (sim, 切点)"""
    exp = re.sub(r'\s+', '', exp)
    lo = max(8, len(exp) - 10)
    hi = min(len(flat), len(exp) + 8)
    best = (0.0, len(exp))
    for L in range(lo, hi + 1):
        r = difflib.SequenceMatcher(None, flat[:L], exp).ratio()
        r -= abs(L - len(exp)) * 0.012
        if r > best[0]:
            best = (r, L)
    return best

NOTE_START = re.compile(
    r'(?:(?:乾|坤|屯|蒙|需|讼|师|比|小畜|履|泰|否|同人|大有|谦|豫|随|蛊|临|观|噬嗑|贲|剥|复|无妄|大畜|颐|大过|坎|离|咸|恒|遁|大壮|晋|明夷|家人|睽|蹇|解|损|益|夬|姤|萃|升|困|井|革|鼎|震|艮|渐|归妹|丰|旅|巽|兑|涣|节|中孚|小过|既济|未济)(?:为|沟|汐|沩|象|伏|互|错|纳))'
    r'|通《|《|按|此|盖|互《')

def guess_cut(flat):
    for m in NOTE_START.finditer(flat):
        if m.start() >= 12:
            return m.start()
    return 24

def clean_note(s):
    s = s.replace('沟', '为').replace('汐', '为').replace('沩', '为')
    s = re.sub(r'良(?=[为象])', '艮', s)
    s = re.sub(r'(故|则|皆|亦|是|此|盖|又)日', r'\1曰', s)
    s = re.sub(r'[◎•·]', '', s)
    s = re.sub(r'\s+', '', s)
    return s.strip()

def align(entries, expect):
    """DP：把 entries 对齐到 expect 的序号上，允许两边跳过。返回 [(条目下标, 之卦序号, sim)]"""
    n, m = len(entries), len(expect)
    flats = [re.sub(r'\s+', '', e[1])[:60] for e in entries]
    sims = [[0.0] * m for _ in range(n)]
    cuts = [[0] * m for _ in range(n)]
    for i in range(n):
        for j in range(m):
            sims[i][j], cuts[i][j] = best_sim(flats[i], expect[j])
    dp = [[0.0] * (m + 1) for _ in range(n + 1)]
    bt = [[None] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            opts = [(dp[i + 1][j] - 0.28, ('skipE',)), (dp[i][j + 1] - 0.28, ('skipJ',))]
            s = sims[i][j]
            if s > 0.18:
                opts.append((s + dp[i + 1][j + 1], ('pair', s)))
            dp[i][j], bt[i][j] = max(opts, key=lambda t: t[0])
    out, i, j = [], 0, 0
    while i < n and j < m:
        b = bt[i][j]
        if b[0] == 'pair':
            out.append((i, j + 1, b[1]))
            i += 1
            j += 1
        elif b[0] == 'skipE':
            i += 1
        else:
            j += 1
    return out

def main():
    pages_dir, outp = sys.argv[1], sys.argv[2]
    lo = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    hi = int(sys.argv[4]) if len(sys.argv) > 4 else 10000
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    yl = json.load(open(os.path.join(root, 'data', 'yilin.json'), encoding='utf-8'))
    text = load_pages(pages_dir, lo, hi)
    blocks = {}
    for bseq, entries in split_blocks(text):
        if len(entries) < 15:
            continue
        # 标题漏识（如「履之第十」只在目录出现）：超长块按 64 条往后拆
        while len(entries) > 70:
            head, entries = entries[:64], entries[64:]
            if bseq not in blocks:
                blocks[bseq] = head
            bseq += 1
        if bseq not in blocks or len(entries) > len(blocks[bseq]):
            blocks[bseq] = entries
    res, stats = {}, {'配对': 0, '高置信': 0, '低置信': 0}
    for bseq in sorted(blocks):
        entries = blocks[bseq]
        expect = [yl.get('%d_%d' % (bseq, j), '') for j in range(1, 65)]
        pairs = align(entries, expect)
        for idx, j, sim in pairs:
            key = '%d_%d' % (bseq, j)
            flat = re.sub(r'\s+', '', entries[idx][1])
            exp = re.sub(r'\s+', '', expect[j - 1])
            if sim >= 0.6:
                cut = best_sim(flat, exp)[1]
            else:
                cut = guess_cut(flat)
            note = clean_note(flat[cut:])
            stats['配对'] += 1
            if sim >= 0.75:
                stats['高置信'] += 1
            elif sim >= 0.6:
                stats['低置信'] += 1
            if len(note) >= 4 and key not in res:
                res[key] = note
    json.dump(res, open(outp, 'w', encoding='utf-8'), ensure_ascii=False)
    print('本卦块', len(blocks), '配对', stats['配对'], '高置信', stats['高置信'],
          '低置信', stats['低置信'], '注条数', len(res))

if __name__ == '__main__':
    main()
