#!/usr/bin/env node
// Isolated meta-test for dangling LIVE infra references.  Never edits live docs.
//
// @gate-contract
//   保證: check-dangling-infra-ref 在該紅的時候會紅、該綠的時候會綠,掃描本身壞掉時報儀器失效,而且呼叫端 repo 本身目前沒有懸空的 infra 引用
//   紅: 隔離夾具裡注入不存在的 hook 名、裸 .mjs 檔名指到 scripts / hooks / 根目錄以外(檔名開頭像不像 infra 都一樣)、完整路徑指到不存在的檔、
//       workflow 呼叫不存在的 .mjs(檔名開頭是不是 check / build 都一樣)、步驟 working-directory 底下退錯層數 / 沒有工作目錄卻 `../` 跑出根 /
//       裸路徑相對工作目錄不在 → 閘必須 exit 非 0;
//       fork manifest 登記了但檔案不在、或檔案在 fork/ 卻沒登記的出貨 hook 名 → 閘必須 exit 非 0;
//       已併進別支的舊 hook 名沒在同一行寫明(只在程式註解或上面的標題提到)、治理資料夾以外的 .md 寫死名 → 閘必須 exit 非 0;
//       .json 的相對 `$schema` 從檔案所在的資料夾指不到檔 → 閘必須 exit 非 0;
//       hook 印的提示、註解、相對匯入、經變數資料夾的路徑指到不存在的檔 → 閘必須 exit 非 0;
//       hook 樹出現名單沒列的檔名開頭、fork manifest 檔在卻讀不出來、宣告要掃的目錄有檔卻 0 份收進來、整個根目錄 0 份文件、job 層 defaults.run.working-directory → 閘必須以 INSTRUMENT-FAIL 紅;任何一面沒照預期,本測試就紅並指名是哪一面
//   綠: 呼叫端 repo 與只有一份乾淨文件的夾具必須 exit 0;「fork manifest 登記了、檔案在 fork/ 的出貨 hook 名」「完整路徑、檔案在」「workflow 帶簽出前綴、檔案在」「working-directory 底下退對層數、檔案在」必須 exit 0
//       (證明閘沒有變成一律紅,也沒有把前綴寫法當成不存在);全程只寫隔離暫存目錄、repo 零寫入,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'

