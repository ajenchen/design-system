# file-upload.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/FileUpload/file-upload.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 常駐拖入區為什麼不填底色、邊框為什麼瞬間切換的經過

規則留在 `file-upload.spec.md`「四狀態視覺」。

**邊框變色瞬間切換、不過渡**(2026-09-26 待辦總帳 L9「全部瞬間」延伸到外框,user:「確定這樣才是一致設計語言就做」;同一次滑過底色瞬間、外框卻 0.15 秒 = 兩套手感;SSOT = `packages/design-system/src/tokens/motion/motion.spec.md`「hover 回饋不做過渡」)。

**為什麼這裡不填底色**（2026-09-03 user 提問「FileUpload 的邏輯不一樣吧」→ 全掃確認）:本元件是**常駐**拖入區,靜止就看得見(dashed 邊框),使用者是「瞄準它」把檔案丟進來;被拖的是 OS 拖曳影像、DS 管不到,所以回饋只能長在區域上,而換邊框色已足夠。相對地 `AgentFabDock` 的右緣停靠帶是**暫態**區域(靜止不存在、拖曳中才出現),需要 `--drop-target` 整區底色才讀得出範圍,落點回饋則由鈕自己的所見即所得預覽承擔。**兩者共用同一組 token(顏色語言統一),組合不同(情境不同)** —— SSOT 對照表在 `color.spec.md`「Drop target」段。

## 檔案清單兩種接法的明確化(2026-04-24)

規則留在 `file-upload.spec.md`「定位」。

- ❌ **不在 FileUpload 裡自己重刻 FileItem primitives**(自畫 status icon / thumbnail / progress bar / row layout):那些是 `FileItem` 的 SSOT;FileUpload 若內建 list,**必 consume 既有 `<FileItem>`,不 replicate**
  - 2026-04-24 canonical 明確化:DS 提供 dual path — (a) FileUpload own via `files` prop composing FileItem(見「Props 行為」`files`)(b) consumer 自組 `{files.map(f => <FileItem ... />)}` 仍合法
  - 禁止的是「自己重畫 FileItem 視覺規格」(status 色 / thumbnail ratio / progress bar 等),不是「內建 list」本身
  - FileUpload 擁有 upload lifecycle，row anatomy 則直接組合既有 FileItem primitive，避免平行維護第二套 file row

## `openRef` 的命名與逐家對照全文

規則留在 `file-upload.spec.md`「從產品自己的按鈕開檔」。

