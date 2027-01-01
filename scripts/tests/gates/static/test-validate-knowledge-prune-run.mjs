#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: knowledge-prune 收尾驗證器 validate-knowledge-prune-run.mjs 真的會因為報告缺段、缺數字、Prune-Items 對不上而紅,
 *         而且段名是從 Phase 5 報告範本讀的,不是寫死在驗證器裡(2026-11-18 合回第一波時接進 PR 必過 CI,原本只在夜間 harness);
 *         --commits-only 的標記與 auto(2026-11-20 WP-21,ci.yml 每支 PR 跑 `--commits-only auto`)也照宣告運作 ——
 *         標記是 HEAD 的祖先時只檢查標記之後的 commit,不是祖先時照原區間檢查、不報錯;auto 的 base 依 CI / GITHUB_BASE_REF 取;
 *         (n) 修元件的 commit 要寫「同類元件:」(提交當下與區間各一面;該擋的擋、註解 / 範例 / 合併 / 還原 / rebase / 只改字不擋);
 *         Phase0-After 第四格(memory 索引條數,2026-12-07 BL-017 D8-01)在 tree 裡的範本寫了佔位字之後必填、四格後面不得接字
 *   紅: (a)–(m) 每一項各拿掉一段 → 驗證器 exit 1 並點名缺的那一段 / ID / commit;範本段名改掉 → 原本齊全的報告紅在新段名;
 *       同一個區間拿掉標記 → 紅在標記之前那一則壞訊息;標記之後的壞訊息、旁支標記(不在祖先鏈)下的壞訊息 → 照樣紅;
 *       auto 在 PR 形狀與 CI push 形狀下遇到不合格的 prune commit → 紅,找不到 base → exit 2;
 *       段名改掉而指標沒跟著改 → 紅(起點就斷的不算這一輪);盲讀沒寫、只問一題、有答錯 → 紅;--inventory 該列的列得出、不該列的不列;
 *       每一次「拿掉」先確認被換掉的字串真的存在,換不到就讓本測試自己紅(防沒改到東西而假綠)
 *   綠: 同一份齊全 fixture(含實際報告常見寫法)必須 exit 0,而且印得出讀到的資料量(findings 的 ID 數、區間 commit 數),
 *       證明不是讀到空的而放行;fixture 全建在拋棄式 tmp repo、時區固定,重複跑結果相同
 *   不保證:早於第四格的「Phase0-After: 203/58/31983 待量」仍放行(PHASE0_FORMAT 沒有結尾錨點;只剩歷史 commit 走得到);
 *     (j) 認的是「那一行提到 user」的引文,原話若沒標來源就看不到;(k) 認檔名,用程式拼出路徑的讀者看不到。
 *
 * meta-test for validate-knowledge-prune-run.mjs —— 兩面對照組:
 *   綠面:同一份齊全的 fixture(報告 + findings + snapshot + 一個拋棄式 git repo)必須 exit 0,而且印得出它真的讀到了資料
 *         (findings 幾個 ID、區間幾個 commit、幾個早於本規則);實際報告常見的寫法(表格版 Metric delta、標題前加編號、
 *         D2 的「儀器全盲、無候選」)也要綠 —— 太嚴會誤紅。
 *   紅面:(a)–(m) 每一項各拿掉一段 → exit 1,而且「❌ (字母)」那一行點名缺的那一段 / 那個 ID / 那個 commit;
 *         把範本的段名改掉 → 原本齊全的報告改紅在新段名,證明段名真的是從範本讀的;
 *         範本讀不到 / 缺代號、參數不齊、--commits-only 區間是空的 → exit 2(量具讀不到東西,不是綠也不是報告的錯)。
 *   每一次「拿掉一段」都先確認被換掉的字串真的存在,換不到就讓本測試自己紅 —— 否則對照組會因為沒改到東西而假綠。
 *
 * 安全:git fixture 一律建在 os.tmpdir() 的 mkdtemp 目錄,子行程拿到的環境拿掉 GIT_DIR 等變數、不讀使用者的 git 設定;
 * 結束時整個刪掉。不碰呼叫端的 repo。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const VALIDATOR = join(HERE, '../../../gates/static/validate-knowledge-prune-run.mjs')
const TEMPLATE = join(HERE, '../../../../packages/design-system/ds-canonical/skills/knowledge-prune/references/phase5-report-template.md')
const RULE_FILE = 'scripts/gates/static/validate-knowledge-prune-run.mjs'

const ENV = (() => {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }
  for (const key of Object.keys(env)) {
    if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|COMMON_DIR|NAMESPACE|PREFIX)$/.test(key)) delete env[key]
  }
  Object.assign(env, {
    GIT_AUTHOR_NAME: 'Prune Meta Test', GIT_AUTHOR_EMAIL: 'prune-meta-test@example.invalid',
    GIT_COMMITTER_NAME: 'Prune Meta Test', GIT_COMMITTER_EMAIL: 'prune-meta-test@example.invalid',
    // user 實際的時區:snapshot ts 是 UTC、報告標題是本地日期,這裡跑才看得到跨午夜那種誤紅
    TZ: 'Asia/Taipei',
  })
  return env
})()

const WORK = mkdtempSync(join(tmpdir(), 'knowledge-prune-validator-meta-'))
let failures = 0
let cases = 0

function git(cwd, args, input) {
  return execFileSync('git', args, { cwd, env: ENV, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim()
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
  return path
}

/** 建一個拋棄式 repo;commits = [{ files, message }]。回傳各 commit 的 sha。 */
function makeRepo(name, commits) {
  const root = join(WORK, name)
  mkdirSync(root, { recursive: true })
  git(root, ['init', '-q'])
  const shas = []
  for (const commit of commits) {
    for (const [path, text] of Object.entries(commit.files ?? {})) write(join(root, path), text)
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '--allow-empty', '-F', '-'], commit.message)
    shas.push(git(root, ['rev-parse', 'HEAD']))
  }
  return { root, shas }
}

function run(cwd, args, env = ENV) {
  // `--` 先收掉 node 自己的旗標:harness 的來源審查要能證明腳本前面沒有動態旗標
  const result = spawnSync(process.execPath, ['--', VALIDATOR, ...args], { cwd, env, encoding: 'utf8' })
  return { status: result.status, out: `${result.stdout}${result.stderr}` }
}

/** `--commits-only auto` 讀 CI / GITHUB_BASE_REF 決定 base:每一格明寫這兩個值,不吃跑測試那台機器(CI 上本身就是 CI=true)的值。 */
const envWith = (overrides) => ({ ...ENV, ...overrides })

function record(name, ok, out) {
  cases += 1
  if (ok) {
    console.log(`✓ ${name}`)
    return
  }
  failures += 1
  console.error(`✗ ${name}\n${out.split('\n').map((line) => `    ${line}`).join('\n')}`)
}

/** 紅面:exit 1,而且至少有一行同時含「❌ (字母)」與每一個指名字串。 */
function expectRed(name, result, letter, mentions) {
  const lines = result.out.split('\n').filter((line) => line.startsWith(`❌ (${letter})`))
  const named = lines.some((line) => mentions.every((mention) => line.includes(mention)))
  record(`紅 (${letter}) ${name}`, result.status === 1 && named, result.out)
}

function expectGreen(name, result, mentions = []) {
  record(`綠 ${name}`, result.status === 0 && !result.out.includes('❌') && mentions.every((mention) => result.out.includes(mention)), result.out)
}

function expectInstrument(name, result, mention) {
  record(`exit 2 ${name}`, result.status === 2 && result.out.includes(mention), result.out)
}

/** 把 text 裡的 from 換成 to;from 不存在 = 對照組沒改到東西,直接丟例外讓本測試紅。 */
function mutate(text, from, to) {
  if (!text.includes(from)) throw new Error(`對照組沒改到東西:找不到「${from}」`)
  return text.replace(from, to)
}

function mutateAll(text, from, to) {
  return mutate(text, from, to).replaceAll(from, to)
}

// ─────────────────────────────── fixture ───────────────────────────────

const PRUNE_MESSAGE = (subject, items, extra = '') =>
  `${subject}\n\n改了什麼、為什麼。\n\nPrune-Items: ${items}\nPhase0-After: 203/58/31983\n${extra}\nCo-Authored-By: Prune Meta Test <prune-meta-test@example.invalid>\n`

const SPEC = 'packages/design-system/src/components/Alert/alert.spec.md'
// 起點那棵樹要有知識檔:(m) 從它算「常讀的大塊」,一份都沒有是量具讀不到
const KNOWLEDGE = { 'AGENTS.md': '# 指引\n', [SPEC]: '# 提示條\n' }

const BASE_COMMITS = [
  { files: { 'README.md': '起點\n', ...KNOWLEDGE }, message: 'chore: 起點\n' },
  // 早於本規則(tree 裡還沒有 validator):沒有 trailer 也只會被列出、不檢查
  { files: { 'docs/a.md': 'a\n' }, message: 'prune(knowledge-prune D1-01): 早於本規則的 commit\n' },
  { files: { [RULE_FILE]: '// fixture:規則從這個 commit 起生效\n', 'docs/b.md': 'b\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune D1-02): 重複段落改成指標', 'D1-02') },
  { files: { 'docs/c.md': 'c\n' }, message: PRUNE_MESSAGE('fix(knowledge-prune 反駁 #1): memory 前後矛盾', 'D4-03', 'Prune-Scope: full\n') },
  // 只在內文提到 knowledge-prune:不是 prune commit,不檢查
  { files: { 'docs/d.md': 'd\n' }, message: 'docs(audit X): 修一個連結\n\n內文提到 knowledge-prune SKILL,但這不是 prune commit。\n' },
]

