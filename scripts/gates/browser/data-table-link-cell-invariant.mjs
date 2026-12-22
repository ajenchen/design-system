#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#Link 狀態 「**連結盒子 = 網址文字本身**：連結只有文字那麼寬，太長時縮到欄寬並截斷；不撐滿整行」 sha:9ccf38c58b40
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#Link 狀態 「**點擊範圍 = 框裡 Pencil 以外全部**」 sha:9ccf38c58b40
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#Link 狀態 「**能編輯的地方,Pencil = 滑鼠唯一的編輯入口**」 sha:9ccf38c58b40
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Navigate-valued cell 通用類別 「試算表模式格游標停在這格時 Enter / F2 = 焦點進到格裡的連結(不是進編輯),Tab 到 Pencil,F2 / Esc 回格導覽」 sha:1701395da768
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table.spec.md#Navigate-valued cell 通用類別 規範字沒變,判定不用改;改到的字:「**可開啟的文字欄(`type: 'title'` + `meta.onRowOpen(row)` / `meta.getRowHref(row)`;user 2026-11-27 定案(原話(逐字)」「就是要跟網址欄同一套，只是因為詳情都是內部連結，所以標題預設是foreground顏色,hover才會變成link的顏色」「,對話紀錄 e3ca5721-1922-4648-86a1-bae64e9f6a55.jsonl:5263),2026-11-29 實作;消費者依情境選用)**:值是一段文字、點了開該筆詳情的欄(例:任務標題)= **與網址欄同一套** —— 點文字開詳情(點擊範圍同第 1 條:格裡鉛筆以外,滑過整格就是滑過它)、能編輯時滑過出現鉛筆、點鉛筆才編輯,第 1–4 條全繼承;**因詳情是內部連結,標題靜止為 foreground 字色(`text-foreground`)、滑過才換連結色**(`text-primary`,`../../tokens/color/color.spec.md`」「文字連結」「那一列)。」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#試算表模式 「**格裡的控件自己畫焦點框時,格游標框不畫;格游標跟著鍵盤焦點走**」 sha:8fcb53476c50
 * @implements-reviewed 2026-12-17: 這版只改「格裡的控件自己畫焦點框時」那一列最後說明實作位置的一句(新字「實作:圖層根節點上的標記(`data-table-interaction-layer.tsx` `useCellControlFocusMark`,焦點 / 按鍵 / 指標按下後、下一次繪製前重讀)+ `data-table.css` 據此收起 + `data-table.tsx` 根節點 `onFocus`;2026-12-17 起不寫成掛在表格根節點的 `:has()`(格游標在時每插 / 拔一個節點整張表重算樣式,`data-table-scroll-performance.spec.md` 六之三)」):收起規則從掛在表格根節點的 `:has()` 改成圖層根節點上的標記,什麼時候收起、什麼時候回來都沒變(BL-011);本檔引的句子與判定都沒動
 * @implements-reviewed 2026-12-12: 段內「控件的懸停回饋形狀 ≡ 命中區」「判斷流程」是死段名指標改指現行段名 / 搬家後的檔(BL-378 段落層死連結清理),規則沒改,判定不用改
 * @implements-reviewed 2026-12-12: 「**連結盒子 = 網址文字本身**：連結只有文字那麼寬，太長時縮到欄寬並截斷；不撐滿整行」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
 * @implements-reviewed 2026-12-12: 「試算表模式格游標停在這格時 Enter / F2 = 焦點進到格裡的連結(不是進編輯),Tab 到 Pencil,F2 / Esc 回格導覽」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
 * @implements-reviewed 2026-12-12: 「**格裡的控件自己畫焦點框時,格游標框不畫;格游標跟著鍵盤焦點走**」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
 * @implements-reviewed 2026-12-11: 「Navigate-valued cell 通用類別」換行那句改成「換行欄讓不寫 `verticalAlign` 的表照第一行規則靠上」並補「明寫 `"middle"` 照做置中,BL-428」(0.1.0-beta.162);只動換行欄的垂直對齊說明,本檔判的連結盒子寬度、點擊範圍、鉛筆入口與試算表 Enter / F2 沒變,判定不用改
 * @implements-reviewed 2026-12-12: 段內前置節點那句的出處改寫成「同一支閘的 L13」(L13 是本閘的案例編號,原寫法被 owner-claims C6(f) 當成解析不到檔的行號;BL-315 搬檔改寫到這一行的腳本路徑後才算新寫的行),規則沒改,判定不用改
 * @implements-reviewed 2026-12-22: 「2026-10-28 user 選乙'(原話」補上逐字(BL-269);本檔引的句子一字未改
 * @implements-reviewed 2026-12-22: 「user 2026-09-26 同意三條改法(原話」補上逐字(BL-269);本檔引的句子一字未改
 * @gate-contract
 *   保證: LinkInput 各模式與表格連結格的連結盒子只有網址文字那麼寬;網址框裡鉛筆以外點了開連結、鉛筆是滑鼠唯一的編輯入口(L2 / L10,2026-11-06 起);試算表 Enter / F2 進到格裡的控件、F2 / Esc 回格導覽;一般模式編輯結束焦點回打開編輯的那個東西;每種格的編輯器名字 = 欄標題(而且欄標題不是型別註記);鉛筆是 16px 無框行內按鈕;不合法網址存進去顯示成一般文字;
 *        2026-10-21 起(r1b DT-01 / DT-02 / DT-03 / NEW-1 / DT-07):連結(表格兩種模式、LinkInput 唯讀 / 檢視)與可拖的欄頭,鍵盤焦點框四邊真的畫出來(截圖比對,L8);
 *        試算表格裡的控件被鍵盤聚焦時只有一個指示(控件的框,格游標框收起)、在格裡按 Tab 格游標跟著焦點走(L9);就地編輯範例的連結欄各列顯示不同的網址(L1);
 *        2026-11-06 起(user「照①乙②b」):網址框(LinkInput 各模式、DataTable 網址格,能不能編輯都一樣)裡鉛筆以外點了開連結、滑過整框出底線 + 手形,
 *        試算表沒選中的格第一下只選格、選中後再點才開(L2 / L10;L1 的「文字寬」從此只量連結盒子,點擊範圍看 L2 / L10);
 *        2026-11-10 起(user「…這樣不是跟輸入框一致？」):能編輯的網址格滑過出淺框(= 這格可以編輯,兩種模式;點了照樣開連結、不進編輯),
 *        不能編輯的網址格滑過不出淺框(L2 / L10);
 *        2026-11-27 起(user 定案,link-input.spec.md「值的前綴圖示」):值的前綴圖示在連結裡、顏色 = 字色 = 連結色(靜止與滑過)、滑過圖示 = 滑過連結、
 *        圖示 ↔ 字 8、尺寸 = 欄位圖示尺寸、截斷時圖示不縮、連結盒子 = 圖示 + 8 + 字;停用 / 值不是網址照畫且同色;空值 / 打字狀態不畫(L11)
 *        2026-11-29 起(user 2026-11-27 H7):可開啟的文字欄(type 'title' + meta.onRowOpen)與網址格同一套 —— 字靜止主文字色、滑過整格換連結色 + 手形、
 *        點空白處呼叫 onRowOpen 不進編輯、鉛筆進編輯、格不是 Tab 停靠點(按鈕是)、沒有 onRowOpen / 空標題 = 文字格、試算表第一下只選格、Enter 進按鈕(L12)
 *        2026-11-29 深夜起(user「為何不能另開新分頁？我覺得要可以吧？」):有 meta.getRowHref = 真連結(href 正確、同一分頁),一般左鍵呼叫 onRowOpen、
 *        中鍵 / Cmd·Ctrl+點不呼叫 onRowOpen、瀏覽器開新分頁;只有回呼 = 按鈕(L12 j / k / l / m / o)
 *        0.1.0-beta.160 起(BL-201):標題欄字前的前置節點(meta.getRowStartContent)在字左邊、間距 8、跟第一行字置中;點它 = 點字(有目標開、沒目標進編輯);
 *        BL-201 續(user D11 乙、D12、「為何編輯時還會有前置圖示？？？？？」):有目標時在開詳情的連結 / 按鈕裡、單色圖示跟字一起變連結色、自帶顏色的不變;
 *        打字狀態不畫、字從原本前置節點的位置開始、格高不變;meta.wrap 的標題欄(可開 / 不可開)換行、前置節點與鉛筆對第一行、編輯 = Textarea;連結名字 = 看得到的標題 + 類型(標題在前,核對必修 4)(L13 a–h、n、p)
 *        —— 「打字狀態不畫」的全家族 DOM 判定在 scripts/tools/link-input-url-display-invariant.mjs judgeTypingPrefix(一支閘),本檔量真瀏覽器的幾何與顏色
 *        0.1.0-beta.160 起(BL-258,workspace 回報「連結鋪滿整格的點擊區可能疊在展開箭頭上」):樹狀表第一欄是可開的標題欄時,展開箭頭中心命中箭頭本身、
 *        點了只展開不開詳情;標題字與格裡其他空白照樣開(一般模式按鈕 / 真連結、試算表選中的格三張表)(L14 a–d)
 *   紅(L14): --selftest L14(拿掉箭頭的 z-index = 修前)只紅 a / b,c / d 當對照列必綠;修前建置(479a36c2 + 這則量測頁、沒修)三張表 a / b 都紅
 *   紅(L13): --selftest L13shift 只紅 c / d / f;L13stretch 只紅 g;L13click 只紅 b / g / h;L13first 只紅 e;L13center 只紅 p;L13paint 只紅 g;L13swatch 只紅 h;L13name 只紅 n;其餘當對照列必綠。
 *       35ab987a8 的建置沒有這則量測頁 → 開不起來 = 儀器失效(exit 2),不讀成通過
 *   紅(L12): --selftest L12color(字靜止就是連結色)只紅 a;L12stretch(拿掉延伸區)只紅 b / c / h2;L12href(拿掉 href = 只剩回呼)只紅 j / l / m;
 *       L12plain(一般左鍵沒交給 onRowOpen)只紅 k;L12intercept(攔下所有點擊的預設 = 不能另開分頁)只紅 l / m;L12underline(滑過加底線 = 跟網址格長一樣)只紅 q;其餘當對照列必綠
 *   紅(L11): --selftest 六種破法(圖示搬到連結外面 / 圖示改色 / 間距改 4 / 截斷時圖示會縮 / 連結撐滿 / 空值與打字狀態塞圖示)各只紅自己那幾項,其餘當對照列必綠;
 *       eb985952 的建置沒有這則量測頁 → 開不起來 = 儀器失效(exit 2),不讀成通過
 *   紅(L2 / L10): --selftest 拿掉延伸區 → 框裡文字以外那幾列必紅;讓試算表沒選中的格也延伸 → 「第一下只選格」必紅;52ec0b6a 建置的 LinkInput 唯讀 / 檢視那幾列、8eb473c7 建置的編輯模式與可編輯格那幾列必紅;
 *       --selftest L2 同時收掉格的滑過外框與浮層外框 → 「能編輯的網址格滑過出淺框」那幾列必紅;214fc699 的建置跑那幾列必紅(當時有連結的網址格一律不出淺框)
 *   紅: --selftest 注入連結改回 block、攔下格的點擊、攔下根節點 Enter / F2、把焦點丟回 body、一般模式可編輯格拿掉 Tab 停靠 + 攔下格上的 Enter / F2(L4 鍵盤)、拿掉名字、鉛筆改 24px 有框、塞 javascript: 連結、
 *       連結外面包回會裁切的 wrapper + 欄頭框改回往外(L8)、格游標框強制畫出 + 擋下格內控件的 focusin(L9),各組必紅;7777b61c 的建置跑必紅(L1–L7);
 *       a6390356 的建置跑 L8 / L9 / L5 型別註記 / L1 網址各列不同必紅
 *   綠: 修好的建置全綠;挑不到點擊區、走不到目標格、沒選到字、聚焦了卻沒有 :focus-visible 等量不到的情況以儀器失效紅,不當成通過
 * ─────
 * 網址欄的點擊範圍 / 表格連結格互動 / 格內鍵盤 / 編輯結束焦點 / 編輯器名字(2026-10-13,待辦總帳 Q3a–Q3f)。
 *
 * user 2026-10-13 原話「照你建議做到完美並自行驗證到完美」,回覆 AI 同日的建議乙
 * (原文:「**乙:** 跟其他可編輯格一樣進入編輯,只有點網址文字才開連結;這和你 9/26 給 LinkInput 定的規則是同一句話。」)。
 * 規則住:`LinkInput/link-input.spec.md`「Link 狀態」(連結的可點範圍 = 網址文字本身,所有模式)、
 * `DataTable/data-table.spec.md`「Navigate-valued cell 通用類別」與鍵盤段、`ds-canonical/references/keyboard-model-canonical.md`。
 *
 *   L1 連結的可點範圍 ≤ 畫出來的網址文字寬 + 1px —— LinkInput 每個模式(編輯模式的連結狀態 / view / readonly)與
 *      三則表格(就地編輯、專案排程「規格」欄、試算表)的每一個連結格(Q3a;修前 block 盒子撐滿外層)
 *   L2 可編輯的表格連結格 4 個點擊區 × 兩種模式的結果(2026-11-06 ①乙;10-13 Q3f 那版是空白 / 內距進編輯):
 *        一般模式  網址文字 / 文字右邊空白 / 內距 → 開連結、不進編輯;鉛筆 → 進編輯、不開連結
 *        試算表    網址文字 → 開連結 + 格游標移過來、不進編輯;空白 / 內距 → 第一下只選格、選中後再點開連結;鉛筆 → 一下進編輯
 *      另:滑過空白處 = 網址底線 + 手形 + 淺框(淺框 = 這格可以編輯,2026-11-10;11-06 – 11-10 是不出淺框);
 *      試算表沒選中的格滑過空白沒有底線、有淺框(第一下只選格,但格可以編輯);不能編輯的網址格滑過不出淺框(L10)
 *   L3 試算表格游標停在連結格 / 開關格:Enter、F2 焦點進到格裡的控件(連結 / 勾選框),Tab 到鉛筆,F2 / Esc 回格導覽、
 *      之後方向鍵從原格走(Q3c)
 *   L4 一般模式編輯結束後焦點回到打開編輯的那個東西:文字格 Enter / Esc → 那一格;選單格選值 → 那一格;連結格 Enter → 鉛筆;
 *      失焦結算(點頁面空白處)不把焦點搶回來(Q3d I)。
 *      2026-10-21 加(r1b NEW-2 複驗缺陷 4,data-table.spec.md「Keyboard 行為」一般模式 Enter / F2 那一條):一般模式可編輯的格本身是
 *      Tab 停靠點(`data-table.tsx` 的 `cellIsTabStop`;唯讀格不是 —— 對照列),焦點在格上 Enter / F2 進編輯,Esc 後焦點回到那一格
 *   L5 每一種格的編輯器都有名字 = 欄標題(Q3d J)
 *   L6 表格的鉛筆 = Button text xs(24×24、無框、透明底;2026-10-28 user「Q4用乙'」,inline-action.spec.md 實例表
 *      「DataTable body cell internal — 檢視態滑過才出現的動作」),由 LinkInput 自己畫在外殼的右側槽(帶 data-link-edit-entry);
 *      2026-10-13 – 10-28 是行內小按鈕 16×16(Q3b),那時的建置跑本閘 L6 必紅
 *   L7 存進不合法的網址(`javascript:` / 信箱)後,格裡顯示一般文字、沒有任何 `href` 是 `javascript:`(Q3e;看起來像網址的字會補 https:// 當連結,LinkInput F2 乙,不再是不合法值)
 *   L8 焦點框四邊真的畫出來(2026-10-21,r1b DT-01 / DT-02):同一個元素截兩張圖 —— 有框、把框強制關掉 —— 逐邊比對框那一圈的像素,
 *      四邊各至少一半有變才算畫出來(M32:不信 computed style,修前 computed outline 一切正常、畫出來只剩右邊一條 2px)。
 *      量:一般模式 Tab 到連結、試算表 Enter 進連結、LinkInput 唯讀 / 檢視的連結、可拖欄頭(每一欄,含最後一欄);對照列:同一格的鉛筆
 *   L9 試算表格內控件只有一個指示、格游標跟著焦點走(2026-10-21,r1b DT-03 / NEW-1):開關格 / 連結格 Enter 之後格游標框收起、控件框四邊在;
 *      連結 → Tab 鉛筆 → Tab 下一個控件(下一列的勾選框)→ 格游標 = 焦點所在的那一格、框仍收起;Esc → 回格導覽,格游標框在那一格回來;
 *      對照列:滑鼠點勾選框(控件不畫框)→ 格游標框照留(仍只有一個)
 * 對照組:`--build=<7777b61c 的建置>` 跑,L1(唯讀 / 檢視 / 表格)、L2 改變的那幾區、滑過淺框、L3、L4、L5、L6、L7 必紅。
 * `--selftest`:不改產品,在頁面注入破法(連結改回 block / 攔下格的點擊 / 攔下 Enter·F2 / 把焦點丟回 body / 拿掉名字 /
 *   鉛筆改回 16px 行內小按鈕或加框 / 塞一個 javascript: 連結),各組斷言必須紅(儀器先證明它會紅,M32)。
 * 開 story 一律經 lib/launch-browser.mjs 的 openStory(開不起來 = 儀器失效,exit 2)。
 *   node scripts/gates/browser/data-table-link-cell-invariant.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { dirname, isAbsolute, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { launchBrowserOrSkip, openStory, StoryRenderInstrumentError, requireStorybookBuild, requireFreshStorybookBuild, settleAfterInteraction, waitForFocusStable, INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const { PNG } = createRequire(join(REPO, 'package.json'))('pngjs')
const SELFTEST = process.argv.includes('--selftest')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? (isAbsolute(buildArg) ? buildArg : join(process.cwd(), buildArg)) : join(REPO, 'storybook-static')
requireStorybookBuild(join(STATIC, 'index.json'))
if (!buildArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable', 'packages/design-system/src/components/LinkInput'])

const DT = (id) => `iframe.html?id=${encodeURIComponent(`design-system-components-datatable-展示--${id}`)}&viewMode=story`
const LI = (id) => `iframe.html?id=${encodeURIComponent(`design-system-components-linkinput-展示--${id}`)}&viewMode=story`
const TABLES = {
  normal: { url: DT('inline-edit'), col: 'url', label: '一般模式(就地編輯)' },
  roadmap: { url: DT('roadmap-all-in-one'), col: 'spec', label: '一般模式(專案排程「規格」)' },
  sheet: { url: DT('inline-edit-with-spreadsheet-overlay'), col: 'url', label: '試算表模式' },
}

let failCount = 0
let instrumentFail = false
/**
 * `control: true` = 對照列:這一列量的是**沒有改變**的行為(點網址文字開連結、按鉛筆進編輯…),--selftest 的破法不碰它,
 * 兩種模式下都必須綠 —— 證明破法只打到要打的那一處,不是把整張表弄壞(弄壞全部也會「如預期紅」,那是假對照)。
 */
const check = (group, name, pass, detail = '', { control = false } = {}) => {
  const expectRed = SELFTEST && !control
  const ok = expectRed ? !pass : pass
  console.log(`${ok ? '✓' : '✗'} ${expectRed ? '[對照組應紅] ' : SELFTEST ? '[對照列應綠] ' : ''}${group} ${name}${detail ? ` | ${detail}` : ''}`)
  if (!ok) failCount++
}
const instrument = (name, detail) => {
  instrumentFail = true
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${name} | ${detail}`)
}

const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html', snapshot: true })
const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { cleanup: () => server.stop() })
const context = await browser.newContext({ viewport: { width: 2300, height: 900 }, deviceScaleFactor: 1 })
// 連結是 target=_blank:開出來的分頁不准真的連外(沙箱 / CI 沒網路也不能卡住)—— 非本機一律擋下,分頁照樣會開(那才是要量的)
await context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort())
// L12 有網址的標題格開出來的站內詳情頁(量測頁的示意路徑 /ops/tasks/<id>):本機回一頁空白,不進同源 404 帳本(那會被讀成「建置缺檔」)
await context.route(/\/ops\/tasks\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>task</title>' }))
const page = await context.newPage()

/** --selftest 下這一頁要注入哪一種破法(每一段量測前設定;各段只打自己那一組) */
let currentBreak = null
/** 中文字型前提(BL-276):L13e 要中文標題換成兩行才量得到,靠中文字寬;第一則 story 開好就確認一次,不成立 = 儀器失效 */
let cjkFont = null
const open = async (url, waitFor) => {
  try {
    await openStory(page, `${server.origin}/${url}`, { waitFor, settleFrames: 10, notFound: server.notFound })
    if (!cjkFont) {
      cjkFont = await probeCjkFont(page, { within: '#storybook-root' })
      if (!cjkFont.ok) instrument('中文字型前提', cjkFont.instrument)
      else console.log(describeCjkFont(cjkFont))
    }
    if (SELFTEST && currentBreak) await injectBreaks(currentBreak)
    return true
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrument(`開 story ${url}`, error.message)
    return false
  }
}
const settle = async () => (await settleAfterInteraction(page, { frames: 8, capMs: 6000 })).ok
const focusSettle = async () => (await waitForFocusStable(page, { frames: 6, capMs: 4000 })).ok

// ── --selftest 的破法(每一種只打一組斷言;其餘照常量 —— 對照列必須仍綠)───────────────────────────
const LINK_COLS = '[data-column-id="url"], [data-column-id="spec"]'
async function injectBreaks(kind) {
  // 連結撐滿外層(= 2026-10-13 前的 block):L1 的可點範圍
  if (kind === 'L1') await page.addStyleTag({ content: 'a[href]{display:block!important;width:100%!important}' })
  // L2:收起延伸區(= ①乙 之前:可編輯的網址格只有網址文字是連結)—— 空白 / 內距 / 滑過那幾列必紅
  // 同時收掉格的滑過外框與試算表浮層的外框(= 2026-11-10 前:有連結的網址格不出淺框)—— 「能編輯的網址格滑過出淺框」那幾列必紅
  if (kind === 'L2') await page.addStyleTag({ content: '[data-link-stretch]::before{display:none!important} [data-cell-id]:hover{outline-style:none!important} [aria-hidden] div{outline-style:none!important}' })
  // L6:鉛筆改回 16px(= 2026-10-13 – 10-28 的行內小按鈕)而且加框(= 乙 tertiary 有框)—— 任一都要紅
  if (kind === 'L6') await page.addStyleTag({ content: '[data-link-edit-entry] button, [data-cell-id] button[aria-label="編輯連結"]{width:16px!important;height:16px!important;min-width:16px!important;border:1px solid red!important}' })
  // L8:連結外面包回會裁切的 wrapper(= a6390356 的 `truncate` 外殼)、可拖欄頭的框改回往外(= 修前)。
  // 2026-12-06 BL-251 起格裡有鍵盤焦點時,連結外面那一格內容往外多長一圈(styles/base.css `hover-reveal-overlay-content`:不讓遮罩裁到焦點框),
  // 那一圈也讓 overflow:hidden 裁不到框 → 對照組一併拿掉那一圈(padding:0),才是「貼著連結裁切的外殼」
  if (kind === 'L8') await page.addStyleTag({ content: 'span:has(> a[href]){overflow:hidden!important;padding:0!important} [role="columnheader"][aria-roledescription]:focus-visible{outline-offset:var(--stack-gap,2px)!important}' })
  // L9:格游標框強制畫出(= 修前兩個指示)
  if (kind === 'L9') await page.addStyleTag({ content: '[data-selected-cell-id]{visibility:visible!important}' })
  // L10:拿掉連結的延伸區(= 修前:不能編輯的框只有網址文字能點);L10s:試算表沒選中的格也延伸(= 第一下就開分頁)
  if (kind === 'L10') await page.addStyleTag({ content: '[data-link-stretch]::before{display:none!important}' })
  if (kind === 'L10s') await page.addStyleTag({ content: '[data-dt-select-first] [data-link-stretch]::before{display:block!important}' })
  // L11(值的前綴圖示):圖示改色 / 間距改 4 / 截斷時圖示會縮 / 連結撐滿外層 —— 各只打自己那幾項
  if (kind === 'L11color') await page.addStyleTag({ content: '[data-link-value-icon] svg{color:rgb(255,0,0)!important}' })
  if (kind === 'L11gap') await page.addStyleTag({ content: 'a[href]:has([data-link-value-icon]){gap:4px!important}' })
  if (kind === 'L11shrink') await page.addStyleTag({ content: '[data-link-value-icon]{flex-shrink:1!important;min-width:0!important;overflow:hidden!important}' })
  if (kind === 'L11box') await page.addStyleTag({ content: 'a[href]:has([data-link-value-icon]){display:flex!important;width:100%!important}' })
  // L12(可開啟的文字欄):字靜止就是連結色(= 照抄網址格的字色)/ 拿掉延伸區(= 只有標題字點得開)
  // L13(標題欄的前置節點):L13shift 編輯框整個往右推 20(= 打字時還留著前置節點的位置;用 translate 不用 padding ——
  // Textarea 表格編輯的左右內距是 Tailwind 的 !px(在 layer 裡的 !important 勝過這裡注入的 !important,改 padding 不會生效);
  // L13stretch 拿掉延伸區(= 格裡連結盒以外的地方不是連結,滑過那裡不變色);L13click 連結與它裡面的東西都不接指標(= 點前置節點落到格上進編輯、滑過不變色);
  // L13first 前置節點對整塊置中(= 換行時沒對第一行);L13center 換行欄外殼改回置中(= 鉛筆跑到中間);
  // L13paint 單色圖示寫死別的顏色(= 不跟字變色);L13swatch 滑過時方塊塗成字色(= 自帶顏色被連結色蓋掉)
  if (kind === 'L13shift') await page.addStyleTag({ content: '[data-cell-id] input, [data-cell-id] textarea{translate:20px 0!important}' })
  if (kind === 'L13stretch') await page.addStyleTag({ content: '[data-link-stretch]::before{display:none!important}' })
  if (kind === 'L13click') await page.addStyleTag({ content: '[data-link-stretch], [data-link-stretch] *{pointer-events:none!important}' })
  if (kind === 'L13first') await page.addStyleTag({ content: '[data-field-start-content]{align-self:center!important}' })
  if (kind === 'L13center') await page.addStyleTag({ content: '[data-column-id="titleWrap"] [data-field-mode="view"]{align-items:center!important}' })
  if (kind === 'L13paint') await page.addStyleTag({ content: '[data-link-stretch] [data-field-start-content] > svg{color:rgb(1,2,3)!important}' })
  if (kind === 'L13swatch') await page.addStyleTag({ content: '[data-link-stretch]:hover [data-probe-swatch]{background-color:currentColor!important}' })
  // L13name 開詳情的連結 / 按鈕拿掉 aria-labelledby(= 修前「名字由內容算」:節點在字前,名字念成「類型 標題」)
  if (kind === 'L13name') await page.evaluate(() => { const strip = () => { for (const el of document.querySelectorAll('[data-link-stretch][aria-labelledby]')) el.removeAttribute('aria-labelledby') }; strip(); new MutationObserver(strip).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-labelledby'] }) })
  // L14(樹狀表的展開箭頭):拿掉箭頭的 z-index(= 修前:箭頭排在延伸區之前,照樹的順序被延伸區的 ::before 蓋住)
  if (kind === 'L14') await page.addStyleTag({ content: '[data-dt-expander]{z-index:auto!important}' })
  if (kind === 'L12underline') await page.addStyleTag({ content: 'button[data-link-stretch]:hover, button[data-link-stretch]:hover *{text-decoration:underline!important}' })
  if (kind === 'L12color') await page.addStyleTag({ content: 'button[data-link-stretch]{color:var(--primary)!important}' })
  if (kind === 'L12stretch') await page.addStyleTag({ content: 'button[data-link-stretch]::before{display:none!important}' })
  // L12href:有網址的標題格拿掉 href(= 修前:只能是按鈕、不能另開分頁);L12plain:一般左鍵在捕獲階段吞掉(= 沒交給 onRowOpen);
  // L12intercept:Cmd / Ctrl+點與中鍵也擋下預設(= 攔下所有點擊,不能另開分頁)。三種都只碰「任務(有網址)」那一欄
  if (kind === 'L12href') await page.evaluate(() => { for (const a of document.querySelectorAll('[data-column-id="titleLink"] a[data-link-stretch]')) a.removeAttribute('href') })
  if (kind === 'L12plain') await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target?.closest?.('[data-column-id="titleLink"] a[data-link-stretch]') && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation() } }, true))
  if (kind === 'L12intercept') await page.evaluate(() => { const hit = (e) => e.target?.closest?.('[data-column-id="titleLink"] a[data-link-stretch]'); document.addEventListener('click', (e) => { if (hit(e) && (e.metaKey || e.ctrlKey)) e.preventDefault() }, true); document.addEventListener('auxclick', (e) => { if (hit(e)) e.preventDefault() }, true) })
  await page.evaluate(([kind, linkCols]) => {
    if (kind === 'L11out') {
      // 圖示搬到欄位框外面、放在框前(= 加 icon 前使用端只能「旁邊另放圖示」:不在 <a> 裡、也不在連結延伸區鋪得到的框裡)。
      // 只搬到連結外、留在框裡不夠:框裡整片都是延伸區,滑過照樣是連結 —— 那不是使用端當時遇到的狀況
      for (const icon of document.querySelectorAll('a[href] [data-link-value-icon]')) {
        const a = icon.closest('a[href]')
        const frame = a.closest('[data-field-mode]') ?? a.parentElement
        frame.parentElement.insertBefore(icon, frame)
      }
    }
    if (kind === 'L11draw') {
      // 空值與打字狀態各塞一個值的圖示(= 不該畫的地方畫了):儀器要看得到
      for (const probe of document.querySelectorAll('[data-probe="empty"], [data-probe="typing"]')) {
        const s = document.createElement('span'); s.setAttribute('data-link-value-icon', ''); probe.querySelector('[data-field-mode]')?.prepend(s)
      }
    }
    if (kind === 'L3') {
      // 攔下表格根節點上的 Enter / F2(格游標那一層)
      document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === 'F2') && e.target instanceof Element && e.target.matches('[data-data-table-outer]')) e.stopPropagation()
      }, true)
    }
    if (kind === 'L4k') {
      // 一般模式可編輯的格拿掉 Tab 停靠、格上的 Enter / F2 攔下(= 2026-07-14 dim-10 修之前:鍵盤進不了一般模式的編輯)
      const unstop = () => { for (const c of document.querySelectorAll('[data-cell-id][tabindex="0"]')) c.setAttribute('tabindex', '-1') }
      unstop()
      new MutationObserver(unstop).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['tabindex'] })
      document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === 'F2') && e.target instanceof Element && e.target.matches('[data-cell-id]')) e.stopPropagation()
      }, true)
    }
    if (kind === 'L5') {
      // 拿掉格內編輯器的名字
      const strip = () => {
        for (const el of document.querySelectorAll('[data-cell-id] [aria-label], [data-active-editor-host] [aria-label]')) {
          if (!el.closest('[data-link-edit-entry]') && el.getAttribute('aria-label') !== '') el.setAttribute('aria-label', '')
        }
      }
      new MutationObserver(strip).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label'] })
    }
    if (kind === 'L9') {
      // 擋下格內控件「鍵盤來的」focusin(= 修前格游標不跟著焦點走):document 的捕獲階段先停掉,React 根節點收不到。
      // 只擋 :focus-visible 的那幾下 —— 滑鼠點勾選框那一下照常送到,對照列(滑鼠點)不受這個破法影響
      document.addEventListener('focusin', (e) => {
        const t = e.target
        if (t instanceof Element && !t.matches('[data-data-table-outer]') && t.closest('[data-cell-id]') && t.matches(':focus-visible')) e.stopPropagation()
      }, true)
    }
    if (kind === 'L7') {
      // 每一格連結格塞一個 javascript: 連結
      for (const c of document.querySelectorAll('[data-column-id="url"]')) {
        const a = document.createElement('a'); a.setAttribute('href', 'javascript:void 0'); a.textContent = '·'; c.appendChild(a)
      }
    }
  }, [kind, LINK_COLS])
}

// ── 頁面端量測 ─────────────────────────────────────────────────────────────────────────────
/** 第 r 列、欄 colId 的格 id */
const cellIdAt = (r, colId) => page.evaluate(([r, colId]) => {
  // 有釘選欄時同一列在左 / 中 / 右三個面板各一份 DOM 列 —— 直接找「那一列裡那一欄的格」,不先挑某一份列
  const cell = document.querySelector(`[role="row"][data-row-index="${r}"] [data-column-id="${CSS.escape(colId)}"][data-cell-id]`)
  return cell?.getAttribute('data-cell-id') ?? null
}, [r, colId])

/** 連結格的幾何:格、連結盒、畫出來的文字、鉛筆。
 *  **先滑過這一格(左內距那一點)再量**:BL-221(2026-12-03)起鉛筆收起時寬 0、不佔位,收起時量到的鉛筆是被裁掉、
 *  疊在格右緣外側的那一顆;出現時網址讓位、鉛筆才在真正的位置 —— 使用者也是滑過、看到了才點(拿收起時的座標點 = 點空)。 */
const linkCellGeo = async (cellId) => {
  const at = await page.evaluate((cellId) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(cellId)}"]`)
    if (!cell) return null
    cell.scrollIntoView({ block: 'nearest', inline: 'center' })
    const b = cell.getBoundingClientRect()
    return { x: b.x + 4, y: b.y + b.height / 2 }
  }, cellId)
  if (at) { await page.mouse.move(at.x, at.y); await settle() }
  return linkCellGeoNow(cellId)
}
const linkCellGeoNow = (cellId) => page.evaluate((cellId) => {
  const cell = document.querySelector(`[data-cell-id="${CSS.escape(cellId)}"]`)
  if (!cell) return null
  cell.scrollIntoView({ block: 'nearest', inline: 'center' })
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom } }
  const a = cell.querySelector('a[href]')
  // 「畫出來的網址文字」= 文字節點的字形範圍(連結裡的 TruncatedText 是 display:block 的 span —— 選整個連結內容會量到盒子寬,不是字寬)
  let text = null
  if (a) {
    const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT)
    let l = Infinity, t = Infinity, rr = -Infinity, bb = -Infinity
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue
      const range = document.createRange(); range.selectNodeContents(n)
      const b = range.getBoundingClientRect()
      l = Math.min(l, b.left); t = Math.min(t, b.top); rr = Math.max(rr, b.right); bb = Math.max(bb, b.bottom)
    }
    if (Number.isFinite(l)) text = { x: l, y: t, w: rr - l, h: bb - t, r: rr, b: bb }
  }
  const pencil = cell.querySelector('[data-link-edit-entry] button') ?? cell.querySelector('button[aria-label="編輯連結"]')
  return { cell: rect(cell), anchor: a ? rect(a) : null, text, pencil: pencil ? rect(pencil) : null, href: a?.getAttribute('href') ?? null }
}, cellId)

