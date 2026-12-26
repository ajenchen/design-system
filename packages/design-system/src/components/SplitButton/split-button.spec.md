---
# Story Auto-Compile 結構化 canonical;keys 對齊 split-button.tsx 的 splitButtonMeta。
component: SplitButton
family: 3  # Pill Layout
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
variants:
  primary:
    when: "頁面或區塊唯一的主要動作,而且它有幾種同類的其他做法(例:清單頁首的「建立任務 ▾」)"
    world-class: ["Carbon ComboButton", "Fluent v9 SplitButton appearance=primary", "Atlassian SplitButton appearance=primary"]  # ([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss#L19-L22)、[來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L57-L60)、[來源](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/divider.js))
  secondary:
    when: "正負選項並存時的正面選項(同 Button secondary),而且它有幾種同類的其他做法"
    world-class: ["Fluent v9 SplitButton outline", "Ant Space.Compact + Button"]  # ([來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L20-L28)、[來源](https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts#L34-L47))
  tertiary:
    when: "**有字的預設**。一般輔助動作(例:「匯出 Excel ▾」,其他格式在選單)"
    world-class: ["Fluent v9 SplitButton (default)", "Atlassian SplitButton (default)", "Primer ButtonGroup"]  # ([來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L20-L28)、[來源](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/split-button.js)、[來源](https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css#L8))
  text:
    when: "**只有圖示**(`iconOnly`)。工具列裡的格式工具:主鈕套用目前的樣式,箭頭換樣式(螢光筆顏色、清單樣式)"
    world-class: ["Fluent v9 SplitButton appearance=subtle"]  # ([來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L95))
sizes:
  xs: { when: "跟 Button xs 同:列內的小動作" }
  sm: { when: "標題列 / 工具列(chrome header 一律 sm)" }
  md: { when: "預設;表單與內容區" }
  lg: { when: "跟 Button lg 同" }
---

# SplitButton 設計原則

## 定位

SplitButton 是**一顆做主動作的鈕 + 一顆開選單的箭頭鈕,併成一組**:主鈕永遠直接執行最常用的那個動作;只有箭頭那一半開選單,選單裡是**同一件事的其他做法**(建立任務 → 從範本建立、建立週期性任務、從 CSV 匯入)。

**Layout Family**:Family 3 — Pill Layout(action trigger)。兩半都是 Button,各自照 `../Button/button.spec.md`「Pill Layout」;本元件只多定兩件事:交接處怎麼接(「四型的組成」)、選單以整組為基準(「選單」)。

**實作基礎**:基於既有元件組合 —— 兩半都是 `Button`;箭頭外面包 `DropdownMenuTrigger`,選單是 `DropdownMenuContent`(定位、翻轉、鍵盤、焦點歸還都沿用它,本元件不另寫)。自建的只有接縫的 class 與「選單往回移到整組起始邊、最窄 = 整組寬」那兩個傳給選單的值。

**出處**(user 2026-12-21,workspace TT session `session_01HSRtrEX2RdPRUdsnSxki6M`;待辦 BL-008。2026-08-28 起擱置的原話「這題先放在 backlog 之後再做」,當天重新開啟):

