# Tailwind 使用完整陷阱對照

`packages/design-system/ds-canonical/rules/ui-development.md`「Tailwind 5 條核心」的細節:每個陷阱怎麼壞、怎麼寫才對、誰在擋。這裡的壞法幾乎都不會報錯。

## Tailwind v4 任意值:CSS variable 必須用 `var()` 包覆

**必須寫 `w-[var(--foo)]`,不能寫 `w-[--foo]`**。Tailwind v4 不會自動幫 `[--foo]` 包 `var()`,整個 class **靜默失效**(不報錯,但完全沒效果)。

**曾經發生的 bug**:Sidebar 從 shadcn 複製的 `w-[--sidebar-width]` 8 處寬度全失效,主內容被蓋住。

```tsx
// ❌ 錯(v4 失效)
<div className="w-[--sidebar-width] min-w-[--sidebar-width-icon]" />

// ✅ 對
<div className="w-[var(--sidebar-width)] min-w-[var(--sidebar-width-icon)]" />
```

**自我檢查**:寬高看起來怪怪的,先在 src 裡 `grep '\[--[a-z]'`。

## 圓角對應表

四檔與用途的唯一住處是 `packages/design-system/src/tokens/radius/radius.spec.md`「四檔」(這裡只記技術陷阱):**本系統的 `rounded-sm` 是 2px**,Tailwind 預設的 `rounded-sm` 是 4px —— 照 Tailwind 習慣寫會靜默拿到 2px;`rounded-xs` / `rounded-xl` 等 Tailwind 預設名字不在刻度上,Tailwind 照樣產生,值不歸設計系統管(utility-registry 擋)。

## tailwind-merge 自訂 utility 註冊(技術陷阱)

新增 `text-*`、`bg-*`、`border-*`、`ring-*` 自訂 utility,寫的**不是顏色**(字級、背景圖…)時,**必須到 `lib/utils.ts` 顯式註冊到正確的 group**(font-size / bg-image 等)。tailwind-merge 把認不得的這四種名字一律當顏色:真的是顏色就不用註冊;不是顏色又沒註冊,會跟顏色誤判為衝突並 strip 掉。

**曾發生的 bug**:`text-body`(font-size)沒註冊、被當成顏色,和 `text-fg-secondary`(color)誤判同組,description 失去 font-size。

**診斷法**:`cn()` 後某個 class 消失 → 99% 是 tailwind-merge 誤判 → 去 `lib/utils.ts` 註冊。
**不用 inline style 繞過**(`style={{ fontSize: … }}` 會被 `check_opacity_token_usage.sh` 擋):註冊之後 class 就不會消失。

## `group-*` 變體寫在 `group` 自己身上 = 靜默失效(技術陷阱)

`group-data-[x=y]:…` / `group-hover:…` 等編譯成**後代選擇器**(`:is(:where(.group)[data-x=y] *)`),只比得到 `group` 底下的元素,**比不到帶 `group` 的那個元素自己**。寫在同一個元素上 = 那條 class 永遠不生效,而且沒有任何警告。`peer-*` 同理(編譯成**兄弟選擇器** `:is(:where(.peer):checked ~ *)`,只比得到後面的兄弟);具名的 `group/x` 配 `group-*/x` 也一樣。

**曾發生的 bug**(2026-10-14):Sidebar 外框同時是 `group`,又在自己身上寫 `group-data-[collapsible=icon]:!w-[var(--sidebar-width-icon)]` → 單獨使用的 Sidebar 收起後仍 240 寬。
**正解**:要比自己的屬性就用自己的變體(`data-[collapsible=icon]:…`),或把那條 class 放到子元素;能由同一個值算出的寬度直接給 style(Sidebar 現行做法)。
**機械閘**:`scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 靜態段掃全 DS 的 `.tsx` / `.ts`,同一個元素的 class 來源裡同時有 `group` 與 `group-*`(或 `peer` 與 `peer-*`)→ 紅;`md:group-hover:` 這種疊加的也算,具名只配同名。

## class 名裡有插值 = 整組規則靜默不生成(技術陷阱)

Tailwind 把原始碼當純文字掃,只認**寫完整**的 class 名([官方說明](https://tailwindcss.com/docs/detecting-classes-in-source-files))。class 裡有 `${…}` 就不完整,插在名字裡(`h-table-row-${size}`)或方括號的值裡(`w-[${n}px]`、`h-[var(--field-height-${size})]`)都一樣掃不到;只在專案別處剛好有同名字面值才會生成,那個字面值一消失整組規則就不生成,build 與型別檢查都不會報錯。

**規則**:class 名一律寫成完整字面值;要隨變數換 class,用「每個值對到一個寫完整的 class 名」的對照表,或交給 `cva()` variant。執行時才知道的值寫在 `style`(`style={{ width: n }}`、``style={{ height: `var(--field-height-${size})` }}``):那是瀏覽器讀的 CSS,不經過 Tailwind 掃描,可以插值。
**曾發生的 bug**(2026-07-09):DataTable 列高 class 用插值,掃描範圍一變,整組列高規則沒生成,列塌成內容高度。
**機械閘**:hook `check_dynamic_tailwind_class.sh`(寫入 `.tsx` / `.ts` 當下擋;逐行豁免 `// @dynamic-tailwind-allow: <理由>`)。它只擋插在名字裡的,方括號裡的會放行 —— **檢查不擋 ≠ 會生效**。

