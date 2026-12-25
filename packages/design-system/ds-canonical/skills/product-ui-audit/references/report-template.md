# Report Template — 嚴重度、誰決定、報告格式

## Severity 分類

嚴重度講「多急」,誰決定講「誰有權選」,兩件事分開填;P2E、P2H 是「誰決定」的代號,跟嚴重度 P2 無關。

嚴重度先照 [audit-checks.md](audit-checks.md) 那一條寫的。沒寫的:元件選錯或組錯([common-misuses.md](common-misuses.md) 那一類)是 P1;其他照下表由上往下,先符合的那一列算。操作行為(`/ux-audit`)另外看:有人完全不能用 = P0,嚴重影響使用 = P1,建議改善 = P2。

| 嚴重度 | 判準 | 怎麼處理 |
|---|---|---|
| P0 | 違反明確的 DS 規則、寫了不會生效、缺了就有人不能用 | 直接修;修完才能給人看 |
| P1 | 違反設計原則、元件用錯,或可以更好但現在沒有壞(例:打一個字,整張表重畫) | 一維一批修 |
| P2 | 現在沒有錯,但該收掉(例:留著的 TODO) | 排最後(下表算 P2H 的等答案) |

| 誰決定 | 判準 | 怎麼處理 |
|---|---|---|
| P2E | 工程、治理、無障礙、效能,或照現有規格只有一種做法 | 自己修並驗證 |
| P2H | 會改變產品／UI／UX SSOT,而且查完證據仍有真的取捨 | 修改前交使用者決定,寫明目標、證據、唯一建議與每個選擇的結果 |

## Report 格式範本

```markdown
# Product UI Audit Report

**Scope**: `src/app/features/checkout/`(23 個檔)
**Date**: {YYYY-MM-DD}

結論:P0 {N} 條、P1 {N} 條、P2 {N} 條;三級合計要使用者決定(P2H){N} 條

| Dim | P0 | P1 | P2 |
|-----|----|----|----|
| 1 Token | 1 | 0 | 0 |
| 3 元件 | 1 | 1 | 0 |
| …(7 維都列,沒有就寫 0) | | | |

## 發現

| 嚴重度 | 誰決定 | Dim | File:Line | 看到什麼 | 改成 |
|---|---|---|---|---|---|
| P0 | P2E | 1 Token | src/app/checkout/Summary.tsx:42 | 頁面卡片用 `shadow-md` | `shadow-[var(--elevation-100)]` |
| P0 | P2E | 3 元件 | src/app/checkout/PromoButton.tsx:12 | 圖示按鈕沒有名稱 | `aria-label="套用折扣碼"` |
| P1 | P2E | 3 元件 | src/app/checkout/Actions.tsx:55 | 「付款」與「儲存草稿」都是 `primary` | 「儲存草稿」改 `tertiary` |

## 逐個元件對規格

| 元件 | 讀了哪幾段、哪些參數 | 對不上的是哪一句(沒有就寫「無」) |
|---|---|---|
| `Dialog` | 禁止事項、A11y 預設、寫給產品的句子;`width`、`onOpenChange` | 無 |
| `data-layout-*`(沒有 import) | 規則 4;`Detail.tsx:72` 寫 `fill`、`Panel.tsx:30` 寫 `hug` | 無 |
| 四邊同值的包層(沒有 import) | ③ 貼邊的是什麼;`Panel.tsx:41` 四邊 `loose`:上下貼的是有外框的表格 → `loose` | 無 |

## 要使用者決定(沒有就省略)

| 目標 | 證據 | 建議 | 選了會怎樣 |
|---|---|---|---|

## 不算違規的命中(寫出來,讓讀的人知道你看過)

| File:Line | 寫法 | 哪一條例外 |
|---|---|---|

## 下一步
- 已修:{…};還沒修:{…,原因}
```
