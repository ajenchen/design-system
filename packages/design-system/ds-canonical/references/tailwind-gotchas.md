# Tailwind 使用完整陷阱對照(historical provenance:從 provider-specific generated adapter CLAUDE.md 拆出)

Canonical `packages/design-system/ds-canonical/rules/ui-development.md`「Tailwind 5 條核心」段保留最精要 rules 和一行 bug anchor;完整範例、完整禁止清單、每條 bug 的詳細歷史在本檔。

---

## Tailwind v4 任意值:CSS variable 必須用 `var()` 包覆

**必須寫 `w-[var(--foo)]`,不能寫 `w-[--foo]`**。Tailwind v4 對任意值裡的 CSS variable 處理改了——舊的 `[--foo]` shorthand **不會自動包 `var()`**,會被當成 custom property declaration,整個 class **靜默失效**(不報錯,但完全沒效果)。

**曾經發生的 bug**:Sidebar 從 shadcn 複製的 `w-[--sidebar-width]` 在 8 個位置寬度全失效,sidebar 寬度變成 content fallback 導致主內容被蓋住。

```tsx
// ❌ 錯(v4 失效)
<div className="w-[--sidebar-width] min-w-[--sidebar-width-icon]" />

// ✅ 對
<div className="w-[var(--sidebar-width)] min-w-[var(--sidebar-width-icon)]" />
```

**自我檢查**:若 CSS var 相關寬高看起來怪怪的,先 `grep '\[--[a-z]'` 在 src 裡找有沒有漏網的 shorthand 語法。

---

## 圓角對應表

四檔與用途的唯一住處是 `packages/design-system/src/tokens/radius/radius.spec.md`「四檔」(這裡只記技術陷阱):**本系統的 `rounded-sm` 是 2px**,Tailwind 預設的 `rounded-sm` 是 4px —— 照 Tailwind 習慣寫會靜默拿到 2px;`rounded-xs` / `rounded-xl` 等 Tailwind 預設名字不在刻度上,Tailwind 照樣產生,值不歸設計系統管(utility-registry 擋)。

---

## tailwind-merge 自訂 utility 註冊(技術陷阱)

新增任何 `text-*`、`bg-*`、`border-*`、`ring-*` 自訂 utility 後,**必須到 `lib/utils.ts` 顯式註冊到正確的 group**(font-size / text-color 等)。否則 tailwind-merge 會用 heuristic 猜分組,把不衝突的 class 誤判為衝突並 strip 掉。

**曾發生的 bug**:`text-body`(font-size)和 `text-fg-secondary`(color)被誤判同組,description 失去 font-size。

**診斷法**:`cn()` 後某個 class 消失 → 99% 是 tailwind-merge 誤判 → 去 `lib/utils.ts` 註冊。
**不用 inline style 繞過**(`style={{ fontSize: … }}` 會被 `check_opacity_token_usage.sh` 擋):註冊之後 class 就不會消失。

---

## `group-*` 變體寫在 `group` 自己身上 = 靜默失效(技術陷阱)

`group-data-[x=y]:…` / `group-hover:…` 等編譯成**後代選擇器**(`:is(:where(.group)[data-x=y] *)`),只比得到 `group` 底下的元素,**比不到帶 `group` 的那個元素自己**。寫在同一個元素上 = 那條 class 永遠不生效,而且沒有任何警告。`peer-*` 同理(編譯成**兄弟選擇器** `:is(:where(.peer):checked ~ *)`,只比得到後面的兄弟);具名的 `group/x` 配 `group-*/x` 也一樣。