const editorCount = () => page.evaluate(() => {
  const root = document.querySelector('[data-data-table-outer]')
  return (root?.querySelectorAll('[data-field-mode="edit"]').length ?? 0) + document.querySelectorAll('[data-active-editor-host] input, [data-active-editor-host] [data-field-mode="edit"]').length
})
const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
/** 點一下,回報「開了幾個分頁」(target=_blank)與之後的狀態 */
async function clickAt(x, y) {
  const pagesBefore = context.pages().length
  const popup = context.waitForEvent('page', { timeout: 1200 }).catch(() => null)
  await page.mouse.click(x, y)
  const opened = await popup
  if (opened) await opened.close().catch(() => {})
  await settle()
  return { link: opened ? 1 : 0, pagesBefore }
}
/** 滑到 (x, y):scope 裡有沒有連結正被滑過而且出底線 */
const underlineAt = async (x, y, scopeSel) => {
  await page.mouse.move(x, y); await settle()
  return page.evaluate((scopeSel) => [...document.querySelectorAll(`${scopeSel} a[href]`)].some((a) => a.matches(':hover') && getComputedStyle(a).textDecorationLine.includes('underline')), scopeSel)
}
/** (x, y) 命中的東西:是不是 scope 裡的連結、游標 */
const hitAt = (x, y) => page.evaluate(({ x, y }) => {
  const h = document.elementFromPoint(x, y)
  return { onLink: !!h?.closest('a[href]'), cursor: h ? getComputedStyle(h).cursor : null }
}, { x, y })
const RNAME = { text: '網址文字', blank: '文字右邊空白', padding: '內距', pencil: '鉛筆' }

