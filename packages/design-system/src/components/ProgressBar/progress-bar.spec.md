---
component: ProgressBar
family: self-contained
traits: []
variants: {}
sizes: {}
benchmark:
  - Radix Progress primitive: github.com/radix-ui/primitives/tree/main/packages/react/progress
  - Ant Design Progress: github.com/ant-design/ant-design/tree/master/components/progress
---

# ProgressBar 設計原則

**水平進度條**:顯示「已完成 X%、還剩 Y%」。只給算得出百分比的進度;算不出來的等待用 `CircularProgress`。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構；僅 `affix` 附加區可選顯示進度文字或狀態 icon）。

**實作基礎**：基於 Radix `@radix-ui/react-progress` primitive（原生提供 `role="progressbar"` + `aria-valuenow` / `aria-valuemin` / `aria-valuemax` / `aria-valuetext`），外包本 DS 的 status / affix 語意與 token(shadcn 的 `Progress` 也是同一種薄包裝,[progress.tsx#L5-L26](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/progress.tsx#L5-L26))。

---

## 定位

使用端必須能回答「目前進度是百分之幾」才用它。Material 的線形進度另有不知道多久的模式([progress.ts#L24-L35](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/progress/internal/progress.ts#L24-L35)),本 DS 把那一種交給 `CircularProgress`(不傳 `value`)。沒有緩衝條、沒有自訂色、沒有尺寸選項。

---

## 何時用

- **批次任務進度**(整批一條;逐檔列出的用 `FileItem`)：CSV 匯入、批量同步、報表生成(範例:展示「批次任務進度」—— 按鈕打開對話框,只顯示百分比,跑完關閉並跳 Toast)
- **單檔下載 / 匯出**（不是檔案上傳列表；瀏覽器自己會顯示的下載不另做，要在畫面上顯示才用）
- **多步驟流程的整體進度**：「步驟 3/5 = 60%」（**步驟結構本身**用 `Steps`）
- **一格裡的比例**：DataTable 的「配額使用率 45%」、「完成度 78%」

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 等待、載入,或小空間裡的進度 | 照 `../CircularProgress/circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」選 | 選哪一種載入樣子只住那裡 |
| **檔案上傳列表** | `FileItem` | 見下方「與 FileItem 的分界」 |
| 步驟導覽(顯示 step 1/2/3 結構) | `Steps` | Steps 說每一步是什麼,ProgressBar 只說整體百分比 |
| 評分(例:「★ 4.7」) | `Rating`(唯讀精簡版) | 評分是一格一格的刻度 |
| 不在進行中的容量 / 配額比例 | 可以用 ProgressBar(預設 `inProgress`) | 只是裝飾比例時,改用長條圖(Chart) |

---

## 與 CircularProgress 的分界(SSOT)

兩個條件**都**成立才用 ProgressBar:**算得出百分比**,而且放在**頁面級、表單級、大區塊,或放得下長條的儲存格**(例:「配額使用率」欄)。算不出來,或放在按鈕、欄位、圖示位置、只剩圖示寬度的儲存格,用 `CircularProgress`。

一開始不知道進度、中途才算得出來時怎麼辦,見 `../CircularProgress/circular-progress.spec.md`「同一個操作不從轉圈換成長條」。

骨架、整頁載入、時間長短怎麼選,連同這一條的完整判斷 → `../CircularProgress/circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」。

---

## API

```tsx
export interface ProgressBarProps {
  /** 當前進度 0-100,超出範圍自動 clamp */
  value: number
  /** inProgress=進行中 / success=完成 / error=失敗 */
  status?: 'inProgress' | 'success' | 'error'
  /** 右側附加:value=顯示 `{value}%` / status-icon=顯示狀態圖示 / ReactNode=客製 */
  affix?: 'value' | 'status-icon' | React.ReactNode
}
```

### Status 語意

| Status | 語意 | fill token | 使用時機 |
|--------|------|-----------|---------|
| `inProgress`(預設) | 進行中 / 未完成的比例 | `--info` | 處理中、靜態比例 |
| `success` | 完成 / 成功 | `--success` | `value` 到 100% 而且操作成功 |
| `error` | 失敗 / 中斷 | `--error` | 處理中斷、配額超出警示 |

**不加 `warning`**:這裡只有進行中、成功、失敗。要提醒配額快滿(例 90%):長條畫的就是配額 → 使用端依 `value` 切成 `error`;長條畫的是別的操作(例:匯入進度)→ 不動它的顏色(變紅會讀成匯入失敗),另外放 `Alert`【AI 推導】。

### 單一高度 4px(2026-04-20 決策)

高度固定 `4px`,**不提供 size**:同一個進度放在哪裡都用同一把尺,使用端也不必每次「判斷該選哪個」(幾檔之間差太小,看不出來)。要更醒目,就滿寬排版、放大百分比文字。FileItem 精簡列的 2px 是它自己用 `className` 套的,不是 ProgressBar 的第二種尺寸。

### 與 FileItem 的分界(consumer 選哪個)

**檔案上傳一律用 `FileItem`**(檔名、圖示、進度、狀態、操作都在裡面),不自己拼 ProgressBar、檔名與按鈕。不是檔案上傳的進度(單檔下載 / 匯出、整批一條的 CSV 匯入、批次處理、多步驟、配額)直接用 ProgressBar,一次匯入好幾個檔、要逐檔列出的用 `FileItem`;FileItem 不做下載進度(`../FileItem/file-item.spec.md`「何時不用」)。

### Affix 選擇

| Affix | 適用時機 | 範例 |
|-------|---------|------|
| 不傳 | 進行中不需要額外資訊 | 短暫過渡、外層已經有進度文字 |
| `"value"` | 使用者想知道具體百分比 | DataTable cell「配額 78%」、FileItem「45%」 |
| `"status-icon"` | 已經結束（success ✓ / error ✗）;進行中不顯示圖示 | 完成顯示勾、失敗顯示叉 |
| `ReactNode` | 自訂（例「取消」按鈕、「2.3/5.0 MB」） | 進行中顯示「取消」 |

`affix` 已經顯示數字時,旁邊不要再寫一次 `{value}%`。

---

## 禁止事項

- ❌ **不硬寫色值**:只走 `--info` / `--success` / `--error`,使用端不可覆寫填色;需要別的顏色,先在系統層討論新的 status
- ❌ **不假裝有進度**:算不出百分比就用 `CircularProgress`,不要傳 `value={indeterminate ? ... : ...}`
- ❌ **同一個操作不堆疊多條**:一個操作一條。多檔上傳每檔一個 `FileItem`,不再加一條「整體進度」(同一件事講兩次)
- ❌ **不用在 1 秒內就結束的操作**:填色動畫要 300ms,只會閃一下
- ❌ **不塞 children**:附加資訊走 `affix`

---

## 狀態與邊界

- **Disabled**:沒有停用狀態,它不接受互動。整個流程停用時由外層控制(例 `<fieldset disabled>` 或不顯示)
- **Loading**:它本身就是載入的樣子,不再疊 CircularProgress
- **0%**:照樣畫整條底軌,沒有填色,不做空狀態
- **超界 value**:`value < 0` / `> 100` 自動收到 0–100;`affix="value"` 顯示四捨五入後的整數
- **Dark mode / Density**:顏色由 semantic token 自動切換;高度不隨 density 變

---

## A11y 預設

Radix `Progress.Root` 自動提供：
- `role="progressbar"`
- `aria-valuenow={value}` / `aria-valuemin={0}` / `aria-valuemax={100}`
- 如需客製 announce（e.g.「上傳中 45%」）,把 `aria-valuetext="上傳中 45%"` 直接傳給 `<ProgressBar>`(`role="progressbar"` 在它自己的節點上,放在父層無效)

**Consumer 需補**:若此 ProgressBar 代表特定語境任務,把 `aria-label`(e.g.「檔案上傳進度」)直接傳給 `<ProgressBar>`,讓螢幕閱讀器能辨認。

---

## 為何無 StateBehavior

它只顯示百分比,沒有互動狀態;`value` 改變時填色變寬是資料更新。三種 status 的顏色在 `ColorMatrix`,`affix` 在 `Inspector` 切換著看。

對應 anatomy story:`Overview` + `Inspector`(切 value / status / affix)+ `ColorMatrix` + `Accessibility`。無 `SizeMatrix`(高度固定 4px)。

---

## 相關

- **CircularProgress** — `components/CircularProgress/circular-progress.spec.md`(載入與進度該用哪一種的唯一住處)
- **FileItem** — `components/FileItem/file-item.tsx`(檔案情境用它;rich 用 4px,精簡列的 2px 是它自己的做法)
- **Steps** — `components/Steps/steps.spec.md`(步驟結構非百分比)
- **Skeleton** — `components/Skeleton/skeleton.spec.md`(骨架載入非進度)
- **Color tokens** — `tokens/color/color.spec.md`(`--info` / `--success` / `--error` 定義)

## 命名(2026-04-20 由 `Progress` 改名)

`CircularProgress` 加入後,原本的 `Progress` 分不出是長條還是圓形,所以改名 `ProgressBar`。遷移步驟(import / identifier / type name 對照)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `circular-progress.spec.md`
- `file-item.spec.md`
