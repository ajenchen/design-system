---
component: FileUpload
family: self-contained
variants:
  dropzone:
    when: "預設 — 大型 dashed 拖放區;「拖放有價值」+ 主要上傳區(drag + click)"
    world-class: ["Ant Upload.Dragger", "Polaris DropZone"]
  button:
    when: "form 內單欄 / 空間省 / 與其他 field 並列 — 緊湊 Button 觸發(click-only)"
    world-class: ["Ant Upload(button list)"]
sizes: {}
traits:
  - hasInteractiveStates
benchmark:
  - Ant Design Upload: github.com/ant-design/ant-design/tree/master/components/upload
  - Polaris DropZone: github.com/Shopify/polaris/tree/main/polaris-react/src/components/DropZone
---


# FileUpload 設計原則

## 定位

FileUpload 是**拖放 / 點擊上傳區塊**——可拖曳檔案進入或點擊觸發檔案選取浮窗。核心職責是「上傳觸發 + 拖放偵測」。

**檔案清單兩種接法都合法**:傳 `files`,由本元件組合 `FileItem` 渲染;或 consumer 自己組 `{files.map(f => <FileItem … />)}`。兩種都不重畫單筆檔案列 —— 狀態圖示 / 縮圖 / 進度條 / 列排版屬 `FileItem` 的 SSOT。

