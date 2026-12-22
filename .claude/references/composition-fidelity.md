# Composition Fidelity(SSOT,2026-05-27 初版 / 2026-06-02 conformance-model 修正)

**目標**:驗證「DS components 在 consumer(ds-product-template / fork)被正確使用、沒違反設計原則 / SSOT token」。

**2026-06-02 模型修正(per CF research + world-class benchmark + 專案 2026-05-27 自身結論)**:
驗的是「**consumer 有沒有用對 DS(conformance)**」,**不是**「consumer 畫面跟 DS showcase 長得一模一樣(pixel-identity)」。後者對「內容刻意不同的產品範本」是 **false-positive 來源、世界級公認反 pattern**。

## 對齊世界級(2026-06-02 WebFetch verified,修正初版未驗 benchmark)

初版宣稱「Polaris/MUI/Carbon/Atlassian 都做 cross DS+consumer pixel diff」= **未驗證 + 不實**(M22/M26 違反)。實證(URL）:

- **Consumer 用對 DS = 看文字判得出的靜態擋、量數字的(UI 幾何對照表 `tools/ui-geometry/contract.json` 的每一列)在 `verify:consumer` 的 `audit:a11y`(有 GitHub 時跑在產品 PR CI)量元素 rect,都不比截圖**(下列世界級做法是前一半的靜態 lint):Polaris [`stylelint-polaris`](https://polaris-react.shopify.com/tools/stylelint-polaris)(40+ rule promote DS adoption in consuming apps;「Please use a Polaris color token」)/ Atlassian [`@atlaskit/eslint-plugin-design-system`](https://atlassian.design/components/eslint-plugin-design-system/)(`ensure-design-token-usage` / `prefer-primitives` / `use-tokens-space`,帶 auto-fix）/ Carbon [`stylelint-plugin-carbon-tokens`](https://github.com/carbon-design-system/stylelint-plugin-carbon-tokens)(「enforce Carbon tokens ... rather than hard-coded values」)/ MUI(TS theme 型別 + eslint）。
- **Visual regression = 同一個 story 跨 commit 比自己的 baseline**(抓 DS 改壞自己),非跨 repo 比不同畫面:[Chromatic](https://www.chromatic.com/docs/branching-and-baselines/)(「baseline = last known good state of the story ... from a previous commit on that same branch」)/ [Storybook](https://storybook.js.org/docs/writing-tests/visual-testing)（「compare rendered pixels of every story against known baselines」+ 測 component-in-isolation）。
- **VR deterministic 鐵律**:seed 靜態 fixture + mask 動態區。產品 app 內容本質跟 DS showcase 不同 → 拿來 pixel 比必全紅 = 100% false positive。

## 機制三層(conformance 主、pixel identity 窄)

| 層 | 驗什麼 | 落地 |
|---|---|---|
| **1 marker(conformance 意圖)** | consumer wrap 高風險 primitive 必標 `// @story-baseline: <DS-path>#<export>`,引用寫之前讀過的最相近 DS 範例;**引用的範例必須存在**(檔在已安裝的 DS 裡、`#<export>` 是那個 stories 檔真的 export 的名字,寫入當下驗;DS 自己改名或併掉的舊名也算,對照表 = 套件的 `ds-story-moves.json`)。marker 本身不做截圖比對,用對 DS 由層 2 判。其他 primitive 不要求 marker:寫了而寫法認不出指到哪一個範例,不擋;寫法認得出卻指到從來沒有的範例,照擋 | `check_consumer_app_invariants.sh(r2,2026-06-11 merge;目標存在 2026-12-19 加)`(P0,stories)+ `check_ds_anchor_preflight.sh`(產品程式;CI 重播只要求高風險 primitive,2026-12-22 起;高風險名單與目標存在的判定都與 r2 共用 `hooks/lib/_story_baseline_target.sh`)+ `check_story_invariants.sh` R7 |
| **2 靜態 conformance(主防線)** | consumer 用對 token/primitive、沒 simplified mock、沒硬寫色值/字級/間距/shadow、沒 API-misuse | `check_consumer_app_invariants.sh(r3,2026-06-11 merge)`(P0,含 2026-06-02 Pattern 8 硬寫 token)+ `check_layout_space_magic_numbers.sh`(P0 間距)+ `check_story_invariants.sh` R8(P0,registry antiPattern)+ `check_sidebar_avatar_canonical.sh`(r1 chrome header avatar / r2 SidebarMenuButton wrap,2026-11-18 merge) |
| **3 pixel/DOM identity(opt-in,窄用)** | 僅「忠實複製 replica」或「同 story 跨版本回歸」才比 render identity | `scripts/gates/browser/composition-fidelity-visual-diff.mjs`,**只比標了 `@composition-fidelity-mode` 的 mapping**;單獨 `@story-baseline` = conformance 不做 identity diff |

**標記由 AI 自己補,不拿來問**:要引哪個範例照 `story-baseline-registry.json` 挑;使用者 2026-05-23 原話「決策六,這種東西到底為什麼要我決策?不是應該自動選 A 嗎?」(原本記在批次補標記的腳本檔頭,那支腳本已退役)。

**層 3 為何 opt-in(2026-06-02)**:`@story-baseline` 單獨 = conformance 意圖(交層 2 驗)。pixel/DOM identity 只在該 consumer story **額外標** `@composition-fidelity-mode: pixel|shell-only|structural` 才跑(用於忠實複製 / same-story 回歸)。不帶 `--require-mappings` 時 0 個 opt-in → script exit 0(conformance 由層 2 保證);CI 與排程都帶 `--require-mappings`,0 個可執行對照 = 紅(見下「層 3 用法」)。**禁** 拿產品範本(內容刻意不同)去 pixel 比 DS showcase。

## 層 3 用法(opt-in 時)

```bash
node scripts/gates/browser/composition-fidelity-visual-diff.mjs \
  --ds-static=storybook-static \
  --consumer-static=storybook-static \
  --consumer-root=apps/template \
  --require-mappings \
  --threshold-pct=0.5
```

現行兩條執行路徑(同一份指令,只 checkout 本 repo、build 一次 storybook,樣板 story 已在同一份 build 內):(a) PR CI `.github/workflows/ci.yml` 的「Composition fidelity —— 樣板複製品 vs DS canonical(像素 + DOM)」步驟(2026-10-14 起);(b) `.github/workflows/composition-fidelity.yml` 手動執行(失敗時上傳差異圖;每週排程 2026-12-07 退場 —— 與 (a) 逐字重複,而這份比對只隨 commit 變)。兩條都帶 `--require-mappings`:一組可執行的對照都沒有或標記寫壞 → exit 2(排程那支另有一步先 grep `apps/template/src` 的 `@composition-fidelity-mode`,0 命中 → exit 1);標記 regex 在 `scripts/gates/browser/composition-fidelity-visual-diff.mjs`(搜 `@composition-fidelity-mode`)。**build-storybook 前必先 `build:lib`**,否則 storybook-config tsc 找不到 `@qijenchen/design-system` 型別 = TS2307。現役 opt-in sentinel = `apps/template/src/CompositionFidelityReplica.stories.tsx`(Button#IconOnly 忠實複製 replica,mode pixel,經 mirror 傳播到 ds-product-template),讓 gate 名實相符。

## 不該做的事

- ❌ **拿產品範本 demo 當 pixel-identity baseline 對 DS showcase 比**(內容刻意不同 = false positive,world-class 公認反 pattern)— 2026-06-02 改 identity opt-in 修正
- ❌ baseline story 用 `Math.random()` 等非確定性產值(render 不可重現 → 任何 diff 都是 noise)— 2026-06-02 修 `sidebar.stories.tsx` PageContent
- ❌ 把 baseline screenshots commit 進 consumer repo(stale)— 兩邊都從同一個 commit 現場 build(見「層 3 用法」)
- ❌ 抽樣 N stories(M-rule 不抽樣)

## 歷史錨例

- **2026-05-27**:user 抓 AppShell Avatar+Label drift。Root cause = stale build artifact(DS storybook-static built BEFORE fix commit)。Lesson:byte-identity ≠ visual ≠ deployed identity。
- **2026-06-02**:CF check 從建立起 30 次全紅 = 把產品範本(App.tsx,Acme Product / 自訂 nav / dashboard 內容)硬比 DS `sidebar#IconCollapse`(Acme Inc / 不同 nav / 隨機亂數內容),pixel/DOM identity 物理上不可能。修法:層 3 改 opt-in、補層 2 靜態 conformance(Pattern 8 + R8 升 P0)、修 baseline 隨機亂數。對齊專案 2026-05-27 自身結論(memory `feedback_ai_ground_truth_unreliable_mechanical_primary`:render fidelity 由架構保障、template-vs-canonical pixel diff = noise 非 drift)。
