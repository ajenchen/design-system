---
spec: orphan-tokens
scope: token 保留 / 退場分類 SSOT(retire vs structural-keep;2026-11-15 收編原 ds-canonical/references/structural-token-retention.md)
audit_dim: design-system-audit Dim 48
script: scripts/gates/static/audit-orphan-tokens.mjs
benchmark:
  - Material Design Tokens M3 — 完整 1-10 色階保留 https://m3.material.io/styles/color/the-color-system/key-colors-tones
  - Atlassian Design Tokens — palette tier 結構性保留 https://atlassian.design/foundations/color-new
  - Carbon Design System — token category metadata classifier https://carbondesignsystem.com/elements/color/tokens
  - Polaris Design Tokens — semantic SOP 5-piece set canonical https://polaris.shopify.com/design/colors
---

# Orphan Token 分類設計原則(retire vs structural-keep SSOT)

> **沒有人讀的 token 能不能刪,只看這裡。** 先看它屬不屬於下面任何一類保留 → 屬於就留著,同一題不再回頭問 user【AI 推導,BL-269】;不屬於 → 走「退場流程」,產品可讀的由 user 決定,產品不讀的照步驟確認後直接刪。
> **規則與理由分開住**:按名字歸類的規則、單顆名字屬哪一類,只住分類表 `token-registry.json`(`retention` 與各列的 `retain`),稽核腳本直接讀它;每一類為什麼要留,只住本檔。本檔每類標題裡的反引號字 = 分類表 `retention` 的鍵,兩邊由閘 `scripts/gates/static/token-creation-invariant.mjs` C1 比對。

## Scope(何時用 / 何時不用)

- **用**:判斷設計系統的 token 該退場還是該留 —— `audit-orphan-tokens.mjs`、design-system-audit Dim 48,以及稽核子代理的發現(屬下列任一類 → 撤回,不列為違規)。
- **不用**:產品要挑哪個 token,看 `tokens/README.md` 與各 token 規格。

## 為什麼會出現「假孤兒」

只搜 `var(--X)` 會漏掉下面這些用法,把有人用的 token 報成沒人用。`scripts/gates/static/audit-orphan-tokens.mjs` 查得到 `var()` 直接讀與下表前五種;最後一種查不到,所以產品可讀的名字另有退場規則。

| 用法 | 例子 | 為什麼會漏 |
|---|---|---|
| **Tailwind 轉接名**(`@theme inline`) | `--spacing-field-md` → `h-field-md` | 建置時才轉成 class,程式裡沒有 `var()` |
| **`@utility` 定義** | `@utility tracking-shortcut { letter-spacing: var(--tracking-shortcut) }` | 是定義,要再查 class 有沒有人用 |
| **照命名對應的 class** | `text-info-text` 對應 `--info-text` | 走 Tailwind 命名約定 |
| **token 檔裡一般 CSS 屬性讀 `var()`** | `layoutSpace.css` 的 `[data-layout-body] { padding-top: var(--layout-body-start) }` | token 檔裡 `--a: var(--b)` 只是接名字,不算有人用 `--b`;屬性名不是 `--` 開頭的才算 |
| **程式常數的 CSS 鏡像** | 目前沒有這種 token(§8) | 程式讀自己的常數,不讀 CSS |
| **產品端讀取** | 產品 repo 的 `bg-brand`、`var(--radius-sm)` | 設計系統 repo 裡看不到 |

---

## 結構性保留分類(永久保留,**不視為 retire 候選**)

分類依據是 token 的用途與對外合約,不是「目前設計系統裡有沒有人用」。每類目前有幾個沒人讀,看 `node scripts/gates/static/audit-orphan-tokens.mjs` 印的「Structural-keep classification」。新增色相、狀態或整組語意色時,同步分類表 `retention` 該類的歸類規則與本檔該類的理由。

### 1. `palette` — Palette tier 完整 1-10 色階(structural)

`--color-{hue}-N`(N ∈ 1..10)沒人用的階也留。**為什麼**:色階是調色盤的完整合約,缺中間階就斷層,新元件要用中間色時得臨時補、整組重新校準。`--color-red-{1..10}` 雖然錯誤色不用它(錯誤色是 deep-orange),一樣留。

