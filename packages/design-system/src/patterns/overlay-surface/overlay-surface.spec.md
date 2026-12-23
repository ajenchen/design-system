---
pattern: overlay-surface
internal: true
family: composite  # composes SurfaceHeader/Body/Footer,非 Family 1-4 row element
scope: overlay / 常駐面板 / 頁面置底按鈕列的 shell sub-components (SurfaceHeader / SurfaceBody / SurfaceFooter + padding SSOT) — DS 元件內部消費(誰在用以 import 為準,不在這裡列舉:列舉一定會漏、會過期);非 DS 元件經 subpath 包裝後使用(ui-development.md「Internal primitive」:internal ≠ 禁用);HoverCard 未納入,見「何時不用」
---

<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; 本檔未附出處清單。 -->

# Overlay Surface 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限與當年「cap 800」的來歷 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> 多個 overlay 元件共用的結構 SSOT(誰在用以 import 為準,見檔頭 scope;本檔不列舉)。定義 SurfaceHeader / SurfaceBody / SurfaceFooter sub-components + v5 `data-unbounded` slot trick + padding-based header canonical + dismiss size canonical。多 overlay 元件消費,scope 本質 > 單一 pattern。

## 定位

Dialog 和 Popover 的**結構化 sub-components 共用 primitive**——提供 Header / Body / Footer 的統一 padding + 分隔線語言。本 pattern 是 **SSOT**,Dialog 與 Popover 不自寫 padding token。

**Layout Family**:非上述 family — structural container primitive(不是 element-level layout,是 surface-level 分區)。

**Consumers**:誰在用以 import 為準(檔頭 scope),本檔不列舉 —— 2026-12-11 前這裡列了一份,跟檔頭「不在這裡列舉」矛盾(BL-380 L-23)。消費方式的兩個例外各有一節:Dialog / Sheet 的 body 不直接包 `SurfaceBody`、走 ScrollArea(「Body overflow canonical」);PopoverBody 直接包 `SurfaceBody` bare(同節「Popover 例外」)。未來任何其他「elevation-200 浮層」(如 Drawer)的結構化 sub-components 都應消費本 primitive。

---

## 規則

### 三個部位的機械把手(`data-slot`,2026-09-17 補)

`SurfaceHeader` / `SurfaceBody` / `SurfaceFooter` 的根節點各帶一個固定 attribute:
`data-slot="surface-header"` / `"surface-body"` / `"surface-footer"`。它是**給機械閘與稽核腳本用的定位點**,
不是樣式 hook,也不是 consumer 該依賴的 API;`{...props}` 在它後面,consumer 真要覆寫仍覆寫得掉。

