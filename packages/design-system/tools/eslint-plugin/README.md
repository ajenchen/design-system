# @qijenchen/design-system/tools/eslint-plugin

DS write-time hooks **同源**的 ESLint flat-config plugin(eslint >= 9,純 JS,無 build step,無 dependencies)。

## 為什麼存在(三處防線)

DS 的 token-first 紀律原本只有一道防線:`.claude/hooks/`(AI write-time,只擋當下 diff)。本 plugin 把同一套規則平移成 ESLint 規則,補齊三處防線:

| 防線 | 載體 | 時機 | 範圍 |
|------|------|------|------|
| AI write-time | `.claude/hooks/*.sh` | AI Edit/Write 當下 | 該次 diff |
| Editor | 本 plugin(IDE eslint)| 打字當下紅線 | 開著的檔案 |
| CI | 本 plugin(`eslint .`)| PR / push | **全量掃** |

實證動機(fork 端違規實例):work-management repo 寫了 `gap-[var(--layout-space-distant)]`(幻覺 token)——CSS 變數未定義 → silent resolve 成空值 → spacing 變 0 → 區塊全黏死,build / runtime 都不報錯。write-time hook 只在 AI 編輯當下 fire,無法回頭掃既有 code;ESLint 版可以。

## 安裝

跟 `@qijenchen/design-system` 同一個套件出貨(BL-593),裝了設計系統就有,版本永遠跟元件與 token 一致;另外只要裝 ESLint:

```bash
npm install -D eslint @typescript-eslint/parser
```

為什麼不另開一個 npm 套件:規則判的是「這一版 DS 有哪些 token、哪些 class 產生得出樣式」,分開發版就會有「規則是 A 版、token 是 B 版」的錯配;
同套件子路徑出貨是既有工具的做法(`./tools/codemods`、`./tools/visual-baseline`、`./tools/ui-geometry`)。

## 用法(flat config,eslint 9)

```js
// eslint.config.js
import ds from '@qijenchen/design-system/tools/eslint-plugin';

import tsParser from '@typescript-eslint/parser';

export default [
  { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser } },
  { files: ['src/**/*.{js,jsx,ts,tsx}'], ...ds.configs.recommended }, // 5 條規則全 error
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

有些名字只可能是 class、專案又沒有註冊成 utility(例如 `gap-loose`),再給 `alwaysClass`(正規式,預設不開;比的是去掉 `md:` / `!` / 負號的名字):對得上的字寫在哪個字串都判,單字常數也算。

或逐條控制:

```js
import ds from '@qijenchen/design-system/tools/eslint-plugin';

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
node --test "packages/design-system/tools/eslint-plugin/tests/*.test.js"   # repo 根目錄跑;Node 21+ 的 --test 吃 glob,不吃 bare directory
```

CI 每個 PR 在 verify-static 第 a 格跑同一組(`.github/workflows/ci.yml`「ESLint plugin rule tests」,BL-433);
本機交件時 `scripts/gates/static/ci-steps-for-changes.mjs` 改到本資料夾的檔就會列出這一步。`tests/` 不隨套件出貨。
