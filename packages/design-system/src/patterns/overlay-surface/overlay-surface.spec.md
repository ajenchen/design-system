---
pattern: overlay-surface
internal: true
family: composite  # composes SurfaceHeader/Body/Footer,非 Family 1-4 row element
scope: overlay / 常駐面板 / 頁面置底按鈕列的 shell sub-components (SurfaceHeader / SurfaceBody / SurfaceFooter + padding SSOT) — DS 元件內部消費(誰在用以 import 為準,不在這裡列舉:列舉一定會漏、會過期);非 DS 元件經 subpath 包裝後使用(ui-development.md「Internal primitive」:internal ≠ 禁用);HoverCard 未納入,見「何時不用」
---

<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; 本檔未附出處清單。 -->

# Overlay Surface 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> 多個 overlay 元件共用的結構 SSOT(誰在用以 import 為準,見檔頭 scope;本檔不列舉)。定義 SurfaceHeader / SurfaceBody / SurfaceFooter 的結構、清單當內文、底部區域、捲動、關閉與焦點;標題字級、標題列高度、控件與 × 的尺寸住 `./overlay-chrome-sizing.spec.md`。多 overlay 元件消費,scope 本質 > 單一 pattern。

## 定位

Dialog、Sheet、Popover 等浮層的**結構化 sub-components 共用 primitive**——Header / Body / Footer 的內距與分隔線只在這裡定,消費元件不自寫 padding token。

**Layout Family**:非上述 family — structural container primitive(不是 element-level layout,是 surface-level 分區)。

**Consumers**:誰在用以 import 為準(檔頭 scope),本檔不列舉(列舉會漏、會過期)。任何其他有標題列 / 內文 / 底部的「elevation-200 浮層」(如 Drawer)都應消費本 primitive。

### 新浮層照哪裡做

先判它屬於哪一欄,再照那一欄做;數值、例外與理由只住最右欄那一處,本表只給結論。

| | 擋住頁面(Dialog / Sheet) | 不擋頁面、點了打開(Popover) | 滑過出現的卡片(HoverCard) | 規則住處 |
|---|---|---|---|---|
| 底色、邊框、圓角、陰影 | Dialog 同右一欄;Sheet 貼齊視窗邊 → 不圓角、只有朝內那一邊有 `border-divider` | `bg-surface-raised`、`border-border`、`rounded-lg`、`--elevation-200` | 同左(`HOVER_CARD_SURFACE_CLASS`;溢出清單用深色的 `HOVER_CARD_TOOLTIP_SURFACE_CLASS`) | `../../tokens/elevation/elevation.spec.md`「浮層共用樣式」、`../../tokens/radius/radius.spec.md`「四檔」 |
| 開在哪、最高多高、疊在誰上面 | Dialog 置中、離所在區塊四邊至少 48;Sheet 貼邊 | 離觸發點 8、離視窗邊 8,放不下由 DS 改擺 | 同左 | `../../tokens/elevation/elevation.spec.md`「擺放」「浮層高度上限」「疊放順序」 |
| 標題列、內文、底部 | 本檔三個零件 | 本檔三個零件 | 沒有這三個零件,內容自己排 | 本檔「SurfaceHeader」「SurfaceBody」「SurfaceFooter」 |
| 標題字級;沒寫 `size` 的欄位與按鈕 | 16;`md` | 14;`sm` | 沒有標題列;`sm` | `./overlay-chrome-sizing.spec.md` |
| 內距跟誰的密度 | 頁面(`loose` 16 / 24) | 鎖標準密度(`loose` 恆 16) | 觸發點那一區;內距自己加 | `../../tokens/density/density.spec.md` 情境 1 |
| 內文太長 | `ScrollArea` | `SurfaceBody` 自己捲 | 自己把 flex 鏈接到捲動區 | 本檔「Body overflow canonical」「Viewport-aware scroll chain invariant」 |
| 怎麼關 | ×、Esc、按遮罩 | ×、Esc、點外面 | 滑開、Esc(沒有 ×) | 本檔「A11y 預設」 |
| 焦點 | 移進浮層、Tab 在裡面繞圈;關閉還給開啟者 | 同左,但點外面可離開 | 留在觸發點,鍵盤進不了卡片 | 本檔「A11y 預設」 |
| 視窗縮窄 | Dialog 往內縮、四邊照留 48;Sheet 最寬到視窗的 75% | 寬夾在視窗內 | 手指按住超過開啟延遲 = 滑鼠停住 | `../../components/Dialog/dialog.spec.md`「寬度檔位」、`../../components/Sheet/sheet.spec.md`「API 補充」、`../../components/Popover/popover.spec.md`「邊界案例」、`../../components/Tooltip/tooltip.spec.md`「出現時機」 |
| 進出場動畫 | 250ms | 150ms | 150ms;停 0.7 秒才開、離開 0.2 秒才收 | `../../tokens/motion/motion.spec.md` |

Coachmark 照 Popover 那一欄,不同的地方(焦點、捲動、固定在右下角)住 `../../components/Coachmark/coachmark.spec.md`。欄位的下拉面板(SelectMenu / DatePicker / TimePicker)也是 Popover,底部的左右內距照下方「要對齊誰」。選單(DropdownMenu)與純文字提示(Tooltip)不用這三個零件,照各自的規格。

---

## 規則

### 三個部位的機械把手(`data-slot`,2026-09-17 補)

`SurfaceHeader` / `SurfaceBody` / `SurfaceFooter` 的根節點各帶一個固定 attribute:
`data-slot="surface-header"` / `"surface-body"` / `"surface-footer"`。它是**給機械閘與稽核腳本用的定位點**(本檔的規則多半是「某個部位相對另一個部位」的幾何關係,閘要量就得先指得到那三個部位),
不是樣式 hook,也不是 consumer 該依賴的 API;`{...props}` 在它後面,consumer 真要覆寫仍覆寫得掉。