// ── L1:連結的可點範圍 = 文字寬 ───────────────────────────────────────────────────────────────
function anchorReport() {
  const out = []
  for (const a of document.querySelectorAll('a[href]')) {
    const b = a.getBoundingClientRect()
    if (b.width === 0 || b.height === 0) continue
    // 文字節點的字形範圍(見 linkCellGeo 的說明:TruncatedText 是 block span,選整個連結內容量到的是盒子寬)
    const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT)
    let l = Infinity, r = -Infinity
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue
      const range = document.createRange(); range.selectNodeContents(n)
      const g = range.getBoundingClientRect(); l = Math.min(l, g.left); r = Math.max(r, g.right)
    }
    const t = { width: Number.isFinite(l) ? r - l : 0 }
    const where = a.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? a.closest('[data-field-mode]')?.getAttribute('data-field-mode') ?? 'bare-view'
    out.push({ where, href: a.getAttribute('href') ?? '', text: (a.textContent || '').trim().slice(0, 30), anchorW: +b.width.toFixed(2), textW: +t.width.toFixed(2) })
  }
  return out
}
for (const [label, url, waitFor] of [
  ['LinkInput 基本用法(編輯模式的連結狀態)', LI('default'), 'a[href]'],
  ['LinkInput 四模式(edit / view / readonly)', LI('modes'), 'a[href]'],
  ['LinkInput 自訂顯示文字(檢視模式 + label)', LI('custom-label'), 'a[href]'],
  ['表格:' + TABLES.normal.label, TABLES.normal.url, '[data-column-id="url"] a[href]'],
  ['表格:' + TABLES.roadmap.label, TABLES.roadmap.url, '[data-column-id="spec"] a[href]'],
  ['表格:' + TABLES.sheet.label, TABLES.sheet.url, '[data-column-id="url"] a[href]'],
]) {
  currentBreak = 'L1'
  if (!(await open(url, waitFor))) continue
  const rows = (await page.evaluate(anchorReport)).filter((r) => /^https?:/i.test(r.href))
  if (rows.length === 0) { instrument(`L1 ${label}`, '找不到任何連結'); continue }
  const bad = rows.filter((r) => r.anchorW > r.textW + 1)
  check('L1', `${label}:${rows.length} 個連結,可點範圍 ≤ 畫出來的文字寬 + 1px`, bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 4)) : '')
  // 就地編輯範例:連結欄各列顯示的網址不同(2026-10-21 r1b DT-07:修前四列都顯示 shop.example.com —— 這一欄等於什麼都沒說)
  if (url === TABLES.normal.url) {
    const texts = rows.filter((r) => /:url$/.test(r.where)).map((r) => r.text)
    check('L1', `${label}:連結欄各列顯示的網址不同(真實資料,不是同一個主機名)`, texts.length >= 2 && new Set(texts).size === texts.length, JSON.stringify(texts), { control: true })
  }
}

// ── L2:四個點擊區 × 兩種模式 ─────────────────────────────────────────────────────────────────
/** 在 cellId 裡挑四個點;挑不到 = 儀器失效 */
function regionPoints(g) {
  if (!g?.text || !g.pencil) return null
  const midY = g.cell.y + g.cell.h / 2
  const blankLeft = g.text.r + 2, blankRight = g.pencil.x - 2
  if (blankRight - blankLeft < 6) return null
  if (g.text.x - g.cell.x < 8) return null
  return {
    text: { x: g.text.x + Math.min(g.text.w / 2, 18), y: g.text.y + g.text.h / 2 },
    blank: { x: (blankLeft + blankRight) / 2, y: midY },
    padding: { x: g.cell.x + 4, y: midY },
    pencil: { x: g.pencil.x + g.pencil.w / 2, y: g.pencil.y + g.pencil.h / 2 },
  }
}
async function prepTable(key) {
  const t = TABLES[key]
  if (!(await open(t.url, `[data-column-id="${t.col}"] a[href]`))) return null
  // 文字最短、空白最寬的那一列(看得到「文字右邊空白」)
  for (let r = 0; r < 6; r++) {
    const id = await cellIdAt(r, t.col)
    if (!id) continue
    const g = await linkCellGeo(id)
    const pts = regionPoints(g)
    if (pts) return { id, row: r, g, pts }
  }
  instrument(`L2 ${t.label}`, '前 6 列找不到「網址文字右邊有空白、左邊有內距、有鉛筆」的連結格')
  return null
}
const outlineAround = (cellId) => page.evaluate((cellId) => {
  const cell = document.querySelector(`[data-cell-id="${CSS.escape(cellId)}"]`)
  const cb = cell.getBoundingClientRect()
  const drawn = (el) => { const cs = getComputedStyle(el); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1 && cs.outlineColor !== 'rgba(0, 0, 0, 0)' && cs.outlineColor !== 'transparent' }
  if (drawn(cell)) return 'cell'
  for (const el of document.querySelectorAll('[aria-hidden] div')) {
    const b = el.getBoundingClientRect()
    if (Math.abs(b.x - cb.x) < 1.5 && Math.abs(b.y - cb.y) < 1.5 && Math.abs(b.width - cb.width) < 1.5 && Math.abs(b.height - cb.height) < 1.5 && drawn(el)) return 'overlay'
  }
  return null
}, cellId)

// ①乙(2026-11-06 user「照①乙②b」):可編輯的網址格,格裡鉛筆以外都開連結,鉛筆 = 滑鼠唯一的編輯入口;
// 滑過格裡文字以外 = 網址底線 + 手形 + 淺框(淺框 = 這格可以編輯,2026-11-10 user「…這樣不是跟輸入框一致？」;
// data-table.spec.md「Navigate-valued cell 通用類別」第 1 條、試算表段「滑過樣式」)。
// --selftest 'L2' 破法 = 收起延伸區(= 修前:只有網址文字是連結)→ 空白 / 內距 / 滑過那幾列必紅;網址文字、鉛筆是對照列。
currentBreak = 'L2'
for (const key of ['normal', 'roadmap']) {
  const label = TABLES[key].label
  for (const region of ['text', 'blank', 'padding', 'pencil']) {
    const p = await prepTable(key)
    if (!p) break
    const pt = p.pts[region]
    if (region === 'pencil') { await page.mouse.move(p.pts.blank.x, p.pts.blank.y); await settle() }
    const r = await clickAt(pt.x, pt.y)
    const editors = await editorCount()
    const want = region === 'pencil' ? { link: 0, editor: 1 } : { link: 1, editor: 0 }
    check('L2', `${label} 點「${RNAME[region]}」→ ${want.link ? '開連結、不進編輯' : '進編輯、不開連結'}`,
      r.link === want.link && (editors > 0 ? 1 : 0) === want.editor, `開分頁 ${r.link}、編輯器 ${editors}`,
      { control: region === 'text' || region === 'pencil' })
  }
  const p = await prepTable(key)
  if (p) {
    const under = await underlineAt(p.pts.blank.x, p.pts.blank.y, `[data-cell-id="${p.id}"]`)
    const hit = await hitAt(p.pts.blank.x, p.pts.blank.y)
    const ring = await outlineAround(p.id)
    check('L2', `${label} 滑過能編輯的連結格空白處 → 網址出底線 + 手形 + 淺框(淺框 = 可以編輯)`, under && hit.onLink && hit.cursor === 'pointer' && ring !== null, `底線 ${under}、命中連結 ${hit.onLink}、游標 ${hit.cursor}、框 ${ring ?? '無'}`)
  }
}

// 試算表模式
{
  const label = TABLES.sheet.label
  for (const region of ['text', 'blank', 'padding', 'pencil']) {
    const p = await prepTable('sheet')
    if (!p) break
    // 起點:格游標先放在同列 Product 格,目標格「本來不是選取格」
    const startId = await cellIdAt(p.row, 'name')
    const sg = await page.evaluate((id) => { const b = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }, startId)
    await page.mouse.click(sg.x, sg.y); await settle()
    if ((await cursorOf()) !== startId) { instrument(`L2 ${label}`, `起點格游標沒到 ${startId}`); continue }
    const pt = p.pts[region]
    const first = await clickAt(pt.x, pt.y)
    const e1 = await editorCount()
    const c1 = await cursorOf()
    const rname = RNAME[region]
    if (region === 'text') {
      check('L2', `${label} 點「${rname}」→ 開連結、格游標移過來、不進編輯`, first.link === 1 && e1 === 0 && c1 === p.id, `開分頁 ${first.link}、編輯器 ${e1}、游標 ${c1}`, { control: true })
    } else if (region === 'pencil') {
      check('L2', `${label} 點「${rname}」→ 一下進編輯、不開連結`, first.link === 0 && e1 > 0, `開分頁 ${first.link}、編輯器 ${e1}`, { control: true })
    } else {
      // 第一下只選格:不論能不能編輯都不變(決策頁「試算表模式不論選哪個,點空白第一下都只選格、不開分頁」)→ 對照列
      check('L2', `${label} 第一下點「${rname}」→ 只選格(不開連結、不進編輯)`, first.link === 0 && e1 === 0 && c1 === p.id, `開分頁 ${first.link}、編輯器 ${e1}、游標 ${c1}`, { control: true })
      const under = region === 'blank' ? await underlineAt(pt.x, pt.y, `[data-cell-id="${p.id}"]`) : true
      const second = await clickAt(pt.x, pt.y)
      const e2 = await editorCount()
      check('L2', `${label} 格選中後${region === 'blank' ? '滑過空白出底線、' : ''}第二下點「${rname}」→ 開連結、不進編輯(①乙:鉛筆是滑鼠唯一的編輯入口)`, under && second.link === 1 && e2 === 0, `底線 ${under}、開分頁 ${second.link}、編輯器 ${e2}`)
    }
  }
  // 已選的連結格,點網址文字:開連結、不進編輯
  const p = await prepTable('sheet')
  if (p) {
    await clickAt(p.pts.blank.x, p.pts.blank.y)
    const r = await clickAt(p.pts.text.x, p.pts.text.y)
    const e = await editorCount()
    check('L2', `${label} 格已選取時點「網址文字」→ 開連結、不進編輯`, r.link === 1 && e === 0, `開分頁 ${r.link}、編輯器 ${e}`, { control: true })
    // 選取中的格畫的是格游標框;換一列沒選取的連結格量滑過
    const other = await cellIdAt(p.row + 1, 'url')
    const og = other ? await linkCellGeo(other) : null
    const opts = og ? regionPoints(og) : null
    if (opts) {
      // 沒選中的格第一下只選格 → 滑過空白也不能像連結(滑過有變化的範圍 = 點擊範圍)→ 對照列
      const under2 = await underlineAt(opts.blank.x, opts.blank.y, `[data-cell-id="${other}"]`)
      const ring2 = await outlineAround(other)
      check('L2', `${label} 滑過(沒選取的)連結格空白 → 沒有底線(第一下只選格)`, !under2, `底線 ${under2}`, { control: true })
      // 但這格可以編輯 → 出淺框(試算表浮層畫;同其他可編輯格,2026-11-10)
      check('L2', `${label} 滑過(沒選取、能編輯的)連結格 → 出淺框(淺框 = 可以編輯)`, ring2 !== null, `框 = ${ring2 ?? '無'}`)
    } else instrument(`L2 ${label} 滑過`, `找不到第 ${p.row + 1} 列有空白的連結格`)
  }
}

// ── L3:試算表格內鍵盤 ────────────────────────────────────────────────────────────────────────
{
  const label = '試算表模式'
  currentBreak = 'L3'
  if (await open(TABLES.sheet.url, '[data-column-id="url"] a[href]')) {
    const desc = () => page.evaluate(() => {
      const a = document.activeElement
      const cell = a?.closest?.('[data-cell-id]')
      return { tag: a?.tagName?.toLowerCase() ?? null, role: a?.getAttribute?.('role') ?? null, aria: a?.getAttribute?.('aria-label') ?? null, href: a?.getAttribute?.('href') ?? null,
        cell: cell?.getAttribute('data-cell-id') ?? null, root: a?.matches?.('[data-data-table-outer]') ?? false, checked: document.activeElement?.getAttribute?.('aria-checked') ?? null }
    })
    const startId = await cellIdAt(0, 'name')
    const urlId = await cellIdAt(0, 'url')
    const boolId = await cellIdAt(1, 'inStock')
    const urlBelow = await cellIdAt(1, 'url')
    const sg = await page.evaluate((id) => { const b = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`).getBoundingClientRect(); return { x: b.x + 10, y: b.y + b.height / 2 } }, startId)
    await page.mouse.click(sg.x, sg.y); await settle()
    for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await settle() }
    const atUrl = await cursorOf()
    if (atUrl !== urlId) instrument(`L3 ${label}`, `方向鍵走不到連結格(停在 ${atUrl},應 ${urlId})`)
    else {
      await page.keyboard.press('Enter'); await focusSettle()
      const d1 = await desc()
      check('L3', `${label} 格游標在連結格按 Enter → 焦點進到格裡的連結(不進編輯)`, d1.tag === 'a' && d1.cell === urlId && (await editorCount()) === 0, JSON.stringify(d1))
      await page.keyboard.press('Tab'); await focusSettle()
      const d2 = await desc()
      check('L3', `${label} 再按 Tab → 同一格的鉛筆`, d2.tag === 'button' && d2.cell === urlId && d2.aria === '編輯連結', JSON.stringify(d2))
      await page.keyboard.press('F2'); await focusSettle(); await settle()
      const d3 = await desc()
      check('L3', `${label} 再按 F2 → 回到格導覽(焦點在表格根節點、格游標停在連結格)`, d3.root && (await cursorOf()) === urlId, `${JSON.stringify(d3)} 游標 ${await cursorOf()}`)
      await page.keyboard.press('F2'); await focusSettle()
      const d4 = await desc()
      check('L3', `${label} 格游標在連結格按 F2 → 焦點進到格裡的連結`, d4.tag === 'a' && d4.cell === urlId, JSON.stringify(d4))
      await page.keyboard.press('Escape'); await focusSettle(); await settle()
      const d5 = await desc()
      check('L3', `${label} 在連結上按 Esc → 回到格導覽(格游標不清掉)`, d5.root && (await cursorOf()) === urlId, `${JSON.stringify(d5)} 游標 ${await cursorOf()}`)
      await page.keyboard.press('ArrowDown'); await settle()
      check('L3', `${label} 回到格導覽後 ↓ 從原格往下走`, (await cursorOf()) === urlBelow, `游標 ${await cursorOf()}(應 ${urlBelow})`)
      // 開關格那一段自己重新起手(點第 1 列 Product → → → 到 In),不吃上一段留下的狀態
      const sg2 = await page.evaluate((id) => { const b = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`).getBoundingClientRect(); return { x: b.x + 10, y: b.y + b.height / 2 } }, await cellIdAt(1, 'name'))
      await page.mouse.click(sg2.x, sg2.y); await settle()
      for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await settle() }
      if ((await cursorOf()) !== boolId) instrument(`L3 ${label}`, `方向鍵走不到開關格(停在 ${await cursorOf()},應 ${boolId})`)
      else {
        await page.keyboard.press('Enter'); await focusSettle()
        const b1 = await desc()
        check('L3', `${label} 格游標在開關格按 Enter → 焦點進到勾選框`, b1.role === 'checkbox' && b1.cell === boolId, JSON.stringify(b1))
        const before = b1.checked
        await page.keyboard.press(' '); await settle()
        const b2 = await desc()
        check('L3', `${label} 焦點在勾選框上按 Space → 勾選框自己切換(值改了、焦點還在)`, b2.role === 'checkbox' && b2.checked !== before, `${before} → ${b2.checked}`)
        await page.keyboard.press('Escape'); await focusSettle(); await settle()
        const b3 = await desc()
        check('L3', `${label} 在勾選框上按 Esc → 回到格導覽、格游標停在開關格`, b3.root && (await cursorOf()) === boolId, `${JSON.stringify(b3)} 游標 ${await cursorOf()}`)
      }
    }
  }
}