## 文件裡列舉 CSS 變數不用星號或斜線(技術陷阱)

Tailwind v4 的 vite plugin 預設也掃 `.md` / `.spec.md` 等文件;文件裡用星號(`*`)或斜線(`/`)列舉的 CSS 變數名是寫給人看的簡寫,Tailwind 會當成 class 字面值抓走、產出無效的 CSS,Storybook 建置跟著壞。

**規則**:會被 Tailwind 掃到的檔案裡,CSS 變數名不用星號或斜線列舉,改寫成數學記法 `var(--X-N) N∈{a,b,c}`。
**曾發生的 bug**(2026-05-28,0.1.0-beta.27):文件範例的星號列舉讓發版 CI 連續失敗 6 次以上。
**機械閘**:hook `check_tailwind_wildcard_in_docs.sh`(寫入當下擋;Tailwind 掃不到的位置與 CSS 註解不判;豁免 `@tailwind-wildcard-allow:`)。

## token 存在 ≠ 有同名的 utility(技術陷阱)

設計 token 有定義,不代表 Tailwind 有一個同名的具名 utility;`@theme` 只註冊了部分 spacing(field / table-row / tab / tree-indent),layout-space 的 loose / tight / bottom / viewport-inset 沒有註冊,寫成 `px-loose` 這種具名形式產不出任何 CSS,畫面靜默少了那段間距。

**規則**:沒在 `@theme` 註冊的 token,class 一律寫任意值形式 `px-[var(--layout-space-loose)]`(換成要用的那個 token 名);要用具名形式,先在 `@theme` 註冊。
**曾發生的 bug**(2026-06-05):ResizeHandle 範例手寫 `px-loose`,欄標題文字貼左邊界、沒有左間距。
**機械閘**:ESLint 規則 `design-system/no-undefined-tailwind-utility`(DS repo 跑 `npm run check:react-hooks`,`eslint.config.mjs` 的 `alwaysClass` 認 loose / tight / cozy / bottom 四個字尾(cozy 這顆 token 已經沒有,留著擋舊寫法),單字常數也判;消費端由 `governance:check` 的 GOV-UNDEFINED-UTILITY-001 判 class 裡的字)。

## 何時可以 / 不可以用 Tailwind utility

**可以直接用**:
- 版面與定位:`flex` / `grid` / `items-*` / `justify-*` / `w-*` / `h-*` / `min-*` / `max-*` / `block` / `hidden` / `absolute` / `relative` / `z-*`(只排同一塊內容裡的前後;浮層的層級走層級表,`elevation.spec.md`「疊放順序(z-index 層級表)」「產品怎麼寫疊放(2026-12-22)」)
- 間距刻度(`p-4` / `m-2` / `gap-2` 等):只用在規格寫明固定值的地方 —— DS 元件內部、`packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`「常見誤解」第一條列的幾處、`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「頁面列表」的 `gap-3`;其餘版面間距用 `--layout-space-tight` / `--layout-space-loose`
- DS 自訂的 token utility:`bg-surface-raised` / `text-foreground` / `text-fg-secondary` / `border-divider` / `text-body` / `h-field-*` / `rounded-md` 等
- 包了 `var()` 的任意值:`shadow-[var(--elevation-200)]` / `h-[var(--field-height-md)]`

**禁止**:

| 禁止 | 為什麼 | 改用 |
|------|----------|------|
| `shadow-sm/md/lg/xl/2xl` | 繞過 elevation token,深色模式不跟著調整 | `shadow-[var(--elevation-100)]` 或 `-200`(+ `-hover`;`elevation.spec.md`「層級」) |
| 硬寫色值 `#xxx`、`rgb(...)`、`bg-red-500` | 換主題、互動時換色會斷 | 對應 semantic token |
| `text-xs/sm/base/lg` | 不是本系統的字級 | `text-caption/body/body-lg/h1/h2` |
| 有 token 卻硬寫 px,例 `w-[48px]` | 改值時每一處都要自己找 | 對應 token 或 `calc()` |

## shadcn compat aliases — 不給我們元件用

本系統已拿掉這些別名(2026-04-18):`npx shadcn add X` 貼進來的 shadcn 原生 className 找不到 CSS 變數,**寫了沒有顏色、深色模式也不聯動**,貼完當場換掉;每個名字換成哪一個 → `packages/design-system/src/tokens/color/color.spec.md`「shadcn Compat Aliases」(被擋下時訊息裡也有對照)。完整禁用清單只住 `packages/design-system/src/tokens/utility-registry.json` 的 `shadcn_alias.block.color_alias`,由 hook `lib/_token_hygiene.sh` Check 1 擋。

`bg-muted` 不在禁用之列:它是本系統自己的 token(neutral-2 的淡底),可以用。
