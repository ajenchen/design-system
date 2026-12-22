<!-- Authority/status: governance/planning/registry.json -->
# BL-251 研究:格子裡滑過才出現的鈕,遇到換行或很長的字怎麼排

- 日期:2026-12-06(0.1.0-beta.160 收尾)。研究者:DS 160 子代理。待辦正本:`governance/backlog/items.json` BL-251。
- 起因:換行的標題格(`meta.wrap: true`)滑過時鉛筆出現,用 BL-221 的「出現時內容截斷讓位」把字擠窄 → 字重新換行、整列長高(合回點 6 實量:列高 61 → 82,2 行 → 3 行)。
- user 原話(逐字,2026-12-05 DS 160 session):
  - 「我不喜歡乙，所以正因此原因才會有其他設計系統做出了cell hover 才出現的按鈕是不佔位置的且會有像是 tab item 溢出的那種淡出漸層讓被按鈕蓋住的文字也有淡出效果？」(否決乙 = 預留寬度;方向丙)
  - 「「換行標題格的丙」這個要做成足夠通用吧？例如可以再多一個按鈕，最多兩個按鈕之類的，以及所有hover可以出現按鈕的cell 也都應該ssot,這是這個待辦要研究的吧」
- 方法:只用一手來源 —— 官方原始碼(釘 commit + 行號)、官方文件原文、產品公開頁的 DOM 實測。原始碼用 curl 從 raw.githubusercontent.com 讀,2026-12-06。

## 一、各家怎麼做(一手)

