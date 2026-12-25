# dropdown-menu.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 2026-12-12 前「選值就用 Select」的舊判斷標準

規則留在 `dropdown-menu.spec.md`「與 SelectMenu 的區別」。

SelectMenu 是**選值**(選完後值留在 field 裡),DropdownMenu 是**執行**(選完後觸發動作,選單關閉)。按鈕彈出的清單用哪一個,判準只住 `packages/design-system/src/components/Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」(勾了就生效、只有選單項 → DropdownMenu;另外要搜尋框或底部按鈕 → SelectMenu 型清單),dropdown-menu.spec.md不另立第二套。2026-12-12 前這裡另寫一句判斷標準「選完之後,畫面上是否需要保留選中狀態?」需要 → SelectMenu,與該段打架:分享名單的角色選擇器選完後觸發鈕顯示目前的角色,照該段仍是 DropdownMenu 的 RadioItem(`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「消費元件預設」頁面列表「列尾改權限」那一列;BL-451 user 2026-12-12「三題可以都照你建議」定甲 = 維持選單),依 BL-454(7) 改成指向。
心智模型:SelectMenu 的選單是 **field 的延伸**(使用者在「編輯欄位裡的值」,trigger 持續顯示當前值);DropdownMenu 的選單是**動作清單**(執行一次性動作後選單消失,畫面不留痕)。CheckboxItem / RadioItem 雖涉「選擇」,屬即時生效設定非選值(見「Item 類型」)。
**按鈕彈出的清單用 DropdownMenu、SelectMenu 還是面板**(含「＋ 新增…」「管理…」只能是最後的選單項、選單裡不放 `Button` / 輸入框、群組標題何時加):判準只住 `packages/design-system/src/components/Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」,dropdown-menu.spec.md不重述。

## 移除 `DropdownMenuShortcut` 的經過

規則留在 `dropdown-menu.spec.md`「結構」。

**`DropdownMenuShortcut` 已移除(2026-11-15)**:它是相容 shadcn 的 child(shadcn 的 `DropdownMenuShortcut` = `ml-auto` span,source:https://ui.shadcn.com/docs/components/dropdown-menu),在本 DS 的 MenuItem 裡進的是 label `<span>`(非 flex row)、`ml-auto` 不生效 —— 只會 inline 附加在 label 尾、不靠右,跟 prop 位置不等價。2026-11-15 前保留它的唯一理由是它已在 npm 發布、拿掉算破壞性變更;0.x 不做向後相容(user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」;政策 `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」),所以拿掉。升版對照:`<DropdownMenuItem>新增<DropdownMenuShortcut>⌘N</DropdownMenuShortcut></DropdownMenuItem>` → `<DropdownMenuItem shortcut="⌘N">新增</DropdownMenuItem>`。

## 最小寬度 180 的決定紀錄

規則留在 `dropdown-menu.spec.md`「浮層規格」。

| 最小寬度 | `max(180px, 觸發元件寬度)`——窄 trigger 時吃 180px 地板；`minWidth` prop **只能把下限往上拉**:有效下限 = `max(180px, 觸發元件寬度, minWidth)`,傳得比預設小照預設畫(2026-11-17 A95;規則住 `packages/design-system/ds-canonical/references/props-naming.md`「尺寸參數」第 8 條,跟表格三個工具面板同一套;之前是整個取代預設)。程式只有一個值:`dropdown-menu.tsx` 的 `DROPDOWN_MENU_MIN_WIDTH_PX`(主選單、子選單共用)。**決定紀錄(動作選單的 180)**:【AI 推導 2026-12-11,BL-380 L-21】180 查不到當初的決定紀錄(本 repo 最早出現在搬進 workspace 的 b7b34721,之前的歷史不在本 repo);本次值不動、不重新量。保留理由:動作選單常只有兩三個短動詞項目(「重新命名 / 刪除」),觸發點又常是 ⋯ 這種小鈕,沒有地板時選單會窄到跟觸發鈕差不多、列內的圖示 + 字 + 快捷鍵擠在一起。**跟選擇選單(SelectMenu 240)分開記、不共用常數**:兩者裝的東西不同(這裡是動作;SelectMenu 是挑值,常帶搜尋框與說明),改一個不該帶動另一個 —— SelectMenu 那一筆住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「視覺 vs 語意」 |

## 讀取中與空清單的舊寫法

規則留在 `dropdown-menu.spec.md`「邊界案例」。

- **Loading(async submenu / async items)**:DropdownMenu primitive 不獨立 own loading prop。async submenu 場景應由 consumer 在 `<DropdownMenuSub>` 內條件性渲 `<DropdownMenuItem disabled>` + spinner label(如「載入中...」);或 fetch options 前先 disable 整個 menu trigger。完整 loading body 替換 pattern 屬 SelectMenu scope,不在 DropdownMenu scope。

