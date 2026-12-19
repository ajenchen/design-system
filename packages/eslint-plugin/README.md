# @qijenchen/eslint-plugin-design-system

DS write-time hooks **同源**的 ESLint flat-config plugin(eslint >= 9,純 JS,無 build step,無 dependencies)。

## 為什麼存在(三處防線)

DS 的 token-first 紀律原本只有一道防線:`.claude/hooks/`(AI write-time,只擋當下 diff)。本 plugin 把同一套規則平移成 ESLint 規則,補齊三處防線:

| 防線 | 載體 | 時機 | 範圍 |
|------|------|------|------|
| AI write-time | `.claude/hooks/*.sh` | AI Edit/Write 當下 | 該次 diff |
| Editor | 本 plugin(IDE eslint)| 打字當下紅線 | 開著的檔案 |
| CI | 本 plugin(`eslint .`)| PR / push | **全量掃** |

實證動機(fork 端違規實例):work-management repo 寫了 `gap-[var(--layout-space-distant)]`(幻覺 token)——CSS 變數未定義 → silent resolve 成空值 → spacing 變 0 → 區塊全黏死,build / runtime 都不報錯。write-time hook 只在 AI 編輯當下 fire,無法回頭掃既有 code;ESLint 版可以。

## 發布狀態(BL-593;2026-12-19 評估)

**目前沒有發布到 npm,`npm install` 裝不到**(2026-12-19 `npm view @qijenchen/eslint-plugin-design-system` 回 E404;
對照組 `npm view @qijenchen/storybook-config dist-tags` 讀得到 0.1.0-beta.167,查詢本身是通的)。
產品專案現在拿得到的只有 `no-undefined-tailwind-utility` 的同一份判定:`qijenchen-ds-init` 建的專案跑 `npm run governance:check`
(`GOV-UNDEFINED-UTILITY-001`,讀同一份 `tailwind-utility.cjs`,見下方規則表下一段)。

