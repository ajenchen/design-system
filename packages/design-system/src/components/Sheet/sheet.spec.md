---
component: Sheet
family: composite
variants: {}
sizes: {}
traits:
  - isOverlay
benchmark:
  - Radix Dialog primitive (shadcn Sheet base): github.com/radix-ui/primitives/tree/main/packages/react/dialog
  - shadcn Sheet(import `Dialog as SheetPrimitive`): github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sheet.tsx#L6
  - MUI Drawer: github.com/mui/material-ui/tree/master/packages/mui-material/src/Drawer
  - Ant Design Drawer: github.com/ant-design/ant-design/tree/master/components/drawer
  - Polaris Sheet: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Sheet
---

# Sheet 設計原則

## 定位

Sheet 是**從畫面邊緣滑入的浮層面板**。**消費者 API = 右側滑入**（`side="right"`，detail panel / 編輯）。`top` / `bottom` / `left` 變體**保留 DS 內部基建用**（例：AppShell 的 Menu 放不下時從 left 滑入的左側浮層,`../AppShell/app-shell.spec.md`「版面規則」§9;2026-10-14 前是 Sidebar 小視口抽屜），消費者 code **禁止傳** `side="top" | "bottom" | "left"`，這些用途需 user 授權〔UD-B04〕（canonical 見 `sheet.tsx` 檔頭「其他 side」段 + showcase `AR35`）。

