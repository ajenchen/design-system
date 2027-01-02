---
name: performance-audit
description: Performance audit by measurement for design-system components and product UI — needless re-renders, memo and effect dependencies, bundle size. Invoke when user says「這元件效能如何」「為什麼很卡」「bundle 變大」「re-render 太多」, auto-invoked by `/component-quality-gate` Phase 4.5 (advanced mode) and `/design-system-audit` Dimension D3. Not for network or backend speed.
---

<!-- _generated: canonical provider skill projection; source: skills/performance-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#稽核 canonical 「D1 設計語言 / D2 程式語言 / D3 效能 / D4 UX / D5 視覺 / D6 原則自檢」 -->
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動」 -->

# Performance Audit — 效能稽核

型別過、畫面正常,上線還是可能卡。這支技能量「重畫幾次」與「檔案多大」,只回報、不改程式。不查網路與後端。

## 改善的界線:只改效能做法,看得見的樣子不變

- **user 原話**(2026-12-13,同一天說了兩次。第一次,出處 BL-481 `source[2]`:「同時不改壞任何既有好的東西以及既有已經定義好的 UI/UX ，對吧？」。第二次,出處 `governance/backlog/items.json` BL-481 `source[1]`;「同一個原則」指 BL-011 `source[7]`「如果我們定義的SSOT UI/UX合情合理就確保不要改壞但框架效能技術等可以對標標竿？」):「元件效能的對標與改善應該也是遵循同一個原則？如果我們定義的SSOT UI/UX合情合理就確保不要改壞」
- **怎麼做**(AI 推導的落地做法,不是 user 原話):不改壞的範圍不只看得見的樣子,也包括既有行為、無障礙與其他元件的效能,由改到的檔在 CI 對應的檢查加修前後量測證明。效能做法(渲染方式、排程、圖層、記憶化)可以照世界級設計系統對標,但看得見的 UI/UX(版面、互動時機、視覺、動畫的樣子)以 DS 規格為準(meta-patterns M23)。每個修正都要附三樣:修前後同一套量測數字、拿掉修正就回到修前的對照組、看得見的樣子沒變的量化證明(例:逐幀像素差,錨例 `motion.spec.md`「進出場只動不透明度與位移,不動 filter」)。
- **「合情合理」這個前提要先判,不能跳過**:改動碰到的行為先分兩種 —— 規格有寫的照規格;規格沒寫、只是舊結構順帶出來的舊行為(例:勾選框與捲動區的 Tab 先後),先拿一手來源(WCAG、W3C APG、世界級元件原始碼)判它合不合理再定。合理 → 保留,不必問 user;判出不合理,或兩種都說得通而改了使用者會感覺到 → 列 P2H 交 user。沒判就說「照原則保留」或「照原則改」都不行。
  - 適用:效能與框架改動都適用,例:表格捲動結構改版。
  - 出處:BL-011 `source[9]`,user 原話:「這個有前提吧？我的原話不是說如果我們的ssot是合理的話那就那樣做，那這個部分你有確認過了嗎」。
  - 分兩種判是 AI 推導的做法。2026-12-13 錨例:協調者沒判前提就說「照原則改回、不需要你決定」,被 user 追問後才查 APG 鍵盤介面頁「create a tab sequence that moves focus left to right」確認舊順序合理。
- **看得見的 UI/UX 一樣時,結構照標竿、效能盡量做**:兩種做法(結構、框架、渲染方式)量得出看得見的 UI/UX 一樣(靜止畫面與互動都一樣),就是框架選擇 —— 照標竿的做法,不列成要 user 二選一的取捨,並在標竿做法上盡量最佳化(先用標竿自己的手法,再加不改標竿結構的手法,每一招附加 / 不加兩面量測,沒效的拿掉)。
  - **有任何看得見的差別就不是「一樣」**(例:極快速捲動時短暫露白):差別落在既有規格已定量的範圍、而且過得了既有的「不改壞」閘 → 照規格,在標竿做法上最佳化;過不了閘,或差別是既有規格沒管到的 → 是 user 看得見的取捨,最佳化做盡後帶兩面數字列 P2H 交 user,不得自行歸成「只是效能結果」而不問。
  - **使用端照自己的規格與檢查判**:「既有規格」是自己產品的規格加已裝 DS 元件的 `*.spec.md`,「不改壞」閘是自己 repo 的 `npm run governance:check`、`npm run typecheck`、`npm run lint:imports`、`npm run build`、`npm run audit:a11y` 加改前改後同一套量測。
  - 出處:這是 AI 推導的落地做法,依據是 user 的兩句問句 —— 問句不是規則,範圍取原題那一型:兩種結構靜止畫面一樣、只差在效能表現的二選一。出處 BL-011 `source[10]`,user 原話:「2.看得見的部分一樣不就代表 ssot的 UI/UX 一樣？那如此的話是否應該對齊標竿同時盡可能地最佳化效能？」;類似問題,出處 BL-011 `source[11]`:「有類似的問題應該也是同樣原則的處理方式吧？」。
  - **原題與錨例(DS repo 專用)**:原題 = DS 表格捲動結構「A 自組 / B 照 AG Grid 37」二選一,差在快速捲動露白(BL-011 `decisions`、BL-507);「不改壞」閘例 `node_modules/@qijenchen/design-system/src/components/DataTable/data-table-scroll-performance.spec.md`「比值閘的 A/A 修正子與雜訊底」的 fail-cap 那一列。2026-12-14 錨例:協調者把它列成二選一交 user,user 以上面兩句反問;B 照標竿最佳化做盡後,釘選欄上快速滾輪的露白仍是 main 的 3.7–6.0 倍、超過閘上限 1.5 倍,照本段列 P2H(BL-507)。