對齊 shadcn/ui 的 `data-slot` 慣例(每個 sub-part 一個穩定 attribute,例 [separator.tsx#L15](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/separator.tsx#L15)、[pagination.tsx#L104-L116](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L104-L116))與 Radix 的 `data-*` part 契約。

### SurfaceHeader
- 根節點帶 `data-slot="surface-header"`(column mode 與單列 mode 兩個分支都帶)
- `border-b border-divider`(上下分隔;**例外**:給了 `tabsSlot` 時撤 border-b,由 tabs underline 接管 paint,並自動切 column mode — 契約 SSOT 見 `patterns/header-canonical/header-canonical.spec.md` W1 / W2)
- `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]`
- `flex items-center gap-2 shrink-0`(不被 flex-grow 壓縮)
- **標題區(浮層標題區的唯一住所;Dialog / Sheet / Popover / 決策卡各自的規格只指回這裡)**:左欄由上而下 =〔小標〕〔標題〕〔說明〕,右側 =〔操作〕〔分隔線〕〔×〕(× 永遠最右;排法見下方「右側按鈕位」)。**小標、說明預設都不出現,兩者不同時用**;都需要時說明寫進內文。
  - **標題**:單行截斷 + 截斷才顯的 tooltip(`components/Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容」);字級 modal 16 / 非 modal 14(`./overlay-chrome-sizing.spec.md`「Overlay title typography canonical」)。
  - **小標**(`SurfaceEyebrow`;程式名 eyebrow 是 `naming-conventions.md` 三重測試唯一三題全過的詞):選填,放標題上方;一行(截斷規則同標題);`text-caption font-medium text-fg-secondary`(12px / 500);距標題 `--item-gap-eyebrow-title`(2px,與 `--item-gap-label-desc-*` 同組)。例:決策卡步數「1 / 3」。出處:user 2026-10-29「strap line 距離 title 一樣是規範的2px 然後strap line 不超過一行,然後是12px的500粗的fg-secondary色的字體 你覺得如何？」(問句,AI 採用為規則)。
  - **說明**:選填,放標題下方;只放跟標題緊密相關的一句短資訊(例:編號 · 指派、最後編輯時間),較長的寫進內文;`text-body text-fg-secondary`、距標題 `--item-gap-label-desc-reading-lg`(`DialogDescription` / `SheetDescription`);換行照 `patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」的閱讀模式,自然換行、不截斷。出處:user 2026-11-06 回「照你建議」,選定 AI 提的說明位置乙(說明留在標題區但只放一句短資訊、不跟小標同時用)。
  - **×**:固定在 header 頂部,佔位 = 標題一行高(`CHROME_UNBOUNDED_SLOT` 把 × 縮成標題行高、`[data-dismiss]` 靠上),小標、說明出現與否都不移動;沒有小標時 × 中線 = 標題中線。方向出自 user 2026-10-29「但 strap line本身是 optional 的 如果因為其的出現與否而讓 x 距離 header 頂部的距離變來變去不是非常奇怪嗎？」;佔位取標題行而非小標行 = AI 推導(沿用既有 slot = 標題行高)。閘 `scripts/gates/browser/overlay-header-title-area-invariant.mjs`。× 的錨線 = 標題一行 `--surface-chrome-slot-h`;原則正本(含兩個例外、程式兩層寫法)= `../element-anatomy/element-anatomy.spec.md`「第一行中線」。
- **右側按鈕位**(`actions` / `dismiss`,Dialog / Sheet / Popover 的 Header 與 DataTable 狀態面板共用):consumer 只傳按鈕 —— 標題列操作放 `actions`,× 由 DialogHeader / SheetHeader / PopoverHeader 內建(raw SurfaceHeader 放 `dismiss`);SurfaceHeader 排成〔操作 …〕〔分隔線〕〔×〕,兩者都有時**自動**放分隔線、只有一方時不放。
  - **按鈕長相**:尺寸一律 `sm`(`../header-canonical/header-canonical.spec.md` §4);預設 `variant="text"`(不撐高標題列),放有外框的按鈕時標題列自然長高、按鈕與標題那一行同一條中線,有說明時也一樣(BL-1450)。
  - **排序與分隔線**:照 `../action-bar/action-bar.spec.md`「三、Variant 與排序」「五、分隔線規則」第 3 條(誤觸保護)與「分隔線幾何」(兩側各 12;線長 = 按鈕原生高 − 8,sm 20 / 寬鬆 24 —— 縮位由整個操作區承擔、區內按鈕保持原生高,見 `./overlay-chrome-sizing.spec.md`「覆蓋範圍」)。
  - **禁**在 children 自刻右側操作區或分隔線、或 `hideClose` 後自己塞 ×。閘 `scripts/gates/browser/overlay-header-actions-invariant.mjs`(靜態 + 幾何,返回鈕位同一支)。
- **標題前的返回鈕位**(`back`,2026-11-30,待辦 BL-038):子頁的返回鈕放在標題同一列、最前面,接著是標題;鈕 = `Button variant="text" size="sm" iconOnly`(左箭頭)。
  - **佔位**照 × 那套縮回標題一行高(`CHROME_UNBOUNDED_SLOT`)並靠上 → 標題列不變高、小標 / 說明出現與否都不移動、中線 = 標題第一行中線;與標題相距 = 標題列的 `gap-2`(8);左緣貼齊標題列內距(同 × 右緣貼齊內距)。它不屬於右側按鈕位,不參與分隔線。
  - **誰能用**:目前只有 `DialogPaneHeader` 的 `onBack`(何時有子頁、依據與世界級對照住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」);DialogHeader / SheetHeader 型別不收。

### SurfaceBody
- 根節點帶 `data-slot="surface-body"`
- 左右 `px-[var(--layout-space-loose)]`;上下內距由容器自己給 —— 根節點宣告 `data-layout-body="hug"`(不擋頁面、貼內容),底依最後一個東西照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「容器自己判,不由寫的人挑值」(實作 `layoutSpace.css`);本規格不寫上下內距的值
- **內文字級繼承整頁預設,外殼不另設**(2026-11-24):`SurfaceBody` 與各浮層外殼(`PopoverContent` / `HoverCardContent` / `DialogContent` / `SheetContent`,含 `DialogBody` / `SheetBody` 的 ScrollArea 內層)都不設字級,內文吃整頁預設 —— 值與住處只在 `../../tokens/typography/typography.spec.md`「整頁預設字級」。要別的字級,在那段文字(或使用端自己包它的容器)上設 `text-*`(例:Coachmark 內文區的主標 `text-body-lg`、說明 `text-body`);外殼與 `SurfaceBody` 的原始碼不加字級 class,免得成為整頁預設以外的第二個住處。Tooltip 不在此列:泡泡本身就是那段文字,自帶 `text-body`。
- **永遠套 `flex-1 min-h-0 overflow-y-auto`**(viewport-aware scroll;`overlay-surface.tsx#SurfaceBody` 恆套):視窗太小時 body 內捲動;非 flex-col parent 內 flex-1/min-h-0 不起作用,放在任何容器都安全。這是 primitive 自己的捲動底線,不是給使用端照抄的寫法 —— 使用端不自寫 overflow(BL-318),依浮層類型:
  - **Popover**:多數 bare consume,padding 即是總 padding
  - **Dialog / Sheet**:consumer **不直接 wrap SurfaceBody**——走 ScrollArea canonical(下節),padding 搬到 ScrollArea viewport 內層 div
- **Focus ownership**:內文**真的放不下**(差 1px 以內當放得下)、**而且裡面沒有可 Tab 的東西**時,SurfaceBody 自己掛 `tabIndex={0}`,鍵盤停得到、捲得到底(BL-1450,`overlay-surface.tsx` `useScrollStop`;焦點框是它自帶的 inset DS focus ring);放得下、或裡面已經有可 Tab 的東西時不掛 —— 短內容不是捲動區,不多一個 Tab 停點。放在滑過開的卡裡時一律不是停點,由卡自己移出 Tab 順序(`../../components/HoverCard/hover-card.spec.md`「A11y 預設」)。放不下才停這一條跟 Chrome 對捲動區的預設一樣(依據住 `../../components/ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動那條),要自己掛是因為浮層裡的 Tab 圈只認 `tabIndex`、Safari 沒有這一站。使用端明傳 `tabIndex` 照傳的值。要讀屏念得出這一塊是什麼時,使用端給 `role="region"` + 語意明確的 `aria-label`;test-only 的 `BodyScrollKeyboard` story 以 play 機械驗證該具名節點確實 overflow 且可聚焦。
- **框整圈都看得到**(BL-1126):內文有焦點時,在 SurfaceBody 前面放一個跟它同位置、同大小的框元素(`overlay-surface.tsx` `BodyFocusRing`),疊在 z 1 以內的內容上面;捲到上下緣的有定位的內容(勾選框、`relative` 的列)蓋不到框。沒有焦點時不多一個元素;不包 SurfaceBody、不佔它的 `::before` / `::after`,使用端寫在它身上的 class 照舊落在它身上;只有靠「我是第一個」判斷的寫法(例 `first:`)在聚焦那段時間會不成立,前面多了一個元素。**例外**(只剩它自己的框,捲到邊緣仍會缺一段;要整圈就把內文改放 ScrollArea):SurfaceBody 外面還隔著另一個捲得動、沒有定位的區域;使用端讓 SurfaceBody 自己變形、半透明、遮罩或裁切。
- **裡面要最大寬時**(BL-630):SurfaceBody 與 Dialog / Sheet 的 ScrollArea 內層(`DialogBody` / `SheetBody`)已給兩側 loose,一併把 `--width-container-px` 設成 0 —— 裡面的 `WidthContainer` 不再加自己的 loose,窄時兩側仍只有 body 那一個。何時包、公式與量法只住 `../../components/WidthContainer/width-container.spec.md`「版面規則」浮層 body 那一條,本檔不重述。
- **邊界**:空 children → 不渲染 placeholder、無最小高度(定高浮層內仍被 `flex-1` 撐滿剩餘空間);viewport 極小 → 見「Viewport-aware scroll chain invariant」節(body 內捲動);loading / error / empty 屬 consumer 內容層職責,非本 structural pattern(見 `dialog.spec.md`「狀態處理的職責邊界」)

---

## Body overflow canonical(Dialog / Sheet 必用 ScrollArea)

**規則**:Dialog / Sheet 的 body 會 viewport-fill + 長內容需捲動時,**必須用 `<ScrollArea>` wrap**,禁止自寫 `overflow-y-auto` / `overflow-auto` —— 使用端與 `DialogBody` / `SheetBody` 的內容層都是;SurfaceBody 恆套的那一個是 primitive 自己的底線,不在此列。

**Rationale**:
- Native scrollbar 跨 OS 不一致(macOS overlay / Windows 永遠吃 ~17px 寬度)——Dialog / Sheet 內容會因 OS 不同跑版
- ScrollArea(Radix primitive)用自建 overlay 捲軸 → **跨 OS 一致不吃寬度**,指標在捲動區上時浮現(只用鍵盤捲動時不浮現)
- SSOT 見 `components/ScrollArea/scroll-area.spec.md`「何時用」已列明「Sheet / Dialog body 太長」

**實作模板**:
```tsx
// DialogBody / SheetBody 內部(兩欄對話框每一欄同一個寫法,下方「兩欄 dialog 組合」第 1 條):
<ScrollArea fillX fillY className="flex-1 min-h-0">
  <div data-layout-body="fill" className="min-h-full px-[var(--layout-space-loose)]">
    {children}
  </div>
</ScrollArea>
```

- `flex-1 min-h-0` → 撐滿 Content 剩餘高度(min-h-0 防止 flex child 撐破 container);`fillY` + 內層 `min-h-full` → 內層至少撐滿可視高,只放一個 Empty 時才置中得了(`../../components/Empty/empty.spec.md`「垂直定位」有框;沒有底部列的側滑面板下緣是視窗底 → 靠上),內容多時照常長高、從頂端排
- Padding 搬進 ScrollArea viewport 內的 inner div(因 ScrollArea Root 自己是 `overflow-hidden`,padding 應在捲動內容上;不只 Dialog / Sheet 主體,所有捲動區的通用規則 → `../../components/ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)
- 上下內距由容器自己給(`data-layout-body`;`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「容器自己判」):Dialog / Sheet 擋住頁面 = `fill`(「大容器底部多一拍」= 規則 4 第 1 列);SurfaceBody(Popover 等)= `hug`,同層後面接 SurfaceFooter 時一般元素也照第 1 列。底依最後一個東西的值只住規則 4 表,本規格不寫底距的值

**頁面忙的時候照樣捲得動**【AI 推導 2026-12-28,依同機實測】:浮層(對話框、側板、小面板、選單、導覽卡)裡的 `ScrollArea` 一律自己一層(`will-change: scroll-position`);檢視器滿版、字是次像素,改給它自己的捲動區(資訊欄、看不到內容時的說明)跟面板同色的不透明底(`--surface-raised`),產品自己放進檢視器的捲動區不碰(要一樣捲得動,自己給捲動的那一層不透明的底)。都寫在 `../../styles/base.css` 一處。螢幕倍率不到 1.5 時(Windows 的 100%、125%),Chromium 為了保住字的次像素平滑,沒有把握整塊底不透明時,就把捲動留給跑頁面程式的主執行緒,主執行緒一忙就捲不動;宣告「這塊會捲」後才交給合成執行緒([`paint_artifact_compositor.cc`](https://chromium.googlesource.com/chromium/src/+/refs/tags/156.0.8078.159/third_party/blink/renderer/platform/graphics/compositing/paint_artifact_compositor.cc#327)),頁面卡住 0.6 秒,畫面從動 0 次變 29–32 次。其他浮層不補底色:字本來就是灰階,補了不透明的底會變成次像素,圓角邊緣也會變。代價(1 倍與 1.25 倍;2 倍沒有差):半透明底的列(滑過或已選)與漸層差 1–2 階(共 255 階),導覽卡的圖示邊緣最多差 20 階;檢視器捲到最底時字從灰階變次像素(跟其他位置一致);圓角邊緣有 4–8 個像素差 6–20 階(滑過的那一列貼到選單下緣、對話框裡自己放的左欄有底色),圓形頭像的邊緣最多差 45 階。都是疊圖的捨入。頁面上的捲動區(側欄、AI 面板、看板)不給:那裡的字可能是次像素,給了會變灰階。`SurfaceBody` 自己捲的那一塊本來就捲得動,不用給。檢查 `scripts/gates/browser/data-table-scroll-cost.mjs` S0i。

**Popover 例外**:Popover 無 viewport-fill、內容預期短,PopoverBody 直接消費 SurfaceBody bare;長內容照樣用 PopoverBody 捲,不另包 ScrollArea;body 裡沒有可 Tab 的東西時它自己是 Tab 停點,不用另外補(「Focus ownership」)。

**Coachmark**:不是 PopoverBody 自己捲 —— 內容區 = Media + Body 兩塊一起捲,所以外面包 `<ScrollArea className="flex-1 min-h-0">`,標題列與底部固定;高度與 Tab 停點的規則住 `../../components/Coachmark/coachmark.spec.md`「高度與捲動」。

---

## List-as-region in overlay body(2026-05-01 canonical,取代 v4 flush API)

當 overlay body(Dialog / Sheet / Popover)**內容是一個 unbounded list**(contact picker / settings menu / command palette / nav)時 — body 不該有 chrome padding,讓 list 自管視覺節奏。

**判定條件(唯一)**:三件事全成立即是 List-as-region —— (1) body 撤掉左右 chrome padding(`!px-0`);(2) list outer wrapper 自帶 `py-2`(並標 `data-layout-region="unbounded"`);(3) 列的左右內距 = loose(在清單容器設一次,下方 invariant 1)。

- **上下由容器自己給**,不寫 `!pt-0` / `!pb-0`:清單在 body 最前面 → 頂 0、在最後面 → 底 0(`layoutSpace.spec.md` 規則 2 / 規則 4「容器自己判」;判法穿過沒有標記的包層,層數上限住 `layoutSpace.spec.md` 規則 2 開頭)。
- **item 用不用 `MenuItem`、有沒有 hover 底色,都不是判定條件** —— hover / focus / selected 屬 state 視覺,跟隨永久視覺層分類,不獨立觸發分類(同向旁證:`../element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」的 state-follows-permanent-layer 原則;該段管的是相鄰 item 的 gap,不作條文)。

### 為什麼**不**做成 body variant(`flush`)

2026-05-01 移除 `<DialogBody flush>` / `<SheetBody flush>` / `<PopoverBody flush>` variant。原因:

1. **Variant 不解決底層脆弱**:flush 只省一行 chrome padding override;consumer 仍要管 list outer `py-2` + 列的左右內距 — 加 1 row search/banner 就破功(body 反而沒 chrome padding,更難排版)。容器自判(`data-layout-body`)不是 variant:看的是最後一個東西,清單後面多一列就自動回到那一列的值,不會破功。
2. **Single API surface**:body 一律 chrome padded,list-only 場景用 `className="!px-0"` 撤左右 + 自管 list outer wrapper(標 `data-layout-region="unbounded"`,上下由容器自判成 0)— surface 概念清楚,不雙路徑。

### Canonical pattern

```tsx
<DialogBody className="!px-0">                    {/* body 撤左右 chrome padding;上下由容器自判(清單在頭 / 尾 → 0)*/}
  <Command label="標籤選項" gutter="surface">       {/* 列的左右內距在清單容器設一次:--item-px = loose */}
    <CommandList>                                   {/* 自帶 data-layout-region="unbounded" */}
      <CommandGroup>                                {/* 自帶 py-2 = menu group 8px breathing */}
        {items.map(item => (
          <CommandItem key={item.id} value={item.id}>{item.label}</CommandItem>  // 單列不寫 className 改內距
        ))}
      </CommandGroup>
    </CommandList>
  </Command>
</DialogBody>
```

實際範例:`../../components/Dialog/dialog.stories.tsx` 的「選擇標籤」。Family 2 row(頭像 + 標題 + 說明)直接消費 item-anatomy primitives,左右內距由誰給照 `../element-anatomy/item-anatomy.spec.md`「可以調的地方」左右那一列(只由一方給;判準同本檔「誰負責左右 gutter」)。

**3 條 invariant**(unique 解):
1. **列的左右內距在清單容器設一次**:選單列的水平內距讀 `--item-px`,浮層 body 裡的清單在 Command 根傳 `gutter="surface"`(= loose),整份清單的列一起換;body 的 chrome padding 撤為 0(Family 2 列見上一段)。值、預設與「禁止寫在單列的 `className`」只住 `../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」;列的上下留白只住同檔「列的上下留白」
2. **列的最前緣對齊 header title**:item 的 padding-box 左緣 = chrome `px-loose` 起點 = header title 左緣 X 軸對齊。
   **對齊的是列的前緣,不是文字** —— 列有前綴(勾選框 / icon / 頭像)時,文字自然被前綴推開,那是對的。
   依據:`../element-anatomy/item-anatomy.spec.md`「結構:四個獨立 slot」content 列(content 槽佔剩餘空間,沒有自己的 x 錨點)、
   同檔「Prefix 類型對齊:作用域是「同一 group 內」,不是整個元件」(label x 受前綴尺寸影響,對齊只在同 group 內成立;跨 group 永不強求;
   為了讓文字齊左而改前綴尺寸 = 該段「錯誤示範」)。同一條線的 footer 版本見下方「`SurfaceFooter` 的左右內距要對齊誰」,
   對齊的同樣是按鈕左緣而非按鈕文字。
   **唯一要客製的就是列的水平內距**,做法是第 1 條(清單容器的 `gutter="surface"`);除此之外不改列的任何幾何。
3. **若 item 有 hover / selected 底色**:該底色必鋪滿 chrome 內邊,且 content 離底色邊緣 ≥ loose(第 1 條的容器內距即同時滿足;列不圓角,`../../tokens/radius/radius.spec.md`「`rounded-md`」段「清單列不圓」)。**底色有無不是 List-as-region 的判定條件** —— 見上方「判定條件(唯一)」

幾何:
```
chrome 邊 ─ hover bg 左邊 ─────── [ loose breathing ] ─────── content 左邊
  (x=0)     (x=0, flush chrome)                           (x=loose, 對齊 header)
```

本 DS 選「body 左右 0、列自帶 loose、滑過底色鋪到左右邊」:同一份清單放在下拉選單或浮層裡要長一樣(理由見下方「預設:浮層的 body 是一份可選清單」)。另一種寫法(body 留左右內距、列再內縮,滑過底色不貼邊)不採用。

### When list 上方有 search / banner(multi-row)

search 列放 body 外(不跟清單捲),自帶 `px-loose pt-tight`、下方不加;body 撤 chrome padding,list 照舊 `py-2`:它的 8 + 列內距就是 search → list 的間距,也是 list 底。

```tsx
<div className="shrink-0 px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]">  {/* search 列:body 外、不捲 */}
  <Input search />
</div>
<DialogBody className="!px-0">  {/* body 撤左右;上下由容器自判(清單在頭尾 → 0)*/}
  <div data-layout-region="unbounded" className="py-2">{members.map((m) => <MemberRow key={m.id} member={m} />)}</div>  {/* list outer:自帶 8 */}
</DialogBody>
```

(此 case 罕見,優先考慮:這個 flow 該用 `Combobox` / `SelectMenu` 而非 Dialog)

### Menu 移植到 Dialog body(short text options / single-click commit)

用選單列(`Command` + `CommandItem`,列本身是 `MenuItem`),不自刻 `<button>` hand-craft,也不裸用 `MenuItem`(`../../components/Menu/menu-item.spec.md`「何時用 / 何時不用」:裸用會失去鍵盤與焦點管理)。結構與實際範例同上方「Canonical pattern」。

**何時該用 MenuItem vs hand-craft**:
| 情境 | 選 | 理由 |
|------|----|------|
| 純文字 / icon + label 選項(scanning mode)| 選單列(`Command` + `CommandItem`,列本身是 `MenuItem`)| Family 1 menu rhythm |
| avatar + title + description(reading mode)| hand-craft Family 2 結構 | MenuItem 是 scanning typography |
| 選項多到要搜尋 | 先考慮不用 Dialog,改 `SelectMenu` / `Combobox`(自帶搜尋框)| 一定要放在 Dialog 裡時,照上方「When list 上方有 search / banner」 |

**更高層設計判斷**:
- 單擊即生效 → `DropdownMenu` / `SelectMenu`(浮層),**不用 Dialog**
- 暫存選擇 + Save CTA 才 commit → `Dialog + MenuItem`(本 pattern;列用 `Command` + `CommandItem` 畫,不裸用 `MenuItem`)
- 一顆按鈕彈出的清單用 `DropdownMenu`、`SelectMenu` 還是面板(Popover):判準只住 `../../components/Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」

### 預設:浮層的 body 是一份可選清單 → 走選單列(user 拍板;原話(逐字)「我是覺得若 modal 內的內容本質跟 select menu 一樣都是在做類似的事情的話（選擇某個東西的值），那應該預設是選單吧？至於欄位顯示的部分，我覺得也是選單」,2026-09-16 22:37 對話紀錄 b1e3fe19 第 150794 行,回的是「篩選面板要不要換成選單列」;規格原記 2026-09-17)

**判準**:Dialog / Sheet / Popover 的 body **主體就是一份可以選的清單**時,**預設**走 List-as-region + 選單列,
不要另外用表單控制項(`CheckboxGroup` + 裸 `Checkbox`)自組。

- **為什麼**:同一個「從清單裡挑」的互動,不該因為容器是下拉選單還是浮層就長得不一樣
  (`DropdownMenu` 與 DataTable 的欄位顯示面板都已經是選單列)。
- **點一下就生效、還是要按 CTA 才 commit,不影響本條**:那是上一段「更高層設計判斷」在決定容器,
  跟列用什麼元件是兩個獨立的軸。
- **容器必須提供鍵盤與 listbox 結構**:裸用 `MenuItem` 是 `components/Menu/menu-item.spec.md`
  「何時用 / 何時不用」表「把 `<MenuItem>` 當選單項、卻不放在 `DropdownMenu` / `SelectMenu` 等選單外層裡」那列明文禁止的。用 `Command`(cmdk)包起來 ——
  它自帶方向鍵導覽與 `role="listbox"`,沒有搜尋框時清單自己在 `Tab` 路上、浮層打開焦點就落在它(`components/Command/command.spec.md`「A11y 預設」),`SelectMenu` 內部走的就是這條路;
  `CommandGroup` 自帶的 `py-2` 正好就是本 pattern 要的上下呼吸。
  canonical 實作見 `stories-helpers/scene/status-filter-popover.tsx` 的 `StatusFilterPopover`(Popover 展示「篩選面板」)。
- **不適用**:那些列**根本不能被選**時(例如成員名單、通知設定這種展示列)—— 那不是選單,
  走上面「何時該用 MenuItem vs hand-craft」表(一列一個開關的設定列走 `../../components/Switch/switch.spec.md`「設定列 vs 水平 Field」)。**能被選的列不存在「reading mode」的情況**。

### M11 state walk hover 檢查(**僅當 item 有 hover / selected 底色時適用**;三題必同時 ✓)

1. hover bg 左右邊 = chrome 邊?
2. content 左邊 = header title 左邊?
3. content 離 hover bg 邊 ≥ loose?

item 沒有底色時只驗第 2 題(content 對齊 header title);沒有底色**不構成** List-as-region 的失格條件。

### ❌ 禁止

- 重新引入 `flush` variant prop(或 `variant="list"` / `density="list"`)
- ❌ 禁止:Item `px=0` 讓 content 直接觸 hover bg 邊(content-inside-bg breathing 違反)
- list outer 重複 `py-4` + item 各自 `py-2`(過鬆)
- 不對稱 padding 無 rationale

### 底部區域:按鈕列 vs 列式(2026-09-17 codify,判準 owner)

浮層 / 面板的底部固定區有**兩種**,選哪一種只看一題:

> **底部內容需要鋪滿容器兩側嗎**(整條可點、整條有滑過底色)?
> **要 → 列式 footer**(左右內距 0,內容自己帶 gutter,沿用 MenuGroup 的 `py-2` 節奏)
> **不要 → `SurfaceFooter`**(內容左緣對齊**這個浮層的內容左邊界**,見下方「要對齊誰」)

判準是「**誰負責左右 gutter**」—— 跟 `../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」是同一條線:
列自己帶 gutter 所以容器給 0;按鈕自己沒有 gutter 所以容器給 `loose`;兩邊都給就會相加(16 + 12 = 28)。同一條線也管 body:FileItem `surface="upload-manager"` 的上傳列可點時整列滑過、底色鋪到面板左右邊 → 列自帶 `loose`、面板 body 左右 0(owner `../../components/FileItem/file-item.spec.md`「upload-manager 浮層面板 composition」)。

| | `SurfaceFooter` | 列式 footer |
|---|---|---|
| 典型內容 | 有邊界的按鈕(取消 / 儲存 / 今天 / 確定 / **全選 / 重設 / 套用**) | 一整列(Sidebar 的帳號入口、選單的常駐列) |
| 左右內距 | 對齊內容左邊界:預設 `px-[var(--layout-space-loose)]`;**裝在選單裡(內容左邊界由列定義)覆寫成 `px-[var(--item-px,var(--field-px))]`**(見下方) | **0** |
| 上下內距 | `py-[var(--layout-space-tight)]` | `py-2`(= `MenuGroup` 節奏) |
| 排版 | `flex items-center justify-end gap-2`;左右兩側都有東西時加 `justify-between`(先例 `components/Coachmark/coachmark.tsx`)或左邊那顆加 `mr-auto`(先例 `components/TimePicker/now-button.tsx`),只有左側時加 `justify-start`(先例 `components/SelectMenu/select-menu.tsx`)| 直排全寬 |
| 實作 | 本檔 `SurfaceFooter`(Dialog / Sheet / Popover footer 全是純轉發)| `components/Sidebar/sidebar.tsx` 的 `SidebarFooter`、`components/Menu/menu-item.tsx` 的 `MenuFooter` |

**選取類浮層的 footer 內容順序**(2026-09-17 AI 提的方案 A、user 選定〔UD-H15〕,原話(逐字)「選A,然後不用計數，因為field control 內可以一目了然數目」,登記簿 UD-H15,對話紀錄 b1e3fe19 訊息 04099c97):左側依序放**操作選取**的按鈕(全選 / 取消全選、重設),
右側放**提交**類(套用);有哪個功能才渲哪顆,沒有就不渲。canonical 實作見
`components/SelectMenu/select-menu.tsx` 的多選 footer。

**`SurfaceFooter` 的左右內距要對齊誰:對齊「這個浮層的內容左邊界」**(2026-09-17 立、2026-09-18 依全庫實測收斂)。

規則只有一條句子:**footer 的內容左緣 = 同一個浮層裡內容的左邊界**。誰定義那條左邊界,依這個順序看 ——

| 浮層裡最上面那疊是什麼 | 左邊界由誰定義 | footer 寫法 | 例 |
|---|---|---|---|
| 一整排列(選單 / list-as-region) | **列**(列自己帶 `--item-px`) | `px-[var(--item-px,var(--field-px))]` | SelectMenu / Combobox / PeoplePicker |
| `SurfaceBody`(一般內文) | **body** 的內容左緣 | 不覆寫(預設 `loose`) | Coachmark / Popover |
| 日曆格線 | **第一格**的左緣 | 覆寫成日曆的左右內距 `px-[var(--item-px,var(--field-px))]`(12) | DatePicker |
| 只有 `SurfaceHeader` | **標題**的左緣 | 不覆寫(預設 `loose`) | Dialog / Sheet / AgentPanel 決策卡 |
| 以上皆無(欄位數字**置中**、欄本身零內距) | **沒有左邊界可對齊** | 由面板自訂,但**必須是既有 layout token**,不得寫死數字 | TimePicker(見下方例外) |

**所以「12px」不是規則,「對齊列」才是。** 選單的列內距現在解出 12px,footer 就跟著 12px;同一行寫法放進有 chrome 的浮層時,
容器已在 Command 根把 `--item-px` 設成 `var(--layout-space-loose)`,自動解出 16px(`components/Dialog/dialog.stories.tsx`、`stories-helpers/scene/status-filter-popover.tsx`)。列的內距改了 footer 自己跟上,沒有第二個要同步的數字(M17)。

**唯一的例外:TimePicker**。它的時 / 分 / 秒是**置中的數字欄、欄本身零內距**,沒有任何「內容左邊界」可以對齊;
它的 footer 因此走 `px-[var(--layout-space-tight)]`,與同一顆 footer 的 `py-tight` 成對,是**面板自己的內距**而不是對齊誰。
DatePicker **不是**例外 —— footer 對齊日曆第一格,寫法見 `../../components/DatePicker/date-picker.spec.md`「行為」。

**密度**:Popover 家族(SelectMenu / Combobox / DatePicker / TimePicker / 篩選面板)都帶 `data-layout-space="md"` 鎖(`components/Popover/popover.tsx`),
所以 `loose` 恆 16、`tight` 恆 12;`--item-px` 回退的 `--field-px` 本來就不隨密度變。Dialog / Sheet 不鎖,但 body 與 footer 吃同一顆 `loose`,一起變、仍然對齊。

**世界級**(2026-09-18 逐家讀原始碼):「**水平內距的主人是列,不是殼**」—— Material 3 的選單外殼 `.menu{padding:0px}`,只有上下另給([menu-styles.css](https://cdn.jsdelivr.net/npm/@material/web@2.4.0/menu/internal/menu-styles.css));GitHub Primer 的清單容器只給上下內距、左右住在列([ActionList.module.css](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css));IBM Carbon 的選項自己帶水平內縮([_list-box.scss](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/list-box/_list-box.scss))。有 chrome 的浮層則內文與底部左右相同(Material 3 dialog 都是 24,[dialog-styles.css](https://cdn.jsdelivr.net/npm/@material/web@2.4.0/dialog/internal/dialog-styles.css))。

**先不收成一顆殼層變數**(2026-09-18 記錄,免得日後被當成漏做):更徹底的做法是 `SurfaceHeader/Body/Footer` 一律讀 `px-[var(--surface-gutter,var(--layout-space-loose))]`、選單殼在 Command 根設一次 `--surface-gutter`。
現在不做,因為要為少數幾行覆寫改三個 primitive 的預設值,弄壞既有正確 footer 的風險大於收益(`ds-canonical` 的 Rule-of-3)。**觸發條件**:第二個元件需要自己的選單 footer(不是透過 SelectMenu)時,就地做上面那個收斂,不要再複製覆寫。

**機械閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs` —— 掃全部 story 量**像素**(content-box 左緣,容差 1px;沒有可對齊對象就檢查內距是不是既有 token),同一支另量下方「SurfaceFooter」的按鈕三格(不撐滿、主要按鈕在最右且貼右緣、操作選取在左)。
錯誤示範:選單 footer 沿用 `px-loose` → 按鈕左緣比列前緣多縮 4px,肉眼看得出來。

**為什麼列式 footer 不併進 `SurfaceFooter`**:它們的幾何差異是**內容驅動**的,不是兩份同樣東西 ——
把一整列放進 `px-loose` 的容器會讓列的滑過底色縮在兩側各 16px 內,違反本檔「List-as-region」第 3 條
(底色必鋪滿 chrome 內邊)。`SidebarFooter` 與 `MenuFooter` 是同一個配方的兩個住所,**兩者都正確**,
本段是它們共同的判準 owner;要改配方(內距 / 邊線)兩邊要一起改。

### SurfaceFooter
- 根節點帶 `data-slot="surface-footer"`(見上方「三個部位的機械把手」)
- `border-t border-divider`
- `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]`
- `flex items-center justify-end gap-2 shrink-0`(右對齊按鈕列,不被壓縮)。**按鈕照內容寬、不撐滿**(不寫 `flex-1` / `width="fill"`;Button 撐滿只用在直排 `ButtonGroup`,`../../components/Button/button.spec.md`「垂直排列」);主要按鈕(提交)是最右一顆、貼 footer 內容右緣,選取類浮層的操作選取按鈕靠左、最左一顆貼內容左緣(上方「選取類浮層的 footer 內容順序」;沒有提交鈕 → 只在左,例:DataTable 欄位顯示面板底部「顯示全部 / 全部隱藏」= 全選 / 取消全選同一種【AI 推導 2026-11-28:它是對整份顯示 / 隱藏狀態全開 / 全關的雙態鈕】)
- **頁尾不換行、高度不變**:視窗縮窄或按鈕字長、放不下時由產品自己安排(對話框選寬一點的一檔、按鈕字寫短、窄視窗時把次要動作移出頁尾)。user 2026-12-28 逐字「電腦版的話，消費者要自己想辦法rwd 吧？但我不建議用會改變footer高度的方式」;括號裡三種做法是例子【AI 推導】。
- **左右內距照上方「要對齊誰」**;要覆寫就照抄列在用的那一行 `px-[var(--item-px,var(--field-px))]`,**不要直接寫 `--field-px`** —— 那是 form-field 的 gutter(uiSize 家族),`--item-px` 才是列的 gutter token(owner:`../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」),只是預設值回退到它;footer 與列從此吃同一個來源

---

## Overlay chrome 分級尺寸 → `overlay-chrome-sizing.spec.md`(2026-09-27 抽出,獨立 SSOT)

標題字級(modal 16 / non-modal 14)、SurfaceHeader 為什麼靠內距撐高、每種浮層的欄位與按鈕尺寸、× 的縮位,都住在 `./overlay-chrome-sizing.spec.md`,本檔只留這個指標。

---

## Viewport-aware scroll chain invariant(2026-05-04 K11 升 SSOT)

> **背景**:Popover / HoverCard content 有高度上限(公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)+ `flex flex-col overflow-hidden`,讓 viewport 太小時 header/footer 永遠 in-viewport,body 壓縮 scroll。但**中間任何 wrapper div 沒 forward `flex flex-col h-full` 就斷鏈**,SurfaceBody flex-1 失效,body 不會 scroll、內容被裁掉。
> **Dialog / Sheet 不走這條**:Radix Dialog 不是 popper-based,沒有「可用高」這個 CSS 變數;上限由 DialogContent 算,規則的 owner 是 `dialog.spec.md`「高度」段。

**Invariant**:從 `*Content`(浮層 root)到 `SurfaceBody` 之間的**所有中間 wrapper 都必 `flex flex-col h-full min-h-0`**(K11 v2,2026-05-04)。`min-h-0` 必須 — flex item default `min-height: auto` 會讓 content 撐高度,`h-full` 失效;加 `min-h-0` 才能正確 shrink 到 PopoverContent max-h cap。

```tsx
<div ref={ref} className="flex flex-col h-full min-h-0 w-[min(640px,calc(100vw-2rem))]">  // ✓
  <SurfaceHeader />
  <SurfaceBody />
</div>
```

**禁止**:`w-[640px]` 單獨用(❌ 斷鏈)/ `flex flex-col h-full` 無 `min-h-0`(❌ flex item 不 shrink,scroll 失效)。

**怎麼查**:浮層 content 內第一層 wrapper 若裝著 SurfaceBody,就要含 `flex flex-col h-full min-h-0`。Hook `check_pattern_invariants.sh` C.1 寫入時擋(P0 exit 2,僅掃本次寫入的內容;例外 `// @scroll-chain-allow: <reason>`);全庫用 `grep '<PopoverContent\|<HoverCardContent\|<DialogContent\|<SheetContent'` 走 audit。

---

## Consumer rule:必消費 primitive 不自刻 chrome(2026-04-29)

寫 Popover / Dialog / Sheet 內容必消費 `SurfaceHeader/Body/Footer`(或上層 `PopoverHeader/...`),**禁自刻 `<div className="px-loose ... border-(b|t)">` 取代**。

**Why**:primitive 自帶 padding token + PopoverHeader auto close X(popover.tsx#PopoverHeader,`!hideClose` 條件渲染)+ PopoverTitle typography + `data-popover-body` autofocus 標記;自刻 = padding/border/close X/title 大小 4 向 drift 起點(對齊 mindset #2)。

**Hook**:`packages/design-system/ds-canonical/hooks/post_edit_dispatcher.sh`(lib `_overlay_handcraft.sh`;原 `check_overlay_handcraft.sh` 已 folded)攔此 pattern;escape hatch `// overlay-handcraft-allow: <reason>` 同/前行。

---

## 兩欄 dialog 組合 canonical(組合,不做元件;2026-07-10 user 原話「應該不需要變為 DS 元件吧?」,全文見下方第 4 條引的提案檔)

兩欄 dialog 涵蓋兩種:「左內容 + 右 metadata」(工作項詳情類)與「左導覽 + 右內容」(設定類,見下方「左導覽 + 右內容」)。
兩種都**是產品層組合,不收進 DS 元件**——對齊 Atlassian(modal-dialog 無宣告式兩欄 API,官方以 composition 範例示範兩欄:[101-full-height-illustration.tsx#L85-L107](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L85-L107))
與 MUI(Dialog 無 split,[Dialog.js propTypes](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Dialog/Dialog.js#L378) API,欄由 layout primitive 組)。DS 只 codify 組合鐵律(違規簽名由
`check_consumer_app_invariants.sh` r3 機械攔;本 DS 範例的幾何由 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R25 量):

1. **各欄自帶 `<ScrollArea>` 獨立捲動**——禁兩欄共用單一 ScrollArea / 共用一條捲軸(每欄
   套上方「Body overflow canonical」模板,padding 進 viewport 內層 div)。
2. **divider = 右欄(`<aside>`)自持 `border-l border-divider`,貫穿 body 頂到底**——非獨立
   div、非只切半高。
3. **欄底 footer(如 comment composer)釘在所屬欄內**(欄內 `SurfaceFooter` chrome),
   非 dialog 全寬 footer——對齊 Atlassian 官方兩欄範例把 ModalFooter 巢狀進左欄([101-full-height-illustration.tsx#L88-L106](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L88-L106))。
   - **留言框常駐在原地**:留言 / 回覆輸入框一直顯示在原地(輸入框 + 送出鈕),不做「收起的留言框、點了才展開成編輯器」,不論放在對話框欄底、側欄或頁面(範例 `../../components/Dialog/dialog.stories.tsx` ExtraLargeTwoColumn)。出處:user 2026-11-26 決策卡 D1「我們沒有收起的設計，那不是應該就是一個常駐在原地的輸入框嗎？」(問句,判讀為不做收合 = AI)。
   - **多行留言框的高度上限**:會隨打字長高的多行留言框,**預設最高約 160px**(與 AI 面板輸入盒同值),超過在框內捲動,框外的版面不再被往下推。寫法是 Textarea 的 `autoSize={{ maxRows: 7 }}`(標準密度 158px、寬鬆 162px;`../../components/Textarea/textarea.tsx`)—— 只寫 `autoSize` 沒有上限,會一直長高(BL-1450)。**產品可以調整**:改行數,或自己給別的上限值。
     單行的留言框(`Input`)不長高,不適用。依據:user 2026-11-27 決策卡 H24b「最大高度可以設一個預設，但應該還是可以被消費者調整才對吧？然後高度可以照你建議」(建議 = 「統一 160px,跟 AI 面板輸入盒同值,超過就在框裡捲動」,選項文字由 AI 擬;前半句是問句,讀成「要可調」= AI 判讀)。
4. **header 維持全寬**,分欄從 body 才開始;× 留在這條標題列右端(`../../components/Dialog/dialog.spec.md`「關閉按鈕」)。
   依據:設定類 = 下方 C14 的 user 選擇;工作項詳情類 = 產品既有實作(`governance/planning/2026-07-10-dialog-split-body-proposal.md:52`),沒有對這一條的 user 原話【AI 推導】。
   同類先例:Salt 偏好設定對話框(頂端「Preferences」標題列與 × 跨全寬,下面左欄選單、右欄內容;<https://www.saltdesignsystem.com/salt/patterns/preferences-dialog>)。
5. **視窗窄到放不下兩欄時怎麼排,由產品依自己的內容決定**(上下排、收掉一欄、換成分頁都可以);DS 不訂統一的窄版,範例只示範放得下的時候。
   出處:user 2026-12-29 看過窄版示範後「消費者通常會再根據自己的情境和內容有一套rwd吧？」,同一則說這種範例太客製化、應該避免;讀成「不收窄版示範」= AI。

**Archetype**(照抄結構,禁憑記憶手刻):DS 範例 `../../components/Dialog/dialog.stories.tsx#ExtraLargeTwoColumn`(「超大檔位:兩欄記錄詳情」);同構先例 `file-viewer.tsx` InfoPanel(`<aside class="w-80 shrink-0 flex-col border-l border-divider">`)。
完整研究引文 → `governance/planning/2026-07-10-dialog-split-body-proposal.md`(元件化提案被 user 否決的紀錄)。

### 左導覽 + 右內容(設定類,2026-11-26)

**決定(逐字)**:2026-11-26 決策卡 C14,user 選「A:頂部全寬標題列 + 左分類 + 右內容(右欄頂端可選標題 = 選中分類)」(選項文字由 AI 擬)。
不做「左選單從頂端畫到底、右欄自帶標題列」:那要讓 × 離開全寬標題列,與 `../../components/Dialog/dialog.spec.md`「關閉按鈕」衝突。

**什麼時候用**:只影響自己、低頻的個人偏好(主題、語言、通知),照 `../../components/Sidebar/sidebar.spec.md`「A 和 C 並用」的分流(別種設定放哪也寫在那裡)。
分類少、一排放得下時,也可以把分頁放進標題列(`../../components/Dialog/dialog.stories.tsx#WithTabsInHeader`「標頭內含分頁」);何時從分頁換成左欄沒有一手門檻,不另訂數字。

上面五條照套,左導覽多出的部分:

- **標題列** = 既有 `DialogHeader`(標題 + ×),跨全寬 = 第 4 條。
- **左欄 = 分類導覽**:照本檔「List-as-region in overlay body」(從 body 頂起,上下留白由清單自己的 py 給,列自帶 `px-loose`);
  長相 = Sidebar 的列:同樣的列高、圖示與文字排法、滑過與目前所在那一類的樣子,不另做一套。
  依據:user 2026-11-26 決策卡 C15「我不確定你程式上想要怎麼做比較 ssot,但視覺上肯定是要 ssot 的吧？類似概念或是操作應該都會跟 sidebar 長得很像？」(問句;AI 讀成「視覺跟 Sidebar 同一套」)。
- **左欄的程式寫法 = 直接用 Sidebar 的選單零件,不另開元件**(2026-12-01,BL-002;AI 定 —— 原話把程式做法交給 AI;Calendar 的左欄同一套,`../../components/Calendar/calendar-parts.spec.md`「導覽小月曆」):
  - **外層** `<nav aria-label="<這組分類的名字>">`:寬 `w-[var(--sidebar-width)]`。欄裡另放固有寬、不能縮的內容(例:行事曆左欄的導覽小月曆)→ 寬改成「至少」`min-w-[var(--sidebar-width)]`,由那個內容撐開【2026-12-04 AI 推導,依 `../../components/DateGrid/date-grid.spec.md`「邊界案例」Density 條「容器(Popover / parent)以內容寬呈現」】。這一欄不是拿來切頁時,外層用一般容器、不套 `<nav>`(例:`../../components/Calendar/calendar.stories.tsx`)。
  - **裡面** `SidebarProvider`(只給列要的 `activeId` / `onActiveChange` / `size`;寫 `className="min-h-0"`,蓋掉給 app 外殼的 `min-h-svh`)+ `SidebarGroup` / `SidebarGroupContent` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton id`;用預設尺寸、不傳 `size="sm"`(sm 只給緊湊空間,`../../components/Sidebar/sidebar.spec.md` frontmatter `sm.when`)。直向放不下時包 `ScrollArea`(`viewportTabIndex={-1}`,捲動區不當 Tab 停靠點;寫法同 `../../components/ScrollArea/scroll-area.stories.tsx#SidebarNav`),不是改傳 `sm`。
  - **不放 `<Sidebar>` 外框** —— 它是版面上的 Menu,對話框在 AppShell 裡打開時仍在 AppShell 的元件樹裡,外框會去登記成 Menu、接收合與 ⌘B【AI 推導】。沒有 `<Sidebar>` 的 Provider 不接 ⌘B、不寫 `sidebar_state`(`../../components/Sidebar/sidebar.spec.md`「持久化與快捷鍵」)。
  - **為什麼不開新元件**:列的長相與鍵盤本來就住在 `SidebarMenuButton`,多包一層只多一份要跟著改的 API。GitHub Primer NavList 也是同一個列元件多處用:「NavList renders a vertical list of navigation links.」(<https://primer.style/product/components/nav-list/>)。
- **分隔線由左欄畫**(`border-r border-divider`,貫穿 body 頂到底)—— 第 2 條原文寫右欄畫,換成左導覽時改由左欄畫,
  與 Sidebar 自己畫右邊線一致(`sidebar.tsx` 的 `Sidebar`,左側 `border-r border-divider`)【AI 推導】。
- **右欄**自帶 `<ScrollArea>`(第 1 條);× 仍只在全寬的標題列(第 4 條)。頂端用選中分類的字當標題,要不要標頭元件看內容(`../header-canonical/header-canonical.spec.md`「何時不用」第 ② 題),兩種寫法都可以(依據同下一條的 H24a;「右欄可以用標頭」是 AI 照那句字面判讀的):
  - (a)**欄內標頭** `DialogPaneHeader` + `DialogPaneTitle` —— 這一欄有自己的操作、標題列下要分頁時:不隨內容捲動、捲動區從它底下開始;沒有 × 與其餘規則住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」
  - (b)**文字標題** —— 只有標題時:用文字樣式、隨內容捲動;也可以省略(Salt 窄版圖右欄直接從說明文字開始)。標題 → 第一個設定照 `../../tokens/layoutSpace/layoutSpace.spec.md`「標題區 → 內容」
- **兩欄頂端不要求對齊**(左欄第一列離標題列 8、右欄標題離 12,差 4 是對的):左欄照 Sidebar 的規則(清單自帶上下內距),右欄照 `../../tokens/layoutSpace/layoutSpace.spec.md`(內容區上方 = 規則 2,第一個是標題 / 欄位等一般元素 → `tight`;有欄內標頭時從標頭底下算起);欄內標頭自己的高度 / 內距 / 字級 / 底線照 `../header-canonical/header-canonical.spec.md`(由 `DialogPaneHeader` 給)。兩欄的頂不為了彼此對齊而另開例外。
  依據:user 2026-11-27 決策卡 H24a「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可，若右邊有用到 header也是確保有維持header設計原則即可」。
- **寬 `xl`、高 `fill`**:兩欄 → `xl`(`../../components/Dialog/dialog.spec.md`「寬度檔位」選檔規則);切換分類時內容高度會變 → `fill`(同檔「高度軸」)。
- **底部沒有頁尾**:為什麼、要按才存的那一類按鈕放哪、怎麼關 → `../../components/Dialog/dialog.spec.md`「Footer 按鈕」。
- **子頁的返回鈕**:右欄用欄內標頭,返回鈕在標題同一列最前面(`DialogPaneHeader` 的 `onBack`),規則與依據住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」。

**世界級**:IBM Carbon for IBM Products Tearsheet 也是先畫標題列、側欄放在標題列下面的內文區
(`TearsheetShell.js` 先建 `ModalHeader`、之後才在 `__body` 裡放 `__influencer`;
<https://cdn.jsdelivr.net/npm/@carbon/ibm-products@2.104.0/es/components/Tearsheet/TearsheetShell.js>)。

**範例**:`../../components/Dialog/dialog.stories.tsx#SettingsSubPage`(「個人設定」,右欄用寫法 (a))、`#ExtraLargeSettings`(test-only,「超大檔位:兩欄個人設定」,右欄用寫法 (b))。
**閘**:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R25 量本節與上方工作項詳情類的兩則範例(標題列跨全寬、× 在標題列右端、兩欄各自捲動、右欄用寫法 (b)、右欄內容上方 = `tight`)。

## 不屬本 primitive 的職責

- **Close 按鈕綁哪個 Radix Close**:由 DS 的 Header 元件(Dialog / Sheet / Popover)自己包 `<Button iconOnly dismiss>`,綁各自 Radix Close primitive,經 `dismiss` 交給 SurfaceHeader;**放在哪**(右側按鈕位、分隔線)由 SurfaceHeader 決定(見上方「右側按鈕位」)。
- **viewport-fill 高度邏輯**:Dialog 特有,由 DialogContent 自己算;公式(用 `svh`、受所在區塊限制)只住 `../../components/Dialog/dialog.spec.md`「最大高度(上限)」,body 怎麼捲照本檔「Body overflow canonical」(ScrollArea)。
- **radius / border / shadow / bg**:浮層外殼職責,由各浮層的 Content 自己套,不另外抽 primitive;Dialog 與 Popover 套同一組 token,值住 `../../tokens/elevation/elevation.spec.md`「浮層共用樣式」(Sheet 的差別見上方「新浮層照哪裡做」)。

---

## A11y 預設

overlay-surface 是 **layout pattern**,不持有互動行為;以下是各浮層元件(Dialog / Sheet / Popover / HoverCard,底層 Radix)共同的預設:

- **Role + ARIA**:
  - `Dialog.Content` / `Sheet.Content`(皆 wrap Radix Dialog)自帶 `role="dialog"` + `aria-labelledby`(連 DialogTitle id)+ `aria-describedby`(有說明時)。**modality 機制**:Radix 不發 `aria-modal` 屬性(各家 AT 支援不一致),而是用 `hideOthers`(把背景 sibling subtree 套 `aria-hidden`)+ `RemoveScroll` 達成 modal
  - `Popover.Content` 是 non-modal,也帶 `role="dialog"`;有 `<PopoverTitle>` 時 DS 自動接 `aria-labelledby`,沒有標題時 consumer 自傳 `aria-label`(`../../components/Popover/popover.spec.md`「A11y 預設」)
  - `HoverCard.Content` **無 role**(Radix react-hover-card 不發任何 role)
- **Focus trap / Tab 走向**:
  - **對話框型浮層 Tab 留在裡面** —— Dialog / Sheet 是 modal trap(Tab 繞圈,滑鼠點外面焦點也出不去);Popover 也在面板內繞圈,但點外面可離開並關閉。依據 W3C「Like non-modal dialogs, modal dialogs contain their tab sequence.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>)
  - **選單類浮層 Tab = 收起並往下走**(DropdownMenu、單選下拉;規則住 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」)
  - HoverCard 焦點不進卡片(Radix 把卡片內可 Tab 節點設 `tabindex="-1"`),Tab 從觸發元素照頁面順序走
  - 關閉後焦點還給誰:同上 keyboard-model「關了之後焦點去哪」
- **按住 Enter 或空白鍵打開、關掉**:焦點換了地方之後,同一次按住的重複按鍵不算數,放開才照常 —— 打開時不按到裡面第一個控件;用 ×、取消、選單的一項關掉時,不把它又打開。一般按鈕按住會連按、文字框裡按住 Enter 連續換行、按住方向鍵打開選單接著往下走,都照瀏覽器原樣。全部浮層同一支(`../../lib/overlay-held-key.ts`),元件不各自擋。React Aria 的按壓一律不理重複(<https://unpkg.com/react-aria@3.54.0/dist/private/interactions/usePress.mjs> 第 257 行),Ant Design 的下拉鎖到放開(<https://unpkg.com/rc-select@14.16.8/es/BaseSelect/index.js> 第 270、312–316、333 行)【AI 推導,2026-12-27 BL-1450】
- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)。浮層疊浮層時點外面與 Esc 一樣一層一層關,差在一下能關幾層:**Esc** 一次只關最上層(哪些不算一層、剛打開時怎麼判 → `ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」);**點外面**是每一層各問一次「這裡算不算我的外面」,算的都關 —— 點在上層外、下層裡只關上層,兩層都算外面(例:點頁面空白)就一起關。算不算某一層的外面,由上往下取第一個符合的:

  | 按在哪裡 | 關不關這一層 | 怎麼認 |
  |---|---|---|
  | 這一層自己的零件,含它 portal 出去的(JSX 寫在這一層裡面的另一個浮層也算,不管它錨在哪裡) | 不關;焦點搬進它也不關 | **元件樹**:這一下事件有沒有經過這個元件(`../../lib/composite-field-focus.ts` `useOwnTreeEvents`;Radix 也這樣認) |
  | 從這一層開出來、畫在它元件樹外的另一層,含它再往下開的層(例:清單浮層點一項,在那一項旁邊開的詳情) | 不關;焦點搬進它也不關 | **錨點在這一層裡、而且比這一層晚開**,兩個條件缺一不可,鏈上每一層都要成立(`../../lib/overlay-nesting.ts` `isInChildLayer`;Popover / DropdownMenu(含子選單)/ HoverCard 的內容都登記開啟順序與錨點) |
  | 畫在遮罩上面、不屬於這一層的東西(Toast、使用端疊在遮罩上的元素)—— 只有 modal 有這一列 | 不關 | 按下那一點**遮罩在目標底下**(`../../lib/overlay-modal-mask.ts`),不以「按在哪一種元件上」代替;規則與出處 → `../../tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」 |
  | 其他:裝著它的外層面板、同一個外層裡的另一個欄位(連同那個欄位掛在另一層的零件)、錨在別處的浮層、遮罩本身、頁面 | 關 | 錨在別處的浮層一打開、焦點搬進去就關,不等使用者點它 |

  - **產品的三個「框外」回呼只在這一層開著時叫**(`onPointerDownOutside`、`onFocusOutside`、`onInteractOutside`;Dialog、Sheet、Popover、DropdownMenu、ContextMenu、FileViewer 同一支 `../../lib/outside-while-open.ts`)【AI 推導 2026-12-28】:已經在關就不叫,收起途中按外面、移焦點也不叫。關閉那一刻焦點就還給開啟者,那不是使用者跑到框外;產品在這裡問「要放棄修改嗎?」的話,填完按「完成」也會跳出來。按下的以按下時為準:再按一次觸發鈕關掉的那一下,按下時還開著,照叫一次。React Aria 同樣只在開著時才接(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useOverlay.ts#L142-L146>)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` O-outside 列。
  - **收起途中再按打開它的那顆鈕 = 重新打開**【AI 推導 2026-12-28】:留著開,焦點照第一次打開那樣進去。元件的觸發鈕、產品自己的普通按鈕都一樣(同一支 `outside-while-open.ts`)。擋頁面的那幾種收起途中遮罩還蓋著,按不到底下的鈕,不在此限。同一支閘 O-reopen。
  - **不得放寬**成「按在任何一層浮層裡」或「按在不裝著它的那一層」(2026-11-03 SelectMenu / InlineEdit 修前就是前一種,面板裡的選單點外不關)。第二列也不能只看一半:只看錨點,一個先開著、後來被改錨到這一層某一列的浮層會被誤認;只看先後,一個晚開但錨在頁面別處的浮層會被誤認。
  - **「按在哪一層」照按下那一刻認**(2026-12-03 BL-214):Radix popover 1.3 起把點外關閉延到 click 才判,到那時第三層選單可能已經選完關掉,照判的那一刻認會認不到、清單被關。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` N 列(對照組:不認、放寬成任何一層、只看錨點、只看先後、只認一層、照判的那一刻認,各自紅;最後一種只在延後判的 Radix 上分得出來,CI 以範圍內最新版那棵樹跑)。
  - **延後判的那一下不准弄丟(2026-12-05 BL-261)**:同一下點擊在 click 冒泡到 document 之前就掛上蓋全頁的層(例:AgentPanel 歷史列的刪除鈕開刪除對話框),Radix 會把等著 click 的點外關閉丟掉、這一層永遠不關 → PopoverContent 只補「弄丟」的那一種、照 Radix 本來的順序處理(`../../components/Popover/popover.tsx` `useDroppedOutsidePress`;閘 `scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs` A-rename / A-delete)。
  - **剛打開就按在外面也算**:Radix 掛上後要等一個計時器才開始聽,主執行緒忙時緊接著的那一下沒有人收到 → 不擋背景的浮層(選單、Popover 與用它做的下拉 / 日曆)由 `../../lib/overlay-early-press.ts` 補上、照同一個順序處理;Dialog / Sheet 不補(這麼早的一下是衝著蓋住前的畫面按的)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` 的 `*-blank-at-open`。
  - **依據**:Radix 以元件樹認「按在這一層裡」(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L221-L296>);清單旁再開詳情、清單留著 = user 採納的做法(原話 → `../../components/Calendar/calendar-decision-ledger.spec.md` 的 C4;別家行事曆的實測 → `../../components/Calendar/calendar.spec.md`「點清單裡的事件」);「錨點在這一層裡、比這一層晚開」這條判準【AI 判定,工程決策】。
- **AutoFocus on open**:`PopoverContent` 預設已接好(找 body 第一個表單控件,跳過 close X 避免 tooltip leak;規則 `../../components/Popover/popover.spec.md`「A11y 預設」開啟焦點),consumer 要別的落點才傳自己的 `onOpenAutoFocus`。Dialog / Sheet 的落點住 `../../components/Dialog/dialog.spec.md`「A11y 預設」的「開啟落點」;欄位類浮層(Select / Combobox / DatePicker / TimePicker)住 `../../components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三

**SurfaceHeader Title 可被 ARIA 關聯**:DialogTitle / SheetTitle / PopoverTitle 會自動接;標題用別的元素時,consumer 把 `id` 傳到那個元素、Content 用 `aria-labelledby={id}`(不強制 id 命名)。

---

## 何時不用

- **Toast / Alert**(Family 2 List item 視覺對齊):那是 row-item layout 不是 surface-section,不要套本 pattern。
- **Tooltip**(純文字短提示):無結構化需求,不包 Header/Body/Footer。
- **HoverCard**(自由組合互動浮層):目前 consumer 自行組合內容,視未來是否引入 Header/Body/Footer 需求再納入 consumer。
- **近親分界**:固定高度 app chrome(Sidebar header / toolbar / top bar)屬 **Chrome header(Fixed-h)家族**,用 `<ChromeHeader>` 非 SurfaceHeader——跨家族契約 SSOT 見 `patterns/header-canonical/header-canonical.spec.md`。

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「Dialog / Sheet body 直接 wrap SurfaceBody」 | 否——走 ScrollArea canonical(見「Body overflow canonical」) |
| 「list 場景需要 `flush` variant」 | 已撤回;用 className override + 自管 list wrapper(見「List-as-region」) |
| 「SurfaceHeader 自帶 close X」 | 否——× 由 DS 的 Header 元件包 `<Button iconOnly dismiss>` 綁自己的 Radix Close,經 `dismiss` 交給 SurfaceHeader 排位(見「不屬本 primitive 的職責」) |
| 「SurfaceFooter 也套 unbounded slot trick」 | 否——footer 慣例放 bounded action buttons,僅 padding + border-t |

---

## 相關

- `../../components/Dialog/dialog.spec.md` — modal 浮層 consumer
- `../../components/Popover/popover.spec.md` — non-modal 浮層 consumer
- `../../tokens/layoutSpace/layoutSpace.spec.md` — padding token 來源(`--layout-space-loose` / `--layout-space-tight` / `--layout-space-bottom`)
- 本檔搬出的經過(舊寫法、更正、量測)逐字住 `governance/archive/2026-12-23-spec-moved/overlay-surface.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `app-shell.spec.md`
- `calendar.spec.md`
- `coachmark.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `element-anatomy.spec.md`
- `empty.spec.md`
- `file-item.spec.md`
- `header-canonical.spec.md`
- `item-anatomy.spec.md`
- `layoutSpace.spec.md`
- `menu-item.spec.md`
- `motion.spec.md`
- `overlay-chrome-sizing.spec.md`
- `popover.spec.md`
- `sheet.spec.md`
- `sidebar.spec.md`
- `time-picker.spec.md`
- `width-container.spec.md`
