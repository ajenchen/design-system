# Handoff Template — Storybook page + Markdown spec

## Storybook Handoff Page 結構

檔案跟功能的程式放在一起：`apps/{app}/src/…/{feature-slug}.handoff.stories.tsx`。`title` 寫 `Apps/{app-kebab-name}/{Feature Name} Handoff`，命名規則見 `node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md`「Title 命名與顯示」。

一頁五則 story：

| 匯出名 | `name` | 放什麼 |
|---|---|---|
| `Overview` | 功能總覽 | 一句話說明功能；規模（幾個畫面、幾個對話框、支援哪些選項）；給誰看、各自看哪裡；用了幾個現成元件、新增幾個、無障礙還有幾項要人看 |
| `UIFlow` | 操作流程 | 有 `/ui-flow` 畫布的步驟放連結，沒有的放手寫的 Mermaid（怎麼放進頁面照 [flow-diagram](flow-diagram.md)「集成 Storybook」）；兩種都有就都放 |
| `Inventory` | 元件清單 | [inventory-checklist](inventory-checklist.md) 產出的表 |
| `Screens` | 逐頁畫面 | 每個畫面真實 story 的預覽與連結 |
| `SpecSheets` | 逐頁規格 | 下面的範本，一個畫面一份 |

標題、段落、清單和表格用共用的說明小工具，這一頁不自己寫樣式（規則見同一份 story-rules「範例小工具只有一個住所」）。產品的小工具放在產品自己的共用目錄，還沒有就先做一份，之後的交付頁共用。

## Per-screen Markdown Spec 範本

每份都要能單獨交給一個人看，不用先讀其他頁。只寫這個功能怎麼用元件；元件自己的行為和變體由它的規格負責，附連結就好。用不到的段落寫「無」，不要刪掉，讀者才知道是確認過，不是漏寫【AI 推導 2026-12-23】。

```markdown
# Screen: {畫面名稱}

**Storybook**: `Apps/{app-kebab-name}/{Page Purpose}`
**Source**: `apps/{app}/src/{路徑}.tsx`
**Route**: `/{path}`

## 用途
{一兩句：使用者來這裡做什麼}

## 進入條件
- {例：已登入，購物車至少一件商品}

## 主要元件
| 元件 | 數量 | 用在哪裡 |
|---|---|---|
| Button | 2 | 下一步、返回 |

## 狀態
- **預設**：{載入完成後的畫面，附 story 連結}
- **空白**：{沒有資料時顯示什麼、能做什麼}
- **錯誤**：{哪些原因、各顯示什麼、怎麼恢復}
- **載入中**：{顯示什麼}

## 互動
| 操作 | 在哪裡 | 結果 |
|---|---|---|
| 按「套用」 | 折扣碼欄位旁 | 成功後顯示折抵金額；無效時欄位下方說明原因 |

## 邊界情況
- {例：折扣超過總額時，折抵到 0 為止}

## 業務規則
- {例：滿 1,000 元免運}

## 無障礙
- {檢查項目}：{通過，怎麼驗的／還沒驗／有問題，說明}

## 相關
- 下一步：{畫面}；替代路徑：{畫面}
```
