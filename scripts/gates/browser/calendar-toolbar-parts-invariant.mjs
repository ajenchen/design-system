#!/usr/bin/env node
// @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#A11y 預設 「每一項是工具列的控件,整條工具列只有一個 Tab 停點」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#工具列:標準零件 + 一組預設排法 「- **預設排法 = 拆零件前的長相,不另訂排法**」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#工具列:標準零件 + 一組預設排法 「- **產品自己組 = 傳 `toolbar`**:整列換成產品組的內容,容器照舊由 Calendar 給(一列 sm、子項 `gap-2`、對齊格子區兩緣、貼邊時左右 loose」
// @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#工具列:標準零件 + 一組預設排法 「- **鍵盤 = 工具列的**(2026-12-19 BL-633):工具列容器是 `role="toolbar"`(名稱 `labels.toolbar`,預設「行事曆工具列」),按鍵見 `./calendar.spec.md`「A11y 預設」—— 產品放進來的按鈕、`CalendarToolbarItem` 包的按鈕一樣自動接上,不必另寫。」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「選完就關:分段按一下就完成,換成選單後也一樣」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「只要有任何一項套用著,收合鈕就用跟那一項攤開時同一個按下的樣子」
// @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「- **單選分段(`SegmentedControl`)放在工具列裡**」
/**
 * @gate-contract
 *   保證: Calendar 工具列拆成標準零件之後(BL-137,0.1.0-beta.158;calendar-parts.spec.md「工具列」),不傳 `toolbar` 的預設排法 = 拆之前的長相:
 *         TP1 工具列的直屬子項依序 = 〔nav(今天 / 上一段 / 下一段 三顆鈕;2026-12-10 user 把今天移到 ‹ 左邊)〕〔標題 h2〕〔檢視切換 role=radiogroup(views 幾項就幾顆)〕〔新事件鈕〕
 *             〔末端「…」(平常 hidden;2026-12-04 起 Calendar 一律接上)〕—— 前四項是拆零件前 calendar.tsx 工具列 JSX 的逐字形狀(842eb114),寫死在本閘、不從元件讀;
 *         TP2 用公開零件照文件的預設順序組起來(test-only「工具列零件組成預設排法」)與不傳 `toolbar`(「團隊行事曆:切換日、週、月、議程」)同一組資料:
 *             工具列 DOM(去掉每次產生的 id)逐字相同、每個子項的位置與大小相同(±0.5)—— 文件寫的預設排法就是真正的預設;
 *         TP3 幾何:看得見的子項之間 = 8(gap-2),只有標題 → 下一項 = loose(標題列規則,action-bar.spec.md 第七節「搜尋框 / 標題」間距列)、
 *             導覽區三顆鈕之間 = 8、第一顆鈕左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣(標題撐開中間)、工具列高 = sm 控件高(--field-height-sm)。
 *         窄寬(2026-12-04 D14 乙 + BL-183 延伸;calendar.spec.md「工具列」窄寬那條):行事曆根節點寬逐 1px 縮放(兩種密度;同月「2026年7月」與跨月
 *             「2026年7月至2026年8月」兩種標題;標準密度同月另放寬回來一趟),每一格量:
 *         NW1 標題寬 ≥ 下限(值讀 calendar-geometry.ts `CALENDAR_TITLE_MIN_WIDTH_PX`,不讀元件算出來的 min-inline-size —— 量性質本身,M37);
 *         NW2 沒帶 data-overflowing 時列不溢出(最後一個看得見的子項右緣 ≤ 工具列內容右緣)、標題 → 下一項 = loose;
 *         NW3 階梯順序:① 分段 + 新事件 → ② 下拉鈕 + 新事件 → ③ 下拉鈕 + 「…」(新事件收進去)→ ④ 同 ③ + data-overflowing;其他組合(分段還在、新事件先收)= 紅;
 *         NW4 同寬時同月與跨月同一階(按鈕在第幾階只看工具列寬,與標題長短無關);
 *         NW5 縮與放同寬同一階;
 *         NW6 階 = 由實量各零件寬算出的「最早放得下的那一階」(標題以下限計:導覽 + 欄距 + 下限 + loose + 檢視切換 + 欄距 + 新事件或「…」),
 *             差在門檻 ±1.5px 內不判 —— 標題縮到下限才進下一階、進了就該進;
 *         NW8 下拉鈕:名稱以按鈕上看得到的字開頭(Label in Name);點開的單選選單 = views 的順序、目前那一項 aria-checked;
 *         NW9 「…」點開有「新事件」。
 *         NW13 下拉鈕的寬跟著目前那幾個字(calendar.spec.md「窄寬」):日 / 週 / 月 / 議程各選一次,鈕上只有那一種檢視的字(沒有藏著別的字)、
 *             鈕寬 − 字寬四種都一樣(±0.5;字寬用 Range 另外量,不讀元件算的)。兩種密度。
 *         NW14 同一個寬度換檢視,旁邊的按鈕不跟著收起或跑出來:第二、第三階的門檻往窄 28、往寬 3 逐 1px,四種檢視都在同一階、都沒有溢出;
 *             NW6 的門檻以四種裡最寬的那顆下拉鈕算。
 *         NW15 檢視清單當場增減,工具列在第幾階跟用那份清單重新開頁一樣:元件檢閱器停在日檢視,每 6px 一個寬把清單在「日、週」與四種之間來回換;
 *             按鈕上的字沒變(還是「日」),看尺寸看不出來,要靠重新登記才會重量。
 *         NW16 下拉鈕的選單開著時清單增減:選單照樣開著、換成新的那幾項、焦點還在選單裡;關掉後停在跟重新開頁一樣的那一階,焦點在的地方跟沒換清單時一樣。
 *             按 Esc 關 ×4、選一項關、點外面關、選單開著時改變寬度各一次。
 *         NW17 產品自己接 `useOverflowCollapse`、每次重畫都給新的 `menuWidthOf`:放寬縮窄都停得下來(每個寬重畫 ≤ 10 次)、不會整塊不見、樣子跟給固定函式的一樣。
 *         NW18 整頁放一個行事曆的四則範例,視窗 420、寬鬆密度:「⋯」在外框內距以內、整頁不比視窗寬(最小寬 466 的由來見 calendar.stories.tsx `CalendarScreen`)。
 *         NW12 下拉鈕用滑鼠選一項、用鍵盤選一項:檢視換了、選單收起、焦點回到下拉鈕,再按一下就開(不是先關掉留著的那一份)。
 *         工具列鍵盤(2026-12-19 BL-633;keyboard-model-canonical.md「工具列:整條一站 + ← →」,calendar-parts.spec.md「鍵盤 = 工具列的」):
 *         TB1 工具列容器 role=toolbar、有名稱;
 *         TB2 整條只有一個 Tab 停點(進頁還沒碰過時數工具列裡 tabIndex ≥ 0 的東西 = 1)、在裡面按 Tab 焦點離開工具列、Shift+Tab 回到上次停的那一顆;
 *         TB3 從「今天」連按 → 依序 = 今天 / 上一週 / 下一週 / 日 / 週 / 月 / 議程 / 新事件(分段每一項各一顆,寫死在本閘)、到頭停住;Home / End = 頭 / 尾;
 *         TB4 分段上 ↑ ↓ 在組裡繞(週 ↓ 月 ↑ 週 ↑ 日 ↑ 議程 ↓ 日)、選中的仍是「週」(方向鍵只移焦點)。
 *         NW11 鍵盤焦點來回(2026-12-04 cal2 核對必修 F):焦點在分段選中的那一項(2026-12-19 起從「下一週」按 → 走到,工具列整條一站、Tab 會離開工具列)→ 縮到下拉鈕(焦點跟到下拉鈕)→ 放回寬變回分段,
 *             焦點落在選中的那一項(role=radio、aria-checked)、有焦點框(:focus-visible + outline)、方向鍵會換到別的項目 ——
 *             不是停在 role=group 的外框(看不到框、方向鍵沒反應、Tab 整組跳過)。
 *         產品自己組又決定誰先收(2026-12-05 第 12 項;calendar-parts.spec.md「工具列」收合那條;範例「工具列由產品自己組」= 篩選 CalendarToolbarItem
 *             priority 0、月 / 週切換、「新增任務」CalendarCreateButton 預設 1、CalendarOverflowMenu 固定放匯出與行事曆設定):
 *         PO1-order 逐 1px 縮:收的先後 = 檢視切換換成下拉鈕 → 篩選離開列(量的是列上還畫不畫得出來,不是 hidden 屬性)→「新增任務」收,
 *             收了就不再回到列上;PO1-single 每一格工具列裡只有一顆「…」(BL-244);PO1-menu 篩選收起、新增還在時「…」選單 =
 *             匯出成 .ics / 行事曆設定 / 分隔線 / 篩選(子選單裡有「只看指派給我的」),新增也收起時 = 同上再接「新增任務」(照列上的先後)。
 *             NW8 / NW9 / PO1-menu 讀的一律是「這一次點開、開著的那一份」(openMenuFrom:先關掉 play 留著的選單、等卸載,
 *             點了等鈕 aria-expanded=true 與 data-state=open 的選單;收起動畫中還掛著的不算 —— 2026-12-12 cifix10)。
 *         PO1-mark 收起的篩選打勾後,「…」變成按下的樣子、名稱說出「篩選」;還沒打勾、放寬到篩選回到列上時是平常的樣子(action-bar.spec.md 第七節「收起來的項目有套用中的條件」)。
 *         PR1 同一則把篩選的 priority 換成 2(test-only 量測頁):收的先後跟著變成 檢視切換 → 「新增任務」→ 篩選,且與上面那一則不同。
 *   紅: --selftest 逐一造壞(各自點名的格必須紅):改一處預設排法(新事件搬到檢視切換前面)、子項間距改 12、標題不再撐開、
 *       標題下限被壓成 40、檢視切換多出 40 的左外距(hook 量不到)、下拉選單少一項、「…」選單空了、選完選單不收(NW12)、下拉鈕寬固定(NW13)、判階只看目前那一項的寬(NW14);
 *       收起的產品項仍留在列上(外框 hidden 被行內樣式蓋掉)、「…」選單裡少了收起的篩選、篩選的子選單少了「只看指派給我的」;
 *       收起的篩選套用了、「…」看不出來(PO1-mark);
 *       工具列鍵盤:改前的每顆一站(每顆 tabindex 0、方向鍵不到工具列)→ TB2 / TB3;分段上的 ← → 不到工具列(第一版:分段自己管 ← →)→ TB3;
 *       分段上 ↑ ↓ 不到工具列 → TB4;
 *       另以判定表(純函式 judgeNarrow / judgeFocusRoundtrip / judgeProductCollapse,拿正式量到的資料改一格)證明 NW3 / NW4 / NW5 / NW11 會紅,
 *       以及「改了 priority 收的順序沒跟著變」(PR1)、「篩選比新增晚收」(PO1-order)、「同時兩顆「…」」(PO1-single)、「清單增減了、階沒跟著變」(NW15)會紅。
 *       NW15 修前(清單變了不重新登記)的建置上實跑是紅的(2026-12-30);NW16 在「清單一變就重掛下拉鈕」的建置上實跑是紅的(同日)。
 *       NW11 修前(use-overflow-items.ts 只在焦點「不在」新元素裡才接力)的建置上實跑是紅的(2026-12-04,cal2 報告 (12))。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等工具列與格陣出現);開不起來、
 *       縮放範圍沒走到全部四階、零件寬量不到 = 儀器失效(exit 2)。
 *
 * Run: `node scripts/gates/browser/calendar-toolbar-parts-invariant.mjs [--selftest]`(讀 `<cwd>/storybook-static`)。npm 別名與 CI 只跑 --selftest:
 *   它先跑一趟完整判定當基準(紅 = 產品裁決、逐格印出),全綠才跑對照組 —— 不另跑一次主判定(2026-12-05 BL-261:重跑那一趟 245 秒)。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { build } from 'esbuild'
import { mountHarness, REPO_ROOT } from '../../lib/ds-source-harness.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** 對照組同時開幾個瀏覽器(--lanes=<n>) */
const LANES = lanesFromArgs()
const VIEWPORT = { width: 1280, height: 800 }

