# menu-item.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Menu/menu-item.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## `startContent` 的由來

規則留在 `menu-item.spec.md`「結構」。

**`startContent`（2026-07-10 加，WM TypeIcon 彩色徽章需求）**：LucideIcon / Avatar 表達不了的自訂 leading 視覺（類型徽章 = 彩底方塊 + glyph、status 組合點等）。**渲染在同一個 prefix 對齊容器內——佔位與排列邏輯跟 startIcon 一模一樣**（gap / 24px 閾值對齊 / shrink 全繼承 `itemPrefixAlignVariants` SSOT，零平行 layout），consumer 唯一責任是節點尺寸對齊 `ICON_SIZE[size]`（sm/md=16px、lg=20px）。與 `endContent` 對稱（同為自訂 ReactNode slot）。disabled 時容器套 `opacity-disabled`（對齊 `tag` / `endContent` 自訂節點同款處理;**與 `avatar` 不變暗的分界**:Avatar 有自己的 self-dim 體系〔`fieldCtx.disabled` 觸發,同一顆 `opacity-disabled` token,avatar.spec.md「Disabled」段〕,MenuItem 非 Field context 故不觸發;startContent 是任意 consumer 節點、無任何 DS context 可自 dim → 容器套 opacity 是唯一可靠機制。放頭像請用 `avatar` prop 非 startContent）。**公開入口**(MenuItem 本身是內部元件):`SelectMenuOption.startContent`(Select / Combobox 的選項資料,`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「Option schema 增項紀錄」)、DropdownMenu 四種 item(Item / SubTrigger / CheckboxItem / RadioItem 的 `startContent`)、`CommandItem` 的 `startContent`。類型方塊每種 size 的邊長、圖案大小、圓角、筆畫待 C5 定案。

## 三個前綴參數的外部對照

規則留在 `menu-item.spec.md`「startIcon vs avatar vs startContent(怎麼選)」。

**為什麼三槽而不是一個 ReactNode 口**:合成一口(Atlassian `iconBefore: ReactNode` 式,https://cdn.jsdelivr.net/npm/@atlaskit/menu@11.0.5/dist/types/types.d.ts)會失去前兩槽的自動行為 —— 每個 consumer 都得自己記尺寸、自己處理 disabled、自己接 hoverCard = 漂移溫床。世界級同構:MUI List 正是三分 —— [`ListItemIcon`](https://mui.com/material-ui/api/list-item-icon/) 與 [`ListItemAvatar`](https://mui.com/material-ui/api/list-item-avatar/) 是**兩個獨立 wrapper 元件**、任意節點則直接放 —— 我們用 props 表達同一套分工。

## 後綴段落的舊標題與改法

規則留在 `menu-item.spec.md`「後綴的位置與對齊(`tag` / `endContent` / 開關)」。

- 2026-12-09 前本段標題是「Suffix 對齊(實作限制)」,寫「後綴寫死一行高、對第一行」;大頭像 + 說明、右邊只有 `endContent` / 開關的列,列尾由第一行改跟頭像(DS 內沒有這種列的範例,畫面不變);同一列還有 `tag` 的照舊在第一行。

## 選中時滑過不換底的外部對照

規則留在 `menu-item.spec.md`「狀態」。

| **selected × hover（疊加）** | `--neutral-selected`（**selected 勝,釘住不變**） | foreground | owner = `item-anatomy.spec.md`「選中 × 互動疊加」格(2026-08-11 全家族統一)。2026-07-04 Q2:bg 是唯一選中指示器,hover 不得洗掉;code = selected 時關 hover bg(menu-item.tsx)。對齊 Ant Menu `:not(-item-selected)`(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/menu/style/theme.ts#L100-L104)/ VS Code list `:hover:not(.selected)`(https://github.com/microsoft/vscode/blob/37a810122e886264b40e69a0c505b5a92e6f3a18/src/vs/base/browser/ui/list/listWidget.ts#L988-L989)|
| **鍵盤焦點／游標（未選中）** | transparent（**不上底色**）+ **畫框**（`focus-ring-inset`,2px 內描邊） | foreground | owner = `ds-canonical/references/focus-canonical.md` 規則二。**user 2026-09-09**「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11)。hover × 游標:本節點拿真焦點時底色 + 框都在;巢在 CommandItem／DropdownMenu 裡時依反白來歷二擇一(滑鼠搬的 = 底色、鍵盤搬的 = 框)—— owner = focus-canonical 規則一「兩類元件」,本格不重述([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/menu/style/theme.ts#L100-L104)、[來源](https://github.com/microsoft/vscode/blob/37a810122e886264b40e69a0c505b5a92e6f3a18/src/vs/base/browser/ui/list/listWidget.ts#L988-L989)) |
| **selected × 鍵盤焦點（疊加）** | `--neutral-selected` + **畫框**（框疊在選中底色上,`focus-ring-inset` 2px 內描邊） | foreground | 同上 owner。**2026-09-07 user 在 A5 選了畫框**(原話「A5畫框」):底色已被選中佔走,再深一階等於把兩個意義塞進同一個通道;原 `--neutral-selected-focus` 已退役 |

## 停用時每一段只變淡一次的外部對照

規則留在 `menu-item.spec.md`「選中指示器」。

disabled 時：文字（label / description）與 `startIcon` 套 `fg-disabled`；`checkbox` 套用自身 `disabled` 樣式（非 `fg-disabled`）；`tag` / `endContent` 等行尾、列尾裡的文字與圖示一樣換 `fg-disabled`(跟名字同一個灰),自帶顏色的元件(標籤、徽章、開關)與 `startContent` 沒有字色可換,整塊套 `opacity-disabled`;每一段只變淡一次,不又換色又降透明（自訂節點自帶配色、不能硬換字色,降透明是唯一通用機制;MUI 佐證:disabled MenuItem 整列 root 直接套 `opacity: disabledOpacity` 連 avatar 都 dim(https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/MenuItem/MenuItem.js#L118-L120) — 我們比它細粒度）；`avatar` 在 MenuItem 內不變暗（Avatar 僅在 disabled Field wrapper context 內自 dim，MenuItem 非 Field wrapper）。

## `MenuFooter` 退出「全選」的經過

規則留在 `menu-item.spec.md`「Footer（列式）」。

`MenuFooter` 提供固定底部區域（`border-t` + `py-2`，**左右內距 0**）。

**它屬於「列式 footer」**——判準與配方的 owner 在 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`
「底部區域:按鈕列 vs 列式」：底部內容**需要鋪滿容器兩側**（整條可點、整條有滑過底色）時用它，左右 gutter 由列自己帶
（`--item-px`）；底部放的是**按鈕**時改用 `SurfaceFooter`,而且那顆 `SurfaceFooter` 要覆寫成同一行 `px-[var(--item-px,var(--field-px))]` —— 選單沒有 header,footer 的左緣要對齊的是列(判準 owner:`packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「要對齊誰」)。同配方的另一個住所是 `components/Sidebar/sidebar.tsx`
的 `SidebarFooter`（放帳號入口那一列），兩者都正確，要改配方兩邊要一起改。

**2026-09-17 起不再用於「全選」**：SelectMenu 的多選全選已依 user 選 A 案(原話(逐字)「選A,然後不用計數，因為field control 內可以一目了然數目」,登記簿 UD-H15)改成 `SurfaceFooter` + 兩態按鈕
（底部放的是按鈕不是列），見 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`。

典型用途：需要永遠置底、且**整條要鋪滿**的常駐列（Sidebar 帳號入口是同配方的代表）。
