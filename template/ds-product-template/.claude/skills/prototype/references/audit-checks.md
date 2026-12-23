# Phase 3.5 Self-audit checklist(/prototype 用)

比稿是請使用者選方向。畫面有錯，選出來的就不準，所以每個候選都要做完六個面向。

## 先確認看得到每個狀態

流程的每個狀態都要有能直接開啟的 story（寫法見 [proposal-template](proposal-template.md)「Candidate story 寫法」）。少一個就先補，否則後面的檢查和截圖都看不到它。

## 六個面向

範圍都是這個題目的資料夾 `apps/{app}/src/explorations/{topic-slug}/`。

| 面向 | 怎麼檢查 | 一定要修 |
|---|---|---|
| D1 設計語言 | `/product-ui-audit` | P0 |
| D2 程式 | 型別、匯入與建置檢查：產品跑 `npm run typecheck`、`npm run lint:imports`、`npm run build`。設計系統 repo 先用 `build:lib` 建好 `dist`，再到 `apps/{app}` 跑 `npm run build`，型別也會一起查（DS repo 專用） | 任何錯誤 |
| D3 效能 | `/performance-audit` | 影響大的，例如輸入時整頁重畫 |
| D4 操作 | `/ux-audit`：鍵盤、焦點、螢幕閱讀器、動態 | 影響大的，例如鍵盤走不完 |
| D5 畫面 | 每個狀態截圖後跑 `/visual-audit` | 對比不足和幾何錯誤一定要修；其他明顯問題要修，或在 `notes.md` 寫理由 |
| D6 設計原則 | 照 `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/principle-audit-protocol.md` 的每一個子維，檢查畫面和 `notes.md` 寫的理由 | 有依據能判定的直接修；真的是產品取捨的，列出選項問使用者 |

P1 不擋：能修就修，不修的在 `notes.md` 寫理由。超過三筆時一次修完再重跑。

六個面向做完，把這次才發現、規則還沒寫的問題寫回該寫的地方（設計系統 repo 改規則；產品 repo 回報設計系統）。

## 可以進 Phase 4 的條件

上表「一定要修」都清空，其餘問題在 `notes.md` 有理由。
