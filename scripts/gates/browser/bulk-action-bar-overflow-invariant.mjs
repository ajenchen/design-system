#!/usr/bin/env node
// @font-independent: Range 只量檔案卡檔名底下那行大小(英數字,例 2.4 MB),比的是同一頁裡字、文字欄與按鈕的相對位置;檔名(中文)只量它分到的欄寬,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs)
/**
 * @implements packages/design-system/src/components/BulkActionBar/bulk-action-bar.spec.md#結構 「**寬度邊界**:放不下時,`actions` 裡的 `<Button>` 從最後一顆起收進末端「⋯」」
 * @implements packages/design-system/src/components/BulkActionBar/bulk-action-bar.spec.md#結構 「全部放得下時一顆都不收、沒有「⋯」,畫面與沒有收合時一模一樣」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「線的左邊或後面那一組收光了,那條線就對不上第五節的四個理由,一起藏」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**產品自己藏起來的不放出來**」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**看不到寬的那幾顆換了字也算**:收在選單裡的字變短、只剩圖示的換了短的名稱,放得下了就當場放回來,不必等寬度再變」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「焦點在觸發鈕或它打開的選單裡、全部放得下而觸發鈕不見了 → 選單關掉,焦點交給這次放回來的第一顆(停用、停不住的跳過)」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「工具列跟外層要的一律是全部攤開那麼寬」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「- **裡面有自己要用 `←` `→` 的控件(打字的輸入框、滑桿、單選鈕、頁籤、膠囊群組、清單…)= 不當工具列**」
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Actions（suffix,row dedicated region canonical） 「檔名底下那行(檔案大小)放不下一行時,`actions` 裡的 `<Button>` 從最後一顆起收進末端「⋯」;放得下時一顆都不收、沒有「⋯」」
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Actions（suffix,row dedicated region canonical） 「放在依內容決定寬度的容器(直排靠左、`w-fit`、表格)裡,地方夠時檔名不截、一顆都不收」
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Actions（suffix,row dedicated region canonical） 「從「⋯」裡移除一個檔案,焦點到下一列的「⋯」」
 * @gate-contract
 *   保證: 批次操作列在窄畫面每一顆動作都按得到(BL-633)。真的 DS 原始碼 + 用 tailwindcss 原始碼編出的 DS 樣式塞進空白頁(不需要 storybook),
 *        情境 = 議題清單選了 3 筆,`actions` 直接給 4 / 6 顆 `<Button>`(產品既有寫法),視窗 390 / 768 / 1280:
 *        fit-<寬>-<顆數>   看得見的控件右緣都在列的內容區裡、中心點按得到、「已選 N 項」一行、整頁沒有橫向捲動;
 *        steps-<寬>-<顆數> 收起的 = 從最後一顆起的 k 顆,k = 本檔用 1280 量到的各顆寬算出「放得下的最少收法」(不多收、不少收);k = 0 時沒有「⋯」;
 *        menu        390 開「⋯」:選單項 = 收起的動作(同先後),停用的那一項停用;
 *        press       按選單項 = 產品那顆按鈕的 onClick 收到剛好一次、currentTarget 是那顆按鈕;
 *        size        「⋯」與清除鈕同高(同列同尺寸);
 *        one-stop    整條只有一個 Tab 停點,→ / End 走得到「⋯」、不繞回;
 *        group       只有清除 + 一個動作(2 顆)= role="group";
 *        order-later 動作隨選取增減、後來才插到最前面的那一顆不會先被收;
 *        priority    產品用 ToolbarItem 宣告 priority 的,比沒宣告的晚收;
 *        count-grows 剛好放得下時計數從 3 變 5370(同一次掛載)→ 放得下且收一顆進「⋯」,變回 3 → 全部回來;
 *        action-added 剛好放得下時多一顆包了一層的自訂動作(同一次掛載)→ 同上;
 *        own-hidden  產品寫了 hidden 的「刪除」:1280 不出現在列上;390 先看得見、收進「⋯」之後才藏 → 選單裡也沒有它;
 *        item-hidden 用 ToolbarItem 宣告、hidden 寫在產品元件裡面的那一顆:1280 不出現、390 選單裡沒有;打開之後 1280 看得見;看得見之後再藏,別的動作放得回來;
 *        late-hidden 先收進「⋯」、產品才藏:選單裡沒有、拉寬不出現、再打開才回來;
 *        screen-hidden 用 class 只在 2xl 出現的「刪除」:390 選單裡沒有、1280 沒有,1600 看得見;
 *        fold-away   已經收進「⋯」、列寬沒變,產品這時才藏(跨過斷點、換 class、換樣式、元件自己寫 hidden)或讓它變窄 → 「⋯」當場跟上,別的放得回來;工具列、批次操作列、檔案卡都是;
 *        away-busy / away-back / away-open 收著的那顆裡每一格都在動時藏它;同一刻藏了又放、藏兩顆只放回一顆;「⋯」開著時藏
 *                    → 列上與「⋯」裡的永遠等於產品現在要顯示的那些,順序照原始碼(跟同一個寬重新掛一次一樣);
 *        input-<宿主> BulkActionBar / Toolbar / Calendar 工具列裡有搜尋框:role=group、Tab 與 Shift+Tab 每顆都走得到、打完字往後走按得到「套用」;
 *                    搜尋框收掉 → 整條一站、再出現 → 每顆一站,焦點都留在原來那一顆;
 *        slider      工具列裡有滑桿:同上,走得到滑桿後面的按鈕;
 *        own-arrows  工具列裡有單選群組、頁籤、膠囊(單選與多選)、原生單選鈕:role=group,用過之後 Tab 走得到後面的按鈕、Shift+Tab 走得回前面;收掉 → 整條一站;
 *        segment     工具列裡有單選分段,選了之後別的按鈕停用、或多出輸入框(身分從 toolbar 變 group):焦點留在同一顆(同一個節點),分段仍是一站、← → 在組裡繞;
 *                    選回來 → 整條一站,停點 = 焦點那一顆,Tab 一下離開;
 *        segment-overlay 從工具列打開的浮窗與對話框裡的單選分段:Tab 走得到、← → 在組裡、再 Tab 到下一顆;
 *        no-loop-error 寬 300–620,計數從 9 變 5370、要收起按鈕時,頁面沒有多丟「ResizeObserver loop」錯誤;
 *        drag-steady 6 顆由寬拖窄再拖寬(每步 12):每一步收的都對;收的顆數沒變的那幾步,一顆都沒有先攤開再收回去(攤開就要重排,一頁十條拖起來會頓)。拖的時候計時照步數走,不照機器快慢(見 DRAG);
 *        drag-outer  收著兩顆時,外層換 class 或容器查詢把它們藏起來 → 拖的每一步都跟直接在那個寬打開一樣;樣式表自己換(沒有人通知)→ 停手之後一樣;
 *        pickers     工具列裡有值的多選(1 項、放不下的 3 項)、單選、日期、時間:整條照舊一站,→ 逐顆走過裡面的移除 / 清除鈕到後面的按鈕,← 原路回來;
 *        custom      包了一層元件的動作照原樣留在列上(不收、不消失);
 *        focus-kept  焦點停在「下載」、視窗變窄把它收進「⋯」→ 焦點交給「⋯」;停在沒被收的那一顆 → 不動;
 *        focus-unfolded 焦點停在「⋯」、變寬到全部放得下 → 焦點交給放回來的第一顆,不掉到最外層;「⋯」的選單開著時變寬 → 選單關掉、焦點一樣交過去(BL-1223);
 *        text-shrinks 收在「⋯」裡的按鈕字變短、放得下了 → 不改寬度就放回列上(產品換字、按鈕元件自己換字各一次;BL-1223);
 *        icon-relabel 只剩圖示的按鈕換成短的名字、放得下字了 → 變回有字(BL-1223);
 *        away        藏著、擠到寬 0 的時候動作變多或變少,回到同一個寬 → 跟直接打開一樣(收的顆數、「⋯」);
 *        hug-back    外層的寬由內容決定(依內容寬、直排靠左、行內、橫排直接放):拖窄收起來、再放寬 → 跟直接打開一樣,四顆都放回來(BulkActionBar、Toolbar);
 *        icon-hug    先只剩圖示的 Toolbar 放在寬由內容決定的地方(依內容寬、直排靠左,單獨放、跟會撐開的標題同一列):不丟錯、不折行,每個寬都跟「直接給它那麼寬」收得一樣,
 *                    單獨放又放得下時一打開就全部有字;窄到比有字的每一顆都窄(寬 60)時也不折行;拖窄、拖寬過來也一樣;
 *        icon-density 先只剩圖示、有幾顆收在「⋯」裡,從寬鬆換回標準密度 → 跟直接用標準密度打開一樣(寬剛好多放得下一顆時,那一顆放回來);
 *        icon-still  只剩圖示、按鈕是產品自己的元素(只剩圖示時換 class、換行內樣式)→ 掛好之後什麼都不做,畫面一次都不改;
 *        same-button 換字不重裝:已換成下拉鈕的分段選另一項(字長不同)→ 選單收起、鈕是同一個元素,再打開選回來也一樣;先只剩圖示、還有字的鈕換字 → 同一個元素;
 *        lines       分兩、三組的 Toolbar 由寬到窄(末端溢出;以及第一組沒有收合鈕的群組溢出):分隔線左邊有看得見的按鈕、後面那一組也還有才畫,「⋯」不算;
 *                    藏掉的線不再佔位:剛好放得下「第一組 + ⋯」的寬,第一組不被多收一顆;
 *        focus-back  從勾選框進列 → 開「⋯」鍵盤選「封存」、或在列上按「清除選取」清掉選取 → 焦點回勾選框,不跑去列後面的「下一頁」;
 *        no-grow     放在有剩餘高度的直排容器裡,列高不變;
 *        file-*      FileItem 列尾同一套(file-item.spec.md「Actions」的「放不下時收進「⋯」」;不是工具列):
 *          file-fits   大小剛好放得下一行 → 四顆都在、沒有「⋯」;
 *          file-folds  剛好放得下 1 / 2 / 3 顆的寬(由量到的字寬算;「1023.9 KB」、很短的「12 B」、折行的長句各一輪)→ 大小一行、鈕不凸出、不疊字,
 *                      收的是最後幾顆而且不多收;長句最多算 4rem,不為了它整排收光;
 *                      縮圖、大小加一顆「⋯」就超過了 → 仍收到只剩「⋯」,不是整排留著;
 *          file-name   沒有大小那一行(rich 沒給說明、compact)→ 檔名看得到至少一個字加刪節號,看得到就不多收;
 *          file-menu   「⋯」裡 = 收起的那幾顆(同先後、停用照停用),按下 = 那顆按鈕自己的 onClick 一次、整列的 onClick 不跟著跑;
 *          file-back   變窄再變寬、大小的字變短變長、上傳開始與完成 → 跟一開始就長這樣一模一樣;
 *          file-loop   寬 180–300,% 多一位、開始上傳、大小變長而要收按鈕時,頁面沒有多丟「ResizeObserver loop」錯誤;
 *          file-hug    放在依內容決定寬度的容器(`w-fit max-w-full`):地方夠時檔名不截、一顆都不收;窄的時候跟一般區塊同寬的一樣;拖窄再放寬照舊放回來;
 *          file-still  放在寬自動的原生表格裡(120–400 每 10px;寬記不住的那種卡 220–320 每 2px):停止改寬之後,按鈕不再收放;
 *          file-drag   12 張一起由寬拖窄再拖寬:每一步收的顆數都對;最多的那一步,瀏覽器重排的次數跟 2 張時差不到 3 次(各張各量的話跟著張數長);頁面沒有丟「ResizeObserver loop」;
 *          file-remember 收著的時候,有一顆變窄(跨斷點拿掉字而且卡片同時變寬、外層換屬性讓內距變小、外層把裡面的字藏掉)→ 再拖寬,每一種寬都跟直接打開一樣;
 *          file-focus  焦點停在一顆上、拖窄把它收掉 → 焦點交給「⋯」;選單開著時拖寬到全部放得下 → 選單關掉、焦點交給放回來的第一顆;
 *          file-as-is  外面包了一層的、只有一顆圖示鈕的(兩顆、產品藏了一顆也算;收了也不省寬)→ 原樣畫、沒有「⋯」,一顆的不替大小留寬、不凸出;
 *          file-tab    列尾沒有工具列身分,看得見的每一顆照舊各是一個 Tab 停點;
 *          file-list   FileUpload 清單:↓ 換列、→ 走得到「⋯」,從選單移除 → 焦點到下一列的「⋯」(它的移除鈕也收在裡面),產品把整份清單重新給、每一列換了編號也一樣;
 *        keys        兩個 Fragment 並排攤平後 key 不重複(lib/flatten-children.ts)。
 *   紅: 任一格不符 → 逐格點名 exit 1。`--selftest`:現行原始碼先全綠,再在 DS 原始碼上造單一根因突變(MUTANTS),每個突變必須剛好紅它負責的格
 *        (redWhen 由規則推出),而且每一格都被某個突變弄紅過。`--root=<修改前的整棵原始碼>` = 天然對照組(放不下的格紅)。
 *   綠: 現行原始碼每一格符合。harness 載不起來 / 找不到列 / 1280 放不下 6 顆(基準寬量不到)= 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   不涵蓋: 收合的量法本身逐 1px 的行為(scripts/gates/browser/action-bar-toolbar-invariant.mjs);選單的長相(DropdownMenu 自己的範例)。
 *
 * 用法:node scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs [--selftest [--shard=<k>/<n>]] [--root=<dir>] [--lanes=<n>]
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, compileDsCss, makeDriver, mountHarness, mutantFor, replaceOnce, resolveSourceRoot, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { ciShardCount } from '../../lib/ci-shard-count.mjs'

const SELFTEST = process.argv.includes('--selftest')
const SOURCE_ROOT = resolveSourceRoot()
/**
 * `--shard=<k>/<n>`(只跟 --selftest 用):只跑 MUTANTS 裡索引 % n === k 的那一片(CI 分幾格看 ci.yml;寫法同 form-validation-contract)。新加的突變自動分到某一片,不必登記。
 * 不分片時 CI 那一步跑到 18.6 分,把整格頂到 25 分上限被取消(2026-12-27,BL-1450)。現行原始碼那一趟每片都跑:那一片的紅才歸得到突變。
 * 啟動就驗:n 是 ci.yml 片數的整數倍(CI 就是 1 倍;夜間單支預算較短,把 CI 的一片再切小)、ci.yml 剛好寫了 0/n … (n−1)/n(少一片、重複都紅)、突變名不重複、每一格都有突變宣告會弄紅它。
 */
const SHARD = shardFromArgs()
if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
const WIDTHS = [390, 768, 1280]
const COUNTS = [4, 6]
const NAMES = ['指派負責人', '加標籤', '移到專案', '下載', '封存', '刪除']
const CLEAR = '清除選取'
const FILE_ACTIONS = ['預覽', '下載', '複製連結', '刪除']
const ICON_STILL_FRAMES = 20
const TOL = 0.5
const CELLS = WIDTHS.flatMap((w) => COUNTS.map((n) => ({ w, n, id: `${w}-${n}` })))
const CHECK_IDS = [
  ...CELLS.flatMap((c) => [`fit-${c.id}`, `steps-${c.id}`]),
  'menu', 'press', 'size', 'one-stop', 'group', 'order-later', 'priority', 'count-grows', 'action-added', 'custom', 'focus-kept', 'focus-unfolded', 'text-shrinks', 'icon-relabel', 'away', 'hug-back', 'icon-hug', 'icon-density', 'icon-still', 'same-button', 'lines', 'focus-back', 'no-grow', 'keys', 'own-hidden', 'item-hidden', 'late-hidden', 'screen-hidden', 'fold-away', 'away-busy', 'away-back', 'away-open', 'input-bulk', 'input-toolbar', 'input-calendar', 'slider', 'own-arrows', 'segment', 'segment-overlay', 'no-loop-error', 'drag-steady', 'drag-outer', 'pickers',
  'file-fits', 'file-folds', 'file-name', 'file-menu', 'file-back', 'file-loop', 'file-hug', 'file-still', 'file-drag', 'file-remember', 'file-focus', 'file-as-is', 'file-tab', 'file-list',
].sort()

