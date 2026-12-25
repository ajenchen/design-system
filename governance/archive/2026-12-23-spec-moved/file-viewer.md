# file-viewer.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/FileViewer/file-viewer.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 切檔箭頭改用計時淡出、不用 `focus-within` 的經過(2026-10-21)

規則留在 `file-viewer.spec.md`「Prev/Next 檔案切換」。

viewport 左右的 `<` `>` 切檔案箭頭**預設 opacity-0**,由 React state `armVisible` 控制浮現:viewport `onMouseMove` 顯示 → 持續 **2.5s 無 mouse move** 自動淡出 → `onMouseLeave` 立即隱藏(JS idle-timer 機制:滑鼠停著不動時箭頭也會退場,畫面只剩內容);另加 `has-[:focus-visible]:opacity-100`(a11y CSS fallback,鍵盤聚焦強制顯示)。理由:

- **理由**:常駐箭頭干擾 media(檔案)閱讀。**用 JS idle-timer 而非純 CSS `group-hover`**:CSS hover 在滑鼠停留時箭頭恆顯,idle-timer 才能做到「停留也淡出」的世界級沉浸體驗
- **a11y**:鍵盤聚焦時強制顯示(`has-[:focus-visible]:opacity-100` + `pointer-events-auto`,不 hover 也知道有箭頭可用)。不用 `focus-within`(2026-10-21,r1b DT-06 同族):滑鼠點過箭頭也會成立,箭頭就不再隨 2.5s idle 淡出(理由的住所 = `packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)

## 滾輪一格 3%、縮放中心與換檔不重設倍率的經過

規則留在 `file-viewer.spec.md`「ImageRenderer 規則」。

- **onLoad 自動 fit-to-page**——renderer 計算 `min(cw/iw, ch/ih)` 對應的 zoom %(`image-renderer.tsx` computeFitScale),透過 `onZoomChange` 回報 shell 更新 UI 顯示真實倍率(例:40%)。初始目標是先看見完整內容而非任意 100%。**邊界**:fit scale 受 `MIN_SCALE = 10%` 下限與 `Math.floor` 夾制 —— 所需倍率 < 10% 的超大圖仍溢出(clamp 到 10%),floor 亦刻意留 ~1% under-fill 保對稱置中,故「完整可見」在極端尺寸為近似而非絕對

- **滑鼠滾一格約 3%**(原 10% 在連續滾動時跳幅過大);觸控板的小步照捲動量等比變小。套件的 `wheel.step` 會乘上這一下的捲動量(react-zoom-pan-pinch 4.4.0 `handleCalculateWheelZoom`:`smooth ? step * Math.abs(event.deltaY) : step`),一格的捲動量是 100,所以寫 `step: 0.0003`;寫成 `0.03` 一格會從 83% 跳到 383%(2026-12-22 修正)。`smooth` 不關:關了觸控板每個小步都算一整格
- **Zoom anchor(中心點)canonical**:
  - **Wheel zoom** — anchor 固定在 **cursor pointer 位置**(react-zoom-pan-pinch default)。user 滑鼠指哪,zoom 就以那點為中心,避免正在檢視的內容在縮放時「跑掉」
  - **± button zoom / preset / fit / input 打字**(沒 cursor 位置時)— 走 library canonical `api.centerView(targetScale, 200)`,自動處理 scale + 置中 + animation + bounds。**不自算 `setTransform`**(動畫期間讀 stale positionX 會漂)
  - **符合寬度 / 符合頁面(fit-width / fit-page)** — 算 scale emit 回 shell,經由 `centerView` 重新置中
  - **100% 重設**(user 按 `0` 鍵;雙擊是 fit↔100% 條件式 toggle,見下「雙擊」bullet)— `centerZoomedOut: true` 讓 ≤100% 時自動 center,避免內容停在容器角落
  - 結果:**wheel / pinch** 以指標為 anchor,zoom 完視覺焦點不漂移(世界級 media viewer 共識);**按鈕 / preset / fit / 輸入打字**走 `centerView`,焦點**重置為內容幾何中心**(非保持指標焦點)—— 兩條 zoom 路徑 anchor 行為不同

- **雙擊 = toggle fit-page ↔ 100%**(雙擊在「看全貌」與「看原尺寸」之間切換,兩個目的地都是使用者最常要的):當前 zoom 在 fit-page ±5pt 內 → 跳 100% natural;否則 → 回 fit-page。`0` 鍵才是固定重設 100%(`file-viewer.tsx#FileViewer` 的鍵盤處理),兩者不同(`image-renderer.tsx` `handleDoubleClick`)
- 切換檔案時 shell **不重設 zoom**——把「下一張該怎麼初始化 zoom」的決定權交給 renderer:image-renderer 自己 watch `file.url` 變化 → reset loaded → onLoad → 重 fit-page(含 cache 命中時 `<img complete>` 主動觸發,避免 onLoad 不 fire 卡在上一張的 zoom)。原本 shell `setZoom(100)` 在 cache 命中時會卡 100% 不 fit,已移除

## 畫布自適應:尺寸變化來源逐項對照與 2026-07-08 補洞

規則留在 `file-viewer.spec.md`「畫布自適應」。

**單一咽喉點 invariant**:自適應監聽對象 = **畫布容器自身的 `ResizeObserver`**(`image-renderer.tsx`),**禁**改聽 `window resize` — 容器級觀察讓所有尺寸變化來源走同一條路,天然涵蓋、免逐源接線:

| 尺寸變化來源 | 涵蓋方式 |
|---|---|
| 視窗 resize / RWD breakpoint | 容器跟著變 → observer fire |
| InfoPanel 開合(`I` 鍵 / close X,右側 320px)| 同上 |
| Filmstrip 顯示/隱藏(底部高度)| 同上 |
| 裝置旋轉 / 瀏覽器縮放 | 同上 |
| 檔案切換(prev/next)| 不走 observer — `file.url` watch → 重 fit-page(上一 bullet)|

**Resize 時的行為分流**(rAF debounce 合併連續 fire):
- **fit mode(fit-page / fit-width)** → 重算 fit scale 並套用(使用者選的是「放得下」這個意圖,容器變了就照新容器重新算)
- **manual zoom** → **scale 不變 + 視覺中心點保持**(使用者手動放大是在看某個細節,容器變了也不該把它移走):以「舊容器中心對到的內容點」反推新 position(`setTransform` 同步無動畫),內容不因 InfoPanel 開合而偏移;禁 early-return 什麼都不做(2026-07-08 前的 gap:transform 座標是絕對值,容器變窄內容偏左)

## 縮圖列補 `pt-px`、捲動區到邊的實量經過(BL-647 / BL-634 / BL-657 / BL-632)

規則留在 `file-viewer.spec.md`「Filmstrip 規則」。

- **縮圖列高 96(`h-24`)含上框線,補 `pt-px`**:置中格 = 96 − 2 = 94(偶數),64 的縮圖上緣落在整數像素(離列頂 17)。不補時置中格 95、縮圖上緣 16.5:影像縮圖瀏覽器把框吸到整數 17、看不出差,非影像縮圖(圖示 + 副檔名)的內容卻比自己的框高 1px(0.1.0-beta.168 BL-647 實量:框 921–984 不變,圖示墨水 944 → 945)。置中格取偶數同頁首(`packages/design-system/src/patterns/header-canonical/chrome-header.tsx` `pt-px`,BL-634);不同的是頁首的框線在下、補在框線對面(中線 = 總高 ÷ 2),這裡補在框線同一邊,縮圖框留在改前畫出來的位置(縮圖中線離列頂 49,總高 ÷ 2 = 48)—— 縮圖列跟表格的列一樣以看得到的區域置中,只多補 1px 讓置中格是偶數;頁首為什麼用含線的整框,見 `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「3. Vertical rhythm」(BL-657)。anatomy 的兩張示意圖照抄同一組 class

- **捲動區到邊**:縮圖列左右的 loose 放在捲動內容裡(內層群組),捲動區、箭頭與淡出遮罩都貼縮圖列左右邊 —— 靜止時第一張照樣離左邊 loose,縮圖捲到一半時一路到邊才被切,捲到最左 / 最右才露出 loose(`packages/design-system/src/components/ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」;BL-632 前 loose 在外層、捲動區內縮一份 loose,縮圖在離邊 loose 處被切、箭頭貼外緣而遮罩從內縮的邊算)
- **消費 `horizontal-overflow` pattern**:隱藏 native scrollbar + fade-mask + scroll arrows(canScroll 時);箭頭的讀屏名稱走 `labels.scrollLeft` / `labels.scrollRight`(2026-11-29;預設「向左捲動」/「向右捲動」= Tabs / ChipGroup 同一句,住 `horizontal-overflow.tsx` `OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS`;FileViewer 的 `labels` 2026-12-01 起逐鍵 → I18nProvider `file-viewer.<鍵>` → DS 預設,BL-087)

