<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline(M22(d) 顯式撤回;本檔 frontmatter 無 benchmark list,來源 URL 未補)。 -->

# Item Anatomy 設計原則(Family 1 + Family 2 row 結構 SSOT)

> **Super-foundational SSOT rationale**(2026-04-24 approved,cap 1200 例外):
> 涵蓋 Family 1 + Family 2 跨 10+ row primitive 的 SSOT(結構 canonical、slot 規則、24px 閾值對齊公式、選擇狀態視覺、新 primitive 建立指南、Inline Action 分家)。本 spec 是**全 DS 最大 SSOT**,前次 prune 嘗試搬 canonical 搬到 references 後 原記 user 確認違反 2-home(查無原話 —— 2026-12-19 改標 AI 推導,BL-269),restored。長期收斂路徑:`governance/planning/row-primitive-consolidation.md.rejected.20260424.md`(提案 2026-04-24 二次評估 declined、已改名歸檔;SidebarMenuButton / TreeItem 消費 menuItemVariants 後可搬「獨立實作風險」節,估縮 ~100 行)。

## 定位

本 spec 是 design system **row anatomy(Family 1 + Family 2)的深度 SSOT**——包含:

- **Family 1: Menu item anatomy**(menu 容器內緊湊單列;預設快速找)深度規格
- **Family 2: List item anatomy**(頁面、對話框裡的單列;字是快速找或閱讀看說明那一行)深度規格
- **runtime primitive**:`<MenuItem>`(canonical F1 wrapper in `components/Menu/`)+ slot components `<ItemPrefix>` / `<ItemIcon>` / `<ItemAvatar>` / `<ItemLabel>` / `<ItemInlineAction>` / `<ItemSuffix>` + `RowSizeProvider` / `useRowSize` context(實作於 `item-anatomy.tsx`)
- F1 + F2 共用結構骨架:`[prefix] [content] [suffix]` + `items-start` + `h-[1lh]` wrapper + 24px 閾值 / 前綴比兩行字高規則

**不包含**(去其他 SSOT):
- **4-Family Model taxonomy** → 同 folder `element-anatomy.spec.md`(cross-pattern/cross-component governance doc)
- **Family 3: Pill anatomy** → `components/Button/button.spec.md`「Pill Layout」章節
- **Family 4: Field control anatomy** → `components/Field/field-controls.spec.md`

**命名**: folder `element-anatomy/` 裡的 spec `item-anatomy.spec.md` = tsx `item-anatomy.tsx`,scope = F1/F2 row anatomy。「item」對齊世界級 idiom(Material `ListItem` / Polaris `ResourceItem` / Ant `List.Item`);slot components 用 `Item{Slot}` 命名(`ItemIcon` / `ItemAvatar` / `ItemLabel` / `ItemSuffix` / `ItemInlineAction`)—— 對齊 Radix compound-component 風格。無 `ItemLayout` 這種帶「Layout」後綴的 export(違反「element-level 不用 layout 字」鐵律)([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/ListItem/ListItem.js)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/lists/resource-item.mdx)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/list/index.en-US.md#L92))。

---

## Family 1: Menu item anatomy(scanning mode,SSOT)

**用途**：Menu 容器內的掃視單列。使用者眼睛快速移動、選項密集、tight density。

**結構**：`[icon / avatar] [content: label 單行 + desc 選用] [small suffix action/chevron]`，leading-compact，字體偏小。icon 尺寸 = `ICON_SIZE`、頭像尺寸 = 下方「Avatar 尺寸選擇」(本檔唯一住處)。

**消費者**：

| 元件 | 所在檔案 | 備註 |
|------|---------|------|
| `MenuItem`（含 `header` 模式） | `components/Menu/menu-item.tsx` | **Canonical 實作** |
| `TreeItem` | `components/TreeView/tree-view.tsx` | 階層結構 |
| `SidebarMenuButton` / `SidebarGroupLabel` | `components/Sidebar/sidebar.tsx` | Sidebar 專用 menu item |
| `DropdownMenuItem` | 重用 MenuItem | `components/DropdownMenu/dropdown-menu.tsx` |
| `SelectMenu`（→ `Select` searchable / `Combobox` searchable / `PeoplePicker`） | `components/SelectMenu/select-menu.tsx` | internal primitive，內部 CommandGroup > MenuItem 走 Family 1 |

**`MenuItem` 的 `menuItemVariants` cva 是 Family 1 canonical**——寫任何新 menu-context row 元件前,先讀它,複製 padding 公式 + variant 結構,不要自己發明。

### 部分繼承者（partial consumer）— 非 Family 1 正式消費者

以下元件**只繼承 Family 1 的部分規則**（如 gap-2 slot 間距 / 字體 tier / hover 行為），結構上不是 row primitive。列在此保持 reciprocal 完整,但不強制 follow 全部 Family 1 規格:

| 元件 | 繼承的部分 | 不繼承的部分 |
|------|----------|-----------|
| `Tabs`（Trigger） | gap-2 slot 間距、scanning 字體 tier、hover 行為 | 結構是**橫向 inline**（非垂直 row）, 高度系統對標 Button, 無 prefix/content/suffix column;詳細對標分析見 `components/Tabs/tabs.spec.md`「對標對象與故意的偏離」段 |

---

## Family 2: List item layout（頁面上的列，SSOT）

**用途**：頁面、對話框、面板裡的單列(成員名單、對話列表、通知、設定列、表單選項)。字是快速找還是閱讀看說明那一行(下方「兩種閱讀模式」),不看放在哪裡。

**結構**：`[icon / avatar] [content: label + description(可多行)] [suffix action/button/counter]`。icon 尺寸 = `ICON_SIZE`(sm / md 16、lg 20)、頭像尺寸 = 下方「Avatar 尺寸選擇」。

> Family 2 與 Family 1 的 icon / 頭像尺寸是同一份(icon `ICON_SIZE`、頭像「Avatar 尺寸選擇」;2026-06-15 更正前的寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段);兩 family 的差別在放的地方(選單 / 頁面)與 description 多行能力,**不在尺寸**。

**消費者**：

| 元件 | 所在檔案 | 備註 |
|------|---------|------|
| `StepItem` / `StepLabel` / `StepDescription` | `components/Steps/steps.tsx` | **明文例外**：indicator inline 對齊 label 第一行，不走 24px 閾值（見 `components/Steps/steps.spec.md` 的「對 item-layout 的明文例外」節） |
| `FileItem` | `components/FileItem/file-item.tsx` | icon/avatar 作 item boundary,不只是 prefix |
| `Notice`（→ `Alert` / `Toast`） | `components/Notice/notice.tsx` | 語意為 notification 而非 row collection,但**視覺排版遵循 Family 2**確保跨元件視覺語言一致 |
| `SelectionItem` variant | `components/SelectionControl/selection-item.tsx` | Prefix 是 selection control（Checkbox / Radio indicator），用於頁面 RadioGroup / Checkbox group |

**為什麼 Notice 是 Family 2（即使語意不同）**：Notice / Alert / Toast 的 `[icon] [title + description] [action buttons / dismiss]` 結構就是 List item layout 的 prefix / content / suffix——語意不同（通知 vs 列表），但**結構和排版原則必須一致**，否則同個系統內會產生兩套表面形式相同但規則不同的版面,跨元件視覺語言漂移。

**SelectionItem variant 特徵**：prefix slot 放 Checkbox/Radio indicator（而非 icon/avatar），其餘結構完全遵循 Family 2。RadioGroup / Checkbox group 在頁面上直接展開使用時走此 variant。

---

## List item 範疇的必消費 primitive canonical(2026-04-22)

**鐵律**:只要判斷內容屬於 **list item 範疇**(不管一行兩行、不管有沒有 icon、不管 overlay 內還是頁面上),**預設先按照 item-anatomy 的方式消費既有 primitive**——不准 hand-craft `<div className="flex py-3">...</div>` 繞過 anatomy canonical。

### 世界級對照(所有世界級 DS 都有統一的 item primitive,不讓 consumer 自刻)

