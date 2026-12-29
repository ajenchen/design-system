---
component: CircularProgress
family: self-contained
variants: {}
sizes: {}
traits:
benchmark:
  - MUI CircularProgress: github.com/mui/material-ui/tree/master/packages/mui-material/src/CircularProgress
  - Ant Design Progress: github.com/ant-design/ant-design/tree/master/components/progress
---

# CircularProgress 設計原則

**圓形進度指示**,兩態:不傳 `value` = 還不知道多久(旋轉);傳 `value` = 知道百分比(圓弧加底軌)。整個設計系統的圓形進度都用它。

**Layout Family**:非 family — self-contained primitive(獨立視覺,無 slot 結構)。

**實作基礎**:自繪 SVG(雙 circle:track + arc)+ Tailwind `animate-spin`(indeterminate 模式)。無 external primitive base。

---

## 定位 + 姊妹元件分界(SSOT)

**載入中與進度該用哪一種(唯一住處;Skeleton、ProgressBar 的規格都指到這裡)**。由上往下問,第一個符合的就用:

| 順序 | 情況 | 用什麼 |
|---|---|---|
| 1 | 那個元件有自己的載入樣子 | 用它的:Button、欄位、Select 的 `loading`;選單的 `CommandLoading`;DataTable 的 `loading`;檔案的 `FileItem`。不自己拼 |
| 2 | 算得出百分比 | 放在頁面級、表單級、大區塊,或放得下長條的儲存格(例:「配額使用率」欄)→ `ProgressBar`;放在按鈕、圖示位置、只剩圖示寬度的儲存格 → `CircularProgress` 傳 `value`。儲存格看放不放得下長條,是【AI 推導】 |
| 3 | 第一次載入,而且知道版面長怎樣(清單、卡片、儀表板) | `Skeleton`,形狀照內容 |
| 4 | 整頁或整塊都在等 | 有一句話說明在載入什麼 → `<Empty icon={<CircularProgress size={48}/>} description="正在載入訂單…" />`;只有轉圈 → 具名的 `role="status"` 包 `<CircularProgress>`,**不用 Empty**(`empty.spec.md`「禁止事項」:Empty 是「確定沒有」) |
| 5 | 其他等待 | `CircularProgress` 不傳 `value`;超過 10 秒再加一句說明 |

時間長短與中途變化:

- **1 秒內就會好** → 轉圈與長條都不顯示,只會閃一下。不受這一條管的有兩種:骨架(換頁、換分頁的短暫載入本來就用它),與元件自己的載入樣子(第 1 列;例:Button 的 `loading` 同時擋住重複點擊,一按就要開【AI 推導】)。
- **骨架超過 3 秒** → 建議換成第 4 列有說明的載入畫面。超過 10 秒還用骨架是違規:使用者會懷疑是不是卡住。
- **同一個操作不從轉圈換成長條**(看起來像兩個步驟):一開始不知道進度、中途才算得出來的,維持轉圈到底,或由上層容器換掉整個畫面(例:對話框從「檢查檔案」那一步換到「匯入中」那一步,新的一步直接用長條);不在原地把圓圈換成長條。
- **完成或失敗** → 整個換掉,見「Determinate 達 100% 的 canonical」與「不設 `status` prop」。

### 世界級流派選擇(為何 circular 兩態合一)

