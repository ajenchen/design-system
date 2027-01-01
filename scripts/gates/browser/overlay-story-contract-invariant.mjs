#!/usr/bin/env node
// @implements packages/design-system/src/tokens/color/color.spec.md#使用方式 「同一個元素要重新宣告字色」
// @implements packages/design-system/src/components/Notice/notice.spec.md#Theme 策略 「消費者在 container 設 `data-theme` + `text-foreground`」
// @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「focus 開啟 surface,**不 trap**,focus 仍在 trigger」
// @font-independent: R13 / R14 先把英文探針寫進欄位(長 email、「Engineering / Platform」「Senior Product Designer」)再量換行與溢出,沒換行就報失敗;截斷的標籤那一格也是英文長標籤,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/Coachmark/coachmark.spec.md#高度與捲動 「**最高到可用高度**:上限沿用 Popover 外殼」
 * @implements packages/design-system/src/components/Tag/tag.spec.md#A11y 預設 「**例外:字被截斷時 `tabIndex=0`**」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#A11y 預設 「**說明跟觸發點的讀屏名稱同字時不掛描述**」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#Footer 按鈕 「分頁 / 左導覽的設定對話框因此沒有頁尾:每一頁各自存,沒有一顆按鈕管整個對話框」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#Footer 按鈕 「**表單改過還沒存 → 先問;沒改過 → 直接關**」
 * @gate-contract
 *   保證: 浮層家族(Toast / Tooltip / Popover / Dialog / Sheet / FileViewer / Coachmark / HoverCard / DropdownMenu)的
 *         元件與範例遵守 2026-10-20 獨立驗證(r1b overlays)抓到的 22 條裡、沒有別的閘看得到的那幾條 ——
 *         靜態(S,DS 原始碼與閘夾具):換主題的元素一定重新宣告字色、HoverCard 外殼只消費兩份殼常數、沒有 `<DialogContent autoHeight>`、
 *         按鈕不用文字符號當圖示、退役的名稱只以「歷史」出現(同一行寫出接班者,或同一句 / 同一段註解有歷史標記「曾 / 之前 / 前的 / 退場 / 併進 / 取代」)、
 *         觸發鈕不寫實作註記 / variant 名(test-only 夾具除外)、
 *         「欄位顯示」與 DataTable 正式元件同一個字、有圖示時同一個圖示、ProfileCard 的預設欄位(ID / 員工編號)走 `defaultFieldValues` 不在 `fields` 重寫、
 *         有 `XxxLabels` 文案物件的元件不把讀屏名稱寫死成字串(FileViewer 縮小 / 放大)、它的設計規格 Props 表列出 `labels`、寫死的 key 數對得上介面、
 *         spec 說接了 I18nProvider 的元件真的呼叫 useI18n;story 裡 Button 的 variant 不用三元式隨狀態切換(目前 / 選中不是 variant);
 *         同一支 story 檔裡同一個人只有一組 ID / 員工編號;Coachmark 頁腳靠右的理由指向真正的 owner(overlay-surface.spec.md),
 *         不把「計數 / 步數」說成 action-bar「對齊方向的決定」的條件;人員名片只有一個建構器(buildPersonProfileCard);
 *         真建置(R,Storybook):深色溢出清單在淺 / 深兩種頁面對比 ≥ 4.5、亮色 HoverCard 卡有陰影、並排範例的說明在同一條線、
 *         HoverCard 原則頁的觸發點 Tab 到得了且沒有原生 title 提示、Coachmark 原則頁每顆 CTA 真的有作用、Toast 淺深兩欄各畫自己標的主題、
 *         開著的 Dialog / Sheet / FileViewer 的 aria-describedby 不指向不存在的元素、Elevation 層級對比兩張卡真的重疊、
 *         Sheet 編輯存檔後標題跟著存下的名字、通知清單地標名稱是 DS 預設中文、Coachmark / ProfileCard 預設文案沒有英文、
 *         Dialog 成員名片的 ID / 員工編號與列上一致、ProfileCard 欄位值(長 email)不畫進旁邊那一欄、多字欄位值只在空白處斷、
 *         深色溢出清單每人一列、Coachmark 頁腳(單步 / 多步)按鈕群靠右且 primary 在最右、
 *         Coachmark 媒體區貼齊(2026-11-13,R17 / R18):左右貼外殼內緣,上緣有標題列時貼標題列的分隔線、沒有時貼外殼頂(md / lg 量像素)。
 *         Coachmark 高度與捲動(2026-11-22,R19 / R20;coachmark.spec.md「高度與捲動」):1280×800 下「多步提示」第 1 步(3 行說明)說明底不低於頁腳頂、
 *         放得下時內容區不是 Tab 停點;test-only「捲動回歸量測夾具」(故意超長、不是範例)內容區真的捲得動、Tab 到得了、按 End 捲到底後說明底不低於頁腳頂、標題列與頁腳整條在外殼與視窗裡(md / lg)。
 *         兩欄 dialog 組合(2026-11-26,R21–R24;overlay-surface.spec.md「兩欄 dialog 組合 canonical」,設定類 = C14 user 選「A:頂部全寬標題列 + 左分類 + 右內容(右欄頂端可選標題 = 選中分類)」):
 *         Dialog 展示「超大檔位:兩欄個人設定」與「超大檔位:兩欄記錄詳情」按開後(md / lg)—— 標題列左右貼外殼內緣、兩欄從標題列底下開始(R21);
 *         × 只有一顆、在標題列裡、是最右邊的按鈕且右緣貼標題列內距(R22);兩欄各有一個捲動區,往一欄塞 3000px 再捲,它自己捲得動、另一欄與標題列不動(R23);
 *         右欄沒有 SurfaceHeader / <header>、捲動區從右欄頂端開始、欄內標題都在捲動區裡(R24);右欄內容上方 = tight(R25,2026-11-27 user 回 H24a
 *         「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可…」:兩欄頂端不要求對齊,右欄照 layoutSpace 規則 2)。為什麼擴這支、不另開:同一條規則只由一支閘守,
 *         這支已是「浮層範例契約」的住處(按開 Dialog、量像素、每列各自拆修法),兩欄的幾何此前沒有任何閘量(consumer 端 check_consumer_app_invariants.sh C19 只看原始碼簽名)。
 *         提示的讀屏描述(2026-11-28,R26;tooltip.spec.md「A11y 預設」):打開提示後讀無障礙樹 —— 提示的整句讀屏停在那裡本來就會念(名稱同字的 InfoTooltip ⓘ、
 *         Button / SegmentedControl 純圖示、截斷的 Tag;名稱裡就有的帶 × 的 Tag、新分頁的連結、Calendar 事件方塊;常駐的描述就是它的停用原因)時不再念一次,
 *         念不到(停權中的 Tag、「刪除帳號」的後果)時描述 = 提示全文。Tag 用鍵盤停上去量:沒有角色的元素,瀏覽器只在焦點停上去時才拿裡面的字當名稱,
 *         2026-12-26 前只用滑過量,名稱讀到空的,鍵盤念兩次一直沒量到(BL-1363)。
 *         為什麼擴這支、不另開:Tooltip 在本閘「浮層家族」範圍、R7 已守浮層的 aria-describedby,沒有別支閘量提示開著時的讀屏名稱與描述。
 *         浮層裡勾選清單的讀屏狀態(2026-12-01,R27,BL-162;command.spec.md「A11y 預設」勾選列):Popover「依狀態篩選」、SelectMenu 多選、
 *         行事曆「來源」浮層各點一列切換後讀無障礙樹,每一列的 checked = 勾選框畫的狀態(cmdk 的 aria-selected 跟游標,不算)。
 *         為什麼擴這支:三格都是浮層範例、R26 已在這裡讀無障礙樹,小修不另開閘(AGENTS.md「分診與預算」)。
 *         「念過了」怎麼判的邊界(2026-12-26,R29,BL-1363;tooltip.spec.md「A11y 預設」同字、讀屏名稱):範例裡沒有的寫法,直接在空白頁跑現行原始碼的 alreadySaid,每一格再跟瀏覽器自己給的名稱對照。
 *         拆法 = 改原始碼(收太寬、不看有沒有畫出來、不看前後還有沒有字、藏起來的不隔開),各自要讓點名的那幾格紅。
 *         截斷標籤的停點(2026-12-26,R28,BL-1373;tag.spec.md「A11y 預設」Keyboard):整塊藏起來再切回來,真正畫出來的第一格,只有放不下的標籤是停點(鍵盤要到得了它的提示)。
 *         為什麼擴這支:R26 已在這裡量同一批截斷的標籤。
 *         群組之間的分隔線(2026-12-22,S16;command.spec.md「A11y 預設」分隔線):CommandGroup 自己畫,兩個 CommandGroup 之間不手插 CommandSeparator(會變兩條線);
 *         Popover 要有浮層(2026-12-22,S17;popover.spec.md「A11y 預設」Esc 關閉):DS 原始碼裡每個 `<Popover>` 的子樹都要有 PopoverContent。只放根、把面板直接擺在頁面上時
 *         × 按了沒反應、Esc 也關不掉(2026-12-22 真瀏覽器實測:DataTable 四則面板頁、SortableList 三則)。刻意攤開的逐處登記在 STATIC_POPOVER_OK(處數 + 理由),登記對不上實際處數也紅。
 *         為什麼擴這支:浮層範例的契約只住這裡,S15 已經在讀 Popover 的 JSX;
 *         按鈕只管其中一頁的對話框沒有頁尾(S18;dialog.spec.md「Footer 按鈕」):標題列帶分頁(`<DialogHeader tabsSlot>`)的 DialogContent 不放 DialogFooter / SurfaceFooter / SaveFooter ——
 *         釘在對話框底下會讀成存整個對話框。管一整塊的按鈕才放那一塊的頁尾:裡面能單獨關掉的並排面板(<aside>)、疊在上面的對話框各有自己的頁尾,不算;左導覽那一種左欄包在子元件裡,這裡看不出來。
 *         還沒存就關先問(2026-12-26,S19,BL-975):畫出 DialogContent / SheetContent、又接 useFormValidation 的元件,有兩個以上的 Field 或有 Textarea 時要畫 DiscardChangesDialog,或把 isDirty 回報給外層(onDirtyChange);只有一個短欄位的直接關,不判;
 *         畫了確認框的元件裡「取消」不包 DialogClose / SheetClose(包了會走同一個 onOpenChange,按「取消」也被問)。要不要問只看原始碼有沒有接;沒接表單引擎的草稿這裡看不出來。
 *         按鈕彈出的清單(2026-12-03,S15,BL-213;popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」):DS 原始碼裡每個 PopoverContent,
 *         內容是一份清單(CommandItem / MenuItem / CommandList)時至少要有一樣做不成選單項的東西(提交鈕 / 輸入框 / 拖曳 / 列內按鈕),
 *         否則就是勾了就生效、只有選單項的清單 → 該用 DropdownMenu 或 SelectMenu。對照:修前的樹(本包基底 b70c5f2d)只紅行事曆「來源」那一個,
 *         其餘帶清單的 Popover(AI 面板對話歷史、Popover 原則頁欄位顯示、StatusFilterPopover)綠;SelectMenu 本尊(select-menu.tsx)不在範圍。
 *   紅:任一列不符 → 逐列點名 exit 1。`--selftest`:靜態每列注入一個修前形狀(2026-10-20 前的原始碼片段)必須紅在那一列;
 *       真建置每列在頁面上拆掉修法(拿掉字色 / 陰影、移一則說明、把觸發點設成不可聚焦、換掉 CTA 的事件、拿掉欄的主題、
 *       寫回懸空的 aria-describedby、把卡片移開、把標題改回舊名、把地標名稱改回英文、把按鈕字改回英文、把兩個欄位值對調、拿掉欄位值的 break-words、
 *       把 break-words 換成 break-all、把溢出清單改成橫排、把 Coachmark 頁腳改成靠左、Coachmark 媒體區上方 / 左邊各多 4px、
 *       Coachmark 外殼壓回置中觸發點時的可用高度 370px、Coachmark 內容區改成不縮、兩欄 dialog 的標題列只蓋左半 / × 搬到右欄右上角浮著 /
 *       兩欄共用一條捲軸 / 右欄頂端多一條標題列 / 右欄上方改成 8、提示的觸發點該念一次的接回提示的 aria-describedby 而該念兩個的拿掉它、
 *       勾選列的選項拿掉 aria-checked)必須紅在那一列 —— 少一列沒紅 = 量具沒在量它宣稱的東西 → exit 1;
 *       另有「乾淨對照」:注入本來就正確的歷史句(S5)不得讓任何一列紅 —— 防止量具把對的東西判錯、逼人改寫正確的句子(M37)。
 *       對修前建置(`--build=<修前 storybook-static>`)跑 = 天然對照組。
 *   綠: 現行原始碼與建置每列都量到且符合;找不到要量的元素、story 開不起來、建置缺 = 儀器失效(exit 2,M37:沒量到 ≠ 沒發生),不讀成通過。
 *
 * 出處:tmp r1b overlays verified(獨立驗證 2026-10-15)OV-02 / OV-03 / OV-04 / OV-06 / OV-07 / OV-08 / OV-09 / OV-10 / OV-11 / OV-12 / OV-13 /
 * OV-14 / OV-15 / OV-V01 / OV-V02 / OV-V03 / OV-V04 / OV-V05 / OV-V06 / OV-V07。OV-01 由 escape-and-focus-contract-invariant.mjs F-menu-fileviewer 守,
 * OV-05 由 motion-ssot-invariant.mjs M6e 守 —— 不在這裡重量。
 * 2026-10-21 依覆核(r1b2 overlays 獨立覆核)補:S5 改量「是不是歷史句」+ 乾淨對照、S10(Labels 文件 ↔ 程式)、S11(story 的 variant 不隨狀態切換)、
 * S3 / S7 / S8 擴到同族(Dialog 家族註解、引號裡的「顯示欄位」、PersonData.fields)、S12(同檔同人一組編號)、S13(Coachmark 頁腳靠右的 owner)、
 * S14(人員名片只有一個建構器)、R13 對照改 break-words、R14(多字值只在空白處斷)、R15(深色溢出清單每人一列)、R16(Coachmark 頁腳靠右、primary 最右)。
 * 2026-11-29 S10「spec 說接了 I18nProvider」量性質不量代理(M37):文案物件被同資料夾另一支的文案物件繼承、由那一支呼叫 useI18n 再整份傳進來,也算接上
 *(Calendar 詳情:calendar-event-detail.tsx 的 CalendarEventDetailLabels ← calendar-props.tsx CalendarLabels extends,2026-12-03 BL-018 前在 calendar.tsx);對照組 s10d 紅(繼承的那支也沒讀)/ 乾淨對照 s10e 不紅。
 * 2026-12-01 S10「讀 I18nProvider」認 useI18n() 與 useI18nLabels() 兩個 hook(BL-087:整份預設字物件交給 useI18nLabels 的 FileViewer / BulkActionBar /
 * horizontal-overflow 原本被量成「沒接」);乾淨對照 s10h 不紅、對照組 s10c(兩個都沒呼叫)仍紅。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-story-contract-invariant.mjs                 靜態 + 真建置(預設 storybook-static)
 *   node scripts/gates/browser/overlay-story-contract-invariant.mjs --static-only   只跑靜態
 *   node scripts/gates/browser/overlay-story-contract-invariant.mjs --build=<dir>   改量另一份建置(例:修前建置 = 天然對照組)
 *   node scripts/gates/browser/overlay-story-contract-invariant.mjs --root=<dir>    改量另一棵原始碼(例:修前的整棵樹 = 靜態的天然對照組)
 *   node scripts/gates/browser/overlay-story-contract-invariant.mjs --selftest      對照組(靜態注入 + 頁面上拆修法);先跑一趟判定當基準,基準不綠就紅 ——
 *                                                                     CI 只跑這一個(npm run test:overlay-story-contract),不另跑判定
 */
import { reportNotMeasured } from '../../lib/product-red-lines.mjs'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { realMarkers } from '../../lib/real-marker.mjs'
import { bundleDsHarness, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
/** 量哪一棵原始碼(預設本 repo;`--root=<修改前的整棵樹>` = 靜態的天然對照組) */
const ROOT = resolve(arg('root', resolve(dirname(fileURLToPath(import.meta.url)), '../../..')))
const DS = join(ROOT, 'packages/design-system/src')
const SELFTEST = process.argv.includes('--selftest')
const STATIC_ONLY = process.argv.includes('--static-only')
const BUILD = resolve(arg('build', join(ROOT, 'storybook-static')))

// ─── 讀原始碼 ────────────────────────────────────────────────────────────────
function walk(dir, re, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, re, acc)
    else if (re.test(name)) acc.push(p)
  }
  return acc
}
function readSources() {
  const files = new Map()
  for (const p of walk(DS, /\.(tsx?|md)$/)) files.set(relative(ROOT, p), readFileSync(p, 'utf8'))
  // 閘的夾具也算(它們把 DS 元件放進頁面量;用了舊 API 一樣是教錯)
  for (const p of walk(join(ROOT, 'scripts'), /\.mjs$/)) files.set(relative(ROOT, p), readFileSync(p, 'utf8'))
  return files
}