const base = makeRepo('base', BASE_COMMITS)
const [BASE_SHA, OLD_SHA, C_SHA, D_SHA, DOCS_SHA] = base.shas
const short = (sha) => sha.slice(0, 8)

const REPORT = `# Prune report(2026-11-18,fixture)

## 1. Metric delta
- Bootstrap instructions: 203 → 203(0 行)
- MEMORY.md: 18 → 18(0 條目 / 0 檔)
- Total spec.md: 28,286 → 28,286(0 行)
- Hooks: 58 → 57(-1 個 hook retired)
- Skills: 25 → 25(0 個 skill retired)
- 固定載入(DS 端): 88,000 → 80,000 字元
- 固定載入(產品端): 21,000 → 21,000 字元
- 改一個元件要讀(中位數): 90,000 → 80,000 字元
- 檢查總量: 210 → 209(job + .mjs + hook)
- **Retire rate: 2.5% = retired 1 / total 40**(target ≥ 5%)

## 處置總表
| 處置 | 項數 | 依據 |
|---|---|---|
| 合併 | 1 | 舊錯例仍紅、合法例外仍放行、無關案例不變、近似情境推得出同一答案(盲讀 2/2) |
| 退場 | 0 | |

## 常讀的大塊
| 檔 | 前 → 後 | 處置 |
|---|---|---|
| AGENTS.md | 4 → 4 | 保留:每次都要用 |
| packages/design-system/src/components/Alert/alert.spec.md | 5 → 5 | 保留:沒有重複 |
| packages/design-system/ds-canonical/rules/sample.md | 40 → 20 | 合併 |
| governance/memory/feedback_sample.md | 60 → 5 | 退場 |

## 機器時間與 token
- 一輪 PR CI 294 → 280 機器分;小任務 token 量不到(沒有對照紀錄)

## 2. Retired(實際)
- \`check_old_rule.sh\`:併進 \`check_new_rule.sh\`(${short(C_SHA)})。確認無引用:\`git grep -n check_old_rule HEAD -- .\` → 0 筆

## 沒掉東西的證明
- 無

## 3. 未達 retire target rationale(若 < 5%)
- 這輪找到的大多是寫得不實的段落,修正不會讓公式項目變少;不為湊數字刪真的保護。

## 4. 逐維三選一(D1–D10)
| 維 | 判定 | 已做(commit) | 沒做(理由寫在「逐項結局」) |
|---|---|---|---|
| D1 重複 | 有候選 1 | D1-02 | |
| D2 dead / stale | 儀器全盲、無候選 | | |
| D3 | 無候選 | | |
| D4 | 有候選 1 | D4-03 | |
| D5 | 無候選 | | |
| D6 | 儀器全盲 | | |
| D7 | 儀器全盲 | | |
| D8 | 無候選 | | |
| D9 | 有候選 1 | | D9-01 |
| D10 | 無候選 | | |

## 5. 逐項結局(Phase 1 每個 ID 一列)
- D1-02:${short(C_SHA)}
- D4-03:${short(D_SHA)}
- D9-01:沒做 —— 要改 tsx 的標記,knowledge-prune 不動 code(SKILL.md Non-goals),交給 /design-system-audit

## 6. Human-only pending(只限產品/UI/UX SSOT 的真取捨)
- 無

## 7. 被擋的指令
- 原指令:\`git commit --amend -F msg.txt\`;訊息:被分類器擋下;影響:commit 訊息裡的一個數字沒能更正,改在本報告更正

## Self-improvement capture
- **新發現 prune pattern**:「檔名:行號」引用會漂,一律寫段名
- **新確立 anti-bloat rule**:無
- **下次 prune trigger 建議**:開遙測滿 6 個月再跑 D2 / D6 / D7

\`\`\`sh
# 這行在程式碼區塊裡,不是標題
git log --oneline
\`\`\`
`

const FINDINGS = `# Phase 1 findings(fixture)
- D1-02 [P1]:同一條規則在三個地方完整重述
- D4-03 [P0]:memory 自相矛盾
- D9-01 [P2E]:tsx 裡的無出處句
`

// base 寫短 sha,和 11-17 那筆真的 snapshot(`"base":"ac52e21e"`)同一種寫法
const snapshotFor = (baseSha) => [
  { ts: '2026-11-18T01:00:00Z', schema_version: 'v3', tag: 'auto-daily', instruction_lines: 203, hooks_total: 58 },
  { ts: '2026-11-18T04:00:00Z', tag: 'knowledge-prune', base: short(baseSha), retire_rate: 0.025, retired: 1, total_before: 40, instruction_lines: 203, hooks_total: 57 },
  // 開遙測時 stop hook 會在之後再追加 auto-daily:檔案最後一行不是 prune 那一行,validator 不得因此誤紅
  { ts: '2026-11-19T01:00:00Z', schema_version: 'v3', tag: 'auto-daily', instruction_lines: 203, hooks_total: 57 },
].map((entry) => JSON.stringify(entry)).join('\n') + '\n'
const SNAPSHOT = snapshotFor(BASE_SHA)

const files = (name, { report = REPORT, findings = FINDINGS, snapshot = SNAPSHOT } = {}) => {
  const dir = join(WORK, 'inputs', name)
  return {
    report: write(join(dir, 'prune-report.md'), report),
    findings: write(join(dir, 'phase1-findings.md'), findings),
    snapshot: write(join(dir, 'metric-snapshots.jsonl'), snapshot),
  }
}

const full = (name, inputs = {}, { repo = base, extra = [] } = {}) => {
  const paths = files(name, { snapshot: snapshotFor(repo.shas[0]), ...inputs })
  return run(repo.root, ['--report', paths.report, '--findings', paths.findings, '--snapshot', paths.snapshot, '--base', repo.shas[0], ...extra])
}

