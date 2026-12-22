> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# Phase 3.5 Self-audit checklist(/prototype 用)

對齊 shared governance `# 稽核 canonical` M6(stakeholder-visible 產出 → 強制進階模式)。比稿本質是「給 stakeholder 選視覺方向」,6 維任一沒 audit 好就 present = 比稿品質失準。

## 6 維對應 skill

| 維度 | Skill | Audit scope |
|------|-------|-------------|
| **D1 設計語言一致** | `/product-ui-audit` | 7 dim(token 紀律 / layout primitive / 元件使用 / mindset / 幾何 / a11y / D6 原則自檢) |
| **D2 程式語言一致** | `run the product-specific typecheck:stories check only when package.json defines it`(比稿是 story 檔)+ `npm run build` + lint(根目錄 `tsc --noEmit` 一個檔都不檢查,不算) | exploration 目錄 |
| **D3 元件效能** | `/performance-audit` | render / memo / bundle(per candidate) |
| **D4 UX 行為** | `/ux-audit` | keyboard / focus / ARIA / animation |
| **D5 視覺品質** | `/visual-audit` | Layer A mechanical + Layer B AI judgement |
| **D6 設計原則自檢(5 子維)** | chain `principle-audit-protocol.md` | 合理 / 一致 / 無矛盾 / 完整 / predicate 自測 |

## 執行順序

0. **Flow snapshot coverage 前置檢查**(M15,Phase 3.5 gate 前必過):exploration 必含 OpenSnapshot 類 stories,涵蓋所有 UI flow state(initial / open / confirm / success / error / empty)。Pattern:`defaultOpen` / `useState(true)` / play() interaction 讓 Playwright 能截圖(Dialog / Sheet 類模態浮層的開啟快照標 `test-only`、讀者看的範例按了才開,見 `node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md`「預設開啟的模態浮層 story」)。未提供 = block audit。
1. `use the active browser/Storybook screenshot workflow and preserve visual evidence`(D5 Layer A,產 snapshots)
2. Chain `/product-ui-audit`(D1)scope 到 `src/explorations/{topic-slug}/`
3. Chain `/performance-audit`(D3)scope 到 exploration
4. Chain `/ux-audit`(D4)scope 到 exploration
5. Chain `/visual-audit`(D5 Layer B AI judgement)讀 `snapshots/*.png`
6. **D6 真 scan**:chain `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/principle-audit-protocol.md` 對 exploration code 跑該檔全部子維;依判斷公式 auto / STOP
7. **Self-improvement capture**(強制 step,見 meta-patterns M7「audit skill 必加 Self-improvement capture」)

## Gate 規則(嚴格)

| Finding | 處理 |
|---------|------|
| D1 / D2 P0(token alias / 硬色 / 幾何違反 / tsc error) | 必修 |
| D5 Layer A violation(contrast AA 不過 / geometry assertion fail) | 必修(視同 P0) |
| D3 / D4 高 impact finding(render 爆 / keyboard 不通 / ARIA 缺) | 必修 |
| D5 Layer B 明顯設計問題 | 必修 OR notes.md 明文 rationale |
| D6 engineering/governance canonical 疑點 | P2E，依 evidence + hard gates 自主修 |
| D6 產品／UI／UX SSOT 真取捨 | P2H，列 exact target-bound STOP |
| Code P1 > 3 筆 | 工程 blast radius，批次自主修並驗證 |
| 無 P0 + Layer A 乾淨 + D3/D4 無高 impact | 可進 Phase 4 |