**實作基礎**:自建 — native HTML5 `<input type="file">` + 瀏覽器原生 drag-and-drop event(dragenter/dragover/dragleave/drop)。用 native input 是為了保留檔案選取語意與瀏覽器安全邊界;drag state 只增補同一 input contract。結構取自 Ant Design `Upload.Dragger`([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/upload/demo/drag.tsx#L6-L44)),視覺狀態是 DS 自訂(見「四狀態視覺」)。

**Layout Family**:非上述 family — self-contained primitive(獨立拖放區視覺,無 slot 結構)。

---

## 何時用

- **單檔上傳**(頭像、大頭照、PDF 履歷):`multiple={false}`(預設)
- **批次上傳**(相簿、檔案附件、批次匯入):`multiple={true}`
- **拖放支援為 UX 加分**(圖片、檔案):pointer + touch 都能用

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 純文字輸入(無檔案) | `Input` / `Textarea` | FileUpload 只處理二進位檔 |
| 跟其他欄位並列(表單內、空間省),或只要點擊選檔、不需拖放 | **`<FileUpload variant="button">`** | 大塊拖放區會破壞欄位節奏,只在「拖放有價值」才划算;button variant 共用同一套上傳邏輯與檔案清單 |
| 大量並列上傳多欄(頭像 × 10) | FileItem inline + inline Upload | dropzone 體積大,不適合密集並列 |

---

## 四狀態視覺(world-class dropzone 慣例)

| data-state | 情境 | 視覺 |
|------------|------|------|
| `idle`(預設) | 使用者未互動 | dashed `border-border`（**元件邊框 `--border`,非 `--divider` 分隔線**）+ surface 底 |
| `hover` = `drag-over`（**統一,純 border-driven,對齊 Ant Dragger `colorPrimaryHover`**(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/upload/style/dragger.ts#L43-L49))| 游標懸停 / 拖檔進入 | **`border-drop-target-border`**（DS「可放下的區域」配對,= `--primary-hover`,2026-09-03 起與 `AgentFabDock` 停靠帶共用同一組 token;只變邊框）+ 底維持 surface（不變 bg）。state 信號靠邊框,非底色;兩態同視覺 |
| `loading`(**deferred**:唯一用途「無清單單檔 / 頭像替換」的場景還沒定義,範例只呈現其他三態;prop 保留)| `loading` prop 為 true | CircularProgress 取代內容、`cursor-progress`、aria-busy=true。有清單的 flow 進度一律走 FileItem 自身的 progress bar(uploading status);內建 list 仍 `surface=form`(dropzone 非獨立浮層 upload manager,見 file-item.spec.md「upload-manager 浮層面板 composition」)|
| `disabled` | `disabled` prop 為 true | **語意 token(非 opacity — dashed outline surface 走 DS outline-disabled 慣例)**:`bg-disabled` 底 + 邊框不變色 + 文字/icon → `fg-disabled`(由 `<Empty disabled>` 控,icon-circle 維持 muted)+ `cursor-not-allowed` |

**尺寸**:寬填滿容器、高由內容決定(不寫死);外框 2px dashed,四邊內距 `--layout-space-loose`。

**拖曳的外框**:拖著時才變成停用或載入中的,離開或放開之後照樣算結束,恢復後外框不會一直亮著。【AI 推導 2026-12-28】

**停用與載入中不加 `pointer-events-none`**:加了游標樣式就不會生效;互動由 `isBlocked` guard 擋。

**邊框變色瞬間切換、不過渡**(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」,2026-09-26 延伸到外框)。

**State 優先序**:`disabled > loading > drag-over > idle` —— 完全不可用最硬,處理中次之,互動中最柔。

**loading 跟 disabled 不同時用**:loading = 暫時不可互動(async 處理中),不變灰、顯示進度,使用者知道「正在做」;disabled = 永久 / 條件性不可用,變灰 + cursor-not-allowed,使用者知道「現在不能用」。

**為什麼用 dashed border**:dashed 表示「可放下的暫時目標」，與永久容器使用的 solid boundary 區分；drag-active 再用 state token 提升可放置訊號。

**進入時只換邊框、不填底色**:本元件是**常駐**拖入區,靜止就看得見,使用者是「瞄準它」把檔案丟進來,換邊框色已足夠;`AgentFabDock` 的右緣停靠帶拖曳中才出現,才需要整區底色。兩者同一組 token、不同組合,對照表與由來(user 2026-09-03 提問)住 `../../tokens/color/color.spec.md`「Drop target」。

---

## 兩種觸發外觀(`variant`,2026-06-03 加)

| variant | 觸發外觀 | 用途 | 拖放 |
|---------|---------|------|------|
| `dropzone`(預設)| 大型 dashed 拖放區(上述 4 狀態)| 「拖放有價值」+ 主要上傳區 | ✓ drag + click |
| `button` | 緊湊 `<Button variant="tertiary" startIcon={Upload}>` | form 內單欄、空間省、與其他 field 並列 | click-only |

**兩 variant 共用** `onUpload` / `onReject` / `accept` / `maxSize` / `files` 清單渲染;**都可放進 `<Field>` control slot**。`variant` 只決定「觸發外觀大小」,**非「form vs 非 form」** —— 兩者都常在 form 裡(`*試算表檔案` 欄位等)。對齊 Ant `Upload`(button list)vs `Upload.Dragger`(dropzone)(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/upload/index.en-US.md#L29、#L68)。

**沒開 `multiple` 時再選一次 = 新檔換掉舊檔**,拖放區 / 按鈕照樣留著(元件只回呼 `onUpload`,換掉由使用端在回呼裡做)。

**vs 直接用 `<Button>`**:Button 只有觸發外觀、無上傳邏輯(hidden input / accept / maxSize / onReject);任何檔案上傳一律 FileUpload,空間緊湊才選 `variant="button"`。

## 放進 Field

放進 `<Field>` 就跟著它,不用另外傳(解析順序 `../Field/field-controls.spec.md`「Field context cascade」):

| Field | FileUpload |
|---|---|
| 停用 | 同自己的 `disabled`;自己寫了 `disabled` 時以自己的為準 |
| 唯讀 / 純顯示 | 只留檔案清單:不畫拖放區或按鈕、沒有移除鈕,`fileActions`(下載、預覽)照舊;沒有檔案顯示「-」(`../Field/field-controls.spec.md`「null / undefined 值」)【AI 推導 2026-12-22】 |
| 出錯 | 拖放區邊框 `border-error`(滑過 / 拖進來 `border-error-hover`);`variant="button"` 的按鈕不變色,靠 `<FieldError>` |
| 名稱與說明 | 觸發外觀帶 Field 的 `id`(同一格前面有別的控件時用自己的,`../Field/field.spec.md`「一個 Field 放一組控件」);讀屏名稱 = 欄位標籤 + 觸發外觀自己的字(拖放區自己給了 `id` / `aria-label` 就以它為準);說明接 `<FieldDescription>`,出錯時加 `aria-invalid`、再接錯誤訊息。必填只由標籤的 `*` 表達:`aria-required` 不是 button 角色准用的屬性 |

## dropzone children 插槽 vs 預設結構

**預設**:直接渲染 `<Empty icon={Upload} title description />`——**重用 Empty 元件擁有的「icon + title + description 垂直居中」SSOT**(`../Empty/empty.spec.md`),FileUpload 不重畫這套 layout,字體 / gap / icon 尺寸才不會雙邊漂移。

**只換文字**(例:加檔案大小提示)→ 傳 `title` / `description`,原本的結構與拖曳狀態都保留。

**覆寫**(要換結構時):`variant="dropzone"` 傳 children 時整個替換(不渲染 Empty),例:加範例圖(「拖拉一張 JPG 進來」)、加機構 branding(CompanyLogo + 客製文案)。children 就是拖放區的直接子元素,中間不多包一層:寫在 `className`、給直接子元素的樣式(例:`*:mb-10`)套得到。`variant="button"` 固定渲染以 `buttonLabel` 命名的原生 DS Button，忽略 `children`、`title`、`description`。

---

## Props 行為

- `onUpload(files)`: 使用者選取或拖放檔案,**過濾後**回傳 `File[]`
- `onReject(files, reason)`: 被擋下的檔案;`reason` 值域 `'size'`(超過 maxSize)/ `'type'`(不符 accept)。同次選取兩類各觸發一次。rejected 檔案的 UI 展示由 consumer 決定(Toast / Alert / FileItem `status="error"`),FileUpload 本身不渲染拒絕訊息
- `multiple`: 預設 `false`(單檔);若 `false` 且使用者拖多檔,**只取第一個**交給 `onUpload`(不拋錯,符合 Ant Design 慣例:底層 rc-upload `if (multiple === false) acceptFiles = files.slice(0, 1)`,https://github.com/react-component/upload/blob/2de7bbe4a8cfe7d722670cebb7e71ca9a961dd80/src/AjaxUploader.tsx#L100-L112)
- `accept`: MIME filter,同時支援副檔名(`.pdf`)、通配(`image/*`)、完整 MIME(`application/pdf`)
- `maxSize`: 單檔最大 bytes;超過靜默忽略(consumer 若要錯誤訊息,監聽 `onReject`)
- `disabled`: 完全停用(見「四狀態視覺」):不能加檔案,清單也沒有移除鈕;`fileActions`(下載、預覽)照舊
- `files`: uploaded / uploading 檔案清單(`FileUploadStatus[]`:id / name / size? / progress? / status? / description? / thumbnailSrc?)。傳入 → drop zone 下方渲染列表,每項經 `FileItem`(status 對應:uploading = progress bar / completed = 已上傳的靜態樣式,跟不傳 status 一樣 / error = ✗;`../FileItem/file-item.spec.md`「`surface="form"`」);不傳 → 不顯示。consumer 持 state(progress / status),FileUpload 只負責渲染
- `fileListMode`: 清單每項顯示模式;預設 `'compact'`(單行),`'rich'` 含 thumbnail / size / progress bar
- `onRemove(id)`: 清單移除 callback;有值 → 每項右側顯示 X 移除鈕(ARIA label 由 `removeAriaLabel` 模板客製,預設「移除 {name}」),無 → view-only。圖示跟 FileItem 範例的刪除(垃圾桶,`../FileItem/file-item.spec.md`「Actions」)不同,是刻意維持、不統一(user 2026-12-23:「2.維持垃圾桶」,題目是兩邊要不要統一)
- `fileActions(file)`: 清單每一列的產品動作(預覽 / 下載 / 複製連結…),排在移除鈕前面;回傳 `null` = 這一列沒有。見「檔案列的產品動作」段
- `openRef`: 產品自己的按鈕打開同一個選檔視窗(`openRef.current?.()`);停用 / 載入中不開。見「從產品自己的按鈕開檔」段
- 移除焦點:照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」;本元件的退路 = 上傳鈕或拖放區。移除鈕不在 Tab 路上(見「A11y 預設」檔案清單鍵盤),但仍可由程式聚焦;焦點接力到哪一列,清單的 Tab 停靠點就跟到哪一列(2026-09-25 待辦總帳 B9)。
  不是按 ×、從外面被拿掉的(別人刪了它),焦點接到**下一列本身**,不是它的移除鈕:使用者沒有要刪,停在 × 上再按 Enter 會刪錯檔【AI 推導】。清空而沒有退路時(唯讀)落在元件外框。
- `variant` / `buttonLabel`: 見「兩種觸發外觀」段

### 從產品自己的按鈕開檔(`openRef`)

**用途**:開檔入口不在 FileUpload 自己的觸發外觀(拖放區 / `variant="button"` 的按鈕)上時 —— 附件區標題列的「新增附件」、選單裡的「上傳新版本」。產品在自己按鈕的處理函式裡呼叫 `openRef.current?.()`,打開的是**同一個**選檔視窗(同一個隱藏的 `<input type="file">`)。

```tsx
const openRef = React.useRef<(() => void) | null>(null)

<Button variant="tertiary" size="sm" startIcon={Paperclip} onClick={() => openRef.current?.()}>新增附件</Button>
<FileUpload openRef={openRef} multiple files={files} onUpload={add} onRemove={remove} />
```

- **一個開檔入口**:拖放區的點擊與 Enter / Space、`variant="button"` 的按鈕、`openRef` 走同一支開檔函式 —— `disabled` 或 `loading` 時呼叫不開(與拖放區相同);選到的檔照樣經 `accept` / `maxSize` / `multiple` 過濾後交給 `onUpload` / `onReject`,沒有第二條路。
- **同步呼叫**:瀏覽器只在使用者剛操作的短暫時間內允許開選檔視窗,要在 click / keydown(含選單項 `onSelect`)的處理函式裡直接呼叫,不能等 `await` 之後([react-dropzone](https://github.com/react-dropzone/react-dropzone/blob/68715174280418b92d3d52ed38744a7857203a84/README.md#L394):「`open()` must run synchronously in the same event that the user triggered」)。
- **拖放區 children 裡不另放開檔鈕**:整塊拖放區就是開檔觸發,裡面的按鈕被點會冒泡到拖放區、再開一次(react-dropzone 文件同一個提醒:「it will trigger a click on the root element too, resulting in the file dialog opening twice」,[README.md#L372](https://github.com/react-dropzone/react-dropzone/blob/68715174280418b92d3d52ed38744a7857203a84/README.md#L372))。
- **張數上限**:FileUpload 沒有張數上限參數;要限張數由產品在 `onUpload` 處理,滿了**不停用**附件欄:多的檔不收,用 `<FieldError>` 說明為什麼,刪一個就能再加(停用就沒有移除鈕,刪不掉也換不了;【AI 推導 2026-12-27】,沒有新增參數)。
- **另開一個 ref、不改 `ref`**【AI 推導 2026-11-29】:DS 元件的 `ref` 都指 DOM 元素;`openRef` 裡放一支函式,同 Calendar 範例的 `createRef`(`../Calendar/_calendar-demo.tsx`)。同名同形的先例:[Mantine Dropzone](https://github.com/mantinedev/mantine/blob/49e2bcbfe10f2b231370cd7761d7e777dcca5f16/packages/@mantine/dropzone/src/Dropzone.tsx#L116-L117)、[Yamada UI Dropzone](https://github.com/yamada-ui/yamada-ui/blob/b8d886d016e62b7043079f989c963d8e7d53d09c/packages/react/src/components/dropzone/use-dropzone.ts#L91-L93)。不採 [Polaris](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DropZone/DropZone.tsx#L84-L105) 的受控布林 `openFileDialog`:選檔視窗是系統畫的,受控布林要另配關閉回呼才能歸位,產品只要「打開一次」。

### 檔案列的產品動作(`fileActions`)

內建清單(`files`)每一列可放產品自己的動作 —— 預覽、下載、複製連結。`fileActions(file)` 回傳的東西**原樣放進該列 `FileItem` 的 `actions` 插槽**(`../FileItem/file-item.spec.md`「Actions（suffix,row dedicated region canonical）」),FileUpload 不另畫一份列尾。

```tsx
<FileUpload
  files={files}
  onRemove={remove}
  fileActions={(file) => file.status === 'uploading' ? null : (
    <>
      <Button iconOnly variant="text" size="xs" startIcon={Download} aria-label={`下載 ${file.name}`} onClick={() => download(file.id)} />
      <Button iconOnly variant="text" size="xs" startIcon={Link2} aria-label={`複製 ${file.name} 的連結`} onClick={() => copyLink(file.id)} />
    </>
  )}
/>
```

| 項目 | 規則 | 出處 |
|---|---|---|
| 位置 | 產品動作在前、移除鈕在列的最尾端;都是 FileItem `actions` 插槽的直接子元素(多顆用 Fragment 並列,不另包一層 —— 包了 FileItem 的間距與 24 收進一行高就對不上),間距 `gap-2` | `../FileItem/file-item.tsx` `actions` 那一層(`inline-flex items-center gap-2`);`../../patterns/element-anatomy/inline-action.spec.md`「多個 Inline Action 並排」間距 |
| 尺寸與類別 | 每一顆 `Button iconOnly variant="text" size="xs"`(24),與移除鈕同一類 | `../FileItem/file-item.spec.md`「Actions」表(兩 mode 都是 Button xs);inline-action.spec.md「Row action 絕對值 cap」≤ 24、「Same-row consistency rule」同一列不混用 |
| 點了不搶整列 | FileItem 整列略過落在 `actions` 裡那幾顆鈕上的點擊(鈕之間的空隙照樣開檔),產品不必自己擋(也不擋冒泡:擋了別的浮層「點外面關閉」會失效,BL-214) | `../../lib/pointer-press.ts` `ROW_OWN_CLICK` |
| 讀屏名稱 | `aria-label` 帶檔名(「下載 report.pdf」),多列才分得出是哪一個檔 | `../FileItem/file-item.spec.md`「A11y 預設」Action button labels |
| 鍵盤 | 有任何一列有產品動作,清單就是一個 Tab 停靠點(與有 `onRemove` 時相同);`→` 依序走這一列的產品動作、再到移除鈕 | 本檔「A11y 預設 › 檔案清單鍵盤」 |
| 焦點框 | compact 清單裡有進度條(傳送中 / 失敗;傳完的沒有)、只有檔名一行的列(鈕緊貼進度條上方 3.09px),產品動作與移除鈕的焦點框往內;其餘照全域往外。由 FileItem 的列尾承擔,產品不必自己寫(BL-179) | `../FileItem/file-item.spec.md`「焦點框 × 貼著列底的進度條」→「列尾按鈕」 |
| 沒有動作的列 | 回傳 `null`(例:上傳中的檔還不能下載);只要還有一列有動作,清單仍是一個停靠點 | — |

- **移除鈕固定在最尾端**【AI 推導 2026-11-29】:使用者找移除的位置不因產品動作有幾顆而移動;Ant Design Upload 清單列也是下載在前、移除在後([ListItem.tsx#L193-L196](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/UploadList/ListItem.tsx#L193-L196))。
- **FileUpload 不轉的東西**:FileItem 另有整列點擊(`onClick`)與 ✓ / ✗ 換成下載 / 重試鈕(`onDownload` / `onRetry`),FileUpload 的內建清單目前不轉這三個。也不開「整列換掉」(像 Ant Design 的 `itemRender`):列的長相是 FileItem 的 SSOT。
- **名字與形狀**:清單項叫 `files`、FileItem 的插槽叫 `actions` → `fileActions`,逐列回傳同 DataTable `rowActions`;同形先例 Ant Design Upload `showUploadList` 的 `extra`(逐檔回傳額外內容,[index.en-US.md#L67-L77](https://github.com/ant-design/ant-design/blob/2330acdbb0ea7f94210028ab8fd2c0916bf0fbce/components/upload/index.en-US.md#L67-L77))。

---

## 禁止事項

- ❌ **不在 FileUpload 裡自己重刻 FileItem primitives**(status icon / thumbnail / progress bar / row layout):內建清單必 consume 既有 `<FileItem>`(見「定位」)
- ❌ **不把移除做成 `fileActions` 裡的一顆鈕**:移除一律走 `onRemove` —— 移除後的焦點接力只認移除鈕(`data-collection-remove`),自己做的刪除鈕按下後那一列卸載、焦點掉到 `body`
- ❌ **`fileActions` 不放其他尺寸 / 類別的鈕、不另包一層**(見「檔案列的產品動作」表)
- ❌ **不用 FileUpload 做非檔案觸發**(例:「點擊開啟浮層」——那是 Popover / Dialog)
- ❌ **不移除 dashed border**(改 solid 會與「持久邊界」的視覺語意衝突,使用者直覺失靈)
- ❌ **不把 multiple+bulk 當 default**:單檔是 80% 的場景(大頭照、單張附件),預設 `multiple=false` 讓使用者少一步判斷
- ❌ **不用 color 以外的 state 信號**:drag-over 除色彩外,不加 scale / shadow 等裝飾,避免視覺噪音

---

## 邊界案例

- **超長檔名**:`files` 清單經 FileItem 渲染,label 單行 truncate(ellipsis)— 詳 `file-item.spec.md`「邊界案例」
- **空選取(0 檔)**:不觸發任何 callback;`files={[]}` 不渲染清單(等同不傳)
- **maxSize / accept 全擋下**:`onUpload` 不觸發,只觸發 `onReject`
- **同檔重選**(2026-07-05 D4):input value 於 dispatch 後清空 — 「上傳失敗修正後重選同檔」「刪除後重傳同檔」仍觸發 `onUpload`(瀏覽器對同路徑檔案不重發 change event,不清空則靜默無反應)
- **拖曳滑過內部子元素**:pointer 移過 Empty 的 icon/title 時 drag-over 高亮不熄滅 — dragenter/dragleave 成對 +1/−1 深度計數,計數 > 0 即維持高亮;不依賴 `e.relatedTarget`(Safari/WebKit 的 dragleave relatedTarget 恆 null)
- **Disabled / loading 時拖檔 drop**(2026-07-05 D4):操作被吞掉 — 仍 `preventDefault` 擋瀏覽器預設「在當前 tab 開啟被丟檔案」的整頁導航,`onUpload` 不觸發
- Disabled / loading 見「四狀態視覺」;dark mode / density 由 semantic token 自動處理

---

## A11y 預設

- **dropzone**:`role="button"` + `tabIndex=0`(disabled 或 loading 時 `-1`)，Enter / Space 開啟檔案選取浮窗，disabled 時帶 `aria-disabled=true`。
- **button**:使用原生 DS `<Button>`，鍵盤與 disabled 語意由 button 元素提供；accessible name 來自 `buttonLabel`（在 `<Field>` 裡時前面加欄位標籤，見「放進 Field」），不使用 dropzone 的 children/name-from-content 規則。
- **產品傳的 `onKeyDown` / `onDragEnter` / `onDragLeave` / `onDragOver`**:先跑產品的,內建行為照跑(同 `onClick`)。
- `<input type="file">` 以 `className="hidden"`(`display:none`)隱藏，移出無障礙樹且不可聚焦；互動由當前 variant 的可見觸發元件承載。
- **dropzone accessible name(name-from-content + custom children 例外)**:預設(未傳 children)時 name 來自 wrapper 內 `<Empty>` 的 title + description 文字,非 input 本身。若 consumer 傳入**只有 icon / branding 圖像、無可見文字**的 children，`role="button"` wrapper 會失去 accessible name；此時必須在 `<FileUpload>` root 傳 `aria-label`，或確保 children 含可見文字。

### 檔案清單鍵盤(`files` + `onRemove` 或 `fileActions`)= 一個 Tab 停靠點

規則、一手依據與 user 的決定住 `../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」;本段只列本元件的按鍵表。
判定與執行 = `../../lib/roving-list-keyboard.ts`(與 Sidebar / TreeView / Command 同一份;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只提供「誰是列、列裡有哪些東西」;鍵盤處理掛在捕獲階段,所以 `description` 裡放進來的選單鈕按 `↓` 也是換列。列裡若有輸入框,它的方向鍵與空白鍵屬於它自己,插入點在字尾按 `→` 才走到後面那一個(條件見鍵盤總表),`Tab` 仍一下離開。

| 鍵 | 焦點在列上 | 焦點在這一列的按鈕上(`fileActions` 的產品動作、移除鈕,或 `description` 裡的連結) |
|---|---|---|
| `↑` `↓` | 上 / 下一列,不繞回 | 回到上 / 下一列(焦點落在列上) |
| `Home` `End` | 第一 / 最後一列 | 同左 |
| `→` | 進這一列的第一顆按鈕(沒有就不動) | 下一顆;最後一顆停住 |
| `←` | 不動 | 上一顆;第一顆 → 回到列 |
| `Tab` / `Shift+Tab` | 一下離開清單 | 同左(先回到本列,再往下 / 往上走一站) |
| `Enter` / `Space` | —(列本身沒有動作) | 啟動那顆按鈕 |

- 別列的按鈕、這一列的按鈕都不在 Tab 路上(`tabIndex=-1`,`→` 才進得去);從外面 Tab 回來,落在上次停的那一列,沒停過(或那一列已被移除)→ 第一列。
- 身分:容器 `role="grid"`(`aria-label="已上傳的檔案"`)、每列 `role="row"`(可聚焦,焦點框 = 內描邊 `focus-visible:focus-ring-inset`,同 FileItem 整列焦點框的幾何,`focus-canonical.md`「框怎麼畫」;**compact 清單裡有進度條的列**(傳送中 / 失敗,進度條貼列底)框改畫在列自己的 `::before` 框圖層、在進度條那一段連同兩端各 2px 的縫挖空,列本身不畫全域外描邊 —— 框圖層與遮罩都由 FileItem 提供(`FILE_ITEM_RING_LAYER_CLASS` / `fileItemRingCutoutStyle`,挖的位置與進度條同源),規則與理由見 `../FileItem/file-item.spec.md`「焦點框 × 貼著列底的進度條」)、列的唯一子元素 FileItem `role="gridcell"`。
- 為什麼是 grid / row / gridcell:W3C listbox 模式明說選項裡不能互動,「To present a list of interactive elements, see the Grid Pattern」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/listbox/listbox-pattern.html#L31-L33>);列上多動作的清單這樣標:Fluent List「the list item roles should be `grid`, and `row` … each direct child of the `ListItem` component has a role `gridcell`」(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-list/stories/src/List/ListDescription.md#L58>)。容器與列用 `div`,不用 `ul` / `li`:它們不准換成這些角色(W3C ARIA in HTML,<https://www.w3.org/TR/html-aria/#el-ul>、<https://www.w3.org/TR/html-aria/#el-li>)。
- **沒有 `onRemove`、也沒有任何一列有產品動作(`fileActions` 全部回傳 `null` 或沒傳)的唯讀清單維持純 `ul` / `li`,不是焦點站**:列上沒有可操作的東西(`focus-canonical.md`「問題一」:不可操作 → 不可聚焦)。只有 `fileActions`、沒有 `onRemove` 時,清單照上表是一個停靠點。
- **焦點在清單裡時整欄被停用**:移除鈕收走,焦點留在原本那一列,焦點離開後清單才變成不能停的。【AI 推導 2026-12-28】
- 誰定的:按鈕上的 `↑` `↓` = AI 推導、user 2026-09-26 整批同意(`../../../ds-canonical/references/keyboard-model-sources.md`);「先回到本列再離開」、唯讀清單不收成一站 =【AI 推導】。`Esc` 不規定(`keyboard-model-canonical.md`「列上有小按鈕的一串」)。
- 驗證:`file-upload.stories.tsx`「檔案清單鍵盤走法驗證」與「頁首開檔與列上動作驗證」。

---

## 相關

- `../FileItem/file-item.spec.md` — 已上傳檔案的 list row 渲染(配對元件)
- `../Empty/empty.spec.md` — 本元件預設 children 消費,「icon + title + description」SSOT
- `../Button/button.spec.md` — `variant="button"` 消費的觸發元件(見「兩種觸發外觀」)
- 本 spec 的 Anatomy / 狀態表與 `file-upload.tsx` — canonical authority
- 本檔修訂沿革(2026-06-03 phantom 引用更正、2026-09-25 前的鍵盤走法、2026-09-26 前的邊框過渡、2026-11-16 撤回的三態對照)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/file-upload.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `empty.spec.md`
- `file-item.spec.md`
