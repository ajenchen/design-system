# steps-state-visuals.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Steps/steps-state-visuals.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 沒走到的步為什麼用 --muted 而不是停用底色

規則留在 `steps-state-visuals.spec.md`「Focus marker — Outer ring(outline + offset,bounding box 永遠不變)」。

| State | 底色 + 內容(focused / non-focused 相同) | Focused 額外疊加 |
|---|---|---|
| upcoming(linear)| `bg-muted` + `fg-disabled` 數字 | `--info-hover` 外環 |
| upcoming(non-linear)| `bg-secondary` + `foreground` 數字 | `--info-hover` 外環 |
| current(linear)| `bg-info` + white 數字 | `--info-hover` 外環 |
| current(non-linear)| `bg-secondary` + `foreground` 數字 | `--border-hover` 外環 |
| completed | `bg-info` + white ✓ | `--info-hover` 外環 |
| error | `bg-error` + white ✕ | `--error-hover` 外環 |

> **linear vs non-linear upcoming 底色刻意不同**:linear upcoming 用 `bg-muted` + `fg-disabled`(灰、弱字 = 「還到不了/鎖住」);non-linear upcoming 用 `bg-secondary` + `foreground`(中性、可讀 = 「可導覽但非當前」)。因為 non-linear 模式所有 step 都可點(reachable),upcoming 不該呈現 linear 那種「鎖住」的 muted 感。
>
> **為何 upcoming 用 `--muted`(locked surface)而非 `--bg-disabled`(互動元件 disabled)**:indicator 是 `aria-hidden` 狀態圖示(非互動 control),填色是「狀態色盤」不是「互動元件背景」;linear upcoming 恰是不可點(`isClickable`=false、無 `role=button`)的 locked 狀態。世界級對照:Atlassian Progress Tracker `unvisited` ≠ `disabled` 為兩個獨立 status(各自一個樣式,[@atlaskit/progress-tracker@11.4.4 marker.js](https://unpkg.com/@atlaskit/progress-tracker@11.4.4/dist/esm/internal/marker.js) L8 / L11);Carbon `incomplete`(`$border-subtle`,[#L202-L208](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/progress-indicator/_progress-indicator.scss#L202-L208))≠ `disabled`(`$icon-disabled`,[#L250-L256](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/progress-indicator/_progress-indicator.scss#L250-L256));Ant Steps `wait` 預設主題用 `colorFillContent`/`colorTextLabel`,只有 wireframe 主題才改用 `colorTextDisabled`([steps/style/index.ts#L205-L207](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/steps/style/index.ts#L205-L207))。三家都以 neutral/locked 語義處理 upcoming。元件真正的停用(`disabled` prop):圓點疊 `opacity-disabled`(保留狀態色),步驟名與說明換 `text-fg-disabled`。

**注意 linear mode 的 current 永遠 focused**,所以 linear mode 下 current step 永遠帶外環(底色仍是 filled 藍,只是多疊一圈 ring)。
