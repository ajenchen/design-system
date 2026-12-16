# 被擋下 / 推播之後重送的語料實測(Mechanism 16、17;2026-12-16,0.1.0-beta.168 eng 包)

> 狀態:reference(登記在 `governance/planning/registry.json`)。`stop_self_audit.sh` Mechanism 16(逐行重送)與 Mechanism 17(擋下 / 推播之後的續跑只留短話)的門檻出處、命中與誤擋、重算腳本。
> 規則正本:`packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「一題只答一次」第 4 點。待辦:BL-NEW-1(M16)、BL-NEW-3(M17)(合回時取號)。
> 錨例(逐字稿 52112fe1,0.1.0-beta.168 協調者對話):第 2051 行推播,2059 行沒再做事就接一段 4 行 364 字的正文(換了說法,M16 逐行比不到),
> 2061 行 user 原話「為何同樣的內容要重複傳給我那麼多次？工作規範有允許這樣嗎？？？」;2068 行被 M10 擋下,2078 行整則改寫重送(5 行 431 字)。

## 一、語料與量法

- 語料:本機主對話逐字稿 18 份(`~/.claude/projects/<project>/*.jsonl`,不含子代理)。每份逐字稿每一次 Stop(被擋下那一刻、下一則 user 訊息或背景通知之前、檔尾)
  照 hook 的範圍跑一次 hook 裡**同一段 jq**(腳本從 hook 原文取出,不另寫一份):M16 從最後一則 user 訊息起算,M17 從最後一則 user 訊息或背景通知起算。
- 長度 = 逐行(同 M16 的 norm:併空白、去清單 / 標題 / 引言 / 編號記號)扣掉空白、標點、符號之後的字數;一個字都不剩的行不算一行。
- 「做事」= 推播以外的任何工具呼叫。分界(推播 / 擋下)之後做了事再寫的,一律當新結果,M17 不量。

## 二、結果(2026-12-16 重算;腳本見第四節)

| 機制 | 判過的 Stop | 命中 | 命中分類 |
|---|---|---|---|
| M16 逐行重送(≥ 3 行或過半逐行相同) | 2143 | 24 | 抽看 11 筆都是真的重送;短更正 0 筆被擋 |
| M17 推播之後沒做事、也沒被擋就接文字(超過一行或 40 字) | 3282 | 1838 | 推播在前、正文在後的習慣寫法;M17 之後改成正文在前、推播放最後 |
| M17 被要求推播(M6)之後同上 | 同上 | 72 | 同上 |
| M17 其他擋下之後(≥ 3 行,且 > 600 字或 ≥ 被擋那一則 70%,被擋那一則 ≥ 150 字) | 同上 | 124 | 其中 32 筆是舊紀錄沒帶代號的「沒附出處」擋下(現在帶 `[stop:r2]`,不量)→ 有效 92 筆 |

- 判過的 Stop 數隨逐字稿增長(本對話仍在寫入),兩次重算差 14 次 Stop。
- 錨例兩筆都中:52112fe1 第 2067 行那次 Stop(2059 那段,`push|4|364`)、第 2082 行那次 Stop(2078 那段,`block:M10|5|431|364`)。
- 短更正不擋:擋下之後只有 1–2 行的續跑(語料 566 筆有字的續跑裡 321 筆)一律不到 3 行門檻;Tests 169b、170g、170h 守。
- 誤擋估計(擋下那一型,人工逐筆看,判「整則重講 / 合理補充 / 看不出」):
  - 第一批隨機 25 筆(含沒附出處那一型):整則重講 17、看不出 3、合理補充 5 —— 5 筆全是「補上出處」(被要求逐句補出處,本來就跟原文一樣長)→ 改成 r2 不量。
  - 第二批隨機 20 筆(扣掉沒附出處那一型):整則重講 14、看不出 4、合理補充 2(發版自我稽核擋下後「補逐項證據」、M13 擋下後「補兩句的授權範圍與出處」)。
  - 合計扣掉 r2 後的 40 筆:合理補充 2 筆(5%),連看不出的一起算上限 9 筆(23%)。兩批逐筆清單當時沒存檔(只留上面的計數);抽樣沒有分層,續跑長度比例 40–70% 那 64 筆沒另外抽。
  - 上線後的誤擋帳:`scripts/tools/agent-token-readback.mjs` 擋下帳的撤回規則 —— M16 / M17 擋下後那一則**不再命中同一支**(跑 `stop_self_audit.sh` 同一段 jq,執行時從 hook 取出)記「補了東西」,仍命中才記「只改說法」;所以照規定只送更正、或什麼都不重講,不會被記成誤擋(判定表與對照組在 `scripts/tests/tools/test-agent-token-readback.mjs`「擋下帳 M16 / M17」)。量不到的是 hook 自己判錯的那種誤擋(擋下前那一段不重判),只會多算真擋。
- 推播之後又被擋下的,續跑歸「其他擋下」那一列量(不再算推播那一型;Tests 86c、93 守)。
- 推播那一型(1838 + 72 筆)不是誤擋:規則本身就是「推播放在回覆最後、之後只留一句」,命中的都是推播在前、正文在後;上線初期會多擋到習慣改過來為止。

## 三、門檻怎麼定的

| 門檻 | 值 | 依據(本語料) |
|---|---|---|
| 推播之後的字數 | 一行、≤ 40 字 | 推播之後只有一行的 656 筆裡 372 筆 ≤ 39 字(「已推播。」3 字、「通知已送出,繼續執行。」9 字);協調者派工「例如不超過一行、≤ 40 字」 |
| 擋下之後最少幾行才量 | 3 行 | 擋下之後有字的續跑 566 筆:1 行 269、2 行 52;「更正上一則第 2 點:…」這類更正多半 1–2 行 |
| 比例 / 被擋那一則最少字數 | 70% / 150 字 | 被擋那一則 ≥ 200 字的 382 筆,續跑長度比例:< 10% 31、10–40% 188、40–70% 64、≥ 70% 99;≥ 70% 的抽看以整則重寫為主。這張分布取的是 ≥ 200 字;150 字這個下限沒有另列 150–199 字那一段的分布(AI 推導:往下放寬到 150 字,讓中等長度的回報也量得到) |
| 絕對上限 | 600 字 | 被擋那一則很短、續跑卻寫了一整篇(例:29 行 1031 字對 128 字)那一型 |
| r2(沒附出處)不量 | — | 第一批誤擋 5 筆全是逐句補出處 |

## 四、重算腳本(暫存區 3 天會清,原文收在這裡)

用法:把下面三支存成檔,`python3 <腳本> <repo 根> ~/.claude/projects/<project>/*.jsonl`(stats2 只吃逐字稿,repo 根寫在檔頭)。

### m16scan.py

```python
# Mechanism 16 語料重算:從 hook 取出同一段 jq,對每份逐字稿每一則 user 訊息起算的每一次 Stop 跑一次
# 用法:python3 m16scan.py <repo 根> <逐字稿.jsonl>...;輸出 {evaluated, hits},命中寫到 $TMPDIR/m16hits.json
import subprocess, sys, json, os, re
root=sys.argv[1]
hook=open(root+'/packages/design-system/ds-canonical/hooks/stop_self_audit.sh',encoding='utf-8').read()
start=hook.index("--argjson minchars \"$RESEND_MIN_CHARS\" --argjson mindup \"$RESEND_MIN_DUP_LINES\" '")+len("--argjson minchars \"$RESEND_MIN_CHARS\" --argjson mindup \"$RESEND_MIN_DUP_LINES\" '")
end=hook.index("' 2>/dev/null)", start)
prog=hook[start:end]
files=sys.argv[2:]
hits=[]; evaluated=0
for f in files:
    marks=subprocess.run(['bash','-c','source "$1"; governance_turn_marks "$2"','_',root+'/packages/design-system/ds-canonical/hooks/lib/_turn_boundary.sh',f],capture_output=True,text=True).stdout.split('\n')
    marks=[(int(a),b) for a,b in (m.split() for m in marks if m.strip())]
    lines=open(f,encoding='utf-8',errors='replace').read().split('\n')
    humans=[n for n,k in marks if k=='human']
    feedback=[n for n,k in marks if k=='feedback']
    for i,h in enumerate(humans):
        h2=humans[i+1] if i+1<len(humans) else len(lines)+1
        fbs=[x for x in feedback if h<x<h2]
        stops=[x-1 for x in fbs]+[h2-1]
        for p in stops:
            seg=lines[h:p]  # lines h+1..p (1-based)
            segtxt='\n'.join(seg)
            fb_rel=' '.join(str(x-h) for x in fbs if x<=p)
            if not fb_rel and '"PushNotification"' not in segtxt: continue
            evaluated+=1
            r=subprocess.run(['jq','-R','-r','-n','--arg','fb',(' '+fb_rel+' ') if fb_rel else ' ','--arg','notify','^PushNotification$','--argjson','minchars','10','--argjson','mindup','3',prog],input=segtxt,capture_output=True,text=True)
            out=r.stdout.strip()
            if out: hits.append({'file':os.path.basename(f),'turn':h,'stop':p,'hit':out})
print(json.dumps({'evaluated':evaluated,'hits':len(hits)}))
json.dump(hits,open(os.environ['TMPDIR']+'/m16hits.json','w'),ensure_ascii=False,indent=1)
```

### m17scan.py

```python
# Mechanism 17 語料重算:從 hook 取出同一段 jq,對每份逐字稿每一次 Stop(被擋下那一刻、下一則 user / 背景通知之前、檔尾)照 hook 的範圍跑一次
# 用法:python3 m17scan.py <repo 根> <逐字稿.jsonl>...;輸出 {evaluated, hits, byKind} 與每一筆命中(檔名前 8 碼、Stop 行號、命中字串)
import subprocess, sys, json, os, collections
root = sys.argv[1]
hook = open(root + '/packages/design-system/ds-canonical/hooks/stop_self_audit.sh', encoding='utf-8').read()
head = "--argjson minblocked \"$REDO_MIN_BLOCKED\" --argjson ratio \"$REDO_RATIO\" '"
start = hook.index(head) + len(head)
prog = hook[start:hook.index("' 2>/dev/null)", start)]
const = {k: hook.split('\n' + k + '=')[1].split('\n')[0] for k in ('REDO_PUSH_MAX_CHARS', 'REDO_MIN_LINES', 'REDO_MAX_CHARS', 'REDO_MIN_BLOCKED', 'REDO_RATIO')}
lib = root + '/packages/design-system/ds-canonical/hooks/lib/_turn_boundary.sh'
hits = []; evaluated = 0
for f in sys.argv[2:]:
    marks = subprocess.run(['bash', '-c', 'source "$1"; governance_turn_marks "$2"', '_', lib, f], capture_output=True, text=True).stdout.split('\n')
    marks = [(int(a), b) for a, b in (m.split() for m in marks if m.strip())]
    lines = open(f, encoding='utf-8', errors='replace').read().split('\n')
    starts = sorted(n for n, k in marks if k in ('human', 'wake'))
    fbs = sorted(n for n, k in marks if k == 'feedback')
    points = sorted(set([x - 1 for x in fbs] + [x - 1 for x in starts[1:]] + [len(lines)]))
    for p in points:
        s = max([x for x in starts if x <= p], default=0)
        if not s or p <= s: continue
        seg = '\n'.join(lines[s:p])
        fb_rel = ' '.join(str(x - s) for x in fbs if s < x <= p)
        if not fb_rel and '"PushNotification"' not in seg: continue
        evaluated += 1
        r = subprocess.run(['jq', '-R', '-r', '-n', '--arg', 'fb', ' ' + fb_rel + ' ', '--arg', 'notify', '^PushNotification$',
                            '--argjson', 'pushmax', const['REDO_PUSH_MAX_CHARS'], '--argjson', 'minlines', const['REDO_MIN_LINES'],
                            '--argjson', 'maxchars', const['REDO_MAX_CHARS'], '--argjson', 'minblocked', const['REDO_MIN_BLOCKED'],
                            '--argjson', 'ratio', const['REDO_RATIO'], prog], input=seg, capture_output=True, text=True)
        out = r.stdout.strip()
        if r.returncode: out = 'JQ-ERROR ' + r.stderr.strip()[:200]
        if out:
            legacy_cite = False
            if out.startswith('block:?|'):
                lastfb = max(x for x in fbs if s < x <= p)
                legacy_cite = 'PROPOSE-WITHOUT-CITE' in lines[lastfb - 1]
            hits.append({'file': os.path.basename(f)[:8], 'stop': p, 'hit': out, 'legacyCite': legacy_cite})
by = collections.Counter(h['hit'].split('|')[0] for h in hits)
print(json.dumps({'evaluated': evaluated, 'hits': len(hits), 'byKind': by, 'legacyUntaggedCiteHits': sum(h['legacyCite'] for h in hits), 'thresholds': const}, ensure_ascii=False))
json.dump(hits, open(os.environ['TMPDIR'] + '/eng168m17/m17hits.json', 'w'), ensure_ascii=False, indent=1)
```

### stats2.py(第三節的分布)

```python
# 每次 Stop:最後一個分界(擋下 / 推播)之後沒再做事、直接接的文字,跟分界之前同一則(上一個分界或起點之後)的文字比長度
import subprocess, sys, json, os, re, unicodedata
root = '/private/tmp/claude-501/ds168-eng'
lib = root + '/packages/design-system/ds-canonical/hooks/lib/_turn_boundary.sh'
def subst(s): return sum(1 for ch in s if not ch.isspace() and unicodedata.category(ch)[0] not in 'PSZ')
def norm(line):
    line = re.sub(r'\s+', ' ', line).strip()
    return re.sub(r'^([>#*+-]+ ?|[0-9]+[.)] ?)+', '', line).strip()
def measure(texts):
    sub = [norm(l) for t in texts for l in t.split('\n')]
    sub = [l for l in sub if subst(l) > 0]
    return len(sub), sum(subst(l) for l in sub), (sub[0][:70] if sub else '')
out = []
for f in sys.argv[1:]:
    marks = subprocess.run(['bash', '-c', 'source "$1"; governance_turn_marks "$2"', '_', lib, f], capture_output=True, text=True).stdout.split('\n')
    marks = [(int(a), b) for a, b in (m.split() for m in marks if m.strip())]
    kind = dict(marks)
    lines = open(f, encoding='utf-8', errors='replace').read().split('\n')
    starts = sorted(n for n, k in marks if k in ('human', 'wake'))
    fbs = sorted(n for n, k in marks if k == 'feedback')
    points = sorted(set([x - 1 for x in fbs] + [x - 1 for x in starts[1:]] + [len(lines)]))
    for p in points:
        s = max([x for x in starts if x <= p], default=0)
        if not s: continue
        ev = []
        for n in range(s + 1, p + 1):
            if kind.get(n) == 'feedback':
                t = ''
                try:
                    r = json.loads(lines[n - 1]); c = r.get('message', {}).get('content')
                    t = c if isinstance(c, str) else ' '.join(x.get('text', '') for x in c if isinstance(x, dict))
                except Exception: pass
                m = re.search(r'\[stop:([A-Za-z0-9_-]+)\]', t)
                tag = m.group(1) if m else ('M6?' if re.search(r'PushNotification|PUSH', t) else '?')
                ev.append(('b', 'feedback:' + tag, n, t[:120])); continue
            try: r = json.loads(lines[n - 1])
            except Exception: continue
            if not isinstance(r, dict) or r.get('type') not in (None, 'assistant'): continue
            msg = r.get('message')
            if not isinstance(msg, dict) or msg.get('role') != 'assistant': continue
            c = msg.get('content')
            if isinstance(c, str): ev.append(('t', c, n)); continue
            for x in c or []:
                if not isinstance(x, dict): continue
                if x.get('type') == 'text' and isinstance(x.get('text'), str): ev.append(('t', x['text'], n))
                elif x.get('type') == 'tool_use':
                    nm = str(x.get('name', ''))
                    ev.append(('b', 'push', n, '') if nm == 'PushNotification' else ('u', nm, n))
        bi = [i for i, e in enumerate(ev) if e[0] == 'b']
        if not bi: continue
        last = bi[-1]; after = ev[last + 1:]
        if any(e[0] == 'u' for e in after): continue
        prev = bi[-2] if len(bi) > 1 else -1
        # 分界之前「同一則」:上一個分界之後到這個分界之前的文字(中間做過事也算,那是被擋 / 推播的那一則)
        before = [e[1] for e in ev[prev + 1:last] if e[0] == 't']
        # 只算最後一段文字(最後一次做事之後):被擋那一則真正的回覆
        lastwork = max([i for i in range(prev + 1, last) if ev[i][0] == 'u'], default=prev)
        tail = [e[1] for e in ev[lastwork + 1:last] if e[0] == 't']
        la, ca, fa = measure([e[1] for e in after if e[0] == 't'])
        lb, cb, fb_ = measure(tail)
        pre_feedback = ev[last - 1][1] if last >= 1 and ev[last - 1][0] == 'b' else ''
        out.append({'file': os.path.basename(f)[:8], 'stop': p, 'boundary': ev[last][1], 'prevBoundary': pre_feedback, 'at': ev[last][2], 'reason': ev[last][3] if ev[last][0]=='b' else '',
                    'afterLines': la, 'afterChars': ca, 'afterFirst': fa, 'beforeLines': lb, 'beforeChars': cb, 'blockedNext': (p + 1) in fbs})
json.dump(out, open(os.environ['TMPDIR'] + '/eng168m17/stats2.json', 'w'), ensure_ascii=False, indent=1)
print(len(out))
```
