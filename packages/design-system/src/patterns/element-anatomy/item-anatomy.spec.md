<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline(M22(d) 顯式撤回;本檔 frontmatter 無 benchmark list,來源 URL 未補)。 -->

# Item Anatomy 設計原則(Family 1 + Family 2 row 結構 SSOT)

> **這份為什麼這麼長、又不拆**(手寫量上限 1,200 行,一般規格 500):它是全 DS 最大的一份正本,10 多個列元件都指著它;規則曾搬去參考檔,結果同一條有兩個家,又搬回來(原記 user 確認,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)。要變短就刪重複、把一次性的經過搬走,不把規則搬去別的檔。

## 定位

本檔是**列**的正本:Family 1(選單裡的列)與 Family 2(頁面、對話框裡的列)的組成、尺寸、對齊、留白、字、選中與互動。兩個 family 共用同一個骨架:`[prefix] [content] [suffix]`、外層 `items-start`、前綴放在一行高格子裡。程式 = `item-anatomy.tsx` 的零件(`ItemPrefix` / `ItemIcon` / `ItemAvatar` / `ItemLabel` / `ItemContent` / `ItemSuffix` / `ItemInlineAction`、`RowSizeProvider` / `useRowSize`)與 `components/Menu/menu-item.tsx` 的 `<MenuItem>`。

**不包含**(去各自的正本):
- 4 個 family 怎麼分 → 同資料夾 `element-anatomy.spec.md`
- 字後面、行尾、列尾放什麼 → `row-suffix.spec.md`;行內操作鈕 → `inline-action.spec.md`
- Family 3 Pill → `components/Button/button.spec.md`「Pill Layout」;Family 4 欄位 → `components/Field/field-controls.spec.md`

**命名**:零件一律叫 `Item{Slot}`;「item」這個叫法跟業界的清單零件一樣(連結在下方「世界級對照」)。不做帶「Layout」的 export —— 元件層級不用 layout 這個字。

---

## 列怎麼組、怎麼算(先看這兩張表)

**一列的每一項各看一件事決定**;那件事變了,答案才變。數值與細節只寫在右欄那一節,本表不重抄。

| 這一列的 | 看什麼決定(變了就換做法) | 規則住哪一節 |
|---|---|---|
| 字級、行高(快速找 / 閱讀) | 說明那一行是認人認物的短資料,還是要讀完的句子 | 「兩種閱讀模式」 |
| 名字粗細 | 這一列代表的是人、檔案、專案、組織,還是選項或設定 | 「名字粗細」 |
| 圖示大小 | 只看列尺寸:sm / md 16、lg 20 | `item-anatomy.tsx` 的 `ICON_SIZE` |
| 頭像大小 | 同一份清單裡有沒有任一列帶說明 × 快速找或閱讀 × 列尺寸 | 「Avatar 尺寸選擇」 |
| 勾選框、前綴、列尾對哪條線 | 裝的東西有沒有超過 24、這一列有沒有說明;比兩行字還高時反過來,字對前綴置中 | 「24px 閾值對齊規則」「前綴比兩行字高」 |
| 上下留白 | 列和列之間有沒有分隔線、外層是不是已經留了白 | 「列的上下留白」 |
| 左右內距 | 列有沒有整列底色(能點、滑過會變色):有 → 列自己帶;沒有 → 歸容器 | 「可以調的地方」「Token: `--item-px`」 |
| 圖示、頭像到文字 | 選單與表單選項,還是頁面列表;一律不超過頭像左邊的留白 | 「消費元件預設」 |
| 名字到說明 | 固定 2,不看任何條件 | 「兩種閱讀模式」 |
| 列和列之間要不要間距 | 列平常就有自己的外框或底色(卡片)→ 要;平常透明或靠分隔線 → 貼著 | 「連續 item 貼邊合法性」 |
| 組和組之間 | 固定 8 + 分隔線 + 8 | 「Group auto-separation」 |
| 字後面的東西放哪 | 它在說名字、說那一行,還是對整列做事 | `row-suffix.spec.md`「列後面的東西:三個位置」 |
| 誰是那顆可以按的控件 | 這一串是一組去處,還是一組東西 | 「整列可點時,誰當那顆控件」 |

**跟上表不一樣的元件**(沒列在這裡的都照上表):

| 誰 | 哪裡不一樣 | 理由、住處 |
|---|---|---|
| Steps | 節點圓圈一律對第一行,不看 24px 閾值 | `components/Steps/steps.spec.md`「對 item-layout 的明文例外」 |
| FileItem 有框的大檔案列(rich) | 四邊 12;48 的縮圖比兩行字高,字對縮圖置中;有進度條時改成兩端對齊;列和列之間要間距 | 「可以調的地方」「前綴比兩行字高」「連續 item 貼邊合法性」 |
| DataTable 格子裡的人 | 大小頭像跟整張表置中或靠上走,不看有沒有說明;名字行高 = 表格那一列的第一行 | `components/DataTable/data-table.spec.md`「十一之一」 |
| ProfileCard 標頭 | 64 頭像,字對頭像置中;字級照名片自己的 | `components/ProfileCard/profile-card.spec.md` |
| 頁面、面板的標頭列 | 不是清單的列:頭像固定 24 | `header-canonical.spec.md` 4.5「Chrome header avatar SSOT」 |
| TimePicker 的欄 | 選中列不另畫鍵盤框 | 「Row primitives 必須共用的規格」 |
| Sidebar 開 `uniformPrefix` | 圖示與頭像混用時,每一列的字也對齊 | 「Uniform prefix slot」 |
| Tabs 的分頁鈕 | 不是列:只沿用 8 的間距、快速找的字級與滑過;橫向排、高度照按鈕 | `components/Tabs/tabs.spec.md`「對標對象與故意的偏離」 |
| 名字與說明不能用 `ItemContent` 的元件 | 只吃同一組間距值,結構自己寫 | 「ItemContent primitive 消費表」 |

---

## Family 1: Menu item anatomy(scanning mode,SSOT)

**用途**：選單容器裡掃視用的單列:眼睛快速移動、選項密集。

**結構**：`[icon / avatar] [content: label 單行 + desc 選用] [小的列尾動作 / 箭頭]`，`leading-compact`。

**消費者**：

| 元件 | 所在檔案 | 備註 |
|------|---------|------|
| `MenuItem`（含 `header` / `message` 模式） | `components/Menu/menu-item.tsx` | **Canonical 實作** |
| `DropdownMenuItem`、`ContextMenu` 的項目 | `components/DropdownMenu/dropdown-menu.tsx` | 重用 MenuItem |
| `SelectMenu`（→ `Select` / `Combobox` / `PeoplePicker`） | `components/SelectMenu/select-menu.tsx` | 內部零件，CommandGroup 裡放 MenuItem |
| `TreeItem` | `components/TreeView/tree-view.tsx` | 階層結構 |
| `SidebarMenuButton` / `SidebarGroupLabel` | `components/Sidebar/sidebar.tsx` | 側欄的列 |
| `SortableListItem` | `components/SortableList/sortable-list.tsx` | 可拖曳排序的列 |

寫新的選單列之前先讀 `MenuItem` 的 `menuItemVariants`:變體結構照它,字級與上下留白取同一份 `ROW_PADDING_BY_SIZE`(式子不複製,見「列的上下留白」)。

---

## Family 2: List item layout（頁面上的列，SSOT）

**用途**：頁面、對話框、面板裡的單列(成員名單、對話列表、通知、設定列、表單選項)。跟 Family 1 差在放的地方與說明可以多行;圖示、頭像尺寸是同一份。

**結構**：`[icon / avatar] [content: label + description(可多行)] [suffix action/button/counter]`。

**消費者**：

| 元件 | 所在檔案 | 備註 |
|------|---------|------|
| `FileItem` | `components/FileItem/file-item.tsx` | 圖示 / 縮圖是這一筆檔案的樣子，不只是前綴 |
| `SelectionItem` | `components/SelectionControl/selection-item.tsx` | SelectionItem variant 的特徵:前面多一個 control（Checkbox / Radio），其餘完全照 Family 2；頁面上直接展開的 RadioGroup / Checkbox group 走它 |
| `Notice`（→ `Alert` / `Toast`） | `components/Notice/notice.tsx` | 語意是通知、不是清單，但 `[icon] [title + description] [動作 / 關閉]` 就是同一個結構 —— 排法不一致，同一個系統裡會有兩種長得一樣、規則不同的版面 |
| `StepItem` / `StepLabel` / `StepDescription` | `components/Steps/steps.tsx` | **例外**：節點圓圈對第一行，不走 24px 閾值（`components/Steps/steps.spec.md`「對 item-layout 的明文例外」） |

---

## List item 範疇的必消費 primitive canonical(2026-04-22)

**鐵律**:內容屬於清單的一列(一行或兩行、有沒有圖示、在浮層裡或頁面上都一樣)→ 用既有零件組,不手刻 `<div className="flex py-3">`。理由:同一種列各自手刻,在不同頁面會長得不一樣。照公開的零件 + 本檔規則組出來的列不算手刻。零件裝不下要放的東西 → 回本檔擴充零件,不繞過去。

### 世界級對照(所有世界級 DS 都有統一的 item primitive,不讓 consumer 自刻)

四家都出清單列的零件與固定的位置;「不准手刻」是我們的規定:

| DS | 零件 | 位置 |
|----|--------------|---------------|
| **MUI** | `ListItem` + `ListItemText` / `ListItemAvatar` / `ListItemIcon` / `secondaryAction` | 頭像 / 圖示 / 兩行字 / 尾端動作([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/ListItem/ListItem.js#L13-L41)) |
| **Shopify Polaris** | `ResourceItem` + `ResourceList` | media / name / shortcutActions([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/lists/resource-item.mdx)) |
| **Ant Design** | `List.Item` + `List.Item.Meta` | avatar / title / description / actions([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/list/index.en-US.md#L92)) |
| **GitHub Primer** | `ActionList.Item` | leadingVisual / trailingVisual / description([來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/ActionList/index.ts#L7-L49)) |

### 判斷流程(content 類型 → primitive 選擇)

| 這段內容是 | 用什麼 |
|---|---|
| 一筆資料一列,在選單、命令面板裡掃視 | `<MenuItem>`(Family 1) |
| 一筆資料一列,頁面上、overlay body 內(頭像 + 名字 + 說明) | Family 2:用零件組(`<ItemIcon>` / `<ItemAvatar>` / `<ItemContent>` / `<ItemSuffix>` …),或直接用 FileItem / SelectionItem / Notice。**不另做單一 `<ListItem>` 元件**(成員清單、通訊錄也一樣):user 2026-11-26 第五輪決策卡 C32 留言(逐字,問句)「不是都可以正確推導出來嗎？可以正確無漂移的推導出來或是複用就可以了吧」 |
| 同一個東西的好幾個屬性(標籤:值) | `<DescriptionList>` + `<DescriptionItem>`(`../../components/DescriptionList/description-list.spec.md`) |
| 表單、文章、單一區塊、插圖 | 不走列的零件 |

### Key-Value(DescriptionList)vs List item(MenuItem / Family 2)的邊界

**看第一段字是什麼**:是這一筆的名字 → 列;是屬性的名稱 → DescriptionList。

| 內容長相 | 用 | 理由 |
|---------------|------|------|
| `[avatar] 名字 + 副標` / `[icon] Label` / `[status dot] 專案名 [count]` | **MenuItem / Family 2** | 一列是一個東西 |
| `Email:user@x.com`、名片裡的「職稱 / 部門 / 到期日」 | **DescriptionList**(方向見它的「Orientation」) | 每一列是「同一實體的 N 個屬性」之一 |

### ❌ 禁止(自刻 = 繞過 anatomy canonical)

- ❌ 浮層內文裡手刻 `<div className="flex items-center gap-3 py-3 hover:bg-neutral-hover">` 當清單的列;只有一兩行也一樣要用零件
- ❌ 手刻 `<div className="grid grid-cols-[120px_1fr]">` 當「標籤:值」
- ❌ 自己發明列的結構(位置取名 `prefix` / `suffix` / `left` / `right`、自己訂 24px 閾值)

寫之前自己查一次有沒有同類的手刻:`rg 'className="flex.*py-[0-9].*hover:bg' packages/design-system/src -g '*.tsx'`、`rg 'grid-cols-\[[0-9]+px_1fr\]' packages/design-system/src -g '*.tsx'`;查到的逐筆看是不是列或「標籤:值」(展示頁的版面格線不算)。

**新的列元件**先用 `element-anatomy.spec.md`「新元件判斷流程」判是哪個 family,再照本檔做,不自己發明規格。

---

## Row primitives 必須共用的結構規格（跨 Family 1 + 2 共用）

### Row primitives 必須共用的規格

- **水平 padding**: 列吃 `--item-px`,由清單容器決定(值與怎麼改只住下方「Token: `--item-px`」);Sidebar 的列直接寫 `px-[var(--layout-space-loose)]`
- **垂直 padding**: 只有一行的列跟同尺寸的欄位一樣高;公式與唯一住處見「列的上下留白」
- **字重**(SidebarMenuButton、TreeItem): `font-medium`(500),**不隨 selected 變**
- **預設文字色**(SidebarMenuButton、TreeItem): `text-fg-secondary`(neutral-8);icon 透過 currentColor 繼承
- **Hover**(有列底色的列;沒有列底色的設定列 / 勾選框列不適用): `bg-neutral-hover` + `text-foreground`,**瞬間切換不做過渡**(owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,user 2026-09-10 拍板「全部瞬間」;機械閘 `hover-instant-invariant.mjs`)
- **Active / selected**: `bg-neutral-selected` + `text-foreground`；字重維持不變，避免 label metrics reflow
- **選中 × 互動疊加**(本格是全家族唯一 owner,消費者不自己發明;出處:user 2026-08-11 對 AI 列的檔案清單(第一列 AI 寫的改法『滑鼠 hover 選中項釘住不變』)回「可以，做到完整完美並自行驗證到完美無誤沒有任何偏移」;鍵盤兩列以各列日期為準):

  | 疊加 | 指示 | 理由 |
  |---|---|---|
  | 選中列 × 滑鼠 hover | `bg-neutral-selected`（**釘住不變**） | 選中列再點沒有效果,滑過不該暗示有。Polaris Navigation、Carbon side-nav 都釘住([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/Navigation.module.css#L300-L308)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/ui-shell/side-nav/_side-nav.scss#L268-L270)) |
  | **未選中列 × 鍵盤焦點／反白** | **畫框**（`focus-ring-inset`，2px 內描邊），底色**不變**（透明） | user 2026-09-09 拍板,原話與判準住 `ds-canonical/references/focus-canonical.md`「規則二」。滑過跟鍵盤框會不會同時出現,看元件搶不搶反白 → 同檔規則一「兩類元件」 |
  | 選中列 × 鍵盤焦點／反白 | **畫框**（`focus-ring-inset`，2px 內描邊）,疊在選中底色上 | user 2026-09-07 原話「A5畫框」。底色已經用來說「選中」,不能再擠進「游標在這裡」。虛擬焦點的選單（cmdk／Radix 反白）**只有鍵盤搬過來時才畫**（`hooks/use-input-modality.ts`；滑鼠點開時已選項不畫框）；真焦點的元件用 `focus-visible:` |
  | 選中列 × 按壓 | 列元件不設按壓底色 | `--neutral-selected-active` 是按壓專屬,唯一消費者是 Button toggle |

  為什麼畫在**裡面**：列撐滿容器寬度，左右沒有 2px 可以往外長(跨元件判準住 focus-canonical「問題二」)。

  消費者：SelectMenu／DropdownMenu（含 RadioItem）／SidebarMenuButton／TreeItem(single)／MenuItem／FileViewer 縮放選單。**TimePicker 的欄不套**:它的游標永遠在選中的那一格上,選中底色就夠了。
- **無 rounded**: full-width fill
- **無 gap 在 items 之間**: items 緊貼(SidebarMenu / TreeView / DropdownMenuGroup 容器不設 flex gap)
- **Size variants**: sm / md / lg 跟 `--field-height-*` family 一致
- **Icon 尺寸控制**: 用 `ICON_SIZE` 常數 `{ sm: 16, md: 16, lg: 20 }` 對齊 `--field-height-*`,並**透過 `size` prop 直接傳給 Lucide icon**(不要用 CSS selector 如 `[&>svg]:size-4`——當 icon 被包在 `h-[1lh]` wrapper 裡時,`>` 直接子選擇器失效,Lucide 會 fallback 到 24px 預設)。MenuItem / TreeView / SidebarMenuButton 都這樣做,新元件照抄
- **Row header(分組標題)**: 用 `MenuItem header={true}` 模式,`font-medium text-fg-muted pointer-events-none` + 與 items **完全相同**的 row geometry(同 px / 同 py / 同 text size)
- **Row header 計數 suffix**(原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):分組標題帶總數時 = **標題靠左、純數字靠右**(space-between,即 suffix slot 位置 `ml-auto`),樣式照「Icon 色彩原則」的 suffix value 那一列(「fg-muted、字體大小與 label 相同」)+ `font-normal` + `tabular-nums`;0 不渲染。**不把數字寫進標題字串**(「Unstarted (2)」)—— 那樣套不了樣式、0 也藏不掉;讀屏名稱與純文字匯出可以用括號形。tab / segmented / 側欄項目的計數走各自的 `badge`,不適用本條。
- **Row message(訊息列,2026-09-08 user 拍板)**: 用 `MenuItem message={true}` 模式——選單裡「不是選項的列」(沒有結果 / 沒有選項 / 載入中)。與 Row header 同族:`text-fg-muted pointer-events-none` + 與 items **完全相同**的 row geometry;差別是**一般字重**、內容**置中**、可帶前綴槽(列圖示尺寸的 `CircularProgress` 等)。必住在 group 裡(見「Group auto-separation」);一列訊息與一列選項等高,不撐最小高度。owner `components/SelectMenu/select-menu.spec.md`「Empty state」;樣式 `components/Menu/menu-item.spec.md`「Message row」
- **可收合 section header 組合 canonical**(原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;**是組法、不是元件**,區塊標題列由產品自己組):
  - (1) chevron = **title 後的 suffix inline action**(非 prefix、非獨立按鈕群)
  - (2) 可選的說明與標題間距用 `--item-gap-label-desc-*`
  - (3) 右邊的操作鈕:只有標題一行時垂直置中
  - (4) 同樣結構的標題列有 2 份以上就抽成共用元件;手刻(Chevron + justify-between + 可點、沒有共用元件)由使用端的檢查攔,特例寫 `@section-header-ok:`
  - 標題列到底下那個有框內容的距離 → `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」

### 整列可點時,誰當那顆控件(2026-09-24 立;本節是全家族唯一 owner,消費者禁自行發明)

**拿到一份列的設計需求,不看既有元件也推得出它該怎麼操作**:先答下面三題設計問題,HTML 怎麼寫是答完之後的後果。不挑一個長得像的元件來抄 —— 抄錯的那一半會壞在鍵盤與讀屏,畫面上看不出來。依據(user 逐字原話)與改寫前從 HTML 限制切入的經過 → `governance/archive/2026-12-23-spec-moved/item-anatomy.md`「整列可點那一節為什麼改成先問設計(2026-09-24)」。

### 第一層(設計):這一串是**一組去處**,還是**一組東西**?

問「使用者對這一項**做**什麼?」

- **一組去處(導覽)**:答「去某個地方」。項目由產品定義,使用者不能改動它。
- **一組東西(資料)**:答「挑它、然後對它做某件事」。項目通常由使用者產生,能被改動、有狀態。

這一刀是各家自己的分類:

| 出處 | 逐字 |
|---|---|
| **Ant Design** 原始碼 frontmatter(釘 6.6.5) | [`components/menu/index.en-US.md#L3-L5`](https://github.com/ant-design/ant-design/blob/6.6.5/components/menu/index.en-US.md#L3-L5):`group: Navigation`,描述 "A versatile menu for **navigation**"<br>[`components/tree/index.en-US.md#L3-L5`](https://github.com/ant-design/ant-design/blob/6.6.5/components/tree/index.en-US.md#L3-L5):`group: **Data Display**",描述 "Multiple-level structure list" |
| **Primer** `content/ui-patterns/navigation.mdx`(釘 2026-09-27 抓到的 main HEAD) | "A tree view **isn't semantically a form of navigation**: it's for **activating an option from a hierarchical list**."([`navigation.mdx#L150`](https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/ui-patterns/navigation.mdx#L150)) |
| **Carbon** tree-view usage「When not to use」(釘 carbon-website `d8783ad2`) | "**As the primary navigation in a product's UI.** Instead, use the UI Shell left panel for product navigation."([`tree-view/usage.mdx#L92`](https://github.com/carbon-design-system/carbon-website/blob/d8783ad2ae3b5e59c58f58311491f8a2c4e62631/src/pages/components/tree-view/usage.mdx#L92))。範圍是「主導覽」,**不是「側邊欄不能有樹」** |

### 第二層(只對「一組東西」問):使用者會不會把這一整串當成**一個東西**來操作?

- **會** —— 一次挑好幾個、在裡面搬移、項目多到要快速跳 → 鍵盤上也是一個東西:整串一個停靠點,進去後用方向鍵。
- **不會** —— 每一筆各自處理 → 預設各自一個停靠點。

答「會」的理由與一手依據住在 `ds-canonical/references/keyboard-model-canonical.md`「先講結論」第 1 種理由;其中是不是樹,用同檔「五條判準」判。列上帶小按鈕的一串,有幾種元件也收成一站(同段第 2 種理由),規則與適用範圍住同檔「列上有小按鈕的一串」。

### 第三層(對每一列問):這一列除了主要動作,還有沒有別的動作?

有 → 那些動作**各自是獨立的目標**,不能被主要動作吞掉(按刪除不該連帶把檔案打開)。沒有 → 整列就是一個目標。

### 實作是**後果**,不是判準

**不要拿這張表來做設計決定**:三層答完,HTML 與 ARIA 只剩一種寫法。

| 設計面的事實 | 被規範堵死的後果 | 規範依據 |
|---|---|---|
| 列裡有**必須被唸出來的狀態**(進度、頭像、多段說明) | 列**不能**是一顆按鈕 —— 按鈕裡的東西會被當成裝飾,進度百分比會消失 | ARIA `button` 的 Children Presentational:"The DOM descendants are presentational. User agents SHOULD NOT expose descendants of this element through the platform accessibility API." |
| 列裡有**可以聚焦的子元素** | 列**不能**是一顆按鈕 | WHATWG HTML `<button>`:"Phrasing content, but there must be no interactive content descendant and **no descendant with the `tabindex` attribute specified**." |
| 這一列是「一個東西的一部分」(第二層答「會」) | 列拿 `treeitem` / `row` / `option` / `gridcell`,**整組只有一個鍵盤停靠點**(列上 roving tabindex,或容器 `aria-activedescendant`) | WAI-ARIA §4.3.1:"Authors MUST manage focus on the following container roles";`composite`:"SHOULD ensure that a composite widget exists as a single navigation stop" |
| 列不是按鈕、又必須能用鍵盤操作 | 列內鋪一顆**覆蓋整列的原生控件**;它看不見,所以焦點框改畫在列上 | `ds-canonical/references/focus-canonical.md`「問題一之二」 |

### 這條程序涵蓋所有情況嗎(逐枝窮舉)

| 第一、二層 | 列裡有沒有要唸出來的狀態 / 可聚焦的子元素 | 列怎麼做 | 本 DS 實例 |
|---|---|---|---|
| **一組去處** | 沒有 | 列 = `<button>` / `<a>`,動作鈕是絕對定位的同層兄弟 | `SidebarMenuButton` |
| **一組去處** | 有 | 列 = 不可點的容器 + 覆蓋整列的透明控件,焦點框畫在列上 | 目前沒有(去處很少帶狀態) |
| **一組東西**,不是整體 | 沒有 | 列 = `<button>` | 產品自組、整列可點、列上沒有別的鈕的頁面列 |
| **一組東西**,不是整體 | 有 | 列 = 不可點的容器 + 覆蓋整列的透明控件,焦點框畫在列上 | `FileItem`(進度條、頭像、滑過才出現的按鈕) |
| **一組東西,而且是整體** | 不影響 | 列拿 `treeitem` / `row` / `option` / `gridcell`,整組一個停靠點 + 方向鍵 | `MenuItem`(選單、下拉的選項)、`TreeItem`(`row`)、`TimePicker` 的欄、`DataTable` 與 `Calendar` 的格 |

所以 `SidebarMenuButton` 與 `FileItem` 做法不同不是選擇:差別只在列裡裝的東西讓列能不能是一顆按鈕。一串有幾個 Tab 停靠點是另一件事,住 `keyboard-model-canonical.md`。
**覺得自己不屬於任何一枝,是第一層沒答清楚,不是要新增分枝** —— 回去問「使用者對這一項**做**什麼」,不是去看別的元件怎麼寫。

### Prefix 垂直對齊:`items-start` + `h-[1lh]` wrapper(**永遠這樣**,不要做例外)

原則的正本(含兩個例外、程式兩層寫法)是 `element-anatomy.spec.md`「第一行中線」;本節只寫清單列的做法。前綴比兩行字還高時不包這一格,照下方「前綴比兩行字高:字對前綴置中」。

外層 flex 一律 **`items-start`**,前綴(圖示 / 頭像 / 勾選框 / 指示器)放在 **`<ItemPrefix>`**(一行高格子 `line-slot shrink-0`)裡:

```tsx
<div className="flex items-start gap-2">
  <ItemIcon icon={Folder} />  {/* 或 <ItemAvatar>;其他內容用 <ItemPrefix> 包 */}
  <ItemLabel>{label}</ItemLabel>
</div>
```

- **為什麼不用 `items-center`**:單行時兩種看起來一樣,字一換行,`items-center` 的前綴會飄到中間;一行高格子讓前綴永遠留在第一行。
- **為什麼 `items-start` 還要一行高格子**:前綴跟字的行高不同時(24 的頭像對 18 的字),不包會對到字的上緣、看起來歪。
- **用 `asChild` 自己組內容也一樣**:前綴用 `<ItemAvatar>` / `<ItemIcon>`(裡面已經包好)或 `<ItemPrefix>`,不手刻 wrapper(下方「asChild pattern 的責任」)。

### 單行截斷 → tooltip(截斷才顯;2026-07-28)

列上名字、說明的**單行截斷**(`truncate` 或 `line-clamp-1`)一定要配「僅實際截斷時顯示」的 tooltip。`<ItemLabel>` 與 `<ItemContent>` 已經內建;手刻字的列要自己接 `useTruncated`。什麼時候用 → `components/Tooltip/tooltip.spec.md`「何時用」;怎麼量、多行為什麼不出 → `truncated-text.spec.md`「何時用 / 何時不用」。

- **Hover-only**:提示掛在字上,那段字**不加 `tabIndex`** —— 選單列的方向鍵焦點在整列上,字再多一個停靠點會打斷它([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/menubar/menu-and-menubar-pattern.html#L60-L65))。鍵盤與讀屏沒有損失:列的名稱本來就念完整文字。
- **限行數的字要能在字中間斷**:沒有空白的長字(網址、檔名、編號)一行放不下就斷開,看得到的最後一行尾端有「…」,不切掉半個字;放得下的字不變,欄寬與選單寬也不變。寫法只有 `lib/utils.ts` 的 `lineClampClass` 一份,元件裡不直接寫 `line-clamp-N`。
- **可換行的字也一樣**:名字、說明、提示這類可以換行的字,裡面沒有空白的長字放不下時在字中斷行、往下多一行,不跑出容器;有空白的字照舊只在空白處換行。兩個界線:放在沒有 `min-w-0` 的 `1fr` 格子裡,長字仍會把格子撐寬,由排版的那一層加 `min-w-0`;Empty 例外,它的外框跟著內容寬,長字也不撐寬,代價是擠到只剩很窄(約 85px 以下)時英文字會斷在字中間。`ItemContent` 的說明(Alert、Toast、FileItem 都用它)與可換行的名字(`labelTruncate={false}`;名片、動態列)、Empty、`FieldDescription` / `FieldError`、Coachmark、`DialogDescription` / `SheetDescription` 由元件做,產品不用寫 class。閘 `scripts/gates/browser/agent-message-overflow-invariant.mjs` I。
- **兩行以上的截斷不出提示**(`descriptionClamp >= 2` / `descMaxLines >= 2`):點進詳情看全文(`../../components/Tooltip/tooltip.spec.md`「何時用」)【AI 推導】。

### 前綴比兩行字高:字對前綴置中

**判準只看高度**:前綴高 > 名字一行 + 間距 + 說明一行(= 「Avatar 尺寸選擇」的「兩行字高」,照這一列實際的字級行高算)→ 改用本節;沒超過 → 下方「24px 閾值對齊規則」。不看它在不在卡片裡、是不是標頭。照表選的清單頭像不會超過(表的第一個條件),只有用 `size` 換一欄才可能。

**做法**:外層照舊 `items-start`,前綴直接放、不包 `h-[1lh]` 那一格(那一格只給沒超過兩行字高的前綴),文字欄 `justify-center` + `minHeight` = 前綴高。字比前綴矮 → 字在前綴高度裡置中(照第一行對齊的話,字頂在上緣、下面留一大片白);字比前綴高 → 文字欄自己長高,前綴留在頂端。

```tsx
<div className="flex items-start gap-3">
  <Avatar size={64} />
  <div className="flex flex-col justify-center min-w-0 flex-1" style={{ minHeight: 64 }}>
    <span>Name</span>
    <span>Subtitle</span>
  </div>
</div>
```

例:ProfileCard 的 64 頭像、FileItem rich 的 48 縮圖、HoverCard repo 卡片的 40 圖示方塊(名字 21 + 2 + 說明 15.6 = 38.6)。

**三個邊界**:

- **說明可以不傳**(例:ProfileCard 的 subtitle):兩行字高照這一種列的名字與說明字級算,不看這次有沒有傳;沒傳時文字欄只剩名字一行,同樣對前綴置中。
- **清單列用 `size` 換一欄**,換完比那一列的兩行字高(例:快速找 sm / md 換 lg = 40 > 35.8):`<ItemAvatar>` 自動做 —— 文字欄 minHeight = 頭像直徑 + 置中,前綴與列尾的對齊盒 = max(兩行字高, 頭像直徑),列跟著頭像長高、頭像不溢進上下留白。換完沒超過的(閱讀 sm / md 換 lg = 44,等於兩行字高)照舊走 24px 閾值。前綴是自己放的縮圖、不是 `<ItemAvatar>` 時元件不會代寫:文字欄照上面的範例,有列尾就把 `<ItemSuffix>` 的高也設成縮圖高,三塊才在同一條中線【AI 推導:照 `<ItemAvatar>` 寫的那三個值】。
- **FileItem rich 有進度條那一態**:文字欄改兩端對齊(名字靠上、進度條靠下;`../../components/FileItem/file-item.spec.md`「Rich layout invariant」)。這是本節的例外,不是 24px 閾值的例外。

DataTable 格子不照本節:頭像對整列中線、列高由表決定(`../../components/DataTable/data-table.spec.md`「十一之一」;lg 的 40 頭像比格子的兩行字 38.6 高一點,中線仍然相同)。

---

## 垂直 padding 歸屬:row 集合不加 py,由外層容器負責

**列的集合**(TreeView 根、SidebarMenu 的 ul、DropdownMenuGroup 的內容)**自己不加上下 padding**,上下呼吸永遠由外層容器給。集合是內容、不是區段:它自己加的話,放進有留白的容器會變成兩層。**新的樹、選單、清單元件都一樣。**

| 列的集合 | 外層容器 | 容器的 py |
|---|---|---|
| `SidebarMenu`、側欄裡的 `TreeView` | `SidebarGroup` | `py-2` + 組間自動分隔線 |
| `DropdownMenuItem` 集合、下拉浮層裡的 `TreeView` | `DropdownMenuContent` | `py-2` |
| `MenuItem` 集合 | `MenuGroup` | `py-2` + 組間自動分隔線 |
| 浮層內文撤掉內距時的清單 | 清單外框自己 | `py-2`(`../overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」) |
| 頁面卡片裡直接放、整列可點的清單 | 卡片,或卡片裡的清單外框(只由一層給);左右都給 0,由每一列自己帶 | `py-2`【AI 推導:照 `../../tokens/layoutSpace/layoutSpace.spec.md` 判準表「每一列自帶左右內距的清單」與本表】 |
| `TreeView`(獨立使用,含展示頁的外框) | 使用端自己的 wrapper | **必須自己加** `py-2`,否則列會貼邊 |

**同一條也管單一 margin**:同一段距離只由一層給(`../../tokens/layoutSpace/layoutSpace.spec.md`「同一段距離只由一層給」)。例:`TabsContent` 自帶上方間距,放進已經有內距的 `DialogBody` 時要寫 `mt-0`(`components/Tabs/tabs.spec.md`「TabsContent 與 TabsList 間距」;hook `check_tabs_content_chrome_body_double_gap.sh`)。

---

## Group auto-separation

所有選單類元件共用的組間設計(`MenuGroup` / `DropdownMenuGroup` / `CommandGroup`;`ContextMenu` 直接用 `DropdownMenuGroup`):

- **每個 group 上下各 8px padding**
- **相鄰 group 之間自動畫 `border-divider`**,使用端不插 Separator —— 把同類項目包進 Group 就好
- **合起來兩組之間 = 8 + 線 + 8**,不多也不少
- **訊息列也住在 group 裡**(沒有結果 / 載入中:`CommandEmpty` 用 `MenuGroup` 包 `MenuItem message`),所以 0 筆時的邊界留白還是同一份 8

### 兩種 CSS 實作(視覺等價,差別在 padding 住哪層)

| | **Pattern A**(Group 自帶 padding) | **Pattern B**(Container 提供邊界 padding) |
|---|---|---|
| 何時用 | 外層容器**沒有** `py-2`(例:`Command.List`) | 外層容器**已有** `py-2`(例:`DropdownMenuContent`) |
| CSS | `py-2 [&+&]:border-t [&+&]:border-divider` | `[&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t [&+&]:border-divider` |
| 實例 | `MenuGroup`(menu-item.tsx)、`CommandGroup`(相鄰線用 `:not([hidden])` 兄弟選擇器:cmdk 把被搜尋濾掉的群組留在 DOM、加 `hidden`) | `DropdownMenuGroup`(dropdown-menu.tsx) |

新的 group 零件只能從這兩種選一種(看外層有沒有 `py-2`),不發明第三種;程式裡註明指向本節。

---

## 連續 item 貼邊合法性(2026-04-22 canonical)

**判準只有一題:這一列平常(沒滑過、沒選中)自己看得到外框或底色嗎?** 看得到 → 列和列之間要有間距;看不到 → 貼著合法【AI 推導,依 user 2026-04-22 問句「真正的不合法是非背景元素卻跟其他元素相鄰,應該是這樣吧？」〔UD-D18〕】。本節管同一組裡的列;組和組之間照「Group auto-separation」。

### 公式(3 條)

1. **每一列都是獨立的卡片 / pill**(底色或邊框 + 圓角 + 不貼容器邊)→ 一定要有間距,不然融成一塊、分不出誰是誰。
2. **每一列都貼滿或透明** → 0 合法;要分隔就用底線、底部進度條或連接線。
3. **兩類混在同一串** → 取較大的那個間距。底線或進度條緊貼卡片的邊時,看起來會變成卡片的一部分。

**卡片列一律有間距**(三種都是:各放一份獨立內容的卡片、元件裡的一串小卡、同一題的選項卡):user 2026-11-17 問(逐字)「卡片列的部分要看情況吧？卡片設計講求視覺對稱才有韻律，反而可能會很類似篩選條件那邊的條件排版」,同日 AI 寫的三種分法 user 回「都照你建議，你的理由合理」。間距的值住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」第 3 題與各元件規格。

**關鍵定義**:
- **standalone card/pill**:平常就有看得到的底色或邊框 + 圓角 + **不貼父容器邊**
- **flush full-width**:item 貼父容器邊、沒有自己的圓角、底色透明或跟父層一樣;靠底線 / 進度條分隔
- **permanent transparent**:平常完全透明,底色只在滑過 / 選中 / 聚焦時出現

### 邊界案例

- **有圓角不代表要間距**:圓角只在滑過或選中才看得到的列,平常是透明的,照樣貼著。
- **滑過、聚焦、選中也不改變分類**:同一時間只有一列有底色(多選靠勾選框、不上底色,見「規則 B」),不會兩塊黏在一起;卡片不管什麼狀態都要間距。
- **字換成好幾行、深色模式也不改變分類**:只看平常看得到的外框或底色。

### 對照表

| Item 類型 | 平常的樣子 | gap |
|-----------|-----------|-----|
| **MenuItem / Select / DropdownMenuItem / SidebarMenuButton / TreeItem** | 透明 | 0 |
| **SelectionItem**(Radio / Checkbox row) | 透明;選中看勾選框、不看列底色 | 0 |
| **DataTable row** | 貼滿 + 底線 | 0 |
| **FileItem `surface=upload-manager`**(rich + compact) | 貼滿、透明(compact 底部的進度條就是分隔線【AI 推導,BL-269】) | 0;列間的距離由兩列各自的上下內距相加(`components/FileItem/file-item.spec.md`「List wrapper canonical」) |
| **FileItem rich `surface=form`** | 邊框 + 底色 + 圓角的卡片 | **≥ 8px** |
| **FileItem compact + bg-secondary**(表單附件) | 底色 + 圓角的 pill | **≥ 4px** |
| **StepItem / Timeline item** | 透明 + 連接線 | 0 |

### 新 item 元件 checklist

開規格時先寫明:平常的樣子是哪一類?是卡片 / pill → 寫「清單外層間距 ≥ X」與理由;是貼滿或透明 → 寫「可以 0」,貼滿的再寫靠什麼分隔。(這題就是原 meta-patterns M16,2026-11-22 降成本題;紀錄在 `ds-canonical/skills/knowledge-prune/references/meta-pattern-history.md`。)檢查:FileItem 清單外層由 hook `check_item_list_gap.sh` 寫入當下擋,其他卡片列靠 design-system-audit dim 21。

---

## 結構:四個獨立 slot

所有列共用這四個位置。對齊只有兩種:**屬於整列的(control、prefix、列尾)對前綴那條線;屬於某一行的(名字後面、行尾)對那一行**:

```
[control?] [prefix?] [content] [suffix?]
    ↑          ↑          ↑          ↑
  跟 prefix   24px     flex-1    三個位置
  同一條線    閾值     min-w-0   (名字後面 / 行尾 / 列尾)
```

| Slot | 用途 | 出現條件 | 對齊規則 |
|---|---|---|---|
| **control** | 選取的機制(Checkbox / RadioGroupItem),是點擊靶子 | 只有 SelectionItem 有;可以跟 prefix 同時存在(勾選框 + 頭像 + 名字) | 跟 prefix 同一條線(「SelectionItem:Control 跟 Prefix 同高度」);沒有 prefix → 第一行 |
| **prefix** | 幫忙認這一列的圖(圖示 / 頭像 / 縮圖) | 可選 | 「24px 閾值對齊規則」 |
| **content** | 名字 + 可選的說明 | 永遠存在 | 佔滿剩餘空間,`flex-1 min-w-0` |
| **suffix** | 字後面的東西(標籤、時間、計數、箭頭、操作) | 可選 | 分三個位置,各有固定對齊 → `row-suffix.spec.md`「列後面的東西:三個位置」(唯一住處) |

**suffix 可以塞什麼**(放哪個位置、怎麼對齊 → `row-suffix.spec.md`「列後面的東西:三個位置」;本表只管種類與點擊語義):

| Suffix 類型 | 可塞? | 說明 |
|-----------|------|------|
| ✅ 唯讀 metadata | Tag / Badge / time / count / value text | 補充 label 資訊,不搶 row click target |
| ✅ 方向指示 | ChevronRight / ChevronDown | 純視覺提示,row 本身仍整列可點 |
| ✅ Inline Action(單一副動作) | `ItemInlineAction`(⋯ 刪除、＋ 加入) | 明確點擊靶子 ≤ 24px,不搶 row click:列的 click 略過落在它上面的點擊(`lib/pointer-press.ts` `pressLandedOnInner`);**不用 `stopPropagation`**(2026-12-04 BL-214:擋了冒泡,頁面上別的非 modal 浮層「點外面關閉」會失效)。列看的是**點到什麼**:按鈕、連結、開關、勾選框、欄位(唯讀的也算,連外框)、可打分的評分、滑桿(連軌道)只做自己的事,停用或載入中的控件點了不做事(清單只有一份:`lib/pointer-press.ts` `ROW_OWN_CLICK`),旁邊的字、鈕之間的空隙照樣是點這一列 |
| ✅ **互動 control(Switch / Checkbox / Select)** | 開關、勾選框 ≤ 24;欄位高的下拉也可以,對齊見 `row-suffix.spec.md` | 要處理點擊語義,見下「互動 control 在 suffix」 |

### 互動 control 在 suffix(Switch / Checkbox / Select)

列尾可以放開關、勾選框、下拉。放哪、對哪條線照 `row-suffix.spec.md`「列後面的東西:三個位置」;開關(sm / md 20、lg 24)與勾選框(16 / 20)都不超過 24,不會撐高那一行。

**點擊語義:整列是唯一可以按的東西。** 點列上任何地方 = 切換這個開關;不做「點列去別頁、點開關才切換」。開關只是畫面(不可聚焦、`aria-hidden`、滑鼠穿過去點到列;少了最後一樣,點在開關上焦點會跑到開關、不在列上),所以**列自己要宣告狀態**:`role="menuitemcheckbox"`(或 `"switch"`)+ `aria-checked` —— 漏了,讀屏完全聽不到開或關。

```tsx
// ✅ 不在 DropdownMenu 裡的 MenuItem:開關只畫狀態,列自己宣告狀態
<MenuItem
  role="menuitemcheckbox"
  aria-checked={dark}
  endContent={<Switch checked={dark} tabIndex={-1} aria-hidden className="pointer-events-none" />}
  onClick={() => setDark(!dark)}
>
  Dark mode
</MenuItem>

// ❌ 列跟開關各做各的
<MenuItem onClick={() => navigate('/settings')} endContent={<Switch checked={dark} onCheckedChange={setDark} />}>
  Dark mode
</MenuItem>
```

**何時用 suffix Switch vs Field horizontal**:

| 情境 | 用 |
|------|---|
| **DropdownMenu 內的 toggle 清單**(檢視選單、顯示選項) | `DropdownMenuCheckboxItem`:單獨一個設定加 `indicator="switch"`,一組裡挑幾個用預設的勾選;外觀怎麼選只看 `../../components/Checkbox/checkbox.spec.md`「選單裡」。`DropdownMenuItem` 裡不自己放 Switch(`../../components/DropdownMenu/dropdown-menu.spec.md`「禁止事項」) |
| 不在 DropdownMenu 裡的 MenuItem | 上方範例 |
| **設定頁一條一條的開關**(不在浮層裡) | `<Switch label description>`(`components/Switch/switch.spec.md`「對齊情境:Settings list vs Form edit」) |

---

## 列後面的東西 → `row-suffix.spec.md`(2026-12-12 抽出,獨立 SSOT)

列的字後面、行尾、列尾放什麼與怎麼對齊,住 `row-suffix.spec.md`(本檔不重述):「列後面的東西:三個位置」「列的右端後綴與內容的最小距離」「滑過才出現的列尾後綴:沒出現不佔位」「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」「列尾移除:要不要先確認」。

---

## 24px 閾值對齊規則(前綴那條線;control 與列尾跟著它)

**核心原則**:前綴對哪條線,由**它自己多高**決定(下表)。同一列裡屬於整列的 control 與**列尾**跟前綴對同一條線;**列尾自己裝了比 24px 高的東西**(欄位高的下拉、28 的角色鈕)也照下表「> 24px」兩列算,有說明就對文字塊中心、不論前綴多大。屬於某一行的東西(名字後面、行尾)對自己那一行,不看本表。

### 公式(prefix slot)

| 內容物高度 | 對齊容器 | 對齊目標 |
|---|---|---|
| ≤ 24px | `h-[1lh]` | 第一行 label 的垂直中心 |
| > 24px(+ 有 description) | `h-[calc(1lh + var(--item-gap-label-desc-<mode>[-lg]) + desc_1lh)]`,desc_1lh = 說明一行的行高(掃描式 caption × 1.3(lg 為 body × 1.3)、閱讀式 body × 1.5) | label + gap + description 文字塊的垂直中心 |
| > 24px(無 description) | `h-[1lh]` | 第一行(沒有文字塊可對齊) |

說明有兩行以上時,仍只算到說明的第一行:前綴(與跟著它的 control、列尾)留在前兩行中間,不跟著整塊文字往下。公式只有一份:`item-anatomy.tsx` 的 `PREFIX_BLOCK_FORMULA`,前綴、control、列尾都讀它,不另寫。

### 名字後面與行尾限 24px 高;列尾可以比 24 高

名字後面與行尾放的東西 ≤ 24px 高(文字、圖示、Tag、Badge、開關、24 的鈕):它們是一行高的盒子(24 的鈕溢出、不撐高那一行)。**列尾可以放比 24 高的東西**(欄位高的下拉、分享名單 28 的角色鈕):它跟前綴用同一條 24px 判準(上表);列尾與行尾不同時出現(`row-suffix.spec.md`「一條限制」)。比 24 高、又不是整列操作的東西(縮圖、疊起來的 badge)**沒有位置可放**:先回本檔補規則再動零件。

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

- **同一份選單 / 名單只用一種頭像**:任一列有說明 → 每一列都用大頭像(沒有說明的那幾列也是)—— 混著用,每一列文字的起點會左右錯開。DropdownMenu / Command 裡的 MenuItem、CheckboxGroup / RadioGroup 裡帶頭像的勾選 / 單選列自動做到(`RowAvatarScope`);以零件自組的清單,每一列都寫 `mode="block"`。沒有說明的那幾列一樣跟著頭像長高、名字對頭像中間(勾選框 / 圓圈也是),不用手寫數字。
- **對哪條線**:> 24px 而且有說明 → 「名字 + 說明」文字塊的中間;≤ 24px 或沒有說明 → 第一行(「24px 閾值對齊規則」)。自己指定小頭像配說明也合法,對第一行。
- **哪些地方照這張表**:MenuItem 的 `avatar`(沒有尺寸欄位,自動選;`menu-item.spec.md`「startIcon vs avatar」)、Checkbox / Radio 選項的 `avatar`(照 `readingMode`,預設閱讀那一列)、以零件自組的列(`<ItemAvatar>`)、DataTable 格子(`DataTableCellContent avatar`:大小頭像跟整張表的對齊走 —— 置中用大頭像(快速找那一列)、靠上用小頭像,不看有沒有說明,見 `../../components/DataTable/data-table.spec.md`「十一之一」)。
- **出處**:user 2026-12-10(逐字)「第三題，我總覺得好像要一律往小的選，因為字高加總不一定等於字的視覺總高？你認為呢」→「可以照你建議」;「建議不要混著用吧？？文字左邊起點對不起來不就會變得亂七八糟？」;「所以頭像規則就會變成根據右側內容會有一翻兩瞪眼的尺寸建議的意思？消費者仍然可以調整？若是的話，確保規則乾淨整齊且SSOT且有邏輯且合理且符合我們一致的設計語言就照你建議」。① ② 兩條與「取 4 的倍數」是 AI 擬的【AI 推導 2026-12-10,user 照建議】。

**列裡怎麼放頭像和圖示**:一律用 `<ItemAvatar>` / `<ItemIcon>` —— 它們讀這一列的尺寸、查上表、外面自動包好 `ItemPrefix`(`mode="block"` 時高度改用上方公式),使用端不寫數字、不包外層。**不要** `import { AVATAR_SIZE }` 自己查表,更不要硬寫 `<Avatar size={N} />`:寫死 24 只對 md,sm 該是 20;以後改尺寸,漏改的那一處就跟別人不一樣。(`check_sidebar_avatar_canonical.sh` r3 擋,範例與使用端都查;要看情境的由 `/product-ui-audit` 判。)標頭列不是清單的列:頭像固定 24(`header-canonical.spec.md` 4.5「Chrome header avatar SSOT」)。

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

### Token: `--item-px`(2026-09-17 codify)

列的**左右內距**,預設 `var(--field-px)`(12)。取自欄位那一段,是為了讓選單的選項跟欄位裡的值落在同一條線上(兩邊都是 1 邊框 + 12 = 13,而選單貼齊欄位左緣,`tokens/elevation/elevation.spec.md`「擺放」第 2 條)。

- **為什麼不讓列直接吃 `--field-px`**:同一個浮層可能同時有欄位與列(欄位顯示面板:搜尋框 12、列 16),直接吃會變成調列就把欄位一起拉走。
- **怎麼改**:在**清單容器**設一次,整棵子樹的列一起換。清單列要跟浮層內文同一條線時,用 `Command` 的 **`gutter="surface"`**(= `--layout-space-loose`,16 / 寬鬆 24;何時用見 `../overlay-surface/overlay-surface.spec.md`),預設 `gutter="field"`。SortableList、Calendar 日期導覽的容器自己設好了。產品改列的內距走 `gutter`,不直接寫這個變數。
- **禁止寫在單列的 `className`**:`CommandItem` 這種兩層結構會讓外層與本層相加(16 + 12 = 28)。閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs`「列前緣對齊標題」。
- **誰吃它**:`menuItemVariants`、`treeItemVariants` 的 `menu` 檔位、選單底部的 `SurfaceFooter`(讓底部按鈕的左緣跟列前緣同一條線;`../overlay-surface/overlay-surface.spec.md`「要對齊誰」,閘 `overlay-footer-gutter-invariant.mjs`)。
- **不管**:Button / Chip / SegmentedControl 的左右內距跟著角色走(`components/Button/button.spec.md`「padding 跟著 role」)。

### Token: `--item-icon-size` / `--item-avatar-size`(2026-05-22 codify)

只有 Sidebar 用的**元件內變數**(不是分類表裡的 token;`../../tokens/token-system.spec.md`「命名」):`SidebarProvider` 把 `ICON_SIZE[size]`(16 / 16 / 20)與 `AVATAR_SIZE.inline[size]`(20 / 24 / 24)寫成 `--item-icon-size` / `--item-avatar-size`,收合時的左內距公式 `(sidebar-width-icon − 前綴寬) / 2` 讀它,讓每一列的前綴中心都落在側欄收合後的中線上。值一定跟著 JS 常數走,不另外寫數字。

**混用時的例外**:開了 `uniformPrefix`、而且圖示與頭像真的混在一起時,圖示的前綴也被撐成槽寬(20 / 24 / 24),所以 `--item-icon-size` 改成槽寬。這個值寫在**每一顆選單列自己身上**,蓋過從外層繼承來的值,不需要 important(`sidebar.tsx`)。

### asChild pattern 的責任——用 helper 元件免除全部負擔

一般用法(`<SidebarMenuButton startIcon={X}>`)由元件自己畫前綴。用 `asChild` 自己組內容時,前綴一樣用零件,尺寸與對齊都由零件負責:

```tsx
// ✅ 零件從 RowSizeContext 自動拿尺寸
<SidebarMenuButton asChild>
  <button type="button">
    <ItemAvatar alt="Alan Chen" color="blue" />
    <ItemLabel>Alan Chen</ItemLabel>
  </button>
</SidebarMenuButton>
```

**禁止事項**(asChild 的內容裡):
- ❌ `<Avatar size={N} />`、`<Icon size={N} />`、`import { AVATAR_SIZE, ICON_SIZE }` 自己查表 → 用 `<ItemAvatar>` / `<ItemIcon>`
- ❌ 手刻 `h-[1lh] shrink-0 flex items-center` 或 `line-slot shrink-0` 的外層 → 零件裡已經有

**寫列元件的人**:支援 `asChild` 時,要用 `<RowSizeProvider value={size}>` 包住整棵子樹(含 Slot 的內容),零件才讀得到尺寸(`SidebarProvider` 已經做了)。Avatar 自己的規格見 `Avatar/avatar.spec.md`。

### Prefix 類型對齊:作用域是「同一 group 內」,不是整個元件

前綴的寬度決定字的起點(圖示 16、頭像 24,差 8)。**只要求同一組裡對齊;跨組不強求。**

| 情境 | 要求 | 理由 |
|---|---|---|
| **同一組、好幾列** | 前綴類型一致(全圖示或全頭像) | 字要排成一條線才好掃 |
| **同一組只有一列** | 沒有對齊負擔,用前綴原本的大小 | 旁邊沒有字可以對 |
| **跨組** | 不對齊 | 每一組的意思不同(主導覽的圖示、使用者的頭像),各有各的份量 |

例:側欄底部只有一列使用者(Alan Chen)→ 用 24 的小頭像,**不為了跟上面的導覽圖示齊左而縮成 16**。這是我們的做法;要整條側欄都對齊,用下一節的 `uniformPrefix`。

### Uniform prefix slot

**預設各組各自對齊;整條側欄都要對齊才打開**(`<SidebarProvider uniformPrefix>`,預設 `false`)。預設不開的理由:分組的節奏本來就在說「這是另一組」,而且使用端沒要求就自己搬動排版,看程式看不出來。

機制:CSS `:has()` selector 在 row-primitive **頂層容器**(`<SidebarProvider uniformPrefix>` / 未來其他 row primitive 的 root)偵測**自己的列**(Sidebar = `SidebarMenuButton`,`data-sidebar="menu-button"`)裡同時存在 `data-prefix-type="icon"` 和 `"avatar"` 後代(由 `<ItemIcon>` / `<ItemAvatar>` 自動標記)時,對自己的每一列套用固定 prefix 槽——跨 menu / 跨 group 所有 label x 統一對齊。同一個容器裡別的 row primitive(例:放在 Sidebar 裡的 `TreeView`,列幾何照 `../../components/TreeView/tree-view.spec.md`「Indent」)與主內容區**不偵測、也不繼承**這個槽(BL-616)。只有一種前綴時不命中,列照原本的寬度,打開也沒有多出來的空白。

### 機制細節

- 頂層容器(`SidebarProvider` 的外層 div)**只在 `uniformPrefix` 打開時**於 inline style 寫候選值 `--item-mixed-prefix-slot`(= `AVATAR_SIZE.inline[size]`,20 / 24 / 24)
- 同一個 wrapper 掛 `sidebar-uniform-prefix`(`../../components/Sidebar/sidebar.css`):選單列裡圖示與頭像兩種都有時,把候選值賦給**每一顆選單列**的 `--item-prefix-slot`(寫在選單列上、不寫在 wrapper 上,所以 wrapper 底下的 TreeView 與主內容區繼承不到)
- `<ItemPrefix>` 讀 `--item-prefix-slot`(預設 `auto`,有值就套槽寬並置中)
- **`--item-prefix-slot` 是跨元件的設定點**,登記在 `../../tokens/token-registry.json`;產品要設定就呼叫公開的 `getUniformPrefixSlotStyle`(頭像槽 20 / 24 / 24),不直接寫名字。候選值 `--item-mixed-prefix-slot` 只有寫它的那一層讀,不登記(`../../tokens/token-system.spec.md`「命名」)

### Per-row-primitive override(不提供,YAGNI)

`SidebarMenu` 沒有單獨關掉的 prop:沒有真實的使用端。出現「整條對齊、但某一個選單不對齊」的具體需求時,再從那個需求推 API(`sidebar.spec.md`「Sidebar 全域 prefix 對齊」)。

### 其他 row primitive 怎麼接

在它自己的頂層容器加同一套(只在頂層偵測一次,中層元件不再做一次 `:has()`):

```tsx
const slotStyle = getUniformPrefixSlotStyle(size)
<div
  style={{ "--item-mixed-prefix-slot": slotStyle["--item-prefix-slot"], ...style }}
  className="has-[[data-自己的列]_[data-prefix-type=icon]]:has-[[data-自己的列]_[data-prefix-type=avatar]]:[&_[data-自己的列]]:[--item-prefix-slot:var(--item-mixed-prefix-slot)]"
>
  {children}
</div>
```

## SelectionItem:Control 跟 Prefix 同高度(不歪斜)

`SelectionItem` 永遠有 control(勾選框 / 圓圈)。**旁邊有前綴時,兩個一定在同一條線**:前綴在第一行,control 就在第一行;前綴是大頭像又有說明(兩行字中間),control 跟著移到兩行字中間。

| 前綴 | control 與前綴的對齊盒 | 結果 |
|---|---|---|
| 圖示 / 小頭像(≤ 24px) | `h-[1lh]` | 都在第一行 |
| 大頭像(> 24px)+ 有說明 | 「24px 閾值對齊規則」的兩行公式 | 都在兩行字中間 |

### 為什麼不是「checkbox 固定在 label 第一行、avatar 自由 block」?

兩個都在字的左邊、緊挨著,高度不同看起來就是歪的;整列都可以點,勾選框往下移不影響操作。

> 什麼時候用 SelectionItem(而不是裸的 RadioGroup / Checkbox)→ `components/SelectionControl/selection-item.spec.md`「何時用」。

---

## 兩種閱讀模式

**判準只有一條:看說明那一行。** 說明是用來認出這一列的短資料(職稱、信箱、編號、檔案大小、到期日)→ **快速找**(`mode="scanning"`);說明是要讀完的句子(訊息預覽、通知內容、選項的解釋;會影響要不要選它的狀態也算,例:挑人的選項寫「目前請假中」【AI 推導】)→ **閱讀**(`mode="reading"`)。不看列放在哪裡、也不看是哪個元件 —— 選單、頁面、對話框都照這一條。

元件只是給了預設:MenuItem(含 DropdownMenu / Command 的選項)快速找、Checkbox / Radio 的選項閱讀。**預設不符合這一列的說明時,自己指定**(這些元件的 `readingMode`;例:勾選列挑人、說明是「職稱 · 團隊」→ 改成 `readingMode="scanning"`)。以零件自組的列由 `<ItemContent mode>` 照這一條選,不寫就是閱讀。同一份清單只用一種:有一列的說明要讀,整份都照閱讀(上下留白與頭像本來就要整份一致)【AI 推導】。

| | 快速找(掃描) | 閱讀 |
|---|---|---|
| **說明那一行** | 認出這一列用的短資料 | 要讀完的句子 |
| **例** | 選單選項、成員名單(整頁或對話框都是)、檔案列、表格格子裡的人 | 對話列表、通知、設定列與表單選項的說明 |
| **名字行高**(外層的列給,`ItemContent` 不設;表格格子不吃這一列,= 表格那一列的第一行行高,`../../components/DataTable/data-table.spec.md`「十一之一」) | `leading-compact` (1.3) | 預設 (1.5) |
| **說明字級** | 降一級(14→12、16→14) | 最小 14(14→14、16→14) |
| **說明顏色** | `fg-secondary` | 同左 |
| **名字 ↔ 說明** | 2px,`--item-gap-label-desc-<mode>[-lg]` | 同左 |
| **名字粗細** | 見下方「名字粗細」 | 同左 |

快速找的說明降一級字級,是讓眼睛先抓到名字(名字是要認的目標、說明是輔助)。卡片與面板的標頭(ProfileCard、詳情面板的標題 + 編號)不是清單的列,字級照各自的規格。

- **出處**:user 對成員名單(逐字)2026-12-09「然後這邊好像也不需要閱讀很久？可能就是快速找人？」、2026-12-10「再來是，成員清單，我目前沒有想到整頁式要用閱讀的情境，感覺都還是以快速查找為主？」;對「閱讀 / 快速找改單一判準」這一題 2026-12-09 回「要我決定的照你建議」。判準的句子(看說明那一行)是 AI 擬的【AI 推導 2026-12-09,user 照建議】。**不用「場景」當判準**(選單 = 掃描、頁面 = 閱讀):對話框裡的成員名單就會判錯。

### 名字粗細

**一條:名單裡的名字 medium,其餘一般;同一份清單每一列一樣。** 不看那一列有沒有說明,也不看列尾是什麼。

| 列上的字 | 粗細 | 例 |
|---|---|---|
| 名單裡的名字:這一列代表的人、檔案、專案、組織 | `font-medium`(`<ItemContent labelClassName="font-medium">`) | 成員名單、分享名單、對話列表與通知列表的人名、廠商名單的公司名【組織是 AI 推導】;表格裡一列就是一個人 / 一個檔案的那一格(成員表的成員、影片庫的影片,`DataTableCellContent` 的第一行包 `font-medium`)。表格格子裡的人只是這一列的某個屬性(議題清單的「指派人」,這一列是議題)不是名單裡的名字 → 一般 |
| 設定列:不論列尾是開關、前往箭頭,還是整列點了進下一頁 | 一般 | 設定頁的「電子郵件通知 ›」「推送通知」+ 開關 |
| 選項:選單選項;勾選 / 圓圈 / 開關後面的字(就算寫的是人名,也是一個選項) | 一般 | DropdownMenu / Command 的選項、Checkbox / Radio / Switch 的選項、勾選列挑人 |
| FileItem 的檔名 | 一般(照舊;用 FileItem 做的檔案清單整份都是 FileItem,不會跟上面第一列混在同一份) | user 2026-12-09「File item 照舊不變」 |

**一列一筆紀錄的標題不在本節範圍**:任務、訊息、簽核單這類一列一筆紀錄的標題,維持現行的一般字重,產品需要時自己加粗。**例外:Calendar 議程的事件標題 `font-medium`**(`../../components/Calendar/calendar-views.spec.md`「議程」事件列【AGENDA-TITLE(定)】,原話見 `../../components/Calendar/calendar-decision-ledger.spec.md`)。出處:user 2026-12-20 對 BL-761 提案(逐字)「可以，BL-761 照這樣結案」;提案原句(逐字)「任務、訊息、簽核單這類一列一筆紀錄的標題，維持現行的一般字重，產品需要時自己加粗。」

- **出處**:user 2026-12-10 提的方向(逐字,問句)「選單之外的名字粗細感覺可以按照成員列表那樣？」。「其餘一般、同一份清單每一列一樣」、設定列算選項、勾選列挑人算選項、表格兩種格的切法,是照這句往下推的【AI 推導 2026-12-10】;表格兩種格:user 2026-12-12 對 BL-453(表格兩種格,甲 = 維持)回「三題可以都照你建議」採納。不用「有沒有說明」「列尾是不是開關」決定粗細:同一份設定清單會一粗一細。
- **外部對照**(2026-12-10 讀,一手):選單外兩行列的名字加重 —— Shopify Polaris ResourceList 範例名字 `fontWeight="bold"`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/pages/examples/resource-list-default.tsx#L41-L43>)、GitHub Primer ActionList 有說明時名字 semibold(<https://github.com/primer/react/blob/b2b9b1cb1193958f790ea5bb6dfaf157ed77d6ac/packages/react/src/ActionList/ActionList.module.css#L649-L656>);不加重 —— Fluent Persona(<https://github.com/microsoft/fluentui/blob/c7502a4a5ce11e7c0c8b924f443b4fcdabf1c7b0/packages/react-components/react-persona/library/src/components/Persona/usePersonaStyles.styles.ts#L219-L222>)、Ant Design List 標題(<https://github.com/ant-design/ant-design/blob/46d76cf4dc7812cf032ed6cf095f91f1bd50e8ce/components/list/style/index.ts#L271-L275>)、Material Web list headline(<https://github.com/material-components/material-web/blob/96dc665cea8e0e03e888b10c2c7d12f9d972399e/tokens/versions/v0_192/_md-comp-list.scss#L112-L113>)。兩邊都有世界級做法(2 家加重、3 家不加),名字那一列照 user 的話。

**名字與說明的 2px 只有一組值**(`tokens/layoutSpace/layoutSpace.css` 的 4 個變體:`--item-gap-label-desc-reading` / `-reading-lg` / `-scanning` / `-scanning-lg`;沒有不帶字尾的版本),改值就全 DS 一起動,前綴對兩行字的公式也讀它:

- **Primitive**:`<ItemContent label description descriptionTone mode size>` 自動選變體、說明字級與行高(`mode` 預設 `reading`)
- **Consumer 消費 2 擇 1**:
  - `<ItemContent>`(預設用這個)
  - 結構用不了 `ItemContent` 時,直接寫 `gap-[var(--item-gap-label-desc-<mode>[-lg])]`
- **偏離 canonical 規則**:自己訂名字 / 說明字級、或結構用不了 `ItemContent` 的元件,要在自己的規格寫明理由。

**閘**:`scripts/gates/static/item-content-leading-coherence.mjs` (B)(PR 必過)擋列裡手寫的名字 + 說明兩行字(第二行是說明的字樣、前面有頭像 / 圖示 / 前綴,或在 `DataTableCellContent` 裡),兩種寫法都沒用就紅;硬寫 `mt-0.5` / `gap-0.5` 也算沒用。卡片與面板的標頭、說明圖的標註不在範圍。刻意手寫(量測探針、閘的對照組)在外層上方三行內寫 `{/* @item-gap-exempt: <理由>;<檔案路徑 / 待辦編號 / commit 或日期> */}`,沒有指標或日期會被 `exemption-expiry-invariant.mjs` 擋下。

### ItemContent primitive 消費表(2026-04-23 盤點)

用 `ItemContent` 的:

| 元件 | 跟預設不同的地方 |
|----------|-----------|
| **FileItem**(rich + compact) | —— |
| **Notice / Alert / Toast** | —— |
| **MenuItem** | `mode="scanning"`;名字與說明可以限行數(`labelMaxLines` / `descMaxLines`) |
| **DataTable**(`DataTableCellContent`) | `mode="scanning"`;名字行高 = 表格那一列的第一行、寬鬆尺寸的說明維持 12(`../../components/DataTable/data-table.spec.md`「十一之一」寫明理由) |
| **ProfileCard** | 名片的名字用 `text-body-lg font-medium`,不截斷 |

用不了、只吃間距變數的(結構限制,不是漏做):

| 元件 | 為什麼用不了 |
|----------|-----------|
| **SelectionItem**、**Switch**(帶名字 + 說明時) | 名字必須是 `<label htmlFor>` 才跟控件關聯;`ItemContent` 畫的是 `<span>` |
| **Dialog**、**Sheet**、**Coachmark** | 標題與說明是各自獨立的零件(讀屏靠它們命名) |
| **DescriptionList** | 用 `<dl>` / `<dt>` / `<dd>` |
| **Steps**(`StepDescription`) | StepLabel 與 StepDescription 是公開的兩個零件,使用端分開寫 |
| **Empty** | 圖示、標題、說明、按鈕垂直置中疊起來,不是一列 |

只有名字、沒有說明的列(Sidebar、TreeView)不需要 `ItemContent`,用 `ItemPrefix` + `ItemLabel`。

### Suffix block formula 的 `2px` 也 tokenize(2026-04-23)

兩行公式裡名字到說明的那 2px 走同一組 `--item-gap-label-desc-<mode>[-lg]`(公式只有一份,見「24px 閾值對齊規則」);改一處,字的間距與前綴、列尾的對齊一起動。

第一行行尾的純文字跟說明同一級字級、沒有說明的列跟名字一樣大(同一份 `descriptionTextClass`;規則住 `row-suffix.spec.md`「列後面的東西:三個位置」「怎麼寫」的行尾字級那一條,本檔不重述)。

---

## Icon 色彩原則

一條統一規則，跨所有元件（本段是正本；顏色的值見 `../../tokens/color/color.spec.md`「文字 / Icon 層級」）：

| 判斷 | 顏色 | 範例 |
|---|---|---|
| icon 代表內容或類別 | **與 label 同色** | Mail「電子郵件」、Settings「設定」 |
| icon 代表危險操作 | **與 label 同色**（text-error） | Trash2「刪除」 |
| icon 純指示方向/展開 | `fg-muted`（neutral-7）—— **適用範圍:選單列 / 清單列與欄位(Select、Combobox 等)**;Pill 家族(Button / Chip / TabsTrigger)的下拉箭頭跟字同色,尺寸與線粗見 `../../components/Button/button.spec.md`「下拉箭頭的尺寸」(BL-043,2026-11-28) | ChevronRight、ChevronDown、ExternalLink |
| suffix value 文字 —— 列尾的目前的值(子選單觸發項,`DropdownMenuSubTrigger` `value`)與分組標題列的計數;行尾的純文字(時間、人數、狀態)不看這一列,字級住 `row-suffix.spec.md`「列後面的東西:三個位置」「怎麼寫」 | `fg-muted`，**字體大小與 label 相同** | "深色"、"已啟用" |
| disabled 時 | `fg-disabled` | 全部統一 |

---

## 狀態圖示

成功、失敗、警告、說明這四種狀態用**實心**圖示:圖形填滿,中間的記號挖空露出底色。形狀與顏色只寫在 `status-icon.tsx` 的 `STATUS_ICON`,DS 的元件都從這一份拿,產品要用時也是匯出的同一份(user 2026-12-24「把整個ds所有用來顯示成功和失敗和警告等類似狀態的圖示都改成solid的那種icon」「顏色應該可以照舊」「但要確保ssot沒有漂移」,同日看過深淺兩張對照圖後定案)。

| 狀態 | 圖示 | 站在同色淡底上(`colorOnSubtle`) | 自己站在白底、灰底上(`color`) |
|---|---|---|---|
| 成功 | `StatusSuccessIcon` | `text-success-text` | `text-success` |
| 失敗 | `StatusErrorIcon` | `text-error-text` | `text-error` |
| 警告 | `StatusWarningIcon` | `text-warning-text` | 沒有這一格:旁邊一定有字,跟字同色 |
| 說明 | `StatusInfoIcon` | `text-info-text` | 沒有這一格:旁邊一定有字,跟字同色 |

- **實心告訴你結果,線框可以按或看說明**:重試、刪除、說明鈕(ⓘ)與內容圖示(信件、設定)維持線框,看形狀就知道按不按得到【AI 推導】。
- **飽和的實心底**(Toast、`appearance="solid"` 的 Alert):跟字同色;深色中性底的成功 Toast 用 `text-success`(`../../components/Toast/toast.spec.md`)。
- **大小**照所在元件的圖示尺寸,16 與 20 都看得清楚。
- **不用這組**:步驟條的節點本來就是實心圓(`../../components/Steps/steps.spec.md`);欄位錯誤只有紅框與紅字,不加圖示(`../../components/Field/field-controls.spec.md`「禁止事項」);「已取消」這類不是好壞結果的狀態用自己的圖示與弱化色。
- **為什麼實心**:16px 的線框圓圈跟旁邊按得到的圖示同重,狀態不夠醒目;填滿後靠整塊形狀就認得出來。五家的狀態訊息都用實心:[Carbon](https://unpkg.com/@carbon/react@1.123.0/es/components/Notification/Notification.js)、[Fluent](https://unpkg.com/@fluentui/react-message-bar@9.7.10/lib/components/MessageBar/getIntentIcon.js)、[Atlassian](https://unpkg.com/@atlaskit/section-message@10.3.1/dist/esm/internal/appearance-icon.js)、[Ant](https://unpkg.com/antd@6.7.4/es/message/PurePanel.js)、[Sonner](https://unpkg.com/sonner@2.0.8/dist/index.mjs);[MUI](https://unpkg.com/@mui/material@7.3.6/Alert/Alert.js) 與 [Polaris](https://unpkg.com/@shopify/polaris@13.9.5/build/esm/components/Banner/utilities.js) 用線框。

**閘**:`scripts/gates/static/status-color-invariant.mjs`(PR 必過)擋 DS 裡另外拿線框圖示表示狀態。

---

## 列的上下留白

每一列自己的上下留白只看一件事:列和列之間有沒有分隔線、外面是不是已經留了白。選單、名單、表單選項、頁面列表都查這一張。單獨一排的大頭像(名片標頭)是卡片的內距,不照這張表。

| 情況 | 上下留白 | 例 |
|---|---|---|
| 列和列之間沒有分隔線(預設) | `(欄位高 − 第一行行高) / 2`:只有一行的列剛好跟同尺寸的欄位、按鈕一樣高;有說明時多出來的就是說明那一行 | 選單、成員名單、對話列表、表單選項 |
| 列和列之間有分隔線(設定頁一條一條的列) | `--layout-space-tight`,最後一列下面不留(底由容器給) | 設定頁、檔案資訊 |
| 這一列是某一塊的標頭,外層已經留了白 | 0 | 留言最上面那一列(頭像 + 名字 + 時間) |

- **公式只住一處**:`../../components/Field/field-wrapper.tsx` 的 `fieldRowPaddingY`。程式裡用 `item-anatomy.tsx` 的 **`ROW_TEXT_PADDING[scanning 快速找 | reading 閱讀][sm | md | lg]`**:字級 + 上下留白一起給,以零件自組的列一律用它(MenuItem、SelectionItem 照自己的 `readingMode` 查同一張,都是它)。
- **大頭像、沒有說明的列**:頭像比字高,列跟著頭像長高 —— 同一條公式把欄位高換成「欄位高與頭像取大的」(`--item-row-min-h`;MenuItem、勾選 / 單選群組自己設,以零件自組的列由 `<ItemAvatar mode="block">` 設在列上)。量測:`scripts/gates/browser/row-suffix-first-line-invariant.mjs` 前綴段「頭像不超出列」。
- **檢查**:`scripts/lint-ds-internal-imports.mjs` 的 `rowPartIssues`(唯一判定)—— 列有頭像 / 名字零件(`ItemAvatar` / `ItemContent` / `ItemLabel`)又寫死上下留白、有分隔線卻用沒有分隔線的公式、左右借 `--field-px`、名單裡有說明的列頭像不是 `mode="block"`。DS 範例由 `scripts/gates/static/story-layer-drift-invariant.mjs` 的 (e) 擋(`@layout-space-magic-ok` 不放行);產品由 `npm run lint:imports` 擋,特例在那一行寫 `@row-parts-ok: <理由>`。
- **有分隔線那一列** = `../../components/DescriptionList/description-list.spec.md`「Horizontal orientation(divided=true)」同一個做法;**最後一列不留、當標頭給 0** = `../../tokens/layoutSpace/layoutSpace.spec.md`「同一段距離只由一層給」。
- **出處**:user 2026-12-10(逐字)「為何不直接套用 select menu item 的高度邏輯？」「這樣反而又不一致了吧？而且select menu item不是有一個運算公式嗎？拿第一行行高來算的公式？你直接拿算好的padding 來套用反而很奇怪吧？」;「此外在設定頁面很常會有一條一條的 item 用分隔線分隔，這種情況我就覺得item上下可以直接用 tight 當內距，這是消費者可以自訂義的範疇，對吧？」;「1.我聽不懂你具體要幹麻，但反正如果是需要靠分隔線才能比較清楚明確劃分的，就會讓 item 上下變成tight間距，此外，感覺 item anatomy也要可以有被消費者客製化的能力，例如把上下左有內距都拿掉拿來作為 comment 的 header 之類的，然後每個 comment 之間可能是 loose的間距，這些都是有可能發生的吧」;「1.規格可以寫但範例不一定要有，其他沒意見」(第二、三列只寫規格,範例不另加)。

### 可以調的地方

消費者可以照情境改下面這幾樣;改的時候守右欄那一條。

| 可以調的 | 預設 | 例 | 改的時候要守 |
|---|---|---|---|
| 上下 | 上一張表 | 留言標頭 0、設定頁有分隔線 `tight` | 同一份清單每一列一樣 |
| 左右 | 選單 `--item-px`(12;容器設成 loose 時 16 / 24)、頁面列表 `loose`(標準 16、寬鬆 24)、放在已經有左右留白的容器裡 0 | 對話框裡的成員名單 0 | 只由一方給:列有整列底色列自己帶,沒有就歸容器(`../overlay-surface/overlay-surface.spec.md`「誰負責左右 gutter」) |
| 頭像大小 | 「Avatar 尺寸選擇」那張表 | `<ItemAvatar size="lg">`(照 lg 那一欄查表;只換欄,不給任意直徑) | 同一份清單只用一種;頭像到文字不超過頭像左邊的留白 |
| 頭像到文字 | 選單 8、頁面列表 12 | —— | 不超過頭像左邊的留白(列自己給的左內距;列給 0 時是容器給的那段)。理由見下方「頁面列表」那一列 |
| 塊與塊之間 | 列貼列(0) | 一則則留言之間 `loose` | 照 `../../tokens/layoutSpace/layoutSpace.spec.md` 的親疏 |
| 已定的例外 | FileItem 有框的大檔案列(rich、`surface=form`)四邊 12 | —— | 照 `../../components/FileItem/file-item.spec.md`「Padding」;user 2026-12-09「File item 照舊不變」 |

- **左右不借欄位那一段**:裸的 `var(--field-px)` 是欄位控件的左右,不是列的(選單的 `var(--item-px,var(--field-px))` 不算借)。檢查見上方「列的上下留白」。

## 消費元件預設

三種列的預設值。上下留白都查「列的上下留白」,頭像都查「Avatar 尺寸選擇」,能調的查「可以調的地方」。前兩張是元件自己帶好的值(產品用元件、不手寫,手寫照擋),第三張是產品用零件自組時照著寫的值。

### MenuItem / DropdownMenuItem（浮層選單）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 沒有分隔線那一列(`ROW_TEXT_PADDING.scanning`) | 單行高度 = field-height，對齊 Button / Input |
| padding-x | `var(--item-px, var(--field-px))`:裸選單 12;容器設成 loose 時 16 / 寬鬆密度 24 | 「Token: `--item-px`」 |
| prefix ↔ content gap | 8px (`gap-2`) | 頭像 / 圖示到文字不超過頭像左邊的留白(12),見「頁面列表」那一列的理由 |
| 右端後綴 ↔ 內容的最小距離 | **= 本列右內距**(裸選單 12) | `row-suffix.spec.md`「列的右端後綴與內容的最小距離」 |
| suffix 之間 | 8px (`gap-2`);子選單指示那一組(目前的值 / badge / 箭頭)4px (`gap-1`) | tag / badge / endIcon / 開關之間;箭頭那一組要更緊 |
| 閱讀模式 | 快速找 | 選單的說明只寫一行短資料(「兩種閱讀模式」) |
| 頭像 | 任一列有說明 → 整份選單大頭像 | DropdownMenu / Command 內建 `RowAvatarScope` |

### SelectionItem（表單 Checkbox / Radio）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 沒有分隔線那一列(`ROW_TEXT_PADDING.reading`) | 單行高度 = field-height，對齊同 size 的 Input |
| padding-x | 無（由外層容器決定） | 表單佈局各異 |
| prefix ↔ content gap | 8px (`gap-2`) | 控件與 label 的標準間距 |
| 閱讀模式 | 閱讀 | 說明是選項的解釋(要讀完的句子) |
| 頭像 | 任一列有說明 → 整個群組大頭像 | CheckboxGroup / RadioGroup 內建 `RowAvatarScope` |

### 頁面列表（以 slot 零件組）

| 屬性 | 值 | 原因 |
|---|---|---|
| padding-y | 「列的上下留白」那張表(沒有分隔線 → `ROW_TEXT_PADDING[快速找或閱讀][尺寸]`;有分隔線 → `tight`;當標頭 → 0) | 跟選單、表單選項同一條公式 |
| padding-x | `px-[var(--layout-space-loose)]`(標準密度 16、寬鬆密度 24);**列沒有整列底色(不能點、滑過不變色)又放在已經有左右留白的容器裡(對話框主體、卡片)→ 0** | 跟頁首的標題、按鈕對在同一條線上(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1、規則 6);固定的 `px-4` 在寬鬆密度會比頁首往外 8,不准再寫(user 2026-12-24「應該要照你建議，而且這是漂移吧？？？？？」)。左右留白只由一方負責:列有整列底色時列自己帶、容器給 0;列沒有整列底色時歸容器、列給 0(`../overlay-surface/overlay-surface.spec.md`「誰負責左右 gutter」) |
| prefix ↔ content gap | 12px (`gap-3`) | **頭像到文字不超過頭像左邊的留白**(列給 `loose`;列給 0 時是容器的左右留白),預設比它小:頭像要看起來屬於自己那段字;等於也合法,大於就不行(頭像離自己的字比離邊還遠,看起來不像同一組) |
| 閱讀模式 | 看說明那一行:成員名單 = 快速找;對話、通知、設定列 = 閱讀 | 「兩種閱讀模式」 |
| 名字粗細 | 名單裡的名字 `font-medium`;設定列一般 | 「名字粗細」 |
| 列尾移除(產品自組清單:專案成員、收件人) | `ItemSuffix` 裡一顆 `<Button variant="text" size="xs" iconOnly startIcon={X} aria-label="移除 {名字}">`,掛 `data-collection-remove`;步驟見下方「列尾移除的寫法」 | 鈕的選法與同列不混用見 `inline-action.spec.md`「Same-row consistency rule(防混用)」;從集合移除不套 `dismiss`(`../../components/Button/button.spec.md`「`dismiss` prop 規則(X close 專用)」) |
| 列尾改權限(分享名單) | 角色選擇器(`Button variant="text" size="sm"` + `ChevronDown` 開 DropdownMenu:檢視者 / 編輯者 / 管理員單選,最下面隔一條線放紅字「移除」→ 先確認);移除後焦點接到下一列的角色選擇器(`focusAfterCollectionRemoval` 的 `selector` 指到選擇器) | 分享名單的常見做法是用角色選擇器取代 ×(出處見下方);範例 `Patterns/Item Anatomy`「分享名單:角色選擇器與移除確認」。頁面上要排序、篩選的成員管理改用表格(`components/DataTable/data-table.spec.md`「何時用」),兩種都合法,由產品選一種統一 |

- **頭像到文字照規格就寫 `gap-3`**:固定 12、不隨密度變(列內的距離是刻意固定值,`../../tokens/layoutSpace/layoutSpace.spec.md`「該用 token(縮放)vs 刻意固定」)。`gap-[var(--layout-space-tight)]` 標準密度剛好同值,寬鬆密度會變 16,不是這一格的值。
- **列尾移除的寫法**:
  - 按下去之前要不要先跳確認框 → `row-suffix.spec.md`「列尾移除:要不要先確認」
  - **移除後焦點用 DS 的公開做法 `focusAfterCollectionRemoval`**(不要自己寫一份):在移除的事件處理裡、更新資料之前呼叫 `focusAfterCollectionRemoval(清單容器, { removed: event.currentTarget, fallback: 清單上方的新增欄位 })` → 下一列的 ×,沒有就上一列的 ×,清空回新增欄位;從列上 ⋯ 選單 / 確認框移除也在那一下呼叫
  - 規則、參數與「列的 key 用資料 id」→ `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」(唯一住所;DataTable 的列是內建接力);範例 `Patterns/Item Anatomy`「列後面的三個位置」第二段
- **檢查認得這張表寫的值**:產品照上表寫 `gap-3` + 左右(`px-[var(--layout-space-loose)]`,或由容器給),以及「垂直 padding 歸屬」要外層自己加的 `py-2`,`check_layout_space_magic_numbers.sh` 都放行(登記在 `../../tokens/utility-registry.json` 的 `page-list-row*`);左右寫成固定的 `px-4` 會擋。改這張表的值時同一次改登記;那支檢查的測試直接讀這張表,兩邊不同就紅。
- **頭像到文字的出處**:user 2026-12-10(逐字)「主要可能是要頭像與右側的距離不要超過頭像與左邊的邊距？然後目前在有頭像的地方通常都是頭像與右側內容的距離會小於頭像左側？當然頭像與右側內容一律維持 field px (12px)的間距好像也不違法，但可能資訊在視覺上的群組關係就會看起來沒有那麼強烈？在像是選單那種小空間可能也會比較浪費空間？」。外部對照(2026-12-10 讀,一手):比左內距小 —— Material 3 Compose ListItem 左 16 / 間距 12(<https://github.com/androidx/androidx/blob/4d516c32ba65f7ea317e515325c85ba6dc1edd43/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ListTokens.kt#L275-L276>)、Atlassian menu 16 / 12(<https://unpkg.com/@atlaskit/menu@11.2.0/dist/es2019/internal/components/menu-item-primitive.compiled.css>)、Carbon Contained List 16 / 12(<https://unpkg.com/@carbon/styles@1.121.0/scss/components/contained-list/_contained-list.scss>)、Ant Design List bordered 24 / 16(<https://github.com/ant-design/ant-design/blob/46d76cf4dc7812cf032ed6cf095f91f1bd50e8ce/components/list/style/index.ts#L111>);相等 —— Fluent TableCellLayout 8 / 8(<https://github.com/microsoft/fluentui/blob/c7502a4a5ce11e7c0c8b924f443b4fcdabf1c7b0/packages/react-components/react-table/library/src/components/TableCell/useTableCellStyles.styles.ts#L60>)、Primer ActionList 8 / 8(<https://github.com/primer/react/blob/b2b9b1cb1193958f790ea5bb6dfaf157ed77d6ac/packages/react/src/ActionList/ActionList.module.css#L517>)、Polaris ResourceItem 12 / 12(<https://unpkg.com/@shopify/polaris@13.9.5/build/esnext/components/ResourceItem/ResourceItem.esnext>);沒有一家比左內距大。所以硬規則寫「不超過」、預設建議「小於」【AI 推導 2026-12-10】。數值不變(選單 12 / 8、頁面列表 16 / 12);2026-12-10 前的理由是「適合較大的 avatar」。
- **角色選擇器的出處**:user 2026-12-09(逐字)「圖一，甚至常見的設計都是用角色選擇器取代X,超級少在這種情況看到x的吧？然後長相又會很接近專案成員表格，雖然兩種設計都合法也合理，端看消費者想要統一成哪一種」;對「分享名單改快速找 + 角色選擇器」回「要我決定的照你建議」。外部對照(2026-12-10 讀,官方說明):Dropbox「Click the dropdown next to a member's name to manage their access. Select Can edit, Can view, or Remove.」(<https://help.dropbox.com/share/set-file-folder-permissions>)、Figma「Click the dropdown next to a user's name to adjust or remove their file access.」(<https://help.figma.com/hc/en-us/articles/360040530793-Remove-or-adjust-access>)、Notion「open the dropdown next to … individuals who currently have access and select Remove.」(<https://www.notion.com/help/sharing-and-permissions>)。

---

## Chevron 方向慣例(位置決定旋轉公式)

箭頭轉幾度**由位置決定**,不看它代表展開還是收合。一個畫面裡兩種位置可以同時出現,各照自己的規則。

| 位置 | Base icon | Open 時 | Rotate 量 | 慣例 | 語意 |
|---|---|---|---|---|---|
| **Prefix**(item 起始,tree disclosure) | `ChevronRight` (`>`) | `v` | `rotate-90` | Tree disclosure | 箭頭指向內容所在 |
| **Suffix**(header 尾端,section trigger) | `ChevronDown` (`v`) | `^` | `rotate-180` | Accordion / section header | 箭頭指示下一個可執行方向 |

**我們的做法**:前面的箭頭緊貼圖示,讀作「這個 item 有子項」(TreeView);尾端的箭頭靠右,讀作「點這裡展開/收合整個 section」(Accordion、側欄可收合的組;shadcn Accordion 也是 180:<https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/accordion.tsx#L37>)。

**禁止**:

- ❌ 位置跟圖示配錯(前面用 `ChevronDown` 轉 180、尾端用 `ChevronRight` 轉 90)—— 讀起來會變成另一種東西
- ❌ 用 ChevronUp / ChevronDown 兩個圖示切換 —— 用旋轉就好,切換會閃

**不是方向切換的例外(2026-12-09)**:字打在欄位裡的下拉欄位(Select 可搜尋、PeoplePicker 單人、Combobox / PeoplePicker 多人 `searchIn='trigger'`)打開時,後綴的 ChevronDown **換成 Search、不轉**,關上換回 —— 打開時那格就是搜尋框,點它不會收起。規則與來源住 `../../components/Field/field-controls.spec.md`「下拉箭頭（Select / Combobox）與類型身份 indicator」;其他欄位的箭頭照本段旋轉。

```tsx
// Prefix(TreeItem)
<ChevronRight className={cn(disclosureIndicatorMotion, isExpanded && 'rotate-90')} />

// Suffix(SidebarGroup collapsible trigger)
<ChevronDown className={cn(disclosureIndicatorMotion, '[[data-state=open]>&]:rotate-180')} />

// 打開浮層的觸發點(Select / Combobox)
<ChevronDown className={cn(overlayIndicatorMotion(open), open && 'rotate-180')} />
```

- **轉多快、什麼曲線不在這裡寫**:箭頭跟它打開的東西同一個時長與曲線,原地展開吃 `disclosureIndicatorMotion`、打開浮層吃 `overlayIndicatorMotion(open)`(`tokens/motion/motion.spec.md`「展開箭頭跟它打開的東西同步」)。
- **旋轉寫在會轉的圖示本身**,看**自己那顆觸發鈕**的狀態(直接父層 `[[data-state=open]>&]` 或命名 group)。不寫 `[[data-state=open]_&]`:那是「任一層祖先打開」,側欄放進 Sheet 時收合的箭頭也會轉。

---

## Inline Action 設計規格 → `inline-action.spec.md`(2026-04-24 抽出,獨立 SSOT)

嵌入 Tag dismiss / Field endAction / Row suffix action 的 icon primitive。完整視覺規格 / API / predicate / Icon 色 / same-row consistency → 見 `patterns/element-anatomy/inline-action.spec.md`。

## 選擇 / 狀態視覺規則

### 規則 A: 用元件既有的 state prop,不要用 className 發明樣式

**元件已經有的狀態 prop(`selected` / `checked` / `disabled` / `pressed` / `active` / `invalid` / `loading` 等),使用端一定用 prop,不用 `className` 疊樣式表達同一個狀態。** prop 背後是同一組顏色與 ARIA 屬性,自己疊樣式會長得跟別的元件不一樣,讀屏也聽不到。

```tsx
// ✅ 用 DropdownMenuItem 的 selected prop
<DropdownMenuItem selected={isActive} onSelect={...}>{label}</DropdownMenuItem>

// ❌ 用 className 自創樣式
<DropdownMenuItem className={cn(isActive && 'font-medium text-primary-hover')}>{label}</DropdownMenuItem>

// ❌ 用錯意思的 prop(這是多選)
<DropdownMenuCheckboxItem checked={isActive}>{label}</DropdownMenuCheckboxItem>
```

寫任何選取 / 狀態樣式之前先查元件的 props。沒有對應的 prop → 先問是不是該補到元件上,確認不用補才用 className。

### 規則 B: 選擇語意必須對應指示器視覺

指示器的長相要對得上選取方式:使用者看一眼就知道「我可以選多個 vs 我只能選一個」。

| Selection Model | Canonical 視覺 | 禁止 |
|---|---|---|
| **多選**(checkbox semantic) | `DropdownMenuCheckboxItem`(方塊勾)、SelectionItem checkbox | radio 圓圈、bg 高亮(無方塊會誤以為單選) |
| **單獨一個布林設定 in dropdown / menu**(開 / 關一個功能) | `DropdownMenuCheckboxItem indicator="switch"`(列尾開關;判準 `../../components/Checkbox/checkbox.spec.md`「選單裡」) | 方塊勾(暗示從一組裡挑)、`DropdownMenuItem` 裡自己放 Switch(兩個互動單位) |
| **單選 in dropdown / menu** | `DropdownMenuItem` 的 `selected` prop → `bg-neutral-selected` 持續選中背景(跟 SelectMenu 單選同一套);或 `DropdownMenuRadioItem`(選中同樣是底色、讀屏念得出選中哪一項),怎麼分照 `../../components/Checkbox/checkbox.spec.md`「選單裡」(d) | **checkbox 方塊**(暗示多選)、**radio 圓圈**(dropdown 不用 radio 指示器,RadioGroup 才用) |
| **單選 as always-visible form control** | `RadioGroup` + `RadioGroupItem`(圓圈) | — |

**下拉裡的單選為什麼不用 radio 圓圈**:它藏在浮層裡,打開只為了換一個值、點了就關,用底色標出目前這一個就夠。圓圈留給一直看得到的 RadioGroup:填表時使用者要掃過所有選項,圓圈讓「這是一組互斥選項」一眼可辨。

---

## 新元件 checklist

建立新的「prefix + content + suffix」元件時,照本檔最前面「列怎麼組、怎麼算」那張表由上往下答一遍,再確認這幾件容易漏的:

1. 用零件組(`<ItemPrefix>` / `<ItemIcon>` / `<ItemAvatar>` / `<ItemContent>` / `<ItemSuffix>`),不手寫對齊的外層;圖示尺寸用 `size` 傳,不用 CSS 選擇器
2. 元件支援 `asChild` 或裡面會放零件 → 用 `<RowSizeProvider value={size}>` 包住所有內容
3. 手刻名字的 span → `min-w-0 flex-1 truncate`,並自己接截斷才出現的 tooltip(「單行截斷 → tooltip」)
4. 列尾動作:選單 / 樹 / 側欄用 `<ItemInlineAction>`,頁面清單用 Button xs(`inline-action.spec.md`「決策樹(2 步)」),不複製滑過底色的寫法
5. 大前綴 + 說明的列,行尾與列尾不同時出現(`row-suffix.spec.md`「一條限制」)
6. 跟表不一樣的地方,寫進該元件的規格並補到「跟上表不一樣的元件」

---

## Recipe + 自我檢查 → `ds-canonical/references/item-anatomy-recipe.md`

建立新的列元件的 7 步與自我檢查,住 `ds-canonical/references/item-anatomy-recipe.md`;規則以本檔為準。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/item-anatomy.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `alert.spec.md`
- `app-shell.spec.md`
- `avatar.spec.md`
- `button.spec.md`
- `calendar-decision-ledger.spec.md`
- `command.spec.md`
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
- `inline-edit.spec.md`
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
- `token-system.spec.md`
- `tree-view.spec.md`
- `typography.spec.md`
