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

**實作基礎**:直接消費 Radix `DialogPrimitive`、不用 DS 的 `<Dialog>` —— FileViewer 要 edge-to-edge 全螢幕(無 viewport inset / 無 rounded-lg / 無寬度檔位上限),`<Dialog>` 的這些預設全要覆寫;直接用 primitive 仍保有 focus trap / Esc / modal 隔離(見「A11y 預設」)。其餘都消費 DS 元件:`<Button>` / `<Input>` / `<Empty>` / `<ButtonDivider>` / `<AspectRatio>` / `<Textarea>` / `<Field>`+`<FieldLabel>` / `<DescriptionList>` / `<ScrollArea>` / `<DropdownMenu>` / `<ChromeHeader>` / `ItemInlineActionButton` + `patterns/horizontal-overflow`。

**Layout Family**:**非上述 family — composite / multi-region**(Toolbar + Viewport + 可選 InfoPanel + 可選 Filmstrip)。見下「Layout Family Rationale」段。

FileViewer 的完整行為 contract 是 fullscreen modal、zoom/download/close toolbar、多檔 filmstrip、← → 切換、Esc 關閉與 I 切換 info panel；缺任一入口都視為同一 viewer workflow 的斷鏈。

**例外:與 AI agent 並存**(`coexistence`)——那一塊留在旁邊可以操作,檢視器不擋它;什麼時候傳、範圍怎麼給見 `../AppShell/app-shell.spec.md` 與 `../Dialog/dialog.spec.md`。

---

## Layout Family Rationale

**不套用 Family 1/2/3/4**:那幾種是單列、單行或一格輸入,FileViewer 是多區的全螢幕殼(工具列 + 預覽區 + 可選側欄 + 可選底列),目前系統內唯一、沒有共用需求。日後新增其他 fullscreen viewer 再考慮升成共用 family / pattern。

---

## Consistency Audit Rationale(偏離 canonical 說明)

根據 `packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md`「Consistency 類稽核」protocol,列出本元件偏離系統 canonical 的地方與理由:

| 偏離點 | Canonical | 本元件做法 | 理由 |
|--------|-----------|-----------|------|
| Overlay 浮層 | 一般 modal 用 `<Dialog>` | 直接消費 `DialogPrimitive` | 見「定位」實作基礎 |
| Theme 鎖定 | 一般元件繼承頁面 theme | Content 內包 `data-theme="dark"` subtree | 見「視覺 Token」的 Dark mode |
| Anatomy 5-story | 一般 Inspector 只切一個維度 | 5 個都保留;Inspector 多個開關並列(showFilmstrip × readOnly × allowDownload × filesCount) | 決策維度比一般元件多,並列讓 reviewer 一次看到「配置 → 結果」,StateBehavior 再補場景矩陣 |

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
- **Toolbar 與 InfoPanel 標頭高 = `--chrome-header-height`**:兩者都消費 `<ChromeHeader>`、跟著頁面密度(數值與為什麼不鎖見「視覺 Token」的 Density),tsx 不硬寫 height;border / padding / dismiss / tabsSlot 的跨家族契約住 `patterns/header-canonical/header-canonical.spec.md`(Chrome header,Fixed-h 家族)
- **Viewport `flex-1`**——填滿剩餘空間;InfoPanel 透過 `w-80 shrink-0` 從右側切出,不吃 viewport 自然寬
- **Prev/Next arrows 絕對定位**——避免 layout shift,只在 `files.length > 1` 渲染

---

## Toolbar 三分區

工具列分**左、中、右三區**,這是檢視器自己的分法(一般操作列由左到右的順序見 `patterns/action-bar/action-bar.spec.md`「二、標準結構」):

| 區 | 職責 | FileViewer 對應 |
|---|---|---|
| **左 Context** | 告訴 user「在看什麼」| File type icon + file name(occupy 可用寬度 truncate) |
| **中 Data operation** | 對當前資料的控制 | ZoomInput(`[−][%][+][⌄]`) |
| **右 Action** | session-level 影響力遞增的動作 | Info → Download → Close(見下「順序」)。檔案不在同一網域時必須傳 `onDownload` 自己接,預設做法會變成開新分頁 |

**File-type icon 顏色規則**:icon 代表 filename 的**意象**(「這是什麼檔」),依本 DS「icon 與 label 同色」原則走 `text-foreground`,**不走** `text-fg-muted`(後者是裝飾性 / 輔助 icon 的色階)。用哪一顆見「Filmstrip 規則」的 Thumb 內容。