const STORY_DEFAULT = 'design-system-components-calendar-展示--team-week-view'
const STORY_INSPECTOR = 'design-system-components-calendar-設計規格--inspector'
/** NW18:整頁放一個行事曆的範例(calendar.stories.tsx `CalendarScreen`);`agenda` = 進去後切到議程(下拉鈕最寬) */
const FRAME_STORIES = [
  { name: '切換檢視,停在議程', story: STORY_DEFAULT, agenda: true },
  { name: '日檢視', story: 'design-system-components-calendar-展示--team-day-view' },
  { name: '議程', story: 'design-system-components-calendar-展示--team-agenda-view' },
  { name: '週檢視還沒開放', story: 'design-system-components-calendar-展示--views-coming-soon' },
]
const STORY_COMPOSED = 'design-system-components-calendar-展示--toolbar-parts-default-composition'
/** 產品自己組的工具列(篩選 + 產品自己的「更多」,新增放在「更多」裡、不畫 DS 的「新事件」;沒有檢視切換):只判 NW1 / NW2 / NW10。
 *  2026-12-04 前這一則也放了 DS 的「新事件」,窄時會跟產品的「更多」同時出現兩顆溢出鈕(cal2 核對 N2;calendar.spec.md「工具列」窄寬條「限制」) */
const STORY_PRODUCT = 'design-system-components-calendar-展示--product-composed-toolbar'
/** 同一則、篩選 priority 換成 2(test-only 量測頁;PR1) */
const STORY_PRODUCT_PRIORITY = 'design-system-components-calendar-展示--product-composed-toolbar-priority-probe'
/** 兩則產品工具列的設定(寫死在本閘、不從元件讀:範例裡寫的 priority 推得出的先後):view = 檢視切換換成下拉鈕、item = 篩選離開列、create = 新增收起 */
const PRODUCT_KINDS = {
  product: { story: STORY_PRODUCT, order: ['view', 'item', 'create'] },
  priority: { story: STORY_PRODUCT_PRIORITY, order: ['view', 'create', 'item'] },
}
const PRODUCT_CREATE = '新增任務'
/** 範例的「…」:固定項目 → 分隔線 → 收起的項目(照列上的先後) */
const PRODUCT_FIXED = ['匯出成 .ics', '行事曆設定']
const PRODUCT_ITEM = '篩選'
const PRODUCT_ITEM_OPTION = '只看指派給我的'

/**
 * 檢視切換(SegmentedControl = Radix ToggleGroup type="single")的 role。照 ARIA,單選的分段切換就是 radiogroup:
 * @radix-ui/react-toggle-group 1.2 起單選輸出 role="radiogroup"(1.2.2 dist/index.mjs:28;1.1.11 是 role="group",那時本閘寫死 group,
 * BL-233 換鎖檔後 team-week-view 30 秒等不到 → CI 47655181678 儀器失效)。工具列自己的程式沒有改,只是 Radix 換了 role。
 */
const VIEW_SWITCH_ROLE = 'radiogroup'
/** 預設排法的直屬子項形狀(拆零件前 842eb114 的形狀;2026-12-10 起「今天」移到 ‹ 左邊,calendar.spec.md「工具列」排法):週檢視、四種檢視全開、有「新事件」;最後一項 = 2026-12-04 起的末端「…」(平常 hidden) */
const EXPECTED_SIGNATURE = [
  'NAV[aria-label=行事曆週導覽](BUTTON{今天},BUTTON[aria-label=上一週],BUTTON[aria-label=下一週])',
  'H2',
  `DIV[aria-label=檢視][role=${VIEW_SWITCH_ROLE}](BUTTON{日},BUTTON{週},BUTTON{月},BUTTON{議程})`,
  'BUTTON{新事件}',
  'BUTTON[aria-label=更多操作][hidden]',
]
const VIEW_NAMES = ['日', '週', '月', '議程']
const CURRENT_VIEW = '週'
/** TB3:預設排法(週檢視)從「今天」連按 → 依序走到的控件 —— 分段每一項各一顆(W3C APG 工具列範例的 radio group);寫死、不從元件讀 */
const EXPECTED_WALK = ['今天', '上一週', '下一週', ...VIEW_NAMES, '新事件']
/** TB4:焦點在「週」上依序按 ↓ ↑ ↑ ↑ ↓ 的落點(到頭繞回) */
const RADIO_KEYS = ['ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown']
const EXPECTED_RADIO_WALK = ['月', '週', '日', '議程', '日']

/** 標題下限的規格值(唯一住處 calendar-geometry.ts;M37:量「標題寬 ≥ 這個值」,不讀元件算出來的 min-inline-size) */
const GEOMETRY_SRC = join(process.cwd(), 'packages/design-system/src/components/Calendar/calendar-geometry.ts')
const FLOOR = Number(readFileSync(GEOMETRY_SRC, 'utf8').match(/CALENDAR_TITLE_MIN_WIDTH_PX\s*=\s*(\d+)/)?.[1])

/** 縮放範圍:行事曆根節點寬(兩種密度都要走到第四階;沒走到 = 儀器失效) */
const SWEEP_WIDE = 820
const SWEEP_NARROW = 330

const MUTANTS = [
  // 工具列鍵盤(TB):window 捕獲階段先攔住方向鍵 = 工具列收不到(React 的處理程式掛在根節點,比 window 的捕獲晚)
  { name: '改前的每顆一站(每顆 tabindex 0、方向鍵不到工具列)', expect: ['TB2', 'TB3'], kbd: true,
    dom: () => {
      // 工具列的 roving 一拿到焦點就重排 tabindex:對照組自己也盯著 tabindex、被改就改回 0,才真的是「每顆一站」
      //(2026-12-19 第一版只在開頭設一次,被 roving 蓋回去,TB2 沒紅 —— 對照組本身失效)
      const bar = document.querySelector('[data-calendar-toolbar]')
      const pin = () => { for (const el of bar?.querySelectorAll('button:not([hidden])') ?? []) if (el.getAttribute('tabindex') !== '0') el.setAttribute('tabindex', '0') }
      pin()
      if (bar) new MutationObserver(pin).observe(bar, { subtree: true, attributes: true, attributeFilter: ['tabindex'] })
      window.addEventListener('keydown', (e) => { if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) e.stopPropagation() }, true)
    } },
  // 不能只拿掉 data-toolbar-radios:工具列換身分時 React 會把它寫回來(2026-12-25 實跑沒紅)
  { name: '分段上的 ← → 不到工具列(第一版:分段自己管 ← →)', expect: ['TB3'], kbd: true,
    dom: () => { window.addEventListener('keydown', (e) => { if (['ArrowRight', 'ArrowLeft'].includes(e.key) && e.target.closest?.('[data-toolbar-radios]')) e.stopPropagation() }, true) } },
  { name: '分段上 ↑ ↓ 不到工具列(沒有在組裡繞)', expect: ['TB4'], kbd: true,
    dom: () => { window.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation() }, true) } },
  { name: '改一處預設排法:新事件搬到檢視切換前面', expect: ['TP1', 'TP2'],
    dom: () => { const bar = document.querySelector('[data-calendar-toolbar]'); const create = [...(bar?.children ?? [])].find((el) => el.textContent?.trim() === '新事件'); const group = bar?.querySelector(':scope > [role="radiogroup"]'); if (create && group) bar.insertBefore(create, group) } },
  { name: '子項間距改 12', expect: ['TP2', 'TP3-gap'],
    css: '[data-calendar-toolbar] { gap: 12px !important; }' },
  { name: '標題不再撐開(右邊的零件沒有靠右)', expect: ['TP2', 'TP3-edge'],
    css: '[data-calendar-toolbar] > h2 { flex: none !important; }' },
  { name: '標題下限被壓成 40(hook 也以 40 計,按鈕晚收)', expect: ['NW1', 'NW6'], narrow: true,
    css: '[data-calendar-title] { min-inline-size: 40px !important; }' },
  { name: '檢視切換多出 40 的左外距(hook 量不到外距 → 該收沒收)', expect: ['NW2'], narrow: true,
    css: '[data-calendar-toolbar] > [role="radiogroup"], [data-calendar-view-menu] { margin-inline-start: 40px !important; }' },
  { name: '拿掉零件的 shrink-0(按鈕可以被擠)', expect: ['NW10'], narrow: true,
    css: '[data-calendar-toolbar] > :not([data-calendar-title]) { flex-shrink: 1 !important; }' },
  { name: '下拉鈕的寬固定、不跟著字(四種檢視一樣寬)', expect: ['NW13'], menuWidth: true,
    css: '[data-calendar-view-menu] { min-width: 120px !important; }' },
  // 元件量不到字寬 = 只剩目前那一項的寬可用:日 / 週 / 月 與議程在不同的寬度收起「新事件」
  { name: '判階只看目前那一項的寬(換檢視時新事件跟著收起、跑出來)', expect: ['NW14'], views: true,
    dom: () => { CanvasRenderingContext2D.prototype.measureText = () => ({ width: 0 }) } },
  { name: '整頁範例沒有最小寬(「⋯」跑出外框)', expect: ['NW18'], frame: true, css: '[data-layout-body]{min-width:0!important}' },
  // 拿每次重畫都不同的東西判斷「選項變了」= 量、重畫、再量,停不下來(拿函式是不是同一個來判斷就是這樣)
  { name: '每次重畫都當成選項變了(重畫停不下來)', expect: ['NW17'], inlineKey: 'String(Math.random())' },
  { name: '下拉選單少一項', expect: ['NW8'], menus: true,
    menuDom: () => { document.querySelector('[role="menu"] [role="menuitemradio"]')?.remove() } },
  { name: '下拉選單選完不收(要按兩次才開)', expect: ['NW12'], menus: true,
    menuDom: () => { document.addEventListener('menu.itemSelect', (e) => e.preventDefault(), true) } },
  { name: '「…」選單空了', expect: ['NW9'], menus: true,
    moreDom: () => { for (const el of document.querySelectorAll('[role="menu"] [role="menuitem"]')) el.remove() } },
  // 用行內樣式:Tailwind 的 [hidden] 在 @layer base 裡是 !important,分層的 !important 勝過後注入的未分層 !important,
  // 用 addStyleTag 注入的那條蓋不掉、對照組等於沒弄壞(2026-12-05 第一次 --selftest 實紅「無」,同日實量:注入後仍 display none、行內後 display flex)
  { name: '收起的產品項仍留在列上(外框的 hidden 被行內樣式蓋掉)', expect: ['PO1-order'], product: true,
    dom: () => { for (const el of document.querySelectorAll('[data-calendar-toolbar-item]')) el.style.setProperty('display', 'flex', 'important') } },
  { name: '「…」裡少了收起的篩選', expect: ['PO1-menu'], productMenu: true,
    moreDom: (name) => { for (const el of document.querySelectorAll('[role="menu"] [role="menuitem"]')) if (el.textContent?.trim() === name) el.remove() } },
  // 子選單那一半也要證明會紅(2026-12-12 cifix10 前沒有這一組:子選單那條只靠「讀到淡出中的選單」才綠,沒人發現它其實沒在量開著的選單)
  { name: '「…」裡篩選的子選單少了「只看指派給我的」', expect: ['PO1-menu'], productMenu: true,
    subDom: (name) => {
      const drop = () => { for (const el of document.querySelectorAll('[role="menuitemcheckbox"]')) if (el.textContent?.trim() === name) el.remove() }
      drop()
      new MutationObserver(drop).observe(document.body, { childList: true, subtree: true })
    } },
  { name: '收起的篩選套用了、「…」看不出來', expect: ['PO1-mark'], productMenu: true,
    markDom: () => {
      const more = document.querySelector('[data-calendar-toolbar-more]')
      const plain = () => { if (more.hasAttribute('aria-pressed')) more.removeAttribute('aria-pressed') }
      plain()
      new MutationObserver(plain).observe(more, { attributes: true })
    } },
]

/** 開著的選單:Radix 內容 data-state=open。收起動畫中還掛著的那一份是 closed(BL-415 起 inert),不算 */
const OPEN_MENU = '[role="menu"][data-state="open"]'

// ── 判定(純函式;--selftest 的判定表直接餵它)────────────────────────────────────────────────

/** 一格的階:0 分段 + 新事件 / 1 下拉鈕 + 新事件 / 2 下拉鈕 + 「…」/ 3 同 2 + data-overflowing;其他 = 'invalid' */
export function stageOf(s) {
  if (s.segmented && !s.menu && s.createVisible && !s.moreVisible && !s.overflowing) return 0
  if (s.menu && !s.segmented && s.createVisible && !s.moreVisible && !s.overflowing) return 1
  if (s.menu && !s.segmented && !s.createVisible && s.moreVisible && !s.overflowing) return 2
  if (s.menu && !s.segmented && !s.createVisible && s.moreVisible && s.overflowing) return 3
  return 'invalid'
}

