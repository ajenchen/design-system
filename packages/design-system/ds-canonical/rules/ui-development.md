---
paths:
  - "**/*.tsx"
  - "**/*.ts"
  - "packages/design-system/src/**"
  - "apps/**"
---

# UI 開發 + Tailwind + Token + Props 命名規則(path-scoped)

編 `.tsx` / `.ts`、DS 原始碼或 `apps/`(產品頁與比稿)時才載入。

## Public component vs Internal primitive canonical(SSOT,2026-05-23 user 拍板;**2026-06-06 refine 為 intent-based,retire 舊「空 render 測試」**)

新增元件 / pattern、改分類、增刪對外匯出時才需要讀這一段。

**唯一判準:DS 要不要讓使用端直接 import 來用**(public-API intent)。要 → public,就算使用端得自己塞內容、接 callback、組合才完整也一樣;只給 DS 自己的元件用 → internal。其他設計系統同樣把需要組合的零件公開:Atlassian primitives(<https://unpkg.com/@atlaskit/primitives@22.8.0/package.json>)、Bootstrap input-group(<https://getbootstrap.com/docs/5.3/forms/input-group/>)、Ant Space.Compact(<https://ant.design/components/space>)。

- **看什麼判**:同類設計系統公開給使用端、spec「何時用」寫的是使用端場景 → public;主要被其他 DS 元件 import、是別的元件的內部零件 → internal。
- **不能拿來判**:空的 `<X/>` 畫不出東西、DS 自己目前沒用到、要接線才會動。這三個看法曾把 `<FieldControlGroup>` 與 `<ResizeHandle>` 誤判成 internal,user:「它明明是 Bootstrap input-group / VS Code resize 那種 consumer 直接用的 primitive」(2026-06-06)。
- **不走這個判準**:設計參照(`item-anatomy` 的列結構、`action-bar` 的組合指南)不是元件,見 `patterns/README.md`;它們附的可 import 零件(例 `<Toolbar>`)照判準判。

**Public** 有兩種:(a) 成品元件,例 `<Button>` / `<Dialog>` / `<DataTable>`;(b) 組合零件:`<FieldControlGroup>`(塞欄位控件)、`<ResizeHandle>`(接拖曳計算)、`<ChromeHeader>`(自組標題列)、`<ItemIcon>` / `<ItemAvatar>`(只放在列元件裡;`item-anatomy.spec.md`「asChild pattern 的責任」要求使用端用它)、`<ItemInlineAction>` / `<ItemInlineActionButton>`(只放在宿主的 `endSlot` / `inlineActionsSlot` 裡;`inline-action.spec.md`「Escape hatch」;2026-12-18 改 public,AI 推導)。只能放在特定宿主裡,不影響它是 public。

**Internal primitive**:不從套件根入口匯出,但**不等於禁用** —— 使用端可以從 subpath 取用,自己包裝過、確認過再用(例:導覽列用 `<MenuItem>`)。例:`<SurfaceHeader/Body/Footer>`(浮層元件內部共用)、`useOverflowIndices`、`<RowSizeProvider>`(列的宿主才包:用現成的列不用碰;產品自己做一種新的列時才取用,做法見 `packages/design-system/ds-canonical/references/item-anatomy-recipe.md` Step 1)。

**subpath 也算套件公開匯出**:`packages/design-system/package.json` 的 `exports` 有列的都算 —— 根入口 `@qijenchen/design-system`,以及 `components/*`、`patterns/*`、`tokens/*`、`hooks/*` 這幾種 subpath(internal 的只有 subpath 拿得到)。直接指到 `src/**` 或 `dist/**` 不算,`scripts/lint-ds-internal-imports.mjs` 會擋。

**放哪裡、怎麼標**:
- public:`components/<Name>/` 或 `patterns/<name>/`,storybook title `Design System/Components/<Name>/...` 或 `Design System/Patterns/<Name>`
- internal:放同樣的地方,在 spec frontmatter 標記:元件在 `traits` 加 `- isInternal`,pattern 寫 `internal: true`(寫成別的樣子不算,會照樣進根入口;也支援 `components/Internal/<Name>/`,目前沒有元件用),storybook title `Design System/Internal/<Name>/...` OR `Design System/Internal Patterns/<Name>`(設計師預設看不到)
- internal 單元:主要的 tsx 檔頭 JSDoc 標一次 `@internal`,不用每個 export 各標。public 元件裡只給 DS 自己用的 export:每一個都在自己的 JSDoc 標(使用端的編輯器會顯示提醒)
- **Root barrel front-door 排除(2026-06-05,user Q2 拍板)**:internal 元件/pattern **不進** `packages/design-system/src/index.ts`(套件根入口),**只**經 per-component subpath `@qijenchen/design-system/{components,patterns}/<Dir>` 取用 —— 對應 user 原則「internal 要**另外包裝過 + 自行確認**才可用,不得直接 front-door 使用;public 才可直接用」。分類以 spec frontmatter 為準,產生器照它排除;改分類 → 改 frontmatter 再重產。**重產時機**(DS repo 專用,消費端沒有 barrel 要重產):增刪元件 / pattern 目錄、改元件主檔或目錄的 `index.ts`、增刪 `hooks/` 或 `lib/` 的檔、改 `tokens/` 的 `.ts` 之後,先重產元件 index 再重產 root barrel(`gen-component-indexes.mjs` → `gen-design-system-barrel.mjs`),Claude 端由 PostToolUse hook `auto_regen_ds_barrel.sh` 寫入當下自動重跑、其他 agent 手動跑這兩支,CI 重跑兩支、產物有差就紅。兩支的完整路徑:`scripts/gates/static/gen-component-indexes.mjs`、`scripts/gates/static/gen-design-system-barrel.mjs`。
  - **符號級 `@internal` 排除(2026-07-18)**:public 元件裡的私有 context / helper,在它的 JSDoc 行首標 `/** @internal */`,就不進根入口(subpath 仍拿得到)。`//` 註解或說明文字裡提到 `@internal` 不算。
  - **tokens / hooks / lib(`export *` 來源)同一條**:標在符號上 → 只排除那個符號。檔頭第一段 JSDoc 標了,而且它跟第一行程式碼之間空了一行或隔著別段註解(例 `lib/roving-list-keyboard.ts`)→ 整個模組不進根入口;每個出口都標也一樣。檔頭那段緊接著第一行程式碼時,只算那一行自己的註解。tokens / hooks 另有 subpath;**lib 沒有 subpath**,排除後使用端就拿不到。

## 建立 UI 前必讀

**先 `ls packages/design-system/src/{components,patterns}/`**。必查 spec(路徑都在 `packages/design-system/src/` 底下):
- Token → `tokens/{color|typography|density|uiSize|layoutSpace|elevation|radius|opacity|motion}/*.spec.md`。**先判斷元素是哪一種東西,再查那一類的用途表**,不照 Tailwind 名字猜(例:`rounded-sm` 在本系統是 2px,只給短邊 ≤ 10px 的指示;見 `radius.spec.md`「四檔」)
- 列 / 清單項 → `item-anatomy.spec.md`(Family 1+2);欄位 → `components/Field/*.spec.md`;動作列 / 放不下 / 浮層 → `patterns/{action-bar,horizontal-overflow,overlay-surface}/*.spec.md`

**既有 primitive 優先消費**:命中既有 → 必消費不 hand-craft。最常漏的:icon + 文字直排 → `<Empty>`;橫向的列 → `<MenuItem>` + slot;工具列、頁面頂列、panel 標題列 → `<ChromeHeader>`(頁面內不可關閉的有框區塊,標題自己組,`header-canonical.spec.md`「何時不用」);浮層 → `overlay-surface`;捲軸 → `<ScrollArea>`;鎖長寬比 → `<AspectRatio>`。完整對照 → `packages/design-system/ds-canonical/references/build-ui-canonicals.md`。

## 以桌機為準,不為手機另做

user 2026-12-23 原話(逐字):「不是說過不要管手機了嗎？我們的設計系統不是為手機特別做的，我們頂多支援桌機的rwd到較小尺寸的螢幕而已，有講過吧？」(2026-09-18 那次的原話在 `packages/design-system/src/components/Combobox/combobox.spec.md`「單一路徑（不分裝置）」)

- **窄寬只處理一種情況**:桌機的版面縮到比較小的螢幕。怎麼收照各元件規格,只看自己有多寬,不看是什麼裝置。
- **最窄做到視窗寬 500**:桌機瀏覽器的視窗大約只能縮到這裡(<https://lists.w3.org/Archives/Public/w3c-wai-ig/2024JanMar/0215.html>)。範例、檢查、說明與給 user 看的圖都不用更窄的視窗;只有比 500 窄才會壞的,不列待辦、不為它改【AI 推導 2026-12-29】。
- **不為手機另做元件、變體、參數、樣式或行為**。手機上看到的就是桌機那一套。例外只有這幾種,不當先例:表格的浮動捲軸在主要用手指操作的裝置上不接指標(跟瀏覽器自己的捲軸一樣;0.1.0-beta.168 跟浮動捲軸一起加的);早就有的照舊,例如右下角浮層離視窗邊的距離照 sonner 的預設(Toast 用的就是它);`ContextMenu` 用手指或筆按住 700ms 打開(滑鼠用右鍵)。〔例外這一句是 AI 推導 2026-12-23〕
- **手機寬的樣子不列成要 user 選的題**,維持現在的做法。產品真的要在手機上用,由產品從既有的元件與參數挑合適的(例:步驟多就用直式的 `Steps`)。

## UI 開發 4 條核心

1. 必重用既有 `components/`
2. 必用 design tokens(屬於既有刻度的色 / 字 / 間距 / 圓角禁硬寫;該不該開新 token 照 `packages/design-system/src/tokens/token-system.spec.md` 判斷流程第 0 題 —— 不開的值寫在元件自己的檔裡,不是常識值就加一行註解寫為什麼;2026-11-16 AI 推導,不是 user 決定)。確實需要新值 → 先問 user(`ui-dev-rules.md`「新增數值前必先查既有 pattern(舉一反三)」)
3. 建新 UI 前查 pattern
4. 用 `cn()`(`@/lib/utils`)合併 Tailwind class

**要讓內容能縮,只改「最窄可以多窄」**(`min-w-0`、`min-w-*`)【AI 推導 2026-12-27】。不把內容的寬或最寬設成 0、固定值,或「目前畫出來那幾個」的寬:「自然多寬」會一起變小,放在寬由內容決定的容器(`w-fit`、格線的 `auto` 欄)裡,明明有空間卻截字或收成「+N」。一定要設時,自然寬要由別的東西補回來(現成做法:`packages/design-system/src/lib/hug-room.ts` 的墊片)。改完在這種容器裡跟上一個已發布版比一次寬。錨例 → historical-bugs.md「M32 儀器錨例」

**做到這些事時再讀**:
- slot 幾何、padding 該放哪一層、icon 尺寸從哪來、小 icon 線條補粗 → `packages/design-system/ds-canonical/references/ui-dev-rules.md`
- 新的列元件,或改既有列的內距與滑過樣式 → `packages/design-system/ds-canonical/references/item-anatomy-recipe.md`
- Inline Action 還是 Button → `inline-action.spec.md`「Predicate:Inline Action vs Button iconOnly」
- 有邊界的視覺容器一定要有內距 → `element-anatomy.spec.md`「視覺容器 breathing invariant」
- 清 unused imports / 改過 export:`npm run build:lib`(型別證明;設計系統本庫的 `tsc -b` 不檢查 DS 原始碼,見 AGENTS.md 失敗記憶索引)→ grep `export {}` → `npm run storybook` → 互動驗

## Tailwind 5 條核心(每條過真實 bug,詳 `packages/design-system/ds-canonical/references/tailwind-gotchas.md`)

1. **CSS variable 必 `var()` 包覆** — `w-[var(--foo)]` 而非 `w-[--foo]`(v4 silent 失效)
2. **自訂 utility 必在 `lib/utils.ts` 註冊 group**(單純的顏色不用,預設就當顏色)— 否則 tailwind-merge 誤判 strip
3. **禁 `shadow-sm/md/lg` / `text-xs/sm/base` / 硬寫色值**(`shadow-xl`、`text-lg` 等其他檔位一樣)— 依用途選:頁面內容層 `shadow-[var(--elevation-100)]`、浮層 `shadow-[var(--elevation-200)]`(`elevation.spec.md`「層級」);字級照 `typography.spec.md`「Token 表」的用途欄
4. **禁 shadcn compat alias**(`bg-popover` / `text-muted-foreground` / `bg-accent` 等)— 這些名稱在本系統沒有值:寫了沒有顏色,深色模式也不聯動;依用途查 `color.spec.md` 用途表選語意色
5. **禁 primitive 色名作 utility**(`bg-neutral-3` / `text-blue-6`)— 依用途選語意色;也不要換成 `bg-[var(--color-blue-6)]` 讀原料(`color.spec.md`「禁止事項」;只有 Tag / Avatar / Calendar 的類別色例外)

## 消費端 CSS 入口三片段(2026-05-29)

- **規則**:每個 Tailwind 入口 CSS(有 `@import 'tailwindcss'` 的檔)都要同時有三片段:`@import 'tailwindcss'`、`@import '@qijenchen/design-system/styles/tokens'`、指向 DS 元件原始碼的 `@source`(`src`,或套件附的 `dist`);只用 token、不渲染 DS 元件的入口可免第三片段,但它的資料夾不得 import DS 的 JS(`/styles/` 以外)。
- **為什麼**:三片段各缺過一次 —— 缺 tailwindcss 沒有任何 utility、缺 tokens 字型底色間距退回預設、缺 `@source` DS 元件沒有樣式,三種都不會報錯。
- **閘**:`node scripts/verify-consumer-css-entry.mjs`(DS repo 與產品範本都有這支)。

## i18n:出貨元件畫面上的中文一律是字表鍵的預設(0.1.0-beta.158)

- **規則**:出貨的 DS 原始碼裡,畫面看得到或讀屏念得到的中文(可見文字、`aria-label`、`title`、`placeholder`)一律是某個 `I18nProvider` 鍵的 DS 預設 —— 寫在 `t('<componentKey>', '<鍵>', 預設)` 的第三個參數,或寫在交給 `resolveI18nLabels` / `useI18nLabels` 的預設字物件裡;給寫程式的人看的字(`console.*`、丟出的錯誤、開發模式區塊)不算。
- **為什麼**:修前 357 處寫死的中文沒有換字管道,英文產品畫面默默出現中文(BL-087 (b))。換字順序與帶參數的句子見 DS 套件內的 `src/lib/i18n/README.md`「Fallback chain」(使用端在 `node_modules/@qijenchen/design-system/` 底下)。
- **閘**:`scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs`(DS repo 專用;消費端寫自己的元件時同樣把字交給 `I18nProvider` 鍵)。

## Token 命名 4 條硬規則

1. **對齊既有 family**(不孤立發明)— 詳 `tokens/color/color.spec.md`
2. **不混語義與色名**:Tag/Avatar 用 primitive(`var(--color-deep-orange-1)`);Button/Checkbox 用 semantic(`var(--error-subtle)`)
3. **新增語意色相**走 `tokens/color/color.spec.md`「新增語意色相的標準流程」SSOT。本系統採 **Atlassian-style Semantic State Token**
4. **禁止**:籠統命名 / 孤立命名 / 自創縮寫 / Primitive 帶語意 / Semantic 帶色相 / Categorical 中間層(已廢除)

## 元件 Props 命名

不知道新的 prop 該叫什麼 → 先走 `packages/design-system/ds-canonical/references/props-naming.md`「怎麼替一個 prop 取名」。

**按「是什麼」命名,不按「在哪裡」命名**(Material Chip / Ant Tag idiom):
- slot 只接 icon → `startIcon` / `endIcon`(型別 `LucideIcon`,元件控尺寸)
- slot 接任意視覺 → 描述內容類型(`startContent` / `endContent`,型別 `ReactNode`);頭像用 `avatar`,收 `AvatarData` 資料物件、由元件畫(只有 Tag 的 `avatar` 收 `ReactNode`)
- slot 是行為 → callback(`onDismiss`,元件渲染互動 + 樣式)
- ReactNode 插槽判「有沒有東西要畫」(要不要包容器 / 分隔線 / 預留空間 / 換版面模式)一律 `hasSlotContent`(`packages/design-system/src/lib/slot-content.ts`):`null` / `undefined` / `false` 都算沒有,`badge={n > 0 && <Badge/>}` 傳 false 的 DOM = 沒傳;不另寫只跟 `null` 或 `undefined` 比的判斷(閘 `scripts/tests/test-slot-content-false.mjs`(DS repo 專用;消費端寫自己的元件時同樣用 `hasSlotContent` 判);BL-766)
- ❌ 禁 `prefix` / `suffix` / `left` / `right` 當**內容插槽** prop(位置名不傳達本質)→ 圖示用 `startIcon` / `endIcon`,其他內容用 `startContent` / `endContent`。例外(值格式的字串、結構用語)怎麼判 → `packages/design-system/ds-canonical/references/props-naming.md`「`prefix` / `suffix` canonical」

**關閉 / 移除類 callback**(完整名單與語意 → `packages/design-system/ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」,以該表為準):
`onClose` / `onDismiss` / `onCancel` / `onRemove` / `onClearSelection` 各有語意,不合併;浮層的開關用 `open` + `onOpenChange`、清空欄位的值用 `clearable`,兩件都沒有自己的 callback。

**尺寸參數**(2026-11-15 user「尺寸:甲」):寬怎麼長一律 `width`(`'fill'` 撐滿 / `'hug'` 跟內容 / 數字 px),高同理;上下限 `minWidth` / `maxWidth` / `minHeight` / `maxHeight`;`size` 只當檔位。禁 `fullWidth` / `block` / `autoWidth` 這類同義名。詳 `packages/design-system/ds-canonical/references/props-naming.md`「尺寸參數」(唯一住處),閘 `scripts/gates/static/sizing-props-invariant.mjs`(DS repo 專用,只量 DS 公開元件;使用端用到已移除的舊名由 `npm run typecheck` 報錯)。

**改名 / 移除(相容政策,2026-11-15 user)**:0.x / 預發布版**不留舊名**,同一個 commit 寫變更帳本 `packages/design-system/ds-changes.json`(新增與畫面 / 行為變化也要寫)。做法與各支閘 → `packages/design-system/ds-canonical/references/props-naming.md`「相容政策」(唯一住處)。這些閘與帳本寫法是 DS repo 專用;使用端升級時照套件的 `ds-changes.json` 跑 `npm run ds:migrate`(做法見範本 `docs/04-ds-upgrade.md`)。

**Badge 命名按放置**:`badge`(同一行)/ `overlayBadge`(疊在 icon 上)/ `badgeCount`(Avatar 數字)/ `status`(在線狀態點;FileItem 等的 `status` 是另一組值)→ `props-naming.md`「Badge 類 prop 名 canonical」。

**Icon canonical**:更多動作 `MoreVertical` / 中間省略一段(麵包屑、頁碼)`MoreHorizontal` / 關閉 `X` / 狀態用實心的 `StatusSuccessIcon`、`StatusErrorIcon`、`StatusWarningIcon`、`StatusInfoIcon`(勾選與步驟的完成節點用 `Check`)/ 按下去看說明用線框 `Info`;其他的 → `props-naming.md`「常用 icon canonical」。

## shadcn 元件規範

**結構**:公開元件 `{name}.{tsx,spec.md,stories.tsx,anatomy.stories.tsx,principles.stories.tsx}`;內部元件的範例只要一份參考(`packages/design-system/src/story-governance/category-matrix.json` 的 `internal`)。tsx 用 forwardRef + cva + VariantProps + cn() + `{Component, componentVariants}` export。Import:DS 內部直接指到檔 `@/design-system/components/{Name}/{name}`;使用端只用套件公開匯出(根入口或 subpath,見「Public component vs Internal primitive」)。`npx shadcn add` 後**立刻 grep 移除 shadcn compat alias**。
`asChild` 只在傳進來的元素會變成那個元件本身時才收(例:Button、DropdownMenuItem)。DS 在裡面固定包了一層的(例:PopoverContent、DialogTitle),傳了只會改到那層包裝,從型別拿掉;TooltipContent 例外,照收。

**cva 適用**:className-only 差異 → cva;style 物件 → object map + `style={{}}`;不同 JSX 樹 → conditional rendering。例子 → `packages/design-system/ds-canonical/references/cva-patterns.md`。

**元件不得自包全域 Provider**(Tooltip / Theme / Toast / Portal)— 由應用層統一設定;元件自己包會蓋掉應用層的設定(劫持全站)。**判斷**:Context 是行為狀態(open / size)→ 可包;全域外觀配置(delay / theme / portal / variant defaults)→ 禁止。唯一例外:`Tooltip` 在外層完全沒有 `TooltipProvider` 時就地補(沒有設定可蓋;`tooltip.spec.md`「邊界狀態」)。

**shadcn 目錄後續新增元件 vs DS 既有**:「遵循 shadcn 框架」指寫法(forwardRef / Slot / data-* / cva),不是它目錄裡的元件都要換過去。shadcn 是把原始碼複製進來,換過去也收不到上游更新。先看 DS 有沒有等價物(「有等價物又帶來新行為」與「沒有、只是組合」兩種的做法是 2026-12-23 AI 推導):
- 有(Empty、FileItem、Field、CircularProgress、FieldControlGroup…)→ 不論它只是組合、還是帶來新的行為,都**不換架構、不改名**(`meta-patterns.md` M23);值得的狀態、寫法或行為逐項評估成 DS prop(會動到正本 → 先問 user),在該元件 spec 補一行對照(同檔 M22)與還缺什麼(只補這一行不用問)
- 沒有,而它帶來新的行為(Radix 核心、新的互動模型)→ 走 `/new-component` 近親評估
- 沒有,而它只是組合 → 照 `packages/design-system/ds-canonical/references/build-ui-canonicals.md` 先查,兩張表都沒命中才自建