### 2. `specialty-palette` — Magenta / Turquoise 專用 palette(structural)

整組色階都留,不只目前用到的階。**為什麼**:Tag / Avatar 新增款式時才有現成的階可用。

### 3. `mask-alpha` — Mask alpha(structural)

`--black-aN`(a02-a85,9 階)/ `--white-aN`(a04-a85,8 階)整組留。**為什麼**:遮罩、陰影、停用的半透明疊色要有一條完整的階梯,才不用為每個疊層臨時造值。

### 4. `chart` — Chart reserved(structural)

`--color-chart-N`(N ∈ 1..5,`--chart-N` 的 Tailwind 轉接名)留。**為什麼**:設計系統的圖表讀 `var(--chart-N)` 本尊;轉接名給產品用 class 寫法,或餵給 ECharts / D3 這類自己的圖表庫。

### 5. `state-variants` — State variants 完整集(structural)

`--{hue}-(hover|active|focus|subtle|emphasis|disabled|text)` 已經存在的,沒人用也不刪。**為什麼**:同一組互動階梯缺一階就斷。這一條不代表要補齊其他字尾(類別色刻意只有 hover / active → `color/color.spec.md`「嚴格限制」)。

### 6. `neutral-palette` — Neutral palette 完整 + opaque tier(structural)

中性 1–9 階與 `-opaque` 版本整組留。**為什麼**:中性階梯是灰階的唯一來源;`-opaque` 給不能透出底色的地方用。

### 7. `sop-semantic` — SOP 5-piece semantic 完整集(structural)

每個語意色(primary / error / success / warning / info)的五件套 `base / hover / active / subtle / text` 都留,沒人用的也留(例:`--info-active`、`--success-active`、`--warning-active`、`--primary-text`);歸類規則另含 `emphasis / foreground / focus`,沒有字尾的本體不在規則內(它一定有人用)。**為什麼**:五件套缺一顆,設計時找不到就會臨時另造(例:淡底上的文字色)。

### ~~8. JS literal mirror~~(2026-11-15 撤掉)

「JS 常數的 CSS 鏡像」不是保留類別:它與 `token-system.spec.md` 第 0 題「禁止『之後可能有人用』就先開」矛盾【AI 推導 2026-11-15】。原本的三顆動畫延遲已退場,值只住 `motion/motion.ts` 的 `MOTION_DELAY_*_MS`。

### 9. `reservation` — 產品層預留(原 structural-token-retention.md 第 2 類)

分類表登記產品可讀、設計系統自己不讀、明文留給產品用的名字,由該列 `retain: "reservation"` 指名,轉接名跟著本尊。現有:`--brand`(品牌識別色)與 `--color-brand`(`bg-brand`)。

**為什麼**(原文):「預留給 consumer-layer(`src/app` / product UI)消費的品牌色 token。DS 本身不消費,跟 `--primary`(DS UI accent)分層。Retire = 未來產品做品牌頁時要重補 token + spec」。它已經對外公開,退場走下方「退場流程」,不以「設計系統、WM 看不到讀者」為由刪;`token-system.spec.md` 第 0 題「禁止『之後可能有人用』就先開」管的是開新名字,不適用這裡。要新增本類成員 = 開新的對外名字,照第 0 題與命名三重檢驗,由 user 決定【AI 推導 2026-11-15】。

**防線**:`--brand` / `--color-brand` 2026-11-15 曾被當成孤兒誤刪、同日還原(三個環節與 user 原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」)。現在 `retain` 指名的不再算沒人讀(閘 C9 丙),產品可讀的名字悄悄消失會紅(閘 C10)。

### 10. `tailwind-bridge` — Tailwind 轉接名(原 structural-token-retention.md 第 3 類)

`--color-status-{online,busy,away,offline}` / `--color-inverse-neutral-{hover,active}`:讓 `bg-status-online` 這類 class 可用,留。**為什麼**:它們是給產品用 class 寫法的對外入口,現有程式讀的是本尊(`Avatar/avatar-presence.tsx` 讀 `var(--status-online)`)不代表產品沒在用。哪些值開轉接名,規則住 `token-system.spec.md`「擺放」。

### 11. `type-scale` — 字級完整(原 structural-token-retention.md 第 5 類)