- **為什麼另開一個 ref、不是改 `ref`**【AI 推導 2026-11-29】:FileUpload 的 `ref` 是外層 `<div>`,DS 元件的 `ref` 都指 DOM 元素(含 TreeView / AgentPanel 用 `useImperativeHandle` 的那幾處,交出去的也是 DOM 元素);把它改成方法物件會讓 `ref` 變成另一種東西。另開一個參數、裡面放一支函式,與 DS 範例既有的寫法同形 —— Calendar 範例的 `createRef`:頁面自己的「建立」鈕經 `createRef.current()` 打開同一個新增對話框(`packages/design-system/src/components/Calendar/_calendar-demo.tsx`)。
- **命名(三重 test)**:(1) DS 既有「`<動作>Ref` 裡放一支函式」= Calendar 範例 `createRef`;DS 的 `open` 是「浮層打開」(Dialog / Popover),系統選檔視窗也是一個浮層,同義。(2) 逐字同名兩家:Mantine Dropzone `openRef`([Dropzone.tsx#L117](https://github.com/mantinedev/mantine/blob/49e2bcbfe10f2b231370cd7761d7e777dcca5f16/packages/@mantine/dropzone/src/Dropzone.tsx#L117))、Yamada UI Dropzone `openRef?: RefObject<() => void>`(註解「Ref to a open function.」,[use-dropzone.ts#L91-L93](https://github.com/yamada-ui/yamada-ui/blob/b8d886d016e62b7043079f989c963d8e7d53d09c/packages/react/src/components/dropzone/use-dropzone.ts#L91-L93),同檔 [#L233](https://github.com/yamada-ui/yamada-ui/blob/b8d886d016e62b7043079f989c963d8e7d53d09c/packages/react/src/components/dropzone/use-dropzone.ts#L233) `useImperativeHandle(openRef, () => open, [open])`);動詞相同、名字不同的是 react-dropzone `open()`([README.md#L242](https://github.com/react-dropzone/react-dropzone/blob/68715174280418b92d3d52ed38744a7857203a84/README.md#L242))。(3) DS 內沒有別的 `openRef`;`open` 布林是狀態、`openRef` 是打開的動作,名字不同不相撞。

**世界級對照**:
- Mantine Dropzone:`openRef?: React.Ref<() => void | undefined>`,註解「A ref function which when called opens the file system file picker」([Dropzone.tsx#L116-L117](https://github.com/mantinedev/mantine/blob/49e2bcbfe10f2b231370cd7761d7e777dcca5f16/packages/@mantine/dropzone/src/Dropzone.tsx#L116-L117))—— 同名同形。
- Yamada UI Dropzone:`openRef?: RefObject<() => void>`,註解「Ref to a open function.」([use-dropzone.ts#L91-L93](https://github.com/yamada-ui/yamada-ui/blob/b8d886d016e62b7043079f989c963d8e7d53d09c/packages/react/src/components/dropzone/use-dropzone.ts#L91-L93))—— 同名同形。
- react-dropzone:`<Dropzone ref>`「will expose the `{open}` prop that can be used to open the file dialog programmatically」([README.md#L242](https://github.com/react-dropzone/react-dropzone/blob/68715174280418b92d3d52ed38744a7857203a84/README.md#L242));同檔:「Browsers only let you open the file dialog from within a short window after a user gesture (a "transient user activation"). Because of this, `open()` must run synchronously in the same event that the user triggered」([#L394](https://github.com/react-dropzone/react-dropzone/blob/68715174280418b92d3d52ed38744a7857203a84/README.md#L394))。
- Polaris DropZone 用受控布林 `openFileDialog`(「Sets the default file dialog state」)配 `onFileDialogClose`(「Callback triggered when the file dialog is canceled」)([DropZone.tsx#L84-L105](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DropZone/DropZone.tsx#L84-L105))—— 不採【AI 推導 2026-11-29】:選檔視窗是系統畫的,受控布林要另配關閉回呼才能歸位,產品只要「打開一次」。

## `fileActions` 的命名與逐家對照全文

規則留在 `file-upload.spec.md`「檔案列的產品動作」。

- **移除鈕固定在最尾端**【AI 推導 2026-11-29】:使用者找移除的位置不因產品動作有幾顆而移動。Ant Design Upload 清單列也是下載在前、移除在後(`{downloadIcon}{removeIcon}`,[ListItem.tsx#L193-L196](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/UploadList/ListItem.tsx#L193-L196)),圖片卡片是預覽 / 下載 / 移除([#L265-L268](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/UploadList/ListItem.tsx#L265-L268))。

- **命名(三重 test)**:(1) DS 已有逐列回傳動作的 DataTable `rowActions?: (row: TData) => React.ReactNode`、FileItem `actions`;FileUpload 的清單項叫 `files` → `fileActions`。(2) Ant Design Upload `itemRender` 的第四個參數 `actions`([index.en-US.md#L67](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/index.en-US.md#L67))、MUI X DataGrid `getActions`([gridColDef.ts#L306](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/models/colDef/gridColDef.ts#L306))。(3) DS 內沒有別的 `fileActions`。

**世界級對照**:
- Ant Design Upload:`showUploadList` 的 `extra?: ReactNode | (file: UploadFile) => ReactNode`(5.20.0 起)逐檔回傳額外內容,與 `fileActions(file)` 同形;另有 `itemRender(originNode, file, fileList, actions: { download, preview, remove })` 整列換掉([index.en-US.md#L67-L77](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/index.en-US.md#L67-L77))—— 本 DS 不開整列換掉(列的長相是 FileItem 的 SSOT,見下方「禁止事項」第一條)。
- MUI X DataGrid:`getActions: (params: GridRowParams<R>) => readonly React.ReactElement<GridActionsCellItemProps>[]`([gridColDef.ts#L306](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/models/colDef/gridColDef.ts#L306))—— 每一列的動作由一支逐列回呼給。

## 檔案清單鍵盤:採路線乙的決定、四份合一與格狀清單的逐家依據

規則留在 `file-upload.spec.md`「A11y 預設 › 檔案清單鍵盤」。

2026-09-25 待辦總帳 B9「路線乙」(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`),user 逐字(附條件同意,條件查證成立記在該列):「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」。
規則與一手依據住 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」;本段只列本元件的按鍵表。
判定與執行 = `packages/design-system/src/lib/roving-list-keyboard.ts`(2026-09-26 與 Sidebar / TreeView / Command 四份合一,待辦總帳〇節「按鍵規則合併」;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只提供「誰是列、列裡有哪些東西」;鍵盤處理掛在捕獲階段(同 Sidebar),`description` 裡放進來的選單鈕按 `↓` 也是換列(批次細節 X6)。列裡若有輸入框,它的方向鍵與空白鍵屬於它自己,`Tab` 仍一下離開。

- 為什麼是 grid:W3C listbox 模式明說選項裡不能互動,「To present a list of interactive elements, see the Grid Pattern」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/listbox/listbox-pattern.html#L31-L33>)。
- 列上多動作時用 grid / row、列的直接子元素是 gridcell:Fluent List「the list item roles should be `grid`, and `row` … each direct child of the `ListItem` component has a role `gridcell`」(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-list/stories/src/List/ListDescription.md#L58>);React Aria GridList 同構(`role: 'grid'` <https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/gridlist/useGridList.ts#L192>、`'row'` / `'gridcell'` <https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/gridlist/useGridListItem.ts#L417-L462>)。
- 容器與列用 `div`,不用 `ul` / `li`:W3C ARIA in HTML 的 `ul` 允許角色不含 grid(<https://www.w3.org/TR/html-aria/#el-ul>),`li` 在清單裡除了 listitem 不准換角色(<https://www.w3.org/TR/html-aria/#el-li>)。

- 驗證:`file-upload.stories.tsx`「檔案清單鍵盤走法驗證」(test-only play;2026-11-29 起清單含產品動作,`→` 依序走過產品動作再到移除鈕)與「頁首開檔與列上動作驗證」(`openRef` 開的是同一個選檔輸入、停用 / 載入中不開;列尾順序;只有 `fileActions` 的清單也是一個停靠點)。

## 拖放高亮改用深度計數的經過(2026-07-06)

規則留在 `file-upload.spec.md`「邊界案例」。

- **拖曳滑過內部子元素**(2026-07-06 深度計數):pointer 移過 Empty 的 icon/title 時 drag-over 高亮不熄滅 — dragenter/dragleave 成對 +1/−1 深度計數,計數 > 0 即維持高亮;不依賴 `e.relatedTarget`(Safari/WebKit 的 dragleave relatedTarget 恆 null,guard 法必失效,故已於 2026-07-06 廢棄換深度計數),避免經典 drag-flicker
