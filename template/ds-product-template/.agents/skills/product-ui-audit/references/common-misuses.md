# Common Misuses — 常見誤用與正解

左邊是看到的寫法,中間是該換成什麼,右邊是判準住哪。表裡沒有的情境,讀兩個候選元件規格的「何時用」與「何時不用」,照使用者要完成的事選。只寫檔名的規格都在 `node_modules/@qijenchen/design-system/src/` 底下,檔名不重複,用檔名找。

| 看到這樣 | 換成 | 判準 |
|---|---|---|
| 一個操作區放好幾個主要按鈕(儲存、下載、分享都是 `primary`) | 留一個 `primary`,其他 `tertiary` | `button.spec.md`「Variant — 視覺強調等級」 |
| 圖示按鈕沒有名稱 | 加 `aria-label`,寫做什麼:`aria-label="刪除付款方式"` | 讀屏念得到 |
| 按鈕裡面再包按鈕 | 拆成並列的兩顆;清單列尾的小操作用 `ItemInlineAction` | HTML 不允許巢狀按鈕 |
| 自己寫 `<input>` 加框線 | `<Input>`,有標籤時外面包 `<Field>` | `input.spec.md`「何時用」 |
| 在 `<Input>` 外面再包一層框線或內距 | 不包;出錯時用 `error` | 框線與各種狀態由 `Input` 自己畫 |
| 內容多的表單疊成浮層裡的浮層(篩選面板裡再開「進階條件」,裡面有四個欄位) | 整個改用 `Dialog` 或 `Sheet`;篩選條件用一層 `Popover`。浮層裡表單控件自己開的下拉不算 | `popover.spec.md`「禁止事項」 |
| 對話框沒有標題 | 加 `<DialogTitle>` | `dialog.spec.md`「A11y 預設」 |
| 刪除確認的最後一顆只寫 `variant="primary"` | `<Button variant="primary" danger>確定刪除</Button>`,取消用 `tertiary` | `button.spec.md`「danger prop — 語意意圖」 |
| 滑過才出現的一句提示用 `Popover` | `Tooltip`;要點開、裡面有東西可操作才用 `Popover` | `tooltip.spec.md`「何時用」 |
| 載入中只有轉圈,或只寫「載入中…」,卻用 `Empty` | 知道版面長相用 `Skeleton`;不知道用 `CircularProgress`,整頁載入時外面包有名稱的 `role="status"`。說得出在載入什麼(例:「正在載入訂單…」)才用 `Empty` 加轉圈 | `circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」 |
| 頁面裡的一區(清單、卡片)載入失敗用 `Empty` | 那一區放 `<Alert variant="error">` 加重試按鈕,其他內容留著;整頁都載入不出來才用 `Empty` 加「重新載入」 | `empty.spec.md`「整頁狀態」 |
| 不知道進度卻給 `ProgressBar` 一個假的數字 | `<CircularProgress>` 不傳 `value` | `progress-bar.spec.md`「何時不用」 |
| 明明知道 45% 卻讓整個區塊只轉圈 | `<ProgressBar value={45} affix="value" />`;行內小空間用 `<CircularProgress value={45} affix="value" />` | `progress-bar.spec.md`「何時用」 |
| 分頁裡放動作(「登出」做成一個分頁) | 動作放 `DropdownMenu` 或獨立按鈕;分頁只切換並列的內容 | `tabs.spec.md`「何時用」 |
| 摺疊面板裡再放摺疊面板 | 有階層用 `TreeView`,沒有就攤平 | `accordion.spec.md`「禁止事項」 |
| 用 `Carousel` 切換「總覽、成員、設定」 | `Tabs`;`Carousel` 只輪播同一類的內容 | `carousel.spec.md`「何時不用」 |
| 用 `Coachmark` 確認刪除 | `Dialog`(一定要處理);`Coachmark` 只介紹新功能,可以略過 | `coachmark.spec.md`「何時不用」 |
| 用 `Coachmark` 講錯誤 | 要使用者處理的用 `<Alert variant="error">`;欄位填錯用欄位自己的錯誤訊息;沒看到也不影響的用 `Toast` | `alert.spec.md`「與 Toast / Notice 的分界」 |
| 寬內容用原生 `overflow-x-auto` | `<ScrollArea>` 裡加 `<ScrollBar orientation="horizontal" />`。`DataTable` 自己會捲,外面不包 | `scroll-area.spec.md`「Orientation」 |
| 圖片或影片容器寫 `aspect-video` | `<AspectRatio ratio={16 / 9}>` | `aspect-ratio.spec.md`「何時用」 |
| 用互動色標狀態(`<Tag className="bg-primary">進行中</Tag>`) | `<Tag color="blue">進行中</Tag>`,意思由文字講 | `tag.spec.md`「禁止事項」 |
| 寫 Tailwind 預設色(`text-red-500`、`bg-blue-100`) | 語意色(錯誤文字 `text-error-text`、淡藍底 `bg-info-subtle`) | `color.spec.md` |

### ❌ 自寫 flex+icon+title+desc 垂直居中

```tsx
<div className="flex flex-col items-center text-center gap-2 py-12">
  <FileSearch size={48} className="text-fg-muted" />
  <div className="text-body-lg font-medium">沒有符合的結果</div>
  <div className="text-body text-fg-secondary">請調整篩選條件</div>
  <Button>重設篩選</Button>
</div>
```

**正解**(搜尋結果是沒有外框的頁面區段 → `placement="page"`):

```tsx
<Empty
  placement="page"
  icon={FileSearch}
  title="沒有符合的結果"
  description="請調整篩選條件"
  action={<Button>重設篩選</Button>}
/>
```

圖示大小、字級、間距與上下位置都由 `Empty` 擺。`placement` 照 `empty.spec.md`「垂直定位(DS 擺,消費端不寫上下 class)」那張表選。原本包層的 `py-12` 與置中 class 拿掉,不搬到 `Empty` 上(寫入時的檢查會擋)。

## 加一列之前

先確認規格沒寫。規格已經寫的不加;規格沒寫的,看到一次就補進規格,再加這一列。