- 四型與接縫(逐字):「支援 primary, secondary, tertiary 和 icon only 的 text 按鈕 / primary 是由label btn和icon only btn(下拉icon) 組成，之間間隔1px / 且交接處沒有圓角 / secondary 和 tertiary則是label btn & icon only btn(下拉icon)組成，之間視覺上看其來是共用粘接處的邊框 / icon only的text的split按鈕則是由兩個 icon only btn 組成，且不需要有間隔，因為有無間隔在肉眼上都看不出實際視覺上的分割意義，且比較特別的是icon only text按鈕下拉箭頭 icon only btn 的寬度直接取決於 icon 寬度，不會再有多餘內距，確保這種沒有邊框類的東西看起來的群組感可以更強」
- 箭頭(逐字):「圖示型的感覺要用小的，我不確定怎樣定義比較符合我們一致的ds設計語言，查證一下」;查證後的提案「四型都用 DS 下拉箭頭」user 回「可以」。
- 選單(逐字):先問「誰說最窄跟觸發按鈕一樣寬？有一個最小寬度在吧？你有查證過？ / carbon真的跟我們情境類似且真的這樣定義觸發按鈕的話就參考他的」,查證 Carbon([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L120-L131))後定「這種分開型按鈕主鈕永遠做主動作，箭頭會打開下拉選單 / 選單可以與整組為定為基準 / 寬度就是按照ds規則」。
- 開工與範圍(逐字):問「我的ds待辦是否有一個 split button 的設計？」(有,即 BL-008),並說「目前有其他人正在本機修改ds,」「我目前想要開啟這個設計，但應該很獨立不影響本機才對」→ 只新增 `components/SplitButton/` 一個資料夾與字表一個鍵、不改任何既有元件;「以上是 ds 的範疇不是workspace」→ 落在 DS,workspace 不改;「以上是我預期的結果，你可以研究查證」「所以目前的定義都合理嗎」→ 下方各節每一條附一手來源,沒有 user 原話的標【AI 推導】。
- 分類與命名交給 DS 定(逐字):「讓他在版本168安排這個元件,同時請他確認一下這個元件的分類和命名看要怎麼定義」;同日「你可以啊我已經給你repo了，而且我早就封存ds了」= 由 TT session 在 DS repo 落地。

### 為什麼是獨立元件、名字叫 SplitButton(分類與命名;AI 推導 2026-12-21)

