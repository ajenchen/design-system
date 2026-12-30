# 接上共用畫布

在 DS 或已同步對應版本的產品專案中，從 `@qijenchen/storybook-config/ui-flow` 匯入 `createUiFlow`。這個入口只在流程 story 載入。找不到入口時先核對兩個 DS 套件版本與專案的同步紀錄。不要將共用程式複製到 app。

## 從產品狀態產生流程

新接入時，依已安裝的 `@qijenchen/storybook-config/README.md`「讓流程跟著產品更新」，用 `defineUiFlow` 重用產品狀態與操作。標記 `ui-flow`，由當次建置用 `$FLOW/sync.mjs --write` 產生取景，驗收時用 `--check`。只修改 JSX 無法推斷新增的任務。監看重建完成後請重新整理。

## 既有 graph 與 steps

以下為手動取景方式。改用自動同步時，先移除建置時會複製舊取景的 staticDirs。

沿用既有的 Storybook preset、DS token 樣式與 Dev Mode。若沒有靜態資源路徑，將 `{ from: './ui-flow', to: '/ui-flow' }` 加到 `.storybook/main.ts` 的 staticDirs，並建立 `.storybook/ui-flow`。已有 public 對應時直接使用 public/ui-flow。流程 story 不寫 `globals`，寫了工具列就換不了主題與密度；取景用 preset 的 `initialGlobals`。原型自己會寫整頁主題時（例如產品的外觀設定），讓它在流程裡跟著頁面，否則工具列切深色後原型仍是原本的主題。改變外觀或視窗尺寸要重新取景並比對。

```tsx
import { composeStories, type Meta } from '@storybook/react-vite'
import { createUiFlow } from '@qijenchen/storybook-config/ui-flow'
import * as stories from './Orders.stories'
import graph from './order-flow.json'
import { steps } from './steps'

const { OrderPage } = composeStories(stories)
export default {
  // 商店和訂單都是舉例，標題照專案自己的目錄寫
  title: 'Apps/shop/訂單',
  id: 'shop-orders',
} satisfies Meta

const flow = createUiFlow({ graph, prototype: OrderPage, steps })
export const Manage = { ...flow, name: '管理訂單', play: flow.play }
```

Storybook 建索引時只讀取靜態宣告。保持 name 與 graph.title 相同，明列 play 讓互動測試能找到它。交接檢查會核對兩者。

原型負責產品邏輯與樣式。`composeStories` 可保留原有裝飾器，仍需核對路由、資料、載入器及互動初始化。須連同產品外層的導覽一起展示時，改從包含外層的原型進入。只提供截圖或跨來源網頁時，無法量測元素，應先取得同來源可重播的原型。

標題後方的外開連結由畫布產生。分享可操作的節點時，複製該連結，保留部署子路徑與 `?path=/story/<story-id>&args=node:<node-id>&singleStory=true&uf=play`。新分頁有 Storybook 工具列，沒有其他範例的目錄。工具列換過主題或密度時，連結多帶 `globals`，新分頁照著開。手機等窄視窗照取景尺寸排版，再縮小到看得見整張。`iframe.html` 只開預覽。取景與正式重播沿用下方不帶 `uf=play` 的網址。

## 流程資料與操作

- 流程資料（範例的 `order-flow.json`）有 title、start、nodes、journeys、links。節點 ID 用穩定的短英文，保留 overview 給畫布使用。節點包含 title 和 detail。除入口外，每個節點用 from、action 和 trigger 說明如何重播。同一張畫面按同一顆按鈕會到不同畫面時，每個 action 都要寫出差在哪個條件，例如「沒填標題就建立」。條件寫在線上，不另畫菱形。不同按鈕各有自己的起點，action 可以一樣，例如兩列各自的「編輯」。同一顆按鈕的兩個 action 文字相同卻通往不同畫面，`check-flow.mjs` 會擋（AI 推導）。
- 節點可用 `notes` 為元素加備註，每則只有 `target` 和 `text`。先問：看畫面能知道嗎？能就不寫。適合寫的是不同條件各顯示什麼、按下後不能反悔、資料從哪裡來。整張畫面的說明寫在 detail。格式與連結規則見 README「備註」。
- 錯誤畫面用同一句訊息就夠時，不寫備註。不同原因要使用者做不同的事時才寫。錯誤畫面的備註先按「使用者接下來能做什麼」分類，再寫各類顯示的內容，並註明能否重試。同樣的處理方式合併成一類。不寫錯誤代碼和技術原因。產品還沒做到的部分要在交件摘要列出，不能寫得像已經完成。
- 例如從清單進入表單的節點可寫成 `{"title":"填寫訂單","detail":"收件地址必填。","from":"list","action":"新增訂單","trigger":{"role":"button","name":"新增訂單"}}`。角色和名稱以頁面實際的無障礙資訊為準。重名時可加 scope 限定對話框或標題，懸停後出現的操作加 hoverText，填同一列看得到且只出現一次的文字。同一畫面可以有多個。一般返回線指向實際可點的按鈕或選項。
- journeys 逐條指定 id、title、goal、從起點開始的 path。可用 displayFrom 收起共用前段，用 branchOf 將例外路徑接回主線。其他連線放在 links，每筆包含 from、to、action 和 trigger。沒有回跳時用空陣列。
- 若 `links` 用 `{"key":"Escape"}` 回跳，畫布與 Mermaid 只在來源節點標記 `keyboardDemo: true` 時畫出。主路徑的必要步驟仍保留。鍵盤示範在重播與快速進入時須重現相同焦點。
- `steps(doc)` 回傳以節點 ID 為鍵的操作。每個非同步函式從上一狀態開始，只做該步操作，回傳能證明新狀態的真實可見元素。用 `storybook/test` 的 within、userEvent 和 waitFor。用傳入的 doc 取得原型內的元素，含掛在 body 的浮層。不要使用固定延遲。

## 在專案根目錄執行

依專案既有方式啟動本機 Storybook，將下方值換成實際 story ID、網址與路徑。首次先建置含節點入口的故事，再取景。確認有意更新畫面後才使用 `--write`。更新共用套件後重新取景，將同一次產生的 PNG、`anchors.json` 和 `*.spec.bin` 一起放入靜態目錄，以保留完整圖層與量距。重建靜態站後再跑 `--check` 與交接測試。

```sh
FLOW=node_modules/@qijenchen/storybook-config/ui-flow-tools
GRAPH=src/orders/order-flow.json
ID=shop-orders--manage
URL="http://127.0.0.1:6006/iframe.html?id=$ID"
OUT=".storybook/ui-flow/$ID"
node "$FLOW/check-flow.mjs" "$GRAPH"
node "$FLOW/shots.mjs" "$URL" "$GRAPH" "$OUT" --write
node "$FLOW/shots.mjs" "$URL" "$GRAPH" "$OUT" --check
node "$FLOW/check-canvas.mjs" "$URL" "$GRAPH"
node "$FLOW/check-gestures.mjs" "$URL" "$GRAPH"
node "$FLOW/check-handoff.mjs" "$URL" "$GRAPH"
node "$FLOW/check-flow.mjs" "$GRAPH" --mermaid > order-flow.mmd
```

瀏覽器測試使用專案的 Playwright 與 Chromium，只允許本機測試站。比對需使用相同的資料、字型、語言、時間和瀏覽器。若產品使用其他通知系統或特殊選取元件，先驗證定位和退場條件。變更共用工具要回 DS 修正並補回歸。
