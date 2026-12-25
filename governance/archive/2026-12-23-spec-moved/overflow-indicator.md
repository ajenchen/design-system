# overflow-indicator.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/OverflowIndicator/overflow-indicator.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 沒有東西要收時為什麼仍要一把量尺

規則留在 `overflow-indicator.spec.md`「邊界案例」。

- **量尺 `OverflowIndicatorMeasure`**(2026-10-13,@internal):與觸發點同一套外觀(同一支 class,寬度逐像素相同)、不能互動(不可聚焦、沒有浮出清單、讀屏略過、不帶 `data-overflow-indicator`)。給「先量『+N』多寬再決定收幾個」的呼叫端在沒有溢出時留在 DOM 裡量:單行 Tag 列 `packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx`(Combobox 多選、AgentPanel 附件列)沒有東西要收時渲染它、數字是全部收起時的 N,由呼叫端藏起來(絕對定位、看不見)。數字放在**一個**帶 `data-overflow-count` 的文字節點裡(指示器與量尺同一支 `OverflowCount`):呼叫端要知道別的數字多寬時,暫時改這個節點的字、量、改回來 —— 數字的字寬不一樣,不能拿一個數字的寬代表另一個。修前沒溢出時「+N」不渲染,第一次決定只能猜它多寬(猜 60px、實際 33–35px;`packages/design-system/src/components/Combobox/combobox.spec.md`「單行溢出」)

## 名單卡裡的項目可不可以帶自己的 Tooltip

規則留在 `overflow-indicator.spec.md`「邊界案例」。

- **卡裡的項目帶自己的 Tooltip**(2026-11-24):可以,預設內容就是這樣 —— `packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx` 沒給 `renderHiddenTag` 時卡裡放 `<Tag>`,Tag 永遠包著自己的 Tooltip、名字被截斷才打開(`packages/design-system/src/components/Tag/tag.tsx`);2026-11-24 本機實測:卡裡的 Tag 名字截斷後滑過,Tooltip 疊在卡上、卡不關,沒截斷時不出現。跟卡裡其他互動一樣是滑鼠增強(上方「為什麼用 HoverCard 而非 Tooltip」的「注意」段)。浮層裡再開浮層的通則(少用、不寫死層數、內容多改用 `Dialog` / `Sheet`)住 `packages/design-system/src/components/Popover/popover.spec.md`「禁止事項」,`overflow-indicator.spec.md`不重述。世界級對照:Carbon「Tooltips can be used on interactive elements within a popover, but consider their placement carefully.」(<https://carbondesignsystem.com/components/popover/usage/>);Floating UI 把「dialog 裡的 tooltip」當成預設情境,按 Esc 關 tooltip 時「you likely don’t want the dialog to dismiss as well until a second key press, which is the default behavior」(<https://floating-ui.com/docs/useDismiss>)。
  - **來源**:2026-11-24 撤下舊「禁止事項」那條「在 HoverCard 內再嵌 Tooltip」禁令(AI 補寫、無 user 原話也無出處,且方向弄反)的經過逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。與 user 2026-11-24 選的「建議少用，不寫死層數 (Recommended)」同方向【AI 推導 2026-11-24:把這個決定套到「Tooltip 疊在 HoverCard 上」是 AI 的判定,user 沒有逐字講過這一種】。

## onContentMouseDown 與 contentId 的使用者與來源

規則留在 `overflow-indicator.spec.md`「ref / props 轉發說明」。

OverflowIndicator 是 **composite**(HoverCard trigger + tag-styled `+N` span + HoverCard content + rendered children list),API 為 `count`(數字)+ `children`(已 render 好的隱藏內容)+ `shape` / `size`。**套 `forwardRef` / `...props` spread**——目標皆為 **`+N` trigger pill span**(circle 或 tag 分支皆 `ref={ref}` + `{...props}`,並標 `data-overflow-indicator`):

- **identity root = trigger pill span**:ref 指向 hover 前即顯示的 `+N` 計數 pill(非 portal 內的 HoverCard content);consumer 取得 ref 可量測 / 定位 trigger
- **`...props` spread 到 trigger pill**:`Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'>` 的 DOM attribute(如 `aria-*` / `data-*` / event handler)落在 trigger span 上
- **HoverCard content 不暴露 ref**:浮層內容在 portal(DOM 離散),由底層 HoverCard 管理,不透過 OverflowIndicator 控制
- **內容層 prop 兩支:`onContentMouseDown`**(2026-09-30):按在浮出清單上的 mousedown。消費者用它把「按在自己的零件上焦點不動」的判準延伸到這張卡 —— 卡在另一個 portal,消費者容器上的 mousedown 判準以 DOM 包含判斷、看不到它。兩個使用者、同一支判準(`packages/design-system/src/lib/pointer-press.ts` `keepFocusOnPointerPress`):Combobox 搜尋框握著焦點時,按卡裡的 Tag × 焦點不離開搜尋框(規則 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段);AgentPanel 輸入盒 textarea 握著焦點時,按附件 +N 卡裡的 × 焦點與打到一半的字都留在輸入盒(2026-10-01,待辦總帳 OE30;`packages/design-system/src/components/AgentPanel/agent-panel.spec.md`「AgentPromptInput」)。卡裡的名片(Avatar hoverCard,另一個 portal、另一個控件)不受影響。按在卡上的 **click** 照 React 元件樹冒泡回 +N 所在的容器;Combobox 觸發欄位的開關只認 target 在觸發欄位 DOM 裡的 click、不理它(`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「觸發欄位的開關」),本元件不另寫(2026-10-01)
- **`contentId`**(2026-10-07):浮出清單的 id。消費者用它把這張卡算成**同一個欄位**的零件(卡在另一個 portal、不是觸發點的 DOM 子孫):唯一使用者 Combobox 的欄位 blur 判準(`packages/design-system/src/lib/composite-field-focus.ts` `useCompositeFieldBlur` 的 `extra`,經 SelectMenu `fieldParts`)—— 按卡裡的 Tag × 時焦點搬進卡,不算離開欄位,接 `useFormValidation` 的驗證不會在這一下跑(`packages/design-system/src/components/Combobox/combobox.spec.md`「表單整合」)

若 consumer 需要程式化控制 HoverCard content(custom Portal / content ref),應改用 HoverCard + Tag 自組。`displayName = 'OverflowIndicator'` 保留。

## +N 為什麼可以聚焦、為什麼不是按鈕

規則留在 `overflow-indicator.spec.md`「A11y 預設」。

**互動行為**:trigger 為 `+N` 計數 span,**keyboard-focusable**(`tabIndex=0`;**不掛 `role="button"` / `aria-haspopup`**——2026-07-14 對齊 Avatar hoverCard canonical 2026-07-06 拆除:trigger 無 activation 行為,宣告 button/haspopup 卻按 Enter 無反應 = 對 AT 空承諾),HoverCard 在 hover 或 trigger 取得 focus 時自動展開——無「按 Enter 開選單」的鍵盤指令,也沒有 click 切換。(2026-06-01 #13:原設計純 passive 不可聚焦 → 鍵盤使用者無法開啟 HoverCard 看溢出內容,違 WCAG 2.1.1;改 focusable)。**鍵盤限制**:HoverCard 內容(tag dismiss / nested ProfileCard)僅滑鼠可互動——Radix 把 content 內 tabbable node 設 `tabindex="-1"`(hover-card.spec.md「A11y 預設」),鍵盤等效操作由主列可見項承擔。