// ── L4:一般模式編輯結束後的焦點 ─────────────────────────────────────────────────────────────
{
  const label = '一般模式'
  const focusInfo = () => page.evaluate(() => {
    const a = document.activeElement
    return { body: !a || a === document.body, cell: a?.getAttribute?.('data-cell-id') ?? null, inCell: a?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null, aria: a?.getAttribute?.('aria-label') ?? null, tag: a?.tagName?.toLowerCase() ?? null }
  })
  const clickCell = async (id, dx = 0.5) => {
    const b = await page.evaluate((id) => { const el = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`); el.scrollIntoView({ block: 'nearest', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, id)
    await page.mouse.click(b.x + b.w * dx, b.y + b.h / 2); await settle()
  }
  // --selftest 的破法:結算之後把焦點丟回 body(= 修前);只打 L4 前四列,失焦那一列是對照列
  const finish = async () => { await focusSettle(); await settle(); if (SELFTEST) await page.evaluate(() => document.activeElement?.blur?.()) }
  currentBreak = null
  for (const [what, key, colId, how] of [
    ['文字格 Enter 存檔', 'Enter', 'name', 'type'],
    ['文字格 Esc 取消', 'Escape', 'qty', 'type'],
    ['選單格選值', 'Enter', 'category', 'menu'],
  ]) {
    if (!(await open(TABLES.normal.url, '[data-column-id="url"] a[href]'))) break
    const id = await cellIdAt(0, colId)
    await clickCell(id)
    if ((await editorCount()) === 0) { instrument(`L4 ${label} ${what}`, `點 ${id} 沒有進編輯`); continue }
    if (how === 'type') { await page.keyboard.type('9'); await page.keyboard.press(key) } else { await page.keyboard.press('ArrowDown'); await page.keyboard.press(key) }
    await finish()
    const f = await focusInfo()
    check('L4', `${label} ${what} → 焦點回到那一格(不掉到 body)`, f.cell === id, JSON.stringify(f))
  }
  // 連結格:點空白處進編輯 → Enter → 鉛筆
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const id = await cellIdAt(0, 'url')
    const g = await linkCellGeo(id)
    const pts = regionPoints(g)
    if (!pts) instrument(`L4 ${label} 連結格`, '挑不到連結格的點擊區')
    else {
      await clickAt(pts.pencil.x, pts.pencil.y)
      if ((await editorCount()) === 0) instrument(`L4 ${label} 連結格`, '按鉛筆沒有進編輯')
      else {
        await page.keyboard.press('Enter'); await finish()
        const f = await focusInfo()
        check('L4', `${label} 連結格 Enter 存檔 → 焦點回到那一格的鉛筆(同 LinkInput)`, f.inCell === id && f.tag === 'button' && f.aria === '編輯連結', JSON.stringify(f))
      }
    }
  }
  // 失焦結算:點頁面空白處 → 不搶回焦點
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const id = await cellIdAt(0, 'name')
    await clickCell(id)
    await page.keyboard.type('x')
    const bg = await page.evaluate(() => { const r = document.querySelector('[data-data-table-outer]').getBoundingClientRect(); return { x: Math.min(window.innerWidth - 4, r.right + 20), y: Math.min(window.innerHeight - 4, r.bottom + 20) } })
    await page.mouse.click(bg.x, bg.y)
    await focusSettle(); await settle()
    const f = await focusInfo()
    const committed = await page.evaluate((id) => (document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)?.textContent ?? '').includes('x'), id)
    if (!committed) instrument(`L4 ${label} 失焦結算`, '點空白處後沒有結算(量不到「不搶焦點」)')
    else check('L4', `${label} 點頁面空白處失焦結算 → 焦點不被搶回那一格`, f.cell !== id && f.inCell !== id, JSON.stringify(f), { control: true })
  }
}

// ── L4 鍵盤:一般模式可編輯格是 Tab 停靠點、Enter / F2 進編輯(2026-10-21,r1b NEW-2 複驗缺陷 4)───────────────
// 規格:data-table.spec.md「Keyboard 行為」Enter / F2(一般模式)那一條;實作 data-table.tsx 的 `cellIsTabStop` 與它的 onKeyDown。
// 這條行為 2026-07-14 起就有(修前建置也綠),所以「會紅」由 --selftest 證明:拿掉停靠 + 攔下格上的 Enter / F2 → 前三列必紅,唯讀格那一列是對照列
{
  const label = '一般模式'
  currentBreak = 'L4k'
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const nameId = await cellIdAt(0, 'name')
    const qtyId = await cellIdAt(0, 'qty')
    const skuId = await cellIdAt(0, 'sku')
    const active = () => page.evaluate(() => {
      const a = document.activeElement
      return { body: !a || a === document.body, cell: a?.getAttribute?.('data-cell-id') ?? null, inCell: a?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null, inHost: !!a?.closest?.('[data-active-editor-host]'), tag: a?.tagName?.toLowerCase() ?? null }
    })
    /** 鍵盤模式下把焦點放到某一格(程式化 focus 前先按一下 Shift,:focus-visible 才成立;tabindex -1 的格也聚焦得到,所以破法不會讓這一步失效) */
    const focusCell = async (id) => {
      await page.keyboard.press('Shift')
      const ok = await page.evaluate((id) => { const el = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`); if (!el || !el.hasAttribute('tabindex')) return false; el.scrollIntoView({ block: 'nearest', inline: 'center' }); el.focus(); return document.activeElement === el }, id)
      await focusSettle(); await settle()
      return ok
    }
    if (!nameId || !qtyId || !skuId) instrument(`L4 ${label} 鍵盤`, `找不到 Product / Qty / SKU 格(${nameId} / ${qtyId} / ${skuId})`)
    else if (!(await focusCell(nameId))) instrument(`L4 ${label} 鍵盤`, `${nameId} 聚焦不到(沒有 tabindex)`)
    else {
      await page.keyboard.press('Tab'); await focusSettle(); await settle()
      const t = await active()
      check('L4', `${label} 可編輯格是 Tab 停靠點:Product → Tab → Qty 那一格本身`, t.cell === qtyId, JSON.stringify(t))
      const skuStop = await page.evaluate((id) => document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)?.getAttribute('tabindex'), skuId)
      check('L4', `${label} 唯讀格(SKU)不是停靠點`, skuStop == null, `tabindex=${skuStop}`, { control: true })
      for (const key of ['Enter', 'F2']) {
        if (!(await focusCell(qtyId))) { instrument(`L4 ${label} 鍵盤 ${key}`, `${qtyId} 聚焦不到`); continue }
        await page.keyboard.press(key); await settle()
        const opened = await editorCount()
        const e = await active()
        check('L4', `${label} 焦點在可編輯格上按 ${key} → 進編輯(焦點在那一格的編輯器裡)`, opened === 1 && !e.body && e.cell !== qtyId && (e.inCell === qtyId || e.inHost), `編輯器 ${opened} 個 / ${JSON.stringify(e)}`)
        if (opened > 0) {
          await page.keyboard.press('Escape'); await focusSettle(); await settle()
          const f = await active()
          check('L4', `${label} ${key} 進的編輯按 Esc 取消 → 焦點回到那一格`, f.cell === qtyId, JSON.stringify(f))
        }
      }
    }
  }
}

// ── L5:每一種格的編輯器都有名字 = 欄標題 ─────────────────────────────────────────────────────
{
  const nameOf = (id) => page.evaluate((id) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
    const host = document.querySelector('[data-active-editor-host]')
    const scope = cell?.querySelector('[data-field-mode="edit"], input, textarea, [role="checkbox"]') ? cell : host
    const ctl = scope?.querySelector('input:not([type="hidden"]), textarea, [role="combobox"], [role="spinbutton"], [role="checkbox"], [aria-haspopup]')
    if (!ctl) return { found: false }
    const by = ctl.getAttribute('aria-labelledby')
    const name = ctl.getAttribute('aria-label') || (by ? by.split(/\s+/).map((x) => document.getElementById(x)?.textContent?.trim() ?? '').join(' ').trim() : '')
    return { found: true, name, tag: ctl.tagName.toLowerCase(), role: ctl.getAttribute('role') }
  }, id)
  // 欄標題 = 業務名稱(2026-10-21 r1b DT-07:修前寫成「Product (string)」,讀屏把型別一起念出來;型別說明移到 story 的 docs 描述)
  const COLS = [
    ['name', 'Product'], ['qty', 'Qty'], ['category', 'Category'], ['stock', 'Stock'],
    ['tags', 'Tags'], ['owner', 'Owner'], ['reviewers', 'Reviewers'], ['inStock', 'Available'],
    ['url', 'Supplier'], ['price', 'Price'], ['releaseDate', 'Release'], ['reminderTime', 'Reminder'],
  ]
  currentBreak = 'L5'
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const results = []
    for (const [colId, header] of COLS) {
      const id = await cellIdAt(0, colId)
      if (!id) { results.push({ colId, problem: '找不到格' }); continue }
      if (colId !== 'inStock') {
        const g = await page.evaluate((id) => { const el = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`); el.scrollIntoView({ block: 'nearest', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, id)
        // 連結格經鉛筆進編輯(名字跟點擊區無關;點擊區由 L2 量);其他格點中間
        if (colId === 'url') {
          await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2); await settle()
          const pb = await page.evaluate((id) => { const b = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`).querySelector('[data-link-edit-entry] button, button[aria-label="編輯連結"]')?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null }, id)
          if (pb) await page.mouse.click(pb.x, pb.y)
        } else await page.mouse.click(g.x + g.w / 2, g.y + g.h / 2)
        await settle()
        if ((await editorCount()) === 0) { results.push({ colId, problem: '點格沒有進編輯' }); continue }
      }
      const n = await nameOf(id)
      results.push({ colId, header, ...n })
      if (colId !== 'inStock') {
        await page.keyboard.press('Escape'); await settle()
        if ((await editorCount()) > 0) { await page.keyboard.press('Escape'); await settle() }
      }
    }
    const instrumentRows = results.filter((r) => r.problem || !r.found)
    if (instrumentRows.length) instrument('L5 編輯器名字', JSON.stringify(instrumentRows))
    const bad = results.filter((r) => r.found && r.name !== r.header)
    check('L5', `就地編輯 ${results.length} 種格的編輯器名字 = 欄標題`, bad.length === 0, bad.length ? JSON.stringify(bad.map((r) => ({ col: r.colId, name: r.name, want: r.header }))) : '')
    const typed = results.filter((r) => r.found && /\((?:string|number|boolean|currency|select|multiSelect|person|multiPerson|date|time|url)\)/.test(r.name))
    check('L5', '編輯器名字(= 欄標題)不帶型別註記', typed.length === 0, typed.length ? JSON.stringify(typed.map((r) => r.name)) : '', { control: true })
  }
}

// ── L6:鉛筆 = Button text xs(24、無框)──────────────────────────────────────────────────────────
// 「無框」量的是看得到的框:Button 每個 variant 都有 1px `border-transparent` 佔位(button.tsx 基底),tertiary 才把框色換成 border-border;
// 所以比框色是不是透明,不比框寬(框寬 0 在 Button 上永遠不成立,那樣量 = 對照組也綠不了)
const TRANSPARENT = /rgba\(0, 0, 0, 0\)|transparent/
{
  currentBreak = 'L6'
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const id = await cellIdAt(0, 'url')
    const g = await linkCellGeo(id)
    await page.mouse.move(g.cell.x + g.cell.w / 2, g.cell.y + g.cell.h / 2); await settle()
    const look = await page.evaluate((id) => {
      const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
      const btn = cell.querySelector('[data-link-edit-entry] button') ?? cell.querySelector('button[aria-label="編輯連結"]')
      if (!btn) return null
      const cs = getComputedStyle(btn); const b = btn.getBoundingClientRect()
      const op = parseFloat(getComputedStyle(btn.parentElement).opacity) * parseFloat(cs.opacity)
      return { w: b.width, h: b.height, borderColor: cs.borderTopColor, bg: cs.backgroundColor, opacity: op, inEntry: !!btn.closest('[data-link-edit-entry]') }
    }, id)
    if (!look) instrument('L6', '找不到表格連結格的鉛筆')
    else check('L6', '表格連結格的鉛筆 = Button text xs(24×24、框與底都透明,滑過格時看得到,由 LinkInput 的編輯入口槽畫)', look.w === 24 && look.h === 24 && TRANSPARENT.test(look.borderColor) && TRANSPARENT.test(look.bg) && look.opacity > 0.99 && look.inEntry, JSON.stringify(look))
  }
}

// ── L7:不合法的網址存進去 → 一般文字、沒有 javascript: 的 href ─────────────────────────────────
{
  currentBreak = 'L7'
  for (const [row, value] of [[1, 'javascript:alert(1)'], [2, 'ops@example.com']]) {
    if (!(await open(TABLES.normal.url, '[data-column-id="url"] a[href]'))) break
    const id = await cellIdAt(row, 'url')
    const g = await linkCellGeo(id)
    const pts = regionPoints(g)
    if (!pts) { instrument(`L7 ${value}`, '挑不到鉛筆'); continue }
    await clickAt(pts.pencil.x, pts.pencil.y)
    if ((await editorCount()) === 0) { instrument(`L7 ${value}`, '按鉛筆沒有進編輯'); continue }
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(value)
    await page.keyboard.press('Enter'); await settle()
    const r = await page.evaluate(([id, value]) => {
      const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
      return { shown: (cell?.textContent ?? '').includes(value), anchors: [...(cell?.querySelectorAll('a[href]') ?? [])].filter((a) => a.textContent !== '·').length,
        jsHrefs: [...document.querySelectorAll('a[href]')].filter((a) => /^\s*javascript:/i.test(a.getAttribute('href') ?? '')).length }
    }, [id, value])
    if (!r.shown && r.anchors === 0) instrument(`L7 ${value}`, `存檔後格裡既沒有連結、也沒有顯示這串字(${JSON.stringify(r)})`)
    else check('L7', `存進「${value}」→ 格裡是一般文字(顯示這串字、沒有連結),整頁沒有 javascript: 的 href`, r.shown && r.anchors === 0 && r.jsHrefs === 0, JSON.stringify(r))
  }
}

// ── L8:焦點框四邊真的畫出來(截圖比對)───────────────────────────────────────────────────────────
/** 同一個元素截兩張圖(有框 / 把框強制關掉),逐邊量框那一圈有多少像素變了;四邊各 ≥ 50% 才算畫出來 */
async function paintedRing(handle) {
  const g = await handle.evaluate((el) => {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: parseFloat(cs.outlineWidth) || 0, off: parseFloat(cs.outlineOffset) || 0, style: cs.outlineStyle, fv: el.matches(':focus-visible'), tag: el.tagName.toLowerCase() }
  })
  if (!g.fv) return { instrument: `${g.tag} 沒有 :focus-visible(量不到鍵盤焦點框)` }
  if (g.style === 'none' || g.w === 0) return { sides: 0, painted: {}, outline: 'none' }
  await settle()
  const out = g.off + g.w
  const ring = { l: g.l - out, t: g.t - out, r: g.r + out, b: g.b + out }
  const vp = page.viewportSize()
  const clip = { x: Math.max(0, Math.floor(ring.l - 4)), y: Math.max(0, Math.floor(ring.t - 4)) }
  clip.width = Math.min(vp.width, Math.ceil(ring.r + 4)) - clip.x; clip.height = Math.min(vp.height, Math.ceil(ring.b + 4)) - clip.y
  const a = PNG.sync.read(await page.screenshot({ clip }))
  await handle.evaluate((el) => { el.dataset.l8Prev = el.style.getPropertyValue('outline'); el.style.setProperty('outline', 'none', 'important') })
  const b = PNG.sync.read(await page.screenshot({ clip }))
  await handle.evaluate((el) => { el.style.removeProperty('outline'); if (el.dataset.l8Prev) el.style.setProperty('outline', el.dataset.l8Prev); delete el.dataset.l8Prev })
  const W = a.width, H = a.height, w = Math.max(1, Math.round(g.w))
  const L = Math.round(ring.l - clip.x), R = Math.round(ring.r - clip.x), T = Math.round(ring.t - clip.y), B = Math.round(ring.b - clip.y)
  const changed = (x, y) => { const i = (y * W + x) * 4; return Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60 }
  const strip = (x0, x1, y0, y1) => { let n = 0, c = 0; for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { n++; if (changed(x, y)) c++ } return n ? c / n : 0 }
  const painted = { top: strip(L + w, R - w, T, T + w), bottom: strip(L + w, R - w, B - w, B), left: strip(L, L + w, T + w, B - w), right: strip(R - w, R, T + w, B - w) }
  const sides = Object.values(painted).filter((v) => v >= 0.5).length
  return { sides, painted: Object.fromEntries(Object.entries(painted).map(([k, v]) => [k, +v.toFixed(2)])), outline: `${g.style} ${g.w}px offset ${g.off}px` }
}
const activeHandle = () => page.evaluateHandle(() => document.activeElement)
/** 先送一個鍵盤事件再程式聚焦:瀏覽器把它當成鍵盤來的焦點(:focus-visible),跟使用者 Tab 過去一樣畫框 */
const keyboardFocus = async (selector) => {
  await page.keyboard.press('Shift')
  return page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return false; el.focus(); return document.activeElement === el }, selector)
}
async function ringCheck(group, label, { control = false } = {}) {
  const r = await paintedRing(await activeHandle())
  if (r.instrument) { instrument(`${group} ${label}`, r.instrument); return null }
  check(group, `${label}:焦點框四邊都畫出來`, r.sides === 4, `${r.sides}/4 ${JSON.stringify(r.painted)} ${r.outline}`, { control })
  return r
}
{
  currentBreak = 'L8'
  const focusDesc = () => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName?.toLowerCase(), cell: a?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null, aria: a?.getAttribute?.('aria-label') ?? null } })
  // (a) 一般模式:從同一列的勾選框 Tab 到連結
  if (await open(TABLES.normal.url, '[data-column-id="url"] a[href]')) {
    const boolId = await cellIdAt(1, 'inStock'); const urlId = await cellIdAt(1, 'url')
    await page.mouse.move(2, 2)
    if (!(await keyboardFocus(`[data-cell-id="${boolId}"] [role="checkbox"]`))) instrument('L8 一般模式', `聚焦不到 ${boolId} 的勾選框`)
    else {
      await page.keyboard.press('Tab'); await focusSettle()
      const d = await focusDesc()
      if (d.tag !== 'a' || d.cell !== urlId) instrument('L8 一般模式', `Tab 沒走到 ${urlId} 的連結(落在 ${JSON.stringify(d)})`)
      else {
        await ringCheck('L8', '一般模式 Tab 到表格連結格的連結')
        await page.keyboard.press('Tab'); await focusSettle()
        const p = await focusDesc()
        if (p.aria !== '編輯連結' || p.cell !== urlId) instrument('L8 一般模式', `再 Tab 沒走到同一格的鉛筆(落在 ${JSON.stringify(p)})`)
        else await ringCheck('L8', '一般模式同一格的鉛筆(對照列)', { control: true })
      }
    }
  }
  // (b) 試算表:點連結格空白處選格 → Enter 進到連結
  if (await open(TABLES.sheet.url, '[data-column-id="url"] a[href]')) {
    const p = await prepTable('sheet')
    if (p) {
      await clickAt(p.pts.blank.x, p.pts.blank.y); await page.mouse.move(2, 2)
      await page.keyboard.press('Enter'); await focusSettle()
      const d = await focusDesc()
      if (d.tag !== 'a' || d.cell !== p.id) instrument('L8 試算表', `Enter 之後焦點不在 ${p.id} 的連結(${JSON.stringify(d)})`)
      else await ringCheck('L8', '試算表 Enter 進到連結格的連結')
    }
  }
  // (c) LinkInput 唯讀 / 檢視的連結(展示「四模式」)
  if (await open(LI('modes'), 'a[href]')) {
    // 只量 story 畫出來的連結(Storybook 自己藏在頁面裡的說明連結寬 0,不算)
    const targets = await page.evaluate(() => [...document.querySelectorAll('#storybook-root a[href]')].filter((a) => a.getBoundingClientRect().width > 0).map((a, i) => {
      a.dataset.l8Target = String(i)
      const host = a.closest('[data-field-mode]')?.getAttribute('data-field-mode') ?? 'bare-view'
      return { i, host }
    }).filter((t) => t.host !== 'edit'))
    if (targets.length === 0) instrument('L8 LinkInput', '四模式裡找不到唯讀 / 檢視的連結')
    for (const t of targets) {
      await page.mouse.move(2, 2)
      if (!(await keyboardFocus(`a[data-l8-target="${t.i}"]`))) { instrument('L8 LinkInput', `聚焦不到第 ${t.i} 個連結`); continue }
      await focusSettle()
      await ringCheck('L8', `LinkInput「四模式」第 ${t.i + 1} 個連結(${t.host})`)
    }
  }
  // (d) 可拖的欄頭(展示「欄位拖曳重排」):每一欄都 Tab 過去
  if (await open(DT('column-reorder'), '[role="columnheader"]')) {
    await page.mouse.move(2, 2)
    await page.evaluate(() => document.body.focus())
    const seen = []
    for (let i = 0; i < 60 && seen.length < 12; i++) {
      await page.keyboard.press('Tab'); await focusSettle()
      const info = await page.evaluate(() => { const a = document.activeElement; return { role: a?.getAttribute?.('role'), rd: a?.getAttribute?.('aria-roledescription'), col: a?.getAttribute?.('data-column-id'), inTable: !!a?.closest?.('[data-data-table-outer]') } })
      if (!info.inTable && seen.length) break
      if (info.role === 'columnheader' && info.col && !seen.includes(info.col)) {
        seen.push(info.col)
        await ringCheck('L8', `可拖欄頭「${info.col}」`)
      }
    }
    if (seen.length < 2) instrument('L8 欄頭', `Tab 只走到 ${seen.length} 個可拖的欄頭`)
  }
}