## `Esc` 守門與焦點返回全文

規則留在 `file-viewer.spec.md`「鍵盤支援、A11y 預設」。

| `Esc` | 關閉 viewer;**輸入法組字中的 Esc 不關**(縮放比例 / 描述輸入框用輸入法選字時按的 Esc 是在取消選字);**焦點所在的控件宣告了自己還有一層時那一下歸控件**(全 DS 一條,`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)—— 兩條都由 `packages/design-system/src/lib/overlay-escape.ts` `withOverlayEscape` 掛在本元件的 `DialogPrimitive.Content`(2026-10-01)〔UD-U1021-28〕 | Radix Dialog 預設(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L102-L110>) |

**焦點在 input / textarea / contentEditable 時不觸發**——避免 user 打字時被快捷鍵劫持(寫入 description 打到 `-` 不應 zoom out)。此排除**僅適用 FileViewer 自管的快捷鍵**(← → / +・−・0 / F / I)。**例外 `Esc`**:由 Radix DismissableLayer 以 document capture-phase 監聽,不受此排除影響 —— 在 InfoPanel description textarea 內按 Esc 仍會關閉整個 viewer(未 blur 的 draft 不觸發持久化)。

- `role="dialog"`(**不輸出 `aria-modal`**;`react-dialog@1.1.x` 只設 role / `aria-labelledby` / `aria-describedby`,modal 隔離改由下方 focus trap + `hideOthers` 的 `aria-hidden` 達成)。檢視器沒有說明元件,DS 把 Radix 預設的 `aria-describedby` 拿掉(否則指向不存在的 id;規則同 `packages/design-system/src/components/Dialog/dialog.spec.md`「A11y 預設」說明綁定)

- Focus trap:焦點**進入 Content 後**鎖在 viewer 內(FocusScope)
- Esc 關閉(Radix DismissableLayer,document capture-phase 監聽)
- Backdrop click 關閉**非** Radix outside-click:Content 為 `fixed inset-0` 全螢幕覆蓋整個 viewport、Overlay 是其後層 sibling,Radix outside-click 不會 fire。實際靠自寫 geometric onClick handler(判斷按下與放開的座標是否都落在預覽內容外 → 才關;內容在哪見「Renderer Registry」內容範圍)

- **關閉後焦點還給開啟者**:FileViewer 由受控 `open` 開、沒有 Radix 觸發點,Radix 沒有東西可還 —— 與 `DialogContent` / `SheetContent` 消費同一支預設 `packages/design-system/src/lib/overlay-focus-return.ts` `useTriggerlessFocusReturn`(`packages/design-system/src/components/Dialog/dialog.spec.md`「Focus return」):`onOpenAutoFocus` 最先記下當下握著焦點的元素(縮圖 / 「預覽」鈕…);**開啟者住在會跟著關掉的選單裡**(附件列「⋯」選單的「預覽」)→ 改記那個選單的觸發鈕(`persistentOpenerOf`)。`onCloseAutoFocus` 先跑 consumer 的 handler、沒被擋就還,時機同 `packages/design-system/src/components/Dialog/dialog.spec.md`「Focus return」:關閉的那一刻、不等收起動畫(`useExitStartFocusReturn` modal 路徑,一併撤掉這次開啟加上的 `aria-hidden`;閘 N-esc-tab-modal 的 FileViewer 那格)(標準 modal:按遮罩收起也還;並存模式 `persistentElements` 為非 modal:按在常駐區收起不搶、仍在卸載時還;指標收起不畫鍵盤框)。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-menu-fileviewer。
- `DialogContent` 固定 `tabIndex={-1}`；`onOpenAutoFocus` 先執行 consumer handler,若未被取消則阻止 Radix 把焦點送到第一個 toolbar control,並主動 `focus({ preventScroll: true })` fullscreen shell。開啟後焦點立即位於 viewer/FocusScope 內,不留在被 `aria-hidden` 的背景 trigger,也不因首個 icon button focus 而誤觸 tooltip。consumer 若有專屬初始焦點可在 handler 中 `preventDefault()` 後自行聚焦。

## 不鎖密度的決定(2026-06-15)與預覽區不設底色(2026-04-30)

規則留在 `file-viewer.spec.md`「視覺 Token」。

| Viewport bg | 無自身 bg(`bg-overlay` 透出) | Q1 2026-04-30 canonical(`file-viewer.tsx`「Q1 mask 透明度」註解):outer 刻意不設 bg,半透明 Overlay 透出 image 周圍,讓使用者知道背後的頁面還在、關掉就回去 |

**Density**:FileViewer **全 surface 繼承 page density**(2026-06-15 移除 lockDensity;只鎖 header 不鎖 body 會左緣不對齊,本元件實例與「lock 放 surface 根」規則住 `density.spec.md`「消費者清單」「Anti-patterns(禁止)」)。chrome-header-height 隨 page(48 md / 56 lg),header 與 body 同密度 → 左緣對齊;Filmstrip `h-24`(96px)+ thumb 64×64 屬媒體展示框尺寸,**刻意不隨 density 放大**(viewer 是展示殼不是工作區)。Toolbar 內 `<Button size="sm">` 與 `<ZoomInput h-field-sm>` 隨 page density(sm 在 md = 28px / lg = 32px)。

## ⌄ 改用公開寫法的經過(0.1.0-beta.168)

規則留在 `file-viewer.spec.md`「結構(2026-04-21 canonical)」。

**消費 DS primitive**:
- `<Button>` iconOnly size="sm" 作 ± 按鈕(Minus / Plus icon,disabled 於邊界)
- `<Input size="sm" width="hug">` 作 % 輸入(跟內容寬 = 隨輸入文字寬;Toolbar inline editing canonical)
- Input `endSlot` escape hatch 包 `<DropdownMenuTrigger asChild>` + `<ItemInlineActionButton icon={ChevronDown}>` 作 chevron(非宣告式 `endAction`——chevron 同時是 DropdownMenu trigger,需 asChild 把 trigger 行為掛到 inline action)。寫法就是使用端也能用的公開寫法(`packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Escape hatch」規則,0.1.0-beta.168):不傳 `size`(Input 把 slot 包在 `RowSizeProvider` 裡,跟 Input 的 sm 同一檔)、外包 Tooltip(名稱同 `aria-label`;TooltipTrigger 放最內側),與旁邊 ± 的 Button iconOnly 一樣滑過有提示
- `<DropdownMenu>` 作 preset + fit 選單