### 按鈕順序(canonical triangulation)

**順序:zoom → info → download → close**,依影響力由小到大。這是檢視器自己的順序:操作列一般是業務操作在左、固定工具在右(`patterns/action-bar/action-bar.spec.md`「二、標準結構」),這裡只有一個業務操作(下載),排在 × 前面【AI 推導】。× 永遠最右(`patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button(close X)」):

- **zoom** — 只動同一張檔案的顯示
- **info** — 切換附加資訊面板,不破壞現有內容
- **download** — 把內容搬出 viewer,不可逆
- **close** — 結束整個 viewing session

**關了再開,留下什麼**:資訊面板沿用上次的開合;縮放不沿用,重新符合頁面;uncontrolled 的 index 回到 `initialIndex`(`file-viewer.tsx` 開啟 effect)。關閉只卸載 `DialogContent` 子樹,外層 FileViewer 恆掛載。

**開著時清單變了**【AI 推導】(uncontrolled 的 index):看的是檔案、不是第幾個 → 跟著同一個檔(`id`),前面多了、少了都不換檔;正在看的那個被拿掉 → 留在同一個位置,是最後一個就往前一個。舊的檔案一個都不剩(整份換掉、資料晚到)→ `initialIndex`。位置變了才通知 `onIndexChange`。產品自己管 `index` 時照產品的,只有超出清單時停在最後一個並通知。跟著同一個檔同 [lightGallery](https://unpkg.com/lightgallery@3.0.0/lightgallery.es5.js) `updateSlides`。閘 `scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` `viewer-list-change`。

### Dismiss canonical(Close X)

Toolbar 右側與 InfoPanel 標頭的 × **都走 `<Button iconOnly dismiss size="sm" />`**。為什麼用 Button 不用 Inline Action → `../../patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」;外觀與什麼才算關閉 → `../Button/button.spec.md`「`dismiss` prop 規則(X close 專用)」。

### Prev/Next 檔案切換(idle-fade)

viewport 左右的 `<` `>` 切檔案箭頭**預設 opacity-0**:滑鼠在預覽區移動就出現,停住 **2.5s** 自動淡出,離開立即隱藏(計時在 `file-viewer.tsx`)。淡出只收樣子、照樣按得到:看久一點再按同一個位置,還是換檔、不會關掉檢視器【AI 推導】。

- **理由**:常駐箭頭干擾 media(檔案)閱讀。用 JS 計時而不是純 CSS `group-hover`,停留時才能也淡出;輪播(`components/Carousel/carousel.spec.md`)則是滑鼠在上面就一直顯示
- **a11y**:鍵盤聚焦時強制顯示(`has-[:focus-visible]:opacity-100` + `pointer-events-auto`)。不用 `focus-within`:滑鼠點過箭頭也會成立,箭頭就不再隨 2.5s 淡出(理由的住所 = `../../patterns/element-anatomy/item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)
- **邊界**:第一/最後一張時收起、不佔點擊(滑鼠按到底立刻不見,避免視覺噪音),多按的那一下不關檢視器【AI 推導】;用鍵盤按到底的那一顆留著、變成可聚焦的停用,焦點離開才收 —— 同 `../Carousel/carousel.spec.md`「Arrow 行為」與 `../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」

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

**Capability 宣告**:Renderer 透過 `onCapabilitiesChange(caps)` 告訴 shell 當前支援哪些功能,shell 據此決定 toolbar 內容。目前只有 `zoom: boolean` 有作用;`rotate` / `pageNumber`(頁碼導覽)是預留的型別,shell 還沒有對應的控件。

**擴充範例**:
```ts
registerFileRenderer({
  id: 'pdf',
  canRender: (f) => f.mimeType === 'application/pdf',
  component: PDFRenderer, // 消費 react-pdf,emit pageNumber capability
})
```

**內容範圍**:透明的地方點了會關,不透明的地方點了不關(user 2026-12-24 看圖後選定「就照你建議」)。透明 = 看得到背後的遮罩;不透明 = 檢視器的內容。預覽元件在內容最外層標 `data-file-content`(圖片本身、文件的紙張;標好幾個就取合起來的外框),從範圍內按下拖出去(選文字、拖曳放大的圖)也不關。一個都沒標 = 檢視器不知道哪裡是空白,點預覽區不關(仍可按 × 或 `Esc`)。內建的已標好:看得到圖時是圖片本身,看不到內容時是整塊檢視區。

---

## ImageRenderer 規則

- 消費 `react-zoom-pan-pinch`(zoom + pan 行為 primitive,無 UI)；DS 自己擁有 toolbar、倍率顯示與 fit policy
- **圖 render 走 natural size**(不 object-contain):transform scale 管實際顯示大小;避免 CSS pre-scale 跟 transform scale 雙重縮放導致 fit-to-* 算法混淆
- **onLoad 自動 fit-to-page**:取寬、高比例較小的那個當倍率,透過 `onZoomChange` 回報 shell 顯示真實倍率(例:40%);先看見完整內容,不是固定 100%。**邊界**:倍率最小 10%,更大的圖仍會溢出;倍率捨去到整數,留約 1% 空隙保持上下左右對稱(`image-renderer.tsx` `clampToPct`)
- **圖片後面墊白底**(`data-theme="light"` 的 `bg-surface`),大圖與縮圖列的縮圖都墊:背景透明的圖多半畫給白紙看,深色線條直接放在深色底上會看不到(user 2026-12-24「左邊還不錯啊」,看的是「底照舊、圖後面墊白底」)。圖片載入後才墊,載入中不會先閃一塊白;不透明的照片看不出差別。代價:背景透明、線條是白色的圖會看不清楚
- **zoom = 100% 語義 = natural pixel size**(使用者說「放到 100%」預期看到的是原圖每一個像素),不是 CSS-contained 的 fit scale
- Scroll wheel 縮放;圖片超出檢視區時可拖曳 pan
- **滑鼠滾一格約 3%**(原 10% 在連續滾動時跳幅過大);觸控板兩指捲動的小步照捲動量等比變小。套件的 `wheel.step` 會乘上這一下的捲動量(一格 = 100),所以滾輪寫 `0.0003`,寫成 `0.03` 一格會從 83% 跳到 383%;`smooth` 不關,關了觸控板每個小步都算一整格
- **觸控板捏合跟著手指走**:一下的捲動量只有個位數,照滾輪的值幾乎不動,所以另用 `0.03`。瀏覽器把捏合送成帶 `ctrlKey` 的捲動;鍵盤沒有真的按著 Ctrl、一下不到 50 的才算捏合(跟 Storybook 流程畫布同一套分法),按著 Ctrl 滾滑鼠照滾輪一格算
- **縮放以哪一點為中心**:滾輪 / 觸控板捏合 → **游標位置**(看哪裡就放大哪裡);其餘(± 按鈕、倍率選單、符合寬度 / 頁面、打字、`0` 鍵、雙擊)沒有游標位置 → **內容重新置中**,走 `api.centerView(targetScale, 200)`,**不自算 `setTransform`**(動畫期間讀到舊的 positionX 會漂)。≤100% 時自動置中(`centerZoomedOut: true`),內容不停在容器角落
- **圖自己縮放後回報的百分比不拿來置中**,只有工具列與鍵盤改的才置中:頁面忙時工具列的數字慢半拍,照那個舊數字置中會把圖拉回去,工具列也停在舊數字
- **置中動畫還在走就動手**(滾、捏、拖曳、按著不放,滑鼠與觸控都是):動畫當場停,圖留在那一刻的倍率,工具列同一刻換成那個百分比,不停在按 + 的數字
- Min scale 10%,max scale 400%
- **雙擊 = toggle fit-page ↔ 100%**(看全貌 ↔ 看原尺寸):當前倍率在 fit-page ±5pt 內 → 100%;否則 → 回 fit-page。`0` 鍵則固定重設 100%
- **換檔時 shell 不重設 zoom**:renderer 自己看 `file.url`,重 fit-page;圖在快取裡、`onLoad` 不觸發時也要(`<img complete>` 主動觸發)

### 畫布自適應(container resize reflow,2026-07-08 codify — 原只活在 code 註解)

**單一咽喉點 invariant**:自適應只聽**畫布容器自身的 `ResizeObserver`**(`image-renderer.tsx`),**禁**改聽 `window resize`。視窗與 RWD 斷點、InfoPanel 開合(右側 320px)、Filmstrip 顯示 / 隱藏、裝置旋轉、瀏覽器縮放都會改變容器尺寸,一條路全涵蓋、免逐源接線;檔案切換不走這裡(`file.url` → 重 fit-page)。

**Resize 時的行為分流**(rAF 合併連續觸發):
- **fit mode(fit-page / fit-width)** → 重算 fit scale 並套用(使用者選的是「放得下」這個意圖)
- **manual zoom** → **scale 不變 + 視覺中心點保持**(使用者正在看某個細節,不該被移走):以「舊容器中心對到的內容點」反推新 position(`setTransform` 同步無動畫);禁什麼都不做 —— 座標是絕對值,容器變窄內容就偏左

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

**⌄ 的寫法**:Input `endSlot` 包 `<DropdownMenuTrigger asChild>` + `<ItemInlineActionButton icon={ChevronDown}>`,不用宣告式 `endAction`(chevron 同時是選單觸發鈕,要 asChild 掛 trigger 行為)。規則同 `../../patterns/element-anatomy/inline-action.spec.md`「Escape hatch」:不傳 `size`(Input 把 slot 包在 `RowSizeProvider` 裡,跟著 Input 的 sm)、外包 Tooltip(名稱同 `aria-label`;TooltipTrigger 放最內側),與旁邊的 ± 一樣滑過有提示。

### 互動規則

- 直接輸入數字 + Enter 套用,小數四捨五入成整數(`12.5%` → 13);全形照 `../NumberInput/number-input.spec.md`「邊界案例」;輸入非法值 blur 時還原為上一個有效值
- 範圍 **10–400**(對齊 `ImageRenderer.MIN_SCALE = 0.1` / `MAX_SCALE = 4.0`);± 按鈕在邊界 disabled
- ± 按鈕跳到下一個 preset(`10 / 25 / 50 / 75 / 100 / 125 / 150 / 200 / 400`),不是固定 step;讀屏名稱走 `labels.zoomOut` / `labels.zoomIn`(DS 預設「縮小」「放大」)〔UD-U1021-20〕
- ⌄ DropdownMenu 內容分兩組:**符合選項在上**(符合寬度 / 符合頁面;文字走 `labels.fitWidth` / `labels.fitPage`,DS 預設中文〔UD-U1021-20〕)/ **preset 百分比在下**,`<DropdownMenuSeparator />` 分組
- 當前 zoom 在 preset 中的那項視覺標示 `bg-neutral-selected`

### 同 flex 列幾何鐵律(`packages/design-system/ds-canonical/references/ui-dev-rules.md` canonical)

`[−]` / `[%input]` / `[+]` 三個 slot **都是 h-field-sm**(Button iconOnly size="sm" 與 Input size="sm" 同高),間距才不會被滑過的底色吃掉;跟著頁面密度,數值見「視覺 Token」的 Density。

### Why inline(不抽獨立 primitive)

目前只 FileViewer 消費。當 PDF / Video viewer 也需要時,再依「建立前必查既有 pattern」原則從 FileViewer 抽出升級為 `patterns/zoom-control/` pattern primitive。

---

## InfoPanel 規則

- **寬度固定 w-80(320px)**——metadata 長短不改變預覽區寬度,也多留空間給預覽
- **內容分兩區**:
  - 「說明」Textarea:edit mode = 可編輯 native textarea,空值顯 `descriptionPlaceholderEdit`;**readOnly mode** 有值 → native `<textarea readOnly>`(仍可聚焦 / 選取 / 複製),**空值** → display `<div>` 顯 `-`(emptyDisplay,field-controls readonly canonical)—— **placeholder(含 `descriptionPlaceholderReadOnly`「尚無說明」)在 readonly 不會顯示**
  - 「檔案資訊」`<dl>`:檔名 / 類型 / 大小 / 自訂 metadata 條目
- **預設關閉**,user 主動 toggle(I 鍵 or Info 按鈕);切檔案時 InfoPanel 保持同步顯示下一個 file 的資訊
- **Description 變化持久化**:onBlur 時若 draft 與原值不同,呼叫 `onDescriptionChange(fileId, description)`,consumer 負責寫後端;readonly 時不觸發。正在改時外面換了說明(晚存完、別人改了),先留使用者打的字;沒有要改就換成新的,規則同 `../DatePicker/date-picker.spec.md`「Typed input」

---

## Filmstrip 規則

- **僅在 `showFilmstrip === true && files.length > 1` 顯示**
- **Thumb 固定 64×64**——小到能塞 10+ 檔在畫面上,大到能辨識內容
- **縮圖列高 96(`h-24`)含上框線,補 `pt-px`**:置中格變 94(偶數),64 的縮圖上緣落在整數像素(離列頂 17);不補時非影像縮圖(圖示 + 副檔名)的內容會比自己的框高 1px。補在框線同一邊、跟頁首相反(頁首補在框線對面):縮圖列跟表格的列一樣以看得到的區域置中(縮圖中線離列頂 49,不是總高 ÷ 2 的 48),頁首為什麼用含線的整框見 `../../patterns/header-canonical/header-canonical.spec.md`「3. Vertical rhythm」。anatomy 的兩張示意圖照抄同一組 class
- **thumb gap `gap-[var(--layout-space-tight)]`**:縮圖列是一整條導覽,緊密間距讓它讀成一組
- **當前 thumb**:`ring-2 ring-primary`(明顯 outline);其他 `ring-1 ring-border` + `hover:ring-border-hover`
- **鍵盤焦點框往內畫**(`focus-ring-inset`):縮圖列捲到邊時,邊上那張緊貼裁切邊、淨空 0;判準 → `ds-canonical/references/focus-canonical.md`「問題二:畫在外面還是裡面?」
- **選到就露出來**:目前那張(`aria-current`)置中 —— 切換檔案(點縮圖、← →、程式改 index)、Tab 鍵焦點移到縮圖、視窗縮放都觸發,兩端到底時夾住;用 `horizontal-overflow` 的 `useRevealSelected`(契約與 user 選 B 的原話見 `horizontal-overflow.spec.md`「選到就露出來」)
- **捲動區到邊**:縮圖列左右的 loose 放在捲動內容裡(內層群組),捲動區、箭頭與淡出遮罩都貼縮圖列左右邊 —— 靜止時第一張照樣離左邊 loose,縮圖捲到一半時一路到邊才被切,捲到最左 / 最右才露出 loose(`../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)
- **消費 `horizontal-overflow` pattern**:隱藏 native scrollbar + fade-mask + scroll arrows(canScroll 時);箭頭的讀屏名稱走 `labels.scrollLeft` / `labels.scrollRight`(預設「向左捲動」/「向右捲動」,住 `horizontal-overflow.tsx` `OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS`)。FileViewer 的 `labels` 逐鍵解析:prop → I18nProvider `file-viewer.<鍵>` → DS 預設(BL-087)
- **Thumb 內容**:有真的縮圖就用縮圖(`<img object-cover>`):`FileInfo.thumbnailSrc`(跟 FileItem 同名同義,哪種檔案都能給),圖片檔沒給就用 `url`。user 2026-12-24:「這些都是還不支援檔案縮圖時的 placeholder,如果有真的檔案縮圖應該還是使用檔案縮圖為主，對吧？」沒有縮圖、或圖片載入失敗,用同一個圖示 + 副檔名(user 2026-12-24「符合我們一致的ds設計語言就照你建議」),兩者同色(`text-fg-muted`)、相距 2px(`gap-0.5`)、整組置中;字級見 `../../tokens/typography/typography.spec.md` 的 `text-footnote`,沒有副檔名的寫 `labels.extensionFallback`(預設「檔」)。user 2026-12-24 看過只放圖示的樣子之後:「然後我覺得 file viewer 的縮圖的placeholder還是可以照舊加上 label確保樣式一樣符合ds一致的設計語言」
  - 圖示照檔案種類選最接近的一顆,對照只有一份:`../../lib/file-type-icon.ts`(照副檔名,認不得的用一般檔案)。同類產品也照檔案種類換圖示、認不得的給一般檔案:[Uppy](https://unpkg.com/@uppy/dashboard@6.0.4/src/utils/getFileTypeIcon.tsx)、[Atlassian](https://unpkg.com/@atlaskit/media-ui@31.21.0/dist/es2019/mime-type-icon.js)、[Fluent](https://unpkg.com/@fluentui/react-file-type-icons@8.18.4/lib/FileTypeIconMap.js)
  - 跟 FileItem 的縮圖只共用這一份對照。這裡是切換檔案的按鈕,那裡是列前面的識別圖、不寫字(`../FileItem/file-item.spec.md`「Mode」),框、大小、選中與焦點各照各的規格
  - 同一個檔案在工具列、看不到內容的版面、縮圖列是同一顆【AI 推導】
  - `thumbnailSrc` 載入失敗就用圖示 + 副檔名,圖片檔也不退回 `url`【AI 推導】:FileItem 也是一個來源、失敗就換圖示;給縮圖常是因為原圖大,退回去等於為了一格 64 又抓原圖。讀屏名稱不加失敗(檔案本身還打得開,下一條只管 `url`)
  - 圖示固定 20,不照 Avatar 放圖示的比例跟著 64 放大。user 2026-12-24:「圖二這個的圖示按照原本的大小就好」(圖二 = 縮圖列,原本 = 20)
- **圖片載入失敗的縮圖**:讀屏名稱在檔名後加上「圖片載入失敗。」(`imageLoadFailedNoDownload`);再選到那一張時跟大圖一起重新載入
- **A11y**:整個 strip `role="group"` + `aria-label`,每個 thumb `<button>` + `aria-current`(當前)。**非 `tablist`**——filmstrip 是「選圖導航」非「切換 N 個 tabpanel」,lightbox 單一 viewport 不符 W3C tabs pattern(tab MUST 對應自己的 tabpanel + roving)。對齊 APG grouped-carousel(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/carousel/carousel-pattern.html#L182)

---

## 鍵盤支援

| 鍵 | 行為 | 生效條件 |
|---|------|---------|
| `Esc` | 關閉 viewer;有幾種情況那一下不關(見下) | 永遠 |
| `ArrowLeft` | 上一個檔案 | `files.length > 1` |
| `ArrowRight` | 下一個檔案 | `files.length > 1` |
| `+` / `=` | zoom in(下一個 preset) | `capabilities.zoom === true` |
| `-` | zoom out(上一個 preset) | `capabilities.zoom === true` |
| `0` | 重設 zoom 到 100% | `capabilities.zoom === true` |
| `F` | 符合頁面(fit-page)〔UD-U1021-20〕 | `capabilities.zoom === true` |
| `I` | 切換 InfoPanel | 永遠 |

**帶 `Ctrl` / `Cmd` / `Alt` 的組合不接手**:上表都是單鍵,組合鍵留給瀏覽器與應用程式(尋找、頁面縮放、上一頁;同 `ds-canonical/references/keyboard-model-canonical.md`「修飾鍵組合」列)。`Shift` 不在此列,多數鍵盤的 `+` 要按它。

**快捷鍵只在焦點落在檢視器裡(或不在任何地方)時接手**:與 AI agent 並存時,在旁邊那一區按方向鍵、`+`、`F` 不會動到檢視器(`file-viewer.tsx` 鍵盤處理)。**焦點在 input / textarea / contentEditable 時也不觸發**:寫說明打到 `-` 不該縮小。

**`Esc` 在輸入框裡照樣關**(Radix 在 document 捕獲階段監聽,不受上一段排除影響):在沒改過的說明欄按 Esc 就關閉整個 viewer。**這幾種情況那一下不關**:
- 焦點在 Toast 裡 → 只離開 Toast,再按一下才關(`../Toast/toast.spec.md`「A11y 預設」)。
- 從檢視器開出來的另一層還開著(例:倍率選單、按鈕的提示)→ 先關那一層。
- 輸入法組字中(縮放比例 / 說明欄選字時的 Esc 是取消選字)。
- 焦點所在的控件宣告了自己還有一層 → 那一下歸控件(全 DS 一條,`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」;與上一種都由 `../../lib/overlay-escape.ts` `withOverlayEscape` 掛上)〔UD-U1021-28〕。**說明改過、還沒存**就是這一種:第一下回到存著的那一份、viewer 不關,第二下才關;打到一半的字不會存。**縮放比例打了、還沒按 `Enter`** 也是:第一下回到目前的比例。
- 並存時焦點在旁邊的 AI 面板裡 → 那一下歸面板(`../AgentPanel/agent-panel.spec.md`「Esc 與關閉語意」)。

---

## 視覺 Token

| 區塊 | Token | 說明 |
|------|-------|------|
| Overlay | `bg-overlay` | 與 Dialog 共用;覆蓋背景頁面 |
| Viewport bg | 無自身 bg(`bg-overlay` 透出) | outer 刻意不設 bg,半透明 Overlay 透出 image 周圍,讓使用者知道背後的頁面還在、關掉就回去 |
| 看不到內容時的檢視區 | `bg-surface-raised` | 照「Surface 分層」(`../../tokens/color/color.spec.md`),跟工具列同一個底,背後頁面不會跟說明混在一起;點了不關照「內容範圍」 |
| Toolbar / Panel / Filmstrip bg | `bg-surface-raised` | chrome 為遮蓋型浮層必須不透明;**不用 bg-surface**(dark = white α8 半透明,outer 透明時失去 backdrop 會洗白)|
| 分隔線 | `border-divider` | Toolbar 底 / InfoPanel 左 / Filmstrip 頂 |
| 檔名文字 | `text-body-lg text-foreground` | Dialog title 同級 |
| 按鈕 | `Button variant="text" size="sm" iconOnly` | viewer chrome 密集 UI 用 text variant(不搶焦點) |
| Thumb 當前選中 | `ring-2 ring-primary` | 選中 canonical(與 DS 其他選中視覺一致) |
| Thumb 預設 | `ring-1 ring-border` + hover `ring-border-hover` | |

**Dark mode**:FileViewer chrome 鎖 dark(`data-theme="dark"` subtree);背景頁面的 theme 不影響 viewer chrome——viewer 是獨立沉浸式 context,暗色讓圖片 / media 顯色正確,類似 Tooltip / 全螢幕影片播放器的 convention。

**Density**:FileViewer **全 surface 繼承 page density**,不鎖(只鎖 header 不鎖 body 會左緣不對齊;本元件實例與「lock 放 surface 根」規則住 `density.spec.md`「消費者清單」「Anti-patterns(禁止)」)。chrome-header-height 48(md)/ 56(lg),Toolbar 內的 Button 與 ZoomInput(sm)28 / 32。Filmstrip `h-24`(96px)+ thumb 64×64 屬媒體展示框尺寸,**刻意不隨 density 放大**(viewer 是展示殼不是工作區)。

---

## 狀態處理的職責邊界

| 狀態 | 處理方式 |
|------|---------|
| **Loading**(圖片載入中) | 由 renderer 自己處理(例:`<img>` 的自然 loading,未來 PDFRenderer 可在內部秀 skeleton);shell 不提供全頁 loading state |
| **Empty**(`files.length === 0`) | 不渲染整個 viewer(return null);consumer 透過 `open=false` 控制 |
| **圖片載入失敗** | 換成跟不支援的檔案同一個版面,說明用「圖片載入失敗。請下載後檢視。」(`imageLoadFailed`);`allowDownload={false}` 時只留「圖片載入失敗。」(`imageLoadFailedNoDownload`)。縮放控制收掉;切到別的檔再切回來會重新載入。整塊內容藏起再打開(React `Activity`、重新載入)時說明與縮圖的圖示留著、背景再抓一次,抓得到才換成圖【AI 推導】:直接重新載入,還是壞的會先閃一張破圖 |
| **renderer 執行出錯** | shell 不處理,由 renderer 自己處理 |
| **Unknown file type** | FallbackRenderer 自動兜底,用 Empty 顯示檔名與「請下載後檢視」(長相照 `../Empty/empty.spec.md`,檢視器只給底色與深色主題);`allowDownload={false}` 時不提下載(`previewUnavailableNoDownload`)(resolution 順序見「Renderer Registry」) |

---

## 禁止事項

- ❌ **不 nested FileViewer**——要在 viewer 內展示另一個檔案,改 filmstrip 切換(filmstrip 的核心用途;viewer 只有一層)
- ❌ **不用 FileViewer 做編輯**——viewer 是**檢視**殼,需 annotate / crop / mask 改用專屬編輯器
- ❌ **不硬寫 shadow-md/lg 等 Tailwind 預設陰影**——用 `shadow-[var(--elevation-N)]` (N ∈ {100,200})(對齊 DS 陰影 token 系統)
- ❌ **不繞過 registry 直接 switch file.mimeType 渲染**——破壞 extensibility,新檔案類型被迫改 shell;一律走 `registerFileRenderer`
- ❌ **不把 toolbar 按鈕順序改成 close → zoom**——違反「按鈕順序」那一段,× 永遠最右
- ❌ **不自包 TooltipProvider / ThemeProvider**——對齊 DS「元件不得自包 Provider」規則,共享 app-level Provider
- ❌ **不讓 keyboard shortcut 在 input/textarea focus 時觸發**(見「鍵盤支援」)

---

## A11y 預設

Radix DialogPrimitive 自動處理:
- `role="dialog"`(**不輸出 `aria-modal`**,`react-dialog@1.1.x`);modal 隔離靠 focus trap(焦點進入 Content 後鎖在 viewer 內)+ `hideOthers` 對背景加 `aria-hidden`。檢視器沒有說明元件,DS 把 Radix 預設的 `aria-describedby` 拿掉(否則指向不存在的 id;規則同 `../Dialog/dialog.spec.md`「A11y 預設」說明綁定)
- `<DialogPrimitive.Title>`(sr-only)自動成 `aria-labelledby` 目標——screen reader 開啟時讀「檔案檢視器：{file.name}」
- Esc 關閉(不關的情況見「鍵盤支援」)
- Backdrop click 關閉**非** Radix outside-click:Content 為 `fixed inset-0` 蓋滿整個 viewport,Radix outside-click 不會 fire。實際靠自寫 geometric onClick handler(判斷按下與放開的座標是否都落在預覽內容外 → 才關;內容在哪見「Renderer Registry」內容範圍)

自加的 a11y:
- 所有 iconOnly button 皆有 `aria-label`(中文,跟 DS 其他元件風格一致)
- InfoPanel 用 `<aside aria-label="檔案詳細資訊">` 語意標記
- **換檔與看不到內容時念出來**:焦點留在檢視器本體上,對話框的名字換了讀屏也不會再念,所以用不打斷的播報區(`role="status"`):
  - 換檔(← →、左右箭頭鈕、縮圖、程式改 `index`)→ 看不到的播報區念「2 / 3:檔名」,跟縮圖鈕的讀屏名稱同一句;剛打開時不念,對話框的名字已經有檔名。
  - 圖片載入失敗、不支援的檔案 → 念畫面上那句說明,每換一個檔念一次;檔名由上一條念,不重複。那一句自己就是播報區,字只有一份:另放一份給讀屏,逐段瀏覽時同一句會碰到兩次。
  - 三家同一種做法:[lightGallery](https://unpkg.com/lightgallery@3.0.0/lightgallery.es5.js) `announceSlide`「Image X of Y」、[Swiper](https://unpkg.com/swiper@14.5.0/modules/a11y.mjs) `slideLabelMessage`「{{index}} / {{slidesLength}}」、[yet-another-react-lightbox](https://unpkg.com/yet-another-react-lightbox@3.33.2/dist/index.js) 投影片區 `aria-live="polite"`。
  - 閘 `scripts/gates/browser/overlay-shortcut-scope-invariant.mjs` `viewer-says-notice` / `viewer-says-file`
- **關閉後焦點還給開啟者**:規則與時機住 `../Dialog/dialog.spec.md`「Focus return」,同一支 `../../lib/overlay-focus-return.ts` `useTriggerlessFocusReturn`(FileViewer 由受控 `open` 開、沒有 Radix 觸發點)。開啟者住在會跟著關掉的選單裡(附件列「⋯」選單的「預覽」)→ 還給那個選單的觸發鈕;並存時按在常駐區收起不搶焦點,仍在卸載時還。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-menu-fileviewer、N-esc-tab-modal
- **開啟後焦點落在檢視器本體**(`DialogContent` `tabIndex={-1}`),不送到第一個 toolbar 按鈕(會誤觸它的 tooltip)、也不留在被 `aria-hidden` 的背景。要別的初始焦點:在 `onOpenAutoFocus` 裡 `preventDefault()` 後自行聚焦

---

## 相關

- `../Dialog/dialog.spec.md` — 一般 modal 對話框(FileViewer 是 fullscreen variant,直接用 Radix primitive 而非 Dialog wrapper)
- `../DropdownMenu/dropdown-menu.spec.md` — ZoomInput preset / fit 選單消費(取代先前 Popover)
- `../Empty/empty.spec.md` — FallbackRenderer 佈局
- `../AspectRatio/aspect-ratio.spec.md` — Filmstrip thumb 固定比例
- `../ScrollArea/scroll-area.spec.md` — InfoPanel body 高度受限時 scroll(`file-viewer.tsx#InfoPanel`);filmstrip 不用 ScrollArea(刻意走 fade-mask,屬 horizontal-overflow pattern)
- `../../patterns/horizontal-overflow/horizontal-overflow.spec.md` — Filmstrip 水平捲動 + fade mask
- `../../patterns/action-bar/action-bar.spec.md` — 一般操作列的順序與分隔線(檢視器的順序見「按鈕順序」)
- `../FileItem/file-item.spec.md` — 上傳清單列元件(與 FileViewer 不同用途,FileItem 是 list item,FileViewer 是 fullscreen preview)
- 本檔修訂沿革(取代 Popover、`autoWidth` 改名、`labels` 可覆寫前、縮圖列捲動、`Esc` 守門合併、不 nested 的舊理由、說明綁定、焦點返回三段經過)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/file-viewer.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `aspect-ratio.spec.md`
- `file-item.spec.md`