/** 由實量的零件寬算各階需要的寬(標題以下限計;下拉鈕以最寬的那一種檢視 `widestMenu` 計,不是這一趟選的那一種);量不到任何一種零件寬 → null */
export function requiredWidths(samples, { floor, loose, gap, widestMenu }) {
  const pick = (key) => samples.find((s) => s[key] > 0)?.[key]
  const nav = pick('navW'); const seg = pick('segW'); const menu = widestMenu; const create = pick('createW'); const more = pick('moreW')
  if (![nav, seg, menu, create, more].every((v) => v > 0)) return null
  const head = nav + gap + floor + loose
  return [head + seg + gap + create, head + menu + gap + create, head + menu + gap + more]
}

/** NW13(純函式):buttons = 四種檢視各一顆 { name, text, width, textWidth } */
export function judgeMenuButtons(density, buttons) {
  const rest = buttons.map((b) => b.width - b.textWidth)
  const ok = buttons.length === VIEW_NAMES.length && buttons.every((b) => b.text === b.name && b.textWidth > 0) && Math.max(...rest) - Math.min(...rest) <= 0.5
  return { id: `NW13-menu-width@${density} 下拉鈕寬跟著目前那幾個字`, ok, detail: buttons.map((b) => `${b.name}「${b.text}」鈕 ${b.width.toFixed(1)} 字 ${b.textWidth.toFixed(1)}`).join(';') }
}

/** NW14(純函式):views = 四種檢視在同一組寬度量到的 { name, samples } */
export function judgeViewStages(views) {
  const bad = views[0].samples.flatMap((s, i) => {
    const stages = views.map((v) => stageOf(v.samples[i]))
    return new Set(stages).size > 1 ? [`${s.w}:${views.map((v, k) => `${v.name}${stages[k]}`).join(' ')}`] : []
  })
  const over = views.flatMap((v) => v.samples.filter((s) => !s.overflowing && s.lastRight > s.contentRight + 0.5).map((s) => `${s.w}:${v.name}`))
  const reached = new Set(views[0].samples.map(stageOf))
  return { id: 'NW14-view-switch 同寬換檢視不換階、不溢出', ok: views.length === VIEW_NAMES.length && [1, 2, 3].every((k) => reached.has(k)) && !bad.length && !over.length,
    detail: bad.length || over.length ? `不同階 ${bad.length} 格(${bad.slice(0, 4).join(';')});溢出 ${over.length} 格(${over.slice(0, 4).join(';')})` : `${views[0].samples.length} 個寬 × ${views.length} 種檢視,走到第 ${[...reached].join('、')} 階` }
}

/** NW15(純函式):live / fresh = 每個寬的階 [{ w, few, all }](few = 日、週;all = 四種);live = 當場增減後量到的、fresh = 用那份清單重新開頁量到的 */
export function judgeLiveViews(live, fresh) {
  const bad = live.flatMap((s, i) => ['few', 'all'].filter((k) => s[k] !== fresh[i]?.[k]).map((k) => `${s.w}:${k === 'all' ? '加到四種' : '減到兩種'} 階 ${s[k]}、重開 ${fresh[i]?.[k]}`))
  const differs = fresh.filter((s) => s.few !== s.all).length
  return { id: 'NW15-live-views 檢視清單當場增減 = 重新開頁', ok: live.length > 0 && live.length === fresh.length && differs > 0 && !bad.length,
    detail: bad.length ? `不同 ${bad.length} 格(${bad.slice(0, 4).join(';')})` : `${live.length} 個寬,其中 ${differs} 個寬兩份清單的階不同` }
}

/** NW18(純函式):rows = 每一則 { name, right(「⋯」右緣), edge(外框內距以內的右緣), pageOver(整頁比視窗寬多少) } */
export function judgeFrame(rows) {
  const bad = rows.filter((r) => !(r.right <= r.edge + 0.5) || r.pageOver > 0)
  return { id: 'NW18-frame 整頁範例的最小寬放得下收到底的工具列', ok: rows.length === FRAME_STORIES.length && !bad.length,
    detail: (bad.length ? bad : rows).map((r) => `${r.name}:「⋯」右緣 ${r.right.toFixed(1)}、該在 ${r.edge.toFixed(1)} 以內,整頁多 ${r.pageOver}`).join(';') }
}

/** NW17 的夾具:同一條工具列兩份,一份每次重畫給同一個 `menuWidthOf`、一份每次給新函式;`key` = 新函式那一份的 `menuKey` 怎麼寫(弄壞 = 每次都不同) */
const inlineFnHarness = (key) => `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { useOverflowCollapse } from '@/design-system/hooks/use-overflow-items'
window.__renders = { same: 0, inline: 0 }
const same = () => 90
function Bar({ kind }) {
  window.__renders[kind]++
  const { containerRef, registerItem, registerTrigger, menuIndices } = useOverflowCollapse()
  const ref = registerItem(0, { priority: 1, menuFallback: true, menuWidthOf: kind === 'inline' ? () => 90 : same, menuKey: kind === 'inline' ? ${key} : undefined })
  return <div data-bar={kind} ref={containerRef} role="toolbar" style={{ display: 'flex', gap: 8, width: '100%', minWidth: 0 }}>
    {menuIndices.includes(0) ? <button key="menu" data-form="menu" ref={ref} style={{ flex: 'none', width: 60 }}>日</button> : <div key="full" data-form="full" ref={ref} style={{ flex: 'none', width: 200 }}>日週月議程</div>}
    <button ref={registerItem(1, { priority: 2 })} style={{ flex: 'none', width: 80 }}>新增</button>
    <button ref={registerTrigger()} style={{ flex: 'none', width: 32 }}>…</button>
  </div>
}
class Catch extends React.Component { state = { e: null }; static getDerivedStateFromError(e) { return { e } } render() { return this.state.e ? <p data-crash={this.props.name} /> : this.props.children } }
function App() {
  const [w, setW] = React.useState(600)
  window.__setW = setW
  return <><div style={{ width: w }}><Catch name="same"><Bar kind="same" /></Catch></div><div style={{ width: w }}><Catch name="inline"><Bar kind="inline" /></Catch></div><i data-ready>好</i></>
}
createRoot(document.getElementById('root')).render(<App />)`

/** NW17(純函式):rows = 每個寬 { w, same, inline },各是 { form, renders, crashed } */
export function judgeInlineFn(rows) {
  const bad = rows.filter((r) => r.inline.crashed || r.inline.form !== r.same.form || r.inline.renders > 10)
  return { id: 'NW17-inline-fn 每次重畫都給新的 menuWidthOf 也停得下來', ok: rows.length > 0 && new Set(rows.map((r) => r.same.form)).size === 2 && !bad.length,
    detail: (bad.length ? bad : rows).map((r) => `寬 ${r.w}:${r.inline.crashed ? '整塊不見' : r.inline.form}(固定函式 ${r.same.form})、重畫 ${r.inline.renders} 次`).join(';') }
}

/** NW16(純函式):cases = 選單開著時換清單的每一案 { name, open, focusInMenu, items, wantItems, stage, wantStage, focusInBar, wantFocusInBar } */
export function judgeOpenMenuSwap(cases) {
  const bad = cases.filter((c) => !c.open || !c.focusInMenu || c.items !== c.wantItems || c.stage !== c.wantStage || c.focusInBar !== c.wantFocusInBar)
  return { id: 'NW16-open-menu 選單開著時清單增減:選單與焦點都在,關掉後才重算', ok: cases.length === 7 && !bad.length,
    detail: (bad.length ? bad : cases).map((c) => `${c.name}:選單${c.open ? `開著 ${c.items} 項` : '不見了'}、焦點${c.focusInMenu ? '在選單' : '掉了'};關掉後階 ${c.stage}(重開 ${c.wantStage})、焦點${c.focusInBar ? '在' : '不在'}工具列(沒換清單時${c.wantFocusInBar ? '在' : '不在'})`).join(';') }
}

/**
 * NW11(純函式):m = { before, mid, after, afterArrow },每一個都是當下 document.activeElement 的描述
 * { role, checked, name, inGroup, onMenuButton, focusVisible, outlineStyle, outlineWidth }。
 * 依序:寬時焦點在分段選中的那一項 → 縮到下拉鈕時焦點在下拉鈕 → 放回寬時焦點在選中的那一項且有焦點框 → 方向鍵換到別的項目。
 */
export function judgeFocusRoundtrip(m) {
  const onChecked = (d) => Boolean(d) && d.role === 'radio' && d.checked === 'true' && d.inGroup
  const ring = (d) => Boolean(d) && d.focusVisible && d.outlineStyle !== 'none' && parseFloat(d.outlineWidth) >= 1
  const say = (d) => (d ? `${d.role ?? d.tag}${d.checked ? `[aria-checked=${d.checked}]` : ''}「${d.name}」${d.focusVisible ? ' focus-visible' : ''} outline ${d.outlineStyle} ${d.outlineWidth}` : '(無)')
  const ok = onChecked(m?.before) && Boolean(m?.mid?.onMenuButton) && onChecked(m?.after) && ring(m?.after)
    && Boolean(m?.afterArrow) && m.afterArrow.role === 'radio' && m.afterArrow.inGroup && m.afterArrow.name !== m.after.name
  return { id: 'NW11-focus-roundtrip 分段 → 下拉 → 分段後焦點在選中項、有焦點框、方向鍵會動', ok: Boolean(ok),
    detail: m ? `寬 ${say(m.before)} → 窄 ${say(m.mid)} → 放回 ${say(m.after)} → 按 → ${say(m.afterArrow)}` : '量不到' }
}

/**
 * TB1–TB4(純函式):k = { role, label, tabStops: [名稱…], walk: [起點, 每按一下 → 之後…], home, end, radioWalk: [每按一下 ↑ / ↓ 之後…],
 *   checkedAfter, afterTabInside, afterShiftTab, shiftTabFrom }(名稱 = aria-label 或字)。
 */
export function judgeToolbarKeyboard(k) {
  const say = (xs) => (xs ?? []).join(' → ')
  const walkExpected = [...EXPECTED_WALK, EXPECTED_WALK[EXPECTED_WALK.length - 1]]
  return [
    { id: 'TB1 工具列 role=toolbar、有名稱', ok: Boolean(k) && k.role === 'toolbar' && Boolean(k.label), detail: k ? `role=${k.role} 名稱=${k.label ?? '(無)'}` : '量不到' },
    { id: 'TB2 整條只有一個 Tab 停點、Tab 一下離開、Shift+Tab 回到上次停的那一顆',
      ok: Boolean(k) && k.tabStops.length === 1 && k.afterTabInside === false && k.afterShiftTab === k.shiftTabFrom,
      detail: k ? `停點 ${k.tabStops.length}(${k.tabStops.join('、')});Tab 後${k.afterTabInside ? '仍在工具列裡' : '離開工具列'};Shift+Tab 回到「${k.afterShiftTab}」(上次停「${k.shiftTabFrom}」)` : '量不到' },
    { id: 'TB3 → 依序走過每一顆(分段每一項各一顆)、到頭停住;Home / End = 頭 / 尾',
      ok: Boolean(k) && JSON.stringify(k.walk) === JSON.stringify(walkExpected) && k.home === EXPECTED_WALK[0] && k.end === EXPECTED_WALK[EXPECTED_WALK.length - 1],
      detail: k ? `→ ${say(k.walk)}(應為 ${say(walkExpected)});Home「${k.home}」End「${k.end}」` : '量不到' },
    { id: 'TB4 分段上 ↑ ↓ 在組裡繞、只移焦點',
      ok: Boolean(k) && JSON.stringify(k.radioWalk) === JSON.stringify(EXPECTED_RADIO_WALK) && k.checkedAfter === CURRENT_VIEW,
      detail: k ? `從「${CURRENT_VIEW}」按 ${RADIO_KEYS.map((x) => (x === 'ArrowUp' ? '↑' : '↓')).join(' ')}:${say(k.radioWalk)}(應為 ${say(EXPECTED_RADIO_WALK)});選中「${k.checkedAfter}」` : '量不到' },
  ]
}

