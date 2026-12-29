# Steps 狀態視覺設計原則(indicator / 焦點外環 / label / connector 的 state 疊加;獨立 SSOT)

> **本 spec 是 Steps 狀態視覺的獨立 SSOT**(2026-09-27 從 `steps.spec.md` 抽出「State」「自動推導」「Focus marker — Outer ring」「Label 色彩」「Connector 路徑色」五段,避免單一 spec 過長;抽出經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。定位、尺寸、順序與展開、方向、API、讀屏仍住 `./steps.spec.md`;「指示點不是命中目標」講的是命中區、不是狀態,也留在 `steps.spec.md`。程式碼對應 `steps.tsx`(`computeState` / `resolveRingColor` / `getOuterRingStyle`)。
>
> **Layout Family**:同 `steps.spec.md`(`patterns/element-anatomy/item-anatomy.spec.md` Family 2 List item 的消費者);本檔不另立 family。

## State(Content state,跟 Focus 正交)

| State | 視覺 | 觸發 |
|---|---|---|
| `upcoming`(linear) | 灰底(inline `background: var(--muted)`)+ 灰字(`text-fg-disabled`)| 未走到 |
| `current`(linear;不照順序的見下方 non-linear 矩陣) | 藍底(`bg-info`)+ 白字數字 | step === `value` 且不在 completedValues / errorValues |
| `completed` | 藍底(`bg-info`)+ 白色 ✓ | step 在 `completedValues` 內 |
| `reachable` | 藍底(`bg-info`)+ 白字數字(僅 linear;sm 為空心環)| linear 下「下一個未完成」step(非 current / completed / error),可點 |
| `error` | 紅底(`bg-error`)+ 白色 ✕ | step 在 `errorValues` 內(或單項 `state="error"` override)|

### Sm size 的 state 視覺

sm 沒有 icon 空間,用色塊表達:
- `upcoming` → 灰實心點(`bg-fg-disabled`)
- `current`(linear)→ 藍色**空心**環(`border: 2px solid var(--info-hover)`);non-linear current 走灰實心點(`bg-fg-disabled`)。`reachable` 也是空心環
- `completed` → 藍實心點(`bg-info`)
- `error` → 紅實心點(`bg-error`)

### 自動推導(順序即優先級,對齊 `computeState`)

**Consumer 不手寫每個 step 的 state**。State 由 Steps root 的 props 依下列順序推導(`steps.tsx` `computeState`):

```
per-item state override(escape hatch)              → 直接採用
step 在 errorValues                                 → error(優先於 completed;交集一律 error)
step 在 completedValues                             → completed
step === value                                      → current(linear / non-linear 都成立)
linear && step 在 reachable(completed ∪ 首個未完成)→ reachable
其他                                                → upcoming
```

Per-item `state="error"` 是 **escape hatch**,只用在 inline JSX 想直接宣告錯誤的罕見場景;一般用 `errorValues`,不要混用。

### 為什麼非 linear 的 current 不渲染 filled 藍

`value` 指到的那一步在兩種模式下 content state 都是 `current`,但 **filled 藍的「正在做」視覺只屬於 linear**。非 linear 每一步都能點,停在哪一步不代表做到哪一步,所以圓維持中性、跟沒走到的步同底同字;「你在哪」只看有沒有外環,「狀態」看圓本身。跟 TreeView 步驟導覽樹同一種用法(`../TreeView/tree-view.spec.md`「選取」;user 2026-10-21T09:40Z 以問句提出,AI 逐項實測對得上)。

---

## Focus marker — Outer ring(outline + offset,bounding box 永遠不變)

**`value` 指向的 step,透過「outline 外圈環」視覺表達 focus**。

### Outer ring 的關鍵設計

- **Bounding box 固定**:focus 外環以 outline 表達,不改變 indicator 的 bounding box——focused / non-focused 佔用完全相同的寬高(md=24px,lg=32px,sm=24px 排版盒)
- **透明間隙 + 外環**:`outline` 2px、`outline-offset` 2px —— indicator 與環之間那 2px 是**透明**的,露出底下真正的背景,形成「indicator 外有一圈帶間隙的環」;數值見 steps.tsx `getOuterRingStyle`(`RING_GAP_PX` / `RING_WIDTH_PX`),與全 DS 焦點框(`styles/base.css` `:focus-visible` 的 `outline: 2px solid var(--ring); outline-offset: 2px`)同一組粗細與間隙。outline 不改變 bounding box,因此不會推動連接線或文字。
- **Ring 色由 state 決定**:`error` → `--error-hover`;non-linear `current` → `--border-hover`;其餘(linear `current`、`completed`)→ `--info-hover`。`value` 指到的那一步只會是這三種 state(推導順序見上),所以 `upcoming` / `reachable` 永遠沒有外環。三種都取「滑過」那一階:「持續的狀態不用滑過那一階」在這裡是例外(`../../tokens/color/color.spec.md`「邊框 / 分隔」)【AI 推導】

### State × Focus 視覺矩陣(md/lg)

filled 底色與內容色**完全由 content state 決定,不因 focused 改變**;focused 只額外疊一圈 outline 外環。

| State | 底色 + 內容(有沒有外環都一樣) | `value` 指到時的外環 |
|---|---|---|
| upcoming(linear)| `bg-muted` + `fg-disabled` 數字 | 不會發生(指到就變 current) |
| upcoming(non-linear)| `bg-secondary` + `foreground` 數字 | 不會發生(同上) |
| reachable(只有 linear)| `bg-info` + white 數字 | 不會發生(同上) |
| current(linear)| `bg-info` + white 數字 | `--info-hover`,一定有 |
| current(non-linear)| `bg-secondary` + `foreground` 數字 | `--border-hover`,一定有 |
| completed | `bg-info` + white ✓ | `--info-hover` |
| error | `bg-error` + white ✕ | `--error-hover` |

- **兩種 upcoming 底色刻意不同**:linear 的呈現「鎖住/還到不了」(灰底弱字);non-linear 的每一步都可點,用中性、可讀的底與字。
- **`disabled` 的步**:圓點疊 `opacity-disabled`(保留狀態色),步驟名與說明換 `text-fg-disabled`。
- **為什麼 linear upcoming 用 `--muted` 而不是 `--bg-disabled`**:圓點是 `aria-hidden` 的狀態圖示,填色是「狀態色盤」不是「互動元件背景」;「還沒輪到」與「停用」是兩件事。Atlassian Progress Tracker 同樣把 `unvisited` 與 `disabled` 分成兩個 status([marker.js](https://unpkg.com/@atlaskit/progress-tracker@11.4.4/dist/esm/internal/marker.js) L8 / L11)。

### Sm 尺寸的 focus 處理

sm 的 8px dot 用同一套 `getOuterRingStyle` outline 外環在 dot 外圍繞圈——**但仍在 24px 的 indicator 排版盒內**,所以 bounding 不變。(那個盒是欄寬,不是命中區;見 `steps.spec.md`「指示點不是命中目標」。)

### 為什麼 bounding 不變這麼重要

連接線的起點 / 終點貼著 indicator 的邊緣算。外環若佔 layout,有外環的那一步連接線就會比別步短一點;outline 不佔 layout,所有步用同一條公式。

### 為什麼外環與圓之間要有一圈間隙

同色的環直接貼著圓會讀成「雙圈」;隔 2px 間隙,每一種 state 都看得清楚。

**間隙必須是透明的,不可以用某個底色「畫」出來**(2026-09-26 修,待辦總帳 N48 / L14):用 `var(--surface)` 畫的假間隙在深色會透出底下的環色;換成不透明色,放在卡片、對話框、側欄裡時也不會剛好等於底下的背景。所以用 `outline` + `outline-offset`:offset 那一圈不畫任何東西,露出的永遠是真正的背景,與全 DS 焦點框同一種畫法(`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」)。修前寫法、兩主題實測色值與 user 09-25 原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

### Ring 不是 selection marker

ring 只表達「你在這一步」。Steps 不是 SelectMenu / DropdownMenu 這類 selection control,`patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」規則 B 的 `bg-neutral-selected`、radio 圓圈等 selection 視覺**都不適用**。

---

## Label 色彩(error state 例外)

Label 色彩優先順序:

```
disabled > error > focused > default
```

- `disabled` → `text-fg-disabled`(最優先,覆蓋所有其他狀態)
- `error` → **`text-error-text`**(error state 時 label 變紅,跟 indicator 的紅 ✕ 協調表達「這步出錯」)
- `focused`(非 disabled 非 error)→ `text-foreground`(使用者目前在這一步,加強)
- `default` → `text-fg-secondary`(一般狀態)

### 為什麼 error label 要跟 indicator 同色

步驟名是 indicator 的延伸資訊:紅 ✕ + 紅步驟名一起說「這步出錯」。這跟 Field 的「label 只是欄位名,error 靠 help text 表達」(`components/Field/field.spec.md`「樣式規範」)不衝突:Steps 是**進度指示器**,不是**輸入容器**。

### Description 沒有 error 變色

Description 在 error state 下維持 `text-fg-secondary`:為什麼出錯寫在 `<StepContent>` 裡(可以用 `text-error-text`),說明再變紅就是三層紅,過度壓迫。

---

## Connector 路徑色

連接 `stepA → stepB` 的 connector:**當且僅當 stepA 是 completed 時,該 connector 為藍色**(`bg-info`),其他一律灰(`bg-border`)。connector 是一條有底色的 1px div line,故用 `bg-*` 而非 `border-*`;1px 用透明邊框撐,縮放時才不會有的粗有的細(`../Separator/separator.spec.md`「邊界案例」)。強制高對比時邊框也會畫出來:完成的那段是系統的選取色,其他是系統的字色(`../../tokens/color/forced-colors.spec.md`「強制高對比(forced-colors)」)。

### 為什麼藍色只跟 completedValues 走,不跟 value 走

藍色代表「實際走過的進度路徑」,要跟圓的底色一致。非 linear 把 `value` 跳到還沒完成的第 5 步時,第 1–4 步仍是中性底;線若跟著 `value` 變藍,就成了「藍線連灰 step」。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/steps-state-visuals.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `steps.spec.md`