// ── L9:試算表格內控件只有一個指示、格游標跟著焦點走 ────────────────────────────────────────────────
{
  currentBreak = 'L9'
  const frame = () => page.evaluate(() => {
    const f = document.querySelector('[data-selected-cell-id]')
    if (!f) return { id: null, visible: false }
    const cs = getComputedStyle(f); const r = f.getBoundingClientRect()
    return { id: f.getAttribute('data-selected-cell-id'), visible: cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 && cs.outlineStyle !== 'none' }
  })
  const focusCell = () => page.evaluate(() => { const a = document.activeElement; return { cell: a?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null, root: a?.matches?.('[data-data-table-outer]') ?? false, role: a?.getAttribute?.('role'), tag: a?.tagName?.toLowerCase() } })
  const cellPoint = (id, side) => page.evaluate(([id, side]) => { const el = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`); el.scrollIntoView({ block: 'nearest', inline: 'center' }); const b = el.getBoundingClientRect(); return { x: side === 'right' ? b.right - 6 : b.left + b.width / 2, y: b.top + b.height / 2 } }, [id, side])
  if (await open(TABLES.sheet.url, '[data-column-id="url"] a[href]')) {
    // (a) 開關格:點格的右側空白選格 → Enter → 焦點在勾選框
    const boolId = await cellIdAt(1, 'inStock')
    const bp = await cellPoint(boolId, 'right')
    await page.mouse.click(bp.x, bp.y); await settle(); await page.mouse.move(2, 2)
    await page.keyboard.press('Enter'); await focusSettle(); await settle()
    const fa = await focusCell(); const fra = await frame()
    if (fa.role !== 'checkbox' || fa.cell !== boolId) instrument('L9 開關格', `Enter 之後焦點不在 ${boolId} 的勾選框(${JSON.stringify(fa)})`)
    else {
      const ring = await paintedRing(await activeHandle())
      if (ring.instrument) instrument('L9 開關格', ring.instrument)
      else check('L9', '開關格 Enter → 只有勾選框的框(格游標框收起)', !fra.visible && ring.sides === 4, `格游標框 ${JSON.stringify(fra)};勾選框 ${ring.sides}/4`)
    }
  }
  if (await open(TABLES.sheet.url, '[data-column-id="url"] a[href]')) {
    // (b)(c) 連結格:Enter → 連結;Tab → 鉛筆;Tab → 下一個控件(下一列);Esc → 回格導覽
    const p = await prepTable('sheet')
    if (p) {
      await clickAt(p.pts.blank.x, p.pts.blank.y); await page.mouse.move(2, 2)
      await page.keyboard.press('Enter'); await focusSettle(); await settle()
      const f1 = await focusCell(); const fr1 = await frame()
      if (f1.tag !== 'a' || f1.cell !== p.id) instrument('L9 連結格', `Enter 之後焦點不在 ${p.id} 的連結(${JSON.stringify(f1)})`)
      else {
        check('L9', '連結格 Enter → 只有連結的框(格游標框收起)', !fr1.visible, `格游標框 ${JSON.stringify(fr1)}`)
        await page.keyboard.press('Tab'); await focusSettle(); await settle()
        const f2 = await focusCell(); const fr2 = await frame()
        check('L9', '再 Tab 到同一格的鉛筆 → 格游標仍是這一格、框仍收起', f2.cell === p.id && fr2.id === p.id && !fr2.visible, `焦點 ${JSON.stringify(f2)} 格游標 ${JSON.stringify(fr2)}`)
        await page.keyboard.press('Tab'); await focusSettle(); await settle()
        const f3 = await focusCell(); const fr3 = await frame()
        if (!f3.cell || f3.cell === p.id) instrument('L9 連結格', `再 Tab 沒有走到別一格的控件(${JSON.stringify(f3)})`)
        else {
          check('L9', 'Tab 走到別一格的控件 → 格游標跟過去(= 焦點所在的格)、框仍收起', fr3.id === f3.cell && !fr3.visible, `焦點在 ${f3.cell};格游標 ${JSON.stringify(fr3)}`)
          await page.keyboard.press('Escape'); await focusSettle(); await settle()
          const f4 = await focusCell(); const fr4 = await frame()
          // 對照列:Esc 用的是焦點所在那一格(修前就是這樣,破法不碰它)
          check('L9', '在那個控件上按 Esc → 回格導覽,格游標框在焦點剛剛所在的那一格回來', f4.root && fr4.id === f3.cell && fr4.visible, `焦點 ${JSON.stringify(f4)} 格游標 ${JSON.stringify(fr4)}`, { control: true })
        }
      }
    }
  }
  if (await open(TABLES.sheet.url, '[data-column-id="url"] a[href]')) {
    // (d) 對照列:滑鼠點勾選框 —— 控件不畫框(:focus-visible 不成立),格游標框照留,仍只有一個
    const boolId = await cellIdAt(0, 'inStock')
    const cp = await page.evaluate((id) => { const c = document.querySelector(`[data-cell-id="${CSS.escape(id)}"] [role="checkbox"]`); c.scrollIntoView({ block: 'nearest', inline: 'center' }); const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }, boolId)
    await page.mouse.click(cp.x, cp.y); await settle(); await focusSettle()
    const fd = await focusCell(); const frd = await frame()
    const fv = await page.evaluate(() => document.activeElement?.matches?.(':focus-visible') ?? false)
    check('L9', '滑鼠點勾選框 → 控件不畫框、格游標框照留(仍只有一個指示)', fd.cell === boolId && !fv && frd.visible && frd.id === boolId, `焦點 ${JSON.stringify(fd)} focus-visible=${fv} 格游標 ${JSON.stringify(frd)}`, { control: true })
  }
}

// ── L10:網址框裡鉛筆以外 = 開連結(2026-11-06 user「照①乙②b」)──────────────────────────────────────────
// link-input.spec.md「Link 狀態」/ data-table.spec.md「Navigate-valued cell 通用類別」第 1 條:
//   ②b 不能編輯的(LinkInput 唯讀 / 沒有編輯入口的檢視、DataTable 不能編輯的網址格)與 ①乙 能編輯的(編輯模式的連結狀態、
//   可編輯的網址格)都一樣 —— 框裡文字與鉛筆以外的點(右側空白、內距;編輯模式另量看得見的 1px 外框)命中的是連結、手形、
//   滑過出底線(滑過有變化的範圍 = 點擊範圍),點了開分頁、不進編輯;鉛筆 = 滑鼠唯一的編輯入口;試算表沒選中的格第一下只選格。
// --selftest:'L10' 把延伸區拿掉(= 修前)→ 整框那幾列必紅;'L10s' 讓試算表沒選中的格也延伸 → 「第一下只選格」必紅。
/** 框(表格格 / LinkInput 的 Field 外殼 / 裸檢視那一行)裡、連結盒子與鉛筆外面的點。每點回報命中的是不是這個連結、游標、框的種類 */
const stretchProbe = (scopeSel) => page.evaluate((scopeSel) => {
  const out = []
  for (const a of document.querySelectorAll(`${scopeSel} a[href]`)) {
    if (!/^https?:/i.test(a.getAttribute('href') || '')) continue
    // 框照結構找(不照 position:修前能編輯的框不是定位祖先,照 position 找會把那幾列靜默跳過)
    const frame = a.closest('[data-cell-id]') ?? a.closest('[data-field-mode]') ?? a.parentElement
    if (!frame) continue
    frame.scrollIntoView({ block: 'nearest', inline: 'center' })
    const fb = frame.getBoundingClientRect(), ab = a.getBoundingClientRect()
    // 沒畫出來的連結(收起的區塊、0 尺寸的框)不是點擊範圍,不量
    if (!fb.width || !fb.height || !ab.width || !ab.height) continue
    const mode = a.closest('[data-field-mode]')?.getAttribute('data-field-mode') ?? 'bare-view'
    const kind = a.closest('[data-cell-id]') ? `cell ${a.closest('[data-cell-id]').getAttribute('data-cell-id')}` : mode
    const pencil = frame.querySelector('[data-link-edit-entry] button, button[aria-label="編輯連結"]')
    const pb = pencil?.getBoundingClientRect()
    const editable = !!pencil
    const cand = [[fb.right - 3, fb.y + fb.height / 2], [fb.x + 2, fb.y + 2]]
    // 編輯模式的外框是看得見、滑過會變深的 1px 邊框 → 也要點得開(其他模式的邊框透明、滑過不變)
    if (mode === 'edit' && !a.closest('[data-cell-id]')) cand.push([fb.x + 0.5, fb.y + fb.height / 2])
    const outside = ([x, y], b, m) => x > b.right + m || x < b.x - m || y < b.y - m || y > b.bottom + m
    const pts = cand.filter((p) => outside(p, ab, 1) && (!pb || outside(p, pb, 1)))
    for (const [x, y] of pts) {
      const hit = document.elementFromPoint(x, y)
      out.push({ kind, editable, x: +x.toFixed(1), y: +y.toFixed(1), onLink: hit === a || !!(hit && a.contains(hit)), cursor: hit ? getComputedStyle(hit).cursor : null })
    }
    if (pb) {
      const hit = document.elementFromPoint(pb.x + pb.width / 2, pb.y + pb.height / 2)
      out.push({ kind, editable, pencil: true, x: +(pb.x + pb.width / 2).toFixed(1), y: +(pb.y + pb.height / 2).toFixed(1), onPencil: !!hit && pencil.contains(hit), onLink: !!hit && a.contains(hit) })
    }
  }
  return out
}, scopeSel)
const urlInputs = () => page.evaluate(() => document.querySelectorAll('input[type="url"]').length)
currentBreak = 'L10'
// need:這一頁必須量到的框(量不到 = 儀器失效,不靜默變空閘)
for (const [label, url, need] of [['LinkInput 基本用法', LI('default'), ['editable']], ['LinkInput 四模式', LI('modes'), ['fixed', 'editable']], ['LinkInput 自訂顯示文字', LI('custom-label'), ['fixed']]]) {
  if (!(await open(url, 'a[href]'))) continue
  const all = await stretchProbe('body')
  const pts = all.filter((p) => !p.pencil), pencils = all.filter((p) => p.pencil)
  const fixed = pts.filter((p) => !p.editable), editable = pts.filter((p) => p.editable)
  if (need.includes('fixed') && fixed.length === 0) { instrument(`L10 ${label}`, '找不到唯讀 / 檢視連結框外的點'); continue }
  if (need.includes('editable') && (editable.length === 0 || pencils.length === 0)) { instrument(`L10 ${label}`, '找不到編輯模式連結狀態的框外點或鉛筆'); continue }
  if (fixed.length) {
    const bad = fixed.filter((p) => !p.onLink || p.cursor !== 'pointer')
    check('L10', `${label}:唯讀 / 檢視 ${fixed.length} 點(框裡文字以外)命中連結 + 手形`, bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 3)) : [...new Set(fixed.map((p) => p.kind))].join('、'))
    const p0 = fixed[0]
    check('L10', `${label}:滑過框裡文字以外(${p0.kind})→ 網址出底線`, await underlineAt(p0.x, p0.y, 'body'), `點 ${p0.x},${p0.y}`)
    const r = await clickAt(p0.x, p0.y)
    check('L10', `${label}:點框裡文字以外(${p0.kind})→ 開連結`, r.link === 1, `開分頁 ${r.link}`)
  }
  if (editable.length) {
    const bad = editable.filter((p) => !p.onLink || p.cursor !== 'pointer')
    check('L10', `${label}:編輯模式的連結狀態 ${editable.length} 點(框裡文字與鉛筆以外,含外框)命中連結 + 手形(①乙)`, bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 3)) : `${editable.length} 點`)
    check('L10', `${label}:鉛筆命中鉛筆、不是連結(鉛筆 = 滑鼠唯一的編輯入口)`, pencils.every((p) => p.onPencil && !p.onLink), JSON.stringify(pencils.slice(0, 2)), { control: true })
    const e0 = editable[0]
    check('L10', `${label}:滑過編輯模式框裡文字以外(${e0.kind})→ 網址出底線`, await underlineAt(e0.x, e0.y, 'body'), `點 ${e0.x},${e0.y}`)
    const before = await urlInputs()
    const r = await clickAt(e0.x, e0.y)
    const after = await urlInputs()
    check('L10', `${label}:點編輯模式框裡文字以外(${e0.kind})→ 開連結、不進編輯`, r.link === 1 && after === before, `開分頁 ${r.link}、輸入框 ${before}→${after}`)
    const pc = pencils.find((p) => p.kind === e0.kind) ?? pencils[0]
    const r2 = await clickAt(pc.x, pc.y)
    const after2 = await urlInputs()
    check('L10', `${label}:點鉛筆 → 進編輯、不開連結`, r2.link === 0 && after2 > after, `開分頁 ${r2.link}、輸入框 ${after}→${after2}`, { control: true })
  }
}
/** 表格裡第一個不能編輯的網址格(沒有鉛筆) */
async function fixedLinkCell(key) {
  const t = TABLES[key]
  if (!(await open(t.url, `[data-column-id="${t.col}"] a[href]`))) return null
  for (let r = 0; r < 8; r++) {
    const id = await cellIdAt(r, t.col)
    if (!id) continue
    const hasPencil = await page.evaluate((id) => !!document.querySelector(`[data-cell-id="${CSS.escape(id)}"] [data-link-edit-entry]`), id)
    if (hasPencil) continue
    const g = await linkCellGeo(id)
    if (!g?.text) continue
    const blank = { x: Math.min(g.text.r + 12, g.cell.r - 4), y: g.cell.y + g.cell.h / 2 }, padding = { x: g.cell.x + 3, y: g.cell.y + g.cell.h / 2 }
    if (blank.x <= g.text.r + 1) continue
    return { id, g, blank, padding }
  }
  instrument(`L10 ${t.label}`, '前 8 列找不到不能編輯、文字右邊有空白的網址格(範例 PRD-004 不見了?)')
  return null
}
for (const region of ['blank', 'padding']) {
  const c = await fixedLinkCell('normal')
  if (!c) break
  const pt = c[region]
  const probe = (await stretchProbe(`[data-cell-id="${c.id}"]`)).find(() => true)
  if (region === 'blank') {
    check('L10', `${TABLES.normal.label} 不能編輯的網址格(${c.id}):格裡文字以外命中連結 + 手形`, !!probe && probe.onLink && probe.cursor === 'pointer', JSON.stringify(probe))
    check('L10', `${TABLES.normal.label} 不能編輯的網址格:滑過空白 → 網址出底線`, await underlineAt(pt.x, pt.y, `[data-cell-id="${c.id}"]`))
    // 淺框 = 這格可以編輯(2026-11-10):不能編輯的不出(同唯讀 LinkInput)。行為沒變 → 對照列(證明「能編輯的出淺框」不是全表都畫框)
    const ringFixed = await outlineAround(c.id)
    check('L10', `${TABLES.normal.label} 不能編輯的網址格:滑過不出淺框`, ringFixed === null, `框 ${ringFixed ?? '無'}`, { control: true })
  }
  const r = await clickAt(pt.x, pt.y)
  const editors = await editorCount()
  check('L10', `${TABLES.normal.label} 不能編輯的網址格點「${region === 'blank' ? '文字右邊空白' : '內距'}」→ 開連結、不進編輯`, r.link === 1 && editors === 0, `開分頁 ${r.link}、編輯器 ${editors}`)
}
{
  // ①乙:可編輯的網址格,格裡文字與鉛筆以外(空白、內距)命中連結 + 手形;鉛筆命中鉛筆
  const p = await prepTable('normal')
  if (p) {
    const hb = await hitAt(p.pts.blank.x, p.pts.blank.y), hp = await hitAt(p.pts.padding.x, p.pts.padding.y)
    check('L10', `${TABLES.normal.label} 可編輯的網址格:空白、內距命中連結 + 手形(①乙)`, hb.onLink && hb.cursor === 'pointer' && hp.onLink && hp.cursor === 'pointer', JSON.stringify({ blank: hb, padding: hp }))
    const hpen = await hitAt(p.pts.pencil.x, p.pts.pencil.y)
    check('L10', `${TABLES.normal.label} 可編輯的網址格:鉛筆不是連結`, !hpen.onLink, JSON.stringify(hpen), { control: true })
  }
}
for (const brk of ['L10', 'L10s']) {
  currentBreak = brk
  const c = await fixedLinkCell('sheet')
  if (!c) break
  const before = await underlineAt(c.blank.x, c.blank.y, `[data-cell-id="${c.id}"]`)
  if (brk === 'L10') {
    // 不能編輯 → 試算表浮層也不畫淺框(淺框 = 這格可以編輯,2026-11-10);行為沒變 → 對照列
    const ringFixed = await outlineAround(c.id)
    check('L10', `${TABLES.sheet.label} 不能編輯的網址格沒選中:滑過不出淺框`, ringFixed === null, `框 ${ringFixed ?? '無'}`, { control: true })
  }
  const r1 = await clickAt(c.blank.x, c.blank.y)
  const cur = await cursorOf()
  // 第一下:只選格、不開分頁、滑過也沒有底線(滑過有變化的範圍 = 點擊範圍)。'L10' 破法(拿掉延伸)不影響這一列 → 對照列
  check('L10', `${TABLES.sheet.label} 不能編輯的網址格沒選中:滑過空白沒有底線、第一下只選格不開分頁`, !before && r1.link === 0 && cur === c.id, `底線 ${before}、開分頁 ${r1.link}、格游標 ${cur}`, { control: brk === 'L10' })
  const after = await underlineAt(c.blank.x, c.blank.y, `[data-cell-id="${c.id}"]`)
  const r2 = await clickAt(c.blank.x, c.blank.y)
  const editors = await editorCount()
  check('L10', `${TABLES.sheet.label} 選中後:滑過空白出底線、再點開連結、不進編輯`, after && r2.link === 1 && editors === 0, `底線 ${after}、開分頁 ${r2.link}、編輯器 ${editors}`, { control: brk === 'L10s' })
}

// ── L11:值的前綴圖示(2026-11-27 user 定案;link-input.spec.md「值的前綴圖示」)──────────────────────────────────
// 量 LinkInput 展示頁 test-only「值的前綴圖示(量測)」每一格(data-probe = 狀態):
//   a 圖示在連結裡 / b 靜止時圖示顏色 = 字色 = 連結色 / c 滑過圖示 = 滑過連結(命中連結、字出底線、手形)/ d 滑過時圖示顏色 = 字色 /
//   e 圖示 ↔ 字 8 / f 圖示尺寸 = 欄位圖示尺寸(md 16、lg 20)/ g 截斷時字截斷、圖示不縮 / h 連結盒子 = 圖示 + 8 + 字(不撐滿)/
//   i 停用與值不是網址:照畫、跟字同色、沒有連結 / j 空值與打字狀態不畫
// --selftest 每一種破法只打自己那幾項(其餘當對照列必綠):L11out 圖示搬到欄位框外面 → a b c d e g;L11color → b d i;L11gap → e;
//   L11shrink → g;L11box 連結撐滿外層 → h;L11draw 空值 / 打字狀態塞一個圖示 → j
const VALUE_ICON = LI('value-icon-probe')
const LINKED_PROBES = ['edit', 'edit-lg', 'readonly', 'view', 'view-shell', 'truncated']
const valueIconReport = () => page.evaluate(() => {
  const out = {}
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right } }
  for (const probe of document.querySelectorAll('[data-probe]')) {
    const icon = probe.querySelector('[data-link-value-icon]')
    const svg = icon?.querySelector('svg') ?? null
    const a = probe.querySelector('a[href]')
    // 值的字 = 圖示以外、有字的最內層 span(連結裡的 TruncatedText / 一般文字 / 停用的灰字)
    const textEl = [...probe.querySelectorAll('span')].find((s) => !s.closest('[data-link-value-icon]') && s.children.length === 0 && s.textContent.trim()) ?? null
    let glyphW = null
    if (textEl) { const range = document.createRange(); range.selectNodeContents(textEl); glyphW = range.getBoundingClientRect().width }
    out[probe.getAttribute('data-probe')] = {
      hasIcon: !!icon, iconInLink: !!(a && icon && a.contains(icon)), hasLink: !!a, input: !!probe.querySelector('input'),
      icon: icon ? rect(icon) : null, svgW: svg ? +svg.getBoundingClientRect().width.toFixed(2) : null,
      text: textEl ? rect(textEl) : null, glyphW, anchor: a ? rect(a) : null,
      iconColor: svg ? getComputedStyle(svg).color : null, textColor: textEl ? getComputedStyle(textEl).color : null, linkColor: a ? getComputedStyle(a).color : null,
      truncated: textEl ? textEl.scrollWidth > textEl.clientWidth + 0.5 : false,
    }
  }
  return out
})
/** 滑到某一格的圖示中心:命中的是不是連結、字有沒有底線、游標、滑過時圖示 / 字 / 連結的顏色 */
async function hoverValueIcon(key) {
  const pt = await page.evaluate((key) => {
    const icon = document.querySelector(`[data-probe="${key}"] [data-link-value-icon]`)
    if (!icon) return null
    icon.scrollIntoView({ block: 'center' })
    const b = icon.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, key)
  if (!pt) return null
  await page.mouse.move(pt.x, pt.y); await settle()
  return page.evaluate(({ key, x, y }) => {
    const probe = document.querySelector(`[data-probe="${key}"]`)
    const a = probe.querySelector('a[href]')
    const svg = probe.querySelector('[data-link-value-icon] svg')
    const textEl = a ? [...a.querySelectorAll('span')].find((s) => !s.closest('[data-link-value-icon]') && s.children.length === 0 && s.textContent.trim()) : null
    const hit = document.elementFromPoint(x, y)
    return {
      onLink: !!(a && hit && (hit === a || a.contains(hit))), hovered: !!a?.matches(':hover'),
      underline: !!a && getComputedStyle(a).textDecorationLine.includes('underline'), cursor: hit ? getComputedStyle(hit).cursor : null,
      iconColor: svg ? getComputedStyle(svg).color : null, textColor: textEl ? getComputedStyle(textEl).color : null, linkColor: a ? getComputedStyle(a).color : null,
    }
  }, { key, ...pt })
}
const near = (a, b, tol = 0.5) => a != null && b != null && Math.abs(a - b) <= tol
const L11_TARGETS = { L11out: 'abcdeg', L11color: 'bdi', L11gap: 'e', L11shrink: 'g', L11box: 'h', L11draw: 'j' }
for (const brk of SELFTEST ? Object.keys(L11_TARGETS) : [null]) {
  currentBreak = brk
  const ctl = (letter) => ({ control: brk != null && !L11_TARGETS[brk].includes(letter) })
  if (!(await open(VALUE_ICON, '[data-probe="readonly"] a[href]'))) continue
  await page.mouse.move(0, 0)
  const rep = await valueIconReport()
  const missing = [...LINKED_PROBES, 'disabled', 'plain', 'empty', 'typing'].filter((k) => !rep[k])
  if (missing.length) { instrument(`L11 ${brk ?? ''}`, `量測頁少了 ${missing.join('、')} 這幾格`); continue }
  if (LINKED_PROBES.some((k) => !rep[k].hasLink || !rep[k].text)) { instrument(`L11 ${brk ?? ''}`, `有連結的格量不到連結或字:${JSON.stringify(LINKED_PROBES.map((k) => [k, rep[k].hasLink, !!rep[k].text]))}`); continue }
  const tag = brk ? `[${brk}] ` : ''
  for (const k of LINKED_PROBES) {
    const r = rep[k]
    check('L11', `${tag}${k}:a 值的圖示在連結裡`, r.hasIcon && r.iconInLink, `圖示 ${r.hasIcon}、在連結裡 ${r.iconInLink}`, ctl('a'))
    check('L11', `${tag}${k}:b 靜止時圖示顏色 = 字色 = 連結色`, !!r.iconColor && r.iconColor === r.textColor && r.textColor === r.linkColor, `圖示 ${r.iconColor} / 字 ${r.textColor} / 連結 ${r.linkColor}`, ctl('b'))
    const gap = r.icon && r.text ? +(r.text.x - r.icon.r).toFixed(2) : null
    check('L11', `${tag}${k}:e 圖示 ↔ 字 = 8px`, near(gap, 8), `間距 ${gap}`, ctl('e'))
    // 截斷那一格:尺寸併在 g 量(圖示不縮);它本來就撐到欄寬,分不出「撐滿」,不量 h
    if (k === 'truncated') continue
    const want = k === 'edit-lg' ? 20 : 16
    check('L11', `${tag}${k}:f 圖示尺寸 = ${want}px(欄位圖示尺寸)`, near(r.svgW, want), `寬 ${r.svgW}`, ctl('f'))
    const boxMax = r.icon && r.glyphW != null ? r.icon.w + 8 + r.glyphW + 1 : null
    check('L11', `${tag}${k}:h 連結盒子 = 圖示 + 8 + 字(不撐滿)`, boxMax != null && r.anchor.w <= boxMax, `連結寬 ${r.anchor.w.toFixed(1)}、上限 ${boxMax?.toFixed(1)}`, ctl('h'))
  }
  const t = rep.truncated
  check('L11', `${tag}truncated:g 字太長 → 字截斷、圖示不縮(16px)`, t.truncated && near(t.svgW, 16) && near(t.icon?.w, 16), `截斷 ${t.truncated}、圖示 ${t.svgW} / 格 ${t.icon?.w}`, ctl('g'))
  for (const k of ['disabled', 'plain']) {
    const r = rep[k]
    check('L11', `${tag}${k}:i 照畫圖示、跟字同色、沒有連結`, r.hasIcon && !r.hasLink && !!r.iconColor && r.iconColor === r.textColor, `圖示 ${r.hasIcon}、連結 ${r.hasLink}、圖示 ${r.iconColor} / 字 ${r.textColor}`, ctl('i'))
  }
  for (const k of ['empty', 'typing']) {
    const r = rep[k]
    check('L11', `${tag}${k}:j 不畫值的圖示`, !r.hasIcon && (k !== 'typing' || r.input), `圖示 ${r.hasIcon}${k === 'typing' ? `、輸入框 ${r.input}` : ''}`, ctl('j'))
  }
  for (const k of ['edit', 'readonly', 'view', 'view-shell']) {
    const h = await hoverValueIcon(k)
    if (!h) { instrument(`L11 ${tag}${k}`, '滑不到圖示(找不到 [data-link-value-icon])'); continue }
    check('L11', `${tag}${k}:c 滑過圖示 = 滑過連結(命中連結、字出底線、手形)`, h.onLink && h.hovered && h.underline && h.cursor === 'pointer', JSON.stringify({ onLink: h.onLink, hovered: h.hovered, underline: h.underline, cursor: h.cursor }), ctl('c'))
    check('L11', `${tag}${k}:d 滑過時圖示顏色 = 字色 = 連結色`, !!h.iconColor && h.iconColor === h.textColor && h.textColor === h.linkColor, `圖示 ${h.iconColor} / 字 ${h.textColor} / 連結 ${h.linkColor}`, ctl('d'))
  }
}
currentBreak = null

// ── L12:可開啟的文字欄(type: 'title' + meta.onRowOpen;user 2026-11-27 H7,2026-11-29 實作;data-table.spec.md「Navigate-valued cell 通用類別」)──
// 量測頁兩張表:一般模式(data-probe=normal)與試算表(data-probe=sheet);欄 title 有 onRowOpen、titleNoOpen 沒有;第 4 列(index 3)標題是空的。
// 開了哪一筆寫在 [data-title-open-log](逗號分隔的列 id)。
//   a 字靜止 = 主文字色(不是連結色)  b 滑過格裡空白處 = 按鈕被滑過、字換連結色、手形  c 點空白處 = 呼叫 onRowOpen、不進編輯
//   d 鉛筆 = 進編輯、不呼叫 onRowOpen  e 格本身不是 Tab 停靠點、按鈕是;焦點在按鈕上 Enter = 呼叫 onRowOpen
//   f 沒傳 onRowOpen 的 title 格 = 文字格(是 Tab 停靠點、點格進編輯)  g 空標題的格 = 點格進編輯
//   h 試算表沒選中的格點空白處第一下只選格、再點一下才呼叫 onRowOpen  i 試算表格游標在這格按 Enter = 焦點進到按鈕
//   (2026-11-29 深夜加,欄 titleLink 同時有 onRowOpen 與 getRowHref)j 有網址 = 真連結(<a href="/ops/tasks/OPS-118">、同一分頁)
//   k 一般左鍵點空白處 = 呼叫 onRowOpen、不導覽、不進編輯  l Cmd / Ctrl+點 = 不呼叫 onRowOpen、瀏覽器開新分頁(網址 = href)
//   m 中鍵 = 同 l  o 只有回呼的 title 欄 = 按鈕(不是連結)
// --selftest:L12color 字靜止就是連結色 → a 紅;L12stretch 拿掉延伸區 → b c h2 紅;L12href 拿掉 href → j l m 紅;
//   L12plain 一般左鍵沒交給 onRowOpen → k 紅;L12intercept 擋下 Cmd / Ctrl+點與中鍵的預設 → l m 紅;
//   L12underline 滑過畫底線(= 跟網址格看不出差別)→ q 紅;其餘當對照列必綠。
//   q(BL-259,user 2026-12-05「1. 可以」):可開啟的標題欄滑過只變連結色、不畫底線;網址格滑過照舊畫底線(L2 / L10 的 underlineAt 量),兩者分得開。
const TITLE_PROBE = DT('openable-title-probe')
const L12_TARGETS = { L12color: 'a', L12stretch: 'bch', L12href: 'jlm', L12plain: 'k', L12intercept: 'lm', L12underline: 'q' }
const openLog = () => page.evaluate(() => document.querySelector('[data-title-open-log]')?.getAttribute('data-title-open-log') ?? null)
const titleCellReport = (probe, r, col) => page.evaluate(([probe, r, col]) => {
  const cell = document.querySelector(`[data-probe="${probe}"] [role="row"][data-row-index="${r}"] [data-column-id="${col}"][data-cell-id]`)
  if (!cell) return null
  cell.scrollIntoView({ block: 'nearest' })
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right } }
  const btn = cell.querySelector('[data-link-stretch]')  // 開詳情的按鈕,或有網址時的連結(titleLink 欄)
  const pencil = cell.querySelector('[data-link-edit-entry] button')
  const colorOf = (v) => { const s = document.createElement('span'); s.style.color = `var(${v})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c }
  return {
    id: cell.getAttribute('data-cell-id'), cell: rect(cell), btn: btn ? rect(btn) : null, pencil: pencil ? rect(pencil) : null,
    color: btn ? getComputedStyle(btn).color : null, fg: colorOf('--foreground'), primary: colorOf('--primary'),
    hovered: btn?.matches(':hover') ?? false, cellTab: cell.tabIndex, btnTab: btn?.tabIndex ?? null,
  }
}, [probe, r, col])
/** 格裡「看起來空白」的一點:標題按鈕右邊、鉛筆左邊(沒有鉛筆時到格右緣)的中間 */
const blankPoint = (g) => ({ x: (g.btn.r + (g.pencil ? g.pencil.x : g.cell.x + g.cell.w)) / 2, y: g.cell.y + g.cell.h / 2 })
/** 開詳情紀錄多一筆之後應有的樣子(紀錄是空的時候沒有前導逗號) */
const appendLog = (log, id) => [log, id].filter(Boolean).join(',')
const escapeEdit = async () => { await page.keyboard.press('Escape'); await settle(); await page.mouse.move(0, 0); await settle() }
for (const brk of SELFTEST ? Object.keys(L12_TARGETS) : [null]) {
  currentBreak = brk
  const tag = brk ? `[${brk}] ` : ''
  const ctl = (letter) => ({ control: brk != null && !L12_TARGETS[brk].includes(letter) })
  if (!(await open(TITLE_PROBE, '[data-probe="normal"] button[data-link-stretch]'))) continue
  await page.mouse.move(0, 0); await settle()
  const g = await titleCellReport('normal', 0, 'title')
  if (!g?.btn || !g.pencil) { instrument(`L12 ${tag}`, `一般模式第 1 列標題格量不到按鈕或鉛筆:${JSON.stringify(g)}`); continue }
  check('L12', `${tag}a 字靜止 = 主文字色、不是連結色`, g.color === g.fg && g.color !== g.primary, `字 ${g.color} / 主文字 ${g.fg} / 連結 ${g.primary}`, ctl('a'))
  const p = blankPoint(g)
  if (!(p.x > g.btn.r + 4)) { instrument(`L12 ${tag}`, `挑不到標題右邊的空白處:按鈕右緣 ${g.btn.r}、點 ${p.x}`); continue }
  await page.mouse.move(p.x, p.y); await settle()
  const hv = await titleCellReport('normal', 0, 'title')
  const cursor = await page.evaluate(({ x, y }) => { const h = document.elementFromPoint(x, y); return h ? getComputedStyle(h).cursor : null }, p)
  check('L12', `${tag}b 滑過空白處 = 滑過標題、字換連結色、手形`, hv.hovered && hv.color === hv.primary && cursor === 'pointer', JSON.stringify({ hovered: hv.hovered, color: hv.color, cursor }), ctl('b'))
  // q 自己滑到標題字上量(不借 b 的空白處:L12stretch 拿掉延伸區後空白處不算滑過按鈕,但 q 量的是字的底線,跟延伸區無關)
  await page.mouse.move(g.btn.x + Math.min(8, g.btn.w / 2), g.btn.y + g.btn.h / 2); await settle()
  const noUnderline = await page.evaluate(() => { const b = document.querySelector('[data-probe="normal"] [role="row"][data-row-index="0"] [data-column-id="title"] [data-link-stretch]'); return !!b && b.matches(':hover') && ![b, ...b.querySelectorAll('*')].some((e) => getComputedStyle(e).textDecorationLine.includes('underline')) })
  check('L12', `${tag}q 滑過標題 = 不畫底線(只變連結色;網址格才畫底線)`, noUnderline, `無底線 ${noUnderline}`, ctl('q'))
  await page.mouse.move(0, 0); await settle()
  const log0 = await openLog()
  await page.mouse.click(p.x, p.y); await settle()
  const log1 = await openLog()
  check('L12', `${tag}c 點空白處 = 開這一筆(onRowOpen)、不進編輯`, log1 === appendLog(log0, 'OPS-118') && (await editorCount()) === 0, `log ${log0} → ${log1}、編輯器 ${await editorCount()}`, ctl('c'))
  // 鉛筆位置重量一次:上一步開了一筆,量測頁頂端的紀錄多一行字、兩張表往下移(2026-11-29 第一次實跑用舊座標點空,誤紅 d)
  // 重量前先滑過這一格(空白處):BL-221 起鉛筆收起時不佔位,收起時量到的位置是被裁掉的那一顆(同 linkCellGeo 的說明)
  const gd0 = await titleCellReport('normal', 0, 'title')
  if (gd0?.btn) { const q = blankPoint(gd0); await page.mouse.move(q.x, q.y); await settle() }
  const gd = await titleCellReport('normal', 0, 'title')
  if (!gd?.pencil) { instrument(`L12 ${tag}`, '重量時找不到鉛筆'); continue }
  await page.mouse.move(gd.pencil.x + gd.pencil.w / 2, gd.pencil.y + gd.pencil.h / 2); await settle()
  await page.mouse.click(gd.pencil.x + gd.pencil.w / 2, gd.pencil.y + gd.pencil.h / 2); await settle()
  check('L12', `${tag}d 鉛筆 = 進編輯、不開這一筆`, (await editorCount()) >= 1 && (await openLog()) === log1, `編輯器 ${await editorCount()}、log ${await openLog()}`, ctl('d'))
  await escapeEdit()
  const log2 = await openLog()
  await page.evaluate(() => document.querySelector('[data-probe="normal"] [role="row"][data-row-index="0"] [data-column-id="title"] button[data-link-stretch]')?.focus())
  await page.keyboard.press('Enter'); await settle()
  const log3 = await openLog()
  check('L12', `${tag}e 格不是 Tab 停靠點、按鈕是;Enter = 開這一筆`, g.cellTab !== 0 && g.btnTab === 0 && log3 === appendLog(log2, 'OPS-118'), `格 tabIndex ${g.cellTab}、按鈕 ${g.btnTab}、log ${log2} → ${log3}`, ctl('e'))
  await page.mouse.move(0, 0); await settle()
  const plain = await titleCellReport('normal', 0, 'titleNoOpen')
  if (!plain) { instrument(`L12 ${tag}`, '量不到沒有 onRowOpen 的 title 格'); continue }
  await page.mouse.click(plain.cell.x + plain.cell.w / 2, plain.cell.y + plain.cell.h / 2); await settle()
  check('L12', `${tag}f 沒傳 onRowOpen 的 title 格 = 文字格(Tab 停靠、點格進編輯、沒有開詳情按鈕)`, !plain.btn && plain.cellTab === 0 && (await editorCount()) >= 1 && (await openLog()) === log3, `按鈕 ${!!plain.btn}、tabIndex ${plain.cellTab}、編輯器 ${await editorCount()}`, ctl('f'))
  await escapeEdit()
  const empty = await titleCellReport('normal', 3, 'title')
  if (!empty) { instrument(`L12 ${tag}`, '量不到空標題那一格'); continue }
  await page.mouse.click(empty.cell.x + empty.cell.w / 2, empty.cell.y + empty.cell.h / 2); await settle()
  check('L12', `${tag}g 空標題的格 = 沒有可開的目標、點格進編輯`, !empty.btn && (await editorCount()) >= 1 && (await openLog()) === log3, `按鈕 ${!!empty.btn}、編輯器 ${await editorCount()}`, ctl('g'))
  await escapeEdit()
  // 試算表
  const s = await titleCellReport('sheet', 1, 'title')
  if (!s?.btn) { instrument(`L12 ${tag}`, `試算表第 2 列標題格量不到按鈕:${JSON.stringify(s)}`); continue }
  const sp = blankPoint(s)
  await page.mouse.click(sp.x, sp.y); await settle()
  const cur1 = await cursorOf()
  check('L12', `${tag}h1 試算表沒選中的格點空白處 = 只選格、不開`, cur1 === s.id && (await openLog()) === log3, `格游標 ${cur1}(要 ${s.id})、log ${await openLog()}`, { control: brk != null })
  await page.mouse.click(sp.x, sp.y); await settle()
  const log4 = await openLog()
  check('L12', `${tag}h2 已選的格再點一下 = 開這一筆`, log4 === appendLog(log3, 'OPS-121'), `log ${log3} → ${log4}`, ctl('h'))
  // 回格導覽(焦點在按鈕上:Esc = 回格導覽、游標留在這格);游標若被清掉,再點一下空白處(沒選中 → 只選格,不會開)
  await page.keyboard.press('Escape'); await settle()
  if ((await cursorOf()) !== s.id) { await page.mouse.click(sp.x, sp.y); await settle() }
  await page.keyboard.press('Enter'); await focusSettle()
  const inButton = await page.evaluate((id) => {
    const a = document.activeElement
    return !!a?.matches?.('button[data-link-stretch]') && a.closest('[data-cell-id]')?.getAttribute('data-cell-id') === id
  }, s.id)
  check('L12', `${tag}i 試算表格游標在這格按 Enter = 焦點進到標題按鈕`, inButton, `activeElement ${await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80))}`, { control: brk != null })
  // ── 有網址的標題格(titleLink:onRowOpen + getRowHref;user 2026-11-29「為何不能另開新分頁？我覺得要可以吧？」)──
  await page.keyboard.press('Escape'); await settle(); await page.mouse.move(0, 0); await settle()
  const lk = await page.evaluate(() => {
    const q = (col) => document.querySelector(`[data-probe="normal"] [role="row"][data-row-index="0"] [data-column-id="${col}"][data-cell-id] [data-link-stretch]`)
    const a = q('titleLink'); const b = q('title')
    return { tag: a?.tagName ?? null, href: a?.getAttribute('href') ?? null, target: a?.getAttribute('target') ?? null, onlyCallbackTag: b?.tagName ?? null, onlyCallbackHref: b?.getAttribute('href') ?? null }
  })
  check('L12', `${tag}j 有網址的格 = 真連結(<a href="/ops/tasks/OPS-118">、同一分頁)`, lk.tag === 'A' && lk.href === '/ops/tasks/OPS-118' && lk.target == null, JSON.stringify(lk), ctl('j'))
  check('L12', `${tag}o 只有回呼的格 = 按鈕`, lk.onlyCallbackTag === 'BUTTON' && lk.onlyCallbackHref == null, JSON.stringify(lk), ctl('o'))
  const gl = await titleCellReport('normal', 0, 'titleLink')
  if (!gl?.btn) { instrument(`L12 ${tag}`, `量不到有網址那一欄的標題:${JSON.stringify(gl)}`); continue }
  const lp = blankPoint(gl)
  const url0 = page.url(); const logK0 = await openLog()
  await page.mouse.click(lp.x, lp.y); await settle()
  const logK1 = await openLog()
  check('L12', `${tag}k 一般左鍵點空白處 = 呼叫 onRowOpen、不導覽、不進編輯`, page.url() === url0 && logK1 === appendLog(logK0, 'OPS-118') && (await editorCount()) === 0, `log ${logK0} → ${logK1}、網址 ${page.url() === url0 ? '沒變' : page.url()}、編輯器 ${await editorCount()}`, ctl('k'))
  // 另開分頁:量「瀏覽器真的開了一頁、網址 = 這一筆」,而且紀錄沒多(onRowOpen 沒被呼叫)
  const newTab = async (how) => {
    const g2 = await titleCellReport('normal', 0, 'titleLink'); const pt = blankPoint(g2)
    const before = await openLog()
    const opened = context.waitForEvent('page', { timeout: 4000 }).catch(() => null)
    if (how === 'mod') { await page.keyboard.down('ControlOrMeta'); await page.mouse.click(pt.x, pt.y); await page.keyboard.up('ControlOrMeta') }
    else await page.mouse.click(pt.x, pt.y, { button: 'middle' })
    const tab = await opened
    // 新分頁一開始是 about:blank,導覽送出後才換網址(2026-11-29 第一次實跑在 about:blank 就讀,三組都誤紅):等它離開 about:blank 再讀,不預設要等到哪個網址
    if (tab) await tab.waitForURL((u) => u.href !== 'about:blank', { timeout: 4000 }).catch(() => {})
    const r = { url: tab ? tab.url() : null, logBefore: before, logAfter: await openLog(), samePage: page.url() === url0 }
    if (tab) await tab.close()
    await page.bringToFront(); await settle()
    return r
  }
  const tl = await newTab('mod')
  check('L12', `${tag}l Cmd / Ctrl+點 = 不呼叫 onRowOpen、瀏覽器開新分頁到這一筆`, /\/ops\/tasks\/OPS-118$/.test(tl.url ?? '') && tl.logAfter === tl.logBefore && tl.samePage, JSON.stringify(tl), ctl('l'))
  const tm = await newTab('middle')
  check('L12', `${tag}m 中鍵 = 不呼叫 onRowOpen、瀏覽器開新分頁到這一筆`, /\/ops\/tasks\/OPS-118$/.test(tm.url ?? '') && tm.logAfter === tm.logBefore && tm.samePage, JSON.stringify(tm), ctl('m'))
}
currentBreak = null