try {
  // ─────────── 綠面 ───────────
  expectGreen('齊全的 fixture(含 D2「儀器全盲、無候選」、標題前加編號、snapshot 最後一行是 auto-daily)', full('green'), [
    '✅ (a)', '✅ (b)', '✅ (c)', '✅ (d)', '✅ (e)', '✅ (f)', '✅ (g)', '✅ (h)', '✅ (i)',
    'findings 3 個 ID', '區間 4 個 commit', 'prune commit 3 個(檢查 2、早於本規則 1)', `${short(OLD_SHA)}「prune(knowledge-prune D1-01)`,
  ])
  expectGreen('Metric delta 寫成表格(2026-11-17 實際報告的寫法)', full('green-table', {
    report: mutate(REPORT, `- Bootstrap instructions: 203 → 203(0 行)
- MEMORY.md: 18 → 18(0 條目 / 0 檔)
- Total spec.md: 28,286 → 28,286(0 行)
- Hooks: 58 → 57(-1 個 hook retired)
- Skills: 25 → 25(0 個 skill retired)`, `| 項目 | 前 → 後 |
|---|---|
| Bootstrap instructions(AGENTS.md + CLAUDE.md) | 203 → 203 行(0) |
| MEMORY.md 索引條數 | 18 → 18(0) |
| Total spec.md | 97 檔 / 28,286 行 → 97 檔 / 28,286 行(0) |
| Hooks(session_start Check 7 的算法) | 58 → 57(−1) |
| Skills | 25 → 25(0) |`),
  }))
  expectGreen('Retire rate ≥ target 時可以沒有「未達 retire target rationale」段', full('green-above-target', {
    report: mutate(mutate(mutate(REPORT, '2.5% = retired 1 / total 40', '5.0% = retired 2 / total 40'), '\n## 沒掉東西的證明', '- `docs/old.md`:併進 `docs/new.md`。`git grep -n old.md HEAD -- .` → 0 筆\n\n## 沒掉東西的證明'), `## 3. 未達 retire target rationale(若 < 5%)
- 這輪找到的大多是寫得不實的段落,修正不會讓公式項目變少;不為湊數字刪真的保護。
`, ''),
    snapshot: mutate(SNAPSHOT, '"retire_rate":0.025,"retired":1', '"retire_rate":0.05,"retired":2'),
  }))
  expectGreen('--commits-only:早於本規則的逐一列出、只在內文提到 knowledge-prune 的不檢查', run(base.root, ['--commits-only', `${BASE_SHA}..HEAD`]), [
    '✅ (i)', 'prune commit 3 個(檢查 2、早於本規則 1)', `· ${short(OLD_SHA)}「prune(knowledge-prune D1-01)`,
  ])

  // ─────────── 紅面:(a)–(m) 每一項各拿掉一段 ───────────
  expectRed('拿掉「Self-improvement capture」整段', full('a-section', {
    report: REPORT.slice(0, REPORT.indexOf('## Self-improvement capture')),
  }), 'a', ['Self-improvement capture'])
  expectRed('拿掉「下次 prune trigger 建議」小項', full('a-row', {
    report: mutate(REPORT, '- **下次 prune trigger 建議**:開遙測滿 6 個月再跑 D2 / D6 / D7\n', ''),
  }), 'a', ['下次 prune trigger 建議'])
  {
    // 段名從範本讀:把範本的段名改掉,原本齊全的報告就要紅在新段名上
    const renamed = write(join(WORK, 'templates', 'renamed.md'),
      mutate(readFileSync(TEMPLATE, 'utf8'), '### Human-only pending(', '### Human-only 待決('))
    expectRed('範本把「Human-only pending」改名成「Human-only 待決」→ 齊全的報告紅在新段名', full('a-template', {}, { extra: ['--template', renamed] }), 'a', ['Human-only 待決'])
  }
  expectRed('Metric delta「Hooks」沒有數字', full('b', {
    report: mutate(REPORT, '- Hooks: 58 → 57(-1 個 hook retired)', '- Hooks: 待補'),
  }), 'b', ['Hooks'])
  expectRed('Metric delta 少了「Skills」列', full('b-missing', {
    report: mutate(REPORT, '- Skills: 25 → 25(0 個 skill retired)\n', ''),
  }), 'b', ['Skills'])
  expectRed('Retire rate 百分比和 N / M 對不上', full('c', {
    report: mutate(REPORT, '2.5% = retired 1 / total 40', '3.5% = retired 1 / total 40'),
  }), 'c', ['3.5%', '1 / 40'])
  expectRed('報告裡第二行 Retire rate 寫 2 / 40(本身算得對,但和第一行 1 / 40 不一致)', full('c-two-lines', {
    report: mutate(REPORT, '- 這輪找到的大多是寫得不實的段落,修正不會讓公式項目變少;不為湊數字刪真的保護。',
      '- 這輪找到的大多是寫得不實的段落,修正不會讓公式項目變少;不為湊數字刪真的保護。\n- Retire rate: 5.0% = retired 2 / total 40'),
  }), 'c', ['前後不一致', '1 / 40', '2 / 40'])
  expectRed('低於 target 卻把 rationale 段寫成「無」', full('c-rationale', {
    report: mutate(REPORT, '- 這輪找到的大多是寫得不實的段落,修正不會讓公式項目變少;不為湊數字刪真的保護。', '- 無'),
  }), 'c', ['未達 retire target rationale'])
  expectRed('D2 同時寫了兩個判定', full('d-two', {
    report: mutate(REPORT, '| D2 dead / stale | 儀器全盲、無候選 |', '| D2 dead / stale | 儀器全盲;其他子項有候選 2 |'),
  }), 'd', ['D2'])
  expectRed('少了 D7 那一列', full('d-missing', {
    report: mutate(REPORT, '| D7 | 儀器全盲 | | |\n', ''),
  }), 'd', ['D7'])
  expectRed('「有候選」沒寫 N', full('d-number', {
    report: mutate(REPORT, '| D9 | 有候選 1 |', '| D9 | 有候選 |'),
  }), 'd', ['D9', '數字'])
  expectRed('Retired 那一項拿掉 grep 指令', full('e', {
    report: mutate(REPORT, '確認無引用:`git grep -n check_old_rule HEAD -- .` → 0 筆', '確認無引用'),
  }), 'e', ['Retired', 'check_old_rule.sh'])
  const GREP = '`git grep -n check_old_rule HEAD -- .`'
  expectRed('找讀者的指令接了 head:截斷 = 證明不了沒有讀者', full('e-head', {
    report: mutate(REPORT, GREP, '`git grep -n check_old_rule HEAD -- . | head -5`'),
  }), 'e', ['截斷'])
  expectRed('用 rg 卻沒帶 -uu:.ignore 與隱藏目錄裡的讀者看不到', full('e-rg', {
    report: mutate(REPORT, GREP, '`rg -n check_old_rule .`'),
  }), 'e', ['-uu'])
  expectGreen('rg 帶 -uu', full('e-rg-uu', { report: mutate(REPORT, GREP, '`rg -uu -n check_old_rule .`') }), ['✅ (e)'])
  expectRed('Retire rate 說 retired 2,Retired 只列 1 項', full('e-count', {
    report: mutate(REPORT, '2.5% = retired 1 / total 40', '5.0% = retired 2 / total 40'),
    snapshot: mutate(SNAPSHOT, '"retire_rate":0.025,"retired":1', '"retire_rate":0.05,"retired":2'),
  }), 'e', ['列了 1 項', 'retired 2'])
  expectRed('Retired 寫「無」但 Retire rate 說 retired 1', full('e-none', {
    report: mutate(REPORT, /- `check_old_rule\.sh`[^\n]*/.exec(REPORT)[0], '- 無'),
  }), 'e', ['retired 1'])
  expectRed('「被擋的指令」段是空的', full('f-empty', {
    report: mutate(REPORT, /- 原指令:[^\n]*\n/.exec(REPORT)[0], ''),
  }), 'f', ['被擋的指令'])
  expectRed('拿掉「Human-only pending」整段', full('f-missing', {
    report: mutate(REPORT, '## 6. Human-only pending(只限產品/UI/UX SSOT 的真取捨)\n- 無\n', ''),
  }), 'f', ['Human-only pending'])
  expectRed('snapshot 的 retired 和報告不一致', full('g-retired', {
    snapshot: mutate(SNAPSHOT, '"retired":1', '"retired":2'),
  }), 'g', ['retired=2'])
  expectRed('snapshot 的 total_before 和報告不一致(41 對 40)', full('g-total', {
    snapshot: mutate(SNAPSHOT, '"total_before":40', '"total_before":41'),
  }), 'g', ['total_before=41', '40'])
  expectRed('snapshot 的 retire_rate 和報告不一致(0.05 對 1 / 40)', full('g-rate', {
    snapshot: mutate(SNAPSHOT, '"retire_rate":0.025', '"retire_rate":0.05'),
  }), 'g', ['retire_rate=0.05', '1 / 40'])
  // 認 base 不認日期:日期不同但 base 相同就是同一輪;base 不同才是別輪的 snapshot
  expectRed('snapshot 的 base 不是這輪的 --base(別一輪寫的)', full('g-base', {
    snapshot: mutate(SNAPSHOT, `"base":"${short(BASE_SHA)}"`, `"base":"${short(C_SHA)}"`),
  }), 'g', ['base', short(C_SHA)])
  expectRed('snapshot 那一筆沒有 base', full('g-no-base', {
    snapshot: mutate(SNAPSHOT, `"base":"${short(BASE_SHA)}",`, ''),
  }), 'g', ['沒有 base'])
  expectGreen('ts 是 UTC 前一天(2026-11-17T17:55:55Z = 台灣 11-18 01:55)、報告標題 2026-11-18:不得誤紅', full('g-midnight', {
    snapshot: mutate(SNAPSHOT, '"ts":"2026-11-18T04:00:00Z"', '"ts":"2026-11-17T17:55:55Z"'),
  }), ['✅ (g)'])
  expectRed('snapshot 沒有 knowledge-prune 那一行(只剩 auto-daily)', full('g-tag', {
    snapshot: mutate(SNAPSHOT, '"tag":"knowledge-prune"', '"tag":"auto-daily"'),
  }), 'g', ['knowledge-prune'])
  expectRed('拿掉 D9-01 的結局', full('h-missing', {
    report: mutate(REPORT, /- D9-01:[^\n]*\n/.exec(REPORT)[0], ''),
  }), 'h', ['D9-01'])
  expectRed('D9-01 的理由寫「下次再做」', full('h-banned', {
    report: mutate(REPORT, '要改 tsx 的標記,knowledge-prune 不動 code(SKILL.md Non-goals),交給 /design-system-audit', '下次再做'),
  }), 'h', ['D9-01', '下次再做'])
  expectRed('D9-01 的理由寫「時間不夠」', full('h-time', {
    report: mutate(REPORT, '要改 tsx 的標記,knowledge-prune 不動 code(SKILL.md Non-goals),交給 /design-system-audit', '這輪時間不夠'),
  }), 'h', ['D9-01', '時間不夠'])
  for (const reason of ['省工', 'context budget 用完']) {
    expectRed(`D9-01 的理由寫「${reason}」`, full(`h-${reason.length}`, {
      report: mutate(REPORT, '要改 tsx 的標記,knowledge-prune 不動 code(SKILL.md Non-goals),交給 /design-system-audit', reason),
    }), 'h', ['D9-01', '這不是理由'])
  }
  expectRed('D9-01 的理由只寫「無」', full('h-none', {
    report: mutate(REPORT, '要改 tsx 的標記,knowledge-prune 不動 code(SKILL.md Non-goals),交給 /design-system-audit', '無'),
  }), 'h', ['D9-01', '沒有理由'])
  expectGreen('已做完的那一列描述裡出現「下次再做」不誤紅', full('h-done-mentions', {
    report: mutate(REPORT, `- D1-02:${short(C_SHA)}`, `- D1-02:${short(C_SHA)}(刪掉「下次再做」那句重述)`),
  }), ['✅ (h)'])
  expectRed('D1-02 的 sha 換成區間外的 commit(起點本身)', full('h-sha', {
    report: mutate(REPORT, `- D1-02:${short(C_SHA)}`, `- D1-02:${short(BASE_SHA)}`),
  }), 'h', ['D1-02', short(BASE_SHA)])
  expectRed('findings 讀不到任何 ID', full('h-empty', {
    findings: '# Phase 1 findings\n這份清單沒有照格式寫,一個 ID 都讀不到。\n',
  }), 'h', ['讀不到任何 ID'])
  {
    // 「sha 在區間裡」是代理:要的是「那個 commit 處理了這個 ID」,所以引用的 commit 要用它的 Prune-Items 交叉比對
    const D9_LINE = /- D9-01:[^\n]*/.exec(REPORT)[0]
    expectRed('D9-01 引用區間內、但 Prune-Items 只有 D1-02 的 commit', full('h-other-items', {
      report: mutate(REPORT, D9_LINE, `- D9-01:${short(C_SHA)}`),
    }), 'h', ['D9-01', short(C_SHA), 'Prune-Items 沒有 D9-01'])
    expectRed('D9-01 引用區間內、規則生效後的非 prune commit', full('h-not-prune', {
      report: mutate(REPORT, D9_LINE, `- D9-01:${short(DOCS_SHA)}`),
    }), 'h', ['D9-01', short(DOCS_SHA), '不是 prune commit'])
    expectGreen('D9-01 引用早於本規則的 commit:只核對在區間內,並逐一印出', full('h-grandfathered', {
      report: mutate(REPORT, D9_LINE, `- D9-01:${short(OLD_SHA)}`),
    }), ['✅ (h)', `· D9-01 引用的 ${short(OLD_SHA)} 早於本規則`])
    expectGreen('開頭就寫「沒做」的列,理由裡提到區間內的 sha 不當成結局', full('h-skip-mentions-sha', {
      report: mutate(REPORT, D9_LINE, `- D9-01:沒做 —— ${short(C_SHA)} 處理 D1-02 時評估過,要改 tsx 的標記,交給 /design-system-audit`),
    }), ['✅ (h)'])
    const own = makeRepo('h-own', [...BASE_COMMITS, {
      files: { 'docs/e.md': 'e\n' },
      message: PRUNE_MESSAGE('prune(knowledge-prune D9-01): tsx 裡的無出處句', 'D9-01', 'Prune-Priority: P2E\n'),
    }])
    const ownReport = mutate(mutateAll(mutateAll(REPORT, short(C_SHA), short(own.shas[2])), short(D_SHA), short(own.shas[3])), D9_LINE, `- D9-01:${short(own.shas[5])}`)
    expectGreen('D9-01 引用 Prune-Items 列了 D9-01 的 commit', full('h-own', { report: ownReport }, { repo: own }), ['✅ (h)', '✅ (i)'])
  }
  {
    // (j)(k) 真的刪東西的區間:規則檔裡一句 user 原話、一句一般引文,和一支還有人讀的檢查腳本
    const RULES = 'packages/design-system/ds-canonical/rules/sample.md'
    const GATE = 'scripts/gates/static/old-gate.mjs'
    const WORDS = 'user 2026-08-04 原話「我說可以就是可以,就是授權」'
    const before = { [RULES]: `# 規則\n${WORDS}\n一般說明「沒有人的原話而已」\n`, [GATE]: '// 舊檢查\n', '.github/workflows/ci.yml': 'run: node scripts/gates/static/old-gate.mjs\n', 'governance/planning/log.md': '當時加了 old-gate.mjs\n' }
    const lossy = (name, after) => {
      const repo = makeRepo(name, [{ files: { ...KNOWLEDGE, ...before }, message: 'chore: 起點\n' }, ...BASE_COMMITS.slice(1)])
      for (const [path, text] of Object.entries(after)) {
        if (text === null) rmSync(join(repo.root, path))
        else write(join(repo.root, path), text)
      }
      git(repo.root, ['add', '-A'])
      git(repo.root, ['commit', '-q', '-m', 'docs: 整理'])
      const report = mutateAll(mutateAll(REPORT, short(C_SHA), short(repo.shas[2])), short(D_SHA), short(repo.shas[3]))
      return { repo, report }
    }
    const row = (report, text) => mutate(report, '## 沒掉東西的證明\n- 無', `## 沒掉東西的證明\n${text}`)
    const TEXT_GONE = '# 規則\n一般說明「沒有人的原話而已」\n'

    const lost = lossy('j-lost', { [RULES]: TEXT_GONE })
    expectRed('user 原話從整個 repo 消失', full('j-lost', { report: lost.report }, { repo: lost.repo }), 'j', [RULES, '我說可以就是可以,就是授權'])
    expectGreen('消失的引文寫明不是 user 原話', full('j-explained', { report: row(lost.report, '- 引文「我說可以就是可以,就是授權」:fixture 自己編的句子,不是 user 說的') }, { repo: lost.repo }), ['✅ (j)', '消失 1 句'])
    expectRed('只列引文、沒寫理由', full('j-no-reason', { report: row(lost.report, '- 引文「我說可以就是可以,就是授權」') }, { repo: lost.repo }), 'j', ['我說可以就是可以,就是授權'])
    const moved = lossy('j-moved', { [RULES]: TEXT_GONE, 'packages/design-system/ds-canonical/rules/home.md': '# 新住處\nuser 原話「我說可以就是可以,\n就是授權」\n' })
    expectGreen('原話跟著搬到新住處(只換了行)', full('j-moved', { report: moved.report }, { repo: moved.repo }), ['✅ (j)'])

    // 「user 原話」標在帶頭那一行、引文在下一行;帶頭行沒提到 user 的同形段落不算
    const MEMO = 'governance/memory/feedback_sample.md'
    const memo = (lead) => `# 規則\n\n${lead}\n> 「那你要怎麼評斷哪些要強制哪些不強制?」\n\n- 沒有出處的條目\n  - 「這一句只是舉例說明」\n`
    const memoRepo = (name, lead) => {
      const repo = makeRepo(name, [{ files: { ...KNOWLEDGE, [MEMO]: memo(lead) }, message: 'chore: 起點\n' }, ...BASE_COMMITS.slice(1)])
      write(join(repo.root, MEMO), '# 規則\n')
      git(repo.root, ['add', '-A'])
      git(repo.root, ['commit', '-q', '-m', 'docs: 整理'])
      return { repo, report: mutateAll(mutateAll(REPORT, short(C_SHA), short(repo.shas[2])), short(D_SHA), short(repo.shas[3])) }
    }
    const led = memoRepo('j-lead', '**Why**(user 2026-05-27 verbatim):')
    expectRed('原話標在上一行的也算', full('j-lead', { report: led.report }, { repo: led.repo }), 'j', [MEMO, '那你要怎麼評斷哪些要強制哪些不強制?'])
    const plain = memoRepo('j-lead-plain', '**例**(教學用):')
    expectGreen('同一種寫法、上一行沒提到 user → 不算原話', full('j-lead-plain', { report: plain.report }, { repo: plain.repo }), ['✅ (j)', '刪改到 0 句'])

    const dangling = lossy('k-dangling', { [GATE]: null })
    const danglingResult = full('k-dangling', { report: dangling.report }, { repo: dangling.repo })
    expectRed('刪掉的檢查還有 workflow 在呼叫', danglingResult, 'k', ['.github/workflows/ci.yml', GATE])
    record('紅 (k) 上一格不把紀錄類的檔當讀者', !danglingResult.out.includes('governance/planning/log.md'), danglingResult.out)
    const cleaned = lossy('k-cleaned', { [GATE]: null, '.github/workflows/ci.yml': 'run: node scripts/new.mjs\n' })
    expectGreen('讀者一起改掉', full('k-cleaned', { report: cleaned.report }, { repo: cleaned.repo }), ['✅ (k)', '刪掉或搬走 1 個檔'])
    // 段名:起點有「關閉鈕」這一段、有人指它;改名後指標沒跟著改 = 這一輪弄斷的
    const POINTER = '關閉鈕照 `alert.spec.md`「關閉鈕」。\n'
    const sectioned = (name, after, start = {}) => {
      const repo = makeRepo(name, [{ files: { ...KNOWLEDGE, [SPEC]: '# 提示條\n\n## 關閉鈕\n\n放右上。\n', 'AGENTS.md': POINTER, 'governance/planning/log.md': POINTER, ...start }, message: 'chore: 起點\n' }, ...BASE_COMMITS.slice(1)])
      for (const [path, text] of Object.entries(after)) write(join(repo.root, path), text)
      git(repo.root, ['add', '-A'])
      git(repo.root, ['commit', '-q', '-m', 'docs: 改段名'])
      return { repo, report: mutateAll(mutateAll(REPORT, short(C_SHA), short(repo.shas[2])), short(D_SHA), short(repo.shas[3])) }
    }
    const RENAMED = '# 提示條\n\n## 右上角的叉\n\n放右上。\n'
    const cut = sectioned('k-section', { [SPEC]: RENAMED })
    const cutResult = full('k-section', { report: cut.report }, { repo: cut.repo })
    expectRed('段名改掉、指標還指舊的', cutResult, 'k', ['AGENTS.md:1', 'alert.spec.md「關閉鈕」'])
    record('紅 (k) 上一格不把紀錄類的指標當讀者', !cutResult.out.includes('governance/planning/log.md'), cutResult.out)
    const followed = sectioned('k-section-fixed', { [SPEC]: RENAMED, 'AGENTS.md': POINTER.replace('「關閉鈕」', '「右上角的叉」') })
    expectGreen('段名改掉、指標一起改', full('k-section-fixed', { report: followed.report }, { repo: followed.repo }), ['✅ (k)', '段名指標 1 個'])
    expectGreen('留著的指標寫了理由', full('k-section-explained', { report: row(cut.report, '- 讀者 `AGENTS.md` → `關閉鈕`:那一句在講改名前的舊事') }, { repo: cut.repo }), ['✅ (k)'])
    const older = sectioned('k-section-old', { [SPEC]: '# 提示條\n\n## 關閉鈕\n\n放右上角。\n' }, { 'AGENTS.md': POINTER.replace('「關閉鈕」', '「早就沒有的段」') })
    expectGreen('起點就已經斷的指標不算這一輪弄斷的(由 --inventory 列)', full('k-section-old', { report: older.report }, { repo: older.repo }), ['✅ (k)', '段名指標 1 個'])
    expectGreen('留著的讀者寫了理由', full('k-explained', { report: row(dangling.report, '- 讀者 `.github/workflows/ci.yml` → `old-gate.mjs`:那一步只在註解裡說明沿革') }, { repo: dangling.repo }), ['✅ (k)'])
  }
  expectRed('處置總表一列都沒有', full('l-empty', {
    report: mutate(REPORT, /\| 合併 \| 1 [^\n]*\n\| 退場 \| 0 \| \|\n/.exec(REPORT)[0], ''),
  }), 'l', ['處置總表'])
  expectRed('合併的那一列少了「近似情境」', full('l-cases', {
    report: mutate(REPORT, '、近似情境推得出同一答案', ''),
  }), 'l', ['合併', '沒寫 近似情境'])
  // 近似情境要由沒讀過舊版的人作答:沒寫、只問一題、有答錯都不算做完
  for (const [name, label, text, mention] of [
    ['l-blind-none', '沒寫盲讀(剛讀過舊版的人自己作答)', '', '沒寫「盲讀 答對/題數」'],
    ['l-blind-one', '只問一題', '(盲讀 1/1)', '只問了 1 題'],
    ['l-blind-wrong', '兩題只對一題', '(盲讀 1/2)', '2 題只對 1 題'],
  ]) expectRed(`近似情境${label}`, full(name, { report: mutate(REPORT, '(盲讀 2/2)', text) }), 'l', [mention])
  expectRed('常讀的大塊漏了一塊', full('m-missing', {
    report: mutate(REPORT, /\| packages[^\n]*alert\.spec\.md[^\n]*\n/.exec(REPORT)[0], ''),
  }), 'm', [SPEC])
  expectRed('常讀的大塊有列檔名、沒寫處置', full('m-no-disposition', {
    report: mutate(REPORT, '| 保留:沒有重複 |', '| 看過了 |'),
  }), 'm', [SPEC])
  expectRed('機器時間與 token 是空段', full('l-cost', {
    report: mutate(REPORT, /- 一輪 PR CI[^\n]*\n/.exec(REPORT)[0], ''),
  }), 'l', ['機器時間與 token'])
  {
    // (i) 同樣寫法(prune(knowledge-prune …))放在規則生效之後、沒有 trailer → 紅;用 type=fix + scope 的寫法也要抓到
    const noItems = makeRepo('i-no-items', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: 'prune(knowledge-prune D9-01): 規則生效後沒有 trailer\n' }])
    const result = run(noItems.root, ['--commits-only', `${noItems.shas[0]}..HEAD`])
    expectRed('規則生效後的 prune commit 缺 Prune-Items', result, 'i', [short(noItems.shas.at(-1)), 'Prune-Items'])
    expectRed('規則生效後的 prune commit 缺 Phase0-After', result, 'i', [short(noItems.shas.at(-1)), 'Phase0-After'])
    const scoped = makeRepo('i-scope', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: 'fix(knowledge-prune 反駁 #2): scope 寫法也算 prune commit\n\nPrune-Items: D9-01\n' }])
    expectRed('fix(knowledge-prune …) 只有 Prune-Items、缺 Phase0-After', run(scoped.root, ['--commits-only', `${scoped.shas[0]}..HEAD`]), 'i', [short(scoped.shas.at(-1)), 'Phase0-After'])
    const badFormat = makeRepo('i-format', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: 'prune(knowledge-prune D9-01): 數字沒量\n\nPrune-Items: D9-01\nPhase0-After: 待量\n' }])
    expectRed('Phase0-After 不是三個數字', run(badFormat.root, ['--commits-only', `${badFormat.shas[0]}..HEAD`]), 'i', ['Phase0-After', '待量'])
    // 第四格(memory 索引條數,session_start Check 8 的基準):那個 commit 的 tree 裡範本寫了佔位字之後才必填。
    // 用真範本(同一個佔位字串從正本讀,換掉就讓下面「三格紅」那格失敗);BASE_COMMITS 的三格 commit 沒有範本 → 照三格驗(上面各綠格)。
    const templateText = readFileSync(TEMPLATE, 'utf8')
    if (!templateText.includes('<memory 索引條數>')) throw new Error('對照組沒改到東西:正本範本沒有「<memory 索引條數>」')
    const TEMPLATE_IN_REPO = 'packages/design-system/ds-canonical/skills/knowledge-prune/references/phase5-report-template.md'
    const withMemoryCell = (name, phase0) => makeRepo(name, [...BASE_COMMITS, {
      files: { [TEMPLATE_IN_REPO]: templateText, 'docs/e.md': 'e\n' },
      message: `prune(knowledge-prune D8-01): memory 基準\n\nPrune-Items: D8-01\nPhase0-After: ${phase0}\n`,
    }])
    const threeCells = withMemoryCell('i-memory-3', '203/58/31983')
    expectRed('範本寫了第四格之後,Phase0-After 只有三格', run(threeCells.root, ['--commits-only', `${threeCells.shas[0]}..HEAD`]), 'i', [short(threeCells.shas.at(-1)), '<memory 索引條數>'])
    const trailing = withMemoryCell('i-memory-trailing', '203/58/31983/19 待量')
    expectRed('第四格後面接了字(Check 8 讀不出)', run(trailing.root, ['--commits-only', `${trailing.shas[0]}..HEAD`]), 'i', [short(trailing.shas.at(-1)), '19 待量'])
    const fourCells = withMemoryCell('i-memory-4', '203/58/31,983/19')
    expectGreen('範本寫了第四格之後,四格都是數字', run(fourCells.root, ['--commits-only', `${fourCells.shas[0]}..HEAD`]), ['✅ (i)'])
    const p2Declared = makeRepo('i-p2', [...BASE_COMMITS, {
      files: { 'docs/e.md': 'e\n' },
      message: PRUNE_MESSAGE('prune(knowledge-prune D9-01 D9-02): 兩個 P2 塞進同一個 commit', 'D9-01, D9-02', 'Prune-Priority: P2E\n'),
    }])
    const badScope = makeRepo('i-scope', [...BASE_COMMITS.slice(0, 3), { files: { 'docs/e.md': 'e\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune D9-01): x', 'D9-01', 'Prune-Scope: partial\n') }])
    expectRed('Prune-Scope 寫了 full 以外的值', run(badScope.root, ['--commits-only', `${badScope.shas[0]}..HEAD`]), 'i', ['Prune-Scope', 'partial'])
    const noScope = makeRepo('i-no-scope', BASE_COMMITS.map((commit) => ({ ...commit, message: commit.message.replace('Prune-Scope: full\n', '') })))
    expectRed('全盤輪收尾沒帶 Prune-Scope: full', full('i-no-scope', { report: mutateAll(mutateAll(REPORT, short(C_SHA), short(noScope.shas[2])), short(D_SHA), short(noScope.shas[3])) }, { repo: noScope }), 'i', ['Prune-Scope: full'])
    expectRed('Prune-Priority: P2E 卻有 2 個 ID', run(p2Declared.root, ['--commits-only', `${p2Declared.shas[0]}..HEAD`]), 'i', ['P2', 'D9-01, D9-02'])
    // 換個分隔符不得繞過「P2 只准 1 個 ID」:只認逗號拆時,這兩種寫法都 exit 0(本 repo 的 prune subject 就常用「 / 」)
    for (const [name, label, items] of [['i-p2-space', '空白分隔', 'D9-01 D9-02'], ['i-p2-slash', '「 / 」分隔', 'D9-01 / D9-02']]) {
      const separated = makeRepo(name, [...BASE_COMMITS, {
        files: { 'docs/e.md': 'e\n' },
        message: PRUNE_MESSAGE('prune(knowledge-prune D9-01 D9-02): 兩個 P2 換個分隔符', items, 'Prune-Priority: P2E\n'),
      }])
      expectRed(`Prune-Priority: P2E 卻有 2 個 ID(${label})`, run(separated.root, ['--commits-only', `${separated.shas[0]}..HEAD`]), 'i', ['P2', 'D9-01, D9-02'])
    }
    const noId = makeRepo('i-no-id', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune 雜項): 沒寫 ID', '見內文') }])
    expectRed('Prune-Items 寫「見內文」,一個 ID 都沒有', run(noId.root, ['--commits-only', `${noId.shas[0]}..HEAD`]), 'i', [short(noId.shas.at(-1)), '見內文', '沒有任何 ID'])
    const abbreviated = makeRepo('i-abbrev', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune D4-03 / 04): 縮寫', 'D4-03 / 04') }])
    expectRed('Prune-Items 有 ID 也有別的字(「D4-03 / 04」的 04)', run(abbreviated.root, ['--commits-only', `${abbreviated.shas[0]}..HEAD`]), 'i', [short(abbreviated.shas.at(-1)), '不是 ID 清單', '「04」'])
    const twoPlain = makeRepo('i-two-plain', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune D1-02 D4-03): 兩個非 P2 項', 'D1-02 D4-03') }])
    expectGreen('非 P2 的「D1-02 D4-03」(空白分隔)是合法的 ID 清單', run(twoPlain.root, ['--commits-only', `${twoPlain.shas[0]}..HEAD`]), [
      '✅ (i)', 'prune commit 4 個(檢查 3、早於本規則 1)',
    ])
    const p2Findings = makeRepo('i-p2-findings', [...BASE_COMMITS, {
      files: { 'docs/e.md': 'e\n' },
      message: PRUNE_MESSAGE('prune(knowledge-prune D9-01 D4-03): 沒宣告優先度,但 findings 標了 P2E', 'D9-01, D4-03'),
    }])
    // 報告的 sha 換成這個 repo 的,讓紅只來自 (i)
    const report = mutateAll(mutateAll(REPORT, short(C_SHA), short(p2Findings.shas[2])), short(D_SHA), short(p2Findings.shas[3]))
    const p2Result = full('i-p2-findings', { report }, { repo: p2Findings })
    expectRed('完整模式:findings 把 D9-01 標成 [P2E],它卻和別的 ID 同一個 commit', p2Result, 'i', ['D9-01', 'P2'])
    record('紅 (i) 上一格只紅在 (i)(其他仍綠)', ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'j', 'k', 'l', 'm'].every((letter) => p2Result.out.includes(`✅ (${letter})`)), p2Result.out)
  }
  {
    // --commits-only 的標記(2026-11-20 WP-21,反駁 A3 的工程決定):區間裡標記與它之前的 commit 不檢查。
    // 壞訊息用 05085697 那一則的真實形狀(Prune-Items 寫的是說明,不是 ID)。
    const BAD = PRUNE_MESSAGE('prune(knowledge-prune 雜項): 標記之前已合回的壞訊息', 'SKILL.md:19 計數對象(程式側)')
    const GOOD = PRUNE_MESSAGE('prune(knowledge-prune D9-01): 標記之後的合格訊息', 'D9-01')
    const marked = makeRepo('m-marker', [...BASE_COMMITS,
      { files: { 'docs/e.md': 'e\n' }, message: BAD },
      { files: { 'docs/f.md': 'f\n' }, message: 'chore(integrate wave-a): 標記 commit\n' },
      { files: { 'docs/g.md': 'g\n' }, message: GOOD },
    ])
    const [mBase] = marked.shas
    const badSha = marked.shas[5]
    const markerSha = marked.shas[6]
    const withMarker = run(marked.root, ['--commits-only', `${mBase}..HEAD`, '--marker', markerSha])
    expectGreen('標記是 HEAD 的祖先:標記之前的壞訊息不檢查,只檢查之後的', withMarker, [
      '✅ (i)', `標記 ${short(markerSha)} 是 HEAD 的祖先`, '區間 7 個 commit 裡,標記與它之前的 6 個不檢查', 'prune commit 1 個(檢查 1、早於本規則 0)',
    ])
    // 對照組:同一個區間拿掉標記(CI 用的預設標記不在這個合成 repo 裡)→ 紅在標記之前那一則
    expectRed('同一個區間不帶標記 → 紅在標記之前的壞訊息', run(marked.root, ['--commits-only', `${mBase}..HEAD`]), 'i', [short(badSha), '不是 ID 清單'])
    const after = makeRepo('m-after', [...BASE_COMMITS,
      { files: { 'docs/f.md': 'f\n' }, message: 'chore(integrate wave-a): 標記 commit\n' },
      { files: { 'docs/e.md': 'e\n' }, message: BAD },
    ])
    expectRed('標記之後的壞訊息照樣紅', run(after.root, ['--commits-only', `${after.shas[0]}..HEAD`, '--marker', after.shas[5]]), 'i', [short(after.shas[6]), '沒有任何 ID'])
    // 標記不在 HEAD 的祖先鏈(squash 合併進 main 之後的形狀):用 commit-tree 造一個旁支 commit 當標記,不動工作樹
    const side = git(marked.root, ['commit-tree', `${mBase}^{tree}`, '-p', mBase, '-m', '旁支:不在 HEAD 祖先鏈上的標記'])
    const sideRed = run(marked.root, ['--commits-only', `${mBase}..HEAD`, '--marker', side])
    expectRed('標記不在 HEAD 的祖先鏈 → 照原區間檢查(壞訊息照樣紅,不是 exit 2)', sideRed, 'i', [short(badSha)])
    record('紅 (i) 上一格印出「標記不在祖先鏈」', sideRed.out.includes(`標記 ${short(side)} 不在 HEAD 的祖先鏈`), sideRed.out)
    const baseSide = git(base.root, ['commit-tree', `${BASE_SHA}^{tree}`, '-p', BASE_SHA, '-m', '旁支標記'])
    expectGreen('標記不在祖先鏈、區間裡沒有壞訊息 → 綠,不報錯', run(base.root, ['--commits-only', `${BASE_SHA}..HEAD`, '--marker', baseSide]), [
      '✅ (i)', `標記 ${short(baseSide)} 不在 HEAD 的祖先鏈`, 'prune commit 3 個(檢查 2、早於本規則 1)',
    ])
    expectInstrument('--marker 不配 --commits-only', run(base.root, ['--report', files('t-marker').report, '--marker', BASE_SHA]), '--marker 只配 --commits-only')
    expectInstrument('--commits-only 給三點區間', run(base.root, ['--commits-only', `${BASE_SHA}...HEAD`]), '要給 auto 或區間')
  }
  {
    // --commits-only auto:base 用 story-layer-drift 的 resolveBase(PR = origin/<GITHUB_BASE_REF> 的 merge-base、CI push = HEAD^、本機 origin/main → main)
    const autoRepo = makeRepo('m-auto', [...BASE_COMMITS, { files: { 'docs/g.md': 'g\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune D9-01): 合格訊息', 'D9-01') }])
    git(autoRepo.root, ['branch', '-m', 'kp-fixture'])
    git(autoRepo.root, ['update-ref', 'refs/remotes/origin/main', autoRepo.shas[0]])
    expectGreen('auto(PR:CI=true、GITHUB_BASE_REF=main)→ 區間 = origin/main 的 merge-base..HEAD', run(autoRepo.root, ['--commits-only', 'auto'], envWith({ CI: 'true', GITHUB_BASE_REF: 'main' })), [
      '✅ (i)', `auto:origin/main 與 HEAD 的 merge-base ${short(autoRepo.shas[0])}..HEAD`, '區間 5 個 commit;prune commit 4 個(檢查 3、早於本規則 1)',
    ])
    expectGreen('auto(本機:沒有 CI)→ 同樣取 origin/main', run(autoRepo.root, ['--commits-only', 'auto'], envWith({ CI: '', GITHUB_BASE_REF: '' })), [
      '✅ (i)', 'auto:origin/main', 'prune commit 4 個(檢查 3、早於本規則 1)',
    ])
    const autoBad = makeRepo('m-auto-bad', [...BASE_COMMITS, { files: { 'docs/e.md': 'e\n' }, message: PRUNE_MESSAGE('prune(knowledge-prune 雜項): 不合格', '見內文') }])
    git(autoBad.root, ['branch', '-m', 'kp-fixture'])
    git(autoBad.root, ['update-ref', 'refs/remotes/origin/main', autoBad.shas[0]])
    expectRed('auto(PR)區間裡有不合格的 prune commit → 紅', run(autoBad.root, ['--commits-only', 'auto'], envWith({ CI: 'true', GITHUB_BASE_REF: 'main' })), 'i', [short(autoBad.shas.at(-1)), '見內文'])
    expectRed('auto(CI push:沒有 GITHUB_BASE_REF)→ 區間 = HEAD^..HEAD,只看最新那一筆', run(autoBad.root, ['--commits-only', 'auto'], envWith({ CI: 'true', GITHUB_BASE_REF: '' })), 'i', [short(autoBad.shas.at(-1))])
    git(autoBad.root, ['update-ref', '-d', 'refs/remotes/origin/main'])
    expectInstrument('auto(PR)找不到 origin/main 也沒有 main → exit 2,不是綠', run(autoBad.root, ['--commits-only', 'auto'], envWith({ CI: 'true', GITHUB_BASE_REF: 'main' })), '--commits-only auto 找不到 base')
  }
  {
    // --inventory:同一個 commit 誰來跑都是同一份;每一類各放一個該列的、一個不該列的
    const RULES = 'packages/design-system/ds-canonical/rules'
    const LONG = '同一條規則在兩份檔裡完整重述一次,讀的人不知道該信哪一份才對'
    const listed = makeRepo('inventory', [{
      files: {
        'AGENTS.md': '甲'.repeat(100), 'CLAUDE.md': '乙'.repeat(10),
        [`${RULES}/always.md`]: '丙'.repeat(30),
        [`${RULES}/only-tsx.md`]: `---\npaths:\n  - "**/*.tsx"\n---\n${LONG}。\n`,
        [`${RULES}/only-css.md`]: '---\npaths:\n  - "**/*.css"\n---\n只有樣式檔才讀。\n',
        [SPEC]: `# 提示條\n\n${LONG}。照 only-tsx.md「沒有這一段」與 only-css.md「只有樣式檔才讀」。\n`,
        'packages/design-system/src/components/Alert/alert.tsx': 'export {}\n',
        'packages/design-system/ds-canonical/references/nobody.md': '沒有人提到這一份。\n',
        'packages/design-system/ds-canonical/references/README.md': '索引:nobody.md\n',
        'packages/design-system/ds-canonical/references/somebody.md': '有人提到。\n',
        'scripts/reader.mjs': '// 照 somebody.md 與 only-css.md\n',
        '.claude/rules/copy.md': `${LONG}。照 only-tsx.md「產生的檢視不算」。\n`,
      }, message: 'chore: 起點\n',
    }])
    const inventory = run(listed.root, ['--inventory', 'HEAD'])
    const chars = (path) => [...readFileSync(join(listed.root, path), 'utf8')].length
    expectGreen('--inventory 列出量與候選,有候選也是 exit 0', inventory, [
      '固定載入(DS 端):140 字元', '固定載入(產品端):量不到',
      `改一個元件要讀(中位數):${140 + chars(`${RULES}/only-tsx.md`) + chars(SPEC)} 字元`,
      `- AGENTS.md 100 × 1`, '同一句寫在兩處以上:1', `${RULES}/only-tsx.md:5、${SPEC}:3`,
      `段名指標斷掉:1\n- ${SPEC}:3 → only-tsx.md「沒有這一段」`, '沒有別的檔提到:1\n- packages/design-system/ds-canonical/references/nobody.md',
    ])
    record('綠 --inventory 不列有人提到的檔、不把產生的檢視當讀者或重複', !/沒有別的檔提到:[\s\S]*(?:somebody|only-css)\.md/.test(inventory.out) && !inventory.out.includes('.claude/'), inventory.out)
    record('綠 --inventory 同一個 commit 跑兩次一字不差', run(listed.root, ['--inventory', listed.shas[0]]).out === inventory.out, inventory.out)
    const trimmed = run(listed.root, ['--inventory', 'HEAD', '--limit', '1'])
    record('綠 --limit 截短時印出總數與怎麼全印', trimmed.status === 0 && trimmed.out.includes('(印前 1;全部加 --limit 0)'), trimmed.out)
    const bare = makeRepo('inventory-bare', [{ files: { 'README.md': '沒有知識檔\n' }, message: 'chore: 起點\n' }])
    expectInstrument('--inventory 一份知識檔都讀不到 → 不是「沒有候選」', run(bare.root, ['--inventory', 'HEAD']), '沒有任何知識檔')
    expectInstrument('--inventory 的 commit 不存在', run(bare.root, ['--inventory', 'no-such-ref']), '解不到 commit')
    expectInstrument('--limit 不配 --inventory', run(bare.root, ['--commits-only', 'HEAD..HEAD', '--limit', '1']), '--limit 只配 --inventory')
  }

  // ─────────── exit 2:量具讀不到東西 ───────────
  expectInstrument('範本檔不存在', full('t-missing', {}, { extra: ['--template', join(WORK, 'templates', 'no-such-template.md')] }), '讀不到範本檔')
  {
    const noId = write(join(WORK, 'templates', 'no-id.md'),
      mutate(readFileSync(TEMPLATE, 'utf8'), '### 被擋的指令(原指令 + 訊息 + 影響) <!-- id: blocked -->', '### 被擋的指令(原指令 + 訊息 + 影響)'))
    expectInstrument('範本標題缺代號', full('t-no-id', {}, { extra: ['--template', noId] }), '範本標題沒有代號')
  }
  expectInstrument('完整模式缺 --base', run(base.root, ['--report', files('t-args').report]), '缺參數')
  expectInstrument('--commits-only 區間是空的(HEAD..HEAD)', run(base.root, ['--commits-only', 'HEAD..HEAD']), '是空的')
  expectInstrument('--commits-only 區間不存在', run(base.root, ['--commits-only', 'no-such-ref..HEAD']), 'git log')
  {
    // (n) 修元件的 commit 要寫同類元件:提交當下(--commit-msg 看暫存區)與區間各一面
    const SRC = 'packages/design-system/src/', CHIP = `${SRC}components/Chip/chip.tsx`, TABS = `${SRC}components/Tabs/tabs.tsx`, LOCK = `${SRC}lib/scroll-lock.ts`
    const BASE_CSS = `${SRC}styles/base.css`, STORY = `${SRC}components/Chip/chip.stories.tsx`, CHIP_SPEC = `${SRC}components/Chip/chip.spec.md`
    const HOOK = `${SRC}hooks/use-fit.ts`, TOKEN = `${SRC}tokens/ui-size.css`, UTILS = `${SRC}lib/utils.ts`, INLINE = `${SRC}components/InlineEdit/inline-edit.tsx`, PAIR = `${SRC}lib/pair.ts`, ONE = `${SRC}lib/one.ts`
    const was = { [RULE_FILE]: '// SIBLING_SHAPE\n', [CHIP]: "// 籤\nconst chip = 'on:bg'\n", [TABS]: "const tabs = 1\n  className: 'on:bg off:fg'\n", [LOCK]: 'export const lock = 1\n', [BASE_CSS]: '.ring { outline: 1px }\n', [STORY]: 'const a = 1\n', [CHIP_SPEC]: '# 籤\n',
      [HOOK]: 'export const useFit = 1\n', [TOKEN]: ':root { --a: 1px }\n', [UTILS]: 'export function clampClass(n) {\n  return n\n}\n', [INLINE]: "const view = 'whitespace-pre-wrap'\n", [`${SRC}components/Badge/badge.tsx`]: '// whitespace-pre-wrap 只在註解裡,不算寫了\nconst badge = 1\n', [PAIR]: "export const pair = 'clamp-1 clamp-2'\n", [ONE]: "export const one = 'clamp-1'\n",
      [`${SRC}components/Textarea/textarea.tsx`]: "const a = 'whitespace-pre-wrap break-words'\n", [`${SRC}components/LinkInput/link-input.tsx`]: "const b = 'whitespace-pre-wrap break-words'\n",
      [`${SRC}components/Avatar/avatar.tsx`]: `${"const a = 'grid gap-1'\n".repeat(21)}`, [`${SRC}components/Badge/badge-row.tsx`]: `${"const b = 'grid gap-1'\n".repeat(20)}const c = 'gap-1'\n`,
      [`${SRC}components/Menu/menu.tsx`]: "function clampClass(n) {\n  return n > 1 ? 'clamp-1' : 'clamp-2'\n}\n" }
    const fixed = { [CHIP]: "// 籤\nconst chip = 'on:bg off:fg'\n" }, FIX = 'fix(chip): 選中又停用看得出來'
    const ROW = `- Tabs — 選中又停用 — 沒有同樣的錯 — ${TABS}:2「className: 'on:bg off:fg'」`, OWN = `- Chip — 選中又停用 — 有同樣的錯 — ${CHIP}:2「const chip」`
    const withRows = (...rows) => `${FIX}\n\n說明。\n\n同類元件:\n${rows.join('\n')}\n\nCo-Authored-By: a <a@example.invalid>\n`
    const repo = makeRepo('n-sibling', [{ files: was, message: 'chore: 起點\n' }])
    const inGit = (name) => join(repo.root, '.git', name)
    const commitMsg = (name, files, message, wanted, mentions = []) => {
      for (const [path, text] of Object.entries({ ...was, ...files })) text === null ? rmSync(join(repo.root, path)) : write(join(repo.root, path), text)
      git(repo.root, ['add', '-A'])
      const result = run(repo.root, ['--commit-msg', write(join(WORK, 'n-message.txt'), message)])
      record(`${wanted ? '紅' : '綠'} (n) ${name}`, result.status === wanted && mentions.every((mention) => result.out.includes(mention)), result.out)
    }
    commitMsg('修元件沒寫那一段 → 擋,並印出該補的樣子', fixed, `${FIX}\n`, 1, ['沒有「同類元件:」那一段', '- <元件> — <這次修的是哪一種情況', '- 沒有同類 — <怎麼找的'])
    commitMsg('改共用程式也算', { [LOCK]: 'export const lock = 2\n' }, 'fix(dialog): 捲得動\n', 1, ['沒有「同類元件:」那一段'])
    commitMsg('改共用樣式也算', { [BASE_CSS]: '.ring { outline: 2px }\n' }, 'fix(base-css): 焦點框看得清楚\n', 1, ['沒有「同類元件:」那一段'])
    commitMsg('共用樣式只改註解', { [BASE_CSS]: '/* 焦點框 */\n.ring { outline: 1px }\n' }, 'fix(base-css): 說明\n', 0)
    commitMsg('主旨寫「修正:」也算', fixed, '修正:選中又停用看得出來\n', 1, ['沒有「同類元件:」那一段'])
    commitMsg('只列自己改的檔', fixed, withRows(OWN), 1, ['都是這次自己改的檔'])
    commitMsg('引的原文不在那一行(寫「有停用樣式」其實沒有)', fixed, withRows(ROW.replace('off:fg', 'off:bg')), 1, ['tabs.tsx:2 那一行不是'])
    commitMsg('行號超出檔尾', fixed, withRows(ROW.replace(':2「', ':99「')), 1, ['tabs.tsx:99 那一行不是']) // @cite-fixture
    commitMsg('沒寫 檔:行', fixed, withRows('- Tabs — 選中又停用 — 沒有同樣的錯 — 看過了'), 1, ['沒有寫 檔:行'])
    // BL-1481:引文是空的、行號跨行,都不得過
    commitMsg('引文是空的', fixed, withRows(ROW.replace(/「.*」/, '「」')), 1, ['沒有寫 檔:行'])
    commitMsg('引文只有空白', fixed, withRows(ROW.replace(/「.*」/, '「 」')), 1, ['沒有寫 檔:行'])
    commitMsg('行號跨行', fixed, withRows(ROW.replace(':2「', ':2\n81「')), 1, ['沒有寫 檔:行'])
    // 只動檢查的提交也驗(BL-1481 遇到的就是這一種);寫對的、沒寫的照過
    commitMsg('沒改元件,引文是空的、行號跨行', {}, withRows(`- 檢查 — ${TABS}:2\n81「」`), 1, ['沒有寫 檔:行'])
    commitMsg('沒改元件,引的原文不在那一行', {}, withRows(ROW.replace(':2「', ':1「')), 1, ['tabs.tsx:1 那一行不是'])
    commitMsg('沒改元件,那一段是空的', {}, `${FIX}\n\n同類元件:\n`, 1, ['下面是空的'])
    commitMsg('沒改元件,引得出原文', {}, withRows(OWN), 0)
    commitMsg('一列對、一列錯', fixed, withRows(ROW, ROW.replace(':2「', ':1「')), 1, ['tabs.tsx:1 那一行不是'])
    commitMsg('列了別的元件、引得出原文', fixed, withRows(ROW), 0)
    commitMsg('只寫檔名、段尾直接接提交尾行', fixed, withRows(ROW.replace(TABS, 'tabs.tsx')).replace('\n\nCo-', '\nCo-'), 0)
    commitMsg('一次修好幾個元件,自己的列與別的列都有', { ...fixed, [LOCK]: 'export const lock = 2\n' }, withRows(OWN, ROW), 0)
    commitMsg('沒有同類,寫了怎麼找', fixed, withRows('- 沒有同類 — 搜 on:bg,只有 Chip 用'), 0)
    commitMsg('標題下面空一行再列', fixed, withRows('', ROW), 0)
    commitMsg('改 hook 也算', { [HOOK]: 'export const useFit = 2\n' }, 'fix(fit): 量得到\n', 1, ['沒有「同類元件:」那一段'])
    commitMsg('改 token 樣式也算', { [TOKEN]: ':root { --a: 2px }\n' }, 'fix(token): 大一號\n', 1, ['沒有「同類元件:」那一段'])
    // 最可疑的由檢查點名。was 裡:Textarea 與 LinkInput 寫 whitespace-pre-wrap 的那行都有 break-words、InlineEdit 沒有;Menu 自己也有一份 clampClass
    const WRAP = { [CHIP]: "// 籤\nconst chip = 'on:bg break-words'\n" }, asInline = (state) => `- InlineEdit — 長網址 — ${state} — inline-edit.tsx:1「whitespace-pre-wrap」` // @cite-fixture
    commitMsg('沒寫那一段,連點名的一起印', WRAP, `${FIX}\n`, 1, ['沒有「同類元件:」那一段', 'components/InlineEdit/inline-edit.tsx:1 寫了 whitespace-pre-wrap 卻沒有這次加的 break-words(全庫 3 行有 2 行兩個一起寫)'])
    commitMsg('只列了好的,漏了點名的', WRAP, withRows(ROW), 1, ['這 1 個檔很可能有同樣的錯', 'inline-edit.tsx:1 寫了 whitespace-pre-wrap'])
    commitMsg('寫「沒有同類」也要列點名的', WRAP, withRows('- 沒有同類 — 搜 break-words 都有'), 1, ['inline-edit.tsx:1 寫了 whitespace-pre-wrap'])
    commitMsg('點名的列了', WRAP, withRows(asInline('沒有同樣的錯')), 0)
    commitMsg('點名的這次一起修了', { ...WRAP, [INLINE]: "const view = 'whitespace-pre-wrap break-words'\n" }, withRows(ROW), 0)
    for (const same of ['wrap-anywhere', '[overflow-wrap:anywhere]', 'wrap-break-word']) commitMsg(`換一個效果一樣的寫法照樣點到(${same})`, { [CHIP]: `// 籤\nconst chip = 'on:bg ${same}'\n` }, withRows(ROW), 1, ['inline-edit.tsx:1 寫了 whitespace-pre-wrap 卻沒有設這次加的 overflow-wrap(全庫 3 行有 2 行兩個一起設)'])
    commitMsg('滑過才有的不算同一個', { [CHIP]: "// 籤\nconst chip = 'on:bg hover:wrap-anywhere'\n" }, withRows(ROW), 0, ['沒有點名到可疑的檔'])
    commitMsg('到處都在設的屬性不拿來比', { [CHIP]: "// 籤\nconst chip = 'on:bg inline-flex'\n" }, withRows(ROW), 0, ['沒有點名到可疑的檔'])
    commitMsg('改到的函式別的檔也有一份', { [UTILS]: was[UTILS].replace('return n', 'return n + 1') }, withRows(ROW), 1, ['components/Menu/menu.tsx:1 自己也有一份 clampClass'])
    commitMsg('同一組名字,別的檔少了這次加的', { [PAIR]: "export const pair = 'clamp-1 clamp-2 z-[3]'\n" }, withRows(ROW), 1, ['components/Menu/menu.tsx:2 寫了 clamp-1 卻沒有這次加的 z-[3]'])
    commitMsg('只有一個名字一樣不點名,並說清楚沒點名不代表沒有', { [ONE]: "export const one = 'clamp-1 z-[3]'\n" }, withRows(ROW), 0, ['沒有點名到可疑的檔,不代表沒有'])
    commitMsg('修好的寫法只在註解裡,不點名', { [CHIP]: "// break-words\nconst chip = 'on:bg off:fg'\n" }, withRows(ROW), 0, ['沒有點名到可疑的檔'])
    commitMsg('只多一句 JSX 註解', { [TABS]: was[TABS].replace("const tabs = 1\n", "const tabs = 1\n{/* 說明 */}\n") }, `${FIX}\n`, 0)
    commitMsg('只改註解', { [CHIP]: was[CHIP].replace('籤', '可以點的籤') }, `${FIX}\n`, 0)
    commitMsg('只改範例與規格', { [STORY]: 'const a = 2\n', [CHIP_SPEC]: '# 籤 2\n' }, `${FIX}\n`, 0)
    commitMsg('主旨不是 fix', fixed, 'refactor(chip): 搬樣式\n', 0)
    commitMsg('暫存區沒東西(--amend 只改字)', {}, `${FIX}\n`, 0)
    for (const state of ['MERGE_HEAD', 'REVERT_HEAD', 'CHERRY_PICK_HEAD', 'rebase-merge/head-name']) {
      write(inGit(state), `${repo.shas[0]}\n`)
      commitMsg(`${state.split('/')[0]} 在 → 不看`, fixed, `${FIX}\n`, 0)
      rmSync(inGit(state.split('/')[0]), { recursive: true })
    }
    commitMsg('純搬檔,內容沒變', { [CHIP]: null, [`${SRC}components/Chip/chip-view.tsx`]: was[CHIP] }, `${FIX}\n`, 0)
    // 區間(CI):漏寫 → 紅;後面的 commit 補寫 → 綠;規則進來之前的、合併與還原不看
    for (const [name, rule, red] of [['規則進來之後', '// SIBLING_SHAPE SIBLING_QUOTES_ALWAYS\n', true], ['規則進來之前', '// SIBLING_SHAPE\n', false]]) {
      const gatesOnly = makeRepo(`n-gates-${red}`, [{ files: { ...was, [RULE_FILE]: rule }, message: 'chore: 起點\n' }, { files: { 'scripts/x.mjs': '1\n' }, message: withRows(ROW.replace(/「.*」/, '「」')) }])
      const result = run(gatesOnly.root, ['--commits-only', `${gatesOnly.shas[0]}..HEAD`])
      if (red) expectRed(`區間裡沒改元件、引文是空的(${name})`, result, 'n', ['沒有寫 檔:行'])
      else expectGreen(`區間裡沒改元件、引文是空的(${name})`, result, ['✅ (n)'])
    }
    const missed = makeRepo('n-missed', [{ files: was, message: 'chore: 起點\n' }, { files: fixed, message: `${FIX}\n` }])
    const range = [`${missed.shas[0]}..HEAD`]
    expectRed('區間裡修元件沒寫同類', run(missed.root, ['--commits-only', ...range]), 'n', [short(missed.shas[1]), '沒有「同類元件:」那一段'])
    git(missed.root, ['commit', '-q', '--allow-empty', '-F', '-'], withRows(ROW).replace(FIX, 'docs: 補同類').replace('同類元件:', `同類元件(補 ${missed.shas[1].slice(0, 9)}):`))
    expectGreen('後面的 commit 補寫了那一段', run(missed.root, ['--commits-only', ...range]), ['✅ (n)'])
    // 一輪看很多顆:中間那個檔往下移一行,後一顆要點到新行號,不能沿用前一顆讀到的舊內容
    const shifted = makeRepo('n-shifted', [{ files: was, message: 'chore: 起點\n' }, { files: WRAP, message: `${FIX}\n` },
      { files: { [INLINE]: `// 檢視\n${was[INLINE]}` }, message: 'chore: 往下移一行\n' }, { files: { [LOCK]: "export const lock = 'break-words'\n" }, message: `${FIX}\n` }])
    const shiftedRun = run(shifted.root, ['--commits-only', `${shifted.shas[0]}..HEAD`])
    expectRed('同一個檔改過以前那一顆,點到舊行號', shiftedRun, 'n', [short(shifted.shas[1]), 'inline-edit.tsx:1 寫了 whitespace-pre-wrap'])
    expectRed('同一個檔改過以後那一顆,點到新行號', shiftedRun, 'n', [short(shifted.shas[3]), 'inline-edit.tsx:2 寫了 whitespace-pre-wrap'])
    // 原說明有那一段、但行號對不上(搬到新的底就會這樣):後面補的要看;補的也錯、補的是別顆、只補一半 → 照樣紅(BL-1271)
    const moved = makeRepo('n-moved', [{ files: was, message: 'chore: 起點\n' }, { files: fixed, message: withRows(ROW.replace(':2「', ':1「')) }])
    const movedRange = ['--commits-only', `${moved.shas[0]}..HEAD`]
    const fill = (rows, target = moved.shas[1]) => git(moved.root, ['commit', '-q', '--allow-empty', '-F', '-'], withRows(...rows).replace(FIX, 'docs: 補同類').replace('同類元件:', `同類元件(補 ${target.slice(0, 9)}):`))
    expectRed('原說明的行號對不上、沒有人補', run(moved.root, movedRange), 'n', ['tabs.tsx:1 那一行不是'])
    fill([ROW], 'f'.repeat(40))
    expectRed('補的是別顆', run(moved.root, movedRange), 'n', ['tabs.tsx:1 那一行不是'])
    fill([ROW.replace(':2「', ':99「')]) // @cite-fixture
    expectRed('補的那一段行號也錯', run(moved.root, movedRange), 'n', ['後面補的那一段(', 'tabs.tsx:99 那一行不是'])
    fill([OWN])
    expectRed('補的那一段只列自己改的檔', run(moved.root, movedRange), 'n', ['後面補的那一段(', '都是這次自己改的檔'])
    fill([ROW])
    expectGreen('原說明行號錯、後面補對了(前面補錯的那幾段不算數)', run(moved.root, movedRange), ['✅ (n)'])
    git(missed.root, ['revert', '--no-edit', missed.shas[1]])
    git(missed.root, ['checkout', '-q', '-b', 'side', missed.shas[0]])
    git(missed.root, ['merge', '-q', '--no-ff', '-m', 'fix: 合併', '-'])
    expectGreen('還原與合併不看', run(missed.root, ['--commits-only', ...range]), ['✅ (n)'])
    const early = makeRepo('n-early', [{ files: { ...was, [RULE_FILE]: '// 舊的\n' }, message: 'chore: 起點\n' }, { files: fixed, message: `${FIX}\n` }])
    expectGreen('規則進來之前的 commit 不看', run(early.root, ['--commits-only', `${early.shas[0]}..HEAD`]), ['✅ (n)'])
  }
} finally {
  rmSync(WORK, { recursive: true, force: true })
}

console.log(`\n${cases - failures}/${cases} 格符合`)
process.exit(failures ? 1 : 0)
