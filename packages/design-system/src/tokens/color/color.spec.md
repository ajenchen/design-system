<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; 已驗證 claim 於原句 inline 附 @benchmark-cited URL(本檔為 token spec,無 YAML frontmatter benchmark list)。 -->

# Color 設計原則

> **Foundational SSOT rationale**:顏色 token 的唯一住所 —— 兩層色彩架構、每一顆什麼時候用、滑過與按住怎麼推、停用的兩種做法、巢狀主題。數值以 `primitives.css`、`semantic.css` 為準;分類、擺放、命名這些跨家族的規則住 `../token-system.spec.md`。
> 舊寫法與更正的經過 → `governance/archive/2026-12-23-spec-moved/color.md`。

## 怎麼選 token(先看這裡)

照順序答四題就會走到一個 token;下面三張表沒有的情境也照這四題推。

1. **畫的是什麼?** 文字與圖示用 `text-*`,底用 `bg-*`,框線與分隔線用 `border-*`,三邊不互借。焦點框由全域樣式畫(`--ring`),元件不寫。
2. **要表達什麼?** 使用者可以執行的操作 → 互動色 `--primary`;系統的狀態 → `--info` / `--success` / `--warning` / `--error`;只是分類 → 類別色 `--color-{hue}-*`;都不是 → 中性色。現在同色不代表可以互換(`--primary` 與 `--info` 都是 blue-6)。
3. **站在什麼底上?** 中性底、淡底、飽和的實心底、反相底、照片,各有自己的文字色。
4. **現在是什麼狀態?** 停用蓋過其他一切。滑過與按住不另外挑色,由平常的底色推出來(「Hover 換色配對總則」)。持續選中跟按下的那一瞬間是兩個 token。

**文字與圖示**(圖示跟它的文字同色;只指方向的箭頭另有規則,見「Icon 色彩原則」):

| 站在哪種底上 | 這是什麼 | 用 |
|---|---|---|
| 中性底、狀態色淡底 | 主要文字 | `text-foreground` |
| 中性底、狀態色淡底 | 次要資訊、結構標籤 | `text-fg-secondary` |
| 中性底、狀態色淡底 | placeholder、caption、弱化圖示 | `text-fg-muted` |
| 中性底 | 可以點的文字 | `text-primary`,滑過 `text-primary-hover`、按住 `text-primary-active`;危險操作 `text-error` |
| 中性底、狀態色淡底 | 有顏色的說明文字(錯誤訊息、狀態描述) | `text-{info,success,warning,error}-text`,滑過不換色 |
| 中性底 | 單獨表示結果的圖示(完成、失敗) | `text-success` / `text-error`(讀 `STATUS_ICON`,`../../patterns/element-anatomy/item-anatomy.spec.md`「狀態圖示」) |
| 類別色淡底 | 任何文字、圖示 | `--color-{hue}-7` |
| 飽和的實心底 | 任何文字、圖示 | `text-on-emphasis`;亮色底(`--warning`、yellow、amber、lime)用 `text-on-emphasis-dark` |
| 中性實心底(neutral-9) | 任何文字、圖示 | `text-inverse-fg` |
| 提示框 `bg-tooltip` | 提示文字 | `text-on-emphasis`;裡面放元件時包一層 `data-theme="dark"`(「Nested Theme」) |
| 照片、影片 | 按鈕圖示 | 整顆標 `data-theme="dark"`,再用 `text-foreground`(「Surface 分層」) |
| 任何底 | 停用 | `text-fg-disabled`;要不要改成整塊變淡,見「兩種 disabled 策略」 |

**底**:

| 這塊底是什麼 | 用 |
|---|---|
| 頁面 / 不遮蓋別人的容器 / 浮層 | `bg-canvas` / `bg-surface` / `bg-surface-raised` |
| 對話框後面的遮罩 / 提示框 | `bg-overlay` / `bg-tooltip` |
| 主要操作 / 危險操作的實心按鈕 | `bg-primary` / `bg-error` |
| 系統狀態 | 實心 `bg-{info,success,warning,error}`、淡底加 `-subtle` |
| 未讀計數、通知紅點 | `bg-notification` |
| 類別 | 實心 `--color-{hue}-6`、淡底 `--color-{hue}-1` |
| 持續選中 | 清單列、可取消的切換鈕 `bg-neutral-selected`;切換鈕預設、資料表選取範圍 `bg-primary-subtle` |
| 平常就在的中性底 | 正常存在、退後一級 `bg-secondary`;還沒準備好或不可操作 `bg-muted` |
| 停用 / 唯讀的控件 | `bg-disabled` / `bg-readonly` |
| 蓋在別人內容上的區域 | 反白 `bg-text-selection`、搜尋 `bg-search-match`、可以放下 `bg-drop-target` |
| 滑過、按住 | 看平常的底色換,查「現有配對一覽」 |

**框線**:

| 這條線是什麼 | 用 |
|---|---|
| 獨立的控件、卡片、浮層外殼 | `border-border`;沒有聚焦的欄位滑過 `border-border-hover` |
| 分隔線,以及會跟分隔線相接的外框(資料表、月曆格子區) | `border-divider` |
| 框線旁邊不是白底(巢狀容器) | `border-[var(--border-opaque)]` |
| 欄位接成一排時停用格的框 | `border-[var(--border-on-disabled)]`(`../../components/FieldControlGroup/field-control-group.spec.md`「停用的那一格」) |
| 持續選中 / 驗證錯誤 | `border-primary` / `border-error` |
| 可以放下的區域 | `border-drop-target-border` |
| 淡底提示框(Alert)的外框 | 跟它的圖示同色(`--{status}-text`),中性用 `--border`(`../../components/Alert/alert.spec.md`) |

**表裡沒有的**:先看它是不是已有名字的另一個狀態(「現有配對一覽」「互動狀態推導」給得出名字與階);真的沒有用途相符的名字,就照 `../token-system.spec.md`「判斷流程」新增一個語意名字 —— 不借剛好同色的別的名字,也不寫死色值。

## 架構流派定位

本 DS 用 Semantic State Token 流派:每個互動狀態有自己的名字,淺色、深色的值先算好,元件只寫名字。