/**
 * sweeps: [{ density, title: 'same'|'cross', dir: 'shrink'|'grow', loose, gap, samples: [{ w, contentWidth, titleWidth, titleGap, lastRight, contentRight,
 *   segmented, menu, createVisible, moreVisible, overflowing, navW, segW, menuW, createW, moreW }] }]
 * 回傳 [{ id, ok, detail }];NW4 / NW5 只在對應的另一趟存在時判。
 */
export function judgeNarrow(sweeps, { floor }) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
  const byKey = new Map(sweeps.filter((s) => !s.kind).map((s) => [`${s.density}/${s.title}/${s.dir}`, s]))
  for (const sweep of sweeps) {
    const tag = `${sweep.kind ? `${sweep.kind}/` : ''}${sweep.density}/${sweep.title}/${sweep.dir}`
    const bad = (pred) => sweep.samples.filter(pred).map((s) => s.w)
    const show = (ws) => (ws.length ? `寬 ${ws.slice(0, 6).join(', ')}${ws.length > 6 ? ` …共 ${ws.length} 格` : ''}` : '')
    const floorBad = bad((s) => s.titleWidth < floor - 0.5)
    check(`NW1-floor@${tag}`, floorBad.length === 0, floorBad.length ? `標題 < 下限 ${floor}:${show(floorBad)}` : `${sweep.samples.length} 格`)
    const fitBad = bad((s) => !s.overflowing && s.lastRight > s.contentRight + 0.5)
    check(`NW2-fit@${tag}`, fitBad.length === 0, fitBad.length ? `沒帶 data-overflowing 卻溢出:${show(fitBad)}` : '')
    const gapBad = bad((s) => !s.overflowing && (s.titleGap === null || Math.abs(s.titleGap - sweep.loose) > 0.5))
    check(`NW2-gap@${tag}`, gapBad.length === 0, gapBad.length ? `標題 → 下一項 ≠ loose ${sweep.loose}:${show(gapBad)}` : '')
    // NW10:每顆按鈕寬 = 不受擠時的寬(同一顆在整趟裡量到的最大寬)、內容不超出按鈕(scrollWidth ≤ clientWidth)
    const natural = new Map()
    for (const s of sweep.samples) for (const b of s.buttons ?? []) natural.set(b.key, Math.max(natural.get(b.key) ?? 0, b.width))
    const squeezed = []
    for (const s of sweep.samples) for (const b of s.buttons ?? []) if (b.width < natural.get(b.key) - 0.5 || b.sw > b.cw + 0.5) squeezed.push(`${s.w}:${b.key} ${b.width.toFixed(1)}/${natural.get(b.key).toFixed(1)}${b.sw > b.cw + 0.5 ? ` 內容 ${b.sw}>${b.cw}` : ''}`)
    check(`NW10-no-squeeze@${tag}`, squeezed.length === 0 && natural.size > 0, squeezed.length ? `被擠窄:${squeezed.slice(0, 4).join(';')}${squeezed.length > 4 ? ` …共 ${squeezed.length} 次` : ''}` : `${natural.size} 顆按鈕`)
    if (sweep.kind) continue
    const orderBad = bad((s) => stageOf(s) === 'invalid')
    check(`NW3-order@${tag}`, orderBad.length === 0, orderBad.length ? `階梯順序錯(例:分段還在、新事件先收):${show(orderBad)}` : '')
    const req = requiredWidths(sweep.samples, { floor, loose: sweep.loose, gap: sweep.gap, widestMenu: sweep.widestMenu })
    if (req) {
      const expected = (w) => { const k = req.findIndex((r) => r <= w + 0.5); return k === -1 ? 3 : k }
      const stageBad = bad((s) => stageOf(s) !== expected(s.contentWidth) && Math.min(...req.map((r) => Math.abs(r - s.contentWidth))) > 1.5)
      check(`NW6-stage@${tag}`, stageBad.length === 0, `門檻 ${req.map((r) => r.toFixed(1)).join(' / ')}${stageBad.length ? `;階不對:${show(stageBad)}` : ''}`)
    }
    if (sweep.title === 'cross' && sweep.dir === 'shrink') {
      const same = byKey.get(`${sweep.density}/same/shrink`)
      if (same) {
        const stageAt = new Map(same.samples.map((s) => [s.w, stageOf(s)]))
        const diff = bad((s) => stageAt.has(s.w) && stageAt.get(s.w) !== stageOf(s))
        check(`NW4-title@${sweep.density}`, diff.length === 0, diff.length ? `同寬時同月與跨月不同階:${show(diff)}` : '')
      }
    }
    if (sweep.dir === 'grow') {
      const shrink = byKey.get(`${sweep.density}/${sweep.title}/shrink`)
      if (shrink) {
        const stageAt = new Map(shrink.samples.map((s) => [s.w, stageOf(s)]))
        const diff = bad((s) => stageAt.has(s.w) && stageAt.get(s.w) !== stageOf(s))
        check(`NW5-both-ways@${sweep.density}/${sweep.title}`, diff.length === 0, diff.length ? `縮與放同寬不同階:${show(diff)}` : '')
      }
    }
  }
  return results
}

/** 一趟縮放走到的階(儀器:四階都要走到,否則範圍不對 / 量不到) */
export const stagesReached = (samples) => new Set(samples.map(stageOf))

/**
 * 一趟由寬到窄的縮放裡,三樣東西各自第一次「收」的那一格(view = 檢視切換換成下拉鈕、item = 產品項離開列、create = 新增收起),
 * 依先後排出順序;收了之後又回到列上的(同一趟只縮不放)記在 flips。
 */
export function collapseOrder(samples) {
  const keys = { view: (s) => s.menu, item: (s) => !s.itemVisible, create: (s) => !s.createVisible }
  const first = {}
  const flips = []
  for (const [key, collapsed] of Object.entries(keys)) {
    const at = samples.findIndex(collapsed)
    if (at === -1) continue
    first[key] = at
    const back = samples.slice(at).filter((s) => !collapsed(s)).map((s) => s.w)
    if (back.length) flips.push(`${key} 收了又回來:寬 ${back.slice(0, 4).join(', ')}`)
  }
  const order = Object.keys(first).sort((a, b) => first[a] - first[b] || a.localeCompare(b))
  const ties = order.filter((k, i) => i > 0 && first[k] === first[order[i - 1]])
  return { order, flips, ties, widthAt: Object.fromEntries(Object.entries(first).map(([k, i]) => [k, samples[i].w])) }
}

/**
 * 產品自己組的兩則(PO1 / PR1;純函式):sweeps 裡 kind = 'product'(範例)與 'priority'(篩選 priority 換成 2)各一趟由寬到窄。
 * 期望的先後寫死在 PRODUCT_KINDS(由範例寫的 priority 推得),不從元件讀。
 */
export function judgeProductCollapse(sweeps) {
  const results = []
  const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
  const got = {}
  for (const [kind, { order: expected }] of Object.entries(PRODUCT_KINDS)) {
    const sweep = sweeps.find((s) => s.kind === kind && s.dir === 'shrink')
    if (!sweep) continue
    const o = collapseOrder(sweep.samples)
    got[kind] = o
    const ok = JSON.stringify(o.order) === JSON.stringify(expected) && o.flips.length === 0 && o.ties.length === 0
    const detail = `收的先後 ${o.order.join(' → ') || '(沒有收)'}(應為 ${expected.join(' → ')};各自開始收的寬 ${Object.entries(o.widthAt).map(([k, w]) => `${k} ${w}`).join(' / ')})${o.flips.length ? `;${o.flips.join(';')}` : ''}${o.ties.length ? `;同一格同時收:${o.ties.join(', ')}` : ''}`
    check(kind === 'product' ? 'PO1-order 篩選比新增先收、收了不回到列上' : 'PR1-priority 篩選 priority 換成 2 → 新增先收、篩選後收', ok, detail)
    const moreBad = sweep.samples.filter((s) => s.moreCount !== 1 || !s.moreVisible).map((s) => `${s.w}:${s.moreCount}${s.moreVisible ? '' : '(看不見)'}`)
    check(`PO1-single 工具列只有一顆「…」且常駐@${kind}`, moreBad.length === 0, moreBad.length ? `寬:顆數 ${moreBad.slice(0, 6).join(', ')}${moreBad.length > 6 ? ` …共 ${moreBad.length} 格` : ''}` : `${sweep.samples.length} 格`)
  }
  if (got.product && got.priority) {
    const same = JSON.stringify(got.product.order) === JSON.stringify(got.priority.order)
    check('PR1-changed 換了 priority 收的先後跟著變', !same, `範例 ${got.product.order.join(' → ')} / 量測頁 ${got.priority.order.join(' → ')}`)
  }
  return results
}

// ── 瀏覽器 ────────────────────────────────────────────────────────────────────────────────

/** 讀工具列:直屬子項的形狀、正規化後的 DOM、每個看得見的子項的位置,與格子區兩緣 */
const readToolbar = () => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const region = bar?.nextElementSibling
  if (!bar || !region) return null
  const label = (el) => {
    const attrs = ['aria-label', 'role'].filter((a) => el.hasAttribute(a) && !(a === 'role' && el.tagName === 'BUTTON')).map((a) => `[${a}=${el.getAttribute(a)}]`).join('')
    const text = el.tagName === 'BUTTON' && !el.getAttribute('aria-label') ? `{${el.textContent?.trim()}}` : ''
    return `${el.tagName}${attrs}${text}${el.hidden ? '[hidden]' : ''}`
  }
  const signature = [...bar.children].map((child) => {
    if (child.tagName === 'NAV' || child.getAttribute('role') === 'radiogroup') { // 檢視切換(頁面端函式,讀不到 VIEW_SWITCH_ROLE;同一個值)
      const kids = [...child.querySelectorAll('button')].map(label).join(',')
      return `${label(child)}(${kids})`
    }
    return child.tagName === 'H2' ? 'H2' : label(child)
  })
  // 去掉每次掛載都不同的 id 與指向它們的屬性(useId),其餘逐字比
  const html = bar.outerHTML.replace(/\s(id|for|aria-controls|aria-describedby|aria-labelledby)="[^"]*"/g, '')
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, width: r.width, height: r.height, tag: el.tagName } }
  const visible = [...bar.children].filter((el) => !el.hidden && getComputedStyle(el).display !== 'none')
  const children = visible.map(rect)
  const navButtons = [...(bar.querySelector(':scope > nav')?.querySelectorAll('button') ?? [])].map(rect)
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;height:var(--field-height-sm);width:var(--layout-space-loose)'
  bar.appendChild(probe)
  const sm = probe.getBoundingClientRect().height
  const loose = probe.getBoundingClientRect().width
  probe.remove()
  return { signature, html, children, navButtons, bar: rect(bar), region: rect(region), sm, loose }
}

