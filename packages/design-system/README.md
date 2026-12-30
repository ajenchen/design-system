# @qijenchen/design-system

World-class design system — components, patterns, tokens, hooks (single source of truth for team distribution).

```bash
npm install -E @qijenchen/design-system
```

Tailwind v4 + React 18+ project required. License: MIT (see `LICENSE`).

---

## 從零開一個產品

產品 repo(AGENTS.md / CLAUDE.md、治理鎖、hooks、skills、範本 app、CI)有兩個入口,同一版拿到的內容相同:

| 入口 | 做法 |
|---|---|
| GitHub 範本 repo | 在 [`ajenchen/ds-product-template`](https://github.com/ajenchen/ds-product-template) 按 **Use this template**,再 clone |
| npm | `npx --package @qijenchen/design-system@<確切版本> qijenchen-ds-init my-product`(已裝好本套件時:`npx qijenchen-ds-init my-product`) |

**等價保證**:兩個入口出自同一個產生器(DS repo 的 `scripts/tools/build-published-template-mirror.mjs`),npm 入口寫出的檔與同版本的範本 repo 路徑、內容、執行權限逐位元相同。唯一例外是 `package-lock.json`:兩邊從同一份相依鎖開始,npm 入口附的那一份只缺設計系統自己的兩筆,由 `npm install --package-lock-only` 補上、其餘版本不變,所以同一版不論哪一天、從哪個入口建,相依版本都相同;封閉網路也能照它先備好確切版本。DS repo 的 CI 每個 PR 都用發版的同一個打包方式打出套件、實跑 `qijenchen-ds-init`,與產生器的輸出逐檔比對(`scripts/tests/test-product-template-init.mjs`)。

`qijenchen-ds-init` 只寫進還不存在或空的資料夾(只有 `.git` 也可以),寫之前先驗套件內每個檔的 sha256,失敗不留半套。建好之後照它印的下一步做:`git init`(需要時)→ `npm install --package-lock-only` → `npm run setup:all`。加 `--setup` 就由它在寫完檔後依序跑完這三步(已有 `.git` 就跳過 `git init`);簽章驗證與治理檢查照常跑、不跳過,任一步失敗就停在那一步、以非 0 結束,並印出從哪一步接著跑(寫好的檔不刪):

```bash
npx --package @qijenchen/design-system@<確切版本> qijenchen-ds-init my-product --setup
```

**GitHub 遠端與受保護的 `main` 要你自己設**:npm 入口建好的資料夾沒有遠端,先在 GitHub 建一個空 repo,`git remote add origin <網址>` 再推 `main`;兩個入口都要在 GitHub 把 `main` 設成受保護(branch ruleset:合併要走 PR、核准數 0、對話串要解決,必過的檢查只有一個 `Verify consumer`(範本的 `.github/workflows/audit.yml`),禁 force push 與刪除)。產品端 `AGENTS.md` 的流程(一件工作一條分支、一個 PR,進受保護的 `main`)以它為前提,範本裡沒有任何東西能替你開這個設定。

**最後一步要你自己做:在專案資料夾重開 Claude Code**(第一次會問要不要信任這個資料夾,選信任;用 Codex 也在這個資料夾開)。在別的資料夾開,專案的規則(`AGENTS.md` / `CLAUDE.md`)、hooks、skills 都不會載入,也沒有提示;資料夾沒選信任,專案的 `AGENTS.md` / `CLAUDE.md` 不會載入。重開只能由你做,`qijenchen-ds-init` 建好時(有沒有 `--setup` 都一樣)會再醒目提示一次。既有專案只要用元件,照下面「Quick start」即可,不必跑它。

**疑難排解:台灣本機卡在簽章驗證(`npm audit signatures`)**。npm registry 的台北節點對 `esbuild@0.28.2` 的簽章資料(attestations)回了一個不是 JSON 的「OK」(其他地區正常),`npm run setup:all` 會停在簽章驗證。**不要跳過簽章驗證**;改成在 init 之後、產生鎖之前,於專案資料夾跑下面這一行,在 `package.json` 的 `overrides` 加上 `"storybook": { "esbuild": "0.28.1" }`(原有的 overrides 保留),再照常產生鎖、跑 `npm run setup:all`:

```bash
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json","utf8"));p.overrides={...p.overrides,storybook:{esbuild:"0.28.1"}};fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
```

已經用 `--setup` 跑到這一步(鎖已產生)也一樣:加完再跑一次 `npm install --package-lock-only --no-audit --no-fund` 與 `npm run setup:all`。npm 修好之後(`curl -s -o /dev/null -w '%{content_type}' https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2` 印 `application/json`)把這個 override 拿掉,重跑這兩步。

---

## Quick start(consumer side)

> **只用元件的既有專案拿到什麼、拿不到什麼**(BL-576):照下面 4 步裝好就能用元件;開發模式建置(`NODE_ENV` 不是 `production`)時,DS 偵測到寫錯或有代價的寫法會在瀏覽器 console 印開發提醒(代號 + 一句說明;正式建置整段刪掉,畫面與 bundle 不變)。**拿不到**:寫的當下就擋的 hooks、`npm run governance:check`、與 CI 同一串的 `npm run verify:consumer`(typecheck / 內部路徑 import / 建置 / a11y)。要這些,用 `qijenchen-ds-init` 建新專案再把產品搬進去(上面「從零開一個產品」)。打字當下就紅的 ESLint 規則**隨本套件出貨、既有專案也能用**:`eslint.config.js` 裡 `import ds from '@qijenchen/design-system/tools/eslint-plugin'`,用法見 `tools/eslint-plugin/README.md`。

### CSS entry(Tailwind v4 canonical)

```css
/* globals.css (or main.css / src/index.css) */
@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
@source '../node_modules/@qijenchen/design-system/src/**/*.{js,ts,jsx,tsx}';
@source not '../node_modules/@qijenchen/design-system/src/**/*.stories.tsx';
@source not '../node_modules/@qijenchen/design-system/src/stories-helpers/**/*.{ts,tsx}';
```

前 3 行皆必要:
1. `@import 'tailwindcss'` — Tailwind v4 entry
2. `@import '@qijenchen/design-system/styles/tokens'` — DS token system(`@theme inline` + color / spacing / typography / radius)
3. `@source '../node_modules/...'` — **不能省**。Tailwind v4 預設只掃 `src/**` 不掃 `node_modules`,沒這行 DS 元件內用的 `h-field-md` / `bg-primary-hover` 等 class 不會被產出 → 元件純文字無樣式。路徑從這個 CSS 檔的位置算到裝套件的 `node_modules`:上面是 CSS 在 `src/` 的單一 app;monorepo 的 `apps/<app>/src/globals.css` 要寫 `'../../../node_modules/…'`。

後 2 行 `@source not` 不掃 DS 的範例與範例用的零件:少寫畫面不會錯,只是樣式檔壓縮後多約 2 KB。路徑跟第 3 行同一個開頭。

> 為何不能合 1 行 preset?Tailwind v4 `@source` directive 在從 `node_modules` 來的 imported CSS 內不被正確 resolve(本 DS 試過 preset.css 失敗),consumer 必須 inline 寫 `@source` 在自己的 entry CSS。對齊 Material UI / Polaris / shadcn 慣例(各自 README 都要 consumer 寫 Tailwind config)。

### 2. App-level Provider(必要)

```tsx
// main.tsx / index.tsx
import { TooltipProvider } from '@qijenchen/design-system'

createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <App />
  </TooltipProvider>
)
```

> 圖示鈕、放不下的文字、唯讀欄位都內建滑過看得到的提示。漏包 `<TooltipProvider>` 時畫面照常,但每個提示各算各的時間:滑過一排圖示鈕,每一顆都要重新等 0.5 秒。0.1.0-beta.167 以前的版本漏包會整頁壞掉。

### 3. Sidebar context(僅用 Sidebar 時)

```tsx
import { SidebarProvider } from '@qijenchen/design-system'

<SidebarProvider activeId={currentRouteId} onActiveChange={setActiveId}>
  <Sidebar>...</Sidebar>
  <main>...</main>
</SidebarProvider>
```

> Sidebar 預設 active 樣式由 `SidebarProvider activeId` driven,**不用** `isActive` prop(會破壞 single-selection 行為)。

### 4. Dark mode(可選)

```html
<html data-theme="dark">
```

Token system 用 `data-theme="light"|"dark"` attribute 切換,非 class-based。

---

## 使用 component

```tsx
import { Button, Avatar, Dialog } from '@qijenchen/design-system'

<Button variant="primary">儲存</Button>
<Avatar alt="Wendy" />
<Dialog>...</Dialog>
```

**預設用 top barrel import**(對齊 Material UI canonical)。需要更窄的 import surface 時,也支援 `@qijenchen/design-system/components/<Name>` / `patterns/<Name>` / `hooks/<name>` subpath(見 package `exports`)。

Tree-shake 透過 `sideEffects: ["**/*.css"]` 配置自動 work,unused JS 被 bundler 剝除。

---

## 字型(可選)

Token `--font-sans` stack = `Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", ...`。Roboto 沒附,如要載:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">
```

無此載入時,fallback 到系統字(macOS = SF Pro,Windows = Segoe UI,Linux = sans-serif default)。

---

## Figma Make 相容性

直接走 Quick start 4 步。Figma Make 預設 React 19 + Tailwind v4 + Vite 跟 DS stack 對齊。

完整指南 → `docs/figma-make-setup.md`(本 repo)。

---

## Storybook(consumer 看 DS 元件用法)

- Production:**https://ajenchen-design-system.netlify.app/**(GH Pages mirror: <https://ajenchen.github.io/design-system/>)
- 看每個元件的「展示」/「設計規格」/「設計原則」3 層 stories

---

## API contract / 公開 surface

| 路徑 | 內容 |
|---|---|
| `@qijenchen/design-system` | Top barrel — components / patterns / hooks / lib utilities / token JS mirrors。**策展後 front-door**(2026-07-14 API 策展):named re-exports,`*Meta`(componentMeta 建置/稽核 metadata)與 internal 單元不在此 |
| `@qijenchen/design-system/components/<Dir>`、`…/patterns/<dir>` | Per-component subpath — 完整 `export *`(含 `*Meta`;internal 單元「包裝後 + 自行確認」的唯一管道)|
| `@qijenchen/design-system/styles/tokens` | CSS aggregator(全 token + Tailwind `@theme inline`)|
| `@qijenchen/design-system/hooks/<name>` | 單一 hook subpath |
| `@qijenchen/design-system/tokens/<path>` | Token JS 模組(編譯品;eg `tokens/motion/motion`、`tokens/uiSize/icon-size`)— 原始 `.ts` / `.spec.md` 不經此路徑曝露;CSS 透過 `styles/tokens` aggregator |

**禁** import:
- `@qijenchen/design-system/src/...`(internal source path,未來 SSOT 結構改會壞)
- `@qijenchen/design-system/dist/...`(internal build artifact,未來 build pipeline 改會壞)

**版本與相容**:目前是 0.x 預發布版(semver 2.0.0 第 4 條:「Major version zero (0.y.z) is for initial development. Anything MAY change at any time. The public API SHOULD NOT be considered stable.」)。改名 / 移除**不留舊名、不標 `@deprecated`**;每一版的新增、行為與畫面變更、破壞性變更逐條寫在隨套件出貨的變更帳本 `ds-changes.json`(每節的鍵 = 含這些變更的版本號;破壞性變更在 `changes`,每條有 target / change / to / do / spec,能機械改寫的附 fix;新增在 `added`、行為與畫面變更在 `updated`,每條有 target / note / spec)。**升版**:先讀那一版的升級文件(0.1.0-beta.169 起:`npm exec --yes --package=@qijenchen/design-system@<目標版> -- qijenchen-ds-codemod guide`,不用先升級,連得到 npm 或公司鏡像就印得出來,走鏡像時在 `--yes` 後加 `--registry=<鏡像>`;目標比 0.1.0-beta.169 舊時改寫 0.1.0-beta.169);開專用分支、裝 exact 新版,先讀 `node_modules/@qijenchen/design-system/ds-changes.json` 裡舊版之後到新版的各節,在 commit 版號之前跑一次 `npx qijenchen-ds-codemod upgrade --source apps/<app>/src`(每個產品 app 一個 `--source`;自動改帶 fix 的條目,報告逐條列出狀態與 檔:行、做法、規格段落;範圍內有未 commit 的檔、或 `.git/` 裡的戳記記著同一組 from → to 已跑過,都會拒跑;`--root` 不是 git 最上層時沒有戳記,不要跑第二次),修到 typecheck / lint:imports / governance:check / build 全綠。GitHub Release 說明的「新增 / 行為與畫面變更 / 破壞性變更」三段由同一份帳本產生。規則住 `ds-canonical/references/props-naming.md`「相容政策」。

---

## Compatibility matrix

| Dependency | Required version | Notes |
|---|---|---|
| `react` | `>= 18.0.0` | peer |
| `react-dom` | `>= 18.0.0` | peer |
| `tailwindcss` | `>= 4.0.0` | peer,Tailwind v4 only |
| `lucide-react` | `>= 0.400.0` | peer(consumer 已裝,DS 不重複,避免 hoisting 雙裝)|
| Document direction | **LTR only** | RTL 不在目前支援矩陣；元件可能使用 physical left/right、LTR scrollLeft 與未鏡像 directional icons。consumer 不得把 `dir="rtl"` 視為已支援。若未來要支援，必須以 DS-wide proposal 同步 tokens、layout、icons、keyboard/scroll behavior 與 visual/a11y matrix，不能逐元件局部宣稱。|

---

## Troubleshooting

| 症狀 | 原因 / 修法 |
|---|---|
| 元件 render 但**完全沒樣式** | 漏 `@source` directive(Tailwind v4 不掃 node_modules),照上方「CSS entry」那一段補(路徑依 CSS 檔位置調整) |
| `Failed to resolve "./dist/globals.css"` | beta.6 以前 exports map bug(beta.7 起已修);改裝 beta.7 以後的確切版本(`npm install -E @qijenchen/design-system@<確切版本>`),不要用 `@beta` / `latest` 這類會移動的標籤 |
| 滑過一排圖示鈕,每一顆的提示都要重新等 | App root 缺 `<TooltipProvider>`(0.1.0-beta.167 以前的版本會直接丟錯、整頁空白) |
| Sidebar selection 行為怪 | 不用 `isActive={true}`,改用 `<SidebarProvider activeId={...}>` |
| Dark mode 不切換 | 確認 `<html data-theme="dark">`(attribute,非 class)|
| TypeScript `FieldMode` type 找不到 | beta.6 以前 .d.ts 有 `@/` alias leak,升 beta.7+(建置時把 `@/` 別名改寫成相對路徑,改寫不了就直接建置失敗)|

---

## License

MIT — 全文見本套件的 `LICENSE`。部分元件改寫自 shadcn/ui 等 MIT 授權的開源專案,它們的版權與授權聲明收在 `THIRD_PARTY_NOTICES.md`(兩份都隨 npm 套件發布)。
