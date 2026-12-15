---
name: performance-audit
description: Performance audit for design-system components and product UI. Checks render count, unnecessary re-renders, memoization gaps, bundle size impact, useEffect chains, context thrashing. Invoke when user says「這元件效能如何」「為什麼很卡」「bundle 變大」「re-render 太多」, auto-invoked by `/component-quality-gate` Phase 4.5 (advanced mode) and `/design-system-audit` Dimension D3.
---

<!-- _generated: canonical provider skill projection; source: skills/performance-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#稽核 canonical 「D1 設計語言 / D2 程式語言 / D3 效能 / D4 UX / D5 視覺 / D6 原則自檢」 sha:899ed713ee1e -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 sha:f8f952edefa6 -->
<!-- @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠這支技能執行,本技能宣告的觸發那一層沒變,判定不用改 -->

# Performance Audit — 元件效能稽核

## 存在意義

現有 `/design-system-audit`(全 dim per design-system-audit SSOT,code/spec 層)+ `/visual-audit`(pixel 層)**都不看效能**。render 次數過多、context 亂鋪、useEffect 鏈條過長這類 bug:
- tsc 過、eslint 過、視覺正常
- production 卡
- 日常 dev 看不出來,到 stakeholder demo 才爆

本 skill 作為稽核 6 維度的 **D3 元件效能** canonical home。

## 改善的界線:只改效能做法,看得見的樣子不變

- **user 原話**(2026-12-13,同一天說了兩次。第一次,出處 BL-481 `source[2]`:「同時不改壞任何既有好的東西以及既有已經定義好的 UI/UX ，對吧？」。第二次,出處 `governance/backlog/items.json` BL-481 `source[1]`;「同一個原則」指 BL-011 `source[7]`「如果我們定義的SSOT UI/UX合情合理就確保不要改壞但框架效能技術等可以對標標竿？」):「元件效能的對標與改善應該也是遵循同一個原則？如果我們定義的SSOT UI/UX合情合理就確保不要改壞」
- **怎麼做**(AI 推導的落地做法,不是 user 原話):不改壞的範圍不只看得見的樣子,也包括既有行為、無障礙與其他元件的效能,由改到的檔在 CI 對應的檢查加修前後量測證明。效能做法(渲染方式、排程、圖層、記憶化)可以照世界級設計系統對標,但看得見的 UI/UX(版面、互動時機、視覺、動畫的樣子)以 DS 規格為準(meta-patterns M23)。每個修正都要附三樣:修前後同一套量測數字、拿掉修正就回到修前的對照組、看得見的樣子沒變的量化證明(例:逐幀像素差,錨例 `motion.spec.md`「進出場只動不透明度與位移,不動 filter」)。
- **「合情合理」這個前提要先判,不能跳過**(效能與框架改動都適用,例:表格捲動結構改版;出處 BL-011 `source[9]`,user 原話:「這個有前提吧？我的原話不是說如果我們的ssot是合理的話那就那樣做，那這個部分你有確認過了嗎」):改動碰到的行為先分兩種 —— 規格有寫的照規格;規格沒寫、只是舊結構順帶出來的舊行為(例:勾選框與捲動區的 Tab 先後),先拿一手來源(WCAG、W3C APG、世界級元件原始碼)判它合不合理再定。合理 → 保留,不必問 user;判出不合理,或兩種都說得通而改了使用者會感覺到 → 列 P2H 交 user。沒判就說「照原則保留」或「照原則改」都不行(AI 推導的做法;2026-12-13 錨例:協調者沒判前提就說「照原則改回、不需要你決定」,被 user 追問後才查 APG 鍵盤介面頁「create a tab sequence that moves focus left to right」確認舊順序合理)。
- **看得見的 UI/UX 一樣時,結構照標竿、效能盡量做**(AI 推導的落地做法,依據是 user 的兩句問句 —— 問句不是規則,範圍取原題那一型。原題 = 表格捲動結構「A 自組 / B 照 AG Grid 37」二選一,兩者靜止畫面一樣、差在快速捲動露白(BL-011 `decisions`、BL-507)。出處 BL-011 `source[10]`,user 原話:「2.看得見的部分一樣不就代表 ssot的 UI/UX 一樣？那如此的話是否應該對齊標竿同時盡可能地最佳化效能？」;類似問題,出處 BL-011 `source[11]`:「有類似的問題應該也是同樣原則的處理方式吧？」):兩種做法(結構、框架、渲染方式)量得出看得見的 UI/UX 一樣(靜止畫面與互動都一樣),就是框架選擇 —— 照標竿的做法,不列成要 user 二選一的取捨,並在標竿做法上盡量最佳化(先用標竿自己的手法,再加不改標竿結構的手法,每一招附加 / 不加兩面量測,沒效的拿掉)。兩者有任何看得見的差別(例:極快速捲動時短暫露白)就不是「一樣」:差別落在既有規格已定量的範圍、而且過得了既有的「不改壞」閘(例 `node_modules/@qijenchen/design-system/src/components/DataTable/data-table-scroll-performance.spec.md:336`)→ 照規格,在標竿做法上最佳化;過不了閘,或差別是既有規格沒管到的 → 是 user 看得見的取捨,最佳化做盡後帶兩面數字列 P2H 交 user,不得自行歸成「只是效能結果」而不問(2026-12-14 錨例:協調者把表格捲動結構列成二選一交 user,user 以上面兩句反問;B 照標竿最佳化做盡後,釘選欄上快速滾輪的露白仍是 main 的 3.7–6.0 倍、超過閘上限 1.5 倍,照本段列 P2H,BL-507)。
- **一定會改到看得見的樣子的改善**:不自己做,列成 P2H(產品／UI／UX SSOT 取捨,見下方「Authority classification」)交 user 決定。