**曾發生的 bug**(2026-10-14,2026-10-15 r1b 複驗 F1):Sidebar 外框同時是 `group`,又在自己身上寫 `group-data-[collapsible=icon]:!w-[var(--sidebar-width-icon)]` → 單獨使用的 Sidebar 收起後仍 240 寬。
**正解**:要比自己的屬性就用自己的變體(`data-[collapsible=icon]:…`),或把那條 class 放到子元素;能由同一個值算出的寬度直接給 style(Sidebar 現行做法)。
**機械閘**:`scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 靜態段掃全 DS 的 `.tsx` / `.ts`:同一個元素的 class 來源(`className=` 屬性,以及 `cn(` / `clsx(` / `twMerge(` / `cva(` 的引數 —— cva 的 base 與各 variant 套在同一個元素上)裡同時有 `group` 與 `group-*` 變體、或 `peer` 與 `peer-*` 變體 → 紅;疊加變體(`md:group-hover:`)算,具名只配同名(`group/x` 配不具名的 `group-*` 不算)。2026-10-20 前只看 `className=`、只認 `group-` 開頭的單一變體(r1b 複核 D5)。

---

## class 名裡有插值 = 整組規則靜默不生成(技術陷阱)

Tailwind 只認原始碼裡**寫完整**的 class 名;class 名本身含 `${…}` 插值(例:`h-table-row-${size}`)時,掃描看不到完整的 class,只在專案別處剛好有同名字面值才會生成,那個字面值一消失整組規則就不生成,build 與型別檢查都不會報錯。

**規則**:class 名一律寫成完整字面值;要隨變數換 class,用「每個值對到一個寫完整的 class 名」的對照表,或交給 `cva()` variant。值的插值(CSS 變數名裡的 `${…}`、任意值方括號裡的 `${…}`)不在此列 —— 那是值,不是 class 名。
**曾發生的 bug**(2026-07-09):DataTable 列高 class 用插值,掃描範圍一變,整組列高規則沒生成,列塌成內容高度。
**機械閘**:hook `check_dynamic_tailwind_class.sh`(寫入 `.tsx` / `.ts` 當下擋;逐行豁免 `// @dynamic-tailwind-allow: <理由>`)。

---

## 文件裡列舉 CSS 變數不用星號或斜線(技術陷阱)

Tailwind v4 的 vite plugin 預設也掃 `.md` / `.spec.md` 等文件;文件裡用星號(`*`)或斜線(`/`)列舉的 CSS 變數名是寫給人看的簡寫,Tailwind 會當成 class 字面值抓走、產出無效的 CSS,Storybook 建置跟著壞。

**規則**:會被 Tailwind 掃到的檔案裡,CSS 變數名不用星號或斜線列舉,改寫成數學記法 `var(--X-N) N∈{a,b,c}`。
**曾發生的 bug**(2026-05-28,0.1.0-beta.27):文件範例的星號列舉讓發版 CI 連續失敗 6 次以上。
**機械閘**:hook `check_tailwind_wildcard_in_docs.sh`(寫入當下擋;Tailwind 掃不到的位置與 CSS 註解不判;豁免 `@tailwind-wildcard-allow:`)。

---

## token 存在 ≠ 有同名的 utility(技術陷阱)

設計 token 有定義,不代表 Tailwind 有一個同名的具名 utility;`@theme` 只註冊了部分 spacing(field / table-row / tab / tree-indent),layout-space 的 loose / tight / cozy / bottom 沒有註冊,寫成 `px-loose` 這種具名形式產不出任何 CSS,畫面靜默少了那段間距。

**規則**:沒在 `@theme` 註冊的 token,class 一律寫任意值形式 `px-[var(--layout-space-loose)]`(換成要用的那個 token 名);要用具名形式,先在 `@theme` 註冊。
**曾發生的 bug**(2026-06-05):ResizeHandle 範例手寫 `px-loose`,欄標題文字貼左邊界、沒有左間距。
**機械閘**:`scripts/gates/static/layout-space-utility-invariant.mjs`(DS repo 專用,掃 `packages/design-system/src` 的 className 字串;消費端照本段規則寫)。

---

## 何時可以 / 不可以用 Tailwind utility

### 核可清單(我們的元件 code 可以直接用)

| 類別 | 允許 utility | 備註 |
|------|-------------|------|
| **Layout / Flex / Grid** | `flex`, `grid`, `items-*`, `justify-*`, `gap-*`, `p-*`, `m-*`, `w-*`, `h-*`, `min-*`, `max-*` 等 Tailwind 預設 | 內距、外距、間距的刻度(`p-4` / `gap-2` 等)只限 DS 元件內部的固定尺寸;產品畫面的版面間距用 `--layout-space-tight` / `--layout-space-loose`(`packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`)|
| **Display / Position** | `block`, `hidden`, `absolute`, `relative`, `z-*` | |
| **我們 DS 自訂 token utility** | `bg-surface-raised`, `text-foreground`, `text-fg-secondary`, `text-fg-muted`, `border-border`, `border-divider`, `text-body`, `text-caption`, `h-field-*`, `rounded-md` 等 | 所有 semantic token 對應的 utility |
| **CSS variable 任意值** | `shadow-[var(--elevation-200)]`, `h-[var(--field-height-md)]` 等 | **必須 `var()` 包覆**,不能 `[--foo]` shorthand |

### 禁止清單

| 類別 | 為什麼禁止 | 改用 |
|------|----------|------|
| `shadow-sm/md/lg/xl/2xl` | 繞過 elevation token 系統,沒跟 dark mode 調整聯動 | 用 `shadow-[var(--elevation-N)]` 其中 N ∈ `{100, 200}`(+`-hover` 變體;per elevation.spec.md tier;2026-05-31 修:無 300)|
| 硬寫色值 `#xxx`, `rgb(...)`, `bg-red-500` | 繞過 semantic token,換主題 / 互動色換色會斷 | 對應 semantic token |
| Tailwind 預設 typography `text-xs/sm/base/lg` | 我們有自己的 `text-caption/body/body-lg/h1/h2` 系統 | 用我們的 typography token |
| 硬寫 px 值 `w-[48px]` 當有 token | 失去 token 關聯,改值時零散處要一起改 | 對應 token 或 calc() |

---

## shadcn compat aliases — 不給我們元件用

`semantic.css` 原有的「shadcn Compat Aliases」段(`--popover`, `--popover-foreground`, `--muted-foreground`, `--accent`, `--accent-foreground` 等)**已於 2026-04-18 全數移除**(`semantic.css` 檔頭「命名原則」),不再有安全網:`npx shadcn add X` 貼進來的 shadcn 原生 className 找不到 CSS variable,必須當場換成下表的 direct token。完整禁用清單 SSOT = `packages/design-system/src/tokens/utility-registry.json` 的 `shadcn_alias.block.color_alias`。

**我們自己 design-system 的元件 code 禁止直接使用這些 alias**:

| 禁止(shadcn alias) | 必用(我們的 token) |
|--------------------|--------------------|
| `bg-popover` | `bg-surface-raised` |
| `text-popover-foreground` | `text-foreground` |
| `text-muted-foreground` | `text-fg-muted` |
| `bg-accent` | `bg-neutral-hover` |
| `text-accent-foreground` | `text-foreground` |
| `bg-muted` | 這個是我們核可的 token(neutral-2 subtle bg),**不是** shadcn alias,OK 用 |

**原則**:alias 已移除,shadcn 原生 utility 沒有遷移緩衝可留;`shadcn add` 生成或人類編輯的元件 code 都必須用我們的 direct token。**用 shadcn alias = 設計 bug**,優先改為 direct token。

**為什麼**:shadcn alias 原本(2026-04-18 移除前)是「臨時橋」讓 shadcn add 不炸;我們有自己 design opinion 後直接用 own token,保持 DS 單一真實來源。允許 shadcn alias 進我們的 code = 慢慢讓 shadcn 命名污染回流,DS 自主性退化。

**曾經發生的 bug**:Popover.tsx / Command.tsx 保留 shadcn template 的 `bg-popover`, `text-popover-foreground`, `text-muted-foreground`, `bg-accent`, `text-accent-foreground` 多處,2026-04-18 session 時 audit 發現統一遷移為 direct token(`bg-surface-raised` / `text-foreground` / `text-fg-muted` / `bg-neutral-hover`)。hook `lib/_token_hygiene.sh`(由 `post_edit_dispatcher.sh` source)現已自動攔截此類回流(Check 1 shadcn alias)。