**實作基礎**：shadcn passthrough——基於 Radix Dialog（`side` variant，非居中 modal）。本 DS 保留 shadcn 原結構 + 橋接 DS token([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sheet.tsx#L53-L69))。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **側邊操作面板**：看完或改完就關的 detail pane、task 編輯 side sheet（開著時還要操作主區 → 右側面板 `AppShellAside`,`../AppShell/app-shell.spec.md`「何時用」；篩選條件用 `Popover`）
- **暫時性內容展示**：notification drawer、cart summary、activity history
- **跟主頁面平行的工作流程**：使用者在主頁看清單，sheet 編輯某一項，不離開清單 context

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 需要集中注意力的確認 / 破壞性動作 | `Dialog` | Dialog 是居中 modal，視覺更聚焦；Sheet 靠邊較輕 |
| 短暫的回饋訊息（成功 / 失敗）| `Toast` | Toast 自動消失，Sheet 需使用者明確關閉 |
| 持久性頁面通知 | `Alert` | Alert 是 inline，Sheet 是浮層 |
| 開著時主區還要能操作 | `AppShellAside`(`../AppShell/app-shell.spec.md`「何時用」) | Sheet 給使用端的唯一形式是右側 modal(`sheet.tsx` 檔頭);不自己傳 `modal={false}` 做出「開著也能點背後」的 Sheet |
| 主導覽外殼 | `Sidebar` | Sidebar 持續存在，Sheet 是暫時浮層 |
| Hover 補充資訊 | `HoverCard` / `Tooltip` | Sheet 觸發是點擊、體積大 |
| 選值 / 選單 | `Select` / `DropdownMenu` | Sheet 太重，選單用專用元件 |

---

## Sheet vs Dialog 的分界

| | Sheet | Dialog |
|---|---|---|
| 位置 | 畫面右側滑入（消費者 API 僅 `side="right"`;top/bottom/left 為 DS 內部基建） | 畫面居中 |
| 視覺重量 | 較輕（單邊） | 較重（四周 overlay） |
| 典型用途 | 側邊工作流程、detail panel | 確認流程、複雜表單 |
| 阻斷感 | 較弱（看得到主頁，但背景點不到；面板開著還要能操作背景 → 頁面內的右側面板 `AppShellAside`） | 強（完全聚焦 modal） |

**判準**：
- **確認、刪除、填的時候不用對照背後清單的表單 → Dialog;要邊看清單邊編輯其中一項 → Sheet**
- **主頁面平行的側邊工作 → Sheet**

---

## Inspector

`Inspector` 提供互動 Controls 即時切換 SheetContent 兩個關鍵維度:`width`(default / 384 / 512 —— 2026-11-15 起是 SheetContent 真的 `width` prop,見「API 補充」;之前是 story 自己的 className 覆寫)、`showFooter`(是否顯示底部 CTA 列);`side` 固定 `right`(消費者 API 只有右側,見「定位」)。內容區由 consumer 決定,Inspector 聚焦容器層級的可試玩 prop。

對應 anatomy story:`Overview` + `Inspector` + 元件特有 `SideMatrix`(消費者只用 `right`) + `ColorMatrix` + `SizeMatrix` + `StateBehavior`。

---

## Padding SSOT

Sheet 的 `SheetHeader` / `SheetFooter` 消費 `SurfaceHeader` / `SurfaceFooter` primitive;`SheetBody` 用 `<ScrollArea>` wrap + 同一套 overlay-surface padding(對齊 DialogBody canonical,SSOT 見 `patterns/overlay-surface/overlay-surface.spec.md`「Body overflow canonical」;上下內距由容器自己給 —— `data-layout-body="fill"`,底依最後一個東西照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4,本規格不寫值)——padding + 分隔線由 overlay-surface own,Sheet 與 Dialog / Popover 共用,避免 token 漂移。Sheet 特有行為:side variant(`top` / `right` / `bottom` / `left`)決定滑入方向 + height/width 響應式策略,padding 本身對齊 overlay-surface canonical。

---

## 關閉按鈕

> **跨家族 SSOT pointer**:SheetHeader 屬 **Padding-based overlay header 家族**;border / padding / dismiss size / tabsSlot 的跨家族視覺契約 SSOT 詳 `patterns/header-canonical/header-canonical.spec.md`。本節僅 codify Sheet 特有 close X canonical。

永遠存在於 SheetHeader 右側(對齊 DialogHeader canonical)。使用 `<Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" />`(讀屏名稱可經 `I18nProvider` 的 `sheet.close` 換字,`../../lib/i18n/README.md`「Fallback chain」),不可移除——使用者永遠需要明確的關閉手段。 標題列操作放 `<SheetHeader actions={…}>`(與 × 之間的分隔線由 SurfaceHeader 放,`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」右側按鈕位)。

**唯一例外 = DS 內部基建的 AppShell Menu 左側浮層**(`side="left"`,不是消費者 Sheet):它是導覽清單,浮層照並排的樣子、不加 ×(並排時本來就沒有 ×;user 2026-10-21 以問句提出這個推論,AI 實測 DS 4 個元件 7 組對照浮層與並排的 × 有無一致,user 2026-10-27 選甲確認),**不放 `SheetHeader`**,明確的關閉手段是點浮層外(遮罩)、Esc、⌘B / Ctrl+B(`../AppShell/app-shell.spec.md`「版面規則」§9;開關鈕被浮層蓋住)。無障礙名稱只給讀屏器的 `SheetTitle`。**禁止**用 `<SheetHeader className="sr-only">` 湊數:× 被裁成看不見卻仍在 Tab 順序,第一個 Tab 停在看不見的鈕上(2026-10-15 r1b 複驗 N2,`../Sidebar/sidebar.tsx` SidebarOverlay)。

**Canonical 來源**:Sheet 是 overlay chrome,corner close X 屬 action group region,必用 Button(非 Inline Action / 非自刻 button)。詳見 `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」+ `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

---

## 空值 / 驗證 / a11y

Sheet 為容器,內容由 consumer 決定;focus trap + Escape close + `aria-labelledby` 由 Radix Dialog primitive 提供。

---

## 禁止事項

- ❌ Sheet 內塞滿全頁複雜流程 — Sheet 是 side surface 不是 page 替代;若內容超過 3-4 個 section / 多步表單,改 navigate 到獨立 route page
- ❌ Sheet 內再開 Sheet(nested side surface)— 視覺空間衝突,user 找不到 escape;改用 Dialog 或 page transition
- ❌ Sheet trigger 用 inline link(非 Button)— Sheet 是 substantive action 不是 navigation,affordance 必須是 Button(可 tertiary / icon-only)。清單 / 表格點一列開明細不在此限(整列就是觸發點,互動照該清單元件的規格)
- ❌ Sheet content 無 title — `aria-labelledby` 必須對應可見 title,SR 否則讀「unnamed dialog」
- ❌ Sheet 用作 Toast / 短暫通知 — Sheet 阻斷 chrome interaction,不適合 ephemeral 訊息;短暫 → Toast / 持久 → Alert / 阻斷 confirm → Dialog
- ❌ 跳過 Radix Dialog primitive 自建 Sheet — focus trap / Esc close / Portal escape 邏輯複雜,自建必漏

---

## 邊界案例

- **Disabled**:Sheet 本身無 disabled state(非互動 control,是 surface container);trigger Button 由 consumer 控 disabled。
- **Loading(panel content loading)**:Sheet 為純容器,不獨立 own loading state。骨架或轉圈怎麼選見 `../Dialog/dialog.spec.md`「狀態處理的職責邊界」。
- **Empty(no content)**:Sheet 必含 title(`aria-labelledby` 強制要求);body 為空時 consumer 應渲 `<Empty>` placeholder,不渲空白 panel。
- **Scroll(body 內容超過視口高度)**:`SheetBody` = `<ScrollArea>`(`flex-1 min-h-0`),超高內容在 body 內部捲動,header / footer 固定不動;consumer 不需自寫 `overflow-y-auto`。
- **誤嵌套降級(nested Sheet)**:禁止事項已禁 nested;若 consumer 不慎嵌套,Radix 的 Esc 與 focus trap 只作用於**最上層** layer(DismissableLayer 只 dismiss highest layer;FocusScope stack 最新 scope active),關閉由上而下逐層。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。`side` 維持 physical direction。
- **Dark mode**:overlay-surface SSOT 自動 adapt(`overlay-surface.spec.md`);Sheet 不獨立 own dark token。
- **Density**:Sheet body density 由 consumer 控(若內含 form / DataTable / Menu 各自有 density 規則);Sheet container 自身不持 density。

---

## 相關

- `../Dialog/dialog.spec.md` — 居中 modal 的對應元件（共用 Radix Dialog base）
- `../Sidebar/sidebar.spec.md` — 持久性導覽（非暫時浮層）
- `../Toast/toast.spec.md` — 短暫自動消失的浮動通知
- `../DropdownMenu/dropdown-menu.spec.md` — 選單類浮層
- Radix Dialog primitive — `@radix-ui/react-dialog`（Sheet 是 side variant）

## API 補充

- **`portalContainer`**(`SheetContent`;2026-10-15):Portal 目的地,預設 document.body。與 `DialogContent` 同名同義(`../Dialog/dialog.spec.md`「`portalContainer`」):放在比視窗小、帶 transform 的容器(模擬瀏覽器畫布、嵌入式預覽)時傳那個容器,`fixed` 定位以它為準,側板與遮罩不跑出容器。DS 內的消費者 = AppShell 的 Menu 左側浮層(`<AppShell portalContainer>` 一路帶到這裡)。
- **`width`**(`SheetContent`;2026-11-15):側板寬(px),只作用在 `side="right"` / `"left"`。不傳 = 預設 `w-3/4 sm:max-w-md`(視窗 75%、640px 以上最寬 28rem,畫面不變);傳了 = `min(width, 75%)` —— 寬照給,但仍不超過畫布的 75%(與預設同一條:旁邊永遠留一段點得到的遮罩;`portalContainer` 時以那個容器為準)。名字與值域照 user「尺寸:甲」(`../../../ds-canonical/references/props-naming.md`「尺寸參數」);依據是決策頁 r9「照既有原則直接做」的「Sheet、Popover 加寬度參數」(**預選、user 未逐字選**,user 只回了 7 題、沒有提出異議)。2026-11-15 前只能寫 `className="sm:max-w-lg"`(沒有型別;className 仍可用)。

## A11y 預設

**ARIA / Pattern**:繼承 Radix `dialog` primitive a11y 預設(role / aria-* / 鍵盤導覽)。**說明綁定**同 `../Dialog/dialog.spec.md`「A11y 預設」說明綁定:有 `<SheetDescription>` 才寫 `aria-describedby`,沒有就不寫(畫面上的說明何時用、長什麼樣照 `../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」標題區)(`../../lib/overlay-description.ts`;2026-10-20 前沒寫說明的側板指向不存在的 id,獨立驗證 OV-15)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/dialog#accessibility)。

**Keyboard 行為**:

- Tab — focus trap 在 sheet 內
- Esc — 關閉;**一次只少一層,焦點所在的控件自己那一層也算一層**(2026-10-01;規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」):側板裡改過的欄位(接 `useFormValidation`)/ 就地編輯中 / 格游標 / 拖曳中 → 第一下 Esc 由控件撤銷、側板不關,第二下才關;**輸入法組字中的 Esc 不關**(那一下是在取消選字)。機制:`SheetContent` 的 `onEscapeKeyDown` 經 `../../lib/overlay-escape.ts` `withOverlayEscape`,規則同 `../Dialog/dialog.spec.md`「A11y 預設」Esc 條
- Shift+Tab — 反向 focus 循環

**Focus**:Radix primitive 自管 focus trap / visible ring(per design-system focus-visible canonical)。**開啟落點退回殼時不畫框**(2026-11-26 修正,產品 canary 回報 C11):body 與 footer 都沒有可聚焦控件時開啟落點退回側板外框本身(`sheet.tsx` `handleSheetOpenAutoFocus`),外框不可操作 → 照 `ds-canonical/references/focus-canonical.md`「E. 浮層程式落點」不畫焦點框(修前畫 2px 框;同 `../Dialog/dialog.spec.md`「開啟落點退回殼時不畫框」;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-shell-ring)。**Restoration(2026-10-01 起 DS 預設;還的時機 = 關閉的那一刻、不等收起動畫,同 `../Dialog/dialog.spec.md`「Focus return」)**:Radix 內建「關閉回焦 trigger」依賴 `SheetTrigger` 的 triggerRef;**controlled-without-trigger**(受控 `open`、沒有 `SheetTrigger` 開的側板,如 AppShell 的 Menu 左側浮層:由 SidebarTrigger / ⌘B 打開)triggerRef=null + 內建 preventDefault 會讓焦點掉 `<body>`(WCAG 2.4.3)—— `SheetContent` 現在**預設**在內容掛上時記下開啟者、關閉時沒有 Radix 觸發點就經 `../../lib/overlay-focus-return.ts` `useTriggerlessFocusReturn` 還回去(待辦總帳 OE29;規則同 `../Dialog/dialog.spec.md`「Focus return」條);consumer 自己接了 `onOpenAutoFocus` / `onCloseAutoFocus` 的(Sidebar 的 Menu 左側浮層 `../Sidebar/sidebar.tsx`:開啟者 = SidebarTrigger 或快捷鍵當下的焦點,沒有 fallback)照舊先跑、擋了預設就勝出(2026-10-14 隨 768 斷點退場的舊消費者列 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。`Sheet`(Root)的 `modal` 經 context 交給 Content(非 modal 點外面收起不搶焦點)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `accordion.spec.md`
- `app-shell.spec.md`
- `date-picker.spec.md`
- `dialog.spec.md`
- `popover.spec.md`
- `scroll-area.spec.md`