const REPO = process.cwd()
const GATE_ARGS = ['scripts/gates/static/check-dangling-infra-ref.mjs', '--check']
const CHECKER = resolve(REPO, 'scripts/gates/static/check-dangling-infra-ref.mjs')
const run = (root) => {
  const r = spawnSync(process.execPath, ['--', CHECKER, '--check', '--root', root], {
    cwd: REPO,
    encoding: 'utf8',
    stdio: 'pipe',
  })
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

// CI 只跑這一支:真實原始碼的判定由下面這一次負責,閘的原文輸出照印
runGateBaseline(GATE_ARGS.slice())
console.log('✓ caller repo baseline PASS')

let ok = true
const expectFace = (label, root, expect) => {
  const { code, out } = run(root)
  const instrument = /INSTRUMENT-FAIL/.test(out)
  const observed = code === 0 ? 'green' : instrument ? 'instrument-fail' : 'red'
  if (observed !== expect) { console.error(`✗ ${label}:期望 ${expect},實得 ${observed}(exit ${code})\n${out.trim().split('\n').slice(-6).join('\n')}`); ok = false }
  else console.log(`✓ ${label} → ${observed}`)
}

const fixture = mkdtempSync(join(tmpdir(), 'dangling-infra-meta-'))
try {
  const refs = join(fixture, 'packages/design-system/ds-canonical/references')
  mkdirSync(refs, { recursive: true })
  const target = join(refs, 'naming-conventions.md')
  writeFileSync(target, '# Fixture\n')
  if (run(fixture).code !== 0) {
    console.error('✗ isolated fixture baseline 應 PASS 卻 FAIL')
    ok = false
  }

  writeFileSync(target, '# Fixture\n- LIVE ref: check_meta_test_dangling_ref_probe.sh\n')
  const { code } = run(fixture)
  if (code === 0) {
    console.error('✗ 注入 dangling LIVE ref 後 gate 未 FAIL(detection 失效)')
    ok = false
  } else {
    console.log(`✓ isolated fixture dangling LIVE ref 被抓(exit ${code})`)
  }

  // 2026-10-14(SM5):帶目錄的 .mjs 指標也要真的驗存在 —— 先前拿整條路徑判「是不是 infra 腳本」,帶目錄的一律被略過,
  // 所以把裸檔名改寫成完整路徑會「轉綠」卻沒有被檢查過。三面:
  //   (a) 裸檔名、檔案在 scripts / hooks / 根目錄以外(historical-bugs.md「M37 第十二種形狀」表內「寫入的檔案在受管目錄」那一列的原形)→ 紅
  //   (b) 同一個檔寫完整路徑、檔案真的在 → 綠
  //   (c) 完整路徑、檔案不在 → 紅(這一面在修前會被略過而綠)
  const testDir = join(fixture, 'packages/governance/test')
  mkdirSync(testDir, { recursive: true })
  writeFileSync(join(testDir, 'plugin-meta-probe.test.mjs'), '// fixture\n')
  const faces = [
    ['(a) 裸檔名指到 scripts / hooks / 根目錄以外的檔', '# Fixture\n- 經入口測:`plugin-meta-probe.test.mjs`\n', 'red'],
    ['(b) 同一個檔寫完整路徑(檔案在)', '# Fixture\n- 經入口測:`packages/governance/test/plugin-meta-probe.test.mjs`\n', 'green'],
    ['(c) 完整路徑、檔案不在', '# Fixture\n- 經入口測:`packages/governance/test/plugin-meta-probe-gone.test.mjs`\n', 'red'],
    // 2026-11-04(總帳 SM5):散文的 .mjs 不再看檔名開頭決定驗不驗 —— (g) 的檔名開頭(consumer-)不在舊清單,修前被略過而綠
    ['(g) 裸檔名、檔名開頭不像 infra(consumerctl.mjs 那一型)、檔案不在 scripts / hooks / 根目錄', '# Fixture\n- 截掉 `consumer-meta-probe.mjs` 兩個 caller\n', 'red'],
    ['(h) 第三方套件建置產物 dist/index.mjs(不是 repo 檔)', '# Fixture\n- 本 repo 2.1.16 `dist/index.mjs` 逐字對驗\n', 'green'],
    ['(i) 同一行寫明檔案已不存在的歷史句', '# Fixture\n- 舊 `scripts/inject-meta-probe.mjs` **已刪**(檔案已不存在)\n', 'green'],
  ]
  for (const [label, body, expect] of faces) {
    writeFileSync(target, body)
    expectFace(label, fixture, expect)
  }
  writeFileSync(target, '# Fixture\n')

  // 2026-10-14(SM5 複驗):.github/workflows 從 2026-07-07 起列在掃描範圍,但收檔只認 .md / .json,一支 .yml 都沒讀過
  // (輸出只有一行總數,看不出來)。修前的閘下面 (d1)(d2)(e3) 都是綠 = 沒掃到。workflow 裡的 .mjs 也不套檔名開頭的過濾
  // ((d2) 用 release- 開頭證明這件事),並把簽出前綴對回 repo 根((e1)(e2) 證明前綴寫法、檔案在 → 綠,不會假紅)。
  const scriptsDir = join(fixture, 'scripts')
  mkdirSync(scriptsDir, { recursive: true })
  writeFileSync(join(scriptsDir, 'release-meta-probe.mjs'), '// fixture\n')
  const workflows = join(fixture, '.github/workflows')
  mkdirSync(workflows, { recursive: true })
  const workflow = join(workflows, 'probe.yml')
  const job = (steps) => `name: Probe\non: push\njobs:\n  probe:\n    runs-on: ubuntu-24.04\n    steps:\n${steps}`
  const checkoutTrusted = '      - uses: actions/checkout@0000000000000000000000000000000000000000\n        with:\n          path: trusted\n'
  const workflowFaces = [
    ['(d1) workflow 呼叫不存在的 check- 腳本', job('      - run: node scripts/check-meta-probe-gone.mjs --check\n'), 'red'],
    ['(d2) workflow 呼叫不存在的腳本(檔名不在 check / build 那張清單)', job('      - run: node scripts/release-meta-probe-gone.mjs\n'), 'red'],
    ['(d3) workflow 經 ${{ github.workspace }}/ 呼叫不存在的腳本', job('      - run: node "${{ github.workspace }}/scripts/release-meta-probe-gone.mjs"\n'), 'red'],
    ['(e1) workflow 經 $GITHUB_WORKSPACE/ 呼叫存在的腳本', job('      - run: node "$GITHUB_WORKSPACE/scripts/release-meta-probe.mjs"\n'), 'green'],
    ['(e2) workflow 經自己宣告的簽出 path(trusted/)呼叫存在的腳本', job(`${checkoutTrusted}      - run: node trusted/scripts/release-meta-probe.mjs\n`), 'green'],
    ['(e3) 簽出 path 沒宣告 → trusted/ 不得被當成前綴拿掉', job('      - run: node trusted/scripts/release-meta-probe.mjs\n'), 'red'],
    // 2026-12-07(0.1.0-beta.161 annot 規格核對必修 1):步驟的 working-directory。修前 (w1) 紅(假紅)、(w3) 綠(巧合:候選目錄 scripts
    // + '../scripts/x' 剛好對回 scripts/x)、(w2)(w5) 綠(沒照工作目錄解)、(w7) 綠(job 層工作目錄被無視)—— 舊閘跑這七面實得 5 面不符
    //(2026-12-07 以 fb52c5bd 的閘實跑);(w4)(w6) 新舊都綠,守「修了不要把對的弄紅」
    ['(w1) working-directory apps/template 的步驟用 ../../scripts/ 退回根、檔案在', job('      - name: Build\n        working-directory: apps/template\n        shell: node ../../scripts/release-meta-probe.mjs --shell {0}\n        run: npm run build\n'), 'green'],
    ['(w2) 同一步退錯層數(../scripts/ = apps/scripts/)', job('      - name: Build\n        working-directory: apps/template\n        shell: node ../scripts/release-meta-probe.mjs --shell {0}\n        run: npm run build\n'), 'red'],
    ['(w3) 沒有 working-directory 卻寫 ../scripts/(跑出簽出根)', job('      - run: node ../scripts/release-meta-probe.mjs\n'), 'red'],
    ['(w4) working-directory 是自己宣告的簽出 path(reference)、../scripts/ 退回根', job('      - uses: actions/checkout@0000000000000000000000000000000000000000\n        with:\n          path: reference\n      - name: Recapture\n        working-directory: reference\n        run: |\n          node ../scripts/release-meta-probe.mjs\n          node scripts/release-meta-probe.mjs\n'), 'green'],
    ['(w5) 裸路徑也相對於工作目錄(apps/template/scripts/ 不在)', job('      - name: Build\n        working-directory: apps/template\n        run: node scripts/release-meta-probe.mjs\n'), 'red'],
    ['(w6) 工作目錄只管它那一步:下一步沒有 working-directory、步驟之間的註解照根讀', job('      - name: Build\n        working-directory: apps/template\n        run: npm run build\n      # 下一步跑 scripts/release-meta-probe.mjs\n      - run: node scripts/release-meta-probe.mjs\n'), 'green'],
    ['(w7) job 層 defaults.run.working-directory → 判不了,儀器失效', 'name: Probe\non: push\njobs:\n  probe:\n    runs-on: ubuntu-24.04\n    defaults:\n      run:\n        working-directory: apps\n    steps:\n      - run: node scripts/release-meta-probe.mjs\n', 'instrument-fail'],
  ]
  for (const [label, body, expect] of workflowFaces) {
    writeFileSync(workflow, body)
    expectFace(label, fixture, expect)
  }
  rmSync(workflow)

  // 2026-11-30:閘只略過 product-story-film 引擎那一份 npm 鎖檔的確切路徑。兩面:
  //   (j) 那個確切路徑的鎖檔帶一個懸空的 bin .mjs → 不收(綠)
  //   (k) 同樣內容放在任何其他 skill 的同名路徑 → 照掃(紅),證明沒有按檔名或資料夾放寬
  const lockBody = '{\n  "packages": {\n    "node_modules/probe": {\n      "bin": { "probe": "lib/probe-meta-cli.mjs" }\n    }\n  }\n}\n'
  for (const [label, skill, expect] of [
    ['(j) product-story-film 引擎鎖檔的確切路徑 → 不當治理文件掃', 'product-story-film', 'green'],
    ['(k) 其他 skill 的同名鎖檔 → 照掃', 'other-skill', 'red'],
  ]) {
    const engine = join(fixture, `packages/design-system/ds-canonical/skills/${skill}/assets/engine`)
    mkdirSync(engine, { recursive: true })
    writeFileSync(join(engine, '../../SKILL.md'), '# Fixture skill\n')
    writeFileSync(join(engine, 'package-lock.json'), lockBody)
    expectFace(label, fixture, expect)
    rmSync(join(fixture, `packages/design-system/ds-canonical/skills/${skill}`), { recursive: true, force: true })
  }

  // 2026-12-20(0.1.0-beta.168):出貨給產品的 hook 只認 fork manifest 登記、而且檔案在 fork/ 底下的(scripts/lib/fork-shipped-hooks.mjs,
  // 三面:(s1) 登記了、檔案在 → 綠(BL-714 (a) check_fork_product_quality.sh 的形狀;修前紅);
  // (s2) 登記了、檔案不在(死名)→ 紅;(s3) 檔案在、manifest 沒登記(產品端不會叫到)→ 紅
  const fork = join(fixture, 'packages/design-system/ds-canonical/fork')
  const shippedName = 'check_meta_shipped_probe.sh'
  for (const [label, registered, present, expect] of [
    ['(s1) 出貨 hook:fork manifest 登記了、檔案在 fork/hooks/', true, true, 'green'],
    ['(s2) 出貨 hook:登記了、檔案不在(死名)', true, false, 'red'],
    ['(s3) 出貨 hook:檔案在、manifest 沒登記', false, true, 'red'],
  ]) {
    mkdirSync(join(fork, 'hooks'), { recursive: true })
    writeFileSync(join(fork, 'manifest.json'), JSON.stringify({ hooks: registered ? { Stop: [{ file: `hooks/${shippedName}` }] } : {} }))
    if (present) writeFileSync(join(fork, 'hooks', shippedName), '#!/bin/sh\n')
    writeFileSync(target, `# Fixture\n- 出貨的 \`${shippedName}\` 在結束前要收據\n`)
    expectFace(label, fixture, expect)
    rmSync(fork, { recursive: true, force: true })
  }
  // manifest 檔在、內容讀不出來 = 出貨 hook 量不到,不能當成「沒有出貨 hook」往下判
  mkdirSync(fork, { recursive: true })
  writeFileSync(join(fork, 'manifest.json'), '{ 壞掉的 JSON')
  writeFileSync(target, '# Fixture\n')
  expectFace('(s4) fork manifest 檔在、讀不出來', fixture, 'instrument-fail')
  rmSync(fork, { recursive: true, force: true })

  // 2026-12-22(BL-808 E-02):hook 檔名原本由兩支閘各查一半,併進這一支。hook 樹放一支現行 dispatcher,註解寫著它吃掉的舊名。
  const hookTree = join(fixture, 'packages/design-system/ds-canonical/hooks')
  mkdirSync(join(hookTree, 'lib'), { recursive: true })
  writeFileSync(join(hookTree, 'stop_meta_dispatcher.sh'), '#!/bin/sh\n# R1(原 check_meta_folded_probe.sh)\n')
  writeFileSync(join(hookTree, 'lib/_meta_fragment.sh'), '#!/bin/sh\n')
  const outside = join(fixture, 'packages/probe/README.md')
  mkdirSync(join(fixture, 'packages/probe'), { recursive: true })
  for (const [label, file, body, expect] of [
    ['(h1) 現行 hook 與它載入的共用段', target, '`stop_meta_dispatcher.sh` 載入 `lib/_meta_fragment.sh`', 'green'],
    ['(h2) 已併進別支的舊名,只有程式註解提到', target, '`check_meta_folded_probe.sh` 擋這件事', 'red'],
    ['(h3) 同一個舊名,同一行寫明檔案已不存在', target, '`check_meta_folded_probe.sh`(檔案已不存在)併進 `stop_meta_dispatcher.sh`', 'green'],
    ['(h4) 退役字樣只在上面的標題', target, '## Retired\n\n最近 retire:\n- `check_meta_folded_probe.sh` — 重複', 'red'],
    ['(h5) 以前只有一支認得的開頭(pre_write_)', target, '`pre_write_meta_probe.sh` 擋這件事', 'red'],
    ['(h6) 以前只有一支認得的開頭(auto_regen_)', target, '`auto_regen_meta_probe.sh` 自動重產', 'red'],
    ['(h7) 共用段的檔案不在', target, '共用段 `lib/_meta_fragment_gone.sh`', 'red'],
    ['(h8) 不是 hook 命名的 shell 檔', target, '跑 `bash tests/run-all.sh`', 'green'],
    ['(h9) 治理資料夾以外的 .md 也查 hook 名', outside, '`stop_meta_gone.sh` 在結束前擋', 'red'],
    ['(h10) 治理資料夾以外的 .md 不查 .mjs(第三方範例)', outside, '`import x from "./vendor-meta-probe.mjs"`', 'green'],
  ]) {
    writeFileSync(file, `# Fixture\n${body}\n`)
    expectFace(label, fixture, expect)
    writeFileSync(file, '# Fixture\n')
  }
  const planning = join(fixture, 'governance/planning')
  mkdirSync(planning, { recursive: true })
  writeFileSync(join(planning, 'old.md'), '# 舊計畫\n`stop_meta_gone.sh`\n')
  expectFace('(h11) planning 講的是過去的事,不查', fixture, 'green')
  rmSync(join(fixture, 'governance'), { recursive: true, force: true })

  // 2027-01-02:別的檢查中途被中止,會在根目錄 tmp/(不進 git)留下整份規格副本,掃進去就是假紅。只略過根目錄那一個,別處叫 tmp 的照查。
  for (const [label, dir, expect] of [
    ['(h13) 根目錄 tmp/ 的副本不查', 'tmp/gate-scratch/leftover', 'green'],
    ['(h14) 別處叫 tmp 的資料夾照查', 'packages/probe/tmp', 'red'],
  ]) {
    mkdirSync(join(fixture, dir), { recursive: true })
    writeFileSync(join(fixture, dir, 'copy.md'), '# 副本\n`stop_meta_gone.sh`\n')
    expectFace(label, fixture, expect)
    rmSync(join(fixture, dir), { recursive: true, force: true })
  }
  // hook 程式檔也查(2026-12-23):提示叫人去看不存在的檔,以前沒人看得到。.mjs 照程式怎麼找檔來判。
  for (const dir of ['scripts/lib', 'scripts/tools', 'packages/design-system/tools', 'packages/design-system/ds-canonical/hooks/tests']) mkdirSync(join(fixture, dir), { recursive: true })
  for (const file of ['scripts/lib/meta-shared.mjs', 'scripts/tools/meta-tool.mjs', 'packages/design-system/tools/meta-package-tool.mjs']) writeFileSync(join(fixture, file), 'export {}\n')
  writeFileSync(join(hookTree, 'lib/meta-near.mjs'), 'export {}\n')
  const shell = join(hookTree, 'check_meta_prompt.sh')
  const near = join(hookTree, 'lib/meta-importer.mjs')
  const hookTest = join(hookTree, 'tests/test_meta_prompt.sh')
  for (const [label, file, body, expect] of [
    ['(p1) 提示叫人跑不存在的腳本', shell, 'cat >&2 <<EOF\n修法:跑 node scripts/tools/meta-tool-gone.mjs\nEOF', 'red'],
    ['(p2) 提示叫人跑現在有的腳本', shell, 'cat >&2 <<EOF\n修法:跑 node scripts/tools/meta-tool.mjs\nEOF', 'green'],
    ['(p3) 提示提到不存在的 hook', shell, 'echo "先過 check_meta_prompt_gone.sh" >&2', 'red'],
    ['(p4) 變數與指令替換當資料夾,檔案在', shell, 'node "$here/lib/meta-near.mjs"\nnode "$(dirname "$0")/lib/meta-near.mjs"\nnode "${ROOT}/scripts/tools/meta-tool.mjs"', 'green'],
    ['(p5) 變數當資料夾,檔案不在', shell, 'node "$here/lib/meta-near-gone.mjs"', 'red'],
    ['(p6) 指令替換當資料夾,檔案不在', shell, 'node "$(dirname "$0")/lib/meta-near-gone.mjs"', 'red'],
    ['(p7) 只有檔名:hook 樹、scripts/ 任何一層;套件裡的工具', shell, '# 判法在 meta-near.mjs 與 meta-shared.mjs;帳本由 tools/meta-package-tool.mjs 讀', 'green'],
    ['(p8) 只有檔名,哪裡都沒有', shell, '# 判法在 meta-nowhere.mjs', 'red'],
    ['(p9) 相對匯入從那個檔的資料夾算,檔案在', near, "import './meta-near.mjs'\nimport '../../../../../scripts/lib/meta-shared.mjs'", 'green'],
    ['(p10) 相對匯入退錯層數', near, "import '../../scripts/lib/meta-shared.mjs'", 'red'],
    ['(p11) 註解講以前的名字', shell, '#   R1(原 lib/stop_meta_former.sh)併進本檔', 'green'],
    ['(p12) 印出去的提示寫以前的名字', shell, 'echo "原 stop_meta_former.sh 會擋" >&2', 'red'],
    ['(p12b) 同一句放在 cat 印出去的那一段、行首帶 #', shell, 'cat >&2 <<EOF\n# 原 stop_meta_former.sh 會擋\nEOF', 'red'],
    ['(p12c) 印完那一段之後的註解照樣是註解', shell, 'cat >&2 <<EOF\n已擋下\nEOF\n# 原 stop_meta_former.sh 併進本檔', 'green'],
    ['(p12d) case 分支印出去的話', shell, 'case "$x" in\n  *) echo "原 stop_meta_former.sh 會擋" >&2 ;;\nesac', 'red'],
    ['(p12e) 註解叫人還原一支不存在的檔', shell, '# 測完還原 stop_meta_former.sh', 'red'],
    ['(p13) 同一行先講舊名、又叫人去看它', shell, '# 原 stop_meta_former.sh;細節見 stop_meta_former.sh', 'red'],
    ['(p14) 註解提到不存在的 hook,同一行沒寫明', shell, '# 對齊 check_meta_prompt_gone.sh 的寫法', 'red'],
    ['(p15) 同一句寫明檔案已不存在', shell, '# 對齊 check_meta_prompt_gone.sh(檔案已不存在)的寫法', 'green'],
    ['(p16) hook 的測試夾具不查', hookTest, 'echo "check_meta_prompt_gone.sh"', 'green'],
    ['(p17) 文件的判法不變:只有檔名、住 scripts/lib', target, '判法在 `meta-shared.mjs`', 'red'],
    ['(p18) 文件的判法不變:# 開頭是標題不是註解,「原 X」照樣要寫明', target, '# 原 stop_meta_former.sh 併進本檔', 'red'],
  ]) {
    writeFileSync(file, `${body}\n`)
    expectFace(label, fixture, expect)
    writeFileSync(file, file.endsWith('.mjs') ? '// Fixture\n' : '# Fixture\n')
  }
  for (const dir of ['scripts', 'packages/design-system/tools']) rmSync(join(fixture, dir), { recursive: true, force: true })
  writeFileSync(join(hookTree, 'guard_meta_probe.sh'), '#!/bin/sh\n')
  expectFace('(h12) hook 樹出現名單沒列的開頭', fixture, 'instrument-fail')
  rmSync(hookTree, { recursive: true, force: true })
  rmSync(join(fixture, 'packages/probe'), { recursive: true, force: true })
  writeFileSync(target, '# Fixture\n')

  // 指令範例用環境變數當資料夾(`node "$FLOW/x.mjs"`):工具在 → 綠,不在 → 照紅
  const flowTools = join(fixture, 'packages/storybook-config/ui-flow-tools')
  for (const [label, present, expect] of [['(v1) 環境變數資料夾:工具在', true, 'green'], ['(v2) 環境變數資料夾:工具不在', false, 'red']]) {
    if (present) { mkdirSync(flowTools, { recursive: true }); writeFileSync(join(flowTools, 'fixture-flow-probe.mjs'), 'export {}\n') }
    writeFileSync(target, '# Fixture\n```bash\nnode "$FLOW/fixture-flow-probe.mjs" "$GRAPH"\n```\n')
    expectFace(label, fixture, expect)
    rmSync(join(fixture, 'packages/storybook-config'), { recursive: true, force: true })
  }
  writeFileSync(target, '# Fixture\n')

  // JSON 的相對 `$schema` 從檔案所在的資料夾算起(2026-12-23:scripts/ 分子資料夾之後,三份清單還指著搬家前的位置)
  for (const dir of ['scripts/data', 'scripts/schemas', 'probe/fixtures']) mkdirSync(join(fixture, dir), { recursive: true })
  writeFileSync(join(fixture, 'scripts/schemas/probe.schema.json'), '{"$schema":"https://json-schema.org/draft/2020-12/schema"}\n')
  const schemaFaces = [
    ['(s1) 指到搬家前的位置', 'scripts/data/probe.json', './schemas/probe.schema.json', 'red'],
    ['(s2) 指到現在的位置,規格檔自己指網址', 'scripts/data/probe.json', '../schemas/probe.schema.json', 'green'],
    ['(s3) 指出 repo 外', 'scripts/data/probe.json', '../../../schemas/probe.schema.json', 'red'],
    ['(s4) 夾具替別的位置寫,不判', 'probe/fixtures/probe.json', '../schemas/probe.schema.json', 'green'],
  ]
  for (const [label, file, schema, expect] of schemaFaces) {
    writeFileSync(join(fixture, file), `${JSON.stringify({ $schema: schema }, null, 2)}\n`)
    expectFace(`$schema ${label}`, fixture, expect)
    rmSync(join(fixture, file))
  }
  for (const dir of ['scripts', 'probe']) rmSync(join(fixture, dir), { recursive: true, force: true })

  // 儀器失效兩面:宣告要掃的目錄有檔卻 0 份收進來(.github/workflows 修前的形狀);整個根目錄 0 份文件
  const memory = join(fixture, 'governance/memory')
  mkdirSync(memory, { recursive: true })
  writeFileSync(join(memory, 'notes.txt'), 'not a scanned type\n')
  expectFace('(f1) 宣告要掃的目錄有檔、0 份收進來', fixture, 'instrument-fail')
  rmSync(memory, { recursive: true, force: true })
  const emptyRoot = mkdtempSync(join(tmpdir(), 'dangling-infra-meta-empty-'))
  try { expectFace('(f2) 根目錄 0 份文件', emptyRoot, 'instrument-fail') } finally { rmSync(emptyRoot, { recursive: true, force: true }) }
} finally {
  rmSync(fixture, { recursive: true, force: true })
}

if (run(REPO).code !== 0) {
  console.error('✗ isolated test 後 caller repo 應 PASS')
  process.exit(1)
}
console.log(ok ? '✅ meta-test PASS(repo 零寫入)' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
