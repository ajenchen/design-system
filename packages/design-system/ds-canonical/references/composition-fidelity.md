# Composition Fidelity(SSOT)

**驗的是「使用端有沒有用對 DS」(conformance),不是「使用端的畫面跟 DS 展示頁長得一不一樣」(pixel-identity)。** 產品範本的內容本來就跟展示頁不同,拿來逐像素比一定全紅、每一筆都是誤報(2026-06-02 前這樣比過,連紅 30 次)。

其他設計系統也分成兩件事:
- **用對 DS** → 靜態檢查,不比截圖:Polaris [`stylelint-polaris`](https://polaris-react.shopify.com/tools/stylelint-polaris)、Atlassian [`@atlaskit/eslint-plugin-design-system`](https://atlassian.design/components/eslint-plugin-design-system/)、Carbon [`stylelint-plugin-carbon-tokens`](https://github.com/carbon-design-system/stylelint-plugin-carbon-tokens)。我們另外量數字:UI 幾何對照表 `packages/design-system/tools/ui-geometry/contract.json` 的每一列由使用端 `verify:consumer` 的 `audit:a11y` 量元素大小與位置。
- **畫面有沒有改壞** → 同一個範例跟自己上一版的截圖比,不跨 repo 比不同畫面:[Chromatic](https://www.chromatic.com/docs/branching-and-baselines/)、[Storybook](https://storybook.js.org/docs/writing-tests/visual-testing)。

## 機制三層(conformance 主、pixel identity 窄)

| 層 | 驗什麼 | 落地 |
|---|---|---|
| **1 marker(conformance 意圖)** | consumer wrap 高風險 primitive 必標 `// @story-baseline: <DS-path>#<export>`,引用寫之前讀過的最相近 DS 範例;**引用的範例必須存在**(檔在已安裝的 DS 裡、`#<export>` 是那個 stories 檔真的 export 的名字,寫入當下驗;DS 自己改名或併掉的舊名也算,對照表 = 套件的 `ds-story-moves.json`)。marker 本身不做截圖比對,用對 DS 由層 2 判。其他 primitive 不要求 marker。自己寫了的話:指到的範例不存在 → 擋;寫法讓檢查認不出指到哪個範例 → 不擋 | `check_consumer_app_invariants.sh(r2,2026-06-11 merge;目標存在 2026-12-19 加)`(P0,stories)+ `check_ds_anchor_preflight.sh`(產品程式;CI 重播只要求高風險 primitive,2026-12-22 起;高風險名單與目標存在的判定都與 r2 共用 `hooks/lib/_story_baseline_target.sh`)+ `check_story_invariants.sh` R7 |
| **2 靜態 conformance(主防線)** | consumer 用對 token/primitive、沒 simplified mock、沒硬寫色值/字級/間距/shadow、沒 API-misuse | `check_consumer_app_invariants.sh(r3,2026-06-11 merge)`(P0,含 2026-06-02 Pattern 8 硬寫 token)+ `check_layout_space_magic_numbers.sh`(P0 間距)+ `check_story_invariants.sh` R8(P0,registry antiPattern)+ `check_sidebar_avatar_canonical.sh`(r1 chrome header avatar / r2 SidebarMenuButton wrap,2026-11-18 merge) |
| **3 pixel/DOM identity(opt-in,窄用)** | 僅「忠實複製 replica」或「同 story 跨版本回歸」才比 render identity | `scripts/gates/browser/composition-fidelity-visual-diff.mjs`,**只比標了 `@composition-fidelity-mode` 的 mapping**;單獨 `@story-baseline` = conformance 不做 identity diff |

**標記由 AI 自己補,不拿來問**:要引哪個範例照 `story-baseline-registry.json` 挑;使用者 2026-05-23 原話「決策六,這種東西到底為什麼要我決策?不是應該自動選 A 嗎?」(原本記在批次補標記的腳本檔頭,那支腳本已退役)。

**層 3 要自己標才跑**:只有 `@story-baseline` = 交給層 2 驗;使用端的範例**另外標** `@composition-fidelity-mode: pixel|shell-only|structural` 才比畫面。**禁** 拿產品範本(內容刻意不同)去 pixel 比 DS showcase。

## 層 3 用法(opt-in 時)

```bash
node scripts/gates/browser/composition-fidelity-visual-diff.mjs \
  --ds-static=storybook-static \
  --consumer-static=storybook-static \
  --consumer-root=apps/template \
  --require-mappings \
  --threshold-pct=0.5
```

只有一個地方跑:PR CI `.github/workflows/ci.yml` 的「Composition fidelity —— 樣板複製品 vs DS canonical(像素 + DOM)」步驟(PR 照改動選:改到它讀的檔才跑,失敗時上傳兩邊的圖與差異圖);不開 PR 也想比一次,在本機跑 `npm run composition-fidelity`。都帶 `--require-mappings`:一組可執行的對照都沒有或標記寫壞 → exit 2(不帶這個參數時 0 個標記 = exit 0)。

- **build-storybook 前必先 `build:lib`**,否則 storybook-config 找不到 `@qijenchen/design-system` 的型別(TS2307)。
- 目前唯一標記的範例是 `apps/template/src/CompositionFidelityReplica.stories.tsx`(Button#IconOnly 的忠實複製),拿掉它,PR CI 那一步與本機 `npm run composition-fidelity` 都會 exit 2。

## 不該做的事

- ❌ 拿產品範本當 pixel 比對的對象(理由見檔頭)
- ❌ baseline story 用 `Math.random()` 等非確定性產值(render 不可重現 → 任何 diff 都是 noise);會變的區塊(時間、動畫)先遮掉再比
- ❌ 把 baseline 截圖 commit 進使用端 repo(會過期)—— 兩邊都從同一個 commit 現場 build
- ❌ 標了 `@composition-fidelity-mode` 的範例只抽幾個比 —— 標了的每一個都要比,沒標的本來就不比
- ❌ 拿舊的 build 產物下結論:2026-05-27 Avatar + Label 看起來跑掉,其實是展示頁在修正之前就 build 好了
