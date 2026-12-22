import { readFileSync, writeFileSync } from 'node:fs'
const DS = '/home/user/ajenchen/design-system'
const path = process.argv[2]
const d = JSON.parse(readFileSync(path, 'utf8'))
const ledger = JSON.parse(readFileSync(`${DS}/packages/design-system/ds-changes.json`, 'utf8'))
const sec = ledger.releases['0.1.0-beta.168']
const pick = (section, id) => { const e = sec[section].find((x) => x.id === id); if (!e) throw new Error(id); return { section, entry: e } }
// 分支上的帳本不寫 backlog(正本還是 blocked,pre-commit 的待辦檢查擋);草稿這條帶 backlog,合回時「內容不同,以草稿取代」,與正本 BL-008 → done 同一次套用
const split = pick('added', '0.1.0-beta.168/SplitButton')
split.entry = { ...split.entry, backlog: ['BL-008'] }
d.dsChanges = [split, pick('changes', '0.1.0-beta.168/I18nLabelCatalog.split-button')]
const SPEC = 'packages/design-system/src/components/SplitButton/split-button.spec.md'
const lines = readFileSync(`${DS}/${SPEC}`, 'utf8').split('\n')
const has = (s) => { if (!lines.some((l) => l.includes(s))) throw new Error('spec 沒有:' + s); return s }
const A = (s) => `${SPEC} 「${has(s)}」`
const NA = (why) => why
// 必修 7:修完規格核對必修 1–5 後本機實際重跑、結束碼 0 的檢查(逐支照跑過的寫,沒跑的不列)
const CHECKS_RUN = [
  'audit-linkto-integrity --check', 'add-reciprocal-pointers --check(test:reciprocal-pointers)', 'consumer-uiux-coverage-invariant 判定與 --selftest',
  'build-storybook 後 gen-ds-story-manifest --check', 'a11y:check --baseline-write(全掃 1176 則)後 test:a11y-corpus',
  'typecheck:stories', 'story-quality:check', 'test:story-layer-drift', 'test:story-determinism', 'test:story-helper-duplication', 'test:content-quality',
  'check:naming-structure', 'test:button-variants', 'eslint(components/SplitButton)', 'implements-trace --check-files(本包改到的檔)', 'check-three-layer-stories --check',
  'audit-spec-deadlinks --check', 'test:code-pointer-liveness', 'test:benchmark-citation', 'check:llms-txt', 'i18n-hardcoded-cjk-invariant', 'user-review-page --check',
]
const NOT_MEASURED = [
  'gate-reachability(淺 clone 讀不到合併基底,量具失效)', 'size-limit 根目錄 production build 的 dist/assets 兩項(本機沒跑根目錄 build)',
  '瀏覽器全量掃描與 governance:check(停在待辦那一段:工作樹帳本寫 BL-008 已解、正本還是 blocked,草稿套用後才一致)',
]
d.goalAlignment = [
  { goal: 'G1', verdict: '滿足', ref: A('自建的只有接縫的 class 與「選單往回移到整組起始邊、最窄 = 整組寬」那兩個傳給選單的值') + `:兩半沿用 Button、選單沿用 DropdownMenu,只自建接縫與兩個傳給選單的值。規格核對(split-review.md 第四節)量到實作時有三支靜態檢查紅、兩份產物沒重生;必修 1–5 修完後本機重跑、結束碼都是 0 的:${CHECKS_RUN.join('、')};沒量到、交 PR CI 的:${NOT_MEASURED.join('、')}` },
  { goal: 'G2', verdict: '不適用', ref: NA('本包沒有改原則或工作規範,只新增一個元件與它自己的規格') },
  { goal: 'G3', verdict: '滿足', ref: A('開工與範圍(逐字)') + ':user 2026-12-21 八則原話逐字登記進 BL-008 source,逐句對到規格 / 實作落地處(草稿 quoteCoverage 23 列)' },
  { goal: 'G4', verdict: '滿足', ref: A('規則、出處與常數(`DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`)只住 `../Button/button.spec.md`「下拉箭頭的尺寸」,本元件消費、不另定') + ':箭頭尺寸、選單最窄 180、浮層間距都讀既有正本,不另開值' },
  { goal: 'G5', verdict: '滿足', ref: A('讓他在版本168安排這個元件') + ':照 user 排 0.1.0-beta.168 並在本版做完,沒有往後排' },
  { goal: 'G6', verdict: '不適用', ref: NA('本包只新增元件原始碼與範例,不碰安裝、registry 或網路相關的程式') },
  { goal: 'G7', verdict: '滿足', ref: A('同日「你可以啊我已經給你repo了，而且我早就封存ds了」= 由 TT session 在 DS repo 落地') + ':BL-008 改 done、暫緩解除、未做的兩件(載入中、只停一半)寫進建議欄' },
  { goal: 'G8', verdict: '不適用', ref: NA('本包不是回報版本內容') },
  { goal: 'G9', verdict: '滿足', ref: A('四型都用 **DS 下拉箭頭**') + ':箭頭、圓角、內距、選單規則都消費 DS 既有正本;世界級對照逐家附一手來源(benchmark-citation 綠)' },
  { goal: 'G10', verdict: '滿足', ref: NA('本包問 user 的三題(箭頭大小、選單基準、選單最窄)都用中文具體寫出數字與畫面,user 逐題回覆') },
  { goal: 'G11', verdict: '不適用', ref: NA('本包沒有另派模型核對;規模是一個新元件,照 user 交辦由 TT session 自己做') },
  { goal: 'G12', verdict: '滿足', ref: A('**只有箭頭那一半開選單**;主鈕永遠做主動作') + ':四型共用同一套接縫與選單規則,沒有只修一型' },
  { goal: 'G13', verdict: '不適用', ref: NA('本包不發版、不推 main;發版等 user 說') },
  { goal: 'G14', verdict: '滿足', ref: A('只新增 `components/SplitButton/` 一個資料夾與字表一個鍵、不改任何既有元件') },
  { goal: 'G15', verdict: '不適用', ref: NA('本包是新元件,沒有舊版本相容的取捨') },
  { goal: 'G16', verdict: '滿足', ref: A('**不提供載入中**') + ':沒有明確需求的(載入中、只停一半、危險色)都不做,寫明理由' },
  { goal: 'G17', verdict: '不適用', ref: NA('本包不涉及空狀態') },
  { goal: 'G18', verdict: '不適用', ref: NA('本包不改建置與打包設定;新檔照既有 files 規則一起打包') },
]
const same = { github: '多一個可用的元件 SplitButton(新匯出),既有程式不受影響', noGithub: '同 GitHub 環境(元件在 npm 套件裡,不需要 GitHub)', npmOnly: '同上;只連得到 npm 時一樣裝得到、用得到', verify: 'npm run build:lib、test:public-surface、Storybook 範例瀏覽器實測' }
d.consumerImpact = [
  { file: 'packages/design-system/src/components/SplitButton/split-button.tsx、packages/design-system/src/components/SplitButton/index.ts', ...same },
  { file: 'packages/design-system/src/components/SplitButton/split-button.spec.md', github: '多一份元件規格,AI 與人讀得到四型、選單規則與 API', noGithub: '同 GitHub 環境', npmOnly: '同上(規格跟著 npm 套件發)', verify: 'test:benchmark-citation、test:code-pointer-liveness、test:reciprocal-pointers、consumer-uiux-coverage-invariant(判定與 --selftest)' },
  { file: 'packages/design-system/src/components/SplitButton/split-button.stories.tsx、packages/design-system/src/components/SplitButton/split-button.anatomy.stories.tsx、packages/design-system/src/components/SplitButton/split-button.principles.stories.tsx', github: '套件裡多三支範例原始碼(使用端 Storybook 不會自動載入)', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'typecheck:stories、story-quality:check、test:story-layer-drift、audit-linkto-integrity --check、build-storybook 後 gen-ds-story-manifest --check、test:a11y-corpus' },
  { file: 'packages/design-system/ds-story-manifest.json', github: '出貨的 Storybook 清單多 splitbutton 一組(展示 4、設計規格 6、設計原則 1,共 11 則),元件 71 → 72、範例 1097 → 1108;讀這份清單的工具找得到 SplitButton 的範例,其他元件 0 差異', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'npm run build-storybook 後 gen-ds-story-manifest --check(CI「Verify the shipped Storybook manifest」同一步 git diff --exit-code)' },
  ...['packages/design-system/src/components/Button/button.spec.md', 'packages/design-system/src/patterns/action-bar/action-bar.spec.md', 'packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md', 'packages/design-system/src/patterns/resize-handle/resize-handle.spec.md'].map((file) => ({
    file, github: '規格末尾自動維護的「被引用」清單多一行 split-button.spec.md(反向指標),規則本文一字不變、行為不變', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'add-reciprocal-pointers --check(test:reciprocal-pointers)',
  })),
  { file: 'packages/design-system/src/index.ts', github: '主入口多匯出 SplitButton 與四個型別,既有匯出不變', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'gen-design-system-barrel 比對、test:public-surface' },
  { file: 'packages/design-system/src/lib/i18n/i18n-label-catalog.ts', github: 'I18nLabelCatalog 多一個必填鍵 split-button.more;整份字表寫成 satisfies I18nLabelCatalog 的要補這個鍵(帳本已寫),只換部分字的不用改', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'test-i18n-label-catalog、test:public-surface' },
  { file: 'packages/design-system/src/lib/i18n/en-us.ts', github: 'EN_US_LABELS 多一個鍵(More options),用英文字表的不用改', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'test-i18n-label-catalog' },
  { file: 'packages/design-system/llms.txt、packages/design-system/llms-full.txt', github: 'AI 讀的元件清單多一行 SplitButton', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'check:llms-txt' },
  { file: 'packages/design-system/ds-changes.json', github: '變更帳本 0.1.0-beta.168 多兩條(新元件 SplitButton、字表必填鍵 split-button.more),讀帳本的升級說明與 AI 查得到;只是資料,不影響執行中的程式', noGithub: '同 GitHub 環境', npmOnly: '同上', verify: 'test:public-surface、test:release-notes-coverage' },
]
const URL = {
  carbonScss: 'https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss',
  carbonTsx: 'https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx',
  fluent: 'https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts',
  atl: 'https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/split-button.compiled.css',
  atlDiv: 'https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/divider.compiled.css',
  ant: 'https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts',
  primer: 'https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css',
  m3: 'https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/SplitButton.kt',
}
d.basis = [
  { decision: '四型的接縫:primary 空 1px、有框型疊 1px 共用框、交接處直角', kind: 'a', ref: `a: ${URL.carbonScss}#L19-L22 ${URL.fluent}#L20-L28 ${URL.ant}#L34-L69 ${URL.primer}#L8-L14(另 user 2026-12-21 逐字定四型,見 BL-008 source[2])` },
  { decision: '選單最窄 180(DS 動作選單既有的地板,本元件不另定值)', kind: 'b', ref: 'b: packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md 「窄 trigger 時吃 180px 地板」(常數 DROPDOWN_MENU_MIN_WIDTH_PX)' },
  { decision: '選單以整組為基準、最窄 = max(180, 整組寬)', kind: 'c', ref: `c: AI 推導 —— user 2026-12-21「選單可以與整組為定為基準」與「寬度就是按照ds規則」(BL-008 source[6])合起來讀成「DS 動作選單的寬度規則、基準換成整組」,規格「選單」那一條自己標【AI 推導】;選單擺放的出處只有 Carbon ComboButton 這兩處:${URL.carbonTsx}#L120-L131(選單寬 = 整組寬)、${URL.carbonScss}#L30-L35(主鈕最窄 10rem − 1px − 箭頭鈕寬,即整組最窄 160)。不另開補來源的項:兩句都是 user 原話,只有合起來的讀法是推導,已照實記在 BL-008 與規格` },
  { decision: '滑過 / 聚焦 / 開著的那一半往上疊', kind: 'a', ref: `a: ${URL.ant}#L34-L47 ${URL.primer}#L36 https://ui.shadcn.com/r/styles/new-york-v4/button-group.json` },
  { decision: '箭頭四型都用 DS 下拉箭頭', kind: 'b', ref: `b: packages/design-system/src/components/Button/button.spec.md 「下拉箭頭的尺寸」(user 2026-12-21「可以」,BL-008 source[4])` },
  { decision: '獨立元件、歸 Button 家族、名字 SplitButton', kind: 'a', ref: `a: ${URL.fluent} ${URL.atl} ${URL.m3}#L115-L124 ${URL.carbonTsx}(命名三重 test 寫在規格「為什麼是獨立元件、名字叫 SplitButton」)` },
  { decision: '只提供整組停用、不提供載入中', kind: 'c', ref: 'c: AI 推導(規格「狀態」標明);等有產品情境再開新項,不另開待辦(沒有需求的不做,G16),寫在 BL-008 建議欄' },
]
d.budget = { agents: 0, tokens: 8000000, metric: 'total', wallMinutes: 420, governanceSharePercent: 45, source: 'TT session 自己做(user 2026-12-21「你可以啊我已經給你repo了」);開工前沒有派工單,這一行是事後照本包實際規模寫的上限,不是開工前定的' }
d.changedRange = { base: '09287723bab85b18f32411990aab3e4384078ff9', head: process.argv[3] }
writeFileSync(path, JSON.stringify(d, null, 2) + '\n')
console.log('ok')
