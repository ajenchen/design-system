# Focus Canonical(鍵盤游標與焦點指示)

跨元件 SSOT:**誰能移動鍵盤游標**,以及**游標長什麼樣**。每條規則是誰定的 → `packages/design-system/ds-canonical/references/focus-sources.md`(只在查來歷、或要改規則之前讀)。

| 你要決定的事 | 看哪一段 |
|---|---|
| 這個東西要不要畫焦點框 | 「問題一:要不要畫?」,再走「判斷程序」六步 |
| 容器、浮層的殼、輸入框、欄位外框:框是誰畫 | 「問題一之二:框由誰畫」 |
| 框畫在外面還是裡面 | 「問題二:畫在外面還是裡面?」;已經量過的元件直接查「套回實測值驗證」 |
| class 寫什麼、線多粗、什麼顏色 | 「框怎麼畫」 |
| 元素的底色就是主色,藍線看不見 | 「填色元素上的內描邊」 |
| 滑過會不會搬走鍵盤游標、底色與框能不能同時出現 | 「規則一」的「兩類元件」、「規則二」的疊加表 |
| 唯讀欄位、關著的下拉欄位 | 「規則二」的第一張表 |
| 滑鼠點了卻冒出框 | 「框怎麼畫」的「什麼時候畫(真焦點)」列 |
| 按 `Tab` / `Esc` / 方向鍵會怎樣、浮層關了焦點回哪 | 不在本檔 → `keyboard-model-canonical.md` |

## Authority boundary

本檔擁有**跨元件的一致性規則**。下面這些各有主人,本檔不重述:

| 什麼 | 主人 |
|---|---|
| token 的值 | `tokens/color/color.spec.md` |
| 單一元件的構造 | 各元件 `*.spec.md` |
| 列 / 項目的底色怎麼疊 | `patterns/element-anatomy/item-anatomy.spec.md` |
| 按鍵做什麼、浮層關了之後焦點回哪 | `keyboard-model-canonical.md`(本檔只管焦點到了之後框怎麼畫) |
| 滑鼠點得到多大一塊(可點範圍) | `hit-area-canonical.md`「滑過原則」 |

焦點框與可點範圍互不決定:同一顆鈕可以焦點框往內畫,可點範圍照樣只由它的懸停回饋決定。

## 一句話

**鍵盤游標只由鍵盤移動;滑鼠只上色,不搬游標。**(這裡的「滑鼠」是滑過去;點下去會把焦點帶到點的地方,見規則一。唯一例外:會搶反白的浮層選單,沿用不外擴)
**鍵盤游標一律畫框(DS 的焦點框),不上底色;底色只屬於滑鼠 hover 與「選中」。**
可操作的東西裡,唯一沒有框的是**插入點控件**(文字輸入框那類,閃動的 caret 就是指示)—— **user 2026-09-09 拍板**,原話見來源總帳。其他看起來沒有那圈框的,是框由別處畫、或本來就不可操作;完整清單只有一張,在「問題一之二」。幾何走「框怎麼畫」。
**會搶反白的浮層選單(cmdk / Radix Menu)裡,反白就是唯一的游標:滑鼠與鍵盤搶的是同一個東西,誰最後搬動它就用誰的畫法
(滑鼠移過 → 底色;鍵盤 → 框),兩種畫法永遠不同時出現;滑鼠停著不算搶,只有移動才算。常駐清單(TreeView / Sidebar / Tabs /
DataTable / TimePicker 欄 / DateGrid 日期格)不搶反白:hover 底色與鍵盤框是兩個獨立狀態,可以同時出現。**(2026-09-09 下午 user 三問;
結論由 AI 依一手來源證實,見規則一「兩類元件」、規則二疊加表與來源總帳)

---

## 規則一:誰能移動鍵盤游標

**只有鍵盤,以及使用者主動的點擊/敲擊。滑鼠移過去(hover)一律不移動游標。**

滑鼠經過時只做一件事:用 CSS `:hover` 上色。不呼叫 `.focus()`、不改 `aria-activedescendant`、不寫游標 state。

**唯一例外**:**會搶反白的浮層選單** —— 項目是 cmdk 或 Radix 選單做的(DS 裡是誰看「兩類元件」的表)—— 沿用業界既有行為:打開後滑鼠移到哪一項,反白就跟到哪一項。只是住在浮層裡、項目不是這兩種做的(TimePicker 欄、日期格)不算。
這是**沿用,不外擴**:常駐的清單、樹狀、表格、側欄一律照上面的通則,不得因為「選單是這樣」就跟著做。

### 為什麼例外不能外擴(user 問「理想上應該都要跟 radix一樣吧?」的正面回答)