/** 在頁面裡逐 1px 縮放行事曆根節點寬、每一格等到工具列靜止再量(整趟在一次 evaluate 裡,不來回) */
const sweepInPage = async ({ from, to, createText }) => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const root = bar?.parentElement
  if (!bar || !root) return null
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const createBtn = () => [...bar.children].find((el) => el.tagName === 'BUTTON' && el.textContent?.trim() === createText)
  // 產品項在不在列上:量畫不畫得出來(display 與盒子),不看 hidden 屬性 —— 屬性在、樣式把它蓋掉時仍在列上(M37;對照組「收起的產品項仍留在列上」)
  const onRow = (el) => Boolean(el) && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0
  const read = () => {
    const cs = getComputedStyle(bar)
    const box = bar.getBoundingClientRect()
    const contentLeft = box.left + parseFloat(cs.paddingLeft)
    const contentRight = box.right - parseFloat(cs.paddingRight)
    const shown = (el) => Boolean(el) && !el.hidden && getComputedStyle(el).display !== 'none'
    const visible = [...bar.children].filter(shown)
    const title = bar.querySelector('[data-calendar-title]')
    const next = visible[visible.indexOf(title) + 1]
    const seg = bar.querySelector(':scope > [role="radiogroup"]')
    const menu = bar.querySelector(':scope > [data-calendar-view-menu]')
    const create = createBtn()
    const more = bar.querySelector(':scope > [data-calendar-toolbar-more]')
    const nav = bar.querySelector(':scope > nav')
    const w = (el) => (shown(el) ? el.getBoundingClientRect().width : 0)
    return {
      contentWidth: contentRight - contentLeft,
      contentRight,
      titleText: title?.textContent ?? '',
      titleWidth: title ? title.getBoundingClientRect().width : 0,
      titleGap: title && next ? next.getBoundingClientRect().left - title.getBoundingClientRect().right : null,
      lastRight: Math.max(...visible.map((el) => el.getBoundingClientRect().right)),
      segmented: shown(seg), menu: shown(menu), createVisible: shown(create), moreVisible: shown(more),
      itemVisible: onRow(bar.querySelector(':scope > [data-calendar-toolbar-item]')),
      moreCount: bar.querySelectorAll('[data-calendar-toolbar-more]').length,
      overflowing: bar.hasAttribute('data-overflowing'),
      navW: w(nav), segW: w(seg), menuW: w(menu), createW: w(create), moreW: w(more),
      // NW10:每一顆看得見的按鈕(標題除外;導覽區與分段裡的也算)寬與內容是否超出 —— 整排有沒有溢出是代理(按鈕能被擠時整排永不溢出,M37)
      buttons: [...bar.querySelectorAll('button')].filter((b) => shown(b) && b.closest('[data-calendar-toolbar]') === bar && b.getClientRects().length > 0)
        .map((b) => ({ key: `${b.getAttribute('aria-label') ?? b.textContent?.trim()}${b.hasAttribute('data-calendar-view-menu') ? '#menu' : ''}`, width: b.getBoundingClientRect().width, sw: b.scrollWidth, cw: b.clientWidth })),
    }
  }
  const sig = (s) => [s.segmented, s.menu, s.createVisible, s.moreVisible, s.itemVisible, s.moreCount, s.overflowing, s.titleWidth.toFixed(1), s.lastRight.toFixed(1)].join('|')
  const out = []
  const step = from > to ? -1 : 1
  root.style.flex = 'none'
  for (let w = from; step < 0 ? w >= to : w <= to; w += step) {
    root.style.width = `${w}px`
    await frame(); await frame()
    let prev = sig(read())
    let stable = 0
    for (let i = 0; i < 30 && stable < 2; i++) { await frame(); const now = sig(read()); stable = now === prev ? stable + 1 : 0; prev = now }
    out.push({ w, ...read() })
  }
  const loose = (() => { const p = document.createElement('div'); p.style.cssText = 'position:absolute;width:var(--layout-space-loose)'; bar.appendChild(p); const v = p.getBoundingClientRect().width; p.remove(); return v })()
  const gap = parseFloat(getComputedStyle(bar).columnGap)
  return { samples: out, loose, gap }
}