## 焦點段的修前紀錄

規則留在 `dropdown-menu.spec.md`「A11y 預設」。

**Focus**:預設非 modal —— 焦點不鎖在選單裡(`Tab` 會離開,見上)。開啟時焦點進選單:**鍵盤打開**(`Enter` / `Space` / `↓`)→ 第一項;**指標打開**(點觸發鈕)→ 選單本身、不反白任何一項,方向鍵按下去才從第一項開始(2026-12-10 BL-386 補寫;行為沒改,= Radix 預設,同 `packages/design-system/src/components/ContextMenu/context-menu.spec.md`「A11y 預設」)。依據:W3C APG 選單鈕(<https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/>,2026-12-10 讀)只規定鍵盤 ——「Enter: opens the menu and places focus on the first menu item.」,指標打開沒有寫(它的範例程式點擊也落第一項,範例不是規範);Radix Menu 原始碼(<https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx>,2026-12-10 讀)的 `onEntryFocus`「only focus first item when using keyboard」、`onMountAutoFocus`「when opening, explicitly focus the content area only」;本 DS 反白是**唯一的游標**、依來歷分流(下一句),指標打開就反白第一項 = 畫出一個使用者沒移動過的游標。閘:`scripts/gates/browser/context-menu-invariant.mjs` O(DropdownMenu 觸發鈕 ⋯:滑鼠點 → 選單本身、反白 0 項;`Enter` → 第一項)與 P / K(右鍵 / `Shift+F10` 同一組);關閉時 `Esc` / 選了項目 → 回觸發鈕,點外面 → 留在點的地方,`Tab` → 下一站(本元件 `onCloseAutoFocus` 在 Tab 離開時擋掉還觸發鈕)。**還的時機 = 關閉的那一刻**,不等收起動畫;每次打開都是全新的一份內容(收起中又被打開也照上面的落點:鍵盤 → 第一項、指標 → 選單本身);規則住 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「什麼時候還」,實作同 Popover(`packages/design-system/src/lib/overlay-focus-return.ts` `useExitStartFocusReturn`)。閘 `scripts/gates/browser/context-menu-invariant.mjs` OX(只用鍵盤,收起中立刻按 vs 等卸載後按)。反白(Radix `data-highlighted`)是**唯一的游標**,依**反白來歷**分流:滑鼠搬的 = 底色、鍵盤搬的 = 框(兩種長相、滑鼠停留列的底色與疊加規則 owner = `ds-canonical/references/focus-canonical.md` 規則一「兩類元件」+ 規則二,本段不重述;user 2026-09-09「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11))。本元件的接法:四種項目上都沒有 `hover:` 樣式,`radixCursorClass` 依來歷給反白列 `bg-neutral-hover` 或 `focus-ring-inset`(內描邊,列撐滿選單寬)(Radix Menu 原始碼 `onPointerMove → item.focus()` 就是搶反白 —— https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx)。來歷由 `hooks/use-input-modality.ts` 的 `useCursorMover` + 各項目 `onPointerMoveCapture → markPointerGrab` 判(本元件刻意用 `data-highlighted` + 模態而非瀏覽器 `:focus-visible`,因 Radix 對 hover 做程式化 focus、各瀏覽器 `:focus-visible` 行為不一 — 見 dropdown-menu.tsx docblock「Hover / highlight canonical」)。**Trigger focus 指示**:Trigger 走全域 `:focus-visible` 外描邊(`styles/base.css`,幾何 SSOT = focus-canonical「框怎麼畫」);asChild 場景由子元件(通常 Button)同樣走全域外描邊。**滑鼠收起不畫框**(2026-12-12,BL-444):點觸發鈕收起、滑鼠點選項收起 → 焦點照上面回觸發鈕,但不畫鍵盤焦點框(focus-canonical「鍵盤游標只由鍵盤移動;滑鼠只上色」);`Esc` / 鍵盤選項收起照畫。接法:觸發鈕掛 `packages/design-system/src/lib/pointer-focus-guard.ts` `pointerFocusGuard`(選單在指標按下那一下就收起,關閉那一刻的還焦點落在指標按著的時候 = 該檔第三個差異),還焦點走 `packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener` 的「Radix 有觸發點」那一條(指標收起明說 `focusVisible: false`,同 SelectMenu)。修前:BL-415 起點觸發鈕收起會畫框(關閉那一刻的程式聚焦比瀏覽器的滑鼠聚焦早);滑鼠點選項後畫框更早就有。閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`(PR 閘的選單兩條)。
