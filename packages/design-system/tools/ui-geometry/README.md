# 以 DOM 參照檢查產品版面

在 Node.js 內從安裝的 DS 載入量具。於產品頁面已穩定後執行。範例只檢查指定的頁首與按鈕，需配合原有的一般 UI 稽核。

```js
import { measureUiGeometryTargets } from '@qijenchen/design-system/tools/ui-geometry'

const targets = await page.evaluateHandle(() => {
  const scope = document.querySelector('header')
  const node = scope?.querySelector('button')
  if (!scope || !node) throw new Error('應有的頁首或按鈕未出現')
  return { headers: [{ node: scope, scope }], controls: [{ node, scope }], rows: [], toolbars: [] }
})
try {
  const result = await measureUiGeometryTargets(page, targets)
  for (const group of Object.values(result)) {
    for (const m of group) {
      if (m.invalid) throw new Error(m.invalid)
      if (!m.ok) throw new Error(`${m.id} ${m.path} 量到 ${m.actual}px，請核對 ${m.token}`)
    }
  }
} finally {
  await targets.dispose()
}
```

四個欄位都要傳入陣列。同一個對象在一批只量一次。請在每個視窗或產品狀態重新選取，並由產品另行檢查必要對象是否出現。空陣列代表沒有量到對象。

- `headers` 以 `scope` 指定頁首，`node` 指向頁首本身或其下的標題列。
- `controls` 以同一個頁首為 `scope`，`node` 指向標題列中的按鈕或下拉控件。
- `rows` 以同一個側欄列元素為 `node` 與 `scope`。嚴格檢查單行列高，樣式類別須明確引用一種尺寸的欄位高度 token。
- `toolbars` 以工具列為 `scope`，`node` 為欄位外框。另以 `after` 依 DOM 順序傳入該外框後面全部可見的同層元素。檢查欄位右緣到後續元素最左緣的最小間距。

量具只接受頁面與參照。DS 從套件內的對照表決定 token，在指定範圍讀值。回傳四組同序量測，包含當下的元素路徑、量值、期望值及 `ok`。參照錯誤會拋出例外。帶有 `invalid` 的結果是量測失效，須阻擋並修復，不能列為產品豁免。

## 字有沒有被切掉、有沒有畫出框外

`measureTextFit(page)` 看目前畫面上的字，回傳三個陣列：`rows` 是每一處問題，`readable` 是有切、但滑過去看得到全文的格子，`clips` 是換一套較寬的字型就會被切掉或撐破外框的每一格，不管這次放不放得下（只排一行的字都算；會換行的，要那一塊比框寬，或裡面有一段斷不開的字已經快跟框一樣寬）。`describeTextFit(row)` 給一句說明。`npm run audit:a11y` 用同一支，在 1440 與 1024 兩種寬度各量一次每個 app 的入口頁。

- `text-cut`：一行的字被切掉，滑鼠移上去也看不到全文。改用 `<TruncatedText>`，或讓它換行。
- `text-spill`：字畫到自己那個框外面，或超出頁面右緣，又不能捲。讓它斷行。

每一筆帶 `cell`，說這段字在哪一格：往外每一層的 role 或標籤、外層的 class、同一層的第幾種字、表格的哪一欄、排一行還是會換行、切它的框在往外第幾層。寫法相同的列是同一格：一份清單的每一列（已讀、未讀也是）、同一頁另一份寫法相同的清單都是；寫法不同的清單、同一列的另一種字、表格的另一欄是另一格。`audit:a11y` 登記的是哪一格，不是幾列，因為幾列會被切跟著那台電腦的字型寬窄變。

它會真的移動滑鼠，所以在開著選單或正在測焦點的畫面上不要跑。兩行以上的截斷、能捲的區塊、看不見的字都不判；放不下就換到看不見的下一行、整個不寫的（行事曆事件的時間）也不判，固定高度把整行裁光的照判。