該不該發布:該。世界級設計系統的 lint 規則都發布成可安裝套件給產品用 —— Atlassian
[`@atlaskit/eslint-plugin-design-system`](https://atlassian.design/components/eslint-plugin-design-system/)、GitHub Primer
[`eslint-plugin-primer-react`](https://github.com/primer/eslint-plugin-primer-react)、Carbon
[`stylelint-plugin-carbon-tokens`](https://github.com/carbon-design-system/stylelint-plugin-carbon-tokens);
本外掛也已備好單獨安裝的找法(`lib/ds-tailwind-utility.js` 第 2 種:從專案根解析已安裝的 `@qijenchen/design-system`)。

**擁有者做完下面「解除條件」那一個帳號動作之前,不接進發版鏈的理由**(兩條都要先解,順序如下):

1. **npm 上第一次建出這個套件要擁有者本人登入,發版鏈做不到。** DS 的發版只用 npm Trusted Publishing(GitHub Actions 的 OIDC,不帶任何 npm token):
   `scripts/tools/release-npm-publish.mjs:3`、`:106`(`assertTokenlessNpmEnvironment`,帶 npm 寫入憑證就停,
   `scripts/tools/release-npm-lib.mjs:401-406`)、`.github/workflows/release.yml:278-282`(environment `npm-release`、`id-token: write`)。
   Trusted Publisher 在 npmjs.com 該套件的設定頁設定(<https://docs.npmjs.com/trusted-publishers>),套件要先在 npm 上才設得了
   (`npm trust` 的官方文件明寫要設定的套件必須已經在 npm registry 上,<https://docs.npmjs.com/cli/v11/commands/npm-trust>);
   2026-10 起可用 `npm stage publish` 建新套件,但要本機登入的工作階段或 granular access token,而且第一版要維護者手動放行
   (<https://github.blog/changelog/2026-10-02-npm-staged-publishing-now-supports-creating-new-packages>;
   放行在 CLI 或 npmjs.com 都要過 2FA,<https://docs.npmjs.com/staged-publishing>)。
   這是擁有者帳號的動作(`infra/governance/release-workflow.json:8-13` humanOnly 的 login / credential-reference)。
   在擁有者建出套件、設好 Trusted Publisher 之前就把它列進發版鏈,下一次 `release:auto` 的 `publish-npm` 會在這個新名字失敗 ——
   排在發布順序後面:前面的套件已經發出去、整版讀回紅;排在最前面:整版發不出去。兩種都是發版壞掉。
2. **發版鏈是封閉的三包,接第四包是整條鏈的改動,不是加一行。** 三包寫死在:發布清單與順序 `scripts/release-bom-contract.mjs:9-18`、
   打包 `.github/workflows/release.yml:127-134`、發布前檢查 `scripts/tools/release-npm-lib.mjs:625`(`size !== 3`)、
   全新專案讀回 `scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs:70`、機器正本 `infra/governance/release-workflow.json:139-143`,
   以及**隨 DS 出貨給產品的** `governance-check.mjs`(`scripts/governance-check.mjs:2539` `releasePackages`,逐位元組出貨成
   `ds-canonical/fork/consumer/governance-check.mjs`,產品的治理鎖檔 `upgradeTrust` 跟著變);另有本套件自己要補的兩處:
   `package.json` 沒有 `repository`(帶 provenance 發布時 npm 要 package.json 寫明公開的來源 repo,
   <https://docs.npmjs.com/generating-provenance-statements>;其他三包都有,例 `packages/governance/package.json:3`)、版號 0.1.0-beta.1 不在同版號同步清單
   (`scripts/generators/sync-version-to-all-manifests.mjs:24-28`)。

**解除條件**:擁有者做一個帳號動作 —— 讓 npm 認得這個套件由 DS 的發版流程發 —— 分兩步,時間點不同:

1. **建出名字(隨時可做)**:擁有者本人登入 npm,發出 `@qijenchen/eslint-plugin-design-system` 的第一版,讓 npm 上有這個名字。
   做法:`npm publish`(公開發布,明寫 `--access public`),或 `npm stage publish` 之後在 CLI 或 npmjs.com 的 Staged Packages 放行
   (<https://docs.npmjs.com/staged-publishing>,放行要 2FA)。官方文件建新套件只寫這兩種做法;npmjs.com 網站上直接建一個空套件,
   官方文件沒有這個做法(推論:網站做不到,沒有登入實看)。第一版的版號不能用發版鏈之後要發的那個號:npm 同一個名字加版號只能發一次
   (<https://docs.npmjs.com/cli/v11/commands/npm-publish>)。
2. **設 Trusted Publisher(準備跑那一次 `release:auto` 的 2 天內)**:npmjs.com → 這個套件 → Settings → Trusted publishing,
   選 GitHub Actions,填 repo `ajenchen/design-system`、workflow `release.yml`、environment `npm-release`。
   npm 官方:新設定「must complete its first successful publish within 2 days」,過期後不能再用也不能改,要刪掉重設
   (<https://docs.npmjs.com/trusted-publishers>「Trusted publisher configuration expiry」)。所以這一步要等發版鏈已經接好、
   只差發布時才做,做完 2 天內跑那一次 `release:auto`;超過 2 天沒發成,要刪掉重設再做一次這一步。

接法(工程,BL-593):把它接進 `design-system / governance / storybook-config` 同一條發布與讀回(同版號、同一份 release BOM、
同一輪讀回,上面第 2 條列的每一處,含 `package.json` 的 `repository` —— 從 GitHub 發布時它要跟 repo 完全一樣,
<https://docs.npmjs.com/trusted-publishers>),之後產品才裝得到。
發布前的另一個前提已完成:五條規則的單元測試在 CI 必跑(BL-433,`.github/workflows/ci.yml` verify-static「ESLint plugin rule tests」)。

## 安裝(發布之後)

目前裝不到(見上一節);發布之後:

```bash
npm install -D @qijenchen/eslint-plugin-design-system eslint
```

## 用法(flat config,eslint 9)

```js
// eslint.config.js
import ds from '@qijenchen/eslint-plugin-design-system';

export default [
  ds.configs.recommended, // 5 條規則全 error
];
```

`no-undefined-tailwind-utility` 用專案裡的 Tailwind v4 編譯器實測(見下方規則表):從專案根跑 ESLint、專案裝了
`tailwindcss` v4 與 `@tailwindcss/vite`(或 `@tailwindcss/postcss` / `@tailwindcss/node`)。CSS 入口不是 DS 給消費者的兩行
(`@import "tailwindcss"` + `@import "@qijenchen/design-system/styles/tokens"`)時,用選項指給它:

```js
rules: {
  'design-system/no-undefined-tailwind-utility': ['error', { cssEntry: 'apps/web/src/index.css' }], // 相對 ESLint cwd
},
```

或逐條控制:

```js
import ds from '@qijenchen/eslint-plugin-design-system';

export default [
  {
    plugins: { 'design-system': ds },
    rules: {
      'design-system/no-arbitrary-tailwind-values': 'error',
      'design-system/no-shadcn-compat-alias': 'error',
      'design-system/no-undefined-layout-token': 'error',
      'design-system/no-dynamic-tailwind-class': 'error',
      'design-system/no-undefined-tailwind-utility': 'error',
    },
  },
];
```

## 規則

| 規則 | 抓什麼 | 正解 | 同源 hook | escape |
|------|--------|------|-----------|--------|
| `no-arbitrary-tailwind-values` | className 中 Tailwind arbitrary magic 數值:`text-[13px]` / `w-[240px]` / `gap-[8px]` / `p*-[Npx]`,含 logical props `ps-/pe-/ms-/me-`(hook regex 曾漏接的洞)。允許 `var(--…)` 消費、`w-[min(92vw,var(--x))]` 響應式、純 `vw/vh/%` | spacing → `p-[var(--layout-space-loose)]` / `gap-[var(--layout-space-tight)]`(`tokens/layoutSpace/layoutSpace.spec.md` 6 條規則 + 親疏 3 級);typography → `text-h1..h6` / `text-body` / `text-caption` | `check_layout_space_magic_numbers.sh` | 行內(或上一行)`@layout-space-magic-ok: <rationale>` |
| `no-shadcn-compat-alias` | shadcn compat alias:`bg-popover` / `text-popover-foreground` / `text-muted-foreground` / `bg-accent` / `text-accent-foreground` / `bg-destructive` / `bg-background` / `text-background` / `border-input`(不聯動 DS dark mode)| DS semantic utility:`bg-surface-raised` / `text-foreground` / `text-fg-muted` / `bg-neutral-hover` / `bg-error` / `bg-canvas` / `text-on-emphasis` / `border-border`。清單 SSOT:`tokens/utility-registry.json` `shadcn_alias.block` | `check_opacity_token_usage.sh` 第 8 類 | 行內(或上一行)`@token-registry-ok: <rationale>` |
| `no-undefined-layout-token` | `var(--layout-space-X)` 的 X 不在 SSOT:僅 `loose` / `tight` / `bottom` 存在(`tokens/layoutSpace/layoutSpace.css`)。幻覺 token(如 `--layout-space-distant`)silent 失效 → spacing 0 | 3 個真 token 擇一(選哪個 → `layoutSpace.spec.md`);真需要新間距級 → 先進 layoutSpace.css SSOT + spec,再 allow 進本 rule | (無單一 hook;WM PDF 案新洞)| 無(幻覺 token 無合法場景)|
| `no-dynamic-tailwind-class` | class 名本身含 `${…}` 插值的動態 Tailwind class:`h-table-row-${size}` / `w-${col}` / `gap-${g}` / `py-${p}`(尺寸/間距 utility)。Tailwind 靜態掃描看不到 → **靜默不生成規則** → 塌版(2026-07-09 DataTable row-height regression 實證)。arbitrary value `h-[calc(${x})]` / `var(--x-${i})` 排除 | 完整 literal class 對照表:`{ sm: 'h-table-row-sm', md: 'h-table-row-md', lg: 'h-table-row-lg' }[size]` | `check_dynamic_tailwind_class.sh` | 行內(或上一行)`@dynamic-tailwind-allow: <rationale>` |
| `no-undefined-tailwind-utility` | class 裡看起來是 Tailwind utility(根 + 值,含 `md:` / `!` / `/50`)、但 Tailwind 用這份 DS 主題**產生不出任何樣式**的字:`text-fg-link` / `text-fg-placeholder` / `text-fg-success` / `text-fg-danger`(DS 沒有這四個顏色,2026-12-11 workspace 回報,BL-431)、`ring-dashed`(v4 沒有)。畫面靜默變成繼承值,build / runtime 全綠。判定 = Tailwind 編譯器實測(`@tailwindcss/node` 的 `__unstable__loadDesignSystem`:`parseCandidate` 認得 utility 根、`candidatesToCss` 回 null、樣式表也沒有這個 class),不手抄清單 —— 吃顏色的根與其他所有 utility 根一起涵蓋。class 情境 = JSX `class` / `className` / `xxxClassName`、`cn` / `clsx` / `cx` / `classnames` / `twMerge` / `twJoin` 參數、`cva` / `tv` 放 class 的位置、名字表示 class 的變數 / 屬性;其他字串只在每個字都是 utility、至少一個產生得出樣式時判(`'border-box'` / `'top-right'` / `'text/csv'` 不判)。編譯器載不起來 = 每個檔紅一次並寫原因(不默默放行)| 改用 DS 有定義的 token:顏色 → `tokens/color/color.spec.md`(`semantic.css`「Tailwind utility 一覽」);字級 → `tokens/typography/typography.spec.md`。自己在入口加的 `@theme` / `@utility` / 一般 class → 選項 `cssEntry` 指到那個入口 | (無;寫入當下沒有同源 hook)| 無(產生不出樣式的 class 沒有合法用途)|

前三條規則**全量掃所有字串**(JSX `className`、`cva()` / `cn()` / `clsx()`、先存變數再用、template literal、style 物件字串),不只掃 JSX attribute;`no-dynamic-tailwind-class` 專掃 template literal 的「靜態↔插值邊界」——regex 都要求 Tailwind class 專屬簽名,誤判風險極低。`no-undefined-tailwind-utility` 不用 regex,改由 class 情境判哪些字串是 class(`isInClassContext`),每個字交給編譯器判;編譯器在 worker 執行緒裡載一次、逐 class 快取,入口 CSS 與它 import 的檔改了 2 秒內重載。這套判定只住一處:`@qijenchen/design-system` 出貨的 `ds-canonical/fork/consumer/lib/tailwind-utility.cjs`(正本 `scripts/lib/tailwind-utility.cjs`,本外掛經 `lib/ds-tailwind-utility.js` 引用);產品 repo 的 `npm run governance:check` 用同一份判(`GOV-UNDEFINED-UTILITY-001`),所以產品不裝 ESLint 也擋得到。DS repo 自己由根目錄 `eslint.config.mjs`(`npm run check:react-hooks`,CI 必跑)對 DS 原始碼、stories 與 apps 跑這條。

## 與 DS write-time hooks 的同源關係 + 規則新增流程

本 plugin 的每條規則都對應一個(或補洞一個)`.claude/hooks/` write-time hook,**規則語意必須同源**(同一 SSOT、同一 escape marker),否則 editor/CI 與 AI write-time 會給出矛盾訊號。

新增規則流程:

1. **先有 SSOT**:規則背後的 canonical 必須已存在於 DS(token css / `*.spec.md` / `utility-registry.json`)。ESLint 規則只是 SSOT 的 enforcement 載體,不是規則本身的家(對齊 CLAUDE.md M17「SSOT 必可傳播」)。
2. **對照同源 hook**:若已有 write-time hook,平移其 regex 家族觀念並補 hook 因「只掃 diff」而漏的洞(如本批 logical props);若沒有 hook,評估是否也該補 hook(雙向同步)。
3. **escape marker 對齊 hook**:同一 marker(`@layout-space-magic-ok:` / `@token-registry-ok:`),讓一個豁免註解同時滿足三處防線。
4. **tests/ 每條 ≥ 4 case**(含 escape / allow 路徑),`node --test tests/` 全綠才收。
5. **README 規則表 + `configs.recommended` 同步**(改一處必看三處)。
6. SSOT 清單變動(如 `utility-registry.json` 加 alias)→ 同步更新 rule 內平移清單 + 對應 hook。

## 開發

```bash
cd packages/eslint-plugin
npm install   # 只裝 devDependency eslint(測試用)
npm test      # node --test "tests/*.test.js"(Node 21+ 的 --test 吃 glob,不吃 bare directory)
```

CI 每個 PR 在 verify-static 第 a 格跑同一組(`.github/workflows/ci.yml`「ESLint plugin rule tests」,BL-433);
本機交件時 `scripts/gates/static/ci-steps-for-changes.mjs` 改到本資料夾的檔就會列出這一步。