- **W3C 自己正在把這個行為從選單規範裡拿掉。** APG 明講它是例外:「In general, moving focus in response to mouse hover is avoided in accessible widgets; it causes unexpected context changes for keyboard users.」(<https://www.w3.org/WAI/ARIA/apg/patterns/menubar/examples/menubar-editor/>);移除的提案 <https://github.com/w3c/aria-practices/issues/3238>,2025-02-18 的 Task Force 會議無人反對。
- **業界會跟的,多半是「滑鼠在挑一個值」;不跟的,是「滑鼠在瀏覽一個集合」**,不是長得像不像清單。這只是不外擴的理由;判某個元件屬哪一類,只看下一節的函式庫行為(TimePicker 欄、日期格也是挑值,但不搶)。同一個函式庫內部就這樣分:Radix 的 Menu / Select 會跟,Tabs / Toolbar / NavigationMenu 不會;React Aria 的 `useMenuItem` 會跟,`useOption` 要另外打開 `shouldFocusOnHover`(預設關、已標 @deprecated),表格與 gridlist 完全沒有。
- 常駐清單讓 hover 搬游標,會壞三件事:多選的 Shift / Ctrl 範圍以「目前游標」為起點,滑鼠掃過就毀掉既有選取;打字跳到某一項(type-ahead)的起點跟著滑鼠亂跳;表格「打字就進入編輯」會編到錯的那一列。

### 兩類元件:會搶反白的浮層選單 vs 不搶的常駐清單(2026-09-09 下午,user 三問)

**怎麼分**:滑鼠移過去,反白會不會跟過來。看項目的函式庫行為(pointermove 會不會搬焦點 / 反白),**不看它住不住在 Popover 裡,也不看它是不是在挑值**。

| | 會搶反白的浮層選單 | 不搶的常駐清單 |
|---|---|---|
| DS 裡是誰 | `CommandItem`(Select / SelectMenu / Combobox / PeoplePicker / Command inline+dialog / AgentPanel 歷史清單都經它)與 DropdownMenu 四種項目(Item / SubTrigger / CheckboxItem / RadioItem;右鍵選單 `ContextMenu` 用的是同一套項目,也在這一類) | 其餘全部。「常駐」只是這一類的名字:住在浮層裡、但項目不是 cmdk / Radix 選單做的,也算這一類。TreeView / Sidebar / Tabs / DataTable / FileUpload 檔案清單 / TimePicker 欄 / DateGrid 日期格(**日期格是常駐清單**,住在 DatePicker 的浮層裡也一樣) |
| 游標 | 反白(cmdk `data-selected` / Radix `data-highlighted`),只有一個,滑鼠與鍵盤搶同一個 | 鍵盤焦點;滑過是另一個獨立狀態 |
| 滑鼠移過一項 | 反白連鍵盤框一起被搶走 → 那一項上底色 | 那一項上底色,鍵盤框留在原地 |
| 再按方向鍵 | 反白搬到下一項 → 畫框;滑鼠停著的那一項底色消失 | 框搬到下一項;滑鼠停著的那一項底色還在 |
| 滑鼠停著不動 | 不算搶,只有移動才算 | 底色照 `:hover` |
| 底色與框同時出現 | 不會 | 會,同一項或不同項都可以 |
| 項目上的 `hover:` 樣式 | 一條都不寫,畫法由反白來歷決定(`hooks/use-input-modality.ts` `useCursorMover` + `markPointerGrab`) | 照寫 |

依據(連結在 `focus-sources.md`「Sources」與「日期格屬於哪一類」):cmdk、Radix Menu、Radix Select、React Aria、Headless UI、macOS、WPF 的選單都只有**一個**反白狀態;
Material 3 的滑過底色與焦點框是兩個元素;有格游標的六家日曆沒有一家在滑過時搬或抹焦點。

---

## 規則二:游標長什麼樣 —— 一律畫框,不上底色

**判準只有一題:它是不是插入點控件?不是 → 畫框。**(先過「問題一」:不可操作的不畫)
(user 2026-09-09 逐字:「就是基本上都是畫框,唯一不畫框的例外就是你所謂“單一狀態控制項(文字輸入框、Textarea、Field 內的輸入)”」)

| 情況 | 指示器 | 依據 |
|---|---|---|
| **鍵盤游標**停在任何可操作的東西上 —— 按鈕、選單／清單項(選中與否都一樣)、樹節點、表格格、tab、分頁鈕…;真 DOM 焦點或虛擬游標皆同 | **畫框**(DS 焦點框,往外或往內由「問題二」決定);**不上底色** | **user 2026-09-09 拍板**:「我基本上都說以畫框為主」「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」 |
| **插入點控件**(`<input>` 文字類 / `<textarea>` / `[contenteditable]`) | **不畫框**;指示 = 閃動的 caret,Field 家族再加欄位邊框轉 primary(`field-wrapper.tsx#fieldDefaultChromeCompounds`) | user 同上;怎麼判別見「問題一之二」B 類 |
| **Field 家族控件本身**(Select / PeoplePicker / DatePicker / TimePicker / Combobox 關著時的觸發器 —— 欄位外框自己拿到焦點) | **不畫外框**;指示 = 邊框轉 primary(這圈就是它的框,「問題一之二」C 類),與同一個欄位可打字時相同,滑鼠與鍵盤都亮。**欄位自己的浮層開著時**維持同一個指示 —— 規則、記號與邊界只寫在 `components/Field/field.spec.md`「Field state machine SSOT」。**例外:驗證錯誤時畫** —— 邊框要留給錯誤色、不轉主色,所以改由全域外描邊當指示,只在鍵盤停上來時出現;範圍與浮層開著時怎麼辦住同一檔「Error × focus 疊加 canonical」 | AI 依一致性推導:同一個 Field 家族只能有一種長相;浮層開著那一句 user 2026-11-12 採納;驗證錯誤那一句 2026-12-24,使用者原話住 `field.spec.md` 那一段。閘 `virtual-cursor-modality-invariant.mjs` G / H 段、`field-open-border-invariant.mjs` R 段(驗證錯誤) |
| **唯讀的 Field 控件**(`<input readonly>` / `<textarea readonly>` / 唯讀三兄弟 Checkbox・Switch・RadioGroup / 唯讀觸發器 / NumberInput 唯讀值框 / 唯讀時只顯示值的 Slider、SegmentedControl —— 可 Tab、不可編輯) | **不畫外框**;指示 = **邊框轉主色 1px**(長相與可編輯的同一個欄位一樣),**只在鍵盤聚焦時畫 —— 滑鼠點不變**(點標籤、點過再按 Shift、Tab 進來後再點一下,都算滑鼠;點過之後真的按了鍵,框照「什麼時候畫(真焦點)」那列再出現)。焦點落在欄位裡**自己會畫框的東西**(LinkInput 的連結、PeoplePicker 的頭像)時由它自己的外描邊承擔,欄位邊框不亮(**只有唯讀這樣**;可編輯的欄位,裡面那顆畫自己的框時,欄位邊框照樣轉主色) | **長相**:user 2026-09-10「為何不是模擬 field control focus 的樣式？field control focus應該是 1px的 border？對吧？」。**什麼時候畫**:user 2026-11-11「確認 polaris真的就是這樣的話那就照你建議」(Shopify Polaris 唯讀滑鼠點不變、Tab 才亮)。落地住 `components/Field/field-controls.spec.md`;閘 `readonly-focus-pointer-invariant.mjs` |

不在唯讀那一列:DataTable 試算表模式的格游標(滑鼠點唯讀格照樣移游標,`components/DataTable/data-table.spec.md`「試算表模式」);view 純顯示與 InlineEdit `editable=false` 本來就不可聚焦。

**底色只有兩個主人:滑鼠 hover 與「選中」。** 鍵盤游標不借用它們的顏色
(user 2026-09-07:「不要一下用底色一下用邊框來標示焦點」;2026-09-09:「都不需要上底色」)。疊加時各說各的:

| 疊加 | 長相 |
|---|---|
| **選中 × 游標** | 框疊在選中底色上(`bg-neutral-selected` + 框):底色說「這是選中的」,框說「游標在這裡」 |
| **hover × 游標 —— 不搶反白的常駐清單** | 底色 + 框都在 |
| **hover × 游標 —— 會搶反白的浮層選單** | 沒有這一格:反白只有一個主人,滑鼠搬的 → 底色,鍵盤搬的 → 框 |
| **預覽框 × 游標**(DateGrid 區間預覽) | 兩個可以分開、也可以同時在:預覽框只回答「現在點下去會變成什麼」,跟最後一個輸入走;鍵盤框留在焦點日。主人 `components/DatePicker/date-picker.spec.md`「區間預覽」 |
| 選中 × hover | 選中底色不變;主人 `item-anatomy.spec.md`「選中 × 互動疊加」 |

**虛擬游標的框只在「鍵盤」下畫。** 真 DOM 焦點由瀏覽器的 `:focus-visible` 決定這次畫不畫;虛擬游標(`aria-activedescendant` / cmdk `data-selected` / Radix `data-highlighted`)
的框畫在沒有真焦點、或焦點由程式搬動的那一項上,要自己判斷。兩類用兩個訊號,不能共用:

- **會搶反白的浮層選單看反白來歷**:最後搬動反白的是鍵盤才畫框(`useCursorMover() === 'keyboard'`)。cmdk 清單另看焦點在不在,見 `command.spec.md`「A11y 預設」。
  - 滑鼠移過項目就是搶,算滑鼠搬的;停著不算。
  - 算鍵盤搬的:方向鍵 / Home / End / PageUp / PageDown / Tab / Esc,以及焦點不在文字輸入框時的其他鍵(單獨的修飾鍵不算)。
  - **在文字輸入框裡打字不算搬**(字元 / Backspace / Delete / 空白是在編輯文字,反白跳到第一個符合項是函式庫的自動落點),打字前是什麼畫法就維持什麼:滑鼠點進輸入框 → 底色;Tab 進來 → 框;先按過 `↓`(已經是框)再打字 → 還是框。
    (user 2026-09-10:「滑鼠點擊輸入框然後輸入a,在點擊鍵盤上的backspace按鈕,之後選單上會出現鍵盤焦點的藍色邊框?這是合理的嗎?」—— 不合理;React Aria <https://unpkg.com/react-aria/dist/private/interactions/useFocusVisible.mjs>、MUI <https://unpkg.com/@mui/material/useAutocomplete/useAutocomplete.js>、Ant <https://unpkg.com/rc-select/es/OptionList.js> 都不因打字畫框)
  - 開啟時的落點沒有人搬過,用開啟那一下的輸入畫:滑鼠點開 → 底色,鍵盤開 → 框。(user 2026-09-08「為何我用滑鼠一開 select 選單明明就沒有鍵盤操作,卻會直接出現鍵盤焦點?」)
- **常駐清單看最近一次輸入是不是鍵盤,滑鼠移動不算輸入**(不然滑鼠一晃,鍵盤框就消失)。現在 DS 的常駐清單都是真焦點或容器的 `:focus-visible`,由瀏覽器判斷。
  若再出現要自己判斷的虛擬游標,先問為什麼不能用真焦點;真的不能,才照 [WICG 的判準](https://github.com/WICG/focus-visible/blob/main/explainer.md)(最近一次是鍵盤、且沒帶 Ctrl / Alt / ⌘)重建。

閘:`scripts/gates/browser/virtual-cursor-modality-invariant.mjs`(DS repo 專用)。

**按鈕不屬於例外列。**(例外列 = 本節第一張表裡滑鼠點了也亮的兩列:插入點控件、Field 家族控件本身)按鈕用滑鼠點下去不顯示焦點框(`:focus-visible` 啟發式:指標點按鈕不視覺化焦點,
文字輸入框取得焦點要視覺化)。**按著修飾鍵點(Shift / ⌘ / Ctrl+點擊)也是滑鼠點**,
單獨按下的修飾鍵不算鍵盤操作(瀏覽器不是這樣判,怎麼補寫在「框怎麼畫」的「什麼時候畫(真焦點)」列)。

### 一個項目只有一個指示器

**「指示器」不限於框。** 底色深一階、邊框變色、選取框、外描邊 —— 都算。
所以「外描邊 + 邊框變色」也是兩個,不是只有「框 + 底色」才算。同一個元素上不得同時出現兩種焦點指示。

刻意不畫的唯一合法理由是**指示器畫在別的元素上**(自己的邊框或框圖層也算,「問題一之二」C 類),而且必須指得出承擔者。
插入點控件(插入點就是指示)與浮層的殼(不可操作)不算刻意不畫,也列在「問題一之二」。
指不出來就是 WCAG 2.4.7 違規。

## 框怎麼畫(幾何與顏色的一張表)

元件不自己寫值,只掛 class。守它的兩支閘:靜態 `scripts/gates/static/focus-geometry-invariant.mjs`(沒有第四種幾何)、
動態 `scripts/gates/browser/focus-geometry-browser-audit.mjs`(真的按 Tab,量框有沒有被祖先裁掉、壓到鄰居)。

| 項目 | 值 | 住在哪 / 依據 |
|---|---|---|
| 線 | `outline: 2px solid var(--ring)`;填色元素上 `outline: 1px solid var(--on-emphasis)` | `styles/base.css` `:focus-visible` 全域規則(外描邊)、`@utility focus-ring-inset`(內描邊)與 `@utility focus-ring-inset-emphasis`(填色元素內描邊),值只寫這三處 |
| 顏色 | `--ring`(= primary);填色元素上 `--on-emphasis`(主色底上的前景,兩個主題都是白) | token owner `tokens/color/color.spec.md`;本檔不定值 |
| 位置:往外(預設) | `outline-offset: var(--stack-gap)`(2px);元件**什麼都不用寫** | `:focus-visible` 全域規則;user 2026-09-07 拍板用全域 `outline` |
| 位置:往內(四周最小淨空 < 4px) | `outline-offset: -2px`,寫 `focus-visible:focus-ring-inset`(真焦點)或 `focus-ring-inset`(虛擬游標,由元件 state 掛上) | 「問題二」;撐滿容器寬度的列(選單項 / 側欄選單鈕 `SidebarMenuButton` / tab)都屬此類 |
| 位置:往內,而且**元素自己的底色就是主色** | **1px `--on-emphasis` 白線,退 3px**,寫 `focus-visible:focus-ring-inset-emphasis`(日期格掛在填色格的 modifier 上:`[&>button]:focus-visible:focus-ring-inset-emphasis`) | 「填色元素上的內描邊」;現在是 DateGrid 的選中日 / 區間端點、SplitButton primary 的兩半 |
| 圓角 | 跟著元素的 `border-radius` | `outline` 原生行為 |
| 框圖層:框的一段被元素**自己**貼邊的內容疊住 | 幾何不變 —— 仍是 `focus-ring-inset`,改掛在與元素同形同大的 `::before` 上,被疊住的那一段(兩端各多 2px 縫)用遮罩挖空、露出真正的底。不能畫在元素本身:元素是那段內容的祖先,遮罩會連內容一起挖掉。目前唯一案例:FileItem compact 列底的進度條(FileUpload 清單列共用) | `components/FileItem/file-item.spec.md`「焦點框 × 貼著列底的進度條」;方向 user 2026-09-26 選,挖空與兩端的縫是 AI 推導 |
| 框圖層:往內畫,但元素的邊框正在說別的事(驗證錯誤的紅框) | 幾何不變 —— 仍是 `focus-ring-inset`,掛在邊框**裡面**那一層 `::before` 上,寫 `focus-ring-inset-in-border`(`styles/base.css`);直接掛在元素本身會把 1px 邊框蓋掉。目前:表格格子與併排欄位組裡驗證錯誤的下拉類欄位【AI 推導】 | `components/Field/field.spec.md`「Error × focus 疊加 canonical」 |
| 位置(捲動區:框被捲動內容裡**有定位的東西**蓋住) | 幾何不變 —— 仍是 `focus-ring-inset`,另在捲動區外層畫一層與捲動區同形同大、疊在捲動內容上面的框圖層(不挖空,框直接畫在內容上面;ScrollArea 的圖層 z 1、AppShell 主內容區的 z 20,兩者的捲動區不 `isolate`,裡面的全螢幕層才出得去)。框只畫在捲動區自己身上時,有定位的子孫(黏頂表頭、`relative` 的格與列)在它之後畫、蓋掉一段。目前:ScrollArea(Root 裡的一個元素,捲動區有焦點時才放進來)、AppShell 主內容區(主欄的 `::after`)、SurfaceBody(放在它前面的一個元素,位置照它量,有焦點時才放進來;例外見 `patterns/overlay-surface/overlay-surface.spec.md`「SurfaceBody」);DataTable 的捲動停點是同一個做法(`dtScrollStopRing`,停點 0 大小、自己畫不出框) | `components/ScrollArea/scroll-area.spec.md`「A11y 預設」;機制 `scroll-area.tsx` Root、`app-shell.tsx` 主欄、`overlay-surface.tsx` `BodyFocusRing`;閘 `scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`(C 框畫出來)。2026-12-16 BL-510 |
| 只准三種幾何 | 全域外描邊 / `focus-ring-inset` / 填色元素專用的 `focus-ring-inset-emphasis`;禁 `ring-offset-*`、禁 `focus-visible:ring-*`、禁手寫內描邊三件組(`outline-2` + `outline-offset-[-2px]` + `outline-ring`)、禁手寫其他退距 | `scripts/gates/static/focus-geometry-invariant.mjs` R1–R6 |
| 什麼時候畫(真焦點) | 瀏覽器 `:focus-visible`,**只修正瀏覽器跟本規則不一樣的地方**(第一個:單獨按下的修飾鍵不算鍵盤操作),一共四個差異:<br>**第一個**:滑鼠點過再按 Shift、或 Shift+點同一顆,Chromium 會畫框(只把帶 Ctrl / Alt / ⌘ 的按鍵排除在外,<https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/input/keyboard_event_manager.cc>)→ 不畫;真的按了別的鍵才回來。掛在自己定義了「修飾鍵+點擊」行為的控件(DataTable 排序區、列勾選框、表格根節點)。<br>**第二個差異**:唯讀的 `<input>` / `<textarea>` 滑鼠點下去瀏覽器也判要畫 → 不畫(規則二「唯讀的 Field 控件」列;`installReadonlyPointerFocusGuard`,元件不用接線)。<br>**第三個差異**:元件在**指標按下的那一下**自己呼叫 `focus()`,瀏覽器可能判要畫 → 不畫(`installPointerPressTracking`;Tabs 分頁、Slider 把手、DropdownMenu 觸發鈕、DatePicker 範圍模式起訖兩顆、DataTable 捲動停點掛 `pointerFocusGuard`)。<br>**第四個差異**(2026-12-23):點欄位標籤時焦點由 `FieldLabel` 程式交給控件(`components/Field/field.spec.md`「一個 Field 放一組控件」),那一下是指標點的 → 不畫(`focusFromPointer`)。<br>四個差異都靠同一個屬性 `data-pointer-focus`:掛著就不畫。它只掛在碰得到這四個差異的控件上,全域外描邊已經認它(`:focus-visible:not([data-pointer-focus])`);**這種控件若是往內畫**,class 寫 `focus-visible:not-data-pointer-focus:focus-ring-inset`,其他往內畫的寫 `focus-visible:focus-ring-inset`。<br>另一件事,不算在這四個裡:浮層被滑鼠收起、程式把焦點還給開啟者時也不畫 —— 還焦點的程式自己帶 `focusVisible: false`(`keyboard-model-canonical.md`「關了之後焦點去哪」),之後真的按了鍵才畫(跟用滑鼠直接點它一樣;`lib/overlay-focus-return.ts` `handFocusTo`,閘 `escape-and-focus-contract-invariant.mjs` F-return-ring-key) | 元件不判斷模態;四個差異都由 `lib/pointer-focus-guard.ts` 補,各家出處在該檔。閘 `modifier-click-focus-invariant.mjs`、`readonly-focus-pointer-invariant.mjs`、`pointer-focus-ring-inventory.mjs`(都在 `scripts/gates/browser/`) |
| 什麼時候畫(常駐清單) | 真焦點 = 瀏覽器 `:focus-visible`;容器 `aria-activedescendant` 型(TimePicker 欄)= 容器 `:focus-visible` 時畫在被指到的那一格(`time-columns.tsx` `group-focus-visible/listbox:`)。TimePicker 開啟時焦點放在 listbox(`PopoverContent` 的 `onOpenAutoFocus`),不放在第一顆選項 —— 不然框會留在那顆選項上,不跟著游標走 | 規則二;`virtual-cursor-modality-invariant.mjs` |
| 什麼時候畫(會搶反白的浮層選單,cmdk / Radix) | 反白是鍵盤搬的 → `focus-ring-inset`(cmdk 清單:焦點走到底部按鈕等別的東西上就收,`command.spec.md`「A11y 預設」);滑鼠搬的 → `bg-neutral-hover` | 規則二「反白來歷」;同一支閘 D 段 |
| 游標**不**帶什麼 | 不帶底色、不帶邊框變色、不帶文字變色 | 「一個項目只有一個指示器」;與選中 / hover 怎麼疊看規則二的疊加表 |

### 看不見的框圖層(2026-12-23)【AI 推導 2026-12-23,依同機實測】

**蓋滿一塊、不接指標的框圖層,平常要看不見的就 `invisible`、要畫框時才 `visible`;一直看得見的要自己一個合成層,用 `will-change: opacity`,不用 `transform`(分數倍率時線會落到別的裝置像素)。**
沒有顏色不等於看不見:瀏覽器照樣記一塊滿版的範圍,旁邊接指標的小東西一併進來,就判不出要捲哪一個盒,那一頁每次開始捲都要等主執行緒。
同一條也管只用來裁切或定位、裡面放著東西的滿版容器:容器與裡面接指標的東西各自一層(`will-change: opacity`;裡面的 z 值要跟外面比的,容器改用 `will-change: top` —— 一樣自己一層,但不自成疊放層,`agent-panel-fab.tsx`),不用「自己 `invisible`、裡面 `visible`」—— 讀屏快照會整塊略過,裡面的按鈕就不見了。框的樣子與出現時機不變。
目前照做的:AppShell 主欄的 `::after`,入口鈕外面的裁切框(`agent-panel-fab.tsx`),DataTable 外框那一圈;不用改的:分頁列上方放動作的那一層(`tabs.tsx`)—— 改成旁邊的箭頭自己一層(2026-12-25);ScrollArea(沒有焦點時沒有這一層)。AppShell 並存定位框本來就自己一層。Storybook 外殼自己的地標焦點框,由 `packages/storybook-config` 的 `managerHead` 藏起來。
原因與數字 → `../../src/components/DataTable/data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」;閘 `scripts/gates/browser/data-table-scroll-cost.mjs` S0d、S0e、S0f(Storybook 外殼)。

## 現行盤點(2026-09-06 實測)

當時數出來的結論:底色語彙(`bg-neutral-hover` 等)橫跨全 DS 上百處,所以它只能表達「滑鼠在這裡」與「選中」,不能再借給鍵盤游標當第三個意義。
用量會變,不抄在這裡;要用時現數,例:`git grep -n "focus-visible:" -- packages/design-system/src`。

## 已知未收斂(不得當成已定案)

- **DataTable 沒有列層級的鍵盤游標**(一般模式是 `role="table"`;試算表模式是 `role="grid"`(有子列時 `treegrid`),但完整的 APG grid 按鍵還沒做,見 `data-table.spec.md`「A11y 預設」)。要補之前先解三件事:
  `role="table"` 不能合法帶 `aria-activedescendant`;虛擬捲動下它指向的元素必須真的在畫面上;同一列在三個面板各渲染一次,游標歸哪一份還沒定。
- **cmdk 對捲動後補發的 pointermove 不設防(上游行為,沒有實測過)**:內容捲動後 Chromium 可能補發一個座標不變的 pointermove,cmdk 照樣把反白搬回滑鼠停留的那一項。
  DS 的 `markPointerGrab` 已忽略座標不變的事件(不會被畫成底色),反白跳動本身要改 cmdk。

## 來源總帳(M36:區分 user 拍板與 AI 推導)

規則一、規則二的 user 原話、AI 推導與撤回紀錄,以及一手來源連結(Sources)→ `focus-sources.md`。只在查這條規則是誰定的、或要改它之前讀。

---

# 焦點框決定程序(2026-09-07 user 拍板,可機械執行)

三個問題,依序問完就有唯一答案。

## 問題一:要不要畫?

**根本判準是「這個東西可不可以被操作」,不是「能不能被 Tab 到」。**
(user 2026-09-07 逐字:「要不要畫的根本決定因素是該元件可不可以被操作吧?不能被操作就不用畫,可以被操作才畫」)

| 可操作? | 該可聚焦? | 該畫框? |
|---|---|---|
| 可以 | **必須**(WCAG 2.1.1) | **要** |
| 不可以 | **不該**(它不該出現在 Tab 順序裡) | 不要 |

**「能不能 Tab 到」是果,不是因。** 兩者不一致時,是**可聚焦性**要改,不是靠畫框補救:

- **可操作但 Tab 不到** → WCAG 2.1.1 違規,讓它可聚焦,然後它自然就要畫框。
- **Tab 得到但其實不能操作**(`tabIndex ≥ 0`)→ **拿掉 tabIndex**,不是給它畫框:給一個沒有作用的東西畫焦點框,等於對鍵盤使用者說謊。

三種看起來不能操作、其實停得到而且要畫的:**捲得動的捲動區**(方向鍵捲得動它,`components/ScrollArea/scroll-area.spec.md`「A11y 預設」);
**停用但說明原因的控件**(`disabledReason`:停上去是為了讀到原因,`components/Button/button.spec.md`「disabled」段);
**一聚焦就打開資訊的觸發處**(字被截斷的 Tag、有名片的頭像、「+N」:停上去是為了看到全文、名片或名單;`components/Tag/tag.spec.md`、`components/Avatar/avatar.spec.md`、`components/OverflowIndicator/overflow-indicator.spec.md`「A11y 預設」)【AI 依這三份規格的現況補,2026-12-23】。

**按了之後自己變成不能操作、焦點還在它身上的**,看有沒有別的標記說得出「你在這裡」:有 → 不畫(`Steps` 跳過去的那一步,它自己的外環就是);
沒有 → 照畫到焦點離開(按到底的輪播箭頭、頁碼箭頭;`keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」)【AI 依這兩處的現況補,2026-12-24】。

可操作卻沒有瀏覽器那圈框的,只有「問題一之二」清單上的 A、B、C 三種。

判「Tab 到得了」看三件事,不是用猜的:原生可聚焦元素 / `tabIndex >= 0` / 該檔有沒有 `.focus()` 把焦點送過去(一串一站裡的其他項是 `-1`、由方向鍵送過去,照樣要畫框)。
**`tabIndex={-1}` 是「可程式聚焦、可點擊聚焦」,不是「不可聚焦」。** 浮層的殼就是這種:程式用 `.focus()` 把焦點送過去,不畫,`-1` 不必拿掉(「問題一之二」E 類)。

## 問題一之二:**框由誰畫**(2026-09-07 補;2026-09-09 依 user 拍板改寫)

瀏覽器預設那圈不是它的框,有四類(A、B、C、E;D 類已退役);其他節說「不畫那圈框」,都以這一張清單為準:

- **A、C:有框,只是不是瀏覽器畫的** —— 畫在被指到的那一項上(A);或由欄位邊框轉主色、祖先、自己的框圖層來畫(C)。
- **B 插入點控件:可操作的東西裡唯一沒有框的** —— 閃動的插入點就是指示。
- **E 浮層的殼:不可操作,所以不畫** —— 只是浮層打開時程式暫放焦點的地方。

其他**不可操作**的東西不在這裡(問題一已經答完:不該可聚焦;標記寫 `N`)。

**共同前提**:四類都要指得出**承擔者是誰**(file:line)。指不出來就是要畫,沒有第五類。(「file:line」= 指得到那個位置,實際寫法照下一行;E 類的承擔者寫「浮層開啟時的程式落點」就算答完,裡面沒有控件時也一樣。)
**指標怎麼寫**:別檔的承擔者一律寫**宣告名** `檔名.tsx#宣告名`(物件裡的一項寫 `檔名.tsx#宣告名.鍵`),不准寫行號 —— 別檔上方多一行註解,行號就指錯;`檔名.tsx:行號` 只准指同一個檔。
`scripts/gates/static/focus-suppression-registry.mjs` 逐個驗:指標要指得到,而且指到的程式真的有畫框。

| 類 | 判準(**看什麼**) | 框由誰畫 | 實例 |
|---|---|---|---|
| **A. 虛擬游標／程式游標** | 它身上有 `aria-activedescendant`;或它是函式庫管理游標的項目(cmdk `data-selected` / Radix `data-highlighted`);或游標由元件 state 管,瀏覽器的 `:focus-visible` 看不到 | **元件自己**:框畫在被指到的那一項上(`focus-ring-inset`),容器抑制瀏覽器預設外框 | DataTable 根(試算表模式的格游標,框由 `data-table-interaction-layer.tsx` 畫)/ TimePicker 欄(`time-columns.tsx`)/ DropdownMenu 項(`dropdown-menu.tsx` `radixCursorClass`)/ CommandItem(`command.tsx`) |
| **B. 插入點控件** | 標籤名是 `input`(`type` 未指定 / text / search / email / url / tel / password / number)或 `textarea`,或元素帶 `contenteditable`。看標籤,不看它屬不屬於 Field 家族;`type="checkbox"` / `"radio"` / `"range"` 沒有 caret,不是插入點控件,照規則二畫框 | **唯一不畫框的例外**:指示 = 閃動的插入點(caret);Field 家族再加欄位邊框轉 primary | Input / Textarea / Combobox / DatePicker / Command 與 SelectMenu 搜尋框 / AgentPromptInput |
| **C. 祖先畫框(邊框轉色)** | 從**自己往上**找,有元素在聚焦時改邊框(`focus-within:` / `:has(…:focus-visible)` / `focus-visible:border-`),或自己的框圖層在畫(`::before` / 撐滿整張卡的 `::after`) | **那個元素**(可以是自己這圈外框);它就是這個 tab stop 的框 | 欄位外框自己(Combobox / TimePicker 觸發器,承擔者 `field-wrapper.tsx#fieldDefaultChromeCompounds`)/ 祖先畫(InlineEdit 外層 div 的 `[&:has(button:focus-visible)]:border-primary`)/ 框圖層(FileUpload 清單列 `focus-visible:before:focus-ring-inset`、`_board-card.tsx` 卡片標題鈕 `focus-visible:after:outline-<寬>`【AI 推導:照抄的畫面不動,只補登記】,承擔者寫那一行的 `檔名.tsx:行號`,同檔) |
| **E. 浮層程式落點** | 它 `tabIndex=-1`,而且是浮層開啟時被程式 `.focus()` 的殼 | **回問題一**:殼本身不可操作 → 不畫;`-1` 是 Radix 設的,不必拿掉。若某個殼是 `tabIndex≥0` 的空焦點站,修法是**拿掉 tabIndex**,不是畫框。內部控件各自有指示 | Popover / HoverCard / DropdownMenuContent / FileViewer / Dialog / Sheet(裡面沒有可聚焦控件時,開啟落點退回殼本身,也不畫)/ AgentPanel 面板殼(面板裡沒有輸入盒時才落在殼上;它的 `-1` 是元件自己寫的) |

B 類不需要再加一個框:1px 邊框轉色對頁面底色實測淺色 5.19:1 / 深色 5.35:1,高於 [WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast) 要求的 3:1;
「指示器面積至少相當於 2px 厚周長」是 [2.4.13](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance),等級 AAA。

### 一個承擔者只能服務一個 tab stop

**規則:同一個承擔者被兩個以上 tab stop 共用時,每一顆必須另有自己的區分指示** —— 照規則二,就是**每一顆畫自己的焦點框**。
例:DatePicker 範圍模式的起日、迄日兩顆按鈕罩在同一圈欄位邊框裡,邊框只說得出「焦點在這個欄位」。所以兩顆各自 `focus-visible:not-data-pointer-focus:focus-ring-inset`(四周淨空 3px < 4 → 往內),欄位外框照 Field state machine 一起轉主色(可編輯的欄位都這樣;唯讀的不同,見規則二「唯讀的 Field 控件」列);
主人 `components/DatePicker/date-picker.spec.md`「Active-end 機制」。

`scripts/gates/static/focus-suppression-registry.mjs` 把同檔內承擔者相同的 C 類分組,≥ 2 個就要求每一處後 8 行內有 `focus-visible:` 的非 `outline-none` 樣式。

### C 類為什麼是「從自己往上」而不是「往上」

關著的觸發器(`combobox.tsx`、`time-picker.tsx` 用 `fieldWrapperStyles` 的那個元素),**元素本身就是那圈欄位外框**,`focus-within:!border-primary` 在自己拿到焦點時也會命中 —— 它有畫,只是用邊框轉色。
所以檢查範圍含自己,問的是「這圈指示存不存在」,不是「畫在誰身上」。邊框轉色就是它的框,全域 `:focus-visible` 外框要抑制(`field-wrapper.tsx` 的 `focus-visible:outline-none`),否則 Combobox 與 Select 類會長成兩種樣子。
驗證錯誤時邊框不轉色,這圈指示就不存在 → 走到下表第 6 步:要畫(規則二那一列的例外)。

### 判斷程序:六個**查得到答案**的問題,照順序問,問到 yes 就停

| 步 | 問題(去看什麼) | yes → | 承擔者寫什麼 |
|---|---|---|---|
| 1 | **它不可操作嗎?**(沒有 onClick / onKeyDown、也不是原生互動元素;捲得動的捲動區、一聚焦就打開資訊的觸發處都算可操作。浮層開啟時被程式 `.focus()` 的殼不在這一步判,直接看第 2 步) | **不畫**,而且要拿掉 tabIndex。這張表不適用 | `N`(= 不適用),寫「不可操作」 |
| 2 | **它的 `tabIndex` 是 `-1`,而且是某個浮層開啟時被程式 `.focus()` 的殼嗎?** | **E** — 不畫;它的 `-1` 是 Radix 設的,不必拿掉 | 「浮層開啟時的程式落點;內部控件各自有指示」 |
| 3 | **它身上有 `aria-activedescendant`,或它是 cmdk / Radix 管理游標的項目,或它的游標是元件 state 管的程式游標(框由別檔畫)嗎?** | **A** — 容器不畫瀏覽器那圈,框由元件畫在被指到的那個元素上(常駐清單:容器的 `:focus-visible`;會搶反白的選單:鍵盤來歷 `useCursorMover`;程式游標:畫框的那一檔) | 那個元素／那條 class 的位置(例:`time-columns.tsx` 的 `group-focus-visible/listbox:aria-selected:focus-ring-inset`;別檔 = `data-table-interaction-layer.tsx#CELL_RING_STYLES.selected`)|
| 4 | **它的標籤名是 `input`(文字類)或 `textarea`,或帶 `contenteditable` 嗎?** | **B** — 不畫,插入點(caret)就是指示 | 「caret」,外框另有 focus 樣式時一併寫上 |
| 5 | **從自己往上找,有沒有元素在聚焦時改邊框?**(`focus-within:` / `:has(…:focus-visible)` / `focus-visible:border-`;或自己的 `::before` / `::after` 框圖層在畫) | **C** — 不另外畫外框,那圈就是指示 | 那個元素的位置(寫法照上面「指標怎麼寫」)與 class(自己也算)|
| 6 | **以上皆否** | **要畫**(幾何走「框怎麼畫」) | — |

**沒有第七條。** 走到第 6 步就是要畫,不能再發明理由。
順序不可調換:浮層落點排第 2,是因為它最容易被誤判成 A(兩者都是「容器拿到焦點」),差別是它沒有 `aria-activedescendant`。

---

## 問題二:畫在外面還是裡面?

量的是「**拿到焦點的那個元素**」,不是它住的容器(SelectMenu 量的是選項,不是會捲動的清單)。

**判準(user 2026-09-07 16:10 原話〔UD-D08〕):**

> 「我只能說我預期的元素的鍵盤焦點邊框預設就是往外長,若元素可能合法被塞在四周沒有足夠視覺空間的地方才會往內長」

機械化的量法:量「被聚焦的那個元素」四邊到最近**正當障礙**的距離,取最小值。
**≥ 4px → 往外**(`outline-offset: var(--stack-gap)` = 2px)/ **< 4px → 往裡**(`outline-offset: -2px`)。

一個元素四邊同一種畫法:取四周最小值,不逐邊混搭。

### 「正當障礙」—— 這是本判準最容易做錯的地方

障礙 = 會碰撞的鄰居 **或** 會切掉框的邊界。但**它必須是設計上真的存在的邊界,不是一個 bug 造出來的**。

**量到 < 4px 時,第一個問題永遠是「這個障礙為什麼在這裡」,不是「那就往內畫」**
(user 2026-09-07「若該元素四周的視覺就是空蕩蕩的,到底為何要往內描邊?」)。問句:如果這個障礙消失,畫面會不會壞?

- 會壞 → **正當,往內**(例:tab 的高度就等於分頁列高;日期格之間的 4px 縫裡跑著區間 track 與預覽框)。
- 不會壞、甚至更好 → **不正當,去修它,然後往外**(例:表格勾選框外面包了一層用不到的文字截斷 `truncate min-w-0`)。
- **疊層/徽章不算鄰居**:疊在一起的頭像、角上的徽章是同一組東西的疊放。所以 Avatar / PeoplePicker 的移除 × 往外。

### `overflow` / 可捲動與否**完全不進判準**(2026-09-07 三次訂正)

元素四周的空間會跟著元素一起捲;裁切邊只有在元素本來就貼著它時才是障礙,而那就是「淨空 < 4px」。**量距離而已**,不看 `overflow` 寫了什麼、不判斷容器會不會捲、不加 `scroll-margin`。

容器永遠不會捲、四周也很空卻寫了 `overflow` → 先問它為什麼存在,不要讓焦點框去遷就它;沒有用途的記進根因清單,不要只改焦點框
(user 2026-09-07「甚至其實可能值得討論的是這種元件到底為何要設定 overflow 吧?」)。

### 同一個元件會不會有兩種畫法?(2026-09-09 user 問;AI 依既有判準推導,無新取捨)

**一個元件一種畫法。** 量的是它在**設計上的位置**四周有多少正當淨空,不在執行期逐個實例量。

- 規格允許的位置裡有一種是貼邊的 → 那個元件整個往內,不是「有空就往外、貼邊才往內」。真的有兩種正當位置、淨空又不同 → 那是兩個元件(或一個 variant),在規格裡分開命名。
- 同一個底層元件被**另一個元件**放進貼邊的位置 → 往內寫在**那個外層元件**的規格與 class 上,底層元件維持預設往外(例:Tag 的移除 × 寫在 TagDismiss,同一種行內動作鈕在別處往外)。

### 填色元素上的內描邊(2026-09-23 user 拍板)

位置判準照舊(淨空 < 4px 才往內);這一節只講**往內畫、而且元素自己的底色就是主色**時,線要換成什麼:藍線畫在藍底上看不見;白線貼最外圈只是把藍底削小一圈
(user「否則整個選中狀態只會看起來是比較小的藍底?」)。所以白線退進去、外圈留藍 = **1px 白線退 3px(D)**。

- user 2026-09-23 在兩個候選畫法 C(2px 白線退 4px)與 D 之間拍板 D(跟上面的 A–E 類無關):「我會想要選D,因為 c的白線幾乎要切到文字了」。28px 的日期格裡,D 讓兩位數字離線還有 2px;Carbon 的選中日也是這組數字(<https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/date-picker/_flatpickr.scss#L561-L571>)。
- 幾何只住 `styles/base.css` `@utility focus-ring-inset-emphasis`,元件只掛 class;非填色格照舊 2px 藍線。
- **不外擴**:它只是「往內」在填色底上的變體。往外畫的填色元件(單獨的 primary Button)框在頁面底上,不適用。再有新的「往內 + 填色」,先量兩件事:線外還留得住一圈底色、線內留得下內容。
- 閘:`focus-geometry-invariant.mjs` R6(禁手寫其他退距)、`scripts/gates/browser/datepicker-range-preview.mjs`(量兩種格的 outline)。

## 套回實測值驗證(每一列只有一個答案)

| 元件 | 四周最小淨空 | 結論 |
|---|---|---|
| 選單 / 下拉的選項(SelectMenu 等) | **0**:撐滿列、選項之間沒有縫 | **內 −2px** |
| Tabs trigger | **0**:tab 高 = 分頁列高 | **內 −2px** |
| AgentPanel 思考過程 | **8**:下面緊貼的收合盒是透明的兄弟節點,不裁也不畫東西,不算障礙 | **外 +2px** |
| DateGrid 日期格 | 格間 4px,**但縫裡跑著區間 track 與預覽框** → 被正當障礙佔用 | **內 −2px**;藍底格白線退 3px |
| Calendar 唯讀日期格(`readOnlyDates`,焦點在格子本身) | **0**:格線相鄰 | **內 −2px** |
| Calendar「+N」清單裡的事件列 | **0**:第一列貼著內文捲動區的頂邊 | **內 −2px** |
| Calendar 事件列與跨日長條(含 `renderEventTile` 自訂方塊外層) | **4**:列距 4、格子內距 4 | **外 +2px** |
| Calendar「+N」(按鈕,佔第 k 列) | **4**:上方列距 4、左右與下方格子內距 4(`scripts/gates/browser/calendar-month-invariant.mjs` ML 區塊量) | **外 +2px** |
| 行內動作鈕(ItemInlineActionButton:側欄的 SidebarMenuAction / 樹 / 歷史列 / 欄位尾端 / 表頭選單 / Breadcrumb 省略號)。按鈕盒 16(lg 20),框從盒量;滑過的底色 18(lg 22),每邊比盒大 1 | **4**(最小的是 Breadcrumb 兩側的分隔符) | **外 +2px** |
| PeoplePicker / Avatar 的移除 × | 12px 鈕;左右是疊在一起的頭像,不算鄰居 | **外 +2px** |
| 分頁列的按鈕(上一頁 / 頁碼 / 下一頁) | **4**:鈕間 4px,沒有裁切邊 | **外 +2px** |
| **Tag 的移除 ×** | **3**(sm **1**):16px 鈕住在有邊框、`overflow-hidden` 的 Tag 裡 | **內 −2px**,寫在 `tag.tsx` TagDismiss |
| SplitButton 的兩半 | **0**:另一半緊貼著 | **內 −2px**;primary 白線退 3px |
| 驗證錯誤的下拉類欄位,單獨一格 | **4**:上面是標籤、下面是錯誤訊息 | **外 +2px** |
| 同一種欄位,在表格格子、併排欄位組裡 | **0**:格線 / 鄰居緊貼著 | **內 −2px**,畫在紅框裡面,寫在 `field-wrapper.tsx` naked × error 與 `field-control-group.tsx` |

4.00 算放得下。**判準改版,一律連帶重跑上面這張結論表**:只改判準的敘述、不重判舊結論,文件就會自我矛盾。
已經往內的站點也要驗:`focus-geometry-browser-audit.mjs` 會用往外的幾何重算,放得下就指名它。

## 不需要為它開分支的兩件事

- **元素太小畫不了內描邊**:DS 內不存在。最小是 12×12 的移除鈕,內描邊往內 2px 仍留 8px 核心。
  (幾何上限:元素 < 8px 時內描邊會吃掉本體。若未來出現,那是設計問題不是幾何問題,單獨處理。)
- **元素自己的圓角與 `overflow: hidden`**:`outline` 跟隨 `border-radius`,也不會被元素自己的 `overflow: hidden` 裁掉(實測;裁的只有祖先),都不影響判準。

## 這條規則的來源總帳(M36)

往外 / 往內、4px 算不算、填色白線(1px 白線退 3px(D))、框圖層:每一條的 user 原話與 AI 推導 → `focus-sources.md` 同名段落。只在查這條規則是誰定的、或要改它之前讀。
遷移經過、舊判準與撤回的建議 → `../skills/design-system-audit/references/historical-bugs.md`「焦點框規則:搬出的經過」。