// ── L13:標題欄字前的前置節點(meta.getRowStartContent;0.1.0-beta.160 BL-201;data-table.spec.md「可開啟的文字欄」的「前置節點」)──
// 量測頁一張表(一般模式):title 有 onRowOpen、titleNoOpen 沒有;titleWrap / titleWrapNoOpen 同上再標 meta.wrap(user「消費者要可以決定標題欄到底要換行還是不要吧？」)。
// 第 0 列前置節點 = 單色線性圖示(currentColor),第 1 列 = 自帶顏色的類型方塊([data-probe-swatch]);開了哪一筆寫在 [data-title-open-log]。
//   a 有目標的格:前置節點在開詳情的連結 / 按鈕裡(D11 乙,滑過它就是滑過連結)、在字左邊、間距 8、跟第一行字置中
//   b 點前置節點 = 開這一筆(onRowOpen)、不進編輯
//   c 鉛筆進編輯:打字狀態不畫前置節點(user「為何編輯時還會有前置圖示？？？？？」;link-input.spec.md「值的前綴圖示」打字狀態)、
//     輸入處的字從原本前置節點的位置開始(= 格子左緣往內 --table-cell-px,同沒有前置節點的格)、格高不變
//   d 沒有目標的格:點前置節點 = 進編輯、不開;編輯中不畫前置節點、字從原本前置節點的位置開始、格高不變
//   e 換行欄(兩欄):字真的換成兩行以上、前置節點跟**第一行**字置中(data-table.spec.md 第一行規則);有目標的那欄前置節點在連結裡
//   p 換行欄有目標的格:滑過出現的鉛筆跟第一行字置中(外殼靠上)
//   f 換行欄進編輯 = 多行輸入框(Textarea)、不畫前置節點、字從原本前置節點的位置開始
//   g 單色圖示(currentColor):靜止 = 字色;滑過 = 連結色(跟字一起變,而且真的變了)
//   h 自帶顏色的類型方塊:滑過前後底色與裡面圖示的顏色都不變(不被連結色蓋掉)
//   n 讀屏名字(瀏覽器自己算的,CDP Accessibility):第 0 / 1 列開詳情的連結 = 看得到的標題 + 空格 + 節點的 aria-label(標題在前;data-table.spec.md「前置節點」讀屏名字)
// --selftest:L13shift 把輸入框往右推 → c d f 紅;L13stretch 拿掉延伸區 → g 紅(滑過格裡連結盒以外的地方不再是滑過連結);
// L13click 連結不接指標 → b g h 紅(點前置節點落到格上進編輯、滑過不變色)—— 前置節點在連結裡之後,光拿掉延伸區點它照樣會開,
// 所以「點它 = 開」要用這一種弄壞;L13first 前置節點改成對整塊置中 → e 紅;
// L13center 換行欄外殼改回置中 → p 紅;L13paint 單色圖示寫死別的顏色 → g 紅;L13swatch 滑過時把方塊塗成字色 → h 紅;L13name 拿掉 aria-labelledby(名字回到由內容算 = 類型在前)→ n 紅;其餘當對照列必綠。
// g 的滑過點 = 格裡、連結盒上方或下方較寬的那一段的中點(只有延伸區蓋得到的地方;不用格中央 —— 一行的標題字在矮的列裡,格中央就落在連結盒上,
//   延伸區拿掉也照樣滑到連結,對照組紅不了。合回點 6 實測:BL-221 鉛筆收起不佔位後,同一列的換行欄少換一行、列高 81 → 61,格中央 y 落進連結盒);
//   兩段都不到 4px = 量不到延伸區(儀器失效)。h 的滑過點 = 字上(只量「滑過連結時方塊不變」,不依賴延伸區)
const L13_PROBE = DT('title-start-content-probe')
const L13_TARGETS = { L13shift: 'cdf', L13stretch: 'g', L13click: 'bgh', L13first: 'e', L13center: 'p', L13paint: 'g', L13swatch: 'h', L13name: 'n' }
const startContentReport = (r, col) => page.evaluate(([r, col]) => {
  const cell = document.querySelector(`[role="row"][data-row-index="${r}"] [data-column-id="${col}"][data-cell-id]`)
  if (!cell) return null
  cell.scrollIntoView({ block: 'nearest' })
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, cy: b.y + b.height / 2 } }
  const prefix = cell.querySelector('[data-field-start-content]')
  const field = cell.querySelector('input, textarea')
  let text = null
  if (field) {
    const cs = getComputedStyle(field); const b = field.getBoundingClientRect()
    text = { x: b.x + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), cy: b.y + b.height / 2, lines: 1 }
  } else {
    const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && !n.parentElement.closest('[data-field-start-content]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) })
    const node = walk.nextNode()
    if (node) {
      const range = document.createRange(); range.selectNodeContents(node)
      const rs = [...range.getClientRects()].filter((b) => b.width > 0)
      if (rs[0]) text = { x: rs[0].x, cy: rs[0].y + rs[0].height / 2, lines: new Set(rs.map((b) => Math.round(b.y))).size }
    }
  }
  const pencil = cell.querySelector('[data-link-edit-entry] button')
  const open = cell.querySelector('[data-link-stretch]')
  const icon = prefix?.querySelector(':scope > svg')
  const swatch = prefix?.querySelector('[data-probe-swatch]')
  const swatchIcon = swatch?.querySelector('svg')
  return {
    id: cell.getAttribute('data-cell-id'), cell: rect(cell), prefix: prefix ? rect(prefix) : null, text, editor: field ? field.tagName.toLowerCase() : null,
    editing: !!field, pencil: pencil ? rect(pencil) : null, btn: !!open, openBox: open ? rect(open) : null, prefixInOpen: !!(prefix && open && open.contains(prefix)),
    openColor: open ? getComputedStyle(open).color : null, iconColor: icon ? getComputedStyle(icon).color : null,
    swatchBg: swatch ? getComputedStyle(swatch).backgroundColor : null, swatchIcon: swatchIcon ? getComputedStyle(swatchIcon).color : null,
  }
}, [r, col])
// 開詳情的連結的讀屏名字:Chromium 自己算的(CDP Accessibility.getPartialAXTree),再附上看得到的字與節點的 aria-label 當期望值的來源
let axSession = null
const openNameReport = async (r) => {
  axSession ??= await context.newCDPSession(page)
  const sel = `[role="row"][data-row-index="${r}"] [data-column-id="title"][data-cell-id] [data-link-stretch]`
  const seen = await page.evaluate((q) => { const el = document.querySelector(q); return el ? { text: (el.textContent ?? '').trim(), type: el.querySelector('[data-field-start-content] [role="img"]')?.getAttribute('aria-label') ?? null } : null }, sel)
  if (!seen) return null
  const { root } = await axSession.send('DOM.getDocument', { depth: 0 })
  const { nodeId } = await axSession.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel })
  const { nodes } = await axSession.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
  return { ...seen, name: nodes?.[0]?.name?.value ?? null }
}
for (const brk of SELFTEST ? Object.keys(L13_TARGETS) : [null]) {
  currentBreak = brk
  const tag = brk ? `[${brk}] ` : ''
  const ctl = (letter) => ({ control: brk != null && !L13_TARGETS[brk].includes(letter) })
  if (!(await open(L13_PROBE, '[data-column-id="title"] [data-field-start-content]'))) continue
  await page.mouse.move(0, 0); await settle()
  const v = await startContentReport(0, 'title')
  if (!v?.prefix || !v.text || !v.btn) { instrument(`L13 ${tag}`, `有目標的格量不到前置節點 / 字 / 開詳情按鈕:${JSON.stringify(v)}`); continue }
  const gapA = v.text.x - v.prefix.r
  check('L13', `${tag}a 有目標的格:前置節點在開詳情的連結裡、在字左邊、間距 8、跟第一行字置中`, v.prefixInOpen && near(gapA, 8) && near(v.prefix.cy, v.text.cy, 1),
    `在連結裡 ${v.prefixInOpen}、間距 ${gapA.toFixed(2)}、前置中線 ${v.prefix.cy.toFixed(2)} / 字中線 ${v.text.cy.toFixed(2)}`, ctl('a'))
  const names = [await openNameReport(0), await openNameReport(1)]
  if (names.some((x) => !x?.text || !x.type || x.name == null)) { instrument(`L13 ${tag}`, `量不到開詳情連結的字 / 類型 / 瀏覽器算的名字:${JSON.stringify(names)}`); continue }
  check('L13', `${tag}n 讀屏名字 = 看得到的標題 + 類型(標題在前):單色圖示那列與自帶顏色方塊那列`, names.every((x) => x.name === `${x.text} ${x.type}`),
    names.map((x) => `「${x.name}」(期望「${x.text} ${x.type}」)`).join(';'), ctl('n'))
  // g h:滑過前後的顏色(第 0 列單色圖示、第 1 列自帶顏色的方塊);滑過 = 指標停在格中央(格整片是連結的延伸區)
  const s1 = await startContentReport(1, 'title')
  if (v.iconColor == null || !s1?.swatchBg || !s1.swatchIcon || !s1.text) { instrument(`L13 ${tag}`, `量不到單色圖示 / 類型方塊的顏色:${JSON.stringify({ v, s1 })}`); continue }
  // 延伸區上的滑過點:格裡、連結盒上方或下方較寬的那一段(見檔內 L13_PROBE 上方說明)
  const above = v.openBox ? v.openBox.y - v.cell.y : 0, below = v.openBox ? v.cell.y + v.cell.h - (v.openBox.y + v.openBox.h) : 0
  if (Math.max(above, below) < 4) { instrument(`L13 ${tag}`, `格裡連結盒上下都沒有 4px 以上的延伸區可以滑:格 ${JSON.stringify(v.cell)}、連結盒 ${JSON.stringify(v.openBox)}`); continue }
  const stretchY = above >= below ? v.cell.y + above / 2 : v.openBox.y + v.openBox.h + below / 2
  await page.mouse.move(v.cell.x + v.cell.w / 2, stretchY); await settle()
  const vh = await startContentReport(0, 'title')
  check('L13', `${tag}g 單色圖示:靜止 = 字色、滑過 = 連結色(跟字一起變)`, v.iconColor === v.openColor && vh.iconColor === vh.openColor && vh.openColor !== v.openColor,
    `靜止 圖示 ${v.iconColor} / 字 ${v.openColor};滑過 圖示 ${vh.iconColor} / 字 ${vh.openColor}`, ctl('g'))
  await page.mouse.move(s1.text.x + 4, s1.text.cy); await settle()
  const sh = await startContentReport(1, 'title')
  check('L13', `${tag}h 自帶顏色的類型方塊:滑過前後底色與圖示顏色不變`, sh.swatchBg === s1.swatchBg && sh.swatchIcon === s1.swatchIcon && sh.openColor !== s1.openColor,
    `底色 ${s1.swatchBg}→${sh.swatchBg}、圖示 ${s1.swatchIcon}→${sh.swatchIcon}(字 ${s1.openColor}→${sh.openColor})`, ctl('h'))
  await page.mouse.move(0, 0); await settle()
  const log0 = await openLog()
  await page.mouse.click(v.prefix.x + v.prefix.w / 2, v.prefix.cy); await settle()
  const log1 = await openLog()
  check('L13', `${tag}b 點前置節點 = 開這一筆、不進編輯`, log1 === appendLog(log0, 'SHOP-311') && (await editorCount()) === 0, `log ${log0} → ${log1}、編輯器 ${await editorCount()}`, ctl('b'))
  if ((await editorCount()) > 0) await escapeEdit() // 弄壞時(L13click)點到格上進了編輯:先退出,後面幾項照量
  // 上一步若開了一筆,量測頁頂端的紀錄多一行字、表往下移:進編輯前重量一次檢視態
  await page.mouse.move(0, 0); await settle()
  const v2 = await startContentReport(0, 'title')
  await page.mouse.move(v2.cell.x + v2.cell.w / 2, v2.cell.cy); await settle()
  const vp = await startContentReport(0, 'title')
  if (!vp?.pencil) { instrument(`L13 ${tag}`, `滑過有目標的格量不到鉛筆:${JSON.stringify(vp)}`); continue }
  await page.mouse.click(vp.pencil.x + vp.pencil.w / 2, vp.pencil.cy); await settle()
  const e = await startContentReport(0, 'title')
  if (!e?.editing) { instrument(`L13 ${tag}`, `按鉛筆後量不到輸入框:${JSON.stringify(e)}`); continue }
  check('L13', `${tag}c 進編輯:不畫前置節點、字從原本前置節點的位置開始、格高不變`,
    !e.prefix && near(e.text.x, v2.prefix.x) && near(e.cell.h, v2.cell.h),
    `編輯中前置節點 ${e.prefix ? '有' : '無'};字 ${e.text.x.toFixed(2)}(原前置 x ${v2.prefix.x.toFixed(2)});格高 ${v2.cell.h}→${e.cell.h}`, ctl('c'))
  await escapeEdit()
  const n = await startContentReport(0, 'titleNoOpen')
  if (!n?.prefix || !n.text || n.btn) { instrument(`L13 ${tag}`, `沒有目標的格量不到前置節點 / 字(或多了開詳情按鈕):${JSON.stringify(n)}`); continue }
  const logD = await openLog()
  await page.mouse.click(n.prefix.x + n.prefix.w / 2, n.prefix.cy); await settle()
  const ne = await startContentReport(0, 'titleNoOpen')
  check('L13', `${tag}d 沒有目標的格:點前置節點 = 進編輯、不開;編輯中不畫前置節點、字從原本前置節點的位置開始、格高不變`,
    !!ne?.editing && (await openLog()) === logD && !ne.prefix && near(ne.text?.x ?? NaN, n.prefix.x) && near(ne.cell.h, n.cell.h),
    `編輯中 ${!!ne?.editing}、log ${logD} → ${await openLog()};前置節點 ${ne?.prefix ? '有' : '無'};字 ${ne?.text?.x?.toFixed(2)}(原前置 x ${n.prefix.x.toFixed(2)});格高 ${n.cell.h}→${ne?.cell.h}`, ctl('d'))
  await escapeEdit()
  // e p f:換行欄
  const w = await startContentReport(0, 'titleWrap')
  const wn = await startContentReport(0, 'titleWrapNoOpen')
  if (!w?.prefix || !w.text || !wn?.prefix || !wn.text) { instrument(`L13 ${tag}`, `換行欄量不到前置節點 / 字:${JSON.stringify({ w, wn })}`); continue }
  check('L13', `${tag}e 換行欄:字換成兩行以上、前置節點跟第一行字置中、間距 8(有目標的那欄在連結裡)`,
    w.text.lines >= 2 && wn.text.lines >= 2 && near(w.prefix.cy, w.text.cy, 1) && near(wn.prefix.cy, wn.text.cy, 1) && w.prefixInOpen && near(w.text.x - w.prefix.r, 8) && near(wn.text.x - wn.prefix.r, 8),
    `行數 ${w.text.lines} / ${wn.text.lines};前置中線 ${w.prefix.cy.toFixed(2)} / 第一行 ${w.text.cy.toFixed(2)}、${wn.prefix.cy.toFixed(2)} / ${wn.text.cy.toFixed(2)};在連結裡 ${w.prefixInOpen}`, ctl('e'))
  await page.mouse.move(w.cell.x + w.cell.w / 2, w.cell.cy); await settle()
  const wp = await startContentReport(0, 'titleWrap')
  if (!wp?.pencil) { instrument(`L13 ${tag}`, `滑過換行欄量不到鉛筆:${JSON.stringify(wp)}`); continue }
  check('L13', `${tag}p 換行欄有目標的格:鉛筆跟第一行字置中`, near(wp.pencil.cy, wp.text.cy, 1), `鉛筆中線 ${wp.pencil.cy.toFixed(2)} / 第一行 ${wp.text.cy.toFixed(2)}`, ctl('p'))
  await page.mouse.move(0, 0); await settle()
  await page.mouse.click(wn.prefix.x + wn.prefix.w / 2, wn.prefix.cy); await settle()
  const we = await startContentReport(0, 'titleWrapNoOpen')
  check('L13', `${tag}f 換行欄進編輯:多行輸入框、不畫前置節點、字從原本前置節點的位置開始`,
    we?.editor === 'textarea' && !we.prefix && near(we.text.x, wn.prefix.x),
    `編輯器 ${we?.editor};前置節點 ${we?.prefix ? '有' : '無'};字 ${we?.text?.x?.toFixed(2)}(原前置 x ${wn.prefix.x.toFixed(2)})`, ctl('f'))
  await escapeEdit()
}
currentBreak = null