`--font-h1-size` / `--font-h4-size` 等字級整組留,沒有元件用的階也留。**為什麼**:給行銷頁、首屏、抽屜標題這類場景。

### 12. `elevation-dark-pair` — 陰影深色配對(原 structural-token-retention.md 第 6 類)

`--elevation-100-hover` / `--elevation-200-hover` 留。**為什麼**:`color/primitives.css` 淺色、深色兩段各宣告一次,結構上成對,刪掉一邊深色主題的陰影就壞了。

---

## 退場流程

先看分類表那一列的 `product`:

**(一)產品可讀(`product` 是 `read`)的名字,與它的 Tailwind 轉接名**:

1. **要不要退場由 user 決定**(改的是對外的 token 組)。「設計系統與已知產品(本 repo `apps/`、WM)都沒有讀者」可以列為提案理由之一,但 AI 不得只憑它自己刪 —— 還要說得出這個名字為什麼沒有意義(用途寫不出、與別的名字同值重複……)。
2. 分類表 `retired` 登記一筆授權紀錄:`name`、`quote`(user 原話,逐字)、`quoteDate`;改名另寫 `renamedTo`(新名字)。
3. **0.x / 預發布版同一版直接刪**,不留舊名、不標 deprecated;1.0 以後的正式版先保留一版,多寫 `deprecatedIn`(標 deprecated、名字仍在的那一版)與 `removedIn`(真正刪掉的那一版,不得相同)。相容政策住 `../../ds-canonical/references/props-naming.md`「相容政策」,版本判斷 `scripts/lib/compat-policy.mjs`。
4. 刪掉的名字(與它的 Tailwind 轉接名、改名的新名字)同一版寫進變更帳本(`../../ds-changes.json`,surface `token`;GitHub Release「破壞性變更」由它產生)。

閘 `scripts/gates/static/token-creation-invariant.mjs` C10 對照基準(與 main 的分岔點、HEAD):產品可讀的名字不再宣告、又不在 `retired`,或 `retired` 缺欄位 → 紅。

**(二)產品不讀(`product: no`)的名字**:

1. `audit-orphan-tokens.mjs` 跑完仍沒有任何使用處,也不落任何保留類別。
2. 全庫搜 `*.spec.md` 有沒有提到這個名字(可能是「未來會用」的承諾)。
3. `git blame` 看當初宣告它的提交有沒有說明用途。
4. 2 或 3 查到用途時先看它還成不成立:成立 → 留著,把用途補進分類表那一列;說法已經過期 → 先改掉那句話,再照下一步刪【AI 推導】。
5. 2、3 都沒有(或已改掉) → 直接從 `tokens/**/*.css` 刪宣告,提交訊息引用本規格。

(二)只有以下全部成立才 retire(原參考檔「Retire criteria 真實 strict」):真實 0 consumer + 不是產品可讀 + 不落任何保留類別(產品層預留 / 深色配對 / 色階完整……)。產品可讀的名字不走(二),走(一)。

## 邊界案例

- **又有人用了(0 → N)**:稽核每次都是當下的結果,有人用就自動離開退場候選。
- **新的名字落進保留類別**:不在基準裡 → `--check` 紅,要跑 `--update` 並寫明理由(免得歸類規則太寬、悄悄吃掉;基準變少不紅)。基準只住 `scripts/data/audit-orphan-tokens.baseline.json`。
- **淺色、深色有沒有成對**:不在這支稽核的範圍,它只查有沒有人用。

## Audit chain

- **CI 必跑**:`node scripts/gates/static/audit-orphan-tokens.mjs --check` —— 出現真的孤兒,或新名字落進保留類別卻不在基準 → 紅;接著跑配對測試 `scripts/tests/gates/static/test-audit-orphan-tokens.mjs` 證明它會紅。
- **三方一致**(本檔標題的鍵 ↔ 分類表 `retention` ↔ 各列 `retain`):`token-creation-invariant.mjs` C1。
- **稽核 Dim 48**(`design-system-audit/SKILL.md`)跑同一支腳本,不自己 `grep var()`。**任一層顯示「有人用 / 屬結構保留」→ 從退場報告拿掉**,不送 user 拍板。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/orphan-tokens.md`。