## 觸發時機(對齊 shared governance 稽核 canonical)

| 情境 | 模式 | 本 skill 跑什麼 |
|------|------|----------------|
| 新元件 merge 前 | 進階強制 | 全面(render count / memo / bundle) |
| 元件新功能 | 進階強制 | 全面 scoped to 新 prop / variant |
| 產品 demo 前 | 進階強制 | scoped to URL(常用頁 route) |
| 日常 dev | 高效 | tsc pass + bundle diff 門檻即可 |
| Release cut | 進階 + 全 DS scope | 全 DS render / memo / bundle 全跑 |

## Preconditions

- 元件 folder 存在於 `node_modules/@qijenchen/design-system/src/components/{Name}/`
- `node_modules` 已安裝
- Storybook 可啟動(用於 render-count 測量)

## Workflow

### Phase 0 — Scope 判定(一致性類必先全掃)

- 若 scope = 單元件 → 走 Phase 1-3 對該元件
- 若 scope = 全 DS / URL → **先全掃列出所有 hot path**(render 過多元件 / bundle 大元件 / context 亂鋪元件),Phase 1-3 按 impact 排序逐一 audit

### Phase 1 — Render & re-render

查 4 項:
1. **Unnecessary re-render**:consumer 改 prop / state 時,本元件是否 re-render?`React.memo` 是否需要?
2. **Inline 物件 / 函式 prop**:`style={{ ... }}` / `onClick={() => ...}` 每 render 造新 ref → child memo 失效
3. **Context 粒度**:`<ThemeProvider value={theme}>` 若含頻繁變動 field(e.g. `openMenuId`)→ 整個 subtree 重渲。Context 必切分粒度或用 selector
4. **Key 穩定性**:list items 用 `key={index}` 導致無意義 remount

**工具**:
- React DevTools Profiler record → 看 flame graph
- `why-did-you-render` dev dep 觸發警告(**尚未落地**;trigger = 下一個 render-storm 類 bug 實例時一併引入,roadmap 殘項列冊)
- 直接 grep pattern(inline style / arrow onClick)

### Phase 2 — Memoization / dependency

查 3 項:
1. **useMemo / useCallback dep array**:遺漏 dep(stale closure)/ 多 dep(無效 memo)
2. **useEffect dep array**:同上;特別注意 object / array dep(每 render 新 ref → 無限迴圈或無效 cleanup)
3. **Computed value in render**:重計算 heavy op(sort / filter / 轉換) → 必 `useMemo`

### Phase 3 — Bundle size

查 3 項:
1. **Direct heavy import**:`import * as Icons from 'lucide-react'`(全庫入 bundle) vs `import { Check } from 'lucide-react'`
2. **Lazy-loadable portion**:Dialog / Sheet / Coachmark 等 rare-use overlay,可 `React.lazy` 減首屏
3. **Duplicate dep**:`framer-motion` vs `motion/react` / 不同版本 react-day-picker 等

**工具**:
- `npx vite build --report`(vite bundle visualizer)
- **bundle-size gate(已落地 2026-07-07)**:`npm run build`(budget SSOT = the product build/bundle budget configuration,total + top-8 entry 各 +10% headroom;同一份檔的 `sizeLimit` 段是排程 size-limit 量的含相依 gzip 上限,`--init` 一次重設兩段、`--section=raw|size-limit` 只重設其一;CI `verify-static` job 直呼 `run the product-specific --silent check only when package.json defines it`(`.github/workflows/ci.yml`,2026-09-21 接進;舊句「governance check and protected product CI 內建必跑」的 `perform the equivalent check described in the common product instruction (governance check and protected product CI.mjs is DS-author-only)` 已於 2026-08-04 退役,檔案已不存在);蓄意增大 → `--init` 更新 budget + commit 說明)

### Phase F — Report and route

產出:

```markdown
# Performance Audit — {Scope} — {YYYY-MM-DD}

## Summary
- Render issues: N
- Memoization gaps: M
- Bundle impact: K KB

## Findings(按 impact 排序)
### P0: {title}
- 位置: {file:line}
- 現況: {render count / bundle contribution}
- 建議: {具體修法}
- 是工程／治理修實作(P2E auto)，還是產品／UI／UX SSOT 真取捨(P2H)?

## Authority classification
- P2E:{工程／治理 finding，交 canonical owner 自主修復}
- P2H:{只有真正產品／UI／UX SSOT 取捨才列 exact target-bound decision}
```

本 skill 保持 read-only，report 是 evidence receipt；caller／canonical owner 對 P2E 直接接續
修復與驗證，不把 read-only skill boundary 誤當 user checkpoint。只有 P2H 或
shared-governance human-only boundary 才停止。

## Non-goals

- 不改 code / spec(純 read-only report)
- 不做 micro-benchmark(10ms 以下差異不 report,噪音太多)
- 不處理 network / backend(純前端 render / bundle)

## 相關

- `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/SKILL.md` — 全 dim 統籌(per design-system-audit SSOT);本 skill 是 D3 補位
- `node_modules/@qijenchen/design-system/ds-canonical/skills/visual-audit/SKILL.md` — pixel 層(D5)
- `node_modules/@qijenchen/design-system/ds-canonical/skills/ux-audit/SKILL.md` — UX 行為層(D4)
- `node_modules/@qijenchen/design-system/ds-canonical/skills/component-quality-gate/SKILL.md` — Phase 4.5 進階模式 chain 本 skill