| 流派 | 代表系統 | 互動狀態怎麼處理 | 為何選 / 不選 |
|------|---------|---------------|---------|
| **Semantic State Token**(**我們**) | Atlassian([淺色](https://unpkg.com/@atlaskit/tokens@20.9.0/dist/es2019/artifacts/themes/atlassian-light.js)、[深色](https://unpkg.com/@atlaskit/tokens@20.9.0/dist/es2019/artifacts/themes/atlassian-dark.js))、[GitHub Primer](https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/light.css) | `--{名}-hover` / `--{名}-active` | 跟 Button 實心換色的長相一致、不用重做整套原料、主題差異關在語意層 |
| **Numbered Role Scale** | Radix Colors | 號碼就是角色(step-9 實心底、step-10 實心滑過),淺深各一套 | 每個色相 12 階 × 2 個主題要重新設計,所有使用處都要改號碼 |
| **State Layer Overlay** | Material Design 3([state layers](https://m3.material.io/foundations/interaction/states/state-layers)) | 疊一層透明,底色不變 | 彩色底若用疊層,會跟 Button 的實心換色分裂成兩種回饋。只有「底」(頁面、卡片、浮層)用疊層,範圍與理由見「Hover 換色配對總則」 |
| **Consumer-side Mode Handling** | Tailwind CSS | 使用處自己寫 `hover:bg-blue-600 dark:hover:bg-blue-400` | 主題差異該由 token 封裝,不推給使用處 |

### Tag 為什麼是「primitive 靜態 + semantic 互動」混合存取

判準:**這個值換主題時,只靠原料的號碼會不會走錯方向?** 會走錯的才開語意 token,其餘直接用原料。

| 用在 | 深色要不要換號碼 | 住哪一層 |
|------|------------------|----------|
| 靜態色(淡底 step-1、文字 step-7、實心底 step-6) | 不用,原料公式已處理 | **Primitive** `--color-blue-1` / `-7` / `-6` |
| 淡底的滑過(step-1 → step-2) | 不用,兩個主題都是「離底更遠一格」(「Dark mode subtle」) | **Primitive** `--color-{hue}-2`(月曆長條,`../categorical-color.ts` `CAT_EVENT`);因此不另開 12 個 `--{hue}-subtle-hover` |
| 實心底的滑過、按住 | 要:滑過永遠較亮、按住永遠較暗,深色得對調 | **Semantic** `--blue-hover` / `--blue-active` |

---

## 系統架構

| 層 | 檔案 | 用途 | 範例 |
|---|---|---|---|
| **Primitive** | `primitives.css` | 原始色票,Tag / Avatar 直接消費 | `--color-blue-6`、`--color-blue-1` |
| **Semantic** | `semantic.css` | 有用途的名字(操作、狀態),直接指向 primitive,沒有中間層 | `--primary`、`--error`、`--info` |

**消費規則**:

| 場景 | 使用層級 | 原因 |
|---|---|---|
| Tag、Avatar 的色彩 variant | **Primitive**(底 `--color-blue-1` / `--color-blue-6`、淡底上的字 `--color-blue-7`) | 色名是顏色本身,不代表語義 |
| 說明圖的標註框（規格頁結構圖裡標出各區塊的虛線框,不是元件本身）| 先用 **Semantic** 四色（`--info` / `--success` / `--warning` / `--error`）;要第 5 種以上、或剩下的語意色會被讀成狀態時,用 **Primitive**（現行:說明文字那一格 `--color-magenta-*`）| 標註框的顏色只用來分辨哪一塊是哪一塊,沒有語意可表達;元件本身的顏色照其他列,不適用這一列。**【AI 推導】**(2026-12-22,BL-317:規格原本沒寫這種情況;畫面沒有改) |
| Button、Checkbox、Switch、焦點框 | **Semantic**(`--primary`、`--ring`) | 使用者可以執行的操作 |
| Badge 層級(high / medium) | **Semantic**(`--info`、`--info-subtle`、`--info-text`) | 資訊狀態,不是操作 |
| 錯誤訊息、驗證錯誤 | **Semantic**(`--error`、`--error-text`) | 系統出了問題 |

- **類別色 `red` 跟錯誤色沒有關係**:`red` = `--color-red-*`(色相 25,跟 `--brand` 同族),`--error` = `--color-deep-orange-6`(色相 38)。類別色名一律 1:1 對 `--color-{hue}-*`,主人是 `../categorical-color.ts`。各規格說的「紅字、紅色」都是 `--error`(看起來偏橘)。
- 語意 token 經 `@theme inline` 變成 class,元件寫 `bg-primary`、`bg-error`;Tag / Avatar 讀原料用任意值 `bg-[var(--color-blue-6)]`。

## Surface 分層（非常重要）

| Token / Utility | 用途 | 說明 |
|---|---|---|
| `bg-canvas` | 頁面最底層背景 | HTML body 背景色 |
| `bg-surface` | 不遮蓋別人的容器 | 卡片、側欄、表格;深色是半透明 |
| `bg-surface-raised` | 遮蓋別人的浮層 | Dialog、Popover、選單;必須不透明,底下的內容才不會透出來 |

**固定在原地、內容會從底下捲過去的那一條**(黏住的欄頭、操作列)也是遮蓋別人,底要不透明。用哪個底看它**站在什麼上面**,不看裡面放什麼(user 2026-12-24 看著看板的欄頭:「就是視覺上看起來是 gap而不是背景色吧？」):

- 站在頁面底上 → `bg-canvas`:欄與欄之間、欄頭下方看起來就是空隙。例:看板分泳道的欄頭。
- 站在 `bg-surface` 的容器裡 → `bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))]`:實底上疊同一層顏色,沒捲的時候跟容器一樣。例:月曆時間格的「+N」。
- 只寫 `bg-surface`,淺色看不出錯(兩個底都是白),深色底下的字會透上來。

**唯一的例外:直接站在照片、影片上的按鈕**(目前只有輪播的箭頭),可以半透明:

- 整顆標 `data-theme="dark"`,底 `bg-surface-raised/85`、圖示 `text-foreground`、沒有邊框 —— 就是深色主題的浮層底加一點透明,不另外做 token。
- 不跟頁面的深淺色變,因為照片不會跟著變。滑過、按住時圖示不換色,底疊一層(「Hover 換色配對總則」的「底」)。
- 最難的情況是全白照片,圖示仍有 10.3:1(下限 3:1,[WCAG 2.2 SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html))。
- 站在頁面、卡片、浮層上的按鈕不適用,照它們原本的配色。
- 出處:user 2026-12-22「照片上按鈕用圖一那個深色主題、照片、85%黑的那個底色好了，且各種mode都一樣，看這個底色使用什麼token最SSOT，然後箭頭也永遠跟選中圓點一樣顏色，看怎樣SSOT」。

## 文字 / Icon 層級

| Utility | 用途 |
|---|---|
| `text-foreground` | 主要文字 |
| `text-fg-secondary` | 次要資訊、helper text;閱讀時的結構標籤 —— DescriptionList 的 dt、DataTable 表頭、閱讀情境的 FieldLabel(`../../components/Field/field.spec.md`「閱讀情境」)。**三者同色的唯一清單在這一格**,各元件直接用 `text-fg-secondary`,不開別名(閘 `scripts/gates/browser/reading-context-invariant.mjs` G3) |
| `text-fg-muted` | placeholder、caption、弱化圖示(滑過變 `text-fg-secondary`);停用時不用這一顆 |
| `text-fg-disabled` | 停用元件裡的所有文字、placeholder、圖示 |

**主要文字實色、次要以下 alpha**(2026-12-01):`text-foreground` 是實色(`--color-neutral-9-opaque` = 黑 85% 疊在白上的結果;深色本來就是白 100%)。`text-fg-secondary` / `text-fg-muted` / `text-fg-disabled` 照舊用 neutral alpha token,疊在任何底上都維持對比。

- 理由:字的透明度會讓同一段字裡的彩色 emoji 一起變淡。user 2026-12-01(逐字):「emoji 顏色維持，確保跟主色字搭配時沒有透明度就好」。【AI 解讀】「主色字」= 內文主要文字 `--foreground`(不是互動色);次要、弱化、停用文字裡的 emoji 照舊跟著那一級變淡;user 可更正。
- 同一條也管反相底上的主要文字 `--inverse-fg`。不管 `--on-emphasis-dark`(黑 85%):它疊在 yellow / amber / lime 底上各是不同的暖深色,換成任何單一實色都會改變畫面。
- 閘:`scripts/tools/foreground-opaque-invariant.mjs`(`--foreground` 與 `--inverse-fg` 不透明度 = 1,次要以下 < 1)。

### 對比門檻(全 DS 一條,各元件規格不抄)

- **判準**:字對底 4.5:1;24px 以上的字、19px 以上的粗體字,以及圖示、框線這類非文字 3:1([WCAG 2.2 SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)、[SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html));停用中的控件不算。
- **預設**:達不到 → 換成本檔另一顆 token,不自己調色。
- **例外(都已定案,不拿門檻當改色理由)**:`--fg-muted`(下一段)、類別色實心底上的前景(再下一段)、主色連結在滑過的底色上(「Action — Primary」)、類別色淡底上的第 7 階字(「文字色 Step 原則」與「Dark mode subtle」)。
- **機械**:`scripts/gates/browser/audit-a11y.mjs` 每個 PR 掃全部範例,只擋比 `infra/governance/baseline/a11y-baseline.json` 多出來的。鍵盤怎麼操作不在這裡,由各元件規格寫。

### 已定案(禁再問):`--fg-muted` 在淺色主題未達 WCAG AA —— 維持現狀

| 主題 | 實際值 | 白/深底上的對比 | AA(4.5:1)|
|---|---|---|---|
| 淺色 | `#8C8C8C`(黑 `--_na7: 45%` 疊白)| **3.36:1** | ✗ 未達 |
| 深色 | 白 `--_na7: 65%` 疊 `#0a0a0a` | 8.42:1 | ✓ |

**這不是疏漏,是明示的已知取捨。** user 已經拍板兩次「維持現狀」。 user 2026-09-21 verbatim:「這個問題你很早之前就問過我了,而且上次我就說維持現狀。
這次也是,等我要改再等我主動」。

- **只有 user 主動提起才重啟這題**;agent 不得因為 a11y 閘、稽核報告或新一輪掃描又把它列成待決事項。
- 代價已講明並被接受:螢幕閱讀器使用者不受影響,低視力使用者讀 placeholder / caption 會吃力。
- a11y 閘(`scripts/gates/browser/audit-a11y.mjs`)只擋新增的回歸,已知的記在 `infra/governance/baseline/a11y-baseline.json`。
- user 要翻案時:`primitives.css` 淺色的 `--_na7` 從 45% 調到 55%(`#737373`,4.74:1,剛過 AA)或 60%(`#666666`,5.74:1),再跑一次 `--baseline-write`。

### 已定案(禁再問):類別色實心底的前景以綠色為基準

類別色 step-6 實心底上的**一切前景**(字、圖示、勾選框的勾號 / 半選橫槓、Tag 的移除 × 等)只照一條:白色前景對比**不低於綠色** → 白,低於 → 深(`--on-emphasis-dark`);淺、深兩個模式各自和同模式的綠色比。綠色(淺色 2.47;深色 2.21【AI 推導:user 原話只提到淺色的 2.47,深色同理】)是 user 接受的基準,不是例外,所以 WCAG 1.4.3(字 4.5:1)/ 1.4.11(非文字 3:1)在這裡**不能當改色的理由**。

user 原話(逐字):

- 2026-11-26:「turquoise的 solid tag的配色為何其上字體不是跟blue上的字體顏色一樣都是白色？這是何時改的？這個沒經過我同意吧？我認為上面是要白色，請確保整個 ds 此類邏輯配色的地方都按這個 ssot」;「橘色要一起改啊，2.47以上的都應該過吧？」
- 2026-12-01(0.1.0-beta.158 開發中,勾選框的勾號被另立一張 3:1 表、green / orange 改成深勾號之後):「我他媽不是已經說過 tag 那題了嗎？green 6 配白色是可以接受的，對比對大於這個的就是一樣邏輯，你他媽不要再來給我亂 看你到底要怎樣解決這個 root cause,你應該沒有把原本的 tag 改成不如我預期的顏色吧？然後這個勾選框的配色就是跟 tag 的那個配色是一樣的吧？你看要不要給我圖確認」

- **只有 user 主動提起才重啟這題**:agent 不得因 a11y 閘、稽核報告、規格核對或審查意見又把它列成待決事項,也不得另立一張「色相 → 白 / 深」的表或改色。
- 前景色只從 `../categorical-color.ts` 的 `CAT_SOLID` / `CAT_SOLID_TOKENS` 兩張表取;12 色相的實測對比與分桶住該檔「實心底字色原則」,本檔不抄數字。
- 閘:`scripts/gates/static/categorical-color-invariants.mjs` I4(分桶由原料現算;決定實心底前景的表只准這兩張;Checkbox `color` 的勾號 = `CAT_SOLID_TOKENS[color].text`)。

## Disabled 狀態

停用是狀態,蓋過一切強調層級:停用元件裡的 placeholder 用 `text-fg-disabled`,不用 `text-fg-muted`(`packages/design-system/ds-canonical/rules/meta-patterns.md` M24)。停用元件裡不應有任何元素看起來還能操作。

| 元素類型 | 停用時 |
|---|---|
| 文字 / placeholder / 圖示 | `text-fg-disabled` |
| 圖片 / Avatar | `opacity-disabled` —— 圖片換不了語義色。Avatar 只在停用的欄位裡變淡;停用的選單項裡維持原樣(`../../components/Avatar/avatar.spec.md`「Disabled」、`../../components/Menu/menu-item.spec.md`「禁止事項」) |
| Checkbox / Radio | 元件自身的停用樣式 |
| 背景色 | `bg-disabled`(如適用) |

### 兩種 disabled 策略:何時用哪個

**拿掉顏色之後,使用者還認得出目前的狀態嗎?** 認得出 → 逐個元素換成灰階 token;認不出 → 整塊套 `opacity-disabled`。這節是唯一住處,`../opacity/opacity.spec.md` 與各元件規格只寫自己屬於哪一派。

| 策略 | 何時用 | 消費者 | 做法 |
|---|---|---|---|
| **灰階 token swap** | 狀態由形狀、位置、圖示、文字承載:勾號的形狀、滑桿把手的位置與填滿的長度、單選的內圓點 | Button(原生 `disabled`)、Checkbox、Radio、Input、Slider、停用欄位裡的 Tag(由欄位換,Tag 自己沒有停用狀態) | 每個元素換到停用對應的灰階(`bg-disabled` / `text-fg-disabled` / `bg-border` 等) |
| **`opacity-disabled`** | 狀態主要靠顏色區分,剩下的線索在灰階低對比下太弱(Switch 開與關的軌道形狀相同);或內容自己帶顏色,沒有 token 可換 | **Switch**、Rating(實心與空心星同形狀)、Avatar(照片)、Steps、Button 的 `aria-disabled`(說得出原因的停用)、MenuItem 裡自帶顏色的內容 | 最外層套 `opacity-disabled`,保留原有顏色、整塊均勻變淡 |

**灰階有好幾層時**(滑桿、進度條、複合輸入框),由底往上每層至少差 1 階:底 `bg-disabled`(n-2)→ 填充與輪廓 `bg-border` / `border-border`(n-5)→ 文字 `text-fg-disabled`(n-6)。底不用 `bg-muted`(「Static Subtle Background」的邊界)。

### ⚠️ fg token 不可當 bg 用(跨 family 借用是 smell)

Semantic token 按**畫的是什麼**分家,**不同家的 token 不能互借**,即使剛好是想要的顏色:

| Family | 前綴 | 畫什麼 |
|---|---|---|
| **Foreground**(前景) | `--foreground`、`--fg-secondary`、`--fg-muted`、`--fg-disabled` | 文字、圖示的線條 |
| **Background**(背景) | `--surface` 等「底」、`--muted`、`--secondary`、`--bg-*`、各色 `-subtle` | 填充 |
| **Border**(邊框 / 分隔)| `--border`、`--border-hover`、`--divider` | 分隔線、容器邊框;灰階停用時的中層填充也用 `bg-border` |
| **Ring**(聚焦環)| `--ring` | `focus-visible` 的聚焦環 |
| **會捲的框的底**(顏色 = `--surface`,跟著主題換畫法)| `--surface-scroller` | 元素自己會捲又用 `--surface` 當底時怎麼畫:淺色不透明 → 一般底色;深色半透明 → 同一個顏色的底圖。為什麼 → `../../components/ScrollArea/scroll-area.spec.md`「邊界案例」。只經 `bg-scroller-surface` 用(`semantic.css`),產品寫 class、不讀這顆 |

- **沒有合適的 token 就新增語意名字,不要借**。例:Slider 停用時的填充段用 `bg-border`,不用剛好同樣灰的 `bg-fg-disabled` —— 後者是停用文字的顏色,哪天為了好讀而調深,不是文字的填充段會被連帶改到。
- 看到 `bg-fg-*`、`bg-foreground`、`text-surface`、`border-fg-*` 這類組合就是借用。反色的面用 `--tooltip` / `--inverse-*`,不用 `bg-foreground`。

## Icon 色彩原則

唯一住所是 `patterns/element-anatomy/item-anatomy.spec.md`「Icon 色彩原則」:圖示代表內容或類別 → 與文字同色;只指示方向 → `text-fg-muted`(限選單列、清單列與欄位);停用一律 `text-fg-disabled`。

## 用詞

| 說法(顏色的稱呼只在這一段定義,其他規格、註解、範例照這裡寫;「互動色」這個稱呼與下面的不用清單是 AI 依本檔「Action — Primary」第一句訂的【AI 推導 2026-11-15】) | 指的是 | 要點 |
|---|---|---|
| **品牌色** | `--brand` | 識別色,固定 #DF3232,亮 / 暗兩主題相同(「Identity — 品牌」)。不是按鈕、連結那顆藍 |
| **互動色** | `--primary`(含 `-hover` / `-active` / `-subtle` / `-text`) | 互動入口的顏色,代表「使用者可以執行的操作」 |
| **主題** | 亮 / 暗(`data-theme="light"` / `"dark"`) | 換主題 = 語意色換成那個主題的值;有些值兩主題本來就相同(例:`--on-emphasis`、`--on-emphasis-dark` 只寫在 ② 段),`--brand` 則是刻意固定的識別色 |

**不用的說法**(閘逐字讀這一行反引號裡的字):`主題色` `主操作色` `品牌主色` `品牌藍` `品牌 primary` `品牌語義色` `品牌色移除` `移除品牌色` `品牌色完全移除` `保留品牌色` `釘在品牌色` `品牌 / 狀態色` `次要品牌操作` `brand swap` `brand-swap` `brand 改色` `隨 brand` —— 這些字把品牌色、互動色、主題三件事混成一個。要說「把按鈕那顆藍換掉」寫「互動色換色」;要說「亮暗切換」寫「換主題」;「停用時拿掉顏色」寫明拿掉的是哪一顆(互動色 / 危險色 / 原本的填色)。

理由:同一個字指兩顆不同的值,讀的人會改錯顆(命名三重檢驗:同一個字串在別處已有不同語義)。閘 `scripts/gates/static/token-creation-invariant.mjs` C11 掃設計系統的原始碼與規格,出現上面「不用的說法」就紅;本段是唯一可以寫出這些字的地方。

## 語義色

每個語意色都有 `bg-*`、`text-*`、`border-*` 三種 class,值見「Semantic token 直接指向 primitive」。

### Action — Primary

`--primary` 只用於互動入口,代表「使用者可以執行的操作」:主要按鈕 `bg-primary`、文字連結 `text-primary`、焦點框 `--ring`(全域 `:focus-visible` 外描邊,元件不寫 class)。

```tsx
<Button variant="primary">確認</Button>
<a className="text-primary hover:text-primary-hover">查看詳情</a>
```

**連結 hover = 換色(`text-primary-hover`),不用底線**:滑過時底線不增不減(平常有沒有底線看位置,`../../components/Button/button.spec.md`「連結的三種樣子」)。**平常是黑字或灰字、滑過才變藍的站內連結也是這個藍**(麵包屑、表格可開啟的標題、看板的欄標題;user 2026-12-23「這種連結類型滑上去不是應該全部都是 hover藍嗎？」)。

- 淺色主題下這個藍對滑過底色 `#FAFAFA` 的對比是 3.41(14px 字的標準是 4.5);user 2026-12-23 看到這兩個數字後決定不調色(逐字)「維持使用正確的token」。
- 例外兩個:`LinkInput` 顯示的是外部連結的值,滑過換色之外還加底線,表示可以點開(`../../components/LinkInput/link-input.spec.md`);放在有色訊息句子裡的連結滑過不換色(「`--{hue}-text` 的角色」)。
- 範例的導覽連結由 `check_story_invariants.sh` R10 檢查(豁免 `// @link-style-allow:`)。

### Status

狀態色表達「系統在告訴你什麼」,不用於互動操作。

| Token | 色相 | 用途 |
|-------|------|------|
| `--info` | blue | 資訊提示、進行中(in-progress)、目前進行到的步驟 |
| `--error` | deep-orange | 錯誤 / 危險 |
| `--success` | green | 成功 |
| `--warning` | yellow | 警告 |

`--info` 與 `--primary` 目前同色(blue),但**不可混用**:「呈現狀態」用 `--info`,「互動入口」用 `--primary`。同一個畫面可能出現多種狀態色時(任務列表、步驟),一律使用 status 色系，絕不混入 `--primary`,否則使用者建立不了一致的讀法。

```tsx
// ✅ 正確
<ProgressBar status="inProgress" value={60} />
<Tag color="blue">進行中</Tag>  {/* Tag 走類別色、語意靠文字(tag.spec.md「禁止事項」),不用 className 套狀態色 */}
<p className="text-error-text">此操作無法復原</p>

// ❌ 錯誤 —— 進度條不是互動操作
<ProgressBar className="bg-primary" value={60} />  {/* 只染到軌道;顏色由 status 決定 */}
```

- 黃色很亮,字要另外挑:`bg-warning` 上用 `text-on-emphasis-dark`;`bg-warning-subtle` 上用 `text-warning-text`。
- 閘 `scripts/gates/static/status-color-invariant.mjs` 鎖住 ProgressBar / CircularProgress / Steps / Calendar today 不用 `--primary`(2026-06-05 改成 `--info`,同色零視覺差,互動色換色時不受牽連;commit `96f75ac1` 記載 user 在選項題選了『改用 --info(對齊 token 字典)』,選項由 AI 提供,那段對話紀錄已不存在)。
- 頭像右下的在線狀態(上線、忙碌、離開、離線)不是系統狀態,有自己的一組顏色(值住 `semantic.css`,長相住 `../../components/Avatar/avatar.spec.md`),不借 `--success` / `--error`。

### Indicator — Notification

`--notification`(`bg-notification`,deep-orange-6)= 未讀計數、通知紅點,上面的字用 `text-on-emphasis`。它跟 `--error` 目前同色但分開:`--error` 是「系統出了問題」,`--notification` 是「有待處理的項目」,未來可以單獨調色。

### Highlight — 文字反白與搜尋配對

| Token | Utility | 值 | 用途 |
|-------|---------|------|------|
| `--text-selection` | `bg-text-selection` | blue-5 @ 30% 半透明 | 文字反白(`::selection`)底色;全域樣式住 `styles/base.css` |
| `--search-match` | `bg-search-match` | amber-3 | 頁內搜尋**所有配對**的底色 |
| `--search-match-current` | `bg-search-match-current` | amber-5(深色:amber-6 @ 45% 半透明) | 配對中**目前這一筆** |

```tsx
<mark className="bg-search-match text-inherit">報表</mark>          // 一般配對
<mark className="bg-search-match-current text-inherit">報表</mark>  // 目前這一筆
```

- **只換底、不換字色**,所以底色要停在亮階(不超過 step-5),字的對比要 ≥ 4.5:1([::selection](https://developer.mozilla.org/en-US/docs/Web/CSS/::selection))。實測:淺色 反白 10.61 / 一般配對 11.54 / 目前這一筆 8.84;深色卡片上 一般配對 8.41 / 目前這一筆 5.65。
- **反白必須半透明**,才不會蓋掉底下的標記(VS Code:「The color must not be opaque so as not to hide underlying decorations」,[theme-color](https://code.visualstudio.com/api/references/theme-color))。
- **搜尋分兩顆**:所有配對與目前這一筆要分得出來(同 VS Code 的 `editor.findMatchHighlightBackground` / `editor.findMatchBackground`)。深色的 `--search-match-current` 要另外覆寫:amber-5 配白字只有 3.03,amber-4 又跟一般配對分不開(1.21)。
- 字尾用 `-current` 不用 `-active`:`-active` 在本系統是按壓,而且對到第 7 階。
- 出處:值是 user 先提的(2026-08-28,逐字)「我現在想要定義 文字反白時的背景色 (30% 的primary-5 )和ctrl + f那種搜尋之後針對有配對到的文字的highlight被景色(amber-3) ，該定義color token?」;三個名字、字尾 `-current` 是 AI 建議,user 回「用你建議的」。

禁止:

- ❌ `<mark>` 用瀏覽器預設黃 —— 必套 `bg-search-match`(或 `-current`)+ `text-inherit`
- ❌ 搜尋配對直接用 `--color-amber-3/5` —— 必經語意 token
- ❌ `--search-match-current` 借給按壓或持續選中、`--text-selection` 借給資料列選取 —— 那是 `--neutral-active` / `--neutral-selected` 家族

### Drop target — 「可以放到這裡」的區域配對

| Token | Utility | 值 | 用途 |
|-------|---------|------|------|
| `--drop-target` | `bg-drop-target` | `--primary` @ 15% 半透明(兩主題同一公式) | 可以放下或停靠的區域底色 |
| `--drop-target-border` | `border-drop-target-border` | = `--primary-hover`(淺 blue-5 / 深 blue-7) | 同一區域的邊框色 |

**跟鄰居怎麼分**(判準:底下有沒有別人的內容、是不是放開就消失):

| 視覺 | Token | 誰在用 |
|---|---|---|
| 可放下的**區域底**(蓋在別人內容上) | `--drop-target` | `AgentFabDock` 停靠帶、TreeView / 巢狀列「放進這一列」的整列(`lib/drag-visual.ts`) |
| 該區域的**邊框** | `--drop-target-border` | `AgentFabDock` 停靠帶、`FileUpload` 拖入時 |
| **插入位置線**(「放在這兩者之間」) | `--primary` 2px 實線(`lib/drag-visual.ts`) | DataTable 列 / 欄重排、TreeView 前 / 後 |
| 元件**自己的**選中淡底(底下沒有別人的內容,會一直留著) | `--primary-subtle` | Button 已按下、DataTable 選取範圍 |

**區域長什麼樣,看它平常在不在**(顏色與虛線一樣,組合不同):

| | 常駐拖入區(`FileUpload`) | 暫時停靠區(`AgentFabDock` 右緣帶) |
|---|---|---|
| 靜止時 | **看得見**:虛線 `--border` 邊框 + surface 底 | **不存在**:拖曳中才出現 |
| 進入合法區 | 邊框換成 `--drop-target-border`;**不填色**(已經看得見,再填色是多餘的;`../../components/FileUpload/file-upload.spec.md`「state 信號靠邊框,非底色」) | 填 `--drop-target` + 虛線 `--drop-target-border`;沒有既有的框可以亮,要整區的底才讀得出範圍 |
| 被拖的東西 | 是作業系統的拖曳影像,DS 管不到 → 回饋只能長在區域上 | 是 DS 自己的鈕,當場變成落點的形狀貼在落點高度 → 區域只回答「範圍在哪」 |

- **底色必半透明**,理由同上一段的反白:它蓋在別人的內容上。為了更明顯改成不透明 = 違反。
- **15%** 取自 DS 既有的透明度階(`--_na5`(淺)/ `--_na4`(深)、`--black-a15` / `--white-a15` 都是這一階),不自創新階;同類的值:Material 3 拖曳 0.16([md-sys-state](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-state.scss))、VS Code 0.18([theme.ts](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/common/theme.ts))。既有的階是優先取用,不是唯一合法,偏離要寫理由(反白用 30%,因為文字上要一眼看得出來)。
- **邊框取 `--primary-hover`**:一閃而過的狀態一律歸 hover 階。
- **貼齊視窗邊的那一側不畫邊框、不留圓角**,跟 Sheet / Sidebar / 貼邊鈕同一種畫法。
- 【AI 推導】整組由 AI 訂;user 相關的話是兩句提問:2026-09-03「此外你認為藍框區域是否要上底色？用帶有透明度的藍？可能是 primary-subtle 那個顏色？如果其light mode沒有透明度那應該是 dark mode那種帶有透明度的？」與「FileUpload 的邏輯不一樣吧」。

禁止:

- ❌ 元件自己寫拖放區域的顏色(`border-primary-hover`、`bg-primary/10`)
- ❌ `--drop-target` 借給持續選中或元件自己的淡底 —— 那是 `--neutral-selected` 家族與 `--primary-subtle`

### Identity — 品牌

`--brand` = 品牌色,固定 #DF3232,兩主題相同。產品不寫 `--brand`;要換品牌色由設計系統新增一組值(`../token-system.spec.md`「誰可以讀」主題甲)。

### Primitive 色票與 Tag / Avatar 的消費

需要多色區分、顏色本身沒有意思的場景(專案標籤、團隊分類、頭像、月曆事件)直接用 primitive;哪個顏色代表什麼由使用處決定。語意色(primary / info / error / success / warning)有固定意思,不拿來分類。

| Step | 用途 | 名字 |
|------|------|------|
| step-1 | 淡底 | `--color-blue-1` |
| step-2 | 淡底可以點時的滑過 | `--color-blue-2` |
| step-6 | 實心底;月曆有時段事件的色條 | `--color-blue-6` |
| step-7 | 淡底上的文字與圖示 | `--color-blue-7` |
| 實心底上的移除鈕 | 滑過 / 按住 | `--blue-hover` / `--blue-active`(不直接用 step-5 / step-7,深色方向會反) |

12 個色相:blue、green、deep-orange、yellow、red、orange、amber、lime、turquoise、indigo、purple、magenta。清單與每種用法的對照表只有一份 `../categorical-color.ts`,Tag / Avatar / 月曆都從那裡拿;月曆兩種事件的長相住 `../../components/Calendar/calendar.spec.md`「事件的兩種長相」。中性不是色相:月曆的中性事件用 `CAT_EVENT_NEUTRAL`(`--secondary` 底 / `--secondary-hover` 滑過 / `--color-neutral-9` 色條)。

### `--on-emphasis` / `--on-emphasis-dark` 配對:飽和 / 填色底的對比文字

飽和、填色底上的文字與圖示依底色明暗成對提供,兩顆都不隨主題反轉:

- `--on-emphasis` = `oklch(1 0 0)`(純白):`--primary` / `--info` / `--error` / `--success` / `--notification` 與多數類別色。
- `--on-emphasis-dark` = `var(--black-a85)`(深字):亮色底 —— `--warning`,類別色 **yellow / amber / lime**。

**實心底字色原則**:step-6 實心底上,白字對比**不低於綠色** → `--on-emphasis`;低於綠色 → `--on-emphasis-dark`;淺色、深色兩個模式各自比。這是已定案的原則,原話與不得重問的範圍見「已定案(禁再問):類別色實心底的前景以綠色為基準」;逐色實測表、換桶與改原則的權限住 `../categorical-color.ts`「實心底字色原則」。

- **只管類別色,不外推到中性灰底**(user 2026-12-23:「你把多選人員輸入框內的avatar stack 的avatar右上角的那個delete的x改成黑色的有問過我嗎？」)。PeoplePicker 頭像的移除鈕走中性實心底配 `--inverse-fg`(見「`--inverse-*` namespace」),不屬於這裡的類別色實心底。
- 為什麼不直接用 `--foreground`:它是中性底的主文字,淺色時是深色,放在飽和底上不會變白。
- 做成一對而不是一個固定的白,同 Material 的 `on-primary`([深色](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-color.scss#L34)、[淺色](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-color.scss#L93))、Polaris `color-text-brand-on-bg-fill`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/color.ts#L747))。
- ❌ 淡底(step-1)上不用這一對,用 `--foreground` 或 `--color-{hue}-7`。
- ❌ 不當底色用,它們是文字 token。例外是站在填色底上、用 CSS 底色畫出來的白色標記:Switch 與 Slider 的把手(深色的 `--surface` 半透明,拿來畫會露出底下的軌道,`../../components/Slider/slider.spec.md`「常見錯誤(避免)」;Slider 2026-06-12 改成這樣、Switch 本來就是這樣,兩者都查無使用者逐字原話【AI 推導】)、日期格選中日的今天短桿(`../../components/DateGrid/date-grid.spec.md`)。
- 閘:`scripts/gates/static/categorical-color-invariants.mjs` I4(該白卻深、該深卻白都紅)、I6(擋元件自己寫死實心底的字色)。

### `--inverse-*` namespace：inverse surface 上的內容色

反相底 = 中性實心 `--color-neutral-9`(淺色是深的,深色自動變白);Tag / Avatar 的中性實心款用它當底;PeoplePicker 頭像的移除鈕疊在頭像邊緣上,用同色的實色版 `--color-neutral-9-opaque`,底下的東西才不會混進來。上面的內容用這一組,值都 = 對應的那顆在**另一個主題**的值:

| Token | 對應 | 淺色 | 深色 | 用途 |
|-------|------|------|------|------|
| `--inverse-fg` | `--foreground` | `--color-white` | `--color-black` 85% 疊白的實色 | 文字(不帶透明度,理由同「主要文字實色」) |
| `--inverse-neutral-hover` | `--neutral-hover` | white @ 4% | black @ 2% | 透明子元素滑過(例:移除鈕) |
| `--inverse-neutral-active` | `--neutral-active` | white @ 8% | black @ 4% | 透明子元素按住 |

- 改 `--neutral-*` 的強度時,這一組要照鏡射一起改(它指向 `--white-aN` / `--black-aN`,不會自己跟著變)。深底的透明度比淺底高,是因為白色疊在深底上看起來比較弱。
- 滑過是**換掉透明子元素自己的底**,不是在反相底上疊一層。
- 名字帶 `neutral-`,因為鏡射的是 `--neutral-hover` / `--neutral-active`;不叫 `--neutral-inverse-*`,因為本系統沒有 `--neutral` 這個本體。
- 需要在反相底上分文字層級時,才新增 `--inverse-fg-secondary` / `-muted` / `-disabled`,對應 `--fg-*`;目前只有 `--inverse-fg` 有人用。

### 文字色 Step 原則

有顏色的文字用哪一階,看它的**角色**:

| 角色 | 例子 | Token | 為什麼 |
|------|------|-------|--------|
| **資訊呈現** | Tag 文字、Avatar 縮寫、Badge medium 計數、狀態描述、錯誤訊息 | primitive step-7(`--color-{hue}-7`)或語意 `--{status}-text` | **讀得清楚優先**:小面積的字要跟淡底離得最遠,第 7 階在兩個主題都是那個方向 |
| **互動入口** | 按鈕文字、連結 | 語意本體(`--primary`、`--error`)= step-6 | **吸引點擊優先**:step-6 最鮮豔;能不能點靠滑過、按住的變化表達,不靠字色深淺 |
| **滑過 / 按住** | 連結滑過、Tag 移除鈕滑過 | `--{名}-hover` / `--{名}-active` | 兩個主題都是滑過較亮、按住較暗 |

- 站在 step-6 實心底上的字不用 step-7,用 on-emphasis 配對。
- **狀態圖示用哪一階,看它站在什麼底上**【AI 推導】:白底、灰底上用 step-6(`text-info` / `text-success` / `text-error`;例:FileItem 與 TreeView 的結果圖示、ProgressBar 結束時的圖示、CircularProgress 的圓弧);同色淡底上用 step-7 `--{status}-text`(例:Alert 淡底的圖示)。
- **錯誤訊息只有一個顏色**(使用者 2026-12-24;原話住 `../../components/DataTable/data-table.spec.md`「Cell errors」):放在哪裡都用 `text-error-text`(例:表單欄位下方、資料表格子裡),照上表「資訊呈現」列。
- `-active` 與 step-7 在淺色同值、深色方向相反:按住要壓暗,閱讀要拉開對比。不可互相代替。
- **已定案維持**:淡底上 yellow / lime / amber / green / orange 的 step-7 文字對比 2.46–3.82,未達 AA;user 2026-09-29「要我拍板的第一題就照舊規格」,a11y 基線記為已知。

#### `--{hue}-text` 的角色

`--{status}-text`(= step-7)只給上表「資訊呈現」那一列:**不強調互動、以表達資訊為主的有色文字**。

**不該用 `--{hue}-text` 的場景**:

- ❌ 按鈕文字、一般連結:照上表「互動入口」列(例:`text-primary`);站在實心底上的按鈕字用 `text-on-emphasis`。
- **例外:放在有色訊息句子裡的連結**(例:錯誤描述裡的「查看紀錄」)沿用那句訊息的 `-text` 色、平常就有底線,**滑過不換色**(user 2026-09-26 選「乙 紅字 + 底線，滑過不變」;範例見 `../../components/FileItem/file-item.spec.md`「Description ReactNode 可含 clickable 元素」;Polaris Banner 裡的 Link 同款,[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L48-L54))。只限整句已經是有色訊息。
- ❌ 滑過 / 按住的回饋(上一條的連結因此滑過不換色,也不拿 `--{名}-hover` 補 —— 那是語意本體的配對,不是 `-text` 的)。

### Subtle 背景（淡色填充）

語意色都有 `-subtle`(例:`bg-error-subtle`),= 該色相的 step-1;Tag / Avatar 直接用 `--color-{hue}-1`。上面的字用 `--{status}-text` 或 step-7。

#### Dark mode subtle

**色階原則:號碼 = 離所在底色多遠** —— 淺色號碼越大越深,深色號碼越大越亮,兩個主題同一個意思。user 2026-09-26:「色階本來就是以其與背景的對比程度在升級的吧？換言之在深色模式，越大的色階通常就是越亮越白，這樣對比才是越來越高吧？」。同一派:[Spectrum](https://spectrum.adobe.com/page/color-fundamentals/)、[Radix](https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/red-dark.css)、[Ant Design](https://ant.design/docs/spec/dark)、[Primer](https://primer.style/foundations/color/base-scales)。號碼代表絕對深淺、深色主題另挑號碼的那一派([Material 3](https://github.com/material-components/material-web/blob/c6e9a66360b1fdac82970dfa5e168a9817b89a93/tokens/versions/v0_192/_md-ref-palette.scss#L68-L80)、[Carbon](https://carbondesignsystem.com/elements/color/overview/)、[Tailwind](https://tailwindcss.com/docs/colors))本 DS 不採。

**每一階的公式**:每個主題寫一份,12 個色相共用,住 `primitives.css`;深色只換公式與第 6 階(基底色)。色階一律這樣算,不替單一色相另寫公式:

```css
--color-{hue}-{n}: oklch(from var(--color-{hue}-6) var(--_c{n}));
```

| 公式 | 淺色 | 深色 |
|---|---|---|
| `--_c1` | `calc(l + (1 - l) * 0.90) calc(c * 0.14) h` | `l c h / calc(0.12 / l)` |
| `--_c2` | `calc(l + (1 - l) * 0.75) calc(c * 0.22) h` | `l c h / calc(0.18 / l)` |
| `--_c3` | `calc(l + (1 - l) * 0.58) calc(c * 0.45) h` | `l c h / calc(0.24 / l)` |
| `--_c4` | `calc(l + (1 - l) * 0.40) calc(c * 0.75) h` | `l c h / calc(0.30 / l)` |
| `--_c5` | `calc(l + (1 - l) * 0.20) calc(c * 0.90) h` | `calc(l * 0.82) calc(c * 0.98) h` |
| `--_c7` | `calc(l * 0.82) calc(c * 0.93) h` | `calc(l + (1 - l) * 0.20) calc(c * 0.88) h` |
| `--_c8` | `calc(l * 0.62) calc(c * 0.82) h` | `calc(l + (1 - l) * 0.40) calc(c * 0.65) h` |
| `--_c9` | `calc(l * 0.44) calc(c * 0.65) h` | `calc(l + (1 - l) * 0.58) calc(c * 0.35) h` |
| `--_c10` | `calc(l * 0.28) calc(c * 0.48) h` | `calc(l + (1 - l) * 0.75) calc(c * 0.14) h` |

深色的第 1–4 階是淡底區,同一條半透明公式 `calc(K / l)`,K = 0.12 / 0.18 / 0.24 / 0.30。

- **為什麼深色用半透明**:深色有頁面、卡片、浮層、滑過中的格四種底,只有半透明能在每一種上都保持「號碼越大離底越遠」。淺色的底只有白一種,第 1–4 階是不透明色票。
- **除以 l**:越亮的色相越透明,看起來才一樣濃。K 的比例照 Radix Colors 3.0.0 深色半透明色階的第 3–6 階([red-dark-alpha.css](https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/red-dark-alpha.css))。
- 第 5 階是深色的按壓色(實心),第 7–10 階往白推(文字方向)。
- **淡底只能當淡底**:半透明會透出下層,不能拿來當需要蓋住下層的顏色。站在會變色的父層上時,深色也會透出父層的滑過色;要兩個主題一樣,就讓父層不在那一塊畫滑過(DataTable 的選取範圍就是這樣做,`../../components/DataTable/data-table.spec.md`)。
- **新增色相**:深色第 6 階太暗(紫一帶約 `l` 0.52 以下)會讓第 4 階比第 5 階亮;實際以閘 `scripts/gates/static/categorical-color-invariants.mjs` I5「色階順序」為準(12 色 × 10 階 × 六種底),不拿單一數字判。
- **已知,不再提問**:第 7 階字在深色滑過中的淡底上,7 個色相對比不到 4.5(最低紅 3.07,全部 ≥ 3.0);user 2026-09-26「這個先忽略」。

## 互動狀態推導（Hover / Active）

飽和色的滑過與按住直接用色階的另一階,不另外寫公式。所有色相同一條:**滑過永遠較亮、按住永遠較暗**。

| | 滑過（較亮） | 按住（較暗） |
|---|---|---|
| Light | step-5 | step-7 |
| Dark | step-7 | step-5 |

深色要換號碼,是因為原料的相對色階公式在深色把第 5 與第 7 階對調(第 7 階因此永遠離淡底最遠,`-text` 與 `-subtle` 不用另寫深色)。黃色這類很亮的色相滑過差距較小(ΔL 約 0.03),靠游標變化補足。

```tsx
<button className="bg-primary hover:bg-primary-hover active:bg-primary-active" />
```

### Semantic token 直接指向 primitive

| Token | 指向 primitive |
|-------|----------------|
| --primary / --primary-hover / --primary-active / --primary-subtle / --primary-text | → blue-6 / blue-5 / blue-7 / blue-1 / blue-7(`--primary-text` 目前沒有人用,也沒有 class) |
| --info / --info-hover / --info-active / --info-subtle / --info-text | → blue-6 / blue-5 / blue-7 / blue-1 / blue-7 |
| --error / --error-hover / --error-active / --error-subtle / --error-text | → deep-orange-6 / deep-orange-5 / deep-orange-7 / deep-orange-1 / deep-orange-7 |
| --success / --success-hover / --success-active / --success-subtle / --success-text | → green-6 / green-5 / green-7 / green-1 / green-7 |
| --warning / --warning-hover / --warning-active / --warning-subtle / --warning-text | → yellow-6 / yellow-5 / yellow-7 / yellow-1 / yellow-7 |

上表是淺色;深色只覆寫 hover(→ step-7)與 active(→ step-5)。

### `--{hue}-hover/active` — 非語意色相的互動 token

12 個類別色相各有一對,值 = step-5 / step-7,深色對調:`--blue-hover` / `--blue-active`、`--red-hover` / `--red-active`、`--deep-orange-hover` / `--deep-orange-active`、`--orange-hover` / `--orange-active`、`--amber-hover` / `--amber-active`、`--lime-hover` / `--lime-active`、`--green-hover` / `--green-active`、`--yellow-hover` / `--yellow-active`、`--turquoise-hover` / `--turquoise-active`、`--purple-hover` / `--purple-active`、`--magenta-hover` / `--magenta-active`、`--indigo-hover` / `--indigo-active`。

用在 Tag / Avatar 實心底上的移除鈕。不借 `--primary-hover`:Tag 的藍不等於互動色,互動色換色時 Tag 不該跟著變。

#### 嚴格限制

**只有 hover / active 兩顆,沒有 `--blue`、`--blue-subtle`、`--blue-text`**:本體、淡底、文字不需要主題知識,直接用 primitive(「Primitive 色票與 Tag / Avatar 的消費」);多開名字會讓語意層重新長出色相維度。

新增一個類別色相:`primitives.css` 要有整組 → `semantic.css` 寫這一對(淺色 step-5 / step-7,深色對調)→ `../categorical-color.ts` 的對照表加一筆。

### 新增語意色相的標準流程

新增一個語意色(例:`--promo` 指向 turquoise)四步都要做,少一步就會有一種狀態沒有顏色:

```css
/* 1. primitives.css:只寫第 6 階(淺色、深色各一顆),其餘由公式推;色相已存在就跳過 */
--color-turquoise-6: oklch(0.64 0.09 196);

/* 2. semantic.css `:root, [data-theme]`:五件套,缺一不可 */
--promo:        var(--color-turquoise-6);
--promo-hover:  var(--color-turquoise-5);
--promo-active: var(--color-turquoise-7);
--promo-subtle: var(--color-turquoise-1);
--promo-text:   var(--color-turquoise-7);

/* 3. semantic.css `[data-theme="dark"]`:只對調 hover / active,subtle 與 text 不寫 */
--promo-hover:  var(--color-turquoise-7);
--promo-active: var(--color-turquoise-5);

/* 4. semantic.css `@theme inline`:五顆都接,才有 bg-promo、text-promo-text、hover:bg-promo-hover */
--color-promo:        var(--promo);
--color-promo-hover:  var(--promo-hover);
--color-promo-active: var(--promo-active);
--color-promo-subtle: var(--promo-subtle);
--color-promo-text:   var(--promo-text);
```

---

### 檢查清單

- [ ] 分類表已登記(`../token-system.spec.md`「新增 / 搬家 / 退場時要做的事」)
- [ ] 上面四步都做了,深色段沒有多寫 `subtle` / `text`
- [ ] 命名遵循 `--{name}` / `--{name}-{role}` 模式(不混色相名)
- [ ] 用 `npm run build:lib` 檢查零型別錯誤(根目錄的 `npx tsc --noEmit` 一個檔都不檢查:根 `tsconfig.json` 是 `files: []`)

## Neutral Interaction

中性的互動底色分成兩家,對應兩種不同的狀態。

### active vs selected

`--neutral-active` 和 `--neutral-selected` 目前**數值相同**(都是 neutral-2),但不可互用。**判斷法**:「這個狀態在使用者放開滑鼠後還存在嗎？」

| Token | 還存在嗎 | 典型場景 |
|---|---|---|
| `--neutral-active` | 不存在(只有按下去的那一瞬間) | 按鈕、列內按鈕按住時(清單列按下不變色,見「Hover 換色配對總則」) |
| `--neutral-selected` | 存在(一直維持到使用者切換) | 切換鈕已按下、選單的單選項目、清單的選中列 |

### 為什麼同值仍分兩個 token

**值**和**用途**要分開:程式讀起來知道是選中還是按下,以後只想加強按下的回饋時,選中不會被牽動。所有同值不同名的 token 都照這一條(`--primary` / `--info`、`--error` / `--notification`、`--muted` / `--bg-disabled` / `--bg-readonly`)。

### Default state family

沒有選中的元素用:

| Utility | Token | 用途 |
|---|---|---|
| `bg-neutral-hover` | neutral-1 | 滑過 |
| `bg-neutral-active` | neutral-2 | 按住的那一瞬間 |

### Hover 換色配對總則(2026-09-25)

**管的是**同一個型態裡滑過與按住換什麼顏色。從未按下變成已按下是換到另一個型態,各有自己的平常色。**要不要有滑過回饋**不在本檔,唯一住所是 `ds-canonical/references/hit-area-canonical.md`「滑過原則」(底色的滑過只給點了會有反應的元素);那裡列的例外(資料表格列、圖表的滑過指示)用的顏色照下表「透明 → `--neutral-hover`」那一對。

**按住再深一階只給按鈕**:`Button`、列內的圖示鈕(含樹狀的展開箭頭)、Tag 的 ×、照片上的箭頭。整列或整張可點的東西(清單列、選單項、卡片)按下時停在滑過的底色,不再深一階(user 2026-09-25「不用吧？通常只有按鈕才這樣做吧？」→ `../../components/FileItem/file-item.spec.md`「滑過」)。

依元素**平常的底色是什麼**分三種:

| 平常底色 | 滑過 / 按住時(按住那個值只有按鈕用) | 理由 |
|---|---|---|
| 透明(列、選單項、文字鈕) | 把底色換成 `--neutral-hover` / `--neutral-active` | 透明底的配對就是這一對 |
| **「底」**:`--canvas` / `--surface` / `--surface-raised`(頁面、卡片、浮層容器這類層色) | **底色不換,在上面疊一層**:`hover:bg-interaction-hover` / `active:bg-interaction-active`(開啟中同滑過,`data-[state=open]:bg-interaction-hover`) | 底說的是「它在哪一層」,互動不該把它換成別的東西。深色的 `--surface` 是半透明白 8%,換成 `--neutral-hover`(白 4%)反而變暗,換成 `--neutral-active`(白 8%)完全沒反應 |
| 元件自己的填色:`--secondary`、強調與狀態色、`--surface-strong`、`--neutral-selected`(已按下型態)… | 換成**它自己的配對** —— 同一條色階的下一階(`--secondary` → `--secondary-hover` / `--secondary-active`) | 填色是元件本身的顏色,照「架構流派定位」的換色 |

**借用別的底色的配對一律禁止**(例:有底色的元素換成透明底專用的 `--neutral-hover`)。

- 疊層只用在「底」:彩色 / 色相色的底、元件自己的填色都換色,不疊。站在圖片、影片上的按鈕,底是 `--surface-raised`,照「底」疊層。
- **已按下型態落在「底」上也是疊層**:白底的切換鈕(Button `secondary` × `pressedTone="neutral"`)已按下三階用 `bg-interaction-selected` / `-selected-hover` / `-selected-active`。換底的話,深色的 `--surface` 與 `--neutral-selected` 疊在頁面上都是 `#1E1E1E`,看不出已按下。透明底的 tertiary / text 照樣換底。
- **填色需要的配對還不存在** → 依命名 `--{底}-hover` / `--{底}-active` 新增,值取同一條色階的下一階;跟別的名字同值也分開建(例:`--secondary-active` 與 `--border` 同為 neutral-5)。元件自己用的 token 直接加;要讓產品也寫得到的 class 名(例:`bg-info-subtle-hover`)是對外的新名字,先問 user(`../token-system.spec.md`「擺放」)。按壓怎麼走由各家族自己定:飽和色見「互動狀態推導」,中性見「Selected state family」的階梯。
- **能不能當可互動元素的靜止底**:`--secondary` 可以(正常存在,只是退後一級);`--muted` 不可以(還沒準備好或不可操作)。
- 疊層是 background-image(把 `--neutral-hover` / `--neutral-active` 畫在底色之上、內容之下),不做過渡;已在 `lib/utils.ts` 登記為 tailwind-merge 的 `bg-image` 群組,不登記的話 `cn('bg-surface', 'bg-interaction-hover')` 會把底色刪掉。
- 「底」用疊層是**刻意偏離** Atlassian:它把表面換成另一個配對 token(原文 "Elevations use surface color changes to communicate hovered and pressed states",[elevation](https://atlassian.design/foundations/elevation))。user 2026-09-25 選『採用，底色不換、疊一層 (Recommended)』(題目限定『同一型態下,平常底色是「底」(surface 類)的東西』;題目與選項都是 AI 寫的)。畫面效果有前例:[Ant 表格列](https://github.com/ant-design/ant-design/blob/master/components/table/style/index.ts)、[Spectrum 2 表格列](https://github.com/adobe/react-spectrum/blob/main/packages/%40react-spectrum/s2/src/TableView.tsx)把「表面 + 一層」先算成實心值再換上去。

預期值(平常 → 滑過 → 按住;深色為疊在頁面底上的結果):

| 平常底色 | 淺色 | 深色 |
|---|---|---|
| `--surface` 疊層 | `#FFFFFF` → `#FAFAFA` → `#F5F5F5` | `#1D1D1D` → `#262626` → `#2E2E2E` |
| `--surface` 疊層,已按下 | `#F5F5F5` → `#F0F0F0` → `#E8E8E8` | `#303030` → `#373737` → `#3D3D3D` |
| `--secondary` | `#F0F0F0` → `#E8E8E8` → `#D9D9D9` | `#272727` → `#2F2F2F` → `#474747` |

**巢狀滑過**(全 DS 唯一住所;各元件規格只寫「怎麼蓋」並指回這裡):可點的宿主(卡片、列、分頁)裡有自己的按鈕時,指到按鈕上 —— 宿主保留自己的滑過色,**按鈕自己的滑過色疊在它上面,沿同一把灰階再往上一階**(淺色更深、深色更亮)。

- 不用寫特例:按鈕多半是透明底,它換上的 `--neutral-hover` 是半透明,自然疊在宿主那一層上。宿主是「底」時,淺 `#FAFAFA` → 按鈕 `#F5F5F5`、深 `#262626` → `#2F2F2F`。
- 這一下會點到的是最上面那一層;跟「懸停回饋 = 命中區」的關係見 `ds-canonical/references/hit-area-canonical.md`「巢狀時要逐個控件讀」。
- 依據:user 2026-09-25 在『滑到可點卡片內的按鈕上時』一題選『卡片保留、按鈕再亮一層 (Recommended)』(題目與選項都是 AI 寫的);同日原話「要點了會有反應的才加，並確保加上去之後不會有任何視覺奇怪的地方，且按鈕的互動樣式也是自然疊加上去吧？用再亮一層這樣的措辭是否不夠精準？」—— 所以規則寫「往上一階」,不寫「再亮」(淺色其實是變深)。側欄列、Tabs、DataTable 列與表頭是 AI 依此推導。

**現有配對一覽**(值見 `semantic.css`;兩個主題各自成立):

| 靜止底 | hover 配對 | 按壓配對 |
|---|---|---|
| 透明 | `--neutral-hover`(neutral-1) | `--neutral-active`(neutral-2) |
| 「底」`--canvas` / `--surface` / `--surface-raised` | 不換色,疊 `bg-interaction-hover` —— FileItem 大卡片(有 `onClick` 時)、輪播疊在照片上的箭頭 | 疊 `bg-interaction-active` —— 輪播疊在照片上的箭頭;列與卡片按下不深一階 |
| `--secondary`(neutral-3) | `--secondary-hover`(neutral-4)—— FileItem 小膠囊(有 `onClick` 時) | `--secondary-active`(neutral-5)—— 目前無使用者,保留 |
| `--neutral-selected`(neutral-2) | `--neutral-selected-hover`(neutral-3) | `--neutral-selected-active`(neutral-4) |
| 狀態色的淡底 `--info-subtle` 這一組(step-1) | 還沒有。要整列可點時照上方「填色需要的配對還不存在」新增 `--info-subtle-hover` = 同色階 step-2,不用另寫深色值;Button 已按下的淡底只換字色 | 無 |
| `--border`(neutral-5) | `--border-hover`(neutral-6) | 無 |
| `--scrollbar-thumb`(= `--border`) | `--scrollbar-thumb-hover`(= `--border-hover`) | 無 —— 只有 ScrollArea 的拇指用 |
| `--surface-strong`(neutral-6-opaque) | `--surface-strong-hover`(neutral-7-opaque;淺 `#BFBFBF` → `#8C8C8C`、深 `#737373` → `#A6A6A6`) | 無 —— DS 元件沒有在用,值留給產品 |
| 反相底上的透明子元素 | `--inverse-neutral-hover` —— Tag 中性實心款與 PeoplePicker 頭像的移除鈕 | `--inverse-neutral-active` |
| `--primary` / `--info` / `--error` / `--success` / `--warning` | `--{名}-hover` | `--{名}-active` |
| 12 色相實心底 `--color-{hue}-6` | `--{hue}-hover` | `--{hue}-active` |
| 12 色相淡底 `--color-{hue}-1` | `--color-{hue}-2` —— 月曆全天 / 跨日長條(有時段事件是透明列,走第一列) | 無 |

閘:`scripts/gates/static/hover-own-pair-invariant.mjs`(同一個元素的滑過 / 按住值必須是自己靜止底的配對;待拍板的登記在 `scripts/data/hover-own-pair-baseline.json`)、`scripts/gates/static/interaction-ladder-invariant.mjs`(每條 `-hover` 階梯兩兩相異,中性階梯的滑過 = 下一階)。

### Selected state family

**互動階梯(2026-09-07 起單調遞增,處處不撞)**:

| | 平常 | 滑過 | 按住 |
|---|---|---|---|
| 未按下 | 透明 | `neutral-1`(淺 2% / 深 4%) | `neutral-2`(4% / 8%) |
| **已按下** | `neutral-2`(4% / 8%) | `neutral-3`(6% / 12%) | `neutral-4`(9% / 15%) |

| Utility | Token | 用途 |
|---|---|---|
| `bg-neutral-selected` | neutral-2 | 持續選中;**選中的列滑過時也停在這個值** |
| `bg-neutral-selected-hover` | neutral-3 | **可取消切換鈕專屬**（**列元件禁用本 token**;主人是 `item-anatomy.spec.md`「選中 × 互動疊加」） |
| `bg-neutral-selected-active` | neutral-4 | 已按下的切換鈕按住時;禁借給滑過或反白 |

- **已按下的滑過為什麼不用 neutral-1**:它就是 `--neutral-hover`,按下與未按下滑過時會一模一樣,看不出這顆開著沒。user 2026-09-25 選『甲：保留，維持 2→3→4 (Recommended)』(選項由 AI 提供)。選中後滑過更強調的前例:Atlassian 選中鈕([all-tokens](https://atlassian.design/components/tokens/all-tokens) `color.background.selected` → `.hovered` → `.pressed`)、Carbon 表格選中列([@carbon/styles 1.116.0](https://cdn.jsdelivr.net/npm/@carbon/styles@1.116.0/css/styles.css) `.cds--data-table--selected:hover`)。
- **鍵盤停在選中的列上用畫框(`focus-ring-inset`),不用底色**:底色只表示選中一件事(user 2026-09-07「A5畫框」;主人同上)。原本的第四顆 `-focus` 因此退役。

```tsx
<button
  data-state="on"
  className="data-[state=on]:bg-neutral-selected data-[state=on]:hover:bg-neutral-selected-hover data-[state=on]:active:bg-neutral-selected-active"
>
  釘選
</button>
```

- ❌ 用 `bg-neutral-active` 表達持續選中,或用 `bg-neutral-selected` 當按下瞬間的回饋
- ❌ 不得因為目前同值就合併成一個 token

## Static Subtle Background — `bg-muted` vs `bg-secondary` 使用原則(SSOT)

muted / secondary 的唯一住所。兩顆都是**平常就在**的淡灰底,差在元素的狀態。**問一句:這個元素是「還沒準備好 / 不可操作」嗎?** 是 → `bg-muted`;不是,只是要退後一級 → `bg-secondary`。

| Token | 還沒準備好 / 不可操作? | 語意 | 登記的使用者 |
|---|---|---|---|
| `bg-muted`(neutral-2) | **是** | **靜態、不能互動的面** —— 佔位、退化、鎖住 | Skeleton `components/Skeleton/skeleton.tsx#Skeleton`;DataTable 表頭 `components/DataTable/data-table.tsx#HEADER_PANEL`、`components/DataTable/data-table.css#--dt-header-panel-tint`、捲動時還沒載入的列 `components/DataTable/data-table.tsx#unmountedSkeletonStyle`、篩選條件群組 `components/DataTable/data-table-filter-group.tsx#GroupBlock`;Alert 中性款 `components/Alert/alert.tsx#SUBTLE_CONTAINER`;Coachmark 媒體區佔位 `components/Coachmark/coachmark.tsx#Coachmark`;ProfileCard 狀態列 `components/ProfileCard/profile-card.tsx#ProfileCard`;FileViewer 縮圖的佔位層 `components/FileViewer/file-viewer.tsx#Filmstrip`;Steps 還沒解鎖那一步的圓 `components/Steps/steps.tsx#MdLgIndicator`;Avatar 中性淡底 `components/Avatar/avatar.tsx#COLOR_MAP`;捲軸軌道 `tokens/color/semantic.css#--scrollbar-track`;說明頁的行內程式碼、程式碼區塊、表頭 `stories-helpers/document.css#document-code`、`stories-helpers/document.css#document-pre-frame`、`stories-helpers/document.css#document-table`;Notice 示範的中性容器 `stories-helpers/data/notice-containers.ts#SUBTLE_CONTAINER` |
| `bg-secondary`(neutral-3) | **否** | **正常存在,只是退後一級** —— 淡但認得出來 | Tag 中性款 `components/Tag/tag.tsx#tagVariants`;「+N」圓形 `components/OverflowIndicator/overflow-indicator.tsx#CircleFace`、標籤形 `components/OverflowIndicator/overflow-indicator.tsx#triggerClassName`(都可 Tab 聚焦、滑過開名單);Slider 軌道 `components/Slider/slider.tsx#Slider`;FileItem 小膠囊 `components/FileItem/file-item.tsx#FileItem`;AgentPanel 訊息氣泡 `components/AgentPanel/agent-panel.tsx#AgentMessage`、決策卡的選項 `components/AgentPanel/agent-panel.tsx#AgentDecisionCard`;Badge low `components/Badge/badge.tsx#badgeVariants`;進度的軌道 `components/CircularProgress/progress-ring.tsx#ProgressRing`、`components/ProgressBar/progress-bar.tsx#ProgressBar`;Steps 非線性流程的圓 `components/Steps/steps.tsx#MdLgIndicator`;月曆中性事件長條 `tokens/categorical-color.ts#CAT_EVENT_NEUTRAL` |

- **登記簿**:「登記的使用者」那一格以 `檔案#頂層宣告`(元件 / 函式 / 常數名;CSS 用變數名或 `@utility` 的樣式名)登記,不用行號;閘 `scripts/gates/static/owner-claims-invariant.mjs` C1 讀這兩格:登記的宣告找不到、宣告裡沒用到該列 token、DS 原始碼(story 除外)用了卻沒登記,都紅。
- **為什麼不能反過來**:Skeleton 用 `bg-secondary` 太深,會搶走真正內容出現時的落差;Tag 的中性款用 `bg-muted` 太淡,小面積認不出來。
- **常駐色 vs 狀態色**:這兩顆沒有互動時也是這個顏色;`bg-neutral-hover` / `bg-neutral-active` 只在滑過、按住時出現,而且只給平常是透明底的元素用。
- **可以點的東西站在 `bg-secondary` 上**:滑過要換底色就換 `--secondary-hover`(可點的小膠囊、月曆中性長條);「+N」點了沒有作用、決策卡的選項由圓圈 / 方框回應,底色都不變。`bg-muted` 不當可互動元素的靜止底,所以沒有滑過配對。FileViewer 的縮圖鈕可以點,所以 `bg-muted` 掛在佔位層,不掛在鈕上。
- **邊界:停用與唯讀的控件不用 `bg-muted`**。停用用 `--bg-disabled`;唯讀用 `--bg-readonly`(唯讀仍可聚焦、選取、送出,只是不能改值,不是停用;同 Carbon,[read-only states](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/patterns/read-only-states-pattern/index.mdx?plain=1#L322-L325))。三顆目前同為 neutral-2,分開才能各自調整。

## 邊框 / 分隔

| Utility | Token | 用途 |
|---------|-------|------|
| `border-border` | neutral-5(淺 15% 黑 / 深 25% 白) | 獨立的控件、卡片、浮層的外框 |
| `border-border-hover` | neutral-6(淺 25% / 深 45%) | 欄位、checkbox、radio 滑過時的外框。**走中性、不搶藍**:藍色留給聚焦與選中(同 [MUI](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/OutlinedInput/OutlinedInput.js#L52-L53)、[Polaris](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/color.ts#L1178)、[Fluent](https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/tokens/src/alias/lightColor.ts#L151)) |
| `border-divider` | neutral-4(淺 9% / 深 15%) | 分隔線,與相接的外框(下一段) |
| `border-[var(--border-opaque)]` | neutral-5 不透明 | 旁邊的底不是白的時候用(巢狀容器),才不會跟底混出別的顏色 |
| `border-[var(--border-on-disabled)]` | 淺 neutral-5 不透明 / 深 neutral-5 | 停用灰底上的框,產品不讀。用在哪、兩個主題的值為什麼不同 → `../../components/FieldControlGroup/field-control-group.spec.md`「停用的那一格」 |

持續選中的框線與文字用語意本體(`border-primary text-primary`),不用 hover 階:持續的狀態用最穩定的那一階,一閃而過的才用 hover 階,兩者才分得開【AI 推導】。例外:Steps 目前那一步的外環與 sm 的空心圈一直都用 hover 階(例:`--info-hover`),不是滑過的回饋;哪種狀態用哪一顆 → `../../components/Steps/steps-state-visuals.spec.md`「Focus marker — Outer ring」【AI 推導:照現在的畫面維持】。

### 相連兩格共用的那條線

SegmentedControl 與 FieldControlGroup 的相鄰兩格重疊 1px,兩格的框疊成一條線。這條線跟畫它的那一格的外框同色,深淺色都是;誰疊在上面住各自的規格。

- **淺色**:`--surface` 不透明,上面那格蓋住下面那條,不用調(三顆都沒有值,照用那一格自己的框色與圓角)。
- **深色**:`--surface`(8% 白)與框都半透明,兩格各畫一條會疊亮(灰階 138 對 85)。所以**一條線只有一個主人**(同 [MUI ToggleButtonGroup](https://github.com/mui/material-ui/blob/3321b0b4f6b633c0b37969957f379583490c123e/packages/mui-material/src/ToggleButtonGroup/ToggleButtonGroup.js#L119-L122):後一格的左框固定透明):
  - 平常由右邊那格的左框畫,左邊那格的右框不畫。那一點的底疊了兩次,所以框畫淡一點抵掉,看起來剛好等於外框。
  - 顯眼的格(選中、滑過、聚焦、開著、錯誤、主色框)自己四邊都畫,旁邊那格讓它。它的框色不另外補:滑過的灰框線比外框亮 9 到 10 階(以前亮 38 階);實色的框被蓋在下面時線上多一層 8% 的底,跟它自己的外框最多差 18 階(實量;以前最多差 71 階)。兩格都顯眼時兩條都畫。
  - **已知限制**:滑過的格旁邊是錯誤的格時,兩條疊在一起,線是紅與灰疊亮的顏色,跟 0.1.0-beta.167 相同,沒有修(BL-814)。
  - 旁邊沒有框的格(唯讀、按下的切換鈕)不參加共用線:那條線照舊由有框的那格自己畫;兩格都沒有框就沒有線。

| Token | 深色 | 怎麼來 |
|---|---|---|
| `--border-seam` | 18.48% 白 | 右邊那格的左框。1 − (1 − 框 25%) ÷ (1 − 底 8%) |
| `--border-seam-off` | 透明 | 讓線的那一邊 |
| `--border-seam-corner` | 一個框寬 | 相接的角各圓掉多少(下一條)|

- **線的兩端為什麼要圓掉一個框寬**【AI 推導】:線的兩端是兩格的上框、下框也疊到的那一點。框線一邊只能一個顏色,沒辦法只在那一點調淡;把相接的角各圓掉一個框寬,那一點兩格都只蓋住一部分,疊完才接近外框。正有鍵盤焦點的那一格不圓:焦點框照著圓角走,會跟著變形。顯眼的格也不圓。端點比兩格的上框亮 5 以內不算亮點(以前亮 52 階);滑過的那格不圓,端點最多亮 25 階(以前亮 38 階);有鍵盤焦點的那格不圓,端點最多亮 13 階(以前亮 52 階)。這三個數字是 1 倍螢幕、旁邊是一般灰框時量的;1.25、2 倍螢幕上圓角只抵掉一部分,靜止時最多亮 27、15 階(以前 54),旁邊有鍵盤焦點時 47、39 階(以前 54)。
- 全是白色疊加,結果跟後面是頁面、卡片還是對話框無關。`--border`、`--surface` 的深色值改了,百分比照上面的算式重算;閘 `scripts/gates/browser/split-button-invariant.mjs` 量畫面像素,沒跟著改會紅。
- Windows 高對比時三顆都沒有值:框色由系統統一給,疊幾次都同色。
- 只經 `styles/base.css` 的 `seam-row` 用,產品不讀。SplitButton 不用這組:它的主鈕不畫那一邊的框。
- **不用的做法**:兩格各畫淡一點、疊起來等於外框(螢幕 125% 時兩條常落在相鄰兩排、沒有疊到,只剩淡的一條);遮罩裁掉 1px(有遮罩的元素裡面,瀏覽器一律用灰階平滑畫字,字變細);整圈改 `--border-opaque`(比旁邊單獨的欄位暗一截)。

### T-junction connectivity 原則(2026-05-04 升 SSOT)

表格的列分隔線會撞上外框。兩者不同色,交會處就斷一截;加重分隔線又會打斷閱讀。所以**把外框淡化成跟分隔線同色**。

**何時 outer = `--border` vs `--divider`**:

- 獨立的控件、卡片與浮層外殼(input / Field / 卡片 / Dialog / Popover / 選單;裡面有標頭、頁尾分隔線也一樣)→ `--border`。Sheet 貼著頁面那一側的線除外,見 `../../components/Separator/separator.spec.md`「控件外框 / 容器輪廓」
- 內部線會接到外框的一塊(DataTable、行事曆格子區)→ `--divider`

**實作**:DataTable 外框讀 `--divider`,由根節點最上層那一圈畫,根節點自己的 border 透明、只留位置(`data-table.css` `[data-data-table-outer]::after`;原因見 `data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」)。

## Utility Tokens

| Token | 用途 |
|-------|------|
| `--overlay` | 對話框後面的遮罩 |
| `--tooltip` | 提示框的深色底(不透明)|
| `--chart-1` ~ `--chart-5` | 圖表的 5 個類別色(blue / purple / green / yellow / deep-orange),規則見下 |
| `opacity-disabled` | 整塊變淡(0.45)。自己寫的元件何時用,見「兩種 disabled 策略:何時用哪個」;第三方元件(圖表、地圖)換不了內部顏色時,外面包一層,寫法同停用的評分(`../../components/Rating/rating.spec.md`「Interactive vs ReadOnly」):`opacity-disabled cursor-not-allowed`、`role="img"`、名稱、`aria-disabled`;裡面那一層加 `inert`(React 18 要寫成 `inert=""`,React 19 寫 `inert`;寫反了不會生效),滑鼠與 Tab 都進不去(加在外層自己身上就出不了禁止符號) |

`--chart-*`:

- 直接指向 primitive,不經過 `--primary`,互動色換色時圖表不受影響。
- 兩個主題都用 step-6,只有淺色的 yellow 用 step-7(白底對比)。深色卡片上的對比:藍 4.51、紫 3.45、綠 7.56、黃 11.68、深橘 4.39,都過圖形的 3:1(WCAG 1.4.11);step-5 在深色比 step-6 暗,藍、紫、深橘只有 2.92 / 2.20 / 2.75,所以不用。這組數字只住這裡。
- 用號碼命名,是因為類別之間沒有先後(同 D3 的 [categorical](https://d3js.org/d3-scale-chromatic/categorical) 色組);1 → 5 只是取色順序,不是重要程度。

## shadcn Compat Aliases(已清除,2026-04-18)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/app/globals.css#L101-L118))

從 [shadcn](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/app/globals.css#L101-L118) 範例搬程式時換掉它的名字:`bg-background` → `bg-canvas`、`bg-card` → `bg-surface`、`bg-popover` → `bg-surface-raised`、`bg-destructive` → `bg-error`、`bg-accent` → `bg-neutral-hover`、`border-input` → `border-border`;`text-popover-foreground` / `text-card-foreground` / `text-accent-foreground` → `text-foreground`、`text-muted-foreground` → `text-fg-muted`、`text-primary-foreground` → `text-on-emphasis`;其餘 `*-foreground` 照「怎麼選 token」挑文字色。`bg-secondary`、`bg-muted` 是本 DS 的正式名字,意思見「Static Subtle Background」。

## 主題

整頁主題 = `<html data-theme>`(`light` / `dark`;一塊區域另換主題見下節「Nested Theme」)。初始值寫在 `index.html`;執行中切換**只有一個寫入者** —— `setDocumentTheme(theme)`(`document-theme.ts`;根出口與子路徑 `@qijenchen/design-system/tokens/color/document-theme`)。產品的主題設定與 Storybook 共用 decorator(`@qijenchen/storybook-config` 工具列「主題」)都呼叫它,不各自 `setAttribute` —— 兩個寫入者會互相蓋掉。「跟著系統」由產品讀 `prefers-color-scheme` 算成 `light` / `dark` 再傳進來。Windows 強制高對比不是主題,狀態怎麼畫見 `forced-colors.spec.md`。

**切換當下不做顏色過場**:換的那一刻暫停全頁 transition、下一幀恢復,整頁的語意色在同一幀換成新主題的值,不會有的元件 150ms 淡過去、其餘立即換(owner 原話:「為何有時候切換主題，反應的速度會很慢？沒有辦法馬上變色？」)。值沒變就不動。同樣「換主題時插一段 `transition: none !important`、換完拿掉」的有:[next-themes](https://github.com/pacocoursey/next-themes/blob/3a43743798db3008a0fc59e8bcc9d6e1bb5d4752/next-themes/src/index.tsx#L225-L245)、[Chakra UI](https://github.com/chakra-ui/chakra-ui/blob/57cb707593b56292c7f61825ac9f1be82c280c3f/packages/components/color-mode/src/color-mode.utils.ts#L48-L67)、[Mantine](https://github.com/mantinedev/mantine/blob/6c7b84b6c46173397789f9f0ea1e2e05734ea6ed/packages/@mantine/core/src/core/MantineProvider/use-mantine-color-scheme/use-mantine-color-scheme.ts#L7-L40)。

**Storybook 裡自己管主題的範例**(例:產品的設定頁,範例內選 Light / Dark / 跟著系統):

- story 或 meta 寫 `parameters: { themes: { disable: true } }`,共用 decorator 就不寫主題(全域 `theme` 怎麼換都不蓋掉範例選的值),管理介面工具列的「主題」在這則範例上也不出現(「介面密度」照常)。參數名與行為照 Storybook addon-themes 的 [`parameters.themes.disable`](https://github.com/storybookjs/storybook/blob/deb929b1e1a943a37da82946fa11b42b983d704e/code/addons/themes/src/types.ts#L12-L17)。
- 沒宣告的範例由 decorator 照工具列寫,而且會蓋掉範例掛載時自己寫的主題。

閘:`scripts/gates/browser/theme-switch-invariant.mjs`(切換後沒有顏色類過場、下一幀已是新值;自管範例不被全域主題蓋掉;`--selftest` 兩面對照)。

## Nested Theme

任何容器都可以用 `data-theme="dark"` / `"light"` 切換裡面的色彩語境,最常見的是 Tooltip(深色底,裡面的元素要用深色主題的值才讀得到)。做得到是因為 `semantic.css` 的語意 token 全部宣告在 `:root, [data-theme]`,帶 `data-theme` 的元素會重新算一次(CSS 變數在宣告它的元素上就算好了,子孫繼承的是結果):

```
① :root               — 固定值(--brand,不隨主題變)
② :root, [data-theme] — 所有語意 token(預設 = 淺色值)
③ [data-theme="dark"] — 只覆寫跟淺色不同的值
```

新增 token 時問「深色要不要變?」:要 → 寫 ② 與 ③;不要 → 只寫 ②。

### 使用方式

```tsx
// Tooltip:裡面的元素永遠用深色主題的值
<TooltipContent>
  <div data-theme="dark" className="contents text-foreground">{children}</div>
</TooltipContent>

// 任何容器都可以局部切換主題;同一個元素要重新宣告字色(繼承下來的是外層已經算好的顏色,不會跟著換)
<div data-theme="dark" className="text-foreground">
  <Tag>dark mode tag</Tag>
</div>
```

容器自己的底(例:`bg-tooltip`)不受裡面那個 div 的 `data-theme` 影響。

## 禁止事項

```tsx
// ❌ 原始色 / 硬碼 → ✅ semantic / primitive
<div className="bg-blue-500" />  <div className="bg-canvas" />
<div className="bg-[#1677FF]" /> <div className="bg-primary hover:bg-primary-hover" />
<div className="bg-[var(--color-blue-6)]" /> // ❌ 語意場景用 primitive(Tag / Avatar 這類分類色例外)
// ❌ 深色硬寫 text-white → ✅ <div data-theme="dark"><Tag /></div>
```

## 結構性保留 token canonical

沒有人讀的 token 能不能刪 → `../orphan-tokens.spec.md`(保留 / 退場分類的唯一住處;`--brand` 屬「產品層預留」類)。

---

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `agent-panel.spec.md`
- `button.spec.md`
- `calendar-views.spec.md`
- `calendar.spec.md`
- `carousel.spec.md`
- `chart.spec.md`
- `data-table.spec.md`
- `date-grid.spec.md`
- `description-list.spec.md`
- `file-item.spec.md`
- `notice.spec.md`
- `select.spec.md`
- `separator.spec.md`
- `skeleton.spec.md`
- `slider.spec.md`
- `switch.spec.md`
- `token-system.spec.md`
- `typography.spec.md`
