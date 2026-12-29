---
component: Separator
family: self-contained
traits: []
variants: {}
sizes: {}
benchmark:
  - Radix Separator primitive: github.com/radix-ui/primitives/tree/main/packages/react/separator
  - Ant Design Divider: github.com/ant-design/ant-design/tree/master/components/divider
  - MUI Divider: github.com/mui/material-ui/tree/master/packages/mui-material/src/Divider
---

# Separator 設計原則

Separator 是語意分隔元件，用於標示內容群組之間的邊界。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：Radix Separator 的薄包裝(shadcn 同款,[separator.tsx#L5-L16](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/separator.tsx#L5-L16),預設 `decorative = true`;Radix 依這個值決定 role,[separator.tsx#L37-L39](https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/separator/src/separator.tsx#L37-L39))。讀屏念不念見「A11y 預設」。

## 定位

**Separator 只用於 consumer 手動放置的分隔線。** 元件固定結構（header/footer 邊框）和裝飾性邊框不使用 Separator。

## 何時用 / 何時不用（判斷法）

判斷核心：**誰決定「這裡要分隔」？**

### Consumer 手動放 → Separator 元件

Consumer 在 JSX 裡明確放置分隔線的場景：
- `<DropdownMenuSeparator />` 在操作選單項目間（Radix Menu 自有 separator primitive，非 DS Separator）
- `<ButtonDivider />` 在按鈕群組內（raw div，預設裝飾 `role="none"`，非 DS Separator）
- 同一列內容資訊之間的 vertical `<Separator>`(例:文件頁首「作者與更新時間 | 頁數 | 檔案大小」,範例「文件資訊與內文」),維持預設 decorative;旁邊是按鈕的 action region 群組線不在此列,用 `<ButtonDivider />`(見「邊界案例」)(BL-628)

為什麼：要不要分隔由放線的人決定,讀屏要不要念也由放線的人宣告(見「A11y 預設」)。

### 元件自動分隔相鄰群組 → CSS `[&+&]`

元件內部自動在相鄰同類群組間產生分隔線：
- `MenuGroup`:相鄰同類群組之間自動出現 `border-divider` 分隔(見 `menu-item.tsx`)
- `SidebarGroup`:相鄰群組之間自動產生分隔線(見 `sidebar.tsx`)

為什麼：Consumer 只需要思考「分組」，不需要記得放分隔線。CSS 相鄰選擇器無法用元件替代（無處插入 DOM node）。

### 元件固定結構 → CSS `border-t/b border-divider`

元件內部固定存在的結構性分隔：
- Dialog Header/Footer
- Sidebar Header/Footer
- ProfileCard 各 section
- SelectMenu 搜尋框下方
- 產品自己的元件裡**永遠都在**的線(例:「帳單摘要」卡片標題列下方那條):寫在元件裡、用的人不決定要不要 → 同樣算固定結構【AI 推導】

為什麼：這些線是元件自己的結構(像視窗標題列的底線),不由使用端控制,讀屏不需要知道。

### 控件外框 / 容器輪廓 → CSS `border border-border`

視覺裝飾性邊框，不分隔內容：
- Input / Checkbox / Radio 外框
- Card / Dialog 容器邊線

長在元件上但用 `border-divider` 的:DataTable 格線與外框、行事曆格子區外框、Tabs 底線、Sheet 貼著頁面那一側的線。

## Token 規則

| 用途 | Token | 值 |
|------|-------|----|
| 分隔線（content separation） | `--divider`（neutral-4） | 較淡 |
| 控件邊框（container/control edge） | `--border`（neutral-5） | 較深 |

**分隔線一律用 `--divider`，不用 `--border`。** 兩者視覺上接近但語意不同：`--divider` 是「這裡有群組邊界」，`--border` 是「這是元件的邊緣」。

## 禁止事項

- ❌ 元件固定結構的線用 Separator（那是 CSS border 的工作）
- ❌ 分隔線用 `--border` 或 `bg-border`,包括 ButtonDivider 這類使用端放的線（一律 `--divider`）

## 邊界案例

- **Vertical 方向**：`h-full` 取父容器高度——父容器無確定高度（auto）時 separator 高度為 0、不可見；需父容器有確定高度或 flex row 的 stretch 對齊。**例外(toolbar / action region 群組分隔)**:不走 Separator —— 該情境的唯一實作是 `<ButtonDivider />`(`components/Button/button-group.tsx`),線長由「該列最高元件 − inset」自動算,幾何 SSOT → `patterns/action-bar/action-bar.spec.md`「分隔線幾何」段(版面切分 divider 不適用、零 gap)
- **空容器 / 0 寬**：horizontal `w-full` 隨父寬，父寬為 0 時無可見線；Separator 不自帶 min-width / min-height
- **厚度固定 1px**、非互動無 hover / focus——無 size / state 變體（見下「為何無 …」段）
- **縮放時也只有一條線那麼粗**【AI 推導 2026-12-27,BL-359】:1px 用透明邊框撐出來(`h-0 border-t border-t-transparent` / `w-0 border-l border-l-transparent`),顏色照舊由 `bg-divider` 畫。直接寫 `h-px` 的底色塊,瀏覽器縮放 110–175% 時同一頁有的畫成一個像素、有的兩個(0.1.0-beta.167 也是);邊框寬瀏覽器會取成整數個像素。100% 與 200% 逐像素相同。產品照常用 `bg-*` 換色、用 `h-*` / `w-*` 改長短粗細。不用 Separator、自己畫 1px 線的元件(操作選單、指令清單、按鈕群組、側欄分組之間、步驟的連接線)同一種寫法;表格的線全表另有自己的一套(`../DataTable/data-table.css`),不照這條

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

它就是一條固定 1px、固定 `--divider`、不能互動的線,長度由容器決定(`w-full` / `h-full`)。唯一會變的是 `orientation`(horizontal / vertical),由 `Overview` 示範。不加顏色變體:分隔是中性的,上了色會被當成「狀態訊號」。

對應 anatomy story:`Overview`(horizontal × vertical,`--divider` 與 `--border` 的對照)+ `Accessibility`。

---

## A11y 預設

**讀屏要不要念這條線?** 由放線的人用 `decorative` 決定,預設 `role="none"`(純視覺分隔,SR 不朗讀):

- **旁邊的內容自己就分得開 → 維持預設**(`role="none"`,讀屏不念)。例:同一個清單裡項目之間的線,每條都念「separator」只會吵。
- **沒有標題、只靠線分開的兩區 → `decorative={false}`**(`role="separator"`,讀屏會念):拿掉線,讀屏使用者就不知道換了一區。垂直的另帶 `aria-orientation="vertical"`;水平是預設方向,Radix 不輸出這個屬性。

不取得焦點,沒有鍵盤行為([Radix Separator a11y](https://www.radix-ui.com/primitives/docs/components/separator#accessibility))。

## 相關

- `../../tokens/color/color.spec.md` — `--divider` / `--border` token 定義（「邊框 / 分隔」節）
- `../Button/button-group.tsx` — ButtonDivider 實作
- `../Sidebar/sidebar.tsx` — SidebarSeparator（DS Separator 消費者）
- `../DropdownMenu/dropdown-menu.tsx` — DropdownMenuSeparator（Radix Menu Separator）
- `../Menu/menu-item.tsx` — MenuGroup 自動分隔 CSS pattern（`[&+&]:border-t`）
- `../Sidebar/sidebar.tsx` — SidebarGroup 自動分隔 pseudo-element pattern