**為什麼需要**:本檔的 invariant 幾乎都是「某個部位相對另一個部位」的幾何關係(列前緣 vs header 標題、
footer 按鈕左緣 vs header 標題),閘要量就得先指得到那三個部位(2026-09-17 死選擇器錨例 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

對齊 shadcn/ui 的 `data-slot` 慣例(每個 sub-part 一個穩定 attribute,例 [separator.tsx#L15](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/separator.tsx#L15)、[pagination.tsx#L104-L116](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L104-L116))與 Radix 的 `data-*` part 契約。

### SurfaceHeader
- 根節點帶 `data-slot="surface-header"`(column mode 與單列 mode 兩個分支都帶)
- `border-b border-divider`(上下分隔;**例外**:給了 `tabsSlot` 時撤 border-b,由 tabs underline 接管 paint,並自動切 column mode — 契約 SSOT 見 `patterns/header-canonical/header-canonical.spec.md` W1 / W2)
- `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]`
- `flex items-center gap-2 shrink-0`(不被 flex-grow 壓縮)
- **標題區(浮層標題區的唯一住所;Dialog / Sheet / Popover / 決策卡各自的規格只指回這裡)**:左欄由上而下 =〔小標〕〔標題〕〔說明〕,右側 =〔操作〕〔分隔線〕〔×〕(× 永遠最右;排法見下方「右側按鈕位」)。**小標、說明預設都不出現,兩者不同時用**;都需要時說明寫進內文。
  - **標題**:單行截斷 + 截斷才顯的 tooltip(`components/Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容」);字級 modal 16 / 非 modal 14(`./overlay-chrome-sizing.spec.md`「Overlay title typography canonical」)。
  - **小標**(`SurfaceEyebrow`;程式名 eyebrow 是 `naming-conventions.md` 三重測試唯一三題全過的詞:strapline / caption / label / overline 各有一題不過):選填,放標題上方;一行(截斷規則同標題);`text-caption font-medium text-fg-secondary`(12px / 500);距標題 `--item-gap-eyebrow-title`(2px,與 `--item-gap-label-desc-*` 同組)。例:決策卡步數「1 / 3」。規格值出自 user 2026-10-29T09:03:42Z 提案(逐字節錄;全文在 10-29 對話第十輪的逐字彙整(本機紀錄,不進版控),前面另有 SSOT 住所與「title 上方應該也要可以選擇是否秀出 strap line」、後面另有「跟description是否需要取捨？我覺得這可能也需要研究」:「strap line 距離 title 一樣是規範的2px 然後strap line 不超過一行,然後是12px的500粗的fg-secondary色的字體 你覺得如何？」;句尾是問句,落地 = AI 採用提案)。
  - **說明**:選填,放標題下方;只放跟標題緊密相關的一句短資訊(例:編號 · 指派、最後編輯時間),較長的寫進內文;`text-body text-fg-secondary`、距標題 `--item-gap-label-desc-reading-lg`(`DialogDescription` / `SheetDescription`);換行照 `patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」的閱讀模式,自然換行、不截斷。出處:user 2026-11-06 回「照你建議」,選定 AI 提的說明位置乙(說明留在標題區但只放一句短資訊、不跟小標同時用)。
  - **×**:固定在 header 頂部,佔位 = 標題一行高(`CHROME_UNBOUNDED_SLOT` 把 × 縮成標題行高、`[data-dismiss]` 靠上),小標、說明出現與否都不移動;沒有小標時 × 中線 = 標題中線。方向出自 user 2026-10-29T08:36:00Z 反問(逐字節錄;全文在 10-29 對話第九輪的逐字彙整(本機紀錄,不進版控),開頭另有「第三題」、句尾另有「應該沒有任何的世界級設計是這樣吧？」:「但 strap line本身是 optional 的 如果因為其的出現與否而讓 x 距離 header 頂部的距離變來變去不是非常奇怪嗎？」;問句只取方向);佔位取標題行而非小標行 = AI 推導(沿用既有 slot = 標題行高,所有既有標題區零變化)。閘 `scripts/gates/browser/overlay-header-title-area-invariant.mjs`。× 的錨線 = 標題一行 `--surface-chrome-slot-h`;原則正本(含兩個例外、程式兩層寫法)= `../element-anatomy/element-anatomy.spec.md`「第一行中線」。
- **右側按鈕位**(`actions` / `dismiss`,Dialog / Sheet / Popover 的 Header 與 DataTable 狀態面板共用):consumer 只傳按鈕 —— 標題列操作放 `actions`,× 由 DialogHeader / SheetHeader / PopoverHeader 內建(raw SurfaceHeader 放 `dismiss`);SurfaceHeader 排成〔操作 …〕〔分隔線〕〔×〕,兩者都有時**自動**放分隔線、只有一方時不放。排序、variant 與分隔線照 `../action-bar/action-bar.spec.md`「三、Variant 與排序」「五、分隔線規則」第 3 條(誤觸保護)與「分隔線幾何」(兩側各 12;線長 = 按鈕原生高 − 8,sm 20 / 寬鬆 24 —— 縮位由整個操作區承擔、區內按鈕保持原生高,見 `./overlay-chrome-sizing.spec.md`「覆蓋範圍」),尺寸一律 `sm`(`../header-canonical/header-canonical.spec.md` §4);標題列操作預設 `variant="text"`(不撐高標題列),放有外框的按鈕時標題列自然長高、按鈕與標題同一條中線。**禁**在 children 自刻右側操作區或分隔線、或 `hideClose` 後自己塞 ×。閘 `scripts/gates/browser/overlay-header-actions-invariant.mjs`(靜態 + 幾何)。**另:標題前的返回鈕位**(`back`,2026-11-30,待辦 BL-038):子頁的返回鈕放在標題同一列、最前面,接著是標題;鈕 = `Button variant="text" size="sm" iconOnly`(左箭頭)。佔位照 × 那套縮回標題一行高(`CHROME_UNBOUNDED_SLOT`)並靠上 → 標題列不變高、小標 / 說明出現與否都不移動、中線 = 標題第一行中線;與標題相距 = 標題列的 `gap-2`(8);左緣貼齊標題列內距(同 × 右緣貼齊內距)。它不屬於右側按鈕位,不參與分隔線。目前只有 `DialogPaneHeader` 的 `onBack` 給這一位(何時有子頁、依據與世界級對照住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」);DialogHeader / SheetHeader 型別不收。閘 `scripts/gates/browser/overlay-header-actions-invariant.mjs`(返回鈕四項 + 對照組)。

### SurfaceBody
- 根節點帶 `data-slot="surface-body"`
- 左右 `px-[var(--layout-space-loose)]`;上下內距由容器自己給 —— 根節點宣告 `data-layout-body="hug"`(不擋頁面、貼內容),底依最後一個東西照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「容器自己判,不由寫的人挑值」(實作 `layoutSpace.css`)。本規格不寫上下內距的值(2026-11-17 前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
- **內文字級繼承整頁預設,外殼不另設**(2026-11-24):`SurfaceBody` 與各浮層外殼(`PopoverContent` / `HoverCardContent` / `DialogContent` / `SheetContent`,含 `DialogBody` / `SheetBody` 的 ScrollArea 內層)都不設字級;浮層經 Portal 掛在 `body` 底下,沒自己設字級的內文吃整頁預設字級 —— 值與住處只在 `../../tokens/typography/typography.spec.md`「整頁預設字級」,本檔不重述。要別的字級,在那段文字(或使用端自己包它的容器)上設 `text-*`(例:Coachmark 內文區的主標 `text-body-lg`、說明 `text-body`,`components/Coachmark/coachmark.tsx`);DS 的外殼與 `SurfaceBody` 原始碼不加字級 class,免得成為整頁預設以外的第二個住處。Tooltip 不在此列:泡泡本身就是那段文字,自帶 `text-body`(`components/Tooltip/tooltip.tsx` 的 `TooltipContent`)。
- **永遠套 `flex-1 min-h-0 overflow-y-auto`**(viewport-aware scroll:視窗太小時 body 內捲動;非 flex-col parent 內 flex-1/min-h-0 不起作用,放在任何容器都安全;`overlay-surface.tsx#SurfaceBody` 恆套;2026-05-31 更正前的矛盾寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**這句的對象是 primitive 自己**:恆套的 `overflow-y-auto` 是 SurfaceBody 給 bare consume 浮層(Popover 等)的捲動底線,不是給使用端照抄的寫法;使用端不自寫 overflow,Dialog / Sheet 的 body 也不直接用 SurfaceBody(下節「Body overflow canonical」的對象,2026-12-11 釐清,BL-318)。consumer 依浮層類型:
- **Focus ownership**:SurfaceBody 不預設 `tabIndex`——短內容時它不是 scroll region,一律塞進 sequential focus order 會製造多餘 tab stop。當 bare SurfaceBody 在定高/viewport 壓縮下**實際 overflow**、**而且裡面沒有可 Tab 的東西**時,consumer 必須傳 `tabIndex={0}` + `role="region"` + 語意明確的 `aria-label`;SurfaceBody runtime 內建 inset DS focus ring。框另由外層框圖層再畫一次:SurfaceBody 自己多一層不捲動的外層 `data-surface-body-frame`,用 `::after` 疊在捲動內容上面、與捲動層同形同大(捲動層 `isolate`),捲到上下緣的有定位的內容(勾選框、`relative` 的列)不再蓋掉框的一段(2026-12-20 BL-510;同 ScrollArea Root 的框圖層,`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」捲動區那一列)。外層只畫框:ref / className / tabIndex / role / `aria-*` / `data-*`、`data-slot="surface-body"` / `data-layout-body` 都在捲動層,使用端寫法不變;多這一層帶來兩件事(2026-12-22 BL-802):外層是定位基準(`relative`),body 裡 `absolute` 的東西以 body 區看得到的那一塊定位、不跟著捲(要跟著捲 → 包一層 `relative` 在內容裡);捲動層是疊放層(`isolate`),body 裡的 `z-index` 只在 body 內比、蓋不過標題區與底部區。使用端傳 `hidden` 時外層一起不佔位(用 class 隱藏不會,要收起整個 body 用 `hidden` 或不渲染);外層把 flex 鏈接下去(`flex-1 min-h-0 flex-col`)。閘 `scroll-area-tab-stop-invariant.mjs` (C) 量 test-only 範例「內文捲動(焦點框量測)」四邊。`BodyScrollKeyboard` story(test-only)的 play assertion 機械驗證該具名節點確實 overflow 且可聚焦。Dialog / Sheet 正式 consumer 仍優先走下節 ScrollArea canonical。
  - **Popover**:多數 bare consume,padding 即是總 padding
  - **Dialog / Sheet**:consumer **不直接 wrap SurfaceBody**——走 ScrollArea canonical(下節),padding 搬到 ScrollArea viewport 內層 div
- **裡面要最大寬時**(BL-630):SurfaceBody 與 Dialog / Sheet 的 ScrollArea 內層(`DialogBody` / `SheetBody`)已給兩側 loose,一併把 `--width-container-px` 設成 0 —— 裡面的 `WidthContainer` 不再加自己的 loose,窄時兩側仍只有 body 那一個。何時包、公式與量法只住 `../../components/WidthContainer/width-container.spec.md`「版面規則」浮層 body 那一條,本檔不重述。
- **邊界**:空 children → 不渲染 placeholder、無最小高度(定高浮層內仍被 `flex-1` 撐滿剩餘空間);viewport 極小 → 見「Viewport-aware scroll chain invariant」節(body 內捲動);loading / error / empty 屬 consumer 內容層職責,非本 structural pattern(見 `dialog.spec.md`「狀態處理的職責邊界」)

---

## Body overflow canonical(Dialog / Sheet 必用 ScrollArea)

**規則**:Dialog / Sheet 的 body 會 viewport-fill + 長內容需捲動時,**必須用 `<ScrollArea>` wrap**,禁止自寫 `overflow-y-auto` / `overflow-auto`。**對象**(2026-12-11 釐清,BL-318):使用端,以及 `DialogBody` / `SheetBody` 的內容層;上節 SurfaceBody 恆套的 `overflow-y-auto` 是 primitive 自己的捲動底線,不在此列 —— Dialog / Sheet 不直接 wrap SurfaceBody,所以兩句不會落在同一個元素上。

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

- `flex-1 min-h-0` → 撐滿 Content 剩餘高度(min-h-0 防止 flex child 撐破 container);`fillY` + 內層 `min-h-full` → 內層至少撐滿可視高,只放一個 Empty 時才置中得了(`../../components/Empty/empty.spec.md`「垂直定位」有框;2026-11-27 DialogBody / SheetBody 起、2026-12-01 BL-151 範例的各欄補上;沒有底部列的側滑面板下緣是視窗底 → 靠上,2026-12-12),內容多時照常長高、從頂端排
- Padding 搬進 ScrollArea viewport 內的 inner div(因 ScrollArea Root 自己是 `overflow-hidden`,padding 應在捲動內容上;不只 Dialog / Sheet 主體,所有捲動區的通用規則 → `../../components/ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)
- 上下內距由容器自己給(`data-layout-body`;`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「容器自己判」):Dialog / Sheet 擋住頁面 = `fill`(「大容器底部多一拍」= 規則 4 第 1 列);SurfaceBody(Popover 等)= `hug`,同層後面接 SurfaceFooter 時一般元素也照第 1 列(2026-11-27)。底依最後一個東西的值只住規則 4 表,本規格不寫底距的值(2026-11-17 前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**Popover 例外**:Popover 無 viewport-fill、內容預期短,PopoverBody 直接消費 SurfaceBody bare;長內容照樣用 PopoverBody 捲,不另包 ScrollArea;body 裡沒有可 Tab 的東西時照「Focus ownership」補 `tabIndex` 與名稱。

**Coachmark**(2026-11-22 改,與長內容 Popover 同款):高度隨內容、最高到 PopoverContent 的可用高度;超過時 Header / Footer 固定,中間內容區(Media + Body)包 `<ScrollArea className="flex-1 min-h-0">` 捲動,內容區真的捲得動時才給 viewport `tabIndex=0`(短內容不是捲動區,同上「Focus ownership」)。規格見 `../../components/Coachmark/coachmark.spec.md`「高度與捲動」(2026-11-22 前本段的舊寫法與撤回經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

---

## List-as-region in overlay body(2026-05-01 canonical,取代 v4 flush API)

當 overlay body(Dialog / Sheet / Popover)**內容是一個 unbounded list**(contact picker / settings menu / command palette / nav)時 — body 不該有 chrome padding,讓 list 自管視覺節奏。

**判定條件(唯一)**:body 撤掉左右 chrome padding(`!px-0`)+ list outer wrapper 自帶 `py-2`(並標 `data-layout-region="unbounded"`)+ 列的左右內距 = loose(在清單容器設一次,下方 invariant 1)。上下由容器自己給:清單在 body 最前面 → 頂 0、在最後面 → 底 0(`layoutSpace.spec.md` 規則 2 / 規則 4「容器自己判」;判法穿過沒有標記的包層,層數上限住 `layoutSpace.spec.md` 規則 2 開頭)。2026-11-17 起底部自判、**2026-11-27 起頂部也自動判斷**(產品 canary 回報 H4,修前經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段),不再寫 `!pt-0` / `!pb-0`。三件事全成立即是 List-as-region。**item 用不用 `MenuItem`、有沒有 hover 底色,都不是判定條件** —— hover / focus / selected 屬 state 視覺,跟隨永久視覺層分類,不獨立觸發分類(同向旁證:`../element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」段落的 state-follows-permanent-layer 原則;該段本身管的是相鄰 item 的 gap,不是本判定條件,故只作旁證不作條文)。

### 為什麼**不**做成 body variant(`flush`)

2026-05-01 移除 `<DialogBody flush>` / `<SheetBody flush>` / `<PopoverBody flush>` variant。原因:

1. **Variant 不解決底層脆弱**:flush 只省一行 chrome padding override;consumer 仍要管 list outer `py-2` + 列的左右內距 — 加 1 row search/banner 就破功(body 反而沒 chrome padding,更難排版)。容器自判(2026-11-17,`data-layout-body`)不是 variant:看的是最後一個東西,清單後面多一列就自動回到那一列的值,不會破功。
2. **世界級主流不做 universal flush**:Material M3 / Atlassian Dialog / Mantine Modal / shadcn Dialog 都讓 consumer 用 className override 處理。Polaris 有 flush API 但 scope 極窄(只 ResourceList in Modal)。Mainstream 把這個 case 歸 consumer 自管。 <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
3. **Single API surface**:body 一律 chrome padded,list-only 場景用 `className="!px-0"` 撤左右 + 自管 list outer wrapper(標 `data-layout-region="unbounded"`,上下由容器自判成 0)— surface 概念清楚,不雙路徑。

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
1. **列的左右內距在清單容器設一次**:選單列的水平內距讀 `--item-px`,浮層 body 裡的清單在 Command 根傳 `gutter="surface"`(= loose),整份清單的列一起換;body 的 chrome padding 撤為 0(Family 2 列見上一段)。值、預設與「禁止寫在單列的 `className`」只住 `../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」;列的上下留白只住同檔「列的上下留白」。2026-12-11 前本段範例把 `px-loose` 寫在單列 `className`、條文寫「item 自帶 `px-loose`」,跟上面兩處相反(BL-410)
2. **列的最前緣對齊 header title**:item 的 padding-box 左緣 = chrome `px-loose` 起點 = header title 左緣 X 軸對齊。
   **對齊的是列的前緣,不是文字** —— 列有前綴(勾選框 / icon / 頭像)時,文字自然被前綴推開,那是對的。
   依據:`../element-anatomy/item-anatomy.spec.md`「結構:四個獨立 slot」content 列(content 槽佔剩餘空間,沒有自己的 x 錨點)、
   同檔「Prefix 類型對齊:作用域是「同一 group 內」,不是整個元件」(label x 受前綴尺寸影響,對齊只在同 group 內成立;跨 group 永不強求;
   為了讓文字齊左而改前綴尺寸 = 該段「錯誤示範」)。同一條線的 footer 版本見下方「Footer px」段,
   對齊的同樣是按鈕左緣而非按鈕文字。
   **唯一要客製的就是列的水平內距**,做法是第 1 條(清單容器的 `gutter="surface"`);除此之外不改列的任何幾何。
3. **若 item 有 hover / selected 底色**:該底色必鋪滿 chrome 內邊,且 content 離底色邊緣 ≥ loose(第 1 條的容器內距即同時滿足;列不圓角,`../../tokens/radius/radius.spec.md`「`rounded-md`」段「清單列不圓」)。**底色有無不是 List-as-region 的判定條件** —— 見上方「判定條件(唯一)」

幾何:
```
chrome 邊 ─ hover bg 左邊 ─────── [ loose breathing ] ─────── content 左邊
  (x=0)     (x=0, flush chrome)                           (x=loose, 對齊 header)
```

### 世界級對照(Linear-family canonical;≥5 家) <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

| DS | Body padding | Item padding | Hover bg flush chrome? |
|----|---|---|---|
| Linear Cmd+K | 0 | loose | ✓ |
| Notion page list | 0 | loose | ✓ |
| Slack channel list | 0 | loose | ✓ |
| Raycast / Spotlight | 0 | loose | ✓ |
| VS Code Quick Pick | 0 | loose | ✓ |
| Material M3 / Polaris Modal+List | px only | item inset | ✗(另一合法家族,鬆散版)| <!-- @benchmark-unverified -->

本 DS 選上表 ✓ 那一族(列表 0 inset、loose 間距)。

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

用選單列(`Command` + `CommandItem`,列本身是 `MenuItem`),不自刻 `<button>` hand-craft,也不裸用 `MenuItem`(`../../components/Menu/menu-item.spec.md`「何時用 / 何時不用」:裸用會失去鍵盤與焦點管理)。結構同上方「Canonical pattern」:Command 根傳 `gutter="surface"` 讓列的前緣對齊 dialog header,單列不寫 `className` 改內距。實際範例 = `../../components/Dialog/dialog.stories.tsx`「選擇標籤」。

**何時該用 MenuItem vs hand-craft**:
| 情境 | 選 | 理由 |
|------|----|------|
| 純文字 / icon + label 選項(scanning mode)| MenuItem | Family 1 menu rhythm |
| avatar + title + description(reading mode)| hand-craft Family 2 結構 | MenuItem 是 scanning typography |
| 要做 `<Command>` 搜尋 | SelectMenu(cmdk-based)| dialog 內用獨立 primitive |

**更高層設計判斷**:
- 單擊即生效 → `DropdownMenu` / `SelectMenu`(浮層),**不用 Dialog**
- 暫存選擇 + Save CTA 才 commit → `Dialog + MenuItem`(本 pattern)
- 一顆按鈕彈出的清單用 `DropdownMenu`、`SelectMenu` 還是面板(Popover):判準只住 `../../components/Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」

### 預設:浮層的 body 是一份可選清單 → 走選單列(user 拍板;原話(逐字)「我是覺得若 modal 內的內容本質跟 select menu 一樣都是在做類似的事情的話（選擇某個東西的值），那應該預設是選單吧？至於欄位顯示的部分，我覺得也是選單」,2026-09-16 22:37 對話紀錄 b1e3fe19 第 150794 行,回的是「篩選面板要不要換成選單列」;規格原記 2026-09-17)

**判準**:Dialog / Sheet / Popover 的 body **主體就是一份可以選的清單**時,**預設**走 List-as-region + 選單列,
不要另外用表單控制項(`CheckboxGroup` + 裸 `Checkbox`)自組。

- **為什麼**:同一個「從清單裡挑」的互動,不該因為容器是下拉選單還是浮層就長得不一樣。
  `DropdownMenu` 已經是選單列(`dropdown-menu.tsx#DropdownMenuItem`),DataTable 的欄位顯示面板也已經是
  (`data-table-column-visibility-panel.tsx#DataTableColumnVisibilityPanel`)—— 篩選面板原本是唯一的例外,是漂移不是設計。
- **點一下就生效、還是要按 CTA 才 commit,不影響本條**:那是上一段「更高層設計判斷」在決定容器,
  跟列用什麼元件是兩個獨立的軸。
- **容器必須提供鍵盤與 listbox 結構**:裸用 `MenuItem` 是 `components/Menu/menu-item.spec.md`
  「何時用 / 何時不用」表「把 `<MenuItem>` 當選單項、卻不放在 `DropdownMenu` / `SelectMenu` 等選單外層裡」那列明文禁止的。用 `Command`(cmdk)包起來 ——
  它自帶方向鍵導覽與 `role="listbox"`,沒有搜尋框時清單自己在 `Tab` 路上、浮層打開焦點就落在它(`components/Command/command.spec.md`「A11y 預設」),`SelectMenu` 內部走的就是這條路;
  `CommandGroup` 自帶的 `py-2` 正好就是本 pattern 要的上下呼吸。
  canonical 實作見 `stories-helpers/scene/status-filter-popover.tsx` 的 `StatusFilterPopover`(Popover 展示「篩選面板」;2026-11-29 前住 `components/Popover/popover.stories.tsx` 的 `StatusFilterPanel`)。
- **不適用**:那些列**根本不能被選**時(例如成員名單、通知設定這種展示列)—— 那不是選單,
  走上面「何時該用 MenuItem vs hand-craft」表(一列一個開關的設定列走 `../../components/Switch/switch.spec.md`「設定列 vs 水平 Field」)。**能被選的列不存在「reading mode」的情況**。

### M11 state walk hover 檢查(**僅當 item 有 hover / selected 底色時適用**;三題必同時 ✓)

1. hover bg 左右邊 = chrome 邊?
2. content 左邊 = header title 左邊?
3. content 離 hover bg 邊 ≥ loose?

item 沒有底色時只驗第 2 題(content 對齊 header title);沒有底色**不構成** List-as-region 的失格條件。

### ❌ 禁止

- 重新引入 `flush` variant prop(或 `variant="list"` / `density="list"`)
- Item `px=0` 讓 content 直接觸 hover bg 邊(content-inside-bg breathing 違反)
- list outer 重複 `py-4` + item 各自 `py-2`(過鬆)
- 不對稱 padding 無 rationale

### 底部區域:按鈕列 vs 列式(2026-09-17 codify,判準 owner)

浮層 / 面板的底部固定區有**兩種**,選哪一種只看一題:

> **底部內容需要鋪滿容器兩側嗎**(整條可點、整條有滑過底色)?
> **要 → 列式 footer**(左右內距 0,內容自己帶 gutter,沿用 MenuGroup 的 `py-2` 節奏)
> **不要 → `SurfaceFooter`**(內容左緣對齊**這個浮層的內容左邊界**,見下方「要對齊誰」)

判準是「**誰負責左右 gutter**」—— 跟 `../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」是同一條線:
列自己帶 gutter 所以容器給 0;按鈕自己沒有 gutter 所以容器給 `loose`。兩者相加就是 2026-09-17 那次 28px 的病。同一條線也管 body:FileItem `surface="upload-manager"` 的上傳列可點時整列滑過、底色鋪到面板左右邊 → 列自帶 `loose`、面板 body 左右 0(2026-09-25 待辦總帳 B12,推翻 06-03 的「左右交給面板」;owner `../../components/FileItem/file-item.spec.md`「upload-manager 浮層面板 composition」)。

| | `SurfaceFooter` | 列式 footer |
|---|---|---|
| 典型內容 | 有邊界的按鈕(取消 / 儲存 / 今天 / 確定 / **全選 / 重設 / 套用**) | 一整列(Sidebar 的帳號入口、選單的常駐列) |
| 左右內距 | 對齊內容左邊界:預設 `px-[var(--layout-space-loose)]`;**裝在選單裡(內容左邊界由列定義)覆寫成 `px-[var(--item-px,var(--field-px))]`**(見下方) | **0** |
| 上下內距 | `py-[var(--layout-space-tight)]` | `py-2`(= `MenuGroup` 節奏) |
| 排版 | `flex items-center justify-end gap-2`(單側時用 `justify-between`,先例 `components/Coachmark/coachmark.tsx`)| 直排全寬 |
| 實作 | 本檔 `SurfaceFooter`(Dialog / Sheet / Popover footer 全是純轉發)| `components/Sidebar/sidebar.tsx` 的 `SidebarFooter`、`components/Menu/menu-item.tsx` 的 `MenuFooter` |

**選取類浮層的 footer 內容順序**(2026-09-17 AI 提的方案 A、user 選定〔UD-H15〕,原話(逐字)「選A,然後不用計數，因為field control 內可以一目了然數目」,登記簿 UD-H15,對話紀錄 b1e3fe19 訊息 04099c97):左側依序放**操作選取**的按鈕(全選 / 取消全選、重設),
右側放**提交**類(套用);有哪個功能才渲哪顆,沒有就不渲。canonical 實作見
`components/SelectMenu/select-menu.tsx` 的多選 footer。

**`SurfaceFooter` 的左右內距要對齊誰:對齊「這個浮層的內容左邊界」**(2026-09-17 立、2026-09-18 依全庫實測收斂)。

規則只有一條句子:**footer 的內容左緣 = 同一個浮層裡內容的左邊界**。誰定義那條左邊界,依這個順序看 ——

| 浮層裡最上面那疊是什麼 | 左邊界由誰定義 | footer 寫法 | 實測 |
|---|---|---|---|
| 一整排列(選單 / list-as-region) | **列**(列自己帶 `--item-px`) | `px-[var(--item-px,var(--field-px))]` | SelectMenu / Combobox / PeoplePicker / DataTable 篩選選單,共 41 個面板,差 0 |
| `SurfaceBody`(一般內文) | **body** 的內容左緣 | 不覆寫(預設 `loose`) | Coachmark / Popover / overlay-surface 樣張,共 12 個,差 0 |
| 日曆格線 | **第一格**的左緣 | 覆寫成日曆的左右內距 `px-[var(--item-px,var(--field-px))]`(12) | DatePicker 6 個,差 0 |
| 只有 `SurfaceHeader` | **標題**的左緣 | 不覆寫(預設 `loose`) | Dialog / Sheet / AgentPanel 決策卡,共 10 個,差 0 |
| 以上皆無(欄位數字**置中**、欄本身零內距) | **沒有左邊界可對齊** | 由面板自訂,但**必須是既有 layout token**,不得寫死數字 | TimePicker 27 個(見下方例外) |

**所以「12px」不是規則,「對齊列」才是。** 選單的列內距現在解出 12px,footer 就跟著 12px;
同一顆 `SurfaceFooter` 放進有 chrome 的浮層時,容器已在 Command 根把 `--item-px` 設成 `var(--layout-space-loose)`,
於是同一行寫法自動解出 16px(`components/Dialog/dialog.stories.tsx`、`stories-helpers/scene/status-filter-popover.tsx` 都是這樣用)。
**同一個 token 兩種情境都對,不會多出第二個要同步的數字**(M17)。哪天列的內距改了,footer 自己會跟上,不需要有人記得同步。

**唯一的例外:TimePicker**(2026-09-18 全庫掃描確認只有這一個)。它的時 / 分 / 秒是**置中的數字欄、欄本身零內距**
(實測:面板寬 162,欄寬 79.5、貼齊面板邊),沒有任何「內容左邊界」可以對齊;
它的 footer 因此走 `px-[var(--layout-space-tight)]`,與同一顆 footer 的 `py-tight` 成對,是**面板自己的內距**而不是對齊誰。
DatePicker **不是**例外 —— footer 對齊日曆第一格,寫法見 `../../components/DatePicker/date-picker.spec.md`「行為」。

**密度**:所有浮層(Popover 家族 = SelectMenu / Combobox / DatePicker / TimePicker / 篩選面板)都帶
`data-layout-space="md"` 鎖(`components/Popover/popover.tsx`),所以 `loose` 恆 16、`tight` 恆 12;
`--item-px` 回退的 `--field-px` 本來就不隨密度變。Dialog / Sheet 不鎖,但 body 與 footer 吃同一顆 `loose`,一起變、仍然對齊。
**沒有任何一個 footer 會在 lg 密度下跟它上面的東西脫隊**(2026-09-18 兩個密度各量一次)。

**世界級對照(2026-09-18 逐家抓原始碼驗過,不是憑印象)**:這條規則的骨架是「**水平內距的主人是列,不是殼**」,三家、四份原始碼一致 ——

| 家 | 抓到的原始碼 | 說了什麼 |
|---|---|---|
| Material 3 | `@material/web@2.4.0` 編譯後的 `menu/internal/menu-styles.css` <https://cdn.jsdelivr.net/npm/@material/web@2.4.0/menu/internal/menu-styles.css> | 選單外殼 `.menu{padding:0px}` —— **水平內距是 0**,只有上下用 `--md-menu-top-space` / `--md-menu-bottom-space`。殼一分水平內距都不給,所以放在底部的東西只能去拿列的 gutter([來源](https://cdn.jsdelivr.net/npm/@material/web@2.4.0/menu/internal/menu-styles.css)) |
| Material 3(對照組:有 chrome 的浮層)| `dialog/internal/dialog-styles.css` <https://cdn.jsdelivr.net/npm/@material/web@2.4.0/dialog/internal/dialog-styles.css> | 內文 `padding:24px`、動作列 `padding:16px 24px 24px` —— **左右兩者相同(24),只有上下不同**。footer 從來不會拿到跟 body 不同的左右內距 |
| GitHub Primer | `ActionList.module.css` <https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css> | 容器只宣告 `padding:0` 與 `padding-block`,**沒有任何水平內距**;水平內距住在列的 `.ActionListContent { padding-inline: var(--control-medium-paddingInline-condensed) }` |
| IBM Carbon | `_list-box.scss` <https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/list-box/_list-box.scss> | 選項自己帶水平內縮(`.cds--list-box__menu-item__option { margin: 0 $spacing-05 }`),殼不定義內容左緣 |

三家結論一致:**選單的內容左緣由「列」擁有**,所以底部那一條要去對列;而有 chrome 的浮層裡 footer 與 body 的左右內距**相同**。我們這條規則把兩種情形寫成同一句話(對齊內容左邊界),數字由情境決定。

**「還能更 SSOT 嗎?」—— 能,但還不到時候**(2026-09-18 記錄,免得日後被當成漏做)。
更徹底的做法是讓三個部位都讀同一顆殼層變數:`SurfaceHeader/Body/Footer` 一律 `px-[var(--surface-gutter,var(--layout-space-loose))]`,
選單殼在 Command 根設一次 `--surface-gutter: var(--item-px,var(--field-px))` —— 那樣「一個浮層只有一條內容內距」
就是**結構上成立**,不再是一條要人記得的規則。**現在不做的理由**:全庫只有**一個** consumer 需要覆寫
(`components/SelectMenu/select-menu.tsx` 那一行,其餘 41 個選單面板都是它渲的),
`ds-canonical` 的 Rule-of-3 是「同概念 ≥ 3 處才抽 SSOT」,為一行改三個 primitive 的預設值,
弄壞既有 12 個正確 footer 的風險大於收益。**觸發條件**:當第二個元件需要自己的選單 footer(不是透過 SelectMenu)時,
就地做上面那個收斂,不要再複製第二行覆寫。在那之前,漂移由下面這支閘擋住 —— 它擋的是**結果**(像素),
不是寫法,所以就算有人用別的寫法也照樣抓得到。

**機械閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs` —— 掃全部 story,量的是**像素**(content-box 左緣)不是 class 字串;
有可對齊對象就比幾何(容差 1px),沒有就檢查內距是不是既有 token。對照組把每個 footer 推 7px,必須紅。同一支另量下方「SurfaceFooter」的按鈕三格(不撐滿、主要按鈕在最右且貼右緣、操作選取在左;對照組 `--break=stretch` / `--break=align` / `--break=selection`)。

錯誤示範(2026-09-17 當天實測):選單 footer 沿用 `px-loose`,按鈕左緣 33px、列前緣 29px,差 4px,肉眼看得出來。

**為什麼列式 footer 不併進 `SurfaceFooter`**:它們的幾何差異是**內容驅動**的,不是兩份同樣東西 ——
把一整列放進 `px-loose` 的容器會讓列的滑過底色縮在兩側各 16px 內,違反本檔「List-as-region」第 3 條
(底色必鋪滿 chrome 內邊)。`SidebarFooter` 與 `MenuFooter` 是同一個配方的兩個住所,**兩者都正確**,
本段是它們共同的判準 owner;要改配方(內距 / 邊線)兩邊要一起改。

### SurfaceFooter
- 根節點帶 `data-slot="surface-footer"`(見上方「三個部位的機械把手」)
- `border-t border-divider`
- `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]`
- `flex items-center justify-end gap-2 shrink-0`(右對齊按鈕列,不被壓縮)。**按鈕照內容寬、不撐滿**(不寫 `flex-1` / `width="fill"`;Button 撐滿只用在直排 `ButtonGroup`,`../../components/Button/button.spec.md`「垂直排列」);主要按鈕(提交)是最右一顆、貼 footer 內容右緣,選取類浮層的操作選取按鈕靠左、最左一顆貼內容左緣(上方「選取類浮層的 footer 內容順序」;DataTable 欄位顯示面板底部「顯示全部 / 全部隱藏」= 全選 / 取消全選同一種、沒有提交鈕 → 只在左【AI 推導 2026-11-28:它是對整份顯示 / 隱藏狀態全開 / 全關的雙態鈕】);閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`(像素)。2026-11-28 改正前的兩顆 `flex-1` 範例與來源原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- **Footer px = 浮層內容左邊界**(判準與完整對照表在上方「要對齊誰」,本處不重述):預設 `layout-space-loose` 對齊 SurfaceHeader title / SurfaceBody 內容左緣;內容左邊界由**列**定義時(選單 / list-as-region)覆寫成列在用的同一行 `px-[var(--item-px,var(--field-px))]`;兩者皆無時(欄位置中的挑選面板)才由面板自訂,必須用既有 layout token。
  **注**:**不要直接寫 `--field-px`** —— 那是 form-field 的 gutter(uiSize 家族),overlay chrome 不該伸手進去拿。要寫就寫 `--item-px`(owner:`../element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」),它**是列的 gutter token**,只是預設值回退到 `var(--field-px)`;照抄 `components/Menu/menu-item.tsx` 那一行,footer 與列從此吃同一個來源。
  *(真正的界線不是「哪個 token 家族」,是「footer 要不要跟列吃同一個來源」;2026-09-18 更正前的矛盾寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。)*

---

## Overlay chrome 分級尺寸 → `overlay-chrome-sizing.spec.md`(2026-09-27 抽出,獨立 SSOT)

「Overlay title typography canonical」(modal 16 / non-modal 14)、「為什麼 SurfaceHeader 是 padding-based(而非 fixed-h)」、「Size canonical」(per-overlay body 控件與 footer 按鈕尺寸)、「Chrome dismiss size canonical」(`data-unbounded` 負 margin 縮位)四節整段住在 `./overlay-chrome-sizing.spec.md`;本檔只留這個指標(v1–v5 震盪歷史在 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

---

## Viewport-aware scroll chain invariant(2026-05-04 K11 升 SSOT)

> **背景**:Popover / HoverCard content 有高度上限(觸發點那一側的可用高,`maxHeight` 只能再往更矮調;公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)+ `flex flex-col overflow-hidden`,讓 viewport 太小時 header/footer 永遠 in-viewport,body 壓縮 scroll。但**中間任何 wrapper div 沒 forward `flex flex-col h-full` 就斷鏈**,SurfaceBody flex-1 失效,body 不會 scroll。
> **Dialog / Sheet 不走這條**(2026-09-11 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):`--radix-dialog-content-available-height` 這個 CSS 變數**不存在** —— 它由 `@radix-ui/react-popper` 提供,而 Radix Dialog 不是 popper-based(全庫 grep 0 命中)。Dialog 的上限由 DialogContent 算(modal 的可用高 + 同一支 `capHeight`,`../../tokens/elevation/elevation.spec.md`「浮層高度上限」),規則的 owner 是 `dialog.spec.md`「高度」段。
>
> **真實 bug(2026-05-04,Filter / Sort panel 斷鏈)**:經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段(同 meta-patterns M25 錨例)。

**Invariant**:從 `*Content`(浮層 root)到 `SurfaceBody` 之間的**所有中間 wrapper 都必 `flex flex-col h-full min-h-0`**(K11 v2,2026-05-04)。`min-h-0` 必須 — flex item default `min-height: auto` 會讓 content 撐高度,`h-full` 失效;加 `min-h-0` 才能正確 shrink 到 PopoverContent max-h cap。

```tsx
<div ref={ref} className="flex flex-col h-full min-h-0 w-[min(640px,calc(100vw-2rem))]">  // ✓
  <SurfaceHeader />
  <SurfaceBody />
</div>
```

**禁止**:`w-[640px]` 單獨用(❌ 斷鏈)/ `flex flex-col h-full` 無 `min-h-0`(❌ flex item 不 shrink,scroll 失效)。

**DS-wide consumer 必檢點**:`grep '<PopoverContent\|<HoverCardContent\|<DialogContent\|<SheetContent'` 內第一層 wrapper 是否含 `flex flex-col h-full`(若該 panel 用 SurfaceBody)。Hook `check_pattern_invariants.sh` C.1(原 `check_overlay_panel_scroll_chain.sh` 已 folded)write-time 擋(2026-11-21 起 P0 exit 2,僅掃本次寫入的內容;例外 `// @scroll-chain-allow: <reason>`);DS-wide 全掃(上述 grep 必檢點)走 audit。

---

## Control + List 視覺對稱 → 見本檔「When list 上方有 search / banner」

→ 由 `tokens/layoutSpace/layoutSpace.spec.md` 規則 2 / 規則 4 表裡 unbounded region 那一列(無框清單靠自帶 py 撐、外面給 0)舉一反三到 search → list,不另立條文。

---

## Consumer rule:必消費 primitive 不自刻 chrome(2026-04-29)

寫 Popover / Dialog / Sheet 內容必消費 `SurfaceHeader/Body/Footer`(或上層 `PopoverHeader/...`),**禁自刻 `<div className="px-loose ... border-(b|t)">` 取代**。

**Why**:primitive 自帶 padding token + PopoverHeader auto close X(popover.tsx#PopoverHeader,`!hideClose` 條件渲染)+ PopoverTitle typography + `data-popover-body` autofocus 標記;自刻 = padding/border/close X/title 大小 4 向 drift 起點(對齊 mindset #2)。

**Hook**:`packages/design-system/ds-canonical/hooks/post_edit_dispatcher.sh`(lib `_overlay_handcraft.sh`;原 `check_overlay_handcraft.sh` 已 folded)攔此 pattern;escape hatch `// overlay-handcraft-allow: <reason>` 同/前行。

---

## 兩欄 dialog 組合 canonical(組合,不做元件;2026-07-10 user 原話「應該不需要變為 DS 元件吧?」,全文見下方第 4 條引的提案檔)

兩欄 dialog 涵蓋兩種:「左內容 + 右 metadata」(工作項詳情類)與「左導覽 + 右內容」(設定類,見下方「左導覽 + 右內容」;
2026-11-26 起納入本段)。兩種都**是產品層組合,不收進 DS 元件**——對齊
Atlassian(modal-dialog 無宣告式兩欄 API,官方以 composition 範例示範兩欄:[101-full-height-illustration.tsx#L85-L107](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L85-L107);
這個範例只證明「兩欄做成組合」,它的標題列與底部都放在左半欄裡、× 另外浮在右上角(同檔 [#L88-L110](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L88-L110)),
不是下方第 4 條「header 維持全寬」的依據)與 MUI(Dialog 無 split,[Dialog.js propTypes](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Dialog/Dialog.js#L378)
API,欄由 layout primitive 組)。DS 只 codify 組合鐵律(違規簽名由 consumer 防線
`check_consumer_app_invariants.sh` r3 機械攔;本 DS 範例的幾何由 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R24 量):

1. **各欄自帶 `<ScrollArea>` 獨立捲動**——禁兩欄共用單一 ScrollArea / 共用一條捲軸(每欄
   套上方「Body overflow canonical」模板,padding 進 viewport 內層 div)。
2. **divider = 右欄(`<aside>`)自持 `border-l border-divider`,貫穿 body 頂到底**——非獨立
   div、非只切半高。
3. **欄底 footer(如 comment composer)釘在所屬欄內**(欄內 `SurfaceFooter` chrome),
   非 dialog 全寬 footer——對齊 Atlassian 官方兩欄範例把 ModalFooter 巢狀進左欄([101-full-height-illustration.tsx#L88-L106](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L88-L106))。留言框本身**常駐在原地**:DS 沒有「收起的留言框、點了才展開成編輯器」這種設計,留言 / 回覆輸入框就是一直顯示在原地的輸入框 + 送出鈕,不論放在對話框欄底、側欄或頁面(範例 `../../components/Dialog/dialog.stories.tsx` ExtraLargeTwoColumn 的留言框)。出處:user 2026-11-26 第五輪決策卡 D1 留言(逐字,問句):「我們沒有收起的設計，那不是應該就是一個常駐在原地的輸入框嗎？」;協調者判讀為不做收合(問句的判讀 = AI)。
   **多行留言框的高度上限**(2026-11-27,產品 canary 回報 H24):會隨打字長高的多行留言框,**預設最大高度 160px**(與 AI 面板輸入盒同值:`../../components/AgentPanel/agent-panel.tsx` 的 AgentPromptInput 文字框 `max-h-40`),
   超過在框內捲動,框外的版面不再被往下推;**產品可以調整**:用 Textarea 的 `autoSize={{ maxRows }}` 以行數設上限(`../../components/Textarea/textarea.tsx`),或自己給別的上限值。
   單行的留言框(`Input`,例:DS 範例 ExtraLargeTwoColumn)不長高,不適用。依據:user 2026-11-27 回 H 批決策卡 H24b,逐字「最大高度可以設一個預設，但應該還是可以被消費者調整才對吧？然後高度可以照你建議」
   (建議 = 選項 A「統一 160px,跟 AI 面板輸入盒同值,超過就在框裡捲動」,選項文字由 AI 擬;前半句是問句,判讀為「要可調」= AI 判讀)。
4. **header 維持全寬**,分欄從 body 才開始;× 留在這條標題列右端(`../../components/Dialog/dialog.spec.md`「關閉按鈕」)。
   依據照實寫(2026-11-26 更正):工作項詳情類的來源是 WM 實作(`WorkItemDetailDialog.tsx` header 全寬放 breadcrumb + prev / next,
   `governance/planning/2026-07-10-dialog-split-body-proposal.md:52`);同提案 :121 的「header/footer 全寬跨欄」是從兩家對話框元件
   「header/body/footer 三 slot」的形狀推出來的,不是讀到兩欄範例;2026-07-10 user 逐字只有「應該不需要變為 DS 元件吧?」(同提案 :4),
   沒有對這一條的原話。設定類由下方 C14 的 user 選擇定案,同類先例是 Salt 偏好設定對話框(頂端「Preferences」標題列與 × 跨全寬,
   下面左欄選單、右欄內容;<https://www.saltdesignsystem.com/salt/patterns/preferences-dialog>)。

**Archetype**(照抄結構,禁憑記憶手刻):WM `WorkItemDetailDialog.tsx`(產品實證,2026-07-08
拍板落地)/ DS 內部同構先例 `file-viewer.tsx` InfoPanel(`<aside class="w-80 shrink-0 flex-col
border-l border-divider">`)/ Atlassian [`modal-dialog/examples/101-full-height-illustration.tsx`](https://github.com/pioug/atlassian-frontend-mirror/blob/cee82aa5ac9c07849d00ae757b15b07214cae59b/design-system/modal-dialog/examples/101-full-height-illustration.tsx#L34-L42)
(per-column `flex:1 + minHeight:0 + overflow auto`)/ DS 範例 `../../components/Dialog/dialog.stories.tsx#ExtraLargeTwoColumn`(「超大檔位:兩欄記錄詳情」)。完整研究引文 →
`governance/planning/2026-07-10-dialog-split-body-proposal.md`(元件化提案被 user 否決的紀錄)。

### 左導覽 + 右內容(設定類,2026-11-26)

**決定(逐字)**:2026-11-26 第六輪決策卡 C14,user 選「A:頂部全寬標題列 + 左分類 + 右內容(右欄頂端可選標題 = 選中分類)」
(選項文字由 AI 擬、user 選定,意見欄空白)。上一輪推薦的
「左選單從頂端畫到底、右欄自帶標題列」撤回(只讀到一家,且要讓 × 離開全寬標題列,與 `../../components/Dialog/dialog.spec.md`「關閉按鈕」衝突)。

**什麼時候用**:只影響自己、低頻的個人偏好(主題、語言、通知),照 `../../components/Sidebar/sidebar.spec.md`「A 和 C 並用」的分流 ——
需要協作、會分享連結給別人看的設定走整頁(路徑 A),只影響自己的低頻偏好才用對話框(路徑 C)。分類少、一排放得下時,也可以把分頁放進標題列
(`../../components/Dialog/dialog.stories.tsx#WithTabsInHeader`「標頭內含分頁」);何時從分頁換成左欄沒有一手門檻,不另訂數字。

上面四條照套,左導覽多出的部分:

- **標題列** = 既有 `DialogHeader`(標題 + ×),跨全寬 = 第 4 條。
- **左欄 = 分類導覽**:照本檔「List-as-region in overlay body」(從 body 頂起,上下留白由清單自己的 py 給,列自帶 `px-loose`);
  外觀同 Sidebar —— 列直接消費 Sidebar 的列元件(`SidebarGroup` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton`),
  不手抄列幾何。依據:user 第五輪決策卡 C15 逐字「我不確定你程式上想要怎麼做比較 ssot,但視覺上肯定是要 ssot 的吧？類似概念或是操作應該都會跟 sidebar 長得很像？」
  (問句;AI 讀成「視覺跟 Sidebar 同一套」)。列元件要的 context 由 `SidebarProvider` 給,用預設尺寸、不傳 `size="sm"`(sm 只給頁面內次導覽與緊湊空間,`../../components/Sidebar/sidebar.spec.md` frontmatter `sm.when`;Dialog body 屬 md 檔)(寫法同
  `../../components/ScrollArea/scroll-area.stories.tsx#SidebarNav`);**不放 `<Sidebar>` 外框** —— 它是版面上的 Menu,對話框在 AppShell 裡打開時仍在
  AppShell 的元件樹裡,外框會去登記成 Menu(`../../components/Sidebar/sidebar.tsx` 的 `Sidebar`)【AI 推導】。
- **分隔線由左欄畫**(`border-r border-divider`,貫穿 body 頂到底)—— 第 2 條原文寫右欄畫,換成左導覽時改由左欄畫,
  與 Sidebar 自己畫右邊線一致(`sidebar.tsx` 的 `Sidebar`,左側 `border-r border-divider`)【AI 推導】。
- **右欄**自帶 `<ScrollArea>`(第 1 條)。頂端用選中分類的字當標題,要不要標頭元件看內容(`../header-canonical/header-canonical.spec.md`「何時不用」第 ② 題),兩種寫法都可以:
  (a)**欄內標頭** `DialogPaneHeader` + `DialogPaneTitle` —— 這一欄有自己的操作、標題列下要分頁時:不隨內容捲動、捲動區從它底下開始;
  沒有 × 與其餘規則住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」,本處不重述。
  (b)**文字標題** —— 只有標題時:用文字樣式、隨內容捲動;也可以省略(Salt 窄版圖右欄直接從說明文字開始)。標題 → 第一個設定照 `../../tokens/layoutSpace/layoutSpace.spec.md`「標題區 → 內容」。
  依據:user 2026-11-27 H24a(全文逐字見下一條「兩欄頂端不要求對齊」的依據)【判讀:協調者 2026-11-27 依 H24a 字面:右欄用了標頭就照標頭原則 → 右欄可以用標頭】。
  × 仍只在全寬的標題列(第 4 條,`../../components/Dialog/dialog.spec.md`「關閉按鈕」不變)。2026-11-27 前本條的舊寫法與撤回經過(M36、M8 跨類別外推)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- **兩欄頂端不要求對齊**(2026-11-27,產品 canary 回報 H24:左欄第一列離標題列 8、右欄標題離 12,差 4):左欄照 Sidebar 的規則(清單自帶上下內距,`../../components/Sidebar/sidebar.spec.md`),
  右欄照 `../../tokens/layoutSpace/layoutSpace.spec.md`(內容區上方 = 規則 2,第一個是標題 / 欄位等一般元素 → `tight`;有欄內標頭時從標頭底下算起);右欄放了欄內標頭時,
  那一條照 `../header-canonical/header-canonical.spec.md` 的高度 / 內距 / 字級 / 底線(由 `DialogPaneHeader` 給,不另寫值)。兩欄的頂不為了彼此對齊而另開例外。
  依據:user 2026-11-27 回 H 批決策卡 H24a,逐字「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可，若右邊有用到 header也是確保有維持header設計原則即可」。
  閘:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R25(右欄內容上方 = `tight`,md / lg;本 DS 兩則兩欄範例)。
- **寬 `xl`、高 `fill`**:兩欄 → `xl`(`../../components/Dialog/dialog.spec.md`「寬度檔位」選檔規則);切換分類時內容高度會變 → `fill`(同檔「高度軸」)。
- **底部**:改了就生效的設定不放頁腳,關閉走標題列的 ×;要另外按「儲存」的設定放 `DialogFooter`(取消 / 儲存)。
  Salt 兩種都允許(「Display either a button bar at the bottom of the dialog, or a close button in the top-right.」,同上網址);× 照 Dialog 規格一律保留。
- **子頁的返回鈕**(2026-11-30 定,待辦 BL-038;下游平台設定「通知 → 編輯 → 子頁」成立):右欄用欄內標頭,返回鈕在標題同一列最前面(`DialogPaneHeader` 的 `onBack`),規則與依據住 `../../components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」。

**世界級**:IBM Carbon for IBM Products Tearsheet 也是先畫標題列、側欄放在標題列下面的內文區
(`TearsheetShell.js` 先建 `ModalHeader`、之後才在 `__body` 裡放 `__influencer`;
<https://cdn.jsdelivr.net/npm/@carbon/ibm-products@2.104.0/es/components/Tearsheet/TearsheetShell.js>)。

**範例**:`../../components/Dialog/dialog.stories.tsx#ExtraLargeSettings`(「超大檔位:兩欄個人設定」)。
**閘**:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R21–R24 量兩則兩欄範例(本節的設定類與上方的工作項詳情類)—— 標題列跨全寬、× 在標題列右端、
兩欄各自捲動、這兩則的右欄用寫法 (b)、沒有標頭,每列各有拆掉修法的對照組。

## 不屬本 primitive 的職責

- **Close 按鈕綁哪個 Radix Close**:由 DS 的 Header 元件(Dialog / Sheet / Popover)自己包 `<Button iconOnly dismiss>`,綁各自 Radix Close primitive,經 `dismiss` 交給 SurfaceHeader;**放在哪**(右側按鈕位、分隔線)由 SurfaceHeader 決定(見上方「右側按鈕位」)。
- **viewport-fill 高度邏輯**:Dialog 特有,由 DialogContent 自己算;公式(用 `svh`、受所在區塊限制)只住 `../../components/Dialog/dialog.spec.md`「最大高度(上限)」,body 怎麼捲照本檔「Body overflow canonical」(ScrollArea)。2026-12-11 前這裡寫 `calc(100vh - inset*2)` + `overflow-y-auto`,兩處都跟現行規格不同(BL-380 M-12)。
- **radius / border / shadow / bg**:浮層外殼職責,由 Dialog / Popover 的 Content 自己套(都套同一組 token:`bg-surface-raised` / `border-border` / `rounded-lg` / `shadow-[var(--elevation-200)]`——由本段記錄共同 consumer contract,並遵循 `packages/design-system/ds-canonical/rules/ui-development.md`「Token 命名 4 條硬規則」,不另外抽 primitive)。

---

## A11y 預設

overlay-surface 是 **layout pattern**(`SurfaceHeader` / `SurfaceBody` / `SurfaceFooter`),不持有互動行為 — a11y 大宗在 consumer overlay primitive(Dialog / Sheet / Popover / HoverCard)上,由 Radix 處理:

- **Role + ARIA**:`Dialog.Content` / `Sheet.Content`(皆 wrap Radix Dialog)自帶 `role="dialog"` + `aria-labelledby`(連 DialogTitle id)+ `aria-describedby`(optional Description)。**modality 機制**:Radix 不發 `aria-modal` 屬性,而是用 `hideOthers`(把背景 sibling subtree 套 `aria-hidden`)+ `RemoveScroll` 達成 modal — 對齊 WAI-ARIA APG「aria-hidden on background content」做法(APG 指出 `aria-modal` 的 AT 支援不一致,hideOthers 較穩健)。`Popover.Content` 同樣 wrap Radix(non-modal,Radix `modal` 預設 false)且**也帶** `role="dialog"`(Radix non-modal dialog,APG sanctioned)——Tab 在面板裡繞圈但滑鼠點外面可離開(見下一條)、**不**自動 `aria-labelledby`(consumer 需自設 `aria-label`)。`HoverCard.Content` 才是真的**無 role**(Radix react-hover-card 不發任何 role)
- **Focus trap / Tab 走向**(2026-09-25 更正經過,待辦總帳 B11 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):**對話框型浮層 Tab 留在裡面** —— Dialog / Sheet 是 modal trap(Tab 繞圈,滑鼠點外面也出不去);Popover 也在面板內繞圈,但點外面可離開並關閉(細節見各自「A11y 預設」)。依據 W3C「Like non-modal dialogs, modal dialogs contain their tab sequence.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L29-L30>)。**選單類浮層 Tab = 收起並往下走**(DropdownMenu、單選下拉;規則住 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」)。HoverCard 焦點不進卡片(Radix 把卡片內可 Tab 節點設 `tabindex="-1"`),Tab 從觸發元素照頁面順序走
- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)。浮層疊浮層時點外面與 Esc 一樣一層一層關:點在外層上(裝著它的面板)、點在同一個外層裡的另一個欄位(連同那個欄位掛在另一層的零件)= 內層的外面;攔截只准認「這個元件自己的零件」—— 以**元件樹**認(這一下事件有沒有經過這個元件,含它 portal 出去的零件;Radix 判斷「按在這一層裡」也是這樣認),不得以「按在任何一層浮層裡」或「按在不裝著它的那一層」代替(判準 `../../lib/composite-field-focus.ts` `useOwnTreeEvents`;2026-11-03 SelectMenu / InlineEdit 修前就是前一種代理,讓面板裡的選單點外不關)。**只多認一種(2026-11-24)**:從這一層開出來、畫在它元件樹外的另一層 —— **錨點在這一層裡、而且比這一層晚開**(含它再往下開的層,鏈上每一層都要比這一層晚開)—— 算這一層的內部:點它、焦點搬進它都不關這一層;Esc 照舊一次一層(Radix 只有最上層收 Esc,跨元件樹也成立;新的一層剛開、下面還沒重繪時由 `../../lib/overlay-escape.ts` 交給它);點兩層以外全關。典型:清單浮層點一項,產品在那一項旁邊開詳情(`../../components/Popover/popover.spec.md`「禁止事項」允許的第 (2) 種用法;Calendar 把被點的那一列交給 `onEventClick` 當錨點)。兩個條件缺一不可:只看錨點,一個先開著、後來被改錨到這一層某一列的浮層會被誤認;只看先後,一個晚開但錨在頁面別處的浮層會被誤認 —— 同樣不得放寬成「按在任何一層浮層裡」。判準 `../../lib/overlay-nesting.ts` `isInChildLayer`(PopoverContent 在 `onInteractOutside` 問;Popover / DropdownMenu(含子選單)/ HoverCard 的內容都登記開啟順序與錨點);**「按在哪一層」照按下那一刻認**(2026-12-03 BL-214):Radix popover 1.3 起把點外關閉延到 click 才判,到那時第三層選單已經選完關掉 —— 照判的那一刻認會認不到、清單被關(消費端裝到範圍內最新版實測)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` N 列(對照組:不認、放寬成任何一層、只看錨點、只看先後、只認一層、照判的那一刻認,各自紅;最後一種只在延後判的 Radix 上分得出來,CI 以範圍內最新版那棵樹跑)。**延後判的那一下不准弄丟(2026-12-05 BL-261)**:同一下點擊在 click 冒泡到 document 之前就掛上蓋全頁的層(例:AgentPanel 歷史列的刪除鈕開刪除對話框),@radix-ui/react-dismissable-layer 1.2.2 會把等著 click 的點外關閉丟掉、這一層永遠不關(本機在它的 dist 插記錄點實證;鎖檔的 1.1.11 在按下那一刻就判完,沒有這個洞)→ PopoverContent 只補「弄丟」的那一種、照 Radix 本來的順序處理(`../../components/Popover/popover.tsx` `useDroppedOutsidePress`;閘 `scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs` A-rename / A-delete,版本相依突變 `popover-dropped-press-unguarded` 只在延後判的樹上紅)。**剛打開就按在外面也算**:Radix 掛上後要等一個計時器才開始聽,主執行緒忙時緊接著的那一下沒有人收到 → 不擋背景的浮層(選單、Popover 與用它做的下拉 / 日曆)由 `../../lib/overlay-early-press.ts` 補上、照同一個順序處理;Dialog / Sheet 不補(這麼早的一下是衝著蓋住前的畫面按的)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` 的 `*-blank-at-open`。世界級:Radix 判斷「按在這一層裡」以元件樹認(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L221-L296>);FullCalendar 與 React Big Calendar 的「+more」清單外按下滑鼠就關,開發者自己開的詳情一被點,清單就關(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MorePopover.tsx>、<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>);Google Calendar 從當天總覽點事件,詳情開在總覽旁、總覽留著、Esc 一次只關最上層(實測公開 embed:<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)。來源:總帳 C4 user「我覺得可以照你建議，但我好奇我們DS為何要禁止浮層開浮層？…」,採納的建議(AI 擬)= 從清單點事件、在旁邊再開詳情浮層;總帳更正 #4(`onEventClick` 那條路清單也不先關)與「錨點在這一層裡、比這一層晚開」這條判準【AI 判定,工程決策】 **modal 另多認一種(2026-12-16,BL-481)**:按在畫在遮罩上面、不屬於這一層的東西(Toast、使用端疊在遮罩上的元素;依據 `../../components/Dialog/dialog.spec.md`「並存」遮罩那一條與 Toast「落點」〔UD-H31〕,見 elevation.spec.md 同段)不算點外面、不關 modal —— 判準是按下那一點遮罩在目標底下(`../../lib/overlay-modal-mask.ts`),不以「按在哪一種元件上」代替;按在遮罩本身照舊關。規則與出處 → `../../tokens/elevation/elevation.spec.md`「疊放順序」的「畫在遮罩上面的就能操作」。
- **AutoFocus on open**:`PopoverContent` 預設已接好(`../../components/Popover/popover.tsx` `handlePopoverOpenAutoFocus`:找 body 第一個表單控件,跳過 close X 避免 tooltip leak;規則 `../../components/Popover/popover.spec.md`「A11y 預設」開啟焦點),consumer 要別的落點才傳自己的 `onOpenAutoFocus`。Dialog / Sheet 的開啟落點住 `../../components/Dialog/dialog.spec.md`「A11y 預設」的「開啟落點」。欄位類浮層(Select / Combobox / DatePicker / TimePicker)的落點住 `../../components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」三。2026-12-09 前本句寫「consumer 自管」,已過期

**SurfaceHeader Title 可被 ARIA 關聯**:consumer 把 `id` 傳到 SurfaceHeader 的 Title 元素,Radix Content 用 `aria-labelledby={id}`。本 pattern 不強制 id naming(consumer 自決)。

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

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `agent-decision-card.spec.md`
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
- `motion.spec.md`
- `overlay-chrome-sizing.spec.md`
- `popover.spec.md`
- `select-menu.spec.md`
- `sheet.spec.md`
- `time-picker.spec.md`
- `width-container.spec.md`
