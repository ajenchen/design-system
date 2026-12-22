---
component: FileViewer
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isOverlay
benchmark:
  - react-zoom-pan-pinch: github.com/BetterTyped/react-zoom-pan-pinch
  - Ant Design Image (preview): github.com/ant-design/ant-design/tree/master/components/image
  - Polaris Image: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Image
---


# FileViewer 設計原則

## 定位

FileViewer 是**可延伸的網頁檔案預覽殼層(modal fullscreen)**——負責 overlay / toolbar / 鍵盤 / filmstrip / 詳細資訊面板一切 chrome,檔案本體由 **renderer registry** 按 file type 決定誰渲染。MVP 內建 `ImageRenderer` + `FallbackRenderer`,未來可透過 `registerFileRenderer()` 擴充 PDF / Video / Code 等 renderer 而不動 shell。

**實作基礎**:自建 composite——直接消費 Radix `DialogPrimitive` 而非 DS 的 `<Dialog>` wrapper。原因:FileViewer 需要 edge-to-edge fullscreen(無 viewport inset / 無 rounded-lg / 無寬度檔位上限),這些全要覆寫 `<Dialog>` 預設。直接消費 Radix primitive 讓 shell 擁有完整 layout 控制權,同時保有 Radix focus trap(FocusScope)/ Esc / modal 隔離(`hideOthers` 對背景兄弟樹加 `aria-hidden`;Radix `react-dialog@1.1.x` 不輸出 `aria-modal` 屬性)的結構優勢。內部消費 DS 元件:`<Button>` / `<Input>` / `<Empty>` / `<Separator>` / `<AspectRatio>` / `<Textarea>` / `<Field>`+`<FieldLabel>` / `<DescriptionList>` / `<ScrollArea>` / `<DropdownMenu>` / `<ChromeHeader>` / `ItemInlineActionButton` + `patterns/horizontal-overflow`。

**Layout Family**:**非上述 family — composite / multi-region**(Toolbar + Viewport + 可選 InfoPanel + 可選 Filmstrip)。見下「Layout Family Rationale」段。

FileViewer 的完整行為 contract 是 fullscreen modal、zoom/download/close toolbar、多檔 filmstrip、← → 切換、Esc 關閉與 I 切換 info panel；缺任一入口都視為同一 viewer workflow 的斷鏈。

---

## Layout Family Rationale

本元件**不套用 Family 1/2/3/4 任一種**:

- Family 1/2 是單列 row(menu / list item);FileViewer 是整頁 shell
- Family 3 是單行 pill;FileViewer 是 multi-region layout
- Family 4 是可編輯資料輸入;FileViewer 是資訊消費介面

**自 own layout 合理**:FileViewer 是 fullscreen overlay + fixed toolbar strip + flex viewport + optional side panel + optional bottom strip 的 composite surface。這個結構跨多區且有自己的 viewport ownership，不適合塞進既有 row / pill family。

Family 的 canonical 規定的是「同用途同 layout」;FileViewer 用途(fullscreen preview shell)目前系統內唯一,無共用需求。未來若新增其他 fullscreen viewer(如 `MediaGallery`),再考慮是否升為共用 family / pattern。

---

## Consistency Audit Rationale(偏離 canonical 說明)