const HARNESS = `
import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Archive, Download, FolderInput, GitMerge, Tag, Trash2, UserPlus } from 'lucide-react'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Calendar, CalendarNavigation, CalendarNextButton, CalendarPrevButton, CalendarTitle } from '@/design-system/components/Calendar/calendar'
import { Input } from '@/design-system/components/Input/input'
import { Slider } from '@/design-system/components/Slider/slider'
import { Select } from '@/design-system/components/Select/select'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/design-system/components/Dialog/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { Toolbar, ToolbarGroup, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import * as flatten from 'ds-gate-flatten'

const ICONS = [UserPlus, Tag, FolderInput, Download, Archive, Trash2]
const NAMES = ${JSON.stringify(NAMES)}
window.__hits = []
const press = (name) => (e) => window.__hits.push({ name, on: e.currentTarget.textContent })
const plain = (i, more) => <Button key={NAMES[i]} data-n={i} variant="tertiary" size="md" startIcon={ICONS[i]} onClick={press(NAMES[i])} {...more}>{NAMES[i]}</Button>
// 自己寫 hidden 的按鈕包在產品元件裡:從外面看不到,只能靠量寬那一步認
const DeleteAction = React.forwardRef(({ off, ...rest }, ref) => <Button ref={ref} variant="tertiary" size="md" startIcon={ICONS[5]} hidden={off} {...rest}>刪除</Button>)
// 字由元件自己換,工具列與產品都不重畫
const SelfNamed = React.forwardRef(({ name, ...rest }, ref) => { const [text, setText] = React.useState(name); React.useEffect(() => { window.__rename = setText }, []); return <Button ref={ref} variant="tertiary" size="md" {...rest}>{text}</Button> })
const iconFirst = (name, icon, priority) => <ToolbarItem priority={priority} fallback="iconOnly" menuItem={<DropdownMenuItem>{name}</DropdownMenuItem>}>{({ iconOnly, itemProps }) => <Button {...itemProps} variant="tertiary" size="md" startIcon={icon} iconOnly={iconOnly} aria-label={iconOnly ? name : undefined}>{iconOnly ? null : name}</Button>}</ToolbarItem>
function Renamed({ kind, name }) {
  return (
    <TooltipProvider>
      <div data-bar><Toolbar aria-label="訂單工具列" size="md">
        {kind === 'icon' ? <>{iconFirst('指派負責人', UserPlus, 2)}{iconFirst(name, Download, 1)}</> : <>{plain(0)}<ToolbarItem priority={1} menuItem={<DropdownMenuItem>匯出</DropdownMenuItem>}><SelfNamed name="匯出" /></ToolbarItem></>}
      </Toolbar></div>
    </TooltipProvider>
  )
}
// 外層的寬由裡面的內容決定
const HUGS = { 依內容寬: 'w-fit max-w-full', 直排靠左: 'flex flex-col items-start', 行內: 'inline-flex max-w-full', 橫排直接放: 'flex items-center' }
function Hugged({ hug, on, width }) {
  return (
    <TooltipProvider>
      <div style={{ width }}><div className={HUGS[hug]}>
        {on === 'bulk' ? <BulkActionBar data-bar selection={['a', 'b']} onClearSelection={() => {}} actions={<>{plain(0)}{plain(1)}{plain(2)}{plain(3)}</>} />
          : <Toolbar data-bar aria-label="訂單工具列" size="md">{[0, 1, 2, 3].map((i) => <ToolbarItem key={i} priority={-i} menuItem={<DropdownMenuItem>{NAMES[i]}</DropdownMenuItem>}>{plain(i)}</ToolbarItem>)}</Toolbar>}
      </div></div>
    </TooltipProvider>
  )
}
// 放不下時先只剩圖示
// 產品自己的元素:只剩圖示時自己換 class、換行內樣式
const ownIcon = (i) => <ToolbarItem priority={-i} fallback="iconOnly" menuItem={<DropdownMenuItem>{NAMES[i]}</DropdownMenuItem>}>{({ iconOnly, itemProps }) => { const Icon = ICONS[i]; const inside = <><Icon size={16} />{iconOnly ? null : NAMES[i]}</>
  return i % 2 ? <a href="#own" aria-label={NAMES[i]} {...itemProps} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, padding: iconOnly ? 6 : '0 12px' }}>{inside}</a>
    : <button type="button" aria-label={NAMES[i]} {...itemProps} className={'h-7 inline-flex items-center gap-2 ' + (iconOnly ? 'w-7 justify-center' : 'px-3')}>{inside}</button> }}</ToolbarItem>
function IconBar({ icons: { width, density, own } }) {
  return <TooltipProvider><div data-density={density} style={{ width }}><Toolbar data-bar aria-label="訂單工具列" size="md">{[0, 1, 2, 3].map((i) => <React.Fragment key={i}>{own ? ownIcon(i) : iconFirst(NAMES[i], ICONS[i], -i)}</React.Fragment>)}</Toolbar></div></TooltipProvider>
}
// 先只剩圖示的工具列,每一種放法 × 每一種寬一次畫完;接住丟出來的錯,壞一格不連累別格。fixed = 不放進去,直接給這麼寬(對照)
class Caught extends React.Component { state = { broken: false }; static getDerivedStateFromError() { return { broken: true } } render() { return this.state.broken ? <b data-broken /> : this.props.children } }
// 寬 60:比有字的每一顆都窄,直排靠左時工具列被最寬的那一顆撐住(量錯的話按鈕折成兩行)
const HUG_CELLS = [['依內容寬', false], ['直排靠左', false], ['直排靠左', true]].flatMap(([hug, title]) => [...(title ? [] : [60]), 240, 480, 900].map((width) => ({ hug, title, width })))
function IconHugs({ hugs: { all, fixed } }) {
  const bar = () => <Toolbar aria-label="訂單工具列" size="md">{[0, 1, 2, 3].map((i) => <React.Fragment key={i}>{iconFirst(NAMES[i], ICONS[i], -i)}</React.Fragment>)}</Toolbar>
  return <TooltipProvider>{HUG_CELLS.map(({ hug, title, width }, i) => (
    <div key={i} data-hug={hug + (title ? '、跟標題同一列' : '') + ' ' + width} style={{ width: fixed ? fixed[i] : all ?? width }}><Caught>
      {fixed ? bar() : <div className={HUGS[hug]}>{title ? <div className="flex items-center gap-2"><span className="flex-1 min-w-40">訂單</span>{bar()}</div> : bar()}</div>}
    </Caught></div>
  ))}</TooltipProvider>
}
// 換字:分段放不下時換成寫著目前值的下拉鈕;給 name = 先只剩圖示的那一顆換字
const PHASES = [['all', '全部'], ['wait', '等待主管核准'], ['done', '已完成']]
function Swap({ swap: { width, name } }) {
  const [phase, setPhase] = React.useState('all')
  const phases = <ToolbarItem priority={0} fallback="menu" menuItem={null}>{({ menu, itemProps }) => menu
    ? <DropdownMenu><DropdownMenuTrigger asChild><Button {...itemProps} variant="tertiary" size="md">{PHASES.find(([v]) => v === phase)[1]}</Button></DropdownMenuTrigger>
        <DropdownMenuContent><DropdownMenuRadioGroup value={phase} onValueChange={setPhase}>{PHASES.map(([v, text]) => <DropdownMenuRadioItem key={v} value={v}>{text}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>
    : <SegmentedControl {...itemProps} aria-label="狀態" value={phase} onValueChange={setPhase}>{PHASES.map(([v, text]) => <SegmentedControlItem key={v} value={v}>{text}</SegmentedControlItem>)}</SegmentedControl>}</ToolbarItem>
  return <TooltipProvider><div style={{ width }}><Toolbar data-bar aria-label="訂單工具列" size="md">{name ? iconFirst(name, Download, 1) : phases}{plain(4)}</Toolbar></div></TooltipProvider>
}
// 分組的工具列:sizes = 每組幾顆;last = 最後一組有自己的收合鈕(群組溢出)
function Grouped({ groups: { sizes, last, width } }) {
  let n = 0
  return (
    <TooltipProvider><div style={{ width }}><Toolbar data-bar aria-label="訂單工具列" size="md">
      {sizes.map((size, g) => <ToolbarGroup key={g} overflow={last && g === sizes.length - 1 ? { label: '更多整理', icon: Tag } : undefined}>
        {Array.from({ length: size }, () => { const i = n++; return <ToolbarItem key={i} priority={last ? (g === 0 ? -9 : -i) : -i} menuItem={<DropdownMenuItem>{NAMES[i]}</DropdownMenuItem>}>{plain(i)}</ToolbarItem> })}
      </ToolbarGroup>)}
    </Toolbar></div></TooltipProvider>
  )
}
function ExportAction() { return <Button variant="tertiary" size="md" startIcon={Download}>匯出整份報表</Button> }

function App({ scene, n, merge, total, extra, off, last, name, pager }) {
  const [selected, setSelected] = React.useState(true)
  const clear = () => setSelected(false)
  let actions
  if (scene === 'list') actions = <>{NAMES.slice(0, n).map((_, i) => plain(i, i === 5 ? { disabled: true, disabledReason: '只有專案管理員可以刪除' } : i === 4 ? { onClick: (e) => { press(NAMES[4])(e); clear() } } : undefined))}</>
  if (scene === 'merge') actions = <>{merge && <Button variant="tertiary" size="md" startIcon={GitMerge}>合併議題</Button>}{plain(1)}{plain(2)}{plain(3)}</>
  if (scene === 'priority') actions = <>{plain(1)}{plain(2)}{plain(3)}<ToolbarItem priority={1} menuItem={<DropdownMenuItem>指派負責人</DropdownMenuItem>}>{plain(0)}</ToolbarItem></>
  if (scene === 'grow') actions = <>{plain(0)}{plain(1)}{plain(2)}{extra && <ExportAction />}</>
  if (scene === 'own') actions = <>{plain(0)}{plain(1)}{plain(2)}{plain(5, { hidden: off })}</>
  if (scene === 'item') actions = <>{plain(0)}<ToolbarItem priority={last ? 1 : -1} menuItem={<DropdownMenuItem>刪除</DropdownMenuItem>}><DeleteAction off={off} /></ToolbarItem>{plain(1)}{plain(2)}</>
  if (scene === 'late') actions = <>{plain(0)}<ToolbarItem priority={-1} menuItem={<DropdownMenuItem>刪除</DropdownMenuItem>}>{plain(5, { hidden: off })}</ToolbarItem>{plain(1)}{plain(2)}</>
  if (scene === 'screen') actions = <>{plain(0)}{plain(1)}{plain(2)}{plain(5, { className: 'hidden 2xl:inline-flex' })}</>
  if (scene === 'rename') actions = <>{plain(0)}{plain(1)}<Button variant="tertiary" size="md">{name}</Button></>
  if (scene === 'custom') actions = <>{plain(0)}{plain(1)}<ExportAction /></>
  return (
    <TooltipProvider>
      <div className="p-4"><div className="flex flex-col" style={scene === 'list' ? undefined : { height: 400 }}>
        <Checkbox checked={selected} onCheckedChange={(v) => setSelected(v === true)} label="選取這頁的議題" />
        <BulkActionBar data-bar selection={selected ? ['a', 'b', 'c'] : []} totalSelected={total} onClearSelection={clear} actions={actions} />
        {pager && <Button variant="tertiary" className="self-start">下一頁</Button>}
      </div></div>
    </TooltipProvider>
  )
}
const STATUS = [{ value: 'a', label: '進行中' }, { value: 'b', label: '待確認' }, { value: 'c', label: '完成' }]
// 點開來選的控件:外框是一顆,有值時裡面的「移除」「清除」又各是一顆
const PICKERS = {
  one: <Combobox aria-label="狀態" options={STATUS} onChange={() => {}} value={['a']} className="w-60" />,
  many: <Combobox aria-label="狀態" options={STATUS} onChange={() => {}} value={['a', 'b', 'c']} className="w-48" />,
  select: <Select aria-label="狀態" options={STATUS} onChange={() => {}} value="a" clearable className="w-40" />,
  date: <DatePicker aria-label="到期日" onChange={() => {}} value="2026-07-08" clearable className="w-44" />,
  time: <TimePicker aria-label="時間" onChange={() => {}} value="09:00" clearable className="w-40" />,
}
// 自己要用 ← → 的一組:兩個選項「待處理」「已完成」
const OWN_ARROWS = {
  radio: <RadioGroup aria-label="範圍" defaultValue="a" className="flex flex-row"><RadioGroupItem value="a" label="待處理" /><RadioGroupItem value="b" label="已完成" /></RadioGroup>,
  tabs: <Tabs defaultValue="a"><TabsList aria-label="範圍"><TabsTrigger value="a">待處理</TabsTrigger><TabsTrigger value="b">已完成</TabsTrigger></TabsList></Tabs>,
  chipOne: <ChipGroup type="single" aria-label="範圍" defaultValue="a"><Chip value="a">待處理</Chip><Chip value="b">已完成</Chip></ChipGroup>,
  chipMany: <ChipGroup type="multiple" aria-label="範圍" defaultValue={['a']}><Chip value="a">待處理</Chip><Chip value="b">已完成</Chip></ChipGroup>,
  native: <fieldset className="flex"><label><input type="radio" name="scope" defaultChecked />待處理</label><label><input type="radio" name="scope" />已完成</label></fieldset>,
}
// 單選分段:選「自訂」之後多出一個輸入框(custom),或「套用」停用、整條剩 2 顆(fewer)
function Range({ host, effect }) {
  const [range, setRange] = React.useState('week')
  const custom = range === 'custom'
  const seg = <SegmentedControl aria-label="期間" value={range} onValueChange={setRange}><SegmentedControlItem value="week">本週</SegmentedControlItem><SegmentedControlItem value="custom">自訂</SegmentedControlItem></SegmentedControl>
  const rest = <>{seg}{effect === 'custom' && custom && <Input aria-label="天數" defaultValue="30" className="w-24" />}<Button variant="tertiary" disabled={effect === 'fewer' && custom}>套用</Button></>
  return (
    <TooltipProvider>
      <button id="before">前</button>
      {host === 'toolbar' && <div data-bar><Toolbar aria-label="訂單工具列" data-host>{rest}</Toolbar></div>}
      {host === 'calendar' && <div data-bar data-host style={{ height: 500 }}><Calendar defaultReferenceDate={new Date(2026, 6, 8)} today={new Date(2026, 6, 8)} events={[]} readOnlyDates hideCreate eventDetail={{ onEventChange: () => {} }} toolbar={<><CalendarTitle />{rest}</>} /></div>}
      <button id="after">後</button>
    </TooltipProvider>
  )
}
// 從工具列打開的浮層裡有單選分段
function Opened({ overlay }) {
  const inside = <><Button>第一欄</Button><SegmentedControl aria-label="密度" defaultValue="normal"><SegmentedControlItem value="normal">標準</SegmentedControlItem><SegmentedControlItem value="loose">寬鬆</SegmentedControlItem></SegmentedControl><Button>儲存</Button></>
  const trigger = <Button variant="tertiary">顯示設定</Button>
  return (
    <TooltipProvider>
      <div data-bar><Toolbar aria-label="訂單工具列" data-host><Button variant="tertiary">匯出</Button>
        {overlay === 'popover' && <Popover><PopoverTrigger asChild>{trigger}</PopoverTrigger><PopoverContent aria-label="顯示設定"><PopoverBody>{inside}</PopoverBody></PopoverContent></Popover>}
        {overlay === 'dialog' && <Dialog><DialogTrigger asChild>{trigger}</DialogTrigger><DialogContent><DialogHeader><DialogTitle>顯示設定</DialogTitle></DialogHeader><DialogBody>{inside}</DialogBody></DialogContent></Dialog>}
        <Button variant="tertiary">套用</Button></Toolbar></div>
    </TooltipProvider>
  )
}
// 工具列裡有輸入框 / 滑桿:三個宿主(BulkActionBar、Toolbar、Calendar 工具列)同一組
function Inputs({ host, field }) {
  const input = PICKERS[field] ?? OWN_ARROWS[field] ?? (field === 'slider' ? <Slider aria-label="門檻" defaultValue={[50]} className="w-24" /> : field ? <Input aria-label="搜尋" defaultValue="急件" className="w-24" /> : null)
  const apply = <Button key="apply" variant="tertiary" onClick={press('套用')}>套用</Button>
  const cancel = <Button key="cancel" variant="tertiary">取消</Button>
  return (
    <TooltipProvider>
      <button id="before">前</button>
      {host === 'bulk' && <BulkActionBar data-bar data-host selection={['a']} onClearSelection={() => {}} actions={<>{input}{apply}{cancel}</>} />}
      {host === 'toolbar' && <div data-bar><Toolbar aria-label="訂單工具列" data-host><Button>第一</Button>{input}{apply}{cancel}</Toolbar></div>}
      {host === 'calendar' && <div data-bar data-host style={{ height: 500 }}><Calendar defaultReferenceDate={new Date(2026, 6, 8)} today={new Date(2026, 6, 8)} events={[]} readOnlyDates hideCreate eventDetail={{ onEventChange: () => {} }}
        toolbar={<><CalendarNavigation><CalendarPrevButton /><CalendarNextButton /></CalendarNavigation><CalendarTitle />{input}{apply}{cancel}</>} /></div>}
      <button id="after">後</button>
    </TooltipProvider>
  )
}
// 檔案卡的列尾:四顆圖示鈕,最後一顆停用;wrap = 產品在外面包了一層
const FILE_ACTIONS = ['預覽', '下載', '複製連結', '刪除']
const fileActions = (names, off) => names.map((name) => <Button key={name} hidden={name === off} variant="text" size="xs" iconOnly startIcon={ICONS[FILE_ACTIONS.indexOf(name) + 2]} aria-label={name} disabled={name === '刪除'} onClick={(e) => window.__hits.push({ name, on: e.currentTarget.getAttribute('aria-label') })} />)
// 寬會換、可是收著時看不到的一顆:字只在寬螢幕出現、內距跟著外層的屬性
const TAILS = { 跨斷點: <Button key="tail" variant="text" size="xs" startIcon={Archive} aria-label="封存"><span className="hidden xl:inline">封存到季度資料夾</span></Button>, 外層換屬性: <Button key="tail" variant="text" size="xs" startIcon={Archive} className="group-data-[editing]/files:px-10">封存</Button>, 外層藏掉裡面的字: <Button key="tail" variant="text" size="xs" startIcon={Archive} aria-label="封存"><span className="hidden group-data-[editing]/files:inline">封存到季度資料夾</span></Button> }
function Files({ file: { cards = 1, tail, editing, w, hug, size, progress = 45, mode = 'rich', names = FILE_ACTIONS, off, status, wrap, list, name = 'checkout-api-timeout-trend.png' } }) {
  const [files, setFiles] = React.useState(['a', 'b', 'c'].map((id) => ({ id, name: 'checkout-api-timeout-trend-' + id + '.png', status: 'completed', description: size })))
  const card = list ? <FileUpload files={files} fileListMode="rich" fileActions={() => <>{fileActions(['預覽', '下載', '複製連結'])}</>} onRemove={(id) => setFiles((all) => all.filter((f) => f.id !== id).map((f) => (list === 'renew' ? { ...f, id: f.id + '2' } : f)))} />
          : <FileItem mode={mode} name={name} description={size} status={status} progress={progress} onClick={() => window.__hits.push({ name: '整列' })} actions={wrap ? <span className="inline-flex gap-1">{fileActions(names)}</span> : <>{fileActions(names, off)}{TAILS[tail]}</>} />
  return (
    <TooltipProvider>
      <div data-bar className="group/files" data-editing={editing} style={{ width: w }}>
        {cards > 1 ? Array.from({ length: cards }, (_, i) => <div key={i}>{card}</div>) : hug === 'table' ? <table><tbody><tr><td>負責人</td><td>{card}</td></tr></tbody></table> : <div style={hug ? { width: 'fit-content', maxWidth: '100%' } : undefined}>{card}</div>}
      </div>
    </TooltipProvider>
  )
}
// 最後一顆「刪除」由產品決定此刻出不出現;long = 它的字在窄視窗是短的
const HiddenInside = React.forwardRef(({ off, name, ...rest }, ref) => <Button ref={ref} hidden={off} {...rest} />)
function Away({ away: { on, w, long, off, ...last } }) {
  const names = on === 'file' ? FILE_ACTIONS : [0, 1, 2, 5].map((i) => NAMES[i])
  const look = on === 'file' ? { variant: 'text', size: 'xs', iconOnly: true, startIcon: Tag } : { variant: 'tertiary', size: 'md' }
  const buttons = names.map((name, i) => {
    const B = i === 3 && off !== undefined ? HiddenInside : Button
    return <B key={name} {...look} aria-label={on === 'file' ? name : undefined} {...(i === 3 ? { ...last, ...(off === undefined ? {} : { off }) } : {})}>{on === 'file' ? undefined : i === 3 && long ? <>刪除<span className="max-sm:hidden">選取的議題</span></> : name}</B>
  })
  const items = buttons.map((b, i) => <ToolbarItem key={names[i]} priority={-i} menuItem={<DropdownMenuItem>{names[i]}</DropdownMenuItem>}>{b}</ToolbarItem>)
  return (
    <TooltipProvider><div data-bar style={{ width: w }}>
      {on === 'file' ? <FileItem name="季報.pdf" description="2.4 MB" actions={<>{buttons}</>} />
        : on === 'bulk' ? <BulkActionBar selection={['a', 'b']} onClearSelection={() => {}} actions={<>{off === undefined ? buttons : items}</>} />
          : <Toolbar aria-label="訂單工具列" size="md">{items}</Toolbar>}
    </div></TooltipProvider>
  )
}
// 產品之後才藏、才放(window.__off({ 幾號: 'hidden' | 'class' }));spin = 最後一顆裡有東西每一格都用行內樣式在動
function Shifts({ shifts: { w, spin, off: first = {} } }) {
  const [off, setOff] = React.useState(first)
  window.__off = (next) => flushSync(() => setOff(next))
  const turn = React.useRef(null)
  React.useLayoutEffect(() => { // 卸載的同一刻就停(晚一步,那一顆已經不在)
    if (!spin) return
    let id = 0, deg = 0
    const go = () => { turn.current.style.transform = 'rotate(' + (deg += 6) + 'deg)'; id = requestAnimationFrame(go) }
    go()
    return () => cancelAnimationFrame(id)
  }, [spin])
  return (
    <TooltipProvider><div data-bar style={{ width: w }}><Toolbar aria-label="訂單工具列" size="md">
      {[0, 1, 2, 5].map((n, i) => <ToolbarItem key={n} priority={-i} menuItem={<DropdownMenuItem>{NAMES[n]}</DropdownMenuItem>}>
        <Button variant="tertiary" size="md" hidden={off[i] === 'hidden'} className={off[i] === 'class' ? 'hidden' : undefined}>{NAMES[n]}{i === 3 ? <span ref={turn} aria-hidden="true" /> : null}</Button>
      </ToolbarItem>)}
    </Toolbar></div></TooltipProvider>
  )
}
const root = createRoot(document.getElementById('root'))
let key = 0
window.__show = (props, keep) => { if (!keep) key++; window.__hits = []; root.render(props.shifts ? <Shifts key={key} {...props} /> : props.away ? <Away key={key} {...props} /> : props.file ? <Files key={key} {...props} /> : props.kind ? <Renamed key={key} {...props} /> : props.hug ? <Hugged key={key} {...props} /> : props.hugs ? <IconHugs key={key} {...props} /> : props.icons ? <IconBar key={key} {...props} /> : props.groups ? <Grouped key={key} {...props} /> : props.swap ? <Swap key={key} {...props} /> : props.overlay ? <Opened key={key} {...props} /> : props.effect ? <Range key={key} {...props} /> : props.host ? <Inputs key={key} {...props} /> : <App key={key} {...props} />) }
window.__keys = flatten.flattenChildren
  ? flatten.flattenChildren([<React.Fragment key="a">{plain(0)}<i /></React.Fragment>, <React.Fragment key="b"><i /><i /></React.Fragment>, <React.Fragment key="c"><i /></React.Fragment>]).map((c) => String(c.key))
  : null
window.__show({ scene: 'list', n: 6 })
`

