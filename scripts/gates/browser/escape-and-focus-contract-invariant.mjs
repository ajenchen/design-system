#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「**按住 Enter 或空白鍵打開、關掉**:焦點換了地方之後,同一次按住的重複按鍵不算數,放開才照常」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#A11y 預設 「觸發鈕的 `aria-controls` 指到那個 `id`」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「Radix 的 `aria-controls` 必解析到已掛載的 panel」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#A11y 預設 「**浮層關掉還回來的焦點不切換分頁**」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#A11y 預設 「焦點停在外面那一個上時,由它當觸發點」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#消費者變異點(hook options) 「值的全文一律由整個欄位出、離外框 8px」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#消費者變異點(hook options) 「清單、日曆、時間面板打開的那一刻,已經出來的提示收掉」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#公開與用法(2026-12-05) 「**`ref` 掛在放字的那一格**,不掛外面整顆」
 * @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#`open` 控制而非條件 wrap(canonical) 「掛上時還沒有、之後才換出連結的(交給它的內容換了,或裡面的元件自己換的),焦點第一次進到裡面的那一下當場量完、掛好」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單行溢出 「焦點在「+N」上、全部放得下而「+N」不見了 → 交給這次放回來的第一顆(它的移除鈕或頭像),放回來的都沒有東西可停(唯讀的純文字標籤)→ 交給欄位;停用的欄位自己也停不住 → 交給它原來位置的下一站,沒有才上一站」
 * @implements packages/design-system/src/components/Tag/tag.spec.md#A11y 預設 「握著焦點時變寬、不再截斷 → 焦點留到使用者離開,那之後不進 Tab 序」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit — per-column opt-in 「照樣離開編輯、還原選取,只是不呼叫 `onCellCommit`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「還停在清單打開時選著的那一項(清單開著時外面換了值」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「`F2` = 收起,跟 Escape 同一條收尾」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit — per-column opt-in 「選了繼續編輯,浮層收起才結束」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#本 DS 的兩個消費者 「存下打的字、收起浮層,回格導覽」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「焦點在列裡的控件、格,或在那一列開出來的選單、`Popover` 裡時,那一列留在虛擬範圍裡」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「捲動不搬焦點、不改捲動位置;產品把焦點移走了,那一列就照常拆」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「資料重抓、前面插了列,照列 id 認得同一列;那一列在畫面外被拿掉時,焦點照「刪除一列後焦點去哪」接到別列,畫面不捲」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九、Row Actions 「焦點在子列時,產品從外面把上層收起、或那一列被移到收著的列底下 → 收起的那一列的同一個控件」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#鍵盤移除接力 > 規則 「樹狀表:焦點在子列,產品從外面把上層收起,或把那一列移到收著的列底下」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「看不到時按其他鍵只把觸發點捲回畫面、那一下不執行(不能讓人執行看不到的東西)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「焦點在裡面時留在裡面(BL-1234):捲回來接著用,`Esc` 照常收起、還給觸發點」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#焦點離開網頁也收 「焦點不在面板裡時,從頁面第一格按 Shift+Tab、從最後一格按 Tab 走到瀏覽器的工具列,浮層跟著收起,不留在畫面上(DS 覆寫,BL-911)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#焦點離開網頁也收 「內容掛著的期間在頁首與頁尾各放一個看不見的護欄;沒打開的 Popover 不多放任何東西」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#焦點所在的控件自己那一層也算一層 「控件還有東西可撤銷時,這一下 `Esc` 由控件撤銷,浮層不關;控件乾淨後,下一下才輪到浮層。」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#焦點所在的控件自己那一層也算一層 「控件自己的彈出層(清單 / 日曆)開著時,彈出層才是最內層:這一下只關彈出層,控件**不得**同時回復。」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#鍵盤支援 「第一下回到存著的那一份、viewer 不關,第二下才關」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#鍵盤支援 「第一下回到目前的比例」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#按了之後自己變停用 「**焦點留在那顆按鈕上,不掉到 `<body>`**」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#長清單只畫看得到的列(`virtualScroll`) 「**預設 `false`,不開就跟以前完全一樣**:每一列都在 DOM。」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#長清單只畫看得到的列(`virtualScroll`) 「方向鍵、`Home` / `End` 走到真正的下一列與真正的頭尾(停用的列照樣跳過)」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#長清單只畫看得到的列(`virtualScroll`) 「選單打字跳到項目」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#長清單只畫看得到的列(`virtualScroll`) 「每一列都標 `aria-posinset` / `aria-setsize`」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#長清單只畫看得到的列(`virtualScroll`) 「上面多出或少掉幾筆,看到的那幾筆留在原處」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「`Tab` 停在清單,`↑` / `↓` 換列,`Enter` 或空白鍵選這一列(勾選清單 = 勾 / 取消),再按 `Tab` 離開到底部按鈕;浮層打開時焦點也落在清單」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「沒有一列 `↑` / `↓` 停得到時(空的、載入中、全部停用)也不佔,浮層打開時焦點照「開啟落點」往下找。」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「全部停用但帶 `disabledReason` 的停得到,照樣佔一站,打開時焦點一樣不落在清單。」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「搜尋框、選項、停用後來才換的,當下跟著改。」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「**焦點交接:離開 Toast 時,焦點去使用者要去的地方**」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「離開(Tab、點別處、按 ×)就恢復」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「**Tab 只停按鈕**」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#邊界案例 「後面那幾則不高過最前面那則」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#層級 「點 Toast、焦點進到 Toast 都不算點外面、不關它們」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Creatable 「單選選完收起、多選不收,跟選既有選項同一條」
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「清單正開在欄位上方 → 提示首選改成下方,不蓋清單」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#游標指引 「跟外框一樣 `cursor-pointer`:按下去是開關清單」
 * @implements packages/design-system/src/components/Select/select.spec.md#tag 模式 「標籤自己不出、不多一個 Tab 停點」
 * @implements packages/design-system/src/components/Select/select.spec.md#建立新選項 「create row 選取後跟選既有選項一樣收起,search 隨收起清空」
 * @implements packages/design-system/src/components/RadioGroup/radio-group.spec.md#邊界案例 「跟直接寫一樣,檢視 / 唯讀模式照樣顯示選中那一項的名稱」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#menu — 水平捲動 + show-all navigator dropdown 「用 Fragment 包起來或條件渲染的 chip 逐一列進選單」
 * @implements packages/design-system/src/components/Field/field.spec.md#邊界案例 「標籤、控件、說明各自回到自己的位置,跟直接寫一樣」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#3. AgentConversation(訊息卷軸區) 「**用 Fragment 包起來的訊息逐則算**」
 * @implements packages/design-system/src/components/Steps/steps.spec.md#邊界案例 「一個步驟裡的名稱、說明、內容用 Fragment 包起來,跟直接寫一樣」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#邊界案例 「中段項無 `href` 仍渲染 `BreadcrumbLink`,輸出 `<span>`」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#鍵盤操作 「打字元自動跳到 **label 符合**的 item(`virtualScroll` 時沒畫出來的也找得到)」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「開著時按 ⌥T / Alt+T,焦點進 Toast、`Tab` 走到 `action` 與 ×,離開後回對話框裡原本那一格」
 * @implements packages/design-system/src/components/Toast/toast.spec.md#A11y 預設 「這時按 `Esc` 只離開 Toast(同一下 sonner 收合展開的清單),對話框留著,再按一下才關」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#單一路徑（不分裝置） 「沒開搜尋 = 沒有輸入框,寫在觸發區本身」
 * @implements packages/design-system/src/components/TreeView/tree-view.spec.md#結構 「條件渲染沒成立的(`false` / `null` / 只包著它們的 Fragment)不算有 children」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#邊界案例 「`BreadcrumbItem` 可以用 Fragment 包(`map` 出「項目 + 分隔」成對的寫法)」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#Single-line + Overflow / 長路徑處理(2026-05-10 升級) 「**收進 ⋯ 的那一層,做的事跟展開時一樣**」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#驗證 「走 `../Field/field-edit-keys.ts` `editSettleKeyProps`(全 DS 就地編輯鍵盤結算 SSOT:IME guard + preventDefault —— 不擋預設,同一下 Enter 的 keypress 會落到剛聚焦的鉛筆上把編輯重開),焦點在 commit 之後、只在真的掉了才搬;網址無效那一下沒有離開編輯,之後使用者自己點去別處就照他點的,不把焦點拉回鉛筆」
 * @implements packages/design-system/src/components/Input/input.spec.md#A11y 預設 「`endAction` 按下後那顆消失(例:有值才顯示的「清除搜尋」)— 焦點回輸入框,不掉到 `body`(`../../../ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 `body`」;實作 `../Field/field-end-actions.tsx`)。」
 * @implements packages/design-system/src/components/Input/input.spec.md#A11y 預設 「按鈕還在(含只換名字的「顯示密碼 ↔ 隱藏密碼」)、或使用端已把焦點移走就不動」
 * @implements packages/design-system/src/components/NumberInput/number-input.spec.md#A11y 預設 「`endAction` 按下後那顆消失(例:有值才顯示的清除 ×)— 焦點回輸入框,不掉到 `body`(規則與實作同 `../Input/input.spec.md`「A11y 預設」)」
 * @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Right panel 「收起時焦點在面板裡(×、面板裡按 ⌘.)→ 還給開啟它的元素(從小面板、選單裡打開的:那一層還開著 → 裡面那一顆,收了 → 它的觸發鈕);開啟者不在了 → 後備 `#app-shell-main`(全 DS 一支 `../../lib/overlay-focus-return.ts`,WCAG 2.4.3)。焦點在面板外時不搬。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-aside-return / F-aside-fallback。」
 * @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Keyboard shortcuts 「modal 開著時不接,與 ⌘B 同兩條;例外也相同:焦點在自己的 Menu 浮層裡時照接,Right panel 開著就收起、關著就打開」
 * @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Keyboard shortcuts 「這一頁沒有給 `aside` 就不接、不攔:接了畫面沒有反應,開關卻記成開,換到有面板的頁時面板自己打開」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#持久化與快捷鍵 「在浮層裡按的 ⌘B 不得切到背景頁的側欄、不得寫 cookie」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#持久化與快捷鍵 「不能只看 `aria-hidden`,頁面有 `aria-live` 區(AI agent 對話區)時 Radix 會保留它的祖先不標」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#放不下時(AppShell 的 Menu) 「被蓋住的那一份不畫浮層」
 * @implements packages/design-system/src/components/Command/command.spec.md#定位 「比對前去掉頭尾空白(cmdk 自己不去,「日本 」會找不到「日本」)」
 * @implements packages/design-system/src/components/Command/command.spec.md#定位 「搜尋字清空後清單回到原本的順序」
 * @implements packages/design-system/src/components/Command/command.spec.md#定位 「焦點停在列裡的鈕上就留在那一顆,列自己記住的事也還在」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「`CommandEmpty` 放的內容比外框高時,那一塊自己捲」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#遠端搜尋 「順序照原本的清單」
 * @implements packages/design-system/src/components/DateGrid/date-grid.spec.md#A11y 預設 「**按 ‹ › 換月,焦點留在按的那一顆**(可以連續按)」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「Enter / Space(focus 在全選按鈕,或 `footer` 放的按鈕)— 按那一顆按鈕,不會動到反白的那一項」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「焦點在列以外、同一個面板裡的按鈕或連結上(例:選單底部的「全選」「新增來源」)時,`Enter` 也是按那一顆,不選反白列」
 * @implements packages/design-system/src/components/Command/command.spec.md#A11y 預設 「按 `↑` `↓` `Home` `End` 是搬反白,焦點跟著回 home,接著按 `Enter` 選的就是反白列」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「非搜尋模式開啟時 DOM 焦點落在清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`)」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#A11y 預設 「不可打字時清單 `[cmdk-list]`(`handleNonSearchableAutoFocus`),讓 cmdk 內建方向鍵 / Enter / Home / End 導覽生效,而且反白的 `aria-activedescendant` 就寫在握著焦點的這個元素上,讀屏一打開就念得出反白的是哪一項」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#A11y 預設 「點 / Tab 到下一欄 — 提交,焦點在那一欄;輸入框等焦點落定才換回連結(`../../lib/focus-landing.ts`,InlineEdit 同一支)」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#互動模型（view ↔ edit 二態 canonical;hover 是 view 子態） 「點的是別的欄位時,輸入框等焦點落到那一欄才換回 view(`../../lib/focus-landing.ts`;失焦當下就換,放在 Dialog 裡焦點會落到對話框外框)」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#互動模型（view ↔ edit 二態 canonical;hover 是 view 子態） 「還沒改 → 編輯的內容跟著換,離開不提交;正在改 → 留著使用者打的,離開提交打完的那一份」
 * @implements packages/design-system/src/components/InlineEdit/inline-edit.spec.md#A11y 預設 「值放不下時同時出全文提示」
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#驗證 「正在打的字留著、輸入框不換成連結,離開時提交打完的那一份;沒有要改就換成新值,不提交」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#InfoPanel 規則 「正在改時外面換了說明(晚存完、別人改了),先留使用者打的字;沒有要改就換成新的」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「焦點在常駐區域內時的 Esc 也不關對話框,留給那一區的控件;焦點回到這一層再按才關」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「AI agent 的入口鈕除外:面板收起後焦點在它上面,按了照舊關這一層」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「focus 只認看得見的焦點(`:focus-visible`):滑鼠關掉對話框後由程式還回來的焦點、滑鼠點下去的焦點都不開卡;卡片已經開著時點觸發點,卡片留著(中間也不收;按右鍵、觸發點自己或包著它的欄位會打開選單、清單、對話框的照收,不讓兩個疊在一起【AI 推導 2026-12-28】);手指點一下拿到的焦點照開」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「卡片一收起(`Esc`、滑鼠移開)就還給 trigger,剛收起的卡片不因此再打開」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「收起之前排的「打開」不算數(滑進卡片、滑回 trigger 都會再排一次),0.7 秒內不自己再打開;正在淡出時滑進去也不算。移開再滑過、或鍵盤走開再回來,照樣打開」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「trigger 自己不見了(名片裡按「移出」、別人刪掉那一列;卡片一起不見、正在收起,或從卡片開的對話框還開著)→ 它原來位置的下一站」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「焦點不在任何一個停點上,而剛用指標按過的按鈕、連結沒有拿到焦點、還在畫面上 → 就是那一顆:Safari 按按鈕不給焦點」
 * @implements packages/design-system/src/components/HoverCard/hover-card.spec.md#A11y 預設 「trigger 停不住焦點(沒補 `tabIndex` 的字)→ 往外第一個停得住的(對話框裡 = 對話框本身),都沒有就不搬」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「滑過才開的卡片(`HoverCard`):用滑鼠按過裡面的按鈕之後收起 | 打開它的那一顆(卡片不自己再打開)」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#分組（group） 「`group` 對不到任何一個 key 的選項跟沒填一樣:列在最前面、沒有標題那一組」
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#架構 「「全選」「取消全選」都不碰停用的選項:沒選的不會選到,已選的留著」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#共享 contract(2026-05-12 Stream C — Selected renderer / Placeholder vocabulary / Cell surface) 「`Combobox.tagRenderer` / `renderHiddenTag` 4 mode 全接,只有 edit 收得到 `onRemove`」
 * @implements packages/design-system/src/components/DatePicker/date-picker.spec.md#元件封裝慣例例外說明(稽核第 9 維) 「`ref` 與剩餘 DOM attrs `...props` 都落在**當前 mode 的 root wrapper**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「浮層的名字(`aria-labelledby`)指到的標題只是名字,不是觸發鈕」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「它原來位置的下一站(同按 `Tab`;同一個位置又畫回來的就是它),沒有才上一站;連排在它前面的那一個也一起不見、認不出位置 → 還在的那一塊裡第一站;只在它原來那一層裡找」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「進來之前焦點不在任何一顆上(頁面一打開就選好,第一下就用滑鼠按)→ `BulkActionBar` 當成從它服務的清單進來」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#鍵盤移除接力 > 規則 「不是使用者自己按的(別人刪了它、它變成不能移除而 × 不見)也照這幾條。」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「換到另一頁(開啟者連頁面外殼一起不見,認不出原來的位置)」
 * @implements packages/design-system/src/components/Accordion/accordion.spec.md#A11y 預設 「焦點接到那一段的 trigger、捲進畫面;trigger 停用 → 它的下一站;整段拿掉、或產品自己把焦點搬走 → 不動」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#5. AgentThinking(思考塊) 「回覆完自動收合時焦點還在步驟的連結上 → 標題」
 * @implements packages/design-system/src/components/Alert/alert.spec.md#A11y 預設 「同一下關掉 Alert 又開對話框也一樣:對話框關閉後,焦點回進 Alert 之前的那一顆」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#七、Column Type 「檢視跟編輯同一種寫法,都是日期加時間」
 * @font-independent: 量字寬的只有 F-tag-late-remove 一列:標籤是英數字「Q3 supplier 2026」,框的寬照當下量到的字現算,再多一顆移除鈕看有沒有重判;不靠中文字寬(BL-276)。
 * @gate-contract
 *   保證: 「這一下 Esc 由誰處理」與「焦點不掉到 body」兩條跨元件規則(ds-canonical/references/keyboard-model-canonical.md
 *        「焦點所在的控件自己那一層也算一層」「按了之後自己變停用:焦點留在原處」「關了之後焦點去哪」)在**每一個宣告了自己有一層的 DS 控件**上
 *        都真的成立 —— 把它放進 DS Dialog / Popover 裡用真鍵盤走:控件還有東西可撤銷時第一下 Esc 由控件撤銷、浮層不關,控件乾淨後下一下才關;
 *        整段過程焦點從不落在 body;控件自己的彈出層開著時那一下只關彈出層、不回復;拖曳中只取消拖曳;
 *        表單接線到得了 Combobox(name / Esc 層 / 焦點);開啟彈出層不算離開欄位(必填錯誤不會先長出來);
 *        沒有觸發點、從選單項開的對話框關閉後焦點回選單的觸發鈕;移除集合裡的一項後焦點接給下一顆 ×(2026-11-29 起含產品自組清單用的公開做法
 *        focusAfterCollectionRemoval:中間 → 下一列、最後 → 上一列、清空 → 退路 fallback、焦點不在清單裡不動;keyboard-model-canonical.md「鍵盤移除接力」);
 *        就地編輯按 Enter 提交後不會把編輯重開;就地編輯換成自訂編輯控件(renderEdit = Select / 可打字 DatePicker)也是一層 —— 先關控件自己的選單 / 日曆、控件自己的草稿先還原、再取消編輯、才關浮層,
 *        而且進編輯時焦點落在控件上(2026-11-25);AgentPanel 輸入盒按附件 × 焦點不離開 textarea;按到底而自己停用的按鈕握著焦點;
 *        可打字日期欄位收起日曆後焦點回輸入框;AgentPanel 改名對話框照表單可執行層(Esc 兩層、取消不落空、「儲存」沒改 / 空白停用、有字可按 —— 2026-11-17 起照「Submit Button 狀態」第二 + 第三列);
 *        宣告了 Esc 層卻沒有處理的那一下不會困住使用者(consumer 蓋掉 getInputProps 的 onKeyDown、DataTable 游標的欄被隱藏);
 *        試算表 DataTable 連結格 / 開關格的格內模式(Enter 進到格裡的連結 / 勾選框)也是一層:先回格導覽、再清游標、才關浮層(2026-10-13);
 *        Combobox「+N」浮出清單也算同一個欄位;可聚焦的停用(忙碌 / 握著焦點時被停用)滑過、按住都與原生停用同色(2026-10-07,後三列用同一棵樹編出的 DS 樣式)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(清單與個數見 MUTANTS),每個突變都必須**剛好**紅它負責的那幾列
 *        (多紅少紅都算量具不可信),契約列每一條都要被某個突變弄紅過。`--root=<修改前的整棵原始碼>` 跑 = 天然對照組(修改前 2026-10-01 基準樹:
 *        除 F-remove / E-combobox-popup / E-unchained 外契約列全紅,兩條對照列綠。這三列守的是修好之後才可能出現的回歸,基準樹本來就綠:F-remove = 本批工作中途
 *        把三份接力收成一支時引入、獨立驗證抓到的那一版;E-combobox-popup = Combobox 接上表單之後「清單開著按 Esc 又關清單又回復」—— 基準樹的
 *        Combobox 根本收不到表單的 handler,沒有那條路可錯;E-unchained = 有了 Esc 層之後「宣告了卻沒人處理」才可能困住,基準樹沒有層、第一下就關。
 *        三列都有突變證明會紅。F-look 在基準樹紅的原因是「忙碌鈕根本不是可聚焦的停用」(長相相同但前提不成立),不是長相)。
 *   綠: 現行原始碼每列都量到且符合,對照列(CTRL-clean:乾淨的欄位第一下 Esc 就關;CTRL-button:焦點在對話框裡的按鈕上第一下 Esc 就關)
 *        在現行原始碼與每個突變上都綠 —— 證明量具看得到「關閉」與焦點,紅燈不是量具壞了。harness 載不起來 / 找不到元素 / 等不到靜止
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-10-01 新增(待辦總帳 N68 / N69 / N70 / N82 / N83 / N84 / OE29 / OE30)。form-validation-contract-invariant.mjs 的 R4-dialog 只用一個
 *        素的 `<input>` 走過規則 4 的分層;本閘把**每一個**自己宣告了 Esc 層的 DS 控件各放進浮層走一遍 —— 第一輪只量 hook 層,LinkInput 把
 *        Esc 困在對話框裡(自己看 raw defaultPrevented、守門留給它的那一下永遠不處理)就是從這個缺口漏過去的(獨立驗證抓到)。
 *        2026-11-15 起 AgentDecisionCard 的卡片根也宣告一層(焦點在卡裡按 Esc = 取消):它只出現在 AgentPanel 裡,分層走的是面板的分區判定
 *        (`useEscapeRegion`)而不是 Dialog 守門,所以那一列住 `scripts/gates/browser/agent-decision-card-clear-invariant.mjs`(O29 / O29b / O29p / O29t,
 *        並排 / 浮層 / 提示開著各走一遍「一次少一層」),不在本閘重量。
 *        2026-11-25 加 E-inline-edit-custom / F-inline-edit-enter-focus(Calendar 詳情浮層的欄位用 InlineEdit 包 Select / DatePicker,calendar.spec.md
 *        「Esc(一次少一層)」):修前只有預設的 Input / Textarea 經 editSettleKeyProps 宣告一層,自訂 renderEdit 沒有任何人宣告,
 *        Select 又沒有 autoFocus 參數 —— 實測 Dialog 裡按 Esc 第一下(不開選單)/ 第二下(開選單)就連對話框一起關。
 *        同日加 E-inline-edit-custom-date(審查者探針抓到):編輯容器的「就近的那一層」「Radix 已用掉」兩道防線在 Select 那兩列沒有一下 Esc 要它們擋,
 *        拿掉兩道 37 列照綠;真正承重的是焦點留在輸入框的可打字 DatePicker —— 兩道各守一段(打了字 / 沒打字),所以那一列走兩段。
 *
 * ── 判定表(契約列;每列「層數 + 1」下關閉、焦點從不落 body)──
 *   E-link-edit        Dialog 裡的 LinkInput 按鉛筆進編輯 → Esc 取消編輯(焦點給鉛筆)→ 再 1–2 下關(鉛筆的 Tooltip 若開著算一層)
 *   E-link-typed       Dialog 裡沒有值的 LinkInput 打了字 → Esc 丟草稿、焦點留在輸入框 → 第 2 下關
 *   E-inline-edit      Dialog 裡的 InlineEdit 進編輯 → Esc 回檢視(焦點回檢視鈕)→ 第 2 下關
 *   E-inline-edit-late 編輯中別人改了值:沒在改 → 框裡換成新值、離開不送;正在改 → 字留著、離開送打完的那一份
 *                      (2026-12-26 BL-1080 同族;修前沒改就離開也送出進編輯時的舊值,把新的蓋掉)
 *   E-table-cell-late  同一條,DataTable 打字的格(文字、換行、網址、數字)點外面 / Enter 離開;單選格清單開著、別人改了值、沒動方向鍵就按 Tab → 不送,
 *                      動過方向鍵才按 Tab → 送反白那一項(2026-12-26 BL-1275;修前沒改也送出進編輯時的舊值,把別人剛存的蓋掉)
 *   E-table-cell-time  時間格:選了一欄繼續編輯,時、分、上下午都選得到(滑鼠、鍵盤 Tab + ↑↓);確定 / 點外面 / Esc / F2 才結束、焦點回那一格;沒選就離開不送;
 *                      產品晚一點才存完也留最後選的(2026-12-26;修前選一欄就收起,改一個時間要進出好幾次,0.1.0-beta.167 也是)
 *   E-table-cell-format 欄位設了 24 小時制或自己的日期寫法:點進編輯跟檢視同一種,時間面板也是;含時間的日期欄檢視也看得到時間;篩選面板的值照同一種寫法(2026-12-26;修前編輯一律照預設,24 小時制的欄點進去變上午 / 下午)
 *   E-table-cell-f2    可編輯的格 F2 進編輯 → 再按一次 F2 = 結算、回到格導覽:文字、換行、數字、金額、單選、多選、人員、多人、日期、時間,一般與試算表模式各一輪
 *                      (2026-12-26 BL-1275 同一輪;修前只有單行文字與網址會,其餘按了沒反應)
 *   E-link-late        LinkInput 打字中產品換了網址:正在打 → 輸入框不被換成連結、字留著、離開送打完的那一份;沒在改、或改了又改回來 → 換成新值
 *                      (2026-12-26 BL-1080 同族;修前空欄位打到一半,整個輸入框換成連結、打的字不見)
 *   E-inline-edit-custom Dialog 裡的 InlineEdit 用 renderEdit = Select(進編輯即開選單,inline-edit.stories.tsx「狀態」同一個寫法;選了只改草稿、不提交):
 *                      選「已完成」→ 再開選單 → 第一下 Esc 只關選單、草稿不動、仍在編輯 → 第二下取消編輯(值不變、onCommit 0 次、焦點回檢視鈕)、
 *                      對話框不關 → 第三下關(2026-11-25,calendar.spec.md「Esc(一次少一層)」;修前第二下就連對話框一起關)
 *   F-inline-edit-enter-focus Dialog 裡的 InlineEdit 用 renderEdit = Select、不開選單(Select 沒有 autoFocus 參數)→ 進編輯後焦點在編輯控件上
 *                      → 第一下 Esc 取消編輯、焦點回檢視鈕、對話框不關 → 第二下關(2026-11-25;修前焦點停在對話框本身,第一下就關)
 *   F-inline-edit-click-open Calendar 內建詳情的「開始」欄(InlineEdit + DatePicker showTime;2026-12-08 BL-353 前是時間欄的 DatePicker.Range)用**滑鼠**點一下進編輯 → 日曆面板開好、焦點在面板裡
 *                      → Esc 關面板(仍在編輯、焦點回編輯控件)→ Esc 取消編輯(焦點回檢視鈕、onEventChange 0 次)→ Esc 關詳情;焦點從不落 body
 *                      (2026-11-27,user「為何日期就地編輯點了第一下不會自動 focus?」:修前 Range 沒有 defaultOpen,焦點只落在開始端、日曆沒開)
 *   E-inline-edit-custom-date Dialog 裡的 InlineEdit 用 renderEdit = 可打字 DatePicker(焦點留在輸入框;選了只改草稿、不提交),點輸入框開日曆:
 *                      (a) 打一個字 → Esc 依序 關日曆 / 還原草稿 / 取消編輯(值不變、onCommit 0 次、焦點回檢視鈕)/ 關對話框,四下;
 *                      (b) 沒打字 → 關日曆(仍在編輯)/ 取消編輯 / 關對話框,三下(2026-11-25;修前兩段都在取消編輯那一下連對話框一起關)
 *   E-datepicker-draft Dialog 裡可打字的 DatePicker:點欄位(日曆開)打字 → Esc 只關日曆、草稿不動 → Esc 還原草稿 → 第 3 下關
 *   E-viewer-description FileViewer「詳細資訊」的說明打了字還沒存 → Esc 回到存著的那一份、焦點留在說明欄、檢視器不關、onDescriptionChange 0 次
 *                      → 第 2 下關(2026-12-24 BL-966;修前第一下就關掉整個檢視器)
 *   E-viewer-description-late 說明:產品晚一點才存完、別人改了 → 正在打的字不被蓋掉、離開時送打完的那一份;沒在改就換成新的;
 *                      改了又改回來再離開 = 換成新的、不送(2026-12-26 BL-1080 同族;修前一律蓋掉)
 *   E-viewer-zoom      FileViewer 工具列的縮放比例打了數字、還沒按 Enter → Esc 回到目前的比例、焦點留在輸入框、檢視器不關 → 第 2 下關
 *   E-datatable-cursor Dialog 裡試算表模式的 DataTable:點格(格游標)→ Esc 清游標、焦點留在表格 → 第 2 下關
 *   E-calendar-tile    Dialog 裡的 Calendar:從跨日長條的第 2 天 F2 進格內(焦點在長條;DOM 在第 1 天那格)→ Esc 出格回第 2 天的日期鈕 → 第 2 下關
 *   E-drag             Popover 裡的排序面板:焦點在拖曳把手按空白鍵提起 → ↓ → Esc 只取消拖曳(播報「已取消」)、面板不關 → 第 2 下關
 *   E-drag-pointer     接上題,但焦點留在清單外的「加排序」(點按鈕不移焦點)時指標拖曳 → Esc 只取消拖曳、面板不關、焦點不動 → 第 2 下關
 *                      (2026-12-04 BL-078 規格核對:Esc 層一度只掛在清單上,E-drag 照樣綠)
 *   E-drag-table       Dialog 裡有格游標的 DataTable:表頭按空白鍵提起欄位 → Esc 只取消拖曳,格游標還在、對話框不關
 *   E-drag-table-handle Dialog 裡開了列拖曳的 DataTable:用滑鼠按住列首把手拖到一半 → Esc 只取消拖曳(播報「已取消」、列順序不變),對話框不關 → 第 2 下關;把手不畫鍵盤焦點框;
 *                      按鈕會不會移焦點各一次(Safari / macOS Firefox 點按鈕不移焦點)。把手畫在表格根節點外面,2026-12-26 前一下就關掉整個對話框
 *   S-table-twin-scroll 同一頁兩張可拖列的表:滑鼠停在第二張的列上,第一張自己捲動 → 第二張的把手還在(收起把手的記號整頁共用)
 *   E-combobox-popup   Dialog 裡經 getInputProps 接線、值改過的 Combobox:清單開著按 Esc → 只關清單、值不動、對話框不關
 *   E-combobox         接上題:清單關著按 Esc → 值回復(對話框不關)→ 下一下關
 *   C-combobox-focus   必填的 Combobox 空著送出 → 焦點落在它的觸發區(name 掛在可聚焦的元素上)
 *   C-people-focus     必填的 PeoplePicker 經 getInputProps 接線、空著送出 → 焦點落在第一個錯誤欄位:單選在前 → 單選(name 經 Select 掛在表單鏡像輸入框)、
 *                      多選在前 → 多選的觸發區(name 經 Combobox 掛上)(2026-11-26 產品 canary 回報 C25)
 *   B-popup            必填的 Select / Combobox / DatePicker / TimePicker / PeoplePicker(單選、多選)經 getInputProps 接線:打開彈出層時沒有錯誤;
 *                      Esc 關掉後 Tab 離開才有
 *   F-menu             DropdownMenu 的項目開了受控 Dialog → Esc → 焦點回選單的觸發鈕(不是 body)
 *   F-menu-fileviewer  DropdownMenu 的項目開了受控 FileViewer(不經 DialogContent、直接用 Radix Dialog)→ Esc → 焦點回選單的觸發鈕
 *                      (2026-10-20 獨立驗證 OV-01:FileViewer 自己記開啟者、少了 persistentOpenerOf,修前掉到 body;只有這一列紅)
 *   F-self-focus-return 沒有觸發鈕的 Dialog / Sheet / Popover(一般按鈕、選單項、快捷鍵、另一個對話框裡的按鈕打開),內容裡的欄位自己先拿走焦點(autoFocus、effect 裡 focus())
 *                      → Esc → 焦點回打開它的那一顆(選單項 → 選單的觸發鈕),再開再關一次也是(2026-12-26,BL-1367;修前與 0.1.0-beta.167 都掉到 body)
 *   F-menu-select      按鈕觸發的 SelectMenu,底部按鈕在同一刻收起選單、打開受控 Dialog → Esc → 焦點回觸發鈕(不是 body)
 *                      (2026-12-22:觸發鈕的 aria-controls 那一刻已經拿掉,只認它就找不到觸發鈕)
 *   F-menu-select-still 同上,產品把動畫關掉(沒有收起動畫,選單比對話框早一步拿掉、焦點已在 body)
 *   F-list-close-once-select / -tags  一般單選、標籤欄位(值不是別人畫的)用鍵盤打開再按 Esc → 清單收起的期間每一列只畫 1 次;焦點回到欄位不讓整份清單再畫一次(BL-1336)
 *   F-popover-titled   有標題的 Popover(標題在自己裡面、或名字用頁面上的標題)裡的按鈕打開受控 Dialog(Popover 跟著關)→ Esc → 焦點回 Popover 的觸發鈕(不是 body)
 *                      (2026-12-24:Popover 的 aria-labelledby 指到標題,被當成觸發鈕就找不到真的那一顆)
 *   F-opener-gone      (2026-12-24)打開對話框 / 選單的那一顆在關掉時停用了、不見了,或按下那一刻就跟著消失 → 焦點到它原來位置的下一站,沒有才上一站(修前 body);
 *                      自己做的清單從列上的「⋯」、右鍵選單刪一列,選單跟著那一列一起不見的也算;選單開著、那一列捲到看不到才拿掉的不算,焦點不自己跑去別列(2026-12-26,BL-1083);
 *                      在外層對話框裡只在那裡面找;跟自己那一層一起消失的(Alert 裡的;對話框裡的按鈕關掉自己、同一下打開下一個)→ 進那一層之前的那一顆;
 *                      連頁面外殼一起換掉 → 不搬,不冒出「跳到主要內容」、側欄開關按得到;只換 `main` → 新內容的第一站
 *   E-menu-footer-enter 多選 SelectMenu 開著、焦點走到底部按鈕(全選、產品的 footer 按鈕)按 Enter → 按到那顆按鈕,不勾 / 不取消反白的那一列
 *   E-menu-footer-arrow 同上,點過「全選」再按 ↓ → 焦點回清單那一邊,接著按 Enter 勾的是反白的那一列,不是再按一次「全選」
 *   E-menu-footer-space 單選 SelectMenu 開著、焦點在底部產品放的按鈕上按空白鍵 → 按到那顆按鈕,不選反白的那一項、清單不收(BL-1048)
 *   F-return-ring-key  用滑鼠關掉對話框、焦點還給開啟者(不畫框)→ 之後按方向鍵畫鍵盤框(單按 Shift 不算);產品的 onFocus / onBlur 沒有多收到一次(BL-1048)
 *   T-truncated-late-link   同一段先是短字、之後才換成連結:Tab 到連結 → 一樣顯示全文(BL-1048)
 *   T-truncated-inner-link  交進來的內容沒變、裡面的元件自己換出連結:Tab 到連結 → 一樣顯示全文(BL-1241)
 *   T-truncated-host   反過來,焦點停在包著字的那一個上(連結欄位、麵包屑、表格的網址格與標題格):Tab 停上去 → 提示顯示全文(BL-1336)
 *   T-truncated-host-own  同上,產品寫在連結上的 onPointerMoveCapture / onFocusCapture 第一次滑過、第一次拿到焦點就收得到,不被量測的處理蓋掉(BL-1336)
 *   T-truncated-stops  同上,觸發點是欄位或按鈕自己(選單、前面有頭像的選單、日期、日期區間、數字的唯讀,時間、日期、日期區間的編輯,表格可排序的表頭(含停上去才被 ⌄ 擠窄的),智慧代理的標題鈕);而且讀屏不把同一句再當說明念一次(BL-1353)
 *   T-truncated-gap    有框的欄位(單選自己畫的值、人員編輯、有框的連結、日期區間兩端)放不下時,全文離外框 8px:滑過、鍵盤(含 Tab 到畫面外、頁面跟著捲的)、翻到下面都一樣;滑到頭像只出名片(BL-1450)
 *   T-truncated-tag    單選用標籤顯示,標籤的字放不下(編輯、唯讀、停用 × 三種尺寸):滑過框裡任何一處、鍵盤停上去 → 由整個欄位出全文、離外框 8px,標籤自己不出、不多一個 Tab 停點;清除 × 出它自己的;點標籤照樣開清單,清單開著時不出;放得下不出(BL-1450)
 *   T-tag-cursor       編輯中的單選、複選、選人的標籤:游標跟外框一樣是手指,欄位內可以打字的那一格是文字游標(BL-1450)
 *   T-tag-tip-side     複選的清單往上開時,標籤的全文出在下面、不蓋清單;換行、打字的地方在它下面 → 留在上面(BL-1450)
 *   T-tag-tip-open     單選、複選的標籤:提示已經出來、滑鼠不動,按 Enter 或 ↓ 打開清單 → 提示收掉(BL-1450)
 *   T-truncated-frame  日期區間、人員(一個人)唯讀與停用,連結停用:字放不下時滑過外框任何一處都只出一個提示、寫的是整個值;唯讀的頭像只出名片,名字移過去提示就收;放得下不出(BL-1432、BL-1433)
 *   T-truncated-mode   單選、不限、日期、日期區間、時間欄位從停用、唯讀、檢視換成可編輯:Tab 停上去 → 一個提示、寫的是全文(BL-1450)
 *   T-truncated-cell   就地編輯的表格,可編輯的格自己是停點(文字、選單、數字、人員):Tab 停上去 → 一個提示、寫的是全文,捲進來的格也有;放得下、停在頭像或標籤上 → 這一個不出;Esc 收得掉(BL-1366)
 *   T-truncated-cell-live  同上,提示開著時資料從外面換掉:提示跟著換成新的字;換成放得下的 → 收掉;再換回放不下的 → 又出(BL-1371)
 *   T-truncated-field  人員欄位(單選;多選只選一位)的名字被截:Tab 停在欄位上 → 提示顯示全名;停到頭像上只有名片(BL-1336)
 *   T-truncated-link   截斷的字裡面是連結:Tab 到連結 → 提示顯示全文;包著輸入框的提示,Tab 進輸入框不冒出來(BL-1048)
 *   F-remove           FileUpload 焦點在列上、點第一項的 ×(按鈕不拿焦點,同 Safari)→ 焦點接到下一顆 ×(不是上傳鈕)
 *   F-fold-accordion   手風琴裡焦點所在的那一段被產品收起 → 那一段的標題(從裡面開的確認框按「送出」同時收起也算;一般與減少動態各一次);代理的思考塊回覆完自己收起同一條
 *   F-remove-outside   焦點在標籤 / 人員 / 附件的 × 上,那一項從外面被拿掉 → 照同一條順序接到下一顆 ×、清空回欄位(FileUpload 的檔案列在 overlay-shortcut-scope-invariant.mjs)
 *   F-remove-list-mid / F-remove-list-last / F-remove-list-empty / F-remove-list-outside(2026-11-29,下游工作區 H15 / H19)產品自組清單
 *                      (ul 三列、列尾 DS Button × 掛 data-collection-remove、列後面一份量寬用的隱形 ×,退路 fallback = 上方「新增成員」輸入框)用公開做法
 *                      focusAfterCollectionRemoval:中間那列 Enter → 下一列的 × / 最後一列 Enter → 上一列的 ×(隱形那一份不算)/ 從第一列連按三下 →
 *                      依序下一列、清空回退路、從不落 body / 焦點在退路輸入框時移除一列 → 焦點與字留在輸入框
 *   F-remove-menu / F-remove-confirm(2026-11-29,BL-064)同一種清單、每一列一顆「⋯」(DropdownMenu),產品在選單項 / 確認框的「移除」裡呼叫公開做法
 *                      (selector 指到每一列的 ⋯):⋯ 選單直接移除中間那列 → 下一列的 ⋯;再移除最後一列 → 上一列的 ⋯ /
 *                      ⋯ →「移除並通知…」開確認框按「移除」:最後一列 → 上一列的 ⋯、第一列 → 下一列的 ⋯、清空 → 退路;從不落 body
 *                      (修前選單 / 確認框關閉時把焦點還給已跟著列移除的 ⋯,掉到 body)
 *   F-remove-table-own 產品自己搬焦點(× 的 onClick 搬到「復原」、⋯ 選單呼叫公開做法給退路)→ 內建讓路,停在產品給的位置
 *   F-remove-table-next / F-remove-table-prev / F-remove-table-empty(2026-11-29,BL-062)DataTable 內建接力:rowActions 的 × 只更新資料、
 *                      不呼叫公開做法 —— 中間那列 → 下一列的 ×、最後一列 → 上一列的 ×、從第一列連按三下 → 依序下一列、清空落在表格本身;從不落 body
 *   F-table-fold(2026-12-28,BL-1450)樹狀表焦點在子列、產品從外面把上層收起,或把那一列移到收著的組底下 → 收起的那一列(好幾層一起收 = 最外面那一層)同一個控件,
 *                      沒有那一顆 → 它的展開鈕;有排序、有篩選也一樣;那一列在別頁 → 表格本身;焦點在表格外不搶(修前掉到 body)
 *   F-remove-table-empty-menu 同一張表從每一列的 ⋯ 選單移除,最後剩下的那一列 → 表格本身,選單關閉那一步不再把焦點搬到表格裡的下一站
 *   F-table-pager-gone(2026-12-26,BL-1358)DataTable 篩到 0 筆、載入中時分頁列整條收掉:焦點在分頁列(或「N 筆/頁」打開的清單)裡 → 表格本身;在別處不搶
 *   F-table-page-back(2026-12-28,BL-1450)資料變少、目前這一頁不在了 → 同一次就畫最後一頁:中間不出現空表、分頁列不重掛(焦點留在原來那一顆,修前掉到 body)、頁碼只通知一次;
 *                      因為上層收起而退回的 → 焦點在收起的那一列(修前看機器快慢,有時落在表格本身)
 *   F-remove-same-dialog(2026-12-26,BL-1368)同一次更新裡拿掉握著焦點的那一項、又打開對話框(表格的列、分頁列、樹的列;直接按、從 ⋯ 選單、由程式):
 *                      對話框關掉 → 下一項 → 上一項 → 表格本身,不跑到元件後面的東西;樹的列只是搬到別層 → 搬過去之後那一列的同一顆(修前:表格最後一列、樹的中間與最後一項、從選單與由程式的都錯)
 *   F-return-loop(2026-12-26,BL-1368)對話框與 Alert 互相記著對方、又同一刻不見(對話框照常收起、整個被產品拿掉各一次)→ 焦點到 Alert 原來位置的下一站,頁面不丟錯(修前無限問下去)
 *   F-inert-opener(2026-12-26,BL-1404)打開它的那一顆還在,但產品把它所在的整塊停用(`inert`)、或把它自己停用 → 對話框、浮出面板收起後焦點到它的下一站,不掉到頁面本身
 *   F-covered-landing(2026-12-26,BL-1389)對話框開著時 AI agent 面板變成浮層蓋住主畫面,打開對話框的那一顆又跟著不見 → 對話框收起後焦點進面板的輸入盒,不停在面板的寬度把手;從面板自己打開的照舊回那一顆、使用者自己點面板的哪一顆就停在哪一顆;沒有面板蓋著、是產品自己把那一塊停用 → 照舊到下一站
 *   F-shell-main-late(2026-12-26,BL-1390)從浮層的 AI agent 導向主內容、產品晚一點才真的關掉面板 → 解除的那一刻焦點就到主內容(等的期間按過鍵、點過空白處也一樣);等的期間焦點被別的東西接走、或產品沒關面板之後變寬 → 不搶
 *   F-remove-table-dialog / F-remove-tree-dialog(2026-12-24)DataTable / TreeView 在對話框裡、× 開確認框按「移除」(產品只更新資料):確認框一收焦點就到
 *                      下一列(表格再移除最後一列 → 上一列),逐格看從不落 body 或對話框外框(修前落點晚一步登記:先掉到 body,這時對話框裡有節點被拿掉就停在外框)
 *   F-remove-direct(2026-12-28)確認的那一層寫成「要問才掛上」,按「移除」同一刻整份拿掉(對話框、側板、小面板、檢視器,含不是 modal 的;表格、樹)→ 跟走關閉的落在同一顆
 *   F-remove-table-dialog-undo 同一張表從 ⋯ 選單移除、產品同時把焦點放到剛出現的「復原」→ 停在「復原」,內建接力不搶
 *   F-move-tree-dialog 同一棵樹從確認框把一列搬進資料夾(列連同按鈕重掛)→ 焦點到搬過去之後那一列的同一顆按鈕,不是下一列
 *   F-remove-ring-mouse / F-remove-ring-key(2026-12-24)從列上的 ⋯ 選單移除(DataTable、TreeView、產品自組清單)或移出到上一層(TreeView):
 *                      接到焦點的那一顆,滑鼠造成的不畫鍵盤框、鍵盤造成的要畫(修前表格、樹、移出三種滑鼠操作都畫)
 *   F-bulk-return / F-bulk-remove(2026-12-24)批次動作列(一直掛著、或產品有選取才掛;動作收進「⋯」也算)用完就不見 → 進到它之前的勾選框還在(清掉選取、
 *                      只移除別列):焦點回那一顆;跟著被移除:下一列的勾選框(樹 = 下一列)、清空(逐一勾完、按表頭「全選」、或頁面一打開就全部選好第一下就用滑鼠按)→ 表格本身(修前移除都掉到 body;有選取才掛的連清掉選取也掉)。
 *                      頁面一打開就選好、第一下就用滑鼠按 → 當成從它服務的清單進來(表格、樹、產品自組清單),不認旁邊勾著的篩選,樹不自己捲
 *                      經過上方的擴選提示列才進來的一樣(提示列跟著一起消失);整塊放在對話框裡時,清單接好的焦點不被那一列再搬到對話框裡第一個控件
 *   F-bulk-landing-own (2026-12-28)批次動作做完,產品自己把焦點放到整塊搜尋結果上(那一塊也包著進來之前的勾選框)→ 留在那裡,不被搬回勾選框
 *   F-more-gone        (2026-12-28,BL-1450)對話框裡「更多」選單 / 小面板開著,整份或只有打開它的那顆鈕不見 → 收起來,焦點到它原來位置的下一站;換成另一顆同樣的鈕、鈕自己重新載入 → 還開著;產品只收到一次關;
 *   F-scroll-away      (2026-12-26,BL-1234)列上的「⋯」開著選單 / Popover(有沒有觸發鈕都算)、或焦點只停在它上面時,把那一列捲走(虛擬捲動的表格、一般清單)→ 焦點還在原處、位置不變,
 *                      捲回來接著用、按 Esc 回「⋯」;看不到時按 Enter 不執行;資料重抓焦點還在、那一列被別人刪掉畫面不動;焦點已在別處的不搶
 *                      畫面動不動 = 正在看的那一列(資料的列)離表頭幾 px,不是捲動位置(2026-12-27,BL-1450:上面少一列,捲動位置本來就要跟著少一列的高)
 *   F-alert-return     (2026-12-24)按 Alert 的 ×、或裡面讓它消失的動作 → 焦點回進 Alert 之前的那一顆(修前 body),它停用了、不見了 → 它的下一站,跟 Alert 整段換掉 → 不搬;對話框一打開焦點就在它的按鈕上、或進 Alert 之前的那一顆已經拿掉(按「重試」時「移除」鈕不見)時:只有它不見 → 對話框裡第一個接得住的控件,不跑到底下的頁面;從它移除最後一列 → 照樣回清單裡的上一列,不是清單後面那一顆
 *   F-enter-commit     Dialog 裡的 LinkInput 編輯後按 Enter → 回連結狀態、onChange 一次、焦點在鉛筆;InlineEdit 同(回檢視、onCommit 一次、焦點在檢視鈕)
 *   F-link-enter-stay  LinkInput 打了不合法網址按 Enter → 留在輸入框、紅框、焦點在輸入框;清空按 Enter → onChange('')、焦點仍在輸入框
 *   F-link-enter-next  LinkInput 打了不合法網址按 Enter → 改好後用滑鼠點下一個控件 → 焦點在點的那個控件;改點頁面上的字 → 焦點不在鉛筆(修前都被搶回鉛筆)
 *   F-edit-next        Dialog 裡 LinkInput(改既有值 / 原本是空的)、InlineEdit 改完用滑鼠點下一欄 → 值提交、焦點在點的那一欄(修前落到對話框外殼)
 *   F-end-action       Input / NumberInput 的 endAction 清除 × 鍵盤按下後消失 → 焦點回輸入框(修前掉到 body);清除、上一筆、下一筆並排時同(不落到遞補上來的「上一筆」)
 *   F-end-action-keep  按了還在的 endAction(顯示密碼 ↔ 隱藏密碼,只換名字)→ 焦點留在它身上;按下時使用端自己把焦點移到別處、按鈕隨後消失 → 不搶
 *   C-composer-mouse   AgentPanel 輸入盒 textarea 握著焦點時用滑鼠按附件 × → 附件移除、焦點與字都留在 textarea
 *   C-composer-keyboard 焦點在第一顆附件 × 上按 Enter → 移除後焦點在下一顆 ×
 *   F-date-return      Dialog 裡可打字的 DatePicker 用 ↓ 開日曆(焦點進日曆)→ Esc 收起後焦點回輸入框、對話框不關(修前掉到 body)
 *   F-pagination       分頁鍵盤按「下一頁」到最後一頁 → 焦點留在那顆箭頭上(aria-disabled;修前掉到 body)
 *   F-label-action     Field 標籤行的「重設」(FieldLabelAction)鍵盤按 Enter → 值回預設、它自己停用 → 焦點仍在它上面(aria-disabled;
 *                      2026-12-01 規格核對抓到修前掉到 body —— 原生 disabled;與 Button 同一份 lib/focusable-disabled.ts)
 *   F-rename           AgentPanel 改名對話框:Esc 先回復名稱再關;清空後直接按「取消」這一下沒落空;「儲存」打開沒改 / 清空時停用、打上新名字可按並改名
 *   E-datatable-hidden-col Dialog 裡試算表 DataTable:點「數量」格(格游標)→ 隱藏「數量」欄 → ↓ 重新放上游標(不懸空)→ Esc 清游標 → 第 2 下關
 *                      (2026-10-07 獨立驗證抓到:欄被隱藏後根節點仍宣告 Esc 層、handler 卻在 curColIdx < 0 提早 return,五下都關不掉)
 *   E-datatable-cell-widget Dialog 裡試算表 DataTable(SKU / 連結 / 完成三欄):方向鍵把格游標移到連結格 / 開關格 → Enter 焦點進到格裡的
 *                      連結 / 勾選框 → 第一下 Esc 回格導覽(游標停在原格、對話框不關)→ 第二下清游標 → 第三下關;兩種格各走一次
 *                      (2026-10-13 待辦總帳 Q3c;獨立驗證抓到這一層沒有登記、也沒有閘。7777b61c 基準樹:Enter 按了沒反應、兩下就關,只有這一列紅)
 *   F-datatable-edit-in-dialog Dialog 裡可編輯的 DataTable(文字格 + select 格):一般模式 Enter → Esc / Enter → 打字 → Enter / select 格 Enter → 選值,
 *                      焦點回到那一格;試算表模式同三種,焦點回表格根、格游標停在那一格;都不停在對話框外框(2026-11-27,workspace H 組 H16)
 *   (全閘)「焦點不落 body」一律也不准落在包著被測物的浮層外殼上(__describe 的 SHELL:;Radix FocusScope 在握著焦點的節點卸載後把焦點搬到容器,
 *                      只量 body 是代理 —— M37;2026-11-27 H16)
 *   E-unchained        Dialog 裡 consumer 展開 getInputProps 後自己蓋掉 onKeyDown、沒轉呼叫(輸入框 + 可打字 DatePicker),欄位改過 → 第一下 Esc 就關、consumer 的處理只被叫一次
 *                      (沒有回復,但不困住;lib/overlay-escape.ts「宣告 ≠ 處理」)
 *   B-leave-blank / B-leave-next / B-leave-tab(2026-10-21 r1b fields F1)必填的 Select / 可搜尋 Select / Combobox / DatePicker / TimePicker / 日期區間 / PeoplePicker(後兩種 2026-12-24 加):
 *                      彈出層開著時點空白處 / 直接點下一格 / (兩種 Select)按 Tab 離開 → 那一欄的驗證跑一次(修前從彈出層直接離開時 consumer 收不到 blur)
 *   N-esc-tab          (2026-10-21 r1b fields N1)Esc 收起後、收起動畫還在播時按 Tab → 焦點走到觸發點的下一格(七種欄位 + 一般 Popover;日期區間的起訖兩顆鈕是同一個欄位,第二下 Tab 才算離開;
 *                      修前 Radix 等內容卸載才還焦點,Tab 被吃掉)。Tab 必須真的落在那段空窗裡(量 Tab 與內容卸載的時間),否則儀器失效
 *   N-esc-tab-modal    (2026-10-27 待辦總帳 R1b-FN1b)Dialog / Sheet(DialogTrigger / SheetTrigger 開)Esc 收起後、收起動畫還在播時按 Tab → 焦點走到
 *                      觸發鈕的下一格;同一段空窗裡觸發鈕到 <html> 的祖先鏈沒有 aria-hidden(Radix modal 的 hideOthers 卸載才撤 —— 修前焦點還進讀屏看不到的區域)、
 *                      淡出中的內容 inert;另一格「對話框裡的儲存鈕非同步關閉(setTimeout 後 setOpen(false))」同樣要求(不是離散事件裡的更新)
 *                     (修前 Tab 被吃掉:焦點等內容卸載才回觸發鈕)。程式打開、打開時焦點不在任何一顆上的 Dialog / Sheet 也一樣(BL-1450)。FileViewer 那一格(2026-11-04,data 家族 DA-esc-tab):一般按鈕以受控 open
 *                     開 FileViewer(沒有 Radix 觸發點,開啟者由 useTriggerlessFocusReturn 記)→ 同上三件事
 *   N-esc-tab-in-dialog(2026-12-28,BL-1464)對話框 / 側板裡的選單、小面板、疊在上面的確認框 Esc 收起後,收起動畫還在播時連按 Tab → 走到最後一格再按就繞回框裡第一格,
 *                      Shift+Tab 再繞回最後一格(單行輸入框整段反白、多行的不反白),帶 Ctrl 的不管,跟動畫播完後按的一樣(修前走到頁尾看不見的護欄、再按到對話框後面的頁面:外層的焦點圈還暫停著);
 *                      裡層離開畫面的那一刻立刻按 Tab 也一樣(外層的焦點圈要再等一個計時器才恢復);收完之後不再管:沒有焦點圈的角落導覽卡照樣走得出去
 *   F-mask-middle-press(2026-12-26,BL-1404)Dialog / Sheet 開著、滑鼠中鍵按遮罩 → 焦點回觸發鈕,從按下到收完都沒掉到頁面(中鍵按下當場就收,同一下接著的 mousedown 照瀏覽器預設會把焦點搬走)
 *   F-opener-gone-closing(2026-12-28,BL-1450)焦點已還給打開它的那一顆,收起動畫還在播時那一顆不見了(存完那一列移走)→ 收完後焦點到它原來位置的下一站,不掉到頁面;Dialog、Sheet、FileViewer 各一次
 *   F-confirm-close-parent(2026-12-11,BL-430)觸發鈕開的 Dialog / Sheet 上疊確認框(受控、沒有觸發點):按外層 × → 跳確認框 →「不儲存並關閉」
 *                      (確認框在自己收起那一刻擋掉還焦點、再把外層關掉;dialog.stories.tsx「並排編輯面板:任務類型設定」同一個寫法)→ 兩層收完後焦點在外層的觸發鈕,
 *                      鍵盤與滑鼠各一次(修前落 body:外層收起時焦點還困在收起中、已 inert 的確認框裡,被 returnFocusToOpener 當成「已被別的東西接走」)。
 *                      要有收起動畫才量得到(在注入 STYLE 的那一段量;沒有動畫時兩層當下卸載,修前也回得去)
 *   F-menu-delete-parent(2026-12-22)月曆事件詳情標題列「⋯」→「刪除」(選單與詳情同一次一起收)→ 焦點留在月曆裡;鍵盤與滑鼠各一次
 *                      (修前落 body:詳情先還焦點那一刻選單已進收起、還沒 inert,被當成「已被接走」)。同樣要有收起動畫才量得到
 *   F-menu-closes-side(2026-12-24)頁面上的「更多」(選單 / Popover / 對話框)把旁邊開著的說明一起關掉 → 焦點回「更多」,不是「打開說明」;鍵盤與滑鼠各一次
 *                      (修前說明先還焦點,看到焦點困在收起中的選單裡就接手)。同樣要有收起動畫才量得到。說明有自己觸發鈕的那一種 2026-12-25 加(修前照 Radix 預設搶回自己的觸發鈕)
 *   F-menu-opened-side(2026-12-25)「更多」選單選一項、程式打開有自己觸發鈕的說明,之後沒有再按、程式關掉它 → 焦點回「打開說明」
 *   F-inner-still-open(2026-12-24)Popover(有標題 / 沒標題)裡的按鈕打開對話框 / 側板 / 檔案檢視器,按 Esc 或用滑鼠關掉、Popover 還開著 → 焦點回那顆按鈕,不跳到最外面;
 *                      從確認框移除 Popover 裡的一列 → 下一列的按鈕
 *   F-datatable-person-landing(2026-12-24)人員欄、多人欄就地編輯收起名單 → 焦點回那一格(試算表模式:表格根),不停在格裡重新畫出來的大頭貼、名片不自己打開
 *   F-datatable-person-card-still(2026-12-26)人員欄、多人欄點大頭貼進編輯、滑鼠停著不動(按著與剛放開時抖 1px 也算)→ 名片不自己打開、不蓋住名單,一下 Esc 就結束編輯;選完一位、名單收掉,露到滑鼠底下的另一顆大頭貼也一樣;滑開再滑回來 → 名片照出
 *   F-datatable-person-card-back(2026-12-26)同一個編輯中的大頭貼:滑鼠移到疊在它上面的 × 再移回來、手指按住 → 名片照出(上一列的守門不能擋過頭)
 *   F-menu-closes-host(2026-12-24)同樣三種「更多」放在說明裡面、把說明一起關掉 → 回「打開說明」(說明是不擋頁面的對話框、側板的 2026-12-25 加:修前滑鼠那幾種掉到頁面。跟上一列差在從哪裡開的,不是一律不接手;
 *                      2026-12-25 前登記成對照列,但它量的是焦點去哪、弄壞接手的那一步就會落 body,是契約)
 *   F-open-landing-list(2026-12-22)沒有搜尋框的勾選清單放在 Popover / Dialog / Sheet:鍵盤開啟 → 焦點在清單、↓ 換列、空白鍵 / Enter 勾選、
 *                      Tab 走得出去也走得回來;有搜尋框的對照:清單不另佔一站(修前清單 tabindex=-1、開啟落到底部按鈕,鍵盤完全到不了)
 *   F-list-one-stop(2026-12-24)同一種清單長到要捲:還是只有清單這一站(修前前面多一站沒有名字的捲動區,空白鍵只會捲、不會選);
 *                      有搜尋框的對照:捲動區照舊是一站(清單裡沒有別的可聚焦元素,拿掉就捲不到)
 *   F-open-landing-no-option(2026-12-24)同一種清單沒有一列可選(空的 / 全部停用):鍵盤開啟 → 焦點在底部第一顆按鈕,Tab 繞一圈不停在清單
 *                      (修前停在看不出焦點的清單上,Enter 沒反應);每一列都帶停用原因的,打開也在底部按鈕、清單仍是一站,↓ 停得到
 *   F-list-stop-follows(2026-12-24)搜尋框、選項、停用由旁邊的小元件後來才換(清單自己沒重繪)→ 佔不佔一站跟著換;停用的長清單由捲動區接回這一站;
 *                      焦點正停在清單上時選項被拿光,焦點不掉
 *   F-leave-page-back / F-leave-page-forward / F-leave-page-dropped(2026-12-25,BL-911)Popover 開著,焦點離開網頁 → 收起:觸發鈕是頁面第一格按 Shift+Tab;
 *                      是最後一格(面板裡沒有可停的東西)按 Tab;面板裡的焦點被程式拿掉、落到 body 後按 Tab(修前三種都留在畫面上)
 *   F-leave-page-clean(2026-12-25)頁首頁尾的護欄只在有 Popover 掛著時在:沒打開 → 0 個;同時開兩個、開在 Dialog 裡 → 頁首頁尾各一個;都關掉 → 0 個
 *   CTRL-confirm-close-parent(對照)同一個疊法、確認框不擋還焦點(先還給外層 ×、外層再關)→ 焦點在外層的觸發鈕
 *   CTRL-leave(對照)  彈出層關著時 Tab 離開必填 Select → 驗證跑一次
 *   B-overflow         必填 Combobox(非搜尋型,窄欄位、四個 Tag)焦點在觸發區,用滑鼠按「+N」浮出清單裡的 ×(焦點搬進卡)→ consumer 的 onBlur 不跑;
 *                      焦點移到欄位外的按鈕 → 跑一次
 *   F-look             可聚焦的停用(忙碌鈕 8 種 variant / danger;存檔後握著焦點的送出鈕)與原生停用逐項同色:靜止 / 滑過 / 按住 × 淺深兩色,
 *                      背景 / 字 / 四邊框 / 不透明度 / 游標;忙碌鈕確實是可聚焦的停用(data-disabled-focusable、原生 disabled=false)
 *   F-shell-ring       Dialog / Sheet / Popover 裡沒有可聚焦控件(只有標題列的 ×):鍵盤開啟 → 開啟落點是殼、殼是 :focus-visible → 殼不畫焦點框
 *                      (focus-canonical.md「E. 浮層程式落點」;2026-11-26 產品 canary 回報 C11:修前 Dialog / Sheet 畫 2px 框,Popover 同族、早已抑制)
 *   F-open-landing     Dialog / Sheet / Popover 的 body 第一個欄位是 DS 下拉(Select;表單最前面有 type=hidden、Select 內有表單鏡像輸入框):鍵盤開啟 →
 *                      焦點在下拉的觸發欄位(role=combobox、在 Tab 路上、不在 aria-hidden 裡、可及名稱 = 欄位標籤)→ Tab 到下一個欄位
 *                      (dialog.spec.md「A11y 預設」開啟落點;2026-12-04 b160 審查 N9:修前落在鏡像輸入框,讀屏念不到、Enter 打不開、Tab 跳過那一格);
 *                      第一欄標籤有說明圖示 ⓘ 也一樣,不落在 ⓘ 上(BL-1450)
 *   F-open-landing-info-only Dialog / Sheet / Popover 的 body 只有一顆說明圖示 ⓘ:有頁尾按鈕 → 落在頁尾第一顆;除了 × 沒有別的 → 落在 ⓘ 上(BL-1450)
 *   F-open-landing-own Dialog / Sheet / Popover 由產品指定落點:第二欄寫 autoFocus、onOpenAutoFocus 指到第二欄、指到 ⓘ → 停在指定的那一個、
 *                      打的字進第二欄(ⓘ 那格不進任何一欄)、關閉後回打開它的按鈕;接了 onOpenAutoFocus 但沒擋預設 → 照預設停在第一欄(BL-1450)
 *   F-open-landing-fields Dialog body 第一欄是評分 / 滑桿 / 上傳拖放區 → 停在那一欄;表單上面有可點的步驟 → 停在第一欄,不停在步驟上(BL-1450)
 *   F-open-held-key 按住 Enter / 空白鍵打開(對話框、選單、子選單、搜尋框在欄位裡的下拉):同一次按住的重複按鍵不換行、不選、不關;放開之後在文字框按住 Enter 照樣連續換行,途中整塊重新載入也不中斷;按住 ↓ 打開選單照樣往下走
 *   F-close-held-key 按住 Enter / 空白鍵關掉(對話框的 ×、選單的一項、搜尋框在欄位裡的下拉選一個):只算一次,關掉後不被重複的按鍵又打開;放開之後再按一下照樣打開
 *   F-held-key-listeners 用滑鼠、用鍵盤開關、直接拿掉浮層之後,window 上的按鍵與失焦監聽數跟打開前一樣(BL-1450)
 *   F-reload-return    受控的對話框、小面板外包 Suspense、開著時整塊重新載入(焦點掉到頁面)→ 載完還開著、焦點回到浮層裡;Esc 關閉後焦點照樣回打開它的那一顆(BL-1450)
 *   F-own-id-linked Popover、選單、分頁的內容帶產品自己的 id → 按鈕、分頁的 aria-controls 指到它;收起動畫播到一半又打開、分頁內容的 id 後來換了也是;產品自己指到浮層裡某一塊的不動,那一塊載入完才出現的也不動(BL-1450)
 *   F-own-id-focus 同上那種內容:目前那一頁被停用 → 焦點到下一個可用的分頁;Popover 打開時焦點留在按鈕上、按住 Enter → 只開一次;收合列變寬、「更多」不見 → 焦點到放回來的第一顆(BL-1450)
 *   F-open-landing-field-first 可以填的欄位優先(BL-1450):欄位前面先有一顆「重試」或一排分頁 → 停在欄位;就地編輯、有值的連結欄、放在 Field 裡的按鈕也算;欄位要捲才看得到、唯讀、在表格的列裡、是分頁列的每頁筆數、工具列的下拉、沒放在 Field 裡的分段按鈕、是開關或標籤鈕 → 停在按鈕;打開的過程沒有欄位收到「離開」;
 *                      Popover 打開後才算出高度上限、欄位被切到看不見 → 停在按鈕
 *   F-open-landing-quiet Dialog / Sheet / Popover 打開後停在有提示的圖示鈕:提示不自己跳出來、按一次 Esc 就關;使用者按 Tab 離開再回來 → 提示照常顯示(BL-1450)
 *   F-open-no-css-object 沒有 `CSS` 物件的環境(產品單元測試用的 jsdom)打開 Dialog / Sheet / Popover / DropdownMenu / Select / Combobox:打得開、按 Esc 關得掉、焦點回到原本那一顆(BL-1450)
 *   F-table-no-css-object 同一個環境,一般表格與試算表:滑過一格、點一格、編輯後按 Esc、刪掉焦點那一列 → 跟有 `CSS` 時一步一步相同、不報錯(BL-1450)
 *   F-open-landing-footer Dialog / Sheet 的 body 沒有可聚焦控件 → 頁尾第一顆按得到的按鈕(藏起來佔位的不算)
 *   F-open-landing-roving Dialog body 第一個控件是 roving 複合元件(RadioGroup 後接檔名欄 / 只有 SegmentedControl / Tabs;選中的不是第一項):
 *                      鍵盤開啟 → 焦點在群組的停靠項 = 選中的那一項;一次 Tab 離開群組(2026-12-05 b160 misc 規格核對 M1:4bb42b4c1 逐項看 tabindex,
 *                      還沒聚焦過的 Radix 群組每一項都是 -1 → 整組跳過,只有分段按鈕的對話框落到頁尾「取消」;更早的選擇器落第一項)
 *   F-select-pick-in-dialog Dialog / Sheet 裡的可搜尋 Select(真的 DS 樣式、有收起動畫):鍵盤與滑鼠選定後焦點回欄位的觸發區(同日同一份審查查到:
 *                      欄位內搜尋框隨收起卸載、modal 的 FocusScope 把焦點停到外框,歸還判斷把外框當成「被接走」—— 修前停在外框);
 *                      滑鼠選的那一項同時從清單移走、連選兩次也一樣(按到的那一項已經不在 ≠ 按在外面)
 *   F-popover-anchor   錨點型 Popover(PopoverAnchor 定位、普通按鈕開,沒有 PopoverTrigger):鍵盤開 → Esc → 焦點回開啟鈕;滑鼠開 → 點選項選完收起 → 焦點回開啟鈕
 *                      (popover.spec.md「A11y 預設」關閉返回;2026-11-27 產品 canary 回報 H20:修前 Radix 沒東西可還,焦點落 body)
 *   F-popover-anchor-outside 同一個錨點型 Popover,滑鼠點頁面空白處收起 → 焦點不被搶回開啟鈕(非 modal 不搶)
 *   F-outside-button 小面板、不擋頁面的側板,用右鍵、中鍵點頁面空白處收起 → 同樣不搶(這兩顆鍵按下的那一刻就收,瀏覽器還沒把焦點移走)
 *   F-toast-action     按通知的動作鈕開詳情(並存 Dialog / 非 modal Sheet / 並存 FileViewer / modal Dialog,滑鼠與鍵盤)→ 詳情留著開、焦點在詳情裡;Esc 收起後
 *                      焦點回觸發通知的鈕(toast.spec.md「A11y 預設」焦點交接;2026-12-22 產品端回報:修前 sonner 把焦點搬回頁面 → 非 modal 當場關、modal 的焦點停在遮罩底下)
 *   F-toast-leave      通知的動作鈕把焦點交給頁面欄位 / 點過通知再點別的欄位 / 兩則通知收掉一則 → 焦點在使用者要去的地方(修前前兩種被搬回、第三種落 body)
 *   F-toast-layer      小面板 / 選單開著時進通知 → 焦點回打開它的那顆鈕;握著焦點的那一則時間到自己消失 → 回進通知之前的那一顆(修前都落 body)
 *   F-entered-from-layer 小面板 / 選單 / 不擋頁面的側板開著時進右下角的導覽卡、提示、批次操作列再收掉 → 焦點回打開那一層的那顆鈕(修前落 body)
 *   F-toast-outside    並存 Dialog / 非 modal Sheet / 並存 FileViewer 開著時點通知本體與 × → 不關、焦點回詳情裡(toast.spec.md「層級」;修前點一下就關)
 *   F-toast-shortcut   焦點在通知裡時用快捷鍵開 Dialog(並存 / modal)、Popover → 留著開、焦點在第一欄;Esc 後焦點回進通知之前的鈕
 *   F-toast-modal-key  modal Dialog / Sheet / FileViewer 開著時按 Alt+T → 焦點進通知、Tab 走得到動作鈕與 ×、離開後回對話框裡(修前被焦點鎖拉回,按不到)
 *   F-toast-modal-esc  同上、焦點在通知裡按 Esc → 只離開通知,對話框留著;再按一下才關
 *   F-combobox-field-list  搜尋框位置設在欄位、沒開搜尋的 Combobox:焦點留在欄位,↑ ↓ 時欄位的 aria-activedescendant 指到反白那一項(修前恆空)
 *   S-tree-twin-drop   同一頁兩棵 id 相同的樹:在第二棵拖曳,落點照第二棵的列算(修前拿第一棵的列)
 *   S-tree-empty-child TreeItem 的子項是 false / null / 空 Fragment → 葉節點(修前多出展開箭頭)
 *   S-fragment-*           RadioGroup / ChipGroup / Field / AgentConversation / StepItem 的子項用 Fragment 包、夾著沒成立的條件渲染 → 跟直接寫長得一樣
 *   F-toast-coexist-esc    不擋背景的對話框開著、焦點在通知裡按 Esc → 先離開通知,再按一下才關
 *   F-toast-resume     Alt+T 進通知(倒數暫停)後離開:Tab、點頁面別處、鍵盤按 × 收掉一則 → 恢復倒數、時間到就消失;滑鼠停在通知上、只是切到別的視窗時照舊不倒數(修前離開後一直留著,新來的也是)
 *   F-toast-tab-stop   Alt+T 後 Tab 只停按鈕(動作鈕、×),不停在整則通知上(修前先停一站,框是 sonner 的、深色頁看不到)
 *   F-toast-stack      長的通知被短的蓋住:收合、展開途中都不從下面露出來,展開後整則看得到;字型跟頁面同一套(修前說明露在前一則下面、超出畫面)
 *   S-breadcrumb-fragment  用 Fragment 包的 BreadcrumbItem 每一層都在、超過上限照樣收進 ⋯(修前整段消失)
 *   S-breadcrumb-collapsed 收進 ⋯ 的每一層(連同產品自己包一層、外面多一層標籤的連結)跟展開時點起來一樣:onClick、擋換頁、新分頁、按著 Ctrl、data-*、ref 都在,點了選單收起(修前 onClick 與 target 不見)
 *   E-coexist-launcher-esc 同一種畫面、焦點在常駐區的 AI agent 入口鈕按 Esc → 照舊關(面板收起後交給露出來的那一層)
 *   E-coexist-aside-esc    不擋背景的 Dialog / FileViewer 開著、焦點在旁邊常駐區的輸入框按 Esc → 不關、焦點留在原處;焦點回到浮層裡再按才關(修前直接關掉)
 *   E-coexist-child-esc    同一種對話框 / 檢視器裡,Popover 或選單剛打開、下面還沒重繪的那一刻按 Esc → 只關它、對話框留著;再按一下才關對話框
 *                      (2026-12-24 修前:剛打開的 Popover 被認成「旁邊的常駐區」,兩層都不關)
 *   F-hovercard-press      卡片開著時點觸發點 → 卡片一直留著(中間也不收);按右鍵、觸發點自己會開選單 → 卡片收起;同一下打開對話框 → 對話框上面沒有卡片;手指點一下 → 開卡
 *   F-hovercard-return     觸發點同時是對話框的開啟鈕:滑鼠開、滑鼠點 × 關 → 開著時與關掉後卡片都不自己跳出來;鍵盤 Esc 關掉、焦點還回來 → 照開
 *   F-hovercard-focus      對話框裡滑過人名、按名片裡的按鈕:滑鼠移開、按 Esc 收起名片(含減少動態)、從那顆按鈕開的對話框或選單關掉 → 焦點都還給人名(修前:焦點掉到 body),Esc 收起的不自己再打開;
 *                      人名停不住焦點 → 對話框本身;只是滑過、沒按 → 焦點留在原來那一格
 *   F-hovercard-row-gone   對話框裡的人員清單,名片連同那一列一起不見(名片裡、名片的選單、名片開的確認框按「移出」;別人刪掉、確認框開著時別人刪掉;名片正在淡出)→ 焦點到那個人名的下一站,
 *                      最後一列 → 清單後面那一顆(修前:掉到頁面最外層);人名停不住焦點 → 它後面那一站,從名片開的確認框按取消(那一列還在)→ 對話框本身
 *   E-hovercard-stays-closed  按 Esc 收起名片,0.7 秒內排過的「打開」都不算:滑進名片後、又滑回人名後、Tab 到人名又滑過時按 Esc,以及名片淡出中滑進去 → 都不再自己打開;移開再滑過 → 照樣打開
 *   F-press-no-focus       按鈕按了不給焦點的瀏覽器(Safari;擋掉 mousedown 的移焦點來模擬):按鈕的 onClick 打開 Dialog(當場、晚 300 毫秒)、Popover(掛在錨點)、FileViewer、
 *                      對話框裡再開一個 → 關掉後焦點都回那顆按鈕(修前:掉到頁面最外層、對話框外框);外面那一層自己是一站的 → 還是那一層;按鈕握著焦點、產品再把焦點移到包著它的那一格 → 還給那一格;
 *                      文字編輯區裡不搶焦點的按鈕、在編輯區、放不下的捲動區裡按 Ctrl+K → 還給它;
 *                      按了把字換掉的按鈕、勾選框打開的 → 回那一顆;沒有 href 的連結停不住焦點 → 外面那一層;按鈕一拿到焦點就轉給搜尋框 → 搜尋框
 *   F-tab-context-return   在沒選中的分頁上按右鍵,再按 Esc、從選單項開對話框再關、在外面捲動 → 焦點還給那顆分頁,選中的不變;之後按 ←、→、Enter 照平常切換(修前:一關選單就切過去)
 *   F-tab-removed          用右鍵選單刪掉選中的分頁(值給產品管、給 DS 管)、按 Delete 刪掉它 → 隔壁被選中、內容不空白;用選單、或關掉選單後按 Delete 刪掉沒選中的 → 選中的不變;從分頁尾的「⋯」選單、「✕」刪,或晚一點才拿掉(等伺服器),都一樣,產品同時改選別頁就照產品的、不多通知;選單開著、還沒選,那個分頁就被資料拿掉也一樣;等伺服器回應時使用者走開了,照樣選隔壁;整排清空再填回來不動、整批換成另一組選第一顆、產品在自己的 effect 裡才改選照產品的(修前:焦點掉到頁面本身,方向鍵沒反應、內容空白)
 *   F-tab-press-once       滑鼠點沒選中的分頁、再按 → :`onValueChange` 各通知一次(值給產品管、給 DS 管、產品不肯改)
 *   F-roving-press-twice   分頁、分段控件、單選組、標籤組(單選與多選):同一顆用滑鼠點兩次,走出去再用 Tab 走回來 → 停在那一顆、→ 走得動;它停用了 → 停在別顆能停的
 *   F-roving-leave         分頁、分段控件、單選組、標籤組裡放輸入框(排在選中的那一項前面與後面各一個)、分頁內容裡放產品自己的工具列:一直按 Shift+Tab → 每一站停一次、走得出去;產品在群組擋掉聚焦的預設 → 不送進去
 *   S-group-unmatched      選項的 group 對不到任何分組 → 照樣列出來(歸到沒有標題的那一組);看得到的 = 「全選」選得到的
 *   S-deselect-keeps-disabled 多選按「取消全選」→ 只拿掉沒停用的;停用而已選的留著、鈕變回「全選」(select-menu.spec.md「架構」)
 *   S-tag-renderer-modes   Combobox 的 tagRenderer 在可編輯 / 唯讀 / 停用 / 純顯示都畫得出來;只有可編輯收得到 onRemove
 *   S-date-ref-modes       DatePicker 收得到 ref / data-* / style 的模式:可編輯、唯讀、停用、帶圖示的純顯示(純文字顯示例外,date-picker.spec.md)
 *   F-create-single / F-create-multi 可搜尋可新建:單選(Select、直接用 SelectMenu)選建立列(滑鼠 / Enter)→ 收起、關鍵字清空、焦點回欄位(同選既有選項;修前清單不收);
 *                      多選(Combobox 兩種搜尋框位置)→ 不收、關鍵字清空(select-menu.spec.md「搜尋關鍵字何時保留、何時清空」;2026-12-22 產品端回報)
 *   F-breadcrumb-no-href Dialog 標題列的麵包屑第一層沒有 href → 焦點在最後一格按 Tab 繞回第一個連結、Shift+Tab 回最後一格(breadcrumb.spec.md「邊界案例」;
 *                      2026-12-22 產品端回報:修前輸出沒有 href 的 <a>,焦點鎖把它當第一格、放不上去,Tab 停住)
 *   V-virtual-keys / V-virtual-typeahead / V-virtual-scroll / V-virtual-position / V-virtual-data / V-virtual-place / V-virtual-moved / V-virtual-grown
 *                      長清單開 `virtualScroll`(DropdownMenu 與 Select 各 600 項、頭尾停用):DOM 裡不到 200 列,而 End / Home / ↑ 走到真正的頭尾與前一項、
 *                      打字跳得到沒畫的項目、捲到中間沒有空白、每一列標得出第幾項與共幾項(select-menu.spec.md「長清單只畫看得到的列」;BL-505);
 *                      開著時前面多出 30 筆,焦點留在同一筆、↑ 走到它的前一筆(2026-12-25 修前選單的焦點掉到 body);
 *                      捲到中間(選單那一趟是先走到最後一筆再跳回來),前面多出 30 筆、再多 1 筆、少 1 筆、少 30 筆,看到的第一筆每次都在原處(2026-12-26 修前 Select 換成別筆);
 *                      只有看到的第一筆被移到最後,其餘幾筆在原處;50 筆變 80 筆(從全部都畫改成只畫看得到的)也在原處。
 *                      CTRL-virtual-off 對照:不開 → 600 列全在 DOM、同一組按鍵成立
 *   F-folded-tag       多選的標籤、人員的頭像放不下收進「+N」:焦點停在被收的那一顆 → 交給「+N」;停在沒被收的那一顆 → 不動(2026-12-25 修前掉到 body)
 *   F-unfolded-tag     反過來:焦點停在「+N」、變寬到全部放得下 → 交給這次放回來的第一顆(標籤、頭像;唯讀的純文字標籤沒有停點 → 交給欄位),不掉到 body(BL-1223)
 *   F-unfolded-off     同上,欄位是停用的(人員、標籤):欄位也停不住 → 交給它的下一站,沒有才上一站,不掉到 body
 *   F-unfolded-rows    好幾列同時變寬、「+N」一起不見(BL-1298):只能看的表格格 → 留在同一列同一格放回來的第一顆,不進 Tab 序;
 *                      停用的標籤欄位、後面沒有停點 → 前面那一站(修前兩種都落到隔壁列剛放回來、正要拿掉停點的標籤)
 *   F-tag-untruncated  截斷的標籤握著焦點、變寬到放得下 → 焦點留在它身上,離開之後不進 Tab 序(BL-1223)
 *   F-tag-late-remove  寬由容器決定的標籤,後來才多了移除鈕、字被擠到放不下 → 外框沒變也要重判截斷:變成停得住、有提示;移除鈕拿掉又放得下 → 不再停(2026-12-26)
 *   F-read-late-icon   InlineEdit 用 renderRead 畫 Select,值沒變、選項後來才多了圖示,字被擠到放不下 → 停在上面看得到全文;圖示拿掉又放得下 → 不出;
 *                      控件自己把短字換成長字(InlineEdit 沒跟著重畫;換節點、或節點與寬都不變只換字)也一樣(2026-12-26)
 *   F-read-after-edit  InlineEdit 進編輯又按 Esc(檢視的字是新畫的一格),欄位再變窄到放不下 → 停在上面看得到全文(2026-12-26)
 *   F-read-tip-text    InlineEdit 用 renderRead 畫的值一直放不下:換了值、或進編輯又按 Esc 之後,提示的字 = 現在的值(不是上一個值、不是空的);
 *                      人員那一欄 = 只有名字,不夾頭像的字母(2026-12-26)
 *   F-read-keyboard    InlineEdit 的字放不下(直接給的字、renderRead 畫的都算),Tab 停到它 → 看得到全文;放得下 → 不出;用滑鼠點進去、再點外面離開 → 不出;
 *                      鍵盤進編輯再按 Esc 回來 → 看得到全文;停在值裡面的頭像 → 只有它自己的名片(BL-1324)
 *   F-unfolded-menu    分頁、膠囊的「⌄」(或它打開的選單)握著焦點時變寬、「⌄」不見了 → 焦點交給那一排,不掉到 body(BL-1223)
 *   F-month-nav        DateGrid 按 ‹ › 換月(單月與雙月並排)→ 焦點留在按的那一顆、連按兩下前進兩個月(date-grid.spec.md「A11y 預設」;修前掉到 body)
 *   F-list-active      不可打字的 Select 打開 → 握著焦點的元素帶 aria-activedescendant、指到反白那一項(select-menu.spec.md「A11y 預設」Focus;修前要先按一次方向鍵)
 *   V-search-trim / V-search-order  選值清單的浮層內搜尋:「日本 」照樣找到日本、「user 」仍有建立列;打「b」→ 留下的照原順序,再清空 → 整份回來、
 *                      順序跟打字前逐項相同(select-menu.spec.md「遠端搜尋」;2026-12-24 起選值清單從資料篩,不再由 cmdk 依分數重排)
 *   V-command-trim / V-command-order  直接用 Command 的清單(cmdk 自己過濾、會把分數高的往前排):「日本 」照樣找到日本;打「be」再清空 → 回到原本的順序
 *                      (command.spec.md「定位」搜尋字的前後空白與清空)
 *   V-command-row      搜尋後走到列裡的鈕、按下去清空搜尋(方向鍵 + Enter、滑鼠各一次)→ 焦點仍是同一顆鈕、那一列剛記住的事還在(同上;修前清空就整份重掛,焦點掉到頁面外)
 *   V-command-empty    指令面板 0 筆時放了比外框高的內容 → 外框高不變、內容自己捲得到底,底下的按鈕看得到(command.spec.md「CommandDialog 的外框固定高」)
 *   F-inline-disabled  行內動作鈕自身停用(SidebarGroupAction disabled):游標 not-allowed、字色 = text-fg-disabled、滑過 / 按住字色與底色釘在靜止
 *                      (與 F-look 同一類「停用不給互動回饋」;inline-action.spec.md「自身停用」列;2026-11-26 產品 canary 回報 C20)。CTRL-inline-hover 對照:可用那顆滑過會變
 *   L-menu-dialog / -sheet / -viewer / -popover  窄視窗叫出 Menu 浮層時側欄內容畫兩份(版面上被蓋住的細列 + 浮層裡;sidebar.spec.md「同一份內容、畫兩份」),
 *                      開關狀態放在側欄外 → 從浮層裡打開的 Dialog / Sheet / FileViewer / Popover 只有 1 份、讀得到、打得了字,Esc 只關它、焦點回浮層裡那顆按鈕
 *                      (AppShell 範例 LayersInsideMenu 本身;修前兩份互相標成 aria-hidden)。CTRL-menu-side(並排)/ CTRL-menu-outside(寫在側欄外)對照
 *   L-menu-widen       開著 Dialog 時放寬到並排 → 換成版面上那一份畫,過程中從不同時開兩份
 *   L-rail-popover     細列上先開著的 Popover 被 Menu 浮層蓋住 → 照舊收起,Menu 收回後不再冒出來
 *   L-menu-viewer-coexist  並存的 FileViewer(旁邊留一區可用)放在側欄裡 → 被蓋住那一份不把檢視器設成 inert
 *   K-cmdb-modal       「這一下 ⌘B 由誰處理」(與 Esc 分層同一類:按鍵歸焦點所在那一層):頁面有可收合側欄、modal「工作區設定」對話框裡是不可收合的設定導覽,
 *                      焦點在導覽上按 ⌘B → 背景頁側欄不切換、不寫 sidebar_state、沒人攔(sidebar.spec.md「持久化與快捷鍵」;2026-11-26 產品 canary 回報 C13)
 *   K-cmdb-none-cookie 不可收合的側欄經 useSidebar().setOpen 開關 → 不寫 sidebar_state(同上)
 *   K-cmdb-rowonly     同一個對話框改放「對話框的左導覽」的程式給法(SidebarProvider 只給列 context、沒有 <Sidebar> 外框;overlay-surface.spec.md「左導覽 + 右內容」,BL-002):
 *                      焦點在選單列上按 ⌘B → 背景頁側欄不切換、不寫 sidebar_state、沒人攔(沒有 <Sidebar> 登記的 Provider 同 none)
 *   K-cmdb-rowonly-cookie 同上那個 Provider 經 useSidebar().setOpen 開關 → 不寫 sidebar_state
 *   K-cmdb-live        頁面裡有 aria-live 區(AI agent 對話區)時同 K-cmdb-modal:Radix 保留 live 區的祖先、不標 aria-hidden,側欄外殼看不出自己在背景(2026-12-22)
 *   K-cmddot-modal     同一頁對話框開著按 ⌘. → 右側面板不開關、沒人攔(與 ⌘B 同一支判斷 AppShell/modal-background.ts)
 *   K-cmddot-menu      窄視窗側欄叫成 Menu 浮層、焦點在裡面按 ⌘. → 右側面板照常開關、攔下(與 ⌘B 同一個例外)
 *   K-cmddot-popover   非 modal 的 Popover 開著、焦點在裡面按 ⌘. → 照常開關(錨定浮層的 role 也是 dialog,不得當成 modal)
 *   K-cmddot-none      沒有給右側面板的頁按 ⌘. → 沒人攔、也不記成開:換到有面板的頁時面板不會自己打開
 *   CTRL-cmddot(對照) 沒有浮層時按 ⌘. → 右側面板開 / 關、攔下
 *   F-aside-return     右側面板收起(× 按 Enter / 面板裡按 ⌘. / 滑鼠點 ×)→ 焦點回開啟它的那顆鈕(滑鼠不畫鍵盤框;從浮層裡的按鈕打開的 → 開那個浮層的鈕,浮層沒有觸發鈕也是);焦點在面板外時按 ⌘. 不搬
 *   F-aside-fallback   開啟它的那顆鈕已不在 → 焦點到 #app-shell-main(app-shell.spec.md「Right panel」;修前都掉到 body)
 *   F-decision-short   決策卡比面板高(視窗高 360):題目、×、按鈕留在面板裡、選項區捲得到最後一格;放得下時(高 800)高度與不設上限時相同
 *   F-unfavorite-page / F-unfavorite-focus  Sidebar「混合內容」範例取消收藏:目前頁面被拿掉 → 換到鄰近那一項(清空 → Inbox)、焦點接到同一條順序(sidebar.spec.md「列由產品刪除時焦點去哪」)
 *   CTRL-cmdb(對照)   對話框關著、焦點在頁面上按 ⌘B → 頁面側欄收起、寫 cookie、攔下(量具看得到切換 / cookie / 攔截)
 *   CTRL-scene-swap(對照,量具自己)上一個場景的對話框放慢收起 → 換場景等它真的從頁面拿掉才換(2026-12-24:原本只等「不是開著」,收起動畫還在跑
 *                      就換,對話框收完把焦點還到新場景 —— 有 AppShell 的場景會冒出「跳到主要內容」、蓋住側欄開關,五片裡三片「按不到」)
 *   CTRL-clean / CTRL-button(對照)乾淨的欄位 / 按鈕上第一下 Esc 就關(只量「看得到關閉」,不含焦點去哪)
 *
 * ── 突變 → 該紅的列(--selftest;MUTANTS 是單一來源,這裡是人讀版)──
 *   LinkInput 只看 raw defaultPrevented(第一輪的寫法)→ E-link-edit / E-link-typed(困住,永遠關不掉)
 *   editSettleKeyProps 不宣告 Esc 層 → E-inline-edit / E-link-edit / E-link-typed;DatePicker 草稿不宣告 → E-datepicker-draft / E-inline-edit-custom-date;
 *   DatePicker 草稿的 Esc 不看 Radix 已用掉 → E-datepicker-draft / E-inline-edit-custom-date(同一個輸入框放進 InlineEdit,同一個根因)
 *   InlineEdit 自訂編輯容器不宣告 Esc 層 → E-inline-edit-custom / E-inline-edit-custom-date / F-inline-edit-enter-focus / F-inline-edit-click-open / F-read-keyboard;進編輯不把焦點補進編輯容器 → F-inline-edit-enter-focus / F-read-tip-text / F-read-keyboard;
 *   Calendar 詳情開始欄的 DatePicker 不傳 defaultOpen → F-inline-edit-click-open;
 *   編輯容器不看就近的那一層 / 不看 Radix 已用掉 → E-inline-edit-custom-date(各紅一段);編輯容器只看不認領 → E-inline-edit-custom / -date / F-inline-edit-enter-focus / F-inline-edit-click-open
 *   DataTable 根不宣告 self 層 → E-datatable-cursor / E-datatable-hidden-col / E-datatable-cell-widget(它的第二下就是這一層);Calendar 方塊不宣告 → E-calendar-tile;
 *   Calendar 出格回長條 DOM 所在那一天(2026-11-25 前的 dayStopOf(焦點所在那一格))→ E-calendar-tile
 *   DataTable 連結格 / 開關格不宣告格內那一層 → E-datatable-cell-widget
 *   「焦點掉了」只認 body(lib/overlay-focus-return.ts isFocusLost 不認外殼;= 2026-11-27 前 DataTable 的寫法)→ F-datatable-edit-in-dialog
 *   拖曳中不收下 Esc → E-drag / E-drag-pointer / E-drag-table / E-drag-table-handle;
 *   列首把手拖起時不接焦點 / 接焦點時照鍵盤畫框 → E-drag-table-handle;任何一張表一捲就收把手 → S-table-twin-scroll
 *   拖曳中只有焦點在被拖的東西上才收下 Esc → E-drag-pointer
 *   Combobox 丟掉 name / data-* → E-combobox / C-combobox-focus / C-people-focus;PeoplePicker 解構了 name 卻不轉下去 → C-people-focus;表單 Esc 不看 Radix 已用掉 → E-combobox-popup(+ 接著量的 E-combobox;也不認領 → F-rename)
 *   複合欄位的 blur 一律轉呼叫 → B-popup / B-overflow / B-leave-* / N-esc-tab;彈出層關掉的那一下不補量 → B-leave-blank / -next / -tab;
 *   收起動畫期間不提早還焦點 → N-esc-tab / N-esc-tab-modal / N-esc-tab-in-dialog;淡出期間不替外層繞圈 / 只在還沒離開畫面時繞 / 收完了還一直繞 / 只繞往前 / 繞進輸入框不反白 / 多行的也反白 / 帶 Ctrl 的也繞 → N-esc-tab-in-dialog;modal 收起時不撤這次開啟加上的 aria-hidden → N-esc-tab-modal / F-alert-return;收起那一刻不看打開時記的觸發鈕 → N-esc-tab-modal;
 *   焦點困在另一層收起中的浮層裡仍當成「已被接走」、對話框收完也不再還 → F-confirm-close-parent / F-menu-delete-parent / F-menu-closes-host / F-opener-gone-closing;只少收完再還那一次 → F-opener-gone-closing;按在遮罩上照瀏覽器預設 → F-mask-middle-press;問登記的落點時繞回同一筆也照問 → F-return-loop;只認已 inert 的那一層 → F-menu-delete-parent / F-menu-closes-host;
 *   焦點困在別處開的那一層裡也接手 / 找它是誰開的只看名字 → F-menu-closes-side;關掉時不看哪一層還開著、一律還給最外面 → F-inner-still-open;表格不先說好編輯結束的落點 → F-datatable-person-landing;
 *   沒有搜尋框的清單不在 Tab 路上(連 F-list-one-stop)/ 開啟落點不認它 → F-open-landing-list;長到要捲時外面的捲動區不讓開 / 連有搜尋框的也讓開 → F-list-one-stop;
 *   沒有一列可選的清單照樣佔一站(連 F-list-stop-follows)/ 開啟落點認它 / 帶原因的停用列不算停得到 → F-open-landing-no-option;只在掛上時判一次 → F-list-stop-follows;
 *   Popover 不放頁首頁尾的護欄 → F-leave-page-back / F-leave-page-forward / F-leave-page-dropped / F-leave-page-clean;只少頁首那個 → F-leave-page-back;只少頁尾那個 → F-leave-page-forward / F-leave-page-dropped;沒打開也放 → F-leave-page-clean;
 *   並存浮層把剛從自己開出來的那一層也當成旁邊 → E-coexist-child-esc;
 *   內容自己先拿走焦點時不記開啟者 → F-self-focus-return / F-open-landing-own;Dialog、Sheet 不管產品指定的落點、Popover 產品沒擋預設時不接預設 → F-open-landing-own;開啟落點不認滑桿與評分 / 不認拖放區 / 把 role="button" 都算進來 → F-open-landing-fields;說明圖示排在頁尾按鈕前面 → F-open-landing-info-only;傳送門不擋同一次按住的重複按鍵(連帶 F-close-held-key)/ 子選單漏擋 / 只看焦點在不在浮層裡 / 放開之後還在擋 / 只認新掛上的層(收起動畫還沒播完就再打開) → F-open-held-key;只擋打開、不擋關掉 → F-close-held-key;每一層各掛一組監聽 → F-held-key-listeners;不讓可以填的欄位優先、不看打開當下看不看得到、唯讀或表格列裡的欄位也算、停的是一顆按鈕的欄位不算、開關也越過前面的按鈕、Popover 只在打開那一刻挑一次、先停欄位再搬走、分頁列的每頁筆數也算 → F-open-landing-field-first;停在圖示鈕時提示跳出來 → F-open-landing-quiet;不記選單的觸發鈕 → F-menu / F-menu-fileviewer / F-self-focus-return;浮層打開時不記是誰打開的 → F-menu-select 與用到這份紀錄的另外十二列;把 Popover 自己的標題當成觸發鈕 → F-bulk-remove / F-aside-return,頁面上的標題 → F-popover-titled;開啟者停用 / 不見了不從原來的位置找、不見了的改給那一塊裡第一個、落在前面那一個裡、認不出位置時整塊跳過、跑出外層對話框、一站都沒有時不看外層接不接得住、不問 Alert 進來之前在哪、只問 Alert 那種不問對話框、只往前問一層、換頁也找下一站、只換 `main` 也當成換頁、把「跳到主要內容」當落點、停用的觸發鈕仍交給 Radix → F-opener-gone;Popover 裡的按鈕只認 aria-controls、不用打開時的紀錄 → F-aside-return;選單早一步拿掉時不往回找 → F-menu-select-still;Command 不代按列以外的按鈕 → E-menu-footer-enter;
 *   FileViewer 自己記開啟者(不經 useTriggerlessFocusReturn,2026-10-20 前的寫法)→ F-menu-fileviewer;FileUpload 不以被點的 × 為基準 → F-remove
 *   移除接力先找上一項 → F-remove-list-mid / F-remove-menu / F-remove-table-next;落點不看 visibility → F-remove-list-last;不看焦點在哪一律搬 → F-remove-list-outside;
 *   清空不交給退路 → F-remove-list-empty / B-overflow / F-remove-table-empty;接力登記不記是產品登記的 → F-remove-table-own;
 *   頁尾那一步退回自寫選擇器(Dialog / Sheet)→ F-open-landing-footer
 *   公開做法不認浮層裡的焦點 → F-remove-menu / F-remove-confirm / F-remove-table-own;選單關閉不問移除接力 → F-remove-menu / F-remove-table-own;對話框還焦點不問移除接力 → F-remove-confirm;
 *   沒走關閉、整份直接拿掉的浮層不記焦點停在哪(共用那一支;不是 modal 的對話框、側板、檢視器各一個)→ F-remove-direct;內建接力晚一步才登記落點 → F-remove-table-dialog(DataTable)/ F-remove-tree-dialog(TreeView);登記的落點不看焦點已被接走 → F-remove-table-dialog-undo(連帶 F-alert-return);TreeView 的列搬到別層時不給落點 → F-move-tree-dialog;
 *   接力放焦點時不說是滑鼠造成的(共用那一支、DataTable、TreeView 各一個)→ F-remove-ring-mouse(共用那一支連帶 F-bulk-remove);鍵盤造成的也說不畫 → F-remove-ring-key;
 *   批次動作列拿掉時不還焦點、把從確認框回來當成進來 → F-bulk-return / F-bulk-remove;往回找選單是誰開的時不看打開那一刻記下的按鈕 → F-bulk-return / F-menu-closes-side;Alert 拿掉時不還焦點 → F-alert-return,連經過提示列的兩列;從對話框外面進來也照記、停在對話框外框、進來之前的那一顆拿掉後不從所在的浮層往回找(接力、落點各一個)、一般頁面不找它的下一站、整段換掉也找、不交給確認框關閉那一步 → F-alert-return;一打開就選好時只認表格 → F-bulk-return / F-bulk-remove,樹只認畫出來的列、認成旁邊勾著的篩選、還給樹的那一列時自己捲 → F-bulk-return;登記的那一顆還在就當成沒有落點、清單不認得它是一層、只在列先拆掉時才算得出來、表格不認得勾選框那一格、表格不管停在「全選」的焦點、把停用的「全選」當成接得住、把清單接好的焦點再搬走、一打開就選好時不拿它服務的那張表格頂替進來之前的那一顆、拿到旁邊沒選的那一張(服務的是表格、是自組清單都算;連帶 F-bulk-return)→ F-bulk-remove;焦點有沒有掉、對著要去的那一顆問 → F-bulk-landing-own;
 *   錨點看不到時一律用 visibility 藏 / 虛擬捲動拆掉握著焦點的列 / 那一列用物件找不用列 id / 看不到的選單、名片照樣執行 Enter / 被刪時把畫面捲過去 → F-scroll-away;
 *   DataTable 列卸載不接力 → F-remove-table-*;DataTable 清空不落表格本身 → F-remove-table-empty(各突變實際連帶紅哪幾列見 MUTANTS 的 expectRed)
 *   背景判斷只看 aria-hidden → K-cmdb-live / K-cmddot-modal;把 Popover 當 modal → K-cmddot-popover;⌘. 不看 modal → K-cmddot-modal;沒有面板的頁也接 ⌘. → K-cmddot-none;右側面板不還焦點 → F-aside-*;
 *   決策卡沒有高度上限 → F-decision-short;「混合內容」範例取消收藏不換頁 / 不接焦點 → F-unfavorite-page / F-unfavorite-focus
 *   結算 Enter 不 preventDefault → F-enter-commit;LinkInput Enter 一律 blur → F-link-enter-stay
 *   LinkInput 無效的 Enter 也記「要還焦點」、離開欄位不作廢 → F-link-enter-next;endAction 卸載不交焦點 → F-end-action;endAction 以名字當 key → F-end-action-keep
 *   輸入盒外框不留焦點 → C-composer-mouse;輸入盒不接力 → C-composer-keyboard
 *   DatePicker 收起日曆不還焦點給輸入框 → F-date-return;共用的可聚焦停用握著焦點時仍轉原生 disabled → F-pagination / F-look / F-label-action;FieldLabelAction 不接共用那一份 → F-label-action;改名「儲存」空白仍可按 / 有字也按不了 → F-rename
 *   選值清單搜尋不去頭尾空白 → V-search-trim;打字重排、清空沒還原(各自一個)→ V-search-order;Command 不去空白 → V-command-trim,清空沒還原(清單、群組裡面各一個)→ V-command-order,
 *   還原時整份重掛 → V-command-row;0 筆的內容不能捲 → V-command-empty;
 *   FileViewer 說明改過不宣告 Esc 層 / 宣告了卻不還原 → E-viewer-description;晚到的值直接蓋掉 / 改回來仍送舊的 → E-viewer-description-late;縮放比例同樣兩種 → E-viewer-zoom;
 *   DataTable 游標的有效性不看欄是否可見 → E-datatable-hidden-col;守門不驗收(沒人認領也不重新派)→ E-unchained;
 *   DatePicker 草稿乾淨時也替 consumer 認領 → E-unchained;Combobox 不把「+N」卡算進欄位 → B-overflow;
 *   可聚焦的停用保留 aria-disabled 那一組長相(2026-10-07 前的寫法:滑過變回原本的填色)→ F-look
 *   PopoverContent 沒有觸發點時不記開啟者、不還(2026-11-27 前)→ F-popover-anchor;還焦點當成 modal(按在外面也搶回)→ F-popover-anchor-outside
 *   焦點離開通知不收合 / 收合時不看滑鼠停不停在上面 / 切視窗也收合 → F-toast-resume;整則通知仍是停點 → F-toast-tab-stop;內容不照外框的高裁、字型用 sonner 的 → F-toast-stack
 *   不另外記焦點從哪來 / 握著焦點的那一則消失時不還 → F-toast-layer
 *   導覽卡只記進來那一刻的元素 → F-entered-from-layer;小面板、側板按在外面收起時不問焦點還在不在自己裡面 → 同一列(小面板另有 F-toast-layer);按下的那一刻就收也當成焦點還在裡面 → F-outside-button;按下時不記握著焦點的是誰 → 同一列與 F-toast-layer
 *   不先請通知清單還焦點 → F-toast-action / F-toast-leave / F-toast-shortcut / F-toast-modal-esc / F-toast-coexist-esc / F-toast-resume(按 × 時焦點掉了,清單不知道人已經離開);非 modal 浮層把通知當成點外面 → F-toast-outside / F-toast-shortcut;
 *   版面上那一份不知道自己被蓋住 → L-menu-*(6 列);連已經畫出來的也拔掉 → L-rail-popover;FileViewer 不看自己被蓋住 → L-menu-viewer-coexist;
 *   Menu 一開始收起就當作沒蓋住 → L-menu-widen
 *   單選選建立列不收起 → F-create-single;多選選建立列也收起 → F-create-multi;沒有 href 的麵包屑照樣輸出 <a> → F-breadcrumb-no-href
 *
 * 用法:
 *   node scripts/gates/browser/escape-and-focus-contract-invariant.mjs                  判定(現行原始碼;段分給 --lanes=<n> 個瀏覽器同時走,預設 4)
 *   node scripts/gates/browser/escape-and-focus-contract-invariant.mjs --selftest       對照組(全部單一根因突變,個數見 MUTANTS)
 *   node scripts/gates/browser/escape-and-focus-contract-invariant.mjs --selftest --shard=<k>/<n>   只跑第 k 片突變(CI matrix 平行;覆蓋率靜態驗)
 *   新增一列、或替某道突變補 expectRed 時:每道突變連「鄰居」(改同一支檔,或有共用的 expectRed)該紅的列一起量(rowsFor),所以會有別道突變開始量到這一列;
 *     分片也會重排。先把量得到這一列的突變全掃過(不是只跑自己那一道),漏掉的會在 CI 一片一片紅
 *   … --selftest --full     突變也走全部段(平常只走相關的段,見 rowsFor;改這支閘的結構時用它對照)
 *   node scripts/gates/browser/escape-and-focus-contract-invariant.mjs --root=<dir>     改量另一棵原始碼(例:git archive 出來的修改前基準樹)
 */
import {
  INSTRUMENT_FAIL_MARKER,
  closeBrowsersAtExit,
  installPendingTimerLedger,
  launchBrowserOrSkip,
  settleAfterInteraction,
} from '../../lib/launch-browser.mjs'
import { SELFTEST_STALE_MARKER } from '../../lib/selftest-stale-marker.mjs'
import {
  InstrumentError,
  POINTERDOWN_OUTSIDE_ENV,
  FOCUS_SCOPE_BRANCH_FLOOR_ENV,
  REACT19_STRICT,
  REPO_ROOT,
  WAIT_CAP_MS,
  bundleDsHarness,
  compileDsCss,
  makeDriver,
  mountHarness,
  mutantFor,
  replaceOnce,
  resolveSourceRoot,
  shardFromArgs,
} from '../../lib/ds-source-harness.mjs'

/** T-truncated-link 的那一段字(harness 裡的 LONG_LINK 同一句) */
const LONG_LINK_TEXT = '二〇二六年第三季供應商對帳明細與差異說明'
/** T-truncated-field 的人名(harness 裡的 LONG_NAME 同一句) */
const LONG_NAME_TEXT = '歐陽亞歷山卓克里斯多福二世'
const SELFTEST = process.argv.includes('--selftest')
const SOURCE_ROOT = resolveSourceRoot()
/**
 * 同時走幾條 lane:完整判定分段(runWhole)、selftest 分突變。每條 lane 一個瀏覽器、一個分頁 —— 同 story-demo-focus:焦點與鍵盤事件不跨 lane 共用。
 * 2026-12-22 前:單一突變要把全部列整趟走完(大多是等版面 / 焦點靜止,CPU 約 20%;2026-10-21 加 B-leave / N-esc-tab 之後每趟多約 33 秒),全部變體循序跑要半小時以上;
 * `--lanes=1` = 循序(除錯用)。
 */
const LANES = Math.max(1, Number(process.argv.find((a) => a.startsWith('--lanes='))?.slice('--lanes='.length) ?? 4) || 4)
/** 除錯用:`--only=<突變 id>[,<id>…]` 只跑這幾個突變(不檢查覆蓋率 —— 這一趟不算 selftest 通過,結尾會明說) */
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',').filter(Boolean) ?? null
/**
 * `--shard=<k>/<n>`(selftest):只跑第 k 片突變,照要走的秒數平均分(下方 shardOf)。CI 把對照組拆成 n 片平行跑(ci.yml
 * verify-browser-escape-focus-control 的 matrix;2026-10-21 加 B-leave / N-esc-tab 之後整趟估 1.3–1.5 倍,單一 job 會貼到 25 分上限):
 * 各片各自驗「每個突變剛好紅它的 expectRed」;覆蓋率改成靜態驗 —— 每一條契約列都必須出現在某個突變的 expectRed(各片都證明了自己的突變
 * 剛好紅 expectRed,所有片合起來 = 動態覆蓋;靜態覆蓋只在第 0 片驗)。
 * 基準 = 一趟完整判定,只在第 0 片跑(2026-11-26:每片都跑 = 同一趟判定一次 CI 跑 n 次);其他片的每個突變那一趟量它與鄰居突變該紅的列加固定抽樣列(見下方 rowsFor)、紅的列必須剛好等於 expectRed,所以現行原始碼哪一列退步,那幾片照樣紅,第 0 片的基準另印判定那一行。CI 不另跑判定(2026-11-26 拿掉 verify-browser-overlay 那一趟:它與這裡的基準是同一個 runVariant、同一個分頁設定)。
 * 不給 = 一片跑全部(本機 `npm run test:escape-and-focus-contract`、meta-test)。
 */
const SHARD = shardFromArgs()

// ─── 單一根因突變(--selftest;file 相對 packages/design-system/src;個數不抄進註解)──────────────────────
const MUTANTS = [
  {
    id: 'focus-lost-body-only',
    what: '「焦點掉了」只認 null / body / 已卸載,不認浮層外框接住的那種(= 2026-11-27 前 DataTable 兩條分支的寫法;workspace H 組 H16)',
    file: 'lib/overlay-focus-return.ts',
    // F-select-pick-in-dialog:2026-12-04 起 returnFocusToOpener 也經 isFocusLost 判「焦點掉了沒」(Dialog 裡可搜尋 Select 選定後停在外框)
    // F-datatable-person-landing:那一列的表格也放在對話框裡,名單收起、握著焦點的搜尋框卸載後焦點同樣停在對話框外框
    // F-opener-gone:「對話框裡的清單刪到空」(BL-1083)—— 從列上的 ⋯ 選單刪掉最後一列,觸發鈕跟著不見,對話框的焦點鎖先把焦點停在外框;不認外框 = 沒人接
    // F-bulk-remove 不連帶(BL-1368 起):對話框裡全部移除時,表格沒認出焦點掉了,也會替拿掉的那一列留落點(relayRemovedFocus),批次動作列收掉時問得到;兩處一起拿掉才會紅
    expectRed: ['F-datatable-edit-in-dialog', 'F-datatable-person-landing', 'F-select-pick-in-dialog', 'F-opener-gone', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /return !!host && now !== host && now\.contains\(host\)/, 'return false'),
  },
  {
    id: 'link-input-consumer-first-raw',
    what: 'LinkInput 的 Esc 不先歸自己、只看 raw defaultPrevented(2026-10-01 第一輪的寫法,獨立驗證抓到的困住)',
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['E-link-edit', 'E-link-typed'],
    apply: (src) => replaceOnce(src, /\n      if \(e\.key === 'Escape' && ownsEscape\) \{ settleKeys\.onKeyDown\(e\); return \}\n/, '\n'),
  },
  {
    id: 'edit-settle-no-escape-layer',
    what: 'editSettleKeyProps 不宣告 Esc 層(就地編輯中按 Esc 連浮層一起關)',
    file: 'components/Field/field-edit-keys.ts',
    // F-datatable-edit-in-dialog:格裡的文字編輯器也經 editSettleKeyProps 宣告這一層(2026-11-27 實跑:不宣告 → Esc 連對話框一起關)
    expectRed: ['E-inline-edit', 'E-link-edit', 'E-link-typed', 'F-datatable-edit-in-dialog'],
    apply: (src) => replaceOnce(src, /return \{ onKeyDown: makeEditSettleKeyHandler\(settle\), \.\.\.escapeLayerProps\(escapeLayer\) \}/,
      'return { onKeyDown: makeEditSettleKeyHandler(settle) }'),
  },
  {
    id: 'inline-edit-custom-no-escape-layer',
    what: 'InlineEdit 自訂 renderEdit 的編輯容器不宣告 Esc 層(2026-11-25 前的形狀:只有預設 Input / Textarea 經 editSettleKeyProps 宣告)',
    file: 'components/InlineEdit/inline-edit.tsx',
    // 四列的「取消編輯」那一下都靠這一層:拿掉 → 那一下 Radix 直接關對話框 / 詳情(E-inline-edit-custom-date 兩段都在這一下紅;
    // F-inline-edit-click-open 第二下 Esc 連詳情一起關,2026-11-27 實跑)
    // Esc 不取消編輯 → 焦點回不到檢視鈕,F-read-keyboard 連帶紅(2026-12-26 實跑)
    expectRed: ['E-inline-edit-custom', 'E-inline-edit-custom-date', 'F-inline-edit-click-open', 'F-inline-edit-enter-focus', 'F-read-keyboard'],
    apply: (src) => replaceOnce(src, /\{ \.\.\.escapeLayerProps\(true\), onKeyDown: handleCustomEditKeyDown \}/, '{ onKeyDown: handleCustomEditKeyDown }'),
  },
  {
    id: 'inline-edit-no-enter-focus',
    what: 'InlineEdit 進編輯時不把焦點補進編輯容器(控件不接 autoFocus 時焦點停在對話框本身;2026-11-25 前的形狀)',
    file: 'components/InlineEdit/inline-edit.tsx',
    // E-inline-edit-custom 不在內:那一列的 Select 進編輯即開選單,焦點由選單自己搬進彈出層、收起時 Radix 還給觸發欄位
    // 焦點沒進編輯容器 → 按 Esc 沒有人收、停在編輯裡,回不到檢視的字:F-read-tip-text、F-read-keyboard 同一個根因連帶紅(2026-12-26 實跑)
    expectRed: ['F-inline-edit-enter-focus', 'F-read-keyboard', 'F-read-tip-text'],
    apply: (src) => replaceOnce(src, /\n    tabbableOrder\(box\)\[0\]\?\.focus\(\)\n/, '\n'),
  },
  {
    id: 'calendar-detail-time-no-open',
    what: 'Calendar 詳情的開始欄進編輯不開日曆(renderEdit 的 DatePicker 不傳 defaultOpen;2026-11-27 前的形狀:要再點一次)',
    file: 'components/Calendar/calendar-event-detail.tsx',
    expectRed: ['F-inline-edit-click-open'],
    apply: (src) => replaceOnce(src, /\n\s+defaultOpen\n/, '\n'),
  },
  {
    id: 'inline-edit-custom-esc-not-nearest',
    what: 'InlineEdit 編輯容器收 Esc 時不看「就近的那一層是不是自己」(焦點所在的可打字 DatePicker 有打了還沒存的字時,同一下又還原草稿又取消編輯)',
    file: 'components/InlineEdit/inline-edit.tsx',
    // Select 那兩列不在內:那兩列沒有一下 Esc 要這一道擋(2026-11-25 審查者探針:拿掉它 37 列照綠)
    expectRed: ['E-inline-edit-custom-date'],
    apply: (src) => replaceOnce(src, /\n      if \(nearest !== e\.currentTarget\) return\n/, '\n'),
  },
  {
    id: 'inline-edit-custom-esc-ignores-radix-used',
    what: 'InlineEdit 編輯容器收 Esc 時不看這一下是否已被 Radix 用掉(控件自己的日曆開著時,同一下又關日曆又取消編輯)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['E-inline-edit-custom-date'],
    // 只拿掉「看結果就停」那一道,呼叫照留:isEscapeForControl 同時是「認領」(下一個突變),一起拿掉就不是單一根因
    apply: (src) => replaceOnce(src, /\n      if \(!isEscapeForControl\(e\)\) return\n      e\.preventDefault\(\)\n      cancel\(\)\n/, '\n      void isEscapeForControl(e)\n      e.preventDefault()\n      cancel()\n'),
  },
  {
    id: 'inline-edit-custom-esc-no-claim',
    what: 'InlineEdit 編輯容器只「看」這一下還在不在、不認領(isEscapeTakenElsewhere 代替 isEscapeForControl):取消了編輯,浮層守門卻當作沒人接、重新派一次,同一下連對話框一起關(lib/overlay-escape.ts「宣告 ≠ 處理」)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['E-inline-edit-custom', 'E-inline-edit-custom-date', 'F-inline-edit-click-open', 'F-inline-edit-enter-focus'],
    apply: (src) => replaceOnce(
      replaceOnce(src, /import \{ ESCAPE_LAYER_ATTR, escapeLayerProps, isEscapeForControl \} from '@\/design-system\/lib\/overlay-escape'/,
        "import { ESCAPE_LAYER_ATTR, escapeLayerProps, isEscapeForControl, isEscapeTakenElsewhere } from '@/design-system/lib/overlay-escape'"),
      /\n      if \(!isEscapeForControl\(e\)\) return\n      e\.preventDefault\(\)\n      cancel\(\)\n/, '\n      if (isEscapeTakenElsewhere(e)) return\n      e.preventDefault()\n      cancel()\n'),
  },
  {
    id: 'datepicker-draft-no-layer',
    what: 'DatePicker 可打字欄位的草稿不宣告 Esc 層',
    file: 'components/DatePicker/date-picker.tsx',
    // 當 InlineEdit 的編輯控件時,就近的那一層變成編輯容器 → 還原草稿那一下同時取消編輯(E-inline-edit-custom-date (a) 第二下),同一個根因連帶紅
    expectRed: ['E-datepicker-draft', 'E-inline-edit-custom-date'],
    apply: (src) => replaceOnce(src, /\{\.\.\.escapeLayerProps\(inputDraft !== displayLive \|\| inputInvalid\)\}/, ''),
  },
  {
    id: 'datepicker-esc-ignores-radix-used',
    what: 'DatePicker 可打字欄位的 Esc 不看這一下是否已被 Radix 用掉(日曆開著按 Esc 又關日曆又還原草稿 = 一下兩層)',
    file: 'components/DatePicker/date-picker.tsx',
    // 同一個輸入框放進 InlineEdit 也是一下兩層(E-inline-edit-custom-date (a) 第一下又關日曆又還原草稿),同一個根因連帶紅
    expectRed: ['E-datepicker-draft', 'E-inline-edit-custom-date'],
    apply: (src) => replaceOnce(src, /\n +if \(!isEscapeForControl\(e\)\) return\n/, '\n'),
  },
  {
    id: 'datatable-no-self-layer',
    what: 'DataTable 表格根不宣告格游標 / 列選取那一層',
    file: 'components/DataTable/data-table.tsx',
    // 隱藏欄之後重新放上的游標同樣靠這一層(E-datatable-hidden-col 的第一下 Esc 也會直接關),同一個根因連帶紅;
    // E-datatable-cell-widget 的第二下(回格導覽之後清游標)也是這一層 —— 拿掉它,第二下就直接關對話框,同一個根因連帶紅
    expectRed: ['E-datatable-cell-widget', 'E-datatable-cursor', 'E-datatable-hidden-col'],
    apply: (src) => replaceOnce(src,
      /\{\.\.\.escapeLayerProps\(\(hasCellCursor && editingCellId == null\) \|\| \(enabled && hasAnySelection\), 'self'\)\}/,
      ''),
  },
  {
    id: 'datatable-cell-widget-no-layer',
    what: 'DataTable 試算表模式的連結格 / 開關格不宣告格內那一層(焦點在格裡的連結 / 鉛筆 / 勾選框時按 Esc 連對話框一起關)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['E-datatable-cell-widget'],
    // 錨點跟著原始碼:b3d11fd8(155 dt 線必修 3)把 `colType === 'url'` 改問 cellDrawsShell(畫外殼的格,網址格包含在內)
    apply: (src) => replaceOnce(src,
      /\n        \{\.\.\.escapeLayerProps\(spreadsheetMode && !isEditingThisCell && \(cellDrawsShell \|\| colType === 'boolean'\), 'subtree'\)\}\n/,
      '\n'),
  },
  {
    id: 'calendar-tile-no-layer',
    what: 'Calendar 事件方塊不宣告格內那一層',
    file: 'components/Calendar/calendar-event-piece.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['E-calendar-tile'],
    apply: (src) => src.split('{...escapeLayerProps(true)}').join(''),
  },
  {
    // 2026-11-25 前的寫法:出格回焦點所在那一格的停靠點 —— 跨日長條的 DOM 在起點那一天,從第 2 天進格、Esc 回到第 1 天
    id: 'calendar-tile-exit-dom-cell',
    what: 'Calendar 出格回長條 DOM 所在那一天(不記進格那一天)',
    file: 'components/Calendar/calendar-month-keyboard.ts', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['E-calendar-tile'],
    apply: (src) => replaceOnce(src, /const exitTo = \(\) => \(day !== null \? dayStopByIso\(day\) : null\) \?\? dayStopOf\(cell\)/, 'const exitTo = () => dayStopOf(cell)'),
  },
  {
    id: 'drag-no-escape-layer',
    what: '拖曳中不收下 Esc',
    file: 'lib/drag-announcements.ts',
    expectRed: ['E-drag', 'E-drag-pointer', 'E-drag-table', 'E-drag-table-handle'],
    apply: (src) => replaceOnce(src, /dragging \? holdEscapeForDrag\(\) : undefined/, 'undefined'),
  },
  {
    // 2026-12-04 BL-078 規格核對抓到的那一種:只認焦點在拖曳的東西上。焦點在把手時(E-drag)照樣綠
    id: 'drag-escape-needs-focus',
    what: '拖曳中只有焦點在被拖的東西上,才收下 Esc',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-drag-pointer'],
    apply: (src) => replaceOnce(src, /if \(event\.key !== 'Escape'\) return\n {4}claimEscape\(event\)/, "if (event.key !== 'Escape' || !(event.target as Element).closest('[aria-roledescription], [data-row-drag-handle]')) return\n    claimEscape(event)"),
  },
  {
    id: 'data-table-handle-press-no-focus',
    what: '拖起列首把手時不接焦點(點按鈕不移焦點的瀏覽器,焦點留在表格外 → 對話框跟著關)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['E-drag-table-handle'],
    apply: (src) => replaceOnce(src, /\n    if \(grip && grip !== document\.activeElement\) handFocusTo\(grip, \{ preventScroll: true \}\)/, ''),
  },
  {
    id: 'data-table-handle-focus-ring',
    what: '拖起列首把手時不管是不是滑鼠、一律照鍵盤聚焦(把手多一圈鍵盤焦點框)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['E-drag-table-handle'],
    apply: (src) => replaceOnce(src, /handFocusTo\(grip, \{ preventScroll: true \}\)/, 'grip.focus({ preventScroll: true, focusVisible: true } as FocusOptions)'),
  },
  {
    id: 'data-table-scroll-latch-any-table',
    what: '任何一張表一捲就收起把手(閂鎖整頁共用,滑鼠停著的另一張表也被收掉)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['S-table-twin-scroll'],
    apply: (src) => replaceOnce(src, /tableEl\?\.matches\(':hover'\)/, 'true'),
  },
  {
    id: 'combobox-drops-form-props',
    what: 'Combobox 觸發區不接 name / data-*(2026-10-01 前的解構丟棄)',
    file: 'components/Combobox/combobox.tsx',
    // 多選 PeoplePicker 經 Combobox 把 name 掛到觸發區,同一個根因連帶紅 C-people-focus 的多選那一半
    expectRed: ['E-combobox', 'C-combobox-focus', 'C-people-focus'],
    apply: (src) => replaceOnce(src, /\{\.\.\.\(\(\{ \.\.\.dataAttrs, name \}\) as unknown as React\.HTMLAttributes<HTMLDivElement>\)\}/, ''),
  },
  {
    id: 'people-picker-drops-name',
    what: 'PeoplePicker 解構了 name 卻不轉給 Select / Combobox(單選與兩種多選共用的那一份 props 少了它;C25 之前型別上沒有 name)',
    file: 'components/PeoplePicker/people-picker.tsx',
    expectRed: ['C-people-focus'],
    apply: (src) => replaceOnce(src, /maxHeight, minWidth, name, loading,/, 'maxHeight, minWidth, loading,'),
  },
  {
    id: 'form-esc-ignores-radix-used',
    what: 'useFormValidation 的 Esc 不看這一下是否已被 Radix 用掉(清單開著按 Esc 又關清單又回復)',
    file: 'components/Field/use-form-validation.ts',
    // E-combobox 接著 E-combobox-popup 的狀態量(值已被那一下回復 → 欄位變乾淨,下一下 Esc 直接關對話框),同一個根因連帶紅;
    // 拿掉的這一問同時是「認領」(lib/overlay-escape.ts「宣告 ≠ 處理」):不問就不認領,守門留住的那一下回復之後又被重新派、連對話框一起關 ——
    // AgentPanel 改名對話框(同一支 hook)第一下 Esc 就關,F-rename 連帶紅
    expectRed: ['E-combobox', 'E-combobox-popup', 'F-rename'],
    apply: (src) => replaceOnce(src, /\n          if \(!isEscapeForControl\(e\)\) return\n          form\.setValue\(path, original/, '\n          form.setValue(path, original'),
  },
  {
    id: 'composite-blur-forwards-always',
    what: '複合欄位的 blur 一律轉呼叫(焦點搬進彈出層也算離開)',
    file: 'lib/composite-field-focus.ts',
    // 「+N」卡是同一支判準的零件,一律轉呼叫時它也算離開(B-overflow 連帶紅);B-leave-* / N-esc-tab 要求「打開那一刻沒有驗證」,同一個根因連帶紅
    expectRed: ['B-overflow', 'B-popup', 'B-leave-blank', 'B-leave-next', 'B-leave-tab', 'N-esc-tab'],
    apply: (src) => replaceOnce(src, /if \(!isWithinCompositeField\(event\.relatedTarget, parts\)\) forward\(\)/, 'forward()'),
  },
  {
    id: 'no-persistent-opener',
    what: '開啟者住在選單裡時不改記選單的觸發鈕',
    file: 'lib/overlay-focus-return.ts',
    // FileViewer 2026-10-20 起消費同一支 hook(useTriggerlessFocusReturn)→ 兩列一起紅,證明它們吃的是同一份
    // F-menu-select、F-menu-select-still、F-popover-titled 不連帶:記到的那一顆跟著選單 / Popover 不見後,landingNear 會問打開那一層的是哪一顆,一樣找得回來(BL-1052)
    // F-self-focus-return 連帶(BL-1367):它的「選單項」那幾格同樣靠這裡找到觸發鈕
    // F-bulk-remove 不連帶(BL-1368 起):只剩選單項那一顆時,清單往回找選單是誰開的,還認得打開那一刻的按鈕(openerOfLayer);那一條一起拿掉才會紅
    // F-tab-context-return 連帶(BL-1450):它的「從右鍵選單的項目開對話框再關」兩格同樣靠這裡找到觸發鈕
    expectRed: ['F-menu', 'F-menu-fileviewer', 'F-self-focus-return', 'F-alert-return', 'F-remove-same-dialog', 'F-tab-context-return'],
    // 2026-12-24 起由裡往外每一層都記 → 只留最裡面那一顆
    apply: (src) => replaceOnce(src, /const chain = openerChainOf\(opener \?\? \(canTakeFocus\(radixTriggerOf\(content\)\) \? null : openerJustRemoved\(\)\)\)/, 'const chain = openerChainOf(opener ?? (canTakeFocus(radixTriggerOf(content)) ? null : openerJustRemoved())).slice(0, 1).map(({ el }) => ({ el, layer: null }))'),
  },
  {
    id: 'self-focus-opener-unrecorded',
    what: '內容自己先拿走焦點(欄位寫了 autoFocus、或在 effect 裡 focus())時不記開啟者(0.1.0-beta.167 的寫法:只在 onOpenAutoFocus 記,Radix 那時不派發;BL-1367)',
    file: 'lib/overlay-focus-return.ts',
    // F-open-landing-own 連帶(BL-1450):它的 autoFocus 那三格關閉後也要回打開它的按鈕
    expectRed: ['F-self-focus-return', 'F-open-landing-own'],
    apply: (src) => replaceOnce(src, /if \(inputAtOpen\.has\(content\) \|\| [^\n]+\) return [^\n]*\n/, 'if (content) return\n'),
  },
  {
    id: 'table-landing-unclaimed',
    what: '表格不先說好編輯結束的落點:找下一站的那一步比表格自己還焦點早,停在格裡重新畫出來的大頭貼、名片自己打開(2026-12-24 前)',
    file: 'components/DataTable/data-table.tsx',
    // E-table-cell-f2 連帶(BL-1275):選項、人員這幾種格再按一次 F2 = 收起浮層,走的是同一條收尾,一樣靠這個落點回到那一格
    // F-datatable-edit-in-dialog 連帶(BL-1450):試算表打字按 Enter 送出,值一換表格就先接一次焦點,落點也照這裡說好的(表格本身);沒說好 → 停在那一格
    // E-table-cell-time 連帶:時間格的確定、點外面、Esc、F2 走同一條收尾
    expectRed: ['F-datatable-person-landing', 'E-table-cell-f2', 'F-datatable-edit-in-dialog', 'E-table-cell-time'],
    apply: (src) => replaceOnce(src, /if \(el\) claimLanding\(el, home\)/, 'void el'),
  },
  {
    id: 'opener-always-outermost',
    what: '關掉時不看哪一層還開著,一律還給最外面、頁面上常駐的那一顆(2026-12-24 前對話框、側板、檔案檢視器的寫法:從還開著的 Popover 裡打開,關掉後焦點跳出 Popover)',
    file: 'lib/overlay-focus-return.ts',
    // F-entered-from-layer:導覽卡、提示、批次操作列收掉時小面板還開著(產品設成點外面不收),焦點被帶到外面的觸發鈕。
    // F-toast-layer 不連帶:小面板還開著時 sonner 自己就把焦點還進去,這一支看到焦點沒掉就不動
    // F-aside-return:同一種,收掉的是右側面板
    expectRed: ['F-inner-still-open', 'F-entered-from-layer', 'F-aside-return'],
    apply: (src) => replaceOnce(src, /chain\?\.find\(\(\{ layer \}\) => [^\n]+\)\?\.el \?\? null/, 'chain?.slice(-1)[0]?.el ?? null'),
  },
  {
    id: 'popover-title-taken-as-trigger',
    what: '開啟者住在有標題的 Popover 裡時,把 aria-labelledby 指到的標題當成觸發鈕、不再往下找(2026-12-24 前的寫法)',
    file: 'lib/overlay-focus-return.ts',
    // 「名字算不算觸發鈕」只有一支(triggerByLabel),找浮層開啟者的那一支也問它:確認框自己的標題被當成開啟者 → 批次動作列「全選 → ⋯ → 移除… → 確定」的接力跟著斷(2026-12-24 實跑,單獨重量一次相同)
    // F-popover-titled 不連帶(BL-1052):記到的那一顆跟著 Popover 不見後,landingNear 會問打開那個 Popover 的是哪一顆;那一列由 popover-page-heading-taken-as-trigger 管
    // F-aside-return 連帶:從有標題的 Popover 裡打開右側面板,面板給了退路、不往回問,只靠這裡找對觸發鈕
    expectRed: ['F-bulk-remove', 'F-aside-return'],
    apply: (src) => replaceOnce(src, /if \(!label \|\| content\.contains\(label\)\) return null/, 'if (!label) return null\n  if (content.contains(label)) return label'),
  },
  {
    id: 'popover-page-heading-taken-as-trigger',
    what: 'Popover 用頁面上的標題當名字時,把那個標題當成觸發鈕(2026-12-24 前的寫法:指到外面就算;BL-1025)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-popover-titled'],
    apply: (src) => replaceOnce(src, /return label\.hasAttribute\('aria-haspopup'\) && \(!controls \|\| controls === content\.id\) \? label : null/, 'void controls; return label'),
  },
  {
    id: 'opener-gone-no-landing',
    what: '開啟者停用了、或不見了時不從它原來的位置找(2026-12-24 前的寫法:焦點掉到 body;BL-1031)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone', 'F-covered-landing', 'F-inert-opener', 'F-more-gone', 'F-opener-gone-closing'],
    apply: (src) => replaceOnce(src, /\n {4}\?\? \(opener && [^\n]+ \? landingNear\(opener\) : null\)\n/, '\n'),
  },
  {
    id: 'opener-gone-leaves-dialog',
    what: '開啟者在外層對話框裡停用時,到底下的整個頁面去找下一站(modal 的焦點鎖外面)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return', 'F-opener-gone', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /const layer = home\.closest<HTMLElement>\(OVERLAY_SELECTOR\)/, 'const layer: HTMLElement | null = null'),
  },
  {
    id: 'opener-gone-skips-alert-origin',
    what: '跟 Alert 一起消失的開啟者不問 Alert「焦點進來之前在哪」,改落在旁邊的控件',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /\n {4}if \(to\) return to\n {2}\}\n {2}const home/, '\n    void to\n  }\n  const home'),
  },
  {
    id: 'opener-gone-asks-blocks-only',
    what: '跟自己那一層一起消失的開啟者只問 Alert、批次動作列,不問對話框(BL-1052:對話框的按鈕關掉自己、同一下打開下一個,下一個關掉後焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /const before = asked\.has\(el\) \? null : recordedOpener\(el\)/, "const before = asked.has(el) || !el.matches('[data-focus-layer]') ? null : recordedOpener(el)"),
  },
  {
    id: 'opener-gone-asks-one-layer',
    what: '只往回問一層:連續換開三個對話框,最後一個關掉後找不到最早打開的那一顆',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /\(takeRemovedOpenerReplacement\(before\) \?\? landingNear\(before, new Set\(\[\.\.\.asked, el\]\)\)\)/, 'takeRemovedOpenerReplacement(before)'),
  },
  {
    id: 'opener-gone-follows-page-switch',
    what: '開啟者連主內容區一起不見(換到另一頁)時照樣找下一站:焦點自己跑到新頁面的第一站',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /\n {2}if \(cut && !cut\.prev\?\.isConnected && cut\.el\.querySelector\('main,\[role="main"\]'\)\) return null\n/, '\n'),
  },
  {
    id: 'opener-gone-stops-at-main',
    what: '外殼留著、只換 `main` 本身時也當成換到另一頁:焦點掉到 body(只換 `main` 裡面的卻會到新內容的第一站)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /cut\.el\.querySelector\('main,\[role="main"\]'\)/, "(cut.el.matches('main') || cut.el.querySelector('main'))"),
  },
  {
    id: 'opener-gone-lands-on-skip-link',
    what: '把「跳到主要內容」當落點(拿到焦點就跳出來,蓋住左上角的選單鈕)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /'\[data-dismiss\],\[href="#app-shell-main"\]'/, "'[data-dismiss]'"),
  },
  {
    id: 'opener-gone-first-in-block',
    what: '不見了的開啟者不記排在它前面的是誰,改給還在的那一塊裡第一個(自己做的清單刪掉中間一列,焦點跳回第一列)',
    file: 'lib/overlay-focus-return.ts',
    // F-return-loop 連帶(BL-1368):Alert 原來位置的下一站同樣由這裡找
    expectRed: ['F-alert-return', 'F-opener-gone', 'F-return-loop', 'F-more-gone', 'F-opener-gone-closing'],
    apply: (src) => replaceOnce(src, /const after = opener\.isConnected \? opener : prev\?\.isConnected \? prev : null/, 'const after = opener.isConnected ? opener : null as Element | null; void prev'),
  },
  {
    id: 'opener-gone-lands-in-previous',
    what: '從排在前面那一個的裡面開始找,不是從它後面(刪掉中間一列,焦點落在前一列)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, / && !after\?\.contains\(el\)\n/, '\n'),
  },
  {
    id: 'opener-gone-unknown-place-skips-block',
    what: '認不出原來的位置時整塊跳過去,不給那一塊裡第一站',
    file: 'lib/overlay-focus-return.ts',
    // N-esc-tab-modal 連帶(BL-1450):「程式打開,開著時觸發鈕停用」那一格,同樣由這裡往下找
    expectRed: ['F-opener-gone', 'F-opener-gone-closing', 'N-esc-tab-modal'],
    apply: (src) => replaceOnce(src, / && !after\?\.contains\(el\)\n/, ' && !(after ?? home).contains(el)\n'),
  },
  {
    id: 'opener-gone-layer-unchecked',
    what: '一站都沒有時不看外層對話框自己接不接得住就給它:jsdom 量不到大小,對話框裡再開一個、關掉後焦點不回原本那一顆(弄壞產品的單元測試)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /\?\? \(canTakeFocus\(layer\) \? layer : null\)/, '?? layer'),
  },
  {
    id: 'opener-gone-trigger-left-to-radix',
    what: 'DialogTrigger / 選單觸發鈕停用了仍交給 Radix 還(它對停用的按鈕聚焦 = 沒反應、焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /if \(!noTrigger && target === opener && !pointerInside/, 'if (!noTrigger && !pointerInside'),
  },
  {
    id: 'popover-opener-aria-controls-only',
    what: '開啟者住在 Popover 型選單裡時只認觸發鈕的 aria-controls、不用這一層打開時的紀錄(2026-12-22 前的寫法)',
    file: 'lib/overlay-focus-return.ts',
    // 開對話框的不連帶:landingNear 往回問時看得到同一份紀錄(BL-1052)。右側面板給了退路(主內容區),輪不到 landingNear,只靠這一行
    // 紅的是沒有觸發鈕的那一格;有觸發鈕的 BL-1450 起從觸發鈕也找得回來(pointAtContent,F-own-id-linked 守)
    expectRed: ['F-aside-return'],
    apply: (src) => replaceOnce(src, /const trigger = triggerOfLayer\(content\)/, 'const trigger = triggerByLabel(content) ?? radixTriggerOf(content) ? triggerOfLayer(content) : triggerAtOpen.get(content)'),
  },
  {
    id: 'overlay-opener-unrecorded',
    what: '浮層打開時不記「打開它的是哪一顆」(從那一層裡同一下關掉它、打開下一個的,往回問的路都斷)',
    file: 'lib/overlay-focus-return.ts',
    // 用到這份紀錄的都紅:同一下關掉自己、打開下一個的(選單、對話框、右側面板);從對話框裡移除清單的一項,要靠它認出「這個對話框是從哪一列開的」;
    // 批次動作列、Alert 裡開的確認框同理。
    // F-scroll-away:開著 Popover 把那一列捲走,表格要認出它是從哪一列開的才留得住那一列(BL-1234)。紅的是沒有觸發鈕的那一格;
    // 有觸發鈕的 BL-1450 起從觸發鈕也認得出來(pointAtContent,F-own-id-linked 守)
    // F-self-focus-return(BL-1367):彈出面板裡的按鈕打開對話框、面板跟著關,要從這份紀錄找回打開面板的那一顆
    // 自己關掉時還焦點也讀開啟者那一份,突變替它另外留一份:只斷「別人往回問」。
    // 打開時記在兩處:開啟者(layerOpeners)與觸發鈕(triggerAtOpen)。BL-1368 起往回找時兩處都認,只拿掉一處 F-menu-select 不會紅 → 兩處一起拿掉
    // F-menu-closes-side、F-remove-same-dialog 連帶:只靠觸發鈕那一處找回來的(單獨拿掉那一處的是 stranded-trigger-by-label-only)
    // F-tab-removed 連帶:右鍵選單包在分頁外面,刪掉時跟分頁同一刻拆掉;產品沒叫公開做法的那一格,分頁只能從這份紀錄認出焦點原本在自己開的選單裡
    // F-remove-direct 連帶:不知道它是從哪一列開出來的,記下焦點停在哪也接不到那一列
    // N-esc-tab-modal 連帶(BL-1450):「程式打開」那幾格,收起那一刻只剩打開時記下的觸發鈕認得出來
    expectRed: ['F-self-focus-return', 'F-menu-closes-side', 'F-remove-same-dialog', 'F-menu-select', 'F-menu-select-still', 'F-aside-return', 'F-opener-gone', 'F-remove-confirm', 'F-remove-table-dialog', 'F-remove-tree-dialog', 'F-move-tree-dialog', 'F-bulk-return', 'F-bulk-remove', 'F-alert-return', 'F-scroll-away', 'F-tab-removed', 'F-remove-direct', 'N-esc-tab-modal'],
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, /layerOpeners\.set\(content, chain\)/, 'Object.assign(content, { chain })'), /recordedOpener\(content\), canTakeFocus/, 'openerNow((content as unknown as { chain?: OpenerChain } | null)?.chain), canTakeFocus'), /\n {4}if \(trigger\) triggerAtOpen\.set\(node, trigger\)\n/, '\n'),
  },
  {
    id: 'opener-lost-with-layer',
    what: '開啟者比對話框早一步拿掉時不往回找(沒有收起動畫的選單、Alert 的動作、按了自己就不畫的按鈕:焦點已在 body,記不到開啟者)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-menu-select-still', 'F-opener-gone', 'F-alert-return', 'F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /opener \?\? \(canTakeFocus\(radixTriggerOf\(content\)\) \? null : openerJustRemoved\(\)\)/, 'opener'),
  },
  {
    id: 'opener-guess-over-trigger',
    what: '有觸發鈕也猜最近按的那一顆(BL-1450 修前:上一頁按過的連結早就不在了,程式打開的對話框關掉後焦點跑到頁面第一顆)',
    file: 'lib/overlay-focus-return.ts',
    // N-esc-tab-modal 連帶:「程式打開」那幾格,收起時改還給猜的那一顆,接著按 Tab 就不是從觸發鈕往下
    expectRed: ['F-opener-gone', 'N-esc-tab-modal'],
    apply: (src) => replaceOnce(src, /canTakeFocus\(radixTriggerOf\(content\)\) \? null : openerJustRemoved\(\)/, 'openerJustRemoved()'),
  },
  {
    id: 'command-enter-ignores-panel-buttons',
    what: 'Command 不代按列以外的按鈕(2026-12-22 前的寫法:Enter 被 cmdk 拿去選反白的那一列)',
    file: 'components/Command/command-row-keys.ts',
    expectRed: ['E-menu-footer-enter'],
    apply: (src) => replaceOnce(src, /(if \(event\.key === 'Enter'\) \{)\s*event\.preventDefault\(\)\s*target\.click\(\)/, '$1'),
  },
  {
    id: 'command-arrows-stay-on-button',
    what: '焦點在底部按鈕按 ↓,反白走了、焦點留在按鈕上 —— 接著按 Enter 又按一次「全選」,勾好的全部不見',
    file: 'components/Command/command-row-keys.ts',
    expectRed: ['E-menu-footer-arrow'],
    apply: (src) => replaceOnce(src, /home\.focus\(\) \/\/ ↑ ↓ Home End[^\n]*/, 'void 0'),
  },
  {
    id: 'fileviewer-private-opener',
    what: 'FileViewer 自己記開啟者(captureFocusOrigin)、不經 useTriggerlessFocusReturn —— 2026-09-30 → 2026-10-20 的寫法(獨立驗證 OV-01)',
    file: 'components/FileViewer/file-viewer.tsx',
    // F-remove-direct 連帶:檢視器自己記開啟者,從畫面拿掉時接不到那一列
    expectRed: ['F-menu-fileviewer', 'F-remove-direct'],
    apply: (src) => replaceOnce(
      replaceOnce(src, /import \{ leaveBeforeRemoval, useExitStartFocusReturn, useTriggerlessFocusReturn \} from "@\/design-system\/lib\/overlay-focus-return"/,
        'import { captureFocusOrigin, leaveBeforeRemoval, returnFocusToOpener, useExitStartFocusReturn } from "@/design-system/lib/overlay-focus-return"'),
      /const focusReturn = useTriggerlessFocusReturn\(!persistentElements\)/,
      'const privateOpenerRef = React.useRef<HTMLElement | null>(null)\n  const focusReturn = { recordOnFocusEntry: (consumer: any) => consumer, onOpenAutoFocus: () => { privateOpenerRef.current = captureFocusOrigin() }, onCloseAutoFocus: (event: Event) => { const opener = privateOpenerRef.current; privateOpenerRef.current = null; returnFocusToOpener(event, opener, { noTrigger: true, modal: !persistentElements }) } }'),
  },
  {
    id: 'link-late-overwrites-typing',
    what: 'LinkInput 打字中產品換了網址,直接換掉(修前)',
    file: 'components/LinkInput/use-link-draft-sync.ts',
    expectRed: ['E-link-late'],
    apply: (src) => replaceOnce(src, /if \(changed && focused && !localError\) \{/, 'if (false) {'),
  },
  {
    id: 'link-late-undone-sends-old',
    what: 'LinkInput 改了又改回來,離開時把舊的網址送出去、蓋掉新的',
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['E-link-late'],
    apply: (src) => replaceOnce(src, /const unchanged = \(.*/, 'const unchanged = false'),
  },
  {
    id: 'inline-edit-late-undone-sends-old',
    what: 'InlineEdit 改了又改回來,離開時把進編輯時的舊值送出去、蓋掉新的',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['E-inline-edit-late'],
    apply: (src) => replaceOnce(src, /isDraftChanged\(draftRef\.current, baseRef\.current, value\)/, 'draftRef.current !== value'),
  },
  {
    id: 'inline-edit-late-overwrites-new',
    what: 'InlineEdit 編輯中別人改了值、使用者還沒改,框裡停在進編輯時的舊值(修前)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['E-inline-edit-late'],
    apply: (src) => replaceOnce(src, /if \(!editing \|\| draftRef\.current !== baseRef\.current\) return\n/, 'return\n'),
  },
  {
    id: 'inline-edit-late-drops-typing',
    what: 'InlineEdit 編輯中別人改了值,正在打的字被換掉',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['E-inline-edit-late'],
    apply: (src) => replaceOnce(src, /if \(!editing \|\| draftRef\.current !== baseRef\.current\) return\n/, 'if (!editing) return\n'),
  },
  {
    id: 'cell-late-sends-unchanged',
    what: 'DataTable 打字的格沒改就離開也送出進編輯時的值(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-late'],
    apply: (src) => replaceOnce(src, /isDraftChanged\(draft, base, shown\) \?/, 'true ?'),
  },
  {
    id: 'cell-late-overwrites-new',
    what: 'DataTable 編輯中別人改了值、使用者還沒改,框裡停在進編輯時的舊值',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-late'],
    apply: (src) => replaceOnce(src, /if \(base !== shown && draft === base\) setState/, 'if (false) setState'),
  },
  {
    id: 'cell-late-drops-typing',
    what: 'DataTable 編輯中別人改了值,正在打的字被換掉',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-late'],
    apply: (src) => replaceOnce(src, /if \(base !== shown && draft === base\) setState/, 'if (base !== shown) setState'),
  },
  {
    id: 'cell-time-closes-on-first-pick',
    what: 'DataTable 時間格選了一欄就結束編輯(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-time'],
    apply: (src) => replaceOnce(src, /(secondStep=\{meta\?\.secondStep\}\n(?:[^\n]*\n){0,6}?\s*onChange=\{\(v\) => )onCommitLive\?\.\(v\)/, '$1onCancel?.() ?? onCommitLive?.(v)'),
  },
  {
    id: 'cell-time-editor-ignores-format',
    what: 'DataTable 時間格點進編輯不照欄位的時制(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /(24 小時制\n\s*)formatOptions=\{meta\?\.formatOptions\}/, '$1'),
  },
  {
    id: 'cell-date-view-hides-time',
    what: 'DataTable 含時間的日期格檢視時看不到時間(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /(size=\{size\}\n\s*\{\.\.\.format\})/, '$1 showTime={false}'),
  },
  {
    id: 'cell-date-only-writes-midnight',
    what: 'DataTable 含時間的欄寫了時分,值只有日期卻寫成 00:00',
    file: 'components/DataTable/lib/date-format.ts',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /if \(isDateOnly\(value\)\)/, 'if (false)'),
  },
  {
    id: 'filter-date-ignores-format',
    what: 'DataTable 篩選面板的日期不照欄位的寫法與語言(修前)',
    file: 'components/DataTable/data-table-filter-panel.tsx',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /dateFilterFormat\(meta, value\)/, '{ showTime: meta?.includeTime === true }'),
  },
  {
    id: 'filter-date-writes-midnight',
    what: 'DataTable 只比日期的欄,篩選值跟著寫出 00:00',
    file: 'components/DataTable/lib/date-format.ts',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /format\.showTime \|\| !format\.formatOptions/, 'true'),
  },
  {
    id: 'cell-time-view-hides-seconds',
    what: 'DataTable 含秒的時間格檢視時看不到秒(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /(size=\{size\}\n\s*)showSeconds=\{meta\?\.showSeconds === true\}/, '$1'),
  },
  {
    id: 'cell-date-clock-only-drops-date',
    what: 'DataTable 含時間的日期欄只寫時分,格子只剩時間、沒有日期(修前)',
    file: 'components/DataTable/lib/date-format.ts',
    expectRed: ['E-table-cell-format'],
    apply: (src) => replaceOnce(src, /withDate\(formatOptions, value\)/, 'formatOptions'),
  },
  {
    id: 'cell-f2-number-stays',
    what: 'DataTable 數字格編輯中按 F2 沒反應(修前)',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-table-cell-f2'],
    apply: (src) => replaceOnce(src, /(onBlur=\{settle\}\n[^\n]*\n\s*\{\.\.\.editSettleKeyProps\(\{ onCommit: settle, onCancel: cancel), commitOnF2: true/, '$1'),
  },
  {
    id: 'cell-f2-overlay-stays',
    what: 'DataTable 選項、人員、日期、時間格編輯中按 F2 沒反應(修前)',
    file: 'components/DataTable/data-table.tsx',
    // E-table-cell-time 連帶:那一列也驗「F2 結束時間格的編輯」
    expectRed: ['E-table-cell-f2', 'E-table-cell-time'],
    apply: (src) => replaceOnce(src, /: isEditingThisCell \? \(e\) => leaveOverlayEditorOnF2\([^\n]*\) : undefined\}/, ': undefined}'),
  },
  {
    id: 'select-tab-restores-old',
    what: '單選清單開著時別人換了值,沒動反白就按 Tab 也把舊的選回去(修前)',
    file: 'components/SelectMenu/select-menu-keyboard.ts',
    expectRed: ['E-table-cell-late'],
    apply: (src) => replaceOnce(src, / && !selectedAtOpenRef\.current\(value\)/, ''),
  },
  {
    id: 'fileviewer-description-no-escape-layer',
    what: 'FileViewer 的說明改過、還沒存時不宣告 Esc 層(2026-12-24 前的形狀:第一下 Esc 就關掉整個檢視器)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-description'],
    apply: (src) => replaceOnce(src, /\n\s+\{\.\.\.escapeLayerProps\(dirty\)\}\n/, '\n'),
  },
  {
    id: 'fileviewer-description-no-restore',
    what: 'FileViewer 的說明宣告了 Esc 層、卻不還原(每一下都被它接走,檢視器關不掉)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-description'],
    apply: (src) => replaceOnce(src, /\n    setDraft\(saved\)\n/, '\n'),
  },
  {
    id: 'fileviewer-description-late-overwrites',
    what: 'FileViewer 的說明正在改時,晚到的值直接蓋掉(修前)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-description-late'],
    apply: (src) => replaceOnce(src, /const typing = !readOnly && id === file\.id && .*\n/, 'const typing = false\n'),
  },
  {
    id: 'fileviewer-description-late-dropped',
    what: 'FileViewer 的說明改了又改回來,離開時把舊的那一份送出去、蓋掉新的',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-description-late'],
    apply: (src) => replaceOnce(src, /if \(held && draft === base\) \{.*\}\n\s+else if/, 'if'),
  },
  {
    id: 'fileviewer-zoom-no-escape-layer',
    what: 'FileViewer 的縮放比例打了、還沒按 Enter 時不宣告 Esc 層(2026-12-24 前的形狀:第一下 Esc 就關掉整個檢視器)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-zoom'],
    apply: (src) => replaceOnce(src, /\n\s+\{\.\.\.escapeLayerProps\(typing\)\}\n/, '\n'),
  },
  {
    id: 'fileviewer-zoom-no-restore',
    what: 'FileViewer 的縮放比例宣告了 Esc 層、卻不還原(每一下都被它接走,檢視器關不掉)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['E-viewer-zoom'],
    apply: (src) => replaceOnce(src, /isEscapeForControl\(e\)\) setDraft\(shown\)\n/, 'isEscapeForControl(e)) return\n'),
  },
  {
    id: 'fileupload-no-removed-basis',
    what: 'FileUpload 不以被點的 × 為基準(焦點在列上時退回上傳鈕)',
    file: 'components/FileUpload/file-upload.tsx',
    expectRed: ['F-remove'],
    apply: (src) => replaceOnce(src, /focusAfterCollectionRemoval\(list, \{ removed: current, fallback: owner \}\)/, 'focusAfterCollectionRemoval(list, { fallback: owner })'),
  },
  // ── 不是按 ×、從外面被拿掉的標籤 / 人員 / 附件 ──
  {
    id: 'remove-outside-dropped',
    what: '× 從外面被拿掉時不接力(修前:焦點掉到頁面)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-remove-outside'],
    apply: (src) => replaceOnce(src, /const to = landing\?\.\(\)/, 'const to = null as HTMLElement | null'),
  },
  {
    id: 'remove-outside-card',
    what: '「+N」卡裡的 × 不算這一列的',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-remove-outside'],
    apply: (src) => replaceOnce(src, / \|\| document\.getElementById\(this\.props\.card\)\?\.contains\(held\)/, ''),
  },
  {
    id: 'remove-outside-combobox',
    what: 'Combobox 的標籤列沒有接力(PeoplePicker 多選同一列)',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['F-remove-outside'],
    apply: (src) => replaceOnce(src, /<RemoveButtonRelay [^\n]*\/>/, ''),
  },
  {
    id: 'remove-outside-attachments',
    what: 'AgentPanel 輸入盒的附件列沒有接力',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-remove-outside'],
    apply: (src) => replaceOnce(src, /<RemoveButtonRelay [^\n]*\/>/, ''),
  },
  {
    id: 'fold-accordion-dropped',
    what: '手風琴收起時不接(修前:焦點掉到 body)',
    file: 'components/Accordion/accordion.tsx',
    expectRed: ['F-fold-accordion'],
    apply: (src) => replaceOnce(src, /<FoldedBody (.*)<\/FoldedBody>/, '<div $1</div>'),
  },
  {
    id: 'fold-thinking-dropped',
    what: '思考塊回覆完自己收起時不接(修前:焦點掉到 body)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-fold-accordion'],
    apply: (src) => replaceOnce(src, /<FoldedBody ([\s\S]*?)<\/FoldedBody>/, '<div $1</div>'),
  },
  {
    id: 'fold-accordion-dialog',
    what: '手風琴收起時不替從裡面開的確認框留落點(確認框按「送出」同時收起,焦點到下一段的標題)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-fold-accordion'],
    apply: (src) => replaceOnce(src, /else replaceRemovedOpener\(\[element, \.\.\.layers\], /, 'else void ((..._: unknown[]) => {})([element, ...layers], '),
  },
  {
    id: 'fold-accordion-disabled-title',
    what: '手風琴的標題停用了也只認它(接不住,焦點掉到 body)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-fold-accordion'],
    apply: (src) => replaceOnce(src, /canTakeFocus\(trigger\) \? trigger : focusTargetOutside\(trigger\)/, 'trigger'),
  },
  // ── 鍵盤移除接力的公開做法(2026-11-29,keyboard-model-canonical.md「鍵盤移除接力」;下游工作區 H15 / H19)──
  {
    id: 'removal-late-not-relayed',
    what: '從選單移除、晚一點才拿掉的那一項不接(選單先關、焦點回到它,它離開畫面後焦點掉到 body)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-remove-late'],
    apply: (src) => replaceOnce(src, /\n {4}relayWhenRemoved\(item \?\? resting\.element, landing\)\n/, '\n'),
  },
  {
    id: 'removal-late-steals',
    what: '晚一點才拿掉的那一項離開畫面時,不管使用者是不是已經走開都接(點了空白之後焦點又被搬回清單)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-remove-late'],
    apply: (src) => replaceOnce(src, /const to = held && landing\(\)/, 'const to = landing()'),
  },
  {
    id: 'removal-late-keeps-failed',
    what: '刪除失敗之後再刪同一項,前一次的還在等(先跑,落點照當時的清單算 → 跳過後來加進來的那一項)',
    file: 'lib/collection-removal-focus.ts',
    expectRed: ['F-remove-late'],
    apply: (src) => replaceOnce(src, /\n  waiting\.get\(item\)\?\.disconnect\(\)\n/, '\n'),
  },
  {
    id: 'removal-prev-before-next',
    what: '移除接力先找上一項、才找下一項(順序反了)',
    file: 'lib/collection-removal-focus.ts',
    // 順序判斷只有一支(removalRelayTarget):浮層關閉的延後接力與 DataTable 內建同一個根因連帶紅(2026-11-29 --only 實跑)
    // F-tab-removed 連帶:分頁刪掉後接哪一顆也問這一支,中間那顆被刪會接到上一顆
    // F-remove-direct 連帶:同一支算落點,移除中間那一列接到上一列
    expectRed: ['F-remove-list-mid', 'F-remove-menu', 'F-remove-late', 'F-remove-table-next', 'F-remove-table-dialog', 'F-remove-tree-dialog', 'F-bulk-remove', 'F-remove-same-dialog', 'F-inner-still-open', 'F-tab-removed', 'F-remove-direct', 'F-remove-outside'],
    apply: (src) => replaceOnce(src, /const target = next \?\? prev \?\? fallback/, 'const target = prev ?? next ?? fallback'),
  },
  {
    id: 'removal-counts-hidden',
    what: '移除接力的落點不看 visibility(2026-11-29 前只看有沒有盒子:量寬用的隱形一份也算落點)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-list-last'],
    apply: (src) => replaceOnce(src, /el\.getClientRects\(\)\.length > 0 && getComputedStyle\(el\)\.visibility === 'visible' && /, 'el.getClientRects().length > 0 && '),
  },
  {
    id: 'removal-moves-regardless',
    what: '移除接力不看焦點在哪一律搬(2026-10-01 前 FileUpload 那一份的寫法)',
    file: 'lib/collection-removal-focus.ts',
    // F-tab-removed 不連帶:從分頁列外面的「✕」「⋯」刪沒選中的,多搬的那一下落在同一顆隔壁,而接力交出去的焦點不算選它(isHandedOver)→ 看不出差別
    expectRed: ['F-remove-list-outside'],
    apply: (src) => replaceOnce(src, /\n {2}if \(!container\.contains\(active\) && !onRemoved\) return false\n/, '\n'),
  },
  {
    id: 'removal-no-fallback',
    what: '移除接力在下一項、上一項都沒有時不交給退路 fallback / 容器(清單清空後焦點掉到 body;2026-11-29 前參數叫 owner)',
    file: 'lib/collection-removal-focus.ts',
    // Combobox「+N」浮出清單裡的 × 不在欄位的接力序上,一律交給退路(觸發區)—— 同一個根因連帶紅 B-overflow(焦點掉到 body,之後離開欄位 onBlur 不跑)
    // DataTable 內建清空落在表格本身也走這一支 → F-remove-table-empty 連帶紅;確認框清空那一下由「落點被重掛」的補救(rescue)接住,不連帶(2026-11-29 --only 實跑)
    // F-remove-direct 連帶:清空那一步沒有落點,停在表格裡看不見的捲動停點
    expectRed: ['B-overflow', 'F-remove-list-empty', 'F-remove-table-empty', 'F-remove-table-empty-menu', 'F-bulk-remove', 'F-remove-direct', 'F-remove-outside'],
    apply: (src) => replaceOnce(src, /const target = next \?\? prev \?\? fallback/, 'const target = next ?? prev'),
  },
  // ── 觸發鈕被捲走(2026-12-26,BL-1234)──
  {
    id: 'anchor-gone-drops-focus',
    what: '錨點看不到時一律用 visibility:hidden 藏浮層(焦點在裡面也是):瀏覽器把焦點丟到 body',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /node\.toggleAttribute\(HIDDEN, hidden\)\n/, 'node.toggleAttribute(HIDDEN, hidden); node.style.visibility = hidden ? "hidden" : ""\n'),
  },
  {
    id: 'virtual-row-with-focus-unmounted',
    what: '虛擬捲動把握著焦點、或開著選單的那一列也拆掉',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /heldId == null \? -1 : rows\.findIndex\(\(r\) => r\.id === heldId\)/, '-1'),
  },
  {
    id: 'unseen-menu-runs-enter',
    what: '選單看不到時按 Enter 照樣執行反白的那一項',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /node\.addEventListener\("keydown", onKeyDown, true\)/, ''),
  },
  {
    id: 'unseen-card-runs-enter',
    what: '名片看不到時按 Enter 照樣執行裡面那顆按鈕(滑鼠點過它、焦點在裡面)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /collisionPadding, followAnchorSize, guardUnseenKeys\)/, 'collisionPadding, followAnchorSize)'),
  },
  {
    id: 'kept-row-by-object',
    what: '留著的那一列用列物件找,不用列 id:捲走後資料重抓就找不到、焦點掉到 body',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /rows\.findIndex\(\(r\) => r\.id === heldId\)/, 'rows.indexOf(rowsRef.current[Number(held?.dataset.rowIndex)])'),
  },
  {
    id: 'row-order-swapped-while-drawing',
    what: '表格「列的順序」在重畫當下就換成新的:那一遍被丟掉、重來時拿新的順序去認畫面上舊的列號,握著焦點的那一列被拆掉,焦點掉到 body',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(replaceOnce(src, / {4}rowsRef\.current = rows\n/, ''), /const missedHoverRef = React\.useRef\(false\)\n/, '$&  rowsRef.current = rows\n'),
  },
  {
    id: 'unseen-row-removed-scrolls-table',
    what: '捲走的那一列被別人刪掉時,接焦點照樣把畫面捲過去',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /(\n {4}relayRemovedFocus\(resting, root, landing), \{ preventScroll \}\)/, '$1)'),
  },
  {
    id: 'removed-above-shifts-view',
    what: '捲走的那一列被別人刪掉、或前面插一列時,捲動位置照舊不補:正在看的列整批移一列(BL-1450 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-scroll-away'],
    apply: (src) => replaceOnce(src, /anchorTo: keepPlace \? 'end' : 'start'/, "anchorTo: 'start'"),
  },
  // ── 從浮層裡移除、DataTable 內建接力(2026-11-29,BL-064 / BL-062)──
  {
    id: 'removal-ignores-layer',
    what: '公開做法不認浮層裡的焦點(焦點在 ⋯ 選單 / 確認框裡 → 當成焦點不在清單裡、不動;2026-11-29 前的寫法)',
    file: 'lib/collection-removal-focus.ts',
    // F-remove-table-own 的第二步、「混合內容」範例的取消收藏也是從 ⋯ 選單裡呼叫公開做法,給的退路沒被登記 → 連帶紅。
    // F-remove-ring-* 不連帶(BL-1083):觸發鈕跟著列不見時,⋯ 選單關閉那一步自己會找「原來位置的下一站」,焦點不掉、框也照輸入方式;落在哪一顆由 F-remove-menu 判,照樣紅
    // F-bulk-remove 不連帶(BL-1049):產品自組清單從批次動作列移除時,沒登記接力也會找「原來位置的下一站」,在那幾種情形剛好是同一顆
    expectRed: ['F-remove-menu', 'F-remove-confirm', 'F-remove-late', 'F-remove-table-own', 'F-unfavorite-focus'],
    apply: (src) => replaceOnce(src, /const viaLayer = !!resting && resting\.layers\.length > 0 && /, 'const viaLayer = false && '),
  },
  {
    id: 'menu-close-no-relay',
    what: 'DropdownMenu 關閉時不問移除接力(觸發鈕跟著列移除了,照 Radix 還給它 → body)',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    // F-remove-table-own 的第二步、「混合內容」範例的取消收藏、F-remove-ring-* 也從 ⋯ 選單移除,落點就是在選單關閉這一步交焦點 → 連帶紅
    // F-tab-removed 連帶:從分頁尾的「⋯」選單刪的兩格同一步
    expectRed: ['F-remove-menu', 'F-remove-table-own', 'F-unfavorite-focus', 'F-remove-ring-mouse', 'F-remove-ring-key', 'F-opener-gone', 'F-tab-removed', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /returnFocusToOpener\(event, trigger, \{ noTrigger: [^}]+\}\)/, 'if (trigger?.isConnected) returnFocusToOpener(event, trigger)'),
  },
  {
    id: 'dialog-return-no-relay',
    what: '對話框還焦點時開啟者已不在、不問移除接力(確認框關閉後焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    // 只弄壞選單以外的那一半(BL-1083):⋯ 選單關閉現在也走這一句,整句拿掉會連選單移除的列一起紅;選單那一半由 menu-close-no-relay 守
    // F-bulk-return、F-bulk-remove 不連帶(BL-1049):landingNear 往回問「進批次動作列之前是哪一顆」時,自己會問清單登記的接力
    // F-table-pager-gone 連帶(BL-1358):「N 筆/頁」清單開著時分頁列整條收掉,清單關閉那一步同樣靠這裡問到表格
    // F-remove-direct 連帶:清空那一步沒去問登記的落點,停在表格裡看不見的捲動停點
    expectRed: ['F-remove-confirm', 'F-remove-table-dialog', 'F-remove-tree-dialog', 'F-move-tree-dialog', 'F-alert-return', 'F-remove-same-dialog', 'F-table-pager-gone', 'F-remove-direct'],
    apply: (src) => replaceOnce(src, /\n {4}\?\? \(opener \? connected\(takeRemovedOpenerReplacement\(opener, surface\)\) : null\)\n/,
      "\n    ?? (opener && surface?.getAttribute('role') === 'menu' ? connected(takeRemovedOpenerReplacement(opener, surface)) : null)\n"),
  },
  {
    id: 'table-row-detach-no-relay',
    what: 'DataTable 列卸載時不接力(2026-11-29 前:產品不在 onClick 呼叫公開做法,焦點就掉到 body)',
    file: 'components/DataTable/data-table.tsx',
    // F-scroll-away:捲走後那一列被別人刪掉,接到別列靠的就是這一步(BL-1234)。
    // F-remove-ring-* 不連帶(BL-1083):從 ⋯ 選單移除時,選單關閉那一步自己會找「原來位置的下一站」,焦點不掉、框也照輸入方式
    // F-remove-direct 連帶:表格的列沒有接力,落到下一列的「編輯」
    expectRed: ['F-remove-table-next', 'F-remove-table-prev', 'F-remove-table-empty', 'F-remove-table-empty-menu', 'F-remove-table-dialog', 'F-alert-return', 'F-bulk-remove', 'F-scroll-away', 'F-remove-same-dialog', 'F-table-fold', 'F-table-page-back', 'F-remove-direct'],
    apply: (src) => replaceOnce(src, /\n {14}relayFocusFromDetachingRow\(gone, [^\n]*\n/, '\n'),
  },
  {
    id: 'table-pager-gone-no-relay',
    what: 'DataTable 分頁列收掉時不接力(修前:焦點掉到 body;BL-1358)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-table-pager-gone', 'F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /\n {4}if \(!bar && barRef\.current\) relayFocusFromDetachingBar\([^\n]*\n/, '\n'),
  },
  {
    id: 'table-pager-gone-steals',
    what: 'DataTable 分頁列收掉時不看焦點在哪,一律搬到表格(BL-1358)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-pager-gone', 'F-remove-same-dialog'],
    apply: (src) => replaceOnce(replaceOnce(src, /const resting = restingFocusOf\(doc\.activeElement, bar\)/, 'const resting = (restingFocusOf(doc.activeElement, bar) ?? { element: bar, layers: [] })'), /if \(root && !bar\.isConnected\) relayRemovedFocus\([^\n]*/, 'const to = root && landing(); if (to) handFocusTo(to)'),
  },
  {
    id: 'table-pager-gone-list-unregistered',
    what: 'DataTable 分頁列收掉時「N 筆/頁」清單開著,沒有替它登記落點:清單收完又把焦點從表格本身搬走(BL-1358)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-pager-gone'],
    apply: (src) => replaceOnce(src, /(\n {2}if \(resting\.layers\.length > 0\)) replaceRemovedOpener\(\[resting\.element, [^\n]*(\n {2}else noteDetachingFocus)/, '$1 void handOver$2'),
  },
  {
    id: 'removed-same-update-unregistered',
    what: '焦點已經被同一刻打開的對話框拿走時,不替拿掉的那一項留落點(BL-1368 修前)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /\n\s*if \(!held\.layers\.some\([^\n]*/, ''),
  },
  {
    id: 'detaching-item-not-opener',
    what: '由程式同一刻打開的對話框,不認剛拿掉的那一項是開啟者(BL-1368)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /detachingFocus\?\.isConnected === false \? detachingFocus : /, ''),
  },
  {
    id: 'removed-menu-trigger-unknown',
    what: '從 ⋯ 選單拿掉那一列、同一刻又打開對話框:觸發鈕已經拿掉,往回找時認不出來(BL-1368)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /const trigger = triggerOfLayer\(content\)/, 'const trigger = triggerByLabel(content) ?? radixTriggerOf(content) ?? recordedOpener(content) ? triggerOfLayer(content) : undefined'),
  },
  {
    id: 'replacement-used-once',
    what: '登記的落點問過一次就刪:選單關閉時先問走了,接著對話框關閉就沒有落點(BL-1368 修前)',
    file: 'lib/overlay-focus-return.ts',
    // 其餘四列連帶(BL-1474):往回找「關完焦點會在哪一顆」時也先問一次登記的落點,之後關閉那一步再問就沒有了
    expectRed: ['F-remove-same-dialog', 'F-alert-return', 'F-bulk-remove', 'F-remove-table-dialog', 'F-table-pager-gone'],
    apply: (src) => replaceOnce(src, /\n {4}const target = entry\.resolve\(\)\n/, '\n    for (const k of entry.keys) removedOpenerReplacements.delete(k)\n    const target = entry.resolve()\n'),
  },
  {
    id: 'inert-opener-unseen',
    what: '看不出打開它的那一顆在停用的那一塊裡,照樣還給它(焦點掉到 body;BL-1404,0.1.0-beta.167 也是)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-inert-opener'],
    apply: (src) => replaceOnce(src, / && !el\.closest\('\[inert\]'\)/, ''),
  },
  {
    id: 'popover-trigger-unchecked',
    what: '浮出面板直接還給觸發鈕,不問它接不接得住(停用的觸發鈕、停用的那一塊:焦點掉到 body;BL-1404)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-inert-opener'],
    apply: (src) => replaceOnce(src, /if \(canTakeFocus\(trigger\) && /, 'if (trigger && '),
  },
  {
    id: 'covered-place-next-stop',
    what: '面板不認得「從主畫面一路找進來」:落在面板的第一個零件就當成有人接住(BL-1389 修前:停在 AI agent 面板的寬度把手)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-covered-landing'],
    apply: (src) => replaceOnce(src, /!\(strayed \|\| /, '!('),
  },
  {
    id: 'covered-own-layer-strays',
    what: '從面板自己打開的那一層收起、回到面板的第一顆,也當成走錯,搬去輸入盒(BL-1389)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-covered-landing'],
    apply: (src) => replaceOnce(src, /const strayed = openedFromPage && /, 'const strayed = '),
  },
  {
    id: 'covered-own-press-strays',
    what: '主畫面開的浮出面板還開著、使用者自己點面板的第一顆,也當成走錯,搬去輸入盒(BL-1389)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-covered-landing'],
    apply: (src) => replaceOnce(src, / && !getLastUserInput\(\)\.path\.some\(\(\{ el \}\) => el === now\)/, ''),
  },
  {
    id: 'covered-place-any-inert',
    what: '原來那一塊只要停用著就不找下一站,不管有沒有面板蓋著(產品自己把清單停用時刪掉一列,焦點掉到 body;BL-1389)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-covered-landing', 'F-inert-opener'],
    apply: (src) => replaceOnce(src, /home === doc\.documentElement\) return null/, "home === doc.documentElement || home.closest('[inert]')) return null"),
  },
  {
    id: 'shell-main-no-wait',
    what: '主內容還停用著就放棄,不等解除(產品晚一點才關掉 AI agent 面板,焦點掉到 body;BL-1390)',
    file: 'components/AppShell/app-shell.tsx',
    expectRed: ['F-shell-main-late'],
    apply: (src) => replaceOnce(src, /focusMainWaitRef\.current\.observe\(covered, [^\n]*/, ''),
  },
  {
    id: 'shell-main-steals-later',
    what: '等主內容解除的期間焦點已經被別的東西接走,照樣搬回主內容(BL-1390)',
    file: 'components/AppShell/app-shell.tsx',
    expectRed: ['F-shell-main-late'],
    apply: (src) => replaceOnce(src, /if \(active && active !== document\.body && active !== main && !stillThere\) return/, ''),
  },
  {
    id: 'shell-main-stale-wait',
    what: '產品攔下來沒關面板,之後版面變寬、主內容解除停用,照樣把焦點搬去主內容(在輸入盒打的字不見;BL-1390)',
    file: 'components/AppShell/app-shell.tsx',
    expectRed: ['F-shell-main-late'],
    apply: (src) => replaceOnce(src, /if \(resolveFocusAfterLayoutChange\(\{ focusedPanel: from, displayAfter: display \}\) === 'main'\) main\.focus/, 'main.focus'),
  },
  {
    id: 'shell-main-press-gives-up',
    what: '等主內容解除的期間使用者按過任何鍵或滑鼠就不搬(焦點沒有被接走,卻掉到 body;BL-1390)',
    file: 'components/AppShell/app-shell.tsx',
    expectRed: ['F-shell-main-late'],
    apply: (src) => replaceOnce(src, /( {4}const attempt = \(\) => \{\n)( {6}focusMainWaitRef\.current\?\.disconnect\(\)\n)/, "    let pressed = false\n    for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => { pressed = true }, { once: true })\n$1$2      if (pressed) return\n"),
  },
  {
    id: 'replacement-asks-itself',
    what: '問登記的落點時繞回同一筆也照問:兩塊互相記著對方、又一起不見 → 無限問下去(BL-1368 第一版)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-return-loop'],
    apply: (src) => replaceOnce(src, /if \(!entry \|\| entry\.asking\) continue/, 'if (!entry) continue'),
  },
  {
    id: 'table-fold-not-relayed',
    what: 'DataTable 只在資料不在了才接力:產品把上層收起,子列的焦點掉到 body(BL-1450 修前)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-fold', 'F-table-page-back'],
    apply: (src) => replaceOnce(src, /return folded \? [^\n]* : !record/, 'return !record'),
  },
  {
    id: 'table-fold-lands-inside',
    what: 'DataTable 好幾層一起收起時找最裡面那一層:它也不在畫面上了,焦點落在表格本身',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-fold'],
    apply: (src) => replaceOnce(src, /getParentRows\(\)\.find\(/, 'getParentRows().reverse().find('),
  },
  {
    id: 'table-fold-by-object',
    what: 'DataTable 找收起的那一列時比物件、不比 id:有排序或篩選時套件重建了那一列,找不到就落在表格本身',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-fold'],
    apply: (src) => replaceOnce(src, /rows\.findIndex\(\(r\) => r\.id === folded\.id\)/, 'rows.indexOf(folded)'),
  },
  {
    id: 'table-fold-other-page',
    what: 'DataTable 收起的那一列在別頁時當成沒收起,焦點掉到 body',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-fold'],
    apply: (src) => replaceOnce(src, /return folded \?/, 'return folded && table.getRowModel().rows.some((r) => r.id === folded.id) ?'),
  },
  {
    id: 'table-page-back-after-paint',
    what: 'DataTable 目前這一頁不在了,等畫完才退回最後一頁(BL-1450 修前):先畫一次空表,分頁列拆掉重掛',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-table-page-back'],
    apply: (src) => replaceOnce(replaceOnce(src, /if \(!Object\.is\(shownPage, currentPage\)\) setLastPage\(shownPage\)/, ''), /if \(currentPage < wantedPage\) setCurrentPage\(currentPage\)([^\n]*)\n  \}, \[currentPage, /, 'if (shownPage < wantedPage) setCurrentPage(shownPage)$1\n  }, [shownPage, '),
  },
  {
    id: 'table-page-nan-loops',
    what: 'DataTable 夾頁碼時用 !== 比:頁碼是 NaN(產品從網址讀不成數字)時永遠不相等,重畫到丟錯、整個畫面不見',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['F-table-page-back'],
    apply: (src) => replaceOnce(src, /!Object\.is\(shownPage, currentPage\)/, 'shownPage !== currentPage'),
  },
  {
    id: 'table-fold-no-chevron',
    what: 'DataTable 收起的那一列沒有同一個控件時不找它的展開鈕,焦點落在表格本身',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-table-fold'],
    apply: (src) => replaceOnce(src, /, \.\.\.folded\.map\(\(el\) => controlIn\(el, 'button\[aria-expanded\]', -1\)\)/, ''),
  },
  {
    id: 'table-relay-no-table-fallback',
    what: 'DataTable 內建接力在下一列、上一列都沒有時不落在表格本身(清空後焦點掉到 body)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    // F-remove-direct 連帶:清空那一步同一個原因
    expectRed: ['F-remove-table-empty', 'F-remove-table-empty-menu', 'F-bulk-remove', 'F-remove-direct'],
    apply: (src) => replaceOnce(src, /(const target = \(\) => removalRelayTarget\(rows\.map\(.*\), index, )root\)/, '$1null)'),
  },
  {
    id: 'table-relay-forgets-table',
    what: '從 ⋯ 選單移除最後剩下的那一列:焦點已經接到表格本身,選單關閉來問時卻回答「被接走了」→ 改找後面的下一站,落在表格裡看不見的捲動停點、或換頁後別筆的勾選框',
    file: 'components/DataTable/data-table-removal-focus.ts',
    // F-remove-direct 連帶:清空那一步同一個原因
    expectRed: ['F-remove-table-empty-menu', 'F-remove-direct'],
    apply: (src) => replaceOnce(src, /return now === root \|\| isFocusLost\(now, root\) \|\| resting/, 'return isFocusLost(now, root) || resting'),
  },
  {
    id: 'table-relay-registers-late',
    what: 'DataTable 內建接力等到 microtask 才登記落點(2026-12-24 前:浮層收起那一刻問不到落點,焦點先掉到 body)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    // F-alert-return 連帶(BL-1052):從 Alert 移除最後一列時,Alert 先問不到表格的落點,就去找「移除」鈕原來位置的下一站 = 表格後面那一顆
    // F-bulk-remove 連帶:同一個原因,從「⋯」移除最後一列時跑到後面那一張沒選的表格
    expectRed: ['F-remove-table-dialog', 'F-alert-return', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /replaceRemovedOpener\(\[anchor, \.\.\.resting\.layers\], handOver, 'builtin'\)/, "queueMicrotask(() => replaceRemovedOpener([anchor, ...resting.layers], handOver, 'builtin'))"),
  },
  {
    id: 'table-relay-steals',
    what: '浮層關閉時改還給登記的落點,不看焦點是不是已被別處接走(產品把焦點放到「復原」,選單一收又被搶回表格)',
    // 擋的地方在這裡(BL-1083):⋯ 選單關閉也走 returnFocusToOpener。只弄壞 DataTable 登記的那一句不會紅,這裡還會再擋一次。
    // F-alert-return 連帶:確認框關閉那一步來問之前,Alert 拿掉時焦點已經放好了 → 再搬一次就跑掉。
    // F-bulk-remove 不連帶(BL-1368):列拿掉時焦點已經放好的,照樣替那一列留落點 → 選單關閉再問一次,問到的就是同一顆,搬了等於沒搬。
    // 量過:這個弄壞再加上「不替那一列留落點」(relayRemovedFocus 的 replaceRemovedOpener),它就又紅。「搶走」由這裡兩列守。
    file: 'lib/overlay-focus-return.ts',
    // F-remove-direct 連帶:焦點已經接到下一列了又被當成掉了,再搬一次
    // F-own-id-focus 連帶(BL-1450):收合列變寬、「更多」不見時選單自己收,焦點已經放在放回來的第一顆上,再還一次就被搬走
    expectRed: ['F-remove-table-dialog-undo', 'F-alert-return', 'F-remove-table-empty-menu', 'F-remove-direct', 'F-own-id-focus'],
    apply: (src) => replaceOnce(src, /const lost = isFocusLost\(active, target\)\n/, 'const lost = isFocusLost(active, target) || (!!opener && target !== opener)\n'),
  },
  {
    id: 'direct-unmount-unnoted',
    what: '浮層沒走關閉、整份直接拿掉時不記焦點停在哪(2026-12-28 前:排在它後面拆的那一列看到焦點在 body,認不出是從自己這一列開出來的)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-direct'],
    apply: (src) => replaceOnce(src, /if \(!node\) return document\.activeElement[^\n]*/, 'if (!node) return'),
  },
  ...[['dialog', 'components/Dialog/dialog.tsx'], ['sheet', 'components/Sheet/sheet.tsx'], ['viewer', 'components/FileViewer/file-viewer.tsx']].map(([id, file]) => ({
    id: `direct-unmount-${id}-modal-only`,
    what: `不是 modal 的那一種不記(${file})`,
    file,
    expectRed: ['F-remove-direct'],
    apply: (src) => replaceOnce(src, /attachExitFocus\(node, !(\w+) && leaveBeforeRemoval\)/, 'if ($1) attachExitFocus(node)'),
  })),
  {
    id: 'tree-relay-registers-late',
    what: 'TreeView 內建接力等到 microtask 才登記落點(同 table-relay-registers-late;2026-12-24 前)',
    file: 'components/TreeView/tree-view.tsx',
    expectRed: ['F-remove-tree-dialog', 'F-move-tree-dialog'],
    apply: (src) => replaceOnce(src, /replaceRemovedOpener\(\[element, \.\.\.layers\], handOver, 'builtin'\)/, "queueMicrotask(() => replaceRemovedOpener([element, ...layers], handOver, 'builtin'))"),
  },
  {
    id: 'tree-relay-drops-moved-row',
    what: 'TreeView 的列只是搬到別層時,當成移除、交給隔壁那一列(移入 / 移出、產品的對話框搬走、同一刻又開對話框)',
    file: 'components/TreeView/tree-view.tsx',
    // F-remove-ring-* 的「移出到上一層」不連帶(BL-1083):是從 ⋯ 選單搬的,接力沒給落點時,選單關閉那一步自己會找「原來位置的下一站」,焦點不掉、框也照輸入方式;
    // 落在哪一列由 tree-view-move-menu-invariant.mjs 的 F-focus 量。對話框搬走的沒有這一步 → F-move-tree-dialog 照樣紅
    expectRed: ['F-move-tree-dialog', 'F-remove-same-dialog'],
    apply: (src) => replaceOnce(src, /\n {8}if \(to && isInOpenBranch\(to\) && isRowEnabled\(to\)\) return [^\n]*/, '\n        void to; void buttonIndex'),
  },
  {
    id: 'relay-ring-ignores-pointer',
    what: '程式放焦點時不說是滑鼠造成的(接力的落點、還給開啟者都畫出鍵盤框)',
    file: 'lib/overlay-focus-return.ts',
    // F-bulk-remove 連帶:滑鼠移除後落在輸入框的那一種 —— 瀏覽器對輸入框一律畫鍵盤框,不明說就會畫
    // F-opener-gone 連帶(BL-1083):用滑鼠刪掉的那一輪,落點不該有鍵盤框
    expectRed: ['F-remove-ring-mouse', 'F-bulk-remove', 'F-return-ring-key', 'F-opener-gone'],
    apply: (src) => replaceOnce(src, /  if \(by\.kind !== 'pointer'\) return target\.focus\(options\)\n/, '  if (target) return target.focus(options)\n'),
  },
  {
    id: 'relay-ring-hides-keyboard',
    what: '程式放焦點時一律說不畫框(鍵盤移除後看不到焦點在哪)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-ring-key', 'F-bulk-return', 'F-bulk-remove', 'F-alert-return', 'F-opener-gone'],
    apply: (src) => replaceOnce(src, /  if \(by\.kind !== 'pointer'\) return target\.focus\(options\)\n/, ''),
  },
  {
    id: 'return-ring-never-back',
    what: '滑鼠還回去的焦點之後按了鍵也不畫框(BL-1048 修前:`focusVisible: false` 之後瀏覽器不再重判)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-return-ring-key'],
    apply: (src) => replaceOnce(src, /  showFocusOnNextKey\(target\)\n/, ''),
  },
  {
    id: 'single-menu-space-picks-row',
    what: '單選清單底部的按鈕上按空白鍵 = 選反白那一項(BL-1048 修前)',
    file: 'components/SelectMenu/select-menu-keyboard.ts',
    expectRed: ['E-menu-footer-space'],
    apply: (src) => replaceOnce(src, /if \(pressed && \(p\.multiple \|\| pressed !== triggerRef\.current\)\) return/, 'if (pressed && p.multiple) return'),
  },
  {
    id: 'truncated-link-no-tip',
    what: '截斷的字裡的連結拿到鍵盤焦點時不出提示(BL-1048 修前)',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-link', 'T-truncated-late-link', 'T-truncated-inner-link'],
    apply: (src) => replaceOnce(src, / onFocus=\{markFocusWithin\}/, ''),
  },
  {
    id: 'truncated-host-no-tip',
    what: '截斷的字放在連結裡、焦點停在連結上時不出提示(BL-1336 修前)',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-host', 'T-truncated-frame', 'T-truncated-stops'],
    apply: (src) => replaceOnce(src, /open=\{isTruncated \? undefined : false\}/, 'open={isTruncated && !host ? undefined : false}'),
  },
  {
    id: 'truncated-host-measured-late',
    what: '等焦點到了才量:表格自己搬焦點,第一次停到格裡的連結上不出提示',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-host'],
    apply: (src) => replaceOnce(src, /waitingForKey\.forEach\(\(wake\) => wake\(\)\)/, 'void 0'),
  },
  {
    id: 'truncated-host-own-dropped',
    what: '量測的處理蓋掉產品寫在連結上的同名處理',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-host-own'],
    apply: (src) => replaceOnce(replaceOnce(src, /onPointerMoveCapture\?\.\(event\); /, ''), /onFocusCapture\?\.\(event\); /, ''),
  },
  {
    id: 'truncated-field-no-tip',
    what: '人員欄位的名字被截、鍵盤停在欄位上不出全名(BL-1336 修前)',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-truncated-field', 'T-truncated-frame', 'T-truncated-stops', 'T-truncated-gap', 'T-truncated-mode', 'T-truncated-tag', 'T-tag-tip-open'],
    apply: (src) => replaceOnce(src, /isTruncated: touched && isTruncated/, 'isTruncated: false'),
  },
  {
    id: 'truncated-field-deaf',
    what: '值由別人畫的欄位(人員、單選自己畫的值、連結)不聽焦點:鍵盤停在欄位上不出全文',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-field', 'T-truncated-gap', 'T-truncated-mode'],
    apply: (src) => replaceOnce(src, /\{ \.\.\.focusProps, \.\.\.relayTip/, '{ ...focusProps, onFocusCapture: undefined, ...relayTip'),
  },
  {
    id: 'truncated-hover-field-deaf',
    what: '全文由欄位自己出的全部不聽焦點(多日期區間、人員唯讀與停用),鍵盤停上去不看裡面的字',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-truncated-field', 'T-truncated-stops', 'T-truncated-gap', 'T-truncated-mode'],
    apply: (src) => replaceOnce(src, /onFocusCapture: \(\) => setTouched\(true\),/, ''),
  },
  {
    id: 'truncated-field-listens-all',
    what: '一般單選、標籤欄位也記「鍵盤停在欄位上」(2026-12-27 前):清單關掉、焦點回到欄位時,整份清單多畫一次',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['F-list-close-once-select', 'F-list-close-once-tags'],
    apply: (src) => replaceOnce(replaceOnce(src, /  return \{\n    frame, slot:/, '  const [, setAt] = React.useState(false)\n  return {\n    frame, slot:'),
      /frameProps: \(own: object\) => \((on \? [^\n]+ : undefined)\),/, 'frameProps: (own: object) => ({ onFocusCapture: () => setAt(true), onBlurCapture: () => setAt(false), ...($1) }),'),
  },
  {
    id: 'truncated-cell-no-tip',
    what: '就地編輯的格子被截、鍵盤停在格子上不出全文(BL-1366 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['T-truncated-cell', 'T-truncated-cell-live'],
    apply: (src) => replaceOnce(src, /stops="\[data-cell-id\],/, 'stops="'),
  },
  {
    id: 'truncated-header-no-tip',
    what: '可排序表頭被截、鍵盤停在排序區上不出全文(BL-1353 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(src, /,\[role=columnheader\]>\[role=button\]"/, '"'),
  },
  {
    id: 'truncated-cell-nested-stop',
    what: '格子的提示連裡面另一個停點(標籤)的字也出,同一句出兩次',
    file: 'patterns/element-anatomy/focused-text-tip.tsx',
    expectRed: ['T-truncated-cell'],
    apply: (src) => replaceOnce(src, / && text\.closest\('\[tabindex\],a,button'\) === stop/, ''),
  },
  {
    id: 'truncated-cell-scrolled-lost',
    what: '焦點到了當下就開:把格子捲進畫面的那一下捲動又把提示關掉',
    file: 'patterns/element-anatomy/focused-text-tip.tsx',
    expectRed: ['T-truncated-cell', 'T-truncated-cell-live'],
    apply: (src) => replaceOnce(src, /unwatch\.current = watchTruncateInside\(stop, read\)/, 'read()'),
  },
  {
    id: 'truncated-cell-stale-text',
    what: '提示只記打開那一刻的字,換資料也不更新(BL-1371 修前)',
    file: 'patterns/element-anatomy/focused-text-tip.tsx',
    expectRed: ['T-truncated-cell-live'],
    apply: (src) => replaceOnce(src, /const read = \(\) => setTexts\(/, 'const read = () => setTexts((prev) => prev.length ? prev : '),
  },
  {
    id: 'truncated-node-swapped',
    what: '放字的那一格換成新的,還看著舊的:欄位從停用、唯讀、檢視換成可編輯(BL-1450 修前)、InlineEdit 離開編輯(2026-12-26 修前)之後都不出全文',
    file: 'hooks/use-truncated.ts',
    expectRed: ['F-read-after-edit', 'F-read-keyboard', 'T-truncated-mode'],
    apply: (src) => replaceOnce(src, /    if \(el !== \(onRef\.current\?\.el \?\? null\)\) start\(\)\n/, ''),
  },
  {
    id: 'truncated-time-no-tip',
    what: '時間欄位的值被截、鍵盤停在欄位上不出全文(BL-1353 修前)',
    file: 'components/TimePicker/time-picker.tsx',
    expectRed: ['T-truncated-stops', 'T-truncated-mode'],
    apply: (src) => replaceOnce(src, /open=\{valueTipActive\}/, 'open={false}'),
  },
  {
    id: 'truncated-date-no-tip',
    what: '編輯中的日期欄位值被截、鍵盤停在欄位上不出全文',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['T-truncated-stops', 'T-truncated-mode'],
    apply: (src) => replaceOnce(src, /<ValueTip open=\{triggerTooltipActive\}/, '<ValueTip open={false}'),
  },
  {
    id: 'truncated-range-end-deaf',
    what: '編輯中的日期區間,起點那顆的事件沒轉給提示,停上去不出全文',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['T-truncated-stops', 'T-truncated-mode', 'T-truncated-gap'],
    apply: (src) => replaceOnce(src, /relayTip\(pointerFocusGuard, tip\)/, "(end === 'start' ? pointerFocusGuard : relayTip(pointerFocusGuard, tip))"),
  },
  {
    id: 'truncated-input-chrome-deaf',
    what: '文字欄位唯讀、停用時,滑到外框的內距與圖示上不出全文(修前:只有滑到字上才出)',
    file: 'components/Input/input.tsx',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(replaceOnce(src, /\n {8}\{\.\.\.\(everLocked && relayTip\(\{\}, tipHandlers, 'hover'\)\)\}/, ''), /relayTip\(\{ \.\.\.props, onBlur: after\.onBlur \}, tipHandlers, 'focus'\)/, 'relayTip({ ...props, onBlur: after.onBlur }, tipHandlers)'),
  },
  {
    id: 'truncated-input-press-late',
    what: '文字欄位的提示還沒出來就按在內距上,沒有取消,之後才跳出來',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(src, /, 'onClickCapture'\]/, ']'),
  },
  {
    id: 'truncated-range-focus-only',
    what: '日期區間的唯讀、停用只在鍵盤停上來才看字有沒有被截,滑過不出整段(BL-1432 修前)',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-truncated-frame', 'T-truncated-gap', 'T-truncated-tag'],
    apply: (src) => replaceOnce(src, /onPointerMoveCapture: touched \? undefined : \(\) => flushSync\(\(\) => setTouched\(true\)\)/, 'onPointerMoveCapture: undefined'),
  },
  {
    id: 'truncated-person-frame-deaf',
    what: '人員欄位唯讀、停用,滑過外框不出全名(BL-1433 修前)',
    file: 'components/PeoplePicker/people-picker.tsx',
    expectRed: ['T-truncated-frame'],
    apply: (src) => replaceOnce(src, /open=\{nameTip\.isTruncated\}/, 'open={false}'),
  },
  {
    id: 'truncated-person-over-card',
    what: '滑到頭像上也出全名,跟名片一起開',
    file: 'components/PeoplePicker/people-picker.tsx',
    expectRed: ['T-truncated-frame'],
    apply: (src) => replaceOnce(src, /, '\[tabindex="0"\]'\)/, ')'),
  },
  {
    id: 'truncated-text-self-unseen',
    what: '放字的那一格自己掛著量測點時不算,只看它裡面:單選的文字值放不下也不出全文',
    file: 'hooks/use-truncated.ts',
    expectRed: ['T-truncated-mode'],
    apply: (src) => replaceOnce(src, /\[el, (\.\.\.el\.querySelectorAll)/, '[$1'),
  },
  {
    id: 'truncated-own-by-text',
    what: '放值的那一格沒有記號,裡面的截斷元件照樣自己出:離字 8、離框 2(BL-1450 修前)',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap', 'T-truncated-tag'],
    apply: (src) => replaceOnce(src, /'data-value-by-field': on \? '' : undefined/, "'data-value-by-field': undefined"),
  },
  {
    id: 'truncated-own-label',
    what: '自己畫的值一律出選項名稱:畫的是全名、名稱是代號時,看不到被截斷的那段字',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /clippedTextInside\(slot\.current\) \?\? fallback/, 'fallback'),
  },
  {
    id: 'truncated-own-full-stale',
    what: '提示開著時只換另給的全文,停在舊的',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /, attributeFilter: \['data-full-text'\]/, ''),
  },
  {
    id: 'truncated-focus-scroll',
    what: '焦點在欄位裡面(連結)、提示掛在外框上:Tab 到畫面外的那一個,頁面一捲提示就收(BL-1450 帶出來的)',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['T-truncated-gap'],
    // 兩條路(提示活著、還壓著)各記一次焦點在誰身上
    apply: (src) => [/\}\}/, /\},/].reduce((out, end) => replaceOnce(out, new RegExp(`noteFocus\\(event\\.target(\\)\\n\\s+${end.source})`), 'noteFocus(event.currentTarget$1'), src),
  },
  {
    id: 'truncated-placed-focus-missed',
    what: '還沒碰過的欄位,程式放上焦點(不是按 Tab):量好的提示掛上時這一下已經過了,沒有補送 → 第一次停上去不出',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /\n {4}if \(name === 'onFocus' && !tip\.onFocus\)[^\n]*/, ''),
  },
  {
    id: 'truncated-own-narrow-stale',
    what: '提示開著時欄位變窄、多截一段,停在舊的那一段',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /resized\.observe\(slot\.current\)/, 'void 0'),
  },
  {
    id: 'truncated-own-hover-deaf',
    what: '單選(自己畫的值、標籤)只在鍵盤停上來時由欄位出,滑過框裡沒有全文(BL-1450 修前)',
    file: 'components/Select/select.tsx',
    // T-tag-tip-open 連帶:滑過不出,按鍵之前就沒有提示可以收
    expectRed: ['T-truncated-gap', 'T-truncated-tag', 'T-tag-tip-open'],
    apply: (src) => replaceOnce(src, /\{\.\.\.rendered\.frameProps\(rest\)\}/, '{...rendered.frameProps(rest)} onPointerMove={rest.onPointerMove}'),
  },
  {
    id: 'truncated-tag-hover-deaf',
    what: '單選的標籤在欄位出全文時照舊把滑鼠讓給標籤自己:滑到標籤上看不到全文',
    file: 'components/Field/field-value-tip.tsx',
    // T-tag-tip-open 連帶:單選的標籤滑過不出提示,按鍵之前就沒有提示可以收
    expectRed: ['T-truncated-tag', 'T-tag-tip-open'],
    apply: (src) => replaceOnce(src, /'button, \[tabindex="0"\]'\)/, "'button, [tabindex=\"0\"], [data-tag-root]')"),
  },
  {
    id: 'truncated-tag-over-list',
    what: '單選的清單開著時,滑過標籤全文跟清單一起出現',
    file: 'components/Select/select.tsx',
    expectRed: ['T-truncated-tag'],
    apply: (src) => replaceOnce(src, /(\(value \? selectedLabel : null), open\)/, '$1)'),
  },
  {
    id: 'truncated-tag-by-tag',
    what: '單選的標籤照舊自己量、自己出:離外框剩 2 或 4,還多一個 Tab 停點(BL-1450 修前)',
    file: 'components/Tag/tag.tsx',
    expectRed: ['T-truncated-tag'],
    apply: (src) => replaceOnce(src, /!textSpan\.closest\('\[data-value-by-field\]'\) && /, ''),
  },
  {
    id: 'truncated-tag-locked-by-tag',
    what: '單選的標籤只有編輯時由欄位出,唯讀、停用由標籤自己出',
    file: 'components/Select/select.tsx',
    expectRed: ['T-truncated-tag'],
    apply: (src) => replaceOnce(src, /\(value \? label! : null\)/, '(value && selectedItemRenderer ? label! : null)'),
  },
  {
    id: 'open-keeps-tip',
    what: '清單打開時不收已經出來的提示(BL-1450 修前)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['T-tag-tip-open'],
    apply: (src) => replaceOnce(src, /document\.dispatchEvent\(new CustomEvent\('tooltip\.open'\)\)/, 'void 0'),
  },
  {
    id: 'tag-tip-over-list',
    what: '清單往上開,標籤的全文照舊出在上面(BL-1450 修前)',
    file: 'components/Tag/tag.tsx',
    expectRed: ['T-tag-tip-side'],
    apply: (src) => replaceOnce(src, /listAbove \? 'bottom' : undefined/, 'undefined'),
  },
  {
    id: 'tag-tip-over-typing',
    what: '清單往上開,不看打字的地方在不在標籤下面',
    file: 'components/Tag/tag.tsx',
    expectRed: ['T-tag-tip-side'],
    apply: (src) => replaceOnce(src, /!\(search && [^\n]*\)\)/, 'true)'),
  },
  {
    id: 'tag-cursor-text',
    what: '複選的標籤留著它單獨放時的文字游標(BL-1450 修前)',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['T-tag-cursor'],
    apply: (src) => replaceOnce(src, /"relative z-10 cursor-pointer"/, '"relative z-10"'),
  },
  {
    id: 'truncated-range-end-near',
    what: '日期區間的兩端照按鈕算距離,離外框只剩 4(BL-1450 修前)',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /frameSideOffset\(inset\)/, 'frameSideOffset(0)'),
  },
  {
    id: 'truncated-own-over-card',
    what: '編輯中的人員欄位,滑到頭像上全名跟名片一起開',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-gap'],
    apply: (src) => replaceOnce(src, /, 'button, \[tabindex="0"\]'\)/, ')'),
  },
  {
    id: 'truncated-person-outer-stop',
    what: '人員欄位放在自己是停點的一塊裡(分頁面板),整個外框都被當成頭像,全名不出',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-frame', 'T-truncated-gap', 'T-truncated-tag', 'T-tag-tip-open'],
    apply: (src) => replaceOnce(src, /if \(own && own !== frame && frame\.contains\(own\)\)/, 'if (own)'),
  },
  {
    id: 'truncated-person-into-card',
    what: '從頭像路過名字滑進名片,等著的全名沒有取消,跟名片一起開',
    file: 'components/Field/field-value-tip.tsx',
    expectRed: ['T-truncated-frame'],
    apply: (src) => replaceOnce(src, /if \(!inside\) return tip\.onPointerLeave\?\.\(event\)/, 'if (!inside) return'),
  },
  {
    id: 'truncated-link-disabled-text-only',
    what: '連結欄位停用時全文提示只包住字,內距不出(BL-1407 修前)',
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['T-truncated-frame'],
    apply: (src) => replaceOnce(src, /return <TruncatedText display="block" className=\{valueIcon \? undefined : tone\} host=\{\(text\) => frame\((.*)\)\}>\{displayText\}<\/TruncatedText>/, 'return frame(<TruncatedText display="block" className={tone}>{displayText}</TruncatedText>)'),
  },
  {
    id: 'truncated-title-no-tip',
    what: '智慧代理的標題被截、鍵盤停在標題鈕上不出全文(BL-1353 修前)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(src, /open=\{titleTruncated && !historyOpen \? undefined : false\}/, 'open={false}'),
  },
  {
    id: 'truncated-name-in-value-said-twice',
    what: '欄位的值前面有頭像,縮寫跟名字黏成一段,提示又當說明念一次(BL-1336 帶出來的)',
    file: 'components/Tooltip/tooltip-trigger-name.ts',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(src, /\}\)\.join\(""\)/, '}).join("").replace(/\\s/g, "")'),
  },
  {
    id: 'truncated-value-said-twice',
    what: '欄位的值念完,提示又當說明念一次',
    file: 'components/Tooltip/tooltip-trigger-name.ts',
    expectRed: ['T-truncated-stops'],
    apply: (src) => replaceOnce(src, /\/\^\(combo\|text\)box\/\.test\(role\)/, 'false'),
  },
  {
    id: 'truncated-late-link-unseen',
    what: '截斷的字只在掛載當下看一次裡面有沒有連結(0.1.0-beta.167:之後才換成連結的不出提示)',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-late-link', 'T-truncated-inner-link'],
    apply: (src) => replaceOnce(src, / onFocusCapture=\{engaged \? undefined : engage\}/, ''),
  },
  {
    id: 'truncated-inner-link-unseen',
    what: '之後才換成連結的只在交進來的內容換了時看得到(BL-1241 修前:裡面的元件自己換的不出提示)',
    file: 'patterns/element-anatomy/truncated-text.tsx',
    expectRed: ['T-truncated-inner-link'],
    apply: (src) => replaceOnce(replaceOnce(src, / onFocusCapture=\{engaged \? undefined : engage\}/, ''), /\[ref, engaged, engage\]\)/, '[ref, engaged, engage, children])'),
  },
  {
    id: 'table-relay-plain-focus',
    what: 'DataTable 內建接力直接 focus()(2026-12-24 前:滑鼠從 ⋯ 選單移除一列,下一列的按鈕畫出鍵盤框)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    // F-scroll-away 連帶(BL-1234):直接 focus() 也沒帶「不捲動」,捲走的那一列被刪時畫面會被拉回去
    expectRed: ['F-remove-ring-mouse', 'F-scroll-away'],
    apply: (src) => replaceOnce(src, /\n {4}relayRemovedFocus\(resting, root, landing, \{ preventScroll \}\)/, '\n    if (isFocusLost(doc.activeElement, root)) landing()?.focus(); else relayRemovedFocus(resting, root, landing)'),
  },
  {
    id: 'tree-relay-plain-focus',
    what: 'TreeView 內建接力直接 focus()(同 table-relay-plain-focus)',
    file: 'components/TreeView/tree-view.tsx',
    expectRed: ['F-remove-ring-mouse'],
    apply: (src) => replaceOnce(src, /relayRemovedFocus\(resting, tree, landing, \{ preventScroll: true \}\)/, 'if (isFocusLost(document.activeElement, tree)) landing().focus({ preventScroll: true }); else relayRemovedFocus(resting, tree, landing)'),
  },
  {
    id: 'menu-row-gone-forgets-trigger',
    what: '列上的「⋯」選單跟著那一列一起不見時,不記得是哪一顆打開的(自己做的清單從選單刪一列,焦點掉到 body;BL-1083)',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    // 其餘五列連帶(BL-1083):選單關閉時,登記過的移除接力也改由 returnFocusToOpener 用「打開它的那一顆」去問(修前選單自己問一次);
    // 不記得是哪一顆 = 連登記過的落點都問不到,從 ⋯ 選單移除的每一種都掉到 body。跟 menu-close-no-relay 同一組列
    expectRed: ['F-opener-gone', 'F-remove-menu', 'F-remove-table-own', 'F-unfavorite-focus', 'F-remove-ring-mouse', 'F-remove-ring-key', 'F-tab-removed', 'F-more-gone'],
    apply: (src) => replaceOnce(src, / \?\? openedFromRef\.current\n/, ' ?? null\n'),
  },
  {
    id: 'menu-row-scrolled-away-as-removed',
    what: '選單開著、那一列被虛擬列表捲走也當成刪掉:焦點自己跑去別列,把使用者正在捲的畫面拉走',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    // F-scroll-away 連帶(BL-1450 起量一般清單):選單開著、那一列捲走後被別人刪掉 → 焦點自己跑去最上面的別列,正在看的那一列被拉走 1360px
    expectRed: ['F-opener-gone', 'F-scroll-away'],
    apply: (src) => replaceOnce(src, /noteLayerLeftOpen\(event\.currentTarget\)/, 'void 0'),
  },
  {
    id: 'menu-gone-as-scrolled-away',
    what: '選單開著、沒有捲過,那一列就整個拿掉也當成被捲走:焦點掉到 body(BL-1450 修前)',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['F-opener-gone', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /awayRef\.current = false\n {4}const doc/, 'awayRef.current = true\n    const doc'),
  },
  {
    id: 'trigger-gone-layer-stays',
    what: '選單 / 小面板開著,打開它的那顆鈕不見時不收:浮層看不到、還開著,焦點掉到 body(BL-1450 修前)',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-more-gone'],
    apply: (src) => replaceOnce(src, /settings\(\)\.onAnchorGone\?\.\(\)/, 'void 0'),
  },
  {
    id: 'hidden-with-layer-as-gone',
    what: '觸發鈕只是被藏(Suspense 重新載入,只包它、或連浮層一起包)也當成不見:選單、小面板自己關了',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-more-gone', 'F-reload-return'],
    apply: (src) => replaceOnce(src, /!held \|\| held\.isConnected/, '!held'),
  },
  {
    id: 'gone-told-while-closing',
    what: '選了「刪除」、選單正在收起時那顆鈕跟著不見,又叫一次關:產品的 onOpenChange(false) 收到兩次',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-more-gone'],
    apply: (src) => replaceOnce(src, /if \(node\.dataset\.state !== "closed"\) settings/, 'settings'),
  },
  {
    id: 'gone-told-each-time',
    what: '那顆鈕不見之後,畫面每動一次就再叫一次關:產品的 onOpenChange(false) 收到好幾次',
    file: 'lib/overlay-anchor-visibility.ts',
    expectRed: ['F-more-gone'],
    apply: (src) => replaceOnce(src, /held = null\n {6}if/, 'if'),
  },
  {
    id: 'menu-scroll-after-select-ignored',
    what: '開著時不看捲動:那一列捲到看不到才拿掉,仍當成刪掉,焦點自己跑去下一列',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['F-opener-gone', 'F-scroll-away'],
    apply: (src) => replaceOnce(src, /doc\.addEventListener\('scroll', onScroll, true\)/, ''),
  },
  {
    id: 'menu-own-list-scroll-as-away',
    what: '選了「刪除」、選單還開著時清單自己或旁邊那一塊捲了一下(那一列還看得到)也當成被捲走:那一列拿掉後焦點掉到 body',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['F-opener-gone'],
    apply: (src) => replaceOnce(src, /awayRef\.current = !opener [^\n]*/, 'awayRef.current = true'),
  },
  {
    id: 'menu-row-out-of-sight-as-removed',
    what: '選過一項,那一列在清單裡捲到看不到、被虛擬列表拿掉,也當成刪掉:焦點自己跑去別列',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['F-opener-gone', 'F-scroll-away'],
    apply: (src) => replaceOnce(src, / \|\| isOutOfSight\(opener\)/, ''),
  },
  {
    id: 'menu-row-gone-forgets-place',
    what: '選單打開時不記觸發鈕原來排在哪(同一種情況,找不到下一站;BL-1083)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /rememberPlace\(openerOfLayer\(node\)\)/, ''),
  },
  // ── 批次動作列用完就不見(2026-12-24;bulk-action-bar.spec.md「本列消失時還焦點」)──
  {
    id: 'bulk-bar-no-return',
    what: 'BulkActionBar 沒接 useFocusLayer(用完就不見、焦點掉到 body)',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    expectRed: ['F-bulk-return', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /const \{ onFocusCapture: recordOrigin, \.\.\.focusLayer \} = useFocusLayer<HTMLDivElement>\(ref\)/, 'void useFocusLayer; const focusLayer = { ref }; const recordOrigin = (event: React.FocusEvent) => void event'),
  },
  {
    id: 'bulk-bar-no-origin-on-page',
    what: '頁面一打開就選好列、第一下就用滑鼠按批次動作列時,不拿它服務的那張表格頂替「進來之前的那一顆」(沒有東西可以還 → body)',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    expectRed: ['F-bulk-remove', 'F-bulk-return'],
    apply: (src) => replaceOnce(src, /recordOrigin\(event, picked\)/, 'void picked; recordOrigin(event)'),
  },
  {
    id: 'bulk-bar-origin-visible-rows-only',
    what: '樹只認畫出來的那幾列有沒有選好:選好的列收在資料夾裡 → 認不出它服務的是樹,焦點掉到 body',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    expectRed: ['F-bulk-return'],
    apply: (src) => replaceOnce(src, /\[role="treegrid"\]\[data-has-selection\]/, '[role="treegrid"]:has([aria-selected="true"])'),
  },
  {
    id: 'bulk-bar-origin-keeps-filter',
    what: '選好了沒畫成勾選框的清單,旁邊勾著的篩選被當成它:清除選取後焦點落在篩選上,再按空白鍵就把篩選關掉',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-bulk-return'],
    apply: (src) => replaceOnce(src, /if \(guessedOrigins\.has\(layer\) && /, 'if (layer === null && '),
  },
  {
    id: 'bulk-bar-origin-ignores-selection',
    what: '批次動作列拿最近的那一張表格頂替,不看它有沒有選到列(同一頁有兩張表格、或服務的是產品自組清單時,焦點落在沒動過的那張表格上)',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    // F-bulk-return 連帶:「選好了沒畫成勾選框」那一種旁邊放了一張沒選過的表格,本來不該搬焦點,這樣寫就落在那張表格上(2026-12-24 分片實跑,單獨重跑一次相同)
    expectRed: ['F-bulk-remove', 'F-bulk-return'],
    apply: (src) => replaceOnce(src, /\(el\.matches\(TABLE_SELECTOR\) \? el\.querySelector\(SELECTED_IN_TABLE\) : canTakeFocus\(el\)\)/, '(void SELECTED_IN_TABLE, canTakeFocus(el))'),
  },
  {
    id: 'bulk-bar-origin-tables-only',
    what: '頁面一打開就選好、第一下就用滑鼠按批次動作列時只認得表格,樹與產品自組清單沒有東西可以還(BL-1049;焦點掉到 body)',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    expectRed: ['F-bulk-return', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /for \(const selector of PICKED\)/, 'for (const selector of PICKED.slice(0, 0).concat(TABLE_SELECTOR))'),
  },
  {
    id: 'bulk-bar-origin-takes-filter',
    what: '勾起來的勾選框跟表格一起找:批次動作列前面有一顆勾著的篩選時認成篩選,焦點不到它服務的表格或樹',
    file: 'components/BulkActionBar/bulk-action-bar.tsx',
    // 表格那一種在 F-bulk-remove、樹那一種(選好的列收在資料夾裡)在 F-bulk-return
    expectRed: ['F-bulk-remove', 'F-bulk-return'],
    apply: (src) => replaceOnce(src, /for \(const selector of PICKED\)/, "for (const selector of [PICKED.join(',')])"),
  },
  {
    id: 'tree-scrolls-on-give-back',
    what: '滑鼠按批次動作列、焦點還給樹的那一列時,樹自己捲到那一列(使用者正在看的那一段跳走)',
    file: 'components/TreeView/tree-view.tsx',
    expectRed: ['F-bulk-return'],
    apply: (src) => replaceOnce(src, / \|\| isGivenBackByPointer\(row\)\) return\n/, ') return void isGivenBackByPointer\n'),
  },
  {
    id: 'alert-no-return',
    what: 'Alert 沒接 useFocusLayer(按 × 或句中連結後不見、焦點掉到 body;全選後經過擴選提示列才進批次動作列的也還不回去)',
    file: 'components/Alert/alert.tsx',
    // F-opener-gone 連帶:跟 Alert 同一下消失的開啟者,要靠 Alert 記著「焦點從哪一顆進來」才還得回去
    expectRed: ['F-alert-return', 'F-bulk-return', 'F-bulk-remove', 'F-opener-gone'],
    apply: (src) => replaceOnce(src, /const focusLayer = useFocusLayer<HTMLDivElement>\(ref, onFocusCapture\)/, 'void useFocusLayer; const focusLayer = { ref, onFocusCapture }'),
  },
  {
    id: 'focus-layer-return-counts-as-entry',
    what: '把從確認框、「⋯」選單回來也當成「進來」(要還的那一顆被換成已經關掉的框裡的鈕)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-bulk-return', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /if \(from \? restingFocusOf\(from, layer\) : layerOpeners\.has\(layer\)\) return/, 'if (!from && layerOpeners.has(layer)) return'),
  },
  {
    id: 'focus-layer-unmarked',
    what: '自己會消失的那一塊沒標成一層(從它移除時,清單不知道焦點最後要回哪一列 → 不接力)',
    file: 'lib/overlay-focus-return.ts',
    // 只有清單的接力(restingFocusOf)靠這個標記;F-bulk-return、F-opener-gone 找下一站時直接問每一塊「焦點從哪一顆進來」(BL-1052),不看標記
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /\n {4}'data-focus-layer': '',\n/, '\n'),
  },
  {
    id: 'focus-layer-returns-outside-dialog',
    what: '自己會消失的那一塊在對話框裡、焦點從對話框外面直接進來時,照樣記外面那一顆(Alert 不見後焦點跑到對話框底下的頁面;減少動態時什麼都記不到,移除一列也接不到下一列)',
    file: 'lib/overlay-focus-return.ts',
    // F-entered-from-layer 連帶(BL-1450):側板裡的批次動作列用完,同樣要還給側板裡面
    expectRed: ['F-alert-return', 'F-entered-from-layer'],
    apply: (src) => replaceOnce(src, /const chain = overlay \? \[\{ el: restingFocusOf\(from, overlay\)\?\.element \?\? overlay, layer: null \}\] : openerChainOf\(from\)/, 'void overlay; const chain = [{ el: from, layer: null }]'),
  },
  {
    id: 'focus-layer-stops-at-dialog-frame',
    what: '自己會消失的那一塊在對話框裡、焦點一打開就在它上面:它不見之後停在對話框外框,不去對話框裡接得住的控件',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, /return to\?\.matches\(OVERLAY_SELECTOR\) \? \(firstOpenFocusTarget\(to, null\) \?\? firstOpenFocusTarget\(to, null, 'info'\) \?\? to\) : to/, 'void firstOpenFocusTarget; return to'),
  },
  {
    id: 'focus-layer-opener-gone-chain',
    what: '進到那一塊之前的那一顆已經拿掉時,不從它所在的浮層接著往回找(確認框的 Alert 按「重試」成功、移除一列:清單找不到焦點原本停在哪 → body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, / \?\? \(current\.isConnected \? null : overlayAround\(layers\[layers\.length - 1\]\)\)/, ''),
  },
  {
    id: 'focus-layer-opener-gone-landing',
    what: '進到那一塊之前的那一顆已經拿掉時,那一塊不見之後不去它所在浮層裡接得住的控件(停在對話框外框;Popover 裡是 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, /\(\(opener as Node\)\.getRootNode\(\) === layer\.getRootNode\(\) \? overlay : landingNear\(opener\)\)/, 'null'),
  },
  {
    id: 'focus-layer-origin-gone-on-page',
    what: '一般頁面的 Alert:進來之前的那一顆停用了、或不見了 → 不找它的下一站(BL-1052;焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, /\? overlay : landingNear\(opener\)\)\)/, '? overlay : (overlay && landingNear(opener))))'),
  },
  {
    id: 'focus-layer-follows-section-switch',
    what: 'Alert 連同進來之前的那一顆整段換成別的內容時也找下一站:焦點自己跑到新內容的第一站(該由產品放)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, /\(opener as Node\)\.getRootNode\(\) === layer\.getRootNode\(\) \? overlay : /, 'overlay && opener.getRootNode() === layer.getRootNode() ? overlay : '),
  },
  {
    id: 'focus-layer-retakes-settled-focus',
    what: '清單的接力已經把焦點接好(樹移除一列 → 下一列)、或產品自己放好了(整塊搜尋結果),那一塊還是照自己的退路再搬一次(→ 樹的第一列、原本那顆勾選框)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-bulk-remove', 'F-bulk-landing-own'],
    apply: (src) => replaceOnce(src, /\n {4}if \(now !== overlay && !isFocusLost\(now, overlay\) && !resting\.layers\.some\(\(open\) => open\.contains\(now\)\)\) return null\n/, '\n    void now\n'),
  },
  {
    id: 'focus-layer-settled-asks-target',
    what: '焦點有沒有掉、對著要去的那一顆問:產品把焦點放在整塊搜尋結果上,它包著那顆勾選框,也被當成掉了、搬回勾選框',
    file: 'lib/overlay-focus-return.ts',
    // F-bulk-remove 不連帶:清單接到的是別的一列(樹 = 下一列),跟要去的那一顆互不包含,這樣問也認得出沒掉
    expectRed: ['F-bulk-landing-own'],
    apply: (src) => replaceOnce(replaceOnce(src, /\n {4}if \(now !== overlay && !isFocusLost\(now, overlay\) && !resting\.layers\.some\(\(open\) => open\.contains\(now\)\)\) return null\n/, '\n    void now\n'),
      /if \(to\) giveBack\(to\)/, 'if (to && isFocusLost(now, to)) giveBack(to)'),
  },
  {
    id: 'bulk-bar-dialog-unregistered',
    what: '焦點在從那一列開的確認框裡時,不把落點交給確認框關閉那一步(要還的按鈕跟著那一列不見 → body)',
    file: 'lib/overlay-focus-return.ts',
    // F-bulk-return 不連帶:那幾列 landingNear 沿著每一塊往回問也找得到(BL-1052,2026-12-24 實跑);只有「打開就在它上面」記的是對話框外框,要靠這一步換成裡面的控件
    expectRed: ['F-alert-return'],
    apply: (src) => replaceOnce(src, /\n {2}if \(resting\.layers\.length > 0\) replaceRemovedOpener\(\[resting\.element, \.\.\.resting\.layers\], landing, 'builtin'\)\n/, '\n'),
  },
  {
    id: 'bulk-bar-kept-row-ignored',
    what: '產品自組清單從批次動作列開的確認框移除別列時,登記的那一顆勾選框還在就當成沒有落點(→ body)',
    file: 'lib/overlay-focus-return.ts',
    // F-bulk-return 的「自組清單只移除別列」不連帶:那一顆還在,landingNear 也問得到(BL-1031,2026-12-24 實跑)
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /if \(canTakeFocus\(entry\.opener\)\) return entry\.opener/, 'if (entry.opener.isConnected) continue'),
  },
  {
    id: 'bulk-bar-removed-before-rows',
    what: '那一列比清單的列先拆掉時(產品有選取才掛),清單找不到焦點原本停在哪 → 不接力',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /\n {2}noteDetachingFocus\(resting\.element\)\n/, '\n'),
  },
  {
    id: 'table-relay-skips-checkbox',
    what: 'DataTable 內建接力用 data-cell-id 認格(勾選框那一格沒有 → 焦點在勾選框上的列被移除就不接力;2026-12-24 前的寫法)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /const cell = anchor\.closest<HTMLElement>\(SLOT\)/, "const cell = anchor.closest<HTMLElement>('[data-cell-id], [data-row-actions]')"),
  },
  {
    id: 'table-relay-skips-header',
    what: 'DataTable 清空時不管停在表頭「全選」的焦點(它停用了 → body)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /if \(!resting\) return relayFocusFromHeader\(row, root, isRowGone\)/, 'if (!resting) return void relayFocusFromHeader'),
  },
  {
    id: 'bulk-bar-returns-to-disabled',
    what: '批次動作列拿掉時把停用的「全選」當成還在、直接還給它(接不住 → body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-alert-return', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /const to = canTakeFocus\(opener\) \? opener :/, 'const to = opener.isConnected ? opener :'),
  },
  {
    id: 'replacement-returns-disabled-opener',
    what: '確認框關閉時把停用的「全選」當成還在、直接還給它(接不住 → body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-bulk-remove'],
    apply: (src) => replaceOnce(src, /if \(canTakeFocus\(entry\.opener\)\) return entry\.opener/, 'if (entry.opener.isConnected) return entry.opener'),
  },
  {
    id: 'removal-relay-owner-unrecorded',
    what: '接力登記時不記是產品登記的(DataTable 內建不讓路:清空時先把焦點搬到表格本身,再被產品的退路接走 —— 讀屏多念一次表格)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-remove-table-own'],
    apply: (src) => replaceOnce(src, /= \{ opener, keys, resolve, source \}/, "= { opener, keys, resolve, source: 'builtin' }"),
  },
  {
    id: 'edit-settle-enter-not-consumed',
    what: '結算 helper 的 Enter 不 preventDefault(同一下 Enter 的 keypress 落到剛拿到焦點的鉛筆 / 檢視鈕上,把編輯重開)',
    file: 'components/Field/field-edit-keys.ts',
    expectRed: ['F-enter-commit'],
    apply: (src) => replaceOnce(src, /if \(commitOnEnter \|\| e\.metaKey \|\| e\.ctrlKey\) \{\n        e\.preventDefault\(\)\n/, 'if (commitOnEnter || e.metaKey || e.ctrlKey) {\n'),
  },
  {
    id: 'link-input-enter-always-blurs',
    what: 'LinkInput 網址無效時 Enter 仍 blur(焦點掉到 body;2026-10-01 前的行為)',
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['F-link-enter-stay'],
    apply: (src) => replaceOnce(src, /setLocalError\(true\)\n\s+return false\n/, 'setLocalError(true)\ninputRef.current?.blur()\nreturn false\n'),
  },
  {
    id: 'link-input-stale-focus-return',
    what: 'LinkInput 無效的 Enter 也記「要還焦點」、離開欄位時不作廢(改好後用滑鼠離開,焦點被搶回鉛筆;2026-12-22 前)',
    // 點下一欄那一步現在由 lib/focus-landing.ts 等焦點落定才卸載,搶不到;量得到的是點空白處離開那一步
    file: 'components/LinkInput/link-input.tsx',
    expectRed: ['F-link-enter-next'],
    apply: (src) => replaceOnce(replaceOnce(src, /returnFocusRef\.current = settleDraft\(\)/, 'returnFocusRef.current = true; settleDraft()'),
      /\n      returnFocusRef\.current = false\n      if \(!settleDraft\(e\.relatedTarget\)\) /, '\n      if (!settleDraft(e.relatedTarget)) '),
  },
  {
    id: 'edit-unmount-before-landing',
    what: 'LinkInput / InlineEdit 失焦當下就卸載輸入框,不等焦點落到下一欄(2026-12-22 前)',
    file: 'lib/focus-landing.ts',
    expectRed: ['F-edit-next'],
    apply: (src) => replaceOnce(src, /if \(!\(next instanceof Element\)\) \{ run\(\); return \}/, 'if (next !== document) { run(); return }'),
  },
  {
    id: 'end-action-no-handoff',
    what: 'Input / NumberInput 的 endAction 卸載時不交焦點(清除 × 按下後焦點掉到 body;2026-12-22 前)',
    file: 'components/Field/field-end-actions.tsx',
    expectRed: ['F-end-action'],
    apply: (src) => replaceOnce(src, /leftWithFocus\.current = true/, 'leftWithFocus.current = false'),
  },
  {
    id: 'end-action-key-by-label',
    what: 'endAction 以名字當 key(「顯示密碼」換成「隱藏密碼」就重掛,焦點被當成按鈕消失交回輸入框)',
    file: 'components/Field/field-end-actions.tsx',
    expectRed: ['F-end-action-keep'],
    apply: (src) => replaceOnce(src, /key=\{keys\[i\]\}/, 'key={a.label + i}'),
  },
  {
    id: 'datepicker-no-focus-return',
    what: '可打字的 DatePicker 收起日曆時不把焦點還給輸入框(Radix 還給不可聚焦的外層 div = 掉到 body)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['F-date-return'],
    apply: (src) => replaceOnce(src, /if \(typeable\) returnFocusToOpener\(e, typedInputRef\.current, \{ noTrigger: true \}\); /, ''),
  },
  {
    id: 'button-held-focus-native-disabled',
    what: '握著焦點時被停用仍轉原生 disabled(焦點被瀏覽器丟到 body;2026-10-01 前的行為)—— 共用的 lib/focusable-disabled.ts,Button 與 FieldLabelAction 一起',
    file: 'lib/focusable-disabled.ts',
    // F-look 的最後一列就是「握著焦點時被停用」的送出鈕:它變成原生停用、不再是可聚焦的停用,連帶紅;FieldLabelAction 消費同一份 → F-label-action 也紅
    expectRed: ['F-look', 'F-pagination', 'F-label-action'],
    apply: (src) => replaceOnce(src, /enabled && \(busy \|\| \(props\.disabled && holdsFocus\(at\.current\)\)\)/, 'enabled && busy'),
  },
  {
    id: 'label-action-native-disabled',
    what: 'FieldLabelAction 不接共用的可聚焦停用、直接給原生 disabled(2026-12-01 規格核對前的寫法:按「重設」後焦點掉到 body)',
    file: 'components/Field/field.tsx',
    expectRed: ['F-label-action'],
    apply: (src) => replaceOnce(src, /\{\.\.\.held\}/, '{...props}\n        ref={ref}\n        disabled={disabled}'),
  },
  // 2026-11-17 起改名對話框照 form-validation.spec.md「Submit Button 狀態」第三列(需要填的欄位只有一個 → 空白時停用)+ 第二列(更新:沒改停用)。
  // 兩面各一個突變:空白卻可按(2026-10-01 → 11-17 的行為)、有字也按不了(soleRequiredField 指錯欄位 → 永遠當成空白)。
  {
    id: 'rename-save-enabled-when-empty',
    what: '改名對話框名稱空白時「儲存」仍可按(不看 soleRequiredField = 2026-10-01 → 11-17 的行為)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-rename'],
    apply: (src) => replaceOnce(src, /\n    soleRequiredField: 'title',/, ''),
  },
  {
    id: 'rename-save-disabled-when-filled',
    what: '改名對話框有字也按不了(soleRequiredField 指到不存在的欄位 → 一律當成空白)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['F-rename'],
    apply: (src) => replaceOnce(src, /soleRequiredField: 'title',/, "soleRequiredField: 'name',"),
  },
  {
    id: 'composer-no-keep-focus',
    what: 'AgentPanel 輸入盒外框不留焦點(按 × 時焦點被瀏覽器交給那顆 ×)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['C-composer-mouse'],
    apply: (src) => replaceOnce(src, /onMouseDown=\{\(e\) => \{ props\.onMouseDown\?\.\(e\); keepFieldFocusOnPointerPress\(e, textareaRef\.current\) \}\}/, 'onMouseDown={props.onMouseDown}'),
  },
  // ── 2026-10-07(獨立驗證抓到的四件)──
  {
    id: 'datatable-cursor-ignores-hidden-col',
    what: 'DataTable 格游標的有效性只看列、不看欄是否可見(欄被隱藏後游標懸空、根節點仍宣告 Esc 層)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['E-datatable-hidden-col'],
    apply: (src) => replaceOnce(src, /const cursorDrawable = cursorRowIndex != null && cursorColVisible/, 'const cursorDrawable = cursorRowIndex != null'),
  },
  {
    id: 'overlay-escape-no-unclaimed-fallback',
    what: '浮層守門留住這一下之後不驗收(沒有控件認領也不重新派 = 宣告與處理分開時困住使用者)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-unchained'],
    apply: (src) => replaceOnce(src, /\n      redispatchIfUnclaimed\(event, content\)\n/, '\n'),
  },
  {
    id: 'overlay-escape-unclaimed-heard-twice',
    what: '沒有控件認領而重派的那一下照樣傳到控件(2026-12-24 前:按一次 Esc,consumer 自己的鍵盤處理被叫兩次)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-unchained'],
    apply: (src) => replaceOnce(src, /\n {4}if \(unclaimedRedispatch\.has\(event\)\) doc\.addEventListener\([^\n]*\n/, '\n'),
  },
  {
    id: 'datepicker-claims-for-consumer',
    what: 'DatePicker 可打字欄位草稿乾淨時也問 isEscapeForControl(替 consumer 認領 → consumer 沒處理時守門的重新派被擋掉)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['E-unchained'],
    apply: (src) => replaceOnce(src, /if \(isEscapeTakenElsewhere\(e\)\) return/, 'if (!isEscapeForControl(e)) return'),
  },
  {
    id: 'combobox-overflow-card-not-in-field',
    what: 'Combobox 不把「+N」浮出清單算進欄位(按卡裡的 × 焦點搬進卡 = 離開欄位、跑 consumer 的 onBlur)',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['B-overflow'],
    // 2026-10-21:「+N」卡改經 SelectMenu 的 fieldParts 交給 useCompositeFieldBlur(r1b fields F1)—— 錨點跟著搬,拆掉的仍是同一件事
    apply: (src) => replaceOnce(src, /fieldParts=\{\(\) => \[document\.getElementById\(overflowCardId\)\]\}/, 'fieldParts={() => []}'),
  },
  {
    id: 'range-panel-not-in-field',
    what: '日期區間不把自己的日曆算進欄位(2026-12-24 前:外框直接收 consumer 的 onBlur,一打開日曆就報必填、一次進出驗三次)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['B-leave-blank', 'B-leave-next', 'N-esc-tab'],
    apply: (src) => replaceOnce(src, /onBlur: onBlurProp, popupId, triggerRef: fieldFrameRef/, 'onBlur: onBlurProp, popupId: undefined, triggerRef: fieldFrameRef'),
  },
  {
    id: 'composite-blur-no-close-check',
    what: '彈出層關掉的那一下不補量(握著焦點的節點隨收起卸載、或焦點從彈出層直接離開,都沒有人轉 blur;2026-10-21 r1b fields F1 前的形狀)',
    file: 'lib/composite-field-focus.ts',
    // N-esc-tab 不在內:Esc 之後焦點先回觸發欄位,Tab 是從觸發欄位離開(觸發欄位那一邊的 blur 照常轉)
    // 2026-12-06(BL-233 合回點):延到 click 才判點外的 Radix(popover 1.3 起)上,點空白 / 點下一格那一下彈出層還開著、焦點先照常移走
    // (一般 blur 那條路就轉了),拆掉「關掉那一下補量」只剩 B-leave-tab 紅(CI 47655181678 1/6、4/6)。補量是為「按下當下判、彈出層先卸載」的時點寫的
    // → 在那個依賴環境裡做(同環境乾淨基準必須全綠)
    env: POINTERDOWN_OUTSIDE_ENV,
    expectRed: ['B-leave-blank', 'B-leave-next', 'B-leave-tab'],
    apply: (src) => replaceOnce(src, /if \(!insideRef\.current \|\| !latest\.current\.onBlur\) return/, 'return'),
  },
  {
    id: 'exit-second-return-off',
    what: '對話框收完時焦點還掉著也不再還一次(收起那一刻還過了,但動畫還在播時那一顆不見了)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-opener-gone-closing'],
    apply: (src) => replaceOnce(src, /if \(!\(latest\.current\.modal && [^\n]*\) return event/, 'if (true) return event'),
  },
  {
    id: 'mask-press-browser-default',
    what: '按在遮罩上照瀏覽器預設:中鍵按下當場收起、焦點剛還給觸發鈕,同一下又把它搬到頁面(收完再還一次會接回來,所以要看整段,不能只看最後)',
    file: 'lib/press-run.ts',
    expectRed: ['F-mask-middle-press'],
    apply: (src) => replaceOnce(src, /if \(shell\)/, 'if (false)'),
  },
  {
    id: 'confirm-parent-stranded-as-taken',
    what: '焦點困在另一層收起中(inert)的浮層裡時,仍當成「已被別的東西接走」不還(2026-12-11 BL-430 前的判準:疊在對話框上的確認框關掉整個外層後焦點落 body);對話框收完再還一次的那一步也一起拿掉(只拿前一道,那一步會接回來)',
    file: 'lib/overlay-focus-return.ts',
    // F-menu-closes-host:「更多」從說明裡開出來、兩層一起收,焦點困在「更多」裡;不算困住,說明就不接手
    // F-return-loop 不再連帶(BL-1404 起):進 Alert 之前的那一顆在正在收起的對話框裡,停用的那一塊現在不算接得住焦點 → 第一次還就到下一站,用不到這一步
    // (證實:canTakeFocus 的 `[inert]` 那一條一起拿掉,這一列就紅回來、焦點掉到頁面)
    // F-opener-gone-closing 連帶:收完再還一次的那一步也拿掉了(單獨拿掉由 exit-second-return-off 守)
    expectRed: ['F-confirm-close-parent', 'F-menu-delete-parent', 'F-menu-closes-host', 'F-opener-gone-closing'],
    // 浮層收起時焦點沒有人接走就先離開(BL-1473)之後,F-confirm-close-parent 外層輪到收時焦點已經在頁面、不算困住 → 那一步也一起拿掉才量得到
    apply: (src) => replaceOnce(replaceOnce(
      replaceOnce(src, /const strandedIn = closingAround && !returnsElsewhere\([^\n]+ \? closingAround : null/, 'const strandedIn: Element | null = null'),
      /if \(!\(latest\.current\.modal && [^\n]*\) return event/, 'if (true) return event'), /\n {8}leave\(\)\n/, '\n'),
  },
  {
    id: 'stranded-in-unrelated-layer',
    what: '焦點困在別處開的那一層裡,旁邊跟它無關的浮層也照樣搶(2026-12-24 前:頁面上的 ⋯ 選單關掉旁邊開著的說明,焦點跑到「打開說明」)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-menu-closes-side'],
    apply: (src) => replaceOnce(src, /const strandedIn = closingAround && !returnsElsewhere\([^\n]+ \? closingAround : null/, 'const strandedIn = closingAround'),
  },
  {
    id: 'own-trigger-grabs',
    what: '有自己觸發鈕的 Popover 被別處開的那一層一起關掉,照 Radix 預設直接還給自己的觸發鈕(0.1.0-beta.167 起就這樣:該回「更多」卻回「打開說明」)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-menu-closes-side'],
    apply: (src) => replaceOnce(src, /(if \(canTakeFocus\(trigger\) && !keptFocusRef\.current\)) yieldToOtherLayer\([^\n]+/, '$1 void 0'),
  },
  {
    id: 'opening-press-counts-as-closing',
    what: '打開這一層的那一下也當成關掉它的(選單選一項打開說明,程式再關掉說明:讓給早就收好的選單還,沒有人還)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-menu-opened-side'],
    apply: (src) => replaceOnce(src, /if \(surface && inputAtOpen\.get\(surface\) === last\) return null\n/, '\n'),
  },
  {
    id: 'pressed-child-layer-is-outside',
    what: '裡面的選單 / Popover 用滑鼠把不擋頁面的對話框、側板關掉,按的那一顆先不見了就當成按在外面、不還(0.1.0-beta.167 起就這樣:焦點掉到頁面)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-menu-closes-host'],
    apply: (src) => replaceOnce(src, /const pressedLayer = byPointer && [^\n]+/, 'const pressedLayer: Element | null = null'),
  },
  {
    id: 'stranded-trigger-by-label-only',
    what: '找困住焦點的選單是誰開的,只看選單的名字:觸發鈕自己寫了 id 就找不到,旁邊的浮層又搶(修這一條時的第一版)',
    file: 'lib/overlay-focus-return.ts',
    // F-tab-removed 連帶:右鍵選單沒有觸發鈕、只有錨點,跟分頁一起拆掉後只剩打開時記下的這一份(產品沒叫公開做法的那一格)
    // N-esc-tab-modal 連帶(BL-1450):程式打開、沒有開啟者的對話框,收起那一刻只剩這一份認得出觸發鈕
    // F-bulk-remove 連帶(BL-1474):批次動作列「⋯」選單裡刪掉勾選的列,落點從選單往回找到列,選單是誰開的也讀這一份
    expectRed: ['F-menu-closes-side', 'F-remove-same-dialog', 'F-bulk-return', 'F-tab-removed', 'F-bulk-remove', 'N-esc-tab-modal'],
    apply: (src) => replaceOnce(src, /if \(trigger\) triggerAtOpen\.set\(node, trigger\)/, ''),
  },
  {
    id: 'layer-opener-forgets-own-id-trigger',
    what: '往回找一層選單是誰開的時,不看打開那一刻記下的觸發鈕:批次動作列把自己裡面的選單按鈕記成「進來之前的那一顆」(BL-1368)',
    file: 'lib/overlay-focus-return.ts',
    // F-tab-removed 連帶:同 stranded-trigger-by-label-only,記了卻不看
    // F-bulk-remove 連帶(BL-1474):同上,從「⋯」選單裡刪掉勾選的列也靠這一份往回找
    expectRed: ['F-bulk-return', 'F-menu-closes-side', 'F-tab-removed', 'F-bulk-remove'],
    apply: (src) => replaceOnce(src, /recorded\?\.isConnected \? recorded : triggerOfLayer\(layer\)/, 'recorded?.isConnected ? recorded : (triggerByLabel(layer) ?? radixTriggerOf(layer) ?? recorded) && triggerOfLayer(layer)'),
  },
  {
    id: 'closing-layer-inert-only',
    what: '焦點困在另一層收起中的浮層裡,只認已設成 inert 的(2026-12-22 前:詳情標題列 ⋯ → 刪除,詳情先還焦點那一刻選單還沒 inert,被當成「已被接走」、焦點落 body)',
    file: 'lib/overlay-focus-return.ts',
    // F-menu-closes-host:同一個時機 ——「更多」跟說明一起收,說明先還焦點那一刻「更多」還沒 inert
    expectRed: ['F-menu-delete-parent', 'F-menu-closes-host'],
    apply: (src) => replaceOnce(src, /\? active\.closest\(CLOSING_LAYER_SELECTOR\) : null/, "? active.closest('[inert]') : null"),
  },
  {
    id: 'list-without-search-not-a-stop',
    what: '沒有搜尋框的 Command 清單不在 Tab 路上(cmdk 寫死的 tabindex=-1;2026-12-22 前)',
    file: 'components/Command/command-row-roles.ts',
    // 帶原因的停用清單、後來才有選項的清單也要這一站 → 另外兩列連帶紅
    expectRed: ['F-open-landing-list', 'F-list-one-stop', 'F-open-landing-no-option', 'F-list-stop-follows'],
    apply: (src) => replaceOnce(src, /setRovingTabIndex\(list, ownStop \? 0 : -1\)/, 'setRovingTabIndex(list, -1)'),
  },
  {
    id: 'list-stop-without-option',
    what: '沒有搜尋框的清單沒有一列可選也佔一站(2026-12-24 前)',
    file: 'components/Command/command-row-roles.ts',
    expectRed: ['F-open-landing-no-option', 'F-list-stop-follows'],
    apply: (src) => replaceOnce(src, / && !!list\.querySelector\(REACHABLE_ROW_SELECTOR\)/, ''),
  },
  {
    id: 'list-stop-explained-disabled-unreachable',
    what: '每一列都帶停用原因的清單不佔一站(鍵盤讀不到原因)',
    file: 'components/Command/command-row-roles.ts',
    expectRed: ['F-open-landing-no-option'],
    apply: (src) => replaceOnce(src, /, \[cmdk-item\]\[data-disabled-reason\]/, ''),
  },
  {
    id: 'list-stop-judged-once',
    what: '清單佔不佔一站只在掛上時判一次(搜尋框、選項、停用後來才換時不跟著換;2026-12-24 前只在清單自己重繪時判)',
    file: 'components/Command/command-row-roles.ts',
    expectRed: ['F-list-stop-follows'],
    apply: (src) => replaceOnce(src, /observer\.observe\(root, \{[^\n]*\}\)/, 'void observer'),
  },
  {
    id: 'long-list-scroller-second-stop',
    what: '沒有搜尋框的長清單外面多一站沒有名字的捲動區(2026-12-24 前)',
    file: 'components/Command/command.tsx',
    expectRed: ['F-list-one-stop'],
    apply: (src) => replaceOnce(src, / viewportTabIndex=\{isStop \? -1 : undefined\}/, ''),
  },
  {
    id: 'long-search-list-scroller-unreachable',
    what: '有搜尋框的長清單也把捲動區拿出 Tab 路(鍵盤捲不到清單)',
    file: 'components/Command/command.tsx',
    // 停用的長清單也靠捲動區這一站 → F-list-stop-follows 連帶紅
    expectRed: ['F-list-one-stop', 'F-list-stop-follows'],
    apply: (src) => replaceOnce(src, /viewportTabIndex=\{isStop \? -1 : undefined\}/, 'viewportTabIndex={-1}'),
  },
  {
    id: 'popover-no-page-guards',
    what: 'Popover 不放頁首頁尾的護欄(@radix-ui/react-popover 1.4.0 起非 modal 的樣子):焦點離開網頁,浮層留著',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-leave-page-back', 'F-leave-page-forward', 'F-leave-page-dropped', 'F-leave-page-clean'],
    apply: (src) => replaceOnce(src, /          <PageEdgeGuards \/>\n/, ''),
  },
  {
    id: 'popover-no-start-guard',
    what: '少了頁首那個護欄',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-leave-page-back', 'F-leave-page-clean'],
    apply: (src) => replaceOnce(src, /  useFocusGuards\(\)\n/, "  useFocusGuards()\n  React.useEffect(() => { document.querySelectorAll('body > [data-radix-focus-guard]')[0]?.remove() }, [])\n"),
  },
  {
    id: 'popover-no-end-guard',
    what: '少了頁尾那個護欄',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-leave-page-forward', 'F-leave-page-dropped', 'F-leave-page-clean'],
    apply: (src) => replaceOnce(src, /  useFocusGuards\(\)\n/, "  useFocusGuards()\n  React.useEffect(() => { [...document.querySelectorAll('body > [data-radix-focus-guard]')].at(-1)?.remove() }, [])\n"),
  },
  {
    id: 'popover-guards-while-closed',
    what: '沒打開的 Popover 也放護欄(每一頁多兩個隱形停點)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-leave-page-clean'],
    apply: (src) => replaceOnce(src, /  const titleId = React\.useId\(\)\n  const \[hasTitle/, '  useFocusGuards()\n  const titleId = React.useId()\n  const [hasTitle'),
  },
  {
    id: 'open-focus-no-list',
    what: '開啟落點不認沒有搜尋框的清單(落到底部按鈕)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-list'],
    apply: (src) => replaceOnce(src, /, '\[cmdk-list\]'\]/, ']'),
  },
  {
    id: 'open-focus-list-without-option',
    what: '開啟落點落在沒有一列可選的清單(每一列都停用但帶原因,清單還在 Tab 路上)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-no-option'],
    apply: (src) => replaceOnce(src, /if \(el\.hasAttribute\('cmdk-list'\) && [^\n]* continue\n/, '\n'),
  },
  {
    id: 'exit-start-focus-return-off',
    what: '收起動畫期間不提早還焦點(等內容卸載才由 Radix 還;T11 之後 2026-10-21 r1b fields N1 前的形狀;Dialog / Sheet 到 2026-10-27 都是這樣)',
    file: 'lib/overlay-focus-return.ts',
    // F-menu-delete-parent、F-menu-closes-host 2026-12-25 起不紅:等內容卸載才還時,也認得按的那一層是從這一層開出來的(closedLayerOfLastInput),焦點照樣還得到,只是晚一點
    // 三列 -dialog:確認框卸載到 Radix 還焦點之間隔一個計時器,焦點在 body;trackFocus 微任務排空時都看,快慢機器都看得到
    // F-return-loop 連帶(BL-1368):收起動畫播完才還焦點,就來不及在播完之前從 Alert 再打開同一個對話框
    // F-own-id-linked 連帶(BL-1450):收起動畫播到一半又打開時,按鈕的 aria-controls 靠同一支觀察者「收起過、又打開」那一段補對;不認收起 = 也不認又打開,Radix 寫回的那個指不到東西
    expectRed: ['N-esc-tab', 'N-esc-tab-modal', 'N-esc-tab-in-dialog', 'F-remove-table-dialog', 'F-remove-tree-dialog', 'F-move-tree-dialog', 'F-return-loop', 'F-own-id-linked', 'F-mask-middle-press'],
    apply: (src) => replaceOnce(src, /if \(closed && !handledRef\.current && node\.isConnected\) \{/, 'if (false) {'),
  },
  ...[
    ['wrap-while-fading-off', '裡層淡出期間不替外層繞圈(BL-1464 修前)', /\n {4}doc\.addEventListener\('keydown', wrapWhileFading\)/, ''],
    ['wrap-while-fading-until-removed', '只在淡出的那一層還在畫面上時繞圈(離開畫面到 Radix 把焦點圈交回外層之間沒人管)', /!fading\.size/, '![...fading].some((el) => el.isConnected)'],
    ['wrap-while-fading-never-ends', '收完了還一直替人繞圈(沒有焦點圈的角落導覽卡走不回頁面)', /\n {4}fading\.delete\(at!\)/, ''],
    ['wrap-while-fading-forward-only', '淡出期間 Shift+Tab 也往前算', /if \(event\.shiftKey\) order\.reverse\(\)/, ''],
    ['wrap-while-fading-no-select', '淡出期間繞進單行輸入框不整段反白', /if \(to instanceof HTMLInputElement\) to\.select\(\)/, ''],
    ['wrap-while-fading-select-lines', '淡出期間繞進多行輸入框也整段反白(接著打字蓋掉原本的內容)', /if \(to instanceof HTMLInputElement\) to\.select\(\)/, ';(to as HTMLInputElement).select?.()'],
    ['wrap-while-fading-modifier', '淡出期間 Ctrl+Tab 也搬焦點', /hasModifier\(event\) \|\| /, ''],
  ].map(([id, what, from, to]) => ({
    id, what, file: 'lib/overlay-focus-return.ts', expectRed: ['N-esc-tab-in-dialog'], apply: (src) => replaceOnce(src, from, to),
  })),
  {
    id: 'exit-start-trigger-unread',
    what: '程式打開、焦點不在任何一顆上的對話框,收起那一刻還不出去時不看打開時記的觸發鈕(Radix 已拿掉 aria-controls → 等收起動畫播完才還;BL-1450 修前)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['N-esc-tab-modal'],
    apply: (src) => replaceOnce(src, /if \(!trigger\) returnFocusToOpener\([^\n]+/, ''),
  },
  {
    id: 'fileviewer-exit-start-off',
    what: 'FileViewer 沒接收起那一刻的歸還(等內容卸載才還;2026-11-04 DA-esc-tab 之前的形狀,Dialog / Sheet 已在 10-27 接上)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['N-esc-tab-modal'],
    // 錨點跟著 50bce1a3 改:先取出 `const attachExitFocus = exitFocus.ref` 再在 callback 裡呼叫(check:react-hooks 的 exhaustive-deps)
    // 只拿掉關閉那一刻的還;沒走關閉、直接拿掉那一步(收到 null)留著,那一步由 direct-unmount-viewer-modal-only 守
    apply: (src) => replaceOnce(src, /attachExitFocus\(node, !isModal && leaveBeforeRemoval\)/, 'attachExitFocus(null)'),
  },
  {
    id: 'modal-exit-keeps-aria-hidden',
    what: 'modal 收起那一刻不撤這次開啟加上的 aria-hidden(焦點提早還進一塊讀屏看不到的區域;2026-10-21 沒把這支套到 Dialog / Sheet 的原因)',
    file: 'lib/overlay-focus-return.ts',
    // F-alert-return 連帶:對話框裡的 Alert 先問過一次才消失 —— 確認框收起的那一刻外層對話框還蓋著 aria-hidden,裡面每一顆都接不住,焦點停在外框、不到下一站「取消」
    expectRed: ['N-esc-tab-modal', 'F-alert-return'],
    apply: (src) => replaceOnce(src, /for \(const el of revealed\) el\.removeAttribute\('aria-hidden'\)/, 'void revealed'),
  },
  {
    id: 'button-focusable-keeps-aria-disabled-look',
    what: '可聚焦的停用保留 aria-disabled 那一組長相(滑過 / 按住釘在原本的填色;2026-10-07 前的寫法)',
    file: 'components/Button/button.tsx',
    expectRed: ['F-look'],
    apply: (src) => replaceOnce(src, /focusableDisabled \? withoutAriaDisabledLook\(ownVariantClasses\) : ownVariantClasses,/, 'ownVariantClasses,'),
  },
  {
    id: 'composer-no-removal-relay',
    what: 'AgentPanel 輸入盒附件移除後不接力焦點',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['C-composer-keyboard'],
    // 2026-10-13:附件列改用 OverflowTagList(與 Combobox 同一份可見數量測),容器 ref 改名 rowRef —— 突變錨點跟著改,拆掉的仍是同一件事
    apply: (src) => replaceOnce(src, /    focusAfterCollectionRemoval\(rowRef\.current, \{ fallback: owner\.current \}\)\n    onRemove\(attachment\)/, '    onRemove(attachment)'),
  },
  {
    id: 'dialog-shell-ring',
    what: 'DialogContent 殼不抑制焦點框(2026-11-26 前:沒有可聚焦控件時開啟落點退回殼,畫出 2px 框;產品 canary 回報 C11)',
    file: 'components/Dialog/dialog.tsx',
    expectRed: ['F-shell-ring'],
    apply: (src) => replaceOnce(src, /\n        "outline-none",\n/, '\n'),
  },
  {
    id: 'sheet-shell-ring',
    what: 'SheetContent 殼不抑制焦點框(同上,sheetVariants 基底沒有 outline-none)',
    file: 'components/Sheet/sheet.tsx',
    expectRed: ['F-shell-ring'],
    apply: (src) => replaceOnce(src, /shadow-\[var\(--elevation-200\)\] outline-none transition/, 'shadow-[var(--elevation-200)] transition'),
  },
  {
    id: 'return-focus-body-only',
    what: '還焦點時「焦點被接走」只認 body(2026-12-04 前的寫法:modal 的 FocusScope 把焦點停在對話框外框 = 被當成接走,不還)',
    file: 'lib/overlay-focus-return.ts',
    // F-opener-gone:「對話框裡的清單刪到空」(BL-1083)同樣是對話框的焦點鎖先把焦點停在外框
    expectRed: ['F-select-pick-in-dialog', 'F-opener-gone', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /if \(active && !lost && !surface\?\.contains\(active\) && !strandedIn\) \{/, 'if (active && active !== doc.body && !surface?.contains(active) && !strandedIn) {'),
  },
  {
    id: 'pressed-row-gone-is-outside',
    what: '按在哪裡只看按到的那一項現在還在不在這一層裡(選了就從清單移走的那一項已經不在 → 當成按在外面,焦點停在對話框外框)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-select-pick-in-dialog'],
    apply: (src) => replaceOnce(src, /\(\[surface, opener, target, strandedIn\]\.some\(pressedIn\)/, '((last.target instanceof Node && !!surface?.contains(last.target)) || [opener, target, strandedIn].some(pressedIn)'),
  },
  {
    id: 'return-focus-defer-parked',
    what: '焦點停在包著開啟者的外殼上時,鍵盤收起仍交給 Radix 預設(它把停上去那一下當成互動過外面,不還)',
    file: 'lib/overlay-focus-return.ts',
    // 2026-12-07(BL-233 合回點):鎖檔升到 popover / dialog 1.3.2 後這個突變一列都不紅 —— 1.3 起 Popover 把自己登記成外層 Dialog FocusScope 的分支。
    // 逐套件換發行檔量過:只換 dialog 或只換 popover 成 1.1.15 → 剛好紅這一列;只換 presence 1.1.5 / dismissable-layer 1.1.11、或點外改按下當下判 → 不紅。
    // DS 範圍 ^1.1.15 的消費端任一個停在 1.1.x 就沒有這條連結,DS 這道「停在外殼上不交給 Radix」仍有作用 → 留著,對照組在沒有連結的環境裡做
    //(同環境乾淨基準必須全綠)
    env: FOCUS_SCOPE_BRANCH_FLOOR_ENV,
    expectRed: ['F-select-pick-in-dialog'],
    apply: (src) => replaceOnce(src, /if \(!noTrigger && target === opener && !pointerInside && !parkedOnShell && !strandedIn\) return/, 'if (!noTrigger && target === opener && !pointerInside && !strandedIn) return'),
  },
  {
    id: 'open-focus-no-combobox',
    what: '開啟落點不認 DS 下拉的 role="combobox" 觸發欄位(2026-12-04 前三支浮層的選擇器只認 input / textarea / select / button;b160 審查 N9)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing'],
    apply: (src) => replaceOnce(src, /'button', '\[role="combobox"\]', /, "'button', "),
  },
  {
    id: 'open-focus-info-first',
    what: '開啟落點把說明圖示 ⓘ 當一般按鈕(BL-1450 修前):確認句後面那一顆排到頁尾按鈕前面',
    file: 'lib/focus-after-trigger.ts',
    // 看得到可以填的欄位時由「欄位優先」接住,只有兩種會紅:沒有欄位的這一列;第一個欄位是開關、標籤旁有 ⓘ 的那一格(-field-first 的 toggleFirst:開關不越過前面的控件)
    expectRed: ['F-open-landing-info-only', 'F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /    if \(kind !== 'info' && el\.matches\(OPEN_FOCUS_INFO\)\) continue\n/, ''),
  },
  {
    id: 'open-focus-info-never',
    what: '說明圖示 ⓘ 一律不算:只有它時焦點落在外框',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-info-only'],
    apply: (src) => replaceOnce(src, /if \(kind !== 'info' && el\.matches\(OPEN_FOCUS_INFO\)\) continue/, 'if (el.matches(OPEN_FOCUS_INFO)) continue'),
  },
  ...[['Dialog', 'firstFooterButton', "'\\[data-dialog-body\\]'"], ['Sheet', 'firstFooterButton', "'\\[data-sheet-body\\]'"], ['Popover', 'firstBareTarget', 'null']].map(([name, next, region]) => ({
    id: `open-focus-info-before-footer-${name.toLowerCase()}`,
    what: `${name} 的說明圖示 ⓘ 排在頁尾按鈕前面:確認句後面有 ⓘ 就停在它上面,鍵盤打開時提示自己跳出來`,
    file: `components/${name}/${name.toLowerCase()}.tsx`,
    // Popover 多紅 F-open-landing:沒有 PopoverBody 的浮出面板,欄位跟頁尾在同一步(整個浮層)找,ⓘ 排到這一步前面就也搶在欄位前面
    expectRed: name === 'Popover' ? ['F-open-landing', 'F-open-landing-info-only'] : ['F-open-landing-info-only'],
    apply: (src) => replaceOnce(src, new RegExp(`\\?\\? (${next}) \\?\\? (firstOpenFocusTarget\\(content, ${region}, 'info'\\))`), '?? $2 ?? $1'),
  })),
  {
    id: 'open-focus-ignores-consumer-dialog',
    what: 'Dialog 不管產品有沒有自己指定落點,一律搬到預設那一欄',
    file: 'components/Dialog/dialog.tsx',
    expectRed: ['F-open-landing-own'],
    apply: (src) => replaceOnce(src, /    if \(e\.defaultPrevented\) return\n    e\.preventDefault\(\)\n/, '    e.preventDefault()\n'),
  },
  {
    id: 'open-focus-ignores-consumer-sheet',
    what: 'Sheet 不管產品有沒有自己指定落點,一律搬到預設那一欄',
    file: 'components/Sheet/sheet.tsx',
    expectRed: ['F-open-landing-own'],
    apply: (src) => replaceOnce(src, /if \(!e\.defaultPrevented\) handleSheetOpenAutoFocus\(e\)/, 'handleSheetOpenAutoFocus(e)'),
  },
  {
    id: 'open-focus-popover-replaced',
    what: 'Popover 的產品接了 onOpenAutoFocus 就整個取代預設(BL-1450 修前):沒擋預設的落到 Radix 預設 = 右上 ×',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-open-landing-own'],
    apply: (src) => replaceOnce(src, /if \(!e\.defaultPrevented\) handlePopoverOpenAutoFocus\(e\)/, 'if (!onOpenAutoFocus) handlePopoverOpenAutoFocus(e)'),
  },
  {
    id: 'open-focus-no-slider',
    what: '開啟落點不認 role="slider"(BL-1450 修前):第一欄是評分或滑桿時跳到第二欄',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-fields'],
    apply: (src) => replaceOnce(src, /'\[role="slider"\]', /, ''),
  },
  {
    id: 'open-focus-no-dropzone',
    what: '開啟落點不認上傳拖放區(BL-1450 修前):第一欄是附件時跳到第二欄',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-fields'],
    apply: (src) => replaceOnce(src, /'\[data-file-upload-owner\]', /, ''),
  },
  {
    id: 'open-focus-any-role-button',
    what: '開啟落點把所有 role="button" 都算進來:表單上面可點的步驟搶走焦點',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-fields'],
    apply: (src) => replaceOnce(replaceOnce(src, /'\[data-file-upload-owner\]', /, `'[role="button"]', `), /,\[data-file-upload-owner\],/, `,[role="button"],`),
  },
  {
    id: 'open-focus-button-before-field',
    what: '開啟落點照文件順序拿第一個控件、不讓可以填的欄位優先:欄位前面先有一顆「重試」就停在它,打字進不了欄位',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /if \(kind !== 'control'\) return stop/, 'return stop'),
  },
  {
    id: 'open-focus-field-below-fold',
    what: '可以填的欄位不看打開當下看不看得到:很下面的欄位也搶,焦點落到畫面外',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, / && seenOnOpen\(stop\)/, ''),
  },
  ...[['readonly', '唯讀的欄位', `\\[readonly\\],\\[aria-readonly="true"\\],`], ['table-row', '表格列裡的欄位', `,\\[role="row"\\],tr`]].map(([id, what, pattern]) => ({
    id: `open-focus-fills-${id}`,
    what: `開啟落點把${what}當成可以填的欄位,搶在前面的按鈕之前`,
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, new RegExp(pattern), ''),
  })),
  ...[['inline-edit', '還在檢視樣子的就地編輯', `\\[data-editable\\] > button,`], ['link-view', '已經有值的連結欄', `\\[data-field-mode="edit"\\]:not\\(\\[data-field-orientation\\]\\) button,`], ['in-field', '放在 Field 裡的按鈕', `,\\[data-field-slot="control"\\] \\*`]].map(([id, what, pattern]) => ({
    id: `open-focus-skips-${id}`,
    what: `開啟落點不把${what}當成可以填的欄位:停在它前面的按鈕,或跳過它停到更後面的欄位`,
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, new RegExp(pattern), ''),
  })),
  {
    id: 'held-key-lands-inside',
    what: '按住 Enter / 空白鍵打開浮層,重複的按鍵照樣落在裡面第一個控件(BL-1450 修前):文字框多出空行、選單選到第一項又關又開',
    file: 'lib/overlay-portal.tsx',
    // 接點拔掉 = 開與關兩半都沒人擋
    expectRed: ['F-open-held-key', 'F-close-held-key'],
    apply: (src) => replaceOnce(src, /useComposedRefs\(ref, layerRef\)/, 'useComposedRefs(ref, undefined)'),
  },
  {
    id: 'held-key-submenu-unguarded',
    what: '子選單不經傳送門,忘了自己擋:在「移到」上按住 Enter,子選單一開就選了第一項',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    expectRed: ['F-open-held-key'],
    apply: (src) => replaceOnce(src, /\n {4}ignoreHeldPress\(node\)[^\n]*/, ''),
  },
  {
    id: 'held-key-field-search',
    what: '只看焦點在不在浮層裡:搜尋框在欄位裡的下拉,焦點留在欄位,按住 Enter 打開就選了第一項',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-open-held-key'],
    apply: (src) => replaceOnce(src, /target\.closest\('\[aria-controls\]'\)\?\.getAttribute\('aria-controls'\)/, 'undefined'),
  },
  {
    id: 'held-key-never-released',
    what: '放開之後還在擋:文字框裡按住 Enter 只換得了一行',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-open-held-key'],
    apply: (src) => replaceOnce(src, /ref\.openThen = isOpen\n/, 'ref.openThen = false\n'),
  },
  {
    id: 'held-key-same-node',
    what: '只把新掛上的層當成這次打開的:收起動畫還沒播完就按住 Enter 再打開,沿用同一個節點,重複的按鍵落在裡面第一個控件',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-open-held-key'],
    apply: (src) => replaceOnce(src, /ref\.openThen = isOpen\n/, 'ref.openThen = true\n'),
  },
  {
    id: 'held-key-listens-per-layer',
    what: '每一層浮層各掛一組按鍵監聽:只用滑鼠的人滑過提示、開關浮層,監聽一直累積、抓著已經拿掉的浮層',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-held-key-listeners'],
    apply: (src) => replaceOnce(src, /layers\.push\(new WeakRef\(layer\)\)/, "$&\n  window.addEventListener('keydown', (event) => onKeyDown(event), true)"),
  },
  {
    id: 'held-key-forgets-node',
    what: '同一個節點再登記一次就換一筆紀錄:文字框裡按住 Enter、途中整塊重新載入(外面包 Suspense),認不出按下那一刻它已經開著,換行就停住',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-open-held-key'],
    apply: (src) => replaceOnce(src, /if \(!layers\.some\(\(ref\) => ref\.deref\(\) === layer\)\) /, ''),
  },
  {
    id: 'reload-forgets-opener',
    what: '內容放回來、再派一次打開時,把記著的開啟者蓋成空的(BL-1450 修前)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-reload-return'],
    apply: (src) => replaceOnce(src, /if \(chain\.some\(\(\{ el \}\) => el\)\) (?=layerOpeners)/, ''),
  },
  {
    id: 'reload-closes-popover',
    what: '內容放回來時,把 Radix 補派的那一次卸載當成關閉:焦點被推去打開它的按鈕,小面板自己關掉',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-reload-return'],
    apply: (src) => replaceOnce(src, /if \(at\?\.dataset\.state === 'open' && at\.checkVisibility\?\.\(\)\) return event\.preventDefault\(\)/, 'void at'),
  },
  {
    id: 'held-key-reopens',
    what: '只擋打開那一半:在 × 上按住 Enter,關掉後焦點回到按鈕,重複的按鍵又把對話框打開(BL-1450 修前)',
    file: 'lib/overlay-held-key.ts',
    expectRed: ['F-close-held-key'],
    apply: (src) => replaceOnce(src, /\(ref\.pressed && !isOpen\) \|\| /, ''),
  },
  {
    id: 'own-id-popover-unlinked',
    what: '內容掛上時不對:裡面的欄位自己寫了 autoFocus 時 Radix 不派發開啟落點,按鈕還是指到 Radix 產的 id',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-own-id-linked'],
    apply: (src) => replaceOnce(src, /\n {4}if \(node\) pointAtContent\([^\n]*/, ''),
  },
  {
    id: 'own-id-popover-reopen',
    what: '只在內容掛上時對一次:收起到一半又打開(沿用同一個節點),Radix 把按鈕寫回它自己產的 id',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-own-id-linked'],
    apply: (src) => replaceOnce(src, /\n {4}pointAtContent\(triggerNodeRef\?\.current, e\.currentTarget[^\n]*/, ''),
  },
  {
    id: 'own-id-menu-unlinked',
    what: '選單的內容帶產品自己的 id:按鈕指不到它(BL-1450 修前)',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['F-own-id-linked', 'F-own-id-focus'],
    apply: (src) => replaceOnce(src, /\n {6}if \(node\) pointAtContent\([^\n]*/, ''),
  },
  {
    id: 'own-id-tabs-unlinked',
    what: '分頁的內容帶產品自己的 id:分頁指不到它,那一頁被停用時不知道焦點在裡面(BL-1450 修前)',
    file: 'components/Tabs/tabs.tsx',
    expectRed: ['F-own-id-linked', 'F-own-id-focus'],
    apply: (src) => replaceOnce(src, /registry\?\.registerPanel\(value, contentRef\.current\)/, 'void registry'),
  },
  {
    id: 'own-id-overrides-product',
    what: '不看是誰寫的,一律換成內容的 id:產品自己指到浮層裡的清單被蓋掉',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-own-id-linked'],
    apply: (src) => replaceOnce(src, / \|\| !\(id\.startsWith\('radix-'\) \|\| pointedTo\.get\(trigger\) === id\)/, ''),
  },
  {
    id: 'own-id-overrides-late-list',
    what: '用「現在指不指得到」判要不要換:產品指到的清單載入完才出現,一打開就被換掉',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-own-id-linked'],
    apply: (src) => replaceOnce(src, /!\(id\.startsWith\('radix-'\) \|\| pointedTo\.get\(trigger\) === id\)/, '!!content.ownerDocument.getElementById(id)'),
  },
  {
    id: 'own-id-forgets-own',
    what: '只認 Radix 產的,不記得自己寫過:分頁內容的 id 後來換了,分頁還指著舊的',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-own-id-linked'],
    apply: (src) => replaceOnce(src, /\(id\.startsWith\('radix-'\) \|\| pointedTo\.get\(trigger\) === id\)/, "id.startsWith('radix-')"),
  },
  {
    id: 'open-focus-toggle-jumps',
    what: '第一個欄位是開關、標籤鈕時也越過前面的按鈕(它本來就不能打字,越過去沒有好處)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /return stop\.matches\(TOGGLES\) \? first \?\? stop : stop/, 'return stop'),
  },
  {
    id: 'open-focus-popover-lands-once',
    what: 'Popover 只在打開那一刻挑一次落點:那時高度上限還沒算出來,之後被切掉的欄位也算看得到',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /const wait = !!first && target !== first/, 'const wait = false'),
  },
  {
    id: 'open-focus-popover-leaves-field',
    what: 'Popover 先停在欄位、定位完再搬走:那個欄位收到「離開」,一打開就報必填',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(replaceOnce(src, /focusWithoutTooltip\(wait \? content : target,/, 'focusWithoutTooltip(target,'), /activeElement === content\) focusWithoutTooltip\(pick/, 'activeElement === target) focusWithoutTooltip(pick'),
  },
  {
    id: 'open-focus-pager-counts',
    what: '分頁列的每頁筆數也當成要填的欄位:表格加分頁列的對話框一打開就停在最下面',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /,tr,nav,/, ',tr,'),
  },
  {
    id: 'open-focus-segment-counts',
    what: '沒放在 Field 裡的分段按鈕(圖表的長條 / 折線)也當成要填的欄位,越過前面的按鈕',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /\[role="radio(?:"\]|group"\] )\[data-state\$="checked"\]/, '[role="radio"]'),
  },
  {
    id: 'open-focus-toolbar-counts',
    what: '工具列的排序下拉也當成要填的欄位,越過前面的按鈕',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-field-first'],
    apply: (src) => replaceOnce(src, /,nav,\[data-toolbar\] [^']*'/, ",nav'"),
  },
  {
    id: 'open-focus-tooltip-pops',
    what: '開啟落點是有提示的圖示鈕時,提示自己跳出來(BL-1450 修前):蓋住浮層、要按兩次 Esc',
    file: 'components/Tooltip/tooltip.tsx',
    expectRed: ['F-open-landing-quiet'],
    apply: (src) => replaceOnce(src, /const mark = \(event: FocusEvent\) => \{ hoverFocusEvents\.add\(event\) \}/, 'const mark = (event: FocusEvent) => { void event }'),
  },
  {
    id: 'attr-value-needs-css-object',
    what: '放進屬性選擇器的 id 只靠 CSS.escape(修前):沒有 `CSS` 的環境一打開浮層、一滑過表格就報錯',
    file: 'lib/attr-value.ts',
    expectRed: ['F-open-no-css-object', 'F-table-no-css-object'],
    apply: (src) => replaceOnce(src, /`\$\{value\}`\.replace\(.+/, 'CSS.escape(value)'),
  },
  {
    id: 'attr-value-eats-newline',
    what: '換行前面只加反斜線:CSS 把兩個字一起吃掉,帶換行的欄對到隔壁那一欄',
    file: 'lib/attr-value.ts',
    expectRed: ['F-table-no-css-object'],
    apply: (src) => replaceOnce(src, /\(c\) => .+/, () => "'\\\\$&')"),
  },
  {
    id: 'open-focus-no-tabbable-filter',
    what: '開啟落點不看「此刻在不在 Tab 路上」(type=hidden / tabindex=-1 / 隱藏也收;修前的選擇器只排除 disabled)',
    file: 'lib/focus-after-trigger.ts',
    // 不看 Tab 路 → roving 群組的第一項(tabindex=-1、沒選中)、頁尾只藏起來佔位的第一顆按鈕都直接被選。
    // F-open-landing 不會紅(2026-12-27):type=hidden 還有「打開當下看得到」(seenOnOpen)那一關擋、鏡像輸入框由 aria-hidden 擋;兩關一起拿掉才紅
    expectRed: ['F-open-landing-footer', 'F-open-landing-roving'],
    apply: (src) => replaceOnce(src, /const stop = isTabbableElement\(el\) \? el : compositeTabStopOf\(el\)/, 'const stop = el'),
  },
  {
    id: 'open-focus-roving-skipped',
    what: '開啟落點不認 roving 複合元件(RadioGroup / SegmentedControl / Tabs 每一項 tabindex=-1 → 整組跳過;4bb42b4c1 的寫法,b160 misc 規格核對 M1)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-open-landing-roving'],
    apply: (src) => replaceOnce(src, /isTabbableElement\(el\) \? el : compositeTabStopOf\(el\)/, 'isTabbableElement(el) ? el : null'),
  },
  {
    id: 'open-focus-roving-first-item',
    what: '開啟落點認得 roving 群組,但落第一項、不看選中的那一項(4bb42b4c1 前自寫選擇器的落點)',
    file: 'lib/roving-list-keyboard.ts',
    expectRed: ['F-open-landing-roving'],
    apply: (src) => replaceOnce(src, /isCurrent: \(item\) => states\.get\(item\)\?\.selected === true,/, ''),
  },
  {
    id: 'dialog-open-landing-own-selector',
    what: 'DialogContent 開啟落點退回自寫選擇器、不經 firstOpenFocusTarget(2026-12-04 前的寫法)',
    file: 'components/Dialog/dialog.tsx',
    // 連帶紅的每一列都是自寫選擇器少認的一種(2026-12-27 整族逐列量過):第一顆 button = roving 群組沒選中的那一項 → -roving;不認評分、滑桿、拖放區 → -fields;
    // 不讓欄位優先 → -field-first;ⓘ 也是 button → -info-only;不認清單 → -list。-roving、-fields 只有 Dialog 的格
    expectRed: ['F-open-landing', 'F-open-landing-roving', 'F-open-landing-fields', 'F-open-landing-field-first', 'F-open-landing-info-only', 'F-open-landing-list'],
    apply: (src) => replaceOnce(src, /firstOpenFocusTarget\(content, '\[data-dialog-body\]'\)/,
      `content.querySelector('[data-dialog-body] input:not([disabled]),[data-dialog-body] textarea:not([disabled]),[data-dialog-body] select:not([disabled]),[data-dialog-body] button:not([disabled]):not([aria-disabled="true"]):not([data-dismiss])')`),
  },
  {
    id: 'sheet-open-landing-own-selector',
    what: 'SheetContent 開啟落點退回自寫選擇器(同上)',
    file: 'components/Sheet/sheet.tsx',
    // 同 dialog-open-landing-own-selector 那幾種(少認欄位優先、ⓘ、清單)
    expectRed: ['F-open-landing', 'F-open-landing-field-first', 'F-open-landing-info-only', 'F-open-landing-list'],
    apply: (src) => replaceOnce(src, /firstOpenFocusTarget\(content, '\[data-sheet-body\]'\)/,
      `content.querySelector('[data-sheet-body] input:not([disabled]),[data-sheet-body] textarea:not([disabled]),[data-sheet-body] select:not([disabled]),[data-sheet-body] button:not([disabled]):not([aria-disabled="true"]):not([data-dismiss])')`),
  },
  {
    id: 'popover-open-landing-own-selector',
    what: 'PopoverContent 開啟落點(沒有 PopoverBody 的那一步)退回自寫選擇器(同上)',
    file: 'components/Popover/popover.tsx',
    // body 裡只有 ⓘ 時 body 那一步落空、輪到這一步,自寫選擇器把 ⓘ 當成 button → -info-only
    expectRed: ['F-open-landing', 'F-open-landing-info-only'],
    apply: (src) => replaceOnce(src, /firstOpenFocusTarget\(content, null\)/,
      `content.querySelector('input:not([disabled]),textarea:not([disabled]),select:not([disabled]),button:not([disabled]):not([aria-disabled="true"]):not([data-dismiss])')`),
  },
  {
    id: 'popover-body-landing-own-selector',
    what: 'PopoverContent 開啟落點有 PopoverBody 的那一步退回自寫選擇器(同上)',
    file: 'components/Popover/popover.tsx',
    // 同 dialog-open-landing-own-selector:少認欄位優先、ⓘ
    expectRed: ['F-open-landing', 'F-open-landing-field-first', 'F-open-landing-info-only'],
    apply: (src) => replaceOnce(src, /firstOpenFocusTarget\(content, '\[data-popover-body\]'\)/,
      `content.querySelector('[data-popover-body] input:not([disabled]),[data-popover-body] textarea:not([disabled]),[data-popover-body] select:not([disabled]),[data-popover-body] button:not([disabled]):not([aria-disabled="true"]):not([data-dismiss])')`),
  },
  ...['dialog', 'sheet'].map((kind) => ({
    id: `${kind}-footer-landing-own-selector`,
    what: `${kind === 'dialog' ? 'DialogContent' : 'SheetContent'} 開啟落點的頁尾那一步退回自寫選擇器(藏起來佔位的按鈕也選)`,
    file: kind === 'dialog' ? 'components/Dialog/dialog.tsx' : 'components/Sheet/sheet.tsx',
    expectRed: ['F-open-landing-footer'],
    apply: (src) => replaceOnce(src, new RegExp(`firstOpenFocusTarget\\(content, '\\[data-${kind}-footer\\]', 'button'\\)`),
      `content.querySelector('[data-${kind}-footer] button:not([disabled]):not([aria-disabled="true"])')`),
  })),
  {
    id: 'virtual-ends-unpinned',
    what: 'virtualScroll:頭尾不釘在 DOM 裡(End / Home 只走到畫出來的最後 / 第一列)',
    file: 'lib/windowed-rows.tsx',
    // 總高由釘住的最後一列撐出來:尾端不釘 → 清單在最後畫出來的那一列就結束,捲動總高跟著短,連帶紅 V-virtual-scroll;
    // 50 筆變 80 筆那一刻也不夠長、捲不到原來那一筆 → V-virtual-grown
    expectRed: ['V-virtual-keys', 'V-virtual-scroll', 'V-virtual-grown'],
    apply: (src) => replaceOnce(replaceOnce(src, /\{ add\(i\); add\(count - 1 - i\) \}/, '{}'), /  add\(nextReachable\(count, 0, 1, unreachable\)\)\n  add\(nextReachable\(count, count - 1, -1, unreachable\)\)\n/, ''),
  },
  {
    id: 'virtual-typeahead-drawn-only',
    what: 'virtualScroll 的選單:打字只在畫出來的列裡找(Radix 原本的樣子)',
    file: 'components/DropdownMenu/dropdown-menu-rows.tsx',
    expectRed: ['V-virtual-typeahead'],
    apply: (src) => replaceOnce(src, /if \(match\) flushSync\(\(\) => match\.run\.draw\(match\.index\)\)/, 'void match'),
  },
  {
    id: 'virtual-typeahead-next-rows',
    what: 'virtualScroll 的選單:「有哪些列」在重畫當下就換,資料換到一半時打字拿還沒換上的那一份去對畫面上的列號,跳不過去',
    file: 'components/DropdownMenu/dropdown-menu-rows.tsx',
    expectRed: ['V-virtual-typeahead'],
    apply: (src) => replaceOnce(src, /const rowsRef = useLatest\(rows\)/, 'const rowsRef = React.useRef(rows)\n  rowsRef.current = rows'),
  },
  {
    id: 'virtual-place-next-rows',
    what: 'virtualScroll:畫哪幾筆、各在哪裡在重畫當下就換,資料換到一半時一捲動就拿還沒換上的那一份去算,清單跳走',
    file: 'lib/windowed-rows.tsx',
    expectRed: ['V-virtual-place'],
    apply: (src) => replaceOnce(src, /React\.useInsertionEffect\(\(\) => \{ latest\.current = now \}\)/, 'latest.current = now'),
  },
  {
    id: 'virtual-scroll-not-followed',
    what: 'virtualScroll:捲動時不補畫(捲到哪裡都是空白)',
    file: 'lib/windowed-rows.tsx',
    // 看到的是哪幾筆是捲動時記的:不聽捲動就記不到,資料變動後補不回去,連帶紅 V-virtual-place、V-virtual-moved、V-virtual-grown
    expectRed: ['V-virtual-scroll', 'V-virtual-place', 'V-virtual-moved', 'V-virtual-grown'],
    apply: (src) => replaceOnce(src, /viewport\.addEventListener\('scroll', onScroll, \{ passive: true \}\)/, 'void onScroll'),
  },
  {
    id: 'virtual-position-missing',
    what: 'virtualScroll:列不標第幾項、共幾項(讀屏念成只有畫出來的那幾項)',
    file: 'lib/windowed-rows.tsx',
    expectRed: ['V-virtual-position'],
    apply: (src) => replaceOnce(src, /, 'aria-posinset': position\.posInSet, 'aria-setsize': position\.setSize \}/, ' }'),
  },
  {
    id: 'virtual-place-not-kept',
    what: 'virtualScroll:資料變動後不把捲動位置補回去(看到的內容換成別筆;2026-12-26 前)',
    file: 'lib/windowed-rows.tsx',
    expectRed: ['V-virtual-place', 'V-virtual-moved', 'V-virtual-grown'],
    apply: (src) => replaceOnce(src, /if \(Math\.abs\(shift\) >= 1\) \{/, 'if (false) {'),
  },
  {
    id: 'virtual-place-follows-first',
    what: 'virtualScroll:只認看到的第一筆(它被移到最後,畫面就跟著跳到底)',
    file: 'lib/windowed-rows.tsx',
    expectRed: ['V-virtual-moved'],
    apply: (src) => replaceOnce(src, /if \(was === undefined\) continue/, 'if (was === undefined || was > Math.min(...seen.current.values())) continue'),
  },
  {
    id: 'virtual-place-all-drawn-skipped',
    what: 'virtualScroll:全部都畫的那幾次不記看得到哪幾筆(剛好多到只畫看得到的,看到的內容就換成別筆)',
    file: 'lib/windowed-rows.tsx',
    expectRed: ['V-virtual-grown'],
    apply: (src) => replaceOnce(src, /if \(scrolledTo\.current > 0 && top >= 0/, 'if (!all && scrolledTo.current > 0 && top >= 0'),
  },
  {
    id: 'virtual-focus-by-index',
    what: 'virtualScroll:記焦點在第幾列、不記哪一筆(前面多出幾筆就把焦點那一列移出 DOM;2026-12-25 前)',
    file: 'lib/windowed-rows.tsx',
    // 焦點那一列被移出頁面之後,焦點接到下一項、捲過去,所以量位置的三列也紅
    expectRed: ['V-virtual-data', 'V-virtual-place', 'V-virtual-moved', 'V-virtual-grown'],
    apply: (src) => replaceOnce(replaceOnce(src, /setFocusedKey\(rowKey\((Number\(row\.dataset\.windowedRow\))\)\)/, 'setFocusedKey($1)'), /activeIndex \?\? indexOfKey\(count, rowKey, focusedKey\)/, 'activeIndex ?? Number(focusedKey ?? -1)'),
  },
  {
    id: 'folded-tag-focus-dropped',
    what: '標籤收進「+N」時不交焦點(2026-12-25 前)',
    file: 'components/OverflowIndicator/overflow-tag-list.tsx',
    expectRed: ['F-folded-tag'],
    apply: (src) => replaceOnce(src, /list\.setAttribute\(FOLDED_FOCUS_ATTR, ''\)/, 'void 0'),
  },
  {
    id: 'unfolded-tag-focus-dropped',
    what: '標籤的「+N」不見了時不交焦點(BL-1223 修前)',
    file: 'components/OverflowIndicator/overflow-tag-list.tsx',
    expectRed: ['F-unfolded-tag', 'F-unfolded-off', 'F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /else if \(back >= 0\) list\.setAttribute\(FOLDED_FOCUS_ATTR, `\$\{back\}`\)/, ''),
  },
  {
    id: 'unfolded-focus-on-tag',
    what: '「+N」不見了,焦點交給標籤本身(剛放回來時還記成截斷、重量完停點就拿掉)',
    file: 'components/OverflowIndicator/overflow-tag-list.tsx',
    // F-unfolded-tag、F-unfolded-off 不連帶(BL-1373 起):那兩列的標籤從頭就放得下,不再被記成截斷,放回來沒有停點可以停錯
    expectRed: ['F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /:not\(\[data-tag-root\]\)/, ''),
  },
  {
    id: 'unfolded-off-focus-dropped',
    what: '停用的欄位停不住焦點時,不交給下一站(修前掉到 body)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-fold-accordion', 'F-unfolded-off', 'F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /part\.closest<HTMLElement>\('\[tabindex="0"\]'\) \?\? .*/, `part.closest<HTMLElement>('[tabindex="0"]')`),
  },
  {
    id: 'unfolded-off-no-previous',
    what: '停用的欄位後面沒有下一站時,不回上一站',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-unfolded-off', 'F-unfolded-rows'],
    apply: (src) => replaceOnce(src, / \?\? tabStopFromTrigger\(part, true, skip\)/, ''),
  },
  {
    id: 'unfolded-row-to-next-row',
    what: '只能看的表格格「+N」不見了,焦點不留在這一格、往後找下一站(BL-1298 修前)',
    file: 'components/OverflowIndicator/overflow-tag-list.tsx',
    expectRed: ['F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /stop \?\? held \?\? focusTargetOutside/, 'stop ?? focusTargetOutside'),
  },
  {
    id: 'unfolded-next-stale-tag',
    what: '找下一站、上一站時認了隔壁欄位剛放回來、正要拿掉停點的標籤(BL-1298 修前)',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-unfolded-rows'],
    apply: (src) => replaceOnce(src, / \|\| fitsNow\(el\.querySelector\([^\n]*\)\)$/m, ''),
  },
  {
    id: 'unfolded-next-skips-own-stop',
    what: '找下一站、上一站時連標籤列外面、產品自己設了停點的標籤也略過',
    file: 'lib/focus-after-trigger.ts',
    expectRed: ['F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /\[data-overflow-list\] :scope/, ':scope'),
  },
  {
    id: 'untruncated-tag-focus-dropped',
    what: '截斷的標籤握著焦點、變寬到放得下就拿掉停點(BL-1223 修前:焦點掉到 body)',
    file: 'components/Tag/tag.tsx',
    expectRed: ['F-tag-untruncated', 'F-unfolded-rows'],
    apply: (src) => replaceOnce(src, /ownRef\.current && ownRef\.current === document\.activeElement \? -1 : undefined/, 'undefined'),
  },
  {
    id: 'tag-watches-its-frame',
    what: '標籤判截斷時看外框的寬,不看放字的那一格(2026-12-26 修前)',
    file: 'components/Tag/tag.tsx',
    expectRed: ['F-tag-late-remove'],
    apply: (src) => replaceOnce(
      replaceOnce(replaceOnce(src, /<span ref=\{textRef\} data-tag-text/, '<span data-tag-text'), /measure: \(textSpan\) => (\(isLaidOut\(textSpan\) \? .+ : undefined\))/, "measure: (frame) => { const textSpan = frame.querySelector('[data-tag-text]'); return $1 }"),
      /\(ownRef, forwardedRef\)/, '(ownRef, textRef, forwardedRef)',
    ),
  },
  {
    id: 'read-watches-its-frame',
    what: 'InlineEdit 判檢視的字有沒有截斷時只看外框的寬,不看裡面放字的那幾格(2026-12-26 修前)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['F-read-late-icon'],
    apply: (src) => replaceOnce(src, /\n {4}watch: watchTruncateInside,/, ''),
  },
  {
    id: 'read-tip-from-render',
    what: 'InlineEdit 的提示內容在畫的當下讀(2026-12-26 修前:換值讀到上一個、從編輯回來是空的)',
    file: 'components/InlineEdit/inline-edit.tsx',
    // 按 Esc 離開編輯後鍵盤停在檢視鈕上,提示一樣是空的(2026-12-26 實跑)
    expectRed: ['F-read-keyboard', 'F-read-tip-text'],
    apply: (src) => replaceOnce(src, /<DelegatedText view=\{delegatedViewRef\} \/>/, 'delegatedViewRef.current?.textContent'),
  },
  {
    id: 'read-keyboard-no-tip',
    what: 'InlineEdit 的字放不下,鍵盤停到它時不出全文(BL-1324 修前:焦點在裡面的檢視鈕,提示只認觸發點自己的焦點)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['F-read-keyboard'],
    apply: (src) => replaceOnce(src, / onFocus=\{\(event\) => \{ if \(event\.target === readButtonRef\.current\) markFocusWithin\(event\) \}\}/, ''),
  },
  {
    id: 'read-keyboard-every-stop',
    what: 'InlineEdit 的全文提示對值裡面任何一站都開(停到頭像時跟名片一起跳出來)',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['F-read-keyboard'],
    apply: (src) => replaceOnce(src, /if \(event\.target === readButtonRef\.current\) markFocusWithin/, 'markFocusWithin'),
  },
  {
    id: 'overflow-menu-focus-dropped',
    what: '分頁、膠囊的「⌄」不見了時不交焦點(BL-1223 修前)',
    file: 'patterns/horizontal-overflow/horizontal-overflow.tsx',
    expectRed: ['F-unfolded-menu'],
    apply: (src) => replaceOnce(src, /(const buttonRef = React\.useRef<HTMLButtonElement>\(null\)\n)  useFocusRelay\(buttonRef\)\n(  return \(\n    <Button\n      ref=\{useComposedRefs)/, '$1$2'),
  },
  {
    id: 'folded-avatar-focus-dropped',
    what: '唯讀的頭像收進「+N」時不交焦點(2026-12-25 前)',
    file: 'components/PeoplePicker/person-display.tsx',
    expectRed: ['F-folded-tag', 'F-unfolded-tag', 'F-unfolded-off'],
    apply: (src) => replaceOnce(src, /heldFocus\.current = !el\.contains\(active\)[^\n]*/, 'heldFocus.current = null'),
  },
  {
    id: 'unfolded-avatar-to-last',
    what: '唯讀的頭像「+N」不見了,焦點交給最後一個、不是放回來的第一個(BL-1223 修前)',
    file: 'components/PeoplePicker/person-display.tsx',
    expectRed: ['F-unfolded-tag'],
    apply: (src) => replaceOnce(src, /stops\[held\] \?\? /, ''),
  },
  {
    id: 'month-nav-inline',
    what: 'DateGrid 的 ‹ › 寫在 render 裡(每次重畫都卸載重建,焦點掉到 body;2026-12-22 前)',
    file: 'components/DateGrid/date-grid.tsx',
    expectRed: ['F-month-nav'],
    apply: (src) => replaceOnce(src, /NextMonthButton: NextMonthNavButton,/, 'NextMonthButton: (p) => <NextMonthNavButton {...p} />,'),
  },
  {
    id: 'month-nav-container-inline',
    what: 'DateGrid 單月的 ‹ › 容器寫在 render 裡(容器重建,裡面的按鈕跟著重建;2026-12-22 前)',
    file: 'components/DateGrid/date-grid.tsx',
    expectRed: ['F-month-nav'],
    apply: (src) => replaceOnce(src, /Nav: MonthNav,/, 'Nav: (p) => <MonthNav {...p} />,'),
  },
  {
    id: 'select-opens-on-cmdk-root',
    what: '不可打字的選單打開時焦點放在 cmdk 殼(反白 id 寫在清單上,讀屏念不出;2026-12-22 前)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['F-list-active'],
    apply: (src) => replaceOnce(src, /content\.querySelector<HTMLElement>\('\[cmdk-list\]'\) \?\? /, ''),
  },
  {
    id: 'select-search-untrimmed',
    what: '選值清單的搜尋不去頭尾空白',
    file: 'components/SelectMenu/select-menu-search.ts',
    expectRed: ['V-search-trim'],
    apply: (src) => replaceOnce(replaceOnce(src, /const query = search\.trim\(\)\.toLowerCase\(\)/, 'const query = search.toLowerCase()'), /const query = search\.trim\(\)/, 'const query = search'),
  },
  {
    id: 'select-search-ranks',
    what: '選值清單打字時把比較像的往前排(2026-12-24 前交給 cmdk 依分數重排),清空後有還原',
    file: 'components/SelectMenu/select-menu-search.ts',
    expectRed: ['V-search-order'],
    apply: (src) => replaceOnce(src, /return options\.filter\((.*)\)\n/, (_, keep) => `return options.filter(${keep}).sort((a, b) => a.label.length - b.label.length)\n`),
  },
  {
    id: 'select-search-not-restored',
    what: '選值清單打字時順序對,清空後沒有還原(停在上一次篩剩的那幾項)',
    file: 'components/SelectMenu/select-menu-search.ts',
    expectRed: ['V-search-order'],
    apply: (src) => 'const lastFound = new WeakMap<object, SelectMenuOption[]>()\n' + replaceOnce(
      replaceOnce(src, /if \(query === ''\) return options/, "if (query === '') return lastFound.get(options) ?? options"),
      /return options\.filter\((.*)\)\n/, (_, keep) => `const found = options.filter(${keep}); lastFound.set(options, found); return found\n`),
  },
  {
    id: 'command-search-untrimmed',
    what: 'Command 的搜尋不去頭尾空白(cmdk 原樣;2026-12-22 前)',
    file: 'components/Command/command-search.tsx',
    expectRed: ['V-command-trim'],
    apply: (src) => replaceOnce(src, /const query = search\.trim\(\)/, 'const query = search'),
  },
  {
    id: 'command-order-stays',
    what: 'Command 的搜尋字清空後清單不回到原本的順序(cmdk 原樣;2026-12-22 前)',
    file: 'components/Command/command-search.tsx',
    expectRed: ['V-command-order'],
    apply: (src) => replaceOnce(src, /idle && sorts \? last\.round \+ 1 : last\.round/, 'last.round'),
  },
  {
    id: 'command-group-order-stays',
    what: 'Command 的搜尋字清空後,群組回到原位、群組裡面的列沒有',
    file: 'components/Command/command.tsx',
    expectRed: ['V-command-order'],
    apply: (src) => replaceOnce(src, /<CommandOrderedContent>\{children\}<\/CommandOrderedContent>(\s*<\/CommandPrimitive\.Group>)/, '{children}$1'),
  },
  {
    id: 'command-order-remounts',
    what: 'Command 的搜尋字清空後用重掛的方式還原順序(2026-12-24 前:列裡的鈕換成新的一顆,焦點掉到頁面外)',
    file: 'components/Command/command-search.tsx',
    expectRed: ['V-command-row'],
    apply: (src) => replaceOnce(src, /<React\.Fragment key="content">/, '<React.Fragment key={"content" + last.round}>'),
  },
  {
    id: 'command-empty-clipped',
    what: '指令面板 0 筆時放的內容比外框高就被切掉、捲不到(2026-12-24 前)',
    file: 'components/Command/command.tsx',
    expectRed: ['V-command-empty'],
    apply: (src) => replaceOnce(src, /<ScrollArea fillX className="min-h-0">(<MenuGroup>\{children\}<\/MenuGroup>)<\/ScrollArea>/, '$1'),
  },
  {
    id: 'inline-action-disabled-feedback',
    what: 'ItemInlineActionButton 不看自身停用(2026-11-26 前:游標手指、滑過 / 按住照樣變色出底色;產品 canary 回報 C20)',
    file: 'patterns/element-anatomy/item-anatomy.tsx',
    expectRed: ['F-inline-disabled'],
    apply: (src) => replaceOnce(src, /const disabled = loading \|\| rest\.disabled === true \|\| rest\["aria-disabled"\] === true \|\| rest\["aria-disabled"\] === "true"/, 'const disabled = loading'),
  },
  {
    id: 'sidebar-cmdb-modal-background',
    what: '背景頁的 SidebarProvider 不看自己是否被 modal 藏起來(2026-11-26 前:在對話框裡按 ⌘B 切到背景頁的側欄、寫 cookie;產品 canary 回報 C13)',
    file: 'components/Sidebar/sidebar.tsx',
    // 兩列都紅是對的(2026-12-02 補 K-cmdb-rowonly):兩列量的是同一個性質「在 modal 對話框裡按 ⌘B 不歸任何側欄」,只是對話框裡的
    // 導覽給法不同(<Sidebar collapsible="none"> / 只給列 context、沒有 <Sidebar>)。背景頁那一份被 modal 藏起來不接(sidebar.tsx 守門 (5))
    // 是兩列共同的前提 —— K-cmdb-rowonly 必須在 modal 裡量,因為不在 modal 時頁面那一份先註冊、先攔下(defaultPrevented),
    // 子頁選單那一份攔不攔(守門 (4b))根本看不到;拿掉 (5) 後背景頁照切、照寫 cookie,兩列一起紅
    expectRed: ['K-cmdb-modal', 'K-cmdb-rowonly', 'K-cmdb-live'],
    apply: (src) => replaceOnce(src, /isBehindModal\(wrapperRef\.current\) &&/, 'false &&'),
  },
  {
    id: 'modal-background-aria-only',
    what: '「被 modal 擋在背景」只看 aria-hidden / inert(2026-12-22 前:頁面有 aria-live 區時看不出來)',
    file: 'components/AppShell/modal-background.ts',
    expectRed: ['K-cmdb-live', 'K-cmddot-modal'],
    apply: (src) => replaceOnce(src, / \|\| hasOpenModal\(region\)/, ''),
  },
  {
    id: 'modal-background-counts-popover',
    what: '開著的錨定浮層也當成 modal(Popover 開著時快捷鍵失效)',
    file: 'components/AppShell/modal-background.ts',
    // 兩道判斷各自都擋得住非 modal 的 Popover(背景還點得到 / 是錨定浮層),只拿掉一道畫面不變,所以一起拿掉
    expectRed: ['K-cmddot-popover'],
    apply: (src) => replaceOnce(replaceOnce(src, /!el\.closest\('\[data-radix-popper-content-wrapper\]'\) && /, ''), /\n {2}if \(body\.style\.pointerEvents !== 'none' && [^\n]*\n/, '\n'),
  },
  {
    id: 'app-shell-cmddot-ignores-modal',
    what: 'AppShell 的 ⌘. 不看 modal(2026-12-22 前:確認框開著照樣開關右側面板)',
    file: 'components/AppShell/app-shell-aside-shortcut.ts',
    expectRed: ['K-cmddot-modal'],
    apply: (src) => replaceOnce(src, / && \(inMenuOverlay \|\| !isBehindModal\(rootRef\.current\)\)/, ''),
  },
  {
    id: 'app-shell-cmddot-menu-overlay-blocked',
    what: 'AppShell 的 ⌘. 把自己的 Menu 浮層也當成別的 modal(改動前:側欄浮層開著時按了沒反應)',
    file: 'components/AppShell/app-shell-aside-shortcut.ts',
    expectRed: ['K-cmddot-menu'],
    apply: (src) => replaceOnce(src, /inMenuOverlay \|\| /, ''),
  },
  {
    id: 'app-shell-cmddot-without-aside',
    what: '沒有給右側面板的頁也接 ⌘.(改動前:畫面沒反應、開關記成開,換到有面板的頁時面板自己打開)',
    file: 'components/AppShell/app-shell-aside-shortcut.ts',
    expectRed: ['K-cmddot-none'],
    apply: (src) => replaceOnce(src, /\n {4}if \(!hasAside\) return\n/, '\n'),
  },
  {
    id: 'aside-no-focus-return',
    what: '右側面板收起時不還焦點(2026-12-22 前:掉到 body)',
    file: 'components/AppShell/app-shell.tsx',
    expectRed: ['F-aside-return', 'F-aside-fallback'],
    apply: (src) => replaceOnce(src, /<AsideFocusReturn [^\n]*\/>/, ''),
  },
  {
    id: 'aside-no-main-fallback',
    what: '右側面板的開啟者不在了時沒有退路(焦點掉到 body)',
    file: 'components/AppShell/app-shell-aside-focus.ts',
    expectRed: ['F-aside-fallback'],
    apply: (src) => replaceOnce(src, /document\.getElementById\('app-shell-main'\)/, '(null as HTMLElement | null)'),
  },
  {
    id: 'decision-card-no-max-height',
    what: '決策卡沒有高度上限(2026-12-22 前:比面板高時題目與 × 被切在畫面外、捲不到)',
    file: 'components/AgentPanel/agent-decision-card-bounds.ts',
    expectRed: ['F-decision-short'],
    apply: (src) => replaceOnce(src, /if \(!\(anchor instanceof HTMLElement\)\) return\n/, 'return\n'), // 量之前就停:寫在外層與寫在卡片上兩種上限都不設
  },
  {
    id: 'story-unfavorite-keeps-page',
    what: '「混合內容」範例取消收藏目前頁面時不換頁(2026-12-22 前:主區空白、沒有選中項)',
    file: 'components/Sidebar/sidebar.stories.tsx',
    expectRed: ['F-unfavorite-page'],
    apply: (src) => replaceOnce(src, /\n {6}if \(id === activeId\) setActiveId\([^\n]*/, ''),
  },
  {
    id: 'story-unfavorite-no-focus',
    what: '「混合內容」範例取消收藏不接焦點(2026-12-22 前:掉到 body)',
    file: 'components/Sidebar/sidebar.stories.tsx',
    expectRed: ['F-unfavorite-focus'],
    apply: (src) => replaceOnce(src, /focusAfterCollectionRemoval\(list, /, 'void (list, '),
  },
  {
    id: 'sidebar-cmdb-none-intercepts',
    what: '不可收合(collapsible="none")的側欄照樣攔 ⌘B(2026-11-26 前的寫法)',
    file: 'components/Sidebar/sidebar.tsx',
    expectRed: ['K-cmdb-modal'],
    apply: (src) => replaceOnce(src, /\n {10}if \(collapsibleRef\.current === "none"\) return\n/, '\n'),
  },
  {
    id: 'sidebar-none-writes-cookie',
    what: '不可收合的側欄開關照寫全站共用的 sidebar_state cookie(2026-11-26 前的寫法)',
    file: 'components/Sidebar/sidebar.tsx',
    expectRed: ['K-cmdb-none-cookie'],
    apply: (src) => replaceOnce(src, /\n {8}if \(collapsibleRef\.current === "none"\) return\n/, '\n'),
  },
  {
    id: 'sidebar-cmdb-rowonly-intercepts',
    what: '沒有 <Sidebar> 登記的 Provider(對話框的左導覽)照樣攔 ⌘B(2026-12-01 前的寫法;BL-002)',
    file: 'components/Sidebar/sidebar.tsx',
    expectRed: ['K-cmdb-rowonly'],
    apply: (src) => replaceOnce(src, /\n {10}if \(collapsibleRef\.current === null\) return\n/, '\n'),
  },
  {
    id: 'sidebar-rowonly-writes-cookie',
    what: '沒有 <Sidebar> 登記的 Provider 開關照寫全站共用的 sidebar_state cookie(2026-12-01 前的寫法;BL-002)',
    file: 'components/Sidebar/sidebar.tsx',
    expectRed: ['K-cmdb-rowonly-cookie'],
    apply: (src) => replaceOnce(src, /\n {8}if \(collapsibleRef\.current === null\) return\n/, '\n'),
  },
  {
    id: 'popover-anchor-no-return',
    what: 'PopoverContent 沒有觸發點時不記開啟者、不還焦點(2026-11-27 前:只還給 PopoverTrigger,錨點型浮層 Esc / 選完收起焦點掉到 body;產品 canary 回報 H20)',
    file: 'components/Popover/popover.tsx',
    // F-menu-closes-host:說明是錨點開的那一種也靠這一支還;F-menu-opened-side:打開時的最後一下由這一支記,沒記就把打開它的那一下當成關掉它的
    // F-self-focus-return(BL-1367):它的彈出面板那幾格沒有觸發鈕,同樣靠這一支還
    // F-aside-return、F-scroll-away 連帶:從沒有觸發鈕的彈出面板裡打開右側面板、開著它把那一列捲走,這兩種只有這一支記得是哪一顆打開的
    // F-menu-select、F-menu-select-still 不連帶(BL-1368 起):有觸發鈕的彈出面板,觸發鈕另外由 useExitStartFocusReturn 記(triggerAtOpen),這一支沒記也找得回來;兩處都拿掉由 overlay-opener-unrecorded 守
    // F-inert-opener(BL-1404):有觸發鈕、但觸發鈕接不住焦點時,也由這一支找下一站
    // F-open-landing-own(BL-1450):它的 Popover 那幾格是錨點開的,同一列也量「關閉後焦點回打開它的按鈕」
    // F-remove-direct 連帶:小面板掛在錨點上,關閉時沒有還焦點
    // F-more-gone、F-reload-return 連帶(BL-1450):小面板開著、觸發鈕不見或整塊重新載入過,也由這一支找回去的地方;
    // F-toast-layer、F-entered-from-layer 連帶:小面板開著時去按通知、導覽卡、提示,收掉後同樣靠這一支
    expectRed: ['F-menu-closes-host', 'F-menu-opened-side', 'F-popover-anchor', 'F-self-focus-return', 'F-toast-shortcut', 'F-aside-return', 'F-scroll-away', 'F-inert-opener', 'F-open-landing-own', 'F-remove-direct', 'F-more-gone', 'F-reload-return', 'F-toast-layer', 'F-entered-from-layer'],
    apply: (src) => replaceOnce(src, /const focusReturn = useTriggerlessFocusReturn\(false\)/, 'const focusReturn = { recordOnFocusEntry: (consumer: any) => consumer, onOpenAutoFocus: (_e: Event) => {}, onCloseAutoFocus: (_e: Event) => {} }'),
  },
  {
    id: 'popover-anchor-steal-outside',
    what: 'PopoverContent 的還焦點當成 modal(指標按在浮層外收起也搶回開啟者 —— 非 modal 該讓使用者把注意力帶走)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-popover-anchor-outside'],
    apply: (src) => replaceOnce(src, /useTriggerlessFocusReturn\(false\)/, 'useTriggerlessFocusReturn(true)'),
  },
  {
    id: 'toast-no-hand-back',
    what: '不先請通知清單把焦點還回去(2026-12-22 前:sonner 在焦點離開時一律搬回進清單之前的元素 —— 動作鈕開的對話框當場被關、焦點停在遮罩底下;產品端回報)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-action', 'F-toast-leave', 'F-toast-shortcut', 'F-toast-modal-esc', 'F-toast-coexist-esc', 'F-toast-resume'],
    apply: (src) => replaceOnce(src, /if \(!\(active instanceof HTMLElement\) \|\| !inToastList\(active\)\) return/, 'if (active !== undefined) return'),
  },
  {
    id: 'toast-origin-unrecorded',
    what: '通知不另外記焦點從哪來(修前:只靠 sonner 記的那一顆,它在小面板、選單裡就跟著收掉,焦點掉到 body)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['F-toast-layer'],
    apply: (src) => replaceOnce(src, /    React\.useEffect\(\(\) => rememberToastFocusOrigin\(returnerTo\), \[\]\)\n/, ''),
  },
  {
    id: 'toast-leaving-keeps-focus',
    what: '握著焦點的那一則時間到自己消失時不還焦點(修前)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-layer'],
    apply: (src) => replaceOnce(src, /if \(back\) queueMicrotask/, 'if (false && back) queueMicrotask'),
  },
  {
    id: 'corner-origin-in-layer',
    what: '導覽卡只記焦點進來那一刻的元素(修前:它在小面板、選單裡就跟著收掉,焦點掉到 body)',
    file: 'components/Coachmark/coachmark.tsx',
    expectRed: ['F-entered-from-layer'],
    apply: (src) => replaceOnce(src, /openerFrom\(e\.relatedTarget, e\.currentTarget\) \?\? openerRef\.current/, '(() => e.relatedTarget as HTMLElement)'),
  },
  {
    id: 'popover-drops-own-focus',
    what: '小面板按在外面收起時不問焦點還在不在自己裡面:按通知的動作鈕、導覽卡的「知道了」、提示的 ×,那一塊先把焦點還進面板、面板同一下接著收 → 焦點掉到 body',
    file: 'components/Popover/popover.tsx',
    expectRed: ['F-toast-layer', 'F-entered-from-layer'],
    apply: (src) => replaceOnce(src, /keptFocusRef\.current = keepsFocusOnPress\(contentRef\.current, e\.detail\.originalEvent\)/, 'void keepsFocusOnPress'),
  },
  {
    id: 'sheet-drops-own-focus',
    what: '不擋頁面的側板按在外面收起時不問焦點還在不在自己裡面:按批次操作列的「清除選取」,那一列先把焦點還進側板、側板同一下接著收 → 焦點掉到 body',
    file: 'components/Sheet/sheet.tsx',
    expectRed: ['F-entered-from-layer'],
    apply: (src) => replaceOnce(src, /if \(!e\.defaultPrevented\) keepsFocusOnPress\(contentRef\.current, e\.detail\.originalEvent\)/, 'void keepsFocusOnPress'),
  },
  {
    id: 'press-still-dispatching-kept',
    what: '按下的那一刻就收的那一下(右鍵、中鍵),也照「焦點還在裡面」把焦點還給開啟鈕(修前):使用者點頁面空白處,焦點被搶回去',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-outside-button'],
    apply: (src) => replaceOnce(src, /if \(press\.eventPhase \|\| /, 'if ('),
  },
  {
    id: 'press-focus-unrecorded',
    what: '按下時不記握著焦點的是誰(修前:選單在同一下就收掉,焦點進到提示、導覽卡、通知時已經不知道從哪來)',
    file: 'hooks/use-input-modality.ts',
    expectRed: ['F-entered-from-layer', 'F-toast-layer'],
    apply: (src) => replaceOnce(src, /, focus: document\.activeElement/, ''),
  },
  {
    id: 'toast-stays-expanded',
    what: '焦點離開通知時不收合(修前:Alt+T 進去再用 Tab 或點別處離開,倒數一直停著)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-resume'],
    apply: (src) => replaceOnce(src, /    event\.target\.dispatchEvent\(new MouseEvent\('mouseout'.*\n/, ''),
  },
  {
    id: 'toast-collapse-ignores-hover',
    what: '焦點離開就收合,不看滑鼠是不是還停在通知上',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-resume'],
    apply: (src) => replaceOnce(src, /    if \(inToastList\(Array\.from\(doc\.querySelectorAll\(':hover'\)\).*\n/, ''),
  },
  {
    id: 'toast-collapse-on-window-switch',
    what: '切到別的視窗也當成離開通知,收合後倒數、焦點被搬走',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-resume'],
    apply: (src) => replaceOnce(src, /    if \(doc\.activeElement === event\.target\) \{.*\n/, ''),
  },
  {
    id: 'toast-item-tab-stop',
    what: '整則通知照 sonner 的寫法佔一個 Tab 停點(修前)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['F-toast-tab-stop', 'F-toast-layer'], // Alt+T 之後第一站變成整則通知,按 Enter 按不到動作鈕
    apply: (src) => replaceOnce(src, /setAttribute\('tabindex', '-1'\)/, "setAttribute('tabindex', '0')"),
  },
  {
    id: 'toast-stack-overflow',
    what: '後面那則不照外框的高裁(修前:長的說明從短的那則下面露出來)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['F-toast-stack'],
    apply: (src) => replaceOnce(src, /'max-h-full rounded-lg/, "'rounded-lg"),
  },
  {
    id: 'toast-sonner-font',
    what: '通知的字型用 sonner 自己那一套(修前)',
    file: 'components/Toast/toast.tsx',
    expectRed: ['F-toast-stack'],
    apply: (src) => replaceOnce(src, / font-sans /, ' '),
  },
  {
    id: 'toast-counts-as-outside',
    what: '非 modal 浮層把通知當成點外面(2026-12-22 前:並存 Dialog / 非 modal Sheet / 並存 FileViewer 開著時點通知就關)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-outside', 'F-toast-shortcut', 'F-toast-coexist-esc'],
    apply: (src) => replaceOnce(src, /\(press\) => handingBack \|\| inToastList\(press\.target\)/, '() => false'),
  },
  {
    id: 'create-single-stays-open',
    what: '單選選建立列只清關鍵字、不收清單(2026-12-22 前;產品端回報)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['F-create-single'],
    apply: (src) => replaceOnce(src, /if \(multiple\) setSearch\(''\)\n\s+else setOpen\(false\)/, "setSearch('')"),
  },
  {
    id: 'create-multi-closes',
    what: '多選選建立列也收起清單(單選那條誤套到多選)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['F-create-multi'],
    apply: (src) => replaceOnce(src, /if \(multiple\) setSearch\(''\)\n\s+else setOpen\(false\)/, 'setOpen(false)'),
  },
  {
    id: 'breadcrumb-anchor-without-href',
    what: '沒有 href 的 BreadcrumbLink 照樣輸出 <a>(2026-12-22 前:聚焦不了、tabIndex 卻讀到 0,對話框的焦點鎖把它當第一格 → Tab 走到最後一格就停住;產品端回報)',
    file: 'components/Breadcrumb/breadcrumb.tsx',
    expectRed: ['F-breadcrumb-no-href'],
    apply: (src) => replaceOnce(src, /\(props\.href == null \? 'span' : 'a'\) as 'a'/, "'a' as const"),
  },
  {
    id: 'toast-modal-trap-steals',
    what: 'modal 的焦點鎖照舊把進通知的焦點搬回去(2026-12-22 前:Alt+T 沒反應)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-modal-key', 'F-toast-modal-esc'],
    apply: (src) => replaceOnce(src, /    event\.stopPropagation\(\)\n/, ''),
  },
  {
    id: 'toast-modal-escape-closes-dialog',
    what: '焦點在通知裡按 Esc 直接關掉對話框(沒有先認領這一下)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-modal-esc', 'F-toast-coexist-esc'],
    apply: (src) => replaceOnce(src, /    claimEscape\(event\)\n/, ''),
  },
  {
    id: 'toast-escape-modal-only',
    what: '只有會擋背景的對話框開著時才認領 Esc(2026-12-22 前:並存對話框直接被關掉)',
    file: 'lib/toast-focus.ts',
    expectRed: ['F-toast-coexist-esc'],
    apply: (src) => replaceOnce(src, /!inToastList\(doc\.activeElement\) \|\| !dialogOpen\(\)/, '!inToastList(doc.activeElement) || !modalOpen()'),
  },
  {
    id: 'radio-fragment-dropped',
    what: 'RadioGroup 檢視模式不展開 Fragment(修前:顯示選中那一項的內部代號,不是名稱)',
    file: 'components/RadioGroup/radio-group.tsx',
    expectRed: ['S-fragment-radio'],
    apply: (src) => replaceOnce(src, /flattenChildren\(children\)\.forEach/, 'React.Children.toArray(children).forEach'),
  },
  {
    id: 'chip-fragment-dropped',
    what: 'ChipGroup 的 ⌄ 選單不展開 Fragment(修前:選單是空的)',
    file: 'components/Chip/chip.tsx',
    expectRed: ['S-fragment-chip'],
    apply: (src) => replaceOnce(src, /flattenChildren\(children\)\.filter/, 'React.Children.toArray(children).filter'),
  },
  {
    id: 'field-fragment-dropped',
    what: 'Field 不展開 Fragment(修前:標籤與說明擠在控件那一格)',
    file: 'components/Field/field.tsx',
    expectRed: ['S-fragment-field'],
    apply: (src) => replaceOnce(src, /flattenChildren\(children\)\.forEach/, 'React.Children.toArray(children).forEach'),
  },
  {
    id: 'agent-fragment-dropped',
    what: 'AgentConversation 不展開 Fragment(修前:沒有一則的工具列常駐)',
    file: 'components/AgentPanel/agent-panel.tsx',
    expectRed: ['S-fragment-agent'],
    apply: (src) => replaceOnce(src, /const items = flattenChildren\(children\)/, 'const items = React.Children.toArray(children)'),
  },
  {
    id: 'steps-fragment-dropped',
    what: 'StepItem 不展開 Fragment(修前:標題與內容整個不見)',
    file: 'components/Steps/steps.tsx',
    expectRed: ['S-fragment-steps'],
    apply: (src) => replaceOnce(src, /flattenChildren\(children\)\.forEach/, 'React.Children.toArray(children).forEach'),
  },
  {
    id: 'combobox-field-no-active-option',
    what: '沒開搜尋、焦點留在欄位的 Combobox 不接反白(2026-12-22 前:↑ ↓ 時報讀軟體不知道走到哪一項)',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['F-combobox-field-list'],
    apply: (src) => replaceOnce(src, /searchable \? onInputActiveOptionChange : onFieldActiveOptionChange/, 'searchable ? onInputActiveOptionChange : undefined'),
  },
  {
    id: 'combobox-field-loses-controls',
    what: '清單收起後欄位的 aria-controls 被清掉、沒有還回去',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['F-combobox-field-list'],
    apply: (src) => replaceOnce(src, /    if \(!active\) fieldRef\.current\?\.setAttribute\('aria-controls', listboxId\)\n/, ''),
  },
  {
    id: 'tree-drop-reads-first-tree',
    what: '拖曳落點在整份文件裡找列(2026-12-22 前:第二棵樹拿到第一棵的列,落點算錯)',
    file: 'components/TreeView/tree-view.tsx',
    expectRed: ['S-tree-twin-drop'],
    apply: (src) => replaceOnce(src, /const rowEl = findRow\(overId\)/, 'const rowEl = document.querySelector<HTMLElement>(rowSelector(overId))'),
  },
  {
    id: 'tree-counts-false-child',
    what: '子項是 false / 空 Fragment 也算有子項(2026-12-22 前:葉節點多出展開箭頭)',
    file: 'components/TreeView/tree-view.tsx',
    expectRed: ['S-tree-empty-child'],
    apply: (src) => replaceOnce(src, /flattenChildren\(children\)\.length > 0/, 'React.Children.count(children) > 0'),
  },
  {
    id: 'breadcrumb-collapsed-href-only',
    what: '收進 ⋯ 的麵包屑只抄 href 與字(2026-12-27 前:產品寫的 onClick 與 target 不見)',
    file: 'components/Breadcrumb/breadcrumb.tsx',
    expectRed: ['S-breadcrumb-collapsed'],
    apply: (src) => replaceOnce(src, /children, onClick, \.\.\.rest \} = link\.props/, 'children, onClick: _dropped, ...all } = link.props\n  const rest = { href: all.href }, onClick = undefined as BreadcrumbLinkProps["onClick"]'),
  },
  {
    id: 'breadcrumb-collapsed-wrapped-link',
    what: '收進 ⋯ 的那一層只認 BreadcrumbLink:產品自己包一層的、外面多一層標籤的連結有名字,但點了沒反應',
    file: 'components/Breadcrumb/breadcrumb.tsx',
    expectRed: ['S-breadcrumb-collapsed'],
    apply: (src) => replaceOnce(src, /<BreadcrumbLink asChild><>\{content\}<\/><\/BreadcrumbLink>/, '<BreadcrumbLink>{content}</BreadcrumbLink>'),
  },
  {
    id: 'breadcrumb-fragment-dropped',
    what: '麵包屑不展開 Fragment(2026-12-22 前:包起來的項目整段消失)',
    file: 'components/Breadcrumb/breadcrumb.tsx',
    expectRed: ['S-breadcrumb-fragment'],
    apply: (src) => replaceOnce(src, /const childArr = flattenChildren\(children\)/, 'const childArr = React.Children.toArray(children)'),
  },
  {
    id: 'coexist-aside-escape-closes',
    what: '並存浮層不看焦點在不在常駐區(2026-12-23 前:在旁邊那一區按 Esc 把對話框 / 檢視器關掉)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-coexist-aside-esc'],
    apply: (src) => replaceOnce(src, /if \(isOutsideLayer\?\.\(event\) && !\([^\n]*\)\) \{/, 'if (false) {'),
  },
  {
    id: 'coexist-child-escape-swallowed',
    what: '並存浮層把剛從自己開出來的那一層也當成旁邊(2026-12-24 前:剛打開 Popover 就按 Esc,兩層都不關)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-coexist-child-esc'],
    // 2026-12-26 起不必辨認是不是自己開出來的:Esc 交給各層之前先請它們重判,那一層自己收到(BL-1396);弄壞 = 拿掉那一次重判
    apply: (src) => replaceOnce(src, /( {4})rejudgeLayers\(doc\)\n( {4}\/\/ 沒有控件認領)/, '$2'),
  },
  {
    id: 'coexist-launcher-escape-stuck',
    what: '入口鈕也算常駐區的內容(2026-12-23 第一版:面板用 Esc 收起後,再按 Esc 關不掉露出來的對話框)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-coexist-launcher-esc'],
    apply: (src) => replaceOnce(src, /if \(isOutsideLayer\?\.\(event\) && !\([^\n]*\)\) \{/, 'if (isOutsideLayer?.(event)) {'),
  },
  {
    id: 'tab-switches-on-returned-focus',
    what: '還回分頁的焦點也算切換(修前:右鍵選單一關,畫面就切到那個分頁)',
    file: 'components/Tabs/tabs.tsx',
    // F-tab-removed 連帶:用選單刪掉沒選中的,接到隔壁的焦點把畫面帶走
    expectRed: ['F-tab-context-return', 'F-tab-removed'],
    apply: (src) => replaceOnce(src, /isHandedOver\(e\.currentTarget\)/, 'false'),
  },
  {
    id: 'tab-never-switches-on-focus',
    what: '任何聚焦都不切換(方向鍵走過去,分頁不換)',
    file: 'components/Tabs/tabs.tsx',
    // F-tab-removed 不連帶:按 Delete 刪掉選中的,那一顆拿掉後由 DS 自己選接到焦點的隔壁,不靠聚焦切換(tabs-disabled-fallback.ts)
    // F-tab-press-once 連帶:點完之後再按 → 那一步也不換
    expectRed: ['F-tab-context-return', 'F-tab-press-once'],
    apply: (src) => replaceOnce(src, /isHandedOver\(e\.currentTarget\)/, 'true'),
  },
  {
    id: 'tab-blank-after-selected-removed',
    what: '選中的分頁刪掉之後,焦點在分頁上才選隔壁(等伺服器回應時使用者走開了 → 一個都沒選中、內容空白)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /left && !left\.el\.isConnected \?/, '(void left, false) ?'),
  },
  {
    id: 'tab-removed-heard-twice',
    what: '選中的分頁刪掉、已經通知過隔壁那一頁,焦點接過去時又通知一次(產品沒有馬上改 value 時)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /if \(tabValue !== pickedValue\.current\) \{/, '{'),
  },
  {
    id: 'tab-removed-picks-late',
    what: '選中的分頁拿掉之後,等下一次重畫才選隔壁(產品在自己的 effect 裡改選的那一頁被蓋掉)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /const current = tabs\.current\.get\(value\), left = removed\.current/, 'if (removed.current && gone[0] !== value) return\n    $&'),
  },
  {
    id: 'tab-all-replaced-blank',
    what: '整批換成另一組分頁,隔壁都不在了就不選(內容空白)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /other === heir\)\) \?\? usable\[0\]\?\.\[0\]/, 'other === heir))'),
  },
  {
    id: 'tab-press-notifies-twice',
    what: '滑鼠按下分頁時,聚焦那一步也再選一次(點一下通知兩次)',
    file: 'components/Tabs/tabs.tsx',
    expectRed: ['F-tab-press-once'],
    apply: (src) => replaceOnce(src, / \|\| pointerPressActive\(document\)/, ''),
  },
  {
    id: 'tab-removed-focus-not-relayed',
    what: '分頁被拿掉的那一刻不接焦點(從「✕」刪、或晚一點才拿掉 → 焦點掉到頁面本身,方向鍵沒反應、內容空白)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /\n +relayRemoved\(tab\)\n/, '\n'),
  },
  {
    id: 'press-on-gone-opener-counts-as-outside',
    what: '打開選單的那一顆跟著被移除時,按它那一下當成按在外面(滑鼠打開分頁的「⋯」,還沒選那個分頁就被資料拿掉 → 焦點掉到頁面本身、內容空白)',
    file: 'lib/overlay-focus-return.ts',
    // F-more-gone 連帶(BL-1450):滑鼠打開「更多」、鈕跟著不見,同一個原因
    expectRed: ['F-tab-removed', 'F-more-gone'],
    apply: (src) => replaceOnce(src, /\[surface, opener, target, strandedIn\]/, '[surface, target, strandedIn]'),
  },
  {
    id: 'tab-action-unowned',
    what: '分頁尾的動作鈕不算那一顆分頁的(從「⋯」選單、「✕」刪掉後,焦點接到下一顆「⋯」或掉到頁面本身)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, / \|\| !!action\.current\?\.contains\(it\)/, ''),
  },
  {
    id: 'context-menu-opener-lost-with-row',
    what: '右鍵選單打開時不記它的錨點(選單跟著那一項一起拆掉時認不出從哪一顆開的;產品沒叫公開做法 → 焦點停在整排容器、內容空白)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /radixTriggerOf\(node\) \?\? triggerByLabel\(node\)/, 'radixTriggerOf(node)'),
  },
  {
    id: 'tab-reentry-stuck-on-list',
    what: '滑鼠點過分頁之後,鍵盤走進整排不送到選中的那一顆(停在整排容器,方向鍵沒反應)',
    file: 'components/Tabs/tabs.tsx',
    expectRed: ['F-tab-context-return', 'F-roving-press-twice', 'F-roving-leave'],
    apply: (src) => replaceOnce(src, /\{\.\.\.rovingGroup\(props, '\[data-slot="tabs-list"\]'\)\}/, ''),
  },
  {
    id: 'roving-reentry-stuck-on-group',
    what: '同一顆點兩次之後,鍵盤走進整組不送到選中的那一顆(四種元件都停在整組容器,方向鍵沒反應)',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-tab-context-return', 'F-roving-press-twice'],
    apply: (src) => replaceOnce(src, /stopOf\(group\)\?\.focus\(\)/, 'void 0'),
  },
  {
    id: 'roving-reentry-skips-fallback',
    what: '點兩次的那一顆停用之後,鍵盤走進整組沒有改停別顆(停在整組容器)',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-roving-press-twice'],
    apply: (src) => replaceOnce(src, / \?\? item\('\[tabindex="0"\]'\) \?\? item\(\)\n/, '\n'),
  },
  {
    id: 'roving-reentry-any-role',
    what: '只看角色認群組(修前):分頁內容裡產品自己的工具列也被當成一組,Shift+Tab 走不出去',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-roving-leave'],
    apply: (src) => replaceOnce(src, /const group = groupOf\(event\)\n/, "const group = (event.target as Element).closest<HTMLElement>('[role=\"tablist\"],[role=\"radiogroup\"],[role=\"toolbar\"]')\n"),
  },
  {
    id: 'roving-reentry-ignores-prevented',
    what: '產品在群組的 onFocus 擋掉預設,DS 照樣把焦點送進去',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-roving-leave'],
    apply: (src) => replaceOnce(src, /!\(list \? stoppedInside : event\.defaultPrevented\) && /, ''),
  },
  {
    id: 'roving-leave-trapped',
    what: '組裡的輸入框按 Shift+Tab 時容器沒讓開(修前:在輸入框與選中的那一顆之間來回,走不出去)',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-roving-leave'],
    apply: (src) => replaceOnce(src, /group\.tabIndex = -1\n/, '\n'),
  },
  {
    id: 'roving-leave-skips-selected',
    what: '從後面第一次往回走進有輸入框的組,選中的那一顆整個被跳過',
    file: 'lib/roving-group-entry.ts',
    expectRed: ['F-roving-leave'],
    apply: (src) => replaceOnce(src, /if \(stop\) stop\.tabIndex = 0\n/, '\n'),
  },
  {
    id: 'tab-removed-focus-switches',
    what: '分頁被拿掉後接到隔壁的焦點當成使用者走過去的(產品同時改選別頁,還多通知一次隔壁)',
    file: 'components/Tabs/tabs-disabled-fallback.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(src, /if \(to\) giveBack\(to\)/, 'if (to) to.focus()'),
  },
  {
    id: 'returned-focus-only-by-pointer',
    what: '只有滑鼠關掉的才記得是還回去的(用 Esc 關掉右鍵選單,畫面照樣切到那個分頁)',
    file: 'lib/overlay-focus-return.ts',
    // F-tab-removed 連帶:關掉選單後按 Delete 那一格,Esc 那一下就先切走了
    expectRed: ['F-tab-context-return', 'F-tab-removed'],
    apply: (src) => replaceOnce(src, /\n  (by\.handed = target)\n/, "\n  if (by.kind === 'pointer') $1\n"),
  },
  {
    id: 'relayed-focus-counts-as-choice',
    what: '刪掉一項後接力交出去的焦點,當成使用者走過去選它(關掉右鍵選單後按 Delete 刪掉沒選中的分頁,畫面跳到隔壁那一頁)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-tab-removed'],
    apply: (src) => replaceOnce(replaceOnce(src, /\n  by\.handed = target\n/, '\n'), /\n  by\.back = target\n/, '$&  by.handed = target\n'),
  },
  {
    id: 'context-menu-scroll-return-unmarked',
    what: '捲動收起右鍵選單時自己聚焦開啟者,不走共用的那一支(打開超過 1 秒後捲一下畫面,就切到那個分頁)',
    file: 'components/ContextMenu/context-menu.tsx',
    expectRed: ['F-tab-context-return'],
    apply: (src) => replaceOnce(src, /giveBack\(opener, true\)/, 'opener.focus({ preventScroll: true })'),
  },
  {
    id: 'hovercard-opens-on-any-focus',
    what: 'HoverCard 的觸發點拿到任何焦點都開卡(2026-12-23 前:滑鼠關掉對話框、焦點還回來就跳卡)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-hovercard-return', 'F-hovercard-focus'],
    apply: (src) => replaceOnce(src, /if \(!focusFromPress\.current && !matchesFocusVisible\(event\.currentTarget\)\) hideFromRadixOpen\(event\)/, ''),
  },
  {
    id: 'hovercard-focus-not-returned',
    what: '名片收起時不還焦點(2026-12-28 前,0.1.0-beta.167 也是:對話框裡按過名片的按鈕,名片一收,焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-focus', 'F-hovercard-row-gone'],
    apply: (src) => replaceOnce(src, /was\?\.contains\(was\.ownerDocument\.activeElement\) && recordedOpener\(was\)/, 'null'),
  },
  {
    id: 'hovercard-reopens-after-esc',
    what: '按 Esc 收起名片、焦點從名片裡還給人名(等畫面更新完才還),名片又自己打開',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-focus'],
    apply: (src) => replaceOnce(src, /(if \(was!\.dataset\.state === 'closed'\)) giveBack\(opener\)/, '$1 queueMicrotask(() => giveBack(opener))'),
  },
  {
    id: 'hovercard-focus-past-trigger',
    what: '名片的焦點還到人名外面那一層,不還給人名',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-focus'],
    apply: (src) => replaceOnce(src, /(if \(was!\.dataset\.state === 'closed'\)) giveBack\(opener\)/, '$1 giveBack(opener.parentElement!)'),
  },
  {
    id: 'hovercard-focus-dead-trigger',
    what: '人名停不住焦點就不再往外找(焦點掉到 body)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-focus', 'F-hovercard-row-gone'],
    apply: (src) => replaceOnce(src, /\n {2}if \(!target\.contains\([^\n]*/, ''),
  },
  {
    id: 'hovercard-dialog-focus-lost',
    what: '沒記下名片是從哪個人名開的:名片收起、從名片開的對話框關掉,焦點都還不回去',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-focus', 'F-hovercard-row-gone'],
    apply: (src) => replaceOnce(src, /if \(trigger\) recordOpener\(card, trigger\)\n/, '\n'),
  },
  {
    id: 'hovercard-stale-open',
    what: '收起之前排的「打開」照樣算數:按 Esc 收起名片,0.7 秒內又自己打開(修前)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['E-hovercard-stays-closed'],
    apply: (src) => replaceOnce(src, /if \(!next \|\| performance\.now\(\) - closedAt\.current >= openDelay\) /, ''),
  },
  {
    id: 'hovercard-fading-enter',
    what: '名片正在淡出時滑進去也排打開,收完 0.7 秒後又自己打開(修前)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['E-hovercard-stays-closed'],
    apply: (src) => replaceOnce(src, /if \(event\.currentTarget\.dataset\.state === "closed"\) hideFromRadixOpen\(event\)\n\s*else /, ''),
  },
  {
    id: 'hovercard-row-gone-lost',
    what: '名片連同人名那一列一起不見時不接焦點(修前:掉到頁面最外層)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-hovercard-row-gone'],
    apply: (src) => replaceOnce(src, /\n {2}queueMicrotask\(\(\) => \{ if \(!was!\.isConnected\) [^\n]*/, ''),
  },
  {
    id: 'press-without-focus-forgotten',
    what: '只看焦點在哪,不認剛按、卻沒拿到焦點的那一顆(修前:Safari 上用一般按鈕開的浮層,關掉後焦點回不去)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /getLastUserInput\(\)\.kind === 'pointer' && now\?\.matches\('body,\[tabindex\^="-"\]'\) !== false && lastPressed\(true, now\) \|\| heldFor\(now\)/, 'heldFor(now)'),
  },
  {
    id: 'press-takes-dead-link',
    what: '沒有 href 的連結也當成剛按的那一顆、還焦點時又看 tabIndex 猜:它停不住焦點,關掉後焦點掉到頁面最外層',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(replaceOnce(src, /a\[href\],/, 'a,'), /\n {2}if \(!target\.contains\(/, '\n  if (target.tabIndex < 0 && !target.contains('),
  },
  {
    id: 'give-back-over-redirect',
    what: '還焦點後不看焦點動過沒有:開啟者自己把焦點轉給搜尋框,又被搶到外面那一層',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /!target\.contains\(before\) && target\.ownerDocument\.activeElement === before/, '!target.contains(target.ownerDocument.activeElement)'),
  },
  {
    id: 'press-beats-outer-station',
    what: '外面那一層自己是一站、焦點就在它身上,也改認剛按的那一顆',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /&& now\?\.matches\([^\n]*?\) !== false && lastPressed/, '&& lastPressed'),
  },
  {
    id: 'press-that-got-focus',
    what: '按下的那一顆握著焦點、產品再移走的,也當成沒拿到(資料表從格裡的大頭貼進編輯,收起後停在大頭貼上)',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /\(there && focusAtClick === opener\) \|\| /, ''),
  },
  {
    id: 'editor-not-a-station',
    what: '沒寫 tabindex 的文字編輯區照瀏覽器回的 -1 當成停不住:編輯區裡不搶焦點的按鈕開的對話框關掉後,焦點停在那顆按鈕,接著打字打不進去',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /now\?\.matches\('body,\[tabindex\^="-"\]'\) !== false/, '!((now as HTMLElement)?.tabIndex >= 0)'),
  },
  {
    id: 'give-back-guesses-station',
    what: '還焦點時先看 tabIndex 猜它停不停得住,不先交:沒寫 tabindex 的編輯區、捲動區都回 -1,焦點跑到外面那一層',
    file: 'lib/overlay-focus-return.ts',
    expectRed: ['F-press-no-focus'],
    apply: (src) => replaceOnce(src, /\n {2}handFocusTo\(target, options\)\n/, '\n  if (target.tabIndex >= 0) handFocusTo(target, options)\n'),
  },
  {
    id: 'hovercard-opens-under-still-pointer',
    what: '東西換到沒動的滑鼠底下也算滑過(2026-12-26 前:點多人欄的大頭貼進編輯,手不動,名片自己打開蓋住名單)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-datatable-person-card-still'],
    apply: (src) => replaceOnce(src, /if \(appearedUnderPointer\(event\)\) hideFromRadixOpen\(event\)\n\s*else treatTouchAsHover\(event\)/, 'treatTouchAsHover(event)'),
  },
  {
    id: 'hovercard-never-after-act',
    what: '點擊或按鍵之後一律不算滑過(滑鼠離開再滑回來也不出名片)',
    file: 'lib/radix-open-guard.ts',
    expectRed: ['F-datatable-person-card-back', 'F-datatable-person-card-still'],
    apply: (src) => replaceOnce(src, / && !!pointer && currentTarget\.contains\(document\.elementFromPoint\?\.\(pointer\.x, pointer\.y\)\)/, ''),
  },
  {
    id: 'hovercard-judged-by-same-spot',
    what: '只看座標有沒有變(放開後手抖 1px,補的滑入座標就不同,名片照樣自己開)',
    file: 'lib/radix-open-guard.ts',
    expectRed: ['F-datatable-person-card-still'],
    apply: (src) => replaceOnce(replaceOnce(src, /currentTarget\.contains\(document\.elementFromPoint\?\.\(pointer\.x, pointer\.y\)\)/, 'pointer.x === clientX && pointer.y === clientY'), /\{ pointerType, currentTarget \}/, '{ pointerType, clientX, clientY }'),
  },
  {
    id: 'hovercard-judged-by-box',
    what: '用觸發點的外框判(× 疊在頭像框裡,從 × 移回頭像不出名片)',
    file: 'lib/radix-open-guard.ts',
    expectRed: ['F-datatable-person-card-back'],
    apply: (src) => replaceOnce(src, /currentTarget\.contains\(document\.elementFromPoint\?\.\(pointer\.x, pointer\.y\)\)/, '((r) => pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom)(currentTarget.getBoundingClientRect())'),
  },
  {
    id: 'hovercard-touch-counts-as-still',
    what: '手指按在同一點也當成沒動(觸控點一下進編輯,再按住頭像不出名片)',
    file: 'lib/radix-open-guard.ts',
    expectRed: ['F-datatable-person-card-back'],
    apply: (src) => replaceOnce(src, / && pointerType === 'mouse'/, ''),
  },
  {
    id: 'hovercard-press-dismisses',
    what: '卡片開著時點觸發點算點外面,卡片被收掉(唯讀欄位的 +N 清單讀到一半不見)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-hovercard-press'],
    apply: (src) => replaceOnce(src, /trigger\?\.contains\(event\.target as Node\)/, 'Number.isNaN(0)'),
  },
  {
    id: 'hovercard-press-over-menu',
    what: '觸發點自己會開選單也留著卡片:選單與卡片疊在一起',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-hovercard-press'],
    apply: (src) => replaceOnce(src, / && !trigger\.closest\('\[aria-haspopup\]'\)/, ''),
  },
  {
    id: 'hovercard-tap-closed',
    what: '手指點一下觸發點不開卡(手機上點頭像、點 +N 沒反應)',
    file: 'components/HoverCard/hover-card.tsx',
    expectRed: ['F-hovercard-press'],
    apply: (src) => replaceOnce(src, /event\.pointerType !== "mouse"/, 'false'),
  },
  {
    id: 'group-unmatched-dropped',
    what: 'group 對不到的選項不畫(2026-12-23 前:清單寫「沒有選項」,按全選卻選到它)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['S-group-unmatched'],
    apply: (src) => replaceOnce(src, /!o\.group \|\| !groups\.some\(\(g\) => g\.key === o\.group\)/, '!o.group'),
  },
  {
    id: 'deselect-clears-disabled',
    what: '「取消全選」把值整個清空(BL-959 修前:停用而已選的成員跟著不見)',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['S-deselect-keeps-disabled'],
    apply: (src) => replaceOnce(src, /selectedValues\.filter\(\(v\) => locked\.has\(v\)\)/, '[]'),
  },
  {
    id: 'tag-renderer-edit-only',
    what: 'tagRenderer 只有可編輯時呼叫(2026-12-23 前:唯讀 / 停用 / 純顯示一律畫預設標籤)',
    file: 'components/Combobox/combobox.tsx',
    expectRed: ['S-tag-renderer-modes'],
    apply: (src) => replaceOnce(src, /renderTag=\{\(item\) => tagRenderer\n/, 'renderTag={(item) => undefined\n'),
  },
  {
    id: 'date-display-icon-drops-ref',
    what: 'DatePicker 帶圖示的純顯示不接 ref / data-*(2026-12-23 前)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['S-date-ref-modes'],
    apply: (src) => replaceOnce(src, /          ref=\{ref\}\n          \{\.\.\.\(props as React\.HTMLAttributes<HTMLDivElement>\)\}\n          className=\{cn\(fieldWrapperStyles\(\{ mode: 'view'/, "          className={cn(fieldWrapperStyles({ mode: 'view'"),
  },
  {
    id: 'date-readonly-drops-ref',
    what: 'DatePicker 唯讀 / 停用不接 ref(2026-12-23 前)',
    file: 'components/DatePicker/date-picker.tsx',
    expectRed: ['S-date-ref-modes'],
    apply: (src) => replaceOnce(src, /          ref=\{ref\}\n(          className=\{cn\(fieldWrapperStyles\(\{ mode: resolvedMode[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*ariaLabel: accessibleName)/, '$1'),
  },
  {
    id: 'covered-copy-not-told',
    what: '版面上那一份不知道自己被 Menu 浮層蓋住(2026-12-22 前:兩份側欄內容各開一份,互相標成 aria-hidden;Popover 一打開就關)',
    file: 'lib/overlay-portal.tsx',
    expectRed: ['L-menu-dialog', 'L-menu-sheet', 'L-menu-viewer', 'L-menu-popover', 'L-menu-widen', 'L-menu-viewer-coexist'],
    apply: (src) => replaceOnce(src, /value=\{covered === null \? outer : covered \|\| outer === true\}/, 'value={outer}'),
  },
  {
    id: 'portal-pulls-drawn-layer',
    what: '被蓋住時連已經畫在畫面上的浮層也直接拔掉(開關狀態停在「開」,Menu 收回後又冒出來)',
    file: 'lib/overlay-portal.tsx',
    expectRed: ['L-rail-popover'],
    apply: (src) => replaceOnce(src, /if \(covered && drawn === 0\) return null/, 'if (covered) return null'),
  },
  {
    id: 'viewer-ignores-covered-copy',
    what: 'FileViewer 在被蓋住的那一份裡照樣當作開著(整頁按鍵與 inert 各做兩次)',
    file: 'components/FileViewer/file-viewer.tsx',
    expectRed: ['L-menu-viewer-coexist'],
    apply: (src) => replaceOnce(src, /const open = openState && !covered/, 'const open = openState'),
  },
  {
    id: 'covered-ends-before-overlay-leaves',
    what: 'Menu 一開始收起就當作沒蓋住(收起動畫期間兩份都在 → 同時開兩份)',
    file: 'components/Sidebar/sidebar.tsx',
    expectRed: ['L-menu-widen'],
    apply: (src) => replaceOnce(src, /overlayOpen \|\| overlayNode !== null : null/, 'overlayOpen : null'),
  },
]

// ─── harness(打包進空白頁)──────────────────────────────────────────────────
// 一次只掛一個場景(window.__scene(name)):每個場景一個浮層、一顆開啟鈕,Esc 的層數才數得清。
const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { InfoTooltip } from '@/design-system/components/InfoTooltip/info-tooltip'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetFooter } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverAnchor, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter } from '@/design-system/components/Popover/popover'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Button } from '@/design-system/components/Button/button'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { DatePicker, DatePickerRange } from '@/design-system/components/DatePicker/date-picker'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Alert } from '@/design-system/components/Alert/alert'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { DataTableSortManager } from '@/design-system/components/DataTable/data-table-sort-manager'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { Rating } from '@/design-system/components/Rating/rating'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { Slider } from '@/design-system/components/Slider/slider'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/design-system/components/Accordion/accordion'
import { AgentPromptInput, AgentPanelHeader, AgentPanel, AgentConversation, AgentDecisionCard, AgentMessage, AgentThinking, AgentToolbar } from '@/design-system/components/AgentPanel/agent-panel'
import { AgentFab, AgentFabDock, AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { AppShell, AppShellAside, useAppShell } from '@/design-system/components/AppShell/app-shell'
import { MixedContent } from '@/design-system/components/Sidebar/sidebar.stories'
import { LayersInsideMenu, LayersOutsideMenu } from '@/design-system/components/AppShell/app-shell.stories'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { SidebarProvider, Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarGroupAction, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, useSidebar } from '@/design-system/components/Sidebar/sidebar'
import { Plus, X, MoreHorizontal, ChevronUp, ChevronDown, Eye, EyeOff, Archive as ArchiveIcon, Search } from 'lucide-react'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
import { Command as CommandRoot, CommandDialog, CommandEmpty, CommandInput, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { Field, FieldLabel, FieldLabelAction, FieldDescription } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from '@/design-system/components/Breadcrumb/breadcrumb'
import { Steps, StepItem, StepLabel, StepContent } from '@/design-system/components/Steps/steps'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'
import { Switch } from '@/design-system/components/Switch/switch'
import { Tag } from '@/design-system/components/Tag/tag'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { useOverflowCollapse } from '@/design-system/hooks/use-overflow-items'

window.__calls = {}
const count = (k) => { window.__calls[k] = (window.__calls[k] ?? 0) + 1 }
// K-cmdb:記下每一次寫 document.cookie。harness 頁是 about:blank,沒有 cookie 罐、寫了也讀不回來 → 改量「寫了沒」(CTRL-cmdb 證明量得到)
window.__cookieWrites = []
Object.defineProperty(document, 'cookie', { configurable: true, get: () => '', set: (v) => { window.__cookieWrites.push(String(v)) } })

function Shell({ title, children, footer }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>開啟 {title}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={720}>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <DialogBody>{children}</DialogBody>
          {footer ? <DialogFooter>{footer}</DialogFooter> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function LinkScene({ initial }) {
  const [url, setUrl] = React.useState(initial)
  window.__setUrl = setUrl // 產品晚存完、別人改了網址(E-link-late)
  return (
    <Shell title="連結">
      <label>文件<LinkInput aria-label="文件網址" value={url} onChange={(v) => { count('link'); setUrl(v) }} /></label>
      <p data-url>{url}</p>
      <button type="button" data-plain-button>別的按鈕</button>
    </Shell>
  )
}
// F-link-enter-next:放在頁面上、不放對話框 —— 對話框裡點去別處時,輸入框卸載會讓 Radix FocusScope 把焦點搬到外框,跟有沒有按過 Enter 無關,會蓋掉這一列要量的
function LinkPageScene() {
  const [url, setUrl] = React.useState('https://acme.com/docs')
  return (
    <section aria-label="頁面上的連結">
      <LinkInput aria-label="文件網址" value={url} onChange={setUrl} />
      <p data-url>{url}</p>
      <Input aria-label="備註" defaultValue="" />
    </section>
  )
}
// F-edit-next:對話框的焦點鎖在場才量得到(失焦當下就卸載輸入框 → 焦點被搬到外框)
function EditNextScene() {
  const [url, setUrl] = React.useState('https://acme.com/docs')
  const [blank, setBlank] = React.useState('')
  const [title, setTitle] = React.useState('第三季報價')
  return (
    <Shell title="改完點下一欄">
      <LinkInput aria-label="文件網址" value={url} onChange={setUrl} />
      <LinkInput aria-label="合約網址" value={blank} onChange={setBlank} />
      <InlineEdit label="標題" value={title} onCommit={setTitle} />
      <p data-edit-values>{[url, blank, title].join('|')}</p>
      <Input aria-label="備註" defaultValue="" />
    </Shell>
  )
}
// F-end-action*:清除 × 有值才有(input.spec.md「endAction 的常見模式」的寫法);一排三顆 = 清除 + 上一筆 / 下一筆(只測焦點;尋找欄本身不放清除 ×,見 input.spec.md「在內容裡尋找」);密碼那顆只換名字;
// 「清空並跳到備註」= 使用端自己搬焦點
function EndActionScene() {
  const [query, setQuery] = React.useState('報價單')
  const [price, setPrice] = React.useState(2490)
  const [find, setFind] = React.useState('合約')
  const [shown, setShown] = React.useState(false)
  const [title, setTitle] = React.useState('Q3 規劃')
  const noop = () => {}
  return (
    <Shell title="框內小鈕">
      <Input aria-label="搜尋" value={query} onChange={(e) => setQuery(e.target.value)} endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined} />
      <NumberInput aria-label="單價" value={price} onChange={setPrice} endAction={price != null ? { icon: X, label: '清除單價', onClick: () => setPrice(null) } : undefined} />
      <Input aria-label="尋找" value={find} onChange={(e) => setFind(e.target.value)} endAction={[
        ...(find ? [{ icon: X, label: '清除尋找', onClick: () => setFind('') }] : []),
        { icon: ChevronUp, label: '上一筆', onClick: noop }, { icon: ChevronDown, label: '下一筆', onClick: noop },
      ]} />
      <Input aria-label="密碼" type={shown ? 'text' : 'password'} defaultValue="abc" endAction={{ icon: shown ? EyeOff : Eye, label: shown ? '隱藏密碼' : '顯示密碼', onClick: () => setShown(!shown) }} />
      <Input aria-label="標題" value={title} onChange={(e) => setTitle(e.target.value)}
        endAction={title ? { icon: X, label: '清空並跳到備註', onClick: () => { q('input[aria-label="備註"]').focus(); setTitle('') } } : undefined} />
      <Input aria-label="備註" defaultValue="" />
    </Shell>
  )
}
function InlineScene() {
  const [v, setV] = React.useState('Q3 roadmap')
  window.__setInline = setV // 別人改了這個值(E-inline-edit-late)
  return <Shell title="就地編輯"><InlineEdit label="標題" value={v} onCommit={(n) => { count('inline'); setV(n) }} /><p data-inline>{v}</p></Shell>
}
// E-inline-edit-custom / F-inline-edit-enter-focus:自訂編輯控件 = Select(工作項目「狀態」);選了只改草稿、不提交 ——「草稿不動」才量得到
const STATUS = [{ value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' }]
function InlineSelectScene({ openOnEdit }) {
  const [v, setV] = React.useState('doing')
  return (
    <Shell title="工作項目">
      <InlineEdit label="狀態" value={v} onCommit={(n) => { count('inlineSel'); setV(n) }}
        renderRead={(x) => <Select mode="view" display="tag" value={x} options={STATUS} />}
        renderEdit={(p) => <Select display="tag" aria-label={p['aria-label']} value={p.value} options={STATUS} defaultOpen={openOnEdit} onChange={(n) => p.onChange(n)} />} />
      <p data-inline-sel>{v}</p>
    </Shell>
  )
}
// E-inline-edit-custom-date:自訂編輯控件 = 可打字 DatePicker(工作項目「截止日」;焦點留在輸入框,這一下 Esc 冒泡經過編輯容器);
// 選了只改草稿、不提交 —— 「取消編輯後值不變」才量得到
function InlineDateScene() {
  const [v, setV] = React.useState('2026-03-12')
  return (
    <Shell title="工作項目">
      <InlineEdit label="截止日" value={v} onCommit={(n) => { count('inlineDate'); setV(n) }}
        renderRead={(x) => <DatePicker mode="view" value={x} />}
        renderEdit={(p) => <DatePicker typeable aria-label={p['aria-label']} value={p.value} onChange={(n) => p.onChange(n)} />} />
      <p data-inline-date>{v}</p>
    </Shell>
  )
}
function DateScene() {
  const [v, setV] = React.useState('2026-03-12')
  return <Shell title="日期"><label>截止<DatePicker aria-label="截止日" typeable value={v} onChange={setV} /></label><p data-date>{v}</p></Shell>
}
const ROWS = [{ id: 'r1', sku: 'A-1', qty: 3 }, { id: 'r2', sku: 'B-2', qty: 5 }, { id: 'r3', sku: 'C-3', qty: 8 }]
const COLS = [{ accessorKey: 'sku', header: 'SKU', meta: { type: 'string' } }, { accessorKey: 'qty', header: '數量', meta: { type: 'number' } }]
function TableScene({ reorder }) {
  const [order, setOrder] = React.useState(['sku', 'qty'])
  return (
    <Shell title="表格">
      <DataTable columns={COLS} data={ROWS} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode
        {...(reorder ? { enableColumnReorder: true, columnOrder: order, onColumnOrderChange: setOrder } : {})} />
    </Shell>
  )
}
function TableRowDragScene() {
  const [rows, setRows] = React.useState(ROWS)
  return (
    <Shell title="表格">
      {/* 左邊留 40px:harness 沒有疊放順序的樣式,把手只有露在表格外面的那一半點得到 */}
      <div style={{ paddingLeft: 40 }}>
        <DataTable columns={COLS} data={rows} getRowId={(r) => r.id} maxHeight="none" enableRowDrag
          onRowReorder={() => setRows((rs) => [...rs].reverse())} />
      </div>
    </Shell>
  )
}
// E-datatable-cell-widget:格裡裝的是控件的兩種格(連結格 = 連結 + 鉛筆、開關格 = 勾選框),試算表模式、可編輯
const WROWS = [{ id: 'r1', sku: 'A-1', link: 'https://github.com/acme/web', ok: false }, { id: 'r2', sku: 'B-2', link: 'https://acme.com/docs', ok: true }]
const WCOLS = [
  { accessorKey: 'sku', header: 'SKU', meta: { type: 'string' } },
  { accessorKey: 'link', header: '連結', meta: { type: 'url', editable: true, width: 260 } },
  { accessorKey: 'ok', header: '完成', meta: { type: 'boolean', editable: true, width: 90 } },
]
function TableWidgetScene() {
  const [rows, setRows] = React.useState(WROWS)
  return (
    <Shell title="表格">
      <DataTable columns={WCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode
        onCellCommit={(rowId, columnId, value) => setRows((rs) => rs.map((r) => (r.id === rowId ? { ...r, [columnId]: value } : r)))} />
    </Shell>
  )
}
// F-datatable-edit-in-dialog(2026-11-27,workspace H 組 H16):對話框裡可編輯的 DataTable(文字格 + select 格),一般模式 / 試算表模式各一份
const ESTATUS = [{ value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' }]
const EROWS = [{ id: 'r1', title: '更新報價單', status: 'todo' }, { id: 'r2', title: '寄出合約', status: 'doing' }]
const ECOLS = [
  { accessorKey: 'title', header: '標題', meta: { type: 'string', editable: true, width: 200 } },
  { accessorKey: 'status', header: '狀態', meta: { type: 'select', editable: true, options: ESTATUS, width: 160 } },
]
// F-datatable-person-landing(2026-12-24):人員格平常畫大頭貼,大頭貼自己是一站(按了開名片)
const PCREW = [{ id: 'u1', name: 'Alice Wang' }, { id: 'u2', name: 'Bob Lin' }, { id: 'u3', name: 'Carol Chen' }]
const PROWS = [{ id: 'r1', owner: PCREW[0], crew: [PCREW[0], PCREW[1]] }, { id: 'r2', owner: PCREW[1], crew: [PCREW[2]] }, { id: 'r3', owner: PCREW[2], crew: [PCREW[0]] }]
const PCOLS = [
  { accessorKey: 'owner', header: '負責人', meta: { type: 'person', editable: true, people: PCREW, width: 200 } },
  { accessorKey: 'crew', header: '參與者', meta: { type: 'multiPerson', editable: true, people: PCREW, width: 200 } },
]
function TableEditScene({ sheet, people = false }) {
  const [rows, setRows] = React.useState(people ? PROWS : EROWS)
  return (
    <Shell title="工作項目">
      <DataTable columns={people ? PCOLS : ECOLS} data={rows} getRowId={(r) => r.id} maxHeight="none" inlineEdit spreadsheetMode={sheet}
        onCellCommit={(rowId, colId, v) => { count('tableEdit'); setRows((rs) => rs.map((r) => (r.id === rowId ? { ...r, [colId]: v } : r))) }} />
    </Shell>
  )
}
// E-table-cell-late(2026-12-26 BL-1275):編輯中別人改了同一格
const LATE_ROW = { id: 'r1', title: 'Q3 roadmap', note: 'Draft', link: 'https://a.example', qty: 5, status: 'todo' }
const LATE_NEW = { id: 'r1', title: 'Q4 roadmap', note: 'Final', link: 'https://b.example', qty: 7, status: 'done' }
const LCOLS = [
  { accessorKey: 'title', header: '標題', meta: { type: 'string', editable: true, width: 160 } }, { accessorKey: 'note', header: '備註', meta: { type: 'string', wrap: true, editable: true, width: 160 } },
  { accessorKey: 'link', header: '連結', meta: { type: 'url', editable: true, width: 180 } }, { accessorKey: 'qty', header: '數量', meta: { type: 'number', editable: true, width: 100 } },
  { accessorKey: 'status', header: '狀態', meta: { type: 'select', editable: true, options: ESTATUS, width: 140 } },
]
function CellLateScene() {
  const [row, setRow] = React.useState(LATE_ROW)
  window.__lateCell = { change: () => setRow(LATE_NEW), row }
  return <><DataTable aria-label="工作項目" columns={LCOLS} data={[row]} getRowId={(r) => r.id} maxHeight="none"
    onCellCommit={(_, colId, v) => { count('cellLate'); setRow((r) => ({ ...r, [colId]: v })) }} /><p data-late-out>外面</p></>
}
// E-table-cell-f2(2026-12-26):每一種編輯器一欄
const F2_ROW = { id: 'r1', title: 'Q3 roadmap', note: 'Draft', qty: 5, cost: 100, status: 'todo', tags: ['todo'], owner: PCREW[0], crew: [PCREW[0]], due: '2026-03-12', at: '09:30' }
const F2_META = { title: { type: 'string' }, note: { type: 'string', wrap: true }, qty: { type: 'number' }, cost: { type: 'currency' }, status: { type: 'select', options: ESTATUS }, tags: { type: 'multiSelect', options: ESTATUS }, owner: { type: 'person', people: PCREW }, crew: { type: 'multiPerson', people: PCREW }, due: { type: 'date' }, at: { type: 'time' } }
const F2_COLS = Object.entries(F2_META).map(([key, meta]) => ({ accessorKey: key, header: key, meta: { ...meta, editable: true, width: 120 } }))
// E-table-cell-time(2026-12-26):時間格。lag = 產品晚多久才把送出的值存回來
const TIME_COLS = [F2_COLS[0], { accessorKey: 'at', header: 'at', meta: { type: 'time', editable: true, width: 120 } }, F2_COLS[2]]
// E-table-cell-format(2026-12-26):欄位自己的時制與日期寫法,檢視與編輯要同一種
const FMT_ROW = { id: 'r1', title: 'Q3 roadmap', at: '14:30', sec: '14:30:45', due: '2026-03-12', plain: '2026-07-08T14:30:00', styled: '2026-07-08T14:30:00', clock: '2026-07-08T14:30:00', day: '2026-07-08', dayFull: '2026-07-08', zero: '2026-07-08T00:00:00' }
const FMT_HM = { hour: '2-digit', minute: '2-digit', hour12: false }
const FMT_FULL = { year: 'numeric', month: '2-digit', day: '2-digit', ...FMT_HM }
// plain / styled / clock(BL-1302):含時間的日期欄,沒設寫法 / 設了日期寫法 / 只寫時分;day / dayFull = 值只有日期(只寫時分 / 日期與時分都寫);zero = 真的午夜
const FMT_COLS = [F2_COLS[0], { accessorKey: 'at', header: 'at', meta: { type: 'time', editable: true, width: 140, formatOptions: FMT_HM } }, { accessorKey: 'sec', header: 'sec', meta: { type: 'time', editable: true, width: 160, showSeconds: true } }, { accessorKey: 'due', header: 'due', meta: { type: 'date', editable: true, width: 160, locale: 'en-US', formatOptions: { year: 'numeric', month: 'short', day: 'numeric' } } },
  ...Object.entries({ plain: {}, styled: { locale: 'en-US', formatOptions: { year: 'numeric', month: 'short', day: 'numeric' } }, clock: { formatOptions: FMT_HM }, day: { formatOptions: FMT_HM }, dayFull: { formatOptions: FMT_FULL }, zero: { formatOptions: FMT_FULL } }).map(([key, meta]) => ({ accessorKey: key, header: key, meta: { type: 'date', editable: true, width: 200, includeTime: true, ...meta } }))]
function CellFormatScene() { return <DataTable aria-label="工作項目" columns={FMT_COLS} data={[FMT_ROW]} getRowId={(r) => r.id} maxHeight="none" onCellCommit={() => {}} /> }
// 篩選面板(BL-1301):值的寫法跟格子同一種。timed = 只比日期、寫法卻帶時分的欄(值不寫時間)
const FMT_FILTER_COLS = [...FMT_COLS, { accessorKey: 'timed', header: 'timed', meta: { type: 'date', formatOptions: FMT_FULL } }]
const FMT_FILTERS = [['due', 'is', '2026-03-12'], ['due', 'is_between', ['2026-03-12', '2026-03-14']], ['timed', 'is', '2026-07-08'], ...['plain', 'styled', 'clock'].map((f) => [f, 'is', '2026-07-08T14:30:00']), ['day', 'is', '2026-07-08'], ['dayFull', 'is', '2026-07-08'], ['clock', 'is_between', ['2026-07-08T14:30:00', '2026-07-09T09:05:00']]]
function FilterFormatScene() {
  const [tree, setTree] = React.useState({ mode: 'flat', conjunction: 'and', children: FMT_FILTERS.map(([field, op, value], i) => ({ kind: 'cond', id: 'c' + i, field, op, value })) })
  return <Popover><div style={{ width: 760 }}><DataTableFilterPanel columns={FMT_FILTER_COLS} value={tree} onChange={setTree} /></div></Popover>
}
function CellTimeScene({ sheet = false }) {
  const [row, setRow] = React.useState(F2_ROW)
  window.__timeCell = row
  const lag = Number(window.__timeLag ?? 0)
  return <><DataTable aria-label="工作項目" columns={TIME_COLS} data={[row]} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode={sheet}
    onCellCommit={(_, colId, v) => { count('cellTime'); setTimeout(() => setRow((r) => ({ ...r, [colId]: v })), lag) }} /><p data-time-out style={{ position: "fixed", right: 8, bottom: 8 }}>外面</p></>
}
function CellF2Scene({ sheet = false }) {
  const [row, setRow] = React.useState(F2_ROW)
  window.__f2Cell = row
  return <DataTable aria-label="工作項目" columns={F2_COLS} data={[row]} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode={sheet}
    onCellCommit={(_, colId, v) => { count('cellF2'); setRow((r) => ({ ...r, [colId]: v })) }} />
}
function CalendarScene() {
  return (
    <Shell title="月曆">
      <Calendar aria-label="團隊行事曆" referenceDate={new Date(2026, 2, 1)} today={new Date(2026, 2, 1)}
        // 全天兩天 3/12–3/13:end 不含 → 3/14(calendar.spec.md「資料語意」;寫同一天 = 零長度 + 開發期警告)。
        // 跨日長條的 DOM 在 3/12 那格;E-calendar-tile 從第 2 天(3/13)進格,出格要回 3/13(calendar.spec.md「A11y 預設」格內那段)
        events={[{ id: 'e1', title: 'Sprint review', start: '2026-03-12', end: '2026-03-14', allDay: true }]}
        onCreateEvent={() => count('create')} onEventClick={() => count('event')} />
    </Shell>
  )
}
// F-inline-edit-click-open(2026-11-27):Calendar 內建詳情的開始欄 = InlineEdit + 自訂 renderEdit = DatePicker showTime(2026-12-08 BL-353 前是時間欄的 DatePicker.Range)
// (calendar-event-detail.tsx 原封不動;詳情浮層本身就是宿主,不另包 Shell)。onEventChange 計次 —— 取消編輯不得交回修改
// F-menu-delete-parent(2026-12-22):詳情標題列的 ⋯ → 刪除,選單與詳情同一次一起收。
function CalendarDeleteScene() {
  const [events, setEvents] = React.useState([{ id: 'd1', title: '設計審查', start: '2026-03-12T10:00', end: '2026-03-12T11:00' }, { id: 'd2', title: '每日站會', start: '2026-03-13T10:00', end: '2026-03-13T10:15' }])
  return (
    <div style={{ height: 640 }}>
      <Calendar aria-label="團隊行事曆" referenceDate={new Date(2026, 2, 1)} today={new Date(2026, 2, 1)} locale="zh-TW" events={events}
        eventDetail={{
          onEventChange: (ev, patch) => setEvents((es) => es.map((x) => (x.id === ev.id ? { ...x, ...patch } : x))),
          actions: (ev) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="text" size="sm" iconOnly startIcon={MoreHorizontal} aria-label="更多操作" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setEvents((es) => es.filter((x) => x.id !== ev.id))}>刪除</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          ),
        }} />
    </div>
  )
}
function CalendarDetailScene() {
  const [events, setEvents] = React.useState([{ id: 'd1', title: '設計審查', start: '2026-03-12T10:00', end: '2026-03-12T11:00', color: 'blue' }])
  return (
    <div style={{ height: 640 }}>
      <Calendar aria-label="團隊行事曆" referenceDate={new Date(2026, 2, 1)} today={new Date(2026, 2, 1)} locale="zh-TW" events={events}
        onCreateEvent={() => count('create')} onDateClick={() => count('date')}
        eventDetail={{ onEventChange: (ev, patch) => { count('calDetail'); setEvents((es) => es.map((x) => (x.id === ev.id ? { ...x, ...patch } : x))) } }} />
    </div>
  )
}
// 比排序條件多一欄:「加排序」才不是停用的(E-drag-pointer 要讓焦點停在它上面 —— 清單外、面板裡的控件)
const DRAG_COLS = [...COLS, { accessorKey: 'price', header: '單價', meta: { type: 'number' } }]
function DragScene() {
  const [sorting, setSorting] = React.useState([{ id: 'sku', desc: false }, { id: 'qty', desc: true }])
  return (
    <Popover>
      <PopoverTrigger asChild><Button data-open>排序</Button></PopoverTrigger>
      <PopoverContent id="scene-popover" className="w-auto p-0">
        <DataTableSortManager columns={DRAG_COLS} sorting={sorting} onSortingChange={setSorting} />
      </PopoverContent>
    </Popover>
  )
}
const TAGS = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gamma' }]
function ComboScene() {
  const form = useFormValidation({ initialValues: { tags: ['a'] }, intent: 'update', onSubmit: () => {} })
  return (
    <Shell title="標籤">
      {/* 欄位內搜尋(searchIn="trigger"):清單開著時焦點仍在欄位裡 —— 這一下 Esc 會同時冒泡到欄位的 handler,「一下兩層」才量得到 */}
      <label>標籤<Combobox aria-label="標籤" options={TAGS} searchable searchIn="trigger" {...form.getInputProps('tags')} /></label>
      <p data-tags>{form.values.tags.join(',')}</p>
    </Shell>
  )
}
function PopupScene() {
  const [submits, setSubmits] = React.useState(0)
  const form = useFormValidation({
    initialValues: { owner: '', tags: [], due: '', at: '' },
    validate: {
      owner: (v) => (v ? undefined : '負責人必填'),
      tags: (v) => (v.length ? undefined : '標籤必填'),
      due: (v) => (v ? undefined : '截止日必填'),
      at: (v) => (v ? undefined : '時間必填'),
    },
    onSubmit: () => { setSubmits((n) => n + 1) },
  })
  const err = (k) => (form.errors[k] ? <p role="alert" data-error-for={k}>{form.errors[k]}</p> : null)
  return (
    <form aria-label="必填表單" data-submits={submits} onSubmit={form.handleSubmit}>
      <label>負責人<Select aria-label="負責人" searchable options={[{ value: 'alice', label: 'Alice' }, { value: 'bob', label: 'Bob' }]} {...form.getInputProps('owner')} /></label>{err('owner')}
      <label>標籤<Combobox aria-label="標籤" options={TAGS} {...form.getInputProps('tags')} /></label>{err('tags')}
      <label>截止<DatePicker aria-label="截止日" {...form.getInputProps('due')} value={form.values.due || null} /></label>{err('due')}
      <label>時間<TimePicker aria-label="時間" {...form.getInputProps('at')} /></label>{err('at')}
      <button type="submit" data-submit>送出</button>
      <button type="button" data-after>之後</button>
    </form>
  )
}
// PeoplePicker 放進表單(people-picker.spec.md「放入表單」):單選的值是一個人 → value 取陣列第一個(傳陣列會變成多選);多選直接用陣列
const PEOPLE = [{ name: 'Alice Wang', description: '產品經理' }, { name: 'Bob Lin', description: '前端工程師' }]
function PeopleScene({ multiFirst = false }) {
  const form = useFormValidation({
    initialValues: { lead: [], watchers: [] },
    validate: {
      lead: (v) => (v.length ? undefined : '專案負責人必填'),
      watchers: (v) => (v.length ? undefined : '關注者必填'),
    },
    onSubmit: () => {},
  })
  const err = (k) => (form.errors[k] ? <p role="alert" data-error-for={k}>{form.errors[k]}</p> : null)
  const lead = (
    <React.Fragment key="lead">
      <label>專案負責人<PeoplePicker aria-label="專案負責人" people={PEOPLE} {...form.getInputProps('lead')} value={form.values.lead[0] ?? null} /></label>{err('lead')}
    </React.Fragment>
  )
  const watchers = (
    <React.Fragment key="watchers">
      <label>關注者<PeoplePicker aria-label="關注者" people={PEOPLE} {...form.getInputProps('watchers')} /></label>{err('watchers')}
    </React.Fragment>
  )
  return (
    <form aria-label="人員表單" onSubmit={form.handleSubmit}>
      {multiFirst ? [watchers, lead] : [lead, watchers]}
      <button type="submit" data-submit>送出</button>
      <button type="button" data-after>之後</button>
    </form>
  )
}
function MenuScene() {
  const [open, setOpen] = React.useState(false)
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button data-menu-trigger>更多動作</Button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setOpen(true)}>重新命名</DropdownMenuItem>
          <DropdownMenuItem>複製連結</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={440}>
          <DialogHeader><DialogTitle>重新命名</DialogTitle></DialogHeader>
          <DialogBody><label>名稱<input defaultValue="發布公告草稿" /></label></DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// F-self-focus-return(BL-1367):沒有觸發鈕的三種浮層,內容裡的欄位在 Radix 記開啟者之前就自己拿走焦點。how:auto = autoFocus、effect = 掛上後的 effect 裡 focus()
function SelfFocusScene({ kind, how }) {
  const [open, setOpen] = React.useState(false)
  const [inner, setInner] = React.useState(false)
  window.__closeScene = () => { setInner(false); setOpen(false) }
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'k' && e.ctrlKey) { e.preventDefault(); setOpen(true) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  const fields = <><SelfFocusField how={how} /><Button data-open-inner onClick={() => setInner(true)}>新增分類</Button></>
  return (
    <div>
      <Button data-open onClick={() => setOpen(true)}>新增頻道</Button>
      <Button data-by-key>匯出</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button data-menu-trigger>更多</Button></DropdownMenuTrigger>
        <DropdownMenuContent><DropdownMenuItem onSelect={() => setOpen(true)}>重新命名</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
      {kind === 'dialog' && <Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug" width={440}><DialogHeader><DialogTitle>新增頻道</DialogTitle></DialogHeader><DialogBody>{fields}</DialogBody></DialogContent></Dialog>}
      {kind === 'sheet' && <Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog"><SheetHeader><SheetTitle>新增頻道</SheetTitle></SheetHeader><SheetBody>{fields}</SheetBody></SheetContent></Sheet>}
      {kind === 'popover' && <Popover open={open} onOpenChange={setOpen}><PopoverAnchor><span>頻道</span></PopoverAnchor><PopoverContent id="scene-dialog" aria-label="新增頻道"><PopoverBody>{fields}</PopoverBody></PopoverContent></Popover>}
      <Dialog open={inner} onOpenChange={setInner}>
        <DialogContent id="scene-inner" height="hug" width={360}><DialogHeader><DialogTitle>新增分類</DialogTitle></DialogHeader><DialogBody><SelfFocusField how={how} /></DialogBody></DialogContent>
      </Dialog>
    </div>
  )
}
function SelfFocusField({ how }) {
  const boxRef = React.useRef(null)
  React.useEffect(() => { if (how === 'effect') boxRef.current.querySelector('input').focus() }, [how])
  return <div ref={boxRef}><Input data-self-focus aria-label="名稱" autoFocus={how === 'auto'} /></div>
}
// 附件列「⋯」→ 預覽:FileViewer 由受控 open 開、沒有觸發點,開啟者是會跟著關掉的選單項
function MenuFileViewerScene() {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button data-menu-trigger>附件動作</Button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setOpen(true)}>預覽</DropdownMenuItem>
          <DropdownMenuItem>下載</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen}
        files={[{ id: 'f1', url: 'about:blank', name: '2026-Q3-合約.zip', mimeType: 'application/zip', size: 2048 }]} />
    </div>
  )
}
// 附件檢視器「詳細資訊」的說明欄:離開輸入框才存,改過還沒存時是輸入框自己的一層
function ViewerDescriptionScene() {
  const [open, setOpen] = React.useState(false)
  const [saved, setSaved] = React.useState('封面用這張')
  window.__setDescription = setSaved // 產品晚一點才存完、或別人改了說明(E-viewer-description-late)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <Button data-open onClick={() => setOpen(true)}>看附件</Button>
      <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen}
        files={[{ id: 'f1', url: 'about:blank', name: '商品頁素材.zip', mimeType: 'application/zip', size: 2048, description: saved }]}
        onDescriptionChange={(_id, next) => { window.__calls.viewer = (window.__calls.viewer ?? 0) + 1; window.__lastDescription = next; if (!window.__lateDescription) setSaved(next) }} />
    </div>
  )
}
// 圖片檢視器工具列的縮放比例:按 Enter 或離開才套用,打到一半是輸入框自己的一層
function ViewerZoomScene() {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <Button data-open onClick={() => setOpen(true)}>看封面</Button>
      <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen}
        files={[{ id: 'f1', url: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"/>'), name: '商品封面.svg', mimeType: 'image/svg+xml', size: 2048 }]} />
    </div>
  )
}
// 行事曆「來源」選單的「新增來源」:底部按鈕在同一個 handler 裡收起選單、打開對話框
function MenuSelectScene() {
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const [value, setValue] = React.useState([])
  window.__menuValue = value
  return (
    <div>
      <SelectMenu multiple aria-label="來源" open={menuOpen} onOpenChange={setMenuOpen} value={value} onValueChange={setValue}
        options={[{ value: 'meetings', label: '團隊會議' }, { value: 'tasks', label: '專案任務' }]}
        footer={<Button variant="tertiary" size="sm" data-menu-add onClick={() => { setMenuOpen(false); setOpen(true) }}>新增來源</Button>}>
        <Button data-menu-trigger>來源</Button>
      </SelectMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={440}>
          <DialogHeader><DialogTitle>新增來源</DialogTitle></DialogHeader>
          <DialogBody><label>名稱<input /></label></DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// 單選、底部有產品的按鈕(footer)
function MenuSelectSingleScene() {
  const [value, setValue] = React.useState('')
  const [added, setAdded] = React.useState(0)
  window.__menuSingle = { value, added }
  return (
    <SelectMenu aria-label="倉庫" value={value} onValueChange={setValue} options={[{ value: 'taipei', label: '台北倉' }, { value: 'kaohsiung', label: '高雄倉' }]}
      footer={<Button variant="tertiary" size="sm" data-menu-add onClick={() => setAdded((n) => n + 1)}>新增倉庫</Button>}>
      <Button data-menu-trigger>倉庫</Button>
    </SelectMenu>
  )
}
// 滑鼠打開、滑鼠關掉的對話框;開啟者記自己收到幾次聚焦 / 失焦
function ReturnRingScene() {
  const count = (name) => () => { window.__focusSeen.push(name) }
  window.__focusSeen ??= []
  return (
    <Dialog>
      <DialogTrigger asChild><Button data-ring-opener onFocus={count('focus')} onBlur={count('blur')}>設定</Button></DialogTrigger>
      <DialogContent id="scene-dialog" height="hug" width={440}>
        <DialogHeader><DialogTitle>設定</DialogTitle></DialogHeader>
        <DialogBody><DialogClose asChild><Button data-ring-close>完成</Button></DialogClose></DialogBody>
      </DialogContent>
    </Dialog>
  )
}
const LONG_LINK = ${JSON.stringify(LONG_LINK_TEXT)}
// 交給 TruncatedText 的內容一直是這個元件,換出連結的是它自己(例:網址晚一點才查到;提示裡那一份讀的是同一筆資料)
const linkReaders = new Set()
let innerUrl = null
window.__innerLink = (url) => { innerUrl = url; for (const read of linkReaders) read() }
function InnerLink() {
  const url = React.useSyncExternalStore((read) => { linkReaders.add(read); return () => linkReaders.delete(read) }, () => innerUrl)
  return url ? <a href={url} data-trunc-inner>{LONG_LINK}</a> : '載入中'
}
const INNER_LINK = <InnerLink />
function TruncatedLinkScene() {
  const [ready, setReady] = React.useState(false)
  return (
    <div>
      <button data-trunc-before>前</button>
      <div style={{ width: 120, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><TruncatedText display="block" className="[overflow:hidden] [white-space:nowrap] [text-overflow:ellipsis]"><a href="#report" data-trunc-link>{LONG_LINK}</a></TruncatedText></div>
      <Tooltip><TooltipTrigger asChild><div><input data-trunc-input aria-label="備註" /></div></TooltipTrigger><TooltipContent>整個欄位的補充說明</TooltipContent></Tooltip>
      <button data-trunc-load onClick={() => setReady(true)}>載入</button>
      <div style={{ width: 120 }}><TruncatedText display="block" className="[overflow:hidden] [white-space:nowrap] [text-overflow:ellipsis]">{ready ? <a href="#late" data-trunc-late>{LONG_LINK}</a> : '載入中'}</TruncatedText></div>
      <div style={{ width: 120 }}><TruncatedText display="block" className="[overflow:hidden] [white-space:nowrap] [text-overflow:ellipsis]">{INNER_LINK}</TruncatedText></div>
    </div>
  )
}
const LONG_NAME = ${JSON.stringify(LONG_NAME_TEXT)}, LONG_PERSON = { id: 'long', name: LONG_NAME }
// 表格自己搬焦點(在按鍵處理裡呼叫 focus()),放同一個場景:第一次停上去就要有
const TRUNC_ROWS = [{ id: 'r1', site: 'https://a-very-long-subdomain-name.internal-portal.example.com/x', title: LONG_LINK + LONG_LINK }]
const TRUNC_COLS = [{ id: 'site', accessorKey: 'site', header: '網址', size: 130, meta: { type: 'url' } }, { id: 'title', accessorKey: 'title', header: '標題', size: 130, meta: { type: 'title', onRowOpen: () => {} } }]
function TruncatedHostScene() {
  return (
    <div>
      <button data-host-before>前</button>
      <div style={{ width: 120 }} data-host="link"><LinkInput mode="view" aria-label="網址" value="https://a-very-long-subdomain-name.internal-portal.example.com/x" /></div>
      <div style={{ width: 120 }} data-host="crumb"><Breadcrumb><BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="#crumb" onPointerMoveCapture={() => { window.__crumbGot.push('move') }} onFocusCapture={() => { window.__crumbGot.push('focus') }}>{LONG_LINK}</BreadcrumbLink></BreadcrumbItem></BreadcrumbList></Breadcrumb></div>
      <div style={{ width: 120 }} data-host="single"><PeoplePicker multiple={false} aria-label="負責人" people={[LONG_PERSON]} value={LONG_PERSON} onChange={() => {}} /></div>
      <div style={{ width: 120 }} data-host="sole"><PeoplePicker multiple aria-label="參與者" people={[LONG_PERSON]} value={[LONG_PERSON]} onChange={() => {}} /></div>
      <div style={{ width: 400 }} data-host="table"><DataTable maxHeight="none" columns={TRUNC_COLS} data={TRUNC_ROWS} getRowId={(row) => row.id} /></div>
      <button data-host-after>後</button>
    </div>
  )
}
// 焦點停在欄位或按鈕自己身上、字放不下(BL-1353)
function TruncatedStopsScene() {
  const box = (name, node, width = 90) => <div style={{ width }} data-host={name}>{node}</div>
  return (
    <div>
      <button data-host-before>前</button>
      {box('select', <Select mode="readonly" aria-label="客戶" value="a" options={[{ value: 'a', label: LONG_LINK }]} />)}
      {box('avatar', <Select mode="readonly" aria-label="供應商" value="a" options={[{ value: 'a', label: LONG_LINK, startContent: <Avatar size={16} alt="恆昌" /> }]} />)}
      {box('date', <DatePicker mode="readonly" aria-label="交期" value="2026-06-10" />, 70)}
      {box('range', <DatePickerRange mode="readonly" aria-label="期間" value={['2026-06-10', '2026-06-20']} />, 120)}
      {box('number', <NumberInput mode="readonly" aria-label="金額" value={123456789012} />, 70)}
      {box('time', <TimePicker aria-label="開始" showSeconds value="14:30:25" onChange={() => {}} />, 70)}
      {box('dateEdit', <DatePicker aria-label="截止日" value="2026-06-10" onChange={() => {}} />, 70)}
      {box('rangeEdit', <DatePickerRange aria-label="檔期" value={['2026-06-10', '2026-06-20']} onChange={() => {}} />, 120)}
      {box('header', <DataTable maxHeight="none" columns={[{ accessorKey: 'name', header: LONG_LINK, meta: { type: 'string', width: 110 } }]} data={[]} getRowId={(row) => row.id} />, 112)}
      {box('squeezed', <DataTable maxHeight="none" columns={[{ accessorKey: 'name', header: '預計交貨日', meta: { type: 'string', width: 110 } }]} data={[]} getRowId={(row) => row.id} />, 112)}
      {box('agent', <AgentPanelHeader title={LONG_LINK} conversations={[]} onNewConversation={() => {}} onClose={() => {}} />, 240)}
      {box('fits', <Select mode="readonly" aria-label="狀態" value="a" options={[{ value: 'a', label: '完成' }]} />)}
      {/* 字在原生輸入框裡:滑過外框任何一處都出(內距、圖示) */}
      <div style={{ marginLeft: 300 }}>
        {['readonly', 'disabled', 'edit'].map((mode) => box('input-' + mode, <Input mode={mode} aria-label="品名" startIcon={Search} defaultValue={LONG_LINK} />, 120))}
        {box('input-inner', <Input mode="readonly" aria-label="廠商" startContent={<Tooltip><TooltipTrigger asChild><button type="button" data-inner-tip>查</button></TooltipTrigger><TooltipContent>查廠商</TooltipContent></Tooltip>} defaultValue={LONG_LINK} />, 120)}
        {box('input-reason', <Tooltip><TooltipTrigger asChild><div><Input mode="disabled" aria-label="單價" startIcon={Search} defaultValue={LONG_LINK} /></div></TooltipTrigger><TooltipContent>送審中不能改</TooltipContent></Tooltip>, 120)}
      </div>
      <button data-host-after>後</button>
    </div>
  )
}
// 欄位原地換模式:放字的那一格整個換成新的(BL-1450)
function TruncatedModesScene() {
  const [mode, setMode] = React.useState('edit')
  React.useEffect(() => { window.__fieldMode = setMode }, [])
  const box = (name, node, width = 90) => <div style={{ width }} data-host={name}>{node}</div>
  return (
    <div>
      <button data-host-before>前</button>
      {box('select', <Select mode={mode} aria-label="客戶" value="a" options={[{ value: 'a', label: LONG_LINK }]} onChange={() => {}} />)}
      {box('any', <Combobox multiple mode={mode} unrestricted unrestrictedLabel={LONG_LINK} aria-label="地區" value={['__unrestricted__']} options={[{ value: 'a', label: '北區' }]} onChange={() => {}} />)}
      {box('date', <DatePicker mode={mode} aria-label="截止日" value="2026-06-10" onChange={() => {}} />, 70)}
      {box('range', <DatePickerRange mode={mode} aria-label="檔期" value={['2026-06-10', '2026-06-20']} onChange={() => {}} />, 120)}
      {box('time', <TimePicker mode={mode} aria-label="開始" showSeconds value="14:30:25" onChange={() => {}} />, 70)}
      <button data-host-after>後</button>
    </div>
  )
}
// 裡面的字不只一段、或旁邊有頭像的欄位:滑過外框也要出整個值(BL-1432、BL-1433),放得下的不出
const OWN_OPTIONS = [{ value: 'a', label: LONG_LINK }], ownValue = (o) => <span className="flex w-full min-w-0"><TruncatedText>{o.label}</TruncatedText></span>
function TruncatedFramesScene() {
  const [full, setFull] = React.useState(LONG_LINK + '甲')
  React.useEffect(() => { window.setTipFull = setFull }, [])
  const box = (name, node, width = 120) => <div key={name} style={{ width }} data-host={'input-' + name}>{node}</div>
  return (
    <div style={{ marginLeft: 300 }}>
      <button data-host-before>前</button>
      {['readonly', 'disabled'].map((mode) => [
        box('range-' + mode, <DatePickerRange mode={mode} aria-label="期間" value={['2026-06-10', '2026-06-20']} />),
        box('person-' + mode, <PeoplePicker mode={mode} aria-label="負責人" people={[LONG_PERSON]} value={LONG_PERSON} />),
        box('sole-' + mode, <PeoplePicker mode={mode} aria-label="協作者" people={[LONG_PERSON]} value={[LONG_PERSON]} />),
      ])}
      {box('inStop', <div tabIndex={0}><PeoplePicker mode="readonly" aria-label="負責人" people={[LONG_PERSON]} value={LONG_PERSON} /></div>)}
      {box('link-disabled', <LinkInput mode="disabled" aria-label="文件" value={LONG_LINK} />)}
      {/* 值由別人畫的有框欄位:也由整個欄位出(BL-1450) */}
      {['edit', 'readonly', 'disabled'].map((mode) => [
        box('own-' + mode, <Select mode={mode} aria-label="上層任務" value="a" options={OWN_OPTIONS} selectedItemRenderer={ownValue} onChange={() => {}} />),
        box('bare-' + mode, <Select mode={mode} aria-label="專案" value="a" options={OWN_OPTIONS} selectedItemRenderer={(o) => <span className="truncate min-w-0">{o.label}</span>} onChange={() => {}} />),
        // 畫的字跟選項名稱不同;兩段字只有第二段放不下 → 出的是被截斷的那一段
        box('code-' + mode, <Select mode={mode} aria-label="工單" value="a" options={[{ value: 'a', label: 'PRJ-1204' }]} selectedItemRenderer={() => <span className="flex w-full min-w-0"><TruncatedText>{LONG_LINK}</TruncatedText></span>} onChange={() => {}} />),
        box('second-' + mode, <Select mode={mode} aria-label="會簽" value="a" options={[{ value: 'a', label: '對帳' }]} selectedItemRenderer={(o) => <span className="flex w-full min-w-0 gap-2"><span className="truncate shrink-0">{o.label}</span><span className="truncate min-w-0">{LONG_LINK}</span></span>} onChange={() => {}} />, 150),
      ])}
      {/* 提示開著時那一格變了:只換另給的全文;寬變窄,第一段也放不下 */}
      {box('full-edit', <Select aria-label="備註" value="a" options={OWN_OPTIONS} selectedItemRenderer={() => <span className="flex w-full min-w-0"><TruncatedText tooltip={full}>{LONG_LINK}</TruncatedText></span>} onChange={() => {}} />)}
      {box('wide-edit', <Select aria-label="分攤" value="a" options={OWN_OPTIONS} selectedItemRenderer={() => <span className="flex w-full min-w-0 gap-2"><span className="truncate shrink-0" style={{ maxWidth: '50%' }}>會計部月結對帳</span><span className="truncate min-w-0">{LONG_LINK}</span></span>} onChange={() => {}} />, 330)}
      {box('person-edit', <PeoplePicker mode="edit" clearable aria-label="負責人" people={[LONG_PERSON]} value={LONG_PERSON} onChange={() => {}} />, 150)}
      {box('sole-edit', <PeoplePicker mode="edit" multiple aria-label="協作者" people={[LONG_PERSON]} value={[LONG_PERSON]} onChange={() => {}} />)}
      {['edit', 'readonly'].map((mode) => box('link-' + mode, <LinkInput mode={mode} aria-label="網址" label={LONG_LINK} value="https://example.com/report" onChange={() => {}} />))}
      {box('range-edit', <DatePickerRange aria-label="檔期" value={['2026-06-10', '2026-06-20']} onChange={() => {}} />)}
      <div style={{ position: 'fixed', top: 0, left: 460 }}>{box('own-top', <Select aria-label="貼著上緣" value="a" options={OWN_OPTIONS} selectedItemRenderer={ownValue} onChange={() => {}} />)}</div>
      {box('fitsRange', <DatePickerRange mode="readonly" aria-label="期間" value={['2026-06-10', '2026-06-20']} />, 280)}
      {box('fitsPerson', <PeoplePicker mode="readonly" aria-label="負責人" people={[LONG_PERSON]} value={{ id: 'short', name: '王明' }} />)}
      <button data-host-after>後</button>
    </div>
  )
}
// 單選用標籤顯示:全文由整個欄位出,點標籤照樣開清單(BL-1450)
const UP_OPTIONS = [0, 1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: (n + 1) + ' 區經銷通路季度促銷活動專案與後續檢討報告' }))
function TruncatedTagScene() {
  const field = (name, label, width, props) => <div key={name} style={{ width, marginBottom: 16 }} data-host={'tag-' + name}><Select display="tag" aria-label="階段" value="a" options={[{ value: 'a', label }, { value: 'b', label: '完成' }]} onChange={() => {}} {...props} /></div>
  return <div style={{ margin: '120px 0 0 300px' }}>{field('long', LONG_LINK, 120)}{field('clear', LONG_LINK, 160, { clearable: true })}{field('fits', '驗收', 200)}
    <div style={{ position: 'absolute', top: 60, left: 560, display: 'grid', gridTemplateColumns: 'repeat(3, 120px)', gap: 32 }}>{['edit', 'readonly', 'disabled'].map((mode) => ['sm', 'md', 'lg'].map((size) => field(mode + '-' + size, LONG_LINK, 120, { mode, size })))}</div>
    <div style={{ width: 200, marginBottom: 16 }} data-host="tag-multi"><Combobox aria-label="標籤" searchable searchIn="trigger" value={['a']} options={[{ value: 'a', label: '驗收' }]} onChange={() => {}} /></div>
    <div style={{ width: 240 }} data-host="tag-people"><PeoplePicker multiple multiDisplay="pill" aria-label="協作者" people={[LONG_PERSON]} value={[LONG_PERSON]} onChange={() => {}} /></div>
    <div style={{ position: 'fixed', bottom: 110, left: 200, width: 190 }} data-host="tag-up"><Combobox aria-label="往上開" value={['0']} options={UP_OPTIONS} onChange={() => {}} /></div>
    <div style={{ position: 'fixed', bottom: 110, left: 700, width: 190 }} data-host="tag-upwrap"><Combobox aria-label="往上開、換行" wrap searchable searchIn="trigger" value={['0', '1']} options={UP_OPTIONS} onChange={() => {}} /></div>
  </div>
}
// 就地編輯的表格:停點是格子自己,字由格裡的元件畫(BL-1366);寬 240 → 後面幾欄要捲進來才看得到
const CELL_COLS = [
  { accessorKey: 'name', header: '品項', meta: { type: 'string', width: 110, editable: true } }, { accessorKey: 'step', header: '階段', meta: { type: 'select', width: 110, editable: true, options: [{ value: 'a', label: LONG_LINK }, { value: 'b', label: '完成' }] } },
  { accessorKey: 'total', header: '金額', meta: { type: 'number', width: 110, editable: true } }, { accessorKey: 'owner', header: '負責人', meta: { type: 'person', width: 110, editable: true, people: [LONG_PERSON] } },
  { accessorKey: 'tags', header: '標籤', meta: { type: 'multiSelect', width: 110, editable: true, options: [{ value: 'a', label: LONG_LINK }] } },
]
const CELL_ROWS = [{ id: 'r1', name: LONG_LINK, step: 'a', total: 123456789012345, owner: LONG_PERSON, tags: ['a'] }, { id: 'r2', name: '螺絲', step: 'b', total: 12, owner: null, tags: [] }]
function TruncatedCellsScene() {
  const [rows, setRows] = React.useState(CELL_ROWS)
  React.useEffect(() => { window.__cellName = (name) => setRows((prev) => prev.map((row) => (row.id === 'r1' ? { ...row, name } : row))) }, [])
  return (
    <div>
      <button data-host-before>前</button>
      <div style={{ width: 240 }}><DataTable inlineEdit maxHeight="none" columns={CELL_COLS} data={rows} getRowId={(row) => row.id} onCellCommit={() => {}} /></div>
      <button data-host-after>後</button>
    </div>
  )
}
// 有標題的 Popover 裡的按鈕打開對話框:焦點搬進對話框,Popover 跟著關。heading = 不放標題列,名字用頁面上的標題(BL-1025)
function PopoverOpensDialogScene({ heading }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div>
      {heading && <h2 id="scene-heading">合約清單</h2>}
      <Popover>
        <PopoverTrigger asChild><Button data-menu-trigger>檢視設定</Button></PopoverTrigger>
        <PopoverContent aria-labelledby={heading ? 'scene-heading' : undefined}>
          {!heading && <PopoverHeader><PopoverTitle>檢視設定</PopoverTitle></PopoverHeader>}
          <PopoverBody><Button data-menu-add onClick={() => setOpen(true)}>另存新檢視</Button></PopoverBody>
        </PopoverContent>
      </Popover>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={440}>
          <DialogHeader><DialogTitle>另存新檢視</DialogTitle></DialogHeader>
          <DialogBody><label>名稱<input /></label></DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// F-opener-gone(BL-1031):打開對話框的那一顆,關掉時停用了或不見了。how:disabled = 清空後自己停用;trigger = 同,用 DialogTrigger;late = 按過的那一顆先不見,之後才由程式打開 DialogTrigger 那一個;off = 觸發鈕停用著,按另一顆同一下拿掉自己又打開;removed = 清空後連同它那一格都不畫;
// row = 產品自己做的清單(沒接移除接力)刪中間一列;rowmenu / rowctx = 同,刪除在每一列自己的「⋯」選單 / 右鍵選單裡(選單跟著那一列一起不見);listmenu = 對話框裡沒有搜尋框的清單,用「⋯」刪掉最後一列;pair = 清空後連排在它前面的那一顆也不畫;menu = 選單項清空、觸發鈕停用;boxed = 整塊放在外層對話框裡、後面沒有別的控件;vanish = 按了自己就不畫(對話框記不到開啟者);alert = Alert 的動作同一下關掉 Alert 又開對話框
function OpenerGoneScene({ how: name }) {
  const how = name.replace(/far$/, ''), far = how !== name || how === 'rowmenulist' // far = 清單會捲,那一列真的捲到看不到
  const [rows, setRows] = React.useState(how.startsWith('row') ? ['舊合約', '報價單', '保固書'] : how === 'listmenu' ? ['報價單'] : ['舊合約', '報價單'])
  const [asking, setAsking] = React.useState(false)
  const [outer, setOuter] = React.useState(false)
  const [failed, setFailed] = React.useState(true)
  if (how === 'boxed' || how === 'listmenu') window.__closeScene = () => setOuter(false)
  if (how.startsWith('row')) window.__dropRow = () => setRows((all) => all.filter((r) => r !== '報價單')) // 選單還開著、沒有人要它關,那一列就整個拿掉
  const empty = rows.length === 0 || how === 'off'
  const ask = <Button data-act="clear" variant="tertiary" disabled={empty} onClick={() => setAsking(true)}>全部清空</Button>
  const dialog = (trigger) => (
    <Dialog open={asking} onOpenChange={setAsking}>{trigger && <DialogTrigger asChild><Button data-act="clear" variant="tertiary" disabled={empty}>全部清空</Button></DialogTrigger>}
      <DialogContent id="scene-dialog" height="hug" width={440}><DialogHeader><DialogTitle>清空清單?</DialogTitle></DialogHeader><DialogBody>清空後無法復原。</DialogBody>
        <DialogFooter><Button variant="tertiary" onClick={() => setAsking(false)}>取消</Button><Button data-act="confirm" onClick={() => { setRows(how === 'row' ? rows.filter((r) => r !== '報價單') : []); setAsking(false) }}>清空</Button></DialogFooter></DialogContent>
    </Dialog>
  )
  const [again, setAgain] = React.useState(false)
  if (how === 'rowmenuagain') window.__reopen = () => setAgain(true)
  if (how === 'late') window.__reopen = () => setAsking(true) // 按過的那一顆早就不在了,之後才由程式打開
  // rowmenuown = 選項擋掉預設,自己刪那一列、不關選單;rowmenukeep = 選一項選單留著,接著旁邊另一塊在捲;rowmenulist = 同,捲的是這份清單自己;rowmenuagain = 關過一次再由程式打開
  const own = (r) => <DropdownMenu {...(how === 'rowmenuagain' && r === '報價單' ? { open: again, onOpenChange: setAgain } : {})}><DropdownMenuTrigger asChild><Button size="xs" variant="tertiary" data-act={r === '報價單' ? 'clear' : undefined}>更多{r}</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-act="confirm" onSelect={(e) => { e.preventDefault(); if (how === 'rowmenuown') setRows(rows.filter((x) => x !== r)) }}>{how === 'rowmenuown' ? '刪除' : '釘選'}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  const more = (r) => ['rowmenuown', 'rowmenukeep', 'rowmenulist', 'rowmenuagain'].includes(how) ? own(r) : <DropdownMenu><DropdownMenuTrigger asChild><Button size="xs" variant="tertiary" data-act={r === '報價單' ? 'clear' : undefined}>更多{r}</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-act="confirm" onSelect={() => setRows(rows.filter((x) => x !== r))}>刪除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  const byRightClick = (r) => <ContextMenu><ContextMenuTrigger asChild><Button size="xs" variant="tertiary" data-act={r === '報價單' ? 'clear' : undefined}>預覽{r}</Button></ContextMenuTrigger><ContextMenuContent><DropdownMenuItem data-act="confirm" onSelect={() => setRows(rows.filter((x) => x !== r))}>刪除</DropdownMenuItem></ContextMenuContent></ContextMenu>
  const page = how === 'listmenu' ? <CommandRoot label="文件"><CommandList><CommandGroup>{rows.map((r) => <CommandItem key={r} value={r} endContent={more(r)}>{r}</CommandItem>)}</CommandGroup></CommandList></CommandRoot> : (
    <div>
      {how === 'alert' && failed && <Alert variant="error" dismissible={false} title="沒有匯入成功" endContent={<Button size="xs" variant="tertiary" data-act="clear" onClick={() => { setFailed(false); setAsking(true) }}>看原因</Button>} />}
      <div style={{ display: 'flex' }}>
        {/* 排在最前面:猜它的話會落在「匯入」,跟觸發鈕分得開 */}
        {(how === 'late' || how === 'off') && failed && <Button variant="tertiary" data-act="gone" onClick={() => { setFailed(false); if (how === 'off') setAsking(true) }}>前往清單</Button>}
        <Button variant="tertiary">匯入</Button>
        {how === 'trigger' || how === 'late' || how === 'off' ? dialog(true)
          : how === 'menu' ? <DropdownMenu><DropdownMenuTrigger asChild><Button data-act="clear" variant="tertiary" disabled={empty}>更多</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-act="confirm" onSelect={() => setRows([])}>全部清空</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          : how === 'removed' ? !empty && <span>{ask}</span>
          : how === 'vanish' ? !asking && !empty && <span>{ask}</span>
          : how === 'pair' ? <>{!empty && <Button variant="tertiary">匯出</Button>}{!empty && ask}<Button variant="tertiary">說明</Button></>
          : how !== 'alert' && !how.startsWith('row') && ask}</div>
      <ul {...(far && { 'data-act': 'scroller', style: { height: 60, overflowY: 'auto' } })}>{rows.map((r) => <li key={r}>{r}{how.startsWith('rowmenu') && more(r)}{how === 'rowctx' && byRightClick(r)}{how === 'row' && <Button size="xs" variant="tertiary" data-act={r === '報價單' ? 'clear' : undefined} onClick={() => setAsking(true)}>刪除{r}</Button>}</li>)}{far && <li style={{ height: 300 }}>以上是全部</li>}</ul>
      {how !== 'boxed' && <Button variant="tertiary" data-act="add">新增項目</Button>}
      {how !== 'trigger' && how !== 'late' && how !== 'off' && how !== 'menu' && !/^row./.test(how) && dialog(false)}
      {how === 'rowmenukeep' && <div data-act="scroller" style={{ height: 60, overflowY: 'auto' }}><div style={{ height: 400 }}>很長的說明</div></div>}
    </div>
  )
  return how !== 'boxed' && how !== 'listmenu' ? page : (
    <div><Button data-act="outer" onClick={() => setOuter(true)}>管理清單</Button>
      <Dialog open={outer} onOpenChange={setOuter}><DialogContent height="hug" width={560}><DialogHeader><DialogTitle>管理清單</DialogTitle></DialogHeader><DialogBody>{page}</DialogBody>{how === 'listmenu' && <DialogFooter><Button variant="tertiary">取消</Button><Button>儲存</Button></DialogFooter>}</DialogContent></Dialog></div>
  )
}
// F-more-gone(BL-1450):對話框裡「更多」開著時,整份(all)或只有打開它的那顆鈕(trigger)不見;pick = 選了一項,鈕跟著不見;stay = 鈕不見、產品不肯關;
// swap = 換成另一顆同樣的鈕、wait = 鈕自己重新載入(Suspense 只包它),都不算不見
const MORE_NEVER = new Promise(() => {})
function MoreName({ wait }) { if (wait) throw MORE_NEVER; return '更多' }
function MoreGoneScene({ how }) {
  const [on, setOn] = React.useState(true)
  const [more, setMore] = React.useState(false)
  const [part, kind] = how.split('-')
  const [open, setOpen] = React.useState(true)
  window.__moreGone = () => setOn(false)
  React.useEffect(() => { window.__moreClosed = 0 }, [])
  window.__closeScene = () => setOpen(false)
  const [Root, Trigger, Content] = kind === 'popover' ? [Popover, PopoverTrigger, PopoverContent] : [DropdownMenu, DropdownMenuTrigger, DropdownMenuContent]
  return (
    <div><Button>頁面上的鈕</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug" width={560}><DialogHeader><DialogTitle>管理清單</DialogTitle></DialogHeader><DialogBody>
      <Button variant="tertiary">匯入</Button>
      {(on || part !== 'all') && <Root open={more} onOpenChange={(next) => { if (!next) window.__moreClosed++; if (next || part !== 'stay') setMore(next) }}>
        <React.Suspense fallback={<i>載入中</i>}>{(on || !['trigger', 'pick', 'stay'].includes(part)) && <Trigger asChild key={part === 'swap' && String(on)}><Button data-act="clear" variant="tertiary"><MoreName wait={part === 'wait' && !on} /></Button></Trigger>}</React.Suspense>
        <Content aria-label="更多">{kind === 'popover' ? <Button data-act="confirm">匯出</Button> : <DropdownMenuItem data-act="confirm" onSelect={() => { if (part === 'pick') setOn(false) }}>匯出</DropdownMenuItem>}</Content></Root>}
      <Button variant="tertiary">新增項目</Button>
    </DialogBody></DialogContent></Dialog></div>
  )
}
// F-opener-gone:一個對話框的按鈕同一下關掉自己、打開下一個(建立專案 → 邀請成員 → 建好了);下一個記到的開啟者跟著前一個對話框一起不見。
// created = 做到最後一步之後「新增專案」就不能按了
function DialogChainScene({ created }) {
  const [step, setStep] = React.useState(0)
  const [done, setDone] = React.useState(false)
  const go = (next) => { if (created && next === 3) setDone(true); setStep(next) }
  return (
    <div style={{ display: 'flex' }}><Button variant="tertiary">匯入</Button><Button data-act="clear" disabled={done} onClick={() => go(1)}>新增專案</Button><Button variant="tertiary">說明</Button>
      {['建立專案', '邀請成員', '專案建好了'].map((title, i) => (
        <Dialog key={title} open={step === i + 1} onOpenChange={(open) => { if (!open) go(0) }}>
          <DialogContent id={'chain-' + (i + 1)} height="hug" width={440}><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader><DialogBody>還能回來改。</DialogBody>
            <DialogFooter>{i === 1 && <Button variant="tertiary" data-act="back" onClick={() => go(1)}>上一步</Button>}<Button data-act={'next-' + (i + 1)} onClick={() => go(i === 2 ? 0 : i + 2)}>{i === 2 ? '完成' : '下一步'}</Button></DialogFooter></DialogContent>
        </Dialog>
      ))}
    </div>
  )
}
// F-opener-gone:AppShell 畫的頁面(「跳到主要內容」是第一站)。確認之後 swap = 換到另一頁(每一頁自己畫 AppShell);不 swap = 同一頁,唯一的按鈕清完就不畫、整頁只剩「跳到主要內容」
function PageSceneInShell({ swap }) {
  const [done, setDone] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const inside = !done ? <Button data-act="clear" onClick={() => setAsking(true)}>清除暫存</Button> : swap ? <Button>新增專案</Button> : <p>已經沒有暫存。</p>
  const key = done ? 'next' : 'here'
  return (
    <div>
      {swap === 'main' ? <><header><Button>說明</Button></header><div><main key={key}>{inside}</main></div></>
        : swap ? <SidebarProvider key={key}><AppShell mainMinWidth={300} header={<SidebarTrigger />} sidebar={<Sidebar collapsible="icon"><SidebarContent /></Sidebar>}>{inside}</AppShell></SidebarProvider>
        : <AppShell mainMinWidth={300}>{inside}</AppShell>}
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent id="scene-dialog" height="hug" width={440}><DialogHeader><DialogTitle>清除暫存?</DialogTitle></DialogHeader><DialogBody>清除後要重新下載。</DialogBody>
        <DialogFooter><Button data-act="confirm" onClick={() => { setDone(true); setAsking(false) }}>清除</Button></DialogFooter></DialogContent></Dialog>
    </div>
  )
}
// F-scroll-away(BL-1234):列上的「⋯」開著選單 / Popover(或焦點只停在它上面)時把那一列捲走。kind:menu / popover = 虛擬捲動的表格;list = 一般會捲的清單(列一直都在)
// anchored = 沒有觸發鈕、由產品自己打開的 Popover:沒有 aria-controls 可以往回找,表格只靠打開時的紀錄認得它是哪一列的
// (只量滑鼠打開的:鍵盤打開的弄壞時,焦點把畫面一起拉回去,滾輪等不到位置 → 變成沒量到,不是紅)
function AnchoredNote({ children }) {
  const [open, setOpen] = React.useState(false)
  return <Popover open={open} onOpenChange={setOpen}><PopoverAnchor asChild>{React.cloneElement(children, { onClick: () => setOpen(true) })}</PopoverAnchor><PopoverContent id="scene-popover" data-away-layer aria-label="備註"><input aria-label="備註" /></PopoverContent></Popover>
}
const FAR_ROWS = Array.from({ length: 200 }, (_, i) => ({ id: 'far-' + i, name: '第 ' + (i + 1) + ' 筆' }))
// 用 startTransition 換資料、後面的內容第一遍還沒好:畫好的那一遍整個丟掉,好了再重來一遍才換上(hold = 等到量完才放行)
function LateContent({ job }) {
  React.useEffect(() => { job?.shown() }, [job])
  if (job && !job.ready) throw (job.wait ??= new Promise((go) => { job.go = () => { job.ready = true; go() }; if (!job.hold) setTimeout(job.go, 50) }))
  return null
}
function ScrollAwayScene({ kind }) {
  const [rows, setRows] = React.useState(FAR_ROWS), [job, setJob] = React.useState(null)
  const change = (how) => setRows((all) => how === 'drop' ? all.filter((r) => r.id !== 'far-2') : [...(how === 'prepend' ? [{ id: 'far-new', name: '新的一筆' }] : []), ...all.map((r) => ({ ...r }))])
  window.__refresh = (how) => how === 'redone' ? new Promise((shown) => React.startTransition(() => { change('prepend'); setJob({ shown }) })) : change(how)
  const more = (r) => <Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + r.name} />
  // 名片:滑過才開,由使用端按住不收(open)才量得到捲走之後;滑鼠點過裡面的按鈕,焦點就在裡面
  const actions = (r) => kind === 'card' ? (r.id !== 'far-2' ? more(r) : <HoverCard open><HoverCardTrigger asChild>{more(r)}</HoverCardTrigger><HoverCardContent data-away-layer><Button size="xs" onClick={() => count('awayCopy')}>移出專案</Button></HoverCardContent></HoverCard>)
    : kind === 'popover'
    ? <Popover><PopoverTrigger asChild>{more(r)}</PopoverTrigger><PopoverContent id="scene-popover" data-away-layer aria-label="備註"><input aria-label="備註" /></PopoverContent></Popover>
    : kind === 'anchored' ? <AnchoredNote>{more(r)}</AnchoredNote>
    : <DropdownMenu><DropdownMenuTrigger asChild>{more(r)}</DropdownMenuTrigger><DropdownMenuContent data-away-layer><DropdownMenuItem onSelect={() => count('awayCopy')}>複製</DropdownMenuItem><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  return (
    <div style={{ width: 560 }}><input data-act="elsewhere" aria-label="搜尋" />
      {kind === 'list' || kind === 'card'
        ? <div data-away-box style={{ height: 320, overflowY: 'auto' }}>{rows.slice(0, 80).map((r, i) => <div key={r.id} data-row-index={i} style={{ height: 40 }}>{r.name}{actions(r)}</div>)}</div>
        : <DataTable aria-label="訂單" data={rows} columns={[{ accessorKey: 'name', header: '名稱', meta: { type: 'string' } }]} getRowId={(r) => r.id} maxHeight={360} rowActions={actions} />}
      <React.Suspense><LateContent job={job} /></React.Suspense>
    </div>
  )
}
function RemoveScene() {
  const [files, setFiles] = React.useState([
    { id: 'f1', name: 'spec.pdf', status: 'completed' }, { id: 'f2', name: 'mockup.png', status: 'completed' }, { id: 'f3', name: 'notes.md', status: 'completed' },
  ])
  return <FileUpload files={files} onRemove={(id) => setFiles((fs) => fs.filter((f) => f.id !== id))} />
}
// F-remove-list-*:產品自組清單用公開做法 focusAfterCollectionRemoval(keyboard-model-canonical.md「鍵盤移除接力」;
// 下游工作區的成員清單 = ul + 列尾 ×,owner = 上方新增欄位)。列後面那一份是量寬用的隱形 ×(同 DataTable 表頭的 rowActions 佔位:
// visibility hidden、有盒子、也掛 data-collection-remove)—— 排在列後面,漏篩 visibility 時「最後一列」的下一顆會是它
const MEMBERS = [{ id: 'm1', name: '王小明' }, { id: 'm2', name: '陳大文' }, { id: 'm3', name: '張美玲' }]
function MemberListScene() {
  const [members, setMembers] = React.useState(MEMBERS)
  const listRef = React.useRef(null)
  const ownerRef = React.useRef(null)
  const remove = (event, id) => {
    count('memberRemove')
    focusAfterCollectionRemoval(listRef.current, { removed: event.currentTarget, fallback: ownerRef.current })
    setMembers((ms) => ms.filter((m) => m.id !== id))
  }
  return (
    <div>
      <input ref={ownerRef} aria-label="新增成員" />
      {members.length > 0 ? (
        <ul ref={listRef} data-member-list>
          {members.map((m) => (
            <li key={m.id}>{m.name}<Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + m.name} data-collection-remove onClick={(e) => remove(e, m.id)} /></li>
          ))}
          <li aria-hidden="true" style={{ visibility: 'hidden' }}>
            {members.map((m) => <button key={m.id} type="button" tabIndex={-1} data-collection-remove>量寬 {m.name}</button>)}
          </li>
        </ul>
      ) : <p data-member-empty>還沒有成員</p>}
    </div>
  )
}
// F-remove-menu / F-remove-confirm(2026-11-29,BL-064):同一種成員清單,每一列一顆「⋯」;從選單直接移除、或經確認框移除。清單後面還有一顆按鈕:移除最後一列時要回清單裡的上一列,不是跑到那一顆。
// 產品在選單項 onSelect / 確認框「移除」裡、更新資料之前呼叫公開做法,selector 指到每一列的 ⋯(浮層關閉後焦點本來要回去的那一顆)
// late = 等伺服器回應才拿掉(回應由檢查叫 __respond 放行,不靠計時)
function RowMenuScene({ late }) {
  const [members, setMembers] = React.useState(MEMBERS)
  const [confirming, setConfirming] = React.useState(null)
  const listRef = React.useRef(null)
  const ownerRef = React.useRef(null)
  const relay = (removed) => focusAfterCollectionRemoval(listRef.current, { removed, fallback: ownerRef.current, selector: '[data-row-menu]' })
  const drop = (id) => setMembers((ms) => ms.filter((m) => m.id !== id))
  window.__join = () => setMembers((ms) => ms.flatMap((m) => m.id === 'm2' ? [m, { id: 'm4', name: '李雅婷' }] : [m]))
  const removeMember = (id) => { count('menuRemove'); if (late) window.__respond = () => drop(id); else drop(id) }
  return (
    <div>
      <input ref={ownerRef} aria-label="新增成員" />
      {members.length > 0 ? (
        <ul ref={listRef} data-menu-list>
          {members.map((m) => (
            <li key={m.id}>{m.name}
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + m.name} data-row-menu /></DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={(event) => { relay(event.currentTarget); removeMember(m.id) }}>移除</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setConfirming(m)}>移除並通知…</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      ) : <p data-member-empty>還沒有成員</p>}
      <Button variant="tertiary">匯出名單</Button>
      <Dialog open={!!confirming} onOpenChange={(o) => { if (!o) setConfirming(null) }}>
        <DialogContent id="scene-dialog" height="hug" width={440}>
          <DialogHeader><DialogTitle>移除成員</DialogTitle></DialogHeader>
          <DialogBody>移除後會寄通知給 {confirming ? confirming.name : ''}。</DialogBody>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setConfirming(null)}>取消</Button>
            <Button variant="primary" data-confirm onClick={() => { relay(); removeMember(confirming.id); setConfirming(null) }}>移除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// F-remove-table-*(2026-11-29,BL-062):DataTable 內建接力 —— rowActions 的 × 只更新資料、不呼叫公開做法
const RECIPIENTS = [{ id: 'p1', name: '王小明', email: 'ming@acme.com' }, { id: 'p2', name: '陳大文', email: 'david@acme.com' }, { id: 'p3', name: '張美玲', email: 'meiling@acme.com' }]
const RCOLS = [{ accessorKey: 'name', header: '姓名', meta: { type: 'string' } }, { accessorKey: 'email', header: 'Email', meta: { type: 'string' } }]
function TableRemoveScene() {
  const [rows, setRows] = React.useState(RECIPIENTS)
  return (
    <div data-table-remove>
      <DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none"
        rowActions={(r) => {
          const drop = () => { count('tableRemove'); setRows((rs) => rs.filter((x) => x.id !== r.id)) }
          return <>
            <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} onClick={drop} />
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + r.name} /></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={drop}>移除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </>
        }} />
    </div>
  )
}
// F-table-fold(BL-1450):兩層的樹狀表;「移除」只有最外層的組與人有,裡面那一組沒有。有排序(子列換了順序)、有篩選時,套件會重建上層那一列。window.__foldRows 由程式收起、window.__moveUnder 把人移到收著的那一組底下
const FOLD_TREE = [{ id: 'g1', name: '採購組', subs: [{ id: 'g2', name: '比價小組', subs: [{ id: 'p2', name: '陳大文' }] }, { id: 'p1', name: '王小明' }] }, { id: 'p3', name: '張美玲' }]
const FOLD_LONG = [{ id: 'g1', name: '採購組', subs: Array.from({ length: 8 }, (_, i) => ({ id: 'k' + i, name: '成員' + i })) }]
const FOLD_COL = { ...RCOLS[0], filterFn: () => true, sortFn: (a, b) => (a.original.name < b.original.name ? -1 : 1) }
function TableFoldScene({ state, data = FOLD_TREE, ...rest }) {
  const [rows, setRows] = React.useState(data)
  const [expanded, setExpanded] = React.useState({ g1: true, g2: true })
  window.__foldRows = (...ids) => setExpanded((open) => ({ ...open, ...Object.fromEntries(ids.map((id) => [id, false])) }))
  window.__moveUnder = () => setRows(([group, last]) => [{ ...group, subs: [...group.subs, last] }])
  return (
    <div data-table-fold>
      <input aria-label="搜尋成員" />
      <DataTable columns={[FOLD_COL]} data={rows} getRowId={(r) => r.id} maxHeight="none" pinnedLeftColumns={['name']} {...rest}
        tableOptions={{ getRowId: (r) => r.id, getSubRows: (r) => r.subs, state: { expanded, ...state }, onExpandedChange: setExpanded }}
        rowActions={(r) => (r.id === 'g2' ? null : <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} />)} />
    </div>
  )
}
// F-table-pager-gone(BL-1358)、F-table-page-back(BL-1450):一頁一筆、共三頁;window.__pager 從外面換成 0 筆 / 載入中 / 剩兩筆 / 放回來
function TablePagerScene() {
  const [state, setState] = React.useState('ready')
  window.__pager = setState
  return (
    <div data-table-pager>
      <input aria-label="搜尋收件者" />
      <DataTable columns={RCOLS} data={state === 'ready' ? RECIPIENTS : state === 'two' ? RECIPIENTS.slice(0, 2) : []} loading={state === 'loading'} getRowId={(r) => r.id} pagination={{ pageSize: 1, pageSizeOptions: [1, 2], onPageChange: (page) => window.__pages?.push(page) }} />
    </div>
  )
}
// F-table-page-back:頁碼不是數字;丟錯就換成「丟錯」兩個字
class PageNaNScene extends React.Component {
  state = { threw: false }
  static getDerivedStateFromError() { return { threw: true } }
  render() { return <div data-page-nan>{this.state.threw ? '丟錯' : <DataTable columns={RCOLS} data={RECIPIENTS} getRowId={(r) => r.id} pagination={{ pageSize: 1, page: NaN }} />}</div> }
}
// F-remove-same-dialog(BL-1368):同一次更新裡拿掉一項又打開對話框;window.__dropSame 由程式做同一件事('all' = 全部拿掉,分頁列跟著收掉)
function RemoveSameScene() {
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [archived, setArchived] = React.useState([])
  const [open, setOpen] = React.useState(false)
  const drop = (id) => { setRows((all) => (id === 'all' ? [] : all.filter((r) => r.id !== id))); setOpen(true) }
  window.__dropSame = drop
  window.__moveSame = (id) => { setArchived(RECIPIENTS.filter((r) => r.id === id)); drop(id) }
  window.__closeScene = () => setOpen(false)
  const actions = (r) => <>
    <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} onClick={() => drop(r.id)} />
    <DropdownMenu><DropdownMenuTrigger asChild><Button variant="text" size="xs" aria-label={'更多 ' + r.name}>⋯</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={() => drop(r.id)}>移除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  </>
  const item = (r) => <TreeItem key={r.id} id={r.id} label={r.name} inlineActionsSlot={actions(r)} />
  return (
    <div>
      <div data-same-table><DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} rowActions={(r) => actions(r)} pagination={{ pageSize: 10 }} /></div>
      <div data-same-tree><TreeView aria-label="收件者" defaultExpandedIds={['封存']}>
        <TreeItem id="封存" label="封存">{archived.map(item)}</TreeItem>
        {rows.map(item)}
      </TreeView></div>
      <button type="button">匯出</button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug" width={360}><DialogHeader><DialogTitle>已移除</DialogTitle></DialogHeader><DialogBody><input aria-label="原因" /></DialogBody></DialogContent></Dialog>
    </div>
  )
}
// F-remove-table-own(BL-089):產品自己決定焦點去哪 —— ① × 的 onClick 先把焦點搬到「復原」;② 從 ⋯ 選單移除最後一列時呼叫公開做法、
// 退路是「新增收件者」欄(內建的退路是表格本身,兩者分得開)
function TableRemoveOwnScene() {
  const [rows, setRows] = React.useState(RECIPIENTS.slice(0, 2))
  const boxRef = React.useRef(null)
  const addRef = React.useRef(null)
  const undoRef = React.useRef(null)
  const removeRow = (id) => { count('tableRemoveOwn'); setRows((rs) => rs.filter((x) => x.id !== id)) }
  return (
    <div data-table-remove ref={boxRef} onFocusCapture={(e) => { if (e.target.hasAttribute('data-data-table-outer')) count('tableItselfFocused') }}>
      <input ref={addRef} aria-label="新增收件者" />
      <button ref={undoRef} type="button" aria-label="復原" onClick={() => setRows(RECIPIENTS.slice(0, 2))}>復原</button>
      <DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none"
        rowActions={(r) => (
          <>
            <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} onClick={() => { undoRef.current.focus(); removeRow(r.id) }} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + r.name} data-row-menu /></DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={(event) => { focusAfterCollectionRemoval(boxRef.current, { removed: event.currentTarget, fallback: addRef.current, selector: '[data-row-index] [data-row-menu]' }); removeRow(r.id) }}>移除</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )} />
    </div>
  )
}
// F-remove-table-dialog*(2026-12-24):同一種表格放在對話框裡;產品只更新資料、不呼叫公開做法。
// × 先開確認框;⋯ 選單直接移除、產品自己把焦點放到剛出現的「復原」。移除後 100ms「更新中」消失 = 確認框收起動畫期間,對話框裡有節點被拿掉
// (2026-12-24 回報的那一次是對話框的捲軸收掉):Radix 的焦點鎖這時看到焦點在 body,就把它停在對話框外框
const TEAM = [...RECIPIENTS, { id: 'p4', name: '林小華', email: 'hua@acme.com' }]
function TableRemoveDialogScene() {
  const [open, setOpen] = React.useState(false)
  const [rows, setRows] = React.useState(TEAM)
  const [pending, setPending] = React.useState(null)
  const [confirming, setConfirming] = React.useState(false)
  const [undo, setUndo] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  window.__closeScene = () => { setConfirming(false); setOpen(false) }
  const removeRow = (id) => {
    count('tableRemoveDialog')
    setRows((rs) => rs.filter((x) => x.id !== id))
    setSaving(true)
    setTimeout(() => { count('tableRemoveSaved'); setSaving(false) }, 100)
  }
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>專案設定</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={720}>
          <DialogHeader><DialogTitle>專案設定</DialogTitle></DialogHeader>
          <DialogBody>
            {undo && <button type="button" autoFocus>復原</button>}
            {saving && <p>更新中</p>}
            <div data-table-remove>
              <DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none"
                rowActions={(r) => (
                  <>
                    <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} onClick={() => { setPending(r); setConfirming(true) }} />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + r.name} data-row-menu /></DropdownMenuTrigger>
                      <DropdownMenuContent><DropdownMenuItem onSelect={() => { removeRow(r.id); setUndo(true) }}>移除</DropdownMenuItem></DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )} />
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
      <RemoveConfirm name={pending?.name} open={confirming} onOpenChange={setConfirming} onConfirm={() => { removeRow(pending.id); setConfirming(false) }} />
    </div>
  )
}
function RemoveConfirm({ name, open, onOpenChange, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent id="scene-confirm" height="hug" width={440}>
        <DialogHeader><DialogTitle>移除 {name}？</DialogTitle></DialogHeader>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="primary" data-confirm onClick={onConfirm}>移除</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// F-remove-tree-dialog / F-move-tree-dialog(2026-12-24):同一件事換成樹狀清單(列由 TreeView 內建接力);確認框寫在樹前面 —— 那樣同一次更新裡先收確認框、後拆列。
// 「封存」= 同一個確認框改成把這一列搬進「封存」資料夾:換了上層,列連同按鈕重掛
function TreeRemoveDialogScene() {
  const [items, setItems] = React.useState(['合約', '報價單', '驗收單'])
  const [archived, setArchived] = React.useState(['舊合約'])
  const [pending, setPending] = React.useState(null)
  const [confirming, setConfirming] = React.useState(false)
  const ask = (label, archive) => { setPending({ label, archive }); setConfirming(true) }
  const node = (label) => (
    <TreeItem key={label} id={label} label={label}
      inlineActionsSlot={<>
        <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + label} onClick={() => ask(label, false)} />
        <Button variant="text" size="xs" iconOnly startIcon={ArchiveIcon} aria-label={'封存 ' + label} onClick={() => ask(label, true)} />
      </>} />
  )
  return (
    <Shell title="專案檔案">
      <RemoveConfirm name={pending?.label} open={confirming} onOpenChange={setConfirming}
        onConfirm={() => {
          count('treeRemoveDialog')
          setItems((all) => all.filter((x) => x !== pending.label))
          if (pending.archive) setArchived((all) => [...all, pending.label])
          setConfirming(false)
        }} />
      <TreeView aria-label="專案檔案" defaultExpandedIds={['封存']}>
        {items.map(node)}
        <TreeItem id="封存" label="封存">{archived.map(node)}</TreeItem>
      </TreeView>
    </Shell>
  )
}
// F-remove-direct(2026-12-28):確認的那一層寫成「要問才掛上」,按「移除」= 同一次更新裡它整份拿掉、那一列也拿掉(React 先拆它,拆到列時焦點已經在 body)。
// …Beside = 不是 modal(對話框、檢視器傳 persistentElements,側板傳 modal=false);檢視器裡沒有產品的按鈕,由程式拿掉;列上「移除」前面還有一顆「編輯」:認不出是移除接力的話,會落到下一列的「編輯」、或清單後面那一顆
const REMOVE_DIRECT = ['table', 'tree', 'dialogBeside', 'sheet', 'sheetBeside', 'popover', 'viewer', 'viewerBeside']
function RemoveDirectScene({ kind }) {
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [asking, setAsking] = React.useState(null)
  const close = () => setAsking(null)
  const drop = () => { count('removeDirect'); setRows((rs) => rs.filter((r) => r.id !== asking.id)); close() }
  window.__dropDirect = drop
  const sure = <Button variant="primary" data-confirm onClick={drop}>移除</Button>
  const beside = kind.endsWith('Beside') ? () => [] : undefined
  const actions = (r) => <>
    <Button variant="text" size="xs" iconOnly startIcon={ArchiveIcon} aria-label={'編輯 ' + r.name} />
    <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={'移除 ' + r.name} onClick={() => setAsking(r)} />
  </>
  return (
    <div style={{ width: 600 }}>
      <div data-remove-direct>
        {kind === 'tree' ? <TreeView aria-label="收件人">{rows.map((r) => <TreeItem key={r.id} id={r.id} label={r.name} inlineActionsSlot={actions(r)} />)}</TreeView>
          : <DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none" rowActions={actions} />}
      </div>
      {asking && (kind.startsWith('sheet') ? <Sheet open onOpenChange={close} modal={!beside}><SheetContent id="scene-confirm"><SheetHeader><SheetTitle>移除 {asking.name}？</SheetTitle></SheetHeader><SheetFooter>{sure}</SheetFooter></SheetContent></Sheet>
        : kind === 'popover' ? <Popover open onOpenChange={close}><PopoverAnchor asChild><span>收件人 {rows.length} 位</span></PopoverAnchor><PopoverContent id="scene-confirm"><PopoverHeader><PopoverTitle>移除 {asking.name}？</PopoverTitle></PopoverHeader><PopoverBody>{sure}</PopoverBody></PopoverContent></Popover>
        : kind.startsWith('viewer') ? <FileViewer open onOpenChange={close} persistentElements={beside} files={[{ id: asking.id, url: 'about:blank', name: '合約.zip', mimeType: 'application/zip', size: 2048 }]} />
        : <Dialog open onOpenChange={close} persistentElements={beside}><DialogContent id="scene-confirm" height="hug" width={440}><DialogHeader><DialogTitle>移除 {asking.name}？</DialogTitle></DialogHeader><DialogFooter>{sure}</DialogFooter></DialogContent></Dialog>)}
      <Button>下一步</Button>
    </div>
  )
}
// F-remove-ring-*(2026-12-24):列上只有一顆 ⋯ 選單、產品只更新資料;表格與樹走各自的內建接力,移出(換了上層、列連同按鈕重掛)由選單關閉那一步交焦點
function RelayRingScene() {
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [archived, setArchived] = React.useState(['舊合約', '報價單', '驗收單'])
  const [out, setOut] = React.useState([])
  const dropArchived = (label) => setArchived((all) => all.filter((x) => x !== label))
  const menu = (name, actions) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + name} data-row-menu /></DropdownMenuTrigger>
      <DropdownMenuContent>{Object.entries(actions).map(([label, run]) => <DropdownMenuItem key={label} onSelect={() => { count('relayRing'); run() }}>{label}</DropdownMenuItem>)}</DropdownMenuContent>
    </DropdownMenu>
  )
  const node = (label) => (
    <TreeItem key={label} id={label} label={label}
      inlineActionsSlot={menu(label, { 移除: () => dropArchived(label), 移出: () => { dropArchived(label); setOut((all) => [...all, label]) } })} />
  )
  return (
    <div>
      <div data-table-remove>
        <DataTable columns={RCOLS} data={rows} getRowId={(r) => r.id} maxHeight="none"
          rowActions={(r) => menu(r.name, { 移除: () => setRows((rs) => rs.filter((x) => x.id !== r.id)) })} />
      </div>
      <TreeView aria-label="專案檔案" defaultExpandedIds={['封存']}>
        <TreeItem id="封存" label="封存">{archived.map(node)}</TreeItem>
        {out.map(node)}
      </TreeView>
    </div>
  )
}
// F-alert-return(2026-12-24):上面那條 Alert 按 × 或右側動作就不見;下面那張表從 ⋯ 選單底部的按鈕「收起選單 + 開對話框」,一打開焦點就在對話框裡 Alert 的按鈕上:
// 按了移除那一列(stays = 只有 Alert 不見、對話框還開著;表格後面還有一顆按鈕:刪最後一列時,接力回上一列,不是跑到那一顆)。沒有收起動畫時(產品把動畫關掉)選單當下拿掉、焦點已在 body,Alert 記不到從哪進來
function AlertRowMenu({ name, onAsk }) {
  const [open, setOpen] = React.useState(false)
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreHorizontal} aria-label={'更多動作:' + name} data-row-menu /></DropdownMenuTrigger>
      <DropdownMenuContent><DropdownMenuItem>改名</DropdownMenuItem><Button variant="text" size="xs" data-act="ask" onClick={() => { setOpen(false); onAsk() }}>移除…</Button></DropdownMenuContent>
    </DropdownMenu>
  )
}
// swap = 按 Alert 右側的動作,Alert 連同它前面那一顆整段換成別的內容
function AlertSwapScene() {
  const [started, setStarted] = React.useState(false)
  if (started) return <section key="next"><Button>第一題</Button></section>
  return <section key="here"><Button data-act="before">上一步</Button><Alert variant="warning" dismissible={false} title="還沒開始作答" endContent={<Button size="xs" variant="tertiary" data-act="cta" onClick={() => setStarted(true)}>開始</Button>} /></section>
}
function AlertScene({ stays }) {
  const [open, setOpen] = React.useState(true)
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [asking, setAsking] = React.useState(null)
  const [noted, setNoted] = React.useState(false)
  const [before, setBefore] = React.useState('here')
  const [sure, setSure] = React.useState(false)
  window.__setBefore = setBefore
  const remove = () => { setRows((rs) => rs.filter((r) => r.id !== asking)); setAsking(null) }
  return (
    <div style={{ width: 600 }}>
      <Button variant="tertiary">說明</Button>{before !== 'gone' && <Button data-act="before" disabled={before === 'off'}>上一步</Button>}
      {open && <Alert variant="warning" title="付款方式快到期" endContent={<Button size="xs" variant="tertiary" data-act="cta" onClick={() => setOpen(false)}>稍後再說</Button>} onDismiss={() => setOpen(false)} />}
      <DataTable columns={RCOLS.slice(0, 1)} data={rows} getRowId={(r) => r.id} maxHeight="none" rowActions={(r) => <AlertRowMenu name={r.name} onAsk={() => setAsking(r.id)} />} />
      <Button variant="tertiary">新增收件人</Button>
      <Dialog open={asking !== null} onOpenChange={(next) => { if (!next) setAsking(null) }}>
        <DialogContent id="scene-dialog" height="hug" width={440}><DialogHeader><DialogTitle>移除收件人</DialogTitle></DialogHeader>
          <DialogBody>{!noted && <Alert variant="warning" dismissible={false} title="移除後無法復原" endContent={<Button size="xs" variant="tertiary" data-act="remove" onClick={stays === 'ask' ? () => setSure(true) : stays ? () => setNoted(true) : remove}>{stays ? '知道了' : '移除'}</Button>} />}</DialogBody>
          <DialogFooter><Button variant="tertiary" onClick={() => setAsking(null)}>取消</Button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={sure} onOpenChange={setSure}><DialogContent id="scene-sure" height="hug" width={400}><DialogHeader><DialogTitle>不再提醒?</DialogTitle></DialogHeader><DialogBody>之後移除不會再提醒。</DialogBody>
        <DialogFooter><Button data-act="sure" onClick={() => { setNoted(true); setSure(false) }}>不再提醒</Button></DialogFooter></DialogContent></Dialog>
    </div>
  )
}
// F-return-loop(BL-1368):對話框關閉時產品把焦點放到 Alert 的按鈕,收起動畫還沒播完又從那顆按鈕打開 → 兩塊互相記著對方;再按「完成」,兩塊同一刻不見。
// whole = 按「完成」時產品把對話框整個拿掉(常見寫法 {open && <Dialog open>}),沒有收起動畫可播
function AlertReopenScene({ whole }) {
  const [open, setOpen] = React.useState(false)
  const [done, setDone] = React.useState(false)
  const update = React.useRef(null)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <Button data-open onClick={() => setOpen(true)}>付款設定</Button>
      {!done && <Alert variant="warning" dismissible={false} title="付款方式快到期" endContent={<Button ref={update} size="xs" variant="tertiary" data-act="update" onClick={() => setOpen(true)}>更新</Button>} />}
      <Button>下載帳單</Button>
      {!(whole && done) && <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={400} onCloseAutoFocus={(e) => { if (update.current) { e.preventDefault(); update.current.focus() } }}><DialogHeader><DialogTitle>更新付款方式</DialogTitle></DialogHeader>
          <DialogBody>之後的帳單改用新的信用卡。</DialogBody>
          <DialogFooter><Button data-act="done" onClick={() => { setDone(true); setOpen(false) }}>完成</Button></DialogFooter></DialogContent>
      </Dialog>}
    </div>
  )
}
// 移除失敗 → 對話框裡多一條帶「重試」的 Alert;按了重試,「移除」鈕就拿掉 = 進 Alert 之前的那一顆不在了。再按一次 = 成功(移除那一列、收起對話框)
function AlertRetryScene() {
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [asking, setAsking] = React.useState(null)
  const [step, setStep] = React.useState('ask')
  const done = () => { setRows((rs) => rs.filter((r) => r.id !== asking)); setAsking(null) }
  return (
    <div style={{ width: 600 }}>
      <DataTable columns={RCOLS.slice(0, 1)} data={rows} getRowId={(r) => r.id} maxHeight="none" rowActions={(r) => <AlertRowMenu name={r.name} onAsk={() => setAsking(r.id)} />} />
      <Button variant="tertiary">新增收件人</Button>
      <Dialog open={asking !== null} onOpenChange={(next) => { if (!next) setAsking(null) }}>
        <DialogContent id="scene-dialog" height="hug" width={440}><DialogHeader><DialogTitle>移除收件人</DialogTitle></DialogHeader>
          <DialogBody>名單以外的人收不到通知。{(step === 'failed' || step === 'retried') && <Alert variant="error" title="沒有移除成功" onDismiss={() => setStep('dismissed')} endContent={<Button size="xs" variant="tertiary" data-act="retry" onClick={step === 'failed' ? () => setStep('retried') : done}>重試</Button>} />}</DialogBody>
          <DialogFooter><Button variant="tertiary" onClick={() => setAsking(null)}>取消</Button>{(step === 'ask' || step === 'failed') && <Button data-act="remove" onClick={() => setStep('failed')}>移除</Button>}</DialogFooter></DialogContent>
      </Dialog>
    </div>
  )
}
// F-bulk-*(2026-12-24):清單 + 批次動作列(hint = 全選後上方多一條擴選提示列,同 bulk-action-bar.spec.md「擴選提示列」)。always = 一直掛著、動作都放得下;wide = 有選取才掛、動作都放得下;沒有 = 有選取才掛(產品常見的寫法)、很窄(動作都收進「⋯」);boxed = 整塊放在對話框裡,動作列一直掛著(挑人對話框);preset = 頁面一打開就全部選好;beside = 清單旁邊還有一張沒選的表格
function BulkBarScene({ list = 'table', always, wide = always, hint, boxed, preset, beside, folded, ownId }) {
  const [rows, setRows] = React.useState(RECIPIENTS)
  const [picked, setPicked] = React.useState(list === 'tree' && !preset ? ['p2'] : preset ? RECIPIENTS.map((r) => r.id).slice(0, preset === true ? undefined : preset) : [])
  const [asking, setAsking] = React.useState(null)
  const [everyPage, setEveryPage] = React.useState(false)
  const [open, setOpen] = React.useState(boxed)
  if (boxed) window.__closeScene = () => setOpen(false)
  const listRef = React.useRef(null)
  const addRef = React.useRef(null)
  const clear = () => { count('bulkBar'); setPicked([]); setEveryPage(false); setAsking(null) }
  const remove = () => {
    if (list === 'own') focusAfterCollectionRemoval(listRef.current, { selector: '[role="checkbox"]', fallback: addRef.current })
    setRows((rs) => rs.filter((r) => !picked.includes(r.id)))
    clear()
  }
  const page = (
    <div style={{ width: wide ? 900 : 250 }} onKeyDown={(e) => { if (e.key === 'Delete') remove() }}>
      {list === 'table' && <DataTable columns={RCOLS.slice(0, 1)} data={rows} getRowId={(r) => r.id} getRowAriaLabel={(r) => '選取 ' + r.name} maxHeight="none" selectable
        selection={{ mode: 'include', ids: picked }} onSelectionChange={(next) => setPicked(next.ids)} />}
      {beside && <DataTable columns={RCOLS.slice(0, 1)} data={RECIPIENTS} getRowId={(r) => r.id} maxHeight="none" selectable selection={{ mode: 'include', ids: [] }} onSelectionChange={() => {}} />}
      {list === 'own' && <div><input ref={addRef} aria-label="新增收件人" /><ul ref={listRef}>{rows.map((r) => (
        <li key={r.id}><Checkbox aria-label={'選取 ' + r.name} checked={picked.includes(r.id)} onCheckedChange={(on) => setPicked((ids) => (on ? [...ids, r.id] : ids.filter((id) => id !== r.id)))} /></li>))}</ul></div>}
      {list === 'tree' && <TreeView aria-label="收件人" {...(preset ? { selectionMode: 'multiple', selectedIds: new Set(picked), onSelectedChange: (ids) => setPicked([...ids]) } : null)}>
        {folded ? <TreeItem id="team" label="業務部">{rows.map((r) => <TreeItem key={r.id} id={r.id} label={r.name} />)}</TreeItem> : rows.map((r) => <TreeItem key={r.id} id={r.id} label={r.name} />)}</TreeView>}
      {list === 'cards' && <ul>{rows.map((r) => <li key={r.id}><button type="button" aria-pressed={picked.includes(r.id)}>{r.name}</button></li>)}</ul>}
      {hint && picked.length > 0 && picked.length === rows.length && <Alert placement="fixed" dismissible={false} title={<>{everyPage ? '已選取全部 90 個。' : '已選取本頁全部 3 個。'}{' '}
        <Button variant="link" inline data-bulk="提示列" onClick={everyPage ? clear : () => setEveryPage(true)}>{everyPage ? '清除選取項目' : '點此選取全部 90 個項目'}</Button></>} />}
      {beside && list !== 'own' && <Checkbox checked onCheckedChange={() => {}} label="只看還沒回覆的" />}
      {(always || boxed || picked.length > 0) && <BulkActionBar selection={picked} onClearSelection={clear} actions={<>
        <Button variant="tertiary" data-bulk="封存" onClick={() => setAsking('archive')}>封存</Button>
        <Button variant="tertiary" data-bulk="移除…" onClick={() => setAsking('remove')}>移除…</Button>
        <Button variant="tertiary" data-bulk="移除" onClick={remove}>移除</Button>
        {ownId && <DropdownMenu><DropdownMenuTrigger asChild><Button id="recipients-status" variant="tertiary" data-bulk="狀態">狀態</Button></DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuItem onSelect={clear}>標成已通知</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      </>} />}
      <Dialog open={asking !== null} onOpenChange={(open) => { if (!open) setAsking(null) }}>
        <DialogContent id="scene-dialog"><DialogHeader><DialogTitle>確定嗎?</DialogTitle></DialogHeader>
          <DialogFooter><Button data-bulk="取消" onClick={() => setAsking(null)}>取消</Button><Button data-bulk="確定" onClick={asking === 'remove' ? remove : clear}>確定</Button></DialogFooter></DialogContent>
      </Dialog>
    </div>
  )
  return boxed ? <><Button>挑收件人</Button><Dialog open={open}><DialogContent width={960}><DialogHeader><DialogTitle>挑收件人</DialogTitle></DialogHeader><DialogBody>{page}</DialogBody></DialogContent></Dialog></> : page
}
// F-bulk-landing-own:處理完,產品自己把焦點放到整塊搜尋結果上(清空選取的畫面先更新好,再放焦點)
function BulkResultsScene() {
  const [picked, setPicked] = React.useState([])
  const resultsRef = React.useRef(null)
  const clear = () => { count('bulkBar'); setPicked([]) }
  return (
    <section ref={resultsRef} tabIndex={-1} aria-label="搜尋結果">
      <ul>{RECIPIENTS.map((r) => (
        <li key={r.id}><Checkbox aria-label={'選取 ' + r.name} checked={picked.includes(r.id)} onCheckedChange={(on) => setPicked((ids) => (on ? [...ids, r.id] : ids.filter((id) => id !== r.id)))} /></li>))}</ul>
      {picked.length > 0 && <BulkActionBar selection={picked} onClearSelection={clear} actions={<Button variant="tertiary" data-bulk="標成已處理" onClick={() => { flushSync(clear); resultsRef.current.focus() }}>標成已處理</Button>} />}
    </section>
  )
}
function ComposerScene() {
  const [value, setValue] = React.useState('')
  const [attachments, setAttachments] = React.useState([{ id: 'a1', label: 'brief.pdf' }, { id: 'a2', label: 'logo.svg' }])
  return (
    <AgentPromptInput value={value} onValueChange={setValue} onSubmit={() => count('send')} attachments={attachments}
      onRemoveAttachment={(a) => setAttachments((as) => as.filter((x) => x.id !== a.id))} onAddAttachment={() => count('add')} />
  )
}
// F-remove-outside:不是按 ×,標籤 / 人員 / 附件從外面被拿掉(window.__drop);window.__lock = 那一項變成不能移除
function OutsideScene() {
  const [ids, setIds] = React.useState(['a', 'b', 'c']), [locked, setLocked] = React.useState([])
  React.useEffect(() => { window.__drop = (...gone) => setIds((now) => now.filter((id) => !gone.includes(id))); window.__lock = (id) => setLocked([id]) }, [])
  const items = [['a', 'Alpha'], ['b', 'Beta'], ['c', 'Gamma']]
  const options = items.map(([value, label]) => ({ value, label, disabled: locked.includes(value) })), people = items.map(([id, name]) => ({ id, name }))
  return (
    <div style={{ width: 400 }}>
      <div data-host="tags"><Combobox aria-label="標籤" options={options} value={ids} onChange={setIds} /></div>
      <div data-host="wrap"><Combobox aria-label="換行" wrap searchable searchIn="trigger" options={options} value={ids} onChange={setIds} /></div>
      <div data-host="people"><PeoplePicker aria-label="人員" multiple people={people} value={people.filter((one) => ids.includes(one.id))} onChange={() => {}} /></div>
      <div data-host="card" style={{ width: 120 }}><Combobox aria-label="收起來的" options={options} value={ids} onChange={setIds} /></div>
      <div data-host="files"><AgentPromptInput value="" onValueChange={() => {}} onSubmit={() => {}} attachments={items.filter(([id]) => ids.includes(id)).map(([id, label]) => ({ id, label }))} onRemoveAttachment={() => {}} /></div>
      <div data-host="files-card" style={{ width: 190 }}><AgentPromptInput value="" onValueChange={() => {}} onSubmit={() => {}} attachments={items.filter(([id]) => ids.includes(id)).map(([id, label]) => ({ id, label }))} onRemoveAttachment={() => {}} placeholder="窄的" /></div>
      <button type="button" data-after>之後</button>
    </div>
  )
}
// F-fold-accordion:長表單拆成幾段(type="multiple"),焦點所在的那一段被產品收起
function FoldScene() {
  const [open, setOpen] = React.useState(['a', 'b']), [off, setOff] = React.useState(false), [asking, setAsking] = React.useState(false)
  React.useEffect(() => { window.__fold = (disable) => { setOff(!!disable); setOpen(['a']) } }, [])
  return (
    <div style={{ width: 400 }}>
      <Accordion type="multiple" value={open} onValueChange={setOpen}>
        {[['a', '基本資料'], ['b', '付款方式'], ['c', '通知']].map(([id, title]) => (
          <AccordionItem key={id} value={id}>
            <AccordionTrigger disabled={off && id === 'b'}>{title}</AccordionTrigger>
            <AccordionContent>
              <input aria-label={title + '欄位'} />
              <button type="button" data-save={id} onClick={() => setOpen((now) => now.filter((one) => one !== id))}>存這一段</button>
              <button type="button" data-ask={id} onClick={() => setAsking(true)}>送審</button>
              <button type="button" data-own={id} onClick={() => { setOpen(['a']); document.querySelector('[aria-label="基本資料欄位"]').focus() }}>回第一段</button>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <button type="button" data-after>之後</button>
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent aria-describedby={undefined}><DialogTitle>送審?</DialogTitle><button type="button" data-yes onClick={() => { setAsking(false); setOpen(['a']) }}>送出</button></DialogContent></Dialog>
    </div>
  )
}
// 同上:代理回覆完,思考塊自己收起,焦點還在步驟的連結上
function ThinkingFoldScene() {
  const [thinking, setThinking] = React.useState(true)
  React.useEffect(() => { window.__fold = () => setThinking(false) }, [])
  return <><AgentThinking thinking={thinking} steps={['查了三份報價單', <a key="s" href="#s" data-save="b">讀合約第 4 條</a>]} /><button type="button" data-after>之後</button></>
}
function RenameScene() {
  const [title, setTitle] = React.useState('發布公告草稿')
  return (
    <div>
      <AgentPanelHeader title={title} defaultHistoryOpen activeConversationId="c1"
        conversations={[{ id: 'c1', title }, { id: 'c2', title: 'Q3 客訴分類' }]}
        onRenameConversation={(id, next) => { count('rename'); if (id === 'c1') setTitle(next) }}
        onNewConversation={() => {}} onClose={() => {}} />
      <p data-title>{title}</p>
    </div>
  )
}
function PaginationScene() {
  return <Pagination total={30} pageSize={10} defaultPage={2} />
}
// F-label-action:提醒時間改過才能「重設」,按了值回預設、它自己停用(field.stories.tsx「標籤行的次要動作」同型)
function LabelActionScene() {
  const [value, setValue] = React.useState('週一 10:00')
  return (
    <Field>
      <FieldLabel>提醒時間</FieldLabel>
      <FieldLabelAction disabled={value === '每天 09:00'} onClick={() => setValue('每天 09:00')}>重設</FieldLabelAction>
      <Input value={value} onChange={(e) => setValue(e.target.value)} />
    </Field>
  )
}
function CtrlScene() {
  return <Shell title="對照"><label>備註<input data-plain /></label><button type="button" data-plain-button>別的按鈕</button></Shell>
}
// E-datatable-hidden-col:格游標所在的欄被隱藏(欄位顯示面板 / consumer 的 columnVisibility 都是這條路)
function TableHideScene() {
  const [visibility, setVisibility] = React.useState({})
  return (
    <Shell title="表格">
      <button type="button" data-hide-qty onClick={() => setVisibility({ qty: false })}>隱藏數量欄</button>
      <DataTable columns={COLS} data={ROWS} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode
        columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />
    </Shell>
  )
}
// E-unchained:consumer 展開 getInputProps 之後自己蓋掉 onKeyDown、沒有轉呼叫(規格要求要轉呼叫;這裡量「沒照做也不會被困住」)
function UnchainedScene() {
  const form = useFormValidation({ initialValues: { title: '修正登入逾時', due: '2026-03-12' }, intent: 'update', onSubmit: () => {} })
  const title = form.getInputProps('title')
  const due = form.getInputProps('due')
  return (
    <Shell title="自己接鍵盤">
      <label>標題<input {...title} onKeyDown={() => count('title-key')} /></label>
      <label>截止<DatePicker aria-label="截止日" typeable {...due} value={form.values.due || null} onKeyDown={() => count('due-key')} /></label>
      <p data-unchained>{form.values.title}|{form.values.due}</p>
    </Shell>
  )
}
// B-overflow:非搜尋型 Combobox 放在窄欄位裡、四個 Tag → 出現「+N」;consumer 的 onBlur 計次(經 getInputProps 的 onBlur 一起跑)
const TAGS4 = [...TAGS, { value: 'd', label: 'Delta' }]
function OverflowScene() {
  const form = useFormValidation({ initialValues: { tags: ['a', 'b', 'c', 'd'] }, intent: 'update', onSubmit: () => {} })
  const tags = form.getInputProps('tags')
  return (
    <form aria-label="標籤表單" style={{ width: 220, padding: 16 }}>
      <label>標籤<Combobox aria-label="標籤" options={TAGS4} {...tags} onBlur={(e) => { count('blur'); tags.onBlur(e) }} /></label>
      <p data-tags>{form.values.tags.join(',')}</p>
      <button type="button" data-after>之後</button>
    </form>
  )
}
// F-look:可聚焦的停用 vs 原生停用,每種 variant / danger 一列(左原生停用、右忙碌);最後一列是「按了之後自己變停用」的送出鈕(存檔後握著焦點)
const LOOK = [['primary', false], ['secondary', false], ['tertiary', false], ['text', false], ['link', false], ['primary', true], ['secondary', true], ['text', true]]
function LookScene() {
  const [held, setHeld] = React.useState(false)
  return (
    <div style={{ padding: 16 }}>
      {LOOK.map(([variant, danger]) => (
        <p key={variant + danger} data-look={variant + (danger ? '+danger' : '')} style={{ display: 'flex', gap: 24, margin: '0 0 12px' }}>
          <Button variant={variant} danger={danger} disabled data-native>儲存變更</Button>
          <Button variant={variant} danger={danger} loading data-focusable>儲存變更</Button>
        </p>
      ))}
      <p data-look="held" style={{ display: 'flex', gap: 24, margin: 0 }}>
        <Button variant="primary" disabled data-native>儲存變更</Button>
        <Button variant="primary" disabled={held} onClick={() => setHeld(true)} data-focusable>儲存變更</Button>
      </p>
    </div>
  )
}

// F-popover-anchor(2026-11-27,產品 canary 回報 H20;keyboard-model-canonical.md「關了之後焦點去哪」;popover.spec.md「A11y 預設」關閉返回):
// 錨點型 Popover —— 用 PopoverAnchor 定位、普通按鈕開(沒有 PopoverTrigger,Radix 沒有東西可還)。真實情境:任務列上的「狀態」鈕開出狀態清單,點選即改、收起。
// 旁邊一塊不可聚焦的空白(data-outside)給「指標按在外面收起」那一格。
function AnchorPopoverScene() {
  const [open, setOpen] = React.useState(false)
  const [status, setStatus] = React.useState('進行中')
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <button type="button" data-open data-anchor-opener onClick={() => setOpen(true)}>狀態:{status}</button>
        </PopoverAnchor>
        <PopoverContent id="scene-popover" aria-label="任務狀態">
          {['待處理', '進行中', '已完成'].map((s) => (
            <button key={s} type="button" data-status-option={s} onClick={() => { setStatus(s); setOpen(false) }}>{s}</button>
          ))}
        </PopoverContent>
      </Popover>
      <div data-outside style={{ height: 80, marginTop: 240 }}>頁面空白處</div>
    </div>
  )
}

// F-shell-ring(2026-11-26,產品 canary 回報 C11;focus-canonical.md「E. 浮層程式落點」):浮層裡沒有任何可聚焦控件(只有標題列的 ×,它被排除在開啟落點之外),
// 開啟落點退回殼本身。Dialog / Sheet 修前殼畫出 2px 焦點框;Popover 早已抑制,同場量當同族對照。開啟鈕都用鍵盤 Enter 按(殼才會是 :focus-visible,量得到框)。
function ShellRingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  if (kind === 'popover') {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button data-open>出貨紀錄</Button></PopoverTrigger>
        <PopoverContent id="scene-popover"><p>訂單 #1042 還沒有出貨紀錄。</p></PopoverContent>
      </Popover>
    )
  }
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>出貨紀錄</button>
      {kind === 'sheet' ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent id="scene-dialog">
            <SheetHeader><SheetTitle>訂單 #1042 的出貨紀錄</SheetTitle></SheetHeader>
            <SheetBody><p>這筆訂單還沒有出貨紀錄。</p></SheetBody>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent id="scene-dialog" height="hug" width={480}>
            <DialogHeader><DialogTitle>訂單 #1042 的出貨紀錄</DialogTitle></DialogHeader>
            <DialogBody><p>這筆訂單還沒有出貨紀錄。</p></DialogBody>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

// F-open-landing(2026-12-04,b160 審查 N9;dialog.spec.md「A11y 預設」開啟落點):浮層 body 第一個欄位是 DS 下拉(Select,role="combobox" 的 div)。
// 陷阱三層都擺上:表單最前面一個 type=hidden(帶著要移的議題編號 —— 表單常見寫法),第一欄標籤有說明圖示 ⓘ(是按鈕、排在欄位前面;BL-1450),
// Select 裡面有表單鏡像輸入框(aria-hidden + tabindex=-1)。
// 修前三支浮層的選擇器只認 input / textarea / select / button:先撞到 hidden、再撞到鏡像輸入框,DS 下拉本身根本不在候選裡。
const MOVE_PROJECTS = [{ value: 'app', label: '行動 App 改版' }, { value: 'web', label: '官網改版' }, { value: 'member', label: '會員系統' }]
const MOVE_STATUS = [{ value: 'todo', label: '待辦' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' }]
function OpenLandingFields() {
  const [picked, setPicked] = React.useState(null) // 選過的專案從清單移走(只有 window.__dropPicked 設了才移)
  const drop = (value) => { if (window.__dropPicked) { window.__dropped.push(value); setPicked(value) } }
  return (
    <form aria-label="移動議題">
      <input type="hidden" name="issue" value="SHOP-101" />
      <Field data-landing="project"><FieldLabel info="搬過去後,原專案的成員還是看得到這一則">專案</FieldLabel><Select name="project" searchable defaultValue="web" options={MOVE_PROJECTS.filter((it) => it.value !== picked)} onChange={drop} /></Field>
      <Field data-landing="status"><FieldLabel>狀態</FieldLabel><Select name="status" defaultValue="todo" options={MOVE_STATUS} /></Field>
    </form>
  )
}
function OpenLandingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  if (kind === 'popover' || kind === 'popoverBody') {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button data-open>移動議題</Button></PopoverTrigger>
        {kind === 'popover'
          ? <PopoverContent id="scene-popover"><OpenLandingFields /></PopoverContent>
          : (
            // 標題列有自己的動作(看說明):沒有「先看 PopoverBody」那一步時,它排在欄位前面會被選中
            <PopoverContent id="scene-popover">
              <PopoverHeader><PopoverTitle>移動 SHOP-101</PopoverTitle><Button variant="text" size="xs" aria-label="看說明">說明</Button></PopoverHeader>
              <PopoverBody><OpenLandingFields /></PopoverBody>
            </PopoverContent>
          )}
      </Popover>
    )
  }
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>移動議題</button>
      {kind === 'sheet' ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent id="scene-dialog">
            <SheetHeader><SheetTitle>移動 SHOP-101</SheetTitle></SheetHeader>
            <SheetBody><OpenLandingFields /></SheetBody>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent id="scene-dialog" height="hug" width={480}>
            <DialogHeader><DialogTitle>移動 SHOP-101</DialogTitle></DialogHeader>
            <DialogBody><OpenLandingFields /></DialogBody>
            <DialogFooter><Button variant="secondary" onClick={() => setOpen(false)}>取消</Button><Button>移動</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

// F-open-landing-info-only(BL-1450):說明圖示 ⓘ 排在最後 —— 有頁尾按鈕(footer)時停在頁尾第一顆,整個浮層只有它時照舊落得到
function InfoOnlyScene({ kind, footer }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const body = <p>關聯的發票會一起移到封存區 <InfoTooltip info="封存後 30 天內可以還原" /></p>
  const buttons = <><Button variant="tertiary" data-cancel onClick={() => setOpen(false)}>取消</Button><Button>封存</Button></>
  const button = <button type="button" data-open onClick={() => setOpen(true)}>封存合約</button>
  if (kind === 'Popover') return <Popover open={open} onOpenChange={setOpen}><PopoverAnchor asChild>{button}</PopoverAnchor><PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>封存合約</PopoverTitle></PopoverHeader><PopoverBody>{body}</PopoverBody>{footer && <PopoverFooter>{buttons}</PopoverFooter>}</PopoverContent></Popover>
  if (kind === 'Sheet') return <div>{button}<Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog"><SheetHeader><SheetTitle>封存合約</SheetTitle></SheetHeader><SheetBody>{body}</SheetBody>{footer && <SheetFooter>{buttons}</SheetFooter>}</SheetContent></Sheet></div>
  return <div>{button}<Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug" width={480}><DialogHeader><DialogTitle>封存合約</DialogTitle></DialogHeader><DialogBody>{body}</DialogBody>{footer && <DialogFooter>{buttons}</DialogFooter>}</DialogContent></Dialog></div>
}

// F-open-landing-own(BL-1450):產品自己指定打開後停在哪。how:auto = 第二欄寫 autoFocus、second / info = onOpenAutoFocus 指到第二欄 / ⓘ、
// seen = 接了 onOpenAutoFocus 但沒擋預設(例:滑過打開才擋、點開照預設;這一格不放 ⓘ,只量「有沒有接回預設」)
function OwnLandingScene({ kind, how }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const own = how === 'auto' ? {} : how === 'seen' ? { onOpenAutoFocus: () => {} } : { onOpenAutoFocus: (e) => { e.preventDefault(); e.currentTarget.querySelector(how === 'second' ? '[data-phone]' : '[data-slot="info-tooltip"]').focus() } }
  const body = <div><Field><FieldLabel info={how === 'seen' ? undefined : '合約上的姓名'}>姓名</FieldLabel><Input data-name /></Field><Field><FieldLabel>電話</FieldLabel><Input data-phone autoFocus={how === 'auto'} /></Field></div>
  const button = <button type="button" data-open onClick={() => setOpen(true)}>新增聯絡人</button>
  if (kind === 'Popover') return <Popover open={open} onOpenChange={setOpen}><PopoverAnchor asChild>{button}</PopoverAnchor><PopoverContent id="scene-popover" data-own {...own}><PopoverHeader><PopoverTitle>新增聯絡人</PopoverTitle></PopoverHeader><PopoverBody>{body}</PopoverBody></PopoverContent></Popover>
  if (kind === 'Sheet') return <div>{button}<Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog" data-own {...own}><SheetHeader><SheetTitle>新增聯絡人</SheetTitle></SheetHeader><SheetBody>{body}</SheetBody></SheetContent></Sheet></div>
  return <div>{button}<Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" data-own height="hug" {...own}><DialogHeader><DialogTitle>新增聯絡人</DialogTitle></DialogHeader><DialogBody>{body}</DialogBody></DialogContent></Dialog></div>
}

// F-open-landing-fields(BL-1450):第一欄不是輸入框也不是按鈕的那三種;steps = 表單上面有可點的步驟(role="button",不是要填的)
function FirstFieldScene({ first }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const top = {
    rating: <Field><FieldLabel>滿意度</FieldLabel><Rating value={3} onChange={() => {}} /></Field>,
    slider: <Field><FieldLabel>折扣</FieldLabel><Slider defaultValue={[30]} /></Field>,
    upload: <Field><FieldLabel>附件</FieldLabel><FileUpload onUpload={() => {}}>拖曳檔案到這裡,或點擊上傳</FileUpload></Field>,
    steps: <Steps value="pay" linear={false}><StepItem value="cart"><StepLabel>購物車</StepLabel></StepItem><StepItem value="pay"><StepLabel>付款</StepLabel></StepItem></Steps>,
  }[first]
  return <div><button type="button" data-open onClick={() => setOpen(true)}>回報</button><Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>回報</DialogTitle></DialogHeader><DialogBody><div data-first={first}>{top}</div><Field><FieldLabel>說明</FieldLabel><Input data-note /></Field></DialogBody></DialogContent></Dialog></div>
}

const FIELD_FIRST = [['Dialog', ['button', 'tabs', 'below', 'table', 'readonly', 'pager', 'segment', 'toolbar', 'inline', 'link', 'field', 'toggle', 'chip', 'toggleFirst']], ['Sheet', ['button', 'below']], ['Popover', ['button', 'below', 'clipped']]]
// F-open-held-key / F-close-held-key / F-held-key-listeners(BL-1450):按住打開或關掉的那顆鍵不放。被動到的都記進 window.__held
// 內容還在載(每一版等 window.__loaded() 才載完);載入中外面那層 Suspense 把整個對話框藏起來,載完沿用同一個節點、ref 卸了再掛
const heldLoads = new Map()
function HeldLoading({ version }) {
  if (version === 0) return null
  if (!heldLoads.has(version)) { const load = { done: false }; load.promise = new Promise((resolve) => { window.__loaded = () => { load.done = true; resolve() } }); heldLoads.set(version, load) }
  const load = heldLoads.get(version)
  if (!load.done) throw load.promise
  return null
}
function HeldKeyScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const [version, setVersion] = React.useState(0)
  window.__reload = () => { heldLoads.clear(); setVersion((v) => v + 1) }
  window.__closeScene = () => setOpen(false)
  const hit = (what) => () => { window.__held.push(what) }
  React.useLayoutEffect(() => { window.__held = [] }, [])
  if (kind === 'field') return <PeoplePicker aria-label="負責人" people={[{ id: 'mei', name: '陳美玲' }, { id: 'yu', name: '林于庭' }]} value={null} onChange={hit('選了人')} />
  if (kind === 'menu') return <DropdownMenu onOpenChange={(next) => { if (!next) hit('關了')() }}><DropdownMenuTrigger asChild><button type="button" data-open>更多</button></DropdownMenuTrigger><DropdownMenuContent>
    <DropdownMenuSub><DropdownMenuSubTrigger>移到</DropdownMenuSubTrigger><DropdownMenuSubContent><DropdownMenuItem onSelect={hit('選了收件匣')}>收件匣</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub>
    <DropdownMenuItem onSelect={hit('選了刪除')}>刪除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  const button = <button type="button" data-open onClick={() => { hit('開了')(); setOpen(true) }}>寫備註</button>
  if (kind === 'sheet') return <div>{button}<Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog"><SheetHeader><SheetTitle>備註</SheetTitle></SheetHeader><SheetBody><Textarea aria-label="備註" /></SheetBody></SheetContent></Sheet></div>
  if (kind === 'reloadPopover') return <div>{button}<React.Suspense fallback={<p>載入中</p>}><Popover open={open} onOpenChange={setOpen}><PopoverAnchor><span>備註</span></PopoverAnchor><PopoverContent id="scene-dialog" aria-label="備註"><PopoverBody><HeldLoading version={version} /><Input aria-label="標題" /></PopoverBody></PopoverContent></Popover></React.Suspense></div>
  const dialog = <Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>備註</DialogTitle></DialogHeader><DialogBody>{kind === 'reload' && <HeldLoading version={version} />}<Textarea aria-label="備註" /></DialogBody></DialogContent></Dialog>
  return <div>{button}{kind === 'reload' ? <React.Suspense fallback={<p>載入中</p>}>{dialog}</React.Suspense> : dialog}</div>
}

// F-own-id-linked / F-own-id-focus(BL-1450):內容的 id 是產品自己給的(= Radix 產的那個指不到東西)
const OWN_ACTIONS = ['新增', '匯入', '匯出', '分享', '封存', '刪除']
function OwnIdScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const [id, setId] = React.useState('own-' + kind)
  const [changed, setChanged] = React.useState(false) // tabs = 停用目前那一頁;bar = 變寬;late = 清單載入完了
  const row = useOverflowCollapse()
  window.__closeScene = () => setOpen(false)
  window.__own = { rename: () => setId('own-' + kind + '-2'), change: () => setChanged(true) }
  React.useLayoutEffect(() => { window.__held = [] }, [])
  const onOpenChange = (next) => { window.__held.push(next); setOpen(next) }
  if (kind === 'tabs') return <Tabs defaultValue="detail"><TabsList><TabsTrigger value="overview">總覽</TabsTrigger><TabsTrigger value="detail" data-open disabled={changed}>細節</TabsTrigger></TabsList><TabsContent value="overview">合約總覽</TabsContent><TabsContent value="detail" id={id}><button type="button" data-inside>編輯</button></TabsContent></Tabs>
  if (kind === 'menu') return <DropdownMenu open={open} onOpenChange={onOpenChange}><DropdownMenuTrigger asChild><button type="button" data-open>更多</button></DropdownMenuTrigger><DropdownMenuContent id={id}><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  if (kind === 'bar') {
    const folded = row.overflowIndices
    return <div style={{ width: changed ? 700 : 200 }}><div ref={row.containerRef} style={{ display: 'flex', gap: 4, overflow: 'hidden' }}>{OWN_ACTIONS.map((name, i) => <button type="button" key={name} ref={row.registerItem(i)} style={{ width: 70, flexShrink: 0 }}>{name}</button>)}
      <DropdownMenu open={open && folded.length > 0} onOpenChange={onOpenChange}><DropdownMenuTrigger asChild><button type="button" ref={row.registerTrigger()} data-open style={{ flexShrink: 0 }}>更多</button></DropdownMenuTrigger><DropdownMenuContent id={id}>{folded.map((i) => <DropdownMenuItem key={i}>{OWN_ACTIONS[i]}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div></div>
  }
  // part = 按鈕自己指到浮層裡的清單,late = 那份清單載入完才出現、內容沒給 id;stay = 打開時焦點留在按鈕上;auto = 裡面的欄位自己寫 autoFocus(這時 Radix 不派發開啟落點)
  return <Popover open={open} onOpenChange={onOpenChange}><PopoverTrigger asChild><button type="button" data-open {...(['part', 'late'].includes(kind) ? { 'aria-controls': 'own-list' } : {})}>篩選</button></PopoverTrigger><PopoverContent {...(kind === 'late' ? { 'data-late': '' } : { id })} aria-label="篩選" onOpenAutoFocus={kind === 'stay' ? (e) => e.preventDefault() : undefined}>{kind === 'auto' ? <input aria-label="關鍵字" autoFocus /> : null}{kind === 'late' && !changed ? <p>載入中</p> : <ul id="own-list"><li>逾期</li></ul>}</PopoverContent></Popover>
}

// F-open-landing-field-first(BL-1450):第一個可用的控件是按鈕,後面那一欄要不要優先。clipped = 觸發點在畫面中間,Popover 定位完才變矮、把欄位切到看不見
function FieldFirstScene({ kind, how }) {
  const [open, setOpen] = React.useState(() => { window.__left = 0; return false })
  window.__closeScene = () => setOpen(false)
  const gap = { below: 1200, clipped: 360 }[how]
  const lead = <Button variant="tertiary" size="sm" data-lead>重試</Button>, note = <Field><FieldLabel>備註</FieldLabel><Input data-note onBlur={() => { window.__left += 1 }} /></Field>
  const body = {
    tabs: <Tabs defaultValue="members"><TabsList><TabsTrigger value="general">一般</TabsTrigger><TabsTrigger value="members" data-lead>成員</TabsTrigger></TabsList><TabsContent value="members">{note}</TabsContent></Tabs>,
    table: <div>{lead}<div role="table" aria-label="附件"><div role="row"><div role="cell"><Input aria-label="檔名" data-note /></div></div></div></div>,
    readonly: <div>{lead}<Field><FieldLabel>備註</FieldLabel><Input data-note readOnly defaultValue="已歸檔" /></Field></div>,
    pager: <div>{lead}<div data-note><Pagination total={120} defaultPageSize={20} pageSizeOptions={[20, 50]} /></div></div>,
    segment: <div>{lead}<div data-note><SegmentedControl aria-label="圖表" defaultValue="a"><SegmentedControlItem value="a">長條</SegmentedControlItem><SegmentedControlItem value="b">折線</SegmentedControlItem></SegmentedControl></div></div>,
    toolbar: <div>{lead}<div data-toolbar="" data-note><Select aria-label="排序" options={[{ value: 'a', label: '最新' }]} value="a" onChange={() => {}} /></div></div>,
    // 停的是一顆按鈕的欄位:還在檢視樣子的就地編輯、已經有值的連結欄(都不在 Field 裡)、放在 Field 裡的按鈕
    inline: <div>{lead}<div data-note><InlineEdit label="標題" value="合約" onCommit={() => {}} /></div></div>,
    link: <div>{lead}<div data-note><LinkInput aria-label="網址" value="https://a.example/contract" onChange={() => {}} /></div></div>,
    field: <div>{lead}<Field><FieldLabel>方案</FieldLabel><Button variant="tertiary" data-note>選擇方案</Button></Field></div>,
    // 第一個欄位按一下就會改掉(開關、標籤鈕):不越過前面的按鈕;前面只有說明圖示就停在它
    toggle: <div>{lead}<div data-note><Switch aria-label="寄信通知" /></div>{<Input aria-label="信箱" />}</div>,
    chip: <div>{lead}<Field><FieldLabel>類別</FieldLabel><div data-note><ChipGroup type="multiple" aria-label="類別"><Chip value="a">合約</Chip></ChipGroup></div></Field></div>,
    toggleFirst: <div><Field><FieldLabel info="有人指派給你時寄信">寄信通知</FieldLabel><div data-note><Switch /></div></Field><Button data-lead>匯出</Button></div>,
  }[how] ?? <div>{lead}{gap ? <div style={{ height: gap }}>同步紀錄</div> : null}{note}</div>
  const button = <button type="button" data-open onClick={() => setOpen(true)}>看同步狀態</button>
  if (kind === 'Popover') return <Popover open={open} onOpenChange={setOpen}><div style={{ paddingTop: how === 'clipped' ? 380 : 0 }}><PopoverAnchor asChild>{button}</PopoverAnchor></div><PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>同步狀態</PopoverTitle></PopoverHeader><PopoverBody>{body}</PopoverBody></PopoverContent></Popover>
  if (kind === 'Sheet') return <div>{button}<Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog"><SheetHeader><SheetTitle>同步狀態</SheetTitle></SheetHeader><SheetBody>{body}</SheetBody></SheetContent></Sheet></div>
  return <div>{button}<Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>同步狀態</DialogTitle></DialogHeader><DialogBody>{body}</DialogBody></DialogContent></Dialog></div>
}

// F-open-landing-quiet(BL-1450):第一個控件是有提示的圖示鈕、沒有可以填的欄位
function QuietLandingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const body = <div><Button variant="text" size="sm" iconOnly startIcon={MoreHorizontal} aria-label="更多操作" data-lead /><Button size="sm" data-next>匯出</Button></div>
  const button = <button type="button" data-open onClick={() => setOpen(true)}>看月報</button>
  if (kind === 'Popover') return <Popover open={open} onOpenChange={setOpen}><PopoverAnchor asChild>{button}</PopoverAnchor><PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>月報</PopoverTitle></PopoverHeader><PopoverBody>{body}</PopoverBody></PopoverContent></Popover>
  if (kind === 'Sheet') return <div>{button}<Sheet open={open} onOpenChange={setOpen}><SheetContent id="scene-dialog"><SheetHeader><SheetTitle>月報</SheetTitle></SheetHeader><SheetBody>{body}</SheetBody></SheetContent></Sheet></div>
  return <div>{button}<Dialog open={open} onOpenChange={setOpen}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>月報</DialogTitle></DialogHeader><DialogBody>{body}</DialogBody></DialogContent></Dialog></div>
}

// F-open-no-css-object(BL-1450):掛上時報錯會連整棵畫面一起卸載 → 用 error boundary 接住,後面的場景才量得下去
class CrashCatcher extends React.Component {
  state = { crashed: null }
  static getDerivedStateFromError(error) { return { crashed: String(error?.message ?? error) } }
  render() { return this.state.crashed ? <p data-crashed>{this.state.crashed}</p> : this.props.children }
}
const REPORT_STATUS = [{ value: 'draft', label: '草稿' }, { value: 'sent', label: '已送出' }]
function NoCssObjectScene({ kind }) {
  if (kind === 'DropdownMenu') return <DropdownMenu><DropdownMenuTrigger asChild><Button data-open>更多動作</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製連結</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  if (kind === 'Select') return <Select aria-label="月報狀態" value="draft" options={REPORT_STATUS} onChange={() => {}} />
  if (kind === 'Combobox') return <Combobox aria-label="月報狀態" value={['draft']} options={REPORT_STATUS} onChange={() => {}} />
  return <QuietLandingScene kind={kind} />
}

// 兩個金額欄只差一個換行(匯入的表格常這樣):跳脫錯了會對到隔壁那一欄
const NO_CSS_COLS = [['name', '名稱', 'string'], ['amount\\n(net)', '金額(未稅)', 'number'], ['amount(net)', '金額', 'number']].map(([accessorKey, header, type]) => ({ accessorKey, header, meta: { type, editable: true, width: 160 } }))
function NoCssTableScene({ sheet }) {
  const [rows, setRows] = React.useState(() => ['機票', '住宿', '交通', '餐費'].map((name, i) => ({ id: 'r' + i, name, 'amount\\n(net)': 1200 + i, 'amount(net)': 1260 + i })))
  window.__dropRow = (id) => setRows((all) => all.filter((r) => r.id !== id))
  return <DataTable aria-label="請款明細" columns={NO_CSS_COLS} data={rows} getRowId={(r) => r.id} maxHeight="none" spreadsheetMode={sheet} onCellCommit={() => {}} />
}

// F-open-landing-footer(BL-247;同一段規格的頁尾那一步):body 只有說明文字 → 開啟落點是頁尾第一顆按得到的按鈕。
// 陷阱:分步流程第一步的「上一步」只藏起來佔位(visibility: hidden)—— 自寫選擇器會選中它,focus() 落空、焦點留在外殼
function FooterLandingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const footer = (
    <>
      <Button variant="tertiary" style={{ visibility: 'hidden' }}>上一步</Button>
      <Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button>
      <Button variant="primary">下一步</Button>
    </>
  )
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>匯入成員</button>
      {kind === 'sheet' ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent id="scene-dialog"><SheetHeader><SheetTitle>匯入成員</SheetTitle></SheetHeader><SheetBody>先下載範本、填好後再上傳。</SheetBody><SheetFooter>{footer}</SheetFooter></SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent id="scene-dialog" height="hug" width={480}><DialogHeader><DialogTitle>匯入成員</DialogTitle></DialogHeader><DialogBody>先下載範本、填好後再上傳。</DialogBody><DialogFooter>{footer}</DialogFooter></DialogContent>
        </Dialog>
      )}
    </div>
  )
}
// F-open-landing-roving(2026-12-05,b160 misc 規格核對 M1;dialog.spec.md「A11y 預設」開啟落點):Dialog body 第一個控件是 roving 複合元件
// (RadioGroup / SegmentedControl / Tabs —— Radix roving focus:還沒聚焦過的群組裡每一項都是 tabindex=-1,Tab 路上那一站是群組本身)。
// 選中的那一項刻意不是第一項:4bb42b4c1 前的選擇器落第一項、4bb42b4c1 整組跳過(落到下一欄,只有群組時落頁尾「取消」),兩種錯都量得出來。
// 三種形狀:單選後面接文字欄(匯出報表)、只有分段按鈕(對話框裡只有一組報表週期)、
// 分頁(專案設定,選中分頁的內容裡有輸入框)。
// F-open-landing-list / N-list-keys(2026-12-22;command.spec.md「A11y 預設」沒有搜尋框的清單):勾選清單放在 Popover / Dialog / Sheet 裡、沒有搜尋框。
// search = 對照:有搜尋框時焦點在搜尋框,清單不另佔一站。
// F-open-landing-no-option / F-list-stop-follows(2026-12-24):rows = 換掉那三列(null = 空的);top = 搜尋框那個位置。
// LateSwap = 清單旁邊或裡面的小元件自己換(收到 list-swap 才換),CommandList 不重繪。
function LateSwap({ from, to }) {
  const [on, setOn] = React.useState(false)
  React.useEffect(() => { const swap = () => setOn((v) => !v); window.addEventListener('list-swap', swap); return () => window.removeEventListener('list-swap', swap) }, [])
  return on ? to : from
}
const stateRows = (props, names = ['未開始', '進行中', '已完成']) => names.map((name) => <CommandItem key={name} value={name} {...props}>{name}</CommandItem>)
function ListLandingScene({ kind, search, long, rows, top }) {
  const [open, setOpen] = React.useState(false)
  const [picked, setPicked] = React.useState(['todo'])
  window.__closeScene = () => setOpen(false)
  window.__picked = picked
  const list = (
    <CommandRoot gutter="surface">
      {search && <CommandInput placeholder="搜尋狀態" />}
      {top}
      <CommandList label="狀態">
        {rows !== undefined ? rows : [['todo', '未開始'], ['doing', '進行中'], ['done', '已完成'], ...(long ? Array.from({ length: 40 }, (_, i) => ['stage' + i, '第 ' + (i + 1) + ' 階段審查中']) : [])].map(([value, label]) => (
          <CommandItem key={value} value={value} checked={picked.includes(value)}
            onSelect={() => setPicked((p) => (p.includes(value) ? p.filter((x) => x !== value) : [...p, value]))}>{label}</CommandItem>
        ))}
      </CommandList>
    </CommandRoot>
  )
  const footer = <><Button variant="secondary" onClick={() => setPicked([])}>清除</Button><Button onClick={() => setOpen(false)}>套用</Button></>
  if (kind === 'popover') {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button data-open>篩選狀態</Button></PopoverTrigger>
        <PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>篩選狀態</PopoverTitle></PopoverHeader><PopoverBody>{list}</PopoverBody><div data-list-footer>{footer}</div></PopoverContent>
      </Popover>
    )
  }
  const [Root, Content, Header, Title, Body, Footer] = kind === 'sheet' ? [Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetFooter] : [Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter]
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>篩選狀態</button>
      <Root open={open} onOpenChange={setOpen}>
        <Content id="scene-dialog"><Header><Title>篩選狀態</Title></Header><Body>{list}</Body><Footer data-list-footer>{footer}</Footer></Content>
      </Root>
    </div>
  )
}
// F-leave-page-*(2026-12-25,BL-911):頁面上只有這一顆觸發鈕,所以它同時是第一格與最後一格。plain = 面板裡沒有可停的東西;
// two = 兩個互不相干的 Popover 同時開著(焦點移動不關,才同時在);nested = 開在 Dialog 裡
function LeavePageScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const [second, setSecond] = React.useState(false)
  const [dialog, setDialog] = React.useState(false)
  window.__leave = { setOpen, setSecond, setDialog }
  window.__closeScene = () => { setOpen(false); setSecond(false); setDialog(false) }
  const stay = kind === 'two' ? { onFocusOutside: (e) => e.preventDefault() } : {}
  const first = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button data-open>到期日</Button></PopoverTrigger>
      <PopoverContent id="scene-popover" aria-label="到期日" {...stay}>
        <PopoverBody>{kind === 'plain' ? <p>合約在 12 月 31 日到期</p> : <Button data-inside>改成月底</Button>}</PopoverBody>
      </PopoverContent>
    </Popover>
  )
  if (kind === 'nested') return <><Button onClick={() => setDialog(true)}>續約</Button><Dialog open={dialog} onOpenChange={setDialog}><DialogContent id="scene-dialog"><DialogHeader><DialogTitle>續約</DialogTitle></DialogHeader><DialogBody>{first}</DialogBody></DialogContent></Dialog></>
  return <>{first}{kind === 'two' && <Popover open={second} onOpenChange={setSecond}><PopoverTrigger asChild><Button>負責人</Button></PopoverTrigger><PopoverContent aria-label="負責人" {...stay}><PopoverBody><Button>換人</Button></PopoverBody></PopoverContent></Popover>}</>
}
function RovingLandingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const title = kind === 'radio' ? '匯出 2026 Q4 營收報表' : kind === 'segmented' ? '排程寄送週報' : '「官網改版」專案設定'
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>{title}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={480}>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <DialogBody>
            {kind === 'radio' && (
              <>
                <Field data-landing="group"><FieldLabel>匯出格式</FieldLabel>
                  <RadioGroup defaultValue="xlsx"><RadioGroupItem value="csv" label="CSV" /><RadioGroupItem value="xlsx" label="Excel" /><RadioGroupItem value="pdf" label="PDF" /></RadioGroup>
                </Field>
                <Field data-landing="next"><FieldLabel>檔名</FieldLabel><Input defaultValue="2026Q4-營收" /></Field>
              </>
            )}
            {kind === 'segmented' && (
              <div data-landing="group">
                <SegmentedControl defaultValue="week" width="fill" aria-label="報表週期">
                  <SegmentedControlItem value="day">日</SegmentedControlItem><SegmentedControlItem value="week">週</SegmentedControlItem><SegmentedControlItem value="month">月</SegmentedControlItem>
                </SegmentedControl>
              </div>
            )}
            {kind === 'tabs' && (
              <Tabs defaultValue="members">
                <div data-landing="group">
                  <TabsList><TabsTrigger value="general">一般</TabsTrigger><TabsTrigger value="members">成員</TabsTrigger><TabsTrigger value="notify">通知</TabsTrigger></TabsList>
                </div>
                <TabsContent value="general">專案名稱、說明與封面</TabsContent>
                <TabsContent value="members"><Button variant="tertiary">邀請成員</Button></TabsContent>
                <TabsContent value="notify">議題指派與到期提醒</TabsContent>
              </Tabs>
            )}
          </DialogBody>
          <DialogFooter><Button variant="secondary" onClick={() => setOpen(false)}>取消</Button><Button>確定</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// F-inline-disabled(2026-11-26,產品 canary 回報 C20;inline-action.spec.md「互動狀態」的「自身停用」列):群組標題列的行內動作鈕
// (SidebarGroupAction → ItemInlineActionButton)停用 vs 同頁可用的一顆(對照:滑過真的會變,證明量具看得到回饋)。
// 「所有專案」已達方案上限 → 建立專案停用;「我的收藏」的新增可用。text-fg-disabled 的探針給「停用字色」的期望值(不寫死顏色)。
function InlineDisabledScene() {
  return (
    <SidebarProvider style={{ minHeight: 'auto' }}>
      <div style={{ width: 280, padding: 16 }}>
        <SidebarGroup>
          <SidebarGroupLabel>所有專案</SidebarGroupLabel>
          <SidebarGroupAction icon={Plus} aria-label="建立專案" disabled data-inline="disabled" />
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>我的收藏</SidebarGroupLabel>
          <SidebarGroupAction icon={Plus} aria-label="新增收藏" data-inline="enabled" />
        </SidebarGroup>
        <span className="text-fg-disabled" data-probe-disabled>停用字色</span>
      </div>
    </SidebarProvider>
  )
}

// K-cmdb(2026-11-26,產品 canary 回報 C13;sidebar.spec.md「持久化與快捷鍵」):頁面有一個可收合的側欄,「工作區設定」對話框裡是
// 不可收合(collapsible="none")的設定導覽(Notion / Linear 設定視窗的左側分頁)。對話框在頁面 Provider 之後才掛上 → 頁面的 ⌘B 監聽先註冊、先跑。
const CMDB_NAV = [['general', '一般'], ['members', '成員與權限'], ['billing', '帳單'], ['notify', '通知']]
function DialogSidebarHandle() { window.__dialogSidebar = useSidebar(); return null }
function RowOnlySidebarHandle() { window.__rowOnlySidebar = useSidebar(); return null }
// K-cmdb-rowonly(2026-12-01,BL-002):同一個對話框改放「對話框的左導覽」的程式給法 —— SidebarProvider 只給列 context、沒有 <Sidebar> 外框
//(overlay-surface.spec.md「左導覽 + 右內容」;dialog.stories.tsx「超大檔位:兩欄個人設定」的 SettingsSectionNav 同一個寫法)
function CmdBScene() {
  const [open, setOpen] = React.useState(false)
  const [rowOnly, setRowOnly] = React.useState(false)
  window.__closeScene = () => { setOpen(false); setRowOnly(false) }
  window.__openRowOnly = () => { setRowOnly(true); setOpen(true) }
  return (
    <SidebarProvider defaultActiveId="issues" style={{ minHeight: 'auto' }} data-cmdb="page">
      <Sidebar collapsible="offcanvas">
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem><SidebarMenuButton id="issues">議題</SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton id="projects">專案</SidebarMenuButton></SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <div>
        <button type="button" data-open onClick={() => setOpen(true)}>工作區設定</button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent id="scene-dialog" height="hug" width={720}>
            <DialogHeader><DialogTitle>工作區設定</DialogTitle></DialogHeader>
            <DialogBody>
              {rowOnly ? (
                <nav aria-label="設定分類">
                  <SidebarProvider defaultActiveId="general" className="min-h-0" data-cmdb="dialog-rowonly">
                    <RowOnlySidebarHandle />
                    <SidebarMenu>
                      {CMDB_NAV.map(([id, label]) => <SidebarMenuItem key={id}><SidebarMenuButton id={id}>{label}</SidebarMenuButton></SidebarMenuItem>)}
                    </SidebarMenu>
                  </SidebarProvider>
                </nav>
              ) : (
                <SidebarProvider defaultActiveId="general" style={{ minHeight: 'auto' }} data-cmdb="dialog">
                  <DialogSidebarHandle />
                  <Sidebar collapsible="none">
                    <SidebarContent>
                      <SidebarMenu>
                        {CMDB_NAV.map(([id, label]) => <SidebarMenuItem key={id}><SidebarMenuButton id={id}>{label}</SidebarMenuButton></SidebarMenuItem>)}
                      </SidebarMenu>
                    </SidebarContent>
                  </Sidebar>
                </SidebarProvider>
              )}
            </DialogBody>
          </DialogContent>
        </Dialog>
      </div>
    </SidebarProvider>
  )
}

// B-leave / N-esc-tab(2026-10-21 r1b fields F1 / N1):必填的七種彈出型欄位 + 一個一般 Popover;consumer 的 onBlur 逐欄計次
// K-cmdb-live / K-cmddot* / F-aside*:四區版面 + AI agent 對話區那種 aria-live 區(它讓 Radix 不標外殼 aria-hidden)
// F-inert-opener(BL-1404):清單處理中整塊停用(或只停用觸發鈕,window.__own),打開對話框 / 浮出面板的那一顆還在裡面
function InertOpenerScene() {
  const [busy, setBusy] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const [filter, setFilter] = React.useState(false)
  const start = <button type="button" data-start onClick={() => { setBusy(true); setAsking(false); setFilter(false) }}>開始處理</button>
  return (
    <div>
      <input aria-label="搜尋工單" />
      <div ref={(el) => { el?.toggleAttribute('inert', busy && !window.__own) }}>
        <button type="button" data-open onClick={() => setAsking(true)}>刪除草稿</button>
        <Popover open={filter} onOpenChange={setFilter}><PopoverTrigger asChild><button type="button" data-filter disabled={busy && window.__own}>篩選</button></PopoverTrigger><PopoverContent aria-label="篩選">{start}</PopoverContent></Popover>
      </div>
      <button type="button">匯出</button>
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent id="scene-dialog" height="hug" width={400} aria-describedby={undefined}><DialogHeader><DialogTitle>刪除草稿?</DialogTitle></DialogHeader><DialogBody>{start}</DialogBody></DialogContent></Dialog>
    </div>
  )
}
// F-covered-landing、F-shell-main-late(BL-1389、BL-1390):AI agent 面板並排 → 版面變窄變成浮層、蓋住主內容。window.__late = 產品晚幾毫秒才真的關面板(-1 = 沒關);window.__fixed = 面板不能調寬;「通知」在面板蓋住時仍可用(persistentElements)
function CoveredNav() {
  const shell = useAppShell()
  return <button type="button" data-nav onClick={() => shell.navigateFromAgent()}>前往工單 #4821</button>
}
const CoveredOwn = () => window.__plain ? <button type="button" data-own>對話紀錄</button> : (
  <Popover><PopoverTrigger asChild><button type="button" data-own>對話紀錄</button></PopoverTrigger><PopoverContent aria-label="對話紀錄"><button type="button">部署排程</button></PopoverContent></Popover>
)
function CoveredMainScene() {
  const [narrow, setNarrow] = React.useState(false)
  const [agent, setAgent] = React.useState(true)
  const [asking, setAsking] = React.useState(false)
  const [gone, setGone] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  Object.assign(window, { __narrow: (on = true) => setNarrow(on), __dropOpener: (hold) => { setBusy(hold); setGone(true); setAsking(false) }, __closeScene: () => setAsking(false) })
  const close = (open) => (window.__late < 0 ? undefined : window.__late ? setTimeout(() => setAgent(open), window.__late) : setAgent(open))
  return (
    <>
    <Button data-stay>通知</Button>
    <div style={{ position: 'relative', width: narrow ? 420 : 1060, height: 560 }}>
      <AppShell mainMinWidth={300} agent={<AgentPanelDock open={agent} onOpenChange={close}>{({ close: hide }) => (
        <AgentPanel data-covering resizable={!window.__fixed} persistentElements={() => [...document.querySelectorAll('[data-stay]')]} onClose={hide}><CoveredOwn /><CoveredNav /><AgentPromptInput value="" onValueChange={() => {}} onSubmit={() => {}} /></AgentPanel>)}</AgentPanelDock>}>
        <input aria-label="搜尋工單" /><Popover><PopoverTrigger asChild><Button data-filter>篩選</Button></PopoverTrigger><PopoverContent aria-label="篩選"><button type="button">只看我的</button></PopoverContent></Popover><div ref={(el) => { el?.toggleAttribute('inert', busy) }}>{!gone && <Button data-open onClick={() => setAsking(true)}>刪除草稿</Button>}</div><Button>匯出</Button>
      </AppShell>
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent id="scene-dialog" height="hug" width={400}><DialogHeader><DialogTitle>刪除草稿?</DialogTitle></DialogHeader><DialogBody>刪除後無法復原。</DialogBody></DialogContent></Dialog>
    </div>
    </>
  )
}
function ShellMain({ onConfirm, gone }) {
  const { requestAside } = useAppShell()
  const [filter, setFilter] = React.useState(false), [due, setDue] = React.useState(false)
  return (
    <div>
      {!gone && <button type="button" data-aside-open onClick={() => requestAside()}>開啟 ENG-1038 詳情</button>}
      <button type="button" data-open onClick={onConfirm}>結束 Sprint 42</button>
      <Popover open={filter} onOpenChange={setFilter}>
        <PopoverTrigger asChild><button type="button" data-popover-open>篩選</button></PopoverTrigger>
        <PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>篩選</PopoverTitle></PopoverHeader><PopoverBody><button type="button" data-in-popover>只看我的</button>
          <button type="button" data-aside-in-popover onClick={() => { setFilter(false); requestAside() }}>看 ENG-1040</button></PopoverBody></PopoverContent>
      </Popover>
      {/* 沒有觸發鈕、由產品自己打開的那一種:沒有 aria-controls 可以往回找 */}
      <Popover open={due} onOpenChange={setDue}>
        <PopoverAnchor asChild><button type="button" data-due-open onClick={() => setDue(true)}>即將到期</button></PopoverAnchor>
        <PopoverContent id="scene-popover"><PopoverHeader><PopoverTitle>即將到期</PopoverTitle></PopoverHeader><PopoverBody>
          <button type="button" data-aside-in-due onClick={() => { setDue(false); requestAside() }}>看 ENG-1052</button></PopoverBody></PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild><button type="button" data-kept-open>常用條件</button></PopoverTrigger>
        <PopoverContent id="scene-popover" aria-label="常用條件" onInteractOutside={(e) => e.preventDefault()}><PopoverBody>
          <button type="button" data-aside-in-kept onClick={() => requestAside()}>看 ENG-1060</button></PopoverBody></PopoverContent>
      </Popover>
    </div>
  )
}
function AppShellScene() {
  const [confirm, setConfirm] = React.useState(false)
  const [gone, setGone] = React.useState(false)
  window.__closeScene = () => setConfirm(false)
  window.__removeAsideOpener = () => setGone(true)
  return (
    <SidebarProvider defaultActiveId="issues" data-cmdb="page">
      <AppShell mainMinWidth={300}
        sidebar={<Sidebar collapsible="offcanvas"><SidebarContent><SidebarMenu><SidebarMenuItem><SidebarMenuButton id="issues">議題</SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarContent></Sidebar>}
        aside={<AppShellAside title="ENG-1038"><button type="button" data-in-aside>指派給我</button></AppShellAside>}
        agent={<div role="log" aria-live="polite">Sprint 42 還有 3 筆未完成。</div>}
      >
        <SidebarTrigger />
        <ShellMain onConfirm={() => setConfirm(true)} gone={gone} />
      </AppShell>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent id="scene-dialog" height="hug" width={480}>
          <DialogHeader><DialogTitle>結束 Sprint 42？</DialogTitle></DialogHeader>
          <DialogBody><button type="button" data-in-dialog>取消</button></DialogBody>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}
// 兩頁共用一個 AppShell:「我的工作」沒有右側面板,「Sprint 42」有(開關不受控)
function AppShellPagesScene() {
  const [sprint, setSprint] = React.useState(false)
  return (
    <SidebarProvider defaultActiveId="mine">
      <AppShell mainMinWidth={300}
        sidebar={<Sidebar collapsible="offcanvas"><SidebarContent><SidebarMenu><SidebarMenuItem><SidebarMenuButton id="mine">我的工作</SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarContent></Sidebar>}
        aside={sprint && <AppShellAside title="ENG-1038">內容</AppShellAside>}
      ><button type="button" data-next-page onClick={() => setSprint(true)}>Sprint 42</button></AppShell>
    </SidebarProvider>
  )
}
const DECISION = [{ id: 'when', label: '公告要什麼時候發布？', options: [
  { value: 'now', label: '現在發布', description: '送出後立刻通知全公司' },
  { value: 'noon', label: '今天中午', description: '午休前最多人在線上' },
  { value: 'monday', label: '下週一早上', description: '和週會議程一起公布' },
] }]
function DecisionScene() {
  return (
    <div style={{ height: '100vh' }}>
      <AgentPanel onClose={() => {}}>
        <AgentPanelHeader title="發布公告草稿" conversations={[]} onNewConversation={() => {}} onClose={() => {}} />
        <AgentConversation>{null}</AgentConversation>
        <div className="relative">
          <AgentPromptInput value="" onValueChange={() => {}} onSubmit={() => {}} />
          <AgentDecisionCard data-decision questions={DECISION} onSubmit={() => {}} onCancel={() => {}} />
        </div>
      </AgentPanel>
    </div>
  )
}
const MixedContentScene = MixedContent.render
const LayersInsideMenuScene = LayersInsideMenu.render
const LayersOutsideMenuScene = LayersOutsideMenu.render
// 並存的檢視器(旁邊留一區照常可用)放在側欄裡:檢視器以外設成 inert 的那一步跟著 open 走,不在 Portal 裡
function MenuViewerCoexistScene() {
  const [open, setOpen] = React.useState(false)
  const keepRef = React.useRef(null)
  const keep = React.useCallback(() => [keepRef.current].filter(Boolean), [])
  return (
    <SidebarProvider defaultActiveId="issues">
      <AppShell mainMinWidth={600}
        sidebar={<Sidebar collapsible="icon"><SidebarContent>
          <SidebarMenu><SidebarMenuItem><SidebarMenuButton startIcon={Eye} onClick={() => setOpen(true)}>最近的附件</SidebarMenuButton></SidebarMenuItem></SidebarMenu>
          <FileViewer open={open} onOpenChange={setOpen} persistentElements={keep} files={[{ id: 'f1', url: 'about:blank', name: '2026-Q3-合約.zip', mimeType: 'application/zip', size: 2048 }]} />
        </SidebarContent></Sidebar>}
      ><SidebarTrigger /></AppShell>
      <button ref={keepRef} type="button" className="fixed bottom-0 right-0">詢問助理</button>
    </SidebarProvider>
  )
}
const LEAVE_BANKS = [{ value: '004', label: '004 臺灣銀行' }, { value: '812', label: '812 台新銀行' }, { value: '822', label: '822 中國信託' }]
function LeaveScene() {
  const form = useFormValidation({
    initialValues: { bank: '', branch: '', tags: [], due: '', at: '', period: [null, null], owner: [] },
    validate: {
      bank: (v) => (v ? undefined : '收款銀行必填'), branch: (v) => (v ? undefined : '分行必填'), tags: (v) => (v.length ? undefined : '標籤必填'),
      due: (v) => (v ? undefined : '截止日必填'), at: (v) => (v ? undefined : '時間必填'),
      period: (v) => (v[0] && v[1] ? undefined : '出差期間必填'), owner: (v) => (v.length ? undefined : '主管必填'),
    },
    onSubmit: () => {},
  })
  const p = (k) => { const props = form.getInputProps(k); return { ...props, onBlur: (e) => { count('blur:' + k); props.onBlur(e) } } }
  const err = (k) => (form.errors[k] ? <p role="alert" data-error-for={k}>{form.errors[k]}</p> : null)
  return (
    <div style={{ display: 'flex', gap: 40 }}>
      <form aria-label="離開表單" style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 280 }}>
        <Select aria-label="收款銀行" options={LEAVE_BANKS} {...p('bank')} />{err('bank')}
        <Select aria-label="分行" searchable options={LEAVE_BANKS} {...p('branch')} />{err('branch')}
        <Combobox aria-label="標籤" options={TAGS} {...p('tags')} />{err('tags')}
        <DatePicker aria-label="截止日" {...p('due')} value={form.values.due || null} />{err('due')}
        <TimePicker aria-label="時間" {...p('at')} />{err('at')}
        <DatePicker.Range {...p('period')} />{err('period')}
        <PeoplePicker aria-label="主管" people={PEOPLE} {...p('owner')} value={form.values.owner[0] ?? null} />{err('owner')}
      </form>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 280 }}>
        <input aria-label="備註" data-leave-next />
        <div data-leave-blank style={{ height: 240 }} />
        <Popover>
          <PopoverTrigger asChild><Button data-leave-pop>篩選</Button></PopoverTrigger>
          <PopoverContent aria-label="篩選面板"><div style={{ padding: 16 }}><Button>套用</Button></div></PopoverContent>
        </Popover>
        <button type="button" data-leave-after>之後</button>
      </div>
    </div>
  )
}
// N-esc-tab-modal(2026-10-27):DialogTrigger / SheetTrigger 開的 modal,外加「儲存鈕非同步關閉」的對話框(非離散更新,焦點鎖在收起那一刻還掛著)
function ModalExitScene() {
  const [dlg, setDlg] = React.useState(false)
  const [sheet, setSheet] = React.useState(false)
  const [save, setSave] = React.useState(false)
  const [viewer, setViewer] = React.useState(false)
  window.__closeScene = () => { setDlg(false); setSheet(false); setSave(false); setViewer(false) }
  const [busy, setBusy] = React.useState(false) // 開著的時候觸發鈕停用,關掉才又能按
  const [gone, setGone] = React.useState('') // 收起動畫還在播時,打開它的那一顆不見了
  window.__goneOpener = setGone
  window.__openByCode = { dialog: (hold) => { setBusy(hold); setDlg(true) }, sheet: () => setSheet(true) } // 程式打開(載入完、倒數到了):打開時焦點不在任何一顆上
  return (
    <div style={{ display: 'flex', gap: 12, padding: 16 }}>
      <Dialog open={dlg} onOpenChange={setDlg}>
        {gone !== 'dialog' && <DialogTrigger asChild><Button data-exit-trigger="dialog" disabled={busy && dlg}>新增成員</Button></DialogTrigger>}
        <DialogContent data-exit-probe="dialog" height="hug" width={440}>
          <DialogHeader><DialogTitle>新增成員</DialogTitle></DialogHeader>
          <DialogBody><label>Email<input defaultValue="ada@acme.com" /></label></DialogBody>
        </DialogContent>
      </Dialog>
      <button type="button">之後一</button>
      <Sheet open={sheet} onOpenChange={setSheet}>
        {gone !== 'sheet' && <SheetTrigger asChild><Button data-exit-trigger="sheet">編輯成員</Button></SheetTrigger>}
        <SheetContent data-exit-probe="sheet">
          <SheetHeader><SheetTitle>編輯成員</SheetTitle></SheetHeader>
          <SheetBody><label>職稱<input defaultValue="設計師" /></label></SheetBody>
        </SheetContent>
      </Sheet>
      <button type="button">之後二</button>
      <Dialog open={save} onOpenChange={setSave}>
        <DialogTrigger asChild><Button data-exit-trigger="save">重新命名</Button></DialogTrigger>
        <DialogContent data-exit-probe="save" height="hug" width={440}>
          <DialogHeader><DialogTitle>重新命名</DialogTitle></DialogHeader>
          <DialogBody><Button data-exit-save onClick={() => setTimeout(() => setSave(false), 50)}>儲存</Button></DialogBody>
        </DialogContent>
      </Dialog>
      <button type="button">之後三</button>
      {/* FileViewer:受控 open、沒有觸發點(附件縮圖 / 「預覽」鈕開的那種);開啟者由 useTriggerlessFocusReturn 記 */}
      {gone !== 'fileviewer' && <Button data-exit-trigger="fileviewer" onClick={() => setViewer(true)}>預覽合約</Button>}
      <FileViewer data-exit-probe="fileviewer" open={viewer} onOpenChange={setViewer}
        files={[{ id: 'fv1', url: 'about:blank', name: '2026-Q3-合約.zip', mimeType: 'application/zip', size: 2048 }]} />
      <button type="button">之後四</button>
    </div>
  )
}
// N-esc-tab-in-dialog(BL-1464):外層對話框 / 側板裡「更多 → 備註(最後一格)」,「更多」開選單 / 小面板 / 確認框
function NestedExitScene({ host, kind, lines }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  const [Root, Trigger, Content, Header, Title, Body] = host === 'sheet' ? [Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody] : [Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody]
  const more = <Button data-nest-more>更多</Button>
  return (
    <div style={{ padding: 16 }}>
      <Root open={open} onOpenChange={setOpen}>
        <Trigger asChild><Button data-nest-open>編輯專案</Button></Trigger>
        <Content data-nest-host>
          <Header><Title>編輯專案</Title></Header>
          <Body>
            {kind === 'menu' && <DropdownMenu><DropdownMenuTrigger asChild>{more}</DropdownMenuTrigger><DropdownMenuContent data-nest-probe><DropdownMenuItem>封存專案</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
            {kind === 'popover' && <Popover><PopoverTrigger asChild>{more}</PopoverTrigger><PopoverContent data-nest-probe aria-label="通知設定"><PopoverBody><Button>套用</Button></PopoverBody></PopoverContent></Popover>}
            {kind === 'confirm' && <Dialog><DialogTrigger asChild>{more}</DialogTrigger><DialogContent data-nest-probe height="hug" width={440}><DialogHeader><DialogTitle>要封存嗎</DialogTitle></DialogHeader><DialogBody><Button>封存</Button></DialogBody></DialogContent></Dialog>}
            {lines ? <textarea aria-label="備註" defaultValue="第二季先不動" /> : <input aria-label="備註" defaultValue="第二季先不動" />}
          </Body>
        </Content>
      </Root>
      <button type="button">頁面後面的按鈕</button>
    </div>
  )
}
// 同一列的另一半:角落導覽卡也是 role="dialog",但沒有焦點圈 —— 頁面上的浮層收完之後,在卡裡按 Tab 照樣走得回頁面
const NestedExitCornerScene = () => (
  <div style={{ padding: 16 }}>
    <Popover><PopoverTrigger asChild><Button data-nest-more>篩選</Button></PopoverTrigger><PopoverContent data-nest-probe aria-label="篩選"><PopoverBody><Button>套用</Button></PopoverBody></PopoverContent></Popover>
    <Coachmark defaultOpen kind="tips" title="篩選可以存起來" description="下次直接點名稱" step={{ current: 2, total: 3 }} onNext={() => {}} onPrev={() => {}} />
  </div>
)
// F-confirm-close-parent(2026-12-11,BL-430):觸發鈕開的 Dialog / Sheet 上疊一個確認框(受控、沒有觸發點)。按外層 × 不直接關、改問要不要放棄修改,
// 按「不儲存並關閉」→ 確認框在自己收起那一刻擋掉還焦點(要關的是整個外層)、再把外層關掉(dialog.stories.tsx「並排編輯面板:任務類型設定」同一個寫法)。
// prevent = false 是對照:確認框不擋,先把焦點還給外層的 ×、外層再關(修前就回觸發鈕 —— 證明量具看得到「回到觸發鈕」)
function ConfirmParentScene({ kind, prevent }) {
  const [open, setOpen] = React.useState(false)
  const [confirm, setConfirm] = React.useState(false)
  const confirmed = React.useRef(false)
  window.__closeScene = () => { setConfirm(false); setOpen(false) }
  const sheet = kind === 'sheet'
  const Root = sheet ? Sheet : Dialog
  const Trigger = sheet ? SheetTrigger : DialogTrigger
  const Content = sheet ? SheetContent : DialogContent
  const Header = sheet ? SheetHeader : DialogHeader
  const Title = sheet ? SheetTitle : DialogTitle
  const Body = sheet ? SheetBody : DialogBody
  return (
    <div style={{ display: 'flex', gap: 12, padding: 16 }}>
      <Root open={open} onOpenChange={(next) => { if (next) setOpen(true); else setConfirm(true) }}>
        <Trigger asChild><Button data-parent-trigger>任務類型設定</Button></Trigger>
        <Content data-parent-probe>
          <Header><Title>任務類型設定</Title></Header>
          <Body><label>狀態名稱<input defaultValue="進行中" /></label></Body>
          <Dialog open={confirm} onOpenChange={setConfirm}>
            <DialogContent data-confirm-probe width="sm" height="hug" onCloseAutoFocus={(e) => {
              if (!confirmed.current) return
              confirmed.current = false
              if (prevent) e.preventDefault()
              setOpen(false)
            }}>
              <DialogHeader><DialogTitle>要放棄未儲存的修改?</DialogTitle></DialogHeader>
              <DialogBody><p>「進行中」的修改還沒儲存,關閉任務類型設定會遺失這些修改。</p></DialogBody>
              <DialogFooter>
                <DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose>
                <Button data-discard variant="primary" danger onClick={() => { confirmed.current = true; setConfirm(false) }}>不儲存並關閉</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Content>
      </Root>
      <button type="button">之後</button>
    </div>
  )
}
// F-menu-closes-side(2026-12-24):旁邊開著一塊說明(錨點開的 Popover,按旁邊不關),「更多」裡的那一項把它跟自己一起關掉。
// inside = 「更多」就在說明裡(對照)。觸發鈕寫了自己的 id = 選單的名字指不到它
// host = 說明是哪一種:anchor 錨點開的 Popover;own 有自己觸發鈕的 Popover;dialog / sheet = 不擋頁面(modal={false})的對話框、側板
function MenuClosesSideScene({ kind, inside, host = 'anchor' }) {
  const [side, setSide] = React.useState(false)
  const [own, setOwn] = React.useState(false)
  window.__closeScene = () => { setOwn(false); setSide(false) }
  const both = () => { setOwn(false); setSide(false) }
  const trigger = <Button id="side-more" data-side-more variant="tertiary">更多</Button>
  const go = <Button data-side-go size="sm" onClick={both}>關閉說明</Button>
  const more = kind === 'menu'
    ? <DropdownMenu><DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-side-go onSelect={() => setSide(false)}>關閉說明</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    : kind === 'popover'
      ? <Popover open={own} onOpenChange={setOwn}><PopoverTrigger asChild>{trigger}</PopoverTrigger><PopoverContent aria-label="版面"><PopoverBody>{go}</PopoverBody></PopoverContent></Popover>
      : <Dialog open={own} onOpenChange={setOwn}><DialogTrigger asChild>{trigger}</DialogTrigger><DialogContent width="sm" height="hug"><DialogHeader><DialogTitle>版面</DialogTitle></DialogHeader><DialogBody>{go}</DialogBody></DialogContent></Dialog>
  const step = <><p>第一步:選日期</p>{inside ? more : <button type="button">下一步</button>}</>
  const stay = { 'data-side-probe': '', onInteractOutside: (e) => e.preventDefault() }
  const opener = <button data-side-opener type="button">打開說明</button>
  return (
    <div style={{ display: 'flex', gap: 400, padding: 16 }}>
      {inside ? null : more}
      {host === 'dialog' ? (
        <Dialog modal={false} open={side} onOpenChange={setSide}><DialogTrigger asChild>{opener}</DialogTrigger><DialogContent {...stay} width="sm" height="hug"><DialogHeader><DialogTitle>說明</DialogTitle></DialogHeader><DialogBody>{step}</DialogBody></DialogContent></Dialog>
      ) : host === 'sheet' ? (
        <Sheet modal={false} open={side} onOpenChange={setSide}><SheetTrigger asChild>{opener}</SheetTrigger><SheetContent {...stay}><SheetHeader><SheetTitle>說明</SheetTitle></SheetHeader><SheetBody>{step}</SheetBody></SheetContent></Sheet>
      ) : (
        <Popover open={side} onOpenChange={setSide}>
          {host === 'own'
            ? <PopoverTrigger asChild>{opener}</PopoverTrigger>
            : <PopoverAnchor asChild><button data-side-opener type="button" onClick={() => setSide(true)}>打開說明</button></PopoverAnchor>}
          <PopoverContent {...stay} aria-label="說明"><PopoverBody>{step}</PopoverBody></PopoverContent>
        </Popover>
      )}
    </div>
  )
}
// F-menu-opened-side(2026-12-25):「更多」選單選一項 → 程式打開有自己觸發鈕的說明,之後沒有再按任何東西、程式把它關掉。那一下是打開它的、不是關掉它的
function MenuOpensSideScene() {
  const [side, setSide] = React.useState(false)
  window.__closeScene = () => setSide(false)
  window.__closeSide = () => setSide(false)
  return (
    <div style={{ display: 'flex', gap: 400, padding: 16 }}>
      <DropdownMenu><DropdownMenuTrigger asChild><Button data-side-more variant="tertiary">更多</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-side-go onSelect={() => setSide(true)}>看說明</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
      <Popover open={side} onOpenChange={setSide}>
        <PopoverTrigger asChild><button data-side-opener type="button">打開說明</button></PopoverTrigger>
        <PopoverContent data-side-probe aria-label="說明" onInteractOutside={(e) => e.preventDefault()}><PopoverBody><p>第一步:選日期</p><button type="button">下一步</button></PopoverBody></PopoverContent>
      </Popover>
    </div>
  )
}
// F-inner-still-open(2026-12-24):Popover 裡的按鈕打開對話框 / 側板 / 檔案檢視器,關掉後 Popover 還開著(三層都寫在 Popover 裡面,這樣打開時 Popover 才不會先關);確認框按「刪除」只拿掉那一列
function InnerStillOpenScene({ titled }) {
  const [open, setOpen] = React.useState(false)
  const [inner, setInner] = React.useState(null)
  const [rows, setRows] = React.useState(['採購單', '請款單', '出貨單'])
  const listRef = React.useRef(null)
  window.__closeScene = () => { setInner(null); setOpen(false) }
  const close = (o) => { if (!o) setInner(null) }
  const remove = () => { focusAfterCollectionRemoval(listRef.current, { fallback: null }); setRows((r) => r.filter((x) => x !== inner)); setInner(null) }
  return (
    <div style={{ padding: 16 }}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button data-inner-opener variant="tertiary">儲存的篩選</Button></PopoverTrigger>
        <PopoverContent data-inner-host {...(titled ? {} : { 'aria-label': '儲存的篩選' })}>
          {titled ? <PopoverHeader><PopoverTitle>儲存的篩選</PopoverTitle></PopoverHeader> : null}
          <PopoverBody>
            <Button data-inner-open="sheet" size="sm" onClick={() => setInner('sheet')}>編輯條件</Button>
            <Button data-inner-open="file" size="sm" onClick={() => setInner('file')}>預覽附件</Button>
            <div ref={listRef}>{rows.map((r) => <Button key={r} data-inner-open={r} data-collection-remove size="sm" onClick={() => setInner(r)}>{'刪除' + r}</Button>)}</div>
            <Dialog open={rows.includes(inner)} onOpenChange={close}><DialogContent data-inner-probe width="sm" height="hug"><DialogHeader><DialogTitle>刪除這個篩選?</DialogTitle></DialogHeader><DialogFooter><Button data-inner-no variant="tertiary" onClick={() => setInner(null)}>取消</Button><Button data-inner-ok variant="primary" onClick={remove}>刪除</Button></DialogFooter></DialogContent></Dialog>
            <Sheet open={inner === 'sheet'} onOpenChange={close}><SheetContent data-inner-probe><SheetHeader><SheetTitle>編輯條件</SheetTitle></SheetHeader><SheetBody><Button data-inner-no onClick={() => setInner(null)}>取消</Button></SheetBody></SheetContent></Sheet>
            <FileViewer files={[{ id: 'f1', url: 'data:text/plain,a', name: '附件.txt', mimeType: 'text/plain' }]} open={inner === 'file'} onOpenChange={close} />
          </PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
// 觸發鈕到 <html> 的祖先鏈上帶 aria-hidden="true" 的節點(收起動畫期間量;應為空)
window.__hiddenPath = (sel) => {
  const out = []
  for (let n = document.querySelector(sel); n && n !== document.documentElement; n = n.parentElement) if (n.getAttribute('aria-hidden') === 'true') out.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : ''))
  return out
}
// N-esc-tab:Tab 按下的時間 vs 收起動畫播完(浮層內容卸載)的時間 —— 只有 Tab 落在那段空窗裡,這一格才量得到東西
window.__exitWatchFor = (sel) => {
  window.__tabAt = null; window.__exitEndAt = null
  const mo = new MutationObserver(() => {
    if (window.__exitEndAt == null && !document.querySelector(sel)) { window.__exitEndAt = performance.now(); mo.disconnect() }
  })
  mo.observe(document.body, { childList: true, subtree: true })
}
window.__exitWatch = () => {
  window.__tabAt = null; window.__exitEndAt = null
  const mo = new MutationObserver(() => {
    if (window.__exitEndAt == null && !document.querySelector('[data-radix-popper-content-wrapper] [role="dialog"]')) { window.__exitEndAt = performance.now(); mo.disconnect() }
  })
  mo.observe(document.body, { childList: true, subtree: true })
}
document.addEventListener('keydown', (e) => { if (e.key === 'Tab' && window.__tabAt === null) window.__tabAt = performance.now() }, true)

// V-virtual-*(BL-505;select-menu.spec.md「長清單只畫看得到的列(virtualScroll)」):600 個貨位,第一個與最後一個停用。
// off = 不開的對照:每一列都在 DOM、沒有補讀屏的位置(瀏覽器自己算得出來)。
// 選單那 600 項放在單選群組裡、帶標題與分隔線:群組要往裡面分、標題與分隔線不算第幾項。
const BIN_COUNT = 600
const BINS = Array.from({ length: BIN_COUNT }, (_, i) => ({ value: 'b' + (i + 1), label: 'ABCDE'[i % 5] + (i + 1) + ' 貨位', disabled: i === 0 || i === BIN_COUNT - 1 }))
function LongListScene({ virtual }) {
  const [bin, setBin] = React.useState(null)
  // 開著的時候前面多出幾筆(V-virtual-data)
  const [added, setAdded] = React.useState(0)
  const [shape, setShape] = React.useState({ count: BINS.length, toEnd: null }) // toEnd = 哪一筆移到最後
  const [job, setJob] = React.useState(null) // 前面多出幾筆,換到一半先停著
  React.useEffect(() => { window.__holdBins = (n) => React.startTransition(() => { setAdded(n); setJob(window.__binsJob = { hold: true }) }) }, [])
  React.useEffect(() => { window.__addBins = setAdded; window.__shapeBins = (next) => setShape({ count: BINS.length, toEnd: null, ...next }) }, [])
  const bins = React.useMemo(() => [...Array.from({ length: added }, (_, i) => ({ value: 'n' + (i + 1), label: 'N' + (i + 1) + ' 貨位', disabled: false })), ...[false, true].flatMap((last) => BINS.slice(0, shape.count).filter((b) => (b.label === shape.toEnd) === last))], [added, shape])
  return (
    <div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild><button type="button" data-long="menu">移到貨位</button></DropdownMenuTrigger>
        <DropdownMenuContent virtualScroll={virtual}><DropdownMenuRadioGroup><DropdownMenuLabel>全部貨位</DropdownMenuLabel>{bins.map((b) => <DropdownMenuItem key={b.value} disabled={b.disabled}>{b.label}</DropdownMenuItem>)}<DropdownMenuSeparator /></DropdownMenuRadioGroup></DropdownMenuContent>
      </DropdownMenu>
      <div data-long="select" style={{ width: 240 }}><Select aria-label="貨位" options={bins} value={bin} onChange={setBin} virtualScroll={virtual} /></div>
      <React.Suspense><LateContent job={job} /></React.Suspense>
    </div>
  )
}

// F-list-close-once-*:每一列的圖示當計數器,畫一次加一
const CountedIcon = React.forwardRef((_props, ref) => { window.__rowDraws += 1; return <svg ref={ref} width={16} height={16} /> })
const COUNTED = Array.from({ length: 40 }, (_, i) => ({ value: 'w' + i, label: '工單 ' + (i + 1), icon: CountedIcon }))
function CountedListScene() {
  const [one, setOne] = React.useState(null)
  const [many, setMany] = React.useState([])
  return (
    <div style={{ width: 240 }}>
      <div data-counted="select"><Select aria-label="主要工單" options={COUNTED} value={one} onChange={setOne} /></div>
      <div data-counted="tags"><Combobox aria-label="相關工單" options={COUNTED} value={many} onChange={setMany} /></div>
    </div>
  )
}

// F-folded-tag:三種會收成「+N」的列,同一個寬度可以變的容器(多選編輯、人員編輯、人員唯讀)
const FOLDED = ['林雅婷', '陳志明', '張美玲', '王怡君', '李俊傑', '黃淑芬'].map((name, i) => ({ value: 'p' + i, label: name, id: 'p' + i, name }))
function FoldedTagScene() {
  const [width, setWidth] = React.useState(520)
  const [removable, setRemovable] = React.useState(false)
  React.useEffect(() => { window.__foldWidth = setWidth; window.__tagRemovable = setRemovable }, [])
  return (
    <div style={{ width }}>
      <div data-fold="tags"><Combobox aria-label="標籤" options={FOLDED} value={FOLDED.map((p) => p.value)} onChange={() => {}} /></div>
      <div data-fold="people"><PeoplePicker aria-label="成員" people={FOLDED} value={FOLDED} onChange={() => {}} /></div>
      <div data-fold="readonly"><PeoplePicker mode="readonly" aria-label="成員" people={FOLDED} value={FOLDED} /></div>
      <div data-fold="readonlyTags"><Combobox mode="readonly" aria-label="標籤" options={FOLDED} value={FOLDED.map((p) => p.value)} onChange={() => {}} /></div>
      <div data-fold="tag" className="flex"><Tag>第三季供應商對帳</Tag></div>
      <div data-fold="tagFull"><Tag className="w-full max-w-full" onRemove={removable ? () => {} : undefined}>Q3 supplier 2026</Tag></div>
      <div data-fold="tabs"><Tabs defaultValue="p0"><TabsList overflow="menu" aria-label="負責人">{FOLDED.map((p) => <TabsTrigger key={p.id} value={p.id}>{p.name}</TabsTrigger>)}</TabsList></Tabs></div>
      <div data-fold="chips"><ChipGroup type="single" layout="menu" aria-label="負責人" defaultValue="p0">{FOLDED.map((p) => <Chip key={p.id} value={p.id}>{p.name}</Chip>)}</ChipGroup></div>
      <div data-fold="off"><PeoplePicker mode="disabled" aria-label="成員" people={FOLDED} value={FOLDED} /></div>
      <button type="button" aria-label="新增備註">新增備註</button>
      <div data-fold="offTags"><Combobox mode="disabled" aria-label="標籤" options={FOLDED} value={FOLDED.map((p) => p.value)} onChange={() => {}} /></div>
    </div>
  )
}

// F-read-late-icon、F-read-after-edit:檢視的字後來才被擠到放不下
const READ_TEXT = '等客戶回覆第二輪報價'
const READ_NEXT = '跟法務確認合約條款修訂'
const ReadOwnText = () => { const [long, setLong] = React.useState(false); React.useEffect(() => { window.__readLong = setLong }, []); return long ? <b className="truncate min-w-0">{READ_TEXT}</b> : <span className="truncate min-w-0">完成</span> }
const readOwnText = () => <ReadOwnText />
const ReadSameNode = () => { const [long, setLong] = React.useState(false); React.useEffect(() => { window.__readSame = setLong }, []); return <span className="truncate min-w-0 flex-1">{long ? READ_TEXT : '完成'}</span> }
const readSameNode = () => <ReadSameNode />
const READ_PERSON = { id: 'p9', value: 'p9', label: 'Alexandria Montgomery', name: 'Alexandria Montgomery' }
function LateReadScene() {
  const [icon, setIcon] = React.useState(false)
  const [value, setValue] = React.useState('a')
  React.useEffect(() => { window.__readIcon = setIcon; window.__readValue = setValue }, [])
  const options = [{ value: 'a', label: READ_TEXT, ...(icon ? { icon: Plus } : {}) }, { value: 'b', label: READ_NEXT }]
  const row = (name, field) => <div className="flex" style={{ paddingBlock: 24 }}><button type="button" data-before={name}>前一站</button><div data-read={name} style={{ width: 320 }}>{field}</div></div>
  return (
    <div>
      {row('icon', <InlineEdit label="狀態" value={value} onCommit={() => {}} renderRead={(v) => <Select mode="view" value={v} options={options} />} renderEdit={() => <input />} />)}
      {row('own', <InlineEdit label="進度" value="a" onCommit={() => {}} renderRead={readOwnText} renderEdit={() => <input />} />)}
      {row('same', <InlineEdit label="階段" value="a" onCommit={() => {}} renderRead={readSameNode} renderEdit={() => <input />} />)}
      {row('person', <InlineEdit label="負責人" value={READ_PERSON} onCommit={() => {}} renderRead={(v) => <PeoplePicker mode="view" size="sm" people={[READ_PERSON]} value={v} />} renderEdit={() => <input />} />)}
      {row('plain', <InlineEdit label="標題" value={READ_TEXT} onCommit={() => {}} />)}
    </div>
  )
}

// F-unfolded-rows:只能看的表格三列、停用的標籤欄位三個(後面沒有停點),一起變寬。標籤的名字原本太長(寬處也截斷),收進「+N」之後改短:
// 放回來那一刻還記著收起來前的截斷(BL-1373 起收著的標籤不重量,從頭就放得下的不會記成截斷)
const ROW_TAGS = ['供應商對帳', '季度結算表', '合約審查中', '庫存盤點單'].map((label, i) => ({ value: 't' + i, label }))
const ROW_NAMES = [ROW_TAGS.map((t) => ({ ...t, label: t.label + '(2026 年第三季,含補件與重開的單據)' })), ROW_TAGS].map((options) => ({ options, columns: [
  { id: 'name', accessorKey: 'name', header: '任務', meta: { type: 'string', width: 80 } },
  { id: 'tags', accessorKey: 'tags', header: '標籤', meta: { type: 'multiSelect', options, width: 80 } },
] }))
const ROW_DATA = ['對帳', '出貨', '盤點'].map((name) => ({ id: name, name, tags: ROW_TAGS.map((t) => t.value) }))
function FoldedRowsScene() {
  const [width, setWidth] = React.useState(240)
  const [step, setStep] = React.useState(0)
  React.useEffect(() => { window.__foldWidth = setWidth; window.__foldNames = setStep }, [])
  return (
    <div style={{ width }}>
      <DataTable aria-label="任務" columns={ROW_NAMES[step].columns} data={ROW_DATA} getRowId={(row) => row.id} maxHeight="none" />
      <button type="button" aria-label="新增備註">新增備註</button>
      <Tag tabIndex={0}>待確認</Tag>
      {['a', 'b', 'c'].map((key) => <div key={key} style={{ width: width / 2 }}><Combobox mode="disabled" aria-label={'標籤 ' + key} options={ROW_NAMES[step].options} value={ROW_TAGS.map((t) => t.value)} onChange={() => {}} /></div>)}
    </div>
  )
}

// F-toast-*:建立任務後跳通知,通知的動作鈕開詳情(四種殼)或把焦點交給頁面上的欄位(jump);F2 = 產品自己的「開詳情」快捷鍵
function ToastScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const aside = React.useRef(null)
  const jump = React.useRef(null)
  const keep = React.useCallback(() => [aside.current].filter(Boolean), [])
  window.__closeScene = () => setOpen(false)
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'F2') setOpen(true) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const onClick = () => { if (kind === 'jump') jump.current.focus(); else setOpen(true) }
  window.__toast = toast
  const fields = <><label>標題<input name="title" /></label><label>備註<input name="note" /></label></>
  return (
    <div>
      <button type="button" data-create onClick={() => toast({ title: '已建立任務', action: { label: '檢視', onClick }, duration: 60000 })}>建立任務</button>
      <button type="button" data-open onClick={() => setOpen(true)}>開啟詳情</button>
      <label>搜尋<input name="search" /></label>
      <label>目前任務<input name="jump" ref={jump} /></label>
      {kind === 'layer' ? <>
        <Popover><PopoverTrigger asChild><button type="button" data-layer="panel">篩選</button></PopoverTrigger><PopoverContent aria-label="篩選"><PopoverBody>{fields}</PopoverBody></PopoverContent></Popover>
        <Popover><PopoverTrigger asChild><button type="button" data-layer="kept">常用條件</button></PopoverTrigger><PopoverContent aria-label="常用條件" onInteractOutside={(e) => e.preventDefault()}><PopoverBody><button type="button">套用</button></PopoverBody></PopoverContent></Popover>
        <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-layer="menu">更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>改名</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
      </> : null}
      {kind === 'modal' || kind === 'coexist' ? (
        <Dialog open={open} onOpenChange={setOpen} {...(kind === 'coexist' ? { persistentElements: keep } : {})}>
          <DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>任務詳情</DialogTitle></DialogHeader><DialogBody>{fields}</DialogBody></DialogContent>
        </Dialog>
      ) : null}
      {kind === 'sheet' || kind === 'modalSheet' ? (
        <Sheet open={open} onOpenChange={setOpen} modal={kind === 'modalSheet'}>
          <SheetContent id="scene-dialog"><SheetHeader><SheetTitle>任務詳情</SheetTitle></SheetHeader><SheetBody>{fields}</SheetBody></SheetContent>
        </Sheet>
      ) : null}
      {kind === 'viewer' || kind === 'modalViewer' ? (
        <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen} {...(kind === 'viewer' ? { persistentElements: keep } : {})} files={[{ id: 'f1', url: 'about:blank', name: '合約.zip', mimeType: 'application/zip', size: 2048 }]} />
      ) : null}
      {kind === 'popover' ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverAnchor asChild><span>狀態</span></PopoverAnchor>
          <PopoverContent id="scene-popover" aria-label="任務詳情"><PopoverBody>{fields}</PopoverBody></PopoverContent>
        </Popover>
      ) : null}
      <aside ref={aside}>AI 助理</aside>
      <Toaster />
    </div>
  )
}
// F-entered-from-layer:右下角的導覽卡、提示與批次操作列,頁面上有小面板、選單與不擋頁面的側板
function EnteredFromLayerScene() {
  const [card, setCard] = React.useState(true)
  const [alert, setAlert] = React.useState(true)
  const [picked, setPicked] = React.useState(['a', 'b'])
  return (
    <div>
      <Sheet modal={false}><SheetTrigger asChild><button type="button" data-layer="sheet">細節</button></SheetTrigger><SheetContent><SheetHeader><SheetTitle>細節</SheetTitle></SheetHeader><SheetBody><button type="button">套用</button></SheetBody></SheetContent></Sheet>
      <Popover><PopoverTrigger asChild><button type="button" data-layer="panel">篩選</button></PopoverTrigger><PopoverContent aria-label="篩選"><PopoverBody><button type="button">套用</button></PopoverBody></PopoverContent></Popover>
      <Popover><PopoverTrigger asChild><button type="button" data-layer="kept">常用條件</button></PopoverTrigger><PopoverContent aria-label="常用條件" onInteractOutside={(e) => e.preventDefault()}><PopoverBody><button type="button">套用</button></PopoverBody></PopoverContent></Popover>
      <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-layer="menu">更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>改名</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
      <div data-into="alert" style={{ marginTop: 240, width: 420 }}>{alert ? <Alert title="同步失敗" onDismiss={() => setAlert(false)} /> : null}</div>
      <div data-into="bulk" style={{ marginTop: 24, width: 420 }}><BulkActionBar selection={picked} onClearSelection={() => setPicked([])} /></div>
      <Coachmark open={card} onOpenChange={setCard} kind="new-features" title="篩選可以存起來" description="下次直接點名稱" onNext={() => setCard(false)} isLastStep />
    </div>
  )
}
// F-create-*:單選(Select;直接用 SelectMenu)與多選(Combobox,兩種搜尋框位置)都開可新建
function CreateScene() {
  const [labels, setLabels] = React.useState([{ value: 'bug', label: '缺陷' }, { value: 'feature', label: '功能' }])
  const [single, setSingle] = React.useState(null)
  const [menu, setMenu] = React.useState(null)
  const [multi, setMulti] = React.useState([])
  const add = (pick) => (q) => { setLabels((prev) => [...prev, { value: q, label: q }]); pick(q) }
  return (
    <div>
      <div data-create-field="select" style={{ width: 240 }}><Select aria-label="標籤" options={labels} value={single} onChange={setSingle} searchable creatable onCreate={add(setSingle)} /></div>
      <SelectMenu aria-label="分類" options={labels} value={menu} onValueChange={setMenu} searchable creatable onCreate={add(setMenu)}><button type="button" data-create-field="menu">分類</button></SelectMenu>
      <div data-create-field="trigger" style={{ width: 240 }}><Combobox aria-label="多標籤" options={labels} value={multi} onChange={setMulti} searchable searchIn="trigger" creatable onCreate={add((q) => setMulti((v) => [...v, q]))} /></div>
      <div data-create-field="panel" style={{ width: 240 }}><Combobox aria-label="多標籤(清單內搜尋)" options={labels} value={multi} onChange={setMulti} searchable creatable onCreate={add((q) => setMulti((v) => [...v, q]))} /></div>
      <p data-created>{JSON.stringify({ single, menu, multi })}</p>
    </div>
  )
}
// F-breadcrumb-no-href:對話框標題列的麵包屑,第一層只是分類名、沒有自己的頁面(沒有 href)
function BreadcrumbDialogScene() {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>開啟任務</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-dialog" height="hug" width={720}>
          <DialogHeader>
            <Breadcrumb><BreadcrumbList size="sm" items={[{ label: '行銷' }, { label: '官網改版', href: '#website' }, { label: '首頁文案' }]} /></Breadcrumb>
            <DialogTitle>首頁文案</DialogTitle>
          </DialogHeader>
          <DialogBody><label>標題<input name="title" /></label></DialogBody>
          <DialogFooter><Button data-save>儲存</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// F-month-nav:月份由使用端受控(DatePicker 的用法)
function MonthNavScene({ months }) {
  const [month, setMonth] = React.useState(new Date(2026, 6, 1))
  return <div><DateGrid mode="single" month={month} onMonthChange={setMonth} numberOfMonths={months} /><p data-shown-month>{month.getFullYear() + '-' + (month.getMonth() + 1)}</p></div>
}
// F-list-active / V-search-* / V-command-*:三組城市。選值清單打「b」時照原順序 Bukhara East 在 Beijing 前;Command 打「be」時 cmdk 把分數高的 Beijing 搬到前面
const CITY_GROUPS = [{ key: 'na', label: '北美' }, { key: 'asia', label: '亞洲' }, { key: 'eu', label: '歐洲' }]
const CITIES = [
  { value: 'c1', label: 'Bar Exchange', group: 'na' }, { value: 'c2', label: '日本', group: 'asia' }, { value: 'c3', label: 'Bukhara East', group: 'asia' },
  { value: 'c4', label: 'Beijing', group: 'asia' }, { value: 'c5', label: 'Berlin', group: 'eu' },
]
function CityScene() {
  const [city, setCity] = React.useState(null)
  return (
    <div>
      <div data-city="plain" style={{ width: 240 }}><Select aria-label="城市" options={CITIES} value={city} onChange={setCity} /></div>
      <SelectMenu aria-label="城市選單" options={CITIES} groups={CITY_GROUPS} value={city} onValueChange={setCity} searchable creatable onCreate={() => {}} createLabel={(q) => '建立 ' + q}>
        <button type="button" data-city="search">選城市</button>
      </SelectMenu>
    </div>
  )
}

// V-command-*:同一批城市直接用 Command 排,由 cmdk 自己過濾與排序(指令面板同一條路)
const cityCommand = (
  <CommandRoot>
    <CommandInput data-city="command" placeholder="搜尋城市" />
    <CommandList label="城市">
      {CITY_GROUPS.map((g) => (
        <CommandGroup key={g.key} heading={g.label}>
          {CITIES.filter((c) => c.group === g.key).map((c) => <CommandItem key={c.value} value={c.label}>{c.label}</CommandItem>)}
        </CommandGroup>
      ))}
    </CommandList>
  </CommandRoot>
)

// V-command-row:列裡的鈕按下去順手清空搜尋,列自己記住「已釘選」
function PinRow({ name, clear }) {
  const [pinned, setPinned] = React.useState(false)
  return <CommandItem value={name} endContent={<button type="button" aria-label={'釘選 ' + name} onClick={(e) => { e.stopPropagation(); setPinned(true); clear() }}>釘</button>}>{name + (pinned ? '(已釘選)' : '')}</CommandItem>
}
function PinCommandScene() {
  const [query, setQuery] = React.useState('')
  return <CommandRoot><CommandInput data-city="pin" value={query} onValueChange={setQuery} placeholder="搜尋城市" />
    <CommandList label="城市"><CommandGroup>{CITIES.map((c) => <PinRow key={c.value} name={c.label} clear={() => setQuery('')} />)}</CommandGroup></CommandList></CommandRoot>
}
// V-command-empty:0 筆時放一塊比面板高的說明,最底下是按鈕
function EmptyPanelScene() {
  const [open, setOpen] = React.useState(false)
  return <div><button type="button" data-open onClick={() => setOpen(true)}>開啟指令面板</button>
    <CommandDialog open={open} onOpenChange={setOpen}><CommandInput data-city="panel" placeholder="搜尋城市" />
      <CommandEmpty><div style={{ height: 600, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}><p>找不到這個城市</p><button type="button" data-out>回報給管理員</button></div></CommandEmpty>
      <CommandList label="城市"><CommandGroup>{CITIES.map((c) => <CommandItem key={c.value} value={c.label}>{c.label}</CommandItem>)}</CommandGroup></CommandList>
    </CommandDialog></div>
}

// F-combobox-field-list:搜尋框放在欄位裡(searchIn="trigger")、但沒開搜尋 —— 焦點留在欄位,清單在另一層
function ComboFieldListScene() {
  const [value, setValue] = React.useState([])
  return <div style={{ width: 240 }}><Combobox aria-label="通路" searchIn="trigger" value={value} onChange={setValue}
    options={[{ value: 'store', label: '門市' }, { value: 'online', label: '網路商店' }, { value: 'agent', label: '經銷商' }]} /></div>
}
// S-tree-twin-drop:搬移頁左右兩棵同一份資料的樹(項目 id 相同);S-tree-empty-child:條件渲染的子項沒成立
const twinNodes = <><TreeItem id="plan" label="年度計畫" /><TreeItem id="docs" label="交付文件"><TreeItem id="spec" label="規格書" /></TreeItem><TreeItem id="notes" label="會議記錄" /></>
function TreeScene() {
  const [drops, setDrops] = React.useState([])
  const drop = (tree) => (e) => setDrops((prev) => [...prev, tree + ':' + e.position + ':' + e.targetId])
  return (
    <div>
      <div data-twin="left" style={{ width: 300 }}><TreeView aria-label="來源資料夾" draggable moveActions={[]} defaultExpandedIds={['docs']} onDragEnd={drop('left')}>{twinNodes}</TreeView></div>
      <div style={{ height: 40 }} />
      <div data-twin="right" style={{ width: 300 }}><TreeView aria-label="目的資料夾" draggable moveActions={[]} defaultExpandedIds={['docs']} onDragEnd={drop('right')}>{twinNodes}</TreeView></div>
      <p data-drops>{JSON.stringify(drops)}</p>
      <div data-empty>
        <TreeView aria-label="專案檔案">
          <TreeItem id="off" label="報價單">{false}</TreeItem>
          <TreeItem id="none" label="合約">{null}</TreeItem>
          <TreeItem id="fragment" label="驗收單"><>{false}{null}</></TreeItem>
          <TreeItem id="folder" label="附件"><>{false}<TreeItem id="photo" label="現場照片" /></></TreeItem>
        </TreeView>
      </div>
    </div>
  )
}
// S-fragment-*:同一份內容,一份直接寫、一份用 Fragment 包(中間夾沒成立的條件渲染)→ 畫出來要一模一樣
const chat = (text) => <AgentMessage key={text} role="agent" toolbar={<AgentToolbar onCopy={() => {}} />}>{text}</AgentMessage>
const PAIRS = {
  radio: (kids) => <RadioGroup aria-label="出貨方式" mode="view" value="pickup">{kids(<RadioGroupItem key="a" value="ship" label="宅配" />, <RadioGroupItem key="b" value="pickup" label="門市自取" />)}</RadioGroup>,
  chip: (kids) => <div style={{ width: 160 }}><ChipGroup type="single" layout="menu" aria-label="狀態" value="done" onValueChange={() => {}}>{kids(...['待處理', '進行中', '已完成', '已封存'].map((t, i) => <Chip key={t} value={i === 2 ? 'done' : 's' + i}>{t}</Chip>))}</ChipGroup></div>,
  field: (kids) => <Field>{kids(<FieldLabel key="a">專案名稱</FieldLabel>, <Input key="b" />, <FieldDescription key="c">會顯示在報表上</FieldDescription>)}</Field>,
  agent: (kids) => <AgentConversation>{kids(chat('已整理好三筆'), chat('另外兩筆缺附件'))}</AgentConversation>,
  steps: (kids) => <Steps value="pay" orientation="vertical"><StepItem value="pay">{kids(<StepLabel key="a">付款</StepLabel>, <StepContent key="b">選擇付款方式</StepContent>)}</StepItem></Steps>,
}
function FragmentScene() {
  return <div>{Object.entries(PAIRS).map(([name, draw]) => (
    <section key={name} data-pair={name}><div data-direct>{draw((...items) => items)}</div><div data-wrapped>{draw((...items) => <>{false}{items}</>)}</div></section>))}</div>
}
const OwnCrumb = () => <BreadcrumbLink href="#mine" onClick={() => { window.__crumbDid.push('包在裡面') }}>自己包的</BreadcrumbLink>
// S-breadcrumb-collapsed:同一串麵包屑一份展開、一份收進 ⋯,兩種寫法各一;每一層點下去做的事要一樣
function BreadcrumbCollapsedScene() {
  const did = (name, stop) => (event) => { window.__crumbDid.push(name); if (stop) event.preventDefault() }, ref = (el) => { if (el) window.__crumbRef = el.textContent }
  const item = (link) => <BreadcrumbItem>{link}</BreadcrumbItem>
  const written = (max) => (
    <Breadcrumb><BreadcrumbList maxItems={max}>
      {item(<BreadcrumbLink href="#home">首頁</BreadcrumbLink>)}
      {item(<BreadcrumbLink ref={ref} href="#go" onClick={did('自己換頁', true)}>自己換頁</BreadcrumbLink>)}
      {item(<BreadcrumbLink href="#tab" target="_blank" rel="noopener" data-kind="tab" onClick={did('新分頁')}>新分頁</BreadcrumbLink>)}
      {item(<BreadcrumbLink asChild data-kind="router" onClick={did('外層', true)}><a href="#router" onClick={did('裡層')}>路由</a></BreadcrumbLink>)}
      {item(<BreadcrumbLink onClick={did('沒有網址')}>沒有網址</BreadcrumbLink>)}
      {item(<OwnCrumb />)}
      {item(<span><BreadcrumbLink href="#wrapped" onClick={did('外面多一層')}>外面多一層</BreadcrumbLink></span>)}
      {item(<BreadcrumbLink data-kind="text">純文字</BreadcrumbLink>)}
      {item(<BreadcrumbPage>電子報</BreadcrumbPage>)}
    </BreadcrumbList></Breadcrumb>
  )
  const listed = (max) => <Breadcrumb><BreadcrumbList maxItems={max} items={[{ label: '首頁', href: '#home' }, { label: '有圖示', href: '#icon', startIcon: Search }, { label: <a href="#own" onClick={did('自己的連結', true)}>自己的連結</a>, asChild: true }, { label: '資料夾' }, { label: '電子報' }]} /></Breadcrumb>
  return <div>{[['written', written], ['listed', listed]].map(([name, draw]) => <div key={name}><div data-crumbs={name + '-open'}>{draw(99)}</div><div data-crumbs={name + '-folded'}>{draw(4)}</div></div>)}</div>
}
// S-breadcrumb-fragment:用 map 產生「項目 + 分隔」成對的 Fragment(組合寫法);第二條超過 maxItems 會收進 ⋯
function BreadcrumbFragmentScene() {
  const trail = (names) => (
    <Breadcrumb><BreadcrumbList>
      <BreadcrumbItem><BreadcrumbLink href="#home">首頁</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator />
      {names.map((name) => <React.Fragment key={name}><BreadcrumbItem><><BreadcrumbLink href={'#' + name}>{name}</BreadcrumbLink></></BreadcrumbItem><BreadcrumbSeparator /></React.Fragment>)}
      <BreadcrumbItem><BreadcrumbPage>電子報</BreadcrumbPage></BreadcrumbItem>
    </BreadcrumbList></Breadcrumb>
  )
  return <div><div data-trail="short">{trail(['專案', '官網改版'])}</div><div data-trail="long">{trail(['行銷', '專案', '官網改版'])}</div></div>
}
// E-coexist-aside-esc:不擋背景的 Dialog / FileViewer 旁邊留一區(評論)照常可用
function CoexistAsideScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const aside = React.useRef(null)
  const keep = React.useCallback(() => [aside.current].filter(Boolean), [])
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>開啟詳情</button>
      {kind === 'dialog'
        ? <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>任務 #4821</DialogTitle></DialogHeader><DialogBody><label>標題<input name="title" /></label></DialogBody></DialogContent></Dialog>
        : <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen} persistentElements={keep} files={[{ id: 'f1', url: 'about:blank', name: '合約.zip', mimeType: 'application/zip', size: 2048 }]} />}
      <aside ref={aside} style={{ position: 'relative', height: 240 }}><label>新增評論<input name="comment" /></label><AgentFab id="aside-fab" /><AgentFabDock id="aside-dock" /></aside>
    </div>
  )
}
// E-coexist-child-esc:同一種並存的對話框裡再開 Popover / 選單;檢視器開自己的縮放選單
function CoexistChildScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const aside = React.useRef(null)
  const keep = React.useCallback(() => [aside.current].filter(Boolean), [])
  window.__closeScene = () => setOpen(false)
  return (
    <div>
      <button type="button" data-open onClick={() => setOpen(true)}>開啟詳情</button>
      {kind === 'viewer'
        ? <FileViewer id="scene-dialog" open={open} onOpenChange={setOpen} persistentElements={keep} files={[{ id: 'f1', url: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="60"/%3E', name: '平面圖.svg', mimeType: 'image/svg+xml', size: 2048 }]} />
        : <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>任務 #4821</DialogTitle></DialogHeader><DialogBody>
            {kind === 'popover'
              ? <Popover><PopoverTrigger asChild><button type="button" data-child-open>依狀態篩選</button></PopoverTrigger><PopoverContent aria-label="依狀態篩選"><PopoverBody><button type="button">套用</button></PopoverBody></PopoverContent></Popover>
              : <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-child-open>更多操作</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
          </DialogBody></DialogContent></Dialog>}
      <aside ref={aside} style={{ position: 'relative', height: 240 }}><label>新增評論<input name="comment" /></label></aside>
    </div>
  )
}
// F-tab-context-return:每個檢視分頁一個右鍵選單,「重新命名」開對話框
// F-tab-removed:「刪除」與 Delete 鍵拿掉那一個檢視,產品用 focusAfterCollectionRemoval 接焦點、沒有自己改選中的值
// F-roving-press-twice:四種元件共用一個場景;window.__twiceOff() = 停用看板
function PressTwiceScene({ kind }) {
  const [off, setOff] = React.useState(false), [value, setValue] = React.useState('list')
  React.useEffect(() => { window.__twiceOff = () => setOff(true) }, [])
  const items = (draw) => [['list', '清單'], ['board', '看板'], ['calendar', '行事曆']].map(([v, name]) => draw({ key: v, value: v, disabled: off && v === 'board', 'data-twice': v }, name))
  return <div style={{ padding: 16 }}><button type="button" data-twice="before">新增檢視</button>
    {kind === 'tabs' ? <Tabs value={value} onValueChange={setValue}><TabsList aria-label="檢視">{items(({ key, ...p }, name) => <TabsTrigger key={key} {...p}>{name}</TabsTrigger>)}</TabsList></Tabs>
      : kind === 'segmented' ? <SegmentedControl aria-label="檢視" value={value} onValueChange={setValue}>{items(({ key, ...p }, name) => <SegmentedControlItem key={key} {...p}>{name}</SegmentedControlItem>)}</SegmentedControl>
      : kind === 'radio' ? <RadioGroup aria-label="檢視" value={value} onValueChange={setValue}>{items(({ key, ...p }, name) => <RadioGroupItem key={key} {...p} label={name} />)}</RadioGroup>
      : <ChipGroup aria-label="檢視" type={kind} defaultValue={kind === 'single' ? 'list' : []}>{items(({ key, ...p }, name) => <Chip key={key} {...p}>{name}</Chip>)}</ChipGroup>}
  </div>
}
// F-roving-leave:mixed = 組裡有兩個輸入框;stop = 產品擋掉群組聚焦的預設;bar = 分頁內容裡放產品自己的工具列
function LeaveGroupScene({ kind, stop, bar }) {
  const [value, setValue] = React.useState('board')
  const box = (id, label) => <input key={id} data-twice={id} aria-label={label} style={{ width: 80 }} />
  const items = (draw) => { const all = [['list', '清單'], ['board', '看板'], ['calendar', '行事曆']].map(([v, name]) => draw({ key: v, value: v, 'data-twice': v }, name)); return stop || bar ? all : [all[0], box('note', '清單備註'), all[1], all[2], box('other', '其他')] }
  const held = stop ? { onFocus: (e) => e.preventDefault() } : {}
  const segmented = (label) => <SegmentedControl aria-label={label} value={value} onValueChange={setValue} {...held}>{items(({ key, ...p }, name) => <SegmentedControlItem key={key} {...p}>{name}</SegmentedControlItem>)}</SegmentedControl>
  return <div style={{ padding: 16 }}><button type="button" data-twice="before">新增檢視</button>
    {bar ? <Tabs defaultValue="work"><TabsList aria-label="專案"><TabsTrigger value="work" data-twice="tab">工作</TabsTrigger></TabsList><TabsContent value="work" data-twice="panel"><div role="toolbar" aria-label="檢視工具" tabIndex={0} data-twice="bar">{segmented('檢視')}</div></TabsContent></Tabs>
      : kind === 'tabs' ? <Tabs value={value} onValueChange={setValue}><TabsList aria-label="檢視" {...held}>{items(({ key, ...p }, name) => <TabsTrigger key={key} {...p}>{name}</TabsTrigger>)}</TabsList></Tabs>
      : kind === 'segmented' ? segmented('檢視')
      : kind === 'radio' ? <RadioGroup aria-label="檢視" value={value} onValueChange={setValue} {...held}>{items(({ key, ...p }, name) => <RadioGroupItem key={key} {...p} label={name} />)}</RadioGroup>
      : <ChipGroup aria-label="檢視" type="multiple" defaultValue={['board']} {...held}>{items(({ key, ...p }, name) => <Chip key={key} {...p}>{name}</Chip>)}</ChipGroup>}
    <button type="button" data-twice="after">匯出</button></div>
}
// F-tab-press-once:每次通知記進 window.__tabHeard;kept = 產品收到了但不肯換
// action = 分頁尾的動作鈕(畫在分頁列外面):⋯ 選單的「刪除」,或直接刪的 ✕;late = 等伺服器回應才拿掉(hold = 由 window.__tabDrop() 放行);window.__tabReload() = 整排清空、下一輪再填回來;window.__tabSwap() = 整批換成另一組;follow = 產品在自己的 effect 裡才改選「時程」;picks = 拿掉的同時產品自己改選「時程」;quiet = 產品沒有叫 focusAfterCollectionRemoval
function TabContextScene({ uncontrolled, kept, action, late, picks, quiet, follow }) {
  const [views, setViews] = React.useState([['list', '清單'], ['board', '看板'], ['calendar', '行事曆'], ['timeline', '時程']])
  const [view, setView] = React.useState('list')
  const [renaming, setRenaming] = React.useState(false)
  const list = React.useRef(null)
  const remove = (value) => {
    if (!quiet) focusAfterCollectionRemoval(list.current, { removed: list.current.querySelector('[data-view="' + value + '"]'), selector: '[role="tab"]' })
    const drop = () => { setViews((all) => all.filter(([v]) => v !== value)); if (picks) setView('timeline') }
    if (late === 'hold') window.__tabDrop = drop; else if (late) setTimeout(drop, 100); else drop()
  }
  const changed = (next) => { window.__tabHeard.push(next); if (!uncontrolled && !kept) setView(next) }
  React.useEffect(() => { window.__tabHeard = []; window.__dropTab = (value) => setViews((all) => all.filter(([v]) => v !== value)); window.__tabReload = () => { const all = views; setViews([]); setTimeout(() => setViews(all), 50) }; window.__tabSwap = () => setViews([['year', '年度'], ['quarter', '季度']]) }, []) // __dropTab = 別人刪掉的,不經過這裡的「刪除」
  React.useEffect(() => { if (follow && !views.some(([v]) => v === view)) setView('timeline') }, [follow, views, view])
  const more = (value, name) => action === 'dots'
    ? <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-tab-action={value} aria-label={name + '的更多動作'}>⋯</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-act="remove" onSelect={() => remove(value)}>刪除</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    : action && <button type="button" data-tab-action={value} aria-label={'關閉' + name} onClick={() => remove(value)}>✕</button>
  return (
    <div style={{ height: 1400 }}>
      <Tabs {...(uncontrolled ? { defaultValue: 'list' } : { value: view })} onValueChange={changed}><TabsList ref={list} aria-label="檢視">
        {views.map(([value, name]) => (
          <ContextMenu key={value}>
            <ContextMenuTrigger asChild><TabsTrigger value={value} data-view={value} inlineAction={more(value, name)} onKeyDown={(e) => { if (e.key === 'Delete') remove(value) }}>{name}</TabsTrigger></ContextMenuTrigger>
            <ContextMenuContent><DropdownMenuItem data-act="rename" onSelect={() => setRenaming(true)}>重新命名</DropdownMenuItem><DropdownMenuItem data-act="remove" onSelect={() => remove(value)}>刪除</DropdownMenuItem></ContextMenuContent>
          </ContextMenu>
        ))}
      </TabsList>{views.map(([value, name]) => <TabsContent key={value} value={value}>{name}的內容</TabsContent>)}</Tabs>
      <Dialog open={renaming} onOpenChange={setRenaming}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>重新命名檢視</DialogTitle></DialogHeader><DialogBody><label>名稱<input /></label></DialogBody></DialogContent></Dialog>
    </div>
  )
}
// F-hovercard-return:人員卡的觸發點同時是對話框的開啟鈕
function HoverCardReturnScene() {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <HoverCard>
        <HoverCardTrigger asChild><DialogTrigger asChild><button type="button" data-open>王小明</button></DialogTrigger></HoverCardTrigger>
        <HoverCardContent className={HOVER_CARD_SURFACE_CLASS}><div data-card>設計部</div></HoverCardContent>
      </HoverCard>
      <HoverCard>
        <HoverCardTrigger asChild><button type="button" data-plain>林怡君</button></HoverCardTrigger>
        <HoverCardContent className={HOVER_CARD_SURFACE_CLASS}><div data-card-plain>行銷部</div></HoverCardContent>
      </HoverCard>
      <DropdownMenu>
        <HoverCard>
          <HoverCardTrigger asChild><DropdownMenuTrigger asChild><button type="button" data-menu>陳大文</button></DropdownMenuTrigger></HoverCardTrigger>
          <HoverCardContent className={HOVER_CARD_SURFACE_CLASS}><div data-card-menu>業務部</div></HoverCardContent>
        </HoverCard>
        <DropdownMenuContent><DropdownMenuItem>寄信</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
      <DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>編輯成員</DialogTitle></DialogHeader><DialogBody>王小明</DialogBody></DialogContent>
    </Dialog>
  )
}
// F-hovercard-focus:對話框裡的人名名片,裡面的按鈕會拿到焦點;第二位的人名停不住焦點
function HoverCardFocusScene() {
  const [detail, setDetail] = React.useState(false)
  const card = (key) => (
    <HoverCardContent className={HOVER_CARD_SURFACE_CLASS} data-person-card={key}>
      <Button size="sm" data-card-act={key}>傳訊息</Button><Button size="sm" data-card-open={key} onClick={() => setDetail(true)}>查看更多</Button>
      <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" data-card-more={key}>更多</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製連結</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    </HoverCardContent>
  )
  const [open, setOpen] = React.useState(true)
  window.__closeScene = () => setOpen(false)
  return (
    <div style={{ height: 40 }}><Dialog open={open} onOpenChange={setOpen}>
      <DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>專案成員</DialogTitle></DialogHeader><DialogBody>
        <Input aria-label="搜尋成員" data-search />
        <HoverCard><HoverCardTrigger asChild><span tabIndex={0} data-person="name">王小明</span></HoverCardTrigger>{card('name')}</HoverCard>
        <HoverCard><HoverCardTrigger asChild><span data-person="plain">林怡君</span></HoverCardTrigger>{card('plain')}</HoverCard>
        <Dialog open={detail} onOpenChange={setDetail}><DialogContent height="hug" data-detail><DialogHeader><DialogTitle>個人資料</DialogTitle></DialogHeader><DialogBody>設計部</DialogBody></DialogContent></Dialog>
      </DialogBody></DialogContent>
    </Dialog></div>
  )
}
// F-hovercard-row-gone:對話框裡的人員清單,每一列一個人名(滑過出名片)加一顆「權限」;plain = 人名停不住焦點
function HoverCardRowsScene({ plain = false }) {
  const [people, setPeople] = React.useState(['王小明', '李美玲', '陳大文']), [asking, setAsking] = React.useState(null), [open, setOpen] = React.useState(true)
  const remove = (who) => setPeople((all) => all.filter((p) => p !== who))
  window.__closeScene = () => { setAsking(null); setOpen(false) }
  window.__removePerson = remove
  return (
    <div style={{ height: 40 }}><Dialog open={open} onOpenChange={setOpen}>
      <DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>專案成員</DialogTitle></DialogHeader><DialogBody>
        <ul>{people.map((who) => <li key={who}>
          <HoverCard><HoverCardTrigger asChild><span tabIndex={plain ? undefined : 0} data-person={who}>{who}</span></HoverCardTrigger>
            <HoverCardContent className={HOVER_CARD_SURFACE_CLASS} data-person-card={who}>
              <Button size="sm" data-card-remove onClick={() => remove(who)}>移出</Button><Button size="sm" data-card-out onClick={() => setAsking(who)}>移出…</Button><Button size="sm" data-card-act>傳訊息</Button>
              <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" data-card-more>更多</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem data-menu-remove onSelect={() => remove(who)}>移出</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            </HoverCardContent></HoverCard>
          <button type="button" data-role-of={who}>權限</button>
        </li>)}</ul>
        <Button data-invite>邀請成員</Button>
        <Dialog open={asking !== null} onOpenChange={() => setAsking(null)}><DialogContent height="hug" data-out><DialogHeader><DialogTitle>移出這個人?</DialogTitle></DialogHeader><DialogBody><Button data-out-yes onClick={() => { remove(asking); setAsking(null) }}>移出</Button></DialogBody></DialogContent></Dialog>
      </DialogBody></DialogContent>
    </Dialog></div>
  )
}
// F-press-no-focus:一般按鈕的 onClick 打開各種浮層(沒有觸發點)
function PressNoFocusScene({ kind }) {
  const [open, setOpen] = React.useState(false), [host, setHost] = React.useState(true)
  window.__closeScene = () => { setOpen(false); setHost(false) }
  const button = <button type="button" data-press onClick={() => (kind === 'late' ? setTimeout(() => setOpen(true), 300) : setOpen(true))}>編輯</button>
  const dialog = <Dialog open={open} onOpenChange={setOpen}><DialogContent height="hug" data-opened><DialogHeader><DialogTitle>編輯成員</DialogTitle></DialogHeader><DialogBody>王小明</DialogBody></DialogContent></Dialog>
  if (kind === 'popover') return <>{button}<Popover open={open} onOpenChange={setOpen}><PopoverAnchor asChild><span>8 月</span></PopoverAnchor><PopoverContent data-opened><button type="button">上個月</button></PopoverContent></Popover></>
  if (kind === 'viewer') return <>{button}<FileViewer open={open} onOpenChange={setOpen} data-opened files={[{ id: 'a', name: '合約.png', url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', mimeType: 'image/png' }]} /></>
  if (kind === 'nested') return <div style={{ height: 40 }}><Dialog open={host} onOpenChange={setHost}><DialogContent id="scene-dialog" height="hug"><DialogHeader><DialogTitle>專案成員</DialogTitle></DialogHeader><DialogBody>{button}{dialog}</DialogBody></DialogContent></Dialog></div>
  if (kind === 'moved') return <><div tabIndex={-1} role="group" aria-label="班表" data-station><button type="button" data-press onClick={(event) => { event.currentTarget.parentElement.focus(); setOpen(true) }}>編輯</button></div>{dialog}</>
  if (kind === 'editor') return <><main tabIndex={-1}><div contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="公告內文" data-station onKeyDown={(event) => { if (event.ctrlKey && event.key === 'k') { event.preventDefault(); setOpen(true) } }}>
    週五下午停機維護 <span contentEditable={false}><button type="button" data-press onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen(true)}>換圖</button></span></div></main>{dialog}</>
  if (kind === 'scroller') return <><main tabIndex={-1}><div data-station style={{ height: 80, overflow: 'auto' }} onKeyDown={(event) => { if (event.ctrlKey && event.key === 'k') { event.preventDefault(); setOpen(true) } }}><p style={{ height: 400 }}>週五下午停機維護</p></div></main>{dialog}</>
  if (kind === 'nohref') return <main tabIndex={-1} data-station><a data-press onClick={() => setOpen(true)}>編輯</a>{dialog}</main>
  if (kind === 'redirect') return <main tabIndex={-1}><input aria-label="搜尋" data-station /><button type="button" data-press onFocus={() => document.querySelector('[data-station]').focus()} onClick={() => setOpen(true)}>篩選</button>{dialog}</main>
  if (kind === 'checkbox') return <><label>公開 <input type="checkbox" data-press onChange={() => setOpen(true)} /></label>{dialog}</>
  if (kind === 'label') return <><button type="button" data-press onClick={() => setOpen(true)}><span key={String(open)}>{open ? '編輯中' : '編輯'}</span></button>{dialog}</>
  if (kind === 'station') return <><div tabIndex={0} role="group" aria-label="班表" data-station>{button}</div>{dialog}</>
  return <>{button}{dialog}</>
}
// S-group-unmatched:「台北辦公室」的 group 寫了一個不存在的分組
function GroupUnmatchedScene() {
  const [value, setValue] = React.useState([])
  return <div>
    <SelectMenu multiple searchable value={value} onValueChange={setValue} groups={[{ key: 'overseas', label: '海外' }]}
      options={[{ value: 'taipei', label: '台北辦公室', group: 'domestic' }, { value: 'tokyo', label: '東京辦公室', group: 'overseas' }]}>
      <button type="button" data-group-open>選擇辦公室</button>
    </SelectMenu>
    <output data-group-value>{value.join(',')}</output>
  </div>
}
// S-deselect-keeps-disabled:建立者固定在名單裡(停用而已選)
function DeselectScene() {
  const [value, setValue] = React.useState(['owner', 'design'])
  return <div>
    <SelectMenu multiple value={value} onValueChange={setValue}
      options={[{ value: 'design', label: '設計部' }, { value: 'owner', label: '建立者', disabled: true }, { value: 'sales', label: '業務部' }, { value: 'legal', label: '法務部', disabled: true }]}>
      <button type="button" data-deselect-open>選擇通知對象</button>
    </SelectMenu>
    <output data-deselect-value>{value.join(',')}</output>
  </div>
}
// S-tag-renderer-modes / S-date-ref-modes:同一份內容,四種模式並排
const FOUR_MODES = [['edit', { mode: 'edit' }], ['readonly', { mode: 'readonly' }], ['disabled', { mode: 'disabled' }], ['view', { mode: 'view' }], ['viewIcon', { mode: 'view', showDisplayEndIcon: true }]]
function ModesScene() {
  const refs = React.useRef({})
  React.useEffect(() => { window.__dateRefs = () => Object.fromEntries(FOUR_MODES.map(([key]) => [key, refs.current[key]?.getAttribute('data-testid') ?? null])) }, [])
  const renderTag = (item, onRemove, state) => <Tag onRemove={onRemove}><span data-custom-tag data-tag-mode={state.mode} data-removable={String(!!onRemove)}>{item.label}</span></Tag>
  return <div>
    {FOUR_MODES.map(([key, mode]) => <div key={key} data-tags={key} style={{ width: 360 }}><Combobox aria-label={'標籤 ' + key} options={[{ value: 'urgent', label: '重要' }, { value: 'external', label: '外部' }]} value={['urgent', 'external']} onChange={() => {}} tagRenderer={renderTag} {...mode} /></div>)}
    {FOUR_MODES.map(([key, mode]) => <DatePicker key={key} ref={(el) => { refs.current[key] = el }} data-testid={'due-' + key} style={{ marginTop: 7 }} aria-label={'截止日 ' + key} value="2026-12-23" onChange={() => {}} {...mode} />)}
  </div>
}
const SCENES = {
  coexistAsideDialog: () => <CoexistAsideScene kind="dialog" />,
  coexistAsideViewer: () => <CoexistAsideScene kind="viewer" />,
  coexistChildPopover: () => <CoexistChildScene kind="popover" />,
  coexistChildMenu: () => <CoexistChildScene kind="menu" />,
  coexistChildViewer: () => <CoexistChildScene kind="viewer" />,
  hoverCardReturn: () => <HoverCardReturnScene />,
  hoverCardFocus: () => <HoverCardFocusScene />,
  hoverCardRows: () => <HoverCardRowsScene />,
  hoverCardRowsPlain: () => <HoverCardRowsScene plain />,
  pressDialog: () => <PressNoFocusScene kind="dialog" />,
  pressLate: () => <PressNoFocusScene kind="late" />,
  pressPopover: () => <PressNoFocusScene kind="popover" />,
  pressViewer: () => <PressNoFocusScene kind="viewer" />,
  pressNested: () => <PressNoFocusScene kind="nested" />,
  pressStation: () => <PressNoFocusScene kind="station" />,
  pressMoved: () => <PressNoFocusScene kind="moved" />,
  pressHeld: () => <PressNoFocusScene kind="moved" />,
  pressEditor: () => <PressNoFocusScene kind="editor" />,
  pressEditorKey: () => <PressNoFocusScene kind="editor" />,
  pressScroller: () => <PressNoFocusScene kind="scroller" />,
  pressNoHref: () => <PressNoFocusScene kind="nohref" />,
  pressRedirect: () => <PressNoFocusScene kind="redirect" />,
  pressCheckbox: () => <PressNoFocusScene kind="checkbox" />,
  pressLabel: () => <PressNoFocusScene kind="label" />,
  tabContext: () => <TabContextScene />,
  tabContextOwn: () => <TabContextScene uncontrolled />,
  tabContextKept: () => <TabContextScene kept />,
  tabContextLate: () => <TabContextScene late />,
  tabContextHold: () => <TabContextScene late="hold" />,
  tabContextHoldOwn: () => <TabContextScene late="hold" uncontrolled />,
  tabContextHoldQuiet: () => <TabContextScene late="hold" quiet />,
  tabContextHoldKept: () => <TabContextScene late="hold" kept quiet />,
  tabContextHoldFollow: () => <TabContextScene late="hold" quiet follow />,
  tabContextQuiet: () => <TabContextScene quiet />,
  tabDots: () => <TabContextScene action="dots" />,
  twiceTabs: () => <PressTwiceScene kind="tabs" />,
  twiceSegmented: () => <PressTwiceScene kind="segmented" />,
  twiceRadio: () => <PressTwiceScene kind="radio" />,
  twiceChip: () => <PressTwiceScene kind="single" />,
  twiceChips: () => <PressTwiceScene kind="multiple" />,
  leaveTabs: () => <LeaveGroupScene kind="tabs" />,
  leaveSegmented: () => <LeaveGroupScene kind="segmented" />,
  leaveRadio: () => <LeaveGroupScene kind="radio" />,
  leaveChips: () => <LeaveGroupScene kind="chips" />,
  leaveBar: () => <LeaveGroupScene bar />,
  stopTabs: () => <LeaveGroupScene kind="tabs" stop />,
  stopSegmented: () => <LeaveGroupScene kind="segmented" stop />,
  stopRadio: () => <LeaveGroupScene kind="radio" stop />,
  stopChips: () => <LeaveGroupScene kind="chips" stop />,
  tabDotsLate: () => <TabContextScene action="dots" late />,
  tabClose: () => <TabContextScene action="close" />,
  tabCloseLate: () => <TabContextScene action="close" late />,
  tabClosePicks: () => <TabContextScene action="close" picks />,
  groupUnmatched: () => <GroupUnmatchedScene />,
  deselect: () => <DeselectScene />,
  modes: () => <ModesScene />,
  comboFieldList: () => <ComboFieldListScene />,
  tree: () => <TreeScene />,
  breadcrumbFragment: () => <BreadcrumbFragmentScene />,
  breadcrumbCollapsed: () => <BreadcrumbCollapsedScene />,
  fragments: () => <FragmentScene />,
  toastModal: () => <ToastScene kind="modal" />,
  toastCoexist: () => <ToastScene kind="coexist" />,
  toastSheet: () => <ToastScene kind="sheet" />,
  toastViewer: () => <ToastScene kind="viewer" />,
  toastModalSheet: () => <ToastScene kind="modalSheet" />,
  toastModalViewer: () => <ToastScene kind="modalViewer" />,
  toastJump: () => <ToastScene kind="jump" />,
  toastPopover: () => <ToastScene kind="popover" />,
  toastLayer: () => <ToastScene kind="layer" />,
  enteredFromLayer: () => <EnteredFromLayerScene />,
  create: () => <CreateScene />,
  breadcrumbDialog: () => <BreadcrumbDialogScene />,
  monthNav: () => <MonthNavScene months={1} />,
  monthNavTwo: () => <MonthNavScene months={2} />,
  city: () => <CityScene />,
  cityCommand: () => cityCommand,
  pinCommand: () => <PinCommandScene />,
  emptyPanel: () => <EmptyPanelScene />,
  leave: () => <LeaveScene />,
  modalExit: () => <ModalExitScene />,
  ...Object.fromEntries(['dialog', 'sheet'].flatMap((host) => ['menu', 'popover', 'confirm'].map((kind) => ['nestedExit-' + host + '-' + kind, () => <NestedExitScene host={host} kind={kind} />]))),
  'nestedExit-dialog-menu-lines': () => <NestedExitScene host="dialog" kind="menu" lines />,
  'nestedExit-corner': () => <NestedExitCornerScene />,
  confirmParentDialog: () => <ConfirmParentScene kind="dialog" prevent />,
  confirmParentSheet: () => <ConfirmParentScene kind="sheet" prevent />,
  confirmParentDialogDefault: () => <ConfirmParentScene kind="dialog" prevent={false} />,
  confirmParentSheetDefault: () => <ConfirmParentScene kind="sheet" prevent={false} />,
  link: () => <LinkScene initial="https://acme.com/docs" />,
  linkEmpty: () => <LinkScene initial="" />,
  endAction: () => <EndActionScene />,
  linkPage: () => <LinkPageScene />,
  editNext: () => <EditNextScene />,
  inline: () => <InlineScene />,
  'cell-late': () => <CellLateScene />,
  'cell-f2': () => <CellF2Scene />,
  'cell-time': () => <CellTimeScene />,
  'cell-format': () => <CellFormatScene />,
  'filter-format': () => <FilterFormatScene />,
  'cell-time-sheet': () => <CellTimeScene sheet />,
  'cell-f2-sheet': () => <CellF2Scene sheet />,
  inlineSelect: () => <InlineSelectScene openOnEdit />,
  inlineSelectClosed: () => <InlineSelectScene openOnEdit={false} />,
  inlineDate: () => <InlineDateScene />,
  date: () => <DateScene />,
  table: () => <TableScene reorder={false} />,
  tableDrag: () => <TableScene reorder />,
  tableRowDrag: () => <TableRowDragScene />,
  tableTwin: () => ['left', 'right'].map((side) => (
    <div key={side} data-twin={side} style={{ padding: '0 40px 40px' }}>
      <DataTable columns={COLS} data={ROWS} getRowId={(r) => r.id} maxHeight="none" enableRowDrag onRowReorder={() => {}} />
    </div>
  )),
  tableLink: () => <TableWidgetScene />,
  tableEdit: () => <TableEditScene sheet={false} />,
  tableEditSheet: () => <TableEditScene sheet />,
  tablePeople: () => <TableEditScene sheet={false} people />,
  tablePeopleSheet: () => <TableEditScene sheet people />,
  calendar: () => <CalendarScene />,
  calendarDetail: () => <CalendarDetailScene />,
  calendarDelete: () => <CalendarDeleteScene />,
  innerTitled: () => <InnerStillOpenScene titled />,
  innerPlain: () => <InnerStillOpenScene titled={false} />,
  sideCloseMenu: () => <MenuClosesSideScene kind="menu" />,
  sideClosePopover: () => <MenuClosesSideScene kind="popover" />,
  sideCloseDialog: () => <MenuClosesSideScene kind="dialog" />,
  sideCloseInsideMenu: () => <MenuClosesSideScene kind="menu" inside />,
  sideCloseInsidePopover: () => <MenuClosesSideScene kind="popover" inside />,
  sideCloseInsideDialog: () => <MenuClosesSideScene kind="dialog" inside />,
  sideOpenedByMenu: () => <MenuOpensSideScene />,
  sideCloseOwnMenu: () => <MenuClosesSideScene kind="menu" host="own" />,
  sideCloseOwnPopover: () => <MenuClosesSideScene kind="popover" host="own" />,
  sideCloseOwnDialog: () => <MenuClosesSideScene kind="dialog" host="own" />,
  sideCloseFreeDialogMenu: () => <MenuClosesSideScene kind="menu" host="dialog" inside />,
  sideCloseFreeDialogPopover: () => <MenuClosesSideScene kind="popover" host="dialog" inside />,
  sideCloseFreeSheetMenu: () => <MenuClosesSideScene kind="menu" host="sheet" inside />,
  sideCloseFreeSheetPopover: () => <MenuClosesSideScene kind="popover" host="sheet" inside />,
  drag: () => <DragScene />,
  combo: () => <ComboScene />,
  popup: () => <PopupScene />,
  people: () => <PeopleScene />,
  peopleMultiFirst: () => <PeopleScene multiFirst />,
  menu: () => <MenuScene />,
  menuFileViewer: () => <MenuFileViewerScene />,
  viewerDescription: () => <ViewerDescriptionScene />,
  viewerZoom: () => <ViewerZoomScene />,
  menuSelect: () => <MenuSelectScene />,
  menuSelectSingle: () => <MenuSelectSingleScene />,
  returnRing: () => <ReturnRingScene />,
  truncatedLink: () => <TruncatedLinkScene />,
  truncatedHost: () => <TruncatedHostScene />,
  truncatedStops: () => <TruncatedStopsScene />,
  truncatedModes: () => <TruncatedModesScene />,
  truncatedFrames: () => <TruncatedFramesScene />,
  truncatedTag: () => <TruncatedTagScene />,
  truncatedCells: () => <TruncatedCellsScene />,
  popoverOpensDialog: () => <PopoverOpensDialogScene />,
  ...Object.fromEntries(['dialog', 'sheet', 'popover'].flatMap((kind) => ['auto', 'effect'].map((how) => ['selfFocus-' + kind + '-' + how, () => <SelfFocusScene kind={kind} how={how} />]))),
  popoverNamedByHeading: () => <PopoverOpensDialogScene heading />,
  ...Object.fromEntries(['disabled', 'trigger', 'removed', 'row', 'rowmenu', 'rowmenuown', 'rowmenukeep', 'rowmenulist', 'rowmenuagain', 'rowctx', 'rowmenufar', 'rowmenuagainfar', 'rowctxfar', 'listmenu', 'pair', 'menu', 'boxed', 'vanish', 'late', 'off', 'alert'].map((how) => ['openerGone-' + how, () => <OpenerGoneScene how={how} />])),
  remove: () => <RemoveScene />,
  members: () => <MemberListScene />,
  rowMenu: () => <RowMenuScene />,
  rowMenuLate: () => <RowMenuScene late />,
  ...Object.fromEntries(['menu', 'popover', 'anchored', 'list', 'card'].map((kind) => ['scrollAway-' + kind, () => <ScrollAwayScene kind={kind} />])),
  tableRemove: () => <TableRemoveScene />,
  tableRemoveOwn: () => <TableRemoveOwnScene />,
  tableFold: () => <TableFoldScene />,
  tableFoldSorted: () => <TableFoldScene state={{ sorting: [{ id: 'name', desc: true }] }} />,
  tableFoldPaged: () => <TableFoldScene data={FOLD_LONG} pagination={{ pageSize: 5, defaultPage: 2 }} />,
  tableFoldOtherPage: () => <TableFoldScene data={[...FOLD_LONG, ...Array.from({ length: 7 }, (_, i) => ({ id: 'q' + i, name: '外部' + i }))]} pagination={{ pageSize: 5, defaultPage: 2 }} />,
  tableFoldFiltered: () => <TableFoldScene state={{ columnFilters: [{ id: 'name', value: '組' }] }} />,
  tablePager: () => <TablePagerScene />,
  tablePageNaN: () => <PageNaNScene />,
  removeSame: () => <RemoveSameScene />,
  tableRemoveDialog: () => <TableRemoveDialogScene />,
  treeRemoveDialog: () => <TreeRemoveDialogScene />,
  ...Object.fromEntries(REMOVE_DIRECT.map((kind) => ['removeDirect-' + kind, () => <RemoveDirectScene key={kind} kind={kind} />])),
  relayRing: () => <RelayRingScene />,
  bulkBar: () => <BulkBarScene always />,
  bulkBarWhen: () => <BulkBarScene />,
  bulkBarOwn: () => <BulkBarScene list="own" />,
  bulkBarOwnId: () => <BulkBarScene list="own" always ownId />,
  bulkBarTree: () => <BulkBarScene list="tree" always />,
  bulkBarHint: () => <BulkBarScene always hint />,
  bulkBarBoxed: () => <BulkBarScene always hint boxed />,
  bulkBarBoxedNarrow: () => <BulkBarScene boxed />,
  bulkBarPreset: () => <BulkBarScene always preset />,
  bulkBarBeside: () => <BulkBarScene beside />,
  bulkBarBesideWide: () => <BulkBarScene beside wide />,
  bulkBarPresetBeside: () => <BulkBarScene preset beside />,
  bulkBarOwnBeside: () => <BulkBarScene list="own" always preset beside />,
  bulkBarOwnPreset: () => <BulkBarScene list="own" always preset={2} />,
  bulkBarTreePreset: () => <BulkBarScene list="tree" always preset={2} />,
  bulkBarTreeFolded: () => <BulkBarScene list="tree" always preset={2} folded beside />,
  bulkBarCards: () => <BulkBarScene list="cards" always preset={2} beside />,
  bulkBarTreeAll: () => <BulkBarScene list="tree" always preset />,
  bulkBarResults: () => <BulkResultsScene />,
  ...Object.fromEntries(['all', 'trigger', 'pick', 'stay', 'swap', 'wait'].flatMap((part) => ['menu', 'popover'].map((kind) => ['moreGone-' + part + '-' + kind, () => <MoreGoneScene how={part + '-' + kind} />]))),
  'openerGone-page': () => <PageSceneInShell swap="shell" />,
  'openerGone-main': () => <PageSceneInShell swap="main" />,
  'openerGone-only': () => <PageSceneInShell />,
  dialogChain: () => <DialogChainScene />,
  dialogChainCreated: () => <DialogChainScene created />,
  alert: () => <AlertScene />,
  alertSwap: () => <AlertSwapScene />,
  alertAsk: () => <AlertScene stays="ask" />,
  alertStays: () => <AlertScene stays />,
  alertRetry: () => <AlertRetryScene />,
  alertReopen: () => <AlertReopenScene />,
  alertReopenWhole: () => <AlertReopenScene whole />,
  coveredMain: () => <CoveredMainScene />,
  inertOpener: () => <InertOpenerScene />,
  composer: () => <ComposerScene />,
  outside: () => <OutsideScene />,
  foldAccordion: () => <FoldScene />,
  foldThinking: () => <ThinkingFoldScene />,
  rename: () => <RenameScene />,
  pagination: () => <PaginationScene />,
  labelAction: () => <LabelActionScene />,
  ctrl: () => <CtrlScene />,
  tableHide: () => <TableHideScene />,
  unchained: () => <UnchainedScene />,
  overflow: () => <OverflowScene />,
  look: () => <LookScene />,
  shellDialog: () => <ShellRingScene kind="dialog" />,
  shellSheet: () => <ShellRingScene kind="sheet" />,
  shellPopover: () => <ShellRingScene kind="popover" />,
  landingDialog: () => <OpenLandingScene kind="dialog" />,
  landingSheet: () => <OpenLandingScene kind="sheet" />,
  landingPopover: () => <OpenLandingScene kind="popover" />,
  landingPopoverBody: () => <OpenLandingScene kind="popoverBody" />,
  ...Object.fromEntries(['Dialog', 'Sheet', 'Popover'].flatMap((kind) => [false, true].map((footer) => ['infoOnly' + kind + (footer ? '_footer' : ''), () => <InfoOnlyScene kind={kind} footer={footer} />]))),
  heldKey_dialog: () => <HeldKeyScene kind="dialog" />,
  heldKey_sheet: () => <HeldKeyScene kind="sheet" />,
  heldKey_menu: () => <HeldKeyScene kind="menu" />,
  heldKey_reload: () => <HeldKeyScene kind="reload" />,
  heldKey_reloadPopover: () => <HeldKeyScene kind="reloadPopover" />,
  heldKey_field: () => <HeldKeyScene kind="field" />,
  ...Object.fromEntries(['tabs', 'menu', 'bar', 'popover', 'auto', 'part', 'late', 'stay'].map((kind) => ['ownId_' + kind, () => <OwnIdScene kind={kind} />])),
  ...Object.fromEntries(FIELD_FIRST.flatMap(([kind, hows]) => hows.map((how) => ['fieldFirst' + kind + '_' + how, () => <FieldFirstScene kind={kind} how={how} />]))),
  ...Object.fromEntries(['Dialog', 'Sheet', 'Popover'].map((kind) => ['quietLanding' + kind, () => <QuietLandingScene kind={kind} />])),
  ...Object.fromEntries(['Dialog', 'Sheet', 'Popover', 'DropdownMenu', 'Select', 'Combobox'].map((kind) => ['noCss' + kind, () => <CrashCatcher><NoCssObjectScene kind={kind} /></CrashCatcher>])),
  noCssTable: () => <CrashCatcher><NoCssTableScene /></CrashCatcher>,
  noCssTableSpreadsheet: () => <CrashCatcher><NoCssTableScene sheet /></CrashCatcher>,
  ...Object.fromEntries(['rating', 'slider', 'upload', 'steps'].map((first) => ['firstField_' + first, () => <FirstFieldScene first={first} />])),
  ...Object.fromEntries(['Dialog', 'Sheet', 'Popover'].flatMap((kind) => ['auto', 'second', 'info', 'seen'].map((how) => ['ownLanding' + kind + '_' + how, () => <OwnLandingScene kind={kind} how={how} />]))),
  footerLandingDialog: () => <FooterLandingScene kind="dialog" />,
  footerLandingSheet: () => <FooterLandingScene kind="sheet" />,
  listLandingPopover: () => <ListLandingScene kind="popover" />,
  listLandingDialog: () => <ListLandingScene kind="dialog" />,
  listLandingSheet: () => <ListLandingScene kind="sheet" />,
  listLandingSearch: () => <ListLandingScene kind="dialog" search />,
  listLandingLong: () => <ListLandingScene kind="dialog" long />,
  listLandingLongSearch: () => <ListLandingScene kind="dialog" search long />,
  leavePage: () => <LeavePageScene kind="one" />,
  leavePagePlain: () => <LeavePageScene kind="plain" />,
  leavePageTwo: () => <LeavePageScene kind="two" />,
  leavePageNested: () => <LeavePageScene kind="nested" />,
  listEmptyPopover: () => <ListLandingScene kind="popover" rows={null} />,
  listEmptyDialog: () => <ListLandingScene kind="dialog" rows={null} />,
  listEmptySheet: () => <ListLandingScene kind="sheet" rows={null} />,
  listDisabledDialog: () => <ListLandingScene kind="dialog" rows={stateRows({ disabled: true })} />,
  listExplainedDialog: () => <ListLandingScene kind="dialog" rows={stateRows({ disabled: true, disabledReason: '只有專案擁有者可以改狀態' })} />,
  listLongDisabled: () => <ListLandingScene kind="dialog" rows={stateRows({ disabled: true }, Array.from({ length: 40 }, (_, i) => '第 ' + (i + 1) + ' 階段審查中'))} />,
  listLateSearch: () => <ListLandingScene kind="dialog" top={<LateSwap from={null} to={<CommandInput placeholder="搜尋狀態" />} />} />,
  listLateRows: () => <ListLandingScene kind="dialog" rows={<LateSwap from={null} to={stateRows()} />} />,
  listLateEnabled: () => <ListLandingScene kind="dialog" rows={<LateSwap from={stateRows({ disabled: true })} to={stateRows()} />} />,
  listLateDisabled: () => <ListLandingScene kind="dialog" rows={<LateSwap from={stateRows()} to={stateRows({ disabled: true })} />} />,
  listLateGone: () => <ListLandingScene kind="dialog" rows={<LateSwap from={stateRows()} to={null} />} />,
  rovingRadio: () => <RovingLandingScene kind="radio" />,
  rovingSegmented: () => <RovingLandingScene kind="segmented" />,
  rovingTabs: () => <RovingLandingScene kind="tabs" />,
  anchorPopover: () => <AnchorPopoverScene />,
  cmdb: () => <CmdBScene />,
  appShell: () => <AppShellScene />,
  appShellPages: () => <AppShellPagesScene />,
  decision: () => <DecisionScene />,
  mixedContent: () => <MixedContentScene />,
  menuLayers: () => <LayersInsideMenuScene />,
  menuLayersOutside: () => <LayersOutsideMenuScene />,
  menuViewerCoexist: () => <MenuViewerCoexistScene />,
  inlineDisabled: () => <InlineDisabledScene />,
  longList: () => <LongListScene virtual />,
  longListOff: () => <LongListScene virtual={false} />,
  countedList: () => <CountedListScene />,
  foldedTag: () => <FoldedTagScene />,
  foldedRows: () => <FoldedRowsScene />,
  lateRead: () => <LateReadScene />,
}

// 量具讀的快照(頁面端;Node 端用 key 取,不把函式字串送進頁面)
window.__describe = (el) => {
  if (!el || el === document.body) return 'BODY'
  // 浮層外殼本身(Radix FocusScope 在握著焦點的節點卸載後把焦點搬到容器)= 焦點掉了的另一種樣子,不是「沒落 body 就沒掉」(M37;2026-11-27 H16)
  if (el.id === 'scene-dialog' || el.id === 'scene-popover') return 'SHELL:' + el.id
  const label = el.getAttribute?.('aria-label') ?? ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) ? (el.name || '') : (el.textContent ?? '').trim().slice(0, 20))
  return el.tagName + (label ? ':' + label : '')
}
const q = (sel) => document.querySelector(sel)
window.__extra = {
  viewer: () => ({ text: q('#scene-dialog textarea')?.value ?? null, calls: window.__calls.viewer ?? 0 }),
  viewerZoom: () => ({ text: q('#scene-dialog input')?.value ?? null }),
  link: () => ({ url: q('[data-url]')?.textContent, input: !!q('#scene-dialog input[type=url]'), inputValue: q('#scene-dialog input[type=url]')?.value ?? null, invalid: q('#scene-dialog input[type=url]')?.getAttribute('aria-invalid') === 'true', calls: window.__calls.link ?? 0 }),
  inline: () => ({ value: q('[data-inline]')?.textContent, editing: !!q('#scene-dialog input'), calls: window.__calls.inline ?? 0 }),
  // 編輯中 = [data-editing="true"](檢視態那一層也帶 data-editing="false");draft = 編輯控件(Select 觸發欄位)此刻顯示的字;list = 選單開著
  inlineSel: () => {
    const box = q('#scene-dialog [data-editing="true"]')
    return { value: q('[data-inline-sel]')?.textContent, editing: !!box, draft: box?.querySelector('[role="combobox"]')?.textContent ?? null,
      list: !!q('[cmdk-root]'), focusInEdit: !!box && box.contains(document.activeElement), calls: window.__calls.inlineSel ?? 0 }
  },
  // draft = 可打字輸入框此刻的字(DatePicker 自己的草稿,不是 InlineEdit 的);calendar = 日曆開著
  inlineDate: () => {
    const box = q('#scene-dialog [data-editing="true"]')
    return { value: q('[data-inline-date]')?.textContent, editing: !!box, draft: box?.querySelector('input[role=combobox]')?.value ?? null,
      calendar: !!q('[role=dialog][aria-label="日期選擇"]'), focusInEdit: !!box && box.contains(document.activeElement), calls: window.__calls.inlineDate ?? 0 }
  },
  date: () => ({ draft: q('#scene-dialog input[role=combobox]')?.value ?? null, calendar: !!q('[role=dialog][aria-label="日期選擇"]'), value: q('[data-date]')?.textContent }),
  table: () => ({ cursor: !!q('[data-selected-cell-id]'), cursorId: q('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null,
    focusCell: document.activeElement?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null, live: q('[data-drag-live-region]')?.textContent ?? '' }),
  // F-datatable-edit-in-dialog:編輯中 = 格裡或試算表浮層編輯器裡有輸入框 / 開著的選單;onGrid = 焦點在表格根(試算表模式結束編輯後的落點)
  tableEdit: () => ({ cursorId: q('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null,
    focusCell: document.activeElement?.closest?.('[data-cell-id]')?.getAttribute('data-cell-id') ?? null,
    onGrid: document.activeElement?.getAttribute?.('role') === 'grid' && !!document.activeElement.closest('#scene-dialog'),
    onCell: document.activeElement?.getAttribute?.('data-cell-id') ?? null, floating: document.querySelectorAll('[data-radix-popper-content-wrapper]').length,
    editing: !!q('#scene-dialog [data-cell-id] input, [data-active-editor-host] input, #scene-dialog [data-cell-id] [aria-expanded="true"], [data-active-editor-host] [aria-expanded="true"]'),
    title: q('#scene-dialog [data-cell-id="r1:title"]')?.textContent?.trim() ?? null, status: q('#scene-dialog [data-cell-id="r1:status"]')?.textContent?.trim() ?? null,
    calls: window.__calls.tableEdit ?? 0 }),
  // F-inline-edit-click-open:detail = 詳情浮層開著;editing = 「開始」欄在編輯中(2026-12-08 BL-353 前是時間欄);panel = 日期面板開著;focusInPanel / focusInEdit = 焦點在面板裡 / 編輯容器裡
  calDetail: () => {
    const edit = q('[data-calendar-detail-field="start"] [data-editing="true"]')
    return { detail: !!q('[data-calendar-event-detail][data-state="open"]'), editing: !!edit, panel: !!q('[role=dialog][aria-label="日期選擇"]'),
      focusInPanel: !!document.activeElement?.closest?.('[role=dialog][aria-label="日期選擇"]'), focusInEdit: !!edit && edit.contains(document.activeElement),
      tile: document.activeElement?.hasAttribute?.('data-calendar-tile') ?? false, calls: window.__calls.calDetail ?? 0 }
  },
  cal: () => ({ tile: document.activeElement?.hasAttribute('data-calendar-tile') ?? false, day: document.activeElement?.hasAttribute('data-calendar-day') ?? false,
    dayIso: document.activeElement?.getAttribute('data-calendar-day') ?? null }),
  rowDrag: () => ({ live: q('[data-drag-live-region]')?.textContent ?? '', onHandle: document.activeElement?.hasAttribute('data-row-drag-handle') ?? false, ring: document.activeElement?.matches(':focus-visible') ?? false,
    order: Array.from(document.querySelectorAll('#scene-dialog [role="row"][data-row-index]')).map((r) => r.textContent).join('|') }),
  drag: () => ({ live: q('[data-drag-live-region]')?.textContent ?? '', handles: document.querySelectorAll('button[aria-label="拖曳重排"]').length,
    addFocused: document.activeElement?.tagName === 'BUTTON' && document.activeElement.textContent?.trim() === '加排序' }),
  combo: () => ({ tags: q('[data-tags]')?.textContent, listbox: !!q('[cmdk-root]') }),
  err: () => ({ errors: Array.from(document.querySelectorAll('[data-error-for]')).map((e) => e.getAttribute('data-error-for')), submits: Number(q('form')?.dataset.submits), activeName: document.activeElement?.getAttribute('name'), activeRole: document.activeElement?.getAttribute('role') }),
  remove: () => ({ removes: document.querySelectorAll('[data-collection-remove]').length, onRemove: document.activeElement?.hasAttribute('data-collection-remove') ?? false, label: document.activeElement?.getAttribute('aria-label') }),
  members: () => ({ rows: document.querySelectorAll('[data-member-list] > li:not([aria-hidden])').length, owner: q('input[aria-label="新增成員"]')?.value ?? null, removes: window.__calls.memberRemove ?? 0 }),
  rowMenu: () => ({ rows: document.querySelectorAll('[data-menu-list] > li').length, removes: window.__calls.menuRemove ?? 0 }),
  // 有 rowActions 時每一列在中區與右區(操作格)各一份 → 數不重複的 data-row-index
  tableRemove: () => ({ rows: new Set(Array.from(document.querySelectorAll('[data-table-remove] [role="row"][data-row-index]')).map((r) => r.getAttribute('data-row-index'))).size, removes: window.__calls.tableRemove ?? 0, onTable: document.activeElement?.hasAttribute('data-data-table-outer') ?? false }),
  tablePager: () => ({ bar: !!q('[data-table-pager] nav'), onTable: document.activeElement?.hasAttribute('data-data-table-outer') ?? false }),
  tableRemoveOwn: () => ({ rows: new Set(Array.from(document.querySelectorAll('[data-table-remove] [role="row"][data-row-index]')).map((r) => r.getAttribute('data-row-index'))).size, removes: window.__calls.tableRemoveOwn ?? 0, tableItselfFocused: window.__calls.tableItselfFocused ?? 0 }),
  tableRemoveDialog: () => ({ rows: q('[data-table-remove]') ? new Set(Array.from(document.querySelectorAll('[data-table-remove] [role="row"][data-row-index]')).map((r) => r.getAttribute('data-row-index'))).size : null, removes: window.__calls.tableRemoveDialog ?? 0, saved: window.__calls.tableRemoveSaved ?? 0 }),
  relayRing: () => ({ removes: window.__calls.relayRing ?? 0 }),
  ...Object.fromEntries(['bulkBar', 'bulkBarWhen', 'bulkBarOwn', 'bulkBarOwnId', 'bulkBarTree', 'bulkBarHint', 'bulkBarBoxed', 'bulkBarBoxedNarrow', 'bulkBarPreset', 'bulkBarBeside', 'bulkBarBesideWide', 'bulkBarPresetBeside', 'bulkBarOwnBeside', 'bulkBarOwnPreset', 'bulkBarTreePreset', 'bulkBarTreeFolded', 'bulkBarCards', 'bulkBarTreeAll', 'bulkBarResults'].map((key) => [key, () => ({ done: window.__calls.bulkBar ?? 0, bar: !!q('[data-toolbar]') })])),
  ...Object.fromEntries(REMOVE_DIRECT.map((kind) => ['removeDirect-' + kind, () => ({ removes: window.__calls.removeDirect ?? 0 })])),
  treeRemoveDialog: () => ({ rows: document.querySelectorAll('#scene-dialog [data-tree-row]').length, removes: window.__calls.treeRemoveDialog ?? 0, archived: Array.from(document.querySelectorAll('#scene-dialog [data-tree-row][aria-level="2"]')).map((e) => e.dataset.treeRow) }),
  comp: () => ({ tags: document.querySelectorAll('[data-collection-remove]').length, value: q('textarea')?.value }),
  rename: () => {
    const dlg = Array.from(document.querySelectorAll('[role="dialog"]')).find((el) => document.getElementById(el.getAttribute('aria-labelledby') ?? '')?.textContent?.trim() === '改名對話')
    const save = dlg ? Array.from(dlg.querySelectorAll('button')).find((b) => b.textContent?.trim() === '儲存') : null
    return { renameOpen: !!dlg, value: dlg?.querySelector('input')?.value ?? null, error: dlg?.querySelector('[role="alert"]')?.textContent ?? null,
      saveNativeDisabled: save ? save.disabled : null, calls: window.__calls.rename ?? 0, title: q('[data-title]')?.textContent }
  },
  labelAction: () => ({ active: window.__describe(document.activeElement), value: q('input')?.value ?? null, ariaDisabled: q('[data-field-slot="label-action"]')?.getAttribute('aria-disabled') === 'true', nativeDisabled: q('[data-field-slot="label-action"]')?.disabled ?? null }),
  page: () => ({ current: q('[aria-current="page"]')?.textContent?.trim() ?? null, nextAriaDisabled: q('button[aria-label="下一頁"]')?.getAttribute('aria-disabled') === 'true', nextNativeDisabled: q('button[aria-label="下一頁"]')?.disabled ?? null }),
  unchained: () => ({ values: q('[data-unchained]')?.textContent ?? null, calendar: !!q('[role=dialog][aria-label="日期選擇"]'), keys: { title: window.__calls['title-key'] ?? 0, due: window.__calls['due-key'] ?? 0 } }),
  leave: () => ({
    errors: Array.from(document.querySelectorAll('[data-error-for]')).map((e) => e.getAttribute('data-error-for')).sort(),
    blur: Object.fromEntries(Object.entries(window.__calls).filter(([k]) => k.startsWith('blur:')).map(([k, v]) => [k.slice(5), v])),
  }),
  // toasts = 還沒收起的通知數;onToast = 焦點在通知清單裡
  toast: () => ({ toasts: document.querySelectorAll('[data-sonner-toast]:not([data-removed="true"])').length, onToast: !!document.activeElement?.closest?.('[data-sonner-toaster]') }),
  create: () => ({ list: !!q('[cmdk-root]'), query: Array.from(document.querySelectorAll('[role="combobox"] input:not([type="hidden"]):not([aria-hidden="true"]), [cmdk-input]')).map((i) => i.value).join(''), created: q('[data-created]')?.textContent ?? null,
    field: document.activeElement?.closest?.('[data-create-field]')?.getAttribute('data-create-field') ?? null }),
  // anchors = 沒有 href 的 <a> 數(聚焦不了、tabIndex 卻讀到 0)
  crumb: () => ({ anchors: document.querySelectorAll('#scene-dialog a:not([href])').length }),
  overflow: () => {
    const trigger = q('form[aria-label="標籤表單"] [role="combobox"]')
    return {
      tags: q('[data-tags]')?.textContent ?? null, blur: window.__calls.blur ?? 0, plusN: !!q('[data-overflow-indicator]'),
      cardRemoves: Array.from(document.querySelectorAll('[data-collection-remove]')).filter((b) => !trigger?.contains(b)).length,
    }
  },
}
/** 全文提示離這個框幾 px(上或下);沒有提示 = null */
window.tipGap = (frame) => { const tip = document.querySelector('[role="tooltip"]')?.closest('[data-radix-popper-content-wrapper]')?.firstElementChild?.getBoundingClientRect(), r = frame.getBoundingClientRect(); return tip ? Math.round((tip.top < r.top ? r.top - tip.bottom : tip.top - r.bottom) * 10) / 10 : null }
window.__snap = (key) => ({
  dialog: !!q('#scene-dialog[data-state="open"]'),
  popover: !!q('#scene-popover[data-state="open"]'),
  active: window.__describe(document.activeElement),
  tooltip: !!q('[role="tooltip"]'),
  ...(key ? window.__extra[key]() : {}),
})

let sceneName = 'ctrl'
let mount = 0
function App({ scene, mount }) {
  return <TooltipProvider><main data-scene={scene} data-mount={mount}>{SCENES[scene]()}</main></TooltipProvider>
}
const root = createRoot(document.getElementById('root'))
window.__scene = (name) => { sceneName = name; mount += 1; window.__calls = {}; root.render(<App key={mount} scene={name} mount={mount} />); return mount }
window.__scene('ctrl')
`

// ─── 量具 ────────────────────────────────────────────────────────────────────
const DIALOG = '#scene-dialog'

/**
 * 對照組的每個突變只走這幾段(2026-12-22;之前每個突變都把全部的列走一遍,本機一趟 367 秒、打包只占 0.6 秒,時間幾乎都花在跟這個突變無關的列):
 *   (1) 量得到這個突變 expectRed 的段;(2) 鄰居突變該紅的段 —— 鄰居 = **改同一支檔**,或**有一條共用的 expectRed**(同一個行為常由兩支檔接力:
 *       清單接力 lib/collection-removal-focus.ts 與選單關閉 dropdown-menu-keyboard.ts,只看同一支檔會漏量連帶紅的 F-unfavorite-focus);
 *   (3) 固定抽樣(對照列 + 最常共用的 Esc 規則)。
 * 走到的每一列都照舊判:紅的列必須剛好等於 expectRed。判定模式、第 0 片的基準與依賴環境的乾淨基準照走全部段;`--full` = 突變也走全部段(改這支閘的結構時用它對照)。
 */
const SAMPLE_ROWS = ['CTRL-clean', 'CTRL-button', 'E-link-edit', 'F-enter-commit', 'E-inline-edit']
const FULL = process.argv.includes('--full')
const neighboursOf = (m) => MUTANTS.filter((o) => o.file === m.file || o.expectRed.some((id) => m.expectRed.includes(id)))
const rowsFor = (m) => FULL ? null : new Set([...SAMPLE_ROWS, ...neighboursOf(m).flatMap((o) => o.expectRed)])
/**
 * 一段大約幾秒(2026-12-28 本機 4 條 lane 量的;鍵 = 那一段的第一列,沒寫的平均約 4 秒)。只給分片排時間用,不影響判定;秒數舊了只是分得不夠平均。
 * 拿它回頭算四十四格那一輪,每片跟實測差一分以內(相關 0.99)。
 */
const PART_SECS = { 'E-inline-edit-late': 76, 'E-drag-table': 43, 'F-datatable-person-card-still': 30, 'E-combobox-popup': 12, 'F-self-focus-return': 49, 'F-opener-gone': 96, 'T-truncated-stops': 24, 'T-truncated-gap': 82, 'T-truncated-tag': 27, 'T-truncated-mode': 13, 'T-truncated-cell-live': 19, 'F-scroll-away': 69, 'F-remove-same-dialog': 16, 'F-remove-table-dialog': 17, 'F-remove-ring-key': 12, 'F-bulk-return': 52, 'F-alert-return': 32, 'F-covered-landing': 25, 'B-leave-blank': 23, 'N-esc-tab': 22, 'N-esc-tab-in-dialog': 27, 'F-confirm-close-parent': 25, 'F-look': 25, 'F-open-landing-own': 20, 'F-open-held-key': 49, 'F-own-id-linked': 15, 'F-open-landing-field-first': 32, 'F-open-landing-quiet': 14, 'F-open-landing-list': 17, 'F-open-landing-no-option': 32, 'F-menu-opened-side': 79, 'F-inner-still-open': 25, 'F-select-pick-in-dialog': 26, 'V-virtual-keys': 37, 'F-folded-tag': 36, 'F-toast-resume': 45, 'F-toast-action': 16, 'F-create-single': 13, 'F-toast-modal-key': 12, 'F-toast-modal-esc': 18, 'E-coexist-aside-esc': 16, 'F-hovercard-press': 15, 'F-hovercard-focus': 39, 'F-tab-context-return': 14, 'F-tab-removed': 31, 'F-roving-press-twice': 26, 'F-roving-leave': 16, 'S-breadcrumb-collapsed': 16, 'L-menu-dialog': 32 }
/** 這幾列要走哪幾段、各幾秒(照段的順序);`rows` = null 走全部 */
const partSecs = (rows) => PARTS.filter((part) => !rows || part.some((row) => rows.has(row))).map((part) => PART_SECS[part[0]] ?? 4)
const total = (list) => list.reduce((sum, secs) => sum + secs, 0)
/** 照順序發給空出來的 lane,全部走完要幾秒 */
const lanesTime = (list) => { const ends = new Array(LANES).fill(0); for (const secs of list) ends[ends.indexOf(Math.min(...ends))] += secs; return Math.max(...ends) }
const SECS = new Map()
/** 一個突變自己走完要幾秒(加打包約 1 秒) */
const secsOf = (m) => { if (!SECS.has(m)) SECS.set(m, 1 + total(partSecs(rowsFor(m)))); return SECS.get(m) }
/**
 * 每個突變分到第幾片:要換依賴環境的先放(會多帶一整趟乾淨基準,排到最後就整趟疊在已經滿的那片上)、再來久的先放,每次放進目前最輕的那一片。輕重 = 它要走幾秒;第 0 片先算進一趟基準,第一個用到某個依賴環境的那片多算一趟乾淨基準。
 * 為什麼不照索引輪流(2026-12-25 前):改同一支檔的突變要量的列多、又寫在一起,輪流分的結果第 11 片 22.6 分、輕的只有它的六成(run 51783001560,上限 25)。
 * 為什麼不照列數(2026-12-28 前):一段走進去就整段走完,一列 80 秒跟一列 1 秒算成一樣重;四十四格實測 9.7–21.8 分,帶基準的第 0 片被當成最重、其實最輕,格數再多它就分不到突變。
 */
const shardOf = (n) => {
  const gone = Object.keys(PART_SECS).filter((row) => !PARTS.some((part) => part[0] === row))
  if (gone.length) throw new InstrumentError(`分片用的秒數寫了不是任何一段第一列的 ${gone.join(' / ')}`)
  const whole = total(partSecs(null))
  const shards = Array.from({ length: n }, (_, k) => ({ k, load: k === 0 ? whole : 0, envs: new Set() }))
  const picked = new Map()
  for (const m of [...MUTANTS].sort((a, b) => Number(!!b.env) - Number(!!a.env) || secsOf(b) - secsOf(a))) {
    const loadWith = (shard) => shard.load + secsOf(m) + (m.env && !shard.envs.has(m.env) ? whole : 0)
    const lightest = shards.reduce((best, shard) => (loadWith(shard) < loadWith(best) ? shard : best))
    lightest.load = loadWith(lightest)
    if (m.env) lightest.envs.add(m.env)
    picked.set(m, lightest.k)
  }
  return picked
}
/**
 * 久的先跑(`run` 已照秒數排好);最久的那幾個要不要由全部 lane 分著走 —— 0 到 3 個,挑估起來最快的。
 * 全部各自走:最久的一條 lane 要走十五分鐘,別條都在等它;全部分著走:每一個都有 lane 在等最長的那一段。
 */
const sharedCount = (run) => [0, 1, 2, 3].filter((count) => count <= run.length)
  .map((count) => ({ count, secs: total(run.slice(0, count).map((m) => 1 + lanesTime(partSecs(rowsFor(m))))) + lanesTime(run.slice(count).map(secsOf)) }))
  .reduce((best, one) => (one.secs < best.secs ? one : best)).count
/** `part` 的第一個參數:這一段要真的 DS 樣式(量長相、版面、收起動畫),量完拿掉 */
const STYLED = { styled: true }

/**
 * @param only 只走含這些列的段(rowsFor);null = 全部
 * @param claim 第幾段由不由這一條 lane 走(runWhole);沒給 = 全部自己走
 */
async function runChecks(page, only, claim = () => true) {
  const out = []
  let partNo = -1
  const check = (id, kind, title, pass, detail) => out.push({ id, kind, title, pass: Boolean(pass), detail, part: partNo })
  const d = makeDriver(page)
  const scene = async (name) => {
    // 上一個場景的浮層若還開著,先關掉、等它從頁面拿掉才換(Radix modal 開著時 body 是 pointer-events:none;直接換掉子樹會把那個狀態留在 body 上)。
    // 只等「不是開著」不夠:收起動畫還在跑,收完要還焦點時舊場景已經不在,焦點會落到新場景(CTRL-scene-swap 守)
    await page.evaluate(() => { window.__closeScene?.(); window.__closeScene = undefined })
    await page.waitForFunction(() => !document.querySelector('#scene-dialog, #scene-popover') && document.body.style.pointerEvents !== 'none', null, { timeout: WAIT_CAP_MS })
      .catch(async () => {
        const left = await page.evaluate(() => ({ dialog: document.querySelector('#scene-dialog')?.dataset.state ?? null, popover: document.querySelector('#scene-popover')?.dataset.state ?? null, bodyPointerEvents: document.body.style.pointerEvents, scene: document.querySelector('main')?.dataset.scene }))
        throw new InstrumentError(`上一個場景的浮層收不掉(換到 ${name} 之前:${JSON.stringify(left)})`)
      })
    const n = await page.evaluate((s) => window.__scene(s), name)
    await page.waitForSelector(`main[data-scene="${name}"][data-mount="${n}"]`, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError(`場景 ${name} 沒掛上`) })
    await d.settle()
  }
  const waitSel = async (selector, what) => {
    await page.waitForSelector(selector, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${what}(等不到 ${selector})`) })
    await d.settle(); await d.focusStable()
  }
  const closeOverlay = async () => {
    await page.evaluate(() => { window.__closeScene?.() })
    await page.waitForFunction(() => !document.querySelector('#scene-dialog[data-state="open"]') && !document.querySelector('#scene-popover[data-state="open"]') && document.body.style.pointerEvents !== 'none', null, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError('浮層收不掉') })
    await d.settle()
  }
  // 上一列若把對話框留著開(例:Enter 提交後),先關掉再重開 —— modal 開著時 body 是 pointer-events:none,開啟鈕按不到
  const openDialog = async () => { await closeOverlay(); await d.click('[data-open]'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開') }
  const snap = (key) => page.evaluate((k) => window.__snap(k), key ?? null)
  /** 連按 Esc 直到對話框 / 浮層關閉(上限 cap),回每一下之後的快照;焦點落 body 立刻記下 */
  const escapeUntilClosed = async (key, cap = 5, layer = 'dialog') => {
    const steps = []
    for (let i = 0; i < cap; i += 1) {
      await d.press('Escape')
      const s = await snap(key)
      steps.push(s)
      if (!s[layer]) break
    }
    return steps
  }
  // 「焦點掉了」= 落 body,**或落在包著被測物的浮層外殼上**(__describe 的 SHELL:;2026-11-27 H16 補 —— 只量 body 是代理,M37:
  // Radix FocusScope 在握著焦點的節點卸載後把焦點搬到容器本身,修前 DataTable 在對話框裡就停在那裡,這張表全綠)。名字沿用 neverBody。
  const lost = (active) => active === 'BODY' || String(active).startsWith('SHELL:')
  const neverBody = (steps) => steps.every((s) => !lost(s.active))
  const closedAt = (steps, layer = 'dialog') => steps.findIndex((s) => !s[layer]) + 1 // 1-based;0 = 沒關
  const needs = (cond, what, got) => { if (!cond) throw new InstrumentError(`${what}:${JSON.stringify(got)}`) }

  // ── 各段共用的小工具(段與段互不相依;每一段自己掛場景)──
  let steps, before, s
  /** 一段 = 自己掛場景、量一列或幾列。段裡有哪些列從 `check('<列>'` 讀,不另列一份;`only` 沒點到任何一列就整段不走 */
  const seen = new Set(), parts = []
  const part = async (options, run = options) => {
    partNo += 1
    const rows = [...run.toString().matchAll(/\bcheck\('([^']+)'/g)].map((m) => m[1])
    if (!rows.length) throw new InstrumentError('有一段沒有任何 check(寫死列名的)—— 選段會漏掉它')
    for (const row of rows) seen.add(row)
    parts.push(rows)
    if (only && !rows.some((row) => only.has(row))) return
    if (!claim(partNo)) return
    const style = options.styled ? await page.addStyleTag({ content: STYLE }) : null
    if (style) await d.settle()
    const before = out.length
    // 儀器失效要說得出是哪一段(訊息本身只知道在等什麼,不知道在量哪幾列)
    await run().catch((error) => { if (error instanceof InstrumentError) error.message = `${rows.join(' / ')}:${error.message}`; throw error })
    const got = new Set(out.slice(before).map((c) => c.id))
    const missing = rows.filter((row) => !got.has(row))
    if (missing.length) throw new InstrumentError(`這一段沒有量到 ${missing.join(' / ')}`)
    if (style) { await style.evaluate((el) => el.remove()); await d.settle() }
  }
  const enterDateEdit = async () => {
    await d.click('#scene-dialog button[aria-label="編輯 截止日"]')
    const s0 = await snap('inlineDate')
    // 不要求進編輯時焦點已在輸入框(那是 F-inline-edit-enter-focus 量的;這裡接著就點輸入框):放進前置條件,
    // 「進編輯不補焦點」的突變與修改前的基準樹會在這裡變成儀器失效,而不是照實量完這一列
    needs(s0.editing && !s0.calendar, 'InlineEdit 沒進編輯 / 日曆不該開卻開了', s0)
    await d.click('#scene-dialog [data-editing="true"] input[role=combobox]')
    return s0
  }
  const activeOption = () => page.evaluate(() => {
    const focused = document.activeElement
    return { focused: ['cmdk-list', 'cmdk-root'].find((name) => focused.hasAttribute(name)) ?? window.__describe(focused),
      points: document.getElementById(focused.getAttribute('aria-activedescendant') ?? '')?.textContent.trim() ?? null,
      highlighted: document.querySelector('[cmdk-item][data-selected="true"]')?.textContent.trim() ?? null }
  })
  const ROW_MENU = (name) => 'button[aria-label="更多動作:' + name + '"]'
  const pickRowMenu = async (name, item) => {
    await d.focus(ROW_MENU(name)); await d.press('Enter')
    await waitSel('[role="menuitem"]', '⋯ 選單沒開')
    for (let i = 0; i < item; i += 1) await d.press('ArrowDown')
    await d.press('Enter')
  }
  const dialogGone = () => page.waitForFunction(() => !document.querySelector('#scene-dialog'), null, { timeout: WAIT_CAP_MS })
    .catch(() => { throw new InstrumentError('確認框收不掉') })
  const TABLE_X = (name) => '[data-table-remove] [data-row-index] button[aria-label="移除 ' + name + '"]'
  /**
   * 從現在起記焦點(連著同一個落點只記一次),回傳的函式停下來、給一路經過的落點 —— 收起動畫期間的空窗,只看最後停在哪看不到。
   * 每一格看一次之外,DOM 或焦點有變之後、微任務排空時也看一次:只逐格看時,夾在兩格之間的空窗要機器慢到跨過一格才看得到
   *(減速 6 倍時突變 exit-start-focus-return-off 才多出 body 那一段,平常看不到)。微任務排空之前的中間狀態不算。
   * 同一個按鍵事件有好幾個監聽時,每個監聽跑完都會排空一次:哪天沒弄壞的版本在這幾列多出 body,先查是不是前一個監聽拿掉節點、後一個才還焦點。
   */
  const trackFocus = async () => {
    await page.evaluate(() => {
      const seen = []
      const note = () => {
        const at = window.__describe(document.activeElement)
        if (seen.at(-1) !== at) seen.push(at)
      }
      let waiting = false
      const afterMicrotasks = () => {
        if (waiting) return
        waiting = true
        let hops = 20
        const hop = () => { if (hops-- > 0) queueMicrotask(hop); else { waiting = false; note() } }
        hop()
      }
      const observer = new MutationObserver(afterMicrotasks)
      observer.observe(document, { childList: true, subtree: true, attributes: true })
      const EVENTS = ['focusin', 'focusout']
      for (const type of EVENTS) document.addEventListener(type, afterMicrotasks, true)
      const track = window.__focusTrack = { seen, stop: () => { cancelAnimationFrame(track.frame); observer.disconnect(); for (const type of EVENTS) document.removeEventListener(type, afterMicrotasks, true) } }
      const tick = () => { note(); track.frame = requestAnimationFrame(tick) }
      tick()
    })
    return () => page.evaluate(() => { window.__focusTrack.stop(); return window.__focusTrack.seen })
  }
  /** 在確認框按「移除」,回一路經過的落點(第一個 = 確認框的「移除」自己) */
  const confirmRemoval = async () => {
    await waitSel('#scene-confirm[data-state="open"]', '確認框沒開')
    await d.focus('#scene-confirm [data-confirm]')
    const stop = await trackFocus()
    await d.press('Enter')
    await page.waitForFunction(() => !document.querySelector('#scene-confirm'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('確認框收不掉') })
    await d.settle(); await d.focusStable()
    return stop()
  }
  const LF = 'form[aria-label="離開表單"] [role="combobox"]'
  const LEAVE = [
    { key: 'bank', sel: `${LF}[aria-label="收款銀行"]`, popup: '[cmdk-root]', kbd: 'ArrowDown', next: 'DIV:分行' },
    { key: 'branch', sel: `${LF}[aria-label="分行"]`, popup: '[cmdk-item]', kbd: 'ArrowDown', next: 'DIV:標籤' },
    { key: 'tags', sel: `${LF}[aria-label="標籤"]`, popup: '[cmdk-item]', kbd: 'ArrowDown', next: 'DIV:截止日' },
    { key: 'due', sel: `${LF}[aria-label="截止日"]`, popup: '[role="dialog"][aria-label="日期選擇"]', kbd: 'Enter', next: 'DIV:時間' },
    { key: 'at', sel: `${LF}[aria-label="時間"]`, popup: '[role="dialog"][aria-label="選擇時間"]', kbd: 'Enter', next: 'BUTTON:開始日期' },
    // 區間有起訖兩顆鈕,都在同一個欄位裡:Esc 後第一下 Tab 走到結束那顆不算離開,第二下才算(inside = 第一下停的地方)
    { key: 'period', sel: 'form[aria-label="離開表單"] [data-range-end="start"]', popup: '[role="dialog"][aria-label="日期區間選擇"]', kbd: 'Enter', inside: 'BUTTON:結束日期', next: 'DIV:主管' },
    { key: 'owner', sel: `${LF}[aria-label="主管"]`, popup: '[cmdk-root]', kbd: 'ArrowDown', next: 'INPUT:備註' },
  ]
  const leaveRun = async (c, how) => {
    await scene('leave')
    if (how === 'kbd') { await d.focus(c.sel); await d.press(c.kbd) } else await d.click(c.sel)
    await waitSel(c.popup, `${c.key} 的彈出層沒開`)
    // 打開那一刻就驗證了 = 焦點搬進彈出層被當成離開(N83 / B-popup 那一條);這幾列連帶紅,不當成儀器失效
    const open = await snap('leave')
    return open.errors.length === 0 && !open.blur[c.key]
  }
  const leaveOk = (s, key) => s.openClean && s.errors.includes(key) && s.blur[key] === 1
  const away = async () => { await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4); await d.settle() }
  const centerOf = async (selector) => {
    const b = await page.locator(selector).boundingBox()
    if (!b) throw new InstrumentError(`量不到 ${selector} 的位置`)
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const landingState = () => page.evaluate(() => {
    const a = document.activeElement
    const label = (el) => {
      const ids = el?.getAttribute('aria-labelledby')
      if (ids) return ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim()
      return (el?.getAttribute('aria-label') ?? '').trim()
    }
    return {
      tag: a?.tagName ?? null, role: a?.getAttribute('role') ?? null, tabIndex: a ? a.tabIndex : null, type: a?.getAttribute('type') ?? null,
      inAriaHidden: !!a?.closest('[aria-hidden="true"]'), name: label(a), field: a?.closest('[data-landing]')?.getAttribute('data-landing') ?? null,
      traps: { hidden: !!document.querySelector('input[type="hidden"][name="issue"]'), info: !!document.querySelector('[data-landing="project"] [data-slot="info-tooltip"]'), mirror: !!document.querySelector('[data-landing="project"] input[aria-hidden="true"][tabindex="-1"]') },
    }
  })
  const anchorOpener = (s) => s.active.startsWith('BUTTON:狀態:')
  const TOAST = '[data-sonner-toast]:not([data-removed="true"])'
  const showToast = async (name) => {
    await scene(name)
    // sonner 把還開著的通知補發給新掛上的清單(dist/index.mjs `subscribe`,隔一個計時器才畫)→ 等的時候看到一則收一則;每則只按一次(重按會把它的收起往後延)
    await page.waitForFunction(() => {
      const left = [...document.querySelectorAll('[data-sonner-toast]')]
      for (const el of left) if (!el.dataset.gateClosed) { el.dataset.gateClosed = '1'; el.querySelector('button[aria-label="關閉通知"]')?.click() }
      return left.length === 0
    }, null, { timeout: WAIT_CAP_MS }).catch((error) => { throw new InstrumentError(`前一段留下的通知收不掉(${String(error?.message ?? error).split('\n')[0]})`) })
    await d.click('[data-create]')
    await waitSel(TOAST, `${name}:按「建立任務」後沒跳通知`)
  }
  const inTarget = (st) => st.dialog && !st.onToast && (st.active === 'INPUT:title' || st.active === 'SHELL:scene-dialog')
  const pageSide = () => page.evaluate(() => document.querySelector('[data-cmdb="page"] [data-side]')?.getAttribute('data-state') ?? null)
  const cmdbPress = async () => {
    const pageBefore = await pageSide()
    await page.evaluate(() => {
      window.__cookieWrites = []
      window.__cmdbPrevented = null
      window.__cmdbProbe = (e) => { if (e.key === 'b') window.__cmdbPrevented = e.defaultPrevented }
      window.addEventListener('keydown', window.__cmdbProbe)
    })
    await d.press('Control+b')
    return page.evaluate((before) => {
      window.removeEventListener('keydown', window.__cmdbProbe)
      return {
        prevented: window.__cmdbPrevented,
        cookie: window.__cookieWrites.filter((w) => w.startsWith('sidebar_state=')),
        pageBefore: before,
        page: document.querySelector('[data-cmdb="page"] [data-side]')?.getAttribute('data-state') ?? null,
        active: window.__describe(document.activeElement),
      }
    }, pageBefore)
  }
  const pageUntouched = (r) => r.pageBefore !== null && r.page === r.pageBefore
  const asideShown = () => page.evaluate(() => !!document.querySelector('aside[data-app-shell-panel="right"]'))
  const dotPress = async () => {
    const before = await asideShown()
    await page.evaluate(() => {
      window.__dotPrevented = null
      window.addEventListener('keydown', (e) => { if (e.key === '.') window.__dotPrevented = e.defaultPrevented })
    })
    await d.press('Control+.')
    return { before, after: await asideShown(), prevented: await page.evaluate(() => window.__dotPrevented), active: (await snap()).active }
  }
  const ASIDE_CLOSE = 'aside[data-app-shell-panel="right"] button[aria-label^="關閉"]'
  const openAside = async () => {
    await d.focus('[data-aside-open]'); await d.press('Enter')
    await waitSel(ASIDE_CLOSE, '右側面板沒開 / 找不到 ×')
  }
  const asideEnd = async () => {
    needs(!(await asideShown()), '右側面板沒收起', {})
    return page.evaluate(() => ({ active: window.__describe(document.activeElement), id: document.activeElement?.id ?? '', ring: !!document.activeElement?.matches(':focus-visible') }))
  }

  const MENU = '[data-menu-overlay][data-state="open"]'
  const RAIL = '[data-app-shell-panel="menu"]'
  const MENU_LAYERS = { dialog: ['新增議題', '議題標題'], sheet: ['議題詳情', '議題備註'], viewer: ['最近的附件', null], popover: ['篩選議題', '議題關鍵字'] }
  const entry = (root, label) => `${root} [data-sidebar="menu-button"]:has-text("${label}"), ${root} button[aria-label="${label}"]`
  const layerState = () => page.evaluate((menu) => {
    const open = [...document.querySelectorAll('[role="dialog"][data-state="open"]')].filter((el) => !el.hasAttribute('data-menu-overlay'))
    const a = document.activeElement
    return { copies: open.length, hidden: open.filter((el) => el.closest('[aria-hidden="true"],[inert]')).length, focusIn: open.some((el) => el.contains(a)),
      value: a?.value ?? null, active: window.__describe(a), menuOpen: !!document.querySelector(menu), inMenu: !!a?.closest('[data-menu-overlay]') }
  }, MENU)
  const readable = (s) => s.copies === 1 && s.hidden === 0 && s.focusIn
  const openMenu = async () => { await d.click('[data-sidebar="trigger"]'); await waitSel(MENU, 'Menu 浮層沒開') }
  /** 逐層按 Esc 收乾淨(modal 留下的 body pointer-events:none 會讓下一段按不到東西) */
  const clearLayers = async () => {
    for (let i = 0; i < 5; i += 1) { const s = await layerState(); if (!s.copies && !s.menuOpen) break; await d.press('Escape') }
    const left = await layerState()
    needs(!left.copies && !left.menuOpen, '側欄場景的浮層收不掉', left)
  }
  const atWidth = async (width, run) => {
    await page.setViewportSize({ width, height: 844 }); await d.settle()
    try { return await run() } finally { await page.setViewportSize(VIEWPORT); await d.settle() }
  }
  /** 從側欄(窄 = Menu 浮層裡、寬 = 並排)逐一打開四種浮層:打開 → 打字 → Esc。`typeAs` 欄位為 null 的(檢視器)不打字 */
  const walkMenuLayers = (name, width) => atWidth(width, async () => {
    const narrow = width < 600
    const got = {}
    await scene(name)
    for (const [kind, [label, field]] of Object.entries(MENU_LAYERS)) {
      if (narrow) await openMenu()
      await d.click(entry(narrow ? MENU : RAIL, label))
      const opened = await layerState()
      if (field) await d.type('abc')
      const typed = await layerState()
      await d.press('Escape')
      const closed = await layerState()
      got[kind] = { opened, typed: typed.value, closed,
        ok: readable(opened) && (!field || typed.value === 'abc') && closed.copies === 0 && closed.active === `BUTTON:${label}` && closed.menuOpen === narrow && closed.inMenu === narrow }
      await clearLayers()
    }
    return got
  })

  await part(async () => {
  // ── CTRL-clean / CTRL-button(對照)──
  await scene('ctrl'); await openDialog()
  await d.click('[data-plain]')
  steps = await escapeUntilClosed()
  // 對照只量「量具看得到關閉」:焦點回不回開啟鈕是契約(OE29,F-menu / form-validation-contract R-return),放進對照會讓天然對照組的對照列也紅
  check('CTRL-clean', 'control', '對照:乾淨的欄位按第一下 Esc 就關對話框', closedAt(steps) === 1, steps)
  await openDialog(); await d.click('[data-plain-button]')
  steps = await escapeUntilClosed()
  check('CTRL-button', 'control', '對照:焦點在對話框裡的按鈕上按第一下 Esc 就關', closedAt(steps) === 1, steps)
  })

  await part(async () => {
  // ── E-link-edit ──
  await scene('link'); await openDialog()
  await d.click('button[aria-label="編輯連結"]')
  before = await snap('link')
  needs(before.input, 'LinkInput 按鉛筆後沒進編輯', before)
  steps = await escapeUntilClosed('link')
  check('E-link-edit', 'contract', 'Dialog 裡的 LinkInput 進編輯 → 第一下 Esc 取消編輯(回連結狀態、焦點給鉛筆)、對話框不關 → 1–2 下後才關(鉛筆的 Tooltip 若開著算一層);焦點從不落 body',
    steps.length >= 2 && steps[0].dialog && !steps[0].input && steps[0].active === 'BUTTON:編輯連結' && closedAt(steps) >= 2 && closedAt(steps) <= 3 && neverBody(steps), steps)

  // ── F-enter-commit(LinkInput + InlineEdit)──
  await openDialog(); await d.click('button[aria-label="編輯連結"]')
  await page.keyboard.press('End'); await d.type('/x'); await d.press('Enter')
  const linkEnter = await snap('link')
  await scene('inline'); await openDialog()
  await d.click('button[aria-label="編輯 標題"]')
  await page.keyboard.press('End'); await d.type(' v2'); await d.press('Enter')
  s = await snap('inline')
  check('F-enter-commit', 'contract', 'LinkInput 編輯後按 Enter → 回連結狀態、onChange 一次、焦點在鉛筆;InlineEdit 按 Enter → 回檢視、onCommit 一次、焦點在檢視鈕(都不把編輯重開)',
    linkEnter.dialog && !linkEnter.input && linkEnter.url === 'https://acme.com/docs/x' && linkEnter.calls === 1 && linkEnter.active === 'BUTTON:編輯連結'
    && s.dialog && !s.editing && s.value === 'Q3 roadmap v2' && s.calls === 1 && s.active === 'BUTTON:編輯 標題', { linkEnter, inline: s })

  // ── E-inline-edit ──
  await openDialog(); await d.click('button[aria-label="編輯 標題"]')
  before = await snap('inline')
  needs(before.editing, 'InlineEdit 沒進編輯', before)
  steps = await escapeUntilClosed('inline')
  check('E-inline-edit', 'contract', 'Dialog 裡的 InlineEdit 進編輯 → 第一下 Esc 回檢視(焦點回檢視鈕)、對話框不關 → 第二下關;焦點從不落 body',
    steps.length === 2 && steps[0].dialog && !steps[0].editing && steps[0].active === 'BUTTON:編輯 標題' && !steps[1].dialog && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-inline-edit-late ──(BL-1080 同族:編輯中別人改了值)
  const lateInline = async (typed, undo = 0) => {
    await scene('inline'); await openDialog(); await d.click('button[aria-label="編輯 標題"]')
    if (typed) { await page.keyboard.press('End'); await d.type(typed) }
    await page.evaluate(() => window.__setInline('Q4 roadmap')); await d.settle()
    const text = await page.evaluate((sel) => document.querySelector(`${sel} input`)?.value, DIALOG)
    for (let i = 0; i < undo; i++) await page.keyboard.press('Backspace')
    await d.click('[data-inline]'); await d.settle()
    const after = await snap('inline')
    return [text, after.value, after.calls, after.editing]
  }
  const inlineLate = { idle: await lateInline(''), typing: await lateInline(' v2'), undone: await lateInline('x', 1) }
  check('E-inline-edit-late', 'contract', 'InlineEdit 編輯中別人改了值:沒在改 → 框裡換成新值、離開不送;正在改 → 字留著、離開送打完的那一份',
    JSON.stringify(inlineLate) === JSON.stringify({ idle: ['Q4 roadmap', 'Q4 roadmap', 0, false], typing: ['Q3 roadmap v2', 'Q3 roadmap v2', 1, false], undone: ['Q3 roadmapx', 'Q4 roadmap', 0, false] }), inlineLate)

  // ── E-table-cell-late ──(BL-1275:DataTable 的編輯格)
  const lateCell = async (col, typed, undo, leave) => {
    await scene('cell-late')
    const cellSel = `[role="row"][data-row-index="0"] > :nth-child(${['title', 'note', 'link', 'qty', 'status'].indexOf(col) + 1} of [role="cell"], [role="gridcell"])`
    if (col === 'link') await page.evaluate((sel) => document.querySelector(sel).querySelector('button').click(), cellSel)
    else await d.click(cellSel)
    await d.settle()
    if (typed) { await page.keyboard.press(col === 'status' ? typed : 'End'); if (col !== 'status') await d.type(typed) }
    await page.evaluate(() => window.__lateCell.change()); await d.settle()
    const text = await page.evaluate(() => document.activeElement?.value ?? null)
    if (undo) await page.keyboard.press('Backspace')
    if (leave) await page.keyboard.press(leave); else await d.click('[data-late-out]')
    await d.settle()
    return page.evaluate(([c, text]) => [text, window.__lateCell.row[c], window.__calls.cellLate ?? 0], [col, text])
  }
  const cellLate = {}
  for (const [col, enter] of [['title', 'Enter'], ['note', 'Control+Enter'], ['link', 'Enter'], ['qty', 'Enter']])
    cellLate[col] = [await lateCell(col, '', 0), await lateCell(col, '', 0, enter), await lateCell(col, '8', 0), await lateCell(col, '8', 1, enter)]
  cellLate.status = [await lateCell('status', '', 0, 'Tab'), await lateCell('status', 'ArrowDown', 0, 'Tab')].map((x) => x.slice(1))
  const lateWant = (old, now, typed) => [[String(now), now, 0], [String(now), now, 0], [`${old}8`, typed, 1], [`${old}8`, now, 0]]
  check('E-table-cell-late', 'contract', 'DataTable 編輯中別人改了同一格:沒在改 → 框裡換成新值、離開不送;正在改 → 字留著、離開送打完的;單選格沒動反白就按 Tab 不送',
    JSON.stringify(cellLate) === JSON.stringify({
      title: lateWant('Q3 roadmap', 'Q4 roadmap', 'Q3 roadmap8'), note: lateWant('Draft', 'Final', 'Draft8'), link: lateWant('https://a.example', 'https://b.example', 'https://a.example8'), qty: lateWant(5, 7, 58),
      status: [['done', 0], ['doing', 1]],
    }), cellLate)

  // ── E-table-cell-f2 ──(進去、改一下、再按一次 F2:回傳 [進得去, 還在編輯, 焦點, 送了幾次, 值])
  const f2Cell = async (sheet, col, keys) => {
    await scene(sheet ? 'cell-f2-sheet' : 'cell-f2')
    const cell = `[data-cell-id="r1:${col}"]`
    if (sheet) { await d.click(cell); await d.settle() } else await page.evaluate((sel) => document.querySelector(sel).focus(), cell)
    const state = () => page.evaluate((sel) => {
      const c = document.querySelector(sel), a = document.activeElement
      return [!!c.querySelector('input,textarea,[role="combobox"]') || !!document.querySelector('[data-radix-popper-content-wrapper]'), a === c ? '格' : a?.getAttribute('role') === 'grid' ? '表格' : `${a?.tagName} ${a?.getAttribute('role') ?? ''}`]
    }, cell)
    await page.keyboard.press('F2'); await d.settle()
    const [entered] = await state()
    for (const key of keys) await page.keyboard.press(key)
    await d.settle(); await page.keyboard.press('F2'); await d.settle()
    return [entered, ...(await state()), ...(await page.evaluate((c) => [window.__calls.cellF2 ?? 0, JSON.stringify(window.__f2Cell[c])], col))]
  }
  const F2_WANT = { title: [['End', '8'], 1, 'Q3 roadmap8'], note: [['End', '8'], 1, 'Draft8'], qty: [['End', '8'], 1, 58], cost: [['End', '8'], 1, 1008], status: [[], 0, 'todo'], tags: [['ArrowDown', 'Enter'], 1, ['todo', 'doing']], owner: [[], 0, { id: 'u1', name: 'Alice Wang' }], crew: [[], 0, [{ id: 'u1', name: 'Alice Wang' }]], due: [[], 0, '2026-03-12'], at: [[], 0, '09:30'] }
  const cellF2 = [], cellF2Wrong = []
  for (const sheet of [false, true]) for (const [col, [keys, calls, value]] of Object.entries(F2_WANT)) {
    const got = await f2Cell(sheet, col, keys); const want = [true, false, sheet ? '表格' : '格', calls, JSON.stringify(value)]
    ;(JSON.stringify(got) === JSON.stringify(want) ? cellF2 : cellF2Wrong).push(`${sheet ? '試算表 ' : ''}${col} ${got.join('、')}`)
  }
  // ── E-table-cell-time ──(每段回 [選了第一欄還在編輯, 收尾後還在編輯, 焦點, 送了幾次, 值])
  const timeCell = async (sheet, how, end, lag = 0) => {
    await page.evaluate((ms) => { window.__timeLag = ms }, lag)
    await scene(sheet ? 'cell-time-sheet' : 'cell-time')
    const cell = '[data-cell-id="r1:at"]'
    if (sheet) { await d.click(cell); await d.settle() } else await page.evaluate((sel) => document.querySelector(sel).focus(), cell)
    await page.keyboard.press('F2'); await d.settle()
    const editing = () => page.evaluate(() => [...document.querySelectorAll('[role="listbox"]')].length >= 2)
    needs(await editing(), '時間格沒有打開時、分兩欄')
    const first = async () => { await d.settle(); return editing() }
    let kept = null
    if (how === 'mouse') {
      const pick = (col, text) => page.evaluate(([c, t]) => [...document.querySelectorAll(`[role="listbox"][aria-label="${c}"] [role="option"]`)].find((o) => o.textContent.trim() === t)?.click(), [col, text])
      await pick('時', '02'); if (!lag) kept = await first(); await pick('分', '45'); await pick('上下午', '下午'); await d.settle()
    } else if (how === 'keys') {
      await page.keyboard.press('ArrowDown'); kept = await first()
      await page.keyboard.press('Tab'); await page.keyboard.press('ArrowDown'); await d.settle()
    }
    if (end === '確定') await page.evaluate(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper] button')].find((b) => b.textContent.trim() === '確定')?.click())
    else if (end === '外面') await d.click('[data-time-out]')
    else if (end === '走到確定') { for (let i = 0; i < 6 && !(await page.evaluate(() => document.activeElement?.textContent.trim() === '確定')); i += 1) await page.keyboard.press('Tab'); await page.keyboard.press('Enter') }
    else await page.keyboard.press(end)
    await d.settle(); if (lag) { await page.waitForTimeout(lag + 100); await d.settle() } // 固定等待:晚存的時間就是這一格要驗的條件,等滿它,每一筆都存回來了才讀值
    const where = await page.evaluate((sel) => { const c = document.querySelector(sel), a = document.activeElement; return a === c ? '格' : a?.getAttribute('role') === 'grid' ? '表格' : a === document.body ? 'body' : `${a?.tagName}` }, cell)
    return [kept, await editing(), where, ...(await page.evaluate(() => [window.__calls.cellTime ?? 0, window.__timeCell.at]))]
  }
  const timeGot = {}, timeWrong = {}
  for (const sheet of [false, true]) for (const [how, end, lag, want] of [
    ['keys', 'Escape', 0, [true, false, '*', 2, '10:31']], ['keys', 'F2', 0, [true, false, '*', 2, '10:31']], ['keys', '走到確定', 0, [true, false, '*', 2, '10:31']],
    ['mouse', '確定', 0, [true, false, '*', 3, '14:45']], ['mouse', '外面', 0, [true, false, null, 3, '14:45']], ['mouse', '確定', 200, [null, false, '*', 3, '14:45']],
    ['none', 'Escape', 0, [null, false, '*', 0, '09:30']],
  ]) {
    const got = await timeCell(sheet, how, end, lag); const name = `${sheet ? '試算表 ' : ''}${how} ${end}${lag ? ' 晚存' : ''}`
    const expected = want.map((x, i) => (i === 2 ? (x === '*' ? (sheet ? '表格' : '格') : got[2]) : x))
    ;(JSON.stringify(got) === JSON.stringify(expected) ? timeGot : timeWrong)[name] = got
  }
  check('E-table-cell-time', 'contract', 'DataTable 時間格:選了一欄繼續編輯、時與分都選得到,確定 / 點外面 / Esc / F2 才結束、焦點回那一格;沒選就離開不送;產品晚存也留最後選的(滑鼠與鍵盤 × 一般 / 試算表)', Object.keys(timeWrong).length === 0, Object.keys(timeWrong).length ? timeWrong : timeGot)
  // ── E-table-cell-format ──(每格回 [檢視的字, 編輯中欄位的字, 面板有幾欄可選的時間])
  const cellFormat = {}
  const panelTimes = () => page.evaluate(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper] [role="listbox"]')].map((l) => l.querySelectorAll('[role="option"]').length).join())
  for (const col of ['at', 'sec', 'due', 'plain', 'styled', 'clock', 'day', 'dayFull', 'zero']) {
    await scene('cell-format')
    const cell = `[data-cell-id="r1:${col}"]`
    const text = () => page.evaluate((sel) => document.querySelector(sel).textContent.trim(), cell)
    const view = await text()
    await page.evaluate((sel) => document.querySelector(sel).focus(), cell); await page.keyboard.press('F2'); await d.settle()
    cellFormat[col] = [view, await text(), await panelTimes()]
  }
  // 篩選面板:每一列的值寫什麼(列的順序 = FMT_FILTERS)
  await scene('filter-format')
  cellFormat.filter = await page.evaluate(() => [...document.querySelectorAll('[aria-label$="篩選值"]')].map((el) => (el.closest('[data-field-mode]') ?? el).textContent.trim()))
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="clock 篩選值"]')][0].click()); await d.settle()
  cellFormat.panel = await panelTimes()
  check('E-table-cell-format', 'contract', 'DataTable 欄位自己的時制(24 小時)與日期寫法(英文):點進編輯跟檢視同一種,時間面板也是 24 小時;含時間的日期欄,檢視與編輯都是日期加時間;篩選面板的值跟格子同一種寫法',
    JSON.stringify(cellFormat) === JSON.stringify({ at: ['14:30', '14:30', '24,60'], sec: ['下午2:30:45', '下午2:30:45', '12,60,60,2'], due: ['Mar 12, 2026', 'Mar 12, 2026', ''], plain: ['2026/07/08 下午2:30', '2026/07/08 下午2:30', '12,60,2'], styled: ['Jul 8, 2026, 2:30 PM', 'Jul 8, 2026, 2:30 PM', '12,60,2'], clock: ['2026/07/08 14:30', '2026/07/08 14:30', '24,60'], day: ['2026/07/08', '2026/07/08', '24,60'], dayFull: ['2026/07/08', '2026/07/08', '24,60'], zero: ['2026/07/08 00:00', '2026/07/08 00:00', '24,60'], filter: ['Mar 12, 2026', 'Mar 12, 2026Mar 14, 2026', '2026/07/08', '2026/07/08 下午2:30', 'Jul 8, 2026, 2:30 PM', '2026/07/08 14:30', '2026/07/08', '2026/07/08', '2026/07/08 14:302026/07/09 09:05'], panel: '24,60' }), cellFormat)
  check('E-table-cell-f2', 'contract', 'DataTable 編輯中再按一次 F2 = 結算、回到格導覽(十種格 × 一般 / 試算表):打的字送出、選過的留著、焦點回那一格', cellF2Wrong.length === 0, cellF2Wrong.length ? cellF2Wrong : cellF2)

  // ── E-link-late ──(BL-1080 同族:LinkInput)
  const lateLink = async (name, edit, typed, undo = 0) => {
    await scene(name); await openDialog()
    if (edit) { await d.click('button[aria-label="編輯連結"]'); await page.keyboard.press('End') } else await d.click(`${DIALOG} input`)
    if (typed) await d.type(typed)
    await page.evaluate(() => window.__setUrl('https://acme.com/new')); await d.settle()
    const text = await page.evaluate((sel) => document.querySelector(`${sel} input`)?.value ?? '連結', DIALOG)
    for (let i = 0; i < undo; i++) await page.keyboard.press('Backspace')
    await d.click('[data-plain-button]'); await d.settle()
    const after = await snap('link')
    return [text, after.url, !!after.input]
  }
  const linkLate = { blankTyping: await lateLink('linkEmpty', false, 'https://acme.com/mine'), typing: await lateLink('link', true, '/mine'), idle: await lateLink('link', true, ''), undone: await lateLink('link', true, 'x', 1) }
  const linkFull = 'https://acme.com/docs'
  check('E-link-late', 'contract', 'LinkInput 打字中產品換了網址:正在打 → 輸入框不被換成連結、字留著、離開送打完的那一份;沒在改、或改了又改回來 → 換成新值,不送舊的',
    JSON.stringify(linkLate) === JSON.stringify({ blankTyping: ['https://acme.com/mine', 'https://acme.com/mine', false], typing: [`${linkFull}/mine`, `${linkFull}/mine`, false], idle: ['https://acme.com/new', 'https://acme.com/new', false], undone: [`${linkFull}x`, 'https://acme.com/new', false] }), linkLate)
  })

  await part(async () => {
  // ── E-inline-edit-custom(自訂編輯控件 = Select,進編輯即開選單)──
  await scene('inlineSelect'); await openDialog()
  await d.click('#scene-dialog button[aria-label="編輯 狀態"]')
  await waitSel('[cmdk-item][data-value="done"]', 'InlineEdit 進編輯後 Select 選單沒開')
  // 選「已完成」:只改草稿(場景的 onChange 不提交)→ 選單收起、仍在編輯;再用 ↓ 打開選單(焦點在觸發欄位上)
  await d.click('[cmdk-item][data-value="done"]')
  const picked = await snap('inlineSel')
  needs(picked.editing && !picked.list && picked.draft?.includes('已完成') && picked.focusInEdit, '選了「已完成」後應仍在編輯、選單收起、焦點在編輯控件上', picked)
  await d.press('ArrowDown')
  await waitSel('[cmdk-item]', '觸發欄位按 ↓ 沒重開選單')
  before = await snap('inlineSel')
  needs(before.list && before.editing, '重開選單後狀態不對', before)
  steps = await escapeUntilClosed('inlineSel')
  check('E-inline-edit-custom', 'contract', 'Dialog 裡的 InlineEdit(renderEdit = Select,草稿改成「已完成」、選單開著)→ 第一下 Esc 只關選單、草稿不動、仍在編輯 → 第二下取消編輯(值不變、onCommit 0 次、焦點回檢視鈕)、對話框不關 → 第三下關;焦點從不落 body',
    steps.length === 3 && steps[0].dialog && !steps[0].list && steps[0].editing && !!steps[0].draft?.includes('已完成') && steps[0].calls === 0
    && steps[1].dialog && !steps[1].editing && steps[1].value === 'doing' && steps[1].calls === 0 && steps[1].active === 'BUTTON:編輯 狀態'
    && !steps[2].dialog && neverBody(steps), { picked, before, steps })
  })

  await part(async () => {
  // ── F-inline-edit-enter-focus(自訂編輯控件 = Select,不開選單;Select 沒有 autoFocus 參數)──
  await scene('inlineSelectClosed'); await openDialog()
  await d.click('#scene-dialog button[aria-label="編輯 狀態"]')
  const entered = await snap('inlineSel')
  needs(entered.editing && !entered.list, 'InlineEdit 沒進編輯(或選單不該開卻開了)', entered)
  steps = await escapeUntilClosed('inlineSel')
  check('F-inline-edit-enter-focus', 'contract', 'Dialog 裡的 InlineEdit(renderEdit = Select、不開選單)進編輯 → 焦點在編輯控件上 → 第一下 Esc 取消編輯、焦點回檢視鈕、對話框不關 → 第二下關;焦點從不落 body',
    entered.focusInEdit && steps.length === 2 && steps[0].dialog && !steps[0].editing && steps[0].calls === 0 && steps[0].active === 'BUTTON:編輯 狀態'
    && !steps[1].dialog && neverBody(steps), { entered, steps })
  })

  await part(async () => {
  // ── F-inline-edit-click-open(Calendar 詳情的「開始」欄:InlineEdit + DatePicker showTime;**滑鼠**點一下進編輯。2026-12-08 BL-353 起訖拆兩列前是時間欄的 DatePicker.Range)──
  // 有彈出層的控件進編輯 = 彈出層開好、焦點在裡面(inline-edit.spec.md「Focus 管理」;同 DataTable 格的一步打開)。
  // 2026-11-27 前 DatePicker.Range 沒有 defaultOpen:焦點只落在開始端(F-inline-edit-enter-focus 那條保護有效),日曆沒開,要再點一次(user 2026-11-27)
  // 詳情浮層要有真的版面才點得到(沒樣式時浮層被擠在視窗右緣、寬 16 高 6):這一列注入同一棵樹編出的 DS 樣式,量完拿掉(同下方 B-overflow 那段)
  const calStyle = await page.addStyleTag({ content: STYLE })
  await scene('calendarDetail')
  await d.click('[role=button][aria-label^="設計審查，"]')
  await waitSel('[data-calendar-event-detail][data-state="open"]', '點事件沒開詳情')
  await d.click('[data-calendar-detail-field="start"] button[aria-label="編輯 開始"]')
  const timeClicked = await snap('calDetail')
  needs(timeClicked.detail && timeClicked.editing, '點開始欄後詳情不在 / 沒進編輯', timeClicked)
  steps = await escapeUntilClosed('calDetail', 5, 'detail')
  check('F-inline-edit-click-open', 'contract', 'Calendar 詳情的開始欄(InlineEdit + DatePicker showTime)滑鼠點一下進編輯 → 日曆面板開好、焦點在面板裡;Esc 一下一層:關面板(仍在編輯、焦點回編輯控件)→ 取消編輯(焦點回檢視鈕、沒交回修改)→ 關詳情;焦點從不落 body',
    timeClicked.panel && timeClicked.focusInPanel && steps.length === 3
    && steps[0].detail && !steps[0].panel && steps[0].editing && steps[0].focusInEdit
    && steps[1].detail && !steps[1].editing && steps[1].active === 'BUTTON:編輯 開始' && steps[1].calls === 0
    && !steps[2].detail && neverBody(steps), { timeClicked, steps })
  await calStyle.evaluate((el) => el.remove())
  await d.settle()

  // ── E-inline-edit-custom-date(自訂編輯控件 = 可打字 DatePicker;焦點留在輸入框,Esc 冒泡經過編輯容器)──
  // 承重的是 handleCustomEditKeyDown 的兩道防線 —— Select 那兩列沒有一下 Esc 要它們擋(2026-11-25 審查者探針:拿掉兩道,37 列照綠)。
  // 兩道各守一段,所以這一列走兩段(2026-11-25 實測:只走「打了字」那段,拿掉「Radix 已用掉」照綠 —— 打了字時第一下由「就近的那一層」先擋下):
  //   (a) 打了字:輸入框自己宣告更內層 → 「就近的那一層」擋住編輯容器(拿掉 → 第二下同時還原草稿又取消編輯)
  //   (b) 沒打字:輸入框沒有宣告,就近的是編輯容器;日曆是 Radix 那一層 → 「Radix 已用掉」擋住編輯容器(拿掉 → 第一下同時關日曆又取消編輯)
  })

  await part(async () => {
  await scene('inlineDate'); await openDialog()
  const dateEntered = await enterDateEdit()
  await page.keyboard.press('End'); await d.type('9')
  const dateTyped = await snap('inlineDate')
  needs(dateTyped.calendar && dateTyped.draft === '2026/03/129', '點輸入框沒開日曆 / 打字沒進輸入框', dateTyped)
  const typedSteps = await escapeUntilClosed('inlineDate', 6)
  await openDialog()
  await enterDateEdit()
  const dateOpened = await snap('inlineDate')
  needs(dateOpened.calendar && dateOpened.draft === '2026/03/12', '點輸入框沒開日曆(沒打字那一段)', dateOpened)
  const cleanSteps = await escapeUntilClosed('inlineDate', 6)
  check('E-inline-edit-custom-date', 'contract', 'Dialog 裡的 InlineEdit(renderEdit = 可打字 DatePicker),點輸入框開日曆:(a) 打一個字 → 第一下 Esc 只關日曆(草稿不動、仍在編輯)→ 第二下還原草稿(仍在編輯)→ 第三下取消編輯(值不變、onCommit 0 次、焦點回檢視鈕)、對話框不關 → 第四下關;(b) 沒打字 → 第一下只關日曆(仍在編輯、焦點在輸入框)→ 第二下取消編輯 → 第三下關;焦點從不落 body',
    typedSteps.length === 4
    && typedSteps[0].dialog && !typedSteps[0].calendar && typedSteps[0].editing && typedSteps[0].draft === '2026/03/129'
    && typedSteps[1].dialog && typedSteps[1].editing && typedSteps[1].draft === '2026/03/12'
    && typedSteps[2].dialog && !typedSteps[2].editing && typedSteps[2].value === '2026-03-12' && typedSteps[2].calls === 0 && typedSteps[2].active === 'BUTTON:編輯 截止日'
    && !typedSteps[3].dialog && neverBody(typedSteps)
    && cleanSteps.length === 3
    && cleanSteps[0].dialog && !cleanSteps[0].calendar && cleanSteps[0].editing && cleanSteps[0].focusInEdit
    && cleanSteps[1].dialog && !cleanSteps[1].editing && cleanSteps[1].value === '2026-03-12' && cleanSteps[1].calls === 0 && cleanSteps[1].active === 'BUTTON:編輯 截止日'
    && !cleanSteps[2].dialog && neverBody(cleanSteps), { dateEntered, dateTyped, typedSteps, dateOpened, cleanSteps })
  })

  await part(async () => {
  // ── E-link-typed / F-link-enter-stay ──
  await scene('linkEmpty'); await openDialog()
  await d.click('#scene-dialog input[type=url]'); await d.type('acme')
  steps = await escapeUntilClosed('link')
  check('E-link-typed', 'contract', 'Dialog 裡沒有值的 LinkInput 打了字 → 第一下 Esc 丟掉草稿、焦點留在輸入框、對話框不關 → 第二下關',
    steps.length === 2 && steps[0].dialog && steps[0].inputValue === '' && steps[0].active.startsWith('INPUT') && !steps[1].dialog && neverBody(steps), steps)
  await openDialog(); await d.click('#scene-dialog input[type=url]'); await d.type('acme'); await d.press('Enter')
  const invalidEnter = await snap('link')
  // 「清空按 Enter」從一個本來就有值的 LinkInput 起手(重掛場景),不靠「合法網址 Enter 回連結狀態」當前置 ——
  // 那正是 F-enter-commit 量的東西;它被突變弄壞時(Enter 把編輯重開)不該把這一列變成儀器失效
  await scene('link'); await openDialog()
  await d.click('button[aria-label="編輯連結"]'); await d.clearFocused(); await d.press('Enter')
  const clearedEnter = await snap('link')
  check('F-link-enter-stay', 'contract', "LinkInput 打了不合法網址按 Enter → 留在輸入框、紅框、焦點在輸入框;清空按 Enter → onChange('')、輸入框仍在、焦點仍在輸入框(修前兩種都掉到 body)",
    invalidEnter.dialog && invalidEnter.input && invalidEnter.invalid && invalidEnter.active.startsWith('INPUT')
    && clearedEnter.dialog && clearedEnter.input && clearedEnter.url === '' && clearedEnter.active.startsWith('INPUT'), { invalidEnter, clearedEnter })
  })

  await part(async () => {
  // ── F-link-enter-next ──(Enter 之後再點一次輸入框:Enter 把焦點弄丟是 F-link-enter-stay 量的,不該連帶紅這一列)
  await scene('linkPage')
  const pageLink = () => page.evaluate(() => {
    const input = document.querySelector('main input[type=url]')
    return { input: !!input, invalid: input?.getAttribute('aria-invalid') === 'true', url: document.querySelector('[data-url]')?.textContent, active: window.__describe(document.activeElement) }
  })
  await d.click('button[aria-label="編輯連結"]'); await d.clearFocused(); await d.type('foo bar'); await d.press('Enter')
  const enterInvalid = await pageLink()
  needs(enterInvalid.input && enterInvalid.invalid, 'LinkInput 打錯按 Enter 沒有留在編輯並變紅', enterInvalid)
  await d.click('main input[type=url]'); await d.clearFocused(); await d.type('acme.com'); await d.click('input[aria-label="備註"]')
  const afterEnter = await pageLink()
  await d.click('button[aria-label="編輯連結"]'); await d.clearFocused(); await d.type('foo bar'); await d.press('Enter')
  await d.click('main input[type=url]'); await d.clearFocused(); await d.type('acme.com/b'); await d.click('main [data-url]')
  const afterEnterBlank = await pageLink()
  check('F-link-enter-next', 'contract', 'LinkInput 打了不合法網址按 Enter,改成 acme.com 後用滑鼠點「備註」→ 提交、焦點在備註;同樣步驟改點頁面上的字 → 提交、焦點不跳到鉛筆(修前都被搶回鉛筆)',
    !afterEnter.input && afterEnter.url === 'https://acme.com' && afterEnter.active === 'INPUT:備註'
    && !afterEnterBlank.input && afterEnterBlank.url === 'https://acme.com/b' && afterEnterBlank.active === 'BODY', { enterInvalid, afterEnter, afterEnterBlank })
  })

  await part(async () => {
  // ── F-edit-next ──(各改一次,每次都用滑鼠點「備註」)
  await scene('editNext'); await openDialog()
  const nextLandings = []
  for (const [open, text] of [['button[aria-label="編輯連結"]', 'acme.com/a'], ['input[aria-label="合約網址"]', 'acme.com/b'], ['button[aria-label="編輯 標題"]', '第四季報價']]) {
    await d.click(open); await d.clearFocused(); await d.type(text); await d.click('input[aria-label="備註"]')
    nextLandings.push(await page.evaluate(() => ({ active: window.__describe(document.activeElement), values: document.querySelector('[data-edit-values]').textContent, editing: !!document.querySelector('#scene-dialog input[type=url]:not([aria-label="合約網址"]),[role=dialog] [data-editing="true"]') })))
  }
  check('F-edit-next', 'contract', 'Dialog 裡 LinkInput(改既有值 / 原本是空的)、InlineEdit 改完用滑鼠點「備註」→ 值提交、回到檢視、焦點在備註(修前落到對話框外殼)',
    nextLandings.every((r) => r.active === 'INPUT:備註' && !r.editing) && nextLandings[2].values === 'https://acme.com/a|https://acme.com/b|第四季報價', nextLandings)
  })

  await part(async () => {
  // ── F-end-action / F-end-action-keep ──(鍵盤:焦點放到那顆上按 Enter)
  await scene('endAction'); await openDialog()
  const pressEndAction = async (label) => {
    await d.focus(`button[aria-label="${label}"]`)
    needs((await snap()).active === `BUTTON:${label}`, `焦點沒放到「${label}」`, await snap())
    await d.press('Enter')
    return { active: (await snap()).active, still: await page.evaluate((l) => !!document.querySelector(`button[aria-label="${l}"]`), label) }
  }
  const cleared = [await pressEndAction('清除搜尋'), await pressEndAction('清除單價'), await pressEndAction('清除尋找')]
  check('F-end-action', 'contract', 'Input / NumberInput 的清除 ×(有值才有)、一排三顆的清除(後面還有上一筆 / 下一筆)鍵盤按下後消失 → 焦點回各自的輸入框(修前掉到 body)',
    cleared.every((r) => !r.still) && cleared.map((r) => r.active).join() === 'INPUT:搜尋,INPUT:單價,INPUT:尋找', cleared)
  const toggled = await pressEndAction('顯示密碼')
  const moved = await pressEndAction('清空並跳到備註')
  check('F-end-action-keep', 'contract', '按了只換名字的那顆(顯示密碼 → 隱藏密碼)焦點留在它身上;使用端按下時自己把焦點移到備註、按鈕隨後消失 → 焦點留在備註',
    toggled.active === 'BUTTON:隱藏密碼' && !moved.still && moved.active === 'INPUT:備註', { toggled, moved })
  })

  await part(async () => {
  // ── E-datepicker-draft ──
  await scene('date'); await openDialog()
  await d.click('#scene-dialog input[role=combobox]')
  await page.keyboard.press('End'); await d.type('9')
  before = await snap('date')
  needs(before.calendar, '點可打字欄位沒開日曆', before)
  steps = await escapeUntilClosed('date')
  check('E-datepicker-draft', 'contract', 'Dialog 裡可打字的 DatePicker:日曆開著且草稿改過 → 第一下 Esc 只關日曆、草稿不動 → 第二下還原草稿、對話框不關 → 第三下關',
    steps.length === 3 && steps[0].dialog && !steps[0].calendar && steps[0].draft === '2026/03/129' && steps[1].dialog && steps[1].draft === '2026/03/12' && !steps[2].dialog && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-datatable-cursor ──
  await scene('table'); await openDialog()
  await d.click('#scene-dialog [role="gridcell"]')
  before = await snap('table')
  needs(before.cursor, '點格沒有格游標', before)
  steps = await escapeUntilClosed('table')
  check('E-datatable-cursor', 'contract', 'Dialog 裡試算表模式的 DataTable 有格游標 → 第一下 Esc 清游標、焦點留在表格、對話框不關 → 第二下關',
    steps.length === 2 && steps[0].dialog && !steps[0].cursor && !lost(steps[0].active) && !steps[1].dialog && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-drag-table ──
  await scene('tableDrag'); await openDialog()
  await d.click('#scene-dialog [role="gridcell"]')
  await d.focus('#scene-dialog [role="columnheader"][aria-roledescription]')
  await d.press(' ')
  before = await snap('table')
  needs(/已提起|移到/.test(before.live), '表頭按空白鍵沒提起欄位', before)
  await d.press('Escape')
  // 格游標框只在焦點在格線區裡時才畫(data-table.spec.md「焦點離開格線區時格游標框收起」):焦點還在表頭,先把焦點放回表格根再讀游標還在不在。
  // 對話框已經被這一下關掉(修前的行為)→ 表格不在了,直接讀快照讓這一列紅,不把它變成儀器失效
  if (await page.$('#scene-dialog[data-state="open"] [role="grid"]')) await d.focus('#scene-dialog [role="grid"]')
  s = await snap('table')
  check('E-drag-table', 'contract', 'Dialog 裡有格游標的 DataTable:表頭按空白鍵提起欄位 → Esc 只取消拖曳(播報「已取消」),格游標還在、對話框不關、焦點不落 body',
    s.dialog && s.cursor && /已取消/.test(s.live) && !lost(s.active), s)

  // ── E-drag-table-handle(列首把手;滑鼠拖曳)──
  const rowDragRuns = {}
  for (const focusMoves of [true, false]) {
    await scene('tableRowDrag'); await openDialog()
    // 點按鈕不移焦點的瀏覽器:焦點落在外面最近的可聚焦祖先 = 對話框本身
    if (!focusMoves) await page.evaluate(() => { document.querySelector('#scene-dialog').focus(); window.__keepFocusOnPress = (event) => event.preventDefault(); document.addEventListener('mousedown', window.__keepFocusOnPress, true) })
    try {
      const row = await page.locator('#scene-dialog [role="row"][data-row-index="0"]').first().boundingBox()
      needs(row, '找不到第一列')
      await page.mouse.move(row.x + 60, row.y + row.height / 2); await d.settle()
      const grip = await page.locator('[data-row-drag-handle]').first().boundingBox()
      needs(grip && grip.width > 0, '滑到列上沒有把手', grip)
      const [x, y] = [grip.x + 6, grip.y + grip.height / 2]
      await page.mouse.move(x, y); await page.mouse.down()
      for (let i = 1; i <= 6; i += 1) await page.mouse.move(x + 4, y + i * 5)
      await d.settle()
      before = await snap('rowDrag')
      needs(/已提起|移到/.test(before.live), '滑鼠拖把手沒提起那一列', before)
      rowDragRuns[focusMoves ? '焦點會移' : '焦點不移'] = { order: before.order, onHandle: before.onHandle, ring: before.ring, steps: await escapeUntilClosed('rowDrag') }
    } finally {
      await page.mouse.up()
      if (!focusMoves) await page.evaluate(() => { document.removeEventListener('mousedown', window.__keepFocusOnPress, true) })
    }
  }
  check('E-drag-table-handle', 'contract', 'Dialog 裡的 DataTable:滑鼠按住列首把手拖到一半 → 第一下 Esc 只取消拖曳(播報「已取消」、列順序不變)、對話框不關 → 第二下關(按鈕會不會移焦點各一次);焦點在把手上、不畫鍵盤焦點框',
    Object.values(rowDragRuns).every(({ order, onHandle, ring, steps: st }) => onHandle && !ring && st.length === 2 && st[0].dialog && /已取消/.test(st[0].live) && st[0].order === order && !lost(st[0].active) && !st[1].dialog && neverBody(st)), rowDragRuns)

  // ── S-table-twin-scroll ──
  await scene('tableTwin')
  const twinRow = await page.locator('[data-twin="right"] [role="row"][data-row-index="1"]').first().boundingBox()
  needs(twinRow, '找不到第二張表的列')
  await page.mouse.move(twinRow.x + 60, twinRow.y + twinRow.height / 2); await d.settle()
  const twinGrips = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-twin="right"] [data-row-drag-handle]')).filter((el) => el.style.pointerEvents === 'auto').length)
  const twinBefore = await twinGrips()
  needs(twinBefore === 1, '滑到第二張表的列上沒有把手', { twinBefore })
  await page.evaluate(() => { document.querySelector('[data-twin="left"] [data-datatable-hscroll]').dispatchEvent(new Event('scroll')) }); await d.settle()
  const twinOther = await twinGrips()
  await page.evaluate(() => { document.querySelector('[data-twin="right"] [data-datatable-hscroll]').dispatchEvent(new Event('scroll')) }); await d.settle()
  const twinOwn = await twinGrips()
  check('S-table-twin-scroll', 'contract', '同一頁兩張可拖列的表:滑鼠停在第二張的列上,第一張捲動 → 第二張的把手還在;第二張自己捲動 → 收起',
    twinOther === 1 && twinOwn === 0, { twinOther, twinOwn })

  // ── E-datatable-cell-widget(試算表模式連結格 / 開關格的格內模式;2026-10-13 待辦總帳 Q3c)──
  // 兩種格各走一次:點 SKU 格放上游標 → 方向鍵走到該格(鍵盤路徑,不點格 —— 點連結格的網址文字會開連結)→ Enter 進格內 → 連按 Esc。
  // 「Enter 焦點進到格裡的控件」本身是契約(Q3c),寫進判定而不是前置條件:修前按了沒反應,這一列應讀成紅、不是儀器失效。
  const widgetRuns = {}
  for (const [col, hops] of [['link', 1], ['ok', 2]]) {
    await scene('tableLink'); await openDialog()
    await d.click(`${DIALOG} [data-cell-id="r1:sku"]`)
    for (let i = 0; i < hops; i += 1) await d.press('ArrowRight')
    before = await snap('table')
    needs(before.cursorId === `r1:${col}`, `方向鍵沒把格游標移到 ${col} 格`, before)
    await d.press('Enter')
    const entered = await snap('table')
    widgetRuns[col] = { entered, steps: await escapeUntilClosed('table') }
  }
  const widgetOk = ({ entered, steps: st }, col) => entered.dialog && entered.focusCell === `r1:${col}` && /^(A|BUTTON)/.test(entered.active)
    && st.length === 3 && st[0].dialog && st[0].cursorId === `r1:${col}` && st[0].focusCell == null
    && st[1].dialog && !st[1].cursor && !st[2].dialog && neverBody(st)
  check('E-datatable-cell-widget', 'contract', 'Dialog 裡試算表 DataTable:格游標在連結格 / 開關格按 Enter → 焦點進到格裡的連結 / 勾選框 → 第一下 Esc 回格導覽(游標停在原格、焦點離開格內、對話框不關)→ 第二下清游標 → 第三下關;焦點從不落 body(兩種格各一次)',
    widgetOk(widgetRuns.link, 'link') && widgetOk(widgetRuns.ok, 'ok'), widgetRuns)

  // ── F-datatable-edit-in-dialog(2026-11-27,workspace H 組 H16;data-table.spec.md 鍵盤段「兩種模式的『焦點掉了』都含浮層外框接住的那種」)──
  // 對話框裡可編輯的 DataTable:編輯器卸載後焦點要回到那一格(一般模式)或表格根、格游標停在那一格(試算表模式),不停在對話框外框。
  // 一般模式:文字格 Enter 進編輯 → Esc;文字格 Enter → 打字 → Enter 結算;select 格 Enter 開選單 → ↓ → Enter 選值。
  // 試算表模式:點文字格放游標 → Enter 進編輯 → Esc;→ Enter → 打字 → Enter;select 格(→ 移過去)Enter → ↓ → Enter 選值。
  // 修前(2026-11-27 一次性探針在修前樹實跑):一般模式 Esc / Enter 結算 / 選值、試算表 Esc / Enter 結算,焦點全部停在對話框外框
  // (只認 body 的判準在浮層裡永遠不接手);本列另以 --root=<修前樹> 實跑當天然對照組。
  // 「進得了編輯」是儀器前置(needs):進不了 = 量不到要守的事,不是通過。
  // 六段各自重開場景(上一段若被突變弄得對話框關掉,下一段照樣量得到,不讓一段的失敗變成整列儀器失效)
  const editRuns = {}
  const editRun = async (key, sceneName, cell, place, act) => {
    await scene(sceneName); await openDialog()
    if (place === 'click') await d.click(`${DIALOG} [data-cell-id="${cell}"]`)
    else await d.focus(`${DIALOG} [data-cell-id="${cell}"]`)
    await d.press('Enter')
    const entered = await snap('tableEdit')
    needs(entered.editing, `${key}:Enter 沒進編輯`, entered)
    await act()
    editRuns[key] = await snap('tableEdit')
  }
  const typeAndEnter = async () => { await page.keyboard.type('(急)'); await d.settle(); await d.press('Enter') }
  const pickNext = async () => { await d.press('ArrowDown'); await d.press('Enter') }
  await editRun('plainTextEsc', 'tableEdit', 'r1:title', 'focus', () => d.press('Escape'))
  await editRun('plainTextEnter', 'tableEdit', 'r1:title', 'focus', typeAndEnter)
  await editRun('plainSelectPick', 'tableEdit', 'r1:status', 'focus', pickNext)
  await editRun('sheetTextEsc', 'tableEditSheet', 'r1:title', 'click', () => d.press('Escape'))
  await editRun('sheetTextEnter', 'tableEditSheet', 'r1:title', 'click', typeAndEnter)
  await editRun('sheetSelectPick', 'tableEditSheet', 'r1:status', 'click', pickNext)
  const plainOk = (s, cell, calls) => s.dialog && !s.editing && s.focusCell === cell && !lost(s.active) && s.calls === calls
  const sheetOk = (s, cell, calls) => s.dialog && !s.editing && s.onGrid && s.cursorId === cell && !lost(s.active) && s.calls === calls
  check('F-datatable-edit-in-dialog', 'contract', 'Dialog 裡可編輯的 DataTable:編輯結束(Esc 不寫回 / Enter 結算 / 選單選值,後兩者各寫回一次)後焦點回到那一格(一般模式)或表格根、格游標停在那一格(試算表模式),不停在對話框外框、不落 body、對話框不關',
    plainOk(editRuns.plainTextEsc, 'r1:title', 0) && plainOk(editRuns.plainTextEnter, 'r1:title', 1) && plainOk(editRuns.plainSelectPick, 'r1:status', 1)
      && sheetOk(editRuns.sheetTextEsc, 'r1:title', 0) && sheetOk(editRuns.sheetTextEnter, 'r1:title', 1) && sheetOk(editRuns.sheetSelectPick, 'r1:status', 1), editRuns)

  // ── F-datatable-person-landing(2026-12-24;data-table.spec.md 鍵盤段「編輯結束後焦點」)── 人員格收起名單後,格裡重新畫出來的大頭貼不接焦點、名片不自己打開
  const personRuns = {}
  for (const sheet of [false, true]) for (const [col, how] of [['owner', 'Escape'], ['owner', 'pick'], ['crew', 'Escape'], ['owner', 'mouse']]) {
    const key = `${sheet ? 'sheet' : 'plain'}:${col}:${how}`, cell = `r1:${col}`
    await scene(sheet ? 'tablePeopleSheet' : 'tablePeople'); await openDialog()
    if (sheet || how === 'mouse') await d.click(`${DIALOG} [data-cell-id="${cell}"]`); else await d.focus(`${DIALOG} [data-cell-id="${cell}"]`)
    if (sheet || how !== 'mouse') await d.press('Enter')
    needs((await snap('tableEdit')).editing, `${key}:沒進編輯`)
    // 這一列只量收起之後:滑鼠留在格子上會停在頭像上,慢的機器等得到名片打開,第一下 Esc 就只關名片(減速 6 倍時 sheet:owner:Escape 因此誤紅)
    await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1); await d.settle()
    if (how === 'Escape') await d.press('Escape')
    else if (how === 'pick') await pickNext()
    else await d.click('[role="option"]:not([aria-selected="true"])')
    await d.settle(); await d.focusStable()
    const s = await snap('tableEdit')
    personRuns[key] = s.dialog && !s.editing && s.floating === 0 && (sheet ? s.onGrid && s.cursorId === cell : s.onCell === cell) ? true : s
  }
  check('F-datatable-person-landing', 'contract', '人員欄、多人欄就地編輯收起名單(Esc / 鍵盤選 / 滑鼠選)→ 焦點回那一格(一般模式)或表格根、格游標停在那一格(試算表模式);不停在格裡的大頭貼、名片不自己打開',
    Object.values(personRuns).every((v) => v === true), personRuns)
  })

  await part(STYLED, async () => {
  // ── F-datatable-person-card-still(people-picker.spec.md「互動」列「點頭像 = 點欄位:關著就打開清單……名片不出來」)──
  // 點大頭貼進編輯、滑鼠留在原地:格子換成欄位裡新的那一顆大頭貼,滑鼠沒動也收得到滑入。等到排隊中的計時器(名片的開啟延遲)跑完才看,不靠固定秒數。
  // 對照那一半:同一顆大頭貼上滑鼠離開再滑回來 → 名片照出(「滑過頭像……停一下出名片」),證明等得夠久、這裡真的有名片。要真的 DS 樣式:沒有樣式時大頭貼不在原位
  await installPendingTimerLedger(page, { currentDocument: true })
  const waitTimers = async () => {
    const r = await settleAfterInteraction(page, { capMs: WAIT_CAP_MS, pendingTimers: true })
    needs(r.ok, '排隊中的計時器等不到跑完', r)
    await d.focusStable()
  }
  const layers = () => page.evaluate(() => {
    const open = [...document.querySelectorAll('[data-radix-popper-content-wrapper]')]
    return { list: open.filter((w) => w.querySelector('[role="listbox"]')).length, card: open.filter((w) => /傳訊息/.test(w.textContent)).length }
  })
  const stillRuns = {}
  for (const sheet of [false, true]) for (const col of ['owner', 'crew', 'crew:nudge']) {
    const [column, nudge] = col.split(':')
    const key = `${sheet ? 'sheet' : 'plain'}:${col}`, avatar = `${DIALOG} [data-cell-id="r1:${column}"] [data-avatar-size]`
    await scene(sheet ? 'tablePeopleSheet' : 'tablePeople'); await openDialog()
    await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1)
    const box = await page.locator(avatar).first().boundingBox()
    needs(box, `${key}:格子裡沒有大頭貼`, box)
    const at = [box.x + box.width / 2, box.y + box.height / 2]
    // nudge:真人點一下手會抖 —— 按著時抖 1px,放開後馬上再抖 1px(一起送出、不等回應:要趕在瀏覽器補那一次滑入之前)
    await page.mouse.move(...at); await page.mouse.down()
    if (nudge) await page.mouse.move(at[0] + 1, at[1] + 1)
    await Promise.all([page.mouse.up(), nudge && page.mouse.move(...at)]); await d.settle()
    if (sheet) await d.press('Enter')
    needs((await snap('tableEdit')).editing, `${key}:沒進編輯`)
    await waitTimers()
    const resting = await layers()
    await d.press('Escape')
    const afterEsc = { ...await layers(), editing: (await snap('tableEdit')).editing }
    stillRuns[key] = { resting, afterEsc }
  }
  // 本來就在、被名單蓋住的那一顆:滑鼠點選項,名單收掉,第三列的大頭貼露到滑鼠底下
  await scene('tablePeople'); await openDialog()
  await d.click(`${DIALOG} [data-cell-id="r1:owner"]`); await waitSel('[role="option"]', '人員欄的名單沒開')
  const under = await page.locator(`${DIALOG} [data-cell-id="r3:owner"] [data-avatar-size]`).first().boundingBox()
  needs(under, '第三列沒有大頭貼', under)
  const spot = [under.x + under.width / 2, under.y + under.height / 2]
  const covering = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role="option"]')?.getAttribute('aria-selected') ?? null, spot)
  needs(covering === 'false', '蓋住第三列大頭貼的不是還沒選的選項', covering)
  await page.mouse.move(...spot, { steps: 4 }); await page.mouse.down(); await Promise.all([page.mouse.up(), page.mouse.move(spot[0] + 1, spot[1])]); await d.settle(); await waitTimers()
  const exposed = await layers()
  // 對照那一半:多人欄進編輯後,滑鼠離開再滑回大頭貼
  await scene('tablePeople'); await openDialog()
  await d.focus(`${DIALOG} [data-cell-id="r1:crew"]`); await d.press('Enter')
  await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1); await waitTimers()
  const chip = await page.locator(`${DIALOG} [data-cell-id="r1:crew"] [data-avatar-size]`).first().boundingBox()
  needs(chip, '編輯中的多人欄沒有大頭貼', chip)
  await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2, { steps: 4 }); await waitTimers()
  const hovered = await layers()
  await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1)
  check('F-datatable-person-card-still', 'contract', '人員欄、多人欄:點大頭貼進編輯、滑鼠停著不動 → 只有名單開著,名片不自己打開,一下 Esc 就結束編輯;滑鼠離開再滑回大頭貼 → 名片照出',
    Object.values(stillRuns).every((r) => r.resting.list === 1 && r.resting.card === 0 && r.afterEsc.list === 0 && r.afterEsc.card === 0 && !r.afterEsc.editing) && exposed.list === 0 && exposed.card === 0 && hovered.card === 1, { ...stillRuns, exposed, hovered })
  // ── F-datatable-person-card-back(people-picker.spec.md「互動」列「滑過……頭像」「按住頭像超過同一段延遲才出名片」)──
  const editCrew = async (press) => {
    await scene('tablePeople'); await openDialog(); await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1)
    const box = await page.locator(`${DIALOG} [data-cell-id="r1:crew"] [data-avatar-size]`).first().boundingBox()
    needs(box, '多人欄沒有大頭貼', box)
    const at = [box.x + box.width / 2, box.y + box.height / 2]
    await press(at); await d.settle(); needs((await snap('tableEdit')).editing, '多人欄沒進編輯'); await waitTimers()
    return at
  }
  const face = await editCrew((at) => page.mouse.click(...at))
  const remove = await page.locator(`${DIALOG} [data-cell-id="r1:crew"] [data-collection-remove]`).first().boundingBox()
  needs(remove, '大頭貼上沒有 ×', remove)
  await page.mouse.move(remove.x + remove.width / 2, remove.y + remove.height / 2); await waitTimers()
  const onRemove = await layers()
  await page.mouse.move(...face); await waitTimers()
  const fromRemove = await layers()
  const finger = await page.context().newCDPSession(page)
  await finger.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  const down = ([x, y]) => finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  const up = () => finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const tapped = await editCrew(async (at) => { await down(at); await up() })
  await down(tapped); await waitTimers()
  const held = await layers()
  await up(); await finger.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await finger.detach()
  await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1)
  check('F-datatable-person-card-back', 'contract', '編輯中的大頭貼:滑鼠移到疊在它上面的 × 再移回來 → 名片照出;手指點一下進編輯、再按住 → 名片照出',
    onRemove.card === 0 && fromRemove.card === 1 && held.card === 1, { onRemove, fromRemove, held })
  })

  await part(async () => {
  // ── E-calendar-tile ──
  await scene('calendar'); await openDialog()
  // 從長條的第 2 天(3/13)進格:長條的 DOM 在 3/12 那格,出格要回進格那一天 3/13(2026-11-25;之前回 DOM 所在的 3/12)
  await d.focus('#scene-dialog [data-calendar-day="2026-03-13"]')
  await d.press('F2')
  before = await snap('cal')
  needs(before.tile, 'F2 沒進格內', before)
  steps = await escapeUntilClosed('cal')
  check('E-calendar-tile', 'contract', 'Dialog 裡的 Calendar:從長條的第 2 天 F2 進格內(焦點在事件方塊)→ 第一下 Esc 出格回進格那一天的日期鈕、對話框不關 → 第二下關',
    steps.length === 2 && steps[0].dialog && steps[0].day && steps[0].dayIso === '2026-03-13' && !steps[1].dialog && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-drag(排序面板 in Popover)──
  await scene('drag'); await d.click('[data-open]')
  await waitSel('#scene-popover[data-state="open"]', '排序面板沒開')
  await d.focus('#scene-popover button[aria-label="拖曳重排"]')
  await d.press(' ')
  before = await snap('drag')
  needs(/已提起|移到/.test(before.live), '把手按空白鍵沒提起', before)
  await d.press('ArrowDown')
  steps = await escapeUntilClosed('drag', 5, 'popover')
  check('E-drag', 'contract', 'Popover 裡的排序面板:把手按空白鍵提起 → ↓ → 第一下 Esc 只取消拖曳(播報「已取消」)、面板不關 → 第二下關面板',
    steps.length === 2 && steps[0].popover && /已取消/.test(steps[0].live) && steps[0].handles === 2 && !steps[1].popover && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-drag-pointer(排序面板 in Popover;焦點在清單外 + 指標拖曳)──
  // 浮層守門從**焦點**往上找 Esc 層。指標拖曳時焦點可能還停在面板裡清單外的控件上(Safari / macOS Firefox 點按鈕不移焦點;
  // 這裡在捕獲階段擋掉 mousedown 的預設動作來模擬),層只掛在清單上就找不到,整個面板被關掉 —— 2026-12-04 BL-078 一度如此,E-drag(焦點在把手)照樣綠。
  await scene('drag'); await d.click('[data-open]')
  await waitSel('#scene-popover[data-state="open"]', '排序面板沒開')
  await d.focus('#scene-popover button:has-text("加排序")')
  await page.evaluate(() => { window.__keepFocusOnPress = (event) => event.preventDefault(); document.addEventListener('mousedown', window.__keepFocusOnPress, true) })
  try {
    const box = await page.locator('#scene-popover button[aria-label="拖曳重排"]').first().boundingBox()
    needs(box && box.width > 0 && box.height > 0, '拖曳把手沒有尺寸', box)
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    // 指標感測器要移 8px 才啟動:分 6 步往下 30px
    for (let i = 1; i <= 6; i += 1) await page.mouse.move(x, y + i * 5)
    await d.settle()
    before = await snap('drag')
    needs(/已提起|移到/.test(before.live) && before.addFocused, '指標拖曳沒開始,或焦點離開了「加排序」(模擬「點按鈕不移焦點」失效)', before)
    steps = await escapeUntilClosed('drag', 5, 'popover')
  } finally {
    await page.mouse.up()
    await page.evaluate(() => { document.removeEventListener('mousedown', window.__keepFocusOnPress, true) })
  }
  check('E-drag-pointer', 'contract', 'Popover 裡的排序面板:焦點留在清單外的「加排序」(點按鈕不移焦點)時指標拖曳 → 第一下 Esc 只取消拖曳(播報「已取消」)、面板不關、焦點不動 → 第二下關面板',
    steps.length === 2 && steps[0].popover && /已取消/.test(steps[0].live) && steps[0].addFocused && !steps[1].popover && neverBody(steps), steps)
  })

  await part(async () => {
  // ── E-combobox-popup / E-combobox ──
  await scene('combo'); await openDialog()
  // 用鍵盤開清單:harness 沒有版面 CSS,觸發區的正中央可能剛好是 Tag 的 ×,用滑鼠點會把值移掉
  await d.focus('#scene-dialog [role="combobox"]'); await d.press('ArrowDown')
  await waitSel('[cmdk-item]', 'Combobox 清單沒開')
  await page.click('[cmdk-item][data-value="b"]'); await d.settle(); await d.focusStable()
  before = await snap('combo')
  needs(before.tags === 'a,b' && before.listbox, '挑 Beta 後狀態不對(清單應仍開著、值 a,b)', before)
  await d.press('Escape')
  s = await snap('combo')
  check('E-combobox-popup', 'contract', 'Dialog 裡值改過的 Combobox 清單開著按 Esc → 只關清單、值不動、對話框不關',
    s.dialog && !s.listbox && s.tags === 'a,b' && !lost(s.active), s)
  steps = await escapeUntilClosed('combo')
  check('E-combobox', 'contract', '接上題:清單關著按 Esc → 值回復成 a、對話框不關 → 下一下關;焦點從不落 body',
    steps.length === 2 && steps[0].dialog && steps[0].tags === 'a' && !steps[1].dialog && neverBody(steps), steps)

  // ── B-popup(四個控件)──
  const parts = {}
  // 用鍵盤開彈出層(harness 沒有版面 CSS,觸發區正中央可能是隱藏的表單鏡像輸入框);
  // DatePicker / TimePicker 的觸發區用滑鼠開:修前 `{...props}` 排在觸發區自己的 onKeyDown 後面,consumer 的鍵盤 handler 把 Enter / ↓ 開面板蓋掉,
  // 鍵盤在基準樹上開不了 → 對照組會變成儀器失效而不是紅(先聚焦再按,blur 一樣會發生,量的性質不變)
  const popupPart = async (label, selector, popupSel, openKey = 'ArrowDown', sceneName = 'popup') => {
    await scene(sceneName)
    await d.focus(selector)
    if (openKey === 'click') await d.click(selector); else await d.press(openKey)
    await waitSel(popupSel, `${label} 的彈出層沒開`)
    const open = await snap('err')
    await d.press('Escape')
    const closed = await snap('err')
    await d.press('Tab')
    const left = await snap('err')
    parts[label] = { whileOpen: open.errors, afterEsc: closed.errors, afterTab: left.errors }
    return open.errors.length === 0 && closed.errors.length === 0 && left.errors.length === 1
  }
  const okSelect = await popupPart('select', 'form [role="combobox"][aria-label="負責人"]', '[cmdk-root]')
  const okCombo = await popupPart('combobox', 'form [role="combobox"][aria-label="標籤"]', '[cmdk-item]')
  const okDate = await popupPart('datepicker', 'form [role="combobox"][aria-label="截止日"]', '[role="dialog"][aria-label="日期選擇"]', 'click')
  const okTime = await popupPart('timepicker', 'form [role="combobox"][aria-label="時間"]', '[role="dialog"][aria-label="選擇時間"]', 'click')
  // PeoplePicker(2026-11-26 C25):單選經 Select、多選經 Combobox,同一條複合欄位判準;各在自己的表單場景裡量
  const okPeopleSingle = await popupPart('people-single', 'form [role="combobox"][aria-label="專案負責人"]', '[cmdk-root]', 'ArrowDown', 'people')
  const okPeopleMulti = await popupPart('people-multi', 'form [role="combobox"][aria-label="關注者"]', '[cmdk-item]', 'ArrowDown', 'people')
  check('B-popup', 'contract', '必填的 Select / Combobox / DatePicker / TimePicker / PeoplePicker(單選、多選)經 getInputProps 接線:打開彈出層時沒有錯誤(焦點搬進彈出層不算離開)、Esc 關掉後也沒有、Tab 離開欄位才有',
    okSelect && okCombo && okDate && okTime && okPeopleSingle && okPeopleMulti, parts)
  })

  await part(async () => {
  // ── C-combobox-focus(填好 Select 再送出,第一個錯誤 = Combobox)──
  await scene('popup')
  await d.focus('form [role="combobox"][aria-label="負責人"]'); await d.press('ArrowDown')
  await waitSel('[cmdk-item]', 'Select 清單沒開')
  await page.click('[cmdk-item][data-value="alice"]'); await d.settle(); await d.focusStable()
  await d.click('[data-submit]')
  s = await snap('err')
  check('C-combobox-focus', 'contract', '必填表單填好 Select 後送出(Combobox / DatePicker / TimePicker 空著)→ 三欄報錯,焦點落在 DOM 第一個錯誤 = Combobox 的觸發區(name="tags"、role=combobox;修前觸發區沒有 name,焦點落不到)',
    s.errors.includes('tags') && !s.errors.includes('owner') && s.activeName === 'tags' && s.activeRole === 'combobox', s)
  })

  await part(async () => {
  // ── C-people-focus(PeoplePicker 兩個都空著送出;單選在前 / 多選在前各一趟)──
  await scene('people')
  await d.click('[data-submit]')
  const peopleSingleFirst = await snap('err')
  await scene('peopleMultiFirst')
  await d.click('[data-submit]')
  const peopleMultiFirst = await snap('err')
  // 單選經桌機 Select:name 在觸發欄位裡的表單鏡像輸入框上,焦點落在它、觸發欄位以 focus-within 顯示焦點框
  //(select.tsx「Hidden input form mirror」、select.spec.md「原生表單參與」;同 Select 本身),所以只看 name、不看 role
  check('C-people-focus', 'contract', '必填的 PeoplePicker(單選、多選)經 getInputProps 接線、兩個都空著送出 → 兩欄報錯,焦點落在 DOM 第一個錯誤:單選在前 = 單選經 Select 掛 name 的那個元素(name="lead",桌機 Select 的表單鏡像輸入框,在觸發欄位裡)、多選在前 = 多選的觸發區(name="watchers"、role=combobox,經 Combobox 掛上)(C25:之前型別上沒有 name)',
    [peopleSingleFirst, peopleMultiFirst].every((p) => p.errors.includes('lead') && p.errors.includes('watchers'))
      && peopleSingleFirst.activeName === 'lead'
      && peopleMultiFirst.activeName === 'watchers' && peopleMultiFirst.activeRole === 'combobox',
    { singleFirst: peopleSingleFirst, multiFirst: peopleMultiFirst })
  })

  await part(async () => {
  // ── F-menu ──
  await scene('menu')
  await d.click('[data-menu-trigger]')
  await waitSel('[role="menuitem"]', '選單沒開')
  await page.click('[role="menuitem"]:first-child'); await d.settle()
  await waitSel(`${DIALOG}[data-state="open"]`, '選單項沒開對話框')
  await d.press('Escape')
  s = await snap()
  check('F-menu', 'contract', 'DropdownMenu 的項目開了受控 Dialog(沒有 DialogTrigger)→ Esc 關閉後焦點回選單的觸發鈕「更多動作」(修前 body)',
    !s.dialog && s.active === 'BUTTON:更多動作', s)
  })

  await part(async () => {
  // ── E-viewer-description ──(BL-966:說明改過還沒存,是輸入框自己的一層)
  await scene('viewerDescription'); await openDialog()
  await d.press('i')
  await waitSel(`${DIALOG} textarea`, '按 I 沒打開「詳細資訊」')
  await d.click(`${DIALOG} textarea`); await d.type('要換封面')
  const viewerTyped = await snap('viewer')
  needs(viewerTyped.text !== '封面用這張' && viewerTyped.text.includes('要換封面'), '說明欄沒打進字', viewerTyped)
  steps = await escapeUntilClosed('viewer')
  check('E-viewer-description', 'contract', 'FileViewer 的說明打了字還沒存 → 第一下 Esc 回到存著的那一份、焦點留在說明欄、檢視器不關、沒有存 → 第二下關',
    steps.length === 2 && steps[0].dialog && steps[0].text === '封面用這張' && steps[0].active.startsWith('TEXTAREA') && !steps[1].dialog && steps[1].calls === 0 && neverBody(steps), { viewerTyped, steps })
  })

  await part(async () => {
  // ── E-viewer-description-late ──(BL-1080 同族:正在打的說明不被晚到的值蓋掉)
  await scene('viewerDescription'); await openDialog()
  await page.evaluate(() => { window.__lateDescription = true })
  const lateField = page.locator(`${DIALOG} textarea`)
  const lateLeave = async () => { await lateField.evaluate((el) => el.blur()); await d.settle() }
  const lateArrive = async (text) => { await page.evaluate((t) => window.__setDescription(t), text); await d.settle() }
  const lateRead = () => page.evaluate((sel) => ({ text: document.querySelector(`${sel} textarea`)?.value, calls: window.__calls.viewer ?? 0, last: window.__lastDescription ?? null }), DIALOG)
  await d.press('i')
  await waitSel(`${DIALOG} textarea`, '按 I 沒打開「詳細資訊」')
  await lateField.focus(); await page.keyboard.press('End'); await page.keyboard.type('一'); await lateLeave()
  await lateField.focus(); await page.keyboard.press('End'); await page.keyboard.type('二'); await lateArrive('封面用這張一')
  const lateTyping = await lateRead(); await lateLeave(); const lateSent = await lateRead(); await lateArrive('封面用這張一二')
  await lateField.focus(); await lateArrive('換成新版封面'); const lateIdle = await lateRead()
  await page.keyboard.press('End'); await page.keyboard.type('三'); await lateArrive('改用白底'); await page.keyboard.press('Backspace'); await lateLeave(); const lateUndone = await lateRead()
  await page.evaluate(() => { window.__lateDescription = false })
  const lateGot = [lateTyping.text, lateSent.last, lateSent.calls, lateIdle.text, lateUndone.text, lateUndone.calls]
  check('E-viewer-description-late', 'contract', 'FileViewer 的說明:產品晚一點才存完時,正在打的字不被蓋掉、離開時送出打完的那一份;沒在改就換成新值;改了又改回來再離開 = 換成新值、不送',
    JSON.stringify(lateGot) === JSON.stringify(['封面用這張一二', '封面用這張一二', 2, '換成新版封面', '改用白底', 2]), { lateGot })
  })

  await part(async () => {
  // ── E-viewer-zoom ──(BL-966:縮放比例打了、還沒按 Enter,是輸入框自己的一層)
  await scene('viewerZoom'); await openDialog()
  await waitSel(`${DIALOG} input`, '圖片檢視器的工具列沒有縮放比例')
  await d.settle()
  const zoomWas = (await snap('viewerZoom')).text
  await d.click(`${DIALOG} input`); await d.press('ControlOrMeta+a'); await d.type('37')
  const zoomTyped = await snap('viewerZoom')
  needs(/^\d+%$/.test(zoomWas ?? '') && zoomTyped.text === '37', '縮放比例沒打進字', { zoomWas, zoomTyped })
  steps = await escapeUntilClosed('viewerZoom')
  check('E-viewer-zoom', 'contract', 'FileViewer 的縮放比例打了數字、還沒按 Enter → 第一下 Esc 回到目前的比例、焦點留在輸入框、檢視器不關 → 第二下關',
    steps.length === 2 && steps[0].dialog && steps[0].text === zoomWas && steps[0].active.startsWith('INPUT') && !steps[1].dialog && neverBody(steps), { zoomWas, zoomTyped, steps })
  })

  await part(async () => {
  // ── F-menu-fileviewer ──(2026-10-20 OV-01:FileViewer 直接用 Radix Dialog、不經 DialogContent —— 預設那支 hook 要它自己消費)
  await scene('menuFileViewer')
  await d.click('[data-menu-trigger]')
  await waitSel('[role="menuitem"]', '選單沒開')
  await page.click('[role="menuitem"]:first-child'); await d.settle()
  await waitSel(`${DIALOG}[data-state="open"]`, '選單項沒開檔案檢視器')
  await d.press('Escape')
  s = await snap()
  check('F-menu-fileviewer', 'contract', 'DropdownMenu 的項目開了受控 FileViewer(沒有觸發點、不經 DialogContent)→ Esc 關閉後焦點回選單的觸發鈕「附件動作」(修前 body)',
    !s.dialog && s.active === 'BUTTON:附件動作', s)
  })

  await part(async () => {
  // ── F-self-focus-return ──(BL-1367)
  const got = {}, want = {}
  for (const kind of ['dialog', 'sheet', 'popover']) for (const how of ['auto', 'effect']) {
    await scene(`selfFocus-${kind}-${how}`)
    const closed = async (name, expected, open) => {
      await open()
      await waitSel('#scene-dialog[data-state="open"] input', `${kind} ${name} 沒打開浮層`)
      await d.settle()
      const inside = await page.evaluate(() => !!document.activeElement?.closest('#scene-dialog') && document.activeElement.tagName === 'INPUT')
      needs(inside, '欄位沒有自己拿走焦點,這一列量不到東西', { kind, how, name })
      if (name === '疊一個') {
        await d.press('Tab'); await d.press('Enter')
        await waitSel('#scene-inner[data-state="open"] input', '裡面的對話框沒開')
        await d.settle(); await d.press('Escape'); await d.settle()
        got[`${kind} ${how} 裡面的對話框關掉`] = (await snap()).active
        // Popover 不擋頁面:裡面的按鈕打開對話框,它自己跟著關(同 F-popover-titled)→ 回打開它的那一顆;沒寫 autoFocus 時也是這樣
        want[`${kind} ${how} 裡面的對話框關掉`] = kind === 'popover' ? 'BUTTON:新增頻道' : 'BUTTON:新增分類'
      }
      await d.press('Escape'); await d.settle()
      got[`${kind} ${how} ${name}`] = (await snap()).active
      want[`${kind} ${how} ${name}`] = expected
    }
    const byButton = async () => { await page.focus('[data-open]'); await d.press('Enter') }
    await closed('一般按鈕', 'BUTTON:新增頻道', byButton)
    await closed('一般按鈕再一次', 'BUTTON:新增頻道', byButton)
    await closed('疊一個', 'BUTTON:新增頻道', byButton)
    await closed('快捷鍵', 'BUTTON:匯出', async () => { await page.focus('[data-by-key]'); await d.press('Control+k') })
    await closed('選單項', 'BUTTON:更多', async () => { await page.focus('[data-menu-trigger]'); await d.press('Enter'); await waitSel('[role="menuitem"]', '選單沒開'); await d.settle(); await d.press('Enter') })
  }
  check('F-self-focus-return', 'contract', '沒有觸發鈕的 Dialog / Sheet / Popover,內容裡的欄位自己先拿走焦點(autoFocus、effect 裡 focus())→ Esc 關閉後焦點回打開它的那一顆(修前 body)',
    JSON.stringify(got) === JSON.stringify(want), Object.fromEntries(Object.entries(got).filter(([k, v]) => v !== want[k])))
  })

  // ── F-menu-select / F-menu-select-still ──
  // 兩種使用者各走一次:有收起動畫(對話框打開那一刻選單還在淡出 —— 注入一段收起動畫)、產品把動畫關掉(選單當下整個拿掉;本頁沒載 DS 樣式 = 這一種)
  const closeDialogFromMenu = async (exitCss) => {
    const exitTag = exitCss ? await page.addStyleTag({ content: exitCss }) : null
    await scene('menuSelect')
    await d.click('[data-menu-trigger]')
    await waitSel('[data-menu-add]', '來源選單沒開')
    await d.click('[data-menu-add]')
    await waitSel(`${DIALOG}[data-state="open"]`, '選單底部的按鈕沒開對話框')
    await d.press('Escape')
    const after = await snap()
    await exitTag?.evaluate((el) => el.remove())
    return after
  }
  await part(async () => {
  s = await closeDialogFromMenu('@keyframes menu-exit { from { opacity: 1 } to { opacity: 0 } } [data-radix-popper-content-wrapper] > [data-state="closed"] { animation: menu-exit 300ms }')
  check('F-menu-select', 'contract', '按鈕觸發的 SelectMenu 底部按鈕在同一刻收起選單、打開受控 Dialog(選單有收起動畫)→ Esc 關閉後焦點回觸發鈕「來源」(修前 body)',
    !s.dialog && s.active === 'BUTTON:來源', s)
  })
  await part(async () => {
  s = await closeDialogFromMenu(null)
  check('F-menu-select-still', 'contract', '按鈕觸發的 SelectMenu 底部按鈕在同一刻收起選單、打開受控 Dialog(沒有收起動畫,選單當下拿掉)→ Esc 關閉後焦點回觸發鈕「來源」(修前 body)',
    !s.dialog && s.active === 'BUTTON:來源', s)
  })

  // ── F-list-close-once-select / F-list-close-once-tags ──
  // 注入一段收起動畫:清單還在畫面上時焦點已經回到欄位,多畫的那一次才看得到
  // 使用端開發模式(--react19-strict)每次畫都故意叫兩遍,上限照乘;整份多畫一次照樣超過
  const rounds = REACT19_STRICT ? 2 : 1
  const drawsOnClose = async (kind) => {
    const exitTag = await page.addStyleTag({ content: '@keyframes list-exit { from { opacity: 1 } to { opacity: 0 } } [data-radix-popper-content-wrapper] > [data-state="closed"] { animation: list-exit 300ms }' })
    await page.evaluate(() => { window.__rowDraws = 0 })
    await scene('countedList')
    await d.focus(`[data-counted="${kind}"] [role="combobox"]`)
    await d.press('Enter')
    await waitSel('[role="option"]', `countedList:${kind} 沒開`)
    await d.settle()
    const rows = await page.evaluate(() => { const n = document.querySelectorAll('[role="option"]').length, opened = window.__rowDraws; window.__rowDraws = 0; return { n, opened } })
    needs(rows.n === 40 && rows.opened >= rows.n, `countedList:${kind} 的 40 列要都畫出來、而且數得到`, rows)
    await d.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="option"]'), undefined, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`countedList:${kind} 按 Esc 沒收起`) })
    const closed = await page.evaluate((k) => ({ draws: window.__rowDraws, back: document.activeElement?.closest('[data-counted]')?.dataset.counted === k }), kind)
    await exitTag.evaluate((el) => el.remove())
    needs(closed.back, `countedList:${kind} 收起後焦點要回到欄位`, closed)
    return { ...rows, ...closed }
  }
  await part(async () => {
  const drawn = await drawsOnClose('select')
  check('F-list-close-once-select', 'contract', '單選用鍵盤打開 40 項的清單、按 Esc → 收起的期間每一列只畫 1 次(修前 2 次)', drawn.draws <= drawn.n * rounds, drawn)
  })
  await part(async () => {
  const drawn = await drawsOnClose('tags')
  check('F-list-close-once-tags', 'contract', '標籤欄位用鍵盤打開 40 項的清單、按 Esc → 收起的期間每一列只畫 1 次(修前 2 次)', drawn.draws <= drawn.n * rounds, drawn)
  })

  await part(async () => {
  // ── F-popover-titled ──
  const popoverThenDialog = async (key) => {
    await scene(key)
    await d.click('[data-menu-trigger]')
    await waitSel('[data-menu-add]', '「檢視設定」沒開')
    await d.click('[data-menu-add]')
    await waitSel(`${DIALOG}[data-state="open"]`, 'Popover 裡的按鈕沒開對話框')
    await d.press('Escape')
    const after = await snap()
    return after.dialog ? '對話框還開著' : after.active
  }
  const named = { '自己的標題': await popoverThenDialog('popoverOpensDialog'), '頁面上的標題': await popoverThenDialog('popoverNamedByHeading') }
  check('F-popover-titled', 'contract', '有標題的 Popover(標題在自己裡面、或名字用頁面上的標題)裡的按鈕打開受控 Dialog(Popover 跟著關)→ Esc 關閉後焦點回觸發鈕「檢視設定」(修前 body)',
    JSON.stringify(named) === JSON.stringify({ '自己的標題': 'BUTTON:檢視設定', '頁面上的標題': 'BUTTON:檢視設定' }), named)
  })

  await part(STYLED, async () => {
  // ── F-opener-gone(打開它的那一顆停用了、或不見了;keyboard-model-canonical.md「關了之後焦點去哪」)──
  /** 按「全部清空」(選單是「更多」→ 選單項)→ 對話框裡按「清空」(`cancel` = 改按 Esc)→ 焦點在哪、有沒有畫鍵盤框;`noLayout` = 關的時候量不到大小(產品單元測試用的 jsdom) */
  const afterOpenerGone = async (how, { mouse, cancel, before, noLayout, away, by = 80 } = {}) => {
    const press = async (selector) => { if (mouse) { await d.click(selector) } else { await d.focus(selector); await d.press('Enter') } }
    await scene('openerGone-' + how)
    if (how === 'boxed' || how === 'listmenu') { await d.click('[data-act="outer"]'); await waitSel('[data-act="clear"]', '外層對話框沒開') }
    if (before) await d.focus(before)
    if (how.startsWith('rowctx') && mouse) await page.click('[data-act="clear"]', { button: 'right' })
    else if (how.startsWith('rowctx')) { await d.focus('[data-act="clear"]'); await d.press('Shift+F10') }
    else if (how === 'late') { await press('[data-act="gone"]'); await page.waitForSelector('[data-act="gone"]', { state: 'detached', timeout: WAIT_CAP_MS }); await d.settle(); await page.evaluate(() => window.__reopen()) }
    else await press(how === 'off' ? '[data-act="gone"]' : '[data-act="clear"]')
    await waitSel('[data-act="confirm"]', '按了之後沒開')
    if (how.startsWith('rowmenuagain')) {
      await d.press('Escape'); await page.waitForSelector('[data-act="confirm"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('選單收不掉') })
      await page.evaluate(() => window.__reopen()); await waitSel('[data-act="confirm"]', '程式沒打開選單')
    }
    if (how === 'rowmenukeep' || how === 'rowmenulist') await press('[data-act="confirm"]')
    if (how === 'rowmenukeep' || how === 'rowmenulist' || how.endsWith('far')) {
      await page.evaluate((by) => new Promise((done) => { const box = document.querySelector('[data-act="scroller"]'); box.addEventListener('scroll', () => done(), { once: true }); box.scrollTop = by }), by)
    }
    if (noLayout) await page.evaluate(() => { window.__clientRects = Element.prototype.getClientRects; Element.prototype.getClientRects = () => [] })
    if (cancel) await d.press('Escape')
    else if (away) await page.evaluate(() => window.__dropRow())
    else await press('[data-act="confirm"]')
    await page.waitForSelector('[data-act="confirm"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框(或選單)收不掉') })
    if (noLayout) await page.evaluate(() => { Element.prototype.getClientRects = window.__clientRects })
    await d.settle(); await d.focusStable()
    return page.evaluate((toggle) => { // 換到另一頁:左上角的側欄開關沒有被浮出來的「跳到主要內容」蓋住
      const button = toggle ? document.querySelector('[data-sidebar="trigger"]') : null
      const box = button?.getBoundingClientRect()
      const free = button && button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      return `${window.__describe(document.activeElement)}${document.activeElement.matches(':focus-visible') ? '|框' : ''}${toggle ? (free ? ',側欄開關按得到' : ',側欄開關被蓋住') : ''}`
    }, how === 'page')
  }
  /** 按「新增專案」→ 依序按每一個對話框裡的鈕(同一下關掉這一個、打開下一個),或按 Esc → 焦點在哪、有沒有畫鍵盤框 */
  const afterChain = async (steps, { mouse, created } = {}) => {
    const press = async (act) => { if (mouse) { await d.click(`[data-act="${act}"]`) } else { await d.focus(`[data-act="${act}"]`); await d.press('Enter') } }
    await scene(created ? 'dialogChainCreated' : 'dialogChain')
    await press('clear')
    for (const [i, step] of steps.entries()) {
      await waitSel(`#chain-${step.at}[data-state="open"]`, `第 ${i + 1} 個對話框沒開`)
      if (step.key) { await d.settle(); await d.press(step.key) } else await press(step.act)
    }
    await page.waitForSelector(DIALOG, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框收不掉') })
    await d.settle(); await d.focusStable()
    return page.evaluate(() => `${window.__describe(document.activeElement)}${document.activeElement.matches(':focus-visible') ? '|框' : ''}`)
  }
  const [one, two, three, back] = [{ at: 1, act: 'next-1' }, { at: 2, act: 'next-2' }, { at: 3, act: 'next-3' }, { at: 2, act: 'back' }]
  const esc = (at) => ({ at, key: 'Escape' })
  const gone = {
    '對話框換開下一個 → Esc': await afterChain([one, esc(2)]), '換開兩次 → 完成': await afterChain([one, two, three]), '換開兩次 → 完成,滑鼠': await afterChain([one, two, three], { mouse: true }),
    '換開下一個 → 上一步 → Esc': await afterChain([one, back, esc(1)]), '換開兩次 → 完成,「新增專案」也停用了': await afterChain([one, two, three], { created: true }),
    '換到另一頁': await afterOpenerGone('page'), '換到另一頁,滑鼠': await afterOpenerGone('page', { mouse: true }), '外殼留著、只換 main': await afterOpenerGone('main'), '不見了,整頁只剩「跳到主要內容」': await afterOpenerGone('only'),
    '停用': await afterOpenerGone('disabled'), '停用,滑鼠': await afterOpenerGone('disabled', { mouse: true }), '停用,DialogTrigger': await afterOpenerGone('trigger'),
    '不見了': await afterOpenerGone('removed'), '自己做的清單刪一列': await afterOpenerGone('row'), '從列上的選單刪一列': await afterOpenerGone('rowmenu'), '從列上的選單刪一列,滑鼠': await afterOpenerGone('rowmenu', { mouse: true }), '從右鍵選單刪一列': await afterOpenerGone('rowctx', { mouse: true }), '選單開著,那一列被捲走': await afterOpenerGone('rowmenufar', { away: true, by: 200 }), '選單開著,那一列還看得到就拿掉': await afterOpenerGone('rowmenu', { away: true }), '選單開著,清單自己捲一下,那一列還看得到就拿掉': await afterOpenerGone('rowmenufar', { away: true, by: 8 }), '選項自己刪、不關選單': await afterOpenerGone('rowmenuown'), '選過一項,旁邊那一塊自己捲,那一列才拿掉': await afterOpenerGone('rowmenukeep', { away: true }), '選過一項,清單自己捲一下,那一列還看得到才拿掉': await afterOpenerGone('rowmenulist', { away: true, by: 8 }), '選過一項,那一列在清單裡捲到看不到才拿掉': await afterOpenerGone('rowmenulist', { away: true, by: 200 }), '關過一次、程式打開再捲走': await afterOpenerGone('rowmenuagainfar', { away: true, by: 200 }), '右鍵選單用鍵盤開著捲走': await afterOpenerGone('rowctxfar', { away: true, by: 200 }), '右鍵選單用鍵盤開著,那一列還看得到就拿掉': await afterOpenerGone('rowctx', { away: true }), '對話框裡的清單刪到空': await afterOpenerGone('listmenu'), '連前面那一顆一起不見': await afterOpenerGone('pair'), '停用,選單': await afterOpenerGone('menu'), '停用,在外層對話框裡': await afterOpenerGone('boxed'),
    '按了自己就不畫': await afterOpenerGone('vanish'), '按了自己就不畫,取消後又畫回來': await afterOpenerGone('vanish', { cancel: true }), '同一下關掉 Alert': await afterOpenerGone('alert', { before: '[data-act="add"]', cancel: true }), '同一下關掉 Alert,滑鼠直接按': await afterOpenerGone('alert', { mouse: true, cancel: true }),
    '沒停用,量不到大小': await afterOpenerGone('boxed', { cancel: true, noLayout: true }),
    '按過的早就不見,程式打開,觸發鈕在': await afterOpenerGone('late', { cancel: true }), '按過的早就不見,程式打開,觸發鈕在,滑鼠': await afterOpenerGone('late', { cancel: true, mouse: true }), '觸發鈕停用,按的那顆同時不見': await afterOpenerGone('off', { cancel: true }), '觸發鈕停用,按的那顆同時不見,滑鼠': await afterOpenerGone('off', { cancel: true, mouse: true }),
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  gone['減少動態,停用'] = await afterOpenerGone('disabled')
  gone['減少動態,換開兩次 → 完成'] = await afterChain([one, two, three])
  gone['減少動態,從列上的選單刪一列'] = await afterOpenerGone('rowmenu')
  await page.emulateMedia({ reducedMotion: null })
  check('F-opener-gone', 'contract', '打開對話框(或選單)的那一顆在關掉時停用了、不見了,或按下那一刻就跟著消失 → 焦點到它原來位置的下一站,沒有才上一站(同一個位置又畫回來的就是它;連前面那一顆一起不見、認不出位置 → 那一塊的第一站);在外層對話框裡只在那裡面找;跟自己那一層一起消失的(Alert 裡的、換開下一個的對話框)→ 進那一層之前的那一顆;連頁面外殼一起換掉 → 不搬,只換 main → 新內容的第一站;「跳到主要內容」不是落點;滑鼠的不畫框',
    JSON.stringify(gone) === JSON.stringify({ '對話框換開下一個 → Esc': 'BUTTON:新增專案|框', '換開兩次 → 完成': 'BUTTON:新增專案|框', '換開兩次 → 完成,滑鼠': 'BUTTON:新增專案', '換開下一個 → 上一步 → Esc': 'BUTTON:新增專案|框', '換開兩次 → 完成,「新增專案」也停用了': 'BUTTON:說明|框', '換到另一頁': 'BODY,側欄開關按得到', '換到另一頁,滑鼠': 'BODY,側欄開關按得到', '外殼留著、只換 main': 'BUTTON:新增專案|框', '不見了,整頁只剩「跳到主要內容」': 'BODY', '停用': 'BUTTON:新增項目|框', '停用,滑鼠': 'BUTTON:新增項目', '停用,DialogTrigger': 'BUTTON:新增項目|框', '不見了': 'BUTTON:新增項目|框', '自己做的清單刪一列': 'BUTTON:刪除保固書|框', '從列上的選單刪一列': 'BUTTON:更多保固書|框', '從列上的選單刪一列,滑鼠': 'BUTTON:更多保固書', '從右鍵選單刪一列': 'BUTTON:預覽保固書', '選單開著,那一列被捲走': 'BODY', '選單開著,那一列還看得到就拿掉': 'BUTTON:更多保固書|框', '選單開著,清單自己捲一下,那一列還看得到就拿掉': 'BUTTON:更多保固書|框', '選項自己刪、不關選單': 'BUTTON:更多保固書|框', '選過一項,旁邊那一塊自己捲,那一列才拿掉': 'BUTTON:更多保固書|框', '選過一項,清單自己捲一下,那一列還看得到才拿掉': 'BUTTON:更多保固書|框', '選過一項,那一列在清單裡捲到看不到才拿掉': 'BODY', '關過一次、程式打開再捲走': 'BODY', '右鍵選單用鍵盤開著捲走': 'BODY', '右鍵選單用鍵盤開著,那一列還看得到就拿掉': 'BUTTON:預覽保固書|框', '對話框裡的清單刪到空': 'BUTTON:取消|框', '連前面那一顆一起不見': 'BUTTON:匯入|框', '停用,選單': 'BUTTON:新增項目|框', '停用,在外層對話框裡': 'BUTTON:匯入|框', '按了自己就不畫': 'BUTTON:新增項目|框', '按了自己就不畫,取消後又畫回來': 'BUTTON:全部清空|框', '同一下關掉 Alert': 'BUTTON:新增項目|框', '同一下關掉 Alert,滑鼠直接按': 'BUTTON:匯入|框', '沒停用,量不到大小': 'BUTTON:全部清空|框', '按過的早就不見,程式打開,觸發鈕在': 'BUTTON:全部清空|框', '按過的早就不見,程式打開,觸發鈕在,滑鼠': 'BUTTON:全部清空|框', '觸發鈕停用,按的那顆同時不見': 'BUTTON:匯入|框', '觸發鈕停用,按的那顆同時不見,滑鼠': 'BUTTON:匯入|框', '減少動態,停用': 'BUTTON:新增項目|框', '減少動態,換開兩次 → 完成': 'BUTTON:新增專案|框', '減少動態,從列上的選單刪一列': 'BUTTON:更多保固書|框' }), gone)
  // ── F-more-gone(BL-1450;同一節):對話框裡「更多」開著,整份或只有打開它的那顆鈕不見 ──
  const moreGone = {}
  for (const how of ['all-menu', 'all-popover', 'trigger-menu', 'trigger-popover', 'pick-menu', 'stay-menu', 'stay-popover', 'swap-menu', 'swap-popover', 'wait-menu', 'wait-popover']) for (const mouse of [false, true]) {
    await scene('moreGone-' + how)
    if (mouse) await d.click('[data-act="clear"]'); else { await d.focus('[data-act="clear"]'); await d.press('Enter') }
    await waitSel('[data-act="confirm"]', '按了「更多」沒開')
    await d.settle()
    if (how === 'pick-menu') { if (mouse) await d.click('[data-act="confirm"]'); else { await d.focus('[data-act="confirm"]'); await d.press('Enter') } } else await page.evaluate(() => window.__moreGone())
    await d.settle()
    for (let i = 0; i < 2; i++) { await page.evaluate(() => window.dispatchEvent(new Event('scroll'))); await d.settle() } // 畫面又動了兩次
    await d.focusStable()
    moreGone[`${how}${mouse ? ',滑鼠' : ''}`] = await page.evaluate(() => {
      const now = document.activeElement, layer = document.querySelector('[data-act="confirm"]')?.closest('[data-state]')
      return (layer && layer.getAttribute('data-state') === 'open' ? (now.closest('[data-state]') === layer || layer.contains(now) ? '還開著,焦點在裡面' : '還開著,焦點在 ' + window.__describe(now)) : window.__describe(now)) + ',叫關 ' + window.__moreClosed + ' 次'
    })
  }
  check('F-more-gone', 'contract', '對話框裡「更多」選單 / 小面板開著,整份或只有打開它的那顆鈕不見 → 收起來,焦點到它原來位置的下一站(修前掉到頁面,只有鈕不見時浮層還開著、看不到);換成另一顆同樣的鈕、鈕自己重新載入 → 還開著;產品的 onOpenChange(false) 只收到一次(選了一項、鈕跟著不見也是)',
    Object.entries(moreGone).every(([how, at]) => /^(swap|wait)/.test(how) ? /^還開著.*叫關 0 次$/.test(at) : how.startsWith('stay') ? /^還開著.*叫關 1 次$/.test(at) : at === `BUTTON:新增項目,叫關 ${how.startsWith('all') ? 0 : 1} 次`), moreGone)
  })

  await part(async () => {
  // ── E-menu-footer-enter ──(反白停在第一列「團隊會議」:Enter 被 cmdk 拿走時,勾選的會是它)
  await scene('menuSelect')
  await d.click('[data-menu-trigger]')
  await waitSel('[data-menu-add]', '來源選單沒開')
  const footerFocus = []
  await d.press('Tab'); footerFocus.push(await page.evaluate(() => document.activeElement.textContent))
  await d.press('Enter')
  const afterSelectAll = await page.evaluate(() => window.__menuValue.join(','))
  await d.press('Tab'); footerFocus.push(await page.evaluate(() => document.activeElement.textContent))
  await d.press('Enter')
  const footerDialog = await page.evaluate(() => ({ dialog: !!document.querySelector('#scene-dialog[data-state="open"]'), value: window.__menuValue.join(',') }))
  await d.press('Escape')
  if (footerFocus[0] !== '全選' || footerFocus[1] !== '新增來源') throw new InstrumentError(`Tab 沒有依序走到「全選」「新增來源」:${JSON.stringify(footerFocus)}`)
  check('E-menu-footer-enter', 'contract', '多選 SelectMenu 底部的按鈕按 Enter = 按那顆按鈕:「全選」→ 兩項都勾;「新增來源」→ 對話框打開、勾選不變(修前:沒反應,反白的「團隊會議」被切換)',
    afterSelectAll === 'meetings,tasks' && footerDialog.dialog && footerDialog.value === 'meetings,tasks', { footerFocus, afterSelectAll, ...footerDialog })
  })

  await part(async () => {
  // ── E-menu-footer-arrow ──(兩項,反白停在第一列「團隊會議」)
  await scene('menuSelect')
  await d.click('[data-menu-trigger]')
  await waitSel('[data-menu-add]', '來源選單沒開')
  await d.click('button:has-text("全選")')
  const onAll = await page.evaluate(() => document.activeElement.textContent) // 勾滿之後同一顆的字換成「取消全選」
  await d.press('ArrowDown')
  const arrowed = await page.evaluate(() => ({ value: window.__menuValue.join(','), onButton: document.activeElement.matches('button'), active: document.querySelector('[cmdk-item][data-selected="true"]')?.textContent }))
  await d.press('Enter')
  const picked = await page.evaluate(() => window.__menuValue.join(','))
  if (onAll !== '取消全選' || arrowed.value !== 'meetings,tasks') throw new InstrumentError(`點「全選」沒有勾起兩項、或焦點不在那顆按鈕上:${JSON.stringify({ onAll, arrowed })}`)
  check('E-menu-footer-arrow', 'contract', '多選 SelectMenu 點過「全選」再按 ↓ → 焦點離開那顆按鈕,Enter 取消反白的那一列,另一項還勾著', !arrowed.onButton && picked === 'meetings', { onAll, ...arrowed, picked })
  })

  await part(async () => {
  // ── E-menu-footer-space ──(反白停在第一列「台北倉」)
  await scene('menuSelectSingle')
  await d.click('[data-menu-trigger]')
  await waitSel('[data-menu-add]', '倉庫選單沒開')
  await d.focus('[data-menu-add]')
  await d.press('Space')
  const single = await page.evaluate(() => ({ ...window.__menuSingle, open: !!document.querySelector('[data-menu-add]'), focus: document.activeElement.textContent }))
  check('E-menu-footer-space', 'contract', '單選 SelectMenu 底部的按鈕按空白鍵 = 按那顆按鈕:按到一次、值不變、清單留著(修前:選到反白的「台北倉」、收起)',
    single.added === 1 && single.value === '' && single.open && single.focus === '新增倉庫', single)
  })

  await part(STYLED, async () => {
  // ── F-return-ring-key ──
  await scene('returnRing')
  await d.click('[data-ring-opener]')
  await waitSel('[data-ring-close]', '對話框沒開')
  await d.click('[data-ring-close]')
  await page.waitForFunction(() => !document.querySelector('#scene-dialog'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框收不掉') })
  await d.focusStable()
  const ringOf = () => page.evaluate(() => ({ on: document.activeElement?.hasAttribute('data-ring-opener') ?? false, ring: getComputedStyle(document.activeElement).outlineStyle }))
  const ring = { back: await ringOf() }
  await page.evaluate(() => { window.__focusSeen = [] })
  await d.press('Shift'); ring.shift = await ringOf()
  await d.press('ArrowRight'); ring.arrow = await ringOf()
  ring.seen = await page.evaluate(() => window.__focusSeen.join())
  needs(ring.back.on, '對話框關閉後焦點沒回開啟者(量不到框)', ring)
  check('F-return-ring-key', 'contract', '滑鼠關掉對話框、焦點還給開啟者 → 不畫框,單按 Shift 也不畫;按方向鍵才畫,焦點留在同一顆、開啟者的 onFocus / onBlur 沒有多收到(修前:按了鍵也一直沒有框)',
    ring.back.ring === 'none' && ring.shift.ring === 'none' && ring.arrow.on && ring.arrow.ring === 'solid' && ring.seen === '', ring)
  })

  await part(STYLED, async () => {
  // ── T-truncated-link ──
  await scene('truncatedLink')
  await d.focus('[data-trunc-before]')
  await d.press('Tab')
  const tip = () => page.evaluate(() => ({ on: document.activeElement?.textContent || document.activeElement?.getAttribute('aria-label'), tip: document.querySelector('[role="tooltip"]')?.textContent ?? null }))
  const onLink = await tip()
  await d.press('Tab'); const onInput = await tip()
  needs(onLink.on === LONG_LINK_TEXT && onInput.on === '備註', 'Tab 沒有依序走到連結與輸入框', { onLink, onInput })
  check('T-truncated-link', 'contract', '截斷的連結拿到鍵盤焦點 → 提示顯示全文;包著輸入框的提示,Tab 進輸入框不冒出來(修前:連結也不出提示)',
    onLink.tip === LONG_LINK_TEXT && onInput.tip === null, { onLink, onInput })

  // ── T-truncated-late-link ──(按鈕用 Enter 按,焦點留在按鈕上,再 Tab 到剛換上的連結)
  await d.focus('[data-trunc-load]')
  await d.press('Enter')
  await waitSel('[data-trunc-late]', '短字沒有換成連結')
  await d.settle()
  await d.press('Tab'); const onLate = await tip()
  needs(onLate.on === LONG_LINK_TEXT, 'Tab 沒有走到後來才換上的連結', onLate)
  check('T-truncated-late-link', 'contract', '截斷的字先是短字、之後才換成連結:Tab 到連結 → 提示顯示全文(修前:不出提示)', onLate.tip === LONG_LINK_TEXT, onLate)

  // ── T-truncated-inner-link ──(焦點還在上一條連結上;換出來的連結排在它後面,再 Tab 一次就到)
  await page.evaluate(() => window.__innerLink('#inner'))
  await waitSel('[data-trunc-inner]', '裡面的元件沒有換出連結')
  await d.settle()
  await d.press('Tab'); const onInner = await page.evaluate(() => ({ on: document.activeElement?.hasAttribute('data-trunc-inner') ?? false, tip: document.querySelector('[role="tooltip"]')?.textContent ?? null }))
  needs(onInner.on, 'Tab 沒有走到裡面的元件換出來的連結', onInner)
  check('T-truncated-inner-link', 'contract', '交進來的內容沒變、裡面的元件自己換出連結:Tab 到連結 → 提示顯示全文(修前:不出提示)', onInner.tip === LONG_LINK_TEXT, onInner)
  })

  await part(STYLED, async () => {
  // ── T-truncated-host / T-truncated-field ──(一路 Tab 走完,每一站都是第一次停上去;clipped = 那一站裡真的有字被截)
  // T-truncated-host-own:產品寫在連結上的處理,第一次滑過、第一次由程式放焦點也收得到(各自從剛掛上、沒按過鍵的畫面量)
  const crumbGets = async (act) => {
    await scene('truncatedLink'); await away(); await scene('truncatedHost'); await page.evaluate(() => { window.__crumbGot = [] })
    await act(await page.$('[data-host="crumb"] a')); await d.settle()
    return page.evaluate(() => ({ got: window.__crumbGot, tip: document.querySelector('[role="tooltip"]')?.textContent ?? null }))
  }
  const crumbMove = await crumbGets(async (link) => { const b = await link.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2) })
  const crumbFocus = await crumbGets((link) => link.evaluate((el) => el.focus()))
  await away()
  check('T-truncated-host-own', 'contract', '產品在麵包屑連結上寫的 onPointerMoveCapture / onFocusCapture,第一次滑過、第一次拿到焦點就收得到(BL-1336)', crumbMove.got.includes('move') && crumbFocus.got.join() === 'focus', { crumbMove, crumbFocus })
  await scene('truncatedLink'); await scene('truncatedHost'); await page.evaluate(() => { window.__crumbGot = [] })
  await d.focus('[data-host-before]')
  const hostStops = []
  for (let i = 0; i < 24; i++) {
    await d.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement, part = [...el.querySelectorAll('.truncate')].find((node) => node.scrollWidth > node.clientWidth)
      return { end: el.hasAttribute('data-host-after'), at: el.closest('[data-host]')?.dataset.host ?? null, on: el.getAttribute('role') ?? el.tagName, inBody: !!el.closest('[data-row-id], [role="row"]') && !el.closest('[role="columnheader"]'), clipped: part?.textContent ?? null, tip: document.querySelector('[role="tooltip"]')?.textContent ?? null, said: [...document.querySelectorAll('[role="tooltip"]')].some((t) => (el.getAttribute('aria-describedby') ?? '').split(' ').includes(t.id)) }
    })
    if (stop.end) break
    hostStops.push(stop)
  }
  const hosts = hostStops.filter((s) => s.clipped && (s.at === 'link' || s.at === 'crumb' || (s.at === 'table' && s.inBody)))
  const fields = hostStops.filter((s) => s.on === 'combobox'), avatars = hostStops.filter((s) => (s.at === 'single' || s.at === 'sole') && s.on !== 'combobox')
  needs(hosts.map((s) => s.at).join() === 'link,crumb,table,table' && fields.length === 2 && fields.every((s) => s.clipped === LONG_NAME_TEXT) && avatars.length === 2, 'truncatedHost:沒有依序停到四個連結與兩個人員欄位,或字沒有被截', hostStops)
  check('T-truncated-host', 'contract', '截斷的字放在連結 / 按鈕裡、焦點停在那一個上 → 提示顯示全文(連結欄位、麵包屑、表格的網址格與標題格;修前:只有滑過看得到)', hosts.every((s) => s.tip === s.clipped), hosts)
  check('T-truncated-field', 'contract', '人員欄位的名字被截、焦點停在欄位上 → 提示顯示全名,讀屏不再當說明念一次;停到頭像上不出這個提示(修前:只有滑過看得到)', fields.every((s) => s.tip === LONG_NAME_TEXT && !s.said) && avatars.every((s) => s.tip === null), [...fields, ...avatars])
  })

  /** 從外面滑到那一欄的那一處,回傳出了哪些提示;early = 提示還沒出來就按下去;then = 出了之後再滑到另一處;tip = 該不該出(該出的多等一會,機器忙時才不誤紅) */
  const slideOver = async (name, spot, { early = false, then, cut = true, tip = true } = {}) => {
    await away(); await page.mouse.move(VIEWPORT.width - 9, VIEWPORT.height - 9) // Radix 離開那一下先留緩衝區,再動一下才收
    await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('滑過外框:上一個提示或名片收不掉') }) // 名片很大,沒收完會蓋住下一欄
    const at = await page.evaluate((name) => {
      const frame = document.querySelector(`[data-host="input-${name}"] [data-field-mode]`); frame.scrollIntoView({ block: 'center' })
      const wide = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().width } // overflow: clip 的盒子 scrollWidth 看不出來
      const r = frame.getBoundingClientRect(), icon = frame.firstElementChild.getBoundingClientRect(), cutters = [...frame.querySelectorAll('.truncate')], input = cutters.length ? null : frame.querySelector('input:not([type="hidden"])'), avatar = frame.querySelector('.line-slot')?.getBoundingClientRect(), clear = frame.querySelector('[data-field-clear] button')?.getBoundingClientRect(), texts = input ? [input] : cutters // 可編輯的單選裡有一個看不見的輸入框,有字的先看字
      return { left: r.left + 4, icon: icon.left + icon.width / 2, avatar: avatar && avatar.left + avatar.width / 2, clear: clear && clear.left + clear.width / 2, text: texts[0].getBoundingClientRect().left + (input ? 30 : 10), middle: r.left + r.width / 2, right: r.right - 4, y: r.top + r.height / 2, cut: texts.some((el) => el.scrollWidth > el.clientWidth || (!input && wide(el) > el.clientWidth + 1)) }
    }, name)
    needs(at.cut === cut && at[spot], `滑過外框:input-${name} 的字${cut ? '放得下' : '放不下'},或沒有 ${spot} 那一處`, at)
    if (early) await page.waitForTimeout(400) // 固定等待:剛收掉一個的 300 毫秒內,下一個不等 500 就出:那樣按下去時已經出了
    await page.mouse.move(at[spot], at.y)
    if (early) { await page.mouse.down(); await page.mouse.up() }
    await page.waitForFunction(() => document.querySelector('[role="tooltip"]'), null, { timeout: tip ? 2500 : 900 }).catch(() => {}) // 滑過停 500 才出;不該出的等滿才算
    await d.settle()
    if (then) {
      if (!await page.evaluate(() => !!document.querySelector('[role="tooltip"]'))) return '(先滑到的那一處沒出)'
      await page.mouse.move(at[then], at.y, { steps: 6 })
      await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 900 }).catch(() => {})
      await d.settle()
    }
    return page.evaluate((name) => {
      const tips = [...document.querySelectorAll('[role="tooltip"]')], mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 }, box = tips[0]?.closest('[data-radix-popper-content-wrapper]'), frame = document.querySelector(`[data-host="input-${name}"] [data-field-mode]`)
      const off = window.tipGap(frame) // 離外框不是 8 就寫進字裡(BL-1450);裡面的按鈕、外層的停用原因是它們自己的
      return tips.map((t) => t.textContent).join('|') + (box && Math.abs(mid(box) - mid(frame.querySelector('[data-range-end="start"]') ?? frame)) > 1 ? '(沒對齊外框)' : '') + (off !== null && Math.abs(off - 8) > 0.6 && !['inner', 'reason'].includes(name) ? `(離外框 ${off})` : '')
    }, name)
  }

  await part(STYLED, async () => {
  // ── T-truncated-stops ──(每一欄第一個有字被截的停點;said = 說明指到的字,跟畫面上的提示同一句就是念兩次)
  await scene('truncatedStops'); await d.focus('[data-host-before]')
  const stops = {}
  // 這一格表頭平常放得下,鍵盤停上去、⌄ 出現才被擠窄(BL-1366)
  const squeezedBefore = await page.evaluate(() => { const text = document.querySelector('[data-host="squeezed"] [role="columnheader"] .truncate'); return text.scrollWidth > text.clientWidth })
  for (let i = 0; i < 24; i++) {
    await d.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement, part = [...el.querySelectorAll('.truncate')].find((node) => node.scrollWidth > node.clientWidth), tips = [...document.querySelectorAll('[role="tooltip"]')]
      return { end: el.hasAttribute('data-host-after'), at: el.closest('[data-host]')?.dataset.host ?? null, clipped: part?.textContent ?? null, tips: tips.map((t) => t.textContent), said: tips.some((t) => (el.getAttribute('aria-describedby') ?? '').split(' ').includes(t.id)) }
    })
    if (stop.end) break
    if (stop.at && (stop.clipped || stop.at === 'fits')) stops[stop.at] ??= stop
  }
  needs(Object.keys(stops).join() === 'select,avatar,date,range,number,time,dateEdit,rangeEdit,header,squeezed,agent,fits' && !stops.fits.clipped && !squeezedBefore, 'truncatedStops:沒有依序停到十二個欄位,或字的長短不是預期的', { squeezedBefore, stops })
  const { fits: fitsStop, range: rangeStop, ...cutStops } = stops
  // 文字欄位:左內距、圖示、字、右內距各滑一次;每次從外面進來
  const overInput = {}
  await d.focus('[data-host-before]') // 上面那一路 Tab 可能停在某一欄,那一欄的提示還開著
  for (const [name, spots] of Object.entries({ readonly: ['left', 'icon', 'text', 'right'], disabled: ['left', 'icon', 'text', 'right'], edit: ['text'], inner: ['icon', 'right'], reason: ['icon', 'text'], press: ['left'] })) for (const spot of spots) {
    (overInput[name] ??= {})[spot] = await slideOver(name === 'press' ? 'readonly' : name, spot, { early: name === 'press', tip: name !== 'press' && name !== 'edit' })
  }
  await away()
  const everySpot = (name, text) => Object.values(overInput[name]).every((tip) => tip === text)
  const inputsRight = everySpot('readonly', LONG_LINK_TEXT) && everySpot('disabled', LONG_LINK_TEXT) && everySpot('edit', '') && everySpot('press', '') && everySpot('reason', '送審中不能改') && overInput.inner.icon.startsWith('查廠商') && !overInput.inner.icon.includes('|') && overInput.inner.right === LONG_LINK_TEXT
  check('T-truncated-stops', 'contract', '欄位或按鈕自己是停點、字放不下 → 鍵盤停上去只有一個提示、寫的是全文(日期區間 = 兩端),讀屏不再當說明念一次;放得下 → 不出(修前:只有滑過看得到)。文字欄位唯讀、停用:滑過外框任何一處都出、對齊外框,裡面的按鈕、外層的停用原因照舊只出自己的',
    inputsRight && Object.values(cutStops).every((s) => s.tips.length === 1 && s.tips[0] === s.clipped && !s.said) && rangeStop.tips.length === 1 && rangeStop.tips[0].startsWith(rangeStop.clipped) && rangeStop.tips[0].length > rangeStop.clipped.length && !rangeStop.said && !fitsStop.tips.length, { ...stops, overInput })
  })

  await part(STYLED, async () => {
  // ── T-truncated-frame ──(兩段字、有頭像、連結的停用;person-readonly 的頭像出自己的名片,滑到它那裡不出、開著的收掉)
  await scene('truncatedFrames')
  // 還沒碰過的欄位,由程式放上焦點(產品按了什麼之後 `focus()`):前一個動作是按鍵 → 出;是滑鼠 → 不出(焦點不是 `:focus-visible`)
  const placed = {}
  for (const how of ['key', 'mouse']) for (const name of ['own-edit', 'person-edit', 'link-edit', 'link-readonly', 'range-readonly']) {
    if (name !== 'own-edit' || how === 'mouse') await scene('truncatedFrames')
    if (how === 'key') { await d.focus('[data-host-before]'); await d.press('Enter') } else await page.click('[data-host-before]')
    await page.evaluate((name) => { const f = document.querySelector(`[data-host="input-${name}"] [data-field-mode]`); (f.matches('[tabindex="0"]') ? f : f.querySelector('a[href], [tabindex="0"]')).focus() }, name)
    await d.settle()
    ;(placed[how] ??= []).push(await page.evaluate((name) => `${name} ${window.tipGap(document.querySelector(`[data-host="input-${name}"] [data-field-mode]`))}`, name))
  }
  await scene('truncatedFrames')
  // 鍵盤一路停過去:停在欄位(或它的連結、日期的那一端)上,全文離外框也是 8
  await d.focus('[data-host-before]')
  const stopGaps = [], scrolledTo = []
  for (let i = 0; i < 40; i++) {
    const from = await page.evaluate(() => window.scrollY)
    await d.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement, at = el.closest('[data-host]')?.dataset.host.replace('input-', ''), frame = el.closest('[data-field-mode]')
      return { end: el.hasAttribute('data-host-after'), at, own: el === frame || el.tagName === 'A' || el.hasAttribute('data-range-end'), gap: frame && window.tipGap(frame), y: window.scrollY }
    })
    if (stop.end) break
    if (stop.y !== from) scrolledTo.push(stop.at)
    if (stop.own && /^(own|bare|code|second|person|sole|link|range)-/.test(stop.at)) stopGaps.push(`${stop.at} ${stop.gap}`)
  }
  needs(scrolledTo.some((at) => at?.startsWith('link-')), 'truncatedFrames:Tab 到連結欄位時頁面要捲(它在畫面外),不然量不到「捲動收掉提示」', scrolledTo)
  const RANGE_TEXT = '2026/06/102026/06/20', frames = {}
  const frameWant = {
    'range-readonly': { left: RANGE_TEXT, text: RANGE_TEXT, middle: RANGE_TEXT, right: RANGE_TEXT }, 'range-disabled': { left: RANGE_TEXT, middle: RANGE_TEXT, right: RANGE_TEXT },
    'person-readonly': { left: LONG_NAME_TEXT, avatar: '', text: LONG_NAME_TEXT, right: LONG_NAME_TEXT }, 'person-disabled': { left: LONG_NAME_TEXT, avatar: LONG_NAME_TEXT, right: LONG_NAME_TEXT },
    'sole-readonly': { left: LONG_NAME_TEXT, avatar: '' }, 'sole-disabled': { left: LONG_NAME_TEXT }, inStop: { left: LONG_NAME_TEXT, avatar: '', text: LONG_NAME_TEXT },
    'link-disabled': { left: LONG_LINK_TEXT, text: LONG_LINK_TEXT, right: LONG_LINK_TEXT }, fitsRange: { middle: '' }, fitsPerson: { text: '' },
  }
  const gapWant = {
    ...Object.fromEntries(['own-edit', 'own-readonly', 'own-disabled', 'bare-edit', 'bare-readonly', 'bare-disabled', 'code-edit', 'code-readonly', 'code-disabled', 'second-edit', 'second-readonly', 'second-disabled', 'link-edit', 'link-readonly', 'own-top'].map((name) => [name, { left: LONG_LINK_TEXT, text: LONG_LINK_TEXT }])),
    'person-edit': { left: LONG_NAME_TEXT, avatar: '', text: LONG_NAME_TEXT }, 'sole-edit': { avatar: '', text: LONG_NAME_TEXT }, 'range-edit': { text: '2026/06/10' },
  }, gaps = {}
  for (const [name, spots] of Object.entries(gapWant)) { gaps[name] = {}; for (const spot of Object.keys(spots)) gaps[name][spot] = await slideOver(name, spot, { tip: spots[spot] !== '' }) }
  gaps.toAvatar = await slideOver('person-edit', 'text', { then: 'avatar' })
  gaps.onClear = await slideOver('person-edit', 'clear')
  /** 提示開著,那一格變了 → 提示的字 */
  const whileOpen = async (name, change) => {
    const before = await slideOver(name, 'left')
    await page.evaluate(change); await d.settle()
    return before + ' → ' + await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent).join('|'))
  }
  gaps.fullSwapped = await whileOpen('full-edit', () => window.setTipFull((t) => t.slice(0, -1) + '乙'))
  gaps.narrowed = await whileOpen('wide-edit', () => { document.querySelector('[data-host="input-wide-edit"]').style.width = '160px' })
  const STOPS = 'range-readonly 8,own-edit 8,bare-edit 8,code-edit 8,second-edit 8,own-readonly 8,bare-readonly 8,code-readonly 8,second-readonly 8,person-edit 8,sole-edit 8,link-edit 8,link-readonly 8,range-edit 8,range-edit 8,own-top 8'
  check('T-truncated-gap', 'contract', '有框的欄位放不下時,全文由整個欄位出、離外框 8px:單選自己畫的值(包不包截斷元件都一樣;出的是被截斷的那段字,不是選項名稱)、人員編輯、有框的連結、日期區間兩端,滑過與鍵盤一樣,翻到下面也一樣;滑到頭像只出名片、滑到清除 × 只出它自己的;提示開著時換了另給的全文、欄位變窄多截一段,字跟著換(修前:滑過離框 2px、滑到字以外沒有)',
    gaps.fullSwapped === `${LONG_LINK_TEXT}甲 → ${LONG_LINK_TEXT}乙` && gaps.narrowed === `${LONG_LINK_TEXT} → 會計部月結對帳 ${LONG_LINK_TEXT}` && gaps.toAvatar === '' && gaps.onClear.startsWith('清除') && !gaps.onClear.includes('|') && stopGaps.join() === STOPS && placed.key.every((s) => s.endsWith(' 8')) && placed.mouse.every((s) => s.endsWith(' null')) && Object.entries(gapWant).every(([name, spots]) => Object.entries(spots).every(([spot, want]) => gaps[name][spot] === want)), { gaps, placed, stopGaps })
  for (const [name, spots] of Object.entries(frameWant)) { frames[name] = {}; for (const spot of Object.keys(spots)) frames[name][spot] = await slideOver(name, spot, { cut: !name.startsWith('fits'), tip: spots[spot] !== '' }) }
  frames.toAvatar = await slideOver('person-readonly', 'text', { then: 'avatar' })
  // 頭像 → 名片出來 → 路過名字、滑進名片:停在名片裡,提示不出、名片還在
  await slideOver('person-readonly', 'avatar', { tip: false })
  const CARD = '[data-radix-popper-content-wrapper]:not(:has([role="tooltip"]))'
  await page.waitForSelector(CARD, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('truncatedFrames:頭像的名片沒有出來') })
  const path = await page.evaluate((card) => { const name = document.querySelector('[data-host="input-person-readonly"] .truncate').getBoundingClientRect(), r = document.querySelector(card).getBoundingClientRect(); return [[name.left + 20, name.top + name.height / 2], [r.left + r.width / 2, r.top + r.height / 2]] }, CARD)
  for (const [x, y] of path) await page.mouse.move(x, y, { steps: 3 })
  await page.waitForFunction(() => document.querySelector('[role="tooltip"]'), null, { timeout: 1200 }).catch(() => {}) // 該不出:等滿超過 500 才算
  frames.intoCard = await page.evaluate((card) => `${document.querySelectorAll(card).length} 張名片、${document.querySelectorAll('[role="tooltip"]').length} 個提示`, CARD)
  await away()
  check('T-truncated-frame', 'contract', '日期區間、人員(一個人)唯讀與停用,連結停用:字放不下時滑過外框任何一處都只出一個提示、寫的是整個值(日期區間 = 起到訖)、對齊外框;唯讀的頭像只出名片,從名字移過去提示就收、從頭像滑進名片也不出;放在自己是停點的一塊裡也一樣;放得下 → 不出(修前:要滑到字上,日期只出那一端)',
    frames.toAvatar === '' && frames.intoCard === '1 張名片、0 個提示' && Object.entries(frameWant).every(([name, spots]) => Object.entries(spots).every(([spot, want]) => frames[name][spot] === want)), frames)
  })

  await part(STYLED, async () => {
  // ── T-truncated-tag ──(標籤原本不收滑鼠,滑過看不到全文;收了之後點它還要能開清單,清單開著時不出)
  await scene('truncatedTag')
  /** part = 滑到哪(平常 = 標籤中間);距離從單選的外框、複選的標籤算 */
  const overTag = async (name, { wait = 2500, part = 'tag' } = {}) => {
    await page.mouse.move(VIEWPORT.width - 9, VIEWPORT.height - 9)
    const at = await page.evaluate(([name, part]) => {
      const host = document.querySelector(`[data-host="tag-${name}"]`), text = host.querySelector('[data-tag-text]'), frame = host.querySelector('[data-field-mode]').getBoundingClientRect(), r = part === 'frame' ? { ...frame.toJSON(), left: frame.right - 6 } : (part === 'clear' ? host.querySelector('[data-field-clear] button') : text.closest('[data-tag-root]')).getBoundingClientRect()
      return { x: part === 'frame' ? r.left : r.left + r.width / 2, y: r.top + r.height / 2, cut: text.scrollWidth > text.clientWidth }
    }, [name, part])
    await page.mouse.move(at.x, at.y, { steps: 3 })
    await page.waitForFunction(() => document.querySelector('[role="tooltip"]'), null, { timeout: wait }).catch(() => {}) // 滑過停 500 才出;不該出的等滿才算
    await d.settle()
    return { ...at, tip: await page.evaluate((name) => { const tips = [...document.querySelectorAll('[role="tooltip"]')], host = document.querySelector(`[data-host="tag-${name}"]`); return tips.map((t) => t.textContent).join('|') + (tips.length ? ` ${window.tipGap(host.querySelector('[data-value-by-field]') ? host.querySelector('[data-field-mode]') : host.querySelector('[data-tag-root]'))}` : '') }, name) }
  }
  const expanded = () => page.evaluate(() => document.querySelector('[data-host="tag-long"] [role="combobox"]').getAttribute('aria-expanded') === 'true')
  const tagFits = await overTag('fits', { wait: 900 }), tagLong = await overTag('long')
  needs(tagLong.cut && !tagFits.cut, 'truncatedTag:長的標籤沒有被截,或短的被截了', { tagLong, tagFits })
  await page.mouse.click(tagLong.x, tagLong.y); await d.settle()
  const tagPress = { open: await expanded(), tip: (await overTag('long', { wait: 900 })).tip, stillOpen: await expanded() }
  await d.press('Escape'); await away()
  const TAG_CASES = ['edit', 'readonly', 'disabled'].flatMap((mode) => ['sm', 'md', 'lg'].map((size) => `${mode}-${size}`)), tagTips = {}
  for (const name of TAG_CASES) {
    const over = await overTag(name)
    needs(over.cut, `truncatedTag:${name} 的標籤沒有被截`, over)
    tagTips[name] = over.tip
    if (name.endsWith('md')) tagTips[`${name} 框邊`] = (await overTag(name, { part: 'frame' })).tip
  }
  const tagClear = (await overTag('clear', { part: 'clear' })).tip
  await away()
  // 鍵盤:一個欄位一個停點,停上去就出;停用的不停,最後一下落在下一欄(複選)
  await d.focus('[data-host="tag-fits"] [role="combobox"]')
  const tagStops = []
  for (let i = 0; i < 7; i++) {
    await d.press('Tab')
    tagStops.push(await page.evaluate(() => { const el = document.activeElement, tips = [...document.querySelectorAll('[role="tooltip"]')]; return [el.closest('[data-host]')?.dataset.host.slice(4), el.hasAttribute('data-field-mode') ? '' : '裡面', tips.map((t) => t.textContent).join('|'), tips.length ? window.tipGap(el.closest('[data-field-mode]')) : ''].join(' ').trim() }))
  }
  check('T-truncated-tag', 'contract', '單選用標籤顯示,字放不下(編輯、唯讀、停用 × 三種尺寸)→ 滑過標籤或框裡別處、鍵盤停上去,都只出一個提示、寫的是全文、離外框 8px;標籤自己不多一個 Tab 停點;清除 × 只出它自己的;放得下 → 不出;點標籤照樣開清單,清單開著時滑過不出(修前:由標籤自己出,離外框剩 2 或 4)',
    tagLong.tip === `${LONG_LINK_TEXT} 8` && tagFits.tip === '' && tagPress.open && tagPress.stillOpen && tagPress.tip === ''
    && Object.values(tagTips).every((tip) => tip === `${LONG_LINK_TEXT} 8`) && tagClear.startsWith('清除') && !tagClear.includes('|')
    && tagStops.slice(0, 6).join() === TAG_CASES.slice(0, 6).map((name) => `${name}  ${LONG_LINK_TEXT} 8`).join() && tagStops[6].startsWith('multi'), { long: tagLong.tip, fits: tagFits.tip, ...tagPress, tagTips, tagClear, tagStops })
  // 編輯中的標籤按下去是開關清單:游標跟外框一樣是手指,欄位內可以打字的那一格是文字游標
  const cursors = await page.evaluate(() => Object.fromEntries(['long', 'multi', 'people'].map((name) => { const host = document.querySelector(`[data-host="tag-${name}"]`), of = (sel) => { const el = host.querySelector(sel); return el && getComputedStyle(el).cursor }; return [name, [of('[role="combobox"]'), of('[data-tag-text]'), of('input[aria-autocomplete]')].join()] })))
  check('T-tag-cursor', 'contract', '編輯中的單選、複選、選人的標籤,游標跟外框一樣是手指;欄位內可以打字的那一格是文字游標(修前:標籤上是文字游標)', cursors.long === 'pointer,pointer,' && cursors.multi === 'pointer,pointer,text' && cursors.people === 'pointer,pointer,', cursors)

  // ── T-tag-tip-side ──(清單往上開時,標籤的全文不蓋清單)
  const upTip = {}
  for (const name of ['up', 'upwrap']) {
    await d.focus(`[data-host="tag-${name}"] [role="combobox"]`); await d.press('Enter')
    const { tip } = await overTag(name)
    upTip[name] = [tip.replace(/ -?\d+$/, ''), await page.evaluate(() => { const box = (role) => document.querySelector(`[role="${role}"]`)?.closest('[data-side]'), tip = box('tooltip'), list = box('listbox'), a = tip?.getBoundingClientRect(), b = list?.getBoundingClientRect(); return `清單 ${list?.dataset.side}、提示 ${tip?.dataset.side}、${a && b && a.top < b.bottom && b.top < a.bottom ? '蓋到清單' : '沒蓋到'}` })].join(' ')
    await d.press('Escape'); await away()
  }
  const upText = '1 區經銷通路季度促銷活動專案與後續檢討報告'
  check('T-tag-tip-side', 'contract', '複選的清單往上開 → 滑過標籤,全文出在下面、不蓋清單(修前:蓋住清單最下面那一列);換行、打字的地方在這顆標籤下面 → 留在上面,不蓋正在打的字', upTip.up === `${upText} 清單 top、提示 bottom、沒蓋到` && upTip.upwrap === `${upText} 清單 top、提示 top、蓋到清單`, upTip)

  // ── T-tag-tip-open ──(滑鼠停在標籤上、提示已經出來,用鍵盤打開清單;點開的那一種 Radix 自己會收)
  const openTip = {}
  for (const [name, key] of [['long', 'Enter'], ['long', 'ArrowDown'], ['up', 'Enter'], ['up', 'ArrowDown']]) {
    const state = () => page.evaluate((name) => `提示 ${document.querySelectorAll('[role="tooltip"]').length}、清單${document.querySelector(`[data-host="tag-${name}"] [role="combobox"]`).getAttribute('aria-expanded') === 'true' ? '開' : '關'}`, name)
    await d.focus(`[data-host="tag-${name}"] [role="combobox"]`); await overTag(name)
    const before = await state()
    await d.press(key); await d.settle()
    openTip[`${name} ${key}`] = `${before} → ${await state()}`
    // Esc 之後焦點回到欄位,提示又出來;滑鼠一下跳走時 Radix 還留著它,再動一下才收。等它真的收掉再量下一格:
    // 不等的話,overTag 看到的是這一個舊的,它收掉、滑過的那一個要重新等 500 毫秒才出(Radix Tooltip 1.5.3 起;1.5.1 是馬上再出),中間那一刻讀到的是 0
    await d.press('Escape'); await away(); await page.mouse.move(VIEWPORT.width - 9, VIEWPORT.height - 30)
    await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('T-tag-tip-open:滑鼠移開之後提示沒收,下一格沒有乾淨的起點') })
  }
  // 按鍵之前提示沒出來 = 這一列紅,不是儀器失效:「標籤收不到滑鼠」那一種弄壞就是這樣(同 T-truncated-tag 的判法)
  needs(Object.values(openTip).every((seen) => seen.includes('、清單關 →')), 'T-tag-tip-open:按鍵之前清單已經開著', openTip)
  check('T-tag-tip-open', 'contract', '單選、複選的標籤:提示已經出來、滑鼠不動,按 Enter 或 ↓ 打開清單 → 提示收掉(修前:一直留著,清單往上開時蓋住 54px)', Object.values(openTip).every((seen) => seen === '提示 1、清單關 → 提示 0、清單開'), openTip)
  })

  await part(STYLED, async () => {
  // ── T-truncated-mode ──(停用、唯讀、檢視換成可編輯之後,鍵盤一路停過去;區間有起、訖兩個停點)
  const switched = {}
  for (const from of ['disabled', 'readonly', 'view']) {
    await scene('truncatedModes'); await page.evaluate((mode) => window.__fieldMode(mode), from); await d.settle()
    await page.waitForTimeout(200) // 固定等待:掛上 100 毫秒後會再量一次,等它量完才換
    await page.evaluate(() => window.__fieldMode('edit')); await d.settle(); await d.focus('[data-host-before]')
    for (let i = 0; i < 12; i++) {
      await d.press('Tab')
      const stop = await page.evaluate(() => {
        const el = document.activeElement, part = [...el.querySelectorAll('.truncate')].find((node) => node.scrollWidth > node.clientWidth)
        return { end: el.hasAttribute('data-host-after'), at: el.closest('[data-host]')?.dataset.host ?? null, clipped: part?.textContent ?? null, tips: [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent).join('|') }
      })
      if (stop.end) break
      if (stop.clipped) (switched[from] ??= []).push(stop)
    }
  }
  needs(['disabled', 'readonly', 'view'].every((from) => switched[from]?.map((s) => s.at).join() === 'select,any,date,range,range,time'), 'truncatedModes:換成可編輯之後,沒有依序停到六個放不下的停點', switched)
  check('T-truncated-mode', 'contract', '單選、不限、日期、日期區間、時間欄位從停用、唯讀、檢視換成可編輯,字放不下 → 鍵盤停上去只有一個提示、寫的是全文(修前:單選、日期、日期區間不出)', Object.values(switched).flat().every((s) => s.tips === s.clipped), switched)
  })

  await part(STYLED, async () => {
  // ── T-truncated-cell ──(clipped = 格裡被截、而且不在另一個停點(頭像、標籤)裡的字;hidden = 停上去之前沒有整格露出來,要捲)
  await scene('truncatedCells'); await d.focus('[data-host-before]')
  const cells = []
  for (let i = 0; i < 40; i++) {
    const before = await page.evaluate(() => { const right = document.querySelector('[data-host-before]').getBoundingClientRect().left + 240; return [...document.querySelectorAll('[data-cell-id]')].filter((c) => c.getBoundingClientRect().right > right + 1).map((c) => c.dataset.cellId) })
    await d.press('Tab'); await d.settle()
    const stop = await page.evaluate(() => {
      const el = document.activeElement
      const part = [...el.querySelectorAll('.truncate')].find((node) => node.scrollWidth > node.clientWidth && node.closest('[tabindex]') === el), tips = [...document.querySelectorAll('[role="tooltip"]')]
      return { end: el.hasAttribute('data-host-after'), cell: el.dataset.cellId ?? null, inCell: !!el.closest('[data-cell-id]'), clipped: part?.textContent ?? null, tips: tips.map((t) => t.textContent), said: tips.some((t) => (el.getAttribute('aria-describedby') ?? '').split(' ').includes(t.id)) }
    })
    if (stop.end) break
    if (stop.inCell) cells.push({ ...stop, hidden: before.includes(stop.cell) })
  }
  const cellStops = cells.filter((s) => s.cell), cutCells = cellStops.filter((s) => s.clipped)
  needs(cellStops.length === 10 && cutCells.map((s) => s.cell).join() === 'r1:name,r1:step,r1:total,r1:owner' && cutCells.some((s) => s.hidden) && cells.length > 10, 'truncatedCells:沒有依序停到十格,或被截的不是前四格,或沒有一格是捲進來的', cells)
  await scene('truncatedStops'); await scene('truncatedCells'); await page.evaluate(() => { document.querySelector('[data-host-before]').focus() })
  let escStop = null
  for (let i = 0; i < 12 && !escStop; i++) { await d.press('Tab'); if (await page.evaluate(() => document.activeElement.dataset.cellId === 'r1:name')) escStop = true }
  // 提示開著時換資料(不碰鍵盤滑鼠,表格只畫這一次)
  const live = []
  for (const name of ['第二份倉庫盤點結果與補貨建議的說明全文', '螺絲', LONG_LINK_TEXT]) {
    await page.evaluate((next) => window.__cellName(next), name); await d.settle()
    live.push(await page.evaluate((next) => ({ next, on: document.activeElement.dataset.cellId ?? null, shown: document.activeElement.textContent, tips: [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent) }), name))
  }
  needs(live.every((s) => s.on === 'r1:name' && s.shown === s.next), 'truncatedCells:換資料之後格子沒有換字,或焦點離開了那一格', live)
  check('T-truncated-cell-live', 'contract', '格子的提示開著時,資料從外面換掉 → 提示跟著換成新的字;換成放得下的 → 收掉;再換回放不下的 → 又出(修前:停在舊的字)',
    live.map((s) => s.tips.join('|')).join() === [live[0].next, '', live[2].next].join(), live)
  await d.settle(); const tipCount = () => page.evaluate(() => document.querySelectorAll('[role="tooltip"]').length)
  const beforeEsc = await tipCount(); await d.press('Escape'); await d.settle()
  const afterEsc = { tips: await tipCount(), on: await page.evaluate(() => document.activeElement.dataset.cellId ?? null) }
  check('T-truncated-cell', 'contract', '就地編輯的格子、字放不下 → 鍵盤停上去只有一個提示、寫的是全文,捲進來的格也有,讀屏不多念;放得下 → 不出;Esc 收掉提示、焦點不動(修前:只有滑過看得到)',
    cellStops.every((s) => s.tips.join('|') === (s.clipped ?? '') && !s.said) && beforeEsc === 1 && afterEsc.tips === 0 && afterEsc.on === 'r1:name', { cells, beforeEsc, afterEsc })
  })

  await part(async () => {
  // ── F-remove ──
  // 焦點在列上、按 × 時按鈕不拿焦點(Safari / macOS 點按鈕的行為;Chromium 的真滑鼠會在 mousedown 把焦點給那顆 ×,量不到「基準是誰」)
  // → 用元素自己的 click() 派發,焦點留在列上
  await scene('remove')
  await d.focus('[data-file-upload-list] [role="row"]')
  await page.$eval('[data-collection-remove]', (button) => button.click()); await d.settle(); await d.focusStable()
  s = await snap('remove')
  check('F-remove', 'contract', 'FileUpload 焦點在列上、點第一項的 ×(按鈕不拿焦點,同 Safari)→ 剩 2 項,焦點接到下一顆 ×(「移除 mockup.png」),不是上傳鈕',
    s.removes === 2 && s.onRemove && s.label === '移除 mockup.png', s)
  })

  await part(STYLED, async () => {
  // ── F-remove-outside ──
  // 每一格:在哪、焦點放在哪一顆 × 上、從外面拿掉哪幾項(lock = 沒拿掉、變成不能移除)、焦點該到哪
  const cells = [
    ['tags', 'Beta', ['b'], '移除 Gamma'], ['tags', 'Gamma', ['c'], '移除 Beta'], ['tags', 'Alpha', ['a', 'b', 'c'], '標籤'], ['tags', 'Beta', 'lock', '移除 Gamma'], ['tags', null, ['b'], '之後'],
    ['wrap', 'Beta', ['b'], '移除 Gamma'], ['wrap', 'Alpha', ['a', 'b', 'c'], '換行'],
    ['people', 'Beta', ['b'], '移除 Gamma'], ['people', 'Alpha', ['b', 'c'], '人員'], // 剩 Alpha 一個人:頭像換成姓名,× 不見了
    ['files', 'Beta', ['b'], '移除 Gamma'], ['files', 'Alpha', ['a', 'b', 'c'], '訊息'],
    ['card', 'Gamma', ['c'], '收起來的'], ['files-card', 'Gamma', ['c'], '窄的'],
  ]
  const landed = []
  for (const [host, from, gone, want] of cells) {
    await scene('outside')
    const card = host.endsWith('card')
    if (card) { await page.hover(`[data-host="${host}"] [data-overflow-indicator]`); await page.waitForSelector('[data-radix-popper-content-wrapper] [data-collection-remove]', { timeout: WAIT_CAP_MS }) }
    const box = card ? '[data-radix-popper-content-wrapper]' : `[data-host="${host}"]`
    await d.focus(from ? `${box} [data-collection-remove][aria-label="移除 ${from}"]` : '[data-after]')
    const on = await page.evaluate(() => document.activeElement.getAttribute('aria-label'))
    needs(on === (from && `移除 ${from}`), `焦點沒有停在 ${host} 的「${from}」`, { on })
    await page.evaluate((ids) => (ids === 'lock' ? window.__lock('b') : window.__drop(...ids)), gone); await d.settle(); await d.focusStable()
    const at = await page.evaluate(() => { const el = document.activeElement; return el.closest('[data-host="files-card"]') && el.matches('textarea') ? '窄的' : el.getAttribute('aria-label') ?? (el.matches('[data-after]') ? '之後' : el.tagName) })
    landed.push({ host, from, gone, want, at })
  }
  check('F-remove-outside', 'contract', '焦點在標籤 / 人員 / 附件的 × 上,那一項從外面被拿掉(不是按 ×)→ 下一顆 × → 上一顆 → 欄位本身 / 輸入框(「+N」卡裡的也回欄位);× 自己不見(只剩一個人、那一項變成不能移除)也算;焦點在別處不動(修前:掉到頁面)',
    landed.every((c) => c.at === c.want), landed)
  })

  await part(STYLED, async () => {
  // ── F-fold-accordion ──
  const fold = () => page.evaluate(() => window.__fold())
  const enter = () => d.press('Enter')
  const cells = [
    ['從外面收起', '[aria-label="付款方式欄位"]', fold, '付款方式'],
    ['按「存這一段」', '[data-save="b"]', enter, '付款方式'],
    ['從裡面開的確認框按「送出」,同時收起', '[data-ask="b"]', async () => { await enter(); await page.waitForSelector('[data-yes]', { timeout: WAIT_CAP_MS }); await d.settle(); await d.focus('[data-yes]'); await enter() }, '付款方式'],
    ['標題同時停用', '[data-save="b"]', () => page.evaluate(() => window.__fold(true)), '通知'],
    ['產品自己搬到第一段', '[data-own="b"]', enter, '基本資料欄位'],
    ['焦點在別處', '[data-after]', fold, '之後'],
    ['思考塊:回覆完自己收起', '[data-save="b"]', fold, '思考過程', 'foldThinking'],
    ['思考塊:焦點在別處', '[data-after]', fold, '之後', 'foldThinking'],
  ]
  const landed = []
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion })
    for (const [how, from, act, want, name = 'foldAccordion'] of cells) {
      await scene(name)
      await d.focus(from); await act()
      await page.waitForFunction(() => !document.querySelector('[data-save="b"]'), null, { timeout: WAIT_CAP_MS }); await d.settle(); await d.focusStable()
      const at = await page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? (document.activeElement === document.body ? 'body' : document.activeElement.textContent))
      landed.push({ how, reducedMotion, want, at })
    }
  }
  await page.emulateMedia({ reducedMotion: null })
  check('F-fold-accordion', 'contract', '手風琴(可同時展開多段)裡焦點所在的那一段被產品收起 → 焦點到那一段的標題;標題同時停用 → 下一站;產品自己搬走、焦點在別處 → 不動;代理的思考塊回覆完自己收起 → 它的標題(修前:掉到 body)',
    landed.every((c) => c.at === c.want), landed)
  })

  await part(async () => {
  // ── C-composer-mouse / C-composer-keyboard ──
  await scene('composer')
  await d.click('textarea'); await d.type('hi')
  await page.click('button[aria-label="移除 brief.pdf"]'); await d.settle(); await d.focusStable()
  s = await snap('comp')
  check('C-composer-mouse', 'contract', 'AgentPanel 輸入盒 textarea 握著焦點時用滑鼠按附件 × → 附件移除、焦點與打到一半的字都留在 textarea(修前 body)',
    s.tags === 1 && s.value === 'hi' && s.active.startsWith('TEXTAREA'), s)
  })

  await part(async () => {
  await scene('composer')
  await d.focus('button[aria-label="移除 brief.pdf"]')
  await d.press('Enter')
  s = await snap('comp')
  check('C-composer-keyboard', 'contract', '焦點在第一顆附件 × 上按 Enter → 移除後焦點接到下一顆 ×(「移除 logo.svg」),不掉到 body',
    s.tags === 1 && s.active === 'BUTTON:移除 logo.svg', s)

  // ── F-month-nav ──(單月 navLayout="after" 與雙月 "around" 由 react-day-picker 兩段不同的程式畫)
  const monthNav = {}
  for (const name of ['monthNav', 'monthNavTwo']) {
    await scene(name)
    await d.focus('button[aria-label="下一個月"]')
    monthNav[name] = []
    for (let i = 0; i < 2; i += 1) {
      await d.press('Enter')
      monthNav[name].push(`${(await snap()).active} ${await page.locator('[data-shown-month]').textContent()}`)
    }
  }
  check('F-month-nav', 'contract', 'DateGrid(單月、雙月)焦點在 › 連按兩下 Enter → 前進兩個月、焦點一直留在 ›(修前第一下就掉到 body)',
    Object.values(monthNav).every((steps) => steps.join() === 'BUTTON:下一個月 2026-8,BUTTON:下一個月 2026-9'), monthNav)
  })

  await part(async () => {
  // ── F-list-active ──
  await scene('city')
  await d.focus('[data-city="plain"] [role="combobox"]'); await d.press('Enter')
  await waitSel('[role="option"]', '城市 Select 沒開')
  const openedOn = await activeOption()
  await d.press('ArrowDown')
  const movedTo = await activeOption()
  needs(openedOn.highlighted === 'Bar Exchange' && movedTo.highlighted === '日本', '城市 Select 的反白沒有從第一項走到第二項', { openedOn, movedTo })
  check('F-list-active', 'contract', '不可打字的 Select 一打開,握著焦點的元素就帶 aria-activedescendant 指到反白那一項;按 ↓ 之後照跟(修前打開時指不到)',
    [openedOn, movedTo].every((s) => s.points === s.highlighted), { openedOn, movedTo })
  await d.press('Escape')
  })

  await part(async () => {
  // ── V-search-trim / V-search-order(選值清單)、V-command-trim / V-command-order(直接用 Command)──
  // 群組標題 + 選項,照 DOM 順序(= 看到的順序);cmdk 把沒有命中的群組留在 DOM 加 hidden
  const listed = () => page.evaluate(() => [...document.querySelectorAll('[cmdk-list] [cmdk-group-heading], [cmdk-list] [cmdk-item]')]
    .filter((el) => !el.closest('[hidden]')).map((el) => el.textContent.trim()).join(','))
  const ORIGINAL = '北美,Bar Exchange,亞洲,日本,Bukhara East,Beijing,歐洲,Berlin'
  // 打「b」、再打「e」、再清空:打字前、兩次打字後、清空後各讀一次順序,加上清空後的反白與焦點
  const typeThenClear = async () => {
    const original = await listed()
    needs(original === ORIGINAL, '城市清單打開時不是預期的順序,量不到有沒有還原', { original })
    await d.type('b')
    const first = await listed()
    await d.type('e')
    const typed = await listed()
    await d.clearFocused()
    const after = await activeOption()
    return { first, typed, cleared: await listed(), highlighted: after.highlighted, active: after.focused }
  }
  const isRestored = (r) => r.cleared === ORIGINAL && r.highlighted === 'Bar Exchange' && r.active.startsWith('INPUT')

  await scene('city')
  await d.focus('[data-city="search"]'); await d.press('Enter')
  await waitSel('[cmdk-input]', '城市選單的搜尋框沒開')
  const selectOrder = await typeThenClear()
  check('V-search-order', 'contract', '選值清單打「b」→ 留下的照原順序(Bukhara East 仍在 Beijing 前)、接著打「e」→ 只剩含有「be」的;清空 → 整份回來、順序跟打字前逐項相同,反白在第一項、焦點仍在搜尋框',
    selectOrder.first === '北美,Bar Exchange,亞洲,Bukhara East,Beijing,歐洲,Berlin,建立 b' && selectOrder.typed === '亞洲,Beijing,歐洲,Berlin,建立 be' && isRestored(selectOrder), selectOrder)
  await d.type('日本 ')
  const trailing = await listed()
  await d.clearFocused(); await d.type('user ')
  const creating = await listed()
  await d.press('Escape')
  check('V-search-trim', 'contract', '浮層內搜尋「日本 」(字尾多一個空白)照樣找到日本;「user 」找不到但仍有「建立 user」那一列',
    trailing === '亞洲,日本' && creating === '建立 user', { trailing, creating })

  await scene('cityCommand')
  await d.focus('[data-city="command"]')
  const commandOrder = await typeThenClear()
  // 重排是 cmdk 自己的行為:沒有重排就證明不了「清空後有還原」
  needs(commandOrder.typed.includes('Beijing,Bukhara East'), 'Command 打「be」後順序沒有變,量不到還原', commandOrder)
  check('V-command-order', 'contract', '直接用 Command 的清單打「be」(命中的往前排)再清空 → 群組與選項回到原本的順序、反白在第一項、焦點仍在搜尋框',
    isRestored(commandOrder), commandOrder)
  await d.type('日本 ')
  const commandTrailing = await listed()
  await d.clearFocused()
  check('V-command-trim', 'contract', '直接用 Command 的清單打「日本 」(字尾多一個空白)照樣找到日本', commandTrailing === '亞洲,日本', { commandTrailing })
  })

  await part(async () => {
  // ── V-command-row:清空搜尋的就是列裡的那顆鈕 ──
  const pinned = {}
  for (const [by, press] of [['鍵盤', async () => { await d.press('ArrowRight'); await d.press('Enter') }], ['滑鼠', () => d.click('button[aria-label="釘選 Berlin"]')]]) {
    await scene('pinCommand')
    await d.focus('[data-city="pin"]'); await d.type('berlin')
    const before = await page.evaluate(() => { const b = document.querySelector('button[aria-label="釘選 Berlin"]'); window.__pin = b; return { rows: document.querySelectorAll('[cmdk-item]').length, there: !!b } })
    needs(before.rows === 1 && before.there, '打「berlin」後不是只剩那一列,量不到', before)
    await press()
    pinned[by] = await page.evaluate(() => ({ rows: document.querySelectorAll('[cmdk-item]').length, query: document.querySelector('[data-city="pin"]').value,
      active: window.__describe(document.activeElement), same: document.activeElement === window.__pin, row: window.__pin.closest('[cmdk-item]')?.textContent.trim() ?? null }))
    needs(pinned[by].rows === 5 && pinned[by].query === '', by + ':按了列裡的鈕,搜尋沒有清空', pinned[by])
  }
  check('V-command-row', 'contract', '打「berlin」、走到那一列的鈕按下去(順手清空搜尋)→ 整份回來,焦點仍在同一顆鈕、那一列寫著「已釘選」;鍵盤與滑鼠都是',
    Object.values(pinned).every((r) => r.same && r.active === 'BUTTON:釘選 Berlin' && r.row.includes('已釘選')), pinned)
  })

  await part(STYLED, async () => {
  // ── V-command-empty:0 筆時放了比外框高的內容 ──
  await scene('emptyPanel')
  await d.click('[data-open]'); await waitSel('[data-city="panel"]', '指令面板沒開')
  const panelHeight = () => page.evaluate(() => document.querySelector('[role="dialog"]').offsetHeight)
  const full = await panelHeight()
  await d.type('沒有這個城市')
  await waitSel('[data-out]', '0 筆時的內容沒有出現')
  const at = await page.evaluate(() => { const r = document.querySelector('[data-out]').parentElement.getBoundingClientRect(), p = document.querySelector('[role="dialog"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40, taller: r.height > p.height + 100 } })
  needs(at.taller, '放的內容沒有比外框高,量不到', at)
  await page.mouse.move(at.x, at.y); await page.mouse.wheel(0, 2000); await d.settle()
  const askShown = await page.evaluate(() => { const b = document.querySelector('[data-out]').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('[data-out]') !== null && b.bottom <= document.querySelector('[role="dialog"]').getBoundingClientRect().bottom })
  const empty = { full, now: await panelHeight(), askShown }
  check('V-command-empty', 'contract', '指令面板 0 筆時放了比外框高的說明 → 外框高跟原本一樣,滾輪捲得到最底下的按鈕', empty.now === empty.full && empty.askShown, empty)
  await d.focus('[data-city="panel"]'); await d.press('Escape')
  })

  await part(STYLED, async () => {
  // ── F-scroll-away(BL-1234;popover.spec.md「錨點只露一小條」、data-table.spec.md「握著焦點的那一列也不會被捲走」)──
  const OPENER = '[data-row-index="2"] button[aria-label="更多動作:第 3 筆"]'
  const farTop = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('main *')].map((e) => e.scrollTop)))
  /** 用滾輪捲到 `to`(每格 `step`),等捲動位置真的到了 */
  const wheelTo = async (to, step) => {
    for (let at = await farTop(), n = 0; at !== to; n++) {
      if (n > 200) throw new InstrumentError(`滾輪捲不到 ${to}(停在 ${at})`)
      const by = Math.sign(to - at) * Math.min(step, Math.abs(to - at))
      await page.mouse.wheel(0, by)
      await page.waitForFunction((want) => Math.max(...[...document.querySelectorAll('main *')].map((e) => e.scrollTop)) === want, at + by, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`滾一格 ${by} 之後位置不對`) })
      at += by
    }
    await d.settle(); await d.focusStable()
  }
  /** 正在看的那一列(畫面正中間;認資料的列,不認第幾列)離表頭幾 px */
  const watched = (name) => page.evaluate((name) => {
    const box = document.querySelector('[data-datatable-hscroll], [data-away-box]'), { top, height } = box.getBoundingClientRect(), from = box.querySelector('[role=columnheader]')?.getBoundingClientRect().bottom ?? top
    const rows = [...box.querySelectorAll('[data-row-index]')].map((el) => ({ name: el.textContent.match(/第 \d+ 筆/)?.[0], ...el.getBoundingClientRect().toJSON() })).filter((r) => r.name)
    const row = rows.find((r) => (name ? r.name === name : r.top <= top + height / 2 && r.bottom > top + height / 2))
    return row ? { name: row.name, at: Math.round((row.top - from) * 10) / 10 } : null
  }, name)
  /** 換資料之後正在看的那一列有沒有留在原處 */
  const viewAfter = async (was) => { const now = await watched(was.name); return !now ? `,${was.name}不見了` : Math.abs(now.at - was.at) <= 1 ? ',畫面沒動' : `,畫面移了 ${Math.round(now.at - was.at)}` }
  const watching = async () => { const row = await watched(); if (!row) throw new InstrumentError('畫面正中間找不到一列'); return row }
  /** 焦點還是不是同一個、浮層看不看得到、捲動位置 */
  const awayState = () => page.evaluate(() => {
    const layer = document.querySelector('[data-away-layer]'), look = layer && getComputedStyle(layer)
    return { held: document.activeElement === window.__held, now: window.__describe(document.activeElement), shown: look ? look.visibility === 'visible' && Number(look.opacity) === 1 && look.pointerEvents !== 'none' : null }
  })
  const openThen = async (kind, how) => {
    await scene('scrollAway-' + kind)
    if (how === 'mouse') await d.click(OPENER)
    else { await d.focus(OPENER); if (how === 'key') await d.press('Enter') }
    if (how !== 'focus') await waitSel('[data-away-layer][data-state="open"]', '列上的「⋯」沒打開')
    const box = await page.evaluate(() => { const r = document.querySelector('[data-row-index="2"]').getBoundingClientRect(); window.__held = document.activeElement; return { x: r.left + 40, y: r.bottom + 120 } })
    await page.mouse.move(box.x, box.y)
  }
  const openCard = async () => {
    await scene('scrollAway-card'); await waitSel('[data-away-layer][data-state="open"]', '名片沒打開'); await d.settle()
    await d.click('[data-away-layer] button')
    const box = await page.evaluate(() => { const r = document.querySelector('[data-row-index="6"]').getBoundingClientRect(); window.__held = document.activeElement; return { x: r.left + 40, y: r.bottom - 10, inside: !!document.activeElement.closest('[data-away-layer]') } })
    if (!box.inside) throw new InstrumentError('滑鼠點過名片裡的按鈕,焦點沒有進去')
    await page.mouse.move(box.x, box.y)
  }
  const away = {}
  for (const [kind, how, step] of [['menu', 'mouse', 60], ['menu', 'mouse', 200], ['menu', 'mouse', 700], ['menu', 'key', 60], ['menu', 'key', 200], ['menu', 'key', 700], ['menu', 'key', 2400], ['popover', 'mouse', 200], ['anchored', 'mouse', 200], ['menu', 'focus', 200], ['list', 'key', 200]]) {
    await openThen(kind, how); await wheelTo(1400, Math.min(step, 1400))
    const gone = await awayState(), kept = await farTop()
    await wheelTo(0, step)
    const back = await awayState()
    let line = `捲走${gone.held && kept === 1400 ? '還在' : '→' + gone.now}${gone.shown ? '(畫面上還看得到)' : ''},捲回${back.held ? '還在' : '→' + back.now}${back.shown === false ? '(還藏著)' : ''}`
    if (how !== 'focus') { await wheelTo(1400, 1400); await d.press('Escape'); await d.settle(); await d.focusStable(); line += `,捲走按 Esc →${await page.evaluate((s) => (document.activeElement === document.querySelector(s) ? '⋯' : window.__describe(document.activeElement)), OPENER)}` }
    away[`${kind} ${how} ${step}`] = line
  }
  // 產品把焦點移走了 → 不留那一列、也不搶
  await openThen('menu', 'focus'); await d.focus('[data-act="elsewhere"]'); await wheelTo(1400, 200)
  away['焦點已在別處'] = await page.evaluate((s) => `${window.__describe(document.activeElement)},那一列${document.querySelector(s) ? '還留著' : '拆掉'}`, OPENER)
  // 看不到的選單、名片:Enter 不執行,只把那一列捲回來;看得到之後再按才執行
  for (const [what, open] of [['選單', () => openThen('menu', 'key')], ['名片', openCard]]) {
    await open(); await wheelTo(1400, 200)
    const calls = () => page.evaluate(() => window.__calls.awayCopy ?? 0), before = await calls()
    await d.press('Enter'); await d.settle(); await d.focusStable()
    const once = await calls() - before, returned = await awayState()
    await d.press('Enter'); await d.settle(); await d.focusStable()
    away[`${what}看不到時按 Enter`] = `執行 ${once} 次,${returned.shown ? '捲回來看得到' : '還看不到'}、焦點${returned.held ? '還在' : '→' + returned.now},再按一次執行 ${await calls() - before} 次`
  }
  // 捲走之後資料重抓(列 id 不變、物件全換)、前面插一列 → 焦點還在,正在看的地方不動
  for (const [what, how, change] of [['重抓', 'key', 'reload'], ['重抓', 'focus', 'reload'], ['前面插一列', 'key', 'prepend'], ['前面插一列', 'focus', 'prepend'], ['前面插一列、中途重來一遍', 'key', 'redone'], ['前面插一列、中途重來一遍', 'focus', 'redone']]) {
    await openThen('menu', how); await wheelTo(1400, 200); const was = await watching(); await page.evaluate((c) => window.__refresh(c), change); await d.settle(); await d.focusStable()
    const s = await awayState(); away[`捲走後資料${what},${how}`] = (s.held ? '還在' : '→' + s.now) + await viewAfter(was)
  }
  // 捲走之後那一列被別人刪掉 → 焦點接到別列的「⋯」,正在看的地方不動
  for (const how of ['key', 'focus']) {
    await openThen('menu', how); await wheelTo(1400, 200); const was = await watching(); await page.evaluate(() => window.__refresh('drop')); await d.settle(); await d.focusStable()
    away[`捲走後被刪,${how}`] = await page.evaluate(() => `${window.__describe(document.activeElement).startsWith('BUTTON:更多動作:') ? '接到別列的 ⋯' : '→' + window.__describe(document.activeElement)}`) + await viewAfter(was)
  }
  // 一般清單(列一直都在、焦點由產品自己接):同樣只看正在看的地方動不動
  for (const [what, change] of [['前面插一列', 'prepend'], ['被刪', 'drop']]) {
    await openThen('list', 'key'); await wheelTo(1400, 200); const was = await watching(); await page.evaluate((c) => window.__refresh(c), change); await d.settle(); await d.focusStable()
    away[`一般清單捲走後${what}`] = (await viewAfter(was)).slice(1)
  }
  const FIXED = { '焦點已在別處': 'INPUT:搜尋,那一列拆掉', ...Object.fromEntries(['選單', '名片'].map((w) => [`${w}看不到時按 Enter`, '執行 0 次,捲回來看得到、焦點還在,再按一次執行 1 次'])), ...Object.fromEntries(['重抓', '前面插一列', '前面插一列、中途重來一遍'].flatMap((w) => ['key', 'focus'].map((how) => [`捲走後資料${w},${how}`, '還在,畫面沒動']))), '一般清單捲走後前面插一列': '畫面沒動', '一般清單捲走後被刪': '畫面沒動', '捲走後被刪,key': '接到別列的 ⋯,畫面沒動', '捲走後被刪,focus': '接到別列的 ⋯,畫面沒動' }
  const KEPT = '捲走還在,捲回還在', ESC = ',捲走按 Esc →⋯'
  check('F-scroll-away', 'contract', '列上的「⋯」開著選單 / Popover、或焦點只停在它上面時,把那一列捲走 → 焦點不掉到頁面最外層、捲動位置不變、浮層看不到;捲回來接著用;捲走時按 Esc → 回「⋯」。看不到時按 Enter 不執行、只捲回來(選單、名片);資料重抓、前面插一列焦點還在;那一列被別人刪掉就接到別列;三種都一樣,正在看的那一列離表頭的距離不變(一般清單也是)。焦點已在別處的不搶、那一列照常拆(修前六種滾法都掉到 body)',
    Object.entries(away).every(([k, v]) => v === (FIXED[k] ?? (k.includes('focus') ? KEPT : KEPT + ESC))), away)
  })

  await part(async () => {
  // ── F-remove-list-mid / -last / -empty / -outside(公開做法在產品自組清單上;keyboard-model-canonical.md「鍵盤移除接力」)──
  await scene('members')
  await d.focus('button[aria-label="移除 陳大文"]')
  await d.press('Enter')
  s = await snap('members')
  check('F-remove-list-mid', 'contract', '產品自組清單(三列 + 量寬用的隱形一份)焦點在中間那列的 × 按 Enter → 剩 2 列,焦點接到下一列的 ×(「移除 張美玲」)',
    s.rows === 2 && s.active === 'BUTTON:移除 張美玲', s)
  })

  await part(async () => {
  await scene('members')
  await d.focus('button[aria-label="移除 張美玲"]')
  await d.press('Enter')
  s = await snap('members')
  check('F-remove-list-last', 'contract', '焦點在最後一列的 × 按 Enter → 剩 2 列,焦點接到上一列的 ×(「移除 陳大文」);列後面那一份隱形的 × 不算落點、焦點不落 body',
    s.rows === 2 && s.active === 'BUTTON:移除 陳大文', s)
  })

  await part(async () => {
  await scene('members')
  await d.focus('button[aria-label="移除 王小明"]')
  const emptySteps = []
  for (let i = 0; i < 3; i += 1) { await d.press('Enter'); emptySteps.push(await snap('members')) }
  check('F-remove-list-empty', 'contract', '焦點在第一列的 × 連按三下 Enter → 依序接到「移除 陳大文」「移除 張美玲」,清單清空後回退路(「新增成員」輸入框);焦點從不落 body',
    emptySteps[0].active === 'BUTTON:移除 陳大文' && emptySteps[1].active === 'BUTTON:移除 張美玲' && emptySteps[2].rows === 0 && emptySteps[2].active === 'INPUT:新增成員' && neverBody(emptySteps), emptySteps)
  })

  await part(async () => {
  await scene('members')
  await d.click('input[aria-label="新增成員"]'); await d.type('lin')
  // 焦點在退路輸入框、按 × 不拿焦點(元素自己的 click(),同 Safari / 鍵盤以外的移除路徑)→ 公開做法不得把焦點搶到清單裡
  await page.$eval('button[aria-label="移除 陳大文"]', (button) => button.click()); await d.settle(); await d.focusStable()
  s = await snap('members')
  needs(s.removes === 1, '移除鈕的 click() 沒有呼叫到移除', s)
  check('F-remove-list-outside', 'contract', '焦點在退路輸入框(打了「lin」)時移除中間那列 → 剩 2 列,焦點與字都留在輸入框(焦點不在清單裡就不搶)',
    s.rows === 2 && s.active === 'INPUT:新增成員' && s.owner === 'lin', s)

  // ── F-remove-menu / F-remove-confirm(從 ⋯ 選單 / 確認框移除;BL-064)──
  // 用鍵盤在那一列的 ⋯ 上開選單(Enter 開、焦點在第一項),再走到第 item 項按 Enter
  })

  await part(async () => {
  await scene('rowMenu')
  await pickRowMenu('陳大文', 0)
  const menuSteps = [await snap('rowMenu')]
  await pickRowMenu('張美玲', 0)
  menuSteps.push(await snap('rowMenu'))
  needs(menuSteps[1].removes === 2, '⋯ 選單的「移除」沒有呼叫到移除', menuSteps)
  check('F-remove-menu', 'contract', '⋯ 選單直接移除中間那列(陳大文)→ 焦點接到下一列的 ⋯(張美玲);再移除最後一列(張美玲)→ 上一列的 ⋯(王小明);從不落 body(修前選單把焦點還給已移除的 ⋯ → body)',
    menuSteps[0].rows === 2 && menuSteps[0].active === 'BUTTON:更多動作:張美玲' && menuSteps[1].rows === 1 && menuSteps[1].active === 'BUTTON:更多動作:王小明' && neverBody(menuSteps), menuSteps)
  })

  await part(async () => {
  // ── F-remove-late(選單先關、焦點回到那一列的 ⋯,那一列晚一點才離開畫面)──
  const afterLateRemove = async (meanwhile, failedFirst) => {
    await scene('rowMenuLate')
    // 第一次刪除失敗(伺服器沒放行),清單在它後面多了一個人,再刪一次
    if (failedFirst) { await pickRowMenu('陳大文', 0); await d.settle(); await page.evaluate(() => window.__join()); await d.settle() }
    const before = failedFirst ? 4 : 3
    await pickRowMenu('陳大文', 0); await d.settle()
    const waiting = await snap('rowMenu')
    needs(waiting.rows === before && waiting.active === 'BUTTON:更多動作:陳大文', 'F-remove-late:選單關掉後焦點沒回到那一列的 ⋯,或那一列已經拿掉', waiting)
    if (meanwhile) await page.evaluate(meanwhile)
    await page.evaluate(() => window.__respond())
    await page.waitForFunction((n) => document.querySelectorAll('[data-menu-list] > li').length === n, before - 1, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('F-remove-late:那一列沒有拿掉') })
    await d.settle(); await d.focusStable()
    return (await snap('rowMenu')).active
  }
  const lateRemove = { stayed: await afterLateRemove(), left: await afterLateRemove(() => document.activeElement.blur()), again: await afterLateRemove(null, true) }
  check('F-remove-late', 'contract', '⋯ 選單移除中間那列、等伺服器回應才拿掉:焦點還在那一列 → 接到下一列的 ⋯(張美玲);等的時候使用者已經點了空白 → 不搶;第一次刪除失敗、後面多了一個人、再刪一次 → 接到新來的那個人(李雅婷)',
    lateRemove.stayed === 'BUTTON:更多動作:張美玲' && lost(lateRemove.left) && lateRemove.again === 'BUTTON:更多動作:李雅婷', lateRemove)
  })

  await part(async () => {
  await scene('rowMenu')
  const confirmSteps = []
  for (const name of ['張美玲', '王小明', '陳大文']) {
    await pickRowMenu(name, 1)
    await waitSel(DIALOG + '[data-state="open"]', '確認框沒開')
    await d.focus('[data-confirm]'); await d.press('Enter')
    await dialogGone(); await d.focusStable()
    confirmSteps.push(await snap('rowMenu'))
  }
  needs(confirmSteps[2].removes === 3, '確認框的「移除」沒有呼叫到移除', confirmSteps)
  check('F-remove-confirm', 'contract', '⋯ →「移除並通知…」開確認框按「移除」:最後一列(張美玲)→ 上一列的 ⋯(陳大文)、第一列(王小明)→ 下一列的 ⋯(陳大文)、清空 → 退路(「新增成員」);從不落 body(修前確認框把焦點還給已移除的 ⋯ → body)',
    confirmSteps[0].active === 'BUTTON:更多動作:陳大文' && confirmSteps[1].active === 'BUTTON:更多動作:陳大文' && confirmSteps[2].rows === 0 && confirmSteps[2].active === 'INPUT:新增成員' && neverBody(confirmSteps), confirmSteps)

  // ── F-table-fold(產品把上層收起;BL-1450)──
  })

  await part(async () => {
  const folded = {}, inner = () => window.__foldRows('g2'), outer = () => window.__foldRows('g1')
  for (const [name, from, act, on = 'tableFold'] of [['內層', '陳大文', inner], ['外層', '陳大文', outer], ['兩層一起', '陳大文', () => window.__foldRows('g1', 'g2')], ['移到收著的組', '張美玲', () => { window.__foldRows('g1'); window.__moveUnder() }], ['焦點在別處', null, outer],
    ['排序內層', '陳大文', inner, 'tableFoldSorted'], ['排序外層', '陳大文', outer, 'tableFoldSorted'], ['篩選內層', '陳大文', inner, 'tableFoldFiltered'], ['篩選外層', '陳大文', outer, 'tableFoldFiltered'],
    ['在別頁', '成員5', outer, 'tableFoldOtherPage']]) {
    await scene(on)
    await d.focus(from ? '[data-table-fold] [data-row-index] button[aria-label="移除 ' + from + '"]' : '[data-table-fold] input')
    if (on === 'tableFoldSorted') needs(await page.evaluate(() => { const t = document.querySelector('[data-table-fold]').textContent; return t.indexOf('王小明') < t.indexOf('比價小組') }), 'F-table-fold:排序沒有換掉子列的順序')
    await page.evaluate(act); await d.settle(); await d.focusStable()
    folded[name] = await page.evaluate(() => { const a = document.activeElement; return (a.getAttribute('aria-label') ?? (/table|grid/.test(a.getAttribute('role')) ? '表格本身' : a.tagName)) + (a.hasAttribute('aria-expanded') ? '|' + a.closest('[data-row-index]')?.textContent : '') })
  }
  check('F-table-fold', 'contract', 'DataTable 樹狀表焦點在子列的 ×,產品從外面把上層收起(或把那一列移到收著的組底下)→ 收起的那一列同一個控件;它沒有那一顆 → 它的展開鈕;好幾層一起收 → 最外面那一層;有排序、有篩選也一樣;那一列在別頁 → 表格本身;焦點在表格外不動;從不落 body',
    folded.外層 === '移除 採購組' && folded.兩層一起 === '移除 採購組' && folded.移到收著的組 === '移除 採購組' && folded.排序外層 === '移除 採購組' && folded.篩選外層 === '移除 採購組'
    && ['內層', '排序內層', '篩選內層'].every((k) => /\|比價小組/.test(folded[k]))
    && folded.在別頁 === '表格本身' && folded.焦點在別處 === '搜尋成員', folded)

  // ── F-remove-table-next / -prev / -empty(DataTable 內建接力;BL-062)──
  // 表頭有一份量欄寬用的隱形 rowActions(同名的 ×)→ 只找列裡的那一顆
  })

  await part(async () => {
  await scene('tableRemove')
  await d.focus(TABLE_X('陳大文')); await d.press('Enter')
  s = await snap('tableRemove')
  needs(s.removes === 1, '表格列的 × 沒有呼叫到移除', s)
  check('F-remove-table-next', 'contract', 'DataTable rowActions 的 ×(只更新資料、不呼叫公開做法)焦點在中間那列按 Enter → 剩 2 列,焦點接到下一列的 ×(「移除 張美玲」)',
    s.rows === 2 && s.active === 'BUTTON:移除 張美玲', s)
  })

  await part(async () => {
  await scene('tableRemove')
  await d.focus(TABLE_X('張美玲')); await d.press('Enter')
  s = await snap('tableRemove')
  check('F-remove-table-prev', 'contract', 'DataTable 焦點在最後一列的 × 按 Enter → 剩 2 列,焦點接到上一列的 ×(「移除 陳大文」)',
    s.rows === 2 && s.active === 'BUTTON:移除 陳大文', s)
  })

  await part(async () => {
  await scene('tableRemove')
  await d.focus(TABLE_X('王小明'))
  const tableSteps = []
  for (let i = 0; i < 3; i += 1) { await d.press('Enter'); tableSteps.push(await snap('tableRemove')) }
  check('F-remove-table-empty', 'contract', 'DataTable 焦點在第一列的 × 連按三下 Enter → 依序接到「移除 陳大文」「移除 張美玲」,清空後落在表格本身;焦點從不落 body',
    tableSteps[0].active === 'BUTTON:移除 陳大文' && tableSteps[1].active === 'BUTTON:移除 張美玲' && tableSteps[2].rows === 0 && tableSteps[2].onTable && neverBody(tableSteps), tableSteps)

  await scene('tableRemove')
  const menuSteps = []
  for (const name of ['王小明', '張美玲', '陳大文']) {
    await d.focus(`[data-table-remove] [data-row-index] button[aria-label="更多動作:${name}"]`); await d.press('Enter')
    await waitSel('[role="menuitem"]', '表格列的 ⋯ 選單沒開')
    await d.press('Enter')
    await page.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('⋯ 選單收不掉') })
    await d.settle(); await d.focusStable()
    menuSteps.push(await snap('tableRemove'))
  }
  needs(menuSteps[2].removes === 3 && menuSteps[2].rows === 0, '⋯ 選單的「移除」沒有把三列都拿掉', menuSteps)
  check('F-remove-table-empty-menu', 'contract', '同一張表改從每一列的 ⋯ 選單移除:第一列 → 下一列的 ⋯、最後一列 → 上一列的 ⋯、最後剩下的那一列 → 表格本身(不被搬到表格裡的下一站)',
    menuSteps[0].active === 'BUTTON:更多動作:陳大文' && menuSteps[1].active === 'BUTTON:更多動作:陳大文' && menuSteps[2].onTable && neverBody(menuSteps), menuSteps)
  })

  // ── F-remove-same-dialog(BL-1368)──
  // 要載樣式:沒有樣式時,表格量寬用的那一份隱形按鈕也算看得見
  await part(STYLED, async () => {
  const same = []
  for (const [where, id, how, want] of [
    ['table', 'p3', '移除', 'BUTTON:移除 陳大文'], ['table', 'p2', '更多', 'BUTTON:更多 張美玲'], ['table', 'p2', 'program', 'BUTTON:移除 張美玲'], ['table', 'all', 'program', '表格本身'],
    ['tree', 'p2', '移除', '列 p3'], ['tree', 'p3', '更多', '列 p2'], ['tree', 'p2', 'program', '列 p3'], ['tree', 'p2', 'move', '列 p2 的 移除 陳大文'],
  ]) {
    await scene('removeSame')
    const label = id === 'all' ? '下一頁' : `${how === 'program' || how === 'move' ? '移除' : how} ${{ p2: '陳大文', p3: '張美玲' }[id]}`
    const held = await page.evaluate(([root, name]) => {
      const el = [...document.querySelectorAll(`[data-same-${root}] button[aria-label="${name}"]`)].find((x) => getComputedStyle(x).visibility === 'visible')
      el?.focus()
      return document.activeElement === el && !!el
    }, [where, id === 'all' ? '第 1 頁' : label])
    needs(held || id === 'all', `焦點放不到 ${where} 的「${label}」`, { where, id, how })
    if (id === 'all') needs(await page.evaluate(() => { const el = document.querySelector('[data-same-table] nav button:not(:disabled)'); el?.focus(); return document.activeElement === el && !!el }), '分頁列沒有可以聚焦的按鈕', {})
    if (how === 'program') await page.evaluate((x) => window.__dropSame(x), id)
    else if (how === 'move') await page.evaluate((x) => window.__moveSame(x), id)
    else { await d.press('Enter'); if (how === '更多') { await waitSel('[role="menuitem"]', '⋯ 選單沒開'); await d.press('Enter') } }
    await waitSel('#scene-dialog[data-state="open"]', '對話框沒開')
    needs(await page.evaluate(() => !!document.activeElement?.closest('#scene-dialog')), '焦點沒有進對話框', { where, id, how })
    await d.press('Escape')
    await page.waitForSelector('#scene-dialog', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框關不掉') })
    await d.settle(); await d.focusStable()
    const got = await page.evaluate(() => { const el = document.activeElement; return el?.hasAttribute('data-data-table-outer') ? '表格本身' : el?.matches('[data-tree-row]') ? `列 ${el.dataset.treeRow}` : el?.closest('[data-tree-row]') ? `列 ${el.closest('[data-tree-row]').dataset.treeRow} 的 ${el.getAttribute('aria-label')}` : window.__snap(null).active })
    same.push({ where, id, how, want, got })
  }
  check('F-remove-same-dialog', 'contract', '同一次更新裡拿掉一項又打開對話框(表格的列、分頁列、樹的列;直接按、⋯ 選單、由程式),關掉 → 下一項 → 上一項 → 表格本身;樹的列只是搬到別層 → 同一列的同一顆',
    same.every((x) => x.got === x.want), same)
  })

  // ── F-table-pager-gone(BL-1358)──
  await part(async () => {
  const gone = []
  for (const [from, to] of [['button[aria-label="下一頁"]', 'empty'], ['nav li:nth-child(3) button', 'loading'], ['[role="combobox"]', 'empty'], ['清單', 'loading'], ['input[aria-label="搜尋收件者"]', 'empty']]) {
    await scene('tablePager')
    if (from === '清單') { await d.focus('[data-table-pager] [role="combobox"]'); await d.press('Enter'); await waitSel('[role="listbox"]', '「N 筆/頁」清單沒開') } else await d.focus('[data-table-pager] ' + from)
    await page.evaluate((state) => window.__pager(state), to)
    await d.focusStable()
    gone.push({ from, to, ...await snap('tablePager') })
  }
  needs(gone.every((g) => !g.bar), '換成 0 筆或載入中之後分頁列還在', gone)
  check('F-table-pager-gone', 'contract', 'DataTable 篩到 0 筆或載入中,分頁列收掉:焦點在下一頁、頁碼、每頁筆數、或它打開的清單裡 → 落在表格本身;焦點在搜尋欄 → 不搶;從不落 body',
    gone.slice(0, 4).every((g) => g.onTable) && gone[4].active === 'INPUT:搜尋收件者' && neverBody(gone), gone)
  })

  // ── F-table-page-back(BL-1450)──
  await part(async () => {
  const back = []
  for (const from of ['button[aria-label="上一頁"]', '[role="combobox"]', 'input[aria-label="搜尋收件者"]']) {
    await scene('tablePager')
    await d.focus('[data-table-pager] nav li:nth-child(4) button'); await d.press('Enter'); await d.settle(); await d.focus('[data-table-pager] ' + from)
    await page.evaluate(() => {
      const box = document.querySelector('[data-table-pager]'), rows = () => box.querySelectorAll('[data-row-index]').length, seen = [rows()]
      const watch = new MutationObserver(() => seen.push(rows())); watch.observe(box, { childList: true, subtree: true })
      window.__pages = []; window.__was = { at: document.activeElement, bar: box.querySelector('nav'), seen, watch }
      window.__pager('two')
    })
    await d.settle(); await d.focusStable()
    back.push({ from, ...await page.evaluate(() => { const { at, bar, seen, watch } = window.__was, box = document.querySelector('[data-table-pager]'); watch.disconnect(); const pages = window.__pages; window.__pages = undefined; return { stayed: document.activeElement === at, active: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName, sameBar: box.querySelector('nav') === bar, rows: [...new Set(seen)], pages, now: box.querySelector('nav [aria-current]')?.textContent } }) })
  }
  await scene('tableFoldPaged'); await d.focus('[data-table-fold] [data-row-index] button[aria-label="移除 成員5"]')
  await page.evaluate(() => window.__foldRows('g1')); await d.settle(); await d.focusStable()
  const fold = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName)
  await scene('tablePageNaN')
  const nan = await page.evaluate(() => document.querySelector('[data-page-nan]').textContent)
  check('F-table-page-back', 'contract', 'DataTable 在最後一頁時資料變少、這一頁不在了 → 同一次就畫最後一頁:中間沒有空表、分頁列沒有重掛、焦點留在原來那一顆、頁碼只通知一次;因為上層收起而退回的 → 焦點在收起的那一列;頁碼不是數字 → 不丟錯',
    back.every((b) => b.stayed && b.sameBar && !b.rows.includes(0) && b.pages.join() === '2' && b.now === '2') && fold === '移除 採購組' && nan !== '丟錯', { back, fold, nan })
  })

  await part(async () => {
  // ── F-remove-table-own(產品自己決定焦點去哪 → 內建讓路;keyboard-model-canonical.md「鍵盤移除接力」參數表 `TreeView` 那一列「產品也呼叫時內建讓路」;BL-089)──
  await scene('tableRemoveOwn')
  await d.focus(TABLE_X('陳大文')); await d.press('Enter')
  const ownSteps = [await snap('tableRemoveOwn')]
  await d.focus('[data-table-remove] [data-row-index] button[aria-label="更多動作:王小明"]'); await d.press('Enter')
  await waitSel('[role="menuitem"]', '表格列的 ⋯ 選單沒開')
  await d.press('Enter')
  ownSteps.push(await snap('tableRemoveOwn'))
  needs(ownSteps[1].removes === 2, '產品自己搬焦點的表格:× 或 ⋯ 選單的「移除」沒有呼叫到移除', ownSteps)
  check('F-remove-table-own', 'contract', '產品自己決定焦點去哪時 DataTable 內建讓路:× 的 onClick 先把焦點搬到「復原」→ 移除後仍停在「復原」;⋯ 選單移除最後一列、呼叫公開做法並給退路 → 落在產品的退路「新增收件者」,中途也沒有先搬到內建的退路(表格本身);從不落 body',
    ownSteps[0].rows === 1 && ownSteps[0].active === 'BUTTON:復原' && ownSteps[1].rows === 0 && ownSteps[1].active === 'INPUT:新增收件者' && ownSteps[1].tableItselfFocused === 0 && neverBody(ownSteps), ownSteps)
  })

  await part(STYLED, async () => {
  // ── F-remove-table-dialog / -undo、F-remove-tree-dialog、F-move-tree-dialog(在對話框裡、從浮層移除或搬走;落點要在拆列那一刻就登記)──
  // 要真的 DS 樣式:確認框有收起動畫,修前的空窗才存在
  await scene('tableRemoveDialog'); await openDialog()
  const viaConfirm = []
  for (const name of ['陳大文', '林小華']) { await d.focus(TABLE_X(name)); await d.press('Enter'); viaConfirm.push(await confirmRemoval()) }
  s = await snap('tableRemoveDialog')
  needs(s.removes === 2 && s.rows === 2 && s.saved === 2, '確認框的「移除」沒有拿掉那兩列,或「更新中」沒有在確認框收完前消失', s)
  check('F-remove-table-dialog', 'contract', '對話框裡的 DataTable,× 開確認框按「移除」(產品只更新資料):中間那列 → 確認框一收焦點就到下一列的 ×、最後一列 → 上一列的 ×;收起動畫期間對話框裡有節點被拿掉也一樣,逐格看從不落 body 或對話框外框(修前停在對話框外框)',
    JSON.stringify(viaConfirm.map((seen) => seen.slice(1))) === JSON.stringify([['BUTTON:移除 張美玲'], ['BUTTON:移除 張美玲']]), viaConfirm)

  await scene('tableRemoveDialog'); await openDialog()
  await d.focus('[data-table-remove] [data-row-index] button[aria-label="更多動作:陳大文"]'); await d.press('Enter')
  await waitSel('[role="menuitem"]', '表格列的 ⋯ 選單沒開')
  const stopUndo = await trackFocus()
  await d.press('Enter')
  await page.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('⋯ 選單收不掉') })
  await d.settle(); await d.focusStable()
  const viaUndo = await stopUndo()
  s = await snap('tableRemoveDialog')
  needs(s.removes === 1, '⋯ 選單的「移除」沒有呼叫到移除', s)
  check('F-remove-table-dialog-undo', 'contract', '同一張表,從 ⋯ 選單移除、產品同時把焦點放到剛出現的「復原」→ 停在「復原」,內建接力不搶走',
    JSON.stringify(viaUndo.slice(1)) === JSON.stringify(['BUTTON:復原']), viaUndo)

  await scene('treeRemoveDialog'); await openDialog()
  await d.focus('[data-tree-row="報價單"] button[aria-label="移除 報價單"]'); await d.press('Enter')
  const viaTree = await confirmRemoval()
  s = await snap('treeRemoveDialog')
  needs(s.removes === 1 && s.rows === 4, '確認框的「移除」沒有拿掉那一項', s)
  check('F-remove-tree-dialog', 'contract', '對話框裡的 TreeView,列上的 × 開確認框按「移除」→ 確認框一收焦點就到下一列(驗收單),逐格看從不落 body 或對話框外框',
    viaTree.length === 2 && viaTree[1].startsWith('DIV:') && viaTree[1].includes('驗收單'), viaTree)

  await scene('treeRemoveDialog'); await openDialog()
  await d.focus('[data-tree-row="報價單"] button[aria-label="封存 報價單"]'); await d.press('Enter')
  const viaMove = await confirmRemoval()
  s = await snap('treeRemoveDialog')
  needs(s.removes === 1 && s.rows === 5 && s.archived.includes('報價單'), '那一列沒有搬進「封存」', s)
  check('F-move-tree-dialog', 'contract', '同一棵樹,從確認框把一列搬進資料夾(換了上層、列連同按鈕重掛)→ 確認框一收焦點就到搬過去之後那一列的同一顆按鈕,不是下一列、也不落 body(修前掉到 body)',
    JSON.stringify(viaMove.slice(1)) === JSON.stringify(['BUTTON:封存 報價單']), viaMove)
  })

  await part(async () => {
  // ── F-remove-direct(確認的那一層直接從畫面拿掉,沒走關閉;keyboard-model-canonical.md「鍵盤移除接力」第 6 條)──
  const direct = {}
  for (const kind of ['table', 'tree', 'dialogBeside', 'sheet', 'sheetBeside', 'popover', 'viewer', 'viewerBeside']) {
    const key = 'removeDirect-' + kind, at = []
    await scene(key)
    // 三步(中間 → 最後 → 清空)由表格、樹量;其餘的浮層只差拆掉那一刻有沒有記,量中間那一步
    for (const name of kind === 'table' || kind === 'tree' ? ['陳大文', '張美玲', '王小明'] : ['陳大文']) {
      await d.focus(`[data-remove-direct] :is([data-row-index], [data-tree-row]) button[aria-label="移除 ${name}"]`); await d.press('Enter')
      if (!kind.startsWith('viewer')) await confirmRemoval()
      else {
        await waitSel('[role="dialog"][data-state="open"]', '檢視器沒開')
        await page.waitForFunction(() => !!document.activeElement?.closest('[role="dialog"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('焦點沒有進檢視器') })
        await page.evaluate(() => window.__dropDirect())
        await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('檢視器收不掉') })
        await d.settle(); await d.focusStable()
      }
      at.push(await page.evaluate(() => { const el = document.activeElement; return el.matches('[data-data-table-outer], [role="treegrid"]') ? '清單本身' : el.closest('[data-tree-row]') === el ? `列 ${el.textContent}` : window.__describe(el) }))
    }
    needs((await snap(key)).removes === at.length, `${kind}:確認之後沒有移除`, at)
    direct[kind] = at
  }
  check('F-remove-direct', 'contract', '確認的那一層寫成「要問才掛上」(對話框、側板、小面板、檢視器,含不是 modal 的;表格與樹),按「移除」同一刻整份拿掉 → 跟走關閉的一樣:下一列同一顆 → 上一列同一顆 → 清單本身(修前跑到下一列的「編輯」、或清單後面那一顆)',
    Object.entries(direct).every(([kind, at]) => JSON.stringify(at) === JSON.stringify((kind === 'tree' ? ['列 張美玲', '列 王小明', '清單本身'] : ['BUTTON:移除 張美玲', 'BUTTON:移除 王小明', '清單本身']).slice(0, at.length))), direct)
  })

  await part(async () => {
  // ── F-remove-ring-mouse / -key(移除 / 搬走後程式放焦點,框照輸入方式;keyboard-model-canonical.md「指標收起不畫鍵盤框」)──
  // 接到哪一顆由上面各列判,這裡只要求接到了;鍵盤那一輪先走:滑鼠那一輪開始前「剛按過鍵盤」,⋯ 按下時不拿焦點、瀏覽器不會自己改記成滑鼠
  const RELAYS = [
    { what: '表格移除', key: 'relayRing', opener: '[data-table-remove] [data-row-index] ' + ROW_MENU('陳大文'), item: 0 },
    { what: '樹移除', key: 'relayRing', opener: '[data-tree-row="報價單"] ' + ROW_MENU('報價單'), item: 0 },
    { what: '樹移出', key: 'relayRing', opener: '[data-tree-row="報價單"] ' + ROW_MENU('報價單'), item: 1 },
    { what: '產品清單移除', key: 'rowMenu', opener: ROW_MENU('陳大文'), item: 0 },
  ]
  const relayAll = async (byMouse) => {
    const seen = {}
    for (const r of RELAYS) {
      await scene(r.key)
      const removesBefore = (await snap(r.key)).removes
      if (byMouse) await d.click(r.opener)
      else { await d.focus(r.opener); await d.press('Enter') }
      await waitSel('[role="menuitem"]', '⋯ 選單沒開')
      if (byMouse) await d.click(`[role="menuitem"] >> nth=${r.item}`)
      else { for (let i = 0; i < r.item; i += 1) await d.press('ArrowDown'); await d.press('Enter') }
      await page.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('⋯ 選單收不掉') })
      await d.settle(); await d.focusStable()
      needs((await snap(r.key)).removes === removesBefore + 1, `${r.what}:⋯ 選單的那一項沒有呼叫到`, r)
      seen[r.what] = await page.evaluate(() => ({ active: window.__describe(document.activeElement), ring: document.activeElement.matches(':focus-visible') }))
    }
    return seen
  }
  const handedOver = (seen, ring) => Object.values(seen).every((r) => !lost(r.active) && r.ring === ring)
  const relayByKey = await relayAll(false)
  const relayByMouse = await relayAll(true)
  check('F-remove-ring-key', 'contract', '用鍵盤從列上的 ⋯ 選單移除(DataTable、TreeView、產品自組清單)或移出到上一層(TreeView)→ 接到焦點的那一顆畫鍵盤框',
    handedOver(relayByKey, true), relayByKey)
  check('F-remove-ring-mouse', 'contract', '同樣四種換成滑鼠點 ⋯、點選單項 → 焦點接到同一顆,不畫鍵盤框(修前表格移除、樹移除、樹移出、產品清單移除都畫)',
    handedOver(relayByMouse, false), relayByMouse)
  })

  await part(STYLED, async () => {
  // ── F-bulk-return / F-bulk-remove(批次動作列用完就不見;bulk-action-bar.spec.md「本列消失時還焦點」、keyboard-model-canonical.md「鍵盤移除接力」)──
  const BOX = (name) => name === '全選' ? '[role="columnheader"] [role="checkbox"]' : '[role="checkbox"][aria-label="選取 ' + name + '"]'
  const ACTION = (step) => step === '⋯' ? '[data-toolbar] button[aria-label="更多操作"]' : step === '×' ? '[data-toolbar] button[aria-label="清除選取"]' : `[data-bulk="${step}"]`
  /** 進到批次動作列之前停在 `from`(勾選框 = 逐一勾選、樹 = 那一列)→ 依序按 `steps`(「⋯」後面接第幾項;Delete = 焦點不進那一列、直接按鍵)→ 焦點停在哪、有沒有框 */
  const bulk = async (key, from, steps, byMouse = false, scrolled = false) => {
    // 每一步只等一次:開頭等要按的東西掛好、版面與焦點都停(waitSel),按下去就往下;準備動作與按完各再等一輪,這一段就要 88 秒(2026-12-24)
    const press = (selector, key_ = 'Enter') => (byMouse ? page.click(selector, { timeout: WAIT_CAP_MS }) : page.focus(selector, { timeout: WAIT_CAP_MS }).then(() => page.keyboard.press(key_)))
      .catch(() => { throw new InstrumentError(`按不到 ${selector}`) })
    await scene(key)
    const before = (await snap(key)).done
    for (const name of from) {
      if (key === 'bulkBarTree') await page.focus(`[data-tree-row="${name}"]`)
      else if (name === '提示列') { await waitSel(ACTION(name), '擴選提示列沒出現'); await d.focus(ACTION(name)) } // 按 Tab 走到批次動作列的路上會停這一站
      else await press(BOX(name), 'Space')
    }
    await waitSel('[data-toolbar]', '批次動作列沒出現')
    // 一打開就選好、什麼都還沒碰:焦點要真的還不在任何一顆上,不然量到的是別種操作(上一個場景的對話框收完時會把焦點放進來 → 先放掉,才是剛打開的頁面)
    if (!from.length) await page.evaluate(() => document.activeElement.blur())
    if (!from.length) needs(await page.evaluate(() => document.activeElement === document.body), '還沒按之前焦點就不在頁面最外層', { key })
    // 樹捲到底、選好的那一列已經捲出畫面:按完之後樹不可以自己捲
    if (scrolled) await page.evaluate(() => { const tree = document.querySelector('[role="treegrid"]'); Object.assign(tree.style, { height: '40px', overflowY: 'auto' }); tree.scrollTop = 999; tree.dataset.top = tree.scrollTop })
    for (const step of steps) {
      if (step === 'Delete') await page.keyboard.press('Delete')
      else if (step === 'Escape') { // 選單開了又收:收完才按下一步,不然下一步會認到正在淡出的那一張
        await waitSel('[role="menuitem"]', '選單沒開'); await page.keyboard.press('Escape')
        await page.waitForSelector('[role="menu"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('選單收不掉') })
      }
      else if (typeof step === 'number') { await waitSel('[role="menuitem"]', '「⋯」選單沒開'); await press(`[role="menuitem"] >> nth=${step}`) }
      else { if (step === '取消' || step === '確定') await waitSel(`${DIALOG}[data-state="open"]`, '確認框沒開'); await press(ACTION(step)) }
      if (step === '取消') await page.waitForSelector(DIALOG, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('確認框收不掉') })
      if (step === '取消' || step === '提示列') { await d.settle(); await d.focusStable() } // 接下來那一步按的東西一直都在,沒有別的可等
    }
    await page.waitForFunction(() => !document.querySelector('#scene-dialog, [role="menu"], [data-toolbar]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${steps.join(' → ')} 之後批次動作列或確認框還在`) })
    await d.settle(); await d.focusStable()
    needs((await snap(key)).done === before + 1, `${steps.join(' → ')} 沒有呼叫到產品`, { key, from, steps })
    const top = scrolled ? await page.evaluate(() => { const tree = document.querySelector('[role="treegrid"]'); return [Number(tree.dataset.top), tree.scrollTop] }) : null
    if (top) needs(top[0] > 40, '樹捲不動,量不到有沒有自己捲', { top })
    return page.evaluate(() => `${window.__describe(document.activeElement)}${document.activeElement.matches(':focus-visible') ? '|框' : ''}`).then((at) => (top && top[0] !== top[1] ? `${at},樹自己捲了` : at))
  }
  const pair = ['王小明', '陳大文']
  const back = {
    '取消確認框 → ×': await bulk('bulkBar', pair, ['移除…', '取消', '×']),
    '× 有選取才掛': await bulk('bulkBarWhen', pair, ['×']),
    '× 有選取才掛,滑鼠': await bulk('bulkBarWhen', pair, ['×'], true),
    '⋯ → 封存 → 確定': await bulk('bulkBarWhen', pair, ['⋯', 0, '確定']),
    '自組清單只移除別列(移除… → 確定)': await bulk('bulkBarOwn', [...pair, '陳大文'], ['⋯', 1, '確定']),
    // 產品給選單的按鈕寫了 id:選單收起後從它的名字找不回按鈕,第一次收起那一步容易被當成「從別處進來」(BL-1368)
    '選單按鈕自己寫了 id,開了收起、再開一次選「標成已通知」': await bulk('bulkBarOwnId', pair, ['狀態', 'Escape', '狀態', 0]),
    '全選 → ×': await bulk('bulkBar', ['全選'], ['×']),
    '全選 → 經過提示列 → ×': await bulk('bulkBarHint', ['全選', '提示列'], ['×']),
    // 提示列與動作列一起不見:只有兩塊各自登記的落點接得回「全選」,找下一站會落在別處
    '全選 → 經過提示列 → 封存 → 確定': await bulk('bulkBarHint', ['全選', '提示列'], ['封存', '確定']),
    '全選 → 提示列擴選、再清除': await bulk('bulkBarHint', ['全選'], ['提示列', '提示列']),
    '自組清單一打開就選好 → ×,滑鼠': await bulk('bulkBarOwnPreset', [], ['×'], true),
    '樹一打開就選好 → ×,滑鼠': await bulk('bulkBarTreePreset', [], ['×'], true),
    '同上,選好的列已捲出畫面': await bulk('bulkBarTreePreset', [], ['×'], true, true),
    '同上,選好的列收在資料夾裡、旁邊有一顆勾著的篩選': await bulk('bulkBarTreeFolded', [], ['×'], true),
    '選好了沒畫成勾選框、旁邊有一顆勾著的篩選 → ×,滑鼠': await bulk('bulkBarCards', [], ['×'], true),
  }
  check('F-bulk-return', 'contract', '批次動作列用完就不見、進到它之前的勾選框還在(×、取消確認框後再按 ×、從確認框、只移除別列、從「全選」進來、中間經過擴選提示列;產品有選取才掛也一樣)→ 焦點回那一顆勾選框,滑鼠的不畫框;在提示列按「點此選取全部」再按「清除選取項目」也一樣(修前有選取才掛的、經確認框的、經過提示列的都掉到 body);頁面一打開就選好、第一下就用滑鼠按 → 選好的那一顆(樹 = 停靠點那一列,樹不自己捲),旁邊勾著的篩選不算',
    JSON.stringify(back) === JSON.stringify({ '取消確認框 → ×': 'BUTTON:選取 陳大文|框', '× 有選取才掛': 'BUTTON:選取 陳大文|框', '× 有選取才掛,滑鼠': 'BUTTON:選取 陳大文', '⋯ → 封存 → 確定': 'BUTTON:選取 陳大文|框', '自組清單只移除別列(移除… → 確定)': 'BUTTON:選取 陳大文|框', '選單按鈕自己寫了 id,開了收起、再開一次選「標成已通知」': 'BUTTON:選取 陳大文|框', '全選 → ×': 'BUTTON:全選可見列|框', '全選 → 經過提示列 → ×': 'BUTTON:全選可見列|框', '全選 → 經過提示列 → 封存 → 確定': 'BUTTON:全選可見列|框', '全選 → 提示列擴選、再清除': 'BUTTON:全選可見列|框', '自組清單一打開就選好 → ×,滑鼠': 'BUTTON:選取 陳大文', '樹一打開就選好 → ×,滑鼠': 'DIV:王小明', '同上,選好的列已捲出畫面': 'DIV:王小明', '同上,選好的列收在資料夾裡、旁邊有一顆勾著的篩選': 'DIV:業務部', '選好了沒畫成勾選框、旁邊有一顆勾著的篩選 → ×,滑鼠': 'BODY' }), back)
  const own = await bulk('bulkBarResults', ['王小明'], ['標成已處理'])
  check('F-bulk-landing-own', 'contract', '批次動作做完,產品自己把焦點放到整塊搜尋結果上(那一塊也包著進來之前的勾選框)→ 留在那裡,不被搬回勾選框', own === 'SECTION:搜尋結果|框', own)
  const onward = {
    '移除': await bulk('bulkBar', pair, ['移除']),
    '移除,滑鼠': await bulk('bulkBar', pair, ['移除'], true),
    '移除… → 確定': await bulk('bulkBar', pair, ['移除…', '確定']),
    '⋯ → 移除,有選取才掛': await bulk('bulkBarWhen', pair, ['⋯', 2]),
    // 表格後面還有別的可以停:表格的接力(上一列)和「它原來位置的下一站」去的地方不一樣,看得出接力真的有接到
    '⋯ → 移除最後一列,後面還有別的': await bulk('bulkBarBeside', ['張美玲'], ['⋯', 2]),
    // 從選單按的,選單跟著拆的那一刻自己也會記下焦點停在哪(F-remove-direct 那一條);直接按的只有動作列自己記
    '直接移除最後一列,後面還有別的': await bulk('bulkBarBesideWide', ['張美玲'], ['移除']),
    '全部移除': await bulk('bulkBar', [...pair, '張美玲'], ['移除']),
    '自組清單 ⋯ → 移除': await bulk('bulkBarOwn', pair, ['⋯', 2]),
    '樹 移除': await bulk('bulkBarTree', ['p2'], ['移除']),
    '全選 → 移除': await bulk('bulkBar', ['全選'], ['移除']),
    '全選 → ⋯ → 移除… → 確定': await bulk('bulkBarWhen', ['全選'], ['⋯', 1, '確定']),
    '勾選 → Delete': await bulk('bulkBar', pair, ['Delete']),
    '對話框裡 全選 → 經過提示列 → 移除… → 確定': await bulk('bulkBarBoxed', ['全選', '提示列'], ['移除…', '確定']),
    '對話框裡 全部移除': await bulk('bulkBarBoxed', [...pair, '張美玲'], ['移除']),
    '對話框裡 ⋯ → 移除': await bulk('bulkBarBoxedNarrow', pair, ['⋯', 2]),
    '一打開就選好 → 移除,滑鼠': await bulk('bulkBarPreset', [], ['移除'], true),
    '一打開就選好,旁邊還有一張沒選的表、一顆勾著的篩選 → ⋯ → 移除… → 確定,滑鼠': await bulk('bulkBarPresetBeside', [], ['⋯', 1, '確定'], true),
    '自組清單一打開就選好 → 移除,滑鼠': await bulk('bulkBarOwnPreset', [], ['移除'], true),
    '自組清單一打開就全部選好,旁邊有一張沒選的表 → 移除,滑鼠': await bulk('bulkBarOwnBeside', [], ['移除'], true),
    '樹一打開就選好 → 移除… → 確定,滑鼠': await bulk('bulkBarTreePreset', [], ['移除…', '確定'], true),
    '樹一打開就全部選好 → 移除,滑鼠': await bulk('bulkBarTreeAll', [], ['移除'], true),
  }
  check('F-bulk-remove', 'contract', '從批次動作列移除勾選的列(直接、從確認框、收進「⋯」的;表格、產品自組清單、樹),或停在勾選框上按 Delete → 焦點到下一列的勾選框(樹 = 下一列),清空(逐一勾完、按「全選」、或頁面一打開就全部選好第一下就用滑鼠按)→ 表格本身,滑鼠的不畫框;整塊放在對話框裡也一樣(修前都掉到 body);服務的不是表格時,不會落到同一頁無關的表格上',
    JSON.stringify(onward) === JSON.stringify({ '移除': 'BUTTON:選取 張美玲|框', '移除,滑鼠': 'BUTTON:選取 張美玲', '移除… → 確定': 'BUTTON:選取 張美玲|框', '⋯ → 移除,有選取才掛': 'BUTTON:選取 張美玲|框', '⋯ → 移除最後一列,後面還有別的': 'BUTTON:選取 陳大文|框', '直接移除最後一列,後面還有別的': 'BUTTON:選取 陳大文|框', '全部移除': 'DIV:姓名沒有資料|框', '自組清單 ⋯ → 移除': 'BUTTON:選取 張美玲|框', '樹 移除': 'DIV:張美玲|框', '全選 → 移除': 'DIV:姓名沒有資料|框', '全選 → ⋯ → 移除… → 確定': 'DIV:姓名沒有資料|框', '勾選 → Delete': 'BUTTON:選取 張美玲|框', '對話框裡 全選 → 經過提示列 → 移除… → 確定': 'DIV:姓名沒有資料|框', '對話框裡 全部移除': 'DIV:姓名沒有資料|框', '對話框裡 ⋯ → 移除': 'BUTTON:選取 張美玲|框', '一打開就選好 → 移除,滑鼠': 'DIV:姓名沒有資料', '一打開就選好,旁邊還有一張沒選的表、一顆勾著的篩選 → ⋯ → 移除… → 確定,滑鼠': 'DIV:姓名沒有資料', '自組清單一打開就選好 → 移除,滑鼠': 'BUTTON:選取 張美玲', '自組清單一打開就全部選好,旁邊有一張沒選的表 → 移除,滑鼠': 'INPUT:新增收件人', '樹一打開就選好 → 移除… → 確定,滑鼠': 'DIV:張美玲', '樹一打開就全部選好 → 移除,滑鼠': 'DIV:收件人' }), onward)
  })

  await part(STYLED, async () => {
  // ── F-alert-return(Alert 自己消失時還焦點、又不擋住別人的接力;alert.spec.md「A11y 預設」)──
  const focusNow = async () => {
    await d.settle(); await d.focusStable()
    return page.evaluate(() => `${window.__describe(document.activeElement)}${document.activeElement.matches(':focus-visible') ? '|框' : ''}`)
  }
  // 先停在「上一步」,再到 Alert 裡那一顆按下去 → Alert 不見
  const dismissAlert = async (selector, byMouse = false, before = 'here', key = 'alert') => {
    await scene(key)
    if (byMouse) { await d.click('[data-act="before"]'); await d.click(selector) } else {
      await d.focus('[data-act="before"]'); await d.focus(selector)
      // 焦點已經在 Alert 裡,「上一步」才停用或拿掉(產品的資料晚一點才到)
      if (before !== 'here') { await page.evaluate((state) => window.__setBefore(state), before); await d.settle() }
      await d.press('Enter')
    }
    await page.waitForSelector('[role="alert"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按了之後 Alert 還在') })
    return focusNow()
  }
  const openRowDialog = async (key, name = '陳大文') => {
    await scene(key); await d.focus('[data-row-index] ' + ROW_MENU(name)); await d.press('Enter')
    await waitSel('[data-act="ask"]', '⋯ 選單沒開'); await d.focus('[data-act="ask"]'); await d.press('Enter')
    await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開'); await d.settle(); await d.focusStable()
  }
  const dialogGone = (why) => page.waitForSelector(DIALOG, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(why) })
  // 移除一列的兩種都移除最後一列:中間那一列的「接力」與「它原來位置的下一站」剛好是同一顆,拿掉接力也看不出來(2026-12-24 實跑)
  const LAST = '張美玲'
  /** 移除失敗 → 從「移除」直接到 Alert 的「重試」按下去(「移除」跟著拿掉)→ 再按一次成功(selector 沒給),或關掉那條 Alert */
  const afterRetry = async (selector) => {
    await openRowDialog('alertRetry', selector ? '陳大文' : LAST)
    await d.focus('[data-act="remove"]'); await d.press('Enter'); await waitSel('[data-act="retry"]', '沒出現帶「重試」的 Alert')
    await d.focus('[data-act="retry"]'); await d.press('Enter')
    await page.waitForSelector('[data-act="remove"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按了「重試」之後「移除」還在') })
    if (!selector) { await d.press('Enter'); await dialogGone('重試成功後對話框還在'); return focusNow() }
    await d.focus(selector); await d.press('Enter')
    await page.waitForSelector('[data-act="retry"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按了 × 之後 Alert 還在') })
    const at = await focusNow()
    await d.press('Escape'); await dialogGone('Esc 收不掉對話框')
    return at
  }
  /** 表格列的 ⋯ → 對話框,一打開焦點就在裡面那條 Alert 的按鈕上 → 按下去 */
  const pressInDialogAlert = async (key) => {
    await openRowDialog(key, key === 'alert' ? LAST : undefined)
    needs(await page.evaluate(() => document.activeElement.matches('[data-act="remove"]')), '對話框一開焦點不在 Alert 的按鈕上', {})
    await d.press('Enter')
    if (key === 'alertAsk') { await waitSel('[data-act="sure"]', '確認框沒開'); await d.focus('[data-act="sure"]'); await d.press('Enter') }
    await page.waitForSelector(key === 'alert' ? DIALOG : '[data-act="remove"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按了之後對話框(或裡面的 Alert)還在') })
    const at = await focusNow()
    if (key === 'alert') return at
    await d.press('Escape'); await dialogGone('Esc 收不掉對話框')
    return `${at} → Esc → ${await focusNow()}`
  }
  const CLOSE = '[role="alert"] button[aria-label="關閉通知"]'
  const alerts = { '右側動作,整段換掉': await dismissAlert('[data-act="cta"]', false, 'here', 'alertSwap'), '×,之前那一顆停用了': await dismissAlert(CLOSE, false, 'off'), '×,之前那一顆不見了': await dismissAlert(CLOSE, false, 'gone'), '×': await dismissAlert(CLOSE), '×,滑鼠': await dismissAlert(CLOSE, true), '右側動作': await dismissAlert('[data-act="cta"]'), '對話框還開著': await pressInDialogAlert('alertStays'), '對話框還開著,先問過一次': await pressInDialogAlert('alertAsk'), '重試後移除一列': await afterRetry(), '重試後按 ×': await afterRetry(CLOSE) }
  const noExit = await page.addStyleTag({ content: '* { animation: none !important }' }) // 產品把動畫關掉:選單當下拿掉(減少動態時多留看不見的一格,BL-1473)
  alerts['沒有收起動畫,移除一列'] = await pressInDialogAlert('alert')
  await noExit.evaluate((el) => el.remove())
  check('F-alert-return', 'contract', '按 Alert 的 ×、或按裡面讓它消失的動作 → 焦點回進 Alert 之前的那一顆,它停用了、不見了 → 它的下一站,跟 Alert 整段換掉 → 不搬;滑鼠的不畫框(修前都掉到 body);對話框一打開焦點就在它的按鈕上 → 按了只有 Alert 不見:焦點到對話框裡下一個接得住的(不停在外框、不跑到底下的頁面),進 Alert 之前的那一顆已經拿掉的也一樣;從它移除最後一列:照樣接到上一列的 ⋯,不是表格後面那一顆',
    JSON.stringify(alerts) === JSON.stringify({ '右側動作,整段換掉': 'BODY', '×,之前那一顆停用了': 'DIV:姓名|框', '×,之前那一顆不見了': 'DIV:姓名|框', '×': 'BUTTON:上一步|框', '×,滑鼠': 'BUTTON:上一步', '右側動作': 'BUTTON:上一步|框', '對話框還開著': 'BUTTON:取消|框 → Esc → BUTTON:更多動作:陳大文|框', '對話框還開著,先問過一次': 'BUTTON:取消|框 → Esc → BUTTON:更多動作:陳大文|框', '重試後移除一列': 'BUTTON:更多動作:陳大文|框', '重試後按 ×': 'BUTTON:取消|框', '沒有收起動畫,移除一列': 'BUTTON:更多動作:陳大文|框' }), alerts)
  })

  // ── F-return-loop(BL-1368)──
  await part(STYLED, async () => {
  const reopenFromAlert = async (name) => {
    await scene(name)
    // 收起動畫拉長:機器再忙,第二次打開也趕在它播完之前(對話框沿用同一個節點,才會改記成從 Alert 打開的)
    const slow = await page.addStyleTag({ content: '#scene-dialog[data-state="closed"] { animation-duration: 5s !important }' })
    // 弄壞時頁面會丟「Maximum call stack」:這裡自己收下來判,不讓它變成整趟的頁面例外
    await page.evaluate(() => { window.__loopErrors = []; window.addEventListener('error', window.__onLoopError = (e) => { window.__loopErrors.push(e.message); e.preventDefault() }) })
    await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
    await d.focus('[data-act="done"]')
    await page.evaluate(() => { window.__loopNode = document.querySelector('#scene-dialog') })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.activeElement.matches('[data-act="update"]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框關閉後,產品沒有把焦點放到 Alert 的按鈕') })
    await page.keyboard.press('Enter')
    await waitSel(`${DIALOG}[data-state="open"]`, '從 Alert 的按鈕沒有再打開對話框')
    const reopened = await page.evaluate(() => window.__loopNode === document.querySelector('#scene-dialog')) // 收起那一刻就還焦點,才趕得上在動畫播完之前再打開
    await slow.evaluate((el) => el.remove())
    await d.focus('[data-act="done"]'); await d.press('Enter')
    await page.waitForSelector(`${DIALOG}, [data-act="update"]`, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('按「完成」之後對話框或 Alert 還在') })
    await d.settle(); await d.focusStable()
    return { reopened, ...await page.evaluate(() => { window.removeEventListener('error', window.__onLoopError); return { at: window.__describe(document.activeElement), errors: window.__loopErrors } }) }
  }
  // 對話框照常播收起動畫;整個被產品拿掉(沒有收起動畫)→ 進 Alert 之前的那一顆也不見了,要一路往回問,才會問回同一筆
  const loop = { closed: await reopenFromAlert('alertReopen'), whole: await reopenFromAlert('alertReopenWhole') }
  check('F-return-loop', 'contract', '對話框與 Alert 互相記著對方、又同一刻不見(關閉時產品把焦點放到 Alert 的按鈕,收起動畫還沒播完又從它打開,再按「完成」;對話框照常收起、整個被產品拿掉各一次)→ 焦點到 Alert 原來位置的下一站,頁面不丟錯(修前無限問下去:Maximum call stack)',
    Object.values(loop).every((r) => r.reopened && r.at === 'BUTTON:下載帳單' && r.errors.length === 0), loop)
  })

  // ── F-inert-opener(BL-1404)──
  await part(async () => {
  const blocked = async (opener, own = false) => {
    await page.evaluate((on) => { window.__own = on }, own)
    await scene('inertOpener')
    await d.focus(opener); await d.press('Enter'); await waitSel('[role="dialog"][data-state="open"]', '那一層沒開')
    await d.focus('[data-start]'); await d.press('Enter')
    await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('那一層收不掉') })
    await d.settle(); await d.focusStable()
    return page.evaluate(() => (document.activeElement.tagName === 'BUTTON' ? document.activeElement.textContent : window.__describe(document.activeElement)))
  }
  const landed = { '對話框,整塊停用': await blocked('[data-open]'), '浮出面板,整塊停用': await blocked('[data-filter]'), '浮出面板,只停用觸發鈕': await blocked('[data-filter]', true) }
  check('F-inert-opener', 'contract', '打開它的那一顆還在,但產品把它所在的整塊停用、或把它自己停用 → 對話框、浮出面板收起後焦點到它的下一站(修前掉到 body)',
    Object.values(landed).every((at) => at === '匯出'), landed)
  })

  // ── F-covered-landing、F-shell-main-late(BL-1389、BL-1390)──
  await part(STYLED, async () => {
  const covered = async (act, late = 0, fixed = false) => {
    await page.evaluate(([ms, on, plain]) => { window.__late = ms; window.__fixed = on; window.__plain = plain }, [late, fixed, act === 'first'])
    await scene('coveredMain')
    await waitSel('[data-covering][data-agent-panel-mode="side-by-side"]', 'AI agent 面板沒有並排')
    const dialog = act === 'dialog' || act === 'busy'
    if (dialog) { await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開') }
    const popover = act === 'own' ? '[data-own]' : act === 'first' ? '[data-filter]' : null
    if (popover) { await d.focus(popover); await d.press('Enter'); await waitSel('[role="dialog"][data-state="open"]', '浮出面板沒開') }
    if (act !== 'busy') {
      await page.evaluate(() => window.__narrow())
      await waitSel('[data-covering][data-agent-panel-mode="overlay"]', '版面變窄後 AI agent 面板沒有變成浮層')
      await page.waitForFunction(() => document.querySelector('#app-shell-main').closest('[inert]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('面板變成浮層之後主內容沒有停用') })
    }
    if (popover) { if (act === 'own') await d.press('Escape'); else await page.click('[data-own]'); await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('浮出面板收不掉') }) }
    else if (dialog) { await page.evaluate((hold) => window.__dropOpener(hold), act === 'busy'); await page.waitForSelector(DIALOG, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('對話框收不掉') }) } else {
      await d.focus('[data-nav]'); await page.keyboard.press('Enter')
      if (act === 'press') { await page.keyboard.press('Tab'); await page.mouse.click(VIEWPORT.width - 10, VIEWPORT.height - 10) }
      if (act === 'taken') await page.click('[data-stay]')
      if (act === 'kept') { await page.focus('[data-covering] textarea'); await page.keyboard.press('a') }
      if (late && !(await page.evaluate(() => !!document.querySelector('#app-shell-main').closest('[inert]')))) throw new InstrumentError('還沒按完,產品就關掉面板了')
      if (act === 'kept') await page.evaluate(() => window.__narrow(false))
      await page.waitForFunction(() => !document.querySelector('#app-shell-main').closest('[inert]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('產品關掉面板之後主內容還停用著') })
    }
    await d.settle(); await d.focusStable()
    return page.evaluate(() => { const at = document.activeElement; return at.matches('[data-covering] textarea') ? '輸入盒' : at.id === 'app-shell-main' ? '主內容' : at.getAttribute('role') === 'separator' ? '寬度把手' : at.tagName === 'BUTTON' ? at.textContent : window.__describe(at) })
  }
  const landed = { '面板蓋著': await covered('dialog'), '面板蓋著、不能調寬': await covered('dialog', 0, true), '從面板自己打開的': await covered('own', 0, true), '篩選還開著,使用者自己點面板的第一顆': await covered('first', 0, true), '沒有面板蓋著,產品自己把那一塊停用': await covered('busy') }
  check('F-covered-landing', 'contract', '對話框開著時 AI agent 面板變成浮層蓋住主畫面,打開對話框的那一顆又跟著不見 → 對話框收起後焦點進面板的輸入盒(修前停在面板的寬度把手);從面板自己打開的照舊回那一顆、使用者自己點的就停在那一顆;沒有面板蓋著、是產品自己把那一塊停用 → 照舊到下一站',
    JSON.stringify(landed) === JSON.stringify({ '面板蓋著': '輸入盒', '面板蓋著、不能調寬': '輸入盒', '從面板自己打開的': '對話紀錄', '篩選還開著,使用者自己點面板的第一顆': '對話紀錄', '沒有面板蓋著,產品自己把那一塊停用': '匯出' }), landed)
  // 晚 400 毫秒:修前最多試 10 格(約 0.17 秒)就放棄
  const main = { '當下就關': await covered('nav'), '晚 400 毫秒才關': await covered('nav', 400), '晚 400 毫秒才關,中間按 Tab 又點頁面空白處': await covered('press', 400), '晚 400 毫秒才關,中間點了「通知」': await covered('taken', 400), '沒關面板,在輸入盒打字,之後變寬': await covered('kept', -1) }
  check('F-shell-main-late', 'contract', '從浮層的 AI agent 導向主內容 → 焦點到主內容,產品晚一點才真的關掉面板也一樣(修前等 10 格就放棄,掉到 body);等的期間焦點被別的東西接走、或產品沒關面板之後變寬 → 不搶',
    JSON.stringify(main) === JSON.stringify({ '當下就關': '主內容', '晚 400 毫秒才關': '主內容', '晚 400 毫秒才關,中間按 Tab 又點頁面空白處': '主內容', '晚 400 毫秒才關,中間點了「通知」': '通知', '沒關面板,在輸入盒打字,之後變寬': '輸入盒' }), main)
  })

  await part(async () => {
  // ── F-date-return(可打字的 DatePicker 用鍵盤開日曆,Esc 收起後焦點回輸入框)──
  await scene('date'); await openDialog()
  await d.focus('#scene-dialog input[role=combobox]')
  await d.press('ArrowDown')
  await waitSel('[role=dialog][aria-label="日期選擇"]', '↓ 沒開日曆')
  steps = await escapeUntilClosed('date', 4, 'calendar')
  check('F-date-return', 'contract', 'Dialog 裡可打字的 DatePicker 用 ↓ 開日曆(焦點進日曆)→ 連按 Esc 收起日曆(格內按鈕的 Tooltip 若開著算一層)→ 焦點回輸入框、對話框不關;焦點從不落 body(修前收起後掉到 body)',
    closedAt(steps, 'calendar') >= 1 && steps[closedAt(steps, 'calendar') - 1].dialog && steps[closedAt(steps, 'calendar') - 1].active.startsWith('INPUT') && neverBody(steps), steps)
  })

  await part(async () => {
  // ── F-pagination(按到底的那顆箭頭握著焦點時變停用 → 焦點留在原鈕)──
  await scene('pagination')
  await d.focus('button[aria-label="下一頁"]')
  await d.press('Enter')
  s = await snap('page')
  check('F-pagination', 'contract', '分頁在第 2 / 3 頁、鍵盤在「下一頁」按 Enter → 到第 3 頁,焦點仍在「下一頁」(aria-disabled、原生 disabled=false;修前掉到 body)',
    s.current === '3' && s.active === 'BUTTON:下一頁' && s.nextAriaDisabled && s.nextNativeDisabled === false, s)
  })

  await part(async () => {
  // ── F-label-action(Field 標籤行的「重設」按了之後自己變停用 → 焦點留在原鈕)──
  await scene('labelAction')
  await d.focus('[data-field-slot="label-action"]')
  await d.press('Enter')
  s = await snap('labelAction')
  check('F-label-action', 'contract', 'Field 標籤行「重設」鍵盤按 Enter → 值回「每天 09:00」、它自己停用,焦點仍在「重設」(aria-disabled、原生 disabled=false;修前掉到 body)',
    s.value === '每天 09:00' && s.active === 'BUTTON:重設' && s.ariaDisabled && s.nativeDisabled === false, s)
  })

  await part(async () => {
  // ── E-datatable-hidden-col(格游標所在的欄被隱藏 → 游標不懸空、Esc 不被困住)──
  await scene('tableHide'); await openDialog()
  await d.click('#scene-dialog [data-cell-id="r1:qty"]')
  before = await snap('table')
  needs(before.cursor, '點「數量」格沒有格游標', before)
  // 用鍵盤按「隱藏數量欄」:指標按在表格外會先觸發表格的「點別處清游標」(那條路本來就不懸空);鍵盤 / 程式改欄位顯示(欄位選單的鍵盤路、
  // consumer 自己的 columnVisibility)沒有那一下 pointerdown,游標才會懸空 —— 量的是這條
  await d.focus('#scene-dialog [data-hide-qty]'); await d.press('Enter')
  needs(!(await page.$('#scene-dialog [data-cell-id="r1:qty"]')), '按了「隱藏數量欄」數量欄還在', null)
  await d.focus('#scene-dialog [role="grid"]')
  await d.press('ArrowDown')
  const reseeded = await snap('table')
  steps = await escapeUntilClosed('table')
  check('E-datatable-hidden-col', 'contract', 'Dialog 裡試算表 DataTable:點「數量」格 → 隱藏「數量」欄 → ↓ 重新放上游標(游標不懸空)→ 第一下 Esc 清游標、對話框不關 → 第二下關;焦點從不落 body(修前游標懸空:方向鍵沒反應、Esc 五下都關不掉)',
    reseeded.cursor && steps.length === 2 && steps[0].dialog && !steps[0].cursor && !steps[1].dialog && neverBody(steps), { reseeded, steps })
  })

  await part(async () => {
  // ── E-unchained(consumer 蓋掉 getInputProps 的 onKeyDown 沒轉呼叫 → 沒有回復,但第一下 Esc 照常關)──
  await scene('unchained'); await openDialog()
  await d.click('#scene-dialog input[name="title"]'); await page.keyboard.press('End'); await d.type('(急)')
  const typedTitle = await snap('unchained')
  needs(typedTitle.values?.startsWith('修正登入逾時(急)'), '標題沒打進去', typedTitle)
  const titleSteps = await escapeUntilClosed('unchained')
  await openDialog()
  await d.focus('#scene-dialog input[role=combobox]'); await d.clearFocused(); await d.type('2026/04/01'); await d.press('Enter')
  const typedDue = await snap('unchained')
  needs(typedDue.values?.endsWith('|2026-04-01') && !typedDue.calendar, '截止日沒有改成 2026-04-01(或日曆還開著)', typedDue)
  const dueSteps = await escapeUntilClosed('unchained')
  check('E-unchained', 'contract', 'Dialog 裡 consumer 展開 getInputProps 後自己蓋掉 onKeyDown、沒轉呼叫(輸入框、可打字 DatePicker 各一),欄位改過 → 第一下 Esc 就關對話框(沒有回復,但不困住;修前的 Esc 層實作五下都關不掉),consumer 自己的鍵盤處理只被叫一次',
    // 只量「不困住」;關閉後焦點回哪裡是 F-menu / form-validation-contract R-return 的事(基準樹的受控對話框關閉後焦點掉到 body,不讓這一列跟著紅)
    closedAt(titleSteps) === 1 && closedAt(dueSteps) === 1
    && titleSteps[0].keys.title - typedTitle.keys.title === 1 && dueSteps[0].keys.due - typedDue.keys.due === 1, { typedTitle, titleSteps, typedDue, dueSteps })
  })

  await part(STYLED, async () => {
  // ── B-overflow(Combobox「+N」浮出清單也是同一個欄位)──
  await scene('overflow')
  await d.focus('form[aria-label="標籤表單"] [role="combobox"]')
  before = await snap('overflow')
  needs(before.plusN, '窄欄位四個 Tag 沒有出現「+N」', before)
  await page.hover('[data-overflow-indicator]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('滑不到「+N」') })
  await d.waitFor(() => { const t = document.querySelector('form[aria-label="標籤表單"] [role="combobox"]'); return Array.from(document.querySelectorAll('[data-collection-remove]')).some((b) => !t?.contains(b) && b.getClientRects().length > 0) }, '「+N」浮出清單沒開')
  const cardRemove = await page.evaluateHandle(() => { const t = document.querySelector('form[aria-label="標籤表單"] [role="combobox"]'); return Array.from(document.querySelectorAll('[data-collection-remove]')).find((b) => !t?.contains(b) && b.getClientRects().length > 0) })
  const box = await cardRemove.asElement()?.boundingBox()
  needs(box, '「+N」卡裡的 × 量不到位置', null)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await d.settle(); await d.focusStable()
  const afterCard = await snap('overflow')
  // 焦點移到欄位外的按鈕 = 真的離開(卡還開著時它可能蓋在按鈕上,不用滑鼠點;離開的判準只看焦點去了哪)
  await d.focus('[data-after]')
  const afterLeave = await snap('overflow')
  check('B-overflow', 'contract', '必填 Combobox(非搜尋型,窄欄位四個 Tag)焦點在觸發區,用滑鼠按「+N」浮出清單裡的 × → 那一項移除、consumer 的 onBlur 不跑(焦點搬進卡不算離開);焦點移到欄位外的按鈕 → 跑一次',
    afterCard.tags?.split(',').length === 3 && afterCard.blur === 0 && afterLeave.blur === 1, { before, afterCard, afterLeave })

  // ── B-leave / N-esc-tab(2026-10-21 r1b fields F1 / N1;用到版面與收起動畫,放在注入樣式之後)──
  // 彈出層開著時離開欄位(點空白處 / 直接點下一格 / 不可搜尋與可搜尋的 Select 按 Tab),必填驗證跑一次;Esc 收起後馬上按 Tab 走到下一格
  })

  await part(STYLED, async () => {
  const blank = {}
  for (const c of LEAVE) {
    const openClean = await leaveRun(c, 'click')
    const b = await page.locator('[data-leave-blank]').boundingBox()
    needs(b, '量不到空白處', null)
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await d.settle(); await d.focusStable()
    blank[c.key] = { ...(await snap('leave')), openClean }
  }
  check('B-leave-blank', 'contract', '必填的 Select / 可搜尋的 Select / Combobox / DatePicker / TimePicker / 日期區間 / PeoplePicker 經 getInputProps 接線:打開時沒有錯誤,彈出層開著時點空白處 → 那一欄的驗證跑一次、錯誤出現',
    LEAVE.every((c) => leaveOk(blank[c.key], c.key)), blank)
  const nextField = {}
  for (const c of LEAVE) {
    const openClean = await leaveRun(c, 'click')
    await d.click('[data-leave-next]')
    nextField[c.key] = { ...(await snap('leave')), openClean }
  }
  check('B-leave-next', 'contract', '同上七種:彈出層開著時直接點下一格(一般輸入框)→ 焦點在那一格、那一欄的驗證跑一次、錯誤出現(最常見的走法)',
    LEAVE.every((c) => leaveOk(nextField[c.key], c.key) && nextField[c.key].active === 'INPUT:備註'), nextField)
  const tabbed = {}
  for (const c of LEAVE.slice(0, 2)) {
    const openClean = await leaveRun(c, 'kbd')
    await d.press('Tab')
    tabbed[c.key] = { ...(await snap('leave')), openClean }
  }
  check('B-leave-tab', 'contract', '不可搜尋與可搜尋的 Select 清單開著按 Tab → 選定反白那一項、焦點走到下一格、那一欄的驗證跑一次(修前不跑;Combobox / DatePicker / TimePicker 開著按 Tab 照規格在面板裡繞圈,不算離開)',
    LEAVE.slice(0, 2).every((c) => tabbed[c.key].openClean && tabbed[c.key].blur[c.key] === 1 && tabbed[c.key].active === c.next), tabbed)
  })

  await part(STYLED, async () => {
  const escTab = {}
  // 量這一列時把收起動畫放慢到 1200ms(同 select-tab-leave 的注入):Esc → 確認收起已開始 → Tab 三步都經 CDP 來回,
  // 產品的 150ms 空窗在慢的 runner 上會被整段跨過 —— 2026-10-21 selftest 四條 lane 並行時實測 Tab 晚到 8ms、或連「收起已開始」都沒看到
  // 就已卸載,兩次都成了儀器失效(M32 第四題:機器慢的時候還會綠嗎)。放慢不改變被量的事:修前焦點要等內容卸載才還(Tab 落在
  // 空窗裡照樣被吃掉),修後在收起開始那一刻就還,與動畫多長無關。
  const EXIT_SLOW_CSS = '[data-radix-popper-content-wrapper] [data-state="closed"] { animation-duration: 1200ms !important; transition-duration: 1200ms !important }'
  const escTabRun = async (key, open, contentSel, next, inside) => {
    await scene('leave')
    await open()
    const slow = await page.addStyleTag({ content: EXIT_SLOW_CSS })
    try {
      await page.evaluate(() => window.__exitWatch())
      await page.keyboard.press('Escape')
      // 收起動畫已經開始、內容還在(Radix 等內容卸載才還焦點的那段空窗)才按 Tab
      await page.waitForFunction((sel) => !!document.querySelector(`${sel}[data-state="closed"]`), contentSel, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${key}:Esc 之後等不到收起動畫開始(${contentSel})`) })
      await page.keyboard.press('Tab')
      // 等內容真的卸載(修前的焦點歸還發生在這一刻)再讀焦點,不靠「版面靜止」剛好等得夠久
      await page.waitForFunction(() => window.__exitEndAt != null, null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${key}:收起動畫播不完(浮層內容一直沒卸載)`) })
      await d.settle(); await d.focusStable()
      const t = await page.evaluate(() => ({ tabAt: window.__tabAt, exitEndAt: window.__exitEndAt }))
      needs(t.tabAt != null && t.exitEndAt != null && t.tabAt < t.exitEndAt, `${key}:Tab 沒落在收起動畫期間(量不到那段空窗)`, t)
      const first = inside ? await snap('leave') : null
      if (inside) await d.press('Tab')
      escTab[key] = { ...(await snap('leave')), next, ...(inside && { first, stayed: first.active === inside && !first.blur[key] }) }
    } finally {
      await slow.evaluate((n) => n.remove()).catch(() => {})
    }
  }
  for (const c of LEAVE) {
    const content = c.popup.startsWith('[role="dialog"]') ? c.popup : '[data-radix-popper-content-wrapper] [role="dialog"]'
    await escTabRun(c.key, async () => { await d.focus(c.sel); await d.press(c.kbd); await waitSel(c.popup, `${c.key} 的彈出層沒開`) }, content, c.next, c.inside)
  }
  await escTabRun('popover', async () => { await d.focus('[data-leave-pop]'); await d.press('Enter'); await waitSel('[aria-label="篩選面板"]', 'Popover 沒開') }, '[aria-label="篩選面板"]', 'BUTTON:之後')
  check('N-esc-tab', 'contract', 'Esc 收起後、收起動畫還在播時按 Tab(七種欄位 + 一般 Popover)→ 焦點走到觸發點的下一格(不停在原處、不掉到 body;日期區間先停在結束那顆,不算離開);欄位的驗證跑一次(修前 Tab 被吃掉:焦點停在原欄位,可搜尋 Select 掉到 body;T11 讓收起動畫真的會播之後才有)',
    LEAVE.every((c) => escTab[c.key].active === c.next && escTab[c.key].blur[c.key] === 1 && escTab[c.key].stayed !== false) && escTab.popover.active === 'BUTTON:之後', escTab)
  })

  await part(STYLED, async () => {
  // N-esc-tab-modal(2026-10-27,待辦總帳 R1b-FN1b):Dialog / Sheet 的收起動畫 250ms,同上放慢到 1200ms(理由同上 —— 被量的事與動畫多長無關)
  const MODAL_EXIT = [
    { key: 'dialog', next: 'BUTTON:之後一', close: async () => { await page.keyboard.press('Escape') } },
    { key: 'sheet', next: 'BUTTON:之後二', close: async () => { await page.keyboard.press('Escape') } },
    // 程式打開、打開時焦點不在任何一顆上,觸發鈕還在(BL-1450)
    { key: 'dialog', byCode: true, next: 'BUTTON:之後一', close: async () => { await page.keyboard.press('Escape') } },
    { key: 'dialog', byCode: true, hold: true, next: 'BUTTON:之後一', close: async () => { await page.keyboard.press('Escape') } }, // 開著時觸發鈕停用:最近按的那一顆跟著上一頁不見了,不能只靠它猜
    { key: 'sheet', byCode: true, next: 'BUTTON:之後二', close: async () => { await page.keyboard.press('Escape') } },
    // 非同步關閉:鍵盤按「儲存」,50ms 後 setOpen(false) —— 不是離散事件裡的更新(存檔成功後關閉的常見寫法)
    { key: 'save', next: 'BUTTON:之後三', close: async () => { await d.focus('[data-exit-save]'); await page.keyboard.press('Enter') } },
    // FileViewer(2026-11-04,DA-esc-tab):受控 open、沒有觸發點 —— 開啟者是一般按鈕,Esc 收起後同樣要在收起那一刻還
    { key: 'fileviewer', next: 'BUTTON:之後四', close: async () => { await page.keyboard.press('Escape') } },
  ]
  const modalExit = {}, nameOf = (c) => `${c.key}${c.byCode ? ',程式打開' : ''}${c.hold ? ',開著時觸發鈕停用' : ''}`
  for (const c of MODAL_EXIT) {
    const probe = `[data-exit-probe="${c.key}"]`
    await scene('modalExit')
    if (c.byCode) {
      needs(await page.evaluate(() => { document.activeElement?.blur?.(); return document.activeElement === document.body }), `${c.key}:打開前焦點不在頁面上`)
      await page.evaluate(({ key, hold }) => window.__openByCode[key](hold), { key: c.key, hold: !!c.hold })
    } else { await d.focus(`[data-exit-trigger="${c.key}"]`); await d.press('Enter') }
    await waitSel(`${probe}[data-state="open"]`, `${c.key} 沒開`)
    const slow = await page.addStyleTag({ content: `${probe}[data-state="closed"] { animation-duration: 1200ms !important; transition-duration: 1200ms !important }` })
    try {
      await page.evaluate((sel) => window.__exitWatchFor(sel), probe)
      await c.close()
      await page.waitForFunction((sel) => !!document.querySelector(`${sel}[data-state="closed"]`), probe, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${c.key}:關閉之後等不到收起動畫開始`) })
      // 收起動畫期間(內容還在)量:觸發鈕的祖先鏈有沒有 aria-hidden、內容 inert 了沒
      const during = await page.evaluate(({ sel, trig }) => ({ hidden: window.__hiddenPath(trig), inert: document.querySelector(sel)?.inert ?? null, present: !!document.querySelector(sel) }), { sel: probe, trig: `[data-exit-trigger="${c.key}"]` })
      await page.keyboard.press('Tab')
      await page.waitForFunction(() => window.__exitEndAt != null, null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${c.key}:收起動畫播不完(內容一直沒卸載)`) })
      await d.settle(); await d.focusStable()
      const t = await page.evaluate(() => ({ tabAt: window.__tabAt, exitEndAt: window.__exitEndAt }))
      needs(during.present && t.tabAt != null && t.exitEndAt != null && t.tabAt < t.exitEndAt, `${c.key}:Tab 沒落在收起動畫期間(量不到那段空窗)`, { during, ...t })
      modalExit[nameOf(c)] = { ...(await snap()), during, next: c.next }
    } finally {
      await slow.evaluate((n) => n.remove()).catch(() => {})
    }
  }
  check('N-esc-tab-modal', 'contract', 'Dialog / Sheet 由觸發鈕開、FileViewer 由一般按鈕受控開:Esc 收起後、收起動畫還在播時按 Tab → 焦點走到觸發鈕的下一格;同一段空窗裡觸發鈕的祖先鏈沒有 aria-hidden、淡出中的內容 inert;對話框裡的「儲存」非同步關閉、程式打開(打開時焦點不在任何一顆上)也一樣(修前 Tab 被吃掉:焦點等內容卸載才回觸發鈕,期間觸發鈕在 aria-hidden 底下)',
    MODAL_EXIT.every((c) => { const got = modalExit[nameOf(c)]; return got.active === c.next && got.during.hidden.length === 0 && got.during.inert === true }), modalExit)
  })

  // ── N-esc-tab-in-dialog(2026-12-28,BL-1464):同上放慢到 1200ms;每一下都要落在裡層還沒卸載的時候,否則量不到 ──
  await part(STYLED, async () => {
  const nested = {}
  for (const key of [...['dialog', 'sheet'].flatMap((host) => ['menu', 'popover', 'confirm'].map((kind) => `${host}-${kind}`)), 'dialog-menu-lines']) {
    await scene(`nestedExit-${key}`)
    await d.focus('[data-nest-open]'); await d.press('Enter')
    await waitSel('[data-nest-host][data-state="open"]', `${key}:外層沒開`)
    await d.focus('[data-nest-more]'); await d.press('Enter')
    await waitSel('[data-nest-probe][data-state="open"]', `${key}:裡層沒開`)
    const slow = await page.addStyleTag({ content: '[data-nest-probe][data-state="closed"] { animation-duration: 1200ms !important; transition-duration: 1200ms !important }' })
    // 裡層離開畫面的那一刻(同一個微任務)再按一下 Tab:外層的焦點圈要等後面的計時器才恢復,真的按鍵打不準這段,用送出的事件
    await page.evaluate(() => {
      const probe = document.querySelector('[data-nest-probe]')
      window.__nestGone = null
      new MutationObserver((_, watch) => {
        if (probe.isConnected) return
        watch.disconnect()
        const from = document.activeElement
        from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
        window.__nestGone = from === document.activeElement ? '沒人接' : document.activeElement.getAttribute('aria-label')
      }).observe(document.body, { childList: true, subtree: true })
    })
    try {
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !!document.querySelector('[data-nest-probe][data-state="closed"]'), null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${key}:Esc 之後等不到裡層開始收`) })
      // 焦點在收起那一刻就回「更多」;沒回來是產品的事,照樣往下按、由落點判紅(等在淡出的 1200ms 裡)
      await page.waitForFunction(() => document.activeElement?.matches('[data-nest-more]'), null, { timeout: 300 }).catch(() => {})
      const stops = []
      // End 把第一下 Tab 的反白收掉:輸入框自己會留著反白,不收掉就看不出繞回來那一下有沒有重新反白
      for (const press of ['Tab', 'Control+Tab', 'End', 'Tab', 'Shift+Tab']) {
        await page.keyboard.press(press)
        stops.push(await page.evaluate(() => {
          const el = document.activeElement, host = document.querySelector('[data-nest-host]')
          const name = el?.getAttribute('aria-label') || el?.textContent?.trim() || el?.tagName
          return `${host?.contains(el) ? '' : '框外:'}${name}${el?.selectionEnd > el?.selectionStart ? '(反白)' : ''}`
        }))
      }
      needs(await page.evaluate(() => !!document.querySelector('[data-nest-probe]')), `${key}:按完時裡層已經卸載(量不到淡出那段)`, stops)
      await page.waitForFunction(() => window.__nestGone !== null, null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${key}:裡層一直沒離開畫面`) })
      nested[key] = [...stops, `離開畫面那一刻:${await page.evaluate(() => window.__nestGone)}`].join(' → ')
    } finally {
      await slow.evaluate((n) => n.remove()).catch(() => {})
    }
  }
  await scene('nestedExit-corner')
  await d.focus('[data-nest-more]'); await d.press('Enter')
  await waitSel('[data-nest-probe][data-state="open"]', '角落導覽卡:小面板沒開')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('[data-nest-probe]'), null, { timeout: WAIT_CAP_MS })
    .catch(() => { throw new InstrumentError('角落導覽卡:小面板收不掉') })
  await d.settle(); await d.focusStable()
  const buttons = await page.evaluate(() => { const all = [...document.querySelectorAll('[role="dialog"] button')]; all[0]?.focus(); return all.length })
  needs(buttons > 1, '角落導覽卡沒出現', { buttons })
  const inCard = []
  for (let i = 0; i < buttons; i++) { await page.keyboard.press('Tab'); inCard.push(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))) }
  nested.corner = inCard.includes(false) ? '走得出去' : '一直在卡裡繞'
  check('N-esc-tab-in-dialog', 'contract', '對話框 / 側板裡的選單、小面板、疊在上面的確認框 Esc 收起後,收起動畫還在播時按 Tab、Ctrl+Tab、End、Tab、Shift+Tab → 備註、不動、收掉反白、繞回框裡第一格「關閉」、再繞回備註(單行的重新整段反白,多行的不反白 —— 接著打字會蓋掉整段);裡層離開畫面的那一刻立刻再按 Tab → 一樣繞回「關閉」(修前走到頁尾看不見的護欄,再按到對話框後面的頁面);頁面上的浮層收完之後,在角落導覽卡裡按 Tab 走得出去',
    Object.entries(nested).every(([key, path]) => path === (key === 'corner' ? '走得出去' : `${key.endsWith('-lines') ? '備註 → 備註 → 備註 → 關閉 → 備註' : '備註(反白) → 備註(反白) → 備註 → 關閉 → 備註(反白)'} → 離開畫面那一刻:關閉`)), nested)
  })

  // ── F-mask-middle-press(2026-12-26,BL-1404)──
  await part(STYLED, async () => {
  const maskPress = {}
  for (const key of ['dialog', 'sheet']) {
    const probe = `[data-exit-probe="${key}"]`
    await scene('modalExit')
    await d.focus(`[data-exit-trigger="${key}"]`); await d.press('Enter')
    await waitSel(`${probe}[data-state="open"]`, `${key} 沒開`)
    // 整段都看,在頁面裡記:中途掉出去、收完才接回來的,只看最後看不出來
    await page.evaluate(() => { window.__offPage = []; window.__offPageStop = new AbortController(); document.addEventListener('focusout', (e) => { if (!e.relatedTarget) window.__offPage.push(e.target.textContent || e.target.tagName) }, { capture: true, signal: window.__offPageStop.signal }) })
    await page.mouse.click(5, VIEWPORT.height - 5, { button: 'middle' })
    await page.waitForSelector(probe, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${key}:中鍵按遮罩沒有關掉`) })
    await d.settle(); await d.focusStable()
    maskPress[key] = { active: (await snap()).active, offPage: await page.evaluate(() => { window.__offPageStop.abort(); return window.__offPage }) }
  }
  check('F-mask-middle-press', 'contract', 'Dialog / Sheet 開著、滑鼠中鍵按遮罩 → 焦點回觸發鈕,從按下到收完都沒掉到頁面(中鍵按下當場就收,同一下接著的 mousedown 照瀏覽器預設會把焦點搬走)',
    maskPress.dialog.active === 'BUTTON:新增成員' && maskPress.sheet.active === 'BUTTON:編輯成員' && Object.values(maskPress).every((got) => got.offPage.length === 0), maskPress)
  })

  // ── F-opener-gone-closing(2026-12-28,BL-1450):存完那一列移走,落在收起動畫裡;放慢到 1200ms 的理由同 N-esc-tab-modal ──
  await part(STYLED, async () => {
  const goneClosing = {}
  for (const key of ['dialog', 'sheet', 'fileviewer']) {
    const probe = `[data-exit-probe="${key}"]`, opener = `[data-exit-trigger="${key}"]`
    await scene('modalExit')
    await d.focus(opener); await d.press('Enter')
    await waitSel(`${probe}[data-state="open"]`, `${key} 沒開`)
    const slow = await page.addStyleTag({ content: `${probe}[data-state="closed"] { animation-duration: 1200ms !important; transition-duration: 1200ms !important }` })
    try {
      await page.evaluate((sel) => window.__exitWatchFor(sel), probe)
      await page.keyboard.press('Escape')
      await page.waitForFunction((sel) => !!document.querySelector(`${sel}[data-state="closed"]`), probe, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${key}:關閉之後等不到收起動畫開始`) })
      const { back, goneAt } = await page.evaluate(({ sel, k }) => { const back = !!document.activeElement?.matches(sel); window.__goneOpener(k); return { back, goneAt: performance.now() } }, { sel: opener, k: key })
      await page.waitForFunction(() => window.__exitEndAt != null, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${key}:收起動畫播不完(內容一直沒卸載)`) })
      await d.settle(); await d.focusStable()
      const t = await page.evaluate((sel) => ({ exitEndAt: window.__exitEndAt, left: !!document.querySelector(sel) }), opener)
      needs(goneAt < t.exitEndAt && !t.left, `${key}:打開它的那一顆不是在收起動畫裡不見的`, { goneAt, ...t })
      goneClosing[key] = { active: (await snap()).active, back } // back = 收起那一刻有沒有先還給它(由 N-esc-tab-modal 判,這裡只留紀錄)
    } finally {
      await slow.evaluate((n) => n.remove()).catch(() => {})
    }
  }
  check('F-opener-gone-closing', 'contract', '焦點已還給打開它的那一顆,收起動畫還在播時那一顆不見了(存完那一列移走;Dialog / Sheet / FileViewer)→ 收完後焦點到它原來位置的下一站,不掉到頁面',
    goneClosing.dialog.active === 'BUTTON:之後一' && goneClosing.sheet.active === 'BUTTON:之後二' && goneClosing.fileviewer.active === 'BUTTON:之後四', goneClosing)
  })

  await part(STYLED, async () => {
  // ── F-confirm-close-parent(2026-12-11,BL-430):從疊在 Dialog / Sheet 上的確認框關掉整個外層 → 焦點回外層的觸發鈕 ──
  // 要有收起動畫才量得到(確認框先進收起、外層後進收起,兩段重疊):本段在注入 STYLE 的範圍內(沒有動畫時兩層當下卸載,修前也回得去)
  const confirmParent = {}
  for (const name of ['confirmParentDialog', 'confirmParentSheet', 'confirmParentDialogDefault', 'confirmParentSheetDefault']) {
    for (const how of ['keyboard', 'mouse']) {
      await scene(name)
      const act = async (sel) => { if (how === 'keyboard') { await d.focus(sel); await d.press('Enter') } else await d.click(sel) }
      await act('[data-parent-trigger]')
      await waitSel('[data-parent-probe][data-state="open"]', `${name} ${how}:外層沒開`)
      await act('[data-parent-probe] [data-dismiss]')
      await waitSel('[data-confirm-probe][data-state="open"]', `${name} ${how}:按外層 × 沒有跳出確認框`)
      await act('[data-discard]')
      await page.waitForFunction(() => !document.querySelector('[data-parent-probe]') && !document.querySelector('[data-confirm-probe]'), null, { timeout: WAIT_CAP_MS })
        .catch(() => { throw new InstrumentError(`${name} ${how}:外層與確認框收不掉`) })
      await d.settle(); await d.focusStable()
      confirmParent[`${name}:${how}`] = (await snap()).active
    }
  }
  const atTrigger = (prefix) => ['keyboard', 'mouse'].every((how) => confirmParent[`${prefix}:${how}`] === 'BUTTON:任務類型設定')
  check('F-confirm-close-parent', 'contract', '觸發鈕開的 Dialog / Sheet 上疊確認框,按外層 × → 確認框「不儲存並關閉」(確認框擋掉自己的還焦點、再關外層)→ 兩層收完後焦點在外層的觸發鈕;鍵盤與滑鼠各一次(修前落 body:外層收起時焦點還困在收起中的確認框裡,被當成「已被接走」)',
    atTrigger('confirmParentDialog') && atTrigger('confirmParentSheet'), confirmParent)
  check('CTRL-confirm-close-parent', 'control', '對照:同一個疊法、確認框不擋還焦點(先還給外層 ×、外層再關)→ 焦點在外層的觸發鈕(量具看得到「回到觸發鈕」)',
    atTrigger('confirmParentDialogDefault') && atTrigger('confirmParentSheetDefault'), confirmParent)
  })

  await part(STYLED, async () => {
  // 對照:彈出層關著時 Tab 離開 —— 量具看得到 blur 與錯誤(全部突變都必須綠)
  await scene('leave')
  await d.focus(LEAVE[0].sel); await d.press('Tab')
  const closedLeave = await snap('leave')
  check('CTRL-leave', 'control', '彈出層關著時 Tab 離開必填 Select → 驗證跑一次、錯誤出現(量具看得到 blur 與錯誤)', closedLeave.errors.includes('bank') && closedLeave.blur.bank === 1 && closedLeave.active === 'DIV:分行', closedLeave)
  })

  await part(STYLED, async () => {
  // ── F-look(可聚焦的停用與原生停用逐項同色:靜止 / 滑過 / 按住 × 淺深兩色)──
  await scene('look')
  const lookOf = (selector) => page.$eval(selector, (el) => {
    const c = getComputedStyle(el)
    return { bg: c.backgroundColor, color: c.color, border: [c.borderTopColor, c.borderRightColor, c.borderBottomColor, c.borderLeftColor].join(' '), opacity: c.opacity, cursor: c.cursor }
  })
  const lookStates = async (selector) => {
    await away(); const rest = await lookOf(selector)
    const c = await centerOf(selector)
    await page.mouse.move(c.x, c.y); await d.settle(); const hover = await lookOf(selector)
    await page.mouse.down(); await d.settle(); const press = await lookOf(selector); await page.mouse.up(); await d.settle()
    return { rest, hover, press }
  }
  const lookDiffs = []
  const lookFacts = []
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
    await d.settle()
    for (const row of ['primary', 'secondary', 'tertiary', 'text', 'link', 'primary+danger', 'secondary+danger', 'text+danger']) {
      const native = await lookStates(`[data-look="${row}"] [data-native]`)
      const focusable = await lookStates(`[data-look="${row}"] [data-focusable]`)
      lookFacts.push(await page.$eval(`[data-look="${row}"] [data-focusable]`, (el) => el.hasAttribute('data-disabled-focusable') && el.disabled === false))
      for (const state of ['rest', 'hover', 'press']) {
        for (const key of Object.keys(native[state])) {
          if (native[state][key] !== focusable[state][key]) lookDiffs.push(`${theme} ${row} ${state} ${key}:原生 ${native[state][key]} / 可聚焦 ${focusable[state][key]}`)
        }
      }
    }
  }
  // 「按了之後自己變停用」的送出鈕(淺色):用滑鼠按下去 → 握著焦點時被停用 → 指標仍在它上面(滑過)
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await scene('look')
  const heldCenter = await centerOf('[data-look="held"] [data-focusable]')
  await page.mouse.click(heldCenter.x, heldCenter.y); await d.settle(); await d.focusStable()
  const heldHover = await lookOf('[data-look="held"] [data-focusable]')
  const heldFacts = await page.$eval('[data-look="held"] [data-focusable]', (el) => ({ focusable: el.hasAttribute('data-disabled-focusable') && el.disabled === false, focused: document.activeElement === el }))
  const nativeCenter = await centerOf('[data-look="held"] [data-native]')
  await page.mouse.move(nativeCenter.x, nativeCenter.y); await d.settle()
  const nativeHover = await lookOf('[data-look="held"] [data-native]')
  for (const key of Object.keys(nativeHover)) if (nativeHover[key] !== heldHover[key]) lookDiffs.push(`light held hover ${key}:原生 ${nativeHover[key]} / 可聚焦 ${heldHover[key]}`)
  await away()
  await page.evaluate(() => { delete document.documentElement.dataset.theme })
  check('F-look', 'contract', '可聚焦的停用(忙碌鈕 primary / secondary / tertiary / text / link / 三種 danger;存檔後握著焦點的送出鈕)與原生停用逐項同色 —— 靜止 / 滑過 / 按住 × 淺深兩色,背景 / 字 / 四邊框 / 不透明度 / 游標;忙碌鈕確實是可聚焦的停用(修前滑過變回原本的填色)',
    lookDiffs.length === 0 && lookFacts.every(Boolean) && heldFacts.focusable && heldFacts.focused, { diffs: lookDiffs.slice(0, 12), diffCount: lookDiffs.length, notFocusable: lookFacts.filter((f) => !f).length, heldFacts })
  })

  await part(STYLED, async () => {
  // ── F-shell-ring(浮層裡沒有可聚焦控件 → 開啟落點是殼 → 殼不畫焦點框;focus-canonical.md「E. 浮層程式落點」)──
  // 量具前提(needs):焦點真的在殼上、殼是 :focus-visible —— 不成立就量不到框,是儀器失效不是通過。
  // 對照組:突變 dialog-shell-ring / sheet-shell-ring 各把殼的 outline-none 拿掉,這一列必紅(Popover 那一格是同族、修前就綠)。
  const shellRows = []
  for (const [kind, sel] of [['dialog', DIALOG], ['sheet', DIALOG], ['popover', '#scene-popover']]) {
    await scene(`shell${kind[0].toUpperCase()}${kind.slice(1)}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${sel}[data-state="open"]`, `${kind} 沒開`)
    const got = await page.evaluate((s) => {
      const shell = document.querySelector(s)
      const a = document.activeElement
      const c = a ? getComputedStyle(a) : null
      return { kind: s, onShell: !!shell && a === shell, focusVisible: !!a?.matches(':focus-visible'), outlineStyle: c?.outlineStyle ?? null, outlineWidth: c?.outlineWidth ?? null }
    }, sel)
    needs(got.onShell && got.focusVisible, `${kind}:開啟落點不是殼、或殼不是 :focus-visible(量不到框)`, got)
    shellRows.push({ ...got, kind })
    await closeOverlay()
  }

  check('F-shell-ring', 'contract', '浮層裡沒有可聚焦控件(Dialog / Sheet / Popover,只有標題列的 ×),用鍵盤開啟 → 開啟落點是殼、殼是 :focus-visible,殼不畫焦點框(outline-style none;focus-canonical E 類;修前 Dialog / Sheet 畫 2px 框)',
    shellRows.length === 3 && shellRows.every((r) => r.outlineStyle === 'none'), shellRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing(浮層 body 第一個欄位是 DS 下拉 → 開啟落點是那個下拉的觸發欄位;dialog.spec.md「A11y 預設」開啟落點)──
  // 量具前提(needs):浮層真的開了、兩層陷阱(type=hidden、Select 的鏡像輸入框)真的在場 —— 不在場這一列就量不到修前那個錯。
  // 對照組:突變 open-focus-no-combobox(lib 那一支)、dialog / sheet / popover-open-landing-own-selector(各自退回修前選擇器)。
  const landingRows = []
  for (const [kind, sel] of [['dialog', DIALOG], ['sheet', DIALOG], ['popover', '#scene-popover'], ['popoverBody', '#scene-popover']]) {
    await scene(`landing${kind[0].toUpperCase()}${kind.slice(1)}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${sel}[data-state="open"]`, `${kind} 沒開`)
    const opened = await landingState()
    needs(opened.traps.hidden && opened.traps.info && opened.traps.mirror, `${kind}:陷阱不在場(type=hidden / 說明圖示 ⓘ / Select 鏡像輸入框),量不到修前的錯`, opened)
    await d.press('Tab')
    const afterTab = await landingState()
    landingRows.push({ kind, opened, afterTab: { field: afterTab.field, role: afterTab.role, name: afterTab.name } })
    await closeOverlay()
  }
  check('F-open-landing', 'contract', '浮層 body 第一個欄位是 DS 下拉(Dialog / Sheet / Popover / Popover 有標題列動作與 PopoverBody;表單最前面有 type=hidden、第一欄標籤有說明圖示 ⓘ、Select 內有鏡像輸入框),用鍵盤開啟 → 焦點在那個下拉的觸發欄位(role=combobox、在 Tab 路上、不在 aria-hidden 裡、可及名稱 =「專案」);按 Tab 到下一個欄位「狀態」(修前落在鏡像輸入框 / hidden:讀屏念不到、Enter 打不開、Tab 跳過「專案」)',
    landingRows.length === 4 && landingRows.every((r) => r.opened.role === 'combobox' && r.opened.tabIndex >= 0 && !r.opened.inAriaHidden && r.opened.name === '專案'
      && r.opened.field === 'project' && r.afterTab.field === 'status' && r.afterTab.role === 'combobox'), landingRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-info-only(body 只有一顆說明圖示 ⓘ → 有頁尾按鈕停在頁尾第一顆,沒有才落在 ⓘ;BL-1450)──
  const infoRows = []
  for (const [kind, sel] of [['Dialog', DIALOG], ['Sheet', DIALOG], ['Popover', '#scene-popover']]) for (const footer of [false, true]) {
    await scene(`infoOnly${kind}${footer ? '_footer' : ''}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${sel}[data-state="open"]`, `${kind} 沒開`)
    infoRows.push({ kind, footer, ...await page.evaluate(() => { const el = document.activeElement; return { at: el?.matches('[data-cancel]') ? 'cancel' : (el?.getAttribute('data-slot') ?? el?.tagName ?? null), info: !!document.querySelector('[data-state="open"] [data-slot="info-tooltip"]') } }) })
    await closeOverlay()
  }
  check('F-open-landing-info-only', 'contract', 'Dialog / Sheet / Popover 的 body 只有一顆說明圖示 ⓘ,用鍵盤開啟 → 有頁尾按鈕停在頁尾第一顆「取消」,除了 × 沒有別的才停在 ⓘ',
    infoRows.length === 6 && infoRows.every((r) => r.info && r.at === (r.footer ? 'cancel' : 'info-tooltip')), infoRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-own(產品自己指定落點 → 停在那裡,預設不搶;BL-1450)──
  const ownRows = []
  for (const kind of ['Dialog', 'Sheet', 'Popover']) for (const how of ['auto', 'second', 'info', 'seen']) {
    await scene(`ownLanding${kind}_${how}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel('[data-own][data-state="open"]', `${kind} 沒開`)
    const at = await page.evaluate(() => { const a = document.activeElement; return a?.hasAttribute('data-phone') ? 'second' : a?.dataset.slot === 'info-tooltip' ? 'info' : a?.hasAttribute('data-name') ? 'first' : a?.tagName ?? null })
    await page.keyboard.type('02')
    const typed = await page.evaluate(() => ['name', 'phone'].map((k) => document.querySelector(`[data-own] [data-${k}]`)?.value).join('|'))
    await closeOverlay()
    ownRows.push({ kind, how, at, typed, back: await page.evaluate(() => !!document.activeElement?.hasAttribute('data-open')) })
  }
  check('F-open-landing-own', 'contract', '產品自己指定打開後停在哪(第二欄寫 autoFocus、onOpenAutoFocus 指到第二欄或 ⓘ),Dialog / Sheet / Popover → 停在指定的那一個、打的字進那一欄,關閉後焦點回打開它的按鈕;接了 onOpenAutoFocus 但沒擋預設 → 照預設停在第一欄',
    ownRows.length === 12 && ownRows.every((r) => r.at === ({ auto: 'second', seen: 'first' }[r.how] ?? r.how) && r.typed === ({ info: '|', seen: '02|' }[r.how] ?? '|02') && r.back), ownRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-fields(第一欄是評分 / 滑桿 / 拖放區 → 停在那一欄;可點的步驟不算;BL-1450)──
  const fieldRows = []
  for (const first of ['rating', 'slider', 'upload', 'steps']) {
    await scene(`firstField_${first}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${DIALOG}[data-state="open"]`, 'Dialog 沒開')
    const row = await page.evaluate(() => { const a = document.activeElement, box = document.querySelector('[data-first]'); return { at: box.contains(a) ? 'first' : a?.hasAttribute('data-note') ? 'note' : a?.tagName ?? null, stop: box.querySelector('[role="slider"],[role="button"]')?.tabIndex ?? null } })
    needs(row.stop === 0, `${first}:第一塊裡沒有可以按 Tab 停到的東西,量不到`, row)
    fieldRows.push({ first, ...row })
    await closeOverlay()
  }
  check('F-open-landing-fields', 'contract', 'Dialog body 第一欄是評分 / 滑桿 / 上傳拖放區,用鍵盤開啟 → 停在那一欄,不跳到第二欄;表單上面有可點的步驟 → 停在第一欄,不停在步驟上',
    fieldRows.length === 4 && fieldRows.every((r) => r.at === (r.first === 'steps' ? 'note' : 'first')), fieldRows)
  })

  await part(STYLED, async () => {
  // ── F-reload-return(受控的浮層外包 Suspense,開著時整塊重新載入;BL-1450)──
  const until = (what, why, arg) => page.waitForFunction(what, arg, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`重新載入:${why},量不到`) })
  const reloaded = {}
  for (const kind of ['reload', 'reloadPopover']) {
    await scene('heldKey_' + kind)
    await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, `${kind}:浮層沒開`)
    await page.evaluate(() => window.__reload())
    await until(() => document.activeElement === document.body, `${kind}:浮層藏起來時焦點沒有掉到頁面`)
    await page.evaluate(() => window.__loaded())
    await until((sel) => document.querySelector(sel)?.checkVisibility() !== false, `${kind}:載完之後浮層沒有再出現`, DIALOG)
    await d.settle(); await d.settle()
    const at = () => page.evaluate((sel) => { const now = document.activeElement; return document.querySelector(sel)?.contains(now) ? '浮層裡' : now?.hasAttribute('data-open') ? '打開它的按鈕' : now?.tagName }, DIALOG)
    const back = await at()
    await d.press('Escape'); await until((sel) => !document.querySelector(sel), `${kind}:按 Esc 沒有關掉`, DIALOG); await d.settle()
    reloaded[kind] = { back, closed: await at() }
  }
  check('F-reload-return', 'contract', '受控的對話框、小面板外包 Suspense、開著時整塊重新載入(焦點掉到頁面)→ 載完還開著、焦點回到浮層裡;Esc 關閉後焦點照樣回打開它的那一顆(修前 body)',
    Object.values(reloaded).every((row) => row.back === '浮層裡' && row.closed === '打開它的按鈕'), reloaded)
  })

  await part(STYLED, async () => {
  // ── F-open-held-key(按住打開鍵不放,重複的不算;放開才照常;BL-1450)──
  const hold = async (key, times = 4) => { for (let i = 0; i < times; i += 1) { await page.keyboard.down(key); await d.settle() } await page.keyboard.up(key); await d.settle() }
  const now = () => page.evaluate(() => ({ did: window.__held.splice(0), menus: document.querySelectorAll('[role="menu"][data-state="open"]').length, list: document.querySelectorAll('[role="listbox"]').length, at: document.activeElement?.textContent?.trim() ?? '', text: document.querySelector('textarea')?.value ?? null }))
  const held = {}
  await scene('heldKey_dialog')
  await d.focus('[data-open]'); await hold('Enter'); held.dialog = await now()
  needs(await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), '按住 Enter 打開對話框:焦點沒進文字框,量不到', held.dialog)
  await hold('Enter'); held.dialogAfter = await now()
  await closeOverlay()
  // 文字框裡按住 Enter、途中整塊重新載入:對話框藏起來再出現,還是按下那一刻就開著的那一層 → 換行不中斷
  await scene('heldKey_reload')
  await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
  await d.focus(`${DIALOG} textarea`); await now()
  await page.evaluate((sel) => { window.__node = document.querySelector(sel) }, DIALOG)
  const shown = (want) => page.waitForFunction((want) => window.__node.checkVisibility() === want, want, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`重新載入:對話框${want ? '沒有再出現' : '沒有先藏起來'}`) })
  await page.keyboard.down('Enter'); await page.keyboard.down('Enter')
  await page.evaluate(() => window.__reload()); await shown(false)
  await page.evaluate(() => window.__loaded()); await shown(true); await d.settle()
  needs(await page.evaluate((sel) => document.querySelector(sel) === window.__node && document.activeElement?.tagName === 'TEXTAREA', DIALOG), '重新載入之後不是同一個節點,或焦點不在文字框,量不到', await now())
  await hold('Enter', 2); held.reload = await now()
  await closeOverlay()
  // 收起動畫播到一半就再打開:Radix 沿用同一個節點,只記「新掛上的層」會漏。動畫停在那一格才按,量的不是機器快慢
  const halfways = ['dialog', 'sheet'].flatMap((kind) => [30, 80].map((ms) => ({ kind, ms, row: kind + ms })))
  for (const { kind, ms, row } of halfways) {
    await scene('heldKey_' + kind)
    await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開'); await now()
    await page.evaluate((sel) => { window.__node = document.querySelector(sel) }, DIALOG)
    await page.keyboard.press('Escape')
    const halfway = await page.evaluate((at) => { const going = window.__node.getAnimations(); going.forEach((a) => { a.pause(); a.currentTime = at }); return going.length > 0 && window.__node.dataset.state === 'closed' }, ms)
    await d.focus('[data-open]'); await hold('Enter'); held[row] = await now()
    needs(halfway && await page.evaluate((sel) => document.querySelector(sel) === window.__node, DIALOG), `${kind} 收起動畫播到 ${ms} 毫秒再打開:沒有沿用同一個節點,量不到`, { halfway, ...held[row] })
    await closeOverlay()
  }
  for (const key of ['Enter', 'Space']) {
    await scene('heldKey_menu')
    await d.focus('[data-open]'); await hold(key); held['menu' + key] = await now()
    if (held['menu' + key].menus) { await hold(key); held['sub' + key] = await now() }
  }
  await scene('heldKey_menu')
  await d.focus('[data-open]'); await hold('ArrowDown', 2); held.arrow = await now()
  await scene('heldKey_field')
  await d.focus('[role="combobox"]'); await hold('Enter'); held.field = await now()
  const quiet = (row, menus, at) => !!row && row.did.length === 0 && row.menus === menus && row.at === at
  check('F-open-held-key', 'contract', '按住 Enter / 空白鍵打開對話框、選單、子選單、搜尋框在欄位裡的下拉 → 同一次按住的重複按鍵不換行、不選、不關;放開之後在文字框按住 Enter 照樣連續換行,途中整塊重新載入也不中斷;按住 ↓ 打開選單照樣往下走(patterns/overlay-surface/overlay-surface.spec.md「A11y 預設」)',
    held.dialog.text === '' && held.dialogAfter.text === '\n'.repeat(4) && held.reload.text === '\n'.repeat(4) && halfways.every(({ row }) => held[row].text === '' && held[row].did.length === 1) && ['Enter', 'Space'].every((key) => quiet(held['menu' + key], 1, '移到') && quiet(held['sub' + key], 2, '收件匣')) && held.arrow.at === '刪除' && held.field.did.length === 0 && held.field.list > 0, held)

  // ── F-close-held-key(按住關掉的那顆鍵,重複的不把它又打開;放開之後再按一下照樣打開)──
  const shut = {}
  await scene('heldKey_dialog')
  await d.focus('[data-open]'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
  await d.focus(`${DIALOG} [data-dismiss]`); await now(); await hold('Enter'); shut.dialog = await now()
  await d.press('Enter'); shut.dialogAgain = await now(); await closeOverlay()
  for (const key of ['Enter', 'Space']) {
    await scene('heldKey_menu')
    await d.focus('[data-open]'); await d.press('Enter'); await d.press('ArrowDown')
    const at = await now(); needs(at.menus === 1 && at.at === '刪除', '選單沒停在「刪除」,量不到', at)
    await hold(key); shut['menu' + key] = await now()
    await d.press(key); shut['again' + key] = await now()
  }
  await scene('heldKey_field')
  await d.focus('[role="combobox"]'); await d.press('Enter'); needs((await now()).list > 0, '人員清單沒開,量不到', held.field)
  await hold('Enter'); shut.field = await now()
  check('F-close-held-key', 'contract', '在對話框的 ×、選單的一項、搜尋框在欄位裡的下拉上按住 Enter(選單也量空白鍵)→ 只算一次,關掉後不被重複的按鍵又打開;放開之後再按一下照樣打開(patterns/overlay-surface/overlay-surface.spec.md「A11y 預設」)',
    shut.dialog.did.length === 0 && shut.dialog.at === '寫備註' && shut.dialogAgain.did.join() === '開了' && ['Enter', 'Space'].every((key) => shut['menu' + key].did.join() === '選了刪除,關了' && shut['menu' + key].menus === 0 && shut['menu' + key].at === '更多' && shut['again' + key].menus === 1) && shut.field.did.join() === '選了人' && shut.field.list === 0, shut)

  // ── F-held-key-listeners(開關浮層不留監聽;滑鼠開關、鍵盤開關、還開著就直接拿掉)──
  await scene('heldKey_dialog')
  await page.evaluate(() => {
    const live = [], add = window.addEventListener, drop = window.removeEventListener
    const keyOf = (type, fn, options) => ({ type, fn, capture: !!(options?.capture ?? options) })
    const same = (a, b) => a.type === b.type && a.fn === b.fn && a.capture === b.capture
    window.addEventListener = function (type, fn, options) { const one = keyOf(type, fn, options); if (['keydown', 'keyup', 'blur'].includes(type) && !live.some((x) => same(x, one))) live.push(one); return add.call(window, type, fn, options) }
    window.removeEventListener = function (type, fn, options) { const at = live.findIndex((x) => same(x, keyOf(type, fn, options))); if (at >= 0) live.splice(at, 1); return drop.call(window, type, fn, options) }
    window.__listening = () => live.map((x) => x.type)
    window.__listenAgain = () => { delete window.addEventListener; delete window.removeEventListener }
  })
  const left = {}
  let during = 0
  const listening = () => page.evaluate(() => window.__listening())
  const opened = async () => { await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開'); during = Math.max(during, (await now()).did.length) }
  for (let i = 0; i < 3; i += 1) { await d.click('[data-open]'); await opened(); await d.click(`${DIALOG} [data-dismiss]`); await closeOverlay() }
  left.mouse = await listening()
  await d.focus('[data-open]'); await d.press('Enter'); await opened(); await d.press('Escape'); await closeOverlay()
  left.keyboard = await listening()
  await d.click('[data-open]'); await opened(); await scene('heldKey_menu')
  for (let i = 0; i < 3; i += 1) { await d.click('[data-open]'); await waitSel('[role="menu"][data-state="open"]', '選單沒開'); await page.mouse.click(5, 5); await d.settle() }
  left.gone = await listening()
  await page.evaluate(() => window.__listenAgain())
  needs(during === 1, '對話框沒有真的打開過,量不到監聽', { during })
  check('F-held-key-listeners', 'contract', '用滑鼠開關對話框與選單、用鍵盤打開再按 Esc、還開著就直接拿掉 → window 上的按鍵與失焦監聽數跟打開前一樣',
    Object.values(left).every((types) => types.length === 0), left)
  })

  await part(STYLED, async () => {
  // ── F-own-id-linked(內容帶產品自己的 id,按鈕指得到它;BL-1450)──
  const linked = {}, link = () => page.evaluate(() => { const id = document.querySelector('[data-open]')?.getAttribute('aria-controls') ?? null; return { id, found: !!id && !!document.getElementById(id) } })
  const own = (what) => page.evaluate((name) => window.__own[name](), what).then(() => d.settle())
  const show = async (kind) => { await d.focus('[data-open]'); await d.press('Enter'); await waitSel('#own-' + kind + '[data-state="open"]', kind + ' 沒開') }
  await scene('ownId_tabs'); linked.tabs = await link()
  await own('rename'); linked.tabsRenamed = await link()
  for (const kind of ['popover', 'auto', 'menu', 'part']) { await scene('ownId_' + kind); await show(kind); linked[kind] = await link(); await closeOverlay() }
  await scene('ownId_late'); await d.focus('[data-open]'); await d.press('Enter'); await waitSel('[data-late][data-state="open"]', 'late 沒開')
  linked.loading = await link(); await own('change'); linked.loaded = await link(); await closeOverlay()
  // 收起動畫播到一半就再打開:Radix 沿用同一個節點,把按鈕寫回它自己產的 id
  await scene('ownId_popover'); await show('popover')
  await page.evaluate(() => { window.__node = document.querySelector('#own-popover') })
  await page.keyboard.press('Escape')
  const halfClosed = await page.evaluate(() => { const going = window.__node.getAnimations(); going.forEach((a) => { a.pause(); a.currentTime = 30 }); return going.length > 0 && window.__node.dataset.state === 'closed' })
  await d.focus('[data-open]'); await d.press('Enter'); await waitSel('#own-popover[data-state="open"]', '收起到一半沒有再打開'); linked.reopened = await link()
  needs(halfClosed && await page.evaluate(() => document.querySelector('#own-popover') === window.__node), '收起到一半再打開:沒有沿用同一個節點,量不到', linked)
  await closeOverlay()
  const ids = { tabs: 'own-tabs', tabsRenamed: 'own-tabs-2', popover: 'own-popover', auto: 'own-auto', menu: 'own-menu', part: 'own-list', loaded: 'own-list', reopened: 'own-popover' }
  check('F-own-id-linked', 'contract', 'Popover、選單、分頁的內容帶產品自己的 id → 按鈕、分頁的 aria-controls 指到它(收起到一半又打開也是);產品自己指到浮層裡某一塊的不動,那一塊載入完才出現的也不動',
    Object.entries(ids).every(([kind, id]) => linked[kind].id === id && linked[kind].found) && linked.loading.id === 'own-list', linked)

  // ── F-own-id-focus(同上那種內容,靠 aria-controls 找浮層的三處)──
  const landed = {}, at = () => page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 12) ?? null)
  await scene('ownId_tabs'); await d.focus('[data-inside]'); await own('change'); await d.focusStable(); landed.tabs = await at()
  await scene('ownId_stay'); await d.focus('[data-open]')
  for (let i = 0; i < 5; i += 1) { await page.keyboard.down('Enter'); await d.settle() }
  await page.keyboard.up('Enter'); await d.settle(); landed.held = await page.evaluate(() => window.__held); await closeOverlay()
  await scene('ownId_bar'); await show('bar'); const foldedAt = await at(); await own('change')
  await page.waitForFunction(() => !document.querySelector('#own-bar[data-state="open"]'), null, { timeout: WAIT_CAP_MS }); await d.focusStable(); landed.bar = await at()
  needs(foldedAt === '匯出', '收合列:選單第一項不是「匯出」,量不到', { foldedAt, ...landed })
  check('F-own-id-focus', 'contract', '內容帶產品自己的 id:目前那一頁被停用 → 焦點到下一個可用的分頁;打開時焦點留在按鈕上、按住 Enter → 只開一次;收合列變寬、「更多」不見 → 焦點到放回來的第一顆',
    landed.tabs === '總覽' && landed.held.join() === 'true' && landed.bar === '匯出', landed)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-field-first(可以填的欄位優先於前面的按鈕;要捲才看得到、唯讀、表格列首的選取框不算;BL-1450)──
  const firstRows = []
  for (const [kind, how] of [['Dialog', ['button', 'tabs', 'below', 'table', 'readonly', 'pager', 'segment', 'toolbar', 'inline', 'link', 'field', 'toggle', 'chip', 'toggleFirst']], ['Sheet', ['button', 'below']], ['Popover', ['button', 'below', 'clipped']]].flatMap(([kind, hows]) => hows.map((how) => [kind, how]))) {
    await scene(`fieldFirst${kind}_${how}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${kind === 'Popover' ? '#scene-popover' : DIALOG}[data-state="open"]`, `${kind} 沒開`)
    const row = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const a = document.activeElement, note = document.querySelector('[data-note]')
      // 停在沒選中的分頁上會把分頁切走、欄位跟著不見:照實記下來判紅,不讓量具停住
      if (!note) return done({ at: a?.textContent.trim().slice(0, 20) ?? null, gone: true })
      const body = note.closest('[data-dialog-body],[data-sheet-body],[data-popover-body]')
      done({ at: a?.matches('[data-lead]') ? 'lead' : note.contains(a) ? 'note' : a?.tagName ?? null, seen: note.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1, stop: !!(note.matches('input,button') ? note : note.querySelector('button,[role="combobox"]')), left: window.__left })
    }))))
    needs(row.gone || (row.stop && row.seen === !['below', 'clipped'].includes(how)), `${kind} ${how}:欄位看不看得到跟這一格要量的不一樣`, row)
    firstRows.push({ kind, how, ...row })
    await closeOverlay()
  }
  check('F-open-landing-field-first', 'contract', '浮層裡第一個控件是「重試」(或一排分頁)、後面才是欄位,用鍵盤開啟 → 停在欄位(Dialog / Sheet / Popover);停的是一顆按鈕的欄位(就地編輯、有值的連結欄、放在 Field 裡的按鈕)也算;欄位要捲才看得到(含 Popover 定位完才被切掉)、唯讀、在表格的列裡、是分頁列的每頁筆數、工具列的下拉、沒放在 Field 裡的分段按鈕、是開關或標籤鈕 → 停在「重試」;開關排第一(標籤有 ⓘ)就停在開關;打開的過程沒有欄位收到「離開」',
    firstRows.length === 19 && firstRows.every((r) => !r.left && r.at === (['button', 'tabs', 'inline', 'link', 'field', 'toggleFirst'].includes(r.how) ? 'note' : 'lead')), firstRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-quiet(停在有提示的圖示鈕時提示不自己跳出來;BL-1450)──
  const quietRows = []
  for (const [kind, sel] of [['Dialog', DIALOG], ['Sheet', DIALOG], ['Popover', '#scene-popover']]) {
    await scene(`quietLanding${kind}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${sel}[data-state="open"]`, `${kind} 沒開`)
    await d.settle()
    const look = () => page.evaluate(() => ({ at: document.activeElement?.matches('[data-lead]') ? 'lead' : document.activeElement?.matches('[data-next]') ? 'next' : document.activeElement?.tagName ?? null, tip: !!document.querySelector('[role="tooltip"]') }))
    const opened = await look()
    await d.press('Tab')
    await d.press('Shift+Tab')
    await d.settle()
    const back = await look()
    await closeOverlay()
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${sel}[data-state="open"]`, `${kind} 沒開`)
    await d.settle()
    await d.press('Escape')
    await d.settle()
    quietRows.push({ kind, opened, back, closedByOneEsc: await page.evaluate((s) => !document.querySelector(`${s}[data-state="open"]`), sel) })
    await closeOverlay()
  }
  check('F-open-landing-quiet', 'contract', 'Dialog / Sheet / Popover 用鍵盤開啟、停在有提示的圖示鈕 → 提示不自己跳出來、按一次 Esc 就關;按 Tab 離開再回來 → 提示照常顯示',
    quietRows.length === 3 && quietRows.every((r) => r.opened.at === 'lead' && !r.opened.tip && r.back.at === 'lead' && r.back.tip && r.closedByOneEsc), quietRows)
  })

  /** 拿掉 `CSS` 跑一段,跑完還原。頁面報的錯記在 `__cssErrors`、由那一列自己判,不讓它變成整趟的頁面例外 */
  const withoutCss = async (run, gone = true) => {
    await page.evaluate((gone) => {
      window.__cssErrors = []
      window.addEventListener('error', window.__onCssError = (e) => { window.__cssErrors.push(e.message); e.preventDefault() })
      window.__css = window.CSS
      if (gone) delete window.CSS
    }, gone)
    try { return await run() } finally { await page.evaluate(() => { window.CSS = window.__css; window.removeEventListener('error', window.__onCssError) }) }
  }
  const cssErrors = () => page.evaluate(() => window.__cssErrors.splice(0))

  await part(async () => {
  // ── F-open-no-css-object(BL-1450)──
  const noCssRows = {}
  const FIELD = '[role="combobox"]', LIST = '[role="listbox"]'
  for (const [kind, opener, layer] of [['Dialog', '[data-open]', DIALOG], ['Sheet', '[data-open]', DIALOG], ['Popover', '[data-open]', '#scene-popover'],
    ['DropdownMenu', '[data-open]', '[role="menu"]'], ['Select', FIELD, LIST], ['Combobox', FIELD, LIST]]) {
    await scene(`noCss${kind}`)
    await d.focus(opener)
    const look = () => page.evaluate(({ opener, layer }) => {
      const crashed = document.querySelector('[data-crashed]')
      if (crashed) return crashed.textContent
      const el = document.querySelector(layer)
      return el && !el.closest('[data-state="closed"]') ? '開著' : document.activeElement?.matches(opener) ? '關著,焦點在原本那一顆' : `關著,焦點在 ${document.activeElement?.tagName ?? null}`
    }, { opener, layer })
    noCssRows[kind] = await withoutCss(async () => {
      const gone = await page.evaluate(() => typeof CSS === 'undefined')
      await d.press('Enter')
      await d.settle()
      const opened = await look()
      await d.press('Escape')
      await d.settle()
      return { gone, opened, closed: await look(), errors: await cssErrors() }
    })
  }
  check('F-open-no-css-object', 'contract', '沒有 `CSS` 物件的環境(產品單元測試用的 jsdom)打開 Dialog / Sheet / Popover / DropdownMenu / Select / Combobox → 打得開、按 Esc 關得掉、焦點回到原本那一顆(修前:一打開就報錯、整棵畫面被卸載)',
    Object.keys(noCssRows).length === 6 && Object.values(noCssRows).every((r) => r.gone && r.opened === '開著' && r.closed === '關著,焦點在原本那一顆' && !r.errors.length), noCssRows)
  })

  await part(async () => {
  // ── F-table-no-css-object(BL-1450)──:有 `CSS` 的那一趟是對照,兩趟每一步都要一樣
  const noCssTable = {}, TWO_LINE = 'amount\\a (net)' // 帶換行的那一欄,寫成選擇器
  const cell = (id) => page.locator(`[data-cell-id="${id}"]`).first()
  for (const name of ['noCssTable', 'noCssTableSpreadsheet']) for (const gone of [false, true]) {
    await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4) // 停在上一趟那一格的話,一掛上就算滑過,那時 `CSS` 還在
    await scene(name)
    const steps = []
    const step = async (what, run) => {
      if (!(await page.evaluate(() => !!document.querySelector('[data-crashed]')))) await run()
      await d.settle()
      const seen = await page.evaluate(() => {
        const crashed = document.querySelector('[data-crashed]')
        if (crashed) return crashed.textContent
        const on = document.activeElement, at = on?.closest('[data-cell-id]')?.dataset.cellId ?? (on?.closest('[data-data-table-outer]') ? '表格' : on?.tagName)
        // 滑過、選取的框:試算表的互動層量那一格的位置畫出來的
        const under = (el) => { const r = el.getBoundingClientRect(); return [...document.querySelectorAll('[data-cell-id]')].find((c) => { const b = c.getBoundingClientRect(); return b.left <= r.left + r.width / 2 && b.right > r.left + r.width / 2 && b.top <= r.top + r.height / 2 && b.bottom > r.top + r.height / 2 })?.dataset.cellId }
        const rings = [...document.querySelectorAll('[aria-hidden="true"][style*="transition: none"][style*="pointer-events: none"]')].map((el) => `${el.dataset.selectedCellId === undefined ? '滑過' : '選取'} ${under(el)}`)
        return `焦點在 ${at}、編輯框 ${document.querySelectorAll('[data-cell-id] input').length}、框 [${rings}]`
      })
      steps.push([what, seen.replaceAll('\n', '⏎'), ...new Set(await cssErrors())].join(':'))
    }
    await withoutCss(async () => {
      await step('滑過', () => cell('r1:name').hover({ timeout: WAIT_CAP_MS }))
      await step('點', () => cell(`r2:${TWO_LINE}`).click({ timeout: WAIT_CAP_MS }))
      // 一般表格點一下就進編輯;試算表點一下是選那一格,再按 Enter
      await step('開始編輯', async () => { await cell(`r1:${TWO_LINE}`).click({ timeout: WAIT_CAP_MS }); await d.settle(); if (name === 'noCssTableSpreadsheet') await page.keyboard.press('Enter') })
      await step('按 Esc', () => page.keyboard.press('Escape'))
      await step('刪掉焦點那一列', () => page.evaluate(() => window.__dropRow('r1')))
    }, gone)
    noCssTable[`${name}${gone ? ':沒有 CSS' : ''}`] = steps
  }
  needs(noCssTable.noCssTableSpreadsheet[0].includes('框 [滑過 r1:name]') && Object.values(noCssTable).filter((_, i) => i % 2 === 0).every((steps) => steps[2].includes('編輯框 1')), '有 `CSS` 時表格沒有照平常滑過、編輯', noCssTable)
  const own = (name, i, text) => noCssTable[name][i].includes(text)
  const rightCell = own('noCssTableSpreadsheet', 1, '選取 r2:amount⏎(net)') && own('noCssTableSpreadsheet', 3, '選取 r1:amount⏎(net)') && own('noCssTable', 3, '焦點在 r1:amount⏎(net)、編輯框 0') && own('noCssTable', 4, '焦點在 r2:amount⏎(net)')
  check('F-table-no-css-object', 'contract', '沒有 `CSS` 物件的環境,一般表格與試算表:滑過一格、點一格、編輯後按 Esc、刪掉焦點那一列 → 跟有 `CSS` 時一步一步相同、不報錯;欄的 id 帶換行時框與焦點也落在自己那一格(修前:試算表滑過一格整棵畫面就被卸載)',
    rightCell && ['noCssTable', 'noCssTableSpreadsheet'].every((name) => noCssTable[name].join() === noCssTable[`${name}:沒有 CSS`].join()), noCssTable)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-footer(body 沒有可聚焦控件 → 頁尾第一顆按得到的按鈕;BL-247)。Popover 沒有這一步:它的第二步已看整個浮層 ──
  const footerRows = []
  for (const kind of ['Dialog', 'Sheet']) {
    await scene(`footerLanding${kind}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${DIALOG}[data-state="open"]`, `${kind} 沒開`)
    const got = await page.evaluate((s) => {
      const first = document.querySelector(`${s} [data-dialog-footer] button, ${s} [data-sheet-footer] button`)
      const a = document.activeElement
      return { hiddenFirst: !!first && getComputedStyle(first).visibility === 'hidden', tag: a?.tagName ?? null, text: a?.textContent?.trim() ?? '' }
    }, DIALOG)
    needs(got.hiddenFirst, `${kind}:頁尾第一顆不是藏起來佔位的「上一步」,量不到自寫選擇器那個錯`, got)
    footerRows.push({ kind, ...got })
    await closeOverlay()
  }
  check('F-open-landing-footer', 'contract', 'Dialog / Sheet 的 body 只有說明文字、頁尾第一顆「上一步」只藏起來佔位,用鍵盤開啟 → 焦點在頁尾第一顆按得到的按鈕「取消」(不是外殼、不是藏起來的那顆)',
    footerRows.length === 2 && footerRows.every((r) => r.tag === 'BUTTON' && r.text === '取消'), footerRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-list(沒有搜尋框的清單自己佔一站;command.spec.md「A11y 預設」沒有搜尋框的清單、dialog.spec.md「A11y 預設」開啟落點)──
  const readList = () => page.evaluate(() => {
    const a = document.activeElement
    const row = document.getElementById(a?.getAttribute('aria-activedescendant') ?? '')
    const plain = document.querySelector('[cmdk-item]:not([data-selected="true"])')
    const look = (el) => { const c = el && getComputedStyle(el); return c ? c.boxShadow + c.outline : null }
    return {
      at: a?.hasAttribute('cmdk-list') ? 'list' : a?.hasAttribute('cmdk-input') ? 'input' : a?.hasAttribute('data-radix-scroll-area-viewport') ? 'scroller' : a?.closest('[data-list-footer]') ? (a.textContent ?? '').trim() : (a?.tagName ?? null),
      row: row?.textContent?.trim() ?? null, framed: !!row && look(row) !== look(plain), picked: (window.__picked ?? []).join(','),
    }
  })
  const listRows = {}
  for (const kind of ['Popover', 'Dialog', 'Sheet', 'Search']) {
    await scene(`listLanding${kind}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel('[cmdk-list]', `${kind} 沒開`)
    await d.focusStable()
    const rows = { opened: await readList() }
    if (kind !== 'Search') {
      for (const key of ['ArrowDown', 'Space', 'Enter']) { await d.press(key); rows[key] = await readList() }
    }
    await d.press('Tab'); rows.Tab = await readList()
    await d.press('Shift+Tab'); rows['Shift+Tab'] = await readList()
    listRows[kind] = rows
    await closeOverlay()
  }
  check('F-open-landing-list', 'contract', '勾選清單放在 Popover / Dialog / Sheet、沒有搜尋框,用鍵盤開啟 → 焦點在清單、反白那一列有鍵盤框;↓ 換列、空白鍵與 Enter 勾選 / 取消;Tab 離開清單到底部按鈕、Shift+Tab 回清單。有搜尋框的對照:焦點在搜尋框、Tab 直接到底部按鈕(清單不另佔一站)(修前焦點落到底部按鈕,Tab 永遠走不進清單)',
    ['Popover', 'Dialog', 'Sheet'].every((k) => {
      const r = listRows[k]
      return r.opened.at === 'list' && r.opened.row === '未開始' && r.opened.framed && r.ArrowDown.at === 'list' && r.ArrowDown.row === '進行中' && r.ArrowDown.framed
        && r.Space.picked === 'todo,doing' && r.Enter.picked === 'todo' && r.Tab.at === '清除' && r['Shift+Tab'].at === 'list' && r['Shift+Tab'].framed
    }) && listRows.Search.opened.at === 'input' && listRows.Search.Tab.at === '清除', listRows)
  // ── F-list-one-stop(長到要捲的清單;command.spec.md「A11y 預設」、scroll-area.spec.md「鍵盤捲動」)── 從底部按鈕往回走兩步
  const stops = {}
  for (const kind of ['Long', 'LongSearch']) {
    await scene(`listLanding${kind}`)
    await d.focus('[data-open]'); await d.press('Enter'); await waitSel('[cmdk-list]', `${kind} 沒開`); await d.focusStable()
    needs(await page.evaluate(() => { const v = document.querySelector('[cmdk-list]').closest('[data-radix-scroll-area-viewport]'); return v.scrollHeight > v.clientHeight + 1 }), `${kind}:清單沒有長到要捲`)
    await d.focus('[data-list-footer] button')
    stops[kind] = []
    for (let i = 0; i < 2; i += 1) { await d.press('Shift+Tab'); stops[kind].push((await readList()).at) }
    await closeOverlay()
  }
  check('F-list-one-stop', 'contract', '沒有搜尋框的清單長到要捲:從底部按鈕 Shift+Tab 到清單、再一下就離開清單(到關閉鈕),中間沒有捲動區那一站;有搜尋框的對照:捲動區照舊是一站,再一下回搜尋框',
    stops.Long.join() === 'list,BUTTON' && stops.LongSearch.join() === 'scroller,input', stops)
  })

  await part(STYLED, async () => {
  // ── F-leave-page-*(popover.spec.md「焦點離開網頁也收」)──
  const guards = () => page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-radix-focus-guard]')]
    return `${all.length}${all.length === 2 && document.body.firstElementChild === all[0] && document.body.lastElementChild === all[1] ? '首尾' : ''}`
  })
  const popovers = () => page.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]:not(#scene-dialog)').length)
  const openPopover = async (name) => { await scene(name); await d.focus('[data-open]'); await d.press('Enter'); await waitSel('#scene-popover[data-state="open"]', `${name} 沒開`) }
  const gone = async () => { await d.settle(); return { left: await popovers(), at: await page.evaluate(() => window.__describe(document.activeElement)) } }
  await openPopover('leavePage'); await d.focus('[data-open]')
  needs(await popovers() === 1, '焦點回到觸發鈕,浮層應該還開著', await popovers())
  await d.press('Shift+Tab')
  const back = await gone()
  check('F-leave-page-back', 'contract', 'Popover 開著、焦點在觸發鈕(頁面第一格)按 Shift+Tab 走出網頁 → 收起(修前留在畫面上)', back.left === 0, back)
  await openPopover('leavePagePlain'); await d.focus('[data-open]')
  needs(await popovers() === 1, '焦點回到觸發鈕,浮層應該還開著', await popovers())
  await d.press('Tab')
  const forward = await gone()
  check('F-leave-page-forward', 'contract', 'Popover 開著、面板裡沒有可停的東西、焦點在觸發鈕(頁面最後一格)按 Tab 走出網頁 → 收起(修前留在畫面上)', forward.left === 0, forward)
  await openPopover('leavePage'); await d.focus('[data-inside]')
  await page.evaluate(() => document.activeElement.blur()); await d.settle()
  needs(await page.evaluate(() => document.activeElement === document.body) && await popovers() === 1, '焦點拿掉之後應該在 body、浮層還開著', await popovers())
  await d.press('Tab')
  const dropped = await gone()
  check('F-leave-page-dropped', 'contract', 'Popover 開著、面板裡的焦點被程式拿掉(落到 body)之後按 Tab 走出網頁 → 收起(修前留在畫面上)', dropped.left === 0, dropped)

  const clean = {}
  const set = async (calls) => { await page.evaluate((list) => { for (const [name, value] of list) window.__leave[name](value) }, calls); await d.settle(); await d.focusStable() }
  await scene('leavePageTwo'); await d.settle()
  clean.closed = await guards()
  await set([['setOpen', true]]); clean.one = await guards()
  await set([['setSecond', true]]); clean.two = `${await popovers()}層${await guards()}`
  await set([['setOpen', false]]); clean.firstClosed = `${await popovers()}層${await guards()}`
  await set([['setSecond', false]]); clean.bothClosed = await guards()
  await scene('leavePageNested'); await set([['setDialog', true]]); await set([['setOpen', true]]); clean.nested = `${await popovers()}層${await guards()}`
  await set([['setOpen', false]]); await set([['setDialog', false]]); clean.nestedClosed = await guards()
  check('F-leave-page-clean', 'contract', '頁首頁尾的護欄只在有浮層掛著時在:沒打開 0 個;開一個、同時開兩個、開在 Dialog 裡都是頁首頁尾各一個;關掉其中一個還在,都關掉 0 個',
    clean.closed === '0' && clean.one === '2首尾' && clean.two === '2層2首尾' && clean.firstClosed === '1層2首尾' && clean.bothClosed === '0' && clean.nested === '1層2首尾' && clean.nestedClosed === '0', clean)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-no-option / F-list-stop-follows(沒有東西可選的清單;command.spec.md「A11y 預設」、dialog.spec.md「A11y 預設」開啟落點)──
  const at = () => page.evaluate(() => {
    const a = document.activeElement
    return a?.hasAttribute('cmdk-list') ? 'list' : a?.hasAttribute('cmdk-input') ? 'input' : a?.hasAttribute('data-radix-scroll-area-viewport') ? 'scroller' : a?.closest('[data-list-footer]') ? (a.textContent ?? '').trim() : (a?.tagName ?? null)
  })
  const openList = async (name) => {
    await scene(name)
    // 空的清單沒有高度,等不到「看得見」→ 等底部按鈕,再確認清單真的在
    await d.focus('[data-open]'); await d.press('Enter'); await waitSel('[data-list-footer]', `${name} 沒開`); await d.focusStable()
    needs(await page.evaluate(() => !!document.querySelector('[cmdk-list]')), `${name} 裡沒有清單`, null)
  }
  const landed = {}
  for (const kind of ['EmptyPopover', 'EmptyDialog', 'EmptySheet', 'DisabledDialog', 'ExplainedDialog']) {
    await openList(`list${kind}`)
    const round = [await at()]
    // 走到回到起點為止(底部兩顆 + 關閉鈕 + 至多一份清單 = 至多四站)
    for (let i = 0; i < 5 && (i === 0 || round.at(-1) !== round[0]); i += 1) { await d.press('Tab'); round.push(await at()) }
    landed[kind] = { round }
    if (kind === 'ExplainedDialog') {
      await d.press('Shift+Tab'); await d.press('ArrowDown')
      landed[kind].down = [await at(), await page.evaluate(() => document.querySelector('[cmdk-item][data-selected="true"]')?.textContent?.trim() ?? null)]
    }
    await closeOverlay()
  }
  check('F-open-landing-no-option', 'contract', '沒有搜尋框的清單沒有一列可選(空的放在 Popover / Dialog / Sheet、全部停用),用鍵盤開啟 → 焦點在底部第一顆按鈕,Tab 繞一圈不停在清單(修前停在看不出焦點的清單,Enter 沒反應);每一列都帶停用原因的,打開也在底部按鈕、清單仍是一站,↓ 停到第一列',
    ['EmptyPopover', 'EmptyDialog', 'EmptySheet', 'DisabledDialog'].every((k) => landed[k].round.join() === '清除,套用,BUTTON,清除')
      && landed.ExplainedDialog.round.join() === '清除,套用,BUTTON,list,清除' && landed.ExplainedDialog.down.join() === 'list,未開始', landed)

  // 換完之後從底部按鈕 Shift+Tab 往回走:走到的就是清單那一帶此刻的停點
  const follows = {}
  const rowsNow = () => page.evaluate(() => ({ all: document.querySelectorAll('[cmdk-item]').length, disabled: document.querySelectorAll('[cmdk-item][aria-disabled="true"]').length, input: !!document.querySelector('[cmdk-input]') }))
  const swap = async () => { await page.evaluate(() => window.dispatchEvent(new Event('list-swap'))); await d.settle(); await d.focusStable() }
  for (const [kind, want] of [['LateSearch', { all: 3, disabled: 0, input: true }], ['LateRows', { all: 3, disabled: 0, input: false }], ['LateEnabled', { all: 3, disabled: 0, input: false }],
    ['LateDisabled', { all: 3, disabled: 3, input: false }], ['LateGone', { all: 0, disabled: 0, input: false }], ['LongDisabled', { all: 40, disabled: 40, input: false }]]) {
    await openList(`list${kind}`)
    if (kind === 'LateGone') await d.focus('[cmdk-list]') // 不靠開啟落點(那是 F-open-landing-list 量的)
    if (kind !== 'LongDisabled') await swap()
    const got = await rowsNow()
    needs(JSON.stringify(got) === JSON.stringify(want), `${kind}:清單沒有換成要量的樣子`, got)
    const kept = await at()
    await d.focus('[data-list-footer] button')
    await d.press('Shift+Tab')
    follows[kind] = { kept, back: await at() }
    await closeOverlay()
  }
  check('F-list-stop-follows', 'contract', '清單佔不佔一站跟著當下換(換的是旁邊的小元件,清單自己沒重繪):搜尋框後來才出現 → 從底部按鈕 Shift+Tab 直接到搜尋框;選項後來才有、停用後來放行 → 到清單;後來全部停用、選項被拿光 → 跳過清單到關閉鈕,拿光那一下焦點原本在清單上也不掉;停用的長清單 → 到捲動區(鍵盤捲得動)',
    follows.LateSearch.back === 'input' && follows.LateRows.back === 'list' && follows.LateEnabled.back === 'list' && follows.LateDisabled.back === 'BUTTON'
      && follows.LateGone.back === 'BUTTON' && follows.LateGone.kept === 'list' && follows.LongDisabled.back === 'scroller', follows)
  })

  await part(STYLED, async () => {
  // ── F-menu-delete-parent(詳情標題列 ⋯ → 刪除:選單與詳情同一次一起收 → 焦點留在月曆;calendar.spec.md「事件詳情浮層」)──
  // 要有收起動畫才量得到(同 F-confirm-close-parent):詳情先還焦點的那一刻,選單已進收起、還沒被設成 inert。
  const deleteRows = {}
  for (const how of ['keyboard', 'mouse']) {
    await scene('calendarDelete')
    const act = async (sel) => { if (how === 'keyboard') { await d.focus(sel); await d.press('Enter') } else await d.click(sel) }
    await act('[role=button][aria-label^="設計審查，"]')
    await waitSel('[data-calendar-event-detail][data-state="open"]', `${how}:沒開詳情`)
    await act('[data-calendar-event-detail] button[aria-label="更多操作"]')
    await waitSel('[role="menu"][data-state="open"]', `${how}:選單沒開`)
    if (how === 'keyboard') await d.press('Enter'); else await d.click('[role="menuitem"]')
    await page.waitForFunction(() => !document.querySelector('[data-calendar-event-detail]') && !document.querySelector('[role="menu"]'), null, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError(`${how}:詳情與選單收不掉`) })
    await d.settle(); await d.focusStable()
    deleteRows[how] = await page.evaluate(() => ({ body: document.activeElement === document.body, inCalendar: !!document.activeElement?.closest('[role="grid"]'), name: document.activeElement?.getAttribute('aria-label') ?? null, gone: !document.querySelector('[role=button][aria-label^="設計審查，"]') }))
  }
  check('F-menu-delete-parent', 'contract', '月曆事件詳情標題列「⋯」→「刪除」(選單與詳情一起收、那一筆跟著移除)→ 焦點留在月曆裡,不掉到 body;鍵盤與滑鼠各一次',
    ['keyboard', 'mouse'].every((how) => deleteRows[how].gone && !deleteRows[how].body && deleteRows[how].inCalendar), deleteRows)
  })

  await part(STYLED, async () => {
  // ── F-menu-closes-side(「更多」把旁邊開著的說明一起關掉 → 焦點回「更多」;keyboard-model-canonical.md「關了之後焦點去哪」)──
  const sideRows = {}
  // apart = 「更多」在頁面上、inside = 在說明裡;apartOwn = 說明有自己的觸發鈕;insideFree* = 說明是不擋頁面的對話框 / 側板
  const SIDE_SCENES = { apart: '', apartOwn: 'Own', inside: 'Inside', insideFreeDialog: 'FreeDialog', insideFreeSheet: 'FreeSheet' }
  for (const [where, prefix] of Object.entries(SIDE_SCENES)) for (const kind of where.startsWith('insideFree') ? ['menu', 'popover'] : ['menu', 'popover', 'dialog']) for (const how of ['keyboard', 'mouse']) {
    const key = `${where}:${kind}:${how}`
    await scene(`sideClose${prefix}${kind[0].toUpperCase()}${kind.slice(1)}`)
    const act = async (sel) => { if (how === 'keyboard') { await d.focus(sel); await d.press('Enter') } else await d.click(sel) }
    await act('[data-side-opener]')
    await waitSel('[data-side-probe][data-state="open"]', `${key}:說明沒開`)
    await act('[data-side-more]')
    await waitSel('[data-side-go]', `${key}:「更多」沒開`)
    needs(await page.evaluate(() => document.querySelector('[data-side-probe]')?.getAttribute('data-state') === 'open'), `${key}:開「更多」時說明就先關了,量不到兩層一起收`)
    await act('[data-side-go]')
    await page.waitForFunction(() => !document.querySelector('[data-side-probe]') && !document.querySelector('[data-side-go]'), null, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError(`${key}:說明與「更多」收不掉`) })
    await d.settle(); await d.focusStable()
    sideRows[key] = (await snap()).active
  }
  const openedRows = {}
  for (const how of ['keyboard', 'mouse']) {
    await scene('sideOpenedByMenu')
    const act = async (sel) => { if (how === 'keyboard') { await d.focus(sel); await d.press('Enter') } else await d.click(sel) }
    await act('[data-side-more]')
    await waitSel('[data-side-go]', `opened:${how}:「更多」沒開`)
    await act('[data-side-go]')
    await waitSel('[data-side-probe][data-state="open"]', `opened:${how}:說明沒開`)
    await page.waitForFunction(() => !document.querySelector('[data-side-go]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`opened:${how}:「更多」收不掉`) })
    await d.settle()
    await page.evaluate(() => window.__closeSide())
    await page.waitForFunction(() => !document.querySelector('[data-side-probe]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`opened:${how}:說明收不掉`) })
    await d.settle(); await d.focusStable()
    openedRows[how] = (await snap()).active
  }
  check('F-menu-opened-side', 'contract', '「更多」選單選一項、程式打開有自己觸發鈕的說明,之後沒有再按、程式把它關掉 → 焦點回「打開說明」,不掉到頁面;鍵盤與滑鼠各一次',
    Object.values(openedRows).every((active) => active === 'BUTTON:打開說明'), openedRows)
  const sideAll = (where, name) => Object.entries(sideRows).every(([key, active]) => !key.startsWith(where) || active === `BUTTON:${name}`)
  check('F-menu-closes-side', 'contract', '頁面上的「更多」(選單 / Popover / 對話框)把旁邊開著的說明(錨點開的、有自己觸發鈕的)一起關掉 → 焦點回「更多」(它自己的觸發鈕),不是「打開說明」;鍵盤與滑鼠各一次',
    sideAll('apart', '更多'), sideRows)
  check('F-menu-closes-host', 'contract', '同樣的「更多」放在說明(Popover、不擋頁面的對話框與側板)裡面、把說明一起關掉 → 焦點回「打開說明」(從說明裡開出來的,說明要接手)',
    sideAll('inside', '打開說明'), sideRows)
  })

  await part(STYLED, async () => {
  // ── F-inner-still-open(Popover 裡開的那一層關掉、Popover 還開著 → 回裡面那顆;同一節)──
  const innerRows = {}
  for (const host of ['innerTitled', 'innerPlain']) {
    await scene(host)
    await d.focus('[data-inner-opener]'); await d.press('Enter')
    await waitSel('[data-inner-host][data-state="open"]', `${host}:Popover 沒開`)
    for (const [what, how] of [['請款單', 'Escape'], ['請款單', 'mouse'], ['sheet', 'Escape'], ['sheet', 'mouse'], ['file', 'Escape'], ['請款單', 'remove']]) {
      const sel = `[data-inner-open="${what}"]`
      const want = (await page.evaluate((s) => document.querySelector(s)?.textContent, how === 'remove' ? '[data-inner-open="出貨單"]' : sel))
      if (how === 'mouse') await d.click(sel); else { await d.focus(sel); await d.press('Enter') }
      const probe = what === 'file' ? '[role="dialog"]:not([data-inner-host])' : '[data-inner-probe]'
      await waitSel(`${probe}[data-state="open"]`, `${host}:${what} 沒開`)
      if (how === 'Escape') await d.press('Escape')
      else if (how === 'mouse') await d.click('[data-inner-no]')
      else { await d.focus('[data-inner-ok]'); await d.press('Enter') }
      await page.waitForFunction((s) => !document.querySelector(s), probe, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${host}:${what} 關不掉`) })
      await d.settle(); await d.focusStable()
      needs(await page.evaluate(() => document.querySelector('[data-inner-host]')?.getAttribute('data-state') === 'open'), `${host}:${what} 關掉時 Popover 跟著關了,量不到「還開著」`)
      const active = (await snap()).active
      innerRows[`${host}:${what}:${how}`] = active === `BUTTON:${want}` ? true : `${active}(要 BUTTON:${want})`
    }
  }
  check('F-inner-still-open', 'contract', 'Popover(有標題 / 沒標題)裡的按鈕打開對話框 / 側板 / 檔案檢視器,按 Esc 或「取消」關掉、Popover 還開著 → 焦點回那顆按鈕,不跳到最外面;從確認框刪除一列 → 下一列的按鈕',
    Object.values(innerRows).every((v) => v === true), innerRows)
  })

  await part(STYLED, async () => {
  // ── F-open-landing-roving(Dialog body 第一個控件是 roving 複合元件 → 開啟落點是它的停靠項 = 選中的那一項;dialog.spec.md「A11y 預設」開啟落點)──
  // 量具前提(needs):群組真的是 Radix roving 的樣子 —— 除了此刻握著焦點的那一項,每一項 tabindex=-1(還沒聚焦過的群組全是 -1,
  // 焦點一進去 Radix 才把那一項改成 0)、群組本身 tabindex=0(Tab 路上那一站),選中的那一項不是第一項 —— 不在場就量不到「整組跳過」與「落第一項」。
  // 對照組:突變 open-focus-roving-skipped(4bb42b4c1 的寫法)/ open-focus-roving-first-item(不看選中)/ 既有 open-focus-no-tabbable-filter、dialog-open-landing-own-selector。
  const rovingState = () => page.evaluate(() => {
    const a = document.activeElement
    const group = document.querySelector('#scene-dialog [data-landing="group"]')
    const items = group ? Array.from(group.querySelectorAll('[role="radio"],[role="tab"]')) : []
    const root = items[0]?.parentElement?.closest('[role="radiogroup"],[role="tablist"],[role="group"]') ?? null
    // 名字:DS 單選鈕的字在外面的 <label for>(按鈕本身沒有字),分段 / 分頁的字在按鈕裡
    const nameOf = (el) => {
      const labelled = el?.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim()
      return el?.getAttribute('aria-label')?.trim() || labelled || Array.from(el?.labels ?? []).map((l) => l.textContent?.trim() ?? '').join(' ').trim() || el?.textContent?.trim() || ''
    }
    return {
      role: a?.getAttribute('role') ?? null, text: nameOf(a),
      selected: a?.getAttribute('aria-checked') === 'true' || a?.getAttribute('aria-selected') === 'true',
      inGroup: !!a?.closest('[data-landing="group"]'), field: a?.closest('[data-landing]')?.getAttribute('data-landing') ?? null,
      trap: {
        items: items.length, othersMinusOne: items.every((i) => i === a || i.tabIndex === -1), rootTabIndex: root ? root.tabIndex : null,
        // 「選中的不是第一項」看第一項的名字(≠ 該落的那一項):分頁聚焦即選中(Radix automatic activation),落錯到第一個分頁時「選中」跟著變,不能拿此刻的選中判前提
        firstName: nameOf(items[0]),
        selectedIndex: items.findIndex((i) => i.getAttribute('aria-checked') === 'true' || i.getAttribute('aria-selected') === 'true'),
      },
    }
  })
  const rovingRows = []
  for (const [kind, expect] of [['radio', { role: 'radio', text: 'Excel' }], ['segmented', { role: 'radio', text: '週' }], ['tabs', { role: 'tab', text: '成員' }]]) {
    await scene(`roving${kind[0].toUpperCase()}${kind.slice(1)}`)
    await d.focus('[data-open]')
    await d.press('Enter')
    await waitSel(`${DIALOG}[data-state="open"]`, `${kind} 沒開`)
    await d.settle()
    const opened = await rovingState()
    needs(opened.trap.items >= 3 && opened.trap.othersMinusOne && opened.trap.rootTabIndex === 0 && opened.trap.firstName !== '' && opened.trap.firstName !== expect.text,
      `${kind}:群組不是「其餘項 tabindex=-1、群組本身 tabindex=0、選中的不是第一項」,量不到整組跳過 / 落第一項`, opened.trap)
    await d.press('Tab')
    const afterTab = await rovingState()
    rovingRows.push({ kind, expect, opened, afterTab: { role: afterTab.role, text: afterTab.text, inGroup: afterTab.inGroup, field: afterTab.field } })
    await closeOverlay()
  }
  check('F-open-landing-roving', 'contract', 'Dialog body 第一個控件是 roving 複合元件(RadioGroup 後接檔名欄 / 只有 SegmentedControl / Tabs;群組裡每一項 tabindex=-1、群組本身在 Tab 路上、選中的不是第一項),用鍵盤開啟 → 焦點在群組的停靠項 = 選中的那一項(Excel / 週 / 成員);按一次 Tab 就離開群組(單選那一格到檔名欄)(4bb42b4c1 整組跳過:落到檔名欄 / 頁尾「取消」;更早的選擇器落第一項)',
    rovingRows.length === 3 && rovingRows.every((r) => r.opened.inGroup && r.opened.role === r.expect.role && r.opened.selected && r.opened.text === r.expect.text
      && !r.afterTab.inGroup && (r.kind !== 'radio' || r.afterTab.field === 'next')), rovingRows)
  })

  await part(STYLED, async () => {
  // ── F-select-pick-in-dialog(Dialog / Sheet 裡的可搜尋 Select 選定後,焦點回那個欄位;select-menu.spec.md「A11y 預設」Focus 段)──
  // 這一列要真的 DS 樣式(收起動畫):沒有動畫時清單當下卸載,錯不會出現(2026-12-04 探針:不加樣式時修前也綠、加了樣式修前紅)。
  // 修前:欄位內搜尋框隨收起卸載 → 焦點掉到 body → modal 的 FocusScope 把它停到對話框外框 → 歸還判斷把外框當成「被接走」(鍵盤、滑鼠都不還),
  // 而且停上去那一下被 Popover 當成「互動過外面」,Radix 預設也不還。量具前提(needs):清單開時焦點真的在欄位內搜尋框、選定真的換了值。
  // 對照組:突變 pressed-row-gone-is-outside(選了就移走那一格紅)/ return-focus-body-only(滑鼠、鍵盤都紅)/ return-focus-defer-parked(鍵盤紅)/ 既有 focus-lost-body-only(isFocusLost 不認外殼)。
  const pickRows = []
  const projectTrigger = '[data-landing="project"] [role="combobox"]'
  // 「先停到外框、清單才還焦點」由量具固定(修前靠兩個 MutationObserver 誰先建):對話框的焦點鎖在重畫時會換一個新的觀察者,機器慢、多夾一次重畫就變成
  // 清單先還 → 突變 return-focus-body-only 一格都不紅(減速 6 倍 10/10)。這一個在開清單之前就建 = 一定比清單先跑,做的事與焦點鎖那一步相同(焦點鎖更早跑、已經停好也算);沒停到 = 儀器失效
  const parkFirst = () => page.evaluate((sel) => {
    const shell = document.querySelector(sel)
    window.__parked = 0
    new MutationObserver((records) => {
      if (!records.some((record) => record.removedNodes.length)) return
      if (document.activeElement === document.body) shell.focus({ preventScroll: true })
      if (document.activeElement === shell) window.__parked += 1
    }).observe(shell, { childList: true, subtree: true })
  }, DIALOG)
  const pickOption = async (kind, how, pick, parked = true) => {
    await waitSel('[data-radix-popper-content-wrapper] [role="option"]', `${kind}:清單沒開(${how})`)
    await page.evaluate(() => { window.__parked = 0 })
    await pick()
    await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError(`${kind}:選定後清單一直沒收掉(${how})`) })
    await d.settle(); await d.focusStable()
    if (parked) needs(await page.evaluate(() => window.__parked) > 0, `${kind}:選定後焦點沒有先停到外框(${how};量不到「停在外框」那一種)`, await landingState())
    const got = await landingState()
    return { field: got.field, role: got.role, tag: got.tag, value: await page.$eval(projectTrigger, (el) => el.textContent?.trim() ?? '') }
  }
  const pickStyle = await page.addStyleTag({ content: STYLE })
  try {
    for (const kind of ['dialog', 'sheet']) {
      await scene(`landing${kind[0].toUpperCase()}${kind.slice(1)}`)
      await d.focus('[data-open]')
      await d.press('Enter')
      await waitSel(`${DIALOG}[data-state="open"]`, `${kind} 沒開`)
      // 先照瀏覽器自己的先後選一次(清單先還、或焦點只掉在 body 沒停到外框),再固定成先停到外框:兩種先後,正確的程式都要還到欄位
      await d.focus(projectTrigger)
      await d.press('Enter')
      const natural = await pickOption(kind, '鍵盤,先後不固定', async () => { await d.type('行動'); await d.press('Enter') }, false)
      await parkFirst()
      await d.focus(projectTrigger)
      await d.press('Enter')
      const keyboard = await pickOption(kind, '鍵盤', async () => {
        const inSearch = await page.evaluate(() => document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('[data-landing="project"]'))
        needs(inSearch, `${kind}:可搜尋 Select 開了清單,焦點不在欄位內的搜尋框(量不到「握著焦點的節點隨收起卸載」那一下)`, await landingState())
        await d.type('會員'); await d.press('Enter')
      })
      await d.click(projectTrigger)
      const mouse = await pickOption(kind, '滑鼠', () => d.click('[data-radix-popper-content-wrapper] [role="option"]:has-text("行動 App 改版")'))
      needs(natural.value.includes('行動 App 改版') && keyboard.value.includes('會員系統') && mouse.value.includes('行動 App 改版'), `${kind}:選定沒有換到值(不是在量選定後的焦點)`, { natural, keyboard, mouse })
      // 選了的那一項同時從清單移走,連選兩次(一般動態只有第二次起會掉、減少動態第一次就掉):還焦點那一刻,按到的那一項已經不在清單裡
      const removed = []
      for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion })
        await page.evaluate(() => { window.__dropPicked = true; window.__dropped = [] })
        for (const label of ['會員系統', '行動 App 改版']) {
          await d.click(projectTrigger)
          removed.push(await pickOption(kind, `滑鼠,選了就移走,${motion}`, () => d.click(`[data-radix-popper-content-wrapper] [role="option"]:has-text("${label}")`), false))
        }
        const dropped = await page.evaluate(() => { window.__dropPicked = false; return window.__dropped.join() })
        needs(dropped === 'member,app', `${kind}:選了的那一項沒有從清單移走(${motion};量不到「按到的那一項已經不在」那一種)`, { dropped, removed })
      }
      await page.emulateMedia({ reducedMotion: null })
      pickRows.push({ kind, natural, keyboard, mouse, removed })
      await closeOverlay()
    }
  } finally {
    await pickStyle.evaluate((n) => n.remove()).catch(() => {})
  }
  await d.settle()
  check('F-select-pick-in-dialog', 'contract', 'Dialog / Sheet 裡的可搜尋 Select(真的 DS 樣式、有收起動畫):鍵盤(Enter 開、打字、Enter 選)與滑鼠(點欄位、點選項)選定後,焦點都回到那個欄位的觸發區;滑鼠選的那一項同時從清單移走、連選兩次也一樣,一般與減少動態都量(修前停在對話框 / 側板外框,頁面上的同一個 Select 本來就對)',
    pickRows.length === 2 && pickRows.every((r) => [r.natural, r.keyboard, r.mouse, ...r.removed].every((s) => s.field === 'project' && s.role === 'combobox')), pickRows)
  })

  await part(STYLED, async () => {
  // ── V-virtual-*(長清單只畫看得到的列;select-menu.spec.md「長清單只畫看得到的列(`virtualScroll`)」;BL-505)──
  // 要真的 DS 樣式:列高與捲動區高度決定畫哪幾列。前提(needs):清單真的能捲、頭尾那兩個停用項真的停用。
  // follow = 另外回報這一筆現在在哪裡(看不到 = null)
  const listState = (follow = null) => page.evaluate((followed) => {
    const list = document.querySelector('[role="menu"],[role="listbox"]')
    const viewport = list.closest('[data-radix-scroll-area-viewport]') ?? list.querySelector('[data-radix-scroll-area-viewport]')
    const rows = Array.from(document.querySelectorAll('[role="menuitem"],[role="option"]'))
    const active = rows.find((r) => r === document.activeElement) ?? document.querySelector('[cmdk-item][data-selected="true"]')
    const port = viewport.getBoundingClientRect()
    const seen = rows.map((r) => ({ box: r.getBoundingClientRect(), text: r.textContent.trim(), at: [r.getAttribute('aria-posinset'), r.getAttribute('aria-setsize')] }))
      .filter(({ box }) => box.bottom > port.top + 1 && box.top < port.bottom - 1).sort((a, b) => a.box.top - b.box.top)
    // 看得到的範圍裡最大一段沒有列的高度(含頭尾)
    let blank = seen.length ? Math.max(seen[0].box.top - port.top, port.bottom - seen[seen.length - 1].box.bottom) : port.height
    for (let i = 1; i < seen.length; i += 1) blank = Math.max(blank, seen[i].box.top - seen[i - 1].box.bottom)
    return {
      drawn: rows.length, scrollable: viewport.scrollHeight - viewport.clientHeight, active: active?.textContent.trim() ?? null,
      activeSeen: !!active && seen.some((s) => s.text === active.textContent.trim()),
      seen: seen.length, blank: Math.round(blank), first: seen[0]?.text ?? null, firstAt: seen.length ? seen[0].box.top - port.top : null,
      second: seen[1]?.text ?? null, secondAt: seen[1] ? seen[1].box.top - port.top : null, followedAt: (seen.find((s) => s.text === followed)?.box.top ?? NaN) - port.top,
      placed: seen.every((s) => s.at[1] === '600' && Number(s.at[0]) === Number(s.text.match(/\d+/)[0])), unplaced: seen.every((s) => s.at[0] === null && s.at[1] === null),
    }
  }, follow)
  const scrollToMiddle = async () => {
    await page.evaluate(() => {
      const list = document.querySelector('[role="menu"],[role="listbox"]')
      const viewport = list.closest('[data-radix-scroll-area-viewport]') ?? list.querySelector('[data-radix-scroll-area-viewport]')
      viewport.scrollTop = viewport.scrollHeight / 2
    })
    await d.settle()
  }
  const scrollBy = async (dy) => {
    await page.evaluate((by) => {
      const list = document.querySelector('[role="menu"],[role="listbox"]')
      const viewport = list.closest('[data-radix-scroll-area-viewport]') ?? list.querySelector('[data-radix-scroll-area-viewport]')
      viewport.scrollTop += by
    }, dy)
    await d.settle()
  }
  const long = {}
  const longStyle = await page.addStyleTag({ content: STYLE })
  try {
    await away() // 游標停在清單上時,捲動會讓選單把焦點換到別列(前一段把游標留在哪不一定)
    for (const [mode, sceneName] of [['on', 'longList'], ['off', 'longListOff']]) {
      await scene(sceneName)
      for (const kind of ['menu', 'select']) {
        const got = long[`${mode}-${kind}`] = {}
        await d.focus(kind === 'menu' ? '[data-long="menu"]' : '[data-long="select"] [role="combobox"]')
        await d.press('Enter')
        await waitSel(kind === 'menu' ? '[role="menuitem"]' : '[role="option"]', `${sceneName}:${kind} 沒開`)
        got.opened = await listState()
        // 600 列高只有「全部都在 DOM」的對照那一份是量具前提;開 virtualScroll 的總高靠空白撐出來,短了是產品錯(V-virtual-scroll)
        needs(mode === 'off' ? got.opened.scrollable > 5000 : got.opened.scrollable > 0, `${sceneName}:${kind} 的清單${mode === 'off' ? '沒有 600 列高' : '不能捲'},量不到捲動`, got.opened)
        await d.press('End'); got.end = await listState()
        await d.press('ArrowUp'); got.beforeEnd = await listState()
        await d.press('Home'); got.home = await listState()
        if (kind === 'menu') { await page.keyboard.type('e59', { delay: 30 }); await d.settle(); got.typed = await listState() }
        await scrollToMiddle(); got.middle = await listState()
        got.edited = []
        for (const n of [30, 31, 30, 0]) { await page.evaluate((count) => window.__addBins(count), n); await d.settle(); got.edited.push(await listState()) }
        await page.evaluate((text) => window.__shapeBins({ toEnd: text }), got.middle.first); await d.settle(); got.moved = await listState(got.middle.second)
        await page.evaluate(() => window.__shapeBins({})); await d.settle()
        await page.evaluate(() => window.__addBins(30)); await d.settle(); got.added = await listState()
        await d.press('ArrowUp'); got.addedUp = await listState()
        await page.evaluate(() => window.__addBins(0)); await d.settle()
        const close = async () => {
          await d.press('Escape')
          await page.waitForFunction(() => !document.querySelector('[data-radix-popper-content-wrapper]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${sceneName}:${kind} 收不掉`) })
        }
        await close()
        if (mode === 'on') {
          // 重新打開再量:接著上面做,焦點與捲動位置會被這一段動過,上面那幾格就量不出來
          await d.focus(kind === 'menu' ? '[data-long="menu"]' : '[data-long="select"] [role="combobox"]')
          await d.press('Enter')
          await waitSel(kind === 'menu' ? '[role="menuitem"]' : '[role="option"]', `${sceneName}:${kind} 重開沒開`)
          // 前面多出 30 筆、還沒換上(畫面上是舊的那一份)時做一件事,再放行、換回原本的筆數
          const midway = async (act) => {
            await page.evaluate(() => window.__holdBins(30)); await page.waitForFunction(() => Boolean(window.__binsJob.go), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('資料沒有停在換到一半') })
            await act(); await d.settle(); const state = await listState()
            await page.evaluate(() => new Promise((shown) => { window.__binsJob.shown = shown; window.__binsJob.go() })); await page.evaluate(() => window.__addBins(0)); await d.settle()
            return state
          }
          if (kind === 'menu') {
            got.typedMidway = await midway(() => page.keyboard.type('e59', { delay: 30 }))
          }
          await scrollBy(1e6); got.bottom = await listState()
          got.backMidway = await midway(() => scrollBy(-64))
          await close()
        }
        // 50 筆(不到 60、全部都畫)開著時變 80 筆(改成只畫看得到的)
        await page.evaluate(() => window.__shapeBins({ count: 50 })); await d.settle()
        await d.focus(kind === 'menu' ? '[data-long="menu"]' : '[data-long="select"] [role="combobox"]')
        await d.press('Enter')
        await waitSel(kind === 'menu' ? '[role="menuitem"]' : '[role="option"]', `${sceneName}:${kind} 50 筆沒開`)
        await scrollToMiddle(); got.few = await listState()
        needs(got.few.drawn === 50 && got.few.firstAt !== null, `${sceneName}:${kind} 50 筆時應該全部都在 DOM`, got.few)
        await page.evaluate(() => window.__addBins(30)); await d.settle(); got.grown = await listState()
        await page.evaluate(() => window.__shapeBins({})); await d.settle(); got.refilled = await listState()
        await page.evaluate(() => { window.__addBins(0); window.__shapeBins({}) }); await d.settle()
        await close()
      }
    }
  } finally {
    await longStyle.evaluate((n) => n.remove()).catch(() => {})
  }
  const everyLong = (mode, test) => ['menu', 'select'].every((kind) => test(long[`${mode}-${kind}`]))
  const realEnds = (g) => g.end.active === 'D599 貨位' && g.end.activeSeen && g.beforeEnd.active === 'C598 貨位' && g.home.active === 'B2 貨位' && g.home.activeSeen
  const noBlank = (g) => g.middle.seen >= 5 && g.middle.blank <= 8 && Number(g.middle.first.match(/\d+/)[0]) > 200
  check('V-virtual-keys', 'contract', '開了 virtualScroll(選單、Select 各 600 項,頭尾停用):End / Home 走到真正的頭尾並捲進畫面、↑ 到前一項,而且 DOM 裡不到 200 列',
    everyLong('on', (g) => realEnds(g) && g.opened.drawn < 200 && g.end.drawn < 200 && g.middle.drawn < 200), { menu: long['on-menu'], select: long['on-select'] })
  check('V-virtual-typeahead', 'contract', '開了 virtualScroll 的選單:打字跳得到還沒畫出來的項目(e59 → E590),並捲進畫面;資料換到一半、還沒換上時打字也一樣',
    long['on-menu'].typed.active === 'E590 貨位' && long['on-menu'].typed.activeSeen && long['on-menu'].typedMidway.active === 'E590 貨位', { 平常: long['on-menu'].typed, 換到一半: long['on-menu'].typedMidway })
  // 列高是量到的實數,加總後捲動高只差捨入
  const sameHeight = (kind) => Math.abs(long[`on-${kind}`].opened.scrollable - long[`off-${kind}`].opened.scrollable) <= 2
  check('V-virtual-scroll', 'contract', '開了 virtualScroll:捲動總高與不開時相同(沒畫的列有空白撐著),捲到中間,看得到的範圍裡沒有空白', everyLong('on', noBlank) && sameHeight('menu') && sameHeight('select'),
    { menu: long['on-menu'].middle, select: long['on-select'].middle, scrollable: Object.fromEntries(Object.entries(long).map(([key, g]) => [key, g.opened.scrollable])) })
  check('V-virtual-position', 'contract', '開了 virtualScroll:每一列都標「第幾項、共 600 項」(aria-posinset / aria-setsize)',
    everyLong('on', (g) => g.opened.placed && g.end.placed && g.middle.placed), { menu: long['on-menu'].middle, select: long['on-select'].middle })
  // 停在哪一筆都算(那是 V-virtual-keys / V-virtual-typeahead 的事),只看多出 30 筆之後還是不是同一筆;那一筆要在畫面外,不然怎麼記都留得住
  const previousOf = (row) => { const n = Number(row.match(/\d+/)[0]); return n > 2 ? `${'ABCDE'[(n - 2) % 5]}${n - 1} 貨位` : 'N30 貨位' }
  const keepsRow = (mode) => everyLong(mode, ({ middle, added, addedUp }) => middle.active !== null && !middle.activeSeen && added.active === middle.active && addedUp.active === previousOf(middle.active))
  check('V-virtual-data', 'contract', '開了 virtualScroll、清單開著時前面多出 30 筆:焦點 / 反白留在同一筆,↑ 走到它的前一筆',
    keepsRow('on'), Object.fromEntries(['on-menu', 'on-select'].map((key) => [key, { before: long[key].middle.active, added: long[key].added.active, up: long[key].addedUp.active }])))
  const keepsPlace = (mode) => everyLong(mode, ({ middle, edited }) => middle.firstAt !== null && edited.every((s) => s.first === middle.first && Math.abs(s.firstAt - middle.firstAt) < 1.5 && s.blank <= 8))
  // 資料換到一半、還沒換上時,從最底往回捲 64px 就是往回兩三筆,不會跳走
  const numberIn = (state) => Number(state.first?.match(/\d+/)[0] ?? NaN)
  const backByRows = ({ bottom, backMidway }) => numberIn(bottom) - numberIn(backMidway)
  check('V-virtual-place', 'contract', '開了 virtualScroll、捲到中間時,前面依序多 30 筆、多 1 筆、少 1 筆、少 30 筆:看到的第一筆都在原處、沒有空白;資料換到一半、還沒換上時從最底往回捲,也只走捲的那幾筆',
    keepsPlace('on') && everyLong('on', (g) => backByRows(g) >= 1 && backByRows(g) <= 3), Object.fromEntries(['on-menu', 'on-select'].map((key) => [key, [long[key].middle, ...long[key].edited, long[key].bottom, long[key].backMidway].map((s) => `${s.first} ${s.firstAt === null ? '' : s.firstAt.toFixed(1)}`)])))
  // 只有看到的第一筆被移走:其餘幾筆還在原處,畫面不跟著它跑到最後
  const keepsRest = (mode) => everyLong(mode, ({ middle, moved }) => middle.secondAt !== null && Math.abs(moved.followedAt - middle.secondAt) < 1.5 && moved.blank <= 8)
  check('V-virtual-moved', 'contract', '開了 virtualScroll、捲到中間時,看到的第一筆被移到清單最後:其餘看到的幾筆都在原處,畫面不跟著它跳到底',
    keepsRest('on'), Object.fromEntries(['on-menu', 'on-select'].map((key) => [key, { before: `${long[key].middle.second} ${long[key].middle.secondAt}`, after: long[key].moved.followedAt, first: long[key].moved.first }])))
  const keepsWhenGrown = (mode) => everyLong(mode, ({ few, grown }) => grown.first === few.first && Math.abs(grown.firstAt - few.firstAt) < 1.5 && grown.blank <= 8)
  check('V-virtual-grown', 'contract', '開了 virtualScroll、50 筆(全部都畫)捲到中間時,前面多 30 筆變成 80 筆(只畫看得到的):看到的第一筆在原處;再變回 600 多筆,DOM 裡照樣不到 200 列',
    keepsWhenGrown('on') && everyLong('on', ({ refilled }) => refilled.drawn < 200), Object.fromEntries(['on-menu', 'on-select'].map((key) => [key, [long[key].few, long[key].grown, long[key].refilled].map((s) => `${s.first} ${s.firstAt} 共畫 ${s.drawn}`)])))
  check('CTRL-virtual-off', 'control', '對照:不開 → 600 列都在 DOM、沒有 aria-posinset / aria-setsize,同一組按鍵與捲動同樣成立(量具認得出兩種)',
    everyLong('off', (g) => g.opened.drawn === 600 && g.middle.drawn === 600 && g.opened.unplaced && realEnds(g) && noBlank(g)) && long['off-menu'].typed.active === 'E590 貨位' && keepsRow('off') && keepsPlace('off') && keepsRest('off') && keepsWhenGrown('off'), long)
  })

  await part(STYLED, async () => {
  // ── F-folded-tag(焦點所在的標籤 / 頭像收進「+N」)──
  await scene('foldedTag')
  const folded = {}
  for (const [kind, narrow] of [['tags', 170], ['people', 170], ['readonly', 90]]) for (const pick of ['last', 'first']) {
    await page.evaluate(() => window.__foldWidth(520)); await d.settle()
    // 看得見、進得了 Tab 序的那幾顆(去掉欄位本身與「+N」)
    const before = await page.evaluate(([kind, pick]) => {
      const stops = Array.from(document.querySelectorAll('[data-fold="' + kind + '"] :is(button, [tabindex="0"])')).filter((e) => e.getClientRects().length && e.getAttribute('role') !== 'combobox' && !/^\+?\d/.test(e.textContent.trim()))
      const target = pick === 'last' ? stops.at(-1) : stops[0]
      window.__folded = target; target?.focus()
      return { stops: stops.length, focused: document.activeElement === target }
    }, [kind, pick])
    needs(before.stops > 3 && before.focused, 'foldedTag:' + kind + ' 沒有可以停焦點的標籤', before)
    await page.evaluate((to) => window.__foldWidth(to), narrow); await d.settle()
    folded[kind + '-' + pick] = await page.evaluate(() => ({
      gone: !window.__folded.getClientRects().length, kept: document.activeElement === window.__folded,
      at: document.activeElement === document.body ? 'body' : document.activeElement.textContent.trim().slice(0, 12), more: document.activeElement !== document.body && /\+\d+$/.test(document.activeElement.textContent.trim()),
    }))
  }
  needs(['tags', 'people', 'readonly'].every((kind) => folded[kind + '-last'].gone && !folded[kind + '-first'].gone), 'foldedTag:變窄後最後一顆沒有被收、或第一顆也被收了', folded)
  check('F-folded-tag', 'contract', '多選的標籤、人員的頭像(編輯、唯讀)收進「+N」:焦點停在被收的那一顆 → 交給「+N」;停在沒被收的那一顆 → 不動',
    ['tags', 'people', 'readonly'].every((kind) => folded[kind + '-last'].more && folded[kind + '-first'].kept), folded)

  // ── F-tag-untruncated(截斷的標籤握著焦點,變寬到放得下)──
  const soloTag = (step) => page.evaluate((step) => {
    const tag = document.querySelector('[data-fold="tag"] [data-tag-root]')
    if (step === 'focus') tag.focus()
    if (step === 'blur') tag.blur()
    return { tab: tag.getAttribute('tabindex'), on: document.activeElement === tag, stop: tag.tabIndex === 0 }
  }, step)
  await page.evaluate(() => window.__foldWidth(90)); await d.settle()
  const solo = { narrow: await soloTag('focus') }
  await page.evaluate(() => window.__foldWidth(520)); await d.settle()
  solo.wide = await soloTag(); solo.left = await soloTag('blur')
  needs(solo.narrow.on, 'foldedTag:窄的時候標籤沒有截斷(停不住焦點)', solo)
  check('F-tag-untruncated', 'contract', '截斷的標籤握著焦點、變寬到放得下 → 焦點留在它身上,而且不再進 Tab 序(修前掉到 body)', solo.wide.on && !solo.wide.stop && !solo.left.stop, solo)

  // ── F-tag-late-remove(2026-12-26;框的寬剛好放得下現在的字、不變,多一顆移除鈕,放字的那一格變窄)──
  const lateTag = () => page.evaluate(() => { const tag = document.querySelector('[data-fold="tagFull"] [data-tag-root]'); return { stop: tag.tabIndex === 0, width: tag.getBoundingClientRect().width } })
  await page.evaluate(() => { const range = document.createRange(), box = document.querySelector('[data-fold="tagFull"]'); range.selectNodeContents(box.querySelector('[data-tag-text]')); box.style.width = `${Math.ceil(range.getBoundingClientRect().width) + 24}px` }); await d.settle()
  const lateRemove = { before: await lateTag() }
  await page.evaluate(() => window.__tagRemovable(true)); await d.settle(); lateRemove.with = await lateTag()
  await page.evaluate(() => window.__tagRemovable(false)); await d.settle(); lateRemove.without = await lateTag()
  needs(!lateRemove.before.stop && lateRemove.before.width === lateRemove.with.width, 'foldedTag:多移除鈕之前標籤就截斷了,或框的寬跟著變', lateRemove)
  check('F-tag-late-remove', 'contract', '寬由容器決定的標籤,後來才多了移除鈕 → 重判成截斷(停得住、有提示);拿掉又放得下 → 不再停', lateRemove.with.stop && !lateRemove.without.stop, lateRemove)

  // ── F-unfolded-tag / F-unfolded-menu(焦點在「+N」「⌄」上,變寬到它不見了)──
  const unfolded = {}
  for (const [kind, narrow] of [['tags', 170], ['people', 170], ['readonly', 90], ['readonlyTags', 170], ['tabs', 170], ['chips', 170], ['tabs-open', 170], ['chips-open', 170], ['off', 90], ['offTags', 170]]) {
    const [host, opened] = kind.split('-')
    await page.evaluate((to) => window.__foldWidth(to), narrow); await d.settle()
    const before = await page.evaluate((host) => {
      const box = document.querySelector('[data-fold="' + host + '"]')
      const seen = (el) => el.getClientRects().length > 0

      const more = box.querySelector(host === 'tabs' || host === 'chips' ? 'button[aria-haspopup="menu"]' : '[data-overflow-indicator]')
      window.__more = more; more?.focus()
      return { more: Boolean(more), focused: more !== null && document.activeElement === more, shown: Array.from(box.querySelectorAll('[aria-label]')).filter(seen).map((el) => el.getAttribute('aria-label')) }
    }, host)
    needs(before.more && before.focused, 'foldedTag:' + kind + ' 收起之後沒有「+N」/「⌄」可以停', before)
    if (opened) await d.press('Enter')
    await page.evaluate(() => window.__foldWidth(900)); await d.settle()
    unfolded[kind] = await page.evaluate(([host, shown]) => {
      const box = document.querySelector('[data-fold="' + host + '"]')
      const active = document.activeElement
      const seen = (el) => el.getClientRects().length > 0
      const name = (el) => el.getAttribute('aria-label') ?? ''
      // 這次才看得見、停得住的第一顆
      const first = Array.from(box.querySelectorAll('button[aria-label], [tabindex="0"][aria-label]')).filter(seen).find((el) => !shown.includes(name(el)))
      return {
        gone: !window.__more.isConnected || !seen(window.__more), at: active === document.body ? 'body' : name(active) || active.textContent.slice(0, 12),
        first: first ? name(first) : null, onFirst: Boolean(first) && active === first, inHost: active !== document.body && box.contains(active), menu: document.querySelector('[role="menu"]') !== null,
      }
    }, [host, before.shown])
  }
  needs(Object.values(unfolded).every((r) => r.gone), 'foldedTag:變寬後「+N」/「⌄」還在', unfolded)
  check('F-unfolded-tag', 'contract', '焦點停在「+N」、變寬到全部放得下 → 交給這次放回來的第一顆(標籤、頭像);唯讀的純文字標籤沒有停點 → 交給欄位(修前掉到 body;唯讀頭像落在最後一個)',
    ['tags', 'people', 'readonly'].every((kind) => unfolded[kind].onFirst) && unfolded.readonlyTags.inHost, unfolded)
  // 停用的兩種夾著同一顆按鈕:人員後面有它 = 下一站;標籤是頁面上最後一個 = 沒有下一站,回上一站
  check('F-unfolded-off', 'contract', '停用的人員、標籤欄位,焦點停在「+N」、變寬到全部放得下 → 交給下一站;後面沒有了 → 上一站(修前掉到 body)',
    unfolded.off.at === '新增備註' && unfolded.offTags.at === '新增備註', { off: unfolded.off, offTags: unfolded.offTags })
  check('F-unfolded-menu', 'contract', '分頁、膠囊的「⌄」或它的選單握著焦點、變寬到「⌄」不見了 → 焦點交給那一排、選單關掉(修前掉到 body)',
    ['tabs', 'chips', 'tabs-open', 'chips-open'].every((kind) => unfolded[kind].inHost && !unfolded[kind].menu), unfolded)

  // ── F-unfolded-rows(好幾列的「+N」同時不見)──
  // ── F-read-late-icon / F-read-after-edit(2026-12-26)──
  await scene('lateRead')
  /** 這一欄此刻的樣子。viewing = 畫的是檢視的字;弄壞版可能停在編輯裡(Esc 沒取消),那時沒有字可量:照實回 viewing false,由列判紅,不當成儀器失效 */
  const readState = (name) => page.evaluate((name) => {
    const box = document.querySelector(`[data-read="${name}"]`), text = box.querySelector('.truncate'), active = document.activeElement
    return { viewing: text !== null, hovered: box.matches(':hover'), focus: !box.contains(active) ? null : active.tagName === 'BUTTON' ? 'view' : 'inside', cut: text !== null && text.scrollWidth > text.clientWidth, tip: document.querySelector('[role="tooltip"]')?.textContent ?? null }
  }, name)
  /** 前提:在檢視時,指標或焦點真的在那一欄、字的長短是預期的。不在檢視時不判前提(那一格的列自己會紅) */
  const readStaged = (r, cut, by = 'hovered') => !r.viewing || (Boolean(r[by]) && r.cut === cut)
  const readWidth = async (name, spare) => {
    await page.evaluate(([name, spare]) => {
      const box = document.querySelector(`[data-read="${name}"]`), text = box.querySelector('.truncate')
      if (spare === null || !text) { box.style.width = '90px'; return }
      for (let w = 320; text.scrollWidth <= text.clientWidth && w > 40; w--) box.style.width = `${w}px`
      box.style.width = `${parseFloat(box.style.width) + spare}px`
    }, [name, spare]); await d.settle()
  }
  /** 滑鼠停到那一欄、等到提示該出來的時候:字放不放得下、提示寫什麼(沒有提示 = null) */
  const READ_TEXT = '等客戶回覆第二輪報價', READ_NEXT = '跟法務確認合約條款修訂'
  await installPendingTimerLedger(page, { currentDocument: true })
  const readTimers = async () => { const r = await settleAfterInteraction(page, { capMs: WAIT_CAP_MS, pendingTimers: true }); needs(r.ok, 'lateRead:排隊中的計時器等不到跑完', r) }
  const readTip = async (name) => {
    await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1); await readTimers()
    const at = await page.evaluate((name) => { const r = document.querySelector(`[data-read="${name}"]`).getBoundingClientRect(); return [r.x + 20, r.y + r.height / 2] }, name)
    await page.mouse.move(...at, { steps: 3 }); await readTimers()
    return readState(name)
  }
  /** 鍵盤進編輯又取消 */
  const cancelEdit = async (name) => { await page.evaluate((name) => document.querySelector(`[data-read="${name}"] button`)?.focus(), name); await d.press('Enter'); await d.press('Escape'); await d.settle(); await page.evaluate(() => document.activeElement?.blur()) }
  const read = {}
  await readWidth('icon', 6); read.plain = await readTip('icon')
  await page.evaluate(() => window.__readIcon(true)); read.icon = await readTip('icon')
  await page.evaluate(() => window.__readIcon(false)); read.back = await readTip('icon')
  await readWidth('own', null); read.short = await readTip('own')
  await page.evaluate(() => window.__readLong(true)); read.long = await readTip('own')
  await readWidth('same', null); read.sameShort = await readTip('same')
  await page.evaluate(() => window.__readSame(true)); read.sameLong = await readTip('same')
  needs(['icon', 'long', 'sameLong'].every((k) => read[k].viewing && readStaged(read[k], true)) && ['plain', 'back', 'short', 'sameShort'].every((k) => read[k].viewing && readStaged(read[k], false)), 'lateRead:沒停到那一欄,或字的長短不是預期的', read)
  check('F-read-late-icon', 'contract', 'InlineEdit 的 renderRead 後來才被圖示擠短、或控件自己換成長字 → 停在上面看得到全文;放得下就不出(修前不出)',
    !read.plain.tip && read.icon.tip === READ_TEXT && !read.back.tip && !read.short.tip && read.long.tip === READ_TEXT && !read.sameShort.tip && read.sameLong.tip === READ_TEXT, read)
  await readWidth('icon', null)
  const tipText = { first: await readTip('icon') }
  await page.evaluate(() => window.__readValue('b')); tipText.next = await readTip('icon')
  await page.evaluate(() => window.__readValue('a')); tipText.again = await readTip('icon')
  await cancelEdit('icon'); tipText.edited = await readTip('icon')
  await readWidth('person', null); tipText.person = await readTip('person')
  needs(['first', 'next', 'again', 'person'].every((k) => tipText[k].viewing) && Object.values(tipText).every((r) => readStaged(r, true)), 'lateRead:換值、取消編輯之後沒停到那一欄,或字沒有放不下', tipText)
  check('F-read-tip-text', 'contract', 'InlineEdit 的 renderRead 一直放不下:換值、進編輯又取消之後,提示的字 = 現在的值(修前是上一個值、空的);人員只有名字,不夾頭像的字母',
    tipText.first.tip === READ_TEXT && tipText.next.tip === READ_NEXT && tipText.again.tip === READ_TEXT && tipText.edited.tip === READ_TEXT && tipText.person.tip === 'Alexandria Montgomery', tipText)
  const edited = { before: await readTip('plain') }
  await cancelEdit('plain'); await readWidth('plain', null); edited.narrow = await readTip('plain')
  needs(edited.before.viewing && readStaged(edited.before, false) && readStaged(edited.narrow, true), 'lateRead:標題欄沒停到,或變窄後字沒有放不下', edited)
  check('F-read-after-edit', 'contract', 'InlineEdit 進編輯又取消後,欄位變窄到放不下 → 停在上面看得到全文(修前還看著進編輯前那一格)', !edited.before.tip && edited.narrow.tip === READ_TEXT, edited)

  // ── F-read-keyboard(BL-1324)── 指標先移到空白處,量到的只會是鍵盤帶出來的提示
  await scene('lateRead'); await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1); await readTimers()
  const focusTip = async (name, key) => {
    await d.settle(); await page.evaluate((name) => document.querySelector(`[data-before="${name}"]`).focus(), name); await d.press('Tab'); if (key) { await d.press('Enter'); await d.press(key) }
    await d.settle()
    return readState(name)
  }
  const keyed = { fits: await focusTip('plain') }
  await readWidth('plain', null); await readWidth('icon', null)
  keyed.plain = await focusTip('plain'); keyed.icon = await focusTip('icon'); keyed.plainBack = await focusTip('plain', 'Escape'); keyed.iconBack = await focusTip('icon', 'Escape')
  // 值裡面自己停得住的東西(頭像有名片):停到它不出全文,再一站到檢視鈕才出
  await readWidth('person', null); await d.settle(); await page.evaluate(() => document.querySelector('[data-before="person"]').focus()); await d.press('Tab'); await d.settle()
  keyed.avatar = await readState('person')
  await d.press('Tab'); await d.settle()
  keyed.person = await readState('person')
  // 重新掛上再量滑鼠:弄壞版上一步可能還停在編輯裡
  await scene('lateRead'); await readWidth('plain', null)
  await d.click('[data-read="plain"] button'); await page.mouse.click(VIEWPORT.width - 1, VIEWPORT.height - 1); await readTimers()
  keyed.mouse = await readState('plain')
  const cutKeys = ['plain', 'icon', 'plainBack', 'iconBack']
  needs(['fits', 'plain', 'icon', 'avatar', 'person'].every((k) => keyed[k].viewing) && readStaged(keyed.fits, false, 'focus') && ['plain', 'icon'].every((k) => readStaged(keyed[k], true, 'focus')) && keyed.avatar.focus === 'inside' && keyed.avatar.cut && keyed.person.focus === 'view',
    'lateRead:沒停到檢視鈕或頭像,或字的長短不是預期的', keyed)
  check('F-read-keyboard', 'contract', 'InlineEdit 的字放不下 → 鍵盤停到它(含按 Esc 離開編輯後)看得到全文;放得下、停在值裡面的頭像、或用滑鼠點進點出 → 不出(修前鍵盤一律不出)',
    !keyed.fits.tip && cutKeys.every((k) => keyed[k].tip === READ_TEXT) && !keyed.avatar.tip && keyed.person.tip === 'Alexandria Montgomery' && keyed.mouse.viewing && !keyed.mouse.tip, keyed)

  await scene('foldedRows')
  const rows = []
  for (const index of [0, 1, 2, 3, 4, 5]) { // 0–2 = 表格三列,3–5 = 停用的三個欄位
    await page.evaluate(() => { window.__foldNames(0); window.__foldWidth(1400) }); await d.settle()
    const cut = await page.evaluate(() => Array.from(document.querySelectorAll('[data-overflow-list]')).filter((list) => list.querySelector('[data-tag-root][tabindex="0"]')?.getClientRects().length > 0).length)
    needs(cut === 6, 'foldedRows:名字太長的標籤在寬處沒有截斷', cut)
    await page.evaluate(() => window.__foldWidth(240)); await d.settle()
    await page.evaluate(() => window.__foldNames(1)); await d.settle()
    const before = await page.evaluate((index) => {
      const shown = Array.from(document.querySelectorAll('[data-overflow-indicator]')).filter((el) => el.getClientRects().length > 0)
      const more = shown[index]
      window.__cell = more?.closest('[data-column-id]') ?? null
      more?.focus()
      return { folded: shown.length, focused: more !== undefined && document.activeElement === more }
    }, index)
    needs(before.folded === 6 && before.focused, 'foldedRows:變窄後不是每一列都有「+N」', before)
    await page.evaluate(() => window.__foldWidth(1400)); await d.settle()
    rows.push(await page.evaluate(() => {
      const active = document.activeElement
      return {
        left: Array.from(document.querySelectorAll('[data-overflow-indicator]')).filter((el) => el.getClientRects().length > 0).length,
        at: active === document.body ? 'body' : (active.getAttribute('aria-label') ?? active.textContent.slice(0, 12)), sameCell: window.__cell !== null && window.__cell.contains(active), tabIndex: active.tabIndex,
      }
    }))
  }
  needs(rows.every((r) => r.left === 0), 'foldedRows:變寬後「+N」還在', rows)
  check('F-unfolded-rows', 'contract', '好幾列同時變寬、「+N」一起不見:只能看的表格格 → 焦點留在同一列同一格放回來的第一顆、不進 Tab 序;停用的欄位後面沒有停點 → 前面那一站,產品自己設了停點的標籤也算(修前都跳去隔壁列的標籤)',
    rows.slice(0, 3).every((r) => r.sameCell && r.tabIndex === -1) && rows.slice(3).every((r) => r.at === '待確認'), rows)
  })

  await part(STYLED, async () => {
  // ── F-inline-disabled(行內動作鈕自身停用:游標 not-allowed、字色 = fg-disabled、滑過 / 按住字色與底色釘在靜止;真滑鼠)──
  await scene('inlineDisabled')
  const inlineLook = (selector) => page.$eval(selector, (el) => {
    const c = getComputedStyle(el)
    const bgEl = el.querySelector(':scope > span[aria-hidden]')
    return { color: c.color, cursor: c.cursor, bg: bgEl ? getComputedStyle(bgEl).backgroundColor : null }
  })
  const inlineStates = async (selector) => {
    await away(); const rest = await inlineLook(selector)
    const c = await centerOf(selector)
    await page.mouse.move(c.x, c.y); await d.settle(); const hover = await inlineLook(selector)
    await page.mouse.down(); await d.settle(); const press = await inlineLook(selector); await page.mouse.up(); await d.settle()
    await away()
    return { rest, hover, press }
  }
  const disabledColor = await page.$eval('[data-probe-disabled]', (el) => getComputedStyle(el).color)
  const inlineOff = await inlineStates('[data-inline="disabled"]')
  const inlineOn = await inlineStates('[data-inline="enabled"]')
  needs(inlineOn.rest.bg !== null && inlineOff.rest.bg !== null, '行內動作鈕沒有懸停底色那一層(量不到底色)', { inlineOn, inlineOff })
  check('CTRL-inline-hover', 'control', '對照:可用的行內動作鈕滑過 → 底色與字色都變(量具看得到滑過回饋)',
    inlineOn.hover.bg !== inlineOn.rest.bg && inlineOn.hover.color !== inlineOn.rest.color && inlineOn.rest.cursor === 'pointer', inlineOn)
  const pinned = (k) => inlineOff.hover[k] === inlineOff.rest[k] && inlineOff.press[k] === inlineOff.rest[k]
  check('F-inline-disabled', 'contract', '行內動作鈕自身停用(SidebarGroupAction disabled):游標 not-allowed、字色 = text-fg-disabled、滑過 / 按住的字色與底色釘在靜止(修前游標是手指、滑過字色變深、出 neutral-hover 底色)',
    inlineOff.rest.cursor === 'not-allowed' && inlineOff.rest.color === disabledColor && pinned('color') && pinned('bg'), { disabledColor, inlineOff })

  // ── F-popover-anchor / F-popover-anchor-outside(錨點型 Popover:沒有 PopoverTrigger;popover.spec.md「A11y 預設」關閉返回;產品 canary 回報 H20)──
  // 三格:(1) 鍵盤開 → Esc → 焦點回開啟鈕;(2) 滑鼠開 → 點選項(選完收起)→ 焦點回開啟鈕(字已換成選的值);(3) 滑鼠開 → 點頁面空白處收起 → 焦點不被搶回開啟鈕。
  // 量具前提(needs):浮層真的開了、真的收了 —— 沒開 / 沒收就不是在量還焦點。對照組:突變 popover-anchor-no-return(拿掉預設)→ 前兩格焦點落 body 必紅;
  // popover-anchor-steal-outside(當成 modal)→ 第三格焦點被搶回開啟鈕必紅。
  })

  await part(async () => {
  await scene('anchorPopover')
  await d.focus('[data-open]')
  await d.press('Enter')
  await waitSel('#scene-popover[data-state="open"]', '錨點型 Popover 沒開(鍵盤)')
  const anchorEsc = await escapeUntilClosed(null, 2, 'popover')
  needs(closedAt(anchorEsc, 'popover') === 1, '錨點型 Popover 第一下 Esc 沒收起(量不到 Esc 之後的還焦點)', anchorEsc)
  await d.click('[data-open]')
  await waitSel('#scene-popover[data-state="open"]', '錨點型 Popover 沒開(滑鼠)')
  await d.click('[data-status-option="已完成"]')
  const anchorPick = await snap()
  needs(!anchorPick.popover, '錨點型 Popover 點選項後沒收起', anchorPick)
  check('F-popover-anchor', 'contract', '錨點型 Popover(PopoverAnchor 定位、普通按鈕開,沒有 PopoverTrigger)收起後焦點回開啟鈕:鍵盤開 → Esc;滑鼠開 → 點選項選完收起(修前 Radix 沒東西可還 → 焦點落 body)',
    anchorOpener(anchorEsc.at(-1)) && anchorOpener(anchorPick) && anchorPick.active.includes('已完成'), { esc: anchorEsc, pick: anchorPick })
  await d.click('[data-open]')
  await waitSel('#scene-popover[data-state="open"]', '錨點型 Popover 沒開(滑鼠,第二次)')
  const outsideAt = await centerOf('[data-outside]')
  await page.mouse.click(outsideAt.x, outsideAt.y)
  await d.settle(); await d.focusStable()
  const anchorOut = await snap()
  needs(!anchorOut.popover, '錨點型 Popover 點頁面空白處後沒收起', anchorOut)
  check('F-popover-anchor-outside', 'contract', '錨點型 Popover 用滑鼠點頁面空白處收起 → 焦點不被搶回開啟鈕(非 modal:使用者把注意力移到別處;returnFocusToOpener 非 modal 規則)',
    !anchorOpener(anchorOut), anchorOut)

  })

  await part(async () => {
  const pressed = {}
  for (const [kind, name, open, shown] of [['popover', 'anchorPopover', '[data-open]', '#scene-popover[data-state="open"]'], ['sheet', 'enteredFromLayer', '[data-layer="sheet"]', '[role="dialog"][data-state="open"] [data-sheet-body]']]) for (const button of ['left', 'right', 'middle']) {
    await scene(name)
    await d.click(open)
    await waitSel(shown, `${kind}:沒打開`)
    const at = { x: 5, y: VIEWPORT.height - 5 }
    needs(await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return !el?.closest('[role="dialog"], button, input') }, at), `${kind}:量的那一點不是頁面空白處`, at)
    await page.mouse.click(at.x, at.y, { button })
    await page.waitForSelector(shown, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${kind}:${button} 點空白處沒有收起`) })
    await d.settle(); await d.focusStable()
    pressed[`${kind}-${button}`] = (await snap()).active
  }
  check('F-outside-button', 'contract', '小面板、不擋頁面的側板,用左鍵、右鍵、中鍵點頁面空白處收起 → 焦點都不被搶回開啟鈕(右鍵、中鍵在按下的那一刻就收,焦點看起來還在裡面,不能當成使用者還留在那裡)',
    Object.values(pressed).every((active) => active === 'BODY'), pressed)

  // ── F-toast-resume / -tab-stop / -stack(toast.spec.md「A11y 預設」、「邊界案例」)──
  })

  await part(STYLED, async () => {
  const toasts = async (list) => {
    await showToast('toastJump')
    await d.click(`${TOAST} button[aria-label="關閉通知"]`)
    await page.waitForFunction(() => !document.querySelector('[data-sonner-toast]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('前一則通知收不掉') })
    await d.focus('[data-create]')
    for (const one of list) await page.evaluate(({ label, ...o }) => window.__toast(label ? { ...o, action: { label, onClick() {} } } : o), one)
    await page.waitForFunction((n) => document.querySelectorAll('[data-sonner-toast][data-mounted="true"]').length === n, list.length, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('通知沒有全部跳出來') })
    await d.settle()
  }
  const shortMs = 1500
  const short = (title) => ({ title, duration: shortMs })
  // 時間到 = 剩下的倒數 + 收起動畫;多等一倍還在就是沒有恢復
  const allGone = () => page.waitForFunction((sel) => !document.querySelector(sel), TOAST, { timeout: shortMs * 2 + 1000 }).then(() => true, () => false)
  const onToast = async () => (await snap('toast')).onToast
  const tabOut = async () => { for (let i = 0; i < 8; i += 1) { await d.press('Tab'); if (!(await onToast())) return } throw new InstrumentError('按了 8 下 Tab 還在通知裡') }
  const resume = {}
  for (const how of ['tab', 'click', 'close', 'hover', 'window']) {
    await toasts([short('已儲存'), short('已複製'), short('已移動')])
    if (how === 'hover') { const box = await page.locator(`${TOAST}[data-front="true"]`).boundingBox(); await page.mouse.move(box.x + 20, box.y + box.height / 2) } else await away()
    await d.press('Alt+t'); await d.press('Tab')
    needs(await onToast(), '按 Alt+T 後焦點沒進通知', how)
    if (how === 'click') await page.locator('input[name="search"]').click()
    else if (how === 'close') { for (let i = 0; i < 4 && (await snap('toast')).active !== 'BUTTON:關閉通知'; i += 1) await d.press('Tab'); await d.press('Enter') }
    // 切到別的視窗:瀏覽器也送 focusout,但焦點還在原本那一格(無畫面的瀏覽器切不了視窗,補送同一個事件)
    else if (how === 'window') await page.evaluate(() => document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    else await tabOut()
    if (how === 'window') resume.stays = await onToast()
    else needs(!(await onToast()), '焦點沒離開通知', how)
    resume[how] = await allGone()
    await away()
  }
  check('F-toast-resume', 'contract', 'Alt+T 進通知後用 Tab、點頁面別處、鍵盤按 × 離開 → 恢復倒數、全部消失;滑鼠停在通知上時離開 → 照舊不倒數;切到別的視窗 → 焦點留在通知上、照舊不倒數',
    resume.tab && resume.click && resume.close && !resume.hover && !resume.window && resume.stays, resume)

  await toasts([{ title: '已建立任務', label: '檢視', duration: 60000 }])
  await away()
  await d.press('Alt+t')
  const stops = []
  for (let i = 0; i < 4; i += 1) { await d.press('Tab'); const at = await snap('toast'); if (!at.onToast) break; stops.push(at.active) }
  check('F-toast-tab-stop', 'contract', 'Alt+T 後 Tab 只停動作鈕與 ×,不停在整則通知上', stops.join() === 'BUTTON:檢視,BUTTON:關閉通知', stops)

  const LONG = '同步了 128 筆資料,其中 3 筆的欄位名稱跟專案設定不同,已照專案設定改名;另外 2 筆沒有負責人,先指派給專案管理員。詳細清單在匯入紀錄裡。'
  await toasts([{ title: '同步完成', description: LONG, variant: 'info', duration: 60000 }, { title: '匯入完成', description: '三筆失敗,請到紀錄查看並重試。', label: '查看', duration: 60000 }, { title: '已複製', duration: 60000 }])
  await away()
  const stack = () => page.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-toast-visual-content]')].map((el) => ({ bottom: el.getBoundingClientRect().bottom, height: el.offsetHeight, full: el.scrollHeight }))
    return { below: Math.max(...cards.slice(1).map((c) => c.bottom - cards[0].bottom)), cut: cards.filter((c) => c.full - c.height > 1).length, taller: cards.slice(1).every((c) => c.height > cards[0].height + 8) }
  })
  const folded = await stack()
  // 展開途中每一格都量:外框的高是慢慢變的,內容要跟著它
  await page.evaluate(() => {
    window.__below = []
    const cards = () => [...document.querySelectorAll('[data-toast-visual-content]')].map((el) => el.getBoundingClientRect().bottom)
    const tick = () => { const [front, ...rest] = cards(); window.__below.push(Math.max(...rest) - front); if (window.__below.length < 40) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  const front = await page.locator(`${TOAST}[data-front="true"]`).boundingBox()
  await page.mouse.move(front.x + 20, front.y + front.height / 2)
  await page.waitForFunction(() => window.__below.length >= 40, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('展開途中沒量完') })
  await d.settle()
  const open = await stack()
  const during = await page.evaluate(() => Math.max(...window.__below))
  const fonts = await page.evaluate(() => [document.body, document.querySelector('[data-toast-visual-content]')].map((el) => getComputedStyle(el).fontFamily))
  await away()
  needs(open.taller, '後面兩則沒有比最前面那則高,量不出露不露', open)
  check('F-toast-stack', 'contract', '長的通知被短的蓋住:收合與展開途中都不從下面露出來,展開後沒有一則被裁;字型跟頁面同一套',
    folded.below <= 1 && during <= 1 && open.cut === 0 && fonts[0] === fonts[1], { folded, during, open, fonts })

  // ── F-toast-*(通知與頁面 / 浮層之間的焦點交接;toast.spec.md「A11y 預設」焦點交接、「層級」;2026-12-22 產品端回報)──
  })

  await part(async () => {
 // FileViewer 沒有欄位,開啟落點是殼
  const toastAction = {}
  for (const kind of ['Coexist', 'Sheet', 'Viewer', 'Modal']) {
    await showToast(`toast${kind}`)
    await d.click(`${TOAST} button:has-text("檢視")`)
    const mouse = await snap('toast')
    const [close] = await escapeUntilClosed(null, 1)
    await showToast(`toast${kind}`)
    await d.focus(`${TOAST} button:has-text("檢視")`)
    await d.press('Enter')
    toastAction[kind] = { mouse, close, key: await snap('toast') }
  }
  check('F-toast-action', 'contract', '按通知的動作鈕開詳情(並存 Dialog / 非 modal Sheet / 並存 FileViewer / modal Dialog,滑鼠與鍵盤):詳情留著開、焦點在詳情裡;Esc 收起後焦點回觸發通知的那顆鈕',
    Object.values(toastAction).every((r) => inTarget(r.mouse) && inTarget(r.key) && !r.close.dialog && r.close.active === 'BUTTON:建立任務'), toastAction)
  })

  await part(async () => {
  await showToast('toastJump')
  await d.click(`${TOAST} button:has-text("檢視")`)
  const jumped = await snap('toast')
  await showToast('toastJump')
  await d.click(`${TOAST} >> text=已建立任務`)
  const onBody = await snap('toast')
  await d.click('input[name="search"]')
  const left = await snap('toast')
  // 兩則通知時按其中一則的 ×:清單還在,焦點也要回頁面(不是落到 body)
  await showToast('toastJump')
  await d.click('[data-create]')
  await page.waitForFunction(() => window.__snap('toast').toasts === 2, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('第二則通知沒跳出來') })
  await d.settle()
  await d.click(`${TOAST}[data-front="true"] button[aria-label="關閉通知"]`)
  const closedOne = await snap('toast')
  check('F-toast-leave', 'contract', '離開通知時焦點去使用者要去的地方:動作鈕把焦點交給頁面欄位 → 停在那裡;點過通知本體再點別的欄位 → 第一下就停在那裡;兩則通知時按 × 收掉一則 → 焦點回進通知之前的鈕,不落 body',
    jumped.active === 'INPUT:jump' && left.active === 'INPUT:search' && closedOne.toasts === 1 && closedOne.active === 'BUTTON:建立任務', { jumped, onBody, left, closedOne })
  })

  await part(async () => {
  const layered = {}
  const wants = { panel: 'BUTTON:篩選', kept: 'BUTTON:套用', menu: 'BUTTON:更多', page: 'INPUT:search' }
  for (const [kind, hows] of [['panel', ['mouse', 'key', 'gone']], ['kept', ['mouse', 'key']], ['menu', ['mouse']], ['page', ['gone']]]) for (const how of hows) {
    await showToast('toastLayer')
    if (how === 'gone') {
      await page.evaluate(() => window.__toast({ title: '已儲存', duration: 1500 }))
      await page.waitForFunction(() => window.__snap('toast').toasts === 2, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('第二則通知沒跳出來') })
    }
    await d.click(kind === 'page' ? 'input[name="search"]' : `[data-layer="${kind}"]`)
    if (kind !== 'page') await waitSel('[data-radix-popper-content-wrapper] > [data-state="open"]', `${kind}:沒打開`)
    if (how === 'mouse') await d.click(`${TOAST} button:has-text("檢視")`)
    else if (how === 'key') { await d.press('Alt+t'); await d.press('Tab'); needs((await snap('toast')).onToast, `${kind}:按 Alt+T 後焦點沒進通知`, how); await d.press('Enter') }
    else {
      await d.click(`${TOAST}[data-front="true"] >> text=已儲存`)
      needs((await snap('toast')).onToast, `${kind}:點通知本體後焦點不在通知裡(量不到自己消失那一格)`, how)
      await away()
      await page.waitForFunction(() => window.__snap('toast').toasts === 1, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('那一則通知沒有自己消失') })
    }
    await d.settle()
    layered[`${kind}-${how}`] = [(await snap('toast')).active, wants[kind]]
  }
  check('F-toast-layer', 'contract', '小面板、選單開著時進通知(滑鼠按動作鈕、Alt+T 後按 Enter)→ 那一層收掉、焦點回打開它的那顆鈕;小面板設成點外面不收 → 還開著、焦點回裡面那一顆;點過通知本體、那一則時間到自己消失 → 焦點回進通知之前的那一顆,都不落 body',
    Object.values(layered).every(([got, want]) => got === want), layered)
  })

  await part(async () => {
  const CARD = '[data-coachmark-corner]'
  const wants = { panel: 'BUTTON:篩選', kept: 'BUTTON:套用', menu: 'BUTTON:更多', sheet: 'BUTTON:細節' }
  const entered = {}
  for (const kind of ['panel', 'kept', 'menu', 'sheet']) for (const how of kind === 'sheet' ? ['bulk'] : ['card', 'card-key', 'alert', 'bulk']) {
    await scene('enteredFromLayer')
    await waitSel(`${CARD}[data-state="open"]`, '導覽卡沒出現')
    await d.click(`[data-layer="${kind}"]`)
    await waitSel('[data-radix-popper-content-wrapper] > [data-state="open"], [role="dialog"][data-state="open"] [data-sheet-body]', `${kind}:沒打開`)
    if (how === 'card') await d.click(`${CARD} button:has-text("知道了")`)
    else if (how === 'alert') await d.click('[data-into="alert"] button')
    else if (how === 'bulk') await d.click('[data-into="bulk"] button[aria-label="清除選取"]')
    else { await d.press('Alt+t'); needs(await page.evaluate((sel) => !!document.activeElement?.closest(sel), CARD), `${kind}:按 Alt+T 後焦點沒進導覽卡`, how); await d.press('Escape') }
    needs(!(await page.evaluate((sel) => !!document.querySelector(sel), how === 'alert' || how === 'bulk' ? `[data-into="${how}"] button` : `${CARD}[data-state="open"]`)), `${kind}:沒有收掉`, how)
    entered[`${kind}-${how}`] = [(await snap()).active, wants[kind]]
  }
  check('F-entered-from-layer', 'contract', '小面板、選單、不擋頁面的側板開著時,按右下角導覽卡的「知道了」、按提示的 ×、按批次操作列的「清除選取」、Alt+T 進導覽卡後按 Esc → 那一塊收掉、焦點回打開那一層的那顆鈕(小面板設成點外面不收 → 還開著、回裡面那一顆),不落 body',
    Object.values(entered).every(([got, want]) => got === want), entered)
  })

  await part(async () => {
  const toastOutside = {}
  for (const kind of ['Coexist', 'Sheet', 'Viewer']) {
    await showToast(`toast${kind}`)
    await page.evaluate(() => document.querySelector('[data-open]').click()) // 通知可能蓋在開啟鈕上;要量的是開著之後,不是怎麼開
    await waitSel(`${DIALOG}[data-state="open"]`, `${kind}:詳情沒開`)
    await d.click(`${TOAST} >> text=已建立任務`)
    const body = await snap('toast')
    await d.click(`${TOAST} button[aria-label="關閉通知"]`)
    toastOutside[kind] = { body, x: await snap('toast') }
  }
  check('F-toast-outside', 'contract', '並存 Dialog / 非 modal Sheet / 並存 FileViewer 開著時,點通知本體、按通知的 × → 通知照常反應,詳情不關、焦點回詳情裡(通知不算點外面;modal 那半由 layer-order 的閘量)',
    Object.values(toastOutside).every((r) => r.body.dialog && r.body.toasts === 1 && r.x.dialog && r.x.toasts === 0 && inTarget(r.x)), toastOutside)
  })

  await part(async () => {
  const toastShortcut = {}
  for (const kind of ['Coexist', 'Modal', 'Popover']) {
    await showToast(`toast${kind}`)
    await d.click(`${TOAST} >> text=已建立任務`)
    const before = await snap('toast')
    needs(before.onToast, `${kind}:點通知本體後焦點不在通知裡(量不到快捷鍵那一格)`, before)
    await d.press('F2')
    const opened = await snap('toast')
    const [close] = await escapeUntilClosed(null, 1)
    toastShortcut[kind] = { opened: { ...opened, dialog: opened.dialog || opened.popover }, close: { ...close, dialog: close.dialog || close.popover } }
  }
  check('F-toast-shortcut', 'contract', '焦點在通知裡時用快捷鍵開 Dialog(並存 / modal)、Popover → 留著開、焦點在第一欄;Esc 收起後焦點回進通知之前的鈕(不是等一下就消失的通知)',
    Object.values(toastShortcut).every((r) => inTarget(r.opened) && !r.close.dialog && r.close.active === 'BUTTON:建立任務'), toastShortcut)
  })

  await part(async () => {
  // ── F-create-*(可搜尋可新建:選建立列跟選既有選項走同一條收尾;select-menu.spec.md「搜尋關鍵字何時保留、何時清空」)──
  const CREATE_ROW = '[cmdk-item]:has-text("直接使用")'
  const pickCreate = async (field, word, how) => {
    await d.click(field === 'menu' ? '[data-create-field="menu"]' : `[data-create-field="${field}"] [role="combobox"]`)
    await waitSel('[cmdk-item]', `${field}:選單沒開`)
    await d.type(word)
    await waitSel(CREATE_ROW, `${field}:打「${word}」後沒有建立列`)
    if (how === 'key') await d.press('Enter'); else await d.click(CREATE_ROW)
    const st = await snap('create')
    if (st.list) await d.press('Escape')
    return st
  }
  const created = {}
  for (const field of ['select', 'menu', 'trigger', 'panel']) {
    await scene('create')
    created[field] = { mouse: await pickCreate(field, '急件', 'mouse'), key: await pickCreate(field, '待釐清', 'key') }
  }
  const singleDone = (r, key, field) => [[r.mouse, '急件'], [r.key, '待釐清']].every(([st, v]) => !st.list && st.query === '' && JSON.parse(st.created)[key] === v && st.field === field)
  check('F-create-single', 'contract', '單選(Select;直接用 SelectMenu)打一個沒有的字、選建立列(滑鼠 / Enter)→ 值是新的那一項、清單收起、關鍵字清空、焦點在欄位上(同選既有選項)',
    singleDone(created.select, 'single', 'select') && singleDone(created.menu, 'menu', 'menu'), { select: created.select, menu: created.menu })
  const multiDone = (r) => r.mouse.list && r.key.list && r.mouse.query === '' && r.key.query === '' && JSON.stringify(JSON.parse(r.key.created).multi) === '["急件","待釐清"]'
  check('F-create-multi', 'contract', '多選(Combobox,搜尋框在欄位裡 / 在清單裡)選建立列(滑鼠 / Enter)→ 加進已選、清單不收、關鍵字清空,可以接著挑',
    multiDone(created.trigger) && multiDone(created.panel), { trigger: created.trigger, panel: created.panel })
  })

  await part(async () => {
  // ── F-breadcrumb-no-href(麵包屑裡沒有 href 的那一層不能是「讀起來可 Tab、其實聚焦不了」的元素;breadcrumb.spec.md「邊界案例」)──
  await scene('breadcrumbDialog'); await openDialog()
  needs(await page.evaluate(() => document.querySelector('#scene-dialog nav ol')?.textContent?.includes('行銷')), '對話框標題列沒有麵包屑第一層', await snap('crumb'))
  await d.focus('#scene-dialog [data-save]')
  await d.press('Tab')
  const wrapped = await snap('crumb')
  await d.press('Shift+Tab')
  const back = await snap('crumb')
  check('F-breadcrumb-no-href', 'contract', 'Dialog 標題列的麵包屑第一層沒有 href:焦點在頁尾最後一顆鈕按 Tab → 繞回第一個連結「官網改版」(不停在原地);再按 Shift+Tab → 回到那顆鈕',
    wrapped.active === 'A:官網改版' && back.active === 'BUTTON:儲存', { wrapped, back })
  await closeOverlay()
  })

  await part(async () => {
  // ── F-toast-modal-key(一般對話框開著時鍵盤也到得了通知;toast.spec.md「A11y 預設」「層級」畫在上面就操作得到)──
  const toastModalKey = {}
  for (const kind of ['Modal', 'ModalSheet', 'ModalViewer']) {
    await showToast(`toast${kind}`)
    await page.evaluate(() => document.querySelector('[data-open]').click())
    await waitSel(`${DIALOG}[data-state="open"]`, `${kind}:詳情沒開`)
    const before = await snap('toast')
    await d.press('Alt+KeyT')
    const jumped = await snap('toast')
    let action = jumped
    for (let i = 0; i < 4 && action.active !== 'BUTTON:檢視'; i += 1) { await d.press('Tab'); action = await snap('toast') }
    // 走過通知的最後一顆(×)→ 焦點回對話框裡,不落到遮罩底下的頁面
    await d.press('Tab'); const x = await snap('toast')
    await d.press('Tab'); const out1 = await snap('toast')
    await d.press('Alt+KeyT')
    for (let i = 0; i < 4 && (await snap('toast')).active !== 'BUTTON:關閉通知'; i += 1) await d.press('Tab')
    const onX = await snap('toast')
    await d.press('Enter')
    const closed = await snap('toast')
    const inside = await page.evaluate(() => !!document.querySelector('#scene-dialog')?.contains(document.activeElement))
    toastModalKey[kind] = { before, jumped, action, x, out: out1, onX, closed, inside }
  }
  check('F-toast-modal-key', 'contract', 'modal Dialog / Sheet / FileViewer 開著時按 Alt+T → 焦點進通知,Tab 走得到動作鈕與「關閉通知」;再 Tab 離開 → 回對話框裡(不落到遮罩底下);在 × 上按 Enter → 通知收起、對話框還開著、焦點回對話框裡',
    Object.values(toastModalKey).every((r) => r.jumped.onToast && r.jumped.dialog && r.action.active === 'BUTTON:檢視' && r.x.active === 'BUTTON:關閉通知' && !r.out.onToast && r.out.active === r.before.active
      && r.onX.onToast && r.closed.toasts === 0 && r.closed.dialog && r.inside), toastModalKey)
  })

  await part(async () => {
  // 焦點在通知裡按 Esc:只離開通知(焦點回進通知之前那一格),對話框留著;再按一下才關。會擋背景(modal)與不擋背景的同一條
  const toastEsc = async (kinds) => {
    const rows = {}
    for (const kind of kinds) {
      await showToast(`toast${kind}`)
      await page.evaluate(() => document.querySelector('[data-open]').click())
      await waitSel(`${DIALOG}[data-state="open"]`, `${kind}:詳情沒開`)
      await d.press('Alt+KeyT')
      const inToast = await snap('toast')
      await d.press('Escape')
      const first = { ...await snap('toast'), inside: await page.evaluate(() => !!document.querySelector('#scene-dialog')?.contains(document.activeElement)) }
      await d.press('Escape')
      rows[kind] = { inToast, first, second: await snap('toast') }
    }
    return rows
  }
  const escLeavesToast = (rows) => Object.values(rows).every((r) => r.inToast.onToast && r.inToast.dialog && r.first.dialog && r.first.inside && !r.first.onToast && r.first.toasts === 1 && !r.second.dialog)
  const modalEsc = await toastEsc(['Modal', 'ModalSheet', 'ModalViewer'])
  check('F-toast-modal-esc', 'contract', 'modal 開著、焦點在通知裡按 Esc → 焦點回對話框裡、對話框還開著、通知還在;再按一下 Esc → 對話框才關', escLeavesToast(modalEsc), modalEsc)
  const coexistEsc = await toastEsc(['Coexist', 'Sheet', 'Viewer'])
  check('F-toast-coexist-esc', 'contract', '不擋背景的 Dialog / Sheet / FileViewer 開著、焦點在通知裡按 Esc → 同上:先離開通知,再按一下才關(user 2026-12-22 拍板)', escLeavesToast(coexistEsc), coexistEsc)
  })

  await part(async () => {
  // ── F-combobox-field-list(搜尋框位置設在欄位、但沒開搜尋:焦點留在欄位,反白靠欄位上的 aria-activedescendant;combobox.spec.md「A11y 預設」)──
  await scene('comboFieldList')
  const comboRow = () => page.evaluate(() => {
    const field = document.querySelector('main [role="combobox"]')
    const id = field.getAttribute('aria-activedescendant')
    return { focus: document.activeElement === field, open: field.getAttribute('aria-expanded'), points: id ? document.getElementById(id)?.textContent?.trim() ?? '(指到不存在的項目)' : null,
      highlighted: document.querySelector('[cmdk-item][data-selected="true"]')?.textContent?.trim() ?? null,
      controls: field.getAttribute('aria-controls'), controlsRole: document.getElementById(field.getAttribute('aria-controls'))?.getAttribute('role') ?? null }
  })
  await d.focus('main [role="combobox"]')
  const comboClosed = await comboRow()
  await d.press('Enter'); await waitSel('[cmdk-item]', '通路清單沒開')
  const comboOpened = await comboRow()
  await d.press('ArrowDown'); const comboMoved = await comboRow()
  await d.press('Escape'); const comboEnd = await comboRow()
  check('F-combobox-field-list', 'contract', 'Combobox 搜尋框位置設在欄位、沒開搜尋:Enter 打開 → 焦點留在欄位,欄位指到反白的「門市」;↓ → 指到「網路商店」;開著時 aria-controls = 那份 listbox(ARIA 1.2:aria-activedescendant 的必要條件);Esc 收起 → 不再指到任何一項、aria-controls 回到原來的浮層',
    comboOpened.focus && comboOpened.points === '門市' && comboMoved.focus && comboMoved.highlighted === '網路商店' && comboMoved.points === '網路商店'
      && comboEnd.open === 'false' && comboEnd.points === null && [comboOpened, comboMoved].every((r) => r.controlsRole === 'listbox') && comboEnd.controls === comboClosed.controls, { comboClosed, comboOpened, comboMoved, comboEnd })
  })

  await part(async () => {
  // ── S-*(子項與空值怎麼認:同頁兩棵樹、條件渲染的子項、Fragment 包的項目、還沒選的原生選單)──
  await scene('tree')
  const dropOn = async (twin, target, ratio) => {
    const from = await page.locator(`[data-twin="${twin}"] [data-tree-row="notes"]`).boundingBox()
    const to = await page.locator(`[data-twin="${twin}"] [data-tree-row="${target}"]`).boundingBox()
    needs(from && to, `${twin} 那棵樹找不到要拖的列`, { from, to })
    const x = from.x + 60
    await page.mouse.move(x, from.y + from.height / 2)
    await page.mouse.down()
    try {
      for (let i = 1; i <= 10; i += 1) await page.mouse.move(x, from.y + from.height / 2 + ((to.y + to.height * ratio) - (from.y + from.height / 2)) * (i / 10))
      await d.settle()
    } finally { await page.mouse.up() }
    await d.settle()
  }
  for (const twin of ['left', 'right']) { await dropOn(twin, 'plan', 0.2); await dropOn(twin, 'docs', 0.1) }
  const drops = JSON.parse(await page.textContent('[data-drops]'))
  check('S-tree-twin-drop', 'contract', '同一頁兩棵樹、項目 id 相同:在每一棵都把「會議記錄」拖到「年度計畫」上緣、「交付文件」上緣 → 兩棵都是放在它之前(第二棵不拿第一棵的列算位置)',
    JSON.stringify(drops) === '["left:before:plan","left:before:docs","right:before:plan","right:before:docs"]', { drops })
  const emptyRows = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-empty] [data-tree-row]')].map((r) => [r.dataset.treeRow, { expanded: r.getAttribute('aria-expanded'), chevron: !!r.querySelector('button') }])))
  check('S-tree-empty-child', 'contract', 'TreeItem 的子項是 false / null / 只包著它們的 Fragment → 是葉節點(沒有展開鈕、沒有 aria-expanded);Fragment 裡有真的子項 → 是資料夾',
    ['off', 'none', 'fragment'].every((id) => emptyRows[id]?.expanded === null && !emptyRows[id].chevron) && emptyRows.folder?.expanded === 'false' && emptyRows.folder.chevron, emptyRows)
  })

  await part(STYLED, async () => {
  // ── S-fragment-*(子項用 Fragment 包、夾著沒成立的條件渲染:跟直接寫長得一樣;lib/flatten-children.ts)──
  await scene('fragments')
  const pairs = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-pair]')].map((pair) => {
    // 每一份自己的 id 不同(useId / radix-*)→ 照出現順序換成編號再比。三種寫法都要認:`:r1:`、`«r1»`、`_r_1_`(React 19.2 起;範圍內最新依賴那一格裝到的就是它)
    const html = (side) => { const ids = new Map(); return pair.querySelector(side).innerHTML.replace(/(radix-)?(?::[rR][0-9a-zA-Z]+:|«[rR][0-9a-zA-Z]+»|_[rR]_[0-9a-zA-Z]+_)/g, (id) => { if (!ids.has(id)) ids.set(id, `#${ids.size}`); return ids.get(id) }) }
    return [pair.dataset.pair, { direct: html('[data-direct]'), wrapped: html('[data-wrapped]') }]
  })))
  const senses = { radio: '門市自取', chip: 'aria-haspopup="menu"', field: '會顯示在報表上', agent: '另外兩筆缺附件', steps: '選擇付款方式' }
  for (const [name, text] of Object.entries(senses)) needs(pairs[name].direct.includes(text), `${name}:直接寫的那一份沒畫出來`, pairs[name].direct.slice(0, 300))
  const same = (name) => pairs[name].direct === pairs[name].wrapped
  check('S-fragment-radio', 'contract', 'RadioGroup 檢視模式:選項用 Fragment 包 → 照樣顯示選中那一項的名稱', same('radio'), pairs.radio)
  check('S-fragment-field', 'contract', 'Field 的標籤、控件、說明用 Fragment 包 → 各在自己的位置,同直接寫', same('field'), pairs.field)
  check('S-fragment-agent', 'contract', 'AgentConversation 的訊息用 Fragment 包 → 只有最後一則的工具列常駐', same('agent'), pairs.agent)
  check('S-fragment-steps', 'contract', 'StepItem 的標題與內容用 Fragment 包 → 都畫得出來', same('steps'), pairs.steps)
  await d.click('[data-pair="chip"] [data-wrapped] [aria-haspopup="menu"]')
  await waitSel('[role="menu"]', 'ChipGroup 的 ⌄ 選單沒開')
  const chipMenu = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((el) => el.textContent.trim()))
  await d.press('Escape')
  check('S-fragment-chip', 'contract', 'ChipGroup layout="menu" 的 Chip 用 Fragment 包 → ⌄ 選單照樣列出每一顆', same('chip') && chipMenu.join() === '待處理,進行中,已完成,已封存', { chipMenu, ...pairs.chip })
  })

  await part(async () => {
  // ── E-coexist-aside-esc(並存:焦點在旁邊常駐區按的 Esc 不屬於這一層;dialog.spec.md「並存」、file-viewer.spec.md 同一條)──
  const asideEsc = {}
  for (const kind of ['Dialog', 'Viewer']) {
    await scene(`coexistAside${kind}`); await openDialog()
    await d.click('input[name="comment"]')
    const at = () => page.evaluate(() => ({ open: !!document.querySelector('#scene-dialog[data-state="open"]'), inAside: document.activeElement?.name === 'comment', inside: !!document.querySelector('#scene-dialog')?.contains(document.activeElement) }))
    const typing = await at()
    needs(typing.open && typing.inAside, `${kind}:點不進旁邊那一區的輸入框`, typing)
    await d.press('Escape')
    const first = await at()
    // 對話框裡回到輸入框:一下就關。檢視器裡只有圖示鈕,程式聚焦時它的提示會開、自己先收一下 → 最多兩下
    let backInside = null
    if (first.open) {
      await page.evaluate(() => (document.querySelector('#scene-dialog input[name="title"]') ?? document.querySelector('#scene-dialog button'))?.focus()); await d.settle()
      const back = await at()
      needs(back.inside, `${kind}:焦點放不回浮層裡`, back)
      backInside = { cap: kind === 'Dialog' ? 1 : 2, presses: 0, open: true }
      while (backInside.open && backInside.presses < backInside.cap) { await d.press('Escape'); backInside.presses += 1; backInside.open = (await at()).open }
    }
    asideEsc[kind] = { first, backInside }
  }
  check('E-coexist-aside-esc', 'contract', '不擋背景的 Dialog / FileViewer 開著、焦點在旁邊常駐區的輸入框按 Esc → 不關、焦點留在原處;焦點回到浮層裡再按一下 → 關',
    Object.values(asideEsc).every((r) => r.first.open && r.first.inAside && r.backInside && !r.backInside.open), asideEsc)
  // ── E-coexist-child-esc(並存的浮層裡剛開出來的那一層;overlay-surface.spec.md「A11y 預設」Esc 一次只關最上層)──
  // DOM 一出現就在同一個工作裡派 Esc(MutationObserver 早於 React 排給下層的重繪),不靠時間;同 overlay-nested-dismiss-invariant 的 *-esc-at-open
  const childEsc = {}
  for (const kind of ['Popover', 'Menu', 'Viewer']) {
    await scene(`coexistChild${kind}`); await openDialog()
    const trigger = kind === 'Viewer' ? '#scene-dialog button[aria-haspopup="menu"]' : '[data-child-open]'
    await waitSel(trigger, `${kind}:沒有開下一層的鈕`)
    const sent = await page.evaluate(([sel, capMs]) => new Promise((done) => {
      const top = () => document.querySelector('[data-radix-popper-content-wrapper] :is([role="dialog"], [role="menu"])[data-state="open"]')
      const observer = new MutationObserver(() => { if (!top()) return; observer.disconnect(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true, composed: true })); done(true) })
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
      setTimeout(() => { observer.disconnect(); done(false) }, capMs)
      const button = document.querySelector(sel); button.focus()
      if (button.getAttribute('aria-haspopup') === 'menu') button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); else button.click()
    }), [trigger, 5000])
    needs(sent, `${kind}:下一層沒有打開`)
    const look = () => page.evaluate(() => ({ child: !!document.querySelector('[data-radix-popper-content-wrapper] :is([role="dialog"], [role="menu"])[data-state="open"]'), host: !!document.querySelector('#scene-dialog[data-state="open"]') }))
    await d.settle(); const first = await look()
    // 焦點回到開啟鈕,檢視器的那顆帶提示:提示開著時多一下
    let presses = 0
    while (presses < 2 && (await look()).host) { await d.press('Escape'); presses += 1 }
    childEsc[kind] = { first, presses, host: (await look()).host }
  }
  check('E-coexist-child-esc', 'contract', '不擋背景的 Dialog 裡 Popover / 選單剛打開、檢視器的縮放選單剛打開的那一刻按 Esc → 只關它、浮層留著;再按才關浮層',
    Object.values(childEsc).every((r) => !r.first.child && r.first.host && !r.host), childEsc)
  // ── E-coexist-launcher-esc(同一區只剩 AI agent 入口鈕、焦點在它上面 → 照舊關;agent-panel.spec.md「Esc 與關閉語意」浮層列的第二下)──
  // AgentFabDock 的提示開著時先收提示 → 最多兩下
  const launcherEsc = {}
  for (const kind of ['Dialog', 'Viewer']) for (const id of ['aside-fab', 'aside-dock']) {
    await scene(`coexistAside${kind}`); await openDialog()
    await page.evaluate((fab) => document.getElementById(fab)?.focus(), id); await d.settle()
    const isOpen = () => page.evaluate(() => !!document.querySelector('#scene-dialog[data-state="open"]'))
    needs(await isOpen() && await page.evaluate((fab) => document.activeElement?.id === fab, id), `${kind}:焦點放不到入口鈕 ${id}`)
    let presses = 0
    while (presses < 2 && await isOpen()) { await d.press('Escape'); presses += 1 }
    launcherEsc[`${kind}/${id}`] = { presses, open: await isOpen() }
  }
  check('E-coexist-launcher-esc', 'contract', '不擋背景的 Dialog / FileViewer 開著、焦點在常駐區的 AI agent 入口鈕按 Esc → 照舊關(提示開著時多一下)',
    Object.values(launcherEsc).every((r) => !r.open), launcherEsc)
  })

  await part(async () => {
  // ── F-hovercard-press(卡片開著時點觸發點;hover-card.spec.md「A11y 預設」)──
  await scene('hoverCardReturn')
  await page.hover('[data-plain]'); await waitSel('[data-card-plain]', '滑過沒開卡')
  // 記下它有沒有收過:只看最後在不在,會漏掉「先收、過一下又打開」
  await page.evaluate(() => { const card = document.querySelector('[data-card-plain]').closest('[data-state]'); window.__cardLeft = false; new MutationObserver(() => { window.__cardLeft ||= card.dataset.state !== 'open' }).observe(card, { attributeFilter: ['data-state'] }) })
  await d.click('[data-plain]'); await page.waitForTimeout(1500) // 固定等待:要證明卡片「沒有關掉」,只能等滿關卡延遲再看
  const plain = await page.evaluate(() => !!document.querySelector('[data-card-plain]') && !window.__cardLeft)
  await page.click('[data-plain]', { button: 'right' })
  const rightCloses = await page.evaluate(() => window.__cardLeft)
  await page.mouse.move(2, 700)
  await scene('hoverCardReturn')
  await page.hover('[data-menu]'); await waitSel('[data-card-menu]', '滑過沒開卡')
  await d.click('[data-menu]'); await waitSel('[role="menu"][data-state="open"]', '選單沒開'); await page.waitForTimeout(1500) // 固定等待:要證明卡片「沒有疊在選單上」,只能等滿開關卡的延遲再看
  const overMenu = await page.evaluate(() => !!document.querySelector('[data-card-menu]'))
  await page.mouse.move(2, 700)
  await scene('hoverCardReturn')
  await page.hover('[data-open]'); await waitSel('[data-card]', '滑過沒開卡')
  await d.click('[data-open]'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開'); await page.waitForTimeout(1500) // 固定等待:要證明卡片「沒有蓋在對話框上」,只能等滿開關卡的延遲再看
  const overDialog = await page.evaluate(() => !!document.querySelector('[data-card]'))
  await scene('hoverCardReturn')
  const at = await page.locator('[data-plain]').boundingBox()
  const touch = await page.context().newCDPSession(page)
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForFunction(() => !!document.activeElement?.matches('[data-plain]'), null, { timeout: 1500 }).catch(() => {})
  const tapFocused = await page.evaluate(() => !!document.activeElement?.matches('[data-plain]'))
  await page.waitForTimeout(1500) // 固定等待:卡片可能先開又關,等滿開關卡的延遲後才算數
  const tapped = await page.evaluate(() => !!document.querySelector('[data-card-plain]'))
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await touch.detach()
  needs(tapFocused, '手指點一下沒讓觸發點拿到焦點(量不到這一條)', { tapFocused, tapped })
  check('F-hovercard-press', 'contract', '卡片開著時點觸發點 → 卡片一直留著;按右鍵、觸發點自己會開選單 → 卡片收起;同一下打開對話框 → 對話框上面沒有卡片;手指點一下 → 開卡',
    plain && rightCloses && !overMenu && !overDialog && tapped, { plain, rightCloses, overMenu, overDialog, tapped })

  // ── F-hovercard-return(不是鍵盤給的焦點不開卡;hover-card.spec.md「A11y 預設」)──
  // 「沒有跳出來」要等過開啟延遲才算數:等 1.5 秒(卡片延遲的兩倍以上);同一場的鍵盤那一輪證明這個等法等得到卡
  const CARD = '[data-card]'
  const cardWithin = () => page.waitForSelector(CARD, { timeout: 1500 }).then(() => true, () => false)
  await scene('hoverCardReturn')
  await d.click('[data-open]'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
  const whileOpen = await cardWithin()
  await d.click(`${DIALOG} button[aria-label="關閉"]`)
  await page.mouse.move(2, 700)
  const mouse = { whileOpen, ...await page.evaluate(() => ({ closed: !document.querySelector('#scene-dialog[data-state="open"]'), onTrigger: !!document.activeElement?.matches('[data-open]'), focusVisible: !!document.activeElement?.matches(':focus-visible') })), after: await cardWithin() }
  needs(mouse.closed && mouse.onTrigger && !mouse.focusVisible, '滑鼠關掉後焦點沒回觸發點,或那是看得見的焦點(量不到這一條)', mouse)
  await scene('hoverCardReturn')
  await d.press('Tab'); await d.press('Enter'); await waitSel(`${DIALOG}[data-state="open"]`, '鍵盤打不開對話框')
  await d.press('Escape')
  const keyboard = { ...await page.evaluate(() => ({ onTrigger: !!document.activeElement?.matches('[data-open]'), focusVisible: !!document.activeElement?.matches(':focus-visible') })), after: await cardWithin() }
  check('F-hovercard-return', 'contract', '人員卡的觸發點同時是對話框的開啟鈕:滑鼠開、滑鼠點 × 關 → 對話框開著時與關掉後都不跳卡;鍵盤 Esc 關、焦點還回來 → 卡照開',
    !mouse.whileOpen && !mouse.after && keyboard.onTrigger && keyboard.focusVisible && keyboard.after, { mouse, keyboard })

  })

  await part(STYLED, async () => {
  // ── F-hovercard-focus(名片收起時還焦點;hover-card.spec.md「A11y 預設」Focus)──
  const PERSON_CARD = '[data-person-card][data-state="open"]'
  /** 開場:焦點在搜尋框 → 滑過人名出名片 → 按 `press`(沒有就只是滑過)→ `leave` 收起;回報焦點在哪、畫不畫框、名片有沒有自己再打開 */
  const afterPersonCard = async (who, press, leave) => {
    await scene('hoverCardFocus')
    await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開'); await d.focus('[data-search]')
    await page.mouse.move(2, 700); await page.hover(`[data-person="${who}"]`); await waitSel(PERSON_CARD, '滑過沒開名片')
    if (press) await d.click(`[${press}="${who}"]`)
    await leave()
    await page.waitForFunction((card) => !document.querySelector(card), PERSON_CARD, { timeout: 3000 }).catch(() => needs(false, `名片沒收起(${who} / ${press})`))
    await d.settle()
    const now = await page.evaluate(() => {
      const el = document.activeElement
      return { at: el === document.body ? 'body' : el?.getAttribute('data-person') ?? (el?.matches('[data-search]') ? '搜尋框' : el?.matches('#scene-dialog') ? '對話框' : el?.outerHTML.slice(0, 60)), ring: !!el?.matches(':focus-visible'), dialog: !!document.querySelector('#scene-dialog[data-state="open"]') }
    })
    await page.waitForTimeout(1500) // 固定等待:要證明名片「沒有自己再打開」,只能等滿開啟延遲再看
    return { ...now, again: await page.evaluate((card) => !!document.querySelector(card), PERSON_CARD) }
  }
  const away = () => page.mouse.move(2, 700)
  // 滑進名片會重新起算開啟延遲:等過了再按 Esc,量的才是焦點還回去會不會打開它
  const esc = async () => { await page.waitForTimeout(1000); await d.press('Escape') } // 固定等待:等過名片的開啟延遲(700 毫秒)
  const personCard = {
    away: await afterPersonCard('name', 'data-card-act', away),
    esc: await afterPersonCard('name', 'data-card-act', esc),
    detail: await afterPersonCard('name', 'data-card-open', async () => { await waitSel('[data-detail][data-state="open"]', '名片裡的按鈕沒開對話框'); await away(); await page.waitForTimeout(600); await d.click('[data-detail] button[aria-label="關閉"]') }), // 固定等待:名片先收完(關閉延遲加淡出),對話框才關
    menu: await afterPersonCard('name', 'data-card-more', async () => { await waitSel('[role="menu"][data-state="open"]', '名片裡的選單沒開'); await d.press('Escape'); await esc() }),
    deadName: await afterPersonCard('plain', 'data-card-act', away),
    hoverOnly: await afterPersonCard('name', null, away),
  }
  // 減少動態:名片一收起就看不見,沒有淡出
  await page.emulateMedia({ reducedMotion: 'reduce' })
  personCard.still = await afterPersonCard('name', 'data-card-act', esc)
  await page.emulateMedia({ reducedMotion: null })
  const seenAt = ({ at, dialog, again }) => (dialog && !again ? at : `${at}(對話框${dialog ? '還開著' : '關了'}、名片${again ? '又打開' : '沒再打開'})`)
  check('F-hovercard-focus', 'contract', '對話框裡按過名片的按鈕:滑鼠移開、按 Esc(含減少動態)、從它開的對話框或選單關掉 → 焦點還給人名,名片不自己再打開;人名停不住焦點 → 對話框本身;只滑過 → 焦點不動',
    ['away', 'esc', 'detail', 'menu', 'still'].every((k) => seenAt(personCard[k]) === 'name') && !personCard.away.ring && personCard.esc.ring && seenAt(personCard.deadName) === '對話框' && seenAt(personCard.hoverOnly) === '搜尋框', personCard)
  })

  await part(STYLED, async () => {
  // ── F-hovercard-row-gone(名片連同人名那一列一起不見;keyboard-model-canonical.md「關了之後焦點去哪」)──
  const nowAt = () => page.evaluate(() => {
    const el = document.activeElement
    return (el === document.body ? 'body' : el.dataset.person ?? (el.dataset.roleOf ? `${el.dataset.roleOf}的權限` : el.matches('[data-invite]') ? '邀請成員' : el.id === 'scene-dialog' ? '對話框' : el.outerHTML.slice(0, 60))) + (document.querySelector('#scene-dialog[data-state="open"]') ? '' : '(對話框關了)')
  })
  /** 滑過 `who` 出名片 → 按名片裡的 `press` → `then` 讓那一列不見(或關掉確認框)→ 名片收完,焦點在哪 */
  const afterRowGone = async (who, press, then, name = 'hoverCardRows') => {
    await scene(name); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
    await page.mouse.move(2, 700); await page.hover(`[data-person="${who}"]`); await waitSel('[data-person-card][data-state="open"]', '滑過沒開名片')
    await d.click(`[${press}]`); await then?.()
    await page.waitForFunction(() => !document.querySelector('[data-person-card], [data-out], [role="menu"]'), null, { timeout: 3000 }).catch(() => needs(false, `名片、選單或確認框沒收完(${who} / ${press})`))
    await d.settle()
    return nowAt()
  }
  const away = async () => { await page.mouse.move(2, 700) }
  const inConfirm = async (then) => { await waitSel('[data-out][data-state="open"]', '名片裡的按鈕沒開確認框'); await away(); await page.waitForTimeout(600); await then() } // 固定等待:名片先收完(關閉延遲加淡出)
  const drop = (who) => page.evaluate((p) => window.__removePerson(p), who)
  const rowGone = {
    card: await afterRowGone('李美玲', 'data-card-remove'),
    last: await afterRowGone('陳大文', 'data-card-remove'),
    plain: await afterRowGone('李美玲', 'data-card-remove', null, 'hoverCardRowsPlain'),
    others: await afterRowGone('李美玲', 'data-card-act', () => drop('李美玲')),
    fading: await afterRowGone('李美玲', 'data-card-act', async () => { await away(); await page.waitForSelector('[data-person-card][data-state="closed"]', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => needs(false, '名片沒有淡出')); await drop('李美玲') }),
    menu: await afterRowGone('李美玲', 'data-card-more', async () => { await waitSel('[role="menu"][data-state="open"]', '名片裡的選單沒開'); await d.click('[data-menu-remove]'); await away() }),
    dialog: await afterRowGone('李美玲', 'data-card-out', () => inConfirm(() => d.click('[data-out-yes]'))),
    dialogOthers: await afterRowGone('李美玲', 'data-card-out', () => inConfirm(async () => { await drop('李美玲'); await d.click('[data-out] button[aria-label="關閉"]') })),
    dialogKept: await afterRowGone('李美玲', 'data-card-out', () => inConfirm(() => d.click('[data-out] button[aria-label="關閉"]')), 'hoverCardRowsPlain'),
  }
  check('F-hovercard-row-gone', 'contract', '對話框裡的人員清單:名片連同那一列一起不見(名片裡、名片的選單、名片開的確認框按「移出」;別人刪掉;正在淡出)→ 焦點到下一個人名,最後一列 → 清單後面那一顆;人名停不住焦點 → 它後面那一站,只是關掉確認框 → 對話框本身',
    ['card', 'others', 'fading', 'menu', 'dialog', 'dialogOthers'].every((k) => rowGone[k] === '陳大文') && rowGone.last === '邀請成員' && rowGone.plain === '陳大文的權限' && rowGone.dialogKept === '對話框', rowGone)
  })

  await part(STYLED, async () => {
  // ── E-hovercard-stays-closed(hover-card.spec.md「A11y 預設」Esc)──
  const cardOpen = () => page.evaluate(() => !!document.querySelector('[data-person-card][data-state="open"]'))
  const WHO = '[data-person="李美玲"]', SHOWN = '[data-person-card][data-state="open"]'
  /** 出名片 → `then`(收起它)→ 1 秒後(被驗的時間窗:打開要等 0.7 秒)還關著嗎;再移開、滑過,要打得開 */
  const reopens = async (then, start) => {
    await scene('hoverCardRows'); await waitSel(`${DIALOG}[data-state="open"]`, '對話框沒開')
    await page.mouse.move(2, 700); await (start ?? (() => page.hover(WHO)))(); await waitSel(SHOWN, '名片沒開')
    await then()
    needs(!(await cardOpen()), '名片沒有收起', { dialog: !!(await page.$(`${DIALOG}[data-state="open"]`)) })
    await page.waitForTimeout(1000) // 固定等待:被驗的時間窗
    const again = await cardOpen()
    await page.mouse.move(2, 700); await d.settle(); await page.hover(WHO)
    return { again, later: await page.waitForSelector(SHOWN, { timeout: 3000 }).then(() => true, () => false) }
  }
  const esc = () => d.press('Escape')
  const closed = {
    card: await reopens(async () => { await page.hover('[data-card-act]'); await esc() }),
    back: await reopens(async () => { await page.hover('[data-card-act]'); await page.hover(WHO); await esc() }),
    // 兩次計時疊在一起:Tab 到人名,過一會又滑過去;第一次到了、第二次還沒到就按 Esc
    twice: await reopens(async () => { await page.keyboard.press('Escape') }, async () => { await d.focus('[data-role-of="王小明"]'); await page.keyboard.press('Tab'); await page.waitForTimeout(400); await page.hover(WHO); await page.waitForSelector(SHOWN, { timeout: 3000 }).catch(() => {}) }), // 固定等待:Tab 到人名排的那次打開還沒到(0.7 秒),滑鼠再進來
    fading: await reopens(async () => { const at = await page.locator('[data-card-act]').boundingBox(); await page.mouse.move(2, 700); await page.waitForSelector('[data-person-card][data-state="closed"]', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => needs(false, '名片沒有淡出')); await page.mouse.move(at.x + 4, at.y + 4); needs(await page.evaluate(() => !!document.querySelector('[data-person-card][data-state="closed"]')), '滑進去時名片已經收完') }),
  }
  check('E-hovercard-stays-closed', 'contract', '滑進名片後、又滑回人名後、Tab 到人名又滑過時按 Esc,以及名片淡出中滑進去 → 名片都不自己再打開(修前 0.7 秒後又打開);移開再滑過 → 照樣打開',
    Object.values(closed).every(({ again, later }) => !again && later), closed)
  })

  await part(async () => {
  // ── F-press-no-focus(按鈕按了不給焦點的瀏覽器;keyboard-model-canonical.md「關了之後焦點去哪」)──
  const noFocusOnPress = (on) => page.evaluate((yes) => {
    // Safari:按按鈕不給它焦點,焦點給往外第一個寫了 tabindex 的;都沒有就離開現在這一顆
    window.__pressNoFocus ??= (event) => { if (!event.target.closest('button, input')) return; event.preventDefault(); const up = event.target.closest('[tabindex]'); if (up) up.focus({ preventScroll: true }); else document.activeElement.blur() }
    document[yes ? 'addEventListener' : 'removeEventListener']('mousedown', window.__pressNoFocus, true)
  }, on)
  const back = {}
  try {
    for (const kind of ['Dialog', 'Late', 'Popover', 'Viewer', 'Nested', 'Label', 'Checkbox', 'NoHref', 'Redirect', 'Station', 'Moved', 'Held', 'Editor', 'EditorKey', 'Scroller']) {
      // Moved、Held = 照常給焦點的瀏覽器:按鈕握著焦點(Held:按之前就握著),產品再把焦點移到包著它的那一格。
      // Editor = 文字編輯區裡不搶焦點的按鈕;EditorKey、Scroller = 在編輯區、放不下的捲動區裡按 Ctrl+K。都沒寫 tabindex,瀏覽器回 -1,但停得住
      await noFocusOnPress(!/^(Moved|Held|Editor|Scroller)/.test(kind))
      await scene(`press${kind}`)
      if (kind === 'Held') await page.focus('[data-press]')
      if (kind.startsWith('Editor')) await page.focus('[data-station]')
      if (kind === 'Scroller') await d.press('Tab') // 瀏覽器自己讓它停得到
      if (kind === 'EditorKey' || kind === 'Scroller') await d.press('Control+k')
      else await d.click('[data-press]')
      const pressed = await page.evaluate(() => document.activeElement.matches('[data-press]'))
      needs(!pressed, '按鈕還是拿到焦點(模擬「按了不給焦點」失效)', { kind })
      const OPENED = kind === 'Viewer' ? '[role="dialog"][data-state="open"]' : '[data-opened][data-state="open"]'
      await waitSel(OPENED, `${kind} 沒開`)
      await d.press('Escape')
      await page.waitForFunction((sel) => !document.querySelector(sel), OPENED, { timeout: WAIT_CAP_MS }).catch(() => needs(false, `${kind} 按 Esc 沒關`))
      await d.settle()
      back[kind] = await page.evaluate(() => { const el = document.activeElement; return el === document.body ? 'body' : el.matches('[data-press]') ? '按鈕' : el.matches('[data-station]') ? '外面那一層' : el.outerHTML.slice(0, 60) })
    }
  } finally { await noFocusOnPress(false) }
  check('F-press-no-focus', 'contract', '按鈕按了不給焦點(Safari):按鈕的 onClick 打開 Dialog(當場、晚一點)、Popover、FileViewer、對話框裡再開一個,Esc 關 → 焦點回那顆按鈕;勾選框打開的也一樣;沒有 href 的連結停不住焦點 → 外面那一層;按鈕一拿到焦點就轉給搜尋框 → 搜尋框;外面那一層自己是一站 → 還是那一層;按鈕握著焦點、產品再把焦點移到包著它的那一格 → 還給那一格;文字編輯區裡不搶焦點的按鈕、在編輯區、放不下的捲動區裡按 Ctrl+K → 還給它',
    Object.entries(back).every(([kind, at]) => at === (/^(NoHref|Redirect|Station|Moved|Held|Editor|Scroller)/.test(kind) ? '外面那一層' : '按鈕')), back)
  })

  // 分頁那三段都用
  const tabNow = () => page.evaluate(() => `焦點 ${document.activeElement?.getAttribute('data-view')}、選中 ${document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute('data-view')}`)
  const TAB_MENU = '[role="menu"][data-state="open"]'

  await part(STYLED, async () => {
  // ── F-tab-context-return(tabs.spec.md「A11y 預設」Focus)──
  /** 開場:在沒選中的「行事曆」上按右鍵 → `close` 關掉 → 依序按 `keys`,每一步記一次 */
  const afterTabMenu = async (close, keys) => {
    await scene('tabContext')
    await page.click('[data-view="calendar"]', { button: 'right' }); await waitSel(TAB_MENU, '右鍵選單沒開')
    await close(); await d.settle()
    needs(!(await page.$(TAB_MENU)) && !(await page.$(`${DIALOG}[data-state="open"]`)), 'F-tab-context-return:選單或對話框沒關')
    const seen = [await tabNow()]
    for (const key of keys) { await d.press(key); seen.push(await tabNow()) }
    return seen.join(' → ')
  }
  const tabReturn = {
    esc: await afterTabMenu(() => d.press('Escape'), ['ArrowLeft', 'ArrowRight']),
    dialog: await afterTabMenu(async () => { await d.click('[data-act="rename"]'); await waitSel(`${DIALOG}[data-state="open"]`, '重新命名的對話框沒開'); await d.press('Escape') }, ['Enter']),
    scroll: await afterTabMenu(async () => { await page.mouse.move(700, 500); await page.mouse.wheel(0, 40) }, ['ArrowRight']),
    // 右鍵沒有 click,放開後滿 1 秒才算放手(lib/pointer-focus-guard.ts):那 1 秒內「按著」就會擋住切換,滿了才輪到「焦點是還回來的」擋
    scrollLate: await afterTabMenu(async () => {
      await page.evaluate(() => new Promise((done) => setTimeout(done, 1000))) // 固定等待:在頁面裡用同樣的 1000 毫秒,排在那一個之後,機器多慢都是它先到
      await page.mouse.move(700, 500); await page.mouse.wheel(0, 40)
    }, ['ArrowRight']),
  }
  // 滑鼠按過分頁、或按過它開的選單 → Tab 離開再回來
  tabReturn.menuBack = await afterTabMenu(async () => { await page.click('[data-act="rename"]'); await waitSel(`${DIALOG}[data-state="open"]`, '重新命名的對話框沒開'); await d.press('Escape') }, ['Shift+Tab', 'Tab'])
  await scene('tabContext'); await d.click('[data-view="board"]'); await d.settle(); await d.press('Shift+Tab'); await d.press('Tab')
  tabReturn.pressBack = await tabNow()
  const returned = '焦點 calendar、選中 list'
  check('F-tab-context-return', 'contract', '在沒選中的分頁上按右鍵,用 Esc、從選單項開對話框再關、在外面捲動關掉(馬上捲、過 1 秒才捲)→ 焦點還給那顆分頁,選中的不變;之後 ←、→、Enter 照平常切換;滑鼠點過分頁或它開的選單,Tab 離開再回來 → 停在選中的那一顆',
    tabReturn.menuBack.endsWith(' → 焦點 list、選中 list') && tabReturn.pressBack === '焦點 board、選中 board' &&
    tabReturn.esc === `${returned} → 焦點 board、選中 board → 焦點 calendar、選中 calendar` && tabReturn.dialog === `${returned} → 焦點 calendar、選中 calendar` && [tabReturn.scroll, tabReturn.scrollLate].every((seen) => seen === `${returned} → 焦點 timeline、選中 timeline`), tabReturn)
  })

  await part(STYLED, async () => {
  // ── F-tab-removed(產品沒有自己改選中的值;tabs.spec.md「A11y 預設」Focus)──
  /** `how`:focus = 焦點放上去按 Delete;returned = 按右鍵、Esc 關掉選單(焦點還給那一顆、沒有切過去)再按 Delete;data = 滑鼠打開選單,還沒選,資料就把那個分頁拿掉 */
  const afterTabRemoved = async (name, view, how) => {
    const take = (click) => how === 'data' ? page.evaluate((v) => window.__dropTab(v), view) : click()
    await scene(name)
    const close = name.startsWith('tabClose')
    if (close || name.startsWith('tabDots')) {
      await page.hover(`[data-view="${view}"]`); await page.click(`[data-tab-action="${view}"]`)
      if (!close) { await waitSel(TAB_MENU, '⋯ 選單沒開'); await take(() => page.click('[data-act="remove"]')) }
    } else if (how === 'returned') { await page.click(`[data-view="${view}"]`, { button: 'right' }); await waitSel(TAB_MENU, '右鍵選單沒開'); await d.press('Escape'); await d.settle(); await d.press('Delete') }
    else if (how === 'focus') { await d.focus(`[data-view="${view}"]`); await d.press('Delete') }
    else { await page.click(`[data-view="${view}"]`, { button: 'right' }); await waitSel(TAB_MENU, '右鍵選單沒開'); await take(() => d.click('[data-act="remove"]')) }
    await page.waitForSelector(`[data-view="${view}"]`, { state: 'detached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('F-tab-removed:分頁沒有刪掉') })
    await d.settle(); await d.focusStable()
    return tabsSeen(name === 'tabClosePicks')
  }
  const tabsSeen = async (heard) => `${await tabNow()}、內容 ${await page.evaluate(() => [...document.querySelectorAll('[role="tabpanel"]')].filter((el) => !el.hidden).map((el) => el.textContent).join())}${heard ? `、通知 [${await page.evaluate(() => window.__tabHeard)}]` : ''}`
  /** 選中的那一顆按 Delete,等伺服器回應的時候使用者先走開(`away`),才真的拿掉 */
  const leftWhileRemoving = async (name, away) => {
    await scene(name); await d.focus('[data-view="list"]'); await d.press('Delete'); await away(); await d.settle()
    await page.evaluate(() => window.__tabDrop()); await page.waitForSelector('[data-view="list"]', { state: 'detached', timeout: WAIT_CAP_MS }); await d.settle(); await d.focusStable()
    return tabsSeen(true)
  }
  const onward = () => d.press('Tab'), blank = () => page.mouse.click(700, 500)
  const tabLeft = { tab: await leftWhileRemoving('tabContextHold', onward), tabOwn: await leftWhileRemoving('tabContextHoldOwn', onward), blank: await leftWhileRemoving('tabContextHold', blank), blankQuiet: await leftWhileRemoving('tabContextHoldQuiet', blank), kept: await leftWhileRemoving('tabContextHoldKept', async () => {}), follow: await leftWhileRemoving('tabContextHoldFollow', blank) }
  // 整排清空、再填回來(重新載入):不是刪掉選中的那一顆
  await scene('tabContext'); await page.evaluate(() => window.__tabReload())
  await page.waitForSelector('[data-view="list"]', { state: 'detached', timeout: WAIT_CAP_MS }); await page.waitForSelector('[data-view="list"]', { timeout: WAIT_CAP_MS }); await d.settle()
  tabLeft.reload = await tabsSeen(true)
  await scene('tabContext'); await page.evaluate(() => window.__tabSwap()); await page.waitForSelector('[data-view="year"]', { timeout: WAIT_CAP_MS }); await d.settle()
  tabLeft.swap = await tabsSeen(true)
  const tabRemoved = { controlled: await afterTabRemoved('tabContext', 'list'), uncontrolled: await afterTabRemoved('tabContextOwn', 'list'), key: await afterTabRemoved('tabContext', 'list', 'focus'), otherKey: await afterTabRemoved('tabContext', 'calendar', 'returned'), otherKeyLate: await afterTabRemoved('tabContextLate', 'calendar', 'returned'), other: await afterTabRemoved('tabContext', 'calendar'),
    late: await afterTabRemoved('tabContextLate', 'list'), quiet: await afterTabRemoved('tabContextQuiet', 'list'), dots: await afterTabRemoved('tabDots', 'list'), dotsOther: await afterTabRemoved('tabDots', 'calendar'), dotsLate: await afterTabRemoved('tabDotsLate', 'list'),
    close: await afterTabRemoved('tabClose', 'list'), closeOther: await afterTabRemoved('tabClose', 'calendar'), closeLate: await afterTabRemoved('tabCloseLate', 'list'), closePicks: await afterTabRemoved('tabClosePicks', 'list'),
    menuGone: await afterTabRemoved('tabContextQuiet', 'list', 'data'), dotsGone: await afterTabRemoved('tabDots', 'list', 'data') }
  const next = '焦點 board、選中 board、內容 看板的內容'
  check('F-tab-removed', 'contract', '用右鍵選單刪掉選中的分頁(受控、不受控)、按 Delete 刪掉它 → 隔壁被選中、內容不空白;用選單、或關掉選單後按 Delete 刪掉沒選中的 → 焦點接到隔壁,選中的與內容不變;從分頁尾的「⋯」選單、「✕」刪,或晚一點才拿掉,產品有沒有叫公開做法,都一樣;產品同時改選別頁 → 照產品的,不多通知;選單開著、還沒選,資料就把那個分頁拿掉 → 一樣接到隔壁;等伺服器回應時使用者走開了 → 照樣選隔壁、只通知一次,焦點不搶;整排清空再填回來 → 選中的不變;整批換成另一組 → 選第一顆;產品在自己的 effect 裡才改選 → 照產品的',
    ['controlled', 'uncontrolled', 'key', 'late', 'quiet', 'dots', 'dotsLate', 'close', 'closeLate', 'menuGone', 'dotsGone'].every((k) => tabRemoved[k] === next)
    && ['other', 'otherKey', 'otherKeyLate', 'dotsOther', 'closeOther'].every((k) => tabRemoved[k] === '焦點 timeline、選中 list、內容 清單的內容')
    && tabRemoved.closePicks === '焦點 board、選中 timeline、內容 時程的內容、通知 []'
    && tabLeft.tab === `${next}、通知 [board]` && tabLeft.tabOwn === tabLeft.tab
    && ['blank', 'blankQuiet'].every((k) => tabLeft[k] === '焦點 null、選中 board、內容 看板的內容、通知 [board]')
    // 產品不改 `value`:換不換由它,但只通知一次
    && tabLeft.kept === '焦點 board、選中 undefined、內容 、通知 [board]'
    // 產品在自己的 effect 裡才改選:最後照產品的
    && tabLeft.follow === '焦點 null、選中 timeline、內容 時程的內容、通知 [board]'
    && tabLeft.swap === '焦點 null、選中 year、內容 年度的內容、通知 [year]'
    && tabLeft.reload === '焦點 null、選中 list、內容 清單的內容、通知 []', { ...tabRemoved, left: tabLeft })
  })

  await part(STYLED, async () => {
  // ── F-tab-press-once(分頁自己的 `onValueChange`:換一次通知一次)──
  const afterTabPress = async (name) => {
    await scene(name)
    await d.click('[data-view="board"]'); await d.settle()
    await d.press('ArrowRight')
    return `${await tabNow()}、通知 ${await page.evaluate(() => window.__tabHeard.join())}`
  }
  const tabPress = { controlled: await afterTabPress('tabContext'), uncontrolled: await afterTabPress('tabContextOwn'), kept: await afterTabPress('tabContextKept') }
  const pressed = '焦點 calendar、選中 calendar、通知 board,calendar'
  check('F-tab-press-once', 'contract', '滑鼠點沒選中的分頁、再按 → :各通知一次(受控、不受控;產品不肯改時選中的不變,也各通知一次)',
    tabPress.controlled === pressed && tabPress.uncontrolled === pressed && tabPress.kept === '焦點 calendar、選中 list、通知 board,calendar', tabPress)
  })

  await part(STYLED, async () => {
  // ── F-roving-press-twice(lib/roving-group-entry.ts)──
  const twice = {}
  for (const name of ['twiceTabs', 'twiceSegmented', 'twiceRadio', 'twiceChip', 'twiceChips']) for (const off of [false, true]) {
    await scene(name)
    await d.click('[data-twice="board"]'); await d.settle(); await d.click('[data-twice="board"]'); await d.settle()
    if (off) { await page.evaluate(() => window.__twiceOff()); await d.settle() }
    await d.focus('[data-twice="before"]'); const seen = []
    for (const key of ['Tab', 'ArrowRight']) { await d.press(key); await d.settle(); seen.push(await page.evaluate(() => document.activeElement?.getAttribute('data-twice'))) }
    twice[name + (off ? 'Off' : '')] = seen.join(' → ')
  }
  check('F-roving-press-twice', 'contract', '分頁、分段控件、單選組、標籤組(單選與多選):同一顆用滑鼠點兩次,走出去再用 Tab 走回來 → 停在那一顆,按 → 走到下一顆;那一顆停用了 → 停在第一顆能停的(標籤多選點兩次 = 開了又關,沒有選中的 → 停在上次停的那一顆)',
    Object.entries(twice).every(([name, seen]) => seen === (name.endsWith('Off') ? 'list → calendar' : 'board → calendar')), twice)
  })

  await part(STYLED, async () => {
  // ── F-roving-leave(lib/roving-group-entry.ts)──
  const whereNow = () => page.evaluate(() => document.activeElement?.getAttribute('data-twice') ?? document.activeElement?.getAttribute('role'))
  const leave = {}
  for (const name of ['leaveTabs', 'leaveSegmented', 'leaveRadio', 'leaveChips', 'leaveBar']) {
    await scene(name); await d.focus('[data-twice="after"]'); const seen = []
    for (let n = 0; n < 6 && seen.at(-1) !== 'before'; n += 1) { await d.press('Shift+Tab'); await d.settle(); seen.push(await whereNow()) }
    leave[name] = seen.join(' → ')
  }
  for (const name of ['stopTabs', 'stopSegmented', 'stopRadio', 'stopChips']) { await scene(name); await d.focus('[data-twice="before"]'); await d.press('Tab'); await d.settle(); leave[name] = await whereNow() }
  check('F-roving-leave', 'contract', '分頁、分段控件、單選組、標籤組裡放輸入框,一直按 Shift+Tab → 後面的輸入框、選中的那一顆、前面的輸入框各停一次,走得出去;分頁內容裡放產品自己的工具列也走得出去;產品在群組的 onFocus 擋掉預設 → 照 Radix 停在整組容器,不送進去',
    ['leaveTabs', 'leaveSegmented', 'leaveRadio', 'leaveChips'].every((name) => leave[name] === 'other → board → note → before') && leave.leaveBar === 'board → bar → panel → tab → before' &&
    leave.stopTabs === 'tablist' && leave.stopSegmented === 'radiogroup' && leave.stopRadio === 'radiogroup' && leave.stopChips === 'toolbar', leave)
  })

  await part(async () => {
  // ── S-group-unmatched(選項的 group 對不到分組;select-menu.spec.md「分組(group)」)──
  await scene('groupUnmatched')
  await d.click('[data-group-open]'); await waitSel('[cmdk-list]', '選單沒開')
  const listed = await page.evaluate(() => ({ rows: [...document.querySelectorAll('[cmdk-item]')].map((el) => el.textContent.trim()), headings: [...document.querySelectorAll('[cmdk-group-heading]')].map((el) => el.textContent.trim()).filter(Boolean) }))
  await page.getByRole('button', { name: '全選', exact: true }).click(); await d.settle()
  const picked = await page.textContent('[data-group-value]')
  await d.press('Escape')
  check('S-group-unmatched', 'contract', '選項的 group 對不到任何分組 → 照樣列出來、排在最前、沒有標題;按「全選」選到的就是看得到的那幾個',
    listed.rows.join() === '台北辦公室,東京辦公室' && listed.headings.join() === '海外' && picked === 'taipei,tokyo', { listed, picked })

  // ── S-deselect-keeps-disabled(取消全選不碰停用的;select-menu.spec.md「架構」)──
  await scene('deselect')
  await d.click('[data-deselect-open]'); await waitSel('[cmdk-list]', '選單沒開')
  const chosen = () => page.textContent('[data-deselect-value]')
  await page.getByRole('button', { name: '全選', exact: true }).click(); await d.settle()
  const allPicked = await chosen()
  await page.getByRole('button', { name: '取消全選', exact: true }).click(); await d.settle()
  const kept = await chosen()
  const back = await page.getByRole('button', { name: '全選', exact: true }).count()
  await d.press('Escape')
  check('S-deselect-keeps-disabled', 'contract', '多選按「全選」再按「取消全選」→ 停用而已選的一直都在、停用沒選的不會選到,鈕變回「全選」',
    allPicked === 'owner,design,sales' && kept === 'owner' && back === 1, { allPicked, kept, back })
  })

  await part(STYLED, async () => {
  // ── S-tag-renderer-modes / S-date-ref-modes(四種模式同一份內容;field-controls.spec.md「共享 contract」(a)、date-picker.spec.md「元件封裝慣例例外說明」)──
  await scene('modes')
  const tagModes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-tags]')].map((box) => [box.dataset.tags, [...box.querySelectorAll('[data-custom-tag]')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map((el) => [el.textContent.trim(), el.dataset.tagMode, el.dataset.removable].join(':'))])))
  const tagsOf = (mode, removable) => ['重要', '外部'].map((label) => `${label}:${mode}:${removable}`).join()
  check('S-tag-renderer-modes', 'contract', 'Combobox 傳了 tagRenderer → 可編輯 / 唯讀 / 停用 / 純顯示(含帶圖示的)都是自訂的標籤,拿得到當下的 mode;只有可編輯收得到 onRemove',
    tagModes.edit?.join() === tagsOf('edit', true) && ['readonly', 'disabled', 'view'].every((m) => tagModes[m]?.join() === tagsOf(m, false)) && tagModes.viewIcon?.join() === tagsOf('view', false), tagModes)
  const dates = await page.evaluate(() => { const refs = window.__dateRefs(); return Object.fromEntries(Object.keys(refs).map((key) => { const el = document.querySelector(`[data-testid="due-${key}"]`); return [key, { ref: refs[key], found: !!el, marginTop: el ? getComputedStyle(el).marginTop : null }] })) })
  check('S-date-ref-modes', 'contract', 'DatePicker 的 ref / data-testid / style 在可編輯、唯讀、停用、帶圖示的純顯示都落在欄位最外層同一個元素(純文字顯示沒有外框,不接 —— 規格寫明的例外)',
    ['edit', 'readonly', 'disabled', 'viewIcon'].every((key) => dates[key]?.ref === `due-${key}` && dates[key].found && dates[key].marginTop === '7px'), dates)
  })

  await part(async () => {
  await scene('breadcrumbFragment')
  const trailText = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-trail]')].map((t) => [t.dataset.trail, [...t.querySelectorAll('li:not([role="presentation"])')].map((li) => li.textContent.trim() || '⋯')])))
  // 項目整段消失時連 ⋯ 都沒有 → 選單讀成空的、這一列紅(不是量具失效)
  if (await page.$('[data-trail="long"] button')) {
    await d.click('[data-trail="long"] button')
    await waitSel('[role="menuitem"]', '麵包屑的 ⋯ 選單沒開')
  }
  const crumbMenu = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((m) => `${m.tagName}:${m.textContent.trim()}:${m.getAttribute('href')}`))
  await d.press('Escape')
  check('S-breadcrumb-fragment', 'contract', '麵包屑的項目用 Fragment 包(map 出「項目 + 分隔」)→ 每一層都在;超過上限時中段收進 ⋯,選單裡每一項是連結',
    JSON.stringify(trailText) === '{"short":["首頁","專案","官網改版","電子報"],"long":["首頁","⋯","電子報"]}' && JSON.stringify(crumbMenu) === '["A:行銷:#行銷","A:專案:#專案","A:官網改版:#官網改版"]', { trailText, crumbMenu })

  })

  await part(async () => {
  await scene('breadcrumbCollapsed')
  // 換頁一律擋在最外面,只記「瀏覽器本來會怎麼做」:擋了沒有、去哪、開哪裡、有沒有按著 Ctrl。
  // 選單項替使用者按裡面那一顆時,那一下不往外傳(兩邊才各只跑一次),最外面聽不到 → 往裡走時先留著,讀的時候補記
  await page.evaluate(() => {
    const held = new Set(), note = (e) => { const a = e.target.closest?.('a[href]'); if (a) window.__crumbDid.push([e.defaultPrevented ? '擋掉' : '換頁', a.getAttribute('href'), a.target, e.ctrlKey ? 'Ctrl' : ''].join(' ').trim()) }
    window.__crumbDid = []
    window.addEventListener('click', (e) => held.add(e), true)
    window.addEventListener('click', (e) => { held.delete(e); note(e); e.preventDefault() })
    window.__crumbRead = () => { held.forEach(note); held.clear(); return window.__crumbDid.join('、') }
  })
  const crumbs = {}
  for (const [name, layers] of [['written', ['自己換頁', '新分頁', '路由', '沒有網址', '自己包的', '外面多一層', '純文字']], ['listed', ['有圖示', '自己的連結', '資料夾']]]) for (const label of layers) for (const ctrl of [false, true]) {
    const pressOf = (inMenu) => page.evaluate(([host, label, ctrl, inMenu]) => {
      const deepest = (root) => [...root.querySelectorAll('*')].filter((el) => !el.closest('[role="tooltip"]') && el.textContent.trim() === label).at(-1)
      const el = deepest(inMenu ? document.querySelector('[role="menu"]') : document.querySelector(host))
      if (!el) return null
      const row = inMenu ? el.closest('[role="menuitem"]') : el.closest('a, [data-bc-role] > *'), kind = row.getAttribute('data-kind'), off = row.getAttribute('aria-disabled') === 'true'
      window.__crumbDid = []
      if (!off) row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, ctrlKey: ctrl }))
      return { did: window.__crumbRead(), kind, icon: row.querySelectorAll('svg').length, off, ref: window.__crumbRef }
    }, [`[data-crumbs="${name}-${inMenu ? 'folded' : 'open'}"]`, label, ctrl, inMenu])
    const open = await pressOf(false)
    await page.evaluate(() => { window.__crumbRef = null }) // 展開的那一份早就填過;清掉才看得出收起的有沒有接上
    await d.click(`[data-crumbs="${name}-folded"] button`)
    await waitSel('[role="menuitem"]', '麵包屑的 ⋯ 選單沒開')
    const folded = await pressOf(true)
    await d.settle()
    const left = await page.evaluate(() => !!document.querySelector('[role="menu"]'))
    if (left) await d.press('Escape')
    const same = open && folded && open.did === folded.did && open.kind === folded.kind && open.icon === folded.icon && !folded.off && !left && folded.ref === (name === 'written' ? '自己換頁' : null)
    crumbs[`${label}${ctrl ? '+Ctrl' : ''}`] = same ? '一樣' : { open, folded, left }
  }
  needs(Object.keys(crumbs).length === 20, 'breadcrumbCollapsed:層數不對', crumbs)
  check('S-breadcrumb-collapsed', 'contract', '收進 ⋯ 的每一層點下去跟展開時做一樣的事(onClick、擋換頁、新分頁、Ctrl、data-*、圖示、ref),選單收起;點不了的純文字層也收起、沒有別的事',
    Object.values(crumbs).every((v) => v === '一樣'), crumbs)
  })

  await part(async () => {
  // ── K-cmdb(⌘B 只歸可收合、而且不在 modal 背景的側欄;sidebar.spec.md「持久化與快捷鍵」;產品 canary 回報 C13)──
  // 每一下前在 window 掛一個**最後註冊**的監聽(晚於兩個 SidebarProvider)→ 讀得到它們處理完的 defaultPrevented;cookie 量「寫了沒」(harness 的 document.cookie 換成記錄器)
  await scene('cmdb')
  // 「背景頁側欄沒切」量的是按之前 / 之後同一個狀態(pageBefore → page),不是「按完是 expanded」:前一列若把它切成收起,
  // 這一列再切一次剛好回到 expanded,只看終值會漏掉這一次切換(2026-12-02,0.1.0-beta.158 CI 突變那一趟就是這樣)
  // 對照:對話框關著、焦點在頁面上 → ⌘B 切頁面側欄、寫 cookie、攔下(證明三個量具都看得到);再按一下展開回來
  await d.focus('[data-open]')
  const ctrlCmdb = await cmdbPress()
  const ctrlBack = await cmdbPress()
  check('CTRL-cmdb', 'control', '對照:對話框關著、焦點在頁面上按 ⌘B → 頁面側欄收起、寫 sidebar_state、攔下(defaultPrevented);再按一下展開(量具看得到切換 / cookie / 攔截)',
    ctrlCmdb.page === 'collapsed' && ctrlCmdb.prevented === true && ctrlCmdb.cookie.length === 1 && ctrlBack.page === 'expanded', { ctrlCmdb, ctrlBack })
  await d.focus('[data-open]')
  await d.press('Enter')
  await waitSel(`${DIALOG}[data-state="open"]`, '工作區設定對話框沒開')
  await d.focus('[data-cmdb="dialog"] [data-sidebar="menu-button"]')
  const inDialog = await cmdbPress()
  check('K-cmdb-modal', 'contract', '「工作區設定」對話框開著、焦點在裡面不可收合的設定導覽上按 ⌘B → 背景頁的側欄不切換、不寫 sidebar_state、沒有人攔下(不可收合的不攔;背景頁的被 modal 藏起來、不接)',
    pageUntouched(inDialog) && inDialog.prevented === false && inDialog.cookie.length === 0 && !lost(inDialog.active), inDialog)
  const noneCookie = await page.evaluate(() => {
    window.__cookieWrites = []
    window.__dialogSidebar.setOpen(false)
    return window.__cookieWrites.filter((w) => w.startsWith('sidebar_state='))
  })
  check('K-cmdb-none-cookie', 'contract', '不可收合的側欄(collapsible="none")經 useSidebar().setOpen 開關 → 不寫全站共用的 sidebar_state cookie(修前照寫,蓋掉同頁可收合那一份的紀錄)',
    noneCookie.length === 0, { noneCookie })
  await closeOverlay()
  // 同一個對話框改放對話框的左導覽(Provider 只給列 context、沒有 <Sidebar>;BL-002)
  await page.evaluate(() => window.__openRowOnly())
  await waitSel(`${DIALOG}[data-state="open"] [data-cmdb="dialog-rowonly"]`, '左導覽的對話框沒開')
  await d.focus('[data-cmdb="dialog-rowonly"] [data-sidebar="menu-button"]')
  const inRowOnly = await cmdbPress()
  check('K-cmdb-rowonly', 'contract', '對話框的左導覽(SidebarProvider 只給列 context、沒有 <Sidebar>)、焦點在列上按 ⌘B → 背景頁的側欄不切換、不寫 sidebar_state、沒有人攔下(沒有側欄可切的 Provider 不攔;overlay-surface.spec.md「左導覽 + 右內容」、BL-002)',
    pageUntouched(inRowOnly) && inRowOnly.prevented === false && inRowOnly.cookie.length === 0 && !lost(inRowOnly.active), inRowOnly)
  const rowOnlyCookie = await page.evaluate(() => {
    window.__cookieWrites = []
    window.__rowOnlySidebar.setOpen(false)
    return window.__cookieWrites.filter((w) => w.startsWith('sidebar_state='))
  })
  check('K-cmdb-rowonly-cookie', 'contract', '沒有 <Sidebar> 登記的 Provider(對話框的左導覽)經 useSidebar().setOpen 開關 → 不寫全站共用的 sidebar_state cookie(修前照寫,蓋掉 app 側欄的收合紀錄)',
    rowOnlyCookie.length === 0, { rowOnlyCookie })
  await closeOverlay()
  })

  await part(async () => {
  // ── K-cmdb-live / K-cmddot* / F-aside* ──(⌘. 也用「最後註冊的監聽」讀 defaultPrevented,同 cmdbPress)
  await scene('appShell')
  await d.focus('[data-open]')
  const dotOpen = await dotPress()
  const dotClose = await dotPress()
  check('CTRL-cmddot', 'control', '對照:沒有浮層、焦點在頁面上按 ⌘. → 右側面板開,再按 → 關,兩下都攔下;焦點一直在原本那顆鈕(不在面板裡不搬)',
    !dotOpen.before && dotOpen.after && dotOpen.prevented === true && !dotClose.after && dotClose.active === 'BUTTON:結束 Sprint 42', { dotOpen, dotClose })
  await d.press('Enter')
  await waitSel(`${DIALOG}[data-state="open"]`, '結束 Sprint 確認框沒開')
  await d.focus('[data-in-dialog]')
  needs(await page.evaluate(() => !document.querySelector('[data-cmdb="page"]').closest('[aria-hidden="true"]')), '側欄外殼被標了 aria-hidden —— live 區的情境沒造出來', {})
  const liveB = await cmdbPress()
  check('K-cmdb-live', 'contract', '頁面有 aria-live 區、確認框開著按 ⌘B → 背景頁側欄不切換、不寫 sidebar_state、沒有人攔下',
    pageUntouched(liveB) && liveB.prevented === false && liveB.cookie.length === 0, liveB)
  const modalDot = await dotPress()
  check('K-cmddot-modal', 'contract', '確認框開著按 ⌘. → 背景頁右側面板不開關、沒有人攔下', modalDot.before === modalDot.after && modalDot.prevented === false, modalDot)
  })

  await part(STYLED, async () => {
  // ── CTRL-scene-swap ──(量具自己:量的是換上新場景的那一刻上一個對話框還在不在,不量焦點去哪 —— 那是產品的事)
  await scene('appShell')
  await d.focus('[data-open]'); await d.press('Enter')
  await waitSel(`${DIALOG}[data-state="open"]`, '結束 Sprint 確認框沒開')
  const slow = await page.addStyleTag({ content: `${DIALOG}[data-state="closed"] { animation-duration: 1200ms !important; transition-duration: 1200ms !important }` })
  await page.evaluate((sel) => {
    const swap = window.__swap = { closingAt: null, swappedAt: null, left: null }
    const real = window.__scene
    window.__scene = (name) => { window.__scene = real; swap.swappedAt = performance.now(); swap.left = document.querySelector(sel)?.dataset.state ?? null; return real(name) }
    new MutationObserver((_, watch) => { if (document.querySelector(`${sel}[data-state="closed"]`)) { swap.closingAt = performance.now(); watch.disconnect() } })
      .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
  }, DIALOG)
  await scene('menuLayers')
  const swap = await page.evaluate(() => window.__swap)
  await slow.evaluate((el) => el.remove())
  needs(swap.closingAt !== null && swap.swappedAt !== null, '對話框沒有「正在收」那一段,或沒換場景 —— 收得慢的情境沒造出來', swap)
  check('CTRL-scene-swap', 'control', '對照(量具自己):上一個場景的對話框放慢到 1.2 秒才收完 → 換上新場景時它已經從頁面拿掉', swap.left === null, swap)
  })

  await part(async () => {
  await scene('appShell')
  await d.click('[data-popover-open]'); await waitSel('#scene-popover[data-state="open"]', '篩選浮層沒開')
  await d.focus('[data-in-popover]')
  const popoverDot = await dotPress()
  check('K-cmddot-popover', 'contract', '非 modal 的 Popover 開著、焦點在裡面按 ⌘. → 右側面板照常打開', !popoverDot.before && popoverDot.after && popoverDot.prevented === true, popoverDot)
  await d.press('Escape')
  // F-aside-return:三種收法,每次都從「開啟 ENG-1038 詳情」用鍵盤打開
  })

  await part(async () => {
  await scene('appShell')
  await openAside(); await d.focus(ASIDE_CLOSE); await d.press('Enter')
  const byEnter = await asideEnd()
  await openAside(); await d.focus('[data-in-aside]'); await d.press('Control+.')
  const byShortcut = await asideEnd()
  await openAside(); await d.click(ASIDE_CLOSE)
  const byMouse = await asideEnd()
  const fromLayer = async (opener, inside) => {
    await d.click(opener); await waitSel('#scene-popover[data-state="open"]', `${opener} 的浮層沒開`)
    await d.focus(inside); await d.press('Enter'); await waitSel(ASIDE_CLOSE, '從浮層打開的右側面板沒開')
    await d.settle(); await d.focus(ASIDE_CLOSE); await d.press('Enter')
    return asideEnd()
  }
  const fromPopover = await fromLayer('[data-popover-open]', '[data-aside-in-popover]'), fromAnchored = await fromLayer('[data-due-open]', '[data-aside-in-due]'), fromKept = await fromLayer('[data-kept-open]', '[data-aside-in-kept]')
  await d.press('Escape')
  const OPENER = 'BUTTON:開啟 ENG-1038 詳情'
  check('F-aside-return', 'contract', '右側面板從「開啟 ENG-1038 詳情」打開 → × 按 Enter / 面板裡按 ⌘. / 滑鼠點 × 收起 → 焦點都回那顆鈕,滑鼠那次不畫鍵盤框(修前掉到 body);從「篩選」浮層裡的按鈕打開(浮層同一下關掉)→ 回「篩選」;那個浮層沒有觸發鈕、是產品自己打開的 → 回打開它的「即將到期」;浮層設成點外面不收、還開著 → 回浮層裡那一顆',
    [byEnter, byShortcut, byMouse].every((r) => r.active === OPENER) && !byMouse.ring && fromPopover.active === 'BUTTON:篩選' && fromAnchored.active === 'BUTTON:即將到期' && fromKept.active === 'BUTTON:看 ENG-1060', { byEnter, byShortcut, byMouse, fromPopover, fromAnchored, fromKept })
  await openAside(); await page.evaluate(() => window.__removeAsideOpener()); await d.settle()
  await d.focus(ASIDE_CLOSE); await d.press('Enter')
  const openerGone = await asideEnd()
  check('F-aside-fallback', 'contract', '打開右側面板的那顆鈕已不在 → 收起後焦點到 #app-shell-main(修前掉到 body)', openerGone.id === 'app-shell-main', openerGone)
  })

  await part(async () => {
  // ── F-decision-short ──(量長相,注入同一棵樹的 DS 樣式)
  const decisionStyle = await page.addStyleTag({ content: STYLE })
  await scene('decision')
  const measureCard = () => page.evaluate(() => {
    const card = document.querySelector('[data-decision]')
    const panel = card.closest('[role="complementary"]').getBoundingClientRect()
    const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom } }
    const viewport = card.querySelector('[data-radix-scroll-area-viewport]')
    const options = [...card.querySelectorAll('[class~="group/agent-option"]')]
    const height = card.offsetHeight
    const limit = card.style.maxHeight // 上限寫在卡片上(agent-decision-card-bounds.ts)
    card.style.maxHeight = 'none'
    const natural = card.offsetHeight
    card.style.maxHeight = limit
    viewport.scrollTop = viewport.scrollHeight
    const last = box(options.at(-1)), area = box(viewport)
    viewport.scrollTop = 0
    return { panel: { top: panel.top, bottom: panel.bottom }, height, natural, scrolls: viewport.scrollHeight - viewport.clientHeight,
      dismiss: box(card.querySelector('button[aria-label="取消"]')), submit: box([...card.querySelectorAll('button')].at(-1)), last, area }
  })
  const roomy = await measureCard()
  await page.setViewportSize({ width: VIEWPORT.width, height: 360 }); await d.settle()
  const short = await measureCard()
  await page.setViewportSize(VIEWPORT); await d.settle()
  await decisionStyle.evaluate((el) => el.remove())
  needs(short.natural > short.panel.bottom - short.panel.top, '決策卡在 360 高放得下 —— 矮視窗的情境沒造出來', short)
  const within = (inner, outer) => inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5
  check('F-decision-short', 'contract', '決策卡比面板高(視窗高 360)→ × 與送出鈕在面板裡、選項區捲到底看得到最後一格;放得下時(高 800)高度與不設上限時相同、不捲(修前題目與 × 切在畫面外)',
    within(short.dismiss, short.panel) && within(short.submit, short.panel) && short.scrolls > 0 && within(short.last, short.area)
    && roomy.height === roomy.natural && roomy.scrolls <= 0, { roomy, short })
  })

  await part(STYLED, async () => {
  // ── L-menu-*(從 Menu 裡打開的浮層只開一份;AppShell 範例 LayersInsideMenu 本身)──
  const inside = await walkMenuLayers('menuLayers', 390)
  const title = (what, field) => `390 寬、Menu 變浮層時從裡面打開${what}:只有 1 份、不在 aria-hidden 裡、焦點在裡面${field ? '、打得了字' : ''};Esc 只關它,焦點回 Menu 裡那顆按鈕`
  check('L-menu-dialog', 'contract', title('Dialog', true), inside.dialog.ok, inside.dialog)
  check('L-menu-sheet', 'contract', title('Sheet', true), inside.sheet.ok, inside.sheet)
  check('L-menu-viewer', 'contract', title('FileViewer', false), inside.viewer.ok, inside.viewer)
  check('L-menu-popover', 'contract', title('Popover', true), inside.popover.ok, inside.popover)
  const beside = await walkMenuLayers('menuLayers', 1280)
  check('CTRL-menu-side', 'control', '對照:1280 寬側欄並排(內容只畫一份)→ 同樣四種、同樣的判定全部成立', Object.values(beside).every((r) => r.ok), beside)
  const outside = await walkMenuLayers('menuLayersOutside', 390)
  check('CTRL-menu-outside', 'control', '對照:390 寬,三種蓋住整頁的浮層寫在側欄外、Popover 不受控 → 同樣的判定全部成立', Object.values(outside).every((r) => r.ok), outside)
  })

  await part(async () => {
  // ── K-cmddot-none ──(同一個 AppShell 換頁;換過去之後再按一下要照常打開 = 快捷鍵真的有送到)
  await scene('appShellPages')
  await d.focus('[data-next-page]')
  const noAside = await dotPress()
  await d.press('Enter')
  const nextPage = await asideShown()
  const thenDot = await dotPress()
  check('K-cmddot-none', 'contract', '沒有右側面板的頁按 ⌘. → 沒有人攔下;換到有面板的頁,面板不會自己打開,再按 ⌘. 才打開',
    noAside.prevented === false && !nextPage && thenDot.after && thenDot.prevented === true, { noAside, nextPage, thenDot })
  })

  await part(STYLED, async () => {
  // ── K-cmddot-menu ──(窄到側欄變浮層;焦點在浮層裡,按兩下 = 開、關)
  const menuDot = await atWidth(390, async () => {
    await scene('appShell'); await openMenu()
    await d.focus(`${MENU} [data-sidebar="menu-button"]`)
    return [await dotPress(), await dotPress()]
  })
  check('K-cmddot-menu', 'contract', '390 寬、側欄叫成 Menu 浮層、焦點在裡面按 ⌘. → 右側面板照常開、再按照常關,兩下都攔下(與 ⌘B 同一個例外)',
    menuDot.every((r) => r.before !== r.after && r.prevented === true), menuDot)
  })

  await part(STYLED, async () => {
  // ── L-menu-widen(開著的時候換成另一份畫)──
  const widened = await atWidth(390, async () => {
    await scene('menuLayers')
    await openMenu(); await d.click(entry(MENU, MENU_LAYERS.dialog[0]))
    const before = await layerState()
    await page.evaluate(() => {
      const count = () => [...document.querySelectorAll('[role="dialog"][data-state="open"]')].filter((el) => !el.hasAttribute('data-menu-overlay')).length
      window.__layerPeak = count()
      window.__layerWatch = new MutationObserver(() => { window.__layerPeak = Math.max(window.__layerPeak, count()) })
      window.__layerWatch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
    })
    await page.setViewportSize({ width: 1280, height: 844 })
    await page.waitForFunction(() => !document.querySelector('[data-menu-overlay]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('放寬到 1280 之後 Menu 浮層沒收起') })
    await d.settle(); await d.focusStable()
    const peak = await page.evaluate(() => { window.__layerWatch.disconnect(); return window.__layerPeak })
    const after = await layerState()
    await d.press('Escape')
    const closed = await layerState()
    await clearLayers()
    return { before, peak, after, closed }
  })
  check('L-menu-widen', 'contract', 'Menu 浮層裡開著 Dialog 時放寬到並排:對話框一直開著、過程中同時開著的不超過 1 份、換手後讀得到、焦點在裡面;Esc 關得掉',
    readable(widened.before) && widened.peak === 1 && readable(widened.after) && widened.closed.copies === 0, widened)
  })

  await part(STYLED, async () => {
  // ── L-rail-popover(蓋住之前就開著的,照舊自己收)──
  const rail = await atWidth(390, async () => {
    await scene('menuLayersOutside')
    await d.click(entry(RAIL, MENU_LAYERS.popover[0]))
    const opened = await layerState()
    // 輸入框裡的 ⌘B 是文字編輯的,側欄不接(sidebar.spec.md「快捷鍵不衝突」)→ 先把焦點放到浮層本身,同點一下它的空白處
    await d.focus('[role="dialog"][data-state="open"]'); await d.press('Control+b')
    await waitSel(MENU, '細列上開著 Popover 時按 ⌘B,Menu 浮層沒開')
    const covered = await layerState()
    await d.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-menu-overlay]'), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('Menu 浮層收不掉') })
    await d.settle(); await d.focusStable()
    const back = await layerState()
    await clearLayers()
    return { opened, covered, back }
  })
  check('L-rail-popover', 'contract', '細列上開著自己記開關的 Popover 時按 ⌘B 叫出 Menu 浮層 → Popover 收起;Menu 收回細列後不再冒出來',
    readable(rail.opened) && rail.covered.copies === 0 && rail.back.copies === 0, rail)
  })

  await part(STYLED, async () => {
  // ── L-menu-viewer-coexist(檢視器在 Portal 以外、跟著 open 走的行為也只做一次)──
  const coexist = await atWidth(390, async () => {
    await scene('menuViewerCoexist')
    await openMenu(); await d.click(entry(MENU, '最近的附件'))
    const opened = await layerState()
    await clearLayers()
    return { opened }
  })
  check('L-menu-viewer-coexist', 'contract', 'Menu 浮層裡開出「旁邊留一區照常可用」的 FileViewer:檢視器自己不被設成 inert、焦點在裡面', readable(coexist.opened), coexist)
  })

  await part(async () => {
  // ── F-unfavorite-*(Sidebar「混合內容」範例本身)──
  await scene('mixedContent')
  const unfavorite = async (label) => {
    const row = `[data-sidebar="menu-item"]:has([data-sidebar="menu-button"]:has-text("${label}"))`
    await d.focus(`${row} button[aria-label="更多動作"]`); await d.press('Enter')
    await waitSel('[role="menuitem"]:has-text("取消收藏")', `「${label}」的 ⋯ 選單沒開`)
    await d.press('Enter'); await d.focusStable()
    needs(await page.locator(row).count() === 0, `「${label}」沒有被拿掉`, {})
    return page.evaluate(() => ({ active: window.__describe(document.activeElement), current: document.querySelector('[data-sidebar="menu-button"][aria-current]')?.textContent?.trim() ?? null,
      title: document.querySelector('h1')?.textContent?.trim() ?? null, main: document.querySelectorAll('[data-data-table-outer]').length }))
  }
  await d.click('[data-sidebar="menu-button"]:has-text("支付失敗通知")')
  const unfav = [await unfavorite('支付失敗通知'), await unfavorite('結帳流程改版'), await unfavorite('對帳批次')]
  check('F-unfavorite-page', 'contract', '「混合內容」取消收藏目前頁面(最後一項)→ 換到上一項;拿掉別項 → 頁面不動;清空 → Inbox;每一步標頭 = 選中項、主區有表格(修前整頁空白)',
    unfav.map((r) => r.title).join() === '對帳批次,對帳批次,Inbox' && unfav.every((r) => r.current === r.title && r.main > 0), unfav)
  check('F-unfavorite-focus', 'contract', '「混合內容」取消收藏 → 焦點到上一列 / 下一列 / 清空時 Inbox(修前掉到 body)',
    unfav.map((r) => r.active).join() === 'BUTTON:對帳批次,BUTTON:對帳批次,BUTTON:Inbox, 12 unread', unfav)

  // ── F-rename(AgentPanel 改名對話框走 useFormValidation)──
  const RENAME_BTN = '[data-history-row-actions] button[aria-label="改名"]'
  const openRename = async () => {
    // 上一段量完若改名對話框還開著(修改前 / 突變:取消那一下落空、Esc 沒關掉)—— 那是上一段的量測結果,已經記下;
    // 這裡只是收拾場地(Esc 最多 4 下),收不掉才是儀器失效。不收拾的話 modal 留下的 body pointer-events:none 讓下一段按不到任何東西
    for (let i = 0; i < 4 && (await snap('rename')).renameOpen; i += 1) await d.press('Escape')
    if ((await snap('rename')).renameOpen) throw new InstrumentError('上一段的改名對話框收不掉')
    await scene('rename')
    await waitSel(RENAME_BTN, '歷史浮層沒開 / 找不到「改名」')
    await page.click(RENAME_BTN); await d.settle(); await d.focusStable()
    await page.waitForFunction(() => window.__snap('rename').renameOpen, null, { timeout: WAIT_CAP_MS })
      .catch(() => { throw new InstrumentError('改名對話框沒開') })
    await d.settle(); await d.focusStable()
  }
  // `:text-is` 比對的是「最小的那個含字元素」(按鈕裡的 span),要用 has-text 才選得到按鈕本身;此刻頁面上只有改名對話框有這兩顆字
  const renameFooter = (label) => `[role="dialog"] button:has-text("${label}")`
  // (a) 改過名稱:第一下 Esc 回復、對話框不關;第二下才關;焦點不落 body
  await openRename()
  await page.keyboard.press('End'); await d.type('(急)')
  const typed = await snap('rename')
  steps = await escapeUntilClosed('rename', 4, 'renameOpen')
  const escOk = typed.value === '發布公告草稿(急)' && steps.length === 2 && steps[0].renameOpen && steps[0].value === '發布公告草稿' && !steps[1].renameOpen && neverBody(steps)
  // (b) 清空後直接用滑鼠按「取消」→ 這一下落在取消鈕上、對話框關閉(修前離開時錯誤長出來把 footer 推走,這一下落空)
  await openRename()
  await d.clearFocused()
  await page.click(renameFooter('取消')); await d.settle(); await d.focusStable()
  const cancelled = await snap('rename')
  const cancelOk = !cancelled.renameOpen && cancelled.calls === 0 && cancelled.title === '發布公告草稿'
  // (c)「儲存」何時可按(form-validation.spec.md「Submit Button 狀態」第二列更新 + 第三列需要填的欄位只有一個;2026-11-17 起):
  //     打開沒改 → 停用;清空 → 停用、焦點在欄位裡不報錯;打上新名字 → 可按,按了改名並關閉(兩面:空白停用、有字可按)
  await openRename()
  const pristine = await snap('rename')
  await d.clearFocused()
  const emptied = await snap('rename')
  await d.type('季度回顧')
  const filled = await snap('rename')
  // 按不了(突變:有字也停用)就不按 —— Playwright 會一直等它變可按到逾時;不按 = 對話框還開著、沒改名,這一格照樣紅
  if (filled.saveNativeDisabled === false) { await page.click(renameFooter('儲存')); await d.settle(); await d.focusStable() }
  const saved = await snap('rename')
  const saveOk = pristine.saveNativeDisabled === true && emptied.error === null && emptied.saveNativeDisabled === true
    && filled.saveNativeDisabled === false && !saved.renameOpen && saved.calls === 1 && saved.title === '季度回顧'
  check('F-rename', 'contract', 'AgentPanel 改名對話框:改過名稱第一下 Esc 回復、第二下才關;清空後直接用滑鼠按「取消」→ 關(這一下沒落空);「儲存」打開沒改停用、清空停用(焦點在欄位裡不報錯)、打上新名字可按,按了改名並關閉',
    escOk && cancelOk && saveOk, { typed, steps, cancelled, pristine, emptied, filled, saved })

  return out
  })


  const unknown = [...(only ?? [])].filter((row) => !seen.has(row))
  if (unknown.length) throw new InstrumentError(`沒有任何一段量這幾列:${unknown.join(' / ')}`)
  return { checks: out, rows: seen, parts }
}
/** 有哪些段、每一段量哪幾列;一段都不走,不碰頁面 */
const { parts: PARTS } = await runChecks({}, null, () => false)

/** B-overflow / F-look 量長相用的樣式:同一棵樹(SOURCE_ROOT)的 DS 樣式用 tailwindcss 原始碼編出來(突變只動 .tsx 的邏輯,不動 class,所以整趟共用一份) */
const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
const VIEWPORT = { width: 1100, height: 800 }

const bundle = (mutate, depEnv) => bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'escape-and-focus-contract-harness.tsx', mutate, depEnv })

async function walk(page, code, only, claim) {
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene="ctrl"]')
  try {
    const walked = await runChecks(page, only, claim)
    if (pageErrors.length) throw new InstrumentError(`頁面例外:${pageErrors.join(' | ')}`)
    return walked
  } finally {
    dispose()
  }
}

async function runVariant(page, label, mutate, depEnv, only = null) {
  const code = await bundle(mutate, depEnv)
  mutate?.assertApplied?.()
  const { checks } = await walk(page, code, only)
  return { label, checks }
}

/**
 * 完整判定那一趟(判定模式;selftest 的基準與依賴環境的乾淨基準):每條 lane 掛同一份原始碼,照順序走,別條已經領走的段跳過(段與段互不相依,突變那幾趟本來就只挑幾段走)。判的列與判準跟一條走到底相同,
 * 合回來照段的順序報;任何一列沒有人量到 = 儀器失效。
 * 為什麼:一條走到底在 CI 從 455 秒(2026-12-23)長到超過 600 秒,撞到範圍內最新依賴那條 lane 的每支上限,兩格都被砍(run 51565263133)。
 * 突變也能這樣走(mutate、only = 它要量的列):這一片最久的那幾個用,見 sharedCount。
 */
async function runWhole(pages, label, depEnv, mutate = null, only = null) {
  const code = await bundle(mutate, depEnv)
  mutate?.assertApplied?.()
  const taken = new Set()
  let failure = null
  const claim = (no) => !failure && !taken.has(no) && Boolean(taken.add(no))
  const lanes = (await Promise.allSettled(pages.map((page) => walk(page, code, only, claim).catch((error) => { failure ??= error; throw error })))).map((r) => r.value)
  if (failure) throw failure
  const checks = lanes.flatMap((lane) => lane.checks).sort((a, b) => a.part - b.part)
  const missing = [...(only ?? lanes[0].rows)].filter((row) => !checks.some((c) => c.id === row))
  if (missing.length) throw new InstrumentError(`分給 ${pages.length} 條 lane 之後,沒有人量到 ${missing.join(' / ')}`)
  return { label, checks }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(20)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ escape-and-focus 契約:${red.length} 條不符(${red.join(' / ')})—— SSOT keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」「按了之後自己變停用」「關了之後焦點去哪」`

let browser
const laneBrowsers = []
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const page = await (await browser.newContext({ viewport: VIEWPORT })).newPage()
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  /** 第一條 lane 沿用上面那個分頁,其餘各開一個瀏覽器 */
  const openLanes = async (count) => {
    const pages = [page]
    while (pages.length < count) {
      const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
      laneBrowsers.push(b)
      pages.push(await (await b.newContext({ viewport: VIEWPORT })).newPage())
    }
    return pages
  }
  if (!SELFTEST) {
    const result = await runWhole(await openLanes(LANES), `原始碼 = ${rootLabel}`)
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ escape-and-focus 契約:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    // 基準只在不分片或第 0 片跑(見 SHARD 的說明);其他片 contractIds = null,靜態覆蓋也由第 0 片驗
    let contractIds = null
    const withBaseline = !SHARD || SHARD.k === 0
    if (!withBaseline) console.log(`\n· 分片 ${SHARD.k}/${SHARD.n}:基準(一趟完整判定)與靜態覆蓋只在第 0 片跑;這一片每個突變那一趟量它與鄰居突變該紅的列加固定抽樣列,紅的列必須剛好等於 expectRed`)
    const covered = new Set()
    const picked = SHARD && shardOf(SHARD.n)
    const RUN = (ONLY ? MUTANTS.filter((m) => ONLY.includes(m.id)) : MUTANTS)
      .filter((m) => !picked || picked.get(m) === SHARD.k)
      // 久的先跑,免得最長的那一個留到最後、其他 lane 空等
      .sort((a, b) => secsOf(b) - secsOf(a))
    if (!RUN.length) throw new InstrumentError(`這一片沒有任何突變可跑(--shard=${SHARD ? `${SHARD.k}/${SHARD.n}` : '—'}${ONLY ? ` --only=${ONLY.join(',')}` : ''})—— 不得讀成通過`)
    if (ONLY && RUN.length !== ONLY.length) throw new InstrumentError(`--only 指名的突變不存在:${ONLY.filter((id) => !MUTANTS.some((m) => m.id === id)).join(', ')}`)
    // 在依賴環境裡做的突變(m.env)要配一趟「同環境、不突變」的乾淨基準:必須全綠,否則紅可能是環境本身造成的(這一片有用到哪個環境就跑哪個)
    const envs = [...new Set(RUN.map((m) => m.env).filter(Boolean))]
    // 要走全部段的(基準、依賴環境的乾淨基準)先跑,每一趟都由全部 lane 分著走;走完再各自領突變,照佇列的順序回報。
    // 基準兩次都卡在只用一條 lane:單獨先跑(run 51017998333)、跟突變排同一個佇列(2026-12-26 一趟長到 1,223 秒,帶基準的第 0–2 片因此最少 20.4 分,再多分幾片也不會短)。
    const whole = [
      ...(withBaseline ? [{ title: '現行原始碼(selftest 基準,必須全綠)' }] : []),
      ...envs.map((env) => ({ title: `乾淨基準(依賴環境:${env.title};現行原始碼、不突變 —— 必須全綠)`, env })),
    ]
    const queue = [
      ...whole,
      ...RUN.map((m) => ({ title: `突變 ${m.id}:${m.what}${m.env ? `(依賴環境:${m.env.title})` : ''}`, m, env: m.env })),
    ]
    const results = new Array(queue.length)
    // 每一趟開始、結束各印一行:結果要等全部走完才印,被時限砍掉時,少了這兩行就看不出停在哪一道
    const timed = async (name, run) => {
      const stamp = (word) => console.log(`· ${new Date().toISOString().slice(11, 19)} ${word} ${name}`)
      stamp('開始')
      const result = await run()
      stamp('結束')
      return result
    }
    // 排在最前面、最久的那幾個也由全部 lane 分著走(sharedCount)
    const shared = whole.length + sharedCount(RUN)
    const lanePages = await openLanes(LANES)
    for (const [i, { title, m, env }] of queue.slice(0, shared).entries()) {
      results[i] = await timed(m?.id ?? title, () => runWhole(lanePages, title, env, m && mutantFor(SOURCE_ROOT, m.file, m.apply), m && rowsFor(m))).catch((error) => {
        if (error instanceof InstrumentError) error.message = `${m ? `突變 ${m.id}` : title}:${error.message}`
        throw error
      })
    }
    let next = shared
    let laneFailure = null
    const settled = await Promise.allSettled(lanePages.map(async (lanePage) => {
      // 任一條 lane 儀器失效就不再領新的突變(整趟本來就不能算通過),其他 lane 把手上那一個跑完再收
      for (let i = next++; i < queue.length && !laneFailure; i = next++) {
        const { title, m, env } = queue[i]
        try {
          results[i] = await timed(m.id, () => runVariant(lanePage, title, mutantFor(SOURCE_ROOT, m.file, m.apply), env, rowsFor(m)))
        } catch (error) {
          // 儀器失效要說出是哪一個突變那一趟(lane 並行,結尾只印第一個失效;沒有 id 就無從判斷是突變弄壞了場景還是機器慢)
          if (error instanceof InstrumentError) error.message = `突變 ${m.id}:${error.message}`
          laneFailure ??= error
          throw error
        }
      }
    }))
    const rejected = settled.find((r) => r.status === 'rejected')
    if (rejected) throw rejected.reason
    for (const [i, { m, env }] of queue.entries()) {
      const result = results[i]
      report(result)
      if (!m) {
        const baseRed = redIds(result.checks)
        if (!env) contractIds = result.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
        if (baseRed.length) {
          console.log(verdictRedLine(baseRed))
          problems.push(env
            ? `依賴環境「${env.title}」的乾淨基準就紅(${baseRed.join(' / ')}):在這個環境裡做的突變,紅燈無法歸因`
            : `現行原始碼本身就紅(${baseRed.join(' / ')}),突變的紅燈無法歸因`)
        }
        continue
      }
      const red = redIds(result.checks)
      const want = [...m.expectRed].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    }
    // 靜態覆蓋:每一條契約列都要有突變宣告會讓它紅(分片時各片只看得到自己那幾個突變,動態覆蓋要所有片合起來才完整)
    if (contractIds) {
      const claimed = new Set(MUTANTS.flatMap((m) => m.expectRed))
      const unclaimed = contractIds.filter((id) => !claimed.has(id))
      if (unclaimed.length) problems.push(`契約列 ${unclaimed.join(' / ')} 不在任何突變的 expectRed —— 它的綠燈是零證據`)
    }
    if (ONLY) problems.push(`只跑了 --only 指名的 ${RUN.length} 個突變(除錯用):這一趟不算 selftest 通過`)
    else if (!SHARD) {
      const uncovered = contractIds.filter((id) => !covered.has(id))
      if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    }
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(SHARD
        ? `\n✓ selftest 第 ${SHARD.k + 1} / ${SHARD.n} 片:${RUN.length} 個根因突變各自剛好紅了該紅的列,對照列全程綠(${contractIds ? `全部 ${MUTANTS.length} 個突變的 expectRed 涵蓋契約 ${contractIds.length} 條` : '基準與契約覆蓋在第 0 片驗'};其餘片在 CI 同一個 matrix 的另一格跑)`
        : `\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    // 非預期例外:印出來並判紅,不往外丟 —— finally 的 closeBrowsersAtExit 可能結束行程,往外丟的例外會被吞掉(exit 0 = 假綠)
    console.error(error)
    process.exitCode = 1
  }
} finally {
  // 同時關、最多等 BROWSER_CLOSE_CAP_MS;關不掉就結束行程(--single-process 的 Chromium 常不理 Browser.close,
  // Playwright 每個瀏覽器等 30 秒才強制關 —— 以前依序關,收尾固定多等 60 / 90 秒;lib/launch-browser.mjs closeBrowsersAtExit)
  await closeBrowsersAtExit([...laneBrowsers, browser])
}
