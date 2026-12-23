# Flow Diagram — Mermaid UI Flow 指引

還沒有 `/ui-flow` 流程畫布的流程用手寫（跨系統、後端時序、還沒有畫面的步驟一定是手寫）。已經有畫布的，要靜態圖就從它的流程資料匯出。

## 選哪一種圖

| 要說明什麼 | 用 |
|---|---|
| 使用者怎麼在畫面之間走 | `flowchart TD` |
| 使用者、前端、API、其他系統誰先誰後 | `sequenceDiagram` |
| 同一個功能有哪些狀態，什麼事件會切換 | `stateDiagram-v2` |

## 原則

1. 一張圖說一個功能。超過 20 個節點就拆成子流程。
2. 錯誤、空白、載入與重試的路徑都要畫。只畫順利的那條，讀者不知道出錯後會去哪裡。
3. 從決策點出去的每條線都寫條件，用 `-->|條件|`。
4. 形狀固定：起點和終點 `([文字])`、決策 `{文字}`、畫面和對話框 `[文字]`。
5. 節點文字用逐頁規格裡的畫面名稱，兩邊才對得上。不是順利路徑的節點，代號結尾寫 `Error`、`Empty`、`Loading`、`Retry` 或 `Skipped`。

## 範本

```mermaid
flowchart TD
  Start([進入結帳]) --> CartCheck{購物車有商品？}
  CartCheck -->|沒有| CartEmpty[空購物車]
  CartEmpty -->|回去購物| End1([商品列表])
  CartCheck -->|有| Review[確認訂單]
  Review -->|選付款方式| Pay[付款]
  Pay -->|送出| Submit{下單成功？}
  Submit -->|成功| Success([訂單成立])
  Submit -->|失敗| PayError[付款頁顯示原因]
  PayError -->|重試| Pay
```

## 集成 Storybook

Storybook 不會把 Mermaid 畫成圖，MDX 和 TSX 都只顯示原始碼，要另裝渲染套件才行，而這個 repo 與產品範本都沒裝。預設做法是把圖匯出成 SVG 或 PNG 放進交付頁，Mermaid 原始碼留在 repo，日後才能比對和修改。GitHub 與 GitLab 的 Markdown 會直接畫出來，不用匯出。

含未公開內容的流程不要貼到外部的線上渲染網站【AI 推導 2026-12-23】。