根據 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`「Consistency 類稽核」protocol,列出本元件偏離系統 canonical 的地方與理由:

| 偏離點 | Canonical | 本元件做法 | 理由 |
|--------|-----------|-----------|------|
| Overlay 浮層 | 一般 modal 用 `<Dialog>` | 直接消費 `DialogPrimitive.Root/Content` | 需要 edge-to-edge fullscreen,Dialog 的 inset / rounded-lg / 寬度檔位上限全要覆寫;直接用 Radix primitive 避免對抗 wrapper |
| Theme 鎖定 | 一般元件繼承頁面 theme | Content 內包 `data-theme="dark"` subtree | Viewer chrome 需暗色氛圍讓圖片 / media 顯色正確(對齊 Tooltip pattern——`data-theme="dark"` subtree 是 DS 已有的 canonical 手法) |
| Anatomy 5-story | 完整 5 件套(Overview / Inspector / ColorMatrix / SizeMatrix / StateBehavior) | 保留全部 5 件套;Inspector 以多 toggle 並列方式展示(showFilmstrip × readOnly × allowDownload × filesCount) | FileViewer 決策維度 `mode × files count × readOnly × allowDownload × showFilmstrip` 雖超過一般單維 Inspector 範圍,仍值得提供 live 可切換預覽;多 toggle 並列讓 reviewer 一次看到「配置 → 結果」關係,StateBehavior 再補場景矩陣 |
| Layout Family | 聲明 1/2/3/4 家族 | 聲明「非 family — composite」 | 見上「Layout Family Rationale」段 |

---

## 何時用

| 場景 | 範例 |
|------|------|
| 多圖集快速瀏覽 | 工單附件檢視(截圖包)、活動相片集、產品截圖 gallery |
| 設計檔案 review | 設計稿審閱需 zoom 看細節、文件配圖預覽 |
| 教學內容檢閱 | 文件上傳流程預覽、KYC 證件檢視 |
| 附件交互閱讀 | 郵件 / 聊天訊息多附件 lightbox 預覽 |

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 單張 inline 展示 | `<img>` / AspectRatio | 不需 fullscreen + toolbar 的 chrome overhead |
| 檔案上傳清單列 | `FileItem` | FileItem 是 list 呈現,FileViewer 是 fullscreen preview,不同階段 |
| 需編輯檔案 | 專屬編輯器(設計工具 / 線上排版工具 / 內建 editor) | FileViewer 是**檢視**殼,不支援 annotation / crop / 編輯 |
| 短說明浮層 | `Popover` / `HoverCard` | Popover 是輕量非阻斷,FileViewer 是阻斷 fullscreen |
| 操作確認 | `Dialog` | Dialog 是 modal 確認流,FileViewer 是內容消費 |

---

## Anatomy

```
┌──────────────────────────────────────────────────────────┐  ← data-theme="dark" subtree
│ Toolbar(--chrome-header-height,bg-surface-raised border-b)│
│  [icon] file.name …(ellipsis)                            │
│                           [ZoomInput] [Info] [DL] [X]    │  ← zoom→info→download→close(影響力遞增)
├──────────────────────────────────────────────────────────┤
│                                              ┌──────────┐│
│  ←  (absolute,hover-fade)                   │InfoPanel ││
│                                              │ w-80     ││
│              <CurrentRenderer />             │ h-full   ││
│         (ImageRenderer / Fallback / ...)     │          ││
│                                              │ readOnly ││
│                                   →          │  textarea││
│                                              │  metadata││
│                                              └──────────┘│
├──────────────────────────────────────────────────────────┤
│ Filmstrip(h-24,bg-surface-raised border-t,水平捲動 thumb) │
│  [■][■][◼][■][■] …  ← 64×64 thumbnails + fade mask      │
└──────────────────────────────────────────────────────────┘
```

**分區決策**:
- **Toolbar 高度 = `--chrome-header-height`**(隨 page density:md=48 / lg=56)——與 InfoPanel header 同高,視覺對齊;**code 已消費 `<ChromeHeader>` primitive**(Toolbar + InfoPanel header,皆 `<ChromeHeader>` **繼承 page density**),高度由 primitive 內部套 `h-[var(--chrome-header-height)]`(`chrome-header.tsx`),tsx 不硬寫 height className。**跨家族 SSOT pointer**:FileViewer Toolbar + InfoPanel header 屬 **Chrome header(Fixed-h)家族**,border / padding / dismiss size / tabsSlot 跨家族契約 SSOT 詳 `patterns/header-canonical/header-canonical.spec.md`。FileViewer **不鎖 density**(全 surface 繼承 page;理由見下「視覺 Token」的 Density 段與 `density.spec.md`「消費者清單」)。
- **Viewport `flex-1`**——填滿剩餘空間;InfoPanel 透過 `w-80 shrink-0` 從右側切出,不吃 viewport 自然寬
- **Filmstrip 固定 h-24**——預留 thumb 64 + padding;只在 `showFilmstrip && files.length > 1` 時顯示
- **Prev/Next arrows 絕對定位**——避免 layout shift,只在 `files.length > 1` 渲染

---

## Toolbar 三分區(對齊 action-bar pattern)

FileViewer Toolbar 消費 `patterns/action-bar/action-bar.spec.md` 的**左中右三分區**(非 primitive,是 layout 原則):

```
┌────────────────────────────────────────────────────────────────┐
│ [🗎] filename.ext          [Zoom controls]    [Info][DL][X]    │
│     └─ context(左)         └─ data op(中)    └─ action(右)     │
└────────────────────────────────────────────────────────────────┘
```

| 區 | 職責 | FileViewer 對應 |
|---|---|---|
| **左 Context** | 告訴 user「在看什麼」| File type icon + file name(occupy 可用寬度 truncate) |
| **中 Data operation** | 對當前資料的控制 | ZoomInput(`[−][%][+][⌄]`) |
| **右 Action** | session-level 影響力遞增的動作 | Info → Download → Close(見下「順序」) |

**File-type icon 顏色規則**:icon 代表 filename 的**意象**(「這是什麼檔」),依本 DS「icon 與 label 同色」原則走 `text-foreground`,**不走** `text-fg-muted`(後者是裝飾性 / 輔助 icon 的色階)。

### 按鈕順序(canonical triangulation)

**順序:zoom → info → download → close**。

這個順序是三份 DS canonical 交叉驗證的結果:

1. **`patterns/action-bar/action-bar.spec.md`「三、Variant 與排序」全局排序那一列(primary 在業務層最右)**——影響力遞增(低→高)
2. **`components/Notice/notice.spec.md` dismiss X 永遠在最右**——關閉動作 always rightmost
3. **`components/Dialog/dialog.spec.md` close 靠右是跨平台慣例**——macOS / Windows / Web 一致

遞增邏輯:
- **zoom** — 同一張檔案的微調(影響範圍:當前 renderer 的 transform state),影響最小
- **info** — 切換附加資訊面板(影響範圍:layout,不破壞現有內容)
- **download** — 把內容搬出 viewer(影響範圍:外部檔案系統,不可逆副作用)
- **close** — 結束整個 viewing session(影響範圍:最大)。註:close = `setOpen(false)`,**僅卸載 `DialogContent` 子樹**;外層 FileViewer 元件恆掛載,shell state(zoom / infoOpen 等 `useState`)**保留** —— 重開同一檔沿用上次 zoom / infoOpen,非 fresh state(**index 例外**:uncontrolled 時開啟即重置為 `initialIndex`,`file-viewer.tsx` 開啟 effect)

### Dismiss canonical(Close X)

Toolbar 右側 `X` + InfoPanel header `X` **都走 `<Button iconOnly dismiss size="sm" />`**(dismiss canonical,見 `components/Button/button.spec.md`「Dismiss 視覺類」+ `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」)。理由:

- **Canonical scope**:FileViewer 是 overlay chrome(Dialog 類),chrome corner close X 歸 Button dismiss 分支(button.spec.md「dismiss prop 規則」典型 case 段:「Dialog / Sheet / Popover / Alert **chrome corner close X** → `<Button iconOnly dismiss />`」);Inline Action dismiss 分支保留給 host chrome padding 內的 Tag / Input clear / Notice 等場景
- **視覺一致**:用 Button `dismiss`(外觀照 `../Button/button.spec.md`「`dismiss` prop 規則(X close 專用)」,這裡不轉述),跟 Inline Action dismiss 外觀一致(cross-implementation dimming canonical),無視覺差異
- **語義區隔**:跟其他 `<Button iconOnly>`(info / download)屬同一元件家族(都是 chrome button),以 `dismiss` prop 明示「結束 session」語意,比 Button vs Inline Action 兩元件混用更清晰

### Prev/Next 檔案切換(idle-fade,同 Carousel)

viewport 左右的 `<` `>` 切檔案箭頭**預設 opacity-0**,由 React state `armVisible` 控制浮現:viewport `onMouseMove` 顯示 → 持續 **2.5s 無 mouse move** 自動淡出 → `onMouseLeave` 立即隱藏(JS idle-timer 機制:滑鼠停著不動時箭頭也會退場,畫面只剩內容);另加 `has-[:focus-visible]:opacity-100`(a11y CSS fallback,鍵盤聚焦強制顯示)。理由:

- **理由**:常駐箭頭干擾 media(檔案)閱讀。**用 JS idle-timer 而非純 CSS `group-hover`**:CSS hover 在滑鼠停留時箭頭恆顯,idle-timer 才能做到「停留也淡出」的世界級沉浸體驗
- **a11y**:鍵盤聚焦時強制顯示(`has-[:focus-visible]:opacity-100` + `pointer-events-auto`,不 hover 也知道有箭頭可用)。不用 `focus-within`(2026-10-21,r1b DT-06 同族):滑鼠點過箭頭也會成立,箭頭就不再隨 2.5s idle 淡出(理由的住所 = `../../patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)
- **邊界**:第一/最後一張時收起、不佔點擊(滑鼠按到底立刻不見,避免視覺噪音);用鍵盤按到底的那一顆留著、變成可聚焦的停用,焦點離開才收 —— 同 `../Carousel/carousel.spec.md`「Arrow 行為」與 `../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」
- 對齊 `components/Carousel/carousel.spec.md`「Arrow 行為」canonical

---

## Renderer Registry(延伸機制)

核心 extensibility:FileViewer shell 只懂 `FileRenderer` interface,不硬寫 image / pdf / video 邏輯。

```ts
interface FileRenderer {
  id: string
  canRender: (file: FileInfo) => boolean
  component: React.ComponentType<FileRendererProps>
}
```

**Resolution 順序**:
1. User-registered renderers(依註冊順序)
2. Built-in `ImageRenderer`
3. `FallbackRenderer`(兜底,永遠回 true)

第一個 `canRender(file)` 回 true 的 renderer 渲染。**Fallback 永遠最後**。

**Capability 宣告**:Renderer 透過 `onCapabilitiesChange(caps)` 告訴 shell 當前支援哪些功能。Shell 據此動態決定 toolbar 內容。MVP 只有 `zoom: boolean`,未來擴充 `rotate` / `pageNumber` 不破壞現有 renderer。

**擴充範例**:
```ts
registerFileRenderer({
  id: 'pdf',
  canRender: (f) => f.mimeType === 'application/pdf',
  component: PDFRenderer, // 消費 react-pdf,emit pageNumber capability
})
```

**內容範圍**:預覽元件在內容最外層標 `data-file-content`(圖片本身、文件的紙張;標好幾個就取合起來的外框)。點在範圍內、或從範圍內按下拖出去(選文字、拖曳放大的圖)都不關檢視器,點範圍外的暗色處才關。一個都沒標 = 檢視器不知道哪裡是空白,點預覽區不關(仍可按 × 或 `Esc`)。內建的圖片與後備畫面已標好。

Shell 看到 `pageNumber` capability 時自動在 toolbar 顯示 page navigator(MVP 未實作,預留 interface)。

---

## ImageRenderer 規則

- 消費 `react-zoom-pan-pinch`(zoom + pan 行為 primitive,無 UI)；DS 自己擁有 toolbar、倍率顯示與 fit policy
- **圖 render 走 natural size**(不 object-contain):transform scale 管實際顯示大小;避免 CSS pre-scale 跟 transform scale 雙重縮放導致 fit-to-* 算法混淆
- **onLoad 自動 fit-to-page**——renderer 計算 `min(cw/iw, ch/ih)` 對應的 zoom %(`image-renderer.tsx` computeFitScale),透過 `onZoomChange` 回報 shell 更新 UI 顯示真實倍率(例:40%)。初始目標是先看見完整內容而非任意 100%。**邊界**:fit scale 受 `MIN_SCALE = 10%` 下限與 `Math.floor` 夾制 —— 所需倍率 < 10% 的超大圖仍溢出(clamp 到 10%),floor 亦刻意留 ~1% under-fill 保對稱置中,故「完整可見」在極端尺寸為近似而非絕對
- **zoom = 100% 語義 = natural pixel size**(使用者說「放到 100%」預期看到的是原圖每一個像素),不是 CSS-contained 的 fit scale
- Scroll wheel 縮放;`zoom > 100%` 時可拖曳 pan
- **滑鼠滾一格約 3%**(原 10% 在連續滾動時跳幅過大);觸控板的小步照捲動量等比變小。套件的 `wheel.step` 會乘上這一下的捲動量(react-zoom-pan-pinch 4.4.0 `handleCalculateWheelZoom`:`smooth ? step * Math.abs(event.deltaY) : step`),一格的捲動量是 100,所以寫 `step: 0.0003`;寫成 `0.03` 一格會從 83% 跳到 383%(2026-12-22 修正)。`smooth` 不關:關了觸控板每個小步都算一整格
- **Zoom anchor(中心點)canonical**:
  - **Wheel zoom** — anchor 固定在 **cursor pointer 位置**(react-zoom-pan-pinch default)。user 滑鼠指哪,zoom 就以那點為中心,避免正在檢視的內容在縮放時「跑掉」
  - **± button zoom / preset / fit / input 打字**(沒 cursor 位置時)— 走 library canonical `api.centerView(targetScale, 200)`,自動處理 scale + 置中 + animation + bounds。**不自算 `setTransform`**(動畫期間讀 stale positionX 會漂)
  - **符合寬度 / 符合頁面(fit-width / fit-page)** — 算 scale emit 回 shell,經由 `centerView` 重新置中
  - **100% 重設**(user 按 `0` 鍵;雙擊是 fit↔100% 條件式 toggle,見下「雙擊」bullet)— `centerZoomedOut: true` 讓 ≤100% 時自動 center,避免內容停在容器角落
  - 結果:**wheel / pinch** 以指標為 anchor,zoom 完視覺焦點不漂移(世界級 media viewer 共識);**按鈕 / preset / fit / 輸入打字**走 `centerView`,焦點**重置為內容幾何中心**(非保持指標焦點)—— 兩條 zoom 路徑 anchor 行為不同
- Min scale 10%,max scale 400%
- **雙擊 = toggle fit-page ↔ 100%**(雙擊在「看全貌」與「看原尺寸」之間切換,兩個目的地都是使用者最常要的):當前 zoom 在 fit-page ±5pt 內 → 跳 100% natural;否則 → 回 fit-page。`0` 鍵才是固定重設 100%(`file-viewer.tsx#FileViewer` 的鍵盤處理),兩者不同(`image-renderer.tsx` `handleDoubleClick`)
- 切換檔案時 shell **不重設 zoom**——把「下一張該怎麼初始化 zoom」的決定權交給 renderer:image-renderer 自己 watch `file.url` 變化 → reset loaded → onLoad → 重 fit-page(含 cache 命中時 `<img complete>` 主動觸發,避免 onLoad 不 fire 卡在上一張的 zoom)。原本 shell `setZoom(100)` 在 cache 命中時會卡 100% 不 fit,已移除

### 畫布自適應(container resize reflow,2026-07-08 codify — 原只活在 code 註解)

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

**Mode 追蹤**:`lastFitModeRef`(fit-page / fit-width / manual)— fit 請求與雙擊設定之;使用者自己改倍率一律打破為 manual —— wheel / pinch,以及由 shell 改的 ± 按鈕、倍率選單、輸入框打字、`+` `-` `0` 鍵(判法:`zoom` 變成的值不是 renderer 自己回報的那一個);一個 fit 請求只套用一次,換檔後新檔照「重 fit-page」,不沿用上一個檔的符合寬度;programmatic `centerView`/`setTransform` 期間以 flag 防誤標。

---

## ZoomInput 規則

### 結構(2026-04-21 canonical)

```
[−]  [ % input  ⌄ ]  [+]
 │         │         │
 │         │         └─ Button iconOnly Plus(zoom in 到下一個 preset)
 │         └─ Input size="sm" width="hug"(field-sizing:content 隨 value 文字寬)
 │            + text-center + tabular-nums;endSlot = ChevronDown(觸發 DropdownMenu)
 └─ Button iconOnly Minus(zoom out 到上一個 preset)
```

**消費 DS primitive**:
- `<Button>` iconOnly size="sm" 作 ± 按鈕(Minus / Plus icon,disabled 於邊界)
- `<Input size="sm" width="hug">` 作 % 輸入(跟內容寬 = 隨輸入文字寬;Toolbar inline editing canonical)
- Input `endSlot` escape hatch 包 `<DropdownMenuTrigger asChild>` + `<ItemInlineActionButton icon={ChevronDown} overlayTrigger>` 作 chevron(非宣告式 `endAction`——chevron 同時是 DropdownMenu trigger,需 asChild 把 trigger 行為掛到 inline action)。寫法就是使用端也能用的公開寫法(`../../patterns/element-anatomy/inline-action.spec.md`「Escape hatch」規則,0.1.0-beta.168):不傳 `size`(Input 把 slot 包在 `RowSizeProvider` 裡,跟 Input 的 sm 同一檔)、外包 Tooltip(名稱同 `aria-label`;TooltipTrigger 放最內側),與旁邊 ± 的 Button iconOnly 一樣滑過有提示
- `<DropdownMenu>` 作 preset + fit 選單

### 互動規則

- 直接輸入數字 + Enter 套用;輸入非法值 blur 時還原為上一個有效值
- 範圍 **10–400**(對齊 `ImageRenderer.MIN_SCALE = 0.1` / `MAX_SCALE = 4.0`);± 按鈕在邊界 disabled
- ± 按鈕跳到下一個 preset(`10 / 25 / 50 / 75 / 100 / 125 / 150 / 200 / 400`),不是固定 step;讀屏名稱走 `labels.zoomOut` / `labels.zoomIn`(DS 預設「縮小」「放大」)〔UD-U1021-20〕
- ⌄ DropdownMenu 內容分兩組:**符合選項在上**(符合寬度 / 符合頁面;文字走 `labels.fitWidth` / `labels.fitPage`,DS 預設中文〔UD-U1021-20〕)/ **preset 百分比在下**,`<DropdownMenuSeparator />` 分組
- 當前 zoom 在 preset 中的那項視覺標示 `bg-neutral-selected`

### 同 flex 列幾何鐵律(`packages/design-system/ds-canonical/references/ui-dev-rules.md` canonical)

`[−]` / `[%input]` / `[+]` 三個 slot **都是 h-field-sm**,統一高度確保 gap 不被 hover bg 吃掉。Toolbar 包在 `<ChromeHeader>`(繼承 page density)內 → h-field-sm 隨 page density 解析(`uiSize.spec.md`:sm 在 md = 28px / lg = 32px)。Button iconOnly size="sm" aspect-square 與 Input size="sm" 同高,視覺嚴格對齊。

### Why inline(不抽獨立 primitive)

目前只 FileViewer 消費。當 PDF / Video viewer 也需要時,再依「建立前必查既有 pattern」原則從 FileViewer 抽出升級為 `patterns/zoom-control/` pattern primitive。

---

## InfoPanel 規則

- **寬度固定 w-80(320px)**——Info panel 使用穩定 measure，避免 metadata 長短改變 viewport；選 320px 是為保留更多 media viewport 空間
- **Header 高度 = `--chrome-header-height`**(隨 page density:48 md / 56 lg)——與 Toolbar 等高,視覺對齊;消費 `<ChromeHeader>`(繼承 page)
- **內容分兩區**:
  - 「說明」Textarea:edit mode = 可編輯 native textarea;**readOnly mode 依 DS Textarea canonical 分兩態** —— **有值** → native `<textarea readOnly>`(仍可聚焦 / 選取 / 複製),**空值** → display `<div>` 顯 emptyDisplay(`-`;field-controls readonly canonical,非 placeholder)
  - 「檔案資訊」`<dl>`:檔名 / 類型 / 大小 / 自訂 metadata 條目
- **預設關閉**,user 主動 toggle(I 鍵 or Info 按鈕);切檔案時 InfoPanel 保持同步顯示下一個 file 的資訊
- **Description 變化持久化**:onBlur 時若 draft 與原值不同,呼叫 `onDescriptionChange(fileId, description)`;consumer 負責寫後端
- **Readonly 時不觸發 onDescriptionChange**;readonly 空值走 display `<div>` 顯 `-`(emptyDisplay),**placeholder(含 `descriptionPlaceholderReadOnly`「尚無說明」)在 readonly 不會顯示** —— placeholder 僅 edit mode 空值時出現(`descriptionPlaceholderEdit`)

---

## Filmstrip 規則

- **僅在 `showFilmstrip === true && files.length > 1` 顯示**
- **Thumb 固定 64×64**——小到能塞 10+ 檔在畫面上,大到能辨識內容
- **縮圖列高 96(`h-24`)含上框線,補 `pt-px`**:置中格 = 96 − 2 = 94(偶數),64 的縮圖上緣落在整數像素(離列頂 17)。不補時置中格 95、縮圖上緣 16.5:影像縮圖瀏覽器把框吸到整數 17、看不出差,非影像縮圖(圖示 + 副檔名)的內容卻比自己的框高 1px(0.1.0-beta.168 BL-647 實量:框 921–984 不變,圖示墨水 944 → 945)。置中格取偶數同頁首(`../../patterns/header-canonical/chrome-header.tsx` `pt-px`,BL-634);不同的是頁首的框線在下、補在框線對面(中線 = 總高 ÷ 2),這裡補在框線同一邊,縮圖框留在改前畫出來的位置(縮圖中線離列頂 49,總高 ÷ 2 = 48)—— 縮圖列跟表格的列一樣以看得到的區域置中,只多補 1px 讓置中格是偶數;頁首為什麼用含線的整框,見 `../../patterns/header-canonical/header-canonical.spec.md`「3. Vertical rhythm」(BL-657)。anatomy 的兩張示意圖照抄同一組 class
- **thumb gap `gap-[var(--layout-space-tight)]`**(density-aware token,非寫死 gap-1)——縮圖列是一整條導覽,緊密 gap 讓它讀成一組
- **當前 thumb**:`ring-2 ring-primary`(明顯 outline);其他 `ring-1 ring-border` + `hover:ring-border-hover`
- **選到就露出來**:目前那張(`aria-current`)置中 —— 切換檔案(點縮圖、← →、程式改 index)、Tab 鍵焦點移到縮圖、視窗縮放都觸發,兩端到底時夾住;用 `horizontal-overflow` 的 `useRevealSelected`(契約與 user 選 B 的原話見 `horizontal-overflow.spec.md`「選到就露出來」)
- **捲動區到邊**:縮圖列左右的 loose 放在捲動內容裡(內層群組),捲動區、箭頭與淡出遮罩都貼縮圖列左右邊 —— 靜止時第一張照樣離左邊 loose,縮圖捲到一半時一路到邊才被切,捲到最左 / 最右才露出 loose(`../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」;BL-632 前 loose 在外層、捲動區內縮一份 loose,縮圖在離邊 loose 處被切、箭頭貼外緣而遮罩從內縮的邊算)
- **消費 `horizontal-overflow` pattern**:隱藏 native scrollbar + fade-mask + scroll arrows(canScroll 時);箭頭的讀屏名稱走 `labels.scrollLeft` / `labels.scrollRight`(2026-11-29;預設「向左捲動」/「向右捲動」= Tabs / ChipGroup 同一句,住 `horizontal-overflow.tsx` `OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS`;FileViewer 的 `labels` 2026-12-01 起逐鍵 → I18nProvider `file-viewer.<鍵>` → DS 預設,BL-087)
- **Thumb 內容**:image 用 `<img object-cover>`;非 image 用 FileText icon + ext label
- **A11y**:整個 strip `role="group"` + `aria-label`,每個 thumb `<button>` + `aria-current`(當前)。**非 `tablist`**——filmstrip 是「選圖導航」非「切換 N 個 tabpanel」,lightbox 單一 viewport 不符 W3C tabs pattern(tab MUST 對應自己的 tabpanel + roving)。對齊 APG grouped-carousel(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/carousel/carousel-pattern.html#L182)

---

## 鍵盤支援

| 鍵 | 行為 | 生效條件 |
|---|------|---------|
| `Esc` | 關閉 viewer;**輸入法組字中的 Esc 不關**(縮放比例 / 描述輸入框用輸入法選字時按的 Esc 是在取消選字);**焦點所在的控件宣告了自己還有一層時那一下歸控件**(全 DS 一條,`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)—— 兩條都由 `../../lib/overlay-escape.ts` `withOverlayEscape` 掛在本元件的 `DialogPrimitive.Content`(2026-10-01)〔UD-U1021-28〕 | Radix Dialog 預設(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L102-L110>) |
| `ArrowLeft` | 上一個檔案 | `files.length > 1` |
| `ArrowRight` | 下一個檔案 | `files.length > 1` |
| `+` / `=` | zoom in(下一個 preset) | `capabilities.zoom === true` |
| `-` | zoom out(上一個 preset) | `capabilities.zoom === true` |
| `0` | 重設 zoom 到 100% | `capabilities.zoom === true` |
| `F` | 符合頁面(fit-page)〔UD-U1021-20〕 | `capabilities.zoom === true` |
| `I` | 切換 InfoPanel | 永遠 |

**帶 `Ctrl` / `Cmd` / `Alt` 的組合不接手**:上表都是單鍵,組合鍵留給瀏覽器與應用程式(尋找、頁面縮放、上一頁;同 `ds-canonical/references/keyboard-model-canonical.md`「修飾鍵組合」列)。`Shift` 不在此列,多數鍵盤的 `+` 要按它。

**焦點在 input / textarea / contentEditable 時不觸發**——避免 user 打字時被快捷鍵劫持(寫入 description 打到 `-` 不應 zoom out)。此排除**僅適用 FileViewer 自管的快捷鍵**(← → / +・−・0 / F / I)。**例外 `Esc`**:由 Radix DismissableLayer 以 document capture-phase 監聽,不受此排除影響 —— 在 InfoPanel description textarea 內按 Esc 仍會關閉整個 viewer(未 blur 的 draft 不觸發持久化)。

---

## 視覺 Token

| 區塊 | Token | 說明 |
|------|-------|------|
| Overlay | `bg-overlay` | 與 Dialog 共用;覆蓋背景頁面 |
| Viewport bg | 無自身 bg(`bg-overlay` 透出) | Q1 2026-04-30 canonical(`file-viewer.tsx`「Q1 mask 透明度」註解):outer 刻意不設 bg,半透明 Overlay 透出 image 周圍,讓使用者知道背後的頁面還在、關掉就回去 |
| Toolbar / Panel / Filmstrip bg | `bg-surface-raised` | chrome 為遮蓋型浮層必須不透明;**不用 bg-surface**(dark = white α8 半透明,outer 透明時失去 backdrop 會洗白)|
| 分隔線 | `border-divider` | Toolbar 底 / InfoPanel 左 / Filmstrip 頂 |
| 檔名文字 | `text-body-lg text-foreground` | Dialog title 同級 |
| 按鈕 | `Button variant="text" size="sm" iconOnly` | viewer chrome 密集 UI 用 text variant(不搶焦點) |
| Thumb 當前選中 | `ring-2 ring-primary` | 選中 canonical(與 DS 其他選中視覺一致) |
| Thumb 預設 | `ring-1 ring-border` + hover `ring-border-hover` | |

**Dark mode**:FileViewer chrome 鎖 dark(`data-theme="dark"` subtree);背景頁面的 theme 不影響 viewer chrome——viewer 是獨立沉浸式 context,類似 Tooltip / 全螢幕影片播放器的 convention。

**Density**:FileViewer **全 surface 繼承 page density**(2026-06-15 移除 lockDensity;只鎖 header 不鎖 body 會左緣不對齊,本元件實例與「lock 放 surface 根」規則住 `density.spec.md`「消費者清單」「Anti-patterns(禁止)」)。chrome-header-height 隨 page(48 md / 56 lg),header 與 body 同密度 → 左緣對齊;Filmstrip `h-24`(96px)+ thumb 64×64 屬媒體展示框尺寸,**刻意不隨 density 放大**(viewer 是展示殼不是工作區)。Toolbar 內 `<Button size="sm">` 與 `<ZoomInput h-field-sm>` 隨 page density(sm 在 md = 28px / lg = 32px)。

---

## 狀態處理的職責邊界

| 狀態 | 處理方式 |
|------|---------|
| **Loading**(圖片載入中) | 由 renderer 自己處理(例:`<img>` 的自然 loading,未來 PDFRenderer 可在內部秀 skeleton)。shell 不提供全頁 loading state(shell / renderer 分工見「Renderer Registry」+「ImageRenderer 規則」) |
| **Empty**(`files.length === 0`) | 不渲染整個 viewer(return null);consumer 透過 `open=false` 控制 |
| **Error**(圖片載入失敗 / renderer crash) | MVP 不處理——renderer 自己處理;未來可加 error boundary 幫 Fallback 兜底 |
| **Unknown file type** | FallbackRenderer 自動兜底,顯示 Empty + 「請下載後檢視」;`allowDownload={false}` 時不提下載(`previewUnavailableNoDownload`)(resolution 順序見「Renderer Registry」) |

**Dark mode**:整個 viewer chrome 鎖 dark,不隨頁面 theme 切。

---

## 禁止事項

- ❌ **不 nested FileViewer**——要在 viewer 內展示另一個檔案,改 filmstrip 切換(filmstrip 的核心用途;viewer 只有一層)
- ❌ **不用 FileViewer 做編輯**——viewer 是**檢視**殼,需 annotate / crop / mask 改用專屬編輯器
- ❌ **不硬寫 shadow-md/lg 等 Tailwind 預設陰影**——用 `shadow-[var(--elevation-N)]` (N ∈ {100,200})(對齊 DS 陰影 token 系統)
- ❌ **不繞過 registry 直接 switch file.mimeType 渲染**——破壞 extensibility,新檔案類型被迫改 shell;一律走 `registerFileRenderer`
- ❌ **不把 toolbar 按鈕順序改成 close → zoom**——違反「影響力遞增」canonical,close always rightmost 是跨 DS 慣例
- ❌ **不自包 TooltipProvider / ThemeProvider**——對齊 DS「元件不得自包 Provider」規則,共享 app-level Provider
- ❌ **不讓 keyboard shortcut 在 input/textarea focus 時觸發**——`+`/`-`/`I` 等與打字衝突,必須排除

---

## A11y 預設

Radix DialogPrimitive 自動處理:
- `role="dialog"`(**不輸出 `aria-modal`**;`react-dialog@1.1.x` 只設 role / `aria-labelledby` / `aria-describedby`,modal 隔離改由下方 focus trap + `hideOthers` 的 `aria-hidden` 達成)。檢視器沒有說明元件,DS 把 Radix 預設的 `aria-describedby` 拿掉(否則指向不存在的 id;規則同 `../Dialog/dialog.spec.md`「A11y 預設」說明綁定)
- `<DialogPrimitive.Title>`(sr-only)自動成 `aria-labelledby` 目標——screen reader 開啟時讀「檔案檢視器:{file.name}」
- Focus trap:焦點**進入 Content 後**鎖在 viewer 內(FocusScope)
- Esc 關閉(Radix DismissableLayer,document capture-phase 監聽)
- Backdrop click 關閉**非** Radix outside-click:Content 為 `fixed inset-0` 全螢幕覆蓋整個 viewport、Overlay 是其後層 sibling,Radix outside-click 不會 fire。實際靠自寫 geometric onClick handler(判斷按下與放開的座標是否都落在預覽內容外 → 才關;內容在哪見「Renderer Registry」內容範圍)

自加的 a11y:
- 所有 iconOnly button 皆有 `aria-label`(中文,跟 DS 其他元件風格一致)
- Filmstrip `role="group"` + `aria-label` + thumb `<button>` + `aria-current`(非 tablist;見「Filmstrip 規則」段理由)
- InfoPanel 用 `<aside aria-label="檔案詳細資訊">` 語意標記
- **關閉後焦點還給開啟者**:FileViewer 由受控 `open` 開、沒有 Radix 觸發點,Radix 沒有東西可還 —— 與 `DialogContent` / `SheetContent` 消費同一支預設 `../../lib/overlay-focus-return.ts` `useTriggerlessFocusReturn`(`../Dialog/dialog.spec.md`「Focus return」):`onOpenAutoFocus` 最先記下當下握著焦點的元素(縮圖 / 「預覽」鈕…);**開啟者住在會跟著關掉的選單裡**(附件列「⋯」選單的「預覽」)→ 改記那個選單的觸發鈕(`persistentOpenerOf`)。`onCloseAutoFocus` 先跑 consumer 的 handler、沒被擋就還,時機同 `../Dialog/dialog.spec.md`「Focus return」:關閉的那一刻、不等收起動畫(`useExitStartFocusReturn` modal 路徑,一併撤掉這次開啟加上的 `aria-hidden`;閘 N-esc-tab-modal 的 FileViewer 那格)(標準 modal:按遮罩收起也還;並存模式 `persistentElements` 為非 modal:按在常駐區收起不搶、仍在卸載時還;指標收起不畫鍵盤框)。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-menu-fileviewer。
- `DialogContent` 固定 `tabIndex={-1}`；`onOpenAutoFocus` 先執行 consumer handler,若未被取消則阻止 Radix 把焦點送到第一個 toolbar control,並主動 `focus({ preventScroll: true })` fullscreen shell。開啟後焦點立即位於 viewer/FocusScope 內,不留在被 `aria-hidden` 的背景 trigger,也不因首個 icon button focus 而誤觸 tooltip。consumer 若有專屬初始焦點可在 handler 中 `preventDefault()` 後自行聚焦。

---

## 相關

- `../Dialog/dialog.spec.md` — 一般 modal 對話框(FileViewer 是 fullscreen variant,直接用 Radix primitive 而非 Dialog wrapper)
- `../DropdownMenu/dropdown-menu.spec.md` — ZoomInput preset / fit 選單消費(取代先前 Popover)
- `../Empty/empty.spec.md` — FallbackRenderer 佈局
- `../AspectRatio/aspect-ratio.spec.md` — Filmstrip thumb 固定比例
- `../ScrollArea/scroll-area.spec.md` — InfoPanel body 高度受限時 scroll(`file-viewer.tsx#InfoPanel`);filmstrip 不用 ScrollArea(刻意走 fade-mask,屬 horizontal-overflow pattern)
- `../../patterns/horizontal-overflow/horizontal-overflow.spec.md` — Filmstrip 水平捲動 + fade mask
- `../../patterns/action-bar/action-bar.spec.md` — Toolbar 按鈕順序 canonical
- `../FileItem/file-item.spec.md` — 上傳清單列元件(與 FileViewer 不同用途,FileItem 是 list item,FileViewer 是 fullscreen preview)
- 本檔修訂沿革(取代 Popover、`autoWidth` 改名、`labels` 可覆寫前、縮圖列捲動、`Esc` 守門合併、不 nested 的舊理由、說明綁定、焦點返回三段經過)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `layoutSpace.spec.md`