/** 頁面端:列上看得見的控件(名稱、盒子、按不按得到)、內容右緣、計數行數 */
const READ = (known) => {
  const bar = document.querySelector('[data-bar]')
  if (!bar) return null
  const cs = getComputedStyle(bar)
  const box = bar.getBoundingClientRect()
  // 停用鈕的 textContent 後面接著給讀屏的停用原因(sr-only),名稱只取按鈕自己的字
  const nameOf = (b) => b.getAttribute('aria-label') ?? known.find((x) => b.textContent.startsWith(x)) ?? b.textContent
  const controls = [...bar.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => {
    const r = b.getBoundingClientRect()
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return { name: nameOf(b), left: r.left, right: r.right, width: r.width, height: r.height, hit: Boolean(at && b.contains(at)), tab: b.tabIndex, trigger: b.hasAttribute('data-toolbar-trigger') }
  })
  const count = bar.querySelector('[aria-live]')
  return {
    controls, role: bar.getAttribute('role'), height: box.height, gap: parseFloat(cs.columnGap),
    contentLeft: box.left + parseFloat(cs.paddingLeft), contentRight: box.right - parseFloat(cs.paddingRight),
    countLines: count ? Math.round(count.getBoundingClientRect().height / parseFloat(getComputedStyle(count).lineHeight)) : 1, // 單獨的 Toolbar 沒有「已選 N 項」
    pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
  }
}

/** 檔案卡:看得見的鈕、大小幾行、鈕凸出卡片多少、疊不疊到字、文字欄還多出多少(= 沒多收) */
const READ_FILE = () => {
  const bar = document.querySelector('[data-bar]'), card = bar.querySelector('[data-file-item-actions]')?.closest('.group\\/row') ?? bar.firstElementChild
  const box = card.getBoundingClientRect(), text = card.querySelector('[data-item-desc]')?.lastElementChild ?? card.querySelector('[data-item-text] .truncate, .truncate')
  const range = document.createRange(); range.selectNodeContents(text)
  const words = range.getBoundingClientRect(), shown = [...card.querySelectorAll('button:not([data-row-focus-target])')].filter((b) => b.getClientRects().length)
  const rects = shown.map((b) => b.getBoundingClientRect())
  return {
    buttons: shown.map((b, i) => ({ name: b.getAttribute('aria-label'), left: rects[i].left - box.left, tab: b.tabIndex })), height: box.height, name: card.querySelector('.truncate').getBoundingClientRect().width,
    lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, outside: Math.max(0, ...rects.map((r) => r.right - box.right)),
    overlap: rects.some((r) => r.left < words.right - 0.5 && r.right > words.left + 0.5 && r.top < words.bottom - 0.5 && r.bottom > words.top + 0.5),
    room: text.getBoundingClientRect().width - words.width, need: words.width, pitch: (rects[0]?.width ?? 0) + 8, // 放回一顆要多佔的寬(24 的鈕 + 間距 8)
    width: box.width, cut: (() => { const n = card.querySelector('.truncate'), g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect().width > n.getBoundingClientRect().width + 0.5 })(), // 檔名有沒有被截
    role: card.querySelector('[data-file-item-actions]')?.getAttribute('role') ?? null,
  }
}

/**
 * 拖寬時「手還在動」由檢查說了算:計時照拖了幾步走(一步算 16 毫秒),不照機器花了多久。元件停手 150 毫秒會攤開重量一次(use-overflow-items.ts `SETTLED_MS`),
 * 照真的時間的話,慢的機器一步就超過,元件以為停手了,會被算成「拖的途中攤開」(CI 2026-12-28 紅過一步)。
 * 每一步都重設的計時走不到;一步之內就到期的照樣跑。`stop()` = 手停 400 毫秒:到期的照先後跑完,還沒到的接回真的計時。在頁面裡跑
 */
const DRAG = () => {
  const { setTimeout: set, clearTimeout: clear } = window
  const waiting = new Map()
  let now = 0
  let id = 0
  window.setTimeout = (run, ms = 0, ...args) => {
    if (!(ms > 0)) return set.call(window, run, ms, ...args)
    waiting.set(--id, { at: now + ms, run: () => run(...args) }) // 負的:不會撞到真的計時的編號
    return id
  }
  window.clearTimeout = (timer) => { if (!waiting.delete(timer)) clear.call(window, timer) }
  const pass = (ms) => {
    const until = now + ms
    const next = () => [...waiting].filter(([, t]) => t.at <= until).sort(([, a], [, b]) => a.at - b.at)[0]
    for (let due = next(); due; due = next()) { waiting.delete(due[0]); now = due[1].at; due[1].run() }
    now = until
  }
  const stop = () => {
    pass(400)
    Object.assign(window, { setTimeout: set, clearTimeout: clear })
    for (const { at, run } of waiting.values()) set.call(window, run, at - now)
  }
  return { step: () => pass(16), stop }
}

const isAction = (c) => !c.trigger && c.name !== CLEAR
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