| DS | Primitive 名稱 | 對應 slot API |
|----|--------------|---------------|
| **Material UI(MUI)** | `ListItem` + `ListItemText` + `ListItemAvatar` + `ListItemIcon` + `ListItemSecondaryAction`(或 `secondaryAction` prop) | avatar / icon / primary text / secondary text / trailing action([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/ListItem/ListItem.js#L13-L41)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/lists/resource-item.mdx)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/list/index.en-US.md#L92)、[來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/ActionList/index.ts#L7-L49)) |
| **Shopify Polaris** | `ResourceItem` + `ResourceList` | media(avatar / thumbnail)/ name / accessibilityLabel / shortcutActions |
| **Ant Design** | `List.Item` + `List.Item.Meta` | avatar / title / description / actions |
| **GitHub Primer** | `ActionList.Item`(+ `LeadingVisual` / `TrailingVisual` / `Description`) | leadingVisual / trailingVisual / description |

**共識**:每家 DS 都 ship list item primitive + slot API,禁止 consumer 自刻 — 自刻 = 跨產品視覺語言斷裂。本 DS 的頁面上的列(Family 2)由公開的 slot 零件 + 本檔推導規則提供(下方「判斷流程」),照這些組出來的列不算自刻。

### 判斷流程(content 類型 → primitive 選擇)

```
這段內容是什麼?

├─ list item 範疇(一筆資料一列、重複 N 次的結構化條目)?
│   │
│   ├─ 緊湊掃視(menu 容器 / cmd palette / dropdown)?
│   │   → <MenuItem>(Family 1 scanning,SSOT) + slot components
│   │
│   ├─ 頁面上、overlay body 內(avatar+title+desc;字照「兩種閱讀模式」選快速找或閱讀)?
│   │   → Family 2 — 不另做單一 <ListItem> 元件(成員清單、通訊錄也一樣),用 slot
│   │     components(<ItemIcon> / <ItemAvatar> / <ItemLabel> / <ItemSuffix> / <ItemInlineAction>)
│   │     照 Family 2 結構 + tokens 組;整列可點時照下方「整列可點時,誰當那顆控件」推;或直接消費既有
│   │     Family 2 consumer(FileItem rich / SelectionItem / Notice 的 anatomy)。user 2026-11-26 第五輪決策卡
│   │     C32 留言(逐字,問句):「不是都可以正確推導出來嗎？可以正確無漂移的推導出來或是複用就可以了吧」
│   │
│   └─ Key-Value 配對(Label: Value 形式的屬性展示 / metadata 列)?
│       → <DescriptionList> + <DescriptionItem>(horizontal / vertical)
│         SSOT: components/DescriptionList/description-list.spec.md
│
└─ 非 list item 範疇(form / prose / single block / illustration)?
    → 不走 item primitive,走 Field / 文字 / 自訂 layout
```

### Key-Value(DescriptionList)vs List item(MenuItem / Family 2)的邊界

| Content shape | 消費 | 理由 |
|---------------|------|------|
| `[avatar] Title\nSubtitle` / `[icon] Label` | **MenuItem / Family 2** | 語意是「一個實體 / 一筆資料」,title 是 item 識別 |
| `Email:user@x.com` / `Created: 2026-04-22` | **DescriptionList** | 語意是「同一實體的 N 個屬性」,label 是 key,不是 item 識別 |
| 一排 `[status dot] Project name [count]` | **MenuItem / Family 2** | 實體列表(每個 project 是獨立 item) |
| ProfileCard 裡 profile 的「職稱 / 部門 / 到期日」 | **DescriptionList**(方向見 `../../components/DescriptionList/description-list.spec.md`「Orientation」) | 同一人的多個 metadata 屬性 |

### ❌ 禁止(自刻 = 繞過 anatomy canonical)

- ❌ overlay body 裡 `<div className="flex items-center gap-3 py-3 hover:bg-neutral-hover">...</div>` 當 list item(應用 MenuItem / ItemAvatar + ItemLabel + ItemSuffix slot components)
- ❌ 頁面上 key-value 自刻 `<div className="grid grid-cols-[120px_1fr]"><span>Email</span><span>...</span></div>`(應用 DescriptionList + DescriptionItem)
- ❌ 為「就一兩行」偷懶不消費 primitive(一行也是 list item,照走 MenuItem)
- ❌ 自發明 row 結構(勿用 `prefix` / `suffix` / `left` / `right` 命名,勿自刻 24px item 閾值)

### 消費前的 4-step check

1. `ls packages/design-system/src/patterns/element-anatomy/`(確認 item-anatomy primitive 存在)
2. grep 近親 consumer(MenuItem / FileItem / SelectionItem / Notice)看 slot 怎麼用
3. 判斷 key-value vs list item(見上表)選對 primitive
4. 內部結構不命中既有 slot → 回 item-anatomy.spec.md 擴 API,**不自刻繞過**

### 寫任何 list / key-value UI 前 grep 自檢

```bash
# 看有沒有繞過 item-anatomy 的手刻 list item
rg 'className="flex.*py-[0-9].*hover:bg' packages/design-system/src -g '*.tsx'
# 看有沒有繞過 DescriptionList 的手刻 key-value grid
rg 'grid-cols-\[[0-9]+px_1fr\]' packages/design-system/src -g '*.tsx'
```

非空 = drift,要改用 primitive。

---

## 任何未來的 row 元件

必須先判斷屬於 Family 1 或 Family 2，然後照對應章節的規則做。**不要自己發明新規格**——發明前必先讀本 spec 全文 + `element-anatomy.spec.md`「4 個可繼承的 Layout Family」。

---

## Row primitives 必須共用的結構規格（跨 Family 1 + 2 共用）

### Row primitives 必須共用的規格

- **水平 padding**: 列吃 `--item-px`(預設 `--field-px` 12 = 裸選單);清單容器把它設成 `--layout-space-loose`(Command `gutter="surface"`、SortableList、Calendar 日期導覽),Sidebar 的列直接寫 `px-[var(--layout-space-loose)]`。值與客製方式只住下方「Token: `--item-px`」
- **垂直 padding**: `py = (field-height − 1lh) / 2` 的 item-layout 公式;式子只住 `components/Field/field-wrapper.tsx` 的 `fieldRowPaddingY`,`ROW_PADDING_BY_SIZE`(掃描模式,加 `leading-compact`)與 SelectionItem / Switch 設定列(閱讀模式)都由它組成(2026-11-26 起)
- **字重**(SidebarMenuButton、TreeItem): `font-medium`(500),**不隨 selected 變**
- **預設文字色**(SidebarMenuButton、TreeItem): `text-fg-secondary`(neutral-8);icon 透過 currentColor 繼承
- **Hover**(有列底色的列;沒有列底色的設定列 / 勾選框列不適用): `bg-neutral-hover` + `text-foreground`,**瞬間切換不做過渡**(owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,user 2026-09-10 拍板「全部瞬間」;機械閘 `hover-instant-invariant.mjs`)
- **Active / selected**: `bg-neutral-selected` + `text-foreground`；字重維持不變，避免 label metrics reflow
- **選中 × 互動疊加（2026-08-11 user 拍板:對 AI 列的檔案清單(第一列 AI 寫的改法『滑鼠 hover 選中項釘住不變』)回「可以，做到完整完美並自行驗證到完美無誤沒有任何偏移」;鍵盤兩列以下表各列日期為準；本格是全家族唯一 owner，消費者禁自行發明）**：

  | 疊加 | 指示 | 理由 |
  |---|---|---|
  | 選中列 × 滑鼠 hover | `bg-neutral-selected`（**釘住不變**） | hover 回饋 = 誠實回答「再點會發生什麼」；選中列再點無效果，且滑鼠使用者自有游標不需底色指位。對齊 Polaris Navigation / Carbon side-nav（兩家皆明文釘住）([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/Navigation.module.css#L300-L308)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/ui-shell/side-nav/_side-nav.scss#L268-L270)) |
  | **未選中列 × 鍵盤焦點／反白** | **畫框**（`focus-ring-inset`，2px 內描邊），底色**不變**（透明） | **user 2026-09-09 拍板**〔UD-D11〕「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」「唯一不畫框的例外就是你所謂“單一狀態控制項(文字輸入框、Textarea、Field 內的輸入)”」（owner = `ds-canonical/references/focus-canonical.md` 規則二）。2026-09-07〜09-08 這格的舊寫法是 AI 推導、不是 user 決定，已撤回（撤回紀錄原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段）。hover × 游標分兩類元件：**常駐清單**（TreeView／Sidebar／Tabs／DataTable／TimePicker 欄）底色 + 框都在；**會搶反白的浮層選單**（CommandItem／DropdownMenu）依**反白來歷**二擇一（`hooks/use-input-modality.ts` `useCursorMover`；滑鼠搬的 = 底色、鍵盤搬的 = 框）—— owner = focus-canonical 規則一「兩類元件」，本格不重述 |
  | 選中列 × 鍵盤焦點／反白 | **畫框**（`focus-ring-inset`，2px 內描邊） | **2026-09-07 user 拍板**，原話「A5畫框」。底色已經被「選中」佔走，不能再把「游標在這裡」這第二個意義擠進同一個通道——**同一個元素上不得有兩種焦點指示**。原本的 `bg-neutral-selected-focus`（深一階）已隨此格退役。**框疊在選中底色上**。虛擬焦點選單（cmdk／Radix 反白）**另加鍵盤模態條件**（`hooks/use-input-modality.ts`；滑鼠點開時已選項不畫框,2026-09-08）；滑鼠停在游標列上時底色釘住、框照畫（2026-09-09 起不再用 `not-hover:` 分流）；真焦點元件用 `focus-visible:` |
  | 選中列 × 按壓 | 列元件不設按壓底色；`--neutral-selected-active` 為**按壓專屬**（唯一消費者 Button toggle） | active = 瞬時按壓（2026-04-10 誕生教義；2026-07-05 借用與 2026-08-11 歸位經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段） |

  幾何為什麼是**內**描邊：列撐滿容器寬度，左右沒有 2px 可以往外長。跨元件判準的 owner 是
  `ds-canonical/references/focus-canonical.md`「問題二」，本表不重述。

  消費者：SelectMenu／DropdownMenu（含 RadioItem）／SidebarMenuButton／TreeItem(single)／MenuItem／FileViewer 縮放選單。**TimePicker 欄項 2026-09-07 移出**：它的 `aria-activedescendant` 永遠指向 `selected`（selection-follows-focus），游標與選中不會分離，選中底色本身就是唯一且足夠的指示器，沒有「疊加」可言。本格缺席時的歷史偏移錨 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- **無 rounded**: full-width fill
- **無 gap 在 items 之間**: items 緊貼(SidebarMenu / TreeView / DropdownMenuGroup 容器不設 flex gap)
- **Size variants**: sm / md / lg 跟 `--field-height-*` family 一致
- **Icon 尺寸控制**: 用 `ICON_SIZE` 常數 `{ sm: 16, md: 16, lg: 20 }` 對齊 `--field-height-*`,並**透過 `size` prop 直接傳給 Lucide icon**(不要用 CSS selector 如 `[&>svg]:size-4`——當 icon 被包在 `h-[1lh]` wrapper 裡時,`>` 直接子選擇器失效,Lucide 會 fallback 到 24px 預設)。MenuItem / TreeView / SidebarMenuButton 都這樣做,新元件照抄
- **Row header(分組標題)**: 用 `MenuItem header={true}` 模式,`font-medium text-fg-muted pointer-events-none` + 與 items **完全相同**的 row geometry(同 px / 同 py / 同 text size)
- **Row header 計數 suffix**(2026-07-08 WM 戰役 codify,原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):分組標題帶總數時 = **標題靠左、純數字靠右**(space-between,即 suffix slot 位置 `ml-auto`)。數字規格走既有 suffix value canonical(下方 metadata 表「fg-muted、字體大小與 label 相同」)+ `font-normal` + `tabular-nums`;count = 0 不渲染。**禁**把 count 串進 label 字串相鄰放(「Unstarted (2)」—— 數字要能單獨套 suffix value 樣式(fg-muted、`tabular-nums`)、count = 0 時整個不渲染,串進字串就做不到);字串層(aria-label / 純文字匯出)可用括號形。互動導覽元素(tab / segmented / sidebar item)的計數仍走 `badge` slot(tabs.spec.md「`badge` 傳達該 tab 底下的計數」),不適用本條。
- **Row message(訊息列,2026-09-08 user 拍板)**: 用 `MenuItem message={true}` 模式——選單裡「不是選項的列」(沒有結果 / 沒有選項 / 載入中)。與 Row header 同族:`text-fg-muted pointer-events-none` + 與 items **完全相同**的 row geometry;差別是**一般字重**、內容**置中**、可帶前綴槽(列圖示尺寸的 `CircularProgress` 等)。必住在 group 裡(見「Group auto-separation」);一列訊息與一列選項等高,不撐最小高度。owner `components/SelectMenu/select-menu.spec.md`「Empty state」;樣式 `components/Menu/menu-item.spec.md`「Message row」
- **可收合 section header 組合 canonical**(2026-07-08 R3-7 原記拍板(查無原話 —— 2026-12-19 改標 AI 推導,BL-269)+ 2026-07-10 codify 進 DS;**組合非元件** — SectionHeader 留產品客製,但 layout 全消費本 canonical):(1) chevron = **title 後的 suffix inline action**(非 prefix、非獨立按鈕群);(2) 可選 description 與 title 間距用 `--item-gap-label-desc-*` token;(3) endSlot(操作鈕)只有 title 一行時垂直置中;(4) 同構標題列 ≥ 2 份必抽共用元件(WM `SectionHeader.tsx` 錨例 — Description / Attachments / Child work items 三份同構收斂)。手刻簽名(Chevron + justify-between + 可點且無共用元件)由 consumer 防線攔(escape `@section-header-ok:`)。標題列到它底下那個有框內容的距離 → `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」。

### 整列可點時,誰當那顆控件(2026-09-24 立;本節是全家族唯一 owner,消費者禁自行發明)

### 這一節在回答什麼(先講目的)

**目的只有一個:拿到一份「列」的設計需求時,不必看任何既有元件,就能推出它該長什麼樣、怎麼操作。**

它要防的失敗是具體的:DS 裡已經有 `SidebarMenuButton`(列自己是一顆按鈕)與 `FileItem`(列不是按鈕、鍵盤由一顆隱形控件承接)兩種做法。沒有這一節,下一個人建新列元件時**只能挑一個看起來像的來抄**,而抄錯的那一半會在無障礙與鍵盤上靜默壞掉。

### ⛔ 2026-09-24 重寫:先前這一節是從實作切入的

原本的四題,第二題是「動作鈕排到外面後,剩下的內容裝不裝得進一顆 `<button>`?」——**那不是設計問題,那是 HTML 的限制。** user 逐字:「我要的是從設計面去定義這些，而不是導果為因，我他媽今天講了一百次了」(commit `c8821266` 訊息第 3 行;2026-09-27 補回先前被截掉的後半句)。把 markup 的限制寫成判準,等於用「能怎麼蓋」回答「這是什麼」。下面改成先問設計,實作是後果。

---

### 第一層(設計):這一串是**一組去處**,還是**一組東西**?

這是最根本的一刀,而且**不是本檔歸納的,是世界級各家自己的分類**:

| 出處 | 逐字 |
|---|---|
| **Ant Design** 原始碼 frontmatter(釘 6.6.5) | [`components/menu/index.en-US.md#L3-L5`](https://github.com/ant-design/ant-design/blob/6.6.5/components/menu/index.en-US.md#L3-L5):`group: Navigation`,描述 "A versatile menu for **navigation**"<br>[`components/tree/index.en-US.md#L3-L5`](https://github.com/ant-design/ant-design/blob/6.6.5/components/tree/index.en-US.md#L3-L5):`group: **Data Display**",描述 "Multiple-level structure list" |
| **Primer** `content/ui-patterns/navigation.mdx`(釘 2026-09-27 抓到的 main HEAD) | "A tree view **isn't semantically a form of navigation**: it's for **activating an option from a hierarchical list**."([`navigation.mdx#L150`](https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/ui-patterns/navigation.mdx#L150)) |
| **Carbon** tree-view usage「When not to use」(釘 carbon-website `d8783ad2`) | "**As the primary navigation in a product's UI.** Instead, use the UI Shell left panel for product navigation."([`tree-view/usage.mdx#L92`](https://github.com/carbon-design-system/carbon-website/blob/d8783ad2ae3b5e59c58f58311491f8a2c4e62631/src/pages/components/tree-view/usage.mdx#L92))<br>⚠️ **這句的範圍是「主導覽」,不是「側邊欄」** —— 跟 Primer 那句 "global sidebar navigation" 同一層級。它支持的是「樹不是導覽」這個分類,**不是「側邊欄不能有樹」**。2026-09-24 我先前就是把 Primer 同類的句子裸引而讀成禁令,user 逐字戳破;這裡同樣不得裸引 —— 判準住在 `ds-canonical/rules/meta-patterns.md` M22 的子規則「引用『不要拿 X 當 Y』必須帶 Y 的範圍」,本檔不重述。 |

**兩類東西,不是同一類的兩種做法:**

- **一組去處(導覽)**:使用者對它做的唯一的事是**去那裡**。項目本身沒有被操作的價值,只有被抵達的價值。它由產品定義,使用者不能改動它。
- **一組東西(資料)**:項目本身就是**被操作的對象**。使用者會挑它、對它做事、看它的狀態。它通常由使用者產生,而且能被改動。

**判斷句**:問「使用者對這一項**做**什麼?」——答「去某個地方」= 去處;答「挑它、然後對它做某件事」= 東西。

### 第二層(只對「一組東西」問):使用者會不會把這一整串當成**一個東西**來操作?

- **會** —— 會一次挑好幾個一起處理、會在裡面搬移、項目多到需要快速跳。→ 它在使用者心中就是**一個東西**,所以鍵盤上也該是一個東西:整串一個停靠點,進去之後用方向鍵。
- **不會** —— 每一筆各自處理,彼此沒有「一起」的概念。→ 每一筆各自獨立,預設各自一個停靠點;但**列上帶小按鈕的一串**(側欄、FileUpload 內建檔案清單…)因停靠點太多另收成一站 —— 那是第二個理由,規則與適用範圍只住 `keyboard-model-canonical.md`「列上有小按鈕的一串」(2026-09-25 待辦總帳 B9)。

**這一層的完整判準(五條)與一手依據住在 `ds-canonical/references/keyboard-model-canonical.md`**,本節不重述。那五條講的是同一件事的可操作版本:節點會不會被選取並施加動作、需不需要那一整套鍵盤、深度有沒有上界、內容是不是使用者產生且可改動、啟動會不會換 URL。

### 第三層(對每一列問):這一列除了主要動作,還有沒有別的動作?

- **沒有** —— 整列就是一個目標。
- **有** —— 那些動作**各自是獨立的目標**,不能被主要動作吞掉。
  這就是為什麼「按刪除不該連帶把檔案打開」不是體貼,是必須。

---

### 實作是**後果**,不是判準

上面三層一旦答完,markup 只剩一種寫法 —— 因為 HTML 與 ARIA 把其餘的路堵死了。
**這一段列的是後果,不要拿它來做設計決定。**

| 設計面的事實 | 被規範堵死的後果 | 規範依據 |
|---|---|---|
| 這一列裡有**必須被唸出來的狀態**(進度、頭像、多段說明) | 列**不能**是一顆按鈕 —— 按鈕裡的東西會被輔助科技當成裝飾唸掉,進度百分比會消失 | ARIA `button` 的 Children Presentational:"The DOM descendants are presentational. User agents SHOULD NOT expose descendants of this element through the platform accessibility API." |
| 這一列裡有**可以聚焦的子元素** | 列**不能**是一顆按鈕 —— 直接踩 content model 明文 | WHATWG HTML `<button>`:"Phrasing content, but there must be no interactive content descendant and **no descendant with the `tabindex` attribute specified**." |
| 這一列是「一個東西的一部分」(第二層答「會」) | 列拿 `treeitem` / `row` / `option` / `gridcell`,**整組只有一個鍵盤停靠點**,由容器管理焦點(列上 roving tabindex,或容器 `aria-activedescendant`) | WAI-ARIA §4.3.1:"Authors MUST manage focus on the following container roles";`composite`:"SHOULD ensure that a composite widget exists as a single navigation stop" |
| 列不是按鈕、又必須可鍵盤操作 | 列內鋪一顆**覆蓋整列的原生控件**;它不可見,所以焦點框改畫在列上 | 焦點框畫在別的元素上的規則 → `ds-canonical/references/focus-canonical.md` |

(先前把上表第一、二列當設計判準的撤回紀錄 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

### 走一遍:當初引發這一連串問題的兩個元件

user 2026-09-24 原始提問:「所以所有可以被點擊且其中提供按鈕的 list item 都會有一樣問題？」
「就結果是一樣的，但為何設計方式是不一樣的？是否是合理的？
未來遇到這種有多action且自身可以點擊的list item元件都是要用類似的處理方式？」

| | `SidebarMenuButton` | `FileItem` | `TreeItem` |
|---|---|---|---|
| **第一層:去處還是東西?** | **一組去處** —— 每條通往不同頁面,使用者對它做的唯一的事是「去那裡」 | **一組東西**,但不是一個整體 —— 每個檔案是被操作的對象(有狀態、有動作),但使用者不會把它們當成一個東西一起處理 | **一組東西,而且是一個整體** —— 使用者會一次挑好幾個、在裡面搬移、項目多到需要快速跳 |
| **列裡有沒有必須被念出來的狀態 / 可聚焦子元素?**(實作後果) | **沒有** —— 只有圖示與文字,所以列可以是一顆按鈕 | **有** —— 進度條(自帶 `role="progressbar"`)、頭像、可聚焦的 hover 按鈕,所以列**不能**是按鈕 | 不適用 —— 第一層已經決定它是一個整體,列拿 `row`(樹狀表格;2026-09-25 前是 `treeitem`) |
| **誰承接鍵盤?**(實作後果) | **列本身**(它就是那顆 `<button>`)| **列內一顆覆蓋整列的透明控件**,焦點框畫在列上 | **列本身**(整棵樹同一時間只有一列 `tabIndex=0`;2026-09-25 前是容器 + `aria-activedescendant`,待辦總帳 B9) |
| **一串幾個 Tab 停靠點?**(不歸本節,住 `ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」) | 一串一站 + 方向鍵(B9) | 單獨成串:每列一站、每顆動作鈕各一站;在 FileUpload 內建清單(有 `onRemove`):一串一站 + 方向鍵(B9) | 一棵樹一站 + 方向鍵 |

**所以對原始問題的答案是:`SidebarMenuButton` 與 `FileItem` 設計上不一樣的只有「焦點停在哪個元素上」,而那不是選擇,是 HTML content model 逼出來的**:FileItem 的列裡有進度條與可聚焦按鈕,包進 `<button>` 會讓輔助科技讀不到(children-presentational),還直接踩 content model 明文禁止的 `tabindex` 那一句。與 `TreeItem` 的差別在第一層(樹是一個整體),不是「列裡裝了什麼」。

**一串有幾個 Tab 停靠點是另一件事,不由本節決定**:規則與適用範圍只住 `keyboard-model-canonical.md`「列上有小按鈕的一串」(待辦總帳 B9;2026-09-24 實測與 09-25 改路線的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

### 這條程序涵蓋所有情況嗎(逐枝窮舉)

| 第一層 | 第二層 | 列裡有沒有必須被念出來的狀態 / 可聚焦子元素 | 結果 | 本 DS 實例 |
|---|---|---|---|---|
| **一組去處** | 不適用 | 沒有 | 列 = `<button>` / `<a>`,動作鈕是絕對定位的同層兄弟 | `SidebarMenuButton`、`MenuItem` |
| **一組去處** | 不適用 | 有 | 列 = 非互動容器 + 覆蓋整列的透明控件,焦點框畫在列上 | DS 內目前無實例(去處很少帶狀態) |
| **一組東西**,不是整體 | — | 沒有 | 列 = `<button>` | `MenuItem`(當它裝的是選項而非去處)|
| **一組東西**,不是整體 | — | 有 | 列 = 非互動容器 + 覆蓋控件,焦點框畫在列上 | **`FileItem`** |
| **一組東西,而且是整體** | — | — | 列拿 `treeitem` / `row` / `option` / `gridcell`,整組一個停靠點 + 方向鍵(列上 roving tabindex 或容器 `aria-activedescendant`) | `TreeItem`(`row`,2026-09-25 起)、`TimePicker` 的欄、`DataTable` 的格、`Calendar` 的格 |

**窮盡**:第一層三分(去處 / 東西不成整體 / 東西成整體)× 列內容二分,而「成整體」那一枝的列內容不影響結論(角色已由第一層決定)。其餘枝「一串幾站」照 `keyboard-model-canonical.md`(預設每列一站;列名在「列上有小按鈕的一串」的清單收成一站,B9)。
**新元件若覺得自己不屬於任何一枝,那是第一層沒答清楚,不是需要新增分枝。**第一層答不出來時的正解是回去問「使用者對這一項**做**什麼」,不是去看別的元件怎麼寫。

### Prefix 垂直對齊:`items-start` + `h-[1lh]` wrapper(**永遠這樣**,不要做例外)

原則正本(含兩個例外、程式兩層寫法)= `element-anatomy.spec.md`「第一行中線」;本節只寫清單列的做法。

所有 row primitives 的 outer flex 用 **`items-start`** + prefix(icon / avatar / checkbox / indicator)包在 **`<ItemPrefix>`**(一行高格子 `line-slot shrink-0`,錨線 = label 一行)。這是**底層規則,不可跳過**。

```tsx
// ✅ 正確(TreeItem / SidebarMenuButton / MenuItem 都這樣)
<div className="flex items-start gap-2">
  <ItemPrefix>
    <Icon size={16} />  {/* 或 Avatar / Checkbox */}
  </ItemPrefix>
  <span className="min-w-0 flex-1 truncate">{label}</span>
</div>
```

**為什麼**:
- **單行 label**(`truncate` = `line-clamp-1`,絕大多數情境):prefix 透過一行高格子對齊第一行文字中線 → **視覺效果等同 `items-center`**,垂直置中完美
- **多行 label**(罕見但可能發生):prefix 仍然留在第一行,不隨文字下移

**禁止**:
- ❌ 用 `items-center` 取代 `items-start`——看似單行簡化,但多行時 prefix 會飄移,且**會讓你之後踩坑**時想不起「為什麼當初沒 follow pattern」
- ❌ 用 `items-start` 但不包 `h-[1lh]` wrapper——prefix 會對齊 label top 而非第一行 baseline,當 prefix 高度 ≠ 文字 line-height 時(例如 Avatar 24 vs text 18)視覺歪斜

**asChild 的 consumer 也必須遵守**:用 asChild 讓 SidebarMenuButton / TreeItem 接受自訂 children(例如塞 Avatar 而非 LucideIcon)時,consumer 的 prefix 一樣要在一行高格子裡,不能省略 —— 用 `<ItemAvatar>` / `<ItemIcon>`(內部已包,見下方「asChild pattern 的責任——用 helper 元件免除全部負擔」)或 `<ItemPrefix>`,不手刻 wrapper(2026-12-17 前本句要 consumer 自己包 `h-[1lh] shrink-0 flex items-center`,與下方禁止事項矛盾,BL-599 收成同一句)。

### 單行截斷 → tooltip(截斷才顯;2026-07-28)

Row label / description 的**單行截斷**(`truncate`,或 `line-clamp-1` 單行 clamp)必配「僅實際截斷時顯示」的 tooltip 補全——owner = `components/Tooltip/tooltip.spec.md`「何時用」的「截斷文字」條,引擎 SSOT = `patterns/element-anatomy/truncated-text.spec.md`(`useTruncated` + 永遠 wrap、`open` 控制)。`<ItemLabel>` 與 `<ItemContent>` 已內建(量測含 MenuItem 的 `line-clamp-1` className escape),Sidebar / DropdownMenu / SelectMenu / FileItem / DataTable 欄位面板等 row consumer 免自接;手刻 label span 的 consumer 要自己消費 `useTruncated`。

- **Hover-only**:trigger = label/description span 本身,不可聚焦、**不加 `tabIndex`**——Family 1 menu row 的 roving focus 在宿主 row 上,label 加 tab stop 會破壞 APG menu 鍵盤導航。先例:Tag 帶內建截斷 tooltip 渲染於 SelectMenu option 內(`select.tsx` renderLabel → `tag.tsx` open-controlled),menu 內無任何抑制(Tag 的 tooltip 抑制只存在於 closed-trigger 顯示 `pointer-events-none`,非 menu context)。鍵盤/SR 無損失:row 的 accessible name 本就含完整文字([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/menubar/menu-and-menubar-pattern.html#L60-L65))。
- **多行 clamp(≥2 行)排除**:`truncated-text.spec.md`「何時不用」(a) 明文排除多行;`descriptionClamp >= 2` / `descMaxLines >= 2` 不顯 tooltip(DS 尚無多行截斷↔補全 canonical,owner 決策前維持排除)——由「可視高度 ≈ 1 行」量測 gate 機械保證,非 prop 判斷(MenuItem clamp 走 className escape,量 DOM 才能全蓋)。

### 前綴比兩行字高:字對前綴置中

下方「24px 閾值對齊規則」管前綴不比兩行字高的列 —— 清單列的頭像照「Avatar 尺寸選擇」表選、沒用 `size` 換一欄時，表的第 ① 條保證頭像不超過兩行字高。**前綴比兩行字高**時改用本節：前綴高 > 名字一行 + 間距 + 說明一行(= 同檔「Avatar 尺寸選擇」的「兩行字高」,照這一列名字與說明實際的字級行高算)。例:ProfileCard 64px 頭像、FileItem rich 48px 縮圖、HoverCard repo 卡片範例 40px 圖示方塊(名字 body 一行 21 + 間距 2 + 說明 caption 一行 15.6 = 38.6)。

**三個邊界**(0.1.0-beta.168 BL-620):

- **說明可以不傳**(例:ProfileCard 的 subtitle):兩行字高照這一種列的名字與說明字級算,不看這次有沒有傳說明 —— 前綴比它高就歸本節;沒傳說明時文字欄只剩名字一行,同樣對前綴置中(minHeight = 前綴高)。
- **清單列用 `size` 換一欄**:換完的頭像比那一列的兩行字高(例:快速找 sm / md 的列換 lg = 40 > 35.8)也歸本節 —— `<ItemAvatar>` 自動做:同一列的 `<ItemContent>` 有說明時,文字欄 minHeight = 頭像直徑 + 置中,前綴與列尾的對齊盒 = max(兩行字高, 頭像直徑),列跟著頭像長高、頭像不溢進列的上下留白。換完沒超過的(閱讀 sm / md 換 lg = 44,等於兩行字高 44)照舊走 24px 閾值;沒有說明的列照「Avatar 尺寸選擇」的「同一份選單 / 名單只用一種頭像」跟著頭像長高、名字對頭像中間。
- **FileItem rich 有進度條那一態**:文字欄改兩端對齊(名字靠上、進度條靠下,`../../components/FileItem/file-item.spec.md`「Rich layout invariant」,2026-04-23 user 校準)—— 是本節的例外,不是 24px 閾值的例外;沒有進度條照本節置中。

(2026-12-17 前本節叫「Card header 大 prefix 對齊」:名字照用途取、條件寫「prefix 遠大於 text block」量不到,「大 prefix」在本檔別處又是「> 24px」的意思,已有兩處照名字誤讀成「卡片的標頭」(HoverCard 範例註解、`overlay-chrome-sizing.spec.md` HoverCard 那一格)。BL-608 改成條件 + 行為,新名字是 AI 照待辦建議取的;出處:user 2026-12-16(逐字)「「card header 模式」反而是這個詞用得感覺不夠精確吧」。)

**為什麼置中**：text block 比 prefix 矮時，若沿用列表行的 top-align（`h-[1lh]` 對第一行），文字會頂在 avatar 上緣、下方大片留白，視覺重心偏上失衡；垂直置中讓 text 與大 avatar 形成均衡的 identity pair。實作：

```tsx
<div className="flex items-start gap-3">
  <Avatar size={64} />
  <div className="flex flex-col justify-center min-w-0 flex-1" style={{ minHeight: 64 }}>
    <span>Name</span>
    <span>Subtitle</span>
  </div>
</div>
```

**規則**：text column 用 `justify-center` + `minHeight: prefix-size`。

| 情境 | 表現 |
|---|---|
| 短文字（< prefix 高度） | 文字垂直置中於 prefix 高度 |
| 長文字（> prefix 高度） | 文字自然撐高，`items-start` 讓 prefix 頂部對齊 |

適用場景：ProfileCard 頭像那一列、FileItem rich(有進度條那一態除外,見上方邊界)、HoverCard repo 卡片範例、清單列用 `size` 換欄後超過兩行字高的那一列、未來的個人頁頭像那一列 —— 判準只有上面那個高度條件，不看它在不在卡片裡、是不是標頭。
不適用：清單列（MenuItem / TreeItem / Sidebar）——頭像照「Avatar 尺寸選擇」表選(沒用 `size` 換欄,或換了沒超過)、不超過兩行字高，走 24px 閾值;DataTable 格子照 `../../components/DataTable/data-table.spec.md`「十一之一」對整列中線、列高由表決定(lg 的 40 頭像比格子的兩行字高 38.6 高一點,頭像中線仍 = 兩行字中線)。

---

## 垂直 padding 歸屬:row 集合不加 py,由外層容器負責

**Row 集合元件**(TreeView root、SidebarMenu ul、DropdownMenuGroup 內容)**自己不加垂直 padding**。上下呼吸空間**永遠由外層容器提供**:

| Row 集合 | 外層容器 | 容器 py |
|---|---|---|
| `SidebarMenu` | `SidebarGroup` | `py-2` |
| `TreeView`(在 sidebar 內) | `SidebarGroupContent`(父層 `SidebarGroup py-2`) | 繼承 `py-2` |
| `TreeView`(在 dropdown 浮層) | `DropdownMenuContent` | `py-2`(content 自帶) |
| `TreeView`(獨立使用,如 story demo) | consumer 自己的 wrapper div | **必須自己加** `py-2` |
| `MenuItem` 集合 | `MenuGroup` | `py-2` + `[&+&]:border-t` 自動分隔 |
| `DropdownMenuItem` 集合 | `DropdownMenuContent` | `py-2` |
| 浮層內文撤掉內距時的清單 | 清單外框自己 | `py-2`(`../overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」) |

### 為什麼

Row 集合是**內容(content)**,不是區段(region)。加 py 到 row 集合會在不同外層容器下「各加一層」導致雙重 padding,或「單獨使用時沒呼吸空間」貼邊。

(TreeView 先後兩次放錯 py 的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**同源 invariant(不只 row 集合)**:「一軸單一 spacing owner」也適用元件的**單一 margin**跨 composition boundary。2026-07-01:`TabsContent` 內建 `mt-[var(--layout-space-tight)]`(tab bar 下方間距),`tabsSlot` 模式把 tab bar 抬進 chrome header 後 TabsContent 留在 `DialogBody`(自帶 `pt-tight`)內 → header→content gap 兩個 owner 疊加 = 雙重 tight(「專案名稱」上方 md 24 / lg 32)。解法同上:chrome body 已擁有 gap,TabsContent 加 `mt-0` 轉移 ownership。詳 `components/Tabs/tabs.spec.md`「出現在 Dialog」段 + hook `check_tabs_content_chrome_body_double_gap.sh`。

### 實作規則

- 寫 row 集合元件(新 tree / menu / list)時,**root div 不加 py**
- 容器元件(group / section wrapper)**一定要加 `py-2`**
- Story demo 在 bordered container 展示 row 集合時,**wrapper 必須自己加 `py-2`**,否則 items 會貼邊
- 這條規則適用「所有 row 集合」,不只 TreeView——新增任何類似元件遵守

---

## Group auto-separation

**跨 Menu-like 元件統一設計語言**。SSOT 段落:`MenuGroup` / `DropdownMenuGroup` 等 row group primitives 共享此設計語言(右鍵選單 `ContextMenu` 直接用 `DropdownMenuGroup`,不另有 group 零件)。

### 設計語言

- **每個 group 上下各 8px padding**
- **相鄰 group 之間用 `border-divider` 分隔**
- **兩個 group 之間視覺 gap = 8(上 bottom)+ 8(下 top)= 16px + border**

Consumer 不需手動插 Separator——把同類 items 包進 Group,自動分隔。**訊息列也住在 group 裡**(沒有結果 / 載入中的 `MenuItem message` 由 `CommandEmpty` 用 `MenuGroup` 包起來,`components/Command/command.tsx#CommandEmpty`),所以 0 筆時的浮層邊界留白仍是同一份 8px,不另造。

### 兩種 CSS 實作(視覺等價,差別在 padding 住哪層)

| | **Pattern A**(Group 自帶 padding) | **Pattern B**(Container 提供邊界 padding) |
|---|---|---|
| 典型案例 | `MenuGroup`(menu-item.tsx) | `DropdownMenuGroup`(dropdown-menu.tsx) |
| 何時用 | 外層容器**無** `py-2`（例:`Command.List`;`CommandGroup` 的相鄰線用 `:not([hidden])` 兄弟選擇器,因 cmdk 把被搜尋濾掉的群組留在 DOM 加 `hidden`) | 外層容器**已有** `py-2`（例:`DropdownMenuContent`) |
| CSS | `py-2 [&+&]:border-t [&+&]:border-divider` | `[&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t [&+&]:border-divider` |
| 邊界 padding 來源 | Group 自己的 py-2 | Container 的 py-2 |
| Group 間 gap | 8 + 8 = 16 + border | 0 + 8 + 8 = 16 + border |

**視覺結果 100% 等價**——都是 Content 邊界 8px + 相鄰 group 間 16px + border。

### 為什麼不強制統一 CSS

不同外層容器(`Command.List` vs `DropdownMenuPrimitive.Content`)對 padding 的預期不同(Radix 的 Content 自帶 `py-2` 是為了鍵盤導覽 focus offset,移除會破壞行為)。**強行統一 CSS 會破壞外層 primitive 的預期**——所以允許兩種 Pattern,但**視覺結果必須等價**(16px gap + border)。

### 新增 group primitive 的檢查清單

建立新的 Menu-like group 元件(例 `CommandGroup` 擴充)時:

1. **確認外層容器有沒有 `py-2`**
   - 有 → 用 Pattern B(`[&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t [&+&]:border-divider`)
   - 沒有 → 用 Pattern A(`py-2 [&+&]:border-t [&+&]:border-divider`)
2. **視覺驗證**:兩個相鄰 group 之間 gap **必須** = 16px + border。不可多、不可少
3. **加 cross-reference 註解**:tsx 檔裡指向本 spec 段落,讓未來維護者知道這是跨元件 SSOT
4. **不創新 CSS**:只能從 Pattern A / B 二選一,不自己發明第三種公式

### 避免方式

新增 group primitive 時先檢查 MenuGroup 的視覺 gap,用同樣距離(曾寫成 8px gap 的歷史錯誤 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

---

## 連續 item 貼邊合法性(2026-04-22 canonical)

**核心原則**(user 明示):連續 item 之間是否需要 gap,取決於**該 item 的永久視覺層會不會在視覺上跟相鄰 item 相連**——不是所有 item 都需要 gap,也不是所有 item 都可以貼邊。**卡片列要不要有間距**(2026-11-17):user 問「卡片列的部分要看情況吧？卡片設計講求視覺對稱才有韻律，反而可能會很類似篩選條件那邊的條件排版」(問句),同日 r12 決策頁 AI 寫的卡片三種分法 user 回「都照你建議，你的理由合理」(對話紀錄 96d711a5-00d3-43ef-b37c-7309237e0e6c.jsonl:34266):各放一份獨立內容的卡片、元件裡的一串小卡(FileItem 見下方對照表)、同一題的選項卡(`../../components/AgentPanel/agent-decision-card.spec.md`「選項卡」)三種**都有間距、沒有一種貼齊** → 下方公式 1 不變;間距值只住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」第 3 題與各元件規格,本段不重述。

### 公式(3 條)

```
1. 同類 standalone card/pill(bg + radius + inset)list
   → 必 gap(防 card/pill 融合失去 identity)

2. 同類 permanent flush / permanent transparent list
   → 0 gap 合法;分隔靠 border-b / 底部 progress bar / connector line

3. 混合視覺語言 list(standalone card + flush-with-separator,或任兩類混用)
   → 必取最保守 gap(= max(各類最小 gap))
   原因:相鄰兩類的 affordance 會互相吸收 —— 分隔線型 item 的底線 / progress bar
         緊貼 card 型 item 的 bg 邊時,分隔線被 card 邊界吸收,變成「card 的一部分」
         而不是「獨立分隔 affordance」。必 gap 讓各類保留自己的視覺語言。
```

**關鍵定義**:
- **standalone card/pill**:item 有 **permanent** visible container(bg 色塊 或 邊框)+ radius + **不貼父容器邊**(max-w / inset 讓 item 明顯是獨立輪廓)
- **flush full-width**:item 貼父容器邊、無 per-item radius、bg 透明或繼承父層。分隔靠 border-b / progress bar / separator(分隔線型 affordance)
- **permanent transparent**:item 靜態完全透明,底色只在 hover / selected / focus state 出現(M3 Nav drawer idiom 的狀態底是圓的;本 DS 的列狀態底也不圓,見上方「Row primitives 必須共用的規格」無 rounded)

**為什麼 state 不獨立列規則**:state 視覺(hover / focus / active / selected)跟隨 permanent layer 分類,不獨立觸發。瞬時 state(hover/focus/active)單一 item 啟用不會創造相鄰衝突;selected 的連續 bg 在 permanent flush / transparent item 上是 **multi-select feature**(連續選取的列連成一塊,一眼看出選了哪一段),在 permanent standalone card 上依然必 gap(card identity 保留)。

### 世界級 benchmark(2026-04-22 掃 6 家)

<!-- @benchmark-unverified: 2026-11-18 複查,per M22 (d) —— 下表 6 家 × 4 欄仍沒有逐家一手來源(本次沒有逐格開檔查證),補來源前只當未驗證的觀察 -->
| DS | menu item | file/card list | table row | settings row |
|----|-----------|---------------|-----------|-------------|
| Polaris | flush + border-b,0 gap | ResourceList flush rows border-b;MediaCard standalone 才 card | IndexTable flush border-b 0 gap | Card.Section Divider 0 gap |
| Material M3 | flush 0 gap | Card `variant="outlined"` stack `gap 8–16dp` | DataTable flush border-b 0 gap | Nav drawer 有 radius 但 **permanent 透明 → 0 gap** |
| Atlassian | Menu flush 0 gap | `<Stack space="space.100">` 8px standalone cards | DynamicTable flush border-b 0 gap | Nav rounded 透明 bg 0 gap |
| Ant Design | default flush 0 gap | Upload picture-card **gap 8px**;text/picture flush 0 gap | Table flush border-b 0 gap | List bordered flush + divider 0 gap |
| Carbon | flush + 1px border-b 0 gap | FileUploaderItem flush 0 gap border-b | DataTable flush border-b 0 gap | Side-nav flush 0 gap |
| Apple HIG | N/A | Inset Grouped:**group radius / row permanent 透明 → 0 gap**;group 之間 gap | N/A | Settings Inset Grouped 同左 |

**規則**:default list row = flush 0 gap + separator;升級成 permanent standalone card stack 才需 gap。**關鍵反例**(M12 counter-example avoidance):有 radius 但 permanent 透明(radius 只在 hover / selected / focus 才看得到)的 item 仍 0 gap。證明「radius ≠ 必 gap」,真 trigger 是 **permanent standalone container**。

### 對照表

| Item 類型 | 永久視覺層 | gap | 依據 |
|-----------|-----------|-----|------|
| **MenuItem / Select / DropdownMenuItem / SidebarMenuButton / TreeItem** | permanent transparent(底色只在 state 出現,不圓) | **0 gap 合法** | state 稀疏不創造永久相連 |
| **SelectionItem**(Radio / Checkbox row) | permanent transparent(code 驗證 `flex items-start gap-2`,無 bg/border/radius) | **0 gap 合法** | 選中靠 control 視覺非 row bg |
| **DataTable row** | flush + border-b 分隔線 | **0 gap 合法** | border-b 分隔線型 affordance |
| **FileItem `surface=upload-manager`**(rich + compact;Type A upload manager) | flush 透明列(compact 另有底部 progress bar 分隔線);可點的列滑過時整列鋪到面板邊 | **0 gap 合法** | 同 DataTable;progress bar 分隔線型 affordance(原記 user 2026-04-22 確認;同日最接近的是 user 問句「2.因為progress bar符合1所定位的分割線型視覺？」(history 2026-04-22 21:03:07;同則結尾「基本上你的修補方向沒錯，就看跟我上列有沒有出入，沒出入就可以開工」是有條件的同意,AI 方案原文查不到)與「真正的不合法是非背景元素卻跟其他元素相鄰,應該是這樣吧？」〔UD-D18〕,都不是確認 —— 2026-12-19 改標 AI 推導,BL-269);列間 ink 距由兩列各自上下 `tight/2` 相加(`components/FileItem/file-item.spec.md`「List wrapper canonical」,2026-09-25 B12) |
| **FileItem rich `surface=form`**(card) | `border + bg-surface + rounded-md + inset` → **standalone card** | **必 gap ≥ 8px** | Card 邊框融合失去 identity |
| **FileItem compact + bg-secondary**(Type B form attachment 靜態) | `bg-secondary + rounded-md + inset` → **standalone pill** | **必 gap ≥ 4px** | bg 塊融合消失 item 邊界 |
| **StepItem / Timeline item** | permanent transparent item + connector line | **0 gap 合法** | connector 提供連接(分隔線型 affordance 的連接版) |

### 新 item 元件 checklist

建新 row/item 元件時,開 spec 必自問:

1. 本元件**永久**視覺是:(a) standalone card/pill(bg + radius + inset)/ (b) flush full-width / (c) 完全 transparent?
2. 若 (a) → spec 必明寫「list wrapper 必 gap ≥ Xpx」+ rationale —— 這題就是原 meta-patterns M16「訂 standalone card/pill 容器 canonical 必同步訂 multi-instance gap canonical」(2026-11-22 `@watch` 觀察期 0 筆新 bug,降成本題;原列與逐筆判定在 `ds-canonical/skills/knowledge-prune/references/meta-pattern-history.md`)。機械面:FileItem 清單外層由 hook `check_item_list_gap.sh` 寫入當下擋(值照 `../../components/FileItem/file-item.spec.md`「List wrapper canonical」);其他卡片列靠 design-system-audit dim 21
3. 若 (b)(c) → spec 寫「list wrapper 可 0 gap」+(b)列出 separator affordance 來源

### 反例

當初修正的三處 stories(compact pill 列 `gap-1`、rich card 列 `gap-2` 並移除外框)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### 邊界案例

- **多行 item(文字換行)**:不改變分類 — gap 判定只看永久視覺層,與 item 高度 / 行數無關
- **Selected 連續多 item**:見上「為什麼 state 不獨立列規則」— flush / transparent 的連續 selected bg 是 multi-select feature;standalone card 依然必 gap
- **Dark mode**:分隔 affordance(`border-divider` / bg token)走 semantic token 自動 adapt,分類與 gap 判定不變

### 跟 Group auto-separation 的關係

本規則處理**單一 group 內 item 之間**;「Group auto-separation」處理**相鄰 group 之間**(自帶 16px + border 分隔)。

---

## 結構:四個獨立 slot

所有 item layout 元件共用一個 4-slot 結構。對齊只有兩種:**屬於整列的(control、prefix、列尾)對前綴那條線;屬於某一行的(名字後面、行尾)對那一行**:

```
[control?] [prefix?] [content] [suffix?]
    ↑          ↑          ↑          ↑
  跟 prefix   24px     flex-1    三個位置
  同一條線    閾值     min-w-0   (名字後面 / 行尾 / 列尾)
```

| Slot | 用途 | 出現條件 | 對齊規則 |
|---|---|---|---|
| **control** | Selection 機制(Checkbox / RadioGroupItem) | 只有 SelectionItem 有 | 跟 prefix 同一條線(見「SelectionItem:Control 跟 Prefix 同高度」);沒有 prefix → 第一行 |
| **prefix** | 視覺輔助(icon / avatar / thumbnail) | 可選,在所有 item 元件 | 「24px 閾值對齊規則」 |
| **content** | label + 可選 description | 永遠存在 | 佔滿剩餘空間,`flex-1 min-w-0` |
| **suffix** | 字後面的東西(標籤、時間、計數、箭頭、操作) | 可選,在所有 item 元件 | 分三個位置,各有固定對齊 → `row-suffix.spec.md`「列後面的東西:三個位置」(唯一住處) |

**suffix 可以塞什麼**(放哪個位置、怎麼對齊 → `row-suffix.spec.md`「列後面的東西:三個位置」;本表只管種類與點擊語義):

| Suffix 類型 | 可塞? | 說明 |
|-----------|------|------|
| ✅ 唯讀 metadata | Tag / Badge / time / count / value text | 補充 label 資訊,不搶 row click target |
| ✅ 方向指示 | ChevronRight / ChevronDown | 純視覺提示,row 本身仍整列可點 |
| ✅ Inline Action(單一副動作) | `ItemInlineAction`(⋯ 刪除、＋ 加入) | 明確點擊靶子 ≤ 24px,不搶 row click:列的 click 略過落在它上面的點擊(`lib/pointer-press.ts` `pressLandedOnInner`);**不用 `stopPropagation`**(2026-12-04 BL-214:擋了冒泡,頁面上別的非 modal 浮層「點外面關閉」會失效) |
| ✅ **互動 control(Switch / Checkbox / Select)** | 開關、勾選框 ≤ 24;欄位高的下拉也可以,對齊見 `row-suffix.spec.md` | 要處理點擊語義,見下「互動 control 在 suffix」 |

### 互動 control 在 suffix(Switch / Checkbox / Select)

Menu item / dropdown item 的 suffix 是**可以**塞 Switch / Checkbox / Select 的——世界級 dropdown menu(macOS / Windows / VS Code 的 View menu、Notion 的 page options)普遍用 menu item + trailing toggle/checkmark 呈現「此項 on/off」。**條件**:必須遵守 item-anatomy 的對齊 + 點擊語義規則。 <!-- @benchmark-unverified -->

**視覺對齊**:它是整列的控制 → 放哪、對哪裡都照 `row-suffix.spec.md`「列後面的東西:三個位置」(一般是**列尾**:前綴與列尾都 ≤ 24px、或沒有說明 → 第一行;大前綴或大列尾 + 說明 → 兩行字中間那條線)。Switch(sm/md 20×40、lg 24×48)與 Checkbox(16 / 20)高度都 ≤ 24,放進列尾的對齊盒不撐高那一行,不需特殊邏輯。

**點擊語義**(關鍵):

MenuItem 承載 Switch 時,**整列 row 的 click = toggle 這個 control**(不是另外導覽的動作)。語義是「這整列 row = 一個 toggle 行為」,row 本身 label + 尾端 Switch 共同構成 toggle 介面。避開「row click 做 A、suffix click 做 B」的歧義,因為 A 跟 B 都是 toggle 同一個狀態。

```tsx
// ✅ Canonical:row click 與 suffix Switch 同步 toggle(row 可點擊、Switch 視覺反映狀態)
// (這是不在 DropdownMenu 裡的 MenuItem 容器的寫法;DropdownMenu 裡同一套語意由元件做好:<DropdownMenuCheckboxItem indicator="switch">,不要在 DropdownMenuItem 裡放 Switch —— dropdown-menu.spec.md「禁止事項」;外觀判準 checkbox.spec.md「選單裡」,2026-11-27 H41 取代同日 E24 (c)「一律勾選」)
// row = 唯一 ARIA owner:role="menuitemcheckbox" + aria-checked 讓 AT 感知 on/off
//(Switch aria-hidden 後,沒有這兩個屬性 toggle 狀態對 SR 完全隱形)
<MenuItem
  role="menuitemcheckbox"
  aria-checked={dark}
  endContent={<Switch checked={dark} tabIndex={-1} aria-hidden />}
  onClick={() => setDark(!dark)}
>
  Dark mode
</MenuItem>

// ❌ 錯:row 跟 Switch 各自獨立,兩個不同 action
<MenuItem onClick={() => navigate('/settings')}>
  Dark mode
  <Switch checked={dark} onCheckedChange={setDark} />  {/* Switch 有自己的 click,搶 row click */}
</MenuItem>
```

**Switch 實作細節**:放 suffix 時 Switch 應 `tabIndex={-1}` + `aria-hidden`(或去掉自己的 click handler),讓 **row 成為唯一互動靶子**、Switch 純視覺反映狀態。**同時 row 必須自己宣告可感知的 checked state**——`role="menuitemcheckbox"`(或 `"switch"`)+ `aria-checked`;Switch 被 aria-hidden 後,漏宣告 = toggle 狀態對 screen reader 完全隱形。Radix `DropdownMenuCheckboxItem` 就是這模式(checkmark 純視覺,整列 row 帶 role=menuitemcheckbox + aria-checked)。Switch 類比採用同樣規則。

**何時用 suffix Switch vs Field horizontal**:

| 情境 | 用 | 原因 |
|------|---|------|
| **DropdownMenu 內的 toggle 清單**(View menu / Display options / Page toolbar filter menu) | `DropdownMenuCheckboxItem`(`checked` + `onCheckedChange`):單獨一個設定加 `indicator="switch"`(列尾開關,即上方 Canonical 語意),一組裡挑幾個用預設勾選;不在 DropdownMenu 裡的 MenuItem 容器才自己用 `MenuItem` + suffix Switch(上方 Canonical 範例) | 最近的同目的規格勝出(M23(d)):`../../components/DropdownMenu/dropdown-menu.spec.md`「Item 類型」CheckboxItem 列與「禁止事項」(item 內不放 Switch);選哪個外觀只看 `../../components/Checkbox/checkbox.spec.md`「選單裡」(2026-11-27 user 定開關外觀,H41)。MenuItem 容器已在 overlay、整列 row 就是 click target,Switch 是狀態視覺 |
| **Settings page 的獨立 toggle row**(不在 overlay,是 page layout) | `<Switch label description>` | 見 `components/Switch/switch.spec.md`「對齊情境:Settings list vs Form edit」 |



**世界級對照**:macOS View menu「Show toolbar」+ ✓ / Figma View menu「Show layout grids」+ toggle / VS Code View menu「Toggle sidebar」+ ✓——都是 menu item + trailing toggle/check 的 canonical 應用。 <!-- @benchmark-unverified -->

**外層**:`flex items-start`——多行時 control / prefix / suffix 的 Y 不隨文字下移。

### Control 跟 prefix 是兩個不同的 slot

`control` 跟 `prefix` 不是同一件事,**可以同時存在**:

```
[checkbox] [avatar] [name + email]              ← Notion sharing modal
[checkbox] [icon]   [permission name]           ← Permission picker
[checkbox] [channel icon] [channel name]        ← Slack channel picker
```

`control` 是「selection 的機制」(必有,它是點擊靶子);`prefix` 是「視覺輔助」(可選,跟 label 內容相關)。兩者是不同的 slot,但**上下對同一條線**(規則與公式 → 「SelectionItem:Control 跟 Prefix 同高度」;2026-12-09 前本句寫「各自獨立對齊,不互相同步」,與那一節及 `selection-item.tsx` 的實作相反,照實作改正)。

---

## 列後面的東西 → `row-suffix.spec.md`(2026-12-12 抽出,獨立 SSOT)

列的字後面、行尾、列尾放什麼與怎麼對齊,住 `row-suffix.spec.md`(本檔不重述):「列後面的東西:三個位置」「列的右端後綴與內容的最小距離」「滑過才出現的列尾後綴:沒出現不佔位」「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」「列尾移除:要不要先確認」。

---

## 24px 閾值對齊規則(前綴那條線;control 與列尾跟著它)

**核心原則**:前綴的對齊容器高度由**自己內容物的大小**決定(下表)。同一列裡屬於整列的東西 —— control 與**列尾** —— 跟前綴對同一條線;**列尾自己裝了比 24px 高的東西**(欄位高的下拉、28 的角色鈕)也照下表「> 24px」兩列算,有說明就對文字塊中心、不論前綴多大(2026-12-12,BL-449;經過與原話在 `row-suffix.spec.md`「來由」)。屬於某一行的東西(名字後面、行尾)對自己那一行,不看本表。字後面的東西放哪、怎麼對齊 → `row-suffix.spec.md`「列後面的東西:三個位置」。

### 公式(prefix slot)

| 內容物高度 | 對齊容器 | 對齊目標 |
|---|---|---|
| ≤ 24px | `h-[1lh]` | 第一行 label 的垂直中心 |
| > 24px(+ 有 description) | `h-[calc(1lh + var(--item-gap-label-desc-<mode>[-lg]) + desc_1lh)]`,desc_1lh = 說明一行的行高(掃描式 caption × 1.3(lg 為 body × 1.3)、閱讀式 body × 1.5;同下方「Suffix block formula 的 `2px` 也 tokenize」段) | label + gap + description 文字塊的垂直中心 |
| > 24px(無 description) | `h-[1lh]` | 強制 inline(沒有文字塊可對齊) |

說明有兩行以上時,對齊容器仍只算到說明的第一行:前綴(與跟著它的 control、列尾)留在前兩行中間,不跟著整塊文字往下。

公式只有一份:`item-anatomy.tsx` 的 `PREFIX_BLOCK_FORMULA`;前綴、control、列尾都讀它,不另寫。

### 名字後面與行尾限 24px 高;列尾可以比 24 高

名字後面與行尾放的東西 ≤ 24px 高(文字、圖示、Tag、Badge、開關、24 的鈕):它們是一行高的盒子(24 的鈕溢出、不撐高那一行)。**列尾可以放比 24 高的東西**(欄位高的下拉、分享名單 28 的角色鈕):它跟前綴用同一條 24px 判準 —— 有說明 → 對 label + gap + description 第一行的中間(上表 > 24px 那一列的同一個盒子),沒有說明 → 第一行;列尾與行尾不同時出現(`row-suffix.spec.md`「一條限制」)。比 24 高、又不是整列操作的東西(縮圖、疊起來的 badge)**沒有位置可放**,屬 API 擴充 —— 先回本檔補規則再動零件。2026-12-12 前這段寫列尾也限 24(2026-12-09 AI 寫、5b220c4f3,未發布),與分享名單 28 的角色鈕衝突,BL-449 改成現在這樣。

外部對照:Material 3 List 一、二行的列 leading 與 trailing 都垂直置中(同一條線),三行的列才一起靠上([來源](https://github.com/androidx/androidx/blob/7c22902f7b511e1f475ee4389824090fe417cd75/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/ListItem.kt#L1193)、[來源](https://github.com/androidx/androidx/blob/7c22902f7b511e1f475ee4389824090fe417cd75/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/ListItem.kt#L1221))。

### Avatar 尺寸選擇

**用於 prefix slot;頭像尺寸只寫在這一節**(icon 尺寸 = `item-anatomy.tsx` 的 `ICON_SIZE`;其他規格只放指向)。

**一句話**:列有說明(名字 + 說明兩行)→ **大頭像**,大小看字的種類(上方「兩種閱讀模式」)× 列尺寸查下表;沒有說明 → **小頭像**,對齊第一行。`<ItemAvatar mode="block">` 自動查(讀同一列 `<ItemContent>` 的 `mode`),消費者要換大小用 `size` 換一欄查表(`size="lg"` = 照 lg 那一欄;下方「可以調的地方」)。

| | sm | md | lg |
|---|---|---|---|
| 小頭像(`AVATAR_SIZE.inline`;沒有說明) | 20 | 24 | 24 |
| 大頭像・快速找(`AVATAR_SIZE.block`) | 32 | 32 | 40 |
| 大頭像・閱讀(`AVATAR_SIZE.blockReading`) | 36 | 40 | 44 |

**大頭像怎麼來的**(兩條都要符合,取最大的 4 的倍數):① 不超過名字 + 說明兩行的行高加總(字高加總不一定等於字看起來的高度,所以往小取);② 標準密度下,上下兩列的頭像相隔 > 12(= 頭像到文字的距離:頭像之間比頭像到自己的字還近,就看不出哪個頭像配哪段字)。

| | 兩行字高 | 列高(標準密度) | ① ≤ | ② < 列高 − 12 | 取 |
|---|---|---|---|---|---|
| 快速找 sm / md | 35.8 | 45.6 / 49.6 | 35.8 | 33.6 / 37.6 | 32 / 32 |
| 快速找 lg | 41 | 56.2 | 41 | 44.2 | 40 |
| 閱讀 sm / md | 44 | 51 / 55 | 44 | 39 / 43 | 36 / 40 |
| 閱讀 lg | 47 | 59 | 47 | 47 | 44 |

兩行字高 = 名字一行 + 2 + 說明一行(字級與行高見「兩種閱讀模式」);列高 = 欄位高(sm 28 / md 32 / lg 36)+ 2 + 說明一行(下方「列的上下留白」的公式)。機械:`scripts/tools/token-twin-invariant.mjs` 從字級、間距、欄位高這幾組設定值重算這張表,跟 `AVATAR_SIZE` 對不上就紅。

- **同一份選單 / 名單只用一種頭像**:任一列有說明 → 每一列都用大頭像(沒有說明的那幾列也是)—— 混著用,每一列文字的起點會左右錯開。DropdownMenu / Command 裡的 MenuItem、CheckboxGroup / RadioGroup 裡帶頭像的勾選 / 單選列自動做到(`RowAvatarScope`;沒有說明的那幾列跟著頭像長高、名字(與勾選框 / 圓圈)對頭像中間);以零件自組的清單,每一列都寫 `mode="block"`,沒有說明的那幾列一樣跟著頭像長高、名字對頭像中間(`ItemAvatar` 在列上設最矮高度,同 MenuItem;下方「列的上下留白」),不用手寫數字。
- **跟著 size 走的對齊**:> 24px 而且有說明 → 對齊「名字 + 說明」文字塊的中間(上方「24px 閾值對齊規則」);≤ 24px 或沒有說明 → 對齊第一行。消費者自己指定小頭像配說明也合法,那時頭像對齊第一行。
- **哪些地方照這張表**:MenuItem 的 `avatar`(AvatarData 沒有 size 欄位,自動選;`menu-item.spec.md`「startIcon vs avatar」)、Checkbox / Radio 選項的 `avatar`(照 `readingMode`,預設閱讀那一列)、以零件自組的列(`<ItemAvatar>`)、DataTable 格子(`DataTableCellContent avatar`:大小頭像跟整張表的對齊走 —— 置中用大頭像(快速找那一列)、靠上用小頭像,不看有沒有說明,見 `../../components/DataTable/data-table.spec.md`「十一之一」)。
- **出處**:user 2026-12-10(逐字)「第三題，我總覺得好像要一律往小的選，因為字高加總不一定等於字的視覺總高？你認為呢」→「可以照你建議」;「此外上面頭像尺寸的規則我覺得視覺上看起來可以接受，但是否有意想不到的副作用或是不一致？因為目前感覺頭像的規則偏複雜，你研究一下」;「建議不要混著用吧？？文字左邊起點對不起來不就會變得亂七八糟？」;「所以頭像規則就會變成根據右側內容會有一翻兩瞪眼的尺寸建議的意思？消費者仍然可以調整？若是的話，確保規則乾淨整齊且SSOT且有邏輯且合理且符合我們一致的設計語言就照你建議」。① ② 兩條與「取 4 的倍數」是 AI 擬的【AI 推導 2026-12-10,user 照建議】。2026-12-10 前是「consumer 依視覺重量意圖」在兩組預設裡自選、MenuItem 逐列判斷;快速找那一列的值不變(32 / 32 / 40),閱讀那一列是新的。

**列裡怎麼放頭像和圖示**(Sidebar / SelectMenu / TreeView / Combobox / Menu 這些清單元件裡面,以及以零件自組的列):用 `<ItemAvatar>` / `<ItemIcon>`,**不要** `import { AVATAR_SIZE }` 自己查表,更不要硬寫 `<Avatar size={N} />`(列元素裡直接寫 `<Avatar` 的固定寫法由 `check_sidebar_avatar_canonical.sh` r3 擋,範例與使用端都查;其餘要看情境的由 `/product-ui-audit` 判)。標頭列(chrome header)不是清單的列:頭像固定 24(`header-canonical.spec.md` 4.5「Chrome header avatar SSOT」)。

```tsx
import { ItemAvatar, ItemContent, ItemIcon } from "@/design-system/patterns/element-anatomy/item-anatomy"

// 沒有說明 → 小頭像,對齊第一行
<ItemAvatar alt="Alan" color="blue" />
<ItemContent label="Alan Chen" />

// 有說明 → 大頭像;字的種類看 ItemContent 的 mode(這裡快速找 → 查表 32 / 32 / 40)
<ItemAvatar mode="block" alt="Alan" color="blue" />
<ItemContent mode="scanning" label="Alan Chen" labelClassName="font-medium" description="設計主管 · alan@acme.com" />

// 換一欄查表(可以調的地方:頭像):照 lg 那一欄,快速找 → 40
<ItemAvatar mode="block" size="lg" alt="Alan" />

// icon → ItemIcon 自動查 ICON_SIZE
<ItemIcon icon={Folder} />
```

`<ItemAvatar>` 讀這一列的尺寸(清單元件會往下傳 `RowSizeContext`;沒有就是 md)、查上表,外面自動包一層 `ItemPrefix`(`mode="block"` 包 `<ItemPrefix align="block">`:同一列的 `<ItemContent>` 有說明時,這一層的高度改用上方公式,頭像才對齊文字塊中間)。消費者不用寫尺寸數字,也不用自己包外層。

### ❌ 為什麼不能硬寫 `size={24}`

硬寫會造成兩種漂移,兩種都是**真實發生過的 bug**:

1. **跨 size 漂移**:寫死 24 僅與 md 規格相符;sm 應為 20、lg 為 24,硬寫讓 sm 渲染出 24(比規格大 4px),Row size 變體 story 三欄並排時 sm 欄的 avatar 尺寸違反 canonical。
2. **跨 consumer 漂移**:每個 asChild consumer 各自硬寫,未來改 inline sm 從 20→18 就要全域搜改,漏一個就漂移。

**這條規則跟 `ICON_SIZE` 的程式化邏輯一致**——icon / avatar / inline action hover bg 都從 `item-layout` module 單一來源 import,row primitive 的任何尺寸常數永遠不在 consumer 側重新定義。

### Token: `--item-px`(2026-09-17 codify)

**Local token family(`--item-*` prefix)**,row primitive 的**水平內距**。**預設 `var(--field-px)`(12px)**。

**為什麼預設取自 `--field-px`**:選單的選項與欄位裡的值落在同一條 content gutter 上 —— 欄位值在
`trigger 左緣 + 1px 邊框 + 12px` = 13px,選單列在 `popover 左緣 + 1px 邊框 + 12px` = 13px,
而選單不比欄位寬時貼齊 trigger 左緣(`tokens/elevation/elevation.spec.md`「擺放」第 2 條)。
(收斂前兩個字面值各自獨立的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。)角色與 `--table-cell-px: var(--field-px)`
完全相同(同一個 commit 建的先例,註解原文「form / cell 同 12px content gutter SSOT」)。

**為什麼不讓 row 直接吃 `--field-px`**:同一個浮層可能同時有欄位控件與列 ——
`components/DataTable/data-table-column-visibility-panel.tsx#DataTableColumnVisibilityPanel` 的搜尋框(12px)與它的列(`components/SortableList/sortable-list.tsx#SortableListItem`,16px;`SortableList` 在清單容器設 `--item-px`)
就是並存的。直接吃會變成「調列就把欄位一起拉走」。獨立 named token 才表達得出來。

**客製方式**:在**清單容器**設一次,整棵子樹的 row 一起換 ——
List-as-region 用 `Command` 的 **`gutter="surface"`**(= 在 Command 根寫 `--item-px: var(--layout-space-loose)`,見 `../overlay-surface/overlay-surface.spec.md`);
預設 / `gutter="field"` = `--field-px`。2026-11-15 起改走元件參數(決策頁 r9「照既有原則直接做」:清單列的左右內距改成元件參數 =
「要設定的值走元件參數」4甲;那一項 user 沒有逐字選,屬預選、user 未提出異議),之前 consumer 要自己寫 inline style。
這顆變數本身仍由 DS 內部寫(`token-registry.json` 的分類維持產品只讀 —— audit-r7 P13 建議的「加參數、分類表維持 read」那一條);
產品要換列的內距走 `gutter`,不直接寫變數。
**禁止寫在單列的 `className`**:`CommandItem` 等兩層結構會讓它落在外層 wrapper 與本層相加
(2026-09-17 實測 16+12=28px,標題 17px / 勾選框 29px)。機械閘 `scripts/gates/browser/overlay-list-as-region-invariant.mjs`。

| Token | 預設 | 消費者 |
|---|---|---|
| `--item-px` | `var(--field-px)`(12px) | `menuItemVariants`(`components/Menu/menu-item.tsx`)、`treeItemVariants` 的 `menu` indent 檔位(`components/TreeView/tree-view.tsx`)、**選單底部的 `SurfaceFooter`**(`components/SelectMenu/select-menu.tsx`;為了讓 footer 的按鈕左緣跟列前緣同一條線 —— 判準在 `../overlay-surface/overlay-surface.spec.md`「要對齊誰」,機械閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`)|

**不在此範圍**:Button / Chip / SegmentedControl 的水平內距跟著 **role** 走
(`components/Button/button.spec.md`「padding 跟著 role」),與 content gutter 是不同概念,維持各自的值。

### Token: `--item-icon-size` / `--item-avatar-size`(2026-05-22 codify)

**Local token family(per `--item-*` prefix 既有 family,e.g., `--item-prefix-slot` / `--item-gap-label-desc-<mode>[-lg]`)**。這兩顆照 `../../tokens/token-system.spec.md`「命名」的定義是**元件內變數**、不是登記在分類表的 token(與 Sidebar 的 `--sidebar-rail-icon-slot` 同一類:只由 SidebarProvider 在自己的外層元素上設值、只有 Sidebar 讀,不在 `:root` 宣告,`../../tokens/token-registry.json` 沒有這兩顆);本段標題沿用 2026-05-22 的叫法(2026-11-13 AI 查證後補的指向)。

由 row primitive(目前 SidebarProvider)透過 inline style 注入,**JS const → CSS var mirror**:

| Token | JS const source | sm | md | lg |
|---|---|---|---|---|
| `--item-icon-size` | `ICON_SIZE[size]` | 16 | 16 | 20 |
| `--item-avatar-size` | `AVATAR_SIZE.inline[size]` | 20 | 24 | 24 |

**Consumer**:SidebarMenuButton collapsed pl 公式(`(sidebar-width-icon - --item-{icon,avatar}-size) / 2`),讓所有 prefix center 鎖回 rail center = GlobalHeader toggle geometry。Future row primitive(SelectMenu / DropdownMenu / TreeView)如需同 cascade 可消費同 token。

**Sync invariant**:CSS var 必鏡像 JS const。SidebarProvider re-render → CSS var 更新 → consumer formula 自動 cascade。

**uniformPrefix mixing override**:當 `:has([data-prefix-type=icon]):has([data-prefix-type=avatar])` 觸發,`--item-icon-size` 被 cascade override 成 `var(--item-mixed-prefix-slot)`(24),因 ItemPrefix wrapper 被撐到 slot 寬,effective prefix width = slot 非 icon glyph。用 Tailwind `!` important 修飾子蓋過 inline style specificity。

### asChild pattern 的責任——用 helper 元件免除全部負擔

普通 consumer(`<SidebarMenuButton startIcon={X}>{label}</SidebarMenuButton>`)不處理 prefix——元件內部自己渲染。

`asChild` pattern(Radix Slot)要求 consumer 自己組 children。**過去這代表 consumer 要處理全部尺寸查表**——發生過的 bug 即上方「為什麼不能硬寫 `size={24}`」第 1 條。

**現在透過 `<ItemAvatar>` / `<ItemIcon>` helper,asChild consumer 零尺寸責任**:

```tsx
// ✅ 正確:helper 從 RowSizeContext 自動拿 size
<SidebarMenuButton asChild>
  <button type="button">
    <ItemAvatar alt="Alan Chen" color="blue" />
    <ItemLabel>Alan Chen</ItemLabel>
  </button>
</SidebarMenuButton>

// ❌ 錯誤:手動 Avatar + 硬寫 size,sm 欄會顯示錯誤尺寸
<SidebarMenuButton asChild>
  <button type="button">
    <span className="h-[1lh] shrink-0 flex items-center">
      <Avatar size={24} alt="Alan Chen" color="blue" />
    </span>
    <span data-sidebar="menu-label">Alan Chen</span>
  </button>
</SidebarMenuButton>
```

**Row primitive 實作者的責任**:元件內部必須用 `<RowSizeProvider value={size}>` 包裹整個子樹(包含 Slot children 的路徑),確保 descendant helper 能讀到 context。`SidebarProvider` 已內建這個——其他 row primitive 新增 asChild 支援時必須跟進。

**禁止事項**(違反的話 review 會擋):
- ❌ asChild consumer 裡出現 `<Avatar size={N} />`(用 `<ItemAvatar>`)
- ❌ asChild consumer 裡出現 `<Icon size={N} />`(用 `<ItemIcon>`)
- ❌ asChild consumer 裡出現 `import { AVATAR_SIZE, ICON_SIZE }` 手動查表(helper 已封裝)
- ❌ asChild consumer 裡手刻 `h-[1lh] shrink-0 flex items-center` 或 `line-slot shrink-0` wrapper(helper 內部已包)

Avatar 元件自身的規格(icon 模式、fallback、內部 icon 尺寸)見 `Avatar/avatar.spec.md`。

### Prefix 類型對齊:作用域是「同一 group 內」,不是整個元件

Label x 位置受 prefix 尺寸影響(icon 16 vs avatar 24,差 8px)。**對齊只在同一 group 內的多個 items 之間成立**——跨 group 本來就不該強求,每個 group 的 prefix 反映自己的語意重量。

| 情境 | 對齊要求 | 理由 |
|---|---|---|
| **同 group 多 items** | Prefix 類型必須一致(全 icon 或全 avatar) | 多個 label 需要共享 scan alignment；混用 prefix 類型會產生不一致的 label 起點 |
| **同 group 單一 item** | **無對齊負擔**,用 prefix 自然尺寸 | 沒有相鄰 label 可參照,縮小 prefix 只是為了對齊一個不存在的東西 |
| **跨 group** | **永不強求對齊** | 不同 group 的語意本來就不同(主導覽 icon / user identity avatar / thumbnail list),各自反映視覺重量 |

**範例**:Sidebar footer 只有一個 user row(Alan Chen)→ 用 inline avatar 24px 的自然預設,不需要縮成 16px 去對齊上方 main nav 的 icon。Main nav 和 footer 是不同 group,本來就該各自獨立。

**業界 convention**:Apple HIG list section、Material 3 list、Atlassian DSP 全部採用「section-scoped consistency」——同一 section 內 leading element 類型一致,跨 section 變化是正常的。沒有任何世界級系統要求整個 sidebar / menu 所有 prefix 強迫同尺寸。 <!-- @benchmark-unverified -->

❌ **錯誤示範**:為了讓 footer avatar 跟 main nav icon 齊左,把 avatar 從 24 改成 16——這是用錯誤方向修了一個根本不存在的問題,且違反 Avatar 尺寸公式。

### Uniform prefix slot

**Row-primitive 全域對齊(opt-in)**。機制:CSS `:has()` selector 在 row-primitive **頂層容器**(`<SidebarProvider uniformPrefix>` / 未來其他 row primitive 的 root)偵測**自己的列**(Sidebar = `SidebarMenuButton`,`data-sidebar="menu-button"`)裡同時存在 `data-prefix-type="icon"` 和 `"avatar"` 後代(由 `<ItemIcon>` / `<ItemAvatar>` 自動標記)時,對自己的每一列套用固定 prefix 槽——跨 menu / 跨 group 所有 label x 統一對齊。同一個容器裡別的 row primitive(例:放在 Sidebar 裡的 `TreeView`,列幾何照 `../../components/TreeView/tree-view.spec.md`「Indent」)與主內容區**不偵測、也不繼承**這個槽(BL-616)。

**世界級兩派,我們把 A 設為預設、B 提供 opt-in**:

| School | 代表 | 行為 | 我們的預設? |
|---|---|---|---|
| A | Slack / VS Code Explorer / Discord | Per-section 獨立 prefix 寬度 | **✅ 預設** |
| B | Notion / Linear / Atlassian Confluence | 全域對齊 | 🟡 Opt-in via `uniformPrefix` | <!-- @benchmark-unverified -->

兩派都是世界級慣例,沒有絕對對錯。**選 A 作為預設的理由**:

1. **Explicit > implicit**:auto-detect 是 CSS `:has()` 魔法,consumer 沒主動要求就在背後動排版,違反「程式行為應該從 source code 一眼看出」原則
2. **保留分組視覺語意**:不同 group / menu 在概念上代表不同層級,獨立的視覺節奏是 sectioning 的訊號
3. **Opt-in 成本極低**:想要跨 group 全域對齊 prefix 的 consumer,加 `uniformPrefix` 一個字就好

**Auto-detect 開啟後零成本**:CSS `:has()` 在不混用時完全 no-op,單一 prefix 類型的 sidebar 行為跟以前完全一樣。所以 opt-in 的代價只是「打那個 prop」,沒有 runtime perf 成本。

### 機制細節

- `<ItemIcon>` 渲染的 `<ItemPrefix>` 自動帶 `data-prefix-type="icon"`
- `<ItemAvatar>` 渲染的 `<ItemPrefix>` 自動帶 `data-prefix-type="avatar"`
- Row-primitive 頂層容器(`SidebarProvider` 的 wrapper div)**只在 `uniformPrefix={true}`(opt-in,預設 `false`)時**於 inline style 注入 `--item-mixed-prefix-slot` 候選值(= `AVATAR_SIZE.inline[size]`,20/24/24 @ sm/md/lg;`sidebar.tsx` wrapperStyle 三元式,不 opt-in 完全不注入)
- 同一個 wrapper 用 Tailwind variant `has-[[data-sidebar=menu-button]_[data-prefix-type=icon]]:has-[[data-sidebar=menu-button]_[data-prefix-type=avatar]]:[&_[data-sidebar=menu-button]]:[--item-prefix-slot:var(--item-mixed-prefix-slot)]` 條件化把候選值賦給**每一顆選單列**的 `--item-prefix-slot`(寫在選單列上、不寫在 wrapper 上,所以 wrapper 底下的 TreeView 與主內容區繼承不到)
- `<ItemPrefix>` 讀取 `--item-prefix-slot`(預設 `auto`,有值則套槽 + center),自動套用
- **`--item-prefix-slot` 是跨元件的設定點**,登記在分類表 `../../tokens/token-registry.json`(本 pattern 的值,產品不直接寫名字,要設定就呼叫公開 helper `getUniformPrefixSlotStyle`)。寫它的有兩處:公開 helper(頭像槽 20 / 24 / 24)、SidebarProvider 混排時的 `:has()`(`../../components/DataTable/data-table-column-visibility-panel.tsx` 原本固定寫 16px = 拖曳把手 / 鎖頭的寬;0.1.0-beta.160 起它的列改用 `SortableListItem`,把手與鎖頭都是 16px,前綴槽 `auto` 就是 16,不再寫)。候選值變數 `--item-mixed-prefix-slot` 是本規格的合約變數、只有注入它的那一層讀,不登記;用本 pattern 的開頭(`../../tokens/token-system.spec.md`「命名」)。(2026-11-15 前未登記與改名的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**單一類型時**:沒有任何一個後代有 `data-prefix-type=avatar`(或反過來),`:has()` 不命中,`--item-prefix-slot` 維持 `auto`,prefix 縮到自然寬度。**完全沒有 ghost spacing**。

### Per-row-primitive override(不提供,YAGNI)

`uniformPrefix` 只存在於 `<SidebarProvider>`(全域 opt-in,預設 `false`);`SidebarMenu` **沒有** per-menu 覆寫 prop——曾設計過三層級組合,但零真實 caller,依 YAGNI 撤除(見 `sidebar.tsx` SidebarMenu 註解 + `sidebar.spec.md`「Sidebar 全域 prefix 對齊」段)。未來若出現「全域對齊但單一 menu 不對齊」的具體 use case,再由該 use case 推導正確 API,不預先猜想。

### 其他 row primitive 怎麼接

要對齊 Notion 模式,在 row primitive 的頂層 wrapper(例如 `<TreeView>` 的 root)加: <!-- @benchmark-unverified -->

```tsx
const slotStyle = getUniformPrefixSlotStyle(size)
<div
  style={{ "--item-mixed-prefix-slot": slotStyle["--item-prefix-slot"], ...style }}
  className="has-[[data-自己的列]_[data-prefix-type=icon]]:has-[[data-自己的列]_[data-prefix-type=avatar]]:[&_[data-自己的列]]:[--item-prefix-slot:var(--item-mixed-prefix-slot)]"
>
  {children}
</div>
```

`<ItemIcon>` / `<ItemAvatar>` 已自動標記 `data-prefix-type`,row primitive 實作者不用處理。

**禁止**:

- ❌ 在 row primitive 的某個中層元件再做一次 `:has()` 偵測——應該由頂層容器一次處理,中層不該重複 logic

## SelectionItem:Control 跟 Prefix 同高度(不歪斜)

`SelectionItem` 永遠有 **control** slot(checkbox / radio)。當 prefix(icon / avatar)也存在時,**兩者必須在同一條 baseline**——否則視覺歪斜。

> **何時用 SelectionItem(vs 裸 RadioGroup / Checkbox group)**:SSOT → `components/SelectionControl/selection-item.spec.md`「何時用」;本節只 own control + prefix 對齊規則。

### 規則:control 跟著 prefix 的對齊走

| prefix 模式 | Control 對齊 | Prefix 對齊 | 結果 |
|---|---|---|---|
| **inline**(icon / 小 avatar,≤24px) | `h-[1lh]` | `h-[1lh]` | 兩者都在 label 第一行 |
| **block**(大 avatar >24px + 有 desc) | **`h-[block calc]`** | `h-[block calc]` | 兩者都在 text block center |

```
Inline 模式:

[✓][avatar 24] Alice Chen
               Design lead

Block 模式:

         ┌──────┐
  [✓]    │  A   │  Alice Chen
         │ 32px │  Design lead
         └──────┘
```

Block 模式時 checkbox 不在 label 第一行——它跟 avatar 在同一高度(text block center)。這沒問題,因為 form picker 整列可點擊,checkbox 的位置不影響操作;checkbox 跟 avatar 構成「selection + identity」的視覺單元,應該同高。

### 為什麼不是「checkbox 固定在 label 第一行、avatar 自由 block」?

那樣會歪斜:

```
❌ 歪斜:checkbox 跟 avatar 在不同高度

[✓] ──── label 第一行
              ┌──────┐
              │avatar│  Alice Chen
              │  32  │  Design lead
              └──────┘
```

業界零個成功案例。只要左側有兩個元素(control + prefix),它們必須在同一條 baseline 上。


所以:兩者必須同一條線 —— 都對第一行,或都對兩行中間。**我們的 SelectionItem 兩個都支援**:左 checkbox + block 時,checkbox 跟 avatar 同步下移到 text block center,不歪斜。

---

## 兩種閱讀模式

**判準只有一條:看說明那一行。** 說明是用來認出這一列的短資料(職稱、信箱、編號、檔案大小、到期日)→ **快速找**(`mode="scanning"`);說明是要讀完的句子(訊息預覽、通知內容、選項的解釋)→ **閱讀**(`mode="reading"`)。不看列放在哪裡、也不看是哪個元件 —— 選單、頁面、對話框都照這一條。自己帶字的元件只是給了預設:MenuItem(含 DropdownMenu / Command 的選項)預設快速找、Checkbox / Radio 的選項預設閱讀(各是那種列最常見的說明);**預設不符合這一列的說明時,自己指定**(這些元件的 `readingMode`)。以零件自組的列由 `<ItemContent mode>` 照這一條選。

| | 快速找(掃描) | 閱讀 |
|---|---|---|
| **說明那一行** | 認出這一列用的短資料 | 要讀完的句子 |
| **例** | 選單選項、成員名單(整頁或對話框都是)、檔案列、表格格子裡的人 | 對話列表、通知、設定列與表單選項的說明 |
| **名字行高**(外層的列給,`ItemContent` 不設;表格格子不吃這一列,= 表格那一列的第一行行高,`../../components/DataTable/data-table.spec.md`「十一之一」) | `leading-compact` (1.3) | 預設 (1.5) |
| **說明字級** | 降一級(14→12、16→14) | 最小 14(14→14、16→14) |
| **說明顏色** | `fg-secondary` | 同左 |
| **名字 ↔ 說明** | 2px,`--item-gap-label-desc-<mode>[-lg]`(SSOT 見下) | 同左 |
| **名字粗細** | 見下方「名字粗細」 | 同左 |

- **現有用法回跑**(2026-12-10):MenuItem / DropdownMenuItem(說明一行短資料)= 快速找 ✓;FileItem(檔名 + 大小 / 狀態)= 快速找 ✓;DataTable 格子裡的人(名字 + 信箱)= 快速找 ✓(`DataTableCellContent` 用 `ItemContent mode="scanning"` 畫;名字行高跟表格那一列、寬鬆尺寸的表說明維持 12px,兩處都寫在 `../../components/DataTable/data-table.spec.md`「十一之一」,BL-409);Checkbox / Radio / Switch(選項的解釋)= 閱讀 ✓;勾選列挑人、說明是「職稱 · 團隊」(`SelectionControl`「前綴頭像」)= 快速找 → 指定 `readingMode="scanning"` ✓;分享名單的角色選單只列角色名(檢視者 / 編輯者),權限的解釋句不放進選單 ✓;Notice / Alert / Toast(通知句)= 閱讀 ✓。卡片與面板的標頭(ProfileCard 名片標頭、詳情面板的標題 + 編號)不是清單裡的列,字級照各自的規格(例 `../../components/ProfileCard/profile-card.spec.md`),不套這一條。
- **出處**:user 對成員名單(逐字)2026-12-09「然後這邊好像也不需要閱讀很久？可能就是快速找人？」、2026-12-10「再來是，成員清單，我目前沒有想到整頁式要用閱讀的情境，感覺都還是以快速查找為主？」;對「閱讀 / 快速找改單一判準」這一題 2026-12-09 回「要我決定的照你建議」。判準的句子(看說明那一行)是 AI 擬的【AI 推導 2026-12-09,user 照建議】;2026-12-10 前的版本另有一把「場景」的尺(選單 = 掃描、頁面 / 對話框 = 閱讀),跟這一條會打架(對話框裡的成員名單),已拿掉。

### 名字粗細

**一條:名單裡的名字 medium,其餘一般;同一份清單每一列一樣。** 名單名字 medium 是 user 2026-12-10 提的方向(逐字,問句)「選單之外的名字粗細感覺可以按照成員列表那樣？」;「其餘一般、同一份清單每一列一樣」與下表表格兩種格的切法是 AI 推導,user 2026-12-12 在決策頁第二份對 BL-453(表格兩種格,甲 = 維持)回「三題可以都照你建議」【AI 建議、user 採納;BL-453 的建議句把「名單名字 medium、設定列 / 選單 / 選項一般」與表格兩種格一起列出】。

| 列上的字 | 粗細 | 例 |
|---|---|---|
| 名單裡的名字:這一列代表的人、檔案、專案 | `font-medium`(`<ItemContent labelClassName="font-medium">`) | 成員名單、分享名單、對話列表與通知列表的人名;表格裡一列就是一個人 / 一個檔案的那一格(成員表的成員、影片庫的影片,`DataTableCellContent` 的第一行包 `font-medium`)。表格格子裡的人只是這一列的某個屬性(議題清單的「指派人」,這一列是議題)不是名單裡的名字 → 一般 |
| 設定列:不論列尾是開關、前往箭頭,還是整列點了進下一頁 | 一般 | 設定頁的「電子郵件通知 ›」「推送通知」+ 開關 |
| 選項:選單選項;勾選 / 圓圈 / 開關後面的字(就算寫的是人名,也是一個選項) | 一般 | DropdownMenu / Command 的選項、Checkbox / Radio / Switch 的選項、勾選列挑人 |
| FileItem 的檔名 | 一般(照舊;用 FileItem 做的檔案清單整份都是 FileItem,不會跟上面第一列混在同一份) | user 2026-12-09「File item 照舊不變」 |

**一列一筆紀錄的標題不在本節範圍**:任務、訊息、簽核單這類一列一筆紀錄的標題,維持現行的一般字重,產品需要時自己加粗。出處:user 2026-12-20 對 BL-761 提案(逐字)「可以，BL-761 照這樣結案」;提案原句(逐字)「任務、訊息、簽核單這類一列一筆紀錄的標題，維持現行的一般字重，產品需要時自己加粗。」

**同一份清單每一列都一樣**:不看那一列有沒有說明,也不看列尾是什麼。

- **出處**:user 2026-12-10(逐字,問句)「選單之外的名字粗細感覺可以按照成員列表那樣？」。協調者 2026-12-10 的解讀:選單以外的名單(人 / 檔案 / 專案這類「名字」)名字一律 medium,同一份清單不論那一列有沒有說明都一樣;選單選項、表單選項(勾選 / 圓圈 / 開關後面的選項文字)一律一般。協調者 2026-12-10(規格核對再驗)再定:設定列不論列尾是開關、箭頭還是點進下一頁,一律算「選項」、一般 —— 前一版把「設定項目」算名字(medium)、開關後面的字算選項(一般),同一份設定清單會一粗一細,已拿掉。「勾選列挑人算選項」是實作者照這條往下分的【AI 推導 2026-12-10】。表格的兩種格(一列就是一個人 / 一個檔案的那一格 medium;人只是這一列某個屬性的那一格一般)是 BL-409 實作者照第一列「這一列代表的人、檔案、專案」往下分的【AI 推導 2026-12-10;user 2026-12-12 對 BL-453 甲「三題可以都照你建議」採納】。2026-12-10 更早的版本用「有沒有說明」「清單裡有沒有混表單選項」決定粗細,同樣會一粗一細,已拿掉。
- **外部對照**(2026-12-10 讀,一手):選單外兩行列的名字加重 —— Shopify Polaris ResourceList 範例名字 `fontWeight="bold"`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/pages/examples/resource-list-default.tsx#L41-L43>)、GitHub Primer ActionList 有說明時名字 semibold(<https://github.com/primer/react/blob/b2b9b1cb1193958f790ea5bb6dfaf157ed77d6ac/packages/react/src/ActionList/ActionList.module.css#L649-L656>);不加重 —— Fluent Persona(<https://github.com/microsoft/fluentui/blob/c7502a4a5ce11e7c0c8b924f443b4fcdabf1c7b0/packages/react-components/react-persona/library/src/components/Persona/usePersonaStyles.styles.ts#L219-L222>)、Ant Design List 標題(<https://github.com/ant-design/ant-design/blob/46d76cf4dc7812cf032ed6cf095f91f1bd50e8ce/components/list/style/index.ts#L271-L275>)、Material Web list headline(<https://github.com/material-components/material-web/blob/96dc665cea8e0e03e888b10c2c7d12f9d972399e/tokens/versions/v0_192/_md-comp-list.scss#L112-L113>)。兩邊都有世界級做法(2 家加重、3 家不加),名字那一列照 user 的話。

**SSOT 架構(2026-04-23;2026-05-31 起為 4 個 mode×size 變體)**:
- **Token**:**4 變體**(皆 2px,定義於 `tokens/layoutSpace/layoutSpace.css`)——`--item-gap-label-desc-reading` / `--item-gap-label-desc-reading-lg` / `--item-gap-label-desc-scanning` / `--item-gap-label-desc-scanning-lg`(依 layout family reading/scanning × size 選)。bare `--item-gap-label-desc` 已不存在。
- **Primitive**:`<ItemContent label description descriptionTone>`(from `item-anatomy.tsx`,封裝 flex-col + 依 mode/size 選對應 token gap)
- **Consumer 消費 2 擇 1**:
  - 直接 token:`gap-[var(--item-gap-label-desc-<mode>[-lg])]`(選 reading/scanning × size 變體)
  - 或 primitive:`<ItemContent label=... description=... descriptionTone=...>`(primitive 自動選變體)
- **改值(4 變體)→ 全 DS 同步**,不用 grep 手改 13+ 檔

**偏離 canonical 規則**:Consumer 若有明確合理理由不用 primitive / 自訂 label-desc typography,**必在該元件 `spec.md` 明文 rationale**。

### ItemContent primitive 消費表(2026-04-23 盤點)

| Consumer | Primitive 消費 | Rationale |
|----------|--------------|-----------|
| **FileItem**(rich + compact) | ✅ ItemContent + ItemPrefix(hover action 為 Button xs iconOnly,非 ItemInlineActionButton——2026-04-23 user 統一,見 file-item.tsx)| 純 row-item layout,完美 fit |
| **Notice / Alert / Toast** | ✅ ItemContent + ItemPrefix + ItemSuffix | 乾淨 reading-md consumer（2026-06-15 收斂:原 root `leading-compact` off-grid 偏移已移除、suffix 改消費 ItemSuffix;詳 notice.spec.md Typography 段）|
| **ProfileCard** | ✅ ItemContent(+ `labelTruncate=false` + `labelClassName` escape hatch) | 偏離 rationale:card context 用 `text-body-lg font-medium`,非一般 body label |
| **MenuItem** | ✅ ItemContent(`mode="scanning"` + `size="md"\|"lg"` 正交)+ `itemPrefixAlignVariants` cva SSOT | Content 用 ItemContent 配合 size-aware scanning mode(sm/md = caption / lg = body-compact);label+desc clamp 透過 className escape hatch(MenuItem 特化 labelMaxLines / descMaxLines 語意) |
| **Sidebar / TreeView** | ✅ ItemPrefix(+ 其他 primitives) | Label-only(無 description),不需 ItemContent |
| **DataTable**(`DataTableCellContent` 的 `avatar` + `description`) | ✅ ItemContent(`mode="scanning"`)+ ItemAvatar(2026-12-10 BL-409;之前手寫第二份、名字與說明 0px) | 名字行高 = 表格那一列的第一行;寬鬆尺寸的表說明維持 12px(`../../components/DataTable/data-table.spec.md`「十一之一」寫明理由) |
| **Empty** | ❌ token-direct only | **結構限制**:centered stack pattern(icon → title → desc → action 垂直居中),非 row-item 佈局。保持手刻 |
| **Dialog**(DialogTitle / DialogDescription) | ❌ token-direct only | **結構限制**:title 跟 desc 是獨立 Radix `<DialogTitle>` / `<DialogDescription>` component(aria-labelledby / aria-describedby 語義),非同層 span 配對 |
| **DescriptionList** | ❌ token-direct only | **語義限制**:用 `<dl>/<dt>/<dd>` HTML semantic elements,非 div+span |
| **SelectionItem** | ❌ token-direct only | **a11y 限制**:label 必為 `<label htmlFor={id}>` 表單 control 關聯(form association);ItemContent 渲染 `<span>` 會破壞 form a11y |
| **Switch**(standalone mode with label+desc) | ❌ token-direct only | **a11y 限制(同 SelectionItem)**:standalone mode 用 `<label htmlFor={inputId}>` 包 label+desc+switch,form control 關聯必要。Control-only mode(放 MenuItem suffix 等)不涉及 label+desc,不在 ItemContent scope |
| **Steps**(`StepDescription`) | ❌ token-direct only | **API 限制**:StepLabel 跟 StepDescription 是獨立 public forwardRef subcomponent,consumer 分開寫;遷 ItemContent(single-component API)= breaking API |

**共 6 consumer 消費 primitive(FileItem / Notice / ProfileCard / MenuItem / TreeView・Sidebar / DataTable),6 consumer 保 token-direct(Empty / Dialog / DescriptionList / SelectionItem / Switch / Steps)各有 a11y / semantic / API 結構限制**。Token 層 SSOT 100% 覆蓋(改 `--item-gap-label-desc-<mode>[-lg]` 4 變體 → 全 DS 同步);primitive 層覆蓋結構能 fit 的 consumer。

**Switch 跟 SelectionItem 同 blocker**(2026-04-23 user 糾正):兩者都是 `<label htmlFor>` 表單 control 關聯結構,ItemContent 用 `<span>` 渲染 label 會破壞 form a11y。這類結構**只能 token-level SSOT**(實際已做)。

### `<ItemContent mode>` prop(2026-04-23 擴充)

Primitive 直接封裝 scanning / reading 兩種 typography:

```tsx
<ItemContent label="..." description="..." mode="reading" />  {/* 預設,繼承 text-body */}
<ItemContent label="..." description="..." mode="scanning" />  {/* desc 縮為 text-caption + leading-compact */}
```

本 DS 採 density-prop 派(A 派),跟 Material / Carbon / Ant 對齊。`mode` 比 `dense` 更 self-documenting。 <!-- @benchmark-unverified -->

**未來改 scanning typography(e.g. 從 caption 12 改到 caption 13)**:只改 `--font-caption-size` token 一處 → 所有 `mode="scanning"` 的 consumer 同步動。

### Suffix block formula 的 `2px` 也 tokenize(2026-04-23)

block 公式 `h-[calc(1lh+2px+desc_1lh)]` 中的 `2px` 走同一組 gap token(依 mode/size 選 `--item-gap-label-desc-<reading|scanning>[-lg]`,見上方「兩種閱讀模式」SSOT 段)。改 gap 值一處,inline 跟 block 兩層 formula 同步動。(原 hard-code 處與兩次改寫經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**Enforcement**:
- 寫入時的 hook `check_item_content_primitive.sh`(2026-04-23 加)已 retired(→ `packages/design-system/ds-canonical/hooks/retired/`);現役是閘 `scripts/gates/static/item-content-leading-coherence.mjs` (B)(2026-12-10 BL-409,PR CI 必過):DS 內(含範例與夾具)**手寫的名字 + 說明兩行字** —— 上下疊的兩行、第二行是說明的字樣(`text-caption` / `text-footnote` / `text-fg-secondary` / `text-fg-muted`),而且是列的內容(前面有頭像 / 圖示 / 前綴,或在 `DataTableCellContent` 裡)—— 沒用 `ItemContent`、也沒用 `--item-gap-label-desc-<mode>[-lg]` 間距 token(硬寫 `mt-0.5` / `gap-0.5` 一樣算沒用)就擋下,印 檔:行;卡片與面板的標頭、說明圖的標註不是列,不在範圍。刻意手寫(例:量測探針、閘的對照組)在那兩行的外層上方寫 `{/* @item-gap-exempt: <理由>;<指標或日期> */}`(同一行或上面三行內;指標 = 檔案路徑 / 待辦編號 / commit、日期 = YYYY-MM-DD,兩樣都沒有會被 `scripts/tools/exemption-expiry-invariant.mjs` 判無主擋下);理由寫不出來就照上面 2 擇 1 改。

**兩種模式差在行高與說明字級(見上表)。** 快速找的說明降一級字級 —— 名字是要認的目標、說明是輔助,字級差讓眼睛先抓到名字。

第一行行尾的純文字跟說明同一級字級、沒有說明的列跟名字一樣大(同一份 `descriptionTextClass`;規則住 `row-suffix.spec.md`「列後面的東西:三個位置」「怎麼寫」的行尾字級那一條,本檔不重述)。

---

## Icon 色彩原則

一條統一規則，跨所有元件（詳見 `color.spec.md`）：

| 判斷 | 顏色 | 範例 |
|---|---|---|
| icon 代表內容或類別 | **與 label 同色** | Mail「電子郵件」、Settings「設定」 |
| icon 代表危險操作 | **與 label 同色**（text-error） | Trash2「刪除」 |
| icon 純指示方向/展開 | `fg-muted`（neutral-7）—— **適用範圍:選單列 / 清單列與欄位(Select、Combobox 等)**;Pill 家族(Button / Chip / TabsTrigger)的下拉箭頭跟字同色,尺寸與線粗見 `../../components/Button/button.spec.md`「下拉箭頭的尺寸」(BL-043,2026-11-28) | ChevronRight、ChevronDown、ExternalLink |
| suffix value 文字 —— 列尾的目前的值(子選單觸發項,`DropdownMenuSubTrigger` `value`)與分組標題列的計數;行尾的純文字(時間、人數、狀態)不看這一列,字級住 `row-suffix.spec.md`「列後面的東西:三個位置」「怎麼寫」 | `fg-muted`，**字體大小與 label 相同** | "深色"、"已啟用" |
| disabled 時 | `fg-disabled` | 全部統一 |

---

## 列的上下留白

每一列自己的上下留白只看一件事:列和列之間有沒有分隔線、外面是不是已經留了白。選單、名單、表單選項、頁面列表都查這一張。

| 情況 | 上下留白 | 例 |
|---|---|---|
| 列和列之間沒有分隔線(預設) | `(欄位高 − 第一行行高) / 2`:只有一行的列剛好跟同尺寸的欄位、按鈕一樣高;有說明時多出來的就是說明那一行 | 選單、成員名單、對話列表、表單選項 |
| 列和列之間有分隔線(設定頁一條一條的列) | `--layout-space-tight`,最後一列下面不留(底由容器給) | 設定頁、檔案資訊 |
| 這一列是某一塊的標頭,外層已經留了白 | 0 | 留言最上面那一列(頭像 + 名字 + 時間) |

- **公式只住一處**:`../../components/Field/field-wrapper.tsx` 的 `fieldRowPaddingY`。程式裡用 `item-anatomy.tsx` 的 **`ROW_TEXT_PADDING[scanning 快速找 | reading 閱讀][sm | md | lg]`**:字級 + 上下留白一起給,以零件自組的列一律用它(MenuItem、SelectionItem 照自己的 `readingMode` 查同一張,都是它)。機械:`scripts/lint-ds-internal-imports.mjs` 的 `rowPartIssues`(唯一判定)—— 列有頭像 / 名字零件(`ItemAvatar` / `ItemContent` / `ItemLabel`)又寫死上下留白、有分隔線卻用沒有分隔線的公式、左右借 `--field-px`、名單裡有說明的列頭像不是 `mode="block"`。DS 範例由 `scripts/gates/static/story-layer-drift-invariant.mjs` 的 (e) 擋,`@layout-space-magic-ok` 不放行;產品由 `npm run lint:imports` 擋,特例在那一行寫 `@row-parts-ok: <理由>`。單獨一排大頭像(個人卡標頭:名字那一欄用 `minHeight` 撐到頭像高)是卡片的內距,不照這張表。列裡的大頭像比字高時(大頭像、沒有說明),列跟著頭像長高:同一條公式把欄位高換成「欄位高與頭像取大的」(`--item-row-min-h`;MenuItem 與 CheckboxGroup / RadioGroup 裡的 SelectionItem 自己設,以零件自組的列由 `ItemAvatar mode="block"` 設在它的父元素 = 列上)。量測:`scripts/gates/browser/row-suffix-first-line-invariant.mjs` 前綴段「頭像不超出列」。
- **有分隔線那一列** = `../../components/DescriptionList/description-list.spec.md`「Horizontal orientation(divided=true)」同一個做法;**最後一列不留、當標頭給 0** = `../../tokens/layoutSpace/layoutSpace.spec.md`「同一段距離只由一層給」。
- **出處**:user 2026-12-10(逐字)「為何不直接套用 select menu item 的高度邏輯？」「這樣反而又不一致了吧？而且select menu item不是有一個運算公式嗎？拿第一行行高來算的公式？你直接拿算好的padding 來套用反而很奇怪吧？」;「此外在設定頁面很常會有一條一條的 item 用分隔線分隔，這種情況我就覺得item上下可以直接用 tight 當內距，這是消費者可以自訂義的範疇，對吧？」;「1.我聽不懂你具體要幹麻，但反正如果是需要靠分隔線才能比較清楚明確劃分的，就會讓 item 上下變成tight間距，此外，感覺 item anatomy也要可以有被消費者客製化的能力，例如把上下左有內距都拿掉拿來作為 comment 的 header 之類的，然後每個 comment 之間可能是 loose的間距，這些都是有可能發生的吧」;「所以之後 item 大部分都會長得跟選單內的item的高度邏輯很類似?若是的話，這次會如何ssot?」;「1.規格可以寫但範例不一定要有，其他沒意見」(第二、三列只寫規格,範例不另加)。2026-12-10 前頁面列表寫死 `py-3`(12)。

### 可以調的地方

消費者可以照情境改下面這幾樣;改的時候守右欄那一條。

| 可以調的 | 預設 | 例 | 改的時候要守 |
|---|---|---|---|
| 上下 | 上一張表 | 留言標頭 0、設定頁有分隔線 `tight` | 同一份清單每一列一樣 |
| 左右 | 選單 `--item-px`(12;容器設成 loose 時 16 / 24)、頁面列表 16、放在已經有左右留白的容器裡 0 | 對話框裡的成員名單 0 | 只由一方給:列有整列底色列自己帶,沒有就歸容器(`../overlay-surface/overlay-surface.spec.md`「誰負責左右 gutter」) |
| 頭像大小 | 「Avatar 尺寸選擇」那張表 | `<ItemAvatar size="lg">`(照 lg 那一欄查表;只換欄,不給任意直徑) | 同一份清單只用一種;頭像到文字不超過頭像左邊的留白 |
| 頭像到文字 | 選單 8、頁面列表 12 | —— | 不超過頭像左邊的留白(列自己給的左內距;列給 0 時是容器給的那段)。理由見下方「頁面列表」那一列 |
| 塊與塊之間 | 列貼列(0) | 一則則留言之間 `loose` | 照 `../../tokens/layoutSpace/layoutSpace.spec.md` 的親疏 |
| 已定的例外 | FileItem 有框的大檔案列(rich、`surface=form`)四邊 12 | —— | 照 `../../components/FileItem/file-item.spec.md`「Padding」;user 2026-12-09「File item 照舊不變」 |

- **左右不借欄位那一段**:裸的 `var(--field-px)` 是欄位控件的左右,不是列的;機械 = `scripts/gates/static/story-layer-drift-invariant.mjs` 的 (e),DS 範例裡列有頭像 / 名字零件又把左右寫成 `var(--field-px)` 就紅(選單的 `var(--item-px,var(--field-px))` 不算)。起因 = user 2026-12-12 看「Same-row consistency」兩則精簡列(逐字)「下面兩個可能是手刻的範例，有漂移吧？」(BL-456)。

## 消費元件預設

每個消費元件根據場景自訂間距，但結構和對齊規則不變(上下留白三種元件都查上方「列的上下留白」;能調的查「可以調的地方」)：

### MenuItem / DropdownMenuItem（浮層選單）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 「列的上下留白」沒有分隔線那一列(`ROW_TEXT_PADDING.scanning`) | 單行高度 = field-height，對齊 Button / Input |
| padding-x | `var(--item-px, var(--field-px))`:裸選單 12;容器把 `--item-px` 設成 loose 時 16 / 寬鬆密度 24 | 見上方「Token: `--item-px`」 |
| prefix ↔ content gap | 8px (`gap-2`) | 頭像 / 圖示到文字不超過頭像左邊的留白(12),見「頁面列表」那一列的理由 |
| 右端後綴 ↔ 內容的最小距離 | **= 本列右內距**(同上一列 padding-x,裸選單 12) | 見 `row-suffix.spec.md`「列的右端後綴與內容的最小距離」(2026-11-29;修前是整列共用的 gap-2 = 8) |
| suffix 之間 | 8px (`gap-2`) | tag / badge / endIcon / 開關之間的間距(不變) |
| suffix 子選單指示 gap | 4px (`gap-1`) | value / badge / ChevronRight 更緊湊(那一組內部,不變;整組與內容的距離同 `row-suffix.spec.md`「列的右端後綴與內容的最小距離」) |
| 閱讀模式 | 快速找 | 選單的說明只寫一行短資料(「兩種閱讀模式」) |
| 頭像 | 任一列有說明 → 整份選單大頭像(「Avatar 尺寸選擇」快速找那一列) | DropdownMenu / Command 內建 `RowAvatarScope` |

### SelectionItem（表單 Checkbox / Radio）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 「列的上下留白」沒有分隔線那一列(`ROW_TEXT_PADDING.reading`) | 單行高度 = field-height，對齊同 size 的 Input |
| padding-x | 無（由外層容器決定） | 表單佈局各異 |
| prefix ↔ content gap | 8px (`gap-2`) | 控件與 label 的標準間距 |
| 閱讀模式 | 閱讀 | 說明是選項的解釋(要讀完的句子) |
| 頭像 | 任一列有說明 → 整個群組大頭像(「Avatar 尺寸選擇」閱讀那一列) | CheckboxGroup / RadioGroup 內建 `RowAvatarScope` |

### 頁面列表（以 slot 零件組）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 「列的上下留白」那張表(沒有分隔線 → `ROW_TEXT_PADDING[快速找或閱讀][尺寸]`;有分隔線 → `tight`;當標頭 → 0) | 跟選單、表單選項同一條公式(2026-12-10 前寫死 `py-3`) |
| padding-x | 16px (`px-4`,或 `px-[var(--layout-space-loose)]`:標準密度同值、寬鬆密度 24);**列沒有整列底色(不能點、滑過不變色)又放在已經有左右留白的容器裡(對話框主體、卡片)→ 0** | 頁面內容的標準水平間距。左右留白只由一方負責:列有整列底色時列自己帶、容器給 0;列沒有整列底色時歸容器、列給 0(同 `../overlay-surface/overlay-surface.spec.md`「誰負責左右 gutter」;範例 `Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」) |
| prefix ↔ content gap | 12px (`gap-3`) | **頭像到文字不超過頭像左邊的留白**(列給 16;列給 0 時是容器的左右留白),預設比它小:頭像要看起來屬於自己那段字;等於也合法,大於就不行(頭像離自己的字比離邊還遠,看起來不像同一組)。**照規格就寫 `gap-3`**:固定 12、不隨密度變(列內的距離是刻意固定值,`../../tokens/layoutSpace/layoutSpace.spec.md`「該用 token(縮放)vs 刻意固定」);`gap-[var(--layout-space-tight)]` 標準密度剛好同值,寬鬆密度會變 16,不是這一格的值 |
| 閱讀模式 | 看說明那一行(「兩種閱讀模式」):成員名單 = 快速找;對話、通知、設定列 = 閱讀 | 同一個判準 |
| 名字粗細 | 名單裡的名字 `font-medium`;設定列一般(「名字粗細」) | 同一份清單每一列一樣 |
| 列尾移除(產品自組清單:專案成員、收件人) | `ItemSuffix` 裡一顆 `<Button variant="text" size="xs" iconOnly startIcon={X} aria-label="移除 {名字}">`,掛 `data-collection-remove`;**移除後焦點用 DS 的公開做法 `focusAfterCollectionRemoval`**(不要自己寫一份):在移除的事件處理裡、更新資料之前呼叫 `focusAfterCollectionRemoval(清單容器, { removed: event.currentTarget, fallback: 清單上方的新增欄位 })` → 下一列的 ×,沒有就上一列的 ×,清空回新增欄位;焦點不在清單裡不動;從列上 ⋯ 選單 / 確認框移除也在那一下呼叫;**按下去之前要不要先跳確認框 → `row-suffix.spec.md`「列尾移除:要不要先確認」** | 列尾槽的按鈕選法與同列不混用見 `inline-action.spec.md`「Same-row consistency rule(防混用)」;從集合移除不套 `dismiss`(`../../components/Button/button.spec.md`「`dismiss` prop 規則(X close 專用)」);規則、參數與「列的 key 用資料 id」→ `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」(唯一住所;DataTable 的列是內建接力);範例 `Patterns/Item Anatomy`「列後面的三個位置」第二段 |
| 列尾改權限(分享名單) | 列尾放角色選擇器(`Button variant="text" size="sm"` + `ChevronDown` 開 DropdownMenu:檢視者 / 編輯者單選,最下面隔一條線放紅字「移除」→ 先確認);移除後焦點接到下一列的角色選擇器(`focusAfterCollectionRemoval` 的 `selector` 指到選擇器) | 分享名單的常見做法是用角色選擇器取代 ×(下方外部對照);範例 `Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」。頁面上要排序、篩選的成員管理改用表格(DataTable「專案成員（整列置中）」),兩種都合法,由產品選一種統一 |

- **檢查認得這張表寫的值**:產品照上表寫 `gap-3` + 左右(`px-4`、`px-[var(--layout-space-loose)]`,或由容器給)、列上只有名字零件時只寫 `px-4`,`check_layout_space_magic_numbers.sh` 都放行(登記在 `../../tokens/utility-registry.json` 的 `page-list-row*`);上方「垂直 padding 歸屬」要外層自己加的 `py-2`(獨立使用的 `TreeView`、有框的語意清單)同樣放行。改這張表的值時同一次改登記;那支檢查的測試直接讀這張表的值來跑,兩邊不同就紅。**MenuItem / SelectionItem 兩張表是元件自己帶好的值**,產品用元件、不手寫,手寫照擋。
- **頭像到文字的出處**:user 2026-12-10(逐字)「主要可能是要頭像與右側的距離不要超過頭像與左邊的邊距？然後目前在有頭像的地方通常都是頭像與右側內容的距離會小於頭像左側？當然頭像與右側內容一律維持 field px (12px)的間距好像也不違法，但可能資訊在視覺上的群組關係就會看起來沒有那麼強烈？在像是選單那種小空間可能也會比較浪費空間？」。外部對照(2026-12-10 讀,一手):比左內距小 —— Material 3 Compose ListItem 左 16 / 間距 12(<https://github.com/androidx/androidx/blob/4d516c32ba65f7ea317e515325c85ba6dc1edd43/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ListTokens.kt#L275-L276>)、Atlassian menu 16 / 12(<https://unpkg.com/@atlaskit/menu@11.2.0/dist/es2019/internal/components/menu-item-primitive.compiled.css>)、Carbon Contained List 16 / 12(<https://unpkg.com/@carbon/styles@1.121.0/scss/components/contained-list/_contained-list.scss>)、Ant Design List bordered 24 / 16(<https://github.com/ant-design/ant-design/blob/46d76cf4dc7812cf032ed6cf095f91f1bd50e8ce/components/list/style/index.ts#L111>);相等 —— Fluent TableCellLayout 8 / 8(<https://github.com/microsoft/fluentui/blob/c7502a4a5ce11e7c0c8b924f443b4fcdabf1c7b0/packages/react-components/react-table/library/src/components/TableCell/useTableCellStyles.styles.ts#L60>)、Primer ActionList 8 / 8(<https://github.com/primer/react/blob/b2b9b1cb1193958f790ea5bb6dfaf157ed77d6ac/packages/react/src/ActionList/ActionList.module.css#L517>)、Polaris ResourceItem 12 / 12(<https://unpkg.com/@shopify/polaris@13.9.5/build/esnext/components/ResourceItem/ResourceItem.esnext>);沒有一家比左內距大。所以硬規則寫「不超過」、預設建議「小於」【AI 推導 2026-12-10】。數值不變(選單 12 / 8、頁面列表 16 / 12);2026-12-10 前的理由是「適合較大的 avatar」。
- **角色選擇器的出處**:user 2026-12-09(逐字)「圖一，甚至常見的設計都是用角色選擇器取代X,超級少在這種情況看到x的吧？然後長相又會很接近專案成員表格，雖然兩種設計都合法也合理，端看消費者想要統一成哪一種」;對「分享名單改快速找 + 角色選擇器」回「要我決定的照你建議」。外部對照(2026-12-10 讀,官方說明):Dropbox「Click the dropdown next to a member's name to manage their access. Select Can edit, Can view, or Remove.」(<https://help.dropbox.com/share/set-file-folder-permissions>)、Figma「Click the dropdown next to a user's name to adjust or remove their file access.」(<https://help.figma.com/hc/en-us/articles/360040530793-Remove-or-adjust-access>)、Notion「open the dropdown next to … individuals who currently have access and select Remove.」(<https://www.notion.com/help/sharing-and-permissions>)。

---

## Chevron 方向慣例(位置決定旋轉公式)

世界級系統的 chevron 旋轉慣例**由位置決定**,不由「展開/收合」的語意決定。一個 UI 內兩種位置的 chevron 可以共存,各自遵守自己位置的規則不衝突。

| 位置 | Base icon | Open 時 | Rotate 量 | 慣例 | 語意 |
|---|---|---|---|---|---|
| **Prefix**(item 起始,tree disclosure) | `ChevronRight` (`>`) | `v` | `rotate-90` | Tree disclosure | 箭頭指向內容所在 |
| **Suffix**(header 尾端,section trigger) | `ChevronDown` (`v`) | `^` | `rotate-180` | Accordion / section header | 箭頭指示下一個可執行方向 |

**Canonical 引用**:

- **Prefix = rotate-90**:本系統 TreeView(chevron 在名稱前,展開轉 90°;程式 `components/TreeView/tree-view.tsx` 的 `isExpanded && 'rotate-90'`)。DS 內部實例,不是外部對照
- **Suffix = rotate-180**:shadcn Accordion trigger(`[&[data-state=open]>svg]:rotate-180`,<https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/accordion.tsx#L37>)、本系統 Accordion、SidebarGroup collapsible

**為什麼兩種慣例可以共存**:位置本身就是區分訊號。prefix chevron 緊貼 item icon,使用者讀作「這個 item 有子項」;suffix chevron 靠右 ml-auto,使用者讀作「點這裡展開/收合整個 section」。混用不會造成混淆——混用的是位置/角色,不是同一個角色兩種行為。

**禁止**:

- ❌ Prefix 位置用 `ChevronDown` + rotate-180——prefix 慣例是 tree / 子項展開,用 ChevronDown 把語意切到 accordion,位置與 icon 錯配
- ❌ Suffix 位置用 `ChevronRight` + rotate-90——suffix 慣例是 section accordion,用 ChevronRight 把語意切到 tree item,違反 accordion 慣例
- ❌ 用 ChevronUp / ChevronDown 兩個 icon 切換(用 transform rotate 就好,免去 state transition 的閃爍)

**不是方向切換的例外(2026-12-09)**:字打在欄位裡的下拉欄位(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`)打開時,後綴的 ChevronDown **換成 Search、不轉**,關上換回。這不是上一條禁的「同一個意思換方向」—— 打開時那格就是搜尋框,而且開著點它不收起(朝上的箭頭會說「點這裡收起」),所以換的是意思;直接換、不做轉場。規則與來源住 `../../components/Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」段;其他欄位的 suffix 箭頭照本段旋轉。

**實作範例**:

```tsx
// Prefix(TreeItem)
<ChevronRight className={cn(disclosureIndicatorMotion, isExpanded && 'rotate-90')} />

// Suffix(SidebarGroup collapsible trigger)
<ChevronDown className={cn(disclosureIndicatorMotion, '[[data-state=open]>&]:rotate-180')} />

// 打開浮層的觸發點(Select / Combobox)
<ChevronDown className={cn(overlayIndicatorMotion(open), open && 'rotate-180')} />
```

本節只管**轉多少度**(位置決定)。**轉多快、什麼曲線**不在這裡寫:箭頭跟它打開的東西同一個時長與曲線,原地展開吃 `disclosureIndicatorMotion`(200ms、ease-out)、打開浮層吃 `overlayIndicatorMotion(open)`(150ms、打開進場曲線 / 收起出場曲線)—— owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`(2026-10-13;原本範例寫裸的 `transition-transform`,實際各元件 150 / 200ms 各寫各的)。旋轉寫在會轉的圖示本身,不從父層用 `[&…>svg]:rotate-*` 去轉子元素;角度看**自己那顆觸發鈕**的狀態(直接父層 `[[data-state=open]>&]` 或命名 group),不寫 `[[data-state=open]_&]` —— 那是「任一層祖先打開」,側欄放進 Sheet(本身 `data-state="open"`)時收合的箭頭也會轉。

---

## Inline Action 設計規格 → `inline-action.spec.md`(2026-04-24 抽出,獨立 SSOT)

嵌入 Tag dismiss / Field endAction / Row suffix action 的 icon primitive。完整視覺規格 / API / predicate / Icon 色 / same-row consistency → 見 `patterns/element-anatomy/inline-action.spec.md`。

## 選擇 / 狀態視覺規則

這一節是曾經連續犯錯的類別,兩條互補規則。

### 規則 A: 用元件既有的 state prop,不要用 className 發明樣式

**任何元件既有的狀態 prop(`selected` / `checked` / `disabled` / `pressed` / `active` / `invalid` / `loading` 等),消費端必須用 prop,禁止用 `className` 疊加自創樣式表達同一個狀態**。

理由:
- 既有 prop 背後綁定 **canonical token**(`bg-neutral-selected` / `border-primary` 選中等),一改全系統同步
- `className` 自創樣式繞過 canonical,導致「同一狀態在不同元件產生視覺分歧」的跨元件漂移
- 既有 prop 通常也綁 ARIA attributes(`aria-selected` / `aria-checked` 等),自創樣式會丟失 a11y 語意

#### 正確做法

(真實犯錯紀錄:Tabs overflow menu active 項目 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

```tsx
// ✅ 對: 用 DropdownMenuItem 的 selected prop(canonical bg-neutral-selected)
<DropdownMenuItem selected={isActive} onSelect={...}>{label}</DropdownMenuItem>

// ❌ 錯: 用 className 自創樣式
<DropdownMenuItem className={cn(isActive && 'font-medium text-primary-hover')}>{label}</DropdownMenuItem>

// ❌ 錯: 用錯 semantic 的 prop
<DropdownMenuCheckboxItem checked={isActive}>{label}</DropdownMenuCheckboxItem>
```

#### 檢查法(寫任何 selection / state 樣式前必做)

1. **grep 元件 props interface**,看它有沒有相關的 state prop(`selected`、`checked`、`disabled`、`active`、`pressed`、`invalid`...)
2. 有 → **一定用那個 prop**,不用 className
3. 沒有 → 先暫停,問「是不是該補這個 prop 到元件本身」,不要直接在 consumer 用 className 繞過
4. 確認沒必要補 prop 才用 className

### 規則 B: 選擇語意必須對應指示器視覺

Selection control(Dropdown / Menu / List / SegmentedControl / Chip)的 item 視覺指示器,必須對應該 control 的 selection model。使用者看一眼就應該能判斷「我可以選多個 vs 我只能選一個」。

| Selection Model | Canonical 視覺 | 禁止 |
|---|---|---|
| **多選**(checkbox semantic) | `DropdownMenuCheckboxItem`(方塊勾)、SelectionItem checkbox | radio 圓圈、bg 高亮(無方塊會誤以為單選) |
| **單獨一個布林設定 in dropdown / menu**(開 / 關一個功能) | `DropdownMenuCheckboxItem indicator="switch"`(列尾開關;判準 `../../components/Checkbox/checkbox.spec.md`「選單裡」) | 方塊勾(暗示從一組裡挑)、`DropdownMenuItem` 裡自己放 Switch(兩個互動單位) |
| **單選 in dropdown / menu** | `DropdownMenuItem` 的 `selected` prop → `bg-neutral-selected` 持續選中背景(跟 SelectMenu 單選同一套);選了要留在選單裡的用 `DropdownMenuRadioItem`(選中同樣是底色),怎麼分照 `../../components/Checkbox/checkbox.spec.md`「選單裡」(d) | **checkbox 方塊**(暗示多選)、**radio 圓圈**(dropdown 不用 radio 指示器,RadioGroup 才用) |
| **單選 as always-visible form control** | `RadioGroup` + `RadioGroupItem`(圓圈) | — |

#### 為什麼 dropdown 單選不用 radio 圓圈

本系統在「隱藏在 dropdown 內的單選」統一用**持續高亮背景**(`bg-neutral-selected`),不用 radio 圓圈指示器。radio 圓圈只用在**永遠可見的 form RadioGroup**。
兩者視覺完全不同但都是單選,差異來自「使用場景」:
- **Dropdown 單選(隱藏)**: 打開時視覺極簡,只高亮 current,點了就關、切換 context → SelectMenu / DropdownMenu 單選
- **Form RadioGroup(常駐)**: 永遠展開,使用者在填表時掃視所有選項 → radio 圓圈讓「這是一組互斥選項」一眼可辨

#### 新元件檢查法

設計或審查 selection control 時:
1. **單選 or 多選?** → 選對 primitive
2. **隱藏型(dropdown)or 常駐型(form control)?** → 選對視覺語言
3. **看 consumer 要用什麼 state prop,不要繞過 prop 用 className**(跟上面規則 A 合用)

**這兩條規則是曾經連續犯錯的原因**。違反規則 A 會造成「同狀態不同視覺」,違反規則 B 會造成「視覺誤導 mental model」。寫新元件或審查現有元件時兩條都檢查。

---

## 新元件 checklist

建立新的「prefix + content + suffix」元件時：

1. ✅ 確定閱讀模式（掃描 or 閱讀）→ 決定 typography 策略
2. ✅ 上下留白照「列的上下留白」那張表
3. ✅ 確定 padding-x 和 gap
4. ✅ prefix 對齊容器遵循 24px 閾值(小→inline / 大+desc→block)
5. ✅ 字後面的東西照 `row-suffix.spec.md`「列後面的東西:三個位置」:名字後面 / 行尾對自己那一行,列尾跟 prefix 同一條線;大 prefix + 說明的列,行尾與列尾不同時出現
6. ✅ 外層 `flex items-start`,prefix / 列尾各自包對齊 wrapper(`h-[1lh]` 或 block calc,同一條公式);以零件組就用 `<ItemPrefix>` / `<ItemSuffix>` / `<ItemContent>` 的三個位置參數,不手寫
7. ✅ Prefix 用 `<ItemIcon>` / `<ItemAvatar>` helper,**禁止**硬寫 `<Avatar size={N} />` 或 `<Icon size={N} />`
8. ✅ Icon 尺寸用 `ICON_SIZE` 常數 + `size` prop 直接傳給 Lucide,不用 CSS `[&>svg]:size-*` selector
9. ✅ Label span 有 `min-w-0 flex-1 truncate`(或用 `<ItemLabel>` helper);截斷必配「截斷才顯」tooltip(tooltip.spec.md「何時用」的「截斷文字」條)—— `<ItemLabel>` / `<ItemContent>` 已內建,手刻 span 要自己消費 `useTruncated`(見「單行截斷 → tooltip」節)
10. ✅ 選單 / 樹 / 側欄的列尾動作用 `<ItemInlineAction>` / `<ItemInlineActionButton>`(頁面清單用 Button xs,`inline-action.spec.md`「決策樹(2 步)」),**禁止**複製 hover-bg 絕對定位 JSX
11. ✅ Row primitive 容器用 `<RowSizeProvider value={size}>` 包住所有 children,讓 helper 元件能讀到 size
12. ✅ icon 色彩遵循「代表內容 = label 同色,指示方向 = fg-muted」
13. ✅ description 字體遵循閱讀模式規則

---

## Recipe + 自我檢查 → `ds-canonical/references/item-anatomy-recipe.md`

建立新 row primitive 的 7 步 workflow + audit grep guard + SidebarMenuButton 獨立實作風險,搬到 `ds-canonical/references/item-anatomy-recipe.md`(canonical owner,不指產生檢視;spec 2026-04-24 prune 瘦身 — Recipe 是 workflow 類,搬 reference 減 spec 體積)。

本節僅保留 pointer。建 row primitive → 讀 reference + 本 spec 的結構 / padding / 24px 閾值 / slot 規範 / 選擇狀態視覺 / Inline Action spec 等 canonical。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `alert.spec.md`
- `avatar.spec.md`
- `button.spec.md`
- `calendar.spec.md`
- `checkbox.spec.md`
- `color.spec.md`
- `context-menu.spec.md`
- `data-table.spec.md`
- `dropdown-menu.spec.md`
- `element-anatomy.spec.md`
- `empty.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `file-item.spec.md`
- `header-canonical.spec.md`
- `inline-action.spec.md`
- `layoutSpace.spec.md`
- `link-input.spec.md`
- `menu-item.spec.md`
- `motion.spec.md`
- `notice.spec.md`
- `overlay-surface.spec.md`
- `radius.spec.md`
- `row-suffix.spec.md`
- `select-menu.spec.md`
- `select.spec.md`
- `selection-item.spec.md`
- `sidebar.spec.md`
- `sortable-list.spec.md`
- `steps-state-visuals.spec.md`
- `steps.spec.md`
- `tabs.spec.md`
- `time-picker.spec.md`
- `toast.spec.md`
- `token-system.spec.md`
- `tree-view.spec.md`
- `typography.spec.md`