// ─── 靜態判定 ────────────────────────────────────────────────────────────────
const TEXT_COLOR = /(?:^|[\s'"`])(?:text-foreground|text-on-emphasis|text-fg-[a-z-]+)(?=$|[\s'"`])/
/** 換主題而不宣告字色的放行標記:寫在元素那一行或正上方一行,理由 ≥ 6 字 */
const THEME_OK = /@theme-boundary-ok:\s*(\S.{4,})/
/** 退役的名稱 → 同一行必須寫出的接班者(只以歷史出現);新退役一個名稱就在這裡加一列 */
const RETIRED_NAMES = [
  { name: 'withImeSafeEscape', successor: ['withOverlayEscape'], why: '2026-10-01 併進 lib/overlay-escape.ts withOverlayEscape(OV-04)' },
  { name: '代理蓋板', successor: ['AI agent 浮層'], why: '2026-10-14 層名改為「AI agent 浮層」(OV-11)' },
  { name: '窄版抽屜', successor: ['退場'], why: 'Sidebar 窄版抽屜 2026-10-14 隨 768 斷點退場(OV-04)' },
  { name: '窄版側欄', successor: ['退場'], why: 'AppShell 窄版側欄 2026-10-14 隨 768 斷點退場(OV-04)' },
  { name: 'AppShellAside 手機', successor: ['退場'], why: 'AppShellAside 只剩並排一種形態(OV-04)' },
]
/** 「這一句在講歷史」的標記:同一行有,或同一段註解的上一行有(` * …` 續行)。2026-10-21 前只認「同一行寫出接班者」,
 *  逼得 5 句本來就正確的歷史句被改寫成同一行點名接班者(覆核指出;M37:拿「有沒有寫接班者」代替「是不是歷史句」)。 */
const HISTORY_MARKER = /曾|之前|前的|退場|併進|取代|\d{4}-\d{2}-\d{2}\s*前/
const isCommentLine = (l) => /^\s*(?:\*|\/\/|\{?\/\*)/.test(l)
const GLYPH_ICON = /[▾▴▸◂▼▲▶◀☰≡⌄]/
/** 觸發鈕的字是實作註記 / variant 名 / 佔位(OV-14、OV-08) */
const NOTE_LABEL = [
  /^(?:primary|secondary|tertiary|success|info|warning|error|neutral)(?:\s*範例)?$/i,
  /\((?:大|中|小)\s*item:/i,
  /開啟\s*Modal/i,
  /^Anchor$/,
]
const COLUMN_VISIBILITY = { label: '欄位顯示', icon: 'Eye', aliases: ['顯示欄位', '欄位顯示'] }
/** ProfileCard 預設欄位曾經用過的標籤(現行預設另從 profile-card.tsx DEFAULT_LABELS 讀):`fields` 裡出現任一個 = 把預設欄位重寫一次 */
const DEFAULT_FIELD_LABEL_ALIASES = ['ID', '員工編號', 'Employee number']
/**
 * S17 的放行清單:`<Popover>` 裡刻意沒有 PopoverContent 的地方。`owner` = 檔案頂層宣告的名字,`count` = 那個宣告裡有幾處(多一處或少一處都紅,
 * 不讓新的混進來、也不留過期的登記)。給讀者看的頁面要登記,頁面上必須告訴讀者按 × 不會關。
 */
const STATIC_POPOVER_OK = [
  { file: 'packages/design-system/src/components/Coachmark/coachmark.tsx', owner: 'Coachmark', count: 1, why: '固定在視窗右下角的卡片沒有錨點,不能用會定位的 PopoverContent;外殼是同一支 PopoverSurface,Popover 根收 open / onOpenChange,× 真的關得掉(2026-12-22 真瀏覽器按過)' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'FilterPanelStates', count: 5, why: '五種篩選狀態攤開來並排比較(2026-09-06 五則併一則);同時打開五個浮層會搶焦點、互相關掉。頁面第一行寫明按 × 不會關閉' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'SortPanelStates', count: 3, why: '三種排序狀態攤開來並排比較,理由同 FilterPanelStates。頁面第一行寫明按 × 不會關閉' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'ColumnVisibilityPanelStates', count: 3, why: '三種欄位顯示狀態攤開來並排比較,理由同 FilterPanelStates。頁面第一行寫明按 × 不會關閉' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'FilterPanelLabelsAndLimitHarness', count: 6, why: 'test-only 夾具(FilterPanelLabelsAndLimit),不給讀者看:play 一次對六個面板查欄位名稱與條件上限,要同時在頁面上' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'ColumnGroupStates', count: 1, why: 'test-only 夾具(標頭分組各種情況),不給讀者看:data-table-column-group 直接量攤開的「欄位顯示」面板,跟同一頁的表並排;真的浮層裡的同一個面板在 ColumnGroups' },
  { file: 'packages/design-system/src/components/DataTable/data-table.stories.tsx', owner: 'HeaderActionsFixture', count: 4, why: 'test-only 夾具,不給讀者看:overlay-header-actions-invariant 一次量四個標題列的按鈕位置,要同時在頁面上' },
  { file: 'packages/design-system/src/patterns/overlay-surface/overlay-surface.stories.tsx', owner: 'HeaderActions', count: 1, why: 'test-only 夾具,不給讀者看:只量 Popover 標題列的按鈕位置,跟 Dialog / Sheet 的標題列並排' },
  { file: 'packages/design-system/src/patterns/overlay-surface/overlay-surface.stories.tsx', owner: 'HeaderTitleTooltip', count: 1, why: 'test-only 夾具,不給讀者看:只量標題截斷時有沒有提示,跟 Dialog / Sheet 的標題並排' },
]
const PROFILE_CARD_SRC = 'packages/design-system/src/components/ProfileCard/profile-card.tsx'

function jsxAttrs(node) {
  const props = node.attributes?.properties ?? []
  const out = new Map()
  for (const a of props) if (ts.isJsxAttribute(a)) out.set(a.name.getText(), a)
  return out
}
const attrText = (a) => (a?.initializer ? a.initializer.getText() : null)
/** 這個節點在 `tags: ['test-only']` 的 story 裡(自動化夾具,不給人看;story-rules 三層定位不收) */
function inTestOnlyStory(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isObjectLiteralExpression(n)) {
      const tags = n.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'tags')
      if (tags && /['"]test-only['"]/.test(tags.initializer.getText())) return true
    }
  }
  return false
}

/**
 * S9 的範圍:文案物件(`XxxLabels`)屬於名字是 `Xxx` 的那支元件 —— 量的是「這支元件的讀屏名稱都走它的文案物件」,
 * 不是「這個檔案裡出現過 export interface …Labels」(M37:檔案 ≠ 元件)。
 * 2026-11-05 整合時現形:n6 在 agent-panel.tsx 匯出 AgentDecisionCardLabels(決策卡的文案物件),同一支檔還住著
 * AgentPanel / AgentPanelHeader / AgentPromptInput / AgentToolbar —— 它們沒有文案物件,檔案層級的判法把它們的 12 個讀屏名稱
 * 全算成「決策卡寫死」而紅;那 12 個其實是 AgentPanel 本身還沒有文案物件(另案,不是決策卡的病)。
 * 範圍 = 擁有者宣告 + 它(遞迴)用到的同檔頂層宣告(FileViewer 的縮小鈕若寫在只被 FileViewer 用的小元件裡,照樣在範圍內 ——
 * OV-10 原本要抓的那種);頂層的 JSX(不在任何具名宣告裡)一律在範圍內。檔裡找不到任何一個擁有者宣告 → 退回整個檔案(保守)。
 */
function s9ScopeOf(sf, src) {
  const owners = [...src.matchAll(/export interface ([A-Z][A-Za-z]*)Labels\b/g)].map((m) => m[1])
  if (owners.length === 0) return () => false
  const declName = (st) => st.name?.text ?? (ts.isVariableStatement(st) ? st.declarationList.declarations.map((d) => d.name.getText())[0] : null)
  const byName = new Map()
  for (const st of sf.statements) { const n = declName(st); if (n) byName.set(n, st) }
  const roots = owners.filter((o) => byName.has(o))
  if (roots.length !== owners.length) return () => true
  const reach = new Set()
  const queue = [...roots]
  while (queue.length) {
    const n = queue.shift()
    if (reach.has(n)) continue
    reach.add(n)
    const st = byName.get(n)
    const walk = (node) => { if (ts.isIdentifier(node) && byName.has(node.text) && !reach.has(node.text)) queue.push(node.text); ts.forEachChild(node, walk) }
    walk(st)
  }
  return (node) => {
    let top = node
    while (top.parent && top.parent !== sf) top = top.parent
    const n = declName(top)
    return !n || reach.has(n)
  }
}

function runStatic(files, { quiet = false } = {}) {
  const red = {}
  const add = (id, msg) => { (red[id] ??= []).push(msg) }
  const constValues = new Map()
  for (const [rel, src] of files) {
    if (!/\.tsx?$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue // = readSources 收 .ts / .tsx 的唯一來源(DS)
    for (const m of src.matchAll(/(?:export\s+)?const\s+([A-Z_][A-Z0-9_]*)\s*=\s*(['"`])([^'"`]*)\2/g)) constValues.set(m[1], m[3])
  }
  const classNameHasTextColor = (a) => {
    const t = attrText(a)
    if (!t) return false
    if (TEXT_COLOR.test(t)) return true
    return [...t.matchAll(/\b([A-Z_][A-Z0-9_]{3,})\b/g)].some((m) => TEXT_COLOR.test(` ${constValues.get(m[1]) ?? ''} `))
  }
  // S8 的標籤集合:現行預設(DEFAULT_LABELS 的 id / employeeNumber)+ 歷來用過的寫法
  const pcSrc = files.get(PROFILE_CARD_SRC) ?? ''
  const pcDefaults = pcSrc.match(/const DEFAULT_LABELS\b[\s\S]*?\n\}/)?.[0] ?? ''
  const currentDefaultLabels = ['id', 'employeeNumber'].map((k) => pcDefaults.match(new RegExp(`\\b${k}:\\s*'([^']+)'`))?.[1]).filter(Boolean)
  const defaultFieldLabels = new Set([...DEFAULT_FIELD_LABEL_ALIASES, ...currentDefaultLabels])
  let themeBoundaries = 0, hoverContents = 0, buttons = 0, profileCardFields = 0, labelledComponents = 0, s15Popovers = 0
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const lines = src.split('\n')
    // S9:這支元件有對外的文案物件(`export interface XxxLabels`)→ 讀屏名稱一律走它,不准寫死字串
    const labelsInterface = /export interface ([A-Z][A-Za-z]*Labels)\b/.exec(src)?.[1] ?? null
    if (labelsInterface) labelledComponents++
    const s9InScope = s9ScopeOf(sf, src)
    const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1
    const visit = (node) => {
      const opening = ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) ? node : null
      if (opening) {
        const tag = opening.tagName.getText()
        const attrs = jsxAttrs(opening)
        const line = lineOf(opening.getStart())
        const where = `${rel}:${line}`
        // S1 換主題的元素重新宣告字色
        if (attrs.has('data-theme')) {
          themeBoundaries++
          const tagText = src.slice(opening.getStart(), opening.getEnd())
          const near = `${lines[line - 2] ?? ''}\n${tagText}`
          if (!classNameHasTextColor(attrs.get('className')) && !THEME_OK.test(realMarkers(near))) {
            add('S1', `${where} <${tag} data-theme=…> 沒有宣告字色(text-foreground 等)—— color 從外面繼承的是已解析的值,換了主題的子樹文字仍是外層主題的顏色;沒有文字的元素在上一行寫 @theme-boundary-ok: 理由`)
          }
        }
        // S2 HoverCardContent 只消費殼常數
        if (tag === 'HoverCardContent') {
          hoverContents++
          const cls = attrText(attrs.get('className')) ?? ''
          if (!/HOVER_CARD_(?:TOOLTIP_)?SURFACE_CLASS/.test(cls)) add('S2', `${where} <HoverCardContent> 的外殼沒有消費 HOVER_CARD_SURFACE_CLASS / HOVER_CARD_TOOLTIP_SURFACE_CLASS(手抄的殼漏陰影 / 字色,OV-V03 / OV-02)`)
        }
        // S9 有文案物件的元件不寫死讀屏名稱(範圍 = 擁有文案物件的那支元件與它用到的同檔宣告,見 s9ScopeOf)
        if (labelsInterface && s9InScope(opening)) {
          const al = attrs.get('aria-label')
          const init = al?.initializer
          const literal = init && (ts.isStringLiteral(init) ? init : ts.isJsxExpression(init) && init.expression && ts.isStringLiteralLike(init.expression) ? init.expression : null)
          if (literal) add('S9', `${where} <${tag} aria-label="${literal.text}"> 寫死在元件裡 —— 這支元件有 ${labelsInterface},讀屏名稱要走它(consumer 才換得了語言;lib/i18n/README.md「Fallback chain」;OV-10 同族)`)
        }
        // S8 ProfileCard 的預設欄位走 defaultFieldValues
        if (tag === 'ProfileCard' && attrs.has('fields')) {
          profileCardFields++
          const walkLabels = (n) => {
            if (ts.isPropertyAssignment(n) && n.name.getText() === 'label' && ts.isStringLiteralLike(n.initializer) && defaultFieldLabels.has(n.initializer.text)) {
              add('S8', `${rel}:${lineOf(n.getStart())} <ProfileCard fields> 重寫了預設欄位「${n.initializer.text}」—— 預設欄位(ID / 員工編號)的值走 defaultFieldValues={{ id, employeeNumber }}(profile-card.spec.md Props「defaultFieldValues 優於 fields 同名 label」;同名會被去重、預設標籤一改就變成兩列,OV-V01 同族)`)
            }
            ts.forEachChild(n, walkLabels)
          }
          walkLabels(attrs.get('fields'))
        }
        // S3 DialogContent autoHeight
        if (tag === 'DialogContent' && attrs.has('autoHeight')) add('S3', `${where} <DialogContent autoHeight> —— 已移除(2026-11-15,0.x 不留舊名),改 height="hug"(dialog.spec.md「高度軸」;OV-09)`)
        // S6 / S7 按鈕的字
        if (tag === 'Button') {
          buttons++
          const parent = opening.parent
          const textKids = ts.isJsxElement(parent) ? parent.children.filter((c) => ts.isJsxText(c)).map((c) => c.getText().trim()).filter(Boolean).join(' ') : ''
          const label = textKids || (attrText(attrs.get('aria-label')) ?? '').replace(/^["'{]|["'}]$/g, '')
          const startIcon = (attrText(attrs.get('startIcon')) ?? '').replace(/[{}]/g, '')
          if (textKids && GLYPH_ICON.test(textKids)) add('S4', `${where} <Button> 的字用文字符號當圖示「${textKids}」—— 圖示走 startIcon / endIcon(lucide)(OV-12)`)
          if (textKids && !inTestOnlyStory(opening) && NOTE_LABEL.some((re) => re.test(textKids))) add('S6', `${where} <Button>「${textKids}」是實作註記 / variant 名 / 佔位,不是使用者會按的動作(story-rules 範例必真實業務場景;OV-14 / OV-08)`)
          if (COLUMN_VISIBILITY.aliases.includes(label) && (label !== COLUMN_VISIBILITY.label || (startIcon && startIcon !== COLUMN_VISIBILITY.icon))) {
            add('S7', `${where} 「${label}」+ ${startIcon || '(沒有圖示)'} —— 選欄位的動作全 DS 同一個字、有圖示時同一個圖示:「欄位顯示」+ Eye(DataTable 正式元件 data-table-column-visibility-panel.tsx;OV-V07)`)
          }
        }
      }
      // S8 同族:人員資料(PersonData:物件同時有 name 與 fields)經 buildPersonProfileCard 變成 <ProfileCard fields>,
      // 預設欄位寫在 fields 一樣被去重、排到別的欄位後面(2026-10-21 覆核後盤查:DataTable / PeoplePicker 範例 15 筆,修前閘只看 JSX 量不到 —— M37)
      if (ts.isPropertyAssignment(node) && node.name.getText() === 'fields' && ts.isArrayLiteralExpression(node.initializer)
        && ts.isObjectLiteralExpression(node.parent) && node.parent.properties.some((q) => ts.isPropertyAssignment(q) && q.name.getText() === 'name')) {
        profileCardFields++
        for (const el of node.initializer.elements) {
          if (!ts.isObjectLiteralExpression(el)) continue
          const lab = el.properties.find((q) => ts.isPropertyAssignment(q) && q.name.getText() === 'label')
          if (lab && ts.isStringLiteralLike(lab.initializer) && defaultFieldLabels.has(lab.initializer.text)) {
            add('S8', `${rel}:${lineOf(lab.getStart())} 人員資料的 fields 重寫了預設欄位「${lab.initializer.text}」—— 走 PersonData 的 id / employeeNumber(buildPersonProfileCard 轉成 defaultFieldValues;寫在 fields 會被去重、排到其他預設欄位後面)`)
          }
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  // S3 也掃閘夾具(.mjs 裡的 JSX 字串)
  for (const [rel, src] of files) {
    if (!rel.startsWith('scripts/') || rel === 'scripts/gates/browser/overlay-story-contract-invariant.mjs') continue
    for (const m of src.matchAll(/<DialogContent\b[^>]*\bautoHeight\b/g)) add('S3', `${rel}:${src.slice(0, m.index).split('\n').length} 閘夾具 <DialogContent autoHeight>(OV-09)`)
  }
  // S3 同族:Dialog 家族(與 lib)的註解 / 文件不得把 autoHeight 當現行用法教 —— 同一句要寫已停用 / 接班者(覆核 2026-10-21:dialog.tsx 檔頭還在教)
  for (const [rel, src] of files) {
    if (!/^packages\/design-system\/src\/(?:components\/Dialog\/|lib\/)/.test(rel)) continue
    src.split('\n').forEach((l, i) => {
      if (!/\bautoHeight\b/.test(l)) return
      const prose = /\.md$/.test(rel) || /^\s*(?:\*|\/\/|\{?\/\*)/.test(l) || /\.stories\.tsx$/.test(rel)
      if (prose && !/height="hug"|已移除|移除|已停用|停用/.test(l)) add('S3', `${rel}:${i + 1} 把 autoHeight 寫成現行用法 —— 已移除,同一句寫 height="hug" 或「已移除」(dialog.spec.md「高度軸」;OV-09 同族)`)
    })
  }
  // S7 同族:文字裡把這個動作叫做「顯示欄位」(引號裡的名稱)只能是歷史句(覆核 2026-10-21:popover 原則頁註解)
  for (const [rel, src] of files) {
    if (!rel.startsWith('packages/design-system/src/')) continue
    src.split('\n').forEach((l, i) => { if (l.includes('「顯示欄位」') && !HISTORY_MARKER.test(l)) add('S7', `${rel}:${i + 1} 用「顯示欄位」稱呼選欄位的動作 —— 全 DS 叫「欄位顯示」(OV-V07 同族)`) })
  }
  // S12 同一支檔案裡,同一個人只有一組 ID / 員工編號(範例資料自洽,mindset #4;覆核 2026-10-21:hover-card.stories.tsx Ada Chen E-4821 vs 1048217)
  // 物件字面值要帶下列任一人員欄位才算「人」(ProfileCard 的 JSX 寫法本來就是人,不受此限)
  const S12_PERSON_KEYS = ['account', 'employeeNumber', 'email', 'avatar', 'avatarUrl', 'avatarSrc', 'department', 'jobTitle']
  for (const [rel, src] of files) {
    if (!/\.stories\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const seen = new Map()
    const note = (name, key, value, pos) => {
      if (!name || !value) return
      const k = `${name}\u0000${key}`
      const prev = seen.get(k)
      if (!prev) seen.set(k, { value, line: sf.getLineAndCharacterOfPosition(pos).line + 1 })
      else if (prev.value !== value) add('S12', `${rel}:${sf.getLineAndCharacterOfPosition(pos).line + 1} 「${name}」的${key === 'id' ? ' ID' : '員工編號'}「${value}」與同檔 :${prev.line}「${prev.value}」不同 —— 同一個人只有一組(mindset #4 範例資料自洽)`)
    }
    const str = (n) => (n && ts.isStringLiteralLike(n) ? n.text : null)
    const prop = (obj, k) => obj.properties.find((q) => ts.isPropertyAssignment(q) && q.name.getText() === k)?.initializer
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const a = jsxAttrs(node)
        const name = a.get('name')?.initializer
        const dfv = a.get('defaultFieldValues')?.initializer
        const obj = dfv && ts.isJsxExpression(dfv) && dfv.expression && ts.isObjectLiteralExpression(dfv.expression) ? dfv.expression : null
        if (name && ts.isStringLiteral(name) && obj) {
          note(name.text, 'id', str(prop(obj, 'id')), node.getStart())
          note(name.text, 'employeeNumber', str(prop(obj, 'employeeNumber')), node.getStart())
        }
      }
      if (ts.isObjectLiteralExpression(node)) {
        const name = str(prop(node, 'name'))
        // 只算「人」的資料:S12 要守的是同一個**人**只有一組編號 —— 物件裡還要有人員欄位才算人(M37:「有 name + id」只是代理)。
        // 2026-12-02 實量全 DS stories:有 name + id 而沒有人員欄位的 82 個物件全是檔案 / 行事曆來源 / 檢視 / 類別 / 頻道,0 個是人;
        // 修前把 tabs.stories.tsx 分頁拖曳範例的 view-* 檢視(故意用 view- 前綴當「讀屏不念 id」的量測標記)當成人誤紅
        if (name && S12_PERSON_KEYS.some((k) => prop(node, k))) {
          note(name, 'id', str(prop(node, 'id')) ?? str(prop(node, 'account')), node.getStart())
          note(name, 'employeeNumber', str(prop(node, 'employeeNumber')), node.getStart())
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  // S13 Coachmark 頁腳靠右的理由:對齊的 owner 是 overlay-surface.spec.md(SurfaceFooter justify-end);
  // action-bar.spec.md「對齊方向的決定」只講「標題」—— 把「計數 / 步數」說成那一條的條件 = 編出來的理由(M36;覆核 2026-10-21 題 3:單步卡沒有計數照樣靠右)
  for (const [rel, src] of files) {
    if (!rel.startsWith('packages/design-system/src/') || !/\.(md|tsx)$/.test(rel)) continue
    src.split('\n').forEach((l, i) => {
      for (const sentence of l.split('。')) if (/對齊方向的決定/.test(sentence) && /計數|步數/.test(sentence)) add('S13', `${rel}:${i + 1} 把「計數 / 步數」寫成 action-bar.spec.md「對齊方向的決定」的條件 —— 那一條只講標題;浮層頁腳靠右的 owner 是 overlay-surface.spec.md「底部區域:按鈕列 vs 列式」(SurfaceFooter)`)
    })
  }
  const coachSpec = files.get('packages/design-system/src/components/Coachmark/coachmark.spec.md')
  if (coachSpec) {
    const sec = coachSpec.split(/\n## /).find((x) => x.startsWith('Footer 按鈕順序')) ?? ''
    if (!sec) add('INSTRUMENT', 'S13 coachmark.spec.md 找不到「## Footer 按鈕順序」段 —— 量具對不上文件')
    else if (!/overlay-surface\.spec\.md/.test(sec)) add('S13', 'packages/design-system/src/components/Coachmark/coachmark.spec.md「Footer 按鈕順序」沒有指向對齊的 owner overlay-surface.spec.md(浮層頁腳靠右、單步也一樣)')
  }
  // S14 人員名片只有一個建構器:DS 原始碼(story 檔與 ProfileCard 自己以外)直接組 <ProfileCard> 的只准 PeoplePicker/person-display.tsx 的
  // buildPersonProfileCard(它的檔頭:「任何 person avatar consumer 都走這個 helper,不可繞道」;覆核 2026-10-21:stories-helpers 多造一份)
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || /\.stories\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue
    if (/components\/ProfileCard\/profile-card\.tsx$|components\/PeoplePicker\/person-display\.tsx$/.test(rel)) continue
    src.split('\n').forEach((l, i) => { if (/<ProfileCard\b/.test(l) && !/^\s*(?:\*|\/\/)/.test(l)) add('S14', `${rel}:${i + 1} 自己組 <ProfileCard> —— 人員名片走 buildPersonProfileCard(PeoplePicker/person-display.tsx,M17 / M23(d))`) })
  }
  // S15 按鈕彈出的清單(2026-12-03 BL-213;popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」):PopoverContent 裡是一份清單
  // (CommandItem / MenuItem / CommandList)、卻沒有任何「做不成選單項」的東西 —— 套用類提交鈕(primary Button)、輸入框(CommandInput / Input /
  // SearchInput / Textarea / input / textarea)、拖曳(DndContext / SortableContext / draggable)、列內按鈕(CommandItem / MenuItem 裡的 Button)——
  // 就是勾了就生效、只有選單項的清單:該用 DropdownMenu 或 SelectMenu,不是 Popover 面板。「＋ 新增…」這類附加動作鈕不算(那可以是選單項,
  // 或 SelectMenu 的 footer)。SelectMenu 自己(select-menu.tsx)就是「SelectMenu 型清單」的本尊,不在範圍;test-only 夾具不在範圍。
  // 只看 PopoverContent 自己這一層的 JSX(內容交給另一支元件的,例:DataTable 欄位顯示面板,清單與拖曳都在那支元件裡,不在這裡判)。
  const S15_LIST = new Set(['CommandItem', 'MenuItem', 'CommandList'])
  const S15_INPUT = new Set(['CommandInput', 'Input', 'SearchInput', 'Textarea', 'input', 'textarea', 'DndContext', 'SortableContext'])
  const S15_EXEMPT = /components\/SelectMenu\/select-menu\.tsx$/
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/') || S15_EXEMPT.test(rel) || !src.includes('PopoverContent')) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const opening = (n) => (ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null)
    const visitS15 = (n) => {
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === 'PopoverContent' && !inTestOnlyStory(n)) {
        let hasList = false, nonMenu = null
        const inner = (m, inRow) => {
          const o = opening(m)
          let row = inRow
          if (o) {
            const tag = o.tagName.getText()
            const attrs = jsxAttrs(o)
            if (S15_LIST.has(tag)) hasList = true
            if (tag === 'CommandItem' || tag === 'MenuItem') row = true
            if (!nonMenu && S15_INPUT.has(tag)) nonMenu = `<${tag}>`
            if (!nonMenu && attrs.has('draggable')) nonMenu = '拖曳(draggable)'
            if (!nonMenu && tag === 'Button' && /['"]primary['"]/.test(attrText(attrs.get('variant')) ?? '')) nonMenu = '提交鈕(primary Button)'
            if (!nonMenu && inRow && (tag === 'Button' || tag === 'IconButton')) nonMenu = '列內按鈕'
          }
          ts.forEachChild(m, (c) => inner(c, row))
        }
        ts.forEachChild(n, (c) => inner(c, false))
        if (hasList) {
          s15Popovers += 1
          if (!nonMenu) {
            const { line } = sf.getLineAndCharacterOfPosition(n.getStart())
            add('S15', `${rel}:${line + 1} Popover 裡是一份清單、卻沒有任何做不成選單項的東西(提交鈕 / 輸入框 / 拖曳 / 列內按鈕)—— 勾了就生效的按鈕彈出清單用 DropdownMenu 或 SelectMenu(popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」)`)
          }
        }
      }
      ts.forEachChild(n, visitS15)
    }
    visitS15(sf)
    // S16 兩個 CommandGroup 之間不手插 CommandSeparator(command.spec.md「分隔線」:線由 CommandGroup 自己畫,手插 = 兩條線)
  }
  let commandGroups = 0
  const S16_GROUP = /<CommandGroup\b/
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/') || !S16_GROUP.test(src)) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visitS16 = (n) => {
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === 'CommandGroup') commandGroups++
      if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
        const kids = n.children.filter((c) => c.getText().trim() && !(ts.isJsxExpression(c) && !c.expression)) // 空白與 JSX 註解不算
        kids.forEach((c, i) => {
          if (/^(?:\{[^<]*)?<CommandSeparator\b/.test(c.getText()) && S16_GROUP.test(kids[i - 1]?.getText() ?? '') && S16_GROUP.test(kids[i + 1]?.getText() ?? '')) {
            add('S16', `${rel}:${sf.getLineAndCharacterOfPosition(c.getStart()).line + 1} 兩個 CommandGroup 之間手插了 CommandSeparator —— 線由 CommandGroup 自己畫,手插會變兩條線(command.spec.md「分隔線」)`)
          }
        })
      }
      ts.forEachChild(n, visitS16)
    }
    visitS16(sf)
  }
  // S17 `<Popover>` 的子樹要有 PopoverContent(popover.spec.md「A11y 預設」Esc 關閉):只放根、面板直接擺在頁面上 = 沒有浮層,× 按了沒反應、Esc 也關不掉。
  // 子樹裡有 `{children}` / `{props.children}` 的是轉手的殼(內容由外面給),這裡看不到,不判。內容包在另一支元件裡的 → 那一處要登記。
  let popoverRoots = 0
  const staticPopovers = new Map() // `${file}#${owner}` → 行號[]
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/') || !/<Popover[\s/>]/.test(src)) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const hasContent = (n) => {
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === 'PopoverContent') return true
      if (ts.isJsxExpression(n) && n.expression && /^(?:\w+\.)?children$/.test(n.expression.getText())) return true
      return ts.forEachChild(n, (c) => hasContent(c) || undefined) ?? false
    }
    const visitS17 = (n, owner) => {
      const tag = ts.isJsxElement(n) ? n.openingElement.tagName.getText() : ts.isJsxSelfClosingElement(n) ? n.tagName.getText() : null
      if (tag === 'Popover') {
        popoverRoots += 1
        if (!(ts.isJsxElement(n) && n.children.some(hasContent))) {
          const key = `${rel}#${owner}`
          staticPopovers.set(key, [...(staticPopovers.get(key) ?? []), sf.getLineAndCharacterOfPosition(n.getStart()).line + 1])
        }
      }
      ts.forEachChild(n, (c) => visitS17(c, owner))
    }
    for (const st of sf.statements) {
      visitS17(st, st.name?.text ?? (ts.isVariableStatement(st) ? st.declarationList.declarations[0]?.name.getText() : null) ?? '(檔案頂層)')
    }
  }
  for (const [key, lines] of staticPopovers) {
    const ok = STATIC_POPOVER_OK.find((e) => `${e.file}#${e.owner}` === key)
    if (ok && ok.count === lines.length) continue
    const [rel, owner] = key.split('#')
    add('S17', ok
      ? `${rel}:${lines.join(', ')} ${owner} 裡沒有 PopoverContent 的 <Popover> 有 ${lines.length} 處,放行清單登記 ${ok.count} 處 —— 多的那一處接成真的浮層,或改登記的處數`
      : `${rel}:${lines.join(', ')} ${owner}:<Popover> 裡沒有 PopoverContent —— 沒有浮層,× 按了沒反應、Esc 關不掉。接成 PopoverTrigger + PopoverContent;刻意攤開的登記 STATIC_POPOVER_OK 並在頁面上告訴讀者`)
  }
  for (const e of STATIC_POPOVER_OK) {
    if (files.has(e.file) && !staticPopovers.has(`${e.file}#${e.owner}`)) add('S17', `${e.file} ${e.owner}:放行清單登記了 ${e.count} 處,原始碼裡一處都沒有 —— 拿掉這一筆登記`)
  }
  // S18 按鈕只管其中一頁的對話框沒有頁尾(dialog.spec.md「Footer 按鈕」):標題列帶分頁的 DialogContent。
  // 裡面能單獨關掉的並排面板(<aside>)、疊在上面的另一個 DialogContent 是另外一塊,按鈕管那一整塊就放那一塊的頁尾 → 不往裡看。
  const FOOTER_TAGS = new Set(['DialogFooter', 'SurfaceFooter', 'SaveFooter'])
  let tabbedDialogs = 0
  const attrOf = (o, name) => o.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === name)
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/') || !/<DialogHeader\b[^>]*\btabsSlot\b/.test(src)) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visitS18 = (n) => {
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === 'DialogContent') {
        let tabbed = false
        let footer = null
        const look = (c) => {
          const o = ts.isJsxElement(c) ? c.openingElement : ts.isJsxSelfClosingElement(c) ? c : null
          const tag = o?.tagName.getText()
          if (tag === 'DialogContent' || tag === 'aside') return
          if (tag === 'DialogHeader' && attrOf(o, 'tabsSlot')) tabbed = true
          if (FOOTER_TAGS.has(tag)) footer ??= c
          ts.forEachChild(c, look)
        }
        n.children.forEach(look)
        if (tabbed) tabbedDialogs += 1
        if (tabbed && footer) {
          add('S18', `${rel}:${sf.getLineAndCharacterOfPosition(footer.getStart()).line + 1} 標題列帶分頁的對話框放了頁尾 —— 按鈕只管其中一頁:要按才存的,「儲存」「還原」接在那一頁的欄位下方;一改就生效的沒有按鈕(dialog.spec.md「Footer 按鈕」)`)
        }
      }
      ts.forEachChild(n, visitS18)
    }
    visitS18(sf)
  }
  // S19 改過還沒存就關先問(dialog.spec.md「還沒存就關」)。逐一看檔案頂層的宣告
  let modalForms = 0
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/') || !/<(?:Dialog|Sheet)Content\b/.test(src)) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const at = (n) => `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
    for (const st of sf.statements) {
      const owner = st.name?.text ?? (ts.isVariableStatement(st) ? st.declarationList.declarations[0]?.name.getText() : null) ?? '(檔案頂層)'
      const seen = { content: null, fields: 0, long: false, form: false, discard: false, report: false, closes: [] }
      const look = (n) => {
        const o = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
        const tag = o?.tagName.getText()
        if (tag === 'DialogContent' || tag === 'SheetContent') seen.content ??= n
        if (tag === 'Field') seen.fields += 1
        if (tag === 'Textarea') seen.long = true
        if (tag === 'DiscardChangesDialog') seen.discard = true
        if (tag === 'DialogClose' || tag === 'SheetClose') seen.closes.push(n)
        if (ts.isCallExpression(n) && n.expression.getText() === 'useFormValidation') seen.form = true
        if (ts.isCallExpression(n) && n.expression.getText() === 'onDirtyChange') seen.report = true
        ts.forEachChild(n, look)
      }
      look(st)
      if (seen.content && seen.form) {
        modalForms += 1
        // 整個對話框只有一個短的控制項 → 直接關(同一段「不問」)
        const short = seen.fields <= 1 && !seen.long
        if (!short && !seen.discard && !seen.report) add('S19', `${at(seen.content)} ${owner}:有表單的對話框 / 側板,改過還沒存就關會直接丟掉 —— 用 isDirty 判、疊 DiscardChangesDialog(stories-helpers/scene/discard-changes-dialog.tsx)先問(dialog.spec.md「還沒存就關」)`)
      }
      if (seen.content && seen.discard) for (const c of seen.closes) add('S19', `${at(c)} ${owner}:畫了 DiscardChangesDialog,「取消」卻包在 ${c.openingElement?.tagName.getText()} 裡 —— 會走同一個 onOpenChange,按「取消」也被問;改成 onClick 直接關`)
    }
  }
  // S5 退役名稱只以歷史出現
  for (const [rel, src] of files) {
    if (!rel.startsWith('packages/design-system/src/')) continue
    src.split('\n').forEach((l, i, all) => {
      for (const r of RETIRED_NAMES) {
        if (!l.includes(r.name) || r.successor.some((s) => l.includes(s)) || HISTORY_MARKER.test(l)) continue
        const prev = all[i - 1] ?? ''
        if (isCommentLine(l) && isCommentLine(prev) && HISTORY_MARKER.test(prev)) continue
        add('S5', `${rel}:${i + 1} 「${r.name}」已退役(${r.why})—— 只能以歷史出現:同一行寫出接班者(${r.successor.join(' / ')}),或寫成歷史句(曾 / 之前 / 前的 / 退場 / 併進 / 取代)`)
      }
    })
  }
  // S10 有 XxxLabels 的元件:文件與程式一致(設計規格 Props 表列出 labels、寫死的 key 數對得上介面、spec 說接了 I18nProvider 就真的呼叫 useI18n)
  const labelledPropsTables = new Set()
  const s10 = new Set()
  for (const [rel, src] of files) {
    if (!/\.tsx$/.test(rel) || /\.stories\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue
    if (!/export interface [A-Z][A-Za-z]*Labels\b/.test(src)) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const ifaces = new Map()
    ts.forEachChild(sf, (n) => { if (ts.isInterfaceDeclaration(n)) ifaces.set(n.name.text, n) })
    const dir = rel.slice(0, rel.lastIndexOf('/') + 1)
    const siblings = [...files.keys()].filter((k) => k.startsWith(dir) && !k.slice(dir.length).includes('/'))
    for (const [name, decl] of ifaces) {
      if (!/Props$/.test(name)) continue
      const members = decl.members.map((m) => m.name?.getText()).filter(Boolean)
      const labelsMember = decl.members.find((m) => m.name?.getText() === 'labels')
      const labelsType = labelsMember?.type?.getText().match(/\b([A-Z][A-Za-z]*Labels)\b/)?.[1]
      if (!labelsType || !ifaces.has(labelsType)) continue
      const keyCount = ifaces.get(labelsType).members.length
      for (const anatomy of siblings.filter((k) => k.endsWith('.anatomy.stories.tsx'))) {
        const a = files.get(anatomy)
        const listed = new Set([...a.matchAll(/\[\s*'([A-Za-z][A-Za-z0-9]*)'\s*,/g), ...a.matchAll(/<tr>\s*<Td mono>([A-Za-z][A-Za-z0-9]*)<\/Td>/g)].map((m) => m[1]))
        if (members.filter((m) => listed.has(m)).length < 3) continue // 不是這支元件的 Props 表
        labelledPropsTables.add(anatomy)
        if (!listed.has('labels')) s10.add(`${anatomy} 的 Props 表列了 ${name} 的其他 prop,卻沒有 labels(${labelsType})—— 元件、spec、story 三處同步(AGENTS.md mindset #3;覆核 2026-10-21)`)
        a.split('\n').forEach((l, i) => {
          const m = /(?:\[\s*'labels'|<Td mono>labels<\/Td>)[\s\S]*?(\d+)\s*(?:keys?|個\s*key)/.exec(l)
          if (m && Number(m[1]) !== keyCount) s10.add(`${anatomy}:${i + 1} labels 寫死「${m[1]} keys」,${labelsType} 實際 ${keyCount} 個 —— 數字不寫死(SSOT auto-sync),或至少對得上`)
        })
      }
    }
    // 這支的文案物件被同資料夾另一支元件的文案物件繼承、由那一支讀 I18nProvider 再整份傳進來,也算接上(2026-11-29:Calendar 詳情的
    // CalendarEventDetailLabels ← calendar-props.tsx `CalendarLabels extends CalendarEventDetailLabels`(2026-12-03 BL-018 前在 calendar.tsx),Calendar 解析後把 labels 傳給詳情)——
    // 量的是「文案到得了 I18nProvider」這個性質本身(M37),不是「這一支檔自己呼叫了 useI18n」這個代理
    const ownLabels = [...src.matchAll(/export interface ([A-Z][A-Za-z]*Labels)\b/g)].map((m) => m[1])
    // 讀 I18nProvider 的兩個 hook:單字 useI18n(),或整份預設字物件 useI18nLabels()(2026-12-01 BL-087:FileViewer / BulkActionBar /
    // horizontal-overflow 改用後者,只認 useI18n( 會把「接上了」量成「沒接」—— 同一個代理問題,M37)
    const readsI18n = (s) => /\buseI18n(?:Labels)?\(/.test(s)
    const readViaSibling = siblings.some((k) => k !== rel && k.endsWith('.tsx') && !k.endsWith('.stories.tsx') && readsI18n(files.get(k))
      && ownLabels.some((n) => new RegExp(`interface [A-Z][A-Za-z]*Labels extends[^{]*\\b${n}\\b`).test(files.get(k))))
    // 那一句點名了語系組(I18nProvider `boolean-value`…),而那一組的 t() 住在別的檔 = 講的是那個模組,不是這支元件(2026-11-30:
    // data-table.spec.md 寫唯讀布林格的讀屏字經 `boolean-value`(SelectionControl/boolean-value.tsx),被算成欄位顯示面板的宣稱 → 假紅;M37 量性質)
    const namedElsewhere = (l) => {
      const keys = [...l.matchAll(/I18nProvider(?:\s*的)?\s*`([a-z][a-z0-9-]*)[.`]/g)].map((m) => m[1])
      return keys.length > 0 && keys.every((key) => [...files].some(([k, s]) => k !== rel && /\.tsx?$/.test(k)
        && (s.includes(`t('${key}'`) || s.includes(`useI18nLabels('${key}'`) || s.includes(`resolveI18nLabels(t, '${key}'`))))
    }
    for (const spec of siblings.filter((k) => k.endsWith('.spec.md'))) {
      files.get(spec).split('\n').forEach((l, i) => {
        if (/I18nProvider/.test(l) && !/還沒接|未接|尚未|沒有接/.test(l) && !readsI18n(src) && !readViaSibling && !namedElsewhere(l)) s10.add(`${spec}:${i + 1} 說這支元件的文案經 I18nProvider,但 ${rel} 沒有呼叫 useI18n() / useI18nLabels() —— 文件宣稱 ≠ 程式(M32 子規則;lib/i18n/README.md「Migration status」)`)
      })
    }
  }
  for (const msg of s10) add('S10', msg)
  // S11 story 裡的 Button variant 不用三元式隨狀態切換(啟用態 / 目前 / 選中不是 variant)
  for (const [rel, src] of files) {
    if (!/\.stories\.tsx$/.test(rel) || !rel.startsWith('packages/design-system/src/')) continue
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node) => {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText() === 'Button') {
        const v = jsxAttrs(node).get('variant')?.initializer
        const e = v && ts.isJsxExpression(v) ? v.expression : null
        if (e && ts.isConditionalExpression(e) && ts.isStringLiteralLike(e.whenTrue) && ts.isStringLiteralLike(e.whenFalse) && e.whenTrue.text !== e.whenFalse.text) {
          add('S11', `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} <Button variant={${e.condition.getText()} ? '${e.whenTrue.text}' : '${e.whenFalse.text}'}> —— 「目前 / 選中」不是 variant(action-bar.spec.md「業務操作」允許 variant、pagination.spec.md「vs Button secondary」);多選一走 SegmentedControl(button.spec.md「何時不用」),導覽的「目前那一步」由浮出的卡指出`)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  if (currentDefaultLabels.length !== 2 && !quiet) add('INSTRUMENT', `S8 從 ${PROFILE_CARD_SRC} 讀不到 DEFAULT_LABELS 的 id / employeeNumber —— 量具對不上元件`)
  const counts = { commandGroups, popoverRoots, tabbedDialogs, modalForms, themeBoundaries, hoverContents, buttons, profileCardFields, labelledComponents, labelledPropsTables: labelledPropsTables.size, listPopovers: s15Popovers }
  if (!quiet) for (const [k, v] of Object.entries(counts)) if (v === 0) add('INSTRUMENT', `靜態掃描 ${k} = 0 —— 什麼都沒掃到`)
  return { red, counts }
}

// ─── 結果 ────────────────────────────────────────────────────────────────────
// 浮層內容本身 = popper 外框的直接子元素(`[data-radix-popper-content-wrapper] > [data-state]`):內容裡的 Tooltip 觸發點等也帶 data-state,不能用後代選擇器
const ROWS = {
  S1: '換了主題(data-theme)的元素重新宣告字色(alert.tsx「data-theme 必須搭配 text-foreground」、M3;OV-02 / OV-03)',
  S2: 'HoverCardContent 的外殼只消費 HOVER_CARD_SURFACE_CLASS / HOVER_CARD_TOOLTIP_SURFACE_CLASS(OV-06 / OV-V03 / OV-02;M17)',
  S3: '沒有 <DialogContent autoHeight>(已移除的 API;DS 原始碼與閘夾具都不准用,OV-09)',
  S4: '按鈕不用文字符號(▾ ☰ …)當圖示(OV-12)',
  S5: '退役的名稱只以歷史出現(同一行寫出接班者,或寫成歷史句;OV-04 / OV-11)',
  S6: '觸發鈕的字是使用者會按的動作,不是實作註記 / variant 名 / 佔位(OV-14 / OV-08)',
  S7: '「欄位顯示」全 DS 同一個字、有圖示時同一個 Eye 圖示(OV-V07)',
  S8: 'ProfileCard 的預設欄位(ID / 員工編號)走 defaultFieldValues,不在 fields 裡重寫(profile-card.spec.md;OV-V01 同族)',
  S9: '有 XxxLabels 文案物件的元件,讀屏名稱不寫死字串(lib/i18n/README.md;OV-10 同族)',
  S10: '有 XxxLabels 文案物件的元件:設計規格 Props 表列出 labels、寫死的 key 數對得上介面、spec 說接了 I18nProvider 就真的呼叫 useI18n(覆核 2026-10-21;OV-10 同族)',
  S12: '同一支 story 檔裡,同一個人只有一組 ID / 員工編號(範例資料自洽;覆核 2026-10-21,HoverCard Ada Chen 同族)',
  S13: 'Coachmark 頁腳靠右的理由指向真正的 owner(overlay-surface.spec.md);不把「計數 / 步數」說成 action-bar「對齊方向的決定」的條件(覆核 2026-10-21 題 3)',
  S14: '人員名片只有一個建構器 buildPersonProfileCard(story 共用 helper 不另組 <ProfileCard>;覆核 2026-10-21)',
  S15: 'Popover 裡是一份清單時,至少有一樣做不成選單項的東西(提交鈕 / 輸入框 / 拖曳 / 列內按鈕);否則該用 DropdownMenu 或 SelectMenu(popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」,BL-213)',
  S16: '兩個 CommandGroup 之間不手插 CommandSeparator(線由 CommandGroup 自己畫;command.spec.md「分隔線」)',
  S17: '<Popover> 的子樹有 PopoverContent(沒有就沒有浮層,× 與 Esc 都關不掉;刻意攤開的逐處登記;popover.spec.md「A11y 預設」Esc 關閉)',
  S18: '標題列帶分頁的對話框沒有頁尾(按鈕只管其中一頁,接在那一頁的欄位下方;dialog.spec.md「Footer 按鈕」)',
  S19: '兩個以上欄位或有多行文字的 Dialog / Sheet 表單:改過還沒存就關先問,按「取消」直接關(dialog.spec.md「還沒存就關」)',
  S11: 'story 裡 Button 的 variant 不用三元式隨狀態切換(目前 / 選中不是 variant;覆核 2026-10-21,Coachmark 錨點同族)',
  R1: '深色溢出清單(OverflowIndicator / HoverCard 深色殼)的文字在淺 / 深兩種頁面對比 ≥ 4.5:1(OV-02)',
  R2: '亮色 HoverCard 卡有 elevation-200 陰影(OV-V03)',
  R3: '並排範例的說明在同一條線(md / lg;OV-13)',
  R4: 'HoverCard 原則頁:@mention 觸發點 Tab 到得了、到了就開卡;頁面沒有原生 title 提示(OV-V02 / OV-07)',
  R5: 'Coachmark 原則頁每顆 CTA 真的有作用:知道了 / 略過 / 完成 關卡片,下一步 / 上一步 換步(OV-08)',
  R6: 'Toast「有標題與描述」淺 / 深兩欄各畫自己標的主題,欄標在兩種頁面都看得清楚(OV-03)',
  R7: '開著的 Dialog / Sheet / FileViewer:aria-describedby 不指向不存在的元素,也不印 Missing Description 警告(OV-15);危險操作確認框的 aria-describedby 指到後果句(dialog.spec.md「A11y 預設」確認框的後果句;2026-11-27 H21)',
  R8: 'Elevation「層級對比」Popover 卡真的疊在 Card 上(OV-V06)',
  R9: 'Sheet「編輯成員詳情」改名存檔後再打開,標題與觸發鈕跟著存下的名字(OV-V04)',
  R10: '通知清單地標名稱是 DS 預設中文「通知」(OV-V05)',
  R11: 'Coachmark / ProfileCard 預設文案沒有英文(OV-10)',
  R12: 'Dialog「主體放清單」成員名片的 ID / 員工編號與列上一致、狀態與狀態訊息不矛盾(OV-V01)',
  R13: 'ProfileCard 欄位值在自己那一欄內斷行,不畫進旁邊那一欄(description-list.spec.md「長值換行」;2026-10-20 視覺稽查同族)',
  R14: 'ProfileCard 多字欄位值只在空白處斷(description-list.spec.md「長值換行」直式自然流文字依字詞換行;只有比整欄還寬的字才准在字中斷;覆核 2026-10-21)',
  R16: 'Coachmark 頁腳(單步 / 多步)按鈕群靠右、primary 在最右(overlay-surface.spec.md SurfaceFooter + action-bar.spec.md「全局排序」;覆核 2026-10-21 題 3)',
  R15: '深色溢出清單每人一列(同 hover-card.anatomy.stories.tsx「使用方的兩種常見視覺」/ overflow-indicator.stories.tsx 正規用法 flex-col;覆核 2026-10-21)',
  R17: 'Coachmark 媒體區上緣貼齊:有標題列貼標題列的分隔線、沒有貼外殼頂(coachmark.spec.md「Media 區規則」位置;layoutSpace.spec.md 規則 2 結構分區不套表【AI 推導 2026-11-13】)',
  R18: 'Coachmark 媒體區左右貼齊外殼內緣(滿版;coachmark.spec.md「Media 區規則」位置)',
  R19: 'Coachmark 放得下時高度貼內容:1280×800「多步提示」第 1 步(3 行說明)說明底不低於頁腳頂、內容區不是 Tab 停點(coachmark.spec.md「高度與捲動」;user 2026-11-22「丙」)',
  R20: 'Coachmark 超過可用高度時內容區捲動:test-only「捲動回歸量測夾具」內容區捲得動、Tab 到得了、鍵盤捲到底後說明底不低於頁腳頂,標題列與頁腳整條在外殼與視窗裡(coachmark.spec.md「高度與捲動」)',
  R21: '兩欄 dialog:標題列跨全寬(左右貼外殼內緣)、兩欄都從標題列底下才開始(overlay-surface.spec.md「兩欄 dialog 組合 canonical」第 4 條;設定類 = 2026-11-26 C14)',
  R22: '兩欄 dialog:× 只有一顆、在標題列裡、是標題列最右邊的按鈕且右緣貼標題列內距(overlay-surface.spec.md「兩欄 dialog 組合 canonical」第 4 條 + dialog.spec.md「關閉按鈕」)',
  R23: '兩欄 dialog:兩欄各有自己的捲動區、各自捲 —— 捲一欄時另一欄與標題列不動(overlay-surface.spec.md「兩欄 dialog 組合 canonical」第 1 條)',
  R24: '兩欄 dialog:右欄沒有第二條標題列 —— 沒有 SurfaceHeader / <header>,捲動區從右欄頂端開始,欄內標題在捲動區裡隨內容捲(overlay-surface.spec.md「左導覽 + 右內容」+ header-canonical.spec.md「何時不用」)',
  R25: '兩欄 dialog:右欄內容上方 = tight(右欄照 layoutSpace 規則 2,第一個是標題 / 屬性清單等一般元素;兩欄頂端不要求對齊 —— overlay-surface.spec.md「左導覽 + 右內容」,user 2026-11-27 H24a)',
  R26: '開著的提示:整句已經在名稱或常駐的描述裡時不再當描述念一次,念不到時描述 = 提示全文(tooltip.spec.md「A11y 預設」2026-11-28)',
  R29: '提示的字「念過了」怎麼判:瀏覽器停上去真的會念到整句才算,名稱是空的、沒畫出來的、只是數字或字的一截都不算(tooltip.spec.md「A11y 預設」;BL-1363)',
  R28: '整塊藏起來再切回來,第一格只有放不下的標籤是 Tab 停點(tag.spec.md「A11y 預設」Keyboard;BL-1373)',
  R27: '浮層裡的勾選清單(CommandItem checkbox):點一列切換後,讀屏的 checked 每一列都等於勾選框畫的狀態 —— 依狀態篩選、SelectMenu 多選、行事曆「來源」(command.spec.md「A11y 預設」2026-12-01,BL-162)',
}
const results = new Map()
const mark = (id, ok, detail = []) => {
  const prev = results.get(id)
  results.set(id, { ok: (prev?.ok ?? true) && ok, detail: [...(prev?.detail ?? []), ...detail] })
}
const instrument = []

// ─── 真建置 ──────────────────────────────────────────────────────────────────
const R29_FULL = '退款原因與處理進度'
const R29_CASES = [
  ['標籤帶 ×', `<div tabindex="0"><span>${R29_FULL}</span><button aria-label="移除 ${R29_FULL}">×</button></div>`, R29_FULL, true],
  ['<article> 停得到,瀏覽器不給名稱', `<article tabindex="0">${R29_FULL}</article>`, R29_FULL, false],
  ['<figure> 停得到,瀏覽器不給名稱', `<figure tabindex="0">${R29_FULL}</figure>`, R29_FULL, false],
  ['<fieldset> 停得到,瀏覽器不給名稱', `<fieldset tabindex="0">${R29_FULL}</fieldset>`, R29_FULL, false],
  ['role=table 裡的一列停得到,瀏覽器不給名稱', `<div role="table"><div role="row" tabindex="0" data-at><span role="cell">${R29_FULL}</span></div></div>`, R29_FULL, false],
  ['role=listitem 的卡', `<div role="list"><div role="listitem" tabindex="0" data-at>${R29_FULL}<p>處理中</p></div></div>`, R29_FULL, true],
  ['處理中的按鈕,留寬的字藏著', '<button><span style="visibility:hidden">儲存</span><span>處理中</span></button>', '儲存', false],
  ['提示整塊還沒顯示', '<button aria-label="新增"></button>', '<div style="display:contents">新增</div>', true, 'hidden'],
  ['收起的 <details> 裡的字', `<div tabindex="0"><details><summary>原因</summary><p>${R29_FULL}</p></details></div>`, R29_FULL, false],
  ['原生下拉沒選的選項', '<div tabindex="0">狀態<select tabindex="-1"><option>處理中</option><option>已退款</option></select></div>', '已退款', false],
  ['看得到的字對讀屏藏起來', '<div tabindex="0"><span aria-hidden="true">12k</span><span>一萬兩千次</span></div>', '12k', false],
  ['名稱 12、提示 2', '<button>12</button>', '2', false],
  ['名稱 1,200、提示 200', '<button>1,200</button>', '200', false],
  ['名稱接著還有字', '<button>已退款項目</button>', '已退款', false],
  ['同樣的字、前後顛倒', '<div tabindex="0"><span>結帳</span><span>改版</span></div>', '改版 結帳', false],
  ['日期區間,中間只有藏起來的箭頭', '<div tabindex="0"><span>2026/06/10</span><svg aria-hidden="true"></svg><span>2026/06/20</span></div>', '2026/06/10<svg aria-hidden="true"></svg>2026/06/20', true],
  ['停用原因已經常駐', '<button aria-describedby="why">送出<span id="why" hidden>請先填寫請假日期</span></button>', '請先填寫請假日期', true],
  ['有字又有自己的描述,title 沒有人念', '<button title="退款說明" aria-describedby="why">退款<span id="why" hidden>會寄給主管</span></button>', '退款說明', false],
  ['名稱另外寫、提示是別的話', '<button aria-label="欄位設定"></button>', '顯示與排序', false],
]
/** 各自對到上面的格:收太寬(三格 + 表格的一列)、不看有沒有畫出來(兩格)、不看前後還有沒有字(三格)、跳過的不隔開(一格)、沒有另外的名稱時裡面的字接兩次(一格) */
const R29_BREAKS = [
  [/div\[tabindex\],span\[tabindex\]/, '[tabindex]'],
  [/\|radio\|switch\|/, '|radio|row|switch|'],
  [/ \|\| visibility !== shown \|\| \(display !== "contents" && node\.checkVisibility\?\.\(\) === false\)/, ''],
  [/ && !\/\[\\p\{L\}[^\n]*?words\.slice\(-1\)\}`\)\)/, ''],
  [/return " "/, 'return ""'],
  [/\$\{label && inside \|\| /, '${inside || '],
]
async function runRuntime({ mutateRow = null } = {}) {
  const { closeBrowserBetweenRounds, launchBrowser, openStory, requireStorybookBuild, requireFreshStorybookBuild, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } = await import('../../lib/launch-browser.mjs')
  const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
  // 預設建置要比 DS 原始碼新(過時 = STALE-BUILD,缺前置);`--build=` 指名另一份建置(天然對照組)時只要求它存在
  if (process.argv.some((a) => a.startsWith('--build='))) requireStorybookBuild(join(BUILD, 'index.json'))
  else requireFreshStorybookBuild(BUILD, ['packages/design-system/src'])
  const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
  const browser = await launchBrowser()
  const out = new Map()
  const rec = (id, ok, detail) => { const p = out.get(id) ?? { ok: true, detail: [] }; out.set(id, { ok: p.ok && ok, detail: ok ? p.detail : [...p.detail, detail] }) }
  const fail = (msg) => { throw new StoryRenderInstrumentError({ storyId: '(overlay-story-contract)', kind: 'instrument', reason: msg }) }
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await installPendingTimerLedger(page, { currentDocument: true })
  const consoleLines = []
  page.on('console', (m) => consoleLines.push(m.text()))
  const open = async (id, { theme = 'light', density = 'md' } = {}) => {
    consoleLines.length = 0
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${encodeURIComponent(`theme:${theme};density:${density}`)}`, { settleFrames: 3, notFound: server.notFound, label: id })
    await page.mouse.move(0, 0)
  }
  const waitFor = async (fn, arg, what, timeout = 8000) => {
    try { await page.waitForFunction(fn, arg, { timeout, polling: 'raf' }) } catch { fail(`等不到:${what}`) }
  }
  const settle = () => untilSettled(page)
  /** 有一層看得見的陰影(模糊半徑 > 0;Tailwind 的透明佔位層 `rgba(0, 0, 0, 0) 0px 0px 0px 0px` 不算) */
  const hasShadow = (v) => !!v && v !== 'none' && v.split(/,(?![^(]*\))/).some((layer) => !/rgba\(0, 0, 0, 0\)/.test(layer) && /\d+px\s+-?\d+px\s+[1-9]/.test(layer))
  // 對照組:'ALL' = 每一列量測前一刻套上它自己的拆法(每列都在新開的頁面上量,拆法不會漏到別列)
  const mutate = async (row) => { if (mutateRow === 'ALL' || mutateRow === row) await page.evaluate(MUTATIONS[row]) }
  // 頁面端工具:合成色、對比
  await page.addInitScript(() => {
    window.__ov = {
      rgb(css, under) {
        const c = window.__ovCanvas ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
        const ctx = c.getContext('2d', { willReadFrequently: true })
        ctx.clearRect(0, 0, 1, 1)
        if (under) { ctx.fillStyle = under; ctx.fillRect(0, 0, 1, 1) }
        ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1)
        const d = ctx.getImageData(0, 0, 1, 1).data
        return `rgb(${d[0]}, ${d[1]}, ${d[2]})`
      },
      bgOf(el) {
        const pageBg = getComputedStyle(document.body).backgroundColor
        for (let n = el; n; n = n.parentElement) {
          const b = getComputedStyle(n).backgroundColor
          if (b && !/rgba?\(0, 0, 0, 0\)|transparent/.test(b)) return window.__ov.rgb(b, window.__ov.rgb(pageBg, '#fff'))
        }
        return window.__ov.rgb(pageBg, '#fff')
      },
      lum(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      },
      contrast(el) {
        const bg = window.__ov.bgOf(el)
        const fg = window.__ov.rgb(getComputedStyle(el).color, bg)
        const [a, b] = [window.__ov.lum(fg), window.__ov.lum(bg)].sort((x, y) => y - x)
        return { ratio: (a + 0.05) / (b + 0.05), fg, bg }
      },
      /** 元素裡每個自己帶字的可見節點 */
      textNodes(root) {
        const out = []
        for (const el of [root, ...root.querySelectorAll('*')]) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
          const r = el.getBoundingClientRect()
          if (own && r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') out.push(el)
        }
        return out
      },
    }
  })
  const openHoverCard = async (triggerSelector, what) => {
    const t = await page.$(triggerSelector)
    if (!t) fail(`找不到觸發點 ${what}(${triggerSelector})`)
    await t.hover()
    await waitFor(() => !!document.querySelector('[data-radix-popper-content-wrapper] [data-state="open"], [data-radix-popper-content-wrapper] [data-state="delayed-open"], [data-radix-popper-content-wrapper] [data-state="instant-open"]'), null, `${what} 的卡片打開`)
    await settle()
  }
  const closeHoverCards = async () => {
    await page.mouse.move(2, 2)
    await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: 4000 }).catch(() => {})
  }

  try {
    // R1 深色溢出清單對比
    const DARK_LISTS = [
      ['design-system-internal-overflowindicator-展示--avatar-stack-overflow', 'OverflowIndicator 展示「頭像堆疊」'],
      ['design-system-internal-hovercard-設計規格--visual-variants', 'HoverCard 設計規格「深色 Tooltip 樣式」'],
    ]
    for (const [id, what] of DARK_LISTS) {
      for (const theme of ['light', 'dark']) {
        await open(id, { theme })
        // 2026-10-20 前設計規格頁的深色範例是一顆 Button「+3 位協作者」(不是 OverflowIndicator);天然對照組(修前建置)要量得到它
        await openHoverCard('#storybook-root [data-overflow-indicator], #storybook-root button:has-text("+3 位協作者")', `${what} +N`)
        await mutate('R1')
        const r = await page.evaluate(() => {
          const card = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-theme="dark"][data-state]')].pop()
          if (!card) return null
          return window.__ov.textNodes(card).map((el) => ({ text: el.textContent.trim().slice(0, 16), ...window.__ov.contrast(el) }))
        })
        if (!r || r.length === 0) fail(`${what}(${theme})深色清單裡量不到任何文字`)
        const bad = r.filter((x) => x.ratio < 4.5)
        rec('R1', bad.length === 0, `${what} ${theme} 頁:${bad.map((b) => `「${b.text}」${b.ratio.toFixed(2)}:1(${b.fg} on ${b.bg})`).join('、')}`)
        await closeHoverCards()
      }
    }

    // R15 深色溢出清單每人一列:清單裡的名字(頭像裡的字母不算)兩兩不在同一行
    for (const [id, what] of DARK_LISTS) {
      for (const density of ['md', 'lg']) {
        await open(id, { density })
        await openHoverCard('#storybook-root [data-overflow-indicator], #storybook-root button:has-text("+3 位協作者")', `${what} +N`)
        await mutate('R15')
        const r = await page.evaluate(() => {
          const card = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-theme="dark"][data-state]')].pop()
          if (!card) return null
          const names = window.__ov.textNodes(card).filter((el) => !el.closest('[role="img"], [data-avatar-size]')).map((el) => { const b = el.getBoundingClientRect(); return { text: el.textContent.trim().slice(0, 12), mid: b.top + b.height / 2 } })
          const same = []
          for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (Math.abs(names[i].mid - names[j].mid) < 2) same.push(`「${names[i].text}」「${names[j].text}」`)
          return { n: names.length, same }
        })
        if (!r || r.n < 2) fail(`${what}(${density})深色清單裡量不到兩個以上的名字`)
        rec('R15', r.same.length === 0, `${what} ${density}:同一行 ${r.same.join('、')}`)
        await closeHoverCards()
      }
    }

    // R2 亮色卡陰影(HoverCard 展示「人員頭像 ProfileCard」,test-only;2026-12-23 前量的「觸發延遲」是同一顆頭像、同一張名片,那則已併掉)
    // 2026-10-28 稽核 M017(overlay 0ea107d1):這則只留 DS 實際用到的那一種觸發點(人員頭像),「Button / 文字連結」兩個
    // 觸發點與三則 trigger: 說明一起拿掉 → R3「並排說明同一條線」在這則已無對象(R3 仍由下方 HoverCard 原則頁與 CircularProgress 原則頁量);
    // R2 照量剩下的頭像觸發點
    await open('design-system-internal-hovercard-展示--person-profile-card')
    for (const [sel, what] of [
      ['#storybook-root [role="img"][aria-label="Ada Chen"], #storybook-root button[aria-label="Ada Chen 個人資訊"]', 'trigger: Avatar'],
    ]) {
      await openHoverCard(sel, what)
      await mutate('R2')
      const shadow = await page.evaluate(() => { const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')].pop(); return c ? getComputedStyle(c).boxShadow : null })
      if (shadow == null) fail(`${what} 卡片不見了`)
      rec('R2', hasShadow(shadow), `HoverCard 展示 ${what}:box-shadow ${shadow}`)
      await closeHoverCards()
    }

    // R2 / R3 / R4 HoverCard 原則頁
    for (const density of ['md', 'lg']) {
      await open('design-system-internal-hovercard-設計原則--usage-guidance', { density })
      await mutate('R3')
      const tops = await page.evaluate(() => ['HoverCard(可點按鈕)', 'Tooltip(純文字提示)'].map((t) => [...document.querySelectorAll('#storybook-root p')].find((p) => p.textContent.trim() === t)?.getBoundingClientRect().top ?? null))
      if (tops.some((t) => t == null)) fail('HoverCard 原則頁找不到「判斷法」的兩則說明')
      rec('R3', Math.abs(tops[0] - tops[1]) <= 0.5, `HoverCard 原則「判斷法」${density}:兩則說明上緣 ${tops.map((t) => t.toFixed(1)).join(' / ')}`)
    }
    // 同族(說明在下的並排):CircularProgress 原則「完成後換成結果」那一列
    for (const density of ['md', 'lg']) {
      await open('design-system-components-circularprogress-設計原則--usage-guidance', { density })
      await mutate('R3')
      // 用完成範例的語意標記定位，說明改寫後仍要量到兩組各自的一則說明。
      const tops = await page.evaluate(() => {
        const rows = document.querySelectorAll('#storybook-root [data-example-completion]')
        if (rows.length !== 1 || rows[0].children.length !== 2) return null
        return [...rows[0].children].map((group) => {
          const captions = group.querySelectorAll(':scope > p')
          return captions.length === 1 && captions[0].textContent.trim() && captions[0].getClientRects().length ? captions[0].getBoundingClientRect().top : null
        })
      })
      if (!tops || tops.some((top) => top == null)) fail('CircularProgress 原則頁「完成後換成結果」需要一對範例，各有一則可見的說明')
      // 兩格一樣高時,靠下、置中對齊看起來相同,說明在同一條線上不算守住(HoverCard 那一列 2026-12-28 起就是這樣)。置中差的是高度差的一半,要大過下面的 0.5。
      // 對齊不改高度,所以弄壞那一趟也照看(CI 只跑 --selftest)
      const heights = await page.evaluate(() => [...document.querySelector('#storybook-root [data-example-completion]').children].map((group) => group.getBoundingClientRect().height))
      if (Math.abs(heights[0] - heights[1]) <= 1) fail(`CircularProgress 原則「完成後換成結果」(${density}):兩個範例一樣高(${heights.map((h) => h.toFixed(1)).join(' / ')})—— R3 量不到對齊,要換一列高度不同的真範例`)
      rec('R3', Math.abs(tops[0] - tops[1]) <= 0.5, `CircularProgress 原則「完成後換成結果」${density}:兩則說明上緣 ${tops.map((t) => t.toFixed(1)).join(' / ')}`)
    }
    await open('design-system-internal-hovercard-設計原則--usage-guidance')
    for (const [sel, what] of [
      ['#storybook-root a:has-text("使用者手冊")', '使用者手冊'],
      ['#storybook-root button:has-text("刪除帳號")', '刪除帳號(反例)'],
    ]) {
      await openHoverCard(sel, what)
      await mutate('R2')
      const shadow = await page.evaluate(() => { const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')].pop(); return c ? getComputedStyle(c).boxShadow : null })
      rec('R2', hasShadow(shadow), `HoverCard 原則 ${what}:box-shadow ${shadow}`)
      await closeHoverCards()
    }
    await open('design-system-internal-hovercard-設計原則--usage-guidance')
    await mutate('R4')
    const titled = await page.evaluate(() => [...document.querySelectorAll('#storybook-root [title]')].map((e) => `${e.tagName}「${e.textContent.trim().slice(0, 12)}」title=${e.getAttribute('title')}`))
    rec('R4', titled.length === 0, `原則頁用原生 title 當提示:${titled.join('、')}`)
    await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0) })
    let reached = false, opened = false
    for (let i = 0; i < 60 && !reached; i++) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => /@Ada Chen/.test(document.activeElement?.textContent ?? '') && document.activeElement !== document.body)
    }
    if (reached) {
      opened = await page.waitForFunction(() => !!document.querySelector('[data-radix-popper-content-wrapper] [data-state]'), null, { timeout: 4000 }).then(() => true, () => false)
    }
    // 焦點留在觸發點、再按 Tab 走得出去(不關住焦點;hover-card.spec.md「A11y 預設」)
    const isTrigger = () => page.evaluate(() => document.activeElement !== document.body && /@Ada Chen/.test(document.activeElement?.textContent ?? '') && !document.activeElement.closest('[data-radix-popper-content-wrapper]'))
    if (opened) {
      rec('R4', await isTrigger(), '@Ada Chen 開卡後焦點不在觸發點')
      await page.keyboard.press('Tab')
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[data-radix-popper-content-wrapper]'))
      rec('R4', !inside && !(await isTrigger()), `@Ada Chen 開卡後再按 Tab:焦點${inside ? '跑進卡片裡' : '還卡在觸發點'}`)
    }
    rec('R4', reached && opened, `@Ada Chen 觸發點:Tab 60 下${reached ? '到得了' : '到不了'}${reached ? (opened ? '、開了卡' : '、聚焦後沒開卡') : ''}`)
    await closeHoverCards()

    // R5 Coachmark 原則頁 CTA
    const CLOSE = ['知道了', '完成', '略過', 'Done', 'Skip']
    const STEP = ['下一步', '上一步', 'Next', 'Previous']
    let coachTried = 0
    for (const id of ['design-system-components-coachmark-設計原則--usage-guidance', 'design-system-components-coachmark-設計原則--multi-step-best-practices-rule']) {
      await open(id)
      const triggerCount = await page.evaluate(() => document.querySelectorAll('#storybook-root button[aria-haspopup="dialog"]').length)
      for (let ti = 0; ti < triggerCount; ti++) {
        // 每顆觸發鈕、每顆 CTA 都從乾淨的頁面開始(上一個動作改過的步驟不帶過來)
        const probe = async (ctaText) => {
          await open(id)
          const t = (await page.$$('#storybook-root button[aria-haspopup="dialog"]'))[ti]
          if (!t) return { skip: true }
          await t.click()
          const card = await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"]')].find((d) => d.querySelector('[data-popover-footer], footer, div') && d.className.includes('w-80')) ?? null, null, { timeout: 3000, polling: 'raf' }).catch(() => null)
          if (!card) return { skip: true }
          await settle()
          const before = await page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.className.includes('w-80')); return d ? { text: d.textContent, buttons: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null })
          if (!ctaText) return { buttons: before.buttons }
          await mutate('R5')
          let b = null
          for (const h of await page.$$('[role="dialog"].w-80 button')) if ((await h.textContent())?.trim() === ctaText) { b = h; break }
          if (!b) return { skip: true }
          await b.click()
          await settle()
          const after = await page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.className.includes('w-80') && x.getAttribute('data-state') !== 'closed'); return d ? d.textContent : null })
          return { before: before.text, after }
        }
        const first = await probe(null)
        if (first.skip) continue
        for (const cta of first.buttons.filter((x) => CLOSE.includes(x) || STEP.includes(x))) {
          coachTried++
          const r = await probe(cta)
          if (r.skip) continue
          const ok = CLOSE.includes(cta) ? r.after == null : r.after != null && r.after !== r.before
          rec('R5', ok, `${id.split('--')[1]} 第 ${ti + 1} 顆錨點的「${cta}」:${CLOSE.includes(cta) ? '應關閉卡片,實際' + (r.after == null ? '已關' : '沒關') : '應換步,實際' + (r.after == null ? '卡片不見' : r.after === r.before ? '沒換' : '已換')}`)
        }
      }
    }
    if (coachTried === 0) fail('Coachmark 原則頁一顆 CTA 都沒量到')

    // R6 Toast 淺深兩欄
    for (const theme of ['light', 'dark']) {
      await open('design-system-components-toast-展示--with-description', { theme })
      await mutate('R6')
      const r = await page.evaluate(() => {
        const ref = (mode) => { const d = document.createElement('div'); d.setAttribute('data-theme', mode); d.className = 'bg-canvas'; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return window.__ov.rgb(c, '#fff') }
        return ['light', 'dark'].map((mode) => {
          const cap = [...document.querySelectorAll('#storybook-root span')].find((s) => s.textContent.trim() === `${mode} mode`)
          const box = cap?.nextElementSibling
          if (!cap || !box) return null
          return { mode, caption: window.__ov.contrast(cap).ratio, box: window.__ov.rgb(getComputedStyle(box).backgroundColor, '#fff'), want: ref(mode) }
        })
      })
      if (r.some((x) => !x)) fail('Toast「有標題與描述」找不到 light mode / dark mode 兩欄')
      for (const x of r) {
        rec('R6', x.box === x.want, `${theme} 頁「${x.mode} mode」欄的示範框底色 ${x.box} ≠ ${x.mode} 主題的 canvas ${x.want}`)
        rec('R6', x.caption >= 4.5, `${theme} 頁「${x.mode} mode」欄標對比 ${x.caption.toFixed(2)}:1`)
      }
    }

    // R7 aria-describedby
    for (const id of ['design-system-components-dialog-展示--open-snapshot', 'design-system-components-dialog-展示--list-body', 'design-system-components-dialog-展示--extra-large-two-column', 'design-system-components-sheet-展示--open-snapshot', 'design-system-components-fileviewer-展示--open-snapshot']) {
      await open(id)
      // 展示 story 按了才開(D2 甲,2026-10-28):沒有開著的對話框就點 story 裡第一顆看得見的鈕(= 觸發鈕);open-snapshot 本來就開著
      if (!(await page.locator('[role="dialog"][data-state="open"]').count())) await page.locator('#storybook-root button:visible').first().click({ timeout: 10_000 }).catch(() => {})
      await waitFor(() => !!document.querySelector('[role="dialog"][data-state="open"]'), null, `${id} 開著的對話框`)
      await settle()
      await mutate('R7')
      const r = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"][data-state="open"]')].map((d) => {
        const ids = (d.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
        return { dangling: ids.filter((x) => !document.getElementById(x)) }
      }))
      const dangling = r.flatMap((x) => x.dangling)
      const warned = consoleLines.filter((l) => /Missing `Description`/.test(l))
      rec('R7', dangling.length === 0 && warned.length === 0, `${id.split('--').join(' ')}:aria-describedby 指向不存在的 ${dangling.join(', ') || '-'};Missing Description 警告 ${warned.length} 次`)
    }
    // R7 確認框的後果句綁成說明(2026-11-27,產品 canary 回報 H21;dialog.spec.md「A11y 預設」確認框的後果句):
    // 危險操作確認框的 aria-describedby 指到的元素存在、字含那一句後果。五處:Dialog 展示「危險操作」(按「刪除專案」開)、test-only「開啟狀態」、
    // AgentPanel 歷史浮層裡第一列的「刪除」開的確認框(DS 元件內建)、Button 設計原則「放棄變更」(範例共用的確認框)、Item Anatomy「列後面的三個位置」成員名單的列尾 × 開的移除確認框
    // (2026-12-10 listrows;分享名單的「移除」同一份確認框,row-suffix.spec.md「列尾移除:要不要先確認」)。
    // 同一列的拆法(把 aria-describedby 換成不存在的 id)也讓這一格紅。
    const CONSEQUENCE = [
      ['design-system-components-dialog-展示--destructive', 'button', '刪除專案', '刪除後無法復原'],
      ['design-system-components-dialog-展示--open-snapshot', null, null, '這個操作無法復原'],
      ['design-system-components-agentpanel-展示--history-open', 'inline', '刪除', '不可復原'],
      // 範例共用的確認框(stories-helpers/examples/demo-actions.tsx `ConfirmAction`)
      ['design-system-components-button-設計原則--variant-rule', 'button', '放棄變更', '放棄後無法復原'],
      ['design-system-patterns-item-anatomy--row-end-positions', 'button', '移除 Ada Chen', '將無法再開啟「官網改版」'],
    ]
    for (const [id, how, trigger, phrase] of CONSEQUENCE) {
      await open(id)
      if (how === 'button') await page.getByRole('button', { name: trigger, exact: true }).click({ timeout: 10_000 }).catch(() => {})
      if (how === 'inline') {
        await waitFor((t) => !!document.querySelector(`[role="dialog"] button[aria-label="${t}"]`), trigger, `${id} 歷史浮層裡的「${trigger}」鈕`)
        await page.evaluate((t) => document.querySelector(`[role="dialog"] button[aria-label="${t}"]`)?.click(), trigger)
      }
      await waitFor((p) => [...document.querySelectorAll('[role="dialog"][data-state="open"]')].some((d) => d.textContent?.includes(p)), phrase, `${id} 開著、含「${phrase}」的確認框`)
      await settle()
      await mutate('R7')
      const got = await page.evaluate((p) => {
        const d = [...document.querySelectorAll('[role="dialog"][data-state="open"]')].find((x) => x.textContent?.includes(p))
        const ids = (d?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
        const text = ids.map((x) => document.getElementById(x)?.textContent ?? '').join(' ')
        return { ids, text }
      }, phrase)
      rec('R7', got.text.includes(phrase), `${id.split('--').join(' ')}:確認框 aria-describedby = ${got.ids.join(' ') || '(沒有)'},指到的字「${got.text.slice(0, 40)}」不含後果句「${phrase}」`)
    }

    // R26 提示的讀屏描述不重複(2026-11-28,tooltip.spec.md「A11y 預設」;0.1.0-beta.152 A2):
    // 打開提示後,讀瀏覽器算好的無障礙樹(CDP Accessibility.getPartialAXTree,不讀屬性 —— M37)裡觸發點的名稱與描述。兩個方向:
    // once  整句在名稱裡(同字,或名稱還有別的字)→ 描述裡沒有這句;own  整句在觸發點常駐的描述裡(停用原因)→ 描述就是那一份,只有一次;
    // both  名稱與常駐描述都沒有這句 → 描述 = 提示全文,防止把該念的描述一起拿掉。
    // 格子的前提(once 的名稱真的有這句、both 真的沒有)不成立 = 儀器失效,不讀成通過。
    // Calendar 事件方塊 2026-12-26 從 both 改成 once(BL-1363):名稱是「標題，時間」,標題整句已經念過,再念一次就是同一句念兩次;兩個都要念的改由停權中的 Tag、「刪除帳號」的後果量。
    {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Accessibility.enable')
      const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
      // 開著的提示給讀屏的那一份(aria-describedby 指的就是它)= 認 role="tooltip",不認它在第幾層(2026-12-06,BL-233 合回點):
      // react-tooltip 1.2.8 一律放在內容裡的 VisuallyHidden(內容 > [role=tooltip],dist/index.mjs:350);1.4.2 沒有 aria-label 時
      // role / id 直接掛在內容本身(dist/index.mjs:351–352),有 aria-label 才另放 VisuallyHidden(:369)。DS 範圍 ^1.2.8 兩種都會裝到,兩種形狀都認。
      // 只認舊形狀時 1.4.2 上等不到「提示打開」= 儀器失效(CI 47655181678 overlay story contract)。R26 突變那一份同字(MUTATIONS.R26)。
      const OPEN_TIP = '[data-radix-popper-content-wrapper] > [role="tooltip"]:not([data-state="closed"]), [data-radix-popper-content-wrapper] > :not([data-state="closed"]) > [role="tooltip"]'
      const ECHO_CASES = [
        ['design-system-components-infotooltip-展示--section-heading', '[data-slot="info-tooltip"]', 'once', 'InfoTooltip 展示「區塊標題旁」的 ⓘ', null],
        ['design-system-components-button-展示--icon-only', 'button[aria-label="新增"]', 'once', 'Button 展示「純圖示」的「新增」', null],
        ['design-system-components-segmentedcontrol-設計規格--icon-only-matrix', '[role="radio"][aria-label="靠左"]', 'once', 'SegmentedControl 設計規格「純圖示」的「靠左」', null],
        // 截斷的 Tag:範例本身就截斷(不注入);取第一個字真的被截斷的標籤。鍵盤停上去量(見檔頭)
        ['design-system-components-tag-展示--truncation', '[data-tag-root]', 'once', 'Tag 展示「截斷 + Tooltip」第一個截斷的標籤', 'truncated-tag'],
        ['design-system-components-tag-展示--dismissable', '[data-tag-root]', 'once', 'Tag 展示「可移除」截斷的標籤(名稱後面還有 × 的「移除 …」)', 'truncated-tag'],
        // Calendar 事件方塊:閘把標題那一段擠窄到截斷(範例在 1280 寬不截斷;截斷才開提示,truncated-text.spec.md)
        ['design-system-components-calendar-展示--team-calendar', '[role="button"][aria-label]', 'once', 'Calendar 展示「團隊行事曆」第一個有時段的事件方塊(擠窄到截斷)', 'squeeze-event'],
        // 有框的連結:提示由整個欄位出(掛在外框),讀屏停的是裡面的連結 → 量連結,滑過與鍵盤各一次
        ['design-system-components-linkinput-展示--value-icon-probe', 'a[aria-label]', 'once', 'LinkInput「值的前綴圖示」截斷的新分頁連結', 'truncated-link'],
        ['design-system-components-linkinput-展示--value-icon-probe', 'a[aria-label]', 'once', 'LinkInput「值的前綴圖示」截斷的新分頁連結,鍵盤停上去', 'truncated-link keyboard'],
        ['design-system-components-button-展示--disabled', 'button[aria-disabled="true"][aria-describedby]', 'own', 'Button 展示「停用」說明原因的「送出申請」', null],
        ['design-system-components-tooltip-展示--non-button-trigger', '[data-tag-root]', 'both', 'Tooltip 展示「非 Button 元素」的「停權中」', 'keyboard'],
        ['design-system-components-tooltip-設計原則--usage-guidance', 'button', 'both', 'Tooltip 設計原則「使用指引」的「刪除帳號」(補一句後果)', 'text:刪除帳號'],
      ]
      for (const [id, sel, kind, what, pick] of ECHO_CASES) {
        await open(id)
        const marked = await page.evaluate(({ sel, pick }) => {
          document.querySelectorAll('[data-r26-probe]').forEach((x) => x.removeAttribute('data-r26-probe'))
          const all = [...document.querySelectorAll(`#storybook-root ${sel}`)]
          let el = all[0]
          const clipped = (x, part) => { const t = x.querySelector(part); return t && t.scrollWidth > t.clientWidth }
          if (pick === 'truncated-tag') el = all.find((x) => clipped(x, '[data-tag-text]'))
          if (pick?.startsWith('truncated-link')) el = all.find((x) => clipped(x, '.truncate'))
          if (pick?.startsWith('text:')) el = all.find((x) => x.textContent.trim() === pick.slice(5))
          if (pick === 'squeeze-event') {
            el = all.find((x) => x.querySelector('[data-calendar-time]') && x.querySelector('.truncate'))
            if (el) el.querySelector('.truncate').style.maxWidth = '30px'
          }
          if (!el) return false
          el.setAttribute('data-r26-probe', '')
          return true
        }, { sel, pick })
        if (!marked) fail(`R26 ${what}:找不到觸發點(${sel})`)
        await settle()
        if (pick === 'truncated-link keyboard') { // 真的按 Tab 走過去
          for (let i = 0, at = false; i < 40 && !at; i++) { await page.keyboard.press('Tab'); at = await page.evaluate(() => document.activeElement?.hasAttribute('data-r26-probe')) }
        } else if (/tag|keyboard/.test(pick ?? '')) { await page.keyboard.press('Shift'); await page.focus('[data-r26-probe]') } // 按過鍵再聚焦 = 鍵盤停上去
        else await page.hover('[data-r26-probe]', { timeout: 10_000 })
        // 開著 = 有一份開著的提示內容,且它屬於這個觸發點(Radix 寫在觸發點上的開關狀態是開,或觸發點的 aria-describedby 指到它;有框的連結由整個欄位出,外框不寫開關狀態 → 認位置:提示離包住這個連結的外框 8px,truncated-text.spec.md「離外框 8px」)。
        // 切換項目(SegmentedControl / Chip)的 data-state 是選中記號(on / off),提示的開關狀態在 data-tooltip-state(lib/toggle-under-tooltip.tsx,2026-12-01)
        await waitFor(({ tip, inField }) => {
          const t = document.querySelector('[data-r26-probe]'), node = document.querySelector(tip)
          if (inField) {
            const f = t?.closest('[data-field-mode]')?.getBoundingClientRect(), b = node?.closest('[data-radix-popper-content-wrapper]').getBoundingClientRect()
            return !!f && !!b && Math.abs(Math.max(f.top - b.bottom, b.top - f.bottom) - 8) < 1 && b.left < f.right && b.right > f.left
          }
          const triggerOpen = ['data-state', 'data-tooltip-state'].some((a) => /^(delayed|instant)-open$/.test(t?.getAttribute(a) ?? ''))
          return !!node && (triggerOpen || t?.getAttribute('aria-describedby') === node.id)
        }, { tip: OPEN_TIP, inField: !!pick?.startsWith('truncated-link') }, `${what} 的提示打開`)
        await settle()
        await mutate('R26')
        const tipText = flat(await page.evaluate((tip) => document.querySelector(tip)?.textContent, OPEN_TIP))
        const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.querySelector("[data-r26-probe]")' })
        if (!result.objectId) fail(`R26 ${what}:CDP 拿不到觸發點`)
        const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
        const name = flat(nodes[0]?.name?.value), desc = flat(nodes[0]?.description?.value)
        if (!tipText) fail(`R26 ${what}:提示開著卻讀不到提示字`)
        const times = desc.split(tipText).length - 1, spoken = `名稱「${name}」、描述「${desc}」`
        if (kind === 'both' ? name.includes(tipText) : kind === 'once' && !name.includes(tipText)) fail(`R26 ${what}:${spoken}、提示「${tipText}」—— 這一格量不到「${kind}」`)
        if (kind === 'once') rec('R26', times === 0, `${what}:${spoken} —— 同一句念兩次`)
        if (kind === 'own') rec('R26', desc === tipText, `${what}:${spoken} —— 原因應該剛好念一次「${tipText}」`)
        if (kind === 'both') rec('R26', desc === tipText, `${what}:${spoken}≠ 提示全文「${tipText}」—— 該念的說明被拿掉了`)
        await page.mouse.move(0, 0)
      }
      await cdp.detach().catch(() => {})
    }

    // R29 「念過了」的邊界(BL-1363):[說明, 觸發點, 提示, 念過了嗎, 提示的 visibility]。說念過的,那句一定要在瀏覽器給的名稱、值、描述裡;
    // 說沒念過的,那句一定不能是瀏覽器給的名稱的一整段。對不上 = 這張表寫錯(儀器失效),不是程式錯。
    {
      const SOURCE = 'components/Tooltip/tooltip-trigger-name.ts'
      const broken = mutateRow === 'ALL' || mutateRow === 'R29' ? mutantFor(ROOT, SOURCE, (src) => R29_BREAKS.reduce((text, [from, to]) => replaceOnce(text, from, to), src)) : undefined
      const code = await bundleDsHarness({ root: ROOT, harnessName: 'already-said.tsx', harness: `import { alreadySaid } from '@/design-system/${SOURCE.slice(0, -3)}'\nwindow.__alreadySaid = alreadySaid`, mutate: broken })
      broken?.assertApplied()
      const cdp = await page.context().newCDPSession(page), flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim(), bare = (t) => String(t ?? '').replace(/\s/g, '')
      await page.goto('about:blank'); await cdp.send('Accessibility.enable'); await page.addScriptTag({ content: code })
      for (const [what, trigger, tip, said, visibility = 'visible'] of R29_CASES) {
        const got = await page.evaluate(({ trigger, tip, visibility }) => {
          document.body.innerHTML = `<div id="at">${trigger}</div><div id="tip" role="tooltip" style="visibility:${visibility}">${tip}</div>`
          const el = window.__r29 = document.querySelector('[data-at]') ?? document.querySelector('#at').firstElementChild
          el.focus()
          return { said: window.__alreadySaid(el, document.querySelector('#tip')), words: document.querySelector('#tip').textContent }
        }, { trigger, tip, visibility })
        const { result } = await cdp.send('Runtime.evaluate', { expression: 'window.__r29' }), { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
        const ax = nodes[0], name = flat(ax?.name?.value), all = bare([name, ax?.value?.value, ax?.description?.value].join(''))
        if (said ? !all.includes(bare(got.words)) : ` ${name} `.includes(` ${flat(got.words)} `)) fail(`R29 ${what}:表上寫「${said ? '念過' : '沒念過'}」,瀏覽器給的名稱是「${name}」`)
        rec('R29', got.said === said, `${what}(名稱「${name}」、提示「${flat(got.words)}」):判成${got.said ? '念過、不掛描述' : '沒念過、又念一次'}`)
      }
      await cdp.detach().catch(() => {})
    }

    // R28 整塊藏起來再切回來,第一格的停點就對(BL-1373;tag.spec.md「A11y 預設」Keyboard:只有放不下的標籤停得到):
    // 藏著時放字的那一格寬 0,被當成放不下的話,切回來第一格每一顆都是停點,下一格才拿掉。
    // 第一格 = 那一格裡最後一個尺寸觀察的回呼才讀(元件自己的先跑完、畫面還沒更新);沒真的藏住、範例裡沒有兩種標籤 = 儀器失效。
    for (const [id, what] of [['design-system-components-tag-展示--dismissable', 'Tag 展示「可移除」'], ['design-system-components-tag-展示--truncation', 'Tag 展示「截斷 + Tooltip」']]) {
      await open(id)
      const hide = await page.evaluate(async () => {
        const root = document.querySelector('#storybook-root')
        window.__tagStops = () => [...document.querySelectorAll('[data-tag-root]')].map((t) => { const x = t.querySelector('[data-tag-text]'); return { name: x.textContent, cut: x.scrollWidth > x.clientWidth, stop: t.tabIndex === 0 } })
        const before = window.__tagStops()
        root.style.setProperty('display', 'none', 'important')
        for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done)) // 讓尺寸觀察與重畫都跑過
        return { before, gone: root.getClientRects().length === 0 }
      })
      if (!hide.gone || !hide.before.some((t) => t.cut) || !hide.before.some((t) => !t.cut)) fail(`R28 ${what}:沒真的藏住,或沒有同時有放得下與放不下的標籤(${JSON.stringify(hide)})`)
      await mutate('R28')
      const first = await page.evaluate(() => new Promise((done) => {
        document.querySelector('#storybook-root').style.removeProperty('display')
        requestAnimationFrame(() => { const mark = document.createElement('i'); document.body.append(mark); const last = new ResizeObserver(() => { last.disconnect(); mark.remove(); done(window.__tagStops()) }); last.observe(mark) })
      }))
      const wrong = first.filter((t) => t.stop !== t.cut)
      rec('R28', wrong.length === 0, `${what}切回來第一格:${wrong.map((t) => `「${t.name}」${t.cut ? '放不下卻不是停點' : '放得下卻是停點'}`).join('、')}`)
    }

    // R27 浮層裡的勾選清單,讀屏拿得到每一列勾了沒(2026-12-01,BL-162;command.spec.md「A11y 預設」勾選列):
    // 點一列切換之後,讀瀏覽器算好的無障礙樹(CDP Accessibility.getPartialAXTree,不讀屬性 —— M37)裡每一個選項的 checked,
    // 必須等於它的勾選框畫出來的狀態(勾 = true、沒勾 = false、部分 = mixed)。cmdk 的 aria-selected 跟的是反白游標:
    // 被點的那一列剛好也是游標所在,修前讀屏把它念成「已選」—— 不管它是被勾上還是被點掉。
    // 三格 = 同一個根因(CommandItem checkbox)的三個消費者;勾選框找不到、點了畫面沒變 = 儀器失效,不讀成通過。
    {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Accessibility.enable')
      const OPTION = '[cmdk-item][role="option"]'
      const CHECK_CASES = [
        ['design-system-components-popover-展示--open-snapshot', null, 'Popover 展示「開啟狀態」(依狀態篩選)'],
        ['design-system-components-selectmenu-展示--multi-select', '#storybook-root [role="combobox"]', 'SelectMenu 展示「多選」'],
        ['design-system-components-calendar-展示--workspace-event-sources', null, 'Calendar 展示「多個來源」的「來源」浮層'],
      ]
      const drawn = () => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((o) => ({
        name: o.textContent.replace(/\s+/g, ' ').trim(),
        box: o.querySelector('button[role="checkbox"]')?.getAttribute('data-state') ?? null,
      })), OPTION)
      for (const [id, opener, what] of CHECK_CASES) {
        await open(id)
        if (opener) {
          const t = await page.$(opener)
          if (!t) fail(`R27 ${what}:找不到開清單的觸發點(${opener})`)
          await t.click()
        }
        await waitFor((sel) => {
          const all = [...document.querySelectorAll(sel)]
          return all.length >= 2 && all.every((o) => o.querySelector('button[role="checkbox"]'))
        }, OPTION, `${what} 的勾選列(至少兩列、每列有勾選框)`)
        await settle()
        const before = await drawn()
        const target = await page.$$(OPTION).then((all) => all[1])
        await target.click()
        await waitFor(({ sel, was }) => document.querySelectorAll(sel)[1]?.querySelector('button[role="checkbox"]')?.getAttribute('data-state') !== was,
          { sel: OPTION, was: before[1].box }, `${what}:點「${before[1].name}」之後勾選框換狀態`)
        await settle()
        await mutate('R27')
        const after = await drawn()
        const wrong = []
        for (let i = 0; i < after.length; i++) {
          const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelectorAll(${JSON.stringify(OPTION)})[${i}]` })
          if (!result.objectId) fail(`R27 ${what}:CDP 拿不到第 ${i + 1} 列`)
          const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
          const checked = nodes[0]?.properties?.find((p) => p.name === 'checked')?.value?.value ?? '(沒有)'
          const want = { checked: 'true', unchecked: 'false', indeterminate: 'mixed' }[after[i].box]
          if (String(checked) !== want) wrong.push(`「${after[i].name}」畫的是 ${after[i].box}、讀屏 checked = ${checked}`)
        }
        rec('R27', wrong.length === 0, `${what}(點了「${before[1].name}」之後):${wrong.join(';')}`)
        await page.keyboard.press('Escape')
        await page.mouse.move(0, 0)
      }
      await cdp.detach().catch(() => {})
    }

    // R8 Elevation 層級對比
    await open('design-system-tokens-elevation--overview')
    await mutate('R8')
    const ov = await page.evaluate(() => {
      const box = (t) => [...document.querySelectorAll('#storybook-root span')].find((s) => s.textContent.trim() === t)?.parentElement?.getBoundingClientRect()
      const a = box('Card（100）'), b = box('Popover（200）')
      if (!a || !b) return null
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return { w, h }
    })
    if (!ov) fail('Elevation 總覽找不到 Card(100)/ Popover(200)兩張卡')
    rec('R8', ov.w > 0 && ov.h > 0, `層級對比兩張卡重疊 ${Math.max(0, ov.w).toFixed(0)} × ${Math.max(0, ov.h).toFixed(0)}px`)

    // R9 Sheet 編輯改名
    await open('design-system-components-sheet-展示--edit-user-right')
    const trig = async () => (await page.$('#storybook-root button:has-text("編輯")')) ?? (await page.$('#storybook-root button:has-text("檢視成員詳情")'))
    let tb = await trig()
    if (!tb) fail('Sheet 編輯成員:找不到觸發鈕')
    await tb.click()
    await waitFor(() => !!document.querySelector('[role="dialog"][data-state="open"] input'), null, 'Sheet 編輯表單打開')
    const name = await page.$('[role="dialog"][data-state="open"] input')
    await name.click({ clickCount: 3 })
    await page.keyboard.type('Ada Lin')
    const save = await page.$('[role="dialog"][data-state="open"] button:has-text("儲存變更")')
    if (!save) fail('Sheet 編輯成員:找不到「儲存變更」')
    await save.click()
    await page.waitForFunction(() => !document.querySelector('[role="dialog"][data-state="open"]'), null, { timeout: 5000 }).catch(() => fail('Sheet 編輯成員:存檔後側板沒關'))
    await settle()
    tb = await trig()
    const trigText = (await tb?.textContent())?.trim() ?? ''
    await tb.click()
    await waitFor(() => !!document.querySelector('[role="dialog"][data-state="open"] h2'), null, 'Sheet 再次打開')
    await mutate('R9')
    const title = await page.evaluate(() => document.querySelector('[role="dialog"][data-state="open"] h2')?.textContent?.trim())
    rec('R9', title === 'Ada Lin' && trigText.includes('Ada Lin'), `存成 Ada Lin 後:標題「${title}」、觸發鈕「${trigText}」`)

    // R10 通知清單地標名稱
    await open('design-system-components-toast-展示--interactive')
    await mutate('R10')
    const region = await page.evaluate(() => document.querySelector('section[aria-label][tabindex="-1"]')?.getAttribute('aria-label') ?? null)
    if (region == null) fail('Toast 展示:找不到 sonner 通知清單 <section>')
    rec('R10', /^通知/.test(region) && !/Notifications/.test(region), `通知清單地標名稱「${region}」`)

    // R11 預設文案
    await open('design-system-components-coachmark-展示--multi-step-tour')
    await waitFor(() => !!document.querySelector('[role="dialog"].w-80'), null, 'Coachmark 多步導覽卡片')
    await mutate('R11')
    const coachText = await page.evaluate(() => document.querySelector('[role="dialog"].w-80')?.textContent ?? '')
    const enCoach = ['Next', 'Skip', 'Previous', 'Done', ' of '].filter((w) => coachText.includes(w))
    rec('R11', enCoach.length === 0 && coachText.includes('第 1 步，共 3 步'), `Coachmark 多步導覽卡片:英文預設 ${enCoach.join(' / ') || '-'};步驟計數${coachText.includes('第 1 步，共 3 步') ? '是' : '不是'}「第 1 步，共 3 步」`)
    await open('design-system-components-profilecard-設計規格--section-matrix')
    await mutate('R11')
    // 只看元件畫出來的字(葉節點全文 = 預設詞),不看規格頁的說明表格與段落(那裡寫 View more 是在講區塊名)
    const enPc = await page.evaluate(() => {
      const words = ['Chat', 'Audio call', 'Online', 'Away', 'Busy', 'Offline', 'Status message', 'Employee number', 'View more']
      const leaves = [...document.querySelectorAll('#storybook-root *')].filter((e) => !e.closest('table') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      return [...new Set(leaves.map((e) => e.textContent.trim()).filter((t) => words.includes(t)))]
    })
    rec('R11', enPc.length === 0, `ProfileCard 設計規格「區塊矩陣」英文預設:${enPc.join(' / ') || '-'}`)

    // R16 Coachmark 頁腳:按鈕群靠右(單步卡沒有計數也一樣)、primary 是最右那一顆
    for (const [id, what] of [['design-system-components-coachmark-展示--feature-discovery', '單步驟新功能介紹'], ['design-system-components-coachmark-展示--multi-step-tour', '多步新手導覽']]) {
      await open(id)
      await waitFor(() => !!document.querySelector('[role="dialog"].w-80'), null, `Coachmark ${what} 卡片`)
      await settle()
      await mutate('R16')
      const f = await page.evaluate(() => {
        const card = document.querySelector('[role="dialog"].w-80')
        const btns = [...card.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0 && !b.getAttribute('aria-label'))
        const footer = btns.at(-1)?.closest('div')?.parentElement
        if (!footer || !btns.length) return null
        const fs = getComputedStyle(footer), fr = footer.getBoundingClientRect()
        const contentRight = fr.right - parseFloat(fs.paddingRight)
        const last = btns.reduce((a, b) => (b.getBoundingClientRect().right > a.getBoundingClientRect().right ? b : a))
        return { gap: contentRight - last.getBoundingClientRect().right, lastText: last.textContent.trim(), lastPrimary: last.classList.contains('bg-primary'), primaries: btns.filter((b) => b.classList.contains('bg-primary')).length }
      })
      if (!f) fail(`Coachmark ${what}:找不到頁腳按鈕`)
      rec('R16', Math.abs(f.gap) <= 1 && f.lastPrimary && f.primaries === 1, `${what}:最右一顆「${f.lastText}」${f.lastPrimary ? '是' : '不是'} primary、離頁腳右緣 ${f.gap.toFixed(1)}px`)
    }

    // R17 / R18 Coachmark 媒體區貼齊(2026-11-13;coachmark.spec.md「Media 區規則」位置:媒體區是外殼的一個分區,與 Header / Body / Footer 同層、分區之間相接;
    // layoutSpace.spec.md 規則 2「適用範圍與量法三點」(1) 結構分區不套表【AI 推導 2026-11-13】—— user 沒有逐字講過這一段):
    // 量媒體區外框(Radix AspectRatio 的外包層)到外殼內緣 / 標題列底的距離,等媒體區本身出現、開場動畫跑完才量;md / lg。
    // 有標題列(多步新手導覽)→ 上緣貼標題列的分隔線;沒有(單步驟新功能介紹)→ 貼外殼頂。範例的標題列有無與登記不符 = 量的不是原本那一格 → 儀器失效。
    for (const [id, what, wantHeader] of [['design-system-components-coachmark-展示--feature-discovery', '單步驟新功能介紹(沒有標題列)', false], ['design-system-components-coachmark-展示--multi-step-tour', '多步新手導覽(有標題列)', true]]) {
      for (const density of ['md', 'lg']) {
        await open(id, { density })
        await waitFor(() => !!document.querySelector('[role="dialog"] [data-radix-aspect-ratio-wrapper]'), null, `Coachmark ${what} 的媒體區`)
        await waitFor(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming?.().iterations === Infinity), null, `Coachmark ${what} 開場動畫跑完`)
        const readMedia = () => page.evaluate(() => {
          const m = document.querySelector('[role="dialog"] [data-radix-aspect-ratio-wrapper]')
          const shell = m?.closest('[role="dialog"]')
          if (!m || !shell) return null
          const num = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0
          const sb = shell.getBoundingClientRect(), mb = m.getBoundingClientRect()
          const head = shell.querySelector('[data-slot="surface-header"]')
          return {
            header: !!head, width: mb.width, height: mb.height,
            left: mb.left - (sb.left + num(shell, 'borderLeftWidth')), right: (sb.right - num(shell, 'borderRightWidth')) - mb.right,
            top: head ? mb.top - head.getBoundingClientRect().bottom : mb.top - (sb.top + num(shell, 'borderTopWidth')),
          }
        })
        await mutate('R17')
        const top = await readMedia()
        if (!top || !(top.width > 0) || !(top.height > 0)) fail(`Coachmark ${what}(${density}):找不到媒體區或它沒有尺寸`)
        if (top.header !== wantHeader) fail(`Coachmark ${what}(${density}):這則範例應${wantHeader ? '有' : '沒有'}標題列,實際${top.header ? '有' : '沒有'}—— 範例換了,量的不是原本那一格`)
        rec('R17', Math.abs(top.top) <= 0.5, `${what} ${density}:媒體區上緣離${wantHeader ? '標題列底(分隔線)' : '外殼內緣頂'} ${top.top.toFixed(1)}px,應 0`)
        await mutate('R18')
        const sidesOfMedia = await readMedia()
        if (!sidesOfMedia) fail(`Coachmark ${what}(${density}):媒體區不見了`)
        rec('R18', Math.abs(sidesOfMedia.left) <= 0.5 && Math.abs(sidesOfMedia.right) <= 0.5, `${what} ${density}:媒體區離外殼內緣 左 ${sidesOfMedia.left.toFixed(1)} / 右 ${sidesOfMedia.right.toFixed(1)}px,應 0 / 0`)
      }
    }

    // R19 / R20 Coachmark 高度與捲動(2026-11-22 A63-COACHMARK;coachmark.spec.md「高度與捲動」,user 11-22「丙」):量在 1280×800(PV4 量到第 3 行被蓋的尺寸)。
    // 選擇器只認 role=dialog、說明 <p>、頁腳 [data-popover-footer]、Radix ScrollArea viewport —— 修前建置(沒有內容區)照樣量得到,R19 可當天然對照組。
    const readCoach = () => page.evaluate(() => {
      const shell = document.querySelector('[role="dialog"][data-state="open"]')
      if (!shell) return null
      const desc = [...shell.querySelectorAll('p')].pop()
      const foot = shell.querySelector('[data-popover-footer]')
      const head = shell.querySelector('[data-slot="surface-header"]')
      const vp = shell.querySelector('[data-radix-scroll-area-viewport]')
      const r = (el) => el?.getBoundingClientRect()
      const sb = r(shell), db = r(desc), fb = r(foot), hb = r(head)
      return {
        hasDesc: !!desc, hasFoot: !!foot, hasHead: !!head, lines: desc ? Math.round(db.height / (parseFloat(getComputedStyle(desc).lineHeight) || 21)) : 0,
        descBottom: db?.bottom ?? 0, footTop: fb?.top ?? 0, footBottom: fb?.bottom ?? 0, headTop: hb?.top ?? 0, headBottom: hb?.bottom ?? 0,
        shellTop: sb.top, shellBottom: sb.bottom, winH: window.innerHeight,
        vp: vp ? { tab: vp.getAttribute('tabindex'), sh: vp.scrollHeight, ch: vp.clientHeight, st: vp.scrollTop } : null,
        activeIsVp: !!vp && document.activeElement === vp,
      }
    })
    const settleCoach = (what) => waitFor(() => !!document.querySelector('[role="dialog"][data-state="open"] [data-popover-footer]') && document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming?.().iterations === Infinity), null, what)
    await page.setViewportSize({ width: 1280, height: 800 })
    try {
      for (const density of ['md', 'lg']) {
        await open('design-system-components-coachmark-展示--tips-multi-step', { density })
        await settleCoach(`Coachmark 多步提示(${density})打開、開場動畫跑完`)
        await mutate('R19')
        await settle()
        const m = await readCoach()
        if (!m || !m.hasDesc || !m.hasFoot) fail(`Coachmark 多步提示(${density}):讀不到卡片 / 說明 / 頁腳`)
        // 第 1 步說明要真的是 3 行(PV4 的那一格);少於 3 行 = 範例換了,量的不是原本那一格
        if (!SELFTEST && m.lines < 3) fail(`Coachmark 多步提示(${density}):第 1 步說明只有 ${m.lines} 行 —— 範例換了,R19 量不到 3 行那一格`)
        const gap = m.footTop - m.descBottom
        const tabStop = m.vp?.tab === '0'
        rec('R19', gap >= -0.5 && !tabStop && m.shellBottom <= m.winH + 0.5, `多步提示 ${density} 1280×800:說明底 → 頁腳頂 ${gap.toFixed(1)}px(應 ≥ 0)${tabStop ? ';放得下卻把內容區排進 Tab 順序' : ''};外殼底 ${m.shellBottom.toFixed(1)} / 視窗 ${m.winH}`)
      }
      for (const density of ['md', 'lg']) {
        await open('design-system-components-coachmark-展示--long-content', { density })
        await settleCoach(`Coachmark 捲動回歸量測夾具(${density})打開、開場動畫跑完`)
        await mutate('R20')
        await settle()
        const a = await readCoach()
        if (!a || !a.hasDesc || !a.hasFoot || !a.hasHead) fail(`Coachmark 捲動回歸量測夾具(${density}):讀不到卡片 / 說明 / 標題列 / 頁腳`)
        const overflows = !!a.vp && a.vp.sh - a.vp.ch > 1
        // 夾具沒有真的超過可用高度 = 量不到捲動(儀器失效);拆掉修法的對照組不檢查這點
        if (!SELFTEST && !overflows) fail(`Coachmark 捲動回歸量測夾具(${density}):內容區沒有超過可用高度(scrollHeight ${a.vp?.sh} / clientHeight ${a.vp?.ch})—— 夾具量不到捲動`)
        // 鍵盤:焦點在外殼(開啟時 focus content 容器)→ Tab 最多 4 下要到內容區,再按 End 捲到底
        let tabs = 0
        for (; tabs < 4; tabs++) {
          if ((await readCoach())?.activeIsVp) break
          await page.keyboard.press('Tab')
        }
        const reached = !!(await readCoach())?.activeIsVp
        if (reached) {
          await page.keyboard.press('End')
          await page.waitForFunction(() => { const v = document.querySelector('[role="dialog"][data-state="open"] [data-radix-scroll-area-viewport]'); return !!v && v.scrollTop + v.clientHeight >= v.scrollHeight - 1 }, null, { timeout: 3000, polling: 'raf' }).catch(() => {})
        }
        const b = await readCoach()
        if (!b) fail(`Coachmark 捲動回歸量測夾具(${density}):按鍵後卡片不見了`)
        const inShell = b.headTop >= b.shellTop - 0.5 && b.footBottom <= b.shellBottom + 0.5
        const inWin = b.shellTop >= -0.5 && b.shellBottom <= b.winH + 0.5
        const scrolled = (b.vp?.st ?? 0) > 0
        const gap = b.footTop - b.descBottom
        rec('R20', overflows && reached && scrolled && gap >= -0.5 && inShell && inWin,
          `捲動回歸量測夾具 ${density} 1280×800:內容區${overflows ? '' : '沒有'}捲得動(${b.vp?.sh}/${b.vp?.ch})、Tab ${reached ? `${tabs} 下到得了` : '到不了'}內容區、End 後 scrollTop ${b.vp?.st ?? '-'}、說明底 → 頁腳頂 ${gap.toFixed(1)}px;標題列 / 頁腳${inShell ? '' : '不'}在外殼內(頁腳底 ${b.footBottom.toFixed(1)} / 外殼底 ${b.shellBottom.toFixed(1)})、外殼${inWin ? '' : '不'}在視窗內`)
      }
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 })
    }

    // R12 Dialog 成員名片
    await open('design-system-components-dialog-展示--list-body')
    // 「查看成員」按了才開(D2 甲,2026-10-28)
    await page.getByRole('button', { name: '查看成員' }).click({ timeout: 10_000 }).catch(() => {})
    await waitFor(() => !!document.querySelector('[role="dialog"][data-state="open"] [role="listitem"]'), null, '成員列表打開')
    const row = await page.evaluate(() => { const li = document.querySelector('[role="dialog"][data-state="open"] [role="listitem"]'); return li ? [...li.querySelectorAll('span')].map((s) => s.textContent.trim()).filter(Boolean) : null })
    await openHoverCard('[role="dialog"][data-state="open"] [role="listitem"] [role="img"]', '第一位成員的頭像')
    await mutate('R12')
    const card = await page.evaluate(() => {
      const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')].pop()
      if (!c) return null
      const items = Object.fromEntries([...c.querySelectorAll('dt')].map((dt) => [dt.textContent.trim(), dt.nextElementSibling?.textContent.trim()]))
      return { items, text: c.textContent }
    })
    if (!card || !row) fail('Dialog 主體放清單:名片或列資料讀不到')
    const parts = (row.find((t) => t.includes('｜')) ?? '').split('｜')
    const id = card.items.ID, emp = card.items['員工編號'] ?? card.items['Employee number']
    const contradict = /(線上|Online)/.test(card.text) && /(休假|Out of Office)/.test(card.text)
    rec('R12', id === parts[1] && emp === parts[2] && !contradict, `列上「${parts.join('｜')}」;名片 ID ${id}、員工編號 ${emp}${contradict ? ';線上卻寫休假' : ''}`)

    // R21–R24 兩欄 dialog 組合(overlay-surface.spec.md「兩欄 dialog 組合 canonical」;2026-11-26 C14 擴到「左導覽 + 右內容」)。
    // 兩則兩欄範例(設定類 + 工作項詳情類)× md / lg;每一列在新開的頁面上量(拆法不漏到別列)。按了才開(D2 甲),等對話框動畫跑完才量。
    // 選擇器只認 role=dialog、[data-dialog-body](兩欄區;dialog.tsx 開啟焦點的標記)、[data-slot="surface-header"]、[data-dismiss](×)、Radix 捲動區 viewport。
    const TWO_PANE = [
      ['design-system-components-dialog-展示--extra-large-settings', '個人設定', '兩欄個人設定'],
      ['design-system-components-dialog-展示--extra-large-two-column', '開啟任務詳情', '兩欄記錄詳情'],
    ]
    for (const [storyId, trigger, what] of TWO_PANE) {
      for (const density of ['md', 'lg']) {
        for (const row of ['R21', 'R22', 'R23', 'R24', 'R25']) {
          await open(storyId, { density })
          await page.getByRole('button', { name: trigger, exact: true }).click({ timeout: 10_000 }).catch(() => {})
          await waitFor(() => {
            const d = document.querySelector('[role="dialog"][data-state="open"]')
            return !!d?.querySelector('[data-dialog-body]') && d.getAnimations({ subtree: true }).every((a) => a.playState !== 'running')
          }, null, `${what}(${density})對話框打開`)
          await mutate(row)
          const m = await page.evaluate(() => {
            const d = document.querySelector('[role="dialog"][data-state="open"]')
            const split = d?.querySelector('[data-dialog-body]')
            const header = d?.querySelector('[data-slot="surface-header"]')
            if (!d || !split || !header) return null
            const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
            const cols = [...split.children].filter(vis)
            const dr = d.getBoundingClientRect(), dcs = getComputedStyle(d)
            const inner = { left: dr.left + parseFloat(dcs.borderLeftWidth), right: dr.right - parseFloat(dcs.borderRightWidth) }
            const hr = header.getBoundingClientRect(), hcs = getComputedStyle(header)
            const VP = '[data-radix-scroll-area-viewport]'
            // R22:× 與標題列裡的按鈕
            const xs = [...d.querySelectorAll('[data-dismiss]')].filter(vis)
            const x = xs[0]
            const headerButtons = [...header.querySelectorAll('button')].filter(vis)
            const xr = x?.getBoundingClientRect()
            // R23:每欄的捲動區;捲一欄,看另一欄與標題列有沒有跟著動
            const vps = cols.map((c) => [...c.querySelectorAll(VP)].filter(vis))
            const scroll = cols.map((c, i) => {
              const vp = vps[i][0]
              if (!vp) return { ok: false, why: `第 ${i + 1} 欄沒有捲動區` }
              const others = cols.filter((_, j) => j !== i)
              // 另一欄的內容層(捲動區裡的第一層):那一欄被帶著捲,它的頂就會動
              const firstOf = (col) => { const v = col.querySelector(VP); return v?.firstElementChild ?? v ?? col }
              const before = { header: hr.top, others: others.map((o) => { const f = firstOf(o); return f ? f.getBoundingClientRect().top : NaN }), otherScroll: others.map((o) => o.querySelector(VP)?.scrollTop ?? 0) }
              const spacer = document.createElement('div')
              spacer.style.cssText = 'height:3000px;flex:none'
              ;(vp.firstElementChild ?? vp).appendChild(spacer)
              vp.scrollTop = 400
              const moved = vp.scrollTop
              const after = { header: header.getBoundingClientRect().top, others: others.map((o) => { const f = firstOf(o); return f ? f.getBoundingClientRect().top : NaN }), otherScroll: others.map((o) => o.querySelector(VP)?.scrollTop ?? 0) }
              vp.scrollTop = 0
              spacer.remove()
              const still = Math.abs(after.header - before.header) <= 0.5 && after.others.every((t, j) => Math.abs(t - before.others[j]) <= 0.5) && after.otherScroll.every((s, j) => s === before.otherScroll[j])
              return { ok: moved > 0 && still, why: `第 ${i + 1} 欄捲了 ${moved}px${still ? '' : `;另一欄或標題列跟著動(標題列 ${before.header.toFixed(1)} → ${after.header.toFixed(1)}、另一欄第一個東西 ${before.others.map((t) => t.toFixed(1))} → ${after.others.map((t) => t.toFixed(1))})`}` }
            })
            // R24:右欄
            const right = cols[cols.length - 1]
            const rr = right?.getBoundingClientRect()
            const rvp = right ? vps[cols.length - 1][0] : null
            const secondHeader = right ? [...right.querySelectorAll('[data-slot="surface-header"], header, [data-slot="chrome-header"]')].filter(vis).length : 0
            const headingsOutside = right ? [...right.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].filter((h) => vis(h) && !h.closest(VP)).length : 0
            return {
              cols: cols.length,
              header: { left: hr.left - inner.left, right: inner.right - hr.right, bottom: hr.bottom },
              colTops: cols.map((c) => c.getBoundingClientRect().top),
              xCount: xs.length,
              xInHeader: !!x && header.contains(x),
              xRightmost: !!xr && headerButtons.every((b) => b === x || b.getBoundingClientRect().right <= xr.right + 0.5),
              xInset: xr ? hr.right - parseFloat(hcs.paddingRight) - xr.right : NaN,
              vpCounts: vps.map((v) => v.length),
              splitInScroller: !!split.closest(VP),
              scroll,
              right: { secondHeader, headingsOutside, vpTopGap: rr && rvp ? rvp.getBoundingClientRect().top - rr.top : NaN },
              // R25:右欄內容上方 = 捲動區頂 → 第一個看得見的內容頂(捲在最上面時);期望值讀那一層的 --layout-space-tight(md 12 / lg 16)
              rightContent: (() => {
                if (!rvp) return null
                rvp.scrollTop = 0
                const body = rvp.querySelector('[data-layout-body]')
                const first = body ? [...body.children].find(vis) : null
                if (!body || !first) return null
                return { gap: first.getBoundingClientRect().top - rvp.getBoundingClientRect().top, tight: parseFloat(getComputedStyle(body).getPropertyValue('--layout-space-tight')), what: first.tagName.toLowerCase() }
              })(),
            }
          })
          if (!m) fail(`${what}(${density}):找不到開著的對話框、兩欄區或標題列`)
          if (!SELFTEST && m.cols !== 2) fail(`${what}(${density}):兩欄區裡看得見的欄有 ${m.cols} 個(應 2)—— 範例換了結構,量不到兩欄`)
          const tag = `${what} ${density}`
          if (row === 'R21') {
            const below = m.colTops.every((t) => t >= m.header.bottom - 0.5)
            rec('R21', m.cols === 2 && Math.abs(m.header.left) <= 0.5 && Math.abs(m.header.right) <= 0.5 && below,
              `${tag}:標題列左離外殼內緣 ${m.header.left.toFixed(1)}、右 ${m.header.right.toFixed(1)}(應 0)${below ? '' : `;有欄的頂(${m.colTops.map((t) => t.toFixed(1)).join(' / ')})高過標題列底 ${m.header.bottom.toFixed(1)}`}`)
          } else if (row === 'R22') {
            rec('R22', m.xCount === 1 && m.xInHeader && m.xRightmost && Math.abs(m.xInset) <= 0.5,
              `${tag}:× ${m.xCount} 顆(應 1)、${m.xInHeader ? '在' : '不在'}標題列裡、${m.xRightmost ? '' : '不是'}最右邊、右緣離標題列內距 ${Number.isNaN(m.xInset) ? '-' : m.xInset.toFixed(1)}(應 0)`)
          } else if (row === 'R23') {
            const bad = m.scroll.filter((s) => !s.ok).map((s) => s.why)
            rec('R23', m.cols === 2 && m.vpCounts.every((n) => n === 1) && !m.splitInScroller && bad.length === 0,
              `${tag}:每欄捲動區數 ${m.vpCounts.join(' / ')}(應各 1)${m.splitInScroller ? ';兩欄被包在同一個捲動區裡' : ''}${bad.length ? `;${bad.join(';')}` : ''}`)
          } else if (row === 'R25') {
            const c = m.rightContent
            if (!c || !Number.isFinite(c.tight)) fail(`${what}(${density}):右欄捲動區裡找不到 data-layout-body 或第一個內容,或讀不到 --layout-space-tight —— 量不到右欄上方`)
            rec('R25', Math.abs(c.gap - c.tight) <= 0.5,
              `${tag}:右欄捲動區頂 → 第一個內容(${c.what})= ${c.gap.toFixed(1)}(應 tight ${c.tight})`)
          } else {
            rec('R24', m.right.secondHeader === 0 && m.right.headingsOutside === 0 && Math.abs(m.right.vpTopGap) <= 0.5,
              `${tag}:右欄標題列 ${m.right.secondHeader} 條(應 0)、捲動區外的標題 ${m.right.headingsOutside} 個(應 0)、捲動區頂離右欄頂 ${Number.isNaN(m.right.vpTopGap) ? '-' : m.right.vpTopGap.toFixed(1)}(應 0)`)
          }
        }
      }
    }

    // R13 ProfileCard 兩欄欄位:值的文字右緣不超過自己那一欄(grid 項目的 min-width:auto 會讓沒有空白的長字串整段撐出欄外,
    // 量 dd 自己的 scrollWidth 量不到 —— 要拿文字範圍的右緣比欄的右緣)
    await open('design-system-components-profilecard-設計規格--overview')
    await mutate('R13')
    const spill = await page.evaluate(() => {
      const out = { cells: 0, bad: [], probeLines: 0 }
      // 合成探針(2026-11-04):名片範例 10-28 改讀共用名錄(稽核 H06 / M102,ID / 員工編號都短),原本靠範例裡的長 Email
      // 才量得到「沒有空白的長值撐出欄外」—— 沒有長值 = 這條量不到東西。寫一個沒有空白的長值進第一個兩欄欄位再量
      const twoCol = [...document.querySelectorAll('#storybook-root dl.grid')].filter((dl) => getComputedStyle(dl).gridTemplateColumns.split(' ').length >= 2)
      const probeDd = twoCol.flatMap((dl) => [...dl.querySelectorAll('dd')])[0]
      const probe = probeDd ? (probeDd.querySelector(':scope > span') ?? probeDd) : null
      if (probe) {
        probe.textContent = 'ada.chen.design-engineering@example.com'
        const r = document.createRange(); r.selectNodeContents(probe)
        out.probeLines = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size
      }
      for (const dl of document.querySelectorAll('#storybook-root dl.grid')) {
        const tracks = getComputedStyle(dl).gridTemplateColumns.split(' ').map(parseFloat)
        if (tracks.length < 2) continue
        const gap = parseFloat(getComputedStyle(dl).columnGap) || 0
        const box = dl.getBoundingClientRect()
        const pl = parseFloat(getComputedStyle(dl).paddingLeft) || 0
        const edges = []; let x = box.left + pl
        for (const w of tracks) { edges.push([x, x + w]); x += w + gap }
        for (const dd of dl.querySelectorAll('dd')) {
          out.cells++
          const item = dd.parentElement.getBoundingClientRect()
          const col = edges.findIndex(([l]) => Math.abs(l - item.left) < 2)
          const r = document.createRange(); r.selectNodeContents(dd)
          const right = Math.max(...[...r.getClientRects()].map((q) => q.right), 0)
          if (col < 0 || right > edges[col][1] + 1) out.bad.push(`${dd.previousElementSibling?.textContent.trim()}「${dd.textContent.trim()}」文字右緣 ${right.toFixed(1)} > 欄右緣 ${col < 0 ? '?' : edges[col][1].toFixed(1)}`)
        }
      }
      return out
    })
    if (!spill.cells) fail('ProfileCard 設計規格 Overview:找不到兩欄欄位(dl.grid dd)')
    // 探針在修好的元件裡必須斷成兩行以上(沒斷 = 欄比字寬,探針沒測到東西 → 儀器失效);拆掉修法的對照組不檢查這點(它本來就不斷、改成溢出)
    if (!SELFTEST && spill.probeLines < 2) fail(`ProfileCard 設計規格 Overview:R13 探針沒有換行(${spill.probeLines} 行)—— 欄比字寬,量不到溢出`)
    rec('R13', spill.bad.length === 0, spill.bad.join('、'))

    // R14 多字欄位值只在空白處斷:把兩個真實的多字值(覆核抓到的「Engineering / Platform」、合成探針「Senior Product Designer」)
    // 寫進左右兩欄,逐字量每個字落在第幾行;換行點落在字中間、而且那個字其實放得進整欄 = 從字中間斷(break-all 的病)。
    // 一個換行都沒量到 = 探針沒測到東西(欄比字寬)→ 儀器失效,不讀成通過
    let wrapsSeen = 0
    for (const density of ['md', 'lg']) {
      await open('design-system-components-profilecard-設計規格--overview', { density })
      await mutate('R14')
      const r = await page.evaluate((samples) => {
        // 只量兩欄並排的欄位(狀態訊息那一份是單欄 grid-cols-1,佔滿卡寬,不是這條要量的窄欄)
        const twoCol = [...document.querySelectorAll('#storybook-root dl.grid')].filter((dl) => getComputedStyle(dl).gridTemplateColumns.split(' ').length >= 2)
        // 寫進值外層那個元素(現行 = dd > span.break-words;2026-10-20 前值直接放在 dd 裡 —— 天然對照組照樣量得到)
        const spans = twoCol.flatMap((dl) => [...dl.querySelectorAll('dd')].map((dd) => dd.querySelector(':scope > span') ?? dd)).filter((sp) => sp.textContent.trim() !== '-')
        if (spans.length < 2) return null
        const ctx = (window.__ovMeasure ??= document.createElement('canvas')).getContext('2d')
        const out = { wraps: 0, bad: [] }
        samples.forEach((text, si) => {
          const sp = spans[si]
          sp.textContent = text
          const node = sp.firstChild
          const colW = sp.closest('dd').getBoundingClientRect().width
          ctx.font = getComputedStyle(sp).font
          let last = -1, lastTop = null
          for (let k = 0; k < text.length; k++) {
            const rg = document.createRange(); rg.setStart(node, k); rg.setEnd(node, k + 1)
            const q = [...rg.getClientRects()].find((x) => x.width > 0)
            if (!q) continue
            if (lastTop != null && q.top - lastTop > 1) {
              out.wraps++
              const between = text.slice(last, k + 1)
              if (!/\s/.test(between)) {
                let a = last; while (a > 0 && !/\s/.test(text[a - 1])) a--
                let b = k; while (b < text.length && !/\s/.test(text[b])) b++
                const word = text.slice(a, b), w = ctx.measureText(word).width
                if (w <= colW) out.bad.push(`「${text.slice(0, k)}|${text.slice(k)}」在「${word}」中間斷(字寬 ${w.toFixed(0)} ≤ 欄寬 ${colW.toFixed(0)})`)
              }
            }
            last = k; lastTop = q.top
          }
        })
        return out
      }, ['Engineering / Platform', 'Senior Product Designer'])
      if (!r) fail('ProfileCard 設計規格 Overview:兩欄欄位裡找不到兩個可寫入的值(dl.grid dd)')
      wrapsSeen += r.wraps
      rec('R14', r.bad.length === 0, `${density}:${r.bad.join('、')}`)
    }
    if (wrapsSeen === 0) fail('R14 兩個多字值在 md / lg 都沒有換行 —— 欄比字寬,探針沒測到換行點')
  } catch (e) {
    if (e instanceof StoryRenderInstrumentError || e?.name === 'StoryRenderInstrumentError') instrument.push(e.message)
    else instrument.push(String(e?.stack ?? e))
  } finally {
    await closeBrowserBetweenRounds(browser).catch(() => {})
    await Promise.race([server.stop?.(), new Promise((r) => setTimeout(r, 3000))]).catch(() => {})
  }
  return out
}

/** 頁面上拆掉修法(--selftest):每列一個,在量測前一刻套上 */
const MUTATIONS = {
  R1: () => { for (const c of document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-theme="dark"][data-state]')) c.classList.remove('text-foreground') },
  R2: () => { for (const c of document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')) c.style.boxShadow = 'none' },
  R3: () => {
    // 拆掉真正的修法:「範例在上、說明在下」的並排列靠下對齊(items-end)改回修前的 items-center(OV-13:說明差 9.5px)。
    // 兩列都拆:HoverCard 那一列 2026-12-28 起兩個範例一樣高(都是一行字),拆了也看不出來;CircularProgress 那一列 24 / 21px,拆了差 1.5px
    // 2026-11-04 前對照組是把 TriggerShowcase 第一則「trigger:」說明加 margin-top 6px —— 那三則說明 10-28 隨稽核 M017 拿掉後,
    // 對照組只剩 HoverCard 原則頁這列,而 items-end 的列裡加 margin-top 位置不變(群組往上長)= 對照組不會紅(量具無效)
    const cap = [...document.querySelectorAll('#storybook-root p')].find((x) => x.textContent.trim() === 'Tooltip(純文字提示)')
    for (const row of [cap?.parentElement?.parentElement, document.querySelector('#storybook-root [data-example-completion]')]) if (row) row.style.alignItems = 'center'
  },
  R4: () => { const a = [...document.querySelectorAll('#storybook-root a')].find((x) => /@Ada Chen/.test(x.textContent)); if (a) { a.setAttribute('tabindex', '-1'); a.setAttribute('title', '此設定影響全域') } },
  R5: () => { for (const b of document.querySelectorAll('[role="dialog"].w-80 button')) b.replaceWith(b.cloneNode(true)) },
  R6: () => {
    const caps = [...document.querySelectorAll('#storybook-root span')].filter((s) => /^(light|dark) mode$/.test(s.textContent.trim()))
    for (const c of caps) { c.nextElementSibling?.removeAttribute('data-theme'); if (/dark/.test(c.textContent)) c.parentElement.setAttribute('data-theme', 'dark') }
  },
  R7: () => { for (const d of document.querySelectorAll('[role="dialog"][data-state="open"]')) d.setAttribute('aria-describedby', 'radix-missing-description') },
  R8: () => { const p = [...document.querySelectorAll('#storybook-root span')].find((s) => s.textContent.trim() === 'Popover（200）')?.parentElement; if (p) { p.style.left = 'auto'; p.style.right = '0px'; p.style.top = 'auto'; p.style.bottom = '0px' } },
  R9: () => { const h = document.querySelector('[role="dialog"][data-state="open"] h2'); if (h) h.textContent = 'Ada Chen' },
  R10: () => { document.querySelector('section[aria-label][tabindex="-1"]')?.setAttribute('aria-label', 'Notifications alt+T') },
  R11: () => {
    const b = document.querySelector('[role="dialog"].w-80 button:last-child')
    if (b) b.append(' Next')
    else { const t = document.querySelector('#storybook-root button'); if (t) t.textContent = 'Chat' }
  },
  R12: () => {
    const c = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-state]')].pop()
    const dds = c ? [...c.querySelectorAll('dd')] : []
    const id = [...(c?.querySelectorAll('dt') ?? [])].find((dt) => dt.textContent.trim() === 'ID')?.nextElementSibling
    const emp = [...(c?.querySelectorAll('dt') ?? [])].find((dt) => /員工編號|Employee number/.test(dt.textContent))?.nextElementSibling
    if (id && emp) { const t = id.textContent; id.textContent = emp.textContent; emp.textContent = t } else if (dds[0]) dds[0].textContent = 'X'
  },
  // R13:2026-10-20 前的形狀 —— 欄位值沒有斷行處理
  R13: () => { for (const sp of document.querySelectorAll('#storybook-root dl.grid dd span.break-words')) sp.classList.remove('break-words') },
  // R14:2026-10-20 第一版修法 —— 欄位值用 break-all(多字值從字中間斷)
  R14: () => { for (const sp of document.querySelectorAll('#storybook-root dl.grid dd span.break-words')) sp.classList.replace('break-words', 'break-all') },
  // R17:媒體區上方多出 4px(不再貼著標題列的分隔線 / 外殼頂)—— 兩則範例(有 / 沒有標題列)× 兩密度都必紅
  R17: () => { const m = document.querySelector('[role="dialog"] [data-radix-aspect-ratio-wrapper]'); if (m) m.style.marginTop = '4px' },
  // R18:媒體區左邊多出 4px(不再滿版:左離外殼 4、右超出 4)
  R18: () => { const m = document.querySelector('[role="dialog"] [data-radix-aspect-ratio-wrapper]'); if (m) m.style.marginLeft = '4px' },
  // R19:外殼壓回 PV4 量到的可用高度 370px(修前:錨點在 1280×800 視窗正中 → 第 3 行說明被壓到頁腳底下)
  R19: () => { const c = document.querySelector('[role="dialog"][data-state="open"]'); if (c) c.style.maxHeight = '370px' },
  // R20:內容區不縮(拿掉 flex-1 min-h-0 的效果)—— 外殼被可用高度卡住時頁腳被推到外殼外、內容區也不再捲得動
  R20: () => { const c = document.querySelector('[role="dialog"][data-state="open"] [data-coachmark-content]'); if (c) { c.style.flex = 'none'; c.style.minHeight = 'auto' } },
  // R21:標題列只蓋左半(Atlassian 101 範例的形狀:標題列放在左半欄裡)—— 右緣離外殼內緣不再是 0
  R21: () => { const h = document.querySelector('[role="dialog"][data-state="open"] [data-slot="surface-header"]'); if (h) h.style.width = '50%' },
  // R22:× 搬出標題列、浮在右欄右上角(上一輪推薦的乙 / shadcn 設定對話框的形狀)
  R22: () => {
    const d = document.querySelector('[role="dialog"][data-state="open"]')
    const x = d?.querySelector('[data-dismiss]')
    const col = d?.querySelector('[data-dialog-body]')?.lastElementChild
    if (x && col) { col.style.position = 'relative'; x.style.cssText = 'position:absolute;top:12px;right:16px'; col.appendChild(x) }
  },
  // R23:兩欄共用一條捲軸(兩欄區自己捲、欄內捲動區不再是捲動容器)
  R23: () => {
    const split = document.querySelector('[role="dialog"][data-state="open"] [data-dialog-body]')
    if (!split) return
    split.style.overflowY = 'auto'
    for (const vp of split.querySelectorAll('[data-radix-scroll-area-viewport]')) { vp.style.overflow = 'visible'; vp.style.height = 'auto' }
  },
  // R24:右欄頂端多一條標題列(第二條 SurfaceHeader)
  R24: () => {
    const col = document.querySelector('[role="dialog"][data-state="open"] [data-dialog-body]')?.lastElementChild
    if (!col) return
    const bar = document.createElement('div')
    bar.setAttribute('data-slot', 'surface-header')
    bar.style.cssText = 'height:48px;flex:none;border-bottom:1px solid currentColor'
    bar.textContent = '通知'
    col.prepend(bar)
  },
  // R25:右欄上方改成 8(H24a 決策卡選項 B「右欄上方改 8,跟左欄底色齊」的形狀)—— 不再是 tight
  R25: () => {
    const body = document.querySelector('[role="dialog"][data-state="open"] [data-dialog-body]')?.lastElementChild?.querySelector('[data-radix-scroll-area-viewport] [data-layout-body]')
    if (body) body.style.setProperty('padding-top', '8px', 'important')
  },
  // R26:拿掉修法 = 回到 Radix 預設 —— 該念一次的格把提示的 id 接回 aria-describedby(常駐的留著);該念兩個的格反過來拿掉它(= 把該念的描述一起拿掉的錯修法)
  R26: () => {
    const t = document.querySelector('[data-r26-probe]')
    // 開著的提示給讀屏的那一份:內容本身(react-tooltip 1.4 沒有 aria-label 時)或內容裡的 VisuallyHidden(1.2 / 有 aria-label),同 R26 量測的 OPEN_TIP
    const tip = document.querySelector('[data-radix-popper-content-wrapper] > [role="tooltip"]:not([data-state="closed"]), [data-radix-popper-content-wrapper] > :not([data-state="closed"]) > [role="tooltip"]')
    if (!t || !tip) return
    const own = (t.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== tip.id)
    if (t.getAttribute('aria-describedby')?.split(' ').includes(tip.id)) t.removeAttribute('aria-describedby')
    else t.setAttribute('aria-describedby', [...own, tip.id].join(' '))
  },
  // R29:拆法在原始碼(R29_BREAKS),頁面上不用動
  R29: () => {},
  // R28:拿掉修法 = 藏著時寬 0 被當成放不下 —— 每一顆標籤都掛上停點
  R28: () => { for (const t of document.querySelectorAll('[data-tag-root]')) t.tabIndex = 0 },
  // R27:拿掉修法 = 回到 2026-12-01 前 —— 選項上沒有 aria-checked,只剩 cmdk 跟著游標走的 aria-selected
  R27: () => { for (const o of document.querySelectorAll('[cmdk-item][role="option"]')) o.removeAttribute('aria-checked') },
  // R16:照 action-bar :109「沒有標題 → 靠左」的錯誤推論把頁腳改成靠左(單步卡)
  R16: () => { const card = document.querySelector('[role="dialog"].w-80'); const g = [...(card?.querySelectorAll('button') ?? [])].at(-1)?.closest('div')?.parentElement; if (g) g.style.justifyContent = 'flex-start' },
  // R15:2026-10-20 第一版修法 —— 溢出清單的名字直接放進 OverflowIndicator(ShrinkWrapList 橫排成一行)
  R15: () => {
    const card = [...document.querySelectorAll('[data-radix-popper-content-wrapper] > [data-theme="dark"][data-state]')].pop()
    for (const el of card?.querySelectorAll('.flex-col') ?? []) el.classList.replace('flex-col', 'flex-row')
  },
}

/** 靜態對照組:每列一個 2026-10-20 前的原始碼片段 */
const STATIC_MUTANTS = [
  // S1:Toast「有標題與描述」2026-10-20 前的右欄 —— 整組設 dark、沒宣告字色(欄標在淺色頁白字白底);OverflowIndicator 那一種同時會紅 S2,另由頁面 R1 量
  ['S1', 'packages/design-system/src/__selftest__/toast-columns-before.tsx', 'const a = <ExampleGroup data-theme="dark"><span className="text-caption text-fg-secondary font-medium">dark mode</span></ExampleGroup>'],
  ['S2', 'packages/design-system/src/__selftest__/trigger-showcase-before.tsx', 'const b = <HoverCardContent className="bg-surface-raised border border-border rounded-lg p-[var(--layout-space-loose)]"><div>Ada Chen</div></HoverCardContent>'],
  ['S3', 'packages/design-system/src/__selftest__/dialog-before.tsx', 'const c = <DialogContent autoHeight width={480}><div /></DialogContent>'],
  ['S4', 'packages/design-system/src/__selftest__/popover-principles-before.tsx', 'const d = <Button variant="tertiary">檔案操作 ▾</Button>'],
  ['S5', 'packages/design-system/src/__selftest__/combobox-before.spec.md', '由浮層 `PopoverContent` 的 `onEscapeKeyDown` 經同一支模組的 `withImeSafeEscape` 擋掉'],
  ['S6', 'packages/design-system/src/__selftest__/dialog-stories-before.tsx', 'const e = <Button variant="tertiary">開啟成員列表(大 item:avatar+desc)</Button>'],
  ['S7', 'packages/design-system/src/__selftest__/dropdown-principles-before.tsx', 'const f = <Button className="self-start" variant="tertiary" startIcon={Filter}>顯示欄位</Button>'],
  // S8:profile-card.anatomy 2026-10-20 前的寫法 —— 員工編號寫在 fields(預設標籤是英文時畫成兩列,改中文後被去重)
  // S9:FileViewer 2026-10-20 前的縮小鈕 —— 元件有 FileViewerLabels,這顆卻寫死
  ['S9', 'packages/design-system/src/__selftest__/file-viewer-before.tsx', 'export interface FileViewerLabels { zoomInput?: string }\nconst h = <Button iconOnly startIcon={Minus} aria-label="縮小" />'],
  // S9 同族(範圍收到擁有者之後仍要紅):寫死的鈕放在只被擁有者用到的同檔小元件裡,檔裡另有一支不相干的元件
  ['S9', 'packages/design-system/src/__selftest__/file-viewer-helper-before.tsx', 'export interface FileViewerLabels { zoomOut?: string }\nfunction ZoomControls() { return <Button iconOnly startIcon={Minus} aria-label="縮小" /> }\nfunction FileViewer({ labels }: { labels?: FileViewerLabels }) { return <div><ZoomControls /></div> }\nfunction OtherPanel() { return <div /> }'],
  ['S8', 'packages/design-system/src/__selftest__/profile-card-anatomy-before.stories.tsx', "const g = <ProfileCard name=\"Ada Chen\" fields={[{ label: 'Email', value: 'ada.chen@example.com' }, { label: '員工編號', value: '#E-2048' }]} />"],
  // S8 同族:DataTable 範例 2026-10-21 前的人員資料 —— ID 寫在 PersonData.fields
  ['S8', 'packages/design-system/src/__selftest__/data-table-people-before.tsx', "const p = [{ name: 'Alice Wonderland Wang', description: 'Sales｜Tokyo｜EMP-1001', fields: [{ label: 'ID', value: 'AWW001' }, { label: '部門', value: 'Sales / APAC' }] }]"],
  // S5:續行的上一行沒有歷史標記 → 不算歷史句(上一行規則不是全面放行)
  ['S5', 'packages/design-system/src/__selftest__/focus-return-before.ts', ' * 這幾處各寫一份「記開啟者 + 關閉時還」:Command、DatePicker 區間、\n * AppShell 窄版側欄、AgentPanel 入口鈕右鍵選單'],
  // S10 三種:Props 表漏 labels(2026-10-20 的 ProfileCard)、寫死的 key 數對不上(FileViewer「15 keys」)、spec 說接了 I18nProvider 但元件沒讀
  ['S10', [
    ['packages/design-system/src/__selftest__/s10a/member-card.tsx', 'export interface MemberCardLabels { title: string; close: string }\nexport interface MemberCardProps { name: string; role?: string; avatar?: string; labels?: Partial<MemberCardLabels> }'],
    ['packages/design-system/src/__selftest__/s10a/member-card.anatomy.stories.tsx', "const rows = [['name', 'string'], ['role', 'string'], ['avatar', 'string']]"],
  ]],
  ['S10', [
    ['packages/design-system/src/__selftest__/s10b/member-card.tsx', 'export interface MemberCardLabels { title: string; close: string }\nexport interface MemberCardProps { name: string; role?: string; avatar?: string; labels?: Partial<MemberCardLabels> }'],
    ['packages/design-system/src/__selftest__/s10b/member-card.anatomy.stories.tsx', "const rows = [['name', 'string'], ['role', 'string'], ['avatar', 'string'], ['labels', 'MemberCardLabels', '—', '文案覆寫(15 keys)']]"],
  ]],
  ['S10', [
    ['packages/design-system/src/__selftest__/s10c/member-card.tsx', 'export interface MemberCardLabels { title: string; close: string }\nexport interface MemberCardProps { name: string; labels?: Partial<MemberCardLabels> }'],
    ['packages/design-system/src/__selftest__/s10c/member-card.spec.md', 'DS 預設文案照 Fallback chain(1 consumer prop → 2 I18nProvider → 3 DS 預設中文)'],
  ]],
  // S10 第四種(2026-11-29):文案物件被同資料夾另一支繼承,但那一支也沒讀 I18nProvider → 仍紅(對照下方乾淨對照 s10e:那一支讀了就不紅)
  ['S10', [
    ['packages/design-system/src/__selftest__/s10d/member-detail.tsx', 'export interface MemberDetailLabels { detailClose: string }'],
    ['packages/design-system/src/__selftest__/s10d/member-card.tsx', 'export interface MemberCardLabels extends MemberDetailLabels { title: string }'],
    ['packages/design-system/src/__selftest__/s10d/member-card.spec.md', '字串照 Fallback chain:參數 → I18nProvider → DS 預設'],
  ]],
  // S10 第五種(2026-11-30):那一句點名的語系組沒有別的模組在用(= 講的就是這支)、這支卻沒讀 I18nProvider → 仍紅(對照乾淨對照 s10f)
  ['S10', [
    ['packages/design-system/src/__selftest__/s10g/member-card.tsx', 'export interface MemberCardLabels { title: string }\nexport interface MemberCardProps { labels?: Partial<MemberCardLabels> }'],
    ['packages/design-system/src/__selftest__/s10g/member-card.spec.md', '標題字經 I18nProvider `member-card-g`.title 換'],
  ]],
  // S3 同族:dialog.tsx 2026-10-21 前的檔頭 —— 還在教 autoHeight
  ['S3', 'packages/design-system/src/components/Dialog/__selftest__/dialog-header-before.tsx', ' * autoHeight（boolean）：高度隨內容，超過 viewport 時 max-height 安全帽。'],
  // S7 同族:popover 原則頁 2026-10-21 前的註解
  ['S7', 'packages/design-system/src/__selftest__/popover-comment-before.tsx', '{/* @overlay-open-skip:視覺語言比較卡片——同一「顯示欄位」內容分別以 Popover / Dialog 呈現 */}'],
  // S12:hover-card.stories.tsx 2026-10-21 前 —— 同檔 Ada Chen 兩個員工編號
  ['S12', 'packages/design-system/src/__selftest__/hover-card-before.stories.tsx', "const a = <ProfileCard name=\"Ada Chen\" defaultFieldValues={{ id: 'ADACHEN', employeeNumber: 'E-4821' }} />\nconst b = [{ name: 'Ada Chen', account: 'ADACHEN', employeeNumber: '1048217' }]"],
  // S13:coachmark.spec.md 2026-10-20 第二輪的寫法 —— 把「計數」歸給 action-bar「對齊方向的決定」
  ['S13', 'packages/design-system/src/__selftest__/coachmark-footer-before.spec.md', '**順序的 owner 不在本檔**:`action-bar.spec.md`「對齊方向的決定」(有標題 / 計數在左時按鈕靠右,沒有時靠左)'],
  // S14:2026-10-20 第二輪的 stories-helpers/scene/person-card.tsx —— 自己組 ProfileCard
  ['S14', 'packages/design-system/src/__selftest__/person-card-before.tsx', 'export const card = () => (\n  <ProfileCard name="Ada Chen" defaultFieldValues={{ id: \'YHANAX\', employeeNumber: \'EMP-1001\' }} />\n)'],
  // S16:command.stories.tsx「CommandPalette」2026-12-22 前的形狀 —— 群組之間手插一條(畫面上兩條線)
  ['S16', 'packages/design-system/src/__selftest__/command-separator-before.stories.tsx', 'const a = (\n  <CommandList>\n    <CommandGroup heading="最近開啟"><CommandItem>週報</CommandItem></CommandGroup>\n    <CommandSeparator />\n    <CommandGroup heading="帳號"><CommandItem>登出</CommandItem></CommandGroup>\n  </CommandList>\n)'],
  // S17:sortable-list.stories.tsx「專案檢視清單」2026-12-22 前的形狀 —— Popover 只有根,面板直接擺在頁面上
  ['S17', 'packages/design-system/src/__selftest__/popover-root-only-before.stories.tsx', 'function ProjectViewsPanel() {\n  return (\n    <Popover>\n      <div className="flex w-72 flex-col"><PopoverHeader><PopoverTitle>檢視</PopoverTitle></PopoverHeader><PopoverBody>產品路線圖</PopoverBody></div>\n    </Popover>\n  )\n}'],
  // S17 同族:有觸發鈕、沒有內容(按了什麼都不會出現)
  ['S17', 'packages/design-system/src/__selftest__/popover-trigger-only-before.stories.tsx', 'const a = <Popover><PopoverTrigger asChild><Button variant="tertiary">調整欄位順序</Button></PopoverTrigger></Popover>'],
  // S19:dialog.stories.tsx「表單」2026-12-26 前的形狀;接了確認框、「取消」還包在 DialogClose 裡
  ['S19', 'packages/design-system/src/__selftest__/form-dialog-no-ask-before.stories.tsx', 'function CreateProjectDialog() {\n  const form = useFormValidation({ initialValues: { name: "" }, onSubmit: () => setOpen(false) })\n  return (\n    <Dialog open={open} onOpenChange={onOpenChange}>\n      <DialogContent>\n        <DialogBody><Field><Input {...form.getInputProps("name")} /></Field><Field><Input {...form.getInputProps("note")} /></Field></DialogBody>\n        <DialogFooter><DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose><Button variant="primary">建立</Button></DialogFooter>\n      </DialogContent>\n    </Dialog>\n  )\n}'],
  ['S19', 'packages/design-system/src/__selftest__/form-dialog-long-text.stories.tsx', 'function CreateProjectDialog() {\n  const form = useFormValidation({ initialValues: { name: "" }, onSubmit: () => setOpen(false) })\n  return (\n    <Dialog open={open} onOpenChange={onOpenChange}>\n      <DialogContent>\n        <DialogBody><Field><Textarea {...form.getInputProps("name")} /></Field></DialogBody>\n        <DialogFooter><DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose><Button variant="primary">建立</Button></DialogFooter>\n      </DialogContent>\n    </Dialog>\n  )\n}'],
  ['S19', 'packages/design-system/src/__selftest__/form-dialog-cancel-asks.stories.tsx', 'function CreateProjectDialog() {\n  const form = useFormValidation({ initialValues: { name: "" }, onSubmit: () => setOpen(false) })\n  return (\n    <Dialog open={open} onOpenChange={onOpenChange}>\n      <DialogContent>\n        <DialogBody><Field><Input {...form.getInputProps("name")} /></Field><Field><Input {...form.getInputProps("note")} /></Field></DialogBody>\n        <DialogFooter><DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose><Button variant="primary">建立</Button></DialogFooter><DiscardChangesDialog open={ask} onOpenChange={setAsk} onConfirm={() => setOpen(false)}>還沒儲存</DiscardChangesDialog>\n      </DialogContent>\n    </Dialog>\n  )\n}'],
  // S18 同族:並排面板的頁尾(「還原 / 儲存」)搬到分頁的對話框 —— 只存「一般」那一頁,卻釘在整個對話框底下
  ['S18', 'packages/design-system/src/__selftest__/tabbed-settings-save-footer.stories.tsx', 'const a = (\n  <DialogContent>\n    <Tabs value={page} onValueChange={setPage}>\n      <DialogHeader tabsSlot={<TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>}><DialogTitle>專案設定</DialogTitle></DialogHeader>\n      <DialogBody><TabsContent value="general"><form id="general">欄位</form></TabsContent></DialogBody>\n      <SaveFooter form={form} formId="general" />\n    </Tabs>\n  </DialogContent>\n)'],
  // S18:dialog.stories.tsx「標頭內含分頁」2026-12-24 前的形狀 —— 分頁底下一顆頁尾「儲存」,存完就關
  ['S18', 'packages/design-system/src/__selftest__/tabbed-settings-footer-before.stories.tsx', 'const a = (\n  <DialogContent>\n    <Tabs defaultValue="general">\n      <DialogHeader tabsSlot={<TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>}><DialogTitle>專案設定</DialogTitle></DialogHeader>\n      <DialogBody><TabsContent value="general">欄位</TabsContent></DialogBody>\n      <DialogFooter><Button variant="primary">儲存</Button></DialogFooter>\n    </Tabs>\n  </DialogContent>\n)'],
  // S15:行事曆「來源」2026-12-03 前的形狀 —— Popover + Command 勾選列 + 底部一顆「新增來源」(附加動作,不是提交)
  ['S15', 'packages/design-system/src/__selftest__/sources-popover-before.tsx', 'const a = (\n  <PopoverContent align="end" aria-label="來源">\n    <PopoverBody><Command><CommandList><CommandGroup><CommandItem checkbox checked>團隊會議</CommandItem></CommandGroup></CommandList></Command></PopoverBody>\n    <PopoverFooter><Button variant="tertiary" size="sm">新增來源</Button></PopoverFooter>\n  </PopoverContent>\n)'],
  // S11:Coachmark 展示頁 2026-10-21 前的錨點 —— 目前那一步換成 primary
  ['S11', 'packages/design-system/src/__selftest__/coachmark-before.stories.tsx', "const a = <Button variant={isCurrent ? 'primary' : 'tertiary'} size=\"sm\">匯出報表</Button>"],
]

/** 乾淨對照:本來就正確的寫法,注入後不得讓任何一列紅(S5:be2f1324 的兩句歷史句 —— 2026-10-20 曾因量具只認「同一行寫出接班者」被改寫) */
const STATIC_CLEAN = [
  // S16 乾淨對照:分隔的不是群組(規格留給它的用途)→ 不紅
  ['packages/design-system/src/__selftest__/clean-command-separator.tsx', 'const a = (\n  <CommandList><CommandGroup><CommandItem>週報</CommandItem></CommandGroup><CommandSeparator /><p>共 1 筆</p></CommandList>\n)'],
  // S17 乾淨對照:同一塊面板接成真的浮層(sortable-list.stories.tsx 2026-12-22 後的形狀)、內容由外面給的轉手殼 → 不紅
  ['packages/design-system/src/__selftest__/clean-popover-with-content.stories.tsx', 'function ProjectViewsPanel({ defaultOpen }: { defaultOpen: boolean }) {\n  return (\n    <Popover defaultOpen={defaultOpen}>\n      <PopoverTrigger asChild><Button variant="tertiary">檢視：產品路線圖</Button></PopoverTrigger>\n      <PopoverContent align="start"><PopoverHeader><PopoverTitle>檢視</PopoverTitle></PopoverHeader><PopoverBody>產品路線圖</PopoverBody></PopoverContent>\n    </Popover>\n  )\n}'],
  ['packages/design-system/src/__selftest__/clean-popover-passthrough.tsx', 'function FilterShell({ children }: { children: React.ReactNode }) { return <Popover>{children}</Popover> }'],
  // S19 乾淨對照:接了確認框、「取消」直接關;頁面上的表單(沒有對話框)→ 不紅
  ['packages/design-system/src/__selftest__/clean-one-short-field.stories.tsx', 'function CreateProjectDialog() {\n  const form = useFormValidation({ initialValues: { name: "" }, onSubmit: () => setOpen(false) })\n  return (\n    <Dialog open={open} onOpenChange={onOpenChange}>\n      <DialogContent>\n        <DialogBody><Field><Input {...form.getInputProps("name")} /></Field></DialogBody>\n        <DialogFooter><DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose><Button variant="primary">建立</Button></DialogFooter>\n      </DialogContent>\n    </Dialog>\n  )\n}'],
  ['packages/design-system/src/__selftest__/clean-form-dialog-asks.stories.tsx', 'function CreateProjectDialog() {\n  const form = useFormValidation({ initialValues: { name: "" }, onSubmit: () => setOpen(false) })\n  return (\n    <Dialog open={open} onOpenChange={onOpenChange}>\n      <DialogContent>\n        <DialogBody><Field><Input {...form.getInputProps("name")} /></Field><Field><Input {...form.getInputProps("note")} /></Field></DialogBody>\n        <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button><Button variant="primary">建立</Button></DialogFooter><DiscardChangesDialog open={ask} onOpenChange={setAsk} onConfirm={() => setOpen(false)}>還沒儲存</DiscardChangesDialog>\n      </DialogContent>\n    </Dialog>\n  )\n}'],
  ['packages/design-system/src/__selftest__/clean-page-form.stories.tsx', 'function PageForm() { const form = useFormValidation({ initialValues: { name: "" } }); return <form onSubmit={form.handleSubmit} /> }'],
  // S18 乾淨對照:分頁的設定對話框沒有頁尾、頁尾在疊上去的確認框裡 → 不紅
  ['packages/design-system/src/__selftest__/clean-tabbed-settings.stories.tsx', 'const a = (\n  <DialogContent>\n    <Tabs defaultValue="general">\n      <DialogHeader tabsSlot={<TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>}><DialogTitle>專案設定</DialogTitle></DialogHeader>\n      <DialogBody><TabsContent value="general"><form><Button type="submit" variant="primary">儲存</Button></form></TabsContent></DialogBody>\n    </Tabs>\n    <Dialog><DialogContent><DialogFooter><Button variant="primary" danger>不儲存並關閉</Button></DialogFooter></DialogContent></Dialog>\n  </DialogContent>\n)'],
  // S18 乾淨對照:分頁裡打開的並排面板,按鈕管整個面板 → 放面板自己的頁尾,不算對話框的 → 不紅
  ['packages/design-system/src/__selftest__/clean-side-panel-footer.stories.tsx', 'const a = (\n  <DialogContent width="xl">\n    <Tabs defaultValue="status">\n      <DialogHeader tabsSlot={<TabsList><TabsTrigger value="status">狀態</TabsTrigger></TabsList>}><DialogTitle>任務類型設定</DialogTitle></DialogHeader>\n      <DialogBody><TabsContent value="status"><Table /></TabsContent></DialogBody>\n    </Tabs>\n    <aside aria-label="狀態設定">\n      <DialogPaneHeader closable onClose={close}><DialogPaneTitle>待驗收</DialogPaneTitle></DialogPaneHeader>\n      <form id="status">欄位</form>\n      <SurfaceFooter><Button variant="tertiary">還原</Button><Button type="submit" form="status" variant="primary">儲存</Button></SurfaceFooter>\n    </aside>\n  </DialogContent>\n)'],
  // S15 乾淨對照:要草稿的面板(清除 + 套用 = primary 提交鈕,StatusFilterPopover 的形狀)、有搜尋框的清單(AI 面板對話歷史的形狀)、
  // 列內有按鈕的清單 → 都做不成選單,是面板,不紅
  ['packages/design-system/src/__selftest__/clean-filter-panel.tsx', 'const a = (\n  <PopoverContent><PopoverBody><Command><CommandList><CommandItem checkbox>進行中</CommandItem></CommandList></Command></PopoverBody>\n    <PopoverFooter><Button variant="tertiary" size="sm">清除</Button><Button variant="primary" size="sm">套用</Button></PopoverFooter></PopoverContent>\n)'],
  ['packages/design-system/src/__selftest__/clean-history-popover.tsx', 'const a = (\n  <PopoverContent><Command><CommandInput placeholder="搜尋對話" /><CommandList><MenuItem>上週的週報</MenuItem></CommandList></Command></PopoverContent>\n)'],
  ['packages/design-system/src/__selftest__/clean-row-action-popover.tsx', 'const a = (\n  <PopoverContent><Command><CommandList><CommandItem>上週的週報<Button variant="tertiary" size="sm">改名</Button></CommandItem></CommandList></Command></PopoverContent>\n)'],
  // S12:同名、不同 id 的**不是人**的資料(分頁檢視;tabs.stories.tsx 分頁拖曳範例的形狀)→ 不紅
  ['packages/design-system/src/__selftest__/clean-views.stories.tsx', "const a = [{ id: 'list', name: '清單', type: 'list' }]\nconst b = [{ id: 'view-list', name: '清單' }]"],
  ['packages/design-system/src/__selftest__/clean-ime.ts', '// 2026-10-01 上午曾在這裡放 `withImeSafeEscape`(浮層的 `onEscapeKeyDown`:組字中的 Esc 不關那一層)。同日下午「這一下 Esc 由誰處理」'],
  ['packages/design-system/src/__selftest__/clean-focus-return.ts', ' * 2026-09-30 之前的五份:Command `returnFocusAfterCommandClose`(SelectMenu / AgentPanel 歷史 / CommandDialog)、Sidebar 窄版抽屜、\n * AppShell 窄版側欄、DatePicker 區間、AgentPanel 入口鈕右鍵選單各寫一份「記開啟者 + 關閉時還」,判準各不相同'],
  // S9:一支檔住兩支元件,文案物件只屬於其中一支(agent-panel.tsx 的形狀):另一支沒有文案物件,它的讀屏名稱不算「決策卡寫死」
  // S10:文案物件被同資料夾另一支繼承、那一支讀 I18nProvider 再傳進來(Calendar 詳情的形狀)→ 算接上,不紅
  [[
    ['packages/design-system/src/__selftest__/s10e/member-detail.tsx', 'export interface MemberDetailLabels { detailClose: string }'],
    ['packages/design-system/src/__selftest__/s10e/member-card.tsx', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nexport interface MemberCardLabels extends MemberDetailLabels { title: string }\nexport function useMemberCardLabels() { const { t } = useI18n(); return t('member-card', 'title', '成員') }"],
    ['packages/design-system/src/__selftest__/s10e/member-card.spec.md', '字串照 Fallback chain:參數 → I18nProvider → DS 預設'],
  ]],
  // S10:規格那一句點名的語系組住在別的模組(data-table.spec.md「唯讀布林格經 I18nProvider `boolean-value`」的形狀)→ 不是這支元件的宣稱,不紅
  [[
    ['packages/design-system/src/__selftest__/s10f/member-card.tsx', 'export interface MemberCardLabels { title: string }\nexport interface MemberCardProps { labels?: Partial<MemberCardLabels> }'],
    ['packages/design-system/src/__selftest__/s10f/member-card.spec.md', '是 / 否格的讀屏字經 I18nProvider `yes-no-value`.true / .false(共用模組)'],
    ['packages/design-system/src/__selftest__/s10f-shared/yes-no-value.tsx', "import { useI18n } from '@/design-system/lib/i18n/i18n-context'\nexport function useYesNo() { const { t } = useI18n(); return t('yes-no-value', 'true', '是') }"],
  ]],
  // S10:整份文案物件交給 useI18nLabels(FileViewer / BulkActionBar 的形狀,2026-12-01 BL-087)= 讀了 I18nProvider,不紅(對照 s10c:兩個 hook 都沒呼叫 → 紅)
  [[
    ['packages/design-system/src/__selftest__/s10h/member-card.tsx', "import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'\nexport interface MemberCardLabels { title: string }\nexport interface MemberCardProps { labels?: Partial<MemberCardLabels> }\nconst DEFAULTS: MemberCardLabels = { title: '成員' }\nexport function useMemberCardLabels(p: MemberCardProps) { return useI18nLabels('member-card-h', DEFAULTS, p.labels) }"],
    ['packages/design-system/src/__selftest__/s10h/member-card.spec.md', '`labels` 逐鍵 → I18nProvider `member-card-h.<鍵>` → DS 預設'],
  ]],
  ['packages/design-system/src/__selftest__/clean-multi-component.tsx', "export interface AgentDecisionCardLabels { cancel?: string }\nconst DEFAULT_LABELS: AgentDecisionCardLabels = { cancel: '取消' }\nfunction AgentDecisionCard({ labels }: { labels?: AgentDecisionCardLabels }) { const l = { ...DEFAULT_LABELS, ...labels }; return <Button aria-label={l.cancel} /> }\nfunction AgentPanelHeader() { return <Button aria-label=\"新對話\" /> }"],
]

// ─── 主程式 ──────────────────────────────────────────────────────────────────
const files = readSources()
const report = (title, res) => {
  console.log(`\n── ${title} ──`)
  for (const [id, label] of Object.entries(ROWS)) {
    const r = res.get(id)
    if (!r) continue
    console.log(`  ${r.ok ? '✓' : '✗'} ${id.padEnd(4)} ${label}`)
    if (!r.ok) for (const d of r.detail.slice(0, 12)) console.log(`        ${d}`)
    if (!r.ok && r.detail.length > 12) console.log(`        …另 ${r.detail.length - 12} 筆`)
  }
}
const staticRes = (fs) => {
  const { red, counts } = runStatic(fs)
  const m = new Map()
  for (const id of ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19']) m.set(id, { ok: !red[id], detail: red[id] ?? [] })
  for (const msg of red.INSTRUMENT ?? []) instrument.push(msg)
  return { m, counts }
}

if (!SELFTEST) {
  const { m, counts } = staticRes(files)
  for (const [k, v] of m) mark(k, v.ok, v.detail)
  console.log(`靜態:掃到換主題的元素 ${counts.themeBoundaries} 個、HoverCardContent ${counts.hoverContents} 個、Button ${counts.buttons} 個、帶 fields 的 ProfileCard ${counts.profileCardFields} 個、帶清單的 Popover ${counts.listPopovers} 個、CommandGroup ${counts.commandGroups} 個、Popover ${counts.popoverRoots} 個、標題列帶分頁的對話框 ${counts.tabbedDialogs} 個、有文案物件的元件 ${counts.labelledComponents} 支(其中設計規格有 Props 表的 ${counts.labelledPropsTables} 支)`)
  if (!STATIC_ONLY) {
    const rt = await runRuntime()
    for (const [k, v] of rt) mark(k, v.ok, v.detail)
    for (const id of Object.keys(ROWS).filter((k) => k.startsWith('R'))) if (!results.has(id) && instrument.length === 0) instrument.push(`${id} 一筆都沒量到`)
  }
  report(`浮層家族範例契約(${STATIC_ONLY ? '只靜態' : `靜態 + 建置 ${relative(ROOT, BUILD) || BUILD}`})`, results)
  if (instrument.length) { for (const l of instrument) console.error(`✗ INSTRUMENT-FAIL ${l}`); process.exit(2) }
  const bad = [...results].filter(([, r]) => !r.ok).map(([k]) => k)
  console.log(bad.length ? `\n✗ 浮層家族範例契約:${bad.length} 列不符(${bad.join(', ')})` : '\n✓ 浮層家族範例契約:全綠')
  process.exit(bad.length ? 1 : 0)
}

// ── --selftest ──
const missed = []
/** 打不開:先印前面已經量到的不對,再說沒量到(BL-1554) */
const redsOfBuild = (results) => [...results].filter(([, r]) => !r.ok).map(([row, r]) => `現行建置 ${row}:${r.detail.slice(0, 3).join(' / ')}`)
const stopNotMeasured = (reds, where = '') => process.exit(reportNotMeasured(instrument.map((line) => `${where}${line}`).join('\n✗ INSTRUMENT-FAIL '), reds))
{
  const reds = redsOfBuild(new Map([['R1', { ok: true, detail: [] }], ['R2', { ok: false, detail: ['標題離邊 12px'] }]]))
  console.log(`  ${reds.join() === '現行建置 R2:標題離邊 12px' ? '✓' : '✗'} 量到一半打不開:已經量到的那一列印得出來`)
  if (reds.join() !== '現行建置 R2:標題離邊 12px') missed.push('量到一半打不開,已經量到的沒印')
  // 現行原始碼必須綠(對照組的基準)
  const base = staticRes(files).m
  const baseRed = [...base].filter(([, r]) => !r.ok).map(([k]) => k)
  if (baseRed.length) missed.push(`現行原始碼靜態就紅(${baseRed.join(', ')})—— 基準不乾淨,對照組沒有意義`)
  for (const [row, pathOrPairs, text] of STATIC_MUTANTS) {
    const pairs = Array.isArray(pathOrPairs) ? pathOrPairs : [[pathOrPairs, text]]
    const fs = new Map(files)
    for (const [path, t] of pairs) fs.set(path, t)
    const { m } = staticRes(fs)
    const r = m.get(row)
    const hitInjected = r && !r.ok && r.detail.some((d) => d.includes('__selftest__/'))
    const others = [...m].filter(([k, v]) => k !== row && !v.ok).map(([k]) => k)
    const label = pairs.map(([path]) => path.split('/').pop()).join(' + ')
    console.log(`  ${hitInjected && others.length === 0 ? '✓' : '✗'} 靜態對照 ${row}:注入 ${label} → ${hitInjected ? '紅在注入那一筆' : '沒紅'}${others.length ? `;多紅了 ${others.join(', ')}` : ''}`)
    if (!hitInjected || others.length) missed.push(`靜態 ${row}(${label})`)
  }
  // 一筆可以是單一檔 [path, text],或幾支檔一起注入 [[path, text], …](同 STATIC_MUTANTS 的寫法)
  for (const entry of STATIC_CLEAN) {
    const pairs = Array.isArray(entry[0]) ? entry[0] : [entry]
    const fs = new Map(files)
    for (const [path, text] of pairs) fs.set(path, text)
    const label = pairs.map(([path]) => path.split('/').pop()).join(' + ')
    const red = [...staticRes(fs).m].filter(([, v]) => !v.ok).map(([k]) => k)
    console.log(`  ${red.length === 0 ? '✓' : '✗'} 乾淨對照:注入 ${label}(本來就正確的寫法)→ ${red.length ? `誤紅 ${red.join(', ')}` : '不紅'}`)
    if (red.length) missed.push(`乾淨對照 ${label}`)
  }
}
if (!STATIC_ONLY) {
  const baseline = await runRuntime()
  const baseRed = [...baseline].filter(([, r]) => !r.ok).map(([k]) => k)
  // 有一格打不開:先印現行建置已經量到的不對,再說沒量到(BL-1554)
  if (instrument.length) stopNotMeasured(redsOfBuild(baseline))
  if (baseRed.length) missed.push(`現行建置就紅(${baseRed.join(', ')})—— 基準不乾淨`)
  // 一趟就把每一列各自的拆法都套上(每列只在自己量測前一刻、在新開的頁面上套),每一列都必須紅;
  // 現行建置那一趟(上面)全綠 = 紅燈來自拆法,不是頁面本來就壞
  const rt = await runRuntime({ mutateRow: 'ALL' })
  if (instrument.length) stopNotMeasured([...missed, ...redsOfBuild(baseline)], '(對照組)')
  // 一列量好幾格、每一格都有自己的對照時,拆法要讓每一格都紅(R3:CircularProgress 那一列的兩種密度;R26:該念一次的九格 + 兩個都念的兩格,拆法對兩種格各自反過來)
  const MIN_RED_CELLS = { R3: 2, R26: 11, R27: 3, R28: 2, R29: 11 }
  for (const row of Object.keys(MUTATIONS)) {
    const r = rt.get(row)
    const ok = r && !r.ok && r.detail.length >= (MIN_RED_CELLS[row] ?? 1)
    console.log(`  ${ok ? '✓' : '✗'} 頁面對照 ${row}:拆掉修法 → ${r && !r.ok ? `紅 ${r.detail.length} 格${MIN_RED_CELLS[row] ? `(應 ≥ ${MIN_RED_CELLS[row]})` : ''}(${r.detail[0]?.slice(0, 90) ?? ''})` : '沒紅'}`)
    if (!ok) missed.push(`頁面 ${row}`)
  }
}
if (missed.length) { console.log(`\n✗ selftest:量具不可信 —— ${missed.join('、')}`); process.exit(1) }
console.log(`\n✓ selftest:靜態 ${STATIC_MUTANTS.length} 個修前形狀各自只紅在自己那一列、${STATIC_CLEAN.length} 個本來就正確的寫法不紅${STATIC_ONLY ? '' : `、頁面 ${Object.keys(MUTATIONS).length} 列拆掉修法各自紅`},現行原始碼${STATIC_ONLY ? '' : '與建置'}全綠`)
process.exit(0)
