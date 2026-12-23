# context-menu.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/ContextMenu/context-menu.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 為什麼做成元件、命名的查證

規則留在 `context-menu.spec.md`「定位」。

**為什麼做成元件**(user 2026-11-29 逐字:「我們要做的是通用元件」,整段原話記在待辦 BL-077 的證據;據此的判準「世界級普遍有 → 做進元件」【AI 推導】):右鍵選單在世界級是一個獨立零件或選單的一種打開方式 —— Radix 與 shadcn 有 `ContextMenu`(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>、<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/context-menu.tsx>);Ant Design 是 `Dropdown` 的 `trigger={['contextMenu']}`,而且這時自動對齊指標位置(`const alignPoint = !!triggerActions?.includes('contextMenu');`,<https://github.com/ant-design/ant-design/blob/cc3be0d7677e19addfa0a5b50557160b35275adb/components/dropdown/dropdown.tsx#L252>);Fluent 是 `Menu` 的 `openOnContext`(<https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L98>);MUI 用同一個 `Menu` 加 `anchorReference="anchorPosition"` 開在指標位置(<https://github.com/mui/material-ui/blob/e6780ad2aca4dffb311ada5f04ad071d255b4723/docs/data/material/components/menus/demos/context/ContextMenu.tsx#L58-L61>)。2026-12-01 之前 DS 沒有它,唯一的先例是 AgentPanel 入口鈕自組的受控 DropdownMenu + 透明錨點,下游(workspace 分頁右鍵「編輯 / 刪除」)因此做不了(待辦 BL-077)。
**命名**(`packages/design-system/ds-canonical/references/naming-conventions.md` 三重測試)【AI 推導】:(1) 對齊既有詞彙:零件名照 DropdownMenu 那一套的形狀 —— `ContextMenu` / `ContextMenuTrigger` / `ContextMenuContent` 對 `DropdownMenu` / `DropdownMenuTrigger` / `DropdownMenuContent`;項目不另取 `ContextMenuItem` 這類別名,直接用 `DropdownMenu*` 項目(同一個元件不取兩個名字);(2) 世界級用這個詞:Radix 與 shadcn 的 `ContextMenu` / `ContextMenuTrigger` / `ContextMenuContent`(<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/context-menu.tsx>、<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>),Ant Design 的觸發值也叫 `contextMenu`(<https://github.com/ant-design/ant-design/blob/cc3be0d7677e19addfa0a5b50557160b35275adb/components/dropdown/dropdown.tsx#L252>);(3) 不撞名:DS 裡 `ContextMenu` 先前只出現在「未來的 ContextMenu」註解,沒有別的意思。

## 收起時機的推導

規則留在 `context-menu.spec.md`「怎麼收起」。

- **在選單外面捲動(滾輪、手指拖)= 收起**。錨點是固定在視窗上的一個點,內容捲走之後選單會指著別的東西 —— DS 的錨定浮層在錨點不在畫面上時藏起來、不指著別處(`OVERLAY_HIDE_WHEN_DETACHED`,`packages/design-system/src/components/Popover/popover.spec.md`「錨點不在畫面上」、`packages/design-system/src/components/Tooltip/tooltip.spec.md`「邊界狀態」「錨點失去版面」),點錨點量不到「捲走」,改成收起。Fluent 的右鍵選單同一條(「only close on scroll for context」,<https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L375-L376>)。選單自己裡面捲動不算;`modal` 時背景本來就捲不動,不適用。【AI 推導 2026-12-01:非 modal 的右鍵選單只查到 Fluent 這一家的一手做法;Radix ContextMenu 預設 `modal = true`(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>),modal 選單開著時背景不能捲(`ScrollLockWrapper = disableOutsideScroll ? RemoveScroll : React.Fragment`,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L441>),不會遇到這一題】

## 觸發區狀態與長按放開的經過

規則留在 `context-menu.spec.md`「邊界案例」。

- **觸發區的狀態**:開著時觸發區帶 `data-context-menu-state="open"`(關著 `closed`),要讓被右鍵的那一列在選單開著時顯示「目前這一列」由產品自己決定要不要上樣式。**觸發區不寫 `data-state` / `data-disabled`**:合到分頁鈕、切換鈕這類自帶狀態的元件上時,那個元件的選中 / 停用記號照舊(0.1.0-beta.158 規格核對前寫了這兩個,分頁的選中記號被蓋成 `closed`、底線消失);同一個思路見 `packages/design-system/src/lib/toggle-under-tooltip.tsx`(Tooltip 的狀態改掛 `data-tooltip-state`)。
- **打開選單的那一下放開,不選項目**:macOS / Linux 的右鍵在按下時就打開選單、觸控長按打開時手指還在 —— 放開時如果落在選單的項目上,而且離按下的點不到「開始拖曳」的距離(`lib/drag-visual.ts` `DRAG_ACTIVATION_DISTANCE_PX`),那只是放開,**不選項目、選單留著**;用滑鼠按住拖過這個距離到某一項再放開 = 選那一項(按住拖選;觸控長按打開後手指移動照上一條「長按打開後手指沒放開就移動…= 收起」,不是拖選)。不能靠「選單開在指標旁邊、不會蓋到指標」:選單進場時從起始邊滑進來 8px、靠視窗邊時又被往回推,剛打開的幾個影格項目就在指標底下。Radix 的選單項目對「不是在它身上按下」的放開會補一個 click(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L704-L709>),本元件在這一下放開時 `preventDefault` 讓它不補(`context-menu.tsx` `ignoreOpeningRelease`);放開、取消或下一次按下就不再攔(Windows 右鍵在放開後才打開,下一次按下就是新的一下)。【AI 推導 2026-12-07:由上一條「長按之後放開手指」、「開在哪裡」與 DS「拖曳 vs 點擊以放開點離按下點的距離判」推出。這不是照搬升版前的行為:0.1.0-beta.160 按右鍵立刻放開選單留著,但按住 30–60ms 再放開一樣會落在項目上並執行(升版前就有的隱患);0.1.0-beta.161 的依賴升版後,離視窗底 40px 處連按下立刻放開也落在「刪除」上並執行(BL-233 同族回歸)。本條兩種一併擋掉】