async function runVariant(page, label, mutate, steps = null) {
  // 修改前的樹沒有 lib/flatten-children.ts:harness 以有沒有這支檔決定 import(沒有 = keys 那一格紅)
  const { existsSync } = await import('node:fs')
  const { join } = await import('node:path')
  const hasFlatten = existsSync(join(SOURCE_ROOT, 'packages/design-system/src/lib/flatten-children.ts'))
  const harness = hasFlatten ? HARNESS.replace("'ds-gate-flatten'", "'@/design-system/lib/flatten-children'") : HARNESS.replace("import * as flatten from 'ds-gate-flatten'", 'const flatten = {}')
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness, harnessName: 'bulk-action-bar-overflow-harness.tsx', mutate })
  mutate?.assertApplied?.()
  await page.setViewportSize({ width: 1280, height: 720 })
  const { pageErrors, dispose } = await mountHarness(page, code, '[data-bar]'), watch = watchPage(page, pageErrors)
  const checks = []
  const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail })
  return watch.judge(steps ? () => steps(page) : async () => {
    await page.addStyleTag({ content: STYLE })
    await page.evaluate(() => document.fonts.ready)
    const d = makeDriver(page)
    const show = async (w, props, keep = false) => {
      await page.setViewportSize({ width: w, height: 720 })
      await page.evaluate(([p, k]) => window.__show(p, k), [props, keep])
      await d.settle()
      const r = await page.evaluate(READ, NAMES)
      if (!r) throw new InstrumentError(`${JSON.stringify(props)}:找不到批次操作列`)
      return r
    }
    const names = (r) => r.controls.filter(isAction).map((c) => c.name)

    // 基準寬:1280 放得下 6 顆時量。要是放不下 = 這一趟沒有基準
    const wide = await show(1280, { scene: 'list', n: 6 })
    const first = wide.controls.find(isAction)
    if (!first || wide.controls.at(-1).right > wide.contentRight + TOL) throw new InstrumentError('1280 放不下 6 顆動作,量不到各顆的自然寬')
    const lead = first.left - wide.contentLeft
    // 突變「永遠有⋯」下 1280 也收得到齊,動作少於 6 顆才是沒有基準
    const widthOf = Object.fromEntries(wide.controls.filter(isAction).map((c) => [c.name, c.width]))
    if (Object.keys(widthOf).length !== NAMES.length) throw new InstrumentError(`1280 只看得到 ${Object.keys(widthOf).length} 顆動作,量不到各顆的自然寬`)
    const triggerWidth = wide.controls.find((c) => c.name === CLEAR).height
    /** 放得下的最少收法:從最後一顆起收 k 顆(收了才替「⋯」留寬) */
    const fewest = (content, n) => {
      for (let k = 0; k <= n; k++) {
        const kept = NAMES.slice(0, n - k)
        const need = lead + kept.reduce((s, x) => s + widthOf[x], 0) + wide.gap * Math.max(0, kept.length - 1) + (k ? (kept.length ? wide.gap : 0) + triggerWidth : 0)
        if (need <= content + TOL) return k
      }
      return n
    }

    for (const c of CELLS) {
      const r = await show(c.w, { scene: 'list', n: c.n })
      const outside = r.controls.filter((x) => x.right > r.contentRight + TOL || !x.hit).map((x) => x.name)
      add(`fit-${c.id}`, !outside.length && r.countLines === 1 && r.pageOverflow <= 0, `超出或按不到:${outside.join('、') || '無'};計數 ${r.countLines} 行;整頁橫向多 ${r.pageOverflow}px`)
      const k = fewest(r.contentRight - r.contentLeft, c.n)
      const want = NAMES.slice(0, c.n - k)
      const trigger = r.controls.some((x) => x.trigger)
      add(`steps-${c.id}`, same(names(r), want) && trigger === k > 0, `看得見 ${names(r).join('、') || '無'};⋯ ${trigger ? '有' : '沒有'}(應收 ${k} 顆)`)
    }

    // 選單:390 × 6
    const narrow = await show(390, { scene: 'list', n: 6 })
    const trigger = narrow.controls.find((c) => c.trigger)
    const clearBox = narrow.controls.find((c) => c.name === CLEAR)
    const hiddenNames = NAMES.filter((x) => !names(narrow).includes(x))
    const TRIGGER = '[data-bar] [data-toolbar-trigger]'
    const noTrigger = '沒有「⋯」'
    add('size', trigger && Math.abs(trigger.height - clearBox.height) <= TOL, trigger ? `⋯ 高 ${trigger.height}、清除鈕高 ${clearBox.height}` : noTrigger)
    if (trigger) {
      await d.click(TRIGGER)
      const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((i) => ({ name: i.textContent, disabled: i.getAttribute('aria-disabled') === 'true' })))
      add('menu', same(items, hiddenNames.map((name) => ({ name, disabled: name === '刪除' }))), `選單:${items.map((i) => i.name + (i.disabled ? '(停用)' : '')).join('、')}`)
      if (await page.locator('[role=menuitem]', { hasText: '下載' }).count()) await d.click('[role=menuitem]:has-text("下載")')
      const hits = await page.evaluate(() => window.__hits)
      add('press', same(hits, [{ name: '下載', on: '下載' }]), `onClick:${JSON.stringify(hits)}`)
    } else { add('menu', false, noTrigger); add('press', false, noTrigger) }

    // 鍵盤:一個停點、→ 走到「⋯」、不繞回
    await show(390, { scene: 'list', n: 6 })
    const stops = (await page.evaluate(READ, NAMES)).controls.filter((c) => c.tab === 0).length
    const active = () => page.evaluate(() => { const a = document.activeElement; return a?.hasAttribute('data-toolbar-trigger') ? '⋯' : a?.getAttribute('aria-label') ?? a?.textContent })
    await d.focus('[role=checkbox]')
    await d.press('Tab')
    const walked = [await active()]
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'Home', 'End']) { await d.press(key); walked.push(await active()) }
    add('one-stop', stops === 1 && same(walked, [CLEAR, NAMES[0], '⋯', '⋯', CLEAR, '⋯']), `停點 ${stops} 個;走過 ${walked.join(' → ')}`)

    // 焦點所在的那一顆在變窄時被收走
    const landed = []
    for (const name of ['下載', NAMES[0]]) {
      await show(1280, { scene: 'list', n: 6 })
      await page.evaluate((text) => [...document.querySelectorAll('[data-bar] button')].find((b) => b.textContent === text).focus(), name)
      await show(390, { scene: 'list', n: 6 }, true)
      landed.push(await page.evaluate(() => document.activeElement === document.body) ? 'body' : await active())
    }
    add('focus-kept', same(landed, ['⋯', NAMES[0]]), `「下載」被收 → ${landed[0]};「${NAMES[0]}」沒被收 → ${landed[1]}`)

    // 焦點停在「⋯」(或它打開的選單裡)、變寬到「⋯」不見了
    const unfolded = []
    for (const opened of [false, true]) {
      const narrow = await show(390, { scene: 'list', n: 6 })
      const stayed = names(narrow)
      if (!narrow.controls.some((c) => c.trigger)) { unfolded.push(noTrigger); continue }
      await d.focus(TRIGGER)
      if (opened) await d.press('Enter')
      const wideAgain = await show(1280, { scene: 'list', n: 6 }, true)
      const first = names(wideAgain).find((name) => !stayed.includes(name))
      const at = await page.evaluate(() => document.activeElement === document.body) ? 'body' : await active()
      unfolded.push(at === first && !await page.locator('[role=menu]').count() ? 'ok' : `焦點在 ${at}(該在 ${first})${await page.locator('[role=menu]').count() ? ',選單還開著' : ''}`)
    }
    add('focus-unfolded', same(unfolded, ['ok', 'ok']), `停在「⋯」:${unfolded[0]};選單開著:${unfolded[1]}`)

    const pair = await show(390, { scene: 'list', n: 1 })
    add('group', pair.role === 'group' && pair.controls.length === 2 && pair.controls.every((c) => c.tab === 0), `${pair.controls.length} 顆,role=${pair.role}`)

    // 動作增減:先沒有「合併議題」,再插到最前面(同一次掛載)
    await show(390, { scene: 'merge', merge: false })
    const merged = await show(390, { scene: 'merge', merge: true }, true)
    add('order-later', names(merged)[0] === '合併議題' && merged.controls.some((c) => c.trigger), `看得見 ${names(merged).join('、') || '無'}`)
    add('no-grow', Math.abs(merged.height - narrow.height) <= TOL, `直排容器有剩餘高度:列高 ${merged.height}(一般 ${narrow.height})`)

    const prio = await show(390, { scene: 'priority' })
    add('priority', same(names(prio), ['指派負責人']) && prio.controls.some((c) => c.trigger), `看得見 ${names(prio).join('、') || '無'}`)

    // 同一次掛載裡內容變寬:視窗定在「剛好放得下」(多 4px),只改計數 / 只多一顆自訂動作,視窗與按鈕都不動
    const roomy = await show(1280, { scene: 'grow' })
    const snug = Math.ceil(1280 - (roomy.contentRight - roomy.controls.at(-1).right)) + 4
    const fitsNow = (r) => r.controls.every((x) => x.right <= r.contentRight + TOL && x.hit)
    for (const [id, props] of [['count-grows', { total: 5370 }], ['action-added', { extra: true }]]) {
      const before = await show(snug, { scene: 'grow' })
      const grown = await show(snug, { scene: 'grow', ...props }, true)
      const after = await show(snug, { scene: 'grow' }, true)
      const collapsed = (r) => r.controls.some((x) => x.trigger)
      add(id, fitsNow(before) && !collapsed(before) && fitsNow(grown) && collapsed(grown) && (!props.extra || names(grown).includes('匯出整份報表')) && !collapsed(after) && same(names(after), names(before)),
        `視窗 ${snug}:先 ${names(before).join('、')}${collapsed(before) ? ' + ⋯' : ''} → ${names(grown).join('、')}${collapsed(grown) ? ' + ⋯' : ''}(最右 ${Math.round(grown.controls.at(-1).right - grown.contentRight)}px)→ ${names(after).join('、')}${collapsed(after) ? ' + ⋯' : ''}`)
    }

    // 收起來的那一顆字變短(視窗、別的按鈕都不動):先量「短字剛好放得下」的視窗寬
    const LONGER = '匯出整份季度報表與附件'
    const fitWidth = (r) => Math.ceil(1280 - (r.contentRight - r.controls.at(-1).right)) + 4
    const looks = async () => { const r = await page.evaluate(READ, NAMES); return { list: names(r), folded: r.controls.some((x) => x.trigger), words: await page.evaluate(() => [...document.querySelectorAll('[data-bar] button')].filter((b) => b.getClientRects().length).map((b) => (b.textContent ? '字' : '圖')).join('')) } }
    const shortAt = fitWidth(await show(1280, { scene: 'rename', name: '匯出' }))
    const renamed = {}
    for (const [step, name] of [['先', '匯出'], ['長', LONGER], ['短', '匯出']]) { await show(shortAt, { scene: 'rename', name }, step !== '先'); renamed[step] = await looks() }
    const selfAt = fitWidth(await show(1280, { kind: 'self' }))
    await show(selfAt, { kind: 'self' }, true)
    for (const [step, name] of [['自己換長', LONGER], ['自己換短', '匯出']]) { await page.evaluate((text) => window.__rename(text), name); await d.settle(); renamed[step] = await looks() }
    const back = (x) => !x.folded && x.list.includes('匯出')
    // 回到藏之前同一個寬:寬沒有「變」,一樣要重量。視窗 = 兩顆剛好放得下:六顆時收到只剩一顆加「⋯」
    const away = [], awayAt = fitWidth(await show(1280, { scene: 'list', n: 2 }))
    for (const [title, css, from, to] of [['擠到 0 時變多', 'width:0;overflow:hidden', 2, 6], ['藏著時變少', 'display:none', 6, 2]]) {
      const box = async (style) => { await page.evaluate((style) => { document.getElementById('root').style.cssText = style }, style); await d.settle() }
      await show(awayAt, { scene: 'list', n: from })
      await box(css)
      await show(awayAt, { scene: 'list', n: to }, true)
      await box('')
      const live = names(await page.evaluate(READ, NAMES)), fresh = names(await show(awayAt, { scene: 'list', n: to }))
      away.push({ title, live, fresh })
    }
    add('away', away.every((a) => same(a.live, a.fresh)) && away[0].fresh.length < 6, away.map((a) => `${a.title}:${a.live.join('、')}(直接打開 ${a.fresh.join('、')})`).join(';'))
    // 外層跟著內容變窄的話,放寬時工具列收不到「變寬了」
    const hugs = []
    for (const on of ['bulk', 'toolbar']) for (const hug of ['依內容寬', '直排靠左', '行內', '橫排直接放']) {
      const fresh = [], live = []
      // 改容器的寬、視窗不動:視窗跟著變的話,別的路也可能重量,看不出外層的寬對不對
      for (const width of [220, 480, 900]) fresh.push(names(await show(1280, { hug, on, width })))
      await show(1280, { hug, on, width: 900 })
      for (const width of [220, 480, 900]) live.push(names(await show(1280, { hug, on, width }, true)))
      hugs.push({ title: `${on === 'bulk' ? 'BulkActionBar' : 'Toolbar'} ${hug}`, ok: same(live, fresh) && fresh[0].length < 4 && fresh[2].length === 4, live, fresh })
    }
    add('hug-back', hugs.every((h) => h.ok), hugs.map((h) => `${h.title}:220 / 480 / 900 各 ${h.live.map((x) => x.length).join(' / ')} 顆(直接打開 ${h.fresh.map((x) => x.length).join(' / ')})`).join(';'))
    const hugCells = async (hugs, keep) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.evaluate(([p, k]) => window.__show(p, k), [{ hugs }, keep])
      await d.settle()
      return page.evaluate(() => [...document.querySelectorAll('[data-hug]')].map((cell) => {
        const bar = cell.querySelector('[data-toolbar]'), seen = bar ? [...bar.querySelectorAll('button')].filter((b) => b.getClientRects().length) : []
        const lines = new Set(seen.map((b) => Math.round(b.getBoundingClientRect().top))).size
        return { at: cell.dataset.hug, width: bar?.getBoundingClientRect().width, words: bar ? seen.map((b) => (b.dataset.toolbarTrigger === '' ? '⋯' : b.textContent ? '字' : '圖')).join('') + (lines > 1 ? `(折成 ${lines} 行)` : '') : '丟錯' }
      }))
    }
    const hugFresh = await hugCells({})
    const hugFixed = await hugCells({ fixed: hugFresh.map((x) => x.width ?? 240) })
    await hugCells({ all: 900 }); const hugNarrowed = await hugCells({}, true)
    await hugCells({ all: 240 }); const hugWidened = await hugCells({}, true)
    if (!hugFixed.some((x) => /圖/.test(x.words))) throw new InstrumentError('對照的寬裡沒有一格要先只剩圖示 —— 量不到')
    const hugBad = hugFresh.flatMap(({ at, words }, i) => [['直接打開', words], ['拖窄', hugNarrowed[i].words], ['拖寬', hugWidened[i].words]].filter(([, got]) => got !== hugFixed[i].words).map(([how, got]) => `${at} ${how} ${got}(直接給那麼寬 ${hugFixed[i].words})`))
    const allWords = hugFresh.filter((x) => / 900$/.test(x.at) && !x.at.includes('標題')).every((x) => x.words.startsWith('字字字字'))
    add('icon-hug', !hugBad.length && allWords, hugBad.length ? `${hugBad.length} / ${hugFresh.length * 3} 種不同:${hugBad.slice(0, 4).join(';')}` : hugFresh.map((x) => `${x.at} ${x.words}`).join(';'))
    // 第一顆看得見、有字的鈕:記住它 → 換字之後還是不是它
    const firstButton = (mark) => page.evaluate((mark) => { const el = [...document.querySelectorAll('[data-bar] button')].find((b) => b.getClientRects().length && b.textContent); if (mark) el.marked = true; return { text: el.textContent, same: el.marked === true, menu: el.getAttribute('aria-haspopup') === 'menu' } }, mark)
    await show(1280, { swap: { width: 300 } })
    if (!(await firstButton(true)).menu) throw new InstrumentError('300px 時分段沒有換成下拉鈕 —— 量不到')
    // 選完選單自己收;再打開、選回來:鈕要一直是同一顆
    const switchTo = async (from, to) => {
      await page.locator('[data-bar] button[aria-haspopup="menu"]', { hasText: from }).click()
      await page.locator('[role="menuitemradio"]', { hasText: to }).click()
      await d.settle()
      return { ...await firstButton(), open: await page.locator('[role="menuitemradio"]').count() > 0 }
    }
    const chosen = await switchTo('全部', '等待主管核准')
    const repicked = chosen.open ? { open: true } : await switchTo('等待主管核准', '全部')
    await show(1280, { swap: { width: 900, name: '追蹤' } }); await firstButton(true)
    await show(1280, { swap: { width: 900, name: '取消追蹤' } }, true)
    const relabeled = await firstButton()
    add('same-button', chosen.same && !chosen.open && chosen.text === '等待主管核准' && repicked.same && !repicked.open && repicked.text === '全部' && relabeled.same && relabeled.text === '取消追蹤',
      `下拉鈕選「${chosen.text}」:選單${chosen.open ? '還開著' : '被關掉'}、${chosen.same ? '同一顆' : '重裝了'};重開再選回「${repicked.text}」:選單${repicked.open ? '還開著' : '被關掉'}、${repicked.same ? '同一顆' : '重裝了'};換字「${relabeled.text}」:${relabeled.same ? '同一顆' : '重裝了'}`)
    // 看得見的依序:b = 按鈕、d = 分隔線、t = 「⋯」
    const row = async (groups, keep) => { await show(1280, { groups }, keep); return page.evaluate(() => [...document.querySelector('[data-bar]').children].filter((el) => el.getClientRects().length).map((el) => (el.hasAttribute('data-action-divider') ? 'd' : el.dataset.toolbarTrigger === '' ? 't' : 'b')).join('')) }
    const lone = [], seenRows = new Set()
    for (const [sizes, last] of [[[2, 2], false], [[2, 1, 2], false], [[1, 3], true]]) for (let width = 1000; width >= 40; width -= 40) {
      const seen = await row({ sizes, last, width }, width < 1000)
      seenRows.add(seen)
      if (/^d|dd|dt|d$/.test(seen)) lone.push(`${sizes.join(' + ')} 顆 @${width}:${seen}`)
    }
    for (const want of [/^bbdbb/, /^bbd?t$/, /^d?t$/]) if (![...seenRows].some((seen) => want.test(seen))) throw new InstrumentError(`分組的工具列沒有走到 ${want}(看到 ${[...seenRows].join('、')})—— 量不到`)
    await row({ sizes: [2, 2], width: 1000 })
    const exact = await page.evaluate(() => { const bar = document.querySelector('[data-bar]'), [a, b] = [...bar.querySelectorAll('button')].map((x) => x.getBoundingClientRect().width); return Math.ceil(a + b + 2 * parseFloat(getComputedStyle(bar).columnGap)) })
    await row({ sizes: [2, 2], width: 60 })
    const firstKept = await row({ sizes: [2, 2], width: exact + Math.ceil(await page.evaluate(() => document.querySelector('[data-toolbar-trigger]').getBoundingClientRect().width)) })
    add('lines', !lone.length && firstKept === 'bbt', `${lone.length ? `孤單的線:${lone.slice(0, 4).join(';')}` : `${seenRows.size} 種排法都沒有孤單的線`};剛好放得下第一組加「⋯」:${firstKept}`)
    // 一顆圖示連間距的寬由標準密度現算;剛好放得下 k 顆的寬,寬鬆時一定少一顆
    // 靜置:掛好、過 ICON_STILL_FRAMES 格之後再數 ICON_STILL_FRAMES 格裡畫面被改幾次。不走 show:它要等版面靜止,一直重量時等不到
    const still = []
    for (const width of [260, 150]) {
      const seen = await page.evaluate(async ([w, frames]) => {
        const pass = async () => { for (let i = 0; i < frames; i++) await new Promise((r) => requestAnimationFrame(r)) }
        window.__show({ icons: { width: w, own: true } }); await pass()
        let changes = 0
        const watch = new MutationObserver((r) => { changes += r.length }); watch.observe(document.querySelector('[data-bar]'), { subtree: true, childList: true, attributes: true, characterData: true })
        await pass(); watch.disconnect()
        const shown = [...document.querySelectorAll('[data-bar] a, [data-bar] button:not([data-toolbar-trigger])')].filter((el) => el.getClientRects().length)
        return { changes, icons: shown.filter((el) => !el.textContent).length }
      }, [width, ICON_STILL_FRAMES])
      if (!seen.icons) throw new InstrumentError(`寬 ${width} 沒有一顆只剩圖示 —— 量不到靜置時會不會改畫面`)
      still.push({ width, ...seen })
    }
    add('icon-still', still.every((x) => !x.changes), still.map((x) => `寬 ${x.width}:${x.icons} 顆只剩圖示,${ICON_STILL_FRAMES} 格裡改 ${x.changes} 次`).join(';'))
    const iconRow = async (width, density, keep) => { await show(1280, { icons: { width, density } }, keep); return (await looks()).words }
    await iconRow(60)
    const unit = await page.evaluate(() => { const bar = document.querySelector('[data-bar]'), one = [...bar.querySelectorAll('button')].find((b) => b.getClientRects().length); return { one: one.getBoundingClientRect().width, gap: parseFloat(getComputedStyle(bar).columnGap) } })
    const switched = []
    for (const k of [2, 3, 4]) { const width = k * unit.one + (k - 1) * unit.gap; const want = await iconRow(width), roomy = await iconRow(width, 'lg'); switched.push({ k, want, roomy, got: await iconRow(width, undefined, true) }) }
    if (switched.some((x) => x.roomy === x.want)) throw new InstrumentError(`寬鬆時沒有少放一顆:${JSON.stringify(switched)} —— 量不到放不放得回來`)
    add('icon-density', switched.every((x) => x.got === x.want), switched.map((x) => `放得下 ${x.k} 顆:寬鬆 ${x.roomy} → 標準 ${x.got}(直接打開 ${x.want})`).join(';'))
    add('text-shrinks', back(renamed.先) && renamed.長.folded && back(renamed.短) && renamed.自己換長.folded && back(renamed.自己換短),
      Object.entries(renamed).map(([step, x]) => `${step}:${x.list.join('、')}${x.folded ? ' + ⋯' : ''}`).join(';'))
    const iconAt = fitWidth(await show(1280, { kind: 'icon', name: '匯出' }))
    const iconForms = []
    for (const [i, name] of ['匯出', LONGER, '匯出'].entries()) { await show(iconAt, { kind: 'icon', name }, i > 0); iconForms.push((await looks()).words) }
    add('icon-relabel', same(iconForms, ['字字', '字圖', '字字']), `短 → 長 → 短:${iconForms.join(' → ')}`)

    // 產品自己藏起來的:列上、選單裡都不能出現
    const menuNow = async () => {
      if (!await page.locator(TRIGGER).count() || !await page.locator(TRIGGER).isVisible()) return null
      await d.click(TRIGGER)
      const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((i) => i.textContent))
      await d.press('Escape')
      return items
    }
    const ownWide = names(await show(1280, { scene: 'own', off: true }))
    const ownShown = await show(390, { scene: 'own', off: false })
    await show(390, { scene: 'own', off: true }, true)
    const ownMenu = await menuNow()
    add('own-hidden', same(ownWide, NAMES.slice(0, 3)) && !names(ownShown).includes('刪除') && ownMenu?.length && !ownMenu.includes('刪除'), `1280 看得見 ${ownWide.join('、')};390 收起後才藏,選單 ${ownMenu?.join('、') ?? noTrigger}`)
    const itemWide = names(await show(1280, { scene: 'item', off: true }))
    const itemBack = names(await show(1280, { scene: 'item', off: false }, true))
    await show(390, { scene: 'item', off: true })
    const itemMenu = await menuNow()
    // 視窗定在「四顆剛好少一點、三顆放得下」:藏掉一顆,別的要放得回來
    const four = await show(1280, { scene: 'item', off: false })
    const tightWidth = Math.floor(1280 - (four.contentRight - four.controls.at(-1).right)) - 4
    const squeezed = await show(tightWidth, { scene: 'item', last: true, off: false })
    const freed = await show(tightWidth, { scene: 'item', last: true, off: true }, true)
    add('item-hidden', same(itemWide, NAMES.slice(0, 3)) && itemBack.includes('刪除') && itemMenu?.length && !itemMenu.includes('刪除') && names(squeezed).includes('刪除') && squeezed.controls.some((x) => x.trigger) && same(names(freed), NAMES.slice(0, 3)) && !freed.controls.some((x) => x.trigger),
      `1280 藏著 ${itemWide.join('、')};打開 ${itemBack.join('、')};390 選單 ${itemMenu?.join('、') ?? noTrigger};${tightWidth} 先 ${names(squeezed).join('、')} + ⋯,藏掉後 ${names(freed).join('、')}`)
    // 先收進選單、產品才藏:選單裡沒有、拉寬也不出現;再打開才回來
    await show(390, { scene: 'late', off: false })
    const lateFirst = await menuNow()
    await show(390, { scene: 'late', off: true }, true)
    const lateMenu = await menuNow()
    const lateWide = names(await show(1280, { scene: 'late', off: true }, true))
    const lateBack = names(await show(1280, { scene: 'late', off: false }, true))
    add('late-hidden', lateFirst?.includes('刪除') && lateMenu?.length && !lateMenu.includes('刪除') && same(lateWide, NAMES.slice(0, 3)) && lateBack.includes('刪除'),
      `390 選單先 ${lateFirst?.join('、') ?? noTrigger},藏掉後 ${lateMenu?.join('、') ?? noTrigger};拉到 1280 ${lateWide.join('、')};打開 ${lateBack.join('、')}`)
    await show(390, { scene: 'screen' })
    const screenMenu = await menuNow()
    const screenMid = names(await show(1280, { scene: 'screen' }))
    const screenWide = names(await show(1600, { scene: 'screen' }, true))
    add('screen-hidden', screenMenu?.length && !screenMenu.includes('刪除') && same(screenMid, NAMES.slice(0, 3)) && screenWide.includes('刪除'), `390 選單 ${screenMenu?.join('、') ?? noTrigger};1280 ${screenMid.join('、')};1600 ${screenWide.join('、')}`)

    // 收在「⋯」裡、列寬沒變,產品這時才讓最後一顆不出現 → 剩下三顆剛好放得下、「⋯」不見;讓它變窄 → 四顆都放得下。列寬 = 四顆剛好少一點
    const narrow600 = { className: 'max-sm:hidden' }, wide1000 = { className: 'sm:hidden' }
    const AWAY = [
      ['toolbar 視窗變窄', [1000, narrow600], [600, narrow600]], ['toolbar 視窗變寬', [600, wide1000], [1000, wide1000]],
      ['toolbar 換 class', [1000, {}], [1000, { className: 'hidden' }]], ['toolbar 換行內樣式', [1000, {}], [1000, { style: { display: 'none' } }]],
      ['toolbar 元件自己寫 hidden', [1000, { off: false }], [1000, { off: true }]], ['toolbar 收起來的字變短', [1000, { long: true }], [600, { long: true }]],
      ['bulk 視窗變窄', [1000, narrow600], [600, narrow600]], ['file 視窗變窄', [1000, narrow600], [600, narrow600]],
    ]
    const widths = {}, stuck = []
    for (const [title, [fromW, from], [toW, to]] of AWAY) {
      const [on] = title.split(' '), size = `${on}${from.long ?? ''}`
      if (!widths[size]) {
        await show(1000, { away: { on, w: 900, long: from.long } })
        widths[size] = 898 - (on === 'file' ? (await page.evaluate(READ_FILE)).room : await page.evaluate(() => {
          const bar = document.querySelector('[data-toolbar]')
          return bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight) - [...bar.querySelectorAll('button')].filter((b) => b.getClientRects().length).at(-1).getBoundingClientRect().right
        }))
      }
      const read = async (vw, props, keep) => (await show(vw, { away: { on, w: widths[size], ...props } }, keep)).controls.map((c) => c.name).filter((x) => x !== CLEAR).join('、')
      let before = await read(fromW, from)
      for (let i = 0; on === 'file' && i < 6 && !before.endsWith('更多操作'); i++) { widths[size] -= 8; before = await read(fromW, from) } // 檔案卡的字留多寬由它自己定:往窄找到開始收的寬(不到一顆)
      const after = await read(toW, to, true)
      const want = (on === 'file' ? FILE_ACTIONS : [0, 1, 2, 5].map((i) => NAMES[i])).slice(0, from.long ? 4 : 3).join('、')
      if (!before.endsWith('更多操作') || after !== want) stuck.push(`${title}:${before} → ${after}(該是先收、再 ${want})`)
    }
    add('fold-away', !stuck.length, stuck.join(';') || `${AWAY.length} 種:先收進「⋯」,之後都跟上`)

    // 性質:列上與「⋯」裡的,永遠等於產品現在要顯示的那些,順序照原始碼;標準答案 = 同一個寬、同一種藏法重新掛一次
    const SHIFTS = [0, 1, 2, 5].map((i) => NAMES[i])
    const stay = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }, n)
    const onRow = async () => names(await page.evaluate(READ, NAMES)) // 每格都在動的不等靜止
    let [shiftW, tooWide] = [150, 700] // 列上剩兩顆的最寬那一格:對半找
    while (tooWide - shiftW > 4) { const mid = Math.round((shiftW + tooWide) / 2); if (names(await show(1280, { shifts: { w: mid } })).length > 2) tooWide = mid; else shiftW = mid }
    const shift = async ({ spin, steps, open }) => {
      const off = steps.at(-1)
      const want = { row: names(await show(1280, { shifts: { w: shiftW, off } })), menu: await menuNow() ?? [] }
      const first = names(await show(1280, { shifts: { w: shiftW, spin: false } }))
      if (spin) { await page.evaluate((w) => window.__show({ shifts: { w, spin: true } }), shiftW); await stay(8) }
      if (open) await d.click(TRIGGER)
      await page.evaluate((steps) => { for (const off of steps) window.__off(off) }, steps)
      await stay(20)
      const opened = open ? await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((i) => i.textContent)) : null
      if (open && opened.length) await d.press('Escape')
      const row = await onRow()
      const menu = open ? opened : spin ? null : await menuNow() ?? []
      const all = SHIFTS.filter((_, i) => !off[i])
      const ok = first.length === 2 && same(row, want.row) && (menu === null ? same(row, all) : same(menu, want.menu) && same([...row, ...menu], all))
      return ok ? '' : `${JSON.stringify(steps)}:列上 ${row.join('、')}、選單 ${menu?.join('、') ?? '沒看'}(該是 ${want.row.join('、')} ｜ ${want.menu.join('、') || '沒有'})`
    }
    const shifts = async (id, list, good) => { const bad = []; for (const one of list) { const why = await shift(one); if (why) bad.push(why) } add(id, !bad.length, bad.join(';') || good) }
    await shifts('away-busy', ['hidden', 'class'].map((how) => ({ spin: true, steps: [{ 3: how }] })), '收著的那顆裡每一格都在動,產品藏掉它照樣跟上')
    await shifts('away-back', [{ steps: [{ 3: 'hidden' }, {}] }, { steps: [{ 2: 'hidden', 3: 'hidden' }, { 3: 'hidden' }] }, { steps: [{ 2: 'hidden', 3: 'hidden' }, { 2: 'hidden' }] }], '同一刻藏了又放、藏兩顆只放回一顆:順序與內容都對')
    await shifts('away-open', ['hidden', 'class'].map((how) => ({ open: true, steps: [{ 3: how }] })), '「⋯」開著時藏,選單當場少那一項')

    const custom = await show(390, { scene: 'custom' })
    add('custom', names(custom).includes('匯出整份報表'), `看得見 ${names(custom).join('、') || '無'}`)

    // 焦點歸還:勾選框 → 列 → 清掉選取(「⋯」裡的封存;列上的「清除選取」)→ 列消失,回進來之前的勾選框。
    // 列後面要有別的停靠點(分頁的「下一頁」):「⋯」選單自己找不到觸發鈕時會交給原來位置的下一站(BL-1083),
    // 頁面上只剩勾選框時兩條路落在同一顆,拿掉本列的歸還也看不出來(2026-12-26)
    const ends = []
    for (const via of ['⋯', CLEAR]) {
      await show(390, { scene: 'list', n: 6, pager: true })
      await d.focus('[role=checkbox]')
      await d.press('Tab')
      await d.press(via === CLEAR ? 'Home' : 'End')
      const on = await active()
      if (via === '⋯' && on === '⋯') {
        await d.press('Enter')
        const at = hiddenNames.indexOf('封存')
        for (let i = 0; i < at; i++) await d.press('ArrowDown')
      }
      await d.press('Enter')
      ends.push({ via, on, ...(await page.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), at: document.activeElement?.textContent || document.activeElement?.tagName, gone: !document.querySelector('[data-bar]'), next: [...document.querySelectorAll('button')].some((b) => b.textContent === '下一頁') }))) })
    }
    add('focus-back', ends.every((x) => x.on === x.via && x.gone && x.next && x.role === 'checkbox'), ends.map((x) => `${x.via}${x.on === x.via ? '' : `(沒走到,停在 ${x.on})`}:列${x.gone ? '已消失' : '還在'},焦點在 ${x.role ?? x.at}`).join(';'))

    // 工具列裡有輸入框 / 滑桿:每顆一站、不接方向鍵;沒有的照舊整條一站
    const mount = async (props, keep = false) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.evaluate(([p, k]) => window.__show(p, k), [props, keep])
      await d.settle()
    }
    const barState = () => page.evaluate(() => {
      const host = document.querySelector('[data-host]')
      const bar = host.matches('[data-toolbar]') ? host : host.querySelector('[data-toolbar], [role=toolbar], [role=group]')
      const stops = [...bar.querySelectorAll('button, input, [role=slider], [role=radio]')].filter((e) => e.getClientRects().length && e.tabIndex >= 0 && !e.disabled)
      return { role: bar.getAttribute('role'), stops: stops.length }
    })
    const at = () => page.evaluate(() => { const a = document.activeElement; return a === document.body ? 'body' : a.id || a.getAttribute('aria-label') || a.textContent })
    const walk = async (key, n) => { const out = []; for (let i = 0; i < n; i++) { await d.press(key); out.push(await at()) } return out }
    const FIRST = { bulk: [CLEAR], toolbar: ['第一'], calendar: ['上個月', '下個月'] }
    for (const host of ['bulk', 'toolbar', 'calendar']) {
      await mount({ host, field: 'text' })
      const ready = await page.evaluate(() => ['[aria-label="搜尋"]', 'button'].every((q) => [...document.querySelectorAll(`[data-host] ${q}`)].some((e) => e.getClientRects().length && (q !== 'button' || e.textContent === '取消'))))
      if (!ready) { add(`input-${host}`, false, '看不到搜尋框或「取消」'); continue }
      const shape = await barState()
      await d.focus('#before')
      const want = [...FIRST[host], '搜尋', '套用', '取消']
      const forth = await walk('Tab', want.length)
      const back = await walk('Shift+Tab', want.length - 1)
      // 打完字往後走:套用按得到
      await d.focus('[aria-label="搜尋"]')
      await d.press('End')
      await d.press('Tab')
      await d.press('Enter')
      const hits = (await page.evaluate(() => window.__hits)).map((h) => h.name)
      // 輸入框收掉 → 整條一站;再出現 → 每顆一站,焦點都留在原來那一顆
      await d.focus('[data-host] button:has-text("取消")')
      await mount({ host }, true)
      const gone = { ...await barState(), focus: await at() }
      await mount({ host, field: 'text' }, true)
      const again = { ...await barState(), focus: await at() }
      add(`input-${host}`, shape.role === 'group' && same(forth, want) && same(back, want.slice(0, -1).reverse()) && same(hits, ['套用'])
        && same(gone, { role: 'toolbar', stops: 1, focus: '取消' }) && same(again, { role: 'group', stops: want.length, focus: '取消' }),
      `role=${shape.role};Tab ${forth.join(' → ')};Shift+Tab ${back.join(' → ')};打字後按到 ${hits.join('、') || '無'};收掉 ${JSON.stringify(gone)};再出現 ${JSON.stringify(again)}`)
    }
    await mount({ host: 'toolbar', field: 'slider' })
    await d.focus('#before')
    const slid = [(await barState()).role, ...await walk('Tab', 4)]
    add('slider', slid[0] === 'group' && slid.at(-1) === '取消' && slid.includes('套用'), slid.join(' → '))
    // 自己要用 ← → 的一組:用過之後照樣走得到前後的按鈕
    const own = {}
    for (const [host, field] of [...Object.keys(FIRST).map((h) => [h, 'tabs']), ...['radio', 'chipOne', 'chipMany', 'native'].map((f) => ['toolbar', f])]) {
      await mount({ host, field })
      const shape = await barState()
      const used = page.locator('[data-host]').getByText('已完成', { exact: true }).first()
      if (!await used.count()) { own[`${host}/${field}`] = { ok: false, text: '看不到「已完成」' }; continue }
      await used.click()
      const forth = await walk('Tab', 2)
      const back = await walk('Shift+Tab', 3)
      await mount({ host }, true)
      const gone = await barState()
      own[`${host}/${field}`] = { ok: shape.role === 'group' && same(forth, ['套用', '取消']) && back[0] === '套用' && back[2] === FIRST[host].at(-1) && same(gone, { role: 'toolbar', stops: 1 }), text: `role=${shape.role};Tab ${forth.join(' → ')};Shift+Tab ${back.join(' → ')};收掉 ${JSON.stringify(gone)}` }
    }
    add('own-arrows', Object.values(own).every((o) => o.ok), Object.entries(own).filter(([, o]) => !o.ok).map(([k, o]) => `${k}:${o.text}`).join(';') || `${Object.keys(own).length} 種都走得到`)
    // 單選分段選了之後整條換身分:焦點留在同一個節點
    const seg = {}
    const pick = async (name) => {
      const el = await page.locator('[data-host]').getByRole('radio', { name, exact: true }).elementHandle()
      await el.click()
      await d.settle()
      return { ...await barState(), kept: await el.evaluate((n) => document.activeElement === n) }
    }
    for (const [host, effect] of [['toolbar', 'fewer'], ['toolbar', 'custom'], ['calendar', 'custom']]) {
      await mount({ host, effect })
      const start = await barState()
      const on = await pick('自訂')
      const inGroup = await walk('ArrowRight', 2)
      const next = await walk('Tab', 1)
      const off = await pick('本週')
      const leave = await walk('Tab', 1)
      // 再來回一次:第一次還原時記錯的 tabindex 到這裡才看得到
      const again = await pick('自訂')
      // 分段一站,加上輸入框與「套用」;「套用」停用那種只剩分段
      const stops = effect === 'fewer' ? 1 : 3
      seg[`${host}/${effect}`] = { ok: same(start, { role: 'toolbar', stops: 1 }) && same(on, { role: 'group', stops, kept: true }) && same(again, on) && same(inGroup, ['本週', '自訂']) && next[0] === (effect === 'fewer' ? 'after' : '天數')
        && same(off, { role: 'toolbar', stops: 1, kept: true }) && !['本週', '自訂', '套用', 'body'].includes(leave[0]), text: `起初 ${JSON.stringify(start)};選自訂 ${JSON.stringify(on)};→ ${inGroup.join(' → ')};Tab ${next[0]};選回 ${JSON.stringify(off)};Tab ${leave[0]};再選自訂 ${JSON.stringify(again)}` }
    }
    add('segment', Object.values(seg).every((o) => o.ok), Object.entries(seg).map(([k, o]) => `${k}${o.ok ? '' : ' ✗'}:${o.text}`).join(' | '))
    // React 的 context 會穿過傳送門:浮層裡的分段不能以為自己還在工具列裡
    const opened = {}
    for (const overlay of ['popover', 'dialog']) {
      await mount({ overlay })
      await page.locator('[data-host]').getByText('顯示設定', { exact: true }).click()
      await d.settle()
      await page.getByRole('button', { name: '第一欄' }).focus()
      const path = [...await walk('Tab', 1), ...await walk('ArrowRight', 1), ...await walk('Tab', 1)]
      opened[overlay] = { ok: same(path, ['標準', '寬鬆', '儲存']), path }
      await d.press('Escape')
      await d.settle()
    }
    add('segment-overlay', Object.values(opened).every((o) => o.ok), Object.entries(opened).map(([k, o]) => `${k}:${o.path.join(' → ')}`).join(';'))
    // 「已選 N 項」變寬、要收起一顆:頁面不多丟 ResizeObserver loop 錯誤(收得對不對由 count-grows 量)
    await show(1280, { scene: 'list', n: 4, total: 9 })
    const grown = await page.evaluate(async () => {
      let errors = 0
      const count = (e) => { if (/ResizeObserver loop/.test(e.message)) errors++ }
      window.addEventListener('error', count)
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const bar = document.querySelector('[data-bar]')
      const seen = () => [...bar.querySelectorAll('button')].filter((b) => b.getClientRects().length).length
      let collapsed = 0
      const loops = []
      for (let w = 300; w <= 620; w += 16) {
        bar.parentElement.style.width = w + 'px'
        window.__show({ scene: 'list', n: 4, total: 9 }, true)
        await frame(); await frame()
        const before = seen()
        errors = 0
        window.__show({ scene: 'list', n: 4, total: 5370 }, true)
        await frame(); await frame()
        if (seen() !== before) collapsed++
        if (errors) loops.push(w)
      }
      window.removeEventListener('error', count)
      return { collapsed, loops }
    })
    if (!grown.collapsed && !mutate) throw new InstrumentError('寬 300–620 沒有一格因為計數變寬而收按鈕,錯誤數讀不出東西')
    add('no-loop-error', !grown.loops.length, `${grown.collapsed} 格收了按鈕;丟錯的寬 ${grown.loops.join('、') || '無'}`)
    // 拖寬:收的顆數沒變就不攤開(每一顆的 hidden 與行內樣式都不寫:攤開量的時候有的拿掉 hidden,有的只寫 display);每個寬收的顆數跟直接在那個寬打開比
    await page.evaluate(`window.__drag = ${DRAG}`)
    await show(1280, { scene: 'list', n: 6 })
    const dragged = await page.evaluate(async (names) => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)))
      const bar = document.querySelector('[data-bar]')
      const parent = document.getElementById('root')
      const folded = () => [...parent.querySelectorAll('button')].filter((b) => names.some((n) => b.textContent.startsWith(n)) && b.hidden).length
      const widthAt = (i) => 1240 - 12 * (i <= 70 ? i : 140 - i)
      let written = 0 // 在回呼裡數:等畫面時紀錄就送出去了,事後 takeRecords 一律是空的
      const writes = new MutationObserver((records) => { written += records.length })
      writes.observe(bar, { subtree: true, attributes: true, attributeFilter: ['hidden', 'style'] })
      const steps = []
      const hand = window.__drag()
      for (let i = 0; i <= 140; i++) {
        const before = folded()
        parent.style.width = widthAt(i) + 'px'
        written = 0
        await frame()
        hand.step()
        await null // 這一步的計時改了什麼,也等紀錄送到再數
        steps.push({ width: widthAt(i), folded: folded(), moved: folded() !== before, writes: written })
      }
      writes.disconnect()
      hand.stop()
      const fresh = {}
      for (let i = 0; i <= 70; i++) {
        parent.style.width = widthAt(i) + 'px'
        window.__show({ scene: 'list', n: 6 })
        await frame(); await frame()
        fresh[widthAt(i)] = folded()
      }
      parent.style.width = ''
      return steps.map((x) => ({ ...x, want: fresh[x.width] }))
    }, NAMES)
    const wrongStep = dragged.filter((x) => x.folded !== x.want)
    const reopened = dragged.filter((x, i) => i && !x.moved && x.writes)
    if (!mutate && dragged.filter((x) => x.moved).length < 4) throw new InstrumentError('拖寬途中收放不到 4 次,量不到「沒變的那幾步」')
    add('drag-steady', !wrongStep.length && !reopened.length, `${dragged.filter((x) => x.moved).length} 步換了顆數;收錯的寬 ${wrongStep.map((x) => `${x.width}(${x.folded} 顆,直接打開 ${x.want})`).join('、') || '無'};顆數沒變卻攤開 ${reopened.length} 步`)
    // 拖到一半,外面把收著的那兩顆藏起來:看得見的跟直接打開一樣
    const outer = {}
    // 容器查詢的門檻(690)離要多收一顆的寬要遠:剛好在那一步的話,那一步本來就會重量,看不出差別
    for (const how of ['換 class', '容器查詢', '樣式表']) {
      await show(1280, { scene: 'list', n: 6 })
      outer[how] = await page.evaluate(async ([how, names]) => {
        const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)))
        const root = document.getElementById('root')
        const last = '[data-n="4"], [data-n="5"]'
        // 「⋯」也算:外面藏掉的正好是收著的那兩顆時,名字前後都一樣,差的只有它還在不在
        const seenButtons = () => [...root.querySelectorAll('button')].filter((b) => b.getClientRects().length)
        const shown = () => [...names.filter((n) => seenButtons().some((b) => b.textContent.startsWith(n))), ...(seenButtons().some((b) => b.hasAttribute('data-toolbar-trigger')) ? ['⋯'] : [])].join('、')
        const sheet = document.head.appendChild(document.createElement('style'))
        sheet.textContent = how === '換 class' ? `.late :is(${last}) { display: none }` : how === '容器查詢' ? `#root { container-type: inline-size } @container (max-width: 690px) { ${last} { display: none } }` : ''
        const hand = window.__drag()
        const to = async (w) => { root.style.width = w + 'px'; await frame(); hand.step() }
        for (let w = 1240; w >= 700; w -= 20) await to(w)
        const before = shown()
        if (how === '換 class') root.classList.add('late')
        if (how === '樣式表') sheet.textContent = `${last} { display: none }`
        const seen = []
        if (how === '樣式表') { await to(698); hand.stop(); await frame(); seen.push([698, shown()]) } // 樣式表改了沒有事件,停手那一次才對回來
        else for (let i = 1; i <= 40; i++) { const w = 700 - 12 * (i <= 20 ? i : 40 - i); await to(w); seen.push([w, shown()]) }
        if (how !== '樣式表') hand.stop()
        const wrong = []
        for (const [w, was] of seen) {
          root.style.width = w + 'px'
          window.__show({ scene: 'list', n: 6 })
          await frame(); await frame()
          if (shown() !== was) wrong.push(`${w}(${was};直接打開 ${shown()})`)
        }
        sheet.remove(); root.classList.remove('late'); root.style.width = ''
        return { folded: names.length - before.split('、').filter((n) => n !== '⋯').length, wrong }
      }, [how, NAMES])
    }
    if (!mutate && Object.values(outer).some((o) => o.folded !== 2)) throw new InstrumentError(`寬 700 收的不是最後兩顆(${Object.values(outer).map((o) => o.folded).join('、')}),外面藏的就不是收著的那兩顆`)
    add('drag-outer', Object.values(outer).every((o) => !o.wrong.length), Object.entries(outer).map(([how, o]) => `${how}:${o.wrong.length ? o.wrong.slice(0, 3).join(' ') : '都一樣'}`).join(';'))
    // 點開來選的:整條照舊一站;→ 逐顆走過裡面的移除 / 清除鈕,到得了後面的按鈕,← 原路回來
    const pickers = {}
    for (const field of ['one', 'many', 'select', 'date', 'time']) {
      await mount({ host: 'toolbar', field })
      const shape = await barState()
      await d.focus('[data-host] button:has-text("第一")')
      const total = await page.evaluate(() => [...document.querySelectorAll('[data-host] button, [data-host] [tabindex]')].filter((e) => e.getClientRects().length && !e.disabled && !e.closest('[inert], [aria-hidden="true"]')).length)
      const forth = await walk('ArrowRight', total - 1)
      const back = await walk('ArrowLeft', total - 1)
      pickers[field] = { ok: shape.role === 'toolbar' && shape.stops === 1 && total >= 5 && new Set(forth).size === forth.length && same(forth.slice(-2), ['套用', '取消']) && same(back, ['第一', ...forth.slice(0, -1)].reverse()), forth, back }
    }
    add('pickers', Object.values(pickers).every((p) => p.ok), Object.entries(pickers).map(([k, p]) => `${k}:→ ${p.forth.join(' → ')}${p.ok ? '' : ` ✗(← ${p.back.join(' → ')})`}`).join(';'))
    // ── FileItem 列尾同一套 ──
    const MORE = '更多操作'
    const file = async (props, keep) => { await page.setViewportSize({ width: 1280, height: 720 }); await page.evaluate(([p, k]) => window.__show({ file: p }, k), [props, keep]); await d.settle(); return page.evaluate(READ_FILE) }
    const looksLike = (x) => JSON.stringify([x.buttons.map((b) => [b.name, Math.round(b.left * 10)]), x.lines, Math.round(x.height)])
    const bad = (x) => [x.lines !== 1 && `大小 ${x.lines} 行`, x.outside > TOL && `凸出 ${Math.round(x.outside)}px`, x.overlap && '疊到字'].filter(Boolean).join('、')
    const say = (x) => `${x.buttons.map((b) => b.name).join('、')}${bad(x) ? `(${bad(x)})` : ''}`
    // 卡片寬由量到的字寬算(每台機器的字型寬不同,寫死像素會剛好卡在邊上):rich = 縮圖、內距、間距 94 + 一顆鈕 24;每多一顆 32
    const LONG = '1023.9 KB', SHORT = '12 B', MIDDLE = '512 KB', SENTENCE = '檔案太大，請先壓縮到 10 MB 以下，再重新上傳一次'
    const needs = {}
    for (const size of [LONG, SHORT, MIDDLE]) needs[size] = (await file({ w: 600, size })).need
    // 長句最多算 4rem(64),照舊折行。這一句與「12 B」離 4rem 都很遠:「1023.9 KB」在有些字型下剛好約 64,只用它的話,固定留 4rem 看不出錯(CI 2026-12-27)
    needs[SENTENCE] = 64
    /** 剛好放得下 n 顆(收起來時「⋯」也算一顆),再多留 spare */
    const cardFor = (size, n, spare = 2) => 94 + 24 + 32 * (n - 1) + needs[size] + spare
    const fits = [await file({ w: cardFor(LONG, 4), size: LONG }), await file({ w: cardFor(SHORT, 4), size: SHORT })]
    add('file-fits', fits.every((x) => !bad(x) && same(x.buttons.map((b) => b.name), FILE_ACTIONS)), `${LONG}:${say(fits[0])};${SHORT}:${say(fits[1])}`)
    const folds = []
    for (const size of [LONG, SHORT, SENTENCE]) for (const n of [0, 1, 2, 3]) folds.push({ size, n, x: await file({ w: n ? cardFor(size, n) : cardFor(size, 1, -24), size }) })
    const folded = ({ x }) => x.buttons.length - 1 // 看得見的動作顆數(不含「⋯」)
    // 長句本來就折行,不看行數;多收了沒有 = 顆數剛好 n(大小那兩種另看文字欄剩的寬放不下下一顆)
    const foldOk = ({ size, n, x }) => (n ? x.buttons.length === n && (size === SENTENCE ? x.outside <= TOL && !x.overlap : !bad(x)) : x.buttons.length === 1 && (size === SENTENCE || x.lines === 1))
      && x.buttons.at(-1).name === MORE && same(x.buttons.slice(0, -1).map((b) => b.name), FILE_ACTIONS.slice(0, folded({ x }))) && (size === SENTENCE || x.room < x.pitch - TOL)
    add('file-folds', folds.every(foldOk),
      folds.map((f) => `${f.size === SENTENCE ? '長句' : f.size} ${f.n ? `放得下 ${f.n} 顆` : '連「⋯」都放不下'}:${f.size === SENTENCE ? f.x.buttons.map((b) => b.name).join('、') : say(f.x)}(文字欄多 ${Math.round(f.x.room)}px)${foldOk(f) ? '' : ' ✗'}`).join(';'))
    // 沒有大小那一行:扣掉前綴、內距與四顆鈕(rich 94 + 120、compact 60 + 120)之後,只剩 14 給檔名 → 收;剩 34 → 一顆都不收
    const nameless = []
    for (const [mode, used] of [['rich', 214], ['compact', 180]]) for (const room of [14, 34]) nameless.push({ mode, room, x: await file({ w: used + room, mode, name: '第三季行動版結帳流程.pdf' }) })
    add('file-name', nameless.every(({ room, x }) => x.name >= 28 - TOL && x.outside <= TOL && x.buttons.some((b) => b.name === MORE) === (room === 14)), nameless.map(({ mode, room, x }) => `${mode} 剩 ${room}:檔名 ${Math.round(x.name)}px、${x.buttons.map((b) => b.name).join('、')}`).join(';'))
    const fileMenu = async (pick) => {
      if (!await page.locator(`[data-bar] button[aria-label="${MORE}"]`).first().isVisible()) return null
      await d.click(`[data-bar] button[aria-label="${MORE}"]`)
      const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((i) => ({ name: i.textContent, disabled: i.getAttribute('aria-disabled') === 'true' })))
      if (pick && items.some((i) => i.name === pick)) await d.click(`[role=menuitem]:has-text("${pick}")`)
      else await d.press('Escape')
      return items
    }
    const small = await file({ w: cardFor(LONG, 2), size: LONG })
    const inMenu = FILE_ACTIONS.filter((name) => !small.buttons.some((b) => b.name === name))
    const listed = await fileMenu('複製連結')
    const fileHits = await page.evaluate(() => window.__hits)
    add('file-menu', inMenu.length && same(listed, inMenu.map((name) => ({ name, disabled: name === '刪除' }))) && same(fileHits, [{ name: '複製連結', on: '複製連結' }]), `選單 ${listed?.map((i) => i.name + (i.disabled ? '(停用)' : '')).join('、') ?? noTrigger};onClick ${JSON.stringify(fileHits)}`)
    // 同一次掛載裡走過去走回來,跟一開始就長這樣的比
    const ways = []
    for (const [title, steps] of [
      ['寬 → 窄 → 寬', [{ w: cardFor(LONG, 4), size: LONG }, { w: cardFor(LONG, 1), size: LONG }, { w: cardFor(LONG, 4), size: LONG }]],
      ['大小變短', [{ w: cardFor(SHORT, 4), size: LONG }, { w: cardFor(SHORT, 4), size: SHORT }]],
      ['上傳完成', [{ w: cardFor(MIDDLE, 4), size: MIDDLE, status: 'uploading' }, { w: cardFor(MIDDLE, 4), size: MIDDLE }]],
      ['大小變長', [{ w: cardFor(SHORT, 4), size: SHORT }, { w: cardFor(SHORT, 4), size: LONG }]],
      ['開始上傳', [{ w: cardFor(MIDDLE, 4), size: MIDDLE }, { w: cardFor(MIDDLE, 4), size: MIDDLE, status: 'uploading' }]],
    ]) {
      const seen = []
      for (const [i, step] of steps.entries()) seen.push(await file(step, i > 0))
      const fresh = await file(steps.at(-1))
      ways.push({ title, ok: seen.some((x) => x.buttons.some((b) => b.name === MORE)) && looksLike(seen.at(-1)) === looksLike(fresh), now: say(seen.at(-1)) })
    }
    add('file-back', ways.every((x) => x.ok), ways.map((x) => `${x.title}:${x.now}${x.ok ? '' : ' ✗'}`).join(';'))
    const looped = await page.evaluate(async (names) => {
      let errors = 0
      const count = (e) => { if (/ResizeObserver loop/.test(e.message)) errors++ }
      window.addEventListener('error', count)
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const seen = () => [...document.querySelectorAll('[data-bar] [data-file-item-actions] button')].filter((b) => b.getClientRects().length).length
      const ways = { '% 9→10': [{ size: '37.5 KB', status: 'uploading', progress: 9 }, { progress: 10 }], '% 99→100': [{ size: '37.5 KB', status: 'uploading', progress: 99 }, { progress: 100 }], 開始上傳: [{ size: '37.5 KB' }, { status: 'uploading' }], 大小變長: [{ size: '9 B' }, { size: '98.5 KB' }] }
      const out = { collapsed: 0, loops: [] }
      for (const [title, [from, change]] of Object.entries(ways)) for (const n of [2, 3]) for (let w = 180; w <= 300; w += 4) {
        const base = { w, names: names.slice(0, n), ...from }
        window.__show({ file: base }); await frame()
        const before = seen()
        errors = 0
        window.__show({ file: { ...base, ...change } }, true); await frame(); await frame()
        if (seen() !== before) out.collapsed++
        if (errors) out.loops.push(`${title} ${n} 顆 ${w}`)
      }
      window.removeEventListener('error', count)
      return out
    }, FILE_ACTIONS)
    if (!looped.collapsed && !mutate) throw new InstrumentError('寬 180–300 沒有一格因為字變長而收按鈕,錯誤數讀不出東西')
    add('file-loop', !looped.loops.length, `${looped.collapsed} 格收了按鈕;丟錯 ${looped.loops.length} 格${looped.loops.length ? `:${looped.loops.slice(0, 4).join('、')}…` : ''}`)
    // 依內容決定寬度的容器(`w-fit max-w-full`):地方夠時自己的寬 = 檔名全寬加按鈕全寬;窄的時候跟一般區塊同寬的一模一樣;拖窄再一點一點放寬跟一開始就寬的一樣
    const fileHugs = []
    // 真的拖:只動外層的寬、一點一點放寬(重畫元件會順便重量,看不出放不回來);短檔名沒有多的寬可以讓它重量,最容易留在「⋯」裡(2026-12-27 複查找到)
    const drag = async () => { await page.evaluate(async () => { const bar = document.querySelector('[data-bar]'); for (const [from, to, by] of [[900, 120, -60], [120, 900, 20]]) for (let w = from; by < 0 ? w >= to : w <= to; w += by) { bar.style.width = w + 'px'; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))) } }); await d.settle(); return page.evaluate(READ_FILE) }
    for (const [title, base] of [['有大小', { size: LONG }], ['短檔名', { size: LONG, name: '合約.pdf' }], ['短檔名沒說明', { name: '約.pdf' }], ['長句', { size: SENTENCE }], ['沒說明', {}], ['緊湊', { mode: 'compact' }], ['緊湊失敗', { mode: 'compact', status: 'error', size: SENTENCE }], ['上傳清單', { list: true, size: LONG }]]) {
      for (const names of base.list ? [undefined] : [FILE_ACTIONS.slice(0, 2), FILE_ACTIONS]) {
        const card = { ...base, names, hug: true }
        const tight = await file({ ...card, w: 160 }), block = await file({ ...card, w: 160, hug: false }), wide = await file({ ...card, w: 900 }), back = await drag()
        const why = [wide.width > 700 && '沒有依內容寬(儀器)', wide.cut && '檔名被截', wide.buttons.some((b) => b.name === MORE) && '按鈕被收', looksLike(tight) !== looksLike(block) && '窄的時候跟一般區塊不同', looksLike(back) !== looksLike(wide) && '拖窄再放寬跟一開始就寬不同'].filter(Boolean)
        fileHugs.push({ title: `${title} ${names?.length ?? 4} 顆`, why, card: Math.round(wide.width) })
      }
    }
    // 寬自動的表格照每一格要多寬分欄寬:收著與攤開要的寬不一樣,欄寬就跟著變,一直收放停不下來(2026-12-27 複查找到)。「有一顆看外層」的寬不能記,改寬時每次都攤開重量,抖的只有幾個寬 → 每 2px 量
    const restless = await page.evaluate(async (names) => {
      const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
      const out = { seen: 0, folded: 0, bad: [] }
      for (const [title, card, [from, to, by] = [400, 120, 10]] of [['兩顆', { names: names.slice(0, 2), size: '1023.9 KB' }], ['四顆', { names, size: '1023.9 KB' }], ['沒說明', { names }], ['緊湊', { names, mode: 'compact' }], ['有一顆看外層', { names: names.slice(0, 2), size: '1023.9 KB', tail: '外層藏掉裡面的字' }, [320, 220, 2]]]) for (const name of ['Q3.pdf', '供應商續約.pdf']) {
        window.__show({ file: { ...card, name, hug: 'table', w: 420 } }); await frames(3)
        const bar = document.querySelector('[data-bar]')
        for (let w = from; w >= to; w -= by) {
          bar.style.width = w + 'px'; await frames(3)
          let changes = 0
          const watch = new MutationObserver((records) => { changes += records.length })
          watch.observe(bar, { subtree: true, attributes: true, attributeFilter: ['hidden'] })
          await frames(4); watch.disconnect()
          out.seen++
          if ([...bar.querySelectorAll('[data-file-item-actions] button')].some((b) => b.hidden && !b.hasAttribute('data-row-actions-more'))) out.folded++
          if (changes) out.bad.push(`${title} ${name} ${w}`)
        }
      }
      return out
    }, FILE_ACTIONS)
    if (!restless.folded && !mutate) throw new InstrumentError('表格寬 120–400 沒有一格收了按鈕,量不出停不停得下來')
    add('file-still', !restless.bad.length, `原生表格 ${restless.seen} 種寬(${restless.folded} 種有收):停下來還在收放的 ${restless.bad.slice(0, 4).join('、') || '無'}`)
    add('file-hug', fileHugs.every((x) => !x.why.length), fileHugs.map((x) => `${x.title}:卡寬 ${x.card}${x.why.length ? ` ✗ ${x.why.join('、')}` : ''}`).join(';'))
    // 一頁好幾張一起拖:寬每步差 8、離要多收一顆的寬都差 2(正好踩在上面會攤開重量,字寬換一台機器就不同)。
    // 這一格與 file-focus 用「12 B」:「1023.9 KB」在有些字型下剛好 64 = 4rem,固定留 4rem 的弄壞在那台看不出來、在別台又紅
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
    const pull = (w) => page.evaluate((px) => { document.querySelector('[data-bar]').style.width = px + 'px'; return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))) }, w)
    const each = () => page.evaluate(() => [...document.querySelectorAll('[data-bar] [data-file-item-actions]')].map((row) => [...row.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.getAttribute('aria-label')).join('、')))
    const pulled = {}
    await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
    for (const cards of [2, 12]) {
      await file({ cards, w: cardFor(SHORT, 5), size: SHORT })
      const steps = [...Array(20).keys()], run = (pulled[cards] = { most: 0, wrong: [] })
      for (const step of [...steps, ...steps.reverse()]) {
        const was = await layouts()
        await pull(cardFor(SHORT, 5) - 8 * step)
        run.most = Math.max(run.most, await layouts() - was)
        const n = Math.floor((160 - 8 * step + 2 - 32) / 32) + 1 // 放得下幾顆(cardFor(SHORT, 5) 比放得下四顆多 32)
        const want = (n >= 4 ? FILE_ACTIONS : [...FILE_ACTIONS.slice(0, Math.max(0, n - 1)), MORE]).join('、')
        const got = await each()
        if (got.length !== cards || got.some((x) => x !== want)) run.wrong.push(`${step}:${got.find((x) => x !== want)}(該是 ${want})`)
      }
    }
    // 說明會折行的:收放改到行數,列的高跟著變
    await file({ cards: 2, w: 420, size: SENTENCE, status: 'error' })
    for (let w = 420; w >= 180; w -= 4) await pull(w)
    for (let w = 180; w <= 420; w += 4) await pull(w)
    const loops = await page.evaluate(() => window.__loops)
    add('file-drag', !loops && !pulled[2].wrong.length && !pulled[12].wrong.length && pulled[12].most - pulled[2].most < 3, `最多的一步重排 2 張 ${pulled[2].most} 次、12 張 ${pulled[12].most} 次;丟錯 ${loops} 次;收得不對 ${[...pulled[2].wrong, ...pulled[12].wrong].slice(0, 3).join(';') || '無'}`)
    // 看不到的那一顆變窄了:記著的寬不能照用(變寬的一放出來就看得到)。三種各自先收著、換、再拖寬,跟同樣條件直接打開的比
    const remembered = []
    const leaveEditing = () => page.evaluate(() => document.querySelector('[data-bar]').removeAttribute('data-editing'))
    for (const [tail, change] of [['跨斷點', () => page.setViewportSize({ width: 1000, height: 720 })], ['外層換屬性', leaveEditing], ['外層藏掉裡面的字', leaveEditing]]) {
      const card = { tail, size: LONG, names: FILE_ACTIONS.slice(0, 2) }, widths = [3, 4, 5, 6, 7, 8].map((n) => cardFor(LONG, n, 10))
      // 跨斷點的那一刻卡片也跟著變寬(拖視窗)
      const from = cardFor(LONG, 1, 10)
      await file({ ...card, w: tail === '跨斷點' ? `calc(${from}px + (1280px - 100vw) * ${(widths[0] - from) / 280})` : from, editing: '' })
      await change(); await d.settle()
      const live = []
      for (const w of widths) { await pull(w); live.push((await each())[0]) }
      const fresh = []
      for (const w of widths) { await page.setViewportSize({ width: tail === '跨斷點' ? 1000 : 1280, height: 720 }); await page.evaluate((p) => window.__show({ file: p }), { ...card, w }); await d.settle(); fresh.push((await each())[0]) }
      if (new Set(fresh).size < 2 && !mutate) throw new InstrumentError(`${tail}:這幾種寬都一樣,看不出記錯`)
      remembered.push({ tail, ok: same(live, fresh), live, fresh })
    }
    add('file-remember', remembered.every((x) => x.ok), remembered.map((x) => `${x.tail}:拖到第 ${1 + x.live.findIndex((b) => !b.includes(MORE))} 種寬全部放得下${x.ok ? '' : ` ✗(直接打開是第 ${1 + x.fresh.findIndex((b) => !b.includes(MORE))} 種)`}`).join(';'))
    const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.tagName)
    await file({ w: cardFor(SHORT, 4), size: SHORT })
    await d.focus('[data-bar] button[aria-label="複製連結"]')
    await pull(cardFor(SHORT, 2)); await d.settle()
    const handed = await focused()
    await d.press('Enter')
    const menuShown = await page.locator('[role=menu]').count()
    await pull(cardFor(SHORT, 4)); await d.settle()
    const after = [await page.locator('[role=menu]').count(), await focused()]
    add('file-focus', handed === MORE && menuShown === 1 && after[0] === 0 && after[1] === '下載', `拖窄 → 焦點在 ${handed};開著選單拖寬 → 選單 ${after[0] ? '還開著' : '關了'}、焦點在 ${after[1]}`)
    const kept = [await file({ w: cardFor(LONG, 2), size: LONG, wrap: true }), await file({ w: cardFor(LONG, 1, -24), size: LONG, names: ['下載'] }), await file({ w: cardFor(LONG, 1, -24), size: LONG, names: ['下載', '刪除'], off: '刪除' })]
    add('file-as-is', same(kept.map((x) => x.buttons.map((b) => b.name)), [FILE_ACTIONS, ['下載'], ['下載']]) && kept.slice(1).every((x) => x.outside <= TOL), kept.map((x) => `${x.buttons.map((b) => b.name).join('、')}(凸出 ${Math.round(x.outside)}px)`).join(';'))
    const tabs = [await file({ w: cardFor(SHORT, 4), size: SHORT }), await file({ w: cardFor(SHORT, 2), size: SHORT }), await file({ w: 206, size: '檔案太大', mode: 'compact', status: 'error' })]
    add('file-tab', tabs[0].buttons.length === 4 && tabs[1].buttons.length === 2 && tabs.every((x, i) => !x.role && x.buttons.every((b) => b.tab === 0) && x.buttons.some((b) => b.name === MORE) === i > 0), tabs.map((x) => `${x.buttons.map((b) => `${b.name}${b.tab}`).join('、')} role=${x.role}`).join(';'))
    const fileAt = () => page.evaluate(() => { const a = document.activeElement; return a === document.body ? 'body' : a.getAttribute('data-file-upload-row') ?? a.getAttribute('aria-label') ?? a.textContent })
    const fileLists = []
    for (const [list, rest] of [[true, ['a', 'c']], ['renew', ['a2', 'c2']]]) {
      await file({ w: cardFor(LONG, 2), size: LONG, list })
      await d.focus('[data-file-upload-row="a"]')
      const walked = []
      for (const key of ['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) { await d.press(key); walked.push(await fileAt()) }
      const reached = walked.at(-1) === MORE
      if (reached) { await d.press('Enter'); await d.press('End'); await d.press('Enter'); await d.settle() }
      const [left, next] = await page.evaluate(() => [[...document.querySelectorAll('[data-file-upload-row]')].map((e) => e.getAttribute('data-file-upload-row')), document.activeElement.closest('[data-file-upload-row]')?.getAttribute('data-file-upload-row')])
      const on = await fileAt()
      fileLists.push({ ok: reached && walked[0] === 'b' && same(left, rest) && next === rest[1] && on === MORE, said: `${list === 'renew' ? '整份換編號:' : ''}${walked.join(' → ')};選單最後一項 → 剩 ${left.join('、')}、焦點在 ${next ?? 'body'} 那一列的 ${on}` })
    }
    add('file-list', fileLists.every((x) => x.ok), fileLists.map((x) => x.said).join(';'))
    const keys = await page.evaluate(() => window.__keys)
    add('keys', keys && new Set(keys).size === keys.length, keys ? keys.join(' ') : '沒有 lib/flatten-children.ts')
    return { label, checks }
  }).finally(() => { watch.dispose(); dispose() })
}