兩態放在同一個元件,跟 Material、Chakra 一樣([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/progress/progress.md#L25-L41)、[來源](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/progress/circular-progress.tsx#L63)):同一個圓、同一套尺寸,差別只在有沒有 `value`,使用端記一個元件就好。拆成兩個元件的是 Ant([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/spin/index.en-US.md#L43))與 Mantine([來源](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components)),不採用。

---

## 何時用

選哪一種先看上一段。確定用轉圈時,放的地方決定誰來畫:

- **Button**:傳 `loading`,它自己畫。側欄、樹列尾的小按鈕同樣傳 `loading`(`../../patterns/element-anatomy/inline-action.spec.md`「互動狀態」)
- **欄位**(Input / Select / Combobox / PeoplePicker):傳 `loading={true}`。欄位**保持可編輯**,讀取時仍能繼續改;轉圈在尾端、帶 `aria-busy="true"`,與 `endAction` 互斥(`field-controls.spec.md`「Loading state」,[Ant 的做法](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/input/index.en-US.md#L126))
- **表格格內 / 列上的局部進度**(這一格正在儲存或抓資料):自己放,16–20
- **行內的小進度**(倒數計時、只剩圖示寬度的儲存格裡的完成 %;檔案上傳走 `FileItem`):自己放,傳 `value`

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 大區塊進度、骨架載入、整頁載入 | 見「定位 + 姊妹元件分界(SSOT)」 | 選擇的唯一住處 |
| 通知計數 / 狀態紅點 | `Badge`(dot 模式) | 語義完全不同 |

---

## API

```tsx
export interface CircularProgressProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** 0-100;undefined → indeterminate(旋轉 partial arc) */
  value?: number
  /** 直徑 px,預設 24,≤ 64 建議 */
  size?: number
  /** 視覺 label(inline,font-size inherit,color text-fg-muted) */
  label?: string
  /** Determinate 模式的 affix(indeterminate 忽略) */
  affix?: 'value' | React.ReactNode
  /** A11y label(指定後 shouldAnnounce=true) */
  'aria-label'?: string
}
```

**沒有 `status`**,`affix` 也沒有 `'status-icon'`:完成與失敗由使用端整個換掉(見下方「不設 `status` prop」)。

### 尺寸策略:自由 `number`,跟 Avatar 同一套

不用 `sm | md | lg`:用到的大小從 16 跨到 64,三檔裝不下。值照下方「Size canonical」。

#### Size inheritance table(consumer 傳入的 canonical 值)

| Context | 建議 `size` | 來源 |
|---------|-------------|------|
| 獨立使用 | **24**(預設) | 不傳 |
| Button startIcon loading | `iconSize`(16 / 20) | Button 自己傳 |
| Field endAction loading | `ICON_SIZE[size]`(16 / 16 / 20) | 欄位自己傳(`loading` prop) |
| 選單訊息列(`CommandLoading`,載入列前綴) | `ICON_SIZE[size]`(sm/md 16 / lg 20) | Command 自己傳(`command.tsx#CommandLoading`);與同列選項的圖示同大 |
| Select・Combobox・PeoplePicker 觸發點 loading | `iconSize`(16 / 20) | 觸發點自己傳(`select.tsx#Select`、`combobox.tsx#chevronEl`)。欄位右側的轉圈只表示欄位自己的值在讀取或驗證;選單的讀取只在選單裡顯示,搜尋列不轉圈【AI 推導,BL-269;user 2026-09-09 只有問句提案】(理由見 `command.tsx#CommandInput` 的註解) |
| 取代 Avatar | 與 Avatar size 相同 | 使用端傳 |
| Empty overlay 全頁 loading(有 description) | **48** | 使用端傳。下拉選單不用 48,走上方 16 / 20 |
| 大型 card 中央 | 32–48 | 使用端判 |
| 小卡片(例:儀表板上只放一個數字的卡)重新抓 | **24** | 照「獨立使用」;第一次載入先用骨架(「定位」表第 3 列)【AI 推導】 |

包在別的元件裡(Button / Input 的 `loading`)由那個元件決定大小,使用端不傳;獨立放(Empty、自組卡片)才由使用端傳。

### 最大尺寸建議(不設硬上限)

不設上限(跟 Avatar 一樣),建議 ≤ 64px。要更大時:不知道進度改用 Empty 組合,知道進度改用 `ProgressBar`。

### Determinate 達 100% 的 canonical:**swap 為完成 state,不留 value=100**

到 100% 時使用端**必須換掉**,不留 `<CircularProgress value={100}/>`(看到「滿的 circle」,使用者會以為還在跑):

| 完成後呈現 | 場景 |
|-----------|------|
| 圈起來的勾(`StatusSuccessIcon`) | cell inline |
| 實際內容(list / table / card),沒有資料時是 `<Empty>` | 資料載入完成 |
| 直接消失,回到平常的樣子 | 非同步操作完成 |

打勾還是消失,看**那個位置還要不要告訴人「完成了」**:旁邊沒有別的東西會變(表格格內、一列一件的工作)→ 打勾;內容或按鈕自己已經看得出結果 → 直接消失【AI 推導】。

### 不設 `status` prop — 完成 / 失敗由 consumer 端 swap

成功與失敗由使用端**換成實際內容**(圖示加文字、結果、錯誤訊息),圓圈自己不變綠、不變勾。圖示跟上傳清單、進度條同一套(`../../patterns/element-anatomy/item-anatomy.spec.md`「狀態圖示」)。

```tsx
// ✅ canonical — consumer 端 swap
{saving
  ? <CircularProgress />
  : done
  ? <><StatusSuccessIcon size={16} /> 已完成</>
  : error
  ? <><StatusErrorIcon size={16} /> 失敗,重試</>
  : null}

// ❌ anti-pattern — 不存在的 API
<CircularProgress status="success" />      // 本 DS 無此 prop
<CircularProgress affix="status-icon" />   // 本 DS 無此選項
```

### Size canonical(一條規則)

**若 CircularProgress 放在 field-height 相關容器內,`size` 對齊該容器的 icon 尺寸;否則預設 `24`。**

這樣同一列的圖示才一樣大。逐情境的值見上方「Size inheritance table」;使用端唯一要自己算的是 DataTable 格子裡的轉圈:對齊 cell icon,**`16`(sm/md table) / `20`(lg table)**(`data-table.spec.md` 十一之一)。

**整表重新整理**(已經有資料列)走 `data-table.spec.md` 十三:容器疊 24px 的 `<CircularProgress/>`、表格套 `opacity-disabled`(還沒有資料列的初次載入是 DataTable 的 `loading`,畫骨架、不轉圈)。

這些都是**建議值**:行內與欄位 16 或 20、獨立 24、明確的大型容器 32 或 48。`size` 收任何數字,元件不擋。

### 顏色策略:固定 `text-info` + consumer 覆寫

固定 `text-info`(「正在處理」的語意色),不隨狀態變色。

| Consumer | className | 實際色彩 |
|----------|-----------|---------|
| 獨立 / 全頁 / Empty overlay / Input loading | 無(走預設) | `text-info` |
| Button `loading` 各 variant | `className="text-current"` | 繼承 button `text-on-emphasis` / `text-foreground` |

Track 色鎖 `var(--secondary)`(= neutral-3,與 ProgressBar track 一致)。

### Label 策略:font-size 繼承 + 色鎖 neutral-7

- `label` 在圓圈**右側**,字級跟著外層,顏色 `text-fg-muted`
- 放在元件裡(Button / Field)不用 `label`(元件自己有文字);放在 Empty 裡也不用,那句說明寫在 `description`(「定位」表第 4 列)

### A11y 策略

| 模式 | role | aria 屬性 |
|------|------|----------|
| Determinate(`value` 有值) | `progressbar` | `aria-valuenow / aria-valuemin=0 / aria-valuemax=100` + optional `aria-label` |
| Indeterminate + 有 aria-label / label | `status` | `aria-label={aria-label ?? label}`(顯式 aria-label 優先,label 為 fallback) |
| Indeterminate + 無 label | `aria-hidden=true` | 由父層 `aria-busy` 管理(Button 模式) |

**減少動態**:旋轉對要求減少動態的人**不停止**,改放慢到 3 秒一圈(預設 1 秒;`progress-ring.tsx` 的 `motion-reduce:[animation-duration:3s]`)。停下來會像卡住;Skeleton 相反,完全停止,因為占位塊靜止後仍看得懂。

---

## 視覺與幾何鐵律

- **正方形**:外層 span 與內層 svg 都鎖 `size` 的寬高,使用端傳 `style` 蓋掉外層時圓形仍不變形;本體不加 margin / padding
- **SVG 雙 circle**:track(`var(--secondary)`) + arc(`currentColor`),stroke-linecap round,rotate -90deg 從 12 點起始
- **線寬跟著大小**:`Math.max(2, Math.round(size / 10))`
- **不知道進度的弧長**:固定 25%(`progress-ring.tsx` 沒給 `ratio` 時),整個圈旋轉,只轉不變形(Material 的弧長會伸縮,本 DS 不跟,[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/progress/internal/_circular-progress.scss#L177-L182))
- **只有不知道進度時旋轉**;有 `value` 不轉
- **`align-middle` 鎖死**:圓圈對齊旁邊文字的小寫字母中線。放在文字旁邊時**不需**自己加 `align-middle` 或 `leading-none`
- **數值變化時**弧長過渡 300ms(`transition-[stroke-dashoffset] duration-300`);減少動態時直接換(`motion-reduce:duration-0`)

---

## Do / Don't

✅ **Do**
- 不知道進度 → 不傳 `value`;知道 → 傳 `value={N}`
- 放在 Button / 欄位裡 → 走 `loading` prop,不自己放
- 整頁載入與選單載入 → 見「定位 + 姊妹元件分界(SSOT)」

❌ **Don't**
- 不要自行替圖示加上 `animate-spin` 來表示載入中。需要獨立的載入指示時，使用 `CircularProgress` 並省略 `value`。
- 不要加 `color` / `variant` / `speed` / `thickness` prop
- 不要在本元件外包 `absolute inset-0 flex items-center justify-center` — 有文字解釋用 Empty,選單內用 `CommandLoading`
- 不要拿來當裝飾:它的意思是「還在進行」

---

## 為何僅保留 Overview + Accessibility stories

它只有一個會變的地方(有沒有 `value`),所以:

- **無 Inspector**:兩態在展示頁「儲存格局部載入」一次看得到。
- **ColorMatrix N/A**:弧固定 `text-info`(或跟著外層的字色)、底軌固定 `var(--secondary)`,不隨狀態變色。
- **SizeMatrix N/A**:`size` 是任意數字,由容器決定;各情境用多大列在 `Overview` 的 props 表,48 見展示層 `FullScreenOverlay`。
- **無 StateBehavior**:不能互動,唯一會變的是 `value`。

對應 anatomy story:`Overview` + `Accessibility`;放進儲存格與整頁的樣子在展示頁。

---

## 邊界案例

- **停用**:自己沒有停用狀態。傳 `className="text-current"`(如 Button 載入中)時,圓圈跟著外層的字色走,外層變灰它就變灰。
- **`value=0`**:只畫空的底軌,意思是「還沒開始」。
- **Dark mode**:`text-info` 與 `--secondary` 由 token 自動切換;`text-current` 跟著外層。
- **太小**:不建議 < 12(線寬與圖示擠在一起);太大見「最大尺寸建議」。
- **`value` 超出 0–100** 自動收回範圍;快速連續更新時,弧長直接往最新的值走,不排隊。

---

## 相關

- **ProgressBar** — `components/ProgressBar/progress-bar.spec.md`(linear determinate 姊妹元件)
- **Avatar 自由 size 策略** — `components/Avatar/avatar.tsx`(同 pattern 先例)
- **Empty compose 全頁 loading** — `components/Empty/empty.spec.md`(icon slot 接 ReactElement)
- **Field loading state** — `components/Field/field-controls.spec.md`「Loading state」
- **Button loading prop** — `components/Button/button.tsx`(消費,使用 `text-current` 繼承)

## 命名(2026-04-20 廢除 `Spinner` 併入本元件)

舊的 `Spinner` 只說得出旋轉這一種樣子;併進來之後,知道與不知道進度都是同一個元件。遷移步驟(import / props 對照)→ `governance/archive/2026-12-23-spec-moved/circular-progress.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `badge.spec.md`
- `chart.spec.md`
- `empty.spec.md`
- `progress-bar.spec.md`
- `skeleton.spec.md`