/** 把行事曆根節點設成某個寬、等工具列靜止(下拉 / 「…」的行為檢查用) */
const setWidthInPage = async (w) => {
  const bar = document.querySelector('[data-calendar-toolbar]')
  const root = bar?.parentElement
  if (!root) return
  root.style.flex = 'none'
  root.style.width = `${w}px`
  for (let i = 0; i < 12; i++) await new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

const near = (a, b) => Math.abs(a - b) <= 0.5

async function main() {
  const STATIC = join(process.cwd(), 'storybook-static')
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
  const storyUrl = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`

  async function open(page, id, { density = 'md', mutant = null, anyBody = false } = {}) {
    await openStory(page, storyUrl(id), {
      // anyBody:議程沒有格子,只等工具列
      waitFor: anyBody ? () => !!document.querySelector('[data-calendar-toolbar] [role="radiogroup"]') : Object.values(PRODUCT_KINDS).some((k) => k.story === id)
        ? () => !!document.querySelector('[data-calendar-toolbar] [data-calendar-title]') && !!document.querySelector('[role="grid"]')
        : () => !!document.querySelector('[data-calendar-toolbar] [role="radiogroup"]') && !!document.querySelector('[role="grid"]'),
      settleFrames: 5, notFound: server.notFound,
      beforeSettle: async (p) => { await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density) },
    })
    if (mutant?.css) await page.addStyleTag({ content: mutant.css })
    if (mutant?.dom) await page.evaluate(mutant.dom)
    if (mutant) await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }

  /**
   * 點開一顆選單觸發鈕,等**這一次打開的那一份**(M37:畫面上有 [role=menu] ≠ 這顆鈕的選單開著)。
   * 為什麼要有(2026-12-12 cifix10,CI run 48819974653 PO1-menu 紅):範例的 play 會把選單留著開 ——「工具列由產品自己組」停在「…」打開
   *(M15:截圖要看得到)。這時再點同一顆鈕 = Radix 觸發鈕切換、把它關掉,讀到的是收起動畫中的那一份:
   * BL-415(20152de1)起它是 inert,焦點進不去、→ 開不出子選單 → 紅;BL-415 之前它不 inert,在正在關的選單上照樣開得出子選單 → 一直是假綠。
   * 做法:還有開著的選單 → 先 Esc 關,等全部卸載(收起中的也算);點下去後等鈕 aria-expanded=true、開著的選單裡有要的項目。
   * 等不到 = 儀器失效(exit 2),不當成產品紅。
   */
  async function openMenuFrom(page, triggerSel, itemSel) {
    const fail = (reason) => { throw new StoryRenderInstrumentError({ storyId: page.url(), kind: 'probe', reason }) }
    for (let i = 0; i < 3 && await page.evaluate((sel) => !!document.querySelector(sel), OPEN_MENU); i++) await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: 5000 }).catch(() => fail('點觸發鈕之前,開著 / 收起中的選單 5 秒內沒有卸載'))
    await page.locator(triggerSel).click()
    await page.waitForFunction(({ triggerSel, openItem }) => document.querySelector(triggerSel)?.getAttribute('aria-expanded') === 'true' && !!document.querySelector(openItem),
      { triggerSel, openItem: `${OPEN_MENU} ${itemSel}` }, { timeout: 5000 }).catch(() => fail(`點了 ${triggerSel},5 秒內沒有「鈕展開 + 開著的選單裡有 ${itemSel}」`))
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }

  async function measure(page, id, mutant) {
    await open(page, id, { mutant })
    return page.evaluate(readToolbar)
  }

  /** 換到跨月的那一週(7/26–8/1):按「下一週」兩次,等標題出現區間連接字 */
  async function toCrossMonth(page) {
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: '下一週' }).click()
    await page.waitForFunction(() => /至/.test(document.querySelector('[data-calendar-title]')?.textContent ?? ''), null, { timeout: 5000 })
  }

  async function sweep(page, { density, title, dir, mutant = null, kind = 'default' }) {
    const product = PRODUCT_KINDS[kind]
    await open(page, product ? product.story : STORY_DEFAULT, { density, mutant })
    if (title === 'cross') await toCrossMonth(page)
    const [from, to] = dir === 'shrink' ? [SWEEP_WIDE, SWEEP_NARROW] : [SWEEP_NARROW, SWEEP_WIDE]
    const got = await page.evaluate(sweepInPage, { from, to, createText: product ? PRODUCT_CREATE : '新事件' })
    if (!got) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `量不到工具列(${density}/${title}/${dir})` })
    const reached = stagesReached(got.samples)
    if (product) {
      // 要走到「能收的都收了仍放不下 → data-overflowing」那一態,NW1 / NW2 / NW10 才量得到最擠的時候、PO1 / PR1 才看得到三樣都收。
      // 對照組不判這一條(同下方預設那一趟的 `&& !mutant`):「拿掉 shrink-0」時按鈕被擠、縮到最窄(SWEEP_NARROW)都不溢出(2026-12-05 實跑)—— 那正是要 NW10 點名的,不是儀器失效
      if (!mutant && !got.samples.some((s) => s.overflowing)) throw new StoryRenderInstrumentError({ storyId: product.story, kind: 'probe', reason: `縮放 ${from}→${to} 沒走到 data-overflowing 那一態` })
      // 產品項與新增在最寬那一格都量得到(量不到 = 範例沒畫出來 / 選擇器錯,不是「已收」)
      const widest = got.samples[dir === 'shrink' ? 0 : got.samples.length - 1]
      if (!widest?.itemVisible || !widest?.createVisible) throw new StoryRenderInstrumentError({ storyId: product.story, kind: 'probe', reason: `最寬那一格量不到產品項或「${PRODUCT_CREATE}」(產品項 ${widest?.itemVisible}、新增 ${widest?.createVisible})` })
      return { density, title, dir, kind, ...got }
    }
    if (![0, 1, 2, 3].every((k) => reached.has(k)) && !mutant) {
      throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `縮放 ${from}→${to} 沒走到全部四階(${density}/${title}/${dir};走到 ${[...reached].join(',')})` })
    }
    const titleSeen = got.samples[0]?.titleText ?? ''
    if ((title === 'cross') !== /至/.test(titleSeen)) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `標題不是要量的那一種(${title}):「${titleSeen}」` })
    return { density, title, dir, ...got, widestMenu: Math.max(...runOnce.menuButtons[density].map((b) => b.width)) }
  }

  /** 分段還在的寬度選一種檢視(選完停在最寬) */
  async function pickView(page, name) {
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    const radio = page.locator('[data-calendar-toolbar] [role="radio"]', { hasText: name })
    await radio.click()
    await page.waitForFunction((n) => document.querySelector('[data-calendar-toolbar] [role="radio"][aria-checked="true"]')?.textContent?.trim() === n, name, { timeout: 5000 })
  }

  /** NW13:四種檢視各選一次,縮到最窄(下拉鈕一定在)量那顆鈕:鈕寬、鈕上全部的字(藏著的也算)、那些字排出來多寬 */
  async function measureMenuButtons(page, { density, mutant = null }) {
    await open(page, STORY_DEFAULT, { density, mutant })
    const out = []
    for (const name of VIEW_NAMES) {
      await pickView(page, name)
      await page.evaluate(setWidthInPage, SWEEP_NARROW)
      const got = await page.evaluate(() => {
        const el = document.querySelector('[data-calendar-toolbar] > [data-calendar-view-menu]')
        if (!el) return null
        const range = document.createRange()
        range.selectNodeContents(el.querySelector('[data-button-label]') ?? el)
        return { text: el.textContent?.trim() ?? '', width: el.getBoundingClientRect().width, textWidth: range.getBoundingClientRect().width }
      })
      if (!got) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: `最窄那一格沒有下拉鈕(${density}/${name})` })
      out.push({ name, ...got })
    }
    return out
  }

  /** NW14:四種檢視各選一次,在第二、第三階的門檻附近逐 1px 縮 */
  async function sweepViews(page, req, mutant = null) {
    await open(page, STORY_DEFAULT, { mutant })
    const out = []
    for (const name of VIEW_NAMES) {
      await pickView(page, name)
      const samples = []
      for (const r of [req[1], req[2]]) samples.push(...(await page.evaluate(sweepInPage, { from: Math.ceil(r) + 3, to: Math.floor(r) - 28, createText: '新事件' })).samples)
      out.push({ name, samples })
    }
    return out
  }

  /** NW15:三趟同一組寬 —— 兩種檢視重開、四種檢視重開、同一頁當場來回換 */
  async function measureLiveViews(page) {
    const FEW = ['day', 'week'], ALL = ['day', 'week', 'month', 'agenda']
    const openWith = async (views) => {
      const args = [...views.map((v, i) => `views[${i}]:${v}`), 'defaultView:day'].join(';')
      await openStory(page, `${storyUrl(STORY_INSPECTOR)}&args=${encodeURIComponent(args)}`, {
        waitFor: () => !!document.querySelector('[data-calendar-toolbar] [data-calendar-title]'), settleFrames: 5, notFound: server.notFound,
      })
    }
    // 整段在頁面裡跑:逐寬設寬(→ 換清單)→ 等連兩格不變 → 讀
    const walk = async (swaps) => {
      const got = await page.evaluate(async ({ storyId, swaps, from, to, step }) => {
        const bar = document.querySelector('[data-calendar-toolbar]')
        const root = bar.parentElement
        const channel = window.__STORYBOOK_ADDONS_CHANNEL__ ?? window.__STORYBOOK_PREVIEW__?.channel
        if (!channel) return { missing: '頁面上沒有 Storybook 頻道' }
        const seen = (el) => Boolean(el && el.getClientRects().length > 0)
        const read = () => ({
          segmented: seen(bar.querySelector(':scope > [role="radiogroup"]')), menu: seen(bar.querySelector(':scope > [data-calendar-view-menu]')),
          createVisible: seen([...bar.children].find((el) => el.tagName === 'BUTTON' && el.textContent?.trim() === '新事件')),
          moreVisible: seen(bar.querySelector(':scope > [data-calendar-toolbar-more]')), overflowing: bar.hasAttribute('data-overflowing'),
        })
        const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
        const settled = async () => {
          await frame(); await frame()
          let last = JSON.stringify(read()); let same = 0
          for (let i = 0; i < 30 && same < 2; i++) { await frame(); const now = JSON.stringify(read()); same = now === last ? same + 1 : 0; last = now }
          return read()
        }
        const swap = async (views) => { channel.emit('updateStoryArgs', { storyId, updatedArgs: { views } }); for (let i = 0; i < 4; i++) await frame() }
        root.style.flex = 'none'
        const out = []
        for (let w = from; w >= to; w -= step) {
          root.style.width = `${w}px`
          const row = { w }
          if (!swaps) row.now = await settled()
          else { await settled(); for (const [key, views] of swaps) { await swap(views); row[key] = await settled() } }
          out.push(row)
        }
        return bar.isConnected ? { out } : { missing: '換清單時整個行事曆重新掛載了,量不到「當場」' }
      }, { storyId: STORY_INSPECTOR, swaps, from: 700, to: 340, step: 6 })
      if (got.missing) throw new StoryRenderInstrumentError({ storyId: STORY_INSPECTOR, kind: 'probe', reason: got.missing })
      return got.out
    }
    await openWith(FEW)
    const few = await walk(null)
    // 接著同一頁當場換:每個寬先加到四種、再減回兩種
    const live = (await walk([['all', ALL], ['few', FEW]])).map((r) => ({ w: r.w, all: stageOf(r.all), few: stageOf(r.few) }))
    await openWith(ALL)
    const all = await walk(null)
    const fresh = few.map((r, i) => ({ w: r.w, few: stageOf(r.now), all: stageOf(all[i].now) }))
    // NW16:下拉鈕開著選單時換清單。兩個寬 —— 減了就放得下並排的、怎麼減都是下拉鈕的 —— 各減一次、加一次
    const both = fresh.find((r) => r.few === 1 && r.all === 1)?.w
    const back = fresh.find((r) => r.few === 0 && r.all === 1)?.w
    const lastFew = fresh.find((r) => r.few === 1 && r.all === 2)?.w
    if (![both, back, lastFew].every((w) => w > 0)) throw new StoryRenderInstrumentError({ storyId: STORY_INSPECTOR, kind: 'probe', reason: `選不出選單開著時的檢查寬(${both}/${back}/${lastFew})` })
    /** 開選單 →(換清單)→(改寬)→ 照 `how` 關掉 → 讀;`to` 不給 = 對照:同一種關法、沒換清單,焦點該在哪裡 */
    const swapWhileOpen = async ({ w, from, to, how, resizeTo }) => {
      await openWith(from)
      await page.evaluate(setWidthInPage, w)
      await openMenuFrom(page, '[data-calendar-toolbar] > [data-calendar-view-menu]', '[role="menuitemradio"]')
      await page.waitForFunction((sel) => Boolean(document.activeElement?.closest(sel)), OPEN_MENU, { timeout: 2000 }).catch(() => null)
      const during = await page.evaluate(async ({ storyId, views, sel, resizeTo }) => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r())) }
        if (views) (window.__STORYBOOK_ADDONS_CHANNEL__ ?? window.__STORYBOOK_PREVIEW__?.channel).emit('updateStoryArgs', { storyId, updatedArgs: { views } })
        await frames(20)
        if (resizeTo) { document.querySelector('[data-calendar-toolbar]').parentElement.style.width = `${resizeTo}px`; await frames(12) }
        const menu = document.querySelector(sel)
        return { open: Boolean(menu), focusInMenu: Boolean(menu?.contains(document.activeElement)), items: menu?.querySelectorAll('[role="menuitemradio"]').length ?? 0 }
      }, { storyId: STORY_INSPECTOR, views: to ?? null, sel: OPEN_MENU, resizeTo })
      if (during.open) {
        if (how === '選一項') await page.locator(`${OPEN_MENU} [role="menuitemradio"]`, { hasText: '週' }).click()
        else if (how === '點外面') await page.mouse.click(VIEWPORT.width - 5, VIEWPORT.height - 5)
        else await page.keyboard.press('Escape')
      }
      await page.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: 3000 }).catch(() => null)
      const at = resizeTo ?? w
      await page.evaluate(setWidthInPage, at) // 寬不變,只等它靜止
      const after = await page.evaluate(() => {
        const bar = document.querySelector('[data-calendar-toolbar]')
        const seen = (el) => Boolean(el && el.getClientRects().length > 0)
        return { focusInBar: bar.contains(document.activeElement), s: {
          segmented: seen(bar.querySelector(':scope > [role="radiogroup"]')), menu: seen(bar.querySelector(':scope > [data-calendar-view-menu]')),
          createVisible: seen([...bar.children].find((el) => el.tagName === 'BUTTON' && el.textContent?.trim() === '新事件')),
          moreVisible: seen(bar.querySelector(':scope > [data-calendar-toolbar-more]')), overflowing: bar.hasAttribute('data-overflowing') } }
      })
      return { ...during, focusInBar: after.focusInBar, stage: stageOf(after.s), at }
    }
    const outside = await swapWhileOpen({ w: back, from: ALL, how: '點外面' })
    const openMenu = []
    for (const c of [
      { w: back, from: ALL, to: FEW, how: 'Esc' }, { w: both, from: ALL, to: FEW, how: 'Esc' }, { w: both, from: FEW, to: ALL, how: 'Esc' }, { w: lastFew, from: FEW, to: ALL, how: 'Esc' },
      { w: back, from: ALL, to: FEW, how: '選一項' }, { w: back, from: ALL, to: FEW, how: '點外面' }, { w: both, from: ALL, to: FEW, how: 'Esc', resizeTo: back },
    ]) {
      const got = await swapWhileOpen(c)
      openMenu.push({ name: `寬 ${c.w}${c.resizeTo ? ` 開著時改成 ${c.resizeTo}` : ''} ${c.to === FEW ? '減到兩種' : '加到四種'}(${c.how}關)`, ...got, wantItems: c.to.length,
        wantStage: fresh.find((r) => r.w === got.at)[c.to === FEW ? 'few' : 'all'], wantFocusInBar: c.how === '點外面' ? outside.focusInBar : true })
    }
    return { live, fresh, openMenu }
  }

  /** NW18:視窗 420(比最小寬窄)、寬鬆密度。切檢視在寬的時候做完再縮 */
  async function measureFrames(page, { mutant = null } = {}) {
    const rows = []
    for (const { name, story, agenda } of FRAME_STORIES) {
      await open(page, story, { density: 'lg', mutant, anyBody: true })
      if (agenda) await page.locator('[data-calendar-toolbar] > [role="radiogroup"] [role="radio"]', { hasText: '議程' }).click()
      await page.setViewportSize({ width: 420, height: VIEWPORT.height })
      const row = await page.evaluate(async () => {
        for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(() => r()))
        const more = document.querySelector('[data-calendar-toolbar-more]'), frame = document.querySelector('[data-layout-body]')
        if (!frame || !more?.getClientRects().length) return null
        return { right: more.getBoundingClientRect().right, edge: frame.getBoundingClientRect().right - parseFloat(getComputedStyle(frame).paddingRight), pageOver: document.documentElement.scrollWidth - innerWidth }
      })
      await page.setViewportSize(VIEWPORT)
      if (!row) throw new StoryRenderInstrumentError({ storyId: story, kind: 'probe', reason: '視窗 420 沒有「⋯」或外框' })
      rows.push({ name, ...row })
    }
    return rows
  }

  /** NW17:用原始碼現編的夾具,放寬縮窄各走一遍 */
  async function measureInlineFn(page, key = "''") {
    const src = join(REPO_ROOT, 'packages/design-system/src')
    const built = await build({ stdin: { contents: inlineFnHarness(key), loader: 'tsx', resolveDir: REPO_ROOT }, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@/design-system': src, '@/lib': join(src, 'lib') } })
    // 弄壞那一趟會整塊不見,掛載本身可能報錯;判定看畫面,掛不起來才是儀器失效
    await mountHarness(page, built.outputFiles[0].text, '[data-ready]').catch(() => null)
    const rows = []
    for (const w of [600, 250, 230, 600, 250]) {
      const row = await page.evaluate(async (w) => {
        if (!window.__setW) return null
        window.__renders.same = window.__renders.inline = 0
        window.__setW(w)
        for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(() => r()))
        const of = (kind) => ({ form: document.querySelector(`[data-bar="${kind}"] > [data-form]`)?.dataset.form ?? null, renders: window.__renders[kind], crashed: Boolean(document.querySelector(`[data-crash="${kind}"]`)) })
        return { w, same: of('same'), inline: of('inline') }
      }, w)
      if (!row) throw new StoryRenderInstrumentError({ storyId: '(NW17 夾具)', kind: 'probe', reason: '夾具沒掛起來' })
      rows.push(row)
    }
    return rows
  }

  /** NW8 / NW9:實量的門檻中間各取一個寬,點開下拉鈕 / 「…」 */
  async function checkMenus(page, req, mutant) {
    const results = []
    const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
    await open(page, STORY_DEFAULT)
    await page.evaluate(setWidthInPage, Math.floor((req[0] + req[1]) / 2))
    const menuBtn = page.locator('[data-calendar-toolbar] > [data-calendar-view-menu]')
    if (await menuBtn.count() !== 1) { check('NW8-menu 第二階是下拉鈕', false, '量到的第二階寬沒有下拉鈕'); return results }
    const visibleText = (await menuBtn.textContent() ?? '').trim()
    const name = (await menuBtn.getAttribute('aria-label')) ?? ''
    await openMenuFrom(page, '[data-calendar-toolbar] > [data-calendar-view-menu]', '[role="menuitemradio"]')
    if (mutant?.menuDom) await page.evaluate(mutant.menuDom)
    const items = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} [role="menuitemradio"]`)].map((el) => ({ name: el.textContent?.trim() ?? '', checked: el.getAttribute('aria-checked') })), OPEN_MENU)
    check('NW8-menu 下拉鈕名稱以看得到的字開頭、選單 = views 順序、目前那一項打勾',
      visibleText === CURRENT_VIEW && name.startsWith(visibleText) && JSON.stringify(items.map((i) => i.name)) === JSON.stringify(VIEW_NAMES) && items.filter((i) => i.checked === 'true').map((i) => i.name).join() === CURRENT_VIEW,
      `按鈕字「${visibleText}」名稱「${name}」;選單 ${items.map((i) => `${i.name}${i.checked === 'true' ? '✓' : ''}`).join(' / ')}`)
    // 真的滑鼠 / 鍵盤:按鈕只按一下(openMenuFrom 會先把留著的選單關掉,量不到這一種)
    const pressTrigger = async () => { const b = await menuBtn.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
    const settled = async (open) => page.waitForFunction(({ sel, open }) => Boolean(document.querySelector(sel)) === open, { sel: OPEN_MENU, open }, { timeout: 2000 }).then(() => true, () => false)
    const picks = []
    for (const [how, target] of [['滑鼠', '月'], ['鍵盤', '日']]) {
      if (how === '滑鼠') await page.locator(`${OPEN_MENU} [role="menuitemradio"]`, { hasText: target }).click()
      else { await page.keyboard.press('Home'); await page.keyboard.press('Enter') }
      const closed = await settled(false)
      const now = await menuBtn.evaluate((el) => ({ label: el.getAttribute('aria-label') ?? '', focused: el === document.activeElement }))
      await pressTrigger()
      picks.push({ how, ok: closed && now.label.startsWith(target) && now.focused && await settled(true), detail: `${how}選「${target}」:選單${closed ? '收起' : '還開著'}、鈕「${now.label}」、焦點${now.focused ? '在' : '不在'}鈕上` })
      if (!picks.at(-1).ok) break
    }
    check('NW12 下拉選完就收、再按一下就開', picks.length === 2 && picks.every((p) => p.ok), picks.map((p) => p.detail).join(';'))
    for (let i = 0; i < 2 && !(await page.evaluate((sel) => !document.querySelector(sel), OPEN_MENU)); i++) await page.keyboard.press('Escape')
    await page.evaluate(setWidthInPage, Math.floor((req[1] + req[2]) / 2))
    const more = page.locator('[data-calendar-toolbar] > [data-calendar-toolbar-more]')
    if (!(await more.isVisible())) { check('NW9-more 「…」裡有新事件', false, '量到的第三階寬沒有出現「…」'); return results }
    // NW8 剛按 Esc 關掉的下拉選單可能還在收起動畫中:openMenuFrom 等它卸載才點「…」,讀的只是開著的那一份
    await openMenuFrom(page, '[data-calendar-toolbar] > [data-calendar-toolbar-more]', '[role="menuitem"]')
    if (mutant?.moreDom) await page.evaluate(mutant.moreDom)
    const moreItems = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} [role="menuitem"]`)].map((el) => el.textContent?.trim() ?? ''), OPEN_MENU)
    check('NW9-more 「…」裡有新事件', moreItems.includes('新事件'), `選單 ${moreItems.join(' / ') || '(空)'}`)
    await page.keyboard.press('Escape')
    return results
  }

  /**
   * PO1-menu:由範例那一趟實量的寬挑兩個寬 —— 篩選收起、新增還在(兩者開始收的寬中間)與兩者都收起(新增開始收的寬再窄 20、但不到最窄),
   * 點開「…」讀選單(項目字與分隔線,照畫面順序);第一個寬另開篩選的子選單,看得到同一份選項。
   */
  async function checkProductMenu(page, productSweep, mutant) {
    const results = []
    const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
    const { widthAt } = collapseOrder(productSweep.samples)
    if (!(widthAt.item > 0 && widthAt.create > 0)) { check('PO1-menu 量得到篩選與新增各自收起的寬', false, JSON.stringify(widthAt)); return results }
    // 讀開著的那一份(收起動畫中還掛著的不算;OPEN_MENU)
    const readMenu = (sel) => {
      const menu = document.querySelector(sel)
      return menu ? [...menu.querySelectorAll('[role="menuitem"], [role="separator"]')].map((el) => (el.getAttribute('role') === 'separator' ? '—' : el.textContent?.trim() ?? '')) : null
    }
    const cases = [
      { w: Math.floor((widthAt.item + widthAt.create) / 2), expect: [...PRODUCT_FIXED, '—', PRODUCT_ITEM], sub: true },
      { w: Math.max(SWEEP_NARROW, widthAt.create - 20), expect: [...PRODUCT_FIXED, '—', PRODUCT_ITEM, PRODUCT_CREATE], sub: false },
    ]
    for (const c of cases) {
      await open(page, STORY_PRODUCT)
      await page.evaluate(setWidthInPage, c.w)
      // 範例的 play 停在「…」打開:openMenuFrom 先關掉它、等卸載,再點開「這一次」的「…」(不讀收起中的那一份)
      await openMenuFrom(page, '[data-calendar-toolbar] [data-calendar-toolbar-more]', '[role="menuitem"]')
      if (mutant?.moreDom) await page.evaluate(mutant.moreDom, PRODUCT_ITEM)
      const items = await page.evaluate(readMenu, OPEN_MENU)
      let subDetail = ''
      let subOk = true
      if (c.sub && items?.includes(PRODUCT_ITEM)) {
        if (mutant?.subDom) await page.evaluate(mutant.subDom, PRODUCT_ITEM_OPTION)
        await page.locator(OPEN_MENU).first().getByRole('menuitem', { name: PRODUCT_ITEM }).focus()
        await page.keyboard.press('ArrowRight')
        subOk = Boolean(await page.waitForFunction(({ sel, name }) => [...document.querySelectorAll(`${sel} [role="menuitemcheckbox"]`)].some((el) => el.textContent?.trim() === name), { sel: OPEN_MENU, name: PRODUCT_ITEM_OPTION }, { timeout: 3000 }).catch(() => null))
        subDetail = `;子選單${subOk ? `有「${PRODUCT_ITEM_OPTION}」` : `沒有「${PRODUCT_ITEM_OPTION}」`}`
        if (subOk) results.push(await checkAppliedMark(page, mutant))
        await page.keyboard.press('Escape')
      }
      await page.keyboard.press('Escape')
      check(`PO1-menu 寬 ${c.w}「…」= 固定項目 → 分隔線 → 收起的項目(照列上的先後)`,
        JSON.stringify(items) === JSON.stringify(c.expect) && subOk,
        `實得 ${items ? items.join(' / ') : '(選單沒開)'};應為 ${c.expect.join(' / ')}${subDetail}`)
    }
    return results
  }

  /** PO1-mark:子選單開著時打勾 → 「…」看得出已套用;放寬到篩選回到列上 → 平常的樣子 */
  async function checkAppliedMark(page, mutant) {
    if (mutant?.markDom) await page.evaluate(mutant.markDom)
    const read = () => page.evaluate(() => {
      const more = document.querySelector('[data-calendar-toolbar-more]')
      return `${more?.getAttribute('aria-label')}|${more?.getAttribute('aria-pressed')}`
    })
    const until = async (want) => { await page.waitForFunction((w) => {
      const more = document.querySelector('[data-calendar-toolbar-more]')
      return `${more?.getAttribute('aria-label')}|${more?.getAttribute('aria-pressed')}` === w
    }, want, { timeout: 3000 }).catch(() => null); return read() }
    const PLAIN = '更多操作|null', MARKED = `更多操作(已套用:${PRODUCT_ITEM})|true`
    const before = await read()
    await page.locator(OPEN_MENU).getByRole('menuitemcheckbox', { name: PRODUCT_ITEM_OPTION }).focus()
    await page.keyboard.press('Enter')
    const applied = await until(MARKED)
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    const back = await until(PLAIN)
    return { id: 'PO1-mark 收起的篩選打勾後「…」看得出已套用,回到列上就恢復', ok: before === PLAIN && applied === MARKED && back === PLAIN, detail: `打勾前 ${before}、打勾後 ${applied}、放寬後 ${back}` }
  }

  /** NW11:鍵盤焦點來回。等「條件成立」而不是固定睡(M32 第四問):每一步最多等 3 秒,等不到就照當下的焦點判 */
  async function measureFocusRoundtrip(page, req) {
    const describe = () => {
      const a = document.activeElement
      if (!a || a === document.body) return { tag: 'BODY', role: null, checked: null, name: '', inGroup: false, onMenuButton: false, focusVisible: false, outlineStyle: 'none', outlineWidth: '0px' }
      const cs = getComputedStyle(a)
      return {
        tag: a.tagName, role: a.getAttribute('role'), checked: a.getAttribute('aria-checked'), name: a.textContent?.trim() ?? '',
        inGroup: Boolean(a.closest('[data-calendar-toolbar] > [role="radiogroup"]')) && a.getAttribute('role') !== 'radiogroup',
        onMenuButton: Boolean(a.closest('[data-calendar-toolbar] > [data-calendar-view-menu]')),
        focusVisible: a.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth,
      }
    }
    const waitFor = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 3000 }).catch(() => null)
    await open(page, STORY_DEFAULT)
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    // 2026-12-19 起工具列整條一站(TB):從「下一週」按 → 走到分段選中的那一項(Tab 會離開工具列)
    await page.getByRole('button', { name: '下一週' }).focus()
    for (let i = 0; i < VIEW_NAMES.length + 1; i++) {
      if (await page.evaluate(() => document.activeElement?.getAttribute('role') === 'radio' && document.activeElement.getAttribute('aria-checked') === 'true')) break
      await page.keyboard.press('ArrowRight')
    }
    await waitFor(() => document.activeElement?.getAttribute('role') === 'radio')
    const before = await page.evaluate(describe)
    await page.evaluate(setWidthInPage, Math.floor((req[0] + req[1]) / 2))
    await waitFor(() => Boolean(document.activeElement?.closest('[data-calendar-view-menu]')))
    const mid = await page.evaluate(describe)
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    await waitFor(() => document.activeElement?.getAttribute('role') === 'radio')
    const after = await page.evaluate(describe)
    await page.keyboard.press('ArrowRight')
    await waitFor((name) => document.activeElement?.getAttribute('role') === 'radio' && document.activeElement.textContent?.trim() !== name, after.name)
    const afterArrow = await page.evaluate(describe)
    return { before, mid, after, afterArrow }
  }

  /** TB:工具列鍵盤。進頁還沒碰過時先數停點,再從「今天」走 → / Home / End、在「週」上走 ↑ ↓、最後 Tab 出去再 Shift+Tab 回來 */
  async function measureToolbarKeyboard(page, mutant) {
    await open(page, STORY_DEFAULT, { mutant })
    await page.evaluate(setWidthInPage, SWEEP_WIDE)
    const nameOf = () => {
      const a = document.activeElement
      return a ? (a.getAttribute('aria-label') || a.textContent?.trim() || a.tagName) : '(無)'
    }
    const head = await page.evaluate(() => {
      const bar = document.querySelector('[data-calendar-toolbar]')
      if (!bar) return null
      const stops = [...bar.querySelectorAll('*')].filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0 && !el.closest('[hidden], [inert]'))
      return { role: bar.getAttribute('role'), label: bar.getAttribute('aria-label'), tabStops: stops.map((el) => el.getAttribute('aria-label') || el.textContent?.trim() || el.tagName) }
    })
    if (!head) return null
    const press = async (key) => { await page.keyboard.press(key); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); return page.evaluate(nameOf) }
    await page.getByRole('button', { name: EXPECTED_WALK[0], exact: true }).focus()
    const walk = [await page.evaluate(nameOf)]
    for (let i = 0; i < EXPECTED_WALK.length; i++) walk.push(await press('ArrowRight'))
    const home = await press('Home')
    const end = await press('End')
    await press('Home')
    for (let i = 0; i < 20 && (await page.evaluate(nameOf)) !== CURRENT_VIEW; i++) await press('ArrowRight')
    const radioWalk = []
    for (const key of RADIO_KEYS) radioWalk.push(await press(key))
    const checkedAfter = await page.evaluate(() => document.querySelector('[data-calendar-toolbar] [role="radio"][aria-checked="true"]')?.textContent?.trim() ?? '(無)')
    const shiftTabFrom = await page.evaluate(nameOf)
    await page.keyboard.press('Tab')
    const afterTabInside = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-calendar-toolbar]')))
    const afterShiftTab = await press('Shift+Tab')
    return { ...head, walk, home, end, radioWalk, checkedAfter, shiftTabFrom, afterTabInside, afterShiftTab }
  }

  async function runOnce(page, mutant) {
    const results = []
    const check = (id, ok, detail = '') => results.push({ id, ok: Boolean(ok), detail })
    let sweeps = []
    if (!mutant || mutant.kbd) {
      results.push(...judgeToolbarKeyboard(await measureToolbarKeyboard(page, mutant)))
      if (mutant) return { results, sweeps }
    }
    if (!mutant || (!mutant.narrow && !mutant.menus && !mutant.product && !mutant.productMenu && !mutant.menuWidth && !mutant.views && !mutant.inlineKey && !mutant.frame)) {
      const def = await measure(page, STORY_DEFAULT, mutant)
      const composed = await measure(page, STORY_COMPOSED, null)
      if (!def || !composed) throw new StoryRenderInstrumentError({ storyId: def ? STORY_COMPOSED : STORY_DEFAULT, kind: 'probe', reason: `量不到工具列或格子區(預設 ${Boolean(def)}、零件組 ${Boolean(composed)})` })
      check('TP1 預設排法 = 拆零件前的形狀(+ 末端「…」)', JSON.stringify(def.signature) === JSON.stringify(EXPECTED_SIGNATURE), `實得 ${def.signature.join(' · ')}`)
      check('TP2 零件組的預設排法 DOM 與不傳 toolbar 逐字相同', def.html === composed.html, def.html === composed.html ? '' : `長度 ${def.html.length} / ${composed.html.length}`)
      const samePlace = def.children.length === composed.children.length && def.children.every((c, i) => ['left', 'right', 'top', 'width', 'height'].every((k) => near(c[k], composed.children[i][k])))
      check('TP2 零件組的每個子項位置與大小相同', samePlace, samePlace ? '' : `預設 ${JSON.stringify(def.children.map((c) => [c.left, c.width]))} / 零件組 ${JSON.stringify(composed.children.map((c) => [c.left, c.width]))}`)
      const gaps = def.children.slice(1).map((c, i) => ({ after: def.children[i].tag, g: c.left - def.children[i].right }))
      const navGaps = def.navButtons.slice(1).map((c, i) => c.left - def.navButtons[i].right)
      check('TP3-gap 子項之間 = 8(標題 → 下一項 = loose)、導覽區三顆鈕之間 = 8',
        gaps.length > 0 && gaps.every(({ after, g }) => near(g, after === 'H2' ? def.loose : 8)) && navGaps.length === 2 && navGaps.every((g) => near(g, 8)),
        `子項 ${gaps.map(({ after, g }) => `${after}→${g.toFixed(2)}`).join(', ')}(loose ${def.loose});導覽 ${navGaps.map((g) => g.toFixed(2)).join(', ')}`)
      const first = def.children[0]
      const last = def.children[def.children.length - 1]
      check('TP3-edge 第一顆左緣 = 格子區左緣、最後一顆右緣 = 格子區右緣', near(first.left, def.region.left) && near(last.right, def.region.right), `左 ${first.left} / ${def.region.left};右 ${last.right} / ${def.region.right}`)
      check('TP3-height 工具列高 = sm 控件高', near(def.bar.height, def.sm), `${def.bar.height} / ${def.sm}`)
    }
    if (!mutant) {
      runOnce.menuButtons = {}
      for (const density of ['md', 'lg']) {
        runOnce.menuButtons[density] = await measureMenuButtons(page, { density })
        results.push(judgeMenuButtons(density, runOnce.menuButtons[density]))
        // 每一階的門檻都由中文字寬算出來(BL-276):中文不是真的中文字型畫的就不判
        const font = await probeCjkFont(page)
        if (!font.ok) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: describeCjkFont(font) })
        sweeps.push(await sweep(page, { density, title: 'same', dir: 'shrink' }))
        sweeps.push(await sweep(page, { density, title: 'cross', dir: 'shrink' }))
      }
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'grow' }))
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', kind: 'product' }))
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', kind: 'priority' }))
    } else if (mutant.product) {
      for (const kind of Object.keys(PRODUCT_KINDS)) sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', mutant, kind }))
    } else if (mutant.narrow) {
      sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', mutant }))
      if (mutant.expect.includes('NW10')) sweeps.push(await sweep(page, { density: 'md', title: 'same', dir: 'shrink', mutant, kind: 'product' }))
    }
    if (mutant?.frame) results.push(judgeFrame(await measureFrames(page, { mutant })))
    if (mutant?.inlineKey) results.push(judgeInlineFn(await measureInlineFn(page, mutant.inlineKey)))
    if (mutant?.menuWidth) results.push(judgeMenuButtons('md', await measureMenuButtons(page, { density: 'md', mutant })))
    if (mutant?.views) results.push(judgeViewStages(await sweepViews(page, runOnce.req, mutant)))
    results.push(...judgeNarrow(sweeps, { floor: FLOOR }))
    if (!mutant || mutant.product) results.push(...judgeProductCollapse(sweeps))
    if (!mutant || mutant.productMenu) {
      const productSweep = sweeps.find((s) => s.kind === 'product') ?? runOnce.baseProductSweep
      if (!productSweep) throw new StoryRenderInstrumentError({ storyId: STORY_PRODUCT, kind: 'probe', reason: '沒有產品那一趟的量測,選不出「…」的檢查寬' })
      results.push(...await checkProductMenu(page, productSweep, mutant))
    }
    if (!mutant || mutant.menus) {
      const base = sweeps.find((s) => !s.kind && s.density === 'md' && s.title === 'same' && s.dir === 'shrink') ?? runOnce.baseSweep
      const req = base && requiredWidths(base.samples, { floor: FLOOR, loose: base.loose, gap: base.gap, widestMenu: base.widestMenu })
      if (!req) throw new StoryRenderInstrumentError({ storyId: STORY_DEFAULT, kind: 'probe', reason: '量不到各階零件寬,無法選下拉 / 「…」的檢查寬' })
      results.push(...await checkMenus(page, req, mutant))
      if (!mutant) {
        runOnce.req = req
        results.push(judgeViewStages(await sweepViews(page, req)))
        runOnce.liveViews = await measureLiveViews(page)
        results.push(judgeLiveViews(runOnce.liveViews.live, runOnce.liveViews.fresh))
        results.push(judgeOpenMenuSwap(runOnce.liveViews.openMenu))
        results.push(judgeInlineFn(await measureInlineFn(page)))
        results.push(judgeFrame(await measureFrames(page)))
        runOnce.focusRoundtrip = await measureFocusRoundtrip(page, req)
        results.push(judgeFocusRoundtrip(runOnce.focusRoundtrip))
      }
    }
    if (!mutant) runOnce.baseSweep = sweeps.find((s) => !s.kind && s.density === 'md' && s.title === 'same' && s.dir === 'shrink')
    if (!mutant) runOnce.baseProductSweep = sweeps.find((s) => s.kind === 'product')
    return { results, sweeps }
  }

  /** 判定表:拿正式量到的資料改一格,證明 NW3 / NW4 / NW5 會紅(純函式,不開瀏覽器) */
  function judgeTable(sweeps) {
    const clone = (x) => JSON.parse(JSON.stringify(x))
    const base = sweeps.find((s) => !s.kind && s.density === 'md' && s.title === 'same' && s.dir === 'shrink')
    const at = (sweep, stage) => sweep.samples.find((s) => stageOf(s) === stage)
    const rows = []
    {
      const s = clone(base); const x = at(s, 1); Object.assign(x, { segmented: true, menu: false, createVisible: false, moreVisible: true })
      rows.push({ name: '判定表:分段還在、新事件先收', sweeps: [s], expect: 'NW3' })
    }
    {
      const same = clone(base); const cross = clone(base); cross.title = 'cross'
      const x = at(cross, 1); Object.assign(x, { segmented: true, menu: false })
      rows.push({ name: '判定表:同寬時跨月比同月早一階', sweeps: [same, cross], expect: 'NW4' })
    }
    {
      const shrink = clone(base); const grow = clone(base); grow.dir = 'grow'
      const x = at(grow, 2); Object.assign(x, { createVisible: true, moreVisible: false })
      rows.push({ name: '判定表:放寬回來同寬時停在不同階', sweeps: [shrink, grow], expect: 'NW5' })
    }
    // 產品自己組(PO1 / PR1):拿兩則實量的那一趟改
    const product = sweeps.find((s) => s.kind === 'product')
    const priority = sweeps.find((s) => s.kind === 'priority')
    {
      const p = clone(product); const q = clone(product); q.kind = 'priority'
      rows.push({ name: '判定表:改了 priority 收的順序沒跟著變', sweeps: [p, q], expect: 'PR1', judge: judgeProductCollapse })
    }
    {
      const p = clone(priority); p.kind = 'product'; const q = clone(priority)
      rows.push({ name: '判定表:篩選比新增晚收(範例的先後反了)', sweeps: [p, q], expect: 'PO1-order', judge: judgeProductCollapse })
    }
    {
      const p = clone(product); const q = clone(priority)
      const x = p.samples.find((s) => !s.createVisible); x.moreCount = 2
      rows.push({ name: '判定表:新增收起時同時兩顆「…」', sweeps: [p, q], expect: 'PO1-single', judge: judgeProductCollapse })
    }
    const judged = rows.map((row) => {
      const red = (row.judge ? row.judge(row.sweeps) : judgeNarrow(row.sweeps, { floor: FLOOR })).filter((r) => !r.ok).map((r) => r.id)
      return { name: row.name, expect: [row.expect], caught: red.some((id) => id.startsWith(row.expect)), red }
    })
    {
      // 修前的實況(cal2 核對探針 B2):放回寬時焦點停在 role=group 的外框、沒有焦點框、方向鍵沒反應
      const m = clone(runOnce.focusRoundtrip)
      m.after = { ...m.after, role: 'group', checked: null, name: m.before.name, inGroup: false, focusVisible: false, outlineStyle: 'none', outlineWidth: '0px' }
      m.afterArrow = { ...m.after }
      const r = judgeFocusRoundtrip(m)
      judged.push({ name: '判定表:換回分段後焦點停在外框', expect: ['NW11'], caught: !r.ok, red: r.ok ? [] : [r.id] })
    }
    {
      // 修前的實況:加了檢視,階還停在只有兩種時的那一階
      const { live, fresh } = clone(runOnce.liveViews)
      const r = judgeLiveViews(live.map((s, i) => ({ ...s, all: fresh[i].few })), fresh)
      judged.push({ name: '判定表:清單增減了、階沒跟著變', expect: ['NW15'], caught: !r.ok, red: r.ok ? [] : [r.id] })
      // 第一版修法的實況:清單一變就重掛下拉鈕,選單被關掉、焦點掉到日期格
      const o = judgeOpenMenuSwap(clone(runOnce.liveViews.openMenu).map((c) => ({ ...c, open: false, focusInMenu: false, items: 0, focusInBar: false })))
      judged.push({ name: '判定表:選單開著時清單一變就被關掉', expect: ['NW16'], caught: !o.ok, red: o.ok ? [] : [o.id] })
    }
    return judged
  }

  let instrumentFailure = null
  let fail = 0
  let missed = 0
  try {
    if (!(FLOOR > 0)) throw new StoryRenderInstrumentError({ storyId: '(calendar-geometry.ts)', kind: 'probe', reason: '讀不到 CALENDAR_TITLE_MIN_WIDTH_PX' })
    const browser = await launchBrowser()
    try {
      // 沙箱參數(--single-process)下一個 browser 只能開一個 context:整支只開一頁,每一趟換 story 時導覽(注入的樣式 / 監聽隨導覽清掉)
      const page = await browser.newPage({ viewport: VIEWPORT })
      const { results: base, sweeps } = await runOnce(page, null)
      for (const r of base) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.detail ? ` | ${r.detail}` : ''}`)
      fail = base.filter((r) => !r.ok).length
      if (SELFTEST) {
        // 基準 = 一趟完整判定(npm 別名與 CI 只跑 --selftest,2026-12-05 BL-261):基準紅就是產品裁決,上面已逐格印出紅在哪
        if (fail) console.log(`\n✗ 現行原始碼(selftest 基準 = 一趟完整判定)有 ${fail} 格紅 —— 這是產品裁決;對照組不跑`)
        else {
          // 每條 lane 一個自己的瀏覽器(同一個瀏覽器只開得了一個 context);基準那一個先關掉。結果照 MUTANTS 順序印
          await browser.close()
          const judgeMutant = ({ results: res }, mutant) => {
            const red = res.filter((r) => !r.ok).map((r) => r.id)
            const caught = mutant.expect.every((prefix) => red.some((id) => id.startsWith(prefix)))
            console.log(`${caught ? '✓' : '✗'} 對照組「${mutant.name}」${caught ? `點名 ${mutant.expect.join(' / ')}` : `沒有全部點名(應紅 ${mutant.expect.join(' / ')},實紅 ${red.join(' / ') || '無'})`}`)
            if (!caught) missed++
          }
          await runLanes({
            items: MUTANTS, lanes: LANES, onResult: judgeMutant, run: (mutant, lane) => runOnce(lane.page, mutant),
            ...pageLanes({ launch: launchBrowser, openPage: (b) => b.newPage({ viewport: VIEWPORT }) }),
          })
          for (const row of (runOnce.tableRows = judgeTable(sweeps))) {
            console.log(`${row.caught ? '✓' : '✗'} 對照組「${row.name}」${row.caught ? `點名 ${row.expect.join(' / ')}` : `沒有點名(實紅 ${row.red.join(' / ') || '無'})`}`)
            if (!row.caught) missed++
          }
        }
      }
    } finally {
      await browser.close()
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) { report404(); throw error }
    instrumentFailure = error
  } finally {
    await server.stop()
  }

  if (instrumentFailure) {
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${instrumentFailure.message}`)
    report404()
    process.exit(2)
  }
  if (SELFTEST) {
    if (fail) report404()
    if (fail || missed) { console.log(`\n✗ selftest:${fail ? `現行原始碼有 ${fail} 格紅(產品裁決)` : `${missed} 個對照組沒被抓到`}`); process.exit(1) }
    console.log(`\n✓ selftest:${MUTANTS.length + (runOnce.tableRows?.length ?? 0)} 個對照組都被指定的格抓到`)
    process.exit(0)
  }
  console.log(fail ? `\n✗ ${fail} 格未通過` : '\n✓ 全部通過')
  if (fail) report404()
  process.exit(fail ? 1 : 0)
}

await main()