- **獨立元件,不是 Button 或 ButtonGroup 的模式**:兩半的接縫、箭頭半邊的寬、選單以整組為基準、兩個停點的 a11y,全都要一起成立才對;交給使用端用 ButtonGroup + DropdownMenu 自己組,每一處都可能各組一種(Button 的 `iconOnly` 正方形鐵律也不允許使用端把箭頭鈕改窄)。對照:Fluent v9([來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts))、Atlassian([來源](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/split-button.js))、Material 3([來源](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/SplitButton.kt#L115-L124))都是獨立元件;Carbon 也是獨立的 `ComboButton`([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx));只有 shadcn([來源](https://ui.shadcn.com/r/styles/new-york-v4/button-group.json))/ MUI([來源](https://github.com/mui/material-ui/blob/master/docs/data/material/components/button-group/button-group.md#L40-L42))沒有、要自己用 ButtonGroup 組。
- **歸 Button 家族**(Family 3,住 `components/SplitButton/`,跟 Button 並列):它是按鈕,不是選單 —— 主鈕不開任何東西;選單只是箭頭那一半的附屬。Fluent 把 SplitButton 和 Button、MenuButton 放在同一個 `react-button` 套件;Atlassian 放在 `@atlaskit/button`。
- **命名三重 test**(`../../../ds-canonical/references/naming-conventions.md`「三重 test」):(1) DS 既有詞彙 —— Tabs 已用「split-click」描述「本體一個動作、箭頭開選單」(`../Tabs/tabs.tsx` inlineAction 段);(2) ≥ 2 家 world-class 用此詞 —— Fluent v9 `SplitButton`、Atlassian `SplitButton`、Material 3 `SplitButton`;(3) 同字串在 DS 沒有別的意思(`resize-handle.spec.md` 提到的未來 `SplitPane` 是另一個字)。Carbon 的 `ComboButton` 只有一家用,不採。

## 四型的組成

| 型 | 主鈕 | 箭頭鈕 | 交接處 |
|---|---|---|---|
| primary | 有字的 Button primary | 只有圖示的 Button primary(正方形,圖示 = 下拉箭頭) | 兩半之間空 1px,交接處直角 |
| secondary | 有字的 Button secondary | 只有圖示的 Button secondary | 兩半共用交接處那一條框(1px),交接處直角 |
| tertiary(有字的預設) | 有字的 Button tertiary | 只有圖示的 Button tertiary | 同 secondary |
| text(`iconOnly`) | 只有圖示的 Button text | 只有圖示的 Button text,**寬 = 箭頭寬**(10;lg 12)、高 = 按鈕高、沒有內距 | 沒有間隔,交接處直角 |

- **外側維持 Button 的圓角**(`rounded-md`),只有交接處兩邊是直角。
- **字、主圖示、內距、高度都是 Button 的**:本元件不改任何一半的字級、主圖示尺寸、左右內距(text 型箭頭鈕的寬是唯一例外,見表)。
- **共用的那一條框只畫一次**:它是箭頭鈕的左框,主鈕不畫右框;滑過主鈕時由主鈕用自己的框色補畫在同一條上。深色的框是半透明,兩半各畫一條疊在一起會比外框亮。【AI 推導:讓「共用粘接處的邊框」在兩個主題都看起來是一條;Fluent v9 也只讓其中一半畫(箭頭鈕 `border-left-width: 0`,[來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L20-L60))】
- **往上疊的先後:滑過 < 聚焦 = 選單開著**。滑過時框變色,那一半疊在另一半上面,四邊才完整露出;鍵盤聚焦與選單開著再高一層,所以滑鼠停在另一半時,焦點框仍是四邊都 2px(同 `../FieldControlGroup/field-control-group.spec.md`「聚焦 / 開著壓過滑過(已定,2026-11-13)」)。停用的不往上疊。Ant compact([來源](https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts#L34-L47))、Primer ButtonGroup([來源](https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css#L36))滑過時也往上疊,shadcn button-group 讓聚焦的那一顆往上疊([來源](https://ui.shadcn.com/r/styles/new-york-v4/button-group.json))。【AI 推導:讓「共用一條框」在滑過與聚焦時成立的必要條件】
- **整組的寬 = 兩半的寬**:放進直向排列的容器也不撐開(選單最窄跟著整組寬,撐開會連選單一起變寬);只有直排 ButtonGroup 裡才撐滿(「狀態」)。shadcn button-group 同([來源](https://ui.shadcn.com/r/styles/new-york-v4/button-group.json),`w-fit`)。【AI 推導】
- **鍵盤焦點框往內畫**:另一半緊貼著(淨空 0),往外畫會壓在它上面 —— 照 `../../../ds-canonical/references/focus-canonical.md`「問題二」(四周淨空 < 4px 才往內);primary 的底色就是主色,藍線看不見,用同檔「填色元素上的內描邊」那條白線。【AI 推導:套用既有的焦點框規則】
- **箭頭鈕的寬不另開 token**:text 型 = `DISCLOSURE_INDICATOR_SIZE`(與箭頭盒同一個值);primary / secondary / tertiary = Button `iconOnly` 的正方形(寬 = 欄位高)。

## 箭頭

四型都用 **DS 下拉箭頭**(與有字的選單鈕「建立 ▾」同一顆):盒 xs / sm / md **10px**、lg **12px**,線粗 = 旁邊主圖示的實畫線粗,顏色跟字。規則、出處與常數(`DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`)只住 `../Button/button.spec.md`「下拉箭頭的尺寸」,本元件消費、不另定。

**跟 BL-043 甲(只有圖示的選單鈕不畫箭頭)不衝突**:BL-043 管的是**一顆**只有圖示、整顆都開選單的鈕(⋯、工具列的群組收合 ∨)—— 按哪裡都開選單,箭頭是多餘的。SplitButton 是**兩顆**鈕:主鈕做動作、箭頭鈕開選單,箭頭本身就是第二顆鈕、告訴使用者「這一小塊和左邊不同」,拿掉就分不出兩半。

## 選單

- **只有箭頭那一半開選單**;主鈕永遠做主動作,不開選單、也不因為「上次選了哪一項」改成開選單。開關狀態(`aria-haspopup` / `aria-expanded` / `data-state`)只在箭頭鈕上。
- **以整組為基準**:開在整組下方(`OVERLAY_PREFERRED_PLACEMENT.dropdownMenu`),預設(`align="start"`)**起始邊對齊整組的起始邊**(不是箭頭鈕的起始邊);與整組的間距 = `OVERLAY_SIDE_OFFSET` 8;空間不夠照 DropdownMenu 既有的翻轉與推回視窗內。**整組在容器右側時傳 `align="end"`**(標題列、工具列、卡片頁首的最右邊):選單的結束邊對齊整組的結束邊。照 `../../tokens/elevation/elevation.spec.md`「擺放」第 2 條,由使用端看整組靠哪一邊傳;本元件只收 `start` / `end`,不置中。同一型的做法:Ant `Dropdown.Button` 不傳時就是 `bottomRight`([來源](https://github.com/ant-design/ant-design/blob/5.29.1/components/dropdown/dropdown-button.tsx#L115-L119))、Fluent v9 SplitButton 的範例傳 `positioning="below-end"`([來源](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/stories/src/SplitButton/SplitButtonDefault.stories.tsx#L13))、Carbon ComboButton 有 `menuAlignment="bottom-end"` 可傳([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L264-L271));MUI 的範例錨在整組、沒給 `placement`([來源](https://github.com/mui/material-ui/blob/v7.3.4/docs/data/material/components/button-group/SplitButton.tsx#L65-L72)),預設 `bottom` = 置中([來源](https://github.com/mui/material-ui/blob/v7.3.4/packages/mui-material/src/Popper/BasePopper.tsx#L252));Primer 的範例沒給 `align`([來源](https://github.com/primer/react/blob/@primer/react@38.46.0/packages/react/src/ButtonGroup/ButtonGroup.features.stories.tsx#L115)),預設 `start` = 對齊箭頭鈕的起始邊([來源](https://github.com/primer/react/blob/@primer/react@38.46.0/packages/react/src/ActionMenu/ActionMenu.tsx#L280))。這兩種在靠右時都可能跑出容器,不採。
- **寬度照 DS 動作選單的規則、基準換成整組**:最窄 = max(180, 整組寬),內容長再變寬(180 = `DROPDOWN_MENU_MIN_WIDTH_PX`,規則住 `../DropdownMenu/dropdown-menu.spec.md`「浮層規格」最小寬度那一列)。【AI 推導:「寬度就是按照ds規則」+「與整組為定為基準」合起來的讀法;Carbon 同一型的做法是選單寬 = 整組寬、整組最窄 160([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L120-L131)、[來源](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss#L30-L35))】
- **實作**:Radix 選單只能拿觸發鈕(箭頭)定位,本元件量整組與箭頭鈕的位置,照 `align` 對齊,再傳 `alignOffset` = −(箭頭鈕離整組起始邊的距離;`../../tokens/elevation/overlay-geometry.ts` `groupAlignOffset`;`align="end"` 時箭頭鈕已經在整組的結束邊,給 0)、`minWidth` = 整組寬給 `DropdownMenuContent`;整組大小一變(字變長、版面縮)就重量。
- 選單裡放 `DropdownMenuItem` / `DropdownMenuRadioGroup` 等,規則照 DropdownMenu。工具列「換樣式」那一型用 `DropdownMenuRadioGroup`,勾選目前的樣式。

## 何時用

- 一個動作**最常用、要一鍵完成**,另外有兩三種**同一件事的其他做法**:建立任務(空白 / 從範本 / 週期性 / 匯入)、匯出(最常用的格式 / 其他格式)、儲存(儲存 / 另存新版本)。
- 工具列的格式工具要**記住上次的樣式**:螢光筆套用目前的顏色、箭頭換顏色;清單套用目前的樣式、箭頭換樣式。

## 何時不用

| 情境 | 改用 | 原因 |
|---|---|---|
| 選單裡的項目彼此無關(編輯 / 複製 / 刪除) | 會開選單的 Button(有字 + `endIcon`)或 `⋯`(iconOnly) | 沒有「最常用的那一個」可以放主鈕;整顆都開選單才不會讓人以為左半會做什麼 |
| 兩個動作都常用、份量差不多 | 兩顆 Button 並排(ButtonGroup) | 藏進選單的那一個要多點一次 |
| 其他做法只有一種(選單裡只會有一項) | 兩顆 Button 並排(ButtonGroup) | 只藏一項省不到位置,還要多點一次。數的是權限齊全的人看到的選單,不因某個人少看到幾項就換形狀【AI 推導】 |
| 只有一個動作 | Button | 沒有其他做法就沒有箭頭 |
| 危險動作(刪除、停用、移到垃圾桶) | 不放進這一組。放哪裡照 `../../patterns/action-bar/action-bar.spec.md`「三、Variant 與排序」的 danger 可見性(預設收進「⋯」);攤開成一顆時是 Button,紅不紅照 `../Button/button.spec.md`「danger prop — 語意意圖」 | 本元件不收 `danger`;危險動作不和一般做法放同一組 |
| 選一個值(排序方式、檢視) | Select / SegmentedControl | 選值的控件要看得到目前的值;SplitButton 的主鈕是動作,不是值 |
| 整條工具列要自動收合 | `Toolbar`,SplitButton 當它的一項 | 收合由 Toolbar 管;收起時選單裡放什麼、鍵盤怎麼走 → 「A11y 預設」放進 Toolbar 那一條 |

## 近親元件分界

| | SplitButton | 會開選單的 Button(`endIcon`) | iconOnly 選單鈕(⋯) |
|---|---|---|---|
| 點主體 | 直接執行主動作 | 開選單 | 開選單 |
| 箭頭 | 第二顆鈕,開選單 | 字旁邊的指示,不是另一顆鈕 | 不畫(BL-043 甲) |
| Tab 停點 | 2 | 1 | 1 |
| 選單基準 | 整組 | 這顆鈕 | 這顆鈕 |

## API

```tsx
// 有字(primary / secondary / tertiary;不傳 variant = tertiary)
<SplitButton
  variant="primary"
  size="sm"
  startIcon={Plus}
  onClick={createBlankTask}
  menuLabel="更多建立方式"
  menu={<>
    <DropdownMenuItem startIcon={LayoutTemplate} onSelect={createFromTemplate}>從範本建立</DropdownMenuItem>
    <DropdownMenuItem startIcon={Upload} onSelect={importCsv}>從 CSV 匯入</DropdownMenuItem>
  </>}
>
  建立任務
</SplitButton>

// 只有圖示(text)
<SplitButton iconOnly size="sm" startIcon={Highlighter} aria-label="螢光筆(黃色)" onClick={applyMark} menuLabel="螢光筆顏色"
  menu={<DropdownMenuRadioGroup value={color} onValueChange={setColor}>…</DropdownMenuRadioGroup>} />
```

| 參數 | 說明 |
|---|---|
| `variant` | 有字:`primary` / `secondary` / `tertiary`(預設);`iconOnly` 時只有 `text`(型別擋) |
| `iconOnly` + `startIcon` + `aria-label` | 只有圖示的那一型;三個一起給(型別擋) |
| `size` | `xs` / `sm` / `md` / `lg`;不傳 = 跟所在 Field / 區域,再不然 md(同 Button) |
| `onClick` | 主鈕的動作 |
| `menu` | 選單內容(`DropdownMenuContent` 的 children) |
| `menuLabel` | 箭頭鈕的名字(讀屏念、滑過提示),寫這組選單是什麼;不傳 = 字表 `split-button.more`(預設「更多選項」、英文 More options) |
| `open` / `defaultOpen` / `onOpenChange` | 選單開關(同 DropdownMenu) |
| `align` | 選單對齊整組的 `start`(預設)或 `end`;整組在容器右側時傳 `end`(「選單」) |
| `disabled` / `disabledReason` | 整組停用(兩半一起);有原因時兩半都停得到、滑過說原因(同 Button `disabledReason`) |

ref 指向整組的外層 `div`。外層 `className` 給整組(例:放進標題列時 `shrink-0`)。

## 狀態

| 狀態 | 長相 |
|---|---|
| 平常 | 兩半各自是 Button 的靜止樣子;secondary / tertiary 交接處那一條與外框同色 |
| 滑過 | 只有滑過的那一半是 Button 的滑過樣子,並往上疊 |
| 選單開著 | 箭頭鈕維持滑過樣子(Button「開啟中 = 自己的 hover」)並往上疊;主鈕照常 |
| 鍵盤聚焦 | 該半邊的焦點框,往內畫,並往上疊、比滑過高一層(「四型的組成」焦點框與往上疊兩條) |
| 停用 | 兩半一起停用(Button `disabled`);不提供只停一半 |
| 直排 ButtonGroup 裡 | 整組撐滿、主鈕吃剩下的寬,箭頭照舊 |

**疊加、深色、密度**:

| 組合 | 結果 |
|---|---|
| 停用 + 滑過 | 兩半都不變色、不往上疊 |
| 停用 + 有原因 | 兩半都停得到、滑過或聚焦時說原因;點擊、Enter、空白鍵、↓ 都不執行也不開選單 |
| 選單開著 + 滑過主鈕 | 主鈕照常變滑過樣子,箭頭鈕維持;點主鈕 = 執行主動作並收起選單 |
| 一半聚焦 + 滑過另一半 | 聚焦的那一半在上,焦點框四邊完整;另一半照常是滑過樣子 |
| 橫向放不下 | 整組不縮、字不截(同 Button「橫排裡不被擠」);選單由 DropdownMenu 推回視窗內 |
| 深色 | 兩半的顏色由 Button 的 token 自動切換;交接處那一條仍與外框同色 |
| 密度 | 高度跟 Button 的 `--field-height-*`(md 標準 32、寬鬆 36),箭頭鈕跟著是正方形;primary 的 1px 間隔、共用的那一條框、箭頭盒不隨密度變 |

- **不提供只停一半**:Atlassian([來源](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/split-button.js))、Carbon([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L62-L64))的同一型都只有整組停用;只停一半時使用者分不出哪一半能按。要停一半的情境(例:沒有改動時「儲存」不能按、「另存新版本」可以)改用兩顆 Button;其他做法有兩種以上時,第二顆是會開選單的 Button(例:「分享」一顆、旁邊一顆選單鈕)。只要有人會遇到主動作不能按,所有人都看到這個形狀,同一個位置不因權限換形狀。【AI 推導】
- **不提供載入中**:主鈕執行中要擋重複點時,目前用 `disabled` 整組停用,等有產品情境再加。【AI 推導,待辦 BL-008 記為已知缺口】

## 世界級對照(2026-12-21 讀過原始碼)

| 系統 | 主要型的間隔 | 有框型的接縫 | 交接處圓角 | 選單基準 | 來源 |
|---|---|---|---|---|---|
| Carbon ComboButton | `column-gap: 1px` | 只有主要型 | 0 | 整組;選單寬 = 整組寬,整組最窄 160 | [樣式](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss#L19-L35)、[選單寬](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L120-L131) |
| Fluent v9 SplitButton | 主鈕右框反白色 | 箭頭鈕 `border-left-width: 0` | 0 | — | [樣式](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/SplitButton/useSplitButtonStyles.styles.ts#L20-L60) |
| Atlassian SplitButton | 1px 分隔線 | 分隔線用框色 | 0 | — | [分隔線](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/divider.compiled.css)、[圓角](https://cdn.jsdelivr.net/npm/@atlaskit/button@25.8.6/dist/es2019/new-button/containers/split-button/split-button.compiled.css) |
| Ant Space.Compact | 實心鈕 1px 分隔 | margin −1px 共用框 | 0 | — | [compact](https://github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts#L34-L69) |
| Primer ButtonGroup / Polaris | — | margin −1px | 0 | — | [Primer](https://github.com/primer/react/blob/main/packages/react/src/ButtonGroup/ButtonGroup.module.css#L8-L14)、[Polaris](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/ButtonGroup/ButtonGroup.module.css#L40-L42) |
| Material 3 SplitButton | 兩半之間留空 | — | 小圓角 | — | [預設值](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/SplitButton.kt#L211-L229) |

本元件與 Carbon 同:主要型空 1px、選單以整組為基準([來源](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/combo-button/_combo-button.scss#L19-L22));有框型照表上多數,共用一條框。交接處一律直角(user 定「交接處沒有圓角」),所以表上最後一列的小圓角不採。

## 禁止事項

- ❌ 主鈕開選單,或依「上次選的」把主鈕改成開選單 —— 主鈕永遠做主動作
- ❌ 自己用 ButtonGroup + Button + DropdownMenu 拼一組 —— 接縫、箭頭寬、選單基準、兩個停點只在本元件裡一起成立
- ❌ 把危險動作、或彼此無關的項目放進同一組(改用什麼見「何時不用」)
- ❌ 只有圖示的那一型不給 `aria-label`(型別擋)、不給 `menuLabel` 卻讓箭頭念成籠統的預設字 —— 有對應的名字就寫(「螢光筆顏色」「清單樣式」)

## 空值 / 驗證

本元件無空值與驗證(不是欄位)。

## A11y 預設

- **兩個 Tab 停點**:先主鈕、再箭頭鈕(Carbon ComboButton 同,兩半各是一顆按鈕:[來源](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ComboButton/index.tsx#L195-L235))。兩半各自是原生 `<button>`,Enter / 空白鍵觸發。
- **名字**:有字的主鈕念字;只有圖示的主鈕念 `aria-label`(滑過顯示同一句提示);箭頭鈕念 `menuLabel`(滑過顯示同一句提示)。
- **箭頭鈕**:`aria-haspopup="menu"`、`aria-expanded`(Radix DropdownMenuTrigger)。主鈕沒有這兩個屬性。
- **鍵盤**:

| 鍵 | 在主鈕 | 在箭頭鈕 |
|---|---|---|
| Tab / Shift+Tab | 到箭頭鈕 / 上一個停點 | 下一個停點 / 回主鈕 |
| Enter / 空白鍵 | 執行主動作 | 開選單、焦點到第一項 |
| ↓ | — | 開選單、焦點到第一項 |
| 選單裡 Esc | — | 關選單、焦點回箭頭鈕 |

選單裡的鍵盤(↑↓、Home / End、字首跳選、Tab 收起)照 `../DropdownMenu/dropdown-menu.spec.md`「鍵盤操作」。

- **放進 `Toolbar` 時**(範例:展示「編輯器工具列」):
  - 鍵盤照工具列(`../../../ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」):整條只有一個 Tab 停點,主鈕與箭頭鈕各是 ← → 的一格;Enter / 空白鍵 / ↓ 照上表。單獨使用時才是兩個 Tab 停點。
  - 收合:整組一起收,不拆成兩半。`ToolbarItem` 的 `menuItem` 給 `DropdownMenuSub` —— 標題是主鈕的圖示與名字,裡面是同一份選單;主動作要在裡面點得到:選單有勾選目前樣式的,點已勾選的那一項就等於主動作;沒有的,第一項放主動作。【AI 推導:會開選單的項目收起時給 `DropdownMenuSub` 是 `Toolbar` 的既有規則;主動作不能因為收起就消失】

## 相關

- `../Button/button.spec.md` —— 兩半的 Pill Layout、variant、尺寸、「下拉箭頭的尺寸」、「iconOnly 的邊界」(BL-043 甲)
- `../DropdownMenu/dropdown-menu.spec.md` —— 選單的擺放、最小寬、鍵盤
- `../../patterns/action-bar/action-bar.spec.md` —— 放進操作列 / 工具列時的排序、分隔線、收合
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/split-button.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `button.spec.md`