| 產品 / 系統 | 鈕在哪裡、佔不佔位 | 被蓋住的字 | 最多幾顆 | 鍵盤 / 觸控 | 出處 |
|---|---|---|---|---|---|
| Microsoft Fluent 2(`TableCellActions`) | 格裡**絕對定位**、貼右、垂直置中(`position: 'absolute'`、`right: '0px'`、`top: '50%'`、`transform: 'translateY(-50%)'`、`opacity: 0`),不佔位、不擠字 | 鈕的底色 `backgroundColor: 'inherit'` 直接蓋住字(沒有漸層) | 官方範例放兩顆:Edit + More actions | 列 `:hover` 與 `focus-within` 時 `opacity: 1`;`visible` 參數「Can be useful keeping the actions visible when a popout surface is opened」 | 樣式 <https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/library/src/components/TableCellActions/useTableCellActionsStyles.styles.ts#L14-L28>;列的出現條件 <https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/library/src/components/TableRow/useTableRowStyles.styles.ts#L32-L80>;`visible` 說明 <https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/library/src/components/TableCellActions/TableCellActions.types.ts#L10-L16>;兩顆的範例 <https://github.com/microsoft/fluentui/blob/ca03c4c48574f8704f1c1442599a97fef5a12e68/packages/react-components/react-table/stories/src/Table/CellActions.stories.tsx#L94-L97>,說明原文「`TableCellActions` is a container that is visible when the `TableRow`is hovered or when the current focused element is within the row.」(同檔 L127-L128) |
| Shopify Polaris(Navigation `displayActionsOnHover`) | 動作條**絕對定位**在列的右上(`position: absolute; top: 0; right: 0`),不佔位、不擠字 | 動作條左邊一段 32px 漸層(`width: var(--p-space-800)`,`linear-gradient(to right, rgba(0, 0, 0, 0), var(--p-color-nav-bg-surface-hover) var(--p-space-800))`)蓋掉字尾 = 淡出 | `MAX_SECONDARY_ACTIONS = 2`,超過只畫前兩顆並警告「secondaryActions must have a maximum of 2 actions.」 | `&:focus-within, &:hover` 才出現;只在 `--p-breakpoints-md-up`(寬螢幕)藏起來,窄螢幕一直顯示 | CSS <https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/Navigation.module.css#L615-L653>;上限 <https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Navigation/components/Item/Item.tsx#L23> 與 L211-L221 |
| Notion(資料庫表格標題格的 OPEN) | 實測(2026-12-03,公開頁 <https://chocolate-laser-64f.notion.site/1fe1c826760080f68e61c5be7695e0c2>):OPEN 活在絕對定位的浮層(外層 `position: absolute; top: 6px`,內層 `position: sticky; right: 4px`)裡,不佔位;滑過前後截斷框寬 196.3 → 196.3、234.0 → 234.0 不變 | 實心白底蓋住字尾(沒有漸層) | 1 顆 | 未實測 | 量測紀錄(交接資料夾,不進 repo):`tmp/work-2026-11-25-backup/notes/b160/reports/bl221-notion-clickup.md`「Notion」段;官方說明「In tables, hover over your first column and click the OPEN button that appears.」<https://www.notion.com/help/intro-to-databases> |
| IBM Carbon(Data table) | —(講的是列尾 overflow menu 那一欄,不是格內) | — | 「When the overflow menu contains fewer than three options, keep the actions inline as icon buttons instead.」= 行內圖示鈕最多兩顆,三顆以上收進選單 | `overflowMenuOnHover`「to only show the overflow menu on hover and focus」;觸控「persist the overflow menus even if the `overflowMenuOnHover` prop is enabled」 | <https://github.com/carbon-design-system/carbon-website/blob/998144a36a4ccaaa0305c7c9f3a538ca7de96686/src/pages/components/data-table/usage.mdx#L580-L609> |
| Elastic EUI(DataGrid 格動作) | 畫在**格子外**(上緣外面,`position: absolute; bottom: 100%`),不佔格內位置、不擠字 | 不蓋字 | — | 滑過、焦點或浮層開著才畫 | <https://github.com/elastic/eui/blob/0d3be55cd5c232e17a1ea418b9a0fd9f78c5da59/packages/eui/src/components/datagrid/body/cell/data_grid_cell_actions.styles.ts#L38-L41>(BL-221 研究已讀,2026-12-03) |
| Mozilla Firefox(分頁標籤溢出) | —(技術對照:淡出怎麼做) | 字溢出時用 `mask-image: linear-gradient(to left, transparent, black var(--tab-label-mask-size))` 淡化**字本身**,不是疊一層底色 | — | — | <https://github.com/mozilla-firefox/firefox/blob/b3adef4f7c1f5f785f810b1aedf222582a7af6dc/browser/themes/shared/tabbrowser/tabs.css#L967-L978> |
| ClickUp(只讀樣式表,未實測) | 2026-12-03 讀到的樣式表裡,表格格版(`__actions_table-cell`)與自動換行列都是絕對定位 + 漸層淡出;清單 v3 預設是擠字 | 40px 漸層 | — | — | 2026-12-03 紀錄同上 Notion 那一份;**2026-12-06 同一網址的樣式表已改版、找不到那幾條規則,無法重現 → 本結論不採計 ClickUp** |

DS 自己的先例:`../../packages/design-system/src/components/Tabs/tabs.spec.md`「scroll 模式」:「**Mask 不用 gradient overlay**:mask 淡化內容本身 alpha,自動融合任何背景(dark / card / surface);overlay 需寫死背景色會漂移。」淡出寬 = `patterns/horizontal-overflow/horizontal-overflow.tsx` `FADE_WIDTH`(16)。

## 二、結論(對照 DS 既有規則)

1. **格內:鈕浮在字上、不佔位**。查到會把格內動作藏起來的四家(Fluent、Notion、EUI、Polaris 導覽列)都不擠字:三家疊在字上、一家畫在格外。換行的格用擠字,字一定重新換行、列一定長高(BL-251 本身);疊上則列高、換行、截斷位置都不動。→ 方向丙(user 已定)在格內是世界級的多數做法,不是特例。
2. **被蓋住的字淡出,用 mask 不用底色**。Polaris 用漸層底色、Fluent / Notion 用實心底色直接蓋;底色要跟著列的滑過 / 選取 / 試算表區間色走,DS Tabs 已因此定「mask 不用 gradient overlay」,Firefox 分頁也是 mask。→ 沿用 Tabs:mask、淡出寬 16(`FADE_WIDTH`)。**只淡出第一行那一條**(鈕對第一行,第二行以後鈕沒蓋到,不淡)。
3. **最多兩顆**:Polaris 寫死 2、Carbon「少於三個才放行內」、Fluent 官方範例 = 編輯 + 更多。三顆以上的動作收進「⋯」選單(這一顆算在兩顆裡)。user 的「最多兩個按鈕」與三家一致,**不需改上限**。
4. **鍵盤與觸控**:Fluent / Polaris / Carbon / EUI 都是「滑過或焦點在裡面」才出現 —— DS 既有規則(`item-anatomy.tsx` 出現條件:滑過 / **鍵盤**焦點 `:focus-visible:not([data-pointer-focus])` / 裡面的選單開著)已涵蓋,沿用。觸控:Carbon、Polaris 在觸控 / 窄螢幕一直顯示;DS 照 BL-006 user 已定「全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」—— 點一下格 = 滑過,不另客製。
5. **垂直位置**:Fluent 垂直置中、Notion 與 Polaris 貼上緣。DS 既有規則是對第一行(`ItemSuffix` `h-[1lh]`;`data-table.spec.md`「可開啟的文字欄」「鉛筆…換行時在第一行」)→ 沿用第一行。
6. **範圍:只有格(`hoverGroup="cell"`)**。列尾(側欄 / 樹狀 / 選單項)與表頭 ⌄ 是單行截斷,擠字不會重新換行,沒有本題的 bug;BL-221 的一手對照在列尾多數是「不佔 + 擠字」(VS Code、Atlassian、Fluent Tree),表頭照 user 2026-05-06 規則「顯示時 label 截斷讓位」。→ 不擴到 BL-221 全部列尾後綴。表頭算不算 user 說的「cell」列為待 user 題(第四節)。

## 三、DS 三欄 owner 表(M29)

| 候選 owner | 規範原句 / 表列 | 與程式衝突處 |
|---|---|---|
| `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」 | 「格內編輯鉛筆(LinkInput `viewEditAction`:網址格、標題格)…沒出現時不佔位…;出現時內容截斷讓位」 | 換行格出現時字重排、列長高(BL-251)→ 本次把格拆出去,另立一節「格內滑過才出現的鈕:浮在字上」 |
| `packages/design-system/src/patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」 | 「Button iconOnly `variant="text"` `size="xs"`(24、無框;多顆 `gap-2`)」 | 沒寫上限、沒寫排法 → 補「最多兩顆、浮在字上」指向 item-anatomy |
| `packages/design-system/src/components/Tabs/tabs.spec.md`「scroll 模式」 | 「Mask 不用 gradient overlay」 | 無衝突;淡出寬沿用 `FADE_WIDTH` |

## 四、待 user 題(product-ui-ux-decision)

**題 1 單行的格也一起改成「浮在字上 + 淡出」?**(本次已照「所有hover可以出現按鈕的cell 也都應該ssot」一起改,預覽附前後圖請 user 確認)
- 變化:網址格、沒有換行的標題格,滑過時字尾從「…」截斷讓位(BL-221,user 2026-12-03 選「跟列尾一樣出現時擠字 (Recommended)」)變成「字不動,鉛筆蓋在字尾、字尾淡出」。
- 各家:Fluent / Notion 單行也疊上(上表);擠字的實例只有 ClickUp 公開清單(2026-12-03 實測 −28px)。
- 建議:一起改(一條規則、格內不分單行 / 換行;單行若維持擠字,同一張表網址欄與換行標題欄滑過的樣子不同)。依據是 user 12-05 原話「所有hover可以出現按鈕的cell 也都應該ssot」【AI 判讀:把「SSOT」讀成同一種排法】。

**題 2 表頭的欄位選單 ⌄ 算不算「cell」?**
- 現況:表頭 label 單行截斷,⌄ 照 user 2026-05-06 規則「不顯示時不佔位,label 取得整個 header width;顯示時 label 截斷讓位」(`data-table.tsx` 表頭註解),沒有換行 bug。
- 各家:MUI X 表頭選單鈕滑過時寬 0 → auto(擠字,<https://github.com/mui/mui-x/blob/5f6a93fde7954fe1105cb36598e5828d0d97056f/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L546-L557>);AG Grid 舊版、Material 預留(BL-221 研究)。
- 建議:維持(user 自己的 05-06 規則;不在本次改動)。