// ── 對照組:單一根因突變;redWhen = 這個突變下該紅的格(由規則推出)──
const BAB = 'components/BulkActionBar/bulk-action-bar.tsx'
const TOOLBAR = 'patterns/action-bar/toolbar.tsx'
const HOOK = 'hooks/use-overflow-items.ts'
const PLAIN = 'patterns/action-bar/_plain-actions.tsx'
const FILE_ITEM = 'components/FileItem/file-item.tsx'
const GROWS = ['count-grows', 'action-added']
/** 產品自己藏起來的幾格(都要先收得起來、放得下,才判得出來) */
const HIDDEN = ['own-hidden', 'item-hidden', 'late-hidden', 'screen-hidden', 'fold-away']
const AWAYS = ['away-busy', 'away-back', 'away-open']
/** 三個宿主裡有輸入框 */
const INPUTS = ['input-bulk', 'input-toolbar', 'input-calendar']
/** 會收的格:390 兩格與 768 的 6 顆(before 量測:這三格放不下) */
const TIGHT = ['390-4', '390-6', '768-6']
const tight = (id) => TIGHT.some((c) => id === `fit-${c}` || id === `steps-${c}`)
const MUTANTS = [
  { id: 'no-collapse', what: '按鈕不接收合(= BL-633 修前)', file: BAB,
    apply: (s) => replaceOnce(s, /collapsesToEnd && isPlainButton\(child\)/, 'false'),
    redWhen: (id) => tight(id) || ['menu', 'press', 'size', 'one-stop', 'order-later', 'priority', 'focus-kept', 'focus-unfolded', 'text-shrinks', 'away', 'hug-back', 'focus-back', 'drag-steady', ...GROWS, ...HIDDEN].includes(id) },
  { id: 'too-wide', what: '整列比畫面寬(每一種寬都超出)', file: BAB,
    apply: (s) => replaceOnce(s, /\n {8}size="md"\n {8}\{\.\.\.\(ariaLabelledby/, '\n        size="md"\n        style={{ width: 1600 }}\n        {...(ariaLabelledby'), redWhen: (id) => id.startsWith('fit-') || ['menu', 'press', 'size', 'one-stop', 'order-later', 'priority', 'focus-kept', 'focus-unfolded', 'text-shrinks', 'away', 'hug-back', 'focus-back', 'drag-steady', ...GROWS, ...HIDDEN].includes(id) },
  { id: 'always-trigger', what: '放得下也留著「⋯」', file: TOOLBAR,
    apply: (s) => replaceOnce(s, /const pinned = flattenChildren\(fixed\)\.length > 0/, 'const pinned = true'),
    redWhen: (id) => (id.startsWith('steps-') && !tight(id)) || id === 'group' || ['item-hidden', 'fold-away', 'away-busy', 'input-bulk', 'input-toolbar', 'pickers', 'segment', 'focus-unfolded', 'text-shrinks', 'icon-relabel'].includes(id) || GROWS.includes(id) },
  { id: 'trigger-sm', what: '「⋯」用 Toolbar 預設的 sm', file: BAB, apply: (s) => replaceOnce(s, /\n {8}size="md"\n {8}\{\.\.\.\(ariaLabelledby/, '\n        {...(ariaLabelledby'), redWhen: (id) => id === 'size' },
  { id: 'menu-dead', what: '選單項按了沒接到按鈕', file: PLAIN, apply: (s) => replaceOnce(s, /onSelect=\{press\}/, ''), redWhen: (id) => ['press', 'focus-back', 'file-menu', 'file-list'].includes(id) },
  { id: 'menu-enabled', what: '選單項不帶停用', file: PLAIN, apply: (s) => replaceOnce(s, /disabled=\{Boolean\(disabled \|\| loading\)\}/, ''), redWhen: (id) => ['menu', 'file-menu'].includes(id) },
  { id: 'mount-order', what: '收合先後靠掛載先後(priority 一律 0)', file: BAB, apply: (s) => replaceOnce(s, /priority=\{-order \/ 1000\}/, 'priority={0}'), redWhen: (id) => id === 'order-later' },
  { id: 'plain-first', what: '沒宣告的排在產品宣告的後面收', file: BAB, apply: (s) => replaceOnce(s, /priority=\{-order \/ 1000\}/, 'priority={100 - order}'), redWhen: (id) => ['priority', 'item-hidden'].includes(id) },
  { id: 'drop-custom', what: '認不得的內容不畫', file: BAB, apply: (s) => replaceOnce(s, /order=\{i\} \/> : child/, 'order={i} /> : null'), redWhen: (id) => ['custom', 'priority', 'action-added', 'item-hidden', 'late-hidden', 'input-bulk', 'own-arrows'].includes(id) },
  { id: 'own-hidden-listed', what: '產品寫了 hidden 的按鈕也算一顆(看得見的只剩一顆圖示鈕還是換成「⋯」)', file: PLAIN, apply: (s) => replaceOnce(s, /!\(asChild \|\| hidden\) &&/, '!asChild &&'), redWhen: (id) => id === 'file-as-is' },
  { id: 'same-mark', what: '收起來的跟產品藏的寫成同一個值,分不出是誰藏的(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /const FOLDED = 'folded'/, "const FOLDED = ''"), redWhen: (id) => ['item-hidden', 'late-hidden', 'fold-away', ...AWAYS].includes(id) },
  { id: 'owner-untold', what: '工具列沒說「別的 hidden 都是產品的」,產品藏的當成呼叫端照抄的', file: TOOLBAR, apply: (s) => replaceOnce(s, /\{ hiddenByProductOnly: true \}/, ''), redWhen: (id) => ['drag-steady', 'late-hidden', 'fold-away', ...AWAYS].includes(id) },
  { id: 'crossed-unseen', what: '跨過斷點、列寬沒變時不重量(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, / \|\| crossed\(\)/, ''), redWhen: (id) => id === 'fold-away' },
  { id: 'folded-look-unseen', what: '產品換了收起來那幾顆的 class、樣式、hidden,不重量(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /, 'class', 'style', 'hidden'\]/, ']'), redWhen: (id) => ['late-hidden', 'fold-away', ...AWAYS].includes(id) },
  { id: 'hide-no-remeasure', what: '產品把看得見的那一顆藏掉之後不重量', file: HOOK, apply: (s) => replaceOnce(s, /return Boolean\(was\) && hiddenByProduct/, 'return false && hiddenByProduct'), redWhen: (id) => id === 'item-hidden' },
  { id: 'absent-listed', what: '不佔位的也收進選單', file: HOOK, apply: (s) => replaceOnce(s, /if \(r\.el\.getClientRects\(\)\.length === 0 \|\| \(axis\.box\(r\.el\) < 0\.5 && axis\.scroll\(r\.el\) < 0\.5\)\)/, 'if (false)'), redWhen: (id) => id === 'screen-hidden' },
  { id: 'drag-remeasure', what: '拖寬的每一步都攤開重量', file: HOOK, apply: (s) => replaceOnce(s, /if \(!u\.still\?\.\(now\) \|\| /, 'if (!u.still || now || '), redWhen: (id) => id === 'drag-steady' },
  { id: 'drag-frozen', what: '拖寬時一律當成收的一樣多,停手也不重量', file: HOOK, apply: (s) => replaceOnce(replaceOnce(s, /settled = window\.setTimeout\(measure, SETTLED_MS\)/, ''), /w > widest \+ FIT_EPSILON_PX && stepsAt\(w - 0\.05\) === k && stepsAt\(w \+ 0\.05\) === k/, 'w > 0'), redWhen: (id) => ['drag-steady', 'drag-outer', 'hug-back'].includes(id) },
  { id: 'outer-unseen', what: '外層換了 class 照用記著的寬', file: HOOK, apply: (s) => replaceOnce(s, /if \(changed && used\.current\) used\.current\.still = null/, ''), redWhen: (id) => id === 'drag-outer' },
  { id: 'query-unseen', what: '放在容器查詢裡照用記著的寬', file: HOOK, apply: (s) => replaceOnce(s, / && !inQueryContainer\(container\)/, ''), redWhen: (id) => id === 'drag-outer' },
  { id: 'never-settles', what: '停手之後不再重量', file: HOOK, apply: (s) => replaceOnce(s, /settled = window\.setTimeout\(measure, SETTLED_MS\)/, ''), redWhen: (id) => id === 'drag-outer' },
  { id: 'settles-too-soon', what: '停手的時間短過一步,手還在動就攤開重量', file: HOOK, apply: (s) => replaceOnce(s, /(?<=const SETTLED_MS = )150/, '10'), redWhen: (id) => id === 'drag-steady' },
  { id: 'no-watch', what: '沒註冊的子項變寬不重量', file: HOOK, apply: (s) => replaceOnce(s, /watch\(asIs, registered\)/, ''), redWhen: (id) => id === 'count-grows' },
  { id: 'away-keeps-width', what: '藏著、擠到寬 0 時留著舊的寬,回到同一個寬就不重量', file: HOOK, apply: (s) => replaceOnce(s, /(if \(contentW <= 0 && [^\n]+?\) \{) used\.current = null; /, '$1 '), redWhen: (id) => id === 'away' },
  { id: 'hug-shrinks', what: '收了就跟外層少要一點寬(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /pad\(room\)/, 'pad(0)'), redWhen: (id) => ['hug-back', 'icon-hug'].includes(id) },
  { id: 'no-child-list', what: '直屬子項增減不重量', file: HOOK, apply: (s) => replaceOnce(s, /mo\.observe\(container, \{ childList: true \}\)/, ''), redWhen: (id) => id === 'action-added' },
  { id: 'grow', what: '列搶剩餘高度(Toolbar 給橫排用的 flex-1)', file: BAB, apply: (s) => replaceOnce(s, /'flex-initial flex-nowrap'/, "'flex-nowrap'"), redWhen: (id) => id === 'no-grow' },
  { id: 'many-stops', what: '每一顆都是 Tab 停點', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /setRovingTabIndex\(el, el === stop \? 0 : -1\)/, 'setRovingTabIndex(el, 0)'), redWhen: (id) => ['one-stop', 'pickers', 'own-arrows', 'segment'].includes(id) || INPUTS.includes(id) },
  { id: 'input-in-toolbar', what: '有輸入框也當工具列(= 0.1.0-beta.168 修前)', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /&& !controls\.some\(\(el\) => usesOwnArrows\(root, el\)\) /, ''), redWhen: (id) => ['slider', 'own-arrows', 'segment'].includes(id) || INPUTS.includes(id) },
  { id: 'collapse-while-observing', what: '裡面的東西變寬時,一邊看一邊收同一層的按鈕(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /if \(sync\) \{ rest\.current\(\); flushSync/, 'if (sync) { flushSync'), redWhen: (id) => id === 'no-loop-error' },
  { id: 'picker-frame-first', what: '焦點在裡面的移除 / 清除鈕時,認成外框(0.1.0-beta.168 修前)', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /controls\.filter\(\(el\) => el\.contains\(target\)\)\.pop\(\)/, 'controls.find((el) => el.contains(target))'), redWhen: (id) => id === 'pickers' },
  { id: 'slider-in-toolbar', what: '不認滑桿', file: 'lib/roving-list-keyboard.ts', apply: (s) => replaceOnce(s, /, \[role="slider"\], /, ', '), redWhen: (id) => id === 'slider' },
  { id: 'group-in-toolbar', what: '單選群組、頁籤、膠囊也當工具列的一顆(0.1.0-beta.168 修前)', file: 'lib/roving-list-keyboard.ts', apply: (s) => replaceOnce(s, /return nested !== null && !nested\.matches\(HOSTED_RADIOS_SELECTOR\)/, 'return Boolean(nested?.matches(\'[role="slider"]\'))'), redWhen: (id) => id === 'own-arrows' },
  { id: 'native-radio-in-toolbar', what: '不認原生單選鈕', file: 'lib/roving-list-keyboard.ts', apply: (s) => replaceOnce(s, /, input\[type="radio"\]/, ''), redWhen: (id) => id === 'own-arrows' },
  { id: 'segment-remount', what: '身分一變,分段開關 Radix 的 roving、整組重掛(0.1.0-beta.168 修前)', file: 'components/SegmentedControl/segmented-control.tsx', apply: (s) => replaceOnce(s, /\n {10}data-toolbar-radios=/, "\n          rovingFocus={toolbarRole !== 'toolbar'}\n          data-toolbar-radios="), redWhen: (id) => id === 'segment' },
  { id: 'context-through-portal', what: '浮層裡照樣拿到工具列的身分(0.1.0-beta.168 修前)', file: 'lib/overlay-portal.tsx', apply: (s) => replaceOnce(s, /<ToolbarRadiosContext\.Provider value=\{null\}>\{portal\}<\/ToolbarRadiosContext\.Provider>/, 'portal'), redWhen: (id) => id === 'segment-overlay' },
  { id: 'segment-unmarked', what: '每顆一站時分段不標記,變不回整條一站', file: 'components/SegmentedControl/segmented-control.tsx', apply: (s) => replaceOnce(s, /toolbarRole \?\? undefined\}/, 'undefined}'), redWhen: (id) => id === 'segment' },
  { id: 'segment-old-tabindex', what: '還原成 Radix 換掉前的 tabindex', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /if \(el\.closest\(HOSTED_RADIOS_SELECTOR\)\) original\.current\.set\(el, '-1'\)\n\s*else if/, 'if'), redWhen: (id) => id === 'segment' },
  { id: 'stop-not-regiven', what: '身分換了不重給停點', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /useLayoutEffect\(sync, \[role, sync\]\)/, ''), redWhen: (id) => id === 'segment' },
  { id: 'group-not-remembered', what: '每顆一站時不記焦點在哪一顆', file: 'lib/toolbar-keyboard.ts', apply: (s) => replaceOnce(s, /remembered\.current = control\n/, "if (roleRef.current === 'toolbar') remembered.current = control\n"), redWhen: (id) => id === 'segment' },
  { id: 'remount-on-role', what: '身分一變整條重掛', file: 'components/Calendar/calendar.tsx', apply: (s) => replaceOnce(s, /<ToolbarRadiosContext\.Provider value=/, '<ToolbarRadiosContext.Provider key={toolbarKeyboard.role} value='), redWhen: (id) => ['input-calendar', 'segment'].includes(id) },
  { id: 'toolbar-of-two', what: '2 顆也當工具列', file: 'lib/roving-list-keyboard.ts', apply: (s) => replaceOnce(s, /(?<=const TOOLBAR_MIN_CONTROLS) = 3/, ' = 2'), redWhen: (id) => ['group', 'segment'].includes(id) },
  { id: 'focus-dropped', what: '收起握著焦點的那一顆時不交給「⋯」', file: HOOK, apply: (s) => replaceOnce(s, /return triggers\.current\.get\(groupOf\.get\(folded\)[^\n]*/, 'return'), redWhen: (id) => ['focus-kept', 'file-focus'].includes(id) },
  { id: 'unfolded-focus-dropped', what: '「⋯」不見了時不交焦點(BL-1223 修前)', file: HOOK, apply: (s) => replaceOnce(s, /if \(!gone\) return\n/, 'return\n'), redWhen: (id) => ['focus-unfolded', 'file-focus'].includes(id) },
  { id: 'empty-menu-stays', what: '「⋯」不見了,選單還開著(BL-1223 修前)', file: HOOK, apply: (s) => replaceOnce(s, /return \{ open: open && !empty, onOpenChange \}/, 'return { open, onOpenChange }').replace('if (open && empty) onOpenChange(false)', ''), redWhen: (id) => ['focus-unfolded', 'file-focus'].includes(id) },
  { id: 'folded-text-unseen', what: '收起來的、只剩圖示的換了字不重量(BL-1223 修前)', file: HOOK, apply: (s) => replaceOnce(s, /relabeled\.observe\(container, [^\n]*/, ''), redWhen: (id) => ['text-shrinks', 'icon-relabel', 'late-hidden', 'fold-away', ...AWAYS].includes(id) },
  { id: 'icon-width-kept', what: '只剩圖示的換了名字,還用舊字的寬判斷放不放得下', file: HOOK, apply: (s) => replaceOnce(s, /, full: undefined \}\)/, ' })'), redWhen: (id) => id === 'icon-relabel' },
  { id: 'other-form-kept', what: '密度換了,沒畫出來的那一種樣子還用舊的寬(0.1.0-beta.167 起)', file: HOOK, apply: (s) => replaceOnce(s, /\(known\?\.\[form\]\?\.look \?\? look\) === look && known/, 'known'), redWhen: (id) => id === 'icon-density' },
  { id: 'icons-shrink-room', what: '量有多少空間時,外層已經跟著圖示變窄(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /pad\(saving\)/, 'pad(0)'), redWhen: (id) => id === 'icon-hug' },
  { id: 'propped-room', what: '外層被最寬的那一顆撐住時,當成外面給的寬(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, /if \(propped && order\.length\)/, 'if (false)'), redWhen: (id) => ['icon-hug', 'hug-back'].includes(id) },
  { id: 'outer-narrows-unseen', what: '外層變窄、不折行的那條被自己的按鈕撐住沒變窄時,不重量(0.1.0-beta.168 修前)', file: HOOK, apply: (s) => replaceOnce(s, / \|\| \(!decisionRef\.current\.overflowsAfterCollapse && [^\n]*/, ''), redWhen: (id) => id === 'hug-back' },
  { id: 'busy-starves', what: '每次有變化就取消、重排(收著的那顆裡一直在動時永遠輪不到)', file: HOOK, apply: (s) => replaceOnce(s, /if \(!changed \|\| recheck\) return[^\n]*/, 'if (!changed) return\n      cancelAnimationFrame(recheck)'), redWhen: (id) => id === 'away-busy' },
  { id: 'own-by-look', what: '看到 hidden 不是產品藏的就當成自己放的(同一刻藏了又放,跑到列上)', file: HOOK, apply: (s) => replaceOnce(s, /(whileOpen\(\); remeasureClosed\(\); continue \}\n)/, "$1        if (attributeName === 'hidden' && !hiddenByProduct(target as HTMLElement)) continue\n"), redWhen: (id) => id === 'away-back' },
  // 自己收、放寫的 hidden 沒有從監看紀錄取走 → 每一格都重量,畫面停不下來:第一格就等不到靜止(儀器失效),不另立一道
  { id: 'look-as-name', what: '只剩圖示的那一顆換了 class、樣式,當成換了名稱(每次重量又換一次,停不下來)', file: HOOK, apply: (s) => replaceOnce(s, /attributeName === 'aria-label' && oldValue \?/, 'attributeName && oldValue ?'), redWhen: (id) => id === 'icon-still' },
  { id: 'width-in-look', what: '記著的寬連換字也作廢(換字就把那一顆拆掉重裝)', file: HOOK, apply: (s) => replaceOnce(s, /const look = lookOf\(r\.el\)/, 'const look = lookOf(r.el) + now'), redWhen: (id) => id === 'same-button' },
  { id: 'end-line-stays', what: '末端溢出的分隔線不交給收合程式(0.1.0-beta.168 修前):收到底剩「│ ⋯」', file: 'patterns/action-bar/toolbar.tsx', apply: (s) => replaceOnce(s, /ref=\{ctx\.collapse\.registerDivider\(line\)\}/, "ref={ctx.mode === 'group' ? ctx.collapse.registerDivider(line) : undefined}"), redWhen: (id) => id === 'lines' },
  { id: 'first-group-line', what: '只看後面那一組收完沒,不看線的左邊', file: HOOK, apply: (s) => replaceOnce(s, /!before \|\| !here/, '!here'), redWhen: (id) => id === 'lines' },
  { id: 'line-width-kept', what: '藏掉的分隔線還算在要佔的寬裡', file: HOOK, apply: (s) => replaceOnce(s, /contentAt\.push\(content - linesW\(gone\)\)/, 'contentAt.push(content)'), redWhen: (id) => id === 'lines' },
  { id: 'no-focus-return', what: '列消失後不還焦點', file: BAB, apply: (s) => replaceOnce(s, /\n {8}\{\.\.\.focusLayer\}/, '\n        ref={ref}'), redWhen: (id) => id === 'focus-back' },
  { id: 'file-remove-ignores-more', what: '下一列的 × 收在「⋯」裡時不改找「⋯」(0.1.0-beta.168 途中的樣子)', file: 'lib/collection-removal-focus.ts', apply: (s) => replaceOnce(s, /(export const removeButtonOf = [^\n]*?=> )[^\n]*/, '$1item.querySelector<HTMLElement>(COLLECTION_REMOVE_SELECTOR)'), redWhen: (id) => ['file-list'].includes(id) },
  { id: 'file-no-collapse', what: '檔案卡的鈕不收(0.1.0-beta.167 起的樣子)', file: PLAIN, apply: (s) => replaceOnce(s, /return plain\.length > 1 \|\| [^\n]*/, 'return false'), redWhen: (id) => ['file-folds', 'file-name', 'file-menu', 'file-back', 'file-drag', 'file-focus', 'file-tab', 'file-list', 'fold-away'].includes(id) },
  { id: 'file-fixed-room', what: '檔案卡的文字固定留 4rem,不看大小有多寬', file: FILE_ITEM, apply: (s) => replaceOnce(s, /\{ maxWidth: description \? '4rem' : '2em', /, "{ [description ? 'minWidth' : 'maxWidth']: description ? '4rem' : '2em', "), redWhen: (id) => ['file-fits', 'file-folds', 'file-tab',
    'file-drag', // 拖到每一種寬該留幾顆是照「12 B」自己的寬算的;多留到 4rem,同一種寬就多收一顆
    'file-focus', // 多收之後「複製連結」一開始就在「⋯」裡,停不了焦點;拖寬回來也沒有全部放得下
  ].includes(id) },
  { id: 'file-name-gone', what: '沒有大小那一行時不替檔名留寬', file: FILE_ITEM, apply: (s) => replaceOnce(s, /(maxWidth: description \? '4rem' : )'2em'/, "$1'0'"), redWhen: (id) => ['file-name', 'fold-away'].includes(id) },
  { id: 'file-narrow-hug', what: '自己要多寬只算要留的那一點(依內容寬的容器裡檔名被截、按鈕被收;2026-12-27 前)', file: FILE_ITEM, apply: (s) => replaceOnce(s, /'col-start-1 row-start-1 grid grid-cols-\[minmax\(0,1fr\)\]'/, "'col-start-1 row-start-1 w-0 min-w-full'"), redWhen: (id) => id === 'file-hug' },
  { id: 'file-folded-room', what: '收掉的那幾顆不補進自己要多寬(拖窄再放寬,短檔名的按鈕留在「⋯」裡)', file: PLAIN, apply: (s) => replaceOnce(s, /onFolded: keepFolded, /, ''), redWhen: (id) => id === 'file-hug' },
  { id: 'file-room-kept', what: '量的時候補的寬還在(寬自動的表格裡一直收放)', file: HOOK, apply: (s) => replaceOnce(s, /onFolded\?\.\(container, 0\)/, ''), redWhen: (id) => id === 'file-still' },
  { id: 'file-row-unseen', what: '收起之後不看整列的寬與字', file: PLAIN, apply: (s) => replaceOnce(s, /useOverflowCollapse<HTMLSpanElement>\(\{ rowOf, /, 'useOverflowCollapse<HTMLSpanElement>({ '), redWhen: (id) => ['file-back', 'file-loop', 'file-hug', 'file-drag', 'file-remember', 'file-focus'].includes(id) }, // file-hug:從窄拉回寬那一步同一個原因(拉寬了沒人看)
  { id: 'file-late', what: '一顆都沒收時等看尺寸那一段才收', file: HOOK, apply: (s) => replaceOnce(s, /decisionRef\.current\.indices\.length \|\| squeezed\(\)/, 'decisionRef.current.indices.length'), redWhen: (id) => id === 'file-loop' },
  { id: 'file-row-watched', what: '照記著的寬收放時,同一輪還看著列(列的高跟著變,頁面丟「ResizeObserver loop」)', file: HOOK, apply: (s) => replaceOnce(s, /\n {8}ro\.unobserve\(row!\)/, ''), redWhen: (id) => id === 'file-drag' },
  { id: 'file-measure-each', what: '拖寬時每一張都攤開重量(0.1.0-beta.168 收進「⋯」剛接上時)', file: PLAIN, apply: (s) => replaceOnce(s, /rowOf, roomOf, /, 'rowOf, '), redWhen: (id) => id === 'file-drag' },
  { id: 'file-each-own', what: '每一張各看各的,一張寫完下一張才讀', file: HOOK, apply: (s) => replaceOnce(s, /rowSizes \?\?= new ResizeObserver\(planRows\)/, 'new ResizeObserver(planRows)'), redWhen: (id) => id === 'file-drag' },
  { id: 'file-widths-kept', what: '跨斷點、卡片同時變寬時不丟記著的寬', file: HOOK, apply: (s) => replaceOnce(s, /if \(used\.current\) used\.current\.table = null/, ''), redWhen: (id) => id === 'file-remember' },
  { id: 'file-looks-kept', what: '看不到的那一顆換了長相也照用記著的寬', file: HOOK, apply: (s) => replaceOnce(s, /look === null \|\| \(look && look !== table\.looks\.get\(el\)\)/, 'look === null'), redWhen: (id) => id === 'file-remember' },
  { id: 'file-inner-kept', what: '裡面的東西看外層的也記著寬', file: HOOK, apply: (s) => replaceOnce(s, /, \[class\*="group-"\], \[class\*="peer-"\]/, ''), redWhen: (id) => id === 'file-remember' },
  { id: 'file-focus-dropped', what: '焦點在裡面也照記著的寬收,不交接', file: HOOK, apply: (s) => replaceOnce(s, /container\.contains\(document\.activeElement\) \|\| (?=menuOpen\(\))/, ''), redWhen: (id) => id === 'file-focus' },
  { id: 'file-menu-open', what: '選單開著也照記著的寬放回去,不交接', file: HOOK, apply: (s) => replaceOnce(s, / \|\| menuOpen\(\)(?=\) return measure)/, ''), redWhen: (id) => id === 'file-focus' },
  { id: 'file-one-folds', what: '只有一顆圖示鈕也收', file: PLAIN, apply: (s) => replaceOnce(s, /return plain\.length > 1 \|\| [^\n]*/, 'return plain.length > 0'), redWhen: (id) => id === 'file-as-is' },
  { id: 'file-toolbar', what: '列尾當成工具列', file: PLAIN, apply: (s) => replaceOnce(s, /<span ref=\{containerRef\}/, '<span role="toolbar" ref={containerRef}'), redWhen: (id) => id === 'file-tab' },
  { id: 'dup-keys', what: '攤平後的 key 不加外層前綴', file: 'lib/flatten-children.ts', apply: (s) => replaceOnce(s, /React\.cloneElement\(inner, \{ key: `[^`]*` \}\)/, 'inner'), redWhen: (id) => id === 'keys' },
]

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS, 'w-0 min-w-full sm:hidden'] })
const report = ({ label, checks }) => { console.log(`\n── ${label} ──`); for (const c of checks) console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(14)} ${c.detail}`) }
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdict = (red) => `\n✗ 批次操作列收合:${red.length} 格不符(${red.join(' / ')})—— SSOT bulk-action-bar.spec.md「寬度邊界」`

// 一趟完整量測約 250 秒,幾乎都在等版面靜止(4 核機器開 21 條時整機 CPU 約六成),所以基準與突變排同一個佇列、預設開共用值的六倍(`--lanes=<n>`):一片的每一件都有自己的瀏覽器,一輪跑完;
// 每一件自己重新打包、自己的瀏覽器,互不共用焦點與視窗。2026-12-25 前固定 4 個、基準單獨先跑,整支 13 分以上。
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 6)
const lanes = pageLanes({
  launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }),
  openPage: async (browser) => (await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })).newPage(),
})
try {
  const problems = []
  const covered = new Set()
  const mine = MUTANTS.filter((_, i) => !SHARD || i % SHARD.n === SHARD.k)
  if (SELFTEST) {
    const twice = MUTANTS.map((m) => m.id).filter((id, i, ids) => ids.indexOf(id) !== i)
    if (twice.length) throw new InstrumentError(`突變名重複:${twice.join('、')}`)
    const unclaimed = CHECK_IDS.filter((id) => !MUTANTS.some((m) => m.redWhen(id)))
    if (unclaimed.length) throw new InstrumentError(`${unclaimed.join(' / ')} 沒有任何突變宣告會弄紅它 —— 它的綠燈是零證據`)
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗(只在第 0 片)
    if (!SHARD || SHARD.k === 0) problems.push(...await pageExceptionControl({ open: freshPage(() => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })), go: (p, steps) => runVariant(p, '對照', null, steps) }))
  }
  if (SHARD) {
    const inCi = ciShardCount('scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs') // 少一片、重複、兩個 job 切法不同 → 它自己丟錯
    if (SHARD.n % inCi) throw new InstrumentError(`--shard 分 ${SHARD.n} 片,不是 ci.yml ${inCi} 片的整數倍`)
    if (!mine.length) throw new InstrumentError(`第 ${SHARD.k}/${SHARD.n} 片沒有分到任何突變(片數比突變多)—— 不得讀成通過`)
    console.log(`· 分片 ${SHARD.k}/${SHARD.n}:${mine.length} / ${MUTANTS.length} 個突變,加現行原始碼一趟`)
  }
  const onBase = (base) => {
    report(base)
    const baseRed = redIds(base.checks)
    if (baseRed.length) { console.log(verdict(baseRed)); process.exitCode = 1; problems.push('現行原始碼本身就紅,突變的紅燈無法歸因') }
    if (!same(base.checks.map((c) => c.id).sort(), CHECK_IDS)) throw new InstrumentError('量到的格與 CHECK_IDS 不一致')
    if (!SELFTEST && !baseRed.length) console.log(`\n✓ 批次操作列收合:${base.checks.length} 格全部符合`)
  }
  const onMutant = (result, m) => {
    const red = redIds(result.checks)
    const want = CHECK_IDS.filter(m.redWhen)
    for (const id of red) covered.add(id)
    if (same(red, want)) console.log(`  → 突變 ${m.id}(${m.what})剛好紅了該紅的 ${want.length} 格:${want.join(' / ')}`)
    else { report(result); problems.push(`${m.id}:多紅 ${red.filter((x) => !want.includes(x)).join(', ') || '無'};該紅沒紅 ${want.filter((x) => !red.includes(x)).join(', ') || '無'}`) }
  }
  await runLanes({
    items: SELFTEST ? [null, ...mine] : [null], // null = 現行原始碼(基準)
    lanes: LANES,
    ...lanes,
    run: async (m, { page }) => {
      if (!m) return runVariant(page, SELFTEST ? '現行原始碼(selftest 基準,必須全綠)' : `原始碼 = ${SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT}`, null)
      try { return await runVariant(page, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply)) }
      catch (error) { if (error instanceof InstrumentError) error.message = `突變 ${m.id}:${error.message}`; throw error }
    },
    onResult: (result, m) => (m ? onMutant(result, m) : onBase(result)),
  })
  if (SELFTEST) {
    // 分片時各片只看得到自己那幾個突變:每片證明自己的突變剛好紅宣告的格,加上開頭驗過「每一格都有突變宣告」,合起來就是全部覆蓋
    const uncovered = SHARD ? [] : CHECK_IDS.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) { console.log('\n✗ selftest:量具不可信 ——'); for (const p of problems) console.log(`  - ${p}`); process.exitCode = 1 }
    else console.log(`\n✓ selftest${SHARD ? ` 第 ${SHARD.k}/${SHARD.n} 片` : ''}:${mine.length} 個突變各自剛好紅了該紅的格(${CHECK_IDS.length} 格${SHARD ? '都有突變宣告會弄紅它' : '全被覆蓋'})—— 量具會紅`)
  }
} catch (error) {
  if (!(error instanceof InstrumentError)) throw error
  console.error(error instanceof PageException ? productLine(error) : `\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
  process.exitCode = 1
}