- **一定會改到看得見的樣子的改善**:不自己做,列成 P2H(產品／UI／UX SSOT 取捨,判法見 `../product-ui-audit/references/report-template.md`「Severity 分類」)交 user 決定。

## 觸發時機(對齊 shared governance 稽核 canonical)

| 情境 | 走多少 |
|------|--------|
| 新元件合併前 | Phase 1 到 Phase 3 全部 |
| 元件加新功能 | 三段都看,只看新的屬性與變體 |
| 產品要給人看之前 | 常用的那幾頁 |
| 日常小修 | 型別過,檔案大小沒超過 `npm run build` 的上限(DS repo 專用;使用端寫出比改之前差多少) |

前三列必做。

## Preconditions

- 只查網頁;別的平台的畫面與程式交給那個平台元件庫附的技能,怎麼認照 `/ui-flow`「先認要做哪個平台」。
- 目標跑得起來:元件用 Storybook,產品頁用網址。
- 一次查很多時,先列出重畫最多、檔案最大、context 包最廣的,照影響大小排順序。

## Workflow

### Phase 1 — Render & re-render

用 React DevTools Profiler 錄一次真實操作,先看哪些元件重畫、重畫幾次,再回程式找原因:

1. **不該重畫卻重畫**:改的東西跟它無關,它卻跟著重畫。
2. **每次都是新的物件或函式**:`style={{…}}`、`onClick={() => …}` 傳給有記憶化的子元件,記憶化就沒用。子元件沒有記憶化時不算問題【AI 推導 2026-12-23】。
3. **context 太大包**:常變的值(例:現在打開的是哪個選單)跟不變的值放同一個 context,整棵都重畫 → 拆開。
4. **清單的 key 不穩定**:會增減或換順序的清單用索引當 `key`,後面每一列都跟著重畫,輸入到一半的內容也會留在錯的列。固定不變的清單不算【AI 推導 2026-12-23】。

`why-did-you-render` 還沒裝;下次遇到大量重畫的 bug 時一併引入。

要加記憶化就附修前修後的數字,照上面「改善的界線」。

### Phase 2 — Memoization / dependency

1. **少寫或多寫相依**(`useMemo`、`useCallback`、`useEffect`):少寫會用到舊值,多寫會讓記憶化白做。
2. **相依每次都是新的**:物件或陣列每次重建,effect 一直重跑。
3. **每次都重算很重的東西**:大量資料的排序、過濾、轉換沒有記住結果。

### Phase 3 — Bundle size

1. **整包匯入**:`import * as Icons from 'lucide-react'` 改成 `import { Check } from 'lucide-react'`。
2. **少用的可以晚點載**:很少打開的大浮層用 `React.lazy`。
3. **同一個用途裝了兩套**:例如兩個版本的日期套件。

**工具**:
- 改前改後各跑一次 `npm run build`,比建置印出的各 chunk 大小
- **bundle-size gate(DS repo 專用,已落地 2026-07-07)**:DS 的 `check:bundle-size`(CI `verify-static` job 跑),上限住 DS 套件的 `bundle-budget.json`(total + top-8 entry 各 +10% headroom;同一份檔的 `sizeLimit` 段是含相依、gzip 後的上限,由同一個 job 的 size-limit 量,每天的排程再量一次);蓄意增大 → `--init` 一次重設兩段(`--section=raw|size-limit` 只重設其一)+ commit 說明。使用端沒有這支閘與上限檔:照上一條比大小,蓄意增大寫進 PR 說明。

### Phase F — Report and route

```markdown
# Performance Audit — {範圍} — {YYYY-MM-DD}

重畫 {N 條} · 記憶化 {N 條} · 檔案大小 {改前 KB → 改後 KB}

| 嚴重度 | 誰決定 | 位置 | 量到什麼(怎麼量) | 建議 |
|---|---|---|---|---|
| P1 | P2E | src/app/orders/OrderTable.tsx:88 | 搜尋框打一個字,120 列全部重畫(Profiler) | 把搜尋字移出表格的 context |
```

- 重畫、重算與檔案大小的發現,每條都要有量到的數字與量法;少寫相依這種讀程式就看得出的錯,寫檔案與行號。相差 10ms 以下不報:雜訊太大,分不出真假。
- 修法不能動到看得見的樣子,照上面「改善的界線」。嚴重度與誰決定(P2E 自己修、P2H 交使用者)都照 `../product-ui-audit/references/report-template.md`「Severity 分類」。報告交回呼叫的人接著修。

## 相關

- 哪一支稽核報哪一種問題 → `../product-ui-audit/SKILL.md`「同一個問題誰報」。
- `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/SKILL.md` — 全 dim 統籌(per design-system-audit SSOT);本 skill 是 D3 補位
- `node_modules/@qijenchen/design-system/ds-canonical/skills/component-quality-gate/SKILL.md` — Phase 4.5 進階模式 chain 本 skill
