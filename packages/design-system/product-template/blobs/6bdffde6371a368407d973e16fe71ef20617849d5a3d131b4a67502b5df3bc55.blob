# Proposal Template — explorations/ 結構 + Storybook 編排

## 目錄與命名

放在 app 裡，Storybook 才讀得到：

```
apps/{app}/src/explorations/{topic-slug}/
├── notes.md                           # 這個題目的紀錄，每個 Phase 的結果都寫在這裡
├── {candidate-name}.v1.stories.tsx    # 一個候選一個檔，裡面至少三個情境
└── _shared/                           # 候選共用的假資料（需要才建）
```

- 題目和候選都用說得出內容的名字，例如 `bulk-filter`、`linear-quick-filter`，不用 `CandidateA`。
- 每個候選一個 `title`：`Apps/{app-kebab-name}/{Topic} {Candidate Name}`，例如 `Apps/sales/Bulk Filter Linear Quick-Filter`。同一個題目的候選在側欄會排在一起。
- 每個 story 的 `name` 用繁體中文寫出情境，不加序號。

## notes.md 範本

````markdown
# {題目}

## 問題
- **誰**：{例：業務營運主管}
- **要完成什麼**：{例：在 50 筆以上的名單裡，快速找出這週要跟進的人}
- **現在的困難**：{例：要捲一整頁找標籤，常常點錯}
- **怎麼算成功**：{有數字就寫}
- **限制**：{最窄的螢幕寬、無障礙、時程}

## 對標
{Phase 1 的比較表}

## 評估
| 候選 | 核心做法 | 分數 | 結果 |
|---|---|---|---|
| Linear Quick-Filter | Popover 勾選，可儲存 | 14 | 入選 |
| Atlassian Bulk Popover | 一次改多筆的浮層 | 8 | 淘汰：步驟多，對不上每天重複的情境 |

## 物件地圖
{照 ooux-template「Phase 3.0」，或寫明為什麼跳過}

## 候選
### Linear Quick-Filter
- **定位**：{一句話}
- **適合**：{三個情境}
- **不適合**：{三個情境}
- **需要的新元件**：{沒有，或缺什麼、為什麼}
- **Storybook**：{連結}

## 檢查結果
{Phase 3.5 每個面向的結果；刻意保留的問題寫理由}

## 決定
{選了哪個、誰決定的、哪一天；其他候選為什麼沒選}
````

## Candidate story 寫法

- 從 `@qijenchen/design-system` 匯入元件，照真實畫面組出來。不改寫元件內部：需要改寫才做得到，代表這個候選不適合現有的設計系統，回評分表扣分並寫明缺什麼。
- 至少三個情境，名稱和資料都來自真實工作，例如「業務每日追蹤名單」「專案經理批次改狀態」「客服工單分流」。
- 可以再加一個它做不好的情境，例如新手第一次遇到。使用者看得到弱點，才選得準。
- 定位和說明寫在文件頁的描述，畫布裡只放產品畫面。
- 每個流程狀態都要能直接開啟並截圖：開始、浮層打開、確認、成功、錯誤、空白。寫法見 `node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md`「預設開啟的模態浮層 story」。