// ── L14:樹狀表 + 可開啟的標題欄(BL-258;workspace 2026-12-05 回報「連結鋪滿整格的點擊區可能疊在展開箭頭上,點箭頭變成打開詳情」)──
// 量測頁三張表(DataTable 展示「樹狀表 + 可開啟的標題欄:量測頁」):data-probe=button(標題是按鈕,只給 onRowOpen)/ link(再給 getRowHref,真連結)/
// sheet(試算表模式);第一欄同一格裡有展開箭頭與開詳情的延伸點擊範圍(data-table.spec.md「格的主要動作:整格是點擊範圍」)。
// 第 0 列「結帳頁改版」(SHOP-101)有子任務、一開始收合;開了哪一筆寫在 [data-title-open-log]。
//   a 箭頭中心點命中的是箭頭本身(elementFromPoint 落在 [data-dt-expander] 裡,不是延伸區)
//   b 真滑鼠點箭頭中心 = 展開(aria-expanded true、子列出現)、不開詳情(紀錄不變)、不進編輯
//   c(對照)點標題字 = 開這一筆   d(對照)點標題右邊的空白處 = 開這一筆(延伸區仍鋪滿格裡其他地方:修法只把箭頭疊上來,不縮延伸區)
//   試算表:先點空白處選格(沒選中的格延伸區收著,第一下只選格),選中後延伸區鋪開,再量 a / b;c / d 試算表的點法 L12 已量,不重量
// --selftest L14:箭頭的 z-index 拿掉(= 修前:箭頭排在延伸區之前,照樹的順序被延伸區蓋住)→ a / b 紅;c / d 當對照列必綠。
// 修前建置(479a36c2 加這則量測頁、沒修)跑本段:三張表 a / b 都紅(2026-12-05 實跑)。
const TREE_TITLE_PROBE = DT('tree-openable-title-probe')
const L14_TARGETS = { L14: 'ab' }
const treeTitleReport = (probe) => page.evaluate((probe) => {
  const scope = document.querySelector(`[data-probe="${probe}"]`)
  const cell = scope?.querySelector('[role="row"][data-row-index="0"] [data-column-id="title"][data-cell-id]')
  if (!cell) return null
  cell.scrollIntoView({ block: 'nearest' })
  const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right } }
  const exp = cell.querySelector('[data-dt-expander]')
  const btn = cell.querySelector('[data-link-stretch]')
  const pencil = cell.querySelector('[data-link-edit-entry] button')
  return {
    id: cell.getAttribute('data-cell-id'), cell: rect(cell), exp: rect(exp), expanded: exp?.getAttribute('aria-expanded') ?? null,
    btn: rect(btn), btnTag: btn?.tagName ?? null, pencil: rect(pencil), rows: scope.querySelectorAll('[role="row"][data-row-index]').length,
  }
}, probe)
/** 整頁每一張表的編輯器數(editorCount 只看第一張表的根節點;這一頁三張表) */
const editorCountAll = () => page.evaluate(() => document.querySelectorAll('[data-data-table-outer] [data-field-mode="edit"], [data-active-editor-host] input, [data-active-editor-host] [data-field-mode="edit"]').length)
const hitTree = (x, y) => page.evaluate(({ x, y }) => {
  const h = document.elementFromPoint(x, y)
  return { onExpander: !!h?.closest('[data-dt-expander]'), onStretch: !!h?.closest('[data-link-stretch]'), hit: h ? `${h.tagName.toLowerCase()}${h.getAttribute('data-link-stretch') != null ? '[data-link-stretch]' : ''}${h.closest('[data-dt-expander]') ? '(箭頭)' : ''}` : null }
}, { x, y })
for (const brk of SELFTEST ? Object.keys(L14_TARGETS) : [null]) {
  currentBreak = brk
  const tag = brk ? `[${brk}] ` : ''
  const ctl = (letter) => ({ control: brk != null && !L14_TARGETS[brk].includes(letter) })
  if (!(await open(TREE_TITLE_PROBE, '[data-probe="sheet"] [data-dt-expander]'))) continue
  for (const probe of ['button', 'link', 'sheet']) {
    await page.mouse.move(0, 0); await settle()
    let g = await treeTitleReport(probe)
    if (!g?.exp || !g.btn) { instrument(`L14 ${tag}${probe}`, `第 0 列標題格量不到展開箭頭或開詳情的${probe === 'button' ? '按鈕' : '連結'}:${JSON.stringify(g)}`); continue }
    if (g.expanded !== 'false') { instrument(`L14 ${tag}${probe}`, `第 0 列一開始應收合,aria-expanded = ${g.expanded}`); continue }
    if (probe === 'sheet') {
      // 選格:點標題右邊的空白處(沒選中 → 第一下只選格);選中後延伸區鋪開,箭頭才有被蓋住的可能
      const sp = blankPoint(g)
      await page.mouse.click(sp.x, sp.y); await settle()
      const cur = await cursorOf()
      if (cur !== g.id) { instrument(`L14 ${tag}${probe}`, `點空白處沒有選到這一格:格游標 ${cur}(要 ${g.id})`); continue }
      const stretched = await page.evaluate((id) => { const b = document.querySelector(`[data-cell-id="${CSS.escape(id)}"] [data-link-stretch]`); return !!b && getComputedStyle(b, '::before').display !== 'none' }, g.id)
      if (!stretched) { instrument(`L14 ${tag}${probe}`, '選中之後延伸區沒有鋪開 —— 量不到「延伸區疊在箭頭上」那一刻'); continue }
      await page.mouse.move(0, 0); await settle()
      g = await treeTitleReport(probe)
    }
    const c = { x: g.exp.x + g.exp.w / 2, y: g.exp.y + g.exp.h / 2 }
    const hit = await hitTree(c.x, c.y)
    check('L14', `${tag}${probe} a 箭頭中心點命中箭頭本身(不是延伸區)`, hit.onExpander && !hit.onStretch, `命中 ${hit.hit}`, ctl('a'))
    const log0 = await openLog()
    await page.mouse.click(c.x, c.y); await settle()
    const after = await treeTitleReport(probe)
    const log1 = await openLog()
    const edits = await editorCountAll()
    check('L14', `${tag}${probe} b 點箭頭中心 = 展開(子列出現)、不開詳情、不進編輯`, after?.expanded === 'true' && after.rows > g.rows && log1 === log0 && edits === 0,
      `aria-expanded ${g.expanded} → ${after?.expanded}、列數 ${g.rows} → ${after?.rows}、log ${log0} → ${log1}、編輯器 ${edits}`, ctl('b'))
    if (probe === 'sheet') continue
    await page.mouse.move(0, 0); await settle()
    const g2 = await treeTitleReport(probe)
    const logC0 = await openLog()
    await page.mouse.click(g2.btn.x + Math.min(8, g2.btn.w / 2), g2.btn.y + g2.btn.h / 2); await settle()
    const logC1 = await openLog()
    check('L14', `${tag}${probe} c 點標題字 = 開這一筆`, logC1 === appendLog(logC0, 'SHOP-101'), `log ${logC0} → ${logC1}`, ctl('c'))
    await page.mouse.move(0, 0); await settle()
    const g3 = await treeTitleReport(probe)
    const dp = blankPoint(g3)
    if (!(dp.x > g3.btn.r + 4)) { instrument(`L14 ${tag}${probe}`, `挑不到標題右邊的空白處:${probe === 'button' ? '按鈕' : '連結'}右緣 ${g3.btn.r}、點 ${dp.x}`); continue }
    await page.mouse.click(dp.x, dp.y); await settle()
    const logD1 = await openLog()
    check('L14', `${tag}${probe} d 點標題右邊的空白處 = 開這一筆(延伸區仍鋪滿格裡其他地方)`, logD1 === appendLog(logC1, 'SHOP-101') && (await editorCountAll()) === 0, `log ${logC1} → ${logD1}`, ctl('d'))
  }
}
currentBreak = null

await browser.close()
if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', '))
await server.stop()
if (instrumentFail) {
  console.error(`\n✗ data-table-link-cell:${INSTRUMENT_FAIL_MARKER} —— 有量測沒有真的量到${SELFTEST ? '(對照組沒有真的跑,不得讀成「如預期紅」)' : ''}`)
  process.exit(2)
}
console.log(failCount ? `\n✗ ${failCount} 項未通過` : `\n✓ ${SELFTEST ? '對照組:各組破法注入後 L1–L11 如預期變紅(儀器有效;含 L12、L13、L14)' : '網址欄點擊範圍、表格連結格四區 × 兩模式、能編輯才出淺框、格內鍵盤、編輯結束焦點、編輯器名字、鉛筆、不合法網址顯示、焦點框四邊、格內只有一個指示、值的前綴圖示、可開啟的文字欄、標題欄的前置節點、樹狀表的展開箭頭不被延伸區蓋住,全通過'}`)
process.exit(failCount ? 1 : 0)
