// 產生 split 包的共用檔草稿(BL-008 結案 + 這個 session 的 user 訊息逐則判過)
import { readFileSync, writeFileSync } from 'node:fs'
import { humanPromptsOfTranscript, unjudgedPrompts } from '/home/user/ajenchen/design-system/scripts/lib/user-prompt-quotes.mjs'
const DS = '/home/user/ajenchen/design-system'
const SESSION = 'a463a444-33e9-56af-a82c-18d4d56d6ad3'
const TRANSCRIPT = `/root/.claude/projects/-home-user-workspace/${SESSION}.jsonl`
const SPEC = 'packages/design-system/src/components/SplitButton/split-button.spec.md'
const TSX = 'packages/design-system/src/components/SplitButton/split-button.tsx'
const lines = (f) => readFileSync(`${DS}/${f}`, 'utf8').split('\n')
const cache = {}
const land = (file, anchor) => {
  const ls = (cache[file] ??= lines(file))
  const hits = ls.map((l, i) => (l.includes(anchor) ? i + 1 : 0)).filter(Boolean)
  if (hits.length !== 1) throw new Error(`錨點 ${file}「${anchor}」出現 ${hits.length} 次`)
  return { at: `${file}:${hits[0]}`, anchor }
}
const sources = JSON.parse(readFileSync('/tmp/claude-0/s/562114771361/scratchpad/split/sources.json', 'utf8'))
const ref = (s, what) => `session ${SESSION} ${s.at}(workspace TT session,user 親口;${what})`
const what = [
  '問 DS 待辦有沒有 split button、說要開啟這個設計', '四型與接縫的預期', '箭頭要小、照 DS 設計語言查證', '同意「四型都用 DS 下拉箭頭」並問定義是否合理',
  '質疑選單最窄、要查證 Carbon', '主鈕做主動作、選單以整組為基準、寬度照 DS', '排進 168、分類與命名交給 DS 定', '授權由 TT session 在 DS repo 落地',
]
const sourceAdd = sources.map((s, i) => ({ date: s.date, quote: s.quote, ref: ref(s, what[i]), goal: false }))
// 原話逐句覆蓋:source 0 = 正本原有的暫緩那句;1–8 = 這次登記的
const L = (anchor, file = SPEC) => land(file, anchor)
const row = (source, sentence, landed, reason) => ({ source, sentence, state: 'landed', landed, ...(reason ? { reason } : {}) })
const quoteCoverage = [
  row(0, '這題先放在 backlog 之後再做', [L('這題先放在 backlog 之後再做')], '暫緩那句;2026-12-21 user「我目前想要開啟這個設計」(source[1])解除,規格出處記擱置與重開'),
  row(1, '我的ds待辦是否有一個 split button 的設計？', [L('問「我的ds待辦是否有一個 split button 的設計？」(有,即 BL-008)')], '問句;答:有,即本項'),
  row(1, '目前有其他人正在本機修改ds,', [L('只新增 `components/SplitButton/` 一個資料夾與字表一個鍵、不改任何既有元件')], '陳述;做法:只加新資料夾與一個字表鍵,在獨立分支 pkg/b168-split 做'),
  row(1, '我目前想要開啟這個設計，但應該很獨立不影響本機才對', [L('只新增 `components/SplitButton/` 一個資料夾與字表一個鍵、不改任何既有元件'), L('當天重新開啟')]),
  row(2, '支援 primary, secondary, tertiary 和 icon only 的 text 按鈕', [L("variant?: 'primary' | 'secondary' | 'tertiary'", TSX), L("variant?: 'text'", TSX), L('| text(`iconOnly`) | 只有圖示的 Button text |')]),
  row(2, 'primary 是由label btn和icon only btn(下拉icon) 組成，之間間隔1px', [L('| primary | 有字的 Button primary |'), L("variant === 'primary' && 'gap-px'", TSX)]),
  row(2, '且交接處沒有圓角', [L('只有交接處兩邊是直角'), L("'rounded-s-none'", TSX)]),
  row(2, 'secondary 和 tertiary則是label btn & icon only btn(下拉icon)組成，之間視覺上看其來是共用粘接處的邊框', [L('箭頭往回疊 1px、兩半共用交接處那一條框'), L("(variant === 'secondary' || variant === 'tertiary') && '-ms-px'", TSX)]),
  row(2, 'icon only的text的split按鈕則是由兩個 icon only btn 組成，且不需要有間隔，因為有無間隔在肉眼上都看不出實際視覺上的分割意義，且比較特別的是icon only text按鈕下拉箭頭 icon only btn 的寬度直接取決於 icon 寬度，不會再有多餘內距，確保這種沒有邊框類的東西看起來的群組感可以更強', [L('**寬 = 箭頭寬**(10;lg 12)、高 = 按鈕高、沒有內距 | 沒有間隔'), L('只有圖示的箭頭鈕:寬 = 箭頭寬、高 = 按鈕高、沒有內距', TSX)]),
  row(2, '以上是我預期的結果，你可以研究查證', [L('「以上是我預期的結果，你可以研究查證」'), L('## 世界級對照(2026-12-21 讀過原始碼)')], '查證結果:世界級對照逐家附一手來源(benchmark-citation 綠)'),
  row(2, '以上是 ds 的範疇不是workspace', [L('「以上是 ds 的範疇不是workspace」→ 落在 DS,workspace 不改')]),
  row(3, '圖示型的感覺要用小的，我不確定怎樣定義比較符合我們一致的ds設計語言，查證一下', [L('四型都用 **DS 下拉箭頭**'), L('size={DISCLOSURE_INDICATOR_SIZE[size]}', TSX)], '查證後提案「四型都用 DS 下拉箭頭」(盒 10 / lg 12,與有字的選單鈕同一顆),user 回「可以」(source[4])'),
  row(4, '可以', [L('查證後的提案「四型都用 DS 下拉箭頭」user 回「可以」')], '同意的對象 = 上一則 AI 提案「四型都用 DS 下拉箭頭」'),
  row(4, '所以目前的定義都合理嗎', [L('「所以目前的定義都合理嗎」→ 下方各節每一條附一手來源')], '問句;答:逐條附來源,沒有 user 原話的(滑過往上疊、選單最窄的讀法、只停整組、不提供載入中)標【AI 推導】'),
  row(5, '誰說最窄跟觸發按鈕一樣寬？', [L('最窄 = max(180, 整組寬),內容長再變寬')], '問句;答:最窄不是觸發鈕寬,是 DS 動作選單的 180 與整組寬取大'),
  row(5, '有一個最小寬度在吧？', [L('180 = `DROPDOWN_MENU_MIN_WIDTH_PX`')], '問句;答:有,DS 動作選單最窄 180'),
  row(5, '你有查證過？', [L('| Carbon ComboButton | `column-gap: 1px` |')], '問句;Carbon 原始碼讀過(選單寬 = 整組寬、整組最窄 160),出處在表上'),
  row(5, 'carbon真的跟我們情境類似且真的這樣定義觸發按鈕的話就參考他的', [L('本元件與 Carbon 同:主要型空 1px、選單以整組為基準')], '參考 Carbon 的:主要型空 1px、選單以整組為基準;不照抄的(浮層間距 8、最窄 180、內容長再變寬)照 DS 既有定案'),
  row(6, '這種分開型按鈕主鈕永遠做主動作，箭頭會打開下拉選單', [L('**只有箭頭那一半開選單**;主鈕永遠做主動作'), L('主鈕永遠做主動作(點了直接執行);只有箭頭那一半開選單', TSX)]),
  row(6, '選單可以與整組為定為基準', [L('**以整組為基準**'), L('alignOffset={geometry?.alignOffset ?? 0} minWidth={geometry?.width}', TSX)]),
  row(6, '寬度就是按照ds規則', [L('**寬度照 DS 動作選單的規則、基準換成整組**')]),
  row(7, '然後把split button交給現在正在本機工作的鞋調整，看要怎麼交，讓他在版本168安排這個元件,同時請他確認一下這個元件的分類和命名看要怎麼定義', [L('### 為什麼是獨立元件、名字叫 SplitButton(分類與命名'), L('**歸 Button 家族**')], '排 0.1.0-beta.168(變更帳本 0.1.0-beta.168/SplitButton);分類 = Button 家族、名字 SplitButton,理由與三重 test 寫在規格'),
  row(8, '你可以啊我已經給你repo了，而且我早就封存ds了', [L('= 由 TT session 在 DS repo 落地')], '照做:由 TT session 在 DS repo 實作並合回,不再交給別的 session'),
]
// 這個 session 其餘 user 訊息:workspace 的事,標非任務
const prompts = humanPromptsOfTranscript(readFileSync(TRANSCRIPT, 'utf8'))
const doc = JSON.parse(readFileSync(`${DS}/governance/backlog/items.json`, 'utf8'))
const withSources = { ...doc, items: doc.items.map((it) => (it.id === 'BL-008' ? { ...it, source: [...it.source, ...sourceAdd] } : it)) }
const left = unjudgedPrompts(prompts, withSources)
const NOT_DS = '不是 DS 任務'
const topic = (at) => {
  const t = at
  if (t < '2026-12-19T13:27') return ['workspace 交接指示(TT session 開工時的工作規則與待辦順序);' + NOT_DS, { notTaken: 'workspace 產品 repo 的工作規則,不是 DS 的長期目標' }]
  if (t < '2026-12-19T16:00') return ['workspace #172 / #145 / #177 / #178 收受測者資料的判準、審查建議與合併決定(TT session 在 workspace 處理);' + NOT_DS, false]
  if (t < '2026-12-19T19:00') return ['workspace #179 表格列比較、畫面由來、交接文件更正與訊息中心收件名單 / 頭像對齊(TT session 在 workspace 處理;要 DS 改的另由 DS session 登記);' + NOT_DS, false]
  if (t < '2026-12-21T00:00') return ['workspace 訊息中心表格示意圖、ID / 重送、狀態點、文案、送審紀錄、標籤尺寸、版面間距等討論與 PR(TT session 在 workspace 處理;要 DS 改的另由 DS session 登記);' + NOT_DS, false]
  if (t < '2026-12-21T08:38') return ['workspace 與本機雲端硬碟同步、Edit with AI 新功能設計(TT session 在 workspace 處理);' + NOT_DS, false]
  if (t < '2026-12-21T08:40') return ['把 DS repo 掛進 TT session(為了做本項 BL-008),不是需求', false]
  if (t < '2026-12-21T11:30') return ['workspace Edit with AI 選單 / 建議浮層寬度、按鈕、焦點框與文件樣式(PR #198 / #199,TT session 在 workspace 處理);' + NOT_DS, false]
  if (t < '2026-12-21T11:40') return ['問進度:DS 0.1.0-beta.168 有沒有處理 workspace CI 無障礙那步逾時(workspace ENG-36);TT session 查 DS 待辦後回覆;不新增要求', false]
  if (t < '2026-12-21T13:00') return ['問進度:workspace 的 PR 都推上去了沒;不新增要求', false]
  if (t < '2026-12-21T15:00') return ['workspace Storybook 產品資料夾的總覽與功能群組試驗(PR #200 / #201,TT session 在 workspace 處理);' + NOT_DS, false]
  if (t < '2026-12-21T15:30') return ['問進度:workspace 與本項(BL-008)推上去了沒;TT session 答 DS 那份還沒推,user 隨即授權由 TT session 在 DS 落地(本項 source[8]);不新增要求', false]
  // 草稿第一版(16:03)之後這個 session 又進來的 user 訊息:逐則判,不套上面的時段理由;沒判過的新訊息直接停(不默默套錯理由)
  const LATE = {
    '2026-12-21T16:06:45.454Z': '問句兩則:(1) 這種按鈕怎麼稱呼 —— TT session 答「分割按鈕」、程式名 SplitButton,即本項規格「為什麼是獨立元件、名字叫 SplitButton」已定的命名,不新增要求;(2) workspace 富文字編輯器底層有沒有用套件、要不要用 —— workspace 共用編輯器(packages/platform-ui)的事,DS 收編走 BL-007;不是本項任務',
    '2026-12-21T16:12:35.100Z': 'workspace 共用富文字編輯器的編輯核心改用 Lexical、UI/UX 不變(TT session 在 workspace 處理);編輯核心的選型要交給 DS 的部分歸 BL-007,不是本項任務',
    '2026-12-21T16:52:03.034Z': '問句:DS 行事曆元件要不要也換更適合的底層、同時維持 UI/UX。TT session 回覆:情況不同、不換 —— DS Calendar 已建在 date-fns、react-day-picker、Intl / CLDR 上,沒有用到已不建議的瀏覽器 API,自己做的部分就是 DS 規格本身;日後拖曳、時區、重複事件屬 DS,用現成套件(例:@dnd-kit)。沒有新增要求;不是本項任務',
  }
  if (LATE[at]) return [LATE[at], false]
  throw new Error(`這則 user 訊息還沒判(${at}):先在 gen-draft.mjs 的 LATE 寫它的判定再重產草稿`)
}
const RULE_LIKE = [/一個口令一個動作/, /中斷或遺漏或壞掉任何任務/, /ui\/ux沒變的東西可以直接不用經過負責人同意/, /我不是說過樣式先不要動嗎/, /這是規則/, /照storybook的規則自然生長/, /先維持 ds定義的原則/]
const nonTaskPrompts = left.map((p) => {
  const [reason, goal0] = topic(p.at)
  const ruleLike = RULE_LIKE.some((re) => re.test(p.text))
  const goal = goal0 && typeof goal0 === 'object' ? goal0 : ruleLike ? { notTaken: 'workspace 產品 repo 的做事規則(TT session 已照做),不是 DS 的長期目標' } : false
  const quote = [...p.text].slice(0, 60).join('')
  return { session: SESSION, at: p.at, quote, reason, goal }
})
const draft = {
  $comment: 'split 包(TT session,user 2026-12-21 交辦 BL-008 由本 session 落地):BL-008 結案、本 session user 訊息逐則判過。變更帳本兩條(0.1.0-beta.168/SplitButton、0.1.0-beta.168/I18nLabelCatalog.split-button)已直接寫進 ds-changes.json 並隨 08b3ef4fc 提交(偏離「共用檔只交草稿」:改回的指令被自動模式擋下,commit 前的治理檢查又要求治理來源一起提交,照實記在合回說明);SplitButton 那條不寫 backlog(BL-008 正本未結,backlog 只寫做完的編號);本草稿 dsChanges 也列這兩條、內容與分支上逐字相同,套用時 merge-point 判「帳本已有,略過」,不會寫兩次。',
  backlog: [{
    id: 'BL-008',
    status: 'done',
    doneRef: '這一版',
    title: 'Split button(分割按鈕)SplitButton:有字的 primary / secondary / tertiary、只有圖示的 text;主鈕做主動作、箭頭開選單、選單以整組為基準',
    orderReason: '排 0.1.0-beta.168(user 2026-12-21「讓他在版本168安排這個元件」,本版做完)',
    suggestion: '已在 0.1.0-beta.168 落地。已知沒做(規格「狀態」標【AI 推導】):載入中(loading)與只停一半,等有產品情境再開新項;只有圖示的那一型 lg 箭頭鈕寬 12 是照 DS 下拉箭頭盒,沒有另比世界級',
    sourceAdd,
    userHoldRemove: { source: 1, quote: '我目前想要開啟這個設計' },
    unset: ['blockedReason'],
    evidenceAdd: [
      '2026-12-21 TT session 在 DS repo 分支 pkg/b168-split 落地(commit 421fb0e11、f3b54b6db):新元件 SplitButton(components/SplitButton/,Button 家族)、規格 split-button.spec.md、展示 / 設計規格 / 設計原則三層範例、字表鍵 split-button.more;瀏覽器實測接縫 primary +1 / 有框型 −1 / text 0、箭頭鈕 sm 28×28 / text 10×28、選單左緣 = 整組左緣、Esc 焦點回箭頭鈕、Tab 先主鈕再箭頭',
      '2026-12-21 世界級對照讀過的一手來源(逐家連結在 split-button.spec.md「世界級對照」與各段):Carbon ComboButton(_combo-button.scss column-gap 1px、主鈕 min-inline-size 160 − 1 − 箭頭寬;index.tsx 選單寬 = 整組寬)、Fluent v9 useSplitButtonStyles(交接處圓角 0、箭頭 border-left-width 0、primary 主鈕右框反白)、Atlassian split-button(divider 1px、交接處圓角 0、只有整組 isDisabled)、Ant compact-item(marginInlineEnd −lineWidth、zIndex 滑過 4 > 聚焦 3 > 平常 2)、Primer ButtonGroup(margin-inline-end −1px、z-index 1)、Polaris ButtonGroup segmented(−p-space-025)、Material 3 SplitButton(Spacing、InnerCornerSize)、shadcn button-group(focus-visible:z-10)、MUI 用 ButtonGroup 組(button-group.md Split button 段)',
    ],
    quoteCoverage,
  }],
  nonTaskPrompts,
}
writeFileSync(process.argv[2], JSON.stringify(draft, null, 2) + '\n')
console.log('sourceAdd', sourceAdd.length, 'coverage', quoteCoverage.length, 'nonTask', nonTaskPrompts.length)
