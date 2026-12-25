> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# 第一層怎麼跑、拍得到哪些狀態

## 兩層各做什麼

| 層 | 做什麼 | 誰做 |
|---|---|---|
| 第一層(Layer A,機器量) | 每個場景截圖、掃文字的對比(圖示不掃;印出量了幾個、沒量幾個)、判等高／內距／間距／顏色斷言 | `use the active browser/Storybook screenshot workflow and preserve visual evidence`,設定住 `the product visual acceptance criteria`(兩個都是 DS repo 專用;使用端用自己的截圖流程加 `npm run audit:a11y`) |
| 第二層(Layer B,看圖判斷) | 第一層沒有斷言的部分:徽章、箭頭、浮層擺得對不對,跨元件一不一致 | 本技能 |

第二層抓到、而且寫得成數字的,在報告裡列出來,由接手修的人補成第一層的斷言,下次由機器抓。

## 指令與輸出

DS repo 專用;使用端用自己的截圖流程:

```bash
# 自動啟動 Storybook,跑這次改到的元件
use the active browser/Storybook screenshot workflow and preserve visual evidence

# 只跑一個元件 / 全部(要先開著 Storybook,或加 --auto-start)
use the active browser/Storybook screenshot workflow and preserve visual evidence
use the active browser/Storybook screenshot workflow and preserve visual evidence
```

PR 已經由 CI 對改到的元件跑過渲染與斷言,同一個 commit 有結果就讀,不重跑。要截圖或對比數字時才在本機跑。

輸出在 `<absolute-git-dir>/governance-runtime/evidence/visual/visual-audit/`:`{scenarioId}.png`,加一份 `report.json`(每個場景的 `contrast`、`geometryViolations`、`a11yViolations`、`diff`)。

## Layer A interactive state coverage canonical

預設拍的是「渲染完成、畫面靜止」的那一刻。滑過、鍵盤焦點、按下、提示出現這些操作後的狀態,只有場景寫了才拍得到。

### 當前覆蓋 vs Gap

要驗的狀態有沒有拍到,在 `the product visual acceptance criteria` 查這個元件有沒有那個狀態的場景。沒有就在報告裡寫缺哪個場景,由接手修的人照下表補。補上之前,報告寫明這個狀態沒有驗到,不拿第一層的綠燈當依據。

| 狀態 | 怎麼補 |
|---|---|
| 浮層打開 | `test-only` 的 `OpenSnapshot` 範例(`node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md`「預設開啟的模態浮層 story」) |
| 滑過 | 場景寫 `interaction: { action: "hover", selector }`(`scripts/lib/visual-audit-interaction.mjs`,目前唯一支援的 action;其他 story 仍需 `play()` + `userEvent.hover()`;這支互動程式是 DS repo 專用,使用端用自己的瀏覽器截圖流程)。要拍滑過的底色與邊框,一律用前一種:`userEvent.hover()` 只觸發程式事件,不會出現 CSS 的滑過樣式 |
| 鍵盤焦點、提示出現 | `play()` 把焦點移到觸發元件,並設 `demoFocus: 'keep'`(`story-rules.md`「示範時的焦點」) |
| 按下 | `play()` 加 `userEvent.pointer()` |

`play()` 的工具從檔頭靜態匯入(`story-rules.md`「Storybook 版本與匯入路徑」):

```tsx
import type { StoryObj } from '@storybook/react-vite'
import { within } from 'storybook/test'

export const FocusState: StoryObj = {
  parameters: { demoFocus: 'keep' },
  render: () => <Button>下載明細</Button>,
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole('button').focus()
  },
}
```
